# Android wrapper changelog

Dates are America/Denver.

## 1.3.2 — 2026-12-03

Game 1f2d89a (merge of v1.3.2-wip). Art Director fix for the shiny burst: stars are 7 game pixels (7 × spriteScale, integer, no smoothing) with a 1 game-px #2A1E00 outline at 0.85; timing is stagger 50 ms, life 550 ms (grow 150, hold 250, shrink 150), all six on screen from about 250-550 ms, ~800 ms total. Ring, layering, flash and the nameplate ★ are unchanged. versionCode 10. Still debug-signed with the same Android debug key as v1.0.0–v1.3.1.

## 1.3.1 — 2026-12-03

Game 179a579 (merge of v1.3.1-wip). Art Director shiny readability polish: a 2-frame additive white flash and a burst of six 7×7 four-point stars (white core, gold tips) on a ring around the sprite, staggered 60 ms, about 800 ms total, drawn above the sprite and below the HUD; a gold ★ after the enemy name at Lv height for the whole battle (enemy only). No gameplay or save changes. versionCode 9. Still debug-signed with the same Android debug key as v1.0.0–v1.3.0.

## 1.3.0 — 2026-12-03

Game f10efba (merge of v1.3.0-wip). Shiny hunting (1/4096 wild odds, sparkle, counter, shiny palettes for all 151, shown in the POKéDEX and summary, saved), NIGHT POKéMON on eight routes (SETTINGS toggle, device clock), post-game gym rematches at Lv 60+ with a saved win streak, and a save version key with migration for v1.0–v1.2.1 saves. Code Stress review (Dec 3) fixed two issues and two polish items: PT-1, a wrong-type shinyLog/rematch/dex.shiny is treated as missing so it cannot crash a wild battle, catch or rematch; PT-2, night checks cache each species' internal index; PT-3, SAVE keeps a newer saveVersion; PT-4, nightActive is computed once per frame. versionCode 8. Still debug-signed with the same Android debug key as v1.0.0–v1.2.1.

## 1.2.1 — 2026-12-03

Game 4c67461. Page metadata (OG, Twitter, canonical, screen-reader copy) retitled to Pokémon Throwryuken Edition; Levy Street / claudered.dev / hello@levystreet.com entries and JSON-LD dropped. Dead G.track analytics call sites removed. Intro LEVY ST. GAMES card, logo, and Celadon office art kept. versionCode 7. Still debug-signed with the same Android debug key as v1.0.0–v1.2.0.

## 1.2.0 — 2026-12-03

Game 681915c. Removed the "Keep your save safe" account popup (it used to open after a manual START-menu SAVE), the signup/login UI, cloud-save/account calls, the Levy St. newsletter and hit-counter pings, SETTINGS promo links, and gameplay analytics. Local saves (localStorage) are unchanged. Fan-project credit line kept. versionCode 6. Still debug-signed with the same Android debug key as v1.0.0–v1.1.3.

## 1.1.3 — 2026-11-30

Game 75afbdd. A regular phone (and the Fold cover screen) now always plays landscape: the PHONE layout locks `sensorLandscape` (either way round). FOLD/TABLET on the inner screen stays upright (portrait lock). New SCREEN LAYOUT option LANDSCAPE (also `?layout=landscape`) puts the inner screen / tablets in the landscape layout and locks sideways; the setting persists. versionCode 5.

## 1.1.2 — 2026-11-30

Game bbf7692: rotating or folding mid-drag cancels the TEAM drag; re-layout also on orientation media-query changes. Rotation / fold were already handled without recreating the WebView (configChanges) and the portrait lock follows the layout. versionCode 4.

## 1.1.1 — 2026-11-30

Game 8835766: AUTOSAVE only on entering a town or city; a HUD row (place, money, badges, dex, play time, SAVED) replaces the site bar (FOLD/TABLET) and icon pill (PHONE landscape), links in SETTINGS; PHONE landscape TEAM strip. FOLD/TABLET TEAM tab taps open that POKéMON's menu on the top screen (battle: the PKMN menu, SHIFT costs the turn); press-and-drag reorders the team outside battle. versionCode 3. Still debug-signed.

## 1.1.0 — 2026-11-30

Game 51d27c0: SCREEN LAYOUT setting (AUTO / PHONE / FOLD/TABLET), the FOLD/TABLET second screen (TEAM / BAG / DEX / BATTLE), phone landscape screen filling the gap between the controls.

- Orientation: portrait lock while the layout is FOLD/TABLET (including AUTO resolving to it), free rotation otherwise, via the `ThrowryukenApp.setLayout` JS bridge. Manifest starts at `fullUser` instead of `sensorLandscape`.
- versionCode 2, versionName 1.1.0. Still debug-signed.

## 1.0.0 — unreleased

Wrapper is ready. A local debug APK was built from claudered-mod `be281f7` to prove the shell; the official v1.0.0 tag and Drive/PC delivery wait on a later game commit (scaling options + bigger touch targets).

- Offline WebViewAssetLoader shell, Back→B, persistent localStorage, landscape + immersive fullscreen, Fold-safe configChanges, audio unlock on first tap.
- Debug-signed only. Rebuild with `./android/rebuild.sh` from the repo root after checking out the game commit to package.
