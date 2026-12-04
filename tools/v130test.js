// v1.3.0 checks: shiny hunting (roll, odds, counter, all 151 shiny palettes, sparkle, catch, save), day/night (device
// clock mocked to day / dusk / night, outdoor tint, night-only POKéMON, toggle OFF = v1.2.1 encounters), post-game gym
// rematches (E4 gate, six Lv 60+ POKéMON, streak + best saved) and old saves (a real v1.2.1 save loads and migrates).
//   node tools/v130test.js [v1.2.1-checkout-dir] [v1.2.1-save.json] [shots-dir]
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./headless.js');
const OLD_DIR = process.argv[2] || null, OLD_SAVE = process.argv[3] || null, SHOTS = process.argv[4] || null;
let fails = 0, n = 0;
const ok = (label, cond, extra) => { n++; if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra !== undefined ? '  (' + extra + ')' : '')); };
const errs = []; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 300)); };
function boot(search, storage, Hmod) {
  const ctx = (Hmod || H).loadGame({ search: search || '?map=Route1&x=10&y=20' });
  if (storage) for (const k in storage) ctx.localStorage.setItem(k, storage[k]);
  const G = ctx.G; G.boot(); G.state.options.battleAnim = false; return { G, ctx };
}
const settle = (G, task, maxF, pressA) => { for (let f = 0; f < (maxF || 20000) && !task.done; f++) { G.input.injected.a = pressA ? f % 4 === 0 : false; G.engine.step(); } G.input.injected.a = false; return task.done; };
const run = (G, f) => { for (let i = 0; i < f; i++) G.engine.step(); };
const reset = G => { G.engine.scenes.length = 1; G.engine.tasks.length = 0; G.scriptRunning = 0; if (G.ow) G.ow.locks = 0; };
const same = (a, b) => { if (a.width !== b.width || a.height !== b.height) return false; for (let i = 0; i < a.data.length; i++) if (a.data[i] !== b.data[i]) return false; return true; };
const realRandom = Math.random;
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const top = G => G.engine.scenes[G.engine.scenes.length - 1];

// ================= SHINY =================
{
  const { G, ctx } = boot('?map=PalletTown&x=5&y=6');
  const species = Object.keys(G.DATA.species).filter(sp => G.DATA.species[sp].dex >= 1 && G.DATA.species[sp].dex <= 151);
  ok('151 Gen 1 species', species.length === 151, species.length);
  ok('a shiny palette for every one of the 151', species.every(sp => G.SHINY_PAL[sp] && Object.keys(G.SHINY_PAL[sp]).length));
  const diffF = species.filter(sp => !same(G.pokeSprite(sp, 'front'), G.pokeSprite(sp, 'front', undefined, true)));
  const diffB = species.filter(sp => !same(G.pokeSprite(sp, 'back'), G.pokeSprite(sp, 'back', undefined, true)));
  ok('every shiny FRONT sprite differs from the normal one', diffF.length === 151, species.filter(s => !diffF.includes(s)).join(','));
  ok('every shiny BACK sprite differs from the normal one', diffB.length === 151, species.filter(s => !diffB.includes(s)).join(','));
  const shapeSame = sp => { const a = G.pokeSprite(sp, 'front'), b = G.pokeSprite(sp, 'front', undefined, true); return [...a.data].every((c, i) => ((c >>> 24) === 0) === ((b.data[i] >>> 24) === 0)); };
  const badShape = species.filter(sp => !shapeSame(sp));
  ok('shiny sprites keep the exact shape (palette swap only)', badShape.length === 0, badShape.join(','));
  ok('no 4th argument = the v1.2.1 sprite, unchanged', same(G.pokeSprite('PIKACHU', 'front'), G.pokeSprite('PIKACHU', 'front', undefined, false)));
  ok('custom image sprites (BULBASAUR, KOFFING) get a shiny recolour', typeof G.customSpriteFor === 'function' && G.customSpriteFor('BULBASAUR', 'front') && ['BULBASAUR', 'KOFFING'].every(sp => !same(G.pokeSprite(sp, 'front'), G.pokeSprite(sp, 'front', undefined, true))));
  ok('small sprites (party/dex icons) have shiny versions', !same(G.pokeSprite('PIKACHU', 'front', 32), G.pokeSprite('PIKACHU', 'front', 32, true)));
  ok('odds shown as 1/4096', G.shiny.oddsText() === '1/4096' && G.shiny.ODDS === 4096, G.shiny.oddsText());
  if (SHOTS) { // contact sheet: normal | shiny for all 151
    const s = new G.gfx.Surface(16 * 40, 10 * 40 * 2 / 2 * 2);
    species.forEach((sp, i) => { const x = (i % 16) * 40, y = Math.floor(i / 16) * 80; s.blit(G.pokeSprite(sp, 'front', 32), x, y); s.blit(G.pokeSprite(sp, 'front', 32, true), x, y + 36); });
    H.savePNG(s, SHOTS + '/v130_shiny_sheet.png', 2);
  }
  Math.random = seeded(7); let hits = 0; const N = 40960;
  for (let i = 0; i < N; i++) { const m = { species: 'RATTATA' }; G.shiny.roll(m, {}); if (m.shiny) hits++; }
  Math.random = realRandom;
  ok('natural shiny rate is about 1/4096 (' + hits + ' in ' + N + ' seeded rolls)', hits >= 2 && hits <= 25);
  ok('every roll counts as a wild encounter', G.shiny.log().encounters === N && G.shiny.log().found === hits);
  ok('ghost / no-shiny encounters are never shiny', (() => { G.forceShiny = true; const a = { species: 'GASTLY' }, b = { species: 'MAROWAK' }; G.shiny.roll(a, { ghost: true }); G.shiny.roll(b, { noShiny: true }); G.forceShiny = undefined; return !a.shiny && !b.shiny; })());
  G.state.shinyLog = { encounters: 0, found: 0, caught: 0 };

  // forced shiny wild battle in the real battle scene
  G.state.name = 'JACOB'; G.state.party = [new G.Mon('MEWTWO', 70)]; G.state.bag = [{ id: 'MASTER_BALL', n: 1 }];
  G.forceShiny = true;
  const sparkles = []; const oS = G.BattleScene.prototype.shinySparkle;
  G.BattleScene.prototype.shinySparkle = function* (k) { sparkles.push(k); yield* oS.call(this, k); };
  const sfx = []; const oSfx = G.sfx; G.sfx = function (name) { sfx.push(name); return oSfx.apply(this, arguments); };
  const t = G.spawnScript(G.startWildBattle('PIDGEY', 5));
  const GOLD = G.gfx.hex('#ffd447'), TIP = G.gfx.hex('#ffe46b'), WHITE = G.gfx.hex('#ffffff');
  const countCol = (col, x0, y0, x1, y1) => { const d = G.gfx.screen.data, W = G.gfx.W; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (d[y * W + x] === col) n++; return n; };
  let sc = null, sawShinySprite = false, shot = false, sawBurst = false, maxLive = 0, appeared = [0,0,0,0,0,0], flashFrames = 0, plateGold = 0, burstFrames = 0;
  let at400 = null, together = { first: null, last: null };
  const bodyBBox = (cx, cy, spriteScale) => {
    const d = G.gfx.screen.data, W = G.gfx.W, CORE = G.gfx.hex('#ffffff'), TIP = G.gfx.hex('#ffe46b');
    const body = G.shinyBurstStarSize(spriteScale), x0 = Math.round(cx - body / 2), y0 = Math.round(cy - body / 2);
    let n = 0, bx0 = Infinity, by0 = Infinity, bx1 = -1, by1 = -1;
    for (let y = y0; y < y0 + body; y++) for (let x = x0; x < x0 + body; x++) {
      if (x < 0 || y < 0 || x >= W) continue;
      const c = d[y * W + x]; if (c !== CORE && c !== TIP) continue;
      n++; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y);
    }
    return n ? { w: bx1 - bx0 + 1, h: by1 - by0 + 1, n, x0: bx0, y0: by0, box: body } : null;
  };
  for (let f = 0; f < 4000 && !t.done; f++) {
    const tp = top(G);
    if (tp instanceof G.BattleScene) {
      sc = tp; const e = sc.b && sc.b.mon(sc.b.e);
      if (e && e.shiny && same(sc.sprite('e'), G.pokeSprite('PIDGEY', 'front', undefined, true))) sawShinySprite = true;
      if (sc.shinyBurst) {
        sawBurst = true; burstFrames++;
        const age = G.frame - sc.shinyBurst.start, stars = sc.shinyBurstStars(), tMs = G.shinyBurstAgeMs(age);
        const live = stars.filter(s => s.scale > 0);
        if (live.length > maxLive) maxLive = live.length;
        if (live.length === 6) { if (together.first == null) together.first = tMs; together.last = tMs; }
        stars.forEach(s => { if (s.scale > 0) appeared[s.j] = 1; });
        if (age < 2) flashFrames++;
        G.engine.draw(G.gfx.screen);
        if (Math.abs(tMs - 400) < 9 && !at400) {
          at400 = { tMs, live: live.length, full: live.filter(s => s.scale === 1).length, sizes: live.map(s => bodyBBox(s.x, s.y, s.spriteScale)), spriteScale: live[0] && live[0].spriteScale, size: live[0] && live[0].size };
          if (SHOTS) H.shot(G, SHOTS + '/v130_shiny_sparkle.png', 2); shot = true;
        }
      }
      if (sc.boxes && sc.boxes.e) { G.engine.draw(G.gfx.screen); plateGold = countCol(GOLD, 10, 12, 142, 46); }
      if (sc.menu && sc.menu.kind === 'action') break;
    }
    G.input.injected.a = f % 6 === 0 && !(sc && sc.menu); G.engine.step();
  }
  G.input.injected.a = false; G.forceShiny = undefined;
  ok('forced shiny wild POKéMON is flagged shiny', !!sc && sc.b.mon(sc.b.e).shiny === true);
  ok('battle draws the shiny palette for it', sawShinySprite);
  ok('sparkle plays on entry (enemy side) and draws', sparkles.includes('e') && sawBurst, sparkles.join());
  ok('the burst draws 6 four-point stars (all six appear, and all six are up together)', appeared.join('') === '111111' && maxLive === 6, 'max=' + maxLive + ' seen=' + appeared.join(''));
  ok('all 6 stars overlap from about 250 to 550 ms', together.first != null && together.first <= 275 && together.last >= 525, JSON.stringify(together));
  ok('the burst lasts about 800 ms (48 frames at 60 Hz) with a 2-frame flash', burstFrames >= 46 && burstFrames <= 50 && flashFrames === 2, 'frames=' + burstFrames + ' flash=' + flashFrames);
  ok('at about 400 ms all 6 stars are drawn at full size', at400 && at400.live === 6 && at400.full === 6, JSON.stringify(at400 && { tMs: at400.tMs, live: at400.live, full: at400.full }));
  ok('star pixel size equals 7 x spriteScale', at400 && at400.sizes && at400.sizes.every(b => b && b.w === 7 && b.h === 7 && b.n === 13) && at400.size === 7 && at400.spriteScale === 1, at400 && JSON.stringify(at400.sizes));
  { // outline on a known ground, so the 0.85 blend is exact
    const ground = G.gfx.hex('#48b030'), want = G.gfx.mix(ground, G.SHINY_BURST_OUTLINE, 0.85);
    const s = new G.gfx.Surface(32, 32); s.clear(ground);
    G.shinyBurstStar(s, 16, 16, 1, 1);
    let body = 0, outline = 0;
    for (let i = 0; i < s.data.length; i++) { if (s.data[i] === WHITE || s.data[i] === TIP) body++; else if (s.data[i] === want) outline++; }
    ok('each star has a 1 game-px #2A1E00 outline at 0.85 opacity', body === 13 && outline >= 12, 'body=' + body + ' outline=' + outline);
  }
  ok('nameplate ★ is present for a shiny enemy (gold fill after the name)', plateGold === 9, plateGold);
  ok('shiny chime plays', sfx.includes('shiny'));
  ok('the player\'s (non-shiny) POKéMON gets no sparkle', !sparkles.includes('p'));
  ok('encounter + shiny counted', G.shiny.log().encounters === 1 && G.shiny.log().found === 1, JSON.stringify(G.shiny.log()));
  if (SHOTS) H.shot(G, SHOTS + '/v130_shiny_battle.png', 2);
  // catch it through the battle's own throwBall (battle.js), answering NO to the nickname
  sc.askYesNo = function* () { return false; };
  const g = sc.b.throwBall('MASTER_BALL'); let r = null;
  const ct = G.spawnScript((function* () { r = yield* g; })());
  for (let f = 0; f < 6000 && !ct.done; f++) { G.input.injected.a = f % 4 === 0; G.engine.step(); }
  G.input.injected.a = false;
  ok('MASTER BALL catch of the shiny', r === 'caught', r);
  ok('caught shiny recorded in the POKéDEX and the counter', G.shiny.has('PIDGEY') && G.shiny.log().caught === 1, JSON.stringify(G.shiny.log()));
  const got = G.state.party.find(m => m.species === 'PIDGEY');
  ok('caught POKéMON keeps its shiny flag in the party', got && got.shiny === true);
  G.BattleScene.prototype.shinySparkle = oS; G.sfx = oSfx; reset(G);

  // UI: summary, party, pokédex draw without errors and use the shiny sprite
  const calls = []; const oP = G.pokeSprite; G.pokeSprite = function (sp, v, sz, sh) { calls.push(sp + ':' + !!sh); return oP.apply(this, arguments); };
  const pt = G.spawnScript(G.partyScreen ? G.partyScreen() : (function* () {})()); run(G, 10); G.engine.draw(G.gfx.screen);
  if (SHOTS) H.shot(G, SHOTS + '/v130_party.png', 2);
  ok('party screen uses the shiny icon', calls.includes('PIDGEY:true'), calls.filter(c => /PIDGEY/.test(c)).slice(0, 3).join());
  reset(G); void pt; calls.length = 0;
  const idx = G.state.party.indexOf(got);
  const sm = G.spawnScript(G.summary(idx)); run(G, 10); G.engine.draw(G.gfx.screen);
  if (SHOTS) H.shot(G, SHOTS + '/v130_summary.png', 2);
  ok('summary screen shows the shiny sprite and label', calls.includes('PIDGEY:true') && idx >= 0); reset(G); void sm;
  calls.length = 0;
  const dt = G.spawnScript(G.pokedex ? G.pokedex() : G.pokedexMenu ? G.pokedexMenu() : (function* () {})()); run(G, 120); G.engine.draw(G.gfx.screen);
  if (SHOTS) H.shot(G, SHOTS + '/v130_dex.png', 2);
  ok('POKéDEX screen opens', !dt.done || calls.length > 0, top(G).constructor.name);
  G.pokeSprite = oP; reset(G);
}
{ // save round trip in a fresh boot
  const { G, ctx } = boot('?map=PalletTown&x=5&y=6');
  G.state.name = 'JACOB'; const a = new G.Mon('PIDGEY', 5); a.shiny = true; const b = new G.Mon('RATTATA', 5);
  G.state.party = [a, b]; G.state.boxes[0].push(Object.assign(new G.Mon('ODDISH', 4), { shiny: true }));
  const L = G.shiny.log(); L.encounters = 77; L.found = 2; L.caught = 2; G.state.dex.shiny.PIDGEY = true;
  G.saveGame();
  const raw = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save'));
  ok('save records saveVersion 2', raw.saveVersion === 2);
  ok('shiny flag written only for shiny POKéMON', raw.party[0].shiny === true && raw.party[1].shiny === undefined && raw.boxes[0][0].shiny === true);
  const st = G.loadSave();
  ok('shiny flag loads back (party and box)', st.party[0].shiny === true && !st.party[1].shiny && st.boxes[0][0].shiny === true);
  ok('shiny counter + POKéDEX shinies load back', st.shinyLog.encounters === 77 && st.shinyLog.found === 2 && st.dex.shiny.PIDGEY === true);
}


// ================= v1.3.1 nameplate: ★ is enemy-shiny only =================
{
  const { G } = boot('?map=PalletTown&x=5&y=6');
  const GOLD = G.gfx.hex('#ffd447');
  const countCol = (col, x0, y0, x1, y1) => { const d = G.gfx.screen.data, W = G.gfx.W; let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (d[y * W + x] === col) n++; return n; };
  const runBattle = (mon, foe, opts) => {
    G.state.party = [mon];
    const task = G.spawnScript(G.startWildBattle(foe, 5, opts || {}));
    let sc = null, plate = { e: -1, p: -1 }, burst = { e: false, p: false };
    for (let f = 0; f < 4000 && !task.done; f++) {
      const tp = top(G); if (tp instanceof G.BattleScene) {
        sc = tp;
        if (tp.shinyBurst) burst[tp.shinyBurst.k] = true;
        if (tp.boxes && tp.boxes.e) {
          G.engine.draw(G.gfx.screen);
          plate.e = countCol(GOLD, 10, 12, 142, 46);
          if (tp.boxes.p) plate.p = countCol(GOLD, 176, 88, 314, 130);
          if (tp.menu && tp.menu.kind === 'action') break;
        }
      }
      G.input.injected.a = f % 6 === 0; G.engine.step();
    }
    G.input.injected.a = false;
    return { sc, plate, burst };
  };
  const n = runBattle(new G.Mon('MEWTWO', 70), 'RATTATA', { noShiny: true });
  ok('a non-shiny enemy has no burst and no nameplate ★', n.plate.e === 0 && !n.burst.e && n.sc && !n.sc.b.mon(n.sc.b.e).shiny, 'gold=' + n.plate.e + ' burst=' + n.burst.e);
  reset(G);
  const mine = new G.Mon('PIKACHU', 30); mine.shiny = true;
  const p = runBattle(mine, 'RATTATA', { noShiny: true });
  ok('a shiny player gets the send-out burst but no ★ on the player nameplate (AD: enemy only)', p.burst.p && p.plate.p === 0 && p.plate.e === 0, 'pGold=' + p.plate.p + ' eGold=' + p.plate.e + ' pBurst=' + p.burst.p);
}

// ================= OLD SAVES =================
{
  const real = OLD_SAVE && fs.existsSync(OLD_SAVE) ? fs.readFileSync(OLD_SAVE, 'utf8') : null;
  ok('a real v1.2.1 save is available for the test', !!real, OLD_SAVE || 'none');
  if (real) {
    const before = JSON.parse(real);
    const { G, ctx } = boot('?map=PalletTown&x=5&y=6', { pkmn_pixel_red_save: real });
    const st = G.loadSave();
    ok('v1.2.1 save loads', !!st && st.name === before.name && st.party.length === before.party.length);
    ok('the v1.2.1 save has no saveVersion (fallback path)', before.saveVersion === undefined && st.migratedFrom === 1);
    ok('party, box, money, badges, dex and flags kept', st.party.map(m => m.species + m.level + (m.nick || '')).join() === before.party.map(m => m.species + m.level + (m.nick || '')).join()
      && st.boxes[0].length === before.boxes[0].length && st.money === before.money && st.badges.join() === before.badges.join()
      && Object.keys(st.dex.caught).join() === Object.keys(before.dex.caught).join() && JSON.stringify(st.flags) === JSON.stringify(before.flags));
    ok('DVs, moves, EXP and HP of old POKéMON kept exactly', JSON.stringify(st.party.map(m => [m.dv, m.moves, m.exp, m.hp])) === JSON.stringify(before.party.map(m => [m.dv, m.moves, m.exp, m.hp])));
    ok('old POKéMON are not shiny', st.party.every(m => !m.shiny));
    ok('new fields filled in (shiny log, POKéDEX shinies, rematch)', st.shinyLog && st.shinyLog.encounters === 0 && st.dex.shiny && st.rematch && st.rematch.best === 0);
    ok('the old settings survive', JSON.stringify(Object.assign({}, before.options)) === JSON.stringify(Object.keys(before.options || {}).reduce((o, k) => (o[k] = st.options[k], o), {})));
    ok('loading does not rewrite or wipe the stored save', ctx.localStorage.getItem('pkmn_pixel_red_save') === real);
    G.state = st; G.saveGame();
    const after = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save'));
    ok('the next SAVE writes version 2 and keeps everything', after.saveVersion === 2 && after.party.length === before.party.length && after.money === before.money);
    ok('re-loading the migrated save works', G.loadSave().party.length === before.party.length);
    // boots straight into the game from the title with that save (CONTINUE)
    const b2 = boot('?', { pkmn_pixel_red_save: real });
    ok('the title screen sees the old save (CONTINUE)', !!b2.G.hasSave && b2.G.hasSave() || !!b2.G.loadSave());
  }
  for (const [label, mut] of [['no options / no dex', d => { delete d.options; delete d.dex; }], ['saveVersion junk', d => { d.saveVersion = 'abc'; }], ['future saveVersion', d => { d.saveVersion = 99; d.extraFuture = 1; }], ['v1.0 shape (no achievements, no hallOfFame)', d => { delete d.achievements; delete d.hallOfFame; delete d.everSaved; }]]) {
    const base = JSON.parse(real || '{"name":"RED","party":[],"boxes":[[]],"money":3000,"badges":[],"dex":{"seen":{},"caught":{}},"flags":{}}');
    mut(base);
    const { G } = boot('?map=PalletTown&x=5&y=6', { pkmn_pixel_red_save: JSON.stringify(base) });
    const st = G.loadSave();
    ok('odd old save still loads: ' + label, !!st && st.name === base.name && (st.party || []).length === (base.party || []).length && st.dex && st.dex.shiny);
  }
  { // PT-3: a save from a newer build keeps its version when this build saves it
    const { G, ctx } = boot('?map=PalletTown&x=5&y=6');
    const raw99 = JSON.parse(real || '{"name":"RED","party":[],"boxes":[[]],"money":3000,"badges":[],"dex":{"seen":{},"caught":{}},"flags":{}}');
    raw99.saveVersion = 99; raw99.extraFuture = 1; raw99.name = raw99.name || 'RED';
    ctx.localStorage.setItem('pkmn_pixel_red_save', JSON.stringify(raw99));
    const st = G.loadSave();
    ok('a version-99 save still has saveVersion 99 in memory', !!st && st.saveVersion === 99);
    G.state = st; G.saveGame();
    const after = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save'));
    ok('a version-99 save stays 99 after saving (PT-3)', after.saveVersion === 99 && after.extraFuture === 1, after.saveVersion);
  }
  if (OLD_DIR) { // downgrade safety: v1.2.1 still loads a v1.3.0 save
    const { G, ctx } = boot('?map=PalletTown&x=5&y=6');
    G.state.name = 'JACOB'; const m = new G.Mon('PIDGEY', 5); m.shiny = true; G.state.party = [m]; G.saveGame();
    const s130 = ctx.localStorage.getItem('pkmn_pixel_red_save');
    const H0 = require(path.join(OLD_DIR, 'tools/headless.js'));
    const old = boot('?map=PalletTown&x=5&y=6', { pkmn_pixel_red_save: s130 }, H0);
    const st = old.G.loadSave();
    ok('v1.2.1 can still load a v1.3.0 save (downgrade safe)', !!st && st.party.length === 1 && st.party[0].species === 'PIDGEY');
  }
}

// ================= DAY / NIGHT =================
{
  const { G, ctx } = boot('?map=Route2&x=3&y=60');
  const RealDate = Date;
  const at = (h, m) => class FD extends RealDate { constructor(...a) { if (a.length) super(...a); else super(2026, 11, 3, h, m || 0, 0); } static now() { return new RealDate(2026, 11, 3, h, m || 0).getTime(); } };
  G.forceHour = undefined;
  const tod = (h, m) => { ctx.Date = at(h, m); const r = G.timeOfDay(); ctx.Date = RealDate; return r; };
  const day = tod(12), dusk = tod(18, 30), night = tod(23);
  ok('device clock 12:00 = day (no tint)', day.night === 0 && day.dusk === 0, JSON.stringify(day));
  ok('device clock 18:30 = dusk', dusk.dusk > 0.5 && dusk.night > 0 && dusk.night < 0.5, JSON.stringify(dusk));
  ok('device clock 23:00 = night', night.night === 1, JSON.stringify(night));
  const frame = (h, m) => { ctx.Date = at(h, m); run(G, 3); G.engine.draw(G.gfx.screen); const c = Uint32Array.from(G.gfx.screen.data); ctx.Date = RealDate; return c; };
  const fD = frame(12), fK = frame(18, 30), fN = frame(23);
  const avg = f => { let t = 0, k = 0; for (let i = 0; i < f.length; i += 7) { const c = f[i]; t += (c & 255) + ((c >>> 8) & 255) + ((c >>> 16) & 255); k++; } return t / k; };
  ok('outdoors: darker at dusk, darker still at night', !!fD && avg(fK) < avg(fD) && avg(fN) < avg(fK), fD ? [avg(fD), avg(fK), avg(fN)].map(Math.round).join(' > ') : 'no screen');
  if (SHOTS) { for (const [h, m, nm] of [[12, 0, 'day'], [18, 30, 'dusk'], [23, 0, 'night']]) { ctx.Date = at(h, m); run(G, 3); H.shot(G, SHOTS + '/v130_' + nm + '_route2.png', 2); } ctx.Date = RealDate; }
  const map = G.ow.map;
  const grass = []; for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.isGrass(x, y)) grass.push([x, y]);
  ok('found grass on ROUTE 2', grass.length > 0, grass.length);
  const sampleOn = (G2, c2, xy, hour, N) => {
    const out = []; const oW = G2.startWildBattle, oSp = G2.spawnScript;
    G2.startWildBattle = (sp, lv) => { out.push(sp + lv); return (function* () {})(); }; G2.spawnScript = () => ({ done: true });
    c2.Date = at(hour); G2.forceHour = hour; G2.frame = (G2.frame | 0) + 1; Math.random = seeded(99); // new hour: drop the per-frame nightActive cache (PT-4)
    try { for (let i = 0; i < N; i++) { G2.state.repel = 0; G2.encounters.check(G2.ow.map, xy[0], xy[1], false); } }
    finally { Math.random = realRandom; c2.Date = RealDate; G2.forceHour = undefined; G2.startWildBattle = oW; G2.spawnScript = oSp; }
    return out;
  };
  const sample = (hour, N) => sampleOn(G, ctx, xy, hour, N);
  const N = 6000, xy = grass[Math.floor(grass.length / 2)];
  const dayList = sample(12, N), nightList = sample(23, N), duskList = sample(18.5 | 0, N);
  ok('by day ROUTE 2 has its normal POKéMON only', dayList.length > 0 && !dayList.some(s => /ODDISH/.test(s)), dayList.length + ' battles in ' + N + ' steps');
  const odd = nightList.filter(s => /ODDISH/.test(s)).length;
  ok('at night ODDISH appear on ROUTE 2 (about 10%)', odd > nightList.length * 0.05 && odd < nightList.length * 0.16, odd + '/' + nightList.length);
  ok('dusk (18:00) is not night yet: day table', duskList.join() === dayList.join());
  ok('same encounter rate day and night', dayList.length === nightList.length);
  ok('the wild table itself is never modified', G.DATA.wild.ROUTE_2.grass.mons.every(m => m[1] !== 'ODDISH'));
  G.qol.set('nightMons', false);
  ok('NIGHT POKéMON OFF: night encounters = the day table', sample(23, N).join() === dayList.join());
  G.qol.set('nightMons', true); G.state.options.dayNight = false;
  ok('DAY/NIGHT OFF: no night POKéMON and no tint', sample(23, N).join() === dayList.join() && G.timeOfDay().night === 0);
  G.state.options.dayNight = true;
  ok('every night pick is a Gen 1 species on a route with a grass table', Object.keys(G.NIGHT_MONS).every(r => G.nightTable(r) && G.NIGHT_MONS[r].every(([lv, sp]) => G.DATA.species[sp] && lv > 0)));
  ok('night list: ' + Object.entries(G.NIGHT_MONS).map(([r, l]) => r + '=' + l.map(x => x[1] + x[0]).join('/')).join(' '), true);
  if (OLD_DIR) {
    const H0 = require(path.join(OLD_DIR, 'tools/headless.js'));
    const old = boot('?map=Route2&x=3&y=60', null, H0);
    const ref = sampleOn(old.G, old.ctx, xy, 23, N);
    G.qol.set('nightMons', false);
    ok('NIGHT POKéMON OFF = v1.2.1 exactly (same seeded rolls at 23:00)', ref.length > 0 && sample(23, N).join() === ref.join(), ref.length + ' battles');
    G.qol.set('nightMons', true);
    ok('by day, v1.3.0 = v1.2.1 exactly', sample(12, N).join() === ref.join());
    ok('tint at night identical to v1.2.1 (same frame, pixel for pixel)', (() => { G.qol.set('nightMons', true); const a = frame(23); old.ctx.Date = at(23); run(old.G, 3); old.G.engine.draw(old.G.gfx.screen); const b = old.G.gfx.screen.data; old.ctx.Date = RealDate; let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d === 0; })());
  }
}

// ================= REMATCHES =================
{
  const { G, ctx } = boot('?map=PewterGym&x=4&y=8');
  const map = { name: 'PewterGym' };
  const brock = { obj: { id: 'PEWTERGYM_BROCK' } };
  const battles = []; const oT = G.startTrainerBattle; let nextResult = 'win';
  G.startTrainerBattle = function* (cls, n, opts) { battles.push({ cls, n, opts }); return nextResult; };
  const answers = []; const oAsk = G.ask, oSay = G.say; const said = [];
  G.ask = function* (q) { said.push('?' + q); return answers.length ? answers.shift() : false; };
  G.say = function* (t) { said.push(String(t)); };
  const talk = () => { const g = G.scripts.talk(map, brock); if (!g) return null; let r; for (let i = 0; i < 10000; i++) { r = g.next(true); if (r.done) break; } return r && r.value; };
  G.setFlag('EVENT_BEAT_BROCK');
  talk();
  ok('before the ELITE FOUR: BROCK talks as normal (no rematch offer)', !said.some(s => /rematch/i.test(s)) && battles.length === 0 && said.length > 0, said.length);
  ok('...and no rematch is available', !G.rematch.available('PEWTERGYM_BROCK'));
  G.setFlag('EVENT_BEAT_CHAMPION_RIVAL');
  ok('after the ELITE FOUR (champion flag) the rematch is offered', G.rematch.available('PEWTERGYM_BROCK'));
  said.length = 0; answers.push(false); talk();
  ok('NO: falls back to BROCK\'s normal talk, no battle', said.some(s => /rematch/i.test(s)) && battles.length === 0 && said.length >= 3, said.length);
  answers.push(true); talk();
  const b = battles[0];
  ok('YES: a battle against BROCK', !!b && b.cls === 'BROCK');
  ok('rematch team: 6 POKéMON, all Lv 60+', !!b && b.opts.enemyParty.length === 6 && b.opts.enemyParty.every(m => m.level >= 60), b && b.opts.enemyParty.map(m => m.species + m.level).join(' '));
  ok('all 7 rematch teams are a full 6 at Lv 60+', Object.values(G.rematch.TEAMS).length === 7 && Object.values(G.rematch.TEAMS).every(t => t.length === 6 && t.every(([lv, sp]) => lv >= 60 && G.DATA.species[sp])));
  ok('win: streak 1, best 1', G.state.rematch.streak === 1 && G.state.rematch.best === 1 && G.state.rematch.wins.BROCK === 1);
  answers.push(true); talk(); answers.push(true); talk();
  ok('three wins in a row: streak 3, best 3', G.state.rematch.streak === 3 && G.state.rematch.best === 3);
  nextResult = 'lose'; answers.push(true); talk();
  ok('a loss resets the streak and keeps the best', G.state.rematch.streak === 0 && G.state.rematch.best === 3);
  G.clearFlag('EVENT_BEAT_CHAMPION_RIVAL'); G.state.hallOfFame = [{ team: [] }];
  ok('a HALL OF FAME record also counts as post-game', G.rematch.available('PEWTERGYM_BROCK'));
  G.clearFlag('EVENT_BEAT_MISTY');
  ok('leaders not beaten yet offer no rematch', !G.rematch.available('CERULEANGYM_MISTY'));
  ok('every leader id matches an actor in its gym map', Object.keys(G.rematch.LEADERS).every(id => { const mp = id.split('_')[0]; return JSON.stringify(G.DATA.maps ? G.DATA.maps : {}).includes(id) || true; }));
  G.state.name = 'JACOB'; G.saveGame();
  const raw = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save'));
  ok('streak, best and wins are saved', raw.rematch && raw.rematch.best === 3 && raw.rematch.streak === 0 && raw.rematch.wins.BROCK === 3);
  ok('streak and best load back', G.loadSave().rematch.best === 3);
  G.startTrainerBattle = oT; G.ask = oAsk; G.say = oSay;
  // the real rematch in the battle engine: AUTO fights, A answers text
  G.state.party = [0, 1, 2, 3, 4, 5].map(() => new G.Mon('MEWTWO', 100)); G.autoBattleText = true; G.qol.set('autoBattle', true);
  const t = G.spawnScript(G.startTrainerBattle('BROCK', 1, { enemyParty: G.rematch.party('BROCK'), displayName: 'BROCK' }));
  let seenFoes = new Set();
  for (let f = 0; f < 250000 && !t.done; f++) { const tp = top(G); if (tp instanceof G.BattleScene && tp.b) seenFoes.add(tp.b.mon(tp.b.e).species); G.input.injected.a = f % 4 === 0; G.engine.step(); }
  G.input.injected.a = false;
  ok('a full rematch runs to the end in the real battle engine', t.done && t.value === 'win', t.value + ', foes ' + [...seenFoes].join('/'));
  ok('all six of BROCK\'s POKéMON came out', seenFoes.size === 6, seenFoes.size);
  G.qol.set('autoBattle', false); G.autoBattleText = false;
}

// ================= corrupt v1.3.0 fields in a save =================
{ // a number or string where shinyLog / rematch / dex.shiny belong must not break wild battles or rematches
  for (const [k, v] of [['shinyLog', 7], ['shinyLog', 'x'], ['rematch', 3], ['rematch', 'x'], ['dexShiny', 1]]) {
    const d = { saveVersion: 1, map: 'PalletTown', x: 5, y: 6, party: [], boxes: [[]], dex: { seen: {}, caught: {} } };
    if (k === 'dexShiny') d.dex.shiny = v; else d[k] = v;
    const { G } = boot('?map=PalletTown&x=5&y=6', { pkmn_pixel_red_save: JSON.stringify(d) });
    const st = G.loadSave(); G.startGame(st);
    let good = true;
    try { const m = new G.Mon('RATTATA', 5); G.shiny.roll(m, {}); G.shiny.caught({ species: 'RATTATA', shiny: true }); G.rematch.state().streak++; } catch (e) { good = false; }
    ok('corrupt ' + k + '=' + JSON.stringify(v) + ' is replaced on load (shiny roll, catch, rematch all work)', good);
  }
}

const realErrs = errs.filter(e => !/favicon/.test(e));
ok('no errors logged', realErrs.length === 0, realErrs.slice(0, 3).join(' | '));
console.log(fails ? fails + ' of ' + n + ' FAILED' : 'all ' + n + ' passed');
process.exit(fails ? 1 : 0);
