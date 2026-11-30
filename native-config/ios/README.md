# Ari iOS Compatibility Checkpoint

Release: v0.8.0-preview.4-ios.1
Date: November 29, 2026

## Environment

- Expo 54.0.38
- React Native 0.81.5
- Xcode 27.2
- iPhone 16e
- iOS 27.2.1
- ARM64
- Release configuration

## Compatibility fixes

- CocoaPods minimum deployment target adjustment.
- Disabled Xcode user script sandboxing for compilation.
- Migrated native window initialization to UIScene.
- Added UIApplicationSceneManifest.
- Preserved React Native factory initialization.
- Retained application linking handlers.

## Verification

- Native Android compilation successful.
- Android installed on Pixel 11.
- Native iOS compilation successful.
- iOS development signing successful.
- iOS installed and launched on physical iPhone 16e.
- Main application interface displayed.

## Remaining validation

- Microphone and camera permissions.
- Audio recording and playback.
- LiveKit communications.
- AI conversation intelligence.
- Background audio.
- Deep linking and lifecycle events.
- Full security and dependency review.

## Build notes

The files in this directory preserve the working native
configuration. Apply them after Expo native project generation.

Use ENABLE_USER_SCRIPT_SANDBOXING=NO during xcodebuild.

Configure Apple development signing locally.
Never commit signing credentials or provisioning profiles.

This is a development checkpoint, not a production release.
