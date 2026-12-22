/* Shared SVG helpers for templates: seeded randomness, organic shapes, watercolor filters,
   and the photo slot renderer (cover-fit photo with soft watercolor edges, or a placeholder). */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function n2(n) { return Math.round(n * 100) / 100; }

  /* mulberry32: small seeded PRNG so shapes are stable between renders and exports */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Closed smooth path through points (Catmull-Rom converted to cubic Beziers) */
  function smoothClosed(pts) {
    var n = pts.length, d = 'M' + n2(pts[0][0]) + ' ' + n2(pts[0][1]);
    for (var i = 0; i < n; i++) {
      var p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      d += 'C' + n2(p1[0] + (p2[0] - p0[0]) / 6) + ' ' + n2(p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
        n2(p2[0] - (p3[0] - p1[0]) / 6) + ' ' + n2(p2[1] - (p3[1] - p1[1]) / 6) + ' ' +
        n2(p2[0]) + ' ' + n2(p2[1]);
    }
    return d + 'Z';
  }

  /* Organic blob around (cx, cy) */
  function blob(cx, cy, rx, ry, rand, n, jitter) {
    n = n || 9;
    jitter = jitter == null ? 0.16 : jitter;
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      var r = 1 + (rand() * 2 - 1) * jitter;
      pts.push([cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r]);
    }
    return smoothClosed(pts);
  }

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    return 'M' + n2(x + r) + ' ' + n2(y) + 'H' + n2(x + w - r) + 'A' + n2(r) + ' ' + n2(r) + ' 0 0 1 ' + n2(x + w) + ' ' + n2(y + r) +
      'V' + n2(y + h - r) + 'A' + n2(r) + ' ' + n2(r) + ' 0 0 1 ' + n2(x + w - r) + ' ' + n2(y + h) +
      'H' + n2(x + r) + 'A' + n2(r) + ' ' + n2(r) + ' 0 0 1 ' + n2(x) + ' ' + n2(y + h - r) +
      'V' + n2(y + r) + 'A' + n2(r) + ' ' + n2(r) + ' 0 0 1 ' + n2(x + r) + ' ' + n2(y) + 'Z';
  }

  /* Cover-fit geometry of a photo inside a box. Shared by the renderer, the export and the app.
     p.zoom: user zoom 1..3. p.px / p.py: pan -1..1.
     Pan travel on each axis is the photo's overflow at the user zoom, but never less than
     MIN_TRAVEL of the frame size. When the requested pan needs more room than the overflow
     (for example a portrait photo in a landscape frame has no sideways overflow at 100%),
     the photo is scaled up just enough to keep covering the frame (auto zoom). */
  var MIN_TRAVEL = 0.25;
  function coverGeom(box, p) {
    var z = Math.max(1, Math.min(3, p.zoom || 1));
    var px = Math.max(-1, Math.min(1, p.px || 0));
    var py = Math.max(-1, Math.min(1, p.py || 0));
    var s1 = Math.max(box.w / p.w, box.h / p.h);
    var w1 = p.w * s1, h1 = p.h * s1;                 /* photo size at 100% */
    var hx = (w1 * z - box.w) / 2, hy = (h1 * z - box.h) / 2;   /* overflow per side at user zoom */
    var rx = Math.max(hx, MIN_TRAVEL * box.w), ry = Math.max(hy, MIN_TRAVEL * box.h);
    var sx = px * rx, sy = py * ry;                   /* requested shift of the photo centre */
    var ze = Math.max(z, (box.w + 2 * Math.abs(sx)) / w1, (box.h + 2 * Math.abs(sy)) / h1);
    var dw = w1 * ze, dh = h1 * ze;
    return {
      x: box.x + (box.w - dw) / 2 + sx,
      y: box.y + (box.h - dh) / 2 + sy,
      dw: dw, dh: dh,
      zoom: z, zoomEff: ze, rx: rx, ry: ry, hx: Math.max(0, hx), hy: Math.max(0, hy), w1: w1, h1: h1
    };
  }

  /* <image> for a photo. slotId (optional) adds data attributes the app uses for live dragging. */
  function photoImage(href, box, p, slotId) {
    var g = coverGeom(box, p);
    var data = slotId ? ' data-slot="' + esc(slotId) + '" data-bx="' + n2(box.x) + '" data-by="' + n2(box.y) + '" data-bw="' + n2(box.w) + '" data-bh="' + n2(box.h) + '"' : '';
    return '<image xlink:href="' + esc(href) + '"' + data + ' x="' + n2(g.x) + '" y="' + n2(g.y) + '" width="' + n2(g.dw) + '" height="' + n2(g.dh) + '" preserveAspectRatio="none"/>';
  }

  /* Reusable watercolor filters. ctx.id() prefixes ids so several SVGs can live in one document. */
  function watercolorDefs(ctx) {
    var out = '';
    var edges = [
      { f: 0.040, o: 3, seed: 3, s: 15 },
      { f: 0.050, o: 3, seed: 8, s: 14 },
      { f: 0.035, o: 3, seed: 15, s: 17 },
      { f: 0.045, o: 3, seed: 21, s: 13 }
    ];
    edges.forEach(function (e, i) {
      out += '<filter id="' + ctx.id('edge' + (i + 1)) + '" x="-14%" y="-14%" width="128%" height="128%" color-interpolation-filters="sRGB">' +
        '<feTurbulence type="fractalNoise" baseFrequency="' + e.f + '" numOctaves="' + e.o + '" seed="' + e.seed + '" result="n"/>' +
        '<feDisplacementMap in="SourceGraphic" in2="n" scale="' + e.s + '" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
        '<feGaussianBlur in="d" stdDeviation="1.7"/></filter>';
    });
    /* Splash: ragged displaced shape with pigment mottling */
    out += '<filter id="' + ctx.id('splash') + '" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="4" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="30" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feGaussianBlur in="d" stdDeviation="2.2" result="b"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="11" result="g"/>' +
      '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 0.6" result="ga"/>' +
      '<feComposite in="b" in2="ga" operator="in"/></filter>';
    /* Paint: gentle wobble for line art and washes */
    out += '<filter id="' + ctx.id('paint') + '" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="4" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feGaussianBlur in="d" stdDeviation="0.35"/></filter>';
    /* Brush: rough edges for the title underline and ink strokes */
    out += '<filter id="' + ctx.id('brush') + '" x="-5%" y="-40%" width="110%" height="180%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.09 0.3" numOctaves="2" seed="2" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>';
    return out;
  }

  /* One photo slot: mask with watercolor edges + photo or placeholder + wet-edge ring */
  function photoSlot(ctx, o) {
    var b = o.box;
    var inset = o.inset == null ? 9 : o.inset;
    var inner = { x: b.x + inset, y: b.y + inset, w: b.w - inset * 2, h: b.h - inset * 2 };
    var r = o.radius == null ? Math.min(inner.w, inner.h) * 0.2 : o.radius;
    var d = roundRect(inner.x, inner.y, inner.w, inner.h, r);
    var mid = ctx.id('mask-' + o.id);
    var fid = ctx.id('edge' + (o.edge || 1));
    var p = ctx.photos[o.id];
    var content = '';
    if (p) content = photoImage(p.href, inner, p, o.id);
    else if (ctx.showPlaceholders && o.placeholder) content = o.placeholder(inner);
    var out = '';
    if (!content) return out;
    out += '<mask id="' + mid + '" maskUnits="userSpaceOnUse" x="' + n2(b.x - 12) + '" y="' + n2(b.y - 12) + '" width="' + n2(b.w + 24) + '" height="' + n2(b.h + 24) + '">' +
      '<g filter="url(#' + fid + ')"><path d="' + d + '" fill="#fff"/></g></mask>';
    out += '<g mask="url(#' + mid + ')">' + content + '</g>';
    out += '<path d="' + d + '" fill="none" stroke="' + (o.ring || '#999') + '" stroke-opacity="0.38" stroke-width="2.4" filter="url(#' + fid + ')"/>';
    return out;
  }

  /* ---------- helpers added for the round 5 templates ---------- */
  function rectPath(x, y, w, h) {
    return 'M' + n2(x) + ' ' + n2(y) + 'H' + n2(x + w) + 'V' + n2(y + h) + 'H' + n2(x) + 'Z';
  }
  /* rectangle with cut corners (c = cut size) */
  function chamferPath(x, y, w, h, c) {
    return 'M' + n2(x + c) + ' ' + n2(y) + 'H' + n2(x + w - c) + 'L' + n2(x + w) + ' ' + n2(y + c) + 'V' + n2(y + h - c) +
      'L' + n2(x + w - c) + ' ' + n2(y + h) + 'H' + n2(x + c) + 'L' + n2(x) + ' ' + n2(y + h - c) + 'V' + n2(y + c) + 'Z';
  }
  /* slightly wobbly rounded rectangle, hand drawn look (seeded) */
  function wobblyRect(x, y, w, h, r, rand, amp) {
    var pts = [], steps = 4, i, t, rr = Math.min(r, w / 2, h / 2);
    function j() { return (rand() - 0.5) * 2 * amp; }
    var cx = x + w / 2, cy = y + h / 2;
    var corners = [[x + rr, y + rr, 180], [x + w - rr, y + rr, 270], [x + w - rr, y + h - rr, 0], [x + rr, y + h - rr, 90]];
    corners.forEach(function (c) {
      for (i = 0; i <= steps; i++) {
        t = (c[2] + (i / steps) * 90) * Math.PI / 180;
        pts.push([c[0] + Math.cos(t) * rr + j(), c[1] + Math.sin(t) * rr + j()]);
      }
    });
    /* add a midpoint on every side so the long edges wobble too */
    var out = [];
    for (i = 0; i < pts.length; i++) {
      out.push(pts[i]);
      var nx = pts[(i + 1) % pts.length];
      if (i % (steps + 1) === steps) out.push([(pts[i][0] + nx[0]) / 2 + j(), (pts[i][1] + nx[1]) / 2 + j()]);
    }
    return smoothClosed(out);
  }

  /* Clip a photo (or a placeholder) to any path. o: { id, box, d, placeholder(box) } */
  function clipPhoto(ctx, o) {
    var p = ctx.photos[o.id], content = '';
    if (p) content = photoImage(p.href, o.box, p, o.id);
    else if (ctx.showPlaceholders && o.placeholder) content = o.placeholder(o.box);
    if (!content) return '';
    var cid = ctx.id('clip-' + o.id);
    return '<clipPath id="' + cid + '"><path d="' + o.d + '"/></clipPath><g clip-path="url(#' + cid + ')">' + content + '</g>';
  }

  /* Neutral placeholder picture: sky, sun and two hills. c: { bg, sun, h1, h2 } */
  function placeholderArt(b, c) {
    var o = '<rect x="' + n2(b.x) + '" y="' + n2(b.y) + '" width="' + n2(b.w) + '" height="' + n2(b.h) + '" fill="' + c.bg + '"/>';
    var r = Math.min(b.w, b.h) * 0.13;
    o += '<circle cx="' + n2(b.x + b.w * 0.7) + '" cy="' + n2(b.y + b.h * 0.3) + '" r="' + n2(r) + '" fill="' + c.sun + '"/>';
    o += '<path d="M' + n2(b.x) + ' ' + n2(b.y + b.h * 0.82) + 'C' + n2(b.x + b.w * 0.2) + ' ' + n2(b.y + b.h * 0.5) + ' ' + n2(b.x + b.w * 0.4) + ' ' + n2(b.y + b.h * 0.5) + ' ' + n2(b.x + b.w * 0.62) + ' ' + n2(b.y + b.h * 0.8) +
      'L' + n2(b.x + b.w * 0.62) + ' ' + n2(b.y + b.h) + 'L' + n2(b.x) + ' ' + n2(b.y + b.h) + 'Z" fill="' + c.h1 + '"/>';
    o += '<path d="M' + n2(b.x + b.w * 0.35) + ' ' + n2(b.y + b.h) + 'C' + n2(b.x + b.w * 0.55) + ' ' + n2(b.y + b.h * 0.55) + ' ' + n2(b.x + b.w * 0.8) + ' ' + n2(b.y + b.h * 0.58) + ' ' + n2(b.x + b.w) + ' ' + n2(b.y + b.h * 0.75) +
      'L' + n2(b.x + b.w) + ' ' + n2(b.y + b.h) + 'Z" fill="' + c.h2 + '"/>';
    return o;
  }

  /* Month grid as text. o: { x, y, w, rh, mo, family, fs, weight, color, dowColor, dowFs, dowWeight, red, satColor,
       noDow, rows, decor(d, col, row, cx, cy, info) -> svg drawn under the number }.
     red: colour for Sundays and the fixed national holidays (CM.cal.HOLIDAYS); the Sunday header letter uses it too.
     Every day number gets class cm-d with data-m, data-d, data-c (column), data-r (row), data-wd (weekday, 0 Sunday)
     and data-red="1" on red days, so tests can verify it. Returns { svg, h }. rows defaults to 6 so blocks line up. */
  function dayGrid(ctx, o) {
    var CMc = CM.cal, grid = CMc.monthGrid(ctx.year, o.mo, ctx.weekStart);
    var letters = CMc.weekdayLetters(ctx.weekStart), cw = o.w / 7, rows = o.rows || 6, off = o.noDow ? 0 : 1;
    var fs = o.fs, dfs = o.dowFs || fs * 0.82, out = '', i, col, row;
    var red = o.red || o.sunColor || '#d32f2f';
    function wdOf(c) { return (c + ctx.weekStart) % 7; }
    var fam = ' font-family="' + o.family + '" text-anchor="middle"';
    if (!o.noDow) {
      out += '<g' + fam + ' font-size="' + n2(dfs) + '" font-weight="' + (o.dowWeight || o.weight || 400) + '">';
      letters.forEach(function (l, c) {
        var wd = wdOf(c), fill = wd === 0 ? red : (wd === 6 && o.satColor ? o.satColor : (o.dowColor || o.color));
        out += '<text class="cm-dow" x="' + n2(o.x + cw * (c + 0.5)) + '" y="' + n2(o.y + o.rh * 0.5 + dfs * 0.34) + '" fill="' + fill + '">' + l + '</text>';
      });
      out += '</g>';
    }
    function info(d, c) { var wd = wdOf(c), hol = CMc.holidayName(o.mo, d); return { wd: wd, hol: hol, red: wd === 0 || !!hol }; }
    if (o.decor) {
      for (i = 0; i < grid.cells.length; i++) {
        if (grid.cells[i] === null) continue;
        col = i % 7; row = Math.floor(i / 7);
        out += o.decor(grid.cells[i], col, row, o.x + cw * (col + 0.5), o.y + o.rh * (row + off + 0.5), info(grid.cells[i], col));
      }
    }
    out += '<g' + fam + ' font-size="' + n2(fs) + '" font-weight="' + (o.weight || 400) + '">';
    for (i = 0; i < grid.cells.length; i++) {
      var d = grid.cells[i];
      if (d === null) continue;
      col = i % 7; row = Math.floor(i / 7);
      var inf = info(d, col);
      var fill = inf.red ? red : (inf.wd === 6 && o.satColor ? o.satColor : o.color);
      out += '<text class="cm-d" data-m="' + o.mo + '" data-d="' + d + '" data-c="' + col + '" data-r="' + row + '" data-wd="' + inf.wd + '"' + (inf.red ? ' data-red="1"' : '') +
        (inf.hol ? ' data-hol="' + esc(inf.hol) + '"' : '') + ' x="' + n2(o.x + cw * (col + 0.5)) + '" y="' + n2(o.y + o.rh * (row + off + 0.5) + fs * 0.34) + '" fill="' + fill + '"' +
        (inf.red && o.redWeight ? ' font-weight="' + o.redWeight + '"' : '') + '>' + d + '</text>';
    }
    out += '</g>';
    return { svg: out, h: o.rh * (rows + off) };
  }

  /* Soft drop shadow filter. Returns the <filter> markup (put it in <defs>). */
  function shadowDef(id, dx, dy, blur, opacity, color) {
    return '<filter id="' + id + '" x="-20%" y="-20%" width="140%" height="150%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="' + blur + '" result="b"/><feOffset in="b" dx="' + dx + '" dy="' + dy + '" result="o"/>' +
      '<feFlood flood-color="' + (color || '#000') + '" flood-opacity="' + opacity + '" result="c"/><feComposite in="c" in2="o" operator="in" result="s"/>' +
      '<feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  }

  /* One-line title that shrinks to fit maxW. Returns the font size to use. */
  function fitText(text, fs, maxW, charW) {
    var est = text.length * fs * charW;
    return est > maxW ? fs * maxW / est : fs;
  }
  function titleText(ctx, max) {
    var t = (ctx.title && ctx.title.trim()) ? ctx.title.trim() : (ctx.year + ' CALENDAR');
    return t.slice(0, max || 28);
  }

  CM.svg = {
    esc: esc, n2: n2, rng: rng, smoothClosed: smoothClosed, blob: blob, roundRect: roundRect,
    photoImage: photoImage, coverGeom: coverGeom, MIN_TRAVEL: MIN_TRAVEL, watercolorDefs: watercolorDefs, photoSlot: photoSlot,
    rectPath: rectPath, chamferPath: chamferPath, wobblyRect: wobblyRect, clipPhoto: clipPhoto, placeholderArt: placeholderArt,
    dayGrid: dayGrid, shadowDef: shadowDef, fitText: fitText, titleText: titleText
  };
})();
