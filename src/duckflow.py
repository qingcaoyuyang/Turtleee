# -*- coding: utf-8 -*-
import asyncio, json, sys
from playwright.async_api import async_playwright

import sys
URL = 'file://' + sys.argv[1] if len(sys.argv) > 1 else 'file:///home/user/index.html'
JS_SET = """()=>{const D=window.__dbg,G=D.G,solve=w=>{let lo=0,hi=.5;for(let i=0;i<40;i++){const m=(lo+hi)/2;(D.widthAt(m)<w)?lo=m:hi=m}return (lo+hi)/2};
 window.__drop=r=>{G.phase=Math.floor(G.phase)+solve(D.topT().w*r);G.lastUpdate=performance.now();D.dropNow(performance.now())}}"""
READY = "()=>{const G=__dbg.G;return G.state==='aim'&&!!G.active&&G.active.ready}"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append('PE ' + str(e)[:200]))
        pg.on('console', lambda m: errs.append('CE ' + m.text[:200]) if m.type == 'error' else None)
        await pg.add_init_script("try{localStorage.setItem('mengshou_stack_prefs_v1',JSON.stringify({char:'duck'}))}catch(e){}")
        await pg.goto(URL + '?debug=1')
        await pg.wait_for_timeout(800)
        await pg.click('#btnStart')
        await pg.evaluate(JS_SET)
        kinds, falls = [], []
        for i, r in enumerate((0.98, 0.90, 0.97, 0.92)):
            try:
                await pg.wait_for_function(READY, timeout=15000)
            except Exception as ex:
                st = await pg.evaluate("()=>{try{const G=__dbg.G;return {state:G.state,phase:G.phase,active:!!G.active,ready:G.active&&G.active.ready,char:G.char,layer:G.stack.length}}catch(e){return {evalErr:String(e)}}}")
                print('WAIT FAIL at drop', i, 'state:', st)
                print('errors:', errs)
                await b.close()
                return 1
            fk = await pg.evaluate("()=>__dbg.G.active && __dbg.G.active.kind")
            falls.append(fk)
            await pg.evaluate('r=>__drop(r)', r)
            await pg.wait_for_timeout(260)
        res = await pg.evaluate("""()=>{const G=__dbg.G;
            return {stack: G.stack.map(t=>t.kind), layer: G.stack.length,
                    state: G.state, char: G.char};}""")
        # 截叠叠区域（≤10万像素）
        await pg.screenshot(path='shots/game_duck_stack.png',
                            clip={'x': 485, 'y': 600, 'width': 310, 'height': 280})
        await b.close()
    print('falling kinds:', falls)
    print('stack:', json.dumps(res))
    ok = (all(k == 'duck' for k in falls) and all(k == 'duck' for k in res['stack'])
          and res['layer'] == 5 and not errs)
    print('errors:', errs)
    print('DUCK FLOW', 'PASS' if ok else 'FAIL')
    return 0 if ok else 1

sys.exit(asyncio.run(main()))
