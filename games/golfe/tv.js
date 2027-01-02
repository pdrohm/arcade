// Golfe na TV: câmera atrás da bola, mapa do buraco, barra de força, vento e cartão. ES5 (a TV é um Chrome 47).
'use strict';
(function () {
  var INK = '#0f0f14', D = Math.PI / 180, V = {};   // V: memória do desenho (câmera, mapa, avisos)
  var PAL = {
    campo: { sky: ['#4fb4ee', '#dff4ff'], rough: '#4aa653', rough2: '#3f9648', fair: '#79cf62', fair2: '#6cc257', green: '#aeee7f', tee: '#8fdc70', sand: '#ffe2a0', water: '#3aa5ea', hill: ['#8fcf9a', '#6dba7c'] },
    praia: { sky: ['#2fb5e8', '#fff1cf'], rough: '#8fc962', rough2: '#7fba55', fair: '#a5dd6d', fair2: '#98d162', green: '#c9f58c', tee: '#b0e37a', sand: '#ffe6ae', water: '#22a7d8', hill: ['#7fd0ea', '#46bfe0'] },
    perto: { sky: ['#ff9d5c', '#ffe9b8'], rough: '#4f9f5b', rough2: '#458f51', fair: '#7cc766', fair2: '#70ba5b', green: '#b4ea82', tee: '#8fd473', sand: '#ffe2a0', water: '#3b8fe0', hill: ['#e08a6a', '#b86a6a'] },
    mini: { sky: ['#7c5cd6', '#ffc3e0'], rough: '#f4cf8b', rough2: '#ecc37a', fair: '#2fae68', fair2: '#29a05f', green: '#2fae68', tee: '#2fae68', sand: '#ffe2a0', water: '#3aa5ea', hill: ['#a98be8', '#8a6ad6'] },
  };
  function pal(S) { return PAL[S.lv] || PAL.campo; }
  function ball(S) { var i; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id === S.cur) return S.ps[i]; return S.ps[0]; }
  function fresh(S, C) { return C && C.hi === S.hi && C.level === S.lv && C.pin ? C : null; }
  function num(d) { return d < 10 ? String(Math.round(d * 10) / 10).replace('.', ',') + ' m' : Math.round(d) + ' m'; }
  function inside(p, x, z) { var c = false, i, j, a, b; for (i = 0, j = p.length - 1; i < p.length; j = i++) { a = p[i]; b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function flat(p, y) { var o = [], i; for (i = 0; i < p.length; i++) o.push([p[i][0], y || 0, p[i][1]]); return o; }
  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }

  // ---------- câmera ----------
  function camera(K, S, G, C) {
    var b = ball(S), dx = Math.sin(S.dir), dz = Math.cos(S.dir), H = fresh(S, C), mini = S.lv === 'mini', t, k, e;
    if (S.ph !== V.ph || S.hi !== V.hi || S.cur !== V.cur) { if (S.ph === 'aim') V.shot = (V.shot || 0) + 1; V.ph = S.ph; V.hi = S.hi; V.cur = S.cur; }
    if (S.ph === 'intro' && H) {   // voo da bandeira até a saída
      t = Math.min(1, S.pt / (S.hi ? 2.2 : 3)); e = t * t * (3 - 2 * t); k = 1 - e;
      var px = H.pin[0], pz = H.pin[1], tx = H.tee[0], tz = H.tee[1], l = Math.sqrt((px - tx) * (px - tx) + (pz - tz) * (pz - tz)) || 1, ux = (px - tx) / l, uz = (pz - tz) / l;
      if (mini) return { id: 'i' + S.hi, x: tx * e + px * k, y: 6 + 3.5 * Math.sin(Math.PI * t), z: (tz - 5) * e + (pz - 7) * k, tx: tx * e + px * k, ty: 0, tz: (tz + 4) * e + pz * k, fov: 50, ease: 0 };
      return { id: 'i' + S.hi, x: tx + (px - tx) * k - ux * 22, y: 7 + Math.min(34, l * 0.16) * Math.sin(Math.PI * t), z: tz + (pz - tz) * k - uz * 22, tx: tx + (px - tx) * k + ux * (2 + 26 * e), ty: 0, tz: tz + (pz - tz) * k + uz * (2 + 26 * e), fov: 50, ease: 0 };
    }
    if (S.ph === 'card' && H) { t = S.tm * 0.12 + 0.5; e = mini ? 6.5 : 21; return { id: 'c' + S.hi, x: H.pin[0] - Math.sin(t) * e, y: mini ? 4.6 : 9, z: H.pin[1] - Math.cos(t) * e, tx: H.pin[0], ty: mini ? 0 : 1, tz: H.pin[1], fov: 48, ease: 0 }; }   // passeio em volta da bandeira
    if (mini) { k = S.ph === 'aim' ? 1 : 1.1; return { id: 's' + V.shot, x: b.x - dx * 4.7 * k, y: 3.9 * k, z: b.z - dz * 4.7 * k, tx: b.x + dx * 2.9, ty: 0, tz: b.z + dz * 2.9, fov: 52, ease: S.ph === 'aim' ? 9 : 4 }; }
    if (S.soft) { k = Math.min(16, S.dp); return { id: 's' + V.shot, x: b.x - dx * (3.4 + k * 0.18), y: 1.9 + k * 0.17, z: b.z - dz * (3.4 + k * 0.18), tx: b.x + dx * k * 0.55, ty: 0, tz: b.z + dz * k * 0.55, fov: 46, ease: S.ph === 'aim' ? 9 : 3 }; }
    if (S.ph === 'aim' || (S.ph === 'fly' && S.pt < 0.28)) { V.near = 0; return { id: 's' + V.shot, x: b.x - dx * 7.6, y: 3.2, z: b.z - dz * 7.6, tx: b.x + dx * 26, ty: -1.2, tz: b.z + dz * 26, fov: 46, ease: 9 }; }
    // no ar: atrás e acima; chegando no chão, chega mais perto
    if (b.y < 5 && S.pt > 1.4) V.near = Math.min(1, (V.near || 0) + K.dt * 0.9);
    k = V.near || 0; e = 17 - 7.5 * k;
    if (S.ph === 'rest' && H && S.dp > 1) { t = (H.pin[0] - b.x) * dx + (H.pin[1] - b.z) * dz; if (t < 0 && t > -30) e += 3 - t; }   // passou da bandeira: recua para mostrar as duas
    return { id: 's' + V.shot, x: b.x - dx * e, y: Math.max(3, b.y * 0.72 + 6.5 - 2.6 * k), z: b.z - dz * e, tx: b.x + dx * 5, ty: b.y * 0.85, tz: b.z + dz * 5, fov: 48, ease: S.pt < 1 ? 3.2 : 6 };
  }

  // ---------- fundo e chão ----------
  function back(K, S, P) {
    var c = K.ctx, y, W = K.W, i, l, x, yaw = Math.atan2(K.F[0], K.F[2]), k = K.focal, sea = S.lv === 'praia';
    K.sky(P.sky[0], P.sky[1]); y = K.horizon();
    if (S.lv === 'perto') { x = W / 2 + k * Math.tan(Math.max(-1.2, Math.min(1.2, 0.25 - yaw))); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(x, y - K.H * 0.09, K.H * 0.1, 0, 7); c.fill(); }
    for (i = 0; i < 6; i++) {   // nuvens
      x = ((i * 0.55 - yaw + K.time * 0.004 + 9) % 3.3 - 1.65) * k + W / 2; l = y - K.H * (0.2 + (i * 7 % 5) * 0.045); if (l < -40) continue;
      c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x, l, 22, 0, 7); c.arc(x + 28, l - 10, 28, 0, 7); c.arc(x + 60, l, 20, 0, 7); c.fill(); c.fillRect(x - 6, l + 2, 72, 19);
    }
    for (l = 0; l < 2; l++) {
      c.fillStyle = P.hill[l]; c.beginPath(); c.moveTo(-20, y + 2);
      for (i = -20; i <= W + 40; i += 40) { x = yaw + (i - W / 2) / k; c.lineTo(i, y - (sea ? 6 + l * 2 : 14 + (1 - l) * 16) - (sea ? 0 : (Math.sin(x * 5 + l * 2) + Math.sin(x * 11.3 + l)) * (13 - l * 3))); }
      c.lineTo(W + 40, y + 2); c.closePath(); c.fill();
    }
  }
  function waves(K, S, H, P) {   // risquinhos brancos na água, só perto da câmera
    var c = K.cam, n = 0, i, j, x, z, s, q, gx = Math.round((c.x + K.F[0] * 38) / 9), gz = Math.round((c.z + K.F[2] * 38) / 9);
    for (i = -5; i <= 5; i++) for (j = -5; j <= 6; j++) {
      x = (gx + i + hash(gx + i, gz + j) * 0.8) * 9; z = (gz + j + hash(gz + j, gx + i) * 0.8) * 9;
      q = K.p(x, 0, z); if (q.d < 3 || q.d > 95 || q.x < 0 || q.x > K.W) continue;
      if (kind(H, x, z) !== 'water' || kind(H, x + 2, z) !== 'water' || ++n > 40) continue;
      s = Math.sin(K.time * 1.6 + i * 2 + j); K.ctx.globalAlpha = 0.35 + s * 0.25; K.path([[x + s * 0.4, 0, z], [x + 0.9 + s * 0.4, 0, z + 0.25], [x + 2 + s * 0.4, 0, z]], '#fff', 0.13);
    }
    K.ctx.globalAlpha = 1;
  }
  function kind(H, x, z) { var i, b; if (H !== V.kH) { V.kH = H; V.kb = []; for (i = 0; i < H.shapes.length; i++) V.kb.push(bounds(H.shapes[i].p)); } for (i = H.shapes.length - 1; i >= 0; i--) { b = V.kb[i]; if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && inside(H.shapes[i].p, x, z)) return H.shapes[i].t; } return H.base; }
  function bounds(p) { var a = 1e9, b = 1e9, c = -1e9, d = -1e9, i; for (i = 0; i < p.length; i++) { a = Math.min(a, p[i][0]); b = Math.min(b, p[i][1]); c = Math.max(c, p[i][0]); d = Math.max(d, p[i][1]); } return [a, b, c, d]; }
  function course(K, S, H, P) {
    var i, j, s, p, n, hasWater = H.base === 'water', near = S.soft || S.ph !== 'aim';
    if (!K.three) { K.ground(P[H.base === 'water' ? 'water' : 'rough']); if (H.base !== 'water') tufts(K, H, P); }
    for (i = 0; i < H.shapes.length; i++) {
      s = H.shapes[i]; p = s.p;
      if (s.t === 'water') { hasWater = true; K.poly(flat(p), '#d9f2ff', null); K.poly(flat(p), P.water, INK, 2.5); continue; }
      if (K.three && s.t === 'sand') { sand3(K, p, P); continue; }
      K.poly(flat(p), P[s.t], s.t === 'fair' || s.t === 'rough' ? null : 'rgba(15,15,20,.55)', s.t === 'green' ? 3 : 2);
      if (s.bands) { n = s.bands; for (j = 0; j < n - 1; j += 2) K.poly([[p[j][0], 0, p[j][1]], [p[j + 1][0], 0, p[j + 1][1]], [p[p.length - 2 - j][0], 0, p[p.length - 2 - j][1]], [p[p.length - 1 - j][0], 0, p[p.length - 1 - j][1]]], P.fair2); }
      if (s.t === 'tee') { K.cyl(-3, 0, 0.3, 0.14, 0.24, '#f0443a'); K.cyl(3, 0, 0.3, 0.14, 0.24, '#f0443a'); }
    }
    if (K.three && H.base !== 'water') tufts3(K, H, P, ball(S));
    if (hasWater) waves(K, S, H, P);
    if (H.pts) { var cs = ['#f0443a', '#ff8a3d', '#ffce1f', '#ffffff', '#ffffff']; for (i = 4; i >= 0; i--) K.disc(H.pin[0], 0.01, H.pin[1], H.pts[i][0], i === 0 ? 'rgba(240,68,58,.35)' : null, cs[i], 'y', near ? 4 : 2.5); }
    if (S.soft && near) slope(K, S, H);
  }
  // capim: marcas no chão que dão a sensação de velocidade
  function tufts(K, H, P) {
    var c = K.cam, i, j, x, z, q, h, gx = Math.round((c.x + K.F[0] * 17) / 4), gz = Math.round((c.z + K.F[2] * 17) / 4), x2 = K.ctx, n = 0;
    x2.fillStyle = P.rough2; x2.beginPath();
    for (i = -7; i <= 7; i++) for (j = -5; j <= 7; j++) {
      h = hash(gx + i, gz + j); x = (gx + i + h) * 4; z = (gz + j + hash(gz + j, gx + i)) * 4; q = K.p(x, 0, z);
      if (q.d < 1.5 || q.d > 60 || q.x < -20 || q.x > K.W + 20 || n > 110) continue; n++;
      h = q.s * 0.22; x2.moveTo(q.x - h, q.y); x2.lineTo(q.x - h * 0.6, q.y - h * 1.3); x2.lineTo(q.x, q.y - h * 0.3); x2.lineTo(q.x + h * 0.5, q.y - h * 1.5); x2.lineTo(q.x + h, q.y);
    }
    x2.fill();
  }
  // caimento do green: pontinhos descendo a ladeira
  function slope(K, S, H) {
    var g = V.sl, i, x, z, l, t, a; if (!g || g.H !== H) {
      g = V.sl = { H: H, p: [] }; var s = null; for (i = 0; i < H.shapes.length; i++) if (H.shapes[i].t === 'green') s = H.shapes[i].p;
      if (s) for (x = -16; x <= 16; x += 1.9) for (z = -16; z <= 16; z += 1.9) if (inside(s, H.pin[0] + x, H.pin[1] + z) && inside(s, H.pin[0] + x + H.sl[0] * 6, H.pin[1] + z + H.sl[1] * 6)) g.p.push([H.pin[0] + x, H.pin[1] + z]);
    }
    l = Math.sqrt(H.sl[0] * H.sl[0] + H.sl[1] * H.sl[1]); if (l < 0.04) return;
    for (i = 0; i < g.p.length; i++) {
      t = (K.time * (0.35 + l) + hash(i, 3)) % 1; a = 1.5 * t; x = g.p[i][0] + H.sl[0] / l * a; z = g.p[i][1] + H.sl[1] / l * a;
      K.ctx.globalAlpha = Math.sin(t * Math.PI) * 0.65; K.path([[x, 0, z], [x + H.sl[0] / l * 0.34, 0, z + H.sl[1] / l * 0.34]], '#1c7a45', 0.07);
    }
    K.ctx.globalAlpha = 1;
  }

  // ---------- coisas em pé ----------
  function treeArt(kindN) {   // desenha uma vez só, depois é carimbo
    var t = V.trees || (V.trees = {}); if (t[kindN]) return t[kindN];
    var cv = document.createElement('canvas'), c, i, a; cv.width = 160; cv.height = 240; c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 6;
    function blobs(l, col) { c.beginPath(); for (var q = 0; q < l.length; q++) { c.moveTo(l[q][0] + l[q][2], l[q][1]); c.arc(l[q][0], l[q][1], l[q][2], 0, 7); } c.stroke(); c.fillStyle = col; c.fill(); }
    if (kindN === 2) {
      c.beginPath(); c.moveTo(66, 236); c.quadraticCurveTo(92, 150, 80, 66); c.lineTo(92, 66); c.quadraticCurveTo(108, 150, 88, 236); c.closePath(); c.fillStyle = '#c98b4b'; c.stroke(); c.fill();
      for (i = 0; i < 7; i++) { a = (-200 + i * 38) * D; c.beginPath(); c.moveTo(86, 64); c.quadraticCurveTo(86 + Math.cos(a) * 46, 40 + Math.sin(a) * 40, 86 + Math.cos(a) * 72, 74 + Math.sin(a) * 40); c.quadraticCurveTo(86 + Math.cos(a) * 36, 62 + Math.sin(a) * 16, 86, 64); c.fillStyle = i % 2 ? '#2f9e57' : '#3fbf6b'; c.stroke(); c.fill(); }
      c.fillStyle = '#7a4a21'; c.beginPath(); c.arc(80, 70, 8, 0, 7); c.arc(96, 72, 8, 0, 7); c.fill();
    } else {
      c.fillStyle = '#8a5a2e'; c.beginPath(); c.rect(68, 160, 24, 76); c.stroke(); c.fill();
      if (kindN === 1) { for (i = 0; i < 3; i++) { c.beginPath(); c.moveTo(80, 8 + i * 44); c.lineTo(30 - i * 8 + 10, 96 + i * 44); c.lineTo(130 + i * 8 - 10, 96 + i * 44); c.closePath(); c.fillStyle = ['#3a9d62', '#2f8a55', '#26774a'][i]; } for (i = 2; i >= 0; i--) { c.beginPath(); c.moveTo(80, 8 + i * 44); c.lineTo(38 - i * 8, 96 + i * 42); c.lineTo(122 + i * 8, 96 + i * 42); c.closePath(); c.fillStyle = ['#46b173', '#379a60', '#2b8250'][i]; c.stroke(); c.fill(); } }
      else { blobs([[80, 58, 46], [46, 104, 40], [114, 104, 40], [80, 124, 46]], '#2f9450'); c.fillStyle = '#4cb868'; c.beginPath(); c.arc(68, 50, 30, 0, 7); c.arc(42, 94, 22, 0, 7); c.arc(104, 90, 20, 0, 7); c.fill(); }
    }
    t[kindN] = cv; return cv;
  }
  function trees(K, S, H, b) {
    if (K.three) { trees3(K, H, b); return; }
    var i, bd = K.cs([b.x, b.y, b.z])[2];
    for (i = 0; i < H.trees.length; i++) (function (t) {
      var q = K.p(t[0], 0, t[1]), h = t[3] * 1.06, w = h * 0.67; if (q.d < 1.2 || q.x < -w * q.s || q.x > K.W + w * q.s) return;
      K.shade(t[0], t[1], t[2] * 0.8, 0.2);
      K.put(t[0], 0, t[1], function () { var hid = q.d < bd + 1 && q.d < 24; if (hid) K.ctx.globalAlpha = 0.3; K.sprite(treeArt(t[4] || 0), t[0] + (t[4] === 2 ? Math.sin(K.time * 1.3 + i) * 0.12 : 0), 0, t[1], w, h); K.ctx.globalAlpha = 1; });
    })(H.trees[i]);
  }
  function flag(K, S, H, b) {
    var x = H.pin[0], z = H.pin[1], mini = H.mini, c = K.ctx, q = K.p(x, 0, z), w = S.wd, k, h, top, i, f, d = Math.sqrt((b.x - x) * (b.x - x) + (b.z - z) * (b.z - z)), lift = Math.max(0, Math.min(1, 1 - d / 1.6)) * (S.ph === 'fly' || S.ph === 'rest' ? 1 : 0);
    if (q.d < 0.4) return;
    K.disc(x, 0.004, z, mini ? 0.3 : 0.27, INK, S.soft ? '#fff' : INK, 'y', 2);
    K.put(x, 0, z + 0.05, function () {
      h = mini ? 1.35 : 2.4; k = Math.max(h * q.s, S.ph === 'intro' ? 60 : 54) / q.s; h = k; top = K.p(x, h + lift * 1.2, z); var bot = K.p(x, lift * 1.2, z), L = h * q.s * 0.42, dirW = w[0] * K.R[0] + w[1] * K.R[2] < -0.3 ? -1 : 1, v = Math.sqrt(w[0] * w[0] + w[1] * w[1]), drop = Math.max(0, 0.5 - v * 0.08) * L;
      if (K.three) { flag3(K, S, x, z, h, lift * 1.2, q, dirW, v, L, drop); return; }
      c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = Math.max(4, q.s * 0.09); c.beginPath(); c.moveTo(bot.x, bot.y); c.lineTo(top.x, top.y); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.6, q.s * 0.045); c.stroke();
      c.beginPath(); c.moveTo(top.x, top.y); for (i = 1; i <= 4; i++) { f = i / 4; c.lineTo(top.x + dirW * L * f, top.y + L * 0.32 * f + drop * f + Math.sin(K.time * (4 + v) + i * 1.3) * L * 0.05); }
      c.lineTo(top.x, top.y + L * 0.64); c.closePath(); c.fillStyle = '#f0443a'; c.fill(); c.strokeStyle = INK; c.lineJoin = 'round'; c.lineWidth = Math.max(2, Math.min(5, L * 0.07)); c.stroke();
    });
  }

  // ---------- minigolfe ----------
  function miniCourse(K, S, H, P) {
    var i, j, k, w, b, x, z, m, a, t, n, c = K.ctx;
    if (K.three) tufts3(K, H, P, ball(S)); else { K.ground(P.rough); tufts(K, H, P); }
    for (i = 0; i < H.walls.length; i++) {
      w = H.walls[i]; K.poly(flat(w), P.fair);
      if (K.three) { if (V.ceH !== H) { V.ceH = H; V.ce = []; } b = V.ce[i] || (V.ce[i] = cells(w)); for (j = 0; j < b.length; j++) K.poly(b[j], P.fair2); continue; }
      c.save(); if (K.trace(flat(w))) { c.clip(); b = bounds(w); for (x = Math.floor(b[0]); x < b[2]; x++) for (z = Math.floor(b[1]); z < b[3]; z++) if ((x + z) % 2) K.floor(x, z, x + 1, z + 1, P.fair2); } c.restore();
    }
    for (i = 0; i < H.ponds.length; i++) { K.poly(flat(H.ponds[i]), P.water, INK, 3); b = bounds(H.ponds[i]); for (j = 0; j < 3; j++) { x = b[0] + 0.4 + (j * 0.5) % (b[2] - b[0] - 0.9); z = b[1] + 0.6 + j * 0.9 + Math.sin(K.time * 1.5 + j) * 0.12; K.path([[x, 0, z], [x + 0.2, 0, z + 0.08], [x + 0.45, 0, z]], '#fff', 0.05); } }
    for (i = 0; i < H.zones.length; i++) {   // rampas: setas andando para onde a bola é puxada
      w = H.zones[i]; b = bounds(w.p); K.poly(flat(w.p), 'rgba(255,206,31,.30)', 'rgba(15,15,20,.45)', 2); a = Math.atan2(w.a[0], w.a[1]);
      for (x = b[0] + 0.55; x < b[2] - 0.2; x += 1.05) for (z = b[1] + 0.55; z < b[3] - 0.2; z += 1.05) { k = (K.time * 0.8) % 1 * 0.5 - 0.25; m = Math.sin(a); n = Math.cos(a); var ux = x + m * k, uz = z + n * k; K.path([[ux - m * 0.16 - n * 0.2, 0, uz - n * 0.16 + m * 0.2], [ux + m * 0.1, 0, uz + n * 0.1], [ux - m * 0.16 + n * 0.2, 0, uz - n * 0.16 - m * 0.2]], '#fff', 0.09); }
    }
    K.floor(H.tee[0] - 0.55, H.tee[1] - 0.4, H.tee[0] + 0.55, H.tee[1] + 0.4, '#3dc47c', INK);
    if (H.tube) { t = H.tube; K.disc(t.x, 0.005, t.z, t.r, INK, '#ff7ac0', 'y', 6); K.disc(t.tx, 0.005, t.tz, t.r * 0.8, INK, '#ff7ac0', 'y', 6); if (K.three) { K.torus([t.x, 0.02, t.z], t.r * 1.05, '#ff7ac0', [0, 1, 0]); K.torus([t.tx, 0.02, t.tz], t.r * 0.85, '#ff7ac0', [0, 1, 0]); } }
    for (i = 0; i < H.walls.length; i++) walls(K, H.walls[i]);
    for (i = 0; i < H.blocks.length; i++) (function (q) { var e = bounds(q), tall = H.mill && Math.abs(e[1] - H.mill.z) < 0.1; if (tall) return; K.put((e[0] + e[2]) / 2, 0, (e[1] + e[3]) / 2, function () { K.box((e[0] + e[2]) / 2, 0, (e[1] + e[3]) / 2, e[2] - e[0], 0.32, e[3] - e[1], '#d9703a', { top: '#ff8a3d', side: '#b4552a' }); }); })(H.blocks[i]);
    for (i = 0; i < H.bumps.length; i++) (function (q, n2) { K.put(q[0], 0, q[1], function () { var hot = V.bump && V.bump.x === q[0] && K.time - V.bump.at < 0.2 ? 1.18 : 1; K.shade(q[0], q[1], q[2] * 1.15, 0.25); K.cyl(q[0], 0, q[1], q[2] * hot, 0.42, '#f1f0ea', n2 % 2 ? '#ff7ac0' : '#3db4f2'); K.disc(q[0], 0.43, q[1], q[2] * 0.5 * hot, '#ffce1f', INK); }); })(H.bumps[i], i);
    if (H.mill) mill(K, S, H.mill, H.walls[0]);
    if (H.mover) { m = H.mover; x = m.x + Math.sin(S.tm * m.sp) * m.amp; K.line([m.x - m.amp - m.w / 2, 0.01, m.z], [m.x + m.amp + m.w / 2, 0.01, m.z], 'rgba(15,15,20,.5)', 0.1); (function (mx) { K.put(mx, 0, m.z, function () { K.box(mx, 0, m.z, m.w, 0.5, m.d, '#f0443a', { top: '#ff7a6e', side: '#b8322a' }); K.path([[mx - m.w * 0.3, 0.25, m.z - m.d / 2 - 0.01], [mx + m.w * 0.3, 0.25, m.z - m.d / 2 - 0.01]], '#fff', 0.1); }); })(x); }
    decor(K, H);
  }
  function walls(K, p) {
    if (K.three) { walls3(K, p); return; }
    var i, n = p.length, a, b, l, nx, nz, area = 0, T = 0.2, h = 0.24, L = [], cam = K.cam, s;
    for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    s = area > 0 ? 1 : -1;
    for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1; nx = s * (b[1] - a[1]) / l; nz = -s * (b[0] - a[0]) / l; L.push({ a: a, b: b, nx: nx, nz: nz, ex: (b[0] - a[0]) / l * T, ez: (b[1] - a[1]) / l * T, d: K.cs([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2])[2] }); }
    L.sort(function (u, v) { return v.d - u.d; });
    for (i = 0; i < n; i++) (function (w) {
      function side(ox, oz, col) { K.poly([[w.a[0] + ox, 0, w.a[1] + oz], [w.b[0] + ox, 0, w.b[1] + oz], [w.b[0] + ox, h, w.b[1] + oz], [w.a[0] + ox, h, w.a[1] + oz]], col, INK, 2); }
      var see = (cam.x - w.a[0]) * w.nx + (cam.z - w.a[1]) * w.nz > 0;   // a câmera está do lado de fora desta parede?
      if (see) side(w.nx * T, w.nz * T, '#8a5a2e'); else side(0, 0, '#a86c38');
      K.poly([[w.a[0] - w.ex, h, w.a[1] - w.ez], [w.b[0] + w.ex, h, w.b[1] + w.ez], [w.b[0] + w.nx * T + w.ex, h, w.b[1] + w.nz * T + w.ez], [w.a[0] + w.nx * T - w.ex, h, w.a[1] + w.nz * T - w.ez]], '#e0a458', INK, 2);
    })(L[i]);
  }
  function mill(K, S, m, wall) {
    if (K.three) { mill3(K, S, m, wall); return; }
    var b = bounds(wall), y = 2.2, a0 = S.tm * m.sp, i;
    K.put(0, 0, m.z + 0.1, function () {
      var c = K.ctx, r, al = S.ph !== 'intro' && m.z - K.cam.z < 5.6 ? 0.3 : 1;   // perto da câmera fica transparente: a bola tem que aparecer
      K.box((b[0] - m.w / 2) / 2, 0, m.z + 0.7, -m.w / 2 - b[0], 0.75, 1.4, '#f1f0ea', { top: '#ff7ac0', side: '#cfcdc2' }); K.box((b[2] + m.w / 2) / 2, 0, m.z + 0.7, b[2] - m.w / 2, 0.75, 1.4, '#f1f0ea', { top: '#ff7ac0', side: '#cfcdc2' });
      K.ctx.globalAlpha = al; K.poly([[-m.w / 2, 0.75, m.z], [m.w / 2, 0.75, m.z], [m.w / 2 + 0.25, 0.75, m.z], [0.62, 2.4, m.z], [-0.62, 2.4, m.z], [-m.w / 2 - 0.25, 0.75, m.z]], '#f1f0ea', INK, 3); K.poly([[-0.85, 2.36, m.z], [0.85, 2.36, m.z], [0, 3.1, m.z]], '#f0443a', INK, 3); K.disc(0, 1.35, m.z, 0.2, '#3db4f2', INK, 'z');
      for (i = 0; i < 4; i++) { r = (a0 + i * 90) * D; var sx = Math.sin(r), cy = -Math.cos(r), R = 2.08; K.poly([[0, y, m.z - 0.08], [sx * R + cy * 0.2, y + cy * R - sx * 0.2, m.z - 0.08], [sx * R - cy * 0.2, y + cy * R + sx * 0.2, m.z - 0.08]], i % 2 ? '#ffce1f' : '#ff8a3d', INK, 2.5); }
      K.disc(0, y, m.z - 0.1, 0.15, '#f0443a', INK, 'z'); c.globalAlpha = 1;
    });
  }
  function decor(K, H) {   // enfeites do parque, fora da pista
    var b = [1e9, 1e9, -1e9, -1e9], i, q, D2, cs = ['#ff7ac0', '#3db4f2', '#ffce1f', '#35d07f'];
    for (i = 0; i < H.walls.length; i++) { q = bounds(H.walls[i]); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
    D2 = [[b[0] - 1.6, 3, 0], [b[2] + 1.7, 5.2, 1], [b[0] - 2.2, 8.2, 2], [b[2] + 2.3, 10.4, 3], [b[0] - 1.5, 12.6, 1], [b[2] + 1.4, 1, 2], [b[0] + 1, b[3] + 2.4, 3], [b[2] - 0.6, b[3] + 2.2, 0], [(b[0] + b[2]) / 2, b[3] + 3.4, 2], [b[0] - 5, b[3] + 5, 0], [b[2] + 5, b[3] + 4, 0], [b[0] - 6, 6, 0], [b[2] + 6.4, 7, 0]];
    for (i = 0; i < D2.length; i++) (function (d, n) {
      q = K.p(d[0], 0, d[1]); if (q.d < 2.2) return;
      K.put(d[0], 0, d[1], function () {
        var x = d[0], z = d[1]; K.shade(x, z, 0.5, 0.22);
        if (K.three && d[2] < 3) { deco3(K, x, z, d[2], n, cs); return; }
        if (d[2] === 0) K.sprite(treeArt(n % 2 ? 2 : 0), x, 0, z, 2.1, 3.1);
        else if (d[2] === 1) { K.cyl(x, 0, z, 0.12, 0.3, '#fff'); K.ball(x, 0.75, z, 0.52, '#fff', { mark: function (c, X, Y, R) { c.fillStyle = 'rgba(15,15,20,.18)'; for (var a = 0; a < 9; a++) { c.beginPath(); c.arc(X + (a % 3 - 1) * R * 0.5, Y + (Math.floor(a / 3) - 1) * R * 0.5, R * 0.1, 0, 7); c.fill(); } } }); }
        else if (d[2] === 2) { for (var f = 0; f < 5; f++) { var fx = x + (f % 3 - 1) * 0.4, fz = z + (f % 2) * 0.35, p0 = K.p(fx, 0, fz), p1 = K.p(fx + Math.sin(K.time * 1.4 + f) * 0.04, 0.5 + f % 2 * 0.15, fz); K.ctx.strokeStyle = '#23804a'; K.ctx.lineWidth = Math.max(2, p0.s * 0.05); K.ctx.beginPath(); K.ctx.moveTo(p0.x, p0.y); K.ctx.lineTo(p1.x, p1.y); K.ctx.stroke(); K.ball(fx, 0.55 + f % 2 * 0.15, fz, 0.15, cs[(f + n) % 4]); } }
        else { K.cyl(x, 0, z, 0.06, 1.5, '#fff'); K.poly([[x, 1.5, z], [x + 0.8, 1.28, z], [x, 1.02, z]], cs[n % 4], INK, 2.5); }
      });
    })(D2[i], i);
  }

  // ---------- 3D (K.three): as mesmas coisas, em sólidos ----------
  function back3(K, S, P, H) {
    var c = K.cam, yaw = Math.atan2(K.F[0], K.F[2]), k = K.focal, sea = S.lv === 'praia', i, a, r, x, z, y, h, HF = Math.atan(K.W / 2 / k);
    function off(a, m) { a = (a - yaw) % 6.2832; if (a > Math.PI) a -= 6.2832; if (a < -Math.PI) a += 6.2832; return Math.abs(a) > HF + m; }
    K.sky(P.sky[0], P.sky[1]); K.ground(P[H && H.base === 'water' ? 'water' : 'rough']);
    if (sea) { y = K.horizon(); K.ctx.fillStyle = P.hill[1]; K.ctx.fillRect(0, y - 1, K.W, c.y * k / 430 + 4); }   // faixa de mar lá no fundo
    if (S.lv === 'perto' && !off(0.25, 0.2)) K.solid('ball', [c.x + Math.sin(0.25) * 700, 700 * K.H * 0.09 / k, c.z + Math.cos(0.25) * 700], [60, 0, 0], [0, 60, 0], [0, 0, 60], '#fff3c4', { ink: false, edge: false, flat: true });
    for (i = 0; i < 9; i++) { a = i * 0.7 + K.time * 0.004; if (off(a, 0.15)) continue; r = 330 + i % 3 * 40; K.cloud(c.x + Math.sin(a) * r, r * K.H * (0.19 + (i * 7 % 5) * 0.045) / k, c.z + Math.cos(a) * r, 6.5 + i % 3 * 1.6); }
    if (sea) {
      for (i = 0; i < 9; i++) { a = i * 0.7 + 0.3; if (off(a, 0.1)) continue; x = c.x + Math.sin(a) * 560; z = c.z + Math.cos(a) * 560; if (i % 3) K.dome(x, 0, z, 46 - i % 2 * 14, 15 - i % 2 * 5, '#5fc08a'); else { a = 6; K.rbox(x, 1.6, z, 20, 4, 6, -yaw, '#f0443a'); K.poly([[x + K.R[0] * 1, 5, z + K.R[2]], [x + K.R[0] * 1, 27, z + K.R[2]], [x + K.R[0] * 12, 6, z + K.R[2] * 12]], '#ffffff', INK, 1.5); K.poly([[x - K.R[0], 5, z - K.R[2]], [x - K.R[0], 22, z - K.R[2]], [x - K.R[0] * 9, 6, z - K.R[2] * 9]], '#ffce1f', INK, 1.5); } }
      return;
    }
    for (r = 0; r < 2; r++) for (i = 0; i < 17; i++) {
      a = i * 0.3696 + r * 0.19; if (off(a, 0.22)) continue; h = hash(i, r + 5); y = r ? 470 : 590;
      K.dome(c.x + Math.sin(a) * y, -1, c.z + Math.cos(a) * y, (r ? 95 : 135) + h * 40, (r ? 13 : 30) + h * (r ? 9 : 17), P.hill[r]);
    }
  }
  function tufts3(K, H, P, b) {   // capim: tufos de três folhas, longe da bola
    var c = K.cam, i, j, x, z, q, h, n = 0, e, mini = H.mini, gx = Math.round((c.x + K.F[0] * 17) / 4), gz = Math.round((c.z + K.F[2] * 17) / 4);
    for (i = -7; i <= 7; i++) for (j = -4; j <= 7; j++) {
      h = hash(gx + i, gz + j); x = (gx + i + h) * 4; z = (gz + j + hash(gz + j, gx + i)) * 4; q = K.p(x, 0, z);
      if (q.d < 3 || q.d > 42 || q.x < -20 || q.x > K.W + 20 || n > 48) continue; if (Math.abs(x - b.x) + Math.abs(z - b.z) < 2.5) continue;
      if (mini) { for (e = 0; e < H.walls.length; e++) if (inside(H.walls[e], x, z)) break; if (e < H.walls.length) continue; } else if (kind(H, x, z) !== 'rough') continue;
      n++; h = 0.2 + h * 0.14; for (e = -1; e < 2; e += 2) K.cone([x + e * 0.07, 0, z], [x + e * 0.17, h * (e > 0 ? 1.25 : 1), z], 0.075, P.rough2, { ink: false, edge: false });
    }
  }
  function palm(K, x, z, h, far, i) {
    var w = Math.sin(K.time * 1.3 + i) * 0.02 * h, b = h * 0.09, a = [x - b, 0, z], m, p, e, n = far ? 5 : 7, N = far ? 2 : 4, t, r, s, L = h * 0.33;
    for (e = 1; e <= N; e++) { t = e / N; m = [x - b + (b + w) * (1 - (1 - t) * (1 - t)), h * 0.74 * t, z]; K.rod(a, m, h * (0.042 - t * 0.012), e % 2 ? '#c98b4b' : '#b87a3e'); a = m; }
    for (e = 0; e < n; e++) { r = e / n * 6.2832 + i; s = Math.sin(r); t = Math.cos(r); p = e % 2 ? 0.25 : 0.55; K.solid('ball', [a[0] + s * L * 0.62, a[1] + h * 0.05 - p * L * 0.3, a[2] + t * L * 0.62], [s * L * 0.72, -p * L * 0.6, t * L * 0.72], [s * p * h * 0.018, h * 0.022, t * p * h * 0.018], [t * h * 0.07, 0, -s * h * 0.07], e % 2 ? '#2f9e57' : '#3fbf6b'); }
    K.ball(a[0], a[1], a[2] - h * 0.02, h * 0.045, '#7a4a21');
  }
  function plant(K, k, x, z, h, far, i) { if (k === 2) palm(K, x, z, h, far, i); else if (k === 1) K.pine(x, 0, z, h / 3.4, i % 3 ? '#379a60' : '#2b8250'); else K.tree(x, 0, z, h / 3.05, i % 3 ? '#3aa75c' : '#4cb868'); }
  function trees3(K, H, b) {
    var i, t, q, h, bd = K.cs([b.x, b.y, b.z])[2];
    for (i = 0; i < H.trees.length; i++) { t = H.trees[i]; q = K.p(t[0], 0, t[1]); h = t[3] * 1.06; if (q.d < 1.2 || q.x < -h * 0.4 * q.s || q.x > K.W + h * 0.4 * q.s) continue; if (q.d < 130) K.shade(t[0], t[1], t[2] * 0.8, 0.2); if (q.d < bd + 1 && q.d < 24) K.ctx.globalAlpha = 0.3; plant(K, t[4] || 0, t[0], t[1], h, q.d > 80, i); K.ctx.globalAlpha = 1; }
  }
  function sand3(K, p, P) {   // banco de areia: fundo mais escuro e beirada de grama
    var o = [], i, n = p.length, x = 0, z = 0, a, b; for (i = 0; i < n; i++) { x += p[i][0] / n; z += p[i][1] / n; }
    K.poly(flat(p), P.sand, null); for (i = 0; i < n; i++) o.push([x + (p[i][0] - x) * 0.7, 0, z + (p[i][1] - z) * 0.7]); K.poly(o, '#f5cf85', null);
    if (K.p(x, 0, z).d > 130) { K.path(flat(p).concat([[p[0][0], 0, p[0][1]]]), P.fair2, 0.5); return; }
    for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; K.rod([a[0], 0, a[1]], [b[0], 0, b[1]], 0.16, P.fair2, { edge: false }); }
  }
  function flag3(K, S, x, z, h, lift, q, dirW, v, L, drop) {
    var R = K.R, p = [], i, f, r = Math.max(0.028, 1.7 / q.s), t = h + lift, s = L / q.s; drop /= q.s;
    K.rod([x, lift, z], [x, t, z], r, '#fff'); K.ball(x, t, z, r * 2, '#ffce1f');
    function at(u, y) { p.push([x + R[0] * u * dirW, y, z + R[2] * u * dirW]); }
    at(0, t - s * 0.04); for (i = 1; i <= 4; i++) { f = i / 4; at(s * f, t - s * (0.04 + 0.32 * f) - drop * f - Math.sin(K.time * (4 + v) + i * 1.3) * s * 0.05); } at(0, t - s * 0.66);
    K.poly(p, '#f0443a', INK, Math.max(1.5, Math.min(4, L * 0.06)));
  }
  function cells(w) {   // xadrez do tapete, já cortado no formato da pista
    var b = bounds(w), o = [], x, z, p, k, i, q, A, B, a, u, v, t;
    for (x = Math.floor(b[0]); x < b[2]; x++) for (z = Math.floor(b[1]); z < b[3]; z++) if ((x + z) % 2) {
      p = w; for (k = 0; k < 4 && p.length; k++) { q = []; a = k >> 1; for (i = 0; i < p.length; i++) { A = p[i]; B = p[(i + 1) % p.length]; t = (a ? z : x) + k % 2; u = k % 2 ? t - A[a] : A[a] - t; v = k % 2 ? t - B[a] : B[a] - t; if (u >= 0) q.push(A); if ((u >= 0) !== (v >= 0)) { u = u / (u - v); q.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]); } } p = q; }
      if (p.length > 2) o.push(flat(p));
    }
    return o;
  }
  function walls3(K, p) {
    var i, n = p.length, a, b, l, ux, uz, area = 0, s, T = 0.2;
    for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } s = area > 0 ? 1 : -1;
    for (i = 0; i < n; i++) { a = p[i]; b = p[(i + 1) % n]; l = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])) || 1; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; K.rbox((a[0] + b[0]) / 2 + s * uz * T / 2, 0.12, (a[1] + b[1]) / 2 - s * ux * T / 2, l + T * 2, 0.24, T, Math.atan2(-uz, ux), '#a86c38', { top: '#e0a458' }); }
  }
  function mill3(K, S, m, wall) {
    var b = bounds(wall), y = 2.2, i, r, sx, cy, al = S.ph !== 'intro' && m.z - K.cam.z < 5.6 ? 0.3 : 1, z = m.z, h = m.w / 2 + 0.25, B = z + 1.4, M = z + 0.7, W = '#f1f0ea', D = '#cfcdc2', o = { top: '#ff7ac0', side: D };
    K.box((b[0] - m.w / 2) / 2, 0, M, -m.w / 2 - b[0], 0.75, 1.4, W, o); K.box((b[2] + m.w / 2) / 2, 0, M, b[2] - m.w / 2, 0.75, 1.4, W, o);
    K.ctx.globalAlpha = al;
    if (al === 1) { K.poly([[h, 0.75, B], [-h, 0.75, B], [-0.62, 2.4, B - 0.1], [0.62, 2.4, B - 0.1]], D, INK, 2); K.poly([[-h, 0.75, z], [-h, 0.75, B], [-0.62, 2.4, B - 0.1], [-0.62, 2.4, z]], W, INK, 2); K.poly([[h, 0.75, z], [h, 0.75, B], [0.62, 2.4, B - 0.1], [0.62, 2.4, z]], D, INK, 2); K.poly([[-0.85, 2.36, z - 0.03], [-0.85, 2.36, B], [0, 3.2, M]], '#ff6a5e', INK, 2); K.poly([[0.85, 2.36, z - 0.03], [0.85, 2.36, B], [0, 3.2, M]], '#b8322a', INK, 2); }
    K.poly([[-h, 0.75, z], [h, 0.75, z], [0.62, 2.4, z], [-0.62, 2.4, z]], W, INK, 2.5); K.poly([[-0.85, 2.36, z - 0.03], [0.85, 2.36, z - 0.03], [0, 3.2, M]], '#f0443a', INK, 2.5); K.disc(0, 1.35, z - 0.01, 0.2, '#3db4f2', INK, 'z');
    for (i = 0; i < 4; i++) { r = (S.tm * m.sp + i * 90) * Math.PI / 180; sx = Math.sin(r); cy = -Math.cos(r); K.rod([0, y, z - 0.1], [sx * 2.06, y + cy * 2.06, z - 0.1], 0.035, '#8a5a2e'); K.solid('box', [sx * 1.28, y + cy * 1.28, z - 0.13], [sx * 1.6, cy * 1.6, 0], [cy * 0.36, -sx * 0.36, 0], [0, 0, 0.05], i % 2 ? '#ffce1f' : '#ff8a3d'); }
    K.ball(0, y, z - 0.16, 0.15, '#f0443a'); K.ctx.globalAlpha = 1;
  }
  function deco3(K, x, z, d, n, cs) {
    var f, fx, fz, h, a, e;
    if (d === 0) plant(K, n % 2 ? 2 : 0, x, z, 3.1, 0, n);
    else if (d === 1) { K.cyl(x, 0, z, 0.12, 0.3, '#fff'); K.ball(x, 0.75, z, 0.52, '#fff'); for (f = 0; f < 9; f++) { a = (f % 3 - 1) * 0.55 + Math.atan2(K.cam.x - x, K.cam.z - z); e = (Math.floor(f / 3) - 0.6) * 0.5; K.solid('dot', [x + Math.sin(a) * Math.cos(e) * 0.5, 0.75 + Math.sin(e) * 0.5, z + Math.cos(a) * Math.cos(e) * 0.5], [0.05, 0, 0], [0, 0.05, 0], [0, 0, 0.05], '#cfd2dc', { ink: false, edge: false }); } }
    else for (f = 0; f < 5; f++) { fx = x + (f % 3 - 1) * 0.4; fz = z + (f % 2) * 0.35; h = 0.55 + f % 2 * 0.15; a = fx + Math.sin(K.time * 1.4 + f) * 0.04; K.rod([fx, 0, fz], [a, h, fz], 0.025, '#23804a'); for (e = 0; e < 5; e++) K.solid('dot', [a + Math.cos(e * 1.257) * 0.11, h + Math.sin(e * 1.257) * 0.11, fz], [0.08, 0, 0], [0, 0.08, 0], [0, 0, 0.05], cs[(f + n) % 4]); K.ball(a, h, fz - 0.03, 0.07, '#fff3c4'); }
  }

  // ---------- jogada ----------
  function golfer(K, S, b, C) {
    var dx = Math.sin(S.dir), dz = Math.cos(S.dir), x, z, a, t, o, gone = S.ph !== 'aim' && S.ph !== 'fly' && S.ph !== 'intro';
    if (S.ph === 'fly' && !V.stand) return; if (gone) { V.stand = null; return; }
    if (S.ph === 'aim') V.stand = [b.x, b.z, S.dir]; if (!V.stand) return;
    if (S.ph === 'fly' && S.pt > 1.2 && !S.soft) return;
    dx = Math.sin(V.stand[2]); dz = Math.cos(V.stand[2]); o = S.soft ? 0.66 : 0.92; x = V.stand[0] - dz * o; z = V.stand[1] + dx * o;
    if (S.ph === 'fly') { t = Math.min(1, S.pt / (S.soft ? 0.22 : 0.3)); a = V.top + (S.soft ? -60 : -210) * (1 - (1 - t) * (1 - t)) - (V.top - 38) * t; }
    else { a = 38 + Math.min(1.1, S.m) * (S.soft ? 34 : 125); V.top = a; }
    K.put(x, 0, z, function () { K.person(S.cur, x, 0, z, { back: true, h: S.soft && S.lv === 'mini' ? 1.25 : 1.75, arm: a, arm2: Math.max(-160, Math.min(150, a - 14)), item: 'club', ia: a * (S.soft ? 0.7 : 1), crouch: S.ph === 'aim' ? 0.35 : 0.1, lean: S.ph === 'aim' ? 7 + S.m * 5 : -5 }); });
  }
  function guide(K, S, b, H) {   // linha da mira e alvo no chão
    if (S.ph !== 'aim') return;
    var dx = Math.sin(S.dir), dz = Math.cos(S.dir), i, t, u, x, z, c = K.ctx, col = K.color(S.cur), P2, q, s, n, q3;
    if (S.soft) {
      P2 = [[b.x, 0, b.z]]; for (i = 0; i < S.ln.length; i += 2) P2.push([S.ln[i], 0, S.ln[i + 1]]);
      K.path(P2, 'rgba(15,15,20,.55)', 0.12); K.path(P2, '#fff', 0.065);
      for (i = 1; i < P2.length; i++) { u = Math.sqrt(Math.pow(P2[i][0] - P2[i - 1][0], 2) + Math.pow(P2[i][2] - P2[i - 1][2], 2)); n = Math.floor(u / 0.8); for (s = 0; s < n; s++) { t = (s + K.time * 1.5 % 1) / n; K.disc(P2[i - 1][0] + (P2[i][0] - P2[i - 1][0]) * t, 0.004, P2[i - 1][2] + (P2[i][2] - P2[i - 1][2]) * t, 0.06, '#ffce1f', null); } }
      q = P2[P2.length - 1]; K.disc(q[0], 0.006, q[2], 0.2 + Math.sin(K.time * 6) * 0.03, S.ok ? '#35d07f' : '#ffce1f', INK, 'y', 3); return;
    }
    x = b.x + dx * S.td; z = b.z + dz * S.td;
    K.line([b.x + dx * 1.2, 0.01, b.z + dz * 1.2], [x, 0.01, z], 'rgba(15,15,20,.4)', 0.34); K.line([b.x + dx * 1.2, 0.01, b.z + dz * 1.2], [x, 0.01, z], '#fff', 0.2);
    var top = S.td * 0.2 + 3; c.fillStyle = '#ffce1f'; c.strokeStyle = INK;   // arco da bola
    for (i = 1; i < 18; i++) { t = (i + K.time * 1.2 % 1) / 18; q3 = [b.x + dx * S.td * t, 4 * top * t * (1 - t), b.z + dz * S.td * t]; q = K.p(q3[0], q3[1], q3[2]); if (q.d < 3) continue; s = Math.max(3, 0.16 * q.s); if (K.three) { K.ball(q3[0], q3[1], q3[2], s / q.s, '#ffce1f'); continue; } c.lineWidth = 1.5; c.beginPath(); c.arc(q.x, q.y, s, 0, 7); c.fill(); c.stroke(); }
    q = K.p(x, 0, z); s = Math.max(2.4, 26 / q.s); K.disc(x, 0.01, z, s, 'rgba(255,206,31,.45)', col, 'y', 5); K.disc(x, 0.01, z, s * 0.35, col, INK, 'y', 2);
    if (K.three) { u = (14 + Math.abs(Math.sin(K.time * 4)) * 8) / q.s; n = 1 / q.s; K.cone([x, u + 20 * n, z], [x, u, z], 15 * n, col); K.rod([x, u + 20 * n, z], [x, u + 38 * n, z], 6 * n, col); return; }
    c.save(); c.translate(q.x, q.y - 14 - Math.abs(Math.sin(K.time * 4)) * 8); c.beginPath(); c.moveTo(0, 0); c.lineTo(-15, -20); c.lineTo(-6, -20); c.lineTo(-6, -38); c.lineTo(6, -38); c.lineTo(6, -20); c.lineTo(15, -20); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); c.restore();
  }
  function balls(K, S, H, b) {
    var i;
    for (i = 0; i < S.ps.length; i++) (function (p) {
      var on = p.id === S.cur, q = K.p(p.x, p.y, p.z), r = S.lv === 'mini' ? 0.13 : 0.12; if (q.d < 0.2) return;
      if ((p.dn && !on) || (S.hide && on)) { if (!(H.pts && p.near !== null && p.near !== undefined)) return; }
      if (on && p.dn && S.ph !== 'fly' && p.near !== null && p.near === undefined) return;
      if (p.dn && !H.pts) return; if (!on && !p.st) return; if (H.pts && p.dn && p.near === 0) return;
      r = Math.max(r, (on ? 6.5 : 5.5) / q.s);
      K.shade(p.x, p.z, r * (1.1 + p.y * 0.02), 0.35);
      K.put(p.x, p.y, p.z - 0.02, function () { if (on && S.ph === 'fly' && !S.soft) K.trail('b' + p.id, p.x, p.y + r, p.z, K.color(p.id), Math.max(0.3, r * 2)); else if (on) K.noTrail('b' + p.id); K.ball(p.x, p.y + r, p.z, r, on ? '#fff' : K.color(p.id)); });
    })(S.ps[i]);
  }

  // ---------- painéis ----------
  function map(K, S, H, G) {
    var key = G.matchId + ':' + C0(H), m = V.map, w = 176, h = 300, x0 = K.W - w - 18, y0 = 112, P = pal(S), i, c, b, bd, k, s, j, q;
    if (!m || m.key !== key) {
      m = V.map = { key: key, cv: document.createElement('canvas') }; m.cv.width = w; m.cv.height = h; c = m.cv.getContext('2d'); c.fillStyle = P[H.base || 'rough'] || P.rough; c.fillRect(0, 0, w, h);
      bd = [1e9, 1e9, -1e9, -1e9]; var add = H.mini ? H.walls : [[[-12, -10], [12, 0], [H.pin[0] - 20, H.pin[1] + 20], [H.pin[0] + 20, H.pin[1] - 20]]];
      if (!H.mini) for (i = 0; i < H.shapes.length; i++) if (H.shapes[i].t === 'fair') add.push(H.shapes[i].p);
      for (i = 0; i < add.length; i++) { q = bounds(add[i]); bd = [Math.min(bd[0], q[0]), Math.min(bd[1], q[1]), Math.max(bd[2], q[2]), Math.max(bd[3], q[3])]; }
      k = m.k = Math.min((w - 20) / (bd[2] - bd[0]), (h - 24) / (bd[3] - bd[1])); m.ox = w / 2 - (bd[0] + bd[2]) / 2 * k; m.oy = h / 2 + (bd[1] + bd[3]) / 2 * k;
      s = function (p, col, st) { c.beginPath(); for (j = 0; j < p.length; j++) c.lineTo(m.ox + p[j][0] * k, m.oy - p[j][1] * k); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } if (st) { c.lineWidth = st; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); } };
      if (H.mini) { for (i = 0; i < H.walls.length; i++) s(H.walls[i], P.fair, 4); for (i = 0; i < H.zones.length; i++) s(H.zones[i].p, 'rgba(255,206,31,.45)'); for (i = 0; i < H.ponds.length; i++) s(H.ponds[i], P.water, 2); for (i = 0; i < H.blocks.length; i++) s(H.blocks[i], '#ff8a3d', 2); for (i = 0; i < H.bumps.length; i++) { c.beginPath(); c.arc(m.ox + H.bumps[i][0] * k, m.oy - H.bumps[i][1] * k, H.bumps[i][2] * k, 0, 7); c.fillStyle = '#ff7ac0'; c.fill(); c.lineWidth = 2; c.stroke(); } if (H.tube) { c.fillStyle = INK; c.beginPath(); c.arc(m.ox + H.tube.x * k, m.oy - H.tube.z * k, 6, 0, 7); c.arc(m.ox + H.tube.tx * k, m.oy - H.tube.tz * k, 6, 0, 7); c.fill(); } }
      else { for (i = 0; i < H.shapes.length; i++) s(H.shapes[i].p, P[H.shapes[i].t]); c.fillStyle = '#2b7d42'; for (i = 0; i < H.trees.length; i++) { c.beginPath(); c.arc(m.ox + H.trees[i][0] * k, m.oy - H.trees[i][1] * k, 3.4, 0, 7); c.fill(); } }
    }
    c = K.ctx; c.fillStyle = INK; c.fillRect(x0 + 5, y0 + 5, w, h); c.drawImage(m.cv, x0, y0); c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip();
    function X(x) { return x0 + m.ox + x * m.k; } function Y(z) { return y0 + m.oy - z * m.k; }
    b = ball(S);
    if (S.ph === 'aim') { c.lineWidth = 3; c.strokeStyle = '#fff'; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(X(b.x), Y(b.z)); if (S.soft) for (i = 0; i < S.ln.length; i += 2) c.lineTo(X(S.ln[i]), Y(S.ln[i + 1])); else c.lineTo(X(b.x + Math.sin(S.dir) * S.td), Y(b.z + Math.cos(S.dir) * S.td)); c.stroke(); c.setLineDash([]); if (!S.soft) { c.beginPath(); c.arc(X(b.x + Math.sin(S.dir) * S.td), Y(b.z + Math.cos(S.dir) * S.td), 7, 0, 7); c.lineWidth = 3; c.stroke(); } }
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(X(H.pin[0]), Y(H.pin[1])); c.lineTo(X(H.pin[0]), Y(H.pin[1]) - 20); c.stroke(); c.fillStyle = '#f0443a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(H.pin[0]), Y(H.pin[1]) - 21); c.lineTo(X(H.pin[0]) + 13, Y(H.pin[1]) - 15); c.lineTo(X(H.pin[0]), Y(H.pin[1]) - 9); c.closePath(); c.fill(); c.stroke();
    for (i = 0; i < S.ps.length; i++) { var p = S.ps[i]; if ((p.dn && !H.pts) || (!p.st && p.id !== S.cur)) continue; c.fillStyle = K.color(p.id); c.beginPath(); c.arc(X(p.x), Y(p.z), p.id === S.cur ? 7 : 5, 0, 7); c.fill(); c.lineWidth = 2.5; c.strokeStyle = p.id === S.cur ? '#fff' : INK; c.stroke(); if (p.id === S.cur) { c.beginPath(); c.arc(X(p.x), Y(p.z), 9, 0, 7); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); } }
    c.restore(); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(x0, y0, w, h);
  }
  function C0(H) { return H.id + '.' + H.hi + H.name; }
  function wind(K, S) {
    var v = Math.sqrt(S.wd[0] * S.wd[0] + S.wd[1] * S.wd[1]), c = K.ctx, w = 204, x = K.W - w - 18, y = 428, a = Math.atan2(S.wd[0], S.wd[1]) - S.dir, km = Math.round(v * 3.6), k = 0.7 + Math.min(1, v / 7) * 0.45;
    c.fillStyle = INK; c.fillRect(x + 5, y + 5, w, 78); c.fillStyle = '#fff'; c.fillRect(x, y, w, 78); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(x, y, w, 78);
    c.save(); c.translate(x + 42, y + 39); c.rotate(a); c.scale(k, k); c.translate(0, Math.sin(K.time * 5) * 2); c.beginPath(); c.moveTo(0, -30); c.lineTo(19, -4); c.lineTo(8, -4); c.lineTo(8, 27); c.lineTo(-8, 27); c.lineTo(-8, -4); c.lineTo(-19, -4); c.closePath(); c.fillStyle = km < 9 ? '#35d07f' : km < 18 ? '#ffce1f' : '#f0443a'; c.fill(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.stroke(); c.restore();
    K.text('VENTO', x + 84, y + 24, 22, INK, 'left'); K.text(km + ' km/h', x + 84, y + 54, 25, INK, 'left');
  }
  function power(K, S) {   // barra em pé, com a marca verde
    var x = 30, y = 150, w = 50, h = 380, c = K.ctx, top = 1.25, v = S.ph === 'aim' ? S.m : S.pw, z = 0.075 * S.tg, ty = y + h * (1 - S.tg / top), ok = v > S.tg - z && v < S.tg + z, hot = v > 1.1 && !S.soft;
    K.meter(x, y, w, h, v / top, ok ? '#35d07f' : hot ? '#f0443a' : '#ffce1f', [(S.tg - z) / top, (S.tg + z) / top]);
    if (!S.soft) { c.fillStyle = 'rgba(240,68,58,.35)'; c.fillRect(x + 2, y + 2, w - 4, h * (1 - 1.1 / top)); }
    c.fillStyle = '#35d07f'; c.strokeStyle = INK; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x + w + 3, ty); c.lineTo(x + w + 25, ty - 14); c.lineTo(x + w + 25, ty + 14); c.closePath(); c.fill(); c.stroke();
    K.tag('FORÇA', x + w / 2 + 8, y - 22, 22, '#fff');
  }
  function clubCard(K, S, H, b) {
    var c = K.ctx, x = 24, y = 562, w = 268, h = 100, lie = { fair: '', tee: '', rough: 'NO MATO', sand: 'NA AREIA', green: '' }[S.lie] || '';
    c.fillStyle = INK; c.fillRect(x + 5, y + 5, w, h); c.fillStyle = lie ? (S.lie === 'sand' ? '#ffe2a0' : '#a9e29a') : '#fff'; c.fillRect(x, y, w, h); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
    K.text((H.clubs[S.cl] || '').toUpperCase(), x + 16, y + 32, 34, INK, 'left'); K.text(H.pts ? 'Rodada ' + (S.hi + 1) + ' de ' + S.hn : 'Tacada ' + (b.st + (S.ph === 'aim' ? 1 : 0)) + ' · par ' + H.par, x + 16, y + 72, 23, INK, 'left');
    if (lie) K.tag(lie, x + w + 14, y + h - 22, 24, S.lie === 'sand' ? '#ffce1f' : '#35d07f', 'left');
  }
  function sheet(K, S, H, G) {   // cartão entre os buracos
    var c = K.ctx, n = S.ps.length, cols = S.hn, cw = 84, nw = 280, w = nw + cols * cw + 130, rh = 72, h = 92 + rh * (n + (H.pts ? 0 : 1)), x = (K.W - w) / 2, y = Math.max(120, (K.H - h) / 2 + 10), i, j, p, yy, k = Math.min(1, S.pt * 4), rows, best = H.pts ? -1e9 : 1e9, v, bh = H.pts ? -1 : 99;
    c.fillStyle = 'rgba(15,15,20,.45)'; c.fillRect(0, 0, K.W, K.H); c.save(); c.translate(K.W / 2, 0); c.scale(k, 1); c.translate(-K.W / 2, 0);
    c.fillStyle = INK; c.fillRect(x + 9, y + 9, w, h); c.fillStyle = '#f1f0ea'; c.fillRect(x, y, w, h); c.fillStyle = '#35d07f'; c.fillRect(x, y, w, 62); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(x, y, w, h); c.beginPath(); c.moveTo(x, y + 62); c.lineTo(x + w, y + 62); c.stroke();
    K.text(H.pts ? 'RODADA ' + (S.hi + 1) : H.name.toUpperCase(), x + 20, y + 33, 30, INK, 'left');
    for (j = 0; j < cols; j++) K.text(String(j + 1), x + nw + cw * (j + 0.5), y + 33, 28, j === S.hi ? '#fff' : INK, 'center', j === S.hi ? INK : null); K.text(H.pts ? 'PONTOS' : 'TOTAL', x + w - 66, y + 33, 24, INK);
    yy = y + 62 + 12; if (!H.pts) { K.text('Par', x + 24, yy + rh / 2 - 4, 26, '#6b6b76', 'left'); for (j = 0; j < cols; j++) K.text(String(H.pars[j]), x + nw + cw * (j + 0.5), yy + rh / 2 - 4, 28, '#6b6b76'); yy += rh; }
    rows = S.ps.slice(); rows.sort(function (a, b) { return H.pts ? b.pts - a.pts : a.tot - b.tot; });
    for (i = 0; i < n; i++) { v = H.pts ? rows[i].pts : rows[i].tot; best = H.pts ? Math.max(best, v) : Math.min(best, v); v = rows[i].hs[S.hi]; bh = H.pts ? Math.max(bh, v) : Math.min(bh, v); }
    for (i = 0; i < n; i++) {
      p = rows[i]; c.fillStyle = K.color(p.id); c.fillRect(x + 14, yy + 2, 58, 58); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(x + 14, yy + 2, 58, 58); c.drawImage(K.faceCanvas(p.id), x + 16, yy + 4, 54, 54);
      K.text(K.seat(p.id).name.slice(0, 11), x + 84, yy + rh / 2 - 4, 27, INK, 'left');
      for (j = 0; j < p.hs.length; j++) { v = p.hs[j]; k = H.pts ? v : v - H.pars[j]; var cx = x + nw + cw * (j + 0.5), cy = yy + rh / 2 - 5; if (H.pts ? k >= 7 : k < 0) { c.beginPath(); c.arc(cx, cy, 25, 0, 7); c.fillStyle = '#ffce1f'; c.fill(); c.lineWidth = 3; c.stroke(); } else if (!H.pts && k > 0) { c.fillStyle = '#ffc2bd'; c.fillRect(cx - 22, cy - 22, 44, 44); c.lineWidth = 2; c.strokeRect(cx - 22, cy - 22, 44, 44); } K.text(String(v), cx, cy + 1, 30, INK); }
      v = H.pts ? String(p.pts) : rel(p.tot - p.par); K.text(v, x + w - 66, yy + rh / 2 - 4, 36, (H.pts ? p.pts : p.tot) === best && n > 1 ? '#1c8f50' : INK); yy += rh;
    }
    c.restore();
  }
  function rel(d) { return d === 0 ? 'PAR' : (d < 0 ? '−' : '+') + Math.abs(d); }
  function shown(d, t) { return Math.min(1, Math.max(0, (d - t) * 5)); }

  var game = {
    title: 'Golfe', color: '#35d07f', bg: '#79cf62', lerp: ['x', 'y', 'z', 'm', 'td', 'pt', 'tm', 'dp'], angles: ['aim'], snap: 6, delay: 0.04, camera: camera,
    draw: function (K, S, G, C) {
      var H = fresh(S, C), P = pal(S), b = ball(S);
      if (K.three) back3(K, S, P, H); else back(K, S, P); if (!H) { K.ground(P.rough); return; }
      if (H.mini) miniCourse(K, S, H, P); else { course(K, S, H, P); trees(K, S, H, b); }
      if (H.pts) { var i, q = K.p(H.pin[0], 0, H.pin[1]); if (q.d < 60) for (i = 1; i < 4; i++) { q = K.p(H.pin[0] + H.pts[i][0] * 0.88, 0, H.pin[1]); if (K.three) { var im = K.label(String(H.pts[i][1]), '#fff', INK), hh = Math.max(20, Math.min(42, q.s * 1.2)) / q.s; K.pic(im, [H.pin[0] + H.pts[i][0] * 0.88, hh / 2, H.pin[1]], hh * im.width / im.height, hh); } else K.text(String(H.pts[i][1]), q.x, q.y, Math.max(16, Math.min(34, q.s)), '#fff', 'center', INK); } }
      guide(K, S, b, H); flag(K, S, H, b); golfer(K, S, b, C); balls(K, S, H, b);
    },
    over: function (K, S, G, C) {
      var H = fresh(S, C), b, t = (Date.now() - (V.at || 0)) / 1000, d, tips; if (!H) return; b = ball(S);
      if (S.ph === 'card') { sheet(K, S, H, G); return; }
      if (S.ph === 'intro') {
        var c = K.ctx, w = 660, x = K.W / 2 - w / 2, y = 470; c.fillStyle = INK; c.fillRect(x + 8, y + 8, w, 150); c.fillStyle = '#f1f0ea'; c.fillRect(x, y, w, 150); c.fillStyle = '#ffce1f'; c.fillRect(x, y, 150, 150); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(x, y, w, 150); c.strokeRect(x, y, 150, 150);
        K.text(H.pts ? 'RODADA' : 'BURACO', x + 75, y + 32, 24, INK); K.text(String(S.hi + 1), x + 75, y + 92, 84, INK); K.text(H.name.toUpperCase(), x + 176, y + 54, H.name.length > 15 ? 34 : 42, INK, 'left'); d = Math.sqrt(H.pin[0] * H.pin[0] + H.pin[1] * H.pin[1]);
        K.text(H.pts ? 'Uma tacada só. Chegue perto!' : 'Par ' + H.par + (H.mini ? '' : '  ·  ' + Math.round(d) + ' m') + '  ·  ' + (S.hi + 1) + ' de ' + S.hn, x + 176, y + 104, 27, INK, 'left'); return;
      }
      map(K, S, H, G); if (!H.mini) wind(K, S);
      if (G.phase === 'playing') { power(K, S); clubCard(K, S, H, b); }
      if (S.ph === 'aim') {
        tips = S.ps[S.cur] && b.tc ? (S.lk ? 'Puxe o dedo para baixo e empurre para cima' : 'Arraste para mirar e toque em MIREI') : S.m > 0.03 ? (S.m > S.tg * 1.075 ? 'FORÇA DEMAIS! Volte um pouco' : S.m > S.tg * 0.925 ? 'AGORA! Bata!' : 'Leve mais para trás, até a marca verde') : 'Vire para mirar · Segure, leve para trás e bata';
        if (G.turnLeft === null || G.turnLeft === undefined) K.tag(tips, K.W / 2 + 40, K.H * 0.94, 27, S.m > S.tg * 0.925 && S.m < S.tg * 1.075 ? '#35d07f' : '#fff');
        var q = K.p(b.x + Math.sin(S.dir) * S.td, 0, b.z + Math.cos(S.dir) * S.td); d = S.soft ? S.dp : S.td; K.tag(num(d), Math.max(420, Math.min(K.W - 300, S.soft ? K.W / 2 : q.x + 74)), S.soft ? 132 : Math.max(130, q.y - 36), 27, K.color(S.cur));
      }
      if (S.ph === 'fly' || S.ph === 'rest') {
        if (V.say && t < 1.5) K.tag(V.say, K.W / 2, 138, 38 * (1 + Math.max(0, 0.25 - t) * 1.2), V.g === 2 ? '#ffce1f' : V.g ? '#35d07f' : '#ff8a3d');
        if (S.ph === 'fly' && !S.soft && V.from) { d = Math.sqrt(Math.pow(b.x - V.from[0], 2) + Math.pow(b.z - V.from[1], 2)); K.tag(Math.round(d) + ' m', K.W / 2, K.H * 0.93, 40, '#fff'); }
        if (S.ph === 'rest' && !b.dn && S.dp > 0.5) K.tag('Faltam ' + num(S.dp), K.W / 2, K.H * 0.93, 32, '#fff');
      }
    },
    fx: function (K, f, S) {
      var i, b = '#fff';
      if (f.k === 'hit') { V.say = f.say; V.g = f.g; V.at = Date.now(); V.from = [f.x, f.z]; K.sfx(f.soft ? 'pick' : 'hit'); if (!f.soft) { K.sfx('throw'); K.burst(f.x, 0.1, f.z, f.s === 'sand' ? '#ffe2a0' : '#4aa653', 14, 2.4, 0.6, 0.12, 4); if (f.p > 0.8) K.shake(7); } if (f.g === 2) { K.ring(f.x, 0.05, f.z, '#ffce1f', f.soft ? 0.8 : 1.6); K.sfx('power'); } }
      else if (f.k === 'land') { K.sfx(f.s === 'sand' ? 'out' : 'bump'); K.burst(f.x, 0.05, f.z, f.s === 'sand' ? '#ffe2a0' : f.s === 'green' ? '#d9ffb8' : '#3f9648', f.s === 'sand' ? 26 : 9, 2.2, 0.6, f.s === 'sand' ? 0.24 : 0.16, 1.5 + f.v * 4); K.ring(f.x, 0.02, f.z, '#fff', 1.2); }
      else if (f.k === 'tree') { K.sfx('bump'); for (i = 0; i < 3; i++) K.burst(f.x, f.y, f.z, ['#4cb868', '#2f9450', '#8a5a2e'][i], 8, 2.5, 0.9, 0.3, 1); K.float(f.x, f.y + 1, f.z, f.pt ? 'NA PALMEIRA!' : 'NA ÁRVORE!', '#ff8a3d'); }
      else if (f.k === 'pin') { K.sfx('zap'); K.burst(f.x, f.y, f.z, '#ffce1f', 16, 3, 0.6, 0.15, 3); K.float(f.x, f.y + 1.2, f.z, 'NA BANDEIRA!', '#ffce1f'); }
      else if (f.k === 'splash') { K.sfx('splash'); K.burst(f.x, 0.1, f.z, '#fff', 26, S.lv === 'mini' ? 1.2 : 3.4, 0.9, S.lv === 'mini' ? 0.12 : 0.4, S.lv === 'mini' ? 3 : 7); K.ring(f.x, 0.02, f.z, '#fff', S.lv === 'mini' ? 1 : 3.5, 0.9); K.float(f.x, S.lv === 'mini' ? 0.6 : 2, f.z, S.lv === 'perto' ? 'NA ÁGUA!' : 'ÁGUA! +1', '#3db4f2'); }
      else if (f.k === 'lost') { K.sfx('out'); K.float(f.x, 1.4, f.z, 'BOLA PERDIDA! +1', '#f0443a'); }
      else if (f.k === 'sand') K.float(f.x, 1, f.z, 'NA AREIA', '#ffe2a0');
      else if (f.k === 'cup') { K.sfx(f.g > 1 ? 'win' : 'score'); K.burst(f.x, 0.1, f.z, '#ffce1f', 14 + f.g * 12, 2.2, 0.9, 0.12, 5); K.burst(f.x, 0.1, f.z, '#ff7ac0', 10 + f.g * 8, 2.2, 0.9, 0.12, 5); K.ring(f.x, 0.02, f.z, '#fff', 1.6, 0.7); if (f.g > 1) K.confetti(f.g * 40); }
      else if (f.k === 'gimme') K.float(f.x, 0.9, f.z, 'PERTINHO! BOLA DADA +1', '#fff');
      else if (f.k === 'limit') { K.sfx('out'); K.float(f.x, 1, f.z, 'LIMITE DE TACADAS', '#f0443a'); }
      else if (f.k === 'close') { K.sfx('pop'); K.float(f.x, 1.3, f.z, 'QUE BOLA! A ' + num(f.d), '#ffce1f'); }
      else if (f.k === 'near') { K.sfx(f.v >= 5 ? 'score' : f.v ? 'pop' : 'out'); K.float(f.x, 1.6, f.z, f.v ? '+' + f.v + ' · a ' + num(f.d) : 'LONGE: ' + num(f.d), f.v >= 5 ? '#ffce1f' : '#fff'); if (f.v >= 7) K.confetti(40); }
      else if (f.k === 'wall') { K.sfx('bump'); K.burst(f.x, f.y, f.z, '#ffe2a0', 6, 1.4, 0.35, 0.07, 1.5); }
      else if (f.k === 'bump') { V.bump = { x: f.x, at: K.time }; K.sfx('jump'); K.ring(f.x, 0.45, f.z, '#ffce1f', 1.1); K.burst(f.x, f.y, f.z, '#ffce1f', 8, 1.8, 0.4, 0.08, 2); }
      else if (f.k === 'blade') { K.sfx('bump'); K.shake(5); K.float(f.x, 1, f.z, 'A PÁ PEGOU!', '#ff8a3d'); }
      else if (f.k === 'tube') { K.sfx('pick'); K.ring(f.x, 0.05, f.z, '#ff7ac0', 0.9); } else if (f.k === 'tubeout') { K.sfx('jump'); K.ring(f.x, 0.05, f.z, '#ff7ac0', 0.9); }
    },
    hud: function (slot, S) { var p = null, i; for (i = 0; i < S.ps.length; i++) if (S.ps[i].id === slot) p = S.ps[i]; if (!p) return {}; return { text: S.lv === 'perto' ? p.pts + ' pts' : p.hs.length || p.dn ? rel(p.tot - p.par) : p.st ? p.st + (p.st > 1 ? ' tacadas' : ' tacada') : 'PAR' }; },
  };
  if (window.MotionTV) window.MotionTV.register('golfe', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('golfe', game); }); }
})();
