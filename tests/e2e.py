#!/usr/bin/env python3
"""End-to-end test for Calendar Maker (Playwright + system Chrome).
Usage: python3 tests/e2e.py [outdir]   (opens index.html through file://, no server needed)"""
import os, sys, io, base64, json, subprocess, datetime
from playwright.sync_api import sync_playwright, Page, Locator
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tests', 'out')
os.makedirs(OUT, exist_ok=True)
URL = 'file://' + os.path.join(ROOT, 'index.html')
FIX = os.path.join(ROOT, 'tests', 'fixtures')
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (' - ' + str(detail) if detail else ''))

MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER']

def svg_months(pg):
    """Parse the preview SVG into [{name, dow:[letters], nums:[(day, col)]}]"""
    return pg.evaluate("""() => {
      const svg = document.querySelector('#preview svg');
      const out = []; let cur = null;
      svg.querySelectorAll('text').forEach(t => {
        const c = t.getAttribute('class') || '';
        if (c.includes('wg-name')) { cur = {name: t.textContent, dow: [], dowx: [], nums: []}; out.push(cur); }
        else if (cur && c.includes('wg-dow')) { cur.dow.push(t.textContent); cur.dowx.push(parseFloat(t.getAttribute('x'))); }
        else if (cur && c.includes('wg-num')) { cur.nums.push([parseInt(t.textContent,10), parseFloat(t.getAttribute('x'))]); }
      });
      return out;
    }""")

def weekday_from_svg(m, week_start):
    day1 = [n for n in m['nums'] if n[0] == 1][0]
    col = min(range(7), key=lambda i: abs(m['dowx'][i] - day1[1]))
    return (col + week_start) % 7


VIS_JS = """(slot) => {
  const h = document.querySelector('#preview .cm-hit[data-slot="' + slot + '"]'); if (!h) return null;
  const r = h.getBoundingClientRect(), pr = document.getElementById('preview-pane').getBoundingClientRect();
  const top = Math.max(r.top, pr.top, 0), bottom = Math.min(r.bottom, pr.bottom, innerHeight);
  const left = Math.max(r.left, pr.left, 0), right = Math.min(r.right, pr.right, innerWidth);
  if (bottom - top < 20 || right - left < 20) return null;
  for (let fy = 0.5; fy > 0.05; fy -= 0.1) for (const fy2 of [fy, 1 - fy]) for (let fx = 0.5; fx > 0.05; fx -= 0.1) for (const fx2 of [fx, 1 - fx]) {
    const x = left + (right - left) * fx2, y = top + (bottom - top) * fy2;
    if (document.elementFromPoint(x, y) === h) return [x, y];
  }
  return null; }"""
TB_CONTROLS_JS = """() => { const t = document.getElementById('toolbar'); if (t.hidden) return null;
  const tr = t.getBoundingClientRect(); const out = [];
  t.querySelectorAll('button, input').forEach(e => { if (!e.getClientRects().length) return; const r = e.getBoundingClientRect();
    out.push(r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth && r.top >= tr.top - 1 && r.bottom <= tr.bottom + 1 && r.width > 0); });
  const st = document.getElementById('stage').getBoundingClientRect();
  return { n: out.length, allVisible: out.every(Boolean), top: tr.top, bottom: tr.bottom, left: tr.left, right: tr.right, iw: innerWidth, ih: innerHeight,
           stageLeft: st.left, stageRight: st.right, scrollH: t.scrollHeight, clientH: t.clientHeight }; }"""

GRID_JS = """([tid, year, ws, fmt]) => {
  const CM = CalendarMaker, T = CM.templates.get(tid), probs = [], names = CM.cal.MONTH_NAMES;
  const pages = T.pages || 1; let dow = 0, days = 0;
  for (let pg = 0; pg < pages; pg++) {
    const svg = CM.render.buildSvg(T, {year: year, weekStart: ws, title: '', opts: {}}, {format: fmt, idPrefix: 't-', photos: {}, showPlaceholders: true, page: pg});
    const box = document.createElement('div'); box.innerHTML = svg;
    if (box.querySelector('.cm-hit')) probs.push('hit rects in a non-interactive svg');
    const ids = [...box.querySelectorAll('[id]')].map(e => e.id); if (new Set(ids).size !== ids.length) probs.push('duplicate ids');
    const months = pages > 1 ? [pg] : [0,1,2,3,4,5,6,7,8,9,10,11];
    dow += box.querySelectorAll('.cm-dow').length;
    months.forEach(m => {
      const els = box.querySelectorAll('.cm-d[data-m="' + m + '"]');
      const dim = new Date(year, m + 1, 0).getDate(); days += els.length;
      if (els.length !== dim) probs.push('m' + m + ' has ' + els.length + ' days, want ' + dim);
      const lead = (new Date(year, m, 1).getDay() - ws + 7) % 7;
      els.forEach(el => { const d = +el.dataset.d, col = T.linear ? d - 1 : (new Date(year, m, d).getDay() - ws + 7) % 7, row = T.linear ? 0 : Math.floor((lead + d - 1) / 7);
        if (+el.dataset.wd !== new Date(year, m, d).getDay()) probs.push('m' + m + ' d' + d + ' weekday ' + el.dataset.wd);
        if (+el.dataset.c !== col || +el.dataset.r !== row || el.textContent !== String(d)) probs.push('m' + m + ' d' + d + ' at c' + el.dataset.c + ' r' + el.dataset.r + ', want c' + col + ' r' + row); });
      const nm = box.querySelector('.cm-mn[data-m="' + m + '"]');
      if (!nm || nm.textContent.toLowerCase() !== names[m].toLowerCase()) probs.push('month name m' + m + ': ' + (nm && nm.textContent));
    });
  }
  return {probs: probs.slice(0, 5), dow: T.linear ? 84 : dow, days: days, pages: pages, linear: !!T.linear}; }"""

R5 = [
    dict(id='minimal-mono', name='Minimal Mono', fam='CM Mono', slots=['hero'], pick='hero', drop='hero', multi=False, opt=('theme', 'dark', 'Black')),
    dict(id='polaroid-wall', name='Polaroid Wall', fam='CM Hand', slots=['m%d' % i for i in range(12)], pick='m0', drop='m5', multi=False, opt=None),
    dict(id='month-per-page', name='Month per Page', fam='CM Disp', slots=['m%d' % i for i in range(12)], pick='m0', drop='m1', multi=True, opt=None),
    dict(id='pastel-doodle', name='Pastel Doodle', fam='CM Fred', slots=['main', 'left', 'right'], pick='main', drop='left', multi=False, opt=None),
    dict(id='midnight-neon', name='Midnight Neon', fam='CM Orb', slots=['hero', 'q0', 'q1', 'q2', 'q3'], pick='hero', drop='q1', multi=False, opt=('glow', 'pink', 'Pink')),
    # round 6
    dict(id='rangoli-festive', name='Rangoli Festive', fam='CM Rozha', slots=['hero', 'd0', 'd1', 'd2', 'd3'], pick='hero', drop='d1', multi=False, opt=('palette', 'peacock', 'Peacock'), r6=True),
    dict(id='family-collage', name='Family Collage', fam='CM Kalam', slots=['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], pick='p1', drop='p4', multi=False, opt=None, r6=True),
    dict(id='chalk-kids', name='Chalkboard Kids', fam='CM Gaegu', slots=['hero', 'pa', 'pb'], pick='hero', drop='pa', multi=False, opt=('board', 'black', 'Black'), r6=True),
    dict(id='desk-planner', name='Desk Planner', fam='CM Inter', slots=['banner', 'badge'], pick='banner', drop='badge', multi=False, opt=('accent', 'teal', 'Teal'), r6=True),
    dict(id='botanical-arch', name='Botanical Arch', fam='CM Marc', slots=['a1', 'a2', 'a3'], pick='a1', drop='a3', multi=False, opt=None, r6=True),
]
PICKER_ORDER = ['Watercolor Girl', 'Pastel Doodle', 'Minimal Mono', 'Polaroid Wall', 'Month per Page', 'Midnight Neon',
                'Rangoli Festive', 'Family Collage', 'Chalkboard Kids', 'Desk Planner', 'Botanical Arch']
ALL_TIDS = ['watercolor-girl', 'pastel-doodle', 'minimal-mono', 'polaroid-wall', 'month-per-page', 'midnight-neon',
            'rangoli-festive', 'family-collage', 'chalk-kids', 'desk-planner', 'botanical-arch']

# Red days: every Sunday and the 4 fixed national holidays must be drawn red, every other date must not be.
# Reads the computed fill of every date number (the SVG is put into the page so CSS applies).
RED_JS = """([tid, year, ws, fmt, opts]) => {
  const CM = CalendarMaker, T = CM.templates.get(tid), probs = [], pages = T.pages || 1;
  const HOL = {'0-26': 1, '7-15': 1, '9-2': 1, '11-25': 1};
  const isRed = c => { const m = c.match(/\\d+(\\.\\d+)?/g); if (!m) return false; const [r, g, b] = m.map(Number); return r >= 160 && r - g >= 90 && r - b >= 60; };
  let n = 0, red = 0, hol = 0, sunDow = 0, dowBad = 0, dl = 0, dlRed = 0;
  for (let pg = 0; pg < pages; pg++) {
    const svg = CM.render.buildSvg(T, {year: year, weekStart: ws, title: '', opts: {[tid]: opts}}, {format: fmt, idPrefix: 'r-', photos: {}, showPlaceholders: true, page: pg});
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-5000px;top:0;width:1000px'; box.innerHTML = svg; document.body.appendChild(box);
    box.querySelectorAll('.cm-d').forEach(el => {
      const m = +el.dataset.m, d = +el.dataset.d, wd = new Date(year, m, d).getDay(), want = wd === 0 || !!HOL[m + '-' + d];
      const got = isRed(getComputedStyle(el).fill); n++; if (got) red++; if (HOL[m + '-' + d]) hol++;
      if (got !== want) probs.push((want ? 'NOT red: ' : 'red but should not be: ') + (m + 1) + '/' + d + ' ' + getComputedStyle(el).fill);
    });
    const dows = [...box.querySelectorAll('.cm-dow')];
    dows.forEach((el, i) => { const wd = ((i % 7) + ws) % 7, got = isRed(getComputedStyle(el).fill);
      if (wd === 0 && got) sunDow++; if (got !== (wd === 0)) dowBad++; });
    box.querySelectorAll('.cm-dl').forEach(el => { dl++; if (isRed(getComputedStyle(el).fill)) dlRed++; });
    box.remove();
  }
  return {probs: probs.slice(0, 6), n: n, red: red, hol: hol, sunDow: sunDow, dowBad: dowBad, dl: dl, dlRed: dlRed}; }"""

PNG_RED_JS = """async ([tid, opts]) => {
  const CM = CalendarMaker, T = CM.templates.get(tid), st = {year: 2027, weekStart: 1, title: '', opts: {[tid]: opts}}, out = {};
  const want = [['jan26', 0, 26], ['jan3', 0, 3], ['jan27', 0, 27], ['jan2', 0, 2], ['nov13', 10, 13], ['nov12', 10, 12]];
  const pages = T.pages ? [0, 10] : [0];
  for (const page of pages) {
    const blob = await CM.exporter.renderPng(T, st, {}, 'phone', true, page);
    const bmp = await createImageBitmap(blob), cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
    const c = cv.getContext('2d'); c.drawImage(bmp, 0, 0);
    const svg = CM.render.buildSvg(T, st, {format: 'phone', idPrefix: 'pr-', photos: {}, showPlaceholders: true, embedFonts: true, page: page});
    const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px;opacity:0;pointer-events:none'; box.innerHTML = svg; document.body.appendChild(box);
    const s = box.querySelector('svg'); s.style.width = '1080px'; s.style.height = '1920px'; s.style.display = 'block';
    await document.fonts.ready; await new Promise(r => setTimeout(r, 150));
    const sr = s.getBoundingClientRect();
    for (const [k, m, d] of want) {
      const el = s.querySelector('.cm-d[data-m="' + m + '"][data-d="' + d + '"]'); if (!el) continue;
      const r = el.getBoundingClientRect();
      const x = Math.max(0, Math.floor(r.left - sr.left)), y = Math.max(0, Math.floor(r.top - sr.top)), w = Math.ceil(r.width), h = Math.ceil(r.height);
      const px = c.getImageData(x, y, Math.max(1, w), Math.max(1, h)).data; let red = 0;
      for (let i = 0; i < px.length; i += 4) { const R = px[i], G = px[i + 1], B = px[i + 2]; if (R >= 160 && R - G >= 90 && R - B >= 60) red++; }
      out[k] = red;
    }
    box.remove();
  }
  return out; }"""

FOOT_TXT = '\u00a9 %d \u00b7 Design and developed by Build with Rakesh' % datetime.date.today().year

# The credit line is drawn on every calendar: once per page, inside the page, not touching any date, weekday letter or month name.
FOOT_JS = """([tid, fmt, opts]) => {
  const CM = CalendarMaker, T = CM.templates.get(tid), pages = T.pages || 1, out = [];
  const W = CM.formats[fmt].W, H = CM.formats[fmt].H;
  for (let pg = 0; pg < pages; pg++) {
    const svg = CM.render.buildSvg(T, {year: 2027, weekStart: pg % 2, title: '', opts: {[tid]: opts}}, {format: fmt, idPrefix: 'f-', photos: {}, showPlaceholders: true, page: pg});
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-5000px;top:0;width:1000px'; box.innerHTML = svg; document.body.appendChild(box);
    const f = box.querySelectorAll('.cm-foot'); const r = {n: f.length, text: f[0] && f[0].textContent, hits: [], inside: false, size: 0};
    if (f.length) {
      const fb = f[0].getBBox(); r.size = +f[0].getAttribute('font-size'); r.inside = fb.x >= 0 && fb.y >= 0 && fb.x + fb.width <= W && fb.y + fb.height <= H;
      box.querySelectorAll('.cm-d, .cm-dow, .cm-dl, .cm-mn').forEach(el => { const b = el.getBBox();
        if (b.x < fb.x + fb.width && fb.x < b.x + b.width && b.y < fb.y + fb.height && fb.y < b.y + b.height) r.hits.push(el.getAttribute('class') + ' ' + el.textContent); });
    }
    box.remove(); out.push(r);
  }
  return out; }"""

FOOT_PNG_JS = """async ([tid, fmt]) => {
  const CM = CalendarMaker, T = CM.templates.get(tid), st = {year: 2027, weekStart: 0, title: '', opts: {}}, F = CM.formats[fmt];
  const blob = await CM.exporter.renderPng(T, st, {}, fmt, true, 0);
  const bmp = await createImageBitmap(blob), cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
  const c = cv.getContext('2d'); c.drawImage(bmp, 0, 0);
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-5000px;top:0;width:1000px';
  box.innerHTML = CM.render.buildSvg(T, st, {format: fmt, idPrefix: 'fp-', photos: {}, showPlaceholders: true, page: 0}); document.body.appendChild(box);
  const fb = box.querySelector('.cm-foot').getBBox(); box.remove();
  const k = bmp.width / F.W, x = Math.floor(fb.x * k), y = Math.floor(fb.y * k), w = Math.ceil(fb.width * k), h = Math.ceil(fb.height * k);
  const px = c.getImageData(x, y, w, h).data; let sum = 0, sq = 0, n = 0;
  for (let i = 0; i < px.length; i += 4) { const L = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; sum += L; sq += L * L; n++; }
  const mean = sum / n; return {w: bmp.width, h: bmp.height, std: Math.sqrt(sq / n - mean * mean), box: [x, y, w, h]}; }"""

def foot_suite(b):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(400)
    OPT2 = {'minimal-mono': {'theme': 'dark'}, 'midnight-neon': {'glow': 'lime'}, 'rangoli-festive': {'palette': 'peacock'}, 'chalk-kids': {'board': 'black'}, 'desk-planner': {'accent': 'teal'}}
    for tid in ALL_TIDS:
        nm = pg.evaluate("t => CalendarMaker.templates.get(t).name", tid)
        for fmt in ('phone', 'print'):
            for opts in ([{}, OPT2[tid]] if tid in OPT2 else [{}]):
                r = pg.evaluate(FOOT_JS, [tid, fmt, opts])
                check('[%s] %s%s: credit line drawn once on each of %d page(s), small, inside the page, not touching any date or month name' % (nm, fmt, ' %s' % opts if opts else '', len(r)),
                      all(x['n'] == 1 and x['text'] == FOOT_TXT and x['inside'] and 9 <= x['size'] <= 16 and not x['hits'] for x in r), [x for x in r if x['n'] != 1 or x['hits'] or not x['inside']][:2] or r[0])
        for fmt in ('phone', 'print'):
            r = pg.evaluate(FOOT_PNG_JS, [tid, fmt])
            check('[%s] exported %s PNG shows the credit line (text pixels in its spot)' % (nm, fmt), r['std'] > 6, r)
    check('credit line checks: no page errors', not errs, errs)
    ctx.close()

def red_suite(b):
    ctx = b.new_context(viewport={'width': 1440, 'height': 900})
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(400)
    OPT2 = {'minimal-mono': {'theme': 'dark'}, 'midnight-neon': {'glow': 'pink'}, 'rangoli-festive': {'palette': 'peacock'}, 'chalk-kids': {'board': 'black'}, 'desk-planner': {'accent': 'teal'}}
    for tid in ALL_TIDS:
        nm = pg.evaluate("t => CalendarMaker.templates.get(t).name", tid)
        for year, ws, fmt, alt in [(2027, 0, 'phone', False), (2027, 1, 'print', False), (2030, 0, 'print', True), (2030, 1, 'phone', True)]:
            opts = OPT2.get(tid, {}) if alt else {}
            r = pg.evaluate(RED_JS, [tid, year, ws, fmt, opts])
            sundays = sum(1 for m in range(1, 13) for d in range(1, 32) if _valid(year, m, d) and datetime.date(year, m, d).weekday() == 6)
            hol_sun = sum(1 for (m, d) in [(1, 26), (8, 15), (10, 2), (12, 25)] if datetime.date(year, m, d).weekday() == 6)
            want_red = sundays + 4 - hol_sun
            dow_ok = (r['dl'] == r['n'] and r['dlRed'] == want_red) if tid == 'desk-planner' else (r['dowBad'] == 0 and r['sunDow'] == 12)
            check('[%s] red days %d, week starts %s, %s%s: all %d Sundays and the 4 holidays red (%d red), weekdays not red, Sunday letter red' % (nm, year, 'Mon' if ws else 'Sun', fmt, ' (%s)' % opts if opts else '', sundays, want_red),
                  not r['probs'] and r['red'] == want_red and r['hol'] == 4 and r['n'] in (365, 366) and dow_ok, r)
    for tid in ALL_TIDS:
        nm = pg.evaluate("t => CalendarMaker.templates.get(t).name", tid)
        r = pg.evaluate(PNG_RED_JS, [tid, {}])
        check('[%s] exported PNG (Monday first, 2027): 26 Jan (Tue) and 3 Jan (Sun) are red pixels; 27 Jan, 2 Jan (Sat) and 13 Nov (Sat, not a holiday) are not' % nm,
              len(r) == 6 and r['jan26'] > 8 and r['jan3'] > 8 and r['nov13'] == 0 and r['jan27'] == 0 and r['jan2'] == 0 and r['nov12'] == 0, r)
    lab = pg.evaluate("""() => { const CM = CalendarMaker, out = {};
      for (const T of CM.templates.all()) { if (T.status !== 'ready') continue; const pg = T.pages ? 10 : 0;
        const d = document.createElement('div'); d.innerHTML = CM.render.buildSvg(T, {year: 2027, weekStart: 0, title: '', opts: {}}, {format: 'phone', page: pg});
        const e = d.querySelector('.cm-d[data-m="10"][data-d="13"]'); out[T.id] = [e && e.dataset.hol, e && e.dataset.red, (d.querySelector('.mp-hol, .dp-legend') || {}).textContent || '']; }
      return out; }""")
    check('13 Nov 2027 (a Saturday) is not a holiday and not red in all 11 templates (no data-hol, no data-red, no label, not in the Desk Planner legend)',
          len(lab) == 11 and all(not v[0] and not v[1] for v in lab.values()) and lab['month-per-page'][2] == '' and 'Nov' not in lab['desk-planner'][2] and 'Diwali' not in str(lab), lab)
    check('red day checks: no page errors', not errs, errs)
    ctx.close()

def _valid(y, m, d):
    try:
        datetime.date(y, m, d); return True
    except ValueError:
        return False

def mean_err(a, b):
    from PIL import ImageChops, ImageStat
    d = ImageChops.difference(a.convert('RGB'), b.convert('RGB'))
    return sum(ImageStat.Stat(d).mean) / 3

def r5_suite(b):
    from PIL import ImageStat
    import zipfile
    dash = [chr(0x2014), chr(0x2013)]
    for T in R5:
        if os.environ.get('R5IDS') and T['id'] not in os.environ['R5IDS'].split(','): continue
        tid, nm = T['id'], T['name']
        P = 'r6-' if T.get('r6') else 'r5-'
        def ck(label, ok, detail=''):
            check('[%s] %s' % (nm, label), ok, detail)
        ctx = b.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
        t = ctx.new_page(); tlogs = []; choosers = []
        t.on('console', lambda m: tlogs.append((m.type, m.text)) if m.type in ('error', 'warning') else None)
        t.on('pageerror', lambda e: tlogs.append(('pageerror', str(e))))
        t.on('requestfailed', lambda r: tlogs.append(('requestfailed', r.url[:100])))
        t.goto(URL); t.wait_for_selector('html[data-ready="1"]'); t.wait_for_timeout(300)
        t.locator('.tcard', has_text=nm).click(); t.wait_for_timeout(500)
        ck('template card selects it and the preview is drawn', t.get_attribute('.tcard[aria-pressed="true"] strong', 'class') is None and t.inner_text('.tcard[aria-pressed="true"] strong') == nm and nm in (t.get_attribute('#preview svg', 'aria-label') or ''), t.get_attribute('#preview svg', 'aria-label'))
        nhits = t.locator('#preview .cm-hit').count()
        want_hits = 1 if T['multi'] else len(T['slots'])
        ck('preview has one clickable frame per photo slot on screen (%d)' % want_hits, nhits == want_hits, nhits)
        ck('thumbnail grid lists %d slots' % len(T['slots']), t.locator('#slots .slot').count() == len(T['slots']) and t.inner_text('#photo-count') == '0 of %d' % len(T['slots']), t.inner_text('#photo-count'))
        fams = t.evaluate("[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/\"/g, ''))")
        ck('its embedded font (%s) is loaded and used' % T['fam'], T['fam'] in fams, fams)

        # all 12 months, both formats, both week starts, leap and non-leap years
        for year, ws, fmt in [(2027, 0, 'phone'), (2028, 1, 'print'), (2024, 1, 'phone'), (2100, 0, 'print')]:
            r = t.evaluate(GRID_JS, [tid, year, ws, fmt])
            exp_days = 365 + (1 if (year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)) else 0)
            ck('all 12 months correct for %d, week starts %s, %s (days, columns, rows, names)' % (year, 'Mon' if ws else 'Sun', fmt),
               not r['probs'] and r['days'] == exp_days and r['dow'] == 7 * (12 if not T['multi'] else 12), r)

        # year switching in the UI
        t.click('#year-next'); t.wait_for_timeout(300)
        if T['multi']: t.select_option('#pg-select', '1'); t.wait_for_timeout(250)
        feb = t.evaluate("document.querySelectorAll('#preview .cm-d[data-m=\"1\"]').length")
        txt = t.evaluate("document.querySelector('#preview svg').textContent")
        ck('year picker + goes to 2028: February has 29 days and 2028 shows in the calendar', feb == 29 and '2028' in txt, (feb, '2028' in txt))
        t.fill('#year', '2027'); t.press('#year', 'Enter'); t.wait_for_timeout(300)
        feb = t.evaluate("document.querySelectorAll('#preview .cm-d[data-m=\"1\"]').length")
        ck('typing 2027 goes back: February has 28 days', feb == 28 and t.input_value('#year') == '2027', feb)
        if T['multi']: t.select_option('#pg-select', '0'); t.wait_for_timeout(250)

        # pager (multi page)
        if T['multi']:
            ck('page selector is visible with 12 months, prev disabled on January', t.is_visible('#pager') and t.locator('#pg-select option').count() == 12 and t.is_disabled('#pg-prev') and t.input_value('#pg-select') == '0')
            t.click('#pg-next'); t.wait_for_timeout(250)
            ck('next arrow shows February (page 2): its grid and its own photo frame', t.input_value('#pg-select') == '1' and t.locator('#preview .cm-hit[data-slot="m1"]').count() == 1 and t.locator('#preview .cm-d[data-m="1"]').count() == 28 and t.locator('#preview .cm-d[data-m="0"]').count() == 0)
            t.select_option('#pg-select', '11'); t.wait_for_timeout(250)
            ck('selector jumps to December and next is disabled', t.is_disabled('#pg-next') and t.locator('#preview .cm-d[data-m="11"]').count() == 31)
            t.select_option('#pg-select', '0'); t.wait_for_timeout(250)
        else:
            ck('no page selector for single page templates', not t.is_visible('#pager'))

        # photos: click empty frame (picker), drag and drop in the frame
        with t.expect_file_chooser() as fc:
            t.locator('#preview .cm-hit[data-slot="%s"]' % T['pick']).dispatch_event('click')
        fc.value.set_files(os.path.join(FIX, 'test-tall.jpg'))
        t.wait_for_selector('.slot[data-slot="%s"].filled' % T['pick']); t.wait_for_timeout(300)
        t.on('filechooser', lambda f: choosers.append(f))
        ck('click on the empty frame opens the picker and the photo lands in that frame', t.locator('#preview image[data-slot="%s"]' % T['pick']).count() == 1)
        if T['multi']:
            t.click('#pg-next'); t.wait_for_timeout(250)
        data = base64.b64encode(open(os.path.join(FIX, 'test-wide2.jpg'), 'rb').read()).decode()
        t.evaluate("""async ([b64, slot]) => {
          const bin = atob(b64); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const file = new File([arr], 'dropped.jpg', { type: 'image/jpeg' });
          const dt = new DataTransfer(); dt.items.add(file);
          const el = document.querySelector('#preview .cm-hit[data-slot="' + slot + '"]');
          el.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
          el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
        }""", [data, T['drop']])
        t.wait_for_function("s => document.querySelector('.slot[data-slot=\"' + s + '\"]').classList.contains('filled') && CalendarMaker.app.photos()[CalendarMaker.app.state().templateId + '/' + s].name === 'dropped.jpg'", arg=T['drop'], timeout=8000)
        t.wait_for_timeout(300)
        n_filled = 1 if T['pick'] == T['drop'] else 2
        ck('drag and drop onto a frame on the calendar fills (or replaces) that slot', t.locator('#preview image[data-slot="%s"]' % T['drop']).count() == 1 and t.inner_text('#photo-count').startswith('%d of' % n_filled), t.inner_text('#photo-count'))
        if T['multi']:
            ck('the drop landed on the page on screen (February) and the toolbar opened for it', t.input_value('#pg-select') == '1' and not t.evaluate("document.getElementById('toolbar').hidden"))
            t.click('.slot[data-slot="m0"]'); t.wait_for_timeout(300)
            ck('clicking the January thumbnail jumps to the January page and selects it', t.input_value('#pg-select') == '0' and t.locator('#preview .cm-hit.selected[data-slot="m0"]').count() == 1)

        # zoom, pan, drag with the toolbar
        slot = T['pick']
        t.click('.slot[data-slot="%s"]' % slot); t.wait_for_timeout(300)
        def pst():
            return t.evaluate("s => { const p = CalendarMaker.app.photos()[CalendarMaker.app.state().templateId + '/' + s]; return {zoom: p.zoom, px: p.px, py: p.py}; }", slot)
        def geo():
            return t.evaluate("""s => { const i = document.querySelector('#preview image[data-slot="' + s + '"]');
              const bx = +i.dataset.bx, by = +i.dataset.by, bw = +i.dataset.bw, bh = +i.dataset.bh;
              const x = +i.getAttribute('x'), y = +i.getAttribute('y'), w = +i.getAttribute('width'), h = +i.getAttribute('height');
              return {x, y, w, h, cx: x + w / 2 - (bx + bw / 2), cy: y + h / 2 - (by + bh / 2),
                covers: x <= bx + 0.02 && y <= by + 0.02 && x + w >= bx + bw - 0.02 && y + h >= by + bh - 0.02}; }""", slot)
        ck('selecting a filled frame shows the toolbar with zoom - / + and sliders', t.is_visible('#toolbar') and t.is_visible('#zoom-out') and t.is_visible('#zoom-in') and t.is_visible('#sl-px'))
        g0 = geo()
        for _ in range(3): t.click('#zoom-in')
        t.wait_for_timeout(150)
        g1 = geo()
        ck('zoom + three times: 130%, the photo grows and still covers the frame', abs(pst()['zoom'] - 1.3) < 1e-9 and g1['w'] > g0['w'] and g1['covers'], (pst(), g0['w'], g1['w']))
        t.click('#zoom-out'); t.wait_for_timeout(100)
        ck('zoom - gives 120%', abs(pst()['zoom'] - 1.2) < 1e-9)
        t.eval_on_selector('#sl-px', "e => { e.value = 60; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        t.eval_on_selector('#sl-py', "e => { e.value = -40; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        t.wait_for_timeout(200)
        g2 = geo()
        ck('Left / right and Up / down sliders move the photo and keep the frame covered (auto zoom framing)', g2['cx'] > 1 and g2['cy'] < -1 and g2['covers'] and abs(pst()['px'] - 0.6) < 1e-9, (g2['cx'], g2['cy'], pst()))
        # mouse drag on the photo
        t.eval_on_selector('#sl-px', "e => { e.value = 0; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        t.eval_on_selector('#sl-py', "e => { e.value = 0; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        t.wait_for_timeout(200)
        pt = t.evaluate(VIS_JS, slot)
        if pt is None:
            t.evaluate("document.getElementById('preview-pane').scrollTop = 0"); t.wait_for_timeout(200); pt = t.evaluate(VIS_JS, slot)
        ga = geo()
        t.mouse.move(pt[0], pt[1]); t.mouse.down()
        for i in range(1, 9): t.mouse.move(pt[0] + 3 * i, pt[1] + 2 * i)
        t.mouse.up(); t.wait_for_timeout(300)
        gb = geo(); sb = pst()
        ck('dragging the photo inside its frame pans it, the sliders follow and it still covers', (abs(gb['cx'] - ga['cx']) > 1 or abs(gb['cy'] - ga['cy']) > 1) and gb['covers'] and (sb['px'] != 0 or sb['py'] != 0), (ga['cx'], gb['cx'], sb))
        t.mouse.dblclick(pt[0], pt[1]); t.wait_for_timeout(300)
        ck('double-click on the photo resets zoom and position', pst() == {'zoom': 1, 'px': 0, 'py': 0}, pst())
        t.click('#zoom-in'); t.click('#zoom-in')
        t.eval_on_selector('#sl-px', "e => { e.value = 35; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }")
        t.wait_for_timeout(500)
        # toolbar drag + dock
        r0 = t.evaluate("(() => { const r = document.getElementById('toolbar').getBoundingClientRect(); return [r.left, r.top]; })()")
        hb = t.locator('#tb-head').bounding_box()
        t.mouse.move(hb['x'] + 10, hb['y'] + 10); t.mouse.down()
        for i in range(1, 11): t.mouse.move(hb['x'] + 10 - 40 * i, hb['y'] + 10 + 15 * i)
        t.mouse.up(); t.wait_for_timeout(250)
        r1 = t.evaluate("(() => { const r = document.getElementById('toolbar'); const b = r.getBoundingClientRect(); return [b.left, b.top, r.dataset.mode]; })()")
        ck('the toolbar drags by its header and can be docked back with the dock button', abs(r1[0] - (r0[0] - 400)) < 4 and r1[2] == 'free' and not t.evaluate("window.getSelection().toString()"), (r0, r1))
        t.click('#tb-dock'); t.wait_for_timeout(250)
        ck('dock snaps the toolbar to the top right again', t.evaluate("document.getElementById('toolbar').dataset.mode") == 'dock')
        t.click('#tb-min'); t.wait_for_timeout(200)
        pb = t.locator('#tb-expand').bounding_box()
        t.mouse.move(pb['x'] + 20, pb['y'] + 12); t.mouse.down()
        for i in range(1, 9): t.mouse.move(pb['x'] + 20 - 30 * i, pb['y'] + 12 + 20 * i)
        t.mouse.up(); t.wait_for_timeout(250)
        pb2 = t.locator('#tb-expand').bounding_box()
        ck('the minimized pill drags too and stays minimized', pb2 is not None and abs(pb2['x'] - (pb['x'] - 240)) < 5 and t.is_visible('#tb-expand'), (pb, pb2))
        t.evaluate("document.getElementById('tb-expand').click()"); t.wait_for_timeout(200)
        t.click('#tb-dock') if t.is_visible('#tb-dock') else None
        t.wait_for_timeout(250)
        st_before = pst()

        # persistence after reload
        t.reload(); t.wait_for_selector('html[data-ready="1"]'); t.wait_for_timeout(500)
        ck('after reload the template, photos, zoom and position are restored', t.inner_text('.tcard[aria-pressed="true"] strong') == nm and pst() == st_before and t.inner_text('#photo-count').startswith('%d of' % n_filled), (st_before, pst()))

        # remove with undo from the thumbnail grid
        if T['multi']: t.click('.slot[data-slot="%s"]' % slot); t.wait_for_timeout(250)
        label = t.evaluate("s => CalendarMaker.templates.get(CalendarMaker.app.state().templateId).slots.find(x => x.id === s).label", slot)
        n_ch = len(choosers)
        xb = t.locator('.slot-x[data-remove="%s"]' % slot)
        ck('thumbnail x button: aria-label "Remove %s photo", 28px or larger, only on filled slots' % label, xb.get_attribute('aria-label') == 'Remove %s photo' % label and t.evaluate("s => document.querySelector('.slot-x[data-remove=\"' + s + '\"]').getBoundingClientRect().width", slot) >= 28 and t.locator('.slot-x').count() == n_filled)
        t.hover('.slot[data-slot="%s"]' % slot); t.wait_for_timeout(150)
        xb.click(); t.wait_for_timeout(350)
        ck('x removes the photo without opening the picker, closes the toolbar and shows "%s photo removed" with Undo' % label,
           not t.locator('.slot[data-slot="%s"].filled' % slot).count() and len(choosers) == n_ch and t.evaluate("document.getElementById('toolbar').hidden") and ('%s photo removed' % label) in t.inner_text('#toast') and t.is_visible('#toast-undo'), t.inner_text('#toast'))
        t.wait_for_timeout(300)
        in_db = t.evaluate("""k => new Promise(r => { const q = indexedDB.open('calendar-maker'); q.onsuccess = () => { const g = q.result.transaction('photos').objectStore('photos').get(k); g.onsuccess = () => r(!!g.result); }; })""", tid + '/' + slot)
        ck('removed photo is gone from IndexedDB', not in_db)
        t.click('#toast-undo'); t.wait_for_timeout(350)
        ck('Undo restores the photo with its zoom and position', pst() == st_before and t.locator('.slot[data-slot="%s"].filled' % slot).count() == 1, pst())
        t.wait_for_timeout(300)
        t.reload(); t.wait_for_selector('html[data-ready="1"]'); t.wait_for_timeout(500)
        ck('restored photo survives a reload', pst() == st_before)
        t.focus('.slot-x[data-remove="%s"]' % slot); t.keyboard.press('Enter'); t.wait_for_timeout(300)
        t.wait_for_timeout(400)
        t.reload(); t.wait_for_selector('html[data-ready="1"]'); t.wait_for_timeout(500)
        ck('removing again (keyboard) is permanent after reload', t.locator('.slot[data-slot="%s"].filled' % slot).count() == 0 and t.inner_text('#photo-count').startswith('%d of' % (n_filled - 1)), t.inner_text('#photo-count'))
        # fill again for exports and screenshots
        t.evaluate("document.getElementById('toast') && (document.getElementById('toast').hidden = true)")
        with t.expect_file_chooser() as fc:
            t.click('.slot[data-slot="%s"]' % slot)
        fc.value.set_files(os.path.join(FIX, 'test-tall.jpg' if slot != 'hero' else 'test-wide.jpg'))
        t.wait_for_selector('.slot[data-slot="%s"].filled' % slot); t.wait_for_timeout(400)
        if not T['multi'] and tid != 'minimal-mono':
            for sl2, fx in zip([x for x in T['slots'] if x != slot][:4], ['test-wide.jpg', 'test-square.png', 'test-tall.jpg', 'test-wide2.jpg']):
                if t.locator('.slot[data-slot="%s"].filled' % sl2).count(): continue
                with t.expect_file_chooser() as fc:
                    t.click('.slot[data-slot="%s"]' % sl2)
                fc.value.set_files(os.path.join(FIX, fx)); t.wait_for_selector('.slot[data-slot="%s"].filled' % sl2)
            t.wait_for_timeout(400)
        t.click('#tb-close') if t.is_visible('#tb-close') else None
        t.wait_for_timeout(300)

        # template option (look / glow)
        if T['opt']:
            oid, ov, olabel = T['opt']
            bg0 = t.evaluate("document.querySelector('#preview svg').innerHTML.replace(/<image[^>]*>/g, '')")
            t.locator('#row-opts button', has_text=olabel).click(); t.wait_for_timeout(300)
            bg1 = t.evaluate("document.querySelector('#preview svg').innerHTML.slice(0, 4000)")
            changed = t.evaluate("document.querySelector('#preview svg').innerHTML.replace(/<image[^>]*>/g, '')") != bg0
            ck('option "%s" switches the look and is remembered after reload' % olabel, changed, oid)
            t.wait_for_timeout(300)
            t.reload(); t.wait_for_selector('html[data-ready="1"]'); t.wait_for_timeout(500)
            ck('option choice persists (button pressed after reload)', t.locator('#row-opts button', has_text=olabel).get_attribute('aria-pressed') == 'true')
        else:
            ck('no extra option row for this template', t.locator('#row-opts .row').count() == 0)

        # single fold per section on laptop widths
        for vw, vh in [(1440, 900), (1366, 768), (1360, 768)]:
            t.set_viewport_size({'width': vw, 'height': vh}); t.wait_for_timeout(300)
            fo = t.evaluate("() => ({cards: [...document.querySelectorAll('.card')].map(c => { const s = c.closest('.step'), was = s && s.hidden; if (was) s.hidden = false; const h = Math.round(c.getBoundingClientRect().height); if (was) s.hidden = true; return h; }), stage: Math.round(document.getElementById('stage').getBoundingClientRect().height), ih: innerHeight, sw: document.documentElement.scrollWidth, iw: innerWidth})")
            ck('%dx%d: every section card fits one screen (tallest %d of %d px), stage fits, no sideways scroll' % (vw, vh, max(fo['cards']), vh), max(fo['cards']) <= vh - 24 and fo['stage'] <= vh and fo['sw'] <= fo['iw'], fo)
        # screenshots
        t.set_viewport_size({'width': 1440, 'height': 900}); t.wait_for_timeout(400)
        t.screenshot(path=os.path.join(OUT, P + '%s-desktop-1440.png' % tid))
        t.locator('#preview').screenshot(path=os.path.join(OUT, P + '%s-preview.png' % tid))
        t.screenshot(path=os.path.join(OUT, P + '%s-desktop-1440-b.png' % tid))
        t.set_viewport_size({'width': 1366, 'height': 768}); t.wait_for_timeout(400)
        t.screenshot(path=os.path.join(OUT, P + '%s-desktop-1366.png' % tid))
        t.set_viewport_size({'width': 1440, 'height': 900}); t.wait_for_timeout(300)

        # PNG exports
        def export(btn, name, size):
            with t.expect_download(timeout=120000) as dl:
                t.click(btn)
            path = os.path.join(OUT, name); dl.value.save_as(path)
            return path
        pp = export('#dl-phone', P + '%s-export-phone.%s' % (tid, 'zip' if T['multi'] else 'png'), None)
        if T['multi']:
            zf = zipfile.ZipFile(pp)
            names = zf.namelist()
            ck('PNG phone export of a multi-page template downloads one ZIP with 12 valid PNGs (1080x1920), January to December', zf.testzip() is None and len(names) == 12 and names[0].endswith('page-01-january.png') and names[11].endswith('page-12-december.png') and all(Image.open(io.BytesIO(zf.read(n))).size == (1080, 1920) for n in names), names[:2])
            ims = [Image.open(io.BytesIO(zf.read(n))).convert('RGB').resize((54, 96)) for n in (names[0], names[1], names[11])]
            ck('the ZIP pages are different from each other (month specific) and not blank', mean_err(ims[0], ims[1]) > 2 and mean_err(ims[0], ims[2]) > 2 and ImageStat.Stat(ims[0]).stddev[0] > 20, '')
            t.click('#seg-export button[data-v="one"]'); t.wait_for_timeout(200)
            pp = export('#dl-phone', P + '%s-export-phone-one.png' % tid, None)
            ck('"This month" exports a single PNG, 1080 x 1920', Image.open(pp).size == (1080, 1920) and pp.endswith('.png'))
        else:
            im = Image.open(pp)
            ck('phone PNG export is 1080 x 1920 and has real content', im.size == (1080, 1920) and im.format == 'PNG' and ImageStat.Stat(im.convert('L')).stddev[0] > 25, (im.size, ImageStat.Stat(im.convert('L')).stddev))
        # the photo really is in the export (compare the centre of the photo frame with the source photo)
        ex = Image.open(pp).convert('RGB')
        slot_for_cmp = ('m%d' % 0) if tid == 'polaroid-wall' else T['pick']
        if T['multi']:
            slot_for_cmp = None
        if slot_for_cmp:
            lay = t.evaluate("([tid, s]) => CalendarMaker.templates.get(tid).layout(1000, 1777.78)[s]", [tid, slot_for_cmp])
            fix = 'test-wide.jpg' if slot_for_cmp == 'hero' else 'test-tall.jpg'
            src = Image.open(os.path.join(FIX, fix)).convert('RGB')
            bw_, bh_ = lay['w'], lay['h']; ar = bw_ / bh_
            sw_, sh_ = src.size
            if sw_ / sh_ > ar: cw_, ch_ = sh_ * ar, sh_
            else: cw_, ch_ = sw_, sw_ / ar
            cx_, cy_ = sw_ / 2, sh_ / 2
            fr = 0.3
            crop = src.crop((int(cx_ - cw_ * fr), int(cy_ - ch_ * fr), int(cx_ + cw_ * fr), int(cy_ + ch_ * fr)))
            k = 1.08
            reg = ex.crop((int((lay['x'] + bw_ * (0.5 - fr)) * k), int((lay['y'] + bh_ * (0.5 - fr)) * k), int((lay['x'] + bw_ * (0.5 + fr)) * k), int((lay['y'] + bh_ * (0.5 + fr)) * k)))
            err = mean_err(reg.resize((60, 60)), crop.resize((60, 60)))
            ck('the exported PNG contains the photo in its frame (mean colour error %.1f vs the source)' % err, err < 32, round(err, 1))
        pr = export('#dl-print', P + '%s-export-print-A3.png' % tid, None)
        im = Image.open(pr)
        ck('print PNG export is 2480 x 3508 with real content', im.size == (2480, 3508) and ImageStat.Stat(im.convert('L').resize((124, 175))).stddev[0] > 25, im.size)
        if T['multi']:
            t.click('#seg-export button[data-v="all"]'); t.wait_for_timeout(200)

        # PDF through the print CSS
        t.evaluate("document.querySelector('#seg-format button[data-v=\"print\"]').click()")
        for paper, pw_, ph_ in [('A3', ('841', '842'), ('1190', '1191')), ('A4', ('595', '596'), ('841', '842'))]:
            t.select_option('#paper', paper)
            info_pages = t.evaluate("CalendarMaker.app.prepPrint().pages")
            t.wait_for_timeout(500)
            pdf = os.path.join(OUT, P + '%s-%s.pdf' % (tid, paper))
            t.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
            info = subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout
            pages = int([l for l in info.splitlines() if l.startswith('Pages')][0].split()[-1])
            psize = [l for l in info.splitlines() if l.startswith('Page size')][0]
            want = 12 if T['multi'] else 1
            ck('PDF %s: %d page(s), portrait %s' % (paper, want, paper), pages == want and info_pages == want and abs(float(psize.split()[2]) - float(pw_[0])) < 1.5 and abs(float(psize.split()[4]) - float(ph_[0])) < 1.5, (pages, psize))
            ptxt = subprocess.run(['pdftotext', pdf, '-'], capture_output=True, text=True).stdout
            ck('PDF %s: the credit line "%s" is printed on every page' % (paper, FOOT_TXT), ' '.join(ptxt.split()).count(FOOT_TXT) == want, ' '.join(ptxt.split())[-120:])
            if paper == 'A3':
                subprocess.run(['pdftoppm', '-r', '30', '-png', pdf, os.path.join(OUT, P + '%s-pdf' % tid)], check=False)
                pngs = sorted(f for f in os.listdir(OUT) if f.startswith(P + '%s-pdf' % tid) and f.endswith('.png'))
                im0 = Image.open(os.path.join(OUT, pngs[0])); im1 = Image.open(os.path.join(OUT, pngs[-1]))
                ck('PDF pages are not blank%s' % (' and each month page differs' if T['multi'] else ''), ImageStat.Stat(im0.convert('L')).stddev[0] > 20 and (not T['multi'] or (len(pngs) == 12 and mean_err(im0, im1) > 2)), len(pngs))
                for f in pngs[1:]:
                    os.remove(os.path.join(OUT, f))
        t.evaluate("CalendarMaker.exporter.cleanupPrint()")
        t.evaluate("document.querySelector('#seg-format button[data-v=\"phone\"]').click()")

        # no em or en dash anywhere visible (UI text and calendar text)
        vis = t.evaluate("document.body.innerText + ' ' + document.querySelector('#preview svg').textContent + ' ' + [...document.querySelectorAll('[aria-label],[title],[placeholder]')].map(e => (e.getAttribute('aria-label') || '') + (e.title || '') + (e.placeholder || '')).join(' ')")
        ck('no em or en dashes in the UI or in the calendar', not any(d in vis for d in dash))
        ck('no console errors or warnings, no failed requests', not tlogs, tlogs)
        ctx.close()

        # mobile 390x844 (touch)
        mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        m = mctx.new_page(); mlg = []
        m.on('console', lambda x: mlg.append((x.type, x.text)) if x.type in ('error', 'warning') else None)
        m.on('pageerror', lambda e: mlg.append(('pageerror', str(e))))
        m.goto(URL); m.wait_for_selector('html[data-ready="1"]'); m.wait_for_timeout(300)
        m.locator('.tcard', has_text=nm).tap(); m.wait_for_timeout(500)
        for sl2, fx in zip(T['slots'][:3] if tid != 'month-per-page' else ['m0'], ['test-tall.jpg', 'test-wide.jpg', 'test-square.png']):
            with m.expect_file_chooser() as fc:
                m.tap('.slot[data-slot="%s"]' % sl2)
            fc.value.set_files(os.path.join(FIX, fx)); m.wait_for_selector('.slot[data-slot="%s"].filled' % sl2); m.wait_for_timeout(250)
        m.wait_for_timeout(400)
        mo = m.evaluate("() => ({sw: document.documentElement.scrollWidth, iw: innerWidth, pw: Math.round(document.getElementById('preview').getBoundingClientRect().width), xs: [...document.querySelectorAll('.slot-x')].map(x => [getComputedStyle(x).opacity, Math.round(x.getBoundingClientRect().width)]), small: [...document.querySelectorAll('button')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 34).length})")
        ck('mobile 390: no sideways scroll, preview is large enough, remove x always visible (36px), tap targets ok', mo['sw'] <= mo['iw'] and mo['pw'] > 150 and mo['xs'] and all(o == '1' and w >= 36 for o, w in mo['xs']) and mo['small'] == 0, mo)
        first = T['slots'][0]
        m.tap('.slot[data-slot="%s"]' % first); m.wait_for_timeout(400)
        bar = m.evaluate("(() => { const t = document.getElementById('toolbar'); const r = t.getBoundingClientRect(); return {hidden: t.hidden, mode: t.dataset.mode, bottom: Math.round(r.bottom), ih: innerHeight, w: Math.round(r.width)}; })()")
        ck('mobile 390: selecting a photo shows the bottom bar (no dragging on phone)', not bar['hidden'] and bar['mode'] == 'sheet' and abs(bar['bottom'] - bar['ih']) < 2 and bar['w'] >= 388, bar)
        m.tap('#zoom-in'); m.wait_for_timeout(200)
        mz = m.evaluate("s => CalendarMaker.app.photos()[CalendarMaker.app.state().templateId + '/' + s].zoom", first)
        ck('mobile 390: zoom + works on touch', abs(mz - 1.1) < 1e-9, mz)
        m.tap('#tb-close'); m.wait_for_timeout(300)
        m.screenshot(path=os.path.join(OUT, P + '%s-mobile-390.png' % tid), full_page=True)
        m.screenshot(path=os.path.join(OUT, P + '%s-mobile-390-top.png' % tid))
        ck('mobile: no console errors', not mlg, mlg)
        mctx.close()

def finish():
    failed = [r for r in results if not r[1]]
    print('\n%d checks, %d failed' % (len(results), len(failed)))
    with open(os.path.join(OUT, 'results.txt'), 'w') as f:
        for n, ok, d in results: f.write(('PASS ' if ok else 'FAIL ') + n + (' - ' + str(d) if d != '' else '') + '\n')
    return 1 if failed else 0

# The app is a 3 step flow, so a control can be on a step that is not showing. The feature tests below open that step first
# (through CalendarMaker.app.goStep, which keeps the selection). The stepper and Back / Next are tested by real clicks in flow_suite.
STEP_OF = "e => { const s = e.closest('.step'); return s && s.hidden ? +s.id.split('-')[1] : 0; }"

def reveal(loc):
    if loc.count():
        n = loc.first.evaluate(STEP_OF)
        if n:
            loc.page.evaluate('n => CalendarMaker.app.goStep(n)', n)

def _wrap(cls, name, target):
    orig = getattr(cls, name)
    def f(self, *a, **k):
        reveal(target(self, a))
        return orig(self, *a, **k)
    setattr(cls, name, f)

for _n in ('click', 'tap', 'hover', 'bounding_box', 'scroll_into_view_if_needed', 'select_option', 'fill', 'input_value'):
    _wrap(Locator, _n, lambda self, a: self)
for _n in ('click', 'tap', 'hover', 'fill', 'select_option', 'check', 'uncheck', 'focus'):
    _wrap(Page, _n, lambda self, a: self.locator(a[0]))

FLOW_JS = """() => { const q = s => document.querySelector(s), vis = e => !!e && e.getClientRects().length > 0, r = q('#preview').getBoundingClientRect();
  return { steps: [1, 2, 3].filter(i => vis(q('#step-' + i))), current: [...document.querySelectorAll('.stepper [aria-current="step"]')].map(b => +b.dataset.step),
    back: vis(q('#step-back')), next: vis(q('#step-next')) ? q('#step-next').textContent : null, focus: document.activeElement.textContent.trim(),
    pw: r.width, ph: r.height, ptop: r.top, pbottom: r.bottom, sw: document.documentElement.scrollWidth, iw: innerWidth, ih: innerHeight }; }"""

def flow_suite(b):
    for w, h, mobile in [(1440, 900, False), (1024, 580, False), (375, 740, True)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile)
        pg = ctx.new_page(); logs = []
        pg.on('pageerror', lambda e: logs.append(str(e)))
        pg.goto(URL); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(400)
        tag = '%dx%d flow: ' % (w, h)
        def ok(f, step):
            return f['steps'] == [step] and f['current'] == [step] and f['sw'] <= f['iw'] and f['ph'] >= (280 if mobile else h * .6) and f['ptop'] >= 0 and f['pbottom'] <= f['ih']
        def press(sel):
            (pg.tap if mobile else pg.click)(sel); pg.wait_for_timeout(250)
            return pg.evaluate(FLOW_JS)
        f = pg.evaluate(FLOW_JS)
        check(tag + 'a new visitor starts on step 1, preview on screen, no Back', ok(f, 1) and not f['back'] and f['next'] == 'Next: Add photos', f)
        f = press('#step-next')
        check(tag + 'Next opens step 2 and moves focus to its heading', ok(f, 2) and f['back'] and f['next'] == 'Next: Download' and f['focus'].startswith('Add your photos'), f)
        f = press('#step-next')
        check(tag + 'Next opens step 3, which has no Next', ok(f, 3) and f['back'] and f['next'] is None, f)
        check(tag + 'step 3 sums up the calendar', pg.inner_text('#dl-summary') == 'Watercolor Girl, 2027, 0 of 13 photos added.')
        f = press('#step-back')
        check(tag + 'Back returns to step 2', ok(f, 2), f)
        f = press('.stepper [data-step="1"]')
        check(tag + 'the stepper jumps to any step', ok(f, 1), f)
        press('.stepper [data-step="3"]'); pg.reload(); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(300)
        check(tag + 'the step is remembered after reload', pg.evaluate(FLOW_JS)['steps'] == [3])
        press('.stepper [data-step="1"]')
        with pg.expect_file_chooser() as fc:
            pg.locator('#preview .cm-hit[data-slot="center"]').dispatch_event('click')
        fc.value.set_files(os.path.join(FIX, 'test-tall.jpg')); pg.wait_for_selector('.slot[data-slot="center"].filled')
        check(tag + 'clicking a frame on the preview from step 1 moves to step 2', pg.evaluate(FLOW_JS)['steps'] == [2])
        press('#tb-close')
        if not mobile:
            m = pg.evaluate("(() => { const p = document.getElementById('panel-body'), n = document.getElementById('step-nav').getBoundingClientRect(); p.scrollTop = 9999; return {over: p.scrollHeight - p.clientHeight, at: p.scrollTop, y: scrollY, nb: n.bottom, ih: innerHeight}; })()")
            check(tag + 'a long step scrolls inside its panel, Back and Next stay on screen', (m['over'] <= 0 or m['at'] > 0) and m['y'] == 0 and m['nb'] <= m['ih'], m)
        pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); pg.wait_for_timeout(200)
        check(tag + 'the page scrolls down to the FAQ and footer', pg.evaluate("(() => { const r = document.getElementById('foot').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()"))
        check(tag + 'no page errors', not logs, logs)
        ctx.close()

def run():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME_PATH', '/usr/bin/google-chrome'), args=['--no-sandbox'])
        if os.environ.get('R5ONLY'):          # quick run of the new template suite only
            if not os.environ.get('NORED'): red_suite(b); foot_suite(b)
            flow_suite(b); r5_suite(b); b.close(); return finish()
        flow_suite(b)
        ctx = b.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
        pg = ctx.new_page()
        logs = []
        pg.on('console', lambda m: logs.append((m.type, m.text)) if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append(('pageerror', str(e))))
        pg.on('requestfailed', lambda r: logs.append(('requestfailed', r.url[:100])))
        pg.goto(URL)
        pg.wait_for_selector('html[data-ready="1"]')
        pg.wait_for_timeout(600)

        # ---- engine date math (pure) ----
        r = pg.evaluate("""() => {
          const c = CalendarMaker.cal; const bad = [];
          for (let y = 1900; y <= 2200; y++) for (let m = 0; m < 12; m++) {
            const d = new Date(Date.UTC(2000, m, 1)); d.setUTCFullYear(y);
            const dim = new Date(Date.UTC(2000, m + 1, 0)); dim.setUTCFullYear(y, m + 1, 0);
            if (c.weekdayOf(y, m, 1) !== d.getUTCDay() || c.daysInMonth(y, m) !== dim.getUTCDate()) bad.push([y, m]);
          }
          return { bad: bad.length, jan27: c.weekdayOf(2027, 0, 1), feb27: c.daysInMonth(2027, 1), feb28: c.daysInMonth(2028, 1),
                   leap: [1900, 2000, 2024, 2027, 2028, 2100].map(y => c.isLeapYear(y)),
                   janMon: c.monthGrid(2027, 0, 1).cells.slice(0, 7), janSun: c.monthGrid(2027, 0, 0).cells.slice(0, 7), letters: [c.weekdayLetters(0).join(''), c.weekdayLetters(1).join('')] };
        }""")
        check('engine matches Date for every month 1900-2200', r['bad'] == 0, r['bad'])
        check('Jan 1 2027 is a Friday (5)', r['jan27'] == 5, r['jan27'])
        check('Feb 2027 has 28 days', r['feb27'] == 28)
        check('Feb 2028 has 29 days', r['feb28'] == 29)
        check('leap years 1900 no, 2000 yes, 2024 yes, 2027 no, 2028 yes, 2100 no', r['leap'] == [False, True, True, False, True, False], r['leap'])
        check('Sunday-first Jan 2027 first row has 1 under Friday', r['janSun'] == [None, None, None, None, None, 1, 2], r['janSun'])
        check('Monday-first Jan 2027 first row has 1 under Friday', r['janMon'] == [None, None, None, None, 1, 2, 3], r['janMon'])
        check('weekday letters', r['letters'] == ['SMTWTFS', 'MTWTFSS'], r['letters'])

        # ---- rendered grids 2027 ----
        ms = svg_months(pg)
        check('12 month blocks in order with correct names', [m['name'] for m in ms] == MONTHS, [m['name'] for m in ms])
        check('no AGGUBER, August spelled right', 'AUGUST' in [m['name'] for m in ms] and 'AGGUBER' not in json.dumps(ms))
        check('2027 total 365 numbers', sum(len(m['nums']) for m in ms) == 365, sum(len(m['nums']) for m in ms))
        check('2027 Feb has 28 numbers', len(ms[1]['nums']) == 28)
        exp27 = [(datetime.date(2027, i + 1, 1).weekday() + 1) % 7 for i in range(12)]
        got27 = [weekday_from_svg(m, 0) for m in ms]
        check('2027 weekday of the 1st for all 12 months drawn in the right column', got27 == exp27, (got27, exp27))
        check('2027 Jan 1 drawn in Friday column', got27[0] == 5)
        check('dow header S M T W T F S', all(m['dow'] == list('SMTWTFS') for m in ms))
        check('title shows 2027 CALENDAR', pg.evaluate("document.querySelector('#preview svg').textContent.includes('2027 CALENDAR')"))
        # placement: left column and right column
        pos = pg.evaluate("""() => [...document.querySelectorAll('#preview svg text.wg-name')].map(t => [t.textContent, parseFloat(t.getAttribute('x')), parseFloat(t.getAttribute('y'))])""")
        left = [n for n, x, y in pos if x < 300]; right = [n for n, x, y in pos if x > 700]; mid = [n for n, x, y in pos if 300 <= x <= 700]
        check('left column Jan Mar May Jul Sep', left == ['JANUARY', 'MARCH', 'MAY', 'JULY', 'SEPTEMBER'], left)
        check('right column Feb Apr Jun Aug Dec', right == ['FEBRUARY', 'APRIL', 'JUNE', 'AUGUST', 'DECEMBER'], right)
        check('Oct and Nov side by side bottom centre', mid == ['OCTOBER', 'NOVEMBER'] and abs(pos[9][2] - pos[10][2]) < 0.01, mid)

        pg.screenshot(path=os.path.join(OUT, '01-empty-state-1440.png'), full_page=True)
        pg.locator('#preview').screenshot(path=os.path.join(OUT, '01b-empty-preview.png'))

        # ---- Monday start ----
        pg.click('#seg-week button[data-v="1"]')
        pg.wait_for_timeout(200)
        ms = svg_months(pg)
        got = [weekday_from_svg(m, 1) for m in ms]
        check('Monday start: header M T W T F S S', all(m['dow'] == list('MTWTFSS') for m in ms))
        check('Monday start: weekdays still correct', got == exp27, got)
        pg.click('#seg-week button[data-v="0"]')

        # ---- year 2028 ----
        pg.fill('#year', '2028'); pg.dispatch_event('#year', 'change')
        pg.wait_for_timeout(250)
        ms = svg_months(pg)
        exp28 = [(datetime.date(2028, i + 1, 1).weekday() + 1) % 7 for i in range(12)]
        check('2028 Feb has 29 numbers (leap year)', len(ms[1]['nums']) == 29, len(ms[1]['nums']))
        check('2028 total 366 numbers', sum(len(m['nums']) for m in ms) == 366)
        check('2028 weekdays correct', [weekday_from_svg(m, 0) for m in ms] == exp28)
        check('2028 title', pg.evaluate("document.querySelector('#preview svg').textContent.includes('2028 CALENDAR')"))
        pg.click('#year-prev'); pg.wait_for_timeout(200)
        check('year prev button goes back to 2027', pg.input_value('#year') == '2027')
        check('2027 Feb 28 days again', len(svg_months(pg)[1]['nums']) == 28)

        # ---- picker state ----
        cards = pg.evaluate("[...document.querySelectorAll('.tcard')].map(b => [b.querySelector('strong').textContent, b.disabled, !!b.querySelector('.badge')])")
        check('picker order: Watercolor Girl, Pastel Doodle (2nd), Minimal Mono, Polaroid Wall, Month per Page, Midnight Neon, then the 5 new templates; all 11 available, none coming soon',
              [c[0] for c in cards] == PICKER_ORDER and not any(c[1] for c in cards) and not any(c[2] for c in cards), cards)
        foot = pg.inner_text('#foot')
        check('footer reads "(c) {year} · Design and developed by Build with Rakesh" with the current year', foot == '\u00a9 %d \u00b7 Design and developed by Build with Rakesh' % datetime.date.today().year, foot)

        # ---- uploads ----
        def pick_via_preview(slot, fname):
            with pg.expect_file_chooser() as fc:
                pg.locator('#preview .cm-hit[data-slot="%s"]' % slot).dispatch_event('click')
            fc.value.set_files(os.path.join(FIX, fname))
            pg.wait_for_function("slot => document.querySelector('.slot[data-slot=\"'+slot+'\"]').classList.contains('filled')", arg=slot)
        pick_via_preview('center', 'test-tall.jpg')
        pick_via_preview('m0', 'test-wide.jpg')
        with pg.expect_file_chooser() as fc:
            pg.click('.slot[data-slot="m5"]')
        fc.value.set_files(os.path.join(FIX, 'test-square.png'))
        pg.wait_for_selector('.slot[data-slot="m5"].filled')
        # drag and drop onto the calendar (m8)
        data = base64.b64encode(open(os.path.join(FIX, 'test-wide2.jpg'), 'rb').read()).decode()
        pg.evaluate("""async (b64) => {
          const bin = atob(b64); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
          const file = new File([arr], 'dropped.jpg', { type: 'image/jpeg' });
          const dt = new DataTransfer(); dt.items.add(file);
          const el = document.querySelector('#preview .cm-hit[data-slot="m8"]');
          el.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
          el.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
        }""", data)
        pg.wait_for_selector('.slot[data-slot="m8"].filled')
        check('4 photos added (click on calendar, click on thumbnail, drag and drop)', pg.inner_text('#photo-count').startswith('4 of 13'), pg.inner_text('#photo-count'))
        # zoom / position sliders on centre
        pg.click('.slot[data-slot="center"]')
        pg.wait_for_selector('#sl-zoom')
        pg.eval_on_selector('#sl-zoom', "e => { e.value = 150; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        pg.eval_on_selector('#sl-px', "e => { e.value = 30; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        pg.eval_on_selector('#sl-py', "e => { e.value = -20; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        pg.wait_for_timeout(700)
        w0 = pg.evaluate("[...document.querySelectorAll('#preview svg image')].length")
        check('preview has 4 photo <image> elements', w0 == 4, w0)
        pg.screenshot(path=os.path.join(OUT, '02-with-test-photos-1440.png'), full_page=True)
        pg.locator('#preview').screenshot(path=os.path.join(OUT, '02b-preview-with-photos.png'))

        # ---- reload persistence ----
        pg.fill('#title', 'Test Family 2027'); pg.wait_for_timeout(500)
        pg.wait_for_timeout(500)
        pg.reload()
        pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(700)
        check('after reload 4 photos still there', pg.inner_text('#photo-count').startswith('4 of 13'), pg.inner_text('#photo-count'))
        check('after reload preview images', pg.evaluate("document.querySelectorAll('#preview svg image').length") == 4)
        pg.click('.slot[data-slot="center"]'); pg.wait_for_selector('#sl-zoom')
        check('after reload zoom/position persisted', pg.input_value('#sl-zoom') == '150' and pg.input_value('#sl-px') == '30' and pg.input_value('#sl-py') == '-20', (pg.input_value('#sl-zoom'), pg.input_value('#sl-px'), pg.input_value('#sl-py')))
        check('after reload title persisted', pg.input_value('#title') == 'Test Family 2027')
        check('after reload year persisted', pg.input_value('#year') == '2027')
        # photos actually decode
        ok = pg.evaluate("""async () => { const imgs = [...document.querySelectorAll('#preview svg image')]; let n = 0;
          for (const i of imgs) { const im = new Image(); im.src = i.getAttribute('href') || i.getAttribute('xlink:href'); try { await im.decode(); if (im.naturalWidth > 100) n++; } catch (e) {} } return n; }""")
        check('persisted photos decode as real images', ok == 4, ok)

        # ---- direct manipulation + floating toolbar at 1440x800 ----
        pg.set_viewport_size({'width': 1440, 'height': 800})
        pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
        choosers = []
        pg.on('filechooser', lambda fc: choosers.append(fc))
        def state_of(slot):
            return pg.evaluate("s => { const p = CalendarMaker.app.photos()['watercolor-girl/' + s]; return p ? {zoom: p.zoom, px: p.px, py: p.py} : null; }", slot)
        def img_attrs(slot):
            return pg.evaluate("s => { const i = document.querySelector('#preview image[data-slot=\"' + s + '\"]'); return i ? [+i.getAttribute('x'), +i.getAttribute('y'), +i.getAttribute('width')] : null; }", slot)
        def sliders():
            return [pg.input_value('#sl-zoom'), pg.input_value('#sl-px'), pg.input_value('#sl-py')]
        def in_view(sel_js):
            return pg.evaluate("""(js) => { const e = eval(js); if (!e) return null; const r = e.getBoundingClientRect();
              return {top: r.top, bottom: r.bottom, left: r.left, right: r.right, ok: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight && r.right <= innerWidth}; }""", sel_js)
        def hit_center(slot):
            pt = pg.evaluate(VIS_JS, slot)
            if not pt:
                pg.evaluate("""(s) => { const h = document.querySelector('#preview .cm-hit[data-slot="' + s + '"]'), pane = document.getElementById('preview-pane');
                  pane.scrollTop += h.getBoundingClientRect().top - pane.getBoundingClientRect().top - 40; }""", slot)
                pg.wait_for_timeout(100)
                pt = pg.evaluate(VIS_JS, slot)
            return pt[0], pt[1]
        # ---- preview zoom at 1440x800: 100% is the whole page, + and - scale it ----
        PV = "(() => { const r = document.getElementById('preview').getBoundingClientRect(), p = document.getElementById('preview-pane').getBoundingClientRect(); return {w: r.width, whole: r.top >= p.top - 1 && r.bottom <= p.bottom + 1 && r.bottom <= innerHeight, wide: document.documentElement.scrollWidth <= innerWidth}; })()"
        v1 = pg.evaluate(PV)
        check('1440x800: by default the whole page fits the window at 100%', v1['whole'] and v1['wide'] and pg.inner_text('#view-fit') == '100%' and pg.is_disabled('#view-out'), v1)
        pg.click('#view-in'); pg.click('#view-in'); pg.wait_for_timeout(200)
        v2 = pg.evaluate(PV)
        check('1440x800: zoom + enlarges the preview inside its pane, no page overflow', abs(v2['w'] - v1['w'] * 1.5) < 3 and v2['wide'] and pg.inner_text('#view-fit') == '150%', (v1, v2))
        pg.click('#view-out'); pg.wait_for_timeout(100)
        check('1440x800: zoom - steps back', pg.inner_text('#view-fit') == '125%')
        pg.click('#view-fit'); pg.wait_for_timeout(200)
        v3 = pg.evaluate(PV)
        check('1440x800: the percentage button shows the whole page again', v3['whole'] and abs(v3['w'] - v1['w']) < 1, v3)
        pg.evaluate("CalendarMaker.app.goStep(3)")
        dlv = pg.evaluate("(() => { const r = document.getElementById('download').getBoundingClientRect(); return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight; })()")
        check('1440x800: the step 3 download buttons are on screen without scrolling', dlv)
        pg.evaluate("CalendarMaker.app.goStep(1)")
        pg.wait_for_timeout(200)
        check('every template card has a loaded thumbnail', pg.evaluate("[...document.querySelectorAll('.tcard img')].filter(i => i.complete && i.naturalWidth > 0).length") == 11)
        check('brand and footer link to buildwithrakesh.com in a new tab', pg.evaluate("[...document.querySelectorAll('.by a, #foot a')].filter(a => a.href === 'https://buildwithrakesh.com/' && a.target === '_blank' && a.rel.includes('noopener')).length") == 2)
        # deselect first
        pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
        check('Escape closes the toolbar', pg.evaluate("document.getElementById('toolbar').hidden"))
        cx, cy = hit_center('center')
        pg.mouse.click(cx, cy); pg.wait_for_timeout(300)
        check('click on a filled slot selects it and does not open the file picker', not choosers and pg.evaluate("!!document.querySelector('#preview .cm-hit.selected[data-slot=\"center\"]')"), len(choosers))
        tb = in_view("document.getElementById('toolbar')"); sl = in_view("document.querySelector('#preview .cm-hit[data-slot=\"center\"]')")
        check('1440x800: toolbar fully in viewport while centre slot selected', tb and tb['ok'], tb)
        vis = pg.evaluate("""() => { const r = document.querySelector('#preview .cm-hit[data-slot="center"]').getBoundingClientRect(), pr = document.getElementById('preview-pane').getBoundingClientRect();
           return Math.min(r.bottom, pr.bottom, innerHeight) - Math.max(r.top, pr.top, 0); }""")
        check('1440x800 Large: selected centre slot is on screen at the same time (tall slot, at least 400px of it visible)', vis >= 400, vis)
        tc = pg.evaluate(TB_CONTROLS_JS)
        check('1440x800: toolbar docked top right of the preview column, all controls fully visible', tc['allVisible'] and tc['top'] < 200 and tc['stageRight'] - tc['right'] < 20 and tc['left'] > tc['stageLeft'] and tc['right'] <= tc['iw'], tc)
        check('1440x800: toolbar does not cover the selected slot', tb['left'] >= sl['right'] or tb['right'] <= sl['left'] or tb['top'] >= sl['bottom'] or tb['bottom'] <= sl['top'], (tb, sl))
        pg.screenshot(path=os.path.join(OUT, '05-desktop-1440x800-toolbar.png'))

        # drag reposition
        pane_top0 = pg.evaluate("document.getElementById('preview-pane').scrollTop")
        cx, cy = hit_center('center')
        s0 = state_of('center'); a0 = img_attrs('center')
        pg.mouse.move(cx, cy); pg.mouse.down()
        for i in range(1, 11): pg.mouse.move(cx - 6 * i, cy + 5 * i)
        pg.mouse.up(); pg.wait_for_timeout(400)
        s1 = state_of('center'); a1 = img_attrs('center')
        check('drag moves the photo (px and py change, image moves)', s1['px'] < s0['px'] and s1['py'] > s0['py'] and a1[0] < a0[0] and a1[1] > a0[1], (s0, s1))
        check('drag keeps zoom', abs(s1['zoom'] - s0['zoom']) < 1e-9)
        check('drag updates the sliders live', sliders() == [str(round(s1['zoom'] * 100)), str(round(s1['px'] * 100)), str(round(s1['py'] * 100))], (sliders(), s1))
        # drag far: clamped so photo still covers the frame
        pg.mouse.move(cx, cy); pg.mouse.down()
        for i in range(1, 15): pg.mouse.move(cx + 60 * i, cy - 60 * i)
        pg.mouse.up(); pg.wait_for_timeout(300)
        s2 = state_of('center')
        cover = pg.evaluate("""() => { const i = document.querySelector('#preview image[data-slot="center"]');
          const x = +i.getAttribute('x'), y = +i.getAttribute('y'), w = +i.getAttribute('width'), h = +i.getAttribute('height');
          const bx = +i.dataset.bx, by = +i.dataset.by, bw = +i.dataset.bw, bh = +i.dataset.bh;
          return x <= bx + 0.01 && y <= by + 0.01 && x + w >= bx + bw - 0.01 && y + h >= by + bh - 0.01; }""")
        check('drag is clamped to slider limits (-100..100) and photo still covers the frame', s2['px'] == 1 and s2['py'] == -1 and cover, (s2, cover))
        check('no page or pane scroll caused by drag', pg.evaluate("window.scrollY") == 0 and pg.evaluate("document.getElementById('preview-pane').scrollTop") == pane_top0)
        # wheel zoom on the selected slot
        z0 = state_of('center')['zoom']
        pg.mouse.move(cx, cy); pg.mouse.wheel(0, -200); pg.wait_for_timeout(300)
        z1 = state_of('center')['zoom']
        check('mouse wheel zooms the selected photo', z1 > z0, (z0, z1))
        check('wheel zoom updates the zoom slider', pg.input_value('#sl-zoom') == str(round(z1 * 100)), (pg.input_value('#sl-zoom'), z1))
        check('wheel over the selected photo does not scroll the page', pg.evaluate("window.scrollY") == 0)
        pg.mouse.wheel(0, 5000); pg.wait_for_timeout(200)
        check('wheel zoom clamps at 100%', state_of('center')['zoom'] == 1)
        # ctrl+wheel (trackpad pinch) on an unselected filled slot selects + zooms it
        mx, my = hit_center('m0')
        pg.mouse.move(mx, my); pg.keyboard.down('Control'); pg.mouse.wheel(0, -40); pg.keyboard.up('Control'); pg.wait_for_timeout(300)
        check('ctrl+wheel (trackpad pinch) selects and zooms another photo', state_of('m0')['zoom'] > 1 and pg.evaluate("!!document.querySelector('#preview .cm-hit.selected[data-slot=\"m0\"]')"), state_of('m0'))
        # slider -> image sync
        cx, cy = hit_center('center')
        pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
        pg.eval_on_selector('#sl-zoom', "e => { e.value = 200; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        pg.eval_on_selector('#sl-px', "e => { e.value = -40; e.dispatchEvent(new Event('input', {bubbles: true})); }")
        pg.wait_for_timeout(200)
        exp = pg.evaluate("""() => { const i = document.querySelector('#preview image[data-slot="center"]'); const p = CalendarMaker.app.photos()['watercolor-girl/center'];
          const g = CalendarMaker.svg.coverGeom({x: +i.dataset.bx, y: +i.dataset.by, w: +i.dataset.bw, h: +i.dataset.bh}, p); return [g.x, +i.getAttribute('x'), g.dw, +i.getAttribute('width')]; }""")
        st = state_of('center')
        check('sliders move the photo on the preview live', abs(st['zoom'] - 2) < 1e-9 and abs(st['px'] + 0.4) < 1e-9 and abs(exp[0] - exp[1]) < 0.02 and abs(exp[2] - exp[3]) < 0.02, (st, exp))
        a_before = img_attrs('center')
        pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 20, cy, steps=4); pg.mouse.up(); pg.wait_for_timeout(300)
        st2 = state_of('center')
        check('drag after slider continues from slider value and updates slider', st2['px'] > -0.4 and pg.input_value('#sl-px') == str(round(st2['px'] * 100)), (st2, pg.input_value('#sl-px')))
        # toolbar for a bottom slot selected from the thumbnails list (page scrolled)
        pg.locator('.slot[data-slot="m11"]').scroll_into_view_if_needed()
        with pg.expect_file_chooser() as fc:
            pg.click('.slot[data-slot="m11"]')
        fc.value.set_files(os.path.join(FIX, 'test-wide.jpg')); pg.wait_for_selector('.slot[data-slot="m11"].filled'); pg.wait_for_timeout(400)
        tb = in_view("document.getElementById('toolbar')"); sl = in_view("document.querySelector('#preview .cm-hit[data-slot=\"m11\"]')")
        check('1440x800: page scrolled, December selected: toolbar and slot both in viewport (sticky preview)', tb['ok'] and sl['ok'], (tb, sl, pg.evaluate('scrollY')))
        # double-click reset
        pg.evaluate("window.scrollTo(0, 0)"); pg.wait_for_timeout(200)
        cx, cy = hit_center('center')
        pg.mouse.dblclick(cx, cy); pg.wait_for_timeout(300)
        st = state_of('center')
        check('double-click resets zoom and position', st == {'zoom': 1, 'px': 0, 'py': 0} and sliders() == ['100', '0', '0'], (st, sliders()))
        # final known state, then reload
        pg.mouse.move(cx, cy); pg.mouse.wheel(0, -150); pg.wait_for_timeout(150)
        pg.mouse.down(); pg.mouse.move(cx - 25, cy - 30, steps=5); pg.mouse.up(); pg.wait_for_timeout(500)
        before = state_of('center')
        pg.reload(); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(600)
        after = state_of('center')
        check('drag and wheel changes persist after reload (IndexedDB)', all(abs(before[k] - after[k]) < 1e-9 for k in before), (before, after))
        cx, cy = hit_center('center'); pg.mouse.click(cx, cy); pg.wait_for_timeout(200)
        check('after reload sliders show the dragged values', sliders() == [str(round(after['zoom'] * 100)), str(round(after['px'] * 100)), str(round(after['py'] * 100))], sliders())
        # exports never include toolbar / selection / hover
        clean = pg.evaluate("""() => { const a = CalendarMaker.app, s = a.state(), t = CalendarMaker.templates.get(s.templateId), ph = {};
           t.slots.forEach(sl => { const p = a.photos()[s.templateId + '/' + sl.id]; if (p) ph[sl.id] = {href: 'x', w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py}; });
           const svg = CalendarMaker.render.buildSvg(t, s, {format: 'phone', idPrefix: 'ex-', embedFonts: false, photos: ph, showPlaceholders: true});
           return {hits: svg.includes('cm-hit'), sel: svg.includes('selected'), plus: svg.includes('cm-plus'), toolbar: svg.includes('toolbar')}; }""")
        check('export SVG has no hit areas, selection outline, plus marks or toolbar', not any(clean.values()), clean)
        pg.set_viewport_size({'width': 1440, 'height': 1000})
        pg.keyboard.press('Escape')

        # remove one, reload, check gone
        pg.click('.slot[data-slot="m5"]'); pg.wait_for_selector('#ed-remove'); pg.click('#ed-remove'); pg.wait_for_timeout(400)
        pg.reload(); pg.wait_for_selector('html[data-ready="1"]'); pg.wait_for_timeout(500)
        check('removed photo stays removed after reload', pg.inner_text('#photo-count').startswith('4 of 13'), pg.inner_text('#photo-count'))
        # re-add m5 for exports
        with pg.expect_file_chooser() as fc:
            pg.click('.slot[data-slot="m5"]')
        fc.value.set_files(os.path.join(FIX, 'test-square.png')); pg.wait_for_selector('.slot[data-slot="m5"].filled')
        pg.fill('#title', ''); pg.wait_for_timeout(300)

        # ---- PNG exports ----
        for btn, name, size in [('#dl-phone', 'export-phone.png', (1080, 1920)), ('#dl-print', 'export-print-A3.png', (2480, 3508))]:
            with pg.expect_download(timeout=60000) as dl:
                pg.click(btn)
            path = os.path.join(OUT, name); dl.value.save_as(path)
            im = Image.open(path)
            check('%s is %dx%d PNG' % (name, size[0], size[1]), im.size == size and im.format == 'PNG', (im.size, im.format))
            rgb = im.convert('RGB').resize((54, 96)); px = list(rgb.getdata())
            nonwhite = sum(1 for q in px if sum(q) < 740) / len(px)
            check('%s has real content (not blank)' % name, nonwhite > 0.35, round(nonwhite, 2))
            pg.wait_for_timeout(300)

        # ---- PDF via print CSS ----
        pg.evaluate("document.querySelector('#seg-format button[data-v=\"print\"]').click()")
        pg.select_option('#paper', 'A3')
        pg.evaluate("""() => { const a = CalendarMaker.app; const s = a.state(); const t = CalendarMaker.templates.get(s.templateId);
           const ph = {}; t.slots.forEach(sl => { const p = a.photos()[s.templateId + '/' + sl.id]; if (p) ph[sl.id] = { href: p.url, blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py }; });
           CalendarMaker.exporter.preparePrint(t, s, ph, s.format, s.paper, s.placeholders); }""")
        pg.wait_for_timeout(500)
        pdf = os.path.join(OUT, 'export-print-A3.pdf')
        pg.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
        info = subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout
        pages = [l for l in info.splitlines() if l.startswith('Pages')][0]
        psize = [l for l in info.splitlines() if l.startswith('Page size')][0]
        check('PDF is 1 page', pages.split()[-1] == '1', pages)
        ptxt = ' '.join(subprocess.run(['pdftotext', pdf, '-'], capture_output=True, text=True).stdout.split())
        check('PDF carries the credit line "%s"' % FOOT_TXT, ptxt.count(FOOT_TXT) == 1, ptxt[-120:])
        check('PDF page is A3 portrait (about 842 x 1191 pt)', ('A3' in psize and ('841' in psize or '842' in psize) and ('1190' in psize or '1191' in psize)), psize)
        subprocess.run(['pdftoppm', '-r', '40', '-png', pdf, os.path.join(OUT, 'pdf-page')], check=False)
        pg.evaluate("CalendarMaker.exporter.cleanupPrint()")
        pg.evaluate("document.querySelector('#seg-format button[data-v=\"phone\"]').click()")

        check('no console errors/warnings on desktop', not logs, logs)

        # ---- 1024x580: preview zoom, docked toolbar, minimize, drag in a scrolled pane ----
        sctx = b.new_context(viewport={'width': 1024, 'height': 580})
        sp = sctx.new_page(); slogs = []
        sp.on('console', lambda m: slogs.append((m.type, m.text)) if m.type in ('error', 'warning') else None)
        sp.on('pageerror', lambda e: slogs.append(('pageerror', str(e))))
        sp.goto(URL); sp.wait_for_selector('html[data-ready="1"]'); sp.wait_for_timeout(400)
        for slot, f in [('center', 'test-tall.jpg'), ('m4', 'test-wide.jpg'), ('m1', 'test-square.png')]:
            with sp.expect_file_chooser() as fc:
                sp.locator('#preview .cm-hit[data-slot="%s"]' % slot).dispatch_event('click')
            fc.value.set_files(os.path.join(FIX, f)); sp.wait_for_selector('.slot[data-slot="%s"].filled' % slot)
        sp.wait_for_timeout(300)
        check('1024x580: whole page fits by default', sp.evaluate("(() => { const r = document.getElementById('preview').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; })()"))
        tc = sp.evaluate(TB_CONTROLS_JS)
        check('1024x580 100%: toolbar docked top right, all controls fully visible', tc['allVisible'] and tc['top'] < 200 and tc['stageRight'] - tc['right'] < 20 and tc['left'] > tc['stageLeft'], tc)
        for _ in range(4): sp.click('#view-in')
        sp.wait_for_timeout(200)
        check('1024x580: zoomed to 200%, no horizontal page overflow', sp.inner_text('#view-fit') == '200%' and sp.evaluate("document.documentElement.scrollWidth <= innerWidth"))
        # select May (left column, row 3) from the thumbnails: the zoomed pane scrolls to it
        sp.click('.slot[data-slot="m4"]'); sp.wait_for_timeout(400)
        tc = sp.evaluate(TB_CONTROLS_JS)
        check('1024x580 zoomed: toolbar docked top right, all controls fully visible', tc['allVisible'] and tc['top'] < 200 and tc['stageRight'] - tc['right'] < 20 and tc['left'] > tc['stageLeft'], tc)
        def sstate(slot):
            return sp.evaluate("s => { const p = CalendarMaker.app.photos()['watercolor-girl/' + s]; return {zoom: p.zoom, px: p.px, py: p.py}; }", slot)
        st0 = sp.evaluate("document.getElementById('preview-pane').scrollTop")
        pt = sp.evaluate(VIS_JS, 'm4')
        check('1024x580 zoomed: pane is scrolled and the selected May photo is visible and clickable', st0 > 0 and pt is not None, (st0, pt))
        sp.click('.slot[data-slot="center"]'); sp.wait_for_timeout(300)
        sp.evaluate("document.getElementById('preview-pane').scrollTop = 350"); sp.wait_for_timeout(150)
        pt = sp.evaluate(VIS_JS, 'center')
        a0 = sstate('center'); st0 = sp.evaluate("document.getElementById('preview-pane').scrollTop")
        sp.mouse.move(pt[0], pt[1]); sp.mouse.down()
        for i in range(1, 9): sp.mouse.move(pt[0] + 5 * i, pt[1] - 5 * i)
        sp.mouse.up(); sp.wait_for_timeout(300)
        a1 = sstate('center'); st1 = sp.evaluate("document.getElementById('preview-pane').scrollTop")
        check('drag works while the zoomed pane is scrolled (pane at 350px), pane does not move', st0 == 350 and st1 == st0 and (a1['px'] != a0['px'] or a1['py'] != a0['py']), (st0, st1, a0, a1))
        sp.mouse.move(pt[0], pt[1]); sp.mouse.wheel(0, -200); sp.wait_for_timeout(200)
        check('wheel zoom works while the zoomed pane is scrolled', sstate('center')['zoom'] > a1['zoom'] and sp.evaluate("document.getElementById('preview-pane').scrollTop") == st0)
        # minimize / expand
        sp.click('#tb-min'); sp.wait_for_timeout(250)
        pill = sp.evaluate("""() => { const t = document.getElementById('toolbar'), r = t.getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
           return {min: t.classList.contains('min'), text: t.textContent, w: r.width, h: r.height, top: r.top, right: r.right, iw: innerWidth, stageRight: st.right, sliders: !!document.getElementById('sl-zoom')}; }""")
        z = round(sstate('center')['zoom'] * 100)
        check('minimize turns the toolbar into a small pill at the top right with slot name and zoom', pill['min'] and 'Centre portrait' in pill['text'] and ('%d%%' % z) in pill['text'] and pill['w'] < 300 and pill['h'] < 50 and pill['top'] < 200 and pill['stageRight'] - pill['right'] < 20 and not pill['sliders'], pill)
        sp.screenshot(path=os.path.join(OUT, '07-1024x580-toolbar-minimized.png'))
        pt = sp.evaluate(VIS_JS, 'center')
        sp.mouse.move(pt[0], pt[1]); sp.mouse.wheel(0, -100); sp.wait_for_timeout(200)
        z2 = round(sstate('center')['zoom'] * 100)
        check('minimized pill zoom % updates live while zooming', ('%d%%' % z2) in sp.inner_text('#toolbar') and z2 != z, (z, z2, sp.inner_text('#toolbar')))
        sp.wait_for_timeout(300)
        sp.reload(); sp.wait_for_selector('html[data-ready="1"]'); sp.wait_for_timeout(300)
        sp.click('.slot[data-slot="m1"]'); sp.wait_for_timeout(300)
        check('minimized state is remembered after reload', sp.evaluate("document.getElementById('toolbar').classList.contains('min')") and 'February' in sp.inner_text('#toolbar'))
        sp.click('#tb-expand'); sp.wait_for_timeout(250)
        check('clicking the pill expands the toolbar again', not sp.evaluate("document.getElementById('toolbar').classList.contains('min')") and sp.is_visible('#sl-zoom'))
        cover = sp.evaluate("""() => { const t = document.getElementById('toolbar').getBoundingClientRect(), h = document.querySelector('#preview .cm-hit[data-slot="m1"]').getBoundingClientRect();
           return !(h.right > t.left && h.left < t.right && h.bottom > t.top && h.top < t.bottom); }""")
        check('1024x580 zoomed: toolbar does not cover the selected top right slot (February)', cover)
        sp.click('#tb-close'); sp.wait_for_timeout(150)
        check('close button still deselects', sp.evaluate("document.getElementById('toolbar').hidden") and not sp.evaluate("!!document.querySelector('#preview .cm-hit.selected')"))
        sp.wait_for_timeout(250)
        sp.reload(); sp.wait_for_selector('html[data-ready="1"]'); sp.wait_for_timeout(300)
        sp.click('.slot[data-slot="center"]'); sp.wait_for_timeout(300)
        check('expanded state is remembered after reload', not sp.evaluate("document.getElementById('toolbar').classList.contains('min')") and sp.is_visible('#sl-zoom'))
        sp.set_viewport_size({'width': 1024, 'height': 560}); sp.wait_for_timeout(300)
        tc = sp.evaluate(TB_CONTROLS_JS)
        check('1024x560: every toolbar control fully visible', tc['allVisible'] and tc['n'] >= 8, tc)
        check('no console errors/warnings at 1024x580', not slogs, slogs)
        sctx.close()

        # ---- round 3: month slot sideways bug, draggable toolbar, +/- zoom, thumbnail remove with undo (1440x800) ----
        tctx = b.new_context(viewport={'width': 1440, 'height': 800})
        tp = tctx.new_page(); tlogs = []
        tp.on('console', lambda m: tlogs.append((m.type, m.text)) if m.type in ('error', 'warning') else None)
        tp.on('pageerror', lambda e: tlogs.append(('pageerror', str(e))))
        tchoosers = []
        tp.goto(URL); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        for slot, f in [('m2', 'test-tall.jpg'), ('m3', 'test-wide.jpg'), ('m4', 'test-square.png'), ('center', 'test-tall.jpg')]:
            with tp.expect_file_chooser() as fc:
                tp.click('.slot[data-slot="%s"]' % slot)
            fc.value.set_files(os.path.join(FIX, f)); tp.wait_for_selector('.slot[data-slot="%s"].filled' % slot)
        tp.wait_for_timeout(300)
        tp.on('filechooser', lambda fc: tchoosers.append(fc))
        def tst(slot):
            return tp.evaluate("s => { const p = CalendarMaker.app.photos()['watercolor-girl/' + s]; return p ? {zoom: p.zoom, px: p.px, py: p.py} : null; }", slot)
        def geom(slot):
            return tp.evaluate("""s => { const i = document.querySelector('#preview image[data-slot="' + s + '"]'); if (!i) return null;
              const b = {x: +i.dataset.bx, y: +i.dataset.by, w: +i.dataset.bw, h: +i.dataset.bh}; const p = CalendarMaker.app.photos()['watercolor-girl/' + s];
              const g1 = CalendarMaker.svg.coverGeom(b, {w: p.w, h: p.h, zoom: 1, px: 0, py: 0});
              const x = +i.getAttribute('x'), y = +i.getAttribute('y'), w = +i.getAttribute('width'), h = +i.getAttribute('height');
              return {x, y, w, h, bx: b.x, by: b.y, bw: b.w, bh: b.h, hx1: g1.hx, hy1: g1.hy,
                      covers: x <= b.x + 0.01 && y <= b.y + 0.01 && x + w >= b.x + b.w - 0.01 && y + h >= b.y + b.h - 0.01,
                      cx: x + w / 2 - (b.x + b.w / 2), cy: y + h / 2 - (b.y + b.h / 2)}; }""", slot)
        def slider_set(k, v):
            tp.eval_on_selector('#sl-' + k, "(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }", v)
            tp.wait_for_timeout(120)
        gp, gl, gs, gc = geom('m2'), geom('m3'), geom('m4'), geom('center')
        check('root cause: at 100% a portrait photo has no sideways overflow in a month frame (old clamp left nothing to move)', gp['hx1'] < 0.5 and gp['hy1'] > 5, gp)
        check('root cause: a square photo has no sideways overflow in a month frame', gs['hx1'] < 0.5 and gs['hy1'] > 5, gs)
        check('root cause: a landscape photo wider than the frame has sideways room but no vertical overflow', gl['hx1'] > 1 and gl['hy1'] < 0.5, gl)
        check('root cause: the tall centre frame gives a portrait photo sideways room (why only the centre worked)', gc['hx1'] > 5, gc)
        for slot, name in [('m2', 'portrait'), ('m4', 'square')]:
            tp.click('.slot[data-slot="%s"]' % slot); tp.wait_for_timeout(250)
            g0 = geom(slot)
            slider_set('px', 100); g1 = geom(slot)
            note1 = tp.evaluate("!document.getElementById('tb-note').hidden")
            slider_set('px', -100); g2 = geom(slot)
            slider_set('px', 0); g3 = geom(slot)
            note3 = tp.evaluate("document.getElementById('tb-note').hidden")
            check('fix (%s in month): Left / right slider moves the photo right and left by a quarter of the frame' % name,
                  abs(g1['cx'] - 0.25 * g0['bw']) < 0.6 and abs(g2['cx'] + 0.25 * g0['bw']) < 0.6, (g0['cx'], g1['cx'], g2['cx'], g0['bw']))
            check('fix (%s in month): the photo still covers the frame at both ends (auto zoom)' % name, g1['covers'] and g2['covers'])
            check('fix (%s in month): auto zoom note shows, and centring the slider returns to the exact original framing' % name,
                  note1 and note3 and abs(g3['x'] - g0['x']) < 0.02 and abs(g3['w'] - g0['w']) < 0.02, (note1, note3))
        tp.click('.slot[data-slot="m3"]'); tp.wait_for_timeout(250)
        g0 = geom('m3'); slider_set('py', 100); g1 = geom('m3'); slider_set('py', -100); g2 = geom('m3'); slider_set('py', 0)
        check('fix (landscape in month): Up / down slider moves the photo down and up and keeps it covered', g1['cy'] > 20 and g2['cy'] < -20 and g1['covers'] and g2['covers'], (g1['cy'], g2['cy']))
        slider_set('px', 100); g1 = geom('m3'); slider_set('px', 0)
        check('landscape in month: Left / right still moves it sideways', g1['cx'] > 20 and g1['covers'], g1['cx'])
        # drag sideways on the portrait month photo
        tp.click('.slot[data-slot="m2"]'); tp.wait_for_timeout(300)
        pt = tp.evaluate(VIS_JS, 'm2'); g0 = geom('m2')
        tp.mouse.move(pt[0], pt[1]); tp.mouse.down()
        for i in range(1, 9): tp.mouse.move(pt[0] + 3 * i, pt[1])
        tp.mouse.up(); tp.wait_for_timeout(300)
        g1 = geom('m2'); st = tst('m2')
        check('fix: horizontal drag on a portrait month photo moves it sideways and syncs the slider', g1['cx'] > g0['cx'] + 5 and st['px'] > 0.1 and tp.input_value('#sl-px') == str(round(st['px'] * 100)) and g1['covers'], (g0['cx'], g1['cx'], st))
        slider_set('px', 70)
        tp.screenshot(path=os.path.join(OUT, '09-month-slot-moved-sideways.png'))
        bb = tp.locator('#preview .cm-hit[data-slot="m2"]').bounding_box()
        tp.screenshot(path=os.path.join(OUT, '09b-month-slot-closeup.png'), clip={'x': bb['x'] - 40, 'y': bb['y'] - 30, 'width': bb['width'] + 80, 'height': bb['height'] + 160})

        # +/- buttons
        slider_set('zoom', 100)
        check('zoom - and + buttons exist next to the Zoom slider', tp.is_visible('#zoom-out') and tp.is_visible('#zoom-in'))
        check('zoom - is disabled at 100%', tp.is_disabled('#zoom-out'))
        for _ in range(3): tp.click('#zoom-in')
        tp.wait_for_timeout(150)
        check('zoom + three times gives 130% and updates slider and image', abs(tst('m2')['zoom'] - 1.3) < 1e-9 and tp.input_value('#sl-zoom') == '130', tst('m2'))
        tp.click('#zoom-out'); tp.wait_for_timeout(100)
        check('zoom - gives 120%', abs(tst('m2')['zoom'] - 1.2) < 1e-9)
        slider_set('zoom', 300)
        check('zoom + is disabled at 300%', tp.is_disabled('#zoom-in'))
        slider_set('zoom', 100)

        # toolbar drag
        def tbr():
            return tp.evaluate("(() => { const t = document.getElementById('toolbar'), r = t.getBoundingClientRect(); return {left: r.left, top: r.top, right: r.right, bottom: r.bottom, mode: t.dataset.mode, min: t.classList.contains('min'), iw: document.documentElement.clientWidth, ih: innerHeight}; })()")
        def drag_handle(sel, dx, dy, steps=12):
            hb = tp.locator(sel).bounding_box()
            x0, y0 = hb['x'] + 10, hb['y'] + hb['height'] / 2
            tp.mouse.move(x0, y0); tp.mouse.down()
            for i in range(1, steps + 1): tp.mouse.move(x0 + dx * i / steps, y0 + dy * i / steps)
            tp.mouse.up(); tp.wait_for_timeout(250)
        r0 = tbr(); s_before = tst('m2'); g_before = geom('m2')
        check('toolbar header has a grip and a move cursor', tp.evaluate("getComputedStyle(document.getElementById('tb-head')).cursor") == 'move' and tp.evaluate("!!document.querySelector('#tb-head .tb-grip svg')"))
        drag_handle('#tb-head', -560, 280)
        r1 = tbr()
        check('toolbar drag moves it by the pointer delta (free spot over the calendar)', abs(r1['left'] - (r0['left'] - 560)) < 3 and abs(r1['top'] - (r0['top'] + 280)) < 3 and r1['mode'] == 'free', (r0, r1))
        check('toolbar drag does not move the photo, change selection, open the picker or select text',
              tst('m2') == s_before and abs(geom('m2')['x'] - g_before['x']) < 0.01 and tp.evaluate("!!document.querySelector('#preview .cm-hit.selected[data-slot=\"m2\"]')") and not tchoosers and tp.evaluate("window.getSelection().toString()") == '')
        check('dock button appears once the toolbar is moved', tp.is_visible('#tb-dock'))
        tp.click('#zoom-in'); tp.wait_for_timeout(100)
        slider_set('px', -30)
        check('toolbar controls work from the new spot', abs(tst('m2')['zoom'] - 1.1) < 1e-9 and abs(tst('m2')['px'] + 0.3) < 1e-9)
        tp.screenshot(path=os.path.join(OUT, '08-toolbar-dragged-over-calendar.png'))
        drag_handle('#tb-head', -3000, 4000)
        r2 = tbr()
        check('toolbar is clamped inside the viewport when dragged far away', r2['left'] >= 0 and r2['top'] >= 0 and r2['right'] <= r2['iw'] and r2['bottom'] <= r2['ih'], r2)
        drag_handle('#tb-head', 900, -300)
        tp.set_viewport_size({'width': 1024, 'height': 580}); tp.wait_for_timeout(300)
        r3 = tbr()
        check('toolbar stays inside the viewport after the window shrinks', r3['left'] >= 0 and r3['top'] >= 0 and r3['right'] <= r3['iw'] and r3['bottom'] <= r3['ih'], r3)
        tp.set_viewport_size({'width': 1440, 'height': 800}); tp.wait_for_timeout(300)
        drag_handle('#tb-head', -300, 200)
        r4 = tbr(); tp.wait_for_timeout(300)
        tp.reload(); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        tp.click('.slot[data-slot="m2"]'); tp.wait_for_timeout(300)
        r5 = tbr()
        check('toolbar position is remembered after reload', abs(r5['left'] - r4['left']) < 2 and abs(r5['top'] - r4['top']) < 2 and r5['mode'] == 'free', (r4, r5))
        tp.click('#tb-dock'); tp.wait_for_timeout(200)
        r6 = tbr()
        st_r = tp.evaluate("document.getElementById('stage').getBoundingClientRect().right")
        check('dock button snaps the toolbar back to the top right', r6['mode'] == 'dock' and st_r - r6['right'] < 20 and r6['top'] < 200 and not tp.is_visible('#tb-dock'), r6)
        drag_handle('#tb-head', -400, 150)
        hb = tp.locator('#tb-head .tb-title').bounding_box()
        tp.mouse.dblclick(hb['x'] + 5, hb['y'] + hb['height'] / 2); tp.wait_for_timeout(250)
        check('double-click on the header also docks it', tbr()['mode'] == 'dock')
        tp.wait_for_timeout(250)
        tp.reload(); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        tp.click('.slot[data-slot="m2"]'); tp.wait_for_timeout(300)
        check('docked state is remembered after reload', tbr()['mode'] == 'dock')
        # pill drag
        tp.click('#tb-min'); tp.wait_for_timeout(200)
        p0 = tbr()
        drag_handle('#tb-expand', -500, 300)
        p1 = tbr()
        check('minimized pill can be dragged and stays minimized (no expand on drop)', p1['min'] and abs(p1['left'] - (p0['left'] - 500)) < 3 and abs(p1['top'] - (p0['top'] + 300)) < 3, (p0, p1))
        tp.wait_for_timeout(300)
        tp.reload(); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        tp.click('.slot[data-slot="m2"]'); tp.wait_for_timeout(300)
        p2 = tbr()
        check('pill position is remembered after reload', p2['min'] and abs(p2['left'] - p1['left']) < 2 and abs(p2['top'] - p1['top']) < 2, (p1, p2))
        tp.click('#tb-expand'); tp.wait_for_timeout(200)
        check('clicking the pill (without moving) expands the toolbar', not tbr()['min'] and tp.is_visible('#sl-zoom'))

        # thumbnail remove with undo
        tp.click('.slot[data-slot="m4"]'); tp.wait_for_timeout(250)
        slider_set('zoom', 150); slider_set('px', 40); slider_set('py', -20)
        tp.wait_for_timeout(300)
        tp.hover('.slot[data-slot="m4"]'); tp.wait_for_timeout(200)
        xop = tp.evaluate("getComputedStyle(document.querySelector('.slot-x[data-remove=\"m4\"]')).opacity")
        xbb = tp.locator('.slot-x[data-remove="m4"]').bounding_box()
        check('remove (x) button shows on hover at the top right of a filled thumbnail, 28px or larger', xop == '1' and xbb['width'] >= 28 and xbb['height'] >= 28, (xop, xbb))
        check('remove button has an accessible name', tp.get_attribute('.slot-x[data-remove="m4"]', 'aria-label') == 'Remove May photo')
        check('empty thumbnails have no remove button', tp.locator('.slot-x[data-remove="m5"]').count() == 0)
        n0 = len(tchoosers)
        tp.click('.slot-x[data-remove="m4"]'); tp.wait_for_timeout(300)
        check('x removes only that photo, without opening the picker', not tp.locator('.slot[data-slot="m4"].filled').count() and tp.locator('.slot[data-slot="m2"].filled').count() == 1 and len(tchoosers) == n0)
        check('x on the selected slot closes the toolbar', tp.evaluate("document.getElementById('toolbar').hidden") and not tp.evaluate("!!document.querySelector('#preview .cm-hit.selected')"))
        check('toast says "May photo removed" with an Undo button', tp.is_visible('#toast') and 'May photo removed' in tp.inner_text('#toast') and tp.is_visible('#toast-undo'))
        tp.wait_for_timeout(300)
        in_db = tp.evaluate("""() => new Promise(r => { const q = indexedDB.open('calendar-maker'); q.onsuccess = () => { const g = q.result.transaction('photos').objectStore('photos').get('watercolor-girl/m4'); g.onsuccess = () => r(!!g.result); }; })""")
        check('removed photo is deleted from IndexedDB', not in_db)
        tp.click('#toast-undo'); tp.wait_for_timeout(300)
        st = tst('m4')
        check('Undo restores the photo with its zoom and position', st == {'zoom': 1.5, 'px': 0.4, 'py': -0.2} and tp.locator('.slot[data-slot="m4"].filled').count() == 1 and not tp.is_visible('#toast'), st)
        tp.wait_for_timeout(300)
        tp.reload(); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        check('undone photo is still there after reload with zoom and position', tst('m4') == {'zoom': 1.5, 'px': 0.4, 'py': -0.2}, tst('m4'))
        tp.focus('.slot-x[data-remove="m4"]'); tp.keyboard.press('Enter'); tp.wait_for_timeout(300)
        check('remove button works from the keyboard', tst('m4') is None and len(tchoosers) == n0)
        tp.wait_for_timeout(6400)
        check('toast hides by itself after about 6 seconds', not tp.is_visible('#toast'))
        tp.reload(); tp.wait_for_selector('html[data-ready="1"]'); tp.wait_for_timeout(400)
        check('removal persists after reload', tst('m4') is None and tp.inner_text('#photo-count').startswith('3 of 13'), tp.inner_text('#photo-count'))
        check('Remove all photos button is still there', tp.is_visible('#btn-clear'))
        check('no console errors/warnings in round 3 checks', not tlogs, tlogs)
        tctx.close()

        # ---- phone viewport ----
        mctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = mctx.new_page(); mlogs = []
        mp.on('console', lambda m: mlogs.append((m.type, m.text)) if m.type in ('error', 'warning') else None)
        mp.on('pageerror', lambda e: mlogs.append(('pageerror', str(e))))
        mp.goto(URL); mp.wait_for_selector('html[data-ready="1"]'); mp.wait_for_timeout(600)
        mp.screenshot(path=os.path.join(OUT, '04-phone-top-390.png'))
        ov = mp.evaluate("[document.documentElement.scrollWidth, window.innerWidth, Math.max(...[...document.querySelectorAll('.card, .preview, .btn, .seg')].map(e => Math.round(e.getBoundingClientRect().right)))]")
        check('phone 390: no horizontal overflow (page and every card/button inside 390px)', ov[0] <= ov[1] and ov[2] <= ov[1], ov)
        with mp.expect_file_chooser() as fc:
            mp.locator('#preview .cm-hit[data-slot="center"]').dispatch_event('click')
        fc.value.set_files(os.path.join(FIX, 'test-tall.jpg'))
        mp.wait_for_selector('.slot[data-slot="center"].filled')
        with mp.expect_file_chooser() as fc:
            mp.click('.slot[data-slot="m3"]')
        fc.value.set_files(os.path.join(FIX, 'test-wide.jpg')); mp.wait_for_selector('.slot[data-slot="m3"].filled')
        mp.wait_for_timeout(500)
        # phone: bottom sheet + touch gestures (real touch events through CDP)
        cdp = mctx.new_cdp_session(mp)
        def mstate(slot):
            return mp.evaluate("s => { const p = CalendarMaker.app.photos()['watercolor-girl/' + s]; return {zoom: p.zoom, px: p.px, py: p.py}; }", slot)
        def touch(kind, pts):
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
        mp.locator('#preview .cm-hit[data-slot="center"]').scroll_into_view_if_needed()
        bb = mp.locator('#preview .cm-hit[data-slot="center"]').bounding_box()
        tx, ty = bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] * 0.45
        touch('touchStart', [(tx, ty)]); touch('touchEnd', []); mp.wait_for_timeout(500)
        sheet = mp.evaluate("""() => { const t = document.getElementById('toolbar'), r = t.getBoundingClientRect(), h = document.querySelector('#preview .cm-hit[data-slot="center"]').getBoundingClientRect();
           return {hidden: t.hidden, mode: t.dataset.mode, top: r.top, bottom: r.bottom, left: r.left, right: r.right, ih: innerHeight, iw: innerWidth, slotTop: h.top, slotBottom: h.bottom, pos: getComputedStyle(t).position}; }""")
        check('390x844: tap on a filled photo shows the bottom bar', not sheet['hidden'] and sheet['mode'] == 'sheet' and sheet['pos'] == 'fixed', sheet)
        check('390x844: bottom bar is in the viewport, pinned to the bottom, full width', sheet['top'] >= 0 and abs(sheet['bottom'] - sheet['ih']) < 2 and sheet['left'] <= 1 and sheet['right'] >= sheet['iw'] - 1, sheet)
        check('390x844: bottom bar is compact (under 45% of the screen)', (sheet['bottom'] - sheet['top']) < 0.45 * sheet['ih'], sheet['bottom'] - sheet['top'])
        check('390x844: part of the selected photo is visible above the bar', sheet['slotTop'] < sheet['top'] - 60 and sheet['slotBottom'] > 0, sheet)
        mp.screenshot(path=os.path.join(OUT, '06-phone-390-bottom-bar.png'))
        y0 = mp.evaluate('scrollY'); m0s = mstate('center')
        bb = mp.locator('#preview .cm-hit[data-slot="center"]').bounding_box()
        tx, ty = bb['x'] + bb['width'] / 2, max(bb['y'] + 40, min(bb['y'] + bb['height'] * 0.4, sheet['top'] - 80))
        mp.evaluate("() => { const p = CalendarMaker.app.photos()['watercolor-girl/center']; }")
        touch('touchStart', [(tx, ty)])
        for i in range(1, 9): touch('touchMove', [(tx + 4 * i, ty - 6 * i)])
        touch('touchEnd', []); mp.wait_for_timeout(400)
        m1s = mstate('center')
        check('phone: one-finger touch drag moves the photo', m1s['py'] < m0s['py'] or m1s['px'] > m0s['px'], (m0s, m1s))
        check('phone: touch drag does not scroll the page', mp.evaluate('scrollY') == y0, (y0, mp.evaluate('scrollY')))
        check('phone: touch drag syncs the sliders', mp.input_value('#sl-py') == str(round(m1s['py'] * 100)) and mp.input_value('#sl-px') == str(round(m1s['px'] * 100)))
        touch('touchStart', [(tx - 20, ty), (tx + 20, ty)])
        for i in range(1, 9): touch('touchMove', [(tx - 20 - 8 * i, ty), (tx + 20 + 8 * i, ty)])
        touch('touchEnd', []); mp.wait_for_timeout(400)
        m2s = mstate('center')
        check('phone: two-finger pinch zooms the photo', m2s['zoom'] > m1s['zoom'] + 0.3, (m1s, m2s))
        check('phone: pinch syncs the zoom slider', mp.input_value('#sl-zoom') == str(round(m2s['zoom'] * 100)))
        for _ in range(2):
            touch('touchStart', [(tx, ty)]); touch('touchEnd', []); mp.wait_for_timeout(120)
        mp.wait_for_timeout(300)
        check('phone: double-tap resets', mstate('center') == {'zoom': 1, 'px': 0, 'py': 0}, mstate('center'))
        mp.click('#tb-min'); mp.wait_for_timeout(250)
        slim = mp.evaluate("(() => { const r = document.getElementById('toolbar').getBoundingClientRect(); return {h: r.height, bottom: r.bottom, ih: innerHeight, left: r.left, right: r.right, iw: innerWidth, text: document.getElementById('toolbar').textContent}; })()")
        check('phone: minimize collapses the bottom bar to a slim bar with name and zoom', slim['h'] < 60 and abs(slim['bottom'] - slim['ih']) < 2 and slim['left'] <= 1 and slim['right'] >= slim['iw'] - 1 and 'Centre portrait' in slim['text'] and '100%' in slim['text'], slim)
        mp.screenshot(path=os.path.join(OUT, '06b-phone-390-bar-minimized.png'))
        mp.click('#tb-expand'); mp.wait_for_timeout(250)
        check('phone: tapping the slim bar expands it', mp.is_visible('#sl-zoom'))
        mp.eval_on_selector('#sl-zoom', "e => { e.value = 180; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }")
        mp.wait_for_timeout(300)
        mp.reload(); mp.wait_for_selector('html[data-ready="1"]'); mp.wait_for_timeout(500)
        check('phone: slider change persists after reload', abs(mstate('center')['zoom'] - 1.8) < 1e-9, mstate('center'))
        mp.screenshot(path=os.path.join(OUT, '04b-phone-full-390.png'), full_page=True)
        mp.locator('#preview').screenshot(path=os.path.join(OUT, '04c-phone-preview-390.png'))
        xs = mp.evaluate("[...document.querySelectorAll('.slot-x')].map(x => [getComputedStyle(x).opacity, x.getBoundingClientRect().width])")
        check('phone: remove buttons always visible on touch, 36px', xs and all(o == '1' and w >= 36 for o, w in xs), xs)
        bw = mp.evaluate("document.querySelector('#preview').getBoundingClientRect().width")
        check('phone 390: preview is large (over half the width) and zoom + can enlarge it', bw > 195, bw)
        for _ in range(3): mp.tap('#view-in')
        mp.wait_for_timeout(200)
        big = mp.evaluate("[document.getElementById('preview').getBoundingClientRect().width, document.documentElement.scrollWidth, innerWidth]")
        check('phone 390: zoomed preview grows inside its pane, no sideways page scroll', big[0] > bw * 1.7 and big[1] <= big[2], (bw, big))
        mp.tap('#view-fit')
        mp.set_viewport_size({'width': 375, 'height': 740}); mp.keyboard.press('Escape'); mp.evaluate("window.scrollTo(0, 0)"); mp.wait_for_timeout(300)
        bar = mp.evaluate("(() => { const r = document.getElementById('step-nav').getBoundingClientRect(); return {l: r.left, r: r.right, b: r.bottom, sw: document.documentElement.scrollWidth}; })()")
        check('phone 375: Back / Next bar is pinned to the bottom, fits, no sideways scroll', abs(bar['b'] - 740) < 2 and bar['l'] >= 0 and bar['r'] <= 375 and bar['sw'] <= 375, bar)
        mp.set_viewport_size({'width': 390, 'height': 844}); mp.wait_for_timeout(300)
        btns = mp.evaluate("[...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.getBoundingClientRect().height).filter(h => h < 36).length")
        check('phone 390: tap targets at least 36px', btns == 0, btns)
        with mp.expect_download(timeout=60000) as dl:
            mp.click('#dl-phone')
        pp = os.path.join(OUT, 'export-phone-from-390.png'); dl.value.save_as(pp)
        check('phone 390: PNG export works', Image.open(pp).size == (1080, 1920))
        check('no console errors/warnings on phone', not mlogs, mlogs)
        red_suite(b)
        foot_suite(b)
        r5_suite(b)
        b.close()

    return finish()

sys.exit(run())
