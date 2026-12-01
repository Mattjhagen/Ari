const MIN_SPEECH_LEVEL_DB = -42;
const SILENCE_SUGGESTION_MS = 12_000;
const MAX_SAMPLE_GAP_MS = 1_500;

export type InteractionBoundary = {
  heardVoice: boolean;
  lastSampleMs: number;
  quietSinceMs?: number;
};

export function observeInteractionBoundary(previous: InteractionBoundary | undefined, timeMs: number, decibels: number) {
  const hasVoice = decibels >= MIN_SPEECH_LEVEL_DB;
  const continuous = previous && timeMs >= previous.lastSampleMs && timeMs - previous.lastSampleMs <= MAX_SAMPLE_GAP_MS;
  const quietSinceMs = hasVoice ? undefined : continuous ? previous.quietSinceMs ?? timeMs : timeMs;
  const heardVoice = hasVoice || Boolean(previous?.heardVoice);
  return {
    boundary: { heardVoice, lastSampleMs: timeMs, quietSinceMs },
    suggestEnd: heardVoice && quietSinceMs !== undefined && timeMs - quietSinceMs >= SILENCE_SUGGESTION_MS,
  };
}
