# v1.3.0 browser check: no console/page errors at phone sizes while a forced shiny battle, night overworld, the new
# settings row, the Pokédex and a rematch prompt run.   python3 tools/v130browser.py [base] [shot dir]
import sys, json
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8784/'
ART = sys.argv[2] if len(sys.argv) > 2 else '/tmp/'
fails = 0
def ok(l, c, e=None):
    global fails; fails += 0 if c else 1; print(('PASS ' if c else 'FAIL ') + l + ('' if e is None else '  ' + json.dumps(e)))
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for (w, h) in [(904, 412), (412, 904)]:
        pg = br.new_page(viewport={'width': w, 'height': h}); errs = []
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        pg.goto(B + '?map=Route2&x=3&y=60'); pg.wait_for_function('window.G && G.state && G.shiny', timeout=20000); pg.wait_for_timeout(800)
        ok('%dx%d loaded with shiny/night/rematch modules' % (w, h), pg.evaluate('!!(G.shiny&&G.nightTable&&G.rematch)'))
        pg.evaluate('G.forceHour=23'); pg.wait_for_timeout(500)
        pg.screenshot(path=ART + 'v130_%dx%d_night.png' % (w, h))
        pg.evaluate("G.state.party=[new G.Mon('PIKACHU',30)]; G.forceShiny=true; G.spawnScript(G.startWildBattle('CHARIZARD',40))")
        pg.wait_for_timeout(1800); pg.screenshot(path=ART + 'v130_%dx%d_shiny.png' % (w, h))
        ok('%dx%d shiny battle running' % (w, h), pg.evaluate('G.engine.scenes[G.engine.scenes.length-1] instanceof G.BattleScene && G.engine.scenes[G.engine.scenes.length-1].b.mon(G.engine.scenes[G.engine.scenes.length-1].b.e).shiny===true'))
        pg.evaluate('G.forceShiny=undefined; G.engine.scenes.length=1; G.engine.tasks.length=0; G.scriptRunning=0; G.ow.locks=0'); pg.wait_for_timeout(300)
        pg.evaluate('G.spawnScript(G.optionsMenu())'); pg.wait_for_timeout(500)
        pg.evaluate("(()=>{const sc=G.engine.scenes[G.engine.scenes.length-1]; sc.sel=sc.rows.findIndex(o=>o.key==='nightMons'); sc.follow&&sc.follow();})()"); pg.wait_for_timeout(400)
        pg.screenshot(path=ART + 'v130_%dx%d_settings.png' % (w, h))
        ok('%dx%d NIGHT POKéMON row exists' % (w, h), pg.evaluate("G.qol.OPTS.some(o=>o.key==='nightMons')"))
        pg.evaluate('G.engine.scenes.length=1; G.engine.tasks.length=0; G.scriptRunning=0; G.ow.locks=0')
        pg.evaluate("G.state.dex.shiny.PIKACHU=true; G.dexCaught('PIKACHU'); G.spawnScript(G.pokedex?G.pokedex():G.pokedexMenu())"); pg.wait_for_timeout(600)
        pg.screenshot(path=ART + 'v130_%dx%d_dex.png' % (w, h))
        pg.evaluate('G.engine.scenes.length=1; G.engine.tasks.length=0; G.scriptRunning=0; G.ow.locks=0')
        pg.evaluate("G.setFlag('EVENT_BEAT_BROCK'); G.setFlag('EVENT_BEAT_CHAMPION_RIVAL'); G.spawnScript(G.rematch.run(G.rematch.LEADERS.PEWTERGYM_BROCK, null))"); pg.wait_for_timeout(900)
        pg.screenshot(path=ART + 'v130_%dx%d_rematch.png' % (w, h))
        ok('%dx%d no console or page errors' % (w, h), not errs, errs[:4])
        pg.close()
    br.close()
print('FAILED %d' % fails if fails else 'all passed'); sys.exit(1 if fails else 0)
