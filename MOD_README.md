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
