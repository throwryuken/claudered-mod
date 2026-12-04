// v1.3.0 shiny hunting: 1/4096 wild shinies, a shiny counter, a sparkle when one is sent out, and shiny palettes for
// all 151 POKéMON. The battle sprites are FireRed-style 16-colour images (src/art/customsprites.js): a shiny redraws the
// same pixels through a recoloured copy of that palette (a true palette swap, shape untouched), steered by the per-species
// shiny colours below. The flag lives on the POKéMON (m.shiny) and in the save. G.forceShiny (tests) or opts.shiny forces
// one; opts.noShiny / ghost / link battles never roll.
(function (G) {
  'use strict';
  const ODDS = 4096;
  // canonical shiny colours where known (Gen 2/3 shinies), else a recolour in the same spirit; only the keys that change
  const SHINY = {
    BULBASAUR: { skin: '#a8d870', spot: '#6a9a3a', bulb: '#9ab838', bulbD: '#6a8a28', ear: '#a8d870' },
    IVYSAUR: { skin: '#98c878', spot: '#5a8a48', bud: '#f8a858', budD: '#c87838' },
    VENUSAUR: { skin: '#90c070', spot: '#507838', petal: '#f4a040', petalD: '#c87028', petalS: '#fbe6c8' },
    CHARMANDER: { skin: '#f8c840', belly: '#f8e8b0' },
    CHARMELEON: { skin: '#e8b838', belly: '#f8e8b8' },
    CHARIZARD: { skin: '#3a3a48', belly: '#e8d090', memb: '#d03838' },
    SQUIRTLE: { skin: '#88c8f8', shell: '#e09050' },
    WARTORTLE: { skin: '#a8a8e8', shell: '#c88848' },
    BLASTOISE: { skin: '#9890d8', shell: '#a87040' },
    CATERPIE: { body: '#f0d048' },
    METAPOD: { shell: '#e0a050', line: '#b07028', face: '#f0c070' },
    BUTTERFREE: { body: '#8a5070', wing: '#f8c0d8' },
    WEEDLE: { body: '#d8d040' },
    KAKUNA: { shell: '#98c040', line: '#688a28', slit: '#80a830' },
    BEEDRILL: { body: '#90c040' },
    PIDGEY: { body: '#c89850', wing: '#a87838' },
    PIDGEOTTO: { body: '#c8a058', wing: '#a88040', crest: '#f8a838' },
    PIDGEOT: { body: '#d0a860', wing: '#b08848', wingL: '#d8b070', crest: '#f8c838', crestY: '#f8e068' },
    RATTATA: { fur: '#c8d868', earIn: '#e8d8a0' },
    RATICATE: { fur: '#d0603c', earIn: '#f0a888' },
    SPEAROW: { body: '#a89a48', wing: '#c89838' },
    FEAROW: { body: '#a89850', wing: '#909040', wingL: '#b8b058' },
    EKANS: { body: '#c8d070', band: '#f0a050' },
    ARBOK: { body: '#d8c060', belly: '#f0e8b8' },
    PIKACHU: { fur: '#f8b830' },
    RAICHU: { fur: '#f8c060', belly: '#fff0c0' },
    SANDSHREW: { body: '#a8b858', brick: '#788a30' },
    SANDSLASH: { body: '#d88848', spine: '#985028', spineL: '#b86838' },
    NIDORAN_F: { body: '#d0a8e0', spot: '#a070c0' },
    NIDORINA: { body: '#e0a8c8', spot: '#b06898' },
    NIDOQUEEN: { body: '#6aa878', dark: '#4a7c58' },
    NIDORAN_M: { body: '#80a8e8', spot: '#4a6cb8' },
    NIDORINO: { body: '#80a0e0', spot: '#4a64b0' },
    NIDOKING: { body: '#5c88d0', inner: '#3c5ca0' },
    CLEFAIRY: { body: '#f8c4b8', curl: '#e8a090' },
    CLEFABLE: { body: '#f8c4b8', curl: '#f0b0a0' },
    VULPIX: { body: '#e8c858', tail: '#f0d068', curl: '#f8e080' },
    NINETALES: { body: '#e0e0f0', tip: '#8aa0d8', mane: '#f4f4fc', inner: '#a8b0d0', paw: '#c8d0e0' },
    JIGGLYPUFF: { body: '#f8d0e0', curl: '#f0b0cc' },
    WIGGLYTUFF: { body: '#f8d0d8', tuft: '#f8e0c0' },
    ZUBAT: { body: '#78c860', mem: '#f0a0c8', inner: '#d880a8' },
    GOLBAT: { body: '#78c860', mem: '#f0a0c8', inner: '#d880a8' },
    ODDISH: { body: '#5ab0a8', leaf: '#a8d060' },
    GLOOM: { body: '#5ab0a8', petal: '#f08858', dot: '#f8d0a0' },
    VILEPLUME: { body: '#5aa0b0', petal: '#f0a058' },
    PARAS: { body: '#f0b048', cap: '#e88830' },
    PARASECT: { body: '#f0c068', cap: '#f0b040' },
    VENONAT: { body: '#6a70c0', fur: '#5a60b0' },
    VENOMOTH: { body: '#7a88c8', wing: '#a8d0f0', vein: '#88b0e0' },
    DIGLETT: { body: '#d8b088', nose: '#8a90e8' },
    DUGTRIO: { body: '#d8b088', nose: '#8a90e8' },
    MEOWTH: { body: '#f8d8b8', brown: '#b07850' },
    PERSIAN: { body: '#f0d0c8', paw: '#e8c0b0' },
    PSYDUCK: { body: '#88c0f0' },
    GOLDUCK: { body: '#80c8f0' },
    MANKEY: { body: '#d8d8a8' },
    PRIMEAPE: { body: '#d8d8a8' },
    GROWLITHE: { body: '#f8c848' },
    ARCANINE: { body: '#e8c068' },
    POLIWAG: { body: '#68b8d0', foot: '#58a0b8' },
    POLIWHIRL: { skin: '#68b0a0' },
    POLIWRATH: { skin: '#5a9a78' },
    ABRA: { fur: '#c8c860' },
    KADABRA: { fur: '#d8a050' },
    ALAKAZAM: { fur: '#d0a048' },
    MACHOP: { skin: '#b8b890' },
    MACHOKE: { skin: '#b8c098', skinD: '#909870' },
    MACHAMP: { skin: '#a8b890' },
    BELLSPROUT: { head: '#f8e8a0', stem: '#a8c860' },
    WEEPINBELL: { body: '#d8d870' },
    VICTREEBEL: { body: '#e8c058' },
    TENTACOOL: { body: '#6a68c0', orb: '#40a8e8' },
    TENTACRUEL: { body: '#6a64b8', orb: '#40a8e8' },
    GEODUDE: { rock: '#c8b078', crack: '#987848' },
    GRAVELER: { rock: '#c8a878', crack: '#987848' },
    GOLEM: { shell: '#8a9a70', skin: '#d8a070' },
    PONYTA: { f1: '#d8e0f8', f2: '#8aa8e8', f3: '#5a78d8' },
    RAPIDASH: { f1: '#d8e0f8', f2: '#8aa8e8', f3: '#5a78d8' },
    SLOWPOKE: { skin: '#e8a0d0' },
    SLOWBRO: { skin: '#e8a0d0', shell: '#a8b8d0' },
    MAGNEMITE: { steel: '#c8b888', screw: '#a89870' },
    MAGNETON: { steel: '#c8b888', screw: '#a89870' },
    FARFETCHD: { body: '#c8a088', wing: '#a07860' },
    DODUO: { body: '#a8b048' },
    DODRIO: { body: '#a8b048', neck: '#5a5a30' },
    SEEL: { fur: '#f4ecd8', fin: '#e8dcc0' },
    DEWGONG: { fur: '#f4ecd8', fin: '#e8dcc0' },
    GRIMER: { goo: '#70b860' },
    MUK: { goo: '#68b058' },
    SHELLDER: { shell: '#e08a48', ridge: '#b06030' },
    CLOYSTER: { shell: '#7a88c8', ridge: '#5866a0' },
    GASTLY: { gasD: '#6a80c0', gas: '#8aa0e0', gasL: '#c0d0f4' },
    HAUNTER: { body: '#9a78c8' },
    GENGAR: { body: '#8c74c0' },
    ONIX: { rock: '#d8c070', crest: '#c0a858', crack: '#a08840' },
    DROWZEE: { fur: '#f0b8b0' },
    HYPNO: { fur: '#f0b0c0' },
    KRABBY: { shell: '#d8a040' },
    KINGLER: { shell: '#80a848', knob: '#5a8030' },
    VOLTORB: { red: '#5878d8' },
    ELECTRODE: { red: '#5878d8' },
    EXEGGCUTE: { egg: '#f8e0a8' },
    EXEGGUTOR: { leaf: '#d8c040', leafD: '#a89030' },
    CUBONE: { skin: '#b0b070' },
    MAROWAK: { skin: '#a8a868' },
    HITMONLEE: { body: '#a8a868' },
    HITMONCHAN: { tunic: '#d88850' },
    LICKITUNG: { skin: '#e8d088' },
    KOFFING: { ball: '#7898c8' },
    WEEZING: { ball: '#7898c8' },
    RHYHORN: { rock: '#d0a8a8', rockD: '#a07878' },
    RHYDON: { rock: '#c8b0a0', rockD: '#988070' },
    CHANSEY: { skin: '#e8d8a0', pouch: '#f0e0b0' },
    TANGELA: { vine: '#5a9a60', vineL: '#80c088', vineD: '#3a6a40' },
    KANGASKHAN: { fur: '#a8a070', baby: '#b8b080' },
    HORSEA: { skin: '#a8a0e0' },
    SEADRA: { skin: '#a0a0d8' },
    GOLDEEN: { orange: '#f0b040' },
    SEAKING: { body: '#f0b048' },
    STARYU: { star: '#9aa8d0' },
    STARMIE: { star: '#6a90d0', starB: '#4a70b0' },
    MR_MIME: { hair: '#58b870', shoe: '#58b870' },
    SCYTHER: { body: '#c8c048' },
    JYNX: { dress: '#d860a8', dressD: '#a84080' },
    ELECTABUZZ: { fur: '#f8a838' },
    MAGMAR: { body: '#f8a0a0', fire: '#e86880' },
    PINSIR: { body: '#a090c0', dark: '#706090' },
    TAUROS: { body: '#b8a870' },
    MAGIKARP: { body: '#f0c040' },
    GYARADOS: { body: '#d84040', bodyD: '#a82830', belly: '#f0e0c0' },
    LAPRAS: { body: '#a878d0' },
    DITTO: { body: '#90b8e8' },
    EEVEE: { fur: '#d8d0c0', cream: '#f8f8f0', tip: '#9a9080' },
    VAPOREON: { body: '#b088d8', dark: '#7050a8' },
    JOLTEON: { fur: '#c8e060', furD: '#a0b840' },
    FLAREON: { fur: '#d8b060' },
    PORYGON: { pink: '#a080d0', pinkL: '#c0a8e8', blue: '#e070a8', blueL: '#f0a0c8' },
    OMANYTE: { body: '#c098e0' },
    OMASTAR: { body: '#c098e0' },
    KABUTO: { shell: '#98a040', shellL: '#b8c060' },
    KABUTOPS: { body: '#909838', dark: '#606a28' },
    AERODACTYL: { body: '#c0a8d8', wing: '#a080b8' },
    SNORLAX: { body: '#4a5a8c' },
    ARTICUNO: { body: '#a8e0f8', dark: '#6aa8d8' },
    ZAPDOS: { body: '#f8b838' },
    MOLTRES: { body: '#f8b0a0', fire: '#f8a0d0' },
    DRATINI: { body: '#e8a0c8' },
    DRAGONAIR: { body: '#c890d8' },
    DRAGONITE: { body: '#a8c060' },
    MEWTWO: { body: '#c8e0b8', purple: '#78b868' },
    MEW: { body: '#a8d0f0' },
  };
  G.SHINY_PAL = SHINY;

  // ---- state: counters live in the save (src/game/menus.js migrates old saves) ----
  function log() {
    const S = G.state; if (!S) return { encounters: 0, found: 0, caught: 0 };
    S.shinyLog = S.shinyLog || { encounters: 0, found: 0, caught: 0 };
    S.dex = S.dex || { seen: {}, caught: {} }; S.dex.shiny = S.dex.shiny || {};
    return S.shinyLog;
  }
  const shiny = {
    ODDS,
    log,
    // one wild POKéMON appearing: count it, roll 1/ODDS
    roll(m, opts) {
      opts = opts || {};
      if (opts.noShiny || opts.ghost || opts.pvp) return false;
      const L = log(); L.encounters++;
      let hit = false;
      if (opts.shiny !== undefined) hit = !!opts.shiny;
      else if (G.forceShiny !== undefined) hit = !!G.forceShiny;
      else hit = Math.floor(Math.random() * ODDS) === 0;
      if (hit) { m.shiny = true; L.found++; }
      return hit;
    },
    caught(m) { if (!m || !m.shiny) return; const L = log(); L.caught++; G.state.dex.shiny[m.species] = true; },
    has: sp => !!(G.state && G.state.dex && G.state.dex.shiny && G.state.dex.shiny[sp]),
    oddsText: () => '1/' + ODDS,
  };
  G.shiny = shiny;

  // ---- sprites: G.pokeSprite(sp, view, size, shiny) ----
  const prev = G.pokeSprite, cache = {};
  function hsl(c) { // c: 0xAABBGGRR
    const r = (c & 255) / 255, g = ((c >>> 8) & 255) / 255, b = ((c >>> 16) & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let h = 0, s = 0;
    if (d > 1e-6) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
    }
    return [h, s, l];
  }
  function fromHsl(h, s, l, a) {
    const C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs((h / 60) % 2 - 1)), m = l - C / 2;
    let [r, g, b] = h < 60 ? [C, X, 0] : h < 120 ? [X, C, 0] : h < 180 ? [0, C, X] : h < 240 ? [0, X, C] : h < 300 ? [X, 0, C] : [C, 0, X];
    const q = v => Math.max(0, Math.min(255, Math.round((v + m) * 255)));
    return ((a << 24) | (q(b) << 16) | (q(g) << 8) | q(r)) >>> 0;
  }
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  // FireRed-style image sprites (src/art/customsprites.js) carry their own 16-colour palette. A shiny recolours that
  // palette, never the pixels: each colour near one of the species' changed palette colours (procedural def -> SHINY
  // table) moves to the shiny colour, keeping its shading (hue offset, saturation ratio, lightness offset). If that
  // touches too little of the sprite (art drawn in other shades than the def), the sprite's main colour group is used.
  const OUTLINE_L = 0.13;
  function shiftTo(c, from, to) {
    const p = hsl(c), a = c >>> 24;
    const h = from[1] < 0.12 ? to[0] : (to[0] + (p[0] - from[0]) + 360) % 360;
    const s = from[1] < 0.12 ? Math.min(1, to[1] * (0.6 + 0.4 * Math.min(1, p[2] / Math.max(0.05, from[2])))) : Math.min(1, p[1] * (to[1] / Math.max(0.05, from[1])));
    const l = Math.max(0.04, Math.min(0.97, p[2] + (to[2] - from[2]) * (p[2] < from[2] ? p[2] / Math.max(0.05, from[2]) : 1)));
    return fromHsl(h, s, l, a);
  }
  const usable = p => p[2] >= OUTLINE_L && !(p[2] > 0.93 && p[1] < 0.2);
  function shinyPalette(sp, pal, counts, mainHint) {
    const def = G.MONDEFS[sp], over = SHINY[sp];
    const out = Uint32Array.from(pal);
    const keys = Object.keys(over);
    const pairs = keys.filter(k => def && def.pal && def.pal[k]).map(k => [hsl(G.gfx.hex(def.pal[k])), hsl(G.gfx.hex(over[k]))]);
    let moved = 0, total = 0;
    for (let i = 1; i < pal.length; i++) {
      const p = hsl(pal[i]); if (!usable(p)) continue; total += counts[i];
      let best = null, bs = 1e9;
      for (const pr of pairs) {
        const f = pr[0]; let s = 1e9;
        if (f[1] >= 0.12) { if (p[1] >= 0.12) { const hd = hueDist(p[0], f[0]); if (hd < 40) s = hd + Math.abs(p[2] - f[2]) * 40; } }
        else if (p[1] < 0.2 && Math.abs(p[2] - f[2]) < 0.3) s = Math.abs(p[2] - f[2]) * 100;
        if (s < bs) { bs = s; best = pr; }
      }
      if (best) { out[i] = shiftTo(pal[i], best[0], best[1]); moved += counts[i]; }
    }
    if (total && moved / total >= 0.25) return out;
    // fallback: recolour the sprite's dominant colour group with the species' main shiny colour
    const main = mainHint || (() => { let bi = -1, bc = -1; for (let i = 1; i < pal.length; i++) { const p = hsl(pal[i]); if (usable(p) && counts[i] > bc) { bc = counts[i]; bi = i; } } return bi > 0 ? hsl(pal[bi]) : null; })();
    if (!main || !keys.length) return out;
    const to = hsl(G.gfx.hex(over[keys[0]]));
    const r = Uint32Array.from(pal);
    for (let i = 1; i < pal.length; i++) {
      const p = hsl(pal[i]); if (!usable(p)) continue;
      const inGroup = main[1] >= 0.12 ? (p[1] >= 0.12 && hueDist(p[0], main[0]) < 35) : (p[1] < 0.2);
      if (inGroup) r[i] = shiftTo(pal[i], main, to);
    }
    return r;
  }
  const mainCache = {};
  function mainColour(sp) { // the front sprite's dominant colour, used for the back too so both sides match
    if (mainCache[sp] !== undefined) return mainCache[sp];
    const pc = G.customSpritePal && G.customSpritePal(sp, 'front'); let m = null;
    if (pc) { let bi = -1, bc = -1; for (let i = 1; i < pc.pal.length; i++) { const p = hsl(pc.pal[i]); if (usable(p) && pc.counts[i] > bc) { bc = pc.counts[i]; bi = i; } } if (bi > 0) m = hsl(pc.pal[bi]); }
    return (mainCache[sp] = m);
  }
  const palCache = {};
  G.shinyPaletteFor = function (sp, view) {
    const k = sp + ':' + view; if (palCache[k]) return palCache[k];
    const pc = G.customSpritePal(sp, view); if (!pc) return null;
    const frac = np => { let a = 0, c = 0; for (let i = 1; i < np.length; i++) { a += pc.counts[i]; if (np[i] !== pc.pal[i]) c += pc.counts[i]; } return a ? c / a : 0; };
    let np = shinyPalette(sp, pc.pal, pc.counts, mainColour(sp));
    if (frac(np) < 0.15) { const own = shinyPalette(sp, pc.pal, pc.counts, null); if (frac(own) > frac(np)) np = own; } // the back may be drawn in other shades
    return (palCache[k] = np);
  };
  G.pokeSprite = function (sp, view, size, isShiny) {
    if (!isShiny || !SHINY[sp]) return prev(sp, view, size);
    size = size || 64;
    const key = sp + ':' + view + ':' + size;
    if (cache[key]) return cache[key];
    let s;
    const custom = G.CUSTOM_SPRITES && G.customSpriteFor && G.customSpriteFor(sp, view) && !(G.glitchSprite && G.glitchSprite(sp, view, size));
    const def = G.MONDEFS[sp];
    if (custom) s = G.customSpriteRecolor(sp, view, size, G.shinyPaletteFor(sp, view));
    else if (def && G.renderMonDef) s = G.renderMonDef(Object.assign({}, def, { pal: Object.assign({}, def.pal, SHINY[sp]) }), size, view);
    else s = prev(sp, view, size);
    return (cache[key] = s);
  };
  G.monSprite = (m, view, size) => G.pokeSprite(m.species, view || 'front', size, !!(m && m.shiny));
  G.shinyStar = function (s, x, y, col) { // a 7x7 four-point star (POKéDEX / summary / party)
    const c = col || G.gfx.hex('#f8d030');
    for (let i = -3; i <= 3; i++) { s.pset(x + 3 + i, y + 3, c); s.pset(x + 3, y + 3 + i, c); }
    s.pset(x + 2, y + 2, c); s.pset(x + 4, y + 2, c); s.pset(x + 2, y + 4, c); s.pset(x + 4, y + 4, c);
  };
  // v1.3.2 Art Director: the star lives on the same game-pixel grid as the enemy sprite.
  // Full size is 7 x spriteScale, snapped to a whole number of game pixels, nearest-neighbour (no smoothing).
  // A 1 game-px #2A1E00 outline at 0.85 sits around the body; core #FFFFFF, tips #FFE46B stay as they were.
  const CORE = G.gfx.hex('#ffffff'), TIP = G.gfx.hex('#ffe46b'), OUTL = G.gfx.hex('#2a1e00');
  const burstGlyph = (() => {
    const s = new G.gfx.Surface(7, 7);
    for (let i = -3; i <= 3; i++) {
      const c = Math.abs(i) <= 1 ? CORE : TIP;
      s.pset(3 + i, 3, c); s.pset(3, 3 + i, c);
    }
    return s;
  })();
  G.SHINY_BURST_OUTLINE = OUTL;
  G.shinyBurstStarSize = function (spriteScale) { return Math.max(1, Math.round(7 * (spriteScale || 1))); };
  G.shinyBurstStar = function (s, cx, cy, animScale, spriteScale) {
    if (!animScale || animScale <= 0) return;
    const body = Math.max(1, Math.round(G.shinyBurstStarSize(spriteScale) * animScale));
    const x0 = Math.round(cx - body / 2), y0 = Math.round(cy - body / 2);
    const cells = [];
    for (let y = 0; y < body; y++) {
      const sy = Math.floor(y * 7 / body);
      for (let x = 0; x < body; x++) {
        const c = burstGlyph.data[sy * 7 + Math.floor(x * 7 / body)];
        if (c >>> 24) cells.push({ x, y, c });
      }
    }
    const isBody = {}; for (const p of cells) isBody[p.x + ',' + p.y] = true;
    for (const p of cells) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = p.x + dx, ny = p.y + dy;
        if (!isBody[nx + ',' + ny]) s.pblend(x0 + nx, y0 + ny, OUTL, 0.85);
      }
    }
    for (const p of cells) s.pset(x0 + p.x, y0 + p.y, p.c);
  };
  const FILL = G.gfx.hex('#ffd447'), OUT = G.gfx.hex('#3a2a00');
  // 5px-tall four-point star (matches the Lv glyphs) with a 1 game-px outline
  G.shinyPlateStar = function (s, x, y) {
    const fill = [[0, -2], [0, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [0, 1], [0, 2]];
    for (const [dx, dy] of fill) {
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) s.pset(x + dx + ox, y + dy + oy, OUT);
    }
    for (const [dx, dy] of fill) s.pset(x + dx, y + dy, FILL);
  };
  const FPS = 60, MS = 1000 / FPS;
  // stagger 50 ms, life 550 ms (grow 150, hold 250, shrink 150); all 6 overlap from 250-550 ms; ~800 ms total
  G.SHINY_BURST = { STARS: 6, STAGGER_MS: 50, GROW_MS: 150, HOLD_MS: 250, SHRINK_MS: 150, LIFE_MS: 550, TOTAL_MS: 800, RADIUS: 0.6, FLASH_FRAMES: 2, FLASH_ADD: 0.5, OUTLINE: 0.85 };
  G.shinyBurstScale = function (j, tMs) {
    const B = G.SHINY_BURST, t = tMs - j * B.STAGGER_MS;
    if (t < 0 || t > B.LIFE_MS) return 0;
    if (t < B.GROW_MS) return t / B.GROW_MS;
    if (t < B.GROW_MS + B.HOLD_MS) return 1;
    return 1 - (t - B.GROW_MS - B.HOLD_MS) / B.SHRINK_MS;
  };
  G.shinyBurstAgeMs = age => age * MS;
})(window.G);
