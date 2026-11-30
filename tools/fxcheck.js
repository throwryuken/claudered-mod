// node tools/fxcheck.js : runs every move + status animation from both sides; reports exceptions and leftover scene state.
const H = require('./headless.js');
const G = H.loadGame({ search: '?map=Route1&x=10&y=20' }).G; G.boot();
let errs=0, n=0;
const STATS = ['PSN','BRN','PAR','SLP','FRZ','CONF'];
for (const side of ['p','e']) for (const mv of [...Object.keys(G.vfx.MOVES), 'PSN','BRN','PAR','SLP','FRZ','CONF']) {
  G.state.party = [new G.Mon('BULBASAUR', 30)];
  const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon('KOFFING', 30)] });
  const sc = new G.BattleScene({ bg: 'grass' }); sc.b=b; b.ui=sc; sc.show.p=sc.show.e=true; sc.platformSlide=1;
  G.engine.scenes.length=0; G.engine.push(sc);
  try { const g = mv.length<=4 && mv===mv.toUpperCase() && STATS.includes(mv) ? G.vfx.status(sc, side, mv) : G.vfx.move(sc, mv, side, 0);
    for (let f=0; f<500; f++){ const r=g.next(); G.engine.draw(G.gfx.screen); if(r.done) break; }
    for (let f=0; f<60; f++) G.engine.draw(G.gfx.screen);
    if (sc.offs.p.x||sc.offs.e.x||sc.tint.p||sc.tint.e||sc._hs||sc.offs.p.y||sc.offs.e.y||sc.screenFx||sc.scale.p!==1||sc.scale.e!==1||sc.clip.p!==1||sc.clip.e!==1) console.log('leftover state', mv, side, JSON.stringify(sc.offs), sc.tint);
  } catch(e){ errs++; console.log('ERR', mv, side, e.message); } n++;
}
console.log('ran', n, 'errors', errs);
