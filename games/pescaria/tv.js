'use strict';
// Pescaria na TV: câmera alta atrás do píer, lago inteiro à vista. No gelo os bonecos ficam de frente. Só desenho; regras em ./sim.js.
(function () {
  var INK = '#0f0f14', PIER = 0.7, PI = Math.PI;
  // nome, cor, barriga, detalhe, forma, altura/comprimento — mesma ordem de SP em sim.js
  var SP = [
    ['Lambari metido', '#c9d6e6', '#ffffff', '#f0443a', 'fish', 0.34], ['Tilápia de feira', '#ff9fb8', '#ffe0e8', '#e2557d', 'fish', 0.52], ['Traíra fofoqueira', '#8a6a3c', '#d9c08a', '#4d381b', 'fish', 0.3], ['Tucunaré pintoso', '#ffb01f', '#fff0a8', '#35553a', 'stripe', 0.44],
    ['Pintado sem tinta', '#a7b0bd', '#f4f4f4', '#23232c', 'cat', 0.27], ['Pirarucu chefão', '#5d7d5a', '#e6e2c0', '#e23a2e', 'scale', 0.29], ['Dourado de novela', '#ffce1f', '#fff3b0', '#ff8a3d', 'fish', 0.44],
    ['Bota velha', '#8a5a34', '#6b4323', '#ffce1f', 'boot', 0.8], ['Pneu careca', '#33333c', '#6f6f7b', '#fff', 'tire', 1], ['Lata de sardinha', '#c3cad4', '#f0443a', '#fff', 'can', 0.6],
    ['Sardinha sem lata', '#8fb6dc', '#ffffff', '#2b5f96', 'fish', 0.26], ['Baiacu bravo', '#ffd34d', '#fff7d6', '#c57a16', 'puff', 0.86], ['Robalo sonso', '#b5c7a8', '#ffffff', '#4b5b41', 'fish', 0.32], ['Polvo abraçador', '#e667a8', '#ffc3e0', '#a12d6c', 'octo', 1], ['Atum bombado', '#2f5fa8', '#dfe9f5', '#ffce1f', 'fish', 0.4], ['Peixe-espada ninja', '#4a5fb0', '#dde2f7', '#f0443a', 'sword', 0.24],
    ['Truta de cachecol', '#7fc4a0', '#f3ffe9', '#f0443a', 'scarf', 0.34], ['Salmão chique', '#ff8a6a', '#ffe1d4', '#0f0f14', 'hat', 0.38], ['Bacalhau friorento', '#9aa7a0', '#eef2ee', '#3db4f2', 'beanie', 0.42], ['Só a espinha', '#fff', '#fff', '#fff', 'bone', 0.4],
  ];
  var LOOK = {   // céu, céu 2, água, água funda, brilho, morro, morro 2
    lagoa: ['#5cc4f5', '#c9eefb', '#2fa8c9', '#1b7fa8', '#8fe0ee', '#4fae57', '#2f8a4c'],
    encomenda: ['#ff9a5c', '#ffd79a', '#3a9d9a', '#22736f', '#ffd79a', '#b5653f', '#7f4430'],
    mar: ['#3a86d8', '#a8dcf7', '#1f6fc0', '#134a90', '#7cc0f0', '#6f86a8', '#4d6386'],
    gelo: ['#141a3f', '#2f3f7f', '#0d2238', '#0d2238', '#fff', '#5c6fae', '#8195cf'],
  };
  var jumps = [], toys = {}, bang = 0, pop = [0, 0, 0], warned = 0;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function comma(v) { return v.toFixed(1).replace('.', ',') + ' kg'; }

  // ---------- desenho do peixe (de lado, focinho para a direita), L = comprimento em pixels ----------
  function art(K, k, x, y, L, rot, flip, wig) {
    var c = K.ctx, s = SP[k] || SP[0], h = L * s[5] / 2, lw = Math.max(2, L * 0.026), i, t = Math.sin((wig || 0)) * L * 0.05, f = s[4];
    c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (flip) c.scale(-1, 1); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round';
    function dot(px, py, r, col, st) { c.beginPath(); c.arc(px, py, r, 0, PI * 2); c.fillStyle = col; c.fill(); if (st) c.stroke(); }
    function shape(a, col) { c.beginPath(); c.moveTo(a[0], a[1]); for (var j = 2; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]); c.closePath(); c.fillStyle = col; c.fill(); c.stroke(); }
    if (f === 'boot') { shape([-L * 0.3, -h, L * 0.08, -h, L * 0.08, h * 0.1, L * 0.45, h * 0.3, L * 0.5, h * 0.75, -L * 0.3, h * 0.75], s[1]); shape([-L * 0.33, h * 0.75, L * 0.52, h * 0.75, L * 0.52, h, -L * 0.33, h], s[2]); shape([-L * 0.34, -h * 1.1, L * 0.12, -h * 1.1, L * 0.12, -h * 0.75, -L * 0.34, -h * 0.75], s[2]); c.strokeStyle = s[3]; for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-L * 0.02, -h * 0.5 + i * h * 0.3); c.lineTo(L * 0.1, -h * 0.42 + i * h * 0.3); c.stroke(); } c.restore(); return; }
    if (f === 'tire') { dot(0, 0, L * 0.42, s[1], 1); for (i = 0; i < 10; i++) { c.save(); c.rotate(i * PI / 5); c.beginPath(); c.moveTo(L * 0.34, 0); c.lineTo(L * 0.41, 0); c.strokeStyle = s[2]; c.stroke(); c.restore(); } c.strokeStyle = INK; dot(0, 0, L * 0.22, '#bfe6ee', 1); c.restore(); return; }
    if (f === 'can') { c.fillStyle = s[1]; c.fillRect(-L * 0.42, -h * 0.7, L * 0.84, h * 1.4); c.strokeRect(-L * 0.42, -h * 0.7, L * 0.84, h * 1.4); c.fillStyle = s[2]; c.fillRect(-L * 0.42, -h * 0.25, L * 0.84, h * 0.7); c.strokeRect(-L * 0.42, -h * 0.25, L * 0.84, h * 0.7); shape([-L * 0.42, -h * 0.7, -L * 0.2, -h * 1.5, L * 0.5, -h * 1.5, L * 0.42, -h * 0.7], '#e9edf2'); c.restore(); return; }
    if (f === 'bone') { c.strokeStyle = INK; for (var pass = 0; pass < 2; pass++) { c.strokeStyle = pass ? '#fff' : INK; c.lineWidth = pass ? L * 0.05 : L * 0.05 + lw * 2; c.beginPath(); c.moveTo(-L * 0.42, 0); c.lineTo(L * 0.25, 0); for (i = 0; i < 4; i++) { c.moveTo(-L * 0.25 + i * L * 0.13, -h * (0.5 + i * 0.12)); c.lineTo(-L * 0.2 + i * L * 0.13, h * (0.5 + i * 0.12)); } c.moveTo(-L * 0.42, 0); c.lineTo(-L * 0.5, -h * 0.6); c.moveTo(-L * 0.42, 0); c.lineTo(-L * 0.5, h * 0.6); c.stroke(); } c.lineWidth = lw; c.strokeStyle = INK; shape([L * 0.2, -h * 0.75, L * 0.5, h * 0.1, L * 0.2, h * 0.75], '#fff'); dot(L * 0.29, -h * 0.12, L * 0.035, INK); c.restore(); return; }
    if (f === 'octo') { for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo((i - 2.5) * L * 0.09, L * 0.02); c.quadraticCurveTo((i - 2.5) * L * 0.2, L * 0.24, (i - 2.5) * L * 0.17 + Math.sin(K.time * 7 + i) * L * 0.05, L * 0.42); c.lineWidth = L * 0.09 + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = L * 0.09; c.strokeStyle = s[1]; c.stroke(); } c.lineWidth = lw; c.strokeStyle = INK; dot(0, -L * 0.12, L * 0.3, s[1], 1); dot(-L * 0.1, -L * 0.12, L * 0.075, '#fff', 1); dot(L * 0.12, -L * 0.12, L * 0.075, '#fff', 1); dot(-L * 0.085, -L * 0.1, L * 0.035, INK); dot(L * 0.135, -L * 0.1, L * 0.035, INK); dot(L * 0.02, L * 0.04, L * 0.04, INK); c.restore(); return; }
    if (f === 'puff') for (i = 0; i < 12; i++) { c.save(); c.rotate(i * PI / 6 + 0.2); shape([L * 0.32, -L * 0.05, L * 0.48, 0, L * 0.32, L * 0.05], s[3]); c.restore(); }
    // rabo, corpo, barriga
    shape([-L * 0.32, 0, -L * 0.5, -h * (f === 'puff' ? 0.4 : 1) + t, -L * 0.43, t, -L * 0.5, h * (f === 'puff' ? 0.4 : 1) + t], s[3]);
    if (f !== 'puff') shape([-L * 0.08, -h * 0.8, L * 0.02, -h * 1.45, L * 0.2, -h * 0.75], s[3]);
    if (f === 'sword') shape([L * 0.3, -h * 0.25, L * 0.78, 0, L * 0.3, h * 0.2], '#e9edf2');
    function body() { c.beginPath(); c.moveTo(L * 0.44, h * 0.05); c.bezierCurveTo(L * 0.3, -h * 1.3, -L * 0.12, -h * 1.15, -L * 0.36, -h * 0.12); c.lineTo(-L * 0.36, h * 0.12); c.bezierCurveTo(-L * 0.12, h * 1.15, L * 0.3, h * 1.3, L * 0.44, h * 0.05); c.closePath(); }
    if (f === 'puff') { c.beginPath(); c.arc(0, 0, L * 0.34, 0, PI * 2); } else body();
    c.fillStyle = s[1]; c.fill(); c.save(); c.clip(); c.fillStyle = s[2]; c.beginPath(); c.arc(L * 0.05, h * 0.35 + L * 0.5, L * 0.5, 0, PI * 2); c.fill();
    if (f === 'stripe') { c.fillStyle = s[3]; for (i = 0; i < 3; i++) c.fillRect(-L * 0.2 + i * L * 0.14, -h * 1.2, L * 0.055, h * 1.6); dot(-L * 0.31, -h * 0.05, L * 0.03, s[3]); }
    if (f === 'cat') for (i = 0; i < 12; i++) dot(-L * 0.28 + (i * 0.37 % 0.56) * L, -h * 0.7 + (i % 4) * h * 0.24, L * 0.018, s[3]);
    if (f === 'scale') { c.lineWidth = lw * 0.6; c.strokeStyle = 'rgba(15,15,20,.4)'; for (i = 0; i < 14; i++) { c.beginPath(); c.arc(-L * 0.28 + (i % 7) * L * 0.075, -h * 0.5 + Math.floor(i / 7) * h * 0.45, L * 0.04, -PI / 2, PI / 2); c.stroke(); } c.fillStyle = s[3]; c.fillRect(-L * 0.4, -h, L * 0.14, h * 2); }
    c.restore(); c.lineWidth = lw; c.strokeStyle = INK; if (f === 'puff') { c.beginPath(); c.arc(0, 0, L * 0.34, 0, PI * 2); } else body(); c.stroke();
    if (f === 'cat') { c.beginPath(); c.moveTo(L * 0.4, h * 0.2); c.quadraticCurveTo(L * 0.5, h * 0.9, L * 0.4, h * 1.5); c.moveTo(L * 0.38, h * 0.3); c.quadraticCurveTo(L * 0.4, h * 1.1, L * 0.28, h * 1.6); c.stroke(); }
    if (f === 'scarf') { c.fillStyle = s[3]; c.fillRect(L * 0.1, -h * 0.95, L * 0.09, h * 1.95); c.strokeRect(L * 0.1, -h * 0.95, L * 0.09, h * 1.95); shape([L * 0.11, h * 0.8, L * 0.18, h * 0.8, L * 0.12, h * 1.7, L * 0.03, h * 1.6], s[3]); }
    if (f === 'hat') { c.fillStyle = INK; c.fillRect(L * 0.12, -h * 1.05, L * 0.26, L * 0.04); c.fillRect(L * 0.17, -h * 1.05 - L * 0.16, L * 0.16, L * 0.17); c.fillStyle = '#f0443a'; c.fillRect(L * 0.17, -h * 1.05 - L * 0.045, L * 0.16, L * 0.035); }
    if (f === 'beanie') { c.beginPath(); c.arc(L * 0.22, -h * 0.72, L * 0.12, PI * 0.95, PI * 2.1); c.closePath(); c.fillStyle = s[3]; c.fill(); c.stroke(); dot(L * 0.2, -h * 0.72 - L * 0.14, L * 0.04, '#fff', 1); }
    var ex = f === 'puff' ? L * 0.15 : L * 0.27, er = Math.max(L * 0.045, 2.5); dot(ex, -h * 0.22, er * 1.35, '#fff', 1); dot(ex + er * 0.35, -h * 0.2, er * 0.7, INK);
    c.beginPath(); if (f === 'puff') c.arc(L * 0.24, L * 0.07, L * 0.05, 0, PI * 2); else { c.moveTo(L * 0.42, h * 0.22); c.lineTo(L * 0.32, h * 0.3); } c.stroke();
    c.restore();
  }

  // ---------- versão 3D (K.three): peixe, mato, casas e barcos sólidos ----------
  function mul(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  function slab(K, pts, T, col, dark, lw) {   // chapa grossa: frente, fundo e bordas
    var i, n = pts.length, b = [], j; for (i = 0; i < n; i++) b.push([pts[i][0] + T[0], pts[i][1] + T[1], pts[i][2] + T[2]]); K.poly(b, dark || col, INK, lw || 2); for (i = 0; i < n; i++) { j = (i + 1) % n; K.poly([pts[i], pts[j], b[j], b[i]], dark || col, INK, lw || 2); } K.poly(pts, col, INK, lw || 2);
  }
  function mounds(K, z, n, half, h, r, col, seed) { var i; for (i = 0; i < n; i++) K.solid('dome', [-half + (i + 0.5) * 2 * half / n + Math.sin(i * 3 + seed) * r * 0.2, -0.5, z + i % 2 * 4], [r * (0.9 + (i * 7 + seed) % 5 * 0.1), 0, 0], [0, h * (0.65 + (i * 3 + seed) % 4 * 0.16), 0], [0, 0, r * 0.5], col, { edge: false }); }
  // X = focinho, Y = costas (unitários), L em metros
  function fish3(K, k, p, L, X, Y, wig) {
    var s = SP[k] || SP[0], h = L * s[5] / 2, f = s[4], Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], t = Math.sin(wig || 0) * L * 0.07, i, j, a, r, no = { ink: false };
    function at(x, y, z) { return [p[0] + X[0] * x + Y[0] * y + Z[0] * z, p[1] + X[1] * x + Y[1] * y + Z[1] * z, p[2] + X[2] * x + Y[2] * y + Z[2] * z]; }
    function egg(x, y, z, rx, ry, rz, col, o) { K.solid(rx + ry > L * 0.3 ? 'ball' : 'dot', at(x, y, z), mul(X, rx), mul(Y, ry), mul(Z, rz), col, o); }
    function band(x, w, ry, rz, col) { K.solid('cyl', at(x, 0, 0), mul(Y, ry), mul(X, w), mul(Z, rz), col, no); }
    function tb(x, y, z, x2, y2, z2, r2, col, o) { K.tube(at(x, y, z), at(x2, y2, z2), r2, col, o); }
    function eyes(x, y, z, r2) { for (var q = -1; q < 2; q += 2) { egg(x, y, z * q, r2 * 1.3, r2 * 1.3, r2 * 0.7, '#ffffff'); egg(x + r2 * 0.35, y, (z + r2 * 0.5) * q, r2 * 0.65, r2 * 0.65, r2 * 0.4, INK, no); } }
    function fin3(a2, w, col) { var q = [], i2; for (i2 = 0; i2 < a2.length; i2 += 2) q.push(at(a2[i2], a2[i2 + 1], -w)); slab(K, q, mul(Z, w * 2), col, col); }
    if (f === 'boot') { tb(-L * 0.11, -h * 0.5, 0, -L * 0.11, h * 0.85, 0, L * 0.19, s[1]); tb(-L * 0.11, h * 0.75, 0, -L * 0.11, h * 1.05, 0, L * 0.22, s[2]); egg(L * 0.12, -h * 0.45, 0, L * 0.36, h * 0.42, L * 0.2, s[1]); egg(L * 0.08, -h * 0.85, 0, L * 0.42, h * 0.16, L * 0.22, s[2]); for (i = 0; i < 3; i++) tb(L * 0.02, h * (0.4 - i * 0.3), L * 0.17, L * 0.07, h * (0.34 - i * 0.3), -L * 0.17, L * 0.025, s[3], no); return; }
    if (f === 'tire') { K.torus(p, L * 0.32, s[1], Z, 4.6); K.torus(p, L * 0.24, s[2], Z, 1.6); for (i = 0; i < 12; i++) { a = i / 12 * PI * 2; tb(Math.cos(a) * L * 0.45, Math.sin(a) * L * 0.45, -L * 0.07, Math.cos(a) * L * 0.45, Math.sin(a) * L * 0.45, L * 0.07, L * 0.022, s[2], no); } return; }
    if (f === 'can') { K.solid('box', p, mul(X, L * 0.84), mul(Y, h * 1.4), mul(Z, L * 0.5), s[1]); K.solid('box', at(0, -h * 0.1, 0), mul(X, L * 0.86), mul(Y, h * 0.75), mul(Z, L * 0.52), s[2]); slab(K, [at(-L * 0.42, h * 0.7, -L * 0.25), at(L * 0.42, h * 0.7, -L * 0.25), at(L * 0.36, h * 1.7, -L * 0.4), at(-L * 0.36, h * 1.7, -L * 0.4)], mul(Z, L * 0.03), '#e9edf2'); for (i = -1; i < 2; i++) egg(i * L * 0.22, h * 0.75, 0, L * 0.09, h * 0.2, L * 0.2, '#8fb6dc'); return; }
    if (f === 'bone') { tb(-L * 0.42, 0, 0, L * 0.25, 0, 0, L * 0.03, '#ffffff'); for (i = 0; i < 4; i++) { a = h * (0.5 + i * 0.12); tb(-L * 0.25 + i * L * 0.13, a, 0, -L * 0.2 + i * L * 0.13, -a, 0, L * 0.022, '#ffffff'); } tb(-L * 0.42, 0, 0, -L * 0.52, h * 0.6, 0, L * 0.028, '#ffffff'); tb(-L * 0.42, 0, 0, -L * 0.52, -h * 0.6, 0, L * 0.028, '#ffffff'); K.solid('cone', at(L * 0.34, 0, 0), mul(Y, h * 0.75), mul(X, L * 0.34), mul(Z, h * 0.5), '#ffffff'); eyes(L * 0.27, h * 0.14, h * 0.38, L * 0.035); return; }
    if (f === 'octo') { for (i = 0; i < 8; i++) { a = i / 8 * PI * 2 + 0.3; r = Math.sin(K.time * 7 + i) * L * 0.05; tb(Math.cos(a) * L * 0.14, -L * 0.02, Math.sin(a) * L * 0.14, Math.cos(a) * L * 0.27, -L * 0.22, Math.sin(a) * L * 0.27, L * 0.06, s[1]); tb(Math.cos(a) * L * 0.27, -L * 0.22, Math.sin(a) * L * 0.27, Math.cos(a) * L * 0.32 + r, -L * 0.42, Math.sin(a) * L * 0.32, L * 0.042, s[1]); egg(Math.cos(a) * L * 0.32 + r, -L * 0.42, Math.sin(a) * L * 0.32, L * 0.045, L * 0.045, L * 0.045, s[2]); } egg(0, L * 0.14, 0, L * 0.29, L * 0.32, L * 0.27, s[1]); for (j = -1; j < 2; j += 2) { for (i = -1; i < 2; i += 2) { egg(i * L * 0.11, L * 0.12, j * L * 0.23, L * 0.075, L * 0.085, L * 0.05, '#ffffff'); egg(i * L * 0.1, L * 0.11, j * L * 0.275, L * 0.035, L * 0.04, L * 0.02, INK, no); } egg(0, -L * 0.02, j * L * 0.24, L * 0.05, L * 0.04, L * 0.03, '#7a1d4d'); } return; }
    if (f === 'puff') {
      for (i = 0; i < 20; i++) { a = i * 2.4; r = 1 - (i + 0.5) / 10; j = Math.sqrt(1 - r * r); r = [Math.cos(a) * j, r, Math.sin(a) * j]; if (r[0] > 0.72) continue; K.cone(at(r[0] * L * 0.31, r[1] * L * 0.31, r[2] * L * 0.31), at(r[0] * L * 0.46, r[1] * L * 0.46, r[2] * L * 0.46), L * 0.05, s[3]); }
      fin3([-L * 0.3, 0, -L * 0.5, h * 0.4 + t, -L * 0.45, t, -L * 0.5, -h * 0.4 + t], L * 0.02, s[3]); egg(0, 0, 0, L * 0.34, L * 0.34, L * 0.32, s[1]); egg(L * 0.02, -L * 0.07, 0, L * 0.3, L * 0.285, L * 0.3, s[2], no); eyes(L * 0.19, L * 0.1, L * 0.22, L * 0.05); egg(L * 0.34, -L * 0.02, 0, L * 0.05, L * 0.05, L * 0.07, '#c57a16'); return;
    }
    fin3([-L * 0.3, h * 0.12, -L * 0.52, h + t, -L * 0.43, t, -L * 0.52, -h + t, -L * 0.3, -h * 0.12], L * 0.016, s[3]); fin3([-L * 0.1, h * 0.8, L * 0.0, h * 1.5, L * 0.18, h * 0.8], L * 0.014, s[3]);
    egg(0, 0, 0, L * 0.4, h, h * 0.68, s[1]); egg(L * 0.02, -h * 0.24, 0, L * 0.345, h * 0.77, h * 0.67, s[2], no);
    for (j = -1; j < 2; j += 2) { egg(L * 0.03, -h * 0.2, j * h * 0.72, L * 0.08, h * 0.15, L * 0.02, s[3]); tb(L * 0.355, -h * 0.25, j * h * 0.2, L * 0.28, -h * 0.34, j * h * 0.48, L * 0.009, INK, no); }
    eyes(L * 0.25, h * 0.22, h * 0.52, Math.max(L * 0.038, h * 0.11));
    if (f === 'sword') K.cone(at(L * 0.34, h * 0.05, 0), at(L * 0.82, h * 0.05, 0), h * 0.28, '#e9edf2');
    if (f === 'stripe') { for (i = 0; i < 3; i++) { a = -L * 0.16 + i * L * 0.13; r = Math.sqrt(1 - a * a / (L * L * 0.16)) * 1.03; band(a, L * 0.045, h * r, h * 0.68 * r, s[3]); } for (j = -1; j < 2; j += 2) egg(-L * 0.33, 0, j * h * 0.3, L * 0.03, L * 0.03, L * 0.02, s[3], no); }
    if (f === 'scale') { for (i = 0; i < 10; i++) for (j = -1; j < 2; j += 2) { a = -L * 0.24 + (i % 5) * L * 0.09; r = Math.sqrt(1 - a * a / (L * L * 0.16)); egg(a, h * (i < 5 ? 0.35 : 0.0), j * h * 0.66 * r * (i < 5 ? 0.95 : 1), L * 0.028, L * 0.028, h * 0.06, '#7d9d76', no); } egg(-L * 0.3, 0, 0, L * 0.12, h * 0.72, h * 0.52, s[3], no); }
    if (f === 'cat') { for (i = 0; i < 12; i++) { a = -L * 0.28 + (i * 0.37 % 0.5) * L; r = Math.sqrt(1 - a * a / (L * L * 0.16)); egg(a, h * (0.2 + i % 3 * 0.22) * r, (i % 2 ? 1 : -1) * h * 0.66 * r * (1 - i % 3 * 0.1), L * 0.016, L * 0.016, L * 0.012, s[3], no); } for (j = -1; j < 2; j += 2) { tb(L * 0.36, -h * 0.2, j * h * 0.25, L * 0.45, -h * 0.9, j * h * 0.6, L * 0.01, INK, no); tb(L * 0.45, -h * 0.9, j * h * 0.6, L * 0.38, -h * 1.6, j * h * 0.7, L * 0.008, INK, no); } }
    if (f === 'scarf') { r = 0.97; band(L * 0.12, L * 0.09, h * r * 1.06, h * 0.68 * r * 1.06, s[3]); for (j = -1; j < 2; j += 2) { egg(L * 0.12, -h * 0.55, j * h * 0.66, L * 0.045, L * 0.045, L * 0.03, s[3]); tb(L * 0.12, -h * 0.6, j * h * 0.68, L * 0.08, -h * 1.6, j * h * 0.7, L * 0.03, s[3]); } }
    if (f === 'hat') { K.solid('cyl', at(L * 0.22, h * 0.88, 0), mul(X, L * 0.14), mul(Y, L * 0.025), mul(Z, L * 0.14), '#2b2b36'); K.solid('cyl', at(L * 0.22, h * 0.88 + L * 0.08, 0), mul(X, L * 0.085), mul(Y, L * 0.16), mul(Z, L * 0.085), '#2b2b36'); K.solid('cyl', at(L * 0.22, h * 0.88 + L * 0.03, 0), mul(X, L * 0.09), mul(Y, L * 0.035), mul(Z, L * 0.09), '#f0443a', no); }
    if (f === 'beanie') { K.solid('dome', at(L * 0.2, h * 0.68, 0), mul(X, L * 0.13), mul(Y, L * 0.14), mul(Z, L * 0.11), s[3]); K.solid('cyl', at(L * 0.2, h * 0.72, 0), mul(X, L * 0.14), mul(Y, L * 0.04), mul(Z, L * 0.12), '#ffffff'); egg(L * 0.2, h * 0.68 + L * 0.16, 0, L * 0.04, L * 0.04, L * 0.04, '#ffffff'); }
  }
  function fishAt(K, k, p, L, rot, flip, wig) { var c = Math.cos(rot), n = Math.sin(rot), R = K.R, U = K.UP, d = flip ? -1 : 1, X = [(R[0] * c + U[0] * n) * d, (R[1] * c + U[1] * n) * d, (R[2] * c + U[2] * n) * d]; fish3(K, k, p, L, X, [U[0] * c - R[0] * n, U[1] * c - R[1] * n, U[2] * c - R[2] * n], wig); }
  function palm3(K, x, z, h) {
    var i, a, u, n = 5, P = [], T, l, q, e, w, v; for (i = 0; i <= n; i++) { u = i / n; P.push([x + 0.5 * u * u, h * u, z]); } for (i = 1; i <= n; i++) K.tube(P[i - 1], P[i], 0.26 - i * 0.02, i % 2 ? '#b87a45' : '#a86b38'); T = P[n];
    for (i = 0; i < 7; i++) { a = i / 7 * PI * 2 + 0.3; w = [Math.cos(a), Math.sin(a)]; q = T; for (l = 0; l < 3; l++) { u = [0.28, -0.22, -0.75][l] + Math.sin(K.time * 2 + i) * 0.04 * l; e = [q[0] + w[0] * 0.85, q[1] + u * 0.9, q[2] + w[1] * 0.8]; v = [e[0] - q[0], e[1] - q[1], e[2] - q[2]]; K.solid('ball', [(q[0] + e[0]) / 2, (q[1] + e[1]) / 2, (q[2] + e[2]) / 2], mul(v, 0.62), [0, 0.1, 0], [-v[2] * 0.3 + 0.001, 0, v[0] * 0.3], i % 2 ? '#2f8a4c' : '#43b566'); q = e; } } for (i = 0; i < 3; i++) K.ball(T[0] + Math.cos(i * 2.1 - 1.6) * 0.25, T[1] - 0.2, z + Math.sin(i * 2.1 - 1.6) * 0.25, 0.2, '#7a4a21');
  }
  function gable(K, x, y, z, w, h, d, col, dark, wall) {   // telhado de duas águas, cumeeira ao longo de x
    var a = z - d / 2, b = z + d / 2, l = x - w / 2, r = x + w / 2, i; K.poly([[l, y, a], [l, y, b], [l, y + h, z]], wall, INK, 2); K.poly([[r, y, a], [r, y, b], [r, y + h, z]], wall, INK, 2); K.poly([[l, y, b], [r, y, b], [r, y + h, z], [l, y + h, z]], dark, INK, 3); K.poly([[l, y, a], [r, y, a], [r, y + h, z], [l, y + h, z]], col, INK, 3); K.tube([l, y + h, z], [r, y + h, z], 0.1, dark); K.tube([l, y, a], [r, y, a], 0.09, dark); for (i = 1; i < 6; i++) K.tube([l + w * i / 6, y + 0.03, a - 0.02], [l + w * i / 6, y + h, z - 0.02], 0.045, dark, { ink: false });
  }
  function lily(K, x, z, r, fl) { var i, a; K.cyl(x, -0.02, z, r, 0.07, '#2f8a4c', '#57c46f'); K.tube([x, 0.06, z], [x + r * 0.9, 0.06, z - r * 0.3], 0.03, '#2f8a4c', { ink: false }); if (!fl) return; for (i = 0; i < 6; i++) { a = i / 6 * PI * 2; K.cone([x + Math.cos(a) * 0.06, 0.08, z + Math.sin(a) * 0.06], [x + Math.cos(a) * 0.3, 0.32, z + Math.sin(a) * 0.3], 0.1, i % 2 ? '#ff7ac0' : '#ff9fd2'); } K.ball(x, 0.17, z, 0.1, '#ffce1f'); }
  function lake3(K, S) {
    var L = LOOK[S.lv] || LOOK.lagoa, i, x, z, w, sea = S.lv === 'mar', enc = S.lv === 'encomenda', t = K.time, shore = 17.4, lab;
    K.sky(L[0], L[1]); if (enc) K.solid('ball', [-7, 6, 62], [5, 0, 0], [0, 5, 0], [0, 0, 1], '#fff3b0', { flat: true });
    for (i = 0; i < 5; i++) K.cloud(((i * 17 + t * 0.4) % 84) - 42, 5.6 + i % 2 * 1.6, 54 + i % 3 * 3, 1.05 + i % 3 * 0.2, enc ? '#fff0d8' : '#ffffff');
    mounds(K, 46, 6, 46, 8, 11, L[6], 1); mounds(K, 39, 7, 42, 4.4, 8, L[5], 4);
    K.floor(-60, -20, 60, sea ? 38 : shore + 0.2, L[2]); K.floor(-60, 9, 60, sea ? 38 : shore + 0.2, L[3]);
    for (i = 0; i < 9; i++) { x = -28 + i * 7; K.poly([[x, 0, 9.05], [x + 3.5, 0, 8.1 + Math.sin(t + i) * 0.35], [x + 7, 0, 9.05]], L[3]); }
    if (!sea) {
      K.box(0, -0.5, shore + 0.5, 120, 0.8, 1, '#e3c07a'); K.box(0, -0.5, 29, 120, 1.15, 22, L[5], { top: L[5] });
      for (i = 0; i < 13; i++) { x = -19 + i * 3.1 + Math.sin(i * 5) * 0.8; K.egg(x, 0.05, shore - 0.15 + i % 2 * 0.25, 0.5 + i % 3 * 0.2, 0.34 + i % 2 * 0.14, 0.4, i % 3 ? '#a7b0bd' : '#8a93a0'); }
      for (i = 0; i < 10; i++) { x = -18 + i * 4 + (i % 2) * 0.8; if (x > (enc ? 6.4 : 6.9) && x < (enc ? 16.6 : 12.8)) continue; K.tree(x, 0.6, shore + 2.4 + i % 3 * 1.3, 1.25 + i % 3 * 0.22, i & 1 ? '#35a052' : '#57bf5d'); }
      for (i = 0; i < 8; i++) { x = -16 + i * 4.3; if (x > 7 && x < 16) continue; K.egg(x, 0.75, shore + 1.3, 0.75, 0.5, 0.5, i % 2 ? '#43a54e' : '#2a8243'); }
      if (enc) {
        K.box(11.4, 0.6, shore + 2.4, 7, 2.3, 2, '#ffffff'); gable(K, 11.4, 2.9, shore + 2.4, 7.5, 1.3, 2.9, '#f0443a', '#b8322a', '#ffffff');
        for (i = 0; i < 7; i++) K.poly([[8 + i * 0.97, 2.05, shore + 1.36], [8.97 + i * 0.97, 2.05, shore + 1.36], [8.97 + i * 0.97, 1.6, shore + 0.6], [8 + i * 0.97, 1.6, shore + 0.6]], i % 2 ? '#ffffff' : '#3db4f2', INK, 2);
        K.box(9, 0.6, shore + 1.38, 0.9, 1, 0.1, '#7a4a21'); K.box(12.6, 0.6, shore + 1.2, 3.6, 0.55, 0.7, '#9adcff', { top: '#dff4ff' }); for (i = 0; i < 4; i++) fish3(K, [0, 1, 3, 2][i], [11.3 + i * 0.85, 1.28, shore + 1.1], 0.75, [1, 0, 0], [0, 0.5, 0.86], 0);
        K.box(11.4, 2.95, shore + 0.95, 5.2, 1.1, 0.16, '#fff3b0'); lab = K.label('PEIXARIA', INK, '#fff3b0'); K.pic(lab, [11.4, 3.5, shore + 0.84], 0.95 * lab.width / 96, 0.95, { x: [1, 0, 0], y: [0, 1, 0] });
      } else {
        K.box(9.8, 0.6, shore + 1.6, 3, 1.7, 1.6, '#ff8a3d'); gable(K, 9.8, 2.3, shore + 1.6, 3.6, 1.3, 2.5, '#f0443a', '#b8322a', '#ff8a3d'); K.box(10.7, 2.9, shore + 2.1, 0.45, 1.3, 0.45, '#b5653f', { top: '#3a3a4c' }); K.box(9.4, 0.6, shore + 0.78, 0.8, 1.15, 0.1, '#7a4a21'); K.ball(9.65, 1.15, shore + 0.7, 0.06, '#ffce1f'); K.box(10.55, 1.1, shore + 0.78, 0.7, 0.65, 0.1, '#ffffff'); K.box(10.55, 1.17, shore + 0.74, 0.54, 0.51, 0.08, '#a8e6ff');
        for (i = 0; i < 3; i++) K.egg(10.9 + Math.sin(t + i) * 0.1 + i * 0.25, 4.6 + i * 0.55 + t * 0.4 % 0.5, shore + 2.1, 0.22 + i * 0.1, 0.2 + i * 0.08, 0.2, '#ffffff');
      }
      for (i = 0; i < 12; i++) { x = i < 6 ? -13.8 + i * 0.42 : 11.7 + (i - 6) * 0.42; z = 12 + i % 3 * 0.6; w = Math.sin(t + i) * 0.12; K.tube([x, -0.1, z], [x + w, 1.5 + i % 3 * 0.3, z], 0.045, '#2a6b3a'); K.rod([x + w, 1.3 + i % 3 * 0.3, z], [x + w * 1.2, 1.8 + i % 3 * 0.3, z], 0.11, '#7a4a21'); K.tube([x, 0, z], [x + 0.35 + w, 0.95, z - 0.1], 0.035, '#43a54e'); }
      for (i = 0; i < 6; i++) { x = i < 3 ? -12.4 + i * 0.95 : 10.4 + (i - 3) * 0.95; z = 5.5 + (i * 1.7 % 3); lily(K, x, z + Math.sin(t * 0.6 + i) * 0.08, 0.55, i % 2); }
    } else {
      K.solid('dome', [-9.6, -0.05, 30], [3.1, 0, 0], [0, 0.55, 0], [0, 0, 1.6], '#e8cf8c'); palm3(K, -9.6, 30, 2.7); K.egg(-7.6, 0.3, 29.2, 0.5, 0.4, 0.4, '#a7b0bd');
      for (i = 0; i < 4; i++) K.egg(10.5 + [-1.5, -0.5, 0.7, 1.6][i], 0, 30.4 - i % 2 * 0.5, 0.8, 0.5, 0.6, i % 2 ? '#8a93a0' : '#a7b0bd');
      for (i = 0; i < 4; i++) K.cyl(10.5, 0.2 + i * 0.95, 31, 1.0 - i * 0.07, 0.95, i % 2 ? '#f0443a' : '#ffffff'); K.cyl(10.5, 4, 31, 1.0, 0.14, '#3a3a4c'); K.cyl(10.5, 4.14, 31, 0.5, 0.75, '#ffce1f'); K.cone([10.5, 4.89, 31], [10.5, 5.6, 31], 0.85, '#f0443a'); K.ball(10.5, 5.65, 31, 0.12, '#ffce1f'); K.box(10.5, 0.2, 30, 0.5, 0.75, 0.2, '#7a4a21');
      if (Math.sin(t * 2) > 0) K.poly([[10.3, 4.5, 30], [-34, 7.6, 30], [-34, 4.4, 30]], 'rgba(255,240,150,.28)');
      for (i = 0; i < 2; i++) { x = -3 + i * 5 + Math.sin(t * 0.2 + i * 2) * 1.5; z = 33 - i * 3; K.egg(x, 0.1, z, 1.1, 0.35, 0.4, i ? '#ff8a3d' : '#35d07f'); K.tube([x, 0.2, z], [x, 2.6, z], 0.05, '#8a5a34'); slab(K, [[x + 0.1, 0.6, z], [x + 1, 0.7, z], [x + 0.1, 2.5, z]], [0, 0, 0.06], '#ffffff'); }
      for (i = 0; i < 3; i++) { x = -4 + i * 3 + Math.sin(t * 0.5 + i) * 2; z = 5.4 + i * 0.4 + Math.sin(t * 0.9 + i * 2) * 0.25; w = Math.sin(t * 6 + i) * 0.25; K.egg(x, z, 26, 0.3, 0.14, 0.14, '#ffffff'); K.tube([x, z, 26], [x - 0.5, z + w, 26], 0.06, '#ffffff'); K.tube([x, z, 26], [x + 0.5, z + w, 26], 0.06, '#ffffff'); }
    }
    for (i = 0; i < (sea ? 22 : 34); i++) { z = 2.4 + (i * 2.63 % 14.6); x = ((i * 5.31 + t * (0.25 + i % 3 * 0.12)) % 30) - 15; w = 0.35 + i % 4 * 0.16 + Math.sin(t * 1.6 + i) * 0.12; K.path([[x - w, 0.01, z], [x, 0.01, z + 0.1], [x + w, 0.01, z]], L[4], 0.055); }
  }
  function dock3(K, S) {
    var i, x; for (i = -6; i <= 6; i++) { K.cyl(i * 2.2 + 1.1, -0.6, 1.3, 0.2, PIER + 0.72, '#8a5a34', '#b57a45'); K.disc(i * 2.2 + 1.1, 0.012, 1.3, 0.34 + Math.sin(K.time * 2 + i) * 0.04, null, 'rgba(255,255,255,.7)', 'y', 2); }
    K.floor(-20, 1.5, 20, 2.3, 'rgba(5,30,50,.28)', null, 0.008); K.box(0, PIER - 0.34, 1.12, 40, 0.26, 0.2, '#8a5a34');
    for (i = -9; i <= 9; i++) K.box(i * 1.72, PIER - 0.14, -2.2, 1.71, 0.14, 6.9 + (i * 7 % 3) * 0.1, '#8a5a34', { top: i % 2 ? '#cf9560' : '#c48a55' });
    for (i = -9; i <= 9; i++) { K.ball(i * 1.72 - 0.5, PIER, 1.0, 0.045, '#6b4323', { ink: false }); K.ball(i * 1.72 + 0.5, PIER, 1.0, 0.045, '#6b4323', { ink: false }); }
    for (i = -1; i <= 1 && S.ps.length < 4; i += 2) { x = i * 7.5; fish3(K, i > 0 ? 1 : 3, [x - 0.08, PIER + 0.95, 0.2], 1.0, [0.25, 0.94, -0.2], [-0.94, 0.25, 0], K.time * 3); fish3(K, i > 0 ? 2 : 0, [x + 0.2, PIER + 0.85, 0.1], 0.8, [-0.3, 0.94, -0.1], [0.94, 0.3, 0], K.time * 4); K.cyl(x, PIER, 0.2, 0.44, 0.72, '#3db4f2', '#1b7fa8'); K.torus([x, PIER + 0.72, 0.2], 0.44, '#9adcff', [0, 1, 0], 1.1); K.torus([x, PIER + 0.12, 0.2], 0.45, '#2b8ec4', [0, 1, 0], 0.8); }
  }
  function boat3(K, p, y) {
    var x = p.x, c = K.color(p.id), w = 1.45, i, rim = [[x - w - 0.12, y + 0.65, -1.5], [x + w + 0.12, y + 0.65, -1.5], [x + w + 0.12, y + 0.65, 1.1], [x + 0.85, y + 0.7, 1.75], [x, y + 0.75, 2.2], [x - 0.85, y + 0.7, 1.75], [x - w - 0.12, y + 0.65, 1.1]];
    K.poly([[x - w - 0.35, 0.01, -1.7], [x + w + 0.35, 0.01, -1.7], [x + w + 0.35, 0.01, 1.3], [x, 0.01, 2.5], [x - w - 0.35, 0.01, 1.3]], 'rgba(255,255,255,.5)');
    K.poly([[x - w, y + 0.1, -1.4], [x + w, y + 0.1, -1.4], [x + w, y + 0.1, 1.05], [x + 0.87, y + 0.1, 1.68], [x, y + 0.1, 2.1], [x - 0.87, y + 0.1, 1.68], [x - w, y + 0.1, 1.05]], '#cf9560', INK, 3); for (i = -2; i <= 2; i++) K.line([x + i * 0.5, y + 0.12, -1.4], [x + i * 0.5, y + 0.12, 1.1], 'rgba(60,30,5,.5)', 0.03);
    for (i = 1; i < 7; i++) { var r1 = rim[i], r2 = rim[(i + 1) % 7]; K.poly([[r1[0], y - 0.35, r1[2] * 0.94], [r2[0], y - 0.35, r2[2] * 0.94], r2, r1], c, INK, 2); }
    K.poly([[x - w, y - 0.35, -1.4], [x + w, y - 0.35, -1.4], rim[1], rim[0]], c, INK, 3); K.poly([[x - w - 0.02, y + 0.16, -1.47], [x + w + 0.02, y + 0.16, -1.47], [x + w + 0.07, y + 0.36, -1.5], [x - w - 0.07, y + 0.36, -1.5]], '#ffffff');
    for (i = 0; i < 7; i++) K.tube(rim[i], rim[(i + 1) % 7], 0.085, '#ffffff'); K.box(x, y + 0.3, 0.75, w * 2, 0.1, 0.45, '#b57a45', { top: '#e0a458' });
    K.torus([x - w * 0.55, y + 0.25, -1.62], 0.26, '#ff8a3d', [0, 0, 1], 2.6);
  }
  function snow3(K, S) {
    var i, t = K.time, j, pts, c = K.ctx, x, z, a, r, cols = ['rgba(53,208,127,.5)', 'rgba(61,180,242,.45)', 'rgba(255,122,192,.4)'];
    K.sky('#0f1438', '#33468f'); for (i = 0; i < 40; i++) { c.fillStyle = (i + Math.floor(t * 2)) % 9 ? '#fff' : '#ffce1f'; c.fillRect(i * 211 % 1280, i * 67 % 250, 3, 3); }
    for (j = 0; j < 3; j++) { pts = []; for (i = 0; i <= 14; i++) pts.push([-63 + i * 9, 4.4 + j * 1.7 + Math.sin(i * 0.8 + t * 0.7 + j) * 0.7, 54]); for (i = 14; i >= 0; i--) pts.push([-63 + i * 9, 6.6 + j * 1.9 + Math.sin(i * 0.8 + t * 0.7 + j * 1.4) * 0.9, 54]); K.poly(pts, cols[j]); }
    K.fog = '#4a5fa8'; K.solid('ball', [14, 9, 52], [1.9, 0, 0], [0, 1.9, 0], [0, 0, 0.5], '#fff3b0', { flat: true });
    mounds(K, 38, 7, 42, 4.2, 9, '#8195cf', 2); mounds(K, 31, 7, 36, 2.4, 7, '#b9c8ee', 5); K.floor(-60, -20, 60, 30, '#c3d6f3'); K.poly([[-60, 0, 13], [-12, 0, 11], [5, 0, 13], [22, 0, 11.4], [60, 0, 13], [60, 0, 30], [-60, 0, 30]], '#dfeafb');
    for (i = 0; i < 12; i++) { x = -14 + (i * 5.7 % 28); z = -3 + (i * 3.1 % 13); K.path([[x, 0.01, z], [x + 0.9, 0.01, z + 0.3], [x + 1.3, 0.01, z - 0.2]], '#a9c6ea', 0.06); }
    for (i = 0; i < 9; i++) { x = -15 + i * 3.8; if (Math.abs(x) < 3.5) continue; K.solid('dome', [x, -0.1, 12.6 + i % 3 * 0.8], [1.5 + i % 3 * 0.4, 0, 0], [0, 0.55 + i % 2 * 0.25, 0], [0, 0, 0.9], '#ffffff'); }
    // iglu de blocos com túnel e luz
    K.solid('dome', [0, 0, 15], [2.7, 0, 0], [0, 2.7, 0], [0, 0, 2.7], '#ffffff');
    for (j = 1; j < 4; j++) { a = j * 0.36; r = Math.cos(a) * 2.72; for (i = 0; i < 12; i++) K.tube([-Math.cos(i / 12 * PI) * r, Math.sin(a) * 2.72, 15 - Math.sin(i / 12 * PI) * r], [-Math.cos((i + 1) / 12 * PI) * r, Math.sin(a) * 2.72, 15 - Math.sin((i + 1) / 12 * PI) * r], 0.03, '#a9c6ea', { ink: false, caps: false }); for (i = 0; i < 6; i++) { x = (i + 0.5 + j % 2 * 0.5) / 6.5 * PI; K.tube([-Math.cos(x) * r, Math.sin(a) * 2.72, 15 - Math.sin(x) * r], [-Math.cos(x) * Math.cos(a - 0.36) * 2.72, Math.sin(a - 0.36) * 2.72, 15 - Math.sin(x) * Math.cos(a - 0.36) * 2.72], 0.03, '#a9c6ea', { ink: false, caps: false }); } }
    K.rod([0.5, 0.1, 14], [0.5, 0.1, 11.6], 1.15, '#ffffff'); K.rod([0.5, 0.05, 11.62], [0.5, 0.05, 11.55], 0.85, '#ffce1f', { top: '#ffce1f', flat: true });
    for (i = 0; i < 6; i++) K.pine([-14.5, -5.6, 5.4, 9.2, 13, 16][i], 0, 15.5 + i % 2 * 2, 1.35 + i % 3 * 0.15, '#2f7a63', true);
    K.solid('ball', [-9.6, 0.75, 13.4], [0.9, 0, 0], [0, 0.85, 0], [0, 0, 0.9], '#ffffff'); K.ball(-9.6, 1.95, 13.4, 0.6, '#ffffff'); K.cone([-9.6, 1.95, 12.9], [-9.5, 1.9, 12.2], 0.12, '#ff8a3d'); K.ball(-9.8, 2.12, 12.87, 0.07, INK); K.ball(-9.4, 2.12, 12.87, 0.07, INK); K.cyl(-9.6, 2.4, 13.4, 0.6, 0.08, '#2b2b36'); K.cyl(-9.6, 2.45, 13.4, 0.4, 0.55, '#2b2b36'); K.torus([-9.6, 1.5, 13.4], 0.5, '#f0443a', [0, 1, 0], 2.2);
  }
  function seal3(K, S) {
    var u = Math.sin(clamp(S.ice.seal / 0.8, 0, 1) * PI), y, z = 6.2, i; K.disc(0, 0.01, z, 1.15, '#0d2238', INK, 'y', 4); for (i = 0; i < 10; i++) K.egg(Math.cos(i * 0.628) * 1.25, 0.04, z + Math.sin(i * 0.628) * 1.25, 0.34, 0.14 + i % 3 * 0.05, 0.28, '#ffffff'); if (u <= 0.02) return;
    y = u * 1.9 - 1.0; K.egg(0, y - 0.35, z, 0.78, 1.15, 0.7, '#8a93a8'); K.egg(0, y - 0.5, z - 0.22, 0.56, 0.85, 0.55, '#d7dce8', { ink: false }); K.egg(0, y + 0.55, z - 0.1, 0.62, 0.55, 0.58, '#8a93a8');
    for (i = -1; i < 2; i += 2) { K.egg(i * 0.17, y + 0.38, z - 0.62, 0.22, 0.17, 0.17, '#d7dce8'); K.egg(i * 0.28, y + 0.7, z - 0.58, 0.1, 0.12, 0.07, INK, { ink: false }); K.ball(i * 0.28 + 0.03, y + 0.75, z - 0.65, 0.03, '#ffffff', { ink: false }); K.tube([i * 0.3, y + 0.38, z - 0.7], [i * 0.75, y + 0.44 , z - 0.7], 0.015, INK, { ink: false }); K.tube([i * 0.3, y + 0.33, z - 0.7], [i * 0.75, y + 0.26, z - 0.7], 0.015, INK, { ink: false }); K.solid('ball', [i * 0.85, y - 0.25 + Math.sin(K.time * 14) * 0.12 * i, z - 0.25], [0.34, i * 0.3, 0], [-i * 0.06, 0.1, 0], [0, 0, 0.2], '#77809a'); } K.egg(0, y + 0.52, z - 0.74, 0.1, 0.075, 0.07, INK, { ink: false });
  }
  function hand3(K, x, y, z, h, a, back) { var d = a * PI / 180, s = (0.14 + 0.29 * Math.sin(d)) * h, b = (0.63 - 0.29 * Math.cos(d)) * h, m = Math.sqrt(K.F[0] * K.F[0] + K.F[2] * K.F[2]) || 1, f = (back ? 0.04 : 0.11) * h; return [x + K.R[0] * s + K.UP[0] * b - K.F[0] / m * f, y + K.R[1] * s + K.UP[1] * b, z + K.R[2] * s + K.UP[2] * b - K.F[2] / m * f]; }
  function rod3(K, a, b, bend) {
    var i, u, n = 7, q = a, e, m = [(a[0] + b[0]) / 2 + K.UP[0] * bend, (a[1] + b[1]) / 2 + K.UP[1] * bend + bend * 0.3, (a[2] + b[2]) / 2 + K.UP[2] * bend], d = [m[0] - a[0], m[1] - a[1], m[2] - a[2]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; d = mul(d, 1 / l);
    for (i = 1; i <= n; i++) { u = i / n; e = [0, 1, 2].map(function (k) { return a[k] * (1 - u) * (1 - u) + 2 * m[k] * u * (1 - u) + b[k] * u * u; }); K.tube(q, e, 0.05 - i * 0.004, i === 3 || i === 5 ? '#f0443a' : '#e0a458'); q = e; }
    function on(k) { return [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; } K.rod(on(-0.38), on(0.22), 0.075, '#3a2a24'); K.ball(on(-0.4)[0], on(-0.4)[1], on(-0.4)[2], 0.09, '#ffce1f'); e = on(0.28); K.rod([e[0] - 0.09, e[1] - 0.14, e[2]], [e[0] + 0.09, e[1] - 0.14, e[2]], 0.13, '#c3cad4'); K.ball(a[0], a[1], a[2], 0.1, '#ffffff'); K.ball(b[0], b[1], b[2], 0.05, '#ffffff');
  }
  function bang3(K, x, y, z, h, col) { var g = K.label('!', col, INK); K.pic(g, [x, y, z], h * g.width / 96, h, { near: 0.5 }); }
  function fin3d(K, S, s) {
    var o = toys['s' + s.id] || (toys['s' + s.id] = { x: s.x, d: 1 }), hot = s.who >= 0, d, y = Math.sin(K.time * 4 + s.id) * 0.08, col = hot ? '#f0443a' : '#6b7891', dk = hot ? '#b8322a' : '#515c73'; if (Math.abs(s.x - o.x) > 0.01) o.d = s.x > o.x ? 1 : -1; o.x = s.x; d = o.d;
    K.poly([[s.x - d * 1.6, 0.01, s.z], [s.x, 0.01, s.z + 0.45], [s.x + d * 1.5, 0.01, s.z], [s.x, 0.01, s.z - 0.45]], 'rgba(5,15,45,.55)'); K.disc(s.x, 0.012, s.z, 0.75, null, '#fff', 'y', 3);
    K.egg(s.x + d * 0.1, -0.12 + y, s.z, 1.25, 0.3, 0.38, col); slab(K, [[s.x + d * 0.6, 0.05, s.z - 0.09], [s.x + d * 0.3, 0.55 + y, s.z - 0.08], [s.x - d * 0.1, 1.0 + y, s.z - 0.06], [s.x - d * 0.5, 1.4 + y, s.z - 0.04], [s.x - d * 0.38, 0.7 + y, s.z - 0.07], [s.x - d * 0.6, 0.05, s.z - 0.09]], [0, 0, 0.18], col, dk, 3); slab(K, [[s.x - d * 1.3, 0, s.z - 0.05], [s.x - d * 1.75, 0.65 + y, s.z - 0.04], [s.x - d * 1.6, 0, s.z - 0.05]], [0, 0, 0.1], col, dk, 3);
    if (hot) bang3(K, s.x, 2.1, s.z, 1.1, '#f0443a');
  }

  // sombra do peixe deitada na água
  function shadow(K, S, f) {
    var L = f.L * 1.3, ca = Math.cos(f.a), sa = Math.sin(f.a), s = SP[f.k], w = L * clamp(s[5], 0.26, 0.6) * 0.62, g = Math.sin(K.time * 7 + f.id * 2) * L * 0.09, i, pts = [], gold = f.k === 6, enc = S.lv === 'encomenda', oct = s[4] === 'octo';
    var q = oct ? [[0.4, 0], [0.25, 0.8], [-0.1, 0.8], [-0.5, 1.2], [-0.35, 0.4], [-0.6, 0.3], [-0.6, -0.3], [-0.35, -0.4], [-0.5, -1.2], [-0.1, -0.8], [0.25, -0.8]] : [[0.5, 0], [0.32, 0.62], [0.08, 0.8], [-0.14, 0.62], [-0.33, 0.16], [-0.52, 0.72], [-0.44, 0], [-0.52, -0.72], [-0.33, -0.16], [-0.14, -0.62], [0.08, -0.8], [0.32, -0.62]];
    if (s[4] === 'sword') q[0][0] = 0.8;
    for (i = 0; i < q.length; i++) { var u = q[i][0] * L, v = q[i][1] * w * (oct ? 0.7 : 1) + (q[i][0] < -0.3 ? g : 0); pts.push([f.x + ca * u - sa * v, 0.01, f.z + sa * u + ca * v]); }
    if (gold) { K.disc(f.x, 0.01, f.z, L * (0.62 + Math.sin(K.time * 5) * 0.06), 'rgba(255,240,150,.4)'); K.poly(pts, '#ffce1f', INK, 3); if (Math.random() < 0.2) K.burst(f.x + (Math.random() - 0.5) * L, 0.1, f.z, '#fff3b0', 1, 0.5, 0.6, 0.12, 3); return; }
    if (enc) { K.poly(pts, s[1], 'rgba(15,15,20,.75)', 3); K.disc(f.x + ca * L * 0.3, 0.012, f.z + sa * L * 0.3, L * 0.06, INK); } else K.poly(pts, S.lv === 'mar' ? 'rgba(5,20,60,.5)' : 'rgba(5,45,70,.5)');
  }

  // ---------- cenários ----------
  function tree(K, x, z, h, a, b, palm) {
    if (palm) { K.line([x, 0.3, z], [x + 0.5, h, z], INK, 0.5); K.line([x, 0.3, z], [x + 0.5, h, z], '#a8713f', 0.3); for (var i = 0; i < 6; i++) { var d = i / 5 * PI, X = Math.cos(d) * 1.9, Y = Math.sin(d) * 1.1; K.poly([[x + 0.5, h, z], [x + 0.5 + X * 0.6, h + Y + 0.4, z], [x + 0.5 + X, h + Y - 0.5, z]], i & 1 ? a : b, INK, 2); } return; }
    K.box(x, 0.2, z, 0.5, h * 0.4, 0.4, '#8a5a34'); var q = K.p(x, h * 0.72, z), c = K.ctx, r = h * 0.4 * q.s; c.fillStyle = a; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, r, 0, PI * 2); c.fill(); c.stroke(); c.fillStyle = b; c.beginPath(); c.arc(q.x + r * 0.25, q.y + r * 0.3, r * 0.55, 0, PI * 2); c.fill();
  }
  function hill(K, x, z, w, h, col) { var p = [], i; for (i = 0; i <= 10; i++) p.push([x - w / 2 + w * i / 10, Math.sin(i / 10 * PI) * h, z]); K.poly(p, col, INK, 3); }
  function cloud(K, x, y, z, s) { var q = K.p(x, y, z), c = K.ctx, r = s * q.s, i, o = [[-1, 0, 0.6], [0, -0.3, 0.85], [1, 0, 0.6]]; for (i = 0; i < 6; i++) { c.beginPath(); c.arc(q.x + o[i % 3][0] * r, q.y + o[i % 3][1] * r, o[i % 3][2] * r, 0, PI * 2); if (i < 3) { c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); } else { c.fillStyle = '#fff'; c.fill(); } } }
  function lake(K, S) {
    if (K.three) { lake3(K, S); return; }
    var L = LOOK[S.lv] || LOOK.lagoa, i, x, z, w, sea = S.lv === 'mar', t = K.time, shore = 17.4;
    K.sky(L[0], L[1]);
    if (S.lv === 'encomenda') K.disc(-7, 6, 60, 5, '#fff3b0', INK, 'z', 4);
    for (i = 0; i < 4; i++) cloud(K, ((i * 17 + t * 0.4) % 76) - 38, 6 + i % 2 * 2.4, 52, 2.3);
    hill(K, -22, 44, 34, 8, L[6]); hill(K, 20, 46, 40, 10, L[6]); hill(K, 0, 38, 30, 5, L[5]);
    K.floor(-60, -20, 60, sea ? 38 : shore + 0.2, L[2]); K.floor(-60, 9, 60, sea ? 38 : shore + 0.2, L[3]);
    for (i = 0; i < 9; i++) { x = -28 + i * 7; K.poly([[x, 0, 9.05], [x + 3.5, 0, 8.1 + Math.sin(t + i) * 0.35], [x + 7, 0, 9.05]], L[3]); }
    if (!sea) {
      K.poly([[-60, 0, shore], [60, 0, shore], [60, 0.5, shore + 0.5], [-60, 0.5, shore + 0.5]], '#e3c07a', INK, 3); K.poly([[-60, 0.5, shore + 0.5], [60, 0.5, shore + 0.5], [60, 1, 40], [-60, 1, 40]], L[5], INK, 3);
      for (i = 0; i < 9; i++) if (S.lv === 'lagoa' || i < 6) tree(K, -16 + i * 4 + (i % 2) * 0.8, shore + 2 + i % 3, 3.4 + i % 3 * 0.7, i & 1 ? '#35a052' : '#57bf5d', i & 1 ? '#2a8243' : '#43a54e');
      if (S.lv === 'encomenda') { K.box(11.4, 0.6, shore + 2.4, 7, 2.2, 2, '#fff', { top: '#f0443a' }); K.poly([[7.5, 2.8, shore + 1], [15.3, 2.8, shore + 1], [14.8, 3.9, shore + 1.8], [8, 3.9, shore + 1.8]], '#f0443a', INK, 3); var q = K.p(12, 1.7, shore + 1.3); K.text('PEIXARIA', q.x, q.y, q.s * 0.9, INK); }
      else { K.box(9.8, 0.6, shore + 1.6, 3, 1.7, 1.6, '#ff8a3d', { top: '#ffb27a' }); K.poly([[7.9, 2.3, shore + 0.8], [11.7, 2.3, shore + 0.8], [9.8, 3.7, shore + 0.8]], '#f0443a', INK, 3); K.poly([[9.4, 0.6, shore + 0.79], [10.2, 0.6, shore + 0.79], [10.2, 1.7, shore + 0.79], [9.4, 1.7, shore + 0.79]], '#7a4a21', INK, 2); }
      for (i = 0; i < 10; i++) { x = i < 5 ? -13.6 + i * 0.45 : 11.7 + (i - 5) * 0.45; z = 12 + i % 3 * 0.6; K.line([x, 0, z], [x + Math.sin(t + i) * 0.12, 1.5 + i % 3 * 0.3, z], '#2a6b3a', 0.1); K.line([x + Math.sin(t + i) * 0.12, 1.3 + i % 3 * 0.3, z], [x + Math.sin(t + i) * 0.12, 1.75 + i % 3 * 0.3, z], '#7a4a21', 0.2); }
      for (i = 0; i < 6; i++) { x = i < 3 ? -12.4 + i * 0.9 : 10.4 + (i - 3) * 0.9; z = 5.5 + (i * 1.7 % 3); K.disc(x, 0.015, z + Math.sin(t * 0.6 + i) * 0.08, 0.55, '#43b566', INK, 'y', 2); if (i % 2) K.disc(x, 0.02, z, 0.2, '#ff7ac0', INK, 'y', 2); }
    } else {
      tree(K, -10, 30, 5, '#43b566', '#2f8a4c', true); K.disc(-9.8, 0.02, 30, 2.6, '#e8cf8c', INK, 'y', 3); tree(K, -9, 29.6, 4.2, '#43b566', '#2f8a4c', true);
      K.box(10.5, 0, 31, 1.7, 3.6, 1.7, '#fff'); K.box(10.5, 1.2, 30.98, 1.74, 0.9, 1.74, '#f0443a'); K.box(10.5, 3.6, 31, 1.2, 0.9, 1.2, '#ffce1f'); if (Math.sin(t * 2) > 0) K.poly([[10.5, 4.1, 30], [2, 5.4, 30], [2, 3.4, 30]], 'rgba(255,240,150,.35)');
    }
    for (i = 0; i < 34; i++) { z = 2.4 + (i * 2.63 % 14.6); x = ((i * 5.31 + t * (0.25 + i % 3 * 0.12)) % 30) - 15; w = 0.35 + i % 4 * 0.16 + Math.sin(t * 1.6 + i) * 0.12; K.path([[x - w, 0.01, z], [x, 0.01, z + 0.1], [x + w, 0.01, z]], L[4], 0.055); }
  }
  function dock(K, S) {
    if (K.three) { dock3(K, S); return; }
    var i; for (i = -6; i <= 6; i++) K.box(i * 2.2, -0.6, 1.3, 0.34, 1.3, 0.34, '#6b4323');
    K.floor(-20, 1.6, 20, 2.3, 'rgba(5,30,50,.28)', null, 0.008);
    K.box(0, PIER - 0.35, -2.2, 40, 0.35, 7, '#b57a45', { top: '#cf9560', side: '#8a5a34' });
    for (i = -9; i <= 9; i++) K.line([i * 1.75, PIER + 0.01, -5.4], [i * 1.75, PIER + 0.01, 1.3], 'rgba(15,15,20,.45)', 0.05);
    for (i = -1; i <= 1 && S.ps.length < 4; i += 2) { K.cyl(i * 7.5, PIER, 0.2, 0.42, 0.75, '#3db4f2', '#9adcff'); art(K, i > 0 ? 1 : 3, K.p(i * 7.5, PIER + 0.95, 0.2).x, K.p(i * 7.5, PIER + 0.95, 0.2).y, 52, -PI / 2.6, false, K.time * 3); }
  }
  function boat(K, p, y) {
    if (K.three) { boat3(K, p, y); return; }
    var x = p.x, c = K.color(p.id), w = 1.45;
    K.poly([[x - w - 0.35, 0.01, -1.5], [x + w + 0.35, 0.01, -1.5], [x + w + 0.35, 0.01, 1.3], [x, 0.01, 2.3], [x - w - 0.35, 0.01, 1.3]], 'rgba(255,255,255,.5)');
    K.poly([[x - w, y + 0.1, -1.4], [x + w, y + 0.1, -1.4], [x + w, y + 0.1, 1], [x, y + 0.1, 1.9], [x - w, y + 0.1, 1]], '#cf9560', INK, 3);
    K.poly([[x - w, y + 0.1, 1], [x, y + 0.1, 1.9], [x, y + 0.75, 2.2], [x - w - 0.12, y + 0.65, 1.1]], '#fff', INK, 3); K.poly([[x + w, y + 0.1, 1], [x, y + 0.1, 1.9], [x, y + 0.75, 2.2], [x + w + 0.12, y + 0.65, 1.1]], '#fff', INK, 3);
    K.poly([[x - w, y - 0.1, -1.4], [x + w, y - 0.1, -1.4], [x + w + 0.12, y + 0.65, -1.5], [x - w - 0.12, y + 0.65, -1.5]], c, INK, 4);
    K.poly([[x - w, y + 0.1, -1.4], [x - w, y + 0.1, 1], [x - w - 0.12, y + 0.65, 1.1], [x - w - 0.12, y + 0.65, -1.5]], c, INK, 3); K.poly([[x + w, y + 0.1, -1.4], [x + w, y + 0.1, 1], [x + w + 0.12, y + 0.65, 1.1], [x + w + 0.12, y + 0.65, -1.5]], c, INK, 3);
  }
  function snowland(K, S) {
    if (K.three) { snow3(K, S); return; }
    var i, t = K.time, j, pts, c = K.ctx, cols = ['rgba(53,208,127,.5)', 'rgba(61,180,242,.45)', 'rgba(255,122,192,.4)'];
    K.sky('#0f1438', '#33468f');
    for (i = 0; i < 40; i++) { c.fillStyle = (i + Math.floor(t * 2)) % 9 ? '#fff' : '#ffce1f'; c.fillRect(i * 211 % 1280, i * 67 % 250, 3, 3); }
    for (j = 0; j < 3; j++) { pts = []; for (i = 0; i <= 14; i++) pts.push([-34 + i * 5, 4.4 + j * 1.7 + Math.sin(i * 0.8 + t * 0.7 + j) * 0.7, 44]); for (i = 14; i >= 0; i--) pts.push([-34 + i * 5, 6.6 + j * 1.9 + Math.sin(i * 0.8 + t * 0.7 + j * 1.4) * 0.9, 44]); K.poly(pts, cols[j]); }
    hill(K, -17, 36, 26, 2.6, '#8195cf'); hill(K, 15, 38, 34, 3.4, '#6a7dbb'); hill(K, 1, 30, 24, 1.6, '#b9c8ee');
    K.floor(-60, -20, 60, 28, '#c3d6f3'); K.poly([[-60, 0, 13], [-12, 0, 11], [5, 0, 13], [22, 0, 11.4], [60, 0, 13], [60, 0, 28], [-60, 0, 28]], '#dfeafb');
    for (i = 0; i < 12; i++) { var x = -14 + (i * 5.7 % 28), z = -3 + (i * 3.1 % 13); K.path([[x, 0.01, z], [x + 0.9, 0.01, z + 0.3], [x + 1.3, 0.01, z - 0.2]], '#a9c6ea', 0.06); }
    // iglu, pinheiros e barraca
    var q = K.p(0, 0, 15), r = 2.7 * q.s; c.beginPath(); c.arc(q.x, q.y, r, PI, 0); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2; c.strokeStyle = '#a9c6ea'; for (i = 1; i < 3; i++) { c.beginPath(); c.moveTo(q.x - r * Math.sqrt(1 - i * i / 9), q.y - r * i / 3); c.lineTo(q.x + r * Math.sqrt(1 - i * i / 9), q.y - r * i / 3); c.stroke(); } c.beginPath(); c.arc(q.x + r * 0.2, q.y, r * 0.38, PI, 0); c.closePath(); c.fillStyle = '#ffce1f'; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    for (i = 0; i < 6; i++) { x = [-14.5, -5.4, 5.2, 9.2, 13, 16][i]; z = 15 + i % 2 * 2; for (j = 0; j < 3; j++) K.poly([[x - 1.5 + j * 0.35, 0.6 + j * 1.1, z], [x + 1.5 - j * 0.35, 0.6 + j * 1.1, z], [x, 2.5 + j * 1.15, z]], j === 2 ? '#fff' : '#2f7a63', INK, 3); }
  }
  function seal(K, S) {
    if (K.three) { seal3(K, S); return; }
    var u = Math.sin(clamp(S.ice.seal / 0.8, 0, 1) * PI), q, c = K.ctx, s, up; K.disc(0, 0.01, 6.2, 1.15, '#0d2238', INK, 'y', 4); if (u <= 0.02) return;
    q = K.p(0, 0, 6.2); s = q.s; up = u * 1.9 * s; c.save(); c.beginPath(); c.rect(q.x - s * 2, q.y - s * 4, s * 4, s * 4 + s * 0.12); c.clip(); c.lineWidth = 4; c.strokeStyle = INK; c.fillStyle = '#8a93a8';
    c.beginPath(); c.arc(q.x, q.y - up + s * 0.75, s * 0.75, PI, 0); c.lineTo(q.x + s * 0.8, q.y + s); c.lineTo(q.x - s * 0.8, q.y + s); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d7dce8'; K.ell(q.x, q.y - up + s * 0.85, s * 0.42, s * 0.28); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(q.x, q.y - up + s * 0.7, s * 0.11, 0, 7); c.arc(q.x - s * 0.34, q.y - up + s * 0.5, s * 0.09, 0, 7); c.fill(); c.beginPath(); c.arc(q.x + s * 0.34, q.y - up + s * 0.5, s * 0.09, 0, 7); c.fill(); c.restore(); K.tag('OI!', q.x + s * 1.5, q.y - up + s * 0.2, 30, '#fff');
  }

  // ---------- pescadores ----------
  // K.person é uma figura chata na tela: mão e topo da cabeça saem do pé + escala, não da altura no mundo
  function handAt(K, x, y, z, h, a, back) { if (K.three) return hand3(K, x, y, z, h, a, back); var q = K.p(x, y, z), d = a * PI / 180; return { x: q.x + (0.14 + 0.29 * Math.sin(d)) * h * q.s, y: q.y - h * (0.63 - 0.29 * Math.cos(d)) * q.s, s: q.s }; }
  function rodLine(K, hand, tipP, bend) {
    if (K.three) { rod3(K, hand, tipP, bend); return; }
    var c = K.ctx, b = K.p(tipP[0], tipP[1], tipP[2]), s = hand.s, i, mx = (hand.x + b.x) / 2, my = (hand.y + b.y) / 2 - bend * s, ang = Math.atan2(my - hand.y, mx - hand.x), hx = hand.x - Math.cos(ang) * 0.3 * s, hy = hand.y - Math.sin(ang) * 0.3 * s;
    c.lineCap = 'round'; for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(hx, hy); c.lineTo(hand.x, hand.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.lineWidth = i ? 0.065 * s : 0.065 * s + 5; c.strokeStyle = i ? '#e0a458' : INK; c.stroke(); }
    c.lineWidth = 0.13 * s; c.strokeStyle = INK; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hand.x, hand.y); c.stroke(); c.lineWidth = 3; c.fillStyle = '#fff'; c.beginPath(); c.arc(hand.x, hand.y, 0.075 * s, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#c3cad4'; c.beginPath(); c.arc(hand.x + Math.cos(ang) * 0.2 * s, hand.y + Math.sin(ang) * 0.2 * s + 0.07 * s, 0.09 * s, 0, 7); c.fill(); c.stroke();
  }
  function string(K, a, b, sag, col) { var pts = [], i, u; for (i = 0; i <= 8; i++) { u = i / 8; pts.push([a[0] + (b[0] - a[0]) * u, Math.max(0.03, a[1] + (b[1] - a[1]) * u - Math.sin(u * PI) * sag), a[2] + (b[2] - a[2]) * u]); } K.path(pts, INK, 0.075); K.path(pts, col, 0.045); }
  function bobber(K, p, z) { var y = -p.dip * 0.32 + (p.st === 'wait' ? Math.sin(K.time * 3 + p.id) * 0.03 : 0); if (p.dip > 0.05) K.disc(p.bx, 0.012, z, 0.4 + (K.time * 1.6 % 0.7), null, '#fff', 'y', 3); K.disc(p.bx, 0.012, z, 0.34, 'rgba(255,255,255,.55)'); if (p.dip < 0.9) { K.ball(p.bx, y + 0.2 + p.by, z, 0.24, K.color(p.id)); K.ball(p.bx, y + 0.44 + p.by, z, 0.11, '#fff'); } }
  function catchLen(kg, s) { return clamp((0.75 + Math.sqrt(kg) * 0.52) * s, 110, 300); }
  // etiqueta que nunca sai da tela
  function label(K, t, x, y, size, fill) { var m = t.length * size * 0.34 + 22; K.tag(t, clamp(x, m, K.W - m), y, size, fill); }
  function gx(p) { return p.x * 0.8; }
  function hx(p) { return p.x * 0.68; }
  function face(p) { return p.st === 'show' || p.st === 'fail'; }
  function angler(K, S, p) {
    var ice = S.lv === 'gelo', sea = S.lv === 'mar', x = ice ? gx(p) : p.x, h = ice ? 2.5 : 2.3, y = ice ? 0 : sea ? 0.35 + Math.sin(K.time * 1.4 + p.id * 1.7) * 0.12 : PIER, z = ice ? 3.4 : 0, c = K.ctx, q, L, u, hand, tp, on = p.st === 'reel', back = !ice && !face(p), a1, bz = ice ? 1.2 : p.bz, col = p.tn > 0.9 ? '#f0443a' : p.tn > 0.7 ? '#ff8a3d' : '#fff';
    if (sea) boat(K, p, y - 0.3);
    if (p.st === 'show') {   // foto com o peixe
      u = Math.min(1, p.t * 5); K.person(p.id, x, y, z, { h: h, arm: 160, arm2: -160, jump: Math.abs(Math.sin(p.t * 9)) * 0.16 * Math.max(0, 1 - p.t) });
      q = K.p(x, y, z); L = catchLen(p.kg, q.s) * (0.4 + 0.6 * u); if (SP[p.k][4] === 'boot' || SP[p.k][4] === 'tire' || SP[p.k][4] === 'can' || SP[p.k][4] === 'bone') L = 110;
      if (K.three) { u = h * 1.06 + L / q.s * SP[p.k][5] * 0.42; fishAt(K, p.k, [x + K.UP[0] * u, y + K.UP[1] * u, z + K.UP[2] * u - 0.15], L / q.s, Math.sin(p.t * 12) * 0.08, p.id % 2 === 1, p.t * 14); return; }
      art(K, p.k, q.x, q.y - h * q.s * 1.06 - L * SP[p.k][5] * 0.42, L, Math.sin(p.t * 12) * 0.08, p.id % 2 === 1, p.t * 14); return;
    }
    if (p.st === 'fail') { K.person(p.id, x, y, z, { h: h, arm: 25, arm2: -25, lean: ice ? Math.sin(p.t * 9) * 10 * Math.max(0, 1 - p.t) : 4, crouch: 0.3 }); return; }
    if (ice) {
      a1 = 62; K.person(p.id, x, y, z, { h: h, arm: a1 + p.dip * 14, arm2: 40, crouch: p.st === 'hook' ? 0.5 : 0.15 }); hand = handAt(K, x, y, z, h, a1); tp = [hx(p) + 0.2, 1.3 - p.dip * 0.5, bz + 0.5]; rodLine(K, hand, tp, 0.25); string(K, tp, [hx(p), 0.25 - p.dip * 0.3, bz], 0, '#fff'); return;
    }
    a1 = p.st === 'aim' ? (p.hold ? 150 : 105) : p.st === 'cast' ? 80 : on ? 105 + Math.sin(K.time * 14) * 9 * p.rl : 95;
    K.person(p.id, x, y, z, { h: h, back: back, arm: a1, arm2: on ? 60 : -25, lean: on ? -p.rd * 9 : p.st === 'aim' ? p.aim * 0.12 : 0, crouch: on ? p.tn * 0.5 : 0 });
    hand = handAt(K, x, y, z, h, a1, back); var wx = x + (0.14 + 0.29 * Math.sin(a1 * PI / 180)) * h, hy = y + h * (0.63 - 0.29 * Math.cos(a1 * PI / 180));
    if (p.st === 'aim') { u = p.aim * PI / 180; tp = p.hold ? [wx + 0.35 + Math.sin(u) * 0.5, hy + 1.3, z - 0.5] : [wx + Math.sin(u) * 1.5, hy + 1.1, z + 1.7 * Math.cos(u)]; rodLine(K, hand, tp, 0.05); string(K, tp, [tp[0], tp[1] - 0.8, tp[2]], 0, '#fff'); K.ball(tp[0], tp[1] - 0.85, tp[2], 0.15, K.color(p.id)); return; }
    var dx = p.bx - x, dz = p.bz - z, m = Math.sqrt(dx * dx + dz * dz) || 1, k = on ? p.tn : p.dip * 0.5; tp = [wx + dx / m * (1.1 + k * 0.7), hy + 1.35 - k * 0.8, z + 0.3 + dz / m * (1.2 + k * 0.7)]; rodLine(K, hand, tp, 0.1 + k * 0.5);
    var end = [p.bx, on ? 0.05 : p.by + 0.4 - p.dip * 0.3, p.bz], T = tp; K.put(p.bx * 0.5 + x * 0.5, 1, Math.max(1.6, p.bz * 0.4), function () { string(K, T, end, on ? (1 - clamp(p.tn, 0, 1)) * 0.7 : p.st === 'cast' ? 0 : 0.9, on ? col : '#fff'); });
  }
  function aimGuide(K, p) {
    var a = p.aim * PI / 180, s = Math.sin(a), co = Math.cos(a), i, r, col = K.color(p.id), n = p.hold ? 13 : 7, go = K.time * 5 % 1;
    for (i = 0; i < n; i++) { r = 2.6 + (i + (p.hold ? go : 0)) * 1; if (0.4 + co * r > 16) break; K.disc(p.x + s * r, 0.015, 0.4 + co * r, 0.12, p.hold ? col : 'rgba(255,255,255,.75)', INK, 'y', 2); }
    if (p.hold) for (i = 0; i < 3; i++) { r = [5, 9, 13.4][i]; K.disc(p.x + s * r, 0.014, 0.4 + co * r, 0.55 + i * 0.12, null, i === Math.floor(K.time * 4) % 3 ? '#ffce1f' : '#fff', 'y', 4); }
  }
  function struggle(K, S, p) {
    if (p.rd || Math.random() < 0.25) if (Math.random() < 0.5) K.burst(p.bx, 0.1, p.bz, '#fff', p.rd ? 3 : 1, p.rd ? 2.2 : 1, 0.4, 0.13, p.rd ? 4 : 2);
    K.disc(p.bx, 0.012, p.bz, 0.5 + Math.sin(K.time * 12) * 0.1, null, 'rgba(255,255,255,.8)', 'y', 3);
    if (p.rd) { var x = p.bx + p.rd * (1.1 + Math.sin(K.time * 14) * 0.12), d = p.rd; K.poly([[x, 0.03, p.bz - 0.45], [x + d * 0.7, 0.03, p.bz - 0.45], [x + d * 0.7, 0.03, p.bz - 0.85], [x + d * 1.5, 0.03, p.bz], [x + d * 0.7, 0.03, p.bz + 0.85], [x + d * 0.7, 0.03, p.bz + 0.45], [x, 0.03, p.bz + 0.45]], p.ok ? '#35d07f' : '#f0443a', INK, 3); }
  }
  function fin(K, S, s) {
    if (K.three) { fin3d(K, S, s); return; }
    var o = toys['s' + s.id] || (toys['s' + s.id] = { x: s.x, d: 1 }), hot = s.who >= 0; if (Math.abs(s.x - o.x) > 0.01) o.d = s.x > o.x ? 1 : -1; o.x = s.x; var d = o.d, y = Math.sin(K.time * 4 + s.id) * 0.08;
    K.poly([[s.x - d * 1.6, 0.01, s.z], [s.x, 0.01, s.z + 0.45], [s.x + d * 1.5, 0.01, s.z], [s.x, 0.01, s.z - 0.45]], 'rgba(5,15,45,.55)'); K.disc(s.x, 0.012, s.z, 0.75, null, '#fff', 'y', 3);
    K.poly([[s.x - d * 0.65, 0, s.z], [s.x + d * 0.6, 0, s.z], [s.x + d * 0.1, 0.7 + y, s.z], [s.x - d * 0.5, 1.35 + y, s.z]], hot ? '#f0443a' : '#6b7891', INK, 4); if (hot) { var q = K.p(s.x, 2.1, s.z); K.text('!', q.x, q.y, 54, '#f0443a', 'center', INK); }
  }

  // ---------- por cima ----------
  function headTags(K, S, G, p) {
    var ice = S.lv === 'gelo', q = K.p(ice ? gx(p) : p.x, ice ? 0 : S.lv === 'mar' ? 0.35 : PIER, ice ? 3.4 : 0), x = q.x, top = q.y - (ice ? 2.5 : 2.3) * 1.08 * q.s, y = top - 24, foot = q.y + (S.lv === 'mar' ? 40 : 34), bot = (G.seats[p.id] || {}).bot, sz = 26, blink = Math.sin(K.time * 18) > -0.3, col = K.color(p.id), sh, i, w;
    if (p.st === 'show') {
      var L = catchLen(p.kg, q.s) * SP[p.k][5]; y = top - 34 - Math.max(40, L);
      if (ice) { label(K, p.pl + 'º · ' + comma(p.kg), x, y - 4, 30, p.pl === 1 ? '#ffce1f' : '#fff'); label(K, p.note || (p.ms / 1000).toFixed(2).replace('.', ',') + ' s', x, q.y + 26, 26, p.note ? '#ffce1f' : '#fff'); }
      else { label(K, comma(p.kg), x, y, 34, p.k === 6 || p.kg > 9 ? '#ffce1f' : '#fff'); label(K, SP[p.k][0], x, y - 44, 22, col); if (p.note) label(K, p.note, x, y - 82, 24, /ENTREGUE/.test(p.note) ? '#35d07f' : '#f1f0ea'); } return;
    }
    if (p.st === 'fail') { label(K, p.note, x, y, 26, '#f0443a'); return; }
    if (ice) { if (p.st === 'hook' && !bot && blink) label(K, 'PUXE!', x, y, 40, '#ffce1f'); return; }
    if (p.st === 'aim') { if (!bot && !S.over) { if (p.hold) label(K, 'JOGUE!', x, foot, 32, '#ffce1f'); else if (p.t > 0.4) label(K, 'SEGURE E ARREMESSE', x, foot, 22, '#fff'); } }
    else if (p.st === 'wait') { if (!bot) label(K, 'ESPERE…', x, foot, 24, '#fff'); }
    else if (p.st === 'hook') { label(K, bot ? '!' : 'PUXE!', x, y, bot ? 30 : 42, blink ? '#ffce1f' : '#f0443a'); }
    else if (p.st === 'reel') {
      w = 150; K.meter(x - w / 2, foot - 12, w, 24, p.tn, p.tn > 0.9 ? '#f0443a' : p.tn > 0.7 ? '#ff8a3d' : '#35d07f', [0, 0.95]); if (bot) return;
      for (i = 0, sh = null; i < (S.sh || []).length; i++) if (S.sh[i].who === p.id) sh = S.sh[i];
      if (sh) label(K, 'TUBARÃO! ESPANTE!', x, foot + 36, sz, blink ? '#f0443a' : '#fff');
      else if (p.tn > 0.9) label(K, 'SOLTE A LINHA!', x, foot + 36, sz, blink ? '#f0443a' : '#fff');
      else if (p.rd) label(K, p.rd > 0 ? '◄ INCLINE' : 'INCLINE ►', x, foot + 36, sz, p.ok ? '#35d07f' : '#ffce1f');
      else label(K, p.rl > 0.4 ? 'ENROLE!' : 'SEGURE E ENROLE', x, foot + 36, sz, p.rl > 0.4 ? '#35d07f' : '#fff');
    }
  }
  function orders(K, S) {
    var i, o, w = 182, h = 84, x, y, c = K.ctx, k; for (i = 0; i < S.ord.length; i++) {
      o = S.ord[i]; k = Math.max(0, pop[i] - K.time); x = K.W / 2 + (i - 1) * (w + 14) - w / 2; y = 96 - k * 60; c.fillStyle = INK; c.fillRect(x + 5, y + 5, w, h); c.fillStyle = k > 0 ? '#ffce1f' : '#fff'; c.fillRect(x, y, w, h); c.lineWidth = 4; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
      art(K, o.k, x + 58, y + 34, 86, 0, false, K.time * 4); K.text(SP[o.k][0].split(' ')[0], x + 60, y + 69, 20, INK); c.fillStyle = '#35d07f'; c.fillRect(x + 118, y, 64, h); c.strokeRect(x + 118, y, 64, h); K.text('+' + o.v, x + 150, y + h / 2, 36, INK);
    }
  }
  var game = {
    title: 'Pescaria', color: '#3db4f2', bg: '#2fa8c9', lerp: ['x', 'z', 'bx', 'by', 'bz', 'tn', 'rl', 'dip', 'aim', 'L', 't'], angles: ['a'], snap: 5, delay: 0.08,
    camera: function (K, S) { if (S.lv === 'gelo') return { id: 'g', x: 0, y: 4, z: -8.4, tx: 0, ty: 1.9, tz: 3, fov: 41, ease: 3 }; return { id: 'l', x: Math.sin(K.time * 0.3) * 0.15, y: 7.6, z: -8.4, tx: 0, ty: 0, tz: 7.4, fov: 46, ease: 3 }; },
    draw: function (K, S) {
      var i, j, c = K.ctx, ice = S.lv === 'gelo';
      if (ice) { snowland(K, S); K.put(0, 0, 6.2, function () { seal(K, S); }); } else { lake(K, S); for (i = 0; i < S.fish.length; i++) shadow(K, S, S.fish[i]); if (S.lv !== 'mar') K.put(0, 0, 1.35, function () { dock(K, S); }); }
      for (i = 0; i < S.ps.length; i++) (function (p) {
        if (ice) { K.put(p.x, 0, 1.9, function () { K.disc(hx(p), 0.012, 1.2, 0.95, '#fff', INK, 'y', 4); K.disc(hx(p), 0.014, 1.2, 0.72, '#0d2238', INK, 'y', 3); if (K.three) K.torus([hx(p), 0.03, 1.2], 0.84, '#ffffff', [0, 1, 0], 1.5); }); if (p.st === 'wait' || p.st === 'hook') K.put(p.x, 0, 1.1, function () { bobber(K, { id: p.id, bx: hx(p), by: 0, dip: p.dip, st: p.st }, 1.2); }); K.put(p.x, 0, 3.4, function () { angler(K, S, p); }); return; }
        if (p.st === 'aim' && !S.over) aimGuide(K, p);
        if (p.st === 'wait' || p.st === 'hook' || p.st === 'cast') K.put(p.bx, p.by, p.bz, function () { bobber(K, p, p.bz); });
        if (p.st === 'reel') K.put(p.bx, 0, p.bz, function () { struggle(K, S, p); });
        K.put(p.x, 0, 0, function () { angler(K, S, p); });
        if (p.st === 'hook') K.put(p.bx, 0, p.bz - 0.1, function () { if (K.three) { bang3(K, p.bx, 1.1 + Math.abs(Math.sin(K.time * 12)) * 0.3, p.bz, 1.3, '#ffce1f'); return; } var q = K.p(p.bx, 1.1 + Math.abs(Math.sin(K.time * 12)) * 0.3, p.bz); K.text('!', q.x, q.y, 70, '#ffce1f', 'center', INK); });
      })(S.ps[i]);
      for (i = 0; i < (S.sh || []).length; i++) (function (s) { K.put(s.x, 0, s.z - 0.2, function () { fin(K, S, s); }); })(S.sh[i]);
      for (j = jumps.length - 1; j >= 0; j--) { jumps[j].t += K.dt; if (jumps[j].t > 0.8) { K.burst(jumps[j].x + jumps[j].d * 1.4, 0.1, jumps[j].z, '#fff', 12, 2.5, 0.5, 0.16, 5); jumps.splice(j, 1); } else (function (o) { var u = o.t / 0.8, x = o.x + o.d * 1.4 * u; K.put(x, 1, o.z - 0.2, function () { if (K.three) { fishAt(K, o.k, [x, Math.sin(u * PI) * 2, o.z], 1.9, (0.5 - u) * 1.8 * o.d, o.d < 0, o.t * 20); return; } var q = K.p(x, Math.sin(u * PI) * 2, o.z); art(K, o.k, q.x, q.y, clamp(1.9 * q.s, 70, 150), (u - 0.5) * 1.8 * o.d, o.d < 0, o.t * 20); }); })(jumps[j]); }
      if (ice) for (i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect((i * 173 + Math.sin(K.time + i) * 30 + 1280) % 1280, (i * 97 + K.time * (40 + i % 5 * 14)) % 720, 3 + i % 3, 3 + i % 3); }
    },
    over: function (K, S, G) {
      var i, h = K.H, live = S.ps.filter(function (p) { return p.st !== 'show'; });
      for (i = 0; i < live.length; i++) headTags(K, S, G, live[i]); for (i = 0; i < S.ps.length; i++) if (S.ps[i].st === 'show') headTags(K, S, G, S.ps[i]);
      if (S.lv === 'encomenda') orders(K, S);
      if (K.three && S.ice && S.ice.seal > 0 && S.ice.seal < 0.8) { i = K.p(1.5, Math.sin(S.ice.seal / 0.8 * PI) * 1.9, 6.2); K.tag('OI!', i.x, i.y, 30, '#fff'); }
      if (S.ice) { K.tag((S.ice.n >= S.ice.of ? 'Última fisgada' : 'Fisgada ' + S.ice.n + '/' + S.ice.of), K.W * 0.985, h * 0.06, 26, '#ffce1f', 'right'); if (S.ice.st === 'wait') K.tag('Quieto… puxe só quando a boia AFUNDAR', K.W / 2, h * 0.945, 28, '#fff'); else if (S.ice.st === 'bite' && bang > K.time) K.text('PUXE!', K.W / 2, h * 0.26, 110 + (bang - K.time) * 60, '#ffce1f', 'center', INK); return; }
      var ly = S.lv === 'encomenda' ? h * 0.965 : h * 0.17;   // na encomenda o alto é dos pedidos
      if (S.over) K.tag('Tempo! Última puxada…', K.W / 2, ly, 28, '#f0443a');
      else if (S.rush) K.tag('HORA DO RUSH: eles mordem mais rápido', K.W / 2, ly, 26, '#ffce1f');
      else for (i = 0; i < S.fish.length; i++) if (S.fish[i].k === 6) { K.tag(S.lv === 'encomenda' ? 'Dourado na área: serve em qualquer pedido!' : 'Dourado na área: jogue o anzol perto dele!', K.W / 2, ly, 26, '#ffce1f'); break; }
    },
    fx: function (K, f, S) {
      var x = f.x, z = f.z, p = S.ps[f.slot];
      if (f.k === 'cast') K.sfx('throw');
      else if (f.k === 'plop') { K.sfx('splash'); K.burst(x, 0.1, z, '#fff', 10, 1.8, 0.4, 0.13, 4); K.ring(x, 0.02, z, '#fff', 1.4, 0.6); }
      else if (f.k === 'nib') { if (S.lv !== 'gelo') { K.sfx('tick'); K.ring(x, 0.02, z, '#fff', 0.8, 0.4); } else K.sfx('pop'); }
      else if (f.k === 'foca') K.sfx('jump');
      else if (f.k === 'bite') { K.sfx('go'); if (f.all) { bang = K.time + 0.7; K.shake(10); for (var i = 0; i < S.ps.length; i++) K.burst(hx(S.ps[i]), 0.2, 1.2, '#8fe0ee', 12, 2, 0.5, 0.14, 5); } else { K.burst(x, 0.1, z, '#fff', 14, 2, 0.5, 0.15, 5); K.ring(x, 0.02, z, '#ffce1f', 1.8, 0.5); } }
      else if (f.k === 'hooked') { K.sfx('hit'); K.burst(x, 0.1, z, '#fff', 16, 2.6, 0.5, 0.16, 5); K.float(x, 1.2, z, f.fast ? 'FISGADA PERFEITA!' : 'FISGOU!', f.fast ? '#ffce1f' : '#fff'); if (f.big) K.shake(8); }
      else if (f.k === 'run') { K.sfx('splash'); if (f.big) jumps.push({ x: x, z: z, k: f.sp, d: f.d, t: 0 }); K.burst(x, 0.1, z, '#fff', 14, 2.4, 0.5, 0.16, 5); }
      else if (f.k === 'pump') { K.sfx('bump'); K.burst(x, 0.1, z, '#8fe0ee', 8, 2, 0.4, 0.13, 4); }
      else if (f.k === 'land') { K.sfx(f.big ? 'win' : f.sp > 6 && f.sp < 10 ? 'out' : 'score'); K.burst(f.ice ? x * 0.8 : x, 2.6, f.ice ? 3 : 0, '#8fe0ee', f.big ? 30 : 14, 3, 0.7, 0.15, 5); if (f.big) { K.confetti(50); K.shake(10); } }
      else if (f.k === 'snap') { K.sfx('zap'); K.shake(8); K.float(x, 1, z, 'PLOC!', '#f0443a'); K.burst(x, 0.1, z, '#fff', 16, 3, 0.5, 0.16, 5); }
      else if (f.k === 'early' || f.k === 'lost') { K.sfx('out'); K.burst(x, 0.1, z, '#fff', 8, 2, 0.4, 0.12, 4); }
      else if (f.k === 'burn') { K.sfx('out'); K.burst(x * 0.8, 1, 2.4, '#fff', 12, 2, 0.5, 0.15, 4); }
      else if (f.k === 'shark') { if (K.time - warned > 1) K.sfx('boom'); warned = K.time; }
      else if (f.k === 'chomp') { K.sfx('boom'); K.shake(18); K.burst(x, 0.2, z, '#f0443a', 14, 3, 0.7, 0.2, 6); K.burst(x, 0.2, z, '#fff', 22, 4, 0.7, 0.2, 7); K.float(x, 1.6, z, 'NHAC!', '#f0443a'); }
      else if (f.k === 'bonk') { K.sfx('power'); K.shake(7); K.float(x, 1.6, z, 'XÔ, TUBARÃO!', '#35d07f'); K.burst(x, 0.3, z, '#ffce1f', 16, 3, 0.5, 0.17, 5); }
      else if (f.k === 'order') { pop[f.i] = K.time + 0.6; K.sfx('pick'); }
      else if (f.k === 'gold' || f.k === 'rush') K.sfx('power');
      else if (f.k === 'time') K.sfx('out');
    },
    hud: function (slot, S) { return { text: S.txt[slot] }; },
  };
  if (window.MotionTV) window.MotionTV.register('pescaria', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('pescaria', game); }); }
})();
