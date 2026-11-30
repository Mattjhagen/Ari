import { GeminiAdapter } from './gemini.mjs';

const safeCode = value => /^[a-z0-9_]{1,80}$/i.test(String(value ?? '')) ? String(value) : 'provider_error';
const extractOutput = body => {
  if (typeof body?.output_text === 'string') return body.output_text;
  const contents = (body?.output ?? []).flatMap(item => item?.content ?? []);
  const refusal = contents.find(item => item?.type === 'refusal');
  if (refusal) throw Object.assign(new Error('Reasoning provider declined the request.'), { code: 'provider_refusal', status: 422 });
  return contents.filter(item => item?.type === 'output_text' && typeof item.text === 'string').map(item => item.text).join('');
};

/**
 * Explicitly selected Responses API adapter. Requests are never stored by the
 * provider; the application persists only its own authorized conversation/job.
 * No fallback occurs here: provider selection is an operator-controlled policy.
 */
export class OpenAIReasoningAdapter extends GeminiAdapter {
  constructor({ apiKey, model, request = fetch, timeoutMs = 45_000, outputTokens = 1200 } = {}) {
    if (typeof apiKey !== 'string' || !apiKey.trim()) throw new Error('OpenAI reasoning requires a backend API key.');
    if (typeof model !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(model)) throw new Error('OpenAI reasoning requires an explicitly configured model identifier.');
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 180_000 || !Number.isInteger(outputTokens) || outputTokens < 64 || outputTokens > 8192) throw new Error('OpenAI reasoning bounds are invalid.');
    super('', model, request, [], undefined, timeoutMs);
    this.apiKey = apiKey;
    this.model = model;
    this.selectedModel = model;
    this.timeoutMs = timeoutMs;
    this.outputTokens = outputTokens;
    this.lastRequestCount = 0;
  }

  async transcribe() {
    throw new Error('OpenAI reasoning is not a transcription provider; select an authorized transcription adapter.');
  }

  async generate(parts, json = false, { signal } = {}) {
    this.lastRequestCount = 0;
    const prompt = parts.map(part => typeof part?.text === 'string' ? part.text : '').filter(Boolean).join('\n');
    if (!prompt || Buffer.byteLength(prompt) > 128 * 1024) throw new Error('OpenAI reasoning input is empty or exceeds its bound.');
    return this.#requestResponse([{ role: 'user', content: prompt }], { json, signal });
  }

  async reply(messages, { signal } = {}) {
    this.lastRequestCount = 0;
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 16 || messages.some(message => !message || !['system', 'user', 'assistant'].includes(message.role) || typeof message.content !== 'string') || Buffer.byteLength(JSON.stringify(messages)) > 48 * 1024) throw new Error('Conversation messages are invalid or exceed the context bound.');
    const text = await this.#requestResponse(messages, { signal, outputTokens: Math.min(this.outputTokens, 1024) });
    return { text, provenance: { provider: 'openai', model: this.selectedModel, usage: this.lastUsage, providerRequestCount: this.lastRequestCount } };
  }

  async #requestResponse(messages, { json = false, signal, outputTokens = this.outputTokens } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new DOMException('Provider deadline exceeded.', 'TimeoutError')), this.timeoutMs);
    const onAbort = () => controller.abort(signal?.reason ?? new DOMException('Request cancelled.', 'AbortError'));
    if (signal?.aborted) onAbort();
    else signal?.addEventListener('abort', onAbort, { once: true });
    let response;
    this.lastRequestCount += 1;
    try {
      response = await this.request('https://api.openai.com/v1/responses', {
        method: 'POST', signal: controller.signal,
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: this.model, input: messages, store: false, max_output_tokens: outputTokens, ...(json ? { text: { format: { type: 'json_object' } } } : {}) }),
      });
    } catch (error) {
      const cancelled = signal?.aborted;
      const timedOut = controller.signal.aborted && !cancelled;
      throw Object.assign(new Error(cancelled ? 'Reasoning request was cancelled.' : timedOut ? 'OpenAI reasoning timed out.' : 'OpenAI reasoning could not reach the provider.'), { code: cancelled ? 'GENERATION_CANCELLED' : timedOut ? 'OPENAI_TIMEOUT' : 'OPENAI_NETWORK_ERROR', provider: 'openai', model: this.model, cause: error });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      const error = new Error(`OpenAI reasoning failed (HTTP ${response.status}, ${safeCode(body?.error?.code ?? body?.error?.type)}).`);
      error.status = response.status;
      error.code = safeCode(body?.error?.code ?? body?.error?.type);
      error.provider = 'openai';
      error.model = this.model;
      throw error;
    }
    const body = await response.json();
    if (body?.status && body.status !== 'completed') throw Object.assign(new Error(`OpenAI returned an incomplete response (${safeCode(body.status)}).`), { code: 'OPENAI_INCOMPLETE', provider: 'openai', model: this.model });
    const output = extractOutput(body).trim();
    if (!output || output.length > 64 * 1024) throw new Error('OpenAI returned an empty or oversized response.');
    this.selectedModel = typeof body.model === 'string' ? body.model : this.model;
    this.lastUsage = {
      inputTokens: Number.isFinite(body.usage?.input_tokens) ? body.usage.input_tokens : null,
      outputTokens: Number.isFinite(body.usage?.output_tokens) ? body.usage.output_tokens : null,
      totalTokens: Number.isFinite(body.usage?.total_tokens) ? body.usage.total_tokens : null,
      estimatedCostMicros: null,
      costStatus: 'unpriced',
    };
    return output;
  }
}
