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
- Battle: BATTLE SPEED 1x/2x/3x (START, F key or the >> pill in battle), AUTO BATTLE + AUTO: STOP TO CATCH, HP/EXP BARS
  normal/fast/instant, MOVE INFO (FIGHT menu tints moves by matchup; panel shows PP, type, power, accuracy, effect),
  SWITCH PROMPT (Red's SHIFT style, off by default), EXP. SHARE (modern: battler full, bench half; off by default),
  ALWAYS ESCAPE.
- Exploring: hold B to run / ALWAYS RUN, FAST BIKE, REPEL REMINDER ("Use another REPEL?"), WILD ENCOUNTERS off switch
  (not the Safari Zone), HMs WITHOUT TEACHING (own HM + badge: CUT/SURF prompts at trees/water, STRENGTH prompt at a
  boulder, FLASH lights dark caves on entry, FLY in the START menu).
- Text: FAST by default, HOLD A TO SKIP.
- Pokémon/items: PC in the START menu, UNLIMITED BAG + SORT BAG (or START in the bag), DVs + stat EXP on the summary's
  STATS page, the MOVE MANIAC in Viridian's POKéMON CENTER (remember / forget moves, free), TRADE EVOLUTIONS at Lv 37,
  Safari Zone: ROCKs wear HP down so a SAFARI BALL in the red zone always catches.
- Saving: AUTOSAVE after battles and on entering a town (after the first manual save; a SAVED tag shows).
- Gen 1 fix: GHOST moves now hit PSYCHIC 2x (Focus Energy and the 1/256 miss were already fixed in battle.js).
Checks: node tools/qoltest.js [shots-dir]
