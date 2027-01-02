// TV dos Dardos: a parede é o plano z = 0 (1 unidade = 1/16 da tela com a câmera de longe). O fundo com o alvo é pintado uma
// vez numa tela à parte e só é copiado (a câmera chega perto = a cópia cresce). ES5 (TV antiga).
(function () {
  'use strict';
  var INK = '#0f0f14', PAPER = '#f1f0ea', Y = '#ffce1f', RED = '#f0443a', GREEN = '#35d07f', BLUE = '#3db4f2', CY = -0.3, D = 12, A = Math.PI / 10;
  var bg = null, bgKey = '', sp = {}, spU = 0, ghosts = [], born = {}, prev = '', thrown = -9, flash = [], arm = 150, turnK = '';
  var LEFT = [-7.75, -4.05], RIGHT = [4.05, 7.75], TOP = 2.95;
  var TINT = [RED, BLUE, GREEN, '#ff8a3d', '#ff7ac0', '#a98be0'];

  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); fn(c.getContext('2d'), c.width, c.height); return c; }
  function paint(c, fill, lw, st) { if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = st || INK; c.stroke(); } }
  function rect(c, x, y, w, h, fill, lw, st) { c.beginPath(); c.rect(x, y, w, h); paint(c, fill, lw, st); }
  function circle(c, x, y, r, fill, lw, st) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2); paint(c, fill, lw, st); }
  function shape(c, p, fill, lw, st) { c.beginPath(); for (var i = 0; i < p.length; i += 2) if (i) c.lineTo(p[i], p[i + 1]); else c.moveTo(p[i], p[i + 1]); c.closePath(); paint(c, fill, lw, st); }
  function wedge(c, r0, r1, i, k) { var a = i * A - Math.PI / 2; c.beginPath(); c.arc(0, 0, r1 * k, a - A / 2, a + A / 2); c.arc(0, 0, Math.max(0.001, r0 * k), a + A / 2, a - A / 2, true); c.closePath(); }
  function star(r, k) { var p = [], i, q; for (i = 0; i < 10; i++) { q = i % 2 ? r * k : r; p.push(Math.sin(i * A * 2) * q, -Math.cos(i * A * 2) * q); } return p; }

  // ---------- fundo (em unidades, y para baixo) ----------
  var WALL = { zerar: ['#b9553f', '#a3452f', '#c96a52'], relogio: ['#2f8f7a', '#267a67', '#3aa48d'], criquete: ['#3a62b8', '#3154a2', '#4a74cb'], baloes: ['#ffd95c', '#ffce1f', '#ffe68a'] };
  function wall(c, lv) {
    var w = WALL[lv] || WALL.zerar, x, y, i;
    rect(c, -8, -4.5, 16, 9, w[0]);
    if (lv === 'baloes') { for (i = 0; i < 16; i += 2) rect(c, -8 + i, -4.5, 1, 9, PAPER); }
    else if (lv === 'zerar') { for (y = 0; y < 18; y++) for (x = -1; x < 14; x++) { i = (x * 7 + y * 13) % 5; rect(c, -8 + x * 1.2 + (y % 2 ? 0.6 : 0), -4.5 + y * 0.5, 1.14, 0.44, i === 0 ? w[1] : i === 3 ? w[2] : w[0], 0.03, 'rgba(15,15,20,.28)'); } }
    else if (lv === 'relogio') { for (y = 0; y < 9; y++) for (x = 0; x < 16; x++) rect(c, -8 + x, -4.5 + y, 0.95, 0.95, (x + y) % 2 ? w[0] : w[1]); }
    else { for (x = 0; x < 16; x++) { rect(c, -8 + x, -4.5, 0.94, 9, x % 2 ? w[0] : w[1]); rect(c, -8 + x, -4.5, 0.1, 9, w[2]); } }
    // chão e rodapé
    rect(c, -8.1, 3.72, 16.2, 0.9, '#8a5a34', 0.05); for (x = -8; x < 8; x += 2.3) rect(c, x, 3.72, 0.04, 0.9, 'rgba(15,15,20,.45)'); rect(c, -8.1, 3.55, 16.2, 0.2, '#6b4226', 0.05);
  }
  function chalk(c, x0, x1, y0, y1) {
    rect(c, x0 + 0.1, y0 + 0.12, x1 - x0, y1 - y0, 'rgba(15,15,20,.55)'); rect(c, x0, y0, x1 - x0, y1 - y0, '#c98a4b', 0.07); rect(c, x0 + 0.16, y0 + 0.16, x1 - x0 - 0.32, y1 - y0 - 0.32, '#22322d', 0.05);
  }
  function bunting(c) { var i, x, y; c.beginPath(); c.moveTo(-8, -3.45); c.quadraticCurveTo(0, -2.75, 8, -3.45); c.lineWidth = 0.05; c.strokeStyle = INK; c.stroke(); for (i = 0; i < 20; i++) { x = -7.7 + i * 0.81; y = -3.45 + 0.35 * (1 - x * x / 64); shape(c, [x - 0.26, y, x + 0.26, y, x, y + 0.5], TINT[i % 6], 0.05); } }
  function board(c, C) {
    var i, R = C.R, d; c.save(); c.translate(0, -CY);
    circle(c, 0.14, 0.18, 3.62, 'rgba(15,15,20,.5)'); circle(c, 0, 0, 3.62, '#23232e', 0.08); circle(c, 0, 0, 3.5, null, 0.05, '#4a4a5c');
    for (i = 0; i < 20; i++) {
      d = i % 2 === 0; wedge(c, R.b1, R.d1, i, 1); paint(c, d ? '#20202a' : '#f3e6c4', 0.035);
      wedge(c, R.d0, R.d1, i, 1); paint(c, d ? RED : '#1f9d5b', 0.035); wedge(c, R.t0, R.t1, i, 1); paint(c, d ? RED : '#1f9d5b', 0.035);
      wedge(c, R.b1, R.d1, i, 1); paint(c, null, 0.03, '#b9bcc6');
    }
    circle(c, 0, 0, R.d1, null, 0.05, '#d5d7de'); circle(c, 0, 0, R.d0, null, 0.03, '#d5d7de'); circle(c, 0, 0, R.t0, null, 0.03, '#d5d7de'); circle(c, 0, 0, R.t1, null, 0.03, '#d5d7de');
    circle(c, 0, 0, R.b1, '#1f9d5b', 0.05); circle(c, 0, 0, R.b2, RED, 0.05);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
    for (i = 0; i < 20; i++) { c.save(); c.translate(Math.sin(i * A) * 3.29, -Math.cos(i * A) * 3.29); c.scale(0.01, 0.01); c.font = '900 42px Archivo, sans-serif'; c.fillText(String(C.order[i]), 0, 3); c.restore(); }
    c.restore();
  }
  function lamp(c, x) { rect(c, x - 0.03, -4.5, 0.06, 0.95, INK); shape(c, [x - 0.2, -3.6, x + 0.2, -3.6, x + 0.55, -3.2, x - 0.55, -3.2], Y, 0.05); }
  function build(K, C) {
    var W = K.W, H = K.H, u = K.u, key = C.lv + W; if (bg && bgKey === key) return; bgKey = key;
    bg = mk(W, H, function (c) {
      c.translate(W / 2, H / 2); c.scale(u, u); wall(c, C.lv);
      if (C.lv === 'baloes') { rect(c, -4.0 + 0.12, -3.2 + 0.14, 8.0, 6.65, 'rgba(15,15,20,.5)'); rect(c, -4.0, -3.2, 8.0, 6.65, '#7a4fb5', 0.09); rect(c, -3.82, -3.02, 7.64, 6.29, '#4b2f86', 0.05); for (var i = 0; i < 40; i++) circle(c, -3.6 + (i % 8) * 1.03, -2.7 + Math.floor(i / 8) * 1.42, 0.06, 'rgba(255,255,255,.16)'); bunting(c); }
      else { lamp(c, -4.0); lamp(c, 4.0); shape(c, [-4.5, -3.2, -3.5, -3.2, -0.4, 3.5, -5.6, 3.5], 'rgba(255,240,170,.10)'); shape(c, [4.5, -3.2, 3.5, -3.2, 0.4, 3.5, 5.6, 3.5], 'rgba(255,240,170,.10)'); board(c, C); }
      chalk(c, LEFT[0], LEFT[1], -TOP, 3.2); chalk(c, RIGHT[0], RIGHT[1], -TOP, 0.35);
    });
  }

  // ---------- na parede, com a câmera ----------
  function T(K, s, x, y, size, col, al, st) { var p = K.p(x, y, 0); K.text(String(s), p.x, p.y, size * p.s, col, al || 'center', st); }
  function R(K, x, y, w, h, fill, lw, st) { var p = K.p(x, y, 0); rect(K.ctx, p.x, p.y, w * p.s, h * p.s, fill, lw ? lw * p.s : 0, st); }   // x,y = canto de cima
  function lit(K, C, g) {   // casa em destaque
    if (K.three) { lit3(K, C, g); return; } if (!g) return; var c = K.ctx, p = K.p(0, CY, 0), i = C.order.indexOf(g[0]), k = 0.5 + 0.5 * Math.sin(K.time * 5), Q = C.R, f = 'rgba(255,206,31,' + (0.4 + k * 0.35).toFixed(2) + ')', lw = (0.06 + k * 0.05) * p.s, q;
    c.save(); c.translate(p.x, p.y);
    if (g[0] === 25) circle(c, 0, 0, (g[1] === 2 ? Q.b2 : Q.b1) * p.s, f, lw, Y);
    else if (!g[1]) { wedge(c, Q.b1, Q.d1, i, p.s); paint(c, f, lw, Y); }
    else if (g[1] === 1) { wedge(c, Q.t1, Q.d0, i, p.s); paint(c, f, lw, Y); wedge(c, Q.b1, Q.t0, i, p.s); paint(c, f, lw, Y); }
    else { q = g[1] === 3 ? [Q.t0, Q.t1] : [Q.d0, Q.d1]; wedge(c, q[0], q[1], i, p.s); paint(c, f, lw, Y); }
    if (i >= 0) { c.beginPath(); c.arc(Math.sin(i * A) * 3.29 * p.s, -Math.cos(i * A) * 3.29 * p.s, 0.3 * p.s, 0, Math.PI * 2); paint(c, Y, 0.05 * p.s); }
    c.restore(); if (i >= 0) T(K, g[0], Math.sin(i * A) * 3.29, CY + Math.cos(i * A) * 3.29 - 0.02, 0.44, INK);
  }
  // dardo: ponta e rabo no mundo
  function dart(K, a, b, slot) {
    if (K.three) { dart3(K, a, b, slot); return; }
    var c = K.ctx, p = K.p(a[0], a[1], a[2]), q = K.p(b[0], b[1], b[2]), dx = q.x - p.x, dy = q.y - p.y, m = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / m, uy = dy / m, w = q.s * 0.2, col = K.color(slot), lw = Math.max(2, q.s * 0.035);
    function at(t, n) { return [p.x + dx * t - uy * n, p.y + dy * t + ux * n]; }
    function seg(t0, t1, wd, f) { var e = at(t0, 0), g = at(t1, 0); c.lineCap = 'round'; c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(g[0], g[1]); c.lineWidth = wd + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = wd; c.strokeStyle = f; c.stroke(); }
    function quad(l, f) { var i, v = []; for (i = 0; i < l.length; i++) { v.push(l[i][0], l[i][1]); } shape(c, v, f, lw); }
    seg(0, 0.2, q.s * 0.012, '#d5d7de'); seg(0.22, 0.52, q.s * 0.075, '#c8ccd6'); seg(0.52, 0.75, q.s * 0.03, INK);
    quad([at(0.64, 0), at(0.78, w), at(1.1, w), at(1.0, 0)], col); quad([at(0.64, 0), at(0.78, -w), at(1.1, -w), at(1.0, 0)], '#fff');
  }
  function stuck(K, d, slot, wob) { var s = Math.sin(wob * 45) * Math.exp(-wob * 9) * 0.22; dart(K, [d[0], d[1] + CY, 0], [d[0] + 0.28 + s * 0.4, d[1] + CY - 0.62 + s, -0.9], slot); }

  // ---------- balões ----------
  var RAD = { '1': 0.54, '2': 0.48, '3': 0.42, o: 0.4, s: 0.5, b: 0.45 }, NAME = { '1': '1', '2': '2', '3': '3', o: '5' };
  function spot(i, t) { var c = i % 7, r = Math.floor(i / 7); return [(c - 3) * 1.09 + (r % 2 ? 0.16 : -0.16) + Math.sin(t * 1.1 + i * 1.7) * 0.09, 2.35 - r * 1.5 + Math.sin(t * 1.5 + i * 2.3) * 0.08]; }
  function sprite(K, b, i) {
    var col = b === 'o' ? Y : b === 's' ? '#fff' : b === 'b' ? '#23232e' : TINT[(i * 5 + Math.floor(i / 7)) % 6], k = b + col; if (spU !== K.u) { sp = {}; spU = K.u; } if (sp[k]) return sp[k];
    var u = K.u * 1.25, r = RAD[b], S = r * 2.9;
    return (sp[k] = mk(S * u, S * u, function (c) {
      c.scale(u, u); c.translate(S / 2, S / 2 - r * 0.1); shape(c, [0, r * 0.95, r * 0.18, r * 1.2, -r * 0.18, r * 1.2], col, 0.05);
      c.save(); c.scale(0.93, 1.04); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.restore(); paint(c, col, 0.07);
      c.save(); c.beginPath(); c.arc(0, 0, r * 0.9, 0, Math.PI * 2); c.clip(); c.beginPath(); c.arc(-r * 0.25, -r * 0.2, r * 1.05, 0, Math.PI * 2, false); c.rect(r * 2, -r * 2, -r * 4, r * 4); c.fillStyle = 'rgba(15,15,20,.16)'; c.fill('evenodd'); c.restore();
      c.save(); c.translate(-r * 0.42, -r * 0.5); c.rotate(-0.7); c.scale(1, 0.5); circle(c, 0, 0, r * 0.2, 'rgba(255,255,255,.75)'); c.restore();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      if (NAME[b]) { c.scale(0.01, 0.01); c.font = '900 ' + Math.round(r * 115) + 'px Archivo, sans-serif'; c.lineJoin = 'round'; c.lineWidth = 11; c.strokeStyle = INK; c.strokeText(NAME[b], 0, 5); c.fillStyle = '#fff'; c.fillText(NAME[b], 0, 5); }
      else if (b === 's') shape(c, star(r * 0.68, 0.45), Y, 0.06);
      else { circle(c, 0, -r * 0.08, r * 0.46, '#fff', 0.04); rect(c, -r * 0.24, r * 0.2, r * 0.48, r * 0.32, '#fff', 0.04); circle(c, -r * 0.18, -r * 0.06, r * 0.13, INK); circle(c, r * 0.18, -r * 0.06, r * 0.13, INK); rect(c, -r * 0.03, r * 0.26, r * 0.06, r * 0.26, INK); }
    }));
  }
  function balloon(K, b, i, x, y, k) { if (K.three) { balloon3(K, b, i, x, y, k); return; } var s = sprite(K, b, i), p = K.p(x, y, 0), w = RAD[b] * 2.9 * p.s * k; K.ctx.drawImage(s, p.x - w / 2, p.y - w / 2 + RAD[b] * 0.1 * p.s, w, w); }
  function panel(K, S) {
    var i, b, q, a, k; if (S.b !== prev) { for (i = 0; i < S.b.length; i++) if (S.b.charAt(i) !== '.' && prev && prev.charAt(i) === '.') born[i] = K.time + (i % 7) * 0.03; prev = S.b; }
    for (i = 0; i < S.b.length; i++) { b = S.b.charAt(i); if (b === '.') continue; q = spot(i, S.t); a = born[i] ? (K.time - born[i]) / 0.35 : 1; if (a <= 0) continue; k = a >= 1 ? 1 : a + Math.sin(a * Math.PI) * 0.25; balloon(K, b, i, q[0], q[1] + CY, k); }
    for (i = ghosts.length - 1; i >= 0; i--) { q = ghosts[i]; if (K.time < q.t) { balloon(K, q.b, q.i, q.x, q.y + CY, 1 + (q.b === 's' ? 0.2 : 0.05) * Math.sin(K.time * 40)); continue; } boom(K, q); ghosts.splice(i, 1); }
  }
  function boom(K, q) {   // o balão acertado já mostra a soma no dardo; os da corrente mostram o deles
    var col = q.b === 'o' ? Y : q.b === 's' ? Y : q.b === 'b' ? '#55556a' : TINT[(q.i * 5 + Math.floor(q.i / 7)) % 6]; K.sfx('pop'); K.burst(q.x, q.y + CY, -0.4, col, q.b === 's' ? 16 : 9, 3.2, 0.5, 0.13, 2); K.ring(q.x, q.y + CY, 0, '#fff', RAD[q.b] * 1.6, 0.25);
    if (q.v && q.c) K.float(q.x, q.y + CY + 0.2, 0, (q.v > 0 ? '+' : '−') + Math.abs(q.v), q.v < 0 ? '#ff8a7f' : q.b === 'o' ? Y : '#fff');
  }

  // ---------- quadros dos lados ----------
  function mark(K, x, y, n, col) { var c = K.ctx, p = K.p(x, y, 0), r = 0.17 * p.s; c.lineCap = 'round'; c.lineWidth = 0.07 * p.s; c.strokeStyle = n >= 3 ? Y : col; if (n >= 1) { c.beginPath(); c.moveTo(p.x - r, p.y + r); c.lineTo(p.x + r, p.y - r); c.stroke(); } if (n >= 2) { c.beginPath(); c.moveTo(p.x - r, p.y - r); c.lineTo(p.x + r, p.y + r); c.stroke(); } if (n >= 3) { c.beginPath(); c.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2); c.stroke(); } }
  function mine(S) { for (var i = 0; i < S.ps.length; i++) if (S.ps[i].id === S.k) return S.ps[i]; return S.ps[0]; }
  function left(K, S, C) {
    var x = (LEFT[0] + LEFT[1]) / 2, p = mine(S), i, j, n, cols, y, dx, h, done;
    if (S.lv === 'zerar') {
      T(K, 'FALTAM', x, 2.35, 0.42, '#cfe3da'); T(K, p.v, x, 1.2, p.v > 99 ? 1.65 : 1.9, S.nt === 'bust' ? '#ff8a7f' : '#fff');
      R(K, LEFT[0] + 0.4, 0.2, 2.9, 0.04, '#cfe3da');
      if (S.tip) { T(K, 'PARA ZERAR', x, -0.25, 0.36, Y); T(K, S.tip, x, -0.95, S.tip.length > 12 ? 0.36 : S.tip.length > 6 ? 0.52 : 0.8, '#fff'); T(K, 'D = dobro, T = triplo', x, -1.65, 0.29, '#9fbab0'); }
      else { T(K, 'BOM ALVO', x, -0.25, 0.36, Y); T(K, '20', x, -0.95, 0.85, '#fff'); T(K, 'no triplo vale 60', x, -1.65, 0.31, '#9fbab0'); }
      T(K, 'Só vale zero exato', x, -2.6, 0.31, '#9fbab0');
    } else if (S.lv === 'relogio') {
      n = C.goal; done = p.v > n; T(K, done ? 'COMPLETO' : 'ACERTE O', x, 2.35, 0.42, '#cfe3da'); T(K, done ? '✓' : p.v, x, 1.25, 1.75, Y); cols = n > 12 ? 5 : n > 7 ? 4 : 4; dx = 3.2 / cols; h = n > 12 ? 0.72 : 0.86;
      for (i = 1; i <= n; i++) { j = i - 1; y = -0.05 - Math.floor(j / cols) * h; j = LEFT[0] + 0.26 + (j % cols + 0.5) * dx; if (i === p.v) R(K, j - 0.34, y + 0.34, 0.68, 0.66, Y, 0.04); T(K, i, j, y - 0.01, n > 12 ? 0.38 : 0.44, i === p.v ? INK : i < p.v ? '#5f8274' : '#fff'); if (i < p.v) R(K, j - 0.28, y + 0.04, 0.56, 0.07, GREEN); }
    } else if (S.lv === 'criquete') {
      n = S.ps.length; dx = n > 2 ? 0.66 : n > 1 ? 1.0 : 1.4; h = C.nums.length > 5 ? 0.68 : 0.86; var x0 = LEFT[0] + 0.72, k;
      for (i = 0; i < n; i++) { k = x0 + 0.62 + dx * (i + (n > 2 ? 0 : 0.25)) + 0.1; if (S.ps[i].id === S.k) R(K, k - 0.32, 2.7, 0.64, 0.62 + C.nums.length * h + 0.2, 'rgba(255,255,255,.13)'); j = K.p(k, 2.38, 0); circle(K.ctx, j.x, j.y, 0.22 * j.s, K.color(S.ps[i].id), 0.05 * j.s); T(K, S.ps[i].id + 1, k, 2.36, 0.27, INK); }
      for (j = 0; j < C.nums.length; j++) { y = 1.6 - j * h; T(K, C.nums[j] === 25 ? 'BULL' : C.nums[j], x0 - 0.02, y, C.nums[j] === 25 ? 0.33 : 0.5, S.g && S.g[0] === C.nums[j] ? Y : '#fff'); R(K, LEFT[0] + 0.3, y - h / 2 + 0.03, 3.1, 0.025, 'rgba(255,255,255,.22)'); for (i = 0; i < n; i++) mark(K, x0 + 0.72 + dx * (i + (n > 2 ? 0 : 0.25)), y, S.ps[i].m[j], '#fff'); }
      T(K, '3 acertos fecham', x, 1.6 - C.nums.length * h - 0.1, 0.31, '#9fbab0');
    } else {
      T(K, S.rd === S.mx ? 'VALE O DOBRO!' : 'QUANTO VALE', x, 2.35, 0.36, Y);
      var L = [['o', '5 pontos'], ['3', '3 pontos'], ['2', '2 pontos'], ['1', '1 ponto'], ['s', 'explode'], ['b', 'tira 3']];
      for (i = 0; i < 6; i++) { y = 1.6 - i * 0.84; if (!K.three) balloon(K, L[i][0], i, LEFT[0] + 0.85, y, 0.34 / RAD[L[i][0]]); T(K, L[i][1], LEFT[0] + 1.45, y, 0.36, '#fff', 'left'); }
    }
  }
  function right(K, S, G) {
    var x = (RIGHT[0] + RIGHT[1]) / 2, i, d, y, t; T(K, 'RODADA ' + S.rd + ' DE ' + S.mx, x, 2.45, 0.36, Y);
    for (i = 0; i < 3; i++) {
      y = 1.8 - i * 0.6; d = S.d[i]; R(K, RIGHT[0] + 0.32, y + 0.24, 0.42, 0.44, d ? K.color(S.k) : 'rgba(255,255,255,.12)', 0.04); T(K, i + 1, RIGHT[0] + 0.53, y, 0.3, d ? INK : '#9fbab0');
      if (d) T(K, d[2], RIGHT[0] + 0.98, y, d[2].length > 8 ? 0.34 : 0.42, d[3] === 2 ? Y : d[3] === 1 ? '#fff' : '#ff8a7f', 'left');
      else if (i === S.n && S.ph === 'aim') { t = Math.floor(K.time * 2) % 2; if (t) R(K, RIGHT[0] + 0.98, y - 0.1, 0.5, 0.07, '#fff'); }
    }
    if (S.lv === 'zerar') T(K, S.nt === 'bust' ? 'ESTOUROU' : 'SOMA ' + S.gain, x, 0.05, 0.42, S.nt === 'bust' ? '#ff8a7f' : '#fff');
    else if (S.lv === 'baloes') T(K, 'SOMA ' + S.gain, x, 0.05, 0.42, '#fff'); else if (S.lv === 'relogio') T(K, S.gain ? 'AVANÇOU ' + S.gain : ' ', x, 0.05, 0.38, '#fff'); else T(K, mine(S).v + (mine(S).v === 1 ? ' PONTO' : ' PONTOS'), x, 0.05, 0.4, '#fff');
  }

  // ---------- mira ----------
  function aim(K, S) {
    var c = K.ctx, p = K.p(S.a[0], S.a[1] + CY, 0), u = p.s, r, i, a, col = K.color(S.k), z, ok; c.save(); c.translate(p.x, p.y);
    if (S.lk && S.rg) {   // toque: o anel fecha; solte no verde
      ok = S.pw >= 0.3 && S.pw <= 0.7; z = function (v) { return (1.25 - v * 1.0) * u; };
      c.beginPath(); c.arc(0, 0, (z(0.3) + z(0.7)) / 2, 0, Math.PI * 2); c.lineWidth = z(0.3) - z(0.7) + 6; c.strokeStyle = INK; c.stroke(); c.lineWidth = z(0.3) - z(0.7); c.strokeStyle = 'rgba(53,208,127,.85)'; c.stroke();
      circle(c, 0, 0, z(S.pw), null, 0.17 * u); circle(c, 0, 0, z(S.pw), null, 0.09 * u, ok ? '#fff' : Y); circle(c, 0, 0, 0.09 * u, '#fff', 0.04 * u); c.restore(); if (ok) K.tag('SOLTE!', p.x, p.y - 1.45 * u, 0.42 * u, GREEN); return;
    }
    r = (S.lk ? 0.3 : 0.46) * u;
    circle(c, 0, 0, r, null, 0.17 * u); circle(c, 0, 0, r, null, 0.09 * u, col);
    for (i = 0; i < 4; i++) { a = i * Math.PI / 2 + (S.lk ? Math.PI / 4 : 0); c.save(); c.rotate(a); rect(c, r * 0.75, -0.045 * u, 0.3 * u, 0.09 * u, S.lk ? Y : '#fff', 0.035 * u); c.restore(); }
    circle(c, 0, 0, 0.075 * u, '#fff', 0.04 * u); c.restore();
    if (S.lk) K.tag('JOGUE!', p.x, p.y - 0.95 * u, 0.36 * u, Y);
  }

  // ---------- 3D (K.three): sala com parede, chão e alvo grosso; a face do alvo fica exatamente em z = 0 ----------
  var g3 = null, FY = -4, ZW = 0.5;
  function bx(b, x0, x1, y0, y1, z0, z1, col, o) { b.solid('box', [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, 0, 0], [0, y1 - y0, 0], [0, 0, z1 - z0], col, o); }
  function pol(r, a, z) { return [Math.sin(a) * r, CY + Math.cos(a) * r, z]; }
  function sector(r0, r1, a0, a1, z, n) { var p = [], i; for (i = 0; i <= n; i++) p.push(pol(r1, a0 + (a1 - a0) * i / n, z)); for (i = n; i >= 0; i--) p.push(pol(r0, a0 + (a1 - a0) * i / n, z)); return p; }
  function ringF(b, r0, r1, a0, a1, z, n, col, l) { for (var i = 0; i < n; i++) b.face(sector(r0, r1, a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n, z, 1), col, { flat: true, layer: l }); }
  function discP(x, y, r, z, n) { var p = [], i; for (i = 0; i < n; i++) p.push([x + Math.sin(i / n * 6.2832) * r, y + Math.cos(i / n * 6.2832) * r, z]); return p; }
  function slate3(b, x0, x1, y0, y1) { var o = { inkK: 0.7 }; bx(b, x0, x1, y1 - 0.16, y1, 0, 0.3, '#c98a4b', o); bx(b, x0, x1, y0, y0 + 0.16, 0, 0.3, '#c98a4b', o); bx(b, x0, x0 + 0.16, y0 + 0.16, y1 - 0.16, 0, 0.3, '#c98a4b', o); bx(b, x1 - 0.16, x1, y0 + 0.16, y1 - 0.16, 0, 0.3, '#c98a4b', o); b.face([[x0 + 0.1, y0 + 0.1, 0.1], [x1 - 0.1, y0 + 0.1, 0.1], [x1 - 0.1, y1 - 0.1, 0.1], [x0 + 0.1, y1 - 0.1, 0.1]], '#22322d', { flat: true }); if (x0 < 0) { bx(b, x1 - 0.95, x1 - 0.6, y0 + 0.17, y0 + 0.23, -0.06, 0.02, '#ffffff', { ink: false }); bx(b, x1 - 1.6, x1 - 1.1, y0 + 0.16, y0 + 0.27, -0.1, 0.04, '#3db4f2', { inkK: 0.5 }); } }
  function room3(b, lv) {
    var w = WALL[lv] || WALL.zerar, x, y, i, no = { ink: false }, B = lv === 'baloes', Z = ZW;
    b.face([[-10, FY, Z + 0.12], [10, FY, Z + 0.12], [10, 6, Z + 0.12], [-10, 6, Z + 0.12]], lv === 'zerar' ? '#7c3527' : lv === 'relogio' ? '#1d5245' : '#22397a', { flat: true });
    if (B) for (i = 0; i < 20; i++) bx(b, -10 + i, -9 + i, FY, 5.5, Z, Z + 0.1, i % 2 ? w[0] : PAPER, no);
    else if (lv === 'zerar') for (y = 0; y < 20; y++) for (x = -1; x < 17; x++) { i = (x * 7 + y * 13) % 5; x = +x; bx(b, -9.6 + x * 1.2 + (y % 2 ? 0.6 : 0), -8.47 + x * 1.2 + (y % 2 ? 0.6 : 0), FY + y * 0.5, FY + y * 0.5 + 0.43, Z - (i === 3 ? 0.05 : 0), Z + 0.12, i === 0 ? w[1] : i === 3 ? w[2] : w[0], no); }
    else if (lv === 'relogio') for (y = 0; y < 10; y++) for (x = 0; x < 20; x++) bx(b, -10 + x, -9.06 + x, FY + y, FY + y + 0.94, Z, Z + 0.1, (x + y) % 2 ? w[0] : w[1], no);
    else for (x = 0; x < 20; x++) { bx(b, -10 + x, -9.08 + x, FY, 5.5, Z, Z + 0.1, x % 2 ? w[0] : w[1], no); bx(b, -10 + x, -9.9 + x, FY, 5.5, Z - 0.04, Z + 0.1, w[2], no); }
    for (i = 0; i < 24; i++) b.face([[-12 + i, FY, Z + 0.1], [-11 + i, FY, Z + 0.1], [-11 + i, FY, -11], [-12 + i, FY, -11]], i % 2 ? '#8a5a34' : '#9a673d');
    bx(b, -10, 10, FY, FY + 0.34, Z - 0.1, Z + 0.1, '#6b4226', { inkK: 0.7 }); bx(b, -10, 10, 4.3, 4.9, -0.5, Z, '#6b4226', { inkK: 0.7 });
    bx(b, 4.5, 7.3, FY, FY + 0.05, -2.2, 0.1, '#f0443a', { inkK: 0.6 }); bx(b, 4.68, 7.12, FY + 0.05, FY + 0.06, -2.1, -0.08, '#ffce1f', no); bx(b, 4.78, 7.02, FY + 0.06, FY + 0.07, -2.05, -0.18, '#f0443a', no);
    // prateleira com taça e caneca
    bx(b, 3.95, 5.25, -1.72, -1.6, -0.12, Z, '#c98a4b', { inkK: 0.7 }); bx(b, 4.1, 4.2, -2.0, -1.72, 0.1, Z, '#8a5a34', no); bx(b, 5.0, 5.1, -2.0, -1.72, 0.1, Z, '#8a5a34', no);
    bx(b, 4.16, 4.5, -1.6, -1.48, 0.0, 0.34, '#2b2b36', { inkK: 0.6 }); b.solid('tube', [4.33, -1.36, 0.17], [0.05, 0, 0], [0, 0.3, 0], [0, 0, 0.05], '#ffce1f'); b.solid('dome', [4.33, -0.95, 0.17], [0.23, 0, 0], [0, -0.34, 0], [0, 0, -0.23], '#ffce1f', { inkK: 0.7, edge: false });
    b.solid('cyl', [4.85, -1.4, 0.17], [0.16, 0, 0], [0, 0.4, 0], [0, 0, 0.16], '#ff8a3d', { top: '#fff3b0', inkK: 0.7 }); b.solid('mid', [4.85, -1.18, 0.17], [0.17, 0, 0], [0, 0.08, 0], [0, 0, 0.17], '#ffffff', { edge: false, inkK: 0.7 }); bx(b, 5.0, 5.12, -1.5, -1.28, 0.13, 0.21, '#ff8a3d', { inkK: 0.7 });
    slate3(b, LEFT[0], LEFT[1], -3.2, TOP); slate3(b, RIGHT[0], RIGHT[1], -0.35, TOP);
  }
  function kit3(K, C) {
    var key = C.lv + C.order + C.R.d1; if (g3 && g3.scr === K.screen3 && g3.key === key) return; if (g3 && g3.scr === K.screen3) { g3.room.free(); g3.b.free(); }
    var r = K.batch(), b = K.batch(), i, a, d, e, R = C.R, x, y, p; room3(r, C.lv);
    if (C.lv === 'baloes') {
      bx(b, -4.1, 4.1, -3.52, 3.28, 0.3, ZW, '#7a4fb5'); bx(b, -3.9, 3.9, -3.32, 3.08, 0.26, 0.4, '#4b2f86', { inkK: 0.6 }); for (i = 0; i < 40; i++) b.face(discP((-3.6 + (i % 8) * 1.03) * 1.02, (2.7 - Math.floor(i / 8) * 1.42) * 1.02, 0.07, 0.25, 8), '#6a51a0', { flat: true, layer: 1 });
      for (i = 0; i < 20; i++) { x = -7.7 + i * 0.81; y = 3.45 - 0.35 * (1 - x * x / 64); d = 3.45 - 0.35 * (1 - (x + 0.81) * (x + 0.81) / 64); b.solid('tube', [x + 0.405, (y + d) / 2, -0.1], [0.02, 0, 0], [0.81, d - y, 0], [0, 0, 0.02], INK, { ink: false }); p = (i % 2 ? -0.16 : -0.02); b.hexa([[x - 0.02, y - 0.5, p - 0.02], [x + 0.02, y - 0.5, p - 0.02], [x + 0.02, y - 0.5, p + 0.02], [x - 0.02, y - 0.5, p + 0.02], [x - 0.27, y, -0.13], [x + 0.27, y, -0.13], [x + 0.27, y, -0.09], [x - 0.27, y, -0.09]], TINT[i % 6], { inkK: 0.6 }); }
    } else {
      b.solid('cyl', [0, CY, 0.26], [3.62, 0, 0], [0, 0, -0.5], [0, 3.62, 0], '#23232e', { edge: false });
      for (i = 0; i < 20; i++) {
        a = i * A; d = i % 2 === 0; e = A / 2; ringF(b, R.b1, R.t0, a - e, a + e, 0, 2, d ? '#20202a' : '#f3e6c4', 1); ringF(b, R.t1, R.d0, a - e, a + e, 0, 3, d ? '#20202a' : '#f3e6c4', 1);
        ringF(b, R.t0, R.t1, a - e, a + e, 0, 3, d ? RED : '#1f9d5b', 1); ringF(b, R.d0, R.d1, a - e, a + e, 0, 4, d ? RED : '#1f9d5b', 1);
        a += e; x = Math.sin(a); y = Math.cos(a); d = (R.b1 + R.d1) / 2; b.solid('box', [x * d, CY + y * d, -0.015], [y * 0.026, -x * 0.026, 0], [x * (R.d1 - R.b1), y * (R.d1 - R.b1), 0], [0, 0, 0.03], '#c3c6cf', { ink: false });
      }
      b.face(discP(0, CY, R.b1, -0.005, 32), '#1f9d5b', { flat: true, layer: 2 }); b.face(discP(0, CY, R.b2, -0.02, 24), RED, { flat: true, layer: 3 });
      [[R.d1, 0.05], [R.d0, 0.03], [R.t0, 0.03], [R.t1, 0.03], [R.b1, 0.045], [R.b2, 0.045]].forEach(function (q) { ringF(b, q[0] - q[1] / 2, q[0] + q[1] / 2, 0, Math.PI * 2, -0.035, 60, '#d5d7de', 4); });
      ringF(b, 3.5, 3.55, 0, Math.PI * 2, -0.005, 60, '#4a4a5c', 2);
    }
    g3 = { scr: K.screen3, key: key, room: r.done(), b: b.done() };
  }
  function num3(K, C, i, col, z) { var m = K.label(String(C.order[i]), col), h = 0.5; K.pic(m, pol(3.29, i * A, z), h * m.width / 96, h); }
  function lit3(K, C, g) {
    if (!g) return; var i = C.order.indexOf(g[0]), k = 0.5 + 0.5 * Math.sin(K.time * 5), Q = C.R, f = 'rgba(255,206,31,' + (0.4 + k * 0.35).toFixed(2) + ')', w = (0.06 + k * 0.05) * K.focal / 12, a = i * A, L = [], j;
    if (g[0] === 25) L.push(discP(0, CY, g[1] === 2 ? Q.b2 : Q.b1, -0.05, 28)); else if (!g[1]) L.push(sector(Q.b1, Q.d1, a - A / 2, a + A / 2, -0.05, 6)); else if (g[1] === 1) { L.push(sector(Q.t1, Q.d0, a - A / 2, a + A / 2, -0.05, 6)); L.push(sector(Q.b1, Q.t0, a - A / 2, a + A / 2, -0.05, 4)); } else L.push(g[1] === 3 ? sector(Q.t0, Q.t1, a - A / 2, a + A / 2, -0.05, 6) : sector(Q.d0, Q.d1, a - A / 2, a + A / 2, -0.05, 6));
    for (j = 0; j < L.length; j++) K.poly(L[j], f, Y, w);
    if (i >= 0) { j = pol(3.29, a, 0); K.solid('cyl', [j[0], j[1], -0.05], [0.3, 0, 0], [0, 0, -0.1], [0, 0.3, 0], Y); num3(K, C, i, INK, -0.13); }
  }
  function dart3(K, a, b, slot) {
    var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1, n, s, e, i, col = K.color(slot), q;
    e = [-d[1], d[0], 0]; n = Math.sqrt(e[0] * e[0] + e[1] * e[1]); if (n < 0.01) { e = [1, 0, 0]; n = 1; } e = [e[0] / n, e[1] / n, 0]; s = [(d[1] * e[2] - d[2] * e[1]) / m, (d[2] * e[0] - d[0] * e[2]) / m, (d[0] * e[1] - d[1] * e[0]) / m];
    function at(t, u, v) { return [a[0] + d[0] * t + (e[0] * u + s[0] * v), a[1] + d[1] * t + (e[1] * u + s[1] * v), a[2] + d[2] * t + (e[2] * u + s[2] * v)]; }
    K.cone(at(0.24, 0, 0), at(-0.01, 0, 0), 0.028, '#e8eaf0', { ink: false }); K.rod(at(0.22, 0, 0), at(0.52, 0, 0), 0.055, '#c8ccd6'); K.rod(at(0.3, 0, 0), at(0.33, 0, 0), 0.062, '#77777f', { ink: false }); K.rod(at(0.4, 0, 0), at(0.43, 0, 0), 0.062, '#77777f', { ink: false }); K.rod(at(0.52, 0, 0), at(0.98, 0, 0), 0.026, '#2b2b36');
    for (i = 0; i < 4; i++) { q = i * Math.PI / 2 + Math.PI / 4; n = Math.cos(q) * 0.24; m = Math.sin(q) * 0.24; K.poly([at(0.64, 0, 0), at(0.78, n, m), at(1.1, n, m), at(1, 0, 0)], i % 2 ? '#ffffff' : col, INK, K.focal / 12 * 0.03); }
  }
  var face3 = {};
  function mask(k) { return face3[k] || (face3[k] = mk(128, 128, function (c) {
    c.translate(64, 64); c.scale(64, 64); if (k === 's') { shape(c, star(0.9, 0.45), Y, 0.09); return; }
    circle(c, 0, -0.1, 0.62, '#fff'); rect(c, -0.32, 0.27, 0.64, 0.43, '#fff'); circle(c, -0.24, -0.08, 0.18, INK); circle(c, 0.24, -0.08, 0.18, INK); rect(c, -0.18, 0.42, 0.06, 0.28, INK); rect(c, 0.12, 0.42, 0.06, 0.28, INK); shape(c, [0, 0.12, 0.08, 0.26, -0.08, 0.26], INK);
  })); }
  function balloon3(K, b, i, x, y, k) {
    var col = b === 'o' ? Y : b === 's' ? '#ffffff' : b === 'b' ? '#3a3a4a' : TINT[(i * 5 + Math.floor(i / 7)) % 6], r = RAD[b] * k, m, z = k < 0.9 ? -0.1 : 0;
    K.solid('cone', [x, y - r * 1.12, z], [r * 0.17, 0, 0], [0, r * 0.28, 0], [0, 0, r * 0.17], col, { edge: false }); K.solid('ball', [x, y, z], [r * 0.95, 0, 0], [0, r * 1.05, 0], [0, 0, r * 0.95], col, { edge: false });
    if (NAME[b]) { m = K.label(NAME[b], '#ffffff', INK); K.pic(m, [x, y, z - r * 0.96], r * 1.3 * m.width / 96, r * 1.3); } else K.pic(mask(b), [x, y, z - r * 0.96], r * 1.35, r * 1.35);
  }
  function scene3(K, S, C) {
    var c = K.ctx, i, x, s, Z = ZW - 0.06; kit3(K, C); c.fillStyle = '#22322d'; c.fillRect(0, 0, K.W, K.H); K.drawBatch(g3.room);
    function sh(x0, x1, y0, y1) { K.poly([[x0, y0, Z], [x1, y0, Z], [x1, y1, Z], [x0, y1, Z]], 'rgba(15,15,20,.35)'); }
    sh(LEFT[0] + 0.15, LEFT[1] + 0.24, -3.55, 2.7); sh(RIGHT[0] + 0.15, RIGHT[1] + 0.35, -0.68, 2.7);
    if (S.b) sh(-3.95, 4.4, -3.66, 3.1); else K.poly(discP(0.24, CY - 0.26, 3.78, Z, 48), 'rgba(15,15,20,.42)');
    K.drawBatch(g3.b);
    for (i = -1; i < 2; i += 2) {   // luminárias penduradas na frente da parede
      x = i * 3.72; s = Math.sin(K.time * 0.9 + i) * 0.03; if (!S.b) K.poly([[x - 0.4, 3.0, -0.9], [x + 0.4, 3.0, -0.9], [x - i * 3 + 1.9, -3.4, -0.06], [x - i * 3 - 1.9, -3.4, -0.06]], 'rgba(255,240,170,.07)');
      K.rod([x, 4.6, -0.9], [x + s, 3.5, -0.9], 0.025, '#2b2b36'); K.solid('ball', [x + s, 3.0, -0.9], [0.17, 0, 0], [0, 0.17, 0], [0, 0, 0.17], '#fff3b0', { flat: true }); K.solid('cone', [x + s, 3.28, -0.9], [0.5, 0, 0], [0, 0.5, 0], [0, 0, 0.5], S.b ? BLUE : Y, { edge: false });
    }
    if (!S.b) for (i = 0; i < 20; i++) num3(K, C, i, '#ffffff', -0.03);
  }

  var game = {
    title: 'DARDOS', color: RED, bg: '#2b2b36', delay: 0.04,
    camera: function (K, S) {
      var z = D, x = 0, y = 0, d = S.d[S.d.length - 1];
      if (S.ph === 'stick' && d) { z = S.nt === 'win' || S.nt === '180' ? 7.6 : d[3] === 2 ? 10.4 : D; z = Math.min(z, D); y = (d[1] + CY) * (1 - z / D) * 0.9; x = d[0] * (1 - z / D) * 0.9; }
      return { id: 'p', x: x, y: y, z: -z, tx: x, ty: y, tz: 0, fov: 2 * Math.atan(4.5 / D) * 180 / Math.PI, ease: S.ph === 'stick' ? 7 : 5 };
    },
    draw: function (K, S, G, C) {
      if (!C || C.lv !== S.lv) return; var c = K.ctx, a = K.p(-8, 4.5, 0), b = K.p(8, -4.5, 0), i, f, t, d, tl, live = S.ph === 'aim' || S.ph === 'turn', col, dk, V = K.three;
      if (V) scene3(K, S, C); else { build(K, C); c.drawImage(bg, a.x, a.y, b.x - a.x, b.y - a.y); }
      dk = S.rd + ':' + S.k; if (dk !== turnK) { turnK = dk; flash = []; }
      if (S.b) panel(K, S); else if (S.ph === 'aim' || S.ph === 'turn') lit(K, C, S.g);
      for (i = 0; i < flash.length; i++) { f = flash[i]; t = K.time - f.t; if (t < 0.5 && Math.floor(t * 12) % 2 === 0) lit(K, C, f.g); }
      if (!V) { left(K, S, C); right(K, S, G); } else if (S.b) for (i = 0; i < 6; i++) balloon3(K, 'o321sb'.charAt(i), i, LEFT[0] + 0.85, 1.6 - i * 0.84, 0.34 / RAD['o321sb'.charAt(i)]);
      for (i = 0; i < S.d.length; i++) stuck(K, S.d[i], S.k, i === S.d.length - 1 && S.ph === 'stick' ? S.pt : 1);
      // boneco de quem joga
      t = K.time - thrown; arm = t < 0.12 ? 150 - t / 0.12 * 75 : t < 0.5 ? 75 : S.lk ? 172 : 150;
      if (V) K.shade(5.87, -0.9, 0.7, 0.26, FY + 0.08);
      K.person(S.k, V ? 5.87 : 6.35, V ? FY + 0.07 : -4.15, V ? -0.9 : 0, { h: V ? 3.1 : 3.35, back: true, arm: arm, arm2: -18, item: t > 0.02 && t < 0.5 ? undefined : (S.n < 3 ? 'dart' : undefined), ia: 100, lean: t < 0.4 ? 8 : 0, shadow: false });
      if (S.f) { t = Math.min(1, S.pt / 0.26); a = [2.2, -3, -8.5]; f = [S.f[0], S.f[1] + CY, 0]; d = function (q) { return [a[0] + (f[0] - a[0]) * q, a[1] + (f[1] - a[1]) * q + Math.sin(q * Math.PI) * 0.7, a[2] + (f[2] - a[2]) * q]; }; b = d(t); tl = d(t - 0.09); dart(K, b, [tl[0], tl[1], b[2] - 0.95], S.k); }
      if (V) { left(K, S, C); right(K, S, G); }
      if (live) aim(K, S);
    },
    over: function (K, S, G) {
      var W = K.W, H = K.H, s, t, w, y;
      if (S.ph === 'stick' && S.d.length && S.nt !== '180') {   // o que o dardo fez e como saiu da mão
        s = S.d[S.d.length - 1]; t = K.p(s[0], s[1] + CY, 0); w = Math.min(1, 0.5 + S.pt * 5); y = Math.max(H * 0.2, t.y - 0.72 * t.s); if (s[2] !== 'NADA' || !S.b) K.text(s[2], t.x, y, 0.62 * t.s * w, s[3] === 2 ? Y : s[3] === 1 ? '#fff' : '#ff8a7f', 'center', INK);
        if (S.q) K.text(S.q === 2 ? 'PERFEITO' : S.q < 0 ? 'FRACO: CAIU' : 'FORTE: SUBIU', t.x, Math.min(H * 0.9, t.y + 0.98 * t.s), 0.38 * t.s, S.q === 2 ? '#8ff0b8' : '#ffd0a8', 'center', INK);
      }
      if (S.ph === 'tally' && S.nt !== 'bust' && S.nt !== '180') { t = S.lv === 'zerar' ? 'TIROU ' + S.gain : S.lv === 'relogio' ? (S.gain ? 'AVANÇOU ' + S.gain : 'NÃO AVANÇOU') : S.lv === 'baloes' ? (S.gain > 0 ? '+' + S.gain + (S.gain === 1 ? ' PONTO' : ' PONTOS') : S.gain < 0 ? 'PERDEU ' + -S.gain : 'NADA DESTA VEZ') : S.gain ? '+' + S.gain + ' PONTOS' : ''; if (t) K.tag(t, W / 2, H * 0.52, H * 0.062 * Math.min(1, 0.6 + S.pt * 3), S.gain > 0 ? Y : '#fff'); }
      if (S.cl && S.ph === 'aim') { t = K.p(S.a[0], S.a[1] + CY, 0); K.tag(S.cl + ' s', t.x, t.y + K.u * 1.05, K.u * 0.36, RED); }
    },
    fx: function (K, f, S) {
      var y = f.y + CY, i;
      if (f.k === 'throw') { K.sfx('throw'); thrown = K.time; }
      else if (f.k === 'soft') K.sfx('out');
      else if (f.k === 'pop') { i = { i: f.i, b: f.b, x: f.x, y: f.y, v: f.v, c: f.d > 0, t: K.time + f.d }; if (f.d) ghosts.push(i); else boom(K, i); }
      else if (f.k === 'bomb') { K.sfx('boom'); K.shake(12); K.burst(f.x, y, -0.5, '#ff8a3d', 18, 4, 0.6, 0.2, 2); }
      else if (f.k === 'stick') {
        K.sfx(f.o ? 'out' : 'hit'); K.shake(f.g === 2 ? 6 : 2.5); if (f.g > 0) { K.burst(f.x, y, -0.2, f.g === 2 ? Y : '#fff', f.g === 2 ? 14 : 6, 2.4, 0.4, 0.09, 1.5); K.sfx(f.g === 2 ? 'power' : 'score'); }
      } else if (f.k === 'close') { K.sfx('goal'); K.ring(f.x, y, 0, Y, 1.4, 0.5); }
      else if (f.k === 'bust') { K.sfx('zap'); K.shake(9); }
      else if (f.k === '180') { K.sfx('win'); K.confetti(90); K.shake(14); for (i = 0; i < 3; i++) K.ring(0, CY, 0, Y, 1.5 + i, 0.5 + i * 0.2); }
      else if (f.k === 'ton') { K.sfx('goal'); K.confetti(30); }
      else if (f.k === 'win') { K.sfx('win'); K.confetti(80); K.shake(8); K.ring(f.x, y, 0, Y, 2, 0.6); }
    },
    hud: function (slot, S) {
      var p = null, i, n; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id === slot) p = S.ps[i]; if (!p) return {};
      if (S.lv === 'zerar') return { text: 'faltam ' + p.v }; if (S.lv === 'relogio') return { text: 'no ' + p.v }; if (S.lv === 'criquete' && S.ps.length === 1) { for (i = 0, n = 0; i < p.m.length; i++) if (p.m[i] > 2) n++; return { text: n + ' de ' + p.m.length }; } return { text: p.v + (p.v === 1 ? ' pt' : ' pts') };
    },
  };
  if (window.MotionTV) window.MotionTV.register('dardos', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('dardos', game); }); }
})();
