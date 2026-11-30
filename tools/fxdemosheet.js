// node tools/fxdemosheet.js out.png [frames-dir] : premium VFX test sheet (8 effects x 4 moments), Bulbasaur vs Koffing.
// With a frames dir, also dumps every frame of the demo sequence as PNGs (for an ffmpeg video).
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
const out = process.argv[2] || '/tmp/fx_sheet.png', dir = process.argv[3];
const LIST = [['TACKLE', 'move'], ['EMBER', 'move'], ['WATER_GUN', 'move'], ['THUNDERBOLT', 'move'], ['VINE_WHIP', 'move'], ['PSYCHIC_M', 'move'], ['HYPER_BEAM', 'move'], ['PSN', 'status']];
const AT = [0.2, 0.4, 0.6, 0.8];
function scene() {
  G.state.party = [new G.Mon('BULBASAUR', 30)];
  const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('KOFFING', 30)] });
  const sc = new G.BattleScene({ bg: 'grass' });
  sc.b = b; b.ui = sc; sc.show.p = sc.show.e = true; sc.boxes.p = sc.boxes.e = true; sc.disp.p = b.mon(b.p).hp; sc.disp.e = b.mon(b.e).hp; sc.platformSlide = 1;
  G.engine.scenes.length = 0; G.engine.push(sc); return sc;
}
const SIDE = process.env.SIDE || 'p', FOE = SIDE === 'p' ? 'e' : 'p';
const gen = (sc, [id, kind]) => kind === 'status' ? G.vfx.status(sc, FOE, id) : G.vfx.move(sc, id, SIDE, 0);
const CW = 322, CH = 134, S = new G.gfx.Surface(CW * AT.length, CH * LIST.length);
let fno = 0;
LIST.forEach((it, row) => {
  let sc = scene(), g = gen(sc, it), n = 0; for (; n < 400; n++) { const r = g.next(); G.engine.draw(G.gfx.screen); if (r.done) break; }
  AT.forEach((at, col) => {
    sc = scene(); g = gen(sc, it); const cap = Math.max(1, Math.round(n * at));
    for (let f = 0; f < cap; f++) { g.next(); sc.t++; G.engine.draw(G.gfx.screen); }
    S.copyFrom(G.gfx.screen, 0, 0, 320, 132, col * CW, row * CH);
    G.font.drawOutlined(S, (it[0] === 'PSN' ? 'POISON' : it[0].replace('_M', '')) + ' ' + Math.round(at * 100) + '%', col * CW + 4, row * CH + 4, G.gfx.hex('#ffffff'), G.gfx.hex('#000000'));
  });
  if (dir) { // full sequence: 10 idle frames, the effect, its tail
    sc = scene(); g = gen(sc, it); let done = false;
    for (let f = 0; f < n + 40; f++) { if (f >= 10 && !done) done = g.next().done; sc.t++; sc.box = { lines: [(it[0] === 'PSN' ? 'POISON (status)' : it[0].replace('_M', '').replace('_', ' '))], chars: 99 }; G.engine.draw(G.gfx.screen); H.savePNG(G.gfx.screen, dir + '/f' + String(fno++).padStart(5, '0') + '.png', 2); }
  }
});
H.savePNG(S, out, 1);
console.log('ok', out, fno ? fno + ' frames' : '');
