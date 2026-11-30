const extractText = (body) => body.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
const safeProviderMessage = value => String(value ?? '').replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]').replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').replace(/https?:\/\/\S+/g, '[provider endpoint]').replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]').replace(/[\r\n\t]+/g, ' ').slice(0, 220);
export const CONVERSATION_OUTCOMES = ['successful_sale', 'interested_prospect', 'follow_up_requested', 'declined_offer', 'no_answer', 'inconclusive', 'unknown'];
export const TRAINING_RELEVANCE = ['strong_example', 'improvement_opportunity', 'mixed_performance', 'low_training_value', 'insufficient_evidence'];
export const COACHING_CATEGORIES = ['opening_approach', 'rapport_building', 'discovery_questions', 'active_listening', 'objection_handling', 'competitor_discussion', 'pricing', 'product_knowledge', 'value_explanation', 'closing_techniques', 'follow_up', 'professionalism', 'customer_experience'];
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
  async analyze(transcript, durationMs = Number.POSITIVE_INFINITY) {
    const prompt = `Analyze this sales conversation using only the transcript and its timestamped segments as evidence. Do not invent customer facts, outcomes, commitments, quotes, objections, product information, or timestamps. Commercial outcome and interaction quality are separate judgments. Return JSON with exactly: title (short factual string), summary (string), outcome (one of ${CONVERSATION_OUTCOMES.join('|')}), trainingRelevance (one of ${TRAINING_RELEVANCE.join('|')}), categories (array chosen from ${COACHING_CATEGORIES.join('|')}), strengths (array of {claim:string,evidenceQuote:string}), weaknesses (array of {claim:string,evidenceQuote:string}), objections (array of {text:string,response:string|null,evidenceQuote:string|null}), leads (array of {detail:string,evidenceQuote:string}), callbacks (array of {detail:string,evidenceQuote:string}), coaching (array of {action:string,rationale:string,evidenceQuote:string|null}), evidence (array of {startMs:number,endMs:number,quote:string,insight:string,kind:"positive"|"improvement",category:string,suggestedAlternative:string|null,confidence:number}). Every quote must exactly match spoken transcript words. Use unknown or insufficient_evidence when uncertain. Use a timestamp range overlapping its cited transcript segment and within the recording. Transcript JSON: ${JSON.stringify(transcript)}`;
    const raw = await this.generate([{ text: prompt }], true);
    let result;
    try { result = JSON.parse(raw); } catch { throw new Error('Gemini returned invalid structured JSON.'); }
    for (const key of ['title', 'summary', 'outcome', 'trainingRelevance', 'categories', 'strengths', 'weaknesses', 'objections', 'leads', 'callbacks', 'coaching', 'evidence']) if (!(key in result)) throw new Error(`Gemini structured output missing ${key}.`);
    if (typeof result.title !== 'string' || !result.title.trim() || result.title.length > 100 || typeof result.summary !== 'string' || !result.summary.trim() || result.summary.length > 2000) throw new Error('Gemini title or summary is invalid.');
    if (!CONVERSATION_OUTCOMES.includes(result.outcome) || !TRAINING_RELEVANCE.includes(result.trainingRelevance) || !Array.isArray(result.categories) || result.categories.some(category => !COACHING_CATEGORIES.includes(category))) throw new Error('Gemini returned invalid conversation classification.');
    for (const key of ['strengths', 'weaknesses', 'objections', 'leads', 'callbacks', 'coaching', 'evidence']) if (!Array.isArray(result[key])) throw new Error(`Gemini field ${key} was not an array.`);
    const transcriptText = transcript.text.toLocaleLowerCase();
    for (const item of result.evidence) {
      if (!Number.isFinite(item.startMs) || !Number.isFinite(item.endMs) || item.startMs < 0 || item.endMs <= item.startMs || item.endMs > durationMs + 1000 || typeof item.quote !== 'string' || !transcriptText.includes(item.quote.toLocaleLowerCase()) || typeof item.insight !== 'string' || !['positive', 'improvement'].includes(item.kind) || !COACHING_CATEGORIES.includes(item.category) || !(item.suggestedAlternative === null || typeof item.suggestedAlternative === 'string') || !Number.isFinite(item.confidence) || item.confidence < 0 || item.confidence > 1) throw new Error('Gemini evidence was not grounded in the transcript or had invalid timestamps.');
      const citedSegment = transcript.segments?.find(segment => segment.text.toLocaleLowerCase().includes(item.quote.toLocaleLowerCase()));
      if (!citedSegment || item.startMs > citedSegment.endMs + 500 || item.endMs < citedSegment.startMs - 500) throw new Error('Gemini evidence timestamps do not overlap the quoted transcript segment.');
    }
    const evidenceQuote = value => typeof value === 'string' && transcriptText.includes(value.toLocaleLowerCase());
    for (const key of ['strengths', 'weaknesses']) for (const item of result[key]) if (!item || typeof item.claim !== 'string' || !evidenceQuote(item.evidenceQuote)) throw new Error(`Gemini ${key} must cite exact transcript evidence.`);
    for (const key of ['leads', 'callbacks']) for (const item of result[key]) if (!item || typeof item !== 'object' || !evidenceQuote(item.evidenceQuote)) throw new Error(`Gemini ${key} must cite exact transcript evidence.`);
    for (const item of result.objections) if (!item || typeof item !== 'object' || typeof item.text !== 'string' || !(item.evidenceQuote === null || evidenceQuote(item.evidenceQuote))) throw new Error('Gemini objection output is not grounded in the transcript.');
    for (const item of result.coaching) if (!item || typeof item !== 'object' || typeof item.action !== 'string' || typeof item.rationale !== 'string' || (item.evidenceQuote !== null && !evidenceQuote(item.evidenceQuote))) throw new Error('Gemini coaching output is invalid or ungrounded.');
    return result;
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
