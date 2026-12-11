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
  reason?: OnDeviceSpeechReason | null;
  detail?: string;
  supportedLocales?: string[];
  installedLocales?: string[];
  assetStatus?: 'unsupported' | 'downloading' | 'supported' | 'installed' | 'unknown';
  preferredLocale?: string;
};

export type OnDeviceLanguageModelAvailability = {
  available: boolean;
  reason?: OnDeviceLanguageModelReason | null;
  detail?: string;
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
  provenance: {
    engine: 'SystemLanguageModel';
    onDevice: true;
    chunkCount: number;
  };
};

export type OnDeviceCoachingItem = {
  action: string;
  rationale: string;
  evidenceQuote: string | null;
};

export type OnDeviceSessionAnalysis = {
  summary: string;
  outcome: string;
  keyPoints: string[];
  objections: string[];
  nextSteps: string[];
  coaching: OnDeviceCoachingItem[];
  chunkCount: number;
  contextSize?: number;
};

export type AriOnDeviceNativeModule = {
  isAvailable(): Promise<OnDeviceAvailability>;
  transcribeFile(uri: string, locale?: string | null): Promise<OnDeviceTranscription>;
  summarize(transcript: string): Promise<OnDeviceSummary>;
  analyzeSession(transcript: string): Promise<OnDeviceSessionAnalysis>;
};
