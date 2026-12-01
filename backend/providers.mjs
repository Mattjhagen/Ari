import { loadBackendConfig } from './config.mjs';
import { createR2Storage } from './storage/r2.mjs';
import { listAriVoices } from './voice-registry.mjs';
import { GeminiAdapter } from './intelligence/gemini.mjs';
import { OpenAIReasoningAdapter } from './intelligence/openai.mjs';
import { GroqReasoningAdapter, GroqTranscriptionAdapter } from './intelligence/groq.mjs';
import { assertCloudProviderAuthorized } from './intelligence/capabilities.mjs';
import { createUsageLedger } from './usage/ledger.mjs';
import { budgetGuard, GROQ_RATES_2026_11_30 } from './usage/provider-guard.mjs';

function gatedCloudAdapter(adapter, provider, config) {
  return new Proxy(adapter, {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      if (typeof value !== 'function') return value;
      return (...args) => {
        assertCloudProviderAuthorized(config, provider);
        return Reflect.apply(value, target, args);
      };
    },
  });
}

export async function createProviders(config) {
  config ??= await loadBackendConfig();
  const usageLedger = config.usageLedger ? createUsageLedger(config.usageLedger) : null;
  const guarded = (adapter, provider) => budgetGuard(gatedCloudAdapter(adapter, provider, config), { provider, config, ledger: usageLedger, hardBudgetUsdMicros: config.usageLedger?.maxUsdMicros, rates: provider === 'groq' ? GROQ_RATES_2026_11_30 : null });
  const storage = createR2Storage(config);
  const gemini = guarded(new GeminiAdapter(config.gemini.apiKey, config.gemini.model, fetch, config.gemini.fallbackModels, undefined, config.gemini.timeoutMs, config.gemini.outputTokens), 'gemini');
  const groqReasoning = config.groq.apiKey && config.groq.reasoningModel
    ? guarded(new GroqReasoningAdapter({ apiKey: config.groq.apiKey, model: config.groq.reasoningModel, timeoutMs: config.groq.timeoutMs, outputTokens: config.groq.outputTokens }), 'groq')
    : { async generate() { throw Object.assign(new Error('Groq reasoning is not configured.'), { code: 'provider_not_configured', status: 503 }); }, async analyze() { throw Object.assign(new Error('Groq reasoning is not configured.'), { code: 'provider_not_configured', status: 503 }); }, async reply() { throw Object.assign(new Error('Groq reasoning is not configured.'), { code: 'provider_not_configured', status: 503 }); } };
  const groqTranscription = config.groq.apiKey
    ? guarded(new GroqTranscriptionAdapter({ apiKey: config.groq.apiKey, model: config.groq.model }), 'groq')
    : { async transcribe() { throw Object.assign(new Error('Groq transcription is not configured.'), { code: 'provider_not_configured', status: 503 }); } };
  const analyzer = config.analysisProvider === 'openai'
    ? guarded(new OpenAIReasoningAdapter({ apiKey: config.openai.apiKey, model: config.openai.analysisModel, timeoutMs: config.openai.timeoutMs, outputTokens: config.openai.outputTokens }), 'openai')
    : config.analysisProvider === 'groq' ? groqReasoning : gemini;
  const transcription = config.transcriptionProvider === 'groq' ? groqTranscription : gemini;
  const chat = config.chatProvider === 'disabled'
    ? { async reply() { throw Object.assign(new Error('Private AI reasoning is unavailable: no provider has passed latency and quality acceptance.'), { status: 503, code: 'reasoning_unavailable' }); } }
    : config.chatProvider === 'groq' ? groqReasoning
    : config.chatProvider === 'openai'
    ? guarded(new OpenAIReasoningAdapter({ apiKey: config.openai.apiKey, model: config.openai.chatModel, timeoutMs: config.openai.timeoutMs, outputTokens: Math.min(config.openai.outputTokens, 1024) }), 'openai')
    : { async reply(messages) { const prompt = messages.map(message => `${message.role.toUpperCase()}: ${message.content}`).join('\n\n'); const text = await gemini.generate([{ text: prompt }]); return { text, provenance: { provider: 'gemini', model: gemini.selectedModel } }; } };
  const speech = budgetGuard({ selectedModel: config.elevenLabs.modelId, async synthesize(text, voiceId = config.elevenLabs.defaultVoiceId, options = {}) {
    if (!text.trim() || text.length > 5000) throw new Error('Speech text is empty or exceeds the safety limit.');
    const allowed = ['CUvmi6RSy4BQr6vnMyEw', 'PStJ2DzQnh8zxG5PDf1s', '19STyYD15bswVz51nqLf', 'SAz9YHcvj6GT2YYXdXww', 'eVbXsk380msCd98VvvmQ'];
    if (!allowed.includes(voiceId)) throw new Error('Voice is not in the Ari approved voice registry.');
    if (!config.availableVoiceIds.includes(voiceId)) throw new Error('Voice is not enabled by the Ari backend.');
    const speed = Math.max(0.7, Math.min(1.2, Number(options.speed) || 1));
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, { method: 'POST', headers: { 'xi-api-key': config.elevenLabs.apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify({ text, model_id: config.elevenLabs.modelId, voice_settings: { stability: 0.55, similarity_boost: 0.75, speed } }) });
    if (!response.ok) { const error = new Error(`ElevenLabs request failed (${response.status}).`); error.status = response.status; throw error; }
    return new Uint8Array(await response.arrayBuffer());
  } }, { provider: 'elevenlabs', config, ledger: usageLedger, hardBudgetUsdMicros: config.usageLedger?.maxUsdMicros, rates: { ttsMicrosPerThousandChars: config.elevenLabsCostMicrosPerThousandChars } });
  return {
    storage,
    usageLedger,
    transcription,
    analyzer,
    chat,
    async listAriVoices() { return listAriVoices(config.availableVoiceIds); },
    synthesize: speech.synthesize,
    async previewVoice(voiceId, speed = 1, usageContext) {
      if (!config.availableVoiceIds.includes(voiceId)) throw new Error('Voice is not enabled by the Ari backend.');
      const normalizedSpeed = Math.max(0.7, Math.min(1.2, Number(speed) || 1));
      const cacheKey = `voice-previews/${voiceId}-${normalizedSpeed.toFixed(1)}-ari-v1.mp3`;
      try {
        const existing = await this.storage.head(cacheKey);
        const checksum = existing.Metadata?.sha256;
        if (checksum) {
          await this.storage.verify(cacheKey, checksum);
          return { url: await this.storage.signedReadUrl(cacheKey, 180), checksum, expiresInSeconds: 180, cached: true };
        }
      } catch { /* missing or invalid cache entries are regenerated below */ }
      const audio = await speech.synthesize('Hello, I am Ari. I’m here to help you prepare, reflect, and follow through.', voiceId, { speed: normalizedSpeed, usageContext });
      const stored = await this.storage.put(cacheKey, audio, { kind: 'voice-preview', voiceId, speed: String(normalizedSpeed) });
      await this.storage.verify(cacheKey, stored.checksum);
      return { url: await this.storage.signedReadUrl(cacheKey, 180), checksum: stored.checksum, expiresInSeconds: 180, cached: false };
    },
  };
}
