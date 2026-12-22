#!/usr/bin/env python3
"""Dev-only helper: renders thumbs/*.jpg, og.png and the PNG icons from the real templates.
Requires: pip install playwright Pillow, and Chrome (set CHROME_PATH if it is not found)."""
import base64, io, os, pathlib
from PIL import Image
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent

RENDER = """([tid]) => CalendarMaker.exporter.renderPng(CalendarMaker.templates.get(tid),
  {year: 2027, weekStart: 0, title: '', opts: {}}, {}, 'phone', true, 0).then(b => new Promise(r => {
  const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }))"""

with sync_playwright() as p:
    path = os.environ.get('CHROME_PATH')
    b = p.chromium.launch(executable_path=path) if path else p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 1200, 'height': 630})
    pg.goto((root / 'index.html').as_uri())
    pg.wait_for_selector('html[data-ready]')
    full = {}
    for tid in pg.evaluate("CalendarMaker.templates.all().map(t => t.id)"):
        full[tid] = pg.evaluate(RENDER, [tid])
        im = Image.open(io.BytesIO(base64.b64decode(full[tid].split(',')[1]))).convert('RGB')
        im.resize((180, 320), Image.LANCZOS).save(root / 'thumbs' / (tid + '.jpg'), quality=82)

    cards = ''.join('<img src="%s" style="left:%dpx;top:%dpx;transform:rotate(%ddeg)">' % (full[t], x, y, r)
                    for t, x, y, r in [('pastel-doodle', 560, 105, -8), ('rangoli-festive', 920, 105, 8), ('watercolor-girl', 735, 55, 0)])
    pg.evaluate("""cards => document.body.innerHTML = '<style>body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:#fbe3ec;color:#2a2420;font-family:system-ui,sans-serif}'
      + 'img{position:absolute;width:280px;border-radius:10px;box-shadow:0 14px 40px rgba(60,30,40,.28)}'
      + 'h1{position:absolute;left:64px;top:150px;margin:0;font:400 64px/1.2 "CM Brush",cursive}p{position:absolute;left:66px;margin:0;font-size:28px;line-height:1.45}</style>'
      + '<h1>2027 Photo<br>Calendar Maker</h1><p style="top:370px">Free printable calendar<br>PNG and PDF, no sign-up</p><p style="top:525px;font-size:22px">calendar.buildwithrakesh.com</p>' + cards""", cards)
    pg.evaluate("document.fonts.ready")
    pg.wait_for_timeout(500)
    pg.screenshot(path=str(root / 'og.png'))

    svg = (root / 'favicon.svg').read_text()
    for name, size, bg in [('favicon.png', 48, 'transparent'), ('apple-touch-icon.png', 180, '#fbe3ec')]:
        pg.set_viewport_size({'width': size, 'height': size})
        pg.set_content('<body style="margin:0;background:%s">%s' % (bg, svg.replace('<svg ', '<svg width="%d" height="%d" ' % (size, size))))
        pg.screenshot(path=str(root / name), omit_background=True)
    b.close()
