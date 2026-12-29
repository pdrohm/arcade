// TV do Tiro ao alvo: barraca de parque em 2D no plano 16×9. O fundo de cada fase e os alvos são pintados uma vez em
// telas à parte; por quadro só há cópias. Rolhas, alvos caindo e espirros de água vivem só aqui. ES5 (TV antiga).
(function () {
  'use strict';
  var INK = '#0f0f14', bg = null, bgKey = '', sp = {}, spU = 0, shots = [], falls = [], squirts = [], kick = {}, lastT = 0, marks = [], openT = {};
  var TINT = ['#f0443a', '#ffce1f', '#35d07f', '#3db4f2'];
  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); fn(c.getContext('2d'), c.width, c.height); return c; }
  function paint(c, fill, lw, st) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = st || INK; c.stroke(); } }
  function shape(c, pts, fill, lw, st) { c.beginPath(); for (var i = 0; i < pts.length; i += 2) if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); c.closePath(); paint(c, fill, lw, st); }
  function circle(c, x, y, r, fill, lw, st) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); paint(c, fill, lw, st); }
  function oval(c, x, y, a, b, fill, lw, rot) { c.save(); c.translate(x, y); if (rot) c.rotate(rot); c.save(); c.scale(1, b / a); c.beginPath(); c.arc(0, 0, a, 0, Math.PI * 2); c.restore(); c.restore(); paint(c, fill, lw); }
  function rect(c, x, y, w, h, fill, lw, st) { c.beginPath(); c.rect(x, y, w, h); paint(c, fill, lw, st); }
  function seg(c, pts, col, w) { c.beginPath(); for (var i = 0; i < pts.length; i += 2) if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  function star(r, k) { var p = [], i, q; for (i = 0; i < 10; i++) { q = i % 2 ? r * (k || 0.46) : r; p.push(Math.sin(i * Math.PI / 5) * q, -Math.cos(i * Math.PI / 5) * q); } return p; }
  function no(c, x, y, r) { circle(c, x, y, r, '#fff', 0.05); circle(c, x, y, r * 0.78, null, r * 0.34, '#f0443a'); seg(c, [x - r * 0.52, y - r * 0.52, x + r * 0.52, y + r * 0.52], '#f0443a', r * 0.32); }

  // ---------- alvos: desenhados em unidades (1 = 1 unidade do plano), y para baixo, meio em 0,0 ----------
  var L = 0.055;
  function duck(c, body, wing, head) {
    shape(c, [-0.62, -0.18, -0.4, 0.0, -0.4, 0.2], body, L); oval(c, -0.03, 0.14, 0.5, 0.33, body, L); circle(c, 0.33, -0.25, 0.27, head, L);
    shape(c, [0.55, -0.32, 0.86, -0.2, 0.55, -0.1], '#ff8a3d', L); circle(c, 0.4, -0.3, 0.06, INK); oval(c, -0.12, 0.12, 0.26, 0.16, wing, L, 0.15);
  }
  function hat(c, y, w, col) { oval(c, 0, y, w, 0.1, col, L); shape(c, [-w * 0.56, y - 0.02, -w * 0.46, y - 0.34, -w * 0.12, y - 0.28, w * 0.12, y - 0.28, w * 0.46, y - 0.34, w * 0.56, y - 0.02], col, L); rect(c, -w * 0.54, y - 0.12, w * 1.08, 0.08, INK); }
  function wood(c, col) { shape(c, [-0.5, 0.8, -0.46, 0.22, -0.2, 0.1, 0.2, 0.1, 0.46, 0.22, 0.5, 0.8], col, L); }
  function bandit(c, shirt, skin, rag, hatc) {
    wood(c, shirt); rect(c, -0.09, 0.2, 0.18, 0.6, 'rgba(255,255,255,.25)'); circle(c, 0, -0.16, 0.35, skin, L);
    rect(c, -0.33, -0.27, 0.66, 0.17, INK); circle(c, -0.13, -0.19, 0.06, '#fff'); circle(c, 0.13, -0.19, 0.06, '#fff'); circle(c, -0.12, -0.18, 0.025, INK); circle(c, 0.14, -0.18, 0.025, INK);
    shape(c, [-0.3, 0.0, 0.3, 0.0, 0.0, 0.36], rag, L); hat(c, -0.42, 0.5, hatc);
  }
  var DRAW = {
    prato: function (c) { circle(c, 0, 0, 0.46, '#fff', L); circle(c, 0, 0, 0.33, '#3db4f2', L * 0.7); circle(c, 0, 0, 0.17, '#fff', L * 0.7); circle(c, 0, 0, 0.07, '#f0443a'); },
    pato: function (c) { duck(c, '#c98a4b', '#8f5a2a', '#1f9a58'); },
    ouro: function (c) { for (var i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); shape(c, [-0.09, -0.62, 0, -0.95, 0.09, -0.62], '#fff', L * 0.7); c.restore(); } duck(c, '#ffce1f', '#ff8a3d', '#ffe37a'); },
    coelho: function (c) { oval(c, -0.05, -0.52, 0.1, 0.3, '#fff', L, -0.25); oval(c, 0.24, -0.52, 0.1, 0.3, '#fff', L, 0.2); oval(c, -0.12, 0.2, 0.42, 0.3, '#f1f0ea', L); circle(c, -0.52, 0.12, 0.13, '#fff', L); circle(c, 0.16, -0.12, 0.27, '#fff', L); circle(c, 0.26, -0.16, 0.05, INK); circle(c, 0.42, -0.05, 0.06, '#ff7ac0', L * 0.6); oval(c, 0.24, -0.52, 0.045, 0.18, '#ff7ac0', 0, 0.2); },
    gato: function (c) { oval(c, 0, 0.26, 0.36, 0.3, '#ff7ac0', L); shape(c, [-0.34, -0.2, -0.32, -0.6, -0.06, -0.42], '#ff7ac0', L); shape(c, [0.34, -0.2, 0.32, -0.6, 0.06, -0.42], '#ff7ac0', L); circle(c, 0, -0.16, 0.36, '#ff9fd0', L); circle(c, -0.14, -0.18, 0.06, INK); circle(c, 0.14, -0.18, 0.06, INK); seg(c, [-0.1, -0.05, 0, 0.0, 0.1, -0.05], INK, 0.04); seg(c, [-0.22, -0.02, -0.46, -0.06], INK, 0.03); seg(c, [0.22, -0.02, 0.46, -0.06], INK, 0.03); no(c, 0.36, 0.0, 0.25); },
    disco: function (c) { oval(c, 0, 0.1, 0.62, 0.3, '#b3401a', L); oval(c, 0, 0, 0.62, 0.3, '#ff8a3d', L); oval(c, 0, -0.04, 0.36, 0.15, '#ffb37d', L * 0.7); },
    dourado: function (c) { oval(c, 0, 0.1, 0.62, 0.3, '#a37b00', L); oval(c, 0, 0, 0.62, 0.3, '#ffce1f', L); oval(c, 0, -0.04, 0.36, 0.15, '#fff', L * 0.7); },
    pomba: function (c) { oval(c, 0, 0.05, 0.44, 0.22, '#fff', L); circle(c, 0.38, -0.12, 0.17, '#fff', L); shape(c, [0.52, -0.16, 0.72, -0.08, 0.52, -0.04], '#ff8a3d', L * 0.8); circle(c, 0.42, -0.15, 0.04, INK); shape(c, [-0.4, 0.0, -0.75, -0.12, -0.7, 0.18], '#fff', L); no(c, -0.05, 0.12, 0.19); },
    asa: function (c) { shape(c, [-0.22, 0, 0.2, 0, -0.02, -0.55, -0.3, -0.5], '#d9ecff', L); },
    lata: function (c) { rect(c, -0.27, -0.36, 0.54, 0.72, '#d6d9e0', L); rect(c, -0.27, -0.2, 0.54, 0.4, '#f0443a', L); circle(c, 0, 0, 0.12, '#ffce1f', L * 0.6); oval(c, 0, -0.36, 0.27, 0.08, '#fff', L); },
    bandido: function (c) { bandit(c, '#7a4fb5', '#f2b98a', '#f0443a', '#5b3417'); },
    rico: function (c) { bandit(c, '#ffce1f', '#ffe9b0', '#fff', '#c98f00'); shape(c, star(0.17).map(function (v, i) { return i % 2 ? v + 0.55 : v - 0.26; }), '#fff', L * 0.7); },
    vovo: function (c) { wood(c, '#3db4f2'); circle(c, 0, -0.55, 0.2, '#e8e8f0', L); circle(c, 0, -0.18, 0.37, '#e8e8f0', L); circle(c, 0, -0.12, 0.3, '#f7cfae', L * 0.7); circle(c, -0.13, -0.15, 0.1, '#fff', L * 0.7); circle(c, 0.13, -0.15, 0.1, '#fff', L * 0.7); circle(c, -0.13, -0.15, 0.035, INK); circle(c, 0.13, -0.15, 0.035, INK); c.beginPath(); c.arc(0, -0.02, 0.11, 0.3, 2.8); paint(c, null, 0.04); no(c, 0, 0.42, 0.24); },
    chefe: function (c) { c.save(); c.scale(1.75, 1.75); bandit(c, '#2b2b35', '#f2b98a', '#f0443a', INK); shape(c, star(0.13).map(function (v, i) { return i % 2 ? v - 0.63 : v; }), '#ffce1f', L * 0.6); seg(c, [-0.3, 0.02, -0.42, 0.1, -0.5, 0.0], INK, 0.07); seg(c, [0.3, 0.02, 0.42, 0.1, 0.5, 0.0], INK, 0.07); c.restore(); },
    rolha: function (c) { shape(c, [-0.13, 0.2, -0.17, -0.2, 0.17, -0.2, 0.13, 0.2], '#d9a066', L); oval(c, 0, -0.2, 0.17, 0.07, '#f0c48f', L * 0.8); },
    arma: function (c) {   // vista de cima, cano para cima; {cor} entra por fora
      rect(c, -0.13, -1.25, 0.26, 1.1, '#c9ccd6', L); rect(c, -0.17, -1.32, 0.34, 0.2, '#8d92a3', L); shape(c, [-0.24, -0.3, 0.24, -0.3, 0.3, 0.6, -0.3, 0.6], '#8f5a2a', L);
    },
  };
  // símbolos do Reflexo
  function symbol(c, k, r) {
    var f = TINT[k & 3], q = k >> 2, lw = r * 0.13;
    if (q === 0) shape(c, star(r * 1.12, 0.48), f, lw); else if (q === 2) circle(c, 0, 0, r * 0.92, f, lw); else if (q === 3) rect(c, -r * 0.84, -r * 0.84, r * 1.68, r * 1.68, f, lw);
    else if (q === 4) shape(c, [0, -r, r * 1.06, r * 0.84, -r * 1.06, r * 0.84], f, lw); else if (q === 5) shape(c, [0, -r * 1.12, r * 0.86, 0, 0, r * 1.12, -r * 0.86, 0], f, lw);
    else { c.beginPath(); c.moveTo(0, r * 0.98); c.bezierCurveTo(-r * 1.7, -r * 0.1, -r * 0.8, -r * 1.35, 0, -r * 0.45); c.bezierCurveTo(r * 0.8, -r * 1.35, r * 1.7, -r * 0.1, 0, r * 0.98); c.closePath(); paint(c, f, lw); }
  }
  function sprite(K, k) {
    if (spU !== K.u) { sp = {}; spU = K.u; } if (sp[k]) return sp[k];
    var R = k === 'chefe' ? 2.1 : k === 'arma' ? 1.5 : 1.05, U = K.u; return (sp[k] = { R: R, c: mk(R * 2 * U, R * 2 * U, function (c, w) { c.translate(w / 2, w / 2); c.scale(U, U); if (k.charAt(0) === '#') symbol(c, +k.slice(1), 0.56); else DRAW[k](c); }) });
  }
  function put(K, k, u, v, s, rot, sx) {
    var q = sprite(K, k), c = K.ctx, w = q.R * 2 * K.u; if (!rot && s === 1 && (sx === undefined || sx === 1)) { c.drawImage(q.c, K.ux(u) - w / 2, K.uy(v) - w / 2, w, w); return; }
    c.save(); c.translate(K.ux(u), K.uy(v)); if (rot) c.rotate(rot); c.scale(s * (sx === undefined ? 1 : sx), s); c.drawImage(q.c, -w / 2, -w / 2, w, w); c.restore();
  }

  // ---------- fundos: c em unidades, y para baixo, canto de cima em −8, −4.5 ----------
  function rays(c, a, b, x, y) { rect(c, -8, -4.5, 16, 9, a); for (var i = 0; i < 24; i += 2) { var p = i * Math.PI / 12, q = (i + 1) * Math.PI / 12; shape(c, [x, y, x + Math.cos(p) * 20, y + Math.sin(p) * 20, x + Math.cos(q) * 20, y + Math.sin(q) * 20], b); } }
  function counter(c, top, face) { rect(c, -8.1, 3.72, 16.2, 0.3, top, 0.06); rect(c, -8.1, 4.02, 16.2, 0.6, face, 0.06); }
  function awning(c, a, b) { for (var i = 0; i < 16; i++) { c.beginPath(); c.moveTo(-8 + i, -4.6); c.lineTo(-8 + i, -3.2); c.arc(-7.5 + i, -3.2, 0.5, Math.PI, 0, true); c.lineTo(-7 + i, -4.6); c.closePath(); paint(c, i % 2 ? a : b, 0.06); } }
  var BACK = {
    parque: function (c, C) {
      var i, j, v; rays(c, '#ffd84d', '#ffc61a', 0, -0.4); rect(c, -8, -4.5, 0.5, 9, '#d8322a', 0.06); rect(c, 7.5, -4.5, 0.5, 9, '#d8322a', 0.06);
      for (i = 0; i < 3; i++) { v = -C.rows[i]; rect(c, -7.5, v + 0.95, 15, 0.42, 'rgba(15,15,20,.16)'); }
      awning(c, '#f0443a', '#fff');
      for (j = 0; j < 8; j++) circle(c, -7 + j * 2, -2.45, 0.09, '#fff', 0.04);
    },
    pratos: function (c) {
      var i; rect(c, -8, -4.5, 16, 9, '#8fd8ff'); rect(c, -8, -0.8, 16, 3, '#bdeaff'); circle(c, 5.6, -2.5, 0.85, '#ffce1f', 0.06);
      function cloud(x, y, s) { circle(c, x - 0.6 * s, y, 0.42 * s, '#fff'); circle(c, x, y - 0.2 * s, 0.6 * s, '#fff'); circle(c, x + 0.65 * s, y, 0.45 * s, '#fff'); rect(c, x - 0.6 * s, y, 1.25 * s, 0.42 * s, '#fff'); }
      cloud(-5.6, -2.1, 1); cloud(-0.6, -2.75, 0.7); cloud(2.6, -1.3, 0.85);
      shape(c, [-8.2, 1.5, -6, -0.1, -4.4, 0.8, -2.2, -0.6, 0.2, 0.9, 2.4, 0.1, 4.6, 0.95, 6.6, -0.2, 8.2, 0.8, 8.2, 2, -8.2, 2], '#6fbf9b', 0.06); shape(c, [-2.2, -0.6, -2.75, -0.24, -2.3, -0.12, -2, -0.28, -1.68, -0.24], '#fff', 0.04); shape(c, [-6, -0.1, -6.42, 0.2, -5.95, 0.28, -5.55, 0.15], '#fff', 0.04);
      rect(c, -8.1, 1.35, 16.2, 3.3, '#5cc46b', 0.06); for (i = 0; i < 4; i++) rect(c, -8, 1.75 + i * i * 0.2 + i * 0.12, 16, 0.12 + i * 0.09, '#4db35d');
      for (i = 0; i < 14; i++) { var x = -7.8 + i * 1.2 + (i % 3) * 0.2, s = 0.5 + (i * 7 % 5) * 0.08; if (Math.abs(x) < 1.6) continue; rect(c, x - 0.05, 1.05, 0.1, 0.35, '#7c4519', 0.03); shape(c, [x, 1.2 - s * 1.7, x + s * 0.55, 1.2, x - s * 0.55, 1.2], '#2f8f5b', 0.05); }
      for (i = -1; i < 2; i += 2) { rect(c, i * 7.1 - 0.75, 1.75, 1.5, 1.15, '#d98a45', 0.06); shape(c, [i * 7.1 - 0.95, 1.8, i * 7.1, 1.1, i * 7.1 + 0.95, 1.8], '#f0443a', 0.06); rect(c, i * 6.9 - 0.4, 2.1, 0.8, 0.4, INK); }
    },
    faroeste: function (c, C) {
      var i, q, x, y; rays(c, '#ff9d5c', '#ff8f47', -5.8, 0); circle(c, -6.9, -1.9, 0.85, '#ffe37a', 0.06); shape(c, [-8.2, 1.6, -7.9, -0.5, -7.1, -0.5, -6.8, 1.6], '#c65b34', 0.06); shape(c, [6.9, 1.6, 7.1, -0.9, 7.9, -0.9, 8.2, 1.6], '#c65b34', 0.06);
      rect(c, -8.1, 1.5, 16.2, 3.1, '#e9bd7a', 0.06); for (i = 0; i < 12; i++) seg(c, [-7.8 + i * 1.4, 3.1 + (i % 3) * 0.16, -7.2 + i * 1.4, 3.1 + (i % 3) * 0.16], '#cf9f58', 0.06);
      rect(c, -6.35, -3.0, 12.7, 5.75, '#b9713a', 0.07); for (i = 1; i < 19; i++) seg(c, [-6.32, -3 + i * 0.3, 6.32, -3 + i * 0.3], '#a5612d', 0.03);
      shape(c, [-6.6, -2.95, -6.6, -3.25, -3, -3.25, -2.6, -3.6, 2.6, -3.6, 3, -3.25, 6.6, -3.25, 6.6, -2.95], '#7c4519', 0.07); rect(c, -2.4, -3.45, 4.8, 0.92, '#ffce1f', 0.07);
      c.font = '900 0.72px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('SALOON', 0, -2.96);
      for (i = 0; i < C.spots.length; i++) { q = win(i, C); if (!q) continue; x = q[0]; y = q[1]; rect(c, x - 0.14, y - 0.14, q[2] + 0.28, q[3] + 0.14, '#f1f0ea', 0.06); rect(c, x, y, q[2], q[3], '#3a2130', 0.05); shape(c, [x, y, x + q[2] * 0.3, y, x, y + q[3] * 0.55], '#f0443a', 0.04); shape(c, [x + q[2], y, x + q[2] * 0.7, y, x + q[2], y + q[3] * 0.55], '#f0443a', 0.04); }
      rect(c, -6.6, 0.18, 13.2, 0.3, '#7c4519', 0.06); for (i = 0; i < 5; i++) if (i !== 2) rect(c, -6.35 + i * 3.1, 0.48, 0.24, 2.3, '#7c4519', 0.05);
    },
    reflexo: function (c, C) {
      var i, p; rays(c, '#4a2f86', '#553799', 0, -2.4); awning(c, '#7a4fb5', '#ffce1f');
      for (i = 0; i < 8; i++) { p = C.panels[i]; }
      rect(c, -7.6, -1.62, 15.2, 5.2, '#2b1b57', 0.08); for (i = 0; i < 15; i++) { circle(c, -7.1 + i * 1.014, -1.62, 0.13, i % 2 ? '#ffce1f' : '#fff', 0.045); circle(c, -7.1 + i * 1.014, 3.56, 0.13, i % 2 ? '#fff' : '#ffce1f', 0.045); }
    },
  };
  // janela de cada vão do Faroeste [x, y, w, h] (y para baixo); null = cacto
  function win(i, C) { var q = C.spots[i]; if (i > 6) return null; if (i === 5) return [q[0] - 1.05, -q[1] - 1.12, 2.1, 1.98]; return [q[0] - 0.85, -q[1] - 1.02, 1.7, 1.68]; }
  function front(K, C) {   // o que fica na frente dos alvos
    return mk(K.W, K.H, function (c) {
      var i, q, x, y; c.scale(K.u, K.u); c.translate(8, 4.5);
      if (C.lv === 'faroeste') {
        for (i = 0; i < 7; i++) { q = win(i, C); if (i === 5) { for (y = -1; y < 2; y += 2) { rect(c, y < 0 ? q[0] : q[0] + q[2] / 2 + 0.03, q[1] + 1.18, q[2] / 2 - 0.03, 0.8, '#d98a45', 0.055); for (x = 0; x < 3; x++) seg(c, [q[0] + 0.15 + (y > 0 ? q[2] / 2 : 0), q[1] + 1.36 + x * 0.21, q[0] - 0.15 + (y > 0 ? q[2] : q[2] / 2), q[1] + 1.36 + x * 0.21], '#7c4519', 0.05); } } else rect(c, q[0] - 0.25, q[1] + q[3] - 0.04, q[2] + 0.5, 0.24, '#f1f0ea', 0.06); }
        for (i = 0; i < 2; i++) { x = C.cans[i][0]; y = -C.cans[i][1] + 0.36; rect(c, x - 0.5, y, 1, 1, '#a5612d', 0.06); rect(c, x - 0.53, y + 0.2, 1.06, 0.14, '#5b5f70', 0.045); rect(c, x - 0.53, y + 0.66, 1.06, 0.14, '#5b5f70', 0.045); }
        for (i = -1; i < 2; i += 2) { x = i * 7.25; seg(c, [x, 3.4, x, 2.5], INK, 0.72); seg(c, [x, 3.4, x, 2.5], '#2f8f5b', 0.6); seg(c, [x - 0.55, 2.35, x - 0.55, 2.8, x, 2.95, x + 0.55, 2.75, x + 0.55, 2.3], INK, 0.42); seg(c, [x - 0.55, 2.35, x - 0.55, 2.8, x, 2.95, x + 0.55, 2.75, x + 0.55, 2.3], '#2f8f5b', 0.3); seg(c, [x, 3.35, x, 2.5], '#2f8f5b', 0.6); }
        counter(c, '#d98a45', '#8f5a2a');
      } else if (C.lv === 'pratos') counter(c, '#d98a45', '#8f5a2a'); else if (C.lv === 'reflexo') counter(c, '#ffce1f', '#7a4fb5'); else counter(c, '#fff', '#f0443a');
    });
  }
  function band(K, i) {   // prateleira do Parque: mato, água ou madeira, com desenho que se repete a cada 1 unidade
    return mk(18 * K.u, 0.9 * K.u, function (c) {
      var x; c.scale(K.u, K.u); c.beginPath(); c.moveTo(0, 1);
      for (x = 0; x < 18; x++) { if (i === 1) { c.lineTo(x, 0.22); c.quadraticCurveTo(x + 0.5, 0.42, x + 1, 0.22); } else if (i === 2) { c.lineTo(x, 0.34); c.lineTo(x + 0.25, 0.06); c.lineTo(x + 0.5, 0.34); c.lineTo(x + 0.75, 0.12); } else { c.lineTo(x, 0.1); c.lineTo(x + 1, 0.1); } }
      c.lineTo(18, 1); c.closePath(); paint(c, i === 1 ? '#3db4f2' : i === 2 ? '#35d07f' : '#d98a45', 0.06);
      for (x = 0; x < 18; x++) if (i === 1) { c.beginPath(); c.arc(x + 0.5, 0.42, 0.22, 0.4, 2.7); paint(c, null, 0.05, '#bfe8ff'); } else if (i === 2) seg(c, [x + 0.5, 0.58, x + 0.8, 0.58], '#1f9a58', 0.07); else seg(c, [x + 0.1, 0.4, x + 0.75, 0.4], '#a5612d', 0.05);
    });
  }
  function build(K, C) {
    var k = C.lv + K.W; if (bg && bgKey === k) return; bgKey = k; shots = []; falls = []; squirts = []; marks = []; openT = {};
    bg = { back: mk(K.W, K.H, function (c) { c.scale(K.u, K.u); c.translate(8, 4.5); BACK[C.lv](c, C); }), front: front(K, C), bands: C.lv === 'parque' ? [band(K, 0), band(K, 1), band(K, 2)] : null };
  }
  var gunX = function (S, i) { return (i - (S.n - 1) / 2) * (S.n > 3 ? 3.7 : 4.2); };

  // ---------- alvos vivos ----------
  function target(K, S, G, q) {
    var s = q.s === undefined ? 1 : q.s, a = q.a === undefined ? 1 : q.a, c = K.ctx, t = K.time + q.id * 1.7;
    if (q.k === 'pomba') { put(K, 'pomba', q.x, q.y, 1, 0, S.dir[q.id] < 0 ? -1 : 1); put(K, 'asa', q.x - 0.05, q.y + 0.05, 1, 0, 1); return; }
    if (q.k === 'disco' || q.k === 'dourado') { put(K, q.k, q.x, q.y, s, Math.sin(t * 5) * 0.22); return; }
    if (q.k === 'pato' || q.k === 'coelho') { put(K, q.k, q.x, q.y, 1, Math.sin(t * 3) * 0.07, S.dir && S.dir[q.id] < 0 ? -1 : 1); return; }
    if (q.k === 'ouro') { put(K, q.k, q.x, q.y, 1 + Math.sin(t * 8) * 0.05, Math.sin(t * 3) * 0.07, S.dir && S.dir[q.id] < 0 ? -1 : 1); return; }
    if (q.k === 'prato') { put(K, q.k, q.x, q.y, 1, t * 0.8); return; }
    if (q.k === 'lata') { put(K, q.k, q.x, q.y, 1, 0); return; }
    if (q.k === 'chefe') { put(K, q.k, q.x, q.y, 1, Math.sin(K.time * 6) * 0.06); K.meter(K.ux(q.x - 1.1), K.uy(q.y + 1.78), K.u * 2.2, K.u * 0.24, q.hp, '#f0443a'); return; }
    put(K, q.k, q.x, q.y - (1 - a) * 1.7, 1, Math.sin(t * 4) * 0.04);
    if (q.tg !== undefined && a > 0.5) {   // vai molhar esta pessoa: rosto dela e o tempo que falta
      var x = K.ux(q.x + (q.x > 6 ? -0.62 : 0.62)), y = K.uy(q.y + 0.42), r = K.u * 0.34; circle(c, x, y, r * 1.25, '#fff', 3); c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * 1.25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q.f); c.closePath(); paint(c, '#3db4f2', 0); circle(c, x, y, r * 0.94, K.color(q.tg), 3); c.drawImage(K.faceCanvas(q.tg), x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
    }
  }
  function panel(K, S, C, i, q) {   // placa do Reflexo: verso com "?" que vira quando o sinal acende
    var o = openT[i] || 0, want = q ? 1 : 0, c = K.ctx, x = q ? q.x : C.panels[i][0], y = C.panels[i][1], k, w = K.u * 1.36, h = K.u * 1.02, sel; o += (want - o) * Math.min(1, K.dt * 16); if (Math.abs(want - o) < 0.02) o = want; openT[i] = o; k = Math.abs(o - 0.5) * 2;
    c.save(); c.translate(K.ux(x), K.uy(y)); c.scale(Math.max(0.04, k), 1); sel = q && q.ok; rect(c, -w + 7, -h + 7, w * 2, h * 2, INK);
    if (o > 0.5 && q) { rect(c, -w, -h, w * 2, h * 2, sel ? '#b9f0cf' : S.g.st === 'show' ? '#8a8b98' : '#f1f0ea', 5); if (S.g.st === 'show' && !sel) c.globalAlpha = 0.45; var sq = sprite(K, '#' + q.m), z = sq.R * 2 * K.u * 1.25; c.drawImage(sq.c, -z / 2, -z / 2, z, z); c.globalAlpha = 1; if (sel) rect(c, -w, -h, w * 2, h * 2, null, 9, '#35d07f'); }
    else { rect(c, -w, -h, w * 2, h * 2, '#7a4fb5', 5); rect(c, -w * 0.84, -h * 0.8, w * 1.68, h * 1.6, null, 4, '#a98be0'); K.text('?', 0, 0, K.u * 1.05, '#ffce1f', 'center', INK); }
    c.restore();
  }
  function sign(K, S) {   // o letreiro do Reflexo: o que acertar
    var g = S.g, c = K.ctx, x = K.W / 2, y = K.uy(2.42), w = K.u * 4.5, h = K.u * 0.54, wait = !g || g.st === 'wait', on = !wait, r = K.u * 0.3;
    rect(c, x - w + 7, y - h + 7, w * 2, h * 2, INK); rect(c, x - w, y - h, w * 2, h * 2, on ? '#fff' : '#f0443a', 6);
    if (!g) { K.text('ESPERE O SINAL', x, y, K.u * 0.62, '#fff', 'center', INK); return; }
    if (wait) K.text('ESPERE' + ['', '.', '..', '...'][Math.floor(K.time * 3) % 4], x, y, K.u * 0.74, '#fff', 'center', INK);
    else if (g.m === 'dif') K.text('ACERTE O DIFERENTE', x, y, K.u * 0.62, INK);
    else if (g.m === 'nome') K.text(g.t, x, y, K.u * 0.66, TINT[g.c], 'center', INK);
    else { K.text('ACERTE', x - K.u * 1.15, y, K.u * 0.7, INK); put(K, '#' + g.k, 1.75, 2.42, 0.82); }
    circle(c, x - w - r * 1.6, y, r, wait ? '#f0443a' : '#54343a', 4); circle(c, x + w + r * 1.6, y, r, wait ? '#23563a' : '#35d07f', 4);
  }
  function gun(K, S, G, p, i) {
    var x = gunX(S, i), y = -4.35, dx = p.x - x, dy = p.y - y, a = Math.max(-1.05, Math.min(1.05, Math.atan2(dx, Math.max(0.4, dy)))), k = kick[p.id] || 0, c = K.ctx, z = K.u * 0.72, j; kick[p.id] = Math.max(0, k - K.dt * 7);
    put(K, 'arma', x - Math.sin(a) * k * 0.3, y - Math.cos(a) * k * 0.3, 1.08, a);
    c.save(); c.translate(K.ux(x), K.uy(y)); c.rotate(a); rect(c, -K.u * 0.2, -K.u * (0.62 - k * 0.3), K.u * 0.4, K.u * 0.24, K.color(p.id), 3); c.restore();
    var fx = K.ux(x + (S.n > 3 ? 0.62 : 0.7)), fy = K.uy(-4.02); rect(c, fx + 4, fy - z / 2 + 4, z, z, INK); rect(c, fx, fy - z / 2, z, z, K.color(p.id), 4); c.drawImage(K.faceCanvas(p.id), fx + 3, fy - z / 2 + 3, z - 6, z - 6);
    if (S.lv === 'pratos') for (j = 0; j < p.am; j++) put(K, 'rolha', x + (S.n > 3 ? 1.55 : 1.65) + (j % 4) * 0.27, -3.88 - Math.floor(j / 4) * 0.34, 0.72);
    else if (p.c >= 2) { K.text(p.c >= 10 ? '×3' : p.c >= 5 ? '×2' : p.c + '', K.ux(x + (S.n > 3 ? 1.78 : 1.9)), fy, K.u * (p.c >= 5 ? 0.62 : 0.46), p.c >= 5 ? '#ffce1f' : '#fff', 'center', INK); }
  }
  function table(K, S, G) {
    var c = K.ctx, n = S.table.length, rh = K.H * 0.088, w = K.W * 0.56, h = rh * (n + 1) + K.H * 0.03, x = (K.W - w) / 2, y = K.H * 0.34, i, r, yy, s;
    rect(c, x + 8, y + 8, w, h, INK); rect(c, x, y, w, h, '#f1f0ea', 5); rect(c, x, y, w, rh * 0.95, '#ffce1f', 5); K.text('RODADA ' + S.round + ' DE ' + S.rounds, x + w / 2, y + rh * 0.5, rh * 0.46, INK);
    for (i = 0; i < n; i++) {
      r = S.table[i]; s = r[0]; yy = y + rh * (i + 1.55); K.text(i + 1 + 'º', x + w * 0.07, yy, rh * 0.42, INK); rect(c, x + w * 0.12, yy - rh * 0.38, rh * 0.76, rh * 0.76, K.color(s), 3); c.drawImage(K.faceCanvas(s), x + w * 0.12 + 2, yy - rh * 0.36, rh * 0.72, rh * 0.72);
      K.text(String(G.seats[s].name).slice(0, 11), x + w * 0.235, yy, rh * 0.4, INK, 'left'); K.text(r[2], x + w * 0.76, yy, rh * 0.36, r[2].charAt(0) === '+' ? '#1f9a58' : '#f0443a', 'right'); K.text(r[1], x + w * 0.96, yy, rh * 0.48, INK, 'right');
    }
  }
  var prevX = {}, face = {};
  var game = {
    title: 'Tiro ao alvo', color: '#f0443a', bg: '#ffd84d', lerp: ['x', 'y', 's', 'a', 'f'], angles: [], snap: 3,
    draw: function (K, S, G, C) {
      var c = K.ctx, i, q, w, j; if (!C) { rect(c, 0, 0, K.W, K.H, '#ffd84d'); return; }
      build(K, C); c.drawImage(bg.back, 0, 0);
      for (i = 0; i < S.T.length; i++) { q = S.T[i]; if (prevX[q.id] !== undefined && Math.abs(q.x - prevX[q.id]) > 0.004) face[q.id] = q.x < prevX[q.id] ? -1 : 1; prevX[q.id] = q.x; } S.dir = face; if (Math.random() < 0.002) { prevX = {}; }
      if (C.lv === 'parque') {
        for (j = 0; j < 3; j++) {
          w = C.rows[j]; for (i = 0; i < S.T.length; i++) if (Math.abs(S.T[i].y - w) < 0.6) target(K, S, G, S.T[i]);
          q = ((j === 1 ? -1 : 1) * K.time * (j === 0 ? 0 : 0.5)) % 1; if (q < 0) q += 1; c.drawImage(bg.bands[j], (q - 1.5) * K.u, K.uy(w - (j ? 0.18 : 0.42)));
        }
      } else if (C.lv === 'faroeste') {
        for (i = 0; i < S.T.length; i++) {
          q = S.T[i]; if (q.k === 'chefe' || q.k === 'lata') continue; w = null; for (j = 0; j < 7; j++) if (Math.abs(C.spots[j][0] - q.x) < 0.3 && Math.abs(C.spots[j][1] - q.y) < 0.3) w = win(j, C);
          c.save(); c.beginPath(); if (w) c.rect((w[0] + 8 - (q.tg !== undefined ? 0.3 : 0)) * K.u, (w[1] + 4.5 - (q.tg !== undefined ? 0.4 : 0)) * K.u, (w[2] + (q.tg !== undefined ? 0.6 : 0)) * K.u, (w[3] + (q.tg !== undefined ? 0.4 : 0)) * K.u); else c.rect(0, 0, K.W, K.uy(-3.2)); c.clip(); target(K, S, G, q); c.restore();
        }
      } else if (C.lv === 'pratos') { for (i = 0; i < S.T.length; i++) target(K, S, G, S.T[i]); if (S.wv && S.st === 'play') K.tag('LEVA ' + S.wv + ' DE ' + S.wn, K.W * 0.985, K.H * 0.055, K.H * 0.036, '#ffce1f', 'right'); }
      else { for (i = 0; i < 8; i++) panel(K, S, C, i, S.T[i]); if (S.st !== 'end') sign(K, S); }
      for (i = falls.length - 1; i >= 0; i--) { q = falls[i]; q.t += K.dt; q.vy -= 13 * K.dt; q.x += q.vx * K.dt; q.y += q.vy * K.dt; q.r += q.vr * K.dt; if (q.y < -5.6 || q.t > 2) { falls.splice(i, 1); continue; } put(K, q.k, q.x, q.y, q.s, q.r); }
      c.drawImage(bg.front, 0, 0);
      if (C.lv === 'faroeste') for (i = 0; i < S.T.length; i++) if (S.T[i].k === 'chefe' || S.T[i].k === 'lata') target(K, S, G, S.T[i]);
      for (i = marks.length - 1; i >= 0; i--) { q = marks[i]; q.t += K.dt; if (q.t > 1.6) { marks.splice(i, 1); continue; } circle(c, K.ux(q.x), K.uy(q.y), K.u * 0.09, INK); }
      for (i = 0; i < S.ps.length; i++) gun(K, S, G, S.ps[i], i);
      for (i = shots.length - 1; i >= 0; i--) { q = shots[i]; q.t += K.dt / 0.11; if (q.t >= 1) { shots.splice(i, 1); continue; } w = q.t; put(K, 'rolha', q.x0 + (q.x - q.x0) * w, q.y0 + (q.y - q.y0) * w, 1.3 - w * 0.7, w * 9 + 0.01); }
      for (i = squirts.length - 1; i >= 0; i--) { q = squirts[i]; q.t += K.dt / 0.45; if (q.t >= 1) { squirts.splice(i, 1); continue; } for (j = 0; j < 7; j++) { w = q.t * 1.3 - j * 0.05; if (w > 0 && w < 1) circle(c, K.ux(q.x + (q.x1 - q.x) * w), K.uy(q.y + (q.y1 - q.y) * w + Math.sin(w * Math.PI) * 1.2), K.u * (0.26 - j * 0.025), '#3db4f2', 3); } }
    },
    over: function (K, S, G) {
      var i, p; if (S.table) { table(K, S, G); return; }
      for (i = 0; i < S.ps.length; i++) { p = S.ps[i]; if (p.lk) K.ctx.globalAlpha = 0.45; K.cursor(p.id, p.x, p.y, { r: 0.36, on: (kick[p.id] || 0) > 0.5, name: S.st === 'go' }); K.ctx.globalAlpha = 1; if (p.lk) K.text(S.lv === 'reflexo' ? '✕' : 'MOLHADO', K.ux(p.x), K.uy(p.y - 0.62), K.u * 0.36, '#fff', 'center', INK); }
    },
    fx: function (K, f, S) {
      var k = f.k, x = f.x || 0, y = f.y || 0, col = f.slot >= 0 ? K.color(f.slot) : '#fff', i = 0, gx, v, up = Math.min(y + 0.55, 2.7);
      if (f.slot >= 0) i = f.slot; gx = gunX(S, i);
      if (k === 'shot') { kick[f.slot] = 1; K.sfx('pop'); shots.push({ x0: gx, y0: -3.2, x: x, y: y, t: 0 }); if (!f.h) { K.burst(x, y, 0, '#d9a066', 4, 1, 0.3, 0.09, 1.5); if (S.lv !== 'pratos') marks.push({ x: x, y: y, t: 0 }); if (marks.length > 12) marks.shift(); } }
      else if (k === 'hit') {
        K.sfx(f.g ? 'goal' : f.t === 'chefe' ? 'bump' : 'hit'); K.burst(x, y, 0, f.g ? '#ffce1f' : f.t === 'disco' ? '#ff8a3d' : col, f.g ? 20 : 9, f.g ? 3 : 2.2, 0.55, 0.13, 3);
        K.float(x, up, 0, (f.far ? 'LONGE! ' : f.save ? 'SALVOU! ' : '') + '+' + f.n, col); if (f.g) K.ring(x, y, 0, '#ffce1f', 1.3, 0.5);
        if (f.t === 'disco' || f.t === 'dourado') { for (v = 0; v < 2; v++) K.burst(x, y, 0, v ? '#b3401a' : '#fff', 6, 2.6, 0.7, 0.16 * f.s, 1.5); } else if (f.t !== 'chefe') falls.push({ k: f.t, x: x, y: y, s: 1, r: 0, t: 0, vx: (Math.random() - 0.5) * 4, vy: 4.6, vr: (Math.random() < 0.5 ? -1 : 1) * 7 }); else K.shake(3);
      }
      else if (k === 'boom') { K.sfx('win'); K.shake(10); K.burst(x, y, 0, '#ffce1f', 34, 4, 1, 0.2, 6); K.confetti(40); falls.push({ k: 'chefe', x: x, y: y, s: 1, r: 0, t: 0, vx: 1.5, vy: 6, vr: 6 }); }
      else if (k === 'oops') { K.sfx('out'); K.shake(6); K.float(x, up, 0, f.n ? 'NÃO! ' + String(f.n).replace('-', '−') : 'NÃO!', '#f0443a'); K.ring(x, y, 0, '#f0443a', 1.1, 0.5); falls.push({ k: f.t, x: x, y: y, s: 1, r: 0, t: 0, vx: 0, vy: 3, vr: 3 }); }
      else if (k === 'combo') { K.sfx('power'); K.float(x, up + 0.5, 0, 'PONTOS ×' + f.n + '!', '#ffce1f'); }
      else if (k === 'break') K.float(x, y + 0.3, 0, 'zerou', '#fff');
      else if (k === 'all') { K.sfx('score'); K.confetti(24); }
      else if (k === 'launch') { K.sfx('throw'); K.burst(x, y, 0, '#fff', 7, 1.6, 0.4, 0.13, 2.4); }
      else if (k === 'lost') K.burst(x, y, 0, '#b3401a', 4, 0.8, 0.3, 0.08, 1); else if (k === 'empty') { K.sfx('bump'); K.float(gx, -3.1, 0, 'SEM ROLHAS', '#fff'); }
      else if (k === 'aim') K.sfx('count'); else if (k === 'wet') { K.sfx('splash'); squirts.push({ x: x, y: y, x1: gx, y1: -3.9, t: 0 }); K.burst(gx, -3.6, 0, '#3db4f2', 18, 2.4, 0.8, 0.16, 4); K.float(gx, -2.9, 0, 'MOLHOU! −1', '#3db4f2'); }
      else if (k === 'boss') { K.sfx('boom'); K.shake(6); } else if (k === 'signal') K.sfx('go'); else if (k === 'wait') K.sfx('pick');
      else if (k === 'early') { K.sfx('out'); K.float(x, y + 0.5, 0, 'CEDO DEMAIS!', '#f0443a'); }
      else if (k === 'right') { K.sfx(f.n > 1 ? 'goal' : 'score'); K.burst(x, y, 0, col, f.n > 1 ? 24 : 10, 3, 0.8, 0.15, 4); K.float(x, y + 0.5, 0, '+' + f.n + '  ' + String(f.ms.toFixed(2)).replace('.', ',') + ' s', col); if (f.n > 1) K.ring(x, y, 0, col, 1.7, 0.5); }
      else if (k === 'wrong') { K.sfx('bump'); K.shake(4); K.float(x, y + 0.5, 0, f.n ? 'ERRADO! −1' : 'ERRADO!', '#f0443a'); }
      else if (k === 'none') K.sfx('out'); else if (k === 'tick') K.sfx('count'); else if (k === 'go') K.sfx('go'); else if (k === 'power') K.sfx('power'); else if (k === 'bell') K.sfx('win'); else if (k === 'pull') K.sfx('pick');
    },
    hud: function (s, S) { var i, p; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id === s) p = S.ps[i]; return { text: p ? p.pts + (p.pts === 1 ? ' ponto' : ' pontos') : '' }; },
  };
  if (window.MotionTV) window.MotionTV.register('tiro', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('tiro', game); }); }
})();
