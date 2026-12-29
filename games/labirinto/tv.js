// TV do Labirinto: tabuleiro visto de cima. Piso e paredes ficam prontos em telas à parte; a inclinação é só um
// deslocamento entre base e topo das paredes, então 4 tabuleiros custam poucas cópias por quadro. ES5 (TV antiga).
(function () {
  'use strict';
  var INK = '#0f0f14', BR = 0.22, art = null, mode = {}, info = {};
  var LOOK = {
    corrida: { bg: '#2f8f86', bg2: '#2a837b', a: '#f8e6bd', b: '#f1d8a4', top: '#d98a45', side: '#7c4519', rim: '#c9a05c' },
    coleta: { bg: '#5b4bb0', bg2: '#5344a5', a: '#c9f0d6', b: '#b9e7c9', top: '#ff7ac0', side: '#a83b78', rim: '#7fbf97' },
    equilibrio: { bg: '#e2794b', bg2: '#d96f42', a: '#dcedfb', b: '#cbe2f6', top: '#3db4f2', side: '#1f6c99', rim: '#92b9d8' },
    movel: { bg: '#3a5f9e', bg2: '#345693', a: '#efeaf8', b: '#e4ddf3', top: '#ffce1f', side: '#a37b00', rim: '#b3a8d0' },
  };
  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); fn(c.getContext('2d'), w, h); return c; }
  function shape(c, pts, fill, lw) { c.beginPath(); for (var i = 0; i < pts.length; i += 2) if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); } }
  function circle(c, x, y, r, fill, lw, stroke) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.strokeStyle = stroke || INK; c.stroke(); } }
  function starPts(r) { var p = [], i, q; for (i = 0; i < 10; i++) { q = i % 2 ? r * 0.46 : r; p.push(Math.sin(i * Math.PI / 5) * q, -Math.cos(i * Math.PI / 5) * q); } return p; }
  function chev(c, x, y, a, r, color, lw) { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-r * 0.5, -r); c.lineTo(r * 0.5, 0); c.lineTo(-r * 0.5, r); c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = color; c.stroke(); c.restore(); }

  // onde fica cada tabuleiro na tela: meio (px) e tamanho da casa (px)
  function layout(K, C, n) {
    var one = C.lv !== 'corrida', k = one ? 1 : n, U = K.u, w = 15.7 / k - (k > 1 ? 0.22 : 0.3), s = Math.min(w / (C.w + 0.5), 6.98 / (C.h + 0.5)) * U, L = [], i;
    for (i = 0; i < k; i++) L.push({ x: K.W / 2 + ((i - (k - 1) / 2) * 15.7 / k - (C.lv === 'equilibrio' ? 1.75 : 0)) * U, y: K.H * 0.522, s: s });
    return L;
  }
  function build(K, C, s) {
    var L = LOOK[C.lv] || LOOK.corrida, M = Math.round(s * 0.25), W = C.w * s + M * 2, H = C.h * s + M * 2, X = function (x) { return M + x * s; }, Y = function (y) { return M + (C.h - y) * s; };
    art = { n: C.n, W: K.W, s: s, M: M, w: W, h: H };
    art.bg = mk(K.W, K.H, function (c, w, h) { var i, q = w / 16; c.fillStyle = L.bg; c.fillRect(0, 0, w, h); c.fillStyle = L.bg2; for (i = -10; i < 20; i += 2) shape(c, [i * q, h, (i + 1) * q, h, (i + 10) * q, 0, (i + 9) * q, 0], L.bg2); });
    art.floor = mk(W, H, function (c) {
      var i, j, q, x, y, r, a, b; c.fillStyle = L.a; c.fillRect(0, 0, W, H); c.fillStyle = L.b;
      for (i = 0; i < C.w; i++) for (j = 0; j < C.h; j++) if ((i + j) % 2) c.fillRect(X(i), Y(j + 1), s, s);
      for (i = 0; i < C.zones.length; i++) { q = C.zones[i]; x = X(q[1]); y = Y(q[4]); a = (q[3] - q[1]) * s; b = (q[4] - q[2]) * s; c.fillStyle = q[0] === 'i' ? '#b5ebff' : q[0] === 'f' ? '#c8f2d8' : '#8b87a3'; c.fillRect(x, y, a, b); if (q[0] === 'i') { c.strokeStyle = '#fff'; c.lineWidth = s * 0.07; c.lineCap = 'round'; for (j = 0; j < 5; j++) { r = x + a * (0.12 + j * 0.18); c.beginPath(); c.moveTo(r, y + b * (0.3 + (j % 2) * 0.35)); c.lineTo(r + s * 0.22, y + b * (0.12 + (j % 2) * 0.35)); c.stroke(); } } c.lineWidth = 2; c.strokeStyle = 'rgba(15,15,20,.45)'; c.strokeRect(x, y, a, b); }
      for (i = 0; i < C.hint.length - 1; i++) { q = C.hint[i]; a = C.hint[i + 1]; chev(c, X(q[0]), Y(q[1]), Math.atan2(q[1] - a[1], a[0] - q[0]), s * 0.1, 'rgba(240,68,58,.55)', s * 0.06); }
      if (C.goal) { x = X(C.goal[0]); y = Y(C.goal[1]); r = s * 0.36; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? INK : '#fff'; c.fillRect(x - r + i * r / 2, y - r + j * r / 2, r / 2, r / 2); } c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(x - r, y - r, r * 2, r * 2); }
      if (C.lv !== 'coleta') { circle(c, X(C.start[0]), Y(C.start[1]), s * 0.34, 'rgba(255,255,255,.7)', 3, 'rgba(15,15,20,.5)'); }
      for (i = 0; i < C.walls.length; i++) { q = C.walls[i]; c.fillStyle = 'rgba(15,15,20,.16)'; c.fillRect(X(q[0]) + s * 0.07, Y(q[3]) + s * 0.09, (q[2] - q[0]) * s, (q[3] - q[1]) * s); }
      for (i = 0; i < C.holes.length; i++) { q = C.holes[i]; x = X(q[0]); y = Y(q[1]); r = q[2] * s; circle(c, x, y, r * 1.14, L.rim, 0); circle(c, x, y, r, INK, 0); c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); circle(c, x, y + r * 0.45, r, '#33303f', 0); c.restore(); circle(c, x, y, r, null, Math.max(2, s * 0.04)); }
    });
    function walls(fill, lw, shine) {
      return mk(W, H, function (c) {
        var i, q; for (i = 0; i < C.walls.length; i++) { q = C.walls[i]; c.fillStyle = INK; c.fillRect(X(q[0]) - lw, Y(q[3]) - lw, (q[2] - q[0]) * s + lw * 2, (q[3] - q[1]) * s + lw * 2); }
        for (i = 0; i < C.walls.length; i++) { q = C.walls[i]; c.fillStyle = fill; c.fillRect(X(q[0]), Y(q[3]), (q[2] - q[0]) * s, (q[3] - q[1]) * s); }
        if (shine) for (i = 0; i < C.walls.length; i++) { q = C.walls[i]; c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(X(q[0]) + 2, Y(q[3]) + 2, Math.max(2, (q[2] - q[0]) * s - 4), Math.max(2, s * 0.035)); }
      });
    }
    var lw = Math.max(1.5, s * 0.025); art.side = walls(L.side, lw, false); art.top = walls(L.top, lw, true);
    art.star = mk(s * 0.9, s * 0.9, function (c, w) { c.translate(w / 2, w / 2); shape(c, starPts(s * 0.27), '#ffce1f', Math.max(3, s * 0.05)); });
    art.gold = mk(s * 1.3, s * 1.3, function (c, w) { c.translate(w / 2, w / 2); shape(c, starPts(s * 0.5), '#ff8a3d', Math.max(3, s * 0.06)); shape(c, starPts(s * 0.34), '#ffce1f'); c.font = '900 ' + Math.round(s * 0.34) + 'px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('3', 0, s * 0.03); });
  }
  function ball(K, slot, x, y, r, lean) {   // slot -1 = bola de aço da equipe
    var c = K.ctx, col = slot < 0 ? '#c4ccd8' : K.color(slot); c.beginPath(); c.arc(x + r * 0.25, y + r * 0.35, r, 0, 7); c.fillStyle = 'rgba(15,15,20,.3)'; c.fill();
    circle(c, x, y, r, col, 0);
    if (slot < 0) { circle(c, x + r * 0.12, y + r * 0.14, r * 0.74, '#e6ebf2', 0); circle(c, x - r * 0.3, y - r * 0.32, r * 0.3, '#fff', 0); }
    else { c.save(); c.beginPath(); c.arc(x, y, r * 0.9, 0, 7); c.clip(); c.translate(x, y); c.rotate(lean * 0.5); c.drawImage(K.faceCanvas(slot), -r * 0.88, -r * 0.88, r * 1.76, r * 1.76); c.restore(); }
    circle(c, x, y, r, null, Math.max(3, r * 0.17)); if (slot >= 0) circle(c, x, y, r * 0.86, null, Math.max(2, r * 0.13), col);
  }
  function flag(c, x, y, s, color, t) { c.lineWidth = Math.max(3, s * 0.07); c.lineCap = 'round'; c.strokeStyle = INK; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s); c.stroke(); shape(c, [x, y - s, x + s * 0.62, y - s * 0.78 + Math.sin(t * 5) * s * 0.05, x, y - s * 0.52], color, Math.max(2, s * 0.05)); }
  function panel(K, S, C, P, b, own) {   // own: bola só deste tabuleiro (corrida) ou -1 = todas
    var c = K.ctx, s = P.s, L = LOOK[C.lv], M = art.M, w = art.w, h = art.h, x0 = -w / 2, y0 = -h / 2, tx = b.tx, ty = b.ty, i, q, a, t = K.time, X = function (x) { return (x - C.w / 2) * s; }, Y = function (y) { return (C.h / 2 - y) * s; };
    c.save(); c.translate(P.x + tx * s * 0.09, P.y - ty * s * 0.09); c.scale(1 - Math.abs(tx) * 0.022, 1 - Math.abs(ty) * 0.022);
    var fr = own >= 0 ? K.color(own) : L.side, e = s * 0.09; c.fillStyle = 'rgba(15,15,20,.35)'; c.fillRect(x0 - e + s * 0.16, y0 - e + s * 0.2, w + e * 2, h + e * 2);
    c.fillStyle = INK; c.fillRect(x0 - e - 3, y0 - e - 3, w + e * 2 + 6, h + e * 2 + 6); c.fillStyle = fr; c.fillRect(x0 - e, y0 - e, w + e * 2, h + e * 2); c.drawImage(art.floor, x0, y0);
    for (i = 0; i < C.zones.length; i++) {   // vento e esteira: setas andando
      q = C.zones[i]; if (q[0] === 'i') continue; var ex = q[0] === 'e', len = ex ? q[3] - q[1] : q[4] - q[2], sg = (ex ? q[5] : q[6]) > 0 ? 1 : -1, cnt = ex ? 5 : 3, k;
      for (k = 0; k < cnt; k++) { a = ((k / cnt + t * 0.55) % 1); var al = Math.min(1, Math.min(a, 1 - a) * 6), d = sg > 0 ? a : 1 - a; c.globalAlpha = al; if (ex) chev(c, X(q[1] + len * d), Y((q[2] + q[4]) / 2), sg > 0 ? 0 : Math.PI, s * 0.3, '#fff', s * 0.09); else { chev(c, X(q[1] + 0.45), Y(q[2] + len * d), sg > 0 ? -Math.PI / 2 : Math.PI / 2, s * 0.17, '#1f9a58', s * 0.07); chev(c, X(q[3] - 0.45), Y(q[2] + len * ((d + 0.17) % 1)), sg > 0 ? -Math.PI / 2 : Math.PI / 2, s * 0.17, '#1f9a58', s * 0.07); } }
      c.globalAlpha = 1;
    }
    if (C.lv === 'corrida') for (i = 0; i < C.cps.length; i++) flag(c, X(C.cps[i][0]) - s * 0.08, Y(C.cps[i][1]) + s * 0.16, s * 0.36, b.cp > i ? '#35d07f' : '#fff', i);
    if (S.ss) for (i = 0; i < S.ss.length; i++) { q = S.ss[i]; var im = q.g ? art.gold : art.star, z = 1 + Math.sin(t * (q.g ? 7 : 4) + q.id) * (q.g ? 0.12 : 0.06); c.drawImage(im, X(q.x) - im.width * z / 2, Y(q.y) - im.height * z / 2, im.width * z, im.height * z); }
    for (i = 0; i < C.gems.length; i++) if (!(S.got & (1 << i))) { q = C.gems[i]; var gx = X(q[0]), gy = Y(q[1]) + Math.sin(t * 4 + i) * s * 0.04, g = s * 0.27; circle(c, gx, Y(q[1]), s * 0.36, 'rgba(255,255,255,.55)', 0); shape(c, [gx, gy + g, gx - g, gy - g * 0.25, gx - g * 0.5, gy - g * 0.85, gx + g * 0.5, gy - g * 0.85, gx + g, gy - g * 0.25], '#ff7ac0', Math.max(3, s * 0.045)); shape(c, [gx, gy + g * 0.8, gx - g * 0.42, gy - g * 0.25, gx + g * 0.42, gy - g * 0.25], '#ffc4e2'); }
    var ox = tx * s * 0.1, oy = -ty * s * 0.1, B = S.bs, r = BR * s, k0, lift;
    c.drawImage(art.side, x0, y0); c.drawImage(art.side, x0 + ox * 0.5, y0 + oy * 0.5);
    for (i = 0; i < B.length; i++) {
      if (own >= 0 && i !== own) continue; q = B[i]; if (q.dn && C.lv === 'movel') continue; var slot = C.lv === 'equilibrio' ? -1 : i, bx = X(q.x) + ox * 0.4, by = Y(q.y) + oy * 0.4;
      if (q.sk > 0) { k0 = (1.15 - q.sk) / 0.4; if (k0 < 1) ball(K, slot, bx + (X(q.hx) - bx) * k0, by + (Y(q.hy) - by) * k0, r * (1 - k0 * 0.85), k0 * 6); continue; }
      if (q.inv && Math.floor(t * 12) % 2) continue;
      ball(K, slot, bx, by, r, q.tx);
      if (q.da > 0 && C.lv !== 'corrida') { c.beginPath(); c.arc(bx, by, r * 1.4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - q.da)); c.lineWidth = Math.max(3, r * 0.16); c.strokeStyle = '#fff'; c.stroke(); }
    }
    for (i = 0; i < C.mov.length; i++) { q = C.mov[i]; a = q[1] + q[4] * Math.sin(S.run * q[5] + q[6]); var mw = q[2] * 2 * s, mh = q[3] * 2 * s, mx = X(q[0] - q[2]), my = Y(a + q[3]); c.fillStyle = '#b8b4c9'; c.fillRect(X(q[0]) - s * 0.05, Y(q[1] + q[4] + q[3]), s * 0.1, (q[4] + q[3]) * 2 * s); c.fillStyle = '#7a1f1a'; c.fillRect(mx - 3, my - 3, mw + 6, mh + 6); c.fillStyle = INK; c.fillRect(mx + ox - 3, my + oy - 3, mw + 6, mh + 6); c.fillStyle = '#f0443a'; c.fillRect(mx + ox, my + oy, mw, mh); c.fillStyle = '#fff'; c.fillRect(mx + ox, my + oy + mh * 0.38, mw, mh * 0.24); }
    c.drawImage(art.top, x0 + ox, y0 + oy);
    if (C.goal) { var open = C.lv !== 'equilibrio' || S.got === 7; lift = open ? 1 + Math.sin(t * 5) * 0.05 : 0.8; flag(c, X(C.goal[0]) - s * 0.12, Y(C.goal[1]) + s * 0.2, s * 0.8 * lift, open ? '#35d07f' : '#b9bac4', t); }
    c.restore();
    if (own >= 0 && b.dn && S.st === 'run') { c.fillStyle = 'rgba(15,15,20,.45)'; c.fillRect(P.x - w / 2, P.y - h / 2, w, h); K.pix(b.dn + 'º', P.x, P.y, K.H * 0.16, b.dn === 1 ? '#ffce1f' : '#fff', 'center', INK); }
  }
  function gauge(K, S, G) {   // nível: a inclinação de cada um e a média
    var c = K.ctx, U = K.u, x = K.W / 2 + 6.05 * U, y = K.H * 0.4, r = U * 1.3, i, q, b = S.bs[0], px, py; circle(c, x + 5, y + 6, r, 'rgba(15,15,20,.4)', 0); circle(c, x, y, r, '#f1f0ea', 5); circle(c, x, y, r * 0.5, null, 2, 'rgba(15,15,20,.3)');
    c.fillStyle = 'rgba(15,15,20,.25)'; c.fillRect(x - r, y - 1, r * 2, 2); c.fillRect(x - 1, y - r, 2, r * 2);
    for (i = 0; i < S.tl.length; i++) { q = S.tl[i]; px = x + q.x * r * 0.78; py = y - q.y * r * 0.78; c.beginPath(); c.moveTo(x, y); c.lineTo(px, py); c.lineWidth = 9; c.strokeStyle = INK; c.stroke(); c.lineWidth = 5; c.strokeStyle = K.color(i); c.stroke(); circle(c, px, py, U * 0.21, K.color(i), 3); c.drawImage(K.faceCanvas(i), px - U * 0.18, py - U * 0.18, U * 0.36, U * 0.36); }
    if (S.tl.length > 1) circle(c, x + b.tx * r * 0.78, y - b.ty * r * 0.78, U * 0.13, INK, 3, '#fff');
    K.tag(S.tl.length > 1 ? 'MÉDIA DE TODOS' : 'SEU CELULAR', x, y + r + U * 0.42, U * 0.29, '#fff');
    for (i = 0; i < 3; i++) { var on = [1, 2, 4].filter(function (m) { return S.got & m; }).length > i, g = U * 0.32, gx = x + (i - 1) * U * 0.9, gy = y + r + U * 1.35; shape(c, [gx, gy + g, gx - g, gy - g * 0.25, gx - g * 0.5, gy - g * 0.85, gx + g * 0.5, gy - g * 0.85, gx + g, gy - g * 0.25], on ? '#ff7ac0' : 'rgba(15,15,20,.3)', 4); }
  }
  function table(K, S, G) {
    var c = K.ctx, n = S.table.length, rh = K.H * 0.088, w = K.W * 0.56, h = rh * (n + 1) + K.H * 0.03, x = (K.W - w) / 2, y = K.H * 0.35, i, r, yy, s, nm = S.lv === 'coleta' ? 'ARENA ' : S.lv === 'movel' ? 'PISTA ' : 'TABULEIRO ';
    c.fillStyle = INK; c.fillRect(x + 8, y + 8, w, h); c.fillStyle = '#f1f0ea'; c.fillRect(x, y, w, h); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
    c.fillStyle = '#ffce1f'; c.fillRect(x, y, w, rh * 0.95); c.strokeRect(x, y, w, rh * 0.95); K.text(nm + S.round + ' DE ' + S.rounds, x + w / 2, y + rh * 0.5, rh * 0.46, INK);
    for (i = 0; i < n; i++) {
      r = S.table[i]; s = r[0]; yy = y + rh * (i + 1.55); K.text(i + 1 + 'º', x + w * 0.07, yy, rh * 0.42, INK); c.fillStyle = K.color(s); c.fillRect(x + w * 0.12, yy - rh * 0.38, rh * 0.76, rh * 0.76); c.lineWidth = 3; c.strokeRect(x + w * 0.12, yy - rh * 0.38, rh * 0.76, rh * 0.76); c.drawImage(K.faceCanvas(s), x + w * 0.12 + 2, yy - rh * 0.36, rh * 0.72, rh * 0.72);
      K.text(String(G.seats[s].name).slice(0, 11), x + w * 0.235, yy, rh * 0.4, INK, 'left'); K.text(r[2], x + w * 0.7, yy, rh * 0.34, '#1f9a58', 'right'); K.text(r[1], x + w * 0.97, yy, rh * 0.42, INK, 'right');
    }
  }
  function pos(K, slot, x, y) { var P = info.L && (info.lv === 'corrida' ? info.L[slot] : info.L[0]); if (!P) return [0, 0]; return [(P.x + (x - info.w / 2) * P.s - K.W / 2) / K.u, (K.H / 2 - (P.y + (info.h / 2 - y) * P.s)) / K.u]; }

  var game = {
    title: 'Labirinto', color: '#ff8a3d', bg: '#2f8f86', lerp: ['x', 'y', 'tx', 'ty', 'sk', 'run'], angles: [], snap: 1.2,
    draw: function (K, S, G, C) {
      if (!C || C.n !== S.n) { if (art) K.ctx.drawImage(art.bg, 0, 0); return; }
      var L = layout(K, C, S.bs.length), i; if (!art || art.n !== C.n || art.W !== K.W || art.lv !== C.lv || art.k !== L.length) { build(K, C, L[0].s); art.lv = C.lv; art.k = L.length; }
      info = { L: L, lv: C.lv, w: C.w, h: C.h, goal: C.goal }; K.ctx.drawImage(art.bg, 0, 0);
      if (C.lv === 'corrida') for (i = 0; i < L.length; i++) panel(K, S, C, L[i], S.bs[i], i);
      else {
        var b = S.bs[0]; if (C.lv !== 'equilibrio') b = { tx: 0, ty: 0, cp: 0 }; panel(K, S, C, L[0], b, -1);
        if (C.lv === 'equilibrio') gauge(K, S, G);
        if (S.st === 'go') for (i = 0; i < S.bs.length; i++) if (C.lv !== 'equilibrio') { var q = S.bs[i], X = L[0].x + (q.x - C.w / 2) * L[0].s, Y = L[0].y + (C.h / 2 - q.y) * L[0].s, up = C.lv === 'movel' ? (i < 2 ? -1 : 1) : -1; K.text(G.seats[i].name, C.lv === 'movel' ? X + L[0].s * (0.5 + (i % 2) * 0) + (i % 2 ? 0 : L[0].s * 1.9) : X, C.lv === 'movel' ? Y : Y + up * L[0].s * 0.5, K.H * 0.032, '#fff', C.lv === 'movel' ? 'left' : 'center', INK); }
      }
    },
    over: function (K, S, G) {
      if (S.table) table(K, S, G);
      if (S.sg !== undefined && S.st === 'end') { var c = K.ctx, i, z = K.H * 0.11; for (i = 0; i < 3; i++) { c.save(); c.translate(K.W / 2 + (i - 1) * z * 2.3, K.H * 0.5); shape(c, starPts(z), i < S.sg ? '#ffce1f' : '#8a8b98', 7); c.restore(); } }
    },
    fx: function (K, f, S) {
      var k = f.k, q = pos(K, Math.max(0, f.slot === undefined ? 0 : f.slot), f.x || 0, f.y || 0), u = q[0], v = q[1], col = f.slot >= 0 ? K.color(f.slot) : '#fff';
      if (k === 'fall') { K.sfx('out'); K.ring(u, v, 0, '#f0443a', 0.8, 0.5); K.float(u, v + 0.3, 0, 'CAIU!', '#f0443a'); K.shake(S.bs.length > 1 ? 3 : 6); }
      else if (k === 'back') { K.sfx('pop'); K.ring(u, v, 0, '#fff', 0.7, 0.4); }
      else if (k === 'cp') { K.sfx('pick'); K.burst(u, v, 0, '#35d07f', 8, 1.6, 0.5, 0.11, 2.6); }
      else if (k === 'finish') { K.sfx('win'); K.burst(u, v, 0, '#ffce1f', 26, 3, 0.9, 0.16, 5); if (S.lv === 'movel') K.float(u + 0.6, v + 0.5, 0, f.n + 'º!', '#ffce1f'); }
      else if (k === 'gem') { K.sfx(f.n ? 'win' : 'goal'); K.burst(u, v, 0, '#ff7ac0', 18, 2.6, 0.8, 0.14, 4); K.float(u, v + 0.4, 0, 'CRISTAL!', '#ffce1f'); if (f.n) { q = pos(K, 0, info.goal[0], info.goal[1]); K.float(q[0] - 0.4, q[1] + 0.9, 0, 'ABRIU!', '#35d07f'); K.ring(q[0], q[1], 0, '#35d07f', 1.4, 0.9); } }
      else if (k === 'star') { K.sfx(f.n > 1 ? 'goal' : 'pick'); K.burst(u, v, 0, '#ffce1f', f.n > 1 ? 22 : 8, 2.2, 0.6, 0.12, 3.4); K.float(u, v + 0.3, 0, '+' + f.n, col); }
      else if (k === 'gold') K.sfx('power'); else if (k === 'lose') K.float(u, v - 0.3, 0, '−1', '#fff'); else if (k === 'ko') { K.sfx('boom'); K.shake(8); K.burst(u, v, 0, col, 22, 3, 0.8, 0.15, 5); K.float(u, v + 0.75, 0, 'DERRUBOU! +2', col); }
      else if (k === 'clash') { K.sfx('bump'); K.burst(u, v, 0, '#fff', 7, 1 + f.v * 0.5, 0.35, 0.1, 1.6); if (f.v > 3) K.shake(3); }
      else if (k === 'dash') { K.sfx('zap'); K.ring(u, v, 0, col, 0.7, 0.35); } else if (k === 'piston') { K.sfx('hit'); K.burst(u, v, 0, '#f0443a', 6, 1.6, 0.35, 0.1, 2); }
      else if (k === 'wall') { if (f.v > 2.2) K.sfx('hit'); } else if (k === 'go') K.sfx('go');
    },
    hud: function (s, S) { return { text: S.txt[s] }; },
  };
  if (window.MotionTV) window.MotionTV.register('labirinto', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('labirinto', game); }); }
})();
