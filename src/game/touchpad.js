// On-screen controller for touch devices, and the page layout around the canvas.
// Portrait lays the page out like a Game Boy: the screen sits at the top, with the D-pad, B/A and SELECT/START under it.
// Landscape splits it like a GBA: the D-pad and SELECT on the left of the screen, A/B and START on the right.
// Buttons feed G.input.touchSet(). Mouse-and-keyboard browsers keep the engine's integer-scaled layout.
// ?pad=1 / ?pad=0 forces the controller on or off.
(function (G) {
  'use strict';
  if (typeof document === 'undefined' || !document.getElementById) return;
  const pad = document.getElementById('pad'); if (!pad) return;
  const q = (location.search.match(/[?&]pad=([01])/) || [])[1];
  const coarse = !!(window.matchMedia && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches)));
  G.touchUI = q === '1' || (q !== '0' && coarse);
  if (G.touchUI) document.documentElement.classList.add('touch');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const el = n => pad.querySelector('[data-btn="' + n + '"]');
  const dpad = document.getElementById('dpad'), body = document.getElementById('pad-body');
  const disc = document.getElementById('disclaimer'), hits = document.getElementById('ls-hits');
  if (G.touchUI && hits) pad.appendChild(hits); // on phones the hit counter sits on the controller body, like a label on a Game Boy

  // iPhone notches and home bars: read env(safe-area-inset-*) through a hidden probe
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const insets = () => { const c = getComputedStyle(probe); return { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 }; };
  const sizeHits = k => { const w = Math.round((hits.width || 90) * k); hits.style.width = w + 'px'; hits.style.height = Math.round((hits.height || 15) * k) + 'px'; return w; };
  const put = (e, cx, cy, w, h) => { e.style.left = Math.round(cx - w / 2) + 'px'; e.style.top = Math.round(cy - h / 2) + 'px'; e.style.width = Math.round(w) + 'px'; e.style.height = Math.round(h) + 'px'; };

  // SCREEN LAYOUT setting (?layout=phone|fold overrides): AUTO takes FOLD/TABLET when the window is near square or tablet-sized
  const ql = (location.search.match(/[?&]layout=(auto|phone|fold|landscape)/) || [])[1];
  G.layoutPref = function () {
    let m = ql || (G.qol && G.state ? G.qol.get('layout') : null);
    if (!m) try { m = (JSON.parse(localStorage.getItem('claudered_qol_prefs') || '{}') || {}).layout; } catch (e) {}
    return m || 'auto';
  };
  G.touchLayout = function (vw, vh) {
    const m = G.layoutPref();
    if (m === 'phone' || m === 'fold') return m;
    if (m === 'landscape' && vw > vh) return 'phone'; // LANDSCAPE: folds / tablets held sideways get the PHONE landscape layout
    const lo = Math.min(vw, vh), hi = Math.max(vw, vh);
    return hi / lo < 1.5 || lo >= 600 ? 'fold' : 'phone';
  };

  // returns true when it placed the canvas itself (touch layouts); false leaves the desktop layout to the engine
  G.pageLayout = function (canvas) {
    pad.hidden = !G.touchUI;
    if (!G.touchUI) { if (G.sidePanel) G.sidePanel.place(null); if (G.hud) G.hud.place(null); canvas.style.position = ''; if (disc) disc.style.bottom = ''; return false; }
    // keep the layout still while the on-screen keyboard is up for the email / account boxes
    const ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT' && canvas.style.position === 'fixed') return true;
    const vw = window.innerWidth, vh = window.innerHeight, sa = insets(), GW = G.gfx.W, GH = G.gfx.H;
    const mode = G.touchLayout(vw, vh), portrait = vh >= vw, stacked = mode === 'fold' || portrait;
    const dpr = window.devicePixelRatio || 1, crisp = v => { const f = Math.floor(v * dpr) / dpr; return f >= v * 0.92 && f > 0 ? f : v; }; // whole device pixels per game pixel when that costs under 8%; pixelated scaling otherwise
    const dev = v => Math.round(v * dpr) / dpr;
    const lock = G.layoutPref() === 'landscape' ? 'landscape' : mode; // LANDSCAPE locks sideways even on a fold's inner screen
    try { if (window.ThrowryukenApp && ThrowryukenApp.setLayout && G.lastLayoutSent !== lock) { G.lastLayoutSent = lock; ThrowryukenApp.setLayout(lock); } } catch (e) {} // the Android app locks: PHONE to landscape (either way round), FOLD/TABLET to portrait
    try { if (screen.orientation && screen.orientation.lock) { const p = screen.orientation.lock(lock === 'fold' ? 'portrait' : 'landscape'); if (p && p.catch) p.catch(() => {}); } } catch (e) {} // only honoured in fullscreen / installed apps
    const hudOn = !!G.hud && (mode === 'fold' || !stacked); // FOLD/TABLET and PHONE landscape: a slim game HUD row replaces the site bar / icon pill // FOLD/TABLET: a slim game HUD takes the site bar's place (same height)
    const barH = G.pageBar ? G.pageBar.touchMode(hudOn ? 'hud' : stacked ? 'bar' : 'pill') : 0, HUDH = stacked ? barH : 22;
    if (G.hud && !hudOn) G.hud.place(null);
    let x, y, w, h;
    pad.className = stacked ? 'portrait' + (mode === 'fold' ? ' fold' : '') : 'landscape';
    if (stacked) {
      // FOLD/TABLET: a second screen (sidepanel.js) sits between the game screen and the controls, which shrink a little
      const fold = mode === 'fold' && !!G.sidePanel, k = fold ? 0.9 : 1, PMIN = 96, PMAX = 112;
      const top = (barH || sa.t) + 6, need = Math.round(236 * k); // the controller needs about this much height
      let sc = crisp((vw - 12 - sa.l - sa.r) / GW);
      if (top + GH * sc + need + (fold ? PMIN * sc + 10 : 0) > vh - sa.b) sc = crisp(Math.max(1, (vh - sa.b - need - top - (fold ? 10 : 0)) / (GH + (fold ? PMIN : 0))));
      w = GW * sc; h = GH * sc;
      x = dev((vw - w) / 2); y = dev(top);
      let a0 = y + h + 12;
      const a1 = vh - sa.b - 16;
      if (hudOn) G.hud.place({ x: 0, y: sa.t, w: vw, h: Math.max(16, (barH || 44) - sa.t), scale: Math.min(sc, (barH || 44) / 12) });
      if (fold) {
        const ph = Math.min(PMAX * sc, Math.max(PMIN * sc, a1 - a0 - need + 12));
        G.sidePanel.place({ x, y: y + h + 6, h: ph, scale: sc });
        a0 = y + h + 6 + Math.floor(ph / sc) * sc + 10;
      } else if (G.sidePanel) G.sidePanel.place(null);
      const ah = a1 - a0;
      const D = fold ? clamp(Math.min(ah - 60, vw * 0.4), 96, 172 * k) : clamp(Math.min(ah - 70, vw * 0.4), 96, 172), R = D * 0.38;
      // FOLD/TABLET: the controls sit low, in the thumb zone; phones keep them nearer the screen
      const cy = fold ? a0 + Math.max(0, (ah - (D + 50)) * 0.75) + D / 2 : a0 + Math.max(0, (ah - (D + 64)) * 0.42) + D / 2;
      put(dpad, sa.l + 14 + D / 2, cy, D, D);
      const ax = vw - sa.r - 16 - R * 0.62, ay = cy - R * 0.38;
      put(el('a'), ax, ay, R, R); put(el('b'), ax - R * 1.36, ay + R * 0.76, R, R);
      const py = fold ? Math.min(vh - sa.b - 16, cy + D / 2 + 14) : cy + D / 2 + 34;
      put(el('select'), vw / 2 - 42, py, 62, 22); put(el('start'), vw / 2 + 42, py, 62, 22);
      body.style.cssText = `left:0;right:0;top:${Math.round(y + h + 4)}px;bottom:0`;
      if (hits) { sizeHits(2); hits.style.left = Math.round(sa.l + 16) + 'px'; hits.style.top = ''; hits.style.bottom = Math.round(sa.b + 34) + 'px'; hits.classList.toggle('cramped', fold || vh - sa.b - 34 - 30 < py + 20); }
    } else {
      // PHONE landscape: the controls keep their size; a slim HUD row on top, the screen under it taking the whole gap
      // between the controls, and the TEAM strip (sidepanel.js) in the space left under the screen
      const col0 = clamp(vw * 0.2, 118, 210) - 8;
      let D = clamp(Math.min(col0 * 0.84, vh * 0.46), 90, 168), R = D * 0.4;
      const side = Math.max(D, R * 2.28) + 20; // room the D-pad / A+B column needs, edge margin included
      const top = sa.t + (hudOn ? HUDH + 2 : 0), STRIP = G.sidePanel ? 44 + 9 : 0; // the strip needs at least this much (plus the fan-project line)
      const s1 = Math.min((vw - sa.l - sa.r - 2 * side) / GW, (vh - top - sa.b - (STRIP ? STRIP + 6 : 0)) / GH);
      // near-square big screens (a fold's inner screen or a tablet on LANDSCAPE): the screen takes the full width and the
      // controls drop into the band under it, either side of the TEAM strip
      const s2 = STRIP ? Math.min((vw - sa.l - sa.r - 16) / GW, (vh - top - sa.b - 13 - Math.max(150, STRIP + 100)) / GH) : 0, wide = s2 > s1 * 1.2;
      const s = crisp(wide ? s2 : s1);
      w = GW * s; h = GH * s; x = dev((vw - w) / 2 + (sa.l - sa.r) / 2);
      y = dev(STRIP ? top : (vh - h) / 2 + (sa.t - sa.b) / 2);
      if (hudOn) G.hud.place({ x: 0, y: sa.t, w: vw, h: HUDH, scale: 2 });
      const b0 = y + h + 4, bh = vh - sa.b - 13 - b0; // under the screen; the fan-project line stays visible below
      let cy, lx, rx, col;
      if (wide) {
        D = clamp(Math.min(col0 * 0.84, bh - 84), 80, 168); R = D * 0.4;
        const sd = Math.max(D, R * 2.28) + 24, sw = vw - sa.l - sa.r - 2 * sd, sc = Math.min(s, bh / 40, sw / 360);
        G.sidePanel.place({ x: dev(sa.l + sd), y: b0, w: sw, h: Math.min(bh, 58 * sc), scale: sc, strip: true });
        cy = b0 + Math.max(D / 2 + 4, (bh - 40) / 2 + 4); /* thumb height, centred in the band */ lx = sa.l + sd / 2; rx = vw - sa.r - sd / 2; col = sd;
      } else {
        if (STRIP) { const sc = Math.min(s, bh / 40, w / 360); G.sidePanel.place({ x, y: b0, w, h: Math.min(bh, 58 * sc), scale: sc, strip: true }); }
        cy = STRIP ? y + h / 2 : vh * 0.5;
        lx = (sa.l + x) / 2; rx = (x + w + vw - sa.r) / 2; col = x - sa.l;
      }
      put(dpad, lx, cy, D, D);
      put(el('a'), rx + R * 0.64, cy - R * 0.42, R, R); put(el('b'), rx - R * 0.64, cy + R * 0.42, R, R);
      const py = Math.min(vh - sa.b - 20, cy + D / 2 + 28);
      put(el('select'), lx, py, 62, 22); put(el('start'), rx, py, 62, 22);
      body.style.cssText = 'display:none';
      if (hits) { const hw = sizeHits(Math.min(2, (col - 16) / (hits.width || 90))); hits.style.left = Math.round(lx - hw / 2) + 'px'; hits.style.bottom = ''; hits.style.top = Math.round(sa.t + 12) + 'px'; hits.classList.toggle('cramped', hudOn || cy - D / 2 < sa.t + 50); }
    }
    Object.assign(canvas.style, { position: 'fixed', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    if (disc) disc.style.bottom = Math.round(sa.b + 2) + 'px';
    return true;
  };

  // ---- input: every finger is tracked on its own, so B can be held (run) while steering with the D-pad ----
  const held = new Map(); // pointerId -> button name
  function set(b, on) {
    G.input && G.input.touchSet(b, on);
    if (b === 'up' || b === 'down' || b === 'left' || b === 'right') dpad.classList.toggle(b, on); else el(b).classList.toggle('on', on);
    if (on && navigator.vibrate) try { navigator.vibrate(8); } catch (e) {}
  }
  function release(id) { const b = held.get(id); if (b) set(b, false); held.delete(id); }
  function dirAt(e) {
    const r = dpad.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.1) return null; // dead zone in the middle
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  }
  function steer(e) {
    const d = dirAt(e), cur = held.get(e.pointerId);
    if (d === cur) return;
    if (cur) set(cur, false);
    if (d) { held.set(e.pointerId, d); set(d, true); } else held.delete(e.pointerId);
  }
  dpad.addEventListener('pointerdown', e => { e.preventDefault(); try { dpad.setPointerCapture(e.pointerId); } catch (x) {} steer(e); });
  dpad.addEventListener('pointermove', e => { if (held.has(e.pointerId) || e.buttons) steer(e); });
  for (const b of ['a', 'b', 'start', 'select']) {
    const e0 = el(b);
    e0.addEventListener('pointerdown', e => { e.preventDefault(); try { e0.setPointerCapture(e.pointerId); } catch (x) {} held.set(e.pointerId, b); set(b, true); });
  }
  for (const t of [dpad, ...['a', 'b', 'start', 'select'].map(el)]) {
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(ev, e => release(e.pointerId));
    t.addEventListener('contextmenu', e => e.preventDefault());
  }
  window.addEventListener('blur', () => { for (const id of [...held.keys()]) release(id); });

  // phones resize the viewport for toolbars and rotation without always firing 'resize'
  const relayout = () => G.relayout && G.relayout();
  window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
  if (window.visualViewport) visualViewport.addEventListener('resize', relayout);
  if (window.matchMedia) { const mq = matchMedia('(orientation: portrait)'); if (mq.addEventListener) mq.addEventListener('change', relayout); else if (mq.addListener) mq.addListener(relayout); }
  if (window.screen && screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => setTimeout(relayout, 50)); // folding / unfolding
})(window.G);
