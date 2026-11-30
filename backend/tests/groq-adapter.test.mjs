import test from 'node:test';
import assert from 'node:assert/strict';
import { GroqReasoningAdapter, GroqTranscriptionAdapter } from '../intelligence/groq.mjs';

const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('Groq reasoning uses configured model, JSON object mode and reports usage', async () => {
  let request;
  const adapter = new GroqReasoningAdapter({ apiKey: 'test-only-key', model: 'openai/gpt-oss-20b', request: async (url, init) => { request = { url, init, body: JSON.parse(init.body) }; return response({ model: 'openai/gpt-oss-20b', choices: [{ message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 11, completion_tokens: 4, total_tokens: 15 } }); } });
  assert.equal(await adapter.generate([{ text: 'Return JSON only.' }], true), '{"ok":true}');
  assert.equal(request.url, 'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(request.body.model, 'openai/gpt-oss-20b');
  assert.deepEqual(request.body.response_format, { type: 'json_object' });
  assert.equal(adapter.lastUsage.totalTokens, 15);
  assert.equal(adapter.lastUsage.costStatus, 'unpriced');
});

test('Groq chat preserves bounded multi-turn roles and has no provider-side history', async () => {
  let body;
  const adapter = new GroqReasoningAdapter({ apiKey: 'test-only-key', model: 'openai/gpt-oss-20b', request: async (_url, init) => { body = JSON.parse(init.body); return response({ choices: [{ message: { content: 'Ask about reliability.' } }], usage: {} }); } });
  const result = await adapter.reply([{ role: 'system', content: 'Stay grounded.' }, { role: 'user', content: 'What next?' }]);
  assert.deepEqual(body.messages.map(message => message.role), ['system', 'user']);
  assert.equal(result.text, 'Ask about reliability.');
  assert.equal(result.provenance.provider, 'groq');
});

test('Groq transcription requests timestamped segments and never guesses speakers', async () => {
  let form;
  const adapter = new GroqTranscriptionAdapter({ apiKey: 'test-only-key', model: 'whisper-large-v3-turbo', request: async (_url, init) => { form = init.body; return response({ text: 'We can compare the monthly price.', language: 'en', duration: 4, segments: [{ start: 0.3, end: 2.1, text: 'We can compare the monthly price.' }] }); } });
  const result = await adapter.transcribe(new Uint8Array([1, 2, 3]), 'audio/wav', 4000);
  assert.equal(form.get('response_format'), 'verbose_json');
  assert.equal(form.get('timestamp_granularities[]'), 'segment');
  assert.deepEqual(result.segments[0], { startMs: 300, endMs: 2100, text: 'We can compare the monthly price.', speaker: 'Unknown' });
  assert.equal(result.speakerSeparation, 'unavailable');
  assert.equal(result.provider, 'groq');
});

test('Groq transcription rejects invalid timestamps and oversized audio before network access', async () => {
  let calls = 0;
  const adapter = new GroqTranscriptionAdapter({ apiKey: 'test-only-key', model: 'whisper-large-v3-turbo', maxBytes: 2, request: async () => { calls += 1; return response({ text: 'Hi', segments: [{ start: 9, end: 11, text: 'Hi' }] }); } });
  await assert.rejects(() => adapter.transcribe(new Uint8Array([1, 2, 3]), 'audio/wav', 1000), /invalid or exceeds/);
  assert.equal(calls, 0);
  const normal = new GroqTranscriptionAdapter({ apiKey: 'test-only-key', model: 'whisper-large-v3-turbo', request: async () => response({ text: 'Hi', segments: [{ start: 9, end: 11, text: 'Hi' }] }) });
  await assert.rejects(() => normal.transcribe(new Uint8Array([1]), 'audio/wav', 1000), /invalid or unaligned/);
});
