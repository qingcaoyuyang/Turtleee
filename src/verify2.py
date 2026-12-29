# -*- coding: utf-8 -*-
"""验证：①每只的手持道具不能让总宽超过龟壳(1.000)；②顶部/底部在 sprite 留白内；
③鸭鸭与乌龟的 topOf/rimOf/stackDY 完全一致。"""
import asyncio, json, sys
from playwright.async_api import async_playwright

JS = """
() => {
  const A = window.ART;
  const out = { tiers: [], geo: {} };
  const W = 900, H = 900, w = 600, x = W / 2, y = 640;
  for (const kind of ['turtle', 'duck']) {
    for (let i = 0; i < 11; i++) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      A.character(g, { kind: kind, w: w, x: x, y: y, tier: i, sq: 1, expr: 'idle',
                       blink: 0, look: 0, paddle: 0, risk: 0, sweat: 0 },
                 { time: 0.5, shadow: false, aura: false, calm: true });
      const d = g.getImageData(0, 0, W, H).data;
      let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        if (d[(py * W + px) * 4 + 3] > 8) {
          if (px < minx) minx = px; if (px > maxx) maxx = px;
          if (py < miny) miny = py; if (py > maxy) maxy = py;
        }
      }
      out.tiers.push({ kind: kind, tier: i,
        halfL: +((x - minx) / w).toFixed(4), halfR: +((maxx - x) / w).toFixed(4),
        top: +((y - miny) / w).toFixed(4), bot: +((maxy - y) / w).toFixed(4) });
    }
  }
  out.geo = {
    topT: A.topOf({ kind: 'turtle', w: 220 }), topD: A.topOf({ kind: 'duck', w: 220 }),
    rimT: A.rimOf({ kind: 'turtle', w: 220 }), rimD: A.rimOf({ kind: 'duck', w: 220 }),
    dyT: A.stackDY({ kind: 'turtle', w: 215 }, 220), dyD: A.stackDY({ kind: 'duck', w: 215 }, 220)
  };
  return out;
}
"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1280, 'height': 900})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        await pg.goto('file:///home/user/index.html?debug', wait_until='load')
        await pg.wait_for_timeout(900)
        r = await pg.evaluate(JS)
        await b.close()
    bad = []
    print('%-7s %-5s %7s %7s %6s %6s' % ('kind', 'tier', 'halfL', 'halfR', 'top', 'bot'))
    for t in r['tiers']:
        flag = ''
        if max(t['halfL'], t['halfR']) > 0.506: flag += ' WIDTH!'; bad.append(t)
        if t['top'] > 0.585: flag += ' TOP!'; bad.append(t)
        if t['bot'] > 0.065: flag += ' BOT!'; bad.append(t)
        print('%-7s %-5s %7.4f %7.4f %6.3f %6.3f%s' % (t['kind'], t['tier'],
              t['halfL'], t['halfR'], t['top'], t['bot'], flag))
    g = r['geo']
    print('geo:', json.dumps(g))
    assert g['topT'] == g['topD'] and g['rimT'] == g['rimD'] and g['dyT'] == g['dyD'], 'geometry mismatch'
    assert abs(g["dyT"] - 57.075) < 0.01, g["dyT"]
    if errs: print('PAGE ERRORS:', errs)
    print('BAD:', len(bad), '| geo unified OK | dy=%.1f' % g['dyT'])
    return 1 if (bad or errs) else 0

sys.exit(asyncio.run(main()))
