# AI Provider Standard

## Policy

Commercial/runtime AI inference is cloud-only. The R510 is an application backend, orchestration gateway and test host, not an inference server. Do not benchmark or download further local language models or add GPU requirements. Runtime configuration rejects local LLM/STT selection; the archived local Whisper adapter is not wired into runtime provider construction.

Candidate provider portfolio: OpenAI, Google Gemini, Groq, Together AI, Fireworks AI, Deepgram and ElevenLabs. This list is not an activation, credential, availability or spend authorization. Implement only the adapters required by the active milestone.

## Contracts and boundaries

Keep independent ports for transcription, reasoning/structured analysis, conversational generation, TTS, embeddings and research. Provider configuration and credentials are backend-only. Mobile clients choose neither provider nor fallback. Provider-specific failures must be sanitized and mapped into stable Ari states.

No silent fallback. Before sending data, enforce the account's authorization and data-class policy; a provider allowed for public article text is not automatically approved for private conversation or work audio. `store:false` and similar provider settings reduce provider persistence where supported, but do not replace Ari consent, retention or deletion controls.

## Reliability and metering

Bound request size, concurrency, output tokens, deadlines and retries. Support cancellation where possible. Retry only suitable transient failures with bounded exponential backoff. Validate every structured response locally before persistence. Persist provenance, provider/model, stage, duration, status, safe error code and returned usage. Keep upstream successful stages when a later stage fails.

Record integer microcurrency only when a reviewed, versioned rate card enables a reproducible estimate; separate estimates from provider-reported charges. Otherwise set cost `null` and status `unpriced`. Never infer charges from token counts without a matching rate card or claim that estimated cost is a provider invoice.

## Acceptance evidence

Classify each result as mocked unit test, local development fixture, live cloud request, end-to-end synthetic integration, or physical device verification. Model discovery, health endpoints, source adapters and mocked tests are not live generation proof. Never include credentials, prompts containing private data or unredacted provider payloads in logs or handoffs.

## Runtime request authorization

The provider adapter configuration is backend-only. Provider calls are blocked unless both controls are set in the protected backend environment:

```dotenv
ARI_CLOUD_PROVIDER_CALLS_ENABLED=true
ARI_AUTHORIZED_CLOUD_PROVIDERS=gemini
```

The allowlist must contain only providers approved for that test's data class. For example, add `elevenlabs` only after its synthetic speech usage is separately approved. Values above are examples, not an instruction to change the running service. A configured key/model does not authorize a request. Keep these controls false/empty until the operator approves the provider, data transfer, credits/free-tier terms and a request budget. The authenticated `GET /v1/intelligence/capabilities` reports adapter/configuration/authorization state without returning keys or configured model IDs; `health=not-checked` is not provider health evidence.

The `npm run provider:smoke` command performs no network calls unless `ARI_PROVIDER_SMOKE_AUTHORIZED=true`, the global provider gate is enabled, and Gemini plus ElevenLabs are explicitly allowlisted. Its run also exercises R2 and LiveKit; obtain authorization for those external operations and specify a test budget before enabling it. Never run against customer audio.

For an approved Gemini synthetic run, configure server-side `GEMINI_API_KEY`, an account-verified `GEMINI_MODEL`, optional at most two `GEMINI_FALLBACK_MODELS`, `GEMINI_TIMEOUT_MS` (1,000–120,000) and `GEMINI_MAX_OUTPUT_TOKENS` (64–4,096). Add server-side `ELEVENLABS_API_KEY`, an approved voice ID in `ELEVENLABS_VOICE_ID`, and R2 credentials only if the end-to-end storage path is approved. Store values in the protected backend env file with owner-only permissions; never place them in Expo config, mobile environment variables, shell history, source, or logs. The protected service is not restarted by this source change.

Current executable adapters: Gemini structured reasoning/audio transcription, OpenAI Responses reasoning, Groq Chat Completions reasoning, Groq Whisper transcription, and ElevenLabs synthesis. Groq generation uses JSON object mode and Ari's local schema/evidence validation; it does not claim strict JSON Schema enforcement. Groq Whisper returns segment timestamps when present and labels speakers Unknown because this adapter does not provide diarization. OpenAI transcription and streaming are not implemented. Together AI, Fireworks AI and Deepgram remain candidates without runtime adapters. Capability declarations are code support, not tested account/model availability.

## Groq controlled activation path (not currently authorized)

No Groq credential is present in the protected development configuration, and no Groq account/model check or generation/transcription request has been made. The operator must obtain a Groq API key and explicitly authorize synthetic audio/transcript transfer and a maximum spend before opening either request gate. Do not enable paid calls from this documentation alone.

Candidate model IDs from Groq's current official catalog (verify against the operator's account before selection): `openai/gpt-oss-20b` for reasoning and `whisper-large-v3-turbo` for transcription. The Groq catalog currently lists GPT-OSS 20B at $0.075 per 1M input tokens and $0.30 per 1M output tokens, and Whisper Large v3 Turbo at $0.04/audio hour. These are provider-published rates, not an Ari-enforced spending ceiling or guaranteed account rate. [Groq supported models and rates](https://console.groq.com/docs/models), [Groq structured outputs](https://console.groq.com/docs/structured-outputs), [Groq speech-to-text](https://console.groq.com/docs/speech-to-text).

After written provider/data/spend approval and a reviewed account-level cap, operator configuration is backend-only:

```dotenv
GROQ_API_KEY=<operator enters key into protected backend environment>
GROQ_REASONING_MODEL=openai/gpt-oss-20b
GROQ_TRANSCRIPTION_MODEL=whisper-large-v3-turbo
GROQ_TIMEOUT_MS=30000
GROQ_MAX_OUTPUT_TOKENS=1200
ANALYSIS_PROVIDER=groq
TRANSCRIPTION_PROVIDER=groq
CHAT_PROVIDER=groq
ARI_CLOUD_PROVIDER_CALLS_ENABLED=true
ARI_AUTHORIZED_CLOUD_PROVIDERS=groq
```

Keep `ARI_LIVE_PROCESSING_ENABLED=false`; authorize only the approved synthetic account through the existing server-side synthetic account controls. Do not authorize ElevenLabs, R2 or LiveKit as part of a Groq test. Before any call, add a durable account/job reservation and configured spend ceiling: current Groq usage is reported when available, but the adapter marks cost `unpriced`; timeout outcomes may still incur provider charges. Until that cost-control gate exists and the operator supplies its numeric budget, no external request is allowed. Model-list verification, then one bounded text call and one short synthetic audio call are the minimum smoke steps; the end-to-end run additionally needs explicitly authorized recording storage and processing permissions.
