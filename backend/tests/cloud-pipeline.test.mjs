import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const jobDirectory = await mkdtemp(join(tmpdir(), 'ari-jobs-test-'));
process.env.ARI_JOB_DIRECTORY = jobDirectory;
const { createAriApi } = await import('../server.mjs');
const { issueMobileToken } = await import('../auth.mjs');
const { createUploadJob, listJobs, readJob, recoverJobs, runProcessingJob, saveJob } = await import('../processing/jobs.mjs');
const { GeminiAdapter } = await import('../intelligence/gemini.mjs');
const secret = 'test-only-secret-not-a-provider-key-1234567890123456';
const bytes = Buffer.from('synthetic audio fixture');
const hash = value => createHash('sha256').update(value).digest('hex');
const json = data => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
const devToken = (accountId, scope = []) => issueMobileToken(accountId, secret, 60 * 60 * 8, Math.floor(Date.now() / 1000), scope);
const devConfig = (overrides = {}) => ({ apiTokenSecret: secret, availableVoiceIds: ['SAz9YHcvj6GT2YYXdXww'], developmentVoiceId: 'SAz9YHcvj6GT2YYXdXww', syntheticProcessingEnabled: true, syntheticAccountIds: new Set(['account-a']), liveProcessingEnabled: false, ...overrides });

test('authenticated upload verifies checksum, is idempotent and isolates accounts', async () => {
  const objects = new Map(); const scheduled = [];
  const providers = { storage: {
    async assertCapacity() {},
    async put(key, body) { const value = Buffer.from(body); objects.set(key, value); return { key, checksum: hash(value), bytes: value.length }; },
    async verify(key, checksum) { const body = objects.get(key); assert.ok(body); assert.equal(hash(body), checksum); return { body, checksum }; },
    async signedReadUrl(key) { return `https://r2.invalid/${encodeURIComponent(key)}`; },
    async remove(key) { objects.delete(key); },
  } };
  const config = devConfig();
  const api = createAriApi({ config, providers, schedule: id => scheduled.push(id) });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const address = api.address(); const base = `http://127.0.0.1:${address.port}`;
  const tokenA = devToken('account-a', ['recordings:synthetic']); const tokenB = devToken('account-b');
  const headers = { authorization: `Bearer ${tokenA}`, 'content-type': 'audio/mp4', 'x-ari-audio-scope': 'synthetic', 'x-recording-id': 'rec_fixture_1', 'x-content-sha256': hash(bytes), 'x-recording-metadata': encodeURIComponent(JSON.stringify({ durationMs: 2100, createdAt: new Date().toISOString() })) };
  try {
    assert.equal((await fetch(`${base}/v1/session`)).status, 401);
    const uploaded = await fetch(`${base}/v1/recordings`, { method: 'POST', headers, body: bytes });
    assert.equal(uploaded.status, 202);
    const receipt = await uploaded.json(); assert.equal(receipt.upload.checksum, hash(bytes)); assert.equal(receipt.state, 'queued');
    assert.deepEqual(scheduled, ['rec_fixture_1']);
    const replay = await fetch(`${base}/v1/recordings`, { method: 'POST', headers, body: bytes });
    assert.equal(replay.status, 200); assert.equal(replay.headers.get('idempotency-replayed'), 'true');
    assert.equal((await fetch(`${base}/v1/recordings/rec_fixture_1`, { headers: { authorization: `Bearer ${tokenB}` } })).status, 404);
    const original = await fetch(`${base}/v1/recordings/rec_fixture_1/original`, { headers: { authorization: `Bearer ${tokenA}` } });
    assert.match((await original.json()).url, /^https:\/\/r2\.invalid\//);
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('bad upload checksum is rejected before object storage', async () => {
  let puts = 0;
  const providers = { storage: { async assertCapacity() {}, async put() { puts += 1; }, async verify() {}, async remove() {}, async signedReadUrl() { return ''; } } };
  const api = createAriApi({ config: devConfig({ availableVoiceIds: [], developmentVoiceId: '' }), providers, schedule() {} });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    const result = await fetch(`${base}/v1/recordings`, { method: 'POST', headers: { authorization: `Bearer ${devToken('account-a', ['recordings:synthetic'])}`, 'content-type': 'audio/mp4', 'x-ari-audio-scope': 'synthetic', 'x-recording-id': 'rec_bad_hash', 'x-content-sha256': '0'.repeat(64), 'x-recording-metadata': encodeURIComponent(JSON.stringify({ durationMs: 2100, createdAt: new Date().toISOString() })) }, body: bytes });
    assert.equal(result.status, 422); assert.equal(puts, 0);
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('client synthetic header alone cannot authorize upload and approved account flag is fail closed', async () => {
  let puts = 0; const scheduled = [];
  const providers = { storage: { async assertCapacity() {}, async put() { puts += 1; }, async verify() {}, async remove() {} } };
  const api = createAriApi({ config: devConfig({ syntheticProcessingEnabled: false }), providers, schedule: id => scheduled.push(id) });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    const response = await fetch(`${base}/v1/recordings`, { method: 'POST', headers: { authorization: `Bearer ${devToken('account-a', ['recordings:synthetic'])}`, 'content-type': 'audio/mp4', 'x-ari-audio-scope': 'synthetic', 'x-recording-id': 'rec_gate', 'x-content-sha256': hash(bytes), 'x-recording-metadata': encodeURIComponent(JSON.stringify({ durationMs: 2100, createdAt: new Date().toISOString() })) }, body: bytes });
    assert.equal(response.status, 403); assert.equal(puts, 0); assert.deepEqual(scheduled, []);
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('account request limits and token revocation are enforced', async () => {
  const api = createAriApi({ config: devConfig({ apiRequestsPerMinute: 1 }), providers: { storage: {} } });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`; const token = devToken('account-a');
  try {
    assert.equal((await fetch(`${base}/v1/session`, { headers: { authorization: `Bearer ${token}` } })).status, 200);
    const limited = await fetch(`${base}/v1/session`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(limited.status, 429); assert.equal(limited.headers.get('retry-after'), '10');
  } finally { await new Promise(resolve => api.close(resolve)); }
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  const revokedApi = createAriApi({ config: devConfig({ revokedTokenIds: new Set([payload.jti]) }), providers: { storage: {} } });
  await new Promise(resolve => revokedApi.listen(0, '127.0.0.1', resolve));
  try { assert.equal((await fetch(`http://127.0.0.1:${revokedApi.address().port}/v1/session`, { headers: { authorization: `Bearer ${token}` } })).status, 401); }
  finally { await new Promise(resolve => revokedApi.close(resolve)); }
});

test('voice catalog is server controlled and preview cache endpoint rejects disabled voices', async () => {
  const previews = [];
  const providers = { async previewVoice(voiceId, speed) { previews.push({ voiceId, speed }); return { url: 'https://r2.invalid/cached-preview', checksum: 'a'.repeat(64), cached: true }; }, storage: {} };
  const api = createAriApi({ config: devConfig(), providers });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`; const token = devToken('account-a');
  try {
    const catalog = await fetch(`${base}/v1/voices`, { headers: { authorization: `Bearer ${token}` } });
    const voices = (await catalog.json()).voices;
    assert.equal(voices.find(voice => voice.name === 'Sia').intendedDefault, true);
    assert.equal(voices.find(voice => voice.name === 'Sia').available, false);
    assert.equal(voices.find(voice => voice.name === 'River').available, true);
    const preview = await fetch(`${base}/v1/voices/SAz9YHcvj6GT2YYXdXww/preview?speed=1.1`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(preview.status, 200); assert.equal(previews[0].speed, 1.1);
    const disabled = await fetch(`${base}/v1/voices/CUvmi6RSy4BQr6vnMyEw/preview`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(disabled.status, 409); assert.equal(previews.length, 1);
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('Gemini retries 503 with bounded backoff then falls back to a configured model', async () => {
  const calls = []; const delays = [];
  const adapter = new GeminiAdapter('test-key', 'primary', async url => {
    calls.push(url);
    if (url.includes('/primary:')) return new Response('{}', { status: 503 });
    return json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: 'I will follow up Friday.', segments: [{ startMs: 0, endMs: 950, speaker: 'Representative', text: 'I will follow up Friday.' }] }) }] } }] });
  }, ['fallback'], async ms => delays.push(ms));
  const transcript = await adapter.transcribe(bytes, 'audio/mp4');
  assert.equal(transcript.text, 'I will follow up Friday.');
  assert.equal(adapter.selectedModel, 'fallback');
  assert.equal(calls.filter(url => url.includes('/primary:')).length, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test('Gemini refuses known unavailable account models instead of trying stale fallbacks', async () => {
  let calls = 0;
  const adapter = new GeminiAdapter('test-key', 'gemini-2.5-flash', async () => { calls += 1; return json({}); }, ['gemini-2.0-flash']);
  await assert.rejects(() => adapter.transcribe(bytes, 'audio/mp4'), /no configured model candidates/);
  assert.equal(calls, 0);
});

test('Gemini evidence is rejected when its quote and timestamps do not match audio segments', async () => {
  const badAnalysis = { summary: 'Summary.', strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [], coaching: [], evidence: [{ startMs: 1450, endMs: 1800, quote: 'I will call Friday.', insight: 'Callback.' }] };
  const adapter = new GeminiAdapter('test-key', 'only-model', async () => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(badAnalysis) }] } }] }), [], async () => {});
  const transcript = { text: 'I will call Friday.', segments: [{ startMs: 50, endMs: 900, speaker: 'Customer', text: 'I will call Friday.' }] };
  await assert.rejects(() => adapter.analyze(transcript, 2000), /timestamps do not overlap/);
});

test('durable job worker persists only returned Gemini results and River audio', async () => {
  const created = await createUploadJob({ id: 'rec_worker', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 2100 });
  const job = created.job; job.audio = { key: 'recordings/account-a/rec_worker.m4a', checksum: hash(bytes), bytes: bytes.length }; job.state = 'queued'; await saveJob(job);
  const previousFetch = globalThis.fetch; const synths = [];
  globalThis.fetch = async (_url, options) => {
    const parts = JSON.parse(options.body).contents[0].parts;
    const transcription = parts.some(part => part.inline_data);
    const result = transcription
      ? { text: 'I will call Friday.', segments: [{ startMs: 50, endMs: 900, speaker: 'Customer', text: 'I will call Friday.' }] }
      : { summary: 'The customer set a callback.', strengths: [{ claim: 'Confirmed a next step.', evidenceQuote: 'I will call Friday.' }], weaknesses: [], objections: [], leads: [], callbacks: [{ detail: 'Call Friday.', evidenceQuote: 'I will call Friday.' }], coaching: [{ action: 'Confirm the callback time.', rationale: 'The customer agreed to a call.', evidenceQuote: 'I will call Friday.' }], evidence: [{ startMs: 50, endMs: 900, quote: 'I will call Friday.', insight: 'The customer committed to a callback.' }] };
    return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] });
  };
  try {
    const providers = { storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; }, async put(key, body) { return { key, checksum: hash(body), bytes: body.length }; } }, async synthesize(text, voice, options) { synths.push({ text, voice, options }); return Buffer.from('synthetic River audio'); } };
    job.voiceId = 'PStJ2DzQnh8zxG5PDf1s'; job.voiceSpeed = 0.9; await saveJob(job);
    const jobConfig = devConfig({ availableVoiceIds: ['SAz9YHcvj6GT2YYXdXww', 'PStJ2DzQnh8zxG5PDf1s'], gemini: { apiKey: 'test-only', model: 'gemini-3.8-flash', fallbackModels: ['gemini-3.7-flash'] } });
    await runProcessingJob('rec_worker', { providers, config: jobConfig, sleep: async () => {} });
    const saved = await readJob('rec_worker');
    assert.equal(saved.state, 'complete'); assert.equal(saved.transcript.text, 'I will call Friday.');
    assert.equal(saved.coaching.evidence[0].quote, 'I will call Friday.');
    assert.equal(saved.debrief.key, 'debriefs/account-a/rec_worker.mp3');
    assert.equal(synths[0].voice, 'PStJ2DzQnh8zxG5PDf1s'); assert.equal(synths[0].options.speed, 0.9);
    assert.equal((await listJobs('account-a')).some(item => item.id === 'rec_worker'), true);
  } finally { globalThis.fetch = previousFetch; }
});

test('processing jobs survive restart recovery and never invent a transcript on 503', async () => {
  const created = await createUploadJob({ id: 'rec_recovery', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'persisted', checksum: hash(bytes) }; job.state = 'transcribing'; await saveJob(job);
  const scheduled = []; await recoverJobs(id => scheduled.push(id), devConfig());
  assert.ok(scheduled.includes('rec_recovery'));
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 503 });
  try {
    const providers = { storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; } } };
    await runProcessingJob('rec_recovery', { providers, config: devConfig({ gemini: { apiKey: 'test-only', model: 'offline-model', fallbackModels: [] } }), maxAttempts: 1, sleep: async () => {} });
    const saved = await readJob('rec_recovery'); assert.equal(saved.state, 'retryable_error'); assert.equal(saved.transcript, undefined); assert.equal(saved.coaching, undefined);
  } finally { globalThis.fetch = previousFetch; await rm(jobDirectory, { recursive: true, force: true }); }
});

test('live processing switch blocks non-synthetic jobs before storage or provider calls', async () => {
  const created = await createUploadJob({ id: 'rec_live_off', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 1000 });
  const job = created.job; job.synthetic = false; job.audio = { key: 'must-not-read', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let providerCalls = 0;
  const providers = { storage: { async verify() { providerCalls += 1; throw new Error('must not call'); } }, async synthesize() { providerCalls += 1; } };
  assert.equal(await runProcessingJob('rec_live_off', { providers, config: devConfig({ liveProcessingEnabled: false, liveAccountIds: new Set(['account-a']) }) }), false);
  assert.equal(providerCalls, 0);
});
