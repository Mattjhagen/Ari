# MMG Field progress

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

## Verification

- `npm ci --ignore-scripts --legacy-peer-deps` — passed reproducibly using `npm_config_cache=/tmp/mmg-field-npm-cache`.
- `npm run typecheck` — passed after source pass.
- `npm test -- --runInBand` — passed: 4 suites, 6 tests, including startup/sign-in/sign-out, config persistence/validation, outbox idempotency and account isolation.
- `EXPO_NO_TELEMETRY=1 npx expo config --type public` — passed; SDK 54, package `com.mmg.field.dev`.
- `EXPO_NO_TELEMETRY=1 npx expo export --platform android` — passed; Android JS bundle emitted to `dist/`.
- `npx expo prebuild --platform android --no-install --clean` — passed; local `android/` project generated.
- Native Gradle build — passed on R510 using an isolated SDK with NDK `27.1.12297006`. The ARM64 development APK uses the generated debug signature and includes the JavaScript bundle.
- Physical Pixel 11 acceptance — passed over USB ADB from the Mac. Verified cold launch, local demo sign-in, the four navigation views, sample outbox persistence after force-stop, offline cold launch, and signed-out state after relaunch.

## Blockers

Authentication remains a synthetic local demo. The refreshed APK includes the Codex follow-up for exclusive native SQLite writes and offline startup fallback. TypeScript and all six Jest tests passed again. The Pixel check exercised the native outbox and startup flow with a single sample activity. Concurrent SQLite writes were not stress-tested.

- APK: `/home/matt/MMG-Field/android/app/build/outputs/apk/release/app-release.apk`
- SHA-256: `ec61c25a8736d59f9785bc674965ca42dbb54f9514fd45c81b42af5e9c4e1ef3`
- Build log: `/home/matt/MMG-Field-build.eCJhAA/assemble-logo.log`

The launcher artwork update was rebuilt locally and installed over the existing Pixel 11 development app. Cold launch passed.
