/* Template: Desk Planner
   A clean office year planner: a solid header bar with the title and a small photo or logo badge, a wide banner photo,
   and the whole year as 12 rows of 31 day cells (weekday letter above each date) with room to write.
   Sundays and the fixed national holidays are red with a light red cell, Saturdays are softly shaded,
   a thin line marks the start of each week, and a legend lists the holidays. Two accents: Navy and Teal. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var S = CM.svg, n2 = S.n2;
  var INTER = "'CM Inter', Inter, 'Segoe UI', Arial, sans-serif";
  var RED = '#d0312d', INK = '#1f2937', MUTE = '#8a94a6', GRID = '#dfe3ea';
  var ACC = { navy: ['#1b2a4a', '#2f4a7d'], teal: ['#0f4c4c', '#1f7a72'] };
  var LET = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  var slots = [
    { id: 'banner', label: 'Banner photo', hint: 'The wide photo under the header', big: true },
    { id: 'badge', label: 'Small photo or logo', hint: 'The round badge in the header' }
  ];

  function layout(W, H) {
    var tall = H > 1600, out = { tall: tall }, mX = 36;
    out.mX = mX; out.headH = tall ? 150 : 118;
    var br = tall ? 52 : 42;
    out.badge = { x: W - mX - 2 * br - 6, y: out.headH / 2 - br, w: 2 * br, h: 2 * br };
    out.banner = { x: mX, y: out.headH + 22, w: W - 2 * mX, h: tall ? 400 : 238 };
    out.gy = out.banner.y + out.banner.h + (tall ? 30 : 22);
    out.legendH = tall ? 70 : 54;
    out.labW = 96; out.cellW = (W - 2 * mX - out.labW) / 31;
    out.rowH = (H - 26 - out.legendH - out.gy) / 12;
    return out;
  }

  function render(ctx) {
    var W = ctx.W, H = ctx.H, L = ctx.layout, A = ACC[ctx.opts.accent] || ACC.navy, o = '', y = ctx.year;
    o += '<defs><pattern id="' + ctx.id('hatch') + '" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#f6f7f9"/><path d="M0 0V7" stroke="#d9dde4" stroke-width="2"/></pattern></defs>';
    o += '<rect width="' + W + '" height="' + n2(H) + '" fill="#ffffff"/>';
    /* header bar */
    o += '<rect width="' + W + '" height="' + L.headH + '" fill="' + A[0] + '"/>';
    o += '<rect y="' + L.headH + '" width="' + W + '" height="6" fill="' + A[1] + '"/>';
    var text = S.titleText(ctx), fs = S.fitText(text, L.tall ? 54 : 44, W - 2 * L.mX - L.badge.w - 60, 0.62);
    o += '<text class="dp-title" x="' + L.mX + '" y="' + n2(L.headH / 2 + fs * 0.36) + '" font-family="' + INTER + '" font-weight="800" font-size="' + n2(fs) + '" letter-spacing="1" fill="#ffffff">' + S.esc(text) + '</text>';
    var b = L.badge, bcx = b.x + b.w / 2, bcy = b.y + b.h / 2, br = b.w / 2;
    o += '<circle cx="' + n2(bcx) + '" cy="' + n2(bcy) + '" r="' + n2(br + 5) + '" fill="#ffffff"/>';
    o += S.clipPhoto(ctx, { id: 'badge', box: b, d: 'M' + n2(bcx - br) + ' ' + n2(bcy) + 'a' + n2(br) + ' ' + n2(br) + ' 0 1 0 ' + n2(2 * br) + ' 0a' + n2(br) + ' ' + n2(br) + ' 0 1 0 ' + n2(-2 * br) + ' 0Z',
      placeholder: function (bb) { return S.placeholderArt(bb, { bg: '#e6ecf5', sun: '#ffe9a8', h1: '#c3d0e4', h2: '#a5b8d4' }); } });
    /* banner */
    var bn = L.banner;
    o += S.clipPhoto(ctx, { id: 'banner', box: bn, d: S.roundRect(bn.x, bn.y, bn.w, bn.h, 12), placeholder: function (bb) { return S.placeholderArt(bb, { bg: '#e3eaf3', sun: '#fff0b8', h1: '#c6d3e3', h2: '#a9bcd3' }); } });
    /* linear year grid */
    var gx = L.mX + L.labW, cw = L.cellW, rh = L.rowH, nfs = Math.min(cw * 0.5, rh * 0.26), lfs = nfs * 0.72, mo, d;
    for (mo = 0; mo < 12; mo++) {
      var ry = L.gy + mo * rh, dim = CM.cal.daysInMonth(y, mo);
      o += '<rect x="' + L.mX + '" y="' + n2(ry) + '" width="' + n2(L.labW - 6) + '" height="' + n2(rh - 4) + '" rx="4" fill="' + (mo % 2 ? '#eef1f6' : '#e6eaf2') + '"/>';
      var name = CM.cal.MONTH_NAMES[mo].toUpperCase(), mfs = S.fitText(name, Math.min(rh * 0.24, 15), L.labW - 18, 0.7);
      o += '<text class="cm-mn" data-m="' + mo + '" x="' + (L.mX + 9) + '" y="' + n2(ry + rh * 0.36) + '" font-family="' + INTER + '" font-weight="800" font-size="' + n2(mfs) + '" letter-spacing="0.6" fill="' + A[0] + '">' + name + '</text>';
      for (d = 1; d <= 31; d++) {
        var x = gx + (d - 1) * cw;
        if (d > dim) { o += '<rect x="' + n2(x) + '" y="' + n2(ry) + '" width="' + n2(cw) + '" height="' + n2(rh - 4) + '" fill="url(#' + ctx.id('hatch') + ')"/>'; continue; }
        var wd = CM.cal.weekdayOf(y, mo, d), hol = CM.cal.holidayName(mo, d), red = wd === 0 || !!hol;
        o += '<rect x="' + n2(x) + '" y="' + n2(ry) + '" width="' + n2(cw) + '" height="' + n2(rh - 4) + '" fill="' + (red ? '#fdeceb' : (wd === 6 ? '#f2f4f8' : '#ffffff')) + '" stroke="' + GRID + '" stroke-width="1"/>';
        if (wd === ctx.weekStart && d > 1) o += '<path d="M' + n2(x) + ' ' + n2(ry) + 'V' + n2(ry + rh - 4) + '" stroke="' + A[1] + '" stroke-width="1.6" stroke-opacity="0.55"/>';
        if (hol) o += '<rect x="' + n2(x + 2) + '" y="' + n2(ry + rh - 9) + '" width="' + n2(cw - 4) + '" height="3" rx="1.5" fill="' + RED + '"/>';
        o += '<text class="cm-dl" x="' + n2(x + cw / 2) + '" y="' + n2(ry + lfs + 4) + '" text-anchor="middle" font-family="' + INTER + '" font-weight="600" font-size="' + n2(lfs) + '" fill="' + (red ? RED : MUTE) + '">' + LET[wd] + '</text>';
        o += '<text class="cm-d" data-m="' + mo + '" data-d="' + d + '" data-c="' + (d - 1) + '" data-r="0" data-wd="' + wd + '"' + (red ? ' data-red="1"' : '') + (hol ? ' data-hol="' + S.esc(hol) + '"' : '') +
          ' x="' + n2(x + cw / 2) + '" y="' + n2(ry + lfs + 6 + nfs) + '" text-anchor="middle" font-family="' + INTER + '" font-weight="' + (red ? 800 : 600) + '" font-size="' + n2(nfs) + '" fill="' + (red ? RED : INK) + '">' + d + '</text>';
      }
    }
    /* legend */
    var items = CM.cal.HOLIDAYS.map(function (h) { return h.d + ' ' + CM.cal.MONTH_NAMES[h.m].slice(0, 3) + ' ' + h.name; }).join('   \u00b7   ');
    var ly = L.gy + 12 * rh + L.legendH * 0.5, lx = L.mX, lf = S.fitText('Sundays and holidays:  ' + items, L.tall ? 15 : 13, W - 2 * L.mX - 30, 0.53);
    o += '<rect x="' + lx + '" y="' + n2(ly - lf * 0.8) + '" width="' + n2(lf * 1.1) + '" height="' + n2(lf * 1.1) + '" rx="3" fill="#fdeceb" stroke="' + RED + '"/>';
    o += '<text class="dp-legend" x="' + n2(lx + lf * 1.6) + '" y="' + n2(ly + lf * 0.1) + '" font-family="' + INTER + '" font-weight="500" font-size="' + lf + '" fill="' + INK + '"><tspan font-weight="800" fill="' + RED + '">Sundays and holidays:</tspan>  ' + S.esc(items) + '</text>';
    return o;
  }

  CM.registerTemplate({
    id: 'desk-planner',
    name: 'Desk Planner',
    blurb: 'Year at a glance in 12 rows, for office desks.',
    status: 'ready',
    linear: true,
    slots: slots,
    fonts: ['inter'],
    options: [{ id: 'accent', label: 'Accent', def: 'navy', choices: [{ v: 'navy', label: 'Navy' }, { v: 'teal', label: 'Teal' }] }],
    layout: layout,
    render: render,
    styles: '.cm-d,.cm-dl,.cm-mn,.dp-title,.dp-legend{font-variant-numeric:lining-nums tabular-nums;}'
  });
})();
