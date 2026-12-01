import { GeminiAdapter } from './gemini.mjs';

const safeCode = value => /^[a-z0-9_]{1,80}$/i.test(String(value ?? '')) ? String(value) : 'provider_error';
const retryAfterMs = response => {
  const value = response.headers?.get?.('retry-after');
  if (!value) return undefined;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) && ms >= 0 ? Math.min(86_400_000, ms) : undefined;
};

/** Groq OpenAI-compatible reasoning. It inherits Ari's transcript/evidence validation. */
export class GroqReasoningAdapter extends GeminiAdapter {
  constructor({ apiKey, model, request = fetch, timeoutMs = 30_000, outputTokens = 1200 } = {}) {
    if (!apiKey?.trim()) throw new Error('Groq reasoning requires a backend API key.');
    if (!model || !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,120}$/.test(model)) throw new Error('Groq reasoning requires an explicitly configured model identifier.');
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120_000 || !Number.isInteger(outputTokens) || outputTokens < 64 || outputTokens > 8192) throw new Error('Groq request bounds are invalid.');
    super('', model, request, [], undefined, timeoutMs, outputTokens);
    this.apiKey = apiKey; this.selectedModel = model; this.timeoutMs = timeoutMs; this.outputTokens = outputTokens;
  }

  async generate(parts, json = false, { signal } = {}) {
    this.lastRequestCount = 0;
    this.lastUsage = null;
    const content = parts.map(part => typeof part?.text === 'string' ? part.text : '').filter(Boolean).join('\n');
    if (!content || Buffer.byteLength(content) > 96 * 1024) throw new Error('Groq reasoning input is empty or exceeds its bound.');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Provider deadline exceeded.', 'TimeoutError')), this.timeoutMs);
    const abort = () => controller.abort(signal?.reason ?? new DOMException('Request cancelled.', 'AbortError'));
    signal?.addEventListener('abort', abort, { once: true });
    this.lastRequestCount = 1;
    let response;
    try {
      response = await this.request('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: this.selectedModel, messages: [{ role: 'user', content }], max_completion_tokens: this.outputTokens, ...(json ? { response_format: { type: 'json_object' } } : {}) }) });
    } catch (error) {
      const cancelled = signal?.aborted;
      const timedOut = controller.signal.aborted && !cancelled;
      throw Object.assign(new Error(cancelled ? 'Groq request was cancelled.' : timedOut ? 'Groq reasoning timed out.' : 'Groq reasoning could not reach the provider.'), { code: cancelled ? 'GENERATION_CANCELLED' : timedOut ? 'GROQ_TIMEOUT' : 'GROQ_NETWORK_ERROR', provider: 'groq', model: this.selectedModel, cause: error });
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw Object.assign(new Error(`Groq reasoning failed (HTTP ${response.status}, ${safeCode(body?.error?.code ?? body?.error?.type)}).`), { status: response.status, code: safeCode(body?.error?.code ?? body?.error?.type), provider: 'groq', model: this.selectedModel, retryAfterMs: retryAfterMs(response) });
    }
    const body = await response.json();
    const output = body?.choices?.[0]?.message?.content;
    if (typeof output !== 'string' || !output.trim() || output.length > 64 * 1024) throw new Error('Groq returned an empty or oversized response.');
    this.selectedModel = typeof body.model === 'string' ? body.model : this.selectedModel;
    this.lastUsage = { inputTokens: Number.isFinite(body.usage?.prompt_tokens) ? body.usage.prompt_tokens : null, outputTokens: Number.isFinite(body.usage?.completion_tokens) ? body.usage.completion_tokens : null, totalTokens: Number.isFinite(body.usage?.total_tokens) ? body.usage.total_tokens : null, estimatedCostMicros: null, costStatus: 'unpriced' };
    return output.trim();
  }

  async reply(messages, { signal } = {}) {
    if (!Array.isArray(messages) || !messages.length || messages.length > 16 || messages.some(message => !message || !['system', 'user', 'assistant'].includes(message.role) || typeof message.content !== 'string') || Buffer.byteLength(JSON.stringify(messages)) > 48 * 1024) throw new Error('Conversation messages are invalid or exceed the context bound.');
    // Preserve roles for conversation; no provider-side conversation storage.
    const raw = await this.#chat(messages, false, signal, Math.min(this.outputTokens, 1024));
    return { text: raw.text, provenance: { provider: 'groq', model: this.selectedModel, usage: raw.usage, providerRequestCount: 1 } };
  }

  async #chat(messages, json, signal, maxTokens) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Provider deadline exceeded.', 'TimeoutError')), this.timeoutMs);
    const abort = () => controller.abort(signal?.reason ?? new DOMException('Request cancelled.', 'AbortError'));
    signal?.addEventListener('abort', abort, { once: true });
    let response;
    try { response = await this.request('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: this.selectedModel, messages, max_completion_tokens: maxTokens, ...(json ? { response_format: { type: 'json_object' } } : {}) }) }); }
    finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
    if (!response.ok) { const body = await response.json().catch(() => null); throw Object.assign(new Error(`Groq reasoning failed (HTTP ${response.status}, ${safeCode(body?.error?.code)}).`), { status: response.status, code: safeCode(body?.error?.code), provider: 'groq', model: this.selectedModel, retryAfterMs: retryAfterMs(response) }); }
    const body = await response.json();
    const text = body?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('Groq returned an empty response.');
    this.lastUsage = { inputTokens: Number.isFinite(body.usage?.prompt_tokens) ? body.usage.prompt_tokens : null, outputTokens: Number.isFinite(body.usage?.completion_tokens) ? body.usage.completion_tokens : null, totalTokens: Number.isFinite(body.usage?.total_tokens) ? body.usage.total_tokens : null, estimatedCostMicros: null, costStatus: 'unpriced' };
    this.selectedModel = body.model ?? this.selectedModel;
    return { text: text.trim(), usage: this.lastUsage };
  }
}

/** Groq Whisper transcription adapter. Speaker identity remains explicitly unknown. */
export class GroqTranscriptionAdapter {
  constructor({ apiKey, model = 'whisper-large-v3-turbo', request = fetch, timeoutMs = 45_000, maxBytes = 15 * 1024 * 1024 } = {}) {
    if (!apiKey?.trim()) throw new Error('Groq transcription requires a backend API key.');
    if (!model || !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,120}$/.test(model)) throw new Error('Groq transcription requires an explicitly configured model identifier.');
    this.apiKey = apiKey; this.selectedModel = model; this.request = request; this.timeoutMs = timeoutMs; this.maxBytes = maxBytes; this.lastUsage = null;
  }
  async transcribe(bytes, mimeType, durationMs) {
    if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > this.maxBytes || !Number.isFinite(durationMs) || durationMs <= 0) throw new Error('Groq transcription audio is invalid or exceeds its configured bound.');
    const form = new FormData();
    form.append('file', new Blob([bytes], { type: mimeType }), `ari-synthetic.${mimeType.includes('wav') ? 'wav' : 'm4a'}`);
    form.append('model', this.selectedModel);
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'segment');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Transcription deadline exceeded.', 'TimeoutError')), this.timeoutMs);
    let response;
    try { response = await this.request('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${this.apiKey}` }, body: form }); }
    catch (error) { throw Object.assign(new Error(controller.signal.aborted ? 'Groq transcription timed out.' : 'Groq transcription could not reach the provider.'), { code: controller.signal.aborted ? 'GROQ_TIMEOUT' : 'GROQ_NETWORK_ERROR', provider: 'groq', model: this.selectedModel, cause: error }); }
    finally { clearTimeout(timer); }
    if (!response.ok) { const body = await response.json().catch(() => null); throw Object.assign(new Error(`Groq transcription failed (HTTP ${response.status}, ${safeCode(body?.error?.code)}).`), { status: response.status, code: safeCode(body?.error?.code), provider: 'groq', model: this.selectedModel, retryAfterMs: retryAfterMs(response) }); }
    const body = await response.json();
    if (typeof body.text !== 'string' || !body.text.trim()) throw new Error('Groq returned an empty transcript.');
    const segments = Array.isArray(body.segments) ? body.segments.map(item => ({ startMs: Math.round(item.start * 1000), endMs: Math.round(item.end * 1000), text: String(item.text ?? '').trim(), speaker: 'Unknown' })) : [];
    for (const segment of segments) if (!segment.text || segment.startMs < 0 || segment.endMs <= segment.startMs || segment.endMs > durationMs + 1000 || !body.text.toLocaleLowerCase().includes(segment.text.toLocaleLowerCase())) throw new Error('Groq returned invalid or unaligned transcript timestamps.');
    if (!segments.length) segments.push({ startMs: 0, endMs: Math.min(durationMs, Math.max(1, Math.round(Number(body.duration ?? durationMs / 1000) * 1000))), text: body.text.trim(), speaker: 'Unknown' });
    this.lastUsage = { audioDurationSeconds: Number.isFinite(body.duration) ? body.duration : durationMs / 1000, estimatedCostMicros: null, costStatus: 'unpriced' };
    return { text: body.text.trim(), language: typeof body.language === 'string' ? body.language : 'unknown', segments, provider: 'groq', model: this.selectedModel, usage: this.lastUsage, speakerSeparation: 'unavailable' };
  }
}
