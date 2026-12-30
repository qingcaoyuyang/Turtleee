#!/usr/bin/env python3
"""回归测试（需要 playwright + chromium）。用法：python3 tests.py [real|flow|records|preview|fps ...]，不带参数 = 全跑。
环境变量 GAME=要测的 html，OUT=截图目录，BROWSER=chromium|firefox|webkit，SLOW=判定窗口放宽倍数"""
import asyncio, os, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.abspath(os.environ.get('GAME', os.path.join(HERE, '..', 'index.html')))
OUT = os.environ.get('OUT', os.path.join(HERE, 'shots')); os.makedirs(OUT, exist_ok=True)
BR = os.environ.get('BROWSER', 'chromium'); URL = 'file://' + GAME
PREF, REC = 'mengshou_stack_prefs_v1', 'mengshou_stack_records_v1'
JS_SET = """()=>{const D=window.__dbg,G=D.G,solve=w=>{let lo=0,hi=.5;for(let i=0;i<40;i++){const m=(lo+hi)/2;(D.widthAt(m)<w)?lo=m:hi=m}return (lo+hi)/2};
 window.__drop=r=>{if(D.mutationMode())G.active.mutW=D.topT().w*r;else G.phase=Math.floor(G.phase)+solve(D.topT().w*r);G.lastUpdate=performance.now();D.dropNow(performance.now())}}"""
READY = "()=>{const G=__dbg.G;return G.state==='aim'&&!!G.active&&G.active.ready}"

async def page(p, size, **kw):
    launch = {'executable_path': os.environ['CHROME']} if os.environ.get('CHROME') else {}
    b = await getattr(p, BR).launch(**launch); w, h = size
    c = await b.new_context(viewport={'width': w, 'height': h}, **kw); g = await c.new_page(); L = []
    g.on('pageerror', lambda e: L.append('PE ' + str(e)[:300])); g.on('console', lambda m: L.append('CE ' + m.text[:300]) if m.type == 'error' else None)
    return b, g, L
async def until(g, js, ms=20000):
    try: await g.wait_for_function(js, timeout=ms); return True
    except Exception: return False

async def real(p):
    """不用调试钩子：看屏幕上的宽度百分比，用真实触摸 / 鼠标 / 空格落子"""
    for name, size, kw in (('手机触摸', (390, 844), {'has_touch': True, 'device_scale_factor': 2}), ('电脑鼠标', (1366, 680), {}), ('电脑空格键', (1366, 680), {})):
        b, g, L = await page(p, size, **kw)
        await g.goto(URL + '?offline=1'); await g.wait_for_timeout(700)
        await (g.tap('#btnStart') if 'has_touch' in kw else g.click('#btnStart'))
        box = await g.locator('#game').bounding_box(); x, y = box['x'] + box['width'] * .5, box['y'] + box['height'] * .62; done = 0
        for k in range(4):
            await until(g, "k=>document.querySelectorAll('.rung.done').length===%d&&!document.getElementById('meter').hidden" % k, 20000)
            await g.wait_for_timeout(450); await g.evaluate("()=>{window.__pv=0}")
            # 只在变小的过程中点：测试本身的延迟只会让它更小，不会误判成太大
            lo = 88 - int(os.environ.get('SLOW', '0'))
            if not await until(g, "()=>{const v=parseInt(document.getElementById('needleTxt').textContent),o=window.__pv||0;window.__pv=v;return v>=%d&&v<=98&&v<o}" % lo, 9500): break
            if name == '电脑空格键': await g.keyboard.press('Space')
            elif 'has_touch' in kw: await g.touchscreen.tap(x, y)
            else: await g.mouse.click(x, y)
            if not await until(g, "()=>document.querySelectorAll('.rung.done').length===%d" % (k + 1), 9000): break   # 等它真正落稳
            done = k + 1
        ov = await g.evaluate("()=>[document.documentElement.scrollWidth>innerWidth,document.documentElement.scrollHeight>innerHeight]")
        await g.screenshot(path=f'{OUT}/real_{BR}_{name}.png'); print('[真实操作]', BR, name, size, '叠上', done, '只  页面溢出', ov, ' 错误', L); await b.close()

async def flow(p):
    """整局流程：失败、第 5 层狂暴、转盘、通关留名与榜单，三个主题 × 三种难度"""
    for theme, diff, size in (('park', 'normal', (540, 980)), ('candy', 'easy', (390, 844)), ('night', 'hard', (1366, 680))):
        b, g, L = await page(p, size)
        await g.add_init_script("if(!localStorage.getItem('%s'))localStorage.setItem('%s',JSON.stringify({theme:'%s',diff:'%s',coins:5,muted:true}))" % (PREF, PREF, theme, diff))
        await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(700); await g.evaluate(JS_SET); S = []
        async def shot(n): S.append(n); await g.screenshot(path=f'{OUT}/{theme}_{n}.png')
        async def drops(rs):
            for r in rs: assert await until(g, READY), '没等到可落子'; await g.evaluate("r=>__drop(r)", r); await g.wait_for_timeout(120)
        await shot('title'); await g.click('#btnHelp'); await g.wait_for_timeout(200); await shot('help'); await g.click('#btnHelpClose')
        await g.click('#btnStart'); await drops([.98, .97, .85, 1.04]); await g.wait_for_timeout(700); await shot('teeter')
        assert await until(g, "()=>__dbg.G.state==='result'&&__dbg.G.resultReady"), '没有结算'; await g.wait_for_timeout(700); await shot('fail')
        fail = await g.inner_text('#rDetail'); await g.click('#btnAgain'); await drops([.975] * 5)
        assert await until(g, "()=>__dbg.G.state==='rage'"); await g.wait_for_timeout(450); await shot('rage'); await drops([.975] * 5)
        assert await until(g, "()=>__dbg.G.state==='wheel'"); await g.wait_for_timeout(600); await shot('wheel'); await g.click('#wheel')
        assert await until(g, "()=>__dbg.G.state==='name'", 30000); await g.wait_for_timeout(300); await shot('name')
        await g.fill('#playerNameInput', '测试玩家'); await g.click('#btnSubmitName'); await g.wait_for_timeout(250); await shot('board')
        n = await g.locator('#recRows tr').count(); win = await g.inner_text('#nameSummary')
        print('[整局]', theme, diff, size, '截图', len(S), '张 | 失败局:', fail.split('\n')[0], '| 通关:', win.replace('\n', ' '), '| 榜单', n, '条 | 错误', L); await b.close()

async def records(p):
    """三次通关留名 → 刷新 → 三个榜单条目仍在，并且按难度隔离"""
    b, g, L = await page(p, (540, 980)); R = []
    for _ in range(3):
        await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(300); n = await g.evaluate("()=>JSON.parse(localStorage.getItem('%s')||'[]').filter(r=>r.version===3).length" % REC)
        await g.evaluate("i=>{const D=__dbg;D.G.diff=['easy','normal','hard'][i];D.G.layer=10;D.G.perfects=8;D.G.bestCombo=5;D.G.runMs=70000+i*5000;D.G.coverages=i===1?[.8,...Array(9).fill(1)]:Array(10).fill(1);D.finish('jackpot',{amount:1200,jack:true,superJack:false})}", _)
        await g.fill('#playerNameInput', '玩家' + str(_)); await g.click('#btnSubmitName'); await g.wait_for_timeout(100)
        R.append((n, await g.evaluate("()=>JSON.parse(localStorage.getItem('%s')||'[]').filter(r=>r.version===3).length" % REC)))
    counts = await g.evaluate("()=>{const a=JSON.parse(localStorage.getItem('%s')||'[]');return ['easy','normal','hard'].map(d=>a.filter(r=>r.version===3&&r.diff===d).length)}" % REC)
    print('[榜单] 提交前后:', R, '三档条目:', counts, '通过' if counts == [1, 1, 1] else '失败', ' 错误', L); await b.close()

async def preview(p):
    """应用内预览：sandbox="allow-scripts" 的 srcdoc iframe，网络全部拦掉"""
    b, g, L = await page(p, (900, 900)); N = []
    async def h(r):
        if r.request.url.startswith('http'): N.append(r.request.url[:120]); await r.abort()
        else: await r.continue_()
    await g.route('**/*', h); await g.set_content('<body style="margin:0"><iframe id="f" sandbox="allow-scripts" style="width:900px;height:900px;border:0"></iframe></body>')
    await g.evaluate("h=>{document.getElementById('f').srcdoc=h}", open(GAME, encoding='utf-8').read()); await g.wait_for_timeout(1800)
    f = [x for x in g.frames if x != g.main_frame][0]
    fonts = await f.evaluate("()=>document.fonts.ready.then(()=>[...document.fonts].map(x=>x.family+':'+x.status))"); name = await f.inner_text('h1.title')
    await g.screenshot(path=f'{OUT}/preview_title.png'); await f.click('#btnStart'); await g.wait_for_timeout(2200); await g.screenshot(path=f'{OUT}/preview_play.png')
    print('[预览]', name, fonts, '外部请求', N, ' 错误', L); await b.close()

async def fps(p):
    M = "n=>new Promise(r=>{let a=performance.now(),k=0;(function f(t){k++;if(k<n)requestAnimationFrame(f);else r(Math.round(k*1000/(t-a)))})(a)})"
    for size, d in (((390, 844), 2), ((1366, 680), 1)):
        b, g, L = await page(p, size, device_scale_factor=d); await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(600); await g.evaluate(JS_SET); a = await g.evaluate(M, 90); await g.click('#btnStart')
        for i in range(9):
            await until(g, READY); await g.evaluate("()=>__drop(.975)"); await g.wait_for_timeout(120)
            if i == 4: assert await until(g, "()=>__dbg.G.state==='rage'")
        await until(g, READY); print('[帧率]', size, 'x%d' % d, '标题', a, 'fps，九层塔', await g.evaluate(M, 150), 'fps（无显卡软件渲染）'); await b.close()

async def main():
    todo = sys.argv[1:] or ['real', 'flow', 'records', 'preview', 'fps']
    async with async_playwright() as p:
        for t in todo: await globals()[t](p)
asyncio.run(main())
