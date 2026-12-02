import { analysisInstruction, CONVERSATION_OUTCOMES, TRAINING_RELEVANCE, COACHING_CATEGORIES, validateAnalysis } from './analysis-schema.mjs';
const extractText = (body) => body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
const safeProviderMessage = value => String(value ?? '').replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').replace(/https?:\/\/\S+/g, '[provider endpoint]').replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]').replace(/[\r\n\t]+/g, ' ').slice(0, 220);
export { CONVERSATION_OUTCOMES, TRAINING_RELEVANCE, COACHING_CATEGORIES };
export class GeminiAdapter {
  constructor(apiKey, model, request = fetch, fallbackModels = [], sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), timeoutMs = 45_000, outputTokens = 1200) {
    this.apiKey = apiKey; this.model = model; this.request = request; this.sleep = sleep;
    this.models = [...new Set([model, ...fallbackModels].filter(Boolean))]; this.selectedModel = this.models[0] ?? null;
    this.timeoutMs = timeoutMs;
    this.outputTokens = outputTokens;
    this.lastRequestCount = 0;
    this.lastUsage = null;
  }
  async transcribe(bytes, mimeType, durationMs = Number.POSITIVE_INFINITY) {
    const base64 = Buffer.from(bytes).toString('base64');
    const raw = await this.generate([{ inline_data: { mime_type: mimeType, data: base64 } }, { text: 'Transcribe only words supported by the audio. Return JSON with text (string) and segments (array of {startMs:number,endMs:number,speaker:"Representative"|"Customer"|"Unknown",text:string}). Keep timestamps in audio-relative milliseconds. Do not infer missing speech.' }], true);
    let result;
    try { result = JSON.parse(raw); } catch { throw new Error('Gemini returned invalid transcription JSON.'); }
    if (typeof result.text !== 'string' || !result.text.trim() || !Array.isArray(result.segments)) throw new Error('Gemini returned an incomplete transcript.');
    for (const segment of result.segments) {
      if (!Number.isFinite(segment.startMs) || !Number.isFinite(segment.endMs) || segment.startMs < 0 || segment.endMs < segment.startMs || segment.endMs > durationMs + 1000 || typeof segment.text !== 'string' || !['Representative', 'Customer', 'Unknown'].includes(segment.speaker)) throw new Error('Gemini returned invalid transcript timing or speaker metadata.');
      if (!result.text.toLocaleLowerCase().includes(segment.text.toLocaleLowerCase())) throw new Error('Gemini transcript segments do not match transcript text.');
    }
    return { text: result.text.trim(), segments: result.segments, provider: 'gemini', model: this.selectedModel, usage: this.lastUsage, providerRequestCount: this.lastRequestCount, speakerSeparation: result.segments.every(segment => segment.speaker !== 'Unknown') ? 'provider-estimated' : 'unavailable' };
  }
  async analyze(transcript, durationMs = Number.POSITIVE_INFINITY, options = {}) {
    const prompt = `${analysisInstruction(options.practice)} Transcript JSON: ${JSON.stringify(transcript)}`;
    const raw = await this.generate([{ text: prompt }], true);
    let result;
    try { result = JSON.parse(raw); } catch { throw new Error('Gemini returned invalid structured JSON.'); }
    return validateAnalysis(result, transcript, durationMs);
  }
  async generate(parts, json = false) {
    this.lastRequestCount = 0;
    this.lastUsage = null;
    let lastError;
    for (const model of this.models) {
      this.selectedModel = model;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const controller = new AbortController();
          const deadline = setTimeout(() => controller.abort(new DOMException('Provider request timed out.', 'TimeoutError')), this.timeoutMs);
          let response;
          this.lastRequestCount += 1;
          try {
            response = await this.request(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', signal: controller.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey }, body: JSON.stringify({ contents: [{ parts }], generationConfig: { maxOutputTokens: this.outputTokens, ...(json ? { responseMimeType: 'application/json' } : {}) } }) });
          } finally { clearTimeout(deadline); }
          if (!response.ok) {
            const body = await response.json().catch(() => null);
            const detail = safeProviderMessage(body?.error?.message);
            const error = new Error(`Gemini request failed (${response.status})${detail ? `: ${detail}` : '.'}`);
            error.status = response.status;
            error.model = model;
            throw error;
          }
          const body = await response.json();
          const usage = body.usageMetadata;
          this.lastUsage = {
            inputTokens: Number.isSafeInteger(usage?.promptTokenCount) ? usage.promptTokenCount : null,
            outputTokens: Number.isSafeInteger(usage?.candidatesTokenCount) ? usage.candidatesTokenCount : null,
            totalTokens: Number.isSafeInteger(usage?.totalTokenCount) ? usage.totalTokenCount : null,
            estimatedCostMicros: null,
            costStatus: 'unpriced',
          };
          const text = extractText(body);
          if (!text) throw new Error('Gemini response contained no text.');
          return text;
        } catch (error) {
          if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
            lastError = Object.assign(new Error('Gemini generation timed out.'), { code: 'GEMINI_TIMEOUT', model });
            if (model !== this.models.at(-1)) break;
            throw lastError;
          }
          lastError = error;
          if (![404, 429, 503].includes(error?.status)) throw error;
          if (attempt < 2 && error?.status === 503) await this.sleep(Math.min(4000, 500 * 2 ** attempt));
          else if (error?.status === 404 || error?.status === 429 || (error?.status === 503 && model !== this.models.at(-1))) break;
          else throw error;
        }
      }
    }
    throw lastError ?? new Error('Gemini has no configured model candidates.');
  }
}

export async function discoverGeminiModels(apiKey, request = fetch) {
  const response = await request('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': apiKey } });
  if (!response.ok) { const error = new Error(`Gemini model discovery failed (${response.status}).`); error.status = response.status; throw error; }
  const body = await response.json();
  return (body.models ?? []).filter(model => model.supportedGenerationMethods?.includes('generateContent')).map(model => model.name.replace(/^models\//, ''));
}
