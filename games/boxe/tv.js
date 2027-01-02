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

  // ---------- versão 3D (K.three): tudo sólido com traço de tinta ----------
  function mulv(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  function boxer3(K, o) {
    var c = K.ctx, H = o.size || 1, W = o.wide || 1, th = o.th || 0, sn = Math.sin(th), cs = Math.cos(th), rx = o.dz, rz = -o.dx, dS = o.dS || 0, L = o.lean || 0, i, side, a, g, head, ga = c.globalAlpha, hip, st, w1, sh, el, gl, hot, r, v, m, q, cr = o.crouch || 0, bare = !o.shirt, trim = o.rv === 3 ? '#ffce1f' : '#ffffff';
    function P(fw, up, lat) {
      var k = clamp(up / 1.5, 0, 1.3), f2, u2; lat += dS * .7 * k * Math.sqrt(k); up -= Math.abs(dS) * .26 * k; fw += L * up - Math.abs(dS) * .06 * k;
      f2 = fw * cs - up * sn; u2 = up * cs + fw * sn + sn * .22;
      return [o.x + (o.dx * f2 + rx * lat) * H, o.y + u2 * H, o.z + (o.dz * f2 + rz * lat) * H];
    }
    var F = [o.dx * cs * H, sn * H, o.dz * cs * H], U = [-o.dx * sn * H, cs * H, -o.dz * sn * H], R = [rx * H, 0, rz * H];
    function egg(p, w, h, d, col, op) { K.solid('ball', p, mulv(R, w), mulv(U, h), mulv(F, d), col, op); }
    if (o.alpha) c.globalAlpha = ga * o.alpha;
    hip = .68 - cr * .2; w1 = .5 + W * .5;
    // pernas, meia e tênis
    for (i = 0; i < 2; i++) {
      side = i ? 1 : -1; st = [side > 0 ? -.2 : .2, .13, side * .2 * W]; if (o.hang) st = [-.05 + side * Math.sin(o.time * 7) * .12, .12, side * .16];
      a = P(0, hip, side * .13 * W); q = P(st[0], st[1], st[2]); m = P(st[0] * .5 + .09 + cr * .12, (hip + st[1]) / 2 + .02, side * .18 * W);
      K.tube(a, m, .095 * H * w1, o.skin); K.tube(m, q, .075 * H * w1, o.skin);
      K.tube(P(st[0], st[1] + .11, st[2]), P(st[0], st[1] - .03, st[2]), .088 * H * w1, '#ffffff'); egg(P(st[0] + .07, st[1] - .05, st[2]), .1, .08, .18, o.gl); egg(P(st[0] + .07, st[1] - .1, st[2]), .105, .035, .19, '#ffffff');
      K.tube(a, [(a[0] * .42 + m[0] * .58), (a[1] * .42 + m[1] * .58), (a[2] * .42 + m[2] * .58)], .155 * H * w1, o.col);
    }
    egg(P(0, hip + .02, 0), .25 * W, .17, .2 * w1, o.col);
    // barriga, peito, cinto
    egg(P(.03, hip + .26, 0), (o.rv === 0 ? .27 : .22) * W, .26, (o.rv === 0 ? .29 : .19) * w1, o.shirt || o.skin); egg(P(.03, 1.13 - cr * .15, 0), .285 * W, .22, .2 * w1, o.shirt || o.skin);
    if (bare && o.rv !== 1) for (i = -1; i < 2; i += 2) egg(P(.13 * w1, 1.13 - cr * .15, i * .115 * W), .115 * W, .09, .09, o.skin, { ink: false });
    if (o.rv === 1) egg(P(.045, 1.1 - cr * .15, 0), .292 * W, .17, .205 * w1, o.col);
    if (o.shirt) { egg(P(.03, 1.02 - cr * .15, 0), .285 * W, .055, .205, o.col, { ink: false }); }
    K.solid('tube', P(.005, hip + .13, 0), mulv(R, .262 * W), mulv(U, .1), mulv(F, .225 * w1), trim); egg(P(.235 * w1, hip + .13, 0), .07, .06, .025, o.rv === 3 ? '#f0443a' : '#ffce1f');
    // braços e luvas
    for (i = 0; i < 2; i++) {
      side = i ? 1 : -1; g = glove(o, side); a = o.an['g' + i]; if (!a) a = o.an['g' + i] = g; a = o.an['g' + i] = mix3(a, g, 1 - Math.exp(-42 * K.dt));
      gl = P(a[0], a[1], a[2]); sh = P(.03, 1.2 - cr * .15, side * .27 * W); hot = o.e > 0 && o.h === side; r = (o.gr || .19) * (hot && o.te ? 1.25 + Math.sin(K.time * 30) * .08 : 1) * H;
      v = [a[0] - .03, a[1] - 1.2, a[2] - side * .27 * W]; m = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); q = Math.max(0, .62 - m) * .55;
      el = P((a[0] + .03) / 2 - q * .2, (a[1] + 1.2) / 2 - q, (a[2] + side * .27 * W) / 2 + side * q * .5);
      egg(sh, .115 * w1, .115 * w1, .115 * w1, o.skin); K.tube(sh, el, .083 * H * w1, o.skin); K.tube(el, gl, .07 * H * w1, o.skin);
      glove3(K, gl, el, r, hot && o.te && Math.sin(K.time * 34) > 0 ? '#ffffff' : o.gl, mulv(R, -side), K.eye);
      if (hot && o.te) { q = r * (1.5 + (K.time * 3 % 1) * .7); halo(K, gl, q, '#f0443a', 6); }
      if (hot && o.e > 1 && o.e < 2.2) K.trail('gl' + o.id, gl[0], gl[1], gl[2], o.gl, .34 * H); else if (hot) K.noTrail('gl' + o.id);
    }
    head = P(.1, 1.6 - cr * .2 + (o.bob || 0) * .5, 0); K.tube(P(.04, 1.3 - cr * .17, 0), head, .09 * H * w1, o.skin);
    head3(K, o, head, .27 * H, F, U, R, H); c.globalAlpha = ga; return head;
  }
  function halo(K, p, r, col, px) { var i, l = [], a; for (i = 0; i <= 28; i++) { a = i / 28 * 6.2832; l.push([p[0] + (K.R[0] * Math.cos(a) + K.UP[0] * Math.sin(a)) * r, p[1] + (K.R[1] * Math.cos(a) + K.UP[1] * Math.sin(a)) * r, p[2] + (K.R[2] * Math.cos(a) + K.UP[2] * Math.sin(a)) * r]); } K.ribbon(l, INK, 0, 0, 1, px + 5); K.ribbon(l, col, 0, 0, 1, px); }
  // luva: punho branco, almofada, polegar e brilho; aponta do cotovelo para a frente
  function glove3(K, p, el, r, col, inn, eye) {
    var d = [p[0] - el[0], p[1] - el[1], p[2] - el[2]], m = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1, n, u, k; d = mulv(d, 1 / m);
    k = inn[0] * d[0] + inn[1] * d[1] + inn[2] * d[2]; n = [inn[0] - d[0] * k, inn[1] - d[1] * k, inn[2] - d[2] * k]; m = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); if (m < .05) { n = [0, 1, 0]; m = 1; } n = mulv(n, 1 / m); u = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]];
    function at(a, b, e) { return [p[0] + (d[0] * a + n[0] * b + u[0] * e) * r, p[1] + (d[1] * a + n[1] * b + u[1] * e) * r, p[2] + (d[2] * a + n[2] * b + u[2] * e) * r]; }
    K.rod(at(-1.25, 0, 0), at(-.55, 0, 0), r * .62, '#ffffff'); K.solid('ball', p, mulv(n, r * .98), mulv(u, r * .94), mulv(d, r * 1.06), col); K.solid('ball', at(.1, .78, .25), mulv(n, r * .36), mulv(u, r * .36), mulv(d, r * .6), col);
    k = [eye.x - p[0], eye.y + 1.5 - p[1], eye.z - p[2]]; m = Math.sqrt(k[0] * k[0] + k[1] * k[1] + k[2] * k[2]); k = mulv(k, r * .9 / m); K.solid('dot', [p[0] + k[0] - K.R[0] * r * .2, p[1] + k[1] + r * .12, p[2] + k[2] - K.R[2] * r * .2], [r * .2, 0, 0], [0, r * .14, 0], [0, 0, r * .2], '#ffffff', { ink: false, flat: true });
  }
  function head3(K, o, h, r, F, U, R, H) {
    var cam = K.eye, vx = cam.x - h[0], vz = cam.z - h[2], m = Math.sqrt(vx * vx + vz * vz) || 1, front = (vx * o.dx + vz * o.dz) / m, i, v = RV[o.rv], hurt = o.st === 3 || o.st === 4 || o.st === 5, ro = o.st === 3 ? Math.sin(K.time * 40) * .2 : 0, t, up = [U[0] / H, U[1] / H, U[2] / H], f, l, no = { ink: false };
    // a cabeça vira um pouco para quem assiste, para o rosto aparecer
    f = front > -.4 && !(o.th > .6) ? [o.dx * .75 + vx / m * .62, 0, o.dz * .75 + vz / m * .62] : [F[0] / H, F[1] / H, F[2] / H]; m = Math.sqrt(f[0] * f[0] + f[1] * f[1] + f[2] * f[2]) || 1; f = mulv(f, 1 / m);
    if (ro) { up = [up[0] + K.R[0] * ro, up[1], up[2] + K.R[2] * ro]; } l = [up[1] * f[2] - up[2] * f[1], up[2] * f[0] - up[0] * f[2], up[0] * f[1] - up[1] * f[0]];
    function at(a, b, e) { return [h[0] + (l[0] * a + up[0] * b + f[0] * e) * r, h[1] + (l[1] * a + up[1] * b + f[1] * e) * r, h[2] + (l[2] * a + up[2] * b + f[2] * e) * r]; }
    function egg(a, b, e, x, y, z, col, op) { K.solid(x > .3 ? 'ball' : 'dot', at(a, b, e), mulv(l, x * r), mulv(up, y * r), mulv(f, z * r), col, op); }
    function bar3(a, b, w, col, op) { K.tube(at(a[0], a[1], a[2]), at(b[0], b[1], b[2]), w * r, col, op); }
    if (o.rv < 0) {   // jogador: capacete fofo na cor dele
      egg(0, .03, -.06, 1.06, 1.06, 1.06, o.col);
      for (i = -1; i < 2; i += 2) egg(i * 1.0, -.1, .1, .26, .48, .42, o.col);
      if (front < -.25) { K.torus(at(0, -.12, -.06), r * 1.03, '#ffffff', up, 1.5); K.pic(K.label(String(o.id + 1), '#ffffff', INK), at(0, .42, -1.02), r * 1.1 * K.label(String(o.id + 1), '#ffffff', INK).width / 96, r * 1.1, { near: .12 * r }); }
      else { K.pic(K.faceCanvas(o.id), at(0, 0, .2), r * 2.5, r * 2.5, { near: r * .92, roll: -ro - (o.th > .6 ? o.th * (o.dx * K.R[0] > 0 ? -1 : 1) : 0) }); t = []; for (i = 0; i <= 8; i++) { m = (-.95 + i / 8 * 1.9); t.push(at(Math.sin(m) * .9, .62 + Math.cos(m) * .06, Math.cos(m) * .9)); } for (i = 1; i < t.length; i++) K.tube(t[i - 1], t[i], r * .2, o.col); }
      return;
    }
    egg(0, 0, 0, 1, 1, .96, v.skin); for (i = -1; i < 2; i += 2) egg(i * 1.0, 0, 0, .18, .24, .16, v.skin);
    if (o.rv === 0) { K.solid('dome', at(0, .3, -.08), mulv(l, r * 1.02), mulv(up, r * .78), mulv(f, r * 1.0), v.hair); for (i = -1; i < 2; i++) egg(i * .42, .5, .72, .3, .16, .22, v.hair); }
    if (o.rv === 1) { for (i = 0; i < 7; i++) { m = i / 6 * 3.1416; egg(Math.cos(m) * .92, .28 + Math.sin(m) * .72, -.3, .44, .44, .44, v.hair); } for (i = -1; i < 2; i += 2) egg(i * .55, .05, -.75, .5, .6, .4, v.hair); K.torus(at(0, .46, 0), r * .9, '#ffce1f', up, 1.6); }
    if (o.rv === 2) { egg(0, .42, -.28, 1.18, 1.05, 1.02, v.hair); }
    if (o.rv === 3) { K.solid('dome', at(0, .2, -.12), mulv(l, r * 1.03), mulv(up, r * .6), mulv(f, r * .98), v.hair); K.solid('tube', at(0, .72, 0), mulv(l, r * .8), mulv(up, r * .42), mulv(f, r * .8), '#ffce1f'); for (i = 0; i < 7; i++) { m = i / 7 * 6.2832; K.cone(at(Math.sin(m) * .72, .86, Math.cos(m) * .72), at(Math.sin(m) * .86, 1.5, Math.cos(m) * .86), r * .24, '#ffce1f'); } egg(0, .74, .8, .13, .13, .08, '#f0443a'); }
    egg(0, -.1, 1.0, .17, .15, .15, v.skin);
    for (i = -1; i < 2; i += 2) {
      if (hurt) { bar3([i * .38 - .15, .24, .93], [i * .38 + .15, -.02, .96], .05, INK, no); bar3([i * .38 + .15, .24, .93], [i * .38 - .15, -.02, .96], .05, INK, no); continue; }
      egg(i * .36, .1, .84, .24, .27, .14, '#ffffff'); egg(i * .33, .06, .96, .11, .13, .06, INK, no);
      if (o.rv === 0) { if (!o.yw) egg(i * .36, .2, .87, .26, .2, .15, v.skin); } else bar3([i * .14, .36, .97], [i * .6, o.te ? .56 : .46, .84], .075, o.rv === 1 ? '#8c2320' : INK, no);
    }
    if (o.rv === 3) { bar3([0, -.3, 1.02], [-.38, -.36, .92], .1, INK, no); bar3([0, -.3, 1.02], [.38, -.36, .92], .1, INK, no); }
    if (o.rv === 0) bar3([-.22, -.34, .94], [.22, -.34, .94], .045, v.hair, no);
    if (o.yw || hurt || o.te) egg(0, -.52, .82, o.yw ? .28 : .2, o.yw ? .3 : .2, .12, '#8c2320');
    else if (o.rv === 2) egg(0, -.4, .86, .3, .14, .1, '#ffffff');
    else { bar3([-.2, -.58, .82], [0, -.52, .88], .045, '#8c2320', no); bar3([.2, -.58, .82], [0, -.52, .88], .045, '#8c2320', no); }
  }
  function star3(K, p, r, col, sp) {   // estrela sólida que gira
    var i, a, l = [], b = [], x = Math.cos(sp), z = Math.sin(sp), k; for (i = 0; i < 10; i++) { a = i / 10 * 6.2832; k = i % 2 ? r * .45 : r; l.push([p[0] + Math.sin(a) * k * x, p[1] + Math.cos(a) * k, p[2] + Math.sin(a) * k * z]); } K.poly(l, col, INK, 3);
  }
  function stand3(K, x, z, w, d, rows, side, y0) {   // degraus da arquibancada; side = -1/1 dos lados, 0 no fundo
    var r, h = [['#4a3f86', '#5d51a3'], ['#3f3574', '#52478f']]; for (r = 0; r < rows; r++) { if (side) K.box(x + side * r * d, y0 - 1, z, d, 1.1 + r * .75, w, h[r % 2][0], { top: h[r % 2][1] }); else K.box(x, y0 - 1, z + r * d, w, 1.1 + r * .75, d, h[r % 2][0], { top: h[r % 2][1] }); }
  }
  function lamp3(K, x, y, z, tx, tz, col) {   // refletor preso na treliça
    var d = [tx - x, -y, tz - z], m = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); d = mulv(d, 1 / m);
    K.rod([x, y, z], [x + d[0] * .5, y + d[1] * .5, z + d[2] * .5], .24, '#3a3a4c'); K.rod([x + d[0] * .5, y + d[1] * .5, z + d[2] * .5], [x + d[0] * .62, y + d[1] * .62, z + d[2] * .62], .32, col, { flat: true, top: '#ffffff' });
  }
  function truss3(K, a, b, n) {
    var i, t, u; function at(t2, h) { return [a[0] + (b[0] - a[0]) * t2, a[1] + (b[1] - a[1]) * t2 + h, a[2] + (b[2] - a[2]) * t2]; }
    K.tube(a, b, .07, '#9a9ab4', { caps: false }); K.tube(at(0, .5), at(1, .5), .07, '#9a9ab4', { caps: false }); for (i = 0; i < n; i++) { t = i / n; u = (i + 1) / n; K.tube(at(t, i % 2 ? .5 : 0), at(u, i % 2 ? 0 : .5), .045, '#77778f', { caps: false }); }
  }
  function arena3(K, S, wild) {
    var c = K.ctx, i, two = S.fights.length > 1, th = S.lv === 'campeonato' && S.ladder ? RV[S.ladder[Math.min(S.at, S.ladder.length - 1)]].bg : ['#7c6bd6', '#5a49b8'], j = wild ? .45 : .08, x, w, sx = two ? 8.2 : 6.4, lab;
    K.sky('#1d1a33', '#3a3266'); K.ground('#241f3d');
    K.box(0, -1.4, 2, 64, .3, 30, '#2f2852', { stroke: null }); K.box(0, -1.1, 12.2, 44, 9.5, .5, '#2a2450', { top: '#3a3266' });
    c.save(); for (i = 0; i < 6; i++) { x = K.W * (i + .5) / 6; w = Math.sin(K.time * .7 + i * 1.7) * 60; c.globalAlpha = .1; c.fillStyle = i % 2 ? '#fff' : th[0]; c.beginPath(); c.moveTo(x - 10, -10); c.lineTo(x + 10, -10); c.lineTo(x + 130 + w, K.H * .7); c.lineTo(x - 130 + w, K.H * .7); c.closePath(); c.fill(); } c.restore();
    // painéis na parede do fundo
    for (i = -2; i < 3; i++) { K.box(i * 5.2, 4.2, 11.8, 4.4, 1.5, .25, i % 2 ? '#f0443a' : th[0]); lab = K.label(i % 2 ? '★ ★ ★' : 'BOXE', '#ffffff', INK); K.pic(lab, [i * 5.2, 4.92, 11.62], lab.width / 96 * 1.25, 1.25, { x: [1, 0, 0], y: [0, -1, 0] }); }
    stand3(K, 0, 5.6, 26, 1.3, 4, 0, -.9); K.crowd({ n: two ? 20 : 16, rows: 4, x0: two ? -11.5 : -9.5, x1: two ? 11.5 : 9.5, z0: 5.6, bz: 1.3, y: -.78, up: .75, jump: j, size: .95, seed: 2 });
    for (i = -1; i < 2; i += 2) if (K.eye.x * i < sx - .8) { stand3(K, i * sx, .6, 8.4, 1.3, 3, i, -.9); K.crowd({ n: 7, rows: 3, x0: i * sx, x1: i * sx, z0: -3.2, z1: 4.6, bx: i * 1.3, y: -.78, up: .75, jump: j, size: .95, seed: 5 + i }); }
    // treliça de luz por cima do fundo
    truss3(K, [-9, 4.3, 4.6], [9, 4.3, 4.6], 18); for (i = -3; i < 4; i++) lamp3(K, i * 2.5, 4.25, 4.5, i * .8, 0, i % 2 ? '#ffe89a' : th[0]);
    for (i = 0; i < S.fights.length; i++) ring3(K, S.fights[i].cx, two ? 2.75 : 3.3, two && i ? '#ff8a3d' : th[0], two && i ? '#c9602a' : th[1]);
  }
  function ring3(K, cx, hx, col, dark) {
    var D = 2.15, i, j, X = [cx - hx, cx + hx], Z = [-D, D], cam = K.cam, y, s, mx, mz, k, x, z, n, inside, seg = [[X[0], -D, X[1], -D], [X[1], -D, X[1], D], [X[1], D, X[0], D], [X[0], D, X[0], -D]];
    K.box(cx, -1.1, 0, hx * 2 + .7, 1.0, D * 2 + .7, dark, { top: '#e9e4d2' }); K.box(cx, -.16, 0, hx * 2 + .86, .15, D * 2 + .86, '#ffffff', { top: '#e9e4d2' });
    n = Math.round(hx * 2); for (i = 0; i < n; i++) if (i % 2) K.box(cx - hx + (i + .5) * hx * 2 / n, -1.1, -D - .36, hx * 2 / n, .92, .06, col);
    K.floor(X[0], -D, X[1], D, '#f6f1df', INK, .004); K.floor(cx - hx * .55, -D * .55, cx + hx * .55, D * .55, col, INK, .006); K.disc(cx, .01, 0, .8, '#f6f1df', INK); K.line([cx, .012, -D * .55], [cx, .012, D * .55], INK, .05);
    for (i = 0; i < 4; i++) {
      s = seg[i]; mx = (s[0] + s[2]) / 2; mz = (s[1] + s[3]) / 2; inside = (cam.x > X[0] && cam.x < X[1] && s[1] === s[3] && mz < 0) || (Math.abs(cam.x - cx) > 2.2 && s[0] === s[2] && (mx - cx) * (cam.x - cx) > 0) || (s[1] === s[3] && mz * (cam.z || -1) > 0 && Math.abs(cam.z) > 1);
      if (inside || K.cs([s[0], 1, s[1]])[2] < 1.7 || K.cs([s[2], 1, s[3]])[2] < 1.7) continue;
      for (j = 0; j < 3; j++) { y = .5 + j * .42; K.tube([s[0], y, s[1]], [s[2], y, s[3]], .034, ['#f0443a', '#ffffff', '#3db4f2'][j], { caps: false }); }
      for (j = 1; j < 3; j++) { x = s[0] + (s[2] - s[0]) * j / 3; z = s[1] + (s[3] - s[1]) * j / 3; K.tube([x, .5, z], [x, 1.34, z], .02, '#ffffff', { caps: false }); }
    }
    for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
      x = X[i]; z = Z[j]; if (K.cs([x, 1, z])[2] < 2.2) continue; k = (i + j) % 2 ? '#3db4f2' : '#f0443a'; K.cyl(x, -1.1, z, .1, 2.68, '#4a4a5c', '#ffffff'); K.ball(x, 1.62, z, .13, '#ffce1f');
      K.rbox(x + (i ? -.17 : .17), .92, z + (j ? -.17 : .17), .3, 1.1, .2, (i ? 1 : -1) * (j ? 1 : -1) * .785, k); if (j) { K.cyl(x + (i ? -.6 : .6), -.02 - 1.08, z + .9, .22, 1.3, '#8a5a34', '#ffce1f'); }
    }
  }
  function roof3(K, S) {
    var i, j, a, b, hx = S.half, F, l, n = 22, near, rows, lit;
    K.sky('#ff8a3d', '#ffd98a'); K.fog = '#ffc27a';
    if (!BL) { BL = []; for (i = 0; i < n; i++) { a = i / n * 6.283; BL.push({ x: Math.cos(a) * (16 + i * 5 % 9), z: Math.sin(a) * (13 + i * 7 % 10), w: 3.4 + i * 3 % 3, h: 9 + i * 13 % 11, c: ['#5a49b8', '#3d3470', '#7a4a9c', '#443a80'][i % 4] }); } }
    a = K.F; b = Math.sqrt(a[0] * a[0] + a[2] * a[2]) || 1; K.solid('ball', [K.eye.x + a[0] / b * 70, 7, K.eye.z + a[2] / b * 70], [8, 0, 0], [0, 8, 0], [0, 0, 1], '#ffce1f', { flat: true });
    for (i = 0; i < 5; i++) K.cloud((i * 13 + K.time * .3) % 64 - 32, 5.5 + i % 3 * 1.6, 38 + i % 2 * 4, .8 + i % 2 * .25, '#fff0d8');
    for (i = 0; i < n; i++) {
      b = BL[i]; if (K.cs([b.x, 0, b.z])[2] < 4) continue; near = K.cam.z < b.z - b.w / 2; K.box(b.x, -14, b.z, b.w, b.h, b.w, b.c, { top: '#8f7fe0' }); K.box(b.x, b.h - 14, b.z, b.w + .25, .3, b.w + .25, '#8f7fe0');
      for (j = 0; j < 9; j++) { lit = (j * 7 + b.h) % 4 > 1; if (near) K.box(b.x - b.w * .3 + (j % 3) * b.w * .3, b.h - 15.7 - Math.floor(j / 3) * 1.5, b.z - b.w / 2, .62, .9, .12, lit ? '#ffce1f' : '#2b2450'); }
      if (i % 3 === 0) { K.cyl(b.x, b.h - 13, b.z, .7, 1.2, '#b5653f'); K.cone([b.x, b.h - 11.8, b.z], [b.x, b.h - 11.1, b.z], .85, '#7f4430'); for (j = -1; j < 2; j += 2) K.cyl(b.x + j * .45, b.h - 13.7, b.z, .06, .8, '#4a3020'); } else if (i % 3 === 1) { K.cyl(b.x + .6, b.h - 13.7, b.z, .05, 2, '#3a3a4c'); K.ball(b.x + .6, b.h - 11.6, b.z, .14, '#f0443a'); K.box(b.x - .5, b.h - 13.7, b.z, 1, .6, .9, '#c3cad4'); } else K.box(b.x, b.h - 13.7, b.z, 1.3, .9, 1.3, '#b5653f', { top: '#e4704f' });
    }
    for (i = 0; i < S.fights.length; i++) {
      F = S.fights[i]; K.box(F.cx, -14, 0, hx * 2 - .1, 13.6, 3.2, '#e4704f');
      for (j = 0; j < 5; j++) { a = F.cx - hx + .7 + j * (hx * 2 - 1.4) / 4; for (b = 0; b < 2; b++) { K.box(a, -1.95 - b * 1.4, -1.6, .56, .9, .12, '#ffffff'); K.box(a, -1.88 - b * 1.4, -1.66, .42, .76, .06, (j + b) % 2 ? '#3db4f2' : '#ffce1f'); K.box(a, -2.02 - b * 1.4, -1.68, .66, .1, .26, '#b34c30'); } }
      K.box(F.cx, -.4, 0, hx * 2 + .2, .4, 3.7, '#f1f0ea', { top: i ? '#ff8a3d' : '#35d07f' });
      for (j = -1; j < 2; j += 2) { a = F.cx + j * (hx - .22); K.floor(a - .32, -1.85, a + .32, 1.85, '#ffce1f', INK, .005); for (b = -1.6; b < 1.7; b += .75) K.poly([[a - .32, .01, b - .15], [a + .32, .01, b + .15], [a + .32, .01, b + .4], [a - .32, .01, b + .1]], INK); }
      K.disc(F.cx, .01, 0, .75, '#f1f0ea', INK);
      if (K.cam.z < 0) { K.box(F.cx - hx * .55, 0, 1.55, .8, .55, .45, '#c3cad4', { top: '#e9edf2' }); K.cyl(F.cx - hx * .55, .55, 1.55, .2, .08, '#3a3a4c'); K.cyl(F.cx + hx * .5, 0, 1.55, .09, .7, '#9a9ab4'); K.cone([F.cx + hx * .5, .68, 1.55], [F.cx + hx * .5, .95, 1.55], .22, '#c3cad4'); }
    }
  }
  function gym3(K, S) {
    var i, x, n = S.tr.length, lab, j;
    K.sky('#ffb45e', '#ffd08f'); K.floor(-16, -12, 16, 5, '#d99a58'); for (i = -15; i < 16; i += 1.6) K.line([i, .01, -8], [i, .01, 5], 'rgba(90,45,10,.45)', .04);
    K.box(0, 0, 5.3, 32, 8, .6, '#e4704f'); K.box(0, 0, 4.95, 32, 1.1, .12, '#b34c30'); K.box(0, 1.08, 4.9, 32, .12, .22, '#f6d9a8');
    for (i = -1; i < 2; i += 2) K.box(i * (laneX(n, n - 1) + 5.2), 0, 1, .5, 8, 9, '#d9633f');
    for (i = 0; i < 9; i++) { x = -10 + i * 2.5; K.box(x, 4.6, 4.95, 1.4, 1.5, .16, '#ffffff'); K.box(x, 4.72, 4.86, 1.14, 1.26, .06, '#a8e6ff'); K.box(x, 4.72, 4.82, .07, 1.26, .06, '#ffffff'); K.box(x, 4.46, 4.84, 1.6, .14, .4, '#f6d9a8'); }
    K.tube([-16, 6.45, 2.6], [16, 6.45, 2.6], .09, '#4a4a5c');
    for (i = 0; i <= n; i++) {
      x = laneX(n, i - .5); j = Math.sin(K.time * 1.3 + i * 1.7) * .05; K.tube([x, 6.4, 2.6], [x + j, 3.35, 2.6], .035, '#77778f'); for (lab = -1; lab < 2; lab += 2) K.tube([x + j * .9, 3.45, 2.6], [x + j + lab * .26, 3.05, 2.6], .025, '#77778f');
      K.rod([x + j, 3.05, 2.6], [x + j * 1.7, 1.15, 2.6], .36, '#f0443a', { top: '#c9352c' }); K.rod([x + j * 1.2, 2.62, 2.6], [x + j * 1.24, 2.5, 2.6], .375, '#ffffff'); K.rod([x + j * 1.5, 1.72, 2.6], [x + j * 1.54, 1.6, 2.6], .375, '#ffffff');
    }
    for (i = -1; i < 2; i += 2) { x = i * (laneX(n, n - 1) + 2.9); K.box(x, .42, 3.6, 2, .12, .6, '#f6d9a8'); K.box(x - .7, 0, 3.6, .14, .42, .5, '#8a5a34'); K.box(x + .7, 0, 3.6, .14, .42, .5, '#8a5a34'); K.ball(x - .4, .72, 3.6, .2, '#3db4f2'); K.ball(x + .05, .72, 3.6, .2, '#3db4f2'); K.tube([x - .5, .14, 2.3], [x + .5, .14, 2.3], .05, '#9a9ab4'); for (j = -1; j < 2; j += 2) { K.rod([x + j * .45, .2, 2.3], [x + j * .7, .2, 2.3], .2, '#3a3a4c'); } }
  }
  function panel3(K, X, Y, Z) {
    K.box(X - .7, 0, Z + .1, .16, 1.7, .2, '#4a4a5c'); K.box(X + .7, 0, Z + .1, .16, 1.7, .2, '#4a4a5c'); K.box(X, 0, Z + .1, 2, .12, .8, '#4a4a5c');
    K.box(X, Y - 1.25, Z, 2.62, 2.6, .28, '#f1f0ea'); K.box(X, Y - 1.1, Z - .1, 2.32, 2.3, .14, '#2b2b45'); for (var i = -1; i < 2; i += 2) { K.ball(X + i * 1.24, Y + 1.27, Z - .15, .06, '#ffce1f'); K.ball(X + i * 1.24, Y - 1.17, Z - .15, .06, '#ffce1f'); }
  }
  function disc3(K, x, y, z, r, d, col, line) {   // almofada redonda virada para a câmera
    K.rod([x, y, z + d], [x, y, z], r, col, { top: col }); if (line) halo3(K, x, y, z - .005, r * .84, line, 3);
  }
  function halo3(K, x, y, z, r, col, px, ink) { var i, l = [], a; for (i = 0; i <= 32; i++) { a = i / 32 * 6.2832; l.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); } if (ink) { K.ribbon(l, INK, 0, 0, 1, ink); for (i = 0; i < l.length; i++) l[i] = [l[i][0], l[i][1], z - .02]; } K.ribbon(l, col, 0, 0, 1, px); }
  function glyph(K, t, x, y, z, h, col, line) { var g = K.label(t, col, line); K.pic(g, [x, y, z], h * g.width / 96, h, { x: [1, 0, 0], y: [0, -1, 0] }); }
  function lane3(K, S, p, i, n) {
    var c = K.ctx, X = laneX(n, i), Y = 2.75, Z = 1.35, A = AN['t' + p.id] || (AN['t' + p.id] = { p: 0 }), col = K.color(p.id), j, note, sp, r, k, R = .37, e, x, y, z = Z - .18, glow, ga = c.globalAlpha, yy = Y + p.an * .05, pts, q;
    panel3(K, X, Y, Z);
    for (j in SPOT) if (j !== 'd' && j !== 'g') { sp = SPOT[j]; K.rod([X + sp[0], yy + sp[1] - .1, z + .04], [X + sp[0], yy + sp[1] - .1, z - .01], R * 1.04, '#3b3b5e', { ink: false }); halo3(K, X + sp[0], yy + sp[1] - .1, z - .015, R, 'rgba(255,255,255,.45)', 4); }
    for (j = S.notes.length - 1; j >= 0; j--) {
      note = S.notes[j]; if (p.done.indexOf(note.id) >= 0) continue; e = note.e + .09; if (e > 1.25) continue; sp = SPOT[note.k]; x = X + sp[0]; y = yy + sp[1] - .1; r = R; k = clamp(1.25 - e, 0, 1); glow = e < .22; c.globalAlpha = clamp(k * 2.2, 0, 1); z = Z - .24;
      if (note.k === 'd') { r *= 1.05 + (1 - clamp(e, 0, 1.2) / 1.2) * .9; disc3(K, x, y, z, r * .8, .07, '#ff8a3d'); glyph(K, '◀ ▶', x, y + .02, z - .02, r * .75, '#ffffff', INK); glyph(K, 'INCLINE', x, y - r * .5, z - .02, r * .38, '#ffffff', INK); }
      else if (note.k === 'g') { pts = function (d) { return [[x - r, y + r, d], [x + r, y + r, d], [x + r, y - r * .1, d], [x + r * .82, y - r * .62, d], [x + r * .5, y - r * 1.02, d], [x, y - r * 1.3, d], [x - r * .5, y - r * 1.02, d], [x - r * .82, y - r * .62, d], [x - r, y - r * .1, d]]; }; K.poly(pts(z + .07), INK, INK, 8); K.poly(pts(z), glow ? '#ffffff' : '#3db4f2', INK, 5); glyph(K, 'SEGURE', x, y + r * .1, z - .02, r * .5, glow ? INK : '#ffffff', glow ? '#ffffff' : INK); }
      else { disc3(K, x, y, z, r, .08, glow ? '#ffffff' : note.k === 'j' ? '#ffce1f' : note.k === 'u' ? '#35d07f' : '#ff7ac0'); glyph(K, note.k === 'j' ? '●' : note.k === 'l' ? '◀' : note.k === 'r' ? '▶' : '▲', x, y, z - .02, r * 1.3, INK); }
      if (e > 0 && note.k !== 'd') halo3(K, x, y, z - .03, r * (1 + e * 1.5), '#ffffff', 6, 12);
      c.globalAlpha = ga;
    }
    A.last = A.last || 'j'; K.shade(X, -.35, .55, .28); boxer3(K, { id: p.id, rv: -1, x: X, y: 0, z: -.35, dx: 0, dz: 1, size: .98, skin: '#e0a878', col: col, shirt: '#ffffff', gl: col, gr: .22, e: p.an > 0 ? 3 - p.an * 1.0 : 0, k: p.k, h: p.h, g: p.gS, dS: p.dS, an: A, bob: Math.sin(K.time * 6 + i) * .03, time: K.time, reach: 1.3, crouch: .1 + p.gS * .2 + Math.abs(p.dS) * .3 });
  }
  function combo(K, p, i, n) { var q; if (p.c > 2) { q = K.p(laneX(n, i), .02, -.9); K.tag('x' + Math.min(4, 1 + Math.floor(p.c / 10)) + '  ·  ' + p.c + ' seguidos', q.x, K.H * .955, 24, p.c > 9 ? '#ffce1f' : '#fff'); } }

  // ---------- lutadores ----------
  function fighterDraw(K, S, f) {
    var A = AN[f.id] || (AN[f.id] = { th: 0, y: 0, t: 0 }), F = fightOf(S, f.id), v = f.rv >= 0 ? RV[f.rv] : null, hang = f.s === 4 && F && F.hang, giant = S.lv === 'rua', down = (f.s === 4 && !hang) || f.s === 5, target, o, head, y, bob = Math.sin(K.time * 5 + f.id * 2) * .035, x = f.x, out;
    target = down ? 1.5 - (f.up || 0) * .75 + Math.sin(K.time * 14) * .1 * (f.up || 0) : f.s === 3 ? .2 : 0; A.th += (target - A.th) * (1 - Math.exp(-(down ? 9 : 14) * K.dt));
    if (f.s === 7) { A.t += K.dt; y = -1.35 - 5 * A.t * A.t; } else { A.t = 0; y = hang ? -1.5 + f.up * .5 : 0; }
    out = x - (F ? F.cx : 0) > 0 ? 1 : -1; if (hang || f.s === 7) x += out * .22 + out * A.t * .8;
    o = { id: f.id, rv: f.rv, x: x, y: y, z: 0, dx: hang || f.s === 7 ? -out : f.d, dz: 0, size: 1.08 * (v ? v.h : 1), wide: v ? v.w : 1, skin: v ? v.skin : '#e0a878', col: v ? v.col : K.color(f.id), shirt: v ? null : '#fff', gl: v ? v.gl : K.color(f.id), gr: giant ? .34 : v && f.rv === 1 ? .25 : .2, e: f.e, k: f.k, h: f.h, g: f.g, dS: f.dS, te: f.te, st: f.s, yw: f.yw, th: A.th, an: A, bob: bob, time: K.time, tired: f.sta < 24, win: f.s === 6, hang: hang || f.s === 7, reach: 1.24, crouch: .15 + f.g * .25 + Math.abs(f.dS) * .35, lean: f.e > 1 ? .16 * (f.e < 2 ? f.e - 1 : 3 - f.e) : f.e > 0 ? -.12 * f.e : 0 };
    if (f.inv && Math.sin(K.time * 40) > 0) o.alpha = .45;
    if (f.s !== 7 && !hang) K.shade(x - (down ? f.d * .8 : 0), 0, down ? .7 : .48, .3);
    head = (K.three ? boxer3 : boxer)(K, o); A.head = head; if (f.s === 7) return;
    if (f.s === 3 || down) stars(K, head);
    if (f.te && S.cam < 0 && !K.three) K.text('!', K.p(head[0], head[1] + .5, 0).x, K.p(head[0], head[1] + .5, 0).y, 54, '#f0443a', 'center', '#fff');
  }
  function stars(K, h) { var i, a, q; for (i = 0; i < 3; i++) { a = K.time * 5 + i * 2.1; if (K.three) { star3(K, [h[0] + Math.cos(a) * .42, h[1] + .44 + Math.sin(a * 2) * .04, h[2] + Math.sin(a) * .42], .13, '#ffce1f', Math.sin(K.time * 3 + i) * .7); continue; } q = K.p(h[0] + Math.cos(a) * .4, h[1] + .42 + Math.sin(a * 2) * .04, h[2] + Math.sin(a) * .4); K.text('★', q.x, q.y, .17 * q.s, '#ffce1f', 'center', INK); } }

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
      if (K.three && S.tr) { gym3(K, S); for (i = 0; i < S.tr.length; i++) lane3(K, S, S.tr[i], i, S.tr.length); return; }
      if (S.tr) { gym(K, S); for (i = 0; i < S.tr.length; i++) lane(K, S, S.tr[i], i, S.tr.length); return; }
      for (i = 0; i < S.fights.length; i++) if (S.fights[i].ph === 'end' || S.fights[i].ph === 'down') wild = true;
      if (S.lv === 'rua') (K.three ? roof3 : roof)(K, S); else (K.three ? arena3 : arena)(K, S, wild);
      for (i = 0; i < S.fs.length; i++) (function (f) { K.put(f.x, 1, 0, function () { fighterDraw(K, S, f); }); })(S.fs[i]);
    },
    over: function (K, S) {
      var i, F, q, f, c = K.ctx, t, col, y;
      if (S.tr) { if (K.three) for (i = 0; i < S.tr.length; i++) combo(K, S.tr[i], i, S.tr.length); return; }
      bars(K, S); says(K, S);
      if (K.three && S.cam < 0) for (i = 0; i < S.fs.length; i++) { f = S.fs[i]; t = AN[f.id] && AN[f.id].head; if (f.te && t) { q = K.p(t[0], t[1] + .5, t[2]); K.text('!', q.x, q.y, 54, '#f0443a', 'center', '#fff'); } }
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
