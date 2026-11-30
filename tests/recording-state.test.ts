import { RecordingStateGate } from '../src/audio/recordingState';

describe('recording command gate', () => {
  it('serializes start and stop requests so duplicate taps cannot create sessions', () => {
    const gate = new RecordingStateGate();
    expect(gate.beginStart()).toBe(true);
    expect(gate.beginStart()).toBe(false);
    expect(gate.markRecording()).toBe(true);
    expect(gate.markRecording()).toBe(false);
    expect(gate.beginStop('confirmed-user')).toBe(true);
    expect(gate.beginStop('confirmed-user')).toBe(false);
    expect(gate.finishStop()).toBe(true);
    expect(gate.beginStart()).toBe(true);
  });

  it('only reaches recording stop through a confirmed user action or system interruption', () => {
    const gate = new RecordingStateGate();
    gate.beginStart();
    gate.markRecording();
    expect(gate.beginStop('system-interruption')).toBe(true);
    expect(gate.getPhase()).toBe('finalizing');
  });

  it('returns failed starts to idle without retaining microphone ownership state', () => {
    const gate = new RecordingStateGate();
    gate.beginStart();
    expect(gate.failStart()).toBe(true);
    expect(gate.getPhase()).toBe('idle');
    expect(gate.beginStart()).toBe(true);
  });
});
