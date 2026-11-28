export type MicrophoneOwner = 'sales-recording' | 'private-assistant' | 'team-ptt' | 'incoming-team-audio';

export type MicrophoneSession = { owner: MicrophoneOwner; accountId: string; sessionId: string };

/** Process-local arbiter. Native recorders must acquire before touching the microphone. */
class AudioSessionController {
  private current: MicrophoneSession | null = null;
  private listeners = new Set<(session: MicrophoneSession | null) => void>();

  acquire(next: MicrophoneSession) {
    if (this.current) {
      if (this.current.sessionId === next.sessionId && this.current.accountId === next.accountId && this.current.owner === next.owner) return;
      throw new Error(`Microphone is already owned by ${this.current.owner}.`);
    }
    this.current = next;
    this.emit();
  }

  release(sessionId: string) {
    if (this.current?.sessionId !== sessionId) return false;
    this.current = null;
    this.emit();
    return true;
  }

  getOwner() { return this.current; }

  isActiveSession(sessionId: string) { return this.current?.sessionId === sessionId; }

  subscribe(listener: (session: MicrophoneSession | null) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() { for (const listener of this.listeners) listener(this.current); }
}

export const audioSessionController = new AudioSessionController();
