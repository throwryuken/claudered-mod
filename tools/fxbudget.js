// node tools/fxbudget.js [out.json] : frame length of every move + status animation (player side); compare with a saved baseline.
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
const STAT = ['PSN', 'BRN', 'PAR', 'SLP', 'FRZ', 'CONF', 'STATUP', 'STATDOWN'];
function scene() { G.state.party = [new G.Mon('BULBASAUR', 30)]; const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('KOFFING', 30)] });
  const sc = new G.BattleScene({ bg: 'grass' }); sc.b = b; b.ui = sc; sc.show.p = sc.show.e = true; sc.platformSlide = 1; G.engine.scenes.length = 0; G.engine.push(sc); return sc; }
const res = {};
for (const id of [...Object.keys(G.vfx.MOVES), ...STAT]) {
  const sc = scene(); const g = id === 'STATUP' ? G.vfx.stat(sc, 'p', true) : id === 'STATDOWN' ? G.vfx.stat(sc, 'e', false) : STAT.includes(id) ? G.vfx.status(sc, 'e', id) : G.vfx.move(sc, id, 'p', 0);
  let f = 0; const ts = []; for (; f < 600; f++) { const t0 = process.hrtime.bigint(); const r = g.next(); G.engine.draw(G.gfx.screen); ts.push(Number(process.hrtime.bigint() - t0) / 1e6); if (r.done) break; }
  ts.sort((x, y) => x - y); res[id] = { f, max: +(ts[Math.floor(ts.length * 0.9)] || 0).toFixed(1), avg: +(ts.reduce((x, y) => x + y, 0) / ts.length).toFixed(1) };
}
const out = process.argv[2]; if (out) require('fs').writeFileSync(out, JSON.stringify(res, null, 1));
const base = process.env.BASE ? JSON.parse(require('fs').readFileSync(process.env.BASE)) : null;
for (const [k, v] of Object.entries(res)) { const b = base && base[k]; const over = b && v.f > Math.ceil(b.f * 1.3) + 1; if (!base || over || v.max > 6) console.log(k, v.f, b ? '(was ' + b.f + ')' : '', 'p90 ' + v.max + 'ms avg ' + v.avg, over ? 'OVER' : ''); }
