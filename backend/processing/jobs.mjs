import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { GeminiAdapter } from '../intelligence/gemini.mjs';

const root = resolve(process.env.ARI_JOB_DIRECTORY ?? 'backend/data/jobs');
const active = new Set();
const safeId = id => /^[A-Za-z0-9_-]{1,128}$/.test(id);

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
  return jobs.filter(job => job?.accountId === accountId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createUploadJob({ id = randomUUID(), accountId, checksum, bytes, mimeType, durationMs, createdAt }) {
  if (!safeId(id)) throw new Error('Invalid recording identifier.');
  const existing = await readJob(id);
  if (existing) {
    if (existing.accountId !== accountId || existing.expectedChecksum !== checksum) throw new Error('Recording identifier conflicts with existing content.');
    return { job: existing, duplicate: true };
  }
  const job = { id, accountId, state: 'uploading', createdAt: createdAt || new Date().toISOString(), durationMs, mimeType, bytes, expectedChecksum: checksum, attempts: 0, stateVersion: 1 };
  await persist(job);
  return { job, duplicate: false };
}

export async function saveJob(job) { job.stateVersion = (job.stateVersion ?? 0) + 1; job.updatedAt = new Date().toISOString(); await persist(job); return job; }

export async function runProcessingJob(id, { providers, config, maxAttempts = 4, sleep = ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms)) }) {
  if (active.has(id)) return;
  const job = await readJob(id);
  if (!job || !['queued', 'retryable_error', 'transcribing', 'analyzing', 'speaking'].includes(job.state)) return;
  active.add(id);
  try {
    job.state = 'transcribing'; job.lastError = undefined; await saveJob(job);
    const source = await providers.storage.verify(job.audio.key, job.audio.checksum);
    const gemini = new GeminiAdapter(config.gemini.apiKey, config.gemini.model, fetch, config.gemini.fallbackModels);
    let result;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      job.attempts += 1;
      try {
        job.transcript = await gemini.transcribe(source.body, job.mimeType);
        job.state = 'analyzing'; await saveJob(job);
        job.coaching = await gemini.analyze(job.transcript);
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
    const speechText = [job.coaching.summary, ...(job.coaching.coaching ?? [])].filter(Boolean).join(' ');
    const audio = await providers.synthesize(speechText, config.developmentVoiceId ?? 'SAz9YHcvj6GT2YYXdXww', { speed: job.voiceSpeed ?? 1 });
    const key = `debriefs/${job.accountId}/${job.id}.mp3`;
    const stored = await providers.storage.put(key, audio, { jobId: job.id, kind: 'coaching-debrief' });
    await providers.storage.verify(key, stored.checksum);
    job.debrief = { key, checksum: stored.checksum, bytes: stored.bytes };
    job.state = 'complete'; job.completedAt = new Date().toISOString(); await saveJob(job);
  } catch (error) {
    job.state = 'retryable_error';
    job.lastError = error?.status ? `Processing provider returned HTTP ${error.status}.` : 'Processing failed; retry is available.';
    await saveJob(job);
  } finally { active.delete(id); }
}

export async function recoverJobs(schedule) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const ids = (await readdir(root)).filter(name => name.endsWith('.json')).map(name => name.slice(0, -5));
  for (const id of ids) {
    const job = await readJob(id);
    if (job && ['queued', 'retryable_error', 'transcribing', 'analyzing', 'speaking'].includes(job.state) && job.audio?.key) schedule(id);
  }
}

export function jobRootForTests() { return root; }
