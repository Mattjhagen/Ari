export type OrbMode = 'intelligence' | 'connect';

/** Only deliberate, predominantly horizontal drags switch orb modes. */
export function orbModeForSwipe(dx: number, dy: number, current: OrbMode, recording = false): OrbMode {
  if (recording || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.25) return current;
  if (dx < 0 && current === 'intelligence') return 'connect';
  if (dx > 0 && current === 'connect') return 'intelligence';
  return current;
}

export type ConnectState = 'disconnected' | 'connecting' | 'ready' | 'requesting' | 'transmitting' | 'receiving' | 'busy' | 'reconnecting' | 'muted' | 'unavailable';

/** The app never reports transmitting without confirmed microphone publication. */
export function connectPresentation(input: { connected: boolean; connecting?: boolean; reconnecting?: boolean; receiving?: boolean; busy: boolean; floorGranted: boolean; transportAvailable: boolean; requesting: boolean; publishing?: boolean }): ConnectState {
  if (input.requesting) return 'requesting';
  if (input.reconnecting) return 'reconnecting';
  if (input.connecting) return 'connecting';
  if (!input.connected) return 'disconnected';
  if (input.busy) return 'busy';
  if (input.publishing && input.floorGranted && input.transportAvailable) return 'transmitting';
  if (input.receiving) return 'receiving';
  if (input.floorGranted && !input.transportAvailable) return 'unavailable';
  if (input.floorGranted && !input.publishing) return 'requesting';
  return input.transportAvailable ? 'ready' : 'unavailable';
}
