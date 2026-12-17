#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if ! command -v xcodebuild >/dev/null 2>&1; then
  echo 'Xcode is required on macOS. No signed or simulator binary was built.' >&2
  exit 1
fi
xcodebuild -project native/ios/App/App.xcodeproj -scheme App \
  -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath native/ios/App/build CODE_SIGNING_ALLOWED=NO build
