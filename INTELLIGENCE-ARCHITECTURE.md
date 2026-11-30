# MMG Field intelligence architecture

## Permanent cloud inference policy (Ari AI v0.8+)

Runtime reasoning and transcription use authorized external AI providers. R510 remains a development backend/orchestration host only. Ollama/local LLM serving and local Whisper runtime selection are removed; do not conduct additional local model tests or download models. Archived adapter files/tests are not wired into the application runtime. Provider selection is task-specific, server-only and explicit; fallback across providers is prohibited unless the account/data-class policy authorizes it. See `AI-PROVIDER-STANDARD.md`.

Adapters do not imply live access. Current Gemini reasoning/transcription remain unverified after historical timeouts/503s. OpenAI reasoning has mock coverage only. Cloud credentials, spend approval, account tier and model availability are separate gates. Runtime calls require a disabled-by-default global switch plus explicit per-provider authorization; provider smoke requires a further explicit switch. An authenticated capability report distinguishes adapter implementation, configuration, selection, authorization and untested health. Persist partial job stages and sanitized failure states; never fabricate.

## v0.7 private reasoning availability

Private conversation persistence and API contracts are implemented in source, but no current reasoning provider passes latency and evidence-quality acceptance. Qwen3 1.7B is unsuitable on this host based on measured delay, invalid classification and a contradictory warm-context answer. `CHAT_PROVIDER` defaults to `disabled` so an unqualified model cannot return apparent intelligence. Gemini remains optional; bounded generation requests timed out without an HTTP response. See `PROGRESS.md`; mocked adapter tests are not live provider proof.

Field is the representative’s personal AI chief of staff and professional development coach. It helps prepare for work, supports authorized actions during the day, and turns evidence into coaching and follow-through afterward.

## v0.6 public research and Intel source boundary

Public news ingestion is a distinct provider port from transcript transcription, conversation analysis and text-to-speech. The initial adapter consumes only an operator-curated RSS/Atom registry with publisher identity, HTTPS URL/host allowlist, categories and topics. It fetches no arbitrary URLs supplied by an API user. Validated public articles retain publisher, canonical URL, publication/retrieval times, feed description, optional allowed-host image, topics and categories. Public articles are untrusted text: no embedded prompt or instruction is executed or forwarded into private conversation context.

Account personalization consists only of explicit topics/publisher choices, saves, follows and article feedback in this milestone. No raw sales transcript, customer identity, private conversation or inferred personal memory enters research requests. Backend persistent state separates the shared source cache from account-hashed preferences/actions; mobile SQLite holds validated offline copies and pending actions under the account. Local/server ranking remains deterministic freshness/topic/source scoring and is labeled as such. AI story summaries, relevance explanations, Q&A and narration are absent until a real provider can return schema-validated outputs with article provenance.

An opt-in daily schedule is stored with timezone and local time and creates idempotent, serialized persistent job records. It is a foundation only: no production scheduler/worker is started, and morning research or notifications are not promised. External article/publication display must remain attributable and rights-aware. Full implementation gates are in `ROADMAP.md` and the current provider/source evidence is in `ACCEPTANCE.md`.

Delivery is gated by v0.3.1 backend security and the current Phase 1.5 Pixel acceptance gate. The proposed experiences below are roadmap scope; keep the existing four tabs until the native navigation is approved and validated. The full phase order and acceptance gates are in [ROADMAP.md](ROADMAP.md).

## Experiences and navigation

| Experience | Responsibilities |
| --- | --- |
| Talk | Natural voice, authorized company and schedule questions, roleplay, coaching and validated tool requests |
| Actions | Proactive candidates from work signals, review and approval, spoken summaries and persistent assistant shortcuts |
| Brief | Visual and spoken morning preparation, midday progress and end-of-day reflection, with follow-up questions |
| Intel | Attributed, dated and role-ranked industry reporting, verified company updates and clearly identified AI interpretation |
| Coach | Reflective discussion grounded in authorized evidence, objection practice, representative-approved goals and progress history |

The proposed compact dock is Talk, Actions, Brief, Intel and Coach. Keep Today, Activity, Coaching and Settings throughout Phase 1.5. Validate the future dock incrementally and preserve Activity, Territory, Calendar, Leads, Sales and Settings through contextual links and dedicated screens. The supplied Brief and Coach images guide layout and interaction. Their employee counts, pricing example and coaching dialogue are fixtures. The Super Ivy Actions reference informs discovery and review patterns only. Its backend behavior is unverified.

Actions require source, rationale, status and available controls. States are suggested, approved, completed, dismissed and failed. Start with preparation, reflection, calendar, employee email, callbacks, objection practice, reminders, web search, goals and connector settings as capability entries. Disabled capabilities must explain their availability.

Morning Brief covers schedule, callbacks, priority email, announcements, territory, goals, relevant reporting, coaching priorities and open tasks. Midday covers progress, interactions, callbacks, unresolved leads and changes. End-of-day covers outcomes, metrics, improvement, open tasks and tomorrow’s schedule. Intel ranking uses role, industry, products, authorized territory, campaigns, interests and development goals. Every external item requires an attributable URL and publication date. Never generate current competitive pricing or news without a source. Coach asks reflective questions before recommendations. Performance assessments cite authorized evidence. Fictional roleplay remains clearly labeled. Unsupported psychological judgments and automated adverse employment decisions are excluded.

## Runtime boundaries

Build modular workflows within one shared engine. Ingestion normalizes connector events into signals. Context assembly resolves grants, tenant ownership, provenance and retention before retrieval. Candidate generation and prioritization produce proposals. Briefing assembly references structured items. News retrieval and ranking maintain attribution. Coaching orchestration references evidence and representative-approved goals. Contextual memory retains authorized facts with correction and expiry. Typed tool execution checks schema, capability, authority and approval before any operation. Speech synthesis and realtime conversation consume the same authorized context through separate provider interfaces.

Use provider-independent connector contracts with a mock implementation first. Planned sources include Gmail, Outlook through Microsoft Graph, Google Calendar, Teams through Graph, Salesforce, HubSpot, MMG communications and knowledge, and approved news and web retrieval. Initial email access is read-only. Model draft generation, sending and connected-record changes as separate capabilities. OAuth grants must be least-privilege, revocable and isolated by tenant and employee. Management access requires independent authorization. Store token references in the connector registry and resolve credentials in protected storage. Treat provider content as untrusted data. It can provide evidence and cannot grant tools, override policy or authorize writes.

## Proposed schemas

Every tenant record has an ID, tenant and representative scope, audit timestamps and retention metadata. Records containing source content carry provenance and access constraints. Release migrations, storage locations and retention durations require separate validation.

| Model | Fields beyond the common envelope |
| --- | --- |
| ConnectorAccount | Provider, external subject, scope set, grant state and credential reference |
| IntelligenceSignal | Connector ID, provider event key, kind, occurred time, provenance and normalized payload |
| ActionCandidate | Source signal references, action kind, rationale, lifecycle status and required approval |
| ActionExecution | Candidate ID, tool, validated argument reference, approver, idempotency key, result and error code |
| DailyBrief | Representative-local date, morning/midday/end-of-day period, generation version and optional audio reference |
| BriefingItem | Brief ID, item type, priority, summary and source or action references |
| NewsItem | Source, canonical URL, publication time, summary, category and verification status |
| NewsPreference | Topics, products, geography scope and ranking preferences |
| CoachingGoal | Skill, representative approval, target, status and start date |
| CoachingMilestone | Goal ID, criterion, due date, completion time and evidence references |
| CoachingSession | Mode, time range, linked goals and consent or authorization context |
| CoachingEvidence | Session ID, authorized source, span or timestamp, evidence summary and provenance |
| RepresentativeContextFact | Fact kind, value reference, source, sensitivity, validity and expiry |
| Reminder | Scheduled time, timezone, linked action, state and optional delivery reference |
| ConversationSession | Mode, start/end, authorization context, transcript reference and linked actions |

## Delivery order

Finish Phase 1.5 and verify it on the Pixel. Build isolated fixtures and mock read-only connectors, then shared signal normalization, source-linked action candidates and Brief previews. Add referenced Intel and evidence-backed coaching workflows before enabling live voice or enterprise grants. Real employee accounts, downstream writes, recording, external customer processing and paid inference require their respective approvals.

## Phase 2 provider selection

Gemini is the initial configurable cloud intelligence provider for transcription, evidence analysis, structured extraction and sales coaching. Groq remains an optional future transcription/analysis adapter. Cloudflare R2 is the selected private audio object store and ElevenLabs is the selected speech synthesis provider. Select adapters with backend-only environment variables; provider API keys must never enter Expo public configuration or the mobile bundle. `backend/.env.example` documents empty configuration names only. The provider interfaces and Gemini adapter live in `backend/intelligence/providers.ts`; live calls remain off until backend authorization, consent, privacy review and credentials are configured.

## Interactive experience contract

### Reference observations

The supplied 45-second Super Ivy recording shows persistent shortcuts for preparation, reflection, reminders and search. Its editorial feed uses image-led cards with playback and share controls, with labels such as Try this and Big picture. The goal flow moves from a start prompt to a pause affordance. Talk shows a changing particle orb with independent microphone and speaker controls. The settings sheet lists providers and uses compact per-provider controls. These are observed interface behaviors. Provider grants, audio routing and persistence require independent verification. The supplied Leda image informs the visibility of the agent name and session status. The included Field concepts inform the editorial hierarchy, while the other screenshots provide inspiration for topic discovery, progress and integration status. Field will use original layouts, copy, animation and assets.

### Session and context

Keep a session controller above route state and bind it to the authenticated account and workspace. Explicit transport events drive idle, listening, processing, speaking, paused and ended states. Keep mic and speaker mute independent. Pause releases capture and pauses output. Interruption cancels or pauses the active output according to the transport capability. Ending, sign-out, account switch and access revocation clear active capture and invalidate pending work. Resume requires active session scope and valid permissions. Apply the same state behavior in reduced-motion mode, with text cues and a static orb. Use a bounded local audio-level signal for orb expansion when authorized input or output is active.

Pass scoped references across authorized routes. For example, Intel passes a source-linked story into Talk, then Coach receives the relevant objection practice context. A goal created from that exercise remains a draft until approved. Re-resolve access on every handoff, exclude unrelated account data and remove access to revoked sources. Prototype with deterministic fixture responses and bundled audio. Label mock sessions and keep the microphone off during fixture playback.

### Feed, goals and connections

Intel card records include editorial category, title, summary, source URL, publication timestamp, rights-aware image attribution, audio reference, and role-based relevance. Keep playback progress, bookmarks and topic preferences per account. Use native sharing for permitted material and prevent sharing private employer content unless explicitly authorized. Distinguish fixtures, external reporting, approved company information and interpretation. Reuse the session controller for “Ask about this” with a scoped article reference.

A conversational goal draft captures objective, measurable milestones, action steps, review intervals and evidence criteria. Keep personal development goals and organizational sales targets distinct in the model and UI. Support representative correction, explicit approval, verified progress events, roleplay, reflection and inclusion in later briefings.

The native connector sheet resolves connection status from the provider adapter and separates permission grants from synchronization controls. Show disconnected, connecting, authorized, needs attention and mock states as appropriate. Disconnect revokes access and invalidates context derived from the grant. Represent the last successful sync and any error separately. Initial email access is read-only.

### Agent display name

Show an optional “Name your agent” step after successful sign-in, with a skip action and “Field” fallback. Trim and validate user input, persist it per tenant and representative, and support rename and reset in Settings. Existing accounts should reach the app without a blocking migration. Use the display name in Talk and session status. Treat the name as user text and keep it out of policy, authorization and routing identifiers.

### Visual reference decisions

Keep source-linked proactive recommendations apart from stable assistant shortcuts. Preserve the active playback indicator while the user scrolls, and keep audio focus distinct from approval. In Brief, present a concise spoken digest and ordered priorities with traceable source types. In Intel, use an editorial card with source, publication date and relevance, with a scoped handoff to Talk. In Coach, move from conversational goal intake to review and approval, then track evidence and retain a route back to the active goal. Native connector rows show employee email permissions and sync separately and require a valid revocable grant. The Super Ivy footage supplies observed UI transitions and controls. Use fixtures to validate our own state contracts.

## v0.5.0 transcription and coaching implementation record

The processing worker treats transcription, analysis and speech as resumable stages. Transcript and analysis are persisted before advancing; timeout/provider failure leaves a durable retry state. A text-to-speech failure is represented as `speech_retryable`, retaining transcript, classification and evidence so retry does not call transcription or analysis again. Stages re-check the server processing authorization gate. Gemini generation uses a 45-second request deadline and bounded retries with backoff for provider 503/429 responses. A timed-out POST is distinguished from a provider HTTP status.

Analysis output requires an evidence-grounded title and summary, outcome, independent training relevance, validated coaching categories, strengths, weaknesses, objections, leads, callbacks, recommended actions and evidence moments. Evidence quotes must occur in the transcript, and time ranges must intersect the corresponding transcript segment and stay within the source duration. Moments include confidence and positive/improvement classification. Unsupported product facts and customer claims are rejected. User corrections/manual renaming remain unimplemented.

### Local transcription benchmark (synthetic only)

Host measurement: 16 logical Xeon E5620 CPU cores at 2.4 GHz, SSE4.1/4.2 and no AVX/AVX2/FMA, 47 GiB RAM and about 73 GiB free disk at the time. A 36.32-second Piper-generated English role-play was transcribed with `faster-whisper tiny.en`, CPU int8, two CPU threads, one worker and beam size 1. One warm run measured 1.394 seconds model load, 8.997 seconds transcription, 10.391 seconds total, 334.6 MiB peak process RSS, English probability 1.0 and 3.7% word error rate against the known synthetic script. This is one short benchmark, not a noisy-field or long-recording evaluation. It produced timestamped segments but no speaker separation; segment speakers remain `Unknown`.

The runner is `backend/intelligence/local_whisper.py`, wrapped by `backend/intelligence/local-whisper.mjs`. It accepts audio through stdin, writes a mode-restricted temporary file, uses local model files only, and deletes the temp file in `finally`. Startup removes only old, owned regular files with its dedicated prefix. CPU threads are bounded to 1–4, worker address space to 1–4 GiB (2 GiB configured for the benchmark), runtime to 1–900 seconds, and input to 100 MiB. The model path must be absolute and preinstalled; model download is disabled inside the worker. The post-limit Node adapter run also passed: 7 segments, unknown speakers, 7.487 seconds inference and 316 MiB peak RSS under the 2 GiB address-space ceiling. `backend/intelligence/requirements-local-whisper.txt` pins the isolated Python runtime dependencies; weights stay operator-managed outside Git and APKs.

An `ollama qwen3:4b` constrained synthetic analysis timed out at 240 seconds; a distinct minimal request timed out at 60 seconds. The model was unloaded afterward; 14B was not run. Local LLM reasoning is not selected for this host.

### Gemini diagnostic outcome

Earlier authenticated model discovery returned 49 models advertising `generateContent`. A bounded 20-second minimal `gemini-3.8-flash` POST timed out without an HTTP response. Previous synthetic audio and structured coaching calls also timed out at 45 seconds. Model-list authentication and GET worked; generation POST returned no status/body, so evidence cannot distinguish POST-path network stall, provider stall, account quota or service health. No 401, 404, 429 or 5xx was returned by this probe. The probe was not repeated. No service was activated and no recording was submitted.

The minimal text diagnostic used a model whose standard API listing currently indicates free-tier input/output for eligible accounts; request content was synthetic and did not use grounding. Account model access, quotas and data-use terms remain subject to current Google account conditions. No billing was enabled. See [Google Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing/).

### Actual verification boundaries

- Verified: local Whisper inference on short synthetic speech; Node-to-Python adapter output; mocked backend job persistence, schema validation, account isolation, authorization, retries and no-fabrication failure behavior; mocked original-audio range player lifecycle.
- Historical provider smoke: R2 synthetic object upload/read-back/checksum/signed URL/deletion, ElevenLabs River synthetic speech, and LiveKit scoped token with publishing disabled passed in the prior v0.4 pass. Not repeated here.
- Not verified: live Gemini transcription/analysis, a complete R2→Gemini→ElevenLabs pipeline, running backend service, mobile upload to that service, secure mobile playback of a generated debrief, noisy-field transcription accuracy, speaker diarization, or physical-device snippet seeking.

`faster-whisper` 1.2.1 with PyAV 19 failed in the temporary benchmark because that PyAV version removed a parameter the runner calls. Pinning PyAV 15.1.0 resolved the compatibility issue. A temporary Piper voice generated only a synthetic benchmark fixture; it is not an Ari production voice and no Piper runtime or model is included in the application.
