/* Builds a complete SVG string for a template. Used for the live preview, PNG export and print. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var esc = function (s) { return CM.svg.esc(s); };
  var n2 = function (n) { return Math.round(n * 100) / 100; };

  /* font key (in js/fonts.js) -> CSS family used by the templates */
  var FONTS = [
    { k: 'brush', fam: 'CM Brush', fmt: 'truetype', w: '400' },
    { k: 'serif', fam: 'CM Serif', fmt: 'woff2', w: '300 700' },
    { k: 'mono', fam: 'CM Mono', fmt: 'woff2', w: '400' },
    { k: 'monob', fam: 'CM Mono', fmt: 'woff2', w: '700' },
    { k: 'hand', fam: 'CM Hand', fmt: 'woff2', w: '400 700' },
    { k: 'fred', fam: 'CM Fred', fmt: 'woff2', w: '300 700' },
    { k: 'pat', fam: 'CM Pat', fmt: 'woff2', w: '400' },
    { k: 'dmserif', fam: 'CM Disp', fmt: 'woff2', w: '400' },
    { k: 'orb', fam: 'CM Orb', fmt: 'truetype', w: '400 900' },
    { k: 'rozha', fam: 'CM Rozha', fmt: 'woff2', w: '400' },
    { k: 'kalam', fam: 'CM Kalam', fmt: 'woff2', w: '400' },
    { k: 'kalamb', fam: 'CM Kalam', fmt: 'woff2', w: '700' },
    { k: 'gaegu', fam: 'CM Gaegu', fmt: 'woff2', w: '700' },
    { k: 'inter', fam: 'CM Inter', fmt: 'woff2', w: '300 800' },
    { k: 'marc', fam: 'CM Marc', fmt: 'truetype', w: '400' }
  ];
  /* keys: optional list of font keys (a template's `fonts`); no list = every font (used by the page itself) */
  function fontFaceCss(keys) {
    var f = CM.fontData || {};
    var css = '';
    FONTS.forEach(function (d) {
      if (!f[d.k]) return;
      if (keys && keys.indexOf(d.k) < 0 && !(d.k === 'monob' && keys.indexOf('mono') >= 0) && !(d.k === 'kalamb' && keys.indexOf('kalam') >= 0)) return;
      css += '@font-face{font-family:"' + d.fam + '";src:url(' + f[d.k] + ') format("' + d.fmt + '");font-weight:' + d.w + ';font-style:normal;}';
    });
    return css;
  }

  /* template options (for example a light or dark theme): saved values merged over the defaults */
  function resolveOpts(template, state) {
    var out = {}, saved = (state.opts && state.opts[template.id]) || {};
    (template.options || []).forEach(function (o) {
      var v = saved[o.id], ok = false;
      o.choices.forEach(function (c) { if (c.v === v) ok = true; });
      out[o.id] = ok ? v : o.def;
    });
    return out;
  }

  /* Credit line printed on every calendar (preview, PNG, PDF, every template and shape), small and out of the way.
     A template may return { y, fill, x, anchor, size, opacity } from template.footer(ctx) to place it in a free spot. */
  var FOOT_FAMILY = "'CM Inter', Inter, 'Segoe UI', Arial, sans-serif";
  function footerText() { return '\u00a9 ' + new Date().getFullYear() + ' \u00b7 Design and developed by Build with Rakesh'; }
  function footerSvg(template, ctx) {
    var f = (template.footer && template.footer(ctx)) || {};
    var size = f.size || 12.5, y = f.y != null ? f.y : ctx.H - 12, x = f.x != null ? f.x : ctx.W / 2;
    return '<text class="cm-foot" x="' + n2(x) + '" y="' + n2(y) + '" text-anchor="' + (f.anchor || 'middle') + '" font-family="' + FOOT_FAMILY.replace(/"/g, '') + '" font-weight="500" font-size="' + n2(size) +
      '" letter-spacing="0.3" fill="' + (f.fill || '#8a8274') + '"' + (f.opacity != null ? ' fill-opacity="' + f.opacity + '"' : '') + '>' + esc(footerText()) + '</text>';
  }

  /* opts: { format, idPrefix, interactive, selected, embedFonts, photos, showPlaceholders, page } */
  function buildSvg(template, state, opts) {
    var fmt = CM.formats[opts.format] || CM.formats.phone;
    var W = fmt.W, H = fmt.H;
    var prefix = opts.idPrefix || 'cm-';
    var ctx = {
      W: W, H: H, format: fmt.id,
      year: state.year, weekStart: state.weekStart,
      title: state.title || '',
      opts: resolveOpts(template, state),
      page: opts.page || 0,
      photos: opts.photos || {},
      showPlaceholders: opts.showPlaceholders !== false,
      id: function (name) { return prefix + name; }
    };
    var layout = template.layout(W, H);
    ctx.layout = layout;
    var inner = template.render(ctx);
    if (opts.footer !== false) inner += footerSvg(template, ctx);

    var hits = '';
    if (opts.interactive) {
      hits += '<g class="cm-hits">';
      template.slots.forEach(function (s) {
        var b = layout[s.id];
        if (!b) return;
        if (s.page != null && s.page !== ctx.page) return;   /* only the slots of the page on screen */
        var filled = !!ctx.photos[s.id];
        var cls = 'cm-hit' + (filled ? ' filled' : ' empty') + (opts.selected === s.id ? ' selected' : '');
        hits += '<rect class="' + cls + '" data-slot="' + esc(s.id) + '" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="14" fill="transparent" tabindex="0" role="button" aria-label="' + esc(s.label + (filled ? ': replace or edit photo' : ': add photo')) + '"><title>' + esc(s.label) + '</title></rect>';
        if (!filled) {
          var cx = b.x + b.w / 2, cy = b.y + b.h / 2, r = Math.min(26, Math.min(b.w, b.h) * 0.2);
          hits += '<g class="cm-plus" pointer-events="none"><circle cx="' + cx + '" cy="' + cy + '" r="' + r + '"/><path d="M' + (cx - r * 0.5) + ' ' + cy + 'H' + (cx + r * 0.5) + 'M' + cx + ' ' + (cy - r * 0.5) + 'V' + (cy + r * 0.5) + '"/></g>';
        }
      });
      hits += '</g>';
    }

    var style = (opts.embedFonts ? fontFaceCss((template.fonts || ['brush', 'serif']).concat(opts.footer !== false ? ['inter'] : [])) : '') + (template.styles || '');
    return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + W + ' ' + H + '" ' +
      'width="' + (opts.pixelW || W) + '" height="' + (opts.pixelH || H) + '" role="img" aria-label="' + esc(template.name + ' calendar ' + state.year + (template.pages ? ', page ' + ((opts.page || 0) + 1) + ' of ' + template.pages : '')) + '">' +
      (style ? '<style>' + style + '</style>' : '') + inner + hits + '</svg>';
  }

  CM.render = { buildSvg: buildSvg, fontFaceCss: fontFaceCss, resolveOpts: resolveOpts, footerText: footerText };
})();
