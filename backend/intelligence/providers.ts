/** Backend-only provider contracts. Never import this module from the mobile application. */
export type TranscriptSegment = { startMs: number; endMs: number; text: string; speaker: 'Representative' | 'Customer' | 'Unknown' };
export type Transcript = { text: string; language: string; languageProbability?: number; processingMs?: number; provider: string; model: string; speakerSeparation: 'provider-estimated' | 'unavailable'; segments: TranscriptSegment[] };
export type ConversationOutcome = 'successful_sale' | 'interested_prospect' | 'follow_up_requested' | 'declined_offer' | 'no_answer' | 'inconclusive' | 'unknown';
export type TrainingRelevance = 'strong_example' | 'improvement_opportunity' | 'mixed_performance' | 'low_training_value' | 'insufficient_evidence';
export type TrainingMoment = { startMs: number; endMs: number; quote: string; insight: string; kind: 'positive' | 'improvement'; category: string; suggestedAlternative: string | null; confidence: number };
export type Analysis = { title: string; summary: string; outcome: ConversationOutcome; trainingRelevance: TrainingRelevance; categories: string[]; strengths: Array<{ claim: string; evidenceQuote: string }>; weaknesses: Array<{ claim: string; evidenceQuote: string }>; objections: Array<{ text: string; response: string | null; evidenceQuote: string | null }>; leads: Array<{ detail: string; evidenceQuote: string }>; callbacks: Array<{ detail: string; evidenceQuote: string }>; coaching: Array<{ action: string; rationale: string; evidenceQuote: string | null }>; evidence: TrainingMoment[] };
export type Transcriber = { transcribe(bytes: Uint8Array, mimeType: string, durationMs: number): Promise<Transcript> };
export type ConversationAnalyzer = { analyze(transcript: Transcript, durationMs: number): Promise<Analysis> };
export type SpeechSynthesizer = { synthesize(text: string, voiceId: string, options: { speed: number }): Promise<Uint8Array> };
export type ResearchArticle = { publisher: string; canonicalUrl: string; title: string; publishedAt: string; summary?: string };
export type ResearchProvider = { search(topics: readonly string[], options: { locale?: string; since?: string; limit: number }): Promise<ResearchArticle[]> };
export type IntelligenceCapabilities = {
  reasoning: boolean;
  structuredReasoning: boolean;
  streaming: boolean;
  transcription: boolean;
  speech: boolean;
  embeddings: boolean;
};
export type ProviderReadiness = {
  id: string;
  adapterImplemented: boolean;
  configured: boolean;
  selected: boolean;
  requestAuthorized: boolean;
  status: 'adapter-unavailable' | 'configuration-incomplete' | 'configured-not-selected' | 'configured-not-authorized' | 'authorized-not-health-checked' | 'not-selected';
  health: 'not-checked';
  capabilities: IntelligenceCapabilities;
};

type Env = Record<string, string | undefined>;
export function configuredProviders(env: Env) {
  const intelligence = env.INTELLIGENCE_PROVIDER ?? 'gemini';
  const transcription = env.TRANSCRIPTION_PROVIDER ?? 'gemini';
  const analysis = env.ANALYSIS_PROVIDER ?? intelligence;
  const tts = env.TTS_PROVIDER ?? 'elevenlabs';
  if (!['gemini', 'groq'].includes(transcription) || !['gemini', 'openai', 'groq'].includes(analysis) || !['elevenlabs', 'mock'].includes(tts)) throw new Error('Unsupported provider selection. Runtime AI inference must use an enabled cloud adapter.');
  return { transcription, analysis, tts } as const;
}

export function requireSecret(env: Env, name: string) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`Missing backend secret ${name}.`);
  return value;
}
