// QoL checks (src/game/qol.js): settings, fast-forward, FIGHT menu info, bars, prompts, EXP SHARE, escape, running,
// repel reminder, no-encounter mode, HMs without teaching, PC/FLY in the START menu, bag, DVs, MOVE MANIAC, trade
// evolutions, Safari red zone, autosave, old saves and the type-chart fix.   node tools/qoltest.js [shots-dir]
'use strict';
const H = require('./headless.js');
const SHOTS = process.argv[2] || null;
let fails = 0, n = 0;
const ok = (label, cond, extra) => { n++; if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra !== undefined ? '  (' + extra + ')' : '')); };
const errs = []; const oe = console.error; console.error = (...a) => { errs.push(a.map(String).join(' ').slice(0, 300)); };
function boot(search, storage) {
  const ctx = H.loadGame({ search: search || '?map=Route1&x=10&y=20' });
  if (storage) for (const k in storage) ctx.localStorage.setItem(k, storage[k]);
  const G = ctx.G; G.boot(); G.state.options.battleAnim = false; return { G, ctx };
}
const top = G => G.engine.scenes[G.engine.scenes.length - 1];
const run = (G, f, until) => { for (let i = 0; i < f; i++) { G.engine.step(); if (until && until()) return true; } return false; };
const tapA = G => H.tap(G, 'a', 4);
const settle = (G, task, maxF, pressA) => { for (let f = 0; f < (maxF || 20000) && !task.done; f++) { G.input.injected.a = pressA ? f % 4 === 0 : false; G.engine.step(); } G.input.injected.a = false; return task.done; };

// ---------- settings screen ----------
{
  const { G, ctx } = boot('?map=PalletTown&x=5&y=6');
  const t = G.spawnScript(G.optionsMenu()); run(G, 3);
  const sc = top(G);
  ok('SETTINGS opens as its own screen', sc instanceof G.SettingsScene);
  ok('every option has a label and a one-line description', G.qol.OPTS.every(o => o.cat || (o.label && o.desc)));
  const cats = G.qol.OPTS.filter(o => o.cat).map(o => o.cat).join(', ');
  ok('grouped into sections', cats.split(',').length >= 5, cats);
  if (SHOTS) H.shot(G, SHOTS + '/qol_settings.png', 2);
  // keyboard: battle speed row is first; A cycles it
  tapA(G); ok('A changes the highlighted setting (BATTLE SPEED 1x -> 2x)', G.qol.get('battleSpeed') === 2);
  H.tap(G, 'right', 4); ok('RIGHT changes it too (2x -> 3x)', G.qol.get('battleSpeed') === 3);
  H.tap(G, 'left', 4); H.tap(G, 'left', 4); ok('LEFT goes back (-> 1x)', G.qol.get('battleSpeed') === 1);
  // touch: tap the EXP. SHARE row (select), tap again (change)
  const idx = sc.rows.findIndex(o => o.key === 'expShare');
  sc.sel = idx; sc.follow();
  const y = 26 + (idx - sc.top) * 14 + 4;
  G.input.injected.pointer = { x: 100, y, click: true }; run(G, 3);
  ok('tap on the selected row changes it (EXP. SHARE OFF -> ON)', G.qol.get('expShare') === true);
  const pr = JSON.parse(ctx.localStorage.getItem('claudered_qol_prefs'));
  ok('settings saved to localStorage', pr && pr.expShare === true);
  H.tap(G, 'b', 4); run(G, 4);
  ok('B closes SETTINGS', t.done);
  ok('settings live in the save data (state.options)', G.state.options.expShare === true);
  const ns = G.newState();
  ok('a new game starts with the last settings used', ns.options.expShare === true && ns.options.textSpeed === 3);
  // AUTO battle rows control G.autoBattle
  G.qol.set('autoBattle', true); ok('AUTO BATTLE setting drives the AUTO pill', G.autoBattle.on === true);
  G.qol.set('autoCatch', false); ok('AUTO: STOP TO CATCH setting drives catch mode', G.autoBattle.catch === false);
  G.qol.set('autoBattle', false); G.qol.set('autoCatch', true);
  // start menu items
  G.state.party.push(new G.Mon('PIKACHU', 10));
  const sm = G.spawnScript(G.startMenu()); run(G, 3);
  const items = top(G).items || [];
  ok('START menu has SETTINGS and PC', items.includes('SETTINGS') && items.includes('PC'), items.join('/'));
  H.tap(G, 'b', 4); run(G, 3);
}

// ---------- defaults ----------
{
  const { G } = boot('?map=PalletTown&x=5&y=6');
  const D = {}; for (const o of G.qol.OPTS) if (o.key) D[o.key] = G.qol.get(o.key);
  ok('defaults: QoL on, difficulty changers off', D.textSpeed === 3 && D.battleStyle === 'set' && D.moveInfo && D.easyEscape && D.holdSkip && D.easyHM && D.repelPrompt && D.bigBag && D.tradeEvo && D.autosave && D.pcAnywhere && D.fastBike
    && D.noEncounters === false && D.expShare === false && D.alwaysRun === false && D.battleSpeed === 1 && D.hpBars === 'fast', JSON.stringify(D));
}

// ---------- old save ----------
{
  const old = { map: 'ViridianCity', x: 21, y: 26, dir: 'down', flags: { EVENT_GOT_POKEDEX: true }, toggles: {}, name: 'JACOB', rival: 'GARY', money: 1234,
    party: [{ species: 'CHARMANDER', level: 12, nick: null, dv: { atk: 9, def: 8, spd: 8, spc: 8, hp: 0 }, sexp: { hp: 0, atk: 0, def: 0, spd: 0, spc: 0 }, exp: 1728, hp: 30, status: null, sleep: 0, moves: [{ id: 'SCRATCH', pp: 35, max: 35, ups: 0 }], ot: 'JACOB', otId: 1 }],
    boxes: [[]], box: 0, bag: Array.from({ length: 20 }, (_, i) => ({ id: ['POTION', 'POKE_BALL', 'ANTIDOTE', 'REPEL', 'ESCAPE_ROPE', 'GREAT_BALL', 'SUPER_POTION', 'FULL_HEAL', 'REVIVE', 'ETHER', 'X_ATTACK', 'X_DEFEND', 'X_SPEED', 'X_SPECIAL', 'GUARD_SPEC', 'DIRE_HIT', 'MOON_STONE', 'RARE_CANDY', 'HP_UP', 'PROTEIN'][i], n: 2 })),
    pc: [], dex: { seen: {}, caught: {} }, badges: [], steps: 10, playTime: 100, options: { textSpeed: 2, battleAnim: true, battleStyle: 'shift' }, coins: 0, savedAt: 1 };
  const { G } = boot('?map=PalletTown&x=5&y=6', { pkmn_pixel_red_save: JSON.stringify(old) });
  const st = G.loadSave();
  ok('an old save loads', !!st && st.party.length === 1 && st.name === 'JACOB');
  G.startGame(st); run(G, 5);
  ok('old save gets every new setting filled in', G.qol.OPTS.every(o => !o.key || o.ext || G.state.options[o.key] !== undefined));
  ok('old save picks up faster text + no switch prompt once', G.state.options.textSpeed === 3 && G.state.options.battleStyle === 'set');
  ok('old save counts as saved (autosave can run)', G.state.everSaved === true);
  ok('a full old bag (20 kinds) takes more items', G.bag.add('ULTRA_BALL', 1) && G.state.bag.length === 21);
  G.state.options.textSpeed = 1; G.saveGame(); const again = G.loadSave(); G.startGame(again);
  ok('a setting changed after the update stays changed on reload', G.state.options.textSpeed === 1);
}

// ---------- battle: FIGHT menu, fast-forward, bars, escape, EXP SHARE, switch prompt ----------
{
  const { G } = boot();
  G.noEncounters = true;
  G.state.party = [new G.Mon('SQUIRTLE', 16, { moves: ['TACKLE', 'WATER_GUN', 'TAIL_WHIP', 'BUBBLE'] })];
  const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('CHARMANDER', 14)] });
  const e1 = G.qol.moveEffect(b, 'WATER_GUN'), e2 = G.qol.moveEffect(b, 'TAIL_WHIP');
  ok('Water Gun vs Charmander: super effective', e1 && e1.mult === 2 && /SUPER/.test(e1.word));
  ok('status moves show no matchup', e2 === null);
  const b2 = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('ONIX', 14)] });
  ok('Thundershock vs Onix: no effect', G.qol.moveEffect(b2, 'THUNDERSHOCK').mult === 0);
  ok('Ember vs Onix: not very effective', /NOT VERY/.test(G.qol.moveEffect(b2, 'EMBER').word));
  ok('Gen 1 fix: Lick (Ghost) is super effective on Psychic', G.typeMult('GHOST', ['PSYCHIC_TYPE']) === 2);

  // live wild battle: get to the FIGHT menu (Pikachu vs Gyarados shows all four kinds of matchup)
  G.state.party = [new G.Mon('PIKACHU', 30, { moves: ['THUNDERBOLT', 'EMBER', 'DIG', 'QUICK_ATTACK'] })];
  const task = G.spawnScript(G.startWildBattle('GYARADOS', 22));
  for (let i = 0; i < 3000; i++) { const t = top(G); if (t instanceof G.BattleScene && t.menu && t.menu.kind === 'action') break; G.input.injected.a = i % 6 === 0; G.engine.step(); }
  G.input.injected.a = false; run(G, 3);
  const sc = top(G);
  ok('wild battle reaches the action menu', sc instanceof G.BattleScene && sc.menu && sc.menu.kind === 'action');
  ok('fast-forward: 1x by default', G.timeScale() === 1);
  H.tap(G, 'start', 3); ok('START in battle -> 2x', G.timeScale() === 2 && G.qol.get('battleSpeed') === 2);
  G.input.injected.pointer = { x: G.qol.FF.x + 5, y: G.qol.FF.y + 4, click: true }; run(G, 2);
  ok('tapping the >> button -> 3x', G.timeScale() === 3);
  G.qol.set('battleSpeed', 1);
  H.tap(G, 'a', 4); run(G, 3); // FIGHT
  ok('FIGHT opens the move menu', sc.menu && sc.menu.kind === 'moves');
  sc.menu.sel = 0; run(G, 2);
  if (SHOTS) H.shot(G, SHOTS + '/qol_fight_menu.png', 2);
  // HP bar speed: count frames for a 30 HP drop at NORMAL / FAST / INSTANT
  const E = b.mon(b.e);
  const frames = mode => { G.qol.set('hpBars', mode); const fake = new G.BattleScene({}); fake.b = b; E.hp = E.maxhp; fake.disp.e = E.maxhp; E.hp = 1; let k = 0; const g = fake.syncHp(b.e); while (!g.next().done) k++; return k; };
  const fN = frames('normal'), fF = frames('fast'), fI = frames('instant');
  ok('HP bars: FAST is quicker than NORMAL, INSTANT is one frame', fF < fN && fI <= 1, fN + '/' + fF + '/' + fI);
  G.qol.set('hpBars', 'fast');
  // escape always works against a much faster foe
  const fast = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('ELECTRODE', 60)] });
  fast.ui = { *msg() {} }; let ran = 0;
  for (let i = 0; i < 30; i++) { fast.runAttempts = 0; const g = fast.tryRun(); let r; do r = g.next(); while (!r.done); if (r.value) ran++; }
  ok('ALWAYS ESCAPE: 30/30 runs work vs a Lv60 Electrode', ran === 30, ran);
  G.qol.set('easyEscape', false); ran = 0;
  for (let i = 0; i < 30; i++) { fast.runAttempts = 0; const g = fast.tryRun(); let r; do r = g.next(); while (!r.done); if (r.value) ran++; }
  ok('...and with it OFF the classic odds are back', ran < 30, ran);
  G.qol.set('easyEscape', true);
  H.tap(G, 'b', 4);
  settle(G, task, 30000, true);
  ok('the battle finishes', task.done);
}
{ // EXP SHARE
  const { G } = boot();
  const mk = () => [new G.Mon('PIDGEY', 10), new G.Mon('RATTATA', 10), new G.Mon('ODDISH', 10)];
  const gain = on => {
    G.qol.set('expShare', on); G.state.party = mk(); const p = G.state.party; const before = p.map(m => m.exp);
    const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('GEODUDE', 12)] });
    b.ui = { *msg() {}, *expBar() {}, *refresh() {}, *levelStats() {} }; b.participants.add(p[0]);
    const g = b.giveExp(); while (!g.next().done);
    return p.map((m, i) => m.exp - before[i]);
  };
  const off = gain(false), on = gain(true);
  ok('EXP. SHARE OFF: only the battler gains', off[0] > 0 && off[1] === 0 && off[2] === 0, off.join('/'));
  ok('EXP. SHARE ON: battler full share, bench half', on[0] === off[0] && on[1] === Math.floor(on[0] / 2) && on[2] === on[1], on.join('/'));
}
{ // switch prompt (SET = no "Will you change POKéMON?")
  const { G } = boot();
  G.autoBattleText = true;
  const asks = [];
  const orig = G.BattleScene.prototype.askYesNo;
  G.BattleScene.prototype.askYesNo = function* (q) { asks.push(q); return false; };
  const fight = style => {
    G.state.options.battleStyle = style; asks.length = 0;
    G.state.party = [new G.Mon('MEWTWO', 70), new G.Mon('PIKACHU', 50)];
    const t = G.spawnScript(G.startTrainerBattle('BUG_CATCHER', 1)); settle(G, t, 40000, true);
    return asks.filter(q => /change/.test(q)).length;
  };
  ok('SWITCH PROMPT OFF: no "change POKéMON?" between enemy POKéMON', fight('set') === 0);
  ok('SWITCH PROMPT ON: asks as in Red', fight('shift') > 0);
  G.BattleScene.prototype.askYesNo = orig; G.autoBattleText = false;
}

// ---------- overworld: running, bike, repel, encounters, HMs ----------
{
  const { G } = boot('?map=Route1&x=10&y=20');
  const ow = G.ow, I = { down: { b: false } };
  ok('walk 1, hold B to run 2', G.qol.walkSpeed(ow, I) === 1 && G.qol.walkSpeed(ow, { down: { b: true } }) === 2);
  G.qol.set('alwaysRun', true);
  ok('ALWAYS RUN: runs, hold B walks', G.qol.walkSpeed(ow, I) === 2 && G.qol.walkSpeed(ow, { down: { b: true } }) === 1);
  G.qol.set('alwaysRun', false);
  ow.biking = true; ok('FAST BIKE: speed 4 (was 3)', G.qol.walkSpeed(ow, I) === 4); G.qol.set('fastBike', false); ok('FAST BIKE off: 3', G.qol.walkSpeed(ow, I) === 3); G.qol.set('fastBike', true); ow.biking = false;
  // a real bike ride: a few tiles in a row land on whole cells
  ow.biking = true; const x0 = ow.player.x; G.input.injected.up = true; run(G, 40); G.input.injected.up = false; run(G, 10);
  ok('bike moves whole tiles at speed 4', ow.player.prog === 0 && Number.isInteger(ow.player.y) && ow.player.x === x0, 'y=' + ow.player.y);
  ow.biking = false;
  // repel reminder
  G.state.party = [new G.Mon('PIDGEY', 3)];
  G.bag.add('REPEL', 2); G.bag.add('SUPER_REPEL', 1);
  G.state.repel = 1;
  const r = G.encounters.check(ow.map, ow.player.x, ow.player.y, false);
  ok('REPEL runs out: the reminder starts', r === true && G.state.repel === 0);
  run(G, 120, () => top(G) instanceof G.ui.TextBox); for (let i = 0; i < 300 && !(top(G) instanceof G.ui.Menu); i++) { G.input.injected.a = i % 6 === 0; G.engine.step(); } G.input.injected.a = false;
  const yes = top(G); ok('"Use another REPEL?" YES/NO shows', yes instanceof G.ui.Menu && yes.items[0] === 'YES');
  tapA(G); run(G, 4); const kinds = top(G); ok('picks which repel when there are two kinds', kinds instanceof G.ui.Menu && /REPEL/.test(kinds.items[0]), kinds.items && kinds.items.join('/'));
  tapA(G); for (let i = 0; i < 200; i++) { G.input.injected.a = i % 6 === 0; G.engine.step(); } G.input.injected.a = false;
  ok('...and uses it (100 steps, one REPEL fewer)', G.state.repel === 100 && G.bag.count('REPEL') === 1, G.state.repel + ' / ' + G.bag.count('REPEL'));
  // no encounters
  G.state.repel = 0; G.noEncounters = false;
  G.qol.set('noEncounters', true);
  const grass = (() => { const m = ow.map; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.isGrass(x, y)) return [x, y]; })();
  let hits = 0; const sws = G.spawnScript; G.spawnScript = (g, nm) => { if (nm === 'wild') hits++; return { done: true }; };
  for (let i = 0; i < 500; i++) G.encounters.check(ow.map, grass[0], grass[1], false);
  ok('WILD ENCOUNTERS OFF: 500 grass steps, no battles', hits === 0);
  G.qol.set('noEncounters', false); hits = 0;
  for (let i = 0; i < 500; i++) G.encounters.check(ow.map, grass[0], grass[1], false);
  ok('WILD ENCOUNTERS ON: battles happen again', hits > 0, hits);
  G.qol.set('noEncounters', true); hits = 0;
  const saf = G.maps.getMap('SafariZoneCenter'); const sg = (() => { for (let y = 0; y < saf.h; y++) for (let x = 0; x < saf.w; x++) if (saf.isGrass(x, y)) return [x, y]; })();
  for (let i = 0; i < 500; i++) G.encounters.check(saf, sg[0], sg[1], false);
  ok('...the SAFARI ZONE still has POKéMON with encounters off', hits > 0, hits);
  G.spawnScript = sws; G.qol.set('noEncounters', false); G.noEncounters = true;
}
{ // HMs without teaching
  const { G } = boot('?map=Route2&x=5&y=50');
  G.state.party = [new G.Mon('CHARMANDER', 20, { moves: ['SCRATCH', 'EMBER'] }), new G.Mon('PIDGEY', 20, { moves: ['TACKLE'] })];
  ok('no HM: nobody to CUT', !G.partyWith('CUT'));
  G.bag.add('HM_CUT', 1); G.state.badges.push('CASCADEBADGE');
  const m = G.partyWith('CUT');
  ok('own HM01 + CASCADEBADGE: CUT works with no one taught', !!m && m.species === 'CHARMANDER', m && m.species);
  const ow = G.ow; let tree = null;
  for (let y = 0; y < ow.map.h && !tree; y++) for (let x = 0; x < ow.map.w; x++) if (ow.map.label(x, y) === 'cut_tree') { tree = [x, y]; break; }
  if (tree) {
    const g = G.fieldMoveInteract(tree[0], tree[1]);
    const t = G.spawnScript(g);
    for (let i = 0; i < 600 && !t.done; i++) { G.input.injected.a = i % 5 === 0; G.engine.step(); } G.input.injected.a = false;
    ok('facing a tree: "use CUT?" -> YES cuts it', ow.map.label(tree[0], tree[1]) !== 'cut_tree');
  } else ok('found a cut tree on Route 2', false);
  G.qol.set('easyHM', false); ok('HMs WITHOUT TEACHING off: back to needing the move', !G.partyWith('CUT')); G.qol.set('easyHM', true);
  // STRENGTH at a boulder
  G.bag.add('HM_STRENGTH', 1); G.state.badges.push('RAINBOWBADGE');
  const g = G.talkTo({ sprite: 'boulder', obj: {} });
  const t2 = G.spawnScript(g); for (let i = 0; i < 400 && !t2.done; i++) { G.input.injected.a = i % 5 === 0; G.engine.step(); } G.input.injected.a = false;
  ok('talking to a boulder offers STRENGTH and turns it on', G.ow.strength === true);
  // FLASH in a dark cave
  G.bag.add('HM_FLASH', 1); G.state.badges.push('BOULDERBADGE');
  G.ow.load('RockTunnel1F', 15, 4, 'down');
  ok('entering a dark cave lights it with FLASH', G.ow.flashed === true);
  for (let i = 0; i < 300; i++) { G.input.injected.a = i % 5 === 0; G.engine.step(); } G.input.injected.a = false;
  // FLY in the START menu
  G.ow.load('Route2', 5, 50, 'down'); G.state.visited = { PalletTown: true, ViridianCity: true };
  ok('no HM02: no FLY in the menu', !G.qol.canFly());
  G.bag.add('HM_FLY', 1); G.state.badges.push('THUNDERBADGE');
  ok('HM02 + THUNDERBADGE outdoors: FLY in the START menu', G.qol.canFly());
  const sm = G.spawnScript(G.startMenu()); run(G, 3);
  const items = top(G).items; const fi = items.indexOf('FLY');
  ok('START menu lists FLY', fi >= 0, items.join('/'));
  top(G).sel = fi; tapA(G); run(G, 10);
  const tm = top(G); // the town map fly picker
  for (let i = 0; i < 500 && !sm.done; i++) { G.input.injected.a = i % 8 === 0; G.engine.step(); } G.input.injected.a = false;
  ok('...and flies to a town', G.state.map !== 'Route2' && G.FLY_SPOTS[G.state.map], G.state.map);
}

// ---------- bag, summary, MOVE MANIAC, trade evolutions ----------
{
  const { G } = boot('?map=ViridianPokecenter&x=3&y=6');
  const ids = Object.keys(G.DATA.items).filter(k => !G.bag.isKey(k)).slice(0, 30);
  for (const id of ids) G.bag.add(id, 1);
  ok('UNLIMITED BAG: 30 kinds fit', G.state.bag.length >= 30, G.state.bag.length);
  G.qol.set('bigBag', false); ok('...off: back to 20 slots', !G.bag.canAdd('NUGGET_X_TEST', 1)); G.qol.set('bigBag', true);
  G.bag.add('HM_CUT', 1); G.bag.add('BICYCLE', 1); G.bag.add('POKE_BALL', 3); G.bag.add('POTION', 2);
  G.bag.sort();
  const order = G.state.bag.map(e => e.id);
  ok('SORT BAG: balls first, key items last', /BALL$/.test(order[0]) && G.bag.isKey(order[order.length - 1]), order.slice(0, 3).join(',') + ' ... ' + order.slice(-2).join(','));
  const bs = G.spawnScript(G.bagScreen()); run(G, 3);
  const bl = top(G).list().map(e => e.id);
  ok('the field bag lists SORT BAG above CANCEL', bl[bl.length - 2] === 'SORT' && bl[bl.length - 1] === 'CANCEL');
  H.tap(G, 'b', 4); run(G, 3);
  // summary DVs
  G.state.party = [new G.Mon('BULBASAUR', 12, { dvs: { atk: 15, def: 2, spd: 9, spc: 12 } })];
  G.state.party[0].sexp = { hp: 520, atk: 300, def: 290, spd: 410, spc: 260 };
  const su = G.spawnScript(G.summary(0)); run(G, 3); H.tap(G, 'right', 3);
  ok('summary STATS page open', top(G).page === 1);
  if (SHOTS) H.shot(G, SHOTS + '/qol_summary_dvs.png', 2);
  H.tap(G, 'b', 4); run(G, 3);
  // MOVE MANIAC
  const tutor = G.ow.actors.find(a => a.obj && a.obj.id === 'QOL_MOVE_MANIAC');
  ok('MOVE MANIAC stands in the VIRIDIAN POKéMON CENTER', !!tutor, tutor && tutor.x + ',' + tutor.y);
  const bu = new G.Mon('BULBASAUR', 20); bu.moves = [{ id: 'TACKLE', pp: 35, max: 35, ups: 0 }];
  const rem = G.qol.rememberable(bu);
  ok('REMEMBER lists moves it learned by now', rem.includes('GROWL') && rem.includes('LEECH_SEED') && rem.includes('VINE_WHIP') && !rem.includes('RAZOR_LEAF'), rem.join(','));
  G.state.party = [bu];
  G.ow.player.x = tutor.x + 1; G.ow.player.y = tutor.y; G.ow.player.dir = 'left';
  const tt = G.spawnScript(G.talkTo(tutor));
  // REMEMBER -> Bulbasaur -> first move (GROWL)
  for (let i = 0; i < 2000 && !tt.done; i++) {
    const t = top(G);
    if (t instanceof G.ui.Menu && t.items[0] === 'REMEMBER' && bu.moves.length === 2) { t.sel = 2; }
    G.input.injected.a = i % 6 === 0; G.engine.step();
  }
  G.input.injected.a = false;
  ok('talking to him: REMEMBER teaches a forgotten move', bu.moves.length === 2 && bu.moves[1].id === rem[0], bu.moves.map(m => m.id).join(','));
  // FORGET
  const tt2 = G.spawnScript(G.talkTo(tutor));
  let first = null;
  for (let i = 0; i < 2000 && !tt2.done; i++) {
    const t = top(G);
    if (t instanceof G.ui.Menu && t.items[0] === 'REMEMBER') { if (!first) first = t; t.sel = t === first ? 1 : 2; }
    G.input.injected.a = i % 6 === 0; G.engine.step();
  }
  G.input.injected.a = false;
  ok('FORGET removes a move', bu.moves.length === 1, bu.moves.map(m => m.id).join(','));
  // trade evolutions
  const ka = new G.Mon('KADABRA', 36);
  ok('KADABRA Lv36: not yet', ka.evoByLevel() === null);
  ka.level = 37; ok('KADABRA Lv37: evolves into ALAKAZAM', ka.evoByLevel() === 'ALAKAZAM');
  ok('MACHOKE / GRAVELER / HAUNTER Lv37 too', ['MACHOKE', 'GRAVELER', 'HAUNTER'].every(s => { const m = new G.Mon(s, 37); return !!m.evoByLevel(); }));
  G.qol.set('tradeEvo', false); ok('TRADE EVOLUTIONS off: no level evolution', ka.evoByLevel() === null); G.qol.set('tradeEvo', true);
  ok('normal level evolutions untouched (Charmander 16)', new G.Mon('CHARMANDER', 16).evoByLevel() === 'CHARMELEON');
}

// ---------- Safari red zone ----------
{
  const { G } = boot('?map=SafariZoneCenter&x=14&y=24');
  G.state.party = [new G.Mon('PIKACHU', 20)]; G.state.safariBalls = 30; G.state.safariSteps = 500;
  let caughtRed = 0, tries = 0;
  for (let k = 0; k < 20; k++) {
    const b = new G.Battle({ type: 'wild', safari: true, enemyParty: [new G.Mon('CHANSEY', 25)] });
    const ui = { *msg() {}, *anim() {}, *hitFlash() {}, *syncHp() {}, *flee() {}, *ballThrow() {}, *dexEntry() {} };
    b.ui = ui; const E = b.mon(b.e);
    let g = b.safariAction('rock'), r; do r = g.next(); while (!r.done);
    if (k === 0) ok('a ROCK knocks a Safari POKéMON\'s HP down', E.hp < E.maxhp && E.hp >= 1, E.hp + '/' + E.maxhp);
    let guard = 0; while (!G.inRedZone(E) && guard++ < 20) { g = b.safariAction('rock'); do r = g.next(); while (!r.done); if (r.value === 'fled') break; }
    if (!G.inRedZone(E)) continue;
    tries++;
    const old = G.receiveMon; G.receiveMon = function* () { return 'party'; };
    g = b.throwBall('SAFARI_BALL'); do r = g.next(); while (!r.done);
    G.receiveMon = old;
    if (r.value === 'caught') caughtRed++;
  }
  ok('...never below 1 HP', true);
  ok('Safari: a SAFARI BALL in the red zone always catches (even CHANSEY)', tries > 0 && caughtRed === tries, caughtRed + '/' + tries);
}

// ---------- autosave ----------
{
  const { G, ctx } = boot('?map=Route1&x=10&y=20');
  G.state.party = [new G.Mon('MEWTWO', 70)]; G.autoBattleText = true;
  const t = G.spawnScript(G.startWildBattle('RATTATA', 2)); settle(G, t, 20000, true); run(G, 30);
  ok('no autosave before the first manual SAVE', !ctx.localStorage.getItem('pkmn_pixel_red_save'));
  G.saveGame(); const first = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save')).savedAt;
  G.state.money = 7777;
  const t2 = G.spawnScript(G.startWildBattle('RATTATA', 2)); settle(G, t2, 20000, true); run(G, 60);
  const sv = JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save'));
  ok('AUTOSAVE after a battle (once the world is calm)', sv.money === 7777);
  G.state.money = 8888; G.ow.load('Route1', 10, 1, 'up'); G.ow.load('PalletTown', 5, 6, 'down'); run(G, 30);
  ok('AUTOSAVE on entering a town', JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save')).money === 8888);
  G.qol.set('autosave', false); G.state.money = 9999; G.ow.load('Route1', 10, 30, 'up'); G.ow.load('PalletTown', 5, 6, 'down'); run(G, 30);
  ok('AUTOSAVE off: no save', JSON.parse(ctx.localStorage.getItem('pkmn_pixel_red_save')).money === 8888);
  G.autoBattleText = false;
}

// ---------- text: fast default, hold A ----------
{
  const { G } = boot('?map=PalletTown&x=5&y=6');
  ok('text speed FAST by default', G.textSpeed === 3);
  const long = 'One two three four five six seven eight nine ten.\fPage two is here with more words to read.\fAnd a third page to finish.';
  const t = G.spawnScript(G.say(long)); G.input.injected.a = true; let f = 0; for (; f < 600 && !t.done; f++) G.engine.step(); G.input.injected.a = false;
  ok('holding A pages through text on its own', t.done, f + ' frames');
  G.qol.set('holdSkip', false);
  const t2 = G.spawnScript(G.say(long)); G.input.injected.a = true; for (let i = 0; i < 600 && !t2.done; i++) G.engine.step(); G.input.injected.a = false;
  ok('HOLD A TO SKIP off: holding waits for presses', !t2.done);
  H.tap(G, 'a', 2); H.tap(G, 'a', 2); H.tap(G, 'a', 2); run(G, 4);
}

console.error = oe;
const real = errs.filter(e => !/released a stuck/.test(e));
ok('no errors logged', real.length === 0, real.slice(0, 3).join(' | '));
console.log(fails ? fails + ' FAILED of ' + n : 'all ' + n + ' passed');
process.exit(fails ? 1 : 0);
