/* Template: Pastel Doodle
   Hand drawn and playful: a bouncy multi-colour title, one big wobbly photo with two round sticker photos,
   twelve rounded month cards in candy colours, and little doodles (stars, hearts, clouds, rainbow) in the gaps.
   Made for kids and couples. All drawing is done in code, nothing is copied. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var FRED = "'CM Fred', Fredoka, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";
  var PAT = "'CM Pat', 'Patrick Hand', 'Comic Sans MS', cursive";
  var LINE = '#5b4a6b';
  var CARD = ['#ffd3e0', '#cfe8ff', '#fff0a8', '#cdf1dc', '#e0d3f7', '#ffdcbd'];
  var CARD_DK = ['#c25f9b', '#5b9be0', '#d4a91a', '#52b583', '#9577d1', '#e8935a'];
  var TITLE_COL = ['#ef6f9c', '#5b9be0', '#e6b422', '#52b583', '#9577d1', '#ec8f55'];

  var slots = [
    { id: 'main', label: 'Big photo', hint: 'The main photo, any shape', big: true },
    { id: 'left', label: 'Round photo left', hint: 'A small round sticker photo' },
    { id: 'right', label: 'Round photo right', hint: 'A small round sticker photo' }
  ];

  function layout(W, H) {
    var tall = H > 1600, titleH = Math.round(H * (tall ? 0.105 : 0.1));
    var mainH = tall ? 470 : 330, mainY = titleH + 24, mainW = 560;
    var out = { titleH: titleH, tall: tall };
    out.main = { x: (W - mainW) / 2, y: mainY, w: mainW, h: mainH };
    var r = tall ? 82 : 70;
    out.rad = r;
    out.left = { x: 28, y: mainY + mainH * 0.5 - r + (tall ? 70 : 40), w: r * 2, h: r * 2 };
    out.right = { x: W - 28 - r * 2, y: mainY + mainH * 0.5 - r - (tall ? 30 : 10), w: r * 2, h: r * 2 };
    var cardsY = mainY + mainH + (tall ? 70 : 48), bottom = H - 40, gapX = 22, gapY = 18, mX = 40;
    out.cw = (W - 2 * mX - 2 * gapX) / 3;
    out.ch = (bottom - cardsY - 3 * gapY) / 4;
    out.cards = [];
    for (var i = 0; i < 12; i++) out.cards.push({ x: mX + (i % 3) * (out.cw + gapX), y: cardsY + Math.floor(i / 3) * (out.ch + gapY) });
    return out;
  }

  /* ---- doodles (small drawings, outlined and filled with pastel) ---- */
  function star(cx, cy, r, fill) {
    var d = '';
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
      d += (i ? 'L' : 'M') + n2(cx + Math.cos(a) * rr) + ' ' + n2(cy + Math.sin(a) * rr);
    }
    return '<path d="' + d + 'Z" fill="' + fill + '" stroke="' + LINE + '" stroke-width="3" stroke-linejoin="round"/>';
  }
  function heart(cx, cy, s, fill) {
    var d = 'M' + n2(cx) + ' ' + n2(cy + s * 0.9) + 'C' + n2(cx - s * 1.5) + ' ' + n2(cy - s * 0.1) + ' ' + n2(cx - s * 0.7) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx) + ' ' + n2(cy - s * 0.35) +
      'C' + n2(cx + s * 0.7) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx + s * 1.5) + ' ' + n2(cy - s * 0.1) + ' ' + n2(cx) + ' ' + n2(cy + s * 0.9) + 'Z';
    return '<path d="' + d + '" fill="' + fill + '" stroke="' + LINE + '" stroke-width="3" stroke-linejoin="round"/>';
  }
  function cloud(cx, cy, s, fill) {
    var d = 'M' + n2(cx - s * 1.2) + ' ' + n2(cy + s * 0.5) + 'C' + n2(cx - s * 1.8) + ' ' + n2(cy + s * 0.4) + ' ' + n2(cx - s * 1.7) + ' ' + n2(cy - s * 0.4) + ' ' + n2(cx - s * 0.95) + ' ' + n2(cy - s * 0.3) +
      'C' + n2(cx - s * 0.9) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx + s * 0.2) + ' ' + n2(cy - s * 1.2) + ' ' + n2(cx + s * 0.35) + ' ' + n2(cy - s * 0.4) +
      'C' + n2(cx + s * 0.9) + ' ' + n2(cy - s * 0.8) + ' ' + n2(cx + s * 1.6) + ' ' + n2(cy - s * 0.1) + ' ' + n2(cx + s * 1.2) + ' ' + n2(cy + s * 0.5) + 'Z';
    return '<path d="' + d + '" fill="' + fill + '" stroke="' + LINE + '" stroke-width="3" stroke-linejoin="round"/>';
  }
  function swirl(cx, cy, s) {
    return '<path d="M' + n2(cx - s) + ' ' + n2(cy) + 'C' + n2(cx - s) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx + s * 0.5) + ' ' + n2(cy - s * 1.1) + ' ' + n2(cx + s * 0.5) + ' ' + n2(cy) +
      'C' + n2(cx + s * 0.5) + ' ' + n2(cy + s * 0.6) + ' ' + n2(cx - s * 0.2) + ' ' + n2(cy + s * 0.6) + ' ' + n2(cx - s * 0.2) + ' ' + n2(cy + s * 0.1) + '" fill="none" stroke="' + LINE + '" stroke-width="3" stroke-linecap="round"/>';
  }
  function dots(cx, cy, s, col) {
    return '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(s) + '" fill="' + col + '" stroke="' + LINE + '" stroke-width="2.5"/>';
  }
  function rainbow(cx, cy, r) {
    var cols = ['#ff9db8', '#ffd27a', '#9fe0b5', '#9cc9f5'], o = '';
    cols.forEach(function (c, i) {
      var rr = r - i * r * 0.17;
      o += '<path d="M' + n2(cx - rr) + ' ' + n2(cy) + 'A' + n2(rr) + ' ' + n2(rr) + ' 0 0 1 ' + n2(cx + rr) + ' ' + n2(cy) + '" fill="none" stroke="' + c + '" stroke-width="' + n2(r * 0.15) + '" stroke-linecap="round"/>';
    });
    return o;
  }

  function wobFilter(ctx) {
    return '<filter id="' + ctx.id('wob') + '" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="6" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>';
  }

  function placeholderFor(i) {
    var sets = [['#ffe3ec', '#fff3b0', '#ffc2d4', '#f6a5be'], ['#dbeeff', '#fff3b0', '#b7d8f7', '#98c3ee'], ['#e4f7e8', '#fff3b0', '#bde8c9', '#9bd8ae']];
    var h = sets[i % 3];
    return function (b) { return S.placeholderArt(b, { bg: h[0], sun: h[1], h1: h[2], h2: h[3] }); };
  }

  function titleSvg(ctx) {
    var W = ctx.W, th = ctx.layout.titleH, text = S.titleText(ctx);
    var fs = S.fitText(text, th * 0.62, W - 260, 0.58), o = '';
    var est = text.length * fs * 0.58, x = W / 2 - est / 2, y = th * 0.7;
    var tsp = '', k = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i), dy = i === 0 ? 0 : (i % 2 ? -9 : 9);
      if (ch === ' ') { tsp += '<tspan dy="' + dy + '"> </tspan>'; continue; }
      tsp += '<tspan dy="' + dy + '" fill="' + TITLE_COL[k++ % 6] + '">' + S.esc(ch) + '</tspan>';
    }
    o += '<g filter="url(#' + ctx.id('wob') + ')">';
    o += '<text class="pd-title" x="' + W / 2 + '" y="' + n2(y) + '" text-anchor="middle" font-family="' + FRED + '" font-weight="700" font-size="' + n2(fs) + '" stroke="' + LINE + '" stroke-width="' + n2(fs * 0.07) + '" paint-order="stroke" stroke-linejoin="round">' + tsp + '</text>';
    o += '<path d="M' + n2(x + 20) + ' ' + n2(y + th * 0.12) + 'Q' + n2(W / 2) + ' ' + n2(y + th * 0.2) + ' ' + n2(x + est - 20) + ' ' + n2(y + th * 0.1) + '" fill="none" stroke="' + LINE + '" stroke-width="4" stroke-linecap="round"/>';
    o += '</g>';
    o += star(x - 36, y - fs * 0.5, 17, '#ffe27a') + heart(x + est + 40, y - fs * 0.45, 13, '#ff9db8') + dots(x - 18, y + 4, 6, '#9cc9f5') + dots(x + est + 14, y + 12, 5, '#9fe0b5');
    return o;
  }

  function mainPhoto(ctx) {
    var b = ctx.layout.main, r = S.rng(77), o = '';
    var outer = S.wobblyRect(b.x - 14, b.y - 14, b.w + 28, b.h + 28, 54, r, 3.5);
    var inner = S.wobblyRect(b.x, b.y, b.w, b.h, 40, S.rng(78), 2.2);
    o += '<g filter="url(#' + ctx.id('wob') + ')">';
    o += '<path d="' + outer + '" fill="#fff" transform="translate(7 9)" fill-opacity="1" stroke="none"/>';
    o += '<path d="' + outer + '" fill="#fff6c9" stroke="' + LINE + '" stroke-width="4" stroke-dasharray="1 0"/>';
    o += '</g>';
    o += S.clipPhoto(ctx, { id: 'main', box: b, d: inner, placeholder: placeholderFor(0) });
    o += '<path d="' + inner + '" fill="none" stroke="' + LINE + '" stroke-width="3.5"/>';
    return o;
  }

  function sticker(ctx, id, idx) {
    var b = ctx.layout[id], cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = b.w / 2, o = '';
    var cols = idx ? ['#cfe8ff', '#5b9be0'] : ['#ffd3e0', '#e0709a'];
    o += '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r + 14) + '" fill="' + cols[0] + '" stroke="' + LINE + '" stroke-width="4"/>';
    o += S.clipPhoto(ctx, { id: id, box: b, d: 'M' + n2(cx - r) + ' ' + n2(cy) + 'a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(2 * r) + ' 0a' + n2(r) + ' ' + n2(r) + ' 0 1 0 ' + n2(-2 * r) + ' 0Z', placeholder: placeholderFor(idx + 1) });
    o += '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r) + '" fill="none" stroke="' + LINE + '" stroke-width="3"/>';
    o += '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r + 14) + '" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity="0.9"/>';
    return o;
  }

  function monthCard(ctx, mo) {
    var L = ctx.layout, c = L.cards[mo], r = S.rng(300 + mo * 7), o = '';
    var x = c.x, y = c.y, w = L.cw, h = L.ch, col = CARD[mo % 6], dk = CARD_DK[mo % 6];
    var d = S.wobblyRect(x, y, w, h, 30, r, 2.4);
    o += '<g filter="url(#' + ctx.id('wob') + ')"><path d="' + d + '" fill="' + col + '" stroke="' + LINE + '" stroke-width="3.5"/></g>';
    /* month name on a pill that overlaps the top edge */
    var nfs = Math.min(h * 0.12, 25), nw = Math.min(w * 0.72, CM.cal.MONTH_NAMES[mo].length * nfs * 0.62 + 30), nh = nfs * 1.6;
    o += '<rect x="' + n2(x + w / 2 - nw / 2) + '" y="' + n2(y - nh * 0.42) + '" width="' + n2(nw) + '" height="' + n2(nh) + '" rx="' + n2(nh / 2) + '" fill="#fff" stroke="' + LINE + '" stroke-width="3"/>';
    o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(x + w / 2) + '" y="' + n2(y - nh * 0.42 + nh * 0.5 + nfs * 0.34) + '" text-anchor="middle" font-family="' + FRED + '" font-weight="600" font-size="' + n2(nfs) + '" fill="' + LINE + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
    var px = w * 0.05, gx = x + px, gw = w - 2 * px, gy = y + nh * 0.55 + 6, rh = (h - nh * 0.55 - 6 - 10) / 7, cw = gw / 7;
    var g = S.dayGrid(ctx, {
      x: gx, y: gy, w: gw, rh: rh, mo: mo, family: PAT, fs: Math.min(cw * 0.58, rh * 0.74), weight: 400,
      color: LINE, dowColor: dk, dowWeight: 400, dowFs: Math.min(cw * 0.55, rh * 0.7), red: '#e0313f',
      decor: function (d2, col2, row2, cx, cy, inf) {
        if (!inf.red) return '';
        var rr = Math.min(rh, cw) * 0.46;
        return '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(rr) + '" fill="#fff" fill-opacity="0.8"' + (inf.hol ? ' stroke="#e0313f" stroke-width="1.6" stroke-dasharray="2 2.5"' : '') + '/>';
      }
    });
    o += g.svg;
    return o;
  }

  function doodles(ctx) {
    var W = ctx.W, L = ctx.layout, o = '';
    var m = L.main, y0 = m.y + m.h + 40;
    o += '<g filter="url(#' + ctx.id('wob') + ')">';
    o += rainbow(W - 100, L.titleH * 0.52, 62) + cloud(W - 118, L.titleH * 0.6, 14, '#fff') + cloud(W - 70, L.titleH * 0.6, 11, '#fff');
    o += star(70, L.titleH * 0.35, 18, '#ffe27a') + swirl(120, L.titleH * 0.72, 22);
    o += heart(W / 2 - 190, y0 + 6, 11, '#ffb3c9') + star(W / 2 - 120, y0 + 2, 13, '#cfe8ff') + dots(W / 2 + 20, y0 + 4, 7, '#cdf1dc') + heart(W / 2 + 120, y0 + 6, 11, '#e0d3f7') + star(W / 2 + 195, y0 + 2, 13, '#fff0a8');
    o += cloud(110, m.y + 20, 20, '#fff') + star(W - 118, m.y + 24, 16, '#ffd3e0') + heart(70, m.y + m.h + 5, 12, '#ffb3c9') + swirl(W - 90, m.y + m.h + 14, 20);
    o += '</g>';
    return o;
  }

  function render(ctx) {
    var W = ctx.W, H = ctx.H, o = '<defs>' + wobFilter(ctx) + '<pattern id="' + ctx.id('dots') + '" width="46" height="46" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="2.4" fill="#f3c9d6" fill-opacity="0.55"/><circle cx="31" cy="31" r="2" fill="#bcd9f2" fill-opacity="0.6"/></pattern></defs>';
    o += '<rect width="' + W + '" height="' + H + '" fill="#fff9ef"/><rect width="' + W + '" height="' + H + '" fill="url(#' + ctx.id('dots') + ')"/>';
    o += '<rect x="10" y="10" width="' + (W - 20) + '" height="' + (H - 20) + '" rx="34" fill="none" stroke="' + LINE + '" stroke-width="3" stroke-dasharray="14 12" stroke-linecap="round" stroke-opacity="0.55"/>';
    o += doodles(ctx) + titleSvg(ctx) + mainPhoto(ctx) + sticker(ctx, 'left', 0) + sticker(ctx, 'right', 1);
    for (var mo = 0; mo < 12; mo++) o += monthCard(ctx, mo);
    return o;
  }

  CM.registerTemplate({
    id: 'pastel-doodle',
    name: 'Pastel Doodle',
    blurb: 'Hand drawn doodles, made for kids and couples.',
    status: 'ready',
    slots: slots,
    fonts: ['fred', 'pat'],
    layout: layout,
    render: render,
    footer: function (ctx) { return { y: ctx.H - 19, fill: LINE, opacity: 0.8 }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.pd-title{font-variant-numeric:lining-nums;}'
  });
})();
