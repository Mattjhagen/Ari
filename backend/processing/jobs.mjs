import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { GeminiAdapter } from '../intelligence/gemini.mjs';
import { assertProcessingAuthorized, isProcessingAuthorized } from './authorization.mjs';

let root = resolve(process.env.ARI_JOB_DIRECTORY ?? '/var/lib/ari/jobs');
const active = new Set();
const safeId = id => /^[A-Za-z0-9_-]{1,128}$/.test(id);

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
  const threshold = Date.now() - Math.max(1, retentionDays) * 86_400_000;
  const jobs = await listJobs();
  for (const job of jobs) {
    if (['deleted', 'expired'].includes(job.state) || new Date(job.receivedAt ?? job.createdAt).getTime() >= threshold) continue;
    if (job.audio?.key) await providers.storage.remove(job.audio.key);
    if (job.debrief?.key) await providers.storage.remove(job.debrief.key);
    job.state = 'expired'; job.transcript = undefined; job.coaching = undefined; job.audio = undefined; job.debrief = undefined;
    job.expiredAt = new Date().toISOString(); await persist(job);
  }
}

export async function createUploadJob({ id = randomUUID(), accountId, checksum, bytes, mimeType, durationMs, createdAt }) {
  if (!safeId(id)) throw new Error('Invalid recording identifier.');
  const existing = await readJob(id);
  if (existing) {
    if (existing.accountId !== accountId || existing.expectedChecksum !== checksum) throw new Error('Recording identifier conflicts with existing content.');
    return { job: existing, duplicate: true };
  }
  const job = { id, accountId, state: 'uploading', synthetic: true, createdAt: createdAt || new Date().toISOString(), receivedAt: new Date().toISOString(), durationMs, mimeType, bytes, expectedChecksum: checksum, attempts: 0, stateVersion: 1 };
  await persist(job);
  return { job, duplicate: false };
}

export async function saveJob(job) { job.stateVersion = (job.stateVersion ?? 0) + 1; job.updatedAt = new Date().toISOString(); await persist(job); return job; }

export async function runProcessingJob(id, { providers, config, maxAttempts = 4, sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms)) }) {
  if (active.has(id)) return false;
  active.add(id);
  let job;
  try {
    job = await readJob(id);
    if (!job || !['queued', 'retry_wait', 'retryable_error', 'transcribing', 'analyzing', 'speaking'].includes(job.state)) return false;
    if (!isProcessingAuthorized(job, config)) return false;
    job.state = 'transcribing'; job.lastError = undefined; await saveJob(job);
    assertProcessingAuthorized(job, config);
    const source = await providers.storage.verify(job.audio.key, job.audio.checksum);
    const gemini = new GeminiAdapter(config.gemini.apiKey, config.gemini.model, fetch, config.gemini.fallbackModels);
    let result;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      job.attempts += 1;
      try {
        assertProcessingAuthorized(job, config);
        job.transcript = await gemini.transcribe(source.body, job.mimeType, job.durationMs);
        job.state = 'analyzing'; await saveJob(job);
        assertProcessingAuthorized(job, config);
        job.coaching = await gemini.analyze(job.transcript, job.durationMs);
        job.selectedGeminiModel = gemini.selectedModel;
        result = true;
        break;
      } catch (error) {
        const status = error?.status;
        job.lastError = `Gemini request failed (${Number.isInteger(status) ? status : 'unknown'}).`;
        if (status !== 503 || attempt === maxAttempts) break;
        job.state = 'retry_wait'; await saveJob(job);
        await sleep(Math.min(20_000, 1000 * 2 ** (attempt - 1)));
        job.state = 'transcribing';
      }
    }
    if (!result) { job.state = 'retryable_error'; await saveJob(job); return; }
    job.state = 'speaking'; await saveJob(job);
    assertProcessingAuthorized(job, config);
    const speechText = [job.coaching.summary, ...(job.coaching.coaching ?? [])].filter(Boolean).join(' ');
    const voiceId = config.availableVoiceIds?.includes(job.voiceId) ? job.voiceId : config.developmentVoiceId ?? 'SAz9YHcvj6GT2YYXdXww';
    const audio = await providers.synthesize(speechText, voiceId, { speed: job.voiceSpeed ?? 1 });
    const key = `debriefs/${job.accountId}/${job.id}.mp3`;
    assertProcessingAuthorized(job, config);
    const stored = await providers.storage.put(key, audio, { jobId: job.id, kind: 'coaching-debrief' });
    assertProcessingAuthorized(job, config);
    await providers.storage.verify(key, stored.checksum);
    job.debrief = { key, checksum: stored.checksum, bytes: stored.bytes };
    job.state = 'complete'; job.completedAt = new Date().toISOString(); await saveJob(job);
  } catch (error) {
    if (error?.code === 'PROCESSING_NOT_AUTHORIZED') return false;
    if (!job) throw error;
    job.state = 'retryable_error';
    job.lastError = error?.status ? `Processing provider returned HTTP ${error.status}.` : 'Processing failed; retry is available.';
    await saveJob(job);
  } finally { active.delete(id); }
}

export async function recoverJobs(schedule, config) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const ids = (await readdir(root)).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5));
  for (const id of ids) {
    const job = await readJob(id);
    if (job && ['queued', 'retry_wait', 'retryable_error', 'transcribing', 'analyzing', 'speaking'].includes(job.state) && job.audio?.key && (!config || isProcessingAuthorized(job, config))) schedule(id);
  }
}

export function jobRootForTests() { return root; }
