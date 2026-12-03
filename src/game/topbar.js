// Page chrome around the game. Layout only: the engine asks G.pageBar.inset() on
// resize. Promotional Levy St. signup, hit-counter pings, and outbound service
// links were removed; local saves are unchanged. When a full-width bar would cost
// the canvas an integer scale step (phones on their side, fullscreen 1080p), it
// shrinks to a floating pill over the corner instead.
(function (G) {
  'use strict';
  if (typeof document === 'undefined' || !document.getElementById) return;
  const BAR_H = 44;
  const bar = document.getElementById('lsbar'); if (!bar) return;

  // the mark + wordmark from the same alpha masks the intro draws (no outbound link)
  const L = G.LEVY_LOGO, cv = document.getElementById('ls-logo');
  if (L && cv && cv.getContext) {
    const mh = L.mark.length, mw = L.mark[0].length, wh = L.word.length, ww = L.word[0].length, gap = 10;
    cv.width = mw + gap + ww; cv.height = Math.max(mh, wh);
    const ctx = cv.getContext('2d'), img = ctx.createImageData(cv.width, cv.height);
    const plot = (rows, ox, oy) => rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) {
      const a = +r[x]; if (!a) continue; const i = ((oy + y) * cv.width + ox + x) * 4;
      img.data[i] = 243; img.data[i + 1] = 240; img.data[i + 2] = 233; img.data[i + 3] = Math.round(a * 255 / 9);
    } });
    plot(L.mark, 0, (cv.height - mh) >> 1); plot(L.word, mw + gap, (cv.height - wh) >> 1);
    ctx.putImageData(img, 0, 0);
  }

  G.pageBar = {
    // height the bar takes from the game area (0 when it floats as a pill)
    inset() {
      const W = G.gfx.W, H = G.gfx.H, iw = window.innerWidth, ih = window.innerHeight;
      const fit = h => Math.max(1, Math.floor(Math.min(iw / W, h / H)));
      const pill = fit(ih - BAR_H) < fit(ih);
      bar.classList.toggle('pill', pill);
      bar.classList.toggle('compact', pill || iw < 760);
      document.body.classList.toggle('has-bar', !pill);
      return pill ? 0 : BAR_H;
    },
    // touch layouts pick the shape themselves: 'bar' (compact, across the top) or 'pill' (floating in the corner)
    touchMode(m) {
      bar.classList.toggle('pill', m === 'pill'); bar.classList.add('compact');
      bar.classList.toggle('hud-off', m === 'hud'); // FOLD/TABLET: the game HUD row takes this spot
      if (m === 'hud') return BAR_H;
      document.body.classList.remove('has-bar');
      return m === 'pill' ? 0 : BAR_H;
    },
  };
})(window.G);
