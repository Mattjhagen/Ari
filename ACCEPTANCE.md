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
