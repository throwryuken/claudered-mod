# POKéMON THROWRYUKEN EDITION — Android wrapper

A minimal Kotlin WebView shell around the **built** game (`tools/build_dist.js` plus the favicon/manifest set). Game source is not modified.

- applicationId: `com.throwryuken.pokemonthrowryuken`
- version: 1.1.3 (versionCode 5)
- App label: POKéMON THROWRYUKEN EDITION
- Offline: `https://appassets.androidplatform.net/` via `WebViewAssetLoader` (stable origin so localStorage saves survive restarts)
- Hardware/gesture Back sends Escape, which `src/core/input.js` maps to **B**
- Orientation follows the game's SCREEN LAYOUT through the `ThrowryukenApp.setLayout` JS bridge: FOLD/TABLET (or AUTO resolving to it, e.g. a Fold's inner screen) locks portrait; PHONE (a regular phone, the Fold cover screen) and the LANDSCAPE setting lock landscape, either way round (`sensorLandscape`). The app starts as `fullUser` until the game reports its layout. Immersive fullscreen, `resizeableActivity`, configChanges so a Fold cover↔inner resize does not reload the WebView
- `mediaPlaybackRequiresUserGesture=false` (the game already resumes AudioContext on first tap)
- **Debug-signed.** Release keys live only in `C:\Users\jacob\Keys\<App>\` on Jacob's PC; this project does not create a keystore.

## Rebuild (one command)

From the repo root, on the game commit you want packaged:

```sh
./android/rebuild.sh
```

That rebuilds `dist/`, copies it into `android/app/src/main/assets/` (gitignored), writes launcher icons from the same pixel POKé BALL the site uses, and writes a debug APK to:

`outputs/POKEMON-THROWRYUKEN-EDITION-v1.1.3.apk`

Then optionally:

```sh
python3 android/smoke-test.py
```

Needs `JAVA_HOME` (defaults to `/workspace/android-sdk/jdk`) and `ANDROID_HOME` (defaults to `/workspace/android-sdk`).
