/*!
 * Thunder: ThunderBot's eagle mascot (triveer.ai/thunderbot)
 *
 * The drawing is an inline-SVG "rig": every part that moves (wings, head, beak,
 * eyelids, pupils, tail, scarf) is its own group, so each can animate on its own.
 * All motion uses the Web Animations API on transform/opacity only, which is
 * cheap on phones and lets us pause everything at once.
 *
 *   var t = ThunderMascot.create(el, { size: 'hero' });   // hero | header
 *   t.setMood('thinking');   // idle | listening | thinking | talking | sleepy
 *   t.play('happy');         // blink wink wave happy oops surprise nod spin lookAround stretch random
 *                            // reactions to answers: shrug celebrate caring yum proud aha welcome dance
 *   t.talk(1800);            // beak moves for 1.8 s, then back to idle
 *   t.poke();                // the person did something: wake up if sleepy
 *   ThunderMascot.avatar();  // static head-only SVG markup for small avatars
 */
(function (global) {
  'use strict';

  var W = 360;                 // viewBox width; right-hand parts mirror around x = 180
  var EASE = 'cubic-bezier(.3,.7,.3,1)';
  var SWING = 'cubic-bezier(.45,0,.55,1)';

  // ── Palette: realistic bald-eagle colors that sit well on school navy/maroon ──
  var C = {
    plumeDark: '#3A2924', plume: '#523A31', plumeLight: '#6C4C3D', scallop: '#8C6553',
    white: '#F8F7F3', whiteShade: '#DCE0EB', line: '#C3C9D9',
    brow: '#2E3566', lash: '#2E3566',
    beak: '#FFBE1A', beakEdge: '#B46A00', beakTip: '#C47700', beakLow: '#E8900B', cere: '#FFD54F', beakHi: '#FFE69A',
    irisEdge: '#B06A04', pupil: '#14162B',
    mouth: '#561C2A', tongue: '#A33B52',
    maroon: '#7A3039', maroonLight: '#8C3A47', maroonDark: '#5A2129',
    bolt: '#FFD23F', boltHi: '#FFF3B0', boltEdge: '#E09400', spark: '#FFE14A', claw: '#2A2A35',
    blush: '#F28CA3', browSoft: '#8D95BB', heart: '#E8456B', belly: '#9C7860'
  };
  // Resting lower-eyelid height: a little "smile" under each eye keeps Thunder's
  // face warm and friendly even when nothing is happening.
  var SMILE = 0.16;
  var HEART = 'M0 8 C -10 0 -12 -5 -12 -8 C -12 -13 -8 -15 -4.5 -15 C -2 -15 -0.5 -13.5 0 -11.5 ' +
              'C 0.5 -13.5 2 -15 4.5 -15 C 8 -15 12 -13 12 -8 C 12 -5 10 0 0 8 Z';

  // ── Pivot points (viewBox units) for every moving part ──
  var P = {
    rig: [180, 384], spin: [180, 236], body: [180, 334], neck: [180, 168], crest: [180, 64],
    tail: [180, 318], knot: [214, 196],
    wingL: [122, 182], primL: [110, 254], secL: [124, 206],
    wingR: [238, 182], primR: [250, 254], secR: [236, 206],
    lidL: [153, 95], lidR: [207, 95], lowL: [153, 137], lowR: [207, 137],
    eyeL: [153, 116], eyeR: [207, 116], browL: [151, 84], browR: [209, 84],
    beakUp: [180, 130], beakLow: [180, 152], blush: [180, 142], zero: [0, 0]
  };

  // Where each confetti piece flies (from the top of the head): [dx, dy, spin in degrees].
  var CONFETTI = [[-120, -70, 200], [-90, -95, -160], [-55, -110, 120], [-20, -122, -220], [20, -118, 180],
                  [58, -108, -140], [92, -92, 210], [122, -66, -190], [-136, -24, 160], [136, -30, -170],
                  [-70, -42, 240], [72, -46, -230]];

  // ── Small helpers ──
  function r1(n) { return Math.round(n * 10) / 10; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  // Mirror absolute path/point data around the vertical centre line.
  function mirror(d) {
    return d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, function (m, x, y) {
      return r1(W - parseFloat(x)) + ' ' + y;
    });
  }

  // A feather: a slim leaf from base (bx,by) to tip (tx,ty), half-width w.
  function leaf(bx, by, tx, ty, w) {
    var dx = tx - bx, dy = ty - by, len = Math.sqrt(dx * dx + dy * dy);
    var nx = -dy / len, ny = dx / len, ux = dx / len, uy = dy / len;
    var mx = bx + dx * 0.45, my = by + dy * 0.45;
    return 'M' + r1(bx) + ' ' + r1(by) +
      ' C ' + r1(mx + nx * w) + ' ' + r1(my + ny * w) + ' ' + r1(tx + nx * w * 0.4 - ux * 12) + ' ' + r1(ty + ny * w * 0.4 - uy * 12) + ' ' + r1(tx) + ' ' + r1(ty) +
      ' C ' + r1(tx - nx * w * 0.4 - ux * 12) + ' ' + r1(ty - ny * w * 0.4 - uy * 12) + ' ' + r1(mx - nx * w) + ' ' + r1(my - ny * w) + ' ' + r1(bx) + ' ' + r1(by) + ' Z';
  }

  // Transform about a pivot: offset, rotate, scale. Every keyframe produces the
  // same function list, so browsers interpolate each function smoothly.
  function T(p, o) {
    o = o || {};
    var sx = o.sx != null ? o.sx : (o.s != null ? o.s : 1);
    var sy = o.sy != null ? o.sy : (o.s != null ? o.s : 1);
    return 'translate(' + (o.x || 0) + 'px,' + (o.y || 0) + 'px) translate(' + p[0] + 'px,' + p[1] + 'px) rotate(' +
      (o.r || 0) + 'deg) scale(' + sx + ',' + sy + ') translate(' + (-p[0]) + 'px,' + (-p[1]) + 'px)';
  }
  function frames(p, list) {
    return list.map(function (o) {
      var k = { transform: T(p, o) };
      if (o.offset != null) k.offset = o.offset;
      if (o.easing) k.easing = o.easing;
      if (o.opacity != null) k.opacity = o.opacity;
      return k;
    });
  }
  function neg(list) { // mirror rotation direction for right-hand parts
    return list.map(function (o) { var c = {}; for (var k in o) c[k] = o[k]; if (c.r) c.r = -c.r; if (c.x) c.x = -c.x; return c; });
  }

  // ── The drawing ──
  function wingMarkup(side, g) {
    var m = side === 'R' ? mirror : function (d) { return d; };
    var prim = [[118, 250, 105, 344, 10], [113, 252, 96, 340, 10], [108, 254, 88, 334, 9], [103, 252, 81, 324, 8]];
    var sec = [[129, 210, 116, 312, 11], [122, 212, 107, 310, 11], [115, 214, 99, 304, 10], [108, 218, 92, 296, 9]];
    var primPaths = '', tipPaths = '', secPaths = '';
    prim.forEach(function (f) {
      primPaths += '<path d="' + m(leaf(f[0], f[1], f[2], f[3], f[4])) + '" fill="' + C.plumeDark + '" stroke="#2A1D19" stroke-width=".8"/>';
      var bx = f[0] + (f[2] - f[0]) * 0.8, by = f[1] + (f[3] - f[1]) * 0.8;
      tipPaths += '<path d="' + m(leaf(bx, by, f[2], f[3], f[4] * 0.5)) + '" fill="' + C.maroon + '"/>';
    });
    sec.forEach(function (f) {
      secPaths += '<path d="' + m(leaf(f[0], f[1], f[2], f[3], f[4])) + '" fill="' + C.plume + '" stroke="' + C.plumeDark + '" stroke-width="1"/>';
    });
    var coverts = 'M130 178 C 112 180 98 194 94 216 C 91 236 95 252 102 262 C 112 258 122 256 130 258 C 136 238 136 210 134 190 Z';
    var arcs = '';
    [[204, 110, 126], [222, 100, 128], [240, 98, 128], [256, 102, 126]].forEach(function (row, i) {
      for (var x = row[1] + (i % 2 ? 5 : 0); x <= row[2] - 9; x += 10) arcs += 'M' + x + ' ' + row[0] + ' Q ' + (x + 5) + ' ' + (row[0] + 5.5) + ' ' + (x + 10) + ' ' + row[0] + ' ';
    });
    var scales = '<path d="' + m(arcs) + '" fill="none" stroke="' + C.scallop + '" stroke-width="2" stroke-linecap="round" opacity=".75"/>';
    return '' +
      '<g data-p="wing' + side + '"><g data-p="wing' + side + 'Loop">' +
        '<g data-p="prim' + side + '">' + primPaths + tipPaths + '</g>' +
        '<g data-p="sec' + side + '">' + secPaths + '</g>' +
        '<path d="' + m(coverts) + '" fill="url(#' + g + 'cov)" stroke="' + C.plumeDark + '" stroke-width=".9"/>' + scales +
      '</g></g>';
  }

  function eyeMarkup(side, g) {
    var cx = side === 'L' ? 153 : 207, cy = 116;
    var rest = T([cx, cy + 21], { sy: SMILE });
    return '' +
      '<g clip-path="url(#' + g + 'clip' + side + ')">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="19" fill="url(#' + g + 'iris)" stroke="' + C.irisEdge + '" stroke-width="1.6"/>' +
        '<g data-p="follow' + side + '"><g data-p="look' + side + '"><g data-p="pupil' + side + '">' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="12.6" fill="' + C.pupil + '"/>' +
          '<circle cx="' + (cx + 4.6) + '" cy="' + (cy - 5.2) + '" r="4.8" fill="#fff"/>' +
          '<circle cx="' + (cx - 4.6) + '" cy="' + (cy + 4.8) + '" r="2.2" fill="#fff" opacity=".9"/>' +
        '</g></g></g>' +
        '<g transform="translate(' + cx + ' ' + (cy + 3) + ')"><g data-p="heart' + side + '" style="opacity:0">' +
          '<path d="' + HEART + '" fill="' + C.heart + '"/>' +
          '<circle cx="4" cy="-9" r="2.4" fill="#fff" opacity=".85"/></g></g>' +
        '<g data-p="lid' + side + '" style="transform:scale(1,0.001)"><rect x="' + (cx - 21) + '" y="' + (cy - 21) + '" width="42" height="42" fill="' + C.white + '"/>' +
          '<path d="M' + (cx - 21) + ' ' + (cy + 20) + ' Q ' + cx + ' ' + (cy + 26) + ' ' + (cx + 21) + ' ' + (cy + 20) + '" fill="none" stroke="' + C.lash + '" stroke-width="2.6" stroke-linecap="round"/></g>' +
        '<g data-p="low' + side + '" style="transform:' + rest + '"><path d="M' + (cx - 21) + ' ' + (cy - 14) + ' Q ' + cx + ' ' + (cy - 32) + ' ' + (cx + 21) + ' ' + (cy - 14) + ' L ' + (cx + 21) + ' ' + (cy + 21) + ' L ' + (cx - 21) + ' ' + (cy + 21) + ' Z" fill="' + C.white + '"/>' +
          '<path d="M' + (cx - 21) + ' ' + (cy - 14) + ' Q ' + cx + ' ' + (cy - 32) + ' ' + (cx + 21) + ' ' + (cy - 14) + '" fill="none" stroke="' + C.lash + '" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></g>' +
      '</g>';
  }

  function legMarkup(side) {
    var m = side === 'R' ? mirror : function (d) { return d; };
    var pants = 'M144 298 C 142 316 148 330 158 336 C 168 332 174 318 172 300 Z';
    var claws = 'M144.5 342 Q 141 348 145 352 M154 344 Q 151 350 155 354 M163.5 342 Q 161 348 165 352';
    var x0 = side === 'R' ? W - 164 : 151;
    var toes = side === 'R' ? [[W - 148, 341], [W - 157.5, 342.5], [W - 167, 341]] : [[148, 341], [157.5, 342.5], [167, 341]];
    var lift = side === 'R' ? -4.5 : 0; // the bolt's top edge climbs to the right
    var t = '';
    toes.forEach(function (p) { t += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="5.2" ry="3.6" fill="' + C.beak + '" stroke="' + C.beakEdge + '" stroke-width="1"/>'; });
    return '<g transform="translate(0 ' + lift + ')">' +
      '<rect x="' + x0 + '" y="324" width="13" height="16" rx="5" fill="' + C.beak + '" stroke="' + C.beakEdge + '" stroke-width="1"/>' +
      '<path d="' + m(pants) + '" fill="' + C.plumeDark + '"/>' + t +
      '<path d="' + m(claws) + '" fill="none" stroke="' + C.claw + '" stroke-width="2.6" stroke-linecap="round"/></g>';
  }

  function build(g, opts) {
    var tail = '';
    [-26, -13, 0, 13, 26].forEach(function (a) {
      tail += '<g transform="rotate(' + a + ' 180 318)"><path d="M180 316 C 165 338 165 370 180 395 C 195 370 195 338 180 316 Z" fill="' + C.white + '" class="tl" stroke="' + C.line + '" stroke-width="1.4"/>' +
        '<path d="M180 324 L180 384" class="tl" stroke="' + C.line + '" stroke-width="1"/></g>';
    });
    var scallops = '';
    [[214, 26], [232, 36], [250, 42], [268, 42], [286, 36], [302, 26]].forEach(function (row, i) {
      for (var x = 180 - row[1] + (i % 2 ? 8 : 0); x <= 180 + row[1] - 12; x += 16) {
        scallops += 'M' + x + ' ' + row[0] + ' q 6 6.5 12 0 ';
      }
    });
    var sparks = [[84, 98, -14], [280, 86, 12], [64, 196, -8], [300, 206, 16]].map(function (s, i) {
      return '<g transform="translate(' + s[0] + ' ' + s[1] + ') rotate(' + s[2] + ')"><g data-p="spark' + i + '" style="opacity:0">' +
        '<path d="M2 -13 L-6 1 L0 1 L-3 13 L7 -2 L1 -2 Z" fill="' + C.spark + '" stroke="' + C.boltEdge + '" stroke-width="1.2" stroke-linejoin="round"/></g></g>';
    }).join('');
    var stars = [[112, 58], [250, 50], [92, 142], [272, 146], [142, 18], [222, 14]].map(function (s, i) {
      return '<g transform="translate(' + s[0] + ' ' + s[1] + ')"><g data-p="star' + i + '" style="opacity:0">' +
        '<path d="M0 -9 C 1.6 -2 2 -1.6 9 0 C 2 1.6 1.6 2 0 9 C -1.6 2 -2 1.6 -9 0 C -2 -1.6 -1.6 -2 0 -9 Z" fill="' + C.spark + '"/></g></g>';
    }).join('');
    var hearts = [[126, 64], [236, 58], [104, 120], [256, 112], [180, 22]].map(function (h, i) {
      return '<g transform="translate(' + h[0] + ' ' + h[1] + ') scale(.8)"><g data-p="love' + i + '" style="opacity:0">' +
        '<path d="' + HEART + '" fill="' + C.heart + '"/></g></g>';
    }).join('');
    var zzz = [[246, 72, 0.75], [262, 50, 0.95], [282, 28, 1.15]].map(function (z, i) {
      return '<g transform="translate(' + z[0] + ' ' + z[1] + ') scale(' + z[2] + ')"><g data-p="z' + i + '" style="opacity:0">' +
        '<path d="M-6 -7 L6 -7 L-6 7 L6 7" fill="none" stroke="' + C.spark + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g></g>';
    }).join('');

    // Props for the reactions to answers (see ACTIONS): confetti, a sweat drop
    // and a question mark, an apple, a lightbulb, a gleam, a chest heart, music notes.
    var colors = [C.bolt, C.maroonLight, '#5B8CFF', C.heart, '#5BD1B5', C.white];
    var confetti = CONFETTI.map(function (c, i) {
      var col = colors[i % colors.length];
      var shape = i % 3 === 0 ? '<circle r="4.2" fill="' + col + '"/>' :
        '<rect x="-3" y="-6.5" width="6" height="13" rx="1.6" fill="' + col + '"/>';
      return '<g transform="translate(180 96)"><g data-p="conf' + i + '" style="opacity:0">' + shape + '</g></g>';
    }).join('');
    var props =
      '<g transform="translate(240 92)"><g data-p="sweat" style="opacity:0">' +
        '<path d="M0 -9 C 4 -3 7 1 7 4.5 C 7 8.5 4 10.5 0 10.5 C -4 10.5 -7 8.5 -7 4.5 C -7 1 -4 -3 0 -9 Z" fill="#9BD8FF" stroke="#4FA8E0" stroke-width="1.3"/>' +
        '<ellipse cx="-2.2" cy="4" rx="1.6" ry="2.8" fill="#fff" opacity=".85"/></g></g>' +
      '<g transform="translate(266 46)"><g data-p="qmark" style="opacity:0">' +
        '<path d="M-7 -6 C -7 -14 7 -14 7 -6 C 7 -1 0 0 0 6" fill="none" stroke="' + C.boltEdge + '" stroke-width="7.5" stroke-linecap="round"/>' +
        '<path d="M-7 -6 C -7 -14 7 -14 7 -6 C 7 -1 0 0 0 6" fill="none" stroke="' + C.spark + '" stroke-width="4.5" stroke-linecap="round"/>' +
        '<circle cx="0" cy="14" r="4" fill="' + C.boltEdge + '"/><circle cx="0" cy="14" r="2.7" fill="' + C.spark + '"/></g></g>' +
      '<g transform="translate(220 150) scale(1.35)"><g data-p="apple" style="opacity:0">' +
        '<path d="M0 -6 C -9 -12 -14 -2 -12 4 C -10 11 -4 13 0 11 C 4 13 10 11 12 4 C 14 -2 9 -12 0 -6 Z" fill="#E5484D" stroke="#B3262B" stroke-width="1"/>' +
        '<path d="M0 -6 C 0 -9 1 -12 3 -14" stroke="#6B4423" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M2 -11 C 6 -15 10 -13 10 -11 C 7 -9 4 -9 2 -11 Z" fill="#5BBF6A"/>' +
        '<ellipse cx="-5" cy="-1" rx="2.2" ry="3.4" fill="#fff" opacity=".55"/></g></g>' +
      '<g transform="translate(180 14)"><g data-p="bulb" style="opacity:0">' +
        '<g data-p="bulbGlow" style="opacity:0"><path d="M-17 -8 L-26 -12 M17 -8 L26 -12 M0 -21 L0 -31 M-13 -18 L-19 -25 M13 -18 L19 -25" stroke="' + C.spark + '" stroke-width="3.2" stroke-linecap="round"/></g>' +
        '<circle cx="0" cy="-6" r="11.5" fill="#FFE97A" stroke="' + C.boltEdge + '" stroke-width="1.8"/>' +
        '<path d="M-3.5 -5 Q 0 0 3.5 -5" stroke="' + C.boltEdge + '" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
        '<rect x="-5.5" y="5" width="11" height="7.5" rx="2.2" fill="#9AA3C4" stroke="#6D7699" stroke-width="1"/></g></g>' +
      '<g transform="translate(214 196)"><g data-p="gleam" style="opacity:0">' +
        '<path d="M0 -12 C 1.8 -2.2 2.2 -1.8 12 0 C 2.2 1.8 1.8 2.2 0 12 C -1.8 2.2 -2.2 1.8 -12 0 C -2.2 -1.8 -1.8 -2.2 0 -12 Z" fill="#fff"/></g></g>' +
      '<g transform="translate(180 238) scale(1.15)"><g data-p="care" style="opacity:0">' +
        '<path d="' + HEART + '" fill="' + C.heart + '"/><circle cx="4" cy="-9" r="2.4" fill="#fff" opacity=".85"/></g></g>' +
      '<g transform="translate(102 80)"><g data-p="note0" style="opacity:0">' +
        '<path d="M-2 6 L-2 -12 L9 -15 L9 3" fill="none" stroke="' + C.spark + '" stroke-width="2.8" stroke-linejoin="round"/>' +
        '<ellipse cx="-5.4" cy="6" rx="4.4" ry="3.3" fill="' + C.spark + '"/><ellipse cx="5.6" cy="3" rx="4.4" ry="3.3" fill="' + C.spark + '"/></g></g>' +
      '<g transform="translate(260 70)"><g data-p="note1" style="opacity:0">' +
        '<path d="M2 7 L2 -13 C 6 -10 10 -8 11 -3" fill="none" stroke="' + C.spark + '" stroke-width="2.8" stroke-linecap="round"/>' +
        '<ellipse cx="-1.6" cy="7" rx="4.4" ry="3.3" fill="' + C.spark + '"/></g></g>';

    var label = opts.label || 'Thunder, the ThunderBot eagle';
    var aria = opts.decorative ? 'aria-hidden="true" focusable="false"' : 'role="img" aria-label="' + label.replace(/"/g, '&quot;') + '"';

    return '<svg class="thunder-svg" viewBox="' + opts.viewBox + '" xmlns="http://www.w3.org/2000/svg" ' + aria + '>' +
      '<defs>' +
        '<radialGradient id="' + g + 'body" cx=".4" cy=".32" r=".75"><stop offset="0" stop-color="#6A4A3B"/><stop offset=".65" stop-color="#4C362D"/><stop offset="1" stop-color="#36261F"/></radialGradient>' +
        '<linearGradient id="' + g + 'cov" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7A5644"/><stop offset="1" stop-color="' + C.plumeLight + '"/></linearGradient>' +
        '<radialGradient id="' + g + 'head" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="' + C.white + '"/><stop offset="1" stop-color="#E3E6EF"/></radialGradient>' +
        '<radialGradient id="' + g + 'iris" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#FFE07A"/><stop offset=".55" stop-color="#FFB10A"/><stop offset="1" stop-color="#E08600"/></radialGradient>' +
        '<linearGradient id="' + g + 'beak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD43D"/><stop offset="1" stop-color="#F29A0B"/></linearGradient>' +
        '<linearGradient id="' + g + 'bolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.boltHi + '"/><stop offset=".45" stop-color="' + C.bolt + '"/><stop offset="1" stop-color="#FFB400"/></linearGradient>' +
        '<radialGradient id="' + g + 'glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFE14A" stop-opacity=".55"/><stop offset="1" stop-color="#FFE14A" stop-opacity="0"/></radialGradient>' +
        '<clipPath id="' + g + 'clipL"><circle cx="153" cy="116" r="19.3"/></clipPath>' +
        '<clipPath id="' + g + 'clipR"><circle cx="207" cy="116" r="19.3"/></clipPath>' +
      '</defs>' +
      '<g data-p="shadow"><ellipse cx="180" cy="392" rx="100" ry="7" class="thunder-shadow"/></g>' +
      '<g data-p="glow"><ellipse cx="182" cy="356" rx="152" ry="42" fill="url(#' + g + 'glow)"/></g>' +
      '<g data-p="rigBack"><g data-p="tail">' + tail + '</g></g>' +
      '<g data-p="perch"><polygon points="34,352 238,334 222,348 330,342 186,382 200,364 40,368" fill="url(#' + g + 'bolt)" stroke="' + C.boltEdge + '" stroke-width="3" stroke-linejoin="round"/>' +
        '<path d="M42 352.5 L 234 336" stroke="' + C.boltHi + '" stroke-width="2.5" stroke-linecap="round" opacity=".9"/></g>' +
      '<g data-p="rigFront">' +
        '<g data-p="legs">' + legMarkup('L') + legMarkup('R') + '</g>' +
        '<g data-p="bodyLoop">' +
          '<path d="M180 152 C 240 152 272 196 272 246 C 272 298 236 336 180 338 C 124 336 88 298 88 246 C 88 196 120 152 180 152 Z" fill="url(#' + g + 'body)"/>' +
          '<path d="M180 194 C 216 194 236 230 234 266 C 232 300 208 320 180 320 C 152 320 128 300 126 266 C 124 230 144 194 180 194 Z" fill="' + C.belly + '" opacity=".55"/>' +
          '<path d="' + scallops + '" fill="none" stroke="' + C.scallop + '" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>' +
        '</g>' +
        wingMarkup('L', g) + wingMarkup('R', g) +
        '<g data-p="scarf">' +
          '<path d="M126 170 C 148 188 212 188 234 170 L 238 188 C 214 206 146 206 122 188 Z" fill="' + C.maroon + '"/>' +
          '<path d="M124 188 C 148 204 212 204 236 188" fill="none" stroke="' + C.maroonDark + '" stroke-width="2.2"/>' +
          '<g data-p="scarfTails">' +
            '<path d="M208 200 C 214 214 220 226 226 240 L 212 242 C 208 228 205 214 205 202 Z" fill="' + C.maroon + '" stroke="' + C.maroonDark + '" stroke-width="1.2"/>' +
            '<path d="M218 200 C 230 208 242 216 254 222 L 246 234 C 236 224 226 214 214 204 Z" fill="' + C.maroonLight + '" stroke="' + C.maroonDark + '" stroke-width="1.2"/>' +
          '</g>' +
          '<circle cx="214" cy="196" r="9" fill="' + C.maroonLight + '" stroke="' + C.maroonDark + '" stroke-width="1.4"/>' +
          '<polygon points="150,182 162,182 156,190 165,190 148,205 154,193 145,193" fill="' + C.bolt + '" stroke="' + C.boltEdge + '" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</g>' +
        '<g data-p="headPose"><g data-p="headAct"><g data-p="headLoop">' +
          '<g data-p="crest">' +
            '<path d="' + leaf(176, 58, 166, 30, 7.5) + '" fill="' + C.white + '" class="tl" stroke="' + C.line + '" stroke-width="1.4"/>' +
            '<path d="' + leaf(187, 58, 205, 37, 6.5) + '" fill="' + C.white + '" class="tl" stroke="' + C.line + '" stroke-width="1.4"/>' +
          '</g>' +
          '<path d="M138 158 L130 180 L146 175 L149 190 L161 181 L169 194 L180 184 L191 194 L199 181 L211 190 L214 175 L230 180 L222 158 Z" fill="' + C.white + '" class="tl" stroke="' + C.line + '" stroke-width="1.4" stroke-linejoin="round"/>' +
          '<path d="M118 118 C 118 74 146 52 180 52 C 214 52 242 74 242 118 C 242 154 214 180 180 180 C 146 180 118 154 118 118 Z" fill="url(#' + g + 'head)" class="tl" stroke="' + C.line + '" stroke-width="1.2"/>' +
          '<path d="M122 134 C 128 162 152 178 180 178 C 208 178 232 162 238 134 C 226 154 206 164 180 164 C 154 164 134 154 122 134 Z" fill="' + C.whiteShade + '" opacity=".7"/>' +
          '<g data-p="blush"><ellipse cx="132" cy="143" rx="11.5" ry="6.8" fill="' + C.blush + '" opacity=".55"/>' +
            '<ellipse cx="228" cy="143" rx="11.5" ry="6.8" fill="' + C.blush + '" opacity=".55"/></g>' +
          eyeMarkup('L', g) + eyeMarkup('R', g) +
          '<g data-p="browL"><path d="M137 87 Q 151 77 165 84" fill="none" stroke="' + C.browSoft + '" stroke-width="4.6" stroke-linecap="round"/></g>' +
          '<g data-p="browR"><path d="' + mirror('M137 87 Q 151 77 165 84') + '" fill="none" stroke="' + C.browSoft + '" stroke-width="4.6" stroke-linecap="round"/></g>' +
          '<g data-p="mouth" style="opacity:0"><path d="M166 148 C 172 160 188 160 194 148 L 194 156 C 188 172 172 172 166 156 Z" fill="' + C.mouth + '"/>' +
            '<ellipse cx="180" cy="164" rx="7" ry="3.5" fill="' + C.tongue + '"/></g>' +
          '<g data-p="beakLow"><path d="M168 150 C 173 158 187 158 192 150 C 191 160 186 167 180 170 C 174 167 169 160 168 150 Z" fill="' + C.beakLow + '" stroke="' + C.beakEdge + '" stroke-width="1"/></g>' +
          '<path d="M165 139 Q 158 151 147 143 M195 139 Q 202 151 213 143" fill="none" stroke="' + C.lash + '" stroke-width="2.6" stroke-linecap="round" opacity=".72"/>' +
          '<g data-p="beakUp">' +
            '<path d="M164 132 C 166 127 194 127 196 132 C 199 143 192 154 183 160 C 182 162 181 164 180 166 C 179 164 178 162 177 160 C 168 154 161 143 164 132 Z" fill="url(#' + g + 'beak)" stroke="' + C.beakEdge + '" stroke-width="1.3"/>' +
            '<path d="M175 157 C 178 161 182 161 185 157 C 183 161 181.5 163.5 180 166 C 178.5 163.5 177 161 175 157 Z" fill="' + C.beakTip + '"/>' +
            '<path d="M167 131 C 169 124 191 124 193 131 C 189 135 171 135 167 131 Z" fill="' + C.cere + '" stroke="' + C.beakEdge + '" stroke-width="1"/>' +
            '<path d="M170 137 C 175 134 185 134 190 137 C 186 136.5 174 136.5 170 139 Z" fill="' + C.beakHi + '" opacity=".85"/>' +
            '<ellipse cx="174" cy="129.5" rx="1.9" ry="1.2" fill="' + C.beakTip + '"/><ellipse cx="186" cy="129.5" rx="1.9" ry="1.2" fill="' + C.beakTip + '"/>' +
          '</g>' +
        '</g></g></g>' +
        '<g data-p="fx">' + sparks + stars + hearts + zzz + confetti + props + '</g>' +
      '</g>' +
    '</svg>';
  }

  var VIEWBOX = { hero: '0 0 360 400', header: '92 18 176 176', avatar: '100 22 160 160' };

  function injectStyle() {
    if (document.getElementById('thunder-css')) return;
    var s = document.createElement('style');
    s.id = 'thunder-css';
    s.textContent =
      '.thunder{position:relative;line-height:0;-webkit-tap-highlight-color:transparent}' +
      '.thunder-svg{display:block;width:100%;height:auto;overflow:visible}' +
      '.thunder-svg [data-p]{transform-box:view-box;transform-origin:0 0}' +
      '.thunder--header .thunder-svg,.thunder-avatar .thunder-svg{overflow:hidden}' +
      '.thunder-shadow{fill:var(--thunder-shadow,rgba(5,8,30,.35))}' +
      '.thunder-svg .tl{stroke:var(--thunder-line,#C3C9D9)}';
    document.head.appendChild(s);
  }

  var uidCount = 0;

  // ── Controller ──
  function Thunder(container, opts) {
    opts = opts || {};
    injectStyle();
    this.size = opts.size === 'header' ? 'header' : 'hero';
    this.g = 'th' + (++uidCount) + Math.random().toString(36).slice(2, 6);
    container.classList.add('thunder', 'thunder--' + this.size);
    container.innerHTML = build(this.g, { viewBox: VIEWBOX[this.size], label: opts.label, decorative: opts.decorative });
    this.el = container;
    this.svg = container.querySelector('svg');
    this.parts = {};
    var self = this;
    Array.prototype.forEach.call(this.svg.querySelectorAll('[data-p]'), function (n) { self.parts[n.getAttribute('data-p')] = n; });
    this.loops = {};
    this.holds = {};
    this.mood = 'idle';
    this.busy = 0;
    this.paused = false;
    this.lastPoke = Date.now();
    this.sleepAfter = opts.sleepAfter != null ? opts.sleepAfter : 60000;
    this.idleActions = opts.idleActions !== false;
    var mq = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.rm = opts.reducedMotion != null ? !!opts.reducedMotion : !!(mq && mq.matches);
    this.canAnimate = typeof this.svg.animate === 'function';

    this.capture = !!opts.capture;
    this._onVis = function () { if (document.hidden) self.pause(); else if (!self._offscreen) self.resume(); };
    if (!this.capture) document.addEventListener('visibilitychange', this._onVis);
    if (!this.capture && 'IntersectionObserver' in global) {
      this._io = new IntersectionObserver(function (entries) {
        self._offscreen = !entries[0].isIntersecting;
        if (self._offscreen) self.pause(); else if (!document.hidden) self.resume();
      });
      this._io.observe(container);
    }
    if (opts.followPointer) this.followPointer(true);
    if (opts.tapToPlay !== false && !this.capture) {
      container.addEventListener('click', function () { self.poke(); self.play('random'); });
    }
    this.startLoops();
    if (!this.capture) this.schedule();
  }

  Thunder.prototype.anim = function (part, kf, o, key) {
    var n = this.parts[part];
    if (!n || !this.canAnimate) return null;
    var a = n.animate(kf, o);
    if (key) {
      var bag = key.indexOf('hold:') === 0 ? this.holds : this.loops;
      if (bag[key] && bag[key] !== a) bag[key].cancel();
      bag[key] = a;
    }
    if (this.paused) a.pause();
    return a;
  };
  Thunder.prototype.stop = function (prefix) {
    [this.loops, this.holds].forEach(function (bag) {
      Object.keys(bag).forEach(function (k) { if (k.indexOf(prefix) === 0) { bag[k].cancel(); delete bag[k]; } });
    });
  };
  // Ease parts back to rest after a looping mood stops, instead of snapping.
  Thunder.prototype.settle = function (parts) {
    var self = this;
    if (this.rm || !this.canAnimate) return;
    var snap = parts.map(function (p) { var n = self.parts[p[0]]; return n ? getComputedStyle(n).transform : 'none'; });
    return function () {
      parts.forEach(function (p, i) {
        if (snap[i] && snap[i] !== 'none') self.anim(p[0], [{ transform: snap[i] }, { transform: T(p[1], {}) }], { duration: 180, easing: EASE });
      });
    };
  };
  // Move a part smoothly to a pose and keep it there (fill: forwards).
  Thunder.prototype.hold = function (part, p, o, dur) {
    var n = this.parts[part];
    if (!n || !this.canAnimate) return;
    var from = getComputedStyle(n).transform;
    if (!from || from === 'none') from = T(p, {});
    var a = n.animate([{ transform: from }, { transform: T(p, o) }], { duration: this.rm ? 1 : (dur || 380), easing: EASE, fill: 'forwards' });
    var key = 'hold:' + part;
    if (this.holds[key]) this.holds[key].cancel();
    this.holds[key] = a;
    if (this.paused) a.pause();
  };

  Thunder.prototype.startLoops = function () {
    if (this.rm) return;
    var L = { iterations: Infinity, direction: 'alternate', easing: SWING };
    this.breath(3600, 1.018);
    this.anim('tail', frames(P.tail, [{ r: -1.6 }, { r: 1.6 }]), assign(L, { duration: 4800 }), 'loop:tail');
    this.anim('glow', [{ opacity: 0.5 }, { opacity: 0.95 }], assign(L, { duration: 2600 }), 'loop:glow');
    this.anim('scarfTails', frames(P.knot, [{ r: -3 }, { r: 4 }]), assign(L, { duration: 2200 }), 'loop:scarf');
    this.anim('wingLLoop', frames(P.wingL, [{ r: 0 }, { r: 1.2 }]), assign(L, { duration: 3600 }), 'loop:wingL');
    this.anim('wingRLoop', frames(P.wingR, [{ r: 0 }, { r: -1.2 }]), assign(L, { duration: 3600 }), 'loop:wingR');
  };
  Thunder.prototype.breath = function (dur, amp) {
    var L = { iterations: Infinity, direction: 'alternate', easing: SWING, duration: dur };
    this.anim('bodyLoop', frames(P.body, [{ sy: 1, sx: 1 }, { sy: amp, sx: 1 + (amp - 1) * 0.4 }]), L, 'loop:breath');
    this.anim('headLoop', frames(P.neck, [{ y: 0 }, { y: -(amp - 1) * 90 }]), L, 'loop:headBreath');
    this.anim('shadow', frames([180, 392], [{ sx: 1 }, { sx: 0.97 }]), L, 'loop:shadow');
  };

  function assign(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }

  // ── Moods ──
  var MOODS = ['idle', 'listening', 'thinking', 'talking', 'sleepy'];
  Thunder.prototype.setMood = function (m) {
    if (MOODS.indexOf(m) < 0) m = 'idle';
    var prev = this.mood;
    this.mood = m;
    var after = this.settle([['beakLow', P.beakLow], ['beakUp', P.beakUp], ['headLoop', P.neck], ['wingRLoop', P.wingR]]);
    this.stop('mood:');
    if (after) after();
    if (prev === 'sleepy' && m !== 'sleepy' && !this.rm) this.breath(3600, 1.018);
    var look = { x: 0, y: 0 }, head = {}, brow = {}, lids = 0.001;
    if (m === 'listening') { head = { r: 7, x: 4, y: 3 }; look = { x: 3, y: 4 }; }
    if (m === 'thinking') { head = { r: -6, y: -3 }; look = { x: -4.5, y: -5 }; brow = { y: -3 }; }
    if (m === 'sleepy') { head = { r: 5, y: 6 }; lids = 0.62; look = { x: 0, y: 2 }; brow = { y: -2, r: -7 }; }
    this.hold('headPose', P.neck, head);
    this.hold('lookL', P.zero, look);
    this.hold('lookR', P.zero, look);
    this.hold('browL', P.browL, brow);
    this.hold('browR', P.browR, { y: brow.y, r: brow.r ? -brow.r : 0 });
    this.hold('lidL', P.lidL, { sy: lids }, 500);
    this.hold('lidR', P.lidR, { sy: lids }, 500);
    if (m === 'talking' && this.rm) {
      this.hold('beakLow', P.beakLow, { y: 8 });
      this.anim('mouth', [{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: 'forwards' }, 'hold:mouth');
    } else if (prev === 'talking' && this.rm) {
      this.hold('beakLow', P.beakLow, {});
      this.stop('hold:mouth');
    }
    if (this.rm) return this;

    var I = { iterations: Infinity };
    if (m === 'thinking') {
      for (var i = 0; i < 4; i++) {
        this.anim('spark' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.5 }) },
          { opacity: 1, transform: T(P.zero, { s: 1.1 }), offset: 0.35 },
          { opacity: 0, transform: T(P.zero, { s: 0.7, r: 12 }) }
        ], assign(I, { duration: 1100, delay: i * 260, easing: 'ease-out' }), 'mood:spark' + i);
      }
      this.anim('wingRLoop', frames(P.wingR, [{ r: 0 }, { r: -9, offset: 0.5 }, { r: 0 }]), assign(I, { duration: 760, easing: SWING }), 'mood:tap');
    }
    if (m === 'talking') {
      this.anim('beakLow', frames(P.beakLow, [
        { y: 0 }, { y: 12, offset: 0.16 }, { y: 3, offset: 0.32 }, { y: 13, offset: 0.5 }, { y: 4, offset: 0.66 }, { y: 10, offset: 0.82 }, { y: 0 }
      ]), assign(I, { duration: 920, easing: 'ease-in-out' }), 'mood:beak');
      this.anim('beakUp', frames(P.beakUp, [{ y: 0 }, { y: -2.2, offset: 0.16 }, { y: -0.5, offset: 0.32 }, { y: -2.4, offset: 0.5 }, { y: -0.6, offset: 0.66 }, { y: -1.8, offset: 0.82 }, { y: 0 }]),
        assign(I, { duration: 920, easing: 'ease-in-out' }), 'mood:beakUp');
      this.anim('mouth', [{ opacity: 0 }, { opacity: 1, offset: 0.16 }, { opacity: 0.45, offset: 0.32 }, { opacity: 1, offset: 0.5 }, { opacity: 0.55, offset: 0.66 }, { opacity: 1, offset: 0.82 }, { opacity: 0 }],
        assign(I, { duration: 920, easing: 'ease-in-out' }), 'mood:mouth');
      this.anim('headLoop', frames(P.neck, [{ y: 0, r: 0 }, { y: -2.6, r: -1.6, offset: 0.25 }, { y: 0, r: 0, offset: 0.5 }, { y: -2, r: 1.4, offset: 0.75 }, { y: 0, r: 0 }]),
        assign(I, { duration: 1840, easing: SWING }), 'mood:bob');
    }
    if (m === 'sleepy') {
      this.breath(5200, 1.03);
      for (var z = 0; z < 3; z++) {
        this.anim('z' + z, [
          { opacity: 0, transform: T(P.zero, { s: 0.5 }) },
          { opacity: 1, transform: T(P.zero, { s: 1, x: 6, y: -8 }), offset: 0.3 },
          { opacity: 0, transform: T(P.zero, { s: 1.2, x: 16, y: -26 }) }
        ], assign(I, { duration: 2700, delay: z * 900, easing: 'ease-out' }), 'mood:z' + z);
      }
    }
    return this;
  };

  Thunder.prototype.talk = function (ms) {
    var self = this;
    clearTimeout(this._talkT);
    this.setMood('talking');
    this._talkT = setTimeout(function () { if (self.mood === 'talking') self.setMood('idle'); }, Math.max(400, ms || 1500));
    return this;
  };

  // ── One-shot actions ──
  Thunder.prototype.play = function (name) {
    if (name === 'random') {
      var pool = ['happy', 'love', 'wink', 'wave', 'surprise', 'spin', 'nod', 'lookAround', 'dance', 'celebrate', 'yum'];
      name = pool[Math.floor(Math.random() * pool.length)];
    }
    var fn = ACTIONS[name];
    if (!fn) return Promise.resolve();
    if (this.rm) return Promise.resolve(fn.call(this, true));
    var self = this, list = (fn.call(this, false) || []).filter(Boolean);
    this.busy++;
    var done = Promise.all(list.map(function (a) { return a.finished.catch(function () {}); }));
    return done.then(function () { self.busy = Math.max(0, self.busy - 1); });
  };

  function D(ms) { return { duration: ms, easing: 'ease-in-out' }; }

  var ACTIONS = {
    // Heart eyes, a bigger blush and floating hearts: for 👍, ❤️ and "thank you".
    love: function (rm) {
      var shown = [{ opacity: 0, transform: T(P.zero, { s: 0.4 }) }, { opacity: 1, transform: T(P.zero, { s: 1.12 }), offset: 0.18 },
                   { opacity: 1, transform: T(P.zero, { s: 0.94 }), offset: 0.34 }, { opacity: 1, transform: T(P.zero, { s: 1.08 }), offset: 0.5 },
                   { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.82 }, { opacity: 0, transform: T(P.zero, { s: 0.6 }) }];
      var hide = [{ s: 1 }, { s: 0.001, offset: 0.14 }, { s: 0.001, offset: 0.84 }, { s: 1 }];
      if (rm) {
        var still = [{ opacity: 1 }, { opacity: 1 }];
        return [this.anim('heartL', still, { duration: 1400 }), this.anim('heartR', still, { duration: 1400 }),
                this.anim('pupilL', frames(P.eyeL, [{ s: 0.001 }, { s: 0.001 }]), { duration: 1400 }),
                this.anim('pupilR', frames(P.eyeR, [{ s: 0.001 }, { s: 0.001 }]), { duration: 1400 })];
      }
      var list = [
        this.anim('pupilL', frames(P.eyeL, hide), D(1700)),
        this.anim('pupilR', frames(P.eyeR, hide), D(1700)),
        this.anim('heartL', shown, D(1700)),
        this.anim('heartR', shown, D(1700)),
        this.anim('blush', frames(P.blush, [{ s: 1 }, { s: 1.18, offset: 0.25 }, { s: 1.1, offset: 0.8 }, { s: 1 }]), D(1700)),
        this.anim('lowL', frames(P.lowL, [{ sy: SMILE }, { sy: 0.3, offset: 0.15 }, { sy: 0.3, offset: 0.84 }, { sy: SMILE }]), D(1700)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.3, offset: 0.15 }, { sy: 0.3, offset: 0.84 }, { sy: SMILE }]), D(1700)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: -7, offset: 0.3 }, { r: 6, offset: 0.62 }, { r: 0 }]), { duration: 1700, easing: SWING })
      ];
      for (var i = 0; i < 5; i++) {
        list.push(this.anim('love' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.3 }) },
          { opacity: 1, transform: T(P.zero, { s: 1, y: -8 }), offset: 0.3 },
          { opacity: 0, transform: T(P.zero, { s: 1.15, y: -38, r: i % 2 ? 12 : -12 }) }
        ], { duration: 1500, delay: 120 + i * 130, easing: 'ease-out' }));
      }
      return list;
    },
    blink: function (rm) {
      if (rm) return;
      var k = [{ sy: 0.001 }, { sy: 1, offset: 0.5 }, { sy: 0.001 }];
      if (this.mood === 'sleepy') k = [{ sy: 0.62 }, { sy: 1, offset: 0.5 }, { sy: 0.62 }];
      return [this.anim('lidL', frames(P.lidL, k), D(180)), this.anim('lidR', frames(P.lidR, k), D(180))];
    },
    wink: function (rm) {
      if (rm) return;
      return [
        this.anim('lidL', frames(P.lidL, [{ sy: 0 }, { sy: 1, offset: 0.2 }, { sy: 1, offset: 0.72 }, { sy: 0 }]), D(620)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.36, offset: 0.2 }, { sy: 0.36, offset: 0.72 }, { sy: SMILE }]), D(620)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: 6, offset: 0.25 }, { r: 6, offset: 0.7 }, { r: 0 }]), D(620)),
        this.anim('browL', frames(P.browL, [{ y: 0 }, { y: 3, r: 6, offset: 0.2 }, { y: 3, r: 6, offset: 0.72 }, { y: 0 }]), D(620))
      ];
    },
    happy: function (rm) {
      var smile = frames(P.lowL, [{ sy: SMILE }, { sy: 0.56, offset: 0.12 }, { sy: 0.56, offset: 0.86 }, { sy: SMILE }]);
      if (rm) {
        this.anim('lowL', smile, { duration: 1400 });
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.56, offset: 0.12 }, { sy: 0.56, offset: 0.86 }, { sy: SMILE }]), { duration: 1400 });
        return;
      }
      var flap = [{ r: 0 }, { r: 64, offset: 0.2 }, { r: 16, offset: 0.4 }, { r: 70, offset: 0.62 }, { r: 0, offset: 0.9 }, { r: 0 }];
      var fan = [{ r: 0 }, { r: 16, offset: 0.2 }, { r: 4, offset: 0.4 }, { r: 18, offset: 0.62 }, { r: 0, offset: 0.9 }, { r: 0 }];
      var hop = [{ y: 0 }, { y: -22, sy: 1.03, sx: 0.98, offset: 0.24 }, { y: 0, sy: 0.93, sx: 1.04, offset: 0.46 }, { y: -12, sy: 1.01, offset: 0.68 }, { y: 0, sy: 0.96, sx: 1.02, offset: 0.86 }, { y: 0 }];
      var list = [
        this.anim('lowL', smile, D(1500)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.56, offset: 0.12 }, { sy: 0.56, offset: 0.86 }, { sy: SMILE }]), D(1500)),
        this.anim('wingL', frames(P.wingL, flap), D(1200)),
        this.anim('wingR', frames(P.wingR, neg(flap)), D(1200)),
        this.anim('primL', frames(P.primL, fan), D(1200)),
        this.anim('primR', frames(P.primR, neg(fan)), D(1200)),
        this.anim('rigFront', frames(P.rig, hop), D(1200)),
        this.anim('rigBack', frames(P.rig, hop), D(1200)),
        this.anim('shadow', frames([180, 392], [{ s: 1 }, { s: 0.78, offset: 0.24 }, { s: 1.04, offset: 0.46 }, { s: 0.88, offset: 0.68 }, { s: 1 }]), D(1200)),
        this.anim('scarfTails', frames(P.knot, [{ r: 0 }, { r: -16, offset: 0.3 }, { r: 10, offset: 0.6 }, { r: 0 }]), D(1200))
      ];
      for (var i = 0; i < 6; i++) {
        var dx = [-10, 10, -12, 12, -4, 4][i], dy = [-8, -8, 4, 4, -12, -12][i];
        list.push(this.anim('star' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.2 }) },
          { opacity: 1, transform: T(P.zero, { s: 1.1, x: dx * 0.6, y: dy * 0.6 }), offset: 0.4 },
          { opacity: 0, transform: T(P.zero, { s: 0.6, x: dx * 1.6, y: dy * 1.6, r: 40 }) }
        ], { duration: 900, delay: 120 + i * 70, easing: 'ease-out' }));
      }
      return list;
    },
    wave: function (rm) {
      if (rm) return;
      var up = [{ r: 0 }, { r: -150, offset: 0.2 }, { r: -128, offset: 0.34 }, { r: -156, offset: 0.48 }, { r: -130, offset: 0.62 }, { r: -152, offset: 0.76 }, { r: 0 }];
      return [
        this.anim('wingR', frames(P.wingR, up), { duration: 1800, easing: SWING }),
        this.anim('primR', frames(P.primR, [{ r: 0 }, { r: -14, offset: 0.2 }, { r: -6, offset: 0.48 }, { r: -14, offset: 0.76 }, { r: 0 }]), { duration: 1800, easing: SWING }),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: -5, offset: 0.2 }, { r: -5, offset: 0.8 }, { r: 0 }]), D(1800)),
        this.anim('lowL', frames(P.lowL, [{ sy: SMILE }, { sy: 0.32, offset: 0.2 }, { sy: 0.32, offset: 0.8 }, { sy: SMILE }]), D(1800)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.32, offset: 0.2 }, { sy: 0.32, offset: 0.8 }, { sy: SMILE }]), D(1800))
      ];
    },
    oops: function (rm) {
      if (rm) return;
      var shake = [{ r: 0 }, { r: -11, offset: 0.14 }, { r: 9, offset: 0.3 }, { r: -7, offset: 0.46 }, { r: 5, offset: 0.62 }, { r: -2, offset: 0.8 }, { r: 0 }];
      return [
        this.anim('headAct', frames(P.neck, shake), D(800)),
        this.anim('crest', frames(P.crest, [{ s: 1 }, { s: 1.14, r: -6, offset: 0.2 }, { s: 0.96, r: 4, offset: 0.45 }, { s: 1.06, r: -2, offset: 0.7 }, { s: 1 }]), D(800)),
        this.anim('pupilL', frames(P.eyeL, [{ s: 1 }, { s: 0.7, offset: 0.2 }, { s: 0.7, offset: 0.8 }, { s: 1 }]), D(800)),
        this.anim('pupilR', frames(P.eyeR, [{ s: 1 }, { s: 0.7, offset: 0.2 }, { s: 0.7, offset: 0.8 }, { s: 1 }]), D(800)),
        this.anim('browL', frames(P.browL, [{ r: 0 }, { r: -12, y: -3, offset: 0.2 }, { r: -12, y: -3, offset: 0.8 }, { r: 0 }]), D(800)),
        this.anim('browR', frames(P.browR, [{ r: 0 }, { r: 12, y: -3, offset: 0.2 }, { r: 12, y: -3, offset: 0.8 }, { r: 0 }]), D(800)),
        this.anim('bodyLoop', frames(P.body, [{ s: 1 }, { s: 1.035, offset: 0.25 }, { s: 1 }]), D(800))
      ];
    },
    surprise: function (rm) {
      if (rm) return;
      return [
        this.anim('crest', frames(P.crest, [{ y: 0 }, { y: -9, s: 1.12, offset: 0.25 }, { y: -6, s: 1.08, offset: 0.7 }, { y: 0 }]), D(900)),
        this.anim('browL', frames(P.browL, [{ y: 0 }, { y: -7, offset: 0.2 }, { y: -7, offset: 0.75 }, { y: 0 }]), D(900)),
        this.anim('browR', frames(P.browR, [{ y: 0 }, { y: -7, offset: 0.2 }, { y: -7, offset: 0.75 }, { y: 0 }]), D(900)),
        this.anim('pupilL', frames(P.eyeL, [{ s: 1 }, { s: 0.62, offset: 0.2 }, { s: 0.62, offset: 0.75 }, { s: 1 }]), D(900)),
        this.anim('lowL', frames(P.lowL, [{ sy: SMILE }, { sy: 0.001, offset: 0.15 }, { sy: 0.001, offset: 0.8 }, { sy: SMILE }]), D(900)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.001, offset: 0.15 }, { sy: 0.001, offset: 0.8 }, { sy: SMILE }]), D(900)),
        this.anim('pupilR', frames(P.eyeR, [{ s: 1 }, { s: 0.62, offset: 0.2 }, { s: 0.62, offset: 0.75 }, { s: 1 }]), D(900)),
        this.anim('beakLow', frames(P.beakLow, [{ y: 0 }, { y: 12, offset: 0.2 }, { y: 12, offset: 0.7 }, { y: 0 }]), D(900)),
        this.anim('mouth', [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], D(900)),
        this.anim('rigFront', frames(P.rig, [{ y: 0 }, { y: -10, offset: 0.22 }, { y: 0, sy: 0.97, offset: 0.45 }, { y: 0 }]), D(900)),
        this.anim('rigBack', frames(P.rig, [{ y: 0 }, { y: -10, offset: 0.22 }, { y: 0, sy: 0.97, offset: 0.45 }, { y: 0 }]), D(900))
      ];
    },
    nod: function (rm) {
      if (rm) return;
      return [
        this.anim('headAct', frames(P.neck, [{ y: 0, r: 0 }, { y: 5, r: 2, offset: 0.25 }, { y: -1, offset: 0.5 }, { y: 4, r: 1.5, offset: 0.72 }, { y: 0, r: 0 }]), D(760)),
        this.anim('lowL', frames(P.lowL, [{ sy: SMILE }, { sy: 0.3, offset: 0.2 }, { sy: 0.3, offset: 0.8 }, { sy: SMILE }]), D(760)),
        this.anim('lowR', frames(P.lowR, [{ sy: SMILE }, { sy: 0.3, offset: 0.2 }, { sy: 0.3, offset: 0.8 }, { sy: SMILE }]), D(760))
      ];
    },
    spin: function (rm) {
      if (rm) return;
      var k = [{ r: 0, y: 0 }, { r: 0, y: -6, sy: 0.96, offset: 0.12 }, { r: 180, y: -34, offset: 0.5 }, { r: 360, y: 0, sy: 0.95, offset: 0.86 }, { r: 360, y: 0 }];
      var o = { duration: 1050, easing: 'cubic-bezier(.4,0,.3,1)' };
      return [
        this.anim('rigFront', frames(P.spin, k), o),
        this.anim('rigBack', frames(P.spin, k), o),
        this.anim('wingL', frames(P.wingL, [{ r: 0 }, { r: 40, offset: 0.4 }, { r: 0 }]), o),
        this.anim('wingR', frames(P.wingR, [{ r: 0 }, { r: -40, offset: 0.4 }, { r: 0 }]), o),
        this.anim('shadow', frames([180, 392], [{ s: 1 }, { s: 0.7, offset: 0.5 }, { s: 1 }]), o)
      ];
    },
    lookAround: function (rm) {
      if (rm) return;
      var k = [{ x: 0 }, { x: -4.5, offset: 0.15 }, { x: -4.5, offset: 0.42 }, { x: 4.5, offset: 0.58 }, { x: 4.5, offset: 0.85 }, { x: 0 }];
      return [
        this.anim('lookL', frames(P.zero, k), D(2400)),
        this.anim('lookR', frames(P.zero, k), D(2400)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: -5, offset: 0.15 }, { r: -5, offset: 0.42 }, { r: 5, offset: 0.58 }, { r: 5, offset: 0.85 }, { r: 0 }]), D(2400))
      ];
    },
    tilt: function (rm) {
      if (rm) return;
      return [this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: 8, x: 3, offset: 0.25 }, { r: 8, x: 3, offset: 0.7 }, { r: 0 }]), D(1800))];
    },
    ruffle: function (rm) {
      if (rm) return;
      return [
        this.anim('crest', frames(P.crest, [{ r: 0 }, { r: -5, s: 1.05, offset: 0.25 }, { r: 4, offset: 0.5 }, { r: -2, offset: 0.75 }, { r: 0 }]), D(560)),
        this.anim('bodyLoop', frames(P.body, [{ s: 1 }, { sx: 1.03, sy: 1.02, offset: 0.3 }, { sx: 0.99, offset: 0.6 }, { s: 1 }]), D(560)),
        this.anim('tail', frames(P.tail, [{ r: 0 }, { r: 7, offset: 0.3 }, { r: -5, offset: 0.6 }, { r: 0 }]), D(560))
      ];
    },
    stretch: function (rm) {
      if (rm) return;
      var self = this;
      setTimeout(function () { self.play('blink'); }, 900);
      setTimeout(function () { self.play('blink'); }, 1150);
      return [
        this.anim('wingL', frames(P.wingL, [{ r: 0 }, { r: 48, offset: 0.35 }, { r: 52, offset: 0.6 }, { r: 0 }]), D(1100)),
        this.anim('wingR', frames(P.wingR, [{ r: 0 }, { r: -48, offset: 0.35 }, { r: -52, offset: 0.6 }, { r: 0 }]), D(1100)),
        this.anim('rigFront', frames(P.rig, [{ s: 1 }, { sy: 1.05, sx: 0.98, offset: 0.4 }, { s: 1 }]), D(1100)),
        this.anim('rigBack', frames(P.rig, [{ s: 1 }, { sy: 1.05, sx: 0.98, offset: 0.4 }, { s: 1 }]), D(1100)),
        this.anim('beakLow', frames(P.beakLow, [{ y: 0 }, { y: 14, offset: 0.4 }, { y: 0 }]), D(1100)),
        this.anim('mouth', [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], D(1100))
      ];
    },

    // ── Reactions to answers (the page picks one from the answer's topic) ──

    // Not found: an apologetic shrug. Wings lift out, brows go worried, a sheepish
    // smile, a little sweat drop and a question mark.
    shrug: function (rm) {
      var worried = [{ r: 0, y: 0 }, { r: -14, y: -2, offset: 0.15 }, { r: -14, y: -2, offset: 0.85 }, { r: 0, y: 0 }];
      if (rm) {
        return [this.anim('browL', frames(P.browL, [{ r: -14, y: -2 }, { r: -14, y: -2 }]), { duration: 1800 }),
                this.anim('browR', frames(P.browR, [{ r: 14, y: -2 }, { r: 14, y: -2 }]), { duration: 1800 })];
      }
      var up = [{ r: 0 }, { r: 34, offset: 0.2 }, { r: 29, offset: 0.45 }, { r: 34, offset: 0.7 }, { r: 0 }];
      var fan = [{ r: 0 }, { r: 14, offset: 0.2 }, { r: 14, offset: 0.7 }, { r: 0 }];
      var sheepish = [{ sy: SMILE }, { sy: 0.34, offset: 0.2 }, { sy: 0.34, offset: 0.8 }, { sy: SMILE }];
      var bob = [{ y: 0 }, { y: -5, sy: 1.01, offset: 0.2 }, { y: 0, offset: 0.4 }, { y: 0 }];
      return [
        this.anim('wingL', frames(P.wingL, up), D(2200)),
        this.anim('wingR', frames(P.wingR, neg(up)), D(2200)),
        this.anim('primL', frames(P.primL, fan), D(2200)),
        this.anim('primR', frames(P.primR, neg(fan)), D(2200)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: -9, x: -2, offset: 0.2 }, { r: -9, x: -2, offset: 0.8 }, { r: 0 }]), D(2200)),
        this.anim('browL', frames(P.browL, worried), D(2200)),
        this.anim('browR', frames(P.browR, neg(worried)), D(2200)),
        this.anim('lowL', frames(P.lowL, sheepish), D(2200)),
        this.anim('lowR', frames(P.lowR, sheepish), D(2200)),
        this.anim('rigFront', frames(P.rig, bob), D(2200)),
        this.anim('rigBack', frames(P.rig, bob), D(2200)),
        this.anim('sweat', [
          { opacity: 0, transform: T(P.zero, { y: -6, s: 0.6 }) }, { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.25 },
          { opacity: 1, transform: T(P.zero, { y: 9 }), offset: 0.75 }, { opacity: 0, transform: T(P.zero, { y: 15, s: 0.9 }) }
        ], { duration: 2000, delay: 200, easing: 'ease-in' }),
        this.anim('qmark', [
          { opacity: 0, transform: T(P.zero, { s: 0.3, r: -20 }) }, { opacity: 1, transform: T(P.zero, { s: 1.15, r: 8 }), offset: 0.2 },
          { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.35 }, { opacity: 1, transform: T(P.zero, { s: 1, r: -4 }), offset: 0.8 },
          { opacity: 0, transform: T(P.zero, { s: 0.8, y: -8 }) }
        ], { duration: 2000, delay: 150, easing: EASE })
      ];
    },

    // Events and sports: both wings up, a double hop, a cheer and confetti.
    celebrate: function (rm) {
      if (rm) return ACTIONS.happy.call(this, true);
      var up = [{ r: 0 }, { r: 150, offset: 0.18 }, { r: 128, offset: 0.32 }, { r: 152, offset: 0.46 }, { r: 130, offset: 0.6 }, { r: 150, offset: 0.74 }, { r: 0 }];
      var hop = [{ y: 0 }, { y: -26, sy: 1.04, sx: 0.97, offset: 0.2 }, { y: 0, sy: 0.92, sx: 1.05, offset: 0.36 },
                 { y: -18, sy: 1.03, offset: 0.52 }, { y: 0, sy: 0.95, sx: 1.03, offset: 0.68 }, { y: 0 }];
      var cheer = [{ sy: SMILE }, { sy: 0.58, offset: 0.12 }, { sy: 0.58, offset: 0.88 }, { sy: SMILE }];
      var list = [
        this.anim('wingL', frames(P.wingL, up), { duration: 2400, easing: SWING }),
        this.anim('wingR', frames(P.wingR, neg(up)), { duration: 2400, easing: SWING }),
        this.anim('rigFront', frames(P.rig, hop), D(1500)),
        this.anim('rigBack', frames(P.rig, hop), D(1500)),
        this.anim('shadow', frames([180, 392], [{ s: 1 }, { s: 0.76, offset: 0.2 }, { s: 1.04, offset: 0.36 }, { s: 0.84, offset: 0.52 }, { s: 1 }]), D(1500)),
        this.anim('lowL', frames(P.lowL, cheer), D(2400)),
        this.anim('lowR', frames(P.lowR, cheer), D(2400)),
        this.anim('beakLow', frames(P.beakLow, [{ y: 0 }, { y: 11, offset: 0.15 }, { y: 11, offset: 0.7 }, { y: 0 }]), D(2400)),
        this.anim('mouth', [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], D(2400)),
        this.anim('crest', frames(P.crest, [{ s: 1 }, { s: 1.15, r: -5, offset: 0.2 }, { s: 1.08, r: 4, offset: 0.5 }, { s: 1 }]), D(2400))
      ];
      for (var i = 0; i < CONFETTI.length; i++) {
        var c = CONFETTI[i];
        list.push(this.anim('conf' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.3 }) },
          { opacity: 1, transform: T(P.zero, { x: c[0], y: c[1], r: c[2] * 0.5 }), offset: 0.3 },
          { opacity: 1, transform: T(P.zero, { x: c[0] * 1.22, y: c[1] + 72, r: c[2] }), offset: 0.85 },
          { opacity: 0, transform: T(P.zero, { x: c[0] * 1.3, y: c[1] + 92, r: c[2] * 1.2 }) }
        ], { duration: 1900, delay: 120 + (i % 4) * 60, easing: 'cubic-bezier(.2,.6,.4,1)' }));
      }
      return list;
    },

    // Wellbeing: calm and caring, never bouncy. A slow tilt, soft smiling eyes,
    // wings drawn in, and a heart that glows on his chest.
    caring: function (rm) {
      var soft = [{ sy: SMILE }, { sy: 0.42, offset: 0.2 }, { sy: 0.42, offset: 0.85 }, { sy: SMILE }];
      if (rm) {
        return [this.anim('lowL', frames(P.lowL, [{ sy: 0.42 }, { sy: 0.42 }]), { duration: 2600 }),
                this.anim('lowR', frames(P.lowR, [{ sy: 0.42 }, { sy: 0.42 }]), { duration: 2600 })];
      }
      var lid = [{ sy: 0.001 }, { sy: 0.3, offset: 0.2 }, { sy: 0.3, offset: 0.85 }, { sy: 0.001 }];
      var slow = { duration: 3000, easing: SWING };
      return [
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: 9, x: 3, offset: 0.25 }, { r: 9, x: 3, offset: 0.8 }, { r: 0 }]), slow),
        this.anim('lowL', frames(P.lowL, soft), slow),
        this.anim('lowR', frames(P.lowR, soft), slow),
        this.anim('lidL', frames(P.lidL, lid), slow),
        this.anim('lidR', frames(P.lidR, lid), slow),
        this.anim('blush', frames(P.blush, [{ s: 1 }, { s: 1.2, offset: 0.3 }, { s: 1.2, offset: 0.8 }, { s: 1 }]), slow),
        this.anim('wingL', frames(P.wingL, [{ r: 0 }, { r: -7, offset: 0.3 }, { r: -7, offset: 0.8 }, { r: 0 }]), slow),
        this.anim('wingR', frames(P.wingR, [{ r: 0 }, { r: 7, offset: 0.3 }, { r: 7, offset: 0.8 }, { r: 0 }]), slow),
        this.anim('care', [
          { opacity: 0, transform: T(P.zero, { s: 0.5, y: 8 }) }, { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.3 },
          { opacity: 1, transform: T(P.zero, { s: 1.06, y: -10 }), offset: 0.75 }, { opacity: 0, transform: T(P.zero, { s: 1.1, y: -22 }) }
        ], { duration: 2800, delay: 200, easing: 'ease-out' })
      ];
    },

    // Lunch: an apple appears, chomp chomp, happy squint and a wiggle.
    yum: function (rm) {
      if (rm) return ACTIONS.happy.call(this, true);
      var chomp = [{ y: 0 }, { y: 12, offset: 0.12 }, { y: 0, offset: 0.22 }, { y: 12, offset: 0.32 }, { y: 0, offset: 0.42 },
                   { y: 9, offset: 0.52 }, { y: 0, offset: 0.62 }, { y: 0 }];
      var eyes = [{ sy: SMILE }, { sy: 0.6, offset: 0.12 }, { sy: 0.6, offset: 0.88 }, { sy: SMILE }];
      var list = [
        this.anim('apple', [
          { opacity: 0, transform: T(P.zero, { s: 0.4, y: 8 }) }, { opacity: 1, transform: T(P.zero, { s: 1.12 }), offset: 0.1 },
          { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.18 }, { opacity: 1, transform: T(P.zero, { s: 0.72, x: -14 }), offset: 0.32 },
          { opacity: 1, transform: T(P.zero, { s: 0.38, x: -24 }), offset: 0.46 }, { opacity: 0, transform: T(P.zero, { s: 0.05, x: -30 }), offset: 0.6 },
          { opacity: 0, transform: T(P.zero, { s: 0.05, x: -30 }) }
        ], D(2300)),
        this.anim('beakLow', frames(P.beakLow, chomp), D(2300)),
        this.anim('mouth', [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0, offset: 0.22 }, { opacity: 1, offset: 0.32 },
                            { opacity: 0, offset: 0.42 }, { opacity: 0.8, offset: 0.52 }, { opacity: 0, offset: 0.62 }, { opacity: 0 }], D(2300)),
        this.anim('lowL', frames(P.lowL, eyes), D(2300)),
        this.anim('lowR', frames(P.lowR, eyes), D(2300)),
        this.anim('blush', frames(P.blush, [{ s: 1 }, { s: 1.24, offset: 0.62 }, { s: 1.16, offset: 0.9 }, { s: 1 }]), D(2300)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: 0, offset: 0.62 }, { r: 5, offset: 0.72 }, { r: -5, offset: 0.82 }, { r: 3, offset: 0.92 }, { r: 0 }]), D(2300)),
        this.anim('bodyLoop', frames(P.body, [{ s: 1 }, { s: 1, offset: 0.62 }, { sx: 1.04, sy: 0.98, offset: 0.76 }, { s: 1 }]), D(2300))
      ];
      for (var i = 0; i < 2; i++) {
        list.push(this.anim('star' + (i + 2), [
          { opacity: 0, transform: T(P.zero, { s: 0.2 }) }, { opacity: 1, transform: T(P.zero, { s: 1.1 }), offset: 0.4 },
          { opacity: 0, transform: T(P.zero, { s: 0.6, r: 40 }) }
        ], { duration: 800, delay: 1450 + i * 120, easing: 'ease-out' }));
      }
      return list;
    },

    // Dress code: chest out, chin up, a scarf flick and a gleam on the knot.
    proud: function (rm) {
      if (rm) return;
      // A pleased squint (not sleepy lids): upper lids a little down, smile lids well up.
      var lid = [{ sy: 0.001 }, { sy: 0.26, offset: 0.2 }, { sy: 0.26, offset: 0.8 }, { sy: 0.001 }];
      var smile = [{ sy: SMILE }, { sy: 0.52, offset: 0.2 }, { sy: 0.52, offset: 0.8 }, { sy: SMILE }];
      return [
        this.anim('bodyLoop', frames(P.body, [{ s: 1 }, { sx: 1.06, sy: 1.04, offset: 0.25 }, { sx: 1.06, sy: 1.04, offset: 0.8 }, { s: 1 }]), D(2400)),
        this.anim('headAct', frames(P.neck, [{ r: 0, y: 0 }, { r: -6, y: -8, offset: 0.25 }, { r: -6, y: -8, offset: 0.8 }, { r: 0, y: 0 }]), D(2400)),
        this.anim('lidL', frames(P.lidL, lid), D(2400)),
        this.anim('lidR', frames(P.lidR, lid), D(2400)),
        this.anim('lowL', frames(P.lowL, smile), D(2400)),
        this.anim('lowR', frames(P.lowR, smile), D(2400)),
        this.anim('wingR', frames(P.wingR, [{ r: 0 }, { r: 24, offset: 0.2 }, { r: 24, offset: 0.38 }, { r: 0, offset: 0.55 }, { r: 0 }]), D(2400)),
        this.anim('scarfTails', frames(P.knot, [{ r: 0 }, { r: -18, offset: 0.3 }, { r: 12, offset: 0.5 }, { r: -6, offset: 0.7 }, { r: 0 }]), D(2400)),
        this.anim('crest', frames(P.crest, [{ s: 1 }, { s: 1.12, offset: 0.3 }, { s: 1.12, offset: 0.8 }, { s: 1 }]), D(2400)),
        this.anim('gleam', [
          { opacity: 0, transform: T(P.zero, { s: 0.2 }) }, { opacity: 0, transform: T(P.zero, { s: 0.2 }), offset: 0.4 },
          { opacity: 1, transform: T(P.zero, { s: 1.25, r: 45 }), offset: 0.55 }, { opacity: 0, transform: T(P.zero, { s: 0.3, r: 90 }), offset: 0.72 },
          { opacity: 0, transform: T(P.zero, { s: 0.3 }) }
        ], D(2400))
      ];
    },

    // Academics: "aha!" A lightbulb pops above his head, one wing goes up.
    aha: function (rm) {
      if (rm) return;
      var up = [{ r: 0 }, { r: -118, offset: 0.2 }, { r: -110, offset: 0.4 }, { r: -118, offset: 0.6 }, { r: -114, offset: 0.78 }, { r: 0 }];
      var bright = [{ s: 1 }, { s: 1.15, offset: 0.15 }, { s: 1.15, offset: 0.8 }, { s: 1 }];
      var browsUp = [{ y: 0 }, { y: -6, offset: 0.15 }, { y: -6, offset: 0.8 }, { y: 0 }];
      var smile = [{ sy: SMILE }, { sy: 0.4, offset: 0.2 }, { sy: 0.4, offset: 0.8 }, { sy: SMILE }];
      return [
        this.anim('bulb', [
          { opacity: 0, transform: T(P.zero, { s: 0.2, y: 10 }) }, { opacity: 1, transform: T(P.zero, { s: 1.18 }), offset: 0.16 },
          { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.26 }, { opacity: 1, transform: T(P.zero, { s: 1.06 }), offset: 0.5 },
          { opacity: 1, transform: T(P.zero, { s: 1 }), offset: 0.78 }, { opacity: 0, transform: T(P.zero, { s: 0.9, y: -6 }) }
        ], D(2300)),
        this.anim('bulbGlow', [{ opacity: 0 }, { opacity: 0, offset: 0.16 }, { opacity: 1, offset: 0.24 }, { opacity: 0.35, offset: 0.4 },
                               { opacity: 1, offset: 0.56 }, { opacity: 0.35, offset: 0.72 }, { opacity: 0 }], D(2300)),
        this.anim('wingR', frames(P.wingR, up), { duration: 2300, easing: SWING }),
        this.anim('pupilL', frames(P.eyeL, bright), D(2300)),
        this.anim('pupilR', frames(P.eyeR, bright), D(2300)),
        this.anim('browL', frames(P.browL, browsUp), D(2300)),
        this.anim('browR', frames(P.browR, browsUp), D(2300)),
        this.anim('lowL', frames(P.lowL, smile), D(2300)),
        this.anim('lowR', frames(P.lowR, smile), D(2300)),
        this.anim('crest', frames(P.crest, [{ y: 0 }, { y: -7, s: 1.1, offset: 0.18 }, { y: -4, s: 1.05, offset: 0.7 }, { y: 0 }]), D(2300)),
        this.anim('headAct', frames(P.neck, [{ y: 0 }, { y: -4, offset: 0.15 }, { y: 3, r: 2, offset: 0.55 }, { y: -1, offset: 0.7 }, { y: 0 }]), D(2300))
      ];
    },

    // Enrollment: wings open wide like a big hug, a little hop, sparkles.
    welcome: function (rm) {
      if (rm) return ACTIONS.happy.call(this, true);
      var open = [{ r: 0 }, { r: 72, offset: 0.2 }, { r: 64, offset: 0.4 }, { r: 72, offset: 0.6 }, { r: 66, offset: 0.8 }, { r: 0 }];
      var fan = [{ r: 0 }, { r: 18, offset: 0.2 }, { r: 18, offset: 0.8 }, { r: 0 }];
      var eyes = [{ sy: SMILE }, { sy: 0.55, offset: 0.15 }, { sy: 0.55, offset: 0.85 }, { sy: SMILE }];
      var hop = [{ y: 0 }, { y: -10, offset: 0.2 }, { y: 0, sy: 0.97, offset: 0.36 }, { y: 0 }];
      var list = [
        this.anim('wingL', frames(P.wingL, open), { duration: 2400, easing: SWING }),
        this.anim('wingR', frames(P.wingR, neg(open)), { duration: 2400, easing: SWING }),
        this.anim('primL', frames(P.primL, fan), D(2400)),
        this.anim('primR', frames(P.primR, neg(fan)), D(2400)),
        this.anim('lowL', frames(P.lowL, eyes), D(2400)),
        this.anim('lowR', frames(P.lowR, eyes), D(2400)),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: -6, offset: 0.3 }, { r: 6, offset: 0.62 }, { r: 0 }]), { duration: 2400, easing: SWING }),
        this.anim('rigFront', frames(P.rig, hop), D(2400)),
        this.anim('rigBack', frames(P.rig, hop), D(2400)),
        this.anim('blush', frames(P.blush, [{ s: 1 }, { s: 1.15, offset: 0.3 }, { s: 1.15, offset: 0.8 }, { s: 1 }]), D(2400))
      ];
      for (var i = 0; i < 6; i++) {
        list.push(this.anim('star' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.2 }) }, { opacity: 1, transform: T(P.zero, { s: 1.15 }), offset: 0.4 },
          { opacity: 0, transform: T(P.zero, { s: 0.6, r: 45 }) }
        ], { duration: 1100, delay: 300 + i * 120, easing: 'ease-out' }));
      }
      return list;
    },

    // Clubs: a little dance from the feet up, with music notes.
    dance: function (rm) {
      if (rm) return;
      var o = { duration: 2600, easing: 'ease-in-out' };
      var sway = [{ r: 0 }, { r: -7, x: -4, offset: 0.125 }, { r: 7, x: 4, offset: 0.375 }, { r: -7, x: -4, offset: 0.625 }, { r: 7, x: 4, offset: 0.875 }, { r: 0 }];
      var wl = [{ r: 0 }, { r: 60, offset: 0.125 }, { r: 10, offset: 0.375 }, { r: 60, offset: 0.625 }, { r: 10, offset: 0.875 }, { r: 0 }];
      var wr = [{ r: 0 }, { r: -10, offset: 0.125 }, { r: -60, offset: 0.375 }, { r: -10, offset: 0.625 }, { r: -60, offset: 0.875 }, { r: 0 }];
      var eyes = [{ sy: SMILE }, { sy: 0.55, offset: 0.1 }, { sy: 0.55, offset: 0.9 }, { sy: SMILE }];
      var list = [
        this.anim('rigFront', frames(P.rig, sway), o),
        this.anim('rigBack', frames(P.rig, sway), o),
        this.anim('wingL', frames(P.wingL, wl), o),
        this.anim('wingR', frames(P.wingR, wr), o),
        this.anim('headAct', frames(P.neck, [{ r: 0 }, { r: 6, offset: 0.125 }, { r: -6, offset: 0.375 }, { r: 6, offset: 0.625 }, { r: -6, offset: 0.875 }, { r: 0 }]), o),
        this.anim('lowL', frames(P.lowL, eyes), o),
        this.anim('lowR', frames(P.lowR, eyes), o),
        this.anim('beakLow', frames(P.beakLow, [{ y: 0 }, { y: 7, offset: 0.12 }, { y: 7, offset: 0.88 }, { y: 0 }]), o),
        this.anim('mouth', [{ opacity: 0 }, { opacity: 0.9, offset: 0.12 }, { opacity: 0.9, offset: 0.88 }, { opacity: 0 }], o)
      ];
      for (var i = 0; i < 2; i++) {
        list.push(this.anim('note' + i, [
          { opacity: 0, transform: T(P.zero, { s: 0.5 }) },
          { opacity: 1, transform: T(P.zero, { s: 1, y: -10, x: i ? 6 : -6, r: i ? 10 : -10 }), offset: 0.3 },
          { opacity: 0, transform: T(P.zero, { s: 1.1, y: -40, x: i ? 16 : -16, r: i ? 20 : -20 }) }
        ], { duration: 1600, delay: 200 + i * 700, easing: 'ease-out' }));
      }
      return list;
    }
  };

  // ── Idle life: blinks, glances, naps ──
  Thunder.prototype.schedule = function () {
    var self = this;
    this.unschedule();
    if (this.rm || this.paused || this.destroyed) return;
    (function blink() {
      self._blinkT = setTimeout(function () {
        if (!self.busy) { self.play('blink'); if (Math.random() < 0.18) setTimeout(function () { self.play('blink'); }, 260); }
        blink();
      }, rand(2200, 6000));
    })();
    (function idle() {
      self._idleT = setTimeout(function () {
        if (self.idleActions && self.mood === 'idle' && !self.busy) {
          var pick = ['lookAround', 'tilt', 'ruffle', 'lookAround'][Math.floor(Math.random() * 4)];
          self.play(pick);
        }
        idle();
      }, rand(7000, 14000));
    })();
    this._sleepT = setInterval(function () {
      if (self.sleepAfter && self.mood === 'idle' && Date.now() - self.lastPoke > self.sleepAfter) self.setMood('sleepy');
    }, 4000);
  };
  Thunder.prototype.unschedule = function () {
    clearTimeout(this._blinkT); clearTimeout(this._idleT); clearInterval(this._sleepT);
  };

  Thunder.prototype.poke = function () {
    this.lastPoke = Date.now();
    if (this.mood === 'sleepy') { this.setMood('idle'); this.play('stretch'); }
    return this;
  };

  // ── Eyes follow the pointer (desktop) ──
  Thunder.prototype.followPointer = function (on) {
    var self = this;
    if (this._onMove) { global.removeEventListener('pointermove', this._onMove); this._onMove = null; }
    this.setFollow(0, 0);
    if (!on || this.rm) return this;
    var raf = 0, px = 0, py = 0;
    this._onMove = function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (self.mood === 'thinking' || self.mood === 'sleepy') { self.setFollow(0, 0); return; }
        var b = self.svg.getBoundingClientRect();
        var cx = b.left + b.width * 0.5, cy = b.top + b.height * (self.size === 'hero' ? 0.29 : 0.5);
        var dx = px - cx, dy = py - cy, d = Math.sqrt(dx * dx + dy * dy) || 1, k = Math.min(1, d / 260) * 4.2;
        self.setFollow(dx / d * k, dy / d * k);
      });
    };
    global.addEventListener('pointermove', this._onMove, { passive: true });
    return this;
  };
  Thunder.prototype.setFollow = function (x, y) {
    var t = 'translate(' + r1(x) + 'px,' + r1(y) + 'px)';
    if (this.parts.followL) this.parts.followL.style.transform = t;
    if (this.parts.followR) this.parts.followR.style.transform = t;
  };

  // ── Pause / resume / freeze / destroy ──
  Thunder.prototype.allAnims = function () {
    return this.svg.getAnimations ? this.svg.getAnimations({ subtree: true }) : [];
  };
  Thunder.prototype.pause = function () {
    if (this.paused) return this;
    this.paused = true;
    this.unschedule();
    this.allAnims().forEach(function (a) { a.pause(); });
    return this;
  };
  Thunder.prototype.resume = function () {
    if (!this.paused) return this;
    this.paused = false;
    this.allAnims().forEach(function (a) { a.play(); });
    this.schedule();
    return this;
  };
  // Freeze every running animation at time t (ms). Used to render stills and GIF frames.
  Thunder.prototype.freeze = function (t) {
    this.unschedule();
    this.paused = true;
    this.allAnims().forEach(function (a) { a.pause(); a.currentTime = t; });
    return this;
  };
  Thunder.prototype.destroy = function () {
    this.destroyed = true;
    this.unschedule();
    this.followPointer(false);
    document.removeEventListener('visibilitychange', this._onVis);
    if (this._io) this._io.disconnect();
    this.allAnims().forEach(function (a) { a.cancel(); });
    this.el.innerHTML = '';
  };

  global.ThunderMascot = {
    create: function (el, opts) { return new Thunder(el, opts); },
    // Static head-and-scarf portrait for small avatars (no animation).
    avatar: function (label) {
      injectStyle();
      return build('tha' + (++uidCount), { viewBox: VIEWBOX.avatar, label: label, decorative: !label });
    },
    moods: MOODS.slice(),
    actions: Object.keys(ACTIONS)
  };
})(window);
