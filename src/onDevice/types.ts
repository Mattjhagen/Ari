export type OnDeviceSpeechReason =
  | 'os_too_old'
  | 'speech_transcriber_unavailable'
  | 'locale_unsupported'
  | 'asset_not_installed'
  | 'asset_downloading'
  | 'platform_unsupported'
  | 'native_module_missing'
  | 'unavailable';

export type OnDeviceLanguageModelReason =
  | 'os_too_old'
  | 'device_not_eligible'
  | 'apple_intelligence_off'
  | 'model_not_ready'
  | 'platform_unsupported'
  | 'native_module_missing'
  | 'unavailable';

export type OnDeviceSpeechAvailability = {
  available: boolean;
  reason?: OnDeviceSpeechReason;
  detail: string;
  supportedLocales?: string[];
  installedLocales?: string[];
  assetStatus?: 'unsupported' | 'downloading' | 'supported' | 'installed' | 'unknown';
  preferredLocale?: string;
};

export type OnDeviceLanguageModelAvailability = {
  available: boolean;
  reason?: OnDeviceLanguageModelReason;
  detail: string;
  contextSize?: number;
};

export type OnDeviceAvailability = {
  platform: 'ios' | 'android' | 'web' | 'unknown';
  osVersion?: string;
  speech: OnDeviceSpeechAvailability;
  languageModel: OnDeviceLanguageModelAvailability;
};

export type OnDeviceTranscriptSegment = {
  startMs: number;
  endMs: number;
  text: string;
};

export type OnDeviceTranscription = {
  text: string;
  segments: OnDeviceTranscriptSegment[];
  locale: string;
  durationMs: number;
  provenance: {
    engine: 'SpeechTranscriber';
    onDevice: true;
    locale: string;
  };
};

export type OnDeviceSummary = {
  summary: string;
  keyPoints: string[];
  objections: string[];
  nextSteps: string[];
  chunkCount: number;
  contextSize?: number;
  provenance: {
    engine: 'SystemLanguageModel';
    onDevice: true;
    chunkCount: number;
    contextSize?: number;
  };
};

export const CONVERSATION_OUTCOMES = [
  'successful_sale',
  'interested_prospect',
  'follow_up_requested',
  'declined_offer',
  'no_answer',
  'inconclusive',
  'unknown',
] as const;

export type ConversationOutcome = (typeof CONVERSATION_OUTCOMES)[number];

export type OnDeviceCoachingItem = {
  action: string;
  rationale: string;
  evidenceQuote: string | null;
};

export type OnDeviceSessionAnalysis = {
  summary: string;
  outcome: ConversationOutcome;
  keyPoints: string[];
  objections: string[];
  nextSteps: string[];
  coaching: OnDeviceCoachingItem[];
  chunkCount: number;
  contextSize?: number;
  droppedUngroundedQuotes: number;
  provenance: {
    engine: 'SystemLanguageModel';
    onDevice: true;
    chunkCount: number;
    contextSize?: number;
    droppedUngroundedQuotes: number;
  };
};

export type AriOnDeviceNativeModule = {
  isAvailable(): Promise<OnDeviceAvailability>;
  transcribeFile(uri: string, locale?: string | null): Promise<OnDeviceTranscription>;
  summarize(transcript: string): Promise<OnDeviceSummary>;
  analyzeSession(transcript: string): Promise<Record<string, unknown>>;
};

export const SYNTHETIC_SALES_TRANSCRIPT =
  'This is a synthetic Ari test recording. The customer asked about price. They said they need to think about it. Next step is to send the proposal on Friday.';

export const SYNTHETIC_MULTI_TURN_SALES_TRANSCRIPT = `
Representative: Thanks for meeting. This is a synthetic Ari role-play, not a real customer.
Customer: We are comparing our current provider first. Price is the main issue.
Representative: What matters most besides price?
Customer: Reliability. Video calls keep freezing during clinic hours.
Representative: If we stabilize those calls, would Friday work for a follow-up?
Customer: I need to think about it. Send the proposal on Friday and I will review it with my manager.
Representative: I will send the proposal on Friday.
`.trim();
