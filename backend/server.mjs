import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdir, stat } from 'node:fs/promises';
import { loadBackendConfig } from './config.mjs';
import { createProviders } from './providers.mjs';
import { configureJobDirectory, createUploadJob, expireOldJobs, listJobs, readJob, recoverJobs, runProcessingJob, saveJob } from './processing/jobs.mjs';
import { verifyMobileToken } from './auth.mjs';
import { listAriVoices } from './voice-registry.mjs';
import { isProcessingAuthorized } from './processing/authorization.mjs';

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

function publicJob(job, debriefUrl) {
  return {
    id: job.id, state: job.state, createdAt: job.createdAt, updatedAt: job.updatedAt,
    durationMs: job.durationMs, upload: job.audio ? { state: 'verified', checksum: job.audio.checksum, bytes: job.audio.bytes } : { state: job.state === 'uploading' ? 'uploading' : 'pending' },
    attempts: job.attempts, transcript: job.transcript?.text, transcriptSegments: job.transcript?.segments, coaching: job.coaching,
    debrief: job.debrief ? { url: debriefUrl, checksum: job.debrief.checksum, bytes: job.debrief.bytes } : undefined,
    error: job.state === 'retryable_error' ? job.lastError : undefined,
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

export function createAriApi({ config, providers, schedule }) {
  if (!config.apiTokenSecret || config.apiTokenSecret.length < 32) throw new Error('ARI_API_TOKEN_SECRET must be configured with at least 32 characters before starting the API.');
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
      const authHeader = request.headers.authorization ?? '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const identity = verifyMobileToken(token, config.apiTokenSecret);
      if (!identity) return send(response, 401, { error: 'Authentication required.' }, { 'www-authenticate': 'Bearer' });
      if (listHas(config.revokedTokenIds, identity.tokenId)) return send(response, 401, { error: 'Authentication required.' }, { 'www-authenticate': 'Bearer' });
      const isUpload = request.method === 'POST' && url.pathname === '/v1/recordings';
      if (!allowRequest(identity.accountId, isUpload)) return send(response, 429, { error: 'Account request limit reached. Retry later.' }, { 'retry-after': isUpload ? '60' : '10' });
      const needs = url.pathname.includes('/voices') ? 'voices:read' : request.method === 'GET' ? 'recordings:read' : 'recordings:write';
      if (!identity.scope.includes(needs)) return send(response, 403, { error: 'The session lacks permission for this operation.' });

      if (request.method === 'GET' && url.pathname === '/v1/session') return send(response, 200, { accountId: identity.accountId });

      if (request.method === 'GET' && url.pathname === '/v1/voices') {
        return send(response, 200, { voices: listAriVoices(config.availableVoiceIds) });
      }

      const previewMatch = url.pathname.match(/^\/v1\/voices\/([A-Za-z0-9_-]+)\/preview$/);
      if (request.method === 'GET' && previewMatch) {
        const voiceId = previewMatch[1];
        if (!config.availableVoiceIds.includes(voiceId)) return send(response, 409, { error: 'This voice is currently unavailable.' });
        const speed = Math.max(0.7, Math.min(1.2, Number(url.searchParams.get('speed')) || 1));
        const preview = await providers.previewVoice(voiceId, speed);
        return send(response, 200, preview);
      }

      if (request.method === 'GET' && url.pathname === '/v1/recordings') {
        const jobs = await listJobs(identity.accountId);
        const results = await Promise.all(jobs.map(async job => publicJob(job, job.debrief ? await providers.storage.signedReadUrl(job.debrief.key, 180) : undefined)));
        return send(response, 200, { recordings: results });
      }

      if (request.method === 'POST' && url.pathname === '/v1/recordings') {
        const id = String(request.headers['x-recording-id'] ?? '');
        const expectedChecksum = String(request.headers['x-content-sha256'] ?? '').toLowerCase();
        const mimeType = String(request.headers['content-type'] ?? '').split(';')[0];
        const approvedSynthetic = identity.scope.includes('recordings:synthetic')
          && listHas(config.syntheticAccountIds, identity.accountId)
          && config.syntheticProcessingEnabled === true;
        if (!approvedSynthetic || request.headers['x-ari-audio-scope'] !== 'synthetic') return send(response, 403, { error: 'Synthetic processing is disabled or this account is not approved for development testing.' });
        if (!idSafe(id) || !/^[a-f0-9]{64}$/.test(expectedChecksum) || !['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/wav'].includes(mimeType)) return send(response, 400, { error: 'Recording metadata is invalid.' });
        let metadata;
        try { metadata = JSON.parse(decodeURIComponent(String(request.headers['x-recording-metadata'] ?? '%7B%7D'))); }
        catch { return send(response, 400, { error: 'Recording metadata is invalid.' }); }
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || Object.keys(metadata).some(key => !['durationMs', 'createdAt'].includes(key))) return send(response, 400, { error: 'Recording metadata is invalid.' });
        const durationMs = Number(metadata.durationMs);
        const createdAtMs = Date.parse(metadata.createdAt);
        const maxDurationMs = config.maxRecordingDurationMs ?? 10 * 60_000;
        if (!Number.isSafeInteger(durationMs) || durationMs < 1 || durationMs > maxDurationMs || !Number.isFinite(createdAtMs) || createdAtMs > Date.now() + 5 * 60_000 || createdAtMs < Date.now() - 24 * 60 * 60_000) return send(response, 400, { error: 'Recording duration or timestamp is outside the allowed range.' });
        const bytes = await readAudio(request, config.maxUploadBytes ?? DEFAULT_MAX_UPLOAD_BYTES);
        if (bytes.length === 0 || createHash('sha256').update(bytes).digest('hex') !== expectedChecksum) return send(response, 422, { error: 'Recording checksum did not match.' });
        let created;
        try { created = await createUploadJob({ id, accountId: identity.accountId, checksum: expectedChecksum, bytes: bytes.length, mimeType, durationMs, createdAt: new Date(createdAtMs).toISOString() }); }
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
          job.state = 'queued'; job.lastError = undefined; await saveJob(job);
          if (!await scheduleAuthorized(id)) return send(response, 403, { id, state: job.state, error: 'Processing authorization changed before scheduling.' });
          return send(response, created.duplicate ? 200 : 202, publicJob(job), created.duplicate ? { 'idempotency-replayed': 'true' } : {});
        } catch (error) {
          job.state = 'upload_retryable'; job.lastError = 'Cloud storage upload failed; retry is available.'; await saveJob(job);
          return send(response, Number.isInteger(error.status) ? error.status : 503, { id, state: job.state, error: job.lastError });
        }
      }

      const retryMatch = url.pathname.match(/^\/v1\/recordings\/([A-Za-z0-9_-]+)\/retry$/);
      if (request.method === 'POST' && retryMatch) {
        const job = await readJob(retryMatch[1]);
        if (!job || job.accountId !== identity.accountId) return send(response, 404, { error: 'Recording was not found.' });
        if (!isProcessingAuthorized(job, config)) return send(response, 403, { error: 'Processing is disabled for this job or account.' });
        if (!['retryable_error', 'upload_retryable'].includes(job.state)) return send(response, 409, { error: 'This recording is not waiting for retry.' });
        if (job.state === 'upload_retryable') return send(response, 409, { error: 'Retry the durable mobile upload for this recording.' });
        job.state = 'queued'; await saveJob(job);
        if (!await scheduleAuthorized(job.id)) return send(response, 403, { id: job.id, state: job.state, error: 'Processing authorization changed before scheduling.' });
        return send(response, 202, publicJob(job));
      }
      const recordingMatch = url.pathname.match(/^\/v1\/recordings\/([A-Za-z0-9_-]+)(?:\/(debrief|original))?$/);
      if (request.method === 'DELETE' && recordingMatch && !recordingMatch[2]) {
        const job = await readJob(recordingMatch[1]);
        if (!job || job.accountId !== identity.accountId) return send(response, 404, { error: 'Recording was not found.' });
        if (job.audio?.key) await providers.storage.remove(job.audio.key);
        if (job.debrief?.key) await providers.storage.remove(job.debrief.key);
        job.state = 'deleted'; job.transcript = undefined; job.coaching = undefined; job.audio = undefined; job.debrief = undefined;
        job.deletedAt = new Date().toISOString(); await saveJob(job);
        return send(response, 200, { id: job.id, state: job.state });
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
  await providers.storage.verifyBucket();
  const server = createAriApi({ config, providers });
  await new Promise((resolve) => server.listen(config.apiPort, config.apiBindAddress, resolve));
  await expireOldJobs({ providers, retentionDays: config.retentionDays }).catch(() => {});
  await recoverJobs(id => setTimeout(() => void runProcessingJob(id, { providers, config }).catch(() => {}), 0), config);
  setInterval(() => void expireOldJobs({ providers, retentionDays: config.retentionDays }).catch(() => {}), 6 * 60 * 60 * 1000).unref();
  process.stdout.write(`Ari API listening on loopback port ${config.apiPort}.\n`);
}
