# Android APK notes (POKéMON THROWRYUKEN EDITION)

Dates/times are America/Denver.

## Rebuild against a new game commit (one command)

```sh
cd /workspace/claudered-mod
git fetch origin
git checkout android-wrapper
git merge origin/main           # never rebase android-wrapper once it has been pushed; never force-push
./android/rebuild.sh            # build dist, package assets, assemble debug APK
python3 android/smoke-test.py   # optional headless boot / Back→B / localStorage / Fold viewports
```

`./android/rebuild.sh` alone is enough if you are already on the commit you want packaged. It writes:

- `outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK` (debug-signed; gitignored)
- `outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK.sha256`

Needs `JAVA_HOME` (default `/workspace/android-sdk/jdk`) and `ANDROID_HOME` (default `/workspace/android-sdk`). SDK path is written to gitignored `android/local.properties`.

Do not create a release keystore. Signing keys live only at `C:\Users\jacob\Keys\<App>\` on Jacob's PC.

After a final game commit lands, run the command above, then tag `v1.0.0`, push the branch + tag (never force-push), upload the APK to Drive folder `1Zf6vvnIvR6Z3deAzJC7KQMhXQrzHS0D-` (CREATED APPS), and try once to copy it to `C:\Users\jacob\OneDrive\Desktop\created apps\PokemonThrowryuken\` on throwryukenPC (`ffd02a1c-1fb6-4592-8d0d-5069b32e9278`). Never the work PC. Do not adb to Jacob's phone.

## Local test build (not delivered)

A debug APK was built on 2026-11-30 at about 1:31 AM America/Denver to prove the wrapper. **Do not tag, upload to Drive, or copy to the PC** until a final game commit (scaling options + bigger touch targets) is packaged.

- Game commit this local APK was built from: `be281f7e73f1d1ed8759cbc412e13d96066153cf` (fetched and hash-verified; 9beda1e is an ancestor)
- Wrapper branch: `android-wrapper` (merge `origin/main` into it before the real release; never rebase after it has been pushed, never force-push)
- applicationId: `com.throwryuken.pokemonthrowryuken`
- versionName 1.0.0 / versionCode 1 (leave these for the eventual release, or bump if instructed)
- Box path: `/workspace/claudered-mod/outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK` (kept locally only)
- Size: 5357040 bytes (5.11 MiB)
- sha256: `6bf04a970d09fc80ce642fdaba31d884522797fb9e54e28face33c9a8dacfadf`
- Signing: debug (certificate DN: C=US, O=Android, CN=Android Debug). apksigner: Verifies, v2 scheme. Not a release key.
- aapt: label `POKéMON THROWRYUKEN EDITION`, package `com.throwryuken.pokemonthrowryuken`, `sensorLandscape` (orientation 0x6), `resizeableActivity`, configChanges set, `application-debuggable` (expected for a debug sign)
- Headless Chromium (bundled assets over a local server, not a real WebView or device): title `POKéMON THROWRYUKEN EDITION` rendered on phone landscape 844×390, Fold cover landscape 882×344 @2.625, and Fold inner 823×707 @2.625. Back→B set `G.input` B on all three. localStorage survived reload on all three. Screenshots in `outputs/test-report/`.
- Not tested: real device, Galaxy Z Fold 6, Android WebView, audio unlock inside a real APK, or an emulator (none on this box).

## Verify after a rebuild

```sh
AAPT=/workspace/android-sdk/build-tools/34.0.0/aapt
SIGNER=/workspace/android-sdk/build-tools/34.0.0/apksigner
$AAPT dump badging outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK
$SIGNER verify --verbose --print-certs outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK
python3 android/smoke-test.py
```

## Game tip now on the wrapper branch (2026-11-30, ~1:41 AM America/Denver)

`origin/main` `e9e4d4c0a1af818e794e4ab6a8d9f8d1a02ff560` (LEVEL SCALING as DEFAULT/NORMAL/HARD; taller 2×4 FIGHT box and larger start-menu hit boxes on touch) was **merged** into `android-wrapper` (merge commit on this branch; history not rewritten). Do not tag, upload, or copy an APK until told to ship. Rebuild first with `./android/rebuild.sh` so the APK is made from e9e4d4c, not the earlier be281f7 local test file.
