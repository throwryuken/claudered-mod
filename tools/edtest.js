// THROWRYUKEN EDITION checks: title badge, 8 moves, the battle start menu (even in AUTO), CATCH + sure catches,
// POKéMON CENTER door heal, LEVEL SCALING (DEFAULT / NORMAL / HARD), bigger touch targets and the always-on, full-share EXP. SHARE.   node tools/edtest.js [shots-dir]
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./headless.js');
const SHOTS = process.argv[2] || null;
let fails = 0, n = 0;
const ok = (label, cond, extra) => { n++; if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra !== undefined ? '  (' + extra + ')' : '')); };
const errs = []; const oe = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 300)); };
function boot(search, storage) {
  const ctx = H.loadGame({ search: search || '?map=Route1&x=10&y=20' });
  if (storage) for (const k in storage) ctx.localStorage.setItem(k, storage[k]);
  const G = ctx.G; G.boot(); G.state.options.battleAnim = false; G.noEncounters = true; return { G, ctx };
}
const top = G => G.engine.scenes[G.engine.scenes.length - 1];
const run = (G, f, until) => { for (let i = 0; i < f; i++) { G.engine.step(); if (until && until()) return true; } return false; };
const drain = g => { let r; do r = g.next(); while (!r.done); return r.value; };
const settle = (G, task, maxF, pressA) => { for (let f = 0; f < (maxF || 20000) && !task.done; f++) { G.input.injected.a = pressA ? f % 4 === 0 : false; G.engine.step(); } G.input.injected.a = false; return task.done; };
// press A through the intro until the battle's action menu is up
const toMenu = (G, kind) => { for (let i = 0; i < 4000; i++) { const t = top(G); if (t instanceof G.BattleScene && t.menu && t.menu.kind === (kind || 'action')) { G.input.injected.a = false; run(G, 3); return t; } G.input.injected.a = i % 6 === 0; G.engine.step(); } G.input.injected.a = false; return null; };
const EIGHT = ['THUNDERBOLT', 'EMBER', 'DIG', 'QUICK_ATTACK', 'THUNDER_WAVE', 'AGILITY', 'SURF', 'SLAM'];

// ---------- 0. title screen ----------
{
  const html = fs.readFileSync(path.join(H.ROOT, 'index.html'), 'utf8');
  ok('page <title> is Pokémon Throwryuken Edition (retitled in v1.2.1)', /<title>Pokémon Throwryuken Edition<\/title>/.test(html));
  const { G } = boot('?map=PalletTown&x=5&y=6');
  const L = G.titleLogo();
  ok('the badge is wider to fit THROWRYUKEN EDITION', L.red.w > 150 && L.red.w < 310, L.red.w + 'px');
  ok('the logo still spells POKéMON', !!L.big && L.big.w > 90);
  G.titleScreen(); run(G, 60);
  ok('title screen opens', top(G) && top(G).constructor.name === 'Title');
  if (SHOTS) H.shot(G, SHOTS + '/ed_title.png', 3);
  const src = fs.readFileSync(path.join(H.ROOT, 'src/art/logo.js'), 'utf8');
  ok('no CLAUDE RED badge text left', !/'CLAUDE RED'/.test(src));
}

// ---------- 1. eight moves ----------
{
  const { G, ctx } = boot();
  ok('MAX_MOVES is 8', G.MAX_MOVES === 8);
  const m = new G.Mon('PIKACHU', 30, { moves: EIGHT });
  ok('a POKéMON can hold 8 moves', m.moves.length === 8, m.moves.map(x => x.id).join(','));
  ok('a 9th move does not fit', m.addMove('TACKLE') === false && m.moves.length === 8);
  const hi = new G.Mon('VENUSAUR', 70);
  ok('wild/trainer POKéMON get up to 8 level-up moves', hi.moves.length > 4 && hi.moves.length <= 8, hi.moves.length + ': ' + hi.moves.map(x => x.id).join(','));
  // level-up learning fills empty slots before asking
  const p = new G.Mon('PIKACHU', 30, { moves: ['THUNDERSHOCK', 'GROWL', 'QUICK_ATTACK', 'TAIL_WHIP'] });
  const asks = []; const ui = { *msg() {}, *askYesNo(q) { asks.push(q); return /Abandon/.test(q); } }; // NO to deleting, YES to abandoning
  drain(G.learnMoveFlow(p, 'THUNDERBOLT', ui)); drain(G.learnMoveFlow(p, 'AGILITY', ui)); drain(G.learnMoveFlow(p, 'SLAM', ui)); drain(G.learnMoveFlow(p, 'THUNDER', ui));
  ok('moves 5-8 are learned without forgetting anything', p.moves.length === 8 && asks.length === 0, p.moves.map(x => x.id).join(','));
  drain(G.learnMoveFlow(p, 'THUNDER_WAVE', ui));
  ok('a 9th move asks to forget one (and NO keeps all 8)', asks.length === 2 && /Delete/.test(asks[0]) && p.moves.length === 8 && !p.moves.some(x => x.id === 'THUNDER_WAVE'));
  // TMs: a 6-move POKéMON takes a TM straight into slot 7
  const t = new G.Mon('PIKACHU', 30, { moves: EIGHT.slice(0, 6) });
  const tm = Object.keys(G.DATA.items).find(k => /^TM_/.test(k) && G.DATA.items[k].move && t.canLearnTM(G.DATA.items[k].move) && !t.moves.some(x => x.id === G.DATA.items[k].move));
  const said = []; const tt = G.spawnScript(G.applyItemToMon(tm, t, function* (s) { said.push(s); }, null)); settle(G, tt, 3000, true);
  ok('a TM goes into a free 7th slot', t.moves.length === 7 && tt.value === true, tm + ': ' + t.moves.map(x => x.id).join(','));
  // the MOVE MANIAC remembers into free slots too
  const fill = new G.Mon('BULBASAUR', 20, { moves: ['TACKLE'] });
  const rem = G.qol.rememberable(fill);
  ok('MOVE MANIAC offers moves it can remember', rem.length >= 3, rem.join(','));
  for (const mv of rem) drain(G.learnMoveFlow(fill, mv, ui));
  ok('...and they all fit (no forgetting up to 8)', fill.moves.length === Math.min(8, 1 + rem.length), fill.moves.length);
  // save data: 8 moves round-trip, PP and all; an old 4-move save still loads
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })]; G.state.party[0].moves[7].pp = 3;
  G.saveGame(); const st = G.loadSave();
  ok('save/load keeps all 8 moves and their PP', st.party[0].moves.length === 8 && st.party[0].moves[7].pp === 3 && st.party[0].moves[7].id === 'SLAM');
  ok('save transfer accepts an 8-move POKéMON', G.saveTransfer.validSave(st) === true);
  const st4 = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save')); st4.party[0].moves = st4.party[0].moves.slice(0, 4);
  ctx.localStorage.setItem('pkmn_pixel_red_save', JSON.stringify(st4));
  const ld = G.loadSave(); ok('an old 4-move save loads unchanged', ld.party[0].moves.length === 4);
  G.startGame(ld); run(G, 5);
  drain(G.learnMoveFlow(G.state.party[0], 'THUNDER', ui));
  ok('...and that POKéMON can now learn a 5th move', G.state.party[0].moves.length === 5);
  // PP items reach every slot
  const pm = new G.Mon('PIKACHU', 30, { moves: EIGHT }); for (const x of pm.moves) x.pp = 0;
  drain(G.applyItemToMon('MAX_ELIXER', pm, function* () {}, null));
  ok('MAX ELIXER restores PP on all 8 moves', pm.moves.every(x => x.pp === x.max));
  pm.moves[6].pp = 0; pm.healFull(); ok('healing restores PP on slot 7', pm.moves[6].pp === pm.moves[6].max);
  // summary MOVES page lists 8 rows
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  const sm = G.spawnScript(G.summary(0)); run(G, 3);
  const S = top(G); S.page = 2; H.tap(G, 'down', 2); for (let i = 0; i < 9; i++) H.tap(G, 'down', 2);
  ok('summary MOVES page scrolls through all 8', S.msel === 7, S.msel);
  if (SHOTS) H.shot(G, SHOTS + '/ed_summary_8moves.png', 2);
  H.tap(G, 'b', 4); run(G, 3);
}
{ // the battle move box: 2 x 4, keyboard and touch
  const { G } = boot('?map=Route1&x=10&y=20');
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  const task = G.spawnScript(G.startWildBattle('GYARADOS', 22));
  const sc = toMenu(G);
  ok('battle reaches the start menu', !!sc);
  H.tap(G, 'a', 4); run(G, 3);
  ok('FIGHT opens the 8-move box', sc.menu && sc.menu.kind === 'moves');
  sc.menu.sel = 0; run(G, 2);
  if (SHOTS) H.shot(G, SHOTS + '/ed_8moves.png', 3);
  H.tap(G, 'down', 2); H.tap(G, 'down', 2); H.tap(G, 'down', 2);
  ok('DOWN x3 walks down the left column to SURF', sc.menu.sel === 6, sc.menu.sel);
  H.tap(G, 'right', 2); ok('RIGHT goes to SLAM', sc.menu.sel === 7);
  H.tap(G, 'down', 2); ok('DOWN at the bottom stays put', sc.menu.sel === 7);
  H.tap(G, 'up', 2); H.tap(G, 'left', 2); ok('UP + LEFT -> THUNDER WAVE', sc.menu.sel === 4);
  const c = G.MOVE_GRID.cell(5);
  G.input.injected.pointer = { x: c.x + 10, y: c.y + 2 }; run(G, 2);
  ok('hovering/tapping a cell selects it (AGILITY)', sc.menu.sel === 5, sc.menu.sel);
  G.input.injected.pointer = null;
  ok('the box is 2 columns x 4 rows inside the bottom-left frame', G.MOVE_GRID.cell(7).y + 7 < G.MOVE_GRID.fy + G.MOVE_GRID.fh && G.MOVE_GRID.cell(7).x + 80 < G.MOVE_GRID.fx + G.MOVE_GRID.fw);
  sc.menu.sel = 7; run(G, 1); H.tap(G, 'a', 4);
  let used = null; const ob = sc.b; const hook = setInterval ? null : null;
  for (let i = 0; i < 400 && !used; i++) { if (ob.p.v.lastUsed === 'SLAM' || ob.mon(ob.p).moves[7].pp < ob.mon(ob.p).moves[7].max) used = 'SLAM'; G.input.injected.a = i % 6 === 0; G.engine.step(); }
  ok('picking slot 8 uses SLAM (PP goes down)', used === 'SLAM');
  G.autoBattleText = true; settle(G, task, 30000, true); G.autoBattleText = false;
  ok('the battle finishes', task.done);
}
{ // a double-click on FIGHT must not use a move: FIGHT overlaps slots 3 and 5 of the 2x4 box
  const { G } = boot('?map=Route1&x=10&y=20');
  G.qol.set('autoBattle', false);
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  const task = G.spawnScript(G.startWildBattle('GYARADOS', 22));
  const sc = toMenu(G);
  G.input.injected.pointer = { x: 190, y: 148, click: true }; run(G, 2);
  ok('clicking FIGHT opens the move box', sc.menu && sc.menu.kind === 'moves');
  const pp = sc.b.mon(sc.b.p).moves[3].pp;
  G.input.injected.pointer = { x: 190, y: 148, click: true }; run(G, 4);
  ok('a second click 2 frames later does not use the overlapping move (slot 3)', sc.menu && sc.menu.kind === 'moves' && sc.b.mon(sc.b.p).moves[3].pp === pp && sc.lastMove !== 3,
    'menu=' + (sc.menu && sc.menu.kind) + ' last=' + sc.lastMove + ' pp ' + pp + '->' + sc.b.mon(sc.b.p).moves[3].pp);
  G.autoBattleText = true; settle(G, task, 30000, true); G.autoBattleText = false;
}
{ // enemy AI and link data use all 8
  const { G } = boot();
  const b = new G.Battle({ type: 'trainer', enemyParty: [new G.Mon('PIKACHU', 30, { moves: EIGHT })], trainer: { cls: 'COOLTRAINER_M', n: 1, displayName: 'X', money: 0 } });
  G.state.party = [new G.Mon('ONIX', 30)];
  const b2 = new G.Battle({ type: 'trainer', enemyParty: [new G.Mon('PIKACHU', 30, { moves: EIGHT })], trainer: { cls: 'COOLTRAINER_M', n: 1, displayName: 'X', money: 0 } });
  const seen = new Set(); for (let i = 0; i < 400; i++) { const a = b2.enemyAction(); if (a.type === 'fight') seen.add(typeof a.slot === 'number' ? b2.moveList(b2.e)[a.slot].id : a.move); }
  ok('enemy AI picks moves from slots 5-8 too', ['THUNDER_WAVE', 'AGILITY', 'SURF', 'SLAM'].some(x => seen.has(x)), [...seen].join(','));
  const SI = G.socialInternals; ok('link/trade data keeps 8 moves', SI.monIn(SI.monOut(new G.Mon('PIKACHU', 30, { moves: EIGHT })), 'X', 1).moves.length === 8);
  void b;
}

// ---------- 2 + 3. the start menu, AUTO and CATCH ----------
{
  const { G } = boot('?map=Route1&x=10&y=20');
  G.autoBattle.set(true);
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  G.bag.add('POKE_BALL', 3); G.bag.add('GREAT_BALL', 2); G.bag.add('MASTER_BALL', 1);
  const task = G.spawnScript(G.startWildBattle('PIDGEY', 10));
  const sc = toMenu(G);
  ok('AUTO on: the battle still stops at the start menu', !!sc && sc.menu.kind === 'action');
  ok('the menu is FIGHT / CATCH / BAG / PKMN / RUN', sc && sc.menu.items.join('/') === 'FIGHT/CATCH/BAG/PKMN/RUN', sc && sc.menu.items.join('/'));
  ok('CATCH is enabled in a wild battle with balls', sc && !sc.menu.off[1]);
  ok('the box says FIGHT hands over to AUTO', sc && sc.box.lines.join(' ').includes('AUTO'));
  sc.menu.sel = 1; run(G, 2);
  if (SHOTS) H.shot(G, SHOTS + '/ed_start_catch.png', 3);
  sc.menu.sel = 0; run(G, 1);
  H.tap(G, 'a', 2);
  let autoPicked = false; for (let i = 0; i < 200 && !autoPicked; i++) { if (sc.autoInfo) autoPicked = true; G.engine.step(); }
  ok('FIGHT with AUTO on: AUTO picks the move', autoPicked, sc.autoInfo && sc.autoInfo.move);
  let menuAgain = false; for (let i = 0; i < 3000 && !task.done; i++) { if (sc.menu && sc.menu.kind === 'action') menuAgain = true; G.engine.step(); }
  ok('...and keeps battling without the menu after that', !menuAgain && task.done);
  G.autoBattle.set(false);
}
{ // CATCH: best ball, always catches, even a full-HP legendary
  const { G } = boot('?map=Route1&x=10&y=20');
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  G.bag.add('POKE_BALL', 3); G.bag.add('GREAT_BALL', 2); G.bag.add('MASTER_BALL', 1);
  const old = G.receiveMon; G.receiveMon = function* () { return 'party'; };
  const task = G.spawnScript(G.startWildBattle('MEWTWO', 70));
  const sc = toMenu(G);
  sc.menu.sel = 1; run(G, 1); H.tap(G, 'a', 2);
  let caughtAt = -1; for (let i = 0; i < 3000 && caughtAt < 0; i++) { if (G.state.party.length > 1 || (G.state.dex.caught && G.state.dex.caught.MEWTWO) || (sc.b && sc.b.result === 'caught')) caughtAt = i; G.input.injected.a = i % 5 === 0; G.engine.step(); }
  G.autoBattleText = true; settle(G, task, 20000, true); G.autoBattleText = false;
  G.receiveMon = old;
  ok('CATCH catches a full-HP Lv70 MEWTWO first try', task.done && (task.value === 'caught' || caughtAt >= 0), task.value + ' at ' + caughtAt);
  ok('CATCH threw the best ball (a GREAT BALL), keeping the MASTER BALL', G.bag.count('GREAT_BALL') === 1 && G.bag.count('MASTER_BALL') === 1 && G.bag.count('POKE_BALL') === 3);
  // every throw catches
  let caught = 0;
  for (let k = 0; k < 40; k++) {
    const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon(['MEWTWO', 'ZAPDOS', 'CHANSEY', 'ONIX'][k % 4], 60)] });
    b.ui = { *msg() {}, *anim() {}, *ballThrow() {}, *dexEntry() {}, *syncHp() {} };
    const o2 = G.receiveMon; G.receiveMon = function* () { return 'party'; };
    if (drain(b.throwBall('POKE_BALL')) === 'caught') caught++;
    G.receiveMon = o2;
  }
  ok('every POKé BALL throw at a wild POKéMON catches (40/40)', caught === 40, caught);
}
{ // CATCH grays out: trainer battles, no balls, uncatchable, link
  const { G } = boot('?map=Route1&x=10&y=20');
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  G.bag.add('POKE_BALL', 5);
  const sc0 = new G.BattleScene({});
  ok('CATCH off in a trainer battle', !sc0.canCatch(new G.Battle({ type: 'trainer', enemyParty: [new G.Mon('RATTATA', 5)], trainer: { cls: 'YOUNGSTER', n: 1, displayName: 'Y', money: 0 } })));
  ok('CATCH off in a link (human) battle', !sc0.canCatch(new G.Battle({ type: 'trainer', pvp: true, enemyParty: [new G.Mon('RATTATA', 5)], trainer: { cls: 'COOLTRAINER_M', displayName: 'P2', money: 0 } })));
  ok('CATCH off on an uncatchable POKéMON (the GHOST)', !sc0.canCatch(new G.Battle({ type: 'wild', noCatch: true, enemyParty: [new G.Mon('MAROWAK', 30)] })));
  ok('CATCH on in a wild battle with balls', sc0.canCatch(new G.Battle({ type: 'wild', enemyParty: [new G.Mon('RATTATA', 5)] })));
  const task = G.spawnScript(G.startTrainerBattle('YOUNGSTER', 1));
  const sc = toMenu(G);
  ok('trainer battle: CATCH is grayed out', sc && sc.menu.off[1] === true);
  sc.menu.sel = 0; run(G, 1); H.tap(G, 'right', 2);
  ok('the cursor skips over the grayed CATCH', sc.menu.sel === 2, sc.menu.sel);
  if (SHOTS) H.shot(G, SHOTS + '/ed_start_catch_gray.png', 3);
  sc.menu.sel = 1; run(G, 1); H.tap(G, 'a', 3);
  ok('A on a grayed CATCH does nothing', sc.menu && sc.menu.kind === 'action' && G.bag.count('POKE_BALL') === 5);
  G.autoBattleText = true; settle(G, task, 40000, true); G.autoBattleText = false;
  for (const x of G.state.bag.slice()) if (/BALL$/.test(x.id)) G.bag.remove(x.id, x.n);
  const t2 = G.spawnScript(G.startWildBattle('RATTATA', 3));
  const s2 = toMenu(G);
  ok('wild battle with no balls: CATCH is grayed out', s2 && s2.menu.off[1] === true);
  if (SHOTS) H.shot(G, SHOTS + '/ed_start_catch_gray_noballs.png', 3);
  G.autoBattleText = true; settle(G, t2, 30000, true); G.autoBattleText = false;
}
{ // AUTO is simple now: no catch stop, the pill toggles
  const { G } = boot();
  ok('AUTO has no catch mode', G.autoBattle.catching() === false && G.autoBattle.catch === undefined);
  G.autoBattle.set(false); G.autoBattle.cycle(null); const a = G.autoBattle.on; G.autoBattle.cycle(null);
  ok('the AUTO pill toggles OFF <-> ON', a === true && G.autoBattle.on === false);
}

// ---------- 4. POKéMON CENTER door heal ----------
{
  const { G } = boot('?map=ViridianCity&x=23&y=26');
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT }), new G.Mon('PIDGEY', 12)];
  const [a, b] = G.state.party; a.hp = 3; a.status = 'PSN'; a.moves[6].pp = 0; b.hp = 0;
  G.state.lastHealTown = null;
  const heals0 = G.qol.centerHeals || 0, said = []; const osay = G.say; G.say = function* (t) { said.push(t); yield* osay.apply(this, arguments); };
  G.ow.load('ViridianPokecenter', 3, 7, 'up'); run(G, 120);
  ok('...with a short message', said.some(t => /healed/.test(t)), said.join(' | '));
  G.say = osay;
  ok('walking into a POKéMON CENTER heals the party', a.hp === a.maxhp && !a.status && b.hp === b.maxhp && a.moves[6].pp === a.moves[6].max);
  ok('...and a blackout now returns to that town', G.state.lastHealTown && G.state.lastHealTown.map === 'ViridianCity', JSON.stringify(G.state.lastHealTown));
  run(G, 200); H.tap(G, 'a', 10); H.tap(G, 'a', 10);
  a.hp = 1; G.ow.load('ViridianPokecenter', 3, 7, 'up'); run(G, 10);
  ok('moving inside the CENTER does not re-heal (only the door does)', a.hp === 1);
}

// ---------- 5. LEVEL SCALING: DEFAULT (original levels) / NORMAL / HARD ----------
{
  const { G, ctx } = boot();
  const o = G.qol.OPTS.find(x => x.key === 'levelScale');
  ok('SETTINGS has LEVEL SCALING DEFAULT / NORMAL / HARD', o && o.labels.join('/') === 'DEFAULT/NORMAL/HARD');
  ok('DEFAULT is the default', G.qol.get('levelScale') === 'off');
  G.state.party = [new G.Mon('PIKACHU', 40), new G.Mon('PIDGEY', 20), new G.Mon('RATTATA', 30)]; // average 30, top 40
  for (const cls of ['BROCK', 'MISTY', 'YOUNGSTER', 'RIVAL1']) {
    const want = (G.DATA.parties[cls] || [])[0] || [], got = G.makeTrainerParty(cls, 1);
    ok('DEFAULT: ' + cls + ' has the original levels and species', got.map(m => m.level + m.species).join() === want.map(([l, sp]) => l + sp).join(), got.map(m => m.species + ' ' + m.level).join(', '));
  }
  const lv = mode => { G.qol.set('levelScale', mode); const out = []; for (let i = 0; i < 60; i++) out.push(G.qol.scaleWild('PIDGEY', 3)[1]); return out; };
  const off = lv('off'), mild = lv('mild'), full = lv('full');
  ok('DEFAULT: wild levels unchanged', off.every(x => x === 3));
  ok('NORMAL: wild levels 1-3 under the team average (27-29)', mild.every(x => x >= 27 && x <= 29), Math.min(...mild) + '-' + Math.max(...mild));
  ok('HARD: wild levels 0-2 under the top level (38-40)', full.every(x => x >= 38 && x <= 40), Math.min(...full) + '-' + Math.max(...full));
  G.qol.set('levelScale', 'mild');
  ok('never below the normal level', G.qol.scaleWild('MEWTWO', 70)[1] === 70);
  ok('a scaled-up POKéMON shows up evolved (PIDGEY at 27+ -> PIDGEOTTO)', G.qol.scaleWild('PIDGEY', 3)[0] === 'PIDGEOTTO');
  const raw = G.makeTrainerParty('BROCK', 1, true), sc = G.makeTrainerParty('BROCK', 1);
  ok('NORMAL: trainer teams move up together, ace at the team average', Math.max(...sc.map(m => m.level)) === 30 && sc.length === raw.length, raw.map(m => m.level).join('/') + ' -> ' + sc.map(m => m.species + ' ' + m.level).join('/'));
  ok('...keeping their spread and signature moves (ONIX keeps BIDE)', sc[1].level - sc[0].level === raw[1].level - raw[0].level && sc[sc.length - 1].moves.some(x => x.id === 'BIDE'));
  G.qol.set('levelScale', 'full');
  ok('HARD: the ace is your top level + 1', Math.max(...G.makeTrainerParty('BROCK', 1).map(m => m.level)) === 41);
  G.qol.set('levelScale', 'mild');
  ok('a tougher team than you stays as it is', G.makeTrainerParty('LANCE', 1).map(m => m.level).join() === G.makeTrainerParty('LANCE', 1, true).map(m => m.level).join());
  const task = G.spawnScript(G.startWildBattle('RATTATA', 3)); const s1 = toMenu(G);
  ok('NORMAL: a live wild battle uses the scaled level', s1 && s1.b.mon(s1.b.e).level >= 27, s1 && s1.b.mon(s1.b.e).species + ' Lv' + s1.b.mon(s1.b.e).level);
  G.autoBattleText = true; settle(G, task, 30000, true); G.autoBattleText = false;
  const t2 = G.spawnScript(G.startWildBattle('RATTATA', 3, { noScale: true })); const s2 = toMenu(G);
  ok('noScale / link (pvp) battles are never scaled', s2 && s2.b.mon(s2.b.e).level === 3);
  G.autoBattleText = true; settle(G, t2, 30000, true); G.autoBattleText = false;
  G.qol.set('levelScale', 'off');
  const t3 = G.spawnScript(G.startWildBattle('RATTATA', 3)); const s3 = toMenu(G);
  ok('DEFAULT: a live wild battle keeps its original level and species', s3 && s3.b.mon(s3.b.e).level === 3 && s3.b.mon(s3.b.e).species === 'RATTATA');
  G.autoBattleText = true; settle(G, t3, 30000, true); G.autoBattleText = false;
  // old saves: the ed1 key maps OFF -> DEFAULT, MILD -> NORMAL, FULL -> HARD; a save without it (be281f7) gets DEFAULT
  const load = (optVal, prefVal) => {
    const st = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save') || 'null') || (G.saveGame(), JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save')));
    if (optVal === undefined) delete st.options.levelScale; else st.options.levelScale = optVal;
    ctx.localStorage.setItem('pkmn_pixel_red_save', JSON.stringify(st));
    if (prefVal === undefined) ctx.localStorage.removeItem('claudered_qol_prefs'); else ctx.localStorage.setItem('claudered_qol_prefs', JSON.stringify({ levelScale: prefVal }));
    const ld = G.loadSave(); if (!ld) return 'nosave'; G.startGame(ld); run(G, 3); return G.state.options.levelScale;
  };
  G.saveGame();
  ok('an old save with OFF loads as DEFAULT', load('off') === 'off');
  ok('an old save with MILD loads as NORMAL', load('mild') === 'mild');
  ok('an old save with FULL loads as HARD', load('full') === 'full');
  ok('a save without the key (be281f7) loads as DEFAULT', load(undefined) === 'off');
  ok('a junk value falls back to DEFAULT', load('banana') === 'off');
  ok('label-style values map too (HARD -> HARD)', load('HARD') === 'full');
  ctx.localStorage.removeItem('claudered_qol_prefs');
  G.qol.set('levelScale', 'off');
  // the SETTINGS screen, LEVEL SCALING highlighted
  const sm = G.spawnScript(G.optionsMenu()); run(G, 3); const S = top(G);
  const idx = S.rows.findIndex(x => x.key === 'levelScale'); S.sel = idx; S.follow(); run(G, 2);
  if (SHOTS) H.shot(G, SHOTS + '/ed_settings.png', 2);
  H.tap(G, 'a', 4); ok('A cycles DEFAULT -> NORMAL', G.qol.get('levelScale') === 'mild');
  H.tap(G, 'a', 4); ok('...-> HARD', G.qol.get('levelScale') === 'full');
  H.tap(G, 'a', 4); ok('...-> DEFAULT', G.qol.get('levelScale') === 'off');
  H.tap(G, 'b', 4); run(G, 4);
}

// ---------- touch screens: bigger targets (Code Stress CR-2 / CR-3) ----------
{
  const { G } = boot('?map=Route1&x=10&y=20');
  const R = G.MOVE_GRID;
  const desk = [0, 1, 2, 3, 4, 5, 6, 7].map(i => R.rect(i));
  ok('desktop keeps the approved compact 2x4 box', R.fy === 126 && R.fh === 52 && R.dy === 11 && !R.touch && desk.every(r => r[3] === 11));
  G.touchUI = true;
  const rs = [0, 1, 2, 3, 4, 5, 6, 7].map(i => R.rect(i));
  ok('touch: the same 2x4 grid and font, 12 px rows', R.touch && R.dy === 12 && rs.every(r => r[3] >= 12 && r[2] >= 100), rs.map(r => r[2] + 'x' + r[3]).join(' '));
  ok('touch: the box keeps the desktop footprint (player POKéMON and HP box stay uncovered)', R.fx === 3 && R.fy === 126 && R.fw === 214 && R.fh === 52);
  ok('touch: top-row cells reach up past the box, bottom-row cells to the screen edge', rs[0][3] >= 40 && rs[1][3] >= 40 && rs[6][1] + rs[6][3] === 180 && rs[7][3] >= 16, rs[0][3] + '/' + rs[6][3]);
  const tl = Math.max(...['THUNDERPUNCH', 'SELFDESTRUCT', 'FLAMETHROWER'].map(m => G.font.measureMid(G.moveName(m))));
  ok('touch: the longest move names fit their cells', ['THUNDERPUNCH', 'SELFDESTRUCT', 'FLAMETHROWER'].every(m => G.font.measureMid(G.moveName(m)) + 10 <= R.dx), tl);
  const overlap = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
  ok('touch: move hit boxes never overlap each other', rs.every((a, i) => rs.every((b, j) => i === j || !overlap(a, b))));
  ok('touch: the box stays on screen', R.fy + R.fh <= 180 && R.fx + R.fw <= 220);
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: EIGHT })];
  G.bag.add('POKE_BALL', 3);
  const task = G.spawnScript(G.startWildBattle('GYARADOS', 22));
  const sc = toMenu(G);
  const ar = sc.menu.rects();
  ok('touch: start-menu hit boxes are at least 29 px tall and 46 wide', ar.every(r => r[3] >= 29 && r[2] >= 46), ar.map(r => r[2] + 'x' + r[3]).join(' '));
  ok('touch: start-menu hit boxes never overlap', ar.every((a, i) => ar.every((b, j) => i === j || !overlap(a, b))));
  if (SHOTS) H.shot(G, SHOTS + '/ed_touch_start.png', 3);
  // tap CATCH's top edge (above the box) and BAG near the screen edge: both register
  G.input.injected.pointer = { x: ar[1][0] + 5, y: ar[1][1] + 2 }; run(G, 2);
  ok('touch: a tap high above CATCH still picks CATCH', sc.menu.sel === 1, sc.menu.sel);
  G.input.injected.pointer = { x: 318, y: 120 }; run(G, 2);
  ok('touch: a tap at the far right picks BAG', sc.menu.sel === 2, sc.menu.sel);
  G.input.injected.pointer = null; sc.menu.sel = 0; run(G, 1);
  // FIGHT by tap, then a quick second tap on the same spot must not use a move (the double-tap fix)
  const f = ar[0]; const fx = f[0] + f[2] / 2, fy = f[1] + f[3] / 2;
  G.input.injected.pointer = { x: fx, y: fy, click: true }; run(G, 2);
  ok('touch: tapping FIGHT opens the big move box', sc.menu && sc.menu.kind === 'moves');
  const before = sc.b.mon(sc.b.p).moves.map(x => x.pp).join();
  G.input.injected.pointer = { x: fx, y: fy, click: true }; run(G, 4);
  ok('touch: a quick second tap on FIGHT does not use a move', sc.menu && sc.menu.kind === 'moves' && sc.b.mon(sc.b.p).moves.map(x => x.pp).join() === before);
  G.input.injected.pointer = null; run(G, 20);
  sc.menu.sel = 0; run(G, 2);
  if (SHOTS) H.shot(G, SHOTS + '/ed_touch_moves.png', 3);
  for (const k of [6, 3, 5]) { const r = rs[k]; G.input.injected.pointer = { x: r[0] + r[2] / 2, y: r[1] + r[3] - 2 }; run(G, 2); ok('touch: tapping near the bottom edge of cell ' + (k + 1) + ' picks it', sc.menu.sel === k, sc.menu.sel); }
  G.input.injected.pointer = null;
  G.input.injected.pointer = { x: rs[7][0] + 20, y: rs[7][1] + 10, click: true }; run(G, 3); G.input.injected.pointer = null;
  let used = false; for (let i = 0; i < 400 && !used; i++) { if (sc.b.mon(sc.b.p).moves[7].pp < sc.b.mon(sc.b.p).moves[7].max) used = true; G.input.injected.a = i % 6 === 0; G.engine.step(); }
  ok('touch: tapping SLAM uses SLAM', used);
  G.autoBattleText = true; settle(G, task, 30000, true); G.autoBattleText = false;
  G.touchUI = false;
}

// ---------- 6. EXP. SHARE always on ----------
{
  const { G } = boot();
  const o = G.qol.OPTS.find(x => x.key === 'expShare');
  ok('EXP. SHARE row reads ALWAYS ON and is locked', o && o.locked && o.labels.join() === 'ALWAYS ON' && /Always on/.test(o.desc));
  G.qol.set('expShare', false); ok('it cannot be turned off', G.qol.get('expShare') === true);
  G.state.party = [new G.Mon('PIDGEY', 10), new G.Mon('RATTATA', 10), new G.Mon('ODDISH', 10), new G.Mon('SPEAROW', 10)];
  const p = G.state.party, before = p.map(m => m.exp);
  const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('GEODUDE', 12)] });
  b.ui = { *msg() {}, *expBar() {}, *refresh() {}, *levelStats() {} }; b.participants.add(p[0]);
  drain(b.giveExp());
  const g = p.map((m, i) => m.exp - before[i]);
  ok('every party member gets a FULL share (same as the battler)', g[0] > 0 && g.every(x => x === g[0]), g.join('/'));
  // fainted members get nothing; the rest still get the full share
  const q = [new G.Mon('PIDGEY', 10), new G.Mon('RATTATA', 10), new G.Mon('ODDISH', 10)]; q[1].hp = 0; G.state.party = q;
  const qb = q.map(m => m.exp), b2 = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('GEODUDE', 12)] });
  b2.ui = b.ui; b2.participants.add(q[0]); drain(b2.giveExp());
  const g2 = q.map((m, i) => m.exp - qb[i]);
  ok('a fainted member gets none, the others full', g2[1] === 0 && g2[0] > 0 && g2[2] === g2[0], g2.join('/'));
}

console.error = oe;
const real = errs.filter(e => !/released a stuck/.test(e));
ok('no errors logged', real.length === 0, real.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED of ' + n : 'all ' + n + ' passed');
process.exit(fails ? 1 : 0);
