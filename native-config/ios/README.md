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

## Field beta provisioning and reinstall

Ari Ai `0.8.0 (2026120102)` uses bundle identifier `com.mmg.field.dev`.
Its embedded development profile expires **December 7, 2026 at 03:23:55 UTC**
(**December 6 at 9:23:55 p.m. Central Standard Time**). Reprovision before
that deadline. The signed candidate and its SHA-256 are preserved in
`dist/ios-field-beta/2026120102/` for local use.

1. Open `ios/AriAi.xcworkspace` in Xcode on the signing Mac. Use the
   existing authorized Apple account under **Xcode → Settings → Apple
   Accounts**. In **AriAi → Signing & Capabilities**, verify the existing
   development team and the `com.mmg.field.dev` bundle ID. Preserve the
   current entitlements and use the same development signing identity while
   it is valid.
2. Connect and unlock the paired iPhone and select it as the Xcode run
   destination. Let Xcode refresh the development profile with automatic
   signing. If Xcode keeps selecting the old profile, move only that
   matching cached profile out of Xcode's profile directory into a private
   local backup, then retry the refresh. Verify that the new profile covers
   the same application identifier and device and has a later expiry.
   [Apple's physical-device setup](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices)
   and [profile refresh instructions](https://developer.apple.com/help/account/provisioning-profiles/edit-download-or-delete-profiles/).
3. Build the **Release** configuration from the final accepted source
   checkpoint with a fresh build number and `ENABLE_USER_SCRIPT_SANDBOXING=NO`.
   For a regenerated project, apply the native checkpoint files first,
   then run `patch -p0 < native-config/field-beta-ios-info-plist.patch`
   from the repo root. Verify the build number in the resulting Info.plist.
   Check the embedded profile expiry with
   `security cms -D -i PATH_TO_APP/embedded.mobileprovision | plutil -extract ExpirationDate raw -`.
4. Archive the signed build and its checksum under a new versioned path.
   Select **Run** with the scheme set to **Release**, or install the
   verified signed app using `xcrun devicectl device install app`. Install
   over Ari in place. Verify the installed build number and launch, then
   confirm the beta account and prior synthetic recordings are still
   available.

The installed candidate was built from a worktree based on `d1ba367`. The
final source checkpoint requires the accepted source and native
configuration to be committed, followed by a clean-checkout build with a
distinct archive and physical acceptance on that exact build.
