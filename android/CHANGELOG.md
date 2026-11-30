# Android wrapper changelog

Dates are America/Denver.

## 1.1.0 — 2026-11-30

Game 51d27c0: SCREEN LAYOUT setting (AUTO / PHONE / FOLD/TABLET), the FOLD/TABLET second screen (TEAM / BAG / DEX / BATTLE), phone landscape screen filling the gap between the controls.

- Orientation: portrait lock while the layout is FOLD/TABLET (including AUTO resolving to it), free rotation otherwise, via the `ThrowryukenApp.setLayout` JS bridge. Manifest starts at `fullUser` instead of `sensorLandscape`.
- versionCode 2, versionName 1.1.0. Still debug-signed.

## 1.0.0 — unreleased

Wrapper is ready. A local debug APK was built from claudered-mod `be281f7` to prove the shell; the official v1.0.0 tag and Drive/PC delivery wait on a later game commit (scaling options + bigger touch targets).

- Offline WebViewAssetLoader shell, Back→B, persistent localStorage, landscape + immersive fullscreen, Fold-safe configChanges, audio unlock on first tap.
- Debug-signed only. Rebuild with `./android/rebuild.sh` from the repo root after checking out the game commit to package.
