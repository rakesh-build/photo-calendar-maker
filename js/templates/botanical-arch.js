/* Template: Botanical Arch
   Calm and elegant: three arch shaped photo windows (a tall one in the middle) framed in terracotta,
   line art ferns and leaf sprigs on a soft sage background, a spaced out classic title,
   and twelve months in a light serif with a small leaf under each name. All drawing is done in code. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var MARC = "'CM Marc', Marcellus, Georgia, 'Times New Roman', serif";
  var SERIF = "'CM Serif', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
  var BG = '#e5e9dd', GREEN = '#2f4232', LEAF = '#7f9a7a', TERRA = '#c06a48', MUTE = '#7d8a74', RED = '#c0392b';

  var slots = [
    { id: 'a1', label: 'Centre arch', hint: 'The tall arch in the middle', big: true },
    { id: 'a2', label: 'Left arch', hint: 'The smaller arch on the left' },
    { id: 'a3', label: 'Right arch', hint: 'The smaller arch on the right' }
  ];

  function layout(W, H) {
    var tall = H > 1600, out = { tall: tall };
    out.titleY = tall ? 118 : 92;
    var top = out.titleY + (tall ? 58 : 50), ch = tall ? 560 : 380, cw = tall ? 300 : 250, sw = tall ? 200 : 170, sh = ch * 0.78, g = tall ? 30 : 26;
    out.a1 = { x: (W - cw) / 2, y: top, w: cw, h: ch };
    out.a2 = { x: (W - cw) / 2 - g - sw, y: top + ch - sh, w: sw, h: sh };
    out.a3 = { x: (W + cw) / 2 + g, y: top + ch - sh, w: sw, h: sh };
    out.base = top + ch;
    var gy = out.base + (tall ? 56 : 38), bottom = H - (tall ? 60 : 46), mX = 60;
    out.gx = mX; out.gy = gy; out.cw = (W - 2 * mX) / 3; out.ch = (bottom - gy) / 4;
    return out;
  }

  function arch(b) {
    var r = b.w / 2;
    return 'M' + n2(b.x) + ' ' + n2(b.y + b.h) + 'V' + n2(b.y + r) + 'A' + n2(r) + ' ' + n2(r) + ' 0 0 1 ' + n2(b.x + b.w) + ' ' + n2(b.y + r) + 'V' + n2(b.y + b.h) + 'Z';
  }
  function grow(b, k) { return { x: b.x - k, y: b.y - k, w: b.w + 2 * k, h: b.h + k }; }

  /* line art fern: a curved stem with paired leaflets getting smaller to the tip */
  function fern(x, y, len, ang, bend, col) {
    var o = '', n = 11, pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, a = ang + bend * t;
      var px = i ? pts[i - 1][0] + Math.cos(a) * len / n : x, py = i ? pts[i - 1][1] + Math.sin(a) * len / n : y;
      pts.push([px, py, a]);
    }
    o += '<path d="M' + pts.map(function (p) { return n2(p[0]) + ' ' + n2(p[1]); }).join('L') + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round"/>';
    for (i = 1; i < n; i++) {
      var p = pts[i], l = len * 0.2 * (1 - i / (n + 2));
      [-1, 1].forEach(function (s) {
        var la = p[2] + s * 1.05, ex = p[0] + Math.cos(la) * l, ey = p[1] + Math.sin(la) * l, nx = -Math.sin(la) * l * 0.22, ny = Math.cos(la) * l * 0.22;
        var mx = (p[0] + ex) / 2, my = (p[1] + ey) / 2;
        o += '<path d="M' + n2(p[0]) + ' ' + n2(p[1]) + 'Q' + n2(mx + nx) + ' ' + n2(my + ny) + ' ' + n2(ex) + ' ' + n2(ey) + 'Q' + n2(mx - nx) + ' ' + n2(my - ny) + ' ' + n2(p[0]) + ' ' + n2(p[1]) + 'Z" fill="none" stroke="' + col + '" stroke-width="1.6"/>';
      });
    }
    return o;
  }
  function sprig(x, y, len, ang, col, fill) {
    var o = '', ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    o += '<path d="M' + n2(x) + ' ' + n2(y) + 'L' + n2(ex) + ' ' + n2(ey) + '" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round"/>';
    for (var i = 1; i <= 4; i++) {
      var t = i / 5, px = x + (ex - x) * t, py = y + (ey - y) * t, s = i % 2 ? 1 : -1, la = ang + s * 0.8, l = len * 0.28;
      var lx = px + Math.cos(la) * l, ly = py + Math.sin(la) * l, nx = -Math.sin(la) * l * 0.35, ny = Math.cos(la) * l * 0.35, mx = (px + lx) / 2, my = (py + ly) / 2;
      o += '<path d="M' + n2(px) + ' ' + n2(py) + 'Q' + n2(mx + nx) + ' ' + n2(my + ny) + ' ' + n2(lx) + ' ' + n2(ly) + 'Q' + n2(mx - nx) + ' ' + n2(my - ny) + ' ' + n2(px) + ' ' + n2(py) + 'Z" fill="' + (fill || 'none') + '" stroke="' + col + '" stroke-width="1.5"/>';
    }
    return o;
  }
  function tinyLeaf(cx, cy, col) {
    return '<path d="M' + n2(cx - 26) + ' ' + n2(cy) + 'H' + n2(cx - 9) + 'M' + n2(cx + 9) + ' ' + n2(cy) + 'H' + n2(cx + 26) + '" stroke="' + col + '" stroke-width="1.2"/>' +
      '<path d="M' + n2(cx - 7) + ' ' + n2(cy) + 'Q' + n2(cx) + ' ' + n2(cy - 7) + ' ' + n2(cx + 7) + ' ' + n2(cy) + 'Q' + n2(cx) + ' ' + n2(cy + 7) + ' ' + n2(cx - 7) + ' ' + n2(cy) + 'Z" fill="' + col + '"/>';
  }

  var PH = [['#f1dfd2', '#fff4dc', '#dcbca5', '#c99c80'], ['#dfe6d6', '#fff4dc', '#bfcdb3', '#a2b593'], ['#efe2d8', '#fff4dc', '#d9c2b0', '#c6a690']];

  function render(ctx) {
    var W = ctx.W, H = ctx.H, L = ctx.layout, o = '';
    o += '<rect width="' + W + '" height="' + n2(H) + '" fill="' + BG + '"/>';
    o += '<rect x="22" y="22" width="' + (W - 44) + '" height="' + n2(H - 44) + '" fill="none" stroke="' + LEAF + '" stroke-width="1.2"/>';
    /* title */
    var text = S.titleText(ctx).toUpperCase(), fs = S.fitText(text, L.tall ? 58 : 46, W - 240, 0.78);
    o += '<text class="ba-title" x="' + W / 2 + '" y="' + n2(L.titleY) + '" text-anchor="middle" font-family="' + MARC + '" font-size="' + n2(fs) + '" letter-spacing="' + n2(fs * 0.18) + '" fill="' + GREEN + '">' + S.esc(text) + '</text>';
    o += tinyLeaf(W / 2, L.titleY + (L.tall ? 28 : 22), TERRA);
    /* ferns behind the arches */
    o += fern(L.a2.x - 16, L.base, L.tall ? 320 : 240, -Math.PI / 2 - 0.04, -0.28, LEAF) + fern(L.a3.x + L.a3.w + 16, L.base, L.tall ? 320 : 240, -Math.PI / 2 + 0.04, 0.28, LEAF);
    o += sprig(L.a1.x - 6, L.base, L.tall ? 150 : 110, -Math.PI / 2 - 0.25, LEAF) + sprig(L.a1.x + L.a1.w + 6, L.base, L.tall ? 150 : 110, -Math.PI / 2 + 0.25, LEAF);
    /* arches */
    ['a2', 'a3', 'a1'].forEach(function (id, i) {
      var b = L[id], ph = PH[i];
      o += '<path d="' + arch(grow(b, 12)) + '" fill="#f4f1e8"/>';
      o += '<path d="' + arch(grow(b, 12)) + '" fill="none" stroke="' + TERRA + '" stroke-width="2.5"/>';
      o += S.clipPhoto(ctx, { id: id, box: b, d: arch(b), placeholder: function (bb) { return S.placeholderArt(bb, { bg: ph[0], sun: ph[1], h1: ph[2], h2: ph[3] }); } });
      o += '<path d="' + arch(b) + '" fill="none" stroke="' + TERRA + '" stroke-width="1" stroke-opacity="0.6"/>';
    });
    o += '<path d="M' + n2(L.a2.x - 50) + ' ' + n2(L.base + 0.5) + 'H' + n2(L.a3.x + L.a3.w + 50) + '" stroke="' + TERRA + '" stroke-width="2.5" stroke-linecap="round"/>';
    o += sprig(L.a2.x - 44, L.base + 2, 44, Math.PI * 0.88, TERRA, TERRA) + sprig(L.a3.x + L.a3.w + 44, L.base + 2, 44, Math.PI * 0.12, TERRA, TERRA);
    /* months 3 x 4 */
    for (var mo = 0; mo < 12; mo++) {
      var x = L.gx + (mo % 3) * L.cw, y = L.gy + Math.floor(mo / 3) * L.ch, nfs = Math.min(L.ch * 0.12, 26), px = 22;
      o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(x + L.cw / 2) + '" y="' + n2(y + nfs) + '" text-anchor="middle" font-family="' + MARC + '" font-size="' + n2(nfs) + '" letter-spacing="' + n2(nfs * 0.12) + '" fill="' + TERRA + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
      o += tinyLeaf(x + L.cw / 2, y + nfs + 12, LEAF);
      var gy = y + nfs + 20, rh = (y + L.ch - 14 - gy) / 7, gw = L.cw - 2 * px, ccw = gw / 7;
      o += S.dayGrid(ctx, {
        x: x + px, y: gy, w: gw, rh: rh, mo: mo, family: SERIF, fs: Math.min(ccw * 0.56, rh * 0.68), weight: 600,
        color: GREEN, dowColor: MUTE, dowWeight: 700, dowFs: Math.min(ccw * 0.46, rh * 0.56), red: RED, redWeight: 700,
        decor: function (d, c, r, cx, cy, inf) {
          return inf.hol ? '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(Math.min(ccw, rh) * 0.46) + '" fill="#f6e3dc"/>' : '';
        }
      }).svg;
    }
    return o;
  }

  CM.registerTemplate({
    id: 'botanical-arch',
    name: 'Botanical Arch',
    blurb: 'Three arch windows with line art ferns.',
    status: 'ready',
    slots: slots,
    fonts: ['marc', 'serif'],
    layout: layout,
    render: render,
    footer: function (ctx) { return { y: ctx.H - 30, fill: MUTE }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.ba-title{font-variant-numeric:lining-nums;}'
  });
})();
