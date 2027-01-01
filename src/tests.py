#!/usr/bin/env python3
"""回归测试（需要 playwright + chromium）。用法：python3 tests.py [real|flow|records|preview|fps ...]，不带参数 = 全跑。
环境变量 GAME=要测的 html，OUT=截图目录，BROWSER=chromium|firefox|webkit，SLOW=判定窗口放宽倍数"""
import asyncio, json, os, sys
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
        await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(700)
        await (g.tap('#btnStart') if 'has_touch' in kw else g.click('#btnStart'))
        box = await g.locator('#game').bounding_box(); x, y = box['x'] + box['width'] * .5, box['y'] + box['height'] * .62; done = 0
        for k in range(4):
            if not await until(g, "()=>{const G=__dbg.G;return G.state==='aim'&&G.active&&G.active.ready&&G.meterR<=0.99}"):
                break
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
    """四次通关留名 → 刷新 → 四个榜单条目仍在，并且按难度隔离"""
    b, g, L = await page(p, (540, 980)); R = []
    diffs = ['easy', 'normal', 'hard', 'doom']
    for _ in range(4):
        await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(300); n = await g.evaluate("()=>JSON.parse(localStorage.getItem('%s')||'[]').filter(r=>r.version===3).length" % REC)
        await g.evaluate("""i=>{const D=__dbg,d=['easy','normal','hard','doom'][i],n=d==='doom'?20:10;
          D.G.diff=d;D.G.layer=n;D.G.perfects=n-2;D.G.bestCombo=5;D.G.runMs=70000+i*5000;
          D.G.coverages=i===1?[.8,...Array(n-1).fill(1)]:Array(n).fill(1);
          D.finish('jackpot',{amount:1200,jack:true,superJack:false})}""", _)
        await g.fill('#playerNameInput', '玩家' + str(_)); await g.click('#btnSubmitName'); await g.wait_for_timeout(100)
        if _ == 3:
            await g.wait_for_timeout(250); await g.screenshot(path=f'{OUT}/board_doom_{BR}.png')
        R.append((n, await g.evaluate("()=>JSON.parse(localStorage.getItem('%s')||'[]').filter(r=>r.version===3).length" % REC)))
    counts = await g.evaluate("()=>{const a=JSON.parse(localStorage.getItem('%s')||'[]');return ['easy','normal','hard','doom'].map(d=>a.filter(r=>r.version===3&&r.diff===d).length)}" % REC)
    print('[榜单] 提交前后:', R, '四档条目:', counts, '通过' if counts == [1, 1, 1, 1] else '失败', ' 错误', L); await b.close()

async def human(p):
    """线上留名路径：服务器回放完成后直接填名上榜，不请求 Cloudflare"""
    b, g, L = await page(p, (540, 980))
    posted = {}; cloudflare = []
    async def route(r):
        url = r.request.url
        if 'challenges.cloudflare.com' in url:
            cloudflare.append(url); await r.abort()
        elif 'leaderboard' in url and r.request.method == 'GET':
            await r.fulfill(status=200, content_type='application/json', body='{"ok":true,"records":[],"total":0}')
        elif 'leaderboard' in url and r.request.method == 'POST':
            posted.update(r.request.post_data_json or {})
            await r.fulfill(status=201, content_type='application/json', body=json.dumps({
                'ok': True, 'difficulty': 'easy', 'board': 'main', 'total': 1, 'rank': 1,
                'submitted': {'id': 'run-1', 'difficulty': 'easy', 'name': posted.get('name', ''),
                              'energy': 980, 'perfects': 9, 'runMs': 12000},
                'records': []
            }, ensure_ascii=False))
        else:
            await r.continue_()
    await g.route('**/*', route)
    await g.goto(URL + '?debug=1'); await g.wait_for_timeout(400)
    await g.evaluate("""()=>{const D=__dbg,G=D.G;
      G.playToken=1;G.diff='easy';G.layer=10;G.perfects=9;G.bestCombo=8;
      G.coverages=[.8,...Array(9).fill(1)];G.runSession={runId:'11111111-2222-3333-4444-555555555555',token:'run-token'};
      G.verifiedRunPromise=Promise.resolve({ok:true,runId:G.runSession.runId,difficulty:'easy',char:'turtle',theme:'park',
        coverages:G.coverages,energy:980,perfects:9,bestCombo:8,runMs:12000});
      D.finish('jackpot',{amount:1000,jack:true,superJack:false});
    }""")
    await g.wait_for_function("()=>!document.getElementById('btnSubmitName').disabled", timeout=5000)
    await g.fill('#playerNameInput', '真人测试'); await g.click('#btnSubmitName')
    await g.wait_for_selector('#ovRecords:not([hidden])', timeout=5000)
    ok = not cloudflare and sorted(posted) == ['name', 'runId', 'token'] \
        and 'coverages' not in posted and 'energy' not in posted and 'runMs' not in posted
    print('[直接上榜] 无 Cloudflare 请求:', not cloudflare, '提交字段:', '通过' if ok else '失败', sorted(posted), '错误', L)
    await b.close()

async def anticheat(p):
    """行为遥测随真实落子发送；各档榜单可分别切到外挂耻辱榜并展示隔离原因"""
    b, g, L = await page(p, (480, 900))
    checkpoints = []
    async def route(r):
        url = r.request.url
        if url.endswith('/runs/start'):
            now = 1800000000000
            await r.fulfill(status=201, content_type='application/json', body=json.dumps({
                'ok': True, 'runId': 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', 'token': 'run-token-12345678901234567890',
                'startedAt': now, 'expiresAt': now + 1200000, 'challenge': {'version': 1, 'chaos': None, 'mutation': None}
            }))
        elif url.endswith('/runs/checkpoint'):
            checkpoints.append(r.request.post_data_json or {})
            await r.fulfill(status=200, content_type='application/json', body='{"ok":true,"layer":0,"nextLayer":1}')
        elif 'leaderboard' in url and r.request.method == 'GET':
            query = url.split('?', 1)[1] if '?' in url else ''
            shame = 'board=infamous' in query
            records = [{
                'id': 'bot-1', 'difficulty': 'normal', 'name': '机械臂一号', 'energy': 1000, 'perfects': 10,
                'runMs': 17120, 'reasons': ['十层均贴住极限安全边界', '落点误差呈机械级重复', '关键输入由程序合成'], 'rank': 1
            }] if shame else []
            await r.fulfill(status=200, content_type='application/json', body=json.dumps({
                'ok': True, 'board': 'infamous' if shame else 'main', 'total': len(records), 'records': records
            }, ensure_ascii=False))
        else:
            await r.continue_()
    await g.route('**/*', route)
    await g.goto(URL + '?debug=1'); await g.wait_for_timeout(500)
    await g.click('#btnStart')
    await until(g, "()=>__dbg.G.state==='aim'&&__dbg.G.active&&__dbg.G.active.ready")
    box = await g.locator('#game').bounding_box()
    x, y = box['x'] + box['width'] * .5, box['y'] + box['height'] * .62
    await g.mouse.move(x - 30, y - 12); await g.mouse.move(x, y, steps=8); await g.wait_for_timeout(80); await g.mouse.click(x, y)
    for _ in range(30):
        if checkpoints: break
        await g.wait_for_timeout(100)
    telemetry = checkpoints[0].get('telemetry', []) if checkpoints else []
    trusted = bool(telemetry) and all(int(event[6]) == 1 for event in telemetry)
    has_click = bool(telemetry) and any(int(event[1]) == 1 for event in telemetry)
    await g.goto(URL + '?debug=1'); await g.wait_for_timeout(400)
    await g.click('#btnRecords'); await g.wait_for_timeout(250)
    await g.click('#recBoardSeg button[data-b="infamous"]'); await g.wait_for_timeout(350)
    title = await g.inner_text('#recTitle')
    reasons = await g.inner_text('.shame-reason')
    overflow = await g.evaluate("()=>document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight")
    ok = bool(checkpoints) and len(telemetry) >= 2 and trusted and has_click \
        and '外挂耻辱榜' in title and '机械级重复' in reasons and not overflow
    await g.screenshot(path=f'{OUT}/anticheat_{BR}.png')
    print('[行为隔离] 遥测层:', len(checkpoints), '事件:', len(telemetry), '原生输入:', trusted,
          '点击:', has_click, '耻辱榜:', title.replace('\n', ' '), '通过' if ok else '失败', '错误', L)
    await b.close()

async def mutation(p):
    """地狱第 10 只雷霆龟只做可读的离散尺寸跳变，不再挥手、爆闪或持续抖动"""
    b, g, L = await page(p, (480, 900))
    await g.add_init_script("localStorage.setItem('%s',JSON.stringify({theme:'park',diff:'hard',coins:5,muted:true}))" % PREF)
    await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(450); await g.evaluate(JS_SET); await g.click('#btnStart')
    for _ in range(9):
        assert await until(g, READY), '没有等到可落子状态'
        await g.evaluate("r=>__drop(r)", .975); await g.wait_for_timeout(140)
    assert await until(g, "()=>__dbg.G.layer===9&&__dbg.G.state==='aim'&&__dbg.G.active&&__dbg.G.active.ready")
    samples = []
    for _ in range(60):
        samples.append(await g.evaluate("()=>{const a=__dbg.G.active;return {idx:a.mutIndex,paddle:a.paddle,w:Math.round(a.w)}}"))
        await g.wait_for_timeout(50)
    changes = sum(1 for a, b in zip(samples, samples[1:]) if a['idx'] != b['idx'])
    max_paddle = max(item['paddle'] for item in samples)
    ok = 2 <= changes <= 6 and max_paddle == 0 and not L
    await g.screenshot(path=f'{OUT}/mutation_{BR}.png')
    print('[变异龟] 3 秒尺寸跳变:', changes, '最大挥手振荡:', max_paddle,
          '尺寸档:', sorted(set(item['w'] for item in samples)), '通过' if ok else '失败', '错误', L)
    await b.close()

async def chaos(p):
    """地狱第 9 只红龟只比第 8 只快一点，并平滑加减速，不做无法看清的高速抖动"""
    b, g, L = await page(p, (480, 900))
    await g.add_init_script("localStorage.setItem('%s',JSON.stringify({theme:'park',diff:'hard',coins:5,muted:true}))" % PREF)
    await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(450); await g.evaluate(JS_SET); await g.click('#btnStart')
    for _ in range(8):
        assert await until(g, READY), '没有等到可落子状态'
        await g.evaluate("r=>__drop(r)", .975); await g.wait_for_timeout(140)
    assert await until(g, "()=>__dbg.G.layer===8&&__dbg.G.state==='aim'&&__dbg.G.active&&__dbg.G.active.ready")
    samples = []
    for _ in range(78):
        samples.append(await g.evaluate("()=>({t:performance.now(),p:__dbg.G.phase,r:__dbg.G.chaosRate})"))
        await g.wait_for_timeout(50)
    dt = (samples[-1]['t'] - samples[0]['t']) / 1000
    cycles = (samples[-1]['p'] - samples[0]['p']) / dt
    rates = [item['r'] for item in samples]
    jumps = [abs(b['r'] - a['r']) for a, b in zip(samples, samples[1:])]
    smooth = max(jumps) < .012
    range_ok = min(rates) >= 1.0 and max(rates) <= 1.06 and max(rates) - min(rates) > .002
    speed_ok = 1.80 <= cycles <= 2.12
    ok = smooth and range_ok and speed_ok and not L
    await g.screenshot(path=f'{OUT}/chaos_{BR}.png')
    print('[红龟节奏] 每秒胀缩:', round(cycles, 3), '倍率:', round(min(rates), 3), '-', round(max(rates), 3),
          '最大平滑跳变:', round(max(jumps), 4), '通过' if ok else '失败', '错误', L)
    await b.close()

async def doom(p):
    """末日 20 层：前 10 层同地狱，金龟后反转提示，第 11 只起必须更大并形成沙漏"""
    b, g, L = await page(p, (480, 900))
    await g.add_init_script("localStorage.setItem('%s',JSON.stringify({theme:'park',diff:'doom',coins:5,muted:true}))" % PREF)
    await g.goto(URL + '?debug=1&offline=1'); await g.wait_for_timeout(450); await g.evaluate(JS_SET); await g.click('#btnStart')
    for _ in range(9):
        assert await until(g, READY), '没有等到末日前半段可落子状态'
        await g.evaluate("r=>__drop(r)", .975); await g.wait_for_timeout(140)
    assert await until(g, "()=>__dbg.G.layer===9&&__dbg.G.state==='aim'&&__dbg.G.active&&__dbg.G.active.ready")
    await g.evaluate("r=>__drop(r)", .975)
    assert await until(g, "()=>__dbg.G.state==='doom'"), '第 10 只后没有进入末日反转提示'
    await g.wait_for_timeout(500)
    title = await g.inner_text('#rageTitle'); copy = await g.inner_text('#rageCopy')
    await g.screenshot(path=f'{OUT}/doom_turn_{BR}.png')
    assert await until(g, "()=>__dbg.G.layer===10&&__dbg.G.state==='aim'&&__dbg.G.active&&__dbg.G.active.ready&&__dbg.G.active.w>__dbg.topT().w*1.03"), '第 11 只没有切换为反向更大目标'
    await g.wait_for_timeout(120)
    await g.screenshot(path=f'{OUT}/doom_reverse_{BR}.png')
    for _ in range(10):
        assert await until(g, READY), '没有等到末日后半段可落子状态'
        await g.evaluate("r=>__drop(r)", 1.035); await g.wait_for_timeout(140)
    assert await until(g, "()=>__dbg.G.layer===20&&__dbg.G.state==='wheel'", 12000), '末日没有完成 20 层'
    result = await g.evaluate("""()=>({widths:__dbg.G.stack.map(t=>Math.round(t.w)),
      energy:Math.round(__dbg.G.coverages.reduce((a,b)=>a+b,0)/__dbg.G.coverages.length*1000),
      overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight})""")
    widths = result['widths']
    descending = all(widths[i] <= widths[i - 1] for i in range(1, 11))
    ascending = all(widths[i] > widths[i - 1] for i in range(11, 21))
    ok = '末日反转' in title and '必须比下面更大' in copy and descending and ascending \
        and 900 <= result['energy'] <= 1000 and not result['overflow'] and not L
    await g.screenshot(path=f'{OUT}/doom_clear_{BR}.png')
    print('[末日沙漏] 提示:', title, '| 宽度:', widths, '| 能量:', result['energy'],
          '通过' if ok else '失败', '错误', L)
    await b.close()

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
    todo = sys.argv[1:] or ['real', 'flow', 'records', 'human', 'anticheat', 'mutation', 'chaos', 'doom', 'preview', 'fps']
    async with async_playwright() as p:
        for t in todo: await globals()[t](p)
asyncio.run(main())
