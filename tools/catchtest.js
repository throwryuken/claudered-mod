// Catch checks for THROWRYUKEN EDITION: every ball thrown at a wild POKéMON catches (any HP, any ball, the SAFARI ZONE
// too), trainers still block balls, uncatchable POKéMON still dodge, and AUTO has no catch mode any more.
//   node tools/catchtest.js        (the CATCH command itself is covered in tools/edtest.js)
'use strict';
let seed = 1; Math.random = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
let fails = 0, n = 0;
const ok = (label, cond, extra) => { n++; if (!cond) fails++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (extra !== undefined ? '  (' + extra + ')' : '')); };
const drain = g => { let r; do r = g.next(); while (!r.done); return r.value; };
const ui = { *msg() {}, *anim() {}, *ballThrow() {}, *dexEntry() {}, *syncHp() {}, *flee() {}, *hitFlash() {} };
G.receiveMon = function* () { return 'party'; };
G.state.party = [new G.Mon('PIKACHU', 30)];
const throwAt = (sp, lv, ball, o) => { const b = new G.Battle(Object.assign({ type: 'wild', enemyParty: [new G.Mon(sp, lv)] }, o || {})); b.ui = ui; return drain(o && o.safari ? b.throwBall(ball) : b.useItem(ball)); };
for (const ball of ['POKE_BALL', 'GREAT_BALL', 'ULTRA_BALL', 'MASTER_BALL']) {
  let c = 0; for (let i = 0; i < 200; i++) { G.bag.add(ball, 1); if (throwAt(['MEWTWO', 'MOLTRES', 'CHANSEY', 'MAGIKARP'][i % 4], 1 + (i % 100), ball) === 'caught') c++; }
  ok(ball + ': 200/200 catches at full HP', c === 200, c);
}
let s = 0; for (let i = 0; i < 100; i++) if (throwAt('CHANSEY', 30, 'SAFARI_BALL', { safari: true }) === 'caught') s++;
ok('SAFARI BALL: 100/100 (even CHANSEY)', s === 100, s);
G.bag.add('POKE_BALL', 1); ok('uncatchable POKéMON still dodge', throwAt('MAROWAK', 30, 'POKE_BALL', { noCatch: true }) !== 'caught');
G.bag.add('POKE_BALL', 1);
const tb = new G.Battle({ type: 'trainer', enemyParty: [new G.Mon('RATTATA', 5)], trainer: { cls: 'YOUNGSTER', n: 1, displayName: 'Y', money: 0 } }); tb.ui = ui;
ok('trainers still block balls', drain(tb.useItem('POKE_BALL')) !== 'caught');
ok('AUTO has no catch mode', G.autoBattle.catching() === false && !G.qol.OPTS.some(o => o.key === 'autoCatch'));
console.log(fails ? fails + ' FAILED of ' + n : 'all ' + n + ' passed');
process.exit(fails ? 1 : 0);
