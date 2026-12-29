#!/usr/bin/env python3
"""截图：python3 shoot.py "<url>" out.png [宽x高] [full] [执行的JS]"""
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    url, out = sys.argv[1], sys.argv[2]
    w, h = map(int, (sys.argv[3] if len(sys.argv) > 3 else '540x980').split('x'))
    full = len(sys.argv) > 4 and sys.argv[4] == 'full'
    js = sys.argv[5] if len(sys.argv) > 5 else ''
    async with async_playwright() as p:
        b = await p.chromium.launch(); g = await b.new_page(viewport={'width': w, 'height': h})
        L = []; g.on('pageerror', lambda e: L.append(str(e)[:300]))
        await g.goto(url); await g.wait_for_timeout(700)
        if js: await g.evaluate('js => eval(js)', js); await g.wait_for_timeout(900)
        await g.screenshot(path=out, full_page=full)
        print('saved', out, 'errors', L); await b.close()
asyncio.run(main())
