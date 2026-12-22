/* Template: Polaroid Wall
   A cork board in a wooden frame. Twelve instant photos, one per month, each pinned with a slight tilt
   and a handwritten caption, with a sticky note that carries the month grid. Left and right columns mirror. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var HAND = "'CM Hand', Caveat, 'Comic Sans MS', cursive";
  var INK = '#2b2622';
  var NOTE = ['#fff3a3', '#ffd1dc', '#c9efd6', '#cde6ff'];
  var PIN = ['#d9382f', '#2f6fd6', '#f2b705', '#2fa35b'];

  var slots = [];
  CM.cal.MONTH_NAMES.forEach(function (name, i) { slots.push({ id: 'm' + i, label: name, month: i, hint: 'Photo for ' + name }); });

  function layout(W, H) {
    var padX = 62, gap = 30, titleH = H > 1600 ? 205 : 172;
    var rowH = (H - titleH - 62) / 6, colW = (W - 2 * padX - gap) / 2;
    var out = { padX: padX, titleH: titleH, rowH: rowH, colW: colW, gap: gap, cells: [] };
    var ph = rowH - 14, pw = ph * 0.82, pad = pw * 0.07, photo = pw - 2 * pad;
    for (var i = 0; i < 12; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var cx = padX + col * (colW + gap), cy = titleH + row * rowH + 4;
      var px = col === 0 ? cx + 6 : cx + colW - pw - 6;
      var nx = col === 0 ? px + pw + 24 : cx;
      var nw = colW - pw - 30;
      out.cells.push({ pol: { x: px, y: cy, w: pw, h: ph, pad: pad }, note: { x: nx, y: cy + 6, w: nw, h: ph - 12 } });
      out['m' + i] = { x: px + pad, y: cy + pad, w: photo, h: photo };
    }
    return out;
  }

  function defs(ctx) {
    var o = '';
    o += '<filter id="' + ctx.id('cork') + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="12" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.30  0 0 0 0 0.17  0 0 0 0 0.06  0 0 0 1.5 -0.62"/></filter>';
    o += '<filter id="' + ctx.id('corklight') + '" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.95  0 0 0 0 0.78  0 0 0 0 0.52  0 0 0 1.2 -0.5"/></filter>';
    o += S.shadowDef(ctx.id('sh'), 2, 4, 4, 0.38, '#2a1608');
    o += S.shadowDef(ctx.id('shs'), 1, 2, 2.2, 0.35, '#2a1608');
    return o;
  }

  function board(ctx) {
    var W = ctx.W, H = ctx.H, o = '';
    o += '<rect width="' + W + '" height="' + H + '" fill="#c99a62"/>';
    o += '<rect width="' + W + '" height="' + H + '" fill="#000" filter="url(#' + ctx.id('corklight') + ')"/>';
    o += '<rect width="' + W + '" height="' + H + '" fill="#000" filter="url(#' + ctx.id('cork') + ')"/>';
    /* wooden frame with a bevel */
    o += '<rect x="13" y="13" width="' + (W - 26) + '" height="' + (H - 26) + '" fill="none" stroke="#7a4d28" stroke-width="26"/>';
    o += '<rect x="26" y="26" width="' + (W - 52) + '" height="' + (H - 52) + '" fill="none" stroke="#3b2210" stroke-opacity="0.45" stroke-width="3"/>';
    o += '<rect x="2" y="2" width="' + (W - 4) + '" height="' + (H - 4) + '" fill="none" stroke="#a6713f" stroke-width="3"/>';
    return o;
  }

  function tape(x, y, w, h, rot) {
    return '<rect x="' + n2(x - w / 2) + '" y="' + n2(y - h / 2) + '" width="' + w + '" height="' + h + '" fill="#fff8e1" fill-opacity="0.62" stroke="#d8cfae" stroke-opacity="0.6" stroke-width="1" transform="rotate(' + rot + ' ' + n2(x) + ' ' + n2(y) + ')"/>';
  }
  function pin(x, y, r, col) {
    return '<ellipse cx="' + n2(x + r * 0.5) + '" cy="' + n2(y + r * 0.8) + '" rx="' + n2(r * 1.05) + '" ry="' + n2(r * 0.7) + '" fill="#000" fill-opacity="0.25"/>' +
      '<circle cx="' + n2(x) + '" cy="' + n2(y) + '" r="' + n2(r) + '" fill="' + col + '"/>' +
      '<circle cx="' + n2(x - r * 0.3) + '" cy="' + n2(y - r * 0.35) + '" r="' + n2(r * 0.34) + '" fill="#fff" fill-opacity="0.65"/>';
  }

  function placeholderFor(mo) {
    var hues = [['#cfe3f1', '#fff6d6', '#b8d3c0', '#9fc0ab'], ['#f4d9e0', '#fff6d6', '#e3b9c4', '#cf9fb0'], ['#d6ecd2', '#fff6d6', '#aad3a2', '#8fc189'], ['#e2d9f2', '#fff6d6', '#c6b9e0', '#af9fd0']];
    var h = hues[mo % 4];
    return function (b) { return S.placeholderArt(b, { bg: h[0], sun: h[1], h1: h[2], h2: h[3] }); };
  }

  function monthCell(ctx, mo) {
    var L = ctx.layout, c = L.cells[mo], P = c.pol, N = c.note, r = S.rng(500 + mo * 13), o = '';
    var ang = (r() - 0.5) * 5.2, pcx = P.x + P.w / 2, pcy = P.y + P.h / 2;
    var box = L['m' + mo];

    /* polaroid card, photo, caption and pin (tilted together) */
    o += '<g transform="rotate(' + n2(ang) + ' ' + n2(pcx) + ' ' + n2(pcy) + ')">';
    o += '<rect x="' + n2(P.x) + '" y="' + n2(P.y) + '" width="' + n2(P.w) + '" height="' + n2(P.h) + '" fill="#fbfaf6" filter="url(#' + ctx.id('sh') + ')"/>';
    o += '<rect x="' + n2(box.x) + '" y="' + n2(box.y) + '" width="' + n2(box.w) + '" height="' + n2(box.h) + '" fill="#d9d4c8"/>';
    o += S.clipPhoto(ctx, { id: 'm' + mo, box: box, d: S.rectPath(box.x, box.y, box.w, box.h), placeholder: placeholderFor(mo) });
    o += '<rect x="' + n2(box.x) + '" y="' + n2(box.y) + '" width="' + n2(box.w) + '" height="' + n2(box.h) + '" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="1.5"/>';
    var capH = P.y + P.h - (box.y + box.h), nfs = Math.min(capH * 0.78, 44);
    o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(pcx) + '" y="' + n2(box.y + box.h + capH * 0.5 + nfs * 0.3) + '" text-anchor="middle" font-family="' + HAND + '" font-weight="700" font-size="' + n2(nfs) + '" fill="' + INK + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
    o += pin(pcx, P.y + 2, 9.5, PIN[mo % 4]);
    o += '</g>';

    /* sticky note with the month grid */
    var nang = (r() - 0.5) * 4.4, ncx = N.x + N.w / 2, ncy = N.y + N.h / 2;
    o += '<g transform="rotate(' + n2(nang) + ' ' + n2(ncx) + ' ' + n2(ncy) + ')">';
    o += '<rect x="' + n2(N.x) + '" y="' + n2(N.y) + '" width="' + n2(N.w) + '" height="' + n2(N.h) + '" fill="' + NOTE[(mo + (mo % 2)) % 4] + '" filter="url(#' + ctx.id('shs') + ')"/>';
    o += tape(ncx, N.y + 2, Math.min(70, N.w * 0.4), 20, n2((r() - 0.5) * 10));
    var padX = N.w * 0.05, gx = N.x + padX, gw = N.w - 2 * padX, gy = N.y + N.h * 0.08, rh = (N.h * 0.88) / 7, cw = gw / 7;
    var g = S.dayGrid(ctx, {
      x: gx, y: gy, w: gw, rh: rh, mo: mo, family: HAND, fs: Math.min(cw * 0.66, rh * 0.76), weight: 600,
      color: INK, dowColor: '#6b5f55', dowWeight: 700, red: '#c62f25', redWeight: 700
    });
    o += g.svg + '</g>';
    return o;
  }

  function title(ctx) {
    var W = ctx.W, th = ctx.layout.titleH, text = S.titleText(ctx);
    var sw = W - 250, sh = th * 0.56, sx = (W - sw) / 2, sy = th * 0.24;
    var fs = S.fitText(text, sh * 0.8, sw - 60, 0.44);
    var o = '<g transform="rotate(-1.2 ' + W / 2 + ' ' + n2(sy + sh / 2) + ')">';
    o += '<rect x="' + n2(sx) + '" y="' + n2(sy) + '" width="' + sw + '" height="' + n2(sh) + '" fill="#fcfbf7" filter="url(#' + ctx.id('sh') + ')"/>';
    o += '<rect x="' + n2(sx + 8) + '" y="' + n2(sy + 8) + '" width="' + (sw - 16) + '" height="' + n2(sh - 16) + '" fill="none" stroke="#2b2622" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="7 6"/>';
    o += '<text class="pw-title" x="' + W / 2 + '" y="' + n2(sy + sh / 2 + fs * 0.3) + '" text-anchor="middle" font-family="' + HAND + '" font-weight="700" font-size="' + n2(fs) + '" fill="' + INK + '">' + S.esc(text) + '</text>';
    o += tape(sx + 24, sy + 4, 78, 24, -34) + tape(sx + sw - 24, sy + 4, 78, 24, 34);
    return o + '</g>';
  }

  function render(ctx) {
    var o = '<defs>' + defs(ctx) + '</defs>' + board(ctx);
    for (var mo = 0; mo < 12; mo++) o += monthCell(ctx, mo);
    o += title(ctx);
    return o;
  }

  CM.registerTemplate({
    id: 'polaroid-wall',
    name: 'Polaroid Wall',
    blurb: 'One polaroid per month, pinned on a corkboard.',
    status: 'ready',
    slots: slots,
    fonts: ['hand'],
    layout: layout,
    render: render,
    footer: function (ctx) { return { fill: '#f6e7cc', opacity: 0.85 }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.pw-title{font-variant-numeric:lining-nums;}'
  });
})();
