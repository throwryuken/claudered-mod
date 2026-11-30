# Live rotation / fold checks in one page session (AUTO layout): every resize re-lays out the info row, team strip / panel,
# controls and the screen (whole device pixels when cheap), with no overlaps or stale sizes, also mid-battle and with menus
# open; a drag that is in flight when the screen rotates is cancelled.   python3 tools/rotatetest.py [base] [shot dir]
import sys, time, json
from playwright.sync_api import sync_playwright
B = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
ART = sys.argv[2] if len(sys.argv) > 2 else '/tmp/'
OW = '?map=PalletTown&mon=PIKACHU&plv=30&moves=THUNDERBOLT,QUICK_ATTACK,THUNDER_WAVE,SLAM'
fails = 0; n = 0
def ok(label, cond, extra=None):
    global fails, n
    n += 1; fails += 0 if cond else 1
    print(('PASS ' if cond else 'FAIL ') + label + ('' if extra is None else '  (' + json.dumps(extra) + ')'))
STATE = """(()=>{const r=q=>{const e=document.querySelector(q);if(!e||e.hidden)return null;const b=e.getBoundingClientRect();return b.width&&b.height?[b.left,b.top,b.right,b.bottom]:null};
 const c=document.getElementById('screen').getBoundingClientRect();
 return {vw:innerWidth,vh:innerHeight,mode:G.touchLayout(innerWidth,innerHeight),pad:document.getElementById('pad').className,screen:[c.left,c.top,c.right,c.bottom],
  dev:c.width/320*devicePixelRatio,hud:r('#hud-row'),panel:r('#side-panel'),strip:G.sidePanel.state.strip,
  ctl:['#dpad','[data-btn=a]','[data-btn=b]','[data-btn=select]','[data-btn=start]'].map(r),drag:!!G.sidePanel.state.drag}})()"""
over = lambda a, b: a and b and a[0] < b[2] - 0.5 and b[0] < a[2] - 0.5 and a[1] < b[3] - 0.5 and b[1] < a[3] - 0.5
inside = lambda a, vw, vh: a and a[0] >= -0.5 and a[1] >= -0.5 and a[2] <= vw + 0.5 and a[3] <= vh + 0.5
def check(pg, tag):
    s = pg.evaluate(STATE); vw, vh = s['vw'], s['vh']
    want = 'fold' if (max(vw, vh) / min(vw, vh) < 1.5 or min(vw, vh) >= 600) else 'phone'
    boxes = [s['screen'], s['hud'], s['panel']] + s['ctl']
    good = (s['mode'] == want and s['hud'] is not None if (want == 'fold' or vw > vh) else True)
    ok(tag + ': layout %s, everything on screen, no overlaps' % s['mode'],
       s['mode'] == want and all(inside(b, vw, vh) for b in boxes if b) and s['ctl'][0] and
       not any(over(a, b) for i, a in enumerate(boxes) for b in boxes[i + 1:]) and
       (s['panel'] is not None) == (want == 'fold' or vw > vh) and (s['hud'] is not None) == (want == 'fold' or vw > vh), s)
    return s
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--headless=new'])
    for dev, seq, dpr in [('phone412', [(412, 915), (915, 412), (412, 915), (915, 412)], 2.6),
                          ('phone390', [(390, 844), (844, 390), (390, 844)], 3),
                          ('fold', [(344, 882), (882, 344), (928, 1080), (344, 882), (928, 1080), (1080, 928), (928, 1080)], 2.6)]:
        ctx = br.new_context(is_mobile=True, has_touch=True, viewport={'width': seq[0][0], 'height': seq[0][1]}, device_scale_factor=dpr); pg = ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(B + OW); time.sleep(3.5)
        pg.evaluate("(()=>{const P=G.state.party;P.length=0;for(const [sp,lv] of [['PIKACHU',30],['CHARMELEON',28],['PIDGEOTTO',25]])P.push(new G.Mon(sp,lv));G.sidePanel.refresh()})()")
        boot = pg.evaluate("G.engine.scenes.length+':'+(performance.timeOrigin|0)")
        check(pg, '%s %dx%d start' % (dev, *seq[0]))
        for k, (w, h) in enumerate(seq[1:]):
            if k == 1: pg.evaluate("G.spawnScript(G.startWildBattle('GYARADOS',22),'t')"); time.sleep(1.5)  # mid-battle from here on
            if k == 2 and dev != 'fold': pg.evaluate("G.spawnScript(G.partyScreen({}),'p')"); time.sleep(0.4)  # a menu open
            pg.set_viewport_size({'width': w, 'height': h}); time.sleep(0.6)
            s = check(pg, '%s -> %dx%d%s' % (dev, w, h, ' (battle)' if k >= 1 else ''))
            pg.screenshot(path=ART + 'rotate_%s_%d_%dx%d.png' % (dev, k + 1, w, h))
        ok(dev + ': same page session (no reload), no page errors', pg.evaluate("G.engine.scenes.length+':'+(performance.timeOrigin|0)").split(':')[1] == boot.split(':')[1] and not errs, errs)
        ctx.close()
    # a drag in flight when the screen rotates is cancelled (no reorder on release)
    ctx = br.new_context(is_mobile=True, has_touch=True, viewport={'width': 928, 'height': 1080}, device_scale_factor=2.6); pg = ctx.new_page()
    pg.goto(B + OW); time.sleep(3.5)
    pg.evaluate("(()=>{const P=G.state.party;P.length=0;for(const [sp,lv] of [['PIKACHU',30],['CHARMELEON',28],['PIDGEOTTO',25]])P.push(new G.Mon(sp,lv));G.sidePanel.refresh()})()")
    xy = lambda i: pg.evaluate("(i)=>{const c=document.getElementById('side-panel').getBoundingClientRect(),k=c.width/document.getElementById('side-panel').width,s=G.sidePanel.state.slots[i];return [c.left+(s[0]+s[2]/2)*k,c.top+(s[1]+s[3]/2)*k]}", i)
    cdp = pg.context.new_cdp_session(pg); (x0, y0), (x1, y1) = xy(2), xy(0)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, 6): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / 5, 'y': y0}]}); time.sleep(0.03)
    lifted = pg.evaluate("!!(G.sidePanel.state.drag&&G.sidePanel.state.drag.moved)")
    pg.set_viewport_size({'width': 882, 'height': 344}); time.sleep(0.6)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(0.4)
    ok('rotating mid-drag cancels the drag (no reorder, no stuck tile)', lifted and not pg.evaluate("!!G.sidePanel.state.drag") and pg.evaluate("G.state.party.map(m=>m.species).join()") == 'PIKACHU,CHARMELEON,PIDGEOTTO', pg.evaluate("G.state.party.map(m=>m.species).join()"))
    ctx.close(); br.close()
print(('%d FAILED of %d' % (fails, n)) if fails else 'all %d passed' % n)
sys.exit(1 if fails else 0)
