// v1.3.0 night-only POKéMON. With DAY/NIGHT and NIGHT POKéMON on, two grass slots (7th and 8th, 13/256 each, about
// 10% of grass encounters) on these routes hold a nocturnal Gen 1 POKéMON from 19:00 to 06:00 on the device clock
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
  // PT-4: one clock read per frame. Night routes no longer build a Date on every encounter check.
  // G.forceHour is part of the key so tests (and debug) can change the hour mid-frame.
  let _naFrame = -1, _naHour, _naVal = false;
  G.nightActive = function () {
    const f = G.frame | 0, h = G.forceHour;
    if (_naFrame === f && _naHour === h) return _naVal;
    _naFrame = f; _naHour = h; return (_naVal = on() && G.isNightNow());
  };
  // The encounter code (src/game/glitches.js) reads the grass list from its RAM copy, loaded when a map loads. For the
  // length of one check, and only while that copy is still the map's own list (so the old man / Trainer-Fly glitches keep
  // working on their scrambled lists), slots 7 and 8 are swapped for the night picks and then put back.
  const ixCache = {}; // species -> internal index; the index table never changes, so scan 255 entries once per species, not every step
  const indexOf = sp => {
    if (ixCache[sp] !== undefined) return ixCache[sp];
    if (!G.glitch || !G.glitch.speciesFor) return 0;
    let ix = 0; for (let k = 1; k < 256; k++) if (G.glitch.speciesFor(k) === sp) { ix = k; break; }
    return (ixCache[sp] = ix);
  };
  function swapRam(cnst) {
    const S = G.state, w = G.DATA.wild[cnst]; if (!S || !S.glitch || !w || !w.grass || !w.grass.mons || w.grass.mons.length !== 10) return null;
    const g = S.glitch.grass; if (!Array.isArray(g) || g.length !== 20) return null;
    const mons = w.grass.mons;
    for (let i = 0; i < 10; i++) if (g[i * 2] !== (mons[i][0] & 255) || G.glitch.speciesFor(g[i * 2 + 1]) !== mons[i][1]) return null; // scrambled: leave it
    const night = g.slice();
    for (let i = 0; i < SLOTS.length; i++) { const [lv, sp] = NIGHT[cnst][i], ix = indexOf(sp); if (!ix) return null; night[SLOTS[i] * 2] = lv & 255; night[SLOTS[i] * 2 + 1] = ix; }
    return { S, g, night };
  }
  if (G.encounters && G.encounters.check) {
    const orig = G.encounters.check;
    G.encounters.check = function (map) {
      const cnst = map && map.d && map.d.cnst;
      if (!cnst || !NIGHT[cnst] || !G.nightActive()) return orig.apply(this, arguments);
      const sw = swapRam(cnst);
      if (!sw) return orig.apply(this, arguments);
      sw.S.glitch.grass = sw.night;
      try { return orig.apply(this, arguments); } finally { sw.S.glitch.grass = sw.g; }
    };
  }
})(window.G);
