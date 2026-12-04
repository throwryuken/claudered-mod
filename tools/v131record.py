# Record forced-shiny intro WebMs at desktop 1280x720 and phone 412x904, plus a nameplate still.
#   python3 tools/v131record.py [base] [out-dir]
import os, sys, time, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8784/'
ART = Path(sys.argv[2] if len(sys.argv) > 2 else '/workspace/pkmn-v131/shots')
ART.mkdir(parents=True, exist_ok=True)

def boot(pg):
    pg.goto(B + '?map=Route2&x=3&y=60', wait_until='domcontentloaded')
    pg.wait_for_function("window.G && G.state && G.shiny && typeof G.BattleScene === 'function'", timeout=20000)
    pg.wait_for_timeout(400)
    pg.evaluate("""() => {
      G.state.party = [new G.Mon('MEWTWO', 70)];
      G.state.options.battleAnim = true;
      G.forceShiny = true;
      G.qol && G.qol.set('battleSpeed', 1);
      G.spawnScript(G.startWildBattle('PIDGEY', 5));
    }""")

def wait_intro(pg, ms=3500):
    # wait until the enemy nameplate is up and the burst has had time to play
    pg.wait_for_function("""() => {
      const sc = G.engine.scenes[G.engine.scenes.length-1];
      return sc instanceof G.BattleScene && sc.boxes && sc.boxes.e;
    }""", timeout=15000)
    pg.wait_for_timeout(ms)

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for (w, h, name) in [(1280, 720, 'intro_1280x720'), (412, 904, 'intro_412x904')]:
        tmp = ART / ('_rec_' + name)
        if tmp.exists(): shutil.rmtree(tmp)
        tmp.mkdir()
        ctx = br.new_context(viewport={'width': w, 'height': h}, record_video_dir=str(tmp), record_video_size={'width': w, 'height': h})
        pg = ctx.new_page()
        boot(pg)
        wait_intro(pg, 2800)
        # still of the nameplate from the desktop pass
        if name == 'intro_1280x720':
            pg.screenshot(path=str(ART / 'nameplate.png'))
        vid = pg.video
        pg.close()
        ctx.close()  # finalizes the webm
        # find the recorded file and move it
        files = list(tmp.glob('*.webm'))
        if not files:
            raise SystemExit('no webm for ' + name)
        dest = ART / (name + '.webm')
        shutil.move(str(files[0]), str(dest))
        shutil.rmtree(tmp, ignore_errors=True)
        print('wrote', dest, dest.stat().st_size)
    br.close()
print('ok')
