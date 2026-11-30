// Red-zone catch + AUTO catch-mode checks: node tools/catchtest.js  (prints a throw log hash for old/new comparisons)
let seed = 1; const srand = s => { seed = s >>> 0 || 1; };
Math.random = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
G.noEncounters = true; G.state.options.battleAnim = false;
const AB = G.autoBattle;
const noop = function* () {};
const ui = new Proxy({}, { get: (t, k) => k === 'askYesNo' ? function* () { return false; } : noop });
const dv = () => ({ atk: 8, def: 8, spd: 8, spc: 8 });
function throws(sp, lv, hpFrac, ball, n, wild) {
  let caught = 0; const log = [];
  for (let i = 0; i < n; i++) {
    G.state.party = [new G.Mon('PIKACHU', 50, { dvs: dv() })];
    const e = new G.Mon(sp, lv, { dvs: dv(), ot: 'WILD' }); e.hp = Math.max(1, Math.floor(e.maxhp * hpFrac));
    const b = new G.Battle({ type: wild === false ? 'trainer' : 'wild', enemyParty: [e] }); b.ui = ui;
    const it = b.throwBall(ball); let r; do { r = it.next(); } while (!r.done);
    if (r.value === 'caught') caught++; log.push(r.value === 'caught' ? 1 : 0);
  }
  return { caught, log: log.join('') };
}
const mode = process.argv[2] || 'all';
if (mode === 'compare') { // same seeded rolls, outside the red zone: prints a fingerprint to compare with the old code
  const out = [];
  for (const [sp, lv, f, ball] of [['PIDGEY', 10, 1, 'POKE_BALL'], ['PIDGEY', 10, 0.5, 'GREAT_BALL'], ['MEWTWO', 70, 1, 'ULTRA_BALL'], ['SNORLAX', 30, 0.3, 'POKE_BALL'], ['ABRA', 8, 0.3, 'POKE_BALL']]) {
    srand(12345); const r = throws(sp, lv, f, ball, 2000);
    out.push(sp + '@' + f + ' ' + ball + ': ' + r.caught + '/2000 ' + require('crypto').createHash('md5').update(r.log).digest('hex').slice(0, 10));
  }
  console.log(out.join('\n'));
  process.exit(0);
}
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
// 1) red zone always catches, any ball, legendaries included
for (const [sp, lv] of [['MEWTWO', 70], ['ZAPDOS', 50], ['PIDGEY', 5], ['SNORLAX', 30]]) for (const ball of ['POKE_BALL', 'GREAT_BALL', 'ULTRA_BALL']) {
  srand(7 + lv); const r = throws(sp, lv, 0.2, ball, 200);
  ok(r.caught === 200, sp + ' at 20% HP, ' + ball + ': ' + r.caught + '/200 caught');
}
srand(9); { const r = throws('MEWTWO', 70, 0.02, 'POKE_BALL', 200); ok(r.caught === 200, 'MEWTWO at 1 HP-ish: ' + r.caught + '/200'); }
srand(9); { const r = throws('MEWTWO', 70, 0.5, 'POKE_BALL', 500); ok(r.caught < 60, 'MEWTWO at 50% (not red), POKE BALL: ' + r.caught + '/500 (normal Gen 1 odds)'); }
// 2) no overkill in catch mode
{
  const p = new G.Mon('CHARMANDER', 20, { moves: ['SCRATCH', 'EMBER', 'GROWL', 'LEER'], dvs: dv() }), e = new G.Mon('BULBASAUR', 12, { dvs: dv(), ot: 'WILD' });
  G.state.party = [p]; e.hp = Math.ceil(e.maxhp * 0.45);
  const b = new G.Battle({ type: 'wild', enemyParty: [e] });
  const plain = AB.evaluate(b), cm = AB.evaluate(b, { catchMode: true });
  console.log('   foe HP ' + e.hp + '/' + e.maxhp + '  normal -> ' + plain.move + ' "' + plain.reason + '"   catch mode -> ' + (cm.move || cm.stop) + ' "' + (cm.reason || '') + '"');
  ok(plain.move === 'EMBER' && cm.move === 'SCRATCH', 'catch mode holds back (Scratch to the red) where normal mode KOs with Ember');
}
{
  const p = new G.Mon('MEWTWO', 70, { moves: ['PSYCHIC_M', 'SWIFT'], dvs: dv() }), e = new G.Mon('RATTATA', 5, { dvs: dv(), ot: 'WILD' });
  G.state.party = [p]; const b = new G.Battle({ type: 'wild', enemyParty: [e] });
  const cm = AB.evaluate(b, { catchMode: true });
  ok(cm && cm.stop === 'allKO', 'every attack would KO -> stop (' + (cm && (cm.stop || cm.move)) + ')');
}
// 3) live battles: catch mode stops in wild, never in trainer battles
function live(trainer, sp, lv, moves, foe, flv) {
  AB.set(true); AB.setCatch(true);
  G.state.party = [new G.Mon(sp, lv, { moves, dvs: dv() })];
  G.state.bag = [{ id: 'POKE_BALL', n: 5 }];
  const task = G.spawnScript(trainer ? G.startTrainerBattle('YOUNGSTER', 1) : G.startWildBattle(foe, flv));
  let stopAt = null, f = 0;
  for (; f < 30000 && !task.done; f++) {
    const sc = G.engine.scenes.find(s => s.constructor.name === 'BattleScene');
    if (sc && sc.menu && sc.menu.kind === 'action' && !stopAt) { const E = sc.b.mon(sc.b.e); stopAt = { hp: E.hp, max: E.maxhp, red: G.inRedZone(E), why: sc.autoInfo && sc.autoInfo.reason }; break; }
    G.input.injected.a = f % 3 === 0 && !(sc && sc.b); // A only outside battle (level-up etc.); AUTO plays the battle
    G.engine.step();
  }
  return { stopAt, done: task.done, value: task.value, task };
}
for (let k = 0; k < 6; k++) {
  const r = live(false, 'CHARMANDER', 16, ['SCRATCH', 'EMBER', 'GROWL', 'LEER'], 'PIDGEY', 12);
  ok(r.stopAt && r.stopAt.hp > 0, 'wild Charmander vs Pidgey: AUTO handed back at foe HP ' + (r.stopAt ? r.stopAt.hp + '/' + r.stopAt.max + (r.stopAt.red ? ' (red)' : '') + ' "' + (r.stopAt.why || '').replace(/\f/g, ' ') + '"' : '-'));
  // then throw: the ball in red always catches
  if (r.stopAt && r.stopAt.red) {
    let f = 0, sc = G.engine.scenes.find(s => s.constructor.name === 'BattleScene');
    sc.menu.sel = 2; // ITEM
    for (; f < 20000 && !r.task.done; f++) { G.input.injected.a = f % 4 === 0; G.input.injected.b = false; G.engine.step(); }
    ok(r.task.value === 'caught', '  ... threw a POKé BALL from the bag: ' + r.task.value);
  } else { G.engine.scenes.length = 1; G.engine.tasks.length = 0; G.scriptRunning = 0; G.ow.locks = 0; }
}
{
  const r = live(true, 'CHARMANDER', 30, ['SCRATCH', 'EMBER', 'GROWL', 'LEER']);
  ok(!r.stopAt && r.done && r.value === 'win', 'trainer battle with catch mode on: no stop, result ' + r.value);
}
AB.set(false);
console.log(fails ? fails + ' FAILED' : 'all passed');
