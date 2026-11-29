# Ari v0.4.0 Preview 1 — Development Handoff

**Date:** 2026-11-28
**Status:** Screen-off recording reported and ongoing notification observed; full physical acceptance and live Gemini processing remain pending.
**Release class:** Development prerelease for supervised device testing.

## Executive summary

This checkpoint advances the dirty v0.3.3 Preview 1 source work toward native recording reliability. It adds guarded recording state transitions, explicit end confirmation, background checkpointing, persistent cross-tab recording indication, account/session-scoped operation serialization and source regression tests. The approved four-tab navigation, History, adaptive appearance, particle-orb work and root-owned playback remain in the source snapshot.

An Android release APK compiled successfully from an isolated copy of the current uncommitted workspace. Its package, version, build number, embedded Hermes bundle and signing certificate were inspected. The APK retains the development signing identity and is archived without replacing earlier files. It is **not** tied to a clean source commit; exact APK-to-commit correspondence is unverified.

TypeScript, Jest and backend tests passed. R2, ElevenLabs River and LiveKit passed isolated synthetic provider checks. Gemini model discovery passed, but text generation and synthetic audio processing timed out after the bounded 45-second request timeout. No transcript, coaching, mobile-to-cloud end-to-end pipeline or full physical-device acceptance is claimed.

## Changes since v0.3.3 Preview 1

- Added a recording command gate (`idle → starting → recording → finalizing`) that rejects duplicate starts/stops and allows stop only from explicit confirmation, an observed system interruption or the configured duration limit.
- Retained Expo’s root-level recorder across internal tab navigation and changed AppState background handling to persist a metadata checkpoint instead of automatically stopping/finalizing capture.
- Removed recorder stop calls from component-unmount cleanup to avoid racing Expo Audio’s hook-managed native object release. The last URI/state is checkpointed for next-launch recovery when the native file still exists.
- Added a clear explicit synthetic role-play consent prompt, Android notification permission education, in-app duration display, audio amplitude callback, advisory input-route tracking and a persistent active-recording banner on other tabs. Sign-out is blocked while capture is active.
- Serialized upload, retry, verified local cleanup and delete operations by account/session to reduce duplicate and delete-versus-worker races.
- Added regression tests for recording transitions and keyed operation serialization; extended the provider smoke harness to select a general-purpose Gemini model and report sanitized model failures.
- Updated GOAL.md, ARCHITECTURE.md, ROADMAP.md, ACCEPTANCE.md and PROGRESS.md with current behavior, evidence and open limitations. Version is 0.4.0 and Android `versionCode` is 13.

## Implementation status

### Implemented in source and covered by automated checks

- Existing Expo Audio recorder ownership and root-owned centralized playback remain in place. Playback lifecycle/navigation regression tests are retained.
- Background state checkpoints the current recording metadata and does not intentionally finalize solely because the app backgrounds. Expo Audio’s SDK 54 config plugin generates Android microphone foreground-service support and notification actions.
- Duplicate capture commands are gated. In-app stop asks for confirmation. Capture start requires explicit synthetic-only role-play consent and microphone permission.
- Local recording metadata, encrypted-finalization path, bounded upload queue and per-account operation locks remain in place. Backend tests cover account isolation, idempotency, checksum validation, fail-closed processing authorization, retries and recovery.
- A visible active session/duration indicator is rendered across Ari tabs. The orb receives recorder metering while Today is displayed.
- Light, Dark and System appearance, user appearance preferences, four primary destinations and segmented History are retained from prior source work.

### Partial or unverified native behavior

- The generated Android manifest contains `RECORD_AUDIO`, `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MICROPHONE`; Expo Audio declares its `AudioRecordingService` as microphone foreground service. Its stock notification exposes an open-app target and deliberate Stop action. The notification text does not currently show Ari branding or elapsed time; the app UI shows duration.
- No physical device was connected during the build session. In subsequent testing, the operator confirmed screen-off recording, and a screenshot confirmed the ongoing recording notification. Full physical acceptance remains pending, including broader background continuity, notification actions, interruptions, route changes, metering, recovery, playback, data preservation and theme changes during capture.
- Native active recording is initially written by Expo Audio to an app-private temporary file and encrypted after finalization. It is not encrypted while being captured. If Android or the OS removes an unfinished temporary file, metadata may be recoverable but audio may not be.
- Capture remains bounded to 10 minutes; Android file limit is 14 MiB, encrypted queue limit is 512 MiB with reserve, and backend single-upload default is 15 MiB. Segmented/resumable longer-session transfer is not implemented.
- iOS background-audio configuration exists through Expo Audio, but no native iOS implementation or device test was performed. Force-stop/OS process termination is not promised to preserve continuous capture.
- The foreground service behavior is supplied by Expo Audio SDK 54 rather than an Ari-authored native notification service. Human device acceptance is required before the background recording requirement can be marked complete.

### Not implemented or still roadmap-only

- No customer/live processing; synthetic scope remains explicit and the backend live and synthetic processing flags were observed disabled in the protected configuration summary.
- No successful Gemini transcript or structured coaching result in this run. No generated AI recording title, classification, training moments or transcript-backed coaching is shown as real output.
- No completed native-recording → authenticated upload → R2 → Gemini → structured coaching → ElevenLabs debrief → secure playback flow. No deployed dedicated backend service or externally reachable endpoint was activated.
- No genuine PTT, team transmission, private AI conversation history, live Intel feed, fabricated recording/news fixtures, or employer-facing training library.
- No long-session chunked/resumable recording upload or notification-level elapsed timer.

## Security and privacy findings

- Backend unit/integration coverage passed for fail-closed processing, server-side synthetic authorization, account isolation, request limits, token revocation checks, checksum/idempotency, provider failure recovery and prevention of fabricated results.
- Provider credentials were used only by the protected backend smoke command. No credential values were printed, included in the source snapshot, or intentionally embedded in the APK.
- The current development processing controls remained disabled. Provider checks used synthetic fixtures and temporary R2 keys; the smoke test reports cleanup success for its created test object.
- A targeted pattern scan found no matches in the current app/source/backend/test/documentation paths, the APK’s embedded JS bundle, or 11 reachable local Git commits. No dedicated scanner (`gitleaks`, `trufflehog`, `detect-secrets`) was available. These checks are pattern-based and are not an exhaustive secret audit. The protected env file was excluded and its contents were not inspected or emitted in this handoff.
- No customer data, paid subscription, production service activation, external exposure, legacy service change, device install, Git write, push or release publication occurred.

## Live provider results (synthetic-only)

| Provider | Verified result | Limits |
|---|---|---|
| Cloudflare R2 | Passed private bucket check; synthetic object upload/read-back and SHA-256 verification; short-lived signed-read URL returned matching bytes; the test object was deleted. A second round-trip check also passed. | This was an isolated provider smoke test, not an authenticated mobile recording upload or durable job pipeline. |
| ElevenLabs | Authentication and voice listing passed. Curated development voice River was available; synthetic speech generation returned audio (latest sample: 69,424 bytes). | No Sia production synthesis, selected-user end-to-end propagation, coaching debrief storage/playback or billing change was tested. |
| Gemini | Authenticated model discovery returned 49 `generateContent` models and selected `gemini-3.8-flash`. | Structured text coaching and synthetic audio transcription each timed out at 45 seconds. Gemini generation is **not verified**; no provider result was persisted as an Ari intelligence job. |
| LiveKit | Health endpoint returned HTTP 200. Server-generated token was scoped to the synthetic organization/district/team room, with publish denied by default. | No mobile media connection, floor grant, actual PTT audio or room-membership integration was tested. |

Automated backend provider tests use mocks and are reported separately; they do not turn the Gemini live timeout into a pass.

## Tests and build

- `npm run typecheck` — passed.
- `npm test -- --runInBand` — passed, 13 suites / 40 tests.
- `npm run test:backend` — passed, 11/11 tests.
- `git diff --check` — passed.
- `npm ci --offline --legacy-peer-deps` — passed in the isolated build copy using the local npm cache; 1,445 packages audited, zero vulnerabilities reported by npm audit.
- `npm run provider:smoke` — partially passed as detailed above; Gemini text generation and audio processing timed out.
- `npx expo export --platform android` — passed in isolated build copy; Hermes Android bundle approximately 4.69 MB.
- `npx expo prebuild --platform android --non-interactive` — generated native project successfully in the isolated copy.
- `./android/gradlew --no-daemon --console=plain -Pkotlin.compiler.execution.strategy=in-process -p android assembleRelease` — passed in the isolated copy using JDK 17, Android SDK 36, NDK `27.1.12297006`. Temporary build failure retries were caused by read-only home-directory cache/telemetry/Kotlin-daemon paths; the successful run redirected caches/state to `/tmp`.
- Device inventory was empty. No install or physical test was performed.

### APK evidence

- Artifact: [`ari-v0.4.0-preview.1.apk`](ari-v0.4.0-preview.1.apk)
- Checksum: [`ari-v0.4.0-preview.1.apk.sha256`](ari-v0.4.0-preview.1.apk.sha256)
- Size: 95,635,435 bytes.
- SHA-256: `cf7a02943ef589c8702d807d8fb569b46f9e6092cec2a1ef2fd8cd03734ae42a`.
- Package: `com.mmg.field.dev`.
- Launcher label: Ari.
- Version: 0.4.0; Android `versionCode` 13.
- Embedded `assets/index.android.bundle`: present, 3,066,892 bytes.
- APK signature verified. Signer certificate SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, matching preserved v0.3.3 Preview 1.
- The APK does not contain the private visual reference directory. Its embedded JavaScript bundle returned zero matches for the targeted key-pattern scan.
- `sha256sum -c` passed for the archived APK.
- Earlier release APKs and handoffs were not overwritten.

## Repository and source correspondence

- Local branch: `main`.
- Current local HEAD: `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`.
- The local `origin/main` tracking ref is stale at the same hash. A read-only remote query returned GitHub `main` at `61faabf7e3c000b003b7333d801f65ad16b0aaf3`; the separate release clone used that remote tip as its baseline.
- The working tree is dirty (47 modified/untracked status entries at inspection, including the artifacts directory). `.git` is read-only in this environment. No stage, commit, push, tag or GitHub release occurred.
- The APK was built from an isolated copy of the dirty workspace. The source code includes changes not present in local HEAD, and GitHub main has separately advanced. **Exact APK-to-commit correspondence is not verified.** This archived development APK is distributed with a separately reviewed source checkpoint. The release tag identifies that checkpoint, while exact correspondence to the dirty build remains unverified.
- Tracked modified files: `ACCEPTANCE.md`, `AGENTS.md`, `ARCHITECTURE.md`, `DEVELOPMENT-HANDOFF-LATEST.md`, `GOAL.md`, `NATIVE-DESIGN-STANDARD.md`, `PROGRESS.md`, `ROADMAP.md`, `app.json`, `app/_layout.tsx`, `app/index.tsx`, `backend/intelligence/gemini.mjs`, `backend/processing/jobs.mjs`, `backend/smoke-test.mjs`, `package.json`, `package-lock.json`, `src/components/BackendConnectionPanel.tsx`, `src/components/NativeRecordingControl.tsx`, `src/components/OrbPrompt.tsx`, `src/components/TodayCards.tsx`, `src/components/VoicePreferencesPanel.tsx`, `src/components/effects/GoldParticleBackground.tsx`, `src/components/effects/ParticleOrb.tsx`, `src/effects/particles.ts`, `src/onboarding/AgentSetup.tsx`, `src/persistence/database.ts`, `src/preferences/AppearanceContext.tsx`, `src/services/ariApi.ts`, `src/services/uploadQueue.ts`, `src/theme/colors.ts`, `src/theme/motion.ts`, `tests/appearance.test.ts` and `tests/particles.test.ts`.
- New source/documentation/test files: `BACKEND-OPERATIONS.md`, `DESIGN-REFERENCES.md`, `DESIGN-SYSTEM.md`, `DEVELOPMENT-HANDOFF.md`, `src/audio/AudioPlaybackProvider.tsx`, `src/audio/playbackLifecycle.ts`, `src/audio/recordingState.ts`, `src/audio/sessionController.ts`, `src/navigation/tabs.ts`, `src/services/keyedOperationLock.ts`, `src/theme/accessibility.ts`, `tests/audio-playback-lifecycle.test.ts`, `tests/audio-session-controller.test.ts`, `tests/keyed-operation-lock.test.ts`, `tests/navigation.test.ts` and `tests/recording-state.test.ts`.
- New release files: `artifacts/releases/ari-v0.4.0-preview.1.apk`, `artifacts/releases/ari-v0.4.0-preview.1.apk.sha256` and `artifacts/releases/ari-v0.4.0-preview.1-DEVELOPMENT-HANDOFF.md`. The APK is ignored by the repository’s source ignore rules. Older already-untracked release reports/checksum files remain untouched and are not a claim of newly changed source. `git status --short --untracked-files=all` is the authoritative inventory; no file was staged.
- Added release artifacts: this handoff, the uniquely named APK, and its matching checksum.
- Dependencies: no dependency versions were changed for this checkpoint. No database schema migration was added.
- Previous GitHub release assets and source history were not modified.

## Physical acceptance checklist — still required

On the intended Pixel, install over the existing Ari development app without clearing data, then verify:

1. Package/signature continuity permits in-place update and existing sessions remain visible.
2. Twenty or more Today → Intel → Coaching → Settings → Today cycles, plus repeated segmented History switching.
3. Start only a synthetic role-play capture; verify notification visibility, open-app target and deliberate system Stop action.
4. Lock screen, switch apps and navigate among tabs while capture runs; confirm duration/notification state, then deliberately finalize and confirm encrypted local persistence.
5. Exercise notification permission denial, ordinary permissions, incoming call/audio interruption, background/foreground, route changes where available, storage pressure and app/process restart recovery.
6. Verify duplicate start/stop taps do not create overlapping sessions; ordinary interaction cannot end recording without confirmation.
7. Verify microphone amplitude drives Today orb while active and reset behavior after stopping.
8. Review local playback/navigation/theme changes, no-network behavior, saved recordings, deletion/retry, no audio overlap, no fatal exceptions and no data loss.
9. Repeat appearance changes during recording and playback. Confirm visible recording status is not conveyed by color alone.
10. Treat Gemini pipeline and any customer processing as blocked until a separate verified synthetic integration and applicable authorization gates pass.

## Remaining priorities and blockers

**Critical:** complete Android background/locked-screen acceptance, stop notification behavior, recoverability, microphone interruption, audio ownership and existing-data preservation on a physical device. Resolve Gemini text/audio request timeouts with a callable, supported, appropriately authorized model/provider before presenting AI output.

**High:** finish end-to-end authenticated device upload and restart-safe backend jobs only after operator-approved isolated service configuration; validate server acknowledgment and R2 checksums before local deletion; add interruption/recovery/delete-race device tests. Keep the processing switches fail-closed and synthetic scope server-authorized.

**Medium:** implement account-safe conversation classifications, titles, timestamp-validated training moments and transcript-grounded coaching only from real provider responses; integrate selected narration voice and original audio snippets under root-owned playback. Add bounded, resumable recording chunks before increasing duration/file limits. Add notification elapsed duration if native SDK support and product review agree.

**Future:** private conversational memory/history, Intel ingestion from attributable sources, notifications, genuine LiveKit PTT/floor control, organizational connectors and MMG SSO confirmation remain sequenced roadmap work.

## Sanitized release notes

Ari v0.4.0 Preview 1 adds recording-state protection, background metadata checkpointing, cross-tab session visibility, per-account upload/delete serialization and related regression coverage. It preserves Ari’s existing navigation, adaptive appearance, audio playback ownership and local session data.

The Android v0.4.0 / versionCode 13 APK uses package `com.mmg.field.dev` and retains the previous development signer. TypeScript passed, Jest passed 13 suites/40 tests, backend tests passed 11/11, Android export and isolated native compilation passed. The archived APK checksum is recorded in the accompanying `.sha256` file.

Synthetic provider checks passed for R2 round-trip/signed read/delete, ElevenLabs River voice/speech generation and LiveKit scoped non-publishing token. Gemini model discovery passed but text and audio generation timed out; no successful intelligence pipeline is claimed. The operator confirmed screen-off recording, and a screenshot confirmed the ongoing recording notification. Full physical-device acceptance remains pending. The artifact is built from an uncommitted source snapshot and has no verified commit association. This is a prerelease for supervised device testing, not production use.
