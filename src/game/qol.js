// Quality-of-life layer: one SETTINGS screen holding every toggle, battle fast-forward, the FIGHT menu's matchup info,
// a repel "use another?" prompt, no-encounter mode, HMs without teaching, the MOVE MANIAC (relearn / forget), trade
// evolutions by level, autosave and the Gen 1 type-chart fix. Settings live in the save (G.state.options) and the
// last ones used are kept in localStorage so a new game starts with them. Loaded after every file it hooks into.
(function (G) {
  'use strict';
  const { hex } = G.gfx;
  const F = G.font, P = G.PAL;
  const INK = hex('#3a3a4c');
  const PREFS = 'claudered_qol_prefs';
  const AB = () => G.autoBattle;

  // ---------------- the settings ----------------
  // kind: values [v...] with labels, or 'bool'. ext: lives outside G.state.options (AUTO battle keeps its own).
  const ON_OFF = { vals: [true, false], labels: ['ON', 'OFF'] };
  const OPTS = [
    { cat: 'BATTLE' },
    { key: 'battleSpeed', label: 'BATTLE SPEED', vals: [1, 2, 3], labels: ['1x', '2x', '3x'], def: 1, desc: 'Speeds up battle text and animations. In battle, press START or tap the >> button.' },
    { key: 'autoBattle', label: 'AUTO BATTLE', ...ON_OFF, def: false, ext: true, desc: 'Picks the best attack for you each turn. In battle, press SELECT or tap AUTO.' },
    { key: 'hpBars', label: 'HP/EXP BARS', vals: ['normal', 'fast', 'instant'], labels: ['NORMAL', 'FAST', 'INSTANT'], def: 'fast', desc: 'How quickly the HP and EXP bars move.' },
    { key: 'moveInfo', label: 'MOVE INFO', ...ON_OFF, def: true, desc: 'FIGHT menu shows type matchups (green = super effective), power and accuracy.' },
    { key: 'battleStyle', label: 'SWITCH PROMPT', vals: ['set', 'shift'], labels: ['OFF', 'ON'], def: 'set', desc: 'Asks "Will you change POKéMON?" when a trainer sends out the next one.' },
    { key: 'expShare', label: 'EXP. SHARE', vals: [true], labels: ['ALWAYS ON'], def: true, locked: true, desc: 'Always on: every POKéMON in your team that hasn\'t fainted gets a full share of EXP.' },
    { key: 'levelScale', label: 'LEVEL SCALING', vals: ['off', 'mild', 'full'], labels: ['DEFAULT', 'NORMAL', 'HARD'], def: 'off', desc: 'DEFAULT: the original levels. NORMAL: foes keep up with your team\'s average level. HARD: with your top level.' },
    { key: 'layout', label: 'SCREEN LAYOUT', vals: ['auto', 'phone', 'fold', 'landscape'], labels: ['AUTO', 'PHONE', 'FOLD/TABLET', 'LANDSCAPE'], def: 'auto', desc: 'Touch screens. PHONE: controls beside the screen in landscape. FOLD/TABLET: screen on top, controls below. LANDSCAPE: folds and tablets play sideways too. AUTO picks by screen shape.' },
    { key: 'easyEscape', label: 'ALWAYS ESCAPE', ...ON_OFF, def: true, desc: 'RUN always works in wild battles.' },
    { key: 'battleAnim', label: 'BATTLE ANIMATIONS', ...ON_OFF, def: true, desc: 'Show attack animations.' },
    { cat: 'EXPLORING' },
    { key: 'alwaysRun', label: 'ALWAYS RUN', ...ON_OFF, def: false, desc: 'Run without holding B. (When on, hold B to walk.)' },
    { key: 'fastBike', label: 'FAST BIKE', ...ON_OFF, def: true, desc: 'The BICYCLE rides faster.' },
    { key: 'easyHM', label: 'HMs WITHOUT TEACHING', ...ON_OFF, def: true, desc: 'Own the HM + its BADGE to use CUT, SURF, STRENGTH, FLASH or FLY. No POKéMON has to learn it.' },
    { key: 'repelPrompt', label: 'REPEL REMINDER', ...ON_OFF, def: true, desc: 'When a REPEL wears off, offers to use another one.' },
    { key: 'noEncounters', label: 'WILD ENCOUNTERS', vals: [false, true], labels: ['ON', 'OFF'], def: false, desc: 'Turn off wild POKéMON in grass, caves and water. (Fishing and the SAFARI ZONE still work.)' },
    { key: 'follower', label: 'WALKING PARTNER', vals: [true, false], labels: ['ON', 'OFF'], def: true, loose: true, desc: 'Your lead POKéMON walks behind you.' },
    { key: 'dayNight', label: 'DAY/NIGHT', vals: [true, false], labels: ['ON', 'OFF'], def: true, loose: true, desc: 'The sky follows your clock.' },
    { cat: 'TEXT & SOUND' },
    { key: 'textSpeed', label: 'TEXT SPEED', vals: [1, 2, 3], labels: ['SLOW', 'MID', 'FAST'], def: 3, desc: 'How fast text types out.' },
    { key: 'holdSkip', label: 'HOLD A TO SKIP', ...ON_OFF, def: true, desc: 'Hold A to race through text. Questions still wait for a press.' },
    { key: 'mute', label: 'SOUND', vals: [false, true], labels: ['ON', 'OFF'], def: false, desc: 'Music and sound effects.' },
    { cat: 'POKéMON & ITEMS' },
    { key: 'pcAnywhere', label: 'PC IN START MENU', ...ON_OFF, def: true, desc: 'Open the PC from the START menu anywhere.' },
    { key: 'bigBag', label: 'UNLIMITED BAG', ...ON_OFF, def: true, desc: 'The BAG holds any number of item kinds (normally 20). SORT BAG is in the item list.' },
    { key: 'tradeEvo', label: 'TRADE EVOLUTIONS', ...ON_OFF, def: true, desc: 'KADABRA, MACHOKE, GRAVELER and HAUNTER evolve at Lv 37. No trade needed.' },
    { cat: 'SAVING' },
    { key: 'autosave', label: 'AUTOSAVE', ...ON_OFF, def: true, desc: 'Saves when you enter a town or city from a route. Starts after your first manual SAVE.' },
    { cat: 'LEVY ST.' },
    { link: 'updates', label: 'GET UPDATES', desc: 'Occasional emails from Levy St. on AI x gaming x consumer. Opens the sign-up box.' },
    { link: 'guides', label: 'GUIDES', desc: 'POKéMON RED guides, POKéDEX and maps (opens the site).' },
    { link: 'mail', label: 'CONTACT', desc: 'Email hello@levystreet.com.' },
    { link: 'github', label: 'GITHUB', desc: 'The source code on GitHub.' },
    { done: true, label: 'DONE', desc: 'Back to the game. Your settings are saved with your game.' },
  ];
  const BY = {}; for (const o of OPTS) if (o.key) BY[o.key] = o;

  function prefs() { try { return JSON.parse(localStorage.getItem(PREFS) || '{}') || {}; } catch (e) { return {}; } }
  function savePrefs() {
    const O = G.state && G.state.options; if (!O) return;
    const out = {}; for (const o of OPTS) if (o.key && !o.ext && O[o.key] !== undefined) out[o.key] = O[o.key];
    try { localStorage.setItem(PREFS, JSON.stringify(out)); } catch (e) {}
  }
  function get(k) {
    const o = BY[k];
    if (o && o.locked) return o.def;
    if (o && o.ext) { const ab = AB(); return ab ? !!ab.on : o.def; }
    const O = G.state && G.state.options, v = O ? O[k] : undefined;
    if (v !== undefined) return o && o.loose ? v !== false : v;
    return o ? o.def : undefined;
  }
  function set(k, v) {
    const o = BY[k];
    if (o && o.locked) return;
    if (o && o.ext) { const ab = AB(); if (ab) ab.set(v); return; }
    if (!G.state) return;
    G.state.options = G.state.options || {};
    G.state.options[k] = v;
    if (k === 'textSpeed') G.textSpeed = v;
    if (k === 'mute' && G.audio && G.audio.setMute) G.audio.setMute(v);
    savePrefs();
    if (k === 'layout' && G.relayout) G.relayout();
  }
  // every option filled in: new games take the last settings used; older saves get this round's defaults once
  function fill(S, migrate) {
    S.options = S.options || {};
    const O = S.options, pr = prefs();
    if (migrate && !O.qolv) { // a save from before SETTINGS: the two old defaults that this round changes
      if (O.textSpeed === 2 || O.textSpeed === undefined) O.textSpeed = pr.textSpeed || 3;
      if (O.battleStyle === 'shift' || O.battleStyle === undefined) O.battleStyle = pr.battleStyle || 'set';
    }
    for (const o of OPTS) if (o.key && !o.ext && O[o.key] === undefined) O[o.key] = pr[o.key] !== undefined ? pr[o.key] : o.def;
    // LEVEL SCALING keeps ed1's saved values: off = DEFAULT, mild = NORMAL, full = HARD; anything else falls back to DEFAULT
    const LS = { off: 'off', mild: 'mild', full: 'full', default: 'off', normal: 'mild', hard: 'full' }, ls = v => LS[String(v || '').toLowerCase()];
    O.levelScale = ls(O.levelScale) || ls(pr.levelScale) || 'off';
    if (!['auto', 'phone', 'fold', 'landscape'].includes(O.layout)) O.layout = ['auto', 'phone', 'fold', 'landscape'].includes(pr.layout) ? pr.layout : 'auto';
    O.qolv = 1;
    return S;
  }
  const origNewState = G.newState;
  G.newState = function () { return fill(origNewState.apply(this, arguments), false); };
  const origLoad = G.loadSave;
  G.loadSave = function () { const st = origLoad.apply(this, arguments); if (st) { st.everSaved = true; fill(st, true); } return st; };
  const origSave = G.saveGame;
  G.saveGame = function () { if (G.state) G.state.everSaved = true; return origSave.apply(this, arguments); };
  const origStart = G.startGame;
  G.startGame = function (st) {
    const ow = origStart.apply(this, arguments);
    fill(G.state, true);
    G.textSpeed = G.state.options.textSpeed || 3;
    if (G.audio && G.audio.setMute) G.audio.setMute(!!G.state.options.mute);
    return ow;
  };

  // ---------------- small helpers the game calls ----------------
  const hasBadge = b => !!(G.state && G.state.badges.includes(b));
  const BADGE_FOR = { CUT: 'CASCADEBADGE', FLY: 'THUNDERBADGE', SURF: 'SOULBADGE', STRENGTH: 'RAINBOWBADGE', FLASH: 'BOULDERBADGE' };
  // a party POKéMON to "use" an HM nobody knows: one that could learn it, else the lead
  function hmMon(mv) {
    if (!get('easyHM') || !G.state || !G.bag || !G.bag.has('HM_' + mv)) return null;
    const P2 = G.state.party;
    return P2.find(m => m.hp > 0 && m.canLearnTM && m.canLearnTM(mv)) || P2.find(m => m.hp > 0) || P2[0] || null;
  }
  const knows = mv => G.state.party.find(m => m.moves.some(x => x.id === mv));
  const canUse = mv => !!G.state && hasBadge(BADGE_FOR[mv]) && !!(knows(mv) || hmMon(mv));
  const inBattle = () => { const t = G.engine.top(); return !!(t && G.BattleScene && t instanceof G.BattleScene); };
  const battleTop = () => { const t = G.engine.top(); return t && G.BattleScene && t instanceof G.BattleScene ? t : null; };

  const Q = G.qol = {
    OPTS, get, set, hmMon, canUse, prefs,
    holdSkip: () => get('holdSkip'),
    barMul: () => { const v = get('hpBars'); return v === 'instant' ? 999 : v === 'fast' ? 3 : 1; },
    walkSpeed(ow, I) {
      if (ow.biking) return get('fastBike') ? 4 : 3;
      if (ow.surfing) return 1;
      const run = get('alwaysRun') ? !I.down.b : I.down.b;
      return run ? 2 : 1;
    },
    canFly: () => !!(G.state && G.ow && G.ow.map && G.ow.map.outdoor && canUse('FLY') && G.flyMenu && G.doFly),
    // how a move does against the current foe: { mult, word, col } (null for status moves)
    moveEffect(b, id) {
      const md = G.DATA.moves[id]; if (!md || !b || !b.e) return null;
      const t = md.type === 'NORMAL_CONF' ? 'NORMAL' : md.type;
      const mult = G.typeMult(t, b.types(b.e));
      if (mult === 0) return { mult, word: 'NO EFFECT', col: '#8a8aa0' };
      if (!(md.power > 1)) return null; // status and fixed-damage moves: no matchup to show (immunities still say NO EFFECT)
      if (mult > 1) return { mult, word: mult >= 4 ? 'SUPER X4' : 'SUPER EFF.', col: '#1f8a44' };
      if (mult < 1) return { mult, word: mult <= 0.25 ? 'WEAK X1/4' : 'NOT VERY', col: '#c8601c' };
      return { mult, word: '', col: null };
    },
    drawMoveInfo(s, b, mv, md) {
      const tc = hex(G.TYPE_COL[md.type] || '#888');
      G.ui.text(s, 'PP', 229, 140);
      const pp = mv.pp + '/' + mv.max;
      G.ui.text(s, pp, 307 - F.measure(pp), 140, mv.pp === 0 ? hex('#d04040') : undefined);
      s.rect(228, 154, 40, 10, P.outline); s.rect(229, 155, 38, 8, tc);
      const tn = G.typeName(md.type);
      F.drawSmall(s, tn, 248 - (F.measureSmall(tn) >> 1), 156, P.white, G.gfx.shade(tc, -0.5));
      const pw = md.power > 1 ? String(md.power) : '---';
      F.drawSmall(s, 'POW', 272, 156, hex('#7a7a90')); F.drawSmall(s, pw, 307 - F.measureSmall(pw), 156, INK);
      const ac = md.effect === 'SWIFT' ? '---' : md.acc + '%';
      F.drawSmall(s, 'ACC', 229, 167, hex('#7a7a90')); F.drawSmall(s, ac, 245, 167, INK);
      const ef = Q.moveEffect(b, mv.id);
      if (ef && ef.word) F.drawSmall(s, ef.word, 307 - F.measureSmall(ef.word), 167, hex(ef.col));
    },
  };

  // ---------------- Gen 1 bug fixes ----------------
  // GHOST moves were meant to hit PSYCHIC POKéMON super-effectively; Red's chart has 0x (LICK did nothing to them).
  // Focus Energy (x4 crit rate) and the 1/256 miss on sure-hit moves are already fixed in src/game/battle.js.
  for (const row of G.DATA.typeChart) if (row[0] === 'GHOST' && row[1] === 'PSYCHIC_TYPE') row[2] = 2;

  // ---------------- trade evolutions by level ----------------
  const TRADE_LV = 37;
  const origEvo = G.Mon.prototype.evoByLevel;
  G.Mon.prototype.evoByLevel = function () {
    const r = origEvo.apply(this, arguments);
    if (r || !get('tradeEvo')) return r;
    const t = this.sp.evos.find(e => e.type === 'trade');
    return t && this.level >= TRADE_LV ? t.to : null;
  };
  Q.TRADE_LV = TRADE_LV;

  // ---------------- wild encounters: off switch + repel reminder ----------------
  const REPELS = ['REPEL', 'SUPER_REPEL', 'MAX_REPEL'];
  function* repelAgain(kinds) {
    yield* G.say('REPEL\'s effect wore off.');
    if (!(yield* G.ask('Use another REPEL?'))) return;
    let k = kinds[0];
    if (kinds.length > 1) {
      const r = yield* G.choose(kinds.map(x => G.itemName(x) + ' ×' + G.bag.count(x)).concat(['CANCEL']), { x: 150, y: 40, w: 164 });
      if (r < 0 || r >= kinds.length) return;
      k = kinds[r];
    }
    yield* G.fieldItems[k]({ say: t => G.say(t) });
  }
  const origCheck = G.encounters.check;
  G.encounters.check = function (map, x, y) {
    const S = G.state;
    if (get('noEncounters') && !/^SafariZone/.test(map.name)) return false;
    if (S.repel === 1 && get('repelPrompt') && G.DATA.wild[map.d.cnst] && G.fieldItems) {
      const kinds = REPELS.filter(k => G.bag.has(k));
      if (kinds.length) { S.repel = 0; G.spawnScript(repelAgain(kinds), 'repel'); return true; }
    }
    return origCheck.apply(this, arguments);
  };

  // ---------------- HMs without teaching: STRENGTH at a boulder, FLASH in dark caves ----------------
  const origTalk = G.talkTo;
  G.talkTo = function (a) {
    if (a && a.sprite === 'boulder' && G.ow && !G.ow.strength && hasBadge('RAINBOWBADGE')) {
      const m = knows('STRENGTH') || hmMon('STRENGTH');
      if (m) return (function* () {
        if (!(yield* G.ask('A big boulder. ' + m.name + ' could move it.\fUse STRENGTH?'))) return;
        G.ow.strength = true;
        yield* G.say(m.name + ' used STRENGTH.\f' + m.name + ' can move boulders.');
      })();
    }
    return origTalk.apply(this, arguments);
  };
  const isCity = n => !!n && /(Town|City|Island|Plateau)$/.test(n);
  Q.isCity = isCity;
  const origMapLoad = G.Overworld.prototype.load;
  G.Overworld.prototype.load = function (name) {
    const prev = this.map && this.map.name;
    const r = origMapLoad.apply(this, arguments);
    if (G.darkMap && G.darkMap(this.map) && !this.flashed && get('easyHM') && hasBadge('BOULDERBADGE')) {
      const m = knows('FLASH') || hmMon('FLASH');
      if (m) { this.flashed = true; G.spawnScript(G.say(m.name + ' used FLASH!\fThe cave lights up.'), 'flash'); }
    }
    // AUTOSAVE only fires on entering a town or city from a route or another non-town map (walking in, or FLY / a warp
    // from outside a town); leaving its own houses and shops, or moving between its streets, doesn't count
    const lastOut = Q.lastOutdoorMap !== undefined ? Q.lastOutdoorMap : (G.state && G.state.lastOutdoor) || null;
    if (this.map.outdoor) {
      if (prev && prev !== name && isCity(name) && !isCity(lastOut)) Q.pendingSave = true;
      Q.lastOutdoorMap = name;
    }
    // walking in the door of a POKéMON CENTER heals the whole party: no talking to the nurse needed
    if (prev && prev !== name && /Pokecenter$/.test(name) && !/Pokecenter$/.test(prev) && G.state && G.state.party.length) G.spawnScript(centerHeal(), 'center_heal');
    return r;
  };
  function centerHeal() {
    for (const m of G.state.party) m.healFull();
    const town = G.state.lastOutdoor, spot = G.BLACKOUT_SPOTS && G.BLACKOUT_SPOTS[town];
    if (spot) G.state.lastHealTown = { map: town, x: spot[0], y: spot[1] }; // a blackout brings you back here, as with the nurse
    Q.centerHeals = (Q.centerHeals || 0) + 1;
    return (function* () {
      for (let i = 0; i < 90 && (G.fadeLevel > 0 || (G.ow && G.ow.player && G.ow.player.moving)); i++) yield; // let the door fade finish
      G.music && G.music('heal', true);
      yield* G.say('Welcome! Your POKéMON were\nhealed to full health!');
    })();
  }
  Q.centerHeal = centerHeal;

  // ---------------- LEVEL SCALING (DEFAULT / NORMAL / HARD; values 'off' / 'mild' / 'full' as saved by ed1) ----------------
  // wild and trainer POKéMON keep up with the party, never below their normal level; link battles are never scaled
  function scaleTarget() {
    const mode = get('levelScale'), P2 = (G.state && G.state.party) || [];
    if (!mode || mode === 'off' || !P2.length || (G.autoBattle && G.autoBattle.sim)) return 0;
    const lv = P2.map(m => m.level);
    return mode === 'full' ? Math.max(...lv) : Math.round(lv.reduce((a, b) => a + b, 0) / lv.length);
  }
  // a POKéMON scaled up past its evolution level shows up evolved (level evolutions only)
  function grownSpecies(sp, lv) {
    for (let k = 0; k < 3; k++) {
      const d = G.DATA.species[sp], e = d && (d.evos || []).find(x => x.type === 'level' && lv >= x.level && G.DATA.species[x.to]);
      if (!e) break; sp = e.to;
    }
    return sp;
  }
  // wild: NORMAL lands 1-3 under the team's average, HARD 0-2 under its top level
  function scaleWild(sp, lv, rand) {
    const t = scaleTarget(); if (!t) return [sp, lv];
    const r = rand || Math.random, full = get('levelScale') === 'full';
    const want = t - (full ? Math.floor(r() * 3) : 1 + Math.floor(r() * 3));
    const nl = Math.min(100, Math.max(lv, want));
    return [nl > lv ? grownSpecies(sp, nl) : sp, nl];
  }
  // trainers: the whole team moves up together so the ace stays on top (NORMAL: ace at your average, HARD: ace at your top level + 1)
  function scaleParty(list) {
    const t = scaleTarget(); if (!t || !list.length) return list;
    const top = Math.max(...list.map(([lv]) => lv)), shift = Math.max(0, t + (get('levelScale') === 'full' ? 1 : 0) - top);
    if (!shift) return list;
    return list.map(([lv, sp]) => { const nl = Math.min(100, lv + shift); return [nl, grownSpecies(sp, nl)]; });
  }
  Object.assign(Q, { scaleTarget, scaleWild, scaleParty, grownSpecies });
  {
    const oWild = G.startWildBattle;
    G.startWildBattle = function* (species, level, opts) {
      if (!(opts && (opts.noScale || opts.pvp))) [species, level] = scaleWild(species, level);
      return yield* oWild.call(this, species, level, opts);
    };
  }

  // ---------------- the MOVE MANIAC (Viridian City POKéMON CENTER): remember or forget moves ----------------
  const TUTOR_ID = 'QOL_MOVE_MANIAC';
  const vpc = G.MAPDATA && G.MAPDATA.maps.ViridianPokecenter;
  if (vpc && !vpc.objs.some(o => o.id === TUTOR_ID)) vpc.objs.push({ id: TUTOR_ID, x: 1, y: 4, sprite: 'scientist', move: 'STAY', dir: 'RIGHT', text: '', textLabel: '' });
  // a question that stays on screen while its menu is open
  function* askList(q, items, opts) {
    yield* G.say(q, { noWait: true });
    const bg = new G.ui.StaticBox(q); G.engine.push(bg);
    try { return yield* G.choose(items, opts); } finally { G.engine.pop(bg); }
  }
  function rememberable(m) {
    const sp = m.sp, out = [];
    for (const mv of (sp.moves1 || []).concat((sp.learn || []).filter(([lv]) => lv <= m.level).map(([, mv]) => mv)))
      if (G.DATA.moves[mv] && !out.includes(mv) && !m.moves.some(x => x.id === mv)) out.push(mv);
    return out;
  }
  function* moveManiac() {
    yield* G.say('Hi! I\'m the MOVE MANIAC!\fI can help a POKéMON REMEMBER a move it learned before, or FORGET a move, even an HM.\fIt\'s free!');
    for (;;) {
      const r = yield* askList('What can I do for you?', ['REMEMBER', 'FORGET', 'NO THANKS'], { x: 196, y: 40, w: 118 });
      if (r < 0 || r === 2) { yield* G.say('Come back any time!'); return; }
      const i = yield* G.partyScreen({ msg: r === 0 ? 'Remember a move: which POKéMON?' : 'Forget a move: which POKéMON?', pick: function* () { return true; } });
      if (i < 0 || !G.state.party[i]) continue;
      const m = G.state.party[i];
      if (r === 0) {
        const list = rememberable(m);
        if (!list.length) { yield* G.say(m.name + ' has no moves to remember right now.'); continue; }
        const k = yield* askList('Which move should ' + m.name + ' remember?', list.map(G.moveName).concat(['CANCEL']), { x: 150, y: 4, w: 164 });
        if (k < 0 || k >= list.length) continue;
        yield* G.learnMoveFlow(m, list[k]);
      } else {
        if (m.moves.length <= 1) { yield* G.say(m.name + ' only knows one move. It can\'t forget it!'); continue; }
        const k = yield* askList('Which move should ' + m.name + ' forget?', m.moves.map(x => G.moveName(x.id)).concat(['CANCEL']), { x: 150, y: 20, w: 164 });
        if (k < 0 || k >= m.moves.length) continue;
        const nm = G.moveName(m.moves[k].id);
        if (!(yield* G.ask('Make ' + m.name + ' forget ' + nm + '?'))) continue;
        m.moves.splice(k, 1);
        G.sfx && G.sfx('learn');
        yield* G.say('1, 2 and... Poof!\f' + m.name + ' forgot ' + nm + '!');
      }
    }
  }
  const origScriptTalk = G.scripts.talk;
  G.scripts.talk = function (map, a) {
    if (a && a.obj && a.obj.id === TUTOR_ID) return moveManiac();
    return origScriptTalk.apply(this, arguments);
  };
  Q.moveManiac = moveManiac; Q.rememberable = rememberable;

  // ---------------- autosave ----------------
  // only on entering a town or city (see the map-load hook above); battles no longer autosave. The save happens on the
  // next calm frame (no script, menu, walk or fade), checked from preStep: no timer.
  let savedT = 0;
  function trySave() {
    if (!Q.pendingSave) return;
    const S = G.state, ow = G.ow;
    if (!S || !ow || !get('autosave') || !S.everSaved || G.autoBattle && G.autoBattle.sim) { if (!get('autosave') || (S && !S.everSaved)) Q.pendingSave = false; return; }
    if (G.engine.top() !== ow || G.scriptRunning || ow.locks > 0 || ow.player.moving || G.fadeLevel > 0) return; // only when the world is calm
    Q.pendingSave = false;
    if (G.saveGame()) { savedT = 100; Q.lastAutosave = Date.now(); }
  }

  // ---------------- battle fast-forward ----------------
  const FF = { x: 236, y: 3, w: 34, h: 11 };
  Q.FF = FF;
  G.timeScale = function () {
    const sc = battleTop();
    if (!sc || (G.autoBattle && G.autoBattle.sim)) return 1;
    return get('battleSpeed') || 1;
  };
  function cycleSpeed() { const v = get('battleSpeed') || 1; set('battleSpeed', v % 3 + 1); G.sfx && G.sfx('cursor'); }
  Q.cycleSpeed = cycleSpeed;

  const prevPre = G.preStep;
  G.preStep = function () {
    if (prevPre) prevPre();
    trySave();
    if (savedT > 0) savedT--;
    const sc = battleTop();
    if (sc && sc.b && !(G.autoBattle && G.autoBattle.sim)) {
      const I = G.input, Pt = G.pointer;
      if (Pt && Pt.pressed && Pt.inside && Pt.in(FF.x, FF.y, FF.w, FF.h)) { Pt.consume && Pt.consume(); cycleSpeed(); }
      else if (I.pressed.start) { I.pressed.start = false; cycleSpeed(); }
    }
  };
  const prevPost = G.postDraw;
  G.postDraw = function (s) {
    if (prevPost) prevPost(s);
    const sc = G.engine.scenes.find(x => G.BattleScene && x instanceof G.BattleScene);
    if (sc && sc.b && !(G.autoBattle && G.autoBattle.sim) && G.fadeLevel < 1) {
      const v = get('battleSpeed') || 1, on = v > 1, R = FF;
      const bg = on ? hex('#e8a030') : hex('#4a4e62'), fg = P.white;
      s.rect(R.x + 1, R.y, R.w - 2, R.h, P.outline); s.rect(R.x, R.y + 1, R.w, R.h - 2, P.outline);
      s.rect(R.x + 1, R.y + 1, R.w - 2, R.h - 2, bg);
      for (let k = 0; k < 2; k++) for (let j = 0; j < 7; j++) { const w = 3 - Math.abs(j - 3); for (let i = 0; i <= w; i++) s.pset(R.x + 4 + k * 5 + i, R.y + 2 + j, fg); }
      F.drawSmall(s, v + 'X', R.x + 17, R.y + 3, fg);
    }
    if (savedT > 0 && G.engine.top() === G.ow) {
      const a = Math.min(1, savedT / 20), x = 320 - 60, y = 180 - 18 + Math.round((1 - a) * 18);
      G.ui.frame(s, x, y, 56, 16, 'green');
      F.drawSmall(s, 'SAVED', x + 18, y + 6, INK);
      G.drawBall && G.drawBall(s, x + 10, y + 8, 'POKE_BALL', 0);
    }
  };
  // a browser keyboard shortcut too: F toggles battle speed
  if (!window.HEADLESS && typeof document !== 'undefined') document.addEventListener('keydown', e => { if ((e.key === 'f' || e.key === 'F') && battleTop() && !e.repeat) cycleSpeed(); });

  // ---------------- the SETTINGS screen ----------------
  const ROW_H = 14, LIST_Y = 26, ROWS = 7;
  class Settings {
    constructor() {
      this.opaque = true; this.t = 0; this.done = false;
      this.rows = OPTS;
      this.sel = OPTS.findIndex(o => o.key); this.top = 0;
    }
    valueOf(o) { const v = get(o.key); const i = o.vals.findIndex(x => x === v); return i < 0 ? 0 : i; }
    label(o) { return o.labels[this.valueOf(o)]; }
    cycle(o, dir) {
      if (!o.key) return;
      const i = this.valueOf(o), n = o.vals.length;
      set(o.key, o.vals[(i + (dir || 1) + n) % n]);
      G.sfx && G.sfx('cursor');
    }
    move(d) {
      let i = this.sel;
      do { i = (i + d + this.rows.length) % this.rows.length; } while (this.rows[i].cat);
      this.sel = i; G.sfx && G.sfx('cursor');
    }
    follow() {
      if (this.sel < this.top + 1) this.top = Math.max(0, this.sel - 1);
      if (this.sel > this.top + ROWS - 1) this.top = this.sel - ROWS + 1;
      this.top = Math.max(0, Math.min(this.top, this.rows.length - ROWS));
    }
    update(f) {
      this.t++; if (!f) return;
      const I = G.input, Pt = G.pointer, o = this.rows[this.sel];
      if (Pt && (Pt.moved || Pt.pressed) && Pt.inside) {
        let hit = -1;
        for (let k = 0; k < ROWS; k++) if (Pt.in(6, LIST_Y + k * ROW_H - 2, 308, ROW_H)) hit = this.top + k;
        if (hit >= 0 && this.rows[hit] && !this.rows[hit].cat) {
          if (Pt.pressed) { Pt.consume(); if (hit === this.sel) { if (this.rows[hit].done) { this.done = true; return; } if (this.rows[hit].link) { G.pageBar_open && G.pageBar_open(this.rows[hit].link); return; } this.cycle(this.rows[hit], 1); } else this.sel = hit; }
          else if (hit !== this.sel && Pt.moved) this.sel = hit;
        } else if (Pt.pressed) {
          // the scroll arrows
          if (Pt.in(140, LIST_Y - 12, 60, 12)) { Pt.consume(); this.top = Math.max(0, this.top - 3); }
          else if (Pt.in(140, LIST_Y + ROWS * ROW_H - 4, 60, 10)) { Pt.consume(); this.top = Math.min(this.rows.length - ROWS, this.top + 3); }
          else Pt.consume();
          return;
        }
      }
      if (I.repeat('up')) { this.move(-1); this.follow(); }
      if (I.repeat('down')) { this.move(1); this.follow(); }
      if (I.repeat('left')) this.cycle(o, -1);
      if (I.repeat('right')) this.cycle(o, 1);
      if (I.pressed.a) { if (o.done) { this.done = true; G.sfx && G.sfx('select'); return; } if (o.link) { G.sfx && G.sfx('select'); G.pageBar_open && G.pageBar_open(o.link); return; } this.cycle(o, 1); }
      if (I.pressed.b || I.pressed.start) { this.done = true; }
    }
    draw(s) {
      G.menuBg ? G.menuBg(s, '#6a9ae0', '#5a88d0', this.t) : s.clear(hex('#5a88d0'));
      G.ui.frame(s, 4, 2, 312, 134);
      G.ui.text(s, 'SETTINGS', 14, 8, hex('#c04040'));
      const hint = G.pointer && G.pointer.touch ? 'TAP A ROW, TAP AGAIN TO CHANGE' : 'A OR LEFT/RIGHT: CHANGE    B: BACK';
      F.drawSmall(s, hint, 306 - F.measureSmall(hint), 11, hex('#7a7a90'));
      for (let k = 0; k < ROWS; k++) {
        const i = this.top + k, o = this.rows[i]; if (!o) break;
        const y = LIST_Y + k * ROW_H;
        if (o.cat) { s.rect(12, y + 4, 296, 1, hex('#c8c4d8')); const w = F.measureSmall(o.cat) + 8; s.rect(16, y + 1, w, 7, hex('#fbfaf4')); F.drawSmall(s, o.cat, 20, y + 2, hex('#3a70c8')); continue; }
        if (i === this.sel) { s.rect(10, y - 2, 300, ROW_H, hex('#f8e8b0')); G.ui.cursor(s, 12, y, this.t); }
        G.ui.text(s, o.label, 24, y, o.done ? hex('#c04040') : undefined);
        if (o.key) {
          const v = this.label(o), w = F.measure(v), on = v === 'ON' || /x$/.test(v) && v !== '1x';
          const vx = 296 - w;
          G.ui.text(s, v, vx, y, v === 'OFF' ? hex('#8a8aa0') : on ? hex('#1f8a44') : undefined);
          if (i === this.sel) { arrow(s, vx - 9, y + 2, -1); arrow(s, 301, y + 2, 1); }
        }
      }
      const blink = Math.floor(this.t / 20) % 2;
      if (this.top > 0) F.draw(s, '▲', 166, LIST_Y - 12 + blink, hex('#d04a4a'));
      if (this.top + ROWS < this.rows.length) F.draw(s, '▼', 166, LIST_Y + ROWS * ROW_H - 3 - blink, hex('#d04a4a'));
      G.ui.frame(s, 4, 138, 312, 40, 'gray');
      const o = this.rows[this.sel];
      F.wrap(o.desc || '', 292).slice(0, 2).forEach((l, i) => G.ui.text(s, l, 12, 144 + i * 14));
    }
  }
  function arrow(s, x, y, d) { const c = hex('#c04040'); for (let j = 0; j < 7; j++) { const w = 3 - Math.abs(j - 3); for (let i = 0; i <= w; i++) s.pset(d > 0 ? x + i : x - i, y + j, c); } }
  G.SettingsScene = Settings;
  G.optionsMenu = function* () {
    if (G.state) fill(G.state, false);
    yield* G.engine.run(new Settings());
    savePrefs();
  };
})(window.G);
