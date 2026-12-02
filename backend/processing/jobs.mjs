import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { assertProcessingAuthorized, isProcessingAuthorized } from './authorization.mjs';

let root = resolve(process.env.ARI_JOB_DIRECTORY ?? '/var/lib/ari/jobs');
const active = new Set();
const retryTimers = new Map();
const jobLocks = new Map();
const safeId = id => /^[A-Za-z0-9_-]{1,128}$/.test(id);
const validateTranscript = (transcript, durationMs) => {
  if (!transcript || typeof transcript.text !== 'string' || !transcript.text.trim() || !Array.isArray(transcript.segments) || !transcript.segments.length) throw new Error('Transcription provider returned no usable transcript.');
  for (const segment of transcript.segments) {
    if (!Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs) || segment.startMs < 0 || segment.endMs <= segment.startMs || segment.endMs > durationMs + 1000 || typeof segment.text !== 'string' || !segment.text.trim()) throw new Error('Transcription provider returned invalid timestamped segments.');
    if (!transcript.text.toLocaleLowerCase().includes(segment.text.toLocaleLowerCase())) throw new Error('Transcription segments do not match the full transcript.');
  }
};

function recordProviderAttempt(job, { stage, provider, model, startedAt, result = null, error = null, providerRequestCount = null }) {
  const usage = result?.usage ?? result?.provenance?.usage ?? result?.metering ?? null;
  const entry = {
    stage,
    provider: typeof provider === 'string' ? provider : 'unknown',
    model: typeof model === 'string' ? model : null,
    durationMs: Math.max(0, Date.now() - startedAt),
    status: error ? 'failed' : 'succeeded',
    errorCode: error && /^[A-Za-z0-9_-]{1,80}$/.test(String(error.code ?? '')) ? String(error.code) : undefined,
    inputTokens: Number.isSafeInteger(usage?.inputTokens) ? usage.inputTokens : null,
    outputTokens: Number.isSafeInteger(usage?.outputTokens) ? usage.outputTokens : null,
    totalTokens: Number.isSafeInteger(usage?.totalTokens) ? usage.totalTokens : null,
    audioBytes: Number.isSafeInteger(result?.audioBytes) ? result.audioBytes : stage === 'transcription' && result ? (job.bytes ?? null) : null,
    providerRequestCount: Number.isSafeInteger(result?.providerRequestCount) ? result.providerRequestCount : Number.isSafeInteger(providerRequestCount) ? providerRequestCount : null,
    estimatedCostMicros: Number.isSafeInteger(usage?.estimatedCostMicros) ? usage.estimatedCostMicros : null,
    costStatus: usage?.costStatus === 'estimated' || usage?.costStatus === 'provider-reported' ? usage.costStatus : 'unpriced',
    attemptedAt: new Date(startedAt).toISOString(),
  };
  job.providerAttempts = [...(job.providerAttempts ?? []), entry].slice(-100);
}

/** Serialize worker, upload, deletion and retention operations for one job. */
export async function withJobLock(id, operation) {
  if (!safeId(id)) throw new Error('Invalid recording identifier.');
  const previous = jobLocks.get(id) ?? Promise.resolve();
  let release;
  const turn = new Promise(resolveTurn => { release = resolveTurn; });
  const tail = previous.catch(() => {}).then(() => turn);
  jobLocks.set(id, tail);
  await previous.catch(() => {});
  try { return await operation(); }
  finally {
    release();
    if (jobLocks.get(id) === tail) jobLocks.delete(id);
  }
}

export function configureJobDirectory(directory) {
  if (typeof directory !== 'string' || !directory || !resolve(directory).startsWith('/')) throw new Error('ARI_JOB_DIRECTORY must be an absolute path.');
  root = resolve(directory);
}

async function persist(job) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const target = join(root, `${job.id}.json`);
  const temporary = join(root, `.${job.id}.${randomUUID()}.tmp`);
  await writeFile(temporary, JSON.stringify(job), { mode: 0o600 });
  await rename(temporary, target);
}

export async function readJob(id) {
  if (!safeId(id)) return null;
  try { return JSON.parse(await readFile(join(root, `${id}.json`), 'utf8')); } catch { return null; }
}

export async function listJobs(accountId) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const jobs = await Promise.all((await readdir(root)).filter(name => name.endsWith('.json')).map(async name => {
    try { return JSON.parse(await readFile(join(root, name), 'utf8')); } catch { return null; }
  }));
  return jobs.filter(job => job && (!accountId || job.accountId === accountId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function expireOldJobs({ providers, retentionDays }) {
  const now = Date.now();
  const jobs = await listJobs();
  for (const job of jobs) {
    await withJobLock(job.id, async () => {
      const current = await readJob(job.id);
      if (!current || ['deleted', 'expired'].includes(current.state)) return;
      const days = Math.max(1, current.retentionDays ?? retentionDays);
      const threshold = now - days * 86_400_000;
      if (new Date(current.receivedAt ?? current.createdAt).getTime() >= threshold) return;
      for (const key of new Set([current.audio?.key, current.debrief?.key, current.pendingAudioKey, current.pendingDebriefKey].filter(Boolean))) await providers.storage.remove(key);
      current.state = 'expired'; current.transcript = undefined; current.coaching = undefined; current.audio = undefined; current.debrief = undefined;
      delete current.pendingAudioKey; delete current.pendingDebriefKey;
      current.expiredAt = new Date().toISOString(); await persist(current);
    });
  }
}

export async function createUploadJob({ id = randomUUID(), accountId, checksum, bytes, mimeType, durationMs, createdAt, fieldSessionId, audioScope = 'synthetic', consentAcknowledgedAt, uploadConsentAcknowledgedAt, retentionDays }) {
  if (!safeId(id)) throw new Error('Invalid recording identifier.');
  const existing = await readJob(id);
  if (existing) {
    if (existing.accountId !== accountId || existing.expectedChecksum !== checksum || (existing.audioScope ?? (existing.synthetic ? 'synthetic' : 'unverified')) !== audioScope
      || (audioScope === 'field-consented' && existing.fieldSessionId !== fieldSessionId)
      || (audioScope === 'field-consented' && (existing.consentAcknowledgedAt !== consentAcknowledgedAt || existing.uploadConsentAcknowledgedAt !== uploadConsentAcknowledgedAt))) throw new Error('Recording identifier conflicts with existing content.');
    return { job: existing, duplicate: true };
  }
  const job = { id, accountId, state: 'uploading', synthetic: audioScope === 'synthetic', audioScope, ...(audioScope === 'field-consented' ? { fieldSessionId, consentAcknowledgedAt, uploadConsentAcknowledgedAt, retentionDays, fieldProcessingAuthorization: null } : {}), createdAt: createdAt || new Date().toISOString(), receivedAt: new Date().toISOString(), durationMs, mimeType, bytes, expectedChecksum: checksum, attempts: 0, stateVersion: 1 };
  await persist(job);
  return { job, duplicate: false };
}

export async function saveJob(job) { job.stateVersion = (job.stateVersion ?? 0) + 1; job.updatedAt = new Date().toISOString(); await persist(job); return job; }

export function runProcessingJob(id, options) {
  const existingTimer = retryTimers.get(id);
  if (existingTimer) { clearTimeout(existingTimer); retryTimers.delete(id); }
  return withJobLock(id, () => runProcessingJobUnlocked(id, options));
}

function scheduleDurableRetry(id, options, at) {
  const prior = retryTimers.get(id); if (prior) clearTimeout(prior);
  const delay = Math.max(1_000, Math.min(604_800_000, at - Date.now()));
  const timer = setTimeout(() => { retryTimers.delete(id); void runProcessingJob(id, options).catch(() => {}); }, delay);
  timer.unref?.(); retryTimers.set(id, timer);
}

async function runProcessingJobUnlocked(id, { providers, config, maxAttempts = 4, sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms)) }) {
  if (active.has(id)) return false;
  active.add(id);
  let job;
  try {
    job = await readJob(id);
    if (!job || !['queued', 'retry_wait', 'retryable_error', 'speech_retryable', 'transcribing', 'analyzing', 'speaking'].includes(job.state)) return false;
    if (job.nextRetryAt && Date.parse(job.nextRetryAt) > Date.now()) { scheduleDurableRetry(id, { providers, config, maxAttempts, sleep }, Date.parse(job.nextRetryAt)); return false; }
    if (!isProcessingAuthorized(job, config)) return false;
    job.lastError = undefined;
    const source = job.transcript && job.coaching ? null : await providers.storage.verify(job.audio.key, job.audio.checksum);
    const transcriber = providers.transcription;
    const analyzer = providers.analyzer;
    if (!transcriber || typeof transcriber.transcribe !== 'function' || !analyzer || typeof analyzer.analyze !== 'function') throw Object.assign(new Error('Configured transcription and reasoning provider adapters are unavailable.'), { status: 503, code: 'provider_not_configured' });
    for (let attempt = 1; attempt <= maxAttempts && (!job.transcript || !job.coaching); attempt += 1) {
      job.attempts = (job.attempts ?? 0) + 1;
      try {
        if (!job.transcript) {
          job.state = 'transcribing'; await saveJob(job);
          assertProcessingAuthorized(job, config);
          const transcriptionStartedAt = Date.now();
          let transcription;
          try {
            const requestId = await providerRequestId(job, 'transcription');
            transcription = await transcriber.transcribe(source.body, job.mimeType, job.durationMs, { usageContext: { requestId, accountId: job.accountId } });
            validateTranscript(transcription, job.durationMs);
            recordProviderAttempt(job, { stage: 'transcription', provider: transcription.provider ?? config.transcriptionProvider, model: transcription.model ?? transcriber.selectedModel, startedAt: transcriptionStartedAt, result: { ...transcription, usage: transcription.usage ?? transcriber.lastUsage } });
          } catch (error) {
            recordProviderAttempt(job, { stage: 'transcription', provider: config.transcriptionProvider, model: transcriber.selectedModel, startedAt: transcriptionStartedAt, error, providerRequestCount: transcriber.lastRequestCount });
            throw error;
          }
          job.transcript = transcription;
          delete job.pendingProviderRequest;
          delete job.nextRetryAt;
          job.transcriptionProvenance = { provider: transcription.provider ?? config.transcriptionProvider, model: transcription.model ?? transcriber.selectedModel ?? null, language: transcription.language ?? null, processingMs: transcription.processingMs ?? null, speakerSeparation: transcription.speakerSeparation ?? (transcription.segments.every(segment => segment.speaker !== 'Unknown') ? 'provider-estimated' : 'unknown') };
          job.title = undefined;
          await saveJob(job);
        }
        if (!job.coaching) {
          job.state = 'analyzing'; await saveJob(job);
          assertProcessingAuthorized(job, config);
          const analysisStartedAt = Date.now();
          try {
            const requestId = await providerRequestId(job, 'analysis');
            job.coaching = await analyzer.analyze(job.transcript, job.durationMs, { usageContext: { requestId, accountId: job.accountId }, practice: job.workspacePractice });
            recordProviderAttempt(job, { stage: 'analysis', provider: analyzer.provider ?? config.analysisProvider, model: analyzer.selectedModel ?? config.gemini?.model, startedAt: analysisStartedAt, result: { usage: analyzer.lastUsage, providerRequestCount: analyzer.lastRequestCount } });
          } catch (error) {
            recordProviderAttempt(job, { stage: 'analysis', provider: analyzer.provider ?? config.analysisProvider, model: analyzer.selectedModel ?? config.gemini?.model, startedAt: analysisStartedAt, error, providerRequestCount: analyzer.lastRequestCount });
            throw error;
          }
          job.analysisProvenance = { provider: analyzer.provider ?? config.analysisProvider, model: analyzer.selectedModel ?? null, processingMs: Date.now() - analysisStartedAt };
          delete job.pendingProviderRequest;
          delete job.nextRetryAt;
          job.selectedModel = analyzer.selectedModel ?? null;
          job.title = job.coaching.title;
          job.outcome = job.coaching.outcome;
          job.trainingRelevance = job.coaching.trainingRelevance;
          job.categories = job.coaching.categories;
          await saveJob(job);
        }
        break;
      } catch (error) {
        const status = error?.status;
        job.lastError = Number.isInteger(status) ? `Processing provider returned HTTP ${status}.` : error?.code === 'GEMINI_TIMEOUT' ? 'AI provider timed out. Your recording is saved; retry is available.' : String(error?.message ?? '').startsWith('Local transcription') ? `${error.message} Your recording is saved; retry is available.` : 'Processing failed. Your recording is saved; retry is available.';
        if (error?.code === 'PROVIDER_BILLING_AMBIGUOUS' || error?.code === 'usage_duplicate_refused') break;
        if (status === 429) {
          const delayMs = Number.isFinite(error.retryAfterMs) ? Math.max(1_000, Math.min(604_800_000, error.retryAfterMs)) : Math.min(3_600_000, 60_000 * 2 ** (attempt - 1));
          job.state = 'retry_wait'; job.nextRetryAt = new Date(Date.now() + delayMs).toISOString();
          job.lastError = `Provider rate limit reached; recording is preserved and retry is scheduled after ${Math.ceil(delayMs / 1000)} seconds.`;
          delete job.pendingProviderRequest;
          await saveJob(job); scheduleDurableRetry(id, { providers, config, maxAttempts, sleep }, Date.parse(job.nextRetryAt)); break;
        }
        if (status === 401 || status === 403) {
          // Authorization failures are not transient provider outages. Preserve
          // the audio and any completed upstream stage, but require an explicit
          // retry after an operator changes authorization.
          job.state = 'authorization_blocked';
          job.lastError = `Cloud provider authorization failed (HTTP ${status}). The original audio is preserved; retry manually after credentials or authorization are corrected.`;
          delete job.nextRetryAt;
          await saveJob(job);
          return;
        }
        if (![503].includes(status) || attempt === maxAttempts) break;
        job.state = 'retry_wait'; await saveJob(job);
        await sleep(Math.min(20_000, 1000 * 2 ** (attempt - 1)));
      }
    }
    if (!job.transcript || !job.coaching) { if (!job.nextRetryAt) job.state = 'retryable_error'; await saveJob(job); return; }
    if (job.debrief?.verified) { job.state = 'complete'; await saveJob(job); return; }
    if (config.spokenDebriefEnabled === false) {
      job.speechState = 'unavailable';
      job.state = 'complete';
      job.completedAt = new Date().toISOString();
      delete job.pendingProviderRequest;
      await saveJob(job);
      return;
    }
    job.state = 'speaking'; await saveJob(job);
    assertProcessingAuthorized(job, config);
    const speechText = [job.coaching.summary, ...(job.coaching.coaching ?? []).map(item => typeof item === 'string' ? item : item.action)].filter(Boolean).join(' ');
    const voiceId = config.availableVoiceIds?.includes(job.voiceId) ? job.voiceId : config.developmentVoiceId ?? 'SAz9YHcvj6GT2YYXdXww';
    const synthesisStartedAt = Date.now();
    let audio;
    try {
      const requestId = `${job.id}:speech:${job.attempts ?? 1}`;
      job.pendingProviderRequest = { stage: 'speech_synthesis', requestId }; await saveJob(job);
      audio = await providers.synthesize(speechText, voiceId, { speed: job.voiceSpeed ?? 1, usageContext: { requestId, accountId: job.accountId } });
      recordProviderAttempt(job, { stage: 'speech_synthesis', provider: config.ttsProvider ?? 'elevenlabs', model: config.elevenLabs?.modelId ?? null, startedAt: synthesisStartedAt, result: { audioBytes: audio?.byteLength ?? audio?.length ?? null } });
    } catch (error) {
      recordProviderAttempt(job, { stage: 'speech_synthesis', provider: config.ttsProvider ?? 'elevenlabs', model: config.elevenLabs?.modelId ?? null, startedAt: synthesisStartedAt, error });
      throw error;
    }
    const key = `debriefs/${job.accountId}/${job.id}.mp3`;
    assertProcessingAuthorized(job, config);
    job.pendingDebriefKey = key; await saveJob(job);
    const stored = await providers.storage.put(key, audio, { jobId: job.id, kind: 'coaching-debrief' });
    assertProcessingAuthorized(job, config);
    job.debrief = { key, checksum: stored.checksum, bytes: stored.bytes, verified: false };
    delete job.pendingDebriefKey;
    await saveJob(job);
    await providers.storage.verify(key, stored.checksum);
    job.debrief.verified = true;
    delete job.pendingProviderRequest;
    job.speechState = 'complete'; job.state = 'complete'; job.completedAt = new Date().toISOString(); await saveJob(job);
  } catch (error) {
    if (error?.code === 'PROCESSING_NOT_AUTHORIZED') return false;
    if (!job) throw error;
    job.state = job.transcript && job.coaching ? 'speech_retryable' : 'retryable_error';
    job.speechState = job.transcript && job.coaching ? 'retryable_error' : job.speechState;
    job.lastError = error?.status ? `Provider returned HTTP ${error.status}.` : 'Processing failed. Saved results are retained; retry is available.';
    await saveJob(job);
  } finally { active.delete(id); }
}

async function providerRequestId(job, stage) {
  if (job.pendingProviderRequest?.stage === stage) return job.pendingProviderRequest.requestId;
  job.providerStageAttempts ??= {};
  const attempt = (job.providerStageAttempts[stage] ?? 0) + 1;
  job.providerStageAttempts[stage] = attempt;
  const requestId = `${job.id}:${stage}:${attempt}`;
  job.pendingProviderRequest = { stage, requestId };
  await saveJob(job);
  return requestId;
}

/** Waits for any active pipeline stage, tombstones the job, then removes every known object key. */
export function deleteProcessingJob(id, accountId, providers) {
  return withJobLock(id, async () => {
    const job = await readJob(id);
    if (!job || job.accountId !== accountId) return { status: 'not_found' };
    if (job.state === 'deleted') return { status: 'deleted' };
    job.state = 'deleting';
    await saveJob(job);
    try {
      const keys = new Set([job.audio?.key, job.debrief?.key, job.pendingAudioKey, job.pendingDebriefKey].filter(Boolean));
      for (const key of keys) await providers.storage.remove(key);
    } catch {
      job.state = 'delete_retryable';
      job.lastError = 'Cloud deletion did not finish; retry deletion to remove all stored audio.';
      await saveJob(job);
      return { status: 'retryable_error' };
    }
    job.state = 'deleted'; job.transcript = undefined; job.coaching = undefined; job.audio = undefined; job.debrief = undefined;
    delete job.pendingAudioKey; delete job.pendingDebriefKey;
    job.deletedAt = new Date().toISOString();
    await saveJob(job);
    return { status: 'deleted' };
  });
}

export async function recoverJobs(schedule, config) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const ids = (await readdir(root)).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5));
  for (const id of ids) {
    const job = await readJob(id);
    // Resume work interrupted in-flight, but require an explicit user/operator
    // retry for terminal provider failures. Automatically replaying them after
    // a deploy can unexpectedly consume budget or repeat an ambiguous request.
    if (job && ['queued', 'retry_wait', 'speech_retryable', 'transcribing', 'analyzing', 'speaking'].includes(job.state) && job.audio?.key && (!config || isProcessingAuthorized(job, config))) schedule(id);
  }
}

export function jobRootForTests() { return root; }
