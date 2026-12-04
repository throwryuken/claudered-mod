// FOLD/TABLET second screen: the space between the game screen and the controls shows TEAM / BAG / DEX / BATTLE tabs.
// It follows the game: a battle opens BATTLE (the foe's matchup from the game's own type chart and how your moves do),
// the end of the battle goes back to the last other tab. Taps always switch tabs.
// TEAM: a tap opens that member's menu on the top screen, as if picked in the party screen (in battle the PKMN menu, while
// the action menu is up; SHIFT costs the turn and fainted members can't come out, as usual). Outside battle, press and drag a
// member onto another slot to reorder the team (blocked in battle: changing the lead there is a switch, so tap instead).
// Redrawn only on game events (scenes opening/closing, map loads, battle turns and switches) or taps; no timers.
(function (G) {
  'use strict';
  if (typeof document === 'undefined' || !document.getElementById) return;
  const pad = document.getElementById('pad'); if (!pad) return;
  const { Surface, hex } = G.gfx, F = G.font;
  let W = 320; // panel width in game pixels (the PHONE landscape strip is wider)
  const C = { bg: hex('#1a1832'), bg2: hex('#141228'), edge: hex('#3a3462'), ink: hex('#e8e4f4'), dim: hex('#8a84b4'), acc: hex('#f08a4b'),
    good: hex('#58e078'), bad: hex('#f08a4b'), hpG: hex('#58d068'), hpY: hex('#f8c030'), hpR: hex('#f05050'), dark: hex('#0b0a16'), black: hex('#111111') };
  const TABS = ['TEAM', 'BAG', 'DEX', 'BATTLE'];
  const cv = document.createElement('canvas'); cv.id = 'side-panel'; cv.hidden = true;
  cv.style.cssText = 'position:absolute;pointer-events:auto;image-rendering:pixelated;image-rendering:crisp-edges;touch-action:none';
  pad.appendChild(cv);
  const ctx = cv.getContext('2d');
  const P = { tab: 'TEAM', last: 'TEAM', inBattle: false, sel: 0, page: { BAG: 0, DEX: 0 }, H: 0, scale: 1, on: false, hits: [], note: '' };
  const txt = (s, str, x, y, c) => F.drawMid(s, String(str).replace(/é/g, 'E').replace(/[×x](?=\d)/g, 'X').toUpperCase(), x, y, c);
  const tw = str => F.measureMid(String(str).replace(/é/g, 'E'));
  const tname = t => (G.typeName ? G.typeName(t) : t);
  const tcol = t => hex((G.TYPE_COL && G.TYPE_COL[t]) || '#a8a878');
  const battle = () => { const sc = G.engine && G.engine.scenes.find(s => s instanceof G.BattleScene); return sc && sc.b ? sc : null; };
  const hpc = f => f > 0.5 ? C.hpG : f > 0.2 ? C.hpY : C.hpR;
  function box(s, x, y, w, h, fill, edge) { s.rect(x, y, w, h, edge || C.edge); s.rect(x + 1, y + 1, w - 2, h - 2, fill || C.bg2); }
  function tag(s, t, x, y) { const w = tw(tname(t)) + 6; s.rect(x, y, w, 9, tcol(t)); txt(s, tname(t), x + 3, y + 2, C.black); return w + 2; }
  function hpBar(s, x, y, w, m) { const f = m.maxhp ? m.hp / m.maxhp : 0; s.rect(x, y, w, 3, C.dark); s.rect(x, y, Math.round(w * f), 3, hpc(f)); }
  function button(s, label, x, y, w, h, on, fn) { box(s, x, y, w, h, on ? C.acc : hex('#2d2852'), on ? hex('#7c3612') : C.edge); txt(s, label, x + ((w - tw(label)) >> 1), y + ((h - 6) >> 1), on ? hex('#3a1606') : C.ink); P.hits.push([x, y, w, h, fn]); }

  function slot(s, m, i, x, y, w, h, edge, fill) {
    box(s, x, y, w, h, fill || C.bg2, edge || C.edge);
    if (!m) return;
    const fnt = m.hp <= 0;
    if (h < 52) { // PHONE strip: sprite left, name / level / HP right
      const sp = h >= 36 && w >= 70 ? 32 : 24;
      s.blit(G.pokeSprite(m.species, 'front', sp, !!m.shiny), x + 1, y + ((h - sp) >> 1), fnt ? { alpha: 0.35 } : undefined);
      const tx = x + sp + 2, n = Math.max(3, Math.floor((x + w - 2 - tx) / 5));
      txt(s, m.name.slice(0, n), tx, y + 4, fnt ? C.dim : C.ink); txt(s, fnt ? 'FNT' : 'L' + m.level, tx, y + 13, C.dim);
      hpBar(s, tx, y + h - 7, x + w - 3 - tx, m); return;
    }
    s.blit(G.pokeSprite(m.species, 'front', 32, !!m.shiny), x + ((w - 32) >> 1), y + 2, fnt ? { alpha: 0.35 } : undefined);
    txt(s, m.name.slice(0, Math.max(9, Math.floor((w - 4) / 5))), x + 3, y + 35, fnt ? C.dim : C.ink);
    txt(s, fnt ? 'FNT' : 'L' + m.level, x + 3, y + 43, C.dim);
    hpBar(s, x + 3, y + h - 5, w - 6, m);
  }
  function drawTeam(s, y0) {
    const party = (G.state && G.state.party) || [], sc = battle(), act = sc ? sc.b.p.idx : 0, n = 6, cw = Math.floor((W - 8) / n);
    const ih = P.strip ? P.H - y0 - 2 : Math.min(P.H - y0 - 4, 54), d = P.drag && P.drag.moved ? P.drag : null;
    P.slots = [];
    for (let i = 0; i < n; i++) {
      const m = party[i], x = 4 + i * cw;
      P.slots.push([x, y0, cw - 2, ih, i]);
      if (d && i === d.i) { box(s, x, y0, cw - 2, ih, C.dark, C.edge); continue; } // the lifted tile's empty spot
      const drop = d && i === d.over && i !== d.i;
      slot(s, m, i, x, y0, cw - 2, ih, drop ? C.good : m && (sc ? i === act : i === P.sel) ? C.acc : C.edge, drop ? hex('#1f2a2a') : m && i === P.sel ? hex('#241a2a') : C.bg2);
      if (drop) { const lx = d.over < d.i ? x - 2 : x + cw - 3; s.rect(lx, y0 - 1, 2, ih + 2, C.good); }
      if (m) P.hits.push([x, y0, cw - 2, ih, () => pick(i)]);
    }
    if (d) { const m = party[d.i]; slot(s, m, d.i, Math.round(d.gx - (cw - 2) / 2), y0 - 3, cw - 2, ih, C.acc, hex('#2a2550')); }
    const y = y0 + ih + 4, m = party[P.sel];
    if (P.strip && P.note) { const w = tw(P.note) + 8; box(s, W - w - 4, 1, w, 10, C.bg, C.acc); txt(s, P.note, W - w, 3, C.acc); } // the strip has no detail row: notes float
    if (!m || P.H - y < 12) return;
    // detail row: name, types, HP, moves; LEAD outside battle
    txt(s, m.name + '  L' + m.level + '  HP ' + m.hp + '-' + m.maxhp, 6, y + 2, C.ink);
    let tx = 6; const sp = G.DATA.species[m.species]; if (sp) { const yy = y + 11; for (const t of sp.types) tx += tag(s, t, tx, yy); }
    const mv = (m.moves || []).map(x => x.id || x).filter(Boolean).slice(0, 8).map(id => (G.moveName ? G.moveName(id) : id).replace(/_/g, ' '));
    mv.forEach((nm, k) => { if (y + 22 + Math.floor(k / 4) * 9 < P.H - 6) txt(s, nm.slice(0, 13), 6 + (k % 4) * 78, y + 23 + Math.floor(k / 4) * 9, C.dim); });
    const hint = P.note || (sc ? 'TAP: PKMN MENU' : 'TAP: MENU  DRAG: REORDER');
    txt(s, hint, W - 6 - tw(hint), y + 2, P.note ? C.acc : C.dim);
    if (!sc && !P.note && P.sel > 0) button(s, 'MAKE LEAD', W - 70, y + 10, 64, 11, true, () => makeLead(P.sel));
  }
  // tap a member: its menu on the top screen, as if picked in the party screen (in battle: the PKMN menu, SHIFT costs the turn)
  function pick(i) {
    const party = G.state.party, m = party[i], sc = battle(), top = G.engine.top(); if (!m) return;
    P.sel = i; P.note = '';
    if (G.PartyScreen && top instanceof G.PartyScreen) { if (!top.openFor(i)) P.note = 'NOT NOW'; return; }
    if (sc) {
      if (sc.menu && sc.menu.kind === 'action' && !sc.b.safari && top === sc) sc.queuedSwitch = i;
      else P.note = 'WAIT FOR YOUR TURN';
      return;
    }
    if (owIdle()) G.spawnScript(G.partyScreen({ sel: i, open: i }), 'panel-party');
    else P.note = 'NOT NOW';
  }
  function owIdle() { const top = G.engine.top(); return top instanceof G.Overworld && !G.scriptRunning && !(top.locks > 0) && !(top.player && top.player.moving); }
  // drag to reorder: outside battle, on the overworld or while the party screen waits for a pick
  function canReorder() {
    if (battle() || !G.state || G.state.party.length < 2) return false;
    const top = G.engine.top();
    return owIdle() || (G.PartyScreen && top instanceof G.PartyScreen && !top.busy && top.swapFrom < 0);
  }
  function reorder(i, j) {
    const party = G.state.party; if (i === j || !party[i] || !party[j] || !canReorder()) return false;
    const m = party.splice(i, 1)[0]; party.splice(j, 0, m);
    P.sel = j; if (G.sfx) G.sfx('select'); return true;
  }
  function makeLead(i) {
    const party = G.state.party, top = G.engine.top();
    if (battle() || !(top instanceof G.Overworld) || !party[i]) { P.note = 'NOT NOW'; return; }
    [party[0], party[i]] = [party[i], party[0]]; P.sel = 0; P.note = '';
    if (G.sfx) G.sfx('cursor');
  }
  function drawBattle(s, y0) {
    const sc = battle();
    if (!sc) { txt(s, 'NO BATTLE RIGHT NOW', 6, y0 + 4, C.dim); txt(s, 'THE MATCHUP SHOWS UP HERE IN BATTLES', 6, y0 + 14, C.dim); return; }
    const b = sc.b, foe = b.mon(b.e), me = b.mon(b.p), ft = b.types ? b.types(b.e) : G.DATA.species[foe.species].types;
    box(s, 4, y0, 60, P.H - y0 - 4);
    s.blit(G.pokeSprite(foe.species, 'front', 48, !!foe.shiny), 10, y0 + 2);
    txt(s, foe.name.slice(0, 10), 8, y0 + 49, C.ink);
    let ty = y0 + 57; for (const t of ft) { if (ty + 9 <= P.H - 5) tag(s, t, 8, ty); ty += 10; }
    const by = {}; for (const t of Object.keys(G.TYPE_COL)) { const k = G.typeMult(t, ft); (by[k] = by[k] || []).push(t); }
    let y = y0 + 1;
    for (const [k, l, c] of [[4, 'WEAK X4', C.good], [2, 'WEAK X2', C.good], [0.5, 'RESISTS', C.bad], [0.25, 'RESIST X4', C.bad], [0, 'IMMUNE', C.dim]]) {
      if (!by[k]) continue;
      txt(s, l, 70, y + 2, c); let x = 118;
      for (const t of by[k]) { if (x + tw(tname(t)) + 8 > W - 4) { x = 118; y += 10; } x += tag(s, t, x, y); }
      y += 10;
    }
    y += 2; txt(s, 'L' + foe.level + ' VS YOUR ' + me.name + ' L' + me.level, 70, y, C.dim); y += 9;
    b.moveList(b.p).slice(0, 4).forEach((mv, k) => {
      const md = G.DATA.moves[mv.id] || {}, x = 70 + (k % 2) * 124, yy = y + Math.floor(k / 2) * 11, m = G.typeMult(md.type, ft);
      if (yy + 10 > P.H - 2) return;
      box(s, x, yy, 122, 10);
      txt(s, (G.moveName ? G.moveName(mv.id) : mv.id).replace(/_/g, ' ').slice(0, 12), x + 3, yy + 2, C.ink);
      const [w, c] = !md.power ? ['STATUS', C.dim] : m === 0 ? ['NO EFFECT', C.dim] : m >= 4 ? ['X4', C.good] : m >= 2 ? ['X2', C.good] : m < 1 ? ['X' + m, C.bad] : ['X1', C.ink];
      txt(s, w, x + 119 - tw(w), yy + 2, c);
    });
  }
  function pager(s, key, pages, y0) {
    if (pages <= 1) return;
    const p = P.page[key];
    txt(s, (p + 1) + ' OF ' + pages, W - 82, y0 + 3, C.dim);
    button(s, 'UP', W - 52, y0, 22, 11, false, () => { P.page[key] = (p + pages - 1) % pages; });
    button(s, 'DN', W - 27, y0, 23, 11, false, () => { P.page[key] = (p + 1) % pages; });
  }
  function drawBag(s, y0) {
    const l = (G.state && G.state.bag) || [], rows = Math.max(1, Math.floor((P.H - y0 - 18) / 10)), per = rows * 2, pages = Math.max(1, Math.ceil(l.length / per));
    P.page.BAG = Math.min(P.page.BAG, pages - 1);
    txt(s, 'BAG  ' + l.length + ' KINDS', 6, y0 + 3, C.dim); pager(s, 'BAG', pages, y0);
    if (!l.length) txt(s, 'EMPTY', 6, y0 + 18, C.dim);
    l.slice(P.page.BAG * per, P.page.BAG * per + per).forEach((e, k) => {
      const x = 4 + Math.floor(k / rows) * 158, y = y0 + 15 + (k % rows) * 10;
      box(s, x, y, 154, 10); txt(s, (G.itemName ? G.itemName(e.id) : e.id).slice(0, 16), x + 3, y + 2, C.ink);
      if (!G.bag.isKey(e.id)) { const n = 'X' + e.n; txt(s, n, x + 151 - tw(n), y + 2, C.dim); }
    });
  }
  function drawDex(s, y0) {
    const S = G.state, D = G.DATA, order = (D.dexOrder || []).slice(1).filter(Boolean), dex = (S && S.dex) || { seen: {}, caught: {} };
    const rows = Math.max(1, Math.floor((P.H - y0 - 18) / 10)), per = rows * 3, pages = Math.max(1, Math.ceil(order.length / per));
    P.page.DEX = Math.min(P.page.DEX, pages - 1);
    txt(s, 'SEEN ' + Object.keys(dex.seen).length + '  OWN ' + Object.keys(dex.caught).length, 6, y0 + 3, C.dim); pager(s, 'DEX', pages, y0);
    order.slice(P.page.DEX * per, P.page.DEX * per + per).forEach((sp, k) => {
      const x = 4 + Math.floor(k / rows) * 105, y = y0 + 15 + (k % rows) * 10, n = P.page.DEX * per + k + 1, seen = dex.seen[sp], own = dex.caught[sp];
      box(s, x, y, 102, 10, own ? hex('#1f2a2a') : C.bg2);
      txt(s, String(n).padStart(3, '0') + ' ' + (seen ? D.species[sp].name.slice(0, 10) : '----------'), x + 3, y + 2, seen ? C.ink : C.dim);
      if (own) s.rect(x + 96, y + 3, 4, 4, C.acc);
    });
  }
  let surf = null, img = null;
  function draw() {
    if (!P.on || !G.state) return;
    if (!surf || surf.h !== P.H || surf.w !== W) { surf = new Surface(W, P.H); img = ctx.createImageData(W, P.H); }
    const s = surf; P.hits = [];
    s.clear(C.bg); s.rect(0, 0, W, 1, C.edge);
    if (P.strip) { P.tab = 'TEAM'; drawTeam(s, 1); new Uint32Array(img.data.buffer).set(s.data); ctx.putImageData(img, 0, 0); return; }
    const tw4 = W / 4;
    TABS.forEach((t, i) => {
      const x = Math.round(i * tw4) + 2, w = Math.round(tw4) - 4, on = t === P.tab;
      box(s, x, 2, w, 13, on ? hex('#2a2550') : C.bg2, on ? C.acc : C.edge);
      txt(s, t, x + ((w - tw(t)) >> 1), 6, on ? C.ink : C.dim);
      P.hits.push([x, 0, w, 16, () => { P.tab = t; if (t !== 'BATTLE') P.last = t; P.note = ''; }]);
    });
    const y0 = 19;
    ({ TEAM: drawTeam, BAG: drawBag, DEX: drawDex, BATTLE: drawBattle })[P.tab](s, y0);
    new Uint32Array(img.data.buffer).set(s.data); ctx.putImageData(img, 0, 0);
  }
  // follow the game: battle start opens BATTLE, battle end goes back to the last other tab
  function refresh() {
    if (!P.on) return;
    const inB = !!battle();
    if (P.strip) P.inBattle = inB;
    else if (inB !== P.inBattle) { P.inBattle = inB; P.note = ''; if (inB) { if (P.tab !== 'BATTLE') P.last = P.tab; P.tab = 'BATTLE'; } else { P.tab = P.last || 'TEAM'; P.sel = 0; } }
    const party = (G.state && G.state.party) || []; if (P.sel >= party.length) P.sel = 0;
    draw();
  }
  let queued = false;
  const soon = () => { if (queued || !(P.on || (G.hud && G.hud.state.on))) return; queued = true; requestAnimationFrame(() => { queued = false; refresh(); if (G.hud) G.hud.draw(); }); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * P.H / r.height, r.width / W]; };
  const hitAt = (x, y) => P.hits.find(([hx, hy, hw, hh]) => x >= hx && y >= hy && x < hx + hw && y < hy + hh);
  const slotAt = (x, y) => (P.tab === 'TEAM' && P.slots || []).find(([hx, hy, hw, hh, i]) => x >= hx && x < hx + hw && y >= hy - 12 && y < hy + hh + 12 && G.state.party[i]);
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (P.drag) return;
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    const [x, y] = at(e), sl = slotAt(x, y);
    P.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, gx: x, i: sl ? sl[4] : -1, over: -1, moved: false, tap: hitAt(x, y) };
  });
  cv.addEventListener('pointermove', e => {
    const d = P.drag; if (!d || d.id !== e.pointerId) return;
    const [x, y] = at(e);
    if (!d.moved && d.i >= 0 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) >= 8) {
      if (canReorder()) d.moved = true;
      else { d.i = -1; d.tap = null; P.note = battle() ? 'TAP TO SWITCH' : 'NOT NOW'; draw(); return; }
    }
    if (!d.moved) return;
    d.gx = x; const sl = slotAt(x, y); d.over = sl ? sl[4] : -1;
    draw();
  });
  const end = (e, ok) => {
    const d = P.drag; if (!d || d.id !== e.pointerId) return;
    P.drag = null;
    if (d.moved) { if (ok && d.over >= 0) reorder(d.i, d.over); refresh(); return; }
    if (ok && d.tap) { d.tap[4](); if (G.sfx) G.sfx('cursor'); }
    refresh();
  };
  cv.addEventListener('pointerup', e => end(e, true));
  cv.addEventListener('pointercancel', e => end(e, false));
  // hooks: scene changes (menus, text, battles), map loads, battle turns and switches
  const E = G.engine, push0 = E.push, pop0 = E.pop;
  E.push = function () { const r = push0.apply(this, arguments); soon(); return r; };
  E.pop = function () { const r = pop0.apply(this, arguments); soon(); return r; };
  const run0 = E.run; E.run = function* () { soon(); const r = yield* run0.apply(this, arguments); soon(); return r; };
  const BS = G.BattleScene && G.BattleScene.prototype;
  if (BS) {
    const ca = BS.chooseAction; BS.chooseAction = function () { soon(); return ca.apply(this, arguments); };
    const sh = BS.syncHp; if (sh) BS.syncHp = function* () { yield* sh.apply(this, arguments); soon(); };
  }
  const BP = G.Battle && G.Battle.prototype;
  if (BP && BP.switchIn) { const si = BP.switchIn; BP.switchIn = function* () { const r = yield* si.apply(this, arguments); soon(); return r; }; }
  if (G.Overworld) { const ld = G.Overworld.prototype.load; G.Overworld.prototype.load = function () { const r = ld.apply(this, arguments); soon(); return r; }; }
  // ---- FOLD/TABLET HUD row: replaces the site bar (same height): location, money, badges, POKéDEX, play time, save flash ----
  const hc = document.createElement('canvas'); hc.id = 'hud-row'; hc.hidden = true;
  hc.style.cssText = 'position:absolute;pointer-events:none;image-rendering:pixelated;image-rendering:crisp-edges';
  pad.appendChild(hc);
  const hctx = hc.getContext('2d');
  const BADGES = ['BOULDERBADGE', 'CASCADEBADGE', 'THUNDERBADGE', 'RAINBOWBADGE', 'SOULBADGE', 'MARSHBADGE', 'VOLCANOBADGE', 'EARTHBADGE'];
  const BCOL = ['#a8a8b8', '#58a8f0', '#f8c030', '#78c850', '#d070d0', '#f0a040', '#f05030', '#38b868'];
  const YEN = ['###.', '#..#', '###.', '####', '#...', '#...'];
  const HUD = { on: false, w: 0, h: 0, flash: 0, minute: -1, surf: null, img: null };
  const placeName = n => String(n || '').replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/([0-9])([A-Z][a-z])/g, '$1 $2').replace(/ (\d)F$/, ' $1F').toUpperCase();
  const clock = pt => { const m = Math.floor((pt || 0) / 3600); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  function drawHud() {
    if (!HUD.on || !G.state) return;
    if (!HUD.surf || HUD.surf.w !== HUD.w || HUD.surf.h !== HUD.h) { HUD.surf = new Surface(HUD.w, HUD.h); HUD.img = hctx.createImageData(HUD.w, HUD.h); }
    const s = HUD.surf, S = G.state, y = (HUD.h - 6) >> 1;
    s.clear(hex('#110f20')); s.rect(0, HUD.h - 1, HUD.w, 1, C.edge);
    let x = HUD.w - 4;
    const right = (w, fn) => { x -= w; fn(x); x -= 7; };
    // save indicator: a disk, lit with SAVED for a moment after a save
    right(HUD.flash ? 34 : 7, X => {
      const c = HUD.flash ? C.good : C.edge, dx = HUD.flash ? X + 27 : X;
      s.rect(dx, y, 7, 6, c); s.rect(dx + 2, y, 3, 2, hex('#110f20')); s.rect(dx + 1, y + 4, 5, 1, hex('#110f20'));
      if (HUD.flash) txt(s, 'SAVED', X, y, C.good);
    });
    const [hh, mm] = clock(S.playTime).split(':'); // the mid font has no colon: two dots between hours and minutes
    right(tw(hh) + 4 + tw(mm), X => { txt(s, hh, X, y, C.ink); s.pset(X + tw(hh) + 1, y + 1, C.ink); s.pset(X + tw(hh) + 1, y + 4, C.ink); txt(s, mm, X + tw(hh) + 4, y, C.ink); });
    const seen = Object.keys((S.dex && S.dex.seen) || {}).length, own = Object.keys((S.dex && S.dex.caught) || {}).length;
    const dx = 'SEEN ' + seen + ' OWN ' + own; right(tw(dx), X => { txt(s, 'SEEN', X, y, C.dim); txt(s, String(seen), X + tw('SEEN '), y, C.ink); txt(s, 'OWN', X + tw('SEEN ' + seen + ' '), y, C.dim); txt(s, String(own), X + tw('SEEN ' + seen + ' OWN '), y, C.ink); });
    right(8 * 8 - 1, X => BADGES.forEach((b, i) => {
      const got = (S.badges || []).includes(b), bx = X + i * 8, c = hex(BCOL[i]);
      if (got) { s.rect(bx + 1, y, 5, 6, c); s.rect(bx, y + 1, 7, 4, c); s.pset(bx + 2, y + 1, hex('#ffffff')); }
      else { s.rect(bx + 1, y, 5, 1, C.edge); s.rect(bx + 1, y + 5, 5, 1, C.edge); s.rect(bx, y + 1, 1, 4, C.edge); s.rect(bx + 6, y + 1, 1, 4, C.edge); }
    }));
    const money = String(S.money || 0); right(tw(money) + 6, X => { YEN.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') s.pset(X + i, y + j, C.acc); })); txt(s, money, X + 6, y, C.ink); });
    let name = placeName(G.ow && G.ow.map ? G.ow.map.name : S.map);
    while (name.length > 1 && tw(name) > x - 4) name = name.slice(0, -1);
    txt(s, name, 4, y, C.ink);
    new Uint32Array(HUD.img.data.buffer).set(s.data); hctx.putImageData(HUD.img, 0, 0);
  }
  const pre0 = G.preStep;
  G.preStep = function () { // the game's own frame loop: the clock's minute and the save flash; redraw only when they change
    if (pre0) pre0.apply(this, arguments);
    if (!HUD.on || !G.state) return;
    const m = Math.floor((G.state.playTime || 0) / 3600);
    if (HUD.flash > 0 && --HUD.flash === 0) drawHud();
    else if (m !== HUD.minute) { HUD.minute = m; drawHud(); }
  };
  const save0 = G.saveGame;
  if (save0) G.saveGame = function () { const r = save0.apply(this, arguments); if (r !== false && HUD.on) { HUD.flash = 150; drawHud(); } return r; };
  G.hud = {
    state: HUD, draw: drawHud, placeName,
    place(r) {
      if (!r) { HUD.on = false; hc.hidden = true; return; }
      HUD.on = true; hc.hidden = false; HUD.w = Math.max(80, Math.floor(r.w / r.scale)); HUD.h = Math.max(8, Math.floor(r.h / r.scale));
      hc.width = HUD.w; hc.height = HUD.h;
      Object.assign(hc.style, { left: r.x + 'px', top: r.y + 'px', width: HUD.w * r.scale + 'px', height: HUD.h * r.scale + 'px' });
      drawHud();
    },
  };

  // touchpad.js places it (FOLD/TABLET only); null hides it
  G.sidePanel = {
    state: P, refresh, pick, reorder, canReorder, select: t => { P.tab = t; if (t !== 'BATTLE') P.last = t; refresh(); }, tap: (x, y) => { const h = P.hits.find(([hx, hy, hw, hh]) => x >= hx && y >= hy && x < hx + hw && y < hy + hh); if (h) { h[4](); refresh(); } return !!h; },
    place(r) {
      // a re-layout (rotation, fold / unfold, resize) cancels a drag in flight: its slots just moved
      if (P.drag) { try { cv.releasePointerCapture(P.drag.id); } catch (e) {} P.drag = null; }
      if (!r) { P.on = false; cv.hidden = true; return; }
      P.on = true; cv.hidden = false; P.scale = r.scale; P.strip = !!r.strip; W = r.w ? Math.floor(r.w / r.scale) : 320;
      P.H = P.strip ? Math.max(30, Math.floor(r.h / r.scale)) : Math.max(60, Math.floor(r.h / r.scale));
      cv.width = W; cv.height = P.H; surf = null;
      Object.assign(cv.style, { left: r.x + 'px', top: r.y + 'px', width: W * r.scale + 'px', height: P.H * r.scale + 'px' });
      refresh();
    },
  };
})(window.G);
