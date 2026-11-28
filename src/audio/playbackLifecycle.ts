export type AudioPlayerPort = {
  pause(): void;
  replace(source: { uri: string }): void;
  play(): void;
};

/** Guards native player calls and invalidates async loads when their owner changes. */
export class AudioPlaybackLifecycle {
  private active = true;
  private playing = false;
  private generation = 0;
  private currentOwner: string | null = null;
  private pendingOwner: string | null = null;
  private listeners = new Set<(owner: string | null) => void>();

  constructor(private readonly player: AudioPlayerPort) {}

  activate() {
    this.active = true;
    this.generation += 1;
    this.playing = false;
    this.currentOwner = null;
    this.pendingOwner = null;
    this.emit();
  }

  async playAfter(owner: string, resolveUri: () => Promise<string | null>) {
    if (!this.active) return false;
    const generation = ++this.generation;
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
    this.player.replace({ uri });
    if (!this.active || generation !== this.generation || this.pendingOwner !== owner) return false;
    this.player.play();
    this.playing = true;
    this.currentOwner = owner;
    this.pendingOwner = null;
    this.emit();
    return true;
  }

  pause(owner?: string) {
    if (owner && this.currentOwner !== owner && this.pendingOwner !== owner) return false;
    this.generation += 1;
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

  private emit() { for (const listener of this.listeners) listener(this.currentOwner ?? this.pendingOwner); }
}
