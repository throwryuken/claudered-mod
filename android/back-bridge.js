// Android WebView shell helper. Packaged next to the built game; not part of the web source.
// Hardware/gesture Back dispatches Escape, which src/core/input.js KEYMAP maps to B
// (Escape, Backspace, KeyX, KeyK). If a WebView KeyboardEvent drops `code`, fall back
// to G.input.touchSet('b'), the same hook the on-screen B button uses.
(function () {
  if (window.__throwryukenBack) return;
  window.__throwryukenBack = function () {
    var keyed = false;
    function fire(type) {
      var ev = new KeyboardEvent(type, {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true,
        composed: true
      });
      if (ev.code !== 'Escape') {
        try { Object.defineProperty(ev, 'code', { value: 'Escape' }); } catch (e) {}
      }
      if (ev.code === 'Escape') keyed = true;
      document.dispatchEvent(ev);
    }
    fire('keydown');
    setTimeout(function () {
      fire('keyup');
      if (!keyed && window.G && G.input && G.input.touchSet) {
        G.input.touchSet('b', true);
        setTimeout(function () { G.input.touchSet('b', false); }, 50);
      }
    }, 40);
  };
})();
