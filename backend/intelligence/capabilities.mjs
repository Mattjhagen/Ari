const catalog = [
  { id: 'openai', adapter: true, features: { reasoning: true, structuredReasoning: true, streaming: false, transcription: false, speech: false, embeddings: false }, modelConfig: ['OPENAI_ANALYSIS_MODEL', 'OPENAI_CHAT_MODEL'] },
  { id: 'gemini', adapter: true, features: { reasoning: true, structuredReasoning: true, streaming: false, transcription: true, speech: false, embeddings: false }, modelConfig: ['GEMINI_MODEL'] },
  { id: 'groq', adapter: true, features: { reasoning: true, structuredReasoning: true, streaming: false, transcription: true, speech: false, embeddings: false }, modelConfig: ['GROQ_REASONING_MODEL', 'GROQ_TRANSCRIPTION_MODEL'] },
  { id: 'together', adapter: false, features: { reasoning: false, structuredReasoning: false, streaming: false, transcription: false, speech: false, embeddings: false }, modelConfig: ['TOGETHER_REASONING_MODEL', 'TOGETHER_TRANSCRIPTION_MODEL'] },
  { id: 'fireworks', adapter: false, features: { reasoning: false, structuredReasoning: false, streaming: false, transcription: false, speech: false, embeddings: false }, modelConfig: ['FIREWORKS_REASONING_MODEL', 'FIREWORKS_TRANSCRIPTION_MODEL'] },
  { id: 'deepgram', adapter: false, features: { reasoning: false, structuredReasoning: false, streaming: false, transcription: false, speech: false, embeddings: false }, modelConfig: ['DEEPGRAM_TRANSCRIPTION_MODEL'] },
  { id: 'elevenlabs', adapter: true, features: { reasoning: false, structuredReasoning: false, streaming: false, transcription: false, speech: true, embeddings: false }, modelConfig: ['ELEVENLABS_MODEL_ID'] },
];

const providerConfig = (config, id) => ({
  openai: { credential: config.openai?.apiKey, models: [config.openai?.analysisModel, config.openai?.chatModel], selected: [config.analysisProvider, config.chatProvider].includes('openai') },
  gemini: { credential: config.gemini?.apiKey, models: [config.gemini?.model], selected: [config.analysisProvider, config.chatProvider, config.transcriptionProvider].includes('gemini') },
  groq: { credential: config.groq?.apiKey, models: [config.analysisProvider === 'groq' || config.chatProvider === 'groq' ? config.groq?.reasoningModel : '', config.transcriptionProvider === 'groq' ? config.groq?.model : ''], selected: [config.analysisProvider, config.chatProvider, config.transcriptionProvider].includes('groq') },
  together: { credential: config.together?.apiKey, models: [config.together?.reasoningModel, config.together?.transcriptionModel], selected: [config.analysisProvider, config.chatProvider, config.transcriptionProvider].includes('together') },
  fireworks: { credential: config.fireworks?.apiKey, models: [config.fireworks?.reasoningModel, config.fireworks?.transcriptionModel], selected: [config.analysisProvider, config.chatProvider, config.transcriptionProvider].includes('fireworks') },
  deepgram: { credential: config.deepgram?.apiKey, models: [config.deepgram?.transcriptionModel], selected: config.transcriptionProvider === 'deepgram' },
  elevenlabs: { credential: config.elevenLabs?.apiKey, models: [config.elevenLabs?.modelId], selected: config.ttsProvider === 'elevenlabs' },
}[id] ?? { credential: '', models: [], selected: false });

/** Reports declared adapter capability separately from configuration, authorization and live health. */
export function providerCapabilityReport(config) {
  return {
    cloudRequestsEnabled: config.cloudProviderCallsEnabled === true,
    providers: catalog.map(item => {
      const settings = providerConfig(config, item.id);
      const configured = Boolean(settings.credential && settings.models.some(Boolean));
      const authorized = config.cloudProviderCallsEnabled === true && config.authorizedCloudProviders?.has(item.id) === true;
      const requestAuthorized = authorized && configured && settings.selected && item.adapter;
      let status = 'not-selected';
      if (!item.adapter) status = 'adapter-unavailable';
      else if (!configured) status = 'configuration-incomplete';
      else if (!settings.selected) status = 'configured-not-selected';
      else if (!requestAuthorized) status = 'configured-not-authorized';
      else status = 'authorized-not-health-checked';
      return {
        id: item.id,
        adapterImplemented: item.adapter,
        configured,
        selected: settings.selected,
        requestAuthorized,
        status,
        health: 'not-checked',
        capabilities: item.features,
        modelIdentifiersConfigured: settings.models.filter(Boolean).length,
        modelConfigurationNames: item.modelConfig,
      };
    }),
  };
}

export function assertCloudProviderAuthorized(config, provider) {
  const row = providerCapabilityReport(config).providers.find(item => item.id === provider);
  if (!row?.adapterImplemented || !row.configured || !row.selected || !row.requestAuthorized) {
    throw Object.assign(new Error(`Cloud provider requests are disabled or unauthorized for ${provider}.`), { code: 'provider_not_authorized', provider, status: 403 });
  }
}
