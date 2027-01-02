'use strict';
// Beisebol na TV: câmera atrás do rebatedor; quando a bola sai, a câmera vai junto. Só desenho; as regras ficam em ./sim.js.
(function () {
  var INK = '#0f0f14', D = Math.PI / 180, FENCE = 88, RUN = 14;
  var CROWD = ['#f0443a', '#ffce1f', '#3db4f2', '#fff', '#ff7ac0', '#35d07f', '#ff8a3d'];
  function arc(r, y, a0, a1, n) { var o = [], i, a; for (i = 0; i <= n; i++) { a = (a0 + (a1 - a0) * i / n) * D; o.push([Math.sin(a) * r, y, Math.cos(a) * r]); } return o; }
  function band(K, r0, y0, r1, y1, a0, a1, n, fill, stroke) { K.poly(arc(r0, y0, a0, a1, n).concat(arc(r1, y1, a1, a0, n)), fill, stroke, 3); }
  function live(S) { var o = [], i; for (i = 0; i < S.bl.length; i++) if (S.bl[i].s === 1 || S.bl[i].s === 2) o.push(S.bl[i]); return o; }

  // ---- estádio (home run e duelo) ----
  function stadium(K, S) {
    var i, j, a, p, s, r, y, jump = S.st === 'show' || (S.st === 'fly' && live(S).some(function (b) { return b.hr; })), n = 12;
    K.sky('#3db4f2', '#d8f3ff');
    // cidade atrás
    for (i = 0; i < 15; i++) { a = (i - 7) * 13; K.box(a * 1.25 + (i % 3) * 3, 0, 150, 12, 16 + (i * 7 % 5) * 6, 6, i % 2 ? '#8fb8d8' : '#a9cbe6', { stroke: null }); }
    K.ground('#35a862');
    for (i = 0; i < 6; i++) band(K, 34 + i * 9, 0, 43 + i * 9, 0, -52, 52, n, i % 2 ? '#35a862' : '#46bd74');
    band(K, 80, 0, FENCE, 0, -52, 52, n, '#c98b4b');
    // arquibancada: três degraus de trás para a frente
    for (j = 2; j >= 0; j--) {
      r = FENCE + j * 5; y = 3 + j * 2.8;
      band(K, r, y, r + 5, y + 2.8, -56, 56, n, j % 2 ? '#4a4a68' : '#3a3a55');
      for (i = 0; i < 44; i++) {
        a = (-51 + i * 2.35 + (i * 7 % 5) * 0.3 + j) * D; p = K.p(Math.sin(a) * (r + 2), y + 1 + Math.abs(Math.sin(K.time * (jump ? 9 : 2) + i * 1.7 + j)) * (jump ? 1.1 : 0.15), Math.cos(a) * (r + 2));
        if (p.d < 1 || p.x < -20 || p.x > K.W + 20) continue; s = p.s * 1.15;
        K.ctx.fillStyle = CROWD[(i * 3 + j) % 7]; K.ctx.fillRect(p.x - s / 2, p.y - s, s, s * 1.1); K.ctx.fillStyle = (i + j) % 3 ? '#8a5a35' : '#f2c79b'; K.ctx.fillRect(p.x - s * 0.3, p.y - s * 1.7, s * 0.6, s * 0.7);
      }
    }
    for (i = -4; i < 4; i++) band(K, FENCE, 0, FENCE, 3.2, i * 13, i * 13 + 13, 2, i % 2 ? '#0f6b45' : '#128053', INK);
    K.path(arc(FENCE - 0.1, 3.2, -52, 52, n), '#ffce1f', 0.4);
    // telão e postes
    K.box(0, 11, 104, 26, 10, 1, INK, { stroke: INK }); p = K.p(0, 16, 103); if (p.d > 1) { K.text(S.gold ? 'VALE O DOBRO' : S.lv === 'duelo' ? S.runs[0] + ' × ' + S.runs[1] : 'HOME RUN: +50', p.x, p.y, p.s * 2.9, '#ffce1f'); }
    for (i = -1; i < 2; i += 2) { K.line([i * 66, 0, 76], [i * 66, 26, 76], '#d9d7ce', 0.9); K.box(i * 66, 25, 76, 10, 5, 1, '#fff', {}); }
    // riscos de distância
    for (i = 40; i < 81; i += 20) { K.path(arc(i, 0.02, -45, 45, 16), 'rgba(255,255,255,.55)', 0.16); p = K.p(0, 0.1, i - 1.6); if (p.d > 2 && K.cam.z > 3 && S.st !== 'wind' && S.st !== 'pitch' && S.st !== 'aim') K.text(i + ' m', p.x, p.y, Math.max(22, Math.min(46, p.s * 2.2)), '#fff', 'center', INK); }
    // terra do diamante
    K.poly([[0, 0, -6], [25, 0, 19], [0, 0, 44], [-25, 0, 19]], '#d99a5b'); K.poly([[0, 0, 4], [15.5, 0, 19], [0, 0, 34], [-15.5, 0, 19]], '#46bd74');
    K.disc(0, 0.01, 0, 5.2, '#d99a5b'); K.disc(0, 0.02, 17.5, 2.4, '#e4ab70', INK);
    for (i = -1; i < 2; i += 2) K.poly([[i * 0.1, 0.02, -0.1], [i * 62.1, 0.02, 61.9], [i * 61.9, 0.02, 62.1], [-i * 0.1, 0.02, 0.1]], '#fff');   // chapadas: como traço, viravam um borrão perto da câmera
    base(K, 19, 19); base(K, 0, 38); base(K, -19, 19);
  }
  function base(K, x, z) { K.poly([[x, 0.05, z - 0.8], [x + 0.8, 0.05, z], [x, 0.05, z + 0.8], [x - 0.8, 0.05, z]], '#fff', INK, 2); }
  function plate(K, x) { K.poly([[x - 0.42, 0.02, 0.5], [x + 0.42, 0.02, 0.5], [x + 0.42, 0.02, 0.1], [x, 0.02, -0.25], [x - 0.42, 0.02, 0.1]], '#fff', INK, 3); }

  // ---- vidraça: o terreno baldio e o prédio do vizinho ----
  function tree(K, x, z, h) { K.box(x, 0, z, 0.9, h * 0.5, 0.9, '#7a4a21', {}); K.ball(x, h * 0.75, z, h * 0.38, '#2f9e5b'); K.ball(x + h * 0.2, h * 0.6, z - 0.5, h * 0.26, '#35d07f'); }
  function block(K, S) {
    var i, c, r, x, y, w = 34 / 6, h = 17 / 4, q, broken;
    K.sky(S.gold ? '#ff8a3d' : '#7fd0ff', '#fff3d6');
    for (i = 0; i < 9; i++) K.box((i - 4) * 24, 0, 110, 18, 14 + (i * 5 % 4) * 8, 6, i % 2 ? '#c9b8e6' : '#b8d3e6', { stroke: null });
    K.ground('#6cc46a');
    for (i = 0; i < 4; i++) K.floor(-60, 6 + i * 8, 60, 10 + i * 8, '#7bd078');
    K.floor(-90, 39, 90, 48, '#55555e'); for (i = -8; i < 9; i++) K.floor(i * 8 - 2, 43.3, i * 8 + 2, 43.7, '#ffce1f'); K.floor(-90, 37.6, 90, 39, '#d9d7ce', INK); K.floor(-90, 48, 90, 57, '#d9d7ce');
    // prédio
    K.box(0, 0, 63, 34, 17, 10, '#ff9a7a', { top: '#e4704f', side: '#d9705a' }); K.box(0, 17, 63, 35.4, 1.1, 11, '#f1f0ea', {});
    for (i = 0; i < 24; i++) {
      c = i % 6; r = Math.floor(i / 6); x = (c + 0.5) * w - 17; y = r * h + 1; broken = S.win.charAt(i) === '1'; if (r === 0 && (c === 2 || c === 3) && !broken) { K.poly([[x - 1.7, y - 1, 57.9], [x + 1.7, y - 1, 57.9], [x + 1.7, y + 2.4, 57.9], [x - 1.7, y + 2.4, 57.9]], '#8fe0ff', INK, 3); continue; }
      K.poly([[x - 1.8, y, 57.9], [x + 1.8, y, 57.9], [x + 1.8, y + 2.5, 57.9], [x - 1.8, y + 2.5, 57.9]], broken ? '#26263a' : '#8fe0ff', INK, 3);
      if (broken) { K.poly([[x - 1.8, y, 57.8], [x - 0.7, y, 57.8], [x - 1.8, y + 1.4, 57.8]], '#8fe0ff', INK, 1); K.poly([[x + 1.8, y + 2.5, 57.8], [x + 0.3, y + 2.5, 57.8], [x + 1.8, y + 1.1, 57.8]], '#8fe0ff', INK, 1); }
      else { K.line([x, y, 57.8], [x, y + 2.5, 57.8], INK, 0.12); K.line([x - 1.3, y + 1.9, 57.8], [x - 0.7, y + 2.2, 57.8], '#fff', 0.2); }
    }
    // caixa d'água
    for (i = -1; i < 2; i += 2) K.line([-28 + i * 3, 0, 50], [-28 + i * 2.4, 10, 50], INK, 0.8);
    K.line([-31, 3, 50], [-25, 8, 50], INK, 0.4); K.cyl(-28, 10, 50, 4.2, 7.5, '#3db4f2', '#2b8fd0'); q = K.p(-28, 12.7, 50); K.text('30', q.x, q.y, q.s * 3, '#fff', 'center', INK);
    // placa
    K.line([24, 0, 50], [24, 5, 50], INK, 0.7); K.line([32, 0, 50], [32, 5, 50], INK, 0.7); K.box(28, 4.6, 50, 13, 7.8, 0.6, '#ffce1f', {}); q = K.p(28, 9.4, 49.6); K.text('VENDE-SE', q.x, q.y, q.s * 2.1, INK); q = K.p(28, 6.6, 49.6); K.text('30 pontos', q.x, q.y, q.s * 1.7, '#f0443a');
    tree(K, -44, 46, 13); tree(K, 46, 46, 14);
    kombi(K, S.k.x, S.k.d); ufo(K, S.u.x);
  }
  function kombi(K, x, d) {
    var q; K.shade(x, 43, 4, 0.3); K.box(x, 0.8, 43, 8.4, 1.9, 3, '#35d07f', {}); K.box(x, 2.7, 43, 8, 1.7, 3, '#fff', {});
    K.poly([[x - 3.4, 2.9, 41.4], [x + 3.4, 2.9, 41.4], [x + 3.4, 4, 41.4], [x - 3.4, 4, 41.4]], '#8fe0ff', INK, 2); K.line([x - 1, 2.9, 41.3], [x - 1, 4, 41.3], INK, 0.2); K.line([x + 1.2, 2.9, 41.3], [x + 1.2, 4, 41.3], INK, 0.2);
    K.disc(x - 2.6, 0.8, 41.3, 0.85, INK, '#fff', 'z'); K.disc(x + 2.6, 0.8, 41.3, 0.85, INK, '#fff', 'z'); K.disc(x + d * 4, 1.7, 41.4, 0.35, '#ffce1f', INK, 'z'); q = K.p(x, 1.75, 41.3); K.text('40', q.x, q.y, q.s * 1.5, '#fff', 'center', INK);
  }
  function ufo(K, x) {
    var y = 20 + Math.sin(K.time * 2) * 0.6, q = K.p(x, y, 48), c = K.ctx, s = q.s, i;
    c.save(); c.translate(q.x, q.y); c.rotate(Math.sin(K.time * 1.3) * 0.12);
    c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.arc(0, -s * 0.5, s * 2.1, Math.PI, 0); c.closePath(); c.fillStyle = '#8fe0ff'; c.fill(); c.stroke();
    c.beginPath(); c.arc(0, -s * 1.1, s * 0.75, 0, Math.PI * 2); c.fillStyle = '#35d07f'; c.fill(); c.stroke(); c.fillStyle = INK; c.fillRect(-s * 0.42, -s * 1.3, s * 0.26, s * 0.45); c.fillRect(s * 0.16, -s * 1.3, s * 0.26, s * 0.45);
    K.ell(0, 0, s * 5, s * 1.35); c.fillStyle = '#b9a6ff'; c.fill(); c.stroke(); for (i = -2; i < 3; i++) { c.beginPath(); c.arc(i * s * 1.7, s * (0.35 - Math.abs(i) * 0.12), s * 0.36, 0, Math.PI * 2); c.fillStyle = Math.floor(K.time * 6 + i + 9) % 2 ? '#ffce1f' : '#f0443a'; c.fill(); c.stroke(); }
    c.restore(); K.text('80', q.x, q.y + s * 2.6, Math.max(22, s * 2), '#fff', 'center', INK);
  }

  // ---- rua do taco ----
  var HOMES = ['#ff8a3d', '#3db4f2', '#ffce1f', '#ff7ac0', '#35d07f', '#b9a6ff', '#f0443a'];
  function street(K, S) {
    var i, j, z, x, h, col, s;
    K.sky('#7fd0ff', '#fff3d6'); K.ground('#7bbf6a');
    // morro com casinhas no fim da rua
    for (i = 0; i < 3; i++) for (j = 0; j < 9 - i; j++) K.box((j - (8 - i) / 2) * 7, 2 + i * 6, 104 + i * 5, 6.6, 6.5, 4, HOMES[(i * 3 + j * 2) % 7], {});
    K.floor(-9.6, -14, 9.6, 98, '#d9d7ce'); K.floor(-7.4, -14, 7.4, 98, '#5d5d68');
    for (i = 8; i >= 0; i--) for (j = -1; j < 2; j += 2) {
      z = i * 10 + 3; h = 5 + (i * 3 + (j > 0 ? 2 : 0)) % 4 * 1.3; x = j * 13.6; col = HOMES[(i * 2 + (j > 0 ? 3 : 0)) % 7]; s = j * 9.55;
      K.box(x, 0, z, 8, h, 10, col, { side: col, top: '#d9705a' });
      K.poly([[s, 0, z - 3.6], [s, 0, z - 1.6], [s, 3.1, z - 1.6], [s, 3.1, z - 3.6]], '#7a4a21', INK, 2); K.poly([[s, 1.5, z + 0.4], [s, 1.5, z + 3.4], [s, 3.3, z + 3.4], [s, 3.3, z + 0.4]], '#e9f7ff', INK, 2); K.line([s, 1.5, z + 1.9], [s, 3.3, z + 1.9], INK, 0.09);
    }
    // bandeirinhas
    for (i = 3; i >= 0; i--) { z = 12 + i * 15; K.line([-9.5, 6.2, z], [9.5, 6.2, z], INK, 0.05); for (j = -8; j < 9; j++) K.poly([[j - 0.4, 6.2, z], [j + 0.4, 6.2, z], [j + 0.4, 5.3, z], [j, 5.6, z], [j - 0.4, 5.3, z]], HOMES[(j + 16 + i) % 7]); }
    // giz no asfalto
    K.floor(-1.1, -1.5, 1.1, 0.9, null, '#fff', 0.01); K.floor(-1.1, RUN - 0.9, 1.1, RUN + 1.5, null, '#fff', 0.01);
    for (i = 1; i < 7; i++) K.floor(-0.07, i * 2, 0.07, i * 2 + 1, 'rgba(255,255,255,.6)');
  }
  function can(K, z, up) {
    if (up) { K.shade(0, z, 0.24, 0.35); K.cyl(0, 0, z, 0.17, 0.5, '#f0443a', '#e4e2d9'); K.cyl(0, 0.18, z, 0.175, 0.14, '#fff', '#fff'); } else { K.ball(0.5, 0.16, z - 0.3, 0.17, '#f0443a'); K.box(0.75, 0, z - 0.3, 0.5, 0.33, 0.33, '#f0443a', { side: '#e4e2d9' }); }
  }

  // ---- gente ----
  function batter(K, S, p, o) {
    var t = 1 - p.sw, hx = p.hx, side = hx < 0 ? -1 : 1, x = p.x - hx * 0.98, a = p.sw > 0.02 ? 165 - t * 250 : 158 + Math.sin(K.time * 3 + p.id) * 7, ia = p.sw > 0.02 ? 175 - t * 270 : 196;
    o = o || {}; K.person(p.id, x, 0, -0.1, { back: true, arm: side * a, arm2: side * (a - 26), ia: side * ia, item: 'bat', crouch: 0.35, lean: p.sw > 0.02 ? -side * (12 - t * 18) : side * 4, h: 1.95, reach: 0.95 });
  }
  function machine(K, S) {
    var w = S.st === 'wind', sh = w && S.wt > 0.5 ? Math.sin(K.time * 60) * 0.04 : 0, x = sh, k = S.st === 'pitch' && S.T - S.eta < 0.15 ? 0.3 : 0;
    K.shade(0, 17.6, 1.6, 0.3); K.disc(-0.8, 0.5, 17.1, 0.5, INK, '#fff', 'z'); K.disc(0.8, 0.5, 17.1, 0.5, INK, '#fff', 'z');
    K.box(x, 0.6, 17.9 + k, 2.2, 1.9, 1.4, '#f0443a', { top: '#ff8a7a', side: '#b8322b' }); K.disc(x - 0.6, 2, 17.1 + k, 0.3, '#fff', INK, 'z'); K.disc(x + 0.6, 2, 17.1 + k, 0.3, '#fff', INK, 'z'); K.disc(x - 0.6, 1.95, 17 + k, 0.13, INK, null, 'z'); K.disc(x + 0.6, 1.95, 17 + k, 0.13, INK, null, 'z');
    K.disc(x, 1.3, 17 + k, 0.48, '#55555e', INK, 'z'); K.disc(x, 1.3, 16.9 + k, 0.32, INK, null, 'z'); K.box(x, 2.5, 17.9, 0.4, 0.4, 0.4, w && Math.floor(K.time * 8) % 2 ? '#ffce1f' : '#ff8a3d', {});
  }
  function pitcher(K, S, x, z) {
    var p = S.ps[S.pit], t = 1 - p.sw, a = p.sw > 0.02 ? 210 - t * 190 : S.st === 'aim' ? 150 + Math.sin(K.time * 4) * 12 : 25;
    K.person(p.id, x, 0, z, { arm: a, arm2: -35, item: S.st === 'aim' ? 'ball' : null, step: S.lv === 'taco' && S.run && !S.run.back && S.run.x > 0.4 ? S.f.run : 0, lean: p.sw > 0.02 ? 8 : 0, h: 1.95 });
  }
  // Os dois anéis: o de fora fecha até encostar no de dentro na hora certa.
  function guide(K, S, p, b) {
    var k = Math.max(0, S.eta), q = K.p(p.x, 1, 0.3), c = K.ctx, r = 0.36 * q.s, R = r * (1 + Math.min(2.4, k * 2.1)), hot = k < 0.2, col = K.color(p.id);
    c.lineWidth = 9; c.strokeStyle = INK; c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.stroke(); c.lineWidth = 5; c.strokeStyle = hot ? '#fff' : col; c.stroke();
    if (S.st !== 'pitch' || !b || b.s) return;
    c.globalAlpha = Math.min(1, (S.T - S.eta) * 4); c.lineWidth = hot ? 13 : 9; c.strokeStyle = INK; c.beginPath(); c.arc(q.x, q.y, R, 0, Math.PI * 2); c.stroke(); c.lineWidth = hot ? 8 : 5; c.strokeStyle = hot ? '#35d07f' : '#ffce1f'; c.stroke(); c.globalAlpha = 1;
  }
  function seams(c, x, y, r) { c.strokeStyle = '#f0443a'; c.lineWidth = Math.max(1, r * 0.14); c.beginPath(); c.arc(x - r * 1.1, y, r * 0.8, -1, 1); c.stroke(); c.beginPath(); c.arc(x + r * 1.1, y, r * 0.8, 2.1, 4.2); c.stroke(); }

  // ---------- versão 3D (K.three) ----------
  var NO = { ink: false }, FLAT = { stroke: null };
  function tag3(K, t, x, y, z, h, col, line, flat) { var b = K.label(t, col, line), k = h * 1.33; K.pic(b, [x, y, z], k * b.width / 96, k, { x: [1, 0, 0], y: flat ? [0, 0, 1] : [0, 1, 0] }); }
  function win3(K, x, y, z, w, h, col, sill) {   // janela de moldura saltada, virada para quem olha
    K.box(x, y - 0.14, z - 0.1, w + 0.5, h + 0.28, 0.2, '#f1f0ea'); K.poly([[x - w / 2, y, z - 0.22], [x + w / 2, y, z - 0.22], [x + w / 2, y + h, z - 0.22], [x - w / 2, y + h, z - 0.22]], col, INK, 2); if (sill) K.box(x, y - 0.4, z - 0.4, w + 0.9, 0.28, 0.8, '#f1f0ea');
  }
  function tower3(K, x, z, h) {   // torre de luz
    var i, j, a = Math.atan2(x, z), c = Math.cos(a), s = Math.sin(a); K.cyl(x, 0, z, 1, 2, '#9a98a6'); K.cyl(x, 2, z, 0.5, h - 2, '#d9d7ce'); K.rbox(x, h + 2.6, z, 11, 6, 0.8, a, '#5b5f75');
    for (j = 0; j < 2; j++) for (i = -1.5; i < 2; i++) K.solid('ball', [x + c * i * 2.5 - s * 0.7, h + 1.2 + j * 2.8, z - s * i * 2.5 - c * 0.7], [1.05, 0, 0], [0, 1.05, 0], [0, 0, 1.05], '#fffbe0', { flash: 0.3 });
  }
  function wall3(K, r0, r1, y0, y1, cor) {   // parede curva: um bloco por trecho
    var i, a, r = (r0 + r1) / 2, x, z, p; for (i = 0; i < 14; i++) { a = (-56 + i * 8 + 4) * D; x = Math.sin(a) * r; z = Math.cos(a) * r; p = K.p(x, y0, z); if (p.d < -8 || (p.d > 20 && (p.x < -400 || p.x > K.W + 400))) continue; K.rbox(x, (y0 + y1) / 2, z, r1 * 8 * D + 0.04, y1 - y0, r1 - r0, a, i % 2 ? cor[0] : cor[1]); }
  }
  function crowd3(K, r, y, n, j, jump) {
    var i, a, x, z, p, k, b; for (i = 0; i < n; i++) {
      a = (-54 + (i + (j % 2) * 0.5) * 108 / n) * D; x = Math.sin(a) * r; z = Math.cos(a) * r; p = K.p(x, y + 1, z); if (p.d < 1 || p.x < -40 || p.x > K.W + 40 || p.y < -60) continue;
      k = (i * 7 + j * 11) % 29; b = y + Math.abs(Math.sin(K.time * (jump ? 9 : 2) + k * 1.7)) * (jump ? 1.1 : 0.15);
      K.solid('dot', [x, b + 0.7, z], [0.66, 0, 0], [0, 0.95, 0], [0, 0, 0.5], CROWD[(k * 3 + j) % 7]); K.solid('dot', [x, b + 2, z], [0.5, 0, 0], [0, 0.54, 0], [0, 0, 0.5], k % 3 ? '#8a5a35' : '#f2c79b');
      if (jump && k % 3 === 0) { K.tube([x - 0.6, b + 1, z], [x - 1, b + 2.3, z], 0.17, '#f2c79b'); K.tube([x + 0.6, b + 1, z], [x + 1, b + 2.3, z], 0.17, '#f2c79b'); }
    }
  }
  function base3(K, x, z) { K.rbox(x, 0.07, z, 1.13, 0.14, 1.13, Math.PI / 4, '#fff'); }
  function plate3(K, x) { var p = [[x - 0.42, 0.05, 0.5], [x + 0.42, 0.05, 0.5], [x + 0.42, 0.05, 0.1], [x, 0.05, -0.25], [x - 0.42, 0.05, 0.1]]; K.poly([p[4], p[3], [x, 0, -0.25], [x - 0.42, 0, 0.1]], '#c9c7be', INK, 2); K.poly([p[3], p[2], [x + 0.42, 0, 0.1], [x, 0, -0.25]], '#c9c7be', INK, 2); K.poly(p, '#fff', INK, 3); }
  function stadium3(K, S) {
    var i, j, a, r, y, h, jump = S.st === 'show' || (S.st === 'fly' && live(S).some(function (b) { return b.hr; })), n = 18, c = 104 / 16;
    K.sky('#3db4f2', '#d8f3ff');
    for (i = 0; i < 5; i++) K.cloud(-90 + i * 46 + Math.sin(K.time * 0.03 + i) * 3, 52 + (i * 5 % 3) * 8, 170, 4 + i % 2 * 1.4);
    for (i = 0; i < 15; i++) { a = (i - 7) * 16 + (i % 3) * 3; h = 20 + (i * 7 % 5) * 7; K.box(a, 0, 150, 13, h, 8, i % 2 ? '#8fb8d8' : '#a9cbe6', { top: '#c6deef' }); for (j = 0; j < 3; j++) K.poly([[a - 4.8, h - 4 - j * 4.6, 145.8], [a + 4.8, h - 4 - j * 4.6, 145.8], [a + 4.8, h - 6 - j * 4.6, 145.8], [a - 4.8, h - 6 - j * 4.6, 145.8]], i % 2 ? '#b8d6ea' : '#d6e9f5', '#5f86a6', 1.5); if (i % 4 === 1) K.cyl(a + 3, h, 150, 1.6, 3.5, '#7fa6c4'); }
    K.ground('#35a862');
    for (i = 0; i < 6; i++) band(K, 34 + i * 9, 0, 43 + i * 9, 0, -52, 52, n, i % 2 ? '#35a862' : '#46bd74');
    band(K, 80, 0, FENCE, 0, -52, 52, n, '#c98b4b');
    for (j = 2; j >= 0; j--) {   // degraus com frente e piso
      r = FENCE + 1 + j * 5; y = 3 + j * 2.8; wall3(K, r, r + 2.5, y - 2.8, y, ['#4a4a68', '#53537a']); wall3(K, r + 2.5, r + 5, y - 1.5, y + 1.3, ['#3f3f60', '#484870']);
      crowd3(K, r + 3.6, y + 1.3, 38, j * 2 + 1, jump); crowd3(K, r + 1.2, y, 36, j * 2, jump);
    }
    wall3(K, FENCE + 16, FENCE + 17, 6, 13.2, ['#3db4f2', '#2b8fd0']);
    for (i = -5; i < 6; i++) { a = i * 9.6 * D; r = FENCE + 16; if (Math.abs(i) < 1) continue; K.cyl(Math.sin(a) * r, 12, Math.cos(a) * r, 0.14, 6, '#f1f0ea'); h = Math.sin(K.time * 4 + i) * 0.3; K.poly([[Math.sin(a) * r, 18, Math.cos(a) * r], [Math.sin(a) * r + 3.4, 17.4 + h, Math.cos(a) * r], [Math.sin(a) * r, 15.9, Math.cos(a) * r]], CROWD[(i + 7) % 7], INK, 2); }
    for (i = 0; i < 16; i++) { a = (-52 + (i + 0.5) * c) * D; r = FENCE + 0.35; K.rbox(Math.sin(a) * r, 1.5, Math.cos(a) * r, r * c * D + 0.05, 3, 0.7, a, i % 2 ? '#0f6b45' : '#128053'); K.rbox(Math.sin(a) * r, 3.15, Math.cos(a) * r, r * c * D + 0.1, 0.36, 0.95, a, '#ffce1f'); }
    for (i = -1; i < 2; i += 2) { K.cyl(i * 62.4, 0, 62.4, 0.3, 17, '#ffce1f'); tower3(K, i * 68, 78, 25); tower3(K, i * 34, 108, 24); }
    // telão
    K.box(-9, 6, 107, 1.4, 8, 1.4, '#5b5f75'); K.box(9, 6, 107, 1.4, 8, 1.4, '#5b5f75'); K.box(0, 14, 106, 30, 12.5, 2, '#f0443a'); K.box(0, 15, 104.9, 27.6, 10.5, 0.4, '#15151f'); tag3(K, S.gold ? 'VALE O DOBRO' : S.lv === 'duelo' ? S.runs[0] + ' × ' + S.runs[1] : 'HOME RUN: +50', 0, 20.2, 104.6, S.lv === 'duelo' ? 6 : 3, '#ffce1f');
    for (i = -6; i < 7; i++) K.ball(i * 2.3, 27, 105.6, 0.55, (Math.floor(K.time * 3) + i + 6) % 2 ? '#ffce1f' : '#fff', { flash: 0.15 });
    for (i = 40; i < 81; i += 20) { K.path(arc(i, 0.03, -45, 45, 20), 'rgba(255,255,255,.55)', 0.16); tag3(K, i + ' m', 0, 0.05, i - 2.4, 3, '#fff', INK, true); }
    K.poly([[0, 0, -6], [25, 0, 19], [0, 0, 44], [-25, 0, 19]], '#d99a5b'); K.poly([[0, 0, 4], [15.5, 0, 19], [0, 0, 34], [-15.5, 0, 19]], '#46bd74');
    K.disc(0, 0.01, 0, 5.2, '#d99a5b'); K.cyl(0, 0, 17.5, 2.4, 0.05, '#e4ab70', '#e4ab70');
    for (i = -1; i < 2; i += 2) { K.poly([[i * 0.1, 0.02, -0.1], [i * 62.1, 0.02, 61.9], [i * 61.9, 0.02, 62.1], [-i * 0.1, 0.02, 0.1]], '#fff'); base3(K, i * 19, 19); } base3(K, 0, 38);
  }
  function block3(K, S) {
    var i, c, r, x, y, w = 34 / 6, h = 17 / 4, broken, z, f = 57.95;
    K.sky(S.gold ? '#ff8a3d' : '#7fd0ff', '#fff3d6');
    for (i = 0; i < 4; i++) K.cloud(-60 + i * 42 + Math.sin(K.time * 0.04 + i) * 2, 34 + (i * 2 % 3) * 5, 120, 2.6 + i % 2);
    for (i = 0; i < 9; i++) { x = (i - 4) * 24; y = 16 + (i * 5 % 4) * 8; K.box(x, 0, 110, 18, y, 8, i % 2 ? '#c9b8e6' : '#b8d3e6'); for (c = 0; c < 3; c++) K.poly([[x - 7, y - 3 - c * 5, 105.9], [x + 7, y - 3 - c * 5, 105.9], [x + 7, y - 5.4 - c * 5, 105.9], [x - 7, y - 5.4 - c * 5, 105.9]], i % 2 ? '#ddd0f2' : '#d6e6f1', '#8f86ad', 1.5); }
    K.ground('#6cc46a');
    for (i = 0; i < 4; i++) K.floor(-60, 6 + i * 8, 60, 10 + i * 8, '#7bd078', null, 0.01);
    K.floor(-90, 39, 90, 48, '#55555e', INK, 0.01); for (i = -8; i < 9; i++) K.floor(i * 8 - 2, 43.3, i * 8 + 2, 43.7, '#ffce1f', null, 0.03); K.box(0, 0, 38.3, 180, 0.3, 1.4, '#d9d7ce'); K.box(0, 0, 52.5, 180, 0.3, 9, '#d9d7ce');
    K.box(0, 0, 63, 34, 17, 10, '#ff9a7a', { top: '#e4704f', side: '#d9705a' }); K.box(0, 17, 63, 35.6, 1.1, 11.4, '#f1f0ea'); K.box(0, 0.3, f - 0.2, 34.2, 0.7, 0.5, '#d9705a'); for (i = 1; i < 4; i++) K.box(0, i * h - 0.12, f - 0.05, 34.1, 0.24, 0.3, '#ffb79d', FLAT);
    K.box(-10, 18.1, 63, 4, 3, 4, '#e4704f'); K.rod([9, 18.1, 62], [9, 23, 62], 0.14, '#5b5f75'); for (i = 0; i < 3; i++) K.rod([7.4 + i * 0.4, 20.6 + i * 0.9, 62], [10.6 - i * 0.4, 20.6 + i * 0.9, 62], 0.1, '#5b5f75');
    for (i = 0; i < 24; i++) {
      c = i % 6; r = Math.floor(i / 6); x = (c + 0.5) * w - 17; y = r * h + 1; broken = S.win.charAt(i) === '1';
      if (r === 0 && (c === 2 || c === 3) && !broken) { K.box(x, 0, f - 0.1, 3.9, 3.7, 0.3, '#7a4a21'); K.poly([[x - 1.55, 0.3, f - 0.3], [x + 1.55, 0.3, f - 0.3], [x + 1.55, 3.3, f - 0.3], [x - 1.55, 3.3, f - 0.3]], '#8fe0ff', INK, 2); K.ball(x + (c === 2 ? 1.1 : -1.1), 1.7, f - 0.4, 0.16, '#ffce1f'); continue; }
      win3(K, x, y, f, 3.6, 2.5, broken ? '#26263a' : '#8fe0ff', true); z = f - 0.3;
      if (broken) { K.poly([[x - 1.8, y, z], [x - 0.7, y, z], [x - 1.8, y + 1.4, z]], '#8fe0ff', INK, 1); K.poly([[x + 1.8, y + 2.5, z], [x + 0.3, y + 2.5, z], [x + 1.8, y + 1.1, z]], '#8fe0ff', INK, 1); K.poly([[x + 1.8, y, z], [x + 0.9, y, z], [x + 1.8, y + 0.8, z]], '#8fe0ff', INK, 1); }
      else { K.box(x, y, z + 0.04, 0.14, 2.5, 0.1, '#f1f0ea', FLAT); K.line([x - 1.3, y + 1.7, z], [x - 0.7, y + 2.1, z], '#fff', 0.2); if (i % 5 === 2 && r) { K.box(x, y - 0.12, z - 0.35, 2.6, 0.5, 0.5, '#b3541e'); for (c = -1; c < 2; c++) K.ball(x + c * 0.8, y + 0.6, z - 0.35, 0.4, c ? '#2f9e5b' : '#ff7ac0'); } }
    }
    K.box(0, 4, f - 1.1, 9, 0.35, 2.4, '#f0443a');   // marquise
    // caixa d'água
    for (i = -1; i < 2; i += 2) for (c = -1; c < 2; c += 2) K.rod([-28 + i * 3.3, 0, 50 + c * 2.2], [-28 + i * 2.6, 10, 50 + c * 1.8], 0.32, '#5b5f75');
    K.rod([-31, 2.5, 47.9], [-25.2, 8, 48.1], 0.16, '#5b5f75'); K.rod([-25, 2.5, 47.9], [-30.8, 8, 48.1], 0.16, '#5b5f75'); K.cyl(-28, 9.7, 50, 4.7, 0.5, '#5b5f75'); K.cyl(-28, 10.1, 50, 4.2, 7.1, '#3db4f2', '#2b8fd0'); K.cyl(-28, 11.2, 50, 4.28, 0.35, '#2b8fd0'); K.cyl(-28, 15.8, 50, 4.28, 0.35, '#2b8fd0'); K.cone([-28, 17.2, 50], [-28, 19.6, 50], 4.6, '#f0443a'); tag3(K, '30', -28, 13.6, 45.5, 3, '#fff', INK);
    // placa
    K.cyl(24, 0, 50.4, 0.35, 5, '#7a4a21'); K.cyl(32, 0, 50.4, 0.35, 5, '#7a4a21'); K.box(28, 4.6, 50, 13, 7.8, 0.6, '#ffce1f'); K.box(28, 4.2, 50, 13.6, 0.5, 0.9, '#7a4a21'); K.box(28, 12.2, 50, 13.6, 0.5, 0.9, '#7a4a21'); tag3(K, 'VENDE-SE', 28, 9.5, 49.6, 2.1, INK); tag3(K, '30 pontos', 28, 6.7, 49.6, 1.7, '#f0443a');
    K.tree(-44, 0, 46, 4.6); K.tree(46, 0, 46, 4.9, '#35b565'); K.tree(-21.5, 0, 60, 3, '#35b565'); K.tree(21.5, 0, 60, 2.8);
    for (i = -1; i < 2; i += 2) { K.cyl(i * 19, 0.3, 49.6, 0.22, 9, '#5b5f75'); K.rod([i * 19, 9.2, 49.6], [i * 17, 9.6, 48], 0.16, '#5b5f75'); K.egg(i * 16.8, 9.45, 47.8, 0.7, 0.35, 0.7, '#fff3c0'); for (c = 0; c < 5; c++) { x = i * (14 + c * 5.5); z = 20 + c * 3; K.egg(x, 0.5, z, 1.5, 0.95, 1.1, c % 2 ? '#4db35d' : '#3f9f50'); K.egg(x + 1.2, 0.35, z - 0.4, 0.9, 0.65, 0.8, '#4db35d'); K.ball(x, 1.35, z - 0.7, 0.18, c % 2 ? '#ff7ac0' : '#ffce1f'); } }
    kombi3(K, S.k.x, S.k.d); ufo3(K, S.u.x);
  }
  function kombi3(K, x, d) {
    var i, z = 41.5; K.shade(x, 43, 4, 0.3); K.box(x, 0.8, 43, 8.4, 1.9, 3, '#35d07f'); K.box(x, 2.7, 43, 8, 1.5, 2.9, '#fff'); K.box(x, 4.2, 43, 7.6, 0.25, 2.6, '#f1f0ea'); K.box(x, 2.55, 43, 8.5, 0.22, 3.1, '#fff'); K.box(x, 0.65, 43, 8.8, 0.35, 3.2, '#c9ccd6');
    for (i = -1; i < 2; i++) { K.poly([[x + i * 2.5 - 1.05, 2.95, z], [x + i * 2.5 + 1.05, 2.95, z], [x + i * 2.5 + 1.05, 3.95, z], [x + i * 2.5 - 1.05, 3.95, z]], '#8fe0ff', INK, 2); if (i) { K.rod([x + i * 2.6, 0.85, 41.9], [x + i * 2.6, 0.85, 41.2], 0.85, '#26262f', { top: '#26262f' }); K.rod([x + i * 2.6, 0.85, 41.3], [x + i * 2.6, 0.85, 41.12], 0.45, '#e4e2d9', { top: '#fff' }); K.rod([x + i * 2.6, 0.85, 44.1], [x + i * 2.6, 0.85, 44.8], 0.85, '#26262f'); } }
    K.ball(x + d * 4.15, 1.7, 42, 0.38, '#ffce1f'); K.ball(x + d * 4.15, 1.7, 44, 0.38, '#ffce1f'); tag3(K, '40', x, 1.75, 41.4, 1.5, '#fff', INK);
  }
  function ufo3(K, x) {
    var y = 20 + Math.sin(K.time * 2) * 0.6, i, a, g = Math.sin(K.time * 1.3) * 0.12, X = [Math.cos(g), Math.sin(g), 0], Y = [-Math.sin(g), Math.cos(g), 0], ga = K.ctx.globalAlpha;
    function at(u, v, w) { return [x + X[0] * u + Y[0] * v, y + X[1] * u + Y[1] * v, 48 + w]; }
    K.solid('ball', at(0, 0, 0), [X[0] * 5, X[1] * 5, 0], [Y[0] * 1.25, Y[1] * 1.25, 0], [0, 0, 5], '#b9a6ff'); K.solid('ball', at(0, -0.55, 0), [X[0] * 2.6, X[1] * 2.6, 0], [Y[0] * 1, Y[1] * 1, 0], [0, 0, 2.6], '#8f7ae0');
    K.solid('ball', at(0, 1.5, 0), [0.8, 0, 0], [0, 0.85, 0], [0, 0, 0.8], '#35d07f'); for (i = -1; i < 2; i += 2) K.solid('dot', at(i * 0.32, 1.6, -0.72), [0.2, 0, 0], [0, 0.28, 0], [0, 0, 0.12], INK, NO);
    for (i = 0; i < 10; i++) { a = i * Math.PI / 5 + K.time * 0.6; K.solid('dot', at(Math.cos(a) * 4.35, -0.3, Math.sin(a) * 4.35), [0.42, 0, 0], [0, 0.42, 0], [0, 0, 0.42], (Math.floor(K.time * 6) + i) % 2 ? '#ffce1f' : '#f0443a', { flash: 0.15 }); }
    K.ctx.globalAlpha = ga * 0.45; K.solid('dome', at(0, 0.85, 0), [X[0] * 2.1, X[1] * 2.1, 0], [Y[0] * 2, Y[1] * 2, 0], [0, 0, 2.1], '#8fe0ff'); K.ctx.globalAlpha = ga; tag3(K, '80', x, y - 2.9, 47, 2, '#fff', INK);
  }
  function street3(K, S) {
    var i, j, k, z, x, h, col, s, t, q;
    K.sky('#7fd0ff', '#fff3d6'); for (i = 0; i < 4; i++) K.cloud(-48 + i * 32, 46 + i % 2 * 8, 150, 3 + i % 2); K.ground('#7bbf6a');
    K.dome(0, -2, 128, 62, 30, '#5fae5b'); K.dome(-52, -2, 132, 42, 24, '#6cbb66'); K.dome(56, -2, 134, 44, 22, '#6cbb66');
    for (i = 2; i >= 0; i--) for (j = 0; j < 9 - i; j++) { x = (j - (8 - i) / 2) * 7; col = HOMES[(i * 3 + j * 2) % 7]; K.box(x, i * 6, 104 + i * 5, 6.6, 8.5, 4, col); K.box(x, 8.5 + i * 6, 104 + i * 5, 7, 0.5, 4.5, '#d9705a'); K.poly([[x - 2, 4.5 + i * 6, 101.9 + i * 5], [x - 0.3, 4.5 + i * 6, 101.9 + i * 5], [x - 0.3, 6.5 + i * 6, 101.9 + i * 5], [x - 2, 6.5 + i * 6, 101.9 + i * 5]], '#e9f7ff', INK, 1.5); K.poly([[x + 0.7, 3 + i * 6, 101.9 + i * 5], [x + 2, 3 + i * 6, 101.9 + i * 5], [x + 2, 6 + i * 6, 101.9 + i * 5], [x + 0.7, 6 + i * 6, 101.9 + i * 5]], '#7a4a21', INK, 1.5); }
    K.floor(-7.5, -14, 7.5, 98, '#5d5d68', INK, 0); for (j = -1; j < 2; j += 2) for (i = 0; i < 7; i++) K.box(j * 8.55, 0, -6 + i * 16, 2.1, 0.16, 16, '#d9d7ce', { side: '#b9b7ac' });
    for (i = 8; i >= 0; i--) for (j = -1; j < 2; j += 2) {
      z = i * 10 + 3; k = i * 3 + (j > 0 ? 2 : 0); h = 5 + k % 4 * 1.3; x = j * 13.6; col = HOMES[(i * 2 + (j > 0 ? 3 : 0)) % 7]; s = j * 9.6; t = j * 9.35;
      K.box(x, 0, z, 8, h, 9.94, col, { side: col, top: '#d9705a' }); K.box(x - j * 0.2, h, z, 8.5, 0.35, 10, k % 2 ? '#f1f0ea' : '#d9705a', { top: '#d9705a' }); if (k % 3 === 0) { K.cyl(x, h + 0.35, z, 1.3, 1.7, '#3db4f2', '#2b8fd0'); }
      K.box(s, 0.1, z - 2.6, 0.3, 3.3, 2.4, '#f1f0ea'); K.box(t + j * 0.1, 0.16, z - 2.6, 0.2, 3, 2, '#7a4a21'); K.ball(t - j * 0.08, 1.6, z - 1.9, 0.11, '#ffce1f'); K.box(t - j * 0.2, 0.1, z - 2.6, 0.9, 0.2, 2.6, '#b9b7ac');
      K.box(s, 1.35, z + 1.9, 0.3, 2.1, 3.3, '#f1f0ea'); q = t + j * 0.06; K.poly([[q, 1.5, z + 0.4], [q, 1.5, z + 3.4], [q, 3.3, z + 3.4], [q, 3.3, z + 0.4]], '#9fe3ff', INK, 2); K.box(q - j * 0.02, 1.5, z + 1.9, 0.08, 1.8, 0.12, '#f1f0ea', FLAT); K.box(t - j * 0.1, 1.2, z + 1.9, 0.6, 0.2, 3.6, '#f1f0ea');
      if (k % 2) { K.box(t - j * 0.15, 1.4, z + 1.9, 0.5, 0.42, 2.8, '#b3541e'); for (q = 0; q < 3; q++) K.ball(t - j * 0.15, 1.95, z + 1 + q * 0.9, 0.3, q % 2 ? '#ff7ac0' : '#2f9e5b'); } else if (i) K.rbox(t - j * 0.5, 3.75, z + 1.9, 1.5, 0.12, 3.6, 0, k % 4 ? '#3db4f2' : '#f0443a', { roll: j * 0.4 });
    }
    for (i = 3; i >= 0; i--) for (j = -1; j < 2; j += 2) { z = 12 + i * 15; K.cyl(j * 8.9, 0.1, z, 0.15, 7.4, '#8a5a35'); K.box(j * 8.9, 6.9, z, 1.5, 0.16, 0.16, '#7a4a21'); K.egg(j * 8.1, 6.75, z, 0.3, 0.2, 0.3, '#fff3c0'); if (i) for (k = -1; k < 2; k += 2) K.line([j * 8.9 + k * 0.6, 7.1, z], [j * 8.9 + k * 0.6, 7.1, z - 15], INK, 0.04); }
    for (i = 3; i >= 0; i--) { z = 12 + i * 15; K.line([-9, 6.2, z], [9, 6.2, z], INK, 0.05); for (j = -8; j < 9; j++) { q = Math.sin(K.time * 2.4 + j * 0.8 + i) * 0.16; K.poly([[j - 0.4, 6.2, z], [j + 0.4, 6.2, z], [j + 0.4, 5.3, z + q], [j, 5.6, z + q * 0.7], [j - 0.4, 5.3, z + q]], HOMES[(j + 16 + i) % 7], INK, 2); } }
    for (i = 0; i < 2; i++) { z = i * RUN + (i ? 0.3 : -0.3); K.path([[-1.1, 0.02, z - 1.2], [1.1, 0.02, z - 1.2], [1.1, 0.02, z + 1.2], [-1.1, 0.02, z + 1.2], [-1.1, 0.02, z - 1.2]], '#fff', 0.07); }
    for (i = 1; i < 7; i++) K.floor(-0.07, i * 2, 0.07, i * 2 + 1, 'rgba(255,255,255,.6)', null, 0.015);
  }
  function can3(K, z, up) {
    K.shade(up ? 0 : 0.75, z, 0.28, 0.35); if (up) { K.cyl(0, 0, z, 0.17, 0.5, '#f0443a', '#e4e2d9'); K.cyl(0, 0.18, z, 0.176, 0.14, '#fff', '#fff'); K.cyl(0, 0.48, z, 0.18, 0.04, '#c9ccd6', '#e4e2d9'); }
    else { K.rod([0.5, 0.17, z - 0.45], [0.95, 0.17, z - 0.2], 0.17, '#f0443a', { top: '#e4e2d9' }); K.rod([0.65, 0.17, z - 0.367], [0.79, 0.17, z - 0.289], 0.176, '#fff'); }
  }
  function machine3(K, S) {
    var w = S.st === 'wind', x = w && S.wt > 0.5 ? Math.sin(K.time * 60) * 0.04 : 0, k = S.st === 'pitch' && S.T - S.eta < 0.15 ? 0.3 : 0, z = 17.9 + k, i, f = z - 0.72;
    K.shade(0, 17.6, 1.6, 0.3); for (i = -1; i < 2; i += 2) { K.rod([i * 0.95, 0.5, 17.5], [i * 1.3, 0.5, 17.5], 0.5, '#26262f', { top: '#26262f' }); K.rod([i * 1.25, 0.5, 17.5], [i * 1.36, 0.5, 17.5], 0.22, '#ffce1f'); }
    K.box(x, 0.45, z, 1.7, 0.2, 1.3, '#5b5f75'); K.box(x, 0.6, z, 2.2, 1.9, 1.4, '#f0443a', { top: '#ff8a7a', side: '#b8322b' }); K.box(x, 0.72, f, 2, 0.24, 0.1, '#ffce1f');
    for (i = -1; i < 2; i += 2) { K.ball(x + i * 0.6, 2, f, 0.31, '#fff'); K.solid('dot', [x + i * 0.58, 1.95, f - 0.29], [0.14, 0, 0], [0, 0.15, 0], [0, 0, 0.07], INK, NO); K.rod([x + i * 0.38, 2.5, f + 0.05], [x + i * 0.84, 2.42, f + 0.05], 0.06, INK, NO); K.tube([x + i * 1.1, 1.5, z], [x + i * 1.45, 1.15, z - 0.3], 0.1, '#5b5f75'); K.ball(x + i * 1.47, 1.1, z - 0.34, 0.17, '#fff'); }
    K.rod([x, 1.3, f + 0.1], [x, 1.3, f - 0.42], 0.44, '#7b7f92', { top: '#55555e' }); K.rod([x, 1.3, f - 0.3], [x, 1.3, f - 0.46], 0.5, '#55555e', { top: INK });
    K.cyl(x, 2.5, z, 0.3, 0.16, '#5b5f75'); K.ball(x, 2.8, z, 0.24, w && Math.floor(K.time * 8) % 2 ? '#ffce1f' : '#ff8a3d', { flash: w ? 0.2 : 0 }); K.cone([x + 0.75, 2.5, z + 0.3], [x + 0.75, 3, z + 0.3], 0.1, '#c9ccd6');
  }
  function ball3(K, b, r, col) {   // costura: dois anéis vermelhos que rodam com a bola
    var t = K.time * (b.s ? 9 : 14) + (b.id || 0), n = [Math.cos(t) * 0.8, 0.6, Math.sin(t) * 0.8], i; K.ball(b.x, b.y, b.z, r, col); for (i = -1; i < 2; i += 2) K.torus([b.x + n[0] * i * r * 0.62, b.y + n[1] * i * r * 0.62, b.z + n[2] * i * r * 0.62], r * 0.78, '#f0443a', n, r * 0.09);
  }
  function guides3(K, S) {
    var many = S.lv === 'derby' || S.lv === 'alvos'; if (many) S.ps.forEach(function (p, j) { if (K.p(p.x, 1, 0.3).d > 1) guide(K, S, p, S.bl[j]); }); else if (S.lv === 'taco' ? !S.run : S.st !== 'fly') guide(K, S, { x: 0, id: S.bat }, S.bl[0]);
  }

  var game = {
    title: 'Beisebol', color: '#f0443a', bg: '#35a862', lerp: ['x', 'y', 'z', 'sw', 'eta', 'hx', 'run', 'mv', 'back', 'wt'], snap: 9,
    camera: function (K, S) {
      var n = S.ps.length, L = live(S), i, x = 0, y = 0, z = 0, far, p, many = S.lv === 'derby' || S.lv === 'alvos';
      if (S.lv === 'taco') {
        if (S.st === 'fly' || (S.st === 'show' && S.run)) return { id: 'c', x: 0, y: 7.2, z: -10.5, tx: 0, ty: 0.6, tz: 11, fov: 48, ease: 3.5 };
        return { id: 'c', x: 1.15, y: 2.7, z: -5.8, tx: 0.35, ty: 1.15, tz: 8, fov: 46, ease: 6 };
      }
      if (L.length && (S.st === 'fly' || S.st === 'show' || !many)) {
        for (i = 0; i < L.length; i++) { x += L[i].x / L.length; y += L[i].y / L.length; z = Math.max(z, L[i].z); }
        if (S.lv === 'alvos') return { id: 'b', x: x * 0.4, y: 6 + y * 0.2, z: Math.min(12, Math.max(-6, z - 34)), tx: x * 0.6, ty: 5 + y * 0.35, tz: 58, fov: 46, ease: 3 };
        far = L.length > 1 ? 27 : 19; return { id: 'b', x: x * 0.62, y: 5 + y * 0.6 + (L.length > 1 ? 3 : 0), z: Math.max(-9, z - far), tx: x, ty: y * 0.75 + 1, tz: Math.max(12, z + 4), fov: 50, ease: S.st === 'show' ? 3 : 5 };
      }
      if (S.lv === 'duelo') { p = S.ps[S.bat]; return { id: 'a', x: 1.1, y: 2.7, z: -5.6, tx: 0.3, ty: 1.3, tz: 8, fov: 46, ease: 6 }; }
      if (n === 1) return { id: 'a', x: 1.1, y: 2.6, z: -5.6, tx: 0.3, ty: S.lv === 'alvos' ? 2.1 : 1.5, tz: 8, fov: 46, ease: 6 };
      return { id: 'a', x: 0, y: 3 + n * 0.32, z: -5 - n * 1.45, tx: 0, ty: S.lv === 'alvos' ? 2.2 : 1.5, tz: 8, fov: 46, ease: 6 };
    },
    draw: function (K, S) {
      var i, many = S.lv === 'derby' || S.lv === 'alvos', taco = S.lv === 'taco', far;
      if (K.three) (taco ? street3 : S.lv === 'alvos' ? block3 : stadium3)(K, S); else if (taco) street(K, S); else if (S.lv === 'alvos') block(K, S); else stadium(K, S);
      if (many) {
        for (i = 0; i < S.ps.length; i++) (K.three ? plate3 : plate)(K, S.ps[i].x);
        if (K.cam.z < 6) K.put(0, 0, 17.5, function () { (K.three ? machine3 : machine)(K, S); });
        S.ps.forEach(function (p, j) { K.put(p.x, 0, -0.1, function () { batter(K, S, p); }); if (!K.three) K.put(p.x, 0, -0.4, function () { guide(K, S, p, S.bl[j]); }); });
      } else if (!taco) {
        (K.three ? plate3 : plate)(K, 0);
        S.f.forEach(function (f) { if (K.p(f.x, 1, f.z).d < 8) return; K.put(f.x, 0, f.z, function () { K.disc(f.x, 0.02, f.z, 1.6, null, '#fff', 'y', 2); K.person(S.pit, f.x, 0, f.z, { arm: f.mv ? 150 : 40, arm2: f.mv ? -150 : -40, item: 'glove', step: f.mv, h: 3 }); }); });
        S.on.forEach(function (r) { if (K.p(r.x, 1, r.z).d < 8) return; K.put(r.x, 0, r.z, function () { K.person(r.slot, r.x, 0, r.z, { arm: r.mv ? 70 : 20, arm2: r.mv ? -70 : -20, step: r.mv, back: r.z < 19, h: 2.4 }); }); });
        K.put(0, 0, 17.4, function () { pitcher(K, S, 0.3, 17.4); });
        if (S.st !== 'fly') { K.put(0, 0, -0.1, function () { batter(K, S, S.ps[S.bat]); }); if (!K.three) K.put(0, 0, -0.4, function () { guide(K, S, { x: 0, id: S.bat }, S.bl[0]); }); }
      } else {
        var R = S.run, u = R ? R.x % 2 : 0, w = u > 1 ? 2 - u : u, mv = R && !R.safe && S.st === 'fly' ? R.x * 22 : 0, side = R ? 1.25 : 0;
        K.put(0, 0, -0.8, function () { (K.three ? can3 : can)(K, -0.8, S.can); }); K.put(0, 0, RUN + 0.8, function () { (K.three ? can3 : can)(K, RUN + 0.8, 1); });
        K.put(S.f.x, 0, S.f.z, function () { pitcher(K, S, S.f.x, S.f.z); if (R && !R.back && S.st === 'fly') { K.disc(S.f.x, 0.02, S.f.z, 1, null, K.color(S.pit), 'y', 4); } });
        if (!R) { K.put(0, 0, -0.1, function () { batter(K, S, S.ps[S.bat]); }); if (!K.three) K.put(0, 0, -0.4, function () { guide(K, S, { x: 0, id: S.bat }, S.bl[0]); }); }
        else K.put(-side, 0, w * RUN, function () { K.person(S.bat, -side, 0, w * RUN, { back: u < 1, arm: 120, ia: 170, arm2: -60, item: 'bat', step: mv, h: 1.95 }); });
        K.put(1.25, 0, (1 - w) * RUN, function () { K.person(S.bat, 1.25, 0, (1 - w) * RUN, { back: u >= 1, arm: 120, ia: 170, arm2: -60, item: 'bat', step: mv, h: 1.95, alpha: R ? 1 : 0.95 }); });
      }
      S.bl.forEach(function (b) {
        if (b.s === 3 && b.z < -1.2) return; if (b.s === 4 && !(S.run && S.run.back)) return; if (b.s === 2 && S.lv === 'alvos' && S.st === 'show') return;
        K.shade(b.x, b.z, b.s === 1 ? 0.7 : 0.26, 0.35);
        K.put(b.x, b.y, b.z - 0.2, function () { var far = K.p(b.x, b.y, b.z).d, r = Math.max(b.s === 0 ? 0.2 : 0.24, far * 0.0125); K.trail('b' + b.id, b.x, b.y, b.z, b.s === 1 || b.s === 4 ? K.color(b.id) : S.gold ? '#ffce1f' : '#fff', b.s === 1 ? r * 1.6 : 0.24); if (K.three) ball3(K, b, r, S.gold ? '#ffce1f' : '#fff'); else K.ball(b.x, b.y, b.z, r, S.gold ? '#ffce1f' : '#fff', { mark: seams }); });
      });
      if (S.st === 'wind' || S.st === 'aim') for (i = 0; i < 4; i++) K.noTrail('b' + i);
    },
    over: function (K, S) {
      var W = K.W, H = K.H, i, j, q, c = K.ctx, L = live(S), T = [], many = S.lv === 'derby' || S.lv === 'alvos';
      if (K.three && S.st !== 'end') guides3(K, S);
      if (many && (S.st === 'wind' || S.st === 'pitch') && S.kn) { q = K.p(0, 3.6, 17.5); K.tag(S.kn, q.x, Math.max(H * 0.15, q.y), H * 0.036, S.kn.indexOf('MALUCA') === 0 ? '#ff7ac0' : '#ffce1f'); }
      if (many) K.tag('Bola ' + S.no + ' de ' + S.tot + (S.gold ? ' · vale o dobro' : ''), W / 2, H * 0.955, H * 0.033, S.gold ? '#ffce1f' : '#fff');
      if (many && S.no === 1 && S.st !== 'fly' && S.st !== 'show') K.tag('Balance quando os anéis se juntarem!', W / 2, H * 0.875, H * 0.04, '#35d07f');
      // metros de cada bola, sem uma etiqueta em cima da outra
      if (S.lv === 'derby' || (S.lv === 'duelo' && S.st === 'fly')) for (i = 0; i < L.length; i++) { q = K.p(L[i].x, L[i].y, L[i].z); if (q.d > 0.5) T.push({ x: Math.max(W * 0.1, Math.min(W * 0.9, q.x)), y: Math.max(H * 0.2, Math.min(H * 0.86, q.y - H * 0.06)), t: S.st === 'show' ? '+' + L[i].pt + ' m' : L[i].m + ' m', b: L[i] }); }
      T.sort(function (a, b) { return a.y - b.y; });
      for (i = 0; i < T.length; i++) { for (j = 0; j < i; j++) if (Math.abs(T[j].x - T[i].x) < W * 0.13 && T[i].y - T[j].y < H * 0.075) T[i].y = T[j].y + H * 0.075; K.tag((T[i].b.hr ? 'HR ' : '') + T[i].t, T[i].x, T[i].y, H * 0.036, K.color(T[i].b.id)); }
      if (S.st === 'aim' && S.wt > 0.9) K.tag(K.seat(S.pit).name + (S.pb ? ' vai arremessar' : ' arremessa: segure e jogue!'), W / 2, H * 0.875, H * 0.036, K.color(S.pit));
      if (S.lv === 'duelo') {
        var bx = W * 0.915, by = H * 0.83, r = H * 0.05; c.fillStyle = INK; c.fillRect(bx - r * 1.75 + 5, by - r * 1.75 + 5, r * 3.5, r * 4.6); c.fillStyle = '#fff'; c.fillRect(bx - r * 1.75, by - r * 1.75, r * 3.5, r * 4.6); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(bx - r * 1.75, by - r * 1.75, r * 3.5, r * 4.6);
        [[1, 0, 19, 19], [0, -1, 0, 38], [-1, 0, -19, 19]].forEach(function (d) { var on = S.on.some(function (o) { return Math.abs(o.x - d[2]) + Math.abs(o.z - d[3]) < 1; }); c.save(); c.translate(bx + d[0] * r, by + d[1] * r); c.rotate(Math.PI / 4); c.fillStyle = on ? K.color(S.bat) : '#e4e2d9'; c.fillRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84); c.strokeRect(-r * 0.42, -r * 0.42, r * 0.84, r * 0.84); c.restore(); });
        for (i = 0; i < 3; i++) { c.beginPath(); c.arc(bx + (i - 1) * r * 0.85, by + r * 1.35, r * 0.28, 0, Math.PI * 2); c.fillStyle = i < S.outs ? '#f0443a' : '#fff'; c.fill(); c.stroke(); } K.text('FORAS', bx, by + r * 2.25, H * 0.031, INK);
        K.tag('Rodada ' + S.inn + ' de ' + S.inns + ' · ' + (S.left > 1 ? 'faltam ' + S.left + ' bolas' : 'última bola'), W / 2, H * 0.955, H * 0.033, '#fff');
      }
      if (S.lv === 'taco') {
        var R = S.run;
        if (R && S.st === 'fly') {
          K.tag(R.n * 2 + (R.stop ? ' pontos · parando…' : ' pontos na mão'), W / 2, H * 0.2, H * 0.05, K.color(S.bat));
          if (R.back) { K.meter(W * 0.3, H * 0.86, W * 0.4, H * 0.045, R.back, '#f0443a'); K.text('A BOLA ESTÁ VOLTANDO!', W / 2, H * 0.825, H * 0.045, Math.floor(K.time * 8) % 2 ? '#fff' : '#ffce1f', 'center', INK); }
          else K.tag(K.seat(S.bat).name + ': toque para PARAR  ·  ' + K.seat(S.pit).name + ': balance e CORRA!', W / 2, H * 0.865, H * 0.034, '#fff');
        }
        K.tag('Bola ' + S.no + ' de ' + S.tot, W / 2, H * 0.955, H * 0.033, '#fff');
      }
    },
    fx: function (K, f, S) {
      var t = f.good > 0.85 ? 'NA MOSCA!' : f.e > 0.35 ? 'CEDO' : f.e < -0.35 ? 'TARDE' : 'BOA!';
      if (f.k === 'hit') { K.sfx('hit'); if (f.p > 0.6) K.sfx('boom'); K.burst(f.x, f.y, f.z, '#ffce1f', 14, 5, 0.4, 0.16, 3); K.ring(f.x, f.y, f.z, '#fff', 1); K.float(f.x, f.y + 0.9, f.z, t, f.good > 0.85 ? '#ffce1f' : '#fff'); K.shake(4 + f.p * 12); }
      else if (f.k === 'miss') { K.sfx('throw'); K.float(f.x, 1.7, 0.2, f.e > 0 ? 'CEDO DEMAIS' : f.e < 0 ? 'TARDE DEMAIS' : 'PASSOU!', '#ff8a7a'); }
      else if (f.k === 'pitch') K.sfx('throw'); else if (f.k === 'wind') K.sfx('jump');
      else if (f.k === 'land') { K.sfx('bump'); K.burst(f.x, 0.1, f.z, '#e4ab70', 8, 3, 0.4, 0.3, 3); K.ring(f.x, 0.05, f.z, '#fff', 2.4); }
      else if (f.k === 'wall') { K.sfx('bump'); K.burst(f.x, f.y, f.z, '#fff', 6, 3, 0.4, 0.3, 3); }
      else if (f.k === 'hr') { K.sfx('power'); K.shake(8); }
      else if (f.k === 'boom') { K.sfx('goal'); K.confetti(50); K.burst(f.x, f.y + 2, f.z, '#ffce1f', 24, 10, 0.9, 0.8, 12); K.burst(f.x, f.y + 4, f.z, '#ff7ac0', 18, 9, 1, 0.8, 14); }
      else if (f.k === 'pts') { K.sfx('score'); if (S.lv === 'alvos') K.float(f.x, f.y + 1, f.z, f.t, '#fff'); }
      else if (f.k === 'alvo') { K.sfx(f.what === 'janela' ? 'zap' : f.what === 'caixa' ? 'splash' : 'boom'); K.sfx('score'); K.burst(f.x, f.y, f.z - 1, f.what === 'janela' ? '#cdf3ff' : f.what === 'caixa' ? '#3db4f2' : f.what === 'ovni' ? '#b9a6ff' : '#ffce1f', f.pts > 25 ? 34 : 16, 8, 0.8, 0.7, 7); K.float(f.x, f.y + 2, f.z, '+' + f.pts, K.color(f.slot)); K.shake(f.pts > 25 ? 12 : 5); if (f.what === 'ovni') K.confetti(50); }
      else if (f.k === 'catch') { K.sfx('pick'); K.ring(f.x, f.y, f.z, '#fff', 3); } else if (f.k === 'run') { K.sfx('score'); K.confetti(30); }
      else if (f.k === 'cross') { K.sfx('hit'); K.burst(f.x, f.y, f.z, '#ffce1f', 12, 4, 0.4, 0.2, 3); K.float(f.x, f.y + 1.6, f.z, '+2', K.color(f.slot)); }
      else if (f.k === 'stop') K.sfx('pick'); else if (f.k === 'grab') { K.sfx('pick'); K.ring(f.x, 0.05, f.z, '#fff', 2); }
      else if (f.k === 'can') { K.sfx('boom'); K.sfx('out'); K.shake(12); K.burst(f.x, 0.4, f.z, '#f0443a', 18, 4, 0.6, 0.18, 5); }
    },
    hud: function (slot, S) { return { text: S.txt[slot] }; },
  };
  if (window.MotionTV) window.MotionTV.register('beisebol', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('beisebol', game); }); }
})();
