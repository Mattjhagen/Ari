import test from 'node:test';
import assert from 'node:assert/strict';
import { OpenAIReasoningAdapter } from '../intelligence/openai.mjs';

const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const makeAdapter = request => new OpenAIReasoningAdapter({ apiKey: 'test-only-secret', model: 'gpt-5.4-mini', request, timeoutMs: 1000, outputTokens: 400 });

test('OpenAI Responses adapter uses no provider-side storage and records metered provenance', async () => {
  let call;
  const adapter = makeAdapter(async (url, init) => {
    call = { url, init, body: JSON.parse(init.body) };
    return response({ status: 'completed', model: 'gpt-5.4-mini-2026-03-17', output_text: 'A concise, grounded answer.', usage: { input_tokens: 51, output_tokens: 12, total_tokens: 63 } });
  });
  const result = await adapter.reply([{ role: 'system', content: 'Be honest.' }, { role: 'user', content: 'What should I ask next?' }]);
  assert.equal(call.url, 'https://api.openai.com/v1/responses');
  assert.equal(call.init.headers.authorization, 'Bearer test-only-secret');
  assert.equal(call.body.store, false);
  assert.equal(call.body.tools, undefined);
  assert.deepEqual(call.body.input.map(item => item.role), ['system', 'user']);
  assert.equal(result.text, 'A concise, grounded answer.');
  assert.deepEqual(result.provenance, { provider: 'openai', model: 'gpt-5.4-mini-2026-03-17', usage: { inputTokens: 51, outputTokens: 12, totalTokens: 63, estimatedCostMicros: null, costStatus: 'unpriced' }, providerRequestCount: 1 });
});

test('structured conversation analysis reuses transcript quote and timestamp validation', async () => {
  const transcript = {
    text: 'I want to compare my current provider first. What matters most to you? Reliability and total monthly price.',
    language: 'en', provider: 'faster-whisper', model: 'tiny.en', speakerSeparation: 'unavailable',
    segments: [
      { startMs: 0, endMs: 3200, text: 'I want to compare my current provider first.', speaker: 'Unknown' },
      { startMs: 3300, endMs: 5200, text: 'What matters most to you?', speaker: 'Unknown' },
      { startMs: 5300, endMs: 7600, text: 'Reliability and total monthly price.', speaker: 'Unknown' },
    ],
  };
  const analysis = {
    title: 'Customer requested a provider comparison',
    summary: 'The customer wants to compare reliability and monthly price before deciding.',
    outcome: 'follow_up_requested', trainingRelevance: 'mixed_performance', categories: ['discovery_questions', 'follow_up'],
    strengths: [{ claim: 'The representative asked what mattered in the comparison.', evidenceQuote: 'What matters most to you?' }],
    weaknesses: [], objections: [], leads: [], callbacks: [],
    coaching: [{ action: 'Ask which issue with the current service prompted the comparison.', rationale: 'This could uncover the customer’s main motivation.', evidenceQuote: 'I want to compare my current provider first.' }],
    evidence: [{ startMs: 3300, endMs: 5200, quote: 'What matters most to you?', insight: 'The representative invited the customer to define comparison criteria.', kind: 'positive', category: 'discovery_questions', suggestedAlternative: null, confidence: 0.8 }],
  };
  const adapter = makeAdapter(async (_url, init) => {
    assert.equal(JSON.parse(init.body).text.format.type, 'json_object');
    return response({ status: 'completed', model: 'gpt-5.4-mini', output_text: JSON.stringify(analysis), usage: { input_tokens: 400, output_tokens: 230 } });
  });
  assert.deepEqual(await adapter.analyze(transcript, 8000), analysis);
  const invalid = { ...analysis, evidence: [{ ...analysis.evidence[0], quote: 'A quote not in the audio.' }] };
  const badAdapter = makeAdapter(async () => response({ status: 'completed', model: 'gpt-5.4-mini', output_text: JSON.stringify(invalid) }));
  await assert.rejects(() => badAdapter.analyze(transcript, 8000), /grounded in the transcript/);
});

test('provider errors are sanitized and timeouts remain bounded and classified', async () => {
  const bad = makeAdapter(async () => response({ error: { code: 'invalid_api_key', message: 'secret echoed here' } }, 401));
  await assert.rejects(() => bad.reply([{ role: 'user', content: 'hello' }]), error => error.status === 401 && /invalid_api_key/.test(error.message) && !/secret echoed/.test(error.message));
  const slow = makeAdapter((_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })));
  slow.timeoutMs = 10;
  await assert.rejects(() => slow.reply([{ role: 'user', content: 'hello' }]), error => error.code === 'OPENAI_TIMEOUT');
});

test('adapter refuses missing credentials, model guessing and unsupported transcription', async () => {
  assert.throws(() => new OpenAIReasoningAdapter({ model: 'gpt-5.4-mini' }), /API key/);
  assert.throws(() => new OpenAIReasoningAdapter({ apiKey: 'test', model: '' }), /explicitly configured model/);
  await assert.rejects(() => makeAdapter(async () => response({})).transcribe(Buffer.from('synthetic'), 'audio/wav', 1000), /not a transcription provider/);
});
