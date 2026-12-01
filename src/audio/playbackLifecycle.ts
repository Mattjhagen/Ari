export type AudioPlayerPort = {
  pause(): void;
  replace(source: { uri: string }): void;
  play(): void;
  seekTo(seconds: number): Promise<void>;
  preparePlayback?(): Promise<void>;
  waitUntilLoaded?(): Promise<void>;
  waitUntilPlaying?(): Promise<void>;
};

/** Guards native player calls and invalidates async loads when their owner changes. */
export class AudioPlaybackLifecycle {
  private active = true;
  private playing = false;
  private generation = 0;
  private currentOwner: string | null = null;
  private pendingOwner: string | null = null;
  private rangeTimer: ReturnType<typeof setTimeout> | null = null;
  private nativeQueue: Promise<void> = Promise.resolve();
  private listeners = new Set<(owner: string | null) => void>();

  constructor(private readonly player: AudioPlayerPort) {}

  activate() {
    this.clearRangeTimer();
    this.active = true;
    this.generation += 1;
    this.playing = false;
    this.currentOwner = null;
    this.pendingOwner = null;
    this.emit();
  }

  async playAfter(owner: string, resolveUri: () => Promise<string | null>) {
    return this.play(owner, resolveUri);
  }

  async playRange(owner: string, resolveUri: () => Promise<string | null>, startMs: number, endMs: number) {
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs < 0 || endMs <= startMs) throw new Error('Audio evidence range is invalid.');
    return this.play(owner, resolveUri, { startMs, endMs });
  }

  private async play(owner: string, resolveUri: () => Promise<string | null>, range?: { startMs: number; endMs: number }) {
    if (!this.active) return false;
    const generation = ++this.generation;
    this.clearRangeTimer();
    this.pauseCurrent();
    this.currentOwner = null;
    this.pendingOwner = owner;
    this.emit();
    let uri: string | null;
    try { uri = await resolveUri(); }
    catch (error) {
      if (generation === this.generation && this.pendingOwner === owner) { this.pendingOwner = null; this.emit(); }
      throw error;
    }
    if (!uri || !this.active || generation !== this.generation || this.pendingOwner !== owner) {
      if (generation === this.generation && this.pendingOwner === owner) { this.pendingOwner = null; this.emit(); }
      return false;
    }
    try {
      return await this.withNativeLock(async () => {
        if (!this.active || generation !== this.generation || this.pendingOwner !== owner) return false;
        await this.player.preparePlayback?.();
        if (!this.active || generation !== this.generation || this.pendingOwner !== owner) return false;
        this.player.replace({ uri });
        await this.player.waitUntilLoaded?.();
        if (!this.active || generation !== this.generation || this.pendingOwner !== owner) return false;
        if (range) await this.player.seekTo(range.startMs / 1000);
        if (!this.active || generation !== this.generation || this.pendingOwner !== owner) return false;
        this.player.play();
        try { await this.player.waitUntilPlaying?.(); }
        catch (error) { this.player.pause(); throw error; }
        if (!this.active || generation !== this.generation || this.pendingOwner !== owner) { this.player.pause(); return false; }
        this.playing = true;
        this.currentOwner = owner;
        this.pendingOwner = null;
        this.emit();
        if (range) this.rangeTimer = setTimeout(() => this.pause(owner), range.endMs - range.startMs);
        return true;
      });
    } catch (error) {
      if (generation === this.generation && this.pendingOwner === owner) { this.pendingOwner = null; this.emit(); }
      throw error;
    }
  }

  pause(owner?: string) {
    if (owner && this.currentOwner !== owner && this.pendingOwner !== owner) return false;
    this.generation += 1;
    this.clearRangeTimer();
    if (!this.active) return false;
    const hadOwner = Boolean(this.currentOwner || this.pendingOwner);
    this.pendingOwner = null;
    this.pauseCurrent();
    this.currentOwner = null;
    this.emit();
    if (!hadOwner) return false;
    return true;
  }

  cancelPending(owner?: string) {
    if (owner && this.pendingOwner !== owner) return;
    this.generation += 1;
    this.pendingOwner = null;
    this.emit();
  }

  getOwner() { return this.currentOwner ?? this.pendingOwner; }

  subscribe(listener: (owner: string | null) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  dispose() {
    this.clearRangeTimer();
    this.active = false;
    this.playing = false;
    this.generation += 1;
    this.currentOwner = null;
    this.pendingOwner = null;
    this.emit();
    // The Expo Audio hook owns native release. Do not call player methods here.
  }

  isActive() { return this.active; }

  private pauseCurrent() {
    if (!this.active || !this.playing) return;
    this.player.pause();
    this.playing = false;
  }

  private clearRangeTimer() {
    if (this.rangeTimer) clearTimeout(this.rangeTimer);
    this.rangeTimer = null;
  }

  private withNativeLock<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.nativeQueue.then(operation, operation);
    this.nativeQueue = result.then(() => undefined, () => undefined);
    return result;
  }

  private emit() { for (const listener of this.listeners) listener(this.currentOwner ?? this.pendingOwner); }
}
