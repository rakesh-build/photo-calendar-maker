/* Template: Family Collage
   Warm and personal: a six photo mosaic (one big, two stacked, three in a row) with even gutters on warm ivory,
   a handwritten title in terracotta, and an open twelve month grid separated by thin lines instead of boxes.
   Made for family walls and gifting. All drawing is done in code, nothing is copied. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var KALAM = "'CM Kalam', Kalam, 'Segoe Print', 'Comic Sans MS', cursive";
  var BG = '#fbf5ec', TERRA = '#bf5a3c', INK = '#3e2c23', LINE = '#e3d3c1', MUTE = '#a08672', RED = '#d1342b';

  var slots = [
    { id: 'p1', label: 'Big photo', hint: 'The large photo on the left', big: true },
    { id: 'p2', label: 'Top right', hint: 'Upper photo on the right' },
    { id: 'p3', label: 'Middle right', hint: 'Lower photo on the right' },
    { id: 'p4', label: 'Bottom left', hint: 'First photo in the bottom row' },
    { id: 'p5', label: 'Bottom middle', hint: 'Second photo in the bottom row' },
    { id: 'p6', label: 'Bottom right', hint: 'Third photo in the bottom row' }
  ];

  function layout(W, H) {
    var tall = H > 1600, out = { tall: tall }, g = 12, mX = 40;
    out.titleY = tall ? 112 : 88;
    var top = out.titleY + (tall ? 42 : 30), mh = tall ? 690 : 470, iw = W - 2 * mX;
    var topH = Math.round((mh - g) * 0.64), botH = mh - g - topH;
    var bigW = Math.round((iw - g) * 0.62), sideW = iw - g - bigW, sideH = (topH - g) / 2;
    out.p1 = { x: mX, y: top, w: bigW, h: topH };
    out.p2 = { x: mX + bigW + g, y: top, w: sideW, h: sideH };
    out.p3 = { x: mX + bigW + g, y: top + sideH + g, w: sideW, h: sideH };
    var bw = (iw - 2 * g) / 3;
    out.p4 = { x: mX, y: top + topH + g, w: bw, h: botH };
    out.p5 = { x: mX + bw + g, y: top + topH + g, w: bw, h: botH };
    out.p6 = { x: mX + 2 * (bw + g), y: top + topH + g, w: bw, h: botH };
    var gy = top + mh + (tall ? 44 : 30), bottom = H - (tall ? 62 : 50);
    out.gx = mX; out.gy = gy; out.cw = iw / 4; out.ch = (bottom - gy) / 3;
    return out;
  }

  function heart(cx, cy, s, col) {
    return '<path d="M' + n2(cx) + ' ' + n2(cy + s * 0.9) + 'C' + n2(cx - s * 1.5) + ' ' + n2(cy - s * 0.1) + ' ' + n2(cx - s * 0.7) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx) + ' ' + n2(cy - s * 0.35) +
      'C' + n2(cx + s * 0.7) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx + s * 1.5) + ' ' + n2(cy - s * 0.1) + ' ' + n2(cx) + ' ' + n2(cy + s * 0.9) + 'Z" fill="' + col + '"/>';
  }

  var PH = [['#f6e2d3', '#fff3d6', '#e8c3a8', '#d9a283'], ['#e6e9dc', '#fff3d6', '#cbd3b8', '#b1bd98'], ['#f3dcd6', '#fff3d6', '#e2b6aa', '#cf9483']];

  function render(ctx) {
    var W = ctx.W, H = ctx.H, L = ctx.layout, o = '';
    o += '<defs>' + S.shadowDef(ctx.id('sh'), 0, 3, 4, 0.18, '#5a3a22') + '</defs>';
    o += '<rect width="' + W + '" height="' + n2(H) + '" fill="' + BG + '"/>';
    /* title */
    var text = S.titleText(ctx), fs = S.fitText(text, L.tall ? 76 : 60, W - 220, 0.5);
    o += '<text class="fc-title" x="' + W / 2 + '" y="' + n2(L.titleY) + '" text-anchor="middle" font-family="' + KALAM + '" font-weight="700" font-size="' + n2(fs) + '" fill="' + TERRA + '">' + S.esc(text) + '</text>';
    var tw = Math.min(text.length * fs * 0.56, W - 200) / 2;
    o += '<path d="M' + n2(W / 2 - tw * 0.8) + ' ' + n2(L.titleY + 16) + 'Q' + n2(W / 2) + ' ' + n2(L.titleY + 26) + ' ' + n2(W / 2 + tw * 0.8) + ' ' + n2(L.titleY + 12) + '" fill="none" stroke="' + TERRA + '" stroke-width="3" stroke-linecap="round" stroke-opacity="0.6"/>';
    o += heart(W / 2 + tw + 30, L.titleY - fs * 0.42, 11, TERRA) + heart(W / 2 - tw - 30, L.titleY - fs * 0.3, 8, '#e7a48c');
    /* mosaic */
    o += '<g filter="url(#' + ctx.id('sh') + ')">';
    ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].forEach(function (id) { var b = L[id]; o += '<path d="' + S.roundRect(b.x, b.y, b.w, b.h, 10) + '" fill="#fff"/>'; });
    o += '</g>';
    ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].forEach(function (id, i) {
      var b = L[id], ph = PH[i % 3];
      o += S.clipPhoto(ctx, { id: id, box: b, d: S.roundRect(b.x, b.y, b.w, b.h, 10), placeholder: function (bb) { return S.placeholderArt(bb, { bg: ph[0], sun: ph[1], h1: ph[2], h2: ph[3] }); } });
    });
    /* month grid: 4 x 3, no boxes, thin dividers */
    var cw = L.cw, ch = L.ch, i;
    for (i = 1; i < 4; i++) o += '<path d="M' + n2(L.gx + cw * i) + ' ' + n2(L.gy + 8) + 'V' + n2(L.gy + ch * 3 - 8) + '" stroke="' + LINE + '" stroke-width="1.5"/>';
    for (i = 1; i < 3; i++) o += '<path d="M' + n2(L.gx + 8) + ' ' + n2(L.gy + ch * i) + 'H' + n2(L.gx + cw * 4 - 8) + '" stroke="' + LINE + '" stroke-width="1.5"/>';
    for (var mo = 0; mo < 12; mo++) {
      var x = L.gx + (mo % 4) * cw, y = L.gy + Math.floor(mo / 4) * ch, px = 16, nfs = Math.min(ch * 0.13, 30);
      o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(x + px) + '" y="' + n2(y + 14 + nfs * 0.9) + '" font-family="' + KALAM + '" font-weight="700" font-size="' + n2(nfs) + '" fill="' + TERRA + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
      var gy = y + 14 + nfs * 1.3, rh = (y + ch - 12 - gy) / 7, gw = cw - 2 * px, ccw = gw / 7;
      o += S.dayGrid(ctx, {
        x: x + px, y: gy, w: gw, rh: rh, mo: mo, family: KALAM, fs: Math.min(ccw * 0.55, rh * 0.62), weight: 400,
        color: INK, dowColor: MUTE, dowWeight: 700, dowFs: Math.min(ccw * 0.48, rh * 0.55), red: RED, redWeight: 700,
        decor: function (d, c, r, cx, cy, inf) {
          return inf.hol ? heart(cx, cy - 1, Math.min(ccw, rh) * 0.42, '#f6d3cc') : '';
        }
      }).svg;
    }
    o += heart(W - 52, H - (L.tall ? 34 : 28), 7, TERRA);
    return o;
  }

  CM.registerTemplate({
    id: 'family-collage',
    name: 'Family Collage',
    blurb: 'Six photo mosaic with a handwritten title.',
    status: 'ready',
    slots: slots,
    fonts: ['kalam'],
    layout: layout,
    render: render,
    styles: '.cm-d,.cm-dow,.cm-mn,.fc-title{font-variant-numeric:lining-nums;}'
  });
})();
