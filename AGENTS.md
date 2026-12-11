# MMG Field agent guide

## Permanent Ari commercial licensing

- The backend is authoritative for organization, membership, trial dates, subscription periods, seats, features, device activation, usage and revocation. Local storage, device time, installation date, client organization IDs and payment-return screens never grant access.
- Preserve the explicitly authorized development account and its current behavior. Development authentication is not commercial licensing. Keep all development bypasses impossible to enable in production builds; do not activate entitlement enforcement during v0.7.0 in a way that breaks development.
- Activation keys use cryptographic randomness, are shown once and stored hashed, with transactional concurrency-safe redemption and audited revocation. Never embed master keys or signing secrets in mobile builds.
- The proposed initial corporate trial is configurable (14 days proposed), one per verified organization under standard policy, with configurable seats/features/quotas, no auto-renewal, and owner-authorized extensions. It is a proposal, not a price or active offer. Avoid exclusive reliance on device fingerprinting; include manual review.
- Only verified, replay-resistant, idempotent billing events or audited owner actions may grant/update entitlements. No live checkout, charges, paid service or production license activation without explicit approval.
- Expiry/revocation denies new licensed work but does not automatically erase data or remove allowed privacy/export/deletion access. Signed offline entitlements, if introduced, are short-lived and cannot renew themselves or a trial.
- Revalidate organization membership and entitlements for API and worker operations. Keep personal conversations/memories separate from employer data. See the licensing, billing, activation and enterprise architecture documents.

## Responsive, cross-platform and portable release gates

- Follow `RESPONSIVE-DESIGN-STANDARD.md` for every screen. Preserve dynamic font scaling, safe areas, keyboard clearance, 48dp Android/44pt iOS targets and scroll reachability. Geometry tests are simulated evidence; handoffs list physical configurations.
- Follow `CROSS-PLATFORM-STANDARD.md`. Shared Expo source is not proof of iOS support. Record platform implementation, verification and limitations separately.
- Follow `CLOUD-PORTABILITY-STANDARD.md`, `MULTI-TENANCY-STANDARD.md`, `DEPLOYMENT-GUIDE.md`, `DATA-GOVERNANCE.md` and `INFRASTRUCTURE-ROADMAP.md`. R510-local JSON/process state is development-only; do not claim horizontal scalability or tenant isolation beyond tested behavior.
- Executive demos follow `MMG-DEMO-GUIDE.md`: real sources and verified capabilities only; label fixtures and provider failures honestly.
- A release increments app metadata and Android versionCode, preserves signer and prior artifacts, and archives APK/checksum/full sanitized versioned handoff. A dirty-source build cannot claim exact commit correspondence.

## Mission

Build MMG Field as an original AI-native field-sales companion. The representative sells; Field listens, understands, organizes and coaches.

## iOS on-device inference (owner-approved)

- Owner Matty Hagen approved moving iOS transcription and session analysis onto the device as the preferred default on supported iOS 26+ hardware. Use SpeechAnalyzer / SpeechTranscriber and Foundation Models `SystemLanguageModel` / `LanguageModelSession`. This path eliminates Groq API cost for those tasks when the device is eligible.
- Apple Intelligence APIs are OS services. Do not download, bundle, or host local LLM or Whisper weights. Do not add GPU requirements. The R510 remains a development backend/orchestration gateway, not a model-serving host.
- Cloud inference (Groq and other listed providers) stays an explicit opt-in fallback behind `ARI_CLOUD_PROVIDER_CALLS_ENABLED` and the provider allowlist. Never silently fall back to cloud when SpeechTranscriber or SystemLanguageModel is unavailable. Surface the real reason (device not eligible, Apple Intelligence off, model or locale asset not ready).
- Consent, synthetic-versus-field classification, R2 isolation, and spend-gate rules stay in force. On-device processing runs only on a recording the representative started after consent. Audio and transcripts stay on the device for this path. Never classify real customer audio as synthetic. Never fabricate transcripts, quotes, or coaching.
- Persist provenance with `onDevice: true` and the engine name. Coaching quotes must exist as contiguous transcript text; drop or flag ungrounded quotes instead of displaying them.

## v0.8.0 cloud-inference decision

- Cloud-hosted AI inference remains the architecture for Android, TTS, research, and any iOS device or task that cannot use Apple SpeechTranscriber / SystemLanguageModel. Runtime configuration still rejects downloading or serving local LLMs on the R510.
- Select cloud reasoning, transcription, TTS and research providers explicitly per data class. Current provider targets are OpenAI, Gemini, Groq, Together AI, Fireworks AI, Deepgram and ElevenLabs. This list does not imply credentials, authorization, availability or a live integration.
- Keep model APIs behind provider-neutral contracts. Ari owns authorization, evidence validation, memory/context policy, entitlements, metering and user experience; providers only perform the explicitly requested inference task.
- No silent provider fallback, real customer audio, external processing or provider charges without operator authorization. Synthetic fixtures used for provider tests stay labeled synthetic. Isolated local Whisper remains a development/test option, not the commercial production path and not a substitute for iOS SpeechTranscriber.
- Record provider/model provenance, bounded latency/retry/cancellation, token/audio usage, and cost only when it can be calculated from explicitly maintained rates. Unknown prices stay `unpriced`; do not guess or infer billed costs.

## v0.8.0 release focus

- Prioritize a real provider-backed synthetic recording-to-coaching vertical slice. Do not label mock tests or source adapters as live AI acceptance.
- Official launcher/display brand is **Ari Ai**, sourced from the Ari Web master brand artwork. Preserve the Android package, signer, data and interactive particle orb. Branding source changes are not physical-device acceptance until installed and reviewed.
- Keep personal conversation, work recording, coaching and article context isolated. Provider unavailability must persist an actionable failed/retryable state without fabricated outputs.
- Keep all release artifacts unique, preserve prior APKs and require the complete handoff/checksum/review process in `RELEASE-WORKFLOW.md`.

## Guardrails

- This repository is independent from MMG-Recovery. Do not import its application template or mutate it.
- Reference repositories are architectural evidence only. Do not copy proprietary code, assets, prompts, credentials or endpoints.
- Never enable real customer recording, external AI processing, production CRM writes, continuous location collection, paid services or production deployment without explicit authorization.
- Keep the Android package `com.mmg.field.dev` distinct from existing MMG applications.
- Preserve offline access boundaries: cached state may improve resilience, never bypass authorization or session expiry.
- Keep live processing disabled until a separate authorization and compliance review. Synthetic jobs require server-side enablement, an approved account allowlist and a scoped, expiring token; client headers are not authorization.
- Never print or commit protected provider credentials. Use backend-only configuration and synthetic test content.
- Keep current v0.8 cloud-reasoning/transcription acceptance explicitly pending until a live synthetic request and end-to-end result are demonstrated. Mock tests, local Whisper, model discovery and compilation are not live cloud evidence.
- Cloud requests require both `ARI_CLOUD_PROVIDER_CALLS_ENABLED=true` and a specific provider allowlist in protected backend configuration; provider credentials alone are not authorization. Provider smoke also requires its dedicated explicit gate. Never change these gates without approved provider/data scope and a per-test spend limit.
- Do not deploy or expose the Ari API through a proxy or tunnel without explicit approval. Do not alter unrelated R510 services.
- Preserve the existing development package, signing continuity and local application data; archive an APK before changing build output.
- Every APK release must follow `RELEASE-WORKFLOW.md`: include a versioned APK, version-specific sanitized handoff, SHA-256 file, complete handoff-based release notes, source commit, test results, device acceptance state and limitations. Development builds are prereleases.
- Permanently preserve each published or device-tested mobile release as a distinct version checkpoint. Push reviewed source and sanitized native reproduction inputs, use a unique Git tag and GitHub prerelease, and enable GitHub release immutability before publishing. Never move, force-push, delete, or reuse an existing release tag or replace a release asset. Correct published releases with a new version.
- Verify the original signed archive, checksum, platform identity, and installed build number for each checkpoint. Retain signed development archives, checksums and provisioning material in access-controlled private storage. Keep signed iOS archives containing embedded device provisioning information out of Git and public releases. Publish sanitized notes with build number, tests, physical acceptance, limitations, and exact source provenance or the reason it cannot be established.
- Never overwrite an existing versioned APK, report, checksum or GitHub release. Verify credentials, tokens, signing private material, customer data and sensitive infrastructure are absent before publication.
- Do not claim exact APK-to-source correspondence unless the APK was built from the named clean source commit and its artifact checksum and build provenance were verified.
- Treat `branding/references/` as Ari's permanent local visual-reference library. Before implementing or redesigning a screen, consult its matching entry in `DESIGN-REFERENCES.md` and the image's approval status in `branding/references/approved-designs/REFERENCE-INDEX.md`. Consult `DESIGN-SYSTEM.md` for shared tokens and patterns.
- Distinguish approved design targets from existing APK screenshots, unverified library mockups, illustrative static recreations, and third-party inspiration. A visual reference is not evidence that its feature exists or that sample content is real. Do not reproduce fictional news, recordings, conversations, metrics, citations, dates, or provider results.
- Preserve reference images and recordings unchanged. `branding/references/` is excluded from Git; do not add reference media to source checkpoints, APKs, handoffs, or GitHub releases without operator review. Use third-party applications only for behavioral or aesthetic inspiration; never copy their proprietary assets, code, text, prompts, or branding.
- When new targets or approval decisions arrive, update `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md`; keep historical screenshots so Ari's visual evolution remains reviewable.

## Engineering loop

1. Keep the root navigator visible in every bootstrap state.
2. Make persistence and sync behavior deterministic and idempotent.
3. Prefer small typed modules with tests over broad framework adoption.
4. Run `npm run typecheck` and `npm test` before handing off changes.
5. Record evidence and blockers in `PROGRESS.md`.

## Official mobile brand identity

- The approved Ari AI launcher identity is the official four-point champagne-gold star on an obsidian-black field, with no text inside the icon. Consult the approved brand library before the next icon/splash implementation.
- The visible application name is **Ari Ai** for Android launcher/application information, recent tasks, relevant notifications and future iOS display name. Preserve the official Ari AI wordmark in-app.
- The particle orb remains Ari's interactive presence; it is not the launcher icon. Preserve all prior versioned artifacts and verify the new identity in the next installed release.
- Do not change package ID, signing identity, installed data, permissions, backend configuration, authentication or recording behavior as part of a branding-only update. Generate platform icons from approved source artwork and verify adaptive masks on device.
6. For backend changes, test account isolation, fail-closed provider authorization, request bounds, retry and persistence recovery.

## v0.6 Intel and Conversation Intelligence gates

- Prioritize the real recording-to-transcript-to-analysis-to-coaching path over decorative screens. Use synthetic fixtures only; never replace provider failures with generated placeholder results.
- Separate transcriber, structured analyzer, speech synthesis and future research interfaces. Validate all returned schemas, quoted evidence, timestamps and source duration before persistence or playback.
- Persist successful stages before invoking the next. Retry only unfinished stages; keep failed narration retryable while preserving usable real transcript/coaching.
- Original evidence playback must use the centralized root-owned player with serialized seek/range controls. Do not create another Expo Audio player in a recording row.
- Keep local inference models/dependencies outside the APK and normal source artifacts. Set CPU, memory, runtime and storage bounds, disable runtime model downloads, remove temporary plaintext in finally and clean only Ari-owned temp files.
- Report benchmark setup/results, provider reachability and physical-device checks separately. A model-list response, adapter, mock, or APK compile is not evidence of a live intelligence pipeline.
- Treat RSS/Atom content and article markup as untrusted. Use a curated HTTPS host allowlist, DNS public-address validation with pinned lookup, bounded redirects, response size/deadline limits, XML DTD/entity rejection, canonicalization and account-scoped preferences/actions. Never pass private conversations or customer transcript data to a research source.
- Keep deterministic freshness/topic ranking identified as deterministic. Display publisher/date/canonical links and preserve cached real articles offline. AI summaries, narrated briefings and article Q&A remain visibly unavailable until an authorized real provider path is verified.
