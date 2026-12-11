import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type {
  AriOnDeviceNativeModule,
  ConversationOutcome,
  OnDeviceAvailability,
  OnDeviceCoachingItem,
  OnDeviceLanguageModelAvailability,
  OnDeviceSessionAnalysis,
  OnDeviceSpeechAvailability,
  OnDeviceSummary,
  OnDeviceTranscriptSegment,
  OnDeviceTranscription,
} from './types';
import { CONVERSATION_OUTCOMES } from './types';
import { groundCoachingItems } from './grounding';

const native = requireOptionalNativeModule<AriOnDeviceNativeModule>('AriOnDevice');

function platformUnavailable(detail: string): OnDeviceAvailability {
  const speech: OnDeviceSpeechAvailability = {
    available: false,
    reason: Platform.OS === 'ios' ? 'native_module_missing' : 'platform_unsupported',
    detail,
  };
  const languageModel: OnDeviceLanguageModelAvailability = {
    available: false,
    reason: Platform.OS === 'ios' ? 'native_module_missing' : 'platform_unsupported',
    detail,
  };
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' || Platform.OS === 'web' ? Platform.OS : 'unknown';
  return { platform, speech, languageModel };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function asStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  return items;
}

function nativeErrorMessage(cause: unknown): string {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  return 'The on-device module could not complete this request.';
}

export function getNativeModule(): AriOnDeviceNativeModule | null {
  return native;
}

export async function isAvailable(): Promise<OnDeviceAvailability> {
  if (Platform.OS !== 'ios') {
    return platformUnavailable('On-device SpeechTranscriber and SystemLanguageModel are iOS 26+ APIs.');
  }
  if (!native) {
    return platformUnavailable('The Ari on-device native module is not linked in this build.');
  }
  const report = asRecord(await native.isAvailable());
  if (!report) {
    return platformUnavailable('The on-device module returned an unreadable availability report.');
  }
  const speechRecord = asRecord(report.speech);
  const modelRecord = asRecord(report.languageModel);
  const speechAvailable = asBoolean(speechRecord?.available) === true;
  const modelAvailable = asBoolean(modelRecord?.available) === true;
  const speech: OnDeviceSpeechAvailability = {
    available: speechAvailable,
    detail: asString(speechRecord?.detail) ?? (speechAvailable ? 'SpeechTranscriber is available.' : 'SpeechTranscriber is unavailable.'),
    supportedLocales: asStringArray(speechRecord?.supportedLocales),
    installedLocales: asStringArray(speechRecord?.installedLocales),
    assetStatus: asString(speechRecord?.assetStatus) as OnDeviceSpeechAvailability['assetStatus'],
    preferredLocale: asString(speechRecord?.preferredLocale),
  };
  if (!speechAvailable && asString(speechRecord?.reason)) {
    speech.reason = asString(speechRecord?.reason) as OnDeviceSpeechAvailability['reason'];
  }
  const languageModel: OnDeviceLanguageModelAvailability = {
    available: modelAvailable,
    detail: asString(modelRecord?.detail) ?? (modelAvailable ? 'SystemLanguageModel is available.' : 'SystemLanguageModel is unavailable.'),
    contextSize: asNumber(modelRecord?.contextSize),
  };
  if (!modelAvailable && asString(modelRecord?.reason)) {
    languageModel.reason = asString(modelRecord?.reason) as OnDeviceLanguageModelAvailability['reason'];
  }
  return {
    platform: 'ios',
    osVersion: asString(report.osVersion),
    speech,
    languageModel,
  };
}

function parseSegments(value: unknown, transcript: string, durationMs: number): OnDeviceTranscriptSegment[] {
  if (!Array.isArray(value)) throw new Error('On-device transcription did not return timestamped segments.');
  return value.map((item, index) => {
    const record = asRecord(item);
    const text = asString(record?.text);
    const startMs = asNumber(record?.startMs);
    const endMs = asNumber(record?.endMs);
    if (!text || startMs === undefined || endMs === undefined || startMs < 0 || endMs <= startMs || endMs > durationMs + 1000) {
      throw new Error(`On-device transcription segment ${index} is invalid.`);
    }
    if (!transcript.toLocaleLowerCase().includes(text.toLocaleLowerCase())) {
      throw new Error(`On-device transcription segment ${index} is not present in the transcript.`);
    }
    return { startMs, endMs, text };
  });
}

export async function transcribeFile(uri: string, locale?: string): Promise<OnDeviceTranscription> {
  const trimmed = uri.trim();
  if (!trimmed) throw new Error('A local audio file URI is required.');
  if (Platform.OS !== 'ios' || !native) {
    throw new Error(Platform.OS === 'ios'
      ? 'The Ari on-device native module is not linked in this build.'
      : 'On-device transcription is available only on iOS 26+.');
  }
  const result = asRecord(await native.transcribeFile(trimmed, locale ?? null));
  const text = asString(result?.text);
  const localeId = asString(result?.locale);
  const durationMs = asNumber(result?.durationMs);
  if (!text || !localeId || durationMs === undefined || durationMs <= 0) {
    throw new Error('On-device transcription returned an incomplete result.');
  }
  const segments = parseSegments(result?.segments, text, durationMs);
  return {
    text,
    segments,
    locale: localeId,
    durationMs,
    provenance: { engine: 'SpeechTranscriber', onDevice: true, locale: localeId },
  };
}

export async function summarize(transcript: string): Promise<OnDeviceSummary> {
  const trimmed = transcript.trim();
  if (!trimmed) throw new Error('A transcript is required to summarize.');
  if (Platform.OS !== 'ios' || !native) {
    throw new Error(Platform.OS === 'ios'
      ? 'The Ari on-device native module is not linked in this build.'
      : 'On-device summarization is available only on iOS 26+.');
  }
  const result = asRecord(await native.summarize(trimmed));
  const summary = asString(result?.summary);
  const keyPoints = asStringArray(result?.keyPoints) ?? [];
  const objections = asStringArray(result?.objections) ?? [];
  const nextSteps = asStringArray(result?.nextSteps) ?? [];
  const chunkCount = asNumber(result?.chunkCount);
  const contextSize = asNumber(result?.contextSize);
  if (!summary || chunkCount === undefined || chunkCount < 1 || !Number.isInteger(chunkCount)) {
    throw new Error('On-device summarization returned an incomplete result.');
  }
  return {
    summary,
    keyPoints,
    objections,
    nextSteps,
    chunkCount,
    contextSize,
    provenance: { engine: 'SystemLanguageModel', onDevice: true, chunkCount, contextSize },
  };
}

function parseOutcome(value: unknown): ConversationOutcome {
  return CONVERSATION_OUTCOMES.includes(value as ConversationOutcome) ? value as ConversationOutcome : 'unknown';
}

function parseCoachingItems(value: unknown): OnDeviceCoachingItem[] {
  if (!Array.isArray(value)) return [];
  const items: OnDeviceCoachingItem[] = [];
  for (const item of value) {
    const record = asRecord(item);
    const action = asString(record?.action);
    const rationale = asString(record?.rationale);
    if (!action || !rationale) continue;
    items.push({ action, rationale, evidenceQuote: asString(record?.evidenceQuote) ?? null });
  }
  return items;
}

export async function analyzeSession(transcript: string): Promise<OnDeviceSessionAnalysis> {
  const trimmed = transcript.trim();
  if (!trimmed) throw new Error('A transcript is required to analyze.');
  if (Platform.OS !== 'ios' || !native) {
    throw new Error(Platform.OS === 'ios'
      ? 'The Ari on-device native module is not linked in this build.'
      : 'On-device session analysis is available only on iOS 26+.');
  }
  if (!native.analyzeSession) {
    throw new Error('This build does not include on-device session analysis.');
  }
  const result = asRecord(await native.analyzeSession(trimmed));
  const summary = asString(result?.summary);
  const chunkCount = asNumber(result?.chunkCount);
  const contextSize = asNumber(result?.contextSize);
  if (!summary || chunkCount === undefined || chunkCount < 1 || !Number.isInteger(chunkCount)) {
    throw new Error('On-device session analysis returned an incomplete result.');
  }
  const grounded = groundCoachingItems(parseCoachingItems(result?.coaching), trimmed);
  return {
    summary,
    outcome: parseOutcome(result?.outcome),
    keyPoints: asStringArray(result?.keyPoints) ?? [],
    objections: asStringArray(result?.objections) ?? [],
    nextSteps: asStringArray(result?.nextSteps) ?? [],
    coaching: grounded.coaching,
    chunkCount,
    contextSize,
    droppedUngroundedQuotes: grounded.droppedUngroundedQuotes,
    provenance: {
      engine: 'SystemLanguageModel',
      onDevice: true,
      chunkCount,
      contextSize,
      droppedUngroundedQuotes: grounded.droppedUngroundedQuotes,
    },
  };
}

export function describeNativeFailure(cause: unknown): string {
  return nativeErrorMessage(cause);
}
