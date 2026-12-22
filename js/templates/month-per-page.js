/* Template: Month per Page
   A wire-bound desk calendar: twelve pages, each with one big mounted photo, the month in large serif
   type and a full-width grid with ruled rows. The preview shows one page at a time (use the page
   selector); PNG and PDF can export one page or all twelve. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var DISP = "'CM Disp', 'DM Serif Display', Georgia, 'Times New Roman', serif";
  var SERIF = "'CM Serif', 'Cormorant Garamond', Georgia, 'Times New Roman', serif";
  var INK = '#2a2622';
  var RED = '#c62828';
  var ACCENT = ['#46699c', '#b24d66', '#4f9467', '#8560ad', '#cf7556', '#c99412', '#bb4456', '#2b968a', '#c27226', '#9d5528', '#766654', '#ab3737'];
  var SKY = [['#dbe7f4', '#fff6dc', '#b7cbe0', '#9cb4cf'], ['#f5dce3', '#fff6dc', '#e6bcc8', '#d4a2b3'], ['#dcefd9', '#fff6dc', '#b2d7aa', '#97c690']];

  var slots = [];
  CM.cal.MONTH_NAMES.forEach(function (name, i) { slots.push({ id: 'm' + i, label: name, month: i, page: i, big: false, hint: 'Photo for ' + name }); });

  function layout(W, H) {
    var M = 60, w = W - 2 * M, photoY = 112, photoH = Math.round(H * 0.5);
    var fs = H * 0.074, nameBase = photoY + photoH + fs * 1.18;
    var lineY = nameBase + fs * 0.24, gridTop = lineY + 26, gridBottom = H - 98;
    var out = { M: M, w: w, photoY: photoY, photoH: photoH, nameFs: fs, nameBase: nameBase, lineY: lineY, gridTop: gridTop, gridBottom: gridBottom };
    var box = { x: M + 18, y: photoY + 18, w: w - 36, h: photoH - 36 };
    for (var i = 0; i < 12; i++) out['m' + i] = box;   /* every page has its own photo in the same place */
    return out;
  }

  function binding(ctx) {
    var W = ctx.W, o = '', n = 17, i;
    o += '<rect x="0" y="0" width="' + W + '" height="86" fill="#ece7dd"/><path d="M0 86H' + W + '" stroke="#d3cbbb" stroke-width="2"/>';
    for (i = 0; i < n; i++) {
      var x = 52 + i * ((W - 104) / (n - 1));
      o += '<ellipse cx="' + n2(x) + '" cy="52" rx="9" ry="7" fill="#3a352e"/>';
      o += '<rect x="' + n2(x - 5.5) + '" y="14" width="11" height="60" rx="5.5" fill="url(#' + ctx.id('coil') + ')" stroke="#8d8a84" stroke-width="1.2"/>';
    }
    return o;
  }

  function render(ctx) {
    var L = ctx.layout, mo = ctx.page, W = ctx.W, H = ctx.H, acc = ACCENT[mo], o = '';
    o += '<defs>' + S.shadowDef(ctx.id('sh'), 0, 6, 8, 0.28, '#2a2118') +
      '<linearGradient id="' + ctx.id('coil') + '" x1="0" x2="1"><stop offset="0" stop-color="#bdbab4"/><stop offset="0.45" stop-color="#f4f3ef"/><stop offset="1" stop-color="#a6a39d"/></linearGradient></defs>';
    o += '<rect width="' + W + '" height="' + H + '" fill="#faf7f1"/>';
    o += binding(ctx);

    /* mounted photo */
    var box = L['m' + mo];
    o += '<rect x="' + L.M + '" y="' + L.photoY + '" width="' + L.w + '" height="' + L.photoH + '" fill="#ffffff" filter="url(#' + ctx.id('sh') + ')"/>';
    var h = SKY[mo % 3];
    o += S.clipPhoto(ctx, { id: 'm' + mo, box: box, d: S.rectPath(box.x, box.y, box.w, box.h), placeholder: function (b) { return S.placeholderArt(b, { bg: h[0], sun: h[1], h1: h[2], h2: h[3] }); } });
    o += '<rect x="' + n2(box.x) + '" y="' + n2(box.y) + '" width="' + n2(box.w) + '" height="' + n2(box.h) + '" fill="none" stroke="#000" stroke-opacity="0.1" stroke-width="2"/>';

    /* month and year */
    o += '<text class="cm-mn" data-m="' + mo + '" x="' + L.M + '" y="' + n2(L.nameBase) + '" font-family="' + DISP + '" font-size="' + n2(L.nameFs) + '" fill="' + INK + '">' + CM.cal.MONTH_NAMES[mo] + '</text>';
    o += '<text class="mp-year" x="' + (L.M + L.w) + '" y="' + n2(L.nameBase) + '" text-anchor="end" font-family="' + DISP + '" font-size="' + n2(L.nameFs * 0.5) + '" fill="' + acc + '">' + ctx.year + '</text>';
    o += '<path d="M' + L.M + ' ' + n2(L.lineY) + 'H' + (L.M + L.w) + '" stroke="' + acc + '" stroke-width="4" stroke-linecap="round"/>';

    /* grid with ruled rows and a tinted Sunday column */
    var rh = (L.gridBottom - L.gridTop) / 7, cw = L.w / 7, i;
    var sunCol = (7 - ctx.weekStart) % 7;
    o += '<rect x="' + n2(L.M + sunCol * cw) + '" y="' + n2(L.gridTop + rh) + '" width="' + n2(cw) + '" height="' + n2(rh * 6) + '" fill="' + RED + '" fill-opacity="0.06"/>';
    for (i = 1; i <= 7; i++) o += '<path d="M' + L.M + ' ' + n2(L.gridTop + rh * i) + 'H' + (L.M + L.w) + '" stroke="#d9d2c4" stroke-width="1.5"/>';
    var g = S.dayGrid(ctx, {
      x: L.M, y: L.gridTop, w: L.w, rh: rh, mo: mo, family: SERIF, fs: Math.min(rh * 0.56, cw * 0.4), weight: 600,
      color: INK, dowColor: '#7a7266', dowWeight: 700, dowFs: Math.min(rh * 0.4, cw * 0.28), red: RED,
      decor: function (d, c, r, cx, cy, inf) {
        if (!inf.hol) return '';
        return '<rect x="' + n2(cx - cw / 2 + 2) + '" y="' + n2(cy - rh / 2 + 2) + '" width="' + n2(cw - 4) + '" height="' + n2(rh - 4) + '" fill="' + RED + '" fill-opacity="0.1"/>' +
          '<text class="mp-hol" x="' + n2(cx) + '" y="' + n2(cy + rh * 0.4) + '" text-anchor="middle" font-family="' + SERIF + '" font-weight="700" font-size="' + n2(S.fitText(inf.hol, Math.min(rh * 0.24, 17), cw - 8, 0.48)) + '" fill="' + RED + '">' + S.esc(inf.hol) + '</text>';
      }
    });
    o += g.svg;

    /* footer line: title and page number */
    var text = S.titleText(ctx).toUpperCase();
    o += '<text class="mp-foot" x="' + L.M + '" y="' + (H - 46) + '" font-family="' + SERIF + '" font-weight="600" font-size="22" letter-spacing="4" fill="#8a8274">' + S.esc(text) + '</text>';
    o += '<text class="mp-foot" x="' + (L.M + L.w) + '" y="' + (H - 46) + '" text-anchor="end" font-family="' + SERIF + '" font-weight="600" font-size="22" letter-spacing="3" fill="#8a8274">' + (mo + 1) + ' / 12</text>';
    return o;
  }

  CM.registerTemplate({
    id: 'month-per-page',
    name: 'Month per Page',
    blurb: '12 pages with a big photo, like a desk calendar.',
    status: 'ready',
    pages: 12,
    slots: slots,
    fonts: ['dmserif', 'serif'],
    layout: layout,
    render: render,
    styles: '.cm-d,.cm-dow,.cm-mn,.mp-year,.mp-foot{font-variant-numeric:lining-nums tabular-nums;}'
  });
})();
