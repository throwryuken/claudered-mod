// node tools/fxallsheet.js outPrefix [AT=0.5] : contact sheets of every move + status (6x6 cells per page), Bulbasaur vs Koffing.
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
const pre = process.argv[2] || '/tmp/fx_all', AT = +(process.env.AT || 0.5), SIDE = process.env.SIDE || 'p', FOE = SIDE === 'p' ? 'e' : 'p';
const STATS = ['PSN', 'BRN', 'PAR', 'SLP', 'FRZ', 'CONF'];
const LIST = (process.env.ONLY ? process.env.ONLY.split(',') : [...Object.keys(G.vfx.MOVES), ...STATS]);
function scene() { G.state.party = [new G.Mon('BULBASAUR', 30)]; const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('KOFFING', 30)] });
  const sc = new G.BattleScene({ bg: 'grass' }); sc.b = b; b.ui = sc; sc.show.p = sc.show.e = true; sc.boxes.p = sc.boxes.e = true; sc.disp.p = b.mon(b.p).hp; sc.disp.e = b.mon(b.e).hp; sc.platformSlide = 1; G.engine.scenes.length = 0; G.engine.push(sc); return sc; }
const gen = (sc, id) => STATS.includes(id) ? G.vfx.status(sc, FOE, id) : G.vfx.move(sc, id, SIDE, 0);
const COLS = 6, PER = 36, CW = 322, CH = 134;
for (let pg = 0; pg * PER < LIST.length; pg++) {
  const part = LIST.slice(pg * PER, pg * PER + PER), S = new G.gfx.Surface(CW * COLS, CH * Math.ceil(part.length / COLS));
  part.forEach((id, i) => {
    let sc = scene(), g = gen(sc, id), n = 0; for (; n < 600; n++) { if (g.next().done) break; G.engine.draw(G.gfx.screen); }
    sc = scene(); g = gen(sc, id); const cap = Math.max(1, Math.round(n * AT)); for (let f = 0; f < cap; f++) { g.next(); sc.t++; G.engine.draw(G.gfx.screen); }
    S.copyFrom(G.gfx.screen, 0, 0, 320, 132, (i % COLS) * CW, Math.floor(i / COLS) * CH);
    G.font.drawOutlined(S, id, (i % COLS) * CW + 4, Math.floor(i / COLS) * CH + 4, G.gfx.hex('#ffffff'), G.gfx.hex('#000000'));
  });
  H.savePNG(S, pre + '_' + (pg + 1) + '.png', 1); console.log('page', pg + 1, part.length);
}
