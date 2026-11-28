# Ari v0.3.2 Preview 2 — Development Handoff

**Date:** 2026-11-28
**Version / Android build:** 0.3.2 / versionCode 11
**Application label / package:** Ari / `com.mmg.field.dev`
**Source branch / inspected HEAD:** `main` / `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`
**Build/source relationship:** Preview 2 was built from the current dirty workspace snapshot. Exact APK-to-commit correspondence remains unverified. The release tag identifies the separately reviewed source checkpoint reconciled on top of Preview 1 checkpoint `db17ef3`.

## Executive summary

This checkpoint refines History into a top-level segmented destination with Conversations, Recordings and Activity. Conversations is selected by default. The sections retain their own scroll positions, the History header has a left back control and right search control, and search filters the local recording and activity data. The existing centralized audio playback owner remains above the screen tree.

The Expo Audio teardown crash remediation from the preceding checkpoint remains in place. A lifecycle regression now exercises 20 repeated History section changes while the root-owned player remains usable. The Preview 2 Android release build succeeded, and its package and signing certificate match Preview 1. Automated checks passed. The initial physical-device visual review was completed after the build.

**Readiness:** the initial visual review is complete. Functional device acceptance remains pending. Cloud intelligence and production processing are not accepted or enabled.

## Changes since Preview 1

- Replaced the vertically stacked History section cards with three horizontal pill tabs: Conversations, Recordings and Activity.
- Added the safe-area-aware History header with a gold back arrow, large left-aligned title and upper-right search control.
- Kept each section mounted with its own scroll view and restored its scroll offset when returning to the section.
- Added subtle layout transition and haptic feedback on section selection.
- Added chronological lists for recordings and activity. Recording secondary retry/delete actions are presented in the row overflow menu; playback, transcript and coaching remain available from the recording entry.
- Added an honest Conversations empty state and outlined New conversation affordance. Since private Ari conversations do not exist yet, the action reports that the feature is unavailable and creates no fake record.
- Added a navigation regression asserting the section order/default and an audio lifecycle regression for repeated section changes.
- Updated GOAL.md, ROADMAP.md, ARCHITECTURE.md, NATIVE-DESIGN-STANDARD.md, ACCEPTANCE.md and PROGRESS.md with the approved design and acceptance status.

## Audio crash remediation

The confirmed crash was `ERR_USING_RELEASED_SHARED_OBJECT` during passive-effect teardown: a screen called `AudioPlayer.pause()` after Expo Audio had released the hook-managed shared player. The implementation now gives the application one root-owned playback player in `AudioPlaybackProvider`; screens access the shared controller rather than creating or disposing hook-managed players. The Expo hook lifecycle owns native release. The lifecycle helper protects asynchronous playback operations and avoids using a released player. Screen changes pause through the shared owner.

The regression suite covers component disposal, asynchronous cancellation, released-object errors and 20 repeated History section transitions. It does not replace physical stress testing across all four tabs, recording playback and voice preview. The user reports that Preview 1 navigation crash symptoms appeared resolved on a physical device; that is user-reported acceptance evidence, not a Preview 2 test result.

The earlier `radius: null` React Native warning was reported for investigation. This source checkpoint does not establish a device-verified resolution for that warning.

## History functionality and continuity architecture

**Implemented:** segmented navigation, safe-area header, local search across recordings and activity, chronological recording/activity lists, recordings’ existing playback/transcript/coaching/status and retry/delete paths, section scroll retention, accessible tab selection, transition and haptic feedback, and honest empty state for Conversations.

**Not implemented:** private text/voice conversation persistence, generated titles, resume/context continuity, cross-device synchronization, conversation search/pin/rename/archive/delete, long-term personal memory, and populated task/reminder activity feeds. The New conversation control does not create a conversation. No fabricated conversation data is displayed. Existing recordings and their local metadata are retained.

Recordings represent employer-authorized work sessions; future Ari conversations must remain in a separate personal-history store with explicit user controls. That privacy boundary is documented as an architectural requirement, not yet an implemented conversation feature.

## Appearance roadmap

Light, Dark and System appearance selection, system-change observation, onboarding previews, outdoor contrast and reduced-motion preferences remain roadmap requirements. This checkpoint does not implement a centralized theme provider or claim every screen is tokenized. Existing black, white, gold and purple styling is preserved. The new History components should be migrated to semantic tokens as part of the appearance implementation.

## Testing and build evidence

- `npm run typecheck` — passed.
- `npm test -- --runInBand` — 11 suites, 28 tests passed.
- `npm run test:backend` — 11 tests passed.
- Android release build — `BUILD SUCCESSFUL` in 8m 43s from an isolated temporary source copy. The repository `android/` tree was not built in place.
- Expo public configuration — SDK 54, package `com.mmg.field.dev`, version 0.3.2, Android versionCode 11.
- `aapt dump badging` — package/version/build verified from APK.
- APK includes `assets/index.android.bundle` (3,050,896 bytes); bundle contains the new History UI markers.
- `apksigner verify` — valid. Preview 2 signer SHA-256 is `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, identical to archived Preview 1.
- APK targeted bundle scan found no Gemini key-pattern, ElevenLabs header name, AWS access-key pattern or backend.env reference. This is a narrow APK check, not a full source or Git-history secret scan.
- `adb devices -l` — no device attached. No on-device checks were run during the build session. The subsequent review is recorded below.
- `git diff --check` — passed for the reconciled changes.

### Preview 2 artifact

- APK: `artifacts/releases/ari-v0.3.2-preview.2.apk`
- Size: 95,614,296 bytes
- SHA-256: `47d3df0ec9e0fa50d70c20f35231242d4acc9a4e4874ebbd4a2e7f010e3d2a51`
- Checksum file: `artifacts/releases/ari-v0.3.2-preview.2.apk.sha256` — verified with `sha256sum -c`.
- Versioned report: `artifacts/releases/ari-v0.3.2-preview.2-DEVELOPMENT-HANDOFF.md`
- Preview 1 archive and checksum remain unchanged; its checksum was reverified.

## Physical-device review

The initial visual review on a physical Android device showed Today, Intel, Coaching and Settings. All three History sections displayed: Conversations, Recordings and Activity. Existing recordings were visible in Recordings. Playback, search and repeated-navigation or audio lifecycle stress testing remain unverified. Full device acceptance is pending.

The review also identified sparse orb particles, older MMG FIELD header branding, heavy typography, Settings content scrolling beneath the navigation bar, clipped status and disclaimer text, synthetic recordings labeled as sales recordings, and inconsistent primary button text color.

### Remaining functional acceptance

1. Today → History and back; safe-area header and search placement.
2. Each History pill selection at least 20 times; only selected section is visible and each section restores its scroll position.
3. Playback of a saved recording, then switch History sections and leave History; no crash, stale player access or overlapping playback.
4. Transcript/coaching details, sync status, retry and deletion with existing data.
5. Search result behavior and empty Conversations state; no synthetic conversation appears.
6. Navigate across Today, Intel, Coaching and Settings repeatedly, then background/reopen with no backend connection.

## Cloud, security and infrastructure limits

This UI checkpoint performed no live provider tests. Historical reports document isolated R2 and ElevenLabs River checks and LiveKit token/configuration work; they do not verify the current complete workflow. Gemini generation remains unresolved in historical provider runs (model availability/generation failures including 404/503/timeout conditions). No real transcript or coaching is synthesized by this UI change. End-to-end recording → upload → real Gemini transcript/coaching → River speech → secure playback remains unverified.

Previously documented security work includes server fail-closed processing controls, authorized synthetic testing, token revocation/rate limits and account-scoped upload tests. Remaining limits include the incomplete deletion-versus-worker coordination in the API path, lack of activated dedicated Ari service, no approved live-customer processing, and temporary plaintext exposure during native capture / encryption cleanup risk. No credentials are included in this handoff. No deployment, paid service activation or provider processing was performed for Preview 2.

## Repository checkpoint and file inventory

At inspection, branch `main` was at `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`; the worktree was dirty. The active development workspace was inspected without changing it. The APK was built from a workspace snapshot that included these changes; because the worktree was not committed, the APK cannot be tied to the HEAD SHA.

### Modified tracked files

`ACCEPTANCE.md`, `ARCHITECTURE.md`, `DEVELOPMENT-HANDOFF-LATEST.md`, `GOAL.md`, `NATIVE-DESIGN-STANDARD.md`, `PROGRESS.md`, `ROADMAP.md`, `app.json`, `app/_layout.tsx`, `app/index.tsx`, `backend/processing/jobs.mjs`, `package-lock.json`, `package.json`, `src/components/NativeRecordingControl.tsx`, `src/components/VoicePreferencesPanel.tsx`, `src/persistence/database.ts`, `src/services/ariApi.ts`, `src/services/uploadQueue.ts`, `src/theme/colors.ts`.

### New source and documentation files

`BACKEND-OPERATIONS.md`, `DEVELOPMENT-HANDOFF.md`, `src/audio/AudioPlaybackProvider.tsx`, `src/audio/playbackLifecycle.ts`, `src/audio/sessionController.ts`, `src/navigation/tabs.ts`, `tests/audio-playback-lifecycle.test.ts`, `tests/audio-session-controller.test.ts`, `tests/navigation.test.ts`.

### New Preview 2 release files

`artifacts/releases/ari-v0.3.2-preview.2.apk`, `artifacts/releases/ari-v0.3.2-preview.2.apk.sha256`, `artifacts/releases/ari-v0.3.2-preview.2-DEVELOPMENT-HANDOFF.md`.

Other legacy release artifacts already present in the untracked `artifacts/` tree must not be staged accidentally. The source snapshot changes above also include earlier v0.3.1 hardening work; this refinement did not add dependencies or database migrations. The release review uses pattern-based scanning, with scope and limitations recorded below.

## Publication and provenance

The current source changes were reconciled in a separate clone on top of `db17ef3`. The tag marks that reviewed source checkpoint. The archived APK was built from a dirty workspace, and exact correspondence to the tagged source remains unverified. All prior releases are preserved.

## Release security review

Gitleaks 8.30.1 reported no findings in the reconciled source snapshot, the reachable Git history, or the scannable files extracted from the APK. Android SDK tools independently confirmed the package metadata, valid signing and certificate continuity. A targeted scan of printable strings in the embedded bundle found none of the checked provider credential patterns, private-key markers or backend environment filename. These pattern checks cover detectable strings and do not establish that every binary resource or possible secret format was inspected. The report includes no customer records or sensitive deployment details.
