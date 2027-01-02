// TV do Esqui: uma janela por pessoa (até 4), cada uma com a sua câmera atrás do esquiador. ES5 (TV antiga).
// A pista é reta por dentro (x = distância do meio); aqui ela ganha curvas e lombadas só no desenho (cx e hy, iguais a slope no sim).
(function () {
  'use strict';
  var INK = '#0f0f14', W = 9, RAMP = { j: { w: 2.6, d: 7, h: 1.7 }, k: { w: 4.6, d: 11, h: 3 } }, art = null, st = {}, dots = [], says = [], tracks = {}, scene = -1;
  var LOOK = {
    slalom: { a: '#4fb4ee', b: '#bfe6fb', far: '#86b4d8', near: '#5e93c2', snow: '#dbe8f5', run: '#fbfdff', run2: '#edf5fc' },
    corrida: { a: '#35a7e8', b: '#d5f0fb', far: '#8fb9c9', near: '#5f9aa6', snow: '#d9e9ee', run: '#fbfeff', run2: '#eaf4f7' },
    avalanche: { a: '#5b5f86', b: '#c9b8c9', far: '#77759c', near: '#55557c', snow: '#d3d6ea', run: '#f3f4fc', run2: '#e3e5f4' },
    manobras: { a: '#f2784b', b: '#ffdd9e', far: '#c9738a', near: '#94557f', snow: '#f0dfe6', run: '#fffaf6', run2: '#f9ebe6' },
  };
  function hash(n) { var v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); }
  function cx(a, z) { var k = Math.max(0, Math.min(1, z / 80)); return k * (a[0] * Math.sin(z / 92 + a[1]) + a[2] * Math.sin(z / 43 + a[3])); }
  function hy(a, z) { return 0.8 * Math.sin(z / 31 + a[4]) + 0.4 * Math.sin(z / 17 + a[1]); }
  function mk(w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
  function shape(c, pts, fill, lw) { c.beginPath(); for (var i = 0; i < pts.length; i += 2) if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (lw) { c.lineWidth = lw; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); } }
  function build() {
    art = { back: {} };
    function pine(dark, light) {
      return mk(120, 190, function (c) {
        c.fillStyle = '#7a4a21'; c.fillRect(51, 160, 18, 28); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(51, 160, 18, 28);
        [[104, 56, 164], [84, 44, 120], [60, 30, 76]].forEach(function (r) {
          var y = r[2] - r[0] * 0.66; shape(c, [60, y, 60 + r[1], r[2], 60 - r[1], r[2]], dark, 6);
          shape(c, [60, y + 5, 60 + r[1] * 0.42, y + (r[2] - y) * 0.42, 60 + r[1] * 0.12, y + (r[2] - y) * 0.36, 60 - r[1] * 0.12, y + (r[2] - y) * 0.52, 60 - r[1] * 0.42, y + (r[2] - y) * 0.42], light);
        });
      });
    }
    art.pine = pine('#2f8f5b', '#ffffff'); art.pine2 = pine('#1f6f6b', '#eaf6ff');
    art.man = mk(120, 170, function (c) {
      function b(x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 6; c.strokeStyle = INK; c.stroke(); }
      b(60, 124, 42); b(60, 66, 30); c.fillStyle = '#f0443a'; c.fillRect(32, 86, 56, 13); c.lineWidth = 4; c.strokeRect(32, 86, 56, 13);
      shape(c, [60, 66, 86, 73, 60, 77], '#ff8a3d', 4); c.fillStyle = INK; c.beginPath(); c.arc(50, 58, 4, 0, 7); c.arc(70, 58, 4, 0, 7); c.fill();
      c.fillRect(34, 34, 52, 8); c.fillRect(43, 8, 34, 30);
    });
    art.rock = mk(150, 100, function (c) { shape(c, [8, 94, 26, 40, 62, 12, 108, 24, 142, 94], '#7d8494', 7); shape(c, [30, 42, 62, 15, 106, 27, 92, 44, 70, 34, 52, 50], '#fff'); shape(c, [108, 30, 138, 91, 92, 91], '#5c6272'); shape(c, [8, 94, 26, 40, 62, 12, 108, 24, 142, 94], null, 7); });
    art.star = mk(100, 100, function (c) { var p = [], i, r; for (i = 0; i < 10; i++) { r = i % 2 ? 19 : 44; p.push(50 + Math.sin(i * Math.PI / 5) * r, 52 - Math.cos(i * Math.PI / 5) * r); } shape(c, p, '#ffce1f', 7); });
    art.puff = mk(160, 160, function (c) { c.beginPath(); c.arc(80, 80, 72, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(92, 96, 50, 0.1, 1.9); c.lineWidth = 9; c.strokeStyle = '#cfd6ea'; c.stroke(); });
  }
  function backdrop(lv) {   // montanhas ao fundo: uma tira larga, pronta
    if (art.back[lv]) return art.back[lv]; var L = LOOK[lv] || LOOK.slalom;
    art.back[lv] = mk(1800, 300, function (c, w, h) {
      var i, x, t, r;
      for (r = 0; r < 2; r++) for (i = 0; i < 10; i++) {
        x = i * 200 + r * 90 - 60; t = 40 + r * 90 + hash(i + r * 31) * 70; var b = 150 - r * 10, m = (h - t) / b * 0.36;
        shape(c, [x - b, h, x, t, x + b, h], r ? L.near : L.far, 4); shape(c, [x, t, x + b, h, x + 18, h], 'rgba(15,15,20,.12)');
        shape(c, [x, t + 2, x + 0.36 * b, t + m * b, x + 14, t + m * b * 0.72, x - 10, t + m * b * 1.05, x - 0.36 * b, t + m * b], '#fff');
      }
      for (i = 0; i < 60; i++) { x = i * 31; t = 24 + hash(i + 7) * 22; shape(c, [x - 13, h, x, h - t, x + 13, h], '#3f7f6d'); }
    });
    return art.back[lv];
  }
  function layout(n, w, h) {
    if (n < 2) return [[0, 0, w, h]]; if (n === 2) return [[0, 0, w / 2, h], [w / 2, 0, w / 2, h]];
    return [[0, 0, w / 2, h / 2], [w / 2, 0, w / 2, h / 2], [0, h / 2, w / 2, h / 2], [w / 2, h / 2, w / 2, h / 2]];
  }
  function spray(p, n, big) {
    for (var i = 0; i < n; i++) { if (dots.length > 110) dots.shift(); dots.push({ x: p.x + (Math.random() - 0.5) * 0.8, y: p.y + 0.1, z: p.z - 0.3, vx: (Math.random() - 0.5) * 5 * big - p.s * 3, vy: 1.5 + Math.random() * 3 * big, vz: p.v * 0.45, r: 0.1 + Math.random() * 0.17 * big, t: 0.35 + Math.random() * 0.35, c: Math.random() < 0.5 ? '#fff' : '#b9d6ee' }); }
  }
  function say(slot, t, color, big) { for (var i = says.length - 1; i >= 0; i--) if (says[i].slot === slot && says[i].big === !!big) says.splice(i, 1); says.push({ slot: slot, t: t, c: color || '#fff', at: 0, big: !!big }); }

  function skier(K, p, x, y, z, slope) {
    var c = K.ctx, o = { back: true, h: 1.75, shadow: false, arm: 48, arm2: -48, reach: 0.9, crouch: Math.max(0, p.tk) * 0.95 + 0.15, lean: p.s * 24 }, q, i, a, dx = p.s * 0.55 + slope, air = p.air || p.y > 0.2;
    K.shade(x, z, 0.55, air ? 0.2 : 0.28, y);
    y += p.y;
    if (p.inv && !p.fall && Math.floor(K.time * 9) % 2) o.alpha = 0.45;
    q = K.p(x, y + 0.85, z); if (q.d < 0.6) return;
    c.save();
    if (p.fall > 0) { a = Math.min(1, (1.15 - p.fall) * 3); c.translate(q.x, q.y + q.s * 0.45 * a); c.rotate(a * 1.45 * (p.id % 2 ? 1 : -1)); c.translate(-q.x, -q.y); o.arm = 130; o.arm2 = -120; o.crouch = 0; o.lean = 0; }
    else if (p.tr) {
      a = p.ta * Math.PI * 2; o.crouch = 0.8; o.lean = 0; o.arm = 100; o.arm2 = -100; c.translate(q.x, q.y);
      if (p.tr === 'U') c.rotate(a); else if (p.tr === 'D') c.rotate(-a); else { i = Math.cos(a); o.back = i > 0; c.scale(Math.max(0.16, Math.abs(i)), 1); }
      c.translate(-q.x, -q.y);
    } else if (p.air) { o.arm = p.gr ? 12 : 105; o.arm2 = p.gr ? -12 : -105; o.crouch = p.gr ? 1 : 0.35; }
    else if (p.tk < -0.25) { o.arm = 78; o.arm2 = -78; }
    var len = 1.05; for (i = -1; i < 2; i += 2) {
      var w = p.tk < -0.25 && !p.air ? 0.3 : 0, A = [x + i * 0.17 - dx * 0.7 + i * w, y + 0.05, z - 0.7], B = [x + i * 0.17 + dx * len - i * w * 0.5, y + 0.07 + (p.air ? 0.35 : 0), z + len];
      K.path([A, B], INK, 0.2); K.path([A, B], '#ffce1f', 0.11);
    }
    K.person(p.id, x, y + 0.05, z, o); c.restore();
  }
  // rampa: superfície inclinada com setas
  function ramp(K, a, o, big) {
    var r = RAMP[o[0]], z = o[2], x = cx(a, z) + o[1], x2 = cx(a, z + r.d) + o[1], y = hy(a, z), y2 = hy(a, z + r.d) + r.h, w = r.w, i, t, u, col = big ? '#3db4f2' : '#ff8a3d';
    function P(s, k) { return [x + (x2 - x) * k + s * w, y + (y2 - y) * k + 0.02, z + r.d * k]; }
    K.poly([P(-1, 0), P(-1, 1), [x2 - w, y2 - r.h, z + r.d]], '#2b5f86', INK); K.poly([P(1, 0), P(1, 1), [x2 + w, y2 - r.h, z + r.d]], '#2b5f86', INK);
    K.poly([P(-1, 0), P(1, 0), P(1, 1), P(-1, 1)], col, INK);
    for (i = 0; i < 3; i++) { t = 0.12 + i * 0.28; u = t + 0.14; K.poly([P(-0.5, t), P(0, u), P(0.5, t), P(0.5, t + 0.1), P(0, u + 0.1), P(-0.5, t + 0.1)], '#fff'); }
    K.poly([P(-1, 0.93), P(1, 0.93), P(1, 1), P(-1, 1)], '#f0443a', INK);
  }
  function flag(K, x, y, z, col, dir) {
    var q = K.p(x, y, z), c = K.ctx, s = q.s, lw = Math.max(1.4, s * 0.05), w = Math.sin(K.time * 7 + z) * 0.05; if (q.d < 1) return;
    c.lineCap = 'round'; c.lineWidth = lw * 2.4; c.strokeStyle = INK; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x, q.y - s * 2.3); c.stroke(); c.lineWidth = lw; c.strokeStyle = '#fff'; c.stroke();
    shape(c, [q.x, q.y - s * 2.3, q.x + dir * s * 1.15, q.y - s * (2.1 + w), q.x + dir * s * 1.15, q.y - s * (1.3 + w), q.x, q.y - s * 1.35], col, lw);
  }

  // ---------- 3D (K.three): pista em pedaços prontos, montanhas e árvores de verdade ----------
  var SEG = 30, g3 = null;
  function kit3(K, C) {   // guarda os modelos prontos; tudo de novo se trocar a tela WebGL, só a pista se trocar a descida
    if (!g3 || g3.scr !== K.screen3) g3 = { scr: K.screen3, n: null, segs: {}, solo: {}, mts: {}, grove: [0, 1, 2].map(function (i) { return grove(K, i); }), star: star3(K), man: man3(K), end: end3(K) };
    if (g3.n !== C.n + C.lv) {
      for (var k in g3.segs) { g3.segs[k].free(); g3.solo[k].free(); } g3.segs = {}; g3.solo = {}; g3.n = C.n + C.lv;
      g3.gates = C.obs.filter(function (o) { return o[0] === 'g'; });
    }
    return g3;
  }
  function ball3(b, x, y, z, r, col, o, ry) { b.solid('mid', [x, y, z], [r, 0, 0], [0, ry || r, 0], [0, 0, r], col, o); }
  function box3(b, x, y, z, w, h, d, col, o) { b.solid('box', [x, y, z], [w, 0, 0], [0, h, 0], [0, 0, d], col, o); }
  function pine3(b, x, y, z, s, col) {
    b.solid('tube', [x, y + 0.25 * s, z], [0.15 * s, 0, 0], [0, 0.7 * s, 0], [0, 0, 0.15 * s], '#6e4528');
    for (var i = 0; i < 3; i++) {
      var r = (1.05 - i * 0.26) * s, h = 1.4 * s, yy = y + (1.2 + i * 0.75) * s; b.solid('cone', [x, yy, z], [r, 0, 0], [0, h, 0], [0, 0, r], col, { edge: false });
      b.solid('cone', [x, yy + h * 0.31, z], [r * 0.45, 0, 0], [0, h * 0.42, 0], [0, 0, r * 0.45], '#ffffff', { edge: false, ink: false });
    }
  }
  function bank(d) { return d < 14 ? 0 : d < 28 ? (d - 14) * 0.12 : 1.68 + (d - 28) * 0.2; }   // altura da neve fora da pista
  function grove(K, v) {   // 30 m de floresta dos dois lados; a mesma peça serve em qualquer pedaço
    var b = K.batch(), i, j, d, h, z; for (i = 0; i < 4; i++) for (j = -1; j < 2; j += 2) { h = hash(i * 3 + j + v * 17); z = (i + 0.2 + h * 0.6) * 7.5; d = 13 + h * 7; pine3(b, j * d, bank(d) - 0.1, z, (4.8 + hash(i + j * 9 + v) * 2.8) / 3.4, hash(i * 7 + j + v) < 0.5 ? '#2f8f5b' : '#1f6f6b'); d = 27 + hash(i * 5 + j + v * 3) * 24; pine3(b, j * d, bank(d) - 0.1, (z + 11) % 30, (6 + h * 4) / 3.4, h < 0.5 ? '#1f6f6b' : '#2f8f5b'); }
    return b.done();
  }
  function star3(K) { var b = K.batch(), i, t = 0.13; function q(r, a, z) { return [Math.sin(a) * r, Math.cos(a) * r, z]; } for (i = 0; i < 5; i++) { var a = i * Math.PI * 0.4, e = Math.PI / 5, f = function (z) { return [[0, 0, z * 1.5], q(0.3, a - e, z), q(0.66, a, z * 0.5), q(0.3, a + e, z)]; }; b.hexa(f(-t).concat(f(t)), '#ffce1f', { edge: false }); } return b.done(); }
  function man3(K) {
    var b = K.batch(), i, no = { ink: false }; ball3(b, 0, 0.44, 0, 0.5, '#ffffff'); ball3(b, 0, 1.12, 0, 0.36, '#ffffff');
    b.solid('cyl', [0, 0.84, 0], [0.34, 0, 0], [0, 0.14, 0], [0, 0, 0.34], '#f0443a'); box3(b, 0.2, 0.66, -0.36, 0.14, 0.34, 0.08, '#f0443a');
    b.solid('cone', [0, 1.1, -0.5], [0.07, 0, 0], [0, 0, -0.34], [0, 0.07, 0], '#ff8a3d', { edge: false });
    for (i = -1; i < 2; i += 2) { ball3(b, i * 0.13, 1.22, -0.33, 0.045, INK, no); b.solid('tube', [i * 0.62, 0.98, 0], [0.03, -0.03 * i, 0], [0.36 * i, 0.3, 0], [0, 0, 0.035], '#6e4528'); }
    ball3(b, 0, 0.6, -0.49, 0.05, INK, no); ball3(b, 0, 0.38, -0.5, 0.05, INK, no);
    b.solid('cyl', [0, 1.42, 0], [0.34, 0, 0], [0, 0.06, 0], [0, 0, 0.34], '#2b2b36'); b.solid('cyl', [0, 1.62, 0], [0.22, 0, 0], [0, 0.38, 0], [0, 0, 0.22], '#2b2b36'); b.solid('cyl', [0, 1.49, 0], [0.235, 0, 0], [0, 0.09, 0], [0, 0, 0.235], '#3db4f2', no);
    return b.done();
  }
  function end3(K) {   // chegada: pórtico e torcida atrás da cerca
    var b = K.batch(), i, j, x, z, k = 18.8 / 24, h, C3 = ['#f0443a', '#3db4f2', '#ffce1f', '#35d07f', '#ff7ac0'];
    for (i = -1; i < 2; i += 2) { box3(b, i * 9.5, 2.3, 0, 0.62, 4.6, 0.62, '#f0443a'); box3(b, i * 9.5, 0.2, 0, 1.3, 0.5, 1.3, '#2b2b36'); b.solid('cone', [i * 9.5, 5.1, 0], [0.45, 0, 0], [0, 1, 0], [0, 0, 0.45], '#ffce1f', { edge: false }); }
    box3(b, 0, 3.9, 0, 19, 1.56, 0.5, '#ffffff'); for (i = 0; i < 24; i++) for (j = 0; j < 2; j++) if ((i + j) % 2 && (i < 7 || i > 16)) b.face([[-9.4 + i * k, 3.9 - 0.75 + j * 0.75, -0.27], [-9.4 + (i + 1) * k, 3.9 - 0.75 + j * 0.75, -0.27], [-9.4 + (i + 1) * k, 3.9 + j * 0.75, -0.27], [-9.4 + i * k, 3.9 + j * 0.75, -0.27]], INK, { layer: 2 });
    for (i = 0; i < 20; i++) for (j = -1; j < 2; j += 2) {
      h = hash(i + j * 31); x = j * (11.6 + (i % 2) * 1.1 + h * 0.3); z = -9 + i * 0.95; ball3(b, x, 0.75, z, 0.36, C3[Math.floor(h * 50) % 5], { edge: false }, 0.62); ball3(b, x, 1.62, z, 0.27, '#ffd9b0', { edge: false }); ball3(b, x, 1.78, z + 0.05, 0.28, C3[Math.floor(h * 90) % 5], { edge: false }, 0.18);
      if (h < 0.6) b.solid('tube', [x - j * 0.3, 1.6, z], [0.08, 0, 0], [-j * 0.25, 0.7, 0], [0, 0, 0.08], C3[Math.floor(h * 50) % 5]);
    }
    for (j = -1; j < 2; j += 2) { box3(b, j * 10.7, 0.62, 0.3, 0.12, 0.75, 20, '#3db4f2'); for (i = 0; i < 5; i++) box3(b, j * 10.7, 0.5, -9.5 + i * 4.9, 0.18, 1.2, 0.18, '#ffffff'); }
    return b.done();
  }
  function mounts(K, lv) {   // montanhas em volta, longe; andam junto com a câmera
    if (g3.mts[lv]) return g3.mts[lv]; var L = LOOK[lv] || LOOK.slalom, b = K.batch(), i, r, n = 17;
    b.face([[-700, 0, -60], [700, 0, -60], [700, 0, 700], [-700, 0, 700]], L.snow);
    function peak(x, z, w, h, yaw, col, s) {
      var c = Math.cos(yaw), d = Math.sin(yaw), tx = x + (hash(s) - 0.5) * w * 0.4, tz = z; function P(i, k, f) { var a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i], m = (1 - f) * w * k; return [x + (tx - x) * f + (a[0] * c - a[1] * d) * m, h * f, z + (tz - z) * f + (a[0] * d + a[1] * c) * m]; }
      b.hexa([P(0, 1, 0), P(1, 1, 0), P(2, 1, 0), P(3, 1, 0), P(0, 1, 0.99), P(1, 1, 0.99), P(2, 1, 0.99), P(3, 1, 0.99)], col, { edge: false });
      b.hexa([P(0, 1.06, 0.52 + hash(s + 1) * 0.16), P(1, 1.06, 0.6 + hash(s + 2) * 0.14), P(2, 1.06, 0.6), P(3, 1.06, 0.56 + hash(s + 3) * 0.14), P(0, 1.5, 0.993), P(1, 1.5, 0.993), P(2, 1.5, 0.993), P(3, 1.5, 0.993)], '#ffffff', { edge: false });
    }
    for (r = 0; r < 2; r++) for (i = 0; i < n; i++) { var a = (i + (r ? 0.5 : 0) - n / 2) * 0.2 + hash(i + r * 9) * 0.06, D = r ? 330 : 460, h = (r ? 52 : 108) * (0.72 + hash(i * 3 + r) * 0.6); peak(Math.sin(a) * D, Math.cos(a) * D, h * (r ? 0.95 : 0.8), h, 0.5 + hash(i + r * 5) * 0.6, r ? L.near : L.far, i + r * 40); }
    for (i = 0; i < 26; i++) { a = (i - 13) * 0.13; D = 235 + hash(i) * 30; b.solid('dome', [Math.sin(a) * D, -3, Math.cos(a) * D], [34, 0, 0], [0, 12 + hash(i + 3) * 9, 0], [0, 0, 34], i % 2 ? L.snow : L.run2, { edge: false }); }
    for (i = 0; i < 70; i++) { a = (i - 35) * 0.045; D = 205 + hash(i + 5) * 12; h = 9 + hash(i + 7) * 7; b.solid('cone', [Math.sin(a) * D, h / 2 - 1, Math.cos(a) * D], [h * 0.3, 0, 0], [0, h, 0], [0, 0, h * 0.3], i % 3 ? '#3f7f6d' : '#2f6f68', { edge: false }); }
    return (g3.mts[lv] = b.done());
  }
  function seg3(K, C, n) {   // um pedaço da descida: neve, pista, bordas, linha ideal, gelo; e os obstáculos parados
    if (g3.segs[n]) return; var b = K.batch(), q = K.batch(), a = C.a, L = LOOK[C.lv] || LOOK.slalom, z, i, j, k, o, X, Y, s0 = n * SEG, s1 = s0 + SEG, D = [W, 14, 28, 95], A, B, no = { ink: false };
    function P(d, zz, up) { return [cx(a, zz) + d, hy(a, zz) + bank(Math.abs(d)) + (up || 0), zz]; }
    for (z = s0; z < s1; z += 6) {
      k = ((Math.round(z / 6) % 2) + 2) % 2; b.face([P(-W, z), P(W, z), P(W, z + 6), P(-W, z + 6)], k ? L.run : L.run2);
      for (j = -1; j < 2; j += 2) {
        for (i = 0; i < 3; i++) b.face([P(j * D[i], z), P(j * D[i + 1], z), P(j * D[i + 1], z + 6), P(j * D[i], z + 6)], i === 1 ? L.run2 : L.snow);
        A = P(j * W, z); B = P(j * W, z + 6); q.hexa([[A[0] - 0.17, A[1] - 0.1, z], [A[0] + 0.17, A[1] - 0.1, z], [B[0] + 0.17, B[1] - 0.1, z + 6], [B[0] - 0.17, B[1] - 0.1, z + 6], [A[0] - 0.17, A[1] + 0.2, z], [A[0] + 0.17, A[1] + 0.2, z], [B[0] + 0.17, B[1] + 0.2, z + 6], [B[0] - 0.17, B[1] + 0.2, z + 6]], k ? '#f0443a' : '#ffffff', { inkK: 0.7 });
      }
    }
    var g = g3.gates, p = ['g', 0, 0], l; function lx(A, B, zz) { var t = Math.min(1, (zz - A[2]) / (B[2] - A[2])); return A[1] + (B[1] - A[1]) * t * t * (3 - 2 * t); }
    for (i = 0; i < g.length; i++) { o = g[i]; for (z = Math.ceil(Math.max(p[2], s0) / 4) * 4; z < o[2] && z < s1; z += 4) { k = lx(p, o, z); l = lx(p, o, z + 2.2); b.face([P(k - 0.2, z), P(k + 0.2, z), P(l + 0.2, z + 2.2), P(l - 0.2, z + 2.2)], '#6fb6ee', { layer: 2, up: 0.02 }); } p = o; }
    for (i = 0; i < C.obs.length; i++) {
      o = C.obs[i]; if (o[2] < s0 || o[2] >= s1) continue; z = o[2]; X = cx(a, z) + o[1]; Y = hy(a, z);
      if (o[0] === 'i') {
        var ring = function (m, dz) { var r = [], u; for (u = 0; u < 12; u++) r.push([X + Math.cos(u * 0.5236) * 3.4 * m * (u % 3 ? 1 : 0.86), hy(a, z + dz + Math.sin(u * 0.5236) * 5 * m), z + dz + Math.sin(u * 0.5236) * 5 * m]); return r; };
        b.face(ring(1.07, 0), '#4a9cc4', { layer: 2, up: 0.02 }); b.face(ring(1, 0), '#8fdcf7', { layer: 3, up: 0.03 });
        [[-1.6, -1.5, -0.2, 2], [0.6, -2, 1.5, 0.4], [-0.4, -3.4, 0.4, -2]].forEach(function (e) { b.face([[X + e[0] - 0.09, Y, z + e[1]], [X + e[0] + 0.09, Y, z + e[1]], [X + e[2] + 0.09, Y, z + e[3]], [X + e[2] - 0.09, Y, z + e[3]]], '#ffffff', { layer: 4, up: 0.06 }); });
      } else if (o[0] === 'a') pine3(q, X, Y - 0.1, z, 4.3 / 3.4, '#2f8f5b');
      else if (o[0] === 'r') {
        k = o[1] * 3; q.solid('dome', [X, Y - 0.05, z], [1, 0, 0.15], [0, 1.28, 0], [-0.15, 0, 0.85], '#7d8494', { edge: false }); q.solid('wedge', [X - 0.42, Y + 0.4, z - 0.45], [0.95 * Math.cos(k), 0, 0.95 * Math.sin(k)], [0, 0.95, 0], [-0.8 * Math.sin(k), 0, 0.8 * Math.cos(k)], '#6b7282'); q.solid('wedge', [X + 0.55, Y + 0.3, z - 0.35], [0.8, 0, 0.3], [0, 0.7, 0], [-0.3, 0, 0.8], '#8b92a2');
        q.solid('dome', [X + 0.02, Y + 0.86, z], [0.72, 0, 0], [0, 0.5, 0], [0, 0, 0.62], '#ffffff', { edge: false });
      } else if (o[0] === 'l') {
        q.solid('cyl', [X, Y + 0.24, z], [0, -0.27, 0], [3.7, 0, 0], [0, 0, 0.27], '#a4672f', { top: '#f0c58d' }); q.solid('mid', [X - 0.3, Y + 0.48, z], [1.2, 0, 0], [0, 0.1, 0], [0, 0, 0.22], '#ffffff', { edge: false }); q.solid('tube', [X + 0.9, Y + 0.55, z - 0.05], [0.08, 0, 0], [0.16, 0.4, 0], [0, 0, 0.08], '#8a5526');
        for (k = -1; k < 2; k += 2) b.face([0, 1, 2, 3, 4, 5, 6, 7].map(function (u) { return [X + k * 1.86, Y + 0.24 + Math.sin(u * 0.785) * 0.2, z + Math.cos(u * 0.785) * 0.2]; }), '#f0c58d', { layer: 1 });
      } else if (RAMP[o[0]]) ramp3(q, b, a, o);
    }
    g3.segs[n] = b.done(); g3.solo[n] = q.done();
  }
  function ramp3(q, b, a, o) {
    var r = RAMP[o[0]], z = o[2], x = cx(a, z) + o[1], x2 = cx(a, z + r.d) + o[1], y = hy(a, z), y2 = hy(a, z + r.d) + r.h, w = r.w, i, t, u, big = o[0] === 'k';
    function P(s, k, up) { return [x + (x2 - x) * k + s * w, y + (y2 - y) * k + (up || 0), z + r.d * k]; }
    q.hexa([[x - w, y - 0.3, z], [x + w, y - 0.3, z], [x2 + w, y2 - r.h - 0.3, z + r.d], [x2 - w, y2 - r.h - 0.3, z + r.d], P(-1, 0, 0.02), P(1, 0, 0.02), P(1, 1), P(-1, 1)], '#2b5f86', { top: big ? '#3db4f2' : '#ff8a3d' });
    for (i = 0; i < 3; i++) { t = 0.1 + i * 0.27; u = t + 0.13; b.face([P(-0.5, t), P(0, u), P(0, u + 0.1), P(-0.5, t + 0.1)], '#ffffff', { layer: 3, up: 0.03 }); b.face([P(0, u), P(0.5, t), P(0.5, t + 0.1), P(0, u + 0.1)], '#ffffff', { layer: 3, up: 0.03 }); }
    b.face([P(-1, 0.93), P(1, 0.93), P(1, 1), P(-1, 1)], '#f0443a', { layer: 3, up: 0.03 });
    for (i = -1; i < 2; i += 2) { q.solid('tube', [x2 + i * (w + 0.1), y2 - r.h / 2 + 0.5, z + r.d - 0.1], [0.07, 0, 0], [0, r.h + 1, 0], [0, 0, 0.07], '#ffffff'); q.solid('mid', [x2 + i * (w + 0.1), y2 + 1.05, z + r.d - 0.1], [0.18, 0, 0], [0, 0.18, 0], [0, 0, 0.18], '#ffce1f', { edge: false }); }
  }
  function spin3(v, u, t) { var c = Math.cos(t), s = Math.sin(t), d = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) * (1 - c); return [v[0] * c + (u[1] * v[2] - u[2] * v[1]) * s + u[0] * d, v[1] * c + (u[2] * v[0] - u[0] * v[2]) * s + u[1] * d, v[2] * c + (u[0] * v[1] - u[1] * v[0]) * s + u[2] * d]; }
  // gira o que fn desenha em volta de Q (eixo u, ângulo t): gira a câmera ao contrário só na placa de vídeo
  function turned(K, Q, u, t, fn) {
    var cam = K.cam, R = K.R, U = K.UP, F = K.F, e, pic = K.pic, m = Math.sqrt(F[0] * F[0] + F[2] * F[2]) || 1, N = [-F[0] / m, 0, -F[2] / m];
    e = spin3([cam.x - Q[0], cam.y - Q[1], cam.z - Q[2]], u, -t); K.cam = { x: Q[0] + e[0], y: Q[1] + e[1], z: Q[2] + e[2] }; K.R = spin3(R, u, -t); K.UP = spin3(U, u, -t); K.F = spin3(F, u, -t); K.sync3();
    K.cam = K.eye = cam; K.R = R; K.UP = U; K.F = F;
    K.pic = function (img, p, w, h, o) { var n = ((o && o.near) || 0), q = spin3([p[0] + N[0] * n - Q[0], p[1] - Q[1], p[2] + N[2] * n - Q[2]], u, t); if (spin3(N, u, t)[0] * F[0] + spin3(N, u, t)[1] * F[1] + spin3(N, u, t)[2] * F[2] < 0) pic.call(K, img, [Q[0] + q[0], Q[1] + q[1], Q[2] + q[2]], w, h, { x: spin3(R, u, t), y: spin3([0, 1, 0], u, t), flash: o && o.flash }); };
    fn(); K.pic = pic; K.sync3();
  }
  function skier3(K, p, x, y, z, slope) {
    var air = p.air || p.y > 0.2, o = { back: true, h: 1.75, shadow: false, arm: 48, arm2: -48, reach: 0.9, crouch: Math.max(0, p.tk) * 0.95 + 0.15, lean: p.s * 24 }, a, u, t = 0, dx = p.s * 0.55 + slope, Q;
    K.shade(x, z, 0.55, air ? 0.2 : 0.28, y); y += p.y; if (p.inv && !p.fall && Math.floor(K.time * 9) % 2) o.alpha = 0.29;   // abaixo de 0.3 o motor não desenha o contorno, e o boneco fica claro
    Q = [x, y + 0.85, z]; if (K.cs(Q)[2] < 0.6) return;
    if (p.fall > 0) { t = Math.min(1, (1.15 - p.fall) * 3) * 1.4 * (p.id % 2 ? 1 : -1); u = [0, 0, 1]; Q[1] = y + 0.3; o.arm = 130; o.arm2 = -120; o.crouch = 0; o.lean = 0; }
    else if (p.tr) {
      a = p.ta * Math.PI * 2; o.crouch = 0.8; o.lean = 0; o.arm = 100; o.arm2 = -100;
      if (p.tr === 'U') { u = [1, 0, 0]; t = -a; } else if (p.tr === 'D') { u = [1, 0, 0]; t = a; } else { u = [0, 1, 0]; t = p.tr === 'L' ? -a : a; if (Math.cos(a) < 0) { o.back = false; t += Math.PI; } }
    } else if (p.air) { o.arm = p.gr ? 12 : 105; o.arm2 = p.gr ? -12 : -105; o.crouch = p.gr ? 1 : 0.35; }
    else if (p.tk < -0.25) { o.arm = 78; o.arm2 = -78; }
    function all() {
      var i, w = p.tk < -0.25 && !p.air ? 0.3 : 0, ga = K.ctx.globalAlpha; if (o.alpha) K.ctx.globalAlpha = ga * o.alpha;
      for (i = -1; i < 2; i += 2) {
        var A = [x + i * 0.19 - dx * 0.7 + i * w, y + 0.05, z - 0.75], B = [x + i * 0.19 + dx * 1.05 - i * w * 0.5, y + 0.07 + (p.air ? 0.35 : 0), z + 1.05], D = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], m = Math.sqrt(D[0] * D[0] + D[2] * D[2]), S = [D[2] / m * 0.15, 0, -D[0] / m * 0.15];
        K.solid('box', [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2], S, [0, 0.05, 0], D, '#ffce1f'); K.solid('box', [B[0] + D[0] * 0.06, B[1] + 0.07, B[2] + D[2] * 0.06], S, [0, 0.05, 0], [D[0] * 0.15, 0.16, D[2] * 0.15], '#f0443a');
      }
      K.ctx.globalAlpha = ga; K.person(p.id, x, y + 0.05, z, o);
    }
    if (t) turned(K, Q, u, t, all); else all();
  }
  function flag3(K, x, y, z, col, dir, k) {   // k = quanto ainda está de pé (a que já passou afunda na neve)
    var h = 2.3 * k, w = Math.sin(K.time * 7 + z) * 0.07, i, p = [], q = []; if (k <= 0.03) return;
    K.rod([x, y - 0.1, z], [x, y + h, z], 0.05, '#ffffff'); K.solid('dot', [x, y + h + 0.05, z], [0.1, 0, 0], [0, 0.1, 0], [0, 0, 0.1], '#ffce1f');
    for (i = 0; i < 4; i++) { p.push([x + dir * (0.04 + i * 0.37), y + h - 0.02 - i * 0.05 + w * i * 0.3, z + Math.sin(K.time * 6 + i * 1.3 + x) * 0.05 * i]); q.unshift([p[i][0], p[i][1] - 0.95 * k + i * 0.05, p[i][2]]); }
    K.poly(p.concat(q), col, INK);
  }
  function view3d(K, S, C, slot, who, X0, zc, L, many, yaw, hz) {
    var c = K.ctx, me = S.ps[slot], a = C.a, far = many > 2 ? 78 : 150, late = [], i, j, k, n, o, z, X, Y, p, gr, yy = hy(a, who.z), e = K.cam;
    kit3(K, C); gr = c.createLinearGradient(0, 0, 0, Math.max(10, hz)); gr.addColorStop(0, L.a); gr.addColorStop(1, L.b); c.fillStyle = gr; c.fillRect(-2, -2, K.W + 4, K.H + 4);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(K.W * 0.78 - yaw * K.focal, hz * 0.4, K.H * 0.085, 0, 7); c.fill(); c.fillStyle = '#ffef9e'; c.beginPath(); c.arc(K.W * 0.78 - yaw * K.focal, hz * 0.4, K.H * 0.06, 0, 7); c.fill();
    K.drawBatch(mounts(K, C.lv), { T: [e.x, -2.2, e.z] });
    for (i = many > 2 ? 2 : 0; i < 4; i++) { k = (i - 1.5) * 0.42 + Math.sin(i * 5) * 0.1; K.cloud(e.x + Math.sin(k) * 300, 88 + (i % 2) * 34, e.z + Math.cos(k) * 300, 7 + (i % 3) * 2, C.lv === 'avalanche' ? '#b9b4cc' : C.lv === 'manobras' ? '#ffe9d2' : '#ffffff'); }
    K.fog = L.b; K.sync3();
    for (n = Math.floor((zc - 2) / SEG); n * SEG < who.z + far; n++) {
      seg3(K, C, n); z = n * SEG; K.drawBatch(g3.segs[n]); K.drawBatch(g3.solo[n], { near: 1.2 });
      K.drawBatch(g3.grove[((n * 7) % 3 + 3) % 3], { T: [cx(a, z), hy(a, z), z], Z: [(cx(a, z + SEG) - cx(a, z)) / SEG, (hy(a, z + SEG) - hy(a, z)) / SEG, 1] });
    }
    for (i = 0; i < S.ps.length; i++) {   // riscos dos esquis
      var tk = tracks[i], A = [], B = []; if (!tk) continue;
      for (j = 0; j <= tk.length; j++) {
        k = tk[j]; if (!k || k[1] < zc + 1.5 || k[1] > who.z + 70 || k[2]) { if (A.length > 1) { K.ribbon(A, '#b3cbe0', 0.13); K.ribbon(B, '#b3cbe0', 0.13); } A = []; B = []; continue; }
        X = cx(a, k[1]) + k[0]; Y = hy(a, k[1]) + 0.03; A.push([X - 0.19, Y, k[1]]); B.push([X + 0.19, Y, k[1]]);
      }
    }
    for (i = 0; i < C.obs.length; i++) {
      o = C.obs[i]; z = o[2]; if (z > who.z + far) break; if (z < zc - 3) continue; X = cx(a, z) + o[1]; Y = hy(a, z);
      if (o[0] === 'b') for (n = 0; n < 3; n++) { var zz = z - 1.6 + n * 1.5; K.poly([[X - 1.7, Y + 0.05, zz], [X, Y + 0.05, zz + 1.3], [X + 1.7, Y + 0.05, zz], [X + 1.7, Y + 0.05, zz + 0.8], [X, Y + 0.05, zz + 2.1], [X - 1.7, Y + 0.05, zz + 0.8]], Math.floor(K.time * 8) % 3 === n ? '#fff3b0' : '#ffce1f', z < who.z + 16 ? INK : null); }
      else if (o[0] === 'g') { k = Math.max(0, Math.min(1, (z - who.z + 2.6) / 2.4)); n = o[4] ? '#3db4f2' : '#f0443a'; flag3(K, X - o[3], Y, z, n, -1, k); flag3(K, X + o[3], Y, z, n, 1, k); }
      else if (o[0] === 's') { if (z > zc + 2 && !gone(S, i)) { K.shade(X, z, 0.7, 0.2, Y); K.drawBatch(g3.man, { T: [X, Y, z] }); } }
      else if (o[0] === 't' && z > zc + 2 && (!me.got || me.got.indexOf(i) < 0)) { k = K.time * 2.2 + z; K.shade(X, z, 0.4, 0.2, Y); K.drawBatch(g3.star, { T: [X, Y + 1.1 + Math.sin(K.time * 4 + z) * 0.12, z], X: [Math.cos(k), 0, Math.sin(k)], Z: [-Math.sin(k), 0, Math.cos(k)] }); }
    }
    if (C.lv !== 'avalanche' && C.L < who.z + far + 20 && C.L > zc - 8) {
      X = cx(a, C.L); Y = hy(a, C.L); K.drawBatch(g3.end, { T: [X, Y, C.L], near: 1.5 });
      if (C.L > zc + 1) { n = K.label('CHEGADA', INK); K.pic(n, [X, Y + 3.87, C.L - 0.3], 1.3 * n.width / 96, 1.3, { x: [1, 0, 0], y: [0, 1, 0] }); }
    }
    for (i = 0; i < S.ps.length; i++) {
      p = S.ps[i]; if (p.out || p.z < zc + 1 || p.z > who.z + far - 6) continue; X = cx(a, p.z);
      if (p !== who && p.z < who.z - 0.6) { if (p.z < zc + 3.2) continue; if (Math.abs(p.x - who.x) < 1) c.globalAlpha = 0.29; }
      skier3(K, p, X + p.x, hy(a, p.z), p.z, cx(a, p.z + 1) - X); c.globalAlpha = 1; if (p !== who && p.z - who.z > 1 && p.z - who.z < 60) late.push([p, X + p.x, hy(a, p.z)]);
    }
    for (i = many > 2 ? Math.max(0, dots.length - 20) : 0; i < dots.length; i++) { o = dots[i]; if (o.z < zc + 1.5 || o.z > who.z + 40) continue; k = Math.max(0.03, o.r * 0.6); K.solid('dot', [cx(a, o.z) + o.x, hy(a, o.z) + Math.max(0.05, o.y), o.z], [k, 0, 0], [0, k, 0], [0, 0, k], o.c, { ink: false }); }
    K.fog = null; K.sync3();
    if (C.lv === 'avalanche') snow3(K, who.z - S.av);
    for (i = 0; i < late.length; i++) mark(K, late[i][0], late[i][1], late[i][2]);
  }
  function snow3(K, d) {   // a avalanche chega: bolas de neve subindo pela frente da câmera
    var k = Math.max(0, Math.min(1, 1 - (d - 3) / 27)), i, j, x, y, r, D = 3.4, m = D / K.focal, e = K.cam, R = K.R, U = K.UP, F = K.F, q; if (k <= 0) return;
    for (j = 0; j < 2; j++) for (i = 0; i < 11; i++) {
      x = ((i + j * 0.5) / 10.5 - 0.5) * 2; y = K.H * (0.5 + 0.13 + j * 0.05) - k * K.H * (0.1 + 0.32 * x * x) + Math.sin(K.time * 5 + i * 2 + j) * K.H * 0.014; r = K.H * 0.15 * (0.75 + hash(i + j * 20) * 0.5) * (j ? 0.75 : 1) * m; x *= K.W * 0.54 * m; y *= -m; q = D - j * 0.5;
      K.solid('ball', [e.x + R[0] * x + U[0] * y + F[0] * q, e.y + R[1] * x + U[1] * y + F[1] * q, e.z + R[2] * x + U[2] * y + F[2] * q], [r, 0, 0], [0, r, 0], [0, 0, r], (i + j) % 3 ? '#ffffff' : '#e6ebf7', { inkK: 0.8 });
    }
  }

  function view(K, S, G, C, slot, R, many) {
    var c = K.ctx, me = S.ps[slot], who = me, i, j, z, L = LOOK[C.lv] || LOOK.slalom, a = C.a, V = st[slot] || (st[slot] = { x: 0, f: 54, z: 0 }), FW = K.W, FH = K.H;
    if (me.out) { for (i = 0; i < S.ps.length; i++) if (!S.ps[i].out && (who.out || S.ps[i].z > who.z)) who = S.ps[i]; }
    c.save(); c.beginPath(); c.rect(R[0], R[1], R[2], R[3]); c.clip(); c.translate(R[0], R[1]); K.W = R[2]; K.H = R[3]; if (K.three) K.view3(R[0], R[1], R[2], R[3]);
    if (Math.abs(who.z - V.z) > 20) V.x = who.x; V.z = who.z; V.x += (who.x - V.x) * Math.min(1, K.dt * 7); V.f += ((who.bo ? 66 : who.air ? 60 : 55) - V.f) * Math.min(1, K.dt * 4);
    var zc = who.z - 7.6, lift = Math.max(0, who.y) * 0.62, X = cx(a, who.z), tall = R[3] > R[2];
    K.look({ id: 'v' + slot, x: cx(a, zc) + V.x * 0.86, y: hy(a, who.z) + 3.9 + lift, z: zc, tx: cx(a, who.z + 13) + V.x * 0.62, ty: hy(a, who.z + 13) + 0.3 + lift * 0.8, tz: who.z + 13, fov: V.f + (tall ? 5 : 0), ease: 0 });
    var hz = K.horizon(), far = many > 2 ? 104 : 150, rows = [], sp = many > 2 ? 8 : 6, z0 = Math.floor((zc + 1) / sp) * sp, bw = K.H * 2.7, bh = bw / 6, yaw = Math.atan2(K.F[0], K.F[2]), bk = K.three ? null : backdrop(C.lv);
    if (K.three) view3d(K, S, C, slot, who, X, zc, L, many, yaw, hz); else {
    c.fillStyle = L.a; c.fillRect(-20, -20, K.W + 40, hz * 0.55 + 20); c.fillStyle = L.b; c.fillRect(-20, hz * 0.55, K.W + 40, K.H);
    c.fillStyle = '#ffef9e'; c.beginPath(); c.arc(K.W * 0.78 - yaw * K.W * 0.5, hz * 0.45, K.H * 0.06, 0, 7); c.fill();
    c.drawImage(bk, K.W / 2 - bw / 2 - yaw * K.focal * 0.7, hz - bh * 0.86, bw, bh);
    c.fillStyle = L.snow; c.fillRect(-20, hz + bh * 0.1, K.W + 40, K.H);
    // neve: faixas do longe para o perto
    for (z = z0; z <= who.z + far; z += sp) { X = cx(a, z); j = hy(a, z); rows.push({ z: z, l: K.cs([X - W, j, z]), r: K.cs([X + W, j, z]) }); }
    var F = K.focal, w2 = K.W / 2, h2 = K.H / 2;
    function px(q) { return w2 + q[0] * F / Math.max(0.12, q[2]); } function py(q) { return h2 - q[1] * F / Math.max(0.12, q[2]); }
    for (i = rows.length - 2; i >= 0; i--) {
      var n = rows[i], f = rows[i + 1]; if (f.l[2] < 0.3) continue; if (n.l[2] < 0.3) { n.l[2] = 0.3; n.r[2] = Math.max(0.3, n.r[2]); } if (n.r[2] < 0.3) n.r[2] = 0.3;
      var y0 = (py(n.l) + py(n.r)) / 2, y1 = (py(f.l) + py(f.r)) / 2, odd = Math.round(n.z / sp) % 2, xl = px(n.l), xr = px(n.r), fl = px(f.l), fr = px(f.r), e = (xr - xl) * 0.018, e2 = (fr - fl) * 0.018;
      c.fillStyle = L.snow; c.fillRect(-20, y1 - 1, K.W + 40, y0 - y1 + 2);
      shape(c, [xl, y0 + 1, xr, y0 + 1, fr, y1, fl, y1], odd ? L.run : L.run2);
      c.fillStyle = odd ? '#f0443a' : '#fff'; shape(c, [xl - e, y0 + 1, xl + e, y0 + 1, fl + e2, y1, fl - e2, y1], c.fillStyle); shape(c, [xr - e, y0 + 1, xr + e, y0 + 1, fr + e2, y1, fr - e2, y1], c.fillStyle);
    }
    // riscos dos esquis
    for (i = 0; i < S.ps.length; i++) {
      var tk = tracks[i]; if (!tk || tk.length < 2) continue; var pen = false; c.beginPath();
      for (j = 0; j < tk.length; j++) { if (tk[j][1] < zc + 1.5 || tk[j][1] > who.z + 70 || tk[j][2]) { pen = false; continue; } var q = K.p(cx(a, tk[j][1]) + tk[j][0], hy(a, tk[j][1]) + 0.01, tk[j][1]); if (pen) c.lineTo(q.x, q.y); else c.moveTo(q.x, q.y); pen = true; }
      c.lineWidth = Math.max(2, K.H * 0.012); c.strokeStyle = '#c3d8ea'; c.stroke();
    }
    // no chão: linha ideal, gelo, turbo
    var items = [], prev = null, o, gx = 0, gz = 0;
    for (i = 0; i < C.obs.length; i++) {
      o = C.obs[i]; if (o[2] > who.z + far) { if (o[0] === 'g' && prev) line(prev, o); break; }
      if (o[0] === 'g') { if (o[2] > zc) line(prev || ['g', 0, 0], o); prev = o; }
      if (o[2] < zc - 12) continue; X = cx(a, o[2]) + o[1]; j = hy(a, o[2]);
      if (o[0] === 'i') { var P = [], u; for (u = 0; u < 12; u++) P.push([X + Math.cos(u * 0.5236) * 3.4 * (u % 3 ? 1 : 0.86), hy(a, o[2] + Math.sin(u * 0.5236) * 5) + 0.02, o[2] + Math.sin(u * 0.5236) * 5]); K.poly(P, '#8fdcf7', '#4a9cc4'); K.path([[X - 1.6, j + 0.05, o[2] - 1.5], [X - 0.2, j + 0.05, o[2] + 2]], '#fff', 0.16); K.path([[X + 0.6, j + 0.05, o[2] - 2], [X + 1.5, j + 0.05, o[2] + 0.4]], '#fff', 0.16); }
      else if (o[0] === 'b') for (u = 0; u < 3; u++) { var zz = o[2] - 1.6 + u * 1.5, on = Math.floor(K.time * 8) % 3 === u; K.poly([[X - 1.7, j + 0.03, zz], [X, j + 0.03, zz + 1.3], [X + 1.7, j + 0.03, zz], [X + 1.7, j + 0.03, zz + 0.8], [X, j + 0.03, zz + 2.1], [X - 1.7, j + 0.03, zz + 0.8]], on ? '#fff3b0' : '#ffce1f', INK); }
      else if (o[2] > zc) items.push({ z: o[2], o: o, n: i });
    }
    function line(A, B) { for (var z = Math.max(A[2], Math.floor(zc / 4) * 4 + 4); z < B[2] && z < who.z + 80; z += 4) { var k = (z - A[2]) / (B[2] - A[2]), k2 = Math.min(1, (z + 2.2 - A[2]) / (B[2] - A[2])), xa = A[1] + (B[1] - A[1]) * k * k * (3 - 2 * k), xb = A[1] + (B[1] - A[1]) * k2 * k2 * (3 - 2 * k2); K.poly([[cx(a, z) + xa - 0.2, hy(a, z) + 0.02, z], [cx(a, z) + xa + 0.2, hy(a, z) + 0.02, z], [cx(a, z + 2.2) + xb + 0.2, hy(a, z + 2.2) + 0.02, z + 2.2], [cx(a, z + 2.2) + xb - 0.2, hy(a, z + 2.2) + 0.02, z + 2.2]], '#6fb6ee'); } }
    // em pé, do longe para o perto
    var step = many > 2 ? 12 : many > 1 ? 9 : 7;
    for (z = Math.ceil((zc + 2) / step) * step; z < who.z + far - 8; z += step) for (j = -1; j < 2; j += 2) { var hs = hash(z * 3 + j); items.push({ z: z + hs * 3, tree: j * (13 + hs * 7), h: 4.6 + hash(z + j * 9) * 3, a: hash(z * 7 + j) < 0.5 }); }
    if (C.lv !== 'avalanche') items.push({ z: C.L, end: 1 });
    for (i = 0; i < S.ps.length; i++) {
      var p = S.ps[i]; if (p.out || p.z < zc + 1 || p.z > who.z + far - 6) continue; z = p.z;
      if (!p.air && p.y > 0) for (j = 0; j < C.obs.length; j++) { o = C.obs[j]; if (RAMP[o[0]] && p.z >= o[2] && p.z <= o[2] + RAMP[o[0]].d + 0.5) { z = o[2] - 0.05; break; } }
      items.push({ z: z, p: p });
    }
    items.sort(function (p, q) { return q.z - p.z; });
    for (i = 0; i < items.length; i++) {
      var it = items[i]; X = cx(a, it.z); j = hy(a, it.z);
      if (it.tree) { if (it.z > zc + 2.5) { K.shade(X + it.tree, it.z, 1.1, 0.12, j); K.sprite(it.a ? art.pine : art.pine2, X + it.tree, j - 0.1, it.z, it.h * 0.63, it.h); } continue; }
      if (it.end) { gate(K, X, j, it.z); continue; }
      if (it.p) { p = it.p; X = cx(a, p.z); if (p !== who && p.z < who.z - 0.6) c.globalAlpha = Math.max(0.15, 0.7 - (who.z - p.z) * 0.12); skier(K, p, X + p.x, hy(a, p.z), p.z, (cx(a, p.z + 1) - X)); c.globalAlpha = 1; if (p !== who && p.z - who.z > 1 && p.z - who.z < 60) mark(K, p, X + p.x, hy(a, p.z)); continue; }
      o = it.o; X += o[1];
      if (o[0] === 'g') { var gc = o[4] ? '#3db4f2' : '#f0443a'; if (it.z < who.z) c.globalAlpha = 0.35; flag(K, X - o[3], j, it.z, gc, -1); flag(K, X + o[3], j, it.z, gc, 1); c.globalAlpha = 1; }
      else if (o[0] === 'j' || o[0] === 'k') { if (it.z + RAMP[o[0]].d > zc + 1.5) ramp(K, a, o, o[0] === 'k'); }
      else if (o[0] === 'a') { K.shade(X, it.z, 1, 0.2, j); K.sprite(art.pine, X, j - 0.1, it.z, 2.7, 4.3); }
      else if (o[0] === 'r') { K.shade(X, it.z, 1.1, 0.2, j); K.sprite(art.rock, X, j - 0.06, it.z, 2, 1.35); }
      else if (o[0] === 's') { if (!gone(S, it.n)) { K.shade(X, it.z, 0.7, 0.2, j); K.sprite(art.man, X, j - 0.04, it.z, 1.35, 1.9); } }
      else if (o[0] === 't') { if (!me.got || me.got.indexOf(it.n) < 0) { K.shade(X, it.z, 0.4, 0.2, j); K.sprite(art.star, X, j + 0.45 + Math.sin(K.time * 4 + it.z) * 0.12, it.z, 1.25, 1.25); } }
      else if (o[0] === 'l') { K.path([[X - 1.8, j + 0.24, it.z], [X + 1.8, j + 0.24, it.z]], INK, 0.62); K.path([[X - 1.8, j + 0.24, it.z], [X + 1.8, j + 0.24, it.z]], '#a4672f', 0.46); K.path([[X - 1.5, j + 0.36, it.z], [X + 1.4, j + 0.36, it.z]], '#fff', 0.14); K.disc(X + 1.95, j + 0.24, it.z - 0.05, 0.25, '#f0c58d', INK, 'z'); }
    }
    for (i = 0; i < dots.length; i++) { var d = dots[i]; if (d.z < zc + 1.5) continue; q = K.p(cx(a, d.z) + d.x, hy(a, d.z) + Math.max(0.05, d.y), d.z); var r = Math.max(2, d.r * q.s); c.fillStyle = d.c; c.fillRect(q.x - r / 2, q.y - r / 2, r, r); }
    }
    if (who.bo) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = K.H * 0.006; c.beginPath(); for (i = 0; i < 12; i++) { var an = i / 12 * 6.283 + Math.floor(K.time * 14), r1 = K.H * (0.62 + hash(i + Math.floor(K.time * 14)) * 0.2); c.moveTo(w2 + Math.cos(an) * r1 * 1.3, h2 + Math.sin(an) * r1 * 0.8); c.lineTo(w2 + Math.cos(an) * r1 * 1.9, h2 + Math.sin(an) * r1 * 1.2); } c.stroke(); }
    if (C.lv === 'avalanche') cloud(K, who.z - S.av);
    if (S.st === 'run') hints(K, C, me, many);
    over(K, S, G, me, who, many, C);
    if (K.three) K.view3(); c.restore(); K.W = FW; K.H = FH;
  }
  function gone(S, n) { for (var i = 0; i < S.ps.length; i++) if (S.ps[i].hs && S.ps[i].hs.indexOf(n) >= 0) return true; return false; }
  function mark(K, p, x, y) { var q = K.p(x, y + 2.15 + p.y, p.z), s = Math.max(7, Math.min(16, q.s * 0.3)); shape(K.ctx, [q.x - s, q.y - s * 1.3, q.x + s, q.y - s * 1.3, q.x, q.y], K.color(p.id), 3); }
  function gate(K, x, y, z) {
    var q = K.p(x, y, z), c = K.ctx, s = q.s, i, j, w = 9.4 * s, t = q.y - 4.6 * s, h = 1.5 * s, k; if (q.d < 1.5) return;
    c.fillStyle = '#f0443a'; c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.08);
    for (i = -1; i < 2; i += 2) { c.fillRect(q.x + i * w - 0.3 * s, t, 0.6 * s, 4.6 * s); c.strokeRect(q.x + i * w - 0.3 * s, t, 0.6 * s, 4.6 * s); }
    c.fillStyle = '#fff'; c.fillRect(q.x - w, t, w * 2, h); k = w * 2 / 24; c.fillStyle = INK; for (i = 0; i < 24; i++) for (j = 0; j < 2; j++) if ((i + j) % 2 && (i < 7 || i > 16)) c.fillRect(q.x - w + i * k, t + j * h / 2, k, h / 2); c.strokeRect(q.x - w, t, w * 2, h);
    if (s > 4) K.text('CHEGADA', q.x, t + h * 0.54, h * 0.72, INK);
  }
  // nuvem de neve entrando pelos cantos quando a avalanche está perto
  function cloud(K, d) {
    var k = Math.max(0, Math.min(1, 1 - (d - 3) / 27)), c = K.ctx, i, r = K.H * 0.3, x, y; if (k <= 0) return;
    for (i = 0; i < 11; i++) { x = (i / 10 - 0.5) * 2; y = K.H + r * 0.55 - k * K.H * (0.1 + 0.34 * x * x) + Math.sin(K.time * 5 + i * 2) * K.H * 0.012; var rr = r * (0.75 + hash(i) * 0.4); if (!K.three) c.drawImage(art.puff, K.W / 2 + x * K.W * 0.54 - rr / 2, y - rr / 2 - r * 0.25, rr, rr); }
    if (d < 14 && Math.floor(K.time * 6) % 2) { c.lineWidth = K.H * 0.03; c.strokeStyle = '#f0443a'; c.strokeRect(0, 0, K.W, K.H); }
  }
  function hints(K, C, p, many) {
    if (p.out || p.done) return; var i, o, r, d, t = '', col = '#ffce1f', fs = K.H * (many > 2 ? 0.085 : 0.055), y = K.H * (many > 2 ? 0.34 : 0.21), S1;
    for (S1 = 0; S1 < says.length; S1++) if (many > 2 && says[S1].slot === p.id && says[S1].big) return;
    if (!p.air) for (i = 0; i < C.obs.length; i++) { o = C.obs[i]; if (o[2] > p.z + 34) break; r = RAMP[o[0]]; if (!r || o[2] + r.d < p.z || Math.abs(o[1] - p.x) > r.w + 0.6) { if (o[0] === 'l' && Math.abs(o[1] - p.x) < 2.3 && o[2] > p.z && o[2] - p.z < p.v * 0.75) { t = 'PULE!'; break; } continue; } d = o[2] + r.d - p.z; if (d < 9) { t = 'PARA CIMA!'; col = '#35d07f'; } else if (C.lv === 'manobras') t = 'PREPARE…'; break; }
    else if (p.ok && C.lv !== 'slalom') t = 'MANOBRA!';
    if (t) K.tag(t, K.W / 2, y, fs, col);
  }
  function over(K, S, G, me, who, many, C) {
    var i, s, k, fs = K.H * (many > 2 ? 0.11 : 0.07), t, W2 = K.W, H = K.H, c = K.ctx;
    for (i = 0; i < says.length; i++) { s = says[i]; if (s.slot !== me.id) continue; k = Math.min(1, s.at * 8); c.globalAlpha = Math.min(1, ((s.big ? 1.2 : 0.85) - s.at) * 4); K.text(s.t, W2 / 2, H * (s.big ? (many > 2 ? 0.35 : 0.315) : 0.52) - s.at * H * 0.03, fs * (s.big ? 1 : 0.8) * (1.5 - 0.5 * k), s.c, 'center', INK); c.globalAlpha = 1; }
    fs = Math.max(20, H * (many > 2 ? 0.066 : 0.036));
    if (many > 1 || C.lv === 'avalanche') {
      t = me.out ? 'Vendo ' + G.seats[who.id].name : (many > 1 ? G.seats[me.id].name + ' · ' : '') + Math.round(me.v * 3) + ' km/h'; K.tag(t, fs * 0.8, H - fs * 1.4 - (many < 3 ? H * 0.06 : 0), fs, me.out ? '#fff' : K.color(me.id), 'left');
    } else K.tag(Math.round(me.v * 3) + ' km/h', fs * 0.8, H - fs * 1.4, fs, '#fff', 'left');
    if (C.lv === 'avalanche' && !me.out) { i = Math.max(0, Math.round(me.z - S.av)); K.tag('NEVE A ' + i + ' m', W2 - fs * 0.8, H - fs * 1.4 - (many === 2 ? H * 0.06 : 0), fs, i < 14 ? '#f0443a' : i < 28 ? '#ffce1f' : '#fff', 'right'); }
  }
  function bar(K, S, C) {   // quem está na frente
    var c = K.ctx, w = K.W * 0.42, x = (K.W - w) / 2, y = K.H * 0.962, h = K.H * 0.018, i, p, a = 0, b = C.L, k, r = K.H * 0.026;
    if (C.lv === 'avalanche') { a = S.av; b = a + 60; for (i = 0; i < S.ps.length; i++) if (!S.ps[i].out) b = Math.max(b, S.ps[i].z + 6); }
    c.fillStyle = INK; c.fillRect(x - 4, y - h / 2 - 4, w + 8, h + 8); c.fillStyle = '#fff'; c.fillRect(x, y - h / 2, w, h);
    if (C.lv === 'avalanche') c.drawImage(art.puff, x - r * 1.6, y - r * 1.4, r * 2.8, r * 2.8); else { c.fillStyle = '#f0443a'; c.fillRect(x + w - 8, y - h / 2, 8, h); }
    for (i = S.ps.length - 1; i >= 0; i--) { p = S.ps[i]; if (p.out) continue; k = x + w * Math.max(0, Math.min(1, (p.z - a) / (b - a))); c.beginPath(); c.arc(k, y, r * 0.95, 0, 7); c.fillStyle = K.color(i); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.drawImage(K.faceCanvas(i), k - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); }
  }
  function table(K, S, G) {
    var c = K.ctx, n = S.table.length, rh = K.H * 0.088, w = K.W * 0.56, h = rh * (n + 1) + K.H * 0.03, x = (K.W - w) / 2, y = K.H * 0.35, i, r, yy, s;
    c.fillStyle = INK; c.fillRect(x + 8, y + 8, w, h); c.fillStyle = '#f1f0ea'; c.fillRect(x, y, w, h); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
    c.fillStyle = '#ffce1f'; c.fillRect(x, y, w, rh * 0.95); c.strokeRect(x, y, w, rh * 0.95); K.text(S.rounds > 1 ? 'DESCIDA ' + S.round + ' DE ' + S.rounds : 'RESULTADO', x + w / 2, y + rh * 0.5, rh * 0.46, INK);
    for (i = 0; i < n; i++) { r = S.table[i]; s = r[0]; yy = y + rh * (i + 1.55); K.text(i + 1 + 'º', x + w * 0.07, yy, rh * 0.42, INK); c.fillStyle = K.color(s); c.fillRect(x + w * 0.12, yy - rh * 0.38, rh * 0.76, rh * 0.76); c.lineWidth = 3; c.strokeRect(x + w * 0.12, yy - rh * 0.38, rh * 0.76, rh * 0.76); c.drawImage(K.faceCanvas(s), x + w * 0.12 + 2, yy - rh * 0.36, rh * 0.72, rh * 0.72); K.text(G.seats[s].name, x + w * 0.24, yy, rh * 0.36, INK, 'left'); K.text(r[2], x + w * 0.73, yy, rh * 0.32, '#5a5a66', 'right'); K.text(r[1], x + w * 0.97, yy, rh * 0.38, INK, 'right'); }
  }

  var game = {
    title: 'Esqui', color: '#3db4f2', bg: '#dbe8f5', lerp: ['x', 'y', 'z', 's', 'ta', 'tk', 'av', 'fall'], angles: [], snap: 6,
    camera: function () { return { id: 'base', x: 0, y: 4, z: -8, tx: 0, ty: 0, tz: 12, fov: 55, ease: 0 }; },
    draw: function (K, S, G, C) {
      if (!C) return; if (!art) build(); var i, p, d;
      if (scene !== C.n) { scene = C.n; dots = []; says = []; tracks = {}; st = {}; }
      for (i = 0; i < S.ps.length; i++) {
        p = S.ps[i]; var t = tracks[i] || (tracks[i] = []), l = t[t.length - 1]; if (!l || p.z - l[1] > 1.3 || p.z < l[1]) { t.push([p.x, p.z, p.y > 0.15 ? 1 : 0]); if (t.length > 22) t.shift(); }
        if (!p.air && p.y < 0.1 && p.v > 8 && (Math.abs(p.s) > 0.55 || p.tk < -0.4 || p.fall > 0.3) && Math.random() < K.dt * 40) spray(p, p.fall ? 2 : 1, 1);
        if (p.bo && Math.random() < K.dt * 30) spray(p, 1, 0.8);
      }
      for (i = dots.length - 1; i >= 0; i--) { d = dots[i]; d.t -= K.dt; if (d.t <= 0) { dots.splice(i, 1); continue; } d.x += d.vx * K.dt; d.y += d.vy * K.dt; d.z += d.vz * K.dt; d.vy -= 11 * K.dt; }
      for (i = says.length - 1; i >= 0; i--) { says[i].at += K.dt; if (says[i].at > (says[i].big ? 1.2 : 0.85)) says.splice(i, 1); }
      var v = S.vw, n = v.length, R = layout(n, K.W, K.H), c = K.ctx, base = K.cam, F = [K.F, K.R, K.UP, K.focal];
      for (i = 0; i < n; i++) view(K, S, G, C, v[i], R[i], n);
      if (n === 3) board(K, S, G, R[3]);
      K.cam = base; K.camId = 'base'; K.F = F[0]; K.R = F[1]; K.UP = F[2]; K.focal = F[3];
      if (n > 1) { c.fillStyle = INK; c.fillRect(K.W / 2 - 4, 0, 8, K.H); if (n > 2) c.fillRect(0, K.H / 2 - 4, K.W, 8); }
    },
    over: function (K, S, G, C) { if (!C || !art) return; if (S.table) table(K, S, G); else if (S.vw.length < 3) bar(K, S, C); },
    fx: function (K, f, S) {
      var p = S.ps[f.slot], own = S.vw.indexOf(f.slot) >= 0, k = f.k; if (!p) return;
      if (k === 'fall' || k === 'crash') { spray(p, 14, 1.6); if (own) { K.sfx('boom'); if (k === 'fall') say(f.slot, 'CAIU!', '#f0443a', 1); K.shake(S.vw.length > 1 ? 4 : 9); } }
      else if (k === 'snow') { spray(p, 12, 1.5); if (own) { K.sfx('splash'); say(f.slot, 'POF!', '#fff'); } }
      else if (k === 'caught') { spray(p, 20, 2); K.sfx('out'); K.shake(10); }
      if (!own) return;
      if (k === 'gate') { K.sfx('pick'); say(f.slot, f.n > 2 ? f.n + ' SEGUIDAS!' : 'BOA!', '#35d07f'); }
      else if (k === 'miss') { K.sfx('out'); say(f.slot, 'ERROU: +3 s', '#f0443a', 1); }
      else if (k === 'jump') K.sfx('jump'); else if (k === 'pop') { K.sfx('power'); say(f.slot, 'BOA IMPULSÃO!', '#35d07f'); }
      else if (k === 'trick') K.sfx('throw'); else if (k === 'name') { K.sfx('goal'); say(f.slot, f.t, '#ffce1f', 1); }
      else if (k === 'turbo') { K.sfx('zap'); say(f.slot, f.t ? f.t + ' TURBO!' : 'TURBO!', '#ffce1f'); }
      else if (k === 'pts') { K.sfx('score'); say(f.slot, f.t + ' +' + f.n, '#35d07f', 1); spray(p, 10, 1.4); }
      else if (k === 'star') { K.sfx('pick'); say(f.slot, '+' + f.n, '#ffce1f'); } else if (k === 'land') { K.sfx('bump'); spray(p, 6, 1.2); }
      else if (k === 'graze' || k === 'bump') { K.sfx('hit'); say(f.slot, k === 'bump' ? 'TRANCO!' : 'RASPOU!', '#ff8a3d'); } else if (k === 'over') { K.sfx('pop'); say(f.slot, 'POR CIMA!', '#35d07f'); }
      else if (k === 'finish') { K.sfx('win'); say(f.slot, S.ps.length > 1 && S.lv !== 'manobras' ? f.n + 'º A CHEGAR!' : 'CHEGOU!', '#ffce1f', 1); }
    },
    hud: function (s, S) { return { text: S.txt[s], out: S.ps[s] && S.ps[s].out }; },
  };
  // 3 pessoas: o quarto canto mostra o mapa da descida
  function board(K, S, G, R) {
    var c = K.ctx, i, p, y, x = R[0] + R[2] * 0.5, y0 = R[1] + R[3] * 0.24, h = R[3] * 0.64, a = 0, b = 1; c.fillStyle = '#8fcdf2'; c.fillRect(R[0], R[1], R[2], R[3]);
    shape(c, [x, R[1] + R[3] * 0.12, R[0] + R[2] * 0.97, R[1] + R[3], R[0] + R[2] * 0.03, R[1] + R[3]], '#fff', 5);
    for (i = 0; i < S.ps.length; i++) b = Math.max(b, S.ps[i].z + 20); if (S.lv === 'avalanche') a = Math.max(0, S.av - 5); else b = { slalom: 1080, corrida: 1240, manobras: 1080 }[S.lv];
    c.lineWidth = 14; c.lineCap = 'round'; c.strokeStyle = INK; c.beginPath(); for (i = 0; i <= 20; i++) c.lineTo(x + Math.sin(i * 0.7) * i * 5, y0 + h * i / 20); c.stroke(); c.lineWidth = 7; c.strokeStyle = '#ffce1f'; c.stroke();
    for (i = 0; i < S.ps.length; i++) { p = S.ps[i]; if (p.out) continue; var k = Math.max(0, Math.min(1, (p.z - a) / (b - a))) * 20; y = y0 + h * k / 20; var X = x + Math.sin(k * 0.7) * k * 5; c.beginPath(); c.arc(X, y, 20, 0, 7); c.fillStyle = K.color(i); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.drawImage(K.faceCanvas(i), X - 18, y - 18, 36, 36); }
  }
  if (window.MotionTV) window.MotionTV.register('esqui', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('esqui', game); }); }
})();
