/* Template: Rangoli Festive
   Rich and celebratory: a marigold and mango leaf toran across the top, a big round photo inside a rangoli petal ring,
   four diamond photos around it, and twelve cream month cards with gold trim. Two palettes: Maroon and Peacock.
   All drawing is done in code, nothing is copied. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var ROZHA = "'CM Rozha', 'Rozha One', Georgia, 'Times New Roman', serif";
  var INTER = "'CM Inter', Inter, 'Segoe UI', Arial, sans-serif";
  var RED = '#c1121f';
  var PAL = {
    maroon: { bg: '#5c0f22', bg2: '#7a1730', gold: '#f2c14e', gold2: '#c9962a', card: '#fff5e1', ink: '#4a1020', petal: ['#e8495f', '#f39c34', '#f7d154', '#ffffff'] },
    peacock: { bg: '#0e3b5c', bg2: '#145277', gold: '#f2c14e', gold2: '#c9962a', card: '#fdf6e6', ink: '#123a52', petal: ['#1fa38a', '#f39c34', '#f7d154', '#ffffff'] }
  };

  var slots = [
    { id: 'hero', label: 'Round photo', hint: 'The big round photo in the rangoli', big: true },
    { id: 'd0', label: 'Diamond 1', hint: 'Left top diamond' },
    { id: 'd1', label: 'Diamond 2', hint: 'Left bottom diamond' },
    { id: 'd2', label: 'Diamond 3', hint: 'Right top diamond' },
    { id: 'd3', label: 'Diamond 4', hint: 'Right bottom diamond' }
  ];

  function layout(W, H) {
    var tall = H > 1600, out = { tall: tall };
    out.toranH = tall ? 92 : 74;
    out.titleY = out.toranH + (tall ? 78 : 62);
    var r = tall ? 196 : 132, ring = tall ? 44 : 32;
    out.r = r; out.ring = ring;
    out.cx = W / 2; out.cy = out.titleY + (tall ? 36 : 26) + ring + r;
    out.hero = { x: out.cx - r, y: out.cy - r, w: 2 * r, h: 2 * r };
    var hd = tall ? 80 : 58, dx = tall ? 132 : 128, gap = tall ? 8 : 6;
    out.hd = hd;
    [['d0', dx, -1], ['d1', dx, 1], ['d2', W - dx, -1], ['d3', W - dx, 1]].forEach(function (a) {
      var cy = out.cy + a[2] * (hd + gap / 2);
      out[a[0]] = { x: a[1] - hd, y: cy - hd, w: 2 * hd, h: 2 * hd };
    });
    var cardsY = out.cy + r + ring + (tall ? 40 : 30), bottom = H - (tall ? 58 : 52), mX = 44, gX = 16, gY = tall ? 18 : 14;
    out.cw = (W - 2 * mX - 3 * gX) / 4;
    out.ch = (bottom - cardsY - 2 * gY) / 3;
    out.cards = [];
    for (var i = 0; i < 12; i++) out.cards.push({ x: mX + (i % 4) * (out.cw + gX), y: cardsY + Math.floor(i / 4) * (out.ch + gY) });
    return out;
  }

  function circ(cx, cy, r) {
    return 'M' + n2(cx - r) + ' ' + n2(cy) + 'a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(2 * r) + ' 0a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(-2 * r) + ' 0Z';
  }
  function diamond(b) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2, h = b.w / 2;
    return 'M' + n2(cx) + ' ' + n2(cy - h) + 'L' + n2(cx + h) + ' ' + n2(cy) + 'L' + n2(cx) + ' ' + n2(cy + h) + 'L' + n2(cx - h) + ' ' + n2(cy) + 'Z';
  }
  /* one petal shape pointing outwards from (cx,cy) at angle a */
  function petal(cx, cy, r0, r1, a, wd) {
    var c = Math.cos(a), s = Math.sin(a), px = -s, py = c;
    var x0 = cx + c * r0, y0 = cy + s * r0, x1 = cx + c * r1, y1 = cy + s * r1, mx = cx + c * (r0 + (r1 - r0) * 0.45), my = cy + s * (r0 + (r1 - r0) * 0.45);
    return 'M' + n2(x0) + ' ' + n2(y0) + 'Q' + n2(mx + px * wd) + ' ' + n2(my + py * wd) + ' ' + n2(x1) + ' ' + n2(y1) + 'Q' + n2(mx - px * wd) + ' ' + n2(my - py * wd) + ' ' + n2(x0) + ' ' + n2(y0) + 'Z';
  }

  function marigold(cx, cy, r, col, col2) {
    var o = '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r) + '" fill="' + col + '"/>';
    for (var i = 0; i < 10; i++) {
      var a = i * Math.PI / 5;
      o += '<circle cx="' + n2(cx + Math.cos(a) * r * 0.62) + '" cy="' + n2(cy + Math.sin(a) * r * 0.62) + '" r="' + n2(r * 0.42) + '" fill="' + col2 + '" fill-opacity="0.55"/>';
    }
    return o + '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r * 0.3) + '" fill="#b5541a"/>';
  }
  function leaf(x, y, len, ang) {
    var c = Math.cos(ang), s = Math.sin(ang), px = -s, py = c, w = len * 0.32;
    var ex = x + c * len, ey = y + s * len, mx = x + c * len * 0.5, my = y + s * len * 0.5;
    return '<path d="M' + n2(x) + ' ' + n2(y) + 'Q' + n2(mx + px * w) + ' ' + n2(my + py * w) + ' ' + n2(ex) + ' ' + n2(ey) + 'Q' + n2(mx - px * w) + ' ' + n2(my - py * w) + ' ' + n2(x) + ' ' + n2(y) + 'Z" fill="#3f8f3a"/>' +
      '<path d="M' + n2(x) + ' ' + n2(y) + 'L' + n2(ex) + ' ' + n2(ey) + '" stroke="#2c6b28" stroke-width="1.2"/>';
  }

  function toran(ctx, P) {
    var W = ctx.W, th = ctx.layout.toranH, o = '';
    o += '<rect x="0" y="0" width="' + W + '" height="' + n2(th * 0.32) + '" fill="' + P.bg2 + '"/>';
    o += '<path d="M0 ' + n2(th * 0.3) + 'H' + W + '" stroke="' + P.gold + '" stroke-width="3"/>';
    var n = 17, step = W / n;
    for (var i = 0; i < n; i++) {
      var x = step * (i + 0.5), y = th * 0.3;
      o += leaf(x - 2, y, th * 0.5, Math.PI / 2 + 0.25) + leaf(x + 2, y, th * 0.5, Math.PI / 2 - 0.25);
      o += '<path d="M' + n2(x) + ' ' + n2(y) + 'V' + n2(y + th * 0.42) + '" stroke="' + P.gold2 + '" stroke-width="1.5"/>';
      o += marigold(x, y + th * 0.5, th * 0.13, i % 2 ? '#f6a21e' : '#f7c531', '#ffde7a');
      if (i < n - 1) o += marigold(x + step / 2, y + th * 0.08, th * 0.1, '#f6a21e', '#ffd27a');
    }
    return o;
  }

  function rangoli(ctx, P) {
    var L = ctx.layout, cx = L.cx, cy = L.cy, r = L.r, R = L.r + L.ring, o = '', i, a;
    o += '<circle cx="' + cx + '" cy="' + n2(cy) + '" r="' + n2(R + 10) + '" fill="' + P.bg2 + '"/>';
    for (i = 0; i < 24; i++) {
      a = i * Math.PI / 12;
      o += '<path d="' + petal(cx, cy, r + 2, R + 4, a, L.ring * 0.34) + '" fill="' + P.petal[i % 2 ? 1 : 0] + '"/>';
    }
    for (i = 0; i < 24; i++) {
      a = (i + 0.5) * Math.PI / 12;
      o += '<path d="' + petal(cx, cy, r + 2, r + L.ring * 0.62, a, L.ring * 0.2) + '" fill="' + P.petal[2] + '"/>';
      o += '<circle cx="' + n2(cx + Math.cos(a) * (R + 2)) + '" cy="' + n2(cy + Math.sin(a) * (R + 2)) + '" r="3" fill="' + P.petal[3] + '"/>';
    }
    o += '<circle cx="' + cx + '" cy="' + n2(cy) + '" r="' + n2(R + 10) + '" fill="none" stroke="' + P.gold + '" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>';
    o += '<circle cx="' + cx + '" cy="' + n2(cy) + '" r="' + n2(r + 4) + '" fill="' + P.gold + '"/>';
    o += S.clipPhoto(ctx, { id: 'hero', box: L.hero, d: circ(cx, cy, r), placeholder: function (b) { return S.placeholderArt(b, { bg: '#ffe3c2', sun: '#fff1a8', h1: '#f4b183', h2: '#e58f65' }); } });
    o += '<circle cx="' + cx + '" cy="' + n2(cy) + '" r="' + n2(r) + '" fill="none" stroke="' + P.gold2 + '" stroke-width="2"/>';
    return o;
  }

  function diamonds(ctx, P) {
    var L = ctx.layout, o = '';
    ['d0', 'd1', 'd2', 'd3'].forEach(function (id, k) {
      var b = L[id], cx = b.x + b.w / 2, cy = b.y + b.h / 2, h = b.w / 2;
      o += '<path d="' + diamond({ x: cx - h - 9, y: cy - h - 9, w: 2 * h + 18, h: 2 * h + 18 }) + '" fill="' + P.gold + '"/>';
      o += '<path d="' + diamond({ x: cx - h - 4, y: cy - h - 4, w: 2 * h + 8, h: 2 * h + 8 }) + '" fill="' + P.bg + '"/>';
      var ph = [['#ffe0e6', '#fff1a8', '#f6b0bd', '#e98a9d'], ['#fff0d0', '#ffe28a', '#f7c47c', '#eaa35a']][k % 2];
      o += S.clipPhoto(ctx, { id: id, box: b, d: diamond(b), placeholder: function (bb) { return S.placeholderArt(bb, { bg: ph[0], sun: ph[1], h1: ph[2], h2: ph[3] }); } });
      o += '<circle cx="' + n2(cx) + '" cy="' + n2(cy - h - 16) + '" r="4" fill="' + P.gold + '"/><circle cx="' + n2(cx) + '" cy="' + n2(cy + h + 16) + '" r="4" fill="' + P.gold + '"/>';
    });
    return o;
  }

  function monthCard(ctx, mo, P) {
    var L = ctx.layout, c = L.cards[mo], w = L.cw, h = L.ch, o = '';
    o += '<rect x="' + n2(c.x) + '" y="' + n2(c.y) + '" width="' + n2(w) + '" height="' + n2(h) + '" rx="12" fill="' + P.card + '" stroke="' + P.gold + '" stroke-width="3"/>';
    o += '<rect x="' + n2(c.x + 5) + '" y="' + n2(c.y + 5) + '" width="' + n2(w - 10) + '" height="' + n2(h - 10) + '" rx="8" fill="none" stroke="' + P.gold2 + '" stroke-width="1" stroke-dasharray="4 3"/>';
    var hh = Math.min(h * 0.15, 42), nfs = Math.min(hh * 0.62, w * 0.12);
    o += '<path d="M' + n2(c.x + 12) + ' ' + n2(c.y + 10) + 'H' + n2(c.x + w - 12) + 'V' + n2(c.y + hh) + 'Q' + n2(c.x + w / 2) + ' ' + n2(c.y + hh + 12) + ' ' + n2(c.x + 12) + ' ' + n2(c.y + hh) + 'Z" fill="' + P.bg + '"/>';
    o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(c.x + w / 2) + '" y="' + n2(c.y + 10 + (hh - 10) * 0.5 + nfs * 0.36) + '" text-anchor="middle" font-family="' + ROZHA + '" font-size="' + n2(nfs) + '" fill="' + P.gold + '" letter-spacing="1">' + CM.cal.MONTH_NAMES[mo] + '</text>';
    var px = 10, gy = c.y + hh + 12, rh = (c.y + h - 10 - gy) / 7, cw = (w - 2 * px) / 7;
    o += S.dayGrid(ctx, {
      x: c.x + px, y: gy, w: w - 2 * px, rh: rh, mo: mo, family: INTER, fs: Math.min(cw * 0.48, rh * 0.56), weight: 500,
      color: P.ink, dowColor: P.gold2, dowWeight: 700, dowFs: Math.min(cw * 0.42, rh * 0.5), red: RED, redWeight: 700,
      decor: function (d, col, row, cx, cy, inf) {
        return inf.hol ? '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(Math.min(cw, rh) * 0.47) + '" fill="none" stroke="' + RED + '" stroke-width="1.4"/>' : '';
      }
    }).svg;
    return o;
  }

  function render(ctx) {
    var W = ctx.W, H = ctx.H, L = ctx.layout, P = PAL[ctx.opts.palette] || PAL.maroon;
    var o = '<defs><pattern id="' + ctx.id('pt') + '" width="64" height="64" patternUnits="userSpaceOnUse">' +
      '<path d="M32 22l4 10-4 10-4-10z" fill="' + P.gold + '" fill-opacity="0.12"/><circle cx="0" cy="0" r="2" fill="' + P.gold + '" fill-opacity="0.18"/><circle cx="64" cy="64" r="2" fill="' + P.gold + '" fill-opacity="0.18"/></pattern></defs>';
    o += '<rect width="' + W + '" height="' + n2(H) + '" fill="' + P.bg + '"/><rect width="' + W + '" height="' + n2(H) + '" fill="url(#' + ctx.id('pt') + ')"/>';
    o += '<rect x="14" y="14" width="' + (W - 28) + '" height="' + n2(H - 28) + '" fill="none" stroke="' + P.gold + '" stroke-width="2.5"/>';
    o += '<rect x="22" y="22" width="' + (W - 44) + '" height="' + n2(H - 44) + '" fill="none" stroke="' + P.gold2 + '" stroke-width="1"/>';
    o += toran(ctx, P);
    var text = S.titleText(ctx), fs = S.fitText(text, L.tall ? 68 : 54, W - 200, 0.56);
    o += '<text class="rf-title" x="' + W / 2 + '" y="' + n2(L.titleY) + '" text-anchor="middle" font-family="' + ROZHA + '" font-size="' + n2(fs) + '" fill="' + P.gold + '" letter-spacing="2">' + S.esc(text) + '</text>';
    var tw = Math.min(text.length * fs * 0.56, W - 200) / 2;
    o += '<path d="M' + n2(W / 2 - tw - 70) + ' ' + n2(L.titleY - fs * 0.3) + 'H' + n2(W / 2 - tw - 18) + 'M' + n2(W / 2 + tw + 18) + ' ' + n2(L.titleY - fs * 0.3) + 'H' + n2(W / 2 + tw + 70) + '" stroke="' + P.gold + '" stroke-width="2"/>';
    o += '<path d="' + diamond({ x: W / 2 - tw - 16, y: L.titleY - fs * 0.3 - 6, w: 12, h: 12 }) + diamond({ x: W / 2 + tw + 4, y: L.titleY - fs * 0.3 - 6, w: 12, h: 12 }) + '" fill="' + P.gold + '"/>';
    o += rangoli(ctx, P) + diamonds(ctx, P);
    for (var mo = 0; mo < 12; mo++) o += monthCard(ctx, mo, P);
    return o;
  }

  CM.registerTemplate({
    id: 'rangoli-festive',
    name: 'Rangoli Festive',
    blurb: 'Marigold toran, rangoli ring and gold trim.',
    status: 'ready',
    slots: slots,
    fonts: ['rozha', 'inter'],
    options: [{ id: 'palette', label: 'Colours', def: 'maroon', choices: [{ v: 'maroon', label: 'Maroon' }, { v: 'peacock', label: 'Peacock' }] }],
    layout: layout,
    render: render,
    footer: function (ctx) { var P = PAL[ctx.opts.palette] || PAL.maroon; return { y: ctx.H - (ctx.layout.tall ? 30 : 28), fill: P.gold, opacity: 0.9 }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.rf-title{font-variant-numeric:lining-nums tabular-nums;}'
  });
})();
