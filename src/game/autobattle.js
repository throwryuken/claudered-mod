// AUTO battle: picks the tactically best attack each turn for the player's POKéMON (it never switches, uses items or
// runs). It reads the battle engine's own Gen 1 numbers: the damage formula, STAB, the type chart, stat stages on both
// sides, accuracy / evasion stages, crits, PP, status and badge boosts, then plays every move forward a few turns
// against the foe's expected damage and keeps the line that wins fastest while taking the least. Pure estimates: it
// never rolls the battle's random numbers, so it can't change how a battle plays out (or desync a link battle).
// Toggle: SELECT (C / Shift) on the FIGHT menu or the AUTO pill in the top-right corner; ?auto=1 turns it on.
// ?autosim=1 is a hands-free showcase loop of real battles with the pick and the reason on screen.
(function (G) {
  'use strict';
  const D = () => G.DATA;
  const STAGE = [25, 28, 33, 40, 50, 66, 100, 150, 200, 250, 300, 350, 400];
  const PHYSICAL = new Set(['NORMAL', 'FIGHTING', 'FLYING', 'POISON', 'GROUND', 'ROCK', 'BUG', 'GHOST', 'BIRD']);
  const HIGH_CRIT = new Set(['KARATE_CHOP', 'RAZOR_LEAF', 'CRABHAMMER', 'SLASH']);
  const LS_KEY = 'claudered_autobattle';
  const HORIZON = 10;
  const NOOP = new Set(['HAZE', 'SUBSTITUTE', 'DISABLE', 'MIMIC', 'TRANSFORM', 'CONVERSION', 'SPLASH', 'MIST', 'METRONOME', 'MIRROR_MOVE', 'BIDE']);
  const TYPE_NM = t => t === 'PSYCHIC_TYPE' ? 'PSYCHIC' : t;
  const clampSt = n => Math.max(-6, Math.min(6, n));

  const lsGet = () => { try { return localStorage.getItem(LS_KEY); } catch (e) { return null; } };
  const lsSet = v => { try { localStorage.setItem(LS_KEY, v); } catch (e) {} };

  // ---------------- a pure snapshot of one side ----------------
  function snap(b, side) {
    const m = b.mon(side), v = side.v, tr = v.transformed;
    return {
      isPlayer: side.isPlayer, lv: m.level, baseSpd: m.sp.spd, types: b.types(side),
      raw: { atk: tr ? tr.atk : m.atk, def: tr ? tr.def : m.def, spd: tr ? tr.spd : m.spd, spc: tr ? tr.spc : m.spc },
      st: Object.assign({}, v.st), hp: m.hp, maxhp: m.maxhp, status: m.status, toxic: v.toxic || 0,
      seeded: !!v.seeded, reflect: !!v.reflect, ls: !!v.lightScreen, focus: !!v.focus, mist: !!v.mist, sub: v.sub || 0,
      confused: v.confused || 0, invuln: !!v.invuln, sleepT: m.status === 'SLP' ? (m.sleep || 1) : 0,
      moves: b.moveList(side).map(x => ({ id: x.id, pp: x.pp, off: x.pp <= 0 || !!(v.disabled && v.disabled.move === x.id) })),
      badges: side.isPlayer && G.state && !b.o.noBadgeBoost ? G.state.badges || [] : [],
    };
  }
  function stat(s, k) {
    let val = Math.floor(s.raw[k] * STAGE[s.st[k] + 6] / 100);
    const bd = { atk: 'BOULDERBADGE', def: 'THUNDERBADGE', spd: 'SOULBADGE', spc: 'VOLCANOBADGE' }[k];
    if (bd && s.badges.includes(bd)) val = Math.floor(val * 9 / 8);
    if (k === 'spd' && s.status === 'PAR') val = Math.floor(val / 4);
    if (k === 'atk' && s.status === 'BRN') val = Math.floor(val / 2);
    return Math.max(1, val);
  }
  function hitChance(A, T, md) {
    if (md.effect === 'SWIFT') return 1;
    if (md.acc >= 100 && A.st.acc >= 0 && T.st.eva <= 0) return 1;
    let acc = Math.floor(md.acc * 255 / 100);
    acc = Math.floor(acc * STAGE[A.st.acc + 6] / 100);
    acc = Math.floor(acc * STAGE[6 - T.st.eva] / 100);
    return Math.min(255, acc) / 256;
  }
  // the engine's damage formula before the random roll (calcDamage in battle.js), crit or not
  function baseDmg(A, T, md, crit) {
    const type = md.type, physical = PHYSICAL.has(type);
    let L = A.lv; if (crit) L *= 2;
    let atk, def;
    if (crit) {
      atk = physical ? A.raw.atk : A.raw.spc; def = physical ? T.raw.def : T.raw.spc;
      if (physical && A.status === 'BRN') atk = Math.floor(atk / 2);
    } else {
      atk = stat(A, physical ? 'atk' : 'spc'); def = stat(T, physical ? 'def' : 'spc');
      if (physical && T.reflect) def *= 2;
      if (!physical && T.ls) def *= 2;
    }
    if (md.effect === 'EXPLODE') def = Math.max(1, Math.floor(def / 2));
    if (atk > 255 || def > 255) { atk = Math.max(1, Math.floor(atk / 4)); def = Math.max(1, Math.floor(def / 4)); }
    let d = Math.floor(Math.floor(Math.floor(2 * L / 5 + 2) * md.power * atk / def) / 50);
    d = Math.min(997, d) + 2;
    if (A.types.includes(type)) d = Math.floor(d * 1.5);
    d = Math.floor(d * G.typeMult(type, T.types));
    return d;
  }
  const critP = (A, md) => { let c = Math.floor(A.baseSpd / 2); if (HIGH_CRIT.has(md.id)) c *= 8; if (A.focus) c *= 4; return Math.min(255, c) / 256; };
  // per-roll damage values (217..255 out of 255) for one hit
  const rolls = d => { const out = []; for (let r = 217; r <= 255; r++) out.push(d > 1 ? Math.floor(d * r / 255) : d); return out; };
  const HITS = { TWO_TO_FIVE_ATTACKS: [[2, 3 / 8], [3, 3 / 8], [4, 1 / 8], [5, 1 / 8]], ATTACK_TWICE: [[2, 1]], TWINEEDLE: [[2, 1]] };

  // what one use of a damaging move does: { exp: expected damage (incl. accuracy), pKO: chance it KOs a target at hp,
  // acc, mult (type multiplier), fixed }
  function attackInfo(A, T, md, hp) {
    const e = md.effect, mult = G.typeMult(md.type, T.types);
    const out = { exp: 0, pKO: 0, acc: 0, mult, dmg: 0 };
    if (e === 'DREAM_EATER' && T.status !== 'SLP') return out;
    if (mult === 0 && e !== 'SPECIAL_DAMAGE' && e !== 'SUPER_FANG') return out;
    const acc = hitChance(A, T, md); out.acc = acc;
    if (e === 'OHKO') { if (stat(A, 'spd') < stat(T, 'spd')) return out; out.exp = acc * hp; out.pKO = acc; out.dmg = hp; return out; }
    let fixed = null;
    if (e === 'SPECIAL_DAMAGE') fixed = md.id === 'SONICBOOM' ? 20 : md.id === 'DRAGON_RAGE' ? 40 : md.id === 'PSYWAVE' ? Math.max(1, Math.floor(A.lv * 0.75)) : A.lv;
    if (e === 'SUPER_FANG') fixed = Math.max(1, Math.floor(hp / 2));
    if (fixed !== null) { out.dmg = fixed; out.exp = acc * Math.min(fixed, hp); out.pKO = fixed >= hp ? acc : 0; out.fixed = true; return out; }
    const pc = critP(A, md), nc = rolls(Math.max(1, baseDmg(A, T, md, false))), cr = rolls(Math.max(1, baseDmg(A, T, md, true)));
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    const per = (1 - pc) * avg(nc) + pc * avg(cr);
    const hits = HITS[e] || [[1, 1]];
    let exp = 0, pKO = 0;
    for (const [n, w] of hits) {
      exp += w * Math.min(hp, per * n);
      // KO chance: n hits each rolled independently is close to n x the same roll for this purpose
      const ko = a => a.filter(x => x * n >= hp).length / a.length;
      pKO += w * ((1 - pc) * ko(nc) + pc * ko(cr));
    }
    out.dmg = per * hits.reduce((a, [n, w]) => a + n * w, 0);
    out.exp = acc * exp; out.pKO = acc * pKO;
    return out;
  }

  // the foe's expected damage to us per turn: the wild/trainer AI picks fairly loosely, so blend its average usable
  // move with its best one (status moves count as 0)
  function threat(E, P) {
    const ms = E.moves.filter(x => !x.off);
    if (!ms.length) return attackInfo(E, P, D().moves.STRUGGLE, P.hp).exp;
    let sum = 0, max = 0;
    for (const x of ms) {
      const md = D().moves[x.id]; if (!md) continue;
      let d = 0;
      if (md.power > 0 || md.effect === 'SPECIAL_DAMAGE' || md.effect === 'SUPER_FANG') {
        d = attackInfo(E, P, md, Math.max(1, P.hp)).exp;
        if (md.effect === 'CHARGE' || md.effect === 'FLY' || md.effect === 'HYPER_BEAM') d /= 2;
        if (md.effect === 'OHKO') d *= 0.6;
      }
      sum += d; if (d > max) max = d;
    }
    return 0.5 * (sum / ms.length) + 0.5 * max;
  }

  // the best plain attack from a state (used for every turn after the first in a line)
  function bestAttack(P, E) {
    let best = null;
    for (const x of P.moves) {
      if (x.off || x.pp <= 0) continue;
      const md = D().moves[x.id]; if (!md || !isDamaging(md) || md.effect === 'EXPLODE') continue;
      const a = attackInfo(P, E, md, Math.max(1, E.hp));
      let v = a.exp;
      if (md.effect === 'CHARGE' || md.effect === 'FLY' || (md.effect === 'HYPER_BEAM' && a.pKO < 0.5)) v /= 2;
      if (!best || v > best.v) best = { id: x.id, v, a, md };
    }
    if (!best) { const md = D().moves.STRUGGLE; const a = attackInfo(P, E, md, Math.max(1, E.hp)); best = { id: 'STRUGGLE', v: a.exp, a, md }; }
    return best;
  }
  const isDamaging = md => md.power > 0 || ['SPECIAL_DAMAGE', 'OHKO', 'SUPER_FANG'].includes(md.effect);
  const clone = s => Object.assign({}, s, { st: Object.assign({}, s.st), moves: s.moves.map(x => Object.assign({}, x)) });

  // end-of-turn damage (poison / burn / toxic / leech seed) on side s, healing other
  function residual(s, o) {
    if (s.hp <= 0) return;
    if (s.status === 'PSN' || s.status === 'BRN') { const d = Math.max(1, Math.floor(s.maxhp / 16)) * (s.toxic > 0 ? s.toxic++ : 1); s.hp -= d; }
    if (s.seeded && s.hp > 0) { const d = Math.min(s.hp, Math.max(1, Math.floor(s.maxhp / 16)) * Math.max(1, s.toxic)); s.hp -= d; o.hp = Math.min(o.maxhp, o.hp + d); }
  }
  // how much of its turn the foe actually gets to use (sleep / paralysis / confusion)
  function foeActs(E) {
    let f = 1;
    if (E.status === 'FRZ') return 0;
    if (E.status === 'SLP') { if (--E.sleepT <= 0) E.status = null; return 0; } // the waking turn is lost too
    if (E.status === 'PAR') f *= 0.75;
    if (E.confused > 0) { E.confused--; f *= 0.5; }
    return f;
  }

  // play a line forward: our first action `first` (an action object), then our best attack every turn.
  // returns a score: KOs win big and faster is better; fainting loses big; otherwise HP balance.
  function playLine(P0, E0, first, pDamageScale) {
    const P = clone(P0), E = clone(E0);
    for (let turn = 1; turn <= HORIZON; turn++) {
      let act = turn === 1 ? first : null;
      if (P.charging) { act = { kind: 'hit', dmg: P.charging, md: null }; P.charging = 0; }
      else if (P.recharge) { act = { kind: 'none' }; P.recharge = false; }
      if (!act) {
        const ba = bestAttack(P, E);
        const sl = P.moves.find(x => x.id === ba.id); if (sl) sl.pp--;
        act = { kind: 'atk', md: ba.md, a: ba.a };
      }
      const pFirst = (act.md && act.md.id === 'QUICK_ATTACK') || stat(P, 'spd') >= stat(E, 'spd');
      const foeHit = () => {
        if (P.invuln) { P.invuln = false; return; }
        P.hp -= threat(E, P) * foeActs(E) * (E.trapped ? 0 : 1) * (pDamageScale || 1);
        E.trapped = false;
      };
      const mine = () => {
        if (P.status === 'PAR') { /* 25% full paralysis folded into the damage below */ }
        const pf = P.status === 'PAR' ? 0.75 : 1;
        if (act.kind === 'atk') {
          const md = act.md, a = attackInfo(P, E, md, Math.max(1, E.hp));
          if (md.effect === 'CHARGE' || md.effect === 'FLY') { P.charging = a.exp * pf; if (md.effect === 'FLY') P.invuln = true; return; }
          let d = a.exp * pf;
          if (E.invuln && md.effect !== 'SWIFT' && pFirst) d = 0;
          E.hp -= d;
          if (md.effect === 'RECOIL') P.hp -= d / 4;
          if (md.effect === 'DRAIN_HP' || md.effect === 'DREAM_EATER') P.hp = Math.min(P.maxhp, P.hp + d / 2);
          if (md.effect === 'EXPLODE') P.hp = 0;
          if (md.effect === 'HYPER_BEAM' && E.hp > 0) P.recharge = true;
          if (md.effect === 'TRAPPING' && pFirst) E.trapped = a.acc > 0.5;
        } else if (act.kind === 'apply') act.fn(P, E, pf);
      };
      if (pFirst) { mine(); if (E.hp <= 0) return 1000 - turn * 40 + 100 * P.hp / P.maxhp; if (P.hp <= 0) return -1000 + turn; foeHit(); }
      else { foeHit(); if (P.hp <= 0) return -1000 + turn * 20 + 100 * (1 - E.hp / E.maxhp); mine(); if (E.hp <= 0) return 1000 - turn * 40 + 100 * P.hp / P.maxhp; }
      if (P.hp <= 0) return -1000 + turn * 20 + 100 * (1 - Math.max(0, E.hp) / E.maxhp);
      residual(E, P); residual(P, E);
      if (E.hp <= 0) return 1000 - turn * 40 + 100 * Math.max(0, P.hp) / P.maxhp;
      if (P.hp <= 0) return -1000 + turn * 20;
    }
    return 200 * (1 - E.hp / E.maxhp) - 150 * (1 - P.hp / P.maxhp);
  }

  // ---------------- the decision ----------------
  // opt.catchMode: a wild foe we may want to catch; steer away from knocking it out (overkill) and toward the red zone
  function evaluate(b, opt) {
    const catchMode = !!(opt && opt.catchMode);
    const P = snap(b, b.p), E = snap(b, b.e);
    const mates = b.p.party.filter(m => m !== b.mon(b.p) && m.hp > 0).length;
    const cands = [];
    const avail = P.moves.map((x, slot) => ({ x, slot })).filter(o => !o.x.off && o.x.pp > 0);
    if (!avail.length) return { slot: 0, move: 'STRUGGLE', reason: 'No PP left, STRUGGLE', all: [] };
    const baseline = playLine(P, E, null);
    for (const { x, slot } of avail) {
      const md = D().moves[x.id]; if (!md) continue;
      const e = md.effect;
      let score, note = '', kind = 'atk', a = null, skip = '';
      const Pn = clone(P); Pn.moves[slot].pp--;
      if (isDamaging(md)) {
        a = attackInfo(P, E, md, Math.max(1, E.hp));
        if (a.acc === 0 && a.exp === 0) { skip = a.mult === 0 ? 'immune' : e === 'DREAM_EATER' ? 'awake' : 'slower'; score = -5000; }
        else if (e === 'EXPLODE') {
          // only worth it when it ends the battle our way, or when we'd lose this duel anyway and a teammate is left
          const pk = a.pKO, otherwise = playLine(Pn, E, null);
          score = pk > 0.8 && otherwise < 0 && mates > 0 ? 600 + pk * 100 : -3000;
          kind = 'boom';
        } else {
          // mixture: the KO lands this turn, or it doesn't (and leaves the foe a bit lower)
          const won = playLine(Pn, Object.assign(clone(E), { hp: 0.0001 }), { kind: 'atk', md, a });
          const pFirst = md.id === 'QUICK_ATTACK' || stat(P, 'spd') >= stat(E, 'spd');
          const ko = (e === 'CHARGE' || e === 'FLY') ? 0 : a.pKO;
          const noKO = playLine(Pn, E, { kind: 'atk', md, a: Object.assign({}, a, { exp: Math.min(a.exp, E.hp - 1) }) });
          score = ko > 0 ? ko * (pFirst ? 1000 - 40 + 100 * P.hp / P.maxhp : won) + (1 - ko) * noKO : noKO;
          // small credit for side effects the forward play doesn't model
          const side = { BURN_SIDE1: 0.1, BURN_SIDE2: 0.3, FREEZE_SIDE1: 0.1, PARALYZE_SIDE1: 0.1, PARALYZE_SIDE2: 0.3, POISON_SIDE1: 0.2, POISON_SIDE2: 0.4, FLINCH_SIDE2: 0.3 * (pFirst ? 1 : 0), FLINCH_SIDE1: 0.1 * (pFirst ? 1 : 0), CONFUSION_SIDE: 0.1, SPEED_DOWN_SIDE: 0.33, ATTACK_DOWN_SIDE: 0.33, DEFENSE_DOWN_SIDE: 0.33, SPECIAL_DOWN_SIDE: 0.33 }[e] || 0;
          score += side * 6 * a.acc;
          if (e === 'THRASH_PETAL_DANCE') score -= 15;
          if (e === 'RECOIL') score -= 3;
          if (e === 'OHKO') score -= 5; // prefer a surer line at equal value
          if (catchMode) {
            score -= a.pKO * 2500; // knocking it out loses the catch
            const left = E.hp - a.dmg;
            if (a.pKO < 0.25 && left > 0 && left * 5 <= E.maxhp) score += 400 * a.acc; // lands it in the red
          }
          score += a.acc * 4 + 10 * Math.min(1, a.exp / Math.max(1, E.hp)); // ties go to the surer, harder hit
        }
      } else {
        kind = 'status';
        const acc = hitChance(P, E, md);
        const already = msg => { skip = msg; score = -4000; };
        // a small cost per non-attacking turn that grows with each one in a row, so it never stalls in setup
        const streak = b.p.v.autoSetup || 0;
        const withProb = (p, fn) => { const yes = playLine(Pn, E, { kind: 'apply', fn }); return p * yes + (1 - p) * baseline - 6 - 12 * streak; };
        const st = (who, k, d) => (S, O, pf) => { const T = who === 'self' ? S : O; T.st[k] = clampSt(T.st[k] + d); };
        const blocked = E.mist || E.sub > 0;
        switch (e) {
          case 'ATTACK_UP1': case 'ATTACK_UP2': case 'DEFENSE_UP1': case 'DEFENSE_UP2': case 'SPEED_UP2': case 'SPECIAL_UP1': case 'SPECIAL_UP2': case 'EVASION_UP1': {
            const k = { ATTACK: 'atk', DEFENSE: 'def', SPEED: 'spd', SPECIAL: 'spc', EVASION: 'eva' }[e.split('_')[0]];
            if (P.st[k] >= 6) { already('maxed'); break; }
            score = withProb(1, st('self', k, e.endsWith('2') ? 2 : 1)); note = k; break;
          }
          case 'ATTACK_DOWN1': case 'DEFENSE_DOWN1': case 'DEFENSE_DOWN2': case 'SPEED_DOWN1': case 'ACCURACY_DOWN1': {
            const k = { ATTACK: 'atk', DEFENSE: 'def', SPEED: 'spd', ACCURACY: 'acc' }[e.split('_')[0]];
            if (blocked) { already('blocked'); break; }
            if (E.st[k] <= -6) { already('maxed'); break; }
            score = withProb(acc, st('foe', k, e.endsWith('2') ? -2 : -1)); note = k; break;
          }
          case 'SLEEP':
            if (E.status) { already('has status'); break; }
            score = withProb(acc, (S, O) => { O.status = 'SLP'; O.sleepT = 3; }); break;
          case 'PARALYZE':
            if (E.status) { already('has status'); break; }
            if (G.typeMult(md.type, E.types) === 0) { already('immune'); break; }
            score = withProb(acc, (S, O) => { O.status = 'PAR'; }); break;
          case 'POISON':
            if (E.status) { already('has status'); break; }
            if (E.types.includes('POISON')) { already('immune'); break; }
            score = withProb(acc, (S, O) => { O.status = 'PSN'; if (md.id === 'TOXIC') O.toxic = 1; }); break;
          case 'CONFUSION':
            if (E.confused || E.sub > 0) { already('confused'); break; }
            if (G.typeMult(md.type, E.types) === 0) { already('immune'); break; }
            score = withProb(acc, (S, O) => { O.confused = 3; }); break;
          case 'LEECH_SEED':
            if (E.seeded) { already('seeded'); break; }
            if (E.types.includes('GRASS')) { already('immune'); break; }
            score = withProb(acc, (S, O) => { O.seeded = true; }); break;
          case 'HEAL':
            if (P.hp >= P.maxhp) { already('full HP'); break; }
            score = withProb(1, (S) => { if (md.id === 'REST') { S.hp = S.maxhp; S.status = null; S.toxic = 0; S.recharge = true; } else S.hp = Math.min(S.maxhp, S.hp + Math.floor(S.maxhp / 2)); }); break;
          case 'REFLECT': if (P.reflect) { already('up'); break; } score = withProb(1, S => { S.reflect = true; }); break;
          case 'LIGHT_SCREEN': if (P.ls) { already('up'); break; } score = withProb(1, S => { S.ls = true; }); break;
          case 'FOCUS_ENERGY': if (P.focus) { already('up'); break; } score = withProb(1, S => { S.focus = true; }); break;
          case 'SWITCH_AND_TELEPORT': already('never runs'); score = -9000; break; // auto never leaves a battle
          default: score = withProb(0, () => {}) - 20; // moves the forward play can't value (HAZE, MIMIC, ...): last resort
        }
      }
      cands.push({ slot, id: x.id, md, score, kind, a, skip, note });
    }
    cands.sort((p, q) => q.score - p.score);
    let pick = cands[0];
    if (catchMode) { // every attack would knock it out: stop and let the player throw a ball
      const atk = cands.filter(c => c.kind === 'atk' && c.a && c.a.exp > 0);
      if (atk.length && atk.every(c => c.a.pKO / Math.max(0.01, c.a.acc) >= 0.5)) return { stop: 'allKO', all: cands }; // (if it hits)
    }
    if (catchMode && pick.kind === 'atk' && pick.a) {
      const left = E.hp - pick.a.dmg;
      if (pick.a.pKO < 0.25 && left > 0 && left * 5 <= E.maxhp) pick.catchNote = 'Weakens it into the red to catch';
      else if (cands.some(c => c !== pick && c.kind === 'atk' && c.a && c.a.pKO >= 0.5)) pick.catchNote = 'Holds back so it won\'t faint';
    }
    if (!pick || pick.score <= -9000) return null; // nothing but leaving the battle: let the player decide
    return { slot: pick.slot, move: pick.id, reason: explain(pick, cands, P, E, b), all: cands };
  }

  function explain(pick, cands, P, E, b) {
    const md = pick.md, name = G.moveName(pick.id);
    const notes = [];
    const immune = cands.find(c => c.skip === 'immune' && isDamaging(c.md));
    let lead = '';
    if (pick.kind === 'atk' && pick.a) {
      const a = pick.a;
      if (a.pKO >= 0.95) lead = 'Secures the KO';
      else if (a.pKO >= 0.3) lead = 'KO chance ' + Math.round(a.pKO * 100) + '%';
      else {
        const n = a.exp > 0 ? Math.ceil(E.hp / a.exp) : 0;
        lead = (a.mult > 1 ? 'Super effective' : a.mult < 1 && !a.fixed ? 'Best option' : 'Most damage') + (n > 0 && n < 10 ? ', ' + n + 'HKO' : '');
      }
    } else if (pick.kind === 'boom') lead = 'Trades for the KO';
    else {
      const e = md.effect;
      if (/_UP/.test(e)) lead = 'Sets up: ' + ({ atk: 'ATTACK', def: 'DEFENSE', spd: 'SPEED', spc: 'SPECIAL', eva: 'evasion' }[pick.note] || '') + (e.endsWith('2') ? ' +2' : ' +1');
      else if (/_DOWN/.test(e)) lead = 'Lowers foe ' + ({ atk: 'ATTACK', def: 'DEFENSE', spd: 'SPEED', acc: 'accuracy' }[pick.note] || '');
      else lead = { SLEEP: 'Puts foe to sleep', PARALYZE: 'Paralyze: foe loses turns', POISON: md.id === 'TOXIC' ? 'Badly poisons foe' : 'Poison chips foe', CONFUSION: 'Confuses foe', LEECH_SEED: 'Seeds foe to drain HP', HEAL: 'Heals up', REFLECT: 'Halves physical hits', LIGHT_SCREEN: 'Halves special hits', FOCUS_ENERGY: 'More crits' }[e] || 'Only option';
    }
    if (immune && immune.id !== pick.id) notes.push(TYPE_NM(immune.md.type) + ' immune');
    const outPP = P.moves.find(x => x.pp <= 0 && isDamaging(D().moves[x.id] || {}));
    if (outPP && !notes.length) notes.push(G.moveName(outPP.id) + ' out of PP');
    const resisted = cands.find(c => c.kind === 'atk' && c.a && c.a.mult > 0 && c.a.mult < 1 && c.md.power >= (md.power || 0) && c.id !== pick.id);
    if (resisted && !notes.length && pick.kind === 'atk' && pick.a && pick.a.mult >= 1) notes.push('avoids resisted ' + G.moveName(resisted.id));
    if (pick.catchNote) return pick.catchNote;
    return notes.length ? notes[0].charAt(0).toUpperCase() + notes[0].slice(1) + ', ' + (pick.kind === 'atk' ? 'using ' + name : lead.charAt(0).toLowerCase() + lead.slice(1)) : lead;
  }

  // ---------------- on / off + UI ----------------
  const AB = G.autoBattle = {
    on: lsGet() === '1',
    catch: (() => { try { return localStorage.getItem(LS_KEY + '_catch') !== '0'; } catch (e) { return true; } })(), // stop at red HP in wild battles
    sim: null, debug: null,
    evaluate,
    set(v) { AB.on = !!v; lsSet(AB.on ? '1' : '0'); if (G.state && G.state.options) G.state.options.autoBattle = AB.on; if (G.sfx) G.sfx(AB.on ? 'select' : 'cursor'); },
    toggle() { AB.set(!AB.on); },
    setCatch(v) { AB.catch = !!v; try { localStorage.setItem(LS_KEY + '_catch', AB.catch ? '1' : '0'); } catch (e) {} },
    // the AUTO pill / SELECT cycles OFF -> AUTO + CATCH (stops at red HP in wild battles) -> AUTO -> OFF
    cycle(b) {
      if (!AB.on) { AB.setCatch(true); AB.set(true); if (b) b.autoCatchDone = false; }
      else if (AB.catch) { AB.setCatch(false); if (G.sfx) G.sfx('cursor'); }
      else AB.set(false);
    },
    hasBalls() { return !!(G.state && G.state.bag.some(x => /BALL$/.test(x.id) && x.id !== 'SAFARI_BALL' && x.n > 0)); },
    // catch mode applies: a wild battle, a catchable foe, balls in the bag, and not already handed back this battle
    catching(b) { return AB.on && AB.catch && b.wild && !b.safari && !b.o.noCatch && !b.autoCatchDone && AB.hasBalls(); },
    bestBall() { const order = ['ULTRA_BALL', 'GREAT_BALL', 'POKE_BALL', 'MASTER_BALL']; return order.find(id => G.bag.count(id) > 0) || null; },
    usable(b) { return !!b && !b.safari && !b.o.pvp; },
    active(b) { return AB.on && AB.usable(b); },
    // battle text moves along on its own while AUTO runs
    flowing(sc) { return AB.on && sc && AB.usable(sc.b); },
    PILL: { x: 273, y: 3, w: 44, h: 11 },
    tapped() {
      const Pt = G.pointer, R = AB.PILL;
      if (Pt && Pt.pressed && Pt.inside && Pt.in(R.x, R.y, R.w, R.h)) { Pt.consume && Pt.consume(); return true; }
      return false;
    },
    // called from BattleScene.chooseAction: returns an action, or null to show the normal menu
    *turn(sc, b) {
      let r = null;
      const catching = AB.catching(b), E = b.mon(b.e);
      // catch mode: hand control back (once per battle) when the foe is in the red, before picking a move
      const handBack = function* (text) {
        b.autoCatchDone = true;
        sc.autoInfo = { move: 'STOP', reason: text, t: 0 };
        yield* sc.msg(text);
        sc.lastAction = 2; // the cursor waits on ITEM
        if (AB.sim) { const ball = AB.bestBall(); if (ball) return { type: 'item', item: ball }; } // the showcase throws for you
        return null;
      };
      if (catching && E.hp > 0 && G.inRedZone(E)) return yield* handBack(b.label(b.e) + ' is in the red! Any BALL will catch it now.');
      if (AB.debug) AB.debug.push({ catching, hp: E.hp, max: E.maxhp, balls: AB.hasBalls(), done: b.autoCatchDone });
      try { r = evaluate(b, { catchMode: catching }); } catch (e) { console.error(e); r = null; }
      if (r && r.stop) return yield* handBack('Any attack would knock out ' + b.label(b.e) + '! Catch it now?');
      if (!r) return null;
      const md = D().moves[r.move];
      b.p.v.autoSetup = md && !isDamaging(md) ? (b.p.v.autoSetup || 0) + 1 : 0;
      const name = G.moveName(r.move);
      sc.autoInfo = { move: name, reason: r.reason, t: 0 };
      // the pick and why, in the battle text box (two lines)
      sc.box = { lines: ['AUTO: ' + name + '!', G.font.wrap(r.reason, 286)[0] || ''], chars: 999, waiting: false };
      const wait = AB.sim ? 75 : 45;
      for (let i = 0; i < wait; i++) {
        yield;
        const I = G.input;
        if (AB.sim && AB.sim.skip) return { type: 'end' };
        if (!AB.sim && (I.pressed.b && i > 6)) { AB.set(false); return null; }
        if (!AB.sim && (AB.tapped() || I.pressed.select)) { AB.cycle(b); if (!AB.on) return null; if (!AB.catch && catching) break; }
        if (I.pressed.a && !AB.sim) break;
      }
      return { type: 'fight', slot: r.slot };
    },
    draw(s, sc) {
      if (!sc.b || !AB.usable(sc.b) || !sc.boxes || !sc.boxes.p) return;
      const F = G.font, R = AB.PILL, hex = G.gfx.hex;
      const on = AB.on;
      s.rect(R.x, R.y, R.w, R.h, hex('#1a1c2c'));
      s.rect(R.x + 1, R.y + 1, R.w - 2, R.h - 2, on ? hex('#2f9e5a') : hex('#4a4e6a'));
      const withBall = on && AB.catch, tw = F.measureSmall('AUTO') + (withBall ? 10 : 0), tx = R.x + Math.round((R.w - tw) / 2);
      F.drawSmall(s, 'AUTO', tx, R.y + 3, on ? hex('#f0fff0') : hex('#b8bcd8'));
      if (withBall) { // catch mode: a little POKé BALL (stops at red HP in wild battles)
        const bx = tx + tw - 3, by = R.y + 5;
        s.disc(bx, by, 3.5, hex('#1a1c2c')); s.disc(bx, by, 2.6, hex('#f8f8f8'));
        for (let yy = -3; yy <= 0; yy++) for (let xx = -3; xx <= 3; xx++) if (xx * xx + yy * yy <= 7) s.pset(bx + xx, by + yy, hex('#e04848'));
        s.rect(bx - 3, by, 7, 1, hex('#1a1c2c')); s.pset(bx, by, hex('#f8f8f8'));
      }
      if (AB.sim) { // showcase tally next to the pill
        const S = AB.sim, t = 'W ' + S.w + '  L ' + S.l + (S.title ? '   ' + S.title : '');
        const w = F.measure(t) + 12, x = R.x - 4 - w, y = 2;
        s.rect(x, y, w, 14, hex('#1a1c2c'));
        s.rect(x + 1, y + 1, w - 2, 12, hex('#40284a'));
        F.draw(s, t, x + 6, y + 1, hex('#ffffff'), hex('#1a1c2c'));
      }
    },
  };
  if (G.param && G.param('auto') === '1') AB.on = true;
  else if (typeof location !== 'undefined' && /[?&]auto=1(&|$)/.test(String(location.search || ''))) AB.on = true;
  if (typeof location !== 'undefined' && /[?&]auto=0(&|$)/.test(String(location.search || ''))) AB.on = false;

  // ---------------- ?autosim=1 showcase ----------------
  const SCENES = [
    { title: 'Type immunity', mon: ['PIKACHU', 30, ['THUNDERSHOCK', 'THUNDERBOLT', 'QUICK_ATTACK', 'SLAM']], foe: [['DIGLETT', 20]] },
    { title: 'Type matchup', mon: ['BULBASAUR', 16, ['TACKLE', 'VINE_WHIP', 'GROWL', 'LEECH_SEED']], foe: [['KOFFING', 14]] },
    { title: 'Setup', mon: ['SCYTHER', 36, ['QUICK_ATTACK', 'SWORDS_DANCE', 'LEER', 'WING_ATTACK']], foe: [['SNORLAX', 30, ['HEADBUTT', 'AMNESIA', 'REST', 'HARDEN']]] },
    { title: 'Sleep combo', mon: ['GENGAR', 34, ['HYPNOSIS', 'NIGHT_SHADE', 'DREAM_EATER', 'CONFUSE_RAY']], foe: [['NIDOKING', 32]] },
    { title: 'Trainer', mon: ['CHARIZARD', 42, ['FLAMETHROWER', 'SLASH', 'WING_ATTACK', 'GROWL']], foe: [['VILEPLUME', 34], ['POLIWHIRL', 34], ['MACHOKE', 34]], trainer: true },
    { title: 'Low PP', mon: ['SQUIRTLE', 18, ['TACKLE', 'WATER_GUN', 'BUBBLE', 'TAIL_WHIP']], pp: { WATER_GUN: 1 }, foe: [['CHARMANDER', 16]] },
    { title: 'Ghost', mon: ['ARCANINE', 34, ['BITE', 'TAKE_DOWN', 'EMBER', 'FLAMETHROWER']], foe: [['HAUNTER', 30]] },
    { title: '4x weakness', mon: ['VENUSAUR', 36, ['LEECH_SEED', 'RAZOR_LEAF', 'SLEEP_POWDER', 'GROWTH']], foe: [['GOLEM', 36]] },
    { title: 'Catch', catchMode: true, mon: ['CHARMANDER', 16, ['SCRATCH', 'EMBER', 'GROWL', 'LEER']], foe: [['PIDGEY', 12]] },
    { title: 'Legend', mon: ['MEWTWO', 60, ['PSYCHIC_M', 'SWIFT', 'RECOVER', 'AMNESIA']], foe: [['DRAGONITE', 58]] },
  ];
  AB.SCENES = SCENES;
  AB.runSim = function* (opts) {
    opts = opts || {};
    AB.on = true; // the sim doesn't touch the saved toggles
    const keepCatch = AB.catch;
    const S = AB.sim = { w: 0, l: 0, skip: false, title: '' };
    G.noEncounters = true;
    if (G.state && G.state.options) G.state.options.battleStyle = 'set';
    let i = opts.start || 0, n = 0;
    for (;;) {
      if (opts.limit && n >= opts.limit) break;
      const sc = SCENES[i % SCENES.length]; i++; n++;
      const [sp, lv, mv] = sc.mon;
      const me = new G.Mon(sp, lv, { moves: mv });
      if (sc.pp) for (const x of me.moves) if (sc.pp[x.id] !== undefined) x.pp = sc.pp[x.id];
      G.state.party = [me];
      const foes = sc.foe.map(([fs, fl, fm]) => new G.Mon(fs, fl, fm ? { moves: fm, ot: 'WILD' } : { ot: 'WILD' }));
      S.title = sc.title; S.skip = false;
      AB.catch = !!sc.catchMode;
      if (sc.catchMode) { if (G.bag.count('POKE_BALL') < 3) G.bag.add('POKE_BALL', 5); G.dexCaught && G.dexCaught(sc.foe[0][0]); }
      const o = sc.trainer
        ? { type: 'trainer', enemyParty: foes, trainer: { cls: 'COOLTRAINER_M', n: 1, displayName: 'COOLTRAINER', money: 0 }, trainerItems: [], noExp: true, noBlackout: true, noItems: true, transition: 'trainer' }
        : { type: 'wild', enemyParty: foes, noExp: true, noBlackout: true };
      const r = yield* G.runBattle(o);
      if (r === 'win' || r === 'caught') S.w++; else if (r === 'lose') S.l++;
      if (opts.onResult) opts.onResult(sc, r);
      for (let k = 0; k < 20; k++) yield;
    }
    AB.sim = null; AB.catch = keepCatch;
  };
  // tap / START anywhere during the sim skips to the next battle (picked up at the next AUTO decision)
  AB.simInput = function () {
    if (!AB.sim) return;
    const I = G.input, Pt = G.pointer;
    if (I.pressed.start || (Pt && Pt.pressed && Pt.inside)) AB.sim.skip = true;
  };
})(window.G);
