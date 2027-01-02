'use strict';
// Ninja das frutas na TV: tudo no plano 16×9 (sem câmera). Frutas, metades, suco e traços aqui; regras em ./sim.js.
(function () {
  var INK = '#0f0f14', PI = Math.PI, SPR = {}, BGS = {}, pieces = [], splats = [], slashes = [], pops = [], AN = {}, GK = 0, flash = 0;
  var KS = ['maca', 'laranja', 'kiwi', 'morango', 'abacaxi', 'melancia', 'coco', 'ouro', 'bomba', 'gigante'];
  // casca, polpa, detalhe, raio
  var FR = {
    maca: ['#f0443a', '#fff3cf', '#7a4a21', .62], laranja: ['#ff8a3d', '#ffc069', '#fff3cf', .62], kiwi: ['#a5703f', '#9be04a', '#0f0f14', .52], morango: ['#ff3d6e', '#ffc2cf', '#fff', .5],
    abacaxi: ['#ffb51f', '#ffe983', '#d98a12', .8], melancia: ['#2fae62', '#ff4d5e', '#0f0f14', .92], coco: ['#8a5a3c', '#fff', '#e4e2d9', .68], ouro: ['#ffce1f', '#fff6b8', '#fff', .6], bomba: ['#26262f', '#26262f', '#f0443a', .62], gigante: ['#2fae62', '#ff4d5e', '#0f0f14', 2.1],
  };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function circle(c, x, y, r, fill, stroke, lw) { c.beginPath(); c.arc(x, y, r, 0, PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }
  function canvas(w, h) { var v = document.createElement('canvas'); v.width = Math.ceil(w); v.height = Math.ceil(h); return v; }

  // ---------- frutas prontas em canvas (desenha uma vez) ----------
  function leaf(c, x, y, r, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * .5, -r * .45, r, 0); c.quadraticCurveTo(r * .5, r * .45, 0, 0); c.fillStyle = '#35d07f'; c.fill(); c.lineWidth = r * .16; c.strokeStyle = INK; c.stroke(); c.restore(); }
  function whole(K, k) {
    var key = k + K.u; if (SPR[key]) return SPR[key];
    var f = FR[k], r = f[3] * K.u, S = r * 3.2, v = canvas(S, S), c = v.getContext('2d'), i, j, a, lw = Math.max(4, Math.min(7, r * .1)); c.translate(S / 2, S / 2); c.lineJoin = c.lineCap = 'round';
    if (k === 'abacaxi') for (i = -2; i < 3; i++) leaf(c, 0, -r * .8, r * .75, -PI / 2 + i * .42);
    if (k === 'bomba') { c.lineWidth = lw * 2; c.strokeStyle = INK; c.beginPath(); c.moveTo(r * .5, -r * .75); c.quadraticCurveTo(r * .7, -r * 1.3, r * 1.05, -r * 1.15); c.stroke(); c.lineWidth = lw * .9; c.strokeStyle = '#e0a458'; c.stroke(); }
    function skin() { c.beginPath(); if (k !== 'morango') { c.arc(0, 0, r, 0, PI * 2); return; } c.moveTo(0, r * 1.12); c.bezierCurveTo(-r * 1.5, r * .1, -r * 1, -r * .95, 0, -r * .8); c.bezierCurveTo(r * 1, -r * .95, r * 1.5, r * .1, 0, r * 1.12); }
    c.save(); if (k === 'abacaxi') c.scale(.86, 1); skin(); c.fillStyle = f[0]; c.fill(); c.save(); c.clip();
    if (k === 'melancia' || k === 'gigante') { c.strokeStyle = '#1b7a42'; c.lineWidth = r * .16; for (i = -2; i < 3; i++) { c.beginPath(); for (j = 0; j < 9; j++) c.lineTo(i * r * .42 * Math.sqrt(Math.max(0, 1 - Math.pow((j - 4) / 4.6, 2))) + (j % 2 ? r * .06 : -r * .06), -r + j * r / 4); c.stroke(); } }
    if (k === 'abacaxi') { c.strokeStyle = f[2]; c.lineWidth = r * .07; for (i = -5; i < 6; i++) { c.beginPath(); c.moveTo(i * r * .38 - r, -r); c.lineTo(i * r * .38 + r, r); c.moveTo(i * r * .38 + r, -r); c.lineTo(i * r * .38 - r, r); c.stroke(); } }
    if (k === 'morango') for (i = 0; i < 11; i++) circle(c, (i % 4 - 1.5) * r * .42 + (i > 3 && i < 8 ? r * .15 : 0), -r * .35 + Math.floor(i / 4) * r * .45, r * .07, '#ffe983');
    if (k === 'laranja') for (i = 0; i < 9; i++) circle(c, Math.cos(i * 2.4) * r * i / 11, Math.sin(i * 2.4) * r * i / 11, r * .05, '#d96a20');
    if (k === 'kiwi' || k === 'coco') { c.strokeStyle = 'rgba(15,15,20,.3)'; c.lineWidth = r * .05; for (i = 0; i < 16; i++) { a = i * 2.4; c.beginPath(); c.moveTo(Math.cos(a) * r * i / 17, Math.sin(a) * r * i / 17); c.lineTo(Math.cos(a) * r * i / 17 + r * .12, Math.sin(a) * r * i / 17 + r * .14); c.stroke(); } }
    c.fillStyle = 'rgba(15,15,20,.16)'; c.beginPath(); c.arc(0, 0, r * 1.2, 0, PI * 2); c.arc(-r * .22, -r * .22, r * 1.02, 0, PI * 2, true); c.fill();
    c.restore(); skin(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); c.restore();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = r * .13; c.beginPath(); c.arc(0, 0, r * .68, PI * 1.08, PI * 1.38); c.stroke();
    if (k === 'maca' || k === 'ouro') { c.lineWidth = lw * 1.6; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, -r * .8); c.lineTo(r * .1, -r * 1.2); c.stroke(); leaf(c, r * .1, -r * 1.02, r * .7, -.35); }
    if (k === 'laranja') leaf(c, 0, -r * .95, r * .6, -.5);
    if (k === 'morango') for (i = -1; i < 2; i++) leaf(c, 0, -r * .85, r * .62, -PI / 2 + i * 1.15);
    if (k === 'coco') for (i = 0; i < 3; i++) circle(c, (i - 1) * r * .28, -r * .2 + (i === 1 ? r * .24 : 0), r * .11, INK);
    if (k === 'ouro') { K2text(c, '50', 0, r * .1, r * .9, INK); }
    if (k === 'bomba') { circle(c, 0, r * .05, r * .52, '#f0443a', INK, lw); c.strokeStyle = '#fff'; c.lineWidth = r * .17; c.beginPath(); c.moveTo(-r * .22, -r * .17); c.lineTo(r * .22, r * .27); c.moveTo(r * .22, -r * .17); c.lineTo(-r * .22, r * .27); c.stroke(); }
    SPR[key] = v; return v;
  }
  function K2text(c, s, x, y, size, col) { c.font = '900 ' + Math.round(size) + 'px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); }
  function half(K, k) {   // metade de baixo com a polpa para cima
    var key = 'h' + k + K.u; if (SPR[key]) return SPR[key];
    var f = FR[k], r = f[3] * K.u, S = r * 2.5, v = canvas(S, S), c = v.getContext('2d'), i, lw = Math.max(4, Math.min(7, r * .1)); c.translate(S / 2, S / 2); c.lineJoin = 'round';
    c.beginPath(); c.arc(0, 0, r, 0, PI); c.closePath(); c.fillStyle = f[0]; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    c.save(); c.scale(1, .36); circle(c, 0, 0, r, k === 'melancia' || k === 'gigante' ? '#d9f7c4' : f[1]); if (k === 'melancia' || k === 'gigante') circle(c, 0, 0, r * .84, f[1]); if (k === 'kiwi') circle(c, 0, 0, r * .3, '#f2ffd9'); if (k === 'coco') circle(c, 0, 0, r * .62, '#d8f0f5');
    if (k === 'laranja') { c.strokeStyle = f[2]; c.lineWidth = r * .08; for (i = 0; i < 8; i++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(i * PI / 4) * r * .85, Math.sin(i * PI / 4) * r * .85); c.stroke(); } }
    if (k === 'kiwi' || k === 'melancia' || k === 'maca' || k === 'gigante') for (i = 0; i < 9; i++) circle(c, Math.cos(i * .7) * r * .52, Math.sin(i * .7) * r * .52, r * .07, k === 'maca' ? (i % 4 ? 'rgba(0,0,0,0)' : f[2]) : f[2]);
    c.restore(); c.save(); c.scale(1, .36); c.beginPath(); c.arc(0, 0, r, 0, PI * 2); c.restore(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
    SPR[key] = v; return v;
  }
  function put(K, v, x, y, a, sx, sy) { var c = K.ctx; c.save(); c.translate(x, y); if (a) c.rotate(a); if (sx) c.scale(sx, sy === undefined ? sx : sy); c.drawImage(v, -v.width / 2, -v.height / 2); c.restore(); }

  // ---------- fundos (uma vez por fase) ----------
  function backdrop(K, lv) {
    var key = lv + K.W + 'x' + K.H, W = K.W, H = K.H, v, c, i, j, x, y, a, u = K.u; if (BGS[key]) return BGS[key];
    v = canvas(W, H); c = v.getContext('2d'); c.lineJoin = 'round';
    if (lv === 'classico') {   // dojo: painéis de papel e janela redonda
      c.fillStyle = '#7a4530'; c.fillRect(0, 0, W, H);
      for (i = 0; i < 3; i++) { x = W * i / 3 + 14; c.fillStyle = '#f2dfb4'; c.fillRect(x, H * .14, W / 3 - 28, H * .64); c.strokeStyle = '#c79a63'; c.lineWidth = 6; for (j = 1; j < 4; j++) { c.beginPath(); c.moveTo(x + j * (W / 3 - 28) / 4, H * .14); c.lineTo(x + j * (W / 3 - 28) / 4, H * .78); c.stroke(); } for (j = 1; j < 4; j++) { c.beginPath(); c.moveTo(x, H * .14 + j * H * .16); c.lineTo(x + W / 3 - 28, H * .14 + j * H * .16); c.stroke(); } c.lineWidth = 9; c.strokeStyle = INK; c.strokeRect(x, H * .14, W / 3 - 28, H * .64); }
      circle(c, W / 2, H * .44, H * .27, '#ffb45e', INK, 12); c.save(); c.beginPath(); c.arc(W / 2, H * .44, H * .262, 0, PI * 2); c.clip(); circle(c, W / 2, H * .42, H * .12, '#f0443a'); c.fillStyle = '#8c4a7a'; c.beginPath(); c.moveTo(W * .3, H * .75); c.lineTo(W * .45, H * .5); c.lineTo(W * .52, H * .58); c.lineTo(W * .6, H * .47); c.lineTo(W * .75, H * .75); c.fill(); c.restore();
      c.fillStyle = '#a8653e'; c.fillRect(0, H * .84, W, H * .16); c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(0, H * .84); c.lineTo(W, H * .84); c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(15,15,20,.4)'; for (i = -8; i < 9; i++) { c.beginPath(); c.moveTo(W / 2 + i * W * .07, H * .84); c.lineTo(W / 2 + i * W * .12, H); c.stroke(); }
      c.fillStyle = 'rgba(60,24,24,.16)'; c.fillRect(0, 0, W, H);
    } else if (lv === 'direcao') {   // bambuzal
      c.fillStyle = '#1f6b52'; c.fillRect(0, 0, W, H); circle(c, W * .74, H * .34, H * .17, '#e9f5b8');
      for (j = 0; j < 3; j++) for (i = 0; i < 9 + j * 2; i++) { x = W * (i + .5 + (i * 7 % 5) * .08) / (9 + j * 2); a = 11 + j * 8; if (j === 2 && x > W * .2 && x < W * .8) continue; c.fillStyle = ['#27805f', '#2f9468', '#45b87a'][j]; c.fillRect(x - a / 2, 0, a, H); if (j) { c.strokeStyle = INK; c.lineWidth = j * 2; c.strokeRect(x - a / 2, -9, a, H + 18); } for (y = (i * 37) % 90; y < H; y += 96) { c.fillStyle = j ? INK : '#1f6b52'; c.fillRect(x - a / 2 - 2, y, a + 4, 4); } if (j === 1) for (y = 120 + (i * 53) % 130; y < H; y += 230) leaf2(c, x, y, 52, i % 2 ? .5 : PI - .5); }
      c.fillStyle = '#174f3d'; c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * .92); for (i = 0; i <= 16; i++) c.quadraticCurveTo(W * (i + .5) / 17, H * (.86 + i % 2 * .03), W * (i + 1) / 17, H * .92); c.lineTo(W, H); c.fill();
    } else if (lv === 'frenesi') {   // raios de quadrinho
      c.fillStyle = '#ff8a3d'; c.fillRect(0, 0, W, H); c.fillStyle = '#ff9f55'; for (i = 0; i < 14; i++) { a = i / 14 * PI * 2; c.beginPath(); c.moveTo(W / 2, H * .55); c.lineTo(W / 2 + Math.cos(a) * W, H * .55 + Math.sin(a) * W); c.lineTo(W / 2 + Math.cos(a + .22) * W, H * .55 + Math.sin(a + .22) * W); c.fill(); }
      c.fillStyle = 'rgba(240,68,58,.35)'; for (i = 0; i < 26; i++) for (j = 0; j < 5; j++) { c.beginPath(); c.arc(i * W / 25 + (j % 2) * W / 50, H - j * 26, 11 - j * 2, 0, PI * 2); c.fill(); }
    } else {   // lago no fim da tarde
      c.fillStyle = '#ffb45e'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffc97e'; c.fillRect(0, H * .3, W, H * .5); circle(c, W * .5, H * .43, H * .19, '#f0443a');
      c.fillStyle = '#c2688f'; c.beginPath(); c.moveTo(0, H * .72); c.lineTo(W * .16, H * .4); c.lineTo(W * .3, H * .6); c.lineTo(W * .44, H * .48); c.lineTo(W * .62, H * .64); c.lineTo(W * .84, H * .36); c.lineTo(W, H * .56); c.lineTo(W, H * .72); c.fill(); c.fillStyle = '#fff'; c.strokeStyle = INK; c.beginPath(); c.moveTo(W * .84, H * .36); c.lineTo(W * .795, H * .42); c.lineTo(W * .825, H * .41); c.lineTo(W * .84, H * .44); c.lineTo(W * .86, H * .41); c.lineTo(W * .888, H * .42); c.fill();
      c.fillStyle = '#2386be'; c.fillRect(0, H * .7, W, H * .3); c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(0, H * .7); c.lineTo(W, H * .7); c.stroke();
      x = W * .13; y = H * .7; a = u * .9; c.fillStyle = '#f0443a'; c.lineWidth = 4; for (i = -1; i < 2; i += 2) { c.fillRect(x + i * a - 9, y - a * 2, 18, a * 2.15); c.strokeRect(x + i * a - 9, y - a * 2, 18, a * 2.15); } c.fillRect(x - a * 1.3, y - a * 1.65, a * 2.6, 13); c.strokeRect(x - a * 1.3, y - a * 1.65, a * 2.6, 13); c.beginPath(); c.moveTo(x - a * 1.65, y - a * 2.35); c.quadraticCurveTo(x, y - a * 2.05, x + a * 1.65, y - a * 2.35); c.lineTo(x + a * 1.5, y - a * 2); c.quadraticCurveTo(x, y - a * 1.8, x - a * 1.5, y - a * 2); c.closePath(); c.fill(); c.stroke();
    }
    BGS[key] = v; return v;
  }
  function leaf2(c, x, y, r, a) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * .5, -r * .25, r, 0); c.quadraticCurveTo(r * .5, r * .25, 0, 0); c.fillStyle = '#6fd68f'; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.restore(); }

  // ---------- efeitos próprios ----------
  function arrow(c, x, y, s, a, fill) {   // seta grossa de tamanho s, apontando para a
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(s, 0); c.lineTo(s * .1, -s * .78); c.lineTo(s * .1, -s * .32); c.lineTo(-s, -s * .32); c.lineTo(-s, s * .32); c.lineTo(s * .1, s * .32); c.lineTo(s * .1, s * .78); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = s * .34; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill(); c.restore();
  }
  function splat(K, x, y, r, col) { var i, l = []; for (i = 0; i < 7; i++) l.push([Math.random() * 6.3, .6 + Math.random() * .9, .12 + Math.random() * .22]); splats.push({ x: x, y: y, r: r, c: col, t: 0, l: l }); if (splats.length > 12) splats.shift(); }
  function drawSplats(K) {
    var c = K.ctx, i, j, s, k, r, x, y; for (i = 0; i < splats.length; i++) {
      s = splats[i]; s.t += K.dt; k = clamp((2.6 - s.t) / 1.4, 0, 1); r = s.r * K.u * (.75 + .25 * clamp(s.t * 9, 0, 1)); x = K.ux(s.x); y = K.uy(s.y) + s.t * s.t * 5; c.globalAlpha = k * .6; c.fillStyle = s.c; c.beginPath(); c.arc(x, y, r * .72, 0, 6.3); c.fill();
      for (j = 0; j < 7; j++) { c.beginPath(); c.arc(x + Math.cos(s.l[j][0]) * r * s.l[j][1], y + Math.sin(s.l[j][0]) * r * s.l[j][1], r * s.l[j][2], 0, 6.3); c.fill(); }
    } c.globalAlpha = 1; while (splats.length && splats[0].t > 2.6) splats.shift();
  }
  function drawPieces(K) {
    var i, p, q = [], c = K.ctx; for (i = 0; i < pieces.length; i++) { p = pieces[i]; p.t += K.dt; p.vy -= 10 * K.dt; p.x += p.vx * K.dt; p.y += p.vy * K.dt; p.a += p.w * K.dt; if (p.y > -6.5 && p.t < 3) { q.push(p); put(K, half(K, p.k), K.ux(p.x), K.uy(p.y), p.a); } } pieces = q; c.globalAlpha = 1;
  }
  function drawSlashes(K) {   // traço grande e fino nas pontas: branco com a cor da pessoa em volta
    var c = K.ctx, i, s, k, q = [], x0, y0, x1, y1, dx, dy, m, w, j; for (i = 0; i < slashes.length; i++) {
      s = slashes[i]; s.t += K.dt; if (s.t > .26) continue; q.push(s); k = 1 - s.t / .26; m = clamp(s.t / .05, .25, 1); x0 = K.ux(s.x0); y0 = K.uy(s.y0); x1 = x0 + (K.ux(s.x1) - x0) * m; y1 = y0 + (K.uy(s.y1) - y0) * m; dx = x1 - x0; dy = y1 - y0; m = Math.sqrt(dx * dx + dy * dy) || 1;
      for (j = 0; j < 3; j++) { w = [.3, .22, .1][j] * K.u * k; c.fillStyle = [INK, s.c, '#fff'][j]; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + dx * .6 - dy / m * w, y0 + dy * .6 + dx / m * w, x1, y1); c.quadraticCurveTo(x0 + dx * .6 + dy / m * w, y0 + dy * .6 - dx / m * w, x0, y0); c.fill(); }
    } slashes = q;
  }
  function pop(x, y, t, col, size) { pops.push({ x: x, y: y, t: 0, s: t, c: col, z: size || 34 }); if (pops.length > 14) pops.shift(); }
  function drawPops(K) { var i, p, q = [], c = K.ctx; for (i = 0; i < pops.length; i++) { p = pops[i]; p.t += K.dt; if (p.t > .95) continue; q.push(p); c.globalAlpha = clamp((.95 - p.t) * 4, 0, 1); K.text(p.s, K.ux(p.x), K.uy(p.y + p.t * .8), p.z * (p.t < .1 ? .7 + p.t * 5 : 1.2 - Math.min(.2, (p.t - .1) * 2)), p.c, 'center', INK); } pops = q; c.globalAlpha = 1; }

  // ---------- campo de frutas ----------
  function field(K, S) {
    var c = K.ctx, i, j, f, k, r, x, y, p, A, col, h, a, arrows = [];
    drawSplats(K); if (K.three) { pieces3(K); fruits3(K, S); } else drawPieces(K);
    for (i = 0; i < S.fr.length; i++) {
      f = S.fr[i]; k = KS[f.k]; r = FR[k][3] * K.u; x = K.ux(f.x); y = K.uy(f.y);
      if (K.three && f.d < 0) continue;
      if (k === 'gigante') { GK = Math.max(0, GK - K.dt * 6); put(K, whole(K, k), x, y, Math.sin(K.time * 2) * .08 + Math.sin(K.time * 60) * GK * .05, 1 + GK * .06); K.meter(x - 130, y + r + 14, 260, 26, f.hp / (9 + S.ps.length * 7), '#35d07f'); K.text('CORTE SEM PARAR!', x, y - r - 26, 40, '#fff', 'center', INK); continue; }
      if (k === 'bomba') { a = Math.sin(K.time * 14); circle(c, x, y, r * (1.35 + a * .08), null, a > 0 ? '#f0443a' : '#fff', 6); put(K, whole(K, k), x, y, Math.sin(K.time * 3 + f.id) * .3); K.spawn({ kind: 'dot', x: f.x + .55, y: f.y + .7, z: 0, vx: Math.random() - .5, vy: Math.random() * 2, vz: 0, life: .25, size: .12, color: Math.random() > .5 ? '#ffce1f' : '#ff8a3d', g: 2 }); continue; }
      if (k === 'ouro') { c.save(); c.translate(x, y); c.rotate(K.time * 1.5); c.fillStyle = 'rgba(255,246,184,.6)'; for (j = 0; j < 8; j++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(-r * .25, 0); c.lineTo(0, -r * 2); c.lineTo(r * .25, 0); c.fill(); } c.restore(); put(K, whole(K, k), x, y, Math.sin(K.time * 4) * .15); continue; }
      if (f.d >= 0) { if (!K.three) { circle(c, x, y, r * (k === 'melancia' ? 1.1 : 1.55) , 'rgba(15,15,20,.35)'); put(K, whole(K, k), x, y, 0, .86 / FR[k][3]); } a = [0, -PI / 2, PI, PI / 2][f.d]; h = (K.time * 1.6 + f.id * .3) % 1 * .16 * K.u; arrows.push([x + Math.cos(a) * h, y + Math.sin(a) * h, a]); continue; }
      put(K, whole(K, k), x, y, (K.time * (f.id % 2 ? 1.3 : -1.1) + f.id) % 6.283);
    }
    for (i = 0; i < late.length; i++) late[i](); drawSlashes(K);
    for (i = 0; i < S.ps.length; i++) {
      p = S.ps[i]; col = K.color(p.id); A = AN[p.id] || (AN[p.id] = { h: [] }); if (!A.h) A.h = []; A.h.push([K.ux(p.x), K.uy(p.y)]); if (A.h.length > 11) A.h.shift(); h = A.h;
      c.lineCap = 'round'; for (j = 1; j < h.length; j++) { c.strokeStyle = INK; c.lineWidth = j * 1.6 + 5; c.beginPath(); c.moveTo(h[j - 1][0], h[j - 1][1]); c.lineTo(h[j][0], h[j][1]); c.stroke(); } for (j = 1; j < h.length; j++) { c.strokeStyle = j > 7 ? '#fff' : col; c.lineWidth = j * 1.6; c.beginPath(); c.moveTo(h[j - 1][0], h[j - 1][1]); c.lineTo(h[j][0], h[j][1]); c.stroke(); }
      if (p.st) { circle(c, K.ux(p.x), K.uy(p.y), 26, '#55555e', INK, 6); K.text('BUM!', K.ux(p.x), K.uy(p.y) - 44, 34, '#f0443a', 'center', '#fff'); }
      else K.cursor(p.id, p.x, p.y, { r: .3, name: S.ps.length > 1 && !K.seat(p.id).bot });
    }
    for (i = 0; i < arrows.length; i++) arrow(c, arrows[i][0], arrows[i][1], .74 * K.u, arrows[i][2], '#fff');   // por cima da mira: a seta nunca some
    drawPops(K); if (flash > 0) { flash -= K.dt; c.fillStyle = 'rgba(255,255,255,' + clamp(flash * 3, 0, .8) + ')'; c.fillRect(-40, -40, K.W + 80, K.H + 80); }
  }

  // ---------- duelo ----------
  var DECK = -1.75;
  // mão [frente, altura] e ângulo da espada (0 = frente, 90 = para cima)
  function poseOf(f) {
    if (f.st === 'wind') return f.dir === 'v' ? [-.12, 2.05, 128] : [-.55, 1.15, -165];
    if (f.st === 'rec') return f.dir === 'v' ? [.72, .95, -28] : [.86, 1.25, 0];
    if (f.st === 'stun') return [.1, .85, -55]; if (f.st === 'win') return [.25, 2.2, 90]; if (f.st === 'fall') return [.5, 1.9, 70];
    if (f.h) return f.hor ? [-.1, 2.02, 4] : [.66, .85, 90];
    return [.42, 1.05, 52];
  }
  function ninja(K, S, f, z) {
    var c = K.ctx, A = AN['d' + f.id] || (AN['d' + f.id] = { p: null, t: 0 }), T = poseOf(f), k, i, u = K.u * z, x = K.ux(f.x), y = K.uy(DECK), col = K.color(f.id), hx, hy, a, lean = 0, bob = Math.sin(K.time * 5 + f.id * 2) * .03, fall = f.st === 'fall', px, py, lw = 5, out = f.x > 0 ? 1 : -1, img;
    if (!A.p) A.p = T.slice(); k = 1 - Math.exp(-K.dt * (f.st === 'rec' ? 38 : f.st === 'wind' ? 20 : 24)); for (i = 0; i < 3; i++) A.p[i] += (T[i] - A.p[i]) * k; T = A.p;
    lean = f.st === 'wind' ? -.16 : f.st === 'rec' ? .22 : f.st === 'stun' ? -.28 + Math.sin(K.time * 22) * .05 : 0; A.l = (A.l || 0) + (lean - (A.l || 0)) * k;
    c.save(); c.translate(x, y); if (fall) { c.translate(-f.d * f.f * 1.6 * u, (-1.6 * f.f + 5.2 * f.f * f.f) * u); c.translate(0, -u); c.rotate(-f.d * f.f * 5); c.translate(0, u); if (f.f > 1) c.globalAlpha = 0; } else { c.fillStyle = 'rgba(15,15,20,.3)'; K.ell(0, 0, .62 * u, .12 * u); c.fill(); }
    if (f.st === 'win') c.translate(0, -Math.abs(Math.sin(K.time * 9)) * .3 * u);
    c.scale(f.d, 1); c.lineCap = c.lineJoin = 'round';
    function P(a1, b) { return [(a1 + A.l * b * .55) * u, -b * u]; }
    function limb(p, q, w, cl) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = w * u + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = w * u; c.strokeStyle = cl; c.stroke(); }
    var hip = P(0, .72), chest = P(.03, 1.25 + bob), head = P(.06, 1.78 + bob * 1.4), hand; hx = T[0] + A.l * T[1] * .55; hand = [hx * u, -(T[1] + bob) * u]; a = -T[2] * PI / 180;
    // faixa na cabeça ao vento
    for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(head[0] - .3 * u, head[1] - .08 * u); c.quadraticCurveTo(head[0] - .62 * u, head[1] - .2 * u + Math.sin(K.time * 8 + i) * .08 * u, head[0] - (.86 - i * .14) * u, head[1] + (.02 + i * .16) * u + Math.sin(K.time * 9 + i * 2) * .08 * u); c.lineWidth = .1 * u + 8; c.strokeStyle = INK; c.stroke(); c.lineWidth = .1 * u; c.strokeStyle = '#f0443a'; c.stroke(); }
    limb(hip, [-.3 * u, -.08 * u], .2, '#2b2b45'); limb(hip, [.32 * u, -.08 * u], .2, '#2b2b45'); limb([-.34 * u, -.05 * u], [-.2 * u, -.05 * u], .11, INK); limb([.3 * u, -.05 * u], [.44 * u, -.05 * u], .11, INK);
    limb(P(-.02, 1.28), [hand[0] - Math.cos(a) * .12 * u, hand[1] - Math.sin(a) * .12 * u], .15, col);
    limb(hip, chest, .46, col); limb(P(-.17, .82), P(.2, .82), .1, INK); c.strokeStyle = '#fff'; c.lineWidth = .07 * u; c.beginPath(); c.moveTo(P(-.12, 1.42)[0], P(0, 1.42)[1]); c.lineTo(P(.08, 1.08)[0], P(0, 1.08)[1]); c.lineTo(P(.2, 1.42)[0], P(0, 1.42)[1]); c.stroke();
    // cabeça (o rosto não fica espelhado)
    c.save(); c.translate(head[0], head[1]); c.scale(f.d, 1); k = .36 * u; c.beginPath(); c.arc(0, 0, k, 0, 6.3); c.save(); c.clip(); img = K.faceCanvas(f.id); c.drawImage(img, -k * 1.6, -k * 1.41, k * 3.2, k * 3.2); c.restore(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); c.restore();
    c.save(); c.translate(head[0], head[1]); c.beginPath(); c.arc(0, .02 * u, .35 * u, PI * 1.12, PI * 1.88); c.lineWidth = .13 * u + 7; c.lineCap = 'butt'; c.strokeStyle = INK; c.stroke(); c.lineWidth = .13 * u; c.strokeStyle = '#f0443a'; c.stroke(); c.restore();
    // espada
    c.save(); c.translate(hand[0], hand[1]); c.rotate(a); c.beginPath(); c.moveTo(.12 * u, -.055 * u); c.lineTo(1.42 * u, -.055 * u); c.lineTo(1.58 * u, .04 * u); c.lineTo(.12 * u, .065 * u); c.closePath(); c.fillStyle = f.h ? '#a8e6ff' : f.st === 'wind' && Math.sin(K.time * 40) > 0 ? '#ffce1f' : '#fff'; c.lineWidth = lw * 1.6; c.strokeStyle = INK; c.stroke(); c.fill();
    c.fillStyle = INK; c.fillRect(-.28 * u, -.08 * u, .36 * u, .16 * u); c.fillStyle = '#ffce1f'; c.strokeStyle = INK; c.lineWidth = 4; c.fillRect(.04 * u, -.19 * u, .1 * u, .38 * u); c.strokeRect(.04 * u, -.19 * u, .1 * u, .38 * u); c.restore();
    limb(P(.14, 1.28), hand, .15, col); circle(c, hand[0], hand[1], .12 * u, '#e0a878', INK, 4);
    c.restore();
    px = x + f.d * .06 * u; py = y - 2.55 * u;
    if (f.st === 'stun') for (i = 0; i < 3; i++) K.text('★', px + Math.cos(K.time * 6 + i * 2.1) * .42 * u, y - 2.32 * u + Math.sin(K.time * 6 + i * 2.1) * .1 * u, .3 * u, '#ffce1f', 'center', INK);
    if (f.st === 'wind') { circle(c, px, py - .3 * u, .36 * u, '#f0443a', INK, 5); arrow(c, px, py - .3 * u, .17 * u, f.dir === 'v' ? PI / 2 : f.d > 0 ? 0 : PI, '#fff'); }
    else if (f.h) { circle(c, px, py - .3 * u, .32 * u, '#3db4f2', INK, 5); c.lineWidth = .12 * u; c.strokeStyle = '#fff'; c.beginPath(); if (f.hor) { c.moveTo(px - .18 * u, py - .3 * u); c.lineTo(px + .18 * u, py - .3 * u); } else { c.moveTo(px, py - .48 * u); c.lineTo(px, py - .12 * u); } c.stroke(); }
  }
  function water(K, S) {
    var c = K.ctx, i, x, y, w, H = K.H, y0 = H * .7, D, dx, hw; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round';
    for (i = 0; i < 22; i++) { y = y0 + 16 + i * 9.4; w = 26 + i * 3; x = (i * 377 + K.time * (12 + i * 1.6)) % (K.W + 160) - 80; c.lineWidth = 2 + i * .14; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 7, x + w, y); c.stroke(); }
    for (i = 0; i < S.duels.length; i++) {
      D = S.duels[i]; dx = K.ux(D.cx); hw = S.half * K.u + 26; y = K.uy(DECK);
      c.lineWidth = 5; c.strokeStyle = INK; c.fillStyle = '#7a4530'; for (x = -1; x < 2; x += 1) { w = dx + x * hw * .74; c.fillRect(w - 17, y, 34, H - y); c.strokeRect(w - 17, y, 34, H - y + 9); }
      c.fillStyle = '#c98b4b'; c.fillRect(dx - hw, y - 12, hw * 2, 56); c.fillStyle = '#e4b072'; c.fillRect(dx - hw, y - 12, hw * 2, 20); for (x = -1; x < 2; x += 2) { c.fillStyle = '#f0443a'; c.fillRect(dx + x * hw - (x > 0 ? 46 : 0), y - 12, 46, 56); } c.lineWidth = 5; c.strokeRect(dx - hw, y - 12, hw * 2, 56);
      c.lineWidth = 3; for (x = -5; x < 6; x++) { c.beginPath(); c.moveTo(dx + x * hw / 6, y + 8); c.lineTo(dx + x * hw / 6, y + 44); c.stroke(); } c.fillStyle = '#fff'; c.fillRect(dx - 4, y - 12, 8, 20);
    }
  }
  function byId(l, id) { var i; for (i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function coach(S) {   // uma pessoa contra o computador: diz o que fazer
    var D, a, b, t; if (S.duels.length > 1) return null; D = S.duels[0]; if (D.ph !== 'go') return null; a = byId(S.ps, D.a); b = byId(S.ps, D.b); if (a.bot === b.bot) return null; if (a.bot) { t = a; a = b; b = t; }
    if (b.st === 'wind') return b.dir === 'v' ? ['VEM DE CIMA: SEGURE E DEITE A ESPADA', '#ff8a3d'] : ['VEM DE LADO: SEGURE COM A ESPADA EM PÉ', '#ff8a3d'];
    if (b.op) return ['AGORA! ATAQUE!', '#35d07f']; if (b.h) return b.hor ? ['ESPADA DEITADA: ATAQUE DE LADO', '#fff'] : ['ESPADA EM PÉ: ATAQUE DE CIMA', '#fff']; return ['ESTÁ ABERTO: ATAQUE!', '#35d07f'];
  }
  function duel(K, S) {
    var i, D, z = S.duels.length > 1 ? 1.12 : 1.42, t; if (!K.three) water(K, S);
    for (i = 0; i < S.ps.length; i++) (K.three ? ninja3 : ninja)(K, S, S.ps[i], z); for (i = 0; i < late.length; i++) late[i]();
    drawSlashes(K); drawPops(K);
    for (i = 0; i < S.duels.length; i++) { D = S.duels[i]; if (S.duels.length > 1) { K.tag(K.seat(D.a).name + ' × ' + K.seat(D.b).name, K.ux(D.cx), K.H * .93, 26, '#fff'); if (D.ph === 'over') K.tag(K.seat(D.win).name + ' ganhou!', K.ux(D.cx), K.H * .4, 34, K.color(D.win)); } }
    if (S.wait >= 0) K.tag('Próximo: ' + K.seat(S.wait).name, K.W - 24, K.H * .2, 26, K.color(S.wait), 'right');
    t = coach(S); if (t) K.tag(t[0], K.W / 2, K.H * .93, 34, t[1]);
  }

  // ---------- 3D (K.three): frutas, cenário e duelo em sólidos ----------
  var late = [];   // letras e barras: por último, por cima dos sólidos
  function mul3(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  // base girada: a = giro na tela (anti-horário), t = tombo para a frente, s = giro no próprio eixo
  function base(x, y, z, r, a, t, s) {
    var ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(t), st = Math.sin(t), X = [ca, sa, 0], Y = [-sa * ct, ca * ct, st], Z = [sa * st, -ca * st, ct], cs = Math.cos(s || 0), ss = Math.sin(s || 0);
    var B = { c: [x, y, z], r: r, X: [X[0] * cs + Z[0] * ss, X[1] * cs + Z[1] * ss, X[2] * cs + Z[2] * ss], Y: Y, Z: [Z[0] * cs - X[0] * ss, Z[1] * cs - X[1] * ss, Z[2] * cs - X[2] * ss] };
    B.p = function (u, v, w) { var i, o = []; for (i = 0; i < 3; i++) o.push(B.c[i] + (B.X[i] * u + B.Y[i] * v + B.Z[i] * w) * r); return o; };
    return B;
  }
  function egg3(K, B, m, u, v, w, sx, sy, sz, col, o) { K.solid(m, B.p(u, v, w), mul3(B.X, sx * B.r), mul3(B.Y, sy * B.r), mul3(B.Z, sz * B.r), col, o); }
  function dot3(K, B, lon, lat, R, s, col) { var k = Math.cos(lat) * R; K.solid('dot', B.p(Math.sin(lon) * k, Math.sin(lat) * R, Math.cos(lon) * k), mul3(B.X, s * B.r), mul3(B.Y, s * B.r), mul3(B.Z, s * B.r), col, { ink: false, edge: false }); }
  function leaf3(K, B, v, a, up, l, col) {   // folha saindo do topo, para o lado a
    var i, s = Math.sin(a), c = Math.cos(a), h = Math.cos(up), e = Math.sin(up), D = [], N = [], W = []; for (i = 0; i < 3; i++) { D.push((B.X[i] * s + B.Z[i] * c) * h + B.Y[i] * e); N.push(B.Y[i] * h - (B.X[i] * s + B.Z[i] * c) * e); W.push(B.X[i] * c - B.Z[i] * s); }
    i = B.p(0, v, 0); l *= B.r; K.solid('ball', [i[0] + D[0] * l * 0.5, i[1] + D[1] * l * 0.5, i[2] + D[2] * l * 0.5], mul3(D, l * 0.55), mul3(N, l * 0.08), mul3(W, l * 0.24), col || '#35d07f');
  }
  function fruit3(K, k, x, y, z, r, a, t, s) {
    var f = FR[k], B, i, im, big = r > 1.5; k = k === 'gigante' ? 'melancia' : k; B = base(x, y, z, r, a, t, s);
    if (k === 'maca') { egg3(K, B, 'ball', 0, 0, 0, 1.02, 0.94, 1.02, f[0]); egg3(K, B, 'dot', 0, 0.9, 0, 0.3, 0.05, 0.3, '#b92c26', { ink: false, edge: false }); K.rod(B.p(0, 0.85, 0), B.p(0.12, 1.28, 0), r * 0.07, f[2]); leaf3(K, B, 1.05, 1.4, 0.35, 0.75); }
    else if (k === 'laranja') { egg3(K, B, 'ball', 0, 0, 0, 1, 1, 1, f[0]); for (i = 0; i < 9; i++) dot3(K, B, i * 2.4, -0.9 + i * 0.2, 0.97, 0.06, '#d96a20'); egg3(K, B, 'dot', 0, 0.97, 0, 0.16, 0.08, 0.16, '#23804a'); leaf3(K, B, 0.98, 0.6, 0.3, 0.7); }
    else if (k === 'kiwi') { egg3(K, B, 'ball', 0, 0, 0, 0.94, 1.12, 0.94, f[0]); egg3(K, B, 'dot', 0, 1.08, 0, 0.17, 0.1, 0.17, '#5e3d20'); egg3(K, B, 'dot', 0, -1.1, 0, 0.12, 0.07, 0.12, '#5e3d20'); for (i = 0; i < 10; i++) dot3(K, B, i * 2.4, -0.9 + i * 0.19, 0.98, 0.045, '#7d5029'); }
    else if (k === 'morango') { egg3(K, B, 'ball', 0, 0.2, 0, 0.98, 0.76, 0.98, f[0]); egg3(K, B, 'ball', 0, -0.2, 0, 0.78, 0.98, 0.78, f[0]); for (i = 0; i < 14; i++) { im = -0.65 + i * 0.085; dot3(K, B, i * 2.4, im, im > -0.1 ? 1 : 0.95, 0.065, '#ffe983'); } for (i = 0; i < 5; i++) leaf3(K, B, 0.88, i * 1.257, 0.05, 0.72); K.rod(B.p(0, 0.9, 0), B.p(0.05, 1.25, 0), r * 0.06, '#23804a'); }
    else if (k === 'abacaxi') { egg3(K, B, 'ball', 0, 0, 0, 0.84, 1, 0.84, f[0]); for (i = 0; i < 22; i++) { im = -1.05 + Math.floor(i / 6) * 0.62; var q = Math.cos(im) * 0.83, u = i * 1.047 + Math.floor(i / 6) * 0.52; egg3(K, B, 'dot', Math.sin(u) * q, Math.sin(im) * 0.98, Math.cos(u) * q, 0.09, 0.09, 0.09, f[2], { ink: false, edge: false }); } for (i = 0; i < 6; i++) leaf3(K, B, 0.82, i * 1.047, 0.85, 0.85, i % 2 ? '#2fae62' : '#35d07f'); leaf3(K, B, 0.85, 0, 1.5, 1.05); }
    else if (k === 'melancia') { egg3(K, B, 'ball', 0, 0, 0, 1, 1, 1, f[0]); for (i = 0; i < 4; i++) { u = i * PI / 4; q = [0, 1, 2].map(function (j) { return (B.X[j] * Math.cos(u) + B.Z[j] * Math.sin(u)) * r * 0.965; }); im = [0, 1, 2].map(function (j) { return (B.Z[j] * Math.cos(u) - B.X[j] * Math.sin(u)) * r * (big ? 1.5 : 1.7); }); K.solid('torus', B.c, q, mul3(B.Y, r * 0.965), im, '#1b7a42', { ink: false, edge: false }); } K.rod(B.p(0, 0.95, 0), B.p(0.1, 1.2, 0), r * 0.05, '#7a4a21'); }
    else if (k === 'coco') { egg3(K, B, 'ball', 0, 0, 0, 1, 1, 1, f[0]); for (i = 0; i < 3; i++) dot3(K, B, i * 2.09, 1.15, 0.95, 0.13, INK); for (i = 0; i < 12; i++) dot3(K, B, i * 2.4, -1 + i * 0.16, 0.98, 0.05, '#6b4329'); }
    else if (k === 'ouro') { egg3(K, B, 'ball', 0, 0, 0, 1, 0.96, 1, f[0]); im = K.label('50', INK); K.pic(im, [x, y, z - r * 1.01], r * 0.95 * im.width / im.height, r * 0.95); K.rod(B.p(0, 0.85, 0), B.p(0.12, 1.28, 0), r * 0.07, '#7a4a21'); leaf3(K, B, 1.05, 1.4, 0.35, 0.75); }
    else { egg3(K, B, 'ball', 0, 0, 0, 1, 1, 1, '#34343f'); egg3(K, B, 'cyl', 0.5, 0.86, 0, 0.24, 0.3, 0.24, '#55555e'); K.tube(B.p(0.5, 1, 0), B.p(0.62, 1.25, 0), r * 0.06, '#e0a458'); K.tube(B.p(0.62, 1.25, 0), B.p(1, 1.2, 0), r * 0.06, '#e0a458'); K.solid('ball', B.p(1.05, 1.2, 0), [r * 0.16, 0, 0], [0, r * 0.16, 0], [0, 0, r * 0.16], '#ffce1f', { ink: false, flat: true }); egg3(K, B, 'dot', 0, 0, -0.86, 0.5, 0.5, 0.17, '#f0443a'); K.rod(B.p(-0.2, -0.2, -1.03), B.p(0.2, 0.2, -1.03), r * 0.07, '#ffffff', { ink: false }); K.rod(B.p(0.2, -0.2, -1.03), B.p(-0.2, 0.2, -1.03), r * 0.07, '#ffffff', { ink: false }); }
  }
  function half3(K, p, z) {   // meia fruta: casca embaixo, polpa na face reta
    var f = FR[p.k], r = f[3], B = base(p.x * (14 + z) / 14, p.y * (14 + z) / 14, z, r * (14 + z) / 14, -p.a, -0.5 - p.t * (1.2 + Math.abs(p.w) * 0.35), p.a), i, no = { ink: false, edge: false, flat: true }, M = p.k === 'melancia' || p.k === 'gigante', b = r * (14 + z) / 14;
    K.solid('dome', B.c, mul3(B.X, b), mul3(B.Y, -b), mul3(B.Z, b), f[0]);
    egg3(K, B, 'cyl', 0, 0.015, 0, 0.95, 0.03, 0.95, M ? '#d9f7c4' : p.k === 'laranja' ? '#fff3cf' : f[1], no); if (M || p.k === 'laranja') egg3(K, B, 'cyl', 0, 0.035, 0, 0.84, 0.03, 0.84, f[1], no);
    if (p.k === 'kiwi') egg3(K, B, 'cyl', 0, 0.035, 0, 0.3, 0.03, 0.3, '#f2ffd9', no); if (p.k === 'coco') egg3(K, B, 'cyl', 0, 0.035, 0, 0.62, 0.03, 0.62, '#d8f0f5', no);
    if (p.k === 'laranja') for (i = 0; i < 4; i++) K.rod(B.p(Math.cos(i * PI / 4) * 0.82, 0.05, Math.sin(i * PI / 4) * 0.82), B.p(-Math.cos(i * PI / 4) * 0.82, 0.05, -Math.sin(i * PI / 4) * 0.82), b * 0.035, '#fff3cf', no);
    if (M || p.k === 'kiwi' || p.k === 'maca') for (i = 0; i < (p.k === 'maca' ? 2 : 9); i++) egg3(K, B, 'dot', Math.cos(i * (p.k === 'maca' ? 3.14 : 0.7)) * (p.k === 'maca' ? 0.2 : 0.52), 0.06, Math.sin(i * (p.k === 'maca' ? 3.14 : 0.7)) * 0.52, 0.07, 0.04, 0.07, f[2], no);
  }
  function pieces3(K) { var i, p, q = []; for (i = 0; i < pieces.length; i++) { p = pieces[i]; p.t += K.dt; p.vy -= 10 * K.dt; p.x += p.vx * K.dt; p.y += p.vy * K.dt; p.a += p.w * K.dt; if (p.y > -6.5 && p.t < 3) { q.push(p); half3(K, p, p.k === 'gigante' ? 0 : -(i % 5) * 0.7); } } pieces = q; }
  function fruits3(K, S) {
    var i, j, f, k, r, x, y, z, m, a, no = { ink: false, edge: false, flat: true };
    for (i = 0; i < S.fr.length; i++) (function (f) {
      k = KS[f.k]; z = k === 'gigante' ? 0 : -(f.id % 6) * 0.8; m = (14 + z) / 14; r = FR[k][3] * m; x = f.x * m; y = f.y * m;   // z diferente para não se atravessarem, no mesmo lugar da tela
      if (k === 'gigante') { GK = Math.max(0, GK - K.dt * 6); fruit3(K, k, x, y, z, r * (1 + GK * 0.06), Math.sin(K.time * 2) * 0.08 + Math.sin(K.time * 60) * GK * 0.05, -0.25, K.time * 0.7); late.push(function () { var q = FR[k = 'gigante'][3] * K.u, X = K.ux(f.x), Y = K.uy(f.y); K.meter(X - 130, Y + q + 14, 260, 26, f.hp / (9 + S.ps.length * 7), '#35d07f'); K.text('CORTE SEM PARAR!', X, Y - q - 26, 40, '#fff', 'center', INK); }); return; }
      if (k === 'bomba') { a = Math.sin(K.time * 14); K.torus([x, y, z + r * 0.4], r * (1.38 + a * 0.08), a > 0 ? '#f0443a' : '#ffffff', [0, 0, 1]); fruit3(K, k, x, y, z, r, -Math.sin(K.time * 3 + f.id) * 0.3, Math.sin(K.time * 2 + f.id) * 0.15, 0); K.spawn({ kind: 'dot', x: f.x + 0.6, y: f.y + 0.75, z: z, vx: Math.random() - 0.5, vy: Math.random() * 2, vz: 0, life: 0.25, size: 0.12, color: Math.random() > 0.5 ? '#ffce1f' : '#ff8a3d', g: 2 }); return; }
      if (k === 'ouro') { for (j = 0; j < 8; j++) { a = j * PI / 4 - K.time * 1.5; K.cone([x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, z + r * 0.5], [x + Math.cos(a) * r * 1.95, y + Math.sin(a) * r * 1.95, z + r * 0.5], r * 0.24, '#fff6b8', no); } fruit3(K, k, x, y, z, r, -Math.sin(K.time * 4) * 0.15, 0, 0); return; }
      if (f.d >= 0) { K.disc(x, y, z + r * 1.1, r * (k === 'melancia' ? 1.1 : 1.55) * 1.05, 'rgba(15,15,20,.35)', null, 'z'); fruit3(K, k, x, y, z, 0.86 * m, 0, -0.15, K.time * 0.8 + f.id); return; }
      a = K.time * (f.id % 2 ? 1.3 : -1.1) + f.id; fruit3(K, k, x, y, z, r, -a, Math.sin(K.time * 1.7 + f.id * 2) * 0.7, K.time * 1.5 + f.id);
    })(S.fr[i]);
  }

  function dojo(K) {
    var i, j, x, w, no = { ink: false }, Z = 8.6, p, a, W2 = '#8f5238';
    K.box(0, -7, 9, 40, 16, 0.4, '#7a4530', { stroke: null });
    for (i = -1; i < 2; i++) {   // painéis de papel com moldura de verdade
      w = 7.1; x = i * 7.9; K.poly([[x - w / 2, -3.2, Z], [x + w / 2, -3.2, Z], [x + w / 2, 4.9, Z], [x - w / 2, 4.9, Z]], '#f6e5bd', null);
      for (j = 1; j < 5; j++) if (i || j < 2 || j > 3) K.rbox(x - w / 2 + j * w / 5, 0.85, Z - 0.08, 0.1, 8.1, 0.12, 0, '#c79a63'); for (j = 1; j < 5; j++) if (i || j === 1 || j === 4) K.rbox(x, -3.2 + j * 1.62, Z - 0.08, w, 0.1, 0.12, 0, '#c79a63');
      K.rbox(x - w / 2, 0.85, Z - 0.15, 0.24, 8.3, 0.3, 0, '#5e3222'); K.rbox(x + w / 2, 0.85, Z - 0.15, 0.24, 8.3, 0.3, 0, '#5e3222'); K.rbox(x, 4.95, Z - 0.15, w + 0.24, 0.26, 0.3, 0, '#5e3222'); K.rbox(x, -3.2, Z - 0.15, w + 0.24, 0.3, 0.3, 0, '#5e3222');
    }
    K.disc(0, 0.85, Z - 0.3, 3.2, '#ffb45e', null, 'z'); K.solid('ball', [0, 1.3, Z - 0.3], [1.35, 0, 0], [0, 1.35, 0], [0, 0, 0.25], '#f0443a');   // janela redonda: sol e montanhas
    p = [[-3.05, -0.1], [-1.2, 0.9], [-0.35, 0.2], [0.9, 1.25], [3.1, 0]]; for (i = 0; i <= 10; i++) { a = -0.27 - i * (PI - 0.54) / 10; p.push([Math.cos(a) * 3.2, 0.85 + Math.sin(a) * 3.2]); } K.poly(p.map(function (q) { return [q[0], q[1], Z - 0.6]; }), '#8c4a7a', INK, 2);
    K.solid('torus', [0, 0.85, Z - 0.5], [3.25, 0, 0], [0, 3.25, 0], [0, 0, 3.6], '#5e3222');
    K.box(0, -5.5, 5.7, 40, 1.9, 6.6, '#a8653e', { top: '#c07c4c', stroke: null }); for (i = -9; i < 10; i++) K.path([[i * 1.5, -3.59, 2.4], [i * 1.5, -3.59, 8.5]], 'rgba(60,24,24,.45)', 0.05); K.rbox(0, -3.62, 2.42, 40, 0.3, 0.16, 0, '#7a4530');   // tablado
    for (i = -1; i < 2; i += 2) { K.box(i * 9.3, -3.6, 5.5, 0.9, 11, 0.9, W2, no); K.box(i * 9.3, -3.6, 5.5, 1.2, 0.5, 1.2, '#5e3222', no); }
    K.box(0, 5.1, 5, 40, 0.7, 0.8, W2, no);
    for (i = 0; i < 4; i++) { x = [-6.6, -3.9, 3.9, 6.6][i]; a = Math.sin(K.time * 1.2 + i) * 0.1; w = i % 3 ? 4 : 3.3; K.rod([x, 5.2, 5], [x + a * 0.6, w + 0.7, 5], 0.03, INK, { ink: false }); K.egg(x + a, w, 5, 0.55, 0.62, 0.55, i % 2 ? '#ff8a3d' : '#f0443a'); K.cyl(x + a * 0.9, w + 0.52, 5, 0.26, 0.16, '#26262f'); K.cyl(x + a * 1.1, w - 0.68, 5, 0.26, 0.16, '#26262f'); K.rod([x + a * 1.1, w - 0.68, 5], [x + a * 1.4, w - 1.1, 5], 0.05, '#ffce1f'); }
    for (i = -1; i < 2; i += 2) K.rod([6.9 + i * 1.15, -3.6, 6], [6.9 + i * 1.15, -0.5, 6], 0.11, '#5e3222'); K.rod([5.4, -0.5, 6], [8.4, -0.5, 6], 0.13, '#5e3222'); K.solid('cyl', [6.9, -1.9, 6], [0.92, 0, 0], [0, 0, 0.16], [0, 0.92, 0], '#ffce1f'); K.solid('dot', [6.9, -1.9, 5.9], [0.3, 0, 0], [0, 0.3, 0], [0, 0, 0.16], '#e0a51f');   // gongo
    K.solid('cyl', [-6.9, -2.45, 6], [1.05, 0, 0], [0, 0, 1.3], [0, 1.05, 0], '#f0443a'); K.solid('cyl', [-6.9, -2.45, 5.32], [0.92, 0, 0], [0, 0, 0.1], [0, 0.92, 0], '#fff3cf'); K.rod([-7.9, -3.6, 5.6], [-7.3, -2.9, 5.6], 0.12, '#5e3222'); K.rod([-5.9, -3.6, 5.6], [-6.5, -2.9, 5.6], 0.12, '#5e3222');   // tambor
  }
  function bamboo(K) {
    var i, j, n, x, y, z, r, k, c, a; K.solid('ball', [6.6, 3.4, 20], [3.2, 0, 0], [0, 3.2, 0], [0, 0, 0.6], '#e9f5b8', { edge: false });
    for (j = 0; j < 3; j++) { n = 11 + j; z = [15, 9, 4][j]; k = 8.6 * (14 + z) / 14; r = [0.24, 0.27, 0.27][j]; c = ['#27805f', '#2f9468', '#45b87a'][j];
      for (i = 0; i < n; i++) { x = -k + 2 * k * (i + 0.5 + (i * 7 % 5) * 0.08) / n; if (j === 2 && Math.abs(x) < k * 0.62) continue; a = Math.sin(K.time * 0.6 + i + j) * 0.12; K.rod([x, -9, z + i % 3 * 0.5], [x + a, 10, z + i % 3 * 0.5], r, c, { ink: j > 0 }); for (y = -5 + (i * 37 % 20) / 10; y < 9; y += j ? 2.1 : 4.2) K.cyl(x + a * (y + 9) / 19, y, z + i % 3 * 0.5, r * 1.2, 0.12, j ? '#1f6b4a' : '#1f6b52'); if (j) for (y = -1 + i * 53 % 4; y < 7; y += 4) { k = i % 2 ? 1 : -1; K.solid('ball', [x + k * 0.75, y + 0.25, z - 0.1], [0.6, 0.25 * k, 0], [-0.06 * k, 0.14, 0], [0, 0, 0.1], '#6fd68f'); k = 8.6 * (14 + z) / 14; } } }
    for (i = 0; i < 12; i++) K.dome(-13 + i * 2.35, -5.6, 3.6 + i % 2, 1.9, 2.1 + i % 3 * 0.35, i % 2 ? '#1c5c47' : '#174f3d');
  }
  function burst3(K) {
    var i, j, a; for (i = 0; i < 14; i++) { a = i / 14 * PI * 2 + 0.1 + K.time * 0.03; K.cone([Math.cos(a) * 22, -0.4 + Math.sin(a) * 22, 9], [0, -0.4, 15], 2.5, i % 2 ? '#ff9f55' : '#ffab63', { ink: false, edge: false, flat: true }); }
    for (j = 0; j < 4; j++) for (i = 0; i < 20; i++) K.solid('dot', [-11.5 + i * 1.2 + j % 2 * 0.6, -5.75 + j * 0.56, 3.2 + j * 0.9], [0.52 - j * 0.1, 0, 0], [0, 0.52 - j * 0.1, 0], [0, 0, 0.52 - j * 0.1], j % 2 ? '#ff6a4a' : '#f0443a', { ink: j < 2 });
  }
  function lake(K, S) {
    var i, j, x, z, y = -2.95, k, D, hw, a, no = { ink: false };
    K.solid('ball', [0, 3.2, 30], [5, 0, 0], [0, 5, 0], [0, 0, 1], '#f0443a', { edge: false });
    for (i = 0; i < 7; i++) { x = [-21, -14, -7.5, 0.5, 7.5, 14.5, 21][i]; k = [4.4, 7.6, 4.8, 5.6, 4.3, 8.4, 5][i]; z = 19 + i % 2 * 3; K.cone([x, y - 0.5, z], [x, y + k, z], k * 0.85, i % 2 ? '#c2688f' : '#a85680'); if (k > 7) K.cone([x, y + k * 0.7, z - 0.02], [x, y + k * 1.02, z], k * 0.285, '#ffffff'); }
    K.cloud(-9 + K.time * 0.05 % 4, 5.2, 24, 0.9, '#ffe9cf'); K.cloud(10 + K.time * 0.04 % 4, 6.2, 24, 1, '#ffe9cf');
    K.floor(-40, -6, 40, 24, '#2386be', null, y); K.floor(-40, 10, 40, 24, '#3b9ccc', null, y);
    for (i = 0; i < 26; i++) { z = -3 + i * 0.75; x = (i * 7.77 + K.time * (0.25 + (26 - i) * 0.02)) % 30 - 15; K.path([[x, y, z], [x + 0.5, y, z + 0.1], [x + 1, y, z]], 'rgba(255,255,255,.6)', 0.07); }
    for (i = -1; i < 2; i += 2) { K.cyl(-8.2 + i * 1.25, y - 0.6, 6, 0.19, 4.4, '#f0443a'); K.cyl(-8.2 + i * 1.25, y - 0.1, 6, 0.27, 0.4, '#26262f'); } K.rbox(-8.2, y + 3, 6, 3.5, 0.24, 0.26, 0, '#f0443a'); K.rbox(-8.2, y + 3.95, 6, 4.3, 0.34, 0.5, 0, '#f0443a'); K.rbox(-8.2, y + 4.2, 6, 4.7, 0.2, 0.7, 0, '#26262f'); K.rbox(-8.2, y + 3.45, 6, 0.3, 0.7, 0.2, 0, '#ffce1f');
    for (i = 0; i < S.duels.length; i++) {
      D = S.duels[i]; hw = S.half + 26 / K.u; for (j = -1; j < 2; j++) for (z = -1; z < 2; z += 2) K.cyl(D.cx + j * hw * 0.8, -6, z * 0.85, 0.2, 4, '#7a4530');
      for (j = 0; j < 12; j++) K.box(D.cx - hw + (j + 0.5) * hw / 6, DECK - 0.5, 0, hw / 6 - 0.03, 0.5, 2.5, j === 0 || j === 11 ? '#f0443a' : j % 2 ? '#e4b072' : '#d9a264', { side: j === 0 || j === 11 ? '#b8322a' : '#b87a3e' }); K.floor(D.cx - 0.05, -1.25, D.cx + 0.05, 1.25, '#ffffff', null, DECK + 0.01);
      for (j = -1; j < 2; j += 2) { K.cyl(D.cx + j * hw * 0.97, DECK, 1.1, 0.1, 0.8, '#7a4530'); K.egg(D.cx + j * hw * 0.97, DECK + 1, 1.1, 0.22, 0.25, 0.22, '#ffce1f'); }
    }
  }
  function ninja3(K, S, f, sc) {
    var A = AN['d' + f.id] || (AN['d' + f.id] = { p: null, t: 0 }), T = poseOf(f), k, i, col = K.color(f.id), a, lean, bob = Math.sin(K.time * 5 + f.id * 2) * 0.03, fall = f.st === 'fall', ox = f.x, oy = DECK, rot = 0, cr, sr, hx, hy, h, e, img, px = K.ux(f.x + f.d * 0.06 * sc), py = K.uy(DECK) - 2.55 * K.u * sc, u = K.u * sc;
    if (!A.p) A.p = T.slice(); k = 1 - Math.exp(-K.dt * (f.st === 'rec' ? 38 : f.st === 'wind' ? 20 : 24)); for (i = 0; i < 3; i++) A.p[i] += (T[i] - A.p[i]) * k; T = A.p;
    lean = f.st === 'wind' ? -0.16 : f.st === 'rec' ? 0.22 : f.st === 'stun' ? -0.28 + Math.sin(K.time * 22) * 0.05 : 0; A.l = (A.l || 0) + (lean - (A.l || 0)) * k;
    if (fall) { if (f.f > 1) return; ox -= f.d * f.f * 1.6 * sc; oy -= (-1.6 * f.f + 5.2 * f.f * f.f) * sc; rot = f.d * f.f * 5; } else K.shade(ox, 0, 0.62 * sc, 0.3, DECK + 0.01);
    if (f.st === 'win') oy += Math.abs(Math.sin(K.time * 9)) * 0.3 * sc; cr = Math.cos(rot); sr = Math.sin(rot);
    function V(x, y, z) { x *= f.d; y -= 1; return [ox + (x * cr - y * sr) * sc, oy + (1 + x * sr + y * cr) * sc, z * sc]; }
    function P(a1, b, z) { return V(a1 + A.l * b * 0.55, b, z); }
    function limb(p, q, w, cl) { K.tube(p, q, w * sc / 2, cl); }
    hx = T[0] + A.l * T[1] * 0.55; hy = T[1] + bob; a = T[2] * PI / 180; h = [hx, hy]; function H(d, n, z) { return V(h[0] + Math.cos(a) * d - Math.sin(a) * n, h[1] + Math.sin(a) * d + Math.cos(a) * n, z); }
    limb(P(0, 0.75, 0.12), V(-0.3, 0.12, 0.16), 0.24, '#2b2b45'); limb(P(0, 0.75, -0.12), V(0.32, 0.12, -0.16), 0.24, '#2b2b45'); limb(V(-0.34, 0.08, 0.16), V(-0.18, 0.08, 0.16), 0.17, '#1c1c26'); limb(V(0.3, 0.08, -0.16), V(0.48, 0.08, -0.16), 0.17, '#1c1c26');
    limb(P(0, 0.78, 0), P(0.03, 1.22 + bob, 0), 0.54, col); K.rod(P(0, 0.76, 0), P(0, 0.9, 0), 0.285 * sc, '#26262f'); K.path([P(-0.14, 1.45, -0.24), P(0.06, 1.02, -0.3), P(0.2, 1.45, -0.24)], '#ffffff', 0.07 * sc);
    limb(P(-0.02, 1.3, 0.3), H(-0.16, 0, 0), 0.17, col);
    e = P(0.06, 1.8 + bob * 1.4, 0); k = 0.37 * sc; K.solid('ball', e, [k, 0, 0], [0, k, 0], [0, 0, k], col); img = K.faceCanvas(f.id); K.pic(img, [e[0], e[1] - k * 0.19, e[2] - k * 0.55], k * 2.7, k * 2.7, { roll: rot, near: k * 0.6 });
    K.solid('cyl', [e[0], e[1] + k * 0.42, e[2]], [k * 0.98, 0, 0], [0, k * 0.34, 0], [0, 0, k * 0.98], '#f0443a');
    for (i = 0; i < 2; i++) { a = a; K.path([P(-0.3, 1.94 + bob, 0.05), P(-0.58, 2 + Math.sin(K.time * 8 + i) * 0.08 - i * 0.08, 0.1), P(-0.88 + i * 0.14, 1.88 - i * 0.16 + Math.sin(K.time * 9 + i * 2) * 0.08, 0.12)], '#f0443a', 0.1 * sc); }
    K.rod(H(-0.3, 0, -0.34), H(0.06, 0, -0.34), 0.055 * sc, '#26262f'); K.rod(H(0.06, 0, -0.34), H(0.13, 0, -0.34), 0.17 * sc, '#ffce1f');   // espada
    e = f.h ? '#a8e6ff' : f.st === 'wind' && Math.sin(K.time * 40) > 0 ? '#ffce1f' : '#ffffff'; i = H(0.78, 0, -0.34); K.solid('box', i, mul3([f.d * (Math.cos(a) * cr) - Math.sin(a) * sr, Math.sin(a) * cr + f.d * Math.cos(a) * sr, 0], 1.3 * sc), mul3([-f.d * Math.sin(a) * cr - Math.cos(a) * sr, Math.cos(a) * cr - f.d * Math.sin(a) * sr, 0], 0.13 * sc), [0, 0, 0.05 * sc], e); K.cone(H(1.42, 0, -0.34), H(1.6, 0.04, -0.34), 0.065 * sc, e);
    limb(P(0.14, 1.3, -0.3), H(0, 0, -0.34), 0.18, col); i = H(0, 0, -0.34); K.ball(i[0], i[1], i[2], 0.12 * sc, '#e0a878');
    late.push(function () {
      var c = K.ctx, j, y = K.uy(DECK); if (f.st === 'stun') for (j = 0; j < 3; j++) K.text('★', px + Math.cos(K.time * 6 + j * 2.1) * 0.42 * u, y - 2.32 * u + Math.sin(K.time * 6 + j * 2.1) * 0.1 * u, 0.3 * u, '#ffce1f', 'center', INK);
      if (f.st === 'wind') { circle(c, px, py - 0.3 * u, 0.36 * u, '#f0443a', INK, 5); arrow(c, px, py - 0.3 * u, 0.17 * u, f.dir === 'v' ? PI / 2 : f.d > 0 ? 0 : PI, '#fff'); }
      else if (f.h) { circle(c, px, py - 0.3 * u, 0.32 * u, '#3db4f2', INK, 5); c.lineWidth = 0.12 * u; c.lineCap = 'round'; c.strokeStyle = '#fff'; c.beginPath(); if (f.hor) { c.moveTo(px - 0.18 * u, py - 0.3 * u); c.lineTo(px + 0.18 * u, py - 0.3 * u); } else { c.moveTo(px, py - 0.48 * u); c.lineTo(px, py - 0.12 * u); } c.stroke(); }
    });
  }
  function scene3(K, S) {
    late = []; var i, lv = S.lv, n = { classico: ['#7a4530', '#5e3222'], direcao: ['#123f31', '#2c8a68'], frenesi: ['#ff8a3d', '#ff9f55'] }[lv] || ['#ff9a4a', '#ffdb9a']; i = K.ctx.createLinearGradient(0, 0, 0, K.H); i.addColorStop(0, n[0]); i.addColorStop(1, n[1]); K.ctx.fillStyle = i; K.ctx.fillRect(0, 0, K.W, K.H);
    if (lv === 'classico') dojo(K); else if (lv === 'direcao') bamboo(K); else if (lv === 'frenesi') burst3(K); else if (S.duels) lake(K, S);
  }

  var game = {
    title: 'Ninja das frutas', color: '#35d07f', bg: '#7a4530', lerp: ['x', 'y', 'f'], snap: 3, delay: .03,
    draw: function (K, S) { if (K.three) scene3(K, S); else K.ctx.drawImage(backdrop(K, S.lv), 0, 0); if (S.duels) duel(K, S); else field(K, S); },
    fx: function (K, f, S) {
      var i, c, k, a, r, col = f.by >= 0 ? K.color(f.by) : '#fff', y;
      if (f.k === 'slash') { slashes.push({ x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, c: col, t: 0 }); K.sfx('throw'); return; }
      if (f.k === 'cut') {
        k = FR[f.f]; r = k[3]; a = f.a; for (i = 0; i < 2; i++) { c = i ? 1 : -1; pieces.push({ k: f.f, x: f.x - Math.sin(a) * c * r * .3, y: f.y + Math.cos(a) * c * r * .3, vx: -Math.sin(a) * c * 2.6 + Math.cos(a) * 1.2, vy: Math.cos(a) * c * 2.2 + 2.6, a: -a + (c > 0 ? PI : 0), w: c * (2 + Math.random() * 3), t: 0 }); } if (pieces.length > 40) pieces.splice(0, pieces.length - 40);
        splat(K, f.x, f.y, r * 1.25, f.f === 'coco' ? '#fff' : f.f === 'maca' ? '#ffe9a0' : k[1]); K.burst(f.x, f.y, 0, k[1], f.f === 'gigante' ? 40 : 9, f.f === 'gigante' ? 8 : 4.5, .6, .24, 3); K.sfx(f.f === 'ouro' ? 'power' : f.f === 'gigante' ? 'boom' : 'pop'); if (f.f === 'gigante') { K.shake(20); K.confetti(40); }
        pop(f.x, f.y + .3, '+' + f.pts, f.pts >= 50 ? '#ffce1f' : f.pts > 15 ? '#ffe983' : '#fff', f.pts >= 50 ? 60 : f.pts > 15 ? 44 : 32); return;
      }
      if (f.k === 'nick') { GK = 1; K.burst(f.x, f.y, 0, '#ff4d5e', 8, 6, .5, .28, 3); K.sfx('hit'); K.shake(5); pop(f.x + Math.random() * 3 - 1.5, f.y + Math.random() * 2, '+5', col, 34); return; }
      if (f.k === 'boom') { flash = .32; K.shake(26); K.sfx('boom'); K.burst(f.x, f.y, 0, '#ff8a3d', 22, 8, .7, .4, 3); K.burst(f.x, f.y, 0, '#26262f', 14, 5, .9, .5, 3); K.ring(f.x, f.y, 0, '#ffce1f', 3, .5); pop(f.x, clamp(f.y + .4, -3, 2.4), '-30', '#f0443a', 64); return; }
      if (f.k === 'wrong') { K.sfx('out'); pop(f.x, f.y + .9, 'LADO ERRADO', '#f0443a', 40); return; }
      if (f.k === 'combo') { K.sfx('goal'); pop(f.x, f.y, 'COMBO ' + f.n + '!  +' + f.n * 10, col, 58); return; }
      y = DECK + 2;
      if (f.k === 'go') { K.sfx('go'); return; }
      if (f.k === 'hit') { K.sfx(f.q ? 'boom' : 'hit'); K.shake(f.q ? 14 : 7); K.burst(f.x, y, 0, f.q ? '#ffce1f' : '#fff', f.q ? 16 : 9, 5, .4, .2, 1.5); if (f.d === 'v') slashes.push({ x0: f.x - .2, y0: y + 1.7, x1: f.x + .1, y1: y - 1.5, c: col, t: 0 }); else { i = byId(S.ps, f.by); i = i ? i.d : 1; slashes.push({ x0: f.x - i * 1.7, y0: y, x1: f.x + i * 1.3, y1: y, c: col, t: 0 }); } if (f.q) pop(f.x, -3, 'ACERTOU EM CHEIO!', '#ffce1f', 40); return; }
      if (f.k === 'parry') { K.sfx('bump'); K.shake(8); K.burst(f.x, y, 0, '#ffce1f', 14, 6, .35, .16, 2); K.ring(f.x, y, 0, '#a8e6ff', 1.3, .35); pop(f.x, -3, f.q ? 'DEFESA PERFEITA!' : 'DEFENDEU!', '#a8e6ff', 42); return; }
      if (f.k === 'clash') { K.sfx('zap'); K.shake(10); K.burst(f.x, y, 0, '#ffce1f', 18, 7, .4, .16, 2); pop(f.x, -3, 'TIM!', '#ffce1f', 50); return; }
      if (f.k === 'splash') { K.sfx('splash'); K.shake(12); for (i = 0; i < 3; i++) K.burst(f.x, -3.2, 0, i ? '#a8e6ff' : '#fff', 12, 3, .9, .4, 7); K.ring(f.x, -3.2, 0, '#fff', 2, .6); pop(f.x, -1.2, 'TCHIBUM!', '#a8e6ff', 54); return; }
      if (f.k === 'win') K.sfx('goal');
    },
    hud: function (slot, S) { var p = S.duels ? null : byId(S.ps, slot), m = p && S.lv === 'direcao' ? Math.min(4, 1 + Math.floor(p.sk / 5)) : 1; return { text: S.txt[slot] + (m > 1 ? ' x' + m : '') }; },
  };
  if (window.MotionTV) window.MotionTV.register('ninja', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('ninja', game); }); }
})();
