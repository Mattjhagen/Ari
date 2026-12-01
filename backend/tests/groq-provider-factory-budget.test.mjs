import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProviders } from '../providers.mjs';

const analysis = {
  title: 'Discovery follow-up', summary: 'The representative asked a service discovery question.',
  outcome: 'interested_prospect', trainingRelevance: 'improvement_opportunity', categories: ['discovery_questions'],
  strengths: [], weaknesses: [], objections: [], leads: [], callbacks: [],
  coaching: [{ action: 'Ask one follow-up about the service concern.', rationale: 'The customer stated the issue directly.', evidenceQuote: 'I need more reliable service.' }],
  evidence: [{ startMs: 0, endMs: 1800, quote: 'I need more reliable service.', insight: 'The customer identified reliability as a need.', kind: 'improvement', category: 'discovery_questions', suggestedAlternative: null, confidence: 0.9 }],
};
const usageLedger = directory => ({ directory, maxUsdMicros: 1_000_000, accountDailyUsdMicros: 1_000_000, accountMonthlyUsdMicros: 1_000_000, organizationDailyUsdMicros: 1_000_000, organizationMonthlyUsdMicros: 1_000_000 });

test('provider factory routes Groq transcription, analysis, and chat through persistent budget reservations', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-groq-factory-'));
  const previousFetch = globalThis.fetch;
  const calls = []; let activeProviderCalls = 0; let maxConcurrentProviderCalls = 0;
  globalThis.fetch = async (url, init) => {
    activeProviderCalls += 1; maxConcurrentProviderCalls = Math.max(maxConcurrentProviderCalls, activeProviderCalls);
    await new Promise(resolve => setTimeout(resolve, 10));
    calls.push({ url: String(url), body: init?.body });
    try {
      if (String(url).endsWith('/audio/transcriptions')) return new Response(JSON.stringify({ text: 'I need more reliable service.', language: 'en', duration: 2, segments: [{ start: 0, end: 2, text: 'I need more reliable service.' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      const request = JSON.parse(init.body);
      const isAnalysis = request.messages?.some(message => String(message.content).includes('Analyze this sales conversation'));
      const content = isAnalysis ? JSON.stringify(analysis) : 'A concise private response.';
      return new Response(JSON.stringify({ model: 'openai/gpt-oss-20b', choices: [{ message: { content } }], usage: { prompt_tokens: 100, completion_tokens: 80, total_tokens: 180 } }), { status: 200, headers: { 'content-type': 'application/json' } });
    } finally { activeProviderCalls -= 1; }
  };
  const settings = usageLedger(directory);
  const config = {
    cloudProviderCallsEnabled: true, authorizedCloudProviders: new Set(['groq']), usageLedger: settings,
    maxRecordingDurationMs: 600_000,
    storageProvider: 'r2', r2: { bucket: 'fixture', endpoint: 'https://storage.invalid', accessKeyId: 'fixture', secretAccessKey: 'fixture', region: 'auto' }, storageLimitBytes: 1024,
    ttsProvider: 'elevenlabs', elevenLabs: { apiKey: '', modelId: 'unused', defaultVoiceId: '' }, availableVoiceIds: [], developmentVoiceId: '',
    gemini: { apiKey: '', model: '', fallbackModels: [], timeoutMs: 1000, outputTokens: 200 },
    groq: { apiKey: 'test-key-only', model: 'whisper-large-v3-turbo', reasoningModel: 'openai/gpt-oss-20b', timeoutMs: 5000, outputTokens: 256 },
    openai: { apiKey: '', analysisModel: '', chatModel: '', reasoningModel: '', timeoutMs: 5000, outputTokens: 256 },
    analysisProvider: 'groq', transcriptionProvider: 'groq', chatProvider: 'groq',
  };
  try {
    const providers = await createProviders(config);
    const transcript = await providers.transcription.transcribe(Buffer.from('synthetic audio'), 'audio/wav', 2000, { usageContext: { requestId: 'factory-stt-1', accountId: 'synthetic-rep' } });
    assert.equal(transcript.text, 'I need more reliable service.');
    const coaching = await providers.analyzer.analyze({ text: transcript.text, segments: transcript.segments }, 2000, { usageContext: { requestId: 'factory-analysis-1', accountId: 'synthetic-rep' } });
    assert.equal(coaching.coaching[0].evidenceQuote, transcript.text);
    const reply = await providers.chat.reply([{ role: 'user', content: 'Synthetic question' }], { usageContext: { requestId: 'factory-chat-1', accountId: 'synthetic-rep' } });
    assert.equal(reply.text, 'A concise private response.');
    assert.equal(calls.length, 3);
    await Promise.all(['factory-chat-2', 'factory-chat-3'].map(requestId => providers.chat.reply([{ role: 'user', content: 'Synthetic parallel question' }], { usageContext: { requestId, accountId: 'synthetic-rep' } })));
    assert.equal(maxConcurrentProviderCalls, 1, 'shared adapter usage reconciliation must not mix concurrent requests');
    const entries = (await providers.usageLedger.snapshot()).entries;
    assert.equal(entries.length, 5);
    assert.ok(entries.every(entry => entry.provider === 'groq' && entry.status === 'settled' && entry.actualUsdMicros > 0));
    assert.equal(entries.find(entry => entry.requestId === 'factory-stt-1').rateUnits.audio_seconds, 600, 'rate reservation must use server maximum, not client-declared 2 seconds');
    await assert.rejects(() => providers.chat.reply([{ role: 'user', content: 'No reservation context' }]), error => error.code === 'usage_context_required');
    assert.equal(calls.length, 5, 'a path without request context must not reach provider');
    providers.usageLedger.close();
  } finally {
    globalThis.fetch = previousFetch;
    await rm(directory, { recursive: true, force: true });
  }
});
