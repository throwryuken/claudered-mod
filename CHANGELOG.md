# Changelog

Dates are America/Denver.

## 1.3.2 — 2026-12-03

Art Director fix for the shiny burst. The nameplate ★ is unchanged. No gameplay or save changes.

- Stars are drawn on the same game-pixel grid as the enemy sprite: full size is 7 × spriteScale, snapped to whole game pixels, nearest-neighbour (no smoothing).
- Timing: stagger 50 ms, each star lives 550 ms (scale 0→1 over 150 ms, hold 250 ms, 1→0 over 150 ms). All six are on screen together from about 250 to 550 ms, about 800 ms total.
- Each star has a 1 game-px #2A1E00 outline at 0.85 opacity. The #FFFFFF core and #FFE46B tips are unchanged.
- Ring centre and radius, layering, the 2-frame additive flash, and the rest of the battle UI are unchanged.

## 1.3.1 — 2026-12-03

Shiny readability polish (Art Director). No gameplay or save changes.

- **Sparkle burst:** when a shiny's colours are revealed, a 2-frame additive white flash (0.5) hits the whole sprite, then six 7×7 four-point stars (white core, gold #FFE46B tips) pop on a ring at 0.6× the sprite's width. They stagger 60 ms apart and each scales 0→1→0 over 360 ms, about 800 ms in all. Drawn above the sprite and below the HUD. The shiny chime is unchanged.
- **Nameplate ★:** a gold ★ (#FFD447, 1 px #3A2A00 outline) sits just after the enemy name, at the same height as the Lv glyphs, once the nameplate slides in, and stays for the battle. Enemy shinies only; the player's plate is unchanged.

## 1.3.0 — 2026-12-03

Shiny hunting, night-only POKéMON, and post-game gym rematches. Saves from v1.0–v1.2.1 still load.

- **Shiny hunting:** every wild encounter rolls 1/4096 (ghosts, link battles and scripted ones never do). A shiny gets a sparkle and chime when it appears, a recoloured palette for all 151 (FireRed-style 16-colour sprites redrawn through a swapped palette, shape untouched; canonical colours where known), a SHINY label in the summary and a star in the party, side panel and POKéDEX. The POKéDEX panel shows the odds, shinies found, wild encounters and shinies caught. The flag is saved on the POKéMON (`shiny: true`, written only when set).
- **Night POKéMON** (SETTINGS, default ON, needs DAY/NIGHT ON): from 19:00 to 06:00 on the device clock, grass slots 7 and 8 (about 10% of grass encounters) on Route 2 (Oddish 4/5), Route 3 (Clefairy 8/9), Routes 5 and 6 (Meowth 14/16), Route 8 (Gastly 18/20), Route 14 (Gastly 24, Haunter 28), Route 24 (Venonat 13/14) and Route 25 (Venonat 13/15) become a nocturnal one. Off, or by day, is the original encounters exactly. The dusk/night tint was already there (DAY/NIGHT).
- **Gym rematches:** once you are Champion (or have any Hall of Fame record), Brock, Misty, Lt. Surge, Erika, Koga, Sabrina and Blaine offer a rematch with six Pokémon at Lv 60–64 (Giovanni has left his gym, as in Red). Each win adds to the rematch streak (best streak saved too); a loss resets it. No keeps the leader's normal talk.
- **Saves:** a `saveVersion` key (now 2). Saves from v1.0–v1.2.1 load as version 1, get the new fields filled in and are only rewritten by the next SAVE; nothing is dropped. A newer save keeps its version when this build saves it. A v1.2.1 build still loads a v1.3.0 save.

Code Stress review (Dec 3, 2026) found and fixed two issues, plus two polish items:

- **PT-1:** `migrateSave` now treats a wrong-type `shinyLog`, `rematch` or `dex.shiny` as missing and replaces it, so a corrupt field can no longer crash a wild battle, a shiny catch or a rematch.
- **PT-2:** night encounter checks cache each species' internal index instead of scanning 255 entries on every step.
- **PT-3:** saving a file from a newer build keeps that file's `saveVersion`.
- **PT-4:** `nightActive` is computed once per frame, so night routes do not build a Date on every encounter check.

## 1.2.1 — 2026-12-03

Page metadata retitled to Pokémon Throwryuken Edition. Dead G.track analytics call sites removed. Intro LEVY ST. card, logo and Celadon office art kept.

## 1.2.0 — 2026-12-03

Removed the "Keep your save safe" account popup, signup/login UI, cloud-save/account calls, Levy St. newsletter and hit-counter pings, SETTINGS promo links, and gameplay analytics. Local saves unchanged. Fan-project credit line kept.
