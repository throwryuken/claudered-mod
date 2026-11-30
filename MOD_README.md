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
Test battles: ?map=PalletTown&mon=PIKACHU&plv=30&moves=THUNDERBOLT,EMBER,DIG,QUICK_ATTACK,THUNDER_WAVE,AGILITY,SURF,SLAM&battle=GYARADOS&lv=22
  (trainer: &trainer=BROCK&tn=1 instead of &battle=..., &balls=0 for no balls)
Checks: node tools/edtest.js [shots-dir], node tools/catchtest.js
