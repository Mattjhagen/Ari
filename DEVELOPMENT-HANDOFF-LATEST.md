# Ari v0.8.0 — Latest Development Handoff

> This file contains the latest checkpoint status. The archived Preview 3 report remains version-specific and unchanged. Preview 4 source work is in progress and has not been compiled or archived.

## Preview 4 implementation update — 2026-11-29

### Implemented since Preview 3 source checkpoint

- Corrected PTT floor lookup and release to use the shared room key. Added heartbeat lease renewal, server-side expiration revocation, permission grant/revoke sequencing under the file lock, and rollback revocation if floor persistence fails.
- Added a server-side LiveKit transport adapter. Authenticated room tokens are scoped to the membership-derived room, expire after two minutes, permit subscribe only, and cannot publish data. Floor ownership grants microphone-only publishing; release and expiry revoke it. The server gate requires `ARI_LIVEKIT_ENABLED=true`, credentials and explicit channel memberships.
- Added a native LiveKit room/audio-session owner. The mobile app connects receive-only, enables microphone only after floor grant, checks the resulting mic publication before showing transmission, and mutes/releases during release, reconnect, app background and teardown. The web adapter reports media unavailable.
- Added Groq cloud adapters for JSON-mode reasoning and Whisper speech transcription. Analysis uses Ari's existing transcript quote/timestamp validation. Transcription validates audio bounds, aligned segment text and timestamp duration, and marks speaker identity Unknown.
- Updated publisher policy and provider setup documentation; did not activate publisher image retrieval.
- Set the next Android release target in `app.json` to versionCode 20. No Preview 4 APK was compiled or installed.

### Verification

- `npm run typecheck`: passed.
- Mobile Jest: 48 tests passed (16 suites).
- Backend Node suite: 60 tests passed. The new LiveKit/Groq unit tests use mocks; no external LiveKit, Groq, Gemini, storage or voice-provider request was made.
- `git diff --check`: passed.
- Targeted secret/infrastructure-pattern scan: 103 changed text files scanned, zero matches for common API-key/token/private-key patterns, private Tailscale host, LAN IPv4 address, or absolute developer home path. Gitleaks/TruffleHog are unavailable; full Git-history scanning was not performed, so this is not a comprehensive secret-scan clearance.
- No Preview 4 Android build or physical install was attempted. A clean reviewed commit is a prerequisite under the current release directive.

### Current blockers and accurate status

- **Ari Connect is not yet operationally verified.** Protected LiveKit configuration was checked by presence only: the URL/key/secret variables are set; `ARI_LIVEKIT_ENABLED` and `ARI_CONNECT_MEMBERSHIPS_JSON` are unset. No hosted request occurred. No two-client session, remote audio, current-speaker identity, Bluetooth routing or Android interruption behavior was physically tested. The floor controller remains single-instance file-backed.
- **Cloud intelligence remains unavailable.** Gemini's previously authorized generation attempts timed out. Do not repeat. The Groq adapter is implemented but `GROQ_API_KEY` is absent. No Groq call, account model discovery, transcription or coaching pipeline was run. Global cloud gates and allowlist remain unset/disabled. Groq request costs remain unpriced inside Ari, so the missing durable pre-call spend reservation/account cap independently blocks outbound calls pending operator decision.
- **Authentic Intel image use remains 0% policy-authorized** (0/3 configured publishers). Category fallback imagery supplies the visual path. The publisher-specific rights/attribution checklist is in `backend/research/IMAGE-PUBLISHER-REVIEW.md`.
- **Source provenance gate is blocked.** Branch `main`, HEAD `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; workspace is dirty. `.git` is not writable in this execution environment. No Preview 4 commit, APK or checksum exists. No release build was run from dirty source. `PREVIEW4-STAGING-MANIFEST.txt` enumerates 107 candidate pathspecs; it excludes `artifacts/**`, the older unreviewed `DEVELOPMENT-HANDOFF.md`, and unused Ollama/local Whisper runner files.
- Gitleaks/TruffleHog are not installed. `git diff --check` is clean, but complete secret/history scanning remains unverified. Existing Preview 3 and earlier archives are preserved.

### Operator actions required before further acceptance

1. For cloud intelligence: obtain/authorize a Groq account and key, approve synthetic-only provider transfer and specify a numeric spend ceiling. First implement persistent request reservation and budget enforcement, then validate the account model and run only the explicitly approved bounded test. See `AI-PROVIDER-STANDARD.md`.
2. For PTT: authorize a synthetic test channel and two authenticated test clients, approve use/terms/spending for the existing LiveKit account, then set the gate/membership in protected backend configuration in coordination with the active backend operator. Do not expose credentials or restart the running service during active work.
3. For Preview 4: reconcile and review the dirty source set, install/use an approved secret-history scanner, stage only an explicit sanitized manifest in a Git-writable operator workspace, commit, then build from a clean isolated checkout of that full commit.

---

## Previous archived checkpoint — Ari v0.8.0 Preview 3

**Checkpoint classification:** Partial development checkpoint. Cloud intelligence and real-time PTT media remain unavailable and are not represented as working.

## Executive summary

Preview 3 implements the Ari Connect orb-mode and floor-control foundation, carries the LiveKit native SDK dependencies/configuration, and preserves truthful provider-unavailable behavior. Intel story rendering uses publisher imagery only when a publisher-specific policy authorizes it; otherwise it renders labeled category artwork. This checkout currently authorizes no publisher images.

Android compilation and physical Pixel installation succeeded. The signed APK is version 0.8.0, versionCode 19, package `com.mmg.field.dev`, and displays `Ari Ai`. The certificate SHA-256 matches Preview 2. Existing data was preserved by in-place installation.

This is not a verified cloud-intelligence release: the bounded Gemini generation calls both timed out without returning outputs; no transcript or coaching result was produced. Ari Connect has no LiveKit room/media session configured.

## Changes and implementation

### Ari Connect

- Added horizontal swipe mode switching on the Today orb. Right-to-left changes the existing particle orb to amethyst Connect mode; left-to-right returns to gold Intelligence mode. The gesture is blocked while a sales recording is active.
- Added destination selection UI, hold-to-request-floor, release-to-release, and safe release on interruption/background/unmount. The hold gesture does not open the microphone.
- Added truthful disconnected/connecting/ready/transmitting/receiving/busy presentation. Without a configured authorized destination and voice transport, the UI reports unavailable/disconnected and does not claim transmission.
- Added authenticated backend destination/status and floor request/release routes. Membership is resolved by server configuration; transmit routes require a separate scope. Floor ownership is exclusive per configured room, uses a bounded lease, and supports explicit/expiry release.
- Added unit coverage for floor contention, expiry, room collision across destination IDs, membership checks, API scope/auth and unavailable transport.
- Added Expo 54-compatible LiveKit React Native/WebRTC dependencies and native config plugin. These compile into the APK. A LiveKit room, token service, audio publication/subscription and two-client session are not implemented or verified. No LiveKit provider was activated or contacted.
- The floor lock/state implementation is a single-backend-instance development foundation; it needs shared transactional persistence/distributed locking before horizontal production deployment.

### Intel imagery and editorial experience

- The backend parser supports RSS media content/thumbnail, image enclosures, embedded feed image metadata, and policy-authorized Open Graph/Twitter/JSON-LD metadata. URL checks include public-address restrictions, redirect revalidation and content constraints. The ingestion path does not proxy/copy image bytes.
- Publisher policy and attribution/provenance are represented in the source registry. Existing editorial featured story, compact story thumbnail, article detail header, dark/light styling, image cache behavior and labeled category artwork remain in place.
- Reviewed configured publishers: TechCrunch, Broadband Breakfast and NASA. All three have image retrieval disabled in `backend/research/sources.json`; image hosts and metadata permissions are not approved. Therefore configured expected authentic publisher image coverage is **0%** and category fallback coverage **100%** for those sources. This is a registry estimate, not a separate live-feed percentage measurement.
- Added `backend/research/IMAGE-PUBLISHER-REVIEW.md` with required rights evidence, approved host list, attribution and cache policy before enabling imagery. The physical Pixel showed labeled “Illustrative category artwork” in feed and story detail; no unrelated photographs were fabricated.
- Existing live RSS articles continue to display. Story detail clearly states that AI summary/story answers are unavailable and that publisher description is not Ari analysis.

### Gemini bounded diagnostic

- Google documentation and account metadata were checked for `gemini-3.8-flash`. Model metadata/listing returned HTTP 200, lists `generateContent` and `countTokens`, with 1,048,576 input and 65,536 output token limits. This confirms account-visible model metadata, not successful generation.
- Pricing was checked against [Google's Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing.md), and audio input support against [Google's audio guide](https://ai.google.dev/gemini-api/docs/audio). Model documentation is at [Gemini models](https://ai.google.dev/gemini-api/docs/models). Pricing used for the diagnostic was the standard-tier estimate recorded there, valid through 2026-12-31.
- Two single-attempt synthetic requests ran with automatic fallback disabled: one structured reasoning prompt and one 16.16-second synthetic Flite WAV transcription. Each had a 20-second deadline, bounded input/output/audio size, and a pre-reserved $0.05 envelope; cumulative authorization ceiling was $0.10.
- Both requests timed out at 20 seconds. No response, transcript, structured JSON, evidence, coaching or provider usage metadata was returned. Token-count preflights returned 412 reasoning tokens and 582 transcription tokens. Estimated worst-case usage under configured token caps was $0.004176 total; actual billed usage is unknown because Google returned no usage metadata. The reserved envelope remaining was $0.05; do not interpret this estimate as a provider invoice.
- Gemini account authorization gates were restored to their original disabled state after the test. Real-customer processing remains disabled. No automatic fallback, R2, ElevenLabs or LiveKit operation occurred.
- Do not retry these same diagnostics. Cloud inference remains blocked by request timeouts even though the model is discoverable. An alternative cloud provider requires explicit account/credential and spending authorization.

## Physical Pixel 11 verification

Device selected explicitly as `[private wireless device address]` (duplicate ADB transport existed for the same Pixel). `adb install -r` succeeded; no uninstall/data clear occurred.

Verified on device:

- Application launches as `Ari Ai`; installed package reports `com.mmg.field.dev`, versionCode 19. Pixel launcher search/app drawer showed the gold four-point star icon and exact `Ari Ai` label.
- Gold Today orb rendered with dense particles.
- Right-to-left swipe over orb changed it to the purple Ari Connect orb; screen said disconnected/unavailable and showed no authorized channels.
- Left-to-right swipe returned to Intelligence; this gesture did not start transmission.
- Intel displayed live cached articles with labeled category fallback artwork. Story detail displayed the fallback, publisher/date, readable action labels, original-source action and honest AI-unavailable message.
- Intel list was scrolled to its end; last article content could be brought above the fixed navigation dock.
- Coaching and Settings screens opened. Settings was scrolled through voice and privacy sections above the dock.

Not physically verified in this pass: press/hold and floor lifecycle on a configured authorized channel (none available), actual PTT audio, background recording notification actions, recording-to-cloud processing, Light/System appearance, enlarged text, landscape, split screen, tablet/iOS configurations, and actual licensed publisher photography. The installed service was not restarted; newly added backend routes were tested automatically but not activated against the already-running service. Pixel configuration was left unchanged: 1080×2424 display, density 420, font scale 1.0.

Screenshots used for review remain in `/tmp` and are not included in release assets.

## Automated tests and build

- Mobile Jest: **48 tests passed, 16 suites**.
- Backend Jest suite: **48 tests passed, 16 suites**.
- `npm run typecheck`: passed.
- `git diff --check`: passed.
- Android: `assembleRelease` succeeded (685 tasks; 661 executed, 24 up-to-date). First offline attempt failed because eight LiveKit artifacts were uncached; online Gradle resolution of declared public build dependencies then succeeded. Kotlin daemon could not write its marker under the read-only home; Gradle used fallback compilation successfully.
- Build used Expo SDK 54, Gradle 8.14.3, Android Build Tools/compile target 36, NDK 27.1.12297006. An isolated source snapshot was built under `/tmp/ari-v08-preview3-build/src`; it reused the workspace `node_modules` symlink and the isolated SDK/Gradle caches.

## APK verification

- APK: `artifacts/releases/ari-v0.8.0-preview.3.apk`
- Checksum: `artifacts/releases/ari-v0.8.0-preview.3.apk.sha256`
- Size: **149,576,931 bytes**
- SHA-256: `66a9a50719c8a644c869679df25a405e3158d7bdafc2685cfbac1536deba7166`
- Package: `com.mmg.field.dev`
- Version: `0.8.0`; versionCode **19**
- Display label: `Ari Ai`
- Embedded bundle: `assets/index.android.bundle` present (4,195,012 bytes)
- Signing: Android debug/development certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`; matches archived Preview 2.
- Checksum verification from artifact directory: `sha256sum -c ari-v0.8.0-preview.3.apk.sha256` → `OK`.

This is development-signed, not production/Play signed.

## Source provenance and review

- Workspace HEAD at build checkpoint: `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`.
- The workspace was dirty (110 changed/untracked top-level paths reported by `git status --short`). The APK was built from a sanitized isolated copy of that dirty workspace, not from a clean Git commit. Exact APK-to-commit correspondence is therefore **not claimed**.
- The SHA-256 of the sorted per-file manifest for the source directories copied into the build was `385f3c60dd9c23e0208571ed1743a89ef42b82eb2138c0b99dd51d2335dcc164`; the manifest remains at `/tmp/ari-v08-preview3-source-files.sha256` for local review.
- `.git` is not writable in this sandbox. No commit, push or GitHub release was made. A targeted source scan for common Google/OpenAI/ElevenLabs credential shapes found no matches. The APK bundle heuristic flagged one 65-character `xi-…` match; context identified it as a concatenated Expo icon glyph-name catalog, not an API credential. Gitleaks is unavailable here, and a full Git-history scan was not performed. Generated APKs, caches, private references/screenshots, local config and secrets must not be staged blindly. Review `git status --short`, run approved secret/history scanning, then stage only reviewed source/docs/tests and release artifacts from an authorized Git workspace.
- Prior release archives remain intact.

## Remaining blockers

1. Gemini generation requests timed out; no genuine cloud transcription, reasoning or evidence-based coaching was produced. Keep global/live processing disabled.
2. No approved/authorized cloud provider configuration beyond the bounded diagnostic. Alternative provider setup needs credentials and explicit spending approval.
3. Intel publisher imagery permissions are unconfirmed for every configured source; all currently use labeled fallback artwork.
4. LiveKit transport/session and authorized memberships are unavailable. Ari Connect is a tested UI and server-floor foundation, not a working voice communication service.
5. Current Connect floor state is not suitable for multi-instance production deployment.
6. Physical acceptance remains partial; see the untested checklist above.
7. Source was dirty and GitHub publication was not authorized/performed.
8. No production signing, enterprise entitlement service, iOS build, or production security/compliance acceptance.

## Next steps

- Obtain approval and secure credentials/credits for one cloud reasoning and transcription provider; establish bounded per-request and account-level spending controls before testing.
- Do not activate publisher images without written rights/policy evidence per source; maintain fallbacks meanwhile.
- Configure an authorized Connect destination, server membership, LiveKit project/credentials and short-lived scoped token service only after operator approval; then perform two-client synthetic tests.
- Reconcile the dirty source tree with Work, run secret/history scanning, create a reviewed commit, and publish only after operator review.
- Continue physical accessibility and recording acceptance without clearing data or claiming untested configurations.
