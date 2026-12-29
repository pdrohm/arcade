'use strict';
// Boxe na TV: bonecos de luva montados com bolas e canudos em 3D (servem de lado e de costas). Regras em ./sim.js.
(function () {
  var INK = '#0f0f14', PAL = ['#ffce1f', '#f0443a', '#35d07f', '#3db4f2', '#ff7ac0', '#ff8a3d', '#f1f0ea'], AN = {};
  var RV = [
    { name: 'Zé Moleza', skin: '#e8b48a', col: '#8fa3b8', gl: '#6c7cff', h: 1, w: 1.35, hair: '#6b4a2e', bg: ['#35d07f', '#1f9d5c'] },
    { name: 'Dona Marreta', skin: '#c98a5e', col: '#ff7ac0', gl: '#f0443a', h: 1.12, w: 1.3, hair: '#f0443a', bg: ['#ff7ac0', '#d6529a'] },
    { name: 'Beto Ligeiro', skin: '#8a5a3c', col: '#ffce1f', gl: '#35d07f', h: .92, w: .85, hair: '#0f0f14', bg: ['#3db4f2', '#2386be'] },
    { name: 'Rei Trovão', skin: '#f0c79a', col: '#7c5cff', gl: '#ffce1f', h: 1.16, w: 1.25, hair: '#0f0f14', bg: ['#f0443a', '#b52b23'] },
  ];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function find(S, id) { var i; for (i = 0; i < (S.fs || []).length; i++) if (S.fs[i].id === id) return S.fs[i]; return null; }
  function fightOf(S, id) { var i; for (i = 0; i < S.fights.length; i++) if (S.fights[i].a === id || S.fights[i].b === id) return S.fights[i]; return null; }
  function colorOf(K, f) { return f.rv >= 0 ? RV[f.rv].gl : K.color(f.id); }

  // ---------- boneco ----------
  // luva no espaço do corpo: [frente, altura, lado (+ = direita dele)]
  function glove(o, side) {
    var lat = side * .24, base = [.4, 1.2 + (o.bob || 0), lat], g = o.g || 0, R = o.reach || 1.25, hit = o.e > 0 && o.h === side, a, z, m, t;
    base = mix3(base, [.33, 1.5, side * .14], g);
    if (o.tired) base[1] -= .3;
    if (o.win) return [.05, 2.05 + Math.sin(o.time * 9 + side) * .1, side * .42];
    if (o.hang) return [-.1, 2.02, side * .3];
    if (!hit) return o.e > 0 ? [base[0] * .8, 1.38, lat * .8] : base;
    a = o.k === 'h' ? [.02, 1.42, side * .86] : o.k === 'u' ? [.02, .62, side * .36] : [-.08, 1.32, side * .42];
    z = o.k === 'u' ? [R * .92, 1.72, 0] : [R, 1.5, o.k === 'h' ? -side * .12 : 0];
    if (o.e <= 1) return mix3(base, a, o.e);
    if (o.e <= 2) { t = o.e - 1; m = mix3(a, z, t); if (o.k === 'h') m[2] += side * Math.sin(t * Math.PI) * .45; if (o.k === 'u') m[1] -= Math.sin(t * Math.PI) * .25; return m; }
    return mix3(z, base, o.e - 2);
  }
  function boxer(K, o) {
    var c = K.ctx, H = o.size || 1, W = o.wide || 1, parts = [], th = o.th || 0, sn = Math.sin(th), cs = Math.cos(th), rx = o.dz, rz = -o.dx, dS = o.dS || 0, L = o.lean || 0, i, side, a, g, head;
    function P(fw, up, lat) {
      var k = clamp(up / 1.5, 0, 1.3), f2, u2; lat += dS * .7 * k * Math.sqrt(k); up -= Math.abs(dS) * .26 * k; fw += L * up - Math.abs(dS) * .06 * k;
      f2 = fw * cs - up * sn; u2 = up * cs + fw * sn + sn * .22;
      return [o.x + (o.dx * f2 + rx * lat) * H, o.y + u2 * H, o.z + (o.dz * f2 + rz * lat) * H];
    }
    function add(p, fn, bias) { parts.push({ d: K.cs(p)[2] + (bias || 0), fn: fn }); }
    function limb(p, q, w, col, bias) { add([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], function () { K.line(p, q, INK, (w + .075) * H); K.line(p, q, col, w * H); }, bias); }
    var st = o.step || 0, crouch = o.crouch || 0, hip = .68 - crouch * .2;
    for (i = 0; i < 2; i++) {
      side = i ? 1 : -1; a = P(side > 0 ? -.2 : .2, .09, side * .2 * W); if (o.hang) a = P(-.05 + side * Math.sin(o.time * 7) * .12, .1, side * .16);
      limb(P(0, hip, side * .13 * W), a, .15, o.skin);
      (function (q) { add(q, function () { K.ball(q[0], q[1], q[2], .13 * H, '#fff'); }, -.05); })(P(side > 0 ? -.13 : .27, .1, side * .2 * W));
    }
    // calção, tronco
    limb(P(0, hip - .12, 0), P(0, hip + .06, 0), .42 * W, o.col);
    limb(P(.02, hip + .22, 0), P(.05, 1.18 - crouch * .15, 0), .4 * W, o.shirt || o.skin, -.01);
    limb(P(0, hip + .1, -.1), P(0, hip + .1, .1), .1, '#fff', -.03);
    // braços e luvas
    for (i = 0; i < 2; i++) {
      side = i ? 1 : -1; g = glove(o, side); a = o.an['g' + i]; if (!a) a = o.an['g' + i] = g; a = o.an['g' + i] = mix3(a, g, 1 - Math.exp(-42 * K.dt));
      (function (gl, sh, hot, side) {
        var el = [(gl[0] + sh[0]) / 2, (gl[1] + sh[1]) / 2, (gl[2] + sh[2]) / 2], r = (o.gr || .19) * (hot && o.te ? 1.25 + Math.sin(K.time * 30) * .08 : 1);
        limb(sh, el, .13, o.skin, .01); limb(el, gl, .13, o.skin, .01);
        add(gl, function () {
          var q = K.ball(gl[0], gl[1], gl[2], r * H, hot && o.te && Math.sin(K.time * 34) > 0 ? '#fff' : o.gl); if (!q) return;
          c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = r * H * q.s * .16; c.lineCap = 'round'; c.beginPath(); c.arc(q.x, q.y, r * H * q.s * .6, 3.6, 4.6); c.stroke();
          if (hot && o.te) { c.lineWidth = 5; c.strokeStyle = '#f0443a'; c.beginPath(); c.arc(q.x, q.y, r * H * q.s * (1.5 + (K.time * 3 % 1) * .7), 0, 6.3); c.stroke(); }
        }, -.12);
        if (hot && o.e > 1 && o.e < 2.2) K.trail('gl' + o.id, gl[0], gl[1], gl[2], o.gl, .34 * H); else if (hot) K.noTrail('gl' + o.id);
      })(P(a[0], a[1], a[2]), P(.03, 1.2 - crouch * .15, side * .25 * W), o.e > 0 && o.h === side, side);
    }
    head = P(.1, 1.6 - crouch * .2 + (o.bob || 0) * .5, 0);
    add(head, function () { drawHead(K, o, head, H); }, -.02);
    parts.sort(function (p, q) { return q.d - p.d; });
    c.save(); if (o.alpha) c.globalAlpha = o.alpha; for (i = 0; i < parts.length; i++) parts[i].fn(); c.restore();
    return head;
  }
  function drawHead(K, o, h, H) {
    var c = K.ctx, q = K.p(h[0], h[1], h[2]), R = .27 * H * q.s, cam = K.cam, vx = cam.x - h[0], vz = cam.z - h[2], m = Math.sqrt(vx * vx + vz * vz) || 1, front = (vx * o.dx + vz * o.dz) / m, sideX = (K.p(h[0] + o.dx * .3, h[1], h[2] + o.dz * .3).x - q.x) / (.3 * q.s), i;
    if (q.d < .2) return;
    if (front < -.4) {   // de costas: capacete
      K.ball(h[0], h[1], h[2], .27 * H, o.col); c.strokeStyle = INK; c.lineWidth = R * .16; c.beginPath(); c.moveTo(q.x - R * .9, q.y + R * .15); c.lineTo(q.x + R * .9, q.y + R * .15); c.stroke();
      K.text(String(o.id + 1), q.x, q.y - R * .3, R * .62, '#fff', 'center', INK); return;
    }
    if (o.rv >= 0) { rival(K, o, q, R); return; }
    K.ball(h[0] - o.dx * .05, h[1] + .02, h[2] - o.dz * .05, .29 * H, o.col);
    c.save(); c.translate(q.x + sideX * R * .12, q.y); c.rotate(o.st === 3 ? Math.sin(K.time * 40) * .2 : 0); c.beginPath(); c.arc(0, 0, R * .98, 0, 6.3); c.clip(); c.drawImage(K.faceCanvas(o.id), -R * 1.6, -R * 1.41, R * 3.2, R * 3.2); c.restore(); c.lineWidth = R * .13; c.strokeStyle = INK; c.beginPath(); c.arc(q.x + sideX * R * .12, q.y, R * .98, 0, 6.3); c.stroke();
    // capacete: faixa por cima da testa
    c.strokeStyle = INK; c.lineWidth = R * .46; c.lineCap = 'butt'; c.beginPath(); c.arc(q.x + sideX * R * .06, q.y + R * .02, R * 1.02, 3.3, 6.12); c.stroke(); c.strokeStyle = o.col; c.lineWidth = R * .26; c.beginPath(); c.arc(q.x + sideX * R * .06, q.y + R * .02, R * 1.02, 3.36, 6.06); c.stroke();
  }
  function rival(K, o, q, R) {
    var c = K.ctx, v = RV[o.rv], x = q.x, y = q.y, hurt = o.st === 3 || o.st === 4 || o.st === 5, i, lw = R * .13, look = clamp((o.dS || 0) * .3, -.3, .3) * R;
    c.save(); c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round'; c.lineCap = 'round';
    function blob(px, py, r, col) { c.beginPath(); c.arc(px, py, r, 0, 6.3); c.fillStyle = col; c.fill(); c.stroke(); }
    if (o.rv === 1) { blob(x - R * .9, y - R * .5, R * .5, v.hair); blob(x + R * .9, y - R * .5, R * .5, v.hair); blob(x, y - R * .85, R * .6, v.hair); }
    if (o.rv === 2) blob(x, y - R * .55, R * 1.02, v.hair);
    blob(x - R * .98, y + R * .05, R * .22, v.skin); blob(x + R * .98, y + R * .05, R * .22, v.skin); blob(x, y, R, v.skin);
    c.fillStyle = v.hair;
    if (o.rv === 0) { c.beginPath(); c.arc(x, y, R, 3.5, 5.9); c.closePath(); c.fill(); c.stroke(); }
    if (o.rv === 1) { c.fillStyle = '#ffce1f'; c.fillRect(x - R * .98, y - R * .62, R * 1.96, R * .26); c.strokeRect(x - R * .98, y - R * .62, R * 1.96, R * .26); }
    if (o.rv === 3) { c.fillStyle = '#ffce1f'; c.beginPath(); c.moveTo(x - R * .85, y - R * .55); c.lineTo(x - R * .95, y - R * 1.5); c.lineTo(x - R * .4, y - R * 1.05); c.lineTo(x, y - R * 1.7); c.lineTo(x + R * .4, y - R * 1.05); c.lineTo(x + R * .95, y - R * 1.5); c.lineTo(x + R * .85, y - R * .55); c.closePath(); c.fill(); c.stroke(); blob(x, y - R * .85, R * .13, '#f0443a'); }
    // olhos e boca
    for (i = -1; i < 2; i += 2) {
      if (hurt) { c.lineWidth = lw; c.beginPath(); c.moveTo(x + i * R * .38 - R * .15, y - R * .2); c.lineTo(x + i * R * .38 + R * .15, y + R * .08); c.moveTo(x + i * R * .38 + R * .15, y - R * .2); c.lineTo(x + i * R * .38 - R * .15, y + R * .08); c.stroke(); }
      else {
        c.fillStyle = '#fff'; c.lineWidth = lw * .7; c.beginPath(); c.arc(x + i * R * .38 + look, y - R * .05, R * .22, 0, 6.3); c.fill(); c.stroke(); c.fillStyle = INK; c.beginPath(); c.arc(x + i * R * .34 + look * 1.3, y, R * .1, 0, 6.3); c.fill();
        if (o.rv === 0) { c.fillStyle = v.skin; c.beginPath(); c.arc(x + i * R * .38 + look, y - R * .05, R * .22, o.yw ? 0 : 3.14, o.yw ? 6.3 : 6.28); c.fill(); c.stroke(); }
        else { c.lineWidth = lw * 1.5; c.beginPath(); c.moveTo(x + i * R * .16 + look, y - R * .24); c.lineTo(x + i * R * .62 + look, y - R * (o.te ? .5 : .38)); c.stroke(); }
      }
    }
    c.lineWidth = lw; if (o.rv === 3 || o.rv === 0) { c.beginPath(); c.moveTo(x - R * .32, y + R * .32); c.quadraticCurveTo(x, y + R * (o.rv ? .1 : .3), x + R * .32, y + R * .32); c.lineWidth = lw * (o.rv ? 1.9 : 1.2); c.stroke(); }
    if (o.yw || hurt || o.te) { c.fillStyle = '#8c2320'; c.beginPath(); c.arc(x, y + R * .55, R * (o.yw ? .3 : .2), 0, 6.3); c.fill(); c.lineWidth = lw * .8; c.stroke(); }
    else { c.lineWidth = lw; c.beginPath(); c.arc(x, y + R * (o.rv === 2 ? .3 : .72), R * .26, o.rv === 2 ? .2 : 3.4, o.rv === 2 ? 2.94 : 6.02); c.stroke(); }
    c.restore();
  }

  // ---------- cenários ----------
  var CROWD = null;
  function crowd(K, S, y0, cx, wild) {
    var i, r, a, n = 168, q, c = K.ctx, l, x, z, j;
    if (!CROWD) { CROWD = []; for (i = 0; i < n; i++) { r = i % 4; a = i / n * Math.PI * 2 + r * .013; CROWD.push([Math.cos(a), Math.sin(a), r, i * 7 % 13]); } }
    l = []; for (i = 0; i < n; i++) { x = cx + CROWD[i][0] * (7.6 + CROWD[i][2] * 1.3); z = CROWD[i][1] * (5.4 + CROWD[i][2] * 1.3); if (z < -5) continue; q = K.p(x, y0 + CROWD[i][2] * .75, z); if (q.d > 2.5 && q.x > -60 && q.x < K.W + 60) l.push([q, CROWD[i][3], i]); }
    l.sort(function (p, q2) { return q2[0].d - p[0].d; });
    for (i = 0; i < l.length; i++) {
      q = l[i][0]; j = Math.abs(Math.sin(K.time * (wild ? 9 : 1.9) + l[i][2])) * (wild ? .32 : .06) * q.s; r = .3 * q.s; c.lineWidth = Math.max(1.5, r * .16); c.strokeStyle = INK;
      c.fillStyle = PAL[l[i][1] % 7]; c.beginPath(); c.arc(q.x, q.y + r * 1.9 - j, r * 1.25, Math.PI, 0); c.lineTo(q.x + r * 1.25, q.y + r * 4); c.lineTo(q.x - r * 1.25, q.y + r * 4); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = ['#e8b48a', '#8a5a3c', '#f0c79a', '#c98a5e'][l[i][2] % 4]; c.beginPath(); c.arc(q.x, q.y - j, r, 0, 6.3); c.fill(); c.stroke();
      if (wild && l[i][2] % 3 === 0) { c.lineWidth = r * .5; c.strokeStyle = PAL[l[i][1] % 7]; c.beginPath(); c.moveTo(q.x - r * 1.1, q.y + r * 1.4 - j); c.lineTo(q.x - r * 1.5, q.y - r - j); c.moveTo(q.x + r * 1.1, q.y + r * 1.4 - j); c.lineTo(q.x + r * 1.5, q.y - r - j); c.stroke(); }
    }
  }
  function ring(K, cx, hx, col, dark, hideNear) {
    var D = 2.15, i, j, X = [cx - hx, cx + hx], Z = [-D, D], cam = K.cam, y, seg = [[X[0], -D, X[1], -D], [X[1], -D, X[1], D], [X[1], D, X[0], D], [X[0], D, X[0], -D]];
    K.box(cx, -1.1, 0, hx * 2 + .7, 1.06, D * 2 + .7, dark, { top: '#e9e4d2' });
    K.floor(X[0], -D, X[1], D, '#f6f1df', INK); K.floor(cx - hx * .55, -D * .55, cx + hx * .55, D * .55, col);
    K.disc(cx, .01, 0, .8, '#f6f1df', INK); K.line([cx, .02, -D * .55], [cx, .02, D * .55], INK, .05);
    for (i = 0; i < 4; i++) (function (s) {
      var mx = (s[0] + s[2]) / 2, mz = (s[1] + s[3]) / 2, inside = (cam.x > X[0] && cam.x < X[1] && s[1] === s[3] && mz < 0) || (Math.abs(cam.x - cx) > 2.2 && s[0] === s[2] && (mx - cx) * (cam.x - cx) > 0) || (s[1] === s[3] && mz * (cam.z || -1) > 0 && Math.abs(cam.z) > 1);
      if (inside || K.cs([s[0], 1, s[1]])[2] < 1.7 || K.cs([s[2], 1, s[3]])[2] < 1.7) return;   // não tapa a luta com as cordas de perto
      K.put(mx, .5, mz, function () { for (j = 0; j < 3; j++) { y = .5 + j * .42; K.line([s[0], y, s[1]], [s[2], y, s[3]], INK, .1); K.line([s[0], y, s[1]], [s[2], y, s[3]], ['#f0443a', '#fff', '#3db4f2'][j], .055); } });
    })(seg[i]);
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) (function (x, z, k) { if (K.cs([x, 1, z])[2] < 2.2) return; K.put(x, .5, z, function () { K.cyl(x, 0, z, .1, 1.55, k ? '#3db4f2' : '#f0443a', '#fff'); }); })(X[i], Z[j], (i + j) % 2);
  }
  function arena(K, S, wild) {
    var c = K.ctx, i, th = S.lv === 'campeonato' && S.ladder ? RV[S.ladder[Math.min(S.at, S.ladder.length - 1)]].bg : ['#7c6bd6', '#5a49b8'], q;
    K.sky('#1d1a33', '#3a3266'); K.ground('#241f3d');
    // holofotes
    c.save(); for (i = 0; i < 6; i++) { var x = K.W * (i + .5) / 6, w = Math.sin(K.time * .7 + i * 1.7) * 60; c.globalAlpha = .1; c.fillStyle = i % 2 ? '#fff' : th[0]; c.beginPath(); c.moveTo(x - 10, -10); c.lineTo(x + 10, -10); c.lineTo(x + 130 + w, K.H * .7); c.lineTo(x - 130 + w, K.H * .7); c.closePath(); c.fill(); } c.restore();
    crowd(K, S, -.55, 0, wild);
    for (i = 0; i < S.fights.length; i++) ring(K, S.fights[i].cx, S.fights.length > 1 ? 2.75 : 3.3, S.fights.length > 1 && i ? '#ff8a3d' : th[0], S.fights.length > 1 && i ? '#c9602a' : th[1]);
  }
  var BL = null;
  function roof(K, S) {
    var i, j, a, b, n = 22, l, hx = S.half, F, c = K.ctx, q;
    K.sky('#ff8a3d', '#ffd98a');
    c.fillStyle = '#ffce1f'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(K.W * .5, K.H * .36, 92, 0, 6.3); c.fill();
    if (!BL) { BL = []; for (i = 0; i < n; i++) { a = i / n * 6.283; BL.push({ x: Math.cos(a) * (16 + i * 5 % 9), z: Math.sin(a) * (13 + i * 7 % 10), w: 3.4 + i * 3 % 3, h: 9 + i * 13 % 11, c: ['#5a49b8', '#3d3470', '#7a4a9c', '#443a80'][i % 4] }); } }
    l = BL.filter(function (b2) { return K.cs([b2.x, 0, b2.z])[2] > 4; }).sort(function (p, r) { return K.cs([r.x, 0, r.z])[2] - K.cs([p.x, 0, p.z])[2]; });
    for (i = 0; i < l.length; i++) {
      b = l[i]; K.box(b.x, -14, b.z, b.w, b.h, b.w, b.c, { side: '#2e2858', top: '#8f7fe0' });
      for (j = 0; j < 8; j++) { q = [b.x - b.w * .3 + (j % 3) * b.w * .3, b.h - 15 - Math.floor(j / 3) * 1.4, b.z - b.w / 2 - .02]; if ((j * 7 + b.h) % 4 > 1 && K.cam.z < b.z - b.w / 2) K.poly([[q[0] - .3, q[1], q[2]], [q[0] + .3, q[1], q[2]], [q[0] + .3, q[1] + .7, q[2]], [q[0] - .3, q[1] + .7, q[2]]], '#ffce1f'); }
    }
    for (i = 0; i < S.fights.length; i++) {
      F = S.fights[i];
      K.box(F.cx, -14, 0, hx * 2 - .1, 13.6, 3.2, '#e4704f', { side: '#b34c30' });
      for (j = 0; j < 5; j++) { a = F.cx - hx + .7 + j * (hx * 2 - 1.4) / 4; K.poly([[a - .22, -1.9, -1.61], [a + .22, -1.9, -1.61], [a + .22, -1.1, -1.61], [a - .22, -1.1, -1.61]], j % 2 ? '#3db4f2' : '#ffce1f', INK); K.poly([[a - .22, -3.3, -1.61], [a + .22, -3.3, -1.61], [a + .22, -2.5, -1.61], [a - .22, -2.5, -1.61]], j % 2 ? '#ffce1f' : '#3db4f2', INK); }
      K.box(F.cx, -.4, 0, hx * 2 + .2, .4, 3.7, '#f1f0ea', { top: i ? '#ff8a3d' : '#35d07f' });
      for (j = -1; j < 2; j += 2) { a = F.cx + j * (hx - .22); K.floor(a - .32, -1.85, a + .32, 1.85, '#ffce1f', INK, .005); for (b = -1.6; b < 1.7; b += .75) K.poly([[a - .32, .01, b - .15], [a + .32, .01, b + .15], [a + .32, .01, b + .4], [a - .32, .01, b + .1]], INK); }
      K.disc(F.cx, .01, 0, .75, '#f1f0ea', INK);
    }
  }
  // ---------- lutadores ----------
  function fighterDraw(K, S, f) {
    var A = AN[f.id] || (AN[f.id] = { th: 0, y: 0, t: 0 }), F = fightOf(S, f.id), v = f.rv >= 0 ? RV[f.rv] : null, hang = f.s === 4 && F && F.hang, giant = S.lv === 'rua', down = (f.s === 4 && !hang) || f.s === 5, target, o, head, y, bob = Math.sin(K.time * 5 + f.id * 2) * .035, x = f.x, out;
    target = down ? 1.5 - (f.up || 0) * .75 + Math.sin(K.time * 14) * .1 * (f.up || 0) : f.s === 3 ? .2 : 0; A.th += (target - A.th) * (1 - Math.exp(-(down ? 9 : 14) * K.dt));
    if (f.s === 7) { A.t += K.dt; y = -1.35 - 5 * A.t * A.t; } else { A.t = 0; y = hang ? -1.5 + f.up * .5 : 0; }
    out = x - (F ? F.cx : 0) > 0 ? 1 : -1; if (hang || f.s === 7) x += out * .22 + out * A.t * .8;
    o = { id: f.id, rv: f.rv, x: x, y: y, z: 0, dx: hang || f.s === 7 ? -out : f.d, dz: 0, size: 1.08 * (v ? v.h : 1), wide: v ? v.w : 1, skin: v ? v.skin : '#e0a878', col: v ? v.col : K.color(f.id), shirt: v ? null : '#fff', gl: v ? v.gl : K.color(f.id), gr: giant ? .34 : v && f.rv === 1 ? .25 : .2, e: f.e, k: f.k, h: f.h, g: f.g, dS: f.dS, te: f.te, st: f.s, yw: f.yw, th: A.th, an: A, bob: bob, time: K.time, tired: f.sta < 24, win: f.s === 6, hang: hang || f.s === 7, reach: 1.24, crouch: .15 + f.g * .25 + Math.abs(f.dS) * .35, lean: f.e > 1 ? .16 * (f.e < 2 ? f.e - 1 : 3 - f.e) : f.e > 0 ? -.12 * f.e : 0 };
    if (f.inv && Math.sin(K.time * 40) > 0) o.alpha = .45;
    if (f.s !== 7 && !hang) K.shade(x - (down ? f.d * .8 : 0), 0, down ? .7 : .48, .3);
    head = boxer(K, o); A.head = head; if (f.s === 7) return;
    if (f.s === 3 || down) stars(K, head);
    if (f.te && S.cam < 0) K.text('!', K.p(head[0], head[1] + .5, 0).x, K.p(head[0], head[1] + .5, 0).y, 54, '#f0443a', 'center', '#fff');
  }
  function stars(K, h) { var i, a, q; for (i = 0; i < 3; i++) { a = K.time * 5 + i * 2.1; q = K.p(h[0] + Math.cos(a) * .4, h[1] + .42 + Math.sin(a * 2) * .04, h[2] + Math.sin(a) * .4); K.text('★', q.x, q.y, .17 * q.s, '#ffce1f', 'center', INK); } }

  // ---------- treino ----------
  var SPOT = { j: [0, 0], l: [-.74, 0], r: [.74, 0], u: [0, .72], d: [0, -.05], g: [0, -.05] };
  function laneX(n, i) { return (i - (n - 1) / 2) * (n < 3 ? 4 : 3.05); }
  function gym(K, S) {
    var i, x, n = S.tr.length;
    K.sky('#ffb45e', '#ffd08f'); K.floor(-14, -4, 14, 5, '#c98a4b'); for (i = -13; i < 14; i += 1.6) K.line([i, .01, -4], [i, .01, 5], 'rgba(15,15,20,.16)', .04);
    K.poly([[-14, 0, 5], [14, 0, 5], [14, 6.5, 5], [-14, 6.5, 5]], '#e4704f', INK); K.poly([[-14, 0, 4.98], [14, 0, 4.98], [14, 1.1, 4.98], [-14, 1.1, 4.98]], '#b34c30', INK);
    for (i = 0; i < 9; i++) { x = -10 + i * 2.5; K.poly([[x - .55, 4.7, 4.97], [x + .55, 4.7, 4.97], [x + .55, 6, 4.97], [x - .55, 6, 4.97]], '#a8e6ff', INK); }
    for (i = 0; i <= n; i++) { x = laneX(n, i - .5); K.line([x, 6.4, 2.6], [x, 2.9, 2.6], INK, .06); K.cyl(x, 1.1, 2.6, .34, 1.9, '#f0443a', '#fff'); K.line([x - .3, 2.2, 2.27], [x + .3, 2.2, 2.27], '#fff', .12); }
  }
  function lane(K, S, p, i, n) {
    var c = K.ctx, X = laneX(n, i), Y = 2.75, Z = 1.35, A = AN['t' + p.id] || (AN['t' + p.id] = { p: 0 }), q = K.p(X, Y, Z), s = q.s, col = K.color(p.id), j, note, sp, r, k, R = .37, e, x, y, glow, near = null, kick = p.an * .05;
    // painel
    K.box(X, Y - 1.2, Z, 2.55, 2.5, .3, '#f1f0ea', { side: '#c9c5b5' }); K.box(X, 0, Z + .05, .3, 1.55, .2, INK);
    K.poly([[X - 1.14, Y - 1.08, Z - .16], [X + 1.14, Y - 1.08, Z - .16], [X + 1.14, Y + 1.18, Z - .16], [X - 1.14, Y + 1.18, Z - .16]], '#2b2b45', INK);
    s = K.p(X, Y, Z - .16).s; q = K.p(X, Y + kick, Z - .16);
    for (j in SPOT) if (j !== 'd' && j !== 'g') { sp = SPOT[j]; c.globalAlpha = .28; c.lineWidth = 4; c.strokeStyle = '#fff'; c.beginPath(); c.arc(q.x + sp[0] * s, q.y - (sp[1] - .1) * s, R * s, 0, 6.3); c.stroke(); c.globalAlpha = 1; }
    for (j = S.notes.length - 1; j >= 0; j--) {
      note = S.notes[j]; if (p.done.indexOf(note.id) >= 0) continue; e = note.e + .09; if (e > 1.25) continue; sp = SPOT[note.k]; x = q.x + sp[0] * s; y = q.y - (sp[1] - .1) * s; r = R * s; k = clamp(1.25 - e, 0, 1); glow = e < .22;
      c.save(); c.globalAlpha = clamp(k * 2.2, 0, 1);
      if (note.k === 'd') { r *= 1.05 + (1 - clamp(e, 0, 1.2) / 1.2) * .9; c.fillStyle = '#ff8a3d'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r * .8, 0, 6.3); c.fill(); c.stroke(); K.text('◀ ▶', x, y - 2, r * .6, '#fff', 'center', INK); K.text('INCLINE', x, y + r * .5, r * .3, '#fff', 'center', INK); }
      else if (note.k === 'g') { c.fillStyle = glow ? '#fff' : '#3db4f2'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(x - r, y - r); c.lineTo(x + r, y - r); c.lineTo(x + r, y + r * .1); c.quadraticCurveTo(x + r * .8, y + r, x, y + r * 1.3); c.quadraticCurveTo(x - r * .8, y + r, x - r, y + r * .1); c.closePath(); c.fill(); c.stroke(); K.text('SEGURE', x, y - r * .1, r * .42, glow ? INK : '#fff', 'center', glow ? '#fff' : INK); }
      else { c.fillStyle = glow ? '#fff' : note.k === 'j' ? '#ffce1f' : note.k === 'u' ? '#35d07f' : '#ff7ac0'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); c.stroke(); K.text(note.k === 'j' ? '●' : note.k === 'l' ? '◀' : note.k === 'r' ? '▶' : '▲', x, y, r * 1.05, INK, 'center'); }
      if (e > 0 && note.k !== 'd') { c.strokeStyle = INK; c.lineWidth = 12; c.beginPath(); c.arc(x, y, r * (1 + e * 1.5), 0, 6.3); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); }
      c.restore();
    }
    // boneco de costas, esticando a luva até o alvo
    A.last = A.last || 'j'; boxer(K, { id: p.id, rv: -1, x: X, y: 0, z: -.35, dx: 0, dz: 1, size: .98, skin: '#e0a878', col: col, shirt: '#fff', gl: col, gr: .22, e: p.an > 0 ? 3 - p.an * 1.0 : 0, k: p.k, h: p.h, g: p.gS, dS: p.dS, an: A, bob: Math.sin(K.time * 6 + i) * .03, time: K.time, reach: 1.3, crouch: .1 + p.gS * .2 + Math.abs(p.dS) * .3 });
    if (p.c > 2) { q = K.p(X, .02, -.9); K.tag('x' + Math.min(4, 1 + Math.floor(p.c / 10)) + '  ·  ' + p.c + ' seguidos', q.x, K.H * .955, 24, p.c > 9 ? '#ffce1f' : '#fff'); }
  }

  // ---------- barras ----------
  function bar(K, x, y, w, h, v, col, flip, label, dots, sta) {
    var c = K.ctx, vw = clamp(v, 0, 1) * (w - 8), i;
    c.fillStyle = INK; c.fillRect(x, y, w, h); c.fillStyle = '#4a4a58'; c.fillRect(x + 4, y + 4, w - 8, h - 8); c.fillStyle = v < .3 ? '#f0443a' : col; c.fillRect(flip ? x + w - 4 - vw : x + 4, y + 4, vw, h - 8); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(flip ? x + w - 4 - vw : x + 4, y + 4, vw, (h - 8) * .3);
    c.fillStyle = INK; c.fillRect(flip ? x + w * .3 : x, y + h, w * .7, 13); vw = clamp(sta / 100, 0, 1) * (w * .7 - 6); c.fillStyle = sta < 24 && Math.sin(K.time * 20) > 0 ? '#f0443a' : '#fff'; c.fillRect(flip ? x + w - 3 - vw : x + 3, y + h + 2, vw, 8);
    K.text(label, flip ? x + w - 12 : x + 12, y + h / 2 + 1, h * .62, '#fff', flip ? 'right' : 'left', INK);
    for (i = 0; i < dots; i++) K.text('★', flip ? x + 18 + i * 28 : x + w - 18 - i * 28, y + h / 2, h * .7, '#ffce1f', 'center', INK);
  }
  // aviso de cada lutador num lugar fixo: não tampa o rosto e um troca o outro
  var SAY = {};
  function say(f, text, color) { SAY[f.id + '/' + f.rv] = { s: text, c: color, t: 0 }; }
  function says(K, S) {
    var i, f, m, x, y, z, k, two = S.fights.length > 1, F, other, left, c = K.ctx;
    for (i = 0; i < S.fs.length; i++) {
      f = S.fs[i]; m = SAY[f.id + '/' + f.rv]; if (!m) continue; m.t += K.dt; if (m.t > 1.1) continue; F = fightOf(S, f.id); if (!F) continue;
      if (two) { other = find(S, F.a === f.id ? F.b : F.a); left = f.x < other.x; x = K.p(F.cx, 0, 0).x + (left ? -50 : 50); y = K.H * (left ? .785 : .86); z = 34; }
      else { left = S.cam >= 0 ? f.id === S.cam : f.id === F.a; x = left ? 276 : K.W - 276; y = 208; z = 44; }
      k = m.t < .12 ? .6 + m.t * 5 : 1.2 - Math.min(.2, (m.t - .12) * 2); c.globalAlpha = clamp((1.1 - m.t) * 5, 0, 1); K.text(m.s, x, y, z * k, m.c, 'center', INK); c.globalAlpha = 1;
    }
  }
  function nameOf(K, f) { return f.rv >= 0 ? RV[f.rv].name : K.seat(f.id).name; }
  function bars(K, S) {
    var F, a, b, i, f, h, q, me, giant = S.lv === 'rua', v;
    if (S.fights.length === 1) {
      F = S.fights[0]; a = find(S, F.a); b = find(S, F.b); if (S.cam === b.id) { me = a; a = b; b = me; }
      if (giant) { bar(K, 26, 100, 440, 34, 1 - a.hu / 200, colorOf(K, a), false, nameOf(K, a), b.kd, a.sta); bar(K, K.W - 466, 100, 440, 34, 1 - b.hu / 200, colorOf(K, b), true, nameOf(K, b), a.kd, b.sta); }
      else { bar(K, 26, 100, 500, 34, a.hp, colorOf(K, a), false, nameOf(K, a), b.kd, a.sta); bar(K, K.W - 526, 100, 500, 34, b.hp, colorOf(K, b), true, nameOf(K, b), a.kd, b.sta); }
      return;
    }
    for (i = 0; i < S.fs.length; i++) { f = S.fs[i]; q = K.p(f.x, 2.75, 0); F = fightOf(S, f.id); if (F.ph === 'end') continue; v = giant ? 1 - f.hu / 200 : f.hp; bar(K, q.x - 82, q.y - 14, 164, 28, v, colorOf(K, f), f.d < 0, nameOf(K, f), 0, f.sta); }
  }
  var game = {
    title: 'Boxe', color: '#f0443a', bg: '#1d1a33', lerp: ['x', 'hp', 'sta', 'g', 'dS', 'up', 'gS'], snap: 3,
    camera: function (K, S) {
      var F, me, op, zoom, n, far;
      if (S.tr) { n = S.tr.length; return { id: 'tr' + n, x: 0, y: 2.6, z: n > 2 ? -11.4 : -9.4, tx: 0, ty: 1.95, tz: 1, fov: 33 }; }
      F = S.fights[0]; zoom = S.slow || F.slow;
      if (S.fights.length > 1) return { id: 'duplo', x: 0, y: 2.7, z: -13, tx: 0, ty: 1.1, tz: 0, fov: 31, ease: 3 };
      if (S.cam < 0) { me = find(S, F.a); op = find(S, F.b); n = (me.x + op.x) / 2; far = Math.max(0, Math.abs(me.x - op.x) - 2.2) * 1.1; return { id: 'lado', x: n * .8, y: zoom ? 1.7 : 2, z: (zoom ? -5.6 : -7.6) - far, tx: n * .9, ty: S.lv === 'rua' ? .75 : 1.15, tz: 0, fov: 37, ease: 5 }; }
      me = find(S, S.cam); op = find(S, F.a === S.cam ? F.b : F.a); n = op.x > me.x ? 1 : -1;
      if (F.ph === 'end' && F.win === S.cam) return { id: 'festa', x: me.x + n * 3.4, y: 1.5, z: n * -2.4, tx: me.x + n * .3, ty: 1.75, tz: 0, fov: 50, ease: 4 };
      return { id: 'costas' + S.cam, x: me.x - n * (zoom ? 1.7 : 2.3), y: 1.95, z: n * (zoom ? -3.3 : -4.1), tx: (me.x + op.x) / 2 + n * .12, ty: 1.27, tz: 0, fov: 41, ease: 7 };
    },
    draw: function (K, S) {
      var i, wild = false;
      if (S.tr) { gym(K, S); for (i = 0; i < S.tr.length; i++) lane(K, S, S.tr[i], i, S.tr.length); return; }
      for (i = 0; i < S.fights.length; i++) if (S.fights[i].ph === 'end' || S.fights[i].ph === 'down') wild = true;
      if (S.lv === 'rua') roof(K, S); else arena(K, S, wild);
      for (i = 0; i < S.fs.length; i++) (function (f) { K.put(f.x, 1, 0, function () { fighterDraw(K, S, f); }); })(S.fs[i]);
    },
    over: function (K, S) {
      var i, F, q, f, c = K.ctx, t, col, y;
      if (S.tr) return; bars(K, S); says(K, S);
      for (i = 0; i < S.fights.length; i++) {
        F = S.fights[i]; q = K.p(F.cx, 1.9, 0); f = F.dn >= 0 ? find(S, F.dn) : null;
        if (F.ph === 'down' && f) {
          if (F.cnt && F.hang) { q = K.p(f.x, 1.2, 0); K.text(String(5 - F.cnt), q.x, q.y - 122, 110, '#ffce1f', 'center', INK); }
          else if (F.cnt) K.text(String(F.cnt), S.fights.length > 1 ? q.x : K.W / 2, S.fights.length > 1 ? q.y - 60 : K.H * .4, S.fights.length > 1 ? 110 : 190, '#ffce1f', 'center', INK);
          q = K.p(f.x, F.hang ? 1.2 : 1.05, 0); K.meter(q.x - 100, q.y - 14, 200, 28, f.up, '#35d07f'); K.tag('SACUDA!', q.x, q.y - 38, 28, '#fff');
        }
        if (S.fights.length > 1 && F.ph === 'end') K.tag(F.win < 0 ? 'EMPATE' : K.seat(F.win).name + ' ganhou!', q.x, K.p(F.cx, 2.9, 0).y, 32, F.win < 0 ? '#fff' : K.color(F.win));
        if (F.ch[0] + F.ch[1] > .02 && F.ph === 'go' && S.fights.length === 1) { K.meter(26, 152, 200, 18, F.ch[0], '#ff7ac0'); K.text('torcida', 236, 162, 22, '#fff', 'left', INK); if (S.lv !== 'campeonato') { K.meter(K.W - 226, 152, 200, 18, F.ch[1], '#ff7ac0'); K.text('torcida', K.W - 236, 162, 22, '#fff', 'right', INK); } }
      }
      if (S.tip) { t = S.tip; col = ['#f1f0ea', '#35d07f', '#ff8a3d', '#3db4f2'][t[1]]; y = K.H * .925 + (t[1] ? Math.sin(K.time * 12) * 3 : 0); K.tag(t[0], K.W / 2, y, t[1] ? 38 : 30, col); }
      if (S.ladder && S.fights[0].ph === 'intro') for (i = 0; i < S.ladder.length; i++) K.tag((i < S.at ? '✔ ' : i === S.at ? '▶ ' : '') + RV[S.ladder[i]].name, 150, K.H * .4 + i * 50, 28, i < S.at ? '#35d07f' : i === S.at ? '#ffce1f' : '#fff');
    },
    fx: function (K, f, S) {
      var b = find(S, f.b), a = find(S, f.a), x, y, p, d, t, i;
      if (f.k === 'pad') { i = 0; for (d = 0; d < S.tr.length; d++) if (S.tr[d].id === f.a) i = d; x = laneX(S.tr.length, i); d = SPOT[f.n]; x += d[0]; y = 2.85 + d[1]; K.float(x, y - .1, 1, ['ERROU', 'LADO ERRADO', 'BOM!', 'PERFEITO!'][f.q], ['#f0443a', '#ff8a3d', '#fff', '#ffce1f'][f.q]); if (f.q) { K.sfx(f.q > 1 ? 'hit' : 'bump'); K.burst(x, y, 1, f.q > 2 ? '#ffce1f' : '#fff', f.q * 5, 3, .4, .14, 2); if (f.q > 2) K.ring(x, y, 1, '#ffce1f', .7); } else K.sfx('out'); if (f.c && f.c % 10 === 0) K.sfx('power'); return; }
      if (f.k === 'early') { K.sfx('throw'); return; }
      if (f.k === 'bell') { K.sfx('go'); return; }
      if (f.k === 'count') { K.sfx('count'); return; }
      if (f.k === 'end') { K.sfx('win'); K.confetti(60); return; }
      if (f.k === 'cheer') { if (a) K.float(a.x, 1.6, 0, '♥', K.color(f.by)); return; }
      if (f.k === 'boost') { K.sfx('power'); if (a) { say(a, 'A TORCIDA AJUDOU!', '#ff7ac0'); K.burst(a.x, 1.2, 0, '#ff7ac0', 14, 3, .7, .16, 4); } return; }
      if (!b) return; d = a ? (b.x > a.x ? 1 : -1) : 0; x = b.x - d * .2; y = f.kd === 'u' ? 1.75 : 1.6;
      if (f.k === 'hit') {
        p = f.how === 'counter' || f.how === 'break' || f.d > 9; K.sfx(p ? 'boom' : 'hit'); K.shake(p ? 14 : 6); K.burst(x, y, -.1, p ? '#ffce1f' : '#fff', p ? 16 : 8, p ? 4 : 2.6, .4, p ? .09 : .06, 1.5);
        t = f.how === 'counter' ? 'CONTRA-ATAQUE!' : f.how === 'break' ? 'FUROU A GUARDA!' : f.n > 2 ? f.n + ' SEGUIDOS!' : f.kd === 'u' ? 'UPPER!' : f.kd === 'h' ? 'CRUZADO!' : ''; if (t) say(b, t, f.how === 'break' ? '#f0443a' : '#ffce1f');
      } else if (f.k === 'block') { K.sfx('bump'); K.burst(x - d * .25, 1.5, 0, '#3db4f2', 8, 2, .3, .07, 1); say(b, f.q ? 'DEFESA PERFEITA!' : 'DEFENDEU', '#3db4f2'); }
      else if (f.k === 'dodge') { K.sfx('throw'); say(b, f.q ? 'DESVIOU!' : 'POR POUCO!', '#35d07f'); }
      else if (f.k === 'miss') K.sfx('throw');
      else if (f.k === 'down') { K.sfx('boom'); K.shake(22); K.burst(b.x, .3, 0, '#fff', 20, 4, .7, .2, 3); K.ring(b.x, .05, 0, '#ffce1f', 1.8, .5); }
      else if (f.k === 'rise') { K.sfx('power'); say(b, 'LEVANTOU!', '#35d07f'); }
      else if (f.k === 'hang') { K.sfx('jump'); K.shake(10); K.float(b.x - Math.sign(b.x) * 1.2, .9, 0, 'NA BEIRA!', '#ff8a3d'); }
      else if (f.k === 'out') { K.sfx('splash'); K.shake(16); K.float(b.x, 1.2, 0, 'CAIU!', '#f0443a'); }
    },
    hud: function (slot, S) {
      var i; if (S.tr) { for (i = 0; i < S.tr.length; i++) if (S.tr[i].id === slot) return { text: S.tr[i].sc + ' pts' }; return { text: '' }; }
      return { text: S.txt[slot] };
    },
  };
  if (window.MotionTV) window.MotionTV.register('boxe', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('boxe', game); }); }
})();
