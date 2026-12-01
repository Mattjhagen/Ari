# MMG Field progress

## Final synthetic acceptance preparation — 2026-11-30

- Rechecked protected config: all five provider monetary caps now equal 1,000,000 micro-USD ($1); file mode remains 0600; Groq key/model/provider selection present. Global provider call gate remains unset/false and Groq allowlist remains empty. Live processing remains false. The persistent SQLite ledger is not yet initialized because the deployed server has not loaded the updated workspace.
- Added safe restart recovery behavior: interrupted in-flight states resume, but terminal `retryable_error` jobs now remain preserved for explicit retry instead of automatically consuming budget on deployment. Added regression coverage for preservation/defer behavior. The five existing retryable jobs remain unchanged on disk; the currently running server has not loaded this fix.
- Added a cross-account/cross-organization concurrent hard-cap test covering Groq Whisper, reasoning, persistent restart, and retry attempts. A temporary-ledger execution with the current exact $1 config admitted four concurrent 250,000-micro-USD reservations across different identities, rejected the rest, blocked duplicate retry, and remained at exactly 1,000,000 after reopen; no provider request was made.
- Verification: backend **81/81** passed; TypeScript passed; targeted budget/pipeline tests passed before the full suite (**29/29**). No mobile source change or build was made.
- Runtime remains the old `ari-backend` tmux process, listening on loopback 8787. Authenticated `/v1/session` and `/v1/recordings` each return HTTP 200; unauthenticated `/healthz` returns 401, confirming the new backend source is not deployed. Systemd unit remains absent/inactive.
- R2 bucket public-access state is still unverified and no Cloudflare dashboard/API control is available here; no upload occurred. Pixel is present with no Ari process/recorder/scheduled job. iPhone is not connected to this R510. The saved Pixel recording/playback and any iOS in-flight upload cannot be checked from this session.
- Deployment, gate activation and live acceptance remain blocked on protected-env write/deploy controls and owner confirmation of R2 privacy/device quiet state. The $1 synthetic authorization is already granted; no additional spend approval is needed.

## Authorized live synthetic acceptance preflight — 2026-11-30

- Operator authorization is recorded for synthetic-only Groq transcription/reasoning and private R2 test operations with a maximum cumulative provider spend of $1, plus quiet-window deployment. No live calls, uploads, restart or deployment were made in this preflight.
- Protected env file remains mode 0600; Groq key/model/provider configuration and R2 S3 config are present. All five $1 micro-USD cap values are missing; cloud gate is unset and Groq allowlist empty. SQLite usage ledger file does not exist yet. Because the workspace cannot write outside `/home/matt/MMG-Field` and `/tmp`, operator must set protected env values before any live call. Exact values and rationale are in `DEVELOPMENT-HANDOFF-LATEST.md`.
- Backend API reports five prior synthetic `retryable_error` jobs and zero active jobs. A restart recovers them. Owner confirmation is needed whether they may be included in this bounded run so they do not produce surprising provider calls. Pixel has no active Ari process, foreground recorder or scheduled Ari job; the installed package is non-debuggable and local audio/upload queue cannot be inspected by ADB. Operator playback check remains outstanding.
- Cloudflare R2 credentials are configured and storage code omits public ACLs, but account-level public `r2.dev`/custom-domain settings cannot be verified without dashboard or Cloudflare API access. No upload until that setting is confirmed.
- Runtime on port 8787 remains older than workspace (`/healthz` returns 401); no deploy was attempted because private-bucket verification, protected caps, Pixel local recording verification and handling of five recovery jobs are unresolved. Latest completed automated baseline remains backend 80/80, mobile 50/50, TypeScript and diff checks; this preflight made no source-code changes and reran no suites.
- Preview 4 and its checksum/tag remain unchanged. The workspace is dirty on `release/v0.8.0-preview.4`; no commit or APK rebuild.

## Provider budget and quota enforcement — 2026-11-30

- Audited provider factory routes: Groq transcription, analysis, chat, and guarded voice routes all use the durable `budgetGuard`; legacy direct smoke runners are hard-disabled. Provider calls require the global gate, exact allowlist, positive numeric caps, reservation context, and persistent SQLite reservation.
- Hardened shared adapter serialization so parallel jobs cannot reconcile usage from another request's mutable adapter state. Analysis reservations include fixed prompt overhead. Transcription spend and Whisper audio-quota reservations use the configured server maximum duration rather than untrusted client duration.
- Groq free-tier reservations persist request/token/audio usage. Locally exhausted quota windows now return bounded retry delays; an individually oversized request fails without provider access. 429 worker retries persist their next deadline; ambiguous billable outcomes cannot be retried through the API until reconciled.
- Added provider-factory tests proving Groq transcription, structured analysis, chat and missing-context fail-closed behavior; added tests for exact $1 configuration, persistent Whisper hourly audio quota, durable 429 retry, and ambiguous retry blocking.
- Verification: backend 80/80; mobile 50/50 (17 suites); TypeScript; syntax checks; `git diff --check` passed.
- Protected environment check: Groq/R2 credential settings present (values not displayed), env file mode 0600. Provider gates are disabled and all five numeric ledger caps are still missing. No real Groq/R2 calls occurred. Exact effective Groq project quotas and remote R2 public-access policy remain unverified.
- Operator confirmation for one synthetic-only R2 + Groq test under a $1 maximum provider expenditure was requested and is still pending. Do not enable any gates before confirmation and a quiet-window runtime deployment.
- Later read-only Pixel check showed unlocked screen and no active recording foreground service. The saved recording's integrity/playback remains unverified; no media or app data was read or changed.

## Dual-platform field beta continuation — 2026-11-30

- Preserved Preview 4 and its tag/artifact; no release build, commit, push, runtime restart, R2 operation, live Groq request, or iOS branch change was made.
- Added `SHARED-BACKEND-API-CONTRACT.md` from the current server routes and Android client. This is the shared wire contract for the separate Mac/iOS session; iOS compatibility and physical acceptance remain unverified.
- Added an authenticated API → checksum-verified mocked storage → mocked transcription/analysis → durable job retrieval integration test. It verifies idempotent repeat upload and cross-account denial. Mock output is not live intelligence acceptance.
- Tests: backend 75/75, mobile 50/50 (17 suites), TypeScript passed, `git diff --check` passed.
- Groq credential/model settings are present in protected config, but spending ceilings are missing and provider authorization gates remain disabled. No live inference or R2 write occurred.
- Pixel 11 still reports Ari's microphone foreground service actively recording. The phone is locked; ADB could not stop its non-exported service. The operator must unlock and tap End recording, then verify local playback. Do not force-stop or clear app data.
- Readiness remains NO-GO for real customer capture/cloud processing and for overall dual-platform field beta. See `DEVELOPMENT-SESSION-REPORT-2026-11-30-r2.md` and `DEVELOPMENT-HANDOFF-LATEST.md`.

## Ari AI v0.8.0 cloud intelligence implementation — 2026-11-29

- Began from the actual v0.7.0 Preview 1 baseline (versionCode 16); prior archives remain unchanged. Worktree was already extensively dirty and `.git` is read-only; no commit, push, or release has been made.
- Official Ari Web star master/geometry copied into `assets/branding/ari-ai/`. `app.json` now labels the app “Ari Ai”, version 0.8.0 / Android versionCode 17, and uses generated adaptive/monochrome assets while retaining `com.mmg.field.dev`. In-app particle orb remains; splash continues to use orb artwork. Physical device branding is not yet verified.
- Hardware check: Xeon E5620 host lacks AVX2/FMA and has no detected GPU. A single Qwen3 0.6B JSON diagnostic took 133.4s (41.68s first token, 240-token response, 100% CPU) and produced invalid/unsubstantiated classification/evidence. Per operator direction, local LLM inference has been removed from the commercial roadmap; no further model benchmark/download will be done.
- Isolated synthetic local Whisper check used the existing `backend/intelligence/LocalWhisperAdapter`, a temporary `/tmp` venv/model cache, and a synthetic 17.02-second flite WAV. It returned 4 English timestamped segments in 3.881s reported processing time; speaker identity remained Unknown. This is not cloud transcription and is not connected to the protected running backend configuration.
- Added OpenAI Responses reasoning adapter with explicit provider/model selection, bounded token/input/deadline, cancellation, `store:false`, strict transcript/evidence validation, safe error reporting, and unpriced usage provenance. No OpenAI credential was present in the inspected protected configuration; no live OpenAI request was made. Gemini had prior timeout/503 failures; no repeated probe was made.
- Backend processing records bounded per-stage provider attempts and provenance, latency, safe error codes, available usage, and `null`/`unpriced` cost where no reviewed rate card exists. Added recovery regression proving provider failure preserves transcript and does not fabricate coaching/TTS.
- Added AI provider, conversation intelligence, coaching evidence, audio session, usage metering, licensing contract and brand standards. Provider and release acceptance gates are in `ACCEPTANCE.md` and current roadmap.
- An operator approval question for a single synthetic cloud request within a $1 cap remains pending. Until approval arrives, no potentially billable provider request will be made. The runtime backend and protected environment remain untouched.
- Final verification: `npm run typecheck` passed; Jest 15 suites / 46 tests passed; backend Node tests 35/35 passed; `git diff --check` passed; Android Expo export and isolated prebuild passed. An isolated SDK/Gradle `assembleRelease` completed successfully in 22 minutes after adding NDK 27.1.12297006 to a temporary SDK mirror. The original workspace Android tree and shared SDK were not regenerated/modified.
- Archived new APK `artifacts/releases/ari-v0.8.0-preview.1.apk` (100,576,849 bytes), checksum `23555585cf3469d3c7961bd1adab2ace5e4e84aaf1054593bf2913bbd27d5f0f`, package `com.mmg.field.dev`, version 0.8.0 / versionCode 17, signer fingerprint matching v0.7.0 Preview 1, application label Ari Ai, adaptive icon resource set and embedded JS bundle verified. Matching SHA file and versioned handoff archived. `DEVELOPMENT-HANDOFF-LATEST.md` refreshed.
- The temporary copy of the development keystore used by the isolated Gradle build was removed after signer verification; the original signing identity file remains intact.
- Wireless ADB `install -r` succeeded on the paired Pixel; app data was not cleared and package/signature continuity allowed the upgrade. React Native logged `Running "main"` and no fatal exception was observed in the bounded log sample. Device was locked during the UI check; no app-screen/icon visual acceptance is claimed. Temporary captures were cleared; no display/font settings were altered.
- Current live intelligence status: no live cloud request or paid API use in v0.8. Isolated synthetic Whisper transcription persisted in a temporary processing job; a deliberately unavailable analysis stage left the job retryable and produced no fake coaching/TTS. Gemini generation remains historically timed out/HTTP 503; OpenAI adapter is mock-tested only. Full cloud pipeline remains blocked pending provider credentials/credits and explicit spending approval.
- Source is still dirty on `main` at `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; `.git` is read-only. APK was built from a copied dirty source snapshot, so exact source-commit correspondence is not claimed. No GitHub publication, backend restart, paid activation, customer-data processing or Ari Web edit occurred.

## Commercial licensing architecture directive — 2026-11-29

- Added licensing, subscription-entitlement, activation, billing and enterprise architecture specifications; updated permanent agent guardrails, master goal, roadmap and acceptance criteria.
- Source audit: current backend uses expiring HMAC bearer tokens scoped to an account and token revocation IDs. There is no commercial organization membership, trial/subscription source of truth, entitlement engine, seat allocation, activation-key redemption, payment webhook, owner console, or signed offline license. Existing JSON/process-local persistence is not a multi-instance licensing authority.
- This is architecture groundwork only. No auth behavior, active development account, running service, provider config, billing, account data, Git history or release artifact changed. No paid or external service was activated.
- Checks for this documentation-only update have not yet been run. The worktree was already dirty; no Git operation, build, install, deployment or service restart was performed.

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
- Confirmed `$HOME/MMG-Field` was empty apart from GOAL.md; no existing Field template was inherited.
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
- APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`; package `com.mmg.field.dev`; version `0.2.0`; versionCode `7`; SHA-256 `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`.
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
- v0.3.0 native build: `./gradlew --no-daemon --console=plain assembleRelease` passed on the isolated SDK/NDK. APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`, 92 MB, package `com.mmg.field.dev`, version `0.3.0`, versionCode `8`; SHA-256 `5ad0305959ec4ab31e8d78468700f5360d9eae0bba92ac57680371e89441f769`. `aapt` verified package/version and `apksigner` verified signature SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, matching archived v0.2.0. Archived APK still hashes to `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`. Narrow scan of the APK for provider-key patterns found no matches. No device install was performed.
- Source checkpoint: Git writes are unavailable in this managed workspace (`.git` is read-only); no commit or push was attempted for v0.3.0. No R510 service files were modified and no provider credential values were read or emitted.

- APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`
- SHA-256: `ec61c25a8736d59f9785bc674965ca42dbb54f9514fd45c81b42af5e9c4e1ef3`
- Build log: `$HOME/MMG-Field-build.eCJhAA/assemble-logo.log`

The launcher artwork update was rebuilt locally and installed over the existing Pixel 11 development app. Cold launch passed.

## Phase 1.5 native build

- R510 ARM64 build passed, including the branded native splash generated by Expo Splash Screen. Final incremental Gradle build time was 58 seconds.
- TypeScript passed and Jest passed 10 tests across 6 suites. Android export and the embedded Hermes bundle were verified.
- Added Expo Sensors 15.0.8, Expo Haptics 15.0.8, React Native SVG 15.12.1 and Expo Splash Screen 31.0.13.
- APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`
- Package `com.mmg.field.dev`, Android version code 2, existing development signature. APK size 36,993,123 bytes. Embedded bundle 2,906,428 bytes.
- SHA-256: `200cc8e5683f9099146434c4d1c97f8e0311404478511da4b23169e9d51f49ba`
- Build log: `$HOME/MMG-Field-build.eCJhAA/assemble-phase15-splash.log`
- Pixel installation, frame timing, battery use, tilt and viewport acceptance remain open. Sensor input uses accelerometer tilt and acceleration. Standalone yaw tracking is outside this implementation.

## Today orb and glitter revision

- Centered the original particle orb in Today’s initial viewport. The ambient glitter and motion sensor are scoped to Today, with operational content below the orb.
- Added a shared session motion profile for idle, listening, processing and speaking. Listening uses purple and gold. Speaking uses gold alone. The current build supplies idle only and does not use live audio.
- TypeScript passed, all 12 Jest tests passed and the signed ARM64 Android build passed. The Pixel gate remains open.
- APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`
- Development package: `com.mmg.field.dev`, version code 3.
- SHA-256: `4394e4071493590ba961a8f3194896c2deb815e8430bbaa72878c02d06fd546a`
- Build log: `$HOME/MMG-Field-build.eCJhAA/assemble-orb-palette.log`

## Agent setup and contextual Today cards

- Android version code 4 built and installed over the existing Pixel 11 development app. Verified cold launch, welcome and the agent naming step. The user can finish choosing the name and granting permissions on the phone.
- The Android tutorial explains and requests optional microphone, approximate location, physical activity and read-only calendar access. Live capture and provider data retrieval remain inactive.
- Today centers the named orb, with a separate transcript history view and an animation-only listening preview. Optional sample calendar, manager and role-relevant industry cards default to off and stay out of the listening preview.
- TypeScript and 12 Jest tests passed. APK SHA-256: `a06808a813042fa0bac32625e7763d0fa8142f35bab87b2fc07ef4b83a6c9b7b`.

## v0.3.1 security and cloud integration pass — 2026-11-28

### Preserved baseline and source/build evidence

- Preserved the prior v0.3.0 APK before changing build output: [ari-v0.3.0.apk](artifacts/releases/ari-v0.3.0.apk), 96,333,960 bytes, SHA-256 `5ad0305959ec4ab31e8d78468700f5360d9eae0bba92ac57680371e89441f769`.
- Built v0.3.1 locally with `./gradlew --no-daemon --console=plain assembleRelease` on the isolated SDK/NDK. The build passed; Android JS export also passed and produced a 4.63 MB Hermes bundle.
- APK: `$ARI_PROJECT_ROOT/android/app/build/outputs/apk/release/app-release.apk`; archived copy: [ari-v0.3.1.apk](artifacts/releases/ari-v0.3.1.apk), 96,340,420 bytes; SHA-256 `12e04c25f2857b00e87b6e10cebdaf247250682250ebc1d69740495410269e23`. `aapt` reports launcher label `Ari`.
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

### v0.5.0 Preview 1 build and release checkpoint (2026-11-28)

- Final verification: `npm run typecheck` passed; Jest 13 suites / 41 tests passed; backend Node tests 15/15 passed; Android Expo export passed offline; `git diff --check` passed.
- Isolated Android `assembleRelease` succeeded in 16m06s from a temporary source copy. APK: `artifacts/releases/ari-v0.5.0-preview.1.apk`, 95,642,600 bytes; SHA-256 `bcfb07100170493a58e4ff7534ae434857bdcc0c09f50efacaef22311fe13bd4`. Package `com.mmg.field.dev`, version `0.5.0`, versionCode `14`, launcher Ari. The 3,073,432-byte `assets/index.android.bundle` is present. Signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` matches v0.4.0 Preview 1. Archive checksum verification passed.
- Local/remote provider status unchanged: local synthetic Whisper passed; Gemini generation did not. Backend remains inactive; R2/River/LiveKit smoke results are historical from v0.4 and were not rerun. No end-to-end cloud pipeline or v0.5 physical-device acceptance is claimed.
- Local HEAD remains `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; worktree is dirty and `.git` read-only. APK was built from an isolated copy of the dirty workspace; exact commit correspondence is not claimed. No commit, push, GitHub release, install or prior archive overwrite occurred. See `DEVELOPMENT-HANDOFF-LATEST.md` and `artifacts/releases/ari-v0.5.0-preview.1-DEVELOPMENT-HANDOFF.md`.

### Ari v0.6.0 Preview 1 — implementation and source verification (2026-11-29)

- Added configurable public RSS/Atom registry (TechCrunch, Broadband Breakfast, NASA) and bounded source ingestion. Network protection uses strict HTTPS host allowlists, per-request public DNS validation/pinning, redirects restricted to the same registry, 8s/2MiB limits, and parser rejection of DTD/entity declarations, invalid/future publication dates and unsafe URLs. Normal refresh is cached for 15 minutes; records are deduplicated by canonical URL, limited to 500 stories/30 days, and RSS descriptions remain attributed to publishers.
- Image reuse is disabled (`imagesAllowed: false`) for all initial sources until licensing/permission is reviewed. The parser emits feed images only after explicit source-level authorization; the app bundle does not contain third-party images.
- Added authenticated Intel source/feed/preferences/detail/action/refresh API and native editorial Intel UI with category browsing, source/date attribution, article detail/original source link, personalization, save/follow/feedback, account-scoped SQLite offline cache/actions, honest empty/offline status and explicit unavailable summary/Q&A/audio states. No fictional stories or AI outputs were introduced. Ranking uses deterministic freshness/topic/source preferences, not model reasoning.
- Added persistent account-hashed backend preferences/actions, opt-in timezone/local-time schedule records and idempotent daily job claims. Scheduler mutations are serialized; no unattended scheduler or production service is active.
- Added optional loopback-only resource-bounded Ollama reasoning adapter using existing strict transcript/evidence schema checks. On this CPU, prior Qwen3 4B attempts timed out (60s and 240s); bounded Qwen3 14B JSON probe timed out at 150s with no response. The local inference adapter remains unverified and is not selected by default. Gemini text/audio generation has repeatedly timed out without an HTTP response; no identical diagnostics were repeated. Prior successful local Whisper transcription remains historical verified evidence, not rerun here. No real synthetic recording analysis pipeline was completed.
- Live public-feed smoke passed: 45 articles parsed from all three configured feeds in one run (TechCrunch 20; Broadband Breakfast 15; NASA 10). Article totals are time-dependent. Smoke output retains publisher, source link, dates and categories. SSRF regression work found and fixed a Node IPv4-mapped IPv6 `BlockList` interaction that had incorrectly rejected public IPv4; separate family lists now reject private/mapped loopback addresses and allow checked public IPv4/IPv6.
- An API isolation regression caught mutable shared empty account state causing a first-time account to inherit another account's saved IDs. Default account state is now deep-cloned before mutation; authenticated API tests verify account boundaries. Gemini request timeout test also now uses a referenced AbortController deadline so Node's test runner does not cancel subsequent tests prematurely.
- Verification: `npm run typecheck` passed; Jest 14 suites / 44 tests passed; backend Node tests 21/21 passed; `npm run intel:smoke` passed for all three real sources with 45 current stories; `git diff --check` passed; offline Expo Android export passed, emitting a 4.75MiB Hermes bundle.
- App version metadata advanced to v0.6.0 / Android versionCode 15. Existing generated `android/` source, signing key, prior APKs and private visual-reference files are not copied into the build source as mutable outputs; the existing local development keystore was copied only into temporary build inputs. No Git operation, remote write, install or public backend activation occurred. Exact APK-to-commit correspondence is not claimed because this worktree is dirty and Git is read-only.
- Native verification: Expo prebuild and `./gradlew --no-daemon --console=plain assembleRelease` succeeded from an isolated temporary copy using the existing Expo SDK 54/NDK 27.1.12297006 setup (17m02s initial build; 1m56s incremental build after syncing the final Intel account-switch request guard). Final APK archived uniquely as `artifacts/releases/ari-v0.6.0-preview.1.apk`, 95,674,976 bytes, SHA-256 `26f61be20d786fa18153112db86e44c713f0baaf7130676d2d7e913490a294d2`. `aapt` verifies label Ari, package `com.mmg.field.dev`, version 0.6.0, versionCode 15. Embedded `assets/index.android.bundle` is 3,105,808 bytes. `apksigner` signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c` matches archived v0.5.0 Preview 1; sidecar checksum check passed.
- Security scan: targeted source/release-note patterns found no API-key, access-key, private-key-block or bearer-token matches in the current app/backend/test/docs or embedded bundle. `gitleaks`, `trufflehog` and `detect-secrets` are unavailable and no complete Git-history secret scan was performed; do not claim exhaustive scanning. No APK was installed; all physical-device acceptance remains pending.

## Ari v0.7.0 Preview 1 — partial development checkpoint (2026-11-29)

- The previously missing v0.7.0 checkpoint was prepared from the dirty development workspace without Git writes. Version is 0.7.0 / Android versionCode 16 / `com.mmg.field.dev`; APK was built from an isolated temporary source copy. No source-to-commit correspondence is asserted.
- Implemented foundations include provider-selectable private text-conversation APIs and encrypted account-scoped persistence, loopback/resource-bounded Ollama adapter, local Whisper adapter, RSS/Atom Intel ingestion and ranking, publisher-rights-gated image parsing/rendering, account-scoped offline Intel actions, and shared responsive/accessibility helpers. These do not make AI reasoning operational.
- Actual bounded reasoning checks: Gemini generation timed out without an HTTP response after transport connectivity was established. CPU-only Qwen3 1.7B produced malformed task-level coaching content and contradicted conversation context on the second turn (cold 104.56s, warm 40.95s); Qwen3 4B/14B had previously exceeded bounded timeouts. No provider is accepted for reasoning; private AI default is disabled, and errors remain explicit. Do not present fabricated answers.
- Live public RSS smoke retrieved 45 current articles (20 TechCrunch, 15 Broadband Breakfast, 10 NASA) from three real sources. Publisher imagery remains disabled for all registered publishers pending documented reuse permissions; therefore live feed cards use Ari's fallback art, not publisher photographs.
- Automated verification: TypeScript passed; Jest 15 suites / 46 tests passed; backend Node tests 28/28 passed; `git diff --check` passed. Android JS export and isolated Gradle release compilation passed. The first revised APK packaging attempt failed in Gradle's incremental splitter without a surfaced cause; the diagnostic package retry succeeded. A further layout correction build and final Pixel screenshot are recorded in the versioned handoff.
- Physical Pixel 11: installed in place with `adb install -r` (no uninstall/data clear). Display remained 1080×2424 at 420 dpi and font scale 1.0. Initial screenshot exposed the Today synthetic-only disclaimer intersecting the floating dock; Today bottom clearance was increased and the disclaimer made explicitly two lines. Recheck the final archived build before treating this correction as accepted. No theme matrix, enlarged font, alternate viewport, full navigation loop, recording action or screen-off behavior was tested in this pass.
- Backend tmux service and its existing configuration were not restarted or changed. Provider pipeline was not run end-to-end. v0.7.0 is a partial preview, not live AI release acceptance.

### v0.7.0 Preview 1 completion checkpoint — 2026-11-29

- Rebuilt the corrected Android release in an isolated source/SDK workspace; `assembleRelease` succeeded. The verified artifact is `artifacts/releases/ari-v0.7.0-preview.1.apk` (101,773,083 bytes), version 0.7.0 / versionCode 16 / package `com.mmg.field.dev`; signer continuity matches the previously archived candidate. Its SHA-256 sidecar verifies. Existing archived v0.6.0 and earlier release artifacts were preserved.
- Final source checks: TypeScript passed; Jest 15 suites / 46 tests passed; backend Node tests 28/28 passed; `git diff --check` passed (74 tests total). The Android bundle is embedded in the APK.
- Installed in place on the explicitly selected Pixel 11 ADB transport (`[private wireless device address]`) without uninstalling or clearing data. Physically verified dark Today disclaimer and dock clearance, complete Intel category labels, article action labels, and scrolling through the last article/source section above the dock. Tested one physical viewport only: 1080×2424 px, 420 dpi, font scale 1.0. Broader responsive matrix remains pending.
- Live Intel articles were visible from configured sources. Reasoning is intentionally unavailable by default; no complete conversation-to-coaching pipeline was demonstrated. Current source registry disables third-party editorial image reuse pending permission review. Provider status and other limitations are detailed in `DEVELOPMENT-HANDOFF-LATEST.md`.
- New approved Ari Ai four-point champagne-gold star identity is recorded in AGENTS.md and DESIGN-SYSTEM.md for the next appropriate release. It is not included in this v0.7.0 APK; the current launcher/display identity remains unchanged.
- Worktree remains dirty, branch `main`; `.git` was not written. The APK was built from an isolated copy of the dirty worktree. It is not claimed to correspond exactly to HEAD or a GitHub source checkpoint.

### Ari v0.8.0 Preview 2 implementation checkpoint — 2026-11-29

- Inspected the active branch/worktree and preserved the unique Preview 1 APK, checksum and report. The device is available on two ADB transports; use the explicit serial `[private wireless device address]`.
- Read protected backend configuration through the config loader and emitted only safe booleans/selection state. Gemini and ElevenLabs keys/models are present in protected configuration, but cloud requests, synthetic processing and live processing are disabled; synthetic account allowlist is empty. No credential value was printed and no provider call was made.
- Added a backend provider capability catalog and authenticated `GET /v1/intelligence/capabilities` endpoint. It reports adapter/configuration/selection/authorization and `health=not-checked`, never keys or model IDs. Added regression coverage for auth and secret non-disclosure.
- Added a fail-closed external call gate in provider construction: global `ARI_CLOUD_PROVIDER_CALLS_ENABLED` plus the exact provider in `ARI_AUTHORIZED_CLOUD_PROVIDERS`, with adapter/configuration/task-selection checks. Updated provider smoke to require an additional `ARI_PROVIDER_SMOKE_AUTHORIZED` control before any network operation. All remain disabled in the protected environment. These safeguards do not authorize provider use or spend.
- Removed Ollama runtime settings and local Whisper from runtime provider selection/defaults. `backend/providers.mjs` now wires Gemini for transcription; local Whisper module files remain unreferenced by runtime and are not used. Added bounded Gemini timeout/output/fallback configuration and persisted provider request counts/returned token usage. Unknown cost remains unpriced; no aggregate money cap exists yet.
- Source verification so far: `npm run typecheck` passed. Backend tests passed after adapting only the mock integration configs to declare their mocked provider scope: 39/39. Earlier test attempt found 4 expected fixture/report mismatches, fixed; final pass was green. Mobile Jest suite and Android JS export/build remain pending.
- No backend service was restarted; no protected settings were changed; no paid/live provider request; no customer data; no Git write; no APK Preview 2 exists yet.
- Required operator action before live synthetic pipeline: approve a specific cloud provider/data scope and request budget, plus enable the documented protected env gates and explicitly authorize the synthetic account. Until then, real cloud reasoning/transcription and TTS remain unavailable by design.
### Ari v0.8.0 Preview 2 — cloud-gated capability work and release verification (2026-11-29)

- Cloud-only inference is enforced for runtime selection: local transcription/Ollama are not selectable by provider configuration. Added a safe authenticated capability registry for reasoning, transcription and speech providers. Status distinguishes configured/selected/authorized from verified; it never publishes secrets or unverified health claims.
- Cloud provider requests remain denied by default. Protected development configuration was inspected using boolean/status-only output: cloud calls disabled, explicit allowlist empty, synthetic processing disabled, and smoke authorization disabled. `npm run provider:smoke` exited before making network requests because its explicit authorization gate was closed. No provider calls, costs or backend restart occurred.
- Added server-side cloud call authorization wrappers, bounded Gemini timeout/output configuration, capability endpoint, provider provenance/request counts, and smoke authorization regression tests. Candidates are Together AI, Fireworks AI and Deepgram; no provider was silently activated.
- Verification: typecheck passed; mobile Jest 46/46; backend tests 40/40; Android Expo JS export passed; `git diff --check` passed. Offline Gradle `assembleRelease` passed using the existing isolated SDK/NDK/caches after copying the existing debug signing key into the isolated build workspace; no key material was displayed.
- APK `artifacts/releases/ari-v0.8.0-preview.2.apk`: version 0.8.0 / versionCode 18 / package `com.mmg.field.dev` / label Ari Ai; signing SHA-256 matches Preview 1 and v0.7.0; embedded JS bundle present. APK SHA-256: `61304f929854eb6dd8119591c60dbe89dec120a6149fe78fbd1eefa0128600ab`.
- Installed in-place on the explicitly selected Pixel 11 using `adb install -r`; no uninstall or data clear. Physical spot-check opened Today, Intel, Coaching and Settings at 1080×2424, 420 dpi, font scale 1.0. Today’s particle orb and synthetic-only notice rendered, Intel showed cached source-attributed stories, and Coaching showed truthful empty states. A sampled post-launch AndroidRuntime log had no fatal exception. This was not full screen/scroll/accessibility acceptance; remaining responsive matrix, visual assets/app drawer, recording, playback and provider flow remain pending.
- Follow-up app-drawer search physically confirmed the gold four-point star icon and exact “Ari Ai” label; Android App Info/notifications and launcher mask variants remain unchecked.
- Workspace remains dirty at base HEAD `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; Git was not written. APK is built from an isolated copy of the dirty workspace and exact commit correspondence is unverified. See the versioned handoff.

### Controlled Gemini diagnostic and Intel imagery follow-up (2026-11-29)

- Verified Gemini credentials and model configuration without outputting secrets. Model discovery returned HTTP 200 and listed `gemini-2.5-flash` with `generateContent`, but the documented `countTokens` endpoint returned HTTP 404 `NOT_FOUND` with provider detail: the model is no longer available to new users, and Google recommends a different model. Per the one-model authorization, no replacement model was tried. No generation request was issued; estimated generation spend is $0.00 of the authorized $0.10. Global/live/synthetic authorization gates remain disabled. Sanitized diagnostic record is `/tmp/ari-gemini-diagnostic-latest.json`.
- Added an isolated Gemini diagnostic command with closed-gate checks, no fallback, strict prompt/audio/output/time limits, bounded cost envelope and sanitized failure classification. The actual provider failure was classified as model unavailability. The diagnostic cannot proceed to generation until an alternate Gemini model is explicitly authorized and its pricing envelope is refreshed.
- Intel image discovery already supported RSS media metadata, image enclosures, embedded feed images, and policy-gated Open Graph/Twitter metadata; the configured publishers currently set `imagePolicy: disabled`, so no article imagery is fetched or displayed as licensed. Added authorized JSON-LD `Article` image metadata parsing with existing host/policy checks, plus explicit category illustration fallbacks for missing/broken editorial images. No publisher rights were changed and no article page was fetched.
- Ari Connect remains unverified: server token-minting dependency exists, but native LiveKit media client, server-authoritative floor arbitration, channel membership/presence and two-client test are not implemented. No LiveKit request was made.
- Verification after these changes: mobile Jest 46/46; backend Node tests 43/43; TypeScript passed; `git diff --check` passed. No APK build, backend restart, external provider generation, R2/ElevenLabs/LiveKit request or Git write occurred.

## v0.8.0 Preview 3 checkpoint — 2026-11-29

- Implemented Ari Connect orb swipe mode, hold-to-request/release-floor interaction, authenticated membership-scoped floor APIs, lease expiry and explicit unavailable transport state. Added LiveKit Expo native dependencies/configuration; actual room/media remains unimplemented and unverified.
- Intel image policies, parser provenance/JSON-LD support and editorial fallbacks reviewed. All three configured publishers remain image-disabled pending rights evidence; use labeled branded category artwork.
- Gemini diagnostic: model/account metadata and token counting succeeded; the one authorized reasoning request and one synthetic-audio request each timed out at 20 seconds. No response/usage metadata; gates restored disabled. No customer processing.
- Mobile 48/48, backend 47/47, TypeScript and diff check pass. Android release assembled as v0.8.0 versionCode 19.
- Physical Pixel 11 installed via in-place ADB upgrade; Today gold orb, both mode swipes, honest disconnected Connect UI, Intel fallback/story, scroll-to-end navigation clearance, Coaching and Settings were inspected. Full audio, configured PTT, additional layouts/appearances remain untested.
- APK, SHA-256 and versioned handoff archived. Workspace remains dirty; build source-to-commit correspondence is unverified and no GitHub publication occurred.
- Final Preview 3 test rerun: mobile 48/48 and backend 48/48 (16 suites each); typecheck passed. APK checksum verifies from its archive directory. Targeted credential-pattern scan found no source matches; one APK `xi-…` heuristic hit was an Expo icon glyph catalog false positive. Full Git-history scan unavailable/not run.

## v0.8.0 Preview 4 implementation work — 2026-11-29

- Corrected floor state lookup/release to consistently use the authorized shared room key. Floor ownership is durably reserved before LiveKit permission changes; permission grants/revocations are sequenced against that reservation. Added exact account/device/lease heartbeats and expiry cleanup. If permission revocation fails, the server retains a busy revocation-pending lease and retries rather than allowing a competing publisher.
- Added a LiveKit server transport adapter. Room tokens are destination scoped, two minutes, subscribe-capable and initially non-publishing. Floor grant elevates only microphone publishing; release/lease expiration revokes it. LiveKit activation requires `ARI_LIVEKIT_ENABLED=true`, all three protected credentials, and explicit server account-channel memberships.
- Added the mobile native room owner using the existing pinned LiveKit SDK: receive-only join, explicit native audio session, mic activation only after floor grant, publication confirmation, local mic shutdown on release/reconnect/background, and remote active-speaker receiving state. Web fallback is explicitly unavailable.
- The protected development configuration was checked for presence only. LiveKit credentials are present, but `ARI_LIVEKIT_ENABLED` and channel memberships are absent. No hosted connection/request was made. Physical two-client voice acceptance is blocked until operator authorization, synthetic membership configuration, and a second authenticated client are available.
- Added Groq chat reasoning and Whisper transcription adapters behind the existing global+provider allowlist. Reasoning output reuses Ari's local analysis/evidence validation. Whisper segment times are checked against duration and transcript; speaker identity remains Unknown. Capability registry now identifies the implemented adapter.
- Provider readiness: no Groq API credential is present; Gemini credential exists but its prior diagnostic model failed and the operator directed no repeated generation retry. No cloud request was made. Cost is still marked unpriced; a durable pre-call spend reservation/cap is absent, so external Groq calls remain unauthorized and blocked. Current published candidate rates and exact configuration are in `AI-PROVIDER-STANDARD.md`.
- Intel image policy audit remains 0/3 publishers authorized for authentic imagery: TechCrunch, Broadband Breakfast and NASA remain disabled pending the listed rights/attribution/cache evidence. Category-specific fallback artwork remains the only approved display path; no article images were fetched or reclassified.
- Verification: TypeScript passes; mobile Jest 48/48; backend Node tests 60/60. These include mocked LiveKit permission/token policy and Groq adapter tests only. They do not demonstrate a hosted PTT call, live cloud inference, or two-client media.
- `app.json` Android versionCode is prepared as 20 for the next preview; the generated native APK has not been built or installed.
- Git/source release gate: `.git` metadata is not writable in this execution environment. Workspace remains dirty, and no Preview 4 APK build was started. `git diff --check` passes. Gitleaks/TruffleHog are not installed; a complete history secret scan remains outstanding. `PREVIEW4-STAGING-MANIFEST.txt` contains an explicit 107-path candidate list and excludes APK archives, one unreviewed older handoff, and unneeded Ollama/local Whisper runner artifacts. Operator review, scanner/history review, commit and clean-checkout build are required before any Preview 4 release build.
# Post-Preview 4 shared backend checkpoint — 2026-11-30

- Operator confirmed backend restoration and Intel sync on iPhone. Authenticated development capability request succeeded with HTTP 200; cloud calls remain disabled. No protected values were printed.
- Added minimal `/healthz` response and regression test. Prepared systemd service and periodic liveness checker retaining the existing working tree, protected environment file and job directory. Migration commands are documented; no install, enable, restart, or tmux transition was performed. New endpoint requires coordinated restart before live use.
- `npm run test:backend`: 61/61 passed. `node --check backend/server.mjs`, `systemd-analyze verify` (prepared unit copies), and `git diff --check` passed. No Android build.
- Groq credential/models absent; capabilities report `configuration-incomplete`; cloud gate remains false. LiveKit credentials present, but Connect enablement/memberships absent. No paid request or hosted media connection.
- Added permanent Android/iOS release artifact immutability rules to AGENTS.md and RELEASE-WORKFLOW.md. No existing artifact changed.
- Working-tree changes are after Preview 4 commit and remain uncommitted; Preview 4 source/tag/APK/checksum/signature are unchanged.
# 2026-11-30 continuation checkpoint

- Preserved Preview 4 on `ae9caab77f62f9cc04f768706b9cb1de6c29df7b`; no APK rebuild, app install, release overwrite, or Git write.
- Existing tmux backend remains active; `/healthz` unauthenticated probe returned 401 because current process predates its route. Systemd migration was not performed without a quiet window. Corrected the runbook to prevent port-owner overlap and specify rollback.
- Added a persistent single-process usage reservation ledger with idempotency, hard/period limits, ambiguous outcome retention, and four tests. It is not yet integrated into provider calls or suitable for multi-process deployments; cloud gates remain disabled.
- Verification: 48 mobile tests, 66 backend tests, TypeScript, syntax, and `git diff --check` passed.
- Full session evidence and blockers: `DEVELOPMENT-SESSION-REPORT-2026-11-30.md`.

## Immediate field-beta stabilization — 2026-11-30

- Preview 5 revision 1 built and installed as an update (versionCode 22; SHA-256 `ba01c6ff4358fc6198b6c22f0399aad53d0fec92ba1ecd510e0c090952cd8106`). Manifest has notification, microphone foreground-service and record-audio permissions. Signer continuity verified; Preview 4 preserved.
- Pixel consent/permission path started a real recording. The microphone foreground service remained active during a two-minute screen-lock interval. Device remains locked; Android denied an ADB attempt to call the app's non-exported Stop service. Recording is not confirmed stopped/finalized/encrypted/playable; owner must unlock and stop it. No force-stop or data clear was used.
- Added opt-in server Entra token validation with synthetic RSA tests. Development authentication remains default; Entra product access fails closed without a server entitlement resolver. Native MSAL, durable licensing records and live login remain incomplete. No service restart or live auth.
- Verification: mobile 50/50, backend 73/73, TypeScript and diff check passed. No Groq/R2 request or spend. Intel latest observed source imagery: 0/45 authentic and 45/45 branded category fallbacks; publishers remain permission-disabled.
- Readiness: **NO-GO for recording-to-coaching with customer data** while local finalization is unverified and cloud processing is not live-accepted. Full detail: `FIELD-BETA-STABILIZATION-2026-11-30.md`.
