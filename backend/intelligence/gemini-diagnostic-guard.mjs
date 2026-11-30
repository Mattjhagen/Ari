export const GEMINI_DIAGNOSTIC_LIMITS = Object.freeze({
  maxGenerationRequests: 2,
  maxCountedInputTokens: 800,
  uncountedInputMarginTokens: 64,
  maxOutputTokens: 384,
  maxAudioSeconds: 25,
  maxAudioBytes: 1_000_000,
  timeoutMs: 20_000,
  inputUsdPerMillionWorstCase: 0.75,
  outputUsdPerMillion: 3.75,
  safetyMultiplier: 10,
  runEnvelopeUsd: 0.05,
  authorizedMaxUsd: 0.10,
});

export function geminiDiagnosticCostEnvelope(inputTokenCounts, limits = GEMINI_DIAGNOSTIC_LIMITS) {
  if (!Array.isArray(inputTokenCounts) || inputTokenCounts.length !== limits.maxGenerationRequests) throw new Error('Diagnostic must reserve exactly two generation requests.');
  let baseUsd = 0;
  for (const count of inputTokenCounts) {
    if (!Number.isSafeInteger(count) || count < 0 || count > limits.maxCountedInputTokens) throw new Error('Gemini input exceeded the diagnostic token ceiling.');
    const input = count + limits.uncountedInputMarginTokens;
    baseUsd += (input * limits.inputUsdPerMillionWorstCase + limits.maxOutputTokens * limits.outputUsdPerMillion) / 1_000_000;
  }
  baseUsd = Math.round(baseUsd * 1e12) / 1e12;
  const maximumUsd = Math.round(baseUsd * limits.safetyMultiplier * 1e12) / 1e12;
  if (maximumUsd > limits.runEnvelopeUsd || limits.runEnvelopeUsd > limits.authorizedMaxUsd) throw new Error('Gemini diagnostic cost envelope exceeds the approved ceiling.');
  return { baseUsd, safetyMultiplier: limits.safetyMultiplier, maximumUsd, reservedEnvelopeUsd: limits.runEnvelopeUsd };
}

export function classifyGeminiFailure({ status, name, message } = {}) {
  const detail = String(message ?? '').toLowerCase();
  if (name === 'TimeoutError' || name === 'AbortError') return 'timeout';
  if (status === 401) return 'authentication_failed';
  if (status === 403 && /quota|billing|credit|rate.?limit/i.test(detail)) return 'quota_or_rate_limit';
  if (status === 403) return 'authorization_failed';
  if (status === 404) return /no longer available|model .*not found|model .*unavailable/i.test(detail) ? 'model_unavailable' : 'endpoint_or_model_not_found';
  if (status === 429) return /quota|billing|credit/i.test(detail) ? 'quota_exhausted' : 'rate_limited';
  if (status >= 500) return 'provider_unavailable';
  if (status) return 'request_rejected';
  return 'network_error';
}

export function validateDiagnosticTranscript(value, durationMs) {
  if (!value || typeof value.text !== 'string' || !value.text.trim() || !Array.isArray(value.segments) || value.segments.length === 0) throw new Error('Transcript JSON is missing text or timestamped segments.');
  let previousStart = -1;
  for (const segment of value.segments) {
    if (!Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs) || segment.startMs < previousStart || segment.startMs < 0 || segment.endMs <= segment.startMs || segment.endMs > durationMs + 1_000 || typeof segment.text !== 'string' || !segment.text.trim()) throw new Error('Transcript timestamps or segment text are invalid.');
    if (!value.text.toLocaleLowerCase().includes(segment.text.toLocaleLowerCase())) throw new Error('Transcript segment text is not present in the full transcript.');
    if (!['Representative', 'Customer', 'Unknown'].includes(segment.speaker)) throw new Error('Transcript speaker value is invalid.');
    previousStart = segment.startMs;
  }
  return value;
}

export function validateDiagnosticCoaching(value, transcript, durationMs) {
  const outcomes = ['successful_sale', 'interested_prospect', 'follow_up_requested', 'declined_offer', 'no_answer', 'inconclusive', 'unknown'];
  const relevance = ['strong_example', 'improvement_opportunity', 'mixed_performance', 'low_training_value', 'insufficient_evidence'];
  if (!value || typeof value.title !== 'string' || !value.title.trim() || typeof value.summary !== 'string' || !value.summary.trim() || !outcomes.includes(value.outcome) || !relevance.includes(value.trainingRelevance) || !Array.isArray(value.evidence) || !Array.isArray(value.coaching)) throw new Error('Structured coaching JSON is incomplete or has invalid classifications.');
  const fullText = transcript.text.toLocaleLowerCase();
  for (const item of value.evidence) {
    if (typeof item.quote !== 'string' || !item.quote.trim() || !fullText.includes(item.quote.toLocaleLowerCase()) || !Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.startMs < 0 || item.endMs <= item.startMs || item.endMs > durationMs + 1_000) throw new Error('Coaching evidence quote or timestamp is invalid.');
    const segment = transcript.segments.find(candidate => candidate.text.toLocaleLowerCase().includes(item.quote.toLocaleLowerCase()));
    if (!segment || item.startMs > segment.endMs + 500 || item.endMs < segment.startMs - 500) throw new Error('Coaching evidence timestamp does not overlap the transcript segment containing its quote.');
  }
  for (const item of value.coaching) {
    if (!item || typeof item.action !== 'string' || !item.action.trim() || typeof item.rationale !== 'string' || !item.rationale.trim()) throw new Error('Coaching recommendation is incomplete.');
    if (item.evidenceQuote !== null && (typeof item.evidenceQuote !== 'string' || !fullText.includes(item.evidenceQuote.toLocaleLowerCase()))) throw new Error('Coaching recommendation cites text absent from the transcript.');
  }
  return value;
}
