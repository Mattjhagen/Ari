# Ari product roadmap

## Ari AI v0.8.0 — active milestone (2026-11-29)

Target a verified synthetic cloud-intelligence vertical slice: authorized recording → cloud transcription → structured evidence-grounded reasoning/coaching → original audio evidence → optional authorized TTS → persistent history. The gate is not complete based on adapters, fixture responses or APK compilation.

- **Permanent inference decision:** reasoning and transcription use explicitly authorized cloud providers. R510 is backend/orchestration/testing infrastructure, not an inference server. Runtime rejects local inference; do not benchmark/download language models. Preview 1's local Whisper result remains historical fixture evidence only.
- Provider targets include OpenAI, Gemini, Groq, Together AI, Fireworks AI, Deepgram and ElevenLabs. This is not a statement that credentials, approval, integration, or availability exist. Implement only required adapters. Provider selection is explicit by task and data class; no silent fallback.
- Gemini has prior timeout/HTTP 503 results. OpenAI Responses adapter has mock coverage but no live credential/request/result verified. No provider cost or account budget is authorized yet; no live billable test.
- Persist successful job stages and sanitized provider/model/latency/status/usage provenance. Unavailable cost remains null/unpriced. Never fabricate an analysis, transcript, evidence, title, or debrief to mask provider failure.
- Official Ari Ai star icon and display name are source-configured for build 0.8.0/versionCode 17. Retain orb, package, signer, data and prior APKs; device verification remains pending.
- Preserve existing recording, Intel, responsive, cross-platform and licensing boundaries. No live customer audio, new paid services, production activation, external service exposure, or website/legacy changes.

### Preview 2 implementation focus

- Provider capability catalog reports adapter support separately from credentials, task selection, request authorization and live health. An authenticated capabilities endpoint reveals no secret or model identifier.
- Cloud requests require both `ARI_CLOUD_PROVIDER_CALLS_ENABLED=true` and a provider-specific allowlist; provider smoke additionally requires an explicit smoke authorization. Both controls remain disabled in the protected development configuration.
- Gemini request output, timeout and fallback count are bounded; provider attempts retain returned token/audio usage and provider request counts, with cost left unpriced absent an approved rate card.
- Configure only server-side credentials for an adapter that exists. Do not enable calls or run smoke tests until provider terms/credits and a per-test usage limit are approved. Current provider keys do not imply that approval.
- Preview 2 remains partial unless actual authorized cloud transcription and reasoning, validated evidence, persistence and Pixel review all pass together.

### Acceptance gate

- [ ] Bounded live cloud reasoning request returns valid output and passes transcript/evidence validation.
- [ ] Authorized cloud STT transcribes synthetic audio with validated timestamps and provenance.
- [ ] Persistent job completes the real synthetic transcript→coaching→evidence→playback flow; earlier stages survive downstream failure.
- [ ] Usage/retry/cancellation/account isolation and authorization tests pass.
- [ ] Pixel verifies workflow, Ari Ai icon/name, package/signature continuity, recording and existing data.
- [ ] Unique versioned APK, checksum and sanitized handoff archived. No publishing without approval.

The exact current evidence and unmet gates are recorded in `PROGRESS.md` and `ACCEPTANCE.md`.

## Ari AI v0.8.0 — current milestone (2026-11-29)

**Goal:** establish an actual authorized cloud reasoning/transcription pathway and demonstrate one synthetic recording → transcript → structured, evidence-grounded coaching → original evidence playback → spoken coaching result. Do not call this gate complete based on adapters, fixture results or compilation.

- Cloud inference is the permanent commercial direction. R510 remains backend/orchestration/testing, not LLM inference. Stop Ollama/local LLM benchmark work and do not download further models. OpenAI, Gemini, Groq, Together AI, Fireworks AI, Deepgram and ElevenLabs are provider targets only; each needs an explicitly selected adapter, authorized credential, bounded health check, usage recording and data-class policy before use.
- Preserve Gemini as optional. It has had generation timeouts/503s; no model listing is proof of working generation. OpenAI adapter source and mocked tests exist; no OpenAI credential or live result is currently verified. Do not incur charges without explicit approval.
- Preserve local Whisper evidence as a development-only synthetic transcription test, not an accepted commercial path. The cloud STT adapter and provider authorization remain an acceptance gate.
- Record provider/model, stage latency, attempts, token/audio usage and known cost. Unknown rates are `unpriced`; no automatic overage or charge. Persist good upstream stages across later provider failure.
- Complete private conversational AI only with real provider output; preserve encrypted account-scoped conversations and honest unavailable/retry states. Keep personal and employer work data separate.
- Apply official Ari Ai star icon/launcher label while retaining the interactive particle orb and package/signing/data continuity. Physical branding review follows APK build/install.
- Continue responsive, cross-platform and commercial architecture work within the current milestone; no production licensing, paid services, production deployment or customer audio.

### v0.8.0 acceptance state

- [ ] One authorized cloud text reasoning request completes with a bounded latency and validated evidence/JSON output.
- [ ] One authorized cloud transcription of synthetic audio yields accurate transcript and validated timestamps, with model provenance.
- [ ] Persistent authorized processing job completes with transcript-grounded title/classification/coaching/evidence, secure audio references, original snippet playback, optional authorized speech, and History reopen on Pixel.
- [ ] Provider retries, cancellation, usage provenance, cost safeguards, account isolation and failure recovery pass automated and integration checks.
- [ ] Branding/package/signer/build artifact are verified and release artifacts archived without replacing earlier versions.

Current blocker: Gemini has returned timeouts and HTTP 503; local Qwen3 0.6B was measured unsuitable (133.4s and invalid structured coaching); OpenAI source adapter is mocked-only pending explicit authorization/credentials. Actual live cloud intelligence acceptance remains unmet.

## Permanent commercial licensing and activation roadmap

Ari's commercial model uses server-authoritative account/organization membership and subscription entitlements. Preserve the explicitly authorized development account; development auth is not production licensing. Full target design is in `LICENSING-ARCHITECTURE.md`, `SUBSCRIPTION-ENTITLEMENTS.md`, `ACTIVATION-WORKFLOW.md`, `BILLING-ARCHITECTURE.md` and `ENTERPRISE-ARCHITECTURE.md`.

- **Current v0.7.0:** document boundaries and acceptance only. Do not interrupt current private AI, Intel imagery, responsive or cross-platform work. No owner console, commercial activation, trial, checkout, production entitlement enforcement or client bypass is activated.
- **Licensing foundation, after current milestone:** plan versioned PostgreSQL schema and non-destructive JSON migration; implement organization memberships, policy-based entitlements, audit and authz checks with synthetic tenant-isolation tests.
- **Activation:** implement hashed one-time/bulk invitations, transactional seat allocation, verified organization trial eligibility/expiry/review/owner extension, mobile key and website PKCE activation, revocation, and retained privacy/export/deletion access after expiry.
- **Commercial operations, separate approval:** finalize pricing and mobile store policy; add provider-neutral billing (Stripe candidate), signed idempotent webhook processing, usage metering/quotas, invoicing/PO paths and audited owner console. No purchases before explicit authorization.
- **Offline access:** only introduce bounded server-signed entitlements following security review; define clock rollback/revocation limitations. Reinstall never renews a trial.

Acceptance must cover direct API access without entitlement, manipulated local state, reinstall, device clock changes, repeat trial, key revocation/duplication, concurrent seat redemption, expired subscription, invalid/replayed payment event, cross-organization activation, altered offline grants, unauthorized owner action, employee departure and data preservation.

This is the approved product direction. Current checkpoint is Ari v0.7.0 Preview 1 (partial). Reasoning, complete conversation intelligence, authorized image reuse, full responsive matrix, iOS verification, portability deployment and commercial licensing remain incomplete. Background recording and notification presence were confirmed on an earlier v0.4 Pixel build; do not infer current-build acceptance. No real customer processing, production service activation or paid provider usage is authorized.

## Phase 1 — v0.3.1 security and cloud integration hardening (active)

- [x] Preserve v0.3.0 signed APK before changing native build output.
- [x] Gate synthetic uploads, scheduling, recovery, retries and provider calls on backend authorization; require an approved development identity and scoped token.
- [x] Add token expiry, revocation foundation, API request/upload limits, metadata validation and account-scoped storage keys.
- [x] Bound recording duration, upload size and local queue; encrypt finalized local audio; retain interrupted metadata and avoid upload on encryption failure.
- [x] Prepare isolated loopback service configuration, persistent job storage contract and operator runbook. No service or externally reachable endpoint was activated.
- [x] Remove configured Gemini model IDs the provider explicitly identified as unavailable.
- [x] Build Android v0.3.1/versionCode 9 and run source checks.
- [ ] Verify a callable Gemini model and complete a real synthetic audio-to-coaching-to-speech pipeline.
- [ ] Operator prepares dedicated Ari identity, secret, protected environment and persistent data directory; review before start.
- [ ] Physical-device v0.3.1 upload, interruption, playback, retention and deletion acceptance.
- [ ] Only after synthetic acceptance, request separate security/privacy approval before considering live customer processing.

### v0.3.1 release gate

Require actual provider responses in a complete synthetic pipeline, service security review, recovery/isolation checks, physical device validation and APK/source association. Model discovery and mocked tests do not meet this gate.

## Phase 1.5 — native visual acceptance and audio lifecycle P0

Primary navigation is Today, Intel, Coaching and Settings. The Today clock opens History; existing Activity records and recordings live there unchanged. Keep Ari identity, centered particle sphere, Today-only ambient field and accessibility. The Intel source feed now retrieves real attributable public stories in source; personalized AI features and physical-device acceptance remain pending. Source-level navigation tests do not replace Pixel acceptance.

### Unified History hub (incremental, after crash acceptance)

- Use a safe-area-aware header with gold back arrow, bold History title and upper-right search. Use horizontal pill tabs for Conversations, Recordings and Activity; Conversations is selected on entry. Highlight selection with a thin muted-gold outline and gold text, keep inactive pills neutral, use subtle transitions/haptics and retain independent scroll state. Search the currently available local section only.
- Conversations: durable private voice/text history, resume with original context, generated titles, chronological grouping, search, pin, rename, archive, delete and start-new. Do not seed fabricated conversations.
- Until private conversations exist, use an honest empty state and an outlined New conversation control that clearly explains unavailability and does not fabricate a session or expose nonfunctional controls. Future conversation rows may show title, timestamp, chat icon and authorized overflow actions.
- Recordings: existing authorized work sessions with original audio, transcript, coaching debrief, processing state and synchronization/retry status.
- Activity: recent work events, follow-ups, completed tasks, reminders and relevant history.
- Keep private conversation history and employer-authorized recordings strictly separated in authorization, storage, display and retention. Long-term personal memory is a separate user-controlled system, interoperable only through explicit authorized context. Cross-device continuity requires authenticated identity and a secure sync backend; local persistence alone does not provide it.

## Phase 2 — v0.4.0 recording reliability and conversation intelligence (source milestone delivered; device follow-up open)

- **v0.3.3 adaptive appearance:** Light, Dark and System (default) follow OS changes without restart. Onboarding includes interactive previews with immediate application; Settings exposes all modes, optional high-contrast outdoor mode and reduced motion. Persist locally; later sync authenticated preferences. Central semantic tokens apply across all app surfaces, status/navigation bars and controls. Dark retains OLED black/white/muted gold/amethyst; Light uses soft white/near-black/darker gold/deeper purple. Adapt particle contrast; meet WCAG AA, dynamic type and non-color-only state. Switching theme must not remount recording or playback owners. Release acceptance includes every primary destination and History section in all modes.
- OLED black, white, graphite, restrained gold and amethyst; elegant type, negative space, outlined rounded controls, native transitions, subtle haptics and original orb treatments. Keep standard buttons black/white with thin gold outline; use the animated black circular orb for significant interactions; avoid large solid yellow buttons.
- Resumable animated onboarding: cinematic introduction; secure sign-in boundary; preferred name; optional Ari name; voice and preview; personal/professional interests and goals; permission education; privacy/recording consent; schedule; notification preferences; optional introductory conversation; transition into Today. Save progress and allow optional personalization to be skipped.
- Give every OS permission its own explanation before prompting: why, feature benefit, use, optionality and later controls. Cover microphone, notifications, background audio, Bluetooth, location, calendar, memory consent and future work email only when an implemented feature needs it. Distinguish OS permissions, Ari consent, system capabilities and external account grants. Handle denial without repeated prompts.
- Implement Android microphone foreground service and iOS background-audio architecture. Recording should survive lock/background/app switching/offline use where OS support permits; retain visible system/app indicators and handle calls/audio focus, Bluetooth routing, storage pressure, process death and connectivity. Do not promise recovery after force-stop or OS termination.
- A deliberate start tap may begin only authorized recording. Ordinary taps must not stop it; use hold-to-stop or confirmation and a persistent Android notification with an explicit end action. Physically test screen-off recording.
- Use provider-independent MMG authentication. SSO vendor is unknown; do not assume one or collect production employee credentials through development forms.

### v0.4.0 execution and acceptance detail

- Expo Audio SDK 54 config enables Android microphone foreground service and iOS audio background mode. The Android notification currently opens Ari and offers Stop; its text is still generic and has no elapsed-time counter. Verify native behavior on device before release.
- Preserve app-scoped recorder ownership across internal tabs and theme changes. In-app stop requires explicit confirmation; duplicate start/finalize operations are serialized. AppState backgrounding saves a metadata checkpoint and does not call stop.
- Keep the current 10-minute and 14 MiB bounds aligned with the API's 15 MiB default. Android capture currently writes under Expo Audio's cache path, so durable app-files storage and longer-session chunk/resume semantics remain explicit gaps. Do not raise one limit without designing the matching others.
- Serialize local upload/retry/delete/ack cleanup for each account and recording. Test cancellation, checksum, server acknowledgement and account isolation; keep the encrypted original until verification.
- Add actual provider-backed transcription and typed, timestamp-validated classifications/training moments/coaching. Leave transcript/title/coaching absent when provider calls fail; never replace errors with sample results.
- Sequence coaching narration and original-audio ranges under one playback owner. Confirm all ranges are within the persisted recording duration.
- Preview 1 target requires version 0.4.0 / Android versionCode 13, a unique non-overwriting APK archive, checksum, sanitized version-specific handoff, full automated checks and actual build metadata. Do not claim physical acceptance until the approved device checklist is executed.

## Phase 3 — v0.5.0 personal intelligence

- Add private AI conversation separate from sales recording and team PTT. Help representatives reflect on work, discuss professional challenges, practice objection handling, roleplay, set goals, organize commitments, prepare callbacks and learn.
- Central microphone ownership states: idle, sales recording, private AI conversation, team transmission, team receiving, coaching playback, interrupted and processing. Require deliberate transitions; never route customer audio to PTT.
- Account-scoped memory categories: preferences, personal/professional interests, goals, commitments, reminders, learning objectives, coaching insights and important context. Track provenance, recency, confidence and observed-versus-inferred status. Provide review/correction/disable/delete. Do not retain sensitive inferred traits without consent; personal memory/conversation is not manager-visible by default.
- Durable event-driven/server-scheduled notifications: morning brief, end-of-day reflection, check-ins, goals, commitments/reminders, callbacks, industry news, manager/team updates, approved promotions, incentive changes, verified commissions, calendar items, territory changes and coaching insights.
- Use Expo Notifications with FCM/APNs as appropriate. Add categories, quiet hours, work schedule/timezone, frequency caps, relevance ranking, deduplication, priority, deep links, history, privacy-safe lock screen previews and suppression during active recording. Never fabricate official company information.

## Phase 4 — v0.6.0 Ari Intel

- The Intel navigation destination and first curated public-source feed are implemented in source. Build further personalized Dreambeans-inspired research with Flipboard-style editorial presentation: industry news, sales education, product knowledge, approved promotions, competitive developments, manager announcements, territory and personal interests.
- Authorized signals may include explicit interests, consented assistant context, professional goals, coaching objectives, generalized learning topics, role/territory, saved articles and feedback. Never send customer identity, raw private transcript or sensitive conversation details to news search; use minimal privacy-preserving topics.
- Feed sections may include For You, Your Industry, Technology, Sales and Leadership, Local Market and Personal Interests. Cards retain publisher, canonical URL, publication date and rights-aware image attribution.
- Actions: read original, listen with Ari, ask Ari, explain relevance, apply knowledge, follow topic, save and mark not interested. Clearly separate generated summary from original reporting and use the selected available voice for audio.
- Scheduled research retrieves real trustworthy articles, deduplicates and ranks by freshness/quality/relevance, creates attributed summaries and optional spoken morning/end-of-shift briefs. Never invent current news/pricing/company policy. Respect publisher rights; expose personalization controls and reset.

## Phase 5 — v0.7.0 Ari Connect

- Evolve Today into horizontally swipeable pages: gold recording orb, then purple-accented PTT orb. Provide accessible alternate buttons. Swipes only navigate; they never start/stop audio.
- Genuine native LiveKit/WebRTC PTT for authorized organization/district/team rooms. Hold requests floor; publish starts only after server grant; release stops immediately. Show membership/current speaker; provide original connection/transmission cues, Bluetooth routing, reconnect handling, stale-audio prevention and background receiving only where supported.
- Central arbiter blocks transmission during sales recording and suppresses incoming team audio that could contaminate it. PTT is not recorded by default; never automatically transmit microphone audio.
- Separate contracts for membership, district channels, media tokens, floor control, messaging and notifications. Durable team communications include authorized channels, DMs, announcements, attachments, threads, reactions, delivery state and notifications.

## Phase 6 — enterprise integration

- Confirm actual MMG SSO, roles, organization/district permissions and territory assignment; do not invent requirements.
- Add least-privilege CRM, leads, callbacks, calendar, employee email, approved promotions, commissions, QuickBooks, manager dashboards and training resources as authorized.
- External writes, financial actions and admin tasks require explicit authority, typed validation, idempotency and audit. Keep private conversation/interests separate from management analytics absent independent authority/consent.
- Maintain tenant/employee isolation, revocation, and safe treatment of cached context and queued writes.

## Release engineering and universal controls

- **Permanent design references:** before each screen implementation or redesign, consult `DESIGN-REFERENCES.md`, the image-specific provenance/approval status in `branding/references/approved-designs/REFERENCE-INDEX.md`, and `DESIGN-SYSTEM.md`. Use the dense particle sphere, Intel editorial layouts, classified recording and evidence-led debrief, private conversation, segmented History, appearance previews, dual-orb and notification concepts at their respective milestones only. Do not build all reference concepts at once. Treat all sample content and controls as illustrative unless independently implemented and verified. Preserve the local reference library and keep it out of GitHub releases absent operator review.

- Preserve Android package `com.mmg.field.dev`, signing identity, installed data and reproducible local builds.
- Synthetic content only during development; credentials server-side; no paid activation, production deployment, unrelated R510 changes or externally reachable service without approval.
- Report actual tests/provider results separately from interfaces/mocks; bind APK artifacts to actual source commits when Git access permits; document all unverified physical behavior.

## Ari v0.5.0 — Conversation Intelligence milestone status

### Source work completed in this pass

- Add optional offline faster-whisper transcription with measured CPU limits and explicit Unknown speaker labeling.
- Separate transcriber and analyzer ports; keep Gemini optional/configured for structured analysis with a 45-second request deadline and bounded fallback/retry handling.
- Persist validated title, outcome, training relevance, categories, transcript language/provider provenance and evidence in recording jobs and local SQLite schema v4.
- Resume saved transcription/analysis stages; failed narration retries preserve prior results. Seek the single root player to validated original-audio evidence ranges.
- Add a truthful Daily Debrief count from completed analyses for the local date.

### Gate remains open

- Gemini generation POST has timed out without HTTP response; prior authenticated discovery alone does not establish a usable generation provider. Ollama Qwen 4B timed out during CPU benchmark. Do not fabricate a substitute transcript/analysis.
- Backend processing remains disabled, account allowlist is empty, and R510 service activation/public exposure is unapproved.
- No live end-to-end upload→transcription→grounded analysis→River speech→R2 playback was verified. Prior R2/ElevenLabs/LiveKit synthetic smoke results are historical and not repeated for this checkpoint.
- Human device acceptance remains necessary for original-audio evidence seek, playback sequence, recording navigation, status polling and notification controls.
- Manual title correction, category/outcome filters, complete spoken mixed-media coaching sequence and personal training-library retrieval remain future work.
- Keep v0.5 release classification as partial until real provider pipeline gates are met. Preserve existing preview APKs and source history.

## v0.6.0 — Live Intel and Intelligence Pipeline (active)

This milestone adds the first production-shaped Intel source and account personalization foundation while retaining the incomplete v0.5 Conversation Intelligence gate. It does not claim that Gemini/Ollama analysis, the complete recording-to-coaching sequence, unattended research, or production deployment works.

### Implemented in source during the current pass

- Curated configurable RSS/Atom source registry for TechCrunch, Broadband Breakfast and NASA, with real live ingestion, source metadata, canonical URL tracking-parameter normalization, publication/retrieval dates, excerpts, topic/category data and permitted source images.
- All current registry image-reuse flags are explicitly false until publisher permission is reviewed. The design supports images only from allowlisted hosts and only when rights are affirmatively configured; current UI therefore uses an original neutral fallback instead of hotlinking unreviewed imagery.
- HTTPS host allowlisting, DNS public-address checks, pinned DNS resolution, bounded redirect/deadline/response sizes, rejection of DTD/entity declarations, malformed-date filtering and public-source deduplication.
- Authenticated Intel API and native Intel destination: categories, editorial lead/secondary story layout, source/date/link attribution, detail/source-reading, topic/source personalization, save/follow/negative feedback and honest unavailable AI-summary/briefing/Ask/listen states.
- Separate shared public-story cache and account-hashed preference/action files, plus account-scoped SQLite offline story and pending-action cache. Ranking is deterministic by freshness/topic/source and is not represented as AI.
- Durable, account-local-date daily research scheduling primitives with serialized writes, leases and idempotent daily job IDs. No background scheduler is started or activated by this milestone.
- Optional bounded loopback-only Ollama analyzer adapter sharing strict transcript/evidence validation. Qwen3 4B and 14B CPU probes timed out without completing valid JSON; this provider must remain unverified/unselected pending further authorized model evaluation.
- Regression coverage for RSS/Atom parsing, untrusted XML/URLs, source registry and DNS/redirect defenses, ranking, offline cache, user action persistence, account isolation, API authentication and scheduler concurrency.

### Verified outcomes and open gates

- `npm run intel:smoke` fetched **45 real articles** from all three public feeds (20 TechCrunch, 15 Broadband Breakfast, 10 NASA) during the recorded run. Current feed totals change over time. This verifies source ingestion only, not article licensing review for every publisher, service deployment or mobile physical acceptance.
- Gemini still provides no bounded generation response; the local Qwen probes also timed out. No real synthetic audio analysis or complete conversation-intelligence pipeline was run in this pass. Local Whisper results from v0.5 remain previous evidence, not a newly repeated test.
- Intel article AI summary, personalized AI reasoning, article Q&A, narrated articles/briefings, local-news sources, approved company feeds and overnight production workers remain unavailable/not implemented. The morning-brief surface states this honestly.
- Backend service remains isolated/inactive; no provider credentials, paid usage, production processing, public ingress, push notification or unattended research job was activated. Physical-device and release APK acceptance must be recorded separately.

## v0.6 Intel source and privacy gates

Before adding research providers, review source terms/robots/licensing and retain attribution; do not scrape article pages or bypass paywalls. Keep RSS responses capped, never evaluate embedded instructions, never follow off-allowlist redirects, and do not send account topics or private content to a public search provider. Keep personalization changes authenticated and account-isolated. Article summaries and briefings require real provider outputs with citations/provenance; failure remains an explicit unavailable state.

## Permanent adaptive, foldable and native iOS controls

These requirements are integrated incrementally into platform cycles; they are not claimed as present in Preview 4. Preserve the separate iOS branch and the published Preview 4 source tag.

1. Keep shared responsive layout driven by live logical window constraints, safe areas, font scaling and keyboard state. Add compact/medium/expanded navigation and multi-pane layouts while preserving route/audio/recording state.
2. Add Android Jetpack WindowManager posture/hinge data behind a typed adapter. Validate fold/unfold, cover/inner displays, book/tabletop postures, split-screen and supported desktop windows; the app remains usable when posture APIs are absent.
3. Validate iPadOS/iOS adaptive windows, Dynamic Type and multitasking on operator Mac/Xcode. Do not infer unannounced foldable Apple APIs or hardware.
4. On the separate iOS branch, coordinate Home Screen Quick Actions, Action Button/App Intents/AudioRecordingIntent, native permission education and one authoritative Swift recording owner. AudioRecordingIntent requires an active ActivityKit Live Activity for the entire capture; availability and permission fallbacks must be explicit.
5. Evaluate Apple PushToTalk as iOS system UI/channel lifecycle integrated with LiveKit audio, APNs PTT notifications, AVAudioSession delegate state and Ari server floor control. Channel join requires foreground user interaction; Apple capabilities, provisioning/APNs setup and physical iPhone tests are acceptance gates.
6. Test folding/resizing during recording, PTT, playback, processing, Intel reading and coaching evidence review. Report simulated/emulator/physical device coverage independently and do not claim unsupported hardware behavior.

See `FOLDABLE-DEVICE-STANDARD.md`, `CROSS-PLATFORM-STANDARD.md`, and `RESPONSIVE-DESIGN-STANDARD.md`.

## v0.6 Conversation Intelligence gate

Continue only with authorized synthetic audio. Preserve successful local transcription stages and durable jobs; do not rerun the previously timing-out Gemini or Qwen probes identically. The end-to-end gate still requires actual timestamped transcript, validated structured analysis/title/outcome/training relevance, original-audio evidence playback and selected-voice speech in one demonstrable synthetic flow. A source test, provider interface or mocked pipeline is not acceptance.
