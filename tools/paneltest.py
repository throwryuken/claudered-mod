# FOLD/TABLET side panel checks in a real browser (Playwright + Chrome): TEAM tab tap -> the POKéMON's menu on the top screen
# (exploring, party screen already open, in battle), press-and-drag reorder with touch and mouse, a short tap is not a drag,
# party order survives save/load, drag is blocked in battle, phone layout has no panel.
#   python3 -m http.server 8765 &   then   python3 tools/paneltest.py [base] [shot dir]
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
TOP = "(()=>{const s=G.engine.scenes,t=s[s.length-1];return t?(t.menu?'menu:'+t.menu.kind:t.constructor.name):'-'})()"
SCN = "G.engine.scenes.map(s=>s.constructor.name+(s.items?'['+s.items.join('|')+']':''))"
def adv(pg, want, n=60):
    for i in range(n):
        if pg.evaluate(TOP) == want: return True
        if pg.evaluate("(()=>{const t=G.engine.top();return !!(t&&t.box&&t.box.lines)})()"): pg.evaluate("G.input.touchSet('a',true),setTimeout(()=>G.input.touchSet('a',false),80)")
        time.sleep(0.25)
    return pg.evaluate(TOP) == want
def press(pg, b): pg.evaluate("(b)=>{G.input.touchSet(b,true);setTimeout(()=>G.input.touchSet(b,false),80)}", b); time.sleep(0.35)
def slot_xy(pg, i):  # CSS centre of TEAM slot i
    return pg.evaluate("(i)=>{const c=document.getElementById('side-panel').getBoundingClientRect(),k=c.width/320,s=G.sidePanel.state.slots[i];return [c.left+(s[0]+s[2]/2)*k,c.top+(s[1]+s[3]/2)*k]}", i)
def tap(pg, i): x, y = slot_xy(pg, i); pg.touchscreen.tap(x, y); time.sleep(0.5)
def touch_drag(pg, i, j, shot=None):
    cdp = pg.context.new_cdp_session(pg); (x0, y0), (x1, y1) = slot_xy(pg, i), slot_xy(pg, j)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y0}]})
    for k in range(1, 9):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / 8, 'y': y0 + (y1 - y0) * k / 8}]}); time.sleep(0.03)
    time.sleep(0.2)
    if shot: pg.screenshot(path=shot)
    lifted = pg.evaluate("!!(G.sidePanel.state.drag&&G.sidePanel.state.drag.moved)")
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); time.sleep(0.4)
    return lifted
order = lambda pg: pg.evaluate("G.state.party.map(m=>m.species)")
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--headless=new'])
    ctx = br.new_context(is_mobile=True, has_touch=True, viewport={'width': 928, 'height': 1080}, device_scale_factor=2); pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(B + OW); time.sleep(4)
    pg.evaluate("(()=>{const P=G.state.party;P.length=0;for(const [sp,lv] of [['PIKACHU',30],['CHARMELEON',28],['PIDGEOTTO',25],['GEODUDE',22]])P.push(new G.Mon(sp,lv));P[3].hp=0;G.sidePanel.refresh()})()")
    time.sleep(0.4)
    # HUD row in place of the site bar: same height, game screen not moved, bar hidden
    h = pg.evaluate("(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)]};return {hud:r('#hud-row'),screen:r('#screen'),bar:getComputedStyle(document.getElementById('lsbar')).display,on:G.hud.state.on}})()")
    ok('fold: HUD row replaces the site bar (bar hidden, HUD <= 44 px tall, game screen still at y50)', h['on'] and h['bar'] == 'none' and h['hud'][3] <= 44 and h['screen'][1] == 50, h)
    pg.evaluate("(()=>{const S=G.state;S.money=12345;S.badges=['BOULDERBADGE','CASCADEBADGE'];S.dex.seen.PIKACHU=1;S.dex.seen.PIDGEY=1;S.dex.caught.PIKACHU=1;S.playTime=3600*75;G.hud.draw()})()")
    ok('HUD place name', pg.evaluate("G.hud.placeName('ViridianCity')+'|'+G.hud.placeName('Route22')+'|'+G.hud.placeName('RedsHouse1F')") == 'VIRIDIAN CITY|ROUTE 22|REDS HOUSE 1F')
    pg.evaluate("(()=>{G.state.everSaved=true;G.state.options.autosave=true;G.ow.load('Route1',10,30,'up');G.ow.load('PalletTown',5,6,'down')})()"); time.sleep(1.2)
    ok('autosave on entering a town flashes SAVED in the HUD', pg.evaluate("G.hud.state.flash>0"))
    pg.screenshot(path=ART + 'fold_hud_saved.png')
    ok('SETTINGS keeps the links (GET UPDATES / GUIDES / CONTACT / GITHUB)', pg.evaluate("G.qol.OPTS.filter(o=>o.link).map(o=>o.link).join(',')") == 'updates,guides,mail,github')
    pg.evaluate("G.pageBar_open('updates')"); time.sleep(0.3)
    ok('GET UPDATES opens the sign-up box', pg.evaluate("getComputedStyle(document.getElementById('lsbar')).display!=='none'&&document.getElementById('lsbar').classList.contains('open')"))
    pg.evaluate("document.getElementById('lsbar').classList.remove('open')"); time.sleep(0.2)
    ok('fold: panel on, TEAM tab', pg.evaluate("G.sidePanel.state.on&&G.sidePanel.state.tab==='TEAM'"))
    # 1) exploring: tap CHARMELEON -> party screen with it selected and its submenu open
    tap(pg, 1); time.sleep(0.4)
    sc = pg.evaluate(SCN)
    ok('tap (exploring) opens the party screen on that POKéMON', 'PartyScreen' in ''.join(sc) and pg.evaluate("G.engine.scenes.find(s=>s instanceof G.PartyScreen).sel") == 1, sc)
    ok('... with its submenu (SUMMARY / SWITCH / CANCEL)', 'SUMMARY|SWITCH|CANCEL' in ''.join(sc), sc)
    pg.screenshot(path=ART + 'fold_panel_tap_menu.png')
    press(pg, 'b')  # close the submenu, party screen stays open
    ok('B closes the submenu, party screen stays', pg.evaluate(TOP) == 'PartyScreen', pg.evaluate(SCN))
    # 2) party screen already open: tap PIDGEOTTO -> selected + submenu
    tap(pg, 2); time.sleep(0.3)
    ok('party screen open: tap selects that POKéMON and opens its submenu', pg.evaluate("G.engine.scenes.find(s=>s instanceof G.PartyScreen).sel") == 2 and 'SUMMARY|SWITCH|CANCEL' in ''.join(pg.evaluate(SCN)))
    press(pg, 'b')
    # drag while the party screen waits: reorder shows on the top screen too
    before = order(pg)
    lifted = touch_drag(pg, 2, 0)
    ok('touch drag (party screen open): tile lifts', lifted)
    ok('touch drag PIDGEOTTO onto slot 1 reorders', order(pg) == ['PIDGEOTTO', 'PIKACHU', 'CHARMELEON', 'GEODUDE'], [before, order(pg)])
    press(pg, 'b'); time.sleep(0.3)
    ok('back on the overworld', pg.evaluate("G.engine.top() instanceof G.Overworld"), pg.evaluate(SCN))
    # 3) exploring drag with a screenshot mid-drag (touch), then mouse drag
    lifted = touch_drag(pg, 3, 1, ART + 'fold_panel_drag.png')
    ok('touch drag (exploring) moves GEODUDE to slot 2', lifted and order(pg) == ['PIDGEOTTO', 'GEODUDE', 'PIKACHU', 'CHARMELEON'], order(pg))
    (x0, y0), (x1, y1) = slot_xy(pg, 0), slot_xy(pg, 3)
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x1, y1, steps=8); pg.mouse.up(); time.sleep(0.4)
    ok('mouse drag moves the lead to slot 4', order(pg) == ['GEODUDE', 'PIKACHU', 'CHARMELEON', 'PIDGEOTTO'], order(pg))
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 3, y0 + 2); pg.mouse.up(); time.sleep(0.5)
    ok('a short press with a little wobble is a tap (menu opens, order unchanged)', order(pg) == ['GEODUDE', 'PIKACHU', 'CHARMELEON', 'PIDGEOTTO'] and 'PartyScreen' in ''.join(pg.evaluate(SCN)))
    press(pg, 'b'); press(pg, 'b'); time.sleep(0.3)
    # save/load keeps the order and the same POKéMON objects' data
    r = pg.evaluate("(()=>{G.saveGame();const st=G.loadSave();return [st.party.map(m=>m.species),st.party.map(m=>m.hp),G.state.party.map(m=>m.hp)]})()")
    ok('save/load keeps the new order and HP', r[0] == order(pg) and r[1] == r[2], r)
    # 4) battle: BATTLE tab auto, TEAM tap opens the PKMN menu on that POKéMON; drag blocked; SHIFT costs the turn
    pg.evaluate("G.spawnScript(G.startWildBattle('GYARADOS',22),'t')"); time.sleep(1.2)
    ok('battle: action menu', adv(pg, 'menu:action'))
    pg.evaluate("G.sidePanel.select('TEAM')"); time.sleep(0.2)
    pre = order(pg); lifted = touch_drag(pg, 2, 0)
    ok('battle: drag is blocked (no lift, order unchanged, note shown)', not lifted and order(pg) == pre, pg.evaluate("G.sidePanel.state.note"))
    t0 = pg.evaluate("(()=>{const b=G.engine.scenes.find(s=>s instanceof G.BattleScene).b;return [b.turn,b.p.idx]})()")
    tgt = 2 if t0[1] != 2 else 3
    tap(pg, tgt); time.sleep(0.5)
    sc = pg.evaluate(SCN)
    ok('battle: tap opens the battle PKMN menu on that POKéMON (SHIFT / SUMMARY / CANCEL)', 'SHIFT|SUMMARY|CANCEL' in ''.join(sc) and pg.evaluate("G.engine.scenes.find(s=>s instanceof G.PartyScreen).sel") == tgt, sc)
    pg.screenshot(path=ART + 'fold_panel_tap_menu_battle.png')
    press(pg, 'a')  # SHIFT
    TS = "(()=>{const b=G.engine.scenes.find(s=>s instanceof G.BattleScene).b;return [b.turn,b.p.idx]})()"
    for k in range(40):  # the switch plays out, the foe moves, then the next turn's menu
        t1 = pg.evaluate(TS)
        if t1[0] > t0[0] and pg.evaluate(TOP) == 'menu:action': break
        adv(pg, 'menu:action', 2)
    ok('battle: SHIFT from the panel menu switches and costs the turn', t1[0] == t0[0] + 1 and t1[1] == tgt, [t0, t1])
    ok('no page errors', not errs, errs)
    ctx.close()
    # PHONE landscape: HUD row on top, screen the same size as before (width-bound), TEAM strip under it, no overlaps
    BEFORE = {(915, 412): [581, 327], (844, 390): [492, 277], (740, 360): [465, 261]}  # measured on 6887d7e at DPR 2.6
    for (vw, vh), size in BEFORE.items():
        ctx = br.new_context(is_mobile=True, has_touch=True, viewport={'width': vw, 'height': vh}, device_scale_factor=2.6); pg = ctx.new_page()
        pg.goto(B + OW); time.sleep(3.5)
        pg.evaluate("(()=>{const P=G.state.party;P.length=0;for(const [sp,lv] of [['PIKACHU',30],['CHARMELEON',28],['PIDGEOTTO',25],['GEODUDE',22]])P.push(new G.Mon(sp,lv));G.sidePanel.refresh()})()"); time.sleep(0.3)
        R = pg.evaluate("(()=>{const r=q=>{const e=document.querySelector(q);if(!e||e.hidden)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]};return {hud:r('#hud-row'),screen:r('#screen'),strip:r('#side-panel'),c:['#dpad','[data-btn=a]','[data-btn=b]','[data-btn=select]','[data-btn=start]'].map(r),bar:getComputedStyle(document.getElementById('lsbar')).display}})()")
        sc = R['screen']; st = R['strip']
        over = lambda a, b: a and b and a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
        ok('phone %dx%d: HUD row on, icon pill gone' % (vw, vh), R['hud'] and R['bar'] == 'none', R['bar'])
        ok('phone %dx%d: game screen keeps its size %s' % (vw, vh, size), abs(round(sc[2] - sc[0]) - size[0]) <= 1 and abs(round(sc[3] - sc[1]) - size[1]) <= 1, [round(sc[2] - sc[0]), round(sc[3] - sc[1])])
        ok('phone %dx%d: TEAM strip under the screen, >= 44 px tall, no overlap with screen/controls' % (vw, vh), st and st[1] >= sc[3] and st[3] - st[1] >= 43.5 and not any(over(st, c) for c in R['c'] + [R['hud']]), [st, R['c']])
        if (vw, vh) == (740, 360):
            tap(pg, 1); time.sleep(0.4)
            ok('phone 740x360: strip tap opens the party menu on that POKéMON', 'SUMMARY|SWITCH|CANCEL' in ''.join(pg.evaluate(SCN)) and pg.evaluate("G.engine.scenes.find(s=>s instanceof G.PartyScreen).sel") == 1)
            press(pg, 'b'); press(pg, 'b'); time.sleep(0.3)
            lifted = touch_drag(pg, 2, 0, ART + 'phone_strip_drag.png')
            ok('phone 740x360: drag reorders', lifted and order(pg) == ['PIDGEOTTO', 'PIKACHU', 'CHARMELEON', 'GEODUDE'], order(pg))
            pg.screenshot(path=ART + 'phone_landscape_exploring.png')
            pg.evaluate("G.spawnScript(G.startWildBattle('GYARADOS',22),'t')"); time.sleep(1.2); adv(pg, 'menu:action')
            pre = order(pg); lifted = touch_drag(pg, 2, 0)
            ok('phone battle: drag blocked, tap opens the PKMN menu', not lifted and order(pg) == pre)
            tap(pg, 2); time.sleep(0.4)
            ok('phone battle: tap -> SHIFT / SUMMARY / CANCEL', 'SHIFT|SUMMARY|CANCEL' in ''.join(pg.evaluate(SCN)))
            pg.screenshot(path=ART + 'phone_landscape_battle.png')
        ctx.close()
    br.close()
print(('%d FAILED of %d' % (fails, n)) if fails else 'all %d passed' % n)
sys.exit(1 if fails else 0)
