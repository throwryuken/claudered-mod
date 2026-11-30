#!/usr/bin/env bash
# Rebuild the debug APK against whatever commit is currently checked out.
# Usage (from anywhere):
#   git checkout <new-game-commit>
#   ./android/rebuild.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export JAVA_HOME="${JAVA_HOME:-/workspace/android-sdk/jdk}"
export ANDROID_HOME="${ANDROID_HOME:-/workspace/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"

if [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo "JAVA_HOME does not point at a JDK: $JAVA_HOME" >&2
  exit 1
fi
if [ ! -d "$ANDROID_HOME/platforms" ]; then
  echo "ANDROID_HOME is missing platforms: $ANDROID_HOME" >&2
  exit 1
fi

# Machine-local SDK path (gitignored). Harmless to rewrite on this box.
printf 'sdk.dir=%s\n' "$ANDROID_HOME" > android/local.properties

echo "==> game commit: $(git rev-parse --short HEAD) $(git log -1 --pretty=%s)"
echo "==> prepare web assets"
node android/prepare-web.js

echo "==> assembleDebug (debug-signed; no release keystore)"
(
  cd android
  ./gradlew :app:assembleDebug --no-daemon
)

mkdir -p outputs
APK_SRC="android/app/build/outputs/apk/debug/app-debug.apk"
APK_DST="outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK"
cp -f "$APK_SRC" "$APK_DST"
SHA="$(sha256sum "$APK_DST" | awk '{print $1}')"
SIZE="$(wc -c < "$APK_DST" | tr -d ' ')"
echo "$SHA  $APK_DST" | tee outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK.sha256
echo "==> wrote $APK_DST  (${SIZE} bytes)"
echo "==> sha256 $SHA"
echo "==> signing: debug (standard Android debug keystore). Not a release key."
echo "==> optional: python3 android/smoke-test.py"
