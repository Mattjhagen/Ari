import { audioSessionController } from '@/audio/sessionController';

export function connectMicrophoneSessionId(clientId: string) {
  return `connect-${clientId}`;
}

/** Acquire exclusive native microphone ownership for team PTT. Field recording keeps priority. */
export function acquireConnectMicrophone(accountId: string, clientId: string) {
  audioSessionController.acquire({ owner: 'team-ptt', accountId, sessionId: connectMicrophoneSessionId(clientId) });
}

export function releaseConnectMicrophone(clientId: string) {
  return audioSessionController.release(connectMicrophoneSessionId(clientId));
}
