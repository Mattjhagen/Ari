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
| Adaptive/foldable windows | Shared logical-window layout; platform posture adapters only where available | Phone Pixel spot check only; foldables/tablets/DeX not verified | Shared adaptive source only; iPad/foldable-class windows unverified |
| iOS Quick Actions / Action Button / Quick Capture | Shared route intents with iOS-native App Intents/AppShortcuts/UIApplicationShortcutItem adapters | Not applicable | Requested for the next iOS build; not implemented or physically tested |
| iOS recording Live Activity | Shared recording state with ActivityKit adapter | Android notification remains separate | Requested with Quick Capture; ActivityKit/native recording integration not implemented or verified |

## Platform requirements

Android recording uses OS-visible microphone service/notification and obeys foreground-service restrictions. iOS recording must use AVAudioSession, explicit microphone consent, audio background capability, route/interruption handling, and Apple privacy indicators; configuration alone is not verification. Plan ActivityKit only as status UI, never as background audio execution. Evaluate Apple PushToTalk entitlements separately. Permission education is shared; requested OS permissions are platform-specific and feature-driven.

Use Android Keystore/iOS Keychain through reviewed SecureStore abstractions. Consider Dynamic Type, Apple safe areas, home indicator, Dynamic Island, iPad multitasking and iOS touch targets. Preserve identity and shared deep-link/auth contracts without assuming an MMG identity provider.

Responsive decisions use live logical window constraints; device posture enters shared UI only through typed platform adapters. Android WindowManager hinge data is optional and must not become a dependency for correct layout. iOS uses supported traits and safe areas; do not assume unannounced foldable hardware or APIs. See `FOLDABLE-DEVICE-STANDARD.md`.

Native iOS Quick Actions, Action Button shortcuts, App Intents/AudioRecordingIntent and ActivityKit recording controls belong on the separate iOS development branch. All entry points must route through one authoritative recording-session owner and must not start capture without explicit authorization. AudioRecordingIntent is available beginning iOS/iPadOS 18 and requires an active Live Activity throughout recording; use availability checks and an honest supported fallback. Combine these controls with native permission onboarding in the next iOS build. Linux/Android builds cannot verify Apple integrations; require an Xcode build and physical iPhone tests.

For native iOS Ari Connect, evaluate Apple's PushToTalk framework alongside LiveKit: PTT supplies system UI/channel lifecycle and an ephemeral APNs PTT token, while Ari/LiveKit remains responsible for authorized audio transport and server-authoritative floor arbitration. Apple's documented channel join requires foreground execution and explicit user interaction; do not promise arbitrary background channel joins. Provisioning capabilities, APNs PTT delivery and entitlement approval are separate gates. Let the system activate/deactivate AVAudioSession and obey delegate lifecycle before audio capture/playback. See Apple's [Push to Talk framework](https://developer.apple.com/documentation/pushtotalk) and [Creating a Push to Talk app](https://developer.apple.com/documentation/pushtotalk/creating-a-push-to-talk-app/).

## Release handoff requirement

For every major capability label shared, Android-specific, iOS-specific, Android verified, iOS verified, platform blocker, and untested. Linux builds do not constitute an iOS build. iOS compilation is performed on the operator's Mac/Xcode or an explicitly approved cloud builder; do not attempt Xcode on Linux or create signing assets without authorization.
