# Ari v0.3.3 Preview 1 — Development Handoff

Date: 2026-11-28

Status: source/build preview ready for physical review; not physically accepted
This is the sanitized development handoff for the GitHub prerelease. The design-reference images are not included.

## Executive summary

Ari v0.3.3 adds the adaptive appearance layer and visual-consistency refinements on top of the v0.3.2 navigation, segmented History and centralized audio lifecycle work. New installs default to System appearance; Settings and onboarding offer Light, Dark and System selection with immediate preview/application. The orb renderer now requests substantially higher particle density with viewport/intensity adaptation and a theme-aware gold/purple palette.

The permanent design library is now documented in `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md`. Its supplied approval index was read and all 13 PNGs were inspected individually. The index identifies the Daily Debrief upload as the exact approved conversation image, identifies five other originals as having unverified individual approval, and calls the seven static recreations illustrative. These distinctions are reflected in implementation guidance and the roadmap.

TypeScript, Jest, backend tests, Android JavaScript export and local Android release compilation passed. The APK is version 0.3.3 / Android versionCode 12, package `com.mmg.field.dev`, with the existing development signer. It is an installable preview binary, not device acceptance. No device was attached. The APK was built from an isolated copy of a dirty working tree. Exact correspondence to any clean commit remains unverified.

## Changes since v0.3.2 Preview 2

- Added a centralized Light/Dark/System preference model and semantic palette resolution. System is the new-install default and responds to OS color-scheme changes. Appearance persists through the existing local preference store.
- Added immediate appearance controls and previews to Settings and the existing onboarding sequence; added optional high-contrast outdoor mode and retained reduced-motion preference.
- Applied theme-aware styles to Today, navigation, shared UI, recording controls, voice preferences, Settings, onboarding, native status/navigation bars and native control color scheme. The root audio providers remain outside theme-specific screen state to avoid player remount/disposal on appearance change.
- Changed ordinary buttons to outlined black/white (dark mode) or light/near-black (light mode) treatments with thin gold borders.
- Increased the particle target to 1,200 at medium and 1,500 at high intensity, with an 850 low mode and viewport adaptation. Points are smaller, perspective/depth shaded, theme-aware, primarily gold, and use sparse amethyst accents. This is source/configuration intent; physical frame rate and perceived density have not been measured.
- Removed the user-facing “MMG FIELD” header, removed the “Save sample activity” development action, marked locally stored legacy clips as unverified, and improved visible recording/connection copy wrapping.
- Added appearance-resolution, contrast, particle-density/palette and root audio-lifecycle regression coverage.
- Added `DESIGN-SYSTEM.md` and `DESIGN-REFERENCES.md`; updated `AGENTS.md`, `GOAL.md`, `ROADMAP.md`, `PROGRESS.md` and `ACCEPTANCE.md` to require reference consultation, preserve provenance distinctions, and keep private reference media out of releases absent review.

## Current feature status

### Implemented in source and automated checks

- Four primary destinations remain Today, Intel, Coaching and Settings. Today opens History; History has Conversations, Recordings and Activity segments. Existing local recordings/activity remain readable without destructive migration.
- Expo Audio player lifetime is centralized at the root. Screen-level components cannot manually release the hook-owned player. Existing regression tests cover asynchronous cancellation, single-player ownership, repeated History tab changes and released shared-object teardown.
- Light/Dark/System preference parsing, persistence defaults, live scheme resolution and semantic text/button contrast are tested. Theme switching does not invoke or dispose the centralized audio owner.
- Particle generation parameters and adaptive count selection are tested. This does not validate native GPU/CPU performance.
- History Conversations remains an honest empty state. Intel remains an honest empty state; no fabricated stories or conversation fixtures were added.
- Native recording, local persistence, encrypted queued-upload infrastructure, API/job adapters, transcript/coaching rendering and audio playback interfaces remain present as previously documented. The complete cloud pipeline is not accepted end-to-end.

### Partial, unverified, or roadmap-only

- Appearance has source-level semantic tokens and mode-aware surfaces, but full visual acceptance across every screen, native overlay, device font size and direct sunlight requires a physical device. Screen-specific preview colors are illustrative UI elements; the particle palette is intentionally specialized.
- The dense orb target is implemented as an adaptive requested density; no physical device frame-time, battery or thermal measurements were made.
- Personal conversations, resumable conversation history, true provider-backed title/classification/training relevance, evidence-grounded spoken coaching, real Intel research/articles, intelligent push notifications and genuine dual-orb LiveKit PTT remain future or externally gated functionality. The reference pack is not product data or proof these work.
- Android background/screen-off recording, persistent notification, interruption behavior and stop protection need device acceptance. Existing code behavior must not be described as fully field-verified.
- Sia remains the intended production voice; River is the development fallback. Voice-provider availability and licensing are controlled outside this UI milestone.

## Reference review and handling

The approved-design pack was inspected from the extracted local directory. Individual classification and feature/milestone mapping are in `DESIGN-REFERENCES.md`; reusable patterns and safeguards are in `DESIGN-SYSTEM.md`.

- Daily Debrief: exact conversation upload marked approved in the pack's index; target for evidence-linked debrief layout.
- Five library originals (orb dashboard, Intel feed/story, morning briefing, personal coaching): individual approval is unverified in the pack index. Use only as attributed visual/behavioral guidance; the old MMG dashboard is not Ari identity or a data/layout target.
- Seven static recreations: concept states with illustrative copy/data/controls, not approved evidence of shipped functionality.
- Existing APK screenshots remain historical comparison material; third-party application references remain inspiration only.
- The reference directory remains Git-ignored and was excluded from the isolated build copy. It is not in the APK or release bundle.

## Verification evidence

- `npm run typecheck` — passed (`tsc --noEmit`).
- `npm test -- --runInBand` — passed, 11 suites / 34 tests.
- `npm run test:backend` — passed, 11 tests, including auth/account isolation, checksum/idempotency, fail-closed processing, Gemini retry/fallback behavior, job recovery and no-fabricated-output checks. These tests mock providers.
- `EXPO_NO_TELEMETRY=1 npx expo export --platform android` — passed; Expo Android bundle output 4.68 MB Hermes artifact.
- `git diff --check` — passed.
- Targeted source pattern scan across `app/`, `src/`, and `backend/` found no private-key markers, AWS access-key patterns, or long literal bearer-token patterns. This was not a full secret scanner and did not scan Git history. Provider credential file was not read.
- Targeted scan of the APK's embedded JavaScript bundle found no Google API key, AWS access-key or private-key markers. Inspection confirmed the APK contains no `branding/references/` or `approved-designs/` media. Pattern scans are limited and do not prove absence of every secret class.
- `adb devices -l` — no devices attached; no install or physical test was performed.
- Live cloud provider connectivity was not retested in this appearance/design pass. Historical provider results are separate: R2 synthetic object/signed-URL/checksum/delete smoke passed; Gemini authentication/model discovery worked but generation/transcription/coaching are not verified and prior generation failed with HTTP 503/timeout or inaccessible-model errors; ElevenLabs River synthetic synthesis previously returned HTTP 200, while Sia generation returned HTTP 402; LiveKit connectivity and a scoped token with publishing disabled previously passed. These are prior isolated tests, not v0.3.3 acceptance or end-to-end evidence.

## Android artifact

- Artifact: `artifacts/releases/ari-v0.3.3-preview.1.apk`
- Version: `0.3.3`
- Android versionCode: `12`
- Package: `com.mmg.field.dev`
- Launcher label: `Ari`
- Size: `95,630,776` bytes
- SHA-256: `6abfb8134833b4b47acf5665c5e36f5290c4e699c7014a03ec4c94a1bbc93a37`
- Checksum file: `artifacts/releases/ari-v0.3.3-preview.1.apk.sha256` (verified with `sha256sum -c`).
- Build: isolated temporary source copy, Expo prebuild, Gradle `assembleRelease`, SDK 54 / Gradle 8.14.3 / NDK 27.1.12297006. Build completed successfully in 17m34s. The existing development keystore was copied into the temporary build tree; repository `android/` files were not regenerated.
- `aapt` verified package/version/build number. APK contains `assets/index.android.bundle` (3,061,612 bytes). `apksigner` verified the signature and the signer SHA-256 `fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`, identical to archived v0.3.2 Preview 2.
- No APK install was performed. Existing on-device app data was not touched.

## Source and release status

- Branch: `main`.
- Inspected Git HEAD: `7ec1121d75cd2670841ef1cbcc01b54eb89c3597`.
- The original build workspace contained uncommitted v0.3.3 appearance and reference documentation changes, plus earlier audio, navigation and backend work. The release checkpoint was reconciled in a separate clone on top of the existing v0.3.2 Preview 2 checkpoint.
- Build provenance: the APK was compiled from an isolated copy of the dirty working tree. Exact correspondence to Git HEAD or any source commit is **not verified**.
- Existing v0.3.2 archives were preserved. This preview uses a unique filename and checksum.
- `branding/references/` remains excluded from Git. The local reference images were not staged, copied to the build, included in the APK or attached to a release.

## Remaining acceptance and blockers

1. Install this APK over the existing Ari development application on the Pixel; verify package/signing continuity and existing recording data.
2. Inspect Today, Intel, Coaching, Settings and all History sections in Light, Dark and System. Change Android appearance without restarting. Test narrow widths, large text, safe areas, high contrast and sunlight readability.
3. Exercise appearance changes during recording and playback; verify no audio player lifecycle errors or data loss.
4. Measure orb particle quality, frame pacing, heat and battery at each intensity on representative devices.
5. Re-run the required 20-cycle navigation and audio teardown regression on device; check screen-off/background capture only with synthetic/consented content and the proper visible native state.
6. Backend deployment and protected credentials/authorization setup remain operator-gated. Gemini has no verified live transcription/structured coaching result. Do not treat mocked tests or provider adapters as live pipeline acceptance.
7. Build a future preview from a clean checkpoint to establish exact binary-to-source provenance.

## Source checkpoint contents

The checkpoint includes the reviewed appearance and theme providers, onboarding, Today and shared components, particles, app configuration, dependencies, tests and project documentation. It retains the audio, navigation and backend changes already present in the v0.3.2 Preview 2 checkpoint, along with its acceptance record and archived release files. The checkpoint excludes local environments, signing material, generated native directories, build caches, runtime data, APKs and private reference media.

This development prerelease leaves physical-device acceptance, live cloud processing and production readiness open.

## Publication verification

- In a separate clone, `npm ci`, `npm run typecheck`, `npm test -- --runInBand` (34 mobile tests in 11 suites), and `npm run test:backend` (11 tests) passed against the reconciled source.
- The release tag identifies the reviewed source checkpoint. Exact APK-to-commit correspondence remains unverified because the archived APK came from the dirty build snapshot.
- Publication review confirmed the APK digest, package, launcher label, version, versionCode, embedded bundle and development signing continuity with v0.3.2 Preview 2.
- A targeted Python pattern scan covered the candidate source, reachable Git blobs and all 1,562 APK entries, including the embedded application bundle. It found no recognized credential patterns. Review of the handoff and asset names found no private reference media or sensitive configuration. Pattern coverage is limited.
- Physical device acceptance remains pending. Live cloud processing remains unverified for this build.
