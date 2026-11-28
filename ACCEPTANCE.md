# MMG Field Phase 1 acceptance

## Automated

- [x] Dependencies install without changing reference repositories.
- [x] TypeScript passes with no errors.
- [x] Unit tests cover startup/sign-in/sign-out, validated account-scoped config persistence, transactional outbox idempotency and account isolation.
- [x] Android prebuild resolves `com.mmg.field.dev`.
- [x] Reproducible `npm ci` completes.
- [x] Android JavaScript export completes and emits the Hermes bundle.
- [x] The R510 builds a standalone ARM64 APK with an embedded JS bundle, package `com.mmg.field.dev`, and a verified development signature.

## Physical Pixel procedure

1. Connect the approved development Pixel to the computer running ADB with USB debugging enabled. The acceptance run used the Mac.
2. Verify the Pixel appears in `adb devices -l`. Copy the development APK from the R510 path in `PROGRESS.md` to the ADB computer, verify its SHA-256, and install it with `adb install -r`. Launch MMG Field Dev and enter the local development workspace.
3. Confirm cold launch shows a visible bootstrap state and reaches Today.
4. Force-stop and relaunch; confirm local state restores without a blank screen.
5. Disable network; confirm offline-limited state and cached Today remain usable.
6. Create a sample activity; confirm it appears in the local outbox.
7. Navigate across Today, Activity, Coaching and Settings.
8. Sign out; confirm session material is cleared and the signed-out screen is visible.

Physical acceptance passed on Pixel 11. The pending sample event survived force-stop and was visible offline. After sign-out and a further force-stop, the device returned to the signed-out screen. Wi-Fi and mobile data were restored following the offline test.

Do not use real customer data or enable recording during this acceptance.

## Phase 1.5 human tilt acceptance

- [ ] Ambient gold particles remain visible but subordinate to text on Today. Activity, Coaching, Settings and sign-in remain free of glitter.
- [ ] Tilt forward/backward: foreground particles shift slightly farther than distant particles and settle without jitter.
- [ ] Rotate left/right and gently walk: parallax remains subtle, bounded and non-distracting.
- [ ] Switch away from Today: the ambient field disappears. Return to Today: the field renders and resumes reacting to motion.
- [ ] Enable Reduced motion: sensor response and looping orb rotation stop; the static field remains usable.
- [ ] Disable Ambient particles: the background disappears without affecting navigation or content.
- [ ] At 360, 390 and 430 logical points: Activity and Settings labels remain fully visible, touch targets remain usable and content clears the dock.
- [ ] The approved logo remains recognizable on auth, header and splash surfaces; launcher/adaptive icons remain unchanged.
- [ ] No material animation degradation, crash, authenticated blank screen or local-data loss is observed.

Android version code 2 is built and its development signature and native splash resource were verified. Physical installation, viewport checks, tilt and performance remain pending. Install over the current development app with `adb install -r` using the verified APK in PROGRESS.md.

- [ ] Required ambient identity check: fine gold glitter and sparse but clearly visible purple glints respond together to physical tilt on Today, settle smoothly and stay behind readable content. Verify that the sensor and glitter animation stop when leaving Today. Confirm static reduced motion and suspension on backgrounding.

- [ ] Confirm that the orb is the focal point near the center of Today’s initial viewport, with metrics and actions reachable below it.
- [ ] Future authorized voice acceptance: while the person speaks, verify purple and gold response. While Field speaks, verify gold-only response. Verify the response tracks audio and settles when the turn ends.

## Phase 2 native audio acceptance

- [ ] Grant microphone permission and record a synthetic spoken clip; confirm active indication, duration, stop/finalization and no automatic capture.
- [ ] Speak, pause and stop; verify orb metering response follows actual microphone input and settles afterward.
- [ ] Background the app during capture; verify interruption state, preserved local file and durable SQLite session record.
- [ ] Force-stop/relaunch and replay the recording from Activity.
- [ ] With authenticated backend access, verify R2 checksum before local queue acknowledgement, then Gemini transcript/coaching and River debrief playback.
- [ ] Verify provider failure leaves a retryable persisted job without fabricated transcript or coaching.
- [ ] Verify per-account voice and speed persist. Sia remains intended default; River is development available only.

Cloud upload authentication and physical microphone/playback acceptance remain outstanding for this source pass.

### Phase 2 source/build status — 2026-11-28

- [x] TypeScript check and Jest: 7 suites / 14 tests pass.
- [x] Android release APK compiles, contains the JS bundle, and verifies under the existing development debug signer. Package `com.mmg.field.dev`, version `0.2.0`, versionCode 7. SHA-256: `fb5fdc3e8b0c2446e61b3f2b94b1668449630ec3911b05d63c17b7c4d980dc6a`.
- [x] Expo Audio recording control, amplitude metering, elapsed display, stop/finalize, background interruption handling, SQLite session metadata, Activity local playback UI, and persisted account-scoped voice/speed controls are present in source.
- [ ] Physical device acceptance of permission prompt, microphone capture, amplitude response, interruption recovery, and playback.
- [ ] App-to-backend authenticated transport, durable encrypted upload queue, checksum-verified R2 acknowledgement, and local deletion after verified upload.
- [ ] Restart-safe server job queue and client status polling; current job persistence is a local temporary JSON store and no mobile API is connected.
- [ ] Successful Gemini transcription/coaching and complete River debrief stored/played from R2. Latest live Gemini generation returned HTTP 503; no transcript or coaching was fabricated.
- [ ] Voice preview playback/cache and onboarding voice picker. Current Settings voice/speed preference is local and persistent; River is the available development voice, Sia remains intended default.
- [ ] Compare APK signer against archived preview certificate before asserting continuity; build uses the repository’s Android Debug signing config.
