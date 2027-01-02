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
  // ---------- versão 3D (K.three): olho em (0, 0, −14); em z = 0 a tela é igual ao plano do jogo ----------
  var ZC = -5.3, GY = -2.64, NO = { ink: false }, key3 = '';
  function W(z) { return (14 + z) / 14; }
  function at3(u, v, z) { var k = W(z); return [u * k, v * k, z]; }   // ponto que aparece em (u, v) mesmo estando em z
  function mul(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  function slab(K, pts, T, col, dark, lw) {
    var i, n = pts.length, b = [], j; for (i = 0; i < n; i++) b.push([pts[i][0] + T[0], pts[i][1] + T[1], pts[i][2] + T[2]]); K.poly(b, dark, INK, lw || 2); for (i = 0; i < n; i++) { j = (i + 1) % n; K.poly([pts[i], pts[j], b[j], b[i]], dark, n > 10 ? null : INK, lw || 2); } K.poly(pts, col, INK, lw || 2);
  }
  function chip(K, pts, d, col, dark, lw) { var b = [], i; for (i = 0; i < pts.length; i++) b.push([pts[i][0], pts[i][1], pts[i][2] + d]); K.poly(b, dark, INK, lw); K.poly(pts, col, INK, lw); }
  function wb(K, u0, v0, u1, v1, z, d, col, o) { var k = W(z), h = (v0 - v1) * k; o = o || {}; K.box((u0 + u1) / 2 * k, v1 * k, z + d / 2, (u1 - u0) * k, h, d, col, o); }   // caixa pela frente vista na tela
  function kit(K, x, y, z, s, sx, roll, yaw) {   // peças presas a um alvo que gira
    var cr = Math.cos(roll || 0) * s, sr = Math.sin(roll || 0) * s, cy = Math.cos(yaw || 0), sy = Math.sin(yaw || 0), m = sx < 0 ? -1 : 1, X = [cy * cr * m, sr * m, -sy * cr * m], Y = [-cy * sr, cr, sy * sr], Z = [sy * s, 0, cy * s], k = { Z: Z };
    function at(a, b, d) { return [x + X[0] * a + Y[0] * b + Z[0] * d, y + X[1] * a + Y[1] * b + Z[1] * d, z + X[2] * a + Y[2] * b + Z[2] * d]; }
    k.at = at;
    k.egg = function (a, b, d, rx, ry, rz, col, o) { K.solid(rx + ry > 0.34 ? 'ball' : 'dot', at(a, b, d), mul(X, rx), mul(Y, ry), mul(Z, rz), col, o); };
    k.cyl = function (a, b, d, r, h, col, o, rz) { K.solid('cyl', at(a, b, d), mul(X, r), mul(Y, h), mul(Z, rz || r), col, o); };
    k.disc = function (a, b, d, r, h, col, o) { K.solid('cyl', at(a, b, d), mul(X, r), mul(Z, h), mul(Y, r), col, o); };
    k.box = function (a, b, d, w, h, e, col, o) { K.solid('box', at(a, b, d), mul(X, w), mul(Y, h), mul(Z, e), col, o); };
    k.tube = function (a, b, d, a2, b2, d2, r, col, o) { K.tube(at(a, b, d), at(a2, b2, d2), r * s, col, o); };
    k.cone = function (a, b, d, a2, b2, d2, r, col, o) { K.cone(at(a, b, d), at(a2, b2, d2), r * s, col, o); };
    k.ring = function (a, b, d, r, col, t) { K.solid('torus', at(a, b, d), mul(X, r), mul(Y, r), mul(Z, r * (t || 1)), col, { r: r * 0.2 * s }); };
    k.slab = function (p, d, th, col, dark, lw) { var q = [], i; for (i = 0; i < p.length; i += 2) q.push(at(p[i], -p[i + 1], d)); slab(K, q, mul(Z, th), col, dark, lw); };
    k.no = function (a, b, d, r) { k.disc(a, b, d, r, 0.08, '#fff'); k.ring(a, b, d - 0.05, r * 0.76, '#f0443a', 1); k.tube(a - r * 0.5, b + r * 0.5, d - 0.07, a + r * 0.5, b - r * 0.5, d - 0.07, r * 0.13, '#f0443a', NO); };
    return k;
  }
  function duck3(k, body, wing, head) {
    k.cone(-0.3, -0.06, 0, -0.68, 0.2, 0, 0.17, body); k.egg(-0.03, -0.14, 0, 0.5, 0.33, 0.34, body); k.egg(0.33, 0.25, 0, 0.27, 0.27, 0.26, head); if (body !== '#ffce1f') k.cyl(0.27, 0.03, 0, 0.17, 0.06, '#fff');
    k.cone(0.52, 0.2, 0, 0.88, 0.19, 0, 0.12, '#ff8a3d'); k.egg(0.42, 0.31, -0.22, 0.07, 0.08, 0.05, '#fff', NO); k.egg(0.44, 0.31, -0.26, 0.045, 0.05, 0.04, INK, NO); k.egg(-0.12, -0.11, -0.28, 0.27, 0.16, 0.1, wing);
  }
  function hat3(k, y, w, col) { k.cyl(0, y, 0, w, 0.07, col, null, w * 0.85); k.cyl(0, y + 0.18, 0, w * 0.52, 0.3, col); k.cyl(0, y + 0.08, 0, w * 0.54, 0.08, INK, NO); }
  function bandit3(k, shirt, skin, rag, hatc) {
    k.cyl(0, -0.55, 0, 0.47, 0.5, shirt, null, 0.3); k.egg(0, -0.3, 0, 0.47, 0.22, 0.3, shirt); k.cyl(0, -0.56, -0.27, 0.09, 0.44, '#fff', { alpha: 0.35, ink: false }, 0.05);
    k.egg(0, 0.16, 0, 0.35, 0.35, 0.34, skin); k.cyl(0, 0.19, 0, 0.355, 0.17, INK, NO); for (var i = -1; i < 2; i += 2) { k.egg(i * 0.13, 0.19, -0.33, 0.07, 0.07, 0.04, '#fff', NO); k.egg(i * 0.13 + 0.01, 0.18, -0.37, 0.03, 0.03, 0.02, INK, NO); }
    k.egg(0, -0.05, -0.06, 0.33, 0.1, 0.32, rag); k.slab([-0.27, 0.04, 0.27, 0.04, 0, 0.38], -0.39, 0.06, rag, rag); hat3(k, 0.42, 0.5, hatc);
  }
  var T3 = {
    prato: function (k) { k.disc(0, 0, 0, 0.46, 0.12, '#fff'); k.disc(0, 0, -0.02, 0.33, 0.13, '#3db4f2'); k.disc(0, 0, -0.04, 0.17, 0.14, '#fff'); k.disc(0, 0, -0.06, 0.07, 0.15, '#f0443a', NO); },
    pato: function (k) { duck3(k, '#c98a4b', '#8f5a2a', '#1f9a58'); },
    ouro: function (k) { var i, a; for (i = 0; i < 8; i++) { a = i * Math.PI / 4; k.cone(Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.95, Math.cos(a) * 0.95, 0.1, 0.09, '#fff'); } duck3(k, '#ffce1f', '#ff8a3d', '#ffe37a'); },
    coelho: function (k) {
      k.egg(-0.05, 0.5, 0.05, 0.09, 0.32, 0.07, '#fff'); k.egg(0.24, 0.52, 0, 0.1, 0.3, 0.07, '#fff'); k.egg(0.24, 0.52, -0.05, 0.05, 0.2, 0.05, '#ff7ac0', NO); k.egg(-0.52, -0.12, 0, 0.13, 0.13, 0.13, '#fff'); k.egg(-0.12, -0.2, 0, 0.42, 0.3, 0.3, '#f1f0ea'); k.egg(0.16, 0.12, 0, 0.27, 0.27, 0.26, '#fff');
      k.egg(0.25, 0.17, -0.23, 0.05, 0.06, 0.04, INK, NO); k.egg(0.42, 0.05, -0.06, 0.06, 0.05, 0.05, '#ff7ac0'); k.egg(0.12, -0.38, -0.2, 0.17, 0.09, 0.12, '#fff'); k.egg(-0.3, -0.24, -0.2, 0.2, 0.18, 0.12, '#fff');
    },
    gato: function (k) {
      k.egg(0, -0.26, 0, 0.36, 0.3, 0.28, '#ff7ac0'); for (var i = -1; i < 2; i += 2) { k.cone(i * 0.19, 0.3, 0, i * 0.31, 0.62, 0, 0.15, '#ff7ac0'); k.egg(i * 0.14, 0.2, -0.32, 0.055, 0.08, 0.04, INK, NO); k.tube(i * 0.2, 0.05, -0.33, i * 0.46, 0.08, -0.25, 0.016, INK, NO); k.egg(i * 0.15, -0.5, -0.2, 0.12, 0.08, 0.12, '#ff9fd0'); }
      k.egg(0, 0.16, 0, 0.36, 0.34, 0.33, '#ff9fd0'); k.egg(0, 0.08, -0.34, 0.05, 0.035, 0.03, '#f0443a', NO); k.no(0.36, 0, -0.36, 0.25);
    },
    pomba: function (k, K, o) {
      var f = Math.sin(K.time * 14 + (o || 0)) * 0.34; k.slab([-0.36, -0.02, -0.76, -0.16, -0.74, 0.16], 0, 0.06, '#fff', '#d9ecff'); k.egg(0, -0.05, 0, 0.44, 0.22, 0.2, '#fff'); k.egg(0.38, 0.12, 0, 0.17, 0.17, 0.16, '#fff'); k.cone(0.5, 0.11, 0, 0.74, 0.08, 0, 0.07, '#ff8a3d'); k.egg(0.43, 0.15, -0.14, 0.035, 0.04, 0.03, INK, NO);
      k.slab([0.2, -0.06, -0.24, -0.06, -0.34, -0.3 - f, -0.06, -0.36 - f], -0.2, 0.05, '#d9ecff', '#a9c9e8'); k.slab([0.18, -0.08, -0.2, -0.08, -0.3, -0.34 - f, -0.02, -0.4 - f], 0.2, 0.05, '#bcd6ef', '#a9c9e8'); k.no(-0.05, -0.12, -0.26, 0.19);
    },
    lata: function (k) { k.cyl(0, 0, 0, 0.27, 0.72, '#d6d9e0', { top: '#fff' }); k.cyl(0, 0, 0, 0.278, 0.42, '#f0443a'); k.disc(0, 0, -0.25, 0.12, 0.08, '#ffce1f'); },
    bandido: function (k) { bandit3(k, '#7a4fb5', '#f2b98a', '#f0443a', '#5b3417'); },
    rico: function (k) { bandit3(k, '#ffce1f', '#ffe9b0', '#fff', '#c98f00'); k.slab(star(0.17).map(function (v, i) { return i % 2 ? v + 0.58 : v - 0.28; }), -0.36, 0.05, '#fff', '#d9d9e0'); },
    vovo: function (k) {
      k.cyl(0, -0.55, 0, 0.47, 0.5, '#3db4f2', null, 0.3); k.egg(0, -0.3, 0, 0.47, 0.22, 0.3, '#3db4f2'); k.egg(0, 0.55, 0.06, 0.2, 0.2, 0.2, '#e8e8f0'); k.egg(0, 0.18, 0.06, 0.37, 0.37, 0.32, '#e8e8f0'); k.egg(0, 0.11, -0.06, 0.3, 0.3, 0.3, '#f7cfae');
      for (var i = -1; i < 2; i += 2) { k.disc(i * 0.13, 0.15, -0.35, 0.1, 0.03, '#fff'); k.egg(i * 0.13, 0.15, -0.39, 0.035, 0.04, 0.02, INK, NO); k.egg(i * 0.18, 0.02, -0.3, 0.06, 0.04, 0.05, '#ff9fd0', NO); }
      k.tube(-0.08, -0.03, -0.33, 0, -0.06, -0.345, 0.018, INK, NO); k.tube(0.08, -0.03, -0.33, 0, -0.06, -0.345, 0.018, INK, NO); k.no(0, -0.42, -0.36, 0.24);
    },
    rolha: function (k) { k.cyl(0, 0, 0, 0.15, 0.4, '#d9a066', { top: '#f0c48f' }); },
  };
  T3.chefe = function (k) {
    bandit3(k, '#2b2b35', '#f2b98a', '#f0443a', '#1d1d26'); k.slab(star(0.14).map(function (v, i) { return i % 2 ? v - 0.63 : v; }), -0.34, 0.05, '#ffce1f', '#c98f00');
    for (var i = -1; i < 2; i += 2) { k.tube(i * 0.04, 0.0, -0.4, i * 0.3, -0.06, -0.38, 0.05, INK, NO); k.tube(i * 0.3, -0.06, -0.38, i * 0.46, 0.06, -0.34, 0.035, INK, NO); k.egg(i * 0.38, -0.34, -0.14, 0.14, 0.05, 0.16, '#ffce1f'); }
  };
  function disco3(K, x, y, z, s, roll, tip, gold) {   // pires inclinado para quem olha: mesma elipse de antes
    var a = Math.sin(roll), b = Math.cos(roll), t = tip === undefined ? 0.505 : tip, ct = Math.cos(t), st = Math.sin(t), X = [b, a, 0], Y = [-a * ct, b * ct, -st], Z = [a * st, -b * st, -ct], p = [x, y, z], c1 = gold ? '#ffce1f' : '#ff8a3d', c2 = gold ? '#a37b00' : '#b3401a';
    function cy(h, r, th, col) { K.solid('cyl', [p[0] + Y[0] * h * s, p[1] + Y[1] * h * s, p[2] + Y[2] * h * s], mul(X, r * s), mul(Y, th * s), mul(Z, r * s), col); }
    cy(-0.08, 0.52, 0.1, c2); cy(0, 0.62, 0.1, c1); cy(0.06, 0.36, 0.08, gold ? '#fff' : '#ffb37d');
  }
  function target3(K, S, q, z) {
    var s = (q.s === undefined ? 1 : q.s) * W(z), a = q.a === undefined ? 1 : q.a, t = K.time + q.id * 1.7, m = S.dir && S.dir[q.id] < 0 ? -1 : 1, p = at3(q.x, q.y, z), y = p[1], roll = 0, yaw = Math.sin(t * 2.3) * 0.3;
    if (q.k === 'disco' || q.k === 'dourado') return disco3(K, p[0], y, z, s, Math.sin(t * 5) * 0.22, undefined, q.k === 'dourado');
    if (q.k === 'pato' || q.k === 'coelho' || q.k === 'ouro') { roll = Math.sin(t * 3) * 0.07; if (q.k === 'ouro') s *= 1 + Math.sin(t * 8) * 0.05; }
    else if (q.k === 'lata') yaw = 0.35; else if (q.k === 'chefe') { roll = Math.sin(K.time * 6) * 0.06; s *= 1.75; } else if (q.k !== 'prato' && q.k !== 'pomba') { y -= (1 - a) * 1.7 * W(z); roll = Math.sin(t * 4) * 0.04; m = 1; }
    T3[q.k](kit(K, p[0], y, z, s, m, roll, yaw), K, q.id);
  }
  // desenhos do Reflexo como chapas recortadas
  function symPts(q, r) {
    var i, a, p = []; if (q === 0) return star(r * 1.12, 0.48); if (q === 2) { for (i = 0; i < 24; i++) { a = i * Math.PI / 12; p.push(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92); } return p; }
    if (q === 3) return [-r * 0.84, -r * 0.84, r * 0.84, -r * 0.84, r * 0.84, r * 0.84, -r * 0.84, r * 0.84]; if (q === 4) return [0, -r, r * 1.06, r * 0.84, -r * 1.06, r * 0.84]; if (q === 5) return [0, -r * 1.12, r * 0.86, 0, 0, r * 1.12, -r * 0.86, 0];
    for (i = 0; i < 24; i++) { a = i * Math.PI / 12; p.push(r * 1.02 * Math.pow(Math.sin(a), 3), -r * (0.84 * Math.cos(a) - 0.32 * Math.cos(2 * a) - 0.13 * Math.cos(3 * a) - 0.06 * Math.cos(4 * a) - 0.02)); } return p;
  }
  var DK = ['#a8241c', '#b98a00', '#1c8a50', '#1f78ad'];
  function sym3(k, m, r, d) { k.slab(symPts(m >> 2, r), d, 0.09, TINT[m & 3], DK[m & 3], 3); }
  function panel3(K, S, C, i, q) {
    var o = openT[i] || 0, want = q ? 1 : 0, x = q ? q.x : C.panels[i][0], y = C.panels[i][1], k, sel = q && q.ok, show = S.g && S.g.st === 'show'; o += (want - o) * Math.min(1, K.dt * 16); if (Math.abs(want - o) < 0.02) o = want; openT[i] = o;
    K.rod([x, 4, 0.14], [x, -3, 0.14], 0.07, '#a98be0', NO);
    if (o > 0.5 && q) { k = kit(K, x, y, 0, 1, 1, 0, (o - 1) * Math.PI); k.box(0, 0, 0.06, 2.72, 2.04, 0.16, sel ? '#35d07f' : '#c9c8d4'); k.box(0, 0, -0.01, sel ? 2.44 : 2.6, sel ? 1.78 : 1.92, 0.1, sel ? '#b9f0cf' : show ? '#8a8b98' : '#f1f0ea', NO); if (show && !sel) K.ctx.globalAlpha = 0.45; sym3(k, q.m, 0.7, -0.17); K.ctx.globalAlpha = 1; }
    else { k = kit(K, x, y, 0, 1, 1, 0, o * Math.PI); k.box(0, 0, 0.06, 2.72, 2.04, 0.16, '#5f3a96'); k.box(0, 0, -0.01, 2.36, 1.7, 0.1, '#7a4fb5'); var lb = K.label('?', '#ffce1f', INK), X = kit(K, 0, 0, 0, 1, 1, 0, o * Math.PI); K.pic(lb, k.at(0, 0, -0.09), 1.5 * lb.width / 96, 1.5, { x: X.at(1, 0, 0), y: [0, 1, 0] }); }
  }
  function txt3(K, t, u, v, z, h, col, line) { var lb = K.label(t, col, line), k = W(z) * h * 1.33; K.pic(lb, at3(u, v, z), k * lb.width / 96, k, { x: [1, 0, 0], y: [0, 1, 0] }); }
  function sign3(K, S) {
    var g = S.g, z = -1.9, v = 2.42, wait = !g || g.st === 'wait', on = !wait, p = at3(0, 0, z); wb(K, -4.62, v + 0.66, 4.62, v - 0.66, z, 0.3, on ? '#ffce1f' : '#a8241c'); wb(K, -4.45, v + 0.52, 4.45, v - 0.52, z - 0.08, 0.1, on ? '#fff' : '#f0443a', { stroke: null });
    z -= 0.12; if (!g) txt3(K, 'ESPERE O SINAL', 0, v, z, 0.62, '#fff', INK); else if (wait) txt3(K, 'ESPERE' + ['', '.', '..', '...'][Math.floor(K.time * 3) % 4], 0, v, z, 0.74, '#fff', INK);
    else if (g.m === 'dif') txt3(K, 'ACERTE O DIFERENTE', 0, v, z, 0.62, INK); else if (g.m === 'nome') txt3(K, g.t, 0, v, z, 0.66, TINT[g.c], INK); else { txt3(K, 'ACERTE', -1.15, v, z, 0.7, INK); p = at3(1.75, v, z); sym3(kit(K, p[0], p[1], z, 0.95, 1, 0, Math.sin(K.time * 2) * 0.35), g.k, 0.46, -0.12); }
    for (var i = -1; i < 2; i += 2) { p = at3(i * 5.1, v, z); K.box(p[0], p[1] - 0.44, z + 0.25, 0.72, 0.88, 0.3, '#2b2b35'); K.ball(p[0], p[1], z + 0.05, 0.29, i < 0 ? (wait ? '#f0443a' : '#54343a') : wait ? '#23563a' : '#35d07f', { flash: (i < 0) === wait ? 0.15 : 0 }); }
  }
  function gun3(K, S, G, p, i) {
    var x = gunX(S, i), B = at3(x, -4.35, ZC), dx = p.x - x, dy = p.y + 4.35, a = Math.max(-1.05, Math.min(1.05, Math.atan2(dx, Math.max(0.4, dy)))), l = Math.max(2.5, Math.sqrt(dx * dx + dy * dy)), k = kick[p.id] || 0, D = [x + Math.sin(a) * l - B[0], -4.35 + Math.cos(a) * l - B[1], -B[2]], m = Math.sqrt(D[0] * D[0] + D[1] * D[1] + D[2] * D[2]), R, U, n, j, w = W(ZC), fx = x + (S.n > 3 ? 0.98 : 1.06), q, col = K.color(p.id), lb; kick[p.id] = Math.max(0, k - K.dt * 7);
    D = mul(D, 1 / m); n = Math.sqrt(D[0] * D[0] + D[2] * D[2]) || 1; R = [D[2] / n, 0, -D[0] / n]; U = [D[1] * R[2] - D[2] * R[1], D[2] * R[0] - D[0] * R[2], D[0] * R[1] - D[1] * R[0]]; if (U[1] < 0) U = mul(U, -1); B = [B[0] - D[0] * k * 0.22, B[1] - D[1] * k * 0.22, B[2] - D[2] * k * 0.22];
    function g(t, h, s) { return [B[0] + D[0] * t + U[0] * h + R[0] * (s || 0), B[1] + D[1] * t + U[1] * h + R[1] * (s || 0), B[2] + D[2] * t + U[2] * h + R[2] * (s || 0)]; }
    K.solid('box', g(0.12, -0.06), mul(R, 0.25), mul(D, 1.15), mul(U, 0.24), '#8f5a2a'); K.solid('box', g(0.75, -0.09), mul(R, 0.18), mul(D, 0.5), mul(U, 0.14), '#b9713a'); K.rod(g(0.4, 0.08), g(1.75, 0.08), 0.1, '#c9ccd6', { top: '#8d92a3' }); K.rod(g(1.62, 0.08), g(1.84, 0.08), 0.135, '#8d92a3', { top: INK }); K.rod(g(0.5, 0.08), g(0.72, 0.08), 0.145, col); K.rod(g(1.1, 0.08), g(1.16, 0.08), 0.115, col, NO);
    K.solid('box', g(1.7, 0.25), mul(R, 0.04), mul(D, 0.08), mul(U, 0.1), '#ffce1f'); p.mz = g(1.85, 0.08);
    q = at3(fx, -4.02, ZC - 0.5); w = W(ZC - 0.5) * 0.72; K.rbox(q[0], q[1], q[2], w, w, 0.06, 0, col); K.pic(K.faceCanvas(p.id), [q[0], q[1], q[2] - 0.035], w * 0.94, w * 0.94, { x: [1, 0, 0], y: [0, 1, 0] });
    if (S.lv === 'pratos') for (j = 0; j < p.am; j++) { q = at3(x + (S.n > 3 ? 1.55 : 1.65) + (j % 4) * 0.27, 0, ZC - 0.3 + (j < 4 ? 0.3 : 0)); K.cyl(q[0], -2.39, q[2], 0.07, 0.2, '#d9a066', '#f0c48f'); }
    else if (p.c >= 2) txt3(K, p.c >= 10 ? '×3' : p.c >= 5 ? '×2' : p.c + '', x + (S.n > 3 ? 1.78 : 1.9), -4.02, ZC - 0.5, p.c >= 5 ? 0.62 : 0.46, p.c >= 5 ? '#ffce1f' : '#fff', INK);
  }
  // ---------- cenários ----------
  function counter3(K, top, face, dark) { K.box(0, -2.49, -5.35, 12, 0.1, 0.74, top); K.box(0, -4, -5.3, 11.8, 1.51, 0.6, face); for (var i = 0; i < 12; i++) K.box(-5.5 + i, -4, -5.63, 0.5, 1.46, 0.04, dark, { stroke: null }); }
  function rays3(K, a, b, y, z) { var i, p, q; K.poly([[-12, -7, z], [12, -7, z], [12, 9, z], [-12, 9, z]], a); for (i = 0; i < 24; i += 2) { p = i * Math.PI / 12; q = p + Math.PI / 12; K.poly([[0, y, z - 0.02], [Math.cos(p) * 12, y + Math.sin(p) * 12, z - 0.02], [Math.cos(q) * 12, y + Math.sin(q) * 12, z - 0.02]], b); } }
  function awning3(K, a, b) {
    var i, j, p, z = -1.5, s = W(z), t; for (i = 0; i < 16; i++) { p = [[(-8 + i) * s, 5.6, z], [(-7 + i) * s, 5.6, z]]; t = Math.sin(K.time * 1.6 + i * 0.7) * 0.06; for (j = 0; j <= 8; j++) p.push([(-7.5 + i + Math.cos(j * Math.PI / 8) * 0.5) * s, (3.2 - Math.sin(j * Math.PI / 8) * 0.5) * s, z + Math.sin(j * Math.PI / 8) * t]); chip(K, p, 0.12, i % 2 ? a : b, '#8a8290', 3); }
  }
  function booth3(K, a, b, wall, floor, dark, G) {   // barraca: fundo, paredes de ripas, chão de tábua
    var i, s; G = G || GY; rays3(K, wall[0], wall[1], 0.5, 4); K.poly([[-9, G, -5], [9, G, -5], [9, G, 4], [-9, G, 4]], floor, INK, 3); for (i = 1; i < 9; i++) K.line([-8.4, G + 0.01, 4 - i], [8.4, G + 0.01, 4 - i], dark, 0.05);
    K.poly([[-8.3, 2.6, 3.97], [8.3, 2.6, 3.97], [8.3, 5, 3.97], [-8.3, 5, 3.97]], 'rgba(15,15,20,.2)');
    for (s = -1; s < 2; s += 2) { for (i = 0; i < 4; i++) K.box(s * 8.5, G, 3.6 - i * 0.8, 0.4, 8.5, 0.8, i % 2 ? a : b); K.cyl(s * 8.35, G, 0.55, 0.2, 8.5, a); }
  }
  var WAVE = [['#d98a45', '#a5612d'], ['#3db4f2', '#1f86c4'], ['#35d07f', '#1f9a58']];
  function wave3(K, j, w, z, off, hi, col, dark) {   // onda ou capim: chapa grossa que anda
    var p = [], x, i, q; for (i = 0; i <= 72; i++) { x = -9 + i * 0.25; q = ((x + off) % 1 + 1) % 1; p.push([x, w + (j === 1 ? Math.abs(Math.sin((x + off) * Math.PI)) * -0.18 + 0.02 : (1 - Math.abs(q * 2 - 1)) * 0.28 - 0.2) + hi, z]); } p.push([9, w - 1.05, z], [-9, w - 1.05, z]); chip(K, p, 0.14, col, dark, 3);
  }
  var SC3 = {
    parque: function (K, S, C) {
      var i, j, w, x, off; booth3(K, '#d8322a', '#f7f2e6', ['#ffd84d', '#ffc61a'], '#c9803f', '#8f5a2a');
      for (j = 0; j < 3; j++) { w = C.rows[j]; K.poly([[-8.3, w - 1.0, 3.95], [8.3, w - 1.0, 3.95], [8.3, w - 1.5, 3.95], [-8.3, w - 1.5, 3.95]], 'rgba(15,15,20,.14)'); }
      w = C.rows[0]; K.box(0, w - 0.56, 0.55, 17, 0.12, 1.5, '#b9713a', { top: '#e3a262' }); wb(K, -8.9, w - 0.42, 8.9, w - 1.3, -0.5, 0.16, '#d98a45'); for (i = 0; i < 9; i++) { x = (-8 + i * 2) * 0.96; K.box(x, (w - 1.22) * 0.96, -0.53, 0.1, 0.74, 0.04, '#a5612d', { stroke: null }); K.ball(x + 0.96, (w - 0.86) * 0.96, -0.53, 0.13, i % 2 ? '#ffce1f' : '#fff'); }
      for (j = 1; j < 3; j++) { w = C.rows[j]; off = (j === 1 ? 1 : -1) * K.time * 0.5; wave3(K, j, w - 0.12, 0.5, -off * 0.7 + 0.4, 0.02, WAVE[j][1], j === 1 ? '#17659a' : '#15703f'); wave3(K, j, w - 0.2, -0.5, off, 0, WAVE[j][0], WAVE[j][1]); for (i = 0; i < 17; i++) { x = -8.5 + i + ((-off % 1) + 1) % 1; if (j === 1) K.path([[x - 0.25, w - 0.5, -0.53], [x - 0.1, w - 0.58, -0.53], [x + 0.1, w - 0.58, -0.53], [x + 0.25, w - 0.5, -0.53]], '#bfe8ff', 0.06); else K.line([x - 0.15, w - 0.66, -0.53], [x + 0.15, w - 0.66, -0.53], '#1f9a58', 0.07); } }
      awning3(K, '#f0443a', '#fff'); K.line([-8, 2.5, -1], [8, 2.5, -1], INK, 0.03); for (i = 0; i < 9; i++) K.ball((-7.2 + i * 1.8) * 0.93, 2.36, -1, 0.1, (Math.floor(K.time * 2) + i) % 2 ? '#ffce1f' : '#fff', { flash: 0.1 });
      counter3(K, '#fff', '#f0443a', '#fff');
    },
    pratos: function (K) {
      var i, x, z, s, p, M = [[-6, 0.1, 3], [-2.2, 0.6, 3.6], [2.4, -0.1, 3.1], [6.6, 0.2, 3], [0.4, -0.3, 2.4], [-8.6, -0.2, 2.6]];
      K.sky('#6fc6fb', '#d3f1ff'); p = at3(5.6, 2.5, 60); K.solid('ball', p, [0.85 * W(60), 0, 0], [0, 0.85 * W(60), 0], [0, 0, 1], '#ffce1f', { flat: true });
      for (i = 0; i < 3; i++) { p = at3([-5.6, -0.6, 2.6][i] + Math.sin(K.time * 0.05 + i) * 0.5, [2.1, 2.75, 1.3][i], 40); K.cloud(p[0], p[1], 40, [1.15, 0.8, 0.95][i]); }
      for (i = 0; i < 6; i++) { z = 32 + i % 3 * 2; p = at3(M[i][0], M[i][1], z); s = M[i][2] * W(z); K.cone([p[0], -3.2, z], p, s, i % 2 ? '#5fae8b' : '#74c4a0'); K.cone([p[0], p[1] - (p[1] + 3.2) * 0.26, z], [p[0], p[1] + 0.03, z], s * 0.27, '#fff'); }
      for (i = 0; i < 9; i++) { z = 30 - i * (4.4 - i * 0.12); K.poly([[-40, GY, z], [40, GY, z], [40, GY, i === 8 ? -5 : z - 4.4 + i * 0.12], [-40, GY, i === 8 ? -5 : z - 4.4 + i * 0.12]], i % 2 ? '#5cc46b' : '#4db35d'); }
      for (i = 0; i < 14; i++) { x = -7.9 + i * 1.2 + (i % 3) * 0.2; if (Math.abs(x) < 1.6) continue; z = 9 + (i * 5 % 4) * 4; p = at3(x, 0, z); K.pine(p[0], GY, z, (0.5 + (i * 7 % 5) * 0.08) * 0.62 * W(z), i % 2 ? '#2f8f5b' : '#257a4c'); }
      for (i = -7; i < 8; i++) { if (i === 0) continue; K.box(i * 1.3, GY, 4.5, 0.14, 0.7, 0.14, '#f7f2e6'); } K.box(-5.4, GY + 0.42, 4.5, 8.6, 0.12, 0.08, '#f7f2e6'); K.box(5.4, GY + 0.42, 4.5, 8.6, 0.12, 0.08, '#f7f2e6');
      for (i = -1; i < 2; i += 2) { x = i * 7.3; K.box(x, GY, 1.7, 1.6, 0.95, 1.5, '#d98a45'); K.box(x, GY + 0.38, 0.93, 0.9, 0.34, 0.06, INK); slab(K, [[x - 1, GY + 0.95, 0.8], [x, GY + 1.72, 0.8], [x + 1, GY + 0.95, 0.8]], [0, 0, 1.8], '#f0443a', '#c22f26', 3); K.tube([x, GY + 1.7, 0.9], [x, GY + 2.3, 0.9], 0.03, '#fff'); K.poly([[x, GY + 2.3, 0.9], [x + 0.5, GY + 2.15 + Math.sin(K.time * 4) * 0.04, 0.9], [x, GY + 2, 0.9]], '#ffce1f', INK, 2); }
      for (i = 0; i < 9; i++) { x = -7 + i * 1.75; K.egg(x, GY + 0.06, -0.6 - i % 3 * 0.8, 0.22, 0.16, 0.16, '#3f9f50'); K.ball(x + 0.1, GY + 0.22, -0.75 - i % 3 * 0.8, 0.06, i % 2 ? '#ff7ac0' : '#fff'); }
      counter3(K, '#d98a45', '#8f5a2a', '#7c4519');
    },
    faroeste: function (K, S, C) {
      var i, j, q, p, z = -0.55, k = W(z), sp2, v, a, WD = '#b9713a', LN = '#96552a', no = { stroke: null }, X = 6.35;
      K.sky('#ff8a45', '#ffd08a'); p = at3(-6.9, 1.9, 60); K.solid('ball', p, [0.85 * W(60), 0, 0], [0, 0.85 * W(60), 0], [0, 0, 1], '#ffe37a', { flat: true });
      for (i = 0; i < 5; i++) { p = at3([-7.5, 7.5, -9.6, 9.4, -6.6][i], 0, 15 + i); a = [2.7, 2.9, 2, 2.2, 1.2][i]; K.solid('wedge', [p[0], GY + a * 0.9, 15 + i], [2.4, 0, 0], [0, a * 1.8, 0], [0, 0, 2], i % 2 ? '#c65b34' : '#d86a3e'); K.box(p[0], GY + a * 1.8, 15 + i, 1.95, 0.3, 1.7, '#e88654'); }
      K.poly([[-40, GY, -5], [40, GY, -5], [40, GY, 24], [-40, GY, 24]], '#e9bd7a', INK, 3); for (i = 0; i < 12; i++) K.line([-5.6 + i, GY + 0.01, -3.2 + i % 3 * 0.6], [-5.1 + i, GY + 0.01, -3.2 + i % 3 * 0.6], '#cf9f58', 0.07);
      K.poly([at3(-X, 3.2, 1.6), at3(X, 3.2, 1.6), at3(X, -2.6, 1.6), at3(-X, -2.6, 1.6)], '#3a2130');
      // parede de tábuas com buracos de verdade
      function wall(a0, b0, a1, b1) { var y; wb(K, a0, b0, a1, b1, z, 0.16, WD, no); for (y = Math.floor(b0 / 0.3) * 0.3; y > b1; y -= 0.3) K.line([a0 * k, y * k, z - 0.01], [a1 * k, y * k, z - 0.01], LN, 0.03); }
      wall(-X, 3.0, X, 2.22); wall(-X, 0.54, X, -0.73); sp2 = [-X, -5.55, -3.85, -2.45, -0.75, 0.75, 2.45, 3.85, 5.55, X]; for (i = 0; i < 10; i += 2) wall(sp2[i], 2.22, sp2[i + 1], 0.54);
      sp2 = [-X, -5.55, -3.85, -1.05, 1.05, 3.85, 5.55, X]; for (i = 0; i < 8; i += 2) wall(sp2[i], -0.73, sp2[i + 1], -2.41); wall(-X, -2.41, -1.05, -2.9); wall(1.05, -2.41, X, -2.9); K.rod(at3(-X, 3, z), at3(-X, -2.75, z), 0.09, '#7c4519'); K.rod(at3(X, 3, z), at3(X, -2.75, z), 0.09, '#7c4519');
      for (i = 0; i < 7; i++) {
        q = win(i, C); a = q[0]; v = -q[1]; p = a + q[2]; j = v - q[3];
        K.poly([at3(a - 0.1, v + 0.1, 1.2), at3(a + q[2] * 0.36, v + 0.1, 1.2), at3(a - 0.1, v - q[3] * 0.6, 1.2)], '#f0443a', INK, 2); K.poly([at3(p + 0.1, v + 0.1, 1.2), at3(p - q[2] * 0.36, v + 0.1, 1.2), at3(p + 0.1, v - q[3] * 0.6, 1.2)], '#f0443a', INK, 2);
        wb(K, a - 0.14, v + 0.14, p + 0.14, v, z - 0.1, 0.2, '#f1f0ea'); wb(K, a - 0.14, v, a, j, z - 0.1, 0.2, '#f1f0ea'); wb(K, p, v, p + 0.14, j, z - 0.1, 0.2, '#f1f0ea');
        if (i !== 5) wb(K, a - 0.25, j + 0.04, p + 0.25, j - 0.2, z - 0.35, 0.45, '#f1f0ea'); else for (q = -1; q < 2; q += 2) { wb(K, q < 0 ? a : 0.03, v - 1.18, q < 0 ? -0.03 : p, j, z - 0.12, 0.1, '#d98a45'); for (sp2 = 0; sp2 < 3; sp2++) wb(K, q * 0.54 - 0.36, v - 1.3 - sp2 * 0.22, q * 0.54 + 0.36, v - 1.38 - sp2 * 0.22, z - 0.18, 0.06, '#7c4519', no); }
      }
      slab(K, [at3(-3, 3.2, -0.8), at3(-2.6, 3.75, -0.8), at3(2.6, 3.75, -0.8), at3(3, 3.2, -0.8)], [0, 0, 0.3], '#8f5226', '#6b3a14', 3); wb(K, -6.7, 3.26, 6.7, 2.95, -1, 0.5, '#7c4519'); wb(K, -2.45, 3.46, 2.45, 2.5, -1.25, 0.2, '#ffce1f'); txt3(K, 'SALOON', 0, 2.96, -1.28, 0.72, INK);
      wb(K, -6.7, -0.18, 6.7, -0.46, -1.7, 1.1, '#7c4519', { top: '#96552a' }); for (i = 0; i < 5; i++) if (i !== 2) { p = at3(-6.23 + i * 3.1, 0, -1.5); K.box(p[0], GY, -1.5, 0.2, -GY - 0.42, 0.2, '#7c4519'); K.box(p[0], GY, -1.5, 0.34, 0.16, 0.34, '#5b3417'); }
      for (i = 0; i < 2; i++) { p = at3(C.cans[i][0], C.cans[i][1] - 0.36, -2.5); k = W(-2.5); a = p[1] - GY; K.cyl(p[0], GY, -2.5, 0.43 * k, a, '#a5612d', '#7c4519'); K.cyl(p[0], GY + a * 0.66, -2.5, 0.46 * k, 0.1, '#5b5f70'); K.cyl(p[0], GY + a * 0.16, -2.5, 0.46 * k, 0.1, '#5b5f70'); }
      for (i = -1; i < 2; i += 2) { p = at3(i * 7.25, 0, -1); a = p[0]; z = -1; v = { top: '#2f8f5b' }; K.tube([a, GY, z], [a, GY + 0.42, z], 0.33, '#2f8f5b'); K.tube([a, GY - 0.1, z], [a - 0.5, GY + 0.05, z], 0.15, '#2f8f5b'); K.tube([a - 0.5, GY + 0.08, z], [a - 0.5, GY + 0.5, z], 0.15, '#2f8f5b'); K.tube([a + 0.2, GY + 0.1, z], [a + 0.5, GY + 0.16, z], 0.15, '#2f8f5b'); K.tube([a + 0.5, GY + 0.18, z], [a + 0.5, GY + 0.56, z], 0.15, '#2f8f5b'); for (j = 0; j < 6; j++) K.cone([a - 0.2 + j % 3 * 0.2, GY + 0.1 + Math.floor(j / 3) * 0.3, z - 0.29], [a - 0.24 + j % 3 * 0.24, GY + 0.1 + Math.floor(j / 3) * 0.3, z - 0.44], 0.03, '#fff', NO); }
      counter3(K, '#d98a45', '#8f5a2a', '#7c4519');
    },
    reflexo: function (K, S, C) {
      var i, b; booth3(K, '#7a4fb5', '#ffce1f', ['#4a2f86', '#553799'], '#3a2470', '#2b1b57', -3.35); wb(K, -7.7, 1.7, 7.7, -3.3, 1.5, 0.3, '#ffce1f'); wb(K, -7.5, 1.55, 7.5, -3.3, 1.4, 0.3, '#2b1b57');
      for (i = 0; i < 15; i++) { b = (Math.floor(K.time * 3) + i) % 2; K.ball((-7.1 + i * 1.014) * 1.1, 1.62 * 1.1, 1.35, 0.14, b ? '#ffce1f' : '#fff', { flash: b ? 0.25 : 0 }); if (i < 4) { K.ball(-7.6 * 1.1, (1 - i * 1.05) * 1.1, 1.35, 0.14, b ? '#fff' : '#ffce1f'); K.ball(7.6 * 1.1, (1 - i * 1.05) * 1.1, 1.35, 0.14, b ? '#fff' : '#ffce1f'); } }
      awning3(K, '#7a4fb5', '#ffce1f'); counter3(K, '#ffce1f', '#7a4fb5', '#5f3a96');
    },
  };
  function draw3(K, S, G, C) {
    var i, j, q, w, z, p, t; i = C.lv + K.W; if (key3 !== i) { key3 = i; shots = []; falls = []; squirts = []; marks = []; openT = {}; }
    SC3[C.lv](K, S, C);
    for (i = 0; i < S.T.length; i++) { q = S.T[i]; if (C.lv === 'reflexo') break; target3(K, S, q, q.k === 'chefe' ? -2.9 : q.k === 'lata' ? -2.5 : 0); }
    if (C.lv === 'reflexo') { for (i = 0; i < 8; i++) panel3(K, S, C, i, S.T[i]); if (S.st !== 'end') sign3(K, S); }
    for (i = falls.length - 1; i >= 0; i--) { q = falls[i]; q.t += K.dt; q.vy -= 13 * K.dt; q.x += q.vx * K.dt; q.y += q.vy * K.dt; q.r += q.vr * K.dt; if (q.y < -5.6 || q.t > 2) { falls.splice(i, 1); continue; } z = Math.max(-3.5, -0.9 - q.t * 3) - (q.k === 'chefe' ? 1.5 : 0); p = at3(q.x, q.y, z); if (T3[q.k]) T3[q.k](kit(K, p[0], p[1], z, W(z) * (q.k === 'chefe' ? 1.75 : 1), 1, q.r, q.r * 0.6), K, 0); }
    for (i = marks.length - 1; i >= 0; i--) { q = marks[i]; q.t += K.dt; if (q.t > 1.6) { marks.splice(i, 1); continue; } z = C.lv === 'parque' ? 3.9 : C.lv === 'faroeste' ? -0.62 : -0.1; p = at3(q.x, q.y, z); w = 0.09 * W(z); K.solid('dot', p, [w, 0, 0], [0, w, 0], [0, 0, 0.03], INK, NO); }
    counterGuns(K, S, G);
    for (i = shots.length - 1; i >= 0; i--) { q = shots[i]; q.t += K.dt / 0.11; if (q.t >= 1) { shots.splice(i, 1); continue; } w = q.t; p = q.p0 || (q.p0 = near(S, q)); T3.rolha(kit(K, p[0] + (q.x - p[0]) * w, p[1] + (q.y - p[1]) * w, p[2] * (1 - w), 0.7, 1, w * 9, w * 5)); }
    for (i = squirts.length - 1; i >= 0; i--) { q = squirts[i]; q.t += K.dt / 0.45; if (q.t >= 1) { squirts.splice(i, 1); continue; } p = at3(q.x1, q.y1, ZC); for (j = 0; j < 7; j++) { w = q.t * 1.3 - j * 0.05; if (w > 0 && w < 1) { t = (0.26 - j * 0.025) * (1 - w * 0.35); K.ball(q.x + (p[0] - q.x) * w, q.y + (p[1] - q.y) * w + Math.sin(w * Math.PI) * 1.2, ZC * w, t, '#3db4f2'); } } }
  }
  function counterGuns(K, S, G) { for (var i = 0; i < S.ps.length; i++) gun3(K, S, G, S.ps[i], i); }
  function near(S, q) { var i, b = null, d, m = 9; for (i = 0; i < S.ps.length; i++) { d = Math.abs(gunX(S, i) - q.x0); if (d < m && S.ps[i].mz) { m = d; b = S.ps[i].mz; } } return b || at3(q.x0, q.y0, ZC); }
  function over3(K, S) {   // letreiros e medidores por cima do 3D
    var c = K.ctx, i, q, x, y, r; if (S.lv === 'pratos' && S.wv && S.st === 'play') K.tag('LEVA ' + S.wv + ' DE ' + S.wn, K.W * 0.985, K.H * 0.055, K.H * 0.036, '#ffce1f', 'right');
    for (i = 0; S.T && i < S.T.length; i++) {
      q = S.T[i]; if (q.k === 'chefe') K.meter(K.ux(q.x - 1.1), K.uy(q.y + 1.78), K.u * 2.2, K.u * 0.24, q.hp, '#f0443a');
      if (q.tg !== undefined && (q.a === undefined || q.a > 0.5)) { x = K.ux(q.x + (q.x > 6 ? -0.62 : 0.62)); y = K.uy(q.y + 0.42); r = K.u * 0.34; circle(c, x, y, r * 1.25, '#fff', 3); c.beginPath(); c.moveTo(x, y); c.arc(x, y, r * 1.25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * q.f); c.closePath(); paint(c, '#3db4f2', 0); circle(c, x, y, r * 0.94, K.color(q.tg), 3); c.drawImage(K.faceCanvas(q.tg), x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); }
    }
  }
  var prevX = {}, face = {};
  var game = {
    title: 'Tiro ao alvo', color: '#f0443a', bg: '#ffd84d', lerp: ['x', 'y', 's', 'a', 'f'], angles: [], snap: 3,
    draw: function (K, S, G, C) {
      var c = K.ctx, i, q, w, j; if (!C) { rect(c, 0, 0, K.W, K.H, '#ffd84d'); return; }
      if (!K.three) { build(K, C); c.drawImage(bg.back, 0, 0); }
      for (i = 0; i < S.T.length; i++) { q = S.T[i]; if (prevX[q.id] !== undefined && Math.abs(q.x - prevX[q.id]) > 0.004) face[q.id] = q.x < prevX[q.id] ? -1 : 1; prevX[q.id] = q.x; } S.dir = face; if (Math.random() < 0.002) { prevX = {}; }
      if (K.three) { draw3(K, S, G, C); return; }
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
      var i, p; if (K.three) over3(K, S); if (S.table) { table(K, S, G); return; }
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
