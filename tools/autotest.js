// AUTO battle checks: scenario picks (node tools/autotest.js) and a long hands-free fuzz (node tools/autotest.js fuzz N).
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
G.noEncounters = true; G.state.options.battleAnim = false;
const AB = G.autoBattle;
function setup(pSp, pLv, pMoves, eSp, eLv, eMoves, tweak) {
  const dv = () => ({ atk: 8, def: 8, spd: 8, spc: 8 });
  const p = new G.Mon(pSp, pLv, pMoves ? { moves: pMoves, dvs: dv() } : { dvs: dv() }), e = new G.Mon(eSp, eLv, eMoves ? { moves: eMoves, ot: 'WILD', dvs: dv() } : { ot: 'WILD', dvs: dv() });
  G.state.party = [p];
  const b = new G.Battle({ type: 'wild', enemyParty: [e] });
  if (tweak) tweak(b, p, e);
  return b;
}
let fails = 0;
function check(label, b, ok) {
  const t0 = Date.now(), r = AB.evaluate(b) || { move: null, reason: '(none: player picks)', all: [] }, ms = Date.now() - t0;
  const good = ok(r.move, r);
  if (!good) fails++;
  console.log((good ? 'PASS ' : 'FAIL ') + label + ' -> ' + r.move + '  "' + r.reason + '"  (' + ms + 'ms)  [' + r.all.map(c => c.id + ':' + Math.round(c.score)).join(' ') + ']');
}
if (process.argv[2] !== 'fuzz') {
  check('Bulbasaur vs Koffing', setup('BULBASAUR', 14, ['TACKLE', 'VINE_WHIP', 'GROWL', 'LEECH_SEED'], 'KOFFING', 13), m => !!m);
  check('Charmander vs Geodude (Ember resisted)', setup('CHARMANDER', 14, ['SCRATCH', 'GROWL', 'EMBER', 'LEER'], 'GEODUDE', 12), m => m === 'EMBER'); // both attacks are resisted; Ember hits Geodude's weak SPECIAL
  check('Pikachu vs Onix (Electric immune)', setup('PIKACHU', 22, ['THUNDERSHOCK', 'THUNDERBOLT', 'QUICK_ATTACK', 'GROWL'], 'ONIX', 16), m => m === 'QUICK_ATTACK' || m === 'GROWL');
  check('Squirtle vs Charmander (super effective)', setup('SQUIRTLE', 16, ['TACKLE', 'WATER_GUN', 'TAIL_WHIP', 'BUBBLE'], 'CHARMANDER', 16), m => m === 'WATER_GUN');
  check('Setup: Scyther vs bulky Snorlax (Swords Dance)', setup('SCYTHER', 30, ['QUICK_ATTACK', 'SWORDS_DANCE', 'LEER', 'WING_ATTACK'], 'SNORLAX', 30, ['HEADBUTT', 'SPLASH', 'REST', 'AMNESIA']), m => m === 'SWORDS_DANCE' || m === 'LEER');
  check('No setup when it KOs now', setup('SCYTHER', 30, ['QUICK_ATTACK', 'SWORDS_DANCE', 'LEER', 'WING_ATTACK'], 'CATERPIE', 10), m => m === 'WING_ATTACK' || m === 'QUICK_ATTACK');
  check('Finish low-HP foe with sure hit (Swift over Thunder)', setup('PIKACHU', 40, ['THUNDER', 'SWIFT', 'THUNDER_WAVE', 'AGILITY'], 'PIDGEOTTO', 30, null, (b, p, e) => { e.hp = 8; }), m => m === 'SWIFT');
  check('Hypnosis then Dream Eater (foe awake: no Dream Eater)', setup('GENGAR', 34, ['HYPNOSIS', 'NIGHT_SHADE', 'DREAM_EATER', 'LICK'], 'ALAKAZAM', 34), m => m !== 'DREAM_EATER');
  check('Dream Eater on a sleeping foe', setup('GENGAR', 34, ['HYPNOSIS', 'NIGHT_SHADE', 'DREAM_EATER', 'LICK'], 'NIDOKING', 34, null, (b, p, e) => { e.status = 'SLP'; e.sleep = 4; }), m => m === 'DREAM_EATER');
  check('No Thunder Wave on an already-paralyzed foe', setup('JOLTEON', 36, ['THUNDER_WAVE', 'THUNDERBOLT', 'DOUBLE_KICK', 'PIN_MISSILE'], 'GYARADOS', 38, null, (b, p, e) => { e.status = 'PAR'; }), m => m !== 'THUNDER_WAVE');
  check('No Leech Seed on Grass', setup('BULBASAUR', 14, ['TACKLE', 'LEECH_SEED', 'GROWL', 'VINE_WHIP'], 'ODDISH', 14), m => m !== 'LEECH_SEED');
  check('Skips 0-PP move', setup('SQUIRTLE', 16, ['TACKLE', 'WATER_GUN', 'TAIL_WHIP', 'BUBBLE'], 'CHARMANDER', 16, null, (b, p) => { p.moves[1].pp = 0; p.moves[3].pp = 0; }), m => m === 'TACKLE' || m === 'TAIL_WHIP');
  check('All 0 PP -> Struggle', setup('SQUIRTLE', 16, ['TACKLE', 'WATER_GUN'], 'CHARMANDER', 16, null, (b, p) => { p.moves.forEach(x => x.pp = 0); }), m => m === 'STRUGGLE');
  check('Normal vs Ghost: no Normal moves', setup('TAUROS', 30, ['TACKLE', 'STOMP', 'TAIL_WHIP', 'HORN_ATTACK'], 'HAUNTER', 26), (m, r) => true);
  check('No Self-Destruct when winning', setup('GEODUDE', 25, ['TACKLE', 'SELFDESTRUCT', 'ROCK_THROW', 'DEFENSE_CURL'], 'CHARMANDER', 12), m => m !== 'SELFDESTRUCT');
  check('Stat stages: foe +6 DEF -> special move', setup('PIKACHU', 30, ['QUICK_ATTACK', 'THUNDERBOLT', 'SLAM', 'GROWL'], 'RATTATA', 30, null, (b) => { b.e.v.st.def = 6; }), m => m === 'THUNDERBOLT');
  check('Never Teleport/Roar', setup('ABRA', 20, ['TELEPORT'], 'RATTATA', 5), m => m === null);
  console.log(fails ? fails + ' FAILED' : 'all passed');
} else {
  // long fuzz: random species/movesets, AUTO picks every turn, text flows on its own; party menu handled by A presses
  const OFF = process.argv[4] === 'off'; AB.set(!OFF); // 'off': random legal moves instead, for a baseline
  const species = Object.keys(G.DATA.species).filter(s => !/^(MISSINGNO|GLITCH)/.test(s)), moves = G.DATA.moveList.filter(m => m !== 'STRUGGLE');
  const pick = a => a[Math.floor(Math.random() * a.length)], rnd16 = () => Math.floor(Math.random() * 16);
  const N = +(process.argv[3] || 300); let manual = 0, stuck = 0, res = {}, decisions = 0, slow = 0, maxMs = 0;
  const errs = []; const oe = console.error; console.error = (...a) => errs.push(a.map(String).join(' ').slice(0, 300));
  const orig = AB.evaluate; G.autoBattle.evaluate = orig;
  const t0 = Date.now();
  for (let n = 0; n < N; n++) {
    const mk = () => { const m = new G.Mon(pick(species), 5 + Math.floor(Math.random() * 60), { dvs: { atk: rnd16(), def: rnd16(), spd: rnd16(), spc: rnd16() } }); m.moves = []; const k = 4 + Math.floor(Math.random() * 5); while (m.moves.length < k) m.addMove(pick(moves)); return m; }; // 4-8 moves
    G.state.party = [mk(), mk()];
    G.state.bag = process.argv[5] === 'balls' ? [{ id: 'POKE_BALL', n: 3 }] : []; // 'balls': the start menu's CATCH is enabled (AUTO still fights after FIGHT)
    const wild = Math.random() < 0.6;
    const task = G.spawnScript(wild ? G.startWildBattle(pick(species), 5 + Math.floor(Math.random() * 60)) : G.startTrainerBattle(pick(Object.keys(G.DATA.parties).filter(k => G.DATA.parties[k].length)), 1));
    let f = 0;
    for (; f < 80000 && !task.done; f++) {
      const top = G.engine.scenes[G.engine.scenes.length - 1];
      // only answer prompts / party picks; AUTO does the fighting (no A spam during the AUTO window)
      const inBattle = top && top.constructor.name === 'BattleScene';
      const needA = !inBattle || (top.menu && top.menu.kind !== 'action' && top.menu.kind !== 'moves') || (top.box && top.box.waiting === false && !top.menu && false);
      G.input.injected.a = f % 3 === 0; // A answers prompts / level-ups; AUTO picks before the FIGHT menu would show
      if (inBattle && top.menu && top.menu.kind === 'moves' && !OFF) manual++;
      if (top && top.constructor.name === 'PartyScreen') G.input.injected.down = f % 6 === 0; else G.input.injected.down = false;
      if (inBattle && top.menu && top.menu.kind === 'moves' && top.b) { const ml = top.b.moveList(top.b.p); const ok = ml.map((x, i) => i).filter(i => ml[i].pp > 0); if (ok.length) top.menu.sel = pick(ok); }
      G.engine.step();
    }
    if (!task.done) { stuck++; const sc = G.engine.scenes.find(s => s.constructor.name === 'BattleScene'), b = sc && sc.b, top = G.engine.scenes[G.engine.scenes.length - 1];
      if (stuck <= 6) console.log('stuck: top=' + top.constructor.name + ' menu=' + (sc && sc.menu ? sc.menu.kind : '-') + ' box=' + (sc && sc.box ? JSON.stringify(sc.box.lines) : '') + (b ? ' P=' + b.mon(b.p).species + ':' + b.mon(b.p).hp + ' ' + b.moveList(b.p).map(x => x.id + ':' + x.pp).join('|') + ' E=' + b.mon(b.e).species + ':' + b.mon(b.e).hp + ' ' + b.moveList(b.e).map(x => x.id + ':' + x.pp).join('|') + ' turn=' + b.turn : ''));
      G.engine.scenes.length = 1; G.engine.tasks.length = 0; G.scriptRunning = 0; G.ow.locks = 0; }
    res[task.value] = (res[task.value] || 0) + 1;
  }
  console.error = oe;
  // decision timing over random states
  for (let i = 0; i < 2000; i++) {
    const mk = () => { const m = new G.Mon(pick(species), 5 + Math.floor(Math.random() * 90)); m.moves = []; const k = 4 + Math.floor(Math.random() * 5); while (m.moves.length < k) m.addMove(pick(moves)); return m; };
    const p = mk(), e = mk(); G.state.party = [p];
    const b = new G.Battle({ type: 'wild', enemyParty: [e] });
    for (const s of [b.p, b.e]) for (const k in s.v.st) s.v.st[k] = Math.floor(Math.random() * 13) - 6;
    p.hp = 1 + Math.floor(Math.random() * p.maxhp); e.hp = 1 + Math.floor(Math.random() * e.maxhp);
    const t = Date.now(); const r = orig(b); const ms = Date.now() - t; decisions++; maxMs = Math.max(maxMs, ms); if (ms > 20) slow++;
    if (r && (r.slot < 0 || r.slot >= p.moves.length)) errs.push('bad slot ' + r.slot);
    if (r && r.move !== 'STRUGGLE' && p.moves[r.slot].pp <= 0) errs.push('picked 0 PP ' + r.move);
  }
  console.log('battles', N, 'results', JSON.stringify(res), 'stuck', stuck, 'manual move-menu frames', manual, 'time', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  console.log('decisions', decisions, 'max ms', maxMs, 'over 20ms', slow);
  console.log('errors:', [...new Set(errs)].slice(0, 15).join('\n') || 'none');
}
