'use strict';
// Basquete na TV: câmera atrás de quem arremessa, com a cesta à frente. Só desenho; as regras ficam em ./sim.js.
(function () {
  var INK = '#0f0f14', FANS = ['#f0443a', '#ffce1f', '#3db4f2', '#ffffff', '#ff7ac0', '#35d07f', '#ff8a3d'];
  var bg = null, bgKey = '';
  function solo(S) { return S.lv === 'repete' || S.lv === 'maluca'; }

  // ---- cenários (tudo parado: vai para uma tela guardada) ----
  function arcade(K, S) {   // fliperama: parede de neon e uma raia por jogador
    var i, p, x, n = S.ps.length;
    K.sky('#2a1f4d', '#4a3180'); K.ground('#3a2a63');
    for (i = 0; i < 12; i++) K.floor(-15 + i * 2.6, -2, -13.7 + i * 2.6, 9, i % 2 ? '#443274' : '#3a2a63');
    K.box(0, 0, 9, 60, 9, 0.5, '#5b3fa0', { stroke: null });
    for (i = 0; i < 9; i++) { x = (i - 4) * 3.4; K.poly([[x - 1.2, 5.6, 8.7], [x, 7.6, 8.7], [x + 1.2, 5.6, 8.7]], i % 3 === 0 ? '#ff7ac0' : i % 3 === 1 ? '#3db4f2' : '#ffce1f', INK, 3); if (K.three) neon(K, x, i); }
    K.box(0, 4.7, 8.7, 60, 0.35, 0.1, '#ffce1f', {});
    for (i = -1; i < 2; i += 2) for (p = 0; p < 3; p++) cabinet(K, i * (n * 1.35 + 1.6 + p * 1.7), 7.4, p);
    for (i = 0; i < n; i++) {
      x = S.ps[i].x;
      K.poly([[x - 1.2, 0.5, 1.1], [x + 1.2, 0.5, 1.1], [x + 1.2, 1.1, 5.7], [x - 1.2, 1.1, 5.7]], i % 2 ? '#ffb45e' : '#ff9d45', INK, 3);
      K.poly([[x - 0.45, 0.54, 1.2], [x + 0.45, 0.54, 1.2], [x + 0.45, 1.1, 5.6], [x - 0.45, 1.1, 5.6]], K.color(S.ps[i].id));
      K.poly([[x - 1.2, 0, 1.1], [x + 1.2, 0, 1.1], [x + 1.2, 0.5, 1.1], [x - 1.2, 0.5, 1.1]], K.color(S.ps[i].id), INK, 3);
      K.box(x, 0, 6, 2.5, 4.9, 0.3, '#26263a', {});
    }
    for (i = 0; i <= n; i++) { x = (i - n / 2) * 2.7; K.poly([[x, 0, 1], [x, 1.6, 1], [x, 2.3, 5.8], [x, 0, 5.8]], 'rgba(255,255,255,.2)'); K.line([x, 1.6, 1], [x, 2.3, 5.8], '#f1f0ea', 0.09); K.line([x, 0, 1], [x, 1.6, 1], '#f1f0ea', 0.09); }
  }
  function neon(K, x, i) {   // tubos de neon e luminárias penduradas
    var c = ['#ff7ac0', '#3db4f2', '#ffce1f'][i % 3], a = [x - 1.4, 5.45, 8.5], b = [x, 7.85, 8.5], d = [x + 1.4, 5.45, 8.5]; K.rod(a, b, 0.07, c, { flash: 0.5 }); K.rod(b, d, 0.07, c, { flash: 0.5 }); K.rod(d, a, 0.07, c, { flash: 0.5 });
    if (i % 2) { K.rod([x, 7.1, 6.6], [x, 9, 6.6], 0.04, INK, {}); K.cone([x, 6.6, 6.6], [x, 7.4, 6.6], 0.6, '#26263a', {}); K.ball(x, 6.6, 6.6, 0.26, '#fff3b0', { flash: true }); }
  }
  function cabinet(K, x, z, i) { var c = ['#f0443a', '#35d07f', '#3db4f2'][i % 3]; K.box(x, 0, z, 1.3, 2.6, 0.9, c, {}); K.poly([[x - 0.5, 1.4, z - 0.46], [x + 0.5, 1.4, z - 0.46], [x + 0.5, 2.1, z - 0.46], [x - 0.5, 2.1, z - 0.46]], '#0f2b3a', INK, 3); if (K.three) { K.rbox(x, 1.05, z - 0.55, 1.3, 0.14, 0.5, 0, '#26263a', {}); K.rod([x - 0.25, 1.1, z - 0.6], [x - 0.25, 1.35, z - 0.6], 0.03, INK, {}); K.ball(x - 0.25, 1.38, z - 0.6, 0.08, '#ffce1f'); K.box(x, 2.6, z - 0.1, 1.3, 0.4, 0.8, '#ffce1f', {}); } K.poly([[x - 0.2, 1.6, z - 0.47], [x + 0.25, 1.6, z - 0.47], [x, 1.95, z - 0.47]], '#ffce1f'); }
  function gym(K, S) {   // ginásio: arquibancada e quadra de madeira
    var i, j, p, s, z = S.hp[0].z, w = Math.max(9, S.ps.length * 1.6 + 6);
    K.sky('#1f5f8b', '#8fd0ee'); K.ground('#c98b4b');
    for (i = 0; i < 26; i++) K.floor((i - 13) * 1.4, -3, (i - 13) * 1.4 + 1.4, z + 4, i % 2 ? '#e2a562' : '#dc9b56');
    for (j = 3; j >= 0; j--) {
      K.box(0, 0, z + 5.2 + j * 1.3, 70, 1 + j * 1.05, 1.3, j % 2 ? '#2c4f77' : '#355f8c', {});
      if (K.three) continue;
      for (i = 0; i < 40; i++) {
        p = K.p((i - 20) * 1.15 + (j % 2) * 0.5 + (i * 7 % 5) * 0.08, 1 + j * 1.05, z + 5.2 + j * 1.3); if (p.x < -60 || p.x > K.W + 60 || (i * 5 + j * 3) % 11 === 0) continue; s = p.s * 0.62;
        K.ctx.fillStyle = FANS[(i * 3 + j * 2) % 7]; K.ctx.fillRect(p.x - s / 2, p.y - s, s, s); K.ctx.fillStyle = (i + j) % 3 ? '#8a5a35' : '#f2c79b'; K.ctx.fillRect(p.x - s * 0.28, p.y - s * 1.55, s * 0.56, s * 0.6);
      }
    }
    if (K.three) {
      K.crowd({ n: 22, rows: 4, x0: -15, x1: 15, y: 1, z0: z + 5.2, bz: 1.3, up: 1.05, size: 1, seed: 3, colors: FANS });
      K.box(0, 0, z + 11, 70, 13, 0.5, '#4f9cc4', {});
      for (i = -3; i < 4; i++) { K.box(i * 5.2, 6.9, z + 10.6, 3.6, 2, 0.2, '#d8f2ff', { side: '#f1f0ea' }); K.box(i * 5.2, 6.9, z + 10.45, 0.14, 2, 0.1, '#f1f0ea', {}); }
      for (i = -2; i < 3; i++) { K.rod([i * 5.4, 9, z + 3], [i * 5.4, 11, z + 3], 0.05, INK, {}); K.cone([i * 5.4, 8.5, z + 3], [i * 5.4, 9.4, z + 3], 0.8, '#3a3a55', {}); K.ball(i * 5.4, 8.5, z + 3, 0.34, '#fff3b0', { flash: true }); }
    }
    for (i = 0; i < 7; i++) { p = (i - 3) * 6; K.box(p, 0, z + 3.9, 5.9, 0.95, 0.2, ['#f0443a', '#ffce1f', '#3db4f2', '#f1f0ea', '#35d07f', '#ff7ac0', '#ff8a3d'][i], {}); }
    for (i = -3; i < 4; i++) { p = i * 4.4; K.poly([[p - 1.1, 7.7, z + 9], [p + 1.1, 7.7, z + 9], [p, 6.3, z + 9]], FANS[(i + 7) % 7], INK, 3); }
    // linhas da quadra
    K.line([-w, 0.01, z + 1.4], [w, 0.01, z + 1.4], '#fff', 0.09);
    for (i = 0; i < S.hp.length; i++) lane(K, S.hp[i].x, z, S.lv === 'repete' ? '#3db4f2' : K.color(S.ps[i].id), S.lv === 'repete' ? 2.1 : 1.05);
    K.line([-w, 0.01, 0.75], [w, 0.01, 0.75], '#fff', 0.1);
  }
  function lane(K, x, z, c, r) { K.floor(x - r, z - 3.6, x + r, z + 1.4, c, '#fff'); K.path(arc(x, z - 3.6, r), '#fff', 0.08); }
  function arc(x, z, r) { var o = [], i; for (i = 0; i <= 12; i++) o.push([x - Math.cos(Math.PI * i / 12) * r, 0.01, z - Math.sin(Math.PI * i / 12) * r]); return o; }
  function yard(K) {   // cesta maluca: parquinho na laje
    var i, x;
    K.sky('#ff9fd0', '#ffe9b8'); for (i = 0; i < 17; i++) { x = (i - 8) * 5; K.box(x, 0, 34 + (i % 3) * 4, 5.4, 4 + (i * 7 % 6) * 1.7, 4, ['#b98ad8', '#8fa8e6', '#e08ab8'][i % 3], { stroke: INK, lw: 2 }); }
    K.ground('#7ed0a0'); for (i = 0; i < 9; i++) K.floor(-18 + i * 4, -2, -16 + i * 4, 14, '#74c696');
    K.box(0, 0, 14, 40, 1.4, 0.4, '#fff', {}); for (i = -9; i < 10; i++) K.poly([[i * 2 - 0.5, 0.3, 13.7], [i * 2 + 0.5, 0.3, 13.7], [i * 2 + 0.5, 1.1, 13.7], [i * 2 - 0.5, 1.1, 13.7]], FANS[(i + 14) % 7], INK, 2);
    for (i = -1; i < 2; i += 2) { K.box(i * 8.2, 0, 11, 0.5, 5, 0.5, '#7a4a21', {}); if (K.three) { K.cloud(i * 9, 11.5 + i, 30, 2.2, '#ffffff'); K.ball(i * 8.2 - 1.1, 5.4, 11, 1.2, '#35d07f'); } K.ball(i * 8.2, 6, 11, 1.8, '#35d07f'); K.ball(i * 8.2 + 1, 5.3, 10.6, 1.2, '#2f9e5b'); }
    if (K.three) for (i = -1; i < 2; i += 2) for (x = 3.4; x < 9.2; x += 2.7) K.cyl(i * 5.5, 0, x, 0.14, 0.62, '#ffce1f', '#fff3b0');
    // cama elástica
    K.box(0, 0, 6.2, 11.6, 0.3, 6.6, '#3db4f2', { top: '#26263a' }); K.floor(-5.2, 3.5, 5.2, 8.9, '#3a3a55', '#ffce1f', 0.31);
    for (i = -4; i < 5; i++) K.line([i * 1.15, 0.32, 3.5], [i * 1.15, 0.32, 8.9], 'rgba(255,255,255,.18)', 0.05); for (i = 0; i < 5; i++) K.line([-5.2, 0.32, 3.9 + i * 1.1], [5.2, 0.32, 3.9 + i * 1.1], 'rgba(255,255,255,.18)', 0.05);
  }
  function scenery(K, S) {
    if (K.three) { if (S.lv === 'maquina') arcade(K, S); else if (S.lv === 'maluca') yard(K); else gym(K, S); return; }   // sólido não cabe na tela guardada
    var key = [S.lv, S.hp[0].z, S.ps.length, K.W, K.H, Math.round(K.cam.y * 50), Math.round(K.cam.z * 50), Math.round(K.cam.x * 50), Math.round((K.cam.fov || 0) * 10)].join(), c, old;
    if (key !== bgKey || !bg) {
      if (!bg) bg = document.createElement('canvas'); bg.width = K.W; bg.height = K.H; c = bg.getContext('2d'); c.lineJoin = 'round'; c.lineCap = 'round'; old = K.ctx; K.ctx = c;
      try { if (S.lv === 'maquina') arcade(K, S); else if (S.lv === 'maluca') yard(K); else gym(K, S); } finally { K.ctx = old; }
      bgKey = key;
    }
    K.ctx.drawImage(bg, 0, 0, K.W, K.H);
  }

  // ---- cesta ----
  function ring(K, h, front) {
    if (K.three) { if (!front) K.torus([h.x, h.y, h.z], h.r, h.p === 1 ? '#35d07f' : h.p === 3 ? '#3db4f2' : h.p === 5 ? '#ffce1f' : '#f0443a', [0, 1, 0], 0.11 / h.r * 1.0); return; }
    var o = [], i, a; for (i = 0; i <= 10; i++) { a = Math.PI * i / 10 + (front ? Math.PI : 0); o.push([h.x + Math.cos(a) * h.r, h.y, h.z + Math.sin(a) * h.r]); }
    K.path(o, INK, 0.13); K.path(o, h.p === 1 ? '#35d07f' : h.p === 3 ? '#3db4f2' : h.p === 5 ? '#ffce1f' : '#f0443a', 0.075);
  }
  function net(K, h, front) {
    var i, a, b, c = K.ctx, p, q, n = 6, r2 = h.r * (0.55 + h.n * 0.25), dy = 0.52 + h.n * 0.16, sw = Math.sin(K.time * 22) * h.n * 0.09, off = front ? Math.PI : 0, L;
    if (K.three) {   // losangos de corda com duas voltas
      for (i = 0; i < n; i++) for (b = -1; b < 2; b += 2) {
        L = []; for (a = 0; a < 4; a++) { p = off + Math.PI * (i + 0.5 + b * (a / 3 - 0.5) * 1.6) / n; q = h.r + (r2 - h.r) * Math.sin(a / 3 * Math.PI / 2); L.push([h.x + sw * a / 3 + Math.cos(p) * q, h.y - dy * a / 3, h.z + Math.sin(p) * q]); }
        K.ribbon(L, '#ffffff', 0.032);
      }
      return;
    }
    c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = Math.max(1.5, K.p(h.x, h.y, h.z).s * 0.022); c.beginPath();
    for (i = 0; i <= n; i++) {
      a = Math.PI * i / n + off;
      for (b = -1; b < 2; b += 2) { if (i + b < 0 || i + b > n) continue; p = K.p(h.x + Math.cos(a) * h.r, h.y, h.z + Math.sin(a) * h.r); q = K.p(h.x + sw + Math.cos(a + b * Math.PI / n) * r2, h.y - dy, h.z + Math.sin(a + b * Math.PI / n) * r2); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); }
    }
    c.stroke();
  }
  function board(K, h, S) {
    var z = h.z + h.r + 0.1, y = h.y - 0.15, x = h.x, bank = S.bank;
    if (S.lv !== 'maquina') { K.box(x, 0, z + 0.9, 0.3, y + 0.6, 0.3, '#3a3a55', {}); K.line([x, y + 0.5, z + 0.8], [x, y + 0.4, z + 0.1], INK, 0.2); }
    K.box(x, y, z + 0.05, 1.84, 1.3, 0.1, bank ? '#ffce1f' : '#ffffff', { side: '#c9c7be' });
    K.path([[x - 0.32, y + 0.25, z - 0.02], [x - 0.32, y + 0.8, z - 0.02], [x + 0.32, y + 0.8, z - 0.02], [x + 0.32, y + 0.25, z - 0.02], [x - 0.32, y + 0.25, z - 0.02]], '#f0443a', 0.07);
    K.line([x, h.y, z], [x, h.y, h.z + h.r], INK, 0.12);
  }
  function hoops(K, S) {
    S.hp.forEach(function (h) {
      K.put(h.x, h.y, h.z + h.r + 0.12, function () { if (h.b) board(K, h, S); else bucket(K, h); ring(K, h, false); net(K, h, false); });
      K.put(h.x, h.y, h.z - h.r - 0.02, function () { net(K, h, true); ring(K, h, true); if (h.p) label(K, h); });
      if (!h.b) K.shade(h.x, h.z, 0.7, 0.2, 0.33);
    });
  }
  function label(K, h) { var p = K.p(h.x + h.r + 0.5, h.y + 0.05, h.z); if (K.three) { tags.push([h, p]); return; } K.tag((h.p === 1 ? '1' : h.p) + (h.p === 1 ? ' ponto' : ' pontos'), p.x, p.y, 24, h.p === 1 ? '#35d07f' : h.p === 3 ? '#3db4f2' : '#ffce1f', 'left'); }
  var tags = [];   // placas dos pontos: no 3D saem por cima, no fim
  function bucket(K, h) {
    if (K.three) { K.rod([h.x - h.r, h.y, h.z], [h.x, h.y + 1.5, h.z], 0.03, INK, { ink: false }); K.rod([h.x + h.r, h.y, h.z], [h.x, h.y + 1.5, h.z], 0.03, INK, { ink: false }); K.egg(h.x, h.y + 2.25, h.z, 0.72, 0.82, 0.72, '#ff7ac0'); K.cone([h.x, h.y + 1.34, h.z], [h.x, h.y + 1.56, h.z], 0.14, '#d94f97', {}); K.egg(h.x - 0.28, h.y + 2.6, h.z - 0.55, 0.12, 0.17, 0.08, '#ffffff', { ink: false }); return; }
    K.line([h.x - h.r, h.y, h.z], [h.x, h.y + 1.5, h.z], INK, 0.06); K.line([h.x + h.r, h.y, h.z], [h.x, h.y + 1.5, h.z], INK, 0.06); K.ball(h.x, h.y + 2.2, h.z, 0.75, '#ff7ac0', { mark: function (c, x, y, R) { c.fillStyle = 'rgba(255,255,255,.6)'; K.ell(x - R * 0.35, y - R * 0.35, R * 0.2, R * 0.3); c.fill(); } }); }

  // ---- bola ----
  function seams(K) { return function (c, x, y, R) { c.strokeStyle = INK; c.lineWidth = Math.max(1, R * 0.12); c.beginPath(); c.moveTo(x - R, y); c.lineTo(x + R, y); c.moveTo(x, y - R); c.lineTo(x, y + R); c.stroke(); K.ell(x, y, R * 0.5, R); c.stroke(); }; }
  function bola(K, x, y, z, r, c, a) {   // bola com costura de verdade, girando
    if (!K.three) { K.ball(x, y, z, r, c, { mark: seams(K) }); return; }
    var s = Math.sin(a), k = Math.cos(a), q = 0.34; K.ball(x, y, z, r, c); K.torus([x, y, z], r * 0.99, INK, [0, k, s], q); K.torus([x, y, z], r * 0.99, INK, [1, 0, 0], q); K.torus([x, y, z], r * 0.99, INK, [0, -s, k], q);
  }
  function ball(K, b, S) {
    var z = b.z, hot = b.f; if (hot || b.g) K.trail('b' + b.id, b.x, b.y, b.z, hot ? '#ff8a3d' : '#ffce1f', 0.2); else K.trail('b' + b.id, b.x, b.y, b.z, K.color(b.o), 0.1);
    K.shade(b.x, b.z, 0.16, 0.25, S.lv === 'maquina' ? 0.6 + b.z * 0.1 : S.lv === 'maluca' && b.z > 3 && b.z < 9.4 ? 0.33 : 0.02);
    K.put(b.x, b.y, z, function () { bola(K, b.x, b.y, b.z, 0.17, b.g ? '#ffce1f' : hot ? '#ff5a2a' : '#ff8a3d', K.time * 7 + b.id); });
  }

  // ---- quem arremessa ----
  function player(K, p, S) {
    var up = p.up, on = S.lv !== 'repete' || S.who === p.id, z = 0.1, x = p.x, side = 0, hold = p.hd && !up; if (p.out) return;
    if (S.lv === 'repete' && !on) { side = queue(S, p.id); x = side; z = 1.6; }
    var arm = up ? 172 : hold ? 150 : 62 + Math.sin(K.time * 4 + p.id) * 4, has = !up && on && (S.lv !== 'tres' || p.left > 0) && (S.lv !== 'repete' || S.st === 'aim' || S.st === 'pick');
    K.put(x, 1, z, function () { K.person(p.id, x, 0, z, { h: 1.62, back: on, arm: on ? arm : 40 + Math.sin(K.time * 3 + p.id) * 14, arm2: on ? arm - 14 : 30, reach: 1, item: has ? 'ball' : null, ia: 0, jump: up * 0.3, crouch: hold ? 0.3 : 0, step: 0 }); });
    if (p.hot) flame(K, x, z);
    if (on && S.lv === 'tres' && p.left > 0) rack(K, p, x);
  }
  function queue(S, id) { var n = 0, i, a = []; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id !== S.who && !S.ps[i].out) a.push(S.ps[i].id); n = a.indexOf(id); return [-3.4, 3.4, -4.5][n] || 4.5; }
  function flame(K, x, z) { var i; if (Math.random() < K.dt * 26) K.burst(x + (Math.random() - 0.5) * 0.7, 0.3 + Math.random(), z - 0.2, i = Math.random() < 0.5 ? '#ff8a3d' : '#ffce1f', 1, 0.7, 0.5, 0.16, 2.4); }
  function rack(K, p, x) { var i; K.box(x + 0.98, 0.25, 0.7, 0.32, 0.1, 1.5, '#f1f0ea', {}); for (i = p.left - 1; i > 0; i--) ballAt(K, x + 0.98, 0.52, 0.15 + i * 0.3, i === p.left - 1 ? '#ffce1f' : '#ff8a3d'); }
  function ballAt(K, x, y, z, c) { K.put(x, y, z, function () { bola(K, x, y, z, 0.16, c, 0.5 + z); }); }
  // mira no chão e arco pontilhado do arremesso perfeito
  function guide(K, S, p) {
    var h = S.hp[solo(S) ? 0 : p.id], c = K.color(p.id), y, z, tx, top; if (!h || p.up > 0.2 || p.out) return;
    if (S.lv === 'maluca') { tx = p.aim; if (p.pl !== null && S.hp[p.ph]) { h = S.hp[p.ph]; K.disc(h.x, h.y + 0.02, h.z, h.r + 0.25, null, '#fff'); } K.path([[p.x, 0.36, 0.8], [tx, 0.36, 9]], c, 0.09); K.disc(tx, 0.36, 8.8, 0.26, c, INK); return; }
    if (S.lv === 'repete' && (S.who !== p.id || S.st !== 'aim')) return; if (S.lv === 'tres' && !p.left) return;
    tx = h.x + p.aim; top = 1.15 + h.z * 0.13; z = h.z + (S.bank ? h.r : 0); if (p.pl !== null && !S.dark) z += p.oz - (S.bank ? h.r : 0); y = h.y + (S.bank ? 0.5 : 0);
    if (K.three) { dots.push([K, S, p, h, tx, top, z, y]); return; }
    pontos(K, S, p, h, tx, top, z, y);
  }
  var dots = [];   // no 3D o arco sai no fim, por cima
  function pontos(K, S, p, h, tx, top, z, y) {
    var i, t, x, q, y0 = 2.1;
    for (i = 2; i < 12; i++) { t = i / 12; q = K.p(p.x + (tx - p.x) * t, y0 + (y - y0) * t + 4 * top * t * (1 - t), 0.35 + (z - 0.35) * t); x = Math.max(3, q.s * 0.05); K.ctx.fillStyle = p.pl !== null && !S.dark ? (p.pl >= h.bd[0] && p.pl <= h.bd[1] ? '#35d07f' : '#ff8a3d') : Math.abs(p.aim) < 0.5 ? '#ffffff' : '#ffce1f'; K.ctx.strokeStyle = INK; K.ctx.lineWidth = 2; K.ctx.beginPath(); K.ctx.arc(q.x, q.y, x, 0, 7); K.ctx.fill(); K.ctx.stroke(); }
  }
  // medidor de força, de cima para baixo como no celular: a faixa verde é a força certa; a seta mostra a bola puxada agora, ou o último arremesso
  function gauge(K, S, p) {
    var h = S.hp[solo(S) ? 0 : p.id], c = K.ctx, w = 24, H = 190, x, y, q, s, v, i, a, live = p.pl !== null, on = S.lv !== 'repete' || S.who === p.id; if (!on || p.out || S.st === 'pick' || S.dark) return;
    q = K.p(p.x - (S.ps.length > 2 ? 0.72 : 0.95), 0.1, 0.1); x = q.x - w / 2; y = Math.min(K.H * 0.9, q.y) - H; if (S.lv === 'repete') { x = K.W * 0.36; y = K.H * 0.6 - 20; }
    c.fillStyle = '#f1f0ea'; c.strokeStyle = INK; c.lineWidth = 4; c.fillRect(x, y, w, H); a = solo(S) && S.lv === 'maluca' ? S.hp : [h];
    for (i = 0; i < a.length; i++) { v = a[i].bd; c.fillStyle = S.lv === 'maluca' ? ['#35d07f', '#3db4f2', '#ffce1f'][i] : '#35d07f'; c.fillRect(x, y + H * v[0], w, H * (v[1] - v[0])); }
    c.strokeRect(x, y, w, H);
    if (live || p.lp !== null) { v = Math.max(0.02, Math.min(0.98, live ? p.pl : p.lp)); s = y + H * v; c.beginPath(); c.moveTo(x - 4, s); c.lineTo(x - 26, s - 13); c.lineTo(x - 26, s + 13); c.closePath(); c.fillStyle = K.color(p.id); c.fill(); c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(x, s); c.lineTo(x + w, s); c.lineWidth = 5; c.stroke(); }
  }

  var game = {
    title: 'Basquete', color: '#ff8a3d', bg: '#2a1f4d', lerp: ['x', 'y', 'z', 'aim', 'clock', 'up'], snap: 2.2,
    camera: function (K, S) {
      var n = S.ps.length, h = S.hp[0];
      if (S.lv === 'maquina') return { id: 'm' + n, x: 0, y: 3, z: n > 2 ? -5.6 : -4.4, tx: 0, ty: 2.15, tz: 4.8, fov: n > 2 ? 54 : 50, ease: 0 };
      if (S.lv === 'maluca') return { id: 'l', x: 0, y: 3.1, z: -5.4, tx: 0, ty: 2.45, tz: 6, fov: 54, ease: 0 };
      if (S.lv === 'tres') return { id: 't' + h.z, x: 0, y: 2.9, z: n > 2 ? -5.8 : -4.6, tx: 0, ty: 1.75, tz: h.z, fov: n > 2 ? 54 : 51, ease: 0 };
      return { id: 'r' + h.z + h.y, x: 0, y: 2.7, z: -4.4, tx: 0, ty: h.y > 4 ? 2.3 : 1.7, tz: h.z, fov: h.y > 4 ? 60 : 51, ease: 0 };
    },
    draw: function (K, S) {
      scenery(K, S);
      hoops(K, S);
      if (S.bob) bob(K, S.bob);
      S.ps.forEach(function (p) { guide(K, S, p); player(K, p, S); });
      S.bl.forEach(function (b) { ball(K, b, S); });
    },
    over: function (K, S) {
      var W = K.W, H = K.H, i, w, p, n;
      for (i = 0; i < dots.length; i++) pontos.apply(null, dots[i]); for (i = 0; i < tags.length; i++) { w = tags[i][0]; p = tags[i][1]; K.tag(w.p === 1 ? '1 ponto' : w.p + ' pontos', p.x, p.y, 24, w.p === 1 ? '#35d07f' : w.p === 3 ? '#3db4f2' : '#ffce1f', 'left'); } dots = []; tags = [];
      S.ps.forEach(function (q) { gauge(K, S, q); });
      if (S.lv === 'repete' && S.st === 'pick') {
        for (i = 0; i < 3; i++) { w = W * 0.27; p = W * 0.5 + (i - 1) * W * 0.29; n = i === S.sel; K.ctx.fillStyle = n ? '#ffce1f' : '#f1f0ea'; K.ctx.strokeStyle = INK; K.ctx.lineWidth = n ? 6 : 4; K.ctx.fillRect(p - w / 2, H * 0.72 - (n ? 12 : 0), w, 92); K.ctx.strokeRect(p - w / 2, H * 0.72 - (n ? 12 : 0), w, 92); K.text(S.offer[i], p, H * 0.72 + 46 - (n ? 12 : 0), 27, INK); }
        K.tag('Aponte para um desafio e toque', W / 2, H * 0.9, 26, '#fff', 'center');
      } else if (S.lv === 'repete') {
        K.tag(S.dn, W / 2, H * 0.95, 28, '#ffce1f', 'center'); if (S.st === 'aim') K.tag(S.who === S.lead ? 'Acerte para valer o desafio' : 'Agora repita!', W * 0.73, H * 0.7, 24, '#fff', 'center');
      }
      if (S.gold && (S.lv === 'maquina' || S.lv === 'maluca')) { K.ctx.strokeStyle = Math.sin(K.time * 8) > 0 ? '#ffce1f' : '#ff8a3d'; K.ctx.lineWidth = 14; K.ctx.strokeRect(7, 7, W - 14, H - 14); }
    },
    fx: function (K, f, S) {
      var p, t; 
      if (f.k === 'shot') K.sfx('throw');
      else if (f.k === 'rim') { K.sfx('hit'); K.burst(f.x, f.y, f.z, '#fff', 4, 2, 0.25, 0.07, 2); } else if (f.k === 'board') { K.sfx('bump'); K.burst(f.x, f.y, f.z, '#ffce1f', 5, 2, 0.25, 0.08, 1); }
      else if (f.k === 'bounce') { if (K.time - (game.bt || 0) > 0.12) { game.bt = K.time; K.sfx('bump'); } } else if (f.k === 'boing') { K.sfx('jump'); K.ring(f.x, 0.35, f.z, '#ffce1f', 1.1); } else if (f.k === 'bob') { K.sfx('pop'); K.shake(4); K.burst(f.x, f.y, f.z, '#f0443a', 10, 3, 0.4, 0.12, 3); }
      else if (f.k === 'in') { K.sfx(f.clean ? 'goal' : 'score'); K.burst(f.x, f.y - 0.3, f.z, f.hot ? '#ff8a3d' : K.color(f.slot), f.clean ? 22 : 12, 3.4, 0.6, 0.14, 3.5); K.ring(f.x, f.y, f.z, f.clean ? '#ffce1f' : '#fff', 1.1); K.float(f.x, f.y + (S.lv === 'repete' ? 0.5 : 1.1), f.z, f.clean && f.pts && S.lv === 'maquina' ? 'CHUÁ ' + f.t : f.t, f.clean ? '#ffce1f' : '#fff'); if (f.pts > 4) K.shake(5); }
      else if (f.k === 'miss') { t = f.e > 0 ? 'FORTE' : f.e < 0 ? 'FRACO' : 'QUASE'; p = S.lv === 'maluca' || S.ps.length > 2 ? 2.05 : 2.2; K.float(f.x, p, 0.2, t, '#fff'); }
      else if (f.k === 'fire') { K.sfx('power'); K.burst(f.x, 1.2, 0.1, '#ff8a3d', 26, 4, 0.7, 0.2, 5); } else if (f.k === 'cold') K.sfx('splash'); else if (f.k === 'letter') { K.sfx('out'); K.shake(6); } else if (f.k === 'sel') K.sfx('count'); else if (f.k === 'pick') K.sfx('pick');
    },
    hud: function (slot, S) { var p = S.ps[slot]; return { text: S.txt[slot], out: !!p.out }; },
  };
  function bob(K, b) {   // joão-bobo que passeia na frente
    if (K.three) { bob3(K, b); return; }
    K.put(b.x, 1, 2.9, function () {
      var c = K.ctx, p = K.p(b.x, 0.32, 2.75), s = p.s, sw = Math.sin(K.time * 3) * 0.1 + Math.sin(K.time * 26) * b.h * 0.25;
      c.save(); c.translate(p.x, p.y); c.rotate(sw); c.lineWidth = 4; c.strokeStyle = INK;
      c.fillStyle = '#f0443a'; K.ell(0, -s * 1.7, s * 0.5, s * 1.7); c.fill(); c.stroke(); c.fillStyle = '#ffce1f'; K.ell(0, -s * 0.55, s * 0.42, s * 0.5); c.fill(); c.stroke();
      c.fillStyle = '#fff'; K.ell(-s * 0.17, -s * 2.5, s * 0.14, s * 0.18); c.fill(); c.stroke(); K.ell(s * 0.17, -s * 2.5, s * 0.14, s * 0.18); c.fill(); c.stroke(); c.fillStyle = INK; K.ell(-s * 0.15, -s * 2.46, s * 0.05, s * 0.07); c.fill(); K.ell(s * 0.19, -s * 2.46, s * 0.05, s * 0.07); c.fill();
      c.beginPath(); c.arc(0, -s * 2.2, s * 0.2, 0.2, 2.9); c.stroke(); c.restore();
    });
  }
  function bob3(K, b) {
    var a = Math.sin(K.time * 3) * 0.1 + Math.sin(K.time * 26) * b.h * 0.25, s = Math.sin(a), k = Math.cos(a), y0 = 0.32, z = 2.9, i, P, L = [];
    function at(x, y, d) { return [b.x + x * k + y * s, y0 + y * k - x * s, z + d]; }
    function o(x, y, d, rx, ry, rz, c, e) { P = at(x, y, d); K.solid('ball', P, [rx * k, -rx * s, 0], [ry * s, ry * k, 0], [0, 0, rz], c, e); }
    K.shade(b.x, z, 0.6, 0.3, 0.02); o(0, 1.7, 0, 0.5, 1.7, 0.45, '#f0443a'); o(0, 0.5, 0, 0.6, 0.5, 0.56, '#ffce1f');
    for (i = -1; i < 2; i += 2) { o(i * 0.17, 2.5, -0.36, 0.14, 0.18, 0.1, '#ffffff'); o(i * 0.17 + 0.02, 2.48, -0.45, 0.06, 0.08, 0.05, INK, { ink: false }); o(i * 0.5, 1.7, -0.05, 0.14, 0.34, 0.14, '#f0443a'); }
    o(0, 2.3, -0.43, 0.08, 0.08, 0.08, '#ffce1f'); for (i = 0; i < 7; i++) { P = 0.35 + i * 0.4; L.push(at(Math.cos(P) * 0.2, 2.2 - Math.sin(P) * 0.17, -0.47)); } K.ribbon(L, INK, 0.045);
  }
  if (window.MotionTV) window.MotionTV.register('basquete', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('basquete', game); }); }
})();
