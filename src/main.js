// Boot
(function (G) {
  'use strict';
  function param(k) { const m = String((window.location && window.location.search) || '').match(new RegExp('[?&]' + k + '=([^&]+)')); return m ? decodeURIComponent(m[1]) : null; }
  G.param = param;
  G.startGame = function (st) {
    G.state = G.fixBoxes(st || G.newState());
    if (G.applyLook) G.applyLook(G.state.look); // every new or loaded game wears its own look
    const ow = G.ow = new G.Overworld();
    G.engine.push(ow);
    ow.load(G.state.map, G.state.x, G.state.y, G.state.dir);
    const S = G.state; // analytics (src/game/analytics.js): a fresh adventure, or a save picked up again
    if (G.track && !param('map') && !param('autosim')) G.track(S.party.length || S.playTime ? 'continue' : 'new_game', { name: S.name, rival: S.rival, face: (S.look && S.look.face) || 'm', hof: (S.hallOfFame || []).length });
    return ow;
  };
  G.boot = function () {
    G.maps.layoutWorld();
    const st = G.newState();
    const m = param('map');
    if (m) { st.map = m; st.x = +(param('x') || 5); st.y = +(param('y') || 6); st.dir = 'down'; }
    if (G.saveImportLanding && !window.HEADLESS && G.saveImportLanding()) return; // #importsave=... transfer link
    if (param('moment') && G.showMoment && G.showMoment(param('moment'))) return; // a shared moment link
    if (G.socialLinkLanding && !window.HEADLESS && G.socialLinkLanding(window.location.search)) return; // team / trade links
    const wtp = String(window.location.search || '').match(/[?&]wtp(?:=(daily|endless))?(?:&|$)/);
    if (wtp && G.whosThatPokemon && !window.HEADLESS) { // ?wtp=daily / ?wtp=endless: straight into the quiz, then the title
      G.spawnScript((function* () {
        yield* G.whosThatPokemon(wtp[1] || null);
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
        G.titleScreen();
      })(), 'wtp');
      return;
    }
    if (param('fxdemo') && G.vfx && G.vfx.demo) { G.startGame(st); G.spawnScript(G.vfx.demo(param('mon'), param('foe')), 'fxdemo'); return; } // ?fxdemo=1: battle VFX test loop
    if (param('autosim') && G.autoBattle) { st.map = m || 'PalletTown'; if (!m) { st.x = 5; st.y = 6; } G.startGame(st); G.spawnScript(G.autoBattle.runSim(), 'autosim'); return; } // ?autosim=1: AUTO battle showcase loop
    if (G.titleScreen && !m && !window.HEADLESS) { (G.playIntro || G.titleScreen)(); return; }
    G.startGame(st);
    // dev helpers: ?battle=SPECIES&lv=N starts a wild battle with a sample party; ?hour=H forces time of day
    if (param('hour')) G.forceHour = +param('hour');
    // &trainer=CLASS&tn=N starts a trainer battle instead; &moves=A,B,... sets the sample POKéMON's moves (up to 8); &balls=N (0 = none)
    if (param('battle') || param('trainer')) {
      const mv = param('moves') ? String(param('moves')).toUpperCase().split(',').map(x => x.trim()).filter(x => G.DATA.moves[x]) : [];
      G.state.party.push(new G.Mon(param('mon') || 'CHARMANDER', +(param('plv') || 12), mv.length ? { moves: mv } : {}));
      const nb = param('balls') !== null && param('balls') !== undefined && param('balls') !== '' ? +param('balls') : 5;
      if (nb > 0) G.bag.add('POKE_BALL', nb);
      if (param('trainer') && G.DATA.parties[String(param('trainer')).toUpperCase()]) G.spawnScript(G.startTrainerBattle(String(param('trainer')).toUpperCase(), +(param('tn') || 1)));
      else if (param('battle')) G.spawnScript(G.startWildBattle(param('battle'), +(param('lv') || 5)));
    }
  };
  if (!window.HEADLESS) {
    window.addEventListener('load', () => { G.boot(); G.engine.startBrowser(document.getElementById('screen')); });
  }
})(window.G);
