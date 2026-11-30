#!/usr/bin/env python3
"""Headless Chromium checks against the exact bundled asset folder the APK ships.

No real device or emulator. Fail-closed /api, lounge, analytics, and similar
network 404s are ignored. Requires: node android/prepare-web.js first.
"""
from __future__ import annotations

import http.server
import json
import os
import socketserver
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "android/app/src/main/assets"
OUT = ROOT / "outputs/test-report"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")

IGNORE = (
    "/api/",
    "/hits",
    "/hit",
    "lounge",
    "cloudsave",
    "newsletter",
    "analytics",
    "cf-beacon",
    "cloudflareinsights",
)

# Python's test server returns 501 for POST and 404 for missing /api paths.
# Chrome console text for those often omits the URL, so also ignore those status phrases.
IGNORE_STATUS_PHRASES = (
    "501 (unsupported method",
    "404 (file not found)",
    "403 (forbidden)",
)

VIEWPORTS = [
    # CSS px. Fold numbers follow the Z Fold 6 physical sizes at DPR 2.625.
    {"name": "phone_landscape_844x390", "width": 844, "height": 390, "dpr": 2},
    {"name": "fold_cover_landscape_882x344", "width": 882, "height": 344, "dpr": 2.625},
    {"name": "fold_inner_823x707", "width": 823, "height": 707, "dpr": 2.625},
]

BACK_CHECK = """
async () => {
  if (typeof window.__throwryukenBack !== 'function') return { sawB: false, reason: 'bridge missing' };
  window.__throwryukenBack();
  const start = Date.now();
  while (Date.now() - start < 800) {
    const inp = window.G && G.input;
    if (inp && (inp.down.b || inp.pressed.b || inp.held.b > 0)) {
      return { sawB: true, down: !!inp.down.b, pressed: !!inp.pressed.b, held: inp.held.b };
    }
    await new Promise(r => setTimeout(r, 16));
  }
  const inp = window.G && G.input;
  return { sawB: false, down: !!(inp && inp.down.b), pressed: !!(inp && inp.pressed.b), held: inp ? inp.held.b : 0 };
}
"""

BOOT_CHECK = """
() => ({
  title: document.title,
  hasG: typeof G !== 'undefined',
  hasInput: !!(window.G && G.input),
  hasBridge: typeof window.__throwryukenBack === 'function',
  scenes: (window.G && G.engine && G.engine.scenes)
    ? G.engine.scenes.map(s => (s.constructor && s.constructor.name) || '?')
    : [],
  canvas: !!document.getElementById('screen')
})
"""


def ignored(text: str) -> bool:
    t = (text or "").lower()
    if any(s in t for s in IGNORE):
        return True
    return any(s in t for s in IGNORE_STATUS_PHRASES)

def unexpected_failed_url(url: str) -> bool:
    u = (url or "").lower()
    if ignored(u):
        return False
    # Same-origin document, scripts, icons, and the back-bridge must load.
    return True


class AssetHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ASSETS), **kwargs)

    def log_message(self, fmt, *args):
        pass


def start_server():
    httpd = socketserver.TCPServer(("127.0.0.1", 0), AssetHandler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


def main() -> int:
    if not (ASSETS / "index.html").is_file():
        print("Missing bundled assets. Run: node android/prepare-web.js", file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    httpd = start_server()
    port = httpd.server_address[1]
    url = f"http://127.0.0.1:{port}/index.html"
    print("serving", url)

    report = {"url": url, "ok": True, "results": []}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-dev-shm-usage"])
        for vp in VIEWPORTS:
            print("viewport", vp["name"])
            rec = {"label": vp["name"]}
            fails = []
            console_err = []
            page_err = []
            bad_res = []
            ctx = browser.new_context(
                viewport={"width": vp["width"], "height": vp["height"]},
                device_scale_factor=vp["dpr"],
                is_mobile=True,
                has_touch=True,
                ignore_https_errors=True,
            )
            page = ctx.new_page()
            page.on("console", lambda msg, rec_logs=console_err: rec_logs.append(
                {"type": msg.type, "text": msg.text}
            ) if msg.type in ("error", "warning") and not ignored(msg.text) else None)
            page.on("pageerror", lambda exc, rec_logs=page_err: rec_logs.append(str(exc)))
            page.on("response", lambda res, bag=bad_res: bag.append(res.url) if res.status >= 400 and unexpected_failed_url(res.url) else None)
            try:
                page.goto(url, wait_until="load", timeout=30000)
                page.wait_for_function("() => window.G && G.input && G.engine", timeout=15000)
                page.wait_for_timeout(800)
                boot = page.evaluate(BOOT_CHECK)
                rec["boot"] = boot
                if boot.get("title") != "POKéMON THROWRYUKEN EDITION":
                    fails.append("title=" + str(boot.get("title")))
                if not boot.get("hasG") or not boot.get("hasInput"):
                    fails.append("game did not boot")
                if not boot.get("hasBridge"):
                    fails.append("back bridge missing")
                page.evaluate(f"localStorage.setItem('apk_smoke', 'ok-{vp['name']}')")
                # First Back->B may only unlock audio during the Levy St. intro; a second skips to the title.
                back = page.evaluate(BACK_CHECK)
                rec["back"] = back
                if not back.get("sawB"):
                    fails.append("Back->B did not set G.input b: " + json.dumps(back))
                page.wait_for_timeout(80)
                page.evaluate(BACK_CHECK)
                page.wait_for_function(
                    """() => {
                      const scenes = window.G && G.engine && G.engine.scenes;
                      return !!(scenes && scenes.some(s => (s.constructor && s.constructor.name) === 'Title'));
                    }""",
                    timeout=15000,
                )
                page.wait_for_timeout(1200)
                rec["scenes_after_skip"] = page.evaluate(BOOT_CHECK)["scenes"]
                png = OUT / f"{vp['name']}.png"
                page.screenshot(path=str(png), full_page=False)
                rec["screenshot"] = str(png)
                if bad_res:
                    fails.append("unexpected HTTP errors: " + "; ".join(bad_res))
                page.reload(wait_until="load", timeout=30000)
                page.wait_for_timeout(1000)
                persisted = page.evaluate("() => localStorage.getItem('apk_smoke')")
                rec["persisted"] = persisted
                if persisted != f"ok-{vp['name']}":
                    fails.append("localStorage did not survive reload: " + str(persisted))
            except Exception as e:
                fails.append(str(e))
                rec["error"] = str(e)
            finally:
                ctx.close()
            rec["page_errors"] = page_err
            rec["console_errors"] = console_err
            if page_err:
                fails.append("page exceptions: " + "; ".join(page_err))
            if console_err:
                fails.append("console: " + "; ".join(c["text"] for c in console_err))
            rec["fail"] = fails
            if fails:
                report["ok"] = False
                print("  FAIL", " | ".join(fails))
            else:
                print("  PASS  B=", json.dumps(back), " scenes=", boot.get("scenes"), " shot=", png)
            report["results"].append(rec)
        browser.close()
    httpd.shutdown()
    path = OUT / "smoke-report.json"
    path.write_text(json.dumps(report, indent=2))
    print("ALL PASS" if report["ok"] else "SOME FAILURES", "report:", path)
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
