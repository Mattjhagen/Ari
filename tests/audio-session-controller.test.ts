import { audioSessionController } from '../src/audio/sessionController';

describe('central audio session ownership', () => {
  afterEach(() => { audioSessionController.release('recording-a'); audioSessionController.release('assistant-b'); });

  it('allows only one microphone owner at a time', () => {
    audioSessionController.acquire({ owner: 'sales-recording', accountId: 'acct-a', sessionId: 'recording-a' });
    expect(() => audioSessionController.acquire({ owner: 'private-assistant', accountId: 'acct-a', sessionId: 'assistant-b' })).toThrow('Microphone is already owned');
    expect(audioSessionController.getOwner()?.owner).toBe('sales-recording');
  });

  it('releases only the matching owner and supports a deliberate next mode', () => {
    audioSessionController.acquire({ owner: 'sales-recording', accountId: 'acct-a', sessionId: 'recording-a' });
    expect(audioSessionController.release('wrong-session')).toBe(false);
    expect(audioSessionController.release('recording-a')).toBe(true);
    audioSessionController.acquire({ owner: 'team-ptt', accountId: 'acct-a', sessionId: 'assistant-b' });
    expect(audioSessionController.getOwner()?.owner).toBe('team-ptt');
  });

  it('identifies a live capture so startup recovery cannot encrypt an open file', () => {
    audioSessionController.acquire({ owner: 'sales-recording', accountId: 'acct-a', sessionId: 'recording-a' });
    expect(audioSessionController.isActiveSession('recording-a')).toBe(true);
    expect(audioSessionController.isActiveSession('other')).toBe(false);
  });
});
