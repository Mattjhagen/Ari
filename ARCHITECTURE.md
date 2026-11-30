# MMG Field architecture

## v0.8 inference policy

Commercial inference is cloud-only. The R510 runs Ari API/orchestration and tests; it is not a production reasoning host. No additional Ollama/LLM benchmarks or model downloads are planned. The last measured Qwen3 0.6B trial was slow and returned invalid/unsupported structured coaching; its cached model is not used by Ari's processing path. The old Ollama adapter may remain in source for historical compatibility, but it is not an approved provider or release path.

Provider selection is explicit and server-side. OpenAI/Gemini/Groq/Together/Fireworks are reasoning candidates; OpenAI/Gemini/Deepgram are transcription candidates; ElevenLabs is TTS. A named provider is not evidence of credentials, approval or integration success. No implicit cross-provider fallback. Cloud data-class authorization is checked before every provider call. Record provider/model, elapsed time, retry status and usage when returned. Unknown costs remain null/unpriced until a reviewed rate card is configured.

## Ari v0.7 enterprise and platform boundary

The app remains one shared Expo/React Native shell. See `CROSS-PLATFORM-STANDARD.md`, `RESPONSIVE-DESIGN-STANDARD.md`, `CLOUD-PORTABILITY-STANDARD.md`, `ENTERPRISE-ARCHITECTURE.md`, and `MULTI-TENANCY-STANDARD.md` for target contracts and limitations. The R510 backend is a private development deployment using filesystem/JSON and process-local state; it is not horizontally scalable or commercially licensed. No PostgreSQL cutover, container deployment, organization membership or entitlement enforcement is claimed in v0.7.0.

Private text conversation source uses encrypted account-scoped files behind authenticated API methods. Its locks are process-local, and its encryption key derives from the API-token secret; key rotation needs versioned data-key design before production. The current live backend is not restarted for this source change. See the v0.7 handoff for the build/runtime boundary.

Ari (MMG Field) is an independent React Native + Expo + TypeScript application. It has a native shell and a synthetic-only audio pipeline under development; live customer processing remains disabled.

## Runtime layers

```text
Expo Router shell
  ├─ Bootstrap state machine (always renders a recoverable screen)
  ├─ Primary navigation (Today, Intel, Coaching, Settings)
  ├─ Today → History hub (Conversations, Recordings, Activity)
  ├─ SQLite local store (schema migrations + account-scoped rows)
  ├─ SecureStore session, API-token and AES key boundary
  └─ Encrypted audio queue and authenticated retry coordinator

Backend (not deployed): loopback Node API :8787 → authorization → persistent JSON jobs
  ├─ private R2 adapter → read-back checksum verification and expiring signed reads
  ├─ Gemini adapter → validated transcript and evidence-grounded coaching
  └─ ElevenLabs adapter → server-approved voice and private debrief audio
```

## Bootstrap contract

`initializing → migrating_database → restoring_session → signed_out | authenticated | offline_limited | recoverable_error`.

Every state has visible UI. Remote config is advisory and cannot grant permissions. The app ships with a safe default config and only accepts a validated cached config.

## Local data

SQLite stores migrations, profile/config cache, work sessions, activity events, outbox entries and account-scoped recording metadata. Session material and per-account AES keys are stored in SecureStore. Finalized audio is encrypted and verified before entering the durable local upload queue. Expo Audio SDK 54 captures to its app-private cache path while recording; the configured local queue is bounded at 512 MiB with a 32 MiB reserve. The active capture is therefore plaintext within private app storage until finalization, and an OS cache eviction during an unexpected process death remains a recovery limitation.

## Reference-informed decisions

- Super Ivy: modular workflows and an expressive assistant surface, implemented originally here.
- Siro: Expo/Hermes-friendly cross-platform foundation and non-blocking update concepts.
- Pronto: separate durable writes from realtime delivery; realtime is never authoritative.
- Flipboard: bundled defaults and configuration-driven startup resilience.

Observed bundle inventories are evidence of presence, not proof of runtime behavior.

## Phase 1.5 interaction boundary

`MotionProvider` is mounted once below the root shell and owns the only Accelerometer subscription. It waits for the system reduced-motion preference, checks sensor availability, serializes start/stop races with a generation token, removes the listener on background/unmount, and resets shared parallax values when disabled. `GoldParticleBackground` and `ParticleOrb` consume the same shared values; both cancel Reanimated loops when inactive, reduced, or preference state is not ready.

Ambient rendering stays above bootstrap/auth/tab content through the root transparent shell. The orb is a deterministic Fibonacci-sphere point cloud projected with depth shading in native `react-native-svg` and animated with Reanimated. Ambient count adapts to viewport area and the persisted low/medium/high intensity setting; this is a density heuristic, not a device benchmark.

Appearance storage is validated on read, serialized through a write queue, and rolls back failed writes while exposing a recoverable error. Switches are native `Switch` controls with accessible labels and state.

## Navigation and history

The four primary destinations are Today, Intel, Coaching and Settings. Activity is a section in the dedicated History hub opened from Today’s clock. History uses a safe-area-aware header and persistent horizontal pill navigation for Conversations, Recordings and Activity; Conversations is the entry selection. Only the selected section is visible, each section retains its scroll state, and section changes pause the root-owned player through its lifecycle API without releasing it. Search filters locally available recordings/activity. Existing account-scoped SQLite events and recordings are read in place and are not rewritten or discarded. History separates private Ari conversations, employer-authorized sales recordings and work activity. Private conversation history is future durable account-scoped functionality and is never populated with fixtures. Long-term personal memory is separate, linked only through explicit authorized context and user controls. Intel presents an honest empty state until real attributable sources are connected.

## Audio playback ownership

The root `AudioPlaybackProvider` is the sole owner of one Expo Audio hook-managed player. Feature components own playback requests by stable account/session keys, not native player objects. Request resolution is abortable, generation-checked before native calls, and invalidated when an owner unmounts or navigation changes. Feature teardown may cancel pending work and request an owner-scoped pause while the root remains mounted; provider teardown never calls `pause`, `remove`, `release`, `replace` or `seekTo` on the hook-managed object. Expo's hook owns native release. Unit regressions simulate `ERR_USING_RELEASED_SHARED_OBJECT`; physical navigation-loop acceptance remains a separate device gate.

## Adaptive appearance direction

Light, Dark and System appearance is implemented in `AppearanceProvider` with validated SecureStore preferences, live `useColorScheme` updates, semantic tokens, native status/navigation bar updates, onboarding previews, outdoor contrast and reduced motion. Source tests cover token contrast and preference handling. Screen-by-screen accessibility, sunlight and active-audio acceptance remain device gates; the appearance provider must not own or remount native recorder/player objects.

## Recording ownership and background capture

The Today route keeps one hook-managed Expo Audio recorder mounted across Ari's internal tabs. The synthetic recording boundary requires explicit role-play consent and microphone authorization. `audioSessionController` grants exclusive microphone ownership; `RecordingStateGate` serializes starts/finalization; user stop is only called after the confirmation dialog, while OS interruption and bounded-duration finalization are explicit system paths. AppState backgrounding writes a metadata checkpoint and does not request recorder stop.

Expo Audio SDK 54's config plugin enables background recording, declares Android microphone foreground-service permissions, and merges the native `AudioRecordingService`. That dependency service exposes an ongoing notification that opens Ari and has a deliberate Stop action; notification text is currently generic and does not show Ari's elapsed duration. Android, iOS interruption, route switching, calls, screen-off, notification action and process-recovery behavior still require physical verification. iOS plist background audio is configured by the same plugin, but its acceptance remains deferred. Force-stop/OS process termination cannot be promised to continue capturing; recovery only succeeds if the native recording file and checkpoint survive.

The current recording bound remains 10 minutes with a 14 MiB Android file-size cap aligned below the backend's default 15 MiB single-request limit. Longer calls require a coordinated bounded segment/resumable-upload contract and server-side matching limits; simply raising the duration would break the upload bound.

Upload, retry, retryable local deletion and acknowledged-file cleanup operations now serialize per account/recording key to avoid deletion-versus-upload races within the mobile process. This is an in-process coordination guarantee; server job ownership and cancellation remain authoritative for cloud operations.

## Shared intelligence engine

Talk, Actions, Brief, Intel and Coach will consume authorized context from one engine. The modular workflows, connector grants, approval boundaries and prospective data schemas are specified in [Intelligence architecture](INTELLIGENCE-ARCHITECTURE.md).

## Phase 2 cloud intelligence boundary

New native recordings require an explicit synthetic role-play confirmation. Audio is encrypted with per-account AES-256-GCM keys in SecureStore, with account and recording identifiers bound as AAD. The v2 SQLite migration marks pre-v0.3 sessions `unverified`; the queue will not upload those legacy sessions.

The Android client stores the backend URL and short-lived API token in SecureStore. The API validates an HMAC token, expiry, audience, scope and token ID; account scope comes from its subject. A server-configured revocation list is checked on every request. Synthetic upload requires a synthetic token scope, approved account allowlist and server enable switch; a client header alone cannot authorize work. Live processing requires separate server authorization, and startup currently rejects live-enabled configuration. Account request limits, upload limits and recording metadata bounds are enforced. API binds only to loopback; remote proxy/tunnel access requires separate approval.

The mobile queue serializes foreground/network retries, bounds local storage and duration, encrypts finalized audio with per-account AES-256-GCM, hashes upload content with SHA-256 and checks the receipt. Encryption uses a temporary incomplete file, verifies decryption before final rename, and removes source plaintext only after success. On encryption failure it removes staged plaintext and retains session metadata with an error state. Expo Audio still creates a temporary plaintext source while capture is active; a native encrypted streaming writer is a remaining security improvement. Startup cleanup removes only Ari-derived temporary cache files and incomplete Ari encryption writes, never arbitrary files.

Backend jobs are atomically replaced JSON records under external `ARI_JOB_DIRECTORY`, with mode 0700 directories and mode 0600 files. Startup recovery and retries filter through current authorization. Provider calls recheck authorization before each stage. Gemini uses configured callable candidates and bounded 503 retries; known account-unavailable identifiers are excluded. Transcript segments, timestamps, quote evidence, leads, callbacks and coaching are validated before persistence. River synthesis occurs only after real analysis succeeds and generated audio is stored with an R2 checksum. Signed playback links expire after three minutes. Deletion removes cloud objects and job content; retention cleanup runs every six hours. JSON persistence is a single-host file queue, not a multi-instance transactional database.

Local demo authentication alone is not cloud authorization. The app requires an account-matching eight-hour token minted on the backend. Provider credentials are loaded only from protected backend configuration. The API will not start without `ARI_API_TOKEN_SECRET` (at least 32 characters), an external private job directory, synthetic processing enablement and an explicitly approved development account; it also refuses live-enabled startup. No provider keys are in Expo public configuration.

### Current v0.3 boundaries

- API, worker, queue, Settings panel, onboarding voice selector, voice registry and preview cache have automated test coverage; this is not live pipeline acceptance.
- Gemini discovery found 49 `generateContent` candidates. Configured `gemini-2.5-flash` returned HTTP 404: provider said it was no longer available to new users. Minimal requests to suggested newer IDs timed out. No callable model or live transcript/coaching is verified.
- v0.3.1 uses Android versionCode 9 and keeps package `com.mmg.field.dev`; verify signer continuity against archived v0.3.0 after build.
- R510 service deployment, token provisioning, HTTPS approval, a callable Gemini model, physical upload/recovery/playback and real synthetic end-to-end processing remain open.

## v0.5.0 Conversation Intelligence source pass

The local SQLite recording metadata schema is version 4. It adds generated title, conversation outcome, independently assessed training relevance, category list, detected language and transcription/analysis provider provenance. Existing rows migrate additively; source audio and prior recording identifiers are preserved. Processing jobs retain transcript and analysis between stages so a failed speech synthesis retry does not repeat successful inference.

Backend provider ports separate transcription from conversation analysis. Gemini remains the structured analysis adapter; an optional offline `faster-whisper` adapter supplies transcript text, relative timestamp segments, language, processing duration and model provenance. Speaker identity is `Unknown` because this Whisper model does not diarize. A synthesis failure leaves text analysis intact in `speech_retryable` state for a speech-only retry.

All AI title/classification fields are persisted with the original account-scoped recording. Analysis evidence must quote transcript text and overlap a transcript segment; its end time must stay within recording duration. History surfaces actual generated titles/classification and can seek the centralized root-owned player to a validated original-audio range. Range operations serialize replacement/seek/play and stop at the requested end time. Daily Debrief reports only locally dated recordings with persisted analyses; it does not estimate unrecorded activity.

This remains a source integration milestone. The backend is not activated, synthetic account authorization is absent in protected configuration, the client cannot reach a deployed processing service, and there is no end-to-end device-to-provider proof. Active capture remains Expo Audio’s private-cache recording followed by encryption at finalization; the transcription runner’s temporary file is private and deleted in `finally`, with stale owned-temp cleanup as a crash fallback.

## v0.6 Intel research architecture

The research boundary is provider/source independent: a curated JSON registry defines publisher, HTTPS feed URL, exact allowed hosts, topics and categories. RSS/Atom source retrieval is server-side and authenticated Intel API output carries attributable metadata only. `safe-fetch.mjs` resolves every source before connection, rejects non-public addresses, pins the validated DNS results for HTTPS requests, bounds redirects to the configured allowlist, enforces request deadlines and response byte caps, and never fetches an arbitrary client URL. Feed parsing rejects DTD/entity declarations, normalizes safe canonical story URLs, validates dates, bounds text, and accepts images only from explicitly allowed source hosts. Article content is untrusted data and is never treated as instructions.

The shared public article cache is separate from per-account preferences/actions. Account state is keyed by a one-way account hash and persists topics, followed publishers, saved article IDs, feedback, timezone and optional briefing schedule. SQLite on mobile separately caches validated articles/preferences and pending user actions for offline display/retry. Preferences are sent only to Ari's authenticated backend, not to public feed publishers. Ranking is a deterministic calculation from explicit preferences, freshness, source and actions; the API identifies the method and must not describe it as generative AI.

The authenticated Intel API provides source status, feed, preferences, article detail, refresh and save/feedback/follow-topic actions. Article detail preserves publisher, canonical URL, publication date and feed description; AI summary remains `unavailable` unless real attributable analysis is implemented. Native source navigation is available without AI. Feed refresh is server-side and bounded. Daily schedule primitives use a timezone/local-date idempotency key and serialized state writes, but no unattended worker is enabled; scheduling remains dormant until operator deployment authorization.

Production research search, article-page scraping, summary generation, article-aware AI chat, spoken news, local news ingestion, official enterprise news, overnight scheduling execution and push notifications are not implemented. Gemini generation and bounded local Ollama reasoning both timed out without usable output. Do not infer those capabilities from an adapter or UI foundation. See v0.6 evidence in `PROGRESS.md`, `ACCEPTANCE.md` and `ROADMAP.md`.
# Ari v0.8 provider request safety

- Runtime AI inference is cloud-only. Runtime provider construction accepts Gemini for transcription and Gemini/OpenAI for reasoning; local Whisper and Ollama source/test artifacts are not selectable or wired into it.
- `ARI_CLOUD_PROVIDER_CALLS_ENABLED` defaults false. Even when true, a provider must also be present in `ARI_AUTHORIZED_CLOUD_PROVIDERS`, have a configured server credential/model, and be the selected task adapter. No provider fallback is automatic.
- Gemini timeout, output token count and fallback list are bounded. Job provenance records provider request count and returned usage; costs remain unpriced unless a reviewed rate card exists. There is not yet an aggregate tenant spend ledger or monetary hard cap.
- `GET /v1/intelligence/capabilities` requires the `intelligence:read` scope and reveals only adapter/configuration/authorization metadata; it does not ping providers or report unverified health as healthy.
- `npm run provider:smoke` requires a distinct explicit authorization flag and provider allowlist before network operations. Credentials in an environment file are not consent to use them.
