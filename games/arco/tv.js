'use strict';
// Arco e flecha na TV: vê-se por trás do arco. Só desenho; as regras ficam em ./sim.js.
(function () {
  var INK = '#0f0f14', SX = 0.84, SY = 0.78, BAL = ['#f0443a', '#3db4f2', '#ffce1f', '#ff7ac0'];
  var RINGS = ['#ffce1f', '#ffce1f', '#f0443a', '#f0443a', '#3db4f2', '#3db4f2', '#2a2a33', '#2a2a33', '#f1f0ea', '#f1f0ea'];
  // desenha em metros (y para baixo) a partir de um ponto do mundo
  function at(K, x, y, z, fn) { var p = K.p(x, y, z), c = K.ctx; if (p.d < 0.4) return; c.save(); c.translate(p.x, p.y); c.scale(p.s, p.s); c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; fn(c, p.s); c.restore(); }
  function shape(c, pts, fill, lw) { var i; c.beginPath(); for (i = 0; i < pts.length; i += 2) c[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); c.closePath(); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.stroke(); } }
  function dot(c, x, y, r, fill, lw) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.stroke(); } }
  function box(K, x, y, w, h, fill, lw) { var c = K.ctx; c.fillStyle = INK; c.fillRect(x + 5, y + 5, w, h); c.fillStyle = fill; c.fillRect(x, y, w, h); c.lineWidth = lw || 3; c.strokeStyle = INK; c.strokeRect(x, y, w, h); }

  // ---------- cenários ----------
  function hills(K, z, base, amp, col, seed, half) { var pts = [[-half, -2, z]], i; for (i = 0; i <= 16; i++) pts.push([-half + i * half / 8, base + Math.sin(i * 0.9 + seed) * amp + Math.sin(i * 2.3 + seed) * amp * 0.35, z]); pts.push([half, -2, z]); K.poly(pts, col, INK, 3); }
  function tree(K, x, z, h, col, lean) {
    at(K, x, 0, z, function (c) { var l = (lean || 0) * h; c.lineWidth = 0.05 * h; shape(c, [-0.07 * h, 0, 0.07 * h, 0, l * 0.5 + 0.05 * h, -0.5 * h, l * 0.5 - 0.05 * h, -0.5 * h], '#8a5a34', 0.03 * h); dot(c, l * 0.6 - 0.17 * h, -0.55 * h, 0.2 * h, col, 0.03 * h); dot(c, l * 0.6 + 0.18 * h, -0.57 * h, 0.2 * h, col, 0.03 * h); dot(c, l, -0.78 * h, 0.23 * h, col, 0.03 * h); dot(c, l * 0.7, -0.6 * h, 0.2 * h, col); });
  }
  function palm(K, x, z, h, lean) {
    at(K, x, 0, z, function (c) {
      var i, a, tx = lean * h * 0.6, k = Math.sin(K.time * 7 + x) * 0.08; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(tx * 0.1, -h * 0.6, tx, -h); c.lineWidth = 0.3; c.stroke(); c.lineWidth = 0.2; c.strokeStyle = '#b87a45'; c.stroke(); c.strokeStyle = INK;
      for (i = 0; i < 6; i++) { a = -2.9 + i * 0.5 + lean * 1.1 + k; var ex = tx + Math.cos(a) * 1.5 + lean * 1.1, ey = -h + Math.sin(a) * 1 + 0.35; c.beginPath(); c.moveTo(tx, -h); c.quadraticCurveTo((tx + ex) / 2, Math.min(-h, ey) - 0.35, ex, ey); c.quadraticCurveTo((tx + ex) / 2, Math.min(-h, ey) + 0.1, tx, -h); c.fillStyle = i % 2 ? '#2fae6b' : '#35d07f'; c.fill(); c.lineWidth = 0.06; c.stroke(); }
    });
  }
  function cloud(K, x, y, z, s, col) { at(K, x, y, z, function (c) { c.fillStyle = col; c.beginPath(); c.arc(-s, 0, s * 0.7, 0, 7); c.arc(0, -s * 0.4, s, 0, 7); c.arc(s * 1.1, 0, s * 0.75, 0, 7); c.fill(); c.fillRect(-s, 0, s * 2.1, s * 0.7); }); }
  function field(K, S) {
    if (K.three) { field3(K, S); return; }
    var i, z = S.tgt.z, t = K.time;
    K.sky('#8ed8ff', '#d8f3ff'); K.ground('#6fcf6a');
    for (i = 0; i < 4; i++) cloud(K, ((i * 23 + t * 0.6) % 90) - 45, 17 + i % 2 * 5, 85, 3 + i % 3, '#fff');
    hills(K, 80, 5, 2.6, '#7fd0a0', 1, 60); hills(K, 62, 2.6, 1.5, '#54b883', 3, 50);
    for (i = 0; i < 12; i++) K.floor(-30, 2 + i * 4, 30, 4 + i * 4, i % 2 ? '#7ddb72' : '#79d66f');
    K.floor(-2.2, 1, 2.2, z + 1.5, '#a9e88f'); for (i = 0; i < 9; i++) { var d = 12 + i * 4; if (d <= z + 0.1) { K.floor(-2.2, d - 0.04, 2.2, d + 0.04, '#fff'); } }
    for (i = 0; i < 9; i++) { tree(K, -9 - (i * 5 % 7) - i * 1.1, z + 20 - i * 2, 4.4 + i % 3, i % 2 ? '#35b870' : '#2f9f63'); tree(K, 9 + (i * 3 % 8) + i * 1.1, z + 20 - i * 2, 4.2 + (i + 1) % 3, i % 2 ? '#2f9f63' : '#35b870'); }
    for (i = -8; i < 8; i++) if (Math.abs(i + 0.5) > 1.6) { K.poly([[i * 2, 0.45, z + 5], [i * 2 + 2, 0.45, z + 5], [i * 2 + 2, 0.65, z + 5], [i * 2, 0.65, z + 5]], '#fff', INK, 2); K.box(i * 2, 0, z + 4.9, 0.2, 1, 0.1, '#fff', { lw: 2 }); }
    for (i = 0; i < 2; i++) { var s = i ? 1 : -1; K.box(s * 2.9, 0, z + 1.6, 1.5, 0.8, 0.9, '#f2c14e', { top: '#ffe08a', lw: 3 }); K.box(s * 2.7, 0.8, z + 1.6, 1.1, 0.7, 0.8, '#f2c14e', { top: '#ffe08a', lw: 3 }); flag(K, s * 3.9, z, s > 0 ? '#f0443a' : '#3db4f2', S.wind); }
  }
  function flag(K, x, z, col, wind) { at(K, x, 0, z, function (c) { var d = wind < 0 ? -1 : 1, k = Math.min(1, 0.25 + Math.abs(wind) * 0.35), i, q = [0, -2.5], t = K.time * 7; for (i = 1; i <= 4; i++) q.push(d * i * 0.32 * k, -2.5 + (1 - k) * i * 0.2 + Math.sin(t - i) * 0.06); for (i = 4; i >= 0; i--) q.push(d * i * 0.32 * k, -1.9 + (1 - k) * i * 0.2 + Math.sin(t - i) * 0.06); shape(c, q, col, 0.05); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -2.6); c.lineWidth = 0.1; c.stroke(); }); }
  function storm(K, S) {
    if (K.three) { storm3(K, S); return; }
    var i, z = S.tgt.z, t = K.time, w = S.wind, d = w < 0 ? -1 : 1, k = Math.min(1, Math.abs(w) / 14), x;
    K.sky('#6a5bb0', '#ffb38a'); K.ground('#ffe0a0');
    for (i = 0; i < 6; i++) { x = ((i * 19 + t * w * 0.5) % 100 + 100) % 100 - 50; cloud(K, x, 11 + i % 3 * 5, 85, 3.4 + i % 3, i % 2 ? '#8f7fd0' : '#b59be0'); }
    K.floor(-90, z + 14, 90, 85, '#3a86c8'); for (i = 0; i < 14; i++) { x = ((i * 13.7 + t * w * 0.35) % 70 + 70) % 70 - 35; K.floor(x, z + 16 + i * 2.6, x + 3.4, z + 16.3 + i * 2.6, '#a8dcff'); }
    K.floor(-90, z + 12.6, 90, z + 14.2, '#fff'); for (i = 0; i < 7; i++) K.floor(-30, 3 + i * 4, 30, 4.4 + i * 4, '#ffd68a');
    for (i = 0; i < 4; i++) { palm(K, -5.6 - i * 1.7, z + 9 - i * 2.6, 4.4 + i % 2, d * (0.15 + k * 0.6)); palm(K, 5.6 + i * 1.7, z + 8 - i * 2.6, 4 + i % 2, d * (0.15 + k * 0.6)); }
    // biruta
    at(K, 2.5 * -d, 0, z, function (c) { var j, a = (1 - k) * 0.7 + Math.sin(t * 9) * 0.05; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -2.75); c.lineWidth = 0.1; c.stroke(); c.translate(0, -2.6); c.scale(0.75, 0.75); c.scale(d, 1); c.rotate(a); for (j = 0; j < 5; j++) shape(c, [j * 0.36, -0.3 + j * 0.035, j * 0.36 + 0.36, -0.265 + j * 0.035, j * 0.36 + 0.36, 0.265 - j * 0.035, j * 0.36, 0.3 - j * 0.035], j % 2 ? '#fff' : '#f0443a', 0.05); });
  }
  function leaves(K, S) { var i, c = K.ctx, t = K.time, v = S.wind * 34; for (i = 0; i < 26; i++) { var sp = 0.6 + (i * 7 % 10) / 12, x = ((i * 167 + t * v * sp) % (K.W + 80) + K.W + 80) % (K.W + 80) - 40, y = K.H * (0.14 + (i * 53 % 70) / 100) + Math.sin(t * 3 + i) * 16; c.save(); c.translate(x, y); if (i % 3) { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-v * 0.09, 0, v * 0.18, 3); } else { c.rotate(t * 5 + i); K.ell(0, 0, 9, 4); c.fillStyle = i % 2 ? '#35d07f' : '#ff8a3d'; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); } c.restore(); } }
  function stall(K, S) {
    if (K.three) { stall3(K, S); return; }
    var i, t = K.time, x; K.sky('#241a55', '#3a2a80'); K.ground('#c98b4b');
    for (i = 0; i < 16; i++) { x = -8 + i; K.poly([[x, 0, 12.7], [x + 1, 0, 12.7], [x + 1, 5.6, 12.7], [x, 5.6, 12.7]], i % 2 ? '#3db4f2' : '#56c2f7', null); }
    for (i = 0; i < 14; i++) K.disc(-7 + i * 1.08, 1.75 + (i * 37 % 5) * 0.55, 12.68, 0.1, '#bfe8ff', null, 'z');
    shelfBox(K, 1.98, 11.35, '#ff8a3d'); shelfBox(K, 0.72, 11.35, '#f0443a');
    for (i = 0; i < 16; i++) { x = -8 + i; K.poly([[x, 4.9, 10.2], [x + 1, 4.9, 10.2], [x + 1, 4.35, 10.2], [x + 0.5, 4.12, 10.2], [x, 4.35, 10.2]], i % 2 ? '#f1f0ea' : '#f0443a', INK, 3); }
    for (i = 0; i < 15; i++) K.disc(-7 + i, 4.08, 10.1, 0.09, (Math.floor(t * 3) + i) % 2 ? '#ffce1f' : '#fff3c0', INK, 'z', 2);
  }
  function shelfBox(K, y, z, col) { K.poly([[-8, y - 0.26, z - 0.75], [8, y - 0.26, z - 0.75], [8, y, z - 0.75], [-8, y, z - 0.75]], col, INK, 3); K.floor(-8, z - 0.75, 8, z + 0.6, '#ffd9a0', null, y); }
  function counter(K) { if (K.three) { counter3(K); return; } K.poly([[-8, -2, 10.05], [8, -2, 10.05], [8, 0.32, 10.05], [-8, 0.32, 10.05]], '#35d07f', INK, 3); }
  function prize(K, e) {
    if (K.three) { prize3(K, e); return; }
    var t = K.time, r;
    if (e.k === 'b') at(K, e.x, e.y, e.z, function (c) { c.beginPath(); c.moveTo(0, 0.4); c.quadraticCurveTo(Math.sin(t * 4 + e.id) * 0.15, 0.7, 0, 1); c.lineWidth = 0.035; c.stroke(); K.ell(0, 0, 0.36, 0.44); c.fillStyle = BAL[e.c]; c.fill(); c.lineWidth = 0.05; c.stroke(); shape(c, [-0.07, 0.52, 0.07, 0.52, 0, 0.42], BAL[e.c], 0.04); c.beginPath(); K.ell(-0.13, -0.17, 0.07, 0.11); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); });
    else if (e.k === 'x') at(K, e.x, e.y, e.z, function (c) { c.beginPath(); c.moveTo(0.18, -0.3); c.quadraticCurveTo(0.3, -0.6, 0.45, -0.5); c.lineWidth = 0.07; c.strokeStyle = '#c98b4b'; c.stroke(); c.strokeStyle = INK; dot(c, 0, 0, 0.4, '#2a2a33', 0.05); dot(c, 0.47, -0.52, 0.1 + Math.sin(t * 25) * 0.04, '#ff8a3d', 0.03); dot(c, -0.13, -0.05, 0.09, '#fff'); dot(c, 0.13, -0.05, 0.09, '#fff'); c.lineWidth = 0.06; c.strokeStyle = '#f0443a'; c.beginPath(); c.moveTo(-0.24, -0.2); c.lineTo(-0.05, -0.12); c.moveTo(0.24, -0.2); c.lineTo(0.05, -0.12); c.stroke(); });
    else if (e.k === 'a') at(K, e.x, e.y, e.z, function (c) { dot(c, -0.11, 0, 0.25, '#f0443a', 0.05); dot(c, 0.11, 0, 0.25, '#f0443a', 0.05); dot(c, -0.08, 0, 0.22, '#f0443a'); dot(c, 0.08, 0.01, 0.22, '#f0443a'); dot(c, -0.16, -0.08, 0.06, '#ffd0c8'); c.beginPath(); c.moveTo(0, -0.2); c.lineTo(0.04, -0.38); c.lineWidth = 0.06; c.stroke(); shape(c, [0.04, -0.32, 0.2, -0.44, 0.28, -0.3, 0.12, -0.26], '#35d07f', 0.035); });
    else { r = Math.sin(t * 5 + e.id) * 0.06; at(K, e.x, e.y, e.z, function (c) { var col = e.k === 'o' ? '#ffce1f' : '#fff'; c.rotate(r); c.beginPath(); c.moveTo(0.42, -0.18); c.quadraticCurveTo(0.4, 0.3, 0, 0.3); c.quadraticCurveTo(-0.36, 0.3, -0.36, 0); c.lineTo(0.05, -0.02); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 0.05; c.stroke(); shape(c, [-0.44, -0.2, -0.7, -0.12, -0.44, -0.06], '#ff8a3d', 0.04); dot(c, -0.26, -0.18, 0.21, col, 0.05); dot(c, -0.33, -0.22, 0.045, INK); shape(c, [0, 0.03, 0.28, -0.03, 0.18, 0.18], e.k === 'o' ? '#ffe98f' : '#cfd6e0', 0.035); if (e.k === 'o') { c.fillStyle = '#fff'; var s = 0.09 + Math.sin(t * 9) * 0.05; c.fillRect(0.3 - s / 4, -0.4 - s, s / 2, s * 2); c.fillRect(0.3 - s, -0.4 - s / 4, s * 2, s / 2); } }); }
  }
  function castle(K, S) {
    if (K.three) { castle3(K, S); return; }
    var i, x, z; K.sky('#ff9d6b', '#ffe3a8'); K.ground('#7fc46a');
    at(K, 16, 9, 90, function (c) { dot(c, 0, 0, 5, '#fff3c0'); }); hills(K, 88, 4, 3, '#b583b8', 2, 80); hills(K, 70, 2, 1.6, '#6f9f86', 5, 70);
    for (i = 0; i < 9; i++) K.floor(-40, i * 5, 40, i * 5 + 2.5, '#88cd71');
    K.poly([[-2.4, 0.01, 4], [2.4, 0.01, 4], [1.6, 0.01, 22], [3, 0.01, 40], [0, 0.01, 40], [-1.4, 0.01, 22]], '#e8c787', null);
    for (i = 0; i < 16; i++) tree(K, -30 + i * 4, 44 - i % 3 * 2, 6 + i % 3, i % 2 ? '#3a8f5c' : '#2f7d50');
    for (i = 0; i < 5; i++) { z = 34 - i * 6; tree(K, -13 - i % 2 * 2 + i, z, 3.6, '#35b870'); tree(K, 13.5 + i % 2 * 2 - i, z - 2, 3.4, '#35b870'); }
    for (i = 0; i < 7; i++) { x = (i * 5.3 % 17) - 8.5; z = 9 + i * 3.6; at(K, x, 0, z, function (c) { shape(c, [-0.3, 0, -0.2, -0.24, 0.1, -0.3, 0.34, 0], '#b9b7ac', 0.05); }); }
  }
  function wall(K) { var i, x; if (K.three) { wall3(K); return; } K.box(0, 0.4, 3.5, 16, 1.62, 0.8, '#b9b7ac', { top: '#d8d6cc', lw: 3 }); for (i = 0; i < 9; i++) { x = -6 + i * 1.5; K.box(x, 2.02, 3.5, 0.85, 0.46, 0.7, '#cfcdc2', { top: '#f1f0ea', lw: 3 }); } }
  function foe(K, S, e) {
    if (K.three) { foe3(K, S, e); return; }
    var t = K.time * (e.k === 'r' ? 15 : e.k === 'g' ? 5 : 9) + e.id, st = Math.sin(t), up = Math.abs(st), big = e.k === 'g' ? 2.25 : 1, col = e.f ? '#fff' : { n: '#6fd36a', r: '#ff8a3d', e: '#a86be0', g: '#3db4f2', p: '#ff7ac0' }[e.k];
    if (e.k !== 'p') K.shade(e.x, e.z, 0.5 * big, 0.25); else K.shade(e.x, e.z, 0.4, 0.15);
    at(K, e.x, e.y, e.z, function (c) {
      var L = 0.06;
      if (e.k === 'p') {   // morcego
        var w = Math.sin(t * 1.4) * 0.45; shape(c, [0.2, 0, 0.75, -0.25 - w, 1.05, 0.05 - w, 0.7, 0.05 - w * 0.4, 0.45, 0.22], col, L); shape(c, [-0.2, 0, -0.75, -0.25 - w, -1.05, 0.05 - w, -0.7, 0.05 - w * 0.4, -0.45, 0.22], col, L);
        shape(c, [-0.3, -0.2, -0.26, -0.55, -0.05, -0.3], col, L); shape(c, [0.3, -0.2, 0.26, -0.55, 0.05, -0.3], col, L); dot(c, 0, 0, 0.38, col, L); eyes(c, 0, -0.05, 1); shape(c, [-0.12, 0.17, -0.02, 0.17, -0.07, 0.29], '#fff', 0.02); shape(c, [0.12, 0.17, 0.02, 0.17, 0.07, 0.29], '#fff', 0.02); return;
      }
      c.scale(big, big); c.rotate(st * (e.k === 'g' ? 0.05 : 0.09));
      c.lineWidth = 0.2; c.beginPath(); c.moveTo(-0.18, -0.35); c.lineTo(-0.2, -0.06 - Math.max(0, st) * 0.2); c.moveTo(0.18, -0.35); c.lineTo(0.2, -0.06 - Math.max(0, -st) * 0.2); c.stroke();
      c.translate(0, -up * 0.08);
      c.beginPath(); c.moveTo(-0.42, -0.35); c.quadraticCurveTo(-0.52, -1.1, -0.36, -1.45); c.quadraticCurveTo(0, -1.85, 0.36, -1.45); c.quadraticCurveTo(0.52, -1.1, 0.42, -0.35); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = L; c.stroke();
      shape(c, [-0.44, -0.62, 0.44, -0.62, 0.42, -0.35, -0.42, -0.35], '#8a5a34', L); eyes(c, 0, -1.22, 1.15);
      c.beginPath(); c.arc(0, -0.98, 0.15, 0.1, 3.04); c.closePath(); c.fillStyle = '#7a1f2a'; c.fill(); c.lineWidth = 0.035; c.stroke(); shape(c, [-0.1, -0.97, -0.02, -0.97, -0.06, -0.88], '#fff');
      if (e.k === 'r') { shape(c, [-0.4, -1.42, 0.4, -1.42, 0.36, -1.56, -0.36, -1.56], '#f0443a', 0.05); shape(c, [0.36, -1.5, 0.75, -1.62 + st * 0.1, 0.7, -1.4 + st * 0.1], '#f0443a', 0.05); }
      else helm(c, L);
      if (e.k === 'e' && e.hp > 1) { dot(c, -0.08, -0.72, 0.4, '#c98b4b', L); dot(c, -0.08, -0.72, 0.27, '#e0a860', 0.03); dot(c, -0.08, -0.72, 0.1, '#ffce1f', 0.04); }
      else { c.lineWidth = 0.13; c.beginPath(); c.moveTo(-0.46, -0.8); c.lineTo(-0.68, -0.95 + st * 0.12); c.stroke(); shape(c, [-0.62, -0.85 + st * 0.12, -0.78, -0.85 + st * 0.12, -0.9, -1.55 + st * 0.12, -0.62, -1.62 + st * 0.12], '#a86a2a', 0.05); }
    });
    if (e.k === 'g') { var p = K.p(e.x, 4.4, e.z), m = 0, i; for (i = 0; i < e.hp; i++) { m = p.x + (i - (e.hp - 1) / 2) * 15; K.ctx.fillStyle = '#f0443a'; K.ctx.fillRect(m - 6, p.y - 8, 12, 14); K.ctx.lineWidth = 2; K.ctx.strokeStyle = INK; K.ctx.strokeRect(m - 6, p.y - 8, 12, 14); } }
  }
  function helm(c, L) { shape(c, [-0.36, -1.5, -0.66, -1.62, -0.7, -1.95, -0.42, -1.72], '#f1f0ea', 0.05); shape(c, [0.36, -1.5, 0.66, -1.62, 0.7, -1.95, 0.42, -1.72], '#f1f0ea', 0.05); c.beginPath(); c.arc(0, -1.42, 0.42, Math.PI, 0); c.closePath(); c.fillStyle = '#9aa3b5'; c.fill(); c.lineWidth = L; c.stroke(); }
  function eyes(c, x, y, s) { dot(c, x - 0.13 * s, y, 0.12 * s, '#fff', 0.035); dot(c, x + 0.13 * s, y, 0.1 * s, '#fff', 0.035); dot(c, x - 0.12 * s, y + 0.02, 0.05 * s, INK); dot(c, x + 0.12 * s, y + 0.02, 0.05 * s, INK); }

  // ---------- alvo e flechas ----------
  function target(K, S) {
    if (K.three) { target3(K, S); return; }
    var g = S.tgt, i, r = g.r, z = g.z, k;
    if (g.m) { for (i = 0; i < 4; i++) { k = (i - 1.5) * 0.62 * r; var bx = g.x + k * 1.5 + Math.sin(K.time * 2 + i) * 0.05, by = g.y + r + 0.9 + (i % 2) * 0.35; K.line([g.x + k * 0.9, g.y + r * 0.72, z], [bx, by, z], INK, 0.03); (function (X, Y, C) { at(K, X, Y, z, function (c) { K.ell(0, -0.3, 0.33, 0.4); c.fillStyle = C; c.fill(); c.lineWidth = 0.05; c.stroke(); dot(c, -0.11, -0.43, 0.07, 'rgba(255,255,255,.8)'); }); })(bx, by, BAL[i]); } K.shade(g.x, z, r * 0.8, 0.22); }
    else { K.shade(g.x, z + 0.2, r, 0.28); K.line([g.x - r * 0.5, g.y, z + 0.15], [g.x - r * 0.95, 0, z + 0.1], INK, 0.2); K.line([g.x - r * 0.5, g.y, z + 0.15], [g.x - r * 0.95, 0, z + 0.1], '#a86a2a', 0.12); K.line([g.x + r * 0.5, g.y, z + 0.15], [g.x + r * 0.95, 0, z + 0.1], INK, 0.2); K.line([g.x + r * 0.5, g.y, z + 0.15], [g.x + r * 0.95, 0, z + 0.1], '#a86a2a', 0.12); }
    K.disc(g.x, g.y, z + 0.1, r * 1.09, '#e0a860', INK, 'z', 4);
    for (i = 10; i > 0; i--) K.disc(g.x, g.y, z, r * i / 10, RINGS[i - 1], i === 8 || i === 7 ? '#77778a' : INK, 'z', i % 2 ? 1 : 2);
    K.disc(g.x, g.y, z, r * 0.03, INK, null, 'z');
    for (i = 0; i < S.sk.length; i++) { k = S.sk[i]; arrow(K, g.x + k[0], g.y + k[1], z + 0.05, 0.05, -0.04, 1, k[2], 0.75); }
  }
  function arrow(K, x, y, z, vx, vy, vz, slot, len) {
    if (K.three) { var h = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, e = K.p(x - vx / h * len, y - vy / h * len, z - vz / h * len); if (e.d > 0.4) arrowSolid(K, [x, y, z], [vx / h, vy / h, vz / h], len, Math.max(0.018, 1.6 / e.s), Math.min(24, Math.max(7, e.s * 0.1)) / e.s, K.color(slot), 0.12); return; }
    var m = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, bx = x - vx / m * len, by = y - vy / m * len, bz = z - vz / m * len, b = K.p(bx, by, bz), a = K.p(x, y, z), c = K.ctx, i, r; if (a.d < 0.4 || b.d < 0.4) return;
    K.line([bx, by, bz], [x, y, z], INK, 0.06); K.line([bx, by, bz], [x, y, z], '#e0a860', 0.03);
    r = Math.min(24, Math.max(6, b.s * 0.085)); c.save(); c.translate(b.x, b.y); c.lineCap = 'round'; for (i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.lineWidth = r * 0.75; c.strokeStyle = INK; c.stroke(); } for (i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.lineWidth = r * 0.4; c.strokeStyle = K.color(slot); c.stroke(); } c.restore();
  }
  // ---------- 3D (K.three): as mesmas coisas em sólidos ----------
  // rig: peças em volta de um ponto. a = direita, b = cima, f = para quem olha (metros × s)
  function rig(K, x, y, z, s, roll, yaw) {
    var c = Math.cos(roll || 0), n = Math.sin(roll || 0), k = Math.cos(yaw || 0), w = Math.sin(yaw || 0), X = [c * k, n, c * w], Y = [-n * k, c, -n * w], F = [w, 0, -k], g = {};
    function m(v, q) { return [v[0] * q * s, v[1] * q * s, v[2] * q * s]; }
    g.at = function (a, b, f) { f = f || 0; return [x + (X[0] * a + Y[0] * b + F[0] * f) * s, y + (X[1] * a + Y[1] * b) * s, z + (X[2] * a + Y[2] * b + F[2] * f) * s]; };
    g.egg = function (a, b, f, rx, ry, rz, col, o) { K.solid('ball', g.at(a, b, f), m(X, rx), m(Y, ry), m(F, rz), col, o); };
    g.dot = function (a, b, f, rx, ry, rz, col, o) { K.solid('dot', g.at(a, b, f), m(X, rx), m(Y, ry), m(F, rz), col, o); };
    g.dome = function (a, b, f, rx, h, col, o) { K.solid('dome', g.at(a, b, f), m(X, rx), m(Y, h), m(F, rx), col, o); };
    g.box = function (a, b, f, w2, h, d, col, o) { K.solid(o && o.wedge ? 'wedge' : 'box', g.at(a, b, f), m(X, w2), m(Y, h), m(F, d), col, o); };
    g.tube = function (p, q, r2, col, o) { K.tube(g.at(p[0], p[1], p[2]), g.at(q[0], q[1], q[2]), r2 * s, col, o); };
    g.rod = function (p, q, r2, col, o) { K.rod(g.at(p[0], p[1], p[2]), g.at(q[0], q[1], q[2]), r2 * s, col, o); };
    g.cone = function (p, q, r2, col, o) { K.cone(g.at(p[0], p[1], p[2]), g.at(q[0], q[1], q[2]), r2 * s, col, o); };
    return g;
  }
  function mounds(K, z, n, half, r, h, col, seed) { var i; for (i = 0; i < n; i++) K.solid('dome', [-half + (i + 0.5) * 2 * half / n + Math.sin(i * 3 + seed) * r * 0.2, -1, z + i % 2 * 5], [r * (0.9 + (i * 7 + seed) % 5 * 0.1), 0, 0], [0, h * (0.65 + (i * 3 + seed) % 4 * 0.16), 0], [0, 0, r * 0.5], col, { edge: false }); }
  function bale(K, x, y, z, r, w, yaw) {   // fardo de feno redondo
    var k = Math.cos(yaw), n = Math.sin(yaw), a = [x - k * w / 2, y + r, z - n * w / 2], b = [x + k * w / 2, y + r, z + n * w / 2], i, v = [b[0] - a[0], 0, b[2] - a[2]];
    K.rod(a, b, r, '#f2c14e', { top: '#ffe08a' });
    for (i = 1; i < 4; i++) K.torus([a[0] + v[0] * i / 4, a[1], a[2] + v[2] * i / 4], r * 0.98, i === 2 ? '#d99b2e' : '#e0ab3c', v, 0.6);
    for (i = 0; i < 2; i++) { K.torus(i ? b : a, r * 0.62, '#d99b2e', v, 0.5); K.torus(i ? b : a, r * 0.28, '#d99b2e', v, 0.5); }
  }
  function flag3(K, x, z, col, wind) {
    var d = wind < 0 ? -1 : 1, k = Math.min(1, 0.25 + Math.abs(wind) * 0.35), i, t = K.time * 7, a, b, n = 5;
    K.cyl(x, 0, z, 0.05, 2.65, '#f4f1e6'); K.ball(x, 2.72, z, 0.1, '#ffce1f'); K.cyl(x, 0, z, 0.2, 0.12, '#8a5a34');
    function at2(j) { return [x + d * (0.04 + j * 0.27 * k), 2.24 - (1 - k) * j * 0.16 + Math.sin(t - j) * 0.03 * j, z + Math.sin(t * 0.9 - j * 1.1) * 0.05 * j]; }
    for (i = 0; i < n; i++) { a = at2(i); b = at2(i + 1); K.solid('box', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [(b[0] - a[0]) * 1.04, b[1] - a[1], b[2] - a[2]], [0, 0.66 - i * 0.06, 0], [0, 0, 0.05], i % 2 ? '#ffffff' : col, { edge: false }); }
  }
  function bow3Limb(K, pts, r, col) { var i; for (i = 1; i < pts.length; i++) K.tube(pts[i - 1], pts[i], r * (1.15 - 0.1 * i), col); }
  function field3(K, S) {
    var i, z = S.tgt.z, t = K.time, d, s;
    K.sky('#8ed8ff', '#d8f3ff'); K.ground('#6fcf6a'); K.fog = '#d3f1f5';
    for (i = 0; i < 12; i++) K.floor(-60, 2 + i * 5, 60, 4.5 + i * 5, i % 2 ? '#7ddb72' : '#79d66f');
    for (i = 0; i < 5; i++) K.cloud(((i * 27 + t * 0.6) % 120) - 60, 17 + i % 3 * 5, 95, 2.4 + i % 3 * 0.7);
    mounds(K, 92, 6, 75, 20, 12, '#7fd0a0', 1); mounds(K, 74, 7, 62, 14, 6, '#54b883', 3);
    K.floor(-2.2, 1, 2.2, z + 1.5, '#a9e88f'); for (i = 0; i < 9; i++) { d = 12 + i * 4; if (d <= z + 0.1) K.floor(-2.2, d - 0.05, 2.2, d + 0.05, '#ffffff'); }
    for (i = 0; i < 9; i++) { K.tree(-9 - (i * 5 % 7) - i * 1.1, 0, z + 20 - i * 2, 1.35 + i % 3 * 0.3, i % 2 ? '#35b870' : '#2f9f63'); K.tree(9 + (i * 3 % 8) + i * 1.1, 0, z + 20 - i * 2, 1.3 + (i + 1) % 3 * 0.3, i % 2 ? '#2f9f63' : '#35b870'); }
    for (i = -8; i <= 8; i++) { if (Math.abs(i) > 1) { K.box(i * 2, 0, z + 4.9, 0.22, 1.05, 0.2, '#ffffff'); K.solid('wedge', [i * 2, 1.12, z + 4.9], [0.28, 0, 0], [0, 0.14, 0], [0, 0, 0.26], '#f0443a'); } }
    for (i = 0; i < 2; i++) { s = i ? 1 : -1; for (d = 0; d < 2; d++) K.rod([s * 4, 0.4 + d * 0.38, z + 4.9], [s * 16, 0.4 + d * 0.38, z + 4.9], 0.06, '#ffffff'); }
    for (i = 0; i < 2; i++) { s = i ? 1 : -1; bale(K, s * 2.45, 0, z + 1.9, 0.42, 0.95, s * 0.25); bale(K, s * 3.42, 0, z + 1.75, 0.42, 0.95, -s * 0.2); bale(K, s * 2.92, 0.74, z + 1.8, 0.4, 0.9, s * 0.1); flag3(K, s * 4.3, z, s > 0 ? '#f0443a' : '#3db4f2', S.wind); }
    for (i = 0; i < 14; i++) { s = i % 2 ? 1 : -1; d = s * (2.9 + (i * 37 % 50) / 12); K.cyl(d, 0, 4 + i * (z - 2) / 14, 0.02, 0.22, '#2f9f63'); K.ball(d, 0.26, 4 + i * (z - 2) / 14, 0.07, BAL[i % 4]); }
  }
  function palm3(K, x, z, h, lean) {
    var i, a, u, v, n = 6, P = [], sway = Math.sin(K.time * 7 + x) * 0.05, T, L, l, q, e, w = [1, 0];
    for (i = 0; i <= n; i++) { u = i / n; P.push([x + lean * h * 0.6 * u * u, h * u * (1 - 0.06 * Math.abs(lean) * u), z]); }
    for (i = 1; i <= n; i++) { K.solid('cyl', [(P[i][0] + P[i - 1][0]) / 2, (P[i][1] + P[i - 1][1]) / 2, z], [0.19 - i * 0.012, 0, 0], [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], 0], [0, 0, 0.19 - i * 0.012], i % 2 ? '#b87a45' : '#a86b38'); }
    T = P[n]; L = 1.5;
    for (i = 0; i < 8; i++) {   // folhas: três gomos cada, caindo e puxadas pelo vento
      a = i / 8 * Math.PI * 2 + 0.3; w = [Math.cos(a), Math.sin(a)]; q = T;
      for (l = 0; l < 3; l++) { u = [0.28, -0.22, -0.75][l] + sway * (l + 1) * (i % 2 ? 1 : -1); e = [q[0] + (w[0] * 0.9 + lean * (0.5 + l * 0.5)) * L * 0.42, q[1] + u * L * 0.42, q[2] + w[1] * L * 0.38]; v = [e[0] - q[0], e[1] - q[1], e[2] - q[2]]; K.solid('ball', [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2, (q[2] + e[2]) / 2], [v[0] * 0.62, v[1] * 0.62, v[2] * 0.62], [0, 0.07, 0], [-v[2] * 0.3 + 0.001, 0, v[0] * 0.3], i % 2 ? '#2fae6b' : '#35d07f'); q = e; }
    }
    for (i = 0; i < 3; i++) K.ball(T[0] + Math.cos(i * 2.1 - 1.6) * 0.2, T[1] - 0.16, z + Math.sin(i * 2.1 - 1.6) * 0.2, 0.14, '#7a4a21');
  }
  function storm3(K, S) {
    var i, j, z = S.tgt.z, t = K.time, w = S.wind, d = w < 0 ? -1 : 1, k = Math.min(1, Math.abs(w) / 14), x, a, p, q, r, o;
    K.sky('#6a5bb0', '#ffb38a'); K.ground('#ffe0a0'); K.fog = null;
    K.floor(-120, z + 14, 120, 160, '#3a86c8'); K.floor(-90, z + 12.6, 90, z + 14.2, '#ffffff');
    for (i = 0; i < 7; i++) K.floor(-30, 3 + i * 4, 30, 4.4 + i * 4, '#ffd68a');
    for (i = 0; i < 6; i++) { x = ((i * 19 + t * w * 0.5) % 110 + 110) % 110 - 55; K.cloud(x, 13 + i % 3 * 5, 90, 2.3 + i % 3 * 0.6, i % 2 ? '#8f7fd0' : '#b59be0'); }
    for (i = 0; i < 16; i++) { o = 1 + i * 0.05; x = ((i * 13.7 + t * w * 0.35) % 90 + 90) % 90 - 45; K.solid('ball', [x, 0.05 + Math.sin(t * 3 + i * 2) * 0.12, z + 16 + i * 2.6], [2.4 * o, 0, 0], [0, 0.3 * o, 0], [0, 0, 0.6], i % 3 ? '#5ba6e0' : '#d8f0ff'); }
    for (i = 0; i < 2; i++) { o = i ? 1 : -1; K.solid('dome', [o * 34, -0.5, z + 50], [13, 0, 0], [0, 6 + i * 2, 0], [0, 0, 6], '#5f8f7a', { edge: false }); K.solid('dome', [o * 22, -0.5, z + 54], [8, 0, 0], [0, 3.4, 0], [0, 0, 5], '#719f86', { edge: false }); }
    // barquinho ao longe
    x = 11 + Math.sin(t * 0.2) * 3; a = rig(K, x, Math.sin(t * 2) * 0.15, z + 30, 1, Math.sin(t * 1.6) * 0.1); a.box(0, 0.45, 0, 3, 0.8, 1, '#f0443a', { wedge: false }); a.rod([0, 0.8, 0], [0, 4.4, 0], 0.07, '#8a5a34'); a.cone([0.9, 1.2, 0], [0.9, 4.2, 0], 0.85, '#ffffff');
    for (i = 0; i < 4; i++) { palm3(K, -5.6 - i * 1.9, z + 9 - i * 2.6, 4.4 + i % 2, d * (0.15 + k * 0.6)); palm3(K, 5.6 + i * 1.9, z + 8 - i * 2.6, 4 + i % 2, d * (0.15 + k * 0.6)); }
    for (i = 0; i < 9; i++) { o = i % 2 ? 1 : -1; K.solid('dot', [o * (3 + i * 5 % 7 * 0.9), 0.05, 6 + i * (z - 2) / 9], [0.24 + i % 3 * 0.08, 0, 0], [0, 0.17, 0], [0, 0, 0.2], i % 3 ? '#b9b7ac' : '#ffb7a8'); }
    for (i = 0; i < 2; i++) { o = i ? 1 : -1; a = rig(K, o * 4.3, 0, z + 1, 1, -d * (0.1 + k * 0.1)); a.rod([0, 0, 0], [0, 2, 0], 0.05, '#f4f1e6'); K.solid('cone', a.at(0, 2.05, 0), [1.15, 0, 0], [0, 0.6, 0], [0, 0, 1.15], i ? '#3db4f2' : '#ff7ac0'); a.egg(0, 2.4, 0, 0.09, 0.09, 0.09, '#ffffff'); K.rbox(o * 4.5, 0.25, z + 0.4, 0.8, 0.12, 1.5, o * 0.3, '#ffce1f'); K.rbox(o * 4.62, 0.55, z + 1.1, 0.8, 0.1, 0.8, o * 0.3, '#ffce1f'); }
    // biruta
    x = 2.5 * -d; K.cyl(x, 0, z, 0.055, 2.75, '#f4f1e6'); K.cyl(x, 0, z, 0.22, 0.12, '#8a5a34'); K.ball(x, 2.8, z, 0.09, '#ffce1f'); p = [x + d * 0.06, 2.6, z];
    for (j = 0; j < 5; j++) { a = (1 - k) * 0.9 * (0.5 + j * 0.2) + Math.sin(t * 9 - j) * 0.06; r = 0.25 - j * 0.032; q = [p[0] + Math.cos(a) * 0.28 * d, p[1] - Math.sin(a) * 0.28, z - 0.02]; K.rod(p, q, r, j % 2 ? '#ffffff' : '#f0443a'); p = q; }
  }
  function stall3(K, S) {
    var i, t = K.time, x, s;
    K.sky('#241a55', '#3a2a80'); K.ground('#c98b4b'); K.fog = null;
    for (i = 0; i < 18; i++) K.box(-8.5 + i, 0, 12.9, 1, 6.4, 0.3, i % 2 ? '#3db4f2' : '#56c2f7', { stroke: null });
    for (i = 0; i < 14; i++) K.solid('ball', [-7 + i * 1.08, 1.75 + (i * 37 % 5) * 0.55, 12.74], [0.11, 0, 0], [0, 0.11, 0], [0, 0, 0.05], '#d6f1ff', { ink: false });
    for (i = 0; i < 2; i++) {   // prateleiras de verdade, com mão-francesa
      s = i ? 0.72 : 1.98; K.box(0, s - 0.26, 11.68, 17, 0.26, 2.1, i ? '#f0443a' : '#ff8a3d', { top: '#ffd9a0' }); K.box(0, s - 0.3, 10.6, 17, 0.08, 0.1, i ? '#b82e28' : '#d96a20');
      for (x = -7; x <= 7; x++) { K.ball(x, s - 0.12, 10.62, 0.055, '#ffce1f'); if (!i) K.rbox(x + 0.5, s - 0.48, 11.1, 0.12, 0.36, 0.7, 0, '#d96a20'); }
    }
    for (i = 0; i < 2; i++) { s = i ? 1 : -1; K.cyl(s * 5.25, 0.2, 10.15, 0.13, 5, '#f4f1e6'); for (x = 0; x < 5; x++) K.torus([s * 5.25, 0.8 + x * 0.9, 10.15], 0.14, '#f0443a', [0, 1, 0.3], 1.6); }
    for (i = 0; i < 17; i++) { x = -8 + i; s = i % 2 ? '#f1f0ea' : '#f0443a'; K.solid('box', [x + 0.5, 5.05, 10.75], [1, 0, 0], [0, 0.5, 1.2], [0, -0.06, 0.03], s); K.solid('cyl', [x + 0.5, 4.56, 10.16], [0.5, 0, 0], [0, 0, 0.09], [0, 0.42, 0], s); }
    for (i = 0; i < 15; i++) K.ball(-7 + i, 4.1, 10.08, 0.1, (Math.floor(t * 3) + i) % 2 ? '#ffce1f' : '#fff3c0');
  }
  function counter3(K) { var i; K.box(0, -2, 9.8, 18, 2.32, 0.5, '#35d07f', { top: '#8df0b8' }); for (i = -8; i <= 8; i++) K.solid('ball', [i * 1.1, -0.22, 9.55], [0.16, 0, 0], [0, 0.16, 0], [0, 0, 0.05], i % 2 ? '#ffce1f' : '#f4f1e6'); }
  function prize3(K, e) {
    var t = K.time, g, c, i, s, w;
    if (e.k === 'b') { c = BAL[e.c]; g = rig(K, e.x, e.y, e.z, 1, Math.sin(t * 2 + e.id) * 0.06); g.egg(0, 0, 0, 0.36, 0.44, 0.36, c); g.cone([0, -0.55, 0], [0, -0.4, 0], 0.09, c); w = Math.sin(t * 4 + e.id) * 0.08; K.ribbon([g.at(0, -0.54, 0), g.at(w, -0.75, 0), g.at(-w, -1, 0)], INK, 0.03); g.egg(-0.14, 0.18, 0.3, 0.06, 0.1, 0.03, '#ffffff', { ink: false }); return; }
    if (e.k === 'x') {
      g = rig(K, e.x, e.y, e.z, 1, Math.sin(t * 3 + e.id) * 0.12); g.egg(0, 0, 0, 0.4, 0.4, 0.4, '#3a3a48'); g.rod([0.14, 0.3, 0], [0.21, 0.45, 0], 0.11, '#77778a'); g.tube([0.2, 0.44, 0], [0.33, 0.56, 0], 0.035, '#e0a860'); g.tube([0.33, 0.56, 0], [0.46, 0.54, 0], 0.035, '#e0a860'); s = 0.11 + Math.sin(t * 25) * 0.035; g.dot(0.49, 0.54, 0, s, s, s, '#ff8a3d'); g.dot(0.49, 0.54, 0.08, s * 0.55, s * 0.55, s * 0.55, '#ffe98f', { ink: false });
      for (i = -1; i < 2; i += 2) { g.egg(i * 0.14, 0.06, 0.33, 0.1, 0.11, 0.07, '#ffffff'); g.egg(i * 0.12, 0.04, 0.4, 0.04, 0.05, 0.03, INK, { ink: false }); g.tube([i * 0.27, 0.25, 0.33], [i * 0.05, 0.15, 0.41], 0.035, '#f0443a'); } return;
    }
    if (e.k === 'a') { g = rig(K, e.x, e.y, e.z, 1, Math.sin(t * 2 + e.id) * 0.05); g.egg(-0.1, 0, 0, 0.24, 0.27, 0.27, '#f0443a', { ink: false }); g.egg(0.1, 0, 0, 0.24, 0.27, 0.27, '#f0443a', { ink: false }); g.egg(0, 0, 0, 0.345, 0.265, 0.28, '#f0443a'); g.egg(-0.15, 0.1, 0.235, 0.05, 0.07, 0.03, '#ffd0c8', { ink: false }); g.tube([0, 0.2, 0], [0.05, 0.4, 0], 0.03, '#7a4a21'); g.egg(0.17, 0.35, 0.02, 0.13, 0.05, 0.08, '#35d07f'); return; }
    s = Math.sin(t * 5 + e.id) * 0.06; c = e.k === 'o' ? '#ffce1f' : '#ffffff'; g = rig(K, e.x, e.y, e.z, 1, -s);   // patinho
    g.egg(0.03, -0.1, 0, 0.38, 0.22, 0.26, c); g.cone([0.28, -0.08, 0], [0.52, 0.16, 0], 0.15, c); g.egg(-0.24, 0.18, 0, 0.21, 0.21, 0.2, c); g.egg(-0.48, 0.13, 0, 0.14, 0.05, 0.1, '#ff8a3d'); g.egg(-0.33, 0.24, 0.16, 0.05, 0.06, 0.04, INK, { ink: false }); g.egg(-0.35, 0.26, 0.195, 0.018, 0.02, 0.015, '#ffffff', { ink: false });
    g.egg(0.1, -0.06, 0.24, 0.2, 0.12, 0.06, e.k === 'o' ? '#ffe98f' : '#cfd6e0'); K.cyl(e.x, e.y - 0.37, e.z, 0.24, 0.07, '#8a5a34');
    if (e.k === 'o') { s = 0.07 + Math.sin(t * 9) * 0.04; g.egg(0.32, 0.42, 0.1, s * 0.35, s * 1.7, s * 0.35, '#ffffff', { ink: false }); g.egg(0.32, 0.42, 0.1, s * 1.7, s * 0.35, s * 0.35, '#ffffff', { ink: false }); }
  }
  function castle3(K, S) {
    var i, j, x, z, s, t = K.time, g;
    K.sky('#ff9d6b', '#ffe3a8'); K.ground('#7fc46a'); K.fog = '#f3c795';
    for (i = 0; i < 9; i++) K.floor(-60, i * 5, 60, i * 5 + 2.5, '#88cd71');
    K.poly([[-2.4, 0.01, 4], [2.4, 0.01, 4], [1.6, 0.01, 22], [3, 0.01, 40], [0, 0.01, 40], [-1.4, 0.01, 22]], '#e8c787', null);
    K.egg(18, 12, 130, 7, 7, 1, '#fff3c0', { ink: false, flat: true });
    for (i = 0; i < 3; i++) K.cloud(((i * 41 + t * 0.5) % 120) - 60, 17 + i * 3, 110, 2.6, '#ffe9d0');
    mounds(K, 95, 6, 80, 20, 15, '#b583b8', 2); mounds(K, 74, 7, 64, 13, 7, '#6f9f86', 5);
    for (i = 0; i < 16; i++) { s = i % 3; if (i % 4 === 1) K.pine(-30 + i * 4, 0, 45 - s * 2, 2.1 + s * 0.3, '#2f7d50'); else K.tree(-30 + i * 4, 0, 44 - s * 2, 1.9 + s * 0.35, i % 2 ? '#3a8f5c' : '#2f7d50'); }
    for (i = 0; i < 5; i++) { z = 34 - i * 6; K.tree(-13 - i % 2 * 2 + i, 0, z, 1.15, '#35b870'); K.tree(13.5 + i % 2 * 2 - i, 0, z - 2, 1.1, '#35b870'); }
    for (i = 0; i < 2; i++) {   // acampamento dos invasores no fundo
      s = i ? 1 : -1; K.cone([s * 7.5, 0, 38], [s * 7.5, 3.6, 38], 2.1, i ? '#f0443a' : '#a86be0'); K.cone([s * 7.5, 0, 36.6], [s * 7.5, 1.7, 36.9], 0.8, '#3a2a30'); K.cyl(s * 7.5, 3.4, 38, 0.06, 1.3, '#8a5a34'); K.rbox(s * 7.5 + 0.5, 4.4, 38 + Math.sin(t * 5) * 0.1, 0.9, 0.5, 0.06, Math.sin(t * 5) * 0.3, '#ffce1f');
      for (j = 0; j < 5; j++) { x = s * (5.4 + j * 0.75); z = 17 + (j % 2) * 0.2; K.cyl(x, 0, z, 0.16, 0.9, '#a86a2a'); K.cone([x, 0.9, z], [x, 1.3, z], 0.17, '#e0a860'); } K.rod([s * 5.1, 0.55, 17], [s * 8.8, 0.55, 17], 0.07, '#8a5a34');
    }
    for (i = 0; i < 7; i++) { x = (i * 5.3 % 17) - 8.5; z = 9 + i * 3.6; g = rig(K, x, 0, z, 1); g.dot(0, 0.06, 0, 0.32, 0.24, 0.24, '#b9b7ac'); g.dot(0.3, 0.03, 0.05, 0.16, 0.13, 0.14, '#cfcdc2'); }
  }
  function wall3(K) {
    var i, j, x; K.box(0, 0.4, 3.5, 16, 1.62, 0.8, '#b9b7ac', { top: '#d8d6cc' });
    for (i = 0; i < 9; i++) { x = -6 + i * 1.5; K.box(x, 2.02, 3.5, 0.85, 0.46, 0.7, '#cfcdc2', { top: '#f1f0ea' }); for (j = 0; j < 2; j++) K.box(x - 0.36 + j * 0.5 + (i % 2) * 0.1, 1.62 - j * 0.34, 3.08, 0.44, 0.24, 0.06, j ? '#a5a398' : '#c9c7bb'); }
  }
  function foe3(K, S, e) {
    var t = K.time * (e.k === 'r' ? 15 : e.k === 'g' ? 5 : 9) + e.id, st = Math.sin(t), up = Math.abs(st), big = e.k === 'g' ? 2.25 : 1, col = { n: '#6fd36a', r: '#ff8a3d', e: '#a86be0', g: '#3db4f2', p: '#ff7ac0' }[e.k], F = { flash: e.f ? 0.7 : 0 }, g, i, w, h, N = { ink: false };
    function eye(x, y, f, r) { g.egg(x, y, f, r, r, r * 0.7, '#ffffff', F); g.egg(x * 0.92, y - 0.01, f + r * 0.6, r * 0.45, r * 0.5, r * 0.3, INK, N); }
    if (e.k === 'p') {   // morcego
      K.shade(e.x, e.z, 0.4, 0.15); w = Math.sin(t * 1.4) * 0.45; g = rig(K, e.x, e.y, e.z, 1, 0); g.egg(0, 0, 0, 0.38, 0.38, 0.34, col, F);
      for (i = -1; i < 2; i += 2) { g.cone([i * 0.2, 0.26, 0], [i * 0.27, 0.6, 0], 0.13, col, F); eye(i * 0.14, 0.07, 0.28, 0.12); g.cone([i * 0.08, -0.15, 0.32], [i * 0.08, -0.3, 0.33], 0.05, '#ffffff'); h = rig(K, e.x + i * 0.3, e.y, e.z, 1, i * (w + 0.1)); h.egg(i * 0.3, 0.02, 0, 0.32, 0.17, 0.05, col, F); h = rig(K, e.x + i * (0.3 + Math.cos(w) * 0.5), e.y + Math.sin(w + 0.1) * 0.5, e.z, 1, i * (w * 1.6 - 0.35)); h.egg(i * 0.18, 0, 0, 0.27, 0.12, 0.045, col, F); } return;
    }
    K.shade(e.x, e.z, 0.5 * big, 0.25); g = rig(K, e.x, e.y + up * 0.08 * big, e.z, big, -st * (e.k === 'g' ? 0.05 : 0.09));
    for (i = -1; i < 2; i += 2) { h = Math.max(0, i * -st) * 0.2 - up * 0.08; g.tube([i * 0.18, 0.4, 0], [i * 0.19, 0.12 + h, 0.02], 0.09, '#4a3a30', F); g.egg(i * 0.2, 0.07 + h, 0.07, 0.13, 0.08, 0.18, '#2b2b36', F); }
    g.egg(0, 0.98, 0, 0.45, 0.66, 0.38, col, F); g.rod([0, 0.36, 0], [0, 0.66, 0], 0.44, '#8a5a34', F); g.box(0, 0.56, 0.43, 0.16, 0.13, 0.06, '#ffce1f', F);
    eye(-0.15, 1.22, 0.31, 0.135); eye(0.15, 1.22, 0.31, 0.115); g.egg(0, 0.95, 0.35, 0.16, 0.085, 0.05, '#7a1f2a', F); g.cone([-0.07, 1, 0.4], [-0.07, 0.9, 0.4], 0.035, '#ffffff', N);
    if (e.k === 'r') { g.rod([0, 1.4, 0], [0, 1.53, 0], 0.37, '#f0443a', F); g.dome(0, 1.5, 0, 0.3, 0.16, col, F); g.tube([0.34, 1.48, 0], [0.72, 1.52 - st * 0.1, -0.05], 0.06, '#f0443a', F); g.tube([0.34, 1.46, 0], [0.66, 1.36 - st * 0.1, -0.05], 0.05, '#f0443a', F); }
    else { g.dome(0, 1.4, 0, 0.43, 0.43, '#9aa3b5', F); g.rod([0, 1.37, 0], [0, 1.45, 0], 0.45, '#77778a', F); for (i = -1; i < 2; i += 2) { g.tube([i * 0.36, 1.55, 0], [i * 0.56, 1.65, 0], 0.09, '#f1f0ea', F); g.cone([i * 0.55, 1.62, 0], [i * 0.68, 1.98, 0], 0.1, '#f1f0ea', F); } }
    if (e.k === 'e' && e.hp > 1) { g.rod([-0.08, 0.72, 0.42], [-0.08, 0.72, 0.52], 0.4, '#c98b4b', F); g.rod([-0.08, 0.72, 0.5], [-0.08, 0.72, 0.56], 0.28, '#e0a860', F); g.egg(-0.08, 0.72, 0.56, 0.1, 0.1, 0.07, '#ffce1f', F); }
    else { w = -st * 0.12; g.tube([-0.42, 0.82, 0.05], [-0.68, 0.92 + w, 0.15], 0.075, col, F); g.cone([-0.76, 1.66 + w, 0.15], [-0.67, 0.6 + w, 0.15], 0.17, '#a86a2a', F); g.egg(-0.76, 1.64 + w, 0.15, 0.17, 0.12, 0.17, '#a86a2a', F); g.egg(-0.69, 0.92 + w, 0.17, 0.1, 0.1, 0.1, col, F); }
    g.tube([0.42, 0.82, 0.05], [0.6, 0.62 + st * 0.08, 0.14], 0.075, col, F); g.egg(0.61, 0.6 + st * 0.08, 0.15, 0.09, 0.09, 0.09, col, F);
    if (e.k === 'g') for (i = 0; i < e.hp; i++) K.box(e.x + (i - (e.hp - 1) / 2) * 0.42, 4.5, e.z, 0.34, 0.36, 0.2, '#f0443a');
  }
  function round(K, x, y, z, r, col, ink, lw) { var i, p = []; for (i = 0; i < 44; i++) p.push([x + Math.cos(i / 22 * Math.PI) * r, y + Math.sin(i / 22 * Math.PI) * r, z]); K.poly(p, col, ink, lw); }
  function butt(K, x, y, z, r, back) { var i; K.rod([x, y, z + 0.02 * back], [x, y, z + 0.34 * back], r * 1.07, '#e0a860'); K.torus([x, y, z + 0.06 * back], r * 1.03, '#c98b4b', [0, 0, 1], 1); for (i = 10; i > 0; i--) round(K, x, y, z, r * i / 10, RINGS[i - 1], i === 8 || i === 7 ? '#77778a' : INK, i % 2 ? 1 : 2); }
  function target3(K, S) {
    var g = S.tgt, i, r = g.r, z = g.z, k, bx, by;
    if (g.m) for (i = 0; i < 4; i++) { k = (i - 1.5) * 0.62 * r; bx = g.x + k * 1.5 + Math.sin(K.time * 2 + i) * 0.05; by = g.y + r + 0.9 + (i % 2) * 0.35; K.ribbon([[g.x + k * 0.9, g.y + r * 0.72, z + 0.15], [bx, by, z + 0.15]], INK, 0.03); K.egg(bx, by + 0.3, z + 0.15, 0.33, 0.4, 0.33, BAL[i]); K.cone([bx, by - 0.16, z + 0.15], [bx, by - 0.02, z + 0.15], 0.08, BAL[i]); K.egg(bx - 0.12, by + 0.45, z - 0.13, 0.05, 0.08, 0.03, '#ffffff', { ink: false }); }
    if (g.m) K.shade(g.x, z, r * 0.8, 0.22);
    else { K.shade(g.x, z + 0.2, r, 0.28); for (i = -1; i < 2; i += 2) K.tube([g.x + i * r * 0.4, g.y + r * 0.3, z + 0.42], [g.x + i * r * 0.98, 0.04, z + 0.25], 0.075, '#a86a2a'); K.tube([g.x, g.y + r * 0.6, z + 0.45], [g.x, 0.04, z + 1.5], 0.075, '#8a5a34'); K.tube([g.x - r * 0.72, g.y * 0.38, z + 0.34], [g.x + r * 0.72, g.y * 0.38, z + 0.34], 0.055, '#a86a2a'); }
    butt(K, g.x, g.y, z, r, 1); round(K, g.x, g.y, z, r * 0.03, INK, null);
    for (i = 0; i < S.sk.length; i++) { k = S.sk[i]; arrow(K, g.x + k[0], g.y + k[1], z + 0.05, 0.05, -0.04, 1, k[2], 0.75); }
  }
  // flecha: vareta, ponta e três penas. tip = ponta, d = direção (unitária), r = grossura, w = largura da pena
  function arrowSolid(K, tip, d, len, r, w, col, hl) {
    var b = [tip[0] - d[0] * len, tip[1] - d[1] * len, tip[2] - d[2] * len], n = [tip[0] - d[0] * hl, tip[1] - d[1] * hl, tip[2] - d[2] * hl], A, B, m, i, a, v, q, L = len * 0.24;
    A = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2], 0, -d[0]]; m = Math.sqrt(A[0] * A[0] + A[2] * A[2]); A = [A[0] / m, 0, A[2] / m]; B = [d[1] * A[2], d[2] * A[0] - d[0] * A[2], -d[1] * A[0]];
    K.tube(b, n, r, '#e0a860', { caps: false }); K.cone(n, tip, r * 2.4, '#e8edf5');
    for (i = 0; i < 3; i++) { a = Math.PI / 2 + i * Math.PI * 2 / 3; v = [A[0] * Math.cos(a) + B[0] * Math.sin(a), A[1] * Math.cos(a) + B[1] * Math.sin(a), A[2] * Math.cos(a) + B[2] * Math.sin(a)]; q = [A[0] * -Math.sin(a) + B[0] * Math.cos(a), A[1] * -Math.sin(a) + B[1] * Math.cos(a), A[2] * -Math.sin(a) + B[2] * Math.cos(a)]; K.solid('box', [b[0] + v[0] * w * 0.55 + d[0] * L * 0.6, b[1] + v[1] * w * 0.55 + d[1] * L * 0.6, b[2] + v[2] * w * 0.55 + d[2] * L * 0.6], [v[0] * w, v[1] * w, v[2] * w], [q[0] * w * 0.3, q[1] * w * 0.3, q[2] * w * 0.3], [d[0] * L, d[1] * L, d[2] * L], col, { edge: false }); }
  }
  function bow3(K, S, p, n) {   // arco na mão, perto da câmera e deitado para dentro da cena; aponta para a mira
    var R = K.H * (n < 2 ? 0.17 : n < 3 ? 0.15 : 0.125), q = aimXY(K, p), x = K.W / 2 * (1 + p.sx), y = K.H * (p.k ? 0.95 : 0.84), a = Math.max(-1.1, Math.min(1.1, Math.atan2(q.x - x, y - q.y))), d = p.d, col = K.color(p.id), sh = p.o * 5, D = 2, u = R * D / K.focal, e = K.eye, i, b, L, P = [], Q = [], g = K.ctx.globalAlpha;
    var tx = 1 - d * 0.16, ty = -0.3 - d * 0.22, ny = -0.3 - d * 0.72, hy = 0.22, c = Math.cos(a), s = Math.sin(a), T = 0.62, kx = (x + Math.sin(K.time * 60) * sh - K.W / 2) / K.focal * D, ky = (K.H / 2 - y - Math.cos(K.time * 53) * sh) / K.focal * D;
    function at3(i, j, h) {   // i = lado, j = para a ponta, h = altura sobre o plano do arco
      h = h || 0; var X = (i * c + j * s) * u, Y = (-i * s + j * c) * u, Z = j * T * u - h * 0.8 * u; Y += h * 0.6 * u; X += kx; Y += ky; Z += D; X *= Z / D; Y *= Z / D; return [e.x + K.R[0] * X + K.UP[0] * Y + K.F[0] * Z, e.y + K.R[1] * X + K.UP[1] * Y + K.F[1] * Z, e.z + K.R[2] * X + K.UP[2] * Y + K.F[2] * Z];
    }
    if (p.k) K.ctx.globalAlpha = 0.55;
    for (i = 0; i <= 5; i++) { b = i / 5; L = [2 * b * (1 - b) * 0.62 + b * b * tx, (1 - b) * (1 - b) * hy + 2 * b * (1 - b) * hy * 1.5 + b * b * ty]; P.push(at3(-L[0], L[1])); Q.push(at3(L[0], L[1])); }
    bow3Limb(K, P, 0.075 * u, col); bow3Limb(K, Q, 0.075 * u, col);
    K.tube(at3(-0.16, hy), at3(0.16, hy), 0.1 * u, '#f4f1e6'); K.ball(P[5][0], P[5][1], P[5][2], 0.075 * u, '#ffce1f'); K.ball(Q[5][0], Q[5][1], Q[5][2], 0.075 * u, '#ffce1f');
    K.ribbon([P[5], at3(0, p.k ? ty : ny, 0.06), Q[5]], INK, 0, 0, 1, 6); K.ribbon([P[5], at3(0, p.k ? ty : ny, 0.06), Q[5]], '#ffffff', 0, 0, 1, 3);
    K.tube(at3(-0.1, -1.9, -0.25), at3(-0.03, hy - 0.16, -0.14), 0.15 * u, col); K.ball.apply(K, at3(0, hy - 0.03, -0.06).concat([0.19 * u, '#ffffff']));
    if (!p.k) { b = at3(0, ny, 0.12); L = at3(0, ny + 1.95, 0.12); i = [L[0] - b[0], L[1] - b[1], L[2] - b[2]]; s = Math.sqrt(i[0] * i[0] + i[1] * i[1] + i[2] * i[2]); arrowSolid(K, L, [i[0] / s, i[1] / s, i[2] / s], s, 0.035 * u, 0.17 * u, col, 0.3 * u); if (d > 0.02) K.ball.apply(K, at3(0.02, ny - 0.03, 0.1).concat([0.16 * u, '#ffffff'])); }
    K.ctx.globalAlpha = g;
  }

  function aimXY(K, p) { return { x: K.W / 2 * (1 + p.gx * SX), y: K.H / 2 * (1 - p.gy * SY) }; }
  function bow(K, S, p, n) {   // arco na mão, embaixo; aponta para a mira
    var c = K.ctx, R = K.H * (n < 2 ? 0.17 : n < 3 ? 0.15 : 0.125), q = aimXY(K, p), x = K.W / 2 * (1 + p.sx), y = K.H * (p.k ? 0.95 : 0.84), a = Math.max(-1.1, Math.min(1.1, Math.atan2(q.x - x, y - q.y))), d = p.d, col = K.color(p.id), sh = p.o * 5;
    var tx = R * (1 - d * 0.16), ty = R * (0.3 + d * 0.22), ny = R * (0.3 + d * 0.72), hy = -R * 0.22;
    c.save(); c.translate(x + Math.sin(K.time * 60) * sh, y + Math.cos(K.time * 53) * sh); c.rotate(a); c.lineCap = 'round'; c.lineJoin = 'round'; if (p.k) c.globalAlpha = 0.55;
    c.beginPath(); c.moveTo(-R * 0.1, R * 1.9); c.lineTo(0, hy); c.lineWidth = R * 0.32; c.strokeStyle = INK; c.stroke(); c.lineWidth = R * 0.22; c.strokeStyle = col; c.stroke();
    if (!p.k) { c.beginPath(); c.moveTo(0, ny); c.lineTo(0, ny - R * 1.75); c.lineWidth = R * 0.1; c.strokeStyle = INK; c.stroke(); c.lineWidth = R * 0.05; c.strokeStyle = '#e0a860'; c.stroke(); shape(c, [-R * 0.09, ny - R * 1.68, 0, ny - R * 1.95, R * 0.09, ny - R * 1.68], '#e8edf5', 3); }
    c.beginPath(); c.moveTo(-tx, ty); c.quadraticCurveTo(-R * 0.62, hy * 1.5, 0, hy); c.quadraticCurveTo(R * 0.62, hy * 1.5, tx, ty); c.lineWidth = R * 0.19; c.strokeStyle = INK; c.stroke(); c.lineWidth = R * 0.11; c.strokeStyle = col; c.stroke();
    c.beginPath(); c.moveTo(-tx, ty); c.lineTo(0, p.k ? ty : ny); c.lineTo(tx, ty); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    c.strokeStyle = INK; dot(c, 0, hy + R * 0.04, R * 0.14, '#fff', 4); if (d > 0.02) dot(c, 0, ny, R * 0.12, '#fff', 4);
    c.restore(); if (n > 1) K.tag(K.seat(p.id).name || '', x, K.H * 0.965, K.H * 0.031, col, 'center');
  }
  function sight(K, S, p, n) {
    var c = K.ctx, q = aimXY(K, p), r = K.H * (0.062 - p.d * 0.04), col = K.color(p.id), full = p.d >= 1, i, sh = p.o * 7; if (p.k) return;
    c.save(); c.translate(q.x + Math.sin(K.time * 57) * sh, q.y + Math.cos(K.time * 49) * sh);
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = p.o > 0 ? '#f0443a' : full ? '#fff' : col; c.stroke();
    for (i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, r + 5); c.lineTo(0, r + 15); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = col; c.stroke(); }
    c.strokeStyle = INK; dot(c, 0, 0, 5, full ? '#ffce1f' : col, 3); c.restore();

    if (p.o > 0.05) K.text('SOLTE!', q.x, q.y - r - 32, K.H * 0.05, '#fff', 'center', INK); else if (p.hint) K.text(p.hint, q.x, q.y - r - 32, K.H * 0.042, '#ffce1f', 'center', INK);
  }
  function party(K, S, G) {
    var i, n = S.ps.length, t = K.time, o = S.ps.slice().sort(function (a, b) { return b.n - a.n; }), X = [0, -1.5, 1.5, 2.8], lost = S.lv === 'castelo' && !S.saved;
    K.sky(lost ? '#6a5bb0' : '#8ed8ff', lost ? '#b59be0' : '#d8f3ff'); K.ground('#6fcf6a');
    if (K.three) {
      K.fog = null; for (i = 0; i < 4; i++) K.cloud(-24 + i * 16, 9 + i % 2 * 3, -50, 1.7, lost ? '#cdb9ee' : '#ffffff'); mounds(K, -40, 6, 34, 10, 6, '#54b883', 2); for (i = 0; i < 8; i++) K.tree((i < 4 ? -1 : 1) * (4.5 + i % 4 * 2.6), 0, -7 - i % 3 * 2.4, 1.3 + i % 3 * 0.2, i % 2 ? '#35b870' : '#2f9f63');
      for (i = -1; i < 2; i++) { butt(K, i * 3.4, 1.7, -3.4, 0.95, -1); K.tube([i * 3.4 - 0.4, 1.9, -3.8], [i * 3.4 - 0.9, 0.04, -3.6], 0.07, '#a86a2a'); K.tube([i * 3.4 + 0.4, 1.9, -3.8], [i * 3.4 + 0.9, 0.04, -3.6], 0.07, '#a86a2a'); } bale(K, -1.75, 0, -3.3, 0.42, 0.95, 0.2); bale(K, 1.75, 0, -3.3, 0.42, 0.95, -0.2);
    } else { hills(K, -30, 3, 1.4, '#54b883', 2, 30);
    for (i = 0; i < 3; i++) K.disc((i - 1) * 3.4, 1.7, -3.4, 0.95, '#f1f0ea', INK, 'z', 4), K.disc((i - 1) * 3.4, 1.7, -3.4, 0.62, '#3db4f2', INK, 'z', 2), K.disc((i - 1) * 3.4, 1.7, -3.4, 0.4, '#f0443a', INK, 'z', 2), K.disc((i - 1) * 3.4, 1.7, -3.4, 0.18, '#ffce1f', INK, 'z', 2); }
    for (i = n - 1; i >= 0; i--) { var best = o[i].n === o[0].n && !lost, x = n === 2 ? (i ? 0.85 : -0.85) : n === 3 ? X[i] : n === 4 ? X[i] - 0.6 : 0; K.person(o[i].id, x, 0, best ? -0.4 : -0.9, { h: 1.35, item: 'bow', arm: best ? 165 + Math.sin(t * 12) * 12 : 30, arm2: best ? -160 : -18, jump: best ? Math.abs(Math.sin(t * 6)) * 0.2 : 0, lean: lost ? 6 : 0 }); K.tag(String(o[i].n), K.p(x, 0, -0.4).x, K.p(x, 0, -0.4).y + K.H * 0.05, K.H * 0.055, best ? '#ffce1f' : '#fff', 'center'); }
  }
  function heart(c, x, y, s, on) { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 0.45); c.bezierCurveTo(-0.9, -0.15, -0.4, -0.75, 0, -0.3); c.bezierCurveTo(0.4, -0.75, 0.9, -0.15, 0, 0.45); c.closePath(); c.fillStyle = on ? '#f0443a' : '#b9b7ac'; c.fill(); c.lineWidth = 3.5 / s; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.restore(); }
  function windBox(K, S) {
    var W = K.W, H = K.H, w = W * 0.15, h = H * 0.145, x = W * 0.98 - w, y = H * 0.15, c = K.ctx, d = S.wind < 0 ? -1 : 1, f = Math.abs(S.wind), len = w * Math.min(0.4, 0.14 + f * 0.022), hot = f > 5;
    box(K, x, y, w, h, hot ? '#ffce1f' : '#f1f0ea'); K.text(f < 0.1 ? 'SEM VENTO' : 'VENTO ' + Math.max(1, Math.round(f * 3)), x + w / 2, y + h * 0.24, H * 0.034, INK, 'center'); if (f < 0.1) { K.text('–', x + w / 2, y + h * 0.65, H * 0.06, INK, 'center'); return; }
    c.save(); c.translate(x + w / 2 + Math.sin(K.time * 6) * 4, y + h * 0.66); c.scale(d, 1); shape(c, [-len, -7, len * 0.4, -7, len * 0.4, -20, len, 0, len * 0.4, 20, len * 0.4, 7, -len, 7], hot ? '#f0443a' : '#3db4f2', 0); c.lineWidth = 3; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.restore();
  }
  var game = {
    title: 'Arco e flecha', color: '#35d07f', bg: '#173a2a', lerp: ['x', 'y', 'z', 'vx', 'vy', 'vz', 'gx', 'gy', 'd'], snap: 4,
    camera: function (K, S) {
      var c = S.cam, g = S.tgt, i, a = null;
      if (S.st === 'end') return { id: 'party', x: 0, y: 1.3, z: 5, tx: 0, ty: 0.95, tz: -0.6, fov: 36 };
      if (g && S.slow) { for (i = 0; i < S.ar.length; i++) if (S.ar[i].id === S.slow) a = S.ar[i]; if (a && a.z > 5) return { id: 'slow', x: a.x + 0.75, y: a.y + 0.35, z: a.z - 2.3, tx: a.x * 0.4 + g.x * 0.6, ty: a.y * 0.4 + g.y * 0.6, tz: g.z, fov: 42, ease: 14 }; }
      if (g && S.st === 'show') return { id: 'show', x: g.x + 0.8, y: g.y + 0.3, z: g.z - 4.2, tx: g.x + 0.25, ty: g.y + 0.22, tz: g.z, fov: 46 };
      return { id: 'c' + S.lv + S.stage, x: 0, y: c[0], z: c[1], tx: 0, ty: c[0] + Math.sin(c[2]) * 10, tz: c[1] + Math.cos(c[2]) * 10, fov: Math.atan(c[3]) * 360 / Math.PI };
    },
    draw: function (K, S, G) {
      var i, n, best = null; if (K.camId === 'party') { party(K, S, G); return; }
      if (S.lv === 'feira') stall(K, S); else if (S.lv === 'castelo') castle(K, S); else if (S.lv === 'vento') storm(K, S); else field(K, S);
      if (S.tgt) {
        K.put(S.tgt.x, S.tgt.y, S.tgt.z + 0.2, function () { target(K, S); });
        if (S.st === 'show') { for (i = 0; i < S.ps.length; i++) if (S.ps[i].l >= 9 && (!best || S.ps[i].l > best.l)) best = S.ps[i]; if (best) K.put(S.tgt.x + 1.9, 0, S.tgt.z, function () { K.person(best.id, S.tgt.x + 1.85, 0, S.tgt.z - 0.2, { h: 1.5, arm: 165 + Math.sin(K.time * 14) * 15, arm2: -165, jump: Math.abs(Math.sin(K.time * 8)) * 0.25 }); }); }
      } else for (i = 0; i < S.it.length; i++) (function (e) { K.put(e.x, e.y, e.z, function () { if (S.lv === 'castelo') foe(K, S, e); else prize(K, e); }); })(S.it[i]);
      if (S.lv === 'feira') K.put(0, 0, 10.05, function () { counter(K); }); if (S.lv === 'castelo') K.put(0, 1, 3.5, function () { wall(K); });
      for (i = 0; i < S.ar.length; i++) (function (a) { K.put(a.x, a.y, a.z, function () { K.trail('f' + a.id, a.x, a.y, a.z, K.color(a.s), 0.07); arrow(K, a.x, a.y, a.z, a.vx, a.vy, a.vz, a.s, 0.8); }); })(S.ar[i]);
    },
    over: function (K, S) {
      var W = K.W, H = K.H, n = S.ps.length, i, p, w, x, c = K.ctx, t = K.time; if (S.st === 'end') return;
      if (S.lv === 'vento') leaves(K, S);
      if (S.tgt) {
        windBox(K, S); box(K, W * 0.02, H * 0.15, W * 0.15, H * 0.145, '#f1f0ea'); K.text(S.tgt.z + ' m', W * 0.095, H * 0.198, H * 0.055, INK, 'center'); K.text('ALVO ' + (S.stage + 1) + ' DE ' + S.stages, W * 0.095, H * 0.243, H * 0.027, INK, 'center');
        for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(W * 0.072 + i * W * 0.02, H * 0.283); c.lineTo(W * 0.079 + i * W * 0.02, H * 0.262); c.lineWidth = 7; c.lineCap = 'round'; c.strokeStyle = i < S.shot + (S.st === 'show' ? 1 : 0) ? '#c9c7bb' : '#f0443a'; c.stroke(); }
        if (S.st === 'show') { w = W * 0.17; x = W / 2 - n * w / 2; for (i = 0; i < n; i++) { p = S.ps[i]; box(K, x + i * w + 6, H * 0.83, w - 16, H * 0.12, p.l === 10 ? '#ffce1f' : '#fff', 4); c.drawImage(K.faceCanvas(p.id), x + i * w + 12, H * 0.84, H * 0.1, H * 0.1); K.text(p.l > 0 ? '+' + p.l : p.l === 0 ? 'FORA' : '–', x + i * w + w * 0.68, H * 0.893, p.l === 0 ? H * 0.04 : H * 0.075, INK, 'center'); } return; }
        if (S.slow && K.camId === 'slow') return;
        if (S.tip) { var q = aimXY(K, { gx: S.tip[0], gy: S.tip[1] }), r = H * 0.03 + Math.sin(t * 6) * 4; c.setLineDash([9, 7]); c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.lineWidth = 5; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); c.setLineDash([]); K.tag('MIRE AQUI', q.x + r + 16, q.y - H * 0.09, H * 0.032, '#ffce1f', 'left'); c.beginPath(); c.moveTo(q.x + r + 14, q.y - H * 0.065); c.lineTo(q.x + r * 0.8, q.y - r * 0.8); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); }
        if (S.lim && S.lim < 5) K.tag(String(Math.ceil(S.lim)), W / 2, H * 0.17, H * 0.07, '#f0443a', 'center');
      } else if (S.lv === 'castelo') { w = W * 0.036; box(K, W * 0.98 - w * 5.6, H * 0.15, w * 5.6, H * 0.085, '#f1f0ea'); for (i = 0; i < 5; i++) heart(c, W * 0.98 - w * 5.6 + w * (i + 0.8), H * 0.194, w * 0.82, i < S.hearts); K.tag('ONDA ' + Math.min(S.stages, S.wave + 1) + ' DE ' + S.stages, W * 0.02, H * 0.19, H * 0.036, '#fff', 'left'); }
      else if (S.clock <= 5 && S.clock > 0) K.text(String(Math.ceil(S.clock)), W / 2, H * 0.32, H * (0.16 + (S.clock % 1) * 0.06), '#f0443a', 'center', INK);
      if (K.three) { for (i = 0; i < n; i++) bow3(K, S, S.ps[i], n); for (i = 0; i < n && n > 1; i++) K.tag(K.seat(S.ps[i].id).name || '', W / 2 * (1 + S.ps[i].sx), H * 0.965, H * 0.031, K.color(S.ps[i].id), 'center'); } else for (i = 0; i < n; i++) bow(K, S, S.ps[i], n); for (i = 0; i < n; i++) sight(K, S, S.ps[i], n);
      if (S.stage === 0 && S.shot === 0 && S.wave === 0 && (S.tgt || S.lv === 'castelo' ? 1 : S.clock > 80)) { var idle = true; for (i = 0; i < n; i++) if (S.ps[i].d > 0 || S.ps[i].k || S.ps[i].n) idle = false; if (idle) K.tag('SEGURE O BOTÃO PARA PUXAR E SOLTE', W / 2, H * 0.68, H * 0.04, '#ffce1f', 'center'); }
    },
    fx: function (K, f, S, G) {
      var col = f.slot === undefined ? '#fff' : K.color(f.slot), few = S.tgt || S.ps.length < 2;
      if (f.k === 'pull') { if (few) K.sfx('pick'); } else if (f.k === 'full') { if (few) K.sfx('count'); }
      else if (f.k === 'shoot') K.sfx('throw');
      else if (f.k === 'ring') { K.sfx(f.n ? 'hit' : 'out'); if (f.n > 6) K.sfx('score'); K.shake(f.n === 10 ? 10 : f.n ? 4 : 0); if (f.n) { K.burst(f.x, f.y, f.z - 0.1, col, 6 + f.n, 1.6, 0.4, 0.07, 1.5); K.ring(f.x, f.y, f.z - 0.1, '#fff', 0.5, 0.35); } K.float(f.x, f.y + 0.3, f.z, f.n ? '+' + f.n : 'FORA!', col); }
      else if (f.k === 'bull') { K.sfx('goal'); K.sfx('power'); K.confetti(60); }
      else if (f.k === 'prize') { K.sfx(f.i === 'x' ? 'boom' : f.i === 'b' ? 'pop' : f.i === 'o' ? 'power' : 'score'); K.burst(f.x, f.y, f.z, f.i === 'x' ? '#ff8a3d' : f.i === 'a' ? '#f0443a' : f.i === 'b' ? '#ff7ac0' : '#ffce1f', f.i === 'x' ? 26 : 14, 2.6, 0.5, 0.1, 2); if (f.i === 'x') K.shake(14); K.float(f.x, f.y + 0.4, f.z, (f.n > 0 ? '+' : '') + f.n + (f.row === 4 || f.row === 8 ? ' SEQUÊNCIA!' : ''), col); }
      else if (f.k === 'dent') { K.sfx('bump'); K.burst(f.x, f.y, f.z, '#c98b4b', 8, 2, 0.4, 0.09, 2); K.float(f.x, f.y + 1, f.z, f.i === 'e' ? 'ESCUDO!' : 'TOC!', '#fff'); }
      else if (f.k === 'down') { K.sfx(f.i === 'g' ? 'boom' : 'hit'); K.sfx('pop'); if (f.i === 'g') K.shake(14); K.burst(f.x, f.y + 0.9, f.z, '#fff', f.i === 'g' ? 30 : 14, 3, 0.5, 0.16, 3); K.ring(f.x, 0.05, f.z, '#fff', f.i === 'g' ? 2 : 1); K.float(f.x, f.y + 1.9, f.z, (f.h ? 'NA CABEÇA! ' : '') + '+' + f.n, col); }
      else if (f.k === 'breach') { K.sfx('boom'); K.shake(18); K.burst(f.x, 1.6, f.z, '#b9b7ac', 24, 3, 0.6, 0.16, 4); K.float(f.x, 2.4, f.z + 0.5, 'O MURO TREMEU!', '#f0443a'); }
      else if (f.k === 'miss') { K.burst(f.x, f.y, f.z, '#e8c787', 5, 1, 0.3, 0.07, 1.5); if (few) K.sfx('bump'); }
    },
    hud: function (slot, S) { var i, p = null; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id === slot) p = S.ps[i]; return { text: p ? p.n + ' pts' : '' }; },
  };
  if (window.MotionTV) window.MotionTV.register('arco', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('arco', game); }); }
})();
