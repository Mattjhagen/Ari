# Ari v0.3.2 Preview 1 — Final Development Handoff

**Checkpoint date:** 2026-11-28
**Build:** Android release variant · Ari `0.3.2` · versionCode `10`
**Package:** `com.mmg.field.dev`
**Source base:** `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`
**Provenance:** The original APK was built from a dirty workspace. The release tag records the reviewed source checkpoint. Exact APK-to-commit correspondence remains **unverified**. No clean rebuild was used to establish correspondence.

## Executive summary

Since v0.3.1 Preview 2, Ari received an Expo Audio shared-object lifecycle correction, a single root-owned playback architecture, source regressions for released-player teardown, continued native recording reliability work, processing-job lock foundations, and the approved navigation change. The primary tabs are Today, Intel, Coaching and Settings. Today’s clock opens a History hub with separate Conversations, Recordings and Activity sections. Existing local account-scoped recording and activity data is read without a destructive migration.

TypeScript passed; Jest passed 11 suites/26 tests; backend tests passed 11/11; Android prebuild and release compilation succeeded. The APK package/version/bundle and signing continuity are verified. The user reported that initial navigation worked on a physical device. The full repeated-navigation, playback and recording acceptance matrix remains open. No live cloud requests were made in this pass; the complete intelligence pipeline is not accepted.

This private prerelease distributes the original APK tested by the user.

## Changes since v0.3.1 Preview 2

### Implemented in source and tested

- Replaced independently hook-owned review/voice players with one root `AudioPlaybackProvider` and one Expo Audio player shared by feature requests.
- Playback ownership is keyed by recording or account voice preview. Owner-scoped pause is idempotent; replacing ownership serializes playback. Pending preview/audio URL requests abort when their component leaves. Late URI resolution is invalidated by generation and owner checks. Tab changes, route changes and opening History stop active playback.
- Added tests that model `ERR_USING_RELEASED_SHARED_OBJECT`, cancellation after teardown, serialized playback, idempotent pause and account/session owner isolation.
- Changed primary destinations to Today, Intel, Coaching and Settings. Intel presents an honest empty state pending attributable content. Today’s clock opens History. History separates Conversations, Recordings and Activity; the existing saved sessions and activity events continue to use their existing local account-scoped rows. Recording review retains original/debrief playback, transcript, coaching evidence, processing/sync status, retry and delete operations.
- Added account-scoped microphone arbitration foundation and recording interruption/route metadata support. Recording uses explicit synthetic-roleplay confirmation, a 10-minute local duration cap and confirmation before stop.
- Added persistent background-recording audio mode/configuration and app-background metadata checkpoints; the Expo Audio foreground service is configured. This has not been physically proven for lock-screen duration, force-stop recovery or custom notification stop actions.
- Added SQLite schema support for audio-route metadata and queue recovery guard for an active in-memory recording.
- Added per-job processing/retention lock helpers and a tombstoned delete helper in the worker module. The API server does not yet route deletion through that helper, so delete-vs-worker race remediation is **incomplete**.
- Updated permanent product docs with unified History, conversation privacy separation and adaptive appearance direction.

### Roadmap-only

- Segmented History tabs for Conversations, Recordings and Activity are requested and pending. The reviewed source renders stacked History sections.

- Private voice/text conversation storage, resume-with-context, automatic titles, chronology, search, pin, rename, archive, delete, new conversation and authenticated cross-device continuity. History’s Conversations section is an honest future-state explanation; it contains no fabricated rows.
- Long-term personal memory remains separate from conversation history, with explicit user-controlled context flow and independent review/correction/disable/delete controls to be implemented later.
- Personalized Intel retrieval, article cards and imagery, attribution, summaries, article actions and notifications. No articles are fabricated.
- Application-wide Light, Dark and System appearance (System default), live OS preference changes, onboarding previews, Settings controls, outdoor contrast option and reduced motion as part of centralized semantic theme tokens. Existing particle/motion preferences are not this theme system.
- Full private assistant, genuine LiveKit client media/PTT, team messaging and MMG SSO.

## Expo Audio crash: confirmed cause and remediation

The installed SDK 54 source for `expo-audio/src/ExpoAudio.ts` creates `useAudioPlayer` through `useReleasingSharedObject`. The installed `expo-modules-core/src/hooks/useReleasingSharedObject.ts` releases the native shared object in hook cleanup on unmount. Before this fix, `RecordingReview` and `VoicePreferencesPanel` also called `player.pause()` in passive unmount cleanup. This permitted a native method call against an already released shared object and matches the reported `ERR_USING_RELEASED_SHARED_OBJECT` exception.

Now only the root provider calls `useAudioPlayer`; feature components do not own or release native player objects. Provider disposal invalidates requests and notifies listeners without calling player methods; Expo’s hook remains the only native release owner. Playback requests are owner-scoped and asynchronous results are checked before `replace()`/`play()`. Feature cleanup aborts network work and requests pause only for its own active owner. Automated tests validate lifecycle behavior with a fake that throws after release. These tests are not physical-device acceptance.

The separate Android warning `Unsupported type for radius property: Null` was investigated by source scan; no explicit null radius/border-radius style was found in application source/tests. Its caller remains unknown pending a physical logcat stack trace.

## Navigation and unified History

The four primary tabs are **Today, Intel, Coaching, Settings**. The Today top-right clock opens a History hub with:

1. **Conversations** — future private Ari conversation history; currently empty and not persisted.
2. **Recordings** — authorized work sessions with playback/transcript/coaching/status and retry/delete controls.
3. **Activity** — recent account-scoped local work activity/events.

Private conversations must remain separate from employer-authorized recordings in APIs, storage, permissions, display and retention. Conversation history is distinct from long-term personal memory; neither is automatically merged into the other. Existing Activity/recording data is not migrated or deleted. Navigation unit tests verify the four tab names/order and Today-to-History surface, but no 20-cycle device test was possible.

## Feature status

| Area | Status |
|---|---|
| Root Expo Audio playback ownership and cancellation guards | Implemented; unit regressions pass |
| RecordingReview and Settings voice previews | Use centralized player; source regression passes, physical interruption test pending |
| Native recording | Expo Audio capture, metering, synthetic-only confirmation, duration cap, deliberate stop confirmation and session persistence implemented; physical background/interruption recovery unverified |
| Android screen-off/background recording | Configured through Expo Audio background recording; foreground-service behavior and OS notification acceptance pending Pixel test |
| Recording notification with user stop action | Ongoing recording visibility is configured/requested; custom persistent stop action is not verified/accepted |
| Microphone ownership | Process-local arbiter foundation covers current sales capture and future owner categories; real assistant/PTT paths not implemented |
| Durable encrypted queue | Existing account-scoped encrypted finalized queue, retries and checksum acknowledgement source remains; no live backend/device flow in this pass |
| History Recordings and Activity | Existing local data surfaced without destructive migration; source available, device data-preservation test pending |
| Conversations | Placeholder description only; no stored or fabricated conversations |
| Intel | Truthful empty state; no connector or article content |
| Light/Dark/System appearance | Roadmap-only |
| Backend job serialization | Worker lock helpers implemented; API deletion wiring/race fix incomplete |

## Automated verification and build

- `npm run typecheck` — passed.
- `npm test -- --runInBand` — passed: 11 suites, 26 tests.
- `npm run test:backend` — passed: 11 tests.
- `EXPO_NO_TELEMETRY=1 HOME=/tmp npx expo config --type public` — passed; SDK 54 and package/version settings confirmed.
- Isolated Expo Android prebuild and Gradle `assembleRelease` — passed in 9m 22s. Build generated under `/tmp`, not the repository Android project.
- `git diff --check` — passed after final report formatting.
- Targeted embedded APK scan — zero embedded `.env`/`backend.env` files and zero matches for tested Google key, AWS access-key, and ElevenLabs/Gemini/R2 credential-assignment patterns. This is not a full source/history secret scan.
- No provider smoke tests were run as part of this build. The automated build session had no device attached. Initial navigation was subsequently reported working by the user.

## Cloud and security blockers

Previously recorded isolated synthetic provider results, not repeated in this pass:

- **Cloudflare R2:** synthetic upload/download, checksum comparison, signed URL read and deletion passed in a prior smoke test. No persistent test object was intended.
- **Gemini:** model discovery is not successful generation. The configured legacy model previously returned HTTP 404 (`NOT_FOUND`, unavailable to new users); candidate generation requests timed out and a later structured request returned HTTP 503. Real synthetic transcription and transcript-grounded coaching remain unverified.
- **ElevenLabs:** River synthetic speech generation previously returned HTTP 200. Sia remains the intended production default; earlier Sia synthesis returned HTTP 402. This build did not call ElevenLabs.
- **LiveKit:** prior health and scoped token-generation checks passed with microphone publishing disabled. Native client media, organization/district/team authorization and floor control are not implemented or accepted.

Outstanding controls and limitations:

- The Ari backend is not activated for this release. Authenticated mobile-to-service upload, durable job execution, provider calls and playback have not passed together end to end.
- Production/live-customer processing remains disabled. Development auth is local demo; cloud access requires separately minted, scoped backend authorization.
- Existing server-side fail-closed synthetic authorization, token expiry/revocation foundation, account limits and account isolation have backend test coverage, but service deployment/operations and live review remain open.
- Captured audio is temporarily plaintext in the Expo Audio output until finalization/encryption. Encryption failure attempts cleanup and retains metadata; if cleanup cannot be confirmed, the user is warned. A native encrypted streaming capture writer is not implemented.
- Deletion/worker serialization is not fully wired through the API; delete-vs-worker race acceptance is outstanding.
- Gemini availability is the main cloud-intelligence blocker; failures must remain retryable and must not create fabricated transcript/coaching.
- No paid services, production service, or externally reachable backend were activated. No actual customer audio was processed.

## APK identity and archive

- APK asset: `ari-v0.3.2-preview.1.apk` (95,608,308 bytes).
- Package: `com.mmg.field.dev`. Version: `0.3.2`. Android version code: `10`.
- Embedded Android bundle: 3,044,908 bytes. The build handoff records inspection for the new Intel empty-state text.
- SHA-256: `342715871737b86a34f2eeea445e39854db61e43029f614c7807c61a78406d7e`. The R510 archive checksum passed, and the release copy matched.
- Android APK Signature Scheme v2 verified. The debug-signing certificate SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`. It matches v0.3.1 Preview 2, whose APK also matched its published GitHub digest.
- Download the APK and its `.sha256` companion into the same directory and run `shasum -a 256 -c ari-v0.3.2-preview.1.apk.sha256`.

## Exact worktree file inventory

Modified tracked files:

```text
ACCEPTANCE.md
ARCHITECTURE.md
DEVELOPMENT-HANDOFF-LATEST.md
GOAL.md
PROGRESS.md
ROADMAP.md
app.json
app/_layout.tsx
app/index.tsx
backend/processing/jobs.mjs
package-lock.json
package.json
src/components/NativeRecordingControl.tsx
src/components/VoicePreferencesPanel.tsx
src/persistence/database.ts
src/services/ariApi.ts
src/services/uploadQueue.ts
```

Untracked source/document files:

```text
BACKEND-OPERATIONS.md
DEVELOPMENT-HANDOFF.md
src/audio/AudioPlaybackProvider.tsx
src/audio/playbackLifecycle.ts
src/audio/sessionController.ts
src/navigation/tabs.ts
tests/audio-playback-lifecycle.test.ts
tests/audio-session-controller.test.ts
tests/navigation.test.ts
```

New v0.3.2 archive assets (APK is an external release artifact and must not be staged in the ordinary source commit):

```text
artifacts/releases/ari-v0.3.2-preview.1.apk
artifacts/releases/ari-v0.3.2-preview.1.apk.sha256
artifacts/releases/ari-v0.3.2-preview.1-DEVELOPMENT-HANDOFF.md
```

Other files under `artifacts/releases/` are prior archives and are not to be staged or overwritten by this checkpoint.

## Reviewed source checkpoint

The allowlist below captures the reviewed development changes and this sanitized handoff. The operator guide uses a generic home-directory path. The older untracked development report is a v0.3.1 document and was left in the R510 workspace. APKs, checksums, archived handoffs, credentials, signing materials and generated build outputs are outside the source commit. The versioned handoff and checksum accompany the APK as release assets.

```sh
git add -- \
  ACCEPTANCE.md \
  ARCHITECTURE.md \
  BACKEND-OPERATIONS.md \
  DEVELOPMENT-HANDOFF-LATEST.md \
  GOAL.md \
  PROGRESS.md \
  ROADMAP.md \
  app.json \
  app/_layout.tsx \
  app/index.tsx \
  backend/processing/jobs.mjs \
  package-lock.json \
  package.json \
  src/audio/AudioPlaybackProvider.tsx \
  src/audio/playbackLifecycle.ts \
  src/audio/sessionController.ts \
  src/components/NativeRecordingControl.tsx \
  src/components/VoicePreferencesPanel.tsx \
  src/navigation/tabs.ts \
  src/persistence/database.ts \
  src/services/ariApi.ts \
  src/services/uploadQueue.ts \
  tests/audio-playback-lifecycle.test.ts \
  tests/audio-session-controller.test.ts \
  tests/navigation.test.ts
git diff --cached --check
git diff --cached --stat
```

## Physical-device acceptance gate

Install the archived APK over Ari using `adb install -r` only after verifying the checksum on the ADB host. Preserve installed data and verify:

- Today → Intel → Coaching → Settings → Today at least 20 times.
- Navigate away while original recording playback is active and while a voice preview is active.
- Rapid tab switching; background and reopen; offline use; existing saved recordings and account data.
- History’s recording playback, transcript/coaching display, upload/processing status, retry and delete; Activity account isolation and existing events.
- No fatal exception, released native player call, overlapping player, stale async playback, or local data loss.
- Screen-off/background recording, notification visibility and deliberate end behavior; system interruption/audio-route recovery.
- Capture a logcat stack if `Unsupported type for radius property: Null` recurs.

Initial navigation provides a device smoke check. Full physical acceptance remains pending.
