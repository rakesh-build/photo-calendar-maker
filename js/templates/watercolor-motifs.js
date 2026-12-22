/* Small hand-drawn style motifs (seasonal doodles) drawn in a -50..50 box.
   Used for the corner doodle of every month and, larger, for empty-slot placeholders. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var n2 = function (n) { return Math.round(n * 100) / 100; };

  function st(pal, sw, fill, extra) {
    return 'fill="' + fill + '" stroke="' + pal.line + '" stroke-width="' + n2(sw) + '" stroke-linecap="round" stroke-linejoin="round"' + (extra ? ' ' + extra : '');
  }
  function rot(a, cx, cy) { return 'transform="rotate(' + n2(a) + ' ' + n2(cx) + ' ' + n2(cy) + ')"'; }

  function heart(cx, cy, s, pal, sw, fill) {
    return '<path d="M' + n2(cx) + ' ' + n2(cy + s * 0.75) + 'C' + n2(cx - s * 1.25) + ' ' + n2(cy + s * 0.05) + ' ' + n2(cx - s * 0.7) + ' ' + n2(cy - s * 0.95) + ' ' + n2(cx) + ' ' + n2(cy - s * 0.3) +
      'C' + n2(cx + s * 0.7) + ' ' + n2(cy - s * 0.95) + ' ' + n2(cx + s * 1.25) + ' ' + n2(cy + s * 0.05) + ' ' + n2(cx) + ' ' + n2(cy + s * 0.75) + 'Z" ' + st(pal, sw, fill) + '/>';
  }
  function flower(cx, cy, r, n, petal, centre, pal, sw) {
    var s = '';
    for (var i = 0; i < n; i++) {
      var a = (360 / n) * i;
      s += '<ellipse cx="' + n2(cx) + '" cy="' + n2(cy - r * 0.58) + '" rx="' + n2(r * 0.36) + '" ry="' + n2(r * 0.6) + '" ' + st(pal, sw, petal) + ' ' + rot(a, cx, cy) + '/>';
    }
    return s + '<circle cx="' + n2(cx) + '" cy="' + n2(cy) + '" r="' + n2(r * 0.27) + '" ' + st(pal, sw, centre) + '/>';
  }
  function leaf(x, y, len, a, fill, pal, sw) {
    return '<path d="M0 0Q' + n2(len * 0.35) + ' ' + n2(-len * 0.32) + ' ' + n2(len) + ' 0Q' + n2(len * 0.35) + ' ' + n2(len * 0.32) + ' 0 0Z" ' + st(pal, sw, fill) + ' transform="translate(' + n2(x) + ' ' + n2(y) + ') rotate(' + n2(a) + ')"/>';
  }
  function sparkle(cx, cy, r, fill) {
    return '<path d="M' + n2(cx) + ' ' + n2(cy - r) + 'Q' + n2(cx + r * 0.12) + ' ' + n2(cy - r * 0.12) + ' ' + n2(cx + r) + ' ' + n2(cy) + 'Q' + n2(cx + r * 0.12) + ' ' + n2(cy + r * 0.12) + ' ' + n2(cx) + ' ' + n2(cy + r) +
      'Q' + n2(cx - r * 0.12) + ' ' + n2(cy + r * 0.12) + ' ' + n2(cx - r) + ' ' + n2(cy) + 'Q' + n2(cx - r * 0.12) + ' ' + n2(cy - r * 0.12) + ' ' + n2(cx) + ' ' + n2(cy - r) + 'Z" fill="' + fill + '"/>';
  }
  function tulip(cx, cy, s, fill, pal, sw) {
    return '<path d="M' + n2(cx) + ' ' + n2(cy + s * 1.1) + 'V' + n2(cy + s * 0.2) + '" fill="none" stroke="' + pal.green + '" stroke-width="' + n2(sw * 1.5) + '" stroke-linecap="round"/>' +
      '<path d="M' + n2(cx - s * 0.62) + ' ' + n2(cy - s * 0.55) + 'L' + n2(cx - s * 0.3) + ' ' + n2(cy - s * 0.2) + 'L' + n2(cx) + ' ' + n2(cy - s * 0.75) + 'L' + n2(cx + s * 0.3) + ' ' + n2(cy - s * 0.2) + 'L' + n2(cx + s * 0.62) + ' ' + n2(cy - s * 0.55) +
      'C' + n2(cx + s * 0.75) + ' ' + n2(cy + s * 0.3) + ' ' + n2(cx + s * 0.2) + ' ' + n2(cy + s * 0.6) + ' ' + n2(cx) + ' ' + n2(cy + s * 0.6) + 'C' + n2(cx - s * 0.2) + ' ' + n2(cy + s * 0.6) + ' ' + n2(cx - s * 0.75) + ' ' + n2(cy + s * 0.3) + ' ' + n2(cx - s * 0.62) + ' ' + n2(cy - s * 0.55) + 'Z" ' + st(pal, sw, fill) + '/>';
  }

  var draw = {
    snowflake: function (p, sw) {
      var s = '';
      for (var i = 0; i < 6; i++) {
        s += '<g ' + rot(i * 60, 0, 0) + ' fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw * 1.2) + '" stroke-linecap="round">' +
          '<path d="M0 0V-40M0 -18L-9 -28M0 -18L9 -28M0 -30L-6 -37M0 -30L6 -37"/></g>';
      }
      return '<circle r="8" ' + st(p, sw, p.a) + '/>' + s + sparkle(34, -34, 7, p.b) + sparkle(-36, 30, 5, p.a);
    },
    heart: function (p, sw) {
      return heart(0, 2, 30, p, sw, p.a) + heart(-34, -30, 9, p, sw, p.b) + heart(36, -22, 7, p, sw, p.b) + sparkle(30, 34, 6, p.a);
    },
    flowers: function (p, sw) { /* March: tulips */
      return tulip(-24, -4, 22, p.a, p, sw) + tulip(2, -14, 26, p.b2, p, sw) + tulip(27, 0, 20, p.a, p, sw) +
        leaf(-24, 38, 28, -40, p.b, p, sw) + leaf(28, 38, 26, -140, p.b, p, sw) + leaf(2, 38, 24, -90, p.b, p, sw);
    },
    butterfly: function (p, sw) {
      return '<g ' + rot(-12, 0, 0) + '>' +
        '<path d="M0 -4C-10 -40 -46 -42 -44 -14C-43 2 -22 6 0 2Z" ' + st(p, sw, p.a) + '/>' +
        '<path d="M0 2C-30 6 -40 30 -26 38C-14 42 -4 22 0 2Z" ' + st(p, sw, p.b) + '/>' +
        '<path d="M0 -4C10 -40 46 -42 44 -14C43 2 22 6 0 2Z" ' + st(p, sw, p.a) + '/>' +
        '<path d="M0 2C30 6 40 30 26 38C14 42 4 22 0 2Z" ' + st(p, sw, p.b) + '/>' +
        '<ellipse cx="0" cy="0" rx="3.2" ry="17" ' + st(p, sw, p.line) + '/>' +
        '<path d="M0 -16Q-6 -30 -14 -32M0 -16Q6 -30 14 -32" fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw) + '" stroke-linecap="round"/></g>' +
        '<circle cx="-20" cy="-18" r="4" fill="#fff" opacity="0.7"/><circle cx="22" cy="-18" r="4" fill="#fff" opacity="0.7"/>';
    },
    blossom: function (p, sw) { /* May: bouquet of blossoms */
      return '<path d="M0 44Q-4 20 -22 -6M0 44Q2 14 20 -14M0 44Q0 24 0 -16" fill="none" stroke="' + p.green + '" stroke-width="' + n2(sw * 1.6) + '" stroke-linecap="round"/>' +
        leaf(-3, 30, 20, -150, p.green2, p, sw) + leaf(2, 24, 20, -30, p.green2, p, sw) +
        flower(-22, -10, 17, 5, p.a, p.yellow, p, sw) + flower(20, -18, 15, 5, p.b, p.yellow, p, sw) + flower(0, -22, 19, 5, p.a, p.yellow, p, sw);
    },
    sun: function (p, sw) {
      var rays = '';
      for (var i = 0; i < 12; i++) {
        rays += '<path d="M0 -29V' + (i % 2 ? -37 : -43) + '" ' + rot(i * 30, 0, 0) + ' fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw * 1.5) + '" stroke-linecap="round"/>';
      }
      return rays + '<circle r="24" ' + st(p, sw, p.a) + '/><circle cx="-7" cy="-8" r="9" fill="' + p.b + '" opacity="0.8"/>';
    },
    umbrella: function (p, sw) {
      return '<path d="M-42 4A42 42 0 0 1 42 4Q31 -4 21 4Q10 -4 0 4Q-10 -4 -21 4Q-31 -4 -42 4Z" ' + st(p, sw, p.a) + '/>' +
        '<path d="M0 -38V4M-21 -32L-21 4M21 -32L21 4" fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw * 0.8) + '"/>' +
        '<path d="M-21 -26A42 42 0 0 1 0 -38A42 42 0 0 1 21 -26Q10 -14 0 -22Q-10 -14 -21 -26Z" fill="' + p.b + '" opacity="0.85"/>' +
        '<path d="M0 4V30A7 7 0 0 1 -14 30" fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw * 1.5) + '" stroke-linecap="round"/>' +
        '<path d="M-36 18l-3 8M-26 26l-3 8M30 14l-3 8M38 28l-3 8" stroke="' + p.drop + '" stroke-width="' + n2(sw * 1.8) + '" stroke-linecap="round"/>';
    },
    palm: function (p, sw) { /* August: palm leaves */
      var s = '';
      var angles = [-78, -45, -15, 15, 45, 78];
      angles.forEach(function (a, i) {
        s += '<g transform="translate(0 34) rotate(' + a + ')"><path d="M0 0Q14 -30 0 -70Q-14 -30 0 0Z" ' + st(p, sw, i % 2 ? p.a : p.b) + ' transform="scale(0.62)"/><path d="M0 0V-42" stroke="' + p.line + '" stroke-width="' + n2(sw * 0.7) + '" fill="none"/></g>';
      });
      return s + '<circle cx="0" cy="34" r="5" ' + st(p, sw, p.sand) + '/>' + sparkle(-36, -30, 6, p.b) + sparkle(36, -34, 5, p.a);
    },
    sunflower: function (p, sw) { /* September */
      var s = '';
      for (var i = 0; i < 14; i++) {
        s += '<ellipse cx="0" cy="-27" rx="7" ry="15" ' + st(p, sw * 0.9, p.a) + ' ' + rot(i * (360 / 14), 0, 0) + '/>';
      }
      return s + '<circle r="17" ' + st(p, sw, p.b) + '/><circle cx="-5" cy="-5" r="4" fill="#fff" opacity="0.25"/>' +
        '<g fill="' + p.line + '" opacity="0.5"><circle cx="-6" cy="3" r="1.4"/><circle cx="5" cy="-4" r="1.4"/><circle cx="4" cy="7" r="1.4"/><circle cx="-2" cy="-8" r="1.4"/></g>';
    },
    leaves: function (p, sw) { /* October: maple leaves */
      var m = 'M0 -40L8 -22L24 -28L18 -8L38 -4L22 8L28 24L8 18L4 36L-4 36L-8 18L-28 24L-22 8L-38 -4L-18 -8L-24 -28L-8 -22Z';
      return '<g transform="translate(-14 4) rotate(-18) scale(0.82)"><path d="' + m + '" ' + st(p, sw / 0.82, p.a) + '/><path d="M0 -20V44" stroke="' + p.line + '" stroke-width="' + n2(sw / 0.82) + '" stroke-linecap="round"/></g>' +
        '<g transform="translate(22 -6) rotate(24) scale(0.55)"><path d="' + m + '" ' + st(p, sw / 0.55, p.b) + '/><path d="M0 -20V44" stroke="' + p.line + '" stroke-width="' + n2(sw / 0.55) + '" stroke-linecap="round"/></g>' +
        '<g transform="translate(20 30) rotate(70) scale(0.4)"><path d="' + m + '" ' + st(p, sw / 0.4, p.c) + '/></g>';
    },
    coffee: function (p, sw) { /* November: coffee cup with steam */
      return '<path d="M-24 -4H22V14C22 28 12 34 -1 34C-14 34 -24 28 -24 14Z" ' + st(p, sw, p.b) + '/>' +
        '<path d="M22 2H30A9 9 0 0 1 30 20H20" fill="none" stroke="' + p.line + '" stroke-width="' + n2(sw * 1.3) + '" stroke-linecap="round"/>' +
        '<ellipse cx="-1" cy="-4" rx="23" ry="5" ' + st(p, sw, p.a) + '/>' +
        '<path d="M-36 40H34" stroke="' + p.line + '" stroke-width="' + n2(sw * 1.4) + '" stroke-linecap="round"/>' +
        '<path d="M-10 -14Q-18 -24 -10 -32Q-2 -40 -10 -48M6 -14Q-2 -24 6 -32Q14 -40 6 -48" fill="none" stroke="' + p.line + '" stroke-opacity="0.55" stroke-width="' + n2(sw * 1.1) + '" stroke-linecap="round"/>' +
        heart(-1, 14, 7, p, sw * 0.8, p.c);
    },
    xmashat: function (p, sw) { /* December: Christmas hat with holly */
      return '<path d="M-34 14C-30 -14 -12 -34 20 -38C16 -26 22 -8 38 14Z" ' + st(p, sw, p.a) + '/>' +
        '<rect x="-40" y="10" width="82" height="16" rx="8" ' + st(p, sw, '#ffffff') + '/>' +
        '<circle cx="22" cy="-40" r="9" ' + st(p, sw, '#ffffff') + '/>' +
        leaf(-30, 40, 20, -30, p.b, p, sw) + leaf(-30, 40, 20, -150, p.b, p, sw) +
        '<g fill="' + p.a + '" stroke="' + p.line + '" stroke-width="' + n2(sw * 0.8) + '"><circle cx="-31" cy="40" r="4"/><circle cx="-24" cy="43" r="4"/></g>' + sparkle(34, 40, 6, p.b);
    }
  };

  /* Draws motif `kind` centred at (cx, cy) with overall size `size` (user units).
     lw is the stroke width in user units (kept constant when the motif is scaled). */
  function motif(kind, cx, cy, size, pal, lw) {
    var scale = size / 100;
    var sw = (lw || 1.4) / scale;
    var fn = draw[kind] || draw.heart;
    return '<g transform="translate(' + n2(cx) + ' ' + n2(cy) + ') scale(' + n2(scale * 1000) / 1000 + ')">' + fn(pal, sw) + '</g>';
  }

  CM.motif = motif;
  CM.motifParts = { heart: heart, flower: flower, leaf: leaf, sparkle: sparkle };
})();
