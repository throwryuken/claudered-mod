// v1.3.0 night-only POKéMON. With DAY/NIGHT and NIGHT POKéMON on, two grass slots (7th and 8th, 13/256 each, about
// 10% of grass encounters) on these routes hold a nocturnal Gen 1 POKéMON between 20:00 and 05:00 on the device clock
// (G.timeOfDay().night >= 0.5, src/art/ambient.js). With either setting off, or by day, every table is exactly as before.
// No random numbers are drawn here, so the encounter rolls themselves are unchanged.
(function (G) {
  'use strict';
  const NIGHT = {
    ROUTE_2: [[4, 'ODDISH'], [5, 'ODDISH']],         // ODDISH wander at night (Pokédex)
    ROUTE_3: [[8, 'CLEFAIRY'], [9, 'CLEFAIRY']],      // down from MT.MOON under the moon
    ROUTE_5: [[14, 'MEOWTH'], [16, 'MEOWTH']],        // MEOWTH prowl the streets after dark (and are Blue-only in Red)
    ROUTE_6: [[14, 'MEOWTH'], [16, 'MEOWTH']],
    ROUTE_8: [[18, 'GASTLY'], [20, 'GASTLY']],        // drifting out of LAVENDER TOWN
    ROUTE_14: [[24, 'GASTLY'], [28, 'HAUNTER']],
    ROUTE_24: [[13, 'VENONAT'], [14, 'VENONAT']],     // drawn to light at night
    ROUTE_25: [[13, 'VENONAT'], [15, 'VENONAT']],
  };
  const SLOTS = [6, 7];
  G.NIGHT_MONS = NIGHT;
  const on = () => !!(G.qol ? G.qol.get('nightMons') : true) && !(G.state && G.state.options && G.state.options.dayNight === false);
  G.isNightNow = () => !!(G.timeOfDay && G.timeOfDay().night >= 0.5);
  G.nightTable = function (cnst) {
    const w = G.DATA.wild[cnst], add = NIGHT[cnst];
    if (!w || !add || !w.grass || !w.grass.mons || w.grass.mons.length < 8) return null;
    const mons = w.grass.mons.slice();
    SLOTS.forEach((s, i) => { mons[s] = add[i]; });
    return Object.assign({}, w, { grass: Object.assign({}, w.grass, { mons }) });
  };
  G.nightActive = () => on() && G.isNightNow();
  if (G.encounters && G.encounters.check) {
    const orig = G.encounters.check;
    G.encounters.check = function (map) {
      const cnst = map && map.d && map.d.cnst;
      if (!cnst || !NIGHT[cnst] || !G.nightActive()) return orig.apply(this, arguments);
      const base = G.DATA.wild[cnst], nt = G.nightTable(cnst);
      if (!nt) return orig.apply(this, arguments);
      G.DATA.wild[cnst] = nt;
      try { return orig.apply(this, arguments); } finally { G.DATA.wild[cnst] = base; }
    };
  }
})(window.G);
