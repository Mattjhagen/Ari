import { audioSessionController } from '@/audio/sessionController';
import { acquireConnectMicrophone, connectMicrophoneSessionId, releaseConnectMicrophone } from '@/connect/microphoneOwnership';

describe('Ari Connect microphone ownership', () => {
  afterEach(() => {
    releaseConnectMicrophone('device-a');
    audioSessionController.release('recording-a');
  });

  it('refuses PTT while a field recording owns the microphone', () => {
    audioSessionController.acquire({ owner: 'sales-recording', accountId: 'acct-a', sessionId: 'recording-a' });
    expect(() => acquireConnectMicrophone('acct-a', 'device-a')).toThrow('Microphone is already owned');
  });

  it('releases PTT ownership so a recording can start afterward', () => {
    acquireConnectMicrophone('acct-a', 'device-a');
    expect(audioSessionController.getOwner()?.owner).toBe('team-ptt');
    expect(audioSessionController.isActiveSession(connectMicrophoneSessionId('device-a'))).toBe(true);
    expect(releaseConnectMicrophone('device-a')).toBe(true);
    audioSessionController.acquire({ owner: 'sales-recording', accountId: 'acct-a', sessionId: 'recording-a' });
    expect(audioSessionController.getOwner()?.owner).toBe('sales-recording');
  });
});
