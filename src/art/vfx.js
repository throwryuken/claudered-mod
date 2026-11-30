// Battle visual effects: particles, beams, lightning, shockwaves and per-move animation recipes.
(function (G) {
  'use strict';
  const { hex, mix, shade, rgb } = G.gfx;
  const P = G.PAL;
  const W = G.engine.wait;
  const rand = (a, b) => a + Math.random() * (b - a);
  const C = s => hex(s);
  const WHITE = hex('#ffffff');

  function center(sc, k) { return k === 'e' ? { x: G.E_POS.x, y: G.E_POS.y - 28 } : { x: G.P_POS.x, y: G.P_POS.y - 34 }; }
  function other(k) { return k === 'e' ? 'p' : 'e'; }

  // ---------- particle system ----------
  function particle(sc, o) {
    const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 1, life: 30, age: 0, size: 1, shape: 'dot', cols: [WHITE], spin: 0, rot: 0 }, o);
    sc.fx.push({
      layer: o.layer,
      draw(s) {
        if (p.delay > 0) { p.delay--; return true; }
        p.age++;
        if (p.age > p.life) return false;
        p.vx = (p.vx + p.ax) * p.drag; p.vy = (p.vy + p.ay) * p.drag; p.x += p.vx; p.y += p.vy; p.rot += p.spin;
        if (p.onUpdate) p.onUpdate(p);
        const t = p.age / p.life;
        const c = p.cols[Math.min(p.cols.length - 1, Math.floor(t * p.cols.length))];
        const gl = p.glow !== undefined ? p.glow : GLOWY[p.shape];
        if (gl) { const r = p.size * 1.8 + 2; s.ellipseBlend(p.x, p.y, r, r, c, gl * (1 - t * 0.5)); }
        drawShape(s, p.shape, p.x, p.y, p.size * (p.grow ? 1 + t * p.grow : 1) * (p.shrink ? 1 - t * p.shrink : 1), c, p.rot, t);
        return true;
      },
    });
    return p;
  }
  const GLOWY = { flame: 0.28, spark: 0.3, star: 0.25, bubble: 0.12, shard: 0.2, note: 0.15 };
  function drawShape(s, shape, x, y, sz, c, rot, t) {
    x = Math.round(x); y = Math.round(y);
    switch (shape) {
      case 'dot': if (sz <= 1) s.pset(x, y, c); else s.disc(x, y, sz / 2, c); break;
      case 'spark': s.pset(x, y, c); s.pset(x + 1, y, c); s.pset(x - 1, y, c); s.pset(x, y + 1, c); s.pset(x, y - 1, c); s.pset(x, y, WHITE); break;
      case 'star': { const r = Math.max(2, sz); for (let i = -r; i <= r; i++) { s.pset(x + i, y, c); s.pset(x, y + i, c); } for (let i = -r / 2; i <= r / 2; i++) { s.pset(x + i, y + i, c); s.pset(x + i, y - i, c); } s.pset(x, y, WHITE); break; }
      case 'ring': s.circle(x, y, Math.max(1, sz), c); break;
      case 'bubble': { const r = Math.max(1.5, sz); s.circle(x, y, r, c); s.pset(Math.round(x - r * 0.4), Math.round(y - r * 0.4), WHITE); break; }
      case 'flame': { const r = Math.max(1.5, sz); for (let j = -r * 1.6; j <= r; j++) for (let i = -r; i <= r; i++) { const k = j < 0 ? (i * i) / (r * r) + (j * j) / (r * r * 2.6) : (i * i + j * j) / (r * r); if (k <= 1) s.pset(x + i, y + j, k < 0.3 ? hex('#fff8c0') : k < 0.65 ? hex('#f8c030') : c); } break; }
      case 'leaf': { const a = rot, L = Math.max(3, Math.round(sz * 1.6)); for (let i = -L; i <= L; i++) { const w = Math.round((1 - Math.abs(i) / (L + 0.5)) * L * 0.5); for (let j = -w; j <= w; j++) { const px = x + Math.round(i * Math.cos(a) - j * Math.sin(a)), py = y + Math.round(i * Math.sin(a) + j * Math.cos(a)); s.pset(px, py, j === 0 ? shade(c, -0.35) : (j < 0 ? shade(c, 0.15) : c)); } } break; }
      case 'snow': { const r = Math.max(1, Math.round(sz)); for (let i = -r; i <= r; i++) { s.pset(x + i, y, c); s.pset(x, y + i, c); } if (r > 1) { s.pset(x - 1, y - 1, c); s.pset(x + 1, y + 1, c); s.pset(x + 1, y - 1, c); s.pset(x - 1, y + 1, c); } s.pset(x, y, WHITE); break; }
      case 'rock': { const r = Math.max(2, sz); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = (i * i + j * j) / (r * r); if (d <= 1) s.pset(x + i, y + j, d > 0.6 ? shade(c, -0.35) : (i + j < -1 ? shade(c, 0.25) : c)); } break; }
      case 'note': { s.rect(x, y, 2, 2, c); s.vline(x + 1, y - 5, y, c); s.pset(x + 2, y - 5, c); s.pset(x + 3, y - 4, c); break; }
      case 'z': G.font.draw(s, 'Z', x, y, c, shade(c, -0.5)); break;
      case 'coin': s.disc(x, y, 2.5, hex('#f8d048')); s.pset(x - 1, y - 1, WHITE); s.pset(x + 1, y + 1, hex('#c89020')); break;
      case 'seed': s.disc(x, y, 1.6, hex('#8a5a2a')); s.pset(x - 1, y - 1, hex('#d8a060')); break;
      case 'needle': { const a = rot; for (let i = -3; i <= 3; i++) s.pset(x + Math.round(i * Math.cos(a)), y + Math.round(i * Math.sin(a)), i > 1 ? WHITE : c); break; }
      case 'bone': { const a = rot; for (let i = -4; i <= 4; i++) s.pset(x + Math.round(i * Math.cos(a)), y + Math.round(i * Math.sin(a)), hex('#f0e8d0')); for (const e of [-4, 4]) s.disc(x + Math.round(e * Math.cos(a)), y + Math.round(e * Math.sin(a)), 1.5, hex('#f0e8d0')); break; }
      case 'egg': s.ellipse(x, y, 3, 4, hex('#f8f0d8')); s.pset(x - 1, y - 2, WHITE); s.pset(x + 1, y + 1, hex('#d0c090')); break;
      case 'shard': { for (let j = -3; j <= 3; j++) { const w = 2 - Math.abs(j) * 0.6; for (let i = -w; i <= w; i++) s.pset(x + Math.round(i), y + j, j < 0 && i < 0 ? WHITE : c); } break; }
      case 'heart': ['.#.#.', '#####', '.###.', '..#..'].forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '#') s.pset(x - 2 + i, y - 2 + j, c); }); break;
    }
  }

  // ---------- primitives ----------
  function burst(sc, x, y, kind) {
    const cols = kind === 'capture' ? [hex('#ffffff'), hex('#ffc0f0'), hex('#f080d0')] : [hex('#ffffff'), hex('#fff0a0'), hex('#f8c040')];
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, v = rand(1.2, 2.6); particle(sc, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 0.9, life: 18, shape: i % 2 ? 'spark' : 'dot', size: 2, cols }); }
    particle(sc, { x, y, life: 14, shape: 'ring', size: 3, grow: 5, cols: [WHITE, cols[1]] });
  }
  function sparkle(s, x, y) { drawShape(s, 'star', x + rand(-8, 8), y + rand(-6, 6), 2, hex('#fff8a0')); }

  // ---------- recipes ----------
  const R = {}; // every recipe is defined in the premium sections below
  // move -> [recipe, arg]
  const MOVES = {
    POUND: ['hit'], KARATE_CHOP: ['cut'], DOUBLESLAP: ['hit'], COMET_PUNCH: ['punch'], MEGA_PUNCH: ['punch'], PAY_DAY: ['coins'],
    FIRE_PUNCH: ['punch', 'ember'], ICE_PUNCH: ['punch', 'icebeam'], THUNDERPUNCH: ['punch', 'thundershock'], SCRATCH: ['claw'], VICEGRIP: ['bite'],
    GUILLOTINE: ['bite'], RAZOR_WIND: ['wind'], SWORDS_DANCE: ['swords'], CUT: ['cut'], GUST: ['wind'], WING_ATTACK: ['wing'], WHIRLWIND: ['wind'],
    FLY: ['fly'], BIND: ['wrap'], SLAM: ['bighit'], VINE_WHIP: ['vinewhip'], STOMP: ['kick'], DOUBLE_KICK: ['kick'], MEGA_KICK: ['kick'], JUMP_KICK: ['kick'],
    ROLLING_KICK: ['kick'], SAND_ATTACK: ['sand'], HEADBUTT: ['bighit'], HORN_ATTACK: ['needles', 1], FURY_ATTACK: ['needles', 1], HORN_DRILL: ['needles', 3],
    TACKLE: ['hit'], BODY_SLAM: ['bighit'], WRAP: ['wrap'], TAKE_DOWN: ['bighit'], THRASH: ['bighit'], DOUBLE_EDGE: ['bighit'], TAIL_WHIP: ['tailwhip'],
    POISON_STING: ['poisonsting'], TWINEEDLE: ['needles', 2], PIN_MISSILE: ['needles', 3], LEER: ['leer'], BITE: ['bite'], GROWL: ['sound', '#ffffff'],
    ROAR: ['sound', '#ffe0a0'], SING: ['sing'], SUPERSONIC: ['sound', '#f0f0a0'], SONICBOOM: ['sound', '#ffffff'], DISABLE: ['disable'], ACID: ['poison'],
    EMBER: ['ember'], FLAMETHROWER: ['flamethrower'], MIST: ['mist'], WATER_GUN: ['watergun'], HYDRO_PUMP: ['hydropump'], SURF: ['surf'],
    ICE_BEAM: ['icebeam'], BLIZZARD: ['blizzard'], PSYBEAM: ['psybeam'], BUBBLEBEAM: ['bubble'], AURORA_BEAM: ['aurorabeam'], HYPER_BEAM: ['solarbeam'],
    PECK: ['needles', 1], DRILL_PECK: ['needles', 3], SUBMISSION: ['bighit'], LOW_KICK: ['kick'], COUNTER: ['counter'], SEISMIC_TOSS: ['bighit'],
    STRENGTH: ['bighit'], ABSORB: ['drain'], MEGA_DRAIN: ['drain'], LEECH_SEED: ['leechseed'], GROWTH: ['statup', '#a8e060'], RAZOR_LEAF: ['razorleaf'],
    SOLARBEAM: ['solarbeam'], POISONPOWDER: ['powder', '#b070d8'], STUN_SPORE: ['powder', '#f8e060'], SLEEP_POWDER: ['powder', '#80d8a0'],
    PETAL_DANCE: ['petaldance'], STRING_SHOT: ['string'], DRAGON_RAGE: ['dragonrage'], FIRE_SPIN: ['firespin'], THUNDERSHOCK: ['thundershock'],
    THUNDERBOLT: ['thunderbolt'], THUNDER_WAVE: ['thunderwave'], THUNDER: ['thunder'], ROCK_THROW: ['rocks', 2], EARTHQUAKE: ['earthquake'],
    FISSURE: ['fissure'], DIG: ['dig'], TOXIC: ['poison'], CONFUSION: ['confusion'], PSYCHIC_M: ['psychic'], HYPNOSIS: ['hypnosis'], MEDITATE: ['glow', '#f8a0d0'],
    AGILITY: ['doubleteam'], QUICK_ATTACK: ['quick'], RAGE: ['rage'], TELEPORT: ['teleport'], NIGHT_SHADE: ['nightshade'], MIMIC: ['mimic'],
    SCREECH: ['sound', '#f8f8f8'], DOUBLE_TEAM: ['doubleteam'], RECOVER: ['heal'], HARDEN: ['glow', '#ffffff'], MINIMIZE: ['minimize'],
    SMOKESCREEN: ['gas', '#404048'], CONFUSE_RAY: ['confuseray'], WITHDRAW: ['glow', '#b0d8ff'], DEFENSE_CURL: ['glow', '#ffffff'], BARRIER: ['shield', '#c0f0ff'],
    LIGHT_SCREEN: ['shield', '#f8f8a0'], HAZE: ['haze'], REFLECT: ['shield', '#c0d0ff'], FOCUS_ENERGY: ['focus'], BIDE: ['bide'], METRONOME: ['metronome'],
    MIRROR_MOVE: ['glow'], SELFDESTRUCT: ['explosion'], EGG_BOMB: ['egg'], LICK: ['lick'], SMOG: ['gas', '#8a7a9a'], SLUDGE: ['poison'], BONE_CLUB: ['bone'],
    FIRE_BLAST: ['fireblast'], WATERFALL: ['hydropump'], CLAMP: ['clamp'], SWIFT: ['swift'], SKULL_BASH: ['bighit'], SPIKE_CANNON: ['needles', 3],
    CONSTRICT: ['wrap'], AMNESIA: ['glow', '#c0c0ff'], KINESIS: ['glow', '#f8a0d0'], SOFTBOILED: ['heal'], HI_JUMP_KICK: ['kick'], GLARE: ['leer'],
    DREAM_EATER: ['drain', ['#ffb0e0', '#f070c0']], POISON_GAS: ['gas', '#b080d0'], BARRAGE: ['egg'], LEECH_LIFE: ['drain', ['#f8a0a0', '#e05050']],
    LOVELY_KISS: ['glow', '#ff90c0'], SKY_ATTACK: ['skyattack'], TRANSFORM: ['transform'], BUBBLE: ['bubble'], DIZZY_PUNCH: ['punch'], SPORE: ['powder', '#d8c080'],
    FLASH: ['glow', '#ffffff'], PSYWAVE: ['psychic'], SPLASH: ['splash'], ACID_ARMOR: ['glow', '#a0c0ff'], CRABHAMMER: ['punch', 'watergun'],
    EXPLOSION: ['explosion'], FURY_SWIPES: ['claw', 2], BONEMERANG: ['bone'], REST: ['rest'], ROCK_SLIDE: ['rocks', 6], HYPER_FANG: ['bite'],
    SHARPEN: ['glow', '#ffffff'], CONVERSION: ['conversion'], TRI_ATTACK: ['triattack'], SUPER_FANG: ['bite'], SLASH: ['claw', 3], SUBSTITUTE: ['glow'],
    STRUGGLE: ['hit'], CHARGE: ['charge'], DRAIN: ['drain'], LEECH_SEED_DRAIN: ['seeddrain'], HEAL_ITEM: ['healitem'], ROCK_THROW_SAFARI: ['safariRock'],
    FLY_CHARGE: ['fly_charge'], DIG_CHARGE: ['dig_charge'], BIDE_HIT: ['counter'], HORN: ['needles', 2],
  };

  // ---------- premium FX kit ----------
  // Layered, hit-stop aware effects: everything lives on one "stage" fx that draws its items in z order,
  // with additive light, 3-band pixel bloom, eased motion, afterimages and springy target reactions.
  const { add: addC, bayer } = G.gfx;
  const E = {
    out3: t => 1 - Math.pow(1 - t, 3), in2: t => t * t, in3: t => t * t * t,
    io: t => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t))),
    back: t => { const c = 2.2; t -= 1; return 1 + (c + 1) * t * t * t + c * t * t; },
  };
  const BH = 132; // battle area height: effects never paint over the text panel
  function px(s, x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < s.w && y < BH) s.data[y * s.w + x] = c; }
  function addPx(s, x, y, c, a) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= s.w || y >= BH || a <= 0) return; const i = y * s.w + x, v = s.data[i], ia = a >= 1 ? 256 : (a * 256) | 0;
    let r = (v & 255) + (((c & 255) * ia) >> 8), g = ((v >>> 8) & 255) + ((((c >>> 8) & 255) * ia) >> 8), b = ((v >>> 16) & 255) + ((((c >>> 16) & 255) * ia) >> 8); if (r > 255) r = 255; if (g > 255) g = 255; if (b > 255) b = 255; s.data[i] = ((v & 0xff000000) | (b << 16) | (g << 8) | r) >>> 0; }
  function blendPx(s, x, y, c, a) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= s.w || y >= BH) return; const i = y * s.w + x; s.data[i] = mix(s.data[i], c, a); }
  // additive halo quantized into 3 hard bands (reads as pixel-art bloom, never as a blur)
  function glow(s, x, y, r, c, a, ry) {
    ry = ry || r; if (r < 1 || a <= 0) return;
    const d = s.data, w = s.w, R0 = c & 255, G0 = (c >>> 8) & 255, B0 = (c >>> 16) & 255, L1 = Math.min(256, (a / 9 * 256) | 0), L2 = Math.min(256, (a * 4 / 9 * 256) | 0), L3 = Math.min(256, (a * 256) | 0);
    const y0 = Math.max(0, Math.floor(y - ry)), y1 = Math.min(BH - 1, Math.ceil(y + ry)), x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r));
    for (let j = y0; j <= y1; j++) { const dy = (j + 0.5 - y) / ry, dy2 = dy * dy; if (dy2 >= 1) continue;
      for (let i = x0; i <= x1; i++) { const dx = (i + 0.5 - x) / r, dd = dx * dx + dy2; if (dd >= 1) continue;
        const e = 1 - Math.sqrt(dd), ia = e > 0.6667 ? L3 : e > 0.3333 ? L2 : L1, k = j * w + i, v = d[k];
        let rr = (v & 255) + ((R0 * ia) >> 8), gg = ((v >>> 8) & 255) + ((G0 * ia) >> 8), bb = ((v >>> 16) & 255) + ((B0 * ia) >> 8); if (rr > 255) rr = 255; if (gg > 255) gg = 255; if (bb > 255) bb = 255; d[k] = ((v & 0xff000000) | (bb << 16) | (gg << 8) | rr) >>> 0; } }
  }

  function discPx(s, x, y, r, c) {
    if (r < 0.75) { px(s, x, y, c); return; }
    const d = s.data, w = s.w, y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(BH - 1, Math.ceil(y + r));
    for (let j = y0; j <= y1; j++) { const dy = j + 0.5 - y, h = r * r - dy * dy; if (h < 0) continue; const hw = Math.sqrt(h); let i0 = Math.ceil(x - hw - 0.5), i1 = Math.floor(x + hw - 0.5); if (i0 < 0) i0 = 0; if (i1 >= w) i1 = w - 1; for (let i = i0; i <= i1; i++) d[j * w + i] = c; }
  }
  function ringPx(s, x, y, rx, ry, c, th, a) {
    const n = Math.max(20, Math.round(rx * 7));
    for (let q = 0; q < (th || 1); q++) for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2, X = x + Math.cos(an) * (rx - q), Y = y + Math.sin(an) * (ry - q * ry / rx); if (a) addPx(s, X, Y, c, a); else px(s, X, Y, c); }
  }
  function lineAdd(s, x0, y0, x1, y1, c, a) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) addPx(s, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, a); }
  function linePx(s, x0, y0, x1, y1, c) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let i = 0; i <= n; i++) px(s, x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); }
  // fast in-place blend of a run of pixels toward one color (integer math, no allocations)
  function mixRun(d, i0, i1, c, a) {
    const ia = Math.round(Math.min(1, a) * 256); if (ia <= 0) return;
    const R0 = c & 255, G0 = (c >>> 8) & 255, B0 = (c >>> 16) & 255;
    for (let i = i0; i < i1; i++) { const v = d[i], r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255; d[i] = ((v & 0xff000000) | ((b + (((B0 - b) * ia) >> 8)) << 16) | ((g + (((G0 - g) * ia) >> 8)) << 8) | (r + (((R0 - r) * ia) >> 8))) >>> 0; }
  }
  function shiftRow(d, row, sh) { if (sh > 0) { d.copyWithin(row + sh, row, row + 320 - sh); d.fill(d[row + sh], row, row + sh); } else { d.copyWithin(row, row - sh, row + 320); d.fill(d[row + 319 + sh], row + 320 + sh, row + 320); } }
  function rampAt(r, t) { return r[Math.min(r.length - 1, Math.max(0, Math.floor(t * r.length)))]; }

  function stage(sc) {
    if (sc._stage && sc.fx.indexOf(sc._stage) >= 0) return sc._stage;
    const st = { items: [], idle: 0, draw(s) {
      const frozen = sc._hs > 0, its = st.items;
      for (let i = 0; i < its.length; i++) {
        const it = its[i];
        if (it.delay > 0) { if (!frozen) it.delay--; continue; }
        if (!frozen) { it.age++; if (it.step) it.step(it); }
        if (it.age > it.life) { it.dead = true; if (it.end) it.end(it); }
      }
      const live = st.items.filter(it => !it.dead); st.items = live;
      const order = live.slice().sort((p, q) => p.z - q.z);
      for (const it of order) if (it.delay <= 0 && it.age > 0 && it.draw) it.draw(s, it.age / it.life, it);
      if (live.length) st.idle = 0; else if (++st.idle > 2) { if (sc._stage === st) sc._stage = null; return false; }
      return true;
    } };
    sc._stage = st; sc.fx.push(st);
    return st;
  }
  function fx(sc, o) { const it = Object.assign({ age: 0, delay: 0, life: 10, z: 0, dead: false }, o); it.delay = Math.round(it.delay || 0); stage(sc).items.push(it); return it; }
  // particle: sub-pixel motion, color ramp over life, optional additive glow and motion streak
  function pt(sc, o) {
    const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 1, life: 20, z: 2, size: 1, ramp: [WHITE], glow: 0, streak: 0, shape: 'dot', rot: 0, spin: 0 }, o);
    p.step = q => { q.vx = (q.vx + q.ax) * q.drag; q.vy = (q.vy + q.ay) * q.drag; q.x += q.vx; q.y += q.vy; q.rot += q.spin; if (q.update) q.update(q); };
    p.draw = (s, t, q) => {
      const c = rampAt(q.ramp, t), sz = q.sizeFn ? q.sizeFn(t, q) : q.size;
      if (q.glow) glow(s, q.x, q.y, sz * 1.6 + 3, q.glowCol || c, q.glow * (1 - t));
      if (q.streak) { const L = q.streak; linePx(s, q.x - q.vx * L, q.y - q.vy * L, q.x, q.y, c); px(s, q.x, q.y, t < 0.5 ? WHITE : c); return; }
      if (q.shape === 'dot') discPx(s, q.x, q.y, sz / 2, c);
      else drawShape(s, q.shape, q.x, q.y, sz, c, q.rot, t);
    };
    return fx(sc, p);
  }
  function* hitstop(sc, n) { sc._hs = n; for (let i = 0; i < n; i++) yield; sc._hs = 0; }
  function geo(sc, a, t) { const A = center(sc, a), B = center(sc, t), dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1; const ux = dx / L, uy = dy / L; return { A, B, L, ux, uy, nx: -uy, ny: ux, M: { x: A.x + ux * 16, y: A.y + uy * 16 - 4 } }; }
  // target reaction: white impact frames, then a color fade, plus a damped spring knockback away from the hit
  function react(sc, k, o) {
    o = o || {}; const dir = k === 'e' ? 1 : -1, kb = o.kb || 0, fl = o.flash === undefined ? 2 : o.flash, col = C(o.col || '#ffffff'), life = o.life || 10;
    return fx(sc, { life, z: -100, step: it => {
      const a = it.age;
      if (kb) { const d = a <= 2 ? kb * E.out3(a / 2) : kb * Math.exp(-(a - 2) / 2.6) * Math.cos((a - 2) * 0.85); sc.offs[k].x = dir * d; sc.offs[k].y = -dir * d * 0.35; }
      sc.tint[k] = a <= fl ? [WHITE, 0.72] : [col, Math.max(0, 0.7 - (a - fl) * 0.11)];
    }, end: () => { sc.tint[k] = null; if (kb) { sc.offs[k].x = 0; sc.offs[k].y = 0; } } });
  }
  function spritePos(sc, k) { const base = k === 'e' ? G.E_POS : G.P_POS, o = sc.offs[k]; return { x: base.x - 32 + o.x, y: base.y - 64 + o.y + (k === 'e' ? 10 : 12) + (sc.idle ? sc.idle(k) : 0) }; }
  // afterimage: snapshot of the sprite where it is now, fading out tinted
  function ghost(sc, k, life, alpha, col, dx, dy) {
    if (!sc.show[k] || !sc.sprite) return; let spr; try { spr = sc.sprite(k); } catch (e) { return; } if (!spr) return;
    const p = spritePos(sc, k), cc = C(col || '#ffffff'); dx = dx || 0; dy = dy || 0;
    fx(sc, { life, z: -50, draw: (s, t) => s.blit(spr, p.x + dx, p.y + dy, { alpha: alpha * (1 - t), tint: cc, tintAmt: 0.7, dither: false }) });
  }
  // star-burst impact: banded flash, cross spikes, shock ring, streaking sparks
  function flare(sc, x, y, o) {
    o = o || {}; const c1 = C(o.col || '#fff4b0'), c2 = C(o.col2 || '#f8a030'), pw = o.power || 1;
    fx(sc, { life: 7, z: 8, draw: (s, t, it) => {
      const k = 1 - t, L = (8 + 8 * pw) * E.out3(Math.min(1, it.age / 2)) * (0.35 + 0.65 * k);
      glow(s, x, y, 6 + 7 * pw, c2, 0.6 * k); glow(s, x, y, 3 + 3 * pw, c1, 0.8 * k);
      for (let q = 0; q < 8; q++) {
        const an = q / 8 * Math.PI * 2 + (o.rot || 0.2), ll = q % 2 ? L * 0.5 : L, cx = Math.cos(an), cy = Math.sin(an);
        for (let d = 0; d <= ll; d++) { px(s, x + cx * d, y + cy * d, d < ll * 0.55 ? WHITE : c1); if (d < ll * 0.3 && !(q % 2)) { px(s, x + cx * d - cy, y + cy * d + cx, c1); px(s, x + cx * d + cy, y + cy * d - cx, c1); } }
      }
      discPx(s, x, y, (2 + 2 * pw) * k + 0.5, WHITE);
    } });
    fx(sc, { life: 11, z: 7, draw: (s, t) => { const r = 3 + (12 + 8 * pw) * E.out3(t); ringPx(s, x, y, r, r * 0.85, t < 0.4 ? WHITE : c1, t < 0.5 ? 2 : 1); } });
    const n = o.sparks || Math.round(6 + 4 * pw);
    for (let i = 0; i < n; i++) { const an = rand(0, Math.PI * 2), v = rand(1.6, 3.4) * (0.8 + pw * 0.3); pt(sc, { x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.8, ay: 0.06, life: Math.round(rand(7, 13)), streak: 1.8, z: 9, ramp: [WHITE, c1, c2] }); }
  }
  function smoke(sc, x, y, n, col, life) {
    const cc = C(col || '#4a4450'), hc = shade(cc, 0.35);
    for (let i = 0; i < n; i++) { const r0 = rand(2.5, 5), vx = rand(-0.4, 0.4), dl = Math.floor(rand(0, 6)); let X = x + rand(-10, 10), Y = y + rand(-4, 6);
      fx(sc, { life: life || 22, delay: dl, z: 1, step: () => { X += vx; Y -= 0.55; }, draw: (s, t) => { const r = r0 * (1 + t * 0.9), al = 0.6 * (1 - E.in2(t)); for (let j = Math.floor(Y - r); j <= Y + r; j++) for (let i = Math.floor(X - r); i <= X + r; i++) { const dx = i + 0.5 - X, dy = j + 0.5 - Y, d = dx * dx + dy * dy; if (d > r * r) continue; const hl = (dx + r * 0.35) * (dx + r * 0.35) + (dy + r * 0.35) * (dy + r * 0.35) < r * r * 0.35; blendPx(s, i, j, hl ? hc : cc, d > r * r * 0.7 ? al * 0.6 : al); } } });
    }
  }
  function dim(sc, life, col, amt) { const cc = C(col || '#080818'); return fx(sc, { life, z: -90, draw: (s, t) => { const a = amt * Math.min(1, Math.sin(t * Math.PI) * 1.6); mixRun(s.data, 0, s.w * BH, cc, a); } }); }
  function boltPts(x0, y0, x1, y1, disp, depth) {
    let pts = [[x0, y0], [x1, y1]];
    const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
    for (let d = 0; d < depth; d++) { const np = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], o = rand(-disp, disp); np.push([(ax + bx) / 2 + nx * o, (ay + by) / 2 + ny * o], [bx, by]); } pts = np; disp *= 0.55; }
    return pts;
  }
  function drawBolt(s, pts, col, core, hal) {
    for (let i = 0; i < pts.length; i += 2) glow(s, pts[i][0], pts[i][1], hal || 6, col, 0.35);
    for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; linePx(s, ax - 1, ay, bx - 1, by, col); linePx(s, ax + 1, ay, bx + 1, by, col); }
    for (let i = 0; i < pts.length - 1; i++) linePx(s, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], core || WHITE);
  }
  function* finish(sc, a, t) { sc.offs[a].x = 0; sc.offs[a].y = 0; sc.tint[a] = null; sc._hs = 0; }

  const PX = { fire: ['#fffbe0', '#fff0a0', '#f8c030', '#f07818', '#d03810', '#802010'].map(C), smoke: C('#4a4048') };
  Object.assign(R, {
    // Tackle: crouch, eased dash with afterimages, impact frame + hit-stop, springy knockback
    hit: function* (sc, a, t) {
      const g = geo(sc, a, t), o = sc.offs[a];
      for (let i = 1; i <= 4; i++) { const e = E.out3(i / 4) * 5; o.x = -g.ux * e; o.y = -g.uy * e + e * 0.3; yield; }
      for (let i = 1; i <= 4; i++) {
        const e = -5 + E.in2(i / 4) * 29; o.x = g.ux * e; o.y = g.uy * e; ghost(sc, a, 7, 0.5, '#d8e8ff');
        for (let q = 0; q < 2; q++) { const off = rand(-14, 14); pt(sc, { x: g.A.x + o.x + g.nx * off - g.ux * 10, y: g.A.y + o.y + g.ny * off - g.uy * 10, vx: -g.ux * 4, vy: -g.uy * 4, life: 5, streak: 2, ramp: [WHITE, C('#c8d8f0')], z: 3 }); }
        yield;
      }
      flare(sc, g.B.x - g.ux * 10, g.B.y - g.uy * 8, { power: 1, col: '#fff4b0', col2: '#f8b040' });
      react(sc, t, { kb: 5, life: 10 }); sc.shake = Math.max(sc.shake, 3);
      yield* hitstop(sc, 3);
      for (let i = 1; i <= 7; i++) { const e = 24 * (1 - E.out3(i / 7)); o.x = g.ux * e; o.y = g.uy * e; yield; }
      o.x = o.y = 0; yield* W(3); yield* finish(sc, a, t);
    },
    // Ember: embers gather at the mouth, three arcing comets with fire trails, bursts, a flame pillar and smoke
    ember: function* (sc, a, t) {
      const g = geo(sc, a, t), M = g.M, B = g.B, F = PX.fire;
      fx(sc, { life: 9, z: 4, draw: (s, tt) => { glow(s, M.x, M.y, 3 + tt * 7, F[3], 0.9 * tt); discPx(s, M.x, M.y, tt * 2, F[1]); } });
      for (let i = 0; i < 9; i++) { const an = rand(0, Math.PI * 2), r = rand(10, 18), sx = M.x + Math.cos(an) * r, sy = M.y + Math.sin(an) * r; pt(sc, { x: sx, y: sy, life: 8, delay: i % 3, z: 3, ramp: [F[3], F[2], F[1]], update: q => { q.x += (M.x - q.x) * 0.3; q.y += (M.y - q.y) * 0.3; } }); }
      yield* W(9);
      for (let j = 0; j < 3; j++) {
        const life = 14, side = j === 1 ? -1 : 1, tx = B.x + rand(-6, 6), ty = B.y + rand(-4, 6);
        let X = M.x, Y = M.y;
        fx(sc, { life, delay: j * 5, z: 5,
          step: it => { const u = E.io(it.age / life), arc = Math.sin(u * Math.PI) * 14 * side; X = M.x + (tx - M.x) * u + g.nx * arc; Y = M.y + (ty - M.y) * u + g.ny * arc - Math.sin(u * Math.PI) * 6;
            for (let q = 0; q < 2; q++) pt(sc, { x: X + rand(-1.5, 1.5), y: Y + rand(-1.5, 1.5), vx: -g.ux * 0.6 + rand(-0.3, 0.3), vy: -g.uy * 0.6 - rand(0.2, 0.6), drag: 0.92, life: Math.round(rand(8, 13)), z: 4, sizeFn: tt => 3 * (1 - tt) + 0.5, ramp: [F[1], F[2], F[3], F[4], F[5]] }); },
          draw: (s, tt, it) => { const fl = Math.sin(it.age * 1.9) * 0.5; glow(s, X, Y, 9, F[3], 0.7); discPx(s, X, Y, 4.6 + fl, F[4]); discPx(s, X - g.ux, Y - g.uy, 3.6 + fl, F[3]); discPx(s, X + g.ux * 0.6, Y + g.uy * 0.6, 2.4, F[2]); discPx(s, X + g.ux, Y + g.uy - 0.5, 1.3, F[0]); },
          end: () => { flare(sc, tx, ty, { power: 0.6, col: '#fff0a0', col2: '#f07818', sparks: 7 }); react(sc, t, { kb: 2, flash: 1, col: '#ff9040', life: 7 }); sc.shake = Math.max(sc.shake, 2); } });
      }
      yield* W(24);
      const c = center(sc, t);
      fx(sc, { life: 20, z: -1, draw: (s, tt) => glow(s, c.x, c.y + 8, 26, F[3], 0.45 * Math.sin(tt * Math.PI)) });
      for (let i = 0; i < 16; i++) pt(sc, { x: c.x + rand(-16, 16), y: c.y + 18 + rand(-4, 4), vx: rand(-0.2, 0.2), vy: -rand(1, 1.9), drag: 0.97, delay: Math.floor(rand(0, 8)), life: Math.round(rand(12, 18)), z: 5, sizeFn: tt => 4.5 * (1 - tt) + 0.5, ramp: F.slice(1), update: q => { q.x += Math.sin((q.age + q.y) * 0.35) * 0.4; } });
      for (let i = 0; i < 10; i++) pt(sc, { x: c.x + rand(-14, 14), y: c.y + rand(-6, 14), vy: -rand(0.6, 1.2), vx: rand(-0.4, 0.4), delay: Math.floor(rand(4, 14)), life: 16, z: 6, ramp: [F[1], F[2], F[3]], glow: 0.4 });
      smoke(sc, c.x, c.y - 8, 4, '#4a4048', 18);
      react(sc, t, { kb: 0, flash: 0, col: '#ff7030', life: 16 });
      yield* W(17); yield* finish(sc, a, t);
    },
    // Water Gun: droplets gather, a flowing banded jet with traveling bulges, a splash crown at the target
    watergun: function* (sc, a, t) {
      const g = geo(sc, a, t), M = g.M, B = g.B;
      const D = C('#2050b8'), Mi = C('#4890f0'), Li = C('#90d0ff'), Hi = C('#e8f8ff');
      fx(sc, { life: 5, z: 4, draw: (s, tt) => { glow(s, M.x, M.y, 3 + tt * 5, Li, 0.8 * tt); discPx(s, M.x, M.y, tt * 2, Hi); } });
      for (let i = 0; i < 6; i++) { const an = rand(0, Math.PI * 2); pt(sc, { x: M.x + Math.cos(an) * 12, y: M.y + Math.sin(an) * 12, life: 5, z: 3, ramp: [Li, Hi], update: q => { q.x += (M.x - q.x) * 0.35; q.y += (M.y - q.y) * 0.35; } }); }
      yield* W(5);
      const life = 26, cx = (M.x + B.x) / 2 + g.nx * -4, cy = (M.y + B.y) / 2 - 14;
      const P = u => { const v = 1 - u; return [v * v * M.x + 2 * v * u * cx + u * u * B.x, v * v * M.y + 2 * v * u * cy + u * u * B.y]; };
      fx(sc, { life, z: 5,
        step: it => { const head = E.out3(Math.min(1, it.age / 8)), tail = it.age > 18 ? E.in2((it.age - 18) / 8) : 0;
          for (let q = 0; q < 2; q++) { const u = tail + (head - tail) * Math.random(), [x, y] = P(u); pt(sc, { x, y, vx: rand(-0.8, 0.8), vy: rand(-1.2, 0.2), ay: 0.16, life: 10, z: 6, ramp: [Hi, Li, Mi] }); } },
        draw: (s, tt, it) => {
          const head = E.out3(Math.min(1, it.age / 8)), tail = it.age > 18 ? E.in2((it.age - 18) / 8) : 0; if (head - tail <= 0.005) return;
          const n = Math.ceil((head - tail) * g.L * 0.8) + 2, pts = [];
          for (let i = 0; i <= n; i++) { const u = tail + (head - tail) * i / n, [x, y] = P(u); const taper = Math.min(1, (head - u) * 10 + 0.35, (u - tail) * 10 + 0.35); pts.push([x, y, (2.3 + Math.sin(u * 30 - it.age * 1.4) * 0.9) * taper * (1 - u * 0.25)]); }
          for (let i = 0; i < pts.length; i += 7) glow(s, pts[i][0], pts[i][1], pts[i][2] + 5, Li, 0.22);
          for (const p of pts) discPx(s, p[0], p[1], p[2] + 1, D);
          for (const p of pts) discPx(s, p[0], p[1], p[2], Mi);
          for (const p of pts) discPx(s, p[0] - g.nx * 0.2, p[1] - p[2] * 0.4, p[2] * 0.45, Li);
          for (let i = 0; i < pts.length; i++) if ((i + it.age * 2) % 6 < 3) px(s, pts[i][0], pts[i][1] - pts[i][2] * 0.6, Hi);
          const h = pts[pts.length - 1]; discPx(s, h[0], h[1], h[2] + 0.8, Hi);
        } });
      yield* W(8);
      react(sc, t, { kb: 3, flash: 2, col: '#a0d8ff', life: 14 }); sc.shake = Math.max(sc.shake, 2);
      for (let f = 0; f < 14; f++) {
        for (let q = 0; q < 3; q++) { const an = -Math.PI / 2 + rand(-1.2, 1.2), v = rand(1.6, 3); pt(sc, { x: B.x + rand(-4, 4), y: B.y + rand(-2, 4), vx: Math.cos(an) * v, vy: Math.sin(an) * v, ay: 0.24, life: Math.round(rand(9, 14)), streak: 1.2, z: 7, ramp: [Hi, Li, Mi] }); }
        if (f % 4 === 0) fx(sc, { life: 10, z: 6, draw: (s, tt) => ringPx(s, B.x, B.y + 6, 4 + 16 * E.out3(tt), 2 + 6 * E.out3(tt), tt < 0.5 ? Hi : Li, 1) });
        if (f % 2 === 0) fx(sc, { life: 4, z: 6, draw: (s, tt) => { glow(s, B.x, B.y, 12, Li, 0.6 * (1 - tt)); discPx(s, B.x, B.y, 3 * (1 - tt) + 1, Hi); } });
        yield;
      }
      for (let i = 0; i < 6; i++) pt(sc, { x: B.x + rand(-12, 12), y: B.y + rand(-8, 10), vy: -rand(0.3, 0.7), delay: Math.floor(rand(0, 6)), life: 14, z: 7, shape: 'bubble', size: rand(1.5, 2.5), ramp: [Hi, Li] });
      yield* W(12); yield* finish(sc, a, t);
    },
    // Thunderbolt: the attacker crackles, the screen dims, three fractal bolts slam down with flash + hit-stop
    thunderbolt: function* (sc, a, t) {
      const g = geo(sc, a, t), A = g.A, B = g.B, Y = C('#f8d830'), Yl = C('#fff8a0'), Yd = C('#e8a018');
      dim(sc, 38, '#080820', 0.4);
      for (let i = 0; i < 8; i++) {
        sc.tint[a] = [Yl, i % 2 ? 0.55 : 0.15];
        fx(sc, { life: 2, z: 5, pts: boltPts(A.x + rand(-18, 18), A.y + rand(-18, 4), A.x + rand(-18, 18), A.y + rand(-4, 18), 5, 3), draw: (s, tt, it) => drawBolt(s, it.pts, Y, WHITE, 4) });
        pt(sc, { x: A.x + rand(-16, 16), y: A.y + rand(-14, 14), vx: rand(-1.5, 1.5), vy: rand(-1.5, 1.5), life: 6, streak: 1.5, z: 6, ramp: [WHITE, Yl, Y] });
        yield;
      }
      sc.tint[a] = null;
      for (let k = 0; k < 3; k++) {
        const x0 = B.x + rand(-26, 26), tx = B.x + rand(-4, 4), ty = B.y + 4;
        sc.flash = k === 0 ? 0.45 : 0.3; sc.flashColor = C('#fff8d0');
        fx(sc, { life: 5, z: 6, pts: boltPts(x0, -6, tx, ty, 18, 4), step: it => { if (it.age % 2 === 0) it.pts = boltPts(x0, -6, tx, ty, 18, 4); },
          draw: (s, tt, it) => drawBolt(s, it.pts, it.age === 1 ? WHITE : Y, WHITE, it.age === 1 ? 9 : 6) });
        fx(sc, { life: 5, z: 7, pts: boltPts(tx, ty - 30, tx + rand(-22, 22), ty - 30 + rand(10, 24), 6, 3), draw: (s, tt, it) => drawBolt(s, it.pts, Yd, Yl, 3) });
        flare(sc, tx, ty - 4, { power: 0.8, col: '#fff8a0', col2: '#f8c020', sparks: 8 });
        react(sc, t, { kb: 3, flash: 2, col: '#fff070', life: 9 }); sc.shake = Math.max(sc.shake, 4);
        if (k === 0) yield* hitstop(sc, 2);
        yield* W(6);
      }
      fx(sc, { life: 12, z: 6, draw: (s, tt) => { for (let q = 0; q < 2; q++) { const an = rand(0, Math.PI * 2), r = rand(8, 18); drawBolt(s, boltPts(B.x + Math.cos(an) * r, B.y + Math.sin(an) * r * 0.8, B.x + rand(-6, 6), B.y + rand(-6, 6), 4, 2), Y, WHITE, 3); } } });
      for (let i = 0; i < 10; i++) { const an = rand(0, Math.PI * 2), v = rand(1, 2.5); pt(sc, { x: B.x, y: B.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.85, delay: Math.floor(rand(0, 8)), life: 10, streak: 1.6, z: 8, ramp: [WHITE, Yl, Y] }); }
      for (let i = 0; i < 12; i++) { sc.tint[t] = [i % 4 < 2 ? WHITE : Yl, 0.5 * (1 - i / 12)]; yield; }
      sc.tint[t] = null; yield* finish(sc, a, t);
    },
    // Vine Whip: two shaded vines unroll from the attacker, overshoot and crack across the target in an X
    vinewhip: function* (sc, a, t) {
      const g = geo(sc, a, t), A = g.A, B = g.B;
      const O = C('#163a18'), Bd = C('#3c9a38'), Hl = C('#a0e070'), Lf = C('#68c048');
      const lash = (side, delay) => fx(sc, { life: 14, delay, z: 5, draw: (s, tt, it) => {
        const a2 = it.age, u = a2 <= 6 ? Math.min(1.1, E.back(a2 / 6)) : a2 <= 8 ? 1 : 1 - E.in2((a2 - 8) / 6); if (u <= 0.01) return;
        const sway = (1 - Math.min(1, a2 / 7)) * 46 + 10;
        const p0 = [A.x + g.nx * side * 6, A.y + g.ny * side * 6], p3 = [B.x + g.ux * 8 - g.nx * side * 10, B.y + g.uy * 8 - g.ny * side * 10];
        const p1 = [p0[0] + g.ux * g.L * 0.3 + g.nx * side * sway, p0[1] + g.uy * g.L * 0.3 + g.ny * side * sway];
        const p2 = [p3[0] - g.ux * g.L * 0.3 - g.nx * side * sway * 0.6, p3[1] - g.uy * g.L * 0.3 - g.ny * side * sway * 0.6];
        const bz = v => { const w = 1 - v; return [w * w * w * p0[0] + 3 * w * w * v * p1[0] + 3 * w * v * v * p2[0] + v * v * v * p3[0], w * w * w * p0[1] + 3 * w * w * v * p1[1] + 3 * w * v * v * p2[1] + v * v * v * p3[1]]; };
        const n = Math.ceil(g.L * 0.9 * Math.min(1, u)), pts = [];
        for (let i = 0; i <= n; i++) { const v = Math.min(1, u) * i / n, [x, y] = bz(v); pts.push([x, y, 2.4 * (1 - v * 0.6)]); }
        for (const p of pts) discPx(s, p[0], p[1], p[2] + 1, O);
        for (const p of pts) discPx(s, p[0], p[1], p[2], Bd);
        for (const p of pts) px(s, p[0], p[1] - p[2] * 0.6, Hl);
        for (let i = 8; i < pts.length - 4; i += 9) { const [x, y] = pts[i], [x2, y2] = pts[i + 1]; drawShape(s, 'leaf', x + g.nx * 3 * (((i / 9) | 0) % 2 ? 1 : -1), y + g.ny * 3 * (((i / 9) | 0) % 2 ? 1 : -1), 1.6, Lf, Math.atan2(y2 - y, x2 - x) + (((i / 9) | 0) % 2 ? 0.6 : -0.6)); }
        const tip = pts[pts.length - 1]; if (a2 >= 5 && a2 <= 8) glow(s, tip[0], tip[1], 7, Hl, 0.6);
      } });
      const crack = (side, kb) => {
        const base = Math.atan2(g.ny * side, g.nx * side);
        fx(sc, { life: 7, z: 8, draw: (s, tt) => { const r = 12 + 6 * E.out3(tt), span = 2.2 * E.out3(Math.min(1, tt * 2.5)), k = 1 - tt;
          for (let q = 0; q <= 40; q++) { const an = base - 1.1 + span * q / 40, w = Math.sin(q / 40 * Math.PI) * 2.6 * k; for (let d = -w; d <= w; d += 0.7) px(s, B.x + Math.cos(an) * (r + d), B.y + Math.sin(an) * (r + d) * 0.8, Math.abs(d) < w * 0.45 ? WHITE : Hl); }
          glow(s, B.x, B.y, 16, C('#78d050'), 0.4 * k); } });
        flare(sc, B.x, B.y, { power: 0.6, col: '#e8ffc0', col2: '#58c040', sparks: 5 });
        for (let i = 0; i < 6; i++) { const an = rand(0, Math.PI * 2), v = rand(1, 2.4); pt(sc, { x: B.x, y: B.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v - 0.6, ay: 0.08, drag: 0.9, life: 16, z: 9, shape: 'leaf', size: 1.6, rot: an, spin: rand(-0.4, 0.4), ramp: [Hl, Lf, Bd] }); }
        react(sc, t, { kb, flash: 2, col: '#b8f090', life: 8 }); sc.shake = Math.max(sc.shake, 2);
      };
      lash(1, 0); lash(-1, 4);
      yield* W(6); crack(1, 3); yield* hitstop(sc, 2);
      yield* W(4); crack(-1, 4); yield* hitstop(sc, 2);
      yield* W(8); yield* finish(sc, a, t);
    },
    // Psychic: the attacker focuses, the target is lifted in a warping pink field with chromatic ghosts, then crushed
    psychic: function* (sc, a, t) {
      const g = geo(sc, a, t), A = g.A, B = g.B, Pk = C('#ff90d8'), Pm = C('#e050b8'), Pd = C('#8a2a90'), Pl = C('#ffd0f0'), Cy = C('#60e8ff');
      for (let i = 0; i < 3; i++) fx(sc, { life: 9, delay: i * 2, z: 4, draw: (s, tt) => { const r = 4 + 26 * (1 - E.out3(tt)); ringPx(s, A.x, A.y, r, r * 0.7, tt > 0.6 ? Pl : Pk, 1, 0.9); } });
      for (let i = 0; i < 10; i++) { sc.tint[a] = [Pk, 0.45 * Math.sin(i / 10 * Math.PI)]; yield; }
      sc.tint[a] = null;
      let wt = 0; const tmp = new Uint32Array(320), WL = 38;
      sc.screenFx = s => { wt++; const env = Math.sin(Math.min(1, wt / WL) * Math.PI); if (env <= 0) return;
        for (let y = 0; y < BH; y++) { const sh = Math.round(Math.sin(y * 0.16 + wt * 0.4) * 3 * env), row = y * 320; if (sh) shiftRow(s.data, row, sh);
          const tw = (y & 1 ? 0.12 : 0.05) * env; if (tw > 0.01) mixRun(s.data, row, row + 320, Pd, tw); } };
      for (let i = 0; i < 10; i++) { const a0 = i / 10 * Math.PI * 2; pt(sc, { x: B.x, y: B.y, life: 34, z: 7, shape: 'star', size: 2, ramp: [Pl, Pk, Pm], glow: 0.4, update: q => { const an = a0 + q.age * 0.18, r = 30 - q.age * 0.6; q.x = B.x + Math.cos(an) * r; q.y = B.y + Math.sin(an) * r * 0.45; } }); }
      for (let i = 0; i < 36; i++) {
        const lift = 6 * E.io(Math.min(1, i / 10)); sc.offs[t].y = -lift + Math.sin(i * 0.6) * 0.8; sc.offs[t].x = (i % 2 ? 1 : -1) * (i > 20 ? 1 : 0.5);
        if (i % 6 === 0) fx(sc, { life: 14, z: 5, draw: (s, tt) => { const r = 6 + 30 * E.out3(tt); ringPx(s, B.x, B.y + 4, r, r * 0.42, rampAt([Pl, Pk, Pm, Pd], tt), tt < 0.5 ? 2 : 1, 0.85); } });
        if (i % 2 === 0) { ghost(sc, t, 3, 0.35, '#ff40c0', -2, 0); ghost(sc, t, 3, 0.3, '#40e0ff', 2, 0); }
        sc.tint[t] = [Pk, 0.2 + 0.15 * Math.sin(i * 0.7)];
        yield;
      }
      for (let i = 0; i < 12; i++) { const an = rand(0, Math.PI * 2), r = rand(18, 30); pt(sc, { x: B.x + Math.cos(an) * r, y: B.y + Math.sin(an) * r * 0.6, life: 4, z: 8, ramp: [Pl, WHITE], update: q => { q.x += (B.x - q.x) * 0.45; q.y += (B.y - q.y) * 0.45; } }); }
      fx(sc, { life: 4, z: 6, draw: (s, tt) => { const r = 30 * (1 - tt) + 2; ringPx(s, B.x, B.y, r, r * 0.6, Pl, 2, 1); } });
      yield* W(4);
      flare(sc, B.x, B.y, { power: 1.3, col: '#ffe0f8', col2: '#f060c0', sparks: 10 });
      for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; pt(sc, { x: B.x, y: B.y, vx: Math.cos(an) * 2.6, vy: Math.sin(an) * 2, drag: 0.86, life: 14, z: 9, shape: 'star', size: 2, ramp: [WHITE, Pl, Pk], glow: 0.35 }); }
      react(sc, t, { kb: 0, flash: 3, col: '#ff90d8', life: 12 }); sc.shake = Math.max(sc.shake, 4);
      yield* hitstop(sc, 3);
      const yb = [3, 2, -1, -1, 0, 0]; for (let i = 0; i < yb.length; i++) { sc.offs[t].y = yb[i]; sc.offs[t].x = 0; yield; }
      sc.screenFx = null; sc.offs[t].x = sc.offs[t].y = 0;
      yield* W(4); yield* finish(sc, a, t);
    },
    // Hyper Beam: gathering charge, a thick banded beam with scrolling energy and a helix, then a big detonation
    hyperbeam: function* (sc, a, t) {
      const g = geo(sc, a, t), M = g.M, B = g.B;
      const BW = WHITE, B1 = C('#fff4b8'), B2 = C('#f8c838'), B3 = C('#f07818'), B4 = C('#b83810');
      dim(sc, 46, '#100808', 0.45);
      fx(sc, { life: 12, z: 6, draw: (s, tt) => { const r = 1 + 5 * E.in2(tt); glow(s, M.x, M.y, 6 + 12 * tt, B3, 0.8); glow(s, M.x, M.y, r + 3, B1, 1); discPx(s, M.x, M.y, r, BW); ringPx(s, M.x, M.y, 22 * (1 - tt) + r, (22 * (1 - tt) + r) * 0.8, B2, 1, 0.8); } });
      for (let i = 0; i < 18; i++) { const an = rand(0, Math.PI * 2), r0 = rand(18, 30); pt(sc, { x: M.x, y: M.y, life: 9, delay: Math.floor(rand(0, 4)), z: 5, ramp: [B2, B1, BW], glow: 0.3, update: q => { const k = 1 - q.age / 9, ang = an + q.age * 0.25; q.x = M.x + Math.cos(ang) * r0 * k; q.y = M.y + Math.sin(ang) * r0 * k; } }); }
      for (let i = 0; i < 12; i++) { sc.tint[a] = [B1, 0.5 * (i / 12)]; sc.shake = Math.max(sc.shake, i / 8); yield; }
      sc.tint[a] = null; sc.flash = 0.55; sc.flashColor = WHITE;
      const life = 22, ex = B.x + g.ux * 14, ey = B.y + g.uy * 14, len = Math.hypot(ex - M.x, ey - M.y);
      fx(sc, { life, z: 6, draw: (s, tt, it) => {
        const a2 = it.age, env = a2 <= 3 ? E.out3(a2 / 3) : a2 > life - 5 ? Math.max(0, (life - a2) / 5) : 1, reach = Math.min(1, a2 / 3) * len;
        const WT = []; for (let d = 0; d <= reach + 1; d++) WT.push(Math.max(0.6, (7 + Math.sin(a2 * 1.7 + d * 0.15) * 1.3) * env));
        const sd = s.data, sw = s.w, ex2 = M.x + g.ux * reach, ey2 = M.y + g.uy * reach, pad = 15;
        const x0 = Math.max(0, Math.floor(Math.min(M.x, ex2) - pad)), x1 = Math.min(sw - 1, Math.ceil(Math.max(M.x, ex2) + pad)), y0 = Math.max(0, Math.floor(Math.min(M.y, ey2) - pad)), y1 = Math.min(BH - 1, Math.ceil(Math.max(M.y, ey2) + pad));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const rx = x + 0.5 - M.x, ry = y + 0.5 - M.y, d = rx * g.ux + ry * g.uy; if (d < 0 || d > reach) continue;
          const Wd = WT[d | 0], aw = Math.abs(rx * g.nx + ry * g.ny); if (aw > Wd + 5) continue;
          const i = y * sw + x;
          if (aw > Wd) { if (aw - Wd < 2.5) sd[i] = addC(sd[i], B3, 0.35); else if ((x + y) & 1) sd[i] = addC(sd[i], B3, 0.18); continue; }
          const k = aw / Wd; let c = k < 0.28 ? BW : k < 0.55 ? B1 : k < 0.8 ? B2 : B3;
          if (k < 0.6 && ((d - a2 * 9) % 22 + 22) % 22 < 6) c = BW;
          sd[i] = c;
        }
        for (let d = 0; d <= reach; d += 0.5) { const Wd = WT[d | 0]; if (Wd <= 2) continue; const cx = M.x + g.ux * d, cy = M.y + g.uy * d;
          for (const ph of [0, Math.PI]) { const w = Math.sin(d * 0.16 - a2 * 0.9 + ph) * (Wd + 3); if (Math.cos(d * 0.16 - a2 * 0.9 + ph) > -0.2) px(s, cx + g.nx * w, cy + g.ny * w, B1); } }
        const r = 7 * env + 2; glow(s, M.x, M.y, r + 8, B2, 0.7); discPx(s, M.x, M.y, r, BW);
        glow(s, B.x, B.y, 14 * env + 4, B2, 0.8); discPx(s, B.x, B.y, 6 * env, BW);
      } });
      for (let f = 0; f < life - 4; f++) {
        if (f % 3 === 0) flare(sc, B.x + rand(-4, 4), B.y + rand(-4, 4), { power: 0.7, col: '#fff4b8', col2: '#f8a020', sparks: 4 });
        for (let q = 0; q < 2; q++) { const an = Math.atan2(-g.uy, -g.ux) + rand(-1.3, 1.3), v = rand(2, 4); pt(sc, { x: B.x, y: B.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.85, life: 8, streak: 1.5, z: 8, ramp: [BW, B1, B2] }); }
        sc.tint[t] = [f % 2 ? WHITE : B1, 0.75]; sc.offs[t].x = (t === 'e' ? 1 : -1) * (4 + rand(-1, 1)); sc.offs[t].y = rand(-1, 1); sc.shake = Math.max(sc.shake, 3.5);
        yield;
      }
      sc.tint[t] = null; sc.offs[t].x = sc.offs[t].y = 0;
      yield* W(4);
      flare(sc, B.x, B.y, { power: 2, col: '#fff4b8', col2: '#f07818', sparks: 16 });
      fx(sc, { life: 14, z: 7, draw: (s, tt) => { const r = 6 + 30 * E.out3(tt); ringPx(s, B.x, B.y + 4, r, r * 0.5, tt < 0.4 ? B1 : B3, tt < 0.5 ? 2 : 1); } });
      smoke(sc, B.x, B.y, 6, '#3a3038', 22);
      react(sc, t, { kb: 6, flash: 3, col: '#ffb060', life: 12 }); sc.shake = Math.max(sc.shake, 6);
      yield* hitstop(sc, 3);
      yield* W(9); yield* finish(sc, a, t);
    },
  });
  MOVES.HYPER_BEAM = ['hyperbeam'];
  // poison status: a dithered toxic haze, swelling bubbles that pop, purple pulses on the target
  function* poisonFx(sc, k) {
    const c = center(sc, k), D = C('#4a1868'), Pm = C('#a048c8'), Pl = C('#d898f0'), Hi = C('#f4dcff');
    fx(sc, { life: 30, z: 1, draw: (s, tt, it) => { const env = Math.sin(tt * Math.PI), bx = c.x, by = c.y + 22;
      glow(s, c.x, c.y, 28, Pm, 0.4 * env);
      for (let j = -9; j <= 9; j++) for (let i = -28; i <= 28; i++) { const d = (i * i) / 784 + (j * j) / 81; if (d < 1 && bayer(i + (it.age >> 1), j) < env * (1 - d * 0.7)) blendPx(s, bx + i, by + j, d < 0.45 ? Pm : D, 0.7); } } });
    for (let i = 0; i < 10; i++) {
      const x0 = c.x + rand(-18, 18), ph = rand(0, 6), r1 = rand(2.8, 4.6), life = Math.round(rand(14, 20)); let X = x0, Y = c.y + 18 + rand(-4, 4);
      fx(sc, { life, delay: Math.floor(rand(0, 10)), z: 5, step: it => { Y -= 0.9; X = x0 + Math.sin(it.age * 0.4 + ph) * 1.5; },
        draw: (s, tt) => { const r = 1.2 + (r1 - 1.2) * E.out3(tt); glow(s, X, Y, r + 3, Pm, 0.35); discPx(s, X, Y, r + 1, D); discPx(s, X, Y, r, Pm); discPx(s, X - r * 0.2, Y - r * 0.25, r * 0.6, Pl); px(s, X - r * 0.45, Y - r * 0.5, Hi); px(s, X - r * 0.45 + 1, Y - r * 0.5, Hi); },
        end: () => { fx(sc, { life: 5, z: 6, draw: (s, tt) => { const r = r1 + 1 + 3 * tt; for (let q = 0; q < 6; q++) { const an = q / 6 * Math.PI * 2; px(s, X + Math.cos(an) * r, Y + Math.sin(an) * r, tt < 0.5 ? Hi : Pl); } } });
          for (let q = 0; q < 2; q++) pt(sc, { x: X, y: Y, vx: rand(-0.6, 0.6), vy: rand(-0.6, 0), ay: 0.15, life: 9, z: 6, ramp: [Pl, Pm] }); } });
    }
    for (let i = 0; i < 30; i++) { sc.tint[k] = [Pm, 0.5 * Math.abs(Math.sin(i / 30 * Math.PI * 2))]; yield; }
    sc.tint[k] = null;
  }

  function* move(sc, id, k, hit) {
    const m = MOVES[id] || ['hit'];
    const t = other(k);
    if (hit > 0 && !['needles', 'claw'].includes(m[0])) { yield* miniHit(sc, t); return; }
    const f = R[m[0]] || R.hit;
    const ar = m[1];
    if (m[0] === 'drain' && id === 'DRAIN') { yield* R.drain(sc, k, t); return; }
    yield* f(sc, k, t, ar);
    // make sure transient states are reset
    sc.offs[k].x = 0; sc.offs[k].y = 0;
  }
  function* status(sc, k, st) { yield* statusP(sc, k, st); }
  function* stat(sc, k, up, col) { yield* statP(sc, k, up, col); }
  // ---------- premium kit II: shared building blocks for every move family ----------
  const PAL = {
    fire: PX.fire,
    water: ['#f0fbff', '#a8dcff', '#58a8f8', '#3070d8', '#1c4498'].map(C),
    elec: ['#ffffff', '#fff8b0', '#f8e040', '#e8a818', '#a86808'].map(C),
    grass: ['#e8ffc8', '#a8e060', '#58b040', '#2a7a30', '#163a18'].map(C),
    ice: ['#ffffff', '#e0faff', '#a8e8f8', '#58b8e8', '#2878b8'].map(C),
    psy: ['#fff0fa', '#ffb0e0', '#f070c0', '#b040a0', '#5a1a60'].map(C),
    ghost: ['#f0e8ff', '#b898e8', '#7a58b8', '#4a2c80', '#1e1038'].map(C),
    pois: ['#f4dcff', '#d898f0', '#a048c8', '#6a2a8a', '#3a1050'].map(C),
    rock: ['#f0e0c0', '#c8b088', '#a08860', '#6a5638', '#3a2c1c'].map(C),
    dragon: ['#e8ecff', '#a8b4ff', '#6878f0', '#4434c0', '#201868'].map(C),
    normal: ['#ffffff', '#fff4c8', '#f8d878', '#e8a848', '#a86828'].map(C),
    fight: ['#ffffff', '#ffe0b0', '#f8a050', '#e05828', '#902818'].map(C),
    fly: ['#ffffff', '#eef6ff', '#c8dcf8', '#90b0e0', '#5070a8'].map(C),
    bug: ['#f8ffd0', '#d8f070', '#a0c830', '#688818', '#384808'].map(C),
    heal: ['#ffffff', '#f0ffd8', '#b8f0a0', '#68d070', '#2a8a48'].map(C),
    steel: ['#ffffff', '#e8f0f8', '#b8c8d8', '#8090a8', '#485870'].map(C),
    gold: ['#ffffff', '#fff8c0', '#f8d848', '#d8a020', '#8a6010'].map(C),
    red: ['#ffffff', '#ffd0c0', '#f87050', '#d02828', '#701010'].map(C),
  };
  const toC = v => typeof v === 'string' ? C(v) : v;
  // hit the target: star-burst + white impact frames + knockback + shake (pair with hitstop for weight)
  function strike(sc, t, o) {
    o = o || {}; const c = center(sc, t), pal = o.pal || PAL.normal;
    const x = o.x !== undefined ? o.x : c.x + (o.dx || 0), y = o.y !== undefined ? o.y : c.y + (o.dy || 0);
    flare(sc, x, y, { power: o.power || 1, col: o.col || pal[1], col2: o.col2 || pal[3], sparks: o.sparks, rot: o.rot });
    react(sc, t, { kb: o.kb === undefined ? 3 : o.kb, flash: o.flash === undefined ? 2 : o.flash, col: o.tint || pal[2], life: o.life || 10 });
    sc.shake = Math.max(sc.shake, o.shake === undefined ? 2 : o.shake);
  }
  function speedline(sc, g, x, y, col) { const off = rand(-14, 14); pt(sc, { x: x + g.nx * off - g.ux * 10, y: y + g.ny * off - g.uy * 10, vx: -g.ux * 4, vy: -g.uy * 4, life: 5, streak: 2, ramp: [WHITE, toC(col || '#c8d8f0')], z: 3 }); }
  // body attack: crouch, eased dash with afterimages, contact (onHit), hit-stop, eased recovery
  function* dash(sc, a, t, o) {
    o = o || {}; const g = geo(sc, a, t), of = sc.offs[a], back = o.back === undefined ? 5 : o.back, dist = o.dist || 29, nf = o.dash || 4, rec = o.rec || 7, ant = o.ant === undefined ? 4 : o.ant, arc = o.arc || 0;
    for (let i = 1; i <= ant; i++) { const e = E.out3(i / ant) * back; of.x = -g.ux * e; of.y = -g.uy * e + e * 0.3; if (o.charge) o.charge(i, g); yield; }
    for (let i = 1; i <= nf; i++) { const u = E.in2(i / nf), e = -back + u * (dist + back); of.x = g.ux * e; of.y = g.uy * e - Math.sin(u * Math.PI) * arc; ghost(sc, a, 7, 0.5, o.ghost || '#d8e8ff'); for (let q = 0; q < (o.lines || 2); q++) speedline(sc, g, g.A.x + of.x, g.A.y + of.y, o.lineCol); yield; }
    if (o.onHit) o.onHit(g);
    yield* hitstop(sc, o.hs === undefined ? 3 : o.hs);
    for (let i = 1; i <= rec; i++) { const e = dist * (1 - E.out3(i / rec)); of.x = g.ux * e; of.y = g.uy * e; yield; }
    of.x = of.y = 0;
  }
  // projectile item: eased path with arc/side bow; custom draw, trail spawner and arrival callback
  function shot(sc, P0, P1, o) {
    const life = o.life || 14, dx = P1.x - P0.x, dy = P1.y - P0.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ease = o.ease || (v => v);
    let X = P0.x, Y = P0.y;
    return fx(sc, { life, delay: o.delay || 0, z: o.z || 5, x: X, y: Y,
      step: it => { const u = ease(it.age / life), s = Math.sin(u * Math.PI); X = P0.x + dx * u + nx * s * (o.side || 0); Y = P0.y + dy * u + ny * s * (o.side || 0) - s * (o.arc || 0); it.x = X; it.y = Y; it.u = u; if (o.trail) o.trail(X, Y, it); },
      draw: (s, tt, it) => o.draw(s, X, Y, it, dx / L, dy / L), end: () => { if (o.end) o.end(X, Y); } });
  }
  // generalized banded beam (bbox raster: exact coverage, no overdraw)
  function beamP(sc, P0, P1, o) {
    const life = o.life || 20, dx = P1.x - P0.x, dy = P1.y - P0.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux, bands = o.bands, nb = bands.length, halo = toC(o.halo || bands[nb - 1]);
    return fx(sc, { life, delay: o.delay || 0, z: o.z || 6, draw: (s, tt, it) => {
      const a2 = it.age, grow = o.grow || 3, env = a2 <= grow ? E.out3(a2 / grow) : a2 > life - 5 ? Math.max(0, (life - a2) / 5) : 1, reach = Math.min(1, a2 / grow) * len, W0 = o.width || 5, wob = o.wob === undefined ? 1 : o.wob, wave = o.wave || 0;
      const WT = []; for (let d = 0; d <= reach + 1; d++) WT.push(Math.max(0.5, (W0 + Math.sin(a2 * 1.7 + d * 0.15) * wob) * env));
      const sd = s.data, sw = s.w, ex = P0.x + ux * reach, ey = P0.y + uy * reach, pad = W0 + wave + 7;
      const x0 = Math.max(0, Math.floor(Math.min(P0.x, ex) - pad)), x1 = Math.min(sw - 1, Math.ceil(Math.max(P0.x, ex) + pad)), y0 = Math.max(0, Math.floor(Math.min(P0.y, ey) - pad)), y1 = Math.min(BH - 1, Math.ceil(Math.max(P0.y, ey) + pad));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const rx = x + 0.5 - P0.x, ry = y + 0.5 - P0.y, d = rx * ux + ry * uy; if (d < 0 || d > reach) continue;
        let w = rx * nx + ry * ny; if (wave) w -= Math.sin(d * 0.12 - a2 * 0.8) * wave * env;
        const Wd = WT[d | 0], aw = Math.abs(w); if (aw > Wd + 4) continue;
        const i = y * sw + x;
        if (aw > Wd) { if (aw - Wd < 2) sd[i] = addC(sd[i], halo, 0.35); else if ((x + y) & 1) sd[i] = addC(sd[i], halo, 0.16); continue; }
        const k = aw / Wd; let c = o.colorAt ? o.colorAt(k, d, a2, w) : bands[Math.min(nb - 1, (k * nb) | 0)];
        if (o.streak && k < 0.6 && ((d - a2 * (o.speed || 9)) % 22 + 22) % 22 < 6) c = toC(o.streak);
        sd[i] = c;
      }
      if (o.helix) { const hc = toC(o.helix); for (let d = 0; d <= reach; d += 0.5) { const Wd = WT[d | 0]; if (Wd <= 1.5) continue; for (const ph of [0, Math.PI]) { const an = d * 0.16 - a2 * 0.9 + ph, w = Math.sin(an) * (Wd + 3); if (Math.cos(an) > -0.2) px(s, P0.x + ux * d + nx * w, P0.y + uy * d + ny * w, hc); } } }
      const r = (W0 * 0.9) * env + 1.5; glow(s, P0.x, P0.y, r + 6, bands[Math.min(2, nb - 1)], 0.6); discPx(s, P0.x, P0.y, r, bands[0]);
      glow(s, ex, ey, W0 * 1.8 * env + 4, bands[Math.min(1, nb - 1)], 0.7); discPx(s, ex, ey, W0 * 0.8 * env, bands[0]);
      if (o.onDraw) o.onDraw(s, env, ex, ey, it);
    } });
  }
  // tapered blade streak that wipes on in 3 frames, then retracts from its tail
  function slashP(sc, x, y, o) {
    const ang = o.ang === undefined ? 0.8 : o.ang, L = o.len || 26, life = o.life || 9, wd = o.w || 2.2, c1 = toC(o.col || WHITE), c2 = toC(o.col2 || '#a8c8f0'), curve = o.curve || 0, ca = Math.cos(ang), sa = Math.sin(ang);
    return fx(sc, { life, delay: o.delay || 0, z: o.z || 8, draw: (s, tt, it) => {
      const head = Math.min(1, it.age / 3), tail = it.age > 4 ? E.in2((it.age - 4) / (life - 4)) : 0;
      for (let q = tail * L; q <= head * L; q += 0.5) {
        const u = q / L, off = Math.sin(u * Math.PI) * curve, wv = Math.sin(u * Math.PI) * wd + 0.3, cx = x + ca * (q - L / 2) - sa * off, cy = y + sa * (q - L / 2) + ca * off;
        for (let w = -wv; w <= wv; w += 0.5) px(s, cx - sa * w, cy + ca * w, Math.abs(w) < wv * 0.45 ? c1 : c2);
        if (((q * 2) | 0) % 8 === 0) glow(s, cx, cy, wv + 3, c2, 0.25);
      }
      if (it.age <= 3) glow(s, x + ca * (head * L - L / 2), y + sa * (head * L - L / 2), 5, c1, 0.8);
    } });
  }
  function ringFx(sc, x, y, o) {
    const r0 = o.r0 === undefined ? 3 : o.r0, r1 = o.r1 === undefined ? 24 : o.r1;
    return fx(sc, { life: o.life || 12, delay: o.delay || 0, z: o.z || 6, draw: (s, t) => { const e = o.inward ? E.out3(t) : E.out3(t), r = r0 + (r1 - r0) * e; if (r < 0.5) return; ringPx(s, x, y, r, r * (o.sq || 0.85), o.ramp ? rampAt(o.ramp, t) : toC(o.col || WHITE), t < 0.5 ? (o.th || 2) : 1, o.add); } });
  }
  // two-tone gas puff with a highlight, swelling and drifting
  function cloud(sc, x, y, o) {
    const r0 = o.r || rand(4, 7), cc = toC(o.col), hc = shade(cc, 0.3), dc = shade(cc, -0.25); let X = x, Y = y; const vx = o.vx || 0, vy = o.vy || 0, life = o.life || 30;
    return fx(sc, { life, delay: o.delay || 0, z: o.z || 3, step: () => { X += vx; Y += vy; }, draw: (s, t) => {
      const r = r0 * (0.5 + E.out3(Math.min(1, t * 2)) * 0.6 + t * (o.grow || 0.3)), al = (o.alpha || 0.7) * (t < 0.7 ? 1 : (1 - t) / 0.3);
      for (let j = Math.floor(Y - r); j <= Y + r; j++) for (let i = Math.floor(X - r); i <= X + r; i++) { const dx = i + 0.5 - X, dy = j + 0.5 - Y, d = dx * dx + dy * dy; if (d > r * r) continue;
        const hl = (dx + r * 0.3) * (dx + r * 0.3) + (dy + r * 0.35) * (dy + r * 0.35) < r * r * 0.3; blendPx(s, i, j, hl ? hc : d > r * r * 0.72 ? dc : cc, d > r * r * 0.72 ? al * 0.7 : al); } } });
  }
  function zap(sc, x0, y0, x1, y1, o) { o = o || {}; const cc = toC(o.col || '#f8d830'), core = toC(o.core || WHITE); return fx(sc, { life: o.life || 4, delay: o.delay || 0, z: o.z || 7, pts: boltPts(x0, y0, x1, y1, o.disp || 10, o.depth || 3), step: it => { if (it.age % 2 === 0) it.pts = boltPts(x0, y0, x1, y1, o.disp || 10, o.depth || 3); }, draw: (s, t, it) => drawBolt(s, it.pts, it.age === 1 && o.white ? WHITE : cc, core, o.hal || 5) }); }
  function burstP(sc, x, y, n, o) { for (let i = 0; i < n; i++) { const an = o.ang !== undefined ? o.ang + rand(-o.spread, o.spread) : rand(0, Math.PI * 2), v = rand(o.v0 || 1, o.v1 || 3); pt(sc, Object.assign({ x: x + rand(-(o.jx || 0), o.jx || 0), y: y + rand(-(o.jy || 0), o.jy || 0), vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.86, life: Math.round(rand(o.l0 || 8, o.l1 || 14)), z: 8, delay: o.spreadT ? Math.floor(rand(0, o.spreadT)) : 0 }, o.p)); } }
  // screen warp (+ optional tinted scanlines) for the given frames, envelope in/out
  function warp(sc, frames, amp, col, tintAmt) {
    let wt = 0; const tmp = new Uint32Array(320), cc = col ? toC(col) : 0;
    const fn = s => { wt++; const env = Math.sin(Math.min(1, wt / frames) * Math.PI); if (wt >= frames) { if (sc.screenFx === fn) sc.screenFx = null; return; } if (env <= 0) return;
      for (let y = 0; y < BH; y++) { const sh = Math.round(Math.sin(y * 0.16 + wt * 0.4) * amp * env), row = y * 320; if (sh) shiftRow(s.data, row, sh);
        if (cc && tintAmt) mixRun(s.data, row, row + 320, cc, (y & 1 ? tintAmt : tintAmt * 0.4) * env); } };
    sc.screenFx = fn; return fn;
  }
  // vertical ground shake of the whole battle area
  function quake(sc, frames, amp) {
    let wt = 0; const fn = s => { wt++; if (wt >= frames) { if (sc.screenFx === fn) sc.screenFx = null; return; } const k = amp * (1 - wt / frames), dy = Math.round(Math.sin(wt * 2.1) * k); if (!dy) return; const d = s.data;
      if (dy > 0) { d.copyWithin(dy * 320, 0, (BH - dy) * 320); } else { d.copyWithin(0, -dy * 320, BH * 320); } };
    sc.screenFx = fn; return fn;
  }
  function pulseTint(sc, k, col, frames, amt, freq) { const cc = toC(col); return fx(sc, { life: frames, z: -100, step: it => { sc.tint[k] = [cc, (amt || 0.5) * Math.abs(Math.sin(it.age / frames * Math.PI * (freq || 1)))]; }, end: () => { sc.tint[k] = null; } }); }
  function aura(sc, k, col, frames, o) { // rising flame-like aura licks around a sprite
    o = o || {}; const c = center(sc, k), cc = toC(col), lc = shade(cc, 0.45);
    for (let i = 0; i < (o.n || 16); i++) pt(sc, { x: c.x + rand(-18, 18), y: c.y + rand(4, 22), vy: -rand(0.8, 1.6), vx: rand(-0.2, 0.2), delay: Math.floor(rand(0, frames - 10)), life: Math.round(rand(10, 15)), z: 6, sizeFn: t => 3.2 * (1 - t) + 0.5, ramp: [WHITE, lc, cc], glow: 0.3, update: q => { q.x += Math.sin((q.age + q.y) * 0.4) * 0.3; } });
    if (!o.noGlow) fx(sc, { life: frames, z: -1, draw: (s, t) => glow(s, c.x, c.y + 4, 26, cc, 0.35 * Math.sin(t * Math.PI)) });
  }
  function gather(sc, x, y, n, ramp, o) { o = o || {}; for (let i = 0; i < n; i++) { const an = rand(0, Math.PI * 2), r0 = rand(o.r0 || 14, o.r1 || 26), life = o.life || 9; pt(sc, { x, y, life, delay: Math.floor(rand(0, o.spreadT || 4)), z: 6, ramp, glow: o.glow || 0.3, update: q => { const k = 1 - q.age / life, ang = an + q.age * (o.spin || 0.2); q.x = x + Math.cos(ang) * r0 * k; q.y = y + Math.sin(ang) * r0 * k; } }); } }
  function sparkleP(sc, x, y, n, ramp, o) { o = o || {}; for (let i = 0; i < n; i++) pt(sc, { x: x + rand(-(o.rx || 16), o.rx || 16), y: y + rand(-(o.ry || 16), o.ry || 16), vy: o.vy || 0, life: Math.round(rand(10, 16)), delay: Math.floor(rand(0, o.spreadT || 10)), z: 8, shape: 'star', sizeFn: t => 2.5 * Math.sin(t * Math.PI) + 0.5, ramp, glow: 0.35 }); }
  function fistDraw(s, x, y, r, col) { const skin = toC(col || '#f8d8b0'), sh = shade(skin, -0.25), ol = C('#3a2418'); discPx(s, x, y, r + 1, ol); discPx(s, x, y, r, skin); discPx(s, x + r * 0.25, y + r * 0.25, r * 0.6, sh); discPx(s, x - r * 0.3, y - r * 0.3, r * 0.45, shade(skin, 0.2)); for (let q = -1; q <= 1; q++) linePx(s, x + q * r * 0.45, y - r * 0.8, x + q * r * 0.45, y - r * 0.2, ol); }
  function fangs(s, cx, cy, gap, w, col, up) { // a row of shaded fangs pointing at the jaw line
    const c = toC(col || WHITE), ol = C('#302030'), sd = shade(c, -0.25), dir = up ? 1 : -1;
    for (let i = -w; i <= w; i++) { const yy = cy - dir * (gap + Math.abs(i) * 0.25); px(s, cx + i, yy - dir, ol); px(s, cx + i, yy, c); }
    for (let k = -w + 2; k <= w - 2; k += 4) { const yy = cy - dir * (gap + Math.abs(k) * 0.25); for (let h = 0; h < 5; h++) { const hw = (5 - h) * 0.45; for (let q = -hw; q <= hw; q += 0.5) px(s, cx + k + q, yy + dir * h, q > hw * 0.3 ? sd : c); px(s, cx + k - hw - 0.5, yy + dir * h, ol); px(s, cx + k + hw + 0.5, yy + dir * h, ol); } }
  }
  function chevron(s, x, y, w, up, c1, c2) { for (let i = -w; i <= w; i++) { const yy = y + (up ? 1 : -1) * Math.abs(i) * 0.8; px(s, x + i, yy, c1); px(s, x + i, yy + (up ? 1 : -1), c2); px(s, x + i, yy + (up ? 2 : -2), c2); } }
  function rockDraw(s, x, y, r, rot) { // shaded faceted boulder
    const ol = C('#2a2016'), b = PAL.rock[2], l = PAL.rock[1], d = PAL.rock[3], n = 7, pts = [];
    for (let i = 0; i < n; i++) { const an = rot + i / n * Math.PI * 2, rr = r * (0.8 + 0.2 * Math.sin(i * 2.7)); pts.push([x + Math.cos(an) * rr, y + Math.sin(an) * rr]); }
    for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) { const dx = i + 0.5 - x, dy = j + 0.5 - y, an = Math.atan2(dy, dx) - rot, rr = r * (0.8 + 0.2 * Math.sin((((an / (Math.PI * 2)) * n + n * 4) % n | 0) * 2.7)), dd = Math.hypot(dx, dy); if (dd > rr + 1) continue; px(s, i, j, dd > rr ? ol : dx + dy < -r * 0.4 ? l : dx + dy > r * 0.5 ? d : b); }
  }
  function noteDraw(s, x, y, c, k) { const ol = shade(c, -0.5); discPx(s, x, y, 2.2, ol); discPx(s, x, y, 1.6, c); for (let h = 0; h < 7; h++) px(s, x + 2, y - h, ol); if (k) { linePx(s, x + 2, y - 7, x + 6, y - 8, ol); linePx(s, x + 2, y - 6, x + 6, y - 7, c); } else { px(s, x + 3, y - 6, ol); px(s, x + 4, y - 5, ol); } px(s, x - 1, y - 1, WHITE); }
  function heartDraw(s, x, y, c, sz) { const r = sz || 2; discPx(s, x - r * 0.6, y - r * 0.3, r * 0.75, c); discPx(s, x + r * 0.6, y - r * 0.3, r * 0.75, c); for (let j = 0; j <= r * 1.4; j++) { const hw = r * 1.3 * (1 - j / (r * 1.4)); for (let i = -hw; i <= hw; i += 0.5) px(s, x + i, y + j, c); } px(s, x - r * 0.7, y - r * 0.6, WHITE); }
  function zDraw(s, x, y, c, sz) { const n = Math.round(sz || 4), ol = shade(c, -0.5); for (let i = 0; i <= n; i++) { px(s, x + i, y, c); px(s, x + i, y + n, c); px(s, x + n - i, y + i, c); px(s, x + i, y + 1, ol); px(s, x + n - i, y + i + 1, ol); px(s, x + i, y + n + 1, ol); } }
  function* miniHit(sc, t, pal) { strike(sc, t, { power: 0.7, pal: pal || PAL.normal, kb: 3, sparks: 6 }); yield* hitstop(sc, 2); yield* W(7); sc.offs[t].x = sc.offs[t].y = 0; }
  // ---------- premium routines: physical / normal ----------
  const EL = { // elemental riders for punches
    ember: (sc, t, x, y) => { const F = PAL.fire; for (let i = 0; i < 12; i++) { const an = i / 12 * Math.PI * 2; pt(sc, { x, y, vx: Math.cos(an) * 2.2, vy: Math.sin(an) * 2.2 - 0.5, drag: 0.86, ay: -0.04, life: 14, z: 7, sizeFn: tt => 3.5 * (1 - tt) + 0.5, ramp: F.slice(1), glow: 0.3 }); } smoke(sc, x, y - 6, 3, '#4a4048', 16); return { pal: F, tint: '#ff8040' }; },
    icebeam: (sc, t, x, y) => { const I = PAL.ice; for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI * 2; pt(sc, { x, y, vx: Math.cos(an) * 2.4, vy: Math.sin(an) * 2.4, drag: 0.8, life: 16, z: 8, shape: 'shard', ramp: [I[0], I[1], I[2]], glow: 0.3 }); } fx(sc, { life: 14, z: 6, draw: (s, tt) => { for (let q = 0; q < 6; q++) { const an = q / 6 * Math.PI * 2, L = 12 * E.out3(Math.min(1, tt * 3)) * (1 - tt * 0.5); linePx(s, x, y, x + Math.cos(an) * L, y + Math.sin(an) * L, I[1]); px(s, x + Math.cos(an) * L, y + Math.sin(an) * L, WHITE); } } }); return { pal: I, tint: '#a0e8ff' }; },
    thundershock: (sc, t, x, y) => { for (let q = 0; q < 4; q++) { const an = rand(0, Math.PI * 2); zap(sc, x, y, x + Math.cos(an) * 20, y + Math.sin(an) * 16, { life: 4, delay: q * 2, disp: 5, depth: 2, hal: 3 }); } return { pal: PAL.elec, tint: '#fff070' }; },
    watergun: (sc, t, x, y) => { const Wt = PAL.water; burstP(sc, x, y, 14, { ang: -Math.PI / 2, spread: 1.3, v0: 1.6, v1: 3.2, p: { ay: 0.22, streak: 1.2, ramp: [Wt[0], Wt[1], Wt[2]] } }); ringFx(sc, x, y + 8, { r0: 4, r1: 18, sq: 0.35, ramp: [Wt[0], Wt[1], Wt[2]], life: 12 }); return { pal: Wt, tint: '#a0d8ff' }; },
  };
  Object.assign(R, {
    hit: function* (sc, a, t) { yield* dash(sc, a, t, { onHit: g => strike(sc, t, { x: g.B.x - g.ux * 10, y: g.B.y - g.uy * 8, kb: 5, shake: 3, col: '#fff4b0', col2: '#f8b040' }) }); yield* W(3); },
    bighit: function* (sc, a, t) {
      yield* dash(sc, a, t, { back: 7, ant: 5, dist: 34, hs: 4, rec: 6, lines: 3, onHit: g => { strike(sc, t, { x: g.B.x - g.ux * 8, y: g.B.y - g.uy * 6, power: 1.5, kb: 7, shake: 5, col: '#fff4b0', col2: '#f8c040', life: 9 }); ringFx(sc, g.B.x, g.B.y + 22, { r0: 6, r1: 30, sq: 0.3, col: '#f8f0d8', life: 10 }); smoke(sc, g.B.x, g.B.y + 20, 3, '#c8b898', 12); } });
      yield* W(3);
    },
    quick: function* (sc, a, t) {
      const g = geo(sc, a, t); for (let i = 0; i < 8; i++) pt(sc, { x: g.A.x + rand(-30, 30), y: g.A.y + rand(-24, 24), vx: g.ux * 9, vy: g.uy * 9, life: 8, delay: Math.floor(rand(0, 4)), streak: 2.5, z: 3, ramp: [WHITE, C('#d8e8ff')] });
      yield* dash(sc, a, t, { ant: 2, back: 2, dash: 3, dist: 36, hs: 2, rec: 6, lines: 4, ghost: '#ffffff', onHit: g2 => strike(sc, t, { x: g2.B.x - g2.ux * 10, y: g2.B.y - g2.uy * 8, power: 0.9, kb: 5, col: '#ffffff', col2: '#a8c8f8' }) });
      yield* W(6);
    },
    claw: function* (sc, a, t, n) {
      n = n || 3; const c = center(sc, t), ang = t === 'e' ? 1.0 : 1.0 + Math.PI / 2 * 0;
      for (let j = 0; j < n; j++) slashP(sc, c.x + (j - (n - 1) / 2) * 7, c.y + (j - (n - 1) / 2) * -2, { ang, len: 28, w: 1.8, col2: '#f0d0d8', delay: j * 2, life: 9 });
      yield* W(2 * (n - 1) + 3);
      strike(sc, t, { power: 0.8, kb: 3, sparks: 6, col: '#ffffff', col2: '#f0a0a8', life: 8 }); yield* hitstop(sc, 2); yield* W(8);
    },
    cut: function* (sc, a, t) {
      const c = center(sc, t); slashP(sc, c.x, c.y, { ang: 0.55, len: 44, w: 3, curve: 7, col2: '#b8d8ff', life: 11 });
      yield* W(3); strike(sc, t, { power: 1, kb: 4, col: '#ffffff', col2: '#88b8f0', sparks: 8, life: 9 }); sparkleP(sc, c.x + 18, c.y - 10, 2, [WHITE, PAL.steel[1]], { rx: 3, ry: 3, spreadT: 2 });
      yield* hitstop(sc, 3); yield* W(9);
    },
    chop: function* (sc, a, t) {
      const c = center(sc, t), F = PAL.fight; slashP(sc, c.x + 2, c.y - 2, { ang: Math.PI / 2 + 0.25, len: 40, w: 3.4, col2: F[2], life: 10 });
      yield* W(3); strike(sc, t, { power: 1.1, pal: F, kb: 4, shake: 3, sparks: 8, life: 9 }); yield* hitstop(sc, 3); yield* W(9);
    },
    bite: function* (sc, a, t, style) {
      const c = center(sc, t), col = style === 'shell' ? '#c8d8f0' : style === 'pincer' ? '#e8e0d0' : WHITE, w = style === 'pincer' ? 14 : 11;
      fx(sc, { life: 14, z: 8, draw: (s, tt, it) => { const a2 = it.age, gp = a2 <= 6 ? 16 * (1 - E.in3(a2 / 6)) + 1 : a2 <= 9 ? 1 : 1 + (a2 - 9) * 2.5; fangs(s, c.x, c.y, gp, w, col, true); fangs(s, c.x, c.y, gp, w, col, false); if (a2 === 6 || a2 === 7) glow(s, c.x, c.y, 14, C('#ffe0e0'), 0.7); } });
      yield* W(6); strike(sc, t, { power: style === 'pincer' ? 1.5 : 1.1, kb: 3, shake: 3, col: '#ffffff', col2: style === 'shell' ? '#88b8f0' : '#f08080', life: 9 }); yield* hitstop(sc, 3); yield* W(9);
    },
    clamp: function* (sc, a, t) { yield* R.bite(sc, a, t, 'shell'); },
    guillotine: function* (sc, a, t) { yield* R.bite(sc, a, t, 'pincer'); },
    punch: function* (sc, a, t, el) {
      const g = geo(sc, a, t), B = g.B, S = { x: g.A.x + g.ux * g.L * 0.45, y: g.A.y + g.uy * g.L * 0.45 };
      shot(sc, S, { x: B.x - g.ux * 6, y: B.y - g.uy * 6 }, { life: 5, ease: E.in2, z: 8, trail: (x, y) => { for (let q = 0; q < 2; q++) speedline(sc, g, x, y, '#f8e8d0'); }, draw: (s, x, y, it) => fistDraw(s, x, y, 3 + 5 * (it.age / 5)) });
      yield* W(5);
      const ex = el && EL[el] ? EL[el](sc, t, B.x, B.y) : null;
      strike(sc, t, { power: 1.2, kb: 5, shake: 3, pal: ex ? ex.pal : PAL.fight, tint: ex ? ex.tint : undefined, life: 9 });
      yield* hitstop(sc, 3); yield* W(ex ? 14 : 9);
    },
    dizzypunch: function* (sc, a, t) { yield* R.punch(sc, a, t); const c = center(sc, t); for (let i = 0; i < 3; i++) { const a0 = i / 3 * Math.PI * 2; pt(sc, { x: c.x, y: c.y, life: 14, z: 9, shape: 'star', size: 2, ramp: [C('#fff8a0')], glow: 0.4, update: q => { const an = a0 + q.age * 0.4; q.x = c.x + Math.cos(an) * 14; q.y = c.y - 20 + Math.sin(an) * 4; } }); } yield* W(4); },
    kick: function* (sc, a, t, arc) {
      yield* dash(sc, a, t, { dist: 26, arc: arc || 0, hs: 3, rec: 6, onHit: g => { const c = center(sc, t); slashP(sc, c.x - g.ux * 6, c.y + 6, { ang: Math.atan2(g.uy, g.ux) - 0.6, len: 30, w: 2.6, curve: 8, col2: '#f8e0a0', life: 8 }); strike(sc, t, { x: g.B.x - g.ux * 8, y: g.B.y - g.uy * 6 + 4, power: 1.3, kb: 6, shake: 4, col: '#fff0c0', col2: '#f8a040', life: 9 }); } });
      yield* W(2);
    },
    jumpkick: function* (sc, a, t) { yield* R.kick(sc, a, t, 12); },
    counter: function* (sc, a, t) {
      const F = PAL.fight;
      yield* dash(sc, a, t, { ant: 5, back: 6, dist: 32, hs: 4, rec: 6, ghost: '#ff9060', lineCol: '#f8a050', charge: (i, g) => { if (i === 1) aura(sc, a, '#f86030', 10, { n: 8, noGlow: true }); sc.tint[a] = [F[3], 0.15 * i]; },
        onHit: g => { sc.tint[a] = null; strike(sc, t, { x: g.B.x - g.ux * 8, y: g.B.y - g.uy * 6, power: 1.6, pal: F, kb: 7, shake: 5, life: 9 }); } });
      sc.tint[a] = null; yield* W(2);
    },
    rage: function* (sc, a, t) { aura(sc, a, '#f83820', 10, { n: 10 }); for (let i = 0; i < 8; i++) { sc.tint[a] = [C('#ff4030'), i % 2 ? 0.55 : 0.2]; sc.offs[a].x = (i % 2 ? 1 : -1); yield; } sc.tint[a] = null; sc.offs[a].x = 0; yield* R.hit(sc, a, t); },
    wrap: function* (sc, a, t) {
      const c = center(sc, t), band = C('#d8b070'), bd = C('#8a6a38'), bl = C('#f8e0a8');
      for (let k = 0; k < 3; k++) {
        fx(sc, { life: 10, z: 7, draw: (s, tt) => { const r = 30 - 14 * E.out3(Math.min(1, tt * 1.6)), yy = c.y - 12 + k * 12; for (let q = 0; q < 64; q++) { const an = q / 64 * Math.PI * 2, x = c.x + Math.cos(an) * r, y = yy + Math.sin(an) * r * 0.28; px(s, x, y - 1, bl); px(s, x, y, band); px(s, x, y + 1, band); px(s, x, y + 2, bd); } } });
        yield* W(4); react(sc, t, { kb: 0, flash: 1, col: '#f8d8a0', life: 6 }); sc.shake = Math.max(sc.shake, 1.5); for (let i = 0; i < 4; i++) { sc.offs[t].x = (i % 2 ? 1 : -1); yield; } sc.offs[t].x = 0; yield* W(2);
      }
      strike(sc, t, { power: 0.9, kb: 3, col: '#fff4c8', col2: '#d8a050', life: 8 }); yield* hitstop(sc, 2); yield* W(8);
    },
    needles: function* (sc, a, t, n) {
      n = n || 2; const g = geo(sc, a, t), S = PAL.steel;
      for (let j = 0; j < n; j++) { const tx = g.B.x + rand(-8, 8), ty = g.B.y + rand(-8, 8);
        shot(sc, g.M, { x: tx, y: ty }, { life: 9, delay: j * 4, ease: E.in2, z: 7, trail: (x, y, it) => { if (it.age % 2) pt(sc, { x, y, vx: -g.ux, vy: -g.uy, life: 4, streak: 2, ramp: [S[1], S[3]], z: 6 }); },
          draw: (s, x, y, it, ux, uy) => { for (let q = -5; q <= 4; q++) { px(s, x + ux * q + uy * 0.6, y + uy * q - ux * 0.6, C('#384050')); px(s, x + ux * q, y + uy * q, q > 1 ? WHITE : q > -2 ? S[2] : S[3]); } glow(s, x + ux * 4, y + uy * 4, 4, WHITE, 0.5); },
          end: (x, y) => { flare(sc, x, y, { power: 0.5, col: '#ffffff', col2: '#a0b0c8', sparks: 4 }); react(sc, t, { kb: 2, flash: 1, life: 6 }); sc.shake = Math.max(sc.shake, 1.5); } }); }
      yield* W(9 + 4 * (n - 1) + 8);
    },
    horndrill: function* (sc, a, t) {
      const g = geo(sc, a, t), B = g.B, S = PAL.steel;
      fx(sc, { life: 20, z: 7, draw: (s, tt, it) => { const u = E.in2(Math.min(1, it.age / 14)), x = g.M.x + (B.x - g.M.x) * u, y = g.M.y + (B.y - g.M.y) * u, Lh = 14;
        for (let q = 0; q <= Lh; q++) { const w = (1 - q / Lh) * 5; for (let ww = -w; ww <= w; ww += 0.5) { const sp = ((q * 1.3 + ww * 2 - it.age * 3) % 4 + 4) % 4 < 2; px(s, x - g.ux * q + g.nx * ww, y - g.uy * q + g.ny * ww, sp ? S[1] : S[3]); } }
        glow(s, x, y, 8, WHITE, 0.5); if (it.age > 14) for (let q = 0; q < 3; q++) pt(sc, { x, y, vx: rand(-3, 3), vy: rand(-3, 3), life: 6, streak: 1.5, ramp: [WHITE, S[2]], z: 8 }); } });
      yield* W(14); strike(sc, t, { power: 1.6, pal: S, kb: 6, shake: 5, life: 10 }); yield* hitstop(sc, 3); yield* W(10);
    },
    poisonsting: function* (sc, a, t) {
      const g = geo(sc, a, t), Pz = PAL.pois;
      shot(sc, g.M, g.B, { life: 10, ease: E.in2, z: 7, trail: (x, y) => pt(sc, { x, y, vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), ay: 0.1, life: 8, ramp: [Pz[1], Pz[2], Pz[3]], z: 6 }),
        draw: (s, x, y, it, ux, uy) => { for (let q = -5; q <= 4; q++) { px(s, x + ux * q + uy * 0.6, y + uy * q - ux * 0.6, Pz[4]); px(s, x + ux * q, y + uy * q, q > 1 ? WHITE : Pz[2]); } glow(s, x, y, 5, Pz[2], 0.5); } });
      yield* W(10); strike(sc, t, { power: 0.8, pal: Pz, kb: 3, life: 9 }); burstP(sc, g.B.x, g.B.y, 6, { v0: 0.6, v1: 1.6, p: { shape: 'bubble', size: 2, ramp: [Pz[1], Pz[2]], ay: -0.05 } }); yield* hitstop(sc, 2); yield* W(9);
    },
    fly: function* (sc, a, t) {
      const B = center(sc, t), F = PAL.fly, S0 = { x: B.x + (t === 'e' ? -50 : 50), y: -20 };
      shot(sc, S0, B, { life: 8, ease: E.in2, z: 8, trail: (x, y) => { for (let q = 0; q < 2; q++) pt(sc, { x: x + rand(-4, 4), y: y + rand(-4, 4), vx: (S0.x - B.x) * 0.02, vy: -1.5, life: 7, streak: 2, ramp: [WHITE, F[2]], z: 7 }); },
        draw: (s, x, y) => { glow(s, x, y, 10, F[2], 0.7); discPx(s, x, y, 3, WHITE); } });
      yield* W(8); strike(sc, t, { power: 1.4, pal: F, kb: 6, shake: 4, life: 9 }); for (let i = 0; i < 4; i++) pt(sc, { x: B.x + rand(-10, 10), y: B.y - 10, vx: rand(-1, 1), vy: rand(-0.5, 0.3), ay: 0.04, drag: 0.95, life: 20, z: 8, shape: 'leaf', size: 1.4, rot: rand(0, 6), spin: rand(-0.2, 0.2), ramp: [F[0], F[2]] });
      yield* hitstop(sc, 3); yield* W(9);
    },
    skyattack: function* (sc, a, t) {
      const g = geo(sc, a, t), G2 = PAL.gold;
      aura(sc, a, '#f8d040', 12, { n: 12 }); gather(sc, g.A.x, g.A.y, 12, [G2[2], G2[1], WHITE], { life: 10 }); pulseTint(sc, a, WHITE, 12, 0.7, 2);
      yield* W(12); sc.flash = 0.4; sc.flashColor = WHITE;
      shot(sc, g.A, g.B, { life: 8, ease: E.in2, z: 8, trail: (x, y) => { for (let q = 0; q < 3; q++) pt(sc, { x: x + rand(-3, 3), y: y + rand(-3, 3), vx: -g.ux * 2 + g.nx * rand(-1.5, 1.5), vy: -g.uy * 2 + g.ny * rand(-1.5, 1.5), life: 10, z: 7, sizeFn: tt => 3 * (1 - tt) + 0.5, ramp: [WHITE, G2[1], G2[2], G2[3]], glow: 0.3 }); },
        draw: (s, x, y) => { glow(s, x, y, 14, G2[2], 0.8); glow(s, x, y, 7, G2[1], 1); discPx(s, x, y, 4, WHITE); } });
      ghost(sc, a, 10, 0.6, '#fff0a0'); sc.vis[a] = 0.35;
      yield* W(8); sc.vis[a] = 1; strike(sc, t, { power: 2, pal: G2, kb: 7, shake: 6, life: 10 }); sc.flash = 0.5; ringFx(sc, g.B.x, g.B.y, { r0: 4, r1: 34, ramp: [WHITE, G2[1], G2[2]], life: 12 });
      yield* hitstop(sc, 3); yield* W(11); sc.vis[a] = 1;
    },
    wing: function* (sc, a, t) {
      const c = center(sc, t), F = PAL.fly;
      yield* dash(sc, a, t, { ant: 3, dist: 16, dash: 3, hs: 0, rec: 5, ghost: '#e8f0ff' });
      slashP(sc, c.x, c.y, { ang: 0.5, len: 34, w: 2.6, curve: 6, col2: F[2], life: 9 }); slashP(sc, c.x, c.y, { ang: Math.PI - 0.5, len: 34, w: 2.6, curve: -6, col2: F[2], life: 9, delay: 3 });
      yield* W(4); strike(sc, t, { power: 1, pal: F, kb: 4, life: 9 }); for (let i = 0; i < 5; i++) pt(sc, { x: c.x + rand(-12, 12), y: c.y + rand(-12, 0), vx: rand(-0.8, 0.8), vy: rand(-0.6, 0), ay: 0.04, drag: 0.94, life: 18, z: 9, shape: 'leaf', size: 1.4, rot: rand(0, 6), spin: rand(-0.25, 0.25), ramp: [F[0], F[1], F[2]] });
      yield* hitstop(sc, 2); yield* W(9);
    },
    dig: function* (sc, a, t) {
      const c = center(sc, t), Rk = PAL.rock;
      fx(sc, { life: 18, z: 2, draw: (s, tt) => { const L = 26 * E.out3(Math.min(1, tt * 3)); for (let q = -1; q <= 1; q += 2) { let x = c.x, y = c.y + 24; for (let k = 0; k < 6; k++) { const nx = x + q * L / 6, ny = y + Math.sin(k * 2.3) * 2; linePx(s, x, y, nx, ny, C('#3a2a1a')); x = nx; y = ny; } } } });
      yield* W(4);
      for (let i = 0; i < 12; i++) pt(sc, { x: c.x + rand(-14, 14), y: c.y + 22, vx: rand(-1.6, 1.6), vy: -rand(2.5, 4.5), ay: 0.3, life: 18, z: 8, update: q => { q.rot += 0.3; }, draw: undefined, ramp: [Rk[1]] }).draw = (s, tt, q) => rockDraw(s, q.x, q.y, 2 + (q.vx > 0 ? 0.5 : 0), q.rot);
      smoke(sc, c.x, c.y + 18, 4, '#b89870', 16); strike(sc, t, { dy: 14, power: 1.4, pal: Rk, kb: 0, shake: 5, life: 10 }); for (let i = 0; i < 5; i++) { sc.offs[t].y = -[4, 7, 6, 3, 1][i]; yield; }
      sc.offs[t].y = 0; yield* hitstop(sc, 2); yield* W(10);
    },
    seismictoss: function* (sc, a, t) {
      const c = center(sc, t), F = PAL.fight;
      for (let i = 1; i <= 8; i++) { sc.offs[t].y = -26 * E.out3(i / 8); sc.offs[t].x = Math.sin(i) * 1.5; ghost(sc, t, 5, 0.3, '#ffe0b0'); yield; }
      for (let i = 1; i <= 3; i++) { sc.offs[t].y = -26 * (1 - E.in2(i / 3)); ghost(sc, t, 5, 0.4, '#ffd0a0'); yield; }
      sc.offs[t].x = 0; sc.offs[t].y = 0; strike(sc, t, { dy: 16, power: 1.6, pal: F, kb: 0, shake: 6, life: 9 }); ringFx(sc, c.x, c.y + 24, { r0: 6, r1: 34, sq: 0.3, col: '#f8e8c8', life: 10 }); smoke(sc, c.x, c.y + 20, 4, '#c8b898', 14); quake(sc, 10, 3);
      yield* hitstop(sc, 3); const yb = [2, 3, -1, 0]; for (const v of yb) { sc.offs[t].y = v; yield; } sc.offs[t].y = 0; yield* W(4);
    },
    tailwhip: function* (sc, a, t) {
      const c = center(sc, a); for (let i = 0; i < 14; i++) { sc.offs[a].x = Math.sin(i * 0.9) * 5; if (i % 4 === 0) slashP(sc, c.x + (a === 'p' ? 18 : -18), c.y + 10, { ang: Math.PI / 2 + (i % 8 ? 0.5 : -0.5), len: 18, w: 1.4, curve: 5, col2: '#e8e8ff', life: 6, z: 4 }); yield; }
      sc.offs[a].x = 0; yield* stat(sc, t, false);
    },
    leer: function* (sc, a, t, col) {
      const g = geo(sc, a, t), A = g.A, cc = col ? C(col) : C('#f86060'), eye = { x: A.x + g.ux * 8, y: A.y - 8 };
      for (const dx of [-5, 5]) fx(sc, { life: 14, z: 9, draw: (s, tt) => { const k = Math.sin(tt * Math.PI), L = 10 * k; glow(s, eye.x + dx, eye.y, 8 * k + 1, cc, 0.8); for (let q = -L; q <= L; q++) { px(s, eye.x + dx + q, eye.y, Math.abs(q) < L * 0.4 ? WHITE : cc); px(s, eye.x + dx, eye.y + q * 0.6, Math.abs(q) < L * 0.4 ? WHITE : cc); } } });
      yield* W(10); beamP(sc, eye, center(sc, t), { life: 8, width: 1.2, wob: 0.3, bands: [WHITE, cc], halo: cc, grow: 2 }); yield* W(6); react(sc, t, { kb: 0, flash: 1, col: cc, life: 6 });
      yield* stat(sc, t, false);
    },
    sound: function* (sc, a, t, col) {
      const g = geo(sc, a, t), cc = C(col || '#ffffff'), dir = Math.atan2(g.uy, g.ux);
      for (let i = 0; i < 5; i++) fx(sc, { life: 18, delay: i * 4, z: 7, draw: (s, tt) => { const r = 6 + E.out3(tt) * g.L * 0.95, span = 0.35 + tt * 0.15, al = 1 - tt; for (let q = -24; q <= 24; q++) { const an = dir + q / 24 * span, x = g.M.x + Math.cos(an) * r, y = g.M.y + Math.sin(an) * r; addPx(s, x, y, cc, 0.9 * al); addPx(s, x - Math.cos(an) * 1.5, y - Math.sin(an) * 1.5, cc, 0.5 * al); if (tt < 0.5) px(s, x, y, WHITE); } } });
      yield* W(18); for (let i = 0; i < 14; i++) { sc.offs[t].x = (i % 2 ? 1.5 : -1.5); if (i % 5 === 0) react(sc, t, { kb: 0, flash: 1, col: cc, life: 5 }); yield; } sc.offs[t].x = 0; yield* W(6);
    },
    sonicboom: function* (sc, a, t) {
      const g = geo(sc, a, t), dir = Math.atan2(g.uy, g.ux);
      for (let j = 0; j < 2; j++) shot(sc, g.M, g.B, { life: 12, delay: j * 5, ease: E.in2, z: 7, draw: (s, x, y, it) => { const r = 10 + it.age * 0.6; for (let q = -14; q <= 14; q++) { const an = dir + q / 14 * 1.1, w = (1 - Math.abs(q) / 14) * 2.5; for (let ww = 0; ww <= w; ww += 0.5) px(s, x + Math.cos(an) * (r - ww) - g.ux * r, y + Math.sin(an) * (r - ww) - g.uy * r, ww < w * 0.5 ? WHITE : C('#c8d8f0')); } glow(s, x, y, 8, C('#d8e8ff'), 0.4); },
        end: () => { strike(sc, t, { power: 1, pal: PAL.fly, kb: 4, life: 8 }); } });
      yield* W(12 + 5 + 10);
    },
    sing: function* (sc, a, t) {
      const g = geo(sc, a, t), cols = ['#ffb0d8', '#a0d8ff', '#fff0a0', '#b8f0a0', '#e0b8ff'].map(C);
      for (let j = 0; j < 6; j++) { const cc = cols[j % 5], ph = rand(0, 6), side = rand(-14, 14);
        shot(sc, g.M, { x: g.B.x + rand(-12, 12), y: g.B.y + rand(-10, 6) }, { life: 30, delay: j * 5, side, z: 7, draw: (s, x, y, it) => { const yy = y + Math.sin(it.age * 0.4 + ph) * 3; glow(s, x, yy - 3, 7, cc, 0.4); noteDraw(s, x, yy, cc, j % 2); } }); }
      yield* W(30 + 25 + 2); sparkleP(sc, g.B.x, g.B.y, 6, [WHITE, cols[0], cols[4]], { spreadT: 6 }); pulseTint(sc, t, '#ffc8e8', 12, 0.4); yield* W(10);
    },
    disable: function* (sc, a, t) {
      const c = center(sc, t), Rd = PAL.red;
      ringFx(sc, c.x, c.y, { r0: 30, r1: 10, inward: true, ramp: [Rd[1], Rd[2], Rd[3]], life: 8, add: 0.9 });
      fx(sc, { life: 14, delay: 4, z: 9, draw: (s, tt) => { const L = 9 * E.out3(Math.min(1, tt * 3)), k = 1 - tt * 0.6; glow(s, c.x, c.y, 14, Rd[2], 0.6 * k); for (let q = -L; q <= L; q += 0.5) for (let w = -1.2; w <= 1.2; w += 0.5) { px(s, c.x + q + w * 0.7, c.y + q - w * 0.7, Math.abs(w) < 0.6 ? WHITE : Rd[2]); px(s, c.x + q + w * 0.7, c.y - q + w * 0.7, Math.abs(w) < 0.6 ? WHITE : Rd[2]); } } });
      yield* W(6); react(sc, t, { kb: 0, flash: 1, col: Rd[2], life: 10 }); yield* W(10);
    },
    focus: function* (sc, a) {
      const c = center(sc, a), G2 = PAL.gold;
      for (let i = 0; i < 16; i++) pt(sc, { x: c.x + rand(-20, 20), y: c.y + 24, vy: -rand(3, 4.5), life: 9, delay: Math.floor(rand(0, 12)), streak: 2.5, z: 7, ramp: [WHITE, G2[1], G2[2]] });
      aura(sc, a, '#f8b040', 20, { n: 10 }); pulseTint(sc, a, '#f8c060', 20, 0.5); yield* W(17);
      flare(sc, c.x, c.y - 6, { power: 0.6, col: '#fff8c0', col2: '#f8b040', sparks: 6 }); yield* W(7);
    },
    bide: function* (sc, a) { aura(sc, a, '#f87030', 22, { n: 12 }); pulseTint(sc, a, '#ff8040', 22, 0.5, 2); for (let i = 0; i < 22; i++) { sc.offs[a].x = (i % 2 ? 1 : -1) * (i > 10 ? 1.5 : 0.8); yield; } sc.offs[a].x = 0; yield* W(2); },
    glow: function* (sc, a, t, col) {
      const c = center(sc, a), cc = C(col || '#ffffff'), lc = shade(cc, 0.4);
      ringFx(sc, c.x, c.y + 22, { r0: 4, r1: 28, sq: 0.3, ramp: [WHITE, lc, cc], life: 14, add: 0.9 });
      for (let i = 0; i < 12; i++) pt(sc, { x: c.x + rand(-18, 18), y: c.y + rand(6, 22), vy: -rand(0.8, 1.6), life: 16, delay: Math.floor(rand(0, 10)), z: 7, shape: 'star', sizeFn: tt => 2 * Math.sin(tt * Math.PI) + 0.5, ramp: [WHITE, lc, cc], glow: 0.35 });
      fx(sc, { life: 10, delay: 12, z: 9, draw: (s, tt) => { const x = c.x - 20 + 40 * E.io(tt); for (let q = -24; q <= 24; q++) addPx(s, x + q * 0.4, c.y + q, WHITE, 0.45 * Math.sin(tt * Math.PI)); } });
      pulseTint(sc, a, cc, 24, 0.55); yield* W(26);
    },
    harden: function* (sc, a) { yield* R.glow(sc, a, null, '#d0d8e8'); },
    doubleteam: function* (sc, a) {
      for (let i = 0; i < 22; i++) { const sp = 6 + 18 * E.out3(Math.min(1, i / 10)); if (i % 2 === 0) for (const k of [-2, -1, 1, 2]) ghost(sc, a, 3, k * k === 1 ? 0.5 : 0.3, '#d8e8ff', k * sp * 0.5, 0); sc.offs[a].x = (i % 4 < 2 ? -1 : 1) * 3; sc.vis[a] = i % 2 ? 0.55 : 1; yield; }
      sc.offs[a].x = 0; sc.vis[a] = 1; yield* W(2);
    },
    minimize: function* (sc, a) {
      const c = center(sc, a); ringFx(sc, c.x, c.y + 8, { r0: 30, r1: 4, inward: true, col: '#e8f0ff', life: 12, add: 0.8 }); sparkleP(sc, c.x, c.y + 10, 6, [WHITE, C('#c8e0ff')], { spreadT: 10 });
      for (let i = 0; i < 12; i++) { sc.scale[a] = 1 - E.out3(i / 12) * 0.5; if (i % 3 === 0) ghost(sc, a, 4, 0.3, '#ffffff'); yield; } yield* W(10); sc.scale[a] = 1;
    },
    transform: function* (sc, a) {
      const c = center(sc, a); gather(sc, c.x, c.y, 14, [C('#c8e0ff'), WHITE], { spin: 0.35, life: 10 });
      fx(sc, { life: 20, z: 9, draw: (s, tt) => { const y0 = c.y + 30 - 64 * tt; for (let q = -1; q <= 1; q++) for (let x = c.x - 28; x <= c.x + 28; x++) addPx(s, x, y0 + q * 2, WHITE, 0.5 - Math.abs(q) * 0.2); } });
      for (let i = 0; i < 20; i++) { sc.tint[a] = [WHITE, 0.85 * Math.sin(i / 20 * Math.PI) + (i % 4 < 2 ? 0.1 : 0)]; yield; } sc.tint[a] = null; yield* W(2);
    },
    teleport: function* (sc, a) {
      const c = center(sc, a), G2 = PAL.psy;
      fx(sc, { life: 22, z: 8, draw: (s, tt) => { const w = 12 * Math.sin(tt * Math.PI); for (let y = 0; y < c.y + 30; y++) for (let x = -w; x <= w; x++) addPx(s, c.x + x, y, Math.abs(x) < w * 0.35 ? WHITE : G2[1], 0.5 * (1 - Math.abs(x) / (w + 1))); } });
      for (let i = 0; i < 10; i++) pt(sc, { x: c.x + rand(-10, 10), y: c.y + rand(-10, 24), vy: -rand(3, 5), life: 12, delay: Math.floor(rand(0, 10)), streak: 2, z: 9, ramp: [WHITE, G2[1]] });
      for (let i = 0; i < 12; i++) { sc.vis[a] = i % 2 ? 0.3 : 1; sc.offs[a].y = -E.in2(i / 12) * 10; yield; } sc.vis[a] = 0; sc.offs[a].y = 0; yield* W(10);
    },
    metronome: function* (sc, a) {
      const c = center(sc, a), sk = C('#f8d8b0'), ol = C('#3a2418');
      for (let i = 0; i < 24; i++) { const an = Math.sin(i * 0.55) * 0.7 - Math.PI / 2, bx = c.x, by = c.y - 14, tx = bx + Math.cos(an) * 12, ty = by + Math.sin(an) * 12;
        fx(sc, { life: 1, z: 9, draw: s => { for (let q = 0; q <= 12; q++) { const x = bx + (tx - bx) * q / 12, y = by + (ty - by) * q / 12; discPx(s, x, y, 2, ol); } for (let q = 0; q <= 12; q++) { const x = bx + (tx - bx) * q / 12, y = by + (ty - by) * q / 12; discPx(s, x, y, 1.2, sk); } discPx(s, bx, by + 2, 4, ol); discPx(s, bx, by + 2, 3, sk); } });
        if (i % 6 === 3) pt(sc, { x: tx, y: ty, vx: rand(-1, 1), vy: -1, life: 10, z: 9, shape: 'star', size: 2, ramp: [WHITE, C('#fff0a0')], glow: 0.4 }); yield; }
      yield* W(2);
    },
    mimic: function* (sc, a) { const c = center(sc, a); sparkleP(sc, c.x, c.y, 5, [WHITE, C('#e0e8ff')], { spreadT: 8 }); for (let i = 0; i < 16; i++) { if (i % 3 === 0) ghost(sc, a, 5, 0.4, '#e8f0ff', (i % 2 ? 4 : -4), 0); sc.tint[a] = [C('#f0f0ff'), 0.5 * Math.sin(i / 16 * Math.PI)]; yield; } sc.tint[a] = null; yield* W(2); },
    conversion: function* (sc, a) { const c = center(sc, a), cols = ['#ff8080', '#f8d860', '#80f080', '#80c0ff', '#c080ff'].map(C); for (let i = 0; i < 20; i++) { const cc = cols[i % 5]; sc.tint[a] = [cc, 0.5]; fx(sc, { life: 3, z: 9, draw: s => { const y = c.y + 26 - i * 3; for (let x = c.x - 24; x <= c.x + 24; x++) addPx(s, x, y, cc, 0.5); } }); yield; } sc.tint[a] = null; sparkleP(sc, c.x, c.y, 4, [WHITE, cols[3]], { spreadT: 2 }); yield* W(4); },
    recharge: function* (sc, a) { const c = center(sc, a); for (let i = 0; i < 3; i++) cloud(sc, c.x + rand(-10, 10), c.y - 6, { col: '#d0d0d8', r: 3, vy: -0.6, life: 10, delay: i * 3, alpha: 0.5 }); yield* W(10); },
    swords: function* (sc, a) {
      const c = center(sc, a), S = PAL.steel;
      for (let i = 0; i < 3; i++) { const a0 = i / 3 * Math.PI * 2; fx(sc, { life: 30, z: 8, draw: (s, tt, it) => { const an = a0 + it.age * 0.28, x = c.x + Math.cos(an) * 20, y = c.y + Math.sin(an) * 8 - 4, front = Math.sin(an) > 0;
        for (let q = -15; q <= 7; q++) { const w = q > 3 ? 0.7 : 1.7 * Math.min(1, (q + 16) / 4); for (let ww = -w; ww <= w; ww += 0.5) px(s, x + ww, y + q, q > 3 ? C('#806040') : ww > 0 ? S[2] : front ? WHITE : S[1]); } for (let ww = -4; ww <= 4; ww++) { px(s, x + ww, y + 3, C('#d8b048')); px(s, x + ww, y + 4, C('#9a7020')); } if (it.age % 8 === (i * 3) % 8) glow(s, x, y - 8, 5, WHITE, 0.9); } }); }
      yield* W(28); flare(sc, c.x, c.y - 10, { power: 0.8, col: '#ffffff', col2: '#b8c8e8', sparks: 6 }); yield* stat(sc, a, true, '#ffa040');
    },
    splash: function* (sc, a) {
      const c = center(sc, a), Wt = PAL.water;
      for (let k = 0; k < 3; k++) { for (let i = 0; i < 8; i++) { sc.offs[a].y = -Math.sin(i / 8 * Math.PI) * 10; yield; } burstP(sc, c.x, c.y + 26, 8, { ang: -Math.PI / 2, spread: 1.2, v0: 1.2, v1: 2.6, p: { ay: 0.22, streak: 1.2, ramp: [Wt[0], Wt[1], Wt[2]] } }); ringFx(sc, c.x, c.y + 28, { r0: 4, r1: 20, sq: 0.3, ramp: [Wt[0], Wt[1]], life: 9 }); }
      sc.offs[a].y = 0; yield* W(9);
    },
    swift: function* (sc, a, t) {
      const g = geo(sc, a, t), cols = ['#fff8a0', '#ffd0f0', '#c8f0ff', '#fff0c0', '#d8ffd0'].map(C);
      for (let j = 0; j < 5; j++) { const cc = cols[j], side = (j - 2) * 9;
        shot(sc, g.M, { x: g.B.x + rand(-8, 8), y: g.B.y + rand(-8, 8) }, { life: 15, delay: j * 3, side, ease: E.io, z: 7, trail: (x, y, it) => { if (it.age % 2) pt(sc, { x, y, vx: rand(-0.4, 0.4), vy: rand(-0.4, 0.4), life: 8, z: 6, shape: 'star', sizeFn: tt => 1.5 * (1 - tt), ramp: [WHITE, cc], glow: 0.2 }); },
          draw: (s, x, y, it) => { glow(s, x, y, 7, cc, 0.6); drawShape(s, 'star', x, y, 3, cc, 0, 0); }, end: (x, y) => { flare(sc, x, y, { power: 0.5, col: '#ffffff', col2: '#f8d048', sparks: 4 }); react(sc, t, { kb: 2, flash: 1, life: 6 }); } }); }
      yield* W(15 + 12 + 10);
    },
    coins: function* (sc, a, t) {
      yield* R.hit(sc, a, t); const c = center(sc, t);
      for (let i = 0; i < 10; i++) pt(sc, { x: c.x, y: c.y, vx: rand(-2, 2), vy: -rand(2, 3.5), ay: 0.25, life: 20, z: 9, ramp: [0], draw: undefined }).draw = (s, tt, q) => { const w = Math.abs(Math.cos(q.age * 0.5 + q.vx)) * 2.5 + 0.5; for (let j = -2.5; j <= 2.5; j += 0.5) for (let ii = -w; ii <= w; ii += 0.5) px(s, q.x + ii, q.y + j, ii < 0 && j < 0 ? C('#fff4b0') : C('#e8b030')); if (q.age % 6 < 2) glow(s, q.x, q.y, 4, WHITE, 0.7); };
      yield* W(16);
    },
    bone: function* (sc, a, t) {
      const g = geo(sc, a, t), bc = C('#f0e8d0'), bd = C('#b8a888'), ol = C('#4a3a28');
      shot(sc, g.M, g.B, { life: 14, arc: 12, z: 7, draw: (s, x, y, it) => { const an = it.age * 0.7, ca = Math.cos(an), sa = Math.sin(an); for (let q = -5; q <= 5; q++) { discPx(s, x + ca * q, y + sa * q, 1.6, ol); } for (const e of [-5, 5]) { discPx(s, x + ca * e - sa * 1.4, y + sa * e + ca * 1.4, 2.2, ol); discPx(s, x + ca * e + sa * 1.4, y + sa * e - ca * 1.4, 2.2, ol); } for (let q = -5; q <= 5; q++) px(s, x + ca * q, y + sa * q, bc); for (const e of [-5, 5]) { discPx(s, x + ca * e - sa * 1.4, y + sa * e + ca * 1.4, 1.4, bc); discPx(s, x + ca * e + sa * 1.4, y + sa * e - ca * 1.4, 1.4, bd); } } });
      yield* W(14); strike(sc, t, { power: 1.3, pal: PAL.rock, kb: 5, shake: 4, life: 9 }); yield* hitstop(sc, 3); yield* W(9);
    },
    egg: function* (sc, a, t) {
      const g = geo(sc, a, t);
      shot(sc, g.M, g.B, { life: 16, arc: 22, z: 7, draw: (s, x, y, it) => { const ol = C('#5a4a30'); for (let j = -4; j <= 4; j++) for (let i = -3; i <= 3; i++) { const d = i * i / 9 + j * j / 16; if (d <= 1.15) px(s, x + i, y + j, d > 0.8 ? ol : i + j < -2 ? WHITE : (i * 3 + j * 2 + it.age) % 7 === 0 ? C('#d0c090') : C('#f8f0d8')); } } });
      yield* W(16); yield* R.explosionSmall(sc, a, t);
    },
    explosionSmall: function* (sc, a, t) {
      const c = center(sc, t), F = PAL.fire;
      for (let i = 0; i < 14; i++) { const an = rand(0, Math.PI * 2), v = rand(1, 2.6); pt(sc, { x: c.x, y: c.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.86, life: 16, z: 7, sizeFn: tt => 4 * (1 - tt) + 0.5, ramp: F.slice(0, 5), glow: 0.3 }); }
      strike(sc, t, { power: 1.4, pal: F, kb: 5, shake: 4, life: 10 }); smoke(sc, c.x, c.y - 4, 4, '#4a4048', 18); yield* hitstop(sc, 2); yield* W(12);
    },
    explosion: function* (sc, a, t) {
      const c = center(sc, a), F = PAL.fire;
      pulseTint(sc, a, WHITE, 8, 0.9, 2); fx(sc, { life: 8, z: 9, draw: (s, tt) => glow(s, c.x, c.y, 6 + 18 * tt, F[1], 0.9) }); yield* W(8);
      sc.flash = 1; sc.flashColor = WHITE; sc.shake = 10; quake(sc, 24, 4);
      fx(sc, { life: 22, z: 8, draw: (s, tt) => { const r = 8 + 46 * E.out3(tt), k = 1 - tt; glow(s, c.x, c.y, r * 1.3, F[3], 0.7 * k); for (let b = 4; b >= 0; b--) { const rr = r * (0.35 + b * 0.16) * (1 - tt * 0.3); if (rr > 0.5) discPx(s, c.x, c.y, rr, F[b]); } } });
      ringFx(sc, c.x, c.y, { r0: 10, r1: 80, ramp: [WHITE, F[1], F[3]], life: 16, th: 3 }); ringFx(sc, c.x, c.y + 20, { r0: 10, r1: 90, sq: 0.25, ramp: [WHITE, F[2]], life: 18 });
      for (let i = 0; i < 26; i++) { const an = rand(0, Math.PI * 2), v = rand(2, 6); pt(sc, { x: c.x, y: c.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, drag: 0.9, ay: 0.1, life: Math.round(rand(14, 24)), z: 9, streak: 1.5, ramp: [WHITE, F[1], F[2], F[3]] }); }
      smoke(sc, c.x, c.y - 6, 8, '#3a3038', 26);
      yield* W(20); strike(sc, t, { power: 1.8, pal: F, kb: 7, shake: 8, life: 12 }); yield* hitstop(sc, 3); yield* W(12);
    },
    triattack: function* (sc, a, t) {
      const g = geo(sc, a, t), B = g.B, cols = [PAL.fire, PAL.ice, PAL.elec];
      for (let i = 0; i < 3; i++) { const a0 = i / 3 * Math.PI * 2 - Math.PI / 2; let X = 0, Y = 0;
        fx(sc, { life: 34, z: 8, step: it => { const a2 = it.age, r = a2 < 20 ? 22 : 22 * (1 - E.in2((a2 - 20) / 14)), an = a0 + a2 * 0.18, u = E.io(Math.min(1, a2 / 20)), cx = g.M.x + (B.x - g.M.x) * u, cy = g.M.y + (B.y - g.M.y) * u; X = cx + Math.cos(an) * r; Y = cy + Math.sin(an) * r * 0.8; it.cx = cx; it.cy = cy; if (a2 % 2) pt(sc, { x: X, y: Y, life: 8, z: 7, sizeFn: tt => 2 * (1 - tt) + 0.5, ramp: [cols[i][1], cols[i][2], cols[i][3]] }); },
          draw: (s, tt, it) => { glow(s, X, Y, 9, cols[i][2], 0.7); discPx(s, X, Y, 3.4, cols[i][2]); discPx(s, X - 0.6, Y - 0.6, 2, cols[i][0]); if (i === 0 && it.age > 4) { for (let q = 0; q < 3; q++) { const an1 = a0 + it.age * 0.18 + q / 3 * Math.PI * 2, an2 = an1 + Math.PI * 2 / 3, r = it.age < 20 ? 22 : 22 * (1 - E.in2((it.age - 20) / 14)); for (let k = 0; k <= 1; k += 0.05) addPx(s, it.cx + (Math.cos(an1) * (1 - k) + Math.cos(an2) * k) * r, it.cy + (Math.sin(an1) * (1 - k) + Math.sin(an2) * k) * r * 0.8, WHITE, 0.5); } } } }); }
      yield* W(34); EL.ember(sc, t, B.x - 6, B.y); EL.icebeam(sc, t, B.x + 6, B.y); EL.thundershock(sc, t, B.x, B.y - 6);
      strike(sc, t, { power: 1.6, pal: PAL.normal, kb: 6, shake: 5, life: 12 }); yield* hitstop(sc, 3); yield* W(14);
    },
    string: function* (sc, a, t) {
      const g = geo(sc, a, t), c = g.B;
      for (let j = 0; j < 8; j++) { const tx = c.x + rand(-16, 16), ty = c.y + rand(-14, 14); fx(sc, { life: 40, delay: j * 2, z: 7, draw: (s, tt, it) => { const u = E.out3(Math.min(1, it.age / 10)), fade = it.age > 30 ? (40 - it.age) / 10 : 1, ex = g.M.x + (tx - g.M.x) * u, ey = g.M.y + (ty - g.M.y) * u; if (fade <= 0) return; for (let k = 0; k <= 1; k += 0.01) { const x = g.M.x + (ex - g.M.x) * k, y = g.M.y + (ey - g.M.y) * k + Math.sin(k * Math.PI) * 4; addPx(s, x, y, WHITE, 0.55 * fade); } } }); }
      yield* W(16);
      fx(sc, { life: 34, z: 8, draw: (s, tt) => { const k = E.out3(Math.min(1, tt * 3)), fade = tt > 0.75 ? (1 - tt) / 0.25 : 1; for (let q = 0; q < 8; q++) { const an = q / 8 * Math.PI * 2; lineAdd(s, c.x, c.y, c.x + Math.cos(an) * 22 * k, c.y + Math.sin(an) * 18 * k, WHITE, 0.6 * fade); } for (let r = 6; r <= 22; r += 5) ringPx(s, c.x, c.y, r * k, r * k * 0.82, C('#f0f0f8'), 1, 0.5 * fade); } });
      pulseTint(sc, t, '#f0f0ff', 34, 0.3); yield* W(36);
    },
    healitem: function* (sc, a) { yield* R.heal(sc, a); },
    heal: function* (sc, a, t, col) {
      const c = center(sc, a), Hp = PAL.heal;
      ringFx(sc, c.x, c.y + 22, { r0: 30, r1: 6, inward: true, sq: 0.3, ramp: [Hp[2], Hp[1], WHITE], life: 14, add: 0.9 });
      for (let i = 0; i < 10; i++) { const x0 = c.x + rand(-18, 18), y0 = c.y + rand(0, 24); fx(sc, { life: 18, delay: Math.floor(rand(0, 14)), z: 8, draw: (s, tt) => { const y = y0 - tt * 20, k = Math.sin(tt * Math.PI), sz = Math.round(1 + k * 1.6); glow(s, x0, y, 5, Hp[3], 0.5 * k); for (let q = -sz; q <= sz; q++) { px(s, x0 + q, y, Hp[1]); px(s, x0, y + q, Hp[1]); } px(s, x0, y, WHITE); } }); }
      sparkleP(sc, c.x, c.y, 6, [WHITE, Hp[1], Hp[2]], { spreadT: 16 });
      fx(sc, { life: 30, z: -1, draw: (s, tt) => glow(s, c.x, c.y, 28, Hp[3], 0.4 * Math.sin(tt * Math.PI)) });
      pulseTint(sc, a, '#c8ffb0', 30, 0.55); yield* W(32);
    },
    rest: function* (sc, a) { const c = center(sc, a); for (let i = 0; i < 3; i++) { const x0 = c.x + 8, y0 = c.y - 14; fx(sc, { life: 30, delay: i * 6, z: 9, draw: (s, tt) => { const x = x0 + tt * 14 + Math.sin(tt * 8) * 2, y = y0 - tt * 18; glow(s, x + 2, y + 2, 6, C('#a0b8ff'), 0.4); zDraw(s, x, y, C('#e8eeff'), 3 + i); } }); } yield* R.heal(sc, a); },
    shield: function* (sc, a, t, col) {
      const g = geo(sc, a, t || other(a)), c = center(sc, a), cc = C(col || '#b8e0ff'), lc = shade(cc, 0.35), ox = c.x + g.ux * 20, oy = c.y + g.uy * 6;
      fx(sc, { life: 38, z: 8, draw: (s, tt, it) => { const k = Math.min(1, it.age / 6) * (tt > 0.8 ? (1 - tt) / 0.2 : 1), sweep = ((it.age * 2.2) % 70) - 35;
        for (let j = -24; j <= 24; j++) for (let i = -9; i <= 9; i++) { const hx = Math.abs(i) / 9 + Math.abs(j) / 30; if (hx > 1 || Math.abs(j) > 24 * k) continue; const x = ox + i, y = oy + j, edge = hx > 0.85, hexg = ((j + 30) % 8 === 0) || (((i + 9) + ((j + 30) >> 3) * 4) % 8 === 0); if (edge) { px(s, x, y, lc); } else if (Math.abs(j - sweep) < 2) addPx(s, x, y, WHITE, 0.55); else if (hexg) addPx(s, x, y, cc, 0.35); else addPx(s, x, y, cc, 0.08); }
        if (it.age < 8) glow(s, ox, oy, 20, cc, 0.4); } });
      sparkleP(sc, ox, oy, 4, [WHITE, lc], { rx: 8, ry: 22, spreadT: 24 }); yield* W(40);
    },
    lick: function* (sc, a, t) {
      const c = center(sc, t), tg = C('#f07898'), td = C('#b84868'), tl = C('#ffb8c8'), ol = C('#5a1830');
      fx(sc, { life: 14, z: 8, draw: (s, tt, it) => { const y0 = c.y + 18 - 34 * E.io(Math.min(1, it.age / 10)), len = 22; for (let q = 0; q < len; q++) { const w = 4.5 * Math.sqrt(1 - q / len) + 0.6, y = y0 + q, xo = Math.sin(q * 0.2 + it.age * 0.5) * 2; for (let i = -w - 1; i <= w + 1; i += 0.5) px(s, c.x + xo + i, y, Math.abs(i) > w ? ol : Math.abs(i) < 0.7 ? td : i < -w * 0.4 ? tl : tg); } } });
      yield* W(10); strike(sc, t, { power: 0.8, pal: PAL.ghost, kb: 3, life: 9 }); for (let q = 0; q < 3; q++) zap(sc, c.x + rand(-16, 16), c.y + rand(-14, 14), c.x + rand(-8, 8), c.y + rand(-8, 8), { col: '#b898e8', core: '#f0e8ff', life: 3, delay: q * 2, disp: 4, depth: 2, hal: 3 });
      yield* hitstop(sc, 2); yield* W(12);
    },
    kiss: function* (sc, a, t) {
      const g = geo(sc, a, t), pk = C('#ff80b8');
      for (let j = 0; j < 4; j++) shot(sc, g.M, { x: g.B.x + rand(-10, 10), y: g.B.y + rand(-8, 4) }, { life: 18, delay: j * 3, side: (j - 1.5) * 8, z: 8, draw: (s, x, y, it) => { glow(s, x, y, 7, pk, 0.5); heartDraw(s, x, y + Math.sin(it.age * 0.5) * 2, pk, 2.2); } });
      yield* W(26); pulseTint(sc, t, '#ffb0d8', 4, 0.5); sparkleP(sc, g.B.x, g.B.y, 4, [WHITE, pk], { spreadT: 2 }); yield* W(4);
    },
    flashm: function* (sc, a, t) {
      const c = center(sc, a); fx(sc, { life: 12, z: 9, draw: (s, tt) => { glow(s, c.x, c.y, 10 + 60 * E.out3(tt), WHITE, 0.9 * (1 - tt)); for (let q = 0; q < 8; q++) { const an = q / 8 * Math.PI * 2 + tt; lineAdd(s, c.x, c.y, c.x + Math.cos(an) * 70 * tt, c.y + Math.sin(an) * 70 * tt, WHITE, 0.5 * (1 - tt)); } } });
      yield* W(6); sc.flash = 0.9; sc.flashColor = WHITE; pulseTint(sc, other(a), WHITE, 16, 0.6); yield* W(20);
    },
  });
  // ---------- premium routines: elemental families ----------
  Object.assign(R, {
    // fire
    flamethrower: function* (sc, a, t) {
      const g = geo(sc, a, t), F = PX.fire;
      fx(sc, { life: 32, z: 4, draw: (s, tt) => glow(s, g.M.x, g.M.y, 10, F[3], 0.7 * Math.sin(tt * Math.PI)) });
      beamP(sc, g.M, g.B, { life: 34, width: 3, wob: 1.5, wave: 2.5, grow: 14, z: 5, bands: [F[1], F[2], F[3], F[4]], halo: F[3], colorAt: (k, d, a2) => { const n = k + Math.sin(d * 0.5 + a2 * 1.3) * 0.25; return n < 0.3 ? F[1] : n < 0.6 ? F[2] : n < 0.85 ? F[3] : F[4]; } });
      for (let i = 0; i < 30; i++) for (let q = 0; q < 3; q++) { const ph = rand(0, 6), sd = rand(-1, 1); pt(sc, { x: g.M.x, y: g.M.y, delay: i, life: 16, z: 6, sizeFn: tt => 2.5 + tt * 7 * (1 - tt * 0.55), ramp: F.slice(0, 6), glow: q ? 0 : 0.3,
        update: p => { const u = E.io(p.age / 16); p.x = g.M.x + (g.B.x - g.M.x) * u + g.nx * (Math.sin(p.age * 0.7 + ph) * 3 + sd * u * 8); p.y = g.M.y + (g.B.y - g.M.y) * u + g.ny * (Math.sin(p.age * 0.7 + ph) * 3 + sd * u * 8) - Math.sin(u * Math.PI) * 6; } }); }
      yield* W(16); react(sc, t, { kb: 3, flash: 1, col: '#ff8040', life: 30 }); sc.shake = Math.max(sc.shake, 2);
      yield* W(14); const c = g.B;
      for (let i = 0; i < 18; i++) { const a0 = rand(0, Math.PI * 2), r0 = rand(8, 20); pt(sc, { x: c.x, y: c.y, delay: Math.floor(rand(0, 10)), life: 16, z: 7, sizeFn: tt => 3.5 * (1 - tt) + 0.5, ramp: F.slice(1, 6), update: p => { const an = a0 + p.age * 0.35, r = r0 * (1 - p.age / 30); p.x = c.x + Math.cos(an) * r; p.y = c.y + 10 - p.age * 1.2 + Math.sin(an) * r * 0.35; } }); }
      smoke(sc, c.x, c.y - 6, 4, '#4a4048', 18); yield* W(22);
    },
    fireblast: function* (sc, a, t) {
      const g = geo(sc, a, t), F = PX.fire, B = g.B;
      shot(sc, g.M, B, { life: 16, ease: E.io, z: 7, trail: (x, y) => { for (let q = 0; q < 3; q++) pt(sc, { x: x + rand(-2, 2), y: y + rand(-2, 2), vx: -g.ux * 0.8 + rand(-0.4, 0.4), vy: -g.uy * 0.8 - rand(0.2, 0.6), drag: 0.92, life: 12, z: 6, sizeFn: tt => 4 * (1 - tt) + 0.5, ramp: F.slice(1) }); },
        draw: (s, x, y, it) => { const fl = Math.sin(it.age * 2) * 0.6; glow(s, x, y, 14, F[3], 0.8); for (let b = 4; b >= 0; b--) discPx(s, x, y, (6.5 + fl) * (0.3 + b * 0.18), F[b]); } });
      yield* W(16); sc.flash = 0.5; sc.flashColor = C('#f8a040'); strike(sc, t, { power: 1.8, pal: F, kb: 6, shake: 6, life: 12 });
      const arms = [[0, -1], [0, 1], [-1, 0.15], [1, 0.15], [-0.8, 1], [0.8, 1]];
      fx(sc, { life: 30, z: 7, draw: (s, tt, it) => { const L = 30 * E.out3(Math.min(1, it.age / 10)), k = tt > 0.6 ? (1 - tt) / 0.4 : 1; for (const [dx, dy] of arms) { const l = Math.hypot(dx, dy); for (let q = 0; q <= L; q += 1.5) { const x = B.x + dx / l * q, y = B.y + dy / l * q, r = (4.5 - q / L * 2.5) * k + Math.sin(q * 0.5 + it.age) * 0.6; if (r < 0.5) continue; glow(s, x, y, r + 3, F[3], 0.25); discPx(s, x, y, r, F[3]); discPx(s, x, y, r * 0.6, F[2]); discPx(s, x, y, r * 0.3, F[0]); } } } });
      yield* hitstop(sc, 3); smoke(sc, B.x, B.y - 10, 6, '#4a4048', 24); yield* W(28);
    },
    firespin: function* (sc, a, t) {
      const c = center(sc, t), F = PX.fire;
      for (let i = 0; i < 40; i++) { const a0 = rand(0, Math.PI * 2), r0 = rand(16, 26), y0 = rand(14, 26); pt(sc, { x: c.x, y: c.y, delay: Math.floor(rand(0, 24)), life: 16, z: 7, sizeFn: tt => 3.6 * (1 - tt) + 0.6, ramp: F.slice(0, 6), update: p => { const an = a0 + p.age * 0.4, r = r0 * (1 - p.age / 34); p.x = c.x + Math.cos(an) * r; p.y = c.y + y0 - p.age * 2.2 + Math.sin(an) * r * 0.3; } }); }
      fx(sc, { life: 38, z: -1, draw: (s, tt) => glow(s, c.x, c.y + 6, 30, F[3], 0.45 * Math.sin(tt * Math.PI)) });
      pulseTint(sc, t, '#ff7030', 38, 0.5, 3); sc.shake = Math.max(sc.shake, 2); yield* W(40);
    },
    // water
    bubble: function* (sc, a, t) {
      const g = geo(sc, a, t), Wt = PAL.water;
      for (let j = 0; j < 9; j++) { const r = rand(2.2, 4), ph = rand(0, 6), tx = g.B.x + rand(-14, 14), ty = g.B.y + rand(-12, 10);
        shot(sc, g.M, { x: tx, y: ty }, { life: 22, delay: j * 3, side: rand(-10, 10), z: 7, draw: (s, x, y, it) => { const yy = y + Math.sin(it.age * 0.35 + ph) * 2, rr = r * (0.6 + 0.4 * Math.min(1, it.age / 6)); for (let jj = Math.floor(yy - rr); jj <= yy + rr; jj++) for (let ii = Math.floor(x - rr); ii <= x + rr; ii++) { const d = Math.hypot(ii + 0.5 - x, jj + 0.5 - yy); if (d <= rr) blendPx(s, ii, jj, Wt[1], d > rr - 1 ? 0.8 : 0.25); } px(s, x - rr * 0.45, yy - rr * 0.45, WHITE); px(s, x - rr * 0.45 + 1, yy - rr * 0.45, WHITE); px(s, x + rr * 0.4, yy + rr * 0.5, Wt[0]); },
          end: (x, y) => { fx(sc, { life: 6, z: 8, draw: (s, tt) => { const rr = r + 1 + 4 * tt; for (let q = 0; q < 8; q++) { const an = q / 8 * Math.PI * 2; px(s, x + Math.cos(an) * rr, y + Math.sin(an) * rr, tt < 0.5 ? WHITE : Wt[1]); } } }); react(sc, t, { kb: 1.5, flash: 1, col: '#a0d8ff', life: 6 }); } }); }
      yield* W(22 + 24 + 8);
    },
    hydropump: function* (sc, a, t) {
      const g = geo(sc, a, t), Wt = PAL.water;
      gather(sc, g.M.x, g.M.y, 8, [Wt[2], Wt[1], WHITE], { life: 7 }); yield* W(6);
      beamP(sc, g.M, g.B, { life: 30, width: 6, wave: 2, bands: [Wt[0], Wt[1], Wt[2], Wt[3]], halo: Wt[2], streak: Wt[0], speed: 7,
        onDraw: (s, env, ex, ey, it) => { if (it.age > 3 && it.age % 2 === 0) burstP(sc, ex, ey, 3, { ang: -Math.PI / 2, spread: 1.4, v0: 1.5, v1: 3.2, p: { ay: 0.24, streak: 1.2, ramp: [Wt[0], Wt[1], Wt[2]] } }); } });
      yield* W(4); react(sc, t, { kb: 5, flash: 2, col: '#a0d8ff', life: 26 }); sc.shake = Math.max(sc.shake, 4);
      for (let f = 0; f < 22; f++) { if (f % 5 === 0) ringFx(sc, g.B.x, g.B.y + 6, { r0: 4, r1: 22, sq: 0.35, ramp: [Wt[0], Wt[1], Wt[2]], life: 10 }); sc.shake = Math.max(sc.shake, 2); yield; }
      yield* W(10);
    },
    waterfall: function* (sc, a, t) {
      const c = center(sc, t), Wt = PAL.water;
      beamP(sc, { x: c.x, y: -8 }, { x: c.x, y: c.y + 4 }, { life: 26, width: 9, wave: 1.5, bands: [Wt[0], Wt[1], Wt[2], Wt[3]], halo: Wt[2], streak: Wt[0], speed: -10, grow: 4 });
      yield* W(4); strike(sc, t, { power: 1.4, pal: Wt, kb: 0, shake: 5, life: 22 }); quake(sc, 16, 2);
      for (let f = 0; f < 20; f++) { burstP(sc, c.x, c.y + 6, 3, { ang: -Math.PI / 2, spread: 1.5, v0: 1.5, v1: 3.5, p: { ay: 0.25, streak: 1.2, ramp: [Wt[0], Wt[1], Wt[2]] } }); if (f % 5 === 0) ringFx(sc, c.x, c.y + 20, { r0: 6, r1: 30, sq: 0.3, ramp: [Wt[0], Wt[1]], life: 10 }); yield; }
      yield* W(10);
    },
    surf: function* (sc, a, t) {
      const g = geo(sc, a, t), Wt = PAL.water, dir = g.ux > 0 ? 1 : -1, foam = WHITE, deep = Wt[3], mid = Wt[2], lite = Wt[1];
      fx(sc, { life: 52, z: 6, draw: (s, tt, it) => {
        const a2 = it.age, front = dir > 0 ? -60 + 440 * E.io(a2 / 52) : 380 - 440 * E.io(a2 / 52), hgt = 80 * Math.sin(Math.min(1, a2 / 52) * Math.PI) + 10;
        for (let x = 0; x < 320; x++) { const dist = dir > 0 ? front - x : x - front; if (dist < -6 || dist > 220) continue; const prof = dist < 0 ? 0 : Math.min(1, dist / 30) * (dist > 160 ? Math.max(0, 1 - (dist - 160) / 60) : 1); const top = BH - hgt * prof - Math.sin(x * 0.07 + a2 * 0.3) * 3; if (top >= BH) continue;
          for (let y = Math.max(0, Math.floor(top)); y < BH; y++) { const dd = y - top, w = Math.sin(x * 0.09 + a2 * 0.35 + y * 0.12); const cc = dd < 2 ? foam : dd < 5 ? lite : (w > 0.75 ? lite : y > top + 40 ? deep : mid); blendPx(s, x, y, cc, dd < 2 ? 0.95 : 0.7); }
          if (dist >= 0 && dist < 8 && (x + a2) % 3 === 0) pt(sc, { x, y: top, vx: dir * rand(0.5, 2), vy: -rand(1, 2.5), ay: 0.18, life: 10, z: 7, ramp: [WHITE, lite] }); } } });
      yield* W(22); strike(sc, t, { power: 1.2, pal: Wt, kb: 5, shake: 4, life: 14 }); yield* W(30);
    },
    // electric
    thundershock: function* (sc, a, t) {
      const g = geo(sc, a, t), El = PAL.elec;
      for (let i = 0; i < 4; i++) { sc.tint[a] = [El[1], i % 2 ? 0.5 : 0.1]; yield; } sc.tint[a] = null;
      sc.flash = 0.25; sc.flashColor = El[1]; zap(sc, g.M.x, g.M.y, g.B.x, g.B.y, { life: 8, disp: 14, depth: 4, white: true, hal: 6 }); zap(sc, g.M.x, g.M.y, g.B.x + rand(-8, 8), g.B.y + rand(-8, 8), { life: 6, delay: 2, disp: 10, depth: 3, col: El[3], hal: 3 });
      yield* W(3); strike(sc, t, { power: 0.9, pal: El, kb: 3, life: 9 }); burstP(sc, g.B.x, g.B.y, 8, { v0: 1, v1: 2.6, p: { streak: 1.5, ramp: [WHITE, El[1], El[2]] } }); yield* hitstop(sc, 2);
      for (let i = 0; i < 10; i++) { sc.tint[t] = [i % 4 < 2 ? WHITE : El[1], 0.5 * (1 - i / 10)]; yield; } sc.tint[t] = null; yield* W(2);
    },
    thunder: function* (sc, a, t) {
      const c = center(sc, t), El = PAL.elec;
      dim(sc, 50, '#060614', 0.55);
      for (let i = 0; i < 3; i++) zap(sc, rand(20, 300), -4, rand(20, 300), rand(10, 30), { life: 2, delay: i * 4, disp: 8, depth: 3, col: El[3], hal: 3 });
      yield* W(12); sc.flash = 0.9; sc.flashColor = WHITE;
      beamP(sc, { x: c.x, y: -8 }, { x: c.x, y: c.y + 14 }, { life: 14, width: 5, wob: 2, grow: 1, bands: [WHITE, El[1], El[2]], halo: El[2], colorAt: (k, d, a2) => k < 0.35 || a2 % 2 ? WHITE : k < 0.7 ? El[1] : El[2] });
      for (let q = 0; q < 4; q++) zap(sc, c.x, rand(-4, 40), c.x + rand(-30, 30), rand(30, 70), { life: 4, delay: q * 2, disp: 8, depth: 3, hal: 4 });
      strike(sc, t, { power: 2, pal: El, kb: 0, shake: 7, life: 22 }); ringFx(sc, c.x, c.y + 24, { r0: 6, r1: 50, sq: 0.3, ramp: [WHITE, El[1], El[2]], life: 14, th: 3 }); quake(sc, 18, 3);
      yield* hitstop(sc, 3);
      for (let i = 0; i < 16; i++) { if (i % 2 === 0) zap(sc, c.x + rand(-18, 18), c.y + rand(-16, 16), c.x + rand(-6, 6), c.y + rand(-6, 6), { life: 2, disp: 4, depth: 2, hal: 3 }); sc.tint[t] = [i % 4 < 2 ? WHITE : El[1], 0.6 * (1 - i / 16)]; yield; }
      sc.tint[t] = null; smoke(sc, c.x, c.y + 10, 4, '#3a3a44', 16); yield* W(10);
    },
    thunderwave: function* (sc, a, t) {
      const g = geo(sc, a, t), El = PAL.elec;
      for (let j = 0; j < 4; j++) shot(sc, g.M, g.B, { life: 12, delay: j * 4, z: 7, draw: (s, x, y, it) => { const r = 6 + Math.sin(it.age) * 1.5; ringPx(s, x, y, r, r, El[2], 1, 0.9); for (let q = 0; q < 6; q++) { const an = q / 6 * Math.PI * 2 + it.age * 0.5; px(s, x + Math.cos(an) * r, y + Math.sin(an) * r, WHITE); } glow(s, x, y, r + 3, El[2], 0.3); } });
      yield* W(12 + 12);
      for (let i = 0; i < 12; i++) { if (i % 2 === 0) zap(sc, g.B.x + rand(-18, 18), g.B.y + rand(-16, 16), g.B.x + rand(-18, 18), g.B.y + rand(-16, 16), { life: 2, disp: 5, depth: 2, hal: 3 }); sc.tint[t] = [El[1], i % 2 ? 0.55 : 0.15]; sc.offs[t].x = i % 2 ? 1 : -1; yield; }
      sc.tint[t] = null; sc.offs[t].x = 0; yield* W(4);
    },
    // grass
    razorleaf: function* (sc, a, t) {
      const g = geo(sc, a, t), Gr = PAL.grass;
      for (let j = 0; j < 10; j++) { const tx = g.B.x + rand(-14, 14), ty = g.B.y + rand(-12, 12);
        shot(sc, g.M, { x: tx, y: ty }, { life: 18, delay: j * 2, side: rand(-26, 26), ease: E.io, z: 7, trail: (x, y, it) => { if (it.age % 2) pt(sc, { x, y, life: 6, z: 6, ramp: [Gr[1], Gr[2]], glow: 0.15 }); },
          draw: (s, x, y, it) => drawShape(s, 'leaf', x, y, 2.6, Gr[2], it.age * 0.6, 0), end: (x, y) => { slashP(sc, x, y, { ang: rand(0, Math.PI), len: 12, w: 1, col2: Gr[1], life: 5 }); react(sc, t, { kb: 1.5, flash: 1, col: '#b8f090', life: 5 }); } }); }
      yield* W(18 + 18); const c = g.B; slashP(sc, c.x, c.y, { ang: 0.7, len: 36, w: 2.4, col2: Gr[1], life: 9 }); slashP(sc, c.x, c.y, { ang: Math.PI - 0.7, len: 36, w: 2.4, col2: Gr[1], life: 9, delay: 2 });
      yield* W(3); strike(sc, t, { power: 1.1, pal: Gr, kb: 4, life: 9 }); yield* hitstop(sc, 2); yield* W(9);
    },
    solarbeam: function* (sc, a, t) {
      const g = geo(sc, a, t), Sb = ['#ffffff', '#fffbd0', '#f8f080', '#b8e060', '#68b838'].map(C);
      gather(sc, g.M.x, g.M.y, 16, [Sb[3], Sb[2], WHITE], { life: 10, spreadT: 4 }); fx(sc, { life: 10, z: 6, draw: (s, tt) => { glow(s, g.M.x, g.M.y, 6 + 10 * tt, Sb[2], 0.8); discPx(s, g.M.x, g.M.y, 1 + 4 * tt, WHITE); } });
      yield* W(10); sc.flash = 0.4; sc.flashColor = C('#fffbd0');
      beamP(sc, g.M, { x: g.B.x + g.ux * 10, y: g.B.y + g.uy * 10 }, { life: 30, width: 8, bands: Sb.slice(0, 4), halo: Sb[3], streak: WHITE,
        onDraw: (s, env, ex, ey, it) => { if (it.age % 2 === 0) pt(sc, { x: ex + rand(-6, 6), y: ey + rand(-6, 6), vx: rand(-2, 2), vy: rand(-2, 2), life: 10, z: 8, shape: 'star', size: 2, ramp: [WHITE, Sb[2]], glow: 0.3 }); } });
      yield* W(3); react(sc, t, { kb: 5, flash: 2, col: '#fff8a0', life: 26 }); for (let f = 0; f < 24; f++) { sc.shake = Math.max(sc.shake, 3); yield; }
      strike(sc, t, { power: 1.6, pal: PAL.gold, kb: 0, shake: 5, life: 8 }); yield* W(8);
    },
    drain: function* (sc, a, t, col) {
      const g = geo(sc, a, t), cols = (col || ['#d8f898', '#78d048']).map(C), A = g.A, B = g.B;
      react(sc, t, { kb: 0, flash: 1, col: cols[1], life: 10 });
      for (let i = 0; i < 16; i++) { const off = rand(-18, 18), ph = rand(0, 6);
        fx(sc, { life: 24, delay: i * 2, z: 8, draw: (s, tt, it) => { const u = E.io(tt), x = B.x + (A.x - B.x) * u + g.nx * Math.sin(u * Math.PI) * off, y = B.y + (A.y - B.y) * u + g.ny * Math.sin(u * Math.PI) * off - Math.sin(u * Math.PI) * 16 + Math.sin(it.age * 0.5 + ph); glow(s, x, y, 6, cols[1], 0.6); discPx(s, x, y, 2, cols[0]); px(s, x, y, WHITE); if (it.age % 3 === 0) pt(sc, { x, y, life: 6, z: 7, ramp: [cols[0], cols[1]] }); } }); }
      yield* W(40); aura(sc, a, cols[1], 14, { n: 8 }); pulseTint(sc, a, cols[0], 14, 0.5); sparkleP(sc, A.x, A.y, 5, [WHITE, cols[0]], { spreadT: 8 }); yield* W(14);
    },
    leechseed: function* (sc, a, t) {
      const g = geo(sc, a, t), Gr = PAL.grass, sd = C('#8a5a2a'), sl = C('#d8a060');
      for (let j = 0; j < 3; j++) { const tx = g.B.x + (j - 1) * 12, ty = g.B.y + 10 + rand(-3, 3);
        shot(sc, g.M, { x: tx, y: ty }, { life: 18, delay: j * 3, arc: 24, z: 7, draw: (s, x, y) => { discPx(s, x, y, 2.4, C('#3a2410')); discPx(s, x, y, 1.8, sd); px(s, x - 1, y - 1, sl); },
          end: (x, y) => { fx(sc, { life: 22, z: 7, draw: (s, tt) => { const h = 12 * E.out3(Math.min(1, tt * 2)); for (let q = 0; q <= h; q++) px(s, x + Math.sin(q * 0.5) * 1.5, y - q, Gr[3]); if (h > 6) { drawShape(s, 'leaf', x - 3, y - h * 0.7, 1.4, Gr[2], -0.6, 0); drawShape(s, 'leaf', x + 3, y - h, 1.4, Gr[1], 0.6, 0); } } }); burstP(sc, x, y, 4, { ang: -Math.PI / 2, spread: 1, v0: 0.6, v1: 1.4, p: { ay: 0.1, ramp: [Gr[1], Gr[2]] } }); } }); }
      yield* W(18 + 6 + 4); react(sc, t, { kb: 0, flash: 1, col: '#a8e060', life: 10 }); yield* W(18);
    },
    seeddrain: function* (sc, a) { yield* R.drain(sc, other(a), a, ['#f0f8a0', '#a8d848']); },
    powder: function* (sc, a, t, col) {
      const c = center(sc, t), cc = C(col || '#f8e060'), lc = shade(cc, 0.4);
      for (let i = 0; i < 34; i++) { const ph = rand(0, 6), x0 = c.x + rand(-22, 22); pt(sc, { x: x0, y: c.y - 40 + rand(-8, 8), vy: rand(0.7, 1.2), delay: Math.floor(rand(0, 20)), life: 30, z: 8, ramp: [lc, cc, shade(cc, -0.2)], glow: i % 3 ? 0 : 0.4, update: p => { p.x = x0 + Math.sin(p.age * 0.2 + ph) * 4; } }); }
      for (let i = 0; i < 4; i++) cloud(sc, c.x + rand(-16, 16), c.y + rand(-10, 10), { col: cc, r: rand(4, 6), life: 26, delay: 16 + i * 3, alpha: 0.35 });
      yield* W(26); pulseTint(sc, t, cc, 18, 0.45); sparkleP(sc, c.x, c.y, 4, [WHITE, lc], { spreadT: 10 }); yield* W(20);
    },
    petaldance: function* (sc, a, t) {
      const c = center(sc, t), pk = ['#fff0f8', '#ffc0dc', '#f888b8', '#d05890'].map(C);
      for (let i = 0; i < 30; i++) { const a0 = rand(0, Math.PI * 2), r0 = rand(14, 28), h0 = rand(-14, 24); pt(sc, { x: c.x, y: c.y, delay: Math.floor(rand(0, 16)), life: 26, z: 8, shape: 'leaf', size: 1.8, spin: 0.3, ramp: pk.slice(0, 3), update: p => { const an = a0 + p.age * 0.3, r = r0 * (1 - p.age / 60); p.x = c.x + Math.cos(an) * r; p.y = c.y + h0 - p.age * 0.6 + Math.sin(an) * r * 0.35; p.size = 1.3 + (Math.sin(an) + 1) * 0.5; } }); }
      fx(sc, { life: 42, z: -1, draw: (s, tt) => glow(s, c.x, c.y, 30, pk[2], 0.3 * Math.sin(tt * Math.PI)) });
      yield* W(38); burstP(sc, c.x, c.y, 10, { v0: 1.5, v1: 3, p: { shape: 'leaf', size: 1.8, spin: 0.4, ramp: pk.slice(0, 3), drag: 0.9, life: 14 } }); strike(sc, t, { power: 1.2, pal: [WHITE, pk[1], pk[2], pk[3], pk[3]], kb: 4, life: 9 }); yield* hitstop(sc, 2); yield* W(10);
    },
    // ice
    icebeam: function* (sc, a, t) {
      const g = geo(sc, a, t), I = PAL.ice;
      beamP(sc, g.M, g.B, { life: 28, width: 4.5, bands: [I[0], I[1], I[2], I[3]], halo: I[3], helix: I[0], streak: WHITE, speed: 8,
        onDraw: (s, env, ex, ey, it) => { if (it.age % 3 === 0) pt(sc, { x: g.M.x + (ex - g.M.x) * Math.random(), y: g.M.y + (ey - g.M.y) * Math.random(), vx: rand(-0.5, 0.5), vy: rand(0.2, 0.8), life: 12, z: 8, shape: 'snow', size: 1, ramp: [WHITE, I[1]] }); } });
      yield* W(4); react(sc, t, { kb: 3, flash: 2, col: '#a0e8ff', life: 22 }); yield* W(22);
      const c = g.B; for (let i = 0; i < 7; i++) { const an = rand(0, Math.PI * 2), r = rand(6, 16); fx(sc, { life: 18, delay: i, z: 8, draw: (s, tt) => { const x = c.x + Math.cos(an) * r, y = c.y + Math.sin(an) * r, h = 6 * E.out3(Math.min(1, tt * 3)), k = tt > 0.7 ? (1 - tt) / 0.3 : 1; if (k <= 0) return; for (let q = -h; q <= h; q++) { const w = (1 - Math.abs(q) / (h + 1)) * 2; for (let ww = -w; ww <= w; ww += 0.5) px(s, x + ww, y + q, ww < 0 ? I[0] : I[2]); } glow(s, x, y, 4, WHITE, 0.4 * k); } }); }
      strike(sc, t, { power: 1, pal: I, kb: 0, life: 8 }); yield* W(12);
    },
    blizzard: function* (sc, a, t) {
      const c = center(sc, t), I = PAL.ice, dir = t === 'e' ? 1 : -1;
      dim(sc, 74, '#e8f4ff', 0.35);
      for (let i = 0; i < 130; i++) pt(sc, { x: dir > 0 ? rand(-80, 300) : rand(20, 400), y: rand(-40, 0), vx: dir * rand(3.5, 5.5), vy: rand(2.4, 3.4), delay: Math.floor(rand(0, 46)), life: 40, z: 8, streak: i % 3 ? 1.2 : 0, shape: 'snow', size: rand(1, 2), ramp: [WHITE, I[1]] });
      yield* W(24); react(sc, t, { kb: 3, flash: 1, col: '#c0f0ff', life: 30 });
      for (let i = 0; i < 6; i++) { const an = rand(0, Math.PI * 2), r = rand(4, 16); fx(sc, { life: 34, delay: 10 + i * 2, z: 9, draw: (s, tt) => { const x = c.x + Math.cos(an) * r, y = c.y + Math.sin(an) * r, h = 7 * E.out3(Math.min(1, tt * 3)), k = tt > 0.8 ? (1 - tt) / 0.2 : 1; for (let q = -h; q <= h; q++) { const w = (1 - Math.abs(q) / (h + 1)) * 2.4 * k; for (let ww = -w; ww <= w; ww += 0.5) px(s, x + ww, y + q, ww < 0 ? I[0] : I[2]); } } }); }
      for (let f = 0; f < 36; f++) { sc.shake = Math.max(sc.shake, 2); yield; }
      strike(sc, t, { power: 1.3, pal: I, kb: 4, shake: 4, life: 10 }); yield* W(12);
    },
    aurorabeam: function* (sc, a, t) {
      const g = geo(sc, a, t), rb = ['#ff9090', '#f8d870', '#90f090', '#80d0ff', '#c090ff'].map(C);
      beamP(sc, g.M, g.B, { life: 28, width: 5, wave: 2.5, bands: [WHITE, rb[3]], halo: rb[4], colorAt: (k, d, a2) => k < 0.25 ? WHITE : rb[((((d * 0.12 - a2 * 0.5 + k * 2) % 5) + 5) % 5) | 0] });
      yield* W(4); react(sc, t, { kb: 3, flash: 1, col: '#e0d0ff', life: 24 }); sparkleP(sc, g.B.x, g.B.y, 6, [WHITE, rb[1], rb[3]], { spreadT: 20 }); yield* W(24);
      strike(sc, t, { power: 1, pal: [WHITE, rb[1], rb[3], rb[4], rb[4]], kb: 0, life: 8 }); yield* W(8);
    },
    mist: function* (sc, a, t, col) {
      const k = t || a, c = center(sc, k), cc = col || '#e8f0ff';
      for (let i = 0; i < 14; i++) cloud(sc, c.x + rand(-28, 28), c.y + rand(-14, 20), { col: cc, r: rand(5, 9), vx: rand(0.1, 0.4), vy: -rand(0, 0.2), life: 40, delay: Math.floor(rand(0, 12)), alpha: 0.45, grow: 0.5 });
      sparkleP(sc, c.x, c.y, 5, [WHITE, C(cc)], { spreadT: 30 }); yield* W(50);
    },
    haze: function* (sc, a) {
      for (const k of ['p', 'e']) { const c = center(sc, k); for (let i = 0; i < 10; i++) cloud(sc, c.x + rand(-28, 28), c.y + rand(-14, 20), { col: '#8a8a9a', r: rand(5, 9), vx: rand(-0.3, 0.3), vy: -rand(0, 0.3), life: 40, delay: Math.floor(rand(0, 12)), alpha: 0.5, grow: 0.5 }); }
      yield* W(36); for (const k of ['p', 'e']) { const c = center(sc, k); sparkleP(sc, c.x, c.y, 4, [WHITE, C('#d0d0e0')], { spreadT: 6 }); } yield* W(14);
    },
    // psychic
    confusion: function* (sc, a, t) {
      const c = center(sc, t), Ps = PAL.psy;
      for (let i = 0; i < 3; i++) ringFx(sc, c.x, c.y, { r0: 4, r1: 30, ramp: [Ps[0], Ps[1], Ps[2], Ps[3]], life: 12, delay: i * 5, add: 0.85 });
      warp(sc, 30, 3, Ps[3], 0.1);
      for (let i = 0; i < 30; i++) { sc.offs[t].x = Math.sin(i * 0.7) * 3; sc.tint[t] = [Ps[2], 0.3 + 0.2 * Math.sin(i * 0.5)]; if (i % 4 === 0) { ghost(sc, t, 3, 0.35, '#ff40c0', -3, 0); ghost(sc, t, 3, 0.3, '#40e0ff', 3, 0); } yield; }
      sc.offs[t].x = 0; sc.tint[t] = null; strike(sc, t, { power: 0.9, pal: Ps, kb: 0, life: 8 }); yield* W(8);
    },
    psybeam: function* (sc, a, t) {
      const g = geo(sc, a, t), Ps = PAL.psy, cyc = [Ps[1], Ps[2], C('#a8f0ff'), Ps[1], C('#fff0a0')];
      beamP(sc, g.M, g.B, { life: 34, width: 4.5, wob: 2.2, bands: [WHITE, Ps[1], Ps[2]], halo: Ps[2], colorAt: (k, d, a2) => k < 0.3 ? WHITE : cyc[((((d * 0.15 - a2 * 0.7) % 5) + 5) % 5) | 0],
        onDraw: (s, env, ex, ey, it) => { if (it.age % 4 === 0) shot(sc, g.M, g.B, { life: 10, z: 8, draw: (s2, x, y, it2) => ringPx(s2, x, y, 3 + it2.age * 0.6, 3 + it2.age * 0.6, Ps[1], 1, 0.8) }); } });
      yield* W(6); react(sc, t, { kb: 3, flash: 1, col: '#ffa0e0', life: 28 }); yield* W(28);
      warp(sc, 16, 3, Ps[3], 0.1); strike(sc, t, { power: 1, pal: Ps, kb: 0, life: 8 }); yield* W(16);
    },
    hypnosis: function* (sc, a, t) {
      const g = geo(sc, a, t), Ps = PAL.psy;
      for (let j = 0; j < 5; j++) shot(sc, g.M, g.B, { life: 22, delay: j * 4, z: 7, draw: (s, x, y, it) => { const yy = y + Math.sin(it.age * 0.6) * 5, r = 4 + it.age * 0.25; ringPx(s, x, yy, r, r * 0.8, j % 2 ? Ps[1] : C('#c8a0ff'), 1, 0.9); ringPx(s, x, yy, r * 0.5, r * 0.4, WHITE, 1, 0.6); } });
      yield* W(22 + 16);
      const c = g.B; fx(sc, { life: 14, z: 9, draw: (s, tt, it) => { for (let q = 0; q < 40; q++) { const an = q * 0.45 + it.age * 0.5, r = q * 0.5; addPx(s, c.x + Math.cos(an) * r, c.y + Math.sin(an) * r * 0.8, Ps[1], 0.8 * (1 - tt)); } } });
      pulseTint(sc, t, '#d8b0ff', 14, 0.45); yield* W(14);
    },
    // ghost / dark
    nightshade: function* (sc, a, t) {
      const c = center(sc, t), Gh = PAL.ghost;
      dim(sc, 52, '#140824', 0.65);
      const eye = center(sc, a); fx(sc, { life: 20, z: 9, draw: (s, tt) => { const k = Math.sin(tt * Math.PI); for (const dx of [-5, 5]) { glow(s, eye.x + dx, eye.y - 8, 7 * k + 1, C('#f04060'), 0.9); discPx(s, eye.x + dx, eye.y - 8, 1.4 * k, WHITE); } } });
      yield* W(16);
      for (let i = 0; i < 16; i++) { const x0 = c.x + rand(-26, 26), ph = rand(0, 6); pt(sc, { x: x0, y: c.y + 26, vy: -rand(1, 1.8), delay: Math.floor(rand(0, 16)), life: 22, z: 8, sizeFn: tt => 3.5 * Math.sin(tt * Math.PI) + 0.5, ramp: [Gh[1], Gh[2], Gh[3]], glow: 0.2, update: p => { p.x = x0 + Math.sin(p.age * 0.3 + ph) * 4; } }); }
      for (let i = 0; i < 24; i++) { sc.tint[t] = [Gh[3], 0.5 + 0.2 * Math.sin(i * 0.6)]; if (i % 3 === 0) ghost(sc, t, 4, 0.35, '#8040c0', rand(-3, 3), rand(-2, 2)); yield; }
      sc.tint[t] = null; strike(sc, t, { power: 1.1, pal: Gh, kb: 3, life: 9 }); yield* hitstop(sc, 2); yield* W(10);
    },
    confuseray: function* (sc, a, t) {
      const g = geo(sc, a, t), cols = ['#fff8a0', '#ffb0e0', '#a0f0ff'].map(C);
      shot(sc, g.M, g.B, { life: 26, side: 18, ease: E.io, z: 8, trail: (x, y, it) => { for (let q = 0; q < 2; q++) pt(sc, { x, y, vx: rand(-0.6, 0.6), vy: rand(-0.6, 0.6), life: 10, z: 7, ramp: [WHITE, cols[(it.age + q) % 3]], glow: 0.25 }); },
        draw: (s, x, y, it) => { const r = 4 + Math.sin(it.age * 0.8) * 1.2; glow(s, x, y, r + 8, cols[it.age % 3], 0.7); discPx(s, x, y, r, cols[0]); discPx(s, x, y, r * 0.5, WHITE); for (let q = 0; q < 4; q++) { const an = q / 4 * Math.PI * 2 + it.age * 0.4; lineAdd(s, x, y, x + Math.cos(an) * (r + 6), y + Math.sin(an) * (r + 6), cols[q % 3], 0.6); } } });
      yield* W(26); const c = g.B; for (let i = 0; i < 3; i++) { const a0 = i / 3 * Math.PI * 2; pt(sc, { x: c.x, y: c.y, life: 16, z: 9, shape: 'star', size: 2, ramp: [cols[i]], glow: 0.4, update: q => { const an = a0 + q.age * 0.35; q.x = c.x + Math.cos(an) * 14; q.y = c.y - 20 + Math.sin(an) * 4; } }); }
      pulseTint(sc, t, '#fff0a0', 14, 0.5, 2); yield* W(16);
    },
    // poison
    poison: function* (sc, a, t) {
      const g = geo(sc, a, t), Pz = PAL.pois;
      for (let j = 0; j < 4; j++) shot(sc, g.M, { x: g.B.x + rand(-10, 10), y: g.B.y + rand(-8, 8) }, { life: 16, delay: j * 3, arc: 16, z: 7, trail: (x, y, it) => { if (it.age % 2) pt(sc, { x, y, vy: 0.4, ay: 0.08, life: 8, z: 6, ramp: [Pz[1], Pz[2], Pz[3]] }); },
        draw: (s, x, y) => { glow(s, x, y, 6, Pz[2], 0.4); discPx(s, x, y, 3.2, Pz[4]); discPx(s, x, y, 2.6, Pz[2]); discPx(s, x - 0.8, y - 0.8, 1.2, Pz[1]); px(s, x - 1, y - 1, WHITE); }, end: (x, y) => { burstP(sc, x, y, 4, { v0: 0.8, v1: 1.8, p: { ay: 0.15, ramp: [Pz[1], Pz[2]] } }); react(sc, t, { kb: 1.5, flash: 1, col: '#c070e0', life: 6 }); } });
      yield* W(16 + 9); yield* poisonFx(sc, t); yield* W(2);
    },
    acid: function* (sc, a, t) {
      const g = geo(sc, a, t), Ac = ['#f8ffd0', '#d8f070', '#a8d030', '#688818'].map(C);
      for (let i = 0; i < 20; i++) shot(sc, g.M, { x: g.B.x + rand(-14, 14), y: g.B.y + rand(-10, 12) }, { life: 14, delay: Math.floor(i * 0.9), arc: rand(8, 20), z: 7, draw: (s, x, y) => { discPx(s, x, y, 1.8, Ac[3]); discPx(s, x, y, 1.2, Ac[1]); px(s, x - 0.5, y - 0.5, WHITE); } });
      yield* W(14 + 8); react(sc, t, { kb: 2, flash: 1, col: '#d8f070', life: 20 }); const c = g.B;
      for (let i = 0; i < 10; i++) pt(sc, { x: c.x + rand(-14, 14), y: c.y + rand(-10, 14), vy: -rand(0.3, 0.8), delay: Math.floor(rand(0, 14)), life: 12, z: 8, shape: 'bubble', size: rand(1, 2), ramp: [Ac[0], Ac[1]] });
      smoke(sc, c.x, c.y - 4, 5, '#a0a890', 22); yield* W(24);
    },
    sludge: function* (sc, a, t) {
      const g = geo(sc, a, t), Pz = PAL.pois;
      shot(sc, g.M, g.B, { life: 18, arc: 20, z: 7, draw: (s, x, y, it) => { const wob = Math.sin(it.age * 0.8); for (let j = -6; j <= 6; j++) for (let i = -7; i <= 7; i++) { const d = (i * i) / (36 + wob * 6) + (j * j) / (25 - wob * 4); if (d > 1.1) continue; px(s, x + i, y + j, d > 0.8 ? Pz[4] : i + j < -4 ? Pz[1] : Pz[3]); } px(s, x - 3, y - 3, WHITE); } });
      yield* W(18); strike(sc, t, { power: 1.2, pal: Pz, kb: 4, shake: 3, life: 10 }); const c = g.B;
      fx(sc, { life: 26, z: 8, draw: (s, tt) => { const k = tt > 0.7 ? (1 - tt) / 0.3 : 1; for (let q = 0; q < 7; q++) { const x = c.x - 18 + q * 6, len = 4 + (q * 7 % 5) * 3 * E.out3(tt); for (let y = 0; y < len; y++) px(s, x, c.y - 8 + y + tt * 8, k > 0.5 ? Pz[2] : Pz[3]); discPx(s, x, c.y - 8 + len + tt * 8, 1.4 * k, Pz[2]); } if (tt < 0.5) { const r = 10 + 6 * tt, al = 0.75 * (1 - tt * 2); for (let j = -r; j <= r; j++) for (let i = -r - 4; i <= r + 4; i++) { const an = Math.atan2(j, i), rr = r * (0.75 + 0.25 * Math.sin(an * 5)); if (i * i + j * j < rr * rr) blendPx(s, c.x + i, c.y - 8 + j * 0.8, Pz[3], al); } } } });
      burstP(sc, c.x, c.y, 10, { v0: 1.2, v1: 2.8, p: { ay: 0.2, ramp: [Pz[1], Pz[2], Pz[3]], sizeFn: tt => 2.5 * (1 - tt) + 0.5 } }); yield* hitstop(sc, 2); yield* W(26);
    },
    gas: function* (sc, a, t, col) {
      const g = geo(sc, a, t), cc = col || '#b080d0';
      for (let i = 0; i < 16; i++) { const u0 = i / 16; cloud(sc, g.M.x, g.M.y, { col: cc, r: rand(4, 7), vx: (g.B.x - g.M.x) / 26 + rand(-0.3, 0.3), vy: (g.B.y - g.M.y) / 26 + rand(-0.4, 0.2), life: 34, delay: Math.floor(u0 * 14), alpha: 0.6, grow: 0.8 }); }
      yield* W(26); const c = g.B; for (let i = 0; i < 8; i++) cloud(sc, c.x + rand(-22, 22), c.y + rand(-14, 16), { col: cc, r: rand(5, 8), vx: rand(-0.3, 0.3), life: 28, delay: i, alpha: 0.6 });
      pulseTint(sc, t, cc, 26, 0.45); react(sc, t, { kb: 0, flash: 0, col: cc, life: 4 }); yield* W(28);
    },
    // rock / ground
    rocks: function* (sc, a, t, n) {
      const c = center(sc, t); n = n || 4;
      for (let i = 0; i < n; i++) { const x0 = c.x + rand(-20, 20), r = rand(3.5, 6), ty = c.y + rand(-4, 10), rot0 = rand(0, 6);
        fx(sc, { life: 14, delay: i * 5, z: 8, draw: (s, tt, it) => { const y = c.y - 80 + (ty - c.y + 80) * E.in2(tt); for (let j = -2; j <= 2; j++) for (let ii = -r; ii <= r; ii++) blendPx(s, x0 + ii, c.y + 24 + j, C('#000000'), 0.25 * tt); rockDraw(s, x0, y, r, rot0 + it.age * 0.2); },
          end: () => { sc.shake = Math.max(sc.shake, 3); react(sc, t, { kb: 2, flash: 1, col: '#d8c098', life: 6 }); smoke(sc, x0, ty + 4, 2, '#c8b898', 14); for (let k = 0; k < 5; k++) pt(sc, { x: x0, y: ty, vx: rand(-1.8, 1.8), vy: -rand(1, 2.5), ay: 0.22, life: 14, z: 9, ramp: [0] }).draw = (s, tt, q) => rockDraw(s, q.x, q.y, 1.4, q.age * 0.4); } }); }
      yield* W(14 + 5 * (n - 1) + 2); strike(sc, t, { power: 1.2, pal: PAL.rock, kb: 4, shake: 4, life: 10 }); yield* hitstop(sc, 2); yield* W(10);
    },
    earthquake: function* (sc, a, t) {
      const c = center(sc, t), Rk = PAL.rock;
      quake(sc, 46, 5); sc.shake = 6;
      fx(sc, { life: 44, z: 2, draw: (s, tt, it) => { for (let k = 0; k < 3; k++) { const r = ((it.age * 3 + k * 20) % 60) * 2.4; ringPx(s, c.x, c.y + 26, r, r * 0.22, C('#fff0c8'), 1, 0.5 * (1 - r / 144)); } } });
      for (let i = 0; i < 4; i++) { sc.shake = Math.max(sc.shake, 6); for (let k = 0; k < 7; k++) pt(sc, { x: rand(0, 320), y: rand(84, 128), vy: -rand(1.5, 3.5), vx: rand(-0.5, 0.5), ay: 0.25, life: 20, z: 8, ramp: [0] }).draw = (s, tt, q) => rockDraw(s, q.x, q.y, 1.8, q.age * 0.3); for (let k = 0; k < 2; k++) cloud(sc, rand(20, 300), rand(100, 128), { col: '#c8b088', r: rand(5, 8), vy: -0.3, life: 22, alpha: 0.45 }); if (i === 1) react(sc, t, { kb: 3, flash: 2, col: '#e0c890', life: 16 }); yield* W(11); }
      yield* W(2);
    },
    fissure: function* (sc, a, t) {
      const c = center(sc, t);
      dim(sc, 24, '#200c08', 0.5);
      fx(sc, { life: 60, z: 2, draw: (s, tt, it) => { const L = 60 * E.out3(Math.min(1, it.age / 16)), wd = 3 * E.out3(Math.min(1, it.age / 20)) * (tt > 0.8 ? (1 - tt) / 0.2 : 1); let x = c.x - L, y = c.y + 26; for (let q = 0; q <= 2 * L; q += 2) { const nx = c.x - L + q, ny = c.y + 26 + Math.sin(q * 0.4) * 2; for (let w = -wd; w <= wd; w += 0.5) px(s, nx, ny + w, Math.abs(w) < wd * 0.4 ? C('#f8a040') : C('#3a1408')); if (wd > 1) glow(s, nx, ny, wd + 3, C('#f86020'), 0.15); x = nx; y = ny; } } });
      yield* W(18); yield* R.earthquake(sc, a, t); strike(sc, t, { power: 1.4, pal: PAL.fire, kb: 0, shake: 5, life: 10 }); yield* W(10);
    },
    sand: function* (sc, a, t) {
      const g = geo(sc, a, t), sd = ['#fff0c8', '#e8d098', '#c8a870', '#a08050'].map(C);
      for (let i = 0; i < 36; i++) { const tx = g.B.x + rand(-16, 16), ty = g.B.y + rand(-12, 12); pt(sc, { x: g.M.x, y: g.M.y + 10, delay: Math.floor(rand(0, 16)), life: 14, z: 8, streak: i % 2 ? 1.5 : 0, ramp: sd, update: p => { const u = p.age / 14; p.vx = (tx - g.M.x) / 14; p.vy = (ty - g.M.y - 10) / 14 - Math.cos(u * Math.PI) * 1.5; } }); }
      yield* W(26); const c = g.B; for (let i = 0; i < 5; i++) cloud(sc, c.x + rand(-14, 14), c.y + rand(-8, 8), { col: '#d8c090', r: rand(4, 7), life: 20, delay: i, alpha: 0.55 }); pulseTint(sc, t, '#e8d098', 16, 0.4); yield* W(20);
    },
    safariRock: function* (sc, a, t) {
      const P = center(sc, 'p'), B = center(sc, 'e');
      shot(sc, P, B, { life: 16, arc: 22, z: 8, draw: (s, x, y, it) => rockDraw(s, x, y, 3.5, it.age * 0.5) });
      yield* W(16); strike(sc, 'e', { power: 1, pal: PAL.rock, kb: 4, life: 9 }); smoke(sc, B.x, B.y, 3, '#c8b898', 14); yield* hitstop(sc, 2); yield* W(9);
    },
    // dragon / flying / misc special
    dragonrage: function* (sc, a, t) {
      const g = geo(sc, a, t), Dr = PAL.dragon, B = g.B;
      shot(sc, g.M, B, { life: 18, side: 16, ease: E.io, z: 8, trail: (x, y) => { for (let q = 0; q < 3; q++) pt(sc, { x: x + rand(-2, 2), y: y + rand(-2, 2), vx: rand(-0.6, 0.6), vy: -rand(0.2, 0.9), life: 12, z: 7, sizeFn: tt => 3.5 * (1 - tt) + 0.5, ramp: [Dr[0], Dr[1], Dr[2], Dr[3], Dr[4]] }); },
        draw: (s, x, y, it) => { glow(s, x, y, 12, Dr[2], 0.8); for (let b = 3; b >= 0; b--) discPx(s, x, y, (5.5 + Math.sin(it.age) * 0.6) * (0.3 + b * 0.22), Dr[b]); } });
      yield* W(18); strike(sc, t, { power: 1.5, pal: Dr, kb: 5, shake: 5, life: 12 });
      for (let i = 0; i < 26; i++) { const a0 = rand(0, Math.PI * 2), r0 = rand(10, 24); pt(sc, { x: B.x, y: B.y, delay: Math.floor(rand(0, 14)), life: 16, z: 7, sizeFn: tt => 3.5 * (1 - tt) + 0.5, ramp: Dr.slice(0, 5), update: p => { const an = a0 + p.age * 0.38, r = r0 * (1 - p.age / 32); p.x = B.x + Math.cos(an) * r; p.y = B.y + 12 - p.age * 1.8 + Math.sin(an) * r * 0.3; } }); }
      yield* hitstop(sc, 3); yield* W(26);
    },
    wind: function* (sc, a, t) {
      const c = center(sc, t), Fl = PAL.fly;
      for (let k = 0; k < 4; k++) fx(sc, { life: 28, delay: k * 3, z: 8, draw: (s, tt, it) => { const h = c.y + 20 - k * 12, r = 22 - k * 3; for (let q = 0; q < 20; q++) { const an = q / 20 * Math.PI * 1.4 + it.age * 0.5 + k, x = c.x + Math.cos(an) * r, y = h + Math.sin(an) * r * 0.3 - tt * 6; addPx(s, x, y, WHITE, 0.7 * Math.sin(tt * Math.PI) * (q / 20)); } } });
      for (let i = 0; i < 10; i++) { const a0 = rand(0, Math.PI * 2); pt(sc, { x: c.x, y: c.y, delay: Math.floor(rand(0, 14)), life: 18, z: 9, shape: i % 2 ? 'leaf' : 'dot', size: 1.5, spin: 0.4, ramp: i % 2 ? [PAL.grass[1]] : [Fl[1], Fl[2]], update: p => { const an = a0 + p.age * 0.5, r = 20 - p.age * 0.4; p.x = c.x + Math.cos(an) * r; p.y = c.y + 16 - p.age * 1.6 + Math.sin(an) * r * 0.3; } }); }
      yield* W(28); strike(sc, t, { power: 1, pal: Fl, kb: 4, life: 9 }); yield* hitstop(sc, 2); yield* W(9);
    },
    razorwind: function* (sc, a, t) {
      const g = geo(sc, a, t), Fl = PAL.fly, dir = Math.atan2(g.uy, g.ux);
      gather(sc, g.A.x, g.A.y, 10, [Fl[2], Fl[1], WHITE], { life: 8 }); yield* W(8);
      for (let j = 0; j < 3; j++) shot(sc, g.M, { x: g.B.x + (j - 1) * 6, y: g.B.y + (j - 1) * 8 }, { life: 12, delay: j * 3, ease: E.in2, z: 8, draw: (s, x, y) => { for (let q = -12; q <= 12; q++) { const an = dir + Math.PI / 2 + q / 12 * 1.1, r = 9, w = (1 - Math.abs(q) / 12) * 2.2; for (let ww = 0; ww <= w; ww += 0.5) px(s, x + Math.cos(an) * (r - ww) - g.ux * 6, y + Math.sin(an) * (r - ww) - g.uy * 6, ww < w * 0.5 ? WHITE : Fl[2]); } },
        end: (x, y) => { slashP(sc, x, y, { ang: dir + Math.PI / 2, len: 22, w: 1.6, col2: Fl[2], life: 6 }); react(sc, t, { kb: 2.5, flash: 1, col: Fl[2], life: 7 }); } });
      yield* W(12 + 6 + 3); strike(sc, t, { power: 1, pal: Fl, kb: 3, life: 9 }); yield* hitstop(sc, 2); yield* W(9);
    },
    charge: function* (sc, a) {
      const c = center(sc, a), G2 = PAL.gold;
      gather(sc, c.x, c.y, 22, [G2[2], G2[1], WHITE], { life: 12, spreadT: 18 });
      fx(sc, { life: 30, z: -1, draw: (s, tt) => glow(s, c.x, c.y, 10 + 18 * tt, G2[2], 0.5 * Math.sin(tt * Math.PI)) });
      pulseTint(sc, a, WHITE, 30, 0.55, 2); yield* W(30);
    },
  });
  // ---------- premium stat changes + status conditions ----------
  Object.assign(R, {
    statup: function* (sc, a, t, col) { yield* stat(sc, a, true, col); },
    statdown: function* (sc, a, t, col) { yield* stat(sc, t, false, col); },
  });
  function* statP(sc, k, up, col) {
    const c = center(sc, k), main = C(col || (up ? '#ffa040' : '#5890e8')), lite = shade(main, 0.45), deep = shade(main, -0.3);
    for (let i = 0; i < 7; i++) { const x = c.x + ((i % 3) - 1) * 13 + rand(-2, 2), y0 = up ? c.y + 24 : c.y - 28; fx(sc, { life: 14, delay: i * 2, z: 9, draw: (s, tt) => { const y = y0 + (up ? -1 : 1) * 40 * E.out3(tt), k2 = Math.sin(tt * Math.PI); glow(s, x, y, 6, main, 0.4 * k2); chevron(s, x, y, 4, up, k2 > 0.5 ? WHITE : lite, main); } }); }
    for (let i = 0; i < 14; i++) pt(sc, { x: c.x + rand(-22, 22), y: up ? c.y + rand(10, 26) : c.y - rand(16, 30), vy: up ? -rand(2.5, 3.5) : rand(2.5, 3.5), delay: Math.floor(rand(0, 14)), life: 10, streak: 2.5, z: 8, ramp: [WHITE, lite, main] });
    ringFx(sc, c.x, up ? c.y + 24 : c.y - 26, { r0: up ? 4 : 28, r1: up ? 28 : 4, inward: !up, sq: 0.3, ramp: [WHITE, lite, deep], life: 14, add: 0.9 });
    for (let i = 0; i < 26; i++) { sc.tint[k] = [main, 0.45 * Math.sin(i / 26 * Math.PI) * (i % 6 < 3 ? 1 : 0.7)]; yield; }
    sc.tint[k] = null;
  }
  function* statusP(sc, k, st) {
    const c = center(sc, k);
    switch (st) {
      case 'PSN': yield* poisonFx(sc, k); break;
      case 'BRN': { const F = PX.fire;
        for (let i = 0; i < 18; i++) { const x0 = c.x + rand(-18, 18); pt(sc, { x: x0, y: c.y + rand(8, 24), vy: -rand(0.9, 1.6), delay: Math.floor(rand(0, 14)), life: Math.round(rand(10, 15)), z: 8, sizeFn: tt => 3.6 * (1 - tt) + 0.5, ramp: F.slice(0, 6), glow: i % 3 ? 0 : 0.3, update: p => { p.x += Math.sin((p.age + p.y) * 0.45) * 0.35; } }); }
        fx(sc, { life: 28, z: -1, draw: (s, tt) => glow(s, c.x, c.y + 8, 26, F[3], 0.45 * Math.sin(tt * Math.PI)) });
        smoke(sc, c.x, c.y - 14, 3, '#4a4048', 16); react(sc, k, { kb: 0, flash: 1, col: '#ff6020', life: 4 });
        for (let i = 0; i < 28; i++) { sc.tint[k] = [C('#ff6830'), 0.5 * Math.abs(Math.sin(i / 28 * Math.PI * 2))]; sc.offs[k].x = i < 8 ? (i % 2 ? 1 : -1) : 0; yield; } sc.tint[k] = null; sc.offs[k].x = 0; break; }
      case 'PAR': { const El = PAL.elec;
        for (let i = 0; i < 26; i++) { if (i % 3 === 0) zap(sc, c.x + rand(-20, 20), c.y + rand(-18, 18), c.x + rand(-20, 20), c.y + rand(-18, 18), { life: 2, disp: 5, depth: 2, hal: 3 }); if (i % 4 === 0) burstP(sc, c.x + rand(-14, 14), c.y + rand(-12, 12), 3, { v0: 1, v1: 2, p: { streak: 1.5, life: 6, ramp: [WHITE, El[1], El[2]] } });
          sc.tint[k] = [El[1], i % 4 < 2 ? 0.55 : 0.1]; sc.offs[k].x = i % 6 < 3 ? (i % 2 ? 1 : -1) : 0; yield; }
        sc.tint[k] = null; sc.offs[k].x = 0; yield* W(2); break; }
      case 'FRZ': { const I = PAL.ice;
        for (let i = 0; i < 8; i++) { const an = rand(0, Math.PI * 2), r = rand(6, 18); fx(sc, { life: 26, delay: i * 2, z: 8, draw: (s, tt) => { const x = c.x + Math.cos(an) * r, y = c.y + Math.sin(an) * r * 0.9, h = 6 * E.out3(Math.min(1, tt * 3)), k2 = tt > 0.75 ? (1 - tt) / 0.25 : 1; for (let q = -h; q <= h; q++) { const w = (1 - Math.abs(q) / (h + 1)) * 2.2 * k2; for (let ww = -w; ww <= w; ww += 0.5) px(s, x + ww, y + q, ww < 0 ? I[0] : I[2]); } if (tt < 0.4) glow(s, x, y, 4, WHITE, 0.6); } }); }
        sparkleP(sc, c.x, c.y, 5, [WHITE, I[1]], { spreadT: 18 }); fx(sc, { life: 28, z: -1, draw: (s, tt) => glow(s, c.x, c.y, 28, I[3], 0.4 * Math.sin(tt * Math.PI)) });
        for (let i = 0; i < 28; i++) { sc.tint[k] = [C('#b0e8ff'), 0.65 * Math.sin(i / 28 * Math.PI)]; yield; } sc.tint[k] = null; break; }
      case 'SLP': { const zc = C('#e8eeff');
        for (let i = 0; i < 3; i++) { const x0 = c.x + 10, y0 = c.y - 16; fx(sc, { life: 34, delay: i * 5, z: 9, draw: (s, tt) => { const x = x0 + tt * 16 + Math.sin(tt * 9) * 2, y = y0 - tt * 20, k2 = Math.sin(tt * Math.PI); glow(s, x + 2, y + 2, 6, C('#90a8ff'), 0.4 * k2); zDraw(s, x, y, zc, 2 + i); } }); }
        for (let i = 0; i < 44; i++) { sc.offs[k].y = Math.sin(i / 44 * Math.PI * 2) * 1.5; sc.tint[k] = [C('#7080c0'), 0.25 * Math.sin(i / 44 * Math.PI)]; yield; } sc.offs[k].y = 0; sc.tint[k] = null; break; }
      case 'CONF': { const cols = ['#fff8a0', '#ffc0e0', '#a8e8ff'].map(C);
        for (let i = 0; i < 3; i++) { const a0 = i / 3 * Math.PI * 2; pt(sc, { x: c.x, y: c.y, life: 40, z: 9, shape: 'star', size: 2, ramp: [cols[i]], glow: 0.45, update: q => { const an = a0 + q.age * 0.25; q.x = c.x + Math.cos(an) * 15; q.y = c.y - 22 + Math.sin(an) * 4; } }); }
        for (let i = 0; i < 40; i++) { sc.offs[k].x = Math.sin(i * 0.4) * 2; if (i % 8 === 0) ghost(sc, k, 4, 0.3, '#ffb0e0', Math.sin(i) * 3, 0); yield; } sc.offs[k].x = 0; break; }
    }
  }
  Object.assign(R, {
    fly_charge: function* (sc, a) {
      const c = center(sc, a), Fl = PAL.fly; ringFx(sc, c.x, c.y + 26, { r0: 6, r1: 34, sq: 0.25, ramp: [WHITE, Fl[1], Fl[2]], life: 12 }); for (let k = 0; k < 2; k++) cloud(sc, c.x + (k ? 14 : -14), c.y + 24, { col: '#e0e8f0', r: 4, vx: k ? 0.8 : -0.8, life: 14, alpha: 0.5 });
      for (let i = 1; i <= 14; i++) { sc.offs[a].y = -E.in2(i / 14) * 80; if (i % 2 === 0) ghost(sc, a, 5, 0.4, '#e8f0ff'); if (i % 2) pt(sc, { x: c.x + rand(-16, 16), y: c.y + sc.offs[a].y + 20, vy: 3, life: 6, streak: 2, z: 7, ramp: [WHITE, Fl[2]] }); yield; }
      sc.offs[a].y = 0;
    },
    dig_charge: function* (sc, a) {
      const c = center(sc, a); smoke(sc, c.x, c.y + 20, 4, '#b89870', 14);
      for (let i = 0; i < 12; i++) { sc.clip[a] = 1 - i / 12; sc.offs[a].x = i % 2 ? 1 : -1; if (i % 2 === 0) for (let k = 0; k < 2; k++) pt(sc, { x: c.x + rand(-14, 14), y: c.y + 24, vx: rand(-1.8, 1.8), vy: -rand(2, 3.5), ay: 0.3, life: 14, z: 8, ramp: [0] }).draw = (s, tt, q) => rockDraw(s, q.x, q.y, 1.6, q.age * 0.4); yield; }
      sc.clip[a] = 1; sc.offs[a].x = 0;
    },
  });
  Object.assign(MOVES, { KARATE_CHOP: ['chop'], GUILLOTINE: ['guillotine'], DIZZY_PUNCH: ['dizzypunch'], JUMP_KICK: ['jumpkick'], HI_JUMP_KICK: ['jumpkick'],
    HORN_DRILL: ['horndrill'], SEISMIC_TOSS: ['seismictoss'], SONICBOOM: ['sonicboom'], WATERFALL: ['waterfall'], ACID: ['acid'], SLUDGE: ['sludge'],
    RAZOR_WIND: ['razorwind'], LOVELY_KISS: ['kiss'], FLASH: ['flashm'], HARDEN: ['harden'], GLARE: ['leer', '#f8e040'] });
  // ?fxdemo=1 dev page: loops the premium effects in a real battle scene. A / tap = next, B = replay.
  const DEMO = [['TACKLE', 'Tackle'], ['EMBER', 'Ember'], ['WATER_GUN', 'Water Gun'], ['THUNDERBOLT', 'Thunderbolt'], ['VINE_WHIP', 'Vine Whip'], ['PSYCHIC_M', 'Psychic'], ['HYPER_BEAM', 'Hyper Beam'], ['PSN', 'Poison (status)']];
  const STATUS_IDS = { PSN: 'Poison (status)', BRN: 'Burn (status)', PAR: 'Paralysis (status)', SLP: 'Sleep (status)', FRZ: 'Freeze (status)', CONF: 'Confusion (status)', STATUP: 'Stat up', STATDOWN: 'Stat down' };
  const prettyMove = id => STATUS_IDS[id] || id.replace(/_M$/, '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  function demoList() { // ?fxdemo=all: every move + status + stat change; ?fxdemo=1 (anything else): the original 8
    const q = G.param ? G.param('fxdemo') : null;
    if (q !== 'all') return DEMO;
    return [...Object.keys(MOVES).filter(k => !/_CHARGE$|^HEAL_ITEM$|^ROCK_THROW_SAFARI$|^LEECH_SEED_DRAIN$|^BIDE_HIT$|^HORN$/.test(k)), 'FLY_CHARGE', 'DIG_CHARGE', 'LEECH_SEED_DRAIN', 'HEAL_ITEM', ...Object.keys(STATUS_IDS)].map(k => [k, prettyMove(k)]);
  }
  function* demo(mon, foe) {
    const LIST = demoList();
    G.state.party = [new G.Mon(mon || 'BULBASAUR', 30)];
    const b = new G.Battle({ type: 'wild', enemyParty: [new G.Mon(foe || 'KOFFING', 30)] });
    const sc = new G.BattleScene({ bg: 'grass' });
    sc.b = b; b.ui = sc; sc.show.p = sc.show.e = true; sc.boxes.p = sc.boxes.e = true; sc.disp.p = b.mon(b.p).hp; sc.disp.e = b.mon(b.e).hp; sc.platformSlide = 1;
    G.engine.push(sc);
    const input = () => { const I = G.input.pressed, P = G.pointer; if (I.a || I.start || (P && P.pressed)) { if (P) P.used = true; return 'next'; } if (I.b) return 'replay'; if (I.left || I.up) return 'prev'; if (I.right || I.down) return 'next'; return null; };
    const reset = () => { sc.fx.length = 0; sc._stage = null; sc._hs = 0; sc.screenFx = null; sc.flash = 0; sc.shake = 0; for (const k of ['p', 'e']) { sc.offs[k].x = sc.offs[k].y = 0; sc.tint[k] = null; sc.vis[k] = 1; sc.scale[k] = 1; sc.clip[k] = 1; sc.hidden[k] = false; } };
    let i = 0, cycle = 0;
    for (;;) {
      const [id, name] = LIST[i], atk = cycle % 2 ? 'e' : 'p';
      sc.box = { lines: [(i + 1) + '/' + LIST.length + '  ' + name.toUpperCase() + (atk === 'e' ? '  (foe side)' : ''), LIST.length > 8 ? 'Tap/A: next  Left: back  B: replay' : 'Tap / A: next     B: replay'], chars: 999 };
      yield* W(14);
      const g = id === 'STATUP' ? stat(sc, atk, true) : id === 'STATDOWN' ? stat(sc, other(atk), false) : STATUS_IDS[id] ? status(sc, other(atk), id) : move(sc, id, atk, 0);
      let act = null;
      for (let f = 0; f < 400 && !act; f++) { if (g.next().done) break; act = input(); yield; }
      for (let f = 0; f < 50 && !act; f++) { act = input(); yield; }
      reset();
      if (act === 'replay') continue;
      if (act === 'prev') { i = (i - 1 + LIST.length) % LIST.length; continue; }
      if (++i >= LIST.length) { i = 0; cycle++; }
    }
  }
  G.vfx = { move, status, stat, burst, sparkle, particle, MOVES, R, demo };
})(window.G);
