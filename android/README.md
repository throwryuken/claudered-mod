# POKéMON THROWRYUKEN EDITION — Android wrapper

A minimal Kotlin WebView shell around the **built** game (`tools/build_dist.js` plus the favicon/manifest set). Game source is not modified.

- applicationId: `com.throwryuken.pokemonthrowryuken`
- version: 1.0.0 (versionCode 1)
- App label: POKéMON THROWRYUKEN EDITION
- Offline: `https://appassets.androidplatform.net/` via `WebViewAssetLoader` (stable origin so localStorage saves survive restarts)
- Hardware/gesture Back sends Escape, which `src/core/input.js` maps to **B**
- Landscape, immersive fullscreen, `resizeableActivity`, configChanges so a Fold cover↔inner resize does not reload the WebView
- `mediaPlaybackRequiresUserGesture=false` (the game already resumes AudioContext on first tap)
- **Debug-signed.** Release keys live only in `C:\Users\jacob\Keys\<App>\` on Jacob's PC; this project does not create a keystore.

## Rebuild (one command)

From the repo root, on the game commit you want packaged:

```sh
./android/rebuild.sh
```

That rebuilds `dist/`, copies it into `android/app/src/main/assets/` (gitignored), writes launcher icons from the same pixel POKé BALL the site uses, and writes a debug APK to:

`outputs/POKEMON-THROWRYUKEN-EDITION-v1.0.0.APK`

Then optionally:

```sh
python3 android/smoke-test.py
```

Needs `JAVA_HOME` (defaults to `/workspace/android-sdk/jdk`) and `ANDROID_HOME` (defaults to `/workspace/android-sdk`).
