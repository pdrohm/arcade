'use strict';
// Boliche na TV: câmera atrás de quem joga, depois segue a bola até os pinos. Só desenho; as regras ficam em ./sim.js.
(function () {
  var INK = '#0f0f14', HW = 0.525, KICK = 0.78, L = 10.5, POS = 0.42, ANG = 0.082, BR = 0.115, PH = 0.4, PR = 0.058;
  var SPOT = [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]];
  var LOOK = {
    classico: { wall: '#2f9c95', low: '#23766f', lane: ['#eebb72', '#e2a859'], mark: '#a86a2a', gut: '#5a4636', side: ['#d99a4e', '#cc8b3f'], floor: '#c98b4b', deck: '#f3cd8f', cap: '#f0443a', art: ['#ffce1f', '#ff8a3d', '#f1f0ea'], name: 'BOLICHE' },
    neon: { wall: '#1c1440', low: '#120c2c', lane: ['#33246e', '#2a1d5e'], mark: '#ff7ac0', gut: '#0b0820', side: ['#221852', '#1d1446'], floor: '#241a55', deck: '#3d2c82', cap: '#ff3ea5', art: ['#ff3ea5', '#3df0ff', '#1c1440'], name: 'NEON' },
    obst: { wall: '#8fd3ff', low: '#6db7ea', lane: ['#58c46f', '#4db863'], mark: '#f1f0ea', gut: '#a5672f', side: ['#ff9d57', '#ff8a3d'], floor: '#e07a33', deck: '#7ad98d', cap: '#ffce1f', art: ['#0f0f14', '#ffce1f', '#ff8a3d'], name: 'CUIDADO!' },
    maluco: { wall: '#ff9ccb', low: '#f277b2', lane: ['#fff3d6', '#ffd3e6'], mark: '#f0443a', gut: '#7b3fa0', side: ['#b06be0', '#a35bd6'], floor: '#8e4fc4', deck: '#fff3d6', cap: '#3db4f2', art: ['#f0443a', '#fff', '#ffce1f'], name: 'MALUCO' },
  };
  var art = {}, pinImg = null;
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // painel pintado em cima dos pinos
  function panel(lv) {
    if (art[lv]) return art[lv];
    var c = canvas(768, 256), g = c.getContext('2d'), k = LOOK[lv], i, a; art[lv] = c;
    g.fillStyle = k.art[2]; g.fillRect(0, 0, 768, 256);
    if (lv === 'obst') { for (i = -3; i < 12; i++) { g.fillStyle = i % 2 ? '#0f0f14' : '#ffce1f'; g.beginPath(); g.moveTo(i * 80, 256); g.lineTo(i * 80 + 80, 256); g.lineTo(i * 80 + 240, 0); g.lineTo(i * 80 + 160, 0); g.fill(); } }
    else if (lv === 'neon') { g.lineWidth = 5; for (i = 0; i < 9; i++) { g.strokeStyle = i % 2 ? '#ff3ea5' : '#3df0ff'; g.beginPath(); g.moveTo(384 + (i - 4) * 40, 90); g.lineTo(384 + (i - 4) * 190, 256); g.stroke(); } for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 100 + i * i * 14 + i * 10); g.lineTo(768, 100 + i * i * 14 + i * 10); g.stroke(); } g.fillStyle = '#fff'; for (i = 0; i < 40; i++) g.fillRect(i * 197 % 768, i * 53 % 88, 4, 4); }
    else { for (i = 0; i < 18; i++) { a = i / 18 * Math.PI * 2; g.fillStyle = i % 2 ? k.art[0] : k.art[1]; g.beginPath(); g.moveTo(384, 150); g.arc(384, 150, 460, a, a + Math.PI / 9); g.fill(); } }
    g.font = '900 118px Archivo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = INK; g.strokeText(k.name, 384, 134); g.fillStyle = lv === 'neon' ? '#3df0ff' : '#fff'; g.fillText(k.name, 384, 134);
    g.lineWidth = 12; g.strokeStyle = INK; g.strokeRect(6, 6, 756, 244);
    return c;
  }
  function pinPic() {
    if (pinImg) return pinImg;
    var c = pinImg = canvas(80, 200), g = c.getContext('2d');
    function shape() {
      g.beginPath(); g.moveTo(26, 194); g.lineTo(54, 194); g.bezierCurveTo(66, 160, 78, 128, 66, 96); g.bezierCurveTo(58, 74, 52, 66, 56, 44); g.bezierCurveTo(62, 22, 54, 6, 40, 6); g.bezierCurveTo(26, 6, 18, 22, 24, 44); g.bezierCurveTo(28, 66, 22, 74, 14, 96); g.bezierCurveTo(2, 128, 14, 160, 26, 194); g.closePath();
    }
    shape(); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(15,15,20,.14)'; g.fillRect(50, 0, 40, 200); g.fillStyle = '#f0443a'; g.fillRect(0, 52, 80, 9); g.fillRect(0, 68, 80, 9); g.restore();
    shape(); g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke();
    return c;
  }
  function drawPin(K, p) {
    var h = PH / 2 * Math.sin(p.a), ux = Math.sin(p.d), uz = Math.cos(p.d), up = PR * Math.sin(p.a), c = K.ctx;
    var a = K.p(p.x - ux * h, p.y + up, p.z - uz * h), b = K.p(p.x + ux * h, p.y + up + PH * Math.cos(p.a), p.z + uz * h); if (a.d < 0.3 || b.d < 0.3) return;
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy), w = PR * 2.5 * (a.s + b.s) / 2, m = Math.max(len, w * 0.95);
    c.save(); c.translate((a.x + b.x) / 2, (a.y + b.y) / 2); c.rotate(Math.atan2(dx, -dy)); c.drawImage(pinPic(), -w / 2, -m / 2 * 1.04, w, m * 1.04); c.restore();
  }
  function ballLook(K, slot) { var c = K.color(slot); return c; }
  function ball(K, S, x, y, z, r) {
    K.ball(x, y, z, BR, ballLook(K, S.cur), { mark: function (c, bx, by, R) {   // furos dos dedos rodando com a bola
      var i, a, s; c.fillStyle = INK;
      for (i = 0; i < 3; i++) { a = r + (i === 2 ? 0.5 : 0); s = Math.cos(a); if (s < 0.05) continue; c.beginPath(); c.arc(bx + (i === 2 ? 0 : i ? 0.22 : -0.22) * R, by - Math.sin(a) * R * 0.85, R * 0.13 * (0.4 + s * 0.6), 0, 7); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(bx - R * 0.42, by - R * 0.45, R * 0.16, 0, 7); c.fill();
    } });
  }
  // onde a bola em repouso ou no balanço está
  function handBall(S) { var a = (S.held ? Math.min(115, S.pull) : 0) * Math.PI / 180; return { x: S.pos * POS, y: 0.76 - 0.48 * Math.cos(a), z: -0.05 - 0.55 * Math.sin(a) }; }
  function pathX(S, z) { return S.pos * POS + Math.tan(S.ang * ANG) * z; }

  function hall(K, S) {
    var k = LOOK[S.lv] || LOOK.classico, i, x, n, t = K.time;
    K.sky(k.low, k.wall); K.ground(k.floor);
    // parede do fundo, com máquinas das pistas vizinhas
    K.poly([[-9, 0, 12.4], [9, 0, 12.4], [9, 5, 12.4], [-9, 5, 12.4]], k.wall, null);
    K.poly([[-9, 1.95, 12.4], [9, 1.95, 12.4], [9, 2.1, 12.4], [-9, 2.1, 12.4]], k.cap, INK);
    if (S.lv === 'neon') for (i = 0; i < 26; i++) { x = -6 + i * 0.48; K.disc(x, 2.35 + (i * 37 % 10) * 0.12, 12.35, 0.03 + (i % 3) * 0.012, Math.sin(t * 3 + i * 2) > 0 ? '#fff' : '#3df0ff', null, 'z'); }
    else if (S.lv === 'maluco') for (i = -6; i < 6; i++) K.poly([[i * 0.8, 2.1, 12.38], [i * 0.8 + 0.8, 2.1, 12.38], [i * 0.8 + 0.4, 2.55, 12.38]], ['#f0443a', '#ffce1f', '#3db4f2'][(i + 6) % 3], INK);
    else if (S.lv === 'obst') for (i = -3; i < 4; i++) K.disc(i * 1.7 + 0.5, 2.75 + (i % 2) * 0.15, 12.38, 0.3, '#fff', null, 'z');
    else for (i = -5; i < 6; i++) K.disc(i * 0.9, 2.55, 12.38, 0.16, i % 2 ? '#ffce1f' : '#f1f0ea', INK, 'z');
    for (n = -3; n <= 3; n++) {
      if (!n) continue; x = n * 1.72;
      K.floor(x - 0.78, -0.4, x + 0.78, 12.1, k.gut); K.floor(x - HW, -0.4, x + HW, 11.6, k.side[(n + 4) % 2]);
      if (Math.abs(n) < 3) { K.poly([[x - 0.8, 0, 12], [x + 0.8, 0, 12], [x + 0.8, 0.75, 12], [x - 0.8, 0.75, 12]], INK); }
      if (Math.abs(n) < 3) for (i = 9; i >= 3; i--) K.sprite(pinPic(), x + SPOT[i][0] * 0.1525, 0, L + SPOT[i][1] * 0.264 + 0.3, 0.15, 0.4);
      K.box(x, 0.75, 11.7, 1.66, 0.62, 0.3, n % 2 ? k.cap : k.art[0]);
    }
    // nossa pista
    K.floor(-KICK, -0.4, KICK, 12.1, k.gut); K.floor(-KICK, -0.4, -HW - 0.19, 12.1, 'rgba(255,255,255,.12)'); K.floor(HW + 0.19, -0.4, KICK, 12.1, 'rgba(15,15,20,.25)');
    for (i = 0; i < 7; i++) { x = -HW + i * HW * 2 / 7; K.floor(x, -0.1, x + HW * 2 / 7 + 0.004, 11.7, k.lane[i % 2]); }
    if (S.lv === 'maluco') for (i = 0; i < 10; i++) K.floor(-HW, i * 1.05, HW, i * 1.05 + 0.5, 'rgba(255,122,192,.28)');
    K.floor(-HW, L - 0.35, HW, 11.7, k.deck);
    K.floor(-HW - 0.012, -0.1, -HW + 0.006, 11.7, INK); K.floor(HW - 0.006, -0.1, HW + 0.012, 11.7, INK);
    if (S.lv === 'neon') { x = 0.5 + 0.5 * Math.sin(t * 4); K.floor(-HW - 0.05, 0, -HW - 0.012, 11.7, x > 0.4 ? '#3df0ff' : '#a5f8ff'); K.floor(HW + 0.012, 0, HW + 0.05, 11.7, x > 0.4 ? '#ff3ea5' : '#ff9ccf'); }
    K.floor(-6, -0.14, 6, -0.06, INK);
    for (i = -3; i <= 3; i++) { x = i * 0.13; n = 4.6 - Math.abs(i) * 0.35; K.poly([[x - 0.03, 0.003, n], [x + 0.03, 0.003, n], [x, 0.003, n + 0.42]], k.mark); }
    for (i = -2; i <= 2; i++) if (i) K.disc(i * 0.18, 0.003, 2, 0.022, k.mark);
    // pista torta: setas andando para o lado que ela puxa
    if (S.lean) for (i = 0; i < 7; i++) for (n = 0; n < Math.abs(S.lean); n++) {
      var d = S.lean > 0 ? 1 : -1, zz = 1.6 + i * 1.25, xx = ((t * 0.25 + n * 0.2 + i * 0.07) % 0.8 - 0.4) * d; K.poly([[xx - d * 0.05, 0.004, zz], [xx + d * 0.05, 0.004, zz + 0.16], [xx - d * 0.05, 0.004, zz + 0.32], [xx - d * 0.01, 0.004, zz + 0.16]], '#3df0ff');
    }
    // cova escura e painel
    K.poly([[-KICK, -0.02, 12.1], [KICK, -0.02, 12.1], [KICK, 0.8, 12.1], [-KICK, 0.8, 12.1]], '#17171f', INK);
    K.poly([[-KICK, 0, 10], [-KICK, 0, 12.1], [-KICK, 0.75, 12.1], [-KICK, 0.45, 10]], k.cap, INK); K.poly([[KICK, 0, 10], [KICK, 0, 12.1], [KICK, 0.75, 12.1], [KICK, 0.45, 10]], k.cap, INK);
    var a = K.p(-0.84, 1.42, 11.55), b = K.p(0.84, 0.72, 11.55); if (a.d > 0.3) K.ctx.drawImage(panel(S.lv), a.x, a.y, b.x - a.x, b.y - a.y);
    if (S.lv === 'obst') { K.box(-HW - 0.06, 0, 5.2, 0.09, 0.14, 10.6, '#ffce1f'); K.box(HW + 0.06, 0, 5.2, 0.09, 0.14, 10.6, '#ffce1f'); }
  }
  function hurdle(K, o) {
    var i, n, x;
    if (o.k === 'r') { K.poly([[o.x - o.w / 2, 0, o.z - o.d / 2], [o.x + o.w / 2, 0, o.z - o.d / 2], [o.x + o.w / 2, o.h, o.z + o.d / 2], [o.x - o.w / 2, o.h, o.z + o.d / 2]], '#3db4f2', INK); for (i = 0; i < 2; i++) { x = o.z - o.d * 0.32 + i * o.d * 0.34; n = o.h * (x - o.z + o.d / 2) / o.d; K.poly([[o.x - 0.13, n + 0.005, x], [o.x, n + 0.075, x + 0.2], [o.x + 0.13, n + 0.005, x], [o.x, n + 0.045, x + 0.1]], '#fff'); } return; }
    if (o.k === 's') {
      var ux = Math.cos(o.a), uz = Math.sin(o.a), A = [o.x - ux * o.w, 0.13, o.z - uz * o.w], B = [o.x + ux * o.w, 0.13, o.z + uz * o.w]; K.shade(o.x, o.z, o.w, 0.18);
      K.line(A, B, INK, 0.17); K.line(A, B, '#f0443a', 0.13); K.line([o.x - ux * o.w * 0.5, 0.13, o.z - uz * o.w * 0.5], [o.x + ux * o.w * 0.5, 0.13, o.z + uz * o.w * 0.5], '#fff', 0.13); K.cyl(o.x, 0, o.z, 0.07, 0.3, '#ffce1f'); return;
    }
    if (o.w < 0.02) return; K.shade(o.x, o.z, o.w * 0.55, 0.2);
    if (o.k === 'w') { K.box(o.x, 0, o.z, o.w, o.h, o.d, '#d9703a', { top: '#ff9d57' }); for (i = 0; i < 6; i++) K.line([o.x - o.w / 2 + i * o.w / 6 + 0.09, 0.02, o.z - o.d / 2 - 0.004], [o.x - o.w / 2 + i * o.w / 6 + 0.09, o.h - 0.02, o.z - o.d / 2 - 0.004], 'rgba(15,15,20,.4)', 0.012); return; }
    K.box(o.x, 0, o.z, o.w, o.h, o.d, '#ffce1f', { top: '#fff0a8', side: '#d9a800' });
    n = Math.max(1, Math.round(o.w / 0.16)); for (i = 0; i < n; i++) { x = o.x - o.w / 2 + (i + 0.15) * o.w / n; var g = o.w / n * 0.4; K.poly([[x, 0.02, o.z - o.d / 2 - 0.004], [x + g, 0.02, o.z - o.d / 2 - 0.004], [x + g * 1.6, o.h - 0.02, o.z - o.d / 2 - 0.004], [x + g * 0.6, o.h - 0.02, o.z - o.d / 2 - 0.004]], INK); }
  }
  function guide(K, S) {   // linha da mira: pontinhos até perto dos pinos
    var i, z, on = S.sg !== 'pos', far = S.lv === 'classico' || S.lv === 'maluco' ? 9.6 : 7, off = (K.time * 1.2) % 0.6, col = K.color(S.cur);
    for (i = 0; i < 16; i++) { z = 0.5 + i * 0.6 + off; if (z > far) break; var x = pathX(S, z); if (Math.abs(x) > HW) break; K.disc(x, 0.006, z, on ? 0.036 : 0.028, on ? '#fff' : '#ffe9a8', i < 6 ? INK : null, 'y', 2); }
    z = 1.7; x = pathX(S, z); var d = 0.13; K.poly([[x - d, 0.008, z], [x + Math.tan(S.ang * ANG) * 0.5, 0.008, z + 0.75], [x + d, 0.008, z], [x, 0.008, z + 0.16]], on ? '#ffce1f' : col, INK);
    if (!on) { z = -0.02; x = S.pos * POS; K.poly([[x - 0.17, 0.008, z + 0.12], [x - 0.27, 0.008, z + 0.22], [x - 0.17, 0.008, z + 0.32]], '#ffce1f', INK); K.poly([[x + 0.17, 0.008, z + 0.12], [x + 0.27, 0.008, z + 0.22], [x + 0.17, 0.008, z + 0.32]], '#ffce1f', INK); }
  }
  function party(K, S, G) {   // comemoração: câmera de frente para quem jogou
    var k = LOOK[S.lv] || LOOK.classico, i, n = G.seats.length, t = K.time, j = 0; K.sky(k.low, k.wall); K.ground(k.floor);
    K.poly([[-9, 0, -4], [9, 0, -4], [9, 0.9, -4], [-9, 0.9, -4]], k.cap, INK);
    for (i = 0; i < 12; i++) K.disc(-5.5 + i, 2.3 + Math.sin(t * 5 + i) * 0.08, -4, 0.22, ['#ffce1f', '#f0443a', '#3db4f2', '#35d07f'][i % 4], INK, 'z');
    for (i = 0; i < n; i++) if (i !== S.cur) { var x = [-1.25, 1.25, 2.3][j++]; K.person(i, x, 0, -2.4, { h: 1.35, arm: 120 + Math.sin(t * 9 + i) * 40, arm2: -120 + Math.sin(t * 9 + i) * 40, jump: Math.abs(Math.sin(t * 6 + i)) * 0.12 }); }
    K.person(S.cur, 0, 0, -0.6, { h: 1.3, arm: 160 + Math.sin(t * 14) * 18, arm2: -160 + Math.sin(t * 14) * 18, jump: Math.abs(Math.sin(t * 7)) * 0.22 });
  }
  // ---------- painéis ----------
  function box(K, x, y, w, h, fill, lw) { var c = K.ctx; c.fillStyle = INK; c.fillRect(x + 5, y + 5, w, h); c.fillStyle = fill; c.fillRect(x, y, w, h); c.lineWidth = lw || 3; c.strokeStyle = INK; c.strokeRect(x, y, w, h); }
  function sheet(K, S, slot, x, y, w, h, full) {   // linha do placar de uma pessoa
    var c = K.ctx, r = S.sh[slot], m = r.m.split('|'), n = S.n, i, nameW = full ? h * 3.1 : 0, totW = h * 1.35, fw = (w - nameW - totW) / n, x0 = x + nameW, crazy = S.lv === 'maluco', hot = slot === S.cur && S.st !== 'end';
    box(K, x, y, w, h, '#fff');
    if (full) { c.fillStyle = K.color(slot); c.fillRect(x + 1, y + 1, nameW, h - 2); c.drawImage(K.faceCanvas(slot), x + h * 0.05, y + h * 0.05, h * 0.9, h * 0.9); var nm = K.seat(slot).name || ''; K.text(nm.length > 8 ? nm.slice(0, 7) + '…' : nm, x + h * 0.98, y + h * 0.54, h * 0.34, INK, 'left'); }
    for (i = 0; i < n; i++) {
      var fx = x0 + i * fw, cur = hot && i === S.f, s = (m[i] || '').split('').join(' ');
      if (cur) { c.fillStyle = '#ffce1f'; c.fillRect(fx, y, fw, h); }
      c.lineWidth = 2; c.strokeStyle = INK; c.strokeRect(fx, y, fw, h);
      if (crazy) { K.text(m[i] || (cur ? '' : '·'), fx + fw / 2, y + h * 0.54, h * 0.5, m[i] === '★' ? '#e0552b' : INK); continue; }
      K.text(s, fx + fw / 2, y + h * 0.31, h * 0.44, s.indexOf('X') >= 0 ? '#e0281e' : s.indexOf('/') >= 0 ? '#1d6fd1' : INK);
      if (r.t[i] !== undefined) K.text(String(r.t[i]), fx + fw / 2, y + h * 0.74, h * 0.36, INK);
    }
    c.fillStyle = INK; c.fillRect(x + w - totW, y, totW, h); K.text(String(r.s), x + w - totW / 2, y + h * 0.54, h * 0.5, '#ffce1f');
  }
  function pinMap(K, S, x, y, w) {   // desenho dos pinos em pé, visto de cima
    var c = K.ctx, i, up = {}, u = w / 4.6; box(K, x, y, w, w * 1.02, '#f1f0ea');
    for (i = 0; i < S.pins.length; i++) if (S.pins[i].a < 0.6) up[S.pins[i].id] = 1;
    for (i = 0; i < 10; i++) { c.beginPath(); c.arc(x + w / 2 + SPOT[i][0] * u * 0.58, y + w * 0.86 - SPOT[i][1] * u * 1.02, up[i + 1] ? u * 0.4 : u * 0.17, 0, 7); c.fillStyle = up[i + 1] ? '#fff' : '#b9b7ac'; c.fill(); if (up[i + 1]) { c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(x + w / 2 + SPOT[i][0] * u * 0.58, y + w * 0.86 - SPOT[i][1] * u * 1.02, u * 0.19, 0, 7); c.fillStyle = '#f0443a'; c.fill(); } }
  }
  function steps(K, S) {
    var W = K.W, H = K.H, x = W * 0.02, y = H * 0.2, w = W * 0.235, h = H * 0.066, i, s = S.held ? 2 : S.sg === 'pos' ? 0 : S.sg === 'ang' ? 1 : 2;
    var T = ['1  LUGAR', '2  MIRA', '3  JOGUE'], D = S.touch ? ['Arraste e toque: mirar', 'Arraste e toque: jogar', 'Puxe e jogue para cima'] : ['Aponte o celular', 'Aponte o celular', S.held ? 'Balance e solte!' : ''];
    for (i = 0; i < 3; i++) {
      var on = i === s; box(K, x, y, on ? w : w * 0.62, h, on ? '#ffce1f' : 'rgba(255,255,255,.85)', on ? 4 : 2); K.text(T[i], x + h * 0.3, y + h * 0.54, h * 0.5, INK, 'left'); y += h * 1.16;
      if (on && D[i]) { K.text(D[i], x + 4, y + h * 0.26, H * 0.034, '#fff', 'left', INK); y += h * 0.7; }
    }
    y += h * 0.2;
    if (S.hint) K.text(S.hint, x + 4, y + h * 0.2, H * 0.036, '#ffce1f', 'left', INK);
    else if (!S.touch && s < 2) { K.text(s ? 'Toque rápido: lugar' : 'Toque rápido: mirar', x + 4, y + h * 0.2, H * 0.034, '#fff', 'left', INK); K.text('Segure e balance: joga', x + 4, y + h * 0.9, H * 0.034, '#ffce1f', 'left', INK); }
  }
  var game = {
    title: 'Boliche', color: '#ff8a3d', bg: '#1b2a3a', lerp: ['x', 'y', 'z', 'r', 'a', 'd', 'w', 'pos', 'ang', 'pull'], snap: 3,
    camera: function (K, S) {
      if (S.st === 'end' || (S.cheer === 2 && S.t2 < 1.2)) return { id: 'party', x: 0, y: 1.35, z: 4.2, tx: 0, ty: 1.2, tz: -0.6, fov: 36 };
      if (S.st === 'aim') return { id: 'l' + S.th, x: S.pos * POS * 0.9 + 0.36, y: 2.1, z: -6, tx: S.pos * 0.1 + 0.08, ty: 0.16, tz: 4, fov: 26, ease: 5 };
      var b = S.ball, k = Math.max(0, Math.min(1, b.z / 8.6)); if (!b.on || b.z > 8.6) k = 1; if (S.st === 'roll' && b.z < 0 && b.on) k = 0;
      return { id: 'l' + S.th, x: (b.x * 0.5 + 0.3) * (1 - k), y: 2.1 - k * 0.72, z: -5 + k * 12.3, tx: b.x * 0.3 * (1 - k), ty: 0.1 + k * 0.22, tz: 4 + k * 6.9, fov: 26 + k * 12, ease: 5 };
    },
    draw: function (K, S, G) {
      var i, b = S.ball;
      if (K.camId === 'party') { party(K, S, G); return; }
      hall(K, S); if (S.st === 'aim') guide(K, S);
      for (i = 0; i < S.o.length; i++) (function (o) { K.put(o.x * 0.1, 0, o.z, function () { hurdle(K, o); }); })(S.o[i]);
      for (i = 0; i < S.pins.length; i++) (function (p) { K.shade(p.x, p.z, 0.075, 0.28); K.put(p.x, 0.2, p.z, function () { drawPin(K, p); }); })(S.pins[i]);
      if (S.st === 'aim') {
        var q = handBall(S), a = S.held ? Math.min(115, S.pull) : 0; K.shade(q.x, q.z, 0.12, 0.3);
        K.put(q.x, 0, -0.25, function () { K.person(S.cur, q.x - 0.25, 0, -0.25, { h: 1.2, back: true, arm: 12, arm2: -28 - a * 0.5, reach: 1 - Math.min(0.55, a / 200), lean: a * 0.12, crouch: 0.35 + a / 250 }); });
        K.put(q.x, q.y, q.z - 0.5, function () { ball(K, S, q.x, q.y, q.z, 0.6 - a * 0.02); });
      } else {
        if (S.st === 'roll' && b.z < 5) K.put(S.pos * POS, 0, -0.25, function () { K.person(S.cur, S.pos * POS - 0.25, 0, -0.25, { h: 1.2, back: true, arm: 168, arm2: -50, lean: 8, crouch: 0.7, reach: 0.9 }); });
        if (b.on) { if (!b.gut) K.shade(b.x, b.z, 0.12, 0.35); K.put(b.x, b.y, b.z, function () { if (b.z > 0.6 && b.z < L) K.trail('b' + S.th, b.x, 0.03, b.z - 0.1, S.lv === 'neon' ? '#3df0ff' : '#fff', 0.13); ball(K, S, b.x, b.y, b.z, b.r); }); }
      }
    },
    over: function (K, S, G) {
      var W = K.W, H = K.H, n = G.seats.length, i, h, w;
      if (S.st === 'end') { h = Math.min(H * 0.1, H * 0.46 / n); w = W * 0.8; for (i = 0; i < n; i++) sheet(K, S, i, W * 0.1, H * 0.94 - (n - i) * h * 1.12, w, h, true); return; }
      w = Math.min(W * 0.62, S.n * W * 0.075 + H * 0.13); sheet(K, S, S.cur, (W - w) / 2, H * 0.895, w, H * 0.09);
      K.tag((S.lv === 'maluco' ? 'RODADA ' : 'QUADRO ') + (S.f + 1), (W - w) / 2 - 16, H * 0.94, H * 0.034, K.color(S.cur), 'right');
      if (S.st === 'aim') {
        pinMap(K, S, W * 0.865, H * 0.17, W * 0.115); steps(K, S);
        if (S.set) K.tag(S.set, W * 0.98, H * 0.44, H * 0.034, '#ffce1f', 'right');
        if (S.lean) K.tag(S.lean > 0 ? 'PUXA ' + ['', '›', '››', '›››'][S.lean] : ['', '‹', '‹‹', '‹‹‹'][-S.lean] + ' PUXA', W * 0.98, H * 0.44, H * 0.038, '#3df0ff', 'right');
        if (S.held) { K.meter(W * 0.91, H * 0.5, W * 0.03, H * 0.3, S.pull / 110, S.pull > 45 ? '#35d07f' : '#ffce1f'); K.text('BRAÇO', W * 0.925, H * 0.835, H * 0.034, '#fff', 'center', INK); }
      } else if (S.st === 'roll' && S.kmh) K.tag(S.kmh + ' km/h', W * 0.98, H * 0.94, H * 0.036, '#fff', 'right');
    },
    fx: function (K, f, S) {
      if (f.k === 'throw') { K.sfx('throw'); K.sfx('bump'); K.burst(f.x, 0.05, 0.2, '#fff', 6, 1, 0.3, 0.05, 1); }
      else if (f.k === 'crash') { K.sfx(f.p > 0.35 ? 'boom' : 'hit'); K.shake(4 + f.p * 12); if (f.p > 0.4) K.burst(S.ball.x, 0.25, L + 0.1, '#ffce1f', 10, 1.6, 0.4, 0.05, 2); }
      else if (f.k === 'strike') { K.sfx('power'); K.sfx('goal'); K.confetti(70); K.shake(14); }
      else if (f.k === 'spare') { K.sfx('goal'); K.confetti(25); }
      else if (f.k === 'count') K.sfx('score'); else if (f.k === 'zero') K.sfx('out');
      else if (f.k === 'gut') { K.sfx('out'); K.burst(f.x, 0.05, f.z, '#b9b7ac', 8, 1, 0.4, 0.05, 1.5); K.float(f.x, 0.4, f.z + 0.6, 'OPS!', '#fff'); }
      else if (f.k === 'block') { K.sfx('bump'); K.burst(f.x, 0.15, f.z, '#ffce1f', 8, 1.4, 0.35, 0.05, 2); K.shake(5); }
      else if (f.k === 'jump') { K.sfx('jump'); } else if (f.k === 'land') { K.sfx('bump'); K.ring(f.x, 0.02, f.z, '#fff', 0.4); }
      else if (f.k === 'tap') K.sfx('pick');
    },
    hud: function (slot, S) { return { text: S.sh[slot] ? S.sh[slot].s + ' pts' : '' }; },
  };
  if (window.MotionTV) window.MotionTV.register('boliche', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('boliche', game); }); }
})();
