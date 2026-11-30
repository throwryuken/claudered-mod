// node tools/fxvideo.js framesDir MOVE1,MOVE2,... : dumps 2x PNG frames of each effect (with a name label) for ffmpeg. Status ids (PSN, BRN...) play on the foe.
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
const dir = process.argv[2], LIST = (process.argv[3] || '').split(',').filter(Boolean), STATS = ['PSN', 'BRN', 'PAR', 'SLP', 'FRZ', 'CONF'];
const pretty = id => ({ PSN: 'Poison', BRN: 'Burn', PAR: 'Paralysis', SLP: 'Sleep', FRZ: 'Freeze', CONF: 'Confusion' }[id] || id.replace(/_M$/, '').replace(/_/g, ' '));
let fno = 0;
LIST.forEach((spec, i) => {
  const [id, side0] = spec.split(':'), side = side0 || 'p', foe = side === 'p' ? 'e' : 'p';
  G.state.party = [new G.Mon('BULBASAUR', 30)]; const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('KOFFING', 30)] });
  const sc = new G.BattleScene({ bg: 'grass' }); sc.b = b; b.ui = sc; sc.show.p = sc.show.e = true; sc.boxes.p = sc.boxes.e = true; sc.disp.p = b.mon(b.p).hp; sc.disp.e = b.mon(b.e).hp; sc.platformSlide = 1; G.engine.scenes.length = 0; G.engine.push(sc);
  sc.box = { lines: [pretty(id).toUpperCase() + (STATS.includes(id) ? '  (status)' : side === 'e' ? '  (foe)' : ''), ''], chars: 99 };
  const g = STATS.includes(id) ? G.vfx.status(sc, foe, id) : G.vfx.move(sc, id, side, 0);
  let done = false, tail = 0;
  for (let f = 0; f < 700; f++) { if (f >= 8 && !done) done = g.next().done; if (done && ++tail > 18) break; sc.t++; G.engine.draw(G.gfx.screen); H.savePNG(G.gfx.screen, dir + '/f' + String(fno++).padStart(5, '0') + '.png', 2); }
  sc.vis.p = sc.vis.e = 1;
});
console.log(fno, 'frames');
