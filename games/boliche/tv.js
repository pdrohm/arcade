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
  // ---------- versão 3D (K.three) ----------
  var COR = ['#f0443a', '#3db4f2', '#35d07f', '#ffce1f', '#b06be0', '#ff8a3d'];
  function pin3(K, x, y, z, a, d, s, far) {   // pino de sólidos ao longo do eixo; (x,y,z) é o pé
    var sa = Math.sin(a), U = [Math.sin(d) * sa, Math.cos(a), Math.cos(d) * sa], X = [Math.cos(d), 0, -Math.sin(d)], Z = [X[1] * U[2] - X[2] * U[1], X[2] * U[0] - X[0] * U[2], X[0] * U[1] - X[1] * U[0]], m = far ? 'dot' : 'ball';
    function at(h) { return [x + U[0] * h * s, y + U[1] * h * s, z + U[2] * h * s]; }
    function v(A, k) { return [A[0] * k * s, A[1] * k * s, A[2] * k * s]; }
    K.rod(at(0), at(0.08), 0.036 * s, '#fff'); K.solid(m, at(0.14), v(X, 0.06), v(U, 0.115), v(Z, 0.06), '#fff'); K.rod(at(0.2), at(0.32), 0.031 * s, '#fff'); K.solid(m, at(0.345), v(X, 0.037), v(U, 0.055), v(Z, 0.037), '#fff');
    K.rod(at(0.248), at(0.264), 0.036 * s, '#f0443a', { ink: false }); K.rod(at(0.28), at(0.296), 0.035 * s, '#f0443a', { ink: false });
  }
  function drawPin3(K, p) { var h = PH / 2 * Math.sin(p.a), up = PR * Math.sin(p.a); pin3(K, p.x - Math.sin(p.d) * h, p.y + up, p.z - Math.cos(p.d) * h, p.a, p.d, 1); }
  function ball3(K, S, x, y, z, r) {
    var i, a, k = BR * 0.94, u; K.ball(x, y, z, BR, K.color(S.cur));
    for (i = 0; i < 3; i++) { a = r + (i === 2 ? 0.5 : 0); u = i === 2 ? 0 : i ? 0.24 : -0.24; K.solid('dot', [x + u * BR, y + Math.sin(a) * k, z - Math.cos(a) * k], [0.017, 0, 0], [0, 0.017, 0], [0, 0, 0.017], INK, { ink: false }); }
  }
  function lane3(K, x, k, cols, near) {   // pista com canaletas fundas
    var i, j, s, w = HW * 2 / cols.length, g = near ? 0 : -0.01;
    for (i = -1; i < 2; i += 2) { j = x + i * (HW + 0.13); K.poly([[j - 0.13, -0.1, -0.12], [j + 0.13, -0.1, -0.12], [j + 0.13, -0.1, 12], [j - 0.13, -0.1, 12]], k.gut); K.poly([[j - 0.05, -0.098, -0.12], [j + 0.05, -0.098, -0.12], [j + 0.05, -0.098, 12], [j - 0.05, -0.098, 12]], 'rgba(255,255,255,.13)'); s = x + i * HW; K.poly([[s, -0.1, -0.12], [s, -0.1, 11.7], [s, g, 11.7], [s, g, -0.12]], k.mark, INK, 2); }
    for (i = 0; i < cols.length; i++) K.floor(x - HW + i * w, -0.12, x - HW + (i + 1) * w + 0.003, 11.7, cols[i], null, 0);
    K.path([[x - HW, 0.002, -0.12], [x - HW, 0.002, 11.7]], INK, near ? 0.014 : 0.01); K.path([[x + HW, 0.002, -0.12], [x + HW, 0.002, 11.7]], INK, near ? 0.014 : 0.01);
  }
  function lamp3(K, x, y, z, col, on) { K.line([x, y + 0.16, z], [x, 4.6, z], INK, 0.015); K.cone([x, y, z], [x, y + 0.24, z], 0.24, col); K.ball(x, y, z, 0.09, on, { flash: 0.3 }); }
  function hall3(K, S) {
    var k = LOOK[S.lv] || LOOK.classico, i, n, x, t = K.time, lv = S.lv, neon = lv === 'neon', P = ['#3df0ff', '#ff3ea5'], planks = [], on;
    for (i = 0; i < 7; i++) planks.push(k.lane[i % 2]);
    K.sky(k.low, k.wall); K.ground(k.floor);
    // salão: fundo com lambri, rodapé e laterais
    K.box(0, -0.1, 12.5, 13, 5, 0.3, k.wall, { flat: true }); K.box(0, 1.5, 12.3, 13, 0.5, 0.12, k.low); K.box(0, 2, 12.28, 13, 0.07, 0.2, k.cap);
    for (i = -1; i < 2; i += 2) { K.box(i * 6.25, 0, 5.8, 0.3, 5, 13.6, k.low, { side: k.low }); K.box(i * 6.05, 1.5, 5.8, 0.12, 0.08, 13.6, k.cap); for (n = 0; n < 4; n++) { K.box(i * 6.07, 0.55, 2.4 + n * 2.6, 0.06, 0.8, 1.4, neon ? P[n % 2] : COR[(n + i + 1) % 6], { side: neon ? P[n % 2] : COR[(n + i + 1) % 6] }); } }
    if (neon) {
      for (i = 0; i < 26; i++) { x = -6 + i * 0.48; K.ball(x, 2.2 + (i * 37 % 10) * 0.09, 12.25, 0.03 + (i % 3) * 0.012, Math.sin(t * 3 + i * 2) > 0 ? '#fff' : '#3df0ff', { flash: 0.3, ink: false }); }
      for (n = -2; n < 3; n++) if (n) { x = n * 2.1; for (i = 0; i < 5; i++) { var a0 = i * 4 * Math.PI / 5 + Math.PI / 2, a1 = a0 + 4 * Math.PI / 5; K.tube([x + Math.cos(a0) * 0.3, 2.36 + Math.sin(a0) * 0.3, 12.2], [x + Math.cos(a1) * 0.3, 2.36 + Math.sin(a1) * 0.3, 12.2], 0.025, n % 2 ? '#ffce1f' : '#ff3ea5', { flash: 0.2, ink: false }); } }
    } else if (lv === 'obst') { for (i = -3; i < 4; i++) K.cloud(i * 1.9 + 0.4 + Math.sin(t * 0.2 + i) * 0.15, 2.38 + (i & 1) * 0.1, 12.1, 0.2, '#fff'); }
    else if (lv === 'maluco') for (i = -7; i < 8; i++) { K.cone([i * 0.8, 2.07, 12.2], [i * 0.8, 2.6, 12.2], 0.26, ['#f0443a', '#ffce1f', '#3db4f2'][(i + 9) % 3]); K.ball(i * 0.8, 2.64 + Math.abs(Math.sin(t * 3 + i)) * 0.05, 12.2, 0.07, '#fff'); }
    else for (i = -7; i < 8; i++) { K.rod([i * 0.85, 2.42, 12.3], [i * 0.85, 2.42, 12.18], 0.2, i % 2 ? '#ffce1f' : '#f1f0ea'); K.rod([i * 0.85, 2.42, 12.2], [i * 0.85, 2.42, 12.14], 0.1, i % 2 ? '#f0443a' : '#ffce1f'); }
    // pistas vizinhas, com máquina e pinos
    for (n = -3; n <= 3; n++) {
      x = n * 1.72; if (n) lane3(K, x, k, [k.side[(n + 4) % 2], k.side[(n + 5) % 2], k.side[(n + 4) % 2]]); else lane3(K, 0, k, planks, true);
      K.box(x, -0.1, 12.05, 1.72, 0.9, 0.2, '#17171f', { flat: true });
      if (n && Math.abs(n) < 3) for (i = 9; i >= 0; i--) pin3(K, x + SPOT[i][0] * 0.1525, 0, L + SPOT[i][1] * 0.264, 0, 0, 1, true);
      if (n) { K.box(x, 0.74, 11.7, 1.66, 0.66, 0.3, n % 2 ? k.cap : k.art[0]); if (Math.abs(n) < 3) { K.rod([x, 1.07, 11.56], [x, 1.07, 11.5], 0.24, '#fff'); K.rod([x, 1.07, 11.51], [x, 1.07, 11.47], 0.16, n % 2 ? (k.art[0] === INK ? k.art[2] : k.art[0]) : k.cap); tag3(K, String(n < 0 ? n + 4 : n + 4), x, 1.07, 11.46, 0.22); } }
    }
    for (n = -4; n < 4; n++) { x = (n + 0.5) * 1.72; K.box(x, -0.1, 5.2, 0.14, 0.17, 10.6, k.floor, { side: k.mark }); K.box(x, -0.1, 11.1, 0.15, 0.84, 1.9, k.cap, { side: k.cap }); }
    // painel da nossa pista
    K.box(0, 0.7, 11.72, 1.76, 0.76, 0.3, k.cap); K.pic(panel(lv), [0, 1.07, 11.54], 1.68, 0.7, { x: [1, 0, 0], y: [0, 1, 0] });
    for (i = 0; i < 11; i++) { on = (Math.floor(t * 4) + i) % 2; K.ball(-0.8 + i * 0.16, 1.5, 11.64, 0.045, neon ? P[on] : on ? '#fff' : '#ffce1f', { flash: on ? 0.3 : 0 }); }
    for (i = -1; i < 2; i += 2) { pin3(K, i * 1.72, 1.4, 11.72, 0.12 * Math.sin(t * 2 + i), Math.PI / 2, 1.7); K.ball(i * 1.72 + 0.34, 1.55, 11.7, 0.15, neon ? P[(i + 1) / 2] : COR[i + 1]); K.ball(i * 3.44, 1.55, 11.7, 0.15, COR[i + 3]); }
    // enfeites da nossa pista
    if (lv === 'maluco') for (i = 0; i < 10; i++) K.floor(-HW, i * 1.05, HW, i * 1.05 + 0.5, 'rgba(255,122,192,.28)', null, 0.001);
    K.floor(-HW, L - 0.35, HW, 11.7, k.deck, null, 0.002);
    if (neon) for (i = -1; i < 2; i += 2) K.tube([i * (HW + 0.03), 0.01, 0], [i * (HW + 0.03), 0.01, 11.6], 0.024, P[(i + 1) / 2], { flash: 0.12 + 0.12 * Math.sin(t * 4), ink: false });
    for (i = -3; i <= 3; i++) { x = i * 0.13; n = 4.6 - Math.abs(i) * 0.35; K.poly([[x - 0.03, 0.004, n], [x + 0.03, 0.004, n], [x, 0.004, n + 0.42]], k.mark); }
    for (i = -2; i <= 2; i++) if (i) K.disc(i * 0.18, 0.004, 2, 0.022, k.mark);
    if (S.lean) for (i = 0; i < 7; i++) for (n = 0; n < Math.abs(S.lean); n++) {
      var d = S.lean > 0 ? 1 : -1, zz = 1.6 + i * 1.25, xx = ((t * 0.25 + n * 0.2 + i * 0.07) % 0.8 - 0.4) * d; K.poly([[xx - d * 0.05, 0.005, zz], [xx + d * 0.05, 0.005, zz + 0.16], [xx - d * 0.05, 0.005, zz + 0.32], [xx - d * 0.01, 0.005, zz + 0.16]], '#3df0ff');
    }
    if (lv === 'obst') for (i = -1; i < 2; i += 2) { K.box(i * (HW + 0.06), 0, 5.2, 0.09, 0.14, 10.6, '#ffce1f', { side: '#ffce1f' }); for (n = 0; n < 9; n++) K.box(i * (HW + 0.06), 0.001, 0.6 + n * 1.15, 0.094, 0.142, 0.4, INK, { ink: false }); }
    // área de arremesso: tábuas, retorno de bolas, bancos
    K.box(0, -0.2, -1.62, 12.4, 0.2, 3, k.floor, { top: k.floor }); K.floor(-6.2, -0.2, 6.2, -0.12, INK, null, 0.003); for (i = -7; i < 8; i++) K.line([i * 0.43, 0.002, -3], [i * 0.43, 0.002, -0.2], 'rgba(15,15,20,.25)', 0.01); for (i = -3; i < 4; i++) K.disc(i * 0.18, 0.003, -0.62, 0.02, k.mark);
    K.box(1.12, 0, -0.42, 0.34, 0.3, 0.95, k.cap, { side: k.cap }); K.box(1.12, 0.3, -0.42, 0.4, 0.05, 1.02, '#f1f0ea'); for (i = 0; i < 4; i++) K.ball(1.12 + (i % 2 ? 0.02 : -0.02), 0.46, -0.78 + i * 0.235, 0.112, COR[(i * 2 + 1) % 6]); K.dome(1.12, 0.34, 0.13, 0.19, 0.24, k.cap);
    for (i = -1; i < 2; i += 2) { K.box(i * 2.3, 0.14, -0.35, 1, 0.05, 0.32, '#5b5f75'); K.box(i * 2.3, 0, -0.35, 0.1, 0.14, 0.24, '#5b5f75'); for (n = -1; n < 2; n++) { K.egg(i * 2.3 + n * 0.32, 0.22, -0.37, 0.155, 0.055, 0.17, COR[n + 2]); K.egg(i * 2.3 + n * 0.32, 0.38, -0.17, 0.15, 0.16, 0.05, COR[n + 2]); } }
    if (K.camId !== 'party' && S.st === 'aim') for (i = -2; i < 3; i++) lamp3(K, i * 1.72 + 0.86, 2.22, 8.6, neon ? P[(i + 2) % 2] : k.cap, '#fff6c9');
  }
  function tag3(K, s, x, y, z, h, col) { var b = K.label(s, col || INK), q = h * 1.3; K.pic(b, [x, y, z], q * b.width / 96, q, { x: [1, 0, 0], y: [0, 1, 0] }); }
  function hurdle3(K, o) {
    var i, j, n, x, w = o.w / 2, d = o.d / 2, g, rows, cols, A, B, ux, uz, f = o.z - d;
    if (o.k === 'r') {
      K.poly([[o.x - w, 0, f], [o.x - w, 0, o.z + d], [o.x - w, o.h, o.z + d]], '#2b8fd0', INK, 3); K.poly([[o.x + w, 0, f], [o.x + w, 0, o.z + d], [o.x + w, o.h, o.z + d]], '#2b8fd0', INK, 3); K.poly([[o.x - w, 0, o.z + d], [o.x + w, 0, o.z + d], [o.x + w, o.h, o.z + d], [o.x - w, o.h, o.z + d]], '#2377b0', INK, 3); K.poly([[o.x - w, 0, f], [o.x + w, 0, f], [o.x + w, o.h, o.z + d], [o.x - w, o.h, o.z + d]], '#3db4f2', INK, 3);
      for (i = -1; i < 2; i += 2) K.tube([o.x + i * w, 0.01, f], [o.x + i * w, o.h + 0.01, o.z + d], 0.02, '#ffce1f'); for (i = 0; i < 2; i++) { x = o.z - o.d * 0.32 + i * o.d * 0.34; n = o.h * (x - f) / o.d; g = o.h / o.d; K.poly([[o.x - 0.13, n + 0.006, x], [o.x, n + 0.006 + 0.2 * g, x + 0.2], [o.x + 0.13, n + 0.006, x], [o.x, n + 0.006 + 0.1 * g, x + 0.1]], '#fff'); } return;
    }
    if (o.k === 's') {
      ux = Math.cos(o.a); uz = Math.sin(o.a); K.shade(o.x, o.z, o.w, 0.18); for (i = -3; i < 3; i++) { A = o.w * i / 3; B = o.w * (i + 1) / 3; K.rod([o.x + ux * A, 0.13, o.z + uz * A], [o.x + ux * B, 0.13, o.z + uz * B], 0.07, i & 1 ? '#f0443a' : '#fff'); } for (i = -1; i < 2; i += 2) K.ball(o.x + ux * o.w * i, 0.13, o.z + uz * o.w * i, 0.08, '#ffce1f');
      K.cyl(o.x, 0, o.z, 0.13, 0.04, '#5b5f75'); K.cyl(o.x, 0.04, o.z, 0.08, 0.24, '#ffce1f'); K.ball(o.x, 0.32, o.z, 0.075, '#f0443a'); return;
    }
    if (o.w < 0.02) return; K.shade(o.x, o.z, o.w * 0.55, 0.2);
    if (o.k === 'w') {   // muro de tijolos
      K.box(o.x, 0, o.z, o.w, o.h, o.d, '#8a3f1c'); rows = Math.max(1, Math.round(o.h / 0.08)); cols = Math.max(1, Math.round(o.w / 0.18)); g = o.w / cols;
      for (j = 0; j < rows; j++) for (i = 0; i <= cols; i++) { A = Math.max(0, (i - (j % 2) * 0.5) * g); B = Math.min(o.w, (i + 1 - (j % 2) * 0.5) * g); if (B - A < 0.03) continue; K.box(o.x - w + (A + B) / 2, j * o.h / rows + 0.006, o.z, B - A - 0.014, o.h / rows - 0.01, o.d + 0.03, (i + j) % 3 ? '#e2763c' : '#ff9d57', { top: '#ff9d57' }); } return;
    }
    K.box(o.x, 0, o.z, o.w, o.h, o.d, '#ffce1f', { top: '#fff0a8', side: '#d9a800' });
    n = Math.max(1, Math.round(o.w / 0.16)); for (i = 0; i < n; i++) { x = o.x - w + (i + 0.15) * o.w / n; g = o.w / n * 0.4; K.poly([[x, 0.02, f - 0.005], [x + g, 0.02, f - 0.005], [x + g * 1.6, o.h - 0.02, f - 0.005], [x + g * 0.6, o.h - 0.02, f - 0.005]], INK); }
    if (o.w > 0.12) { K.cyl(o.x, o.h, o.z, 0.045, 0.03, '#5b5f75'); K.ball(o.x, o.h + 0.06, o.z, 0.045, Math.floor(K.time * 4) % 2 ? '#ff8a3d' : '#f0443a', { flash: Math.floor(K.time * 4) % 2 ? 0.3 : 0 }); }
  }
  function party3(K, S, G) {
    var k = LOOK[S.lv] || LOOK.classico, i, j = 0, x, y, t = K.time, n = G.seats.length, neon = S.lv === 'neon';
    K.sky(k.low, k.wall); K.ground(k.floor);
    K.box(0, 0, -7.2, 16, 5.5, 0.3, k.wall, { flat: true }); K.box(0, 0, -7, 16, 1, 0.12, k.low); K.box(0, 1, -6.98, 16, 0.08, 0.2, k.cap);
    for (i = -9; i < 10; i++) K.line([i * 0.7, 0.002, -4.2], [i * 0.7, 0.002, 3], 'rgba(15,15,20,.2)', 0.014);
    // estante de bolas e sapatos atrás do balcão
    for (j = 0; j < 2; j++) { y = 1.5 + j * 0.62; K.box(0, y, -6.75, 9.6, 0.08, 0.5, '#8a5a35'); for (i = 0; i < 15; i++) { x = -4.2 + i * 0.6; if ((i + j) % 5 === 4) pin3(K, x, y + 0.08, -6.7, 0, 0, 1.1); else if ((i * 2 + j) % 7 === 3) { K.egg(x - 0.1, y + 0.16, -6.62, 0.075, 0.08, 0.17, COR[i % 6]); K.egg(x + 0.1, y + 0.16, -6.62, 0.075, 0.08, 0.17, COR[i % 6]); } else K.ball(x, y + 0.26, -6.7, 0.18, COR[(i * 5 + j * 2) % 6]); } } j = 0;
    K.box(0, 0, -4.1, 13, 0.85, 0.6, k.cap); K.box(0, 0.85, -4.1, 13.2, 0.1, 0.75, '#f1f0ea'); for (i = -6; i < 7; i++) K.box(i * 1.05, 0.12, -3.78, 0.85, 0.58, 0.05, k.art[0]);
    for (i = 0; i < 12; i++) { x = -5.5 + i; y = 2.95 + Math.sin(t * 5 + i) * 0.05 - 0.25 * Math.sin((i % 4) / 3 * Math.PI); K.line([x - 0.5, y + 0.2, -4], [x + 0.5, y + 0.2, -4], INK, 0.02); K.ball(x, y, -4, 0.17, ['#ffce1f', '#f0443a', '#3db4f2', '#35d07f'][i % 4], { flash: (Math.floor(t * 4) + i) % 2 ? 0.25 : 0 }); K.cyl(x, y + 0.14, -4, 0.07, 0.1, INK); }
    if (neon) for (i = -1; i < 2; i += 2) { K.tube([-6, 3.25 + i * 0.05, -6.9], [6, 3.25 + i * 0.05, -6.9], 0.03, i < 0 ? '#3df0ff' : '#ff3ea5', { flash: 0.2, ink: false }); }
    for (i = -1; i < 2; i += 2) { pin3(K, i * 3.1, 0, -2.9, 0.06 * Math.sin(t * 3 + i), Math.PI / 2, 4.6); K.ball(i * 2.45, 0.24, -1.75, 0.24, COR[i + 2]); K.shade(i * 2.45, -1.75, 0.28, 0.3); K.shade(i * 3.1, -2.9, 0.34, 0.3); }
    for (i = 0; i < n; i++) if (i !== S.cur) { x = [-1.25, 1.25, 2.3][j++]; K.person(i, x, 0, -2.4, { h: 1.35, arm: 120 + Math.sin(t * 9 + i) * 40, arm2: -120 + Math.sin(t * 9 + i) * 40, jump: Math.abs(Math.sin(t * 6 + i)) * 0.12 }); }
    K.cyl(0, 0, -0.6, 0.62, 0.001, k.cap, k.cap); K.person(S.cur, 0, 0, -0.6, { h: 1.3, arm: 160 + Math.sin(t * 14) * 18, arm2: -160 + Math.sin(t * 14) * 18, jump: Math.abs(Math.sin(t * 7)) * 0.22 });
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
      if (K.camId === 'party') { (K.three ? party3 : party)(K, S, G); return; }
      (K.three ? hall3 : hall)(K, S); if (S.st === 'aim') guide(K, S);
      for (i = 0; i < S.o.length; i++) (function (o) { K.put(o.x * 0.1, 0, o.z, function () { (K.three ? hurdle3 : hurdle)(K, o); }); })(S.o[i]);
      for (i = 0; i < S.pins.length; i++) (function (p) { K.shade(p.x, p.z, 0.075, 0.28); K.put(p.x, 0.2, p.z, function () { (K.three ? drawPin3 : drawPin)(K, p); }); })(S.pins[i]);
      if (S.st === 'aim') {
        var q = handBall(S), a = S.held ? Math.min(115, S.pull) : 0; K.shade(q.x, q.z, 0.12, 0.3);
        K.put(q.x, 0, -0.25, function () { K.person(S.cur, q.x - 0.25, 0, -0.25, { h: 1.2, back: true, arm: 12, arm2: -28 - a * 0.5, reach: 1 - Math.min(0.55, a / 200), lean: a * 0.12, crouch: 0.35 + a / 250 }); });
        K.put(q.x, q.y, q.z - 0.5, function () { (K.three ? ball3 : ball)(K, S, q.x, q.y, q.z, 0.6 - a * 0.02); });
      } else {
        if (S.st === 'roll' && b.z < 5) K.put(S.pos * POS, 0, -0.25, function () { K.person(S.cur, S.pos * POS - 0.25, 0, -0.25, { h: 1.2, back: true, arm: 168, arm2: -50, lean: 8, crouch: 0.7, reach: 0.9 }); });
        if (b.on) { if (!b.gut) K.shade(b.x, b.z, 0.12, 0.35); K.put(b.x, b.y, b.z, function () { if (b.z > 0.6 && b.z < L) K.trail('b' + S.th, b.x, 0.03, b.z - 0.1, S.lv === 'neon' ? '#3df0ff' : '#fff', 0.13); (K.three ? ball3 : ball)(K, S, b.x, b.y, b.z, b.r); }); }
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
