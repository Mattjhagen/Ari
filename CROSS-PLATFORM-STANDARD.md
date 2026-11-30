# Ari Cross-Platform Standard

## Architecture

React Native, Expo and TypeScript remain the shared iOS/Android application foundation. Keep business rules, API client, appearance tokens, accessibility, account state and persistence interfaces shared. Hide platform behavior behind typed adapters; use `.android`/`.ios` files or native modules only for OS-required behavior. Before introducing a dependency, verify Expo SDK compatibility and both platform support.

## Compatibility matrix (current evidence)

| Capability | Shared source | Android evidence | iOS evidence |
|---|---|---|---|
| Navigation, Intel, theme, responsive helpers | React Native/Expo | Pixel used for live Intel; comprehensive screen matrix incomplete | Source is shared; no Xcode build/device verification |
| Local SQLite and secure settings | Expo adapters | Source/build exists; per-feature device checks vary | Expo APIs are cross-platform; not physically verified |
| Microphone/background recording | Expo Audio with platform config | Screen-off/background recording and notification presence were previously verified on a Pixel for v0.4; do not infer later build acceptance | `audio` background mode configured, but no signed iOS device verification; AVAudioSession edge cases remain |
| Centralized audio playback | Root-owned Expo Audio provider | Automated lifecycle regression; device retest pending | Shared design only; no iOS lifecycle test |
| Notifications/Live Activity | Not complete | Expo Audio recording notification; action behavior not fully revalidated on this checkpoint | ActivityKit not implemented; APNs delivery not verified |
| PTT | Server token foundation only | Native client/floor control not complete | LiveKit client and PushToTalk entitlement not complete |
| Images | `expo-image` | Dependency/bundle path; device performance pending | Expo component is cross-platform; device/cache policy unverified |

## Platform requirements

Android recording uses OS-visible microphone service/notification and obeys foreground-service restrictions. iOS recording must use AVAudioSession, explicit microphone consent, audio background capability, route/interruption handling, and Apple privacy indicators; configuration alone is not verification. Plan ActivityKit only as status UI, never as background audio execution. Evaluate Apple PushToTalk entitlements separately. Permission education is shared; requested OS permissions are platform-specific and feature-driven.

Use Android Keystore/iOS Keychain through reviewed SecureStore abstractions. Consider Dynamic Type, Apple safe areas, home indicator, Dynamic Island, iPad multitasking and iOS touch targets. Preserve identity and shared deep-link/auth contracts without assuming an MMG identity provider.

## Release handoff requirement

For every major capability label shared, Android-specific, iOS-specific, Android verified, iOS verified, platform blocker, and untested. Linux builds do not constitute an iOS build. iOS compilation is performed on the operator's Mac/Xcode or an explicitly approved cloud builder; do not attempt Xcode on Linux or create signing assets without authorization.
