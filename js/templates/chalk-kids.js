/* Template: Chalkboard Kids
   A school chalkboard in a wooden frame: chalky title in four colours, a round photo with chalk sun rays,
   two framed photos, little chalk doodles (rocket, stars, ABC, 123) and twelve chalk boxes for the months.
   A ledge at the bottom holds chalk sticks and a duster. Two boards: Green and Black. All drawing is done in code. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var GAEGU = "'CM Gaegu', Gaegu, 'Comic Sans MS', cursive";
  var PAT = "'CM Pat', 'Patrick Hand', 'Comic Sans MS', cursive";
  var CHALK = '#f4f1e8', YEL = '#ffe27a', PINK = '#ffb3c7', BLUE = '#9fd6ff', GRN = '#b8f0a0', RED = '#ff6b6b';
  var BOARD = { green: ['#2f5a43', '#264c38'], black: ['#2b2f33', '#212528'] };

  var slots = [
    { id: 'hero', label: 'Round photo', hint: 'The big round photo with chalk sun rays', big: true },
    { id: 'pa', label: 'Frame top', hint: 'Upper framed photo' },
    { id: 'pb', label: 'Frame bottom', hint: 'Lower framed photo' }
  ];

  function layout(W, H) {
    var tall = H > 1600, out = { tall: tall }, fr = 30;
    out.fr = fr; out.ledge = tall ? 46 : 38;
    out.titleY = fr + (tall ? 112 : 86);
    var r = tall ? 172 : 120, top = out.titleY + (tall ? 50 : 34);
    out.r = r; out.cx = fr + 48 + r + (tall ? 40 : 30); out.cy = top + r + (tall ? 34 : 24);
    out.hero = { x: out.cx - r, y: out.cy - r, w: 2 * r, h: 2 * r };
    var fx = out.cx + r + (tall ? 120 : 110), fw = W - fr - 50 - fx, areaH = 2 * r + (tall ? 68 : 48), fh = (areaH - 26) / 2;
    out.pa = { x: fx, y: top, w: fw, h: fh };
    out.pb = { x: fx, y: top + fh + 26, w: fw, h: fh };
    var gy = top + areaH + (tall ? 46 : 30), bottom = H - fr - out.ledge - (tall ? 22 : 16), mX = fr + 30, gX = 18, gY = tall ? 16 : 12;
    out.cw = (W - 2 * mX - 2 * gX) / 3; out.ch = (bottom - gy - 3 * gY) / 4;
    out.cards = [];
    for (var i = 0; i < 12; i++) out.cards.push({ x: mX + (i % 3) * (out.cw + gX), y: gy + Math.floor(i / 3) * (out.ch + gY) });
    return out;
  }

  function defs(ctx, B) {
    return '<defs>' +
      '<filter id="' + ctx.id('ch') + '" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -1.6 1.25" result="g"/>' +
      '<feComposite in="d" in2="g" operator="in"/></filter>' +
      '<filter id="' + ctx.id('dust') + '" x="0" y="0" width="100%" height="100%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="11"/>' +
      '<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.22 -0.06"/></filter>' +
      '<pattern id="' + ctx.id('wood') + '" width="220" height="30" patternUnits="userSpaceOnUse"><rect width="220" height="30" fill="#9a6535"/>' +
      '<path d="M0 8Q60 4 110 9T220 7M0 19Q70 23 120 18T220 21M0 27Q50 25 100 28T220 26" fill="none" stroke="#7d4f27" stroke-width="2" stroke-opacity="0.6"/></pattern>' +
      '</defs>';
  }

  function star(cx, cy, r, col) {
    var d = '';
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + n2(cx + Math.cos(a) * rr) + ' ' + n2(cy + Math.sin(a) * rr); }
    return '<path d="' + d + 'Z" fill="none" stroke="' + col + '" stroke-width="3" stroke-linejoin="round"/>';
  }
  function rocket(x, y, s) {
    var o = '<g transform="translate(' + n2(x) + ' ' + n2(y) + ') rotate(35) scale(' + n2(s) + ')" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">';
    o += '<path d="M0 -40C14 -26 14 6 10 22H-10C-14 6 -14 -26 0 -40Z" stroke="' + CHALK + '"/>';
    o += '<circle cx="0" cy="-12" r="6" stroke="' + BLUE + '"/>';
    o += '<path d="M-10 8L-22 26L-10 22M10 8L22 26L10 22" stroke="' + PINK + '"/>';
    o += '<path d="M-5 26L0 42L5 26M-11 28L-8 38M11 28L8 38" stroke="' + YEL + '"/></g>';
    return o;
  }

  function render(ctx) {
    var W = ctx.W, H = ctx.H, L = ctx.layout, B = BOARD[ctx.opts.board] || BOARD.green, fr = L.fr, o = defs(ctx, B), i;
    /* frame and board */
    o += '<rect width="' + W + '" height="' + n2(H) + '" fill="url(#' + ctx.id('wood') + ')"/>';
    o += '<rect x="' + (fr - 6) + '" y="' + (fr - 6) + '" width="' + (W - 2 * fr + 12) + '" height="' + n2(H - 2 * fr + 12) + '" fill="#6e4421"/>';
    o += '<rect x="' + fr + '" y="' + fr + '" width="' + (W - 2 * fr) + '" height="' + n2(H - 2 * fr) + '" fill="' + B[0] + '"/>';
    o += '<rect x="' + fr + '" y="' + fr + '" width="' + (W - 2 * fr) + '" height="' + n2(H - 2 * fr) + '" fill="#fff" filter="url(#' + ctx.id('dust') + ')"/>';
    o += '<rect x="' + fr + '" y="' + fr + '" width="' + (W - 2 * fr) + '" height="' + n2(H - 2 * fr) + '" fill="none" stroke="' + B[1] + '" stroke-width="10"/>';
    /* title in chalk colours */
    var text = S.titleText(ctx), fs = S.fitText(text, L.tall ? 92 : 72, W - 260, 0.5), cols = [CHALK, YEL, PINK, BLUE], tsp = '', k = 0;
    for (i = 0; i < text.length; i++) { var ch = text.charAt(i); tsp += ch === ' ' ? ' ' : '<tspan fill="' + cols[k++ % 4] + '">' + S.esc(ch) + '</tspan>'; }
    o += '<g filter="url(#' + ctx.id('ch') + ')">';
    o += '<text class="ck-title" x="' + W / 2 + '" y="' + n2(L.titleY) + '" text-anchor="middle" font-family="' + GAEGU + '" font-weight="700" font-size="' + n2(fs) + '">' + tsp + '</text>';
    var tw = Math.min(text.length * fs * 0.5, W - 260) / 2;
    o += '<path d="M' + n2(W / 2 - tw) + ' ' + n2(L.titleY + 16) + 'Q' + n2(W / 2) + ' ' + n2(L.titleY + 6) + ' ' + n2(W / 2 + tw) + ' ' + n2(L.titleY + 18) + '" fill="none" stroke="' + CHALK + '" stroke-width="3.5" stroke-linecap="round"/>';
    o += star(fr + 70, L.titleY - fs * 0.45, 20, YEL) + star(fr + 116, L.titleY - 4, 11, PINK) + star(W - fr - 74, L.titleY - fs * 0.5, 16, BLUE) + rocket(W - fr - 120, L.titleY - fs * 0.2, L.tall ? 0.95 : 0.75);
    /* chalk sun rays around the hero */
    var cx = L.cx, cy = L.cy, r = L.r;
    for (i = 0; i < 16; i++) {
      var a = i * Math.PI / 8, r0 = r + 18, r1 = r + (i % 2 ? 40 : 58);
      o += '<path d="M' + n2(cx + Math.cos(a) * r0) + ' ' + n2(cy + Math.sin(a) * r0) + 'L' + n2(cx + Math.cos(a) * r1) + ' ' + n2(cy + Math.sin(a) * r1) + '" stroke="' + YEL + '" stroke-width="5" stroke-linecap="round"/>';
    }
    o += '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r + 9) + '" fill="none" stroke="' + CHALK + '" stroke-width="4"/>';
    /* frames for pa/pb */
    ['pa', 'pb'].forEach(function (id, j) {
      var b = L[id];
      o += '<path d="' + S.roundRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 18) + '" fill="none" stroke="' + (j ? PINK : BLUE) + '" stroke-width="4"/>';
    });
    /* ABC and 123 doodles */
    var dy = L.cy + r + (L.tall ? 50 : 36);
    o += '<text x="' + n2(fr + 30) + '" y="' + n2(L.cy - r + 10) + '" font-family="' + GAEGU + '" font-weight="700" font-size="' + (L.tall ? 34 : 26) + '" fill="' + GRN + '" transform="rotate(-12 ' + n2(fr + 50) + ' ' + n2(L.cy - r) + ')">ABC</text>';
    o += '<text x="' + n2(L.pa.x - (L.tall ? 92 : 84)) + '" y="' + n2(L.pb.y + L.pb.h - 6) + '" font-family="' + GAEGU + '" font-weight="700" font-size="' + (L.tall ? 34 : 26) + '" fill="' + PINK + '" transform="rotate(10 ' + n2(L.pa.x - 70) + ' ' + n2(L.pb.y + L.pb.h) + ')">123</text>';
    o += star(L.pa.x - 50, L.pa.y + 30, 12, CHALK) + star(fr + 46, dy - 12, 10, BLUE);
    /* month boxes (chalk lines) */
    for (var mo = 0; mo < 12; mo++) {
      var c = L.cards[mo], w = L.cw, h = L.ch, rr = S.rng(500 + mo);
      o += '<path d="' + S.wobblyRect(c.x, c.y, w, h, 16, rr, 1.6) + '" fill="none" stroke="' + CHALK + '" stroke-width="2.5" stroke-opacity="0.85" stroke-dasharray="' + (mo % 2 ? '1 0' : '18 5') + '"/>';
    }
    o += '</g>';
    /* photos stay sharp, outside the chalk filter */
    o += S.clipPhoto(ctx, { id: 'hero', box: L.hero, d: 'M' + n2(cx - r) + ' ' + n2(cy) + 'a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(2 * r) + ' 0a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(-2 * r) + ' 0Z', placeholder: function (b) { return S.placeholderArt(b, { bg: '#cfe9f5', sun: '#fff1a8', h1: '#a8d8a0', h2: '#86c27c' }); } });
    ['pa', 'pb'].forEach(function (id, j) {
      var b = L[id];
      o += S.clipPhoto(ctx, { id: id, box: b, d: S.roundRect(b.x, b.y, b.w, b.h, 10), placeholder: function (bb) { return S.placeholderArt(bb, j ? { bg: '#f7dbe3', sun: '#fff1a8', h1: '#eab3c3', h2: '#d995aa' } : { bg: '#dcecf7', sun: '#fff1a8', h1: '#b4d3ea', h2: '#94bedf' }); } });
    });
    /* month text: crisp so the numbers stay easy to read */
    for (mo = 0; mo < 12; mo++) {
      c = L.cards[mo]; w = L.cw; h = L.ch;
      var nfs = Math.min(h * 0.15, 32), px = w * 0.06, gy = c.y + 10 + nfs * 1.15, rh = (c.y + h - 8 - gy) / 7, ccw = (w - 2 * px) / 7;
      o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(c.x + w / 2) + '" y="' + n2(c.y + 6 + nfs * 0.95) + '" text-anchor="middle" font-family="' + GAEGU + '" font-weight="700" font-size="' + n2(nfs) + '" fill="' + YEL + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
      o += S.dayGrid(ctx, {
        x: c.x + px, y: gy, w: w - 2 * px, rh: rh, mo: mo, family: PAT, fs: Math.min(ccw * 0.6, rh * 0.72), weight: 400,
        color: CHALK, dowColor: BLUE, dowWeight: 400, dowFs: Math.min(ccw * 0.55, rh * 0.66), red: RED,
        decor: function (d, cc, rw, x0, y0, inf) {
          return inf.hol ? '<circle cx="' + n2(x0) + '" cy="' + n2(y0) + '" r="' + n2(Math.min(ccw, rh) * 0.48) + '" fill="none" stroke="' + RED + '" stroke-width="2"/>' : '';
        }
      }).svg;
    }
    /* ledge with chalk and duster */
    var ly = H - fr - L.ledge;
    o += '<rect x="' + (fr - 6) + '" y="' + n2(ly) + '" width="' + (W - 2 * fr + 12) + '" height="' + n2(L.ledge) + '" fill="url(#' + ctx.id('wood') + ')"/>';
    o += '<rect x="' + (fr - 6) + '" y="' + n2(ly) + '" width="' + (W - 2 * fr + 12) + '" height="5" fill="#5e3a1c" fill-opacity="0.6"/>';
    [[120, CHALK], [178, YEL], [226, PINK]].forEach(function (s) { o += '<rect x="' + s[0] + '" y="' + n2(ly + L.ledge * 0.3) + '" width="44" height="' + n2(L.ledge * 0.32) + '" rx="5" fill="' + s[1] + '"/>'; });
    o += '<rect x="' + (W - 230) + '" y="' + n2(ly + L.ledge * 0.12) + '" width="130" height="' + n2(L.ledge * 0.6) + '" rx="6" fill="#4b3a6b"/><rect x="' + (W - 230) + '" y="' + n2(ly + L.ledge * 0.52) + '" width="130" height="' + n2(L.ledge * 0.2) + '" rx="3" fill="#d9d4c7"/>';
    return o;
  }

  CM.registerTemplate({
    id: 'chalk-kids',
    name: 'Chalkboard Kids',
    blurb: 'School chalkboard with doodles, for kids rooms.',
    status: 'ready',
    slots: slots,
    fonts: ['gaegu', 'pat'],
    options: [{ id: 'board', label: 'Board', def: 'green', choices: [{ v: 'green', label: 'Green' }, { v: 'black', label: 'Black' }] }],
    layout: layout,
    render: render,
    footer: function (ctx) { return { y: ctx.H - 10, fill: '#fff3dc', opacity: 0.9 }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.ck-title{font-variant-numeric:lining-nums;}'
  });
})();
