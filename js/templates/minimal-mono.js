/* Template: Minimal Mono
   Typographic poster: a big monospaced title, one wide photo with a thin offset frame and registration
   marks, then twelve plain month grids in three columns. Two looks: off-white or black (template option). */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var MONO = "'CM Mono', 'Space Mono', 'Courier New', monospace";

  var THEMES = {
    light: { bg: '#f3f0e8', ink: '#141414', mute: '#8b867b', rule: '#c9c4b8', sun: '#d4452a', ph: { bg: '#e2ded3', sun: '#f3f0e8', h1: '#cbc6ba', h2: '#b5afa2' } },
    dark: { bg: '#0d0d0d', ink: '#f0efea', mute: '#7d7a73', rule: '#2e2d2a', sun: '#ff5247', ph: { bg: '#1b1b1b', sun: '#323232', h1: '#292929', h2: '#363636' } }
  };

  var slots = [{ id: 'hero', label: 'Main photo', hint: 'One wide photo, landscape works best', big: true }];

  function layout(W, H) {
    var M = 60, w = W - 2 * M, tall = H > 1600;
    var heroY = 196, heroH = tall ? 700 : 440;
    var y0 = heroY + heroH + 58, bottom = H - 64;
    var out = { M: M, w: w, heroY: heroY, heroH: heroH, y0: y0, rowH: (bottom - y0) / 4, gap: 40 };
    out.colW = (w - 2 * out.gap) / 3;
    out.hero = { x: M, y: heroY, w: w, h: heroH };
    return out;
  }

  function cross(x, y, s, c) {
    return '<path d="M' + n2(x - s) + ' ' + n2(y) + 'H' + n2(x + s) + 'M' + n2(x) + ' ' + n2(y - s) + 'V' + n2(y + s) + '" stroke="' + c + '" stroke-width="2" fill="none"/>';
  }

  function render(ctx) {
    var L = ctx.layout, C = THEMES[ctx.opts.theme] || THEMES.light, W = ctx.W, H = ctx.H, o = '';
    o += '<rect width="' + W + '" height="' + H + '" fill="' + C.bg + '"/>';

    /* title: one line of bold mono, shrinks to fit */
    var text = S.titleText(ctx).toUpperCase();
    var fs = S.fitText(text, 108, L.w, 0.62);
    o += '<text class="mm-title" x="' + L.M + '" y="' + n2(L.heroY - 62) + '" font-family="' + MONO + '" font-weight="700" font-size="' + n2(fs) + '" fill="' + C.ink + '">' + S.esc(text) + '</text>';
    o += '<path d="M' + L.M + ' ' + n2(L.heroY - 36) + 'H' + (L.M + L.w) + '" stroke="' + C.ink + '" stroke-width="3"/>';

    /* hero photo with an offset hairline frame and registration marks */
    var b = L.hero;
    o += S.clipPhoto(ctx, { id: 'hero', box: b, d: S.rectPath(b.x, b.y, b.w, b.h), placeholder: function (bb) { return S.placeholderArt(bb, C.ph); } });
    o += '<rect x="' + (b.x - 12) + '" y="' + (b.y - 12) + '" width="' + (b.w + 24) + '" height="' + (b.h + 24) + '" fill="none" stroke="' + C.ink + '" stroke-width="1.5"/>';
    o += cross(b.x - 12, b.y - 12, 9, C.ink) + cross(b.x + b.w + 12, b.y - 12, 9, C.ink) + cross(b.x - 12, b.y + b.h + 12, 9, C.ink) + cross(b.x + b.w + 12, b.y + b.h + 12, 9, C.ink);

    /* twelve month grids, three columns by four rows */
    for (var mo = 0; mo < 12; mo++) {
      var col = mo % 3, row = Math.floor(mo / 3);
      var x = L.M + col * (L.colW + L.gap), y = L.y0 + row * L.rowH;
      o += '<path d="M' + n2(x) + ' ' + n2(y) + 'H' + n2(x + L.colW) + '" stroke="' + C.rule + '" stroke-width="1.5"/>';
      var nfs = 17;
      o += '<text class="cm-mn" data-m="' + mo + '" x="' + n2(x) + '" y="' + n2(y + 26) + '" font-family="' + MONO + '" font-weight="700" font-size="' + nfs + '" letter-spacing="3" fill="' + C.ink + '">' + CM.cal.MONTH_NAMES[mo].toUpperCase() + '</text>';
      var gy = y + 38, avail = L.rowH - 38 - 12, rh = avail / 7, cw = L.colW / 7;
      var g = S.dayGrid(ctx, {
        x: x, y: gy, w: L.colW, rh: rh, mo: mo, family: MONO, fs: Math.min(cw * 0.4, rh * 0.7), weight: 400,
        color: C.ink, dowColor: C.mute, dowWeight: 700, red: C.sun, redWeight: 700
      });
      o += g.svg;
    }
    return o;
  }

  CM.registerTemplate({
    id: 'minimal-mono',
    name: 'Minimal Mono',
    blurb: 'Clean typography, one wide photo, off-white or black.',
    status: 'ready',
    slots: slots,
    fonts: ['mono'],
    options: [{ id: 'theme', label: 'Look', def: 'light', choices: [{ v: 'light', label: 'Off-white' }, { v: 'dark', label: 'Black' }] }],
    layout: layout,
    render: render,
    footer: function (ctx) { return { fill: (THEMES[ctx.opts.theme] || THEMES.light).mute }; },
    styles: '.cm-d,.cm-dow,.cm-mn,.mm-title{font-variant-numeric:tabular-nums;}'
  });
})();
