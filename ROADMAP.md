# Ari product roadmap

This is the approved product direction. The current development objective is v0.4.0 recording reliability and Conversation Intelligence foundations. v0.3.3 physical appearance acceptance remains pending. No real customer processing, production service activation or paid provider usage is authorized.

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

Primary navigation is Today, Intel, Coaching and Settings. The Today clock opens History; existing Activity records and recordings live there unchanged. Keep Ari identity, centered particle sphere, Today-only ambient field and accessibility. Complete the Expo Audio lifecycle remediation and physical navigation regression checks before feature expansion. Intel is a truthful, empty destination until real attributable sources are integrated. Source-level navigation tests do not replace Pixel acceptance.

### Unified History hub (incremental, after crash acceptance)

- Use a safe-area-aware header with gold back arrow, bold History title and upper-right search. Use horizontal pill tabs for Conversations, Recordings and Activity; Conversations is selected on entry. Highlight selection with a thin muted-gold outline and gold text, keep inactive pills neutral, use subtle transitions/haptics and retain independent scroll state. Search the currently available local section only.
- Conversations: durable private voice/text history, resume with original context, generated titles, chronological grouping, search, pin, rename, archive, delete and start-new. Do not seed fabricated conversations.
- Until private conversations exist, use an honest empty state and an outlined New conversation control that clearly explains unavailability and does not fabricate a session or expose nonfunctional controls. Future conversation rows may show title, timestamp, chat icon and authorized overflow actions.
- Recordings: existing authorized work sessions with original audio, transcript, coaching debrief, processing state and synchronization/retry status.
- Activity: recent work events, follow-ups, completed tasks, reminders and relevant history.
- Keep private conversation history and employer-authorized recordings strictly separated in authorization, storage, display and retention. Long-term personal memory is a separate user-controlled system, interoperable only through explicit authorized context. Cross-device continuity requires authenticated identity and a secure sync backend; local persistence alone does not provide it.

## Phase 2 — v0.4.0 recording reliability and conversation intelligence (active)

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

- The Intel navigation destination is present but stays empty until this phase's source and privacy gates pass. Build personalized Dreambeans-inspired research with Flipboard-style editorial presentation: industry news, sales education, product knowledge, approved promotions, competitive developments, manager announcements, territory and personal interests.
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
