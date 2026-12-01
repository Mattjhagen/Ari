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

type LocationSample = { latitude: number; longitude: number; accuracy: number | null; timestamp: number };
export type LocationBoundary = { anchor: LocationSample; candidate?: LocationSample };

function metersBetween(first: LocationSample, second: LocationSample) {
  const radians = Math.PI / 180;
  const latitude = (second.latitude - first.latitude) * radians;
  const longitude = (second.longitude - first.longitude) * radians;
  const chord = Math.sin(latitude / 2) ** 2 + Math.cos(first.latitude * radians) * Math.cos(second.latitude * radians) * Math.sin(longitude / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, chord)));
}

export function observeLocationBoundary(previous: LocationBoundary | undefined, sample: LocationSample) {
  const accuracy = sample.accuracy;
  if (accuracy === null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 35 || sample.timestamp <= (previous?.anchor.timestamp ?? 0)) {
    return { boundary: previous && { anchor: previous.anchor }, movedAndDwelled: false };
  }
  const anchor = previous?.anchor ?? sample;
  if (metersBetween(anchor, sample) < 45 + accuracy + (anchor.accuracy ?? 0)) {
    return { boundary: { anchor }, movedAndDwelled: false };
  }
  const previousCandidate = previous?.candidate;
  const candidate = previousCandidate && sample.timestamp >= previousCandidate.timestamp && metersBetween(previousCandidate, sample) <= 30 ? previousCandidate : sample;
  return { boundary: { anchor, candidate }, movedAndDwelled: sample.timestamp - candidate.timestamp >= 15_000 };
}
