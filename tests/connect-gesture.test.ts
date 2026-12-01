import { connectPresentation, orbModeForSwipe } from '../src/connect/gesture';

describe('Ari Connect orb interaction', () => {
  test('only deliberate horizontal swipes change mode', () => {
    expect(orbModeForSwipe(-90, 10, 'intelligence')).toBe('connect');
    expect(orbModeForSwipe(90, 10, 'connect')).toBe('intelligence');
    expect(orbModeForSwipe(-40, 0, 'intelligence')).toBe('intelligence');
    expect(orbModeForSwipe(-90, 90, 'intelligence')).toBe('intelligence');
    expect(orbModeForSwipe(-120, 0, 'intelligence', true)).toBe('intelligence');
  });

  test('floor grant without media transport never reports transmitting', () => {
    expect(connectPresentation({ connected: true, busy: false, floorGranted: true, transportAvailable: false, requesting: false })).toBe('unavailable');
    expect(connectPresentation({ connected: true, busy: true, floorGranted: false, transportAvailable: false, requesting: false })).toBe('busy');
    expect(connectPresentation({ connected: false, busy: false, floorGranted: false, transportAvailable: false, requesting: false })).toBe('disconnected');
  });

  test('transmitting requires confirmed microphone publication', () => {
    expect(connectPresentation({ connected: true, busy: false, floorGranted: true, transportAvailable: true, requesting: false, publishing: true })).toBe('transmitting');
    expect(connectPresentation({ connected: true, busy: false, floorGranted: true, transportAvailable: true, requesting: false, publishing: false })).toBe('requesting');
    expect(connectPresentation({ connected: true, busy: false, floorGranted: false, transportAvailable: true, requesting: false, receiving: true })).toBe('receiving');
    expect(connectPresentation({ connected: true, connecting: false, reconnecting: true, busy: false, floorGranted: false, transportAvailable: true, requesting: false })).toBe('reconnecting');
  });
});
