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
  title?: string; outcome?: string; trainingRelevance?: string; categories?: string[]; language?: string;
  transcriptionProvenance?: Record<string, unknown>; analysisProvenance?: Record<string, unknown>; speechState?: string;
  debrief?: { url: string; checksum: string; bytes: number }; error?: string;
};

export type IntelCategory = 'for-you' | 'industry' | 'technology' | 'sales' | 'local' | 'business' | 'personal' | 'health';
export type IntelArticle = {
  id: string; title: string; publisher: string; canonicalUrl: string; publishedAt: string; retrievedAt: string;
  imageUrl?: string; imageAlt?: string; imageAttribution?: string; imageProvenance?: 'rss-media-thumbnail' | 'rss-media-content' | 'rss-image-enclosure' | 'rss-embedded-image' | 'open-graph' | 'twitter-card' | 'json-ld-article-image'; imageRights?: 'publisher-permitted' | 'public-domain' | 'licensed' | 'disabled'; imageRightsUrl?: string; imageWidth?: number; imageHeight?: number; imageContentType?: string; imageValidationStatus?: 'feed-metadata-only' | 'validated'; imagePermissionStatus?: string; imageChecksum?: string; imageCacheId?: string; imageContext?: 'publisher-editorial' | 'illustrative-topic'; imageLicense?: string; imageCacheAllowed?: boolean; description: string; topics: string[]; categories: IntelCategory[]; sourceId: string;
  score?: number; relevanceReason?: string; matchedTopics?: string[]; saved?: boolean; feedback?: string | null;
  summary?: null; summaryState?: 'unavailable'; sourceExcerpt?: string | null;
};
export type IntelPreferences = { topics: string[]; publishers: string[]; timezone: string; briefingTime: string; briefingEnabled: boolean };
export type IntelSource = { id: string; publisher: string; topics: string[]; categories: IntelCategory[]; status?: string; checkedAt?: string | null; articleCount?: number };
export type ProviderCapability = { id: string; adapterImplemented: boolean; configured: boolean; selected: boolean; requestAuthorized: boolean; status: string; health: 'not-checked'; capabilities: { reasoning: boolean; structuredReasoning: boolean; streaming: boolean; transcription: boolean; speech: boolean; embeddings: boolean }; modelIdentifiersConfigured: number };
export type ConnectDestination = { id: string; label: string; kind: 'person' | 'group' | 'team' | 'region' };
export type ConnectFloorLease = { granted: boolean; state: 'granted' | 'busy'; leaseId?: string; expiresAt?: string; leaseMs?: number; retryAfterMs?: number };

export async function getConnectDestinations(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/connect/destinations');
  if (!response.ok) throw new Error(response.status === 503 ? 'Ari Connect channels are not configured on this backend.' : `Ari Connect is unavailable (${response.status}).`);
  return response.json() as Promise<{ destinations: ConnectDestination[]; transport: 'unavailable' | 'livekit' }>;
}

export async function requestConnectFloor(accountId: string, destinationId: string, clientId: string) {
  const response = await authenticatedRequest(accountId, `/v1/connect/floor/${encodeURIComponent(destinationId)}/request`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientId }) });
  if (!response.ok) throw new Error(response.status === 403 ? 'This session is not authorized to transmit on that channel.' : `Speaking floor could not be requested (${response.status}).`);
  return response.json() as Promise<ConnectFloorLease>;
}

export async function getConnectRoomToken(accountId: string, destinationId: string, clientId: string) {
  const response = await authenticatedRequest(accountId, '/v1/connect/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinationId, clientId }) });
  if (!response.ok) throw new Error(`Ari Connect room authorization is unavailable (${response.status}).`);
  return response.json() as Promise<{ url: string; token: string; identity: string; expiresInSeconds: number }>;
}

export async function releaseConnectFloor(accountId: string, destinationId: string, leaseId: string) {
  const response = await authenticatedRequest(accountId, `/v1/connect/floor/${encodeURIComponent(destinationId)}/release`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ leaseId }) });
  if (!response.ok) throw new Error(`Speaking floor release could not be confirmed (${response.status}).`);
  return response.json() as Promise<{ released: boolean; state: string }>;
}

export async function renewConnectFloor(accountId: string, destinationId: string, clientId: string, leaseId: string) {
  const response = await authenticatedRequest(accountId, `/v1/connect/floor/${encodeURIComponent(destinationId)}/heartbeat`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientId, leaseId }) });
  if (!response.ok) throw new Error(`Ari Connect floor lease could not be renewed (${response.status}).`);
  return response.json() as Promise<{ renewed: boolean; expiresAt?: string; leaseMs?: number }>;
}

export type PrivateConversationMessage = { id: string; idempotencyKey?: string; role: 'user' | 'assistant'; content: string; createdAt: string; state: string; provenance?: { provider: string; model?: string; durationMs?: number } | null };
export type PrivateConversation = { id: string; title: string; titleSource?: string; createdAt: string; updatedAt: string; pinned: boolean; archived: boolean; generationState?: string; messages?: PrivateConversationMessage[]; lastMessage?: string };

export async function getProviderCapabilities(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/intelligence/capabilities');
  if (!response.ok) throw new Error(`Provider capability status is unavailable (${response.status}).`);
  return response.json() as Promise<{ cloudRequestsEnabled: boolean; providers: ProviderCapability[] }>;
}

export class AriRequestError extends Error {
  constructor(readonly status: number, fallback: string) {
    super(status === 403 ? 'The Ari service did not authorize this action. Check account access before trying again.'
      : status === 503 ? 'Ari is temporarily unavailable. Try again when service is restored.'
      : `${fallback} (HTTP ${status}).`);
  }
}

export function newPrivateMessageKey() { return Crypto.randomUUID().replaceAll('-', ''); }

export async function listPrivateConversations(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/conversations');
  if (!response.ok) throw new AriRequestError(response.status, 'Private conversations are unavailable');
  return (await response.json() as { conversations: PrivateConversation[] }).conversations;
}

export async function createPrivateConversation(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/conversations', { method: 'POST' });
  if (!response.ok) throw new AriRequestError(response.status, 'A private conversation could not be created');
  return (await response.json() as { conversation: PrivateConversation }).conversation;
}

export async function getPrivateConversation(accountId: string, conversationId: string) {
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}`);
  if (!response.ok) throw new AriRequestError(response.status, 'Private conversation is unavailable');
  return (await response.json() as { conversation: PrivateConversation }).conversation;
}

export async function sendPrivateMessage(accountId: string, conversationId: string, text: string, articleId?: string, idempotencyKey = newPrivateMessageKey()) {
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, idempotencyKey, ...(articleId ? { articleId } : {}) }) });
  if (!response.ok) throw new AriRequestError(response.status, 'Ari could not answer this message');
  return (await response.json() as { conversation: PrivateConversation }).conversation;
}

export async function retryPrivateMessage(accountId: string, conversationId: string) {
  const idempotencyKey = `retry-${Date.now().toString(36)}-${(await Crypto.randomUUID()).replaceAll('-', '')}`;
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}/retry`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idempotencyKey }) });
  if (!response.ok) throw new AriRequestError(response.status, 'Ari could not retry the response');
  return (await response.json() as { conversation: PrivateConversation }).conversation;
}

export async function updatePrivateConversation(accountId: string, conversationId: string, patch: { title?: string; pinned?: boolean; archived?: boolean }) {
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) });
  if (!response.ok) throw new Error(`Conversation changes could not be saved (${response.status}).`);
  return (await response.json() as { conversation: PrivateConversation }).conversation;
}

export async function deletePrivateConversation(accountId: string, conversationId: string) {
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}`, { method: 'DELETE' });
  if (!response.ok) throw new Error(`Conversation deletion failed (${response.status}).`);
}

export async function cancelPrivateResponse(accountId: string, conversationId: string) {
  const response = await authenticatedRequest(accountId, `/v1/conversations/${encodeURIComponent(conversationId)}/cancel`, { method: 'POST' });
  if (!response.ok) throw new Error(`Response cancellation failed (${response.status}).`);
}

export async function getIntelFeed(accountId: string, category: IntelCategory, signal?: AbortSignal) {
  const response = await authenticatedRequest(accountId, `/v1/intel/feed?category=${encodeURIComponent(category)}&limit=30`, { signal });
  if (!response.ok) throw new Error(`Intel feed is unavailable (${response.status}).`);
  return response.json() as Promise<{ articles: IntelArticle[]; categories: IntelCategory[]; preferences: IntelPreferences; savedIds: string[]; feedback: Record<string, string>; personalized: boolean; rankingMethod: string; fetchedAt: string | null; sources: Array<{ id: string; publisher: string; topics: string[]; categories: IntelCategory[]; status: string; checkedAt: string | null; articleCount: number }> }>;
}

export async function refreshIntel(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/intel/refresh', { method: 'POST' });
  if (!response.ok) throw new Error(`Research refresh is unavailable (${response.status}).`);
  return response.json() as Promise<{ refreshed: boolean; cached: boolean; articleCount: number; newArticleCount?: number; fetchedAt: string | null; sources: Record<string, { state: string; articleCount: number; checkedAt: string; error?: string }> }>;
}

export async function getIntelSources(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/intel/sources');
  if (!response.ok) throw new Error(`Intel source registry is unavailable (${response.status}).`);
  return (await response.json() as { sources: IntelSource[] }).sources;
}

export async function getIntelPreferences(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/intel/preferences');
  if (!response.ok) throw new Error(`Intel preferences are unavailable (${response.status}).`);
  return (await response.json() as { preferences: IntelPreferences }).preferences;
}

export async function saveIntelPreferences(accountId: string, preferences: IntelPreferences) {
  const response = await authenticatedRequest(accountId, '/v1/intel/preferences', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ preferences }) });
  if (!response.ok) throw new Error(`Intel preferences could not sync (${response.status}).`);
  return (await response.json() as { preferences: IntelPreferences }).preferences;
}

export async function applyIntelAction(accountId: string, action: { articleId: string; action: 'save' | 'feedback' | 'follow-topic'; value: boolean | string }) {
  const response = await authenticatedRequest(accountId, '/v1/intel/actions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) });
  if (!response.ok) throw new Error(`Intel action could not sync (${response.status}).`);
  return response.json() as Promise<{ savedIds: string[]; feedback: Record<string, string>; preferences: IntelPreferences }>;
}

export async function getIntelArticle(accountId: string, articleId: string, signal?: AbortSignal) {
  const response = await authenticatedRequest(accountId, `/v1/intel/articles/${encodeURIComponent(articleId)}`, { signal });
  if (!response.ok) throw new Error(`Intel story is unavailable (${response.status}).`);
  return (await response.json() as { article: IntelArticle }).article;
}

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

export async function getRecordingAuthorization(accountId: string) {
  const response = await authenticatedRequest(accountId, '/v1/session');
  if (!response.ok) throw new AriRequestError(response.status, 'Recording authorization unavailable');
  const body = await response.json() as { accountId: string; recordingAuthorization?: { fieldCapture?: boolean; fieldUpload?: boolean; fieldProcessing?: boolean; retentionDays?: number } };
  if (body.accountId !== accountId) throw new Error('The recording authorization belongs to a different account.');
  return body.recordingAuthorization;
}

export async function requestFieldProcessing(accountId: string, recordingId: string) {
  const response = await authenticatedRequest(accountId, `/v1/recordings/${encodeURIComponent(recordingId)}/process`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ consentVersion: 'field-ai-processing-consent-v1', consentAcknowledgedAt: new Date().toISOString() }),
  });
  if (!response.ok) throw new AriRequestError(response.status, 'Field processing could not be authorized');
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

export class RecordingUploadError extends Error {
  constructor(message: string, readonly status: number, readonly retryAt?: number) {
    super(message);
  }
}

export async function uploadRecording(session: RecordingSession, expectedChecksum: string) {
  if (!session.localUri) throw new Error('The pending recording file is missing.');
  const [base, token, currentChecksum] = await Promise.all([
    loadApiBaseUrl(), SecureStore.getItemAsync(TOKEN_KEY(session.accountId)), calculateFileSha256(session.localUri),
  ]);
  if (!base || !token) throw new Error('Connect an authenticated Ari backend in Settings.');
  if (currentChecksum !== expectedChecksum) throw new Error('Local recording checksum changed before upload.');
  const fieldUpload = session.audioScope === 'field-consented';
  if (fieldUpload && (!session.consentAcknowledgedAt || !session.fieldUploadConsentAt)) throw new Error('Field upload requires recording consent and separate private-upload consent.');
  let uploadGrant: string | undefined;
  if (fieldUpload) {
    const file = await FileSystem.getInfoAsync(session.localUri);
    if (!file.exists || !file.size) throw new Error('The finalized recording size could not be verified.');
    if (!session.fieldSessionId) throw new Error('The field session identifier is missing; recording remains on this device.');
    const response = await authenticatedRequest(session.accountId, '/v1/recordings/upload-grants', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recordingId: session.id, fieldSessionId: session.fieldSessionId, checksum: currentChecksum, bytes: file.size, mimeType: 'audio/mp4', durationMs: session.durationMs, createdAt: session.createdAt, consentVersion: 'field-recording-consent-v1', consentAcknowledgedAt: session.consentAcknowledgedAt, uploadConsentVersion: 'field-cloud-upload-consent-v1', uploadConsentAcknowledgedAt: session.fieldUploadConsentAt }) });
    if (!response.ok) throw new RecordingUploadError('Private upload authorization is unavailable. The encrypted original remains on this device.', response.status);
    const grant = await response.json() as { grant?: string };
    if (!grant.grant) throw new Error('The backend returned no field upload grant.');
    uploadGrant = grant.grant;
  }
  const metadata = encodeURIComponent(JSON.stringify({ createdAt: session.createdAt, durationMs: session.durationMs, ...(fieldUpload ? { fieldSessionId: session.fieldSessionId, consentVersion: 'field-recording-consent-v1', consentAcknowledgedAt: session.consentAcknowledgedAt, uploadConsentVersion: 'field-cloud-upload-consent-v1', uploadConsentAcknowledgedAt: session.fieldUploadConsentAt } : {}) }));
  const result = await FileSystem.uploadAsync(`${base}/v1/recordings`, session.localUri, {
    httpMethod: 'POST', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    headers: {
      authorization: `Bearer ${token}`, 'content-type': 'audio/mp4', 'x-recording-id': session.id,
      'x-content-sha256': currentChecksum, 'x-recording-metadata': metadata,
      'x-ari-audio-scope': session.audioScope === 'synthetic' ? 'synthetic' : fieldUpload ? 'field-consented' : 'unverified',
      ...(uploadGrant ? { 'x-ari-upload-grant': uploadGrant } : {}),
      'x-voice-id': session.voiceId ?? 'SAz9YHcvj6GT2YYXdXww', 'x-voice-speed': String(session.voiceSpeed ?? 1),
    },
  });
  if (result.status < 200 || result.status >= 300) {
    const retryAfter = Object.entries(result.headers).find(([name]) => name.toLowerCase() === 'retry-after')?.[1];
    const retryAt = result.status === 429 && retryAfter
      ? /^\d+$/.test(retryAfter) ? Date.now() + Number(retryAfter) * 1000 : Date.parse(retryAfter)
      : undefined;
    let message = result.status === 401 ? 'The Ari session expired. Sign in to retry.' : `Ari upload failed (${result.status}).`;
    try {
      const failure = JSON.parse(result.body) as { error?: string };
      if (result.status !== 401 && typeof failure.error === 'string') message = failure.error;
    } catch { /* the HTTP status still classifies the failure */ }
    throw new RecordingUploadError(message, result.status, Number.isFinite(retryAt) ? retryAt : undefined);
  }
  let body: RemoteRecording;
  try { body = JSON.parse(result.body) as RemoteRecording; } catch { throw new Error(`Ari upload returned an invalid response (${result.status}).`); }
  if (body.upload?.checksum !== currentChecksum || body.upload.state !== 'verified') throw new Error('Ari did not confirm the uploaded checksum.');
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
  if (!response.ok) throw new AriRequestError(response.status, 'Processing retry could not be started');
  return response.json() as Promise<RemoteRecording>;
}
