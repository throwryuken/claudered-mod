// v1.3.0 post-game Gym rematches. Once the player is CHAMPION (EVENT_BEAT_CHAMPION_RIVAL, or any HALL OF FAME record)
// the leaders of the seven gyms that still have one offer a full-power rematch: six POKéMON at Lv 60-64. Wins in a row,
// across any leaders, build a REMATCH STREAK (BATTLE TOWER style); a loss ends it. The streak, the best streak and wins
// per leader live in G.state.rematch (src/game/menus.js migrates old saves). GIOVANNI has left the VIRIDIAN GYM, as in Red.
(function (G) {
  'use strict';
  const TEAMS = {
    BROCK: [[61, 'GOLEM'], [60, 'OMASTAR'], [60, 'KABUTOPS'], [62, 'AERODACTYL'], [61, 'RHYDON'], [64, 'ONIX']],
    MISTY: [[60, 'GOLDUCK'], [61, 'CLOYSTER'], [60, 'LAPRAS'], [61, 'VAPOREON'], [62, 'GYARADOS'], [64, 'STARMIE']],
    LT_SURGE: [[60, 'PIKACHU'], [60, 'ELECTRODE'], [61, 'MAGNETON'], [61, 'ELECTABUZZ'], [62, 'JOLTEON'], [64, 'RAICHU']],
    ERIKA: [[60, 'PARASECT'], [60, 'TANGELA'], [61, 'VICTREEBEL'], [61, 'EXEGGUTOR'], [62, 'VILEPLUME'], [64, 'VENUSAUR']],
    KOGA: [[60, 'GOLBAT'], [61, 'VENOMOTH'], [61, 'TENTACRUEL'], [61, 'MUK'], [62, 'NIDOKING'], [64, 'WEEZING']],
    SABRINA: [[60, 'MR_MIME'], [60, 'JYNX'], [61, 'SLOWBRO'], [61, 'HYPNO'], [62, 'EXEGGUTOR'], [64, 'ALAKAZAM']],
    BLAINE: [[60, 'NINETALES'], [61, 'RAPIDASH'], [61, 'FLAREON'], [62, 'MAGMAR'], [62, 'CHARIZARD'], [64, 'ARCANINE']],
  };
  const LEADERS = {
    PEWTERGYM_BROCK: { cls: 'BROCK', name: 'BROCK', flag: 'EVENT_BEAT_BROCK' },
    CERULEANGYM_MISTY: { cls: 'MISTY', name: 'MISTY', flag: 'EVENT_BEAT_MISTY' },
    VERMILIONGYM_LT_SURGE: { cls: 'LT_SURGE', name: 'LT.SURGE', flag: 'EVENT_BEAT_LT_SURGE' },
    CELADONGYM_ERIKA: { cls: 'ERIKA', name: 'ERIKA', flag: 'EVENT_BEAT_ERIKA' },
    FUCHSIAGYM_KOGA: { cls: 'KOGA', name: 'KOGA', flag: 'EVENT_BEAT_KOGA' },
    SAFFRONGYM_SABRINA: { cls: 'SABRINA', name: 'SABRINA', flag: 'EVENT_BEAT_SABRINA' },
    CINNABARGYM_BLAINE: { cls: 'BLAINE', name: 'BLAINE', flag: 'EVENT_BEAT_BLAINE' },
  };
  function st() {
    const S = G.state; S.rematch = S.rematch || { streak: 0, best: 0, wins: {} };
    const R = S.rematch; R.streak = R.streak | 0; R.best = R.best | 0; R.wins = R.wins || {};
    return R;
  }
  const postgame = () => !!G.state && (G.flag('EVENT_BEAT_CHAMPION_RIVAL') || ((G.state.hallOfFame || []).length > 0));
  const available = id => { const L = LEADERS[id]; return !!(L && postgame() && G.flag(L.flag)); };
  function party(cls) {
    return (TEAMS[cls] || []).map(([lv, sp]) => new G.Mon(sp, lv, { ot: cls, otId: 1, dvs: { atk: 14, def: 14, spd: 14, spc: 14 } }));
  }
  function* rematch(L, fallback) {
    const R = st();
    yield* G.say(L.name + ': So the new CHAMPION came back!\fI\'ve trained my best team. Six POKéMON, LEVEL 60 and up.\fREMATCH STREAK: ' + R.streak + '   BEST: ' + R.best);
    if (!(yield* G.ask('Take on ' + L.name + "'s full-power rematch?"))) {
      const g = fallback && fallback(); if (g && g.next) yield* g;
      return null;
    }
    const r = yield* G.startTrainerBattle(L.cls, 1, {
      enemyParty: party(L.cls), displayName: L.name, noScale: true,
      winText: G.fmt(L.name + ': Incredible! You really are the CHAMPION.'), loseText: G.fmt(L.name + ': Come back stronger!'),
    });
    if (r === 'win') {
      R.streak++; R.best = Math.max(R.best, R.streak); R.wins[L.cls] = (R.wins[L.cls] | 0) + 1;
      yield* G.say('REMATCH STREAK: ' + R.streak + '!   BEST: ' + R.best + '\fChallenge another GYM LEADER to keep it going!');
    } else {
      const ended = R.streak; R.streak = 0;
      if (ended) yield* G.say('Your REMATCH STREAK ended at ' + ended + '. BEST: ' + R.best + '.');
    }
    return r;
  }
  G.rematch = { TEAMS, LEADERS, state: st, postgame, available, party, run: rematch };
  if (G.scripts && G.scripts.talk) {
    const orig = G.scripts.talk;
    G.scripts.talk = function (map, a) {
      const id = a && a.obj && a.obj.id;
      if (id && available(id)) { const self = this, args = arguments; return rematch(LEADERS[id], () => orig.apply(self, args)); }
      return orig.apply(this, arguments);
    };
  }
})(window.G);
