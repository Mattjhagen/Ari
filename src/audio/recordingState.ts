export type RecordingPhase = 'idle' | 'starting' | 'recording' | 'finalizing';
export type RecordingStopOrigin = 'confirmed-user' | 'system-interruption' | 'duration-limit';

/** A small command gate prevents double starts and accidental user stops. */
export class RecordingStateGate {
  private phase: RecordingPhase = 'idle';

  getPhase() { return this.phase; }

  beginStart() {
    if (this.phase !== 'idle') return false;
    this.phase = 'starting';
    return true;
  }

  markRecording() {
    if (this.phase !== 'starting') return false;
    this.phase = 'recording';
    return true;
  }

  failStart() {
    if (this.phase !== 'starting') return false;
    this.phase = 'idle';
    return true;
  }

  beginStop(origin: RecordingStopOrigin) {
    if (this.phase !== 'recording') return false;
    if (origin === 'confirmed-user' || origin === 'system-interruption' || origin === 'duration-limit') {
      this.phase = 'finalizing';
      return true;
    }
    return false;
  }

  finishStop() {
    if (this.phase !== 'finalizing') return false;
    this.phase = 'idle';
    return true;
  }
}
