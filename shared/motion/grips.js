'use strict';
// Desenhos de como segurar o celular, usados no celular e na TV (Chrome 47: ES5 puro). MotionGrips('club') → svg.
(function () {
  var INK = '#0f0f14', TV = '<rect x="22" y="6" width="56" height="30" fill="#3db4f2" stroke="' + INK + '" stroke-width="4"/>';
  function PHONE(x, y, a) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"><rect x="-13" y="-25" width="26" height="50" rx="5" fill="#ffce1f" stroke="' + INK + '" stroke-width="4"/><path d="M-4 -19h8" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/></g>'; }
  function ARROW(d) { return '<path d="' + d + '" fill="none" stroke="#f0443a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function HAND(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="11" fill="#fff" stroke="' + INK + '" stroke-width="4"/>'; }
  var GRIPS = {
    remote: TV + PHONE(50, 66, 0) + HAND(50, 86) + ARROW('M22 70a30 30 0 0 1 6 -16M78 70a30 30 0 0 0 -6 -16'),
    ball: TV + PHONE(50, 66, 0) + HAND(50, 86) + ARROW('M82 88V54M74 62l8 -9 8 9'),
    club: HAND(50, 20) + PHONE(50, 46, 180) + ARROW('M14 56a40 40 0 0 0 72 0M88 68l-2 -13 -12 4'),
    racket: PHONE(50, 40, 20) + HAND(42, 64) + ARROW('M12 84h70M72 75l11 9 -11 9'),
    bat: PHONE(58, 34, 25) + HAND(48, 58) + HAND(43, 74) + ARROW('M12 90h70M72 82l11 8 -11 8'),
    flat: '<g transform="translate(50 50) rotate(90)"><rect x="-16" y="-32" width="32" height="64" rx="5" fill="#ffce1f" stroke="#0f0f14" stroke-width="4"/></g>' + ARROW('M10 24q-6 26 0 52M4 68l6 9 8 -7M90 24q6 26 0 52M96 68l-6 9 -8 -7'),
    fists: PHONE(34, 46, 0) + HAND(34, 56) + ARROW('M56 50h34M80 40l11 10 -11 10'),
    bow: TV + PHONE(50, 66, 0) + HAND(50, 86) + ARROW('M82 50v36M74 78l8 9 8 -9'),
    rod: PHONE(60, 38, 30) + HAND(48, 60) + ARROW('M20 80q6 -52 44 -66M52 10l13 3 -5 12'),
    sword: PHONE(50, 40, 0) + HAND(50, 62) + ARROW('M14 86L86 86M76 78l11 8 -11 8M24 78l-11 8 11 8'),
  };
  window.MotionGrips = function (k) { return '<svg viewBox="0 0 100 100" aria-hidden="true">' + (GRIPS[k] || GRIPS.remote) + '</svg>'; };
})();
