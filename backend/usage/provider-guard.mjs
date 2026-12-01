import { assertCloudProviderAuthorized } from '../intelligence/capabilities.mjs';

const MICROS_PER_MILLION = 1_000_000;
const ceilDiv = (a, b) => Math.ceil(a / b);

// Groq's public rates checked 2026-11-30: GPT-OSS 20B $0.075/$0.30 per 1M
// input/output tokens; Whisper Turbo $0.04/audio hour. The 25% margin and
// one-minute minimum transcription reservation are deliberately conservative.
export const GROQ_RATES_2026_11_30 = Object.freeze({ reasoningInputMicrosPerMillion: 75_000, reasoningOutputMicrosPerMillion: 300_000, transcriptionMicrosPerHour: 40_000, safetyMarginPercent: 25 });

function contextFor(method, args) {
  let options;
  if (method === 'transcribe') options = args[3];
  else if (method === 'analyze' || method === 'generate') options = args[2];
  else if (method === 'synthesize') options = args[2];
  else options = args[1];
  return options?.usageContext;
}
function stripContext(method, args) {
  const clean = [...args];
  const index = method === 'transcribe' ? 3 : method === 'analyze' || method === 'generate' || method === 'synthesize' ? 2 : 1;
  if (clean[index]?.usageContext) { clean[index] = { ...clean[index] }; delete clean[index].usageContext; }
  return clean;
}
function inputBytes(method, args) {
  if (method === 'transcribe') return { audioMs: args[2] };
  if (method === 'synthesize') return { chars: typeof args[0] === 'string' ? args[0].length : 0 };
  // The structured analyzer adds an invariant instruction/schema prompt that
  // is not present in the call arguments. Reserve space for that fixed prompt
  // as well as the serialized transcript; do not budget only the transcript.
  if (method === 'analyze') return { textBytes: Buffer.byteLength(JSON.stringify(args.slice(0, 2))) + 2048 };
  if (method === 'reply') return { textBytes: Buffer.byteLength(JSON.stringify(args[0])) };
  if (method === 'generate') return { textBytes: Buffer.byteLength(JSON.stringify(args[0])) };
  return { textBytes: 0 };
}
function estimate(method, args, rates) {
  const bounds = inputBytes(method, args);
  let micros;
  if (method === 'transcribe') {
    if (!Number.isFinite(bounds.audioMs) || bounds.audioMs <= 0) throw new Error('Audio duration is required for a provider cost reservation.');
    const billedMs = Math.max(60_000, Math.ceil(bounds.audioMs / 60_000) * 60_000);
    micros = ceilDiv(billedMs * rates.transcriptionMicrosPerHour, 3_600_000);
  } else if (method === 'synthesize') {
    if (!Number.isSafeInteger(rates.ttsMicrosPerThousandChars) || rates.ttsMicrosPerThousandChars < 0) throw new Error('No maintained voice-provider price is configured; request refused.');
    if (bounds.chars < 1 || bounds.chars > 5000) throw new Error('Speech character count is outside its cost reservation bound.');
    micros = ceilDiv(bounds.chars * rates.ttsMicrosPerThousandChars, 1000);
  } else {
    const maxInputTokens = Math.max(1, bounds.textBytes); // conservative: no multi-byte token assumption
    const outputLimit = rates.reasoningOutputLimit ?? 8192;
    if (outputLimit < 1 || outputLimit > 8192) throw new Error('Reasoning output limit is invalid for budget reservation.');
    micros = ceilDiv(maxInputTokens * rates.reasoningInputMicrosPerMillion, MICROS_PER_MILLION)
      + ceilDiv(outputLimit * rates.reasoningOutputMicrosPerMillion, MICROS_PER_MILLION);
  }
  return ceilDiv(micros * (100 + rates.safetyMarginPercent), 100);
}
function calculateCost(method, usage, rates, args) {
  if (method === 'synthesize') return ceilDiv(inputBytes(method, args).chars * rates.ttsMicrosPerThousandChars, 1000);
  if (!usage) return null;
  if (method === 'transcribe') {
    const seconds = usage.audioDurationSeconds;
    return Number.isFinite(seconds) && seconds >= 0 ? ceilDiv(Math.ceil(seconds * 1000) * rates.transcriptionMicrosPerHour, 3_600_000) : null;
  }
  const input = usage.inputTokens; const output = usage.outputTokens;
  if (!Number.isSafeInteger(input) || !Number.isSafeInteger(output) || input < 0 || output < 0) return null;
  return ceilDiv(input * rates.reasoningInputMicrosPerMillion, MICROS_PER_MILLION) + ceilDiv(output * rates.reasoningOutputMicrosPerMillion, MICROS_PER_MILLION);
}

/** Provider call facade: cloud calls cannot proceed without a durable reservation context. */
export function budgetGuard(adapter, { provider = 'groq', config, ledger, hardBudgetUsdMicros, rates = GROQ_RATES_2026_11_30 } = {}) {
  // Adapter instances keep per-call metering fields (`lastUsage`). Serialize
  // calls through a shared instance so concurrent jobs cannot reconcile one
  // request using another request's provider usage. Cross-instance/process
  // budget and quota safety remains enforced transactionally by the ledger.
  let executionQueue = Promise.resolve();
  return new Proxy(adapter, { get(target, property) {
    const original = Reflect.get(target, property, target);
    if (typeof original !== 'function') return original;
    return (...args) => {
      assertCloudProviderAuthorized(config, provider);
      const execute = async () => {
      if (!ledger || !Number.isSafeInteger(hardBudgetUsdMicros)) throw Object.assign(new Error('Cloud provider usage ledger is unavailable; request refused.'), { code: 'usage_ledger_unavailable', status: 503 });
      const context = contextFor(String(property), args);
      if (!context || typeof context.requestId !== 'string' || typeof context.accountId !== 'string') throw Object.assign(new Error('A server-generated usage reservation context is required.'), { code: 'usage_context_required', status: 503 });
      const model = target.selectedModel ?? context.model ?? 'unknown';
      if (provider === 'groq' && !['openai/gpt-oss-20b', 'whisper-large-v3-turbo'].includes(model)) throw Object.assign(new Error('No maintained price and free-tier reservation schedule exists for this Groq model.'), { code: 'usage_price_unconfigured', status: 503 });
      if (!rates || (provider !== 'groq' && provider !== 'elevenlabs')) throw Object.assign(new Error('No maintained provider price schedule is configured; request refused.'), { code: 'usage_price_unconfigured', status: 503 });
      const method = String(property);
      const reservationArgs = [...args];
      if (method === 'transcribe') {
        const suppliedDurationMs = reservationArgs[2];
        const configuredMaximumMs = config.maxRecordingDurationMs;
        if (!Number.isFinite(suppliedDurationMs) || suppliedDurationMs <= 0 || (Number.isFinite(configuredMaximumMs) && suppliedDurationMs > configuredMaximumMs)) throw Object.assign(new Error('Audio duration is outside the server processing bound.'), { code: 'audio_duration_out_of_bounds', status: 413 });
        // Client metadata is not proof of the media duration. Reserve cost and
        // Groq audio quota using the server's maximum accepted recording size.
        // This is intentionally conservative until the backend validates the
        // media container duration itself.
        if (Number.isFinite(configuredMaximumMs)) reservationArgs[2] = configuredMaximumMs;
      }
      const maxCostUsdMicros = estimate(method, reservationArgs, { ...rates, reasoningOutputLimit: target.outputTokens });
      if (maxCostUsdMicros > hardBudgetUsdMicros) throw Object.assign(new Error('Provider request maximum exceeds the configured hard budget.'), { code: 'usage_budget_exhausted', status: 429 });
      const requestTokens = method === 'transcribe' ? 0 : Math.max(0, Math.ceil(inputBytes(method, args).textBytes) + (target.outputTokens ?? 0));
      const audioSeconds = method === 'transcribe' ? Math.ceil(inputBytes(method, reservationArgs).audioMs / 1000) : 0;
      const reservation = await ledger.reserve({ requestId: context.requestId, accountId: context.accountId, organizationId: context.organizationId ?? null, provider, model, maxCostUsdMicros, rateUnits: { tokens: requestTokens, audio_seconds: audioSeconds } });
      if (reservation.duplicate || reservation.mustNotSend) throw Object.assign(new Error('This provider operation already has a reservation; duplicate execution is refused.'), { code: 'usage_duplicate_refused', status: 409 });
      try {
        const result = await Reflect.apply(original, target, stripContext(String(property), args));
        const usage = result?.usage ?? result?.provenance?.usage ?? target.lastUsage ?? null;
        const actual = calculateCost(String(property), usage, rates, args);
        await ledger.settle(context.requestId, { actualCostUsdMicros: actual, outcome: actual === null ? 'ambiguous' : 'success' });
        if (result && typeof result === 'object') {
          const provenance = result.provenance ? { ...result.provenance } : undefined;
          if (provenance) provenance.usage = { ...(provenance.usage ?? {}), estimatedCostMicros: actual, costStatus: actual === null ? 'unpriced' : 'estimated', reservationId: context.requestId };
          if (result.usage) result.usage = { ...result.usage, estimatedCostMicros: actual, costStatus: actual === null ? 'unpriced' : 'estimated', reservationId: context.requestId };
          if (provenance) result.provenance = provenance;
        }
        return result;
      } catch (error) {
        const definitivelyRejected = Number.isInteger(error?.status) && [400, 401, 403, 404, 413, 422, 429].includes(error.status);
        await ledger.settle(context.requestId, { actualCostUsdMicros: definitivelyRejected ? 0 : null, outcome: error?.status === 429 ? 'success' : definitivelyRejected ? 'failed' : 'ambiguous' }).catch(() => {});
        if (!definitivelyRejected) error.code = 'PROVIDER_BILLING_AMBIGUOUS';
        throw error;
      }
      };
      const result = executionQueue.then(execute, execute);
      executionQueue = result.then(() => undefined, () => undefined);
      return result;
    };
  } });
}

