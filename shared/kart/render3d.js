// KART v2: o mundo em 3D de quadrinho (tinta preta), por cima do motor shared/motion/ink3d.js.
// O HUD, a contagem e o mapa continuam no render.js; aqui entram céu, pista, cenário, karts, itens e efeitos.
// Sem WebGL, devagar demais ou contexto perdido: o render.js volta sozinho para o desenho 2D. ES5.
(function () {
  'use strict';
  var SP = window.KartSprites, W = window.KartWorld, TAU = Math.PI * 2, INK = '#0f0f14', CREAM = '#fff1c9', YEL = '#ffd23f', COR = '#ff5e5b';
  var X0 = [1, 0, 0], Y0 = [0, 1, 0], Z0 = [0, 0, 1], HOOKS = ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage', 'clip'];
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mul(v, k) { return [v[0] * k, v[1] * k, v[2] * k]; }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function ok() { return !!(window.Ink3D && window.Ink3D.ok()); }

  // ---- peças: atalhos para montar os lotes -------------------------------------------------------------
  function egg(b, x, y, z, rx, ry, rz, c, o) { b.solid('mid', [x, y, z], [rx, 0, 0], [0, ry, 0], [0, 0, rz], c, o); }
  function fine(b, x, y, z, rx, ry, rz, c, o) { b.solid('ball', [x, y, z], [rx, 0, 0], [0, ry, 0], [0, 0, rz], c, o); }
  function box(b, x, y, z, w, h, d, c, o, yaw) { var s = Math.sin(yaw || 0), k = Math.cos(yaw || 0); b.solid('box', [x, y, z], [w * k, 0, -w * s], [0, h, 0], [d * s, 0, d * k], c, o); }
  function tube(b, p, q, r, c, o, m) {   // cilindro (ou cone: ponta em q) entre dois pontos
    var d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = norm(d), a = Math.abs(n[1]) > .9 ? X0 : Y0, x = norm(cross(a, n)), z = cross(x, n);
    b.solid(m || 'cyl', [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], mul(x, r), d, mul(z, r), c, o);
  }
  function cone(b, x, y, z, r, h, c, o) { tube(b, [x, y, z], [x, y + h, z], r, c, o, 'cone'); }
  function rect(b, T, X, Y, x, y, w, h, c, o) {   // retângulo chapado no plano (X, Y) que passa por T
    var p = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], i, q = []; for (i = 0; i < 4; i++) q.push(add(add(T, X, p[i][0]), Y, p[i][1])); b.face(q, c, o);
  }

  // ---- cenário -----------------------------------------------------------------------------------------
  var PROPS = {
    campo: [function (b, x, y, z, i, s) {
      var g = ['#4fae4a', '#2f8f57', '#8cc63f'][i];
      tube(b, [x, y - .3, z], [x, y + 2.6 * s, z], .38 * s, '#8a5a34');
      if (i === 1) { cone(b, x, y + 1.6 * s, z, 2.1 * s, 3.2 * s, g); cone(b, x, y + 3.3 * s, z, 1.6 * s, 3 * s, g); }
      else { egg(b, x, y + 4 * s, z, 2.2 * s, 1.9 * s, 2.2 * s, g); egg(b, x - 1.3 * s, y + 3.2 * s, z + .4, 1.4 * s, 1.2 * s, 1.4 * s, g); egg(b, x + 1.2 * s, y + 3.3 * s, z - .5, 1.4 * s, 1.3 * s, 1.4 * s, g); if (i === 2) { egg(b, x - 1, y + 4.4 * s, z - 1.8 * s, .3, .3, .3, COR); egg(b, x + 1.1, y + 3.7 * s, z - 1.9 * s, .3, .3, .3, COR); egg(b, x + .1, y + 4.9 * s, z + 1.8 * s, .3, .3, .3, COR); } }
    }, function (b, x, y, z, i, s) {
      var g = ['#3f9d4d', '#57b85a', '#2f8f57'][i];
      egg(b, x, y + .45, z, .95 * s, .8 * s, .95 * s, g); egg(b, x + .8 * s, y + .3, z + .3, .6 * s, .55 * s, .6 * s, g);
      egg(b, x - .3, y + 1.15 * s, z - .3, .17, .17, .17, [COR, YEL, '#ffffff'][i], { inkK: .7 }); egg(b, x + .4, y + 1.05 * s, z + .4, .17, .17, .17, [COR, YEL, '#ffffff'][i], { inkK: .7 });
    }],
    neon: [function (b, x, y, z, i, s) {
      var h = [11, 16, 21][i] * s, w = 6, c = ['#3a2f6b', '#2c3f78', '#4b2a66'][i], n = ['#ff4fa3', '#37e0ff', '#ffe14a'][i], f, r, k, yaw = (i * .4 + x) % 1.5, S = Math.sin(yaw), K = Math.cos(yaw), R = [K, 0, -S], F = [S, 0, K];
      box(b, x, y + h / 2 - .5, z, w, h + 1, w, c, { top: '#6d5fb0' }, yaw); box(b, x, y + h + .5, z, w * .5, 1, w * .5, c, { top: n }, yaw);
      for (f = 0; f < 4; f++) {
        var o = f % 2 ? F : R, q = f % 2 ? R : F, sg = f < 2 ? 1 : -1, T = add([x, y, z], q, sg * (w / 2 + .04));
        for (r = 0; r < h / 2.4 - 1; r++) for (k = 0; k < 3; k++) if ((r * 7 + k * 5 + f * 3 + i) % 4) rect(b, T, o, Y0, -2.3 + k * 1.7, 1.6 + r * 2.4, 1.1, 1.3, (r + k + f) % 5 ? '#ffe9a8' : n, { layer: 2 });
        rect(b, T, o, Y0, -w / 2, h - .7, w, .35, n, { layer: 3 });
      }
    }, function (b, x, y, z, i, s) { var n = ['#ff4fa3', '#37e0ff', '#ffe14a'][i]; tube(b, [x, y - .2, z], [x, y + 4.4, z], .12, '#5a5480'); egg(b, x, y + 4.7, z, .5, .5, .5, n, { flat: true }); box(b, x, y + .2, z, .7, .4, .7, '#5a5480'); }],
    neve: [function (b, x, y, z, i, s) {
      var g = ['#2f7d6b', '#3a8f78', '#28695f'][i], k; tube(b, [x, y - .3, z], [x, y + 1.3 * s, z], .34 * s, '#7a5238');
      for (k = 0; k < 3; k++) { cone(b, x, y + (1 + k * 1.5) * s, z, (2.1 - k * .5) * s, 2.3 * s, g); cone(b, x, y + (2.05 + k * 1.5) * s, z, (1.17 - k * .28) * s, 1.3 * s, '#ffffff'); }
    }, function (b, x, y, z, i, s) {
      if (i === 1) { egg(b, x, y + .6, z, .8, .75, .8, '#ffffff'); egg(b, x, y + 1.65, z, .56, .54, .56, '#ffffff'); tube(b, [x, y + 1.65, z + .5], [x, y + 1.6, z + 1.1], .12, '#ff8a3d', { inkK: .7 }, 'cone'); tube(b, [x, y + 1.65, z - .5], [x, y + 1.6, z - 1.1], .12, '#ff8a3d', { inkK: .7 }, 'cone'); tube(b, [x, y + 2.05, z], [x, y + 2.6, z], .34, '#3a3550'); tube(b, [x, y + 2.05, z], [x, y + 2.13, z], .55, '#3a3550'); }
      else { egg(b, x, y + .1, z, 1.3 * s, .7 * s, 1.1 * s, '#ffffff'); egg(b, x + 1, y + .05, z + .3, .8 * s, .5 * s, .8 * s, '#eaf6ff'); }
    }],
    praia: [function (b, x, y, z, i, s) {
      var k, a, l = (i - 1) * .9 + .3, p = [x, y - .3, z], q; for (k = 1; k <= 4; k++) { q = [x + l * k * k * .11, y + k * 1.45 * s, z]; tube(b, p, q, .34 - k * .03, k % 2 ? '#b98652' : '#a5733f'); p = q; }
      for (k = 0; k < 7; k++) { a = k / 7 * TAU + i; var d = [Math.cos(a), 0, Math.sin(a)], sd = [-d[2], 0, d[0]], t = norm([d[0], -.42, d[2]]); b.solid('mid', add(p, t, 1.55 * s), mul(t, 1.75 * s), mul(norm([d[0] * .42, 1, d[2] * .42]), .13), mul(sd, .48 * s), k % 2 ? '#3fa65a' : '#57bd5b'); }
      egg(b, p[0] + .3, p[1] - .25, p[2] + .25, .27, .27, .27, '#7a4f2d'); egg(b, p[0] - .25, p[1] - .28, p[2] + .2, .27, .27, .27, '#7a4f2d');
    }, function (b, x, y, z, i, s) {
      if (i === 0) { tube(b, [x, y, z], [x, y + 2.5, z], .07, '#ffffff'); cone(b, x, y + 2, z, 1.6, .9, COR); cone(b, x, y + 2.55, z, .62, .42, '#ffffff'); }
      else if (i === 1) { egg(b, x, y + .1, z, 1, .65, .8, '#b7a58c'); egg(b, x + .9, y, z + .4, .6, .45, .6, '#a08f78'); }
      else { fine(b, x, y + .5, z, .5, .5, .5, '#ffffff'); tube(b, [x - .47, y + .5, z], [x + .47, y + .5, z], .33, COR, { inkK: .7 }); }
    }],
    lava: [function (b, x, y, z, i, s) {
      var c = ['#6b4a55', '#7d5761', '#58404c'][i]; tube(b, [x, y - .5, z], [x + .4, y + [6, 4.4, 7.6][i] * s, z], 2.1 * s, c, null, 'cone'); tube(b, [x + 1.6, y - .5, z + .8], [x + 1.7, y + 3.2 * s, z + .8], 1.3 * s, c, null, 'cone'); egg(b, x - 1.7, y + .3, z - .5, 1.1, .9, 1, c);
      if (i === 2) cone(b, x + .36, y + 6.35 * s, z, .36 * s, 1.35 * s, '#ff8a3d', { flat: true });
    }, function (b, x, y, z, i, s) { var c = ['#7d5761', '#6b4a55', '#8d6a72'][i]; egg(b, x, y + .2, z, 1 * s, .7 * s, .9 * s, c); egg(b, x + .9, y + .05, z + .3, .55, .45, .55, c); }]
  };

  // ---- kart, piloto e objetos ----------------------------------------------------------------------------
  function model(K, parts) {
    var b = K.batch(), i, p; for (i = 0; i < parts.length; i++) { p = parts[i]; if (p.skip) continue; if (p.t === 'ball') fine(b, p.x, p.y, p.z, p.r, p.ry || p.r, p.rz || p.r, p.c, p.r < .2 ? { inkK: .6 } : null); else box(b, p.x, p.y, p.z, p.w, p.h, p.d, p.c, p.w < .25 ? { inkK: .7 } : null); }
    return b;
  }
  function kartModel(K, k) {
    var type = k.kart || 0, color = k.color || COR, parts = SP.kartParts(type, color).slice(4), b = model(K, parts.concat(SP.driverParts(k.driver || 0, color))), dark = SP.shade(color, -.25);
    tube(b, [-1.25, .62, -1.05], [1.25, .62, -1.05], .12, '#8b86a3'); tube(b, [-1.25, .62, 1.15], [1.25, .62, 1.15], .12, '#8b86a3');
    box(b, 0, .5, type === 2 ? 1.95 : type === 1 ? 2.2 : 2, 2.1, .3, .3, CREAM); box(b, 0, .55, -1.95, 1.9, .3, .3, dark);
    tube(b, [-.62, .85, -1.7], [-.62, .95, -2.35], .2, '#c9c4dc'); tube(b, [.62, .85, -1.7], [.62, .95, -2.35], .2, '#c9c4dc');
    b.solid('torus', [0, 2.02, .62], [.42, 0, 0], [0, .38, -.2], [0, .9, 1.6], '#3a3550');
    return b.done();
  }
  function wheelModel(K) { var b = K.batch(); tube(b, [-.27, 0, 0], [.27, 0, 0], .64, '#2e2940'); tube(b, [-.3, 0, 0], [.3, 0, 0], .34, '#f3efff', { inkK: .8 }); box(b, 0, 0, 0, .64, .5, .12, '#8b86a3', { inkK: .6 }); return b.done(); }
  function itemModel(K) {
    var b = K.batch(), i, o = { layer: 3 }; box(b, 0, 0, 0, 1.7, 1.7, 1.7, YEL, { top: '#ffe78a' });
    for (i = 0; i < 4; i++) { var a = i * Math.PI / 2, F = [Math.sin(a), 0, Math.cos(a)], X = [Math.cos(a), 0, -Math.sin(a)], T = mul(F, .87); rect(b, T, X, Y0, -.34, .3, .68, .2, INK, o); rect(b, T, X, Y0, .14, 0, .2, .5, INK, o); rect(b, T, X, Y0, -.34, .2, .2, .3, INK, o); rect(b, T, X, Y0, -.1, -.14, .44, .2, INK, o); rect(b, T, X, Y0, -.1, -.24, .2, .3, INK, o); rect(b, T, X, Y0, -.1, -.54, .2, .18, INK, o); }
    return b.done();
  }
  function objects(K) {
    var M = {}, b, i, a;
    b = K.batch(); tube(b, [0, .5, -.9], [0, .5, .6], .34, CREAM); tube(b, [0, .5, .6], [0, .5, 1.4], .36, COR, null, 'cone'); box(b, 0, .5, -.6, 1.5, .1, .55, COR); box(b, 0, .5, -.6, .1, 1.4, .55, COR); M.rocket = b.done();
    b = K.batch(); fine(b, 0, .75, 0, .75, .75, .75, '#3a3268'); tube(b, [0, 1.4, 0], [0, 1.7, 0], .25, '#8b86a3'); tube(b, [0, 1.65, 0], [.3, 2.05, 0], .07, CREAM); fine(b, .32, 2.15, 0, .2, .2, .2, YEL, { flat: true }); M.bomb = b.done();
    b = K.batch(); fine(b, 0, .35, 0, .8, .45, .8, COR); fine(b, 0, .75, 0, .3, .22, .3, YEL); for (i = 0; i < 8; i++) { a = i / 8 * TAU; tube(b, [Math.cos(a) * .7, .4, Math.sin(a) * .7], [Math.cos(a) * 1.15, .55, Math.sin(a) * 1.15], .16, '#3a3550', null, 'cone'); } M.mine = b.done();
    b = K.batch(); for (i = 0; i < 4; i++) { a = i / 4 * TAU; tube(b, [0, .75, 0], [Math.cos(a) * .55, .42, Math.sin(a) * .55], .22, YEL); tube(b, [Math.cos(a) * .5, .45, Math.sin(a) * .5], [Math.cos(a) * 1.05, .05, Math.sin(a) * 1.05], .2, YEL, null, 'cone'); } tube(b, [0, .7, 0], [.1, 1.3, 0], .2, YEL); fine(b, .1, 1.32, 0, .16, .12, .16, '#6b4a2a'); M.banana = b.done();
    b = K.batch(); tube(b, [0, .05, 0], [0, 1.35, 0], .6, COR); tube(b, [0, .5, 0], [0, .95, 0], .63, YEL); tube(b, [0, 1.35, 0], [0, 1.7, 0], .26, '#c9c4dc'); M.nitro = b.done();
    b = K.batch(); b.face(ring(1, 1, 16), '#2f2a4a', { layer: 24 }); M.oil = b.done();
    b = K.batch(); b.face(ring(1.55, 2.35, 18), '#120c28', { layer: 20 }); M.shadow = b.done();
    b = K.batch(); tube(b, [0, 0, 0], [0, 0, -1], .34, '#ff8a3d', { flat: true }, 'cone'); tube(b, [0, 0, .05], [0, 0, -.55], .22, '#fff6b0', { flat: true, ink: false }, 'cone'); M.flame = b.done();
    M.item = itemModel(K); M.wheel = wheelModel(K); return M;
  }
  function ring(rx, rz, n) { var p = [], i; for (i = 0; i < n; i++) p.push([Math.cos(i / n * TAU) * rx, 0, Math.sin(i / n * TAU) * rz]); return p; }

  // ---- céu: morros e nuvens de desenho, contorno a tinta ----------------------------------------------------
  function hills(theme) {
    var w = 2400, h = 260, cv = SP.make(w, h), c = cv.getContext('2d'), L = theme.mountains || ['#7aa7c7', '#5f93a8'], k, x, y;
    for (k = 0; k < 2; k++) {
      c.beginPath(); c.moveTo(-10, h + 10);
      for (x = -10; x <= w + 10; x += 4) {
        var a = x / w * TAU; if (theme.kind === 'neon') { var q = Math.floor(((x + w) % w) / (k ? 75 : 60)); y = h - 40 - (k ? 10 : 50) - ((q * 7919 + k * 31) % 97) * (k ? .9 : 1.25); }
        else if (theme.kind === 'neve' || theme.kind === 'lava') { var s = k ? 15 : 9, t = (x / w * s + 10) % 1, m = Math.floor((x / w * s + s) % s); y = h - 20 - (1 - Math.abs(t - .5) * 2) * (k ? 80 : 175) * (.65 + ((m * 37) % 10) / 28) - 10; }
        else y = h - (k ? 50 : 105) - Math.sin(a * (k ? 7 : 4) + k) * (k ? 18 : 42) - Math.sin(a * (k ? 13 : 9) + 2) * (k ? 11 : 24);
        c.lineTo(x, y);
      }
      c.lineTo(w + 10, h + 10); c.closePath(); c.fillStyle = typeof L === 'string' ? SP.shade(L, k ? -.12 : .05) : L[k % L.length]; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke();
    }
    return cv;
  }
  function puffs(night) {
    var w = 2400, h = 240, cv = SP.make(w, h), c = cv.getContext('2d'), i, j, k;
    if (night) { for (i = 0; i < 130; i++) { c.fillStyle = i % 4 ? '#ffffff' : '#ffe9a8'; j = i % 6 ? 1.6 : 3; c.fillRect(i * 197 % w, i * 61 % h, j, j); } c.fillStyle = CREAM; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.arc(w * .3, 80, 44, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#e3cf9a'; c.beginPath(); c.arc(w * .3 - 14, 70, 9, 0, TAU); c.arc(w * .3 + 16, 96, 7, 0, TAU); c.fill(); return cv; }
    for (i = 0; i < 9; i++) for (k = 0; k < 2; k++) {
      var x = 130 + i * 262 + (i * 71) % 60, y = 70 + (i * 53) % 110, s = .8 + (i * 37 % 10) / 14, P = [[-52, 10, 26], [-20, -10, 36], [22, -4, 32], [56, 12, 22], [0, 14, 30]];
      c.fillStyle = k ? '#ffffff' : INK; c.beginPath(); for (j = 0; j < 5; j++) { c.moveTo(x + P[j][0] * s, y + P[j][1] * s); c.arc(x + P[j][0] * s, y + P[j][1] * s, P[j][2] * s + (k ? 0 : 4), 0, TAU); } c.fill();
      if (k) { c.fillStyle = 'rgba(120,160,210,0.35)'; c.beginPath(); c.ellipse(x + 4, y + 30 * s, 62 * s, 9 * s, 0, 0, TAU); c.fill(); }
    }
    return cv;
  }

  // ---- o mundo ------------------------------------------------------------------------------------------
  function World(host) {
    var K = this.K = { ctx: host.ctx, W: 1280, H: 720, u: 1, time: 0, cam: { x: 0, y: 5, z: 0 }, focal: 700, R: X0, UP: Y0, F: Z0, look: function () {}, p: function () { return { x: 0, y: 0, s: 1, d: 1 }; }, color: function () { return COR; }, shade: SP.shade, faceCanvas: function () { return null; } };
    this.host = host; window.Ink3D.attach(K); this.models = {}; this.obj = objects(K); this.near = {}; this.poses = [];
  }
  World.prototype.lost = function () { return this.K.screen3.lost; };
  World.prototype.dispose = function () { var c = this.host.ctx, i; for (i = 0; i < HOOKS.length; i++) delete c[HOOKS[i]]; this.K.drop3(); };
  World.prototype.build = function (host) {
    var K = this.K, map = host.map, theme = host.theme, kind = theme.kind || 'campo', i, j, q, p, b;
    if (this.ground) { this.ground.free(); this.scene.free(); this.blocks.free(); } for (i in this.models) this.models[i].free(); this.models = {}; this.near = {};
    this.map = map; this.theme = theme; this.hills = hills(theme); this.puffs = puffs(theme.night); K.fog = theme.horizon;
    var race = host.mode === 'race', layers = {}, count = 0; b = this.ground = K.batch();
    for (i = 0; i < host.ground.length; i++) {
      q = host.ground[i]; if (q.solid) continue; p = []; for (j = 0; j < q.n; j++) { var t = (j + 1) % q.n; p.push([q.p[t * 3], q.p[t * 3 + 1], q.p[t * 3 + 2]]); }
      if (layers[q.c] === undefined) layers[q.c] = Math.min(12, ++count); b.face(p, q.c, { layer: layers[q.c] });
    }
    if (race) for (i = 0; i < 192; i++) for (j = 0; j < 4; j++) { var off = [-9.6, -8, 8, 9.6][j], a0 = map.point(i / 192, off - .09), a1 = map.point(i / 192, off + .09), b1 = map.point((i + 1) / 192, off + .09), b0 = map.point((i + 1) / 192, off - .09); b.face([[a0.x, a0.y, a0.z], [a1.x, a1.y, a1.z], [b1.x, b1.y, b1.z], [b0.x, b0.y, b0.z]], INK, { layer: 14 }); }
    b.done();
    b = this.scene = K.batch(); var set = PROPS[kind] || PROPS.campo;
    for (i = 0; i < host.props.length; i++) {
      p = host.props[i]; var big = host.trees.indexOf(p.spr), small = host.bushes.indexOf(p.spr), s = .85 + ((i * 37) % 11) / 22;
      if (big >= 0) set[0](b, p.x, p.y, p.z, big, s); else if (small >= 0) set[1](b, p.x, p.y, p.z, small, s);
    }
    if (race) this.arch(b);
    b.done();
    b = this.blocks = K.batch(); var top = theme.wall ? theme.wall[0] : '#f2eeff', side = theme.wall ? theme.wall[1] : '#c8c0ea';
    for (i = 0; i < map.barriers.length; i++) { p = map.barriers[i]; box(b, p.x, (p.y || 0) + p.height / 2, p.z, p.width, p.height, p.depth, side, { top: top }); }
    for (i = 0; i < map.platforms.length; i++) { p = map.platforms[i]; box(b, p.x, p.y / 2, p.z, p.width, p.y, p.depth, '#b97d48', { top: '#e0aa70' }); }
    for (i = 0; i < map.ramps.length; i++) {
      p = map.ramps[i]; var S = Math.sin(p.heading), C = Math.cos(p.heading), w = p.width / 2, l = p.length / 2, pt = function (x, z, y) { return [p.x + x * C + z * S, p.y + y, p.z - x * S + z * C]; };
      b.hexa([pt(-w, -l, -.3), pt(w, -l, -.3), pt(w, l, -.3), pt(-w, l, -.3), pt(-w, -l, .02), pt(w, -l, .02), pt(w, l, p.height), pt(-w, l, p.height)], '#b97d48', { top: '#e0aa70' });
      for (j = 0; j < 3; j++) { var z0 = -l * .8 + j * l * .55, h = function (z) { return .05 + (z + l) / (2 * l) * p.height; }, d = l * .3; b.face([pt(0, z0 + d, h(z0 + d)), pt(w * .6, z0, h(z0)), pt(w * .6, z0 + d, h(z0 + d)), pt(0, z0 + d * 2, h(z0 + d * 2))], '#4fc3f7', { layer: 16 }); b.face([pt(0, z0 + d, h(z0 + d)), pt(-w * .6, z0, h(z0)), pt(-w * .6, z0 + d, h(z0 + d)), pt(0, z0 + d * 2, h(z0 + d * 2))], '#4fc3f7', { layer: 16 }); }
    }
    b.done();
  };
  World.prototype.arch = function (b) {   // pórtico da largada: postes listrados e faixa quadriculada
    var a = this.map.point(0, -10.8), c = this.map.point(0, 10.8), i, j, s, A = [a.x, a.y, a.z], C = [c.x, c.y, c.z], d = [(C[0] - A[0]) / 21.6, (C[1] - A[1]) / 21.6, (C[2] - A[2]) / 21.6], n = norm(cross(d, Y0)), yaw = Math.atan2(n[0], n[2]);
    for (i = 0; i < 2; i++) { s = i ? C : A; for (j = 0; j < 6; j++) tube(b, [s[0], s[1] + j * 2 - .2, s[2]], [s[0], s[1] + j * 2 + 2, s[2]], .5, j % 2 ? CREAM : COR); fine(b, s[0], s[1] + 12.4, s[2], .8, .8, .8, YEL); box(b, s[0], s[1] + .3, s[2], 1.7, .8, 1.7, '#5a5480', null, yaw); }
    box(b, (A[0] + C[0]) / 2, (A[1] + C[1]) / 2 + 10.6, (A[2] + C[2]) / 2, 21.6, 2.4, .5, CREAM, null, yaw);
    for (s = -1; s < 2; s += 2) for (i = 0; i < 18; i++) for (j = 0; j < 2; j++) if ((i + j) % 2) rect(b, add(add(A, n, s * .28), Y0, 9.5), d, Y0, i * 1.2, j * 1.1, 1.2, 1.1, INK, { layer: 3 });
  };
  // Muro no meio do caminho entre a câmera e o próprio kart: some, para ninguém pilotar sem se ver.
  World.prototype.hidden = function (c, o) {
    var i, L = [this.map.barriers, this.map.platforms], k, b, dx = o.x - c.x, dz = o.z - c.z, t, s, lo, hi, u, v;
    for (k = 0; k < 2; k++) for (i = 0; i < L[k].length; i++) {
      b = L[k][i]; lo = 0; hi = .93;
      for (s = 0; s < 2; s++) { var P = s ? c.z : c.x, D = s ? dz : dx, M = s ? b.z : b.x, H = (s ? b.depth : b.width) / 2 + .5; if (Math.abs(D) < 1e-4) { if (Math.abs(P - M) > H) hi = -1; continue; } u = (M - H - P) / D; v = (M + H - P) / D; if (u > v) { t = u; u = v; v = t; } lo = Math.max(lo, u); hi = Math.min(hi, v); }
      if (lo < hi && c.y + (o.y + 1.2 - c.y) * hi < (k ? b.y : (b.y || 0) + b.height) + .2) return true;
    }
    for (i = 0; i < this.map.ramps.length; i++) {
      b = this.map.ramps[i]; s = Math.sin(b.heading); u = Math.cos(b.heading);
      for (t = .1; t < .92; t += .08) {
        lo = c.x + dx * t - b.x; hi = c.z + dz * t - b.z; v = lo * s + hi * u;
        if (Math.abs(lo * u - hi * s) < b.width / 2 && Math.abs(v) < b.length / 2 && c.y + (o.y + 1.2 - c.y) * t < b.y + (v + b.length / 2) / b.length * b.height) return true;
      }
    }
    return false;
  };
  World.prototype.begin = function (w, h, karts, time) {
    var K = this.K, i, o, k, p, g, e; K.W = w; K.H = h; K.time = time; K.begin3(); this.poses.length = 0;
    for (i = 0; i < karts.length; i++) {   // pose do kart: inclina com o chão, tomba na curva
      o = karts[i]; k = o.k; var S = Math.sin(o.heading), C = Math.cos(o.heading); g = W.ground(o.x, o.z, this.map.id, o.y + .5); p = this.poses[i] = { k: k, o: o, ground: g, pitch: 0 };
      if (o.y - g < .4) { e = W.ground(o.x + S * 1.3, o.z + C * 1.3, this.map.id, o.y + 1) - W.ground(o.x - S * 1.3, o.z - C * 1.3, this.map.id, o.y + 1); p.pitch = clamp(e / 2.6, -.5, .5); }
      var old = this.near['k' + k.pid]; this.near['k' + k.pid] = p.pitch = old === undefined ? p.pitch : old + (p.pitch - old) * .25;
    }
  };
  World.prototype.sky = function (vw, vh, hy, h) {
    var c = this.host.ctx, s = vw / 1100, w = this.hills.width * s, x = -((h / TAU) * w * 2) % w, y = hy - this.hills.height * s + 6 * s; if (x > 0) x -= w;
    c.imageSmoothingEnabled = true; var x2 = -((h / TAU) * w + this.host.time * 9 * s) % w; if (x2 > 0) x2 -= w;
    c.drawImage(this.puffs, x2, hy - 400 * s, w, this.puffs.height * s); c.drawImage(this.puffs, x2 + w, hy - 400 * s, w, this.puffs.height * s);
    c.drawImage(this.hills, x, y, w, this.hills.height * s); c.drawImage(this.hills, x + w, y, w, this.hills.height * s); c.imageSmoothingEnabled = false;
  };
  World.prototype.view = function (v, rx, ry, vw, vh, cam, f, cx, hy, karts, snap) {
    var K = this.K, host = this.host, M = this.obj, i, j, s = Math.sin(cam.h), c = Math.cos(cam.h), world = snap ? snap.world : null, time = host.time, FW = K.W, FH = K.H;
    K.W = vw; K.H = vh; K.view3(rx, ry, vw, vh); K.focal = f; K.cam = K.eye = { x: cam.x, y: cam.y, z: cam.z }; K.F = [s, 0, c]; K.R = [c, 0, -s]; K.UP = Y0; K.sx = cx - vw / 2; K.sy = hy - vh / 2; K.sync3();
    var own = v.attract ? null : v.target, hide = own && this.hidden(cam, own) ? 9.5 : 0, n = this.near[v.id] || 0; n = this.near[v.id] = n + (hide - n) * .2;
    K.drawBatch(this.ground); K.drawBatch(this.scene, { near: 5 }); K.drawBatch(this.blocks, n > .3 ? { near: n, noHull: 1 } : null);
    var put = function (b, x, y, z, yaw, k, o) { var S = Math.sin(yaw) * k, C = Math.cos(yaw) * k; o = o || {}; o.T = [x, y, z]; o.X = [C, 0, -S]; o.Y = [0, k, 0]; o.Z = [S, 0, C]; K.drawBatch(b, o); };
    var pk = this.map.pickups; for (i = 0; i < pk.length; i++) { if (world && world.pickups[i] && world.pickups[i].cooldown > 0) continue; if (this.out(pk[i], cam, s, c, 120)) continue; put(M.item, pk[i].x, pk[i].y + 1.35 + Math.sin(time * 2.2 + i) * .25, pk[i].z, time * 1.3 + i, 1); }
    var P = this.poses, p, o, k, yaw, late = [];
    for (i = 0; i < P.length; i++) {
      p = P[i]; o = p.o; k = p.k; if (k.respawn > 0 || this.out(o, cam, s, c, 170)) continue;
      var mine = own && own.k.pid === k.pid, drift = k.driftDir || 0, key = k.driver + ':' + k.kart + ':' + k.color, B = this.models[key] || (this.models[key] = kartModel(K, k));
      yaw = o.heading + drift * .45; var S = Math.sin(yaw), C = Math.cos(yaw), pc = Math.cos(p.pitch), ps = Math.sin(p.pitch), Z = [S * pc, ps, C * pc], R = [C, 0, -S], U = cross(Z, R), roll = clamp(o.turn * .06, -.22, .22) * (mine ? 1 : .5) + drift * .08, cr = Math.cos(roll), sr = Math.sin(roll), X = add(mul(R, cr), U, sr), Y = add(mul(U, cr), R, -sr), g = k.boost > 0 ? 1.04 : 1, y = o.y + ((k.speed || 0) > 3 ? Math.sin(time * 18 + i * 2) * .035 : 0), T = [o.x, y, o.z];
      var air = clamp(1 - (o.y - p.ground) / 9, .35, 1); K.drawBatch(M.shadow, { T: [o.x, p.ground + .03, o.z], X: mul(R, air), Y: U, Z: mul(Z, air), alpha: .34 });
      X = mul(X, g); Y = mul(Y, g); Z = mul(Z, g); var nr = mine ? 0 : 4.5; K.drawBatch(B, { T: T, X: X, Y: Y, Z: Z, near: nr });
      var spin = (this.near['w' + k.pid] = ((this.near['w' + k.pid] || 0) + (k.speed || 0) * .016 / .62 / Math.max(1, host.viewCount || 1)) % TAU), a = Math.cos(spin), e = Math.sin(spin);
      for (j = 0; j < 4; j++) { var q = add(add(add(T, X, j % 2 ? 1.28 : -1.28), Y, .63), Z, j > 1 ? 1.15 : -1.05), t = j > 1 ? clamp(o.turn * .35 + drift * -.4, -.6, .6) : 0, xx = add(mul(X, Math.cos(t)), Z, -Math.sin(t)), zz = add(mul(Z, Math.cos(t)), X, Math.sin(t)); K.drawBatch(M.wheel, { T: q, X: xx, Y: add(mul(Y, a), zz, -e), Z: add(mul(zz, a), Y, e), near: nr }); }
      if (k.boost > 0) for (j = -1; j < 2; j += 2) { var fl = 1.1 + Math.random() * .9; K.drawBatch(M.flame, { T: add(add(add(T, X, j * .62), Y, .95), Z, -2.35), X: X, Y: Y, Z: mul(Z, fl) }); }
      if (k.shield > 0) late.push([o.x, o.y + 1.4, o.z]);
    }
    if (world) for (i = 0; i < world.projectiles.length && i < 48; i++) {
      var j2 = world.projectiles[i], m = j2.type; if (this.out(j2, cam, s, c, 150)) continue;
      if (m === 'oil') put(M.oil, j2.x, j2.y - .5, j2.z, 0, 1.4); else if (m === 'mine') put(M.mine, j2.x, j2.y - .5, j2.z, time * 2, 1);
      else if (m === 'banana' || m === 'nitro' || m === 'bomb') put(M[m], j2.x, j2.y - .5, j2.z, time * 1.5 + i, m === 'bomb' ? 1 + Math.sin(time * 14) * .06 : 1);
      else put(M.rocket, j2.x, j2.y - .5, j2.z, Math.atan2(j2.vx, j2.vz), m === 'rapid' ? .7 : 1.1);
    }
    var parts = host.particles.items;
    for (i = 0; i < parts.length; i++) {
      var pp = parts[i]; if (pp.life <= 0 || this.out(pp, cam, s, c, 90)) continue; var l = pp.life / pp.max, r = pp.size * (1 + pp.grow * (1 - l)) * (pp.star ? .62 : .5); if (r < .03) continue;
      K.solid(pp.star ? 'box' : 'ball', [pp.x, pp.y, pp.z], pp.star ? [r * Math.cos(i + time * 6), r * Math.sin(i + time * 6), 0] : [r, 0, 0], pp.star ? [-r * Math.sin(i + time * 6), r * Math.cos(i + time * 6), 0] : [0, r, 0], [0, 0, r], pp.col, { flat: !pp.star, ink: pp.star || pp.grow > 0, edge: false, alpha: Math.min(1, l * 2.4), inkK: .7 });
    }
    for (i = 0; i < late.length; i++) { K.solid('ball', late[i], [2.25, 0, 0], [0, 2.25, 0], [0, 0, 2.25], '#58c8f5', { alpha: .32, flat: true, edge: false }); }
    K.view3(); K.end3(); K.W = FW; K.H = FH; K.sx = K.sy = 0;
  };
  World.prototype.out = function (o, cam, s, c, far) { var x = o.x - cam.x, z = o.z - cam.z, d = x * s + z * c; return d < -3 || d > far || Math.abs(x * c - z * s) > d * 1.15 + 6; };
  window.KartRender3D = { ok: ok, World: World };
})();
