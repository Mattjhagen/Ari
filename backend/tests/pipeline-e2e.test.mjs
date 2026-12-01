import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const jobDirectory = await mkdtemp(join(tmpdir(), 'ari-pipeline-e2e-'));
process.env.ARI_JOB_DIRECTORY = jobDirectory;
const { createAriApi } = await import('../server.mjs');
const { issueMobileToken } = await import('../auth.mjs');
const { readJob, runProcessingJob } = await import('../processing/jobs.mjs');

test('synthetic recording upload reaches persistent transcript and coaching through API and worker', async () => {
  const secret = 'pipeline-test-secret-not-for-production-0123456789';
  const accountId = 'field-beta-synthetic';
  const audio = Buffer.from('synthetic fiber conversation audio fixture');
  const checksum = createHash('sha256').update(audio).digest('hex');
  const objects = new Map(); const stageCalls = { transcription: 0, analysis: 0, speech: 0 }; const scheduled = [];
  const storage = {
    async assertCapacity() {},
    async put(key, body) { const value = Buffer.from(body); const digest = createHash('sha256').update(value).digest('hex'); objects.set(key, value); return { key, checksum: digest, bytes: value.length }; },
    async verify(key, digest) { const body = objects.get(key); assert.ok(body); const actual = createHash('sha256').update(body).digest('hex'); assert.equal(actual, digest); return { body, checksum: actual, bytes: body.length }; },
    async signedReadUrl(key) { assert.ok(objects.has(key)); return `https://private-storage.test/${encodeURIComponent(key)}`; },
    async remove(key) { objects.delete(key); },
  };
  const transcript = 'Customer: The price is higher than my current provider. Representative: What service issue would make switching worthwhile?';
  const providers = {
    storage,
    transcription: { provider: 'mock-groq', selectedModel: 'fixture-whisper', async transcribe() { stageCalls.transcription += 1; return { text: transcript, language: 'en', speakerSeparation: 'unavailable', provider: 'mock-groq', model: 'fixture-whisper', segments: [{ startMs: 0, endMs: 900, speaker: 'Customer', text: 'The price is higher than my current provider.' }, { startMs: 900, endMs: 1900, speaker: 'Representative', text: 'What service issue would make switching worthwhile?' }] }; } },
    analyzer: { provider: 'mock-groq', selectedModel: 'fixture-reasoner', async analyze() { stageCalls.analysis += 1; return { title: 'Price objection and discovery', summary: 'The customer compared price with their current provider.', outcome: 'interested_prospect', trainingRelevance: 'improvement_opportunity', categories: ['pricing', 'discovery_questions'], strengths: [{ claim: 'Asked a follow-up discovery question.', evidenceQuote: 'What service issue would make switching worthwhile?' }], weaknesses: [], objections: [{ text: 'Price is higher than current service.', response: null, evidenceQuote: 'The price is higher than my current provider.' }], leads: [], callbacks: [], coaching: [{ action: 'Acknowledge the price comparison, then ask which service issue matters most.', rationale: 'This keeps the discussion grounded in the customer’s stated needs.', evidenceQuote: 'The price is higher than my current provider.' }], evidence: [{ startMs: 0, endMs: 900, quote: 'The price is higher than my current provider.', insight: 'The customer raised a direct price comparison.', kind: 'improvement', category: 'pricing', suggestedAlternative: 'Acknowledge the comparison, then ask about service priorities.', confidence: 0.91 }] }; } },
    async synthesize() { stageCalls.speech += 1; throw new Error('Narration is disabled for this acceptance case.'); },
  };
  const config = { apiTokenSecret: secret, jobDirectory, apiRequestsPerMinute: 100, apiUploadsPerHour: 10, maxRecordingDurationMs: 600_000, maxUploadBytes: 1_000_000, availableVoiceIds: [], developmentVoiceId: '', syntheticProcessingEnabled: true, syntheticAccountIds: new Set([accountId]), liveProcessingEnabled: false, spokenDebriefEnabled: false, transcriptionProvider: 'groq', analysisProvider: 'groq', ttsProvider: 'elevenlabs' };
  const schedule = id => { scheduled.push(id); setImmediate(() => void runProcessingJob(id, { providers, config, maxAttempts: 1 })); };
  const api = createAriApi({ config, providers, schedule });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  const token = issueMobileToken(accountId, secret, 600, Math.floor(Date.now() / 1000), ['recordings:synthetic']);
  const otherToken = issueMobileToken('different-account', secret, 600, Math.floor(Date.now() / 1000));
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'audio/mp4', 'x-recording-id': 'beta-e2e-recording-01', 'x-content-sha256': checksum, 'x-recording-metadata': encodeURIComponent(JSON.stringify({ createdAt: new Date().toISOString(), durationMs: 2500 })), 'x-ari-audio-scope': 'synthetic' };
  try {
    const upload = await fetch(`${base}/v1/recordings`, { method: 'POST', headers, body: audio });
    assert.equal(upload.status, 202);
    const receipt = await upload.json(); assert.equal(receipt.upload.state, 'verified');
    assert.equal(objects.size, 1);
    let result;
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const response = await fetch(`${base}/v1/recordings/${receipt.id}`, { headers: { authorization: `Bearer ${token}` } });
      result = await response.json();
      if (result.state === 'complete' || result.state === 'retryable_error') break;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.equal(result.state, 'complete');
    assert.equal(result.transcript, transcript);
    assert.equal(result.coaching.coaching[0].evidenceQuote, 'The price is higher than my current provider.');
    assert.equal(result.speechState, 'unavailable');
    assert.deepEqual(stageCalls, { transcription: 1, analysis: 1, speech: 0 });
    assert.deepEqual(scheduled, [receipt.id]);
    const persisted = await readJob(receipt.id);
    assert.equal(persisted.audio.checksum, checksum);
    assert.equal(persisted.transcript.text, transcript);
    assert.equal(persisted.coaching.title, 'Price objection and discovery');
    const replay = await fetch(`${base}/v1/recordings`, { method: 'POST', headers, body: audio });
    assert.equal(replay.status, 200);
    assert.equal(replay.headers.get('idempotency-replayed'), 'true');
    assert.deepEqual(stageCalls, { transcription: 1, analysis: 1, speech: 0 });
    const unauthorized = await fetch(`${base}/v1/recordings/${receipt.id}`, { headers: { authorization: `Bearer ${otherToken}` } });
    assert.equal(unauthorized.status, 404);
  } finally { await new Promise(resolve => api.close(resolve)); }
});
