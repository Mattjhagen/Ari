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

1. On the R510, connect the approved development Pixel with USB debugging enabled.
2. Verify the Pixel appears in `adb devices -l`. Install the development APK with `adb install /home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`. Launch MMG Field Dev and enter the local development workspace.
3. Confirm cold launch shows a visible bootstrap state and reaches Today.
4. Force-stop and relaunch; confirm local state restores without a blank screen.
5. Disable network; confirm offline-limited state and cached Today remain usable.
6. Create a sample activity; confirm it appears in the local outbox.
7. Navigate across Today, Activity, Coaching and Settings.
8. Sign out; confirm session material is cleared and the signed-out screen is visible.

Physical acceptance remains pending. The automated tests use mocked native storage.

Do not use real customer data or enable recording during this acceptance.
