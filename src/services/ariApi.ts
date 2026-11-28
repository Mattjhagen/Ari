import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import type { RecordingSession } from '@/persistence/database';

const API_BASE_KEY = 'ari.api.baseUrl';
const TOKEN_KEY = (accountId: string) => `ari.api.token.${Array.from(accountId, c => c.codePointAt(0)?.toString(16)).join('-')}`;

export type RemoteRecording = {
  id: string; state: string; createdAt: string; updatedAt?: string; durationMs: number;
  upload: { state: string; checksum?: string; bytes?: number };
  attempts: number; transcript?: string; transcriptSegments?: Array<{ startMs: number; endMs: number; speaker: string; text: string }>; coaching?: Record<string, unknown>;
  debrief?: { url: string; checksum: string; bytes: number }; error?: string;
};

export async function saveApiBaseUrl(value: string) {
  const normalized = value.trim().replace(/\/$/, '');
  const parsed = new URL(normalized);
  if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1', '10.0.2.2'].includes(parsed.hostname)) throw new Error('Use HTTPS for a remote Ari backend.');
  await SecureStore.setItemAsync(API_BASE_KEY, normalized, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return normalized;
}

export async function loadApiBaseUrl() { return SecureStore.getItemAsync(API_BASE_KEY); }
export async function hasBackendCredentials(accountId: string) {
  const [base, token] = await Promise.all([loadApiBaseUrl(), SecureStore.getItemAsync(TOKEN_KEY(accountId))]);
  return Boolean(base && token);
}
export async function saveApiToken(accountId: string, token: string) {
  const normalized = token.trim();
  if (normalized.split('.').length !== 3 || normalized.length < 80) throw new Error('Enter a valid Ari session token.');
  await SecureStore.setItemAsync(TOKEN_KEY(accountId), normalized, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}
export async function clearApiToken(accountId: string) { await SecureStore.deleteItemAsync(TOKEN_KEY(accountId)); }

async function authenticatedRequest(accountId: string, path: string, init: RequestInit = {}) {
  const [base, token] = await Promise.all([loadApiBaseUrl(), SecureStore.getItemAsync(TOKEN_KEY(accountId))]);
  if (init.signal?.aborted) throw new Error('Audio request was cancelled.');
  if (!base || !token) throw new Error('Connect an authenticated Ari backend in Settings.');
  const response = await fetch(`${base}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.headers as Record<string, string> | undefined) } });
  if (response.status === 401) throw new Error('Ari backend session expired. Reconnect to continue syncing.');
  return response;
}

export async function validateBackendSession(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/session');
  if (!response.ok) throw new Error(`Ari backend connection failed (${response.status}).`);
  const body = await response.json() as { accountId: string };
  if (body.accountId !== accountId) throw new Error('This session belongs to a different account.');
  return true;
}

export async function calculateFileSha256(uri: string) {
  const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function uploadRecording(session: RecordingSession, expectedChecksum: string) {
  if (!session.localUri) throw new Error('The pending recording file is missing.');
  const [base, token, currentChecksum] = await Promise.all([
    loadApiBaseUrl(), SecureStore.getItemAsync(TOKEN_KEY(session.accountId)), calculateFileSha256(session.localUri),
  ]);
  if (!base || !token) throw new Error('Connect an authenticated Ari backend in Settings.');
  if (currentChecksum !== expectedChecksum) throw new Error('Local recording checksum changed before upload.');
  const metadata = encodeURIComponent(JSON.stringify({ createdAt: session.createdAt, durationMs: session.durationMs }));
  const result = await FileSystem.uploadAsync(`${base}/v1/recordings`, session.localUri, {
    httpMethod: 'POST', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      authorization: `Bearer ${token}`, 'content-type': 'audio/mp4', 'x-recording-id': session.id,
      'x-content-sha256': currentChecksum, 'x-recording-metadata': metadata,
      'x-ari-audio-scope': session.audioScope === 'synthetic' ? 'synthetic' : 'unverified',
      'x-voice-id': session.voiceId ?? 'SAz9YHcvj6GT2YYXdXww', 'x-voice-speed': String(session.voiceSpeed ?? 1),
    },
  });
  let body: RemoteRecording;
  try { body = JSON.parse(result.body) as RemoteRecording; } catch { throw new Error(`Ari upload returned an invalid response (${result.status}).`); }
  if (result.status < 200 || result.status >= 300) throw new Error('error' in body ? String((body as unknown as { error: string }).error) : `Ari upload failed (${result.status}).`);
  if (body.upload?.checksum !== currentChecksum || !['verified', 'processing'].includes(body.upload?.state)) throw new Error('Ari did not confirm the uploaded checksum.');
  return { ...body, checksum: currentChecksum };
}

export async function getRemoteRecording(accountId: string, id: string) {
  const response = await authenticatedRequest(accountId, `/v1/recordings/${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error(`Recording status is unavailable (${response.status}).`);
  return response.json() as Promise<RemoteRecording>;
}

export async function listRemoteRecordings(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/recordings');
  if (!response.ok) throw new Error(`Recording list is unavailable (${response.status}).`);
  return (await response.json() as { recordings: RemoteRecording[] }).recordings;
}

export async function getAudioUrl(accountId: string, id: string, kind: 'original' | 'debrief', signal?: AbortSignal) {
  const response = await authenticatedRequest(accountId, `/v1/recordings/${encodeURIComponent(id)}/${kind}`, { signal });
  if (!response.ok) throw new Error(`Audio is not available (${response.status}).`);
  const body = await response.json() as { url: string };
  const parsed = new URL(body.url);
  if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) throw new Error('The audio URL is not secure.');
  return body.url;
}

export async function getVoiceCatalog(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/voices');
  if (!response.ok) throw new Error(`Voice availability is unavailable (${response.status}).`);
  return (await response.json() as { voices: Array<{ id: string; available: boolean; previewAvailable: boolean; unavailableReason?: string | null }> }).voices;
}

export async function getVoicePreview(accountId: string, voiceId: string, speed: number, signal?: AbortSignal) {
  const response = await authenticatedRequest(accountId, `/v1/voices/${encodeURIComponent(voiceId)}/preview?speed=${encodeURIComponent(speed)}`, { signal });
  if (!response.ok) throw new Error(`Voice preview is unavailable (${response.status}).`);
  return response.json() as Promise<{ url: string; checksum: string; cached: boolean }>;
}

export async function deleteRemoteRecording(accountId: string, id: string) {
  const response = await authenticatedRequest(accountId, `/v1/recordings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Recording deletion failed (${response.status}).`);
}

export async function retryRemoteRecording(accountId: string, id: string) {
  const response = await authenticatedRequest(accountId, `/v1/recordings/${encodeURIComponent(id)}/retry`, { method: 'POST' });
  if (!response.ok) throw new Error(`Processing retry could not be started (${response.status}).`);
  return response.json() as Promise<RemoteRecording>;
}
