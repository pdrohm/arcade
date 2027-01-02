'use strict';
// Pingue-pongue na TV: câmera baixa, colada na mesa. Só desenho; as regras ficam em ./sim.js.
(function () {
  var INK = '#0f0f14', FL = -2.3, HW = 2.5, HL = 4, HZ = 4.45, SPIN = ['#fff', '#ff8a3d', '#3db4f2', '#ff7ac0'], TOYS = ['#ffce1f', '#f0443a', '#35d07f', '#3db4f2', '#ff7ac0', '#fff'];
  // parede, rodapé, chão, chão 2, mesa, mesa (lado)
  var LOOK = {
    classico: ['#ffd75a', '#2f6fd6', '#e4704f', '#d8623f', '#2467c9', '#174487'],
    roda: ['#4b3b8f', '#ff8a3d', '#34305c', '#2b2850', '#25955a', '#176a3f'],
    alvos: ['#8fd3ff', '#f0443a', '#43b566', '#39a45a', '#6b45b8', '#472c80'],
    maluca: ['#ff9ad0', '#35d07f', '#f1f0ea', '#33333f', '#0f8f8a', '#0a625f'],
  };
  var CUPS = [[-1.65, 3.05, 30], [-0.55, 3.05, 30], [0.55, 3.05, 30], [1.65, 3.05, 30], [-1.1, 2.15, 20], [0, 2.15, 20], [1.1, 2.15, 20], [-0.55, 1.25, 10], [0.55, 1.25, 10]], CUPC = { 10: '#35d07f', 20: '#ffce1f', 30: '#f0443a' };
  var fly = [], boing = {}, guides = [];

  // ---------- versão 3D (tudo sólido) ----------
  function mul(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  function room3(K, S) {
    var lv = S.lv, L = LOOK[lv] || LOOK.classico, i, j, x, z, wild = S.st === 'dead' || S.rally > 9, Z = 17, lab, fair = lv === 'alvos', t = K.time, a;
    K.sky(fair ? '#5cb8ff' : L[0], fair ? '#d9f3ff' : L[0]);
    K.floor(-30, -12, 30, fair ? 40 : Z, L[2], null, FL);
    if (lv === 'maluca') { for (i = -6; i < 6; i++) for (j = -3; j < 4; j++) if ((i + j) & 1) K.floor(i * 3, j * 3, i * 3 + 3, j * 3 + 3, L[3], null, FL + 0.005); }
    else for (i = -7; i < 7; i += 2) K.floor(i * 3, -12, i * 3 + 3, Z, L[3], null, FL + 0.005);
    if (fair) {
      K.fog = '#d9f3ff';
      for (i = 0; i < 6; i++) K.solid('dome', [-30 + i * 12, FL - 0.3, 36 + i % 2 * 3], [9, 0, 0], [0, 4 + i % 3, 0], [0, 0, 4], i % 2 ? '#5cc47a' : '#4fb56e', { edge: false });
      for (i = -2; i <= 2; i++) { x = i * 7.4 + 1.5; z = 20 + Math.abs(i) * 0.8; K.cyl(x, FL, z, 2.5, 3, i & 1 ? '#ffffff' : '#f0443a', null); for (j = 0; j < 6; j++) { a = -0.25 - j * 0.53; K.box(x + Math.cos(a) * 2.48, FL, z + Math.sin(a) * 2.48, 0.5, 3, 0.1, i & 1 ? '#3db4f2' : '#ffffff', { ink: false }); } K.cone([x, FL + 2.9, z], [x, FL + 5.2, z], 3, i & 1 ? '#3db4f2' : '#f0443a'); K.ball(x, FL + 5.3, z, 0.18, '#ffce1f'); }
      for (i = 0; i < 4; i++) K.tree([-16, 15.5, -4.2, 6.2][i], FL, 17.5, 1.25);
    } else {
      K.box(0, FL, Z + 0.3, 60, 9, 0.5, L[0], { stroke: null }); K.box(0, FL, Z - 0.1, 60, 2.4, 0.3, L[1]);
      if (lv === 'classico') for (i = -4; i <= 4; i++) { K.box(i * 4, 0.1, Z - 0.05, 2, 7, 0.2, '#ffce3a', { ink: false }); K.box(i * 4 + 2, 3.75, Z - 0.1, 1.5, 2.2, 0.25, '#f1f0ea'); K.box(i * 4 + 2, 3.9, Z - 0.2, 1.2, 1.9, 0.2, i & 1 ? '#8fd3ff' : '#b9e6ff'); }
      else if (lv === 'maluca') for (i = 0; i < 16; i++) K.ball(-18 + (i * 7.3 % 36), 3.3 + (i * 1.1 % 2.2), Z, 0.5 + i % 3 * 0.28, TOYS[i % 6]);
      else for (i = -5; i <= 5; i++) K.box(i * 4, 0, Z - 0.1, 2.4, 7, 0.3, i & 1 ? '#5d4bab' : '#413280');
      // arquibancada em degraus
      K.box(0, FL, 15.3, 40, 4.1, 2, '#3b3b4a', { top: '#55556a' }); K.box(0, FL, 13.3, 40, 2.8, 2, '#4a4a5c', { top: '#66667e' });
      K.crowd({ n: 15, rows: 2, x0: -15.5, x1: 15.5, z0: 13.1, bz: 1.95, y: 0.5, up: 1.3, jump: wild ? 0.55 : 0.1, size: 1.35, seed: lv.length });
    }
    if (fair) K.crowd({ n: 15, rows: 1, x0: -15.5, x1: 15.5, z0: 13, y: 0.1, jump: wild ? 0.55 : 0.1, size: 1.35, seed: 3 });
    if (wild) for (i = 0; i < 5; i++) { x = -12 + i * 6; a = Math.abs(Math.sin(t * 7 + i)) * 0.4; K.tube([x, 0.9 + a, 12.5], [x, 2.6 + a, 12.5], 0.05, '#c98b4b'); K.box(x + 0.6, 1.9 + a, 12.5, 1.2, 0.75, 0.05, TOYS[i]); }
    // grade com placas
    K.box(0, FL, 11.8, 46, 2.5, 0.4, L[1]); K.tube([-23, FL + 2.6, 11.7], [23, FL + 2.6, 11.7], 0.13, '#ffffff');
    for (i = -3; i <= 3; i++) { x = i * 5.4; K.box(x, FL + 0.35, 11.5, 4.6, 1.75, 0.16, i & 1 ? '#f0443a' : '#ffce1f'); lab = K.label(i & 1 ? 'PING' : 'PONG', i & 1 ? '#ffffff' : INK, i & 1 ? INK : '#fff'); K.pic(lab, [x - 0.35, FL + 1.25, 11.36], 1.5 * lab.width / 96, 1.5, { x: [1, 0, 0], y: [0, 1, 0] }); K.rod([x + 1.75, FL + 1.35, 11.42], [x + 1.75, FL + 1.35, 11.3], 0.36, i & 1 ? '#3db4f2' : '#f0443a'); K.box(x + 1.75, FL + 0.5, 11.3, 0.18, 0.5, 0.1, '#c98b4b'); }
    // cercadinho baixo dos lados, banco, cesto de bolas e cadeira do juiz
    for (i = -1; i <= 1; i += 2) for (j = 0; j < 4; j++) { K.rbox(i * 9.2, FL + 0.55, -2.4 + j * 3.6, 3.4, 1.1, 0.14, Math.PI / 2, j & 1 ? '#ffffff' : L[1]); K.box(i * 9.2, FL, -4.2 + j * 3.6, 0.5, 0.1, 0.2, INK); }
    K.cyl(7.6, FL, 6.8, 0.55, 1, '#55555e', '#2b2b36'); K.torus([7.6, FL + 1, 6.8], 0.55, '#d5d9e2', [0, 1, 0], 1.3); for (i = 0; i < 8; i++) K.ball(7.6 + Math.cos(i * 2.4) * 0.3 * (i ? 1 : 0), FL + 1.05 + (i ? 0 : 0.2), 6.8 + Math.sin(i * 2.4) * 0.3, 0.17, i % 3 ? '#ffffff' : '#ffce1f');
    if (lv === 'classico' || lv === 'maluca') {
      x = -7.3; z = 6.6; for (i = 0; i < 4; i++) K.tube([x + (i & 1 ? 0.75 : -0.75), FL, z + (i < 2 ? 0.7 : -0.7)], [x + (i & 1 ? 0.45 : -0.45), FL + 2.2, z + (i < 2 ? 0.45 : -0.45)], 0.08, '#c98b4b'); for (i = 1; i < 4; i++) K.tube([x - 0.72 + i * 0.07, FL + i * 0.55, z - 0.68 + i * 0.06], [x + 0.72 - i * 0.07, FL + i * 0.55, z - 0.68 + i * 0.06], 0.05, '#e0a458');
      K.box(x, FL + 2.2, z, 1.2, 0.14, 1.2, '#e0a458'); K.box(x, FL + 2.3, z + 0.5, 1.2, 1.3, 0.14, '#e0a458');
      a = clamp((S.bs[0] ? S.bs[0].z : 0) * 0.05, -0.2, 0.2); K.egg(x, FL + 2.85, z, 0.42, 0.58, 0.36, '#2b2b36'); K.egg(x, FL + 2.85, z - 0.25, 0.2, 0.42, 0.18, '#ffffff'); K.ball(x + a, FL + 3.75, z - 0.05, 0.4, '#f3c79b'); K.egg(x + a, FL + 4.0, z + 0.03, 0.42, 0.24, 0.42, '#8a4b1f'); K.ball(x + a * 1.6 - 0.13, FL + 3.78, z - 0.43, 0.05, INK, { ink: false }); K.ball(x + a * 1.6 + 0.13, FL + 3.78, z - 0.43, 0.05, INK, { ink: false }); for (i = -1; i <= 1; i += 2) { K.tube([x + i * 0.25, FL + 2.4, z - 0.2], [x + i * 0.27, FL + 2.35, z - 0.75], 0.14, '#3a4a7a'); K.tube([x + i * 0.27, FL + 2.35, z - 0.75], [x + i * 0.27, FL + 1.75, z - 0.8], 0.12, '#3a4a7a'); K.tube([x + i * 0.4, FL + 3.15, z], [x + i * 0.3, FL + 2.5, z - 0.5], 0.11, '#2b2b36'); }
    } else for (i = -1; i <= 1; i += 2) if (lv === 'roda' || i < 0) { K.box(i * 7.4, FL + 0.5, 3.2, 0.8, 0.14, 3.4, '#e0a458', { top: '#f0bd78' }); K.box(i * 7.4, FL, 2, 0.6, 0.5, 0.2, '#8a5a34'); K.box(i * 7.4, FL, 4.4, 0.6, 0.5, 0.2, '#8a5a34'); K.egg(i * 7.4, FL + 0.9, 2.6, 0.36, 0.28, 0.5, i < 0 ? '#3db4f2' : '#ff7ac0'); K.cyl(i * 7.4, FL + 0.64, 4.1, 0.14, 0.55, '#35d07f', '#ffffff'); }
  }
  function table3(K, S) {
    var L = LOOK[S.lv] || LOOK.classico, i, w = 0.06, c = '#fff', x, z, k;
    K.floor(-HW - 0.4, -HL + 0.4, HW + 0.4, HL + 0.6, 'rgba(15,15,20,.25)', null, FL + 0.01);
    for (i = 0; i < 4; i++) { x = i & 1 ? 1.9 : -1.9; z = i < 2 ? 3.1 : -3.1; K.box(x, FL + 0.18, z, 0.26, 1.95, 0.26, '#3a3a4c', { top: '#55555e' }); K.rod([x - 0.14, FL + 0.17, z], [x + 0.14, FL + 0.17, z], 0.17, '#ffce1f'); }
    for (i = -1; i <= 1; i += 2) { K.box(0, FL + 0.75, i * 3.1, 3.8, 0.14, 0.14, '#55555e'); K.tube([i * 1.9, FL + 0.5, -3.1], [i * 1.9, FL + 1.9, -1.2], 0.06, '#55555e'); K.tube([i * 1.9, FL + 0.5, 3.1], [i * 1.9, FL + 1.9, 1.2], 0.06, '#55555e'); }
    K.box(0, -0.36, 0, HW * 2 - 0.3, 0.16, HL * 2 - 0.3, '#2b2b36'); K.box(0, -0.2, 0, HW * 2, 0.2, HL * 2, L[5], { top: L[4], side: L[5] });
    K.floor(-HW, -HL, -HW + w * 2, HL, c, null, 0.006); K.floor(HW - w * 2, -HL, HW, HL, c, null, 0.006); K.floor(-HW, HL - w * 2, HW, HL, c, null, 0.006); K.floor(-HW, -HL, HW, -HL + w * 2, c, null, 0.006); K.floor(-w / 2, -HL, w / 2, HL, 'rgba(255,255,255,.75)', null, 0.006);
    for (i = 0; i < S.holes.length; i++) { x = S.holes[i][0]; z = S.holes[i][1]; for (k = [], w = 0; w < 28; w++) k.push([x + Math.cos(w / 14 * Math.PI) * 0.48, 0.012, z + Math.sin(w / 14 * Math.PI) * 0.48]); K.poly(k, INK); K.torus([x, 0.03, z], 0.5, '#ff7ac0', [0, 1, 0], 1.6); }
  }
  function net3(K, S) {
    var h = S.net, i, W = HW + 0.25, hot = S.tw === 'rede', col = hot ? '#ff7ac0' : '#ffce1f';
    K.poly([[-W, 0, 0], [W, 0, 0], [W, h, 0], [-W, h, 0]], hot ? 'rgba(255,122,192,.45)' : 'rgba(15,15,20,.3)');
    for (i = -W + W / 9; i < W - 0.01; i += W / 9) K.line([i, 0, -0.01], [i, h, -0.01], 'rgba(255,255,255,.55)', 0.02);
    for (i = 0.14; i < h - 0.05; i += 0.15) K.line([-W, i, -0.01], [W, i, -0.01], 'rgba(255,255,255,.55)', 0.02);
    K.tube([-W, h, 0], [W, h, 0], 0.055, '#ffffff'); for (i = -1; i <= 1; i += 2) { K.cyl(i * W, -0.35, 0, 0.08, h + 0.45, col); K.ball(i * W, h + 0.15, 0, 0.12, col); K.box(i * (W - 0.1), -0.34, 0, 0.35, 0.12, 0.3, '#3a3a4c'); }
  }
  function shroom3(K, x, z, i) {
    var t = K.time - (boing[i] || -9), sq = t < 0.5 ? 1 + Math.sin(t * 25) * 0.3 * (1 - t * 2) : 1, a, b, w = 1 / Math.sqrt(sq), y = 0.28 * sq;
    K.shade(x, z, 0.55, 0.3); K.cyl(x, 0, z, 0.22, 0.34 * sq, '#f1f0ea'); K.solid('dome', [x, y, z], [0.58 * w, 0, 0], [0, 0.56 * sq, 0], [0, 0, 0.58 * w], '#f0443a'); K.torus([x, y + 0.02, z], 0.53 * w, '#ffe0d0', [0, 1, 0], 1);
    for (a = 0; a < 6; a++) { b = a ? a * 1.257 - 0.6 : 0; K.solid('dot', [x + Math.cos(b) * (a ? 0.43 : 0) * w, y + (a ? 0.36 : 0.55) * sq, z + Math.sin(b) * (a ? 0.43 : 0) * w], [0.12, 0, 0], [0, a ? 0.11 : 0.04, 0], [0, 0, 0.12], '#ffffff', { ink: false }); }
    K.ball(x - 0.08, 0.17 * sq, z - 0.21, 0.035, INK, { ink: false }); K.ball(x + 0.08, 0.17 * sq, z - 0.21, 0.035, INK, { ink: false });
  }
  function paddle3(K, p, x, y, z, big) {
    var w = swing(p), s = p.side ? -1 : 1, r = 0.43 * (big || 1), a = ((p.side ? -18 : 18) + p.a * 0.35 + w.f * p.sx * 50) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), R = K.R, U = K.UP, F = K.F, X = [], Y = [], i, C = [x + w.x, y + w.y, z + w.z * s], k = w.f * 0.5, N = [], f;
    for (i = 0; i < 3; i++) { X.push(R[i] * cs - U[i] * sn); Y.push(U[i] * cs + R[i] * sn); }
    for (i = 0; i < 3; i++) { N.push(F[i] * Math.cos(k) + Y[i] * Math.sin(k)); Y[i] = Y[i] * Math.cos(k) - F[i] * Math.sin(k); }   // a lâmina deita um pouco na batida
    function at(u, v, n) { return [C[0] + (X[0] * u + Y[0] * v) * r + N[0] * n, C[1] + (X[1] * u + Y[1] * v) * r + N[1] * n, C[2] + (X[2] * u + Y[2] * v) * r + N[2] * n]; }
    K.solid('cyl', at(0, 0, 0.02), mul(X, r), mul(N, 0.07), mul(Y, r), '#e0a458'); K.solid('box', at(0, -1.25, 0.02), mul(X, r * 0.36), mul(Y, r * 1.05), mul(N, 0.13), '#c98b4b'); K.solid('box', at(0, -0.86, 0.02), mul(X, r * 0.95), mul(Y, r * 0.34), mul(N, 0.09), '#e0a458');
    K.solid('cyl', at(0, 0.06, -0.03), mul(X, r * 0.94), mul(N, 0.06), mul(Y, r * 0.94), K.color(p.id)); K.solid('box', at(0, -1.72, 0.02), mul(X, r * 0.46), mul(Y, r * 0.14), mul(N, 0.16), INK);
    if (!p.side) { f = r * 1.2; K.pic(K.faceCanvas(p.id), at(0, 0.02, -0.075), f, f, { x: X, y: Y }); }
  }
  function cup3(K, x, z, v) {
    var g = K.label(String(v), v === 20 ? INK : '#ffffff'), c = CUPC[v] || '#ffce1f'; K.shade(x, z, 0.36, 0.3); K.cyl(x, 0, z, 0.27, 0.6, c, '#2b2b36'); K.torus([x, 0.6, z], 0.29, '#ffffff', [0, 1, 0], 1.2); K.torus([x, 0.05, z], 0.27, c, [0, 1, 0], 1);
    K.pic(g, [x, 0.31, z - 0.29], 0.42 * g.width / 96, 0.42, { near: 0.1 });
  }
  function duck3(K, x) {
    var y = 0.45 + Math.abs(Math.sin(K.time * 5)) * 0.12, d = Math.cos(K.time * 0.9) > 0 ? 1 : -1, g = K.label('50', INK), z = 3.7;
    K.shade(x, z, 0.4, 0.3); K.egg(x, y, z, 0.46, 0.34, 0.34, '#ffce1f'); K.cone([x - d * 0.34, y + 0.05, z], [x - d * 0.66, y + 0.3, z], 0.17, '#ffce1f'); K.ball(x + d * 0.24, y + 0.44, z, 0.27, '#ffce1f'); K.egg(x + d * 0.54, y + 0.4, z - 0.02, 0.17, 0.06, 0.12, '#ff8a3d');
    for (var i = -1; i <= 1; i += 2) K.ball(x + d * 0.36, y + 0.52, z + i * 0.2, 0.05, INK, { ink: false }); K.torus([x, 0.14, z], 0.3, '#3db4f2', [0, 1, 0], 2); K.pic(g, [x - d * 0.05, y, z - 0.36], 0.36 * g.width / 96, 0.36, { near: 0.1 });
  }
  function robot3(K, S) {
    var b = S.bs[0], near = b && b.hit >= 0 && b.eta > 0.75, y = near ? 0.12 : 0, i, t = K.time;
    K.box(0, FL, 5.5, 1.7, 0.3, 1.1, '#3a3a4c'); for (i = -1; i <= 1; i += 2) { K.rod([i * 0.9, FL + 0.25, 5.1], [i * 0.72, FL + 0.25, 5.1], 0.28, INK); K.rod([i * 0.9, FL + 0.25, 5.9], [i * 0.72, FL + 0.25, 5.9], 0.28, INK); }
    K.box(0, FL + 0.3, 5.5, 1.3, 1.9, 0.8, '#55555e', { top: '#8a8a94' }); K.torus([0, 0.05, 5.5], 0.5, '#d5d9e2', [0, 1, 0], 2);
    K.box(0, 0.25 + y, 5.4, 1.9, 1.5, 1, '#ff8a3d', { top: '#ffb27a' }); K.box(0, 0.42 + y, 4.88, 1.5, 0.78, 0.08, '#3a3a4c');
    for (i = -1; i <= 1; i += 2) { K.rod([i * 0.45, 1.42 + y, 4.95], [i * 0.45, 1.42 + y, 4.82], 0.27, '#ffffff'); K.ball(i * 0.45 + Math.sin(t) * 0.06, 1.42 + y, 4.8, 0.11, INK, { ink: false }); K.rod([i * 0.95, 0.95 + y, 5.4], [i * 1.15, 0.95 + y, 5.4], 0.26, '#ffce1f'); K.tube([i * 1.15, 0.95 + y, 5.4], [i * 1.45, 0.45 + y + Math.sin(t * 3 + i) * 0.1, 5.1], 0.1, '#8a8a94'); K.ball(i * 1.45, 0.45 + y + Math.sin(t * 3 + i) * 0.1, 5.1, 0.18, '#ff8a3d'); }
    K.rod([0, 0.82 + y, 4.9], [0, 0.82 + y, 4.55 - (near ? 0.12 : 0)], near ? 0.34 : 0.27, '#8a8a94', { top: INK }); K.tube([0, 1.75 + y, 5.4], [0, 2.25 + y, 5.4], 0.05, '#55555e'); K.ball(0, 2.35 + y, 5.4, 0.16, Math.sin(t * 8) > 0 ? '#f0443a' : '#ffce1f');
  }
  function flyCup3(K, o) { var a = o.t * o.r, X = [Math.cos(a), Math.sin(a), 0], Y = [-Math.sin(a), Math.cos(a), 0]; K.solid('cyl', [o.x, o.y, o.z], mul(X, 0.28), mul(Y, 0.6), [0, 0, 0.28], CUPC[o.v]); K.torus([o.x + Y[0] * 0.3, o.y + Y[1] * 0.3, o.z], 0.29, '#ffffff', Y, 1.2); }

  // ---------- cenário ----------
  function fan(K, x, y, z, i, wild) {
    var hop = Math.abs(Math.sin(K.time * (wild ? 9 : 1.7) + i * 1.3)) * (wild ? 0.5 : 0.07), q = K.p(x, y + hop, z), s = q.s, c = K.ctx, col = TOYS[i * 5 % 6], sk = ['#f3c79b', '#a86b3c', '#ffe0bd', '#7a4a21'][i * 3 % 4];
    c.lineWidth = Math.max(1.5, s * 0.05); c.strokeStyle = INK;
    if (wild) { c.lineCap = 'round'; c.lineWidth = s * 0.3; c.beginPath(); c.moveTo(q.x - s * 0.5, q.y); c.lineTo(q.x - s * 0.75, q.y - s * 1.2); c.moveTo(q.x + s * 0.5, q.y); c.lineTo(q.x + s * 0.75, q.y - s * 1.2); c.stroke(); c.lineWidth = s * 0.2; c.strokeStyle = sk; c.stroke(); c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.05); }
    c.fillStyle = col; c.fillRect(q.x - s * 0.55, q.y - s * 0.15, s * 1.1, s * 1.3); c.strokeRect(q.x - s * 0.55, q.y - s * 0.15, s * 1.1, s * 1.3);
    c.fillStyle = sk; c.beginPath(); c.arc(q.x, q.y - s * 0.6, s * 0.52, 0, 6.3); c.fill(); c.stroke();
    c.fillStyle = i % 3 ? INK : '#8a4b1f'; c.beginPath(); c.arc(q.x, q.y - s * 0.72, s * 0.5, Math.PI, 0); c.fill();
    c.fillStyle = INK; c.fillRect(q.x - s * 0.22, q.y - s * 0.62, s * 0.1, s * 0.16); c.fillRect(q.x + s * 0.12, q.y - s * 0.62, s * 0.1, s * 0.16);
    if (wild) { c.beginPath(); c.arc(q.x, q.y - s * 0.38, s * 0.14, 0, Math.PI); c.fill(); }
  }
  function room(K, S) {
    if (K.three) return room3(K, S);
    var L = LOOK[S.lv] || LOOK.classico, i, j, x, wild = S.st === 'dead' || S.rally > 9, Z = 17;
    K.floor(-22, -12, 22, Z, L[2], null, FL);
    if (S.lv === 'maluca') { for (i = -7; i < 7; i++) for (j = -3; j < 6; j++) if ((i + j) & 1) K.floor(i * 3, j * 3, i * 3 + 3, j * 3 + 3, L[3], null, FL); }
    else for (i = -7; i < 7; i += 2) K.floor(i * 3, -12, i * 3 + 3, Z, L[3], null, FL);
    K.poly([[-26, FL, Z], [26, FL, Z], [26, 16, Z], [-26, 16, Z]], L[0]);
    if (S.lv === 'classico') {
      for (i = -5; i <= 5; i += 2) K.poly([[i * 4 - 2, FL, Z], [i * 4 + 2, FL, Z], [i * 4 + 2, 16, Z], [i * 4 - 2, 16, Z]], '#ffce3a');
      for (i = -1; i <= 1; i += 2) { K.poly([[i * 11 - 3, 4.4, Z], [i * 11 + 3, 4.4, Z], [i * 11 + 3, 8.6, Z], [i * 11 - 3, 8.6, Z]], '#f1f0ea', INK, 4); K.disc(i * 11, 6.8, Z, 1.2, i < 0 ? '#f0443a' : '#3db4f2', INK, 'z', 4); K.poly([[i * 11 - 0.3, 5.9, Z], [i * 11 + 0.3, 5.9, Z], [i * 11 + 0.3, 4.8, Z], [i * 11 - 0.3, 4.8, Z]], '#c98b4b', INK, 3); }
    } else if (S.lv === 'roda') {
      for (i = -3; i <= 3; i++) K.poly([[i * 6 - 2.2, 3.6, Z], [i * 6 + 2.2, 3.6, Z], [i * 6 + 2.2, 8, Z], [i * 6 - 2.2, 8, Z]], i & 1 ? '#5d4bab' : '#413280');
      var pts = []; for (i = 0; i <= 28; i++) pts.push([-21 + i * 1.5, 7.4 + Math.abs(i % 7 - 3.5) * 0.28, 14]); K.path(pts, INK, 0.07);
      for (i = 0; i <= 28; i++) K.ball(pts[i][0], pts[i][1] - 0.3, 14, 0.26, (Math.floor(K.time * 2.5) + i) % 3 ? TOYS[i % 6] : '#fff');
    } else if (S.lv === 'alvos') {
      K.disc(-9, 7.4, Z, 1.6, '#ffce1f', INK, 'z', 4);
      for (i = -8; i <= 8; i++) K.poly([[i * 2.6 - 1.3, 5.6, 13], [i * 2.6 + 1.3, 5.6, 13], [i * 2.6 + 1.3, 12, 13], [i * 2.6 - 1.3, 12, 13]], i & 1 ? '#fff' : '#f0443a', INK, 2);
      for (i = -8; i <= 8; i++) { x = K.p(i * 2.6, 5.6, 13); K.ctx.beginPath(); K.ctx.arc(x.x, x.y, 1.3 * x.s, 0, Math.PI); K.ctx.fillStyle = i & 1 ? '#fff' : '#f0443a'; K.ctx.fill(); K.ctx.lineWidth = 2; K.ctx.strokeStyle = INK; K.ctx.stroke(); }
    } else for (i = 0; i < 22; i++) K.disc(-20 + (i * 7.3 % 40), 3.4 + (i * 3.1 % 7), Z, 0.5 + i % 3 * 0.35, TOYS[i % 6], INK, 'z', 3);
    // torcida atrás da grade
    if (S.lv !== 'alvos') for (i = 0; i < 13; i++) fan(K, -12.6 + i * 2.1, 2.5, 14.6, i, wild);
    for (i = 0; i < 12; i++) fan(K, -11.6 + i * 2.1, 1.1, 12.8, i + 13, wild);
    K.box(0, FL, 11.8, 46, 2.6, 0.5, L[1], { top: '#fff' });
    for (i = -3; i <= 3; i++) { x = K.p(i * 5.4, FL + 1.3, 11.5); K.text(i & 1 ? 'PING' : 'PONG', x.x, x.y, x.s * 1.15, i & 1 ? '#fff' : INK); }
  }
  function table(K, S) {
    if (K.three) return table3(K, S);
    var L = LOOK[S.lv] || LOOK.classico, i, w = 0.06, c = '#fff';
    K.floor(-HW - 0.4, -HL + 0.4, HW + 0.4, HL + 0.6, 'rgba(15,15,20,.25)', null, FL);
    for (i = 0; i < 4; i++) K.box(i & 1 ? 1.9 : -1.9, FL, i < 2 ? 3.3 : -3.3, 0.28, 2.1, 0.28, INK);
    K.box(0, -0.24, 0, HW * 2, 0.24, HL * 2, L[5], { top: L[4], side: L[5], lw: 4 });
    K.floor(-HW, -HL, -HW + w * 2, HL, c); K.floor(HW - w * 2, -HL, HW, HL, c); K.floor(-HW, HL - w * 2, HW, HL, c); K.floor(-HW, -HL, HW, -HL + w * 2, c); K.floor(-w / 2, -HL, w / 2, HL, 'rgba(255,255,255,.75)');
    for (i = 0; i < S.holes.length; i++) { K.disc(S.holes[i][0], 0.01, S.holes[i][1], 0.56, '#ff7ac0', INK, 'y', 3); K.disc(S.holes[i][0], 0.012, S.holes[i][1], 0.44, INK); }
  }
  function net(K, S) {
    if (K.three) return net3(K, S);
    var h = S.net, i, W = HW + 0.25, hot = S.tw === 'rede';
    K.poly([[-W, 0, 0], [W, 0, 0], [W, h, 0], [-W, h, 0]], hot ? 'rgba(255,122,192,.5)' : 'rgba(15,15,20,.3)');
    for (i = -W; i < W; i += W / 12) K.line([i, 0, 0], [i, h, 0], 'rgba(255,255,255,.45)', 0.015);
    for (i = 0.12; i < h; i += 0.14) K.line([-W, i, 0], [W, i, 0], 'rgba(255,255,255,.45)', 0.015);
    K.line([-W, h, 0], [W, h, 0], INK, 0.12); K.line([-W, h, 0], [W, h, 0], '#fff', 0.075);
    K.cyl(-W, -0.2, 0, 0.07, h + 0.3, hot ? '#ff7ac0' : '#ffce1f'); K.cyl(W, -0.2, 0, 0.07, h + 0.3, hot ? '#ff7ac0' : '#ffce1f');
  }
  function shroom(K, x, z, i) {
    if (K.three) return shroom3(K, x, z, i);
    var t = K.time - (boing[i] || -9), sq = t < 0.5 ? 1 + Math.sin(t * 25) * 0.3 * (1 - t * 2) : 1, a, c = K.ctx, q, k;
    K.shade(x, z, 0.55, 0.3); K.cyl(x, 0, z, 0.2, 0.3 * sq, '#f1f0ea'); q = K.p(x, 0.3 * sq, z); k = q.s;
    c.save(); c.translate(q.x, q.y); c.scale(1 / Math.sqrt(sq), sq); c.beginPath(); c.arc(0, 0, k * 0.56, Math.PI, 0); c.quadraticCurveTo(0, k * 0.3, -k * 0.56, 0); c.closePath(); c.fillStyle = '#f0443a'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#fff'; for (a = -1; a <= 1; a++) { c.beginPath(); c.arc(a * k * 0.3, -k * (a ? 0.14 : 0.32), k * 0.1, 0, 6.3); c.fill(); } c.restore();
  }
  // ---------- raquete e jogadores ----------
  function swing(p) { var f = Math.sin((1 - p.sw) * Math.PI) * (p.sw > 0 ? 1 : 0); return { x: p.sx * f * 0.9, y: p.sy * f * 0.75, z: f * 0.8, f: f }; }
  function paddle(K, p, x, y, z, big) {   // lâmina na cor da pessoa, com o rosto dela
    if (K.three) return paddle3(K, p, x, y, z, big);
    var w = swing(p), s = p.side ? -1 : 1, q = K.p(x + w.x, y + w.y, z + w.z * s), c = K.ctx, r = 0.43 * q.s * (big || 1), lw = Math.max(2, r * 0.07), a = (p.side ? -18 : 18) + p.a * 0.35 + w.f * p.sx * 50, col = K.color(p.id);
    c.save(); c.translate(q.x, q.y); c.rotate(a * Math.PI / 180); c.scale(1 - w.f * 0.35 * Math.abs(p.sx), 1 - w.f * 0.25 * Math.abs(p.sy));
    c.lineJoin = 'round'; c.fillStyle = '#c98b4b'; c.strokeStyle = INK; c.lineWidth = lw; c.fillRect(-r * 0.2, r * 0.8, r * 0.4, r * 0.95); c.strokeRect(-r * 0.2, r * 0.8, r * 0.4, r * 0.95);
    c.beginPath(); c.arc(lw * 1.2, lw * 1.2, r, 0, 6.3); c.fillStyle = INK; c.fill();
    c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fillStyle = col; c.fill(); c.stroke();
    c.save(); c.clip(); c.fillStyle = 'rgba(15,15,20,.18)'; c.fillRect(-r, r * 0.62, r * 2, r); c.restore();
    c.lineWidth = lw * 0.8; c.beginPath(); c.moveTo(-r * 0.78, r * 0.62); c.lineTo(r * 0.78, r * 0.62); c.stroke();
    if (!p.side) c.drawImage(K.faceCanvas(p.id), -r * 0.58, -r * 0.68, r * 1.16, r * 1.16);
    c.beginPath(); c.arc(-r * 0.05, -r * 0.05, r * 0.84, 3.5, 4.4); c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
    c.restore(); return { x: x + w.x, y: y + w.y - 0.6, z: z + w.z * s };
  }
  function near(K, p) {   // quem está perto da câmera é só braço e raquete: nada tapa a bola
    var w = swing(p), hx = p.x + w.x + 0.1, hy = p.y + w.y - 0.62, hz = p.z + w.z, ex = p.x + 1, col = K.color(p.id);
    K.shade(p.x, p.z + 0.5, 0.3, 0.22, 0);
    if (K.three) { K.tube([ex, -2.4, p.z - 2.6], [hx, hy - 0.05, hz - 0.1], 0.19, col); K.torus([hx + (ex - hx) * 0.1, hy - 0.2, hz - 0.25], 0.2, '#ffffff', [ex - hx, -2.4 - hy, p.z - 2.6 - hz], 1.6); paddle3(K, p, p.x, p.y, p.z); K.ball(hx, hy, hz, 0.2, '#ffffff'); return; }
    K.path([[ex, -2.4, p.z - 2.6], [hx, hy, hz]], INK, 0.46); K.path([[ex, -2.4, p.z - 2.6], [hx, hy, hz]], col, 0.37);
    paddle(K, p, p.x, p.y, p.z); K.ball(hx, hy, hz, 0.19, '#fff');
  }
  function man(K, S, p, px, py, pz, bx, h, back) {   // corpo inteiro com a mão grudada na raquete
    var w = swing(p), s = p.side ? -1 : 1, sx = bx + 0.14 * h, sy = FL + 0.63 * h - 0.05 * h, dx = px + w.x - sx, dy = sy - (py + w.y - 0.55), d = Math.sqrt(dx * dx + dy * dy);
    K.person(p.id, bx, FL, pz + (back ? -0.1 : 0.35), { h: h, back: back, arm: Math.atan2(dx, dy) * 180 / Math.PI, reach: Math.max(0.6, Math.min(1.6, d / (0.29 * h))), arm2: -40, crouch: 0.25, step: p.mv ? p.run : 0, lean: p.mv ? 8 : clamp(dx * 5, -9, 9) });
    if (K.three && back) { d = K.F; paddle3(K, p, px - d[0] * 0.75, py - d[1] * 0.75, pz + 0.1 - d[2] * 0.75, 0.85); return; }   // à frente do corpo, sem sair do lugar na tela
    paddle(K, p, px, py, pz + s * 0.1, back ? 0.9 : 1.15);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mineOf(S, id) { var i; for (i = 0; i < S.bs.length; i++) if (S.bs[i].hit === id && S.bs[i].eta < 0.8 && S.st !== 'serve') return S.bs[i]; return null; }
  function player(K, S, p) {
    var roda = S.lv === 'roda', b, px, py, k, h = 3.7, sd = p.side ? -1 : 1;
    if (p.out && Math.abs(p.x) > 7) { K.person(p.id, p.x, FL, p.z, { h: 3.2, arm: 60 + Math.sin(K.time * 6) * 20, arm2: -40, alpha: 0.75 }); return; }
    if (!roda) { if (p.side) man(K, S, p, p.x, p.y, p.z, p.x - 0.85, 4.7, false); else near(K, p); return; }
    b = mineOf(S, p.id); px = p.x + 0.9; py = 0.35;
    if (b) { k = clamp((0.8 - b.eta) * 3, 0, 1); px += (b.cx - px) * k; py += (b.cy - py) * k; }
    if (p.sw > 0) { px = p.x + 0.6; py = 0.5; }
    man(K, S, p, px, py, b ? -sd * HZ * 1.03 : p.z, b ? p.x + (px - p.x) * 0.8 - 0.9 * k : p.x, h, !p.side && !p.mv);
  }
  function guide(K, S, b) {   // anel que fecha na hora de bater
    var p = S.ps[b.hit]; if (!p || b.eta > 0.85 || b.eta < -0.12) return;
    var z = p.side ? HZ : -HZ, q = K.p(b.cx, b.cy, z), c = K.ctx, r = 0.5 * q.s, R = r * (1 + Math.max(0, b.eta) * 1.9), ok = b.eta < 0.17, hi = b.hi && S.lv !== 'alvos', col = hi ? '#f0443a' : ok ? '#35d07f' : '#fff';
    c.lineWidth = r * 0.24; c.strokeStyle = INK; c.beginPath(); c.arc(q.x, q.y, R, 0, 6.3); c.stroke(); c.lineWidth = r * 0.13; c.strokeStyle = col; c.stroke();
    if (hi && b.eta > 0.05) K.text('CORTE!', q.x, q.y - R - r * 0.45, Math.max(24, r * 0.55), '#ffce1f', 'center', INK);
  }
  function cup(K, x, z, v, y) {
    if (K.three) return cup3(K, x, z, v);
    var q; K.shade(x, z, 0.36, 0.3); K.cyl(x, y || 0, z, 0.3, 0.62, CUPC[v] || '#ffce1f', '#fff'); q = K.p(x, 0.3, z - 0.3); K.text(String(v), q.x, q.y, q.s * 0.36, v === 20 ? INK : '#fff');
  }
  function duck(K, x) {
    if (K.three) return duck3(K, x);
    var y = 0.45 + Math.abs(Math.sin(K.time * 5)) * 0.12, d = Math.cos(K.time * 0.9) > 0 ? 1 : -1, q;
    K.shade(x, 3.7, 0.4, 0.3); K.ball(x, y, 3.7, 0.36, '#ffce1f'); K.ball(x + d * 0.2, y + 0.42, 3.68, 0.25, '#ffce1f'); q = K.p(x + d * 0.45, y + 0.4, 3.6); K.ctx.fillStyle = '#ff8a3d'; K.ctx.fillRect(q.x - q.s * 0.12, q.y - q.s * 0.06, q.s * 0.26, q.s * 0.12); q = K.p(x + d * 0.24, y + 0.5, 3.4); K.ctx.fillStyle = INK; K.ctx.fillRect(q.x - 2, q.y - 3, 5, 6);
    q = K.p(x, y - 0.02, 3.3); K.text('50', q.x, q.y, q.s * 0.34, INK);
  }
  function robot(K, S) {
    if (K.three) return robot3(K, S);
    var b = S.bs[0], near = b && b.hit >= 0 && b.eta > 0.75, y = near ? 0.12 : 0;
    K.box(0, FL, 5.5, 1.5, 2.6, 0.9, '#55555e', { top: '#8a8a94' }); K.box(0, 0.35 + y, 5.4, 1.9, 1.5, 1, '#ff8a3d', { top: '#ffb27a' });
    K.disc(-0.45, 1.4 + y, 4.88, 0.26, '#fff', INK, 'z', 3); K.disc(0.45, 1.4 + y, 4.88, 0.26, '#fff', INK, 'z', 3); K.disc(-0.45, 1.36 + y, 4.87, 0.1, INK, null, 'z'); K.disc(0.45, 1.36 + y, 4.87, 0.1, INK, null, 'z');
    K.disc(0, 0.85 + y, 4.88, near ? 0.34 : 0.22, INK, null, 'z'); K.line([0, 1.85 + y, 5.4], [0, 2.3 + y, 5.4], INK, 0.09); K.ball(0, 2.35 + y, 5.4, 0.15, Math.sin(K.time * 8) > 0 ? '#f0443a' : '#ffce1f');
  }
  var game = {
    title: 'Pingue-pongue', color: '#ff8a3d', bg: '#e4704f', lerp: ['x', 'y', 'z', 'sw', 'a', 'run', 'eta', 'net', 'gold'], snap: 4,
    camera: function (K, S) {
      var b = S.bs[0], bx = b ? clamp(b.x, -3, 3) : 0;
      if (S.lv === 'roda') return { id: 'r', x: bx * 0.1, y: 7.7, z: -13, tx: bx * 0.1, ty: -0.95, tz: -0.6, fov: 42, ease: 3 };
      if (S.lv === 'alvos') return { id: 'a', x: bx * 0.08, y: 4.5, z: -9.4, tx: bx * 0.08, ty: -0.15, tz: 0.9, fov: 46, ease: 3 };
      return { id: 'c', x: bx * 0.16, y: 4, z: -10, tx: bx * 0.14, ty: 0.05, tz: 0.6, fov: 46, ease: 4 };
    },
    draw: function (K, S) {
      var i, f, c = K.ctx; guides = [];
      room(K, S); K.put(0, 0, 4.4, function () { table(K, S); }); K.put(0, 0, 0, function () { net(K, S); });
      for (i = 0; i < S.ps.length; i++) (function (p) { if (S.lv === 'alvos' && p.id !== S.who) return; K.put(p.x, 0, p.side && S.lv !== 'roda' ? p.z + 0.5 : p.z, function () { player(K, S, p); }); })(S.ps[i]);
      for (i = 0; i < S.mush.length; i++) (function (m, k) { K.put(m[0], 0, m[1], function () { shroom(K, m[0], m[1], k); }); })(S.mush[i], i);
      if (S.lv === 'alvos') {
        K.put(0, 0, 5.4, function () { robot(K, S); }); K.put(S.gold, 0, 3.7, function () { duck(K, S.gold); });
        for (i = 0; i < 9; i++) if (S.cups.charAt(i) === '1') (function (u) { K.put(u[0], 0, u[1], function () { cup(K, u[0], u[1], u[2]); }); })(CUPS[i]);
        for (i = fly.length - 1; i >= 0; i--) { f = fly[i]; f.t += K.dt; f.vy -= 12 * K.dt; f.x += f.vx * K.dt; f.y += f.vy * K.dt; f.z += f.vz * K.dt; if (f.t > 1.1) fly.splice(i, 1); else (function (o) { K.put(o.x, o.y, o.z, function () { if (K.three) return flyCup3(K, o); var q = K.p(o.x, o.y, o.z), s = q.s; c.save(); c.translate(q.x, q.y); c.rotate(o.t * o.r); c.fillStyle = CUPC[o.v]; c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(-s * 0.32, -s * 0.3); c.lineTo(s * 0.32, -s * 0.3); c.lineTo(s * 0.24, s * 0.32); c.lineTo(-s * 0.24, s * 0.32); c.closePath(); c.fill(); c.stroke(); c.restore(); }); })(f); }
      }
      for (i = 0; i < S.bs.length; i++) (function (b) {
        if (!b.on) { K.noTrail('b' + b.id); return; }
        var on = Math.abs(b.x) < HW && Math.abs(b.z) < HL;
        K.put(b.x, 0, b.z + 0.1, function () { K.shade(b.x, b.z, 0.17, 0.45, on ? 0.01 : FL); });
        K.put(b.x, b.y, b.z - (b.z < -3.4 ? 1.4 : 0.15), function () { K.trail('b' + b.id, b.x, b.y, b.z, b.sm ? '#f0443a' : SPIN[b.sp], b.sm ? 0.34 : 0.2); K.ball(b.x, b.y, b.z, 0.15, b.id ? '#ffce1f' : '#fff'); });
        if (b.hit >= 0 && S.st !== 'serve') if (K.three) guides.push(b); else K.put(b.cx, 0, S.ps[b.hit].side ? 3.6 : -6, function () { guide(K, S, b); });
      })(S.bs[i]);
    },
    over: function (K, S, G) {
      var i, b, h = K.H, t = '', col = '#fff', p;
      for (i = 0; i < guides.length; i++) guide(K, S, guides[i]);   // no 3D a mira vem por último
      if (S.st === 'serve') { t = K.seat(S.sv).name + ' saca: balance!'; col = K.color(S.sv); }
      else for (i = 0; i < S.bs.length; i++) { b = S.bs[i]; if (b.hit >= 0 && !(G.seats[b.hit] || {}).bot && b.sp === 2) { t = 'Bola cortada: bata PARA CIMA'; col = SPIN[2]; } }
      if (!t && S.fin && S.rally < 1) { t = 'FINAL: um contra um!'; col = '#ffce1f'; }
      if (t) K.tag(t, K.W / 2, h * 0.94, h * 0.04, col);
      if (S.rally > 4 && S.st === 'rally') K.tag(S.rally + ' trocas' + (S.sp > 1.15 ? ' · acelerando!' : ''), K.W * 0.5, h * 0.155, h * 0.034, '#ffce1f');
      if (S.lv === 'alvos') { p = S.who; K.tag('Bolas: ' + S.left, K.W * 0.985, h * 0.18, h * 0.04, '#fff', 'right'); if (S.medal) K.tag(S.medal, K.W * 0.985, h * 0.27, h * 0.04, { OURO: '#ffce1f', PRATA: '#d5d9e2', BRONZE: '#e09a5a' }[S.medal], 'right'); if (S.ps.length > 1) K.tag('Vez de ' + K.seat(p).name, K.W / 2, h * 0.94, h * 0.045, K.color(p)); else K.tag('Fraco cai perto · forte vai longe', K.W / 2, h * 0.94, h * 0.034, '#fff'); }
    },
    fx: function (K, f, S) {
      var x = f.x, y = f.y, z = f.z, n;
      if (f.k === 'hit' || f.k === 'smash') {
        K.sfx(f.k === 'smash' ? 'boom' : 'hit'); K.burst(x, Math.max(0.1, y), z, SPIN[f.sp] || '#fff', f.k === 'smash' ? 22 : 9, f.k === 'smash' ? 6 : 3, 0.35, 0.12, 3); if (f.k === 'smash') { K.shake(16); K.float(x, y + 0.6, z, 'CORTADA!', '#f0443a'); K.ring(x, y, z, '#ffce1f', 1.6, 0.35); }
        else if (S.lv !== 'alvos') { n = f.good < 0.4 ? 'QUASE…' : ['', 'TOPSPIN', 'POR BAIXO', 'CURVA'][f.sp]; if (f.good > 0.9) { n += '!'; K.shake(4); } if (z < 0 || f.good > 0.9) K.float(x, y + 0.55, z, n, f.good < 0.4 ? '#fff' : SPIN[f.sp]); }
      } else if (f.k === 'bounce') { K.sfx('bump'); K.ring(x, 0.02, z, SPIN[f.sp] || '#fff', 0.55, 0.35); if (f.sp === 1) K.burst(x, 0.05, z, '#ff8a3d', 5, 2, 0.3, 0.09, 2); }
      else if (f.k === 'net') { K.sfx('out'); K.burst(x, 0.3, z, '#fff', 10, 2, 0.4, 0.1, 2); }
      else if (f.k === 'miss') { K.sfx('throw'); if (f.hit) K.float(x, y + 0.7, z, 'Fora de hora', '#fff'); }
      else if (f.k === 'hole') { K.sfx('splash'); K.ring(x, 0.03, z, '#ff7ac0', 1.3, 0.6); K.burst(x, 0.1, z, '#ff7ac0', 16, 3, 0.6, 0.14, 5); }
      else if (f.k === 'boing') { K.sfx('jump'); boing[f.i] = K.time; K.float(x, 1, z, 'BOING!', '#ffce1f'); }
      else if (f.k === 'extra') { K.sfx('power'); K.float(0, 2.4, 0, 'BOLA EXTRA!', '#ffce1f'); }
      else if (f.k === 'feed') { K.sfx('pop'); }
      else if (f.k === 'gone') K.sfx('out');
      else if (f.k === 'dash') K.sfx('paint');
      else if (f.k === 'cup') { K.sfx('score'); K.shake(5); K.burst(x, 0.4, z, f.i === 9 ? '#ffce1f' : '#fff', 14, 3, 0.5, 0.13, 5); K.float(x, 1.1, z, '+' + f.v + (f.c > 1 ? '  ×' + f.c : ''), f.c > 2 ? '#ffce1f' : '#fff'); if (f.i < 9) fly.push({ x: CUPS[f.i][0], y: 0.4, z: CUPS[f.i][1], vx: (Math.random() - 0.5) * 4, vy: 6, vz: 4, t: 0, r: 9 + Math.random() * 6, v: CUPS[f.i][2] }); }
    },
    hud: function (slot, S) { return { text: S.txt[slot], out: S.ps[slot] && S.ps[slot].out }; },
  };
  if (window.MotionTV) window.MotionTV.register('pingue', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('pingue', game); }); }
})();
