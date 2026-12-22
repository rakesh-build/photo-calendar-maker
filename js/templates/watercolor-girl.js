/* Template: Watercolor Girl
   Portrait poster: handwritten title, a big centre photo, 12 month blocks (5 left, 5 right,
   October and November side by side under the centre photo). Every slot has soft watercolor edges,
   a season splash, and a code-made placeholder when empty. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;

  var SERIF = "'CM Serif', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
  var BRUSH = "'CM Brush', 'Kaushan Script', 'Brush Script MT', cursive";
  var INK = '#2a2420';
  var RED = '#d62828';   /* Sundays and fixed national holidays */

  var BASE = { green: '#6dbb6a', green2: '#a9dca0', yellow: '#ffd96b', drop: '#7fb6e6', sand: '#f2e2bf', c: '#d7a05a', b2: '#f9c7d4' };
  function pal(o) { var r = {}, k; for (k in BASE) r[k] = BASE[k]; for (k in o) r[k] = o[k]; return r; }

  var PAL = [
    pal({ c1: '#9fd2f0', c2: '#d9eefb', line: '#4f86ad', a: '#bfe3f7', b: '#ffffff' }),                                   /* Jan icy blue */
    pal({ c1: '#f6a5c2', c2: '#fcd5e3', line: '#c25581', dow: '#94578a', a: '#f58bb0', b: '#fbc1d6' }),                                   /* Feb pink */
    pal({ c1: '#a5d89c', c2: '#d5efc3', line: '#4c8a47', a: '#f6a3b8', b: '#7cc576', b2: '#ffe08a', green: '#5fae5b' }), /* Mar fresh green */
    pal({ c1: '#c6a8ec', c2: '#e6d9f7', line: '#7a55b3', a: '#b48be0', b: '#f1c9ea' }),                                   /* Apr lilac */
    pal({ c1: '#f9b7a3', c2: '#fcdacd', line: '#c2634a', dow: '#9a6a52', a: '#f79a8a', b: '#fbd2b8' }),                                   /* May peach pink */
    pal({ c1: '#fadb55', c2: '#fdf0a8', line: '#c79a10', a: '#fbc531', b: '#ffe57a' }),                                   /* Jun sunny yellow */
    pal({ c1: '#e8809a', c2: '#f5b8c6', line: '#b04462', dow: '#8c4f6e', a: '#e9607f', b: '#f9c0cc', drop: '#e8809a' }),                  /* Jul rose */
    pal({ c1: '#91ddc6', c2: '#c9f1e3', line: '#2f8f77', a: '#5fc9a8', b: '#a7e6d1' }),                                   /* Aug mint */
    pal({ c1: '#f3a55c', c2: '#f9d3a4', line: '#bf6a1c', a: '#f6b73c', b: '#8a5a2b' }),                                   /* Sep warm orange */
    pal({ c1: '#e2a334', c2: '#f1cc76', line: '#a4620f', a: '#d9772b', b: '#c0392b', c: '#e2a334' }),                     /* Oct amber */
    pal({ c1: '#a97c5d', c2: '#f0e3cc', line: '#6d4a33', a: '#c49a78', b: '#f5ead6', c: '#e8d3b0' }),                     /* Nov brown and cream */
    pal({ c1: '#e0605a', c2: '#7dbb8a', line: '#8f2f2c', a: '#d9534f', b: '#4f9d69' })                                    /* Dec red and green */
  ];
  var KINDS = ['snowflake', 'heart', 'flowers', 'butterfly', 'blossom', 'sun', 'umbrella', 'palm', 'sunflower', 'leaves', 'coffee', 'xmashat'];
  var LEFT = [0, 2, 4, 6, 8];
  var RIGHT = [1, 3, 5, 7, 11];

  var slots = [{ id: 'center', label: 'Centre portrait', hint: 'Tall photo, best in portrait' }];
  CM.cal.MONTH_NAMES.forEach(function (name, i) { slots.push({ id: 'm' + i, label: name, month: i, hint: 'Photo for ' + name }); });

  function layout(W, H) {
    var m = 36, gap = 18, colW = 240;
    var titleH = Math.round(H * 0.105);
    var bottomPad = 26;
    var rowH = (H - titleH - bottomPad) / 5;
    var blockH = rowH - 6;
    var out = { blocks: {}, titleH: titleH };
    function block(id, x, y, w) {
      var ill = blockH * 0.4;
      var pw = Math.min(w * 0.74, ill * 1.3);
      out.blocks[id] = { x: x, y: y, w: w, h: blockH, ill: ill };
      out[id] = { x: x + (w - pw) / 2, y: y + 2, w: pw, h: ill };
    }
    LEFT.forEach(function (mo, r) { block('m' + mo, m, titleH + r * rowH, colW); });
    RIGHT.forEach(function (mo, r) { block('m' + mo, W - m - colW, titleH + r * rowH, colW); });
    var cx0 = m + colW + gap, cw = W - 2 * cx0, bw = (cw - 10) / 2;
    block('m9', cx0, titleH + 4 * rowH, bw);
    block('m10', cx0 + bw + 10, titleH + 4 * rowH, bw);
    out.center = { x: cx0 - 4, y: titleH + 4, w: cw + 8, h: 4 * rowH - 16 };
    return out;
  }

  /* ---------- title ---------- */
  function title(ctx) {
    var W = ctx.W, th = ctx.layout.titleH;
    var text = (ctx.title && ctx.title.trim()) ? ctx.title.trim().slice(0, 28) : (ctx.year + ' CALENDAR');
    var fs = th * 0.52;
    var estW = text.length * fs * 0.6;
    if (estW > W * 0.8) { fs = fs * (W * 0.8) / estW; estW = W * 0.8; }
    var y = th * 0.6;
    var x0 = W / 2 - estW / 2, x1 = W / 2 + estW / 2;
    var f = ctx.id('brush');
    var o = '';
    o += '<text x="' + W / 2 + '" y="' + n2(y) + '" text-anchor="middle" font-family="' + BRUSH + '" font-size="' + n2(fs) + '" fill="#161412" filter="url(#' + f + ')">' + S.esc(text) + '</text>';
    var uy = y + th * 0.13, ut = Math.max(3, th * 0.03);
    o += '<path d="M' + n2(x0 + 10) + ' ' + n2(uy) + 'C' + n2(W / 2 - 160) + ' ' + n2(uy - ut * 2) + ' ' + n2(W / 2 + 120) + ' ' + n2(uy - ut * 3) + ' ' + n2(x1) + ' ' + n2(uy - ut) +
      'C' + n2(W / 2 + 120) + ' ' + n2(uy - ut * 1.2) + ' ' + n2(W / 2 - 160) + ' ' + n2(uy + ut * 0.2) + ' ' + n2(x0 + 10) + ' ' + n2(uy + ut * 0.8) + 'Z" fill="#161412" filter="url(#' + f + ')"/>';
    o += '<path d="M' + n2(W / 2 - 40) + ' ' + n2(uy + ut * 2.6) + 'Q' + n2(W / 2 + 80) + ' ' + n2(uy + ut * 1.6) + ' ' + n2(x1 - 20) + ' ' + n2(uy + ut * 2.4) + '" stroke="#161412" stroke-width="' + n2(ut * 0.6) + '" fill="none" stroke-linecap="round" filter="url(#' + f + ')"/>';
    var P = CM.motifParts;
    var ds = th * 0.09;
    var ink = { line: '#161412' };
    o += P.sparkle(x0 - 26, y - fs * 0.62, ds * 1.5, '#161412') + P.sparkle(x0 - 54, y - fs * 0.2, ds * 0.9, '#f4a7c3') + P.sparkle(x0 - 14, y + fs * 0.05, ds * 0.7, '#9fd0ee');
    o += P.sparkle(x1 + 22, y - fs * 0.7, ds * 1.2, '#161412') + P.sparkle(x1 + 50, y - fs * 0.3, ds * 0.8, '#c6a8ec');
    o += P.heart(x1 + 30, y - fs * 0.05, ds * 0.9, ink, 2.2, 'none') + P.heart(x0 - 38, y - fs * 0.95, ds * 0.7, { line: '#d9638c' }, 2.2, '#f8c1d4');
    return o;
  }

  /* ---------- splash helpers ---------- */
  function splash(ctx, cx, cy, rx, ry, colors, seed, alpha) {
    var r = S.rng(seed), f = ctx.id('splash'), o = '<g filter="url(#' + f + ')">';
    o += '<path d="' + S.blob(cx - rx * 0.1, cy + ry * 0.06, rx, ry, r, 9, 0.14) + '" fill="' + colors[0] + '" fill-opacity="' + alpha[0] + '"/>';
    o += '<path d="' + S.blob(cx + rx * 0.14, cy - ry * 0.08, rx * 0.86, ry * 0.9, r, 9, 0.16) + '" fill="' + colors[1] + '" fill-opacity="' + alpha[1] + '"/>';
    if (colors[2]) o += '<path d="' + S.blob(cx - rx * 0.05, cy + ry * 0.2, rx * 0.7, ry * 0.65, r, 8, 0.18) + '" fill="' + colors[2] + '" fill-opacity="' + alpha[2] + '"/>';
    o += '</g>';
    return o;
  }
  function drops(ctx, cx, cy, rx, ry, color, seed, count) {
    var r = S.rng(seed), o = '<g fill="' + color + '" fill-opacity="0.55">';
    for (var i = 0; i < count; i++) {
      var a = r() * Math.PI * 2, d = 1.0 + r() * 0.28;
      o += '<circle cx="' + n2(cx + Math.cos(a) * rx * d) + '" cy="' + n2(cy + Math.sin(a) * ry * d) + '" r="' + n2(2 + r() * 5) + '"/>';
    }
    return o + '</g>';
  }

  /* ---------- placeholders ---------- */
  function monthPlaceholder(ctx, mo) {
    var p = PAL[mo];
    return function (b) {
      var cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = S.rng(900 + mo);
      var o = '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="' + p.c2 + '"/>';
      o += '<path d="' + S.blob(cx + b.w * 0.12, cy - b.h * 0.1, b.w * 0.5, b.h * 0.5, r, 9, 0.2) + '" fill="' + p.c1 + '" fill-opacity="0.45"/>';
      o += '<path d="' + S.blob(cx - b.w * 0.2, cy + b.h * 0.22, b.w * 0.34, b.h * 0.3, r, 8, 0.2) + '" fill="#fff" fill-opacity="0.5"/>';
      o += '<g filter="url(#' + ctx.id('paint') + ')">' + CM.motif(KINDS[mo], cx, cy + b.h * 0.02, Math.min(b.w, b.h) * 0.82, p, 1.5) + '</g>';
      return o;
    };
  }

  function bouquet(ctx) {
    return function (b) {
      var P = CM.motifParts, r = S.rng(77), sw = 1.8;
      var line = { line: '#7b6a8f' };
      var o = '<rect x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" fill="#f6f1fb"/>';
      o += '<path d="' + S.blob(b.x + b.w * 0.35, b.y + b.h * 0.3, b.w * 0.55, b.h * 0.2, r, 9, 0.2) + '" fill="#bcdcf4" fill-opacity="0.6"/>';
      o += '<path d="' + S.blob(b.x + b.w * 0.7, b.y + b.h * 0.58, b.w * 0.5, b.h * 0.2, r, 9, 0.2) + '" fill="#f8c3d7" fill-opacity="0.6"/>';
      o += '<path d="' + S.blob(b.x + b.w * 0.4, b.y + b.h * 0.85, b.w * 0.6, b.h * 0.14, r, 9, 0.2) + '" fill="#d6c6f2" fill-opacity="0.65"/>';
      var X = function (f) { return b.x + b.w * f; }, Y = function (f) { return b.y + b.h * f; };
      var heads = [[0.5, 0.2, 0.2, '#f9a9c6', 6], [0.26, 0.34, 0.15, '#c5aaf0', 5], [0.76, 0.32, 0.16, '#a9d3f3', 5], [0.36, 0.52, 0.12, '#fbc4a8', 5], [0.68, 0.5, 0.13, '#f9a9c6', 6], [0.5, 0.4, 0.11, '#d9c5f5', 5]];
      var base = [X(0.5), Y(0.95)];
      var g = '<g stroke="#6dae72" stroke-width="3.2" fill="none" stroke-linecap="round">';
      heads.forEach(function (h) {
        g += '<path d="M' + n2(base[0]) + ' ' + n2(base[1]) + 'Q' + n2(X((h[0] + 0.5) / 2 + (h[0] < 0.5 ? -0.08 : 0.08))) + ' ' + n2(Y(0.7)) + ' ' + n2(X(h[0])) + ' ' + n2(Y(h[1]) + b.w * h[2] * 0.6) + '"/>';
      });
      o += g + '</g>';
      [[0.38, 0.72, -35], [0.62, 0.7, -145], [0.3, 0.6, -10], [0.72, 0.6, -170], [0.44, 0.82, -60], [0.56, 0.8, -120]].forEach(function (l) {
        o += P.leaf(X(l[0]), Y(l[1]), b.w * 0.2, l[2], '#a9dca0', { line: '#5a9a62' }, sw);
      });
      heads.forEach(function (h) { o += P.flower(X(h[0]), Y(h[1]), b.w * h[2], h[4], h[3], '#ffe08a', line, sw); });
      o += CM.motif('butterfly', X(0.2), Y(0.12), b.w * 0.2, { line: '#7a55b3', a: '#b48be0', b: '#f1c9ea' }, 1.6);
      o += CM.motif('butterfly', X(0.82), Y(0.62), b.w * 0.14, { line: '#c25581', a: '#f58bb0', b: '#fbc1d6' }, 1.6);
      o += P.sparkle(X(0.82), Y(0.1), 12, '#9fd0ee') + P.sparkle(X(0.14), Y(0.5), 9, '#f4a7c3') + P.sparkle(X(0.86), Y(0.88), 10, '#c6a8ec');
      return '<g filter="url(#' + ctx.id('paint') + ')">' + o + '</g>';
    };
  }

  /* ---------- centre ---------- */
  function centre(ctx) {
    var b = ctx.layout.center, cx = b.x + b.w / 2;
    var o = '';
    o += splash(ctx, cx - b.w * 0.05, b.y + b.h * 0.28, b.w * 0.62, b.h * 0.2, ['#a9d3f2', '#cfe6f8'], 31, [0.6, 0.55]);
    o += splash(ctx, cx + b.w * 0.08, b.y + b.h * 0.58, b.w * 0.6, b.h * 0.22, ['#f8bdd3', '#fbd9e6'], 32, [0.6, 0.55]);
    o += splash(ctx, cx - b.w * 0.04, b.y + b.h * 0.86, b.w * 0.58, b.h * 0.16, ['#cdbcf0', '#e3d9f7'], 33, [0.62, 0.55]);
    o += drops(ctx, cx, b.y + b.h * 0.5, b.w * 0.62, b.h * 0.5, '#c6a8ec', 41, 14);
    o += S.photoSlot(ctx, { id: 'center', box: b, inset: 30, radius: b.w * 0.2, edge: 3, ring: '#9a86c4', placeholder: bouquet(ctx) });
    return o;
  }

  /* ---------- month block ---------- */
  function month(ctx, mo) {
    var id = 'm' + mo, bl = ctx.layout.blocks[id], box = ctx.layout[id], p = PAL[mo];
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    var o = '';
    o += splash(ctx, cx, cy, box.w * 0.6, box.h * 0.58, [p.c1, p.c2], 200 + mo * 7, [0.5, 0.78]);
    o += drops(ctx, cx, cy, box.w * 0.6, box.h * 0.55, p.c1, 300 + mo, 6);
    o += S.photoSlot(ctx, { id: id, box: box, inset: 7, radius: Math.min(box.w, box.h) * 0.22, edge: (mo % 4) + 1, ring: p.line, placeholder: monthPlaceholder(ctx, mo) });

    var hasPlaceholder = !ctx.photos[id] && ctx.showPlaceholders;
    if (!hasPlaceholder) {
      var ds = Math.max(30, Math.min(46, bl.w * 0.2));
      var rightSide = (LEFT.indexOf(mo) >= 0) || mo === 10;
      var dx = rightSide ? box.x + box.w - ds * 0.12 : box.x + ds * 0.12;
      o += '<g filter="url(#' + ctx.id('paint') + ')">' + CM.motif(KINDS[mo], dx, box.y + box.h - ds * 0.34, ds, p, 1.25) + '</g>';
    }

    /* name */
    var nfs = Math.min(bl.h * 0.085, bl.w * 0.112);
    var nameY = bl.y + bl.ill + bl.h * 0.1;
    o += '<text class="wg-name cm-mn" data-m="' + mo + '" x="' + n2(bl.x + bl.w / 2) + '" y="' + n2(nameY) + '" text-anchor="middle" font-family="' + SERIF + '" font-size="' + n2(nfs) + '" font-weight="600" letter-spacing="' + n2(nfs * 0.14) + '" fill="' + INK + '">' + CM.cal.MONTH_NAMES[mo].toUpperCase() + '</text>';

    /* grid: header + up to 6 rows, always spaced for 6 so every block lines up */
    var gTop = nameY + bl.h * 0.03;
    var avail = bl.y + bl.h - gTop;
    var rh = avail / 7, gx = bl.x + bl.w * 0.03, cw = (bl.w * 0.94) / 7;
    var fs = Math.min(cw * 0.5, rh * 0.64);
    var grid = CM.cal.monthGrid(ctx.year, mo, ctx.weekStart);
    var letters = CM.cal.weekdayLetters(ctx.weekStart);
    o += '<g font-family="' + SERIF + '" text-anchor="middle" font-size="' + n2(fs) + '">';
    letters.forEach(function (l, i) {
      o += '<text class="wg-dow cm-dow" x="' + n2(gx + cw * (i + 0.5)) + '" y="' + n2(gTop + rh * 0.72) + '" font-weight="700" fill="' + ((i + ctx.weekStart) % 7 === 0 ? RED : (p.dow || p.line)) + '">' + l + '</text>';
    });
    for (var i = 0; i < grid.cells.length; i++) {
      var d = grid.cells[i];
      if (d === null) continue;
      var col = i % 7, row = Math.floor(i / 7);
      var wd = (col + ctx.weekStart) % 7, hol = CM.cal.holidayName(mo, d), red = wd === 0 || !!hol;
      o += '<text class="wg-num cm-d" data-m="' + mo + '" data-d="' + d + '" data-c="' + col + '" data-r="' + row + '" data-wd="' + wd + '"' + (red ? ' data-red="1"' : '') + (hol ? ' data-hol="' + S.esc(hol) + '"' : '') +
        ' x="' + n2(gx + cw * (col + 0.5)) + '" y="' + n2(gTop + rh * (row + 1.72)) + '" font-weight="700" fill="' + (red ? RED : INK) + '">' + d + '</text>';
    }
    o += '</g>';
    return o;
  }

  function render(ctx) {
    var o = '<rect width="' + ctx.W + '" height="' + ctx.H + '" fill="#ffffff"/>';
    o += '<defs>' + S.watercolorDefs(ctx) + '</defs>';
    o += centre(ctx);
    for (var mo = 0; mo < 12; mo++) o += month(ctx, mo);
    o += title(ctx);
    return o;
  }

  CM.registerTemplate({
    id: 'watercolor-girl',
    name: 'Watercolor Girl',
    blurb: 'Big centre portrait, 12 month photos, soft season splashes.',
    status: 'ready',
    slots: slots,
    layout: layout,
    render: render,
    styles: '.wg-num,.wg-dow,.wg-name{font-variant-numeric:lining-nums tabular-nums;}',
    palettes: PAL
  });
})();
