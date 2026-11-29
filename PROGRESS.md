# MMG Field progress

## v0.3.2 P0 lifecycle and navigation — 2026-11-28

- Confirmed root cause in installed SDK 54 source: `expo-audio/src/ExpoAudio.ts` implements `useAudioPlayer` via `expo-modules-core/useReleasingSharedObject`, whose unmount cleanup calls `.release()`. The former component cleanup in recording review and voice settings manually called `.pause()` during passive unmount, allowing `ERR_USING_RELEASED_SHARED_OBJECT`.
- Removed feature-level player hooks. A root `AudioPlaybackProvider` owns one hook-managed player; `AudioPlaybackLifecycle` serializes playback by account/session owner, cancels stale asynchronous URI resolution with generation guards, makes pause idempotent and never invokes player methods from its dispose hook. Recording and voice-preview requests abort on owner teardown; tab, route and History navigation stop active playback.
- Added regression tests for released-player teardown, cancellation of pending URI resolution, serialized owner changes, idempotent pause and cross-owner isolation.
- Applied approved navigation: Today, Intel, Coaching, Settings. The Today clock opens History with separate Conversations, Recordings and Activity sections. Recordings/events read existing account-scoped local rows; no migration or deletion was performed. Private conversations remain clearly unimplemented and unpopulated. Intel shows an honest empty state until attributable sources are available.
- Added adaptive Light/Dark/System appearance as permanent GOAL/ROADMAP/ARCHITECTURE direction only; implementation is deferred until the P0 acceptance gate.
- Verification: `npm run typecheck` passed; Jest 11 suites / 26 tests passed; backend Node tests 11/11 passed. `EXPO_NO_TELEMETRY=1 HOME=/tmp npx expo config --type public` confirmed SDK 54, package `com.mmg.field.dev`, version 0.3.2, versionCode 10, and Expo Audio background-recording configuration.
- Radius warning review: searched app/source/test styles for null radius values; none found. Installed React Native Android `LengthPercentage` parser warns on a null/unsupported radius input. No device stack/logcat is available to identify the caller, so this remains unresolved pending Pixel traces.
- Physical acceptance is pending. ADB reports no attached devices. Required checks are the 20-cycle tab route, navigation during recording and voice preview, rapid switching, background/reopen, offline playback and preservation of existing saved recordings. No crash-free physical claim is made.
- Native Android prebuild and Gradle `assembleRelease` succeeded in 9m 22s using an isolated `/tmp` source copy and the existing development debug signing key. Workspace `android/` was not regenerated. Verified APK package `com.mmg.field.dev`, version `0.3.2`, versionCode `10`, embedded JS bundle, signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` (matches archived v0.3.1 Preview 2), size 95,608,308 bytes, checksum `342715871737b86a34f2eeea445e39854db61e43029f614c7807c61a78406d7e`. Archived as `artifacts/releases/ari-v0.3.2-preview.1.apk` with matching `.sha256` and sanitized versioned handoff. No existing release artifact was overwritten.
- ADB device list was empty: no APK install or physical acceptance. The source tree is dirty and .git is read-only in this workspace, so the APK is not asserted to correspond exactly to a clean Git commit and has not been pushed or released. Full physical regression checklist and remaining limitations are recorded in `ACCEPTANCE.md` and the versioned handoff.

## Native audio implementation — 2026-11-28

- Installed SDK 54 compatible Expo Audio 1.1.1. Today has explicit microphone permission and start/stop recording controls; metering drives the orb response. Backgrounding finalizes an interrupted session with a visible status.
- Added account-scoped SQLite recording session persistence and Activity playback/status UI. Pending recordings remain in local storage until a verified backend acknowledgement exists.
- Added backend persistent processing-job records, R2 upload references, Gemini transcription/analysis and bounded exponential retry on 503. Added curated per-account voice/speed preferences and Settings selector; Sia remains intended default and River is the verified development voice.
- Expo config resolved as Ari Dev, SDK 54, package `com.mmg.field.dev`, versionCode 7. TypeScript passed and Jest passed 7 suites/14 tests.
- Limits: authenticated mobile upload API is not yet connected; Gemini previously returned 503 and ElevenLabs Sia is not free API eligible. Full cloud pipeline and physical audio acceptance are not claimed. APK compilation and GitHub checkpoint are still pending.

## Provider smoke results — 2026-11-28

- `npm run provider:smoke` executes isolated live provider checks and a synthetic pipeline attempt. Latest run is partial, not end-to-end complete.
- Cloudflare R2: passed private bucket access, synthetic object upload/download, SHA-256 verification, signed URL retrieval/checksum verification, and deletion. The 42-byte fallback fixture was used because ElevenLabs speech generation failed; no persistent test object remains from the successful check.
- ElevenLabs: authentication and voice listing passed; Sia (`CUvmi6RSy4BQr6vnMyEw`) is listed as “Sia - Counselor & Friend” (professional). Speech generation returned HTTP 402; no sample audio was generated.
- Gemini: authenticated model discovery returned 49 generation-capable models and selected `gemini-3.8-flash`. Structured coaching request returned HTTP 503; analysis/transcription are not yet verified. Previous direct attempt against `gemini-2.5-flash` returned 404 stating the model is unavailable to new users.
- LiveKit: server returned HTTP 200; generated token room scope matched the synthetic organization/district/team and decoded grant denied microphone publishing by default.
- No synthetic audio pipeline completion, mobile recording integration, APK build, GitHub push or release has occurred. No live customer audio was processed. Provider errors were reported without credential values.

## Phase 2 provider update — 2026-11-28

- Gemini is selected as the first cloud intelligence adapter because Groq registration is blocked; Groq remains selectable for later. Added server-side provider contracts, a Gemini transcription/structured analysis adapter, backend provider selection validation and a credentials-free environment template. R2 and ElevenLabs remain the selected storage and TTS providers.
- Required backend credentials when enabling providers: `GEMINI_API_KEY`; for R2 `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, bucket and endpoint; for ElevenLabs `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID`. Keep them in the backend secret manager or ignored local backend env file, never in Expo config.
- This adapter source has not yet been typechecked or tested. Native recording, upload queue, R2 transport, ElevenLabs implementation, review UI, test run, APK build and GitHub checkpoint remain outstanding.

## 2026-11-27

- Read GOAL.md in full and reviewed all six reference repositories.
- Confirmed `the Ari workspace` was empty apart from GOAL.md; no existing Field template was inherited.
- Created the independent Expo native foundation with package `com.mmg.field.dev`.
- Added bootstrap state rendering, SQLite migration, SecureStore session boundary, outbox model, default config, documentation and tests.
- Fixed conditional hook ordering in `app/index.tsx`; all hooks now run before bootstrap early returns.
- Kept authentication explicitly local demo-only, with validated stored-session parsing, bounded bootstrap/retry behavior and account cleanup on sign-out.
- Added persisted, validated, account-scoped last-known-good configuration with default recovery.
- Added transactional outbox idempotency and cross-account collision protection; Activity now reads persisted local events for physical acceptance.
- Aligned direct dependencies to installed Expo SDK 54 metadata, including Expo Router peers and Reanimated worklets.
- Phase 1.5 source pass: integrated the approved Pulse logo into auth, header and splash surfaces; corrected safe-area navigation; added persisted appearance controls; and replaced the solid orb with a separate particle sphere.
- Phase 1.5 source pass: added a root-persistent SVG particle environment with Expo Accelerometer low-pass parallax, lifecycle cleanup, reduced-motion fallback and conservative density controls.

## Verification

- `npm ci --ignore-scripts --legacy-peer-deps` — passed reproducibly using `npm_config_cache=/tmp/mmg-field-npm-cache`.
- `npm run typecheck` — passed after source pass.
- `npm test -- --runInBand` — passed: 4 suites, 6 tests, including startup/sign-in/sign-out, config persistence/validation, outbox idempotency and account isolation.
- `EXPO_NO_TELEMETRY=1 npx expo config --type public` — passed; SDK 54, package `com.mmg.field.dev`.
- `EXPO_NO_TELEMETRY=1 npx expo export --platform android` — passed; Android JS bundle emitted to `dist/`.
- `npx expo prebuild --platform android --no-install --clean` — passed; local `android/` project generated.
- Native Gradle build — passed on R510 using an isolated SDK with NDK `27.1.12297006`. The ARM64 development APK uses the generated debug signature and includes the JavaScript bundle.
- Physical Pixel 11 acceptance — passed over USB ADB from the Mac. Verified cold launch, local demo sign-in, the four navigation views, sample outbox persistence after force-stop, offline cold launch, and signed-out state after relaunch.
- Phase 1.5 automated source verification — `npm run typecheck` passed; Jest passed with 5 suites and 7 tests; Android JS export passed with a 4.42 MB Hermes bundle and the approved logo asset; no Gradle/prebuild/install was performed for this milestone.
- Phase 1.5 performance evidence — source-only: no new physical FPS/battery measurement; density is capped at 42 ambient + 72 orb particles and motion sampling at 12.5Hz.

## Supervisor review source pass

- Consolidated motion ownership into one race-safe `MotionProvider` subscription shared by ambient particles and the projected orb; background/unmount cleanup, system-preference gating, availability fallback and loop cancellation are implemented.
- Ambient remains visible through bootstrap, signed-out and all tabs via the transparent root content shell. The orb uses native SVG/Reanimated depth projection; ambient density adapts to viewport area and the persisted intensity setting.
- Dock labels use bounded font fitting and selected accessibility state. Activity dates/statuses are humanized, narrow layouts use shrink-safe containers, bottom safe-area padding clears the dock, Coaching contains the requested empty sections, and appearance controls are native accessible switches.
- Appearance parsing rejects malformed values, writes are serialized, and rejected writes roll back with visible error state.

### Current source verification

- `npm run typecheck` — passed.
- `npm test -- --runInBand` — passed: 6 suites, 10 tests.
- `EXPO_NO_TELEMETRY=1 npx expo export --platform android` — passed; Android Hermes JS export emitted and approved logo bundled.

Remaining limits: no new native Gradle build, Pixel tilt run, FPS measurement or battery measurement was performed in this pass. Supervisor must verify native splash rendering and complete physical tilt/reduced-motion acceptance on the compiled APK. No deployment, paid service, real data or legacy repository changes were made.

## Blockers

Authentication remains a synthetic local demo. The refreshed APK includes the Codex follow-up for exclusive native SQLite writes and offline startup fallback. TypeScript and all six Jest tests passed again. The Pixel check exercised the native outbox and startup flow with a single sample activity. Concurrent SQLite writes were not stress-tested.

Phase 1.5 remains pending human tilt/reduced-motion acceptance on the supervisor’s compiled APK. No physical performance claim is made for the new motion layer.

## Phase 2 native recording slice — 2026-11-28

- Added Expo Audio microphone capture using the high-quality preset, metering, live duration, explicit start/stop, and interruption finalization when the app backgrounds or the recording control unmounts. Fixed lifecycle cleanup so a React state transition does not stop a live recording.
- Mic level drives the Today orb. Activity lists locally persisted sessions with timestamp, duration, upload/processing state, transcript/coaching fields when available, and local recording playback. Recording files and metadata remain on-device; this slice does not upload them.
- Added account-scoped SecureStore voice and speaking-speed preferences. The manually curated voice UI identifies River as the development-available voice and Sia as the intended production default. Settings selection works; onboarding selection, preview playback/cache, and fetching live backend availability are not yet wired.
- Backend source includes R2 storage adapters, Gemini transcription/structured coaching with bounded HTTP 503 retries, River-capable ElevenLabs synthesis, scoped LiveKit token generation, and a persisted job record. Live R2 and LiveKit smoke checks previously passed; Gemini generation returned HTTP 503; River synthetic synthesis returned HTTP 200. The job store currently uses a local temporary directory and there is no authenticated HTTP API connecting the app’s SQLite queue to backend upload/job processing. No end-to-end recording-to-debrief completed.
- `npm run typecheck` passed. `npm test -- --runInBand` passed: 7 suites, 14 tests. Expo Android JS bundle completed in Gradle. Release APK compiled successfully with SDK 54 / NDK 27.1.12297006 using the isolated local SDK.
- APK: `android/app/build/outputs/apk/release/app-release.apk`; package `com.mmg.field.dev`; version `0.2.0`; versionCode `7`; SHA-256 `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`.
- APK signature verified: Android Debug signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. This is the repository’s existing development signing configuration; certificate continuity against the archived preview APK was not independently checked in this environment. No device install or physical microphone/playback test was run.
- A source secret-pattern scan found only environment variable names, empty `.env.example` entries, and backend header/config references; no credential values were detected. `git diff --check` passed. No production service, real customer recording, or paid feature was activated.
- GitHub checkpoint was attempted, but this managed workspace mounts `.git` read-only (Git could not create `.git/index.lock`), and the GitHub connector rejected a write because its approval policy is set to never. No remote commit or push occurred; source changes remain in the working tree.
- Remaining limits: encrypted local audio queue and verified R2 acknowledgement/deletion, durable restart-safe backend job runner/API, full Gemini pipeline success, R2 playback URLs, preview audio caching, onboarding voice picker, and physical device acceptance.

## Ari v0.3.0 cloud intelligence implementation — 2026-11-28

- Archived the verified v0.2.0 APK before touching the build output: `artifacts/releases/ari-v0.2.0.apk`; SHA-256 matches the previous build (`fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`). Existing APK remains intact.
- Implemented an authenticated loopback backend API. HMAC JWT tokens are eight-hour, account-scoped and limited to recording read/write and voice read. The API refuses non-synthetic upload scope, supports idempotent upload, checks client SHA-256, stores the recording privately in R2, downloads it back to verify checksum, and only then acknowledges.
- Added persistent SQLite upload metadata, encrypted queued audio files with AES-256-GCM/AAD and device SecureStore keys, bounded exponential retry, network/foreground drain, crash reconciliation and local deletion only after durable checksum acknowledgment. Existing pre-v0.3 recordings migrate as unverified and are excluded from the synthetic-only cloud queue.
- Added atomic, permission-restricted on-disk backend jobs and startup recovery. Gemini receives the uploaded audio, returns a structured timestamped transcript, then evidence-grounded coaching. Configured model fallback and bounded 503 handling keep failed jobs retryable without fabricating text. The worker writes the River spoken debrief to R2 only after validated Gemini output.
- Added authenticated Activity polling, timestamped transcript/coaching display, secure signed streaming URLs for original/debrief audio, retry and delete controls, configurable retention and storage quota checks. Added the backend-controlled voice catalog and checksum-verified R2 preview cache. Onboarding and Settings both support voice/speed preference; Sia remains intended default and River is enabled as the verified development fallback.
- Verification (rerun after native version correction): `npm run typecheck` passed; `npm test -- --runInBand` passed 8 suites / 16 tests; `npm run test:backend` passed 7 Node tests including authenticated transport, account isolation, idempotency, checksum rejection, voice availability, 503 fallback, job recovery, and a no-fabricated-results failure case. All providers used by these automated tests were mocked; they are not live provider acceptance.
- R510 config inspection printed only names/status and found no `ARI_API_TOKEN_SECRET`. API deployment/token issue therefore remains blocked until the operator adds a random 32+ character signing secret and writable persistent `ARI_JOB_DIRECTORY` to the protected backend environment. The latest known live Gemini result was HTTP 503; no live v0.3 transcript/coaching/debrief is claimed. Previously verified R2 and River provider results remain as recorded above.
- v0.3.0 native build: `./gradlew --no-daemon --console=plain assembleRelease` passed on the isolated SDK/NDK. APK: `android/app/build/outputs/apk/release/app-release.apk`, 92 MB, package `com.mmg.field.dev`, version `0.3.0`, versionCode `8`; SHA-256 `5ad0305959ec4ab31e8d78468700f5360d9eae0bba92ac57680371e89441f769`. `aapt` verified package/version and `apksigner` verified signature SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, matching archived v0.2.0. Archived APK still hashes to `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`. Narrow scan of the APK for provider-key patterns found no matches. No device install was performed.
- Source checkpoint: Git writes are unavailable in this managed workspace (`.git` is read-only); no commit or push was attempted for v0.3.0. No R510 service files were modified and no provider credential values were read or emitted.

- APK: `android/app/build/outputs/apk/release/app-release.apk`
- SHA-256: `ec61c25a8736d59f9785bc674965ca42dbb54f9514fd45c81b42af5e9c4e1ef3`
- Build log: `the Ari workspace-build.eCJhAA/assemble-logo.log`

The launcher artwork update was rebuilt locally and installed over the existing Pixel 11 development app. Cold launch passed.

## Phase 1.5 native build

- R510 ARM64 build passed, including the branded native splash generated by Expo Splash Screen. Final incremental Gradle build time was 58 seconds.
- TypeScript passed and Jest passed 10 tests across 6 suites. Android export and the embedded Hermes bundle were verified.
- Added Expo Sensors 15.0.8, Expo Haptics 15.0.8, React Native SVG 15.12.1 and Expo Splash Screen 31.0.13.
- APK: `android/app/build/outputs/apk/release/app-release.apk`
- Package `com.mmg.field.dev`, Android version code 2, existing development signature. APK size 36,993,123 bytes. Embedded bundle 2,906,428 bytes.
- SHA-256: `200cc8e5683f9099146434c4d1c97f8e0311404478511da4b23169e9d51f49ba`
- Build log: `the Ari workspace-build.eCJhAA/assemble-phase15-splash.log`
- Pixel installation, frame timing, battery use, tilt and viewport acceptance remain open. Sensor input uses accelerometer tilt and acceleration. Standalone yaw tracking is outside this implementation.

## Today orb and glitter revision

- Centered the original particle orb in Today’s initial viewport. The ambient glitter and motion sensor are scoped to Today, with operational content below the orb.
- Added a shared session motion profile for idle, listening, processing and speaking. Listening uses purple and gold. Speaking uses gold alone. The current build supplies idle only and does not use live audio.
- TypeScript passed, all 12 Jest tests passed and the signed ARM64 Android build passed. The Pixel gate remains open.
- APK: `android/app/build/outputs/apk/release/app-release.apk`
- Development package: `com.mmg.field.dev`, version code 3.
- SHA-256: `4394e4071493590ba961a8f3194896c2deb815e8430bbaa72878c02d06fd546a`
- Build log: `the Ari workspace-build.eCJhAA/assemble-orb-palette.log`

## Agent setup and contextual Today cards

- Android version code 4 built and installed over the existing Pixel 11 development app. Verified cold launch, welcome and the agent naming step. The user can finish choosing the name and granting permissions on the phone.
- The Android tutorial explains and requests optional microphone, approximate location, physical activity and read-only calendar access. Live capture and provider data retrieval remain inactive.
- Today centers the named orb, with a separate transcript history view and an animation-only listening preview. Optional sample calendar, manager and role-relevant industry cards default to off and stay out of the listening preview.
- TypeScript and 12 Jest tests passed. APK SHA-256: `a06808a813042fa0bac32625e7763d0fa8142f35bab87b2fc07ef4b83a6c9b7b`.

## v0.3.1 security and cloud integration pass — 2026-11-28

### Preserved baseline and source/build evidence

- Preserved the prior v0.3.0 APK before changing build output: [ari-v0.3.0.apk](artifacts/releases/ari-v0.3.0.apk), 96,333,960 bytes, SHA-256 `5ad0305959ec4ab31e8d78468700f5360d9eae0bba92ac57680371e89441f769`.
- Built v0.3.1 locally with `./gradlew --no-daemon --console=plain assembleRelease` on the isolated SDK/NDK. The build passed; Android JS export also passed and produced a 4.63 MB Hermes bundle.
- APK: `android/app/build/outputs/apk/release/app-release.apk`; archived copy: [ari-v0.3.1.apk](artifacts/releases/ari-v0.3.1.apk), 96,340,420 bytes; SHA-256 `12e04c25f2857b00e87b6e10cebdaf247250682250ebc1d69740495410269e23`. `aapt` reports launcher label `Ari`.
- `aapt` verifies `com.mmg.field.dev`, version `0.3.1`, versionCode `9`. Signer SHA-256 remains `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, matching v0.3.0.
- `npm run typecheck`: passed. `npm test -- --runInBand`: 8 suites, 16 tests passed. `npm run test:backend`: 11 tests passed.
- Pattern-based secret review: no key-like source matches, no non-empty credential assignments, no matches in the APK JS bundle, and no matching paths across 10 reachable Git commits. This is a targeted pattern scan, not a complete secret scanner; the managed Codex Security standard scan remained at threat-model initialization over a 71,604-file inventory and did not produce a completed report. Credentials were not read from the protected environment into output.

### Implemented security controls

- Backend authorization gates synthetic upload, job scheduling, startup recovery, explicit retry and each processing-provider stage. Synthetic jobs require server enablement, an allowlisted account and a token carrying `recordings:synthetic`; the request scope header alone is insufficient. Live processing remains disabled and startup fails closed when live processing is enabled.
- HMAC token checks include expiration, issuance time, audience, known scopes, a random token ID and configurable token-ID revocation. Per-account in-memory request/upload limits, 8 KiB header cap, body limit, duration/timestamp/type/identifier validation and account-derived R2 object prefixes are in place.
- Added external persistent job directory requirements, restrictive permissions, loopback-only port 8787 configuration, operator systemd template and secure setup/recovery runbook. No R510 service, tunnel, proxy, account or endpoint was activated.
- Finalized local audio uses account-bound AES-256-GCM, `.part` staging, ciphertext read-back/decryption verification and rename before source cleanup. Encryption failures remove staged plaintext and retain metadata/error state. Startup cleanup targets only Ari-owned derived plaintext cache and incomplete temporary writes. A plaintext Expo Audio source still exists during active capture until finalization; native encrypted streaming is not implemented.
- Recording duration (10 minutes default), request upload size (15 MiB default) and local queue size (512 MiB with 32 MiB reserve) have code-level bounds. Upload acknowledgement requires checksum match and cloud read-back verification before local encrypted deletion.
- Gemini candidate list excludes configured model IDs the provider explicitly reported as unavailable. Structured output validation and bounded retries remain in place; failures remain retryable and do not fabricate output.

### Live provider results and release gate

- Gemini authentication/model discovery succeeded historically and in this probe. Discovery returned 49 `generateContent` candidates. The configured `gemini-2.5-flash` returned HTTP 404 with provider status `NOT_FOUND`; sanitized message: “This model ... is no longer available to new users” and recommends `gemini-3.8-flash`. Direct minimal generation attempts at `gemini-3.8-flash`, `gemini-3.7-flash` and `gemini-3.6-flash` timed out before a provider response. No callable model is verified; no live transcription, coaching or end-to-end job is claimed.
- Historical independent synthetic smoke results remain: R2 upload/download/checksum/signed URL/delete passed with a 42-byte fixture; River TTS returned HTTP 200; Sia TTS returned HTTP 402; LiveKit health and scoped non-publishing token returned HTTP 200. These do not establish a complete integrated pipeline.
- Full native recording → R2 → Gemini → ElevenLabs → mobile playback has **not** passed end to end. Backend is not deployed and required Ari API secret, approved development-account allowlist and isolated persistent job path are not configured in the service environment. Physical v0.3.1 device acceptance has not been performed.

### Git and deployment status

- HEAD and remote `main` remain at source checkpoint `c2653d43db49cfc7f90e42b0a8c9c3498f898f5f`. `.git` is read-only in this workspace. No commit or push was attempted. The working tree contains earlier v0.3 changes plus this v0.3.1 pass; see `git status --short` for exact paths.
- No production deployment, external exposure, app installation, paid service activation, customer recording or unrelated R510 change occurred.
- Operator preparation and secure secret generation/setup commands are documented in [BACKEND-OPERATIONS.md](BACKEND-OPERATIONS.md). Do not run the service or create external access until the operator authorizes it.

The v0.3.1 source/build milestone is ready for supervised physical review; the cloud acceptance gate is still blocked on an actually callable Gemini model, approved backend setup and real synthetic device-to-service acceptance. Phase 1.5 remains parked at its Pixel gate; v0.4+ work remains roadmap-only.

## Ari v0.3.2 Preview 2 — History refinement (2026-11-28)

- Replaced stacked History section cards with default-selected Conversations, Recordings and Activity pill tabs. Added safe-area header, local search, independent section scroll offsets, subtle transition/haptics, chronological work lists and truthful Conversations empty state.
- Preserved root-owned centralized playback. Added regression coverage for 20 History section transitions and released-player lifecycle handling.
- Verification: `npm run typecheck` passed; Jest 11 suites / 28 tests passed; backend Node tests 11/11 passed; isolated Android release build succeeded in 8m43s.
- Archived `artifacts/releases/ari-v0.3.2-preview.2.apk` (95,614,296 bytes), version 0.3.2 / versionCode 11 / package `com.mmg.field.dev`; SHA-256 `47d3df0ec9e0fa50d70c20f35231242d4acc9a4e4874ebbd4a2e7f010e3d2a51`. APK signature matches preserved Preview 1. Its embedded Android bundle is present. Preview 1 checksum was reverified and its archive was not overwritten.
- No device was attached; Preview 2 physical review remains required. The user reported Preview 1's earlier navigation crash symptoms appeared resolved; this does not count as Preview 2 acceptance.
- Handoff: `DEVELOPMENT-HANDOFF-LATEST.md` and versioned copy `artifacts/releases/ari-v0.3.2-preview.2-DEVELOPMENT-HANDOFF.md`. No source commit or GitHub release was made; APK was built from a dirty workspace snapshot and cannot be associated with inspected HEAD `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`.

## Ari v0.3.3 adaptive appearance and design references — 2026-11-28

- Added `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md`; AGENTS.md, GOAL.md and ROADMAP.md now require consultation of matching local references before screen work and preserve approval/provenance distinctions.
- Read the pack's `REFERENCE-INDEX.md` and individually inspected all 13 PNGs in `approved-designs/originals/` and `approved-designs/static-recreations/`. The index identifies Daily Debrief as the exact approved conversation upload; the five other library originals have unverified individual approval; the seven static recreations are illustrative. No sample content is represented as implemented product data.
- Reference media remain unchanged and Git-ignored. They must remain excluded from source checkpoints, APKs, handoffs and GitHub releases absent operator review.
- Verification: `npm run typecheck` passed; Jest 11 suites / 34 tests passed; `npm run test:backend` passed 11/11; `EXPO_NO_TELEMETRY=1 npx expo export --platform android` passed (4.68 MB Hermes export); `git diff --check` passed. Targeted pattern scan of `app/`, `src/`, and `backend/` found no private-key markers, AWS access-key patterns or long literal bearer tokens. This was not a full source/history scan. ADB reported no attached device.
- Isolated Android build passed with Expo prebuild and `./gradlew --no-daemon --console=plain assembleRelease` in a temporary source copy, using the isolated SDK at build setup. Build completed in 17m34s with package `com.mmg.field.dev`, version `0.3.3`, versionCode `12`, and an embedded `assets/index.android.bundle` (3,061,612 bytes). APK size 95,630,776 bytes; SHA-256 `6abfb8134833b4b47acf5665c5e36f5290c4e699c7014a03ec4c94a1bbc93a37`. Signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` matches archived v0.3.2 Preview 2.
- APK listing confirms `Ari` label and no reference-library media. A targeted scan of the embedded JS bundle found no Google API key, AWS access-key or private-key markers; this scan is not comprehensive.
- Archived uniquely as `artifacts/releases/ari-v0.3.3-preview.1.apk`; its `.sha256` verifies, and the versioned sanitized handoff is `artifacts/releases/ari-v0.3.3-preview.1-DEVELOPMENT-HANDOFF.md`. `DEVELOPMENT-HANDOFF-LATEST.md` contains the full current report. Prior APK archives were not overwritten. The APK was compiled from an isolated copy of a dirty worktree; no exact Git-commit correspondence is asserted. No GitHub writes or device install occurred.
- This pass did not retest live cloud providers. Historical independent smoke results are described separately in the handoff; live Gemini transcription/analysis and the full native-to-cloud pipeline remain unverified. Physical theme, sunlight and particle performance acceptance remain open.

## Ari v0.4.0 recording reliability source pass — 2026-11-28

- Preserved `artifacts/releases/ari-v0.3.3-preview.1.apk`; its recorded SHA-256 remains `6abfb8134833b4b47acf5665c5e36f5290c4e699c7014a03ec4c94a1bbc93a37`.
- Confirmed Expo Audio SDK 54.0.38 / `expo-audio` 1.1.1 generates Android microphone foreground-service support when `enableBackgroundRecording` is enabled: microphone service permission/type and an ongoing notification with app-open and deliberate Stop actions. The app now checkpoints rather than finalizing solely on backgrounding, and the recorder component no longer calls `stop()` from unmount cleanup against a hook-managed native object. A single recorder remains mounted by the root shell across internal navigation.
- Added serialized start/finalize gating, explicit in-app stop confirmation, interruption-origin separation, recording duration UI, a cross-tab active-session banner, sign-out blocking during capture, and startup metadata recovery path. Added an advisory audio-route probe that does not stop a session when route enumeration fails. App config and app/package metadata now identify v0.4.0, Android versionCode 13; the development package remains `com.mmg.field.dev`.
- Existing guardrails remain 10 minutes per capture, 14 MiB Android file ceiling, 512 MiB encrypted queue cap and 15 MiB backend upload limit. This release does not add segmented/resumable long-session upload. Expo Audio’s active capture file is plaintext in app-private cache until encrypted finalization; an interruption after file loss can recover metadata but not reconstruct missing audio. No claim of native streaming encryption is made.
- Added keyed per-account/session operation locks around upload/acknowledged local cleanup, retry and delete to reduce duplicate or delete-vs-worker races. Added recording transition and lock regression tests. Updated architecture, roadmap, acceptance and master directive with actual capabilities and limits.
- Verification: `npm run typecheck` passed. `npm test -- --runInBand`: 13 suites, 40 tests passed. `npm run test:backend`: 11/11 passed. `git diff --check` passed. Provider-independent backend tests cover account isolation, checksum/idempotency, fail-closed authorization, scoped tokens/rates, bounded Gemini 503 fallback, evidence validation, persistent-job recovery and no fabricated results.
- Synthetic live provider smoke (latest execution; no customer data): ElevenLabs authenticated, verified River is available, generated 69,424 bytes of synthetic speech; R2 synthetic object upload/read-back checksum, short-lived signed read and cleanup passed; LiveKit returned HTTP 200 and the scoped token denied publishing by default. Gemini model discovery returned 49 generateContent models and selected `gemini-3.8-flash`; structured text coaching and synthetic audio transcription both timed out at 45 seconds, so Gemini processing did **not** pass. The smoke cleaned its temporary R2 test object. This is not a full mobile-to-cloud end-to-end test.
- Repository HEAD is `7ec1121d75cd2670841ef1cbcc01b54eb89c3597` (the local `origin/main` tracking ref currently matches); the actual GitHub source history has separately advanced and diverged in Work’s clone. The worktree is dirty and `.git` is read-only here. No commit, push, tag or release was made; exact source-to-APK correspondence will not be claimed. Physical v0.3.3 acceptance remains pending; no ADB device is attached.
- Android build uses an isolated temporary source copy, offline npm cache, existing development signing keystore, and the isolated SDK. Build outcome and artifact metadata will be appended after verification. No original `android/` directory, old release or device installation is modified.

### v0.4.0 Preview 1 build evidence

- The Android JS export passed and emitted a 4.69 MB Hermes bundle. Expo prebuild succeeded in `/tmp`; generated Android project targets SDK 36/NDK 27.1.12297006 and declares microphone foreground-service permissions/service. The first Gradle run was blocked by a read-only Expo state path, and the first retry exposed an in-process Kotlin compilation issue. The successful isolated retry redirected Gradle/Expo cache state to `/tmp` and completed `assembleRelease` successfully in 9m46s.
- Archived uniquely as `artifacts/releases/ari-v0.4.0-preview.1.apk`; size 95,635,435 bytes; SHA-256 `cf7a02943ef589c8702d807d8fb569b46f9e6092cec2a1ef2fd8cd03734ae42a`. `aapt` confirms label Ari, package `com.mmg.field.dev`, version 0.4.0, versionCode 13. `apksigner` confirms certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, matching v0.3.3 Preview 1. Embedded `assets/index.android.bundle` is present (3,066,892 bytes). Matching checksum verification passed.
- Targeted secret-pattern checks: no matches in app/source/backend/test/docs paths, APK JS bundle or 11 reachable local commits. `gitleaks`, `trufflehog` and `detect-secrets` were unavailable; this is not an exhaustive scan. The private visual references were excluded from the isolated build and are not in the APK. No physical device is connected and no install occurred.
- Handoff: full sanitized report in `DEVELOPMENT-HANDOFF-LATEST.md` and versioned copy at `artifacts/releases/ari-v0.4.0-preview.1-DEVELOPMENT-HANDOFF.md`. The APK was built from a dirty worktree snapshot; exact source-to-APK commit correspondence is not verified. Local HEAD/tracking ref is `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; read-only `ls-remote` observed GitHub `main` at `61faabf7e3c000b003b7333d801f65ad16b0aaf3`. Source changes require reconciliation/checkpoint with Work; this environment cannot write `.git`. No GitHub release was published.

- v0.4.0 Preview 1 device evidence: operator confirmed screen-off recording; screenshot confirmed an ongoing recording notification. Full physical acceptance and Gemini generation remain pending. Exact dirty-build correspondence to the source checkpoint is unverified.
