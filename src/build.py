#!/usr/bin/env python3
"""把 page.html + styles.css + art.js + game.js 合成单个可双击打开的 index.html，并内嵌只含用到的字的字体。
用法：python3 build.py [输出路径]   需要：pip install fonttools brotli
说明：同样的源码每次构建出的字体字节可能略有不同（子集内部顺序不固定），文字内容与用到的字完全一致。"""
import base64, os, re, sys, tempfile, urllib.request
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', 'index.html')
SRC = os.environ.get('SRC', HERE)
FONT_DIR = os.environ.get('FONT_DIR', os.path.join(HERE, 'fonts'))   # 缺字体时会自动从 Google Fonts 下载到这个目录
FONTS = {'kuaile.ttf': 'https://github.com/google/fonts/raw/main/ofl/zcoolkuaile/ZCOOLKuaiLe-Regular.ttf',
         'baloo2.ttf': 'https://github.com/google/fonts/raw/main/ofl/baloo2/Baloo2%5Bwght%5D.ttf'}
rd = lambda n: open(os.path.join(SRC, n), encoding='utf-8').read().rstrip('\n')
page, css, art, game = rd('page.html'), rd('styles.css'), rd('art.js'), rd('game.js')

def strip_comments(s):
    return re.sub(r'(?m)(^|\s)//.*$', '', re.sub(r'/\*.*?\*/', '', s, flags=re.S))
used = set(re.sub(r'<!--.*?-->', '', page, flags=re.S) + strip_comments(css) + strip_comments(art) + strip_comments(game))
chars = {c for c in used if ord(c) >= 32} | {chr(c) for c in range(32, 127)}

def woff2(name, weight=None):
    p = os.path.join(FONT_DIR, name)
    if not os.path.exists(p):
        os.makedirs(FONT_DIR, exist_ok=True); urllib.request.urlretrieve(FONTS[name], p)
    f = TTFont(p)
    if weight: f = instancer.instantiateVariableFont(f, {'wght': weight})
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.drop_tables += ['DSIG']
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in sorted(chars)])   # 排序：同样的源码每次打出同样的字节
    s.subset(f)
    f.flavor = 'woff2'; t = tempfile.mktemp(suffix='.woff2'); f.save(t)
    b = open(t, 'rb').read(); os.remove(t)
    return base64.b64encode(b).decode(), len(b), {c for c in chars if ord(c) in f.getBestCmap()}
k, kn, kc = woff2('kuaile.ttf'); b, bn, bc = woff2('baloo2.ttf', 800)
fonts = ("/* 内嵌字体（仅含界面用到的字）：站酷快乐体 ZCOOL KuaiLe、Baloo 2，SIL Open Font License 1.1。\n"
         "   若改文案时出现新字，会自动回退到系统字体，不影响使用。 */\n"
         "@font-face{font-family:'ZCOOL KuaiLe';font-weight:400;font-display:swap;src:url(data:font/woff2;base64," + k + ") format('woff2')}\n"
         "@font-face{font-family:'Baloo 2';font-weight:800;font-display:swap;src:url(data:font/woff2;base64," + b + ") format('woff2')}")
html = page.replace('{{STYLES}}', css).replace('{{FONTS}}', fonts).replace('{{ART}}', art).replace('{{GAME}}', game) + '\n'
open(OUT, 'w', encoding='utf-8').write(html)
han = {c for c in chars if '\u4e00' <= c <= '\u9fff'}
print('输出', OUT, len(html.encode()), 'B，字体', kn, '+', bn, 'B，汉字', len(han), '个，缺字', sorted(han - kc))
