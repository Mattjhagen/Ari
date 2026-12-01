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
const { createUploadJob, deleteProcessingJob, listJobs, readJob, recoverJobs, runProcessingJob, saveJob } = await import('../processing/jobs.mjs');
const { GeminiAdapter } = await import('../intelligence/gemini.mjs');
const { LocalWhisperAdapter } = await import('../intelligence/local-whisper.mjs');
const secret = 'test-only-secret-not-a-provider-key-1234567890123456';
const bytes = Buffer.from('synthetic audio fixture');
const hash = value => createHash('sha256').update(value).digest('hex');
const json = data => new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
const devToken = (accountId, scope = []) => issueMobileToken(accountId, secret, 60 * 60 * 8, Math.floor(Date.now() / 1000), scope);
const devConfig = (overrides = {}) => ({ apiTokenSecret: secret, availableVoiceIds: ['SAz9YHcvj6GT2YYXdXww'], developmentVoiceId: 'SAz9YHcvj6GT2YYXdXww', syntheticProcessingEnabled: true, syntheticAccountIds: new Set(['account-a']), liveProcessingEnabled: false, analysisProvider: 'gemini', transcriptionProvider: 'gemini', cloudProviderCallsEnabled: true, authorizedCloudProviders: new Set(['gemini']), ...overrides });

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

test('Gemini verifies configured models through actual generation rather than a stale blacklist', async () => {
  let calls = 0;
  const adapter = new GeminiAdapter('test-key', 'gemini-2.5-flash', async () => { calls += 1; return new Response('{}', { status: 404 }); }, ['gemini-2.0-flash']);
  await assert.rejects(() => adapter.transcribe(bytes, 'audio/mp4'), /Gemini request failed \(404\)/);
  assert.equal(calls, 2);
});

test('Gemini generation has a request deadline and returns a retryable timeout classification', async () => {
  const adapter = new GeminiAdapter('test-key', 'slow-model', async (_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })), [], async () => {}, 5);
  await assert.rejects(() => adapter.transcribe(bytes, 'audio/mp4'), error => error.code === 'GEMINI_TIMEOUT');
});

test('Gemini evidence is rejected when its quote and timestamps do not match audio segments', async () => {
  const badAnalysis = { title: 'Callback requested', summary: 'Summary.', outcome: 'follow_up_requested', trainingRelevance: 'mixed_performance', categories: ['follow_up'], strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [], coaching: [], evidence: [{ startMs: 1450, endMs: 1800, quote: 'I will call Friday.', insight: 'Callback.', kind: 'positive', category: 'follow_up', suggestedAlternative: null, confidence: 0.8 }] };
  const adapter = new GeminiAdapter('test-key', 'only-model', async () => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(badAnalysis) }] } }] }), [], async () => {});
  const transcript = { text: 'I will call Friday.', segments: [{ startMs: 50, endMs: 900, speaker: 'Customer', text: 'I will call Friday.' }] };
  await assert.rejects(() => adapter.analyze(transcript, 2000), /timestamps do not overlap/);
});

test('durable job worker persists only returned Gemini results and River audio', async () => {
  const created = await createUploadJob({ id: 'rec_worker', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 2100 });
  const job = created.job; job.audio = { key: 'recordings/account-a/rec_worker.m4a', checksum: hash(bytes), bytes: bytes.length }; job.state = 'queued'; await saveJob(job);
  const synths = [];
  try {
    const providers = { storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; }, async put(key, body) { return { key, checksum: hash(body), bytes: body.length }; } }, transcription: { selectedModel: 'synthetic-whisper', async transcribe() { return { text: 'I will call Friday.', segments: [{ startMs: 50, endMs: 900, speaker: 'Unknown', text: 'I will call Friday.' }], provider: 'synthetic', model: 'fixture' }; } }, analyzer: { provider: 'synthetic', selectedModel: 'fixture', async analyze() { return { title: 'Customer requested a callback', summary: 'The customer set a callback.', outcome: 'follow_up_requested', trainingRelevance: 'strong_example', categories: ['follow_up'], strengths: [{ claim: 'Confirmed a next step.', evidenceQuote: 'I will call Friday.' }], weaknesses: [], objections: [], leads: [], callbacks: [{ detail: 'Call Friday.', evidenceQuote: 'I will call Friday.' }], coaching: [{ action: 'Confirm the callback time.', rationale: 'The customer agreed to a call.', evidenceQuote: 'I will call Friday.' }], evidence: [{ startMs: 50, endMs: 900, quote: 'I will call Friday.', insight: 'The customer committed to a callback.', kind: 'positive', category: 'follow_up', suggestedAlternative: null, confidence: 0.94 }] }; } }, async synthesize(text, voice, options) { synths.push({ text, voice, options }); return Buffer.from('synthetic River audio'); } };
    job.voiceId = 'PStJ2DzQnh8zxG5PDf1s'; job.voiceSpeed = 0.9; await saveJob(job);
    const jobConfig = devConfig({ availableVoiceIds: ['SAz9YHcvj6GT2YYXdXww', 'PStJ2DzQnh8zxG5PDf1s'], gemini: { apiKey: 'test-only', model: 'gemini-3.8-flash', fallbackModels: ['gemini-3.7-flash'] } });
    await runProcessingJob('rec_worker', { providers, config: jobConfig, sleep: async () => {} });
    const saved = await readJob('rec_worker');
    assert.equal(saved.state, 'complete'); assert.equal(saved.transcript.text, 'I will call Friday.');
    assert.equal(saved.coaching.evidence[0].quote, 'I will call Friday.');
    assert.equal(saved.debrief.key, 'debriefs/account-a/rec_worker.mp3');
    assert.equal(saved.providerAttempts.length, 3);
    assert.deepEqual(saved.providerAttempts.map(item => item.stage), ['transcription', 'analysis', 'speech_synthesis']);
    assert.equal(saved.providerAttempts.every(item => item.status === 'succeeded'), true);
    assert.equal(saved.providerAttempts.every(item => item.costStatus === 'unpriced' && item.estimatedCostMicros === null), true);
    assert.equal(saved.providerAttempts[2].audioBytes, Buffer.byteLength('synthetic River audio'));
    assert.equal(synths[0].voice, 'PStJ2DzQnh8zxG5PDf1s'); assert.equal(synths[0].options.speed, 0.9);
    assert.equal((await listJobs('account-a')).some(item => item.id === 'rec_worker'), true);
  } finally {}
});

test('analysis outage preserves a real transcript and records an honest retryable failure', async () => {
  const created = await createUploadJob({ id: 'rec_analysis_outage', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'analysis-outage-original', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let synthesisCalls = 0;
  const providers = {
    storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; } },
    transcription: { selectedModel: 'synthetic-whisper-test', async transcribe() { return { text: 'I will call Friday.', segments: [{ startMs: 0, endMs: 900, speaker: 'Unknown', text: 'I will call Friday.' }], provider: 'synthetic-whisper-test', model: 'fixture', language: 'en', speakerSeparation: 'unavailable' }; } },
    analyzer: { selectedModel: 'unavailable-reasoner', async analyze() { throw Object.assign(new Error('provider unavailable'), { code: 'reasoning_unavailable', status: 503 }); } },
    async synthesize() { synthesisCalls += 1; throw new Error('must not synthesize without real coaching'); },
  };
  await runProcessingJob('rec_analysis_outage', { providers, config: devConfig({ analysisProvider: 'test', transcriptionProvider: 'synthetic-whisper-test' }), maxAttempts: 1, sleep: async () => {} });
  const saved = await readJob('rec_analysis_outage');
  assert.equal(saved.state, 'retryable_error');
  assert.equal(saved.transcript.text, 'I will call Friday.');
  assert.equal(saved.coaching, undefined);
  assert.equal(saved.providerAttempts.at(-1).stage, 'analysis');
  assert.equal(saved.providerAttempts.at(-1).status, 'failed');
  assert.equal(saved.providerAttempts.at(-1).errorCode, 'reasoning_unavailable');
  assert.equal(synthesisCalls, 0);
});

test('provider 429 persists a bounded retry deadline and keeps the uploaded recording', async () => {
  const created = await createUploadJob({ id: 'rec_rate_limit_wait', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 2100 });
  const job = created.job; job.audio = { key: 'rate-limited-original', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let transcribeCalls = 0; let analysisCalls = 0;
  const providers = {
    storage: { async verify(key, checksum) { assert.equal(key, 'rate-limited-original'); return { body: bytes, checksum }; } },
    transcription: { selectedModel: 'groq-fixture', async transcribe() { transcribeCalls += 1; throw Object.assign(new Error('rate limited'), { status: 429, retryAfterMs: 30_000, code: 'rate_limit_exceeded' }); } },
    analyzer: { async analyze() { analysisCalls += 1; throw new Error('analysis must wait for transcription'); } },
  };
  await runProcessingJob('rec_rate_limit_wait', { providers, config: devConfig({ transcriptionProvider: 'groq', analysisProvider: 'groq' }), maxAttempts: 1 });
  const saved = await readJob('rec_rate_limit_wait');
  assert.equal(saved.state, 'retry_wait');
  assert.ok(Date.parse(saved.nextRetryAt) >= Date.now() + 29_000);
  assert.match(saved.lastError, /retry is scheduled/);
  assert.equal(saved.audio.key, 'rate-limited-original');
  assert.equal(transcribeCalls, 1); assert.equal(analysisCalls, 0);
});

test('manual retry refuses an uncertain provider reservation to prevent duplicate billing', async () => {
  const created = await createUploadJob({ id: 'rec_ambiguous_retry', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 2100 });
  const job = created.job; job.audio = { key: 'ambiguous-original', checksum: hash(bytes) }; job.state = 'retryable_error'; job.pendingProviderRequest = { stage: 'transcription', requestId: 'rec_ambiguous_retry:transcription:1' }; await saveJob(job);
  let scheduled = 0;
  const providers = { storage: {}, usageLedger: { async snapshot() { return { entries: [{ requestId: job.pendingProviderRequest.requestId, status: 'ambiguous' }] }; } } };
  const api = createAriApi({ config: devConfig(), providers, schedule() { scheduled += 1; } });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${api.address().port}/v1/recordings/${job.id}/retry`, { method: 'POST', headers: { authorization: `Bearer ${devToken('account-a')}` } });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).code, 'provider_outcome_requires_reconciliation');
    assert.equal(scheduled, 0);
    const saved = await readJob(job.id); assert.equal(saved.state, 'retryable_error'); assert.equal(saved.audio.key, 'ambiguous-original');
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('local Whisper adapter marks speaker identity unknown and validates recording bounds', async () => {
  const sample = { text: 'Synthetic sentence.', segments: [{ startMs: 0, endMs: 900, speaker: 'Representative', text: 'Synthetic sentence.' }], language: 'en', languageProbability: 0.99, processingMs: 10, model: 'tiny.en' };
  const adapter = new LocalWhisperAdapter({ modelPath: '/models/tiny.en', execute: async () => structuredClone(sample) });
  const transcript = await adapter.transcribe(bytes, 'audio/wav', 1000);
  assert.equal(transcript.provider, 'faster-whisper');
  assert.equal(transcript.segments[0].speaker, 'Unknown');
  const invalid = new LocalWhisperAdapter({ modelPath: '/models/tiny.en', execute: async () => ({ ...sample, segments: [{ ...sample.segments[0], endMs: 2001 }] }) });
  await assert.rejects(() => invalid.transcribe(bytes, 'audio/wav', 1000), /invalid timestamped segments/);
});

test('spoken-debrief retry preserves persisted transcript and coaching', async () => {
  const created = await createUploadJob({ id: 'rec_speech_retry', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'persisted-speech', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let transcriptionCalls = 0; let analysisCalls = 0; let synthCalls = 0;
  const objects = new Map();
  const providers = { storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; }, async put(key, body) { objects.set(key, body); return { key, checksum: hash(body), bytes: body.length }; } }, transcription: { selectedModel: 'synthetic-whisper', async transcribe() { transcriptionCalls += 1; return { text: 'I will call Friday.', segments: [{ startMs: 50, endMs: 900, speaker: 'Unknown', text: 'I will call Friday.' }] }; } }, analyzer: { selectedModel: 'synthetic-reasoner', async analyze() { analysisCalls += 1; return { title: 'Callback agreed', summary: 'The customer set a callback.', outcome: 'follow_up_requested', trainingRelevance: 'strong_example', categories: ['follow_up'], strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [{ detail: 'Call Friday.', evidenceQuote: 'I will call Friday.' }], coaching: [{ action: 'Confirm the time.', rationale: 'The customer agreed.', evidenceQuote: 'I will call Friday.' }], evidence: [{ startMs: 50, endMs: 900, quote: 'I will call Friday.', insight: 'A callback was agreed.', kind: 'positive', category: 'follow_up', suggestedAlternative: null, confidence: 0.9 }] }; } }, async synthesize() { synthCalls += 1; if (synthCalls === 1) throw new Error('synthetic TTS failure'); return Buffer.from('synthetic debrief'); } };
  const config = devConfig({ gemini: { apiKey: 'test-only', model: 'test-model', fallbackModels: [] } });
  try {
    await runProcessingJob('rec_speech_retry', { providers, config, maxAttempts: 1, sleep: async () => {} });
    let saved = await readJob('rec_speech_retry');
    assert.equal(saved.state, 'speech_retryable'); assert.equal(saved.transcript.text, 'I will call Friday.'); assert.equal(saved.coaching.title, 'Callback agreed');
    saved.state = 'queued'; await saveJob(saved);
    await runProcessingJob('rec_speech_retry', { providers, config, maxAttempts: 1, sleep: async () => {} });
    saved = await readJob('rec_speech_retry');
    assert.equal(saved.state, 'complete'); assert.equal(transcriptionCalls, 1); assert.equal(analysisCalls, 1); assert.equal(synthCalls, 2);
  } finally {}
});

test('spoken debrief disabled completes real transcript and coaching without a voice-provider call', async () => {
  const created = await createUploadJob({ id: 'rec_no_voice_needed', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'no-voice-audio', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let synthesisCalls = 0;
  const providers = {
    storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; } },
    transcription: { selectedModel: 'synthetic-whisper', async transcribe() { return { text: 'The customer asked about price.', segments: [{ startMs: 0, endMs: 900, speaker: 'Unknown', text: 'The customer asked about price.' }], provider: 'synthetic', model: 'fixture' }; } },
    analyzer: { selectedModel: 'synthetic-reasoner', async analyze() { return { title: 'Pricing question', summary: 'The customer asked about price.', outcome: 'follow_up_requested', trainingRelevance: 'improvement_opportunity', categories: ['pricing'], strengths: [], weaknesses: [], objections: [{ text: 'Pricing concern.', response: null, evidenceQuote: 'The customer asked about price.' }], leads: [], callbacks: [], coaching: [{ action: 'Ask what monthly range they have in mind.', rationale: 'Clarify the price concern.', evidenceQuote: 'The customer asked about price.' }], evidence: [{ startMs: 0, endMs: 900, quote: 'The customer asked about price.', insight: 'A pricing concern was stated.', kind: 'improvement', category: 'pricing', suggestedAlternative: null, confidence: 0.9 }] }; } },
    async synthesize() { synthesisCalls += 1; throw new Error('Voice provider must remain unused.'); },
  };
  await runProcessingJob('rec_no_voice_needed', { providers, config: devConfig({ spokenDebriefEnabled: false, transcriptionProvider: 'synthetic', analysisProvider: 'synthetic' }), maxAttempts: 1, sleep: async () => {} });
  const saved = await readJob('rec_no_voice_needed');
  assert.equal(saved.state, 'complete');
  assert.equal(saved.speechState, 'unavailable');
  assert.equal(saved.transcript.text, 'The customer asked about price.');
  assert.equal(saved.coaching.coaching[0].action, 'Ask what monthly range they have in mind.');
  assert.equal(synthesisCalls, 0);
});

test('server deletion waits for the active worker before removing audio objects', async () => {
  const created = await createUploadJob({ id: 'rec_delete_race', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'race-original', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let started; let finishTranscription;
  const transcriptionStarted = new Promise(resolve => { started = resolve; });
  const transcriptionGate = new Promise(resolve => { finishTranscription = resolve; });
  const removed = [];
  const providers = {
    storage: { async verify(key) { return { body: bytes, checksum: hash(bytes), key }; }, async put(key, body) { return { key, checksum: hash(body), bytes: body.length }; }, async remove(key) { removed.push(key); } },
    transcription: { async transcribe() { started(); await transcriptionGate; return { text: 'I will call Friday.', segments: [{ startMs: 0, endMs: 900, speaker: 'Unknown', text: 'I will call Friday.' }] }; } },
    analyzer: { selectedModel: 'test', async analyze() { return { title: 'Callback', summary: 'Callback agreed.', outcome: 'follow_up_requested', trainingRelevance: 'strong_example', categories: ['follow_up'], strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [], coaching: [], evidence: [] }; } },
    async synthesize() { return Buffer.from('synthetic debrief'); },
  };
  const processing = runProcessingJob('rec_delete_race', { providers, config: devConfig({ gemini: { apiKey: 'unused-test', model: 'test', fallbackModels: [] } }) });
  await transcriptionStarted;
  let deletionFinished = false;
  const deletion = deleteProcessingJob('rec_delete_race', 'account-a', providers).then(result => { deletionFinished = true; return result; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(deletionFinished, false);
  finishTranscription();
  await processing;
  assert.deepEqual(await deletion, { status: 'deleted' });
  const saved = await readJob('rec_delete_race');
  assert.equal(saved.state, 'deleted'); assert.equal(saved.transcript, undefined); assert.ok(removed.includes('race-original')); assert.ok(removed.some(key => key.startsWith('debriefs/')));
});

test('processing jobs survive restart recovery and never invent a transcript on 503', async () => {
  const created = await createUploadJob({ id: 'rec_recovery', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 1000 });
  const job = created.job; job.audio = { key: 'persisted', checksum: hash(bytes) }; job.state = 'transcribing'; await saveJob(job);
  const staleCreated = await createUploadJob({ id: 'rec_stale_retry', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 1000 });
  staleCreated.job.audio = { key: 'preserve-without-replay', checksum: hash(bytes) }; staleCreated.job.state = 'retryable_error'; await saveJob(staleCreated.job);
  const scheduled = []; await recoverJobs(id => scheduled.push(id), devConfig());
  assert.ok(scheduled.includes('rec_recovery'));
  assert.ok(!scheduled.includes('rec_stale_retry'), 'terminal retryable jobs require explicit retry instead of automatic budget use after restart');
  assert.equal((await readJob('rec_stale_retry')).state, 'retryable_error', 'deferred job data and state remain preserved');
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('{}', { status: 503 });
  try {
    const providers = { storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; } } };
    await runProcessingJob('rec_recovery', { providers, config: devConfig({ gemini: { apiKey: 'test-only', model: 'offline-model', fallbackModels: [] } }), maxAttempts: 1, sleep: async () => {} });
    const saved = await readJob('rec_recovery'); assert.equal(saved.state, 'retryable_error'); assert.equal(saved.transcript, undefined); assert.equal(saved.coaching, undefined);
  } finally { globalThis.fetch = previousFetch; await rm(jobDirectory, { recursive: true, force: true }); }
});

test('provider authorization failure is durably blocked without retrying or losing the original', async () => {
  const created = await createUploadJob({ id: 'rec_provider_gate', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/wav', durationMs: 1000 });
  created.job.audio = { key: 'preserve-provider-gate-original', checksum: hash(bytes) };
  created.job.state = 'queued';
  await saveJob(created.job);
  let calls = 0;
  const providers = {
    storage: { async verify() { return { body: bytes, checksum: hash(bytes) }; } },
    transcription: { selectedModel: 'whisper-large-v3-turbo', async transcribe() { calls += 1; throw Object.assign(new Error('cloud provider disabled'), { status: 403, code: 'provider_not_authorized' }); } },
    analyzer: { async analyze() { throw new Error('Analysis must not run after denied transcription.'); } },
  };
  await runProcessingJob('rec_provider_gate', { providers, config: devConfig(), maxAttempts: 4, sleep: async () => {} });
  const saved = await readJob('rec_provider_gate');
  assert.equal(calls, 1);
  assert.equal(saved.state, 'authorization_blocked');
  assert.equal(saved.audio.key, 'preserve-provider-gate-original');
  assert.match(saved.lastError, /authorization failed/i);
});

test('live processing switch blocks non-synthetic jobs before storage or provider calls', async () => {
  const created = await createUploadJob({ id: 'rec_live_off', accountId: 'account-a', checksum: hash(bytes), bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 1000 });
  const job = created.job; job.synthetic = false; job.audio = { key: 'must-not-read', checksum: hash(bytes) }; job.state = 'queued'; await saveJob(job);
  let providerCalls = 0;
  const providers = { storage: { async verify() { providerCalls += 1; throw new Error('must not call'); } }, async synthesize() { providerCalls += 1; } };
  assert.equal(await runProcessingJob('rec_live_off', { providers, config: devConfig({ liveProcessingEnabled: false, liveAccountIds: new Set(['account-a']) }) }), false);
  assert.equal(providerCalls, 0);
});
