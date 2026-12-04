# Claude Red — personal mod (Bulbasaur & Koffing art overhaul)

This is a private, non-commercial personal modification for Jacob's own use.
Base game: Pokémon Claude Red by Levy Street (https://github.com/levy-street/pokemon-claude-red),
rebuilt by Claude Opus 5.5. All credit for the original game to Levy Street.

Change in this mod: Bulbasaur and Koffing use custom remastered image sprites
(src/art/customsprites.js), swapped in via a wrapper over G.pokeSprite.

Test battle URL (append to the Pages URL):
  ?map=PalletTown&mon=BULBASAUR&battle=KOFFING&lv=5&plv=12

Attack effects rework (test round): Tackle, Ember, Water Gun, Thunderbolt, Vine Whip,
Psychic, Hyper Beam and the Poison status effect were redrawn in src/art/vfx.js (premium FX kit).
Effects demo (loops all 8 in a battle; tap/A = next, B = replay; 2nd loop plays them from the foe side):
  ?fxdemo=1            (optional &mon=SPECIES&foe=SPECIES)
Contact sheet: node tools/fxdemosheet.js out.png [frames-dir]   (SIDE=e for the foe side)

Quality-of-life round (src/game/qol.js, ?v=qol1). START > SETTINGS holds every toggle with a one-line description
(keyboard: arrows/A/B; touch: tap a row, tap again to change). Settings save with the game and carry over to new games.
- Battle: BATTLE SPEED 1x/2x/3x (START, F key or the >> pill in battle), AUTO BATTLE, HP/EXP BARS
  normal/fast/instant, MOVE INFO (FIGHT menu tints moves by matchup; panel shows PP, type, power, accuracy, effect),
  SWITCH PROMPT (Red's SHIFT style, off by default), EXP. SHARE (always on, see below),
  ALWAYS ESCAPE.
- Exploring: hold B to run / ALWAYS RUN, FAST BIKE, REPEL REMINDER ("Use another REPEL?"), WILD ENCOUNTERS off switch
  (not the Safari Zone), HMs WITHOUT TEACHING (own HM + badge: CUT/SURF prompts at trees/water, STRENGTH prompt at a
  boulder, FLASH lights dark caves on entry, FLY in the START menu).
- Text: FAST by default, HOLD A TO SKIP.
- Pokémon/items: PC in the START menu, UNLIMITED BAG + SORT BAG (or START in the bag), DVs + stat EXP on the summary's
  STATS page, the MOVE MANIAC in Viridian's POKéMON CENTER (remember / forget moves, free), TRADE EVOLUTIONS at Lv 37,
- Saving: AUTOSAVE on entering a town or city from a route (after the first manual save; a SAVED tag shows).
- Gen 1 fix: GHOST moves now hit PSYCHIC 2x (Focus Energy and the 1/256 miss were already fixed in battle.js).
Checks: node tools/qoltest.js [shots-dir]

THROWRYUKEN EDITION round (?v=ed1):
- Title: POKéMON with a THROWRYUKEN EDITION badge (src/art/logo.js); page title "POKéMON THROWRYUKEN EDITION".
- 8 moves per POKéMON (G.MAX_MOVES in pokemon.js): level-ups, TMs and the MOVE MANIAC fill empty slots before asking
  to forget; the summary MOVES page lists 8; saves, save transfer, trades and link battles carry 8; trainers and wild
  POKéMON know up to 8; old 4-move saves load as they are. The FIGHT box is 2 columns x 4 rows in a mid-size pixel font
  (G.MOVE_GRID in battlescene.js), arrows move in 2D, tap a move to pick it.
- Battle menu: FIGHT / CATCH / BAG / PKMN / RUN. It comes up at the start of every battle even with AUTO on; FIGHT then
  hands the battle to AUTO. CATCH throws the best ball you have (ULTRA > GREAT > POKé; the MASTER BALL only if it's the
  last kind) and grays out in trainer, link and versus battles, on uncatchable POKéMON, and with no balls.
- Every ball thrown at a wild POKéMON catches it (the SAFARI ZONE too). AUTO no longer stops to catch (the pill is ON/OFF).
- Walking in a POKéMON CENTER's door heals the party (jingle + one line); a blackout returns to that town.
- SETTINGS > LEVEL SCALING DEFAULT (original levels, the default) / NORMAL / HARD: NORMAL puts wild POKéMON 1-3 under
  the team's average level and trainer aces at it; HARD puts wild POKéMON 0-2 under the top level and aces at top + 1.
  Never below the normal level; scaled POKéMON show up evolved past their evolution level; link battles never scale.
  Saves keep ed1's values (off / mild / full = DEFAULT / NORMAL / HARD); saves without it load as DEFAULT.
- Touch screens: the FIGHT box keeps the desktop footprint and font (the player's POKéMON and HP box stay uncovered),
  on 12 px rows with the picked cell shaded; every cell's hit box fills it, the top row reaching up past the box and the
  bottom row to the screen edge (landscape phone / Fold cover: middle rows about 19-20 CSS px, top 66-70, bottom 25-27).
  Start-menu hit boxes fill their column and reach past the box (about
  46-65 CSS px). Desktop keeps the compact box. G.MOVE_GRID.rect(i) / the action menu's rects() give the hit boxes.
- SETTINGS > SCREEN LAYOUT AUTO (default) / PHONE / FOLD/TABLET, saved with the other settings (?layout=phone|fold overrides).
  FOLD/TABLET is an upright layout: the screen on top at full width, the D-pad, B/A and SELECT/START low in the thumb zone
  (it asks for portrait lock where the browser allows it). PHONE landscape keeps the controls' size and gives the screen
  the full gap between them. AUTO takes FOLD/TABLET when the window is near square (under 1.5:1) or its short side is 600+
  CSS px, and switches live on fold / unfold / rotate. The screen snaps to whole device pixels when that costs under 8%.
- FOLD/TABLET second screen (src/game/sidepanel.js) between the game screen and the controls: TEAM / BAG / DEX / BATTLE tabs.
  A battle opens BATTLE (the foe's types, WEAK / RESISTS / IMMUNE from the game's type chart, your active POKéMON's moves and
  how they do); the end of a battle goes back to the last other tab. TEAM: a tap opens that POKéMON's menu on the top screen
  (the party screen's SUMMARY / SWITCH / field moves; in battle the PKMN menu's SHIFT / SUMMARY, from the action menu, and
  SHIFT costs the turn). Outside battle, press and drag a member onto another slot to reorder the team (touch or mouse; drag
  is blocked in battle, where changing the lead is a switch). tools/paneltest.py checks it in Chrome. Redrawn on game events
  only (scenes, map loads, battle turns, HP bars, switches). The Android app gets the layout through ThrowryukenApp.setLayout.
- FOLD/TABLET HUD row in place of the Levy St. bar (same 44 px, the game screen doesn't move): place name, money, the 8
  badges (filled once won), POKéDEX SEEN / OWN, play time and a SAVED flash on every save. Redrawn on game events; the clock
  and the flash run off the game's frame loop (no timers). SETTINGS > LEVY ST. keeps GET UPDATES / GUIDES / CONTACT / GITHUB.
  PHONE landscape gets the same HUD row (in place of the icon pill), the screen moves up under it at the same size, and a
  TEAM strip under the screen (6 slots: sprite, name, level, HP) taps and drags like the FOLD/TABLET TEAM tab.
  PHONE portrait keeps the site bar and has no strip.
- AUTOSAVE only on entering a town or city (PALLET, VIRIDIAN, PEWTER, CERULEAN, VERMILION, LAVENDER, CELADON, FUCHSIA,
  SAFFRON, CINNABAR, INDIGO PLATEAU) from a route or other non-town map; leaving the town's own buildings, town-to-town
  FLY and battles don't save. tools/autosavetest.js.
- EXP. SHARE is always on: every party member that hasn't fainted gets the same full share as the battler
  (EXP.ALL no longer changes it).
- v1.3.2 (Dec 3, 2026, America/Denver): Art Director burst fix. Stars are 7 game pixels (7 × spriteScale, integer, no
  smoothing) with a 1 game-px #2A1E00 outline at 0.85. Timing: stagger 50 ms, life 550 ms (grow 150, hold 250, shrink 150),
  all six on screen from about 250-550 ms, ~800 ms total. Ring, layering, flash and the nameplate ★ are unchanged.
- v1.3.1 (Dec 3, 2026, America/Denver): Art Director polish. A shiny reveal now plays a 2-frame additive white flash
  and a burst of six 7×7 four-point stars (white core, #FFE46B tips) on a ring around the sprite (0.6× width), staggered
  60 ms, 0→1→0 over 360 ms, about 800 ms total, above the sprite and below the HUD. The chime is unchanged. A gold ★
  (#FFD447, 1 px #3A2A00 outline) sits after the enemy name at Lv height for the whole battle (enemy only). No gameplay
  or save changes; SELECT/START hit areas untouched.
- v1.3.0 (Dec 3, 2026, America/Denver):
  - SHINY HUNTING: every wild encounter rolls 1/4096 (ghosts, link battles and scripted ones never do). A shiny gets a
    sparkle + chime when it appears, a recoloured palette for all 151 (FireRed-style 16-colour sprites redrawn through a
    swapped palette, shape untouched; canonical shiny colours where known, e.g. black CHARIZARD, red GYARADOS), a SHINY label
    in the summary and a star in the party, side panel and POKéDEX. The POKéDEX panel shows the odds, shinies found,
    wild encounters and shinies caught. The flag is saved on the POKéMON (`shiny: true`, written only when set). Code:
    src/game/shiny.js, `G.shiny`, `G.forceShiny` (tests),
  - NIGHT POKéMON (SETTINGS, default ON, needs DAY/NIGHT ON): from 19:00 to 06:00 on the device clock, slots 7 and 8 of the
    grass table (about 10% of grass encounters) on ROUTE 2 (ODDISH 4/5), ROUTE 3 (CLEFAIRY 8/9), ROUTE 5 and 6 (MEOWTH
    14/16), ROUTE 8 (GASTLY 18/20), ROUTE 14 (GASTLY 24, HAUNTER 28), ROUTE 24 (VENONAT 13/14), ROUTE 25 (VENONAT 13/15)
    are swapped for a nocturnal one. OFF (or by day) = the original encounters exactly. The dusk/night tint was already
    there (DAY/NIGHT). Code: src/game/nightmons.js.
  - GYM REMATCHES: once you are CHAMPION (or have any HALL OF FAME record), BROCK, MISTY, LT.SURGE, ERIKA, KOGA, SABRINA and
    BLAINE offer a rematch with six POKéMON at Lv 60-64 (GIOVANNI has left his gym, as in Red). Each win adds to the
    REMATCH STREAK (best streak saved too); a loss resets it. NO = the leader's normal talk. Code: src/game/rematch.js.
  - SAVES: a `saveVersion` key (now 2). Saves from v1.0-v1.2.1 load as version 1, get the new fields filled in and are only
    rewritten by the next SAVE; nothing is dropped. A newer save keeps its version when this build saves it. A v1.2.1 build
    still loads a v1.3.0 save.
  - Code Stress (Dec 3, 2026, America/Denver): PT-1, a wrong-type shinyLog/rematch/dex.shiny is treated as missing so it
    cannot crash a wild battle, catch or rematch; PT-2, night checks cache each species' internal index; PT-3, SAVE keeps a
    newer saveVersion; PT-4, nightActive is computed once per frame.
  - Checks: node tools/v130test.js [v1.2.1-checkout] [v1.2.1-save.json] [shots-dir]; python3 tools/v130browser.py [base] [shots-dir].
Test battles: ?map=PalletTown&mon=PIKACHU&plv=30&moves=THUNDERBOLT,EMBER,DIG,QUICK_ATTACK,THUNDER_WAVE,AGILITY,SURF,SLAM&battle=GYARADOS&lv=22
  (trainer: &trainer=BROCK&tn=1 instead of &battle=..., &balls=0 for no balls)
Checks: node tools/edtest.js [shots-dir], node tools/catchtest.js
