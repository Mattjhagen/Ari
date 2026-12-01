#!/bin/zsh
set -euo pipefail
# Run on the MacBook Air with Xcode. Does not overwrite prior iOS archives.
BUILD=2026120106
BRANCH=development/ari-ios-preview6
ROOT="${HOME}/Developer/Ari-iOS"
DIST="${ROOT}/dist/ios-field-beta/${BUILD}"
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This archive must run on macOS with Xcode." >&2
  exit 1
fi
cd "$ROOT"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"
test ! -e "$DIST"
mkdir -p "$DIST"
export CI=1 EXPO_NO_TELEMETRY=1
npx expo prebuild --platform ios --non-interactive
xcodebuild -workspace ios/AriAi.xcworkspace -scheme AriAi -configuration Release \
  -destination 'generic/platform=iOS' \
  -archivePath "$DIST/AriAi-0.8.0-${BUILD}.xcarchive" \
  ENABLE_USER_SCRIPT_SANDBOXING=NO \
  CURRENT_PROJECT_VERSION="$BUILD" \
  archive
shasum -a 256 "$DIST/AriAi-0.8.0-${BUILD}.xcarchive" > "$DIST/AriAi-0.8.0-${BUILD}.xcarchive.sha256" || true
echo "ARCHIVE_OK $DIST"
