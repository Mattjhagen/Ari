import { createServer } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, stat } from 'node:fs/promises';
import { loadBackendConfig } from './config.mjs';
import { createProviders } from './providers.mjs';
import { configureJobDirectory, createUploadJob, deleteProcessingJob, expireOldJobs, listJobs, readJob, recoverJobs, runProcessingJob, saveJob } from './processing/jobs.mjs';
import { verifyMobileToken } from './auth.mjs';
import { createMicrosoftTokenVerifier } from './entra-auth.mjs';
import { listAriVoices } from './voice-registry.mjs';
import { isProcessingAuthorized } from './processing/authorization.mjs';
import { loadResearchSources } from './research/service.mjs';
import { createResearchService } from './research/service.mjs';
import { createConversationService } from './conversations/service.mjs';
import { providerCapabilityReport } from './intelligence/capabilities.mjs';
import { createFloorControl } from './connect/floor-control.mjs';
import { createLiveKitTransport } from './connect/livekit-transport.mjs';
import { FIELD_RECORDING_CONSENT_VERSION, FIELD_UPLOAD_CONSENT_VERSION, issueFieldUploadGrant, verifyFieldUploadGrant } from './field-upload-grants.mjs';

const DEFAULT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const idSafe = value => /^[A-Za-z0-9_-]{1,128}$/.test(value ?? '');
const listHas = (list, value) => list instanceof Set ? list.has(value) : Array.isArray(list) && list.includes(value);

function send(response, status, body, headers = {}) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  response.end(JSON.stringify(body));
}

async function readAudio(request, maxBytes) {
  const chunks = []; let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) throw Object.assign(new Error('Recording exceeds the upload limit.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

async function readJson(request, maxBytes = 32 * 1024) {
  const chunks = []; let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) throw Object.assign(new Error('Request exceeds the size limit.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks, length).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('JSON body must be an object.');
    return value;
  } catch { throw Object.assign(new Error('Request JSON is invalid.'), { status: 400 }); }
}

function publicJob(job, debriefUrl) {
  return {
    id: job.id, fieldSessionId: job.fieldSessionId, state: job.state, createdAt: job.createdAt, updatedAt: job.updatedAt,
    audioScope: job.audioScope ?? (job.synthetic ? 'synthetic' : 'unverified'),
    retentionDays: job.retentionDays,
    processingAuthorization: job.audioScope === 'field-consented' ? (job.fieldProcessingAuthorization?.grantedAt ? 'granted' : 'not-authorized') : undefined,
    durationMs: job.durationMs, upload: job.audio ? { state: 'verified', checksum: job.audio.checksum, bytes: job.audio.bytes } : { state: job.state === 'uploading' ? 'uploading' : 'pending' },
    attempts: job.attempts, transcript: job.transcript?.text, transcriptSegments: job.transcript?.segments, coaching: job.coaching,
    title: job.title, outcome: job.outcome, trainingRelevance: job.trainingRelevance, categories: job.categories, language: job.transcript?.language,
    transcriptionProvenance: job.transcriptionProvenance, analysisProvenance: job.analysisProvenance, speechState: job.speechState,
    debrief: job.debrief ? { url: debriefUrl, checksum: job.debrief.checksum, bytes: job.debrief.bytes } : undefined,
    error: ['retryable_error', 'authorization_blocked', 'speech_retryable', 'retry_wait'].includes(job.state) ? job.lastError : undefined,
    ...(job.nextRetryAt ? { nextRetryAt: job.nextRetryAt } : {}),
  };
}

function createAccountRateLimiter(config, now = () => Date.now()) {
  const buckets = new Map();
  return (accountId, isUpload = false) => {
    const current = now();
    let bucket = buckets.get(accountId);
    if (!bucket) {
      if (buckets.size >= 10_000) for (const [key, value] of buckets) if (current - value.lastSeen >= 60 * 60_000) buckets.delete(key);
      if (buckets.size >= 10_000) return false;
      bucket = { startedAt: current, requests: 0, uploadWindow: current, uploads: 0, lastSeen: current };
      buckets.set(accountId, bucket);
    }
    bucket.lastSeen = current;
    if (current - bucket.startedAt >= 60_000) { bucket.startedAt = current; bucket.requests = 0; }
    if (current - bucket.uploadWindow >= 60 * 60_000) { bucket.uploadWindow = current; bucket.uploads = 0; }
    if (bucket.requests >= (config.apiRequestsPerMinute ?? 120) || (isUpload && bucket.uploads >= (config.apiUploadsPerHour ?? 12))) return false;
    bucket.requests += 1;
    if (isUpload) bucket.uploads += 1;
    return true;
  };
}

export function createAriApi({ config, providers, schedule, research, conversations, connect, microsoftTokenVerifier, resolveEntitlements = async () => null }) {
  if (!config.entra?.enabled && (!config.apiTokenSecret || config.apiTokenSecret.length < 32)) throw new Error('ARI_API_TOKEN_SECRET must be configured with at least 32 characters before starting the development-auth API.');
  const verifyMicrosoftToken = config.entra?.enabled
    ? (microsoftTokenVerifier ?? createMicrosoftTokenVerifier(config.entra))
    : null;
  if (config.jobDirectory) configureJobDirectory(config.jobDirectory);
  const scheduleJob = schedule ?? (id => setTimeout(() => void runProcessingJob(id, { providers, config }).catch(() => {}), 0));
  const allowRequest = createAccountRateLimiter(config);
  const scheduleAuthorized = async id => {
    const job = await readJob(id);
    if (!isProcessingAuthorized(job, config)) return false;
    scheduleJob(id);
    return true;
  };
  const server = createServer({ maxHeaderSize: 8 * 1024 }, async (request, response) => {
    try {
      const url = new URL(request.url ?? '/', 'http://ari.internal');
      // Minimal liveness signal for local service managers. Keep this route
      // unauthenticated so monitoring does not need a bearer token; disclose no
      // provider, account, storage, or configuration details.
      if (request.method === 'GET' && url.pathname === '/healthz') return send(response, 200, { status: 'ok' });
      const authHeader = request.headers.authorization ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      let identity;
      if (verifyMicrosoftToken) {
        try { identity = await verifyMicrosoftToken(token); }
        catch (error) {
          const code = typeof error?.code === 'string' && /^[a-z0-9_]{1,64}$/.test(error.code) ? error.code : 'invalid_token';
          const status = code === 'tenant_not_allowed' ? 403 : 401;
          return send(response, status, { error: 'Microsoft authentication could not be authorized.', code }, status === 401 ? { 'www-authenticate': 'Bearer' } : {});
        }
        if (!identity) return send(response, 401, { error: 'Microsoft authentication could not be authorized.', code: 'invalid_token' }, { 'www-authenticate': 'Bearer' });
        if (request.method === 'GET' && url.pathname === '/v1/session') {
          let entitlement = null;
          try { entitlement = await resolveEntitlements({ tenantId: identity.tenantId, objectId: identity.objectId }); }
          catch { return send(response, 503, { error: 'Organization access could not be checked.', code: 'entitlement_check_unavailable' }); }
          return send(response, 200, { accountId: identity.accountId, authProvider: 'microsoft-entra', tenantId: identity.tenantId, objectId: identity.objectId, access: entitlement?.active === true ? 'licensed' : 'not_provisioned' });
        }
        let entitlement;
        try { entitlement = await resolveEntitlements({ tenantId: identity.tenantId, objectId: identity.objectId }); }
        catch { return send(response, 503, { error: 'Organization access could not be checked.', code: 'entitlement_check_unavailable' }); }
        if (!entitlement?.active || !Array.isArray(entitlement.scopes)) return send(response, 403, { error: 'Ari access has not been provisioned for this organization account.', code: 'organization_entitlement_required' });
        identity = { ...identity, organizationId: entitlement.organizationId, scope: entitlement.scopes };
      } else {
        identity = verifyMobileToken(token, config.apiTokenSecret);
        if (!identity) return send(response, 401, { error: 'Authentication required.' }, { 'www-authenticate': 'Bearer' });
        if (listHas(config.revokedTokenIds, identity.tokenId)) return send(response, 401, { error: 'Authentication required.' }, { 'www-authenticate': 'Bearer' });
      }
      const isUpload = request.method === 'POST' && url.pathname === '/v1/recordings';
      if (!allowRequest(identity.accountId, isUpload)) return send(response, 429, { error: 'Account request limit reached. Retry later.' }, { 'retry-after': isUpload ? '60' : '10' });
      const isIntelRoute = url.pathname === '/v1/intel' || url.pathname.startsWith('/v1/intel/');
      const isConversationRoute = url.pathname === '/v1/conversations' || url.pathname.startsWith('/v1/conversations/');
      const isCapabilityRoute = url.pathname === '/v1/intelligence/capabilities';
      const isConnectRoute = url.pathname === '/v1/connect/destinations' || url.pathname === '/v1/connect/token' || url.pathname.startsWith('/v1/connect/floor/');
      const isFieldGrantRoute = request.method === 'POST' && url.pathname === '/v1/recordings/upload-grants';
      const fieldProcessMatch = url.pathname.match(/^\/v1\/recordings\/([A-Za-z0-9_-]+)\/process$/);
      const needs = isFieldGrantRoute ? 'recordings:field-upload' : fieldProcessMatch ? 'recordings:field-process' : isConnectRoute ? request.method === 'POST' && (url.pathname.endsWith('/request') || url.pathname.endsWith('/heartbeat')) ? 'connect:transmit' : 'connect:read' : isCapabilityRoute ? 'intelligence:read' : isConversationRoute ? request.method === 'GET' ? 'private:read' : 'private:write' : isIntelRoute ? request.method === 'GET' ? 'intel:read' : 'intel:write' : url.pathname.includes('/voices') ? 'voices:read' : request.method === 'GET' ? 'recordings:read' : 'recordings:write';
      if (!identity.scope.includes(needs)) return send(response, 403, { error: 'The session lacks permission for this operation.' });

      if (isConnectRoute) {
        if (!connect) return send(response, 503, { error: 'Ari Connect channels are not configured.' });
        if (request.method === 'GET' && url.pathname === '/v1/connect/destinations') return send(response, 200, { destinations: connect.listDestinations(identity.accountId), transport: connect.transportAvailable ? 'livekit' : 'unavailable' });
        if (request.method === 'POST' && url.pathname === '/v1/connect/token') {
          const body = await readJson(request, 1024);
          if (Object.keys(body).some(key => !['destinationId', 'clientId'].includes(key)) || typeof body.destinationId !== 'string') return send(response, 400, { error: 'Ari Connect token request is invalid.' });
          return send(response, 200, await connect.roomToken(identity.accountId, body.destinationId, body.clientId));
        }
        const match = url.pathname.match(/^\/v1\/connect\/floor\/([^/]+)(?:\/(request|release|heartbeat))?$/);
        if (!match) return send(response, 404, { error: 'Ari Connect route not found.' });
        let destinationId;
        try { destinationId = decodeURIComponent(match[1]); } catch { return send(response, 400, { error: 'Ari Connect destination is invalid.' }); }
        const action = match[2];
        if (request.method === 'GET' && !action) return send(response, 200, await connect.status(identity.accountId, destinationId));
        if (request.method === 'POST' && action === 'request') {
          const body = await readJson(request, 1024);
          if (Object.keys(body).some(key => key !== 'clientId')) return send(response, 400, { error: 'Ari Connect request is invalid.' });
          return send(response, 200, await connect.requestFloor(identity.accountId, destinationId, body.clientId));
        }
        if (request.method === 'POST' && action === 'heartbeat') {
          const body = await readJson(request, 1024);
          if (Object.keys(body).some(key => !['clientId', 'leaseId'].includes(key))) return send(response, 400, { error: 'Ari Connect heartbeat is invalid.' });
          return send(response, 200, await connect.renewFloor(identity.accountId, destinationId, body.clientId, body.leaseId));
        }
        if (request.method === 'POST' && action === 'release') {
          const body = await readJson(request, 1024);
          if (Object.keys(body).some(key => key !== 'leaseId')) return send(response, 400, { error: 'Ari Connect release is invalid.' });
          return send(response, 200, await connect.releaseFloor(identity.accountId, destinationId, body.leaseId));
        }
        return send(response, 404, { error: 'Ari Connect route not found.' });
      }

      if (request.method === 'GET' && url.pathname === '/v1/session') {
        const capture = config.fieldCaptureEnabled === true && listHas(config.fieldCaptureAccountIds, identity.accountId) && identity.scope.includes('recordings:field-capture');
        const upload = capture && config.fieldUploadEnabled === true && listHas(config.fieldUploadAccountIds, identity.accountId) && identity.scope.includes('recordings:field-upload');
        const processing = upload && config.fieldProcessingEnabled === true && config.liveProcessingEnabled === true
          && listHas(config.fieldProcessingAccountIds, identity.accountId) && listHas(config.liveAccountIds, identity.accountId)
          && identity.scope.includes('recordings:field-process') && config.cloudProviderCallsEnabled === true && Boolean(config.usageLedger)
          && listHas(config.authorizedCloudProviders, config.transcriptionProvider) && listHas(config.authorizedCloudProviders, config.analysisProvider);
        return send(response, 200, { accountId: identity.accountId, recordingAuthorization: { fieldCapture: capture, fieldUpload: upload, fieldProcessing: processing, retentionDays: config.fieldRetentionDays ?? config.retentionDays } });
      }
      if (request.method === 'GET' && isCapabilityRoute) return send(response, 200, providerCapabilityReport(config));

      if (isConversationRoute) {
        if (!conversations) return send(response, 503, { error: 'Private conversation reasoning is unavailable.' });
        if (request.method === 'GET' && url.pathname === '/v1/conversations') return send(response, 200, { conversations: await conversations.list(identity.accountId) });
        if (request.method === 'POST' && url.pathname === '/v1/conversations') return send(response, 201, { conversation: await conversations.create(identity.accountId) });
        const conversationMatch = url.pathname.match(/^\/v1\/conversations\/([A-Za-z0-9_-]{8,128})(?:\/(messages|retry|cancel))?$/);
        if (!conversationMatch) return send(response, 404, { error: 'Private conversation route not found.' });
        const [, conversationId, action] = conversationMatch;
        if (request.method === 'GET' && !action) {
          const conversation = await conversations.get(identity.accountId, conversationId);
          return conversation ? send(response, 200, { conversation }) : send(response, 404, { error: 'Private conversation was not found.' });
        }
        if (request.method === 'PATCH' && !action) {
          const body = await readJson(request, 2048);
          if (Object.keys(body).some(key => !['title', 'pinned', 'archived'].includes(key)) || (body.title !== undefined && (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.length > 100)) || (body.pinned !== undefined && typeof body.pinned !== 'boolean') || (body.archived !== undefined && typeof body.archived !== 'boolean')) return send(response, 400, { error: 'Conversation changes are invalid.' });
          const conversation = await conversations.update(identity.accountId, conversationId, body);
          return conversation ? send(response, 200, { conversation }) : send(response, 404, { error: 'Private conversation was not found.' });
        }
        if (request.method === 'DELETE' && !action) return await conversations.delete(identity.accountId, conversationId) ? send(response, 200, { deleted: true }) : send(response, 404, { error: 'Private conversation was not found.' });
        if (request.method === 'POST' && action === 'messages') {
          const body = await readJson(request, 8192);
          if (Object.keys(body).some(key => !['text', 'idempotencyKey', 'articleId'].includes(key)) || typeof body.text !== 'string' || !body.text.trim() || body.text.length > 4000 || typeof body.idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{12,128}$/.test(body.idempotencyKey)) return send(response, 400, { error: 'Message text or idempotency key is invalid.' });
          let context;
          if (body.articleId !== undefined) {
            if (!/^[a-f0-9]{64}$/.test(body.articleId) || !research) return send(response, 400, { error: 'Article context is invalid or unavailable.' });
            const article = await research.detail(identity.accountId, body.articleId);
            if (!article) return send(response, 404, { error: 'The referenced article is no longer available.' });
            context = { title: article.title, publisher: article.publisher, canonicalUrl: article.canonicalUrl, publishedAt: article.publishedAt, description: article.description };
          }
          const conversation = await conversations.send(identity.accountId, conversationId, body.text.trim(), body.idempotencyKey, { context });
          return send(response, 200, { conversation });
        }
        if (request.method === 'POST' && action === 'retry') {
          const body = await readJson(request, 1024);
          if (Object.keys(body).some(key => key !== 'idempotencyKey') || typeof body.idempotencyKey !== 'string' || !/^[A-Za-z0-9_-]{12,128}$/.test(body.idempotencyKey)) return send(response, 400, { error: 'Retry key is invalid.' });
          const conversation = await conversations.send(identity.accountId, conversationId, '', body.idempotencyKey, { retry: true });
          return send(response, 200, { conversation });
        }
        if (request.method === 'POST' && action === 'cancel') return send(response, 200, { cancelled: await conversations.cancel(identity.accountId, conversationId) });
        return send(response, 404, { error: 'Private conversation route not found.' });
      }

      if (request.method === 'GET' && url.pathname === '/v1/voices') {
        return send(response, 200, { voices: listAriVoices(config.availableVoiceIds) });
      }

      if (isIntelRoute) {
        if (!research) return send(response, 503, { error: 'Ari Intel research is not configured.' });
        if (request.method === 'GET' && url.pathname === '/v1/intel/sources') return send(response, 200, { sources: research.sources });
        if (request.method === 'GET' && url.pathname === '/v1/intel/preferences') return send(response, 200, { preferences: await research.getPreferences(identity.accountId) });
        if (request.method === 'PUT' && url.pathname === '/v1/intel/preferences') {
          const body = await readJson(request);
          return send(response, 200, { preferences: await research.savePreferences(identity.accountId, body.preferences) });
        }
        if (request.method === 'GET' && url.pathname === '/v1/intel/feed') {
          const category = url.searchParams.get('category') ?? 'for-you';
          const limit = Number(url.searchParams.get('limit') ?? 30);
          if (!Number.isInteger(limit) || limit < 1 || limit > 40) return send(response, 400, { error: 'Intel page size is invalid.' });
          return send(response, 200, await research.list(identity.accountId, category, limit));
        }
        if (request.method === 'POST' && url.pathname === '/v1/intel/refresh') return send(response, 200, await research.refresh());
        const articleMatch = url.pathname.match(/^\/v1\/intel\/articles\/([a-f0-9]{64})$/);
        if (request.method === 'GET' && articleMatch) {
          const article = await research.detail(identity.accountId, articleMatch[1]);
          return article ? send(response, 200, { article }) : send(response, 404, { error: 'Article is not available in the research cache.' });
        }
        if (request.method === 'POST' && url.pathname === '/v1/intel/actions') {
          const body = await readJson(request);
          return send(response, 200, await research.applyAction(identity.accountId, body));
        }
        return send(response, 404, { error: 'Intel route not found.' });
      }

      const previewMatch = url.pathname.match(/^\/v1\/voices\/([A-Za-z0-9_-]+)\/preview$/);
      if (request.method === 'GET' && previewMatch) {
        const voiceId = previewMatch[1];
        if (!config.availableVoiceIds.includes(voiceId)) return send(response, 409, { error: 'This voice is currently unavailable.' });
        const speed = Math.max(0.7, Math.min(1.2, Number(url.searchParams.get('speed')) || 1));
        const preview = await providers.previewVoice(voiceId, speed, { requestId: randomUUID(), accountId: identity.accountId });
        return send(response, 200, preview);
      }

      if (request.method === 'GET' && url.pathname === '/v1/recordings') {
        const jobs = await listJobs(identity.accountId);
        const results = await Promise.all(jobs.map(async job => publicJob(job, job.debrief ? await providers.storage.signedReadUrl(job.debrief.key, 180) : undefined)));
        return send(response, 200, { recordings: results });
      }

      if (isFieldGrantRoute) {
        const body = await readJson(request, 4096);
        const allowedKeys = ['recordingId', 'fieldSessionId', 'checksum', 'bytes', 'mimeType', 'durationMs', 'createdAt', 'consentVersion', 'consentAcknowledgedAt', 'uploadConsentVersion', 'uploadConsentAcknowledgedAt'];
        if (Object.keys(body).some(key => !allowedKeys.includes(key)) || body.consentVersion !== FIELD_RECORDING_CONSENT_VERSION || body.uploadConsentVersion !== FIELD_UPLOAD_CONSENT_VERSION) return send(response, 400, { error: 'Field upload consent metadata is invalid.' });
        const authorized = config.fieldCaptureEnabled === true && config.fieldUploadEnabled === true
          && listHas(config.fieldCaptureAccountIds, identity.accountId) && listHas(config.fieldUploadAccountIds, identity.accountId)
          && identity.scope.includes('recordings:field-capture');
        if (!authorized) return send(response, 403, { code: 'field_upload_not_authorized', error: 'Private field upload is not enabled for this account.' });
        const createdAt = Date.parse(body.createdAt); const consentAt = Date.parse(body.consentAcknowledgedAt); const uploadConsentAt = Date.parse(body.uploadConsentAcknowledgedAt);
        const durationMs = Number(body.durationMs); const bytes = Number(body.bytes);
        if (!idSafe(body.recordingId) || !idSafe(body.fieldSessionId) || !/^[a-f0-9]{64}$/.test(body.checksum ?? '') || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > (config.maxUploadBytes ?? DEFAULT_MAX_UPLOAD_BYTES)
          || !['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/wav'].includes(body.mimeType)
          || !Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > (config.maxRecordingDurationMs ?? 10 * 60_000)
          || !Number.isFinite(createdAt) || createdAt > Date.now() + 5 * 60_000 || createdAt < Date.now() - 24 * 60 * 60_000
          || !Number.isFinite(consentAt) || consentAt > Date.now() + 30_000 || consentAt < createdAt - 60_000
          || !Number.isFinite(uploadConsentAt) || uploadConsentAt > Date.now() + 30_000) return send(response, 400, { error: 'Field upload metadata is outside the allowed bounds.' });
        const grant = issueFieldUploadGrant({ ...body, accountId: identity.accountId, bytes, durationMs, createdAt: new Date(createdAt).toISOString(), consentAcknowledgedAt: new Date(consentAt).toISOString(), uploadConsentAcknowledgedAt: new Date(uploadConsentAt).toISOString() }, { secret: config.apiTokenSecret, retentionDays: config.fieldRetentionDays ?? config.retentionDays ?? 30 });
        return send(response, 201, grant, { 'cache-control': 'no-store' });
      }

      if (request.method === 'POST' && url.pathname === '/v1/recordings') {
        const id = String(request.headers['x-recording-id'] ?? '');
        const expectedChecksum = String(request.headers['x-content-sha256'] ?? '').toLowerCase();
        const mimeType = String(request.headers['content-type'] ?? '').split(';')[0];
        const audioScope = request.headers['x-ari-audio-scope'];
        const approvedSynthetic = identity.scope.includes('recordings:synthetic')
          && listHas(config.syntheticAccountIds, identity.accountId)
          && config.syntheticProcessingEnabled === true;
        const fieldUpload = audioScope === 'field-consented';
        if (audioScope === 'synthetic' && !approvedSynthetic) return send(response, 403, { error: 'Synthetic processing is disabled or this account is not approved for development testing.' });
        if (!['synthetic', 'field-consented'].includes(audioScope) || (fieldUpload && (!config.fieldUploadEnabled || !listHas(config.fieldUploadAccountIds, identity.accountId) || !identity.scope.includes('recordings:field-capture') || !identity.scope.includes('recordings:field-upload')))) return send(response, 403, { error: 'Recording upload is not authorized for this account.' });
        if (!idSafe(id) || !/^[a-f0-9]{64}$/.test(expectedChecksum) || !['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/wav'].includes(mimeType)) return send(response, 400, { error: 'Recording metadata is invalid.' });
        let metadata;
        try { metadata = JSON.parse(decodeURIComponent(String(request.headers['x-recording-metadata'] ?? '%7B%7D'))); }
        catch { return send(response, 400, { error: 'Recording metadata is invalid.' }); }
        const metadataKeys = fieldUpload ? ['durationMs', 'createdAt', 'fieldSessionId', 'consentVersion', 'consentAcknowledgedAt', 'uploadConsentVersion', 'uploadConsentAcknowledgedAt'] : ['durationMs', 'createdAt'];
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || Object.keys(metadata).some(key => !metadataKeys.includes(key)) || (fieldUpload && (metadata.consentVersion !== FIELD_RECORDING_CONSENT_VERSION || metadata.uploadConsentVersion !== FIELD_UPLOAD_CONSENT_VERSION))) return send(response, 400, { error: 'Recording metadata is invalid.' });
        const durationMs = Number(metadata.durationMs);
        const createdAtMs = Date.parse(metadata.createdAt);
        const maxDurationMs = config.maxRecordingDurationMs ?? 10 * 60_000;
        if (!Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > maxDurationMs || !Number.isFinite(createdAtMs) || createdAtMs > Date.now() + 5 * 60_000 || createdAtMs < Date.now() - 24 * 60 * 60_000) return send(response, 400, { error: 'Recording duration or timestamp is outside the allowed range.' });
        const bytes = await readAudio(request, config.maxUploadBytes ?? DEFAULT_MAX_UPLOAD_BYTES);
        if (bytes.length === 0 || createHash('sha256').update(bytes).digest('hex') !== expectedChecksum) return send(response, 422, { error: 'Recording checksum did not match.' });
        if (fieldUpload) {
          const consentAt = Date.parse(metadata.consentAcknowledgedAt); const uploadConsentAt = Date.parse(metadata.uploadConsentAcknowledgedAt);
          if (!Number.isFinite(consentAt) || consentAt > Date.now() + 30_000 || consentAt < createdAtMs - 60_000 || !Number.isFinite(uploadConsentAt) || uploadConsentAt > Date.now() + 30_000) return send(response, 400, { error: 'Field recording consent timestamp is invalid.' });
          if (!idSafe(metadata.fieldSessionId)) return send(response, 400, { error: 'Field session identifier is invalid.' });
          const grant = verifyFieldUploadGrant(request.headers['x-ari-upload-grant'], { accountId: identity.accountId, recordingId: id, fieldSessionId: metadata.fieldSessionId, checksum: expectedChecksum, bytes: bytes.length, mimeType, durationMs, createdAt: new Date(createdAtMs).toISOString(), consentAcknowledgedAt: new Date(consentAt).toISOString(), uploadConsentAcknowledgedAt: new Date(uploadConsentAt).toISOString() }, config.apiTokenSecret);
          if (!grant) return send(response, 403, { code: 'field_upload_grant_invalid', error: 'A valid scoped field upload grant is required.' });
        }
        let created;
        try { created = await createUploadJob({ id, accountId: identity.accountId, checksum: expectedChecksum, bytes: bytes.length, mimeType, durationMs, createdAt: new Date(createdAtMs).toISOString(), fieldSessionId: fieldUpload ? metadata.fieldSessionId : undefined, audioScope: fieldUpload ? 'field-consented' : 'synthetic', consentAcknowledgedAt: fieldUpload ? metadata.consentAcknowledgedAt : undefined, uploadConsentAcknowledgedAt: fieldUpload ? metadata.uploadConsentAcknowledgedAt : undefined, retentionDays: fieldUpload ? config.fieldRetentionDays ?? config.retentionDays : undefined }); }
        catch { return send(response, 409, { error: 'Recording identifier conflicts with existing content.' }); }
        const job = created.job;
        if (job.audio?.checksum === expectedChecksum && job.state !== 'uploading' && job.state !== 'upload_retryable') {
          return send(response, 200, publicJob(job), { 'idempotency-replayed': 'true' });
        }
        job.state = 'uploading'; await saveJob(job);
        try {
          const accountKey = createHash('sha256').update(identity.accountId).digest('hex').slice(0, 32);
          const key = `recordings/${accountKey}/${id}.${mimeType === 'audio/wav' ? 'wav' : 'm4a'}`;
          const stored = await providers.storage.put(key, bytes, { jobId: id, audioSha256: expectedChecksum });
          if (stored.checksum !== expectedChecksum) throw new Error('Storage checksum did not match upload checksum.');
          await providers.storage.verify(key, expectedChecksum);
          job.audio = { key, checksum: expectedChecksum, bytes: stored.bytes, verifiedAt: new Date().toISOString() };
          job.voiceId = config.availableVoiceIds.includes(String(request.headers['x-voice-id'])) ? String(request.headers['x-voice-id']) : config.developmentVoiceId;
          job.voiceSpeed = Math.max(0.7, Math.min(1.2, Number(request.headers['x-voice-speed']) || 1));
          job.state = fieldUpload ? 'stored_unprocessed' : 'queued'; job.lastError = undefined; await saveJob(job);
          if (fieldUpload) return send(response, created.duplicate ? 200 : 202, publicJob(job), created.duplicate ? { 'idempotency-replayed': 'true' } : {});
          if (!await scheduleAuthorized(id)) return send(response, 403, { id, state: job.state, error: 'Processing authorization changed before scheduling.' });
          return send(response, created.duplicate ? 200 : 202, publicJob(job), created.duplicate ? { 'idempotency-replayed': 'true' } : {});
        } catch (error) {
          job.state = 'upload_retryable'; job.lastError = 'Cloud storage upload failed; retry is available.'; await saveJob(job);
          return send(response, Number.isInteger(error.status) ? error.status : 503, { id, state: job.state, error: job.lastError });
        }
      }

      if (request.method === 'POST' && fieldProcessMatch) {
        const job = await readJob(fieldProcessMatch[1]);
        if (!job || job.accountId !== identity.accountId || job.audioScope !== 'field-consented') return send(response, 404, { error: 'Field recording was not found.' });
        const body = await readJson(request, 1024);
        const processingConsentAt = Date.parse(body.consentAcknowledgedAt ?? '');
        if (Object.keys(body).some(key => !['consentVersion', 'consentAcknowledgedAt'].includes(key)) || body.consentVersion !== 'field-ai-processing-consent-v1' || !Number.isFinite(processingConsentAt) || processingConsentAt > Date.now() + 30_000) return send(response, 400, { error: 'Separate AI-processing consent is required.' });
        const authorized = config.fieldProcessingEnabled === true && config.liveProcessingEnabled === true
          && listHas(config.fieldProcessingAccountIds, identity.accountId) && listHas(config.liveAccountIds, identity.accountId)
          && identity.scope.includes('recordings:field-process') && config.cloudProviderCallsEnabled === true && Boolean(config.usageLedger)
          && listHas(config.authorizedCloudProviders, config.transcriptionProvider) && listHas(config.authorizedCloudProviders, config.analysisProvider);
        if (!authorized) return send(response, 403, { code: 'field_processing_not_authorized', error: 'Field AI processing is disabled or not provisioned for this account.' });
        job.fieldProcessingAuthorization = { grantedAt: new Date().toISOString(), consentVersion: body.consentVersion, consentAcknowledgedAt: new Date(processingConsentAt).toISOString() };
        job.state = 'queued'; job.lastError = undefined; await saveJob(job);
        if (!await scheduleAuthorized(job.id)) return send(response, 403, { id: job.id, state: job.state, error: 'Field processing authorization changed before scheduling.' });
        return send(response, 202, publicJob(job));
      }

      const retryMatch = url.pathname.match(/^\/v1\/recordings\/([A-Za-z0-9_-]+)\/retry$/);
      if (request.method === 'POST' && retryMatch) {
        const job = await readJob(retryMatch[1]);
        if (!job || job.accountId !== identity.accountId) return send(response, 404, { error: 'Recording was not found.' });
        if (!isProcessingAuthorized(job, config)) return send(response, 403, { error: 'Processing is disabled for this job or account.' });
        if (!['retryable_error', 'authorization_blocked', 'upload_retryable', 'speech_retryable'].includes(job.state)) return send(response, 409, { error: 'This recording is not waiting for retry.' });
        if (job.pendingProviderRequest && providers.usageLedger?.snapshot) {
          const usage = (await providers.usageLedger.snapshot()).entries.find(entry => entry.requestId === job.pendingProviderRequest.requestId);
          if (usage && ['reserved', 'settled', 'ambiguous'].includes(usage.status)) return send(response, 409, { error: 'The previous provider result may already have been billed. Retry is blocked to prevent duplicate processing; reconcile the reservation before creating a new authorized attempt.', code: 'provider_outcome_requires_reconciliation' });
        }
        if (job.state === 'upload_retryable') return send(response, 409, { error: 'Retry the durable mobile upload for this recording.' });
        job.state = 'queued'; delete job.pendingProviderRequest; delete job.nextRetryAt; await saveJob(job);
        if (!await scheduleAuthorized(job.id)) return send(response, 403, { id: job.id, state: job.state, error: 'Processing authorization changed before scheduling.' });
        return send(response, 202, publicJob(job));
      }
      const recordingMatch = url.pathname.match(/^\/v1\/recordings\/([A-Za-z0-9_-]+)(?:\/(debrief|original))?$/);
      if (request.method === 'DELETE' && recordingMatch && !recordingMatch[2]) {
        const result = await deleteProcessingJob(recordingMatch[1], identity.accountId, providers);
        if (result.status === 'not_found') return send(response, 404, { error: 'Recording was not found.' });
        if (result.status === 'retryable_error') return send(response, 503, { error: 'Cloud deletion did not finish; retry deletion to remove all stored audio.' });
        return send(response, 200, { id: recordingMatch[1], state: result.status });
      }
      if (request.method === 'GET' && recordingMatch) {
        const [, id, asset] = recordingMatch;
        const job = await readJob(id);
        if (!job || job.accountId !== identity.accountId) return send(response, 404, { error: 'Recording was not found.' });
        if (asset) {
          const object = asset === 'debrief' ? job.debrief : job.audio;
          if (!object) return send(response, 409, { error: 'Audio is not ready.' });
          return send(response, 200, { url: await providers.storage.signedReadUrl(object.key, 180), expiresInSeconds: 180, checksum: object.checksum });
        }
        const debriefUrl = job.debrief ? await providers.storage.signedReadUrl(job.debrief.key, 180) : undefined;
        return send(response, 200, publicJob(job, debriefUrl));
      }

      return send(response, 404, { error: 'Route not found.' });
    } catch (error) {
      const status = Number.isInteger(error?.status) ? error.status : 500;
      send(response, status, { error: status >= 500 ? 'The Ari service could not complete the request.' : error.message });
    }
  });
  server.headersTimeout = 15_000;
  server.requestTimeout = 120_000;
  server.keepAliveTimeout = 5_000;
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const config = await loadBackendConfig();
  if (!config.apiTokenSecret || config.apiTokenSecret.length < 32) throw new Error('ARI_API_TOKEN_SECRET must be configured before backend providers are initialized.');
  if (!config.jobDirectory || !config.syntheticProcessingEnabled || config.syntheticAccountIds.size === 0 || config.liveProcessingEnabled) throw new Error('A persistent job directory, approved synthetic development account, synthetic processing switch, and disabled live processing are required before API startup.');
  configureJobDirectory(config.jobDirectory);
  await mkdir(config.jobDirectory, { recursive: true, mode: 0o700 });
  const directoryInfo = await stat(config.jobDirectory);
  if ((directoryInfo.mode & 0o077) !== 0 || (typeof process.getuid === 'function' && directoryInfo.uid !== process.getuid())) throw new Error('ARI_JOB_DIRECTORY must be owned by the service user with owner-only access.');
  const providers = await createProviders(config);
  const researchSources = await loadResearchSources(config.researchSourceRegistry);
  const research = createResearchService({ directory: config.jobDirectory, sources: researchSources, imageStorage: providers.storage });
  const conversations = createConversationService({ directory: `${config.jobDirectory}/private-conversations`, tokenSecret: config.apiTokenSecret, reasoningProvider: providers.chat });
  const livekit = createLiveKitTransport(config);
  const connect = createFloorControl({
    directory: `${config.jobDirectory}/connect`, memberships: config.connectMembershipsByAccount,
    authorizePublish: detail => livekit.setMicrophonePermission({ ...detail, enabled: true }),
    revokePublish: detail => livekit.setMicrophonePermission({ ...detail, enabled: false }),
    transport: livekit,
  });
  connect.transportAvailable = livekit.enabled;
  await providers.storage.verifyBucket();
  const server = createAriApi({ config, providers, research, conversations, connect });
  await new Promise((resolve) => server.listen(config.apiPort, config.apiBindAddress, resolve));
  await expireOldJobs({ providers, retentionDays: config.retentionDays }).catch(() => {});
  await recoverJobs(id => setTimeout(() => void runProcessingJob(id, { providers, config }).catch(() => {}), 0), config);
  setInterval(() => void expireOldJobs({ providers, retentionDays: config.retentionDays }).catch(() => {}), 6 * 60 * 60 * 1000).unref();
  if (livekit.enabled) setInterval(() => void connect.releaseExpired().catch(() => {}), 2_000).unref();
  let shuttingDown = false;
  const shutdown = signal => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.stdout.write(`Ari API received ${signal}; draining HTTP requests.\n`);
    server.close(error => {
      if (error) {
        process.stderr.write('Ari API graceful shutdown encountered an error.\n');
        process.exitCode = 1;
      }
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.stdout.write(`Ari API listening on loopback port ${config.apiPort}.\n`);
}
