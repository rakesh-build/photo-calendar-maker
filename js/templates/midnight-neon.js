/* Template: Midnight Neon
   Dark theme with glowing lines. A glowing title, one big photo in a cut-corner neon frame, then four quarter rows:
   a small neon-framed photo and three glowing month panels each. Glow colour is a template option. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var ORB = "'CM Orb', Orbitron, 'Eurostile', 'Arial Black', sans-serif";
  var GLOWS = {
    cyan: { main: '#2ee6ff', alt: '#ff3df2' },
    pink: { main: '#ff4fd8', alt: '#38e8ff' },
    lime: { main: '#b6ff3c', alt: '#a577ff' }
  };
  var BG = '#070a1c', PANEL = '#0e1331', TXT = '#e6eaff', DIM = '#8590d0';
  var QLABEL = ['Jan - Mar', 'Apr - Jun', 'Jul - Sep', 'Oct - Dec'];

  var slots = [{ id: 'hero', label: 'Main photo', hint: 'The big photo at the top', big: true }];
  QLABEL.forEach(function (l, i) { slots.push({ id: 'q' + i, label: l, hint: 'Photo for ' + l }); });

  function layout(W, H) {
    var tall = H > 1600, titleH = tall ? 176 : 150, heroH = tall ? 560 : 380;
    var out = { titleH: titleH, heroH: heroH };
    out.hero = { x: 76, y: titleH + 14, w: W - 152, h: heroH };
    var y0 = titleH + 14 + heroH + 52, bottom = H - 46;
    out.rowH = (bottom - y0) / 4;
    out.y0 = y0;
    out.px = 60; out.pw = 196;
    out.mx0 = out.px + out.pw + 22;
    out.mw = (W - 60 - out.mx0 - 2 * 14) / 3;
    for (var q = 0; q < 4; q++) out['q' + q] = { x: out.px + 8, y: y0 + q * out.rowH + 12, w: out.pw - 16, h: out.rowH - 36 };
    return out;
  }

  function defs(ctx, C) {
    var o = '';
    [['glow', 4.5], ['glowS', 2.2]].forEach(function (g) {
      o += '<filter id="' + ctx.id(g[0]) + '" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">' +
        '<feGaussianBlur in="SourceGraphic" stdDeviation="' + g[1] + '" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    });
    o += '<radialGradient id="' + ctx.id('bgl') + '" cx="50%" cy="8%" r="70%"><stop offset="0" stop-color="' + C.main + '" stop-opacity="0.2"/><stop offset="1" stop-color="' + C.main + '" stop-opacity="0"/></radialGradient>';
    o += '<radialGradient id="' + ctx.id('bgl2') + '" cx="50%" cy="100%" r="60%"><stop offset="0" stop-color="' + C.alt + '" stop-opacity="0.16"/><stop offset="1" stop-color="' + C.alt + '" stop-opacity="0"/></radialGradient>';
    return o;
  }

  function background(ctx, C) {
    var W = ctx.W, H = ctx.H, r = S.rng(2027), o = '';
    o += '<rect width="' + W + '" height="' + H + '" fill="' + BG + '"/>';
    o += '<rect width="' + W + '" height="' + H + '" fill="url(#' + ctx.id('bgl') + ')"/><rect width="' + W + '" height="' + H + '" fill="url(#' + ctx.id('bgl2') + ')"/>';
    o += '<g fill="#cfd8ff">';
    for (var i = 0; i < 70; i++) o += '<circle cx="' + n2(r() * W) + '" cy="' + n2(r() * H) + '" r="' + n2(0.8 + r() * 1.5) + '" fill-opacity="' + n2(0.2 + r() * 0.5) + '"/>';
    o += '</g>';
    o += '<rect x="14" y="14" width="' + (W - 28) + '" height="' + (H - 28) + '" fill="none" stroke="' + C.main + '" stroke-opacity="0.35" stroke-width="1.5"/>';
    return o;
  }

  function placeholderFor(C) {
    return function (b) { return S.placeholderArt(b, { bg: '#10163a', sun: C.alt, h1: '#1c2559', h2: '#27327a' }); };
  }

  function title(ctx, C) {
    var W = ctx.W, th = ctx.layout.titleH, text = S.titleText(ctx).toUpperCase();
    var fs = S.fitText(text, th * 0.46, W - 140, 0.8), y = th * 0.58;
    var o = '<g filter="url(#' + ctx.id('glow') + ')">';
    o += '<text class="mn-title" x="' + W / 2 + '" y="' + n2(y) + '" text-anchor="middle" font-family="' + ORB + '" font-weight="900" font-size="' + n2(fs) + '" letter-spacing="' + n2(fs * 0.06) + '" fill="' + C.main + '">' + S.esc(text) + '</text>';
    o += '<path d="M120 ' + n2(y + th * 0.17) + 'H' + (W / 2 - 40) + 'M' + (W / 2 + 40) + ' ' + n2(y + th * 0.17) + 'H' + (W - 120) + '" stroke="' + C.alt + '" stroke-width="3" stroke-linecap="round"/>';
    o += '<path d="M' + (W / 2 - 20) + ' ' + n2(y + th * 0.17) + 'h40" stroke="' + C.main + '" stroke-width="3" stroke-linecap="round"/>';
    o += '</g>';
    return o;
  }

  function frame(ctx, C, id, b, c, col, glow) {
    var o = '';
    var out = S.chamferPath(b.x - 12, b.y - 12, b.w + 24, b.h + 24, c + 8), inn = S.chamferPath(b.x, b.y, b.w, b.h, c);
    o += '<path d="' + out + '" fill="' + PANEL + '"/>';
    o += S.clipPhoto(ctx, { id: id, box: b, d: inn, placeholder: placeholderFor(C) });
    o += '<g filter="url(#' + ctx.id(glow) + ')"><path d="' + out + '" fill="none" stroke="' + col + '" stroke-width="3"/><path d="' + inn + '" fill="none" stroke="' + col + '" stroke-opacity="0.55" stroke-width="1.4"/></g>';
    return o;
  }

  function monthPanel(ctx, C, mo, x, y, w, h) {
    var o = '', q = Math.floor(mo / 3);
    var col = q % 2 ? C.alt : C.main;
    o += '<g filter="url(#' + ctx.id('glowS') + ')"><path d="' + S.chamferPath(x, y, w, h, 12) + '" fill="' + PANEL + '" fill-opacity="0.85" stroke="' + col + '" stroke-opacity="0.75" stroke-width="1.6"/></g>';
    var nfs = 14.5;
    o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(x + w / 2) + '" y="' + n2(y + 25) + '" text-anchor="middle" font-family="' + ORB + '" font-weight="700" font-size="' + nfs + '" letter-spacing="2.4" fill="' + col + '" filter="url(#' + ctx.id('glowS') + ')">' + CM.cal.MONTH_NAMES[mo].toUpperCase() + '</text>';
    var px = 8, gw = w - 2 * px, gy = y + 36, rh = (h - 36 - 8) / 7, cw = gw / 7;
    var g = S.dayGrid(ctx, {
      x: x + px, y: gy, w: gw, rh: rh, mo: mo, family: ORB, fs: Math.min(cw * 0.46, rh * 0.62), weight: 500,
      color: TXT, dowColor: DIM, dowWeight: 700, dowFs: Math.min(cw * 0.4, rh * 0.52), red: '#ff4d6d', redWeight: 800
    });
    return o + g.svg;
  }

  function render(ctx) {
    var L = ctx.layout, C = GLOWS[ctx.opts.glow] || GLOWS.cyan, o = '';
    o += '<defs>' + defs(ctx, C) + '</defs>' + background(ctx, C) + title(ctx, C);
    o += frame(ctx, C, 'hero', L.hero, 26, C.main, 'glow');
    for (var q = 0; q < 4; q++) {
      var ry = L.y0 + q * L.rowH;
      o += frame(ctx, C, 'q' + q, L['q' + q], 12, q % 2 ? C.main : C.alt, 'glowS');
      for (var k = 0; k < 3; k++) o += monthPanel(ctx, C, q * 3 + k, L.mx0 + k * (L.mw + 14), ry + 4, L.mw, L.rowH - 14);
    }
    return o;
  }

  CM.registerTemplate({
    id: 'midnight-neon',
    name: 'Midnight Neon',
    blurb: 'Dark theme, glowing grid, neon photo frames.',
    status: 'ready',
    slots: slots,
    fonts: ['orb'],
    options: [{ id: 'glow', label: 'Glow', def: 'cyan', choices: [{ v: 'cyan', label: 'Cyan' }, { v: 'pink', label: 'Pink' }, { v: 'lime', label: 'Lime' }] }],
    layout: layout,
    render: render,
    footer: function (ctx) { return { y: ctx.H - 16, fill: '#9aa3d6' }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.mn-title{font-variant-numeric:lining-nums tabular-nums;}'
  });
})();
