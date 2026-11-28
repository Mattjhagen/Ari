# MMG Field progress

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
- Confirmed `/home/matt/MMG-Field` was empty apart from GOAL.md; no existing Field template was inherited.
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
- APK: `/home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`; package `com.mmg.field.dev`; version `0.2.0`; versionCode `7`; SHA-256 `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`.
- APK signature verified: Android Debug signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. This is the repository’s existing development signing configuration; certificate continuity against the archived preview APK was not independently checked in this environment. No device install or physical microphone/playback test was run.
- A source secret-pattern scan found only environment variable names, empty `.env.example` entries, and backend header/config references; no credential values were detected. `git diff --check` passed. No production service, real customer recording, or paid feature was activated.
- GitHub checkpoint was attempted, but this managed workspace mounts `.git` read-only (Git could not create `.git/index.lock`), and the GitHub connector rejected a write because its approval policy is set to never. No remote commit or push occurred; source changes remain in the working tree.
- Remaining limits: encrypted local audio queue and verified R2 acknowledgement/deletion, durable restart-safe backend job runner/API, full Gemini pipeline success, R2 playback URLs, preview audio caching, onboarding voice picker, and physical device acceptance.

- APK: `/home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`
- SHA-256: `ec61c25a8736d59f9785bc674965ca42dbb54f9514fd45c81b42af5e9c4e1ef3`
- Build log: `/home/matt/MMG-Field-build.eCJhAA/assemble-logo.log`

The launcher artwork update was rebuilt locally and installed over the existing Pixel 11 development app. Cold launch passed.

## Phase 1.5 native build

- R510 ARM64 build passed, including the branded native splash generated by Expo Splash Screen. Final incremental Gradle build time was 58 seconds.
- TypeScript passed and Jest passed 10 tests across 6 suites. Android export and the embedded Hermes bundle were verified.
- Added Expo Sensors 15.0.8, Expo Haptics 15.0.8, React Native SVG 15.12.1 and Expo Splash Screen 31.0.13.
- APK: `/home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`
- Package `com.mmg.field.dev`, Android version code 2, existing development signature. APK size 36,993,123 bytes. Embedded bundle 2,906,428 bytes.
- SHA-256: `200cc8e5683f9099146434c4d1c97f8e0311404478511da4b23169e9d51f49ba`
- Build log: `/home/matt/MMG-Field-build.eCJhAA/assemble-phase15-splash.log`
- Pixel installation, frame timing, battery use, tilt and viewport acceptance remain open. Sensor input uses accelerometer tilt and acceleration. Standalone yaw tracking is outside this implementation.

## Today orb and glitter revision

- Centered the original particle orb in Today’s initial viewport. The ambient glitter and motion sensor are scoped to Today, with operational content below the orb.
- Added a shared session motion profile for idle, listening, processing and speaking. Listening uses purple and gold. Speaking uses gold alone. The current build supplies idle only and does not use live audio.
- TypeScript passed, all 12 Jest tests passed and the signed ARM64 Android build passed. The Pixel gate remains open.
- APK: `/home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`
- Development package: `com.mmg.field.dev`, version code 3.
- SHA-256: `4394e4071493590ba961a8f3194896c2deb815e8430bbaa72878c02d06fd546a`
- Build log: `/home/matt/MMG-Field-build.eCJhAA/assemble-orb-palette.log`

## Agent setup and contextual Today cards

- Android version code 4 built and installed over the existing Pixel 11 development app. Verified cold launch, welcome and the agent naming step. The user can finish choosing the name and granting permissions on the phone.
- The Android tutorial explains and requests optional microphone, approximate location, physical activity and read-only calendar access. Live capture and provider data retrieval remain inactive.
- Today centers the named orb, with a separate transcript history view and an animation-only listening preview. Optional sample calendar, manager and role-relevant industry cards default to off and stay out of the listening preview.
- TypeScript and 12 Jest tests passed. APK SHA-256: `a06808a813042fa0bac32625e7763d0fa8142f35bab87b2fc07ef4b83a6c9b7b`.
