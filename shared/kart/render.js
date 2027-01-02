'use strict';
// Renderizador 2.5D do KART em Canvas 2D: pista, cenário, karts, partículas e HUD, no espírito dos
// jogos de corrida de console dos anos 90. Recebe o estado do jogo e só desenha; não conhece regra.
//
//   estado do jogo → simulação (servidor) → projeção 2.5D (aqui) → Canvas 2D
//
// Roda na TV — inclusive a antiga (Chrome 47) — por isso fica em ES5, sem WebGL e sem alocar
// dentro do laço de quadro (as listas e vetores abaixo são reaproveitados).
(function () {
  var W = window.KartWorld, SP = window.KartSprites;
  var INK = '#1b1035', CREAM = '#fff1c9', YEL = '#ffd23f', COR = '#ff5e5b', MINT = '#45e0a5', SKY = '#4fc3f7', GRAPE = '#7c5cff', LILAC = '#c9b8ff';
  // Cores e fontes do HUD (visual "fliperama de papel", as mesmas de shared/ui.css e shared/kart/tv.css).
  var HINK = '#0f0f14', PAPER = '#f1f0ea', WHITE = '#ffffff', SUNK = '#e4e2d9', MUTED = '#55555e', HYEL = '#ffce1f', HRED = '#f0443a', HGRN = '#35d07f', HBLU = '#3db4f2', HPNK = '#ff7ab8';
  var PIX = '"Pixelify Sans",monospace', MONO = '"JetBrains Mono",monospace', DISP = 'Archivo,"Arial Black",sans-serif';
  var ITEM_NAMES = { rocket: 'FOGUETE', bomb: 'BOMBA', oil: 'ÓLEO', banana: 'BANANA', nitro: 'NITRO', clock: 'RELÓGIO', shield: 'ESCUDO', boost: 'TURBO', rapid: 'RAJADA', mine: 'MINA' };
  var ITEM_MARKS = { rocket: '▲', bomb: '●', oil: '◆', banana: '◒', nitro: 'N', clock: '◷', shield: '◇', boost: '≫', rapid: '»', mine: '✹' };
  var SPARKS = [[YEL, COR], [SKY, '#ffffff'], ['#ff7ac0', '#ffffff']];
  var NEAR = 1.5, FAR = 170, TAU = Math.PI * 2, BASE_RES = 960;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function upper(s) { return String(s == null ? '' : s).toUpperCase(); }
  // ---- quadros do servidor (20 Hz) interpolados 75 ms atrás do mais novo -------------------------
  function SnapshotBuffer() { this.samples = []; }
  SnapshotBuffer.prototype.push = function (world) {
    if (!world || (this.samples.length && this.samples[this.samples.length - 1].world === world)) return;
    this.samples.push({ at: performance.now(), world: world }); if (this.samples.length > 6) this.samples.shift();
  };
  SnapshotBuffer.prototype.read = function (now) {
    if (!this.samples.length) return null;
    var t = now - 75, a = this.samples[0], b = a, i, s;
    for (i = 0; i < this.samples.length; i++) { s = this.samples[i]; if (s.at <= t) a = s; if (s.at >= t) { b = s; break; } b = s; }
    var f = clamp((t - a.at) / Math.max(1, b.at - a.at), 0, 1), out = { world: b.world, karts: [] };
    for (i = 0; i < b.world.karts.length; i++) {
      var k = b.world.karts[i], old = null, j;
      for (j = 0; j < a.world.karts.length; j++) if (a.world.karts[j].pid === k.pid) { old = a.world.karts[j]; break; }
      if (!old || Math.hypot(k.x - old.x, k.z - old.z) > 20) { out.karts.push({ k: k, x: k.x, y: k.y, z: k.z, heading: k.heading, turn: 0 }); continue; }
      var turn = angle(k.heading - old.heading);
      out.karts.push({ k: k, x: lerp(old.x, k.x, f), y: lerp(old.y, k.y, f), z: lerp(old.z, k.z, f), heading: old.heading + turn * f, turn: turn * 20 });
    }
    return out;
  };
  // ---- câmera por jogador ---------------------------------------------------------------------------
  function Camera() { this.x = 0; this.y = 5; this.z = 0; this.h = 0; this.zoom = 1; this.fresh = true; this.shake = 0; }
  Camera.prototype.follow = function (t, dt, boost) {
    var s = Math.sin(t.heading), c = Math.cos(t.heading), drift = t.k && t.k.driftDir ? t.k.driftDir : 0;
    var tx = t.x - s * 12, tz = t.z - c * 12, ty = t.y + 3.9, th = t.heading + drift * .22, zoom = boost ? .9 : 1;
    if (this.fresh || Math.hypot(tx - this.x, tz - this.z) > 40) { this.x = tx; this.y = ty; this.z = tz; this.h = th; this.zoom = zoom; this.fresh = false; return; }
    var k = 1 - Math.exp(-dt * 28), kh = 1 - Math.exp(-dt * 7);
    this.x = lerp(this.x, tx, k); this.z = lerp(this.z, tz, k); this.y = lerp(this.y, ty, 1 - Math.exp(-dt * 5));
    this.h += angle(th - this.h) * kh; this.zoom = lerp(this.zoom, zoom, 1 - Math.exp(-dt * 4));
    this.shake = Math.max(0, this.shake - dt);
  };
  // ---- partículas: pool fixo, quadradinhos e estrelas ------------------------------------------------
  function Particles(n) { this.items = []; this.cursor = 0; for (var i = 0; i < n; i++) this.items.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, size: 1, grow: 0, col: '#fff', star: false }); }
  Particles.prototype.emit = function (x, y, z, o) {
    var p = null, i, c;
    for (i = 0; i < this.items.length; i++) { c = this.items[(this.cursor + i) % this.items.length]; if (c.life <= 0) { p = c; this.cursor = (this.cursor + i + 1) % this.items.length; break; } }
    if (!p) { p = this.items[this.cursor]; this.cursor = (this.cursor + 1) % this.items.length; }
    p.x = x; p.y = y; p.z = z; p.life = p.max = o.life || .5; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0; p.g = o.g || 0; p.size = o.size || .5; p.grow = o.grow || 0; p.col = o.col || '#fff'; p.star = !!o.star;
  };
  Particles.prototype.burst = function (x, y, z, n, o) { for (var i = 0; i < n; i++) { var a = Math.random() * TAU, sp = (o.speed || 6) * (.4 + Math.random() * .6); this.emit(x, y, z, { life: o.life, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: (o.up || 4) * (.5 + Math.random()), g: o.g, size: (o.size || .5) * (.7 + Math.random() * .6), grow: o.grow, col: o.cols ? o.cols[i % o.cols.length] : o.col, star: o.star }); } };
  Particles.prototype.update = function (dt) { for (var i = 0; i < this.items.length; i++) { var p = this.items[i]; if (p.life <= 0) continue; p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } };
  // ---- o renderizador ---------------------------------------------------------------------------------
  function Renderer(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.buffer = new SnapshotBuffer(); this.cams = {}; this.alive = true;
    this.time = 0; this.last = performance.now(); this.res = BASE_RES; this.cost = 0; this.frames = 0; this.g = null; this.mode = null; this.matchId = null;
    this.particles = new Particles(160); this.seen = {}; this.seenCount = 0; this.kartSprites = {}; this.prev = {}; this.flash = {}; this.attract = 0;
    this.items = []; this.itemCount = 0; this.order = []; this.groundOrder = []; this.scratch = new Float64Array(64); this.clipA = new Float64Array(64); this.clipB = new Float64Array(64);
    this.star = SP.star(); this.checker = SP.checker(); this.itembox = SP.itembox(); this.rocket = SP.rocket(); this.bomb = SP.bomb(); this.mine = SP.mine(); this.banana = SP.banana(); this.nitro = SP.nitro(); this.coin = SP.coin(); this.spring = SP.spring(); this.actorSprites = {}; this.pole = SP.pole();
    this.sceneries = {}; this.gradients = {}; this.track = null; this.posFlash = {};
    var self = this; this.loop = function (now) { self.animate(now); }; this.raf = requestAnimationFrame(this.loop);
    this.compare = function (a, b) { return self.items[b].z - self.items[a].z; };
    this.compareGround = function (a, b) { return self.ground[b].zc - self.ground[a].zc; };
  }
  Renderer.prototype.dispose = function () { this.alive = false; cancelAnimationFrame(this.raf); };
  Renderer.prototype.update = function (g) { if (!g) return; if (g.matchId !== this.matchId || g.mode !== this.mode || (g.track || null) !== this.track) this.build(g); this.g = g; if (g.world) this.buffer.push(g.world); };
  // ---- montagem do mundo (uma vez por partida): polígonos de chão, cenário e listas fixas -------------
  Renderer.prototype.poly = function (pts, color, alt) {
    var n = pts.length / 3, cx = 0, cy = 0, cz = 0, i, r = 0;
    for (i = 0; i < n; i++) { cx += pts[i * 3]; cy += pts[i * 3 + 1]; cz += pts[i * 3 + 2]; }
    cx /= n; cy /= n; cz /= n;
    for (i = 0; i < n; i++) r = Math.max(r, Math.hypot(pts[i * 3] - cx, pts[i * 3 + 2] - cz));
    return { p: pts, n: n, c: color, alt: alt || null, cx: cx, cy: cy, cz: cz, r: r, zc: 0, seam: true };
  };
  Renderer.prototype.quad = function (a, b, c, d, color, alt) { return this.poly([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], color, alt); };
  Renderer.prototype.build = function (g) {
    var map = W.map(g.track || g.mode), race = g.mode === 'race', theme = map.theme, kind = theme.kind || 'campo', r = rng(race ? 11 : 23), i, j, p;
    this.mode = g.mode; this.matchId = g.matchId; this.track = g.track || null; this.posFlash = {};
    if (!this.sceneries[kind]) this.sceneries[kind] = SP.scenery(kind);
    this.trees = this.sceneries[kind].trees; this.bushes = this.sceneries[kind].bushes; this.map = map; this.theme = theme; this.buffer = new SnapshotBuffer(); this.cams = {}; this.seen = {}; this.seenCount = 0; this.prev = {}; this.flash = {}; this.gradients = {};
    this.ground = []; this.walls = []; this.props = []; this.fog = {}; this.banner = null;
    this.panorama = SP.panorama(theme, 1024, 150); this.cloudLayer = SP.clouds(1024, 110, theme.night);
    var ground = this.ground, walls = this.walls, props = this.props, self = this;
    function box(x, y, z, w, h, d, top, side) {   // caixa: tampa (chão) + quatro lados (verticais, escolhidos por quadro)
      var hw = w / 2, hd = d / 2;
      var lid = self.poly([x - hw, y + h, z - hd, x + hw, y + h, z - hd, x + hw, y + h, z + hd, x - hw, y + h, z + hd], top); ground.push(lid);
      walls.push({ p: self.poly([x - hw, y, z - hd, x + hw, y, z - hd, x + hw, y + h, z - hd, x - hw, y + h, z - hd], side), nx: 0, nz: -1 });
      walls.push({ p: self.poly([x + hw, y, z + hd, x - hw, y, z + hd, x - hw, y + h, z + hd, x + hw, y + h, z + hd], side), nx: 0, nz: 1 });
      walls.push({ p: self.poly([x - hw, y, z + hd, x - hw, y, z - hd, x - hw, y + h, z - hd, x - hw, y + h, z + hd], side), nx: -1, nz: 0 });
      walls.push({ p: self.poly([x + hw, y, z - hd, x + hw, y, z + hd, x + hw, y + h, z + hd, x + hw, y + h, z - hd], side), nx: 1, nz: 0 });
    }
    if (race) {
      // Até onde vai o chão de cada lado: 120, ou o meio do caminho até o outro trecho da pista (mesma altura dos dois lados).
      var edges = [[], []];
      for (j = 0; j < 2; j++) for (i = 0; i < 96; i++) {
        var reach = 12, edge = 120, own = map.point(i / 96), gap, near = null;
        for (; reach < 90; reach += 3) { p = map.point(i / 96, (j ? 1 : -1) * reach); near = map.nearest(p.x, p.z); gap = Math.abs(near.index - i); gap = Math.min(gap, 96 - gap); if (gap > 3) { edge = reach; break; } }
        p = map.point(i / 96, (j ? 1 : -1) * edge); p.far = edge === 120; if (!p.far) p.y = (own.y + near.y) / 2; edges[j].push(p);
      }
      for (i = 0; i < 96; i++) {
        var t0 = i / 96, t1 = (i + 1) / 96, alt = i % 2;
        // faixas de grama (largas, alternadas: é o que dá sensação de velocidade), asfalto, zebras e a linha do meio
        for (j = 0; j < 2; j++) {
          var sd = j ? 1 : -1, e0 = edges[j][i], e1 = edges[j][(i + 1) % 96], in0 = map.point(t0, sd * 9.6), in1 = map.point(t1, sd * 9.6);
          if (theme.sea && e0.far && e1.far) {   // praia: areia até a água, e o mar do lado de fora
            var s0 = map.point(t0, sd * 24), s1 = map.point(t1, sd * 24), f0 = map.point(t0, sd * 26), f1 = map.point(t1, sd * 26); s0.y -= .5; s1.y -= .5; f0.y -= .6; f1.y -= .6;
            ground.push(this.quad(in0, s0, s1, in1, theme.grass[alt])); ground.push(this.quad(s0, f0, f1, s1, '#ffffff')); ground.push(this.quad(f0, e0, e1, f1, theme.far[alt]));
          } else ground.push(this.quad(in0, e0, e1, in1, theme.sea ? theme.grass[alt] : theme.far[alt]));
        }
        ground.push(this.quad(map.point(t0, -8), map.point(t0, 8), map.point(t1, 8), map.point(t1, -8), theme.road[alt]));
        ground.push(this.quad(map.point(t0, -9.6), map.point(t0, -8), map.point(t1, -8), map.point(t1, -9.6), theme.rumble[alt]));
        ground.push(this.quad(map.point(t0, 8), map.point(t0, 9.6), map.point(t1, 9.6), map.point(t1, 8), theme.rumble[alt]));
        if (alt === 0 && i > 1) ground.push(this.quad(map.point(t0 + .002, -.22), map.point(t0 + .002, .22), map.point(t1 - .002, .22), map.point(t1 - .002, -.22), theme.line));
      }
      for (i = 0; i < 8; i++) ground.push(this.quad(map.point(0, -8 + i * 2), map.point(0, -6 + i * 2), map.point(.005, -6 + i * 2), map.point(.005, -8 + i * 2), i % 2 ? CREAM : INK));
      for (i = 0; i < 8; i++) ground.push(this.quad(map.point(.005, -8 + i * 2), map.point(.005, -6 + i * 2), map.point(.01, -6 + i * 2), map.point(.01, -8 + i * 2), i % 2 ? INK : CREAM));
      var g0 = map.point(0, -10.6), g1 = map.point(0, 10.6);
      props.push({ spr: this.pole, x: g0.x, y: g0.y, z: g0.z, f: 0 }, { spr: this.pole, x: g1.x, y: g1.y, z: g1.z, f: 0 });
      this.banner = this.poly([g0.x, g0.y + 10.4, g0.z, g1.x, g1.y + 10.4, g1.z, g1.x, g1.y + 12, g1.z, g0.x, g0.y + 12, g0.z], 'checker');
      // Cenário: nunca em cima de outro trecho da pista, nem dentro do mar.
      var amount = kind === 'neon' ? 84 : 118;
      for (i = 0; i < amount; i++) { var side = r() > .5 ? 1 : -1, tp = r(), off = side * (kind === 'neon' ? 19 + r() * 24 : 14 + r() * 26); if (theme.sea && off * side > 21) off = side * (14 + r() * 7); if (off * side > 33 && r() < .5) continue; p = map.point(tp, off); near = map.nearest(p.x, p.z); if (near.distance < (kind === 'neon' ? 16 : 12.8)) continue; props.push({ spr: this.trees[i % 3], x: p.x, y: near.y, z: p.z, f: 0 }); }
      for (i = 0; i < 64; i++) { p = map.point(i / 64 + r() * .006, (i % 2 ? 1 : -1) * (11.2 + r() * .8)); if (map.nearest(p.x, p.z).distance < 10.5) continue; props.push({ spr: this.bushes[i % 3], x: p.x, y: p.y, z: p.z, f: 0 }); }
      for (i = 0; i < map.shortcuts.length; i++) { var sc = map.shortcuts[i], sy = map.nearest(sc.x, sc.z).y + .05; ground.push(this.poly([sc.x - sc.width / 2, sy, sc.z - sc.depth / 2, sc.x + sc.width / 2, sy, sc.z - sc.depth / 2, sc.x + sc.width / 2, sy, sc.z + sc.depth / 2, sc.x - sc.width / 2, sy, sc.z + sc.depth / 2], theme.dirt || '#e8cf8f')); }
    } else {
      var ts = map.width / 11, th = ts / 2, tile = function (y, col) { ground.push(self.poly([i * ts - th, y, j * ts - th, i * ts + th, y, j * ts - th, i * ts + th, y, j * ts + th, i * ts - th, y, j * ts + th], col)); };
      for (i = -5; i <= 5; i++) for (j = -5; j <= 5; j++) tile(0, theme.road[(i + j) & 1]);
      for (i = -12; i <= 12; i++) for (j = -12; j <= 12; j++) { if (Math.abs(i) <= 5 && Math.abs(j) <= 5) continue; if (Math.abs(i) > 5 && Math.abs(j) > 5 && (i + j) & 1) continue; tile(-.02, theme.far[(i + j) & 1]); }
      for (i = 0; i < map.barriers.length; i++) { var b = map.barriers[i], along = b.width >= b.depth, span = along ? b.width : b.depth, pieces = Math.max(1, Math.round(span / 10)), piece = span / pieces;
        for (j = 0; j < pieces; j++) { var off = -span / 2 + piece * (j + .5); box(along ? b.x + off : b.x, b.y || 0, along ? b.z : b.z + off, along ? piece : b.width, b.height, along ? b.depth : piece, theme.wall ? theme.wall[0] : '#f2eeff', theme.wall ? theme.wall[1] : '#d8d2f2'); } }
      for (i = 0; i < map.hazards.length; i++) { var h = map.hazards[i], pts = [], pts2 = []; for (j = 0; j < 14; j++) { var a = j / 14 * TAU; pts.push(h.x + Math.cos(a) * (h.radius + .8), .03, h.z + Math.sin(a) * (h.radius + .8)); pts2.push(h.x + Math.cos(a) * h.radius, .04, h.z + Math.sin(a) * h.radius); } ground.push(this.poly(pts, '#5b4a7a')); ground.push(this.poly(pts2, '#ff7a3d', '#ffb347')); }
      for (i = 0; i < 40; i++) { var an = r() * TAU, dd = 64 + r() * 40; props.push({ spr: this.trees[i % 3], x: Math.sin(an) * dd, y: 0, z: Math.cos(an) * dd, f: 0 }); }
      for (i = 0; i < 24; i++) { var an2 = r() * TAU, d2 = 60 + r() * 20; props.push({ spr: this.bushes[i % 3], x: Math.sin(an2) * d2, y: 0, z: Math.cos(an2) * d2, f: 0 }); }
    }
    for (i = 0; i < map.platforms.length; i++) { p = map.platforms[i]; var pcs = Math.max(1, Math.round(p.width / 10)), pw = p.width / pcs; for (j = 0; j < pcs; j++) box(p.x - p.width / 2 + pw * (j + .5), 0, p.z, pw, p.y, p.depth, '#d9a066', '#b97d48'); }
    for (i = 0; i < map.ramps.length; i++) {
      var rp = map.ramps[i], s = Math.sin(rp.heading), c = Math.cos(rp.heading), hw = rp.width / 2, hl = rp.length / 2;
      var rpt = function (sx, al, hh) { return { x: rp.x + sx * c + al * s, y: rp.y + hh, z: rp.z - sx * s + al * c }; };
      ground.push(this.quad(rpt(-hw, -hl, 0), rpt(hw, -hl, 0), rpt(hw, hl, rp.height), rpt(-hw, hl, rp.height), '#d9a066'));
      ground.push(this.quad(rpt(-hw * .5, -hl * .9, .03), rpt(hw * .5, -hl * .9, .03), rpt(hw * .5, hl * .9, rp.height + .03), rpt(-hw * .5, hl * .9, rp.height + .03), '#4fc3f7')); ground[ground.length - 1].solid = true;
      walls.push({ p: this.quad(rpt(-hw, hl, 0), rpt(hw, hl, 0), rpt(hw, hl, rp.height), rpt(-hw, hl, rp.height), '#b97d48'), nx: s, nz: c });
      walls.push({ p: this.quad(rpt(-hw, -hl, 0), rpt(-hw, hl, 0), rpt(-hw, hl, rp.height), rpt(-hw, -hl, .01), '#b97d48'), nx: -c, nz: s });
      walls.push({ p: this.quad(rpt(hw, -hl, 0), rpt(hw, hl, 0), rpt(hw, hl, rp.height), rpt(hw, -hl, .01), '#b97d48'), nx: c, nz: -s });
    }
    for (i = 0; i < map.boosts.length; i++) { var bp = map.boosts[i], bh = bp.heading || 0, bs = Math.sin(bh), bc = Math.cos(bh); var bpt = function (sx, al) { return { x: bp.x + sx * bc + al * bs, y: bp.y + .04, z: bp.z - sx * bs + al * bc }; };
      ground.push(this.quad(bpt(-2.1, -2.1), bpt(2.1, -2.1), bpt(2.1, 2.1), bpt(-2.1, 2.1), '#37c7e8'));
      ground.push(this.quad(bpt(-1.4, -1.4), bpt(0, .2), bpt(1.4, -1.4), bpt(0, 1.6), '#eafcff')); }
    this.groundOrder = []; for (i = 0; i < ground.length; i++) this.groundOrder.push(i);
    this.items = []; this.order = []; for (i = 0; i < 400; i++) { this.items.push({ z: 0, kind: 0, spr: null, f: 0, x: 0, y: 0, tilt: 0, scale: 1, col: '#fff', poly: null, size: 0, star: false }); this.order.push(i); }
    this.kartSprites = {};
  }
  Renderer.prototype.fogged = function (color, band) {
    var list = this.fog[color];
    if (!list) { list = this.fog[color] = []; for (var i = 0; i < 6; i++) list.push(SP.mix(color, this.theme.horizon, i * .13)); }
    return list[band];
  };
  Renderer.prototype.kartSprite = function (k) {
    var key = k.driver + ':' + k.kart + ':' + k.color, s = this.kartSprites[key];
    if (!s) s = this.kartSprites[key] = SP.kart(k.driver || 0, k.kart || 0, k.color || COR);
    return s;
  };
  // ---- um quadro --------------------------------------------------------------------------------------
  Renderer.prototype.animate = function (now) {
    if (!this.alive) return; this.raf = requestAnimationFrame(this.loop);
    var dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.time += dt;
    var g = this.g; if (!g || !this.ground) return;
    var cw = this.canvas.clientWidth, ch = this.canvas.clientHeight; if (!cw || !ch) return;
    var res = this.res, h = Math.round(res * ch / cw);
    if (this.canvas.width !== res || this.canvas.height !== h) { this.canvas.width = res; this.canvas.height = h; this.gradients = {}; }
    var ctx = this.ctx; ctx.imageSmoothingEnabled = false;
    var snap = this.buffer.read(now), active = (g.phase === 'countdown' || g.phase === 'playing' || g.phase === 'results') && snap, karts, i;
    if (active) karts = snap.karts;
    else { karts = []; for (i = 0; i < g.roster.length; i++) { var sp = this.map.spawns[i]; karts.push({ k: g.roster[i], x: sp.x, y: sp.y, z: sp.z, heading: sp.heading, turn: 0 }); } }
    this.emitFrame(snap, karts, g, dt);
    this.particles.update(dt);
    // Só gente ganha pedaço de tela; as CPUs correm junto, sem câmera.
    var people = karts.filter(function (t) { return !t.k.bot; }), n = people.length, views = [];
    if (!n) { people = karts.slice(0, 4); n = people.length; }
    if (active) {
      for (i = 0; i < n; i++) views.push({ id: people[i].k.pid, target: people[i], x: n === 2 ? i * .5 : (i % 2) * .5, y: n > 2 ? Math.floor(i / 2) * .5 : 0, w: n === 1 ? 1 : .5, h: n > 2 ? .5 : 1 });
      if (n === 3) views.push({ id: 'map', map: true, x: .5, y: .5, w: .5, h: .5 });
    } else views.push({ id: 'attract', attract: true, x: 0, y: 0, w: 1, h: 1 });
    this.viewCount = views.length; this.shown = karts;
    for (i = 0; i < views.length; i++) {
      var v = views[i], vx = Math.floor(v.x * res), vy = Math.floor(v.y * h), vw = Math.ceil(v.w * res), vh = Math.ceil(v.h * h);
      ctx.save(); ctx.beginPath(); ctx.rect(vx, vy, vw, vh); ctx.clip(); ctx.translate(vx, vy);
      v.px = vx; v.py = vy;
      if (v.map) this.drawMap(vw, vh, karts, g);
      else this.drawView(v, vw, vh, karts, snap, g, dt);
      ctx.restore();
      if (views.length > 1) { ctx.fillStyle = HINK; if (v.x > 0) ctx.fillRect(vx - 2, vy, 4, vh); if (v.y > 0) ctx.fillRect(vx, vy - 2, vw, 4); }
    }
    if (g.phase === 'countdown') this.drawCountdown(res, h, g);
    // Custo: se a TV não acompanha, a resolução interna cai (960 → 800 → 640) e volta quando sobra fôlego.
    this.cost += dt; this.frames++;
    if (this.frames >= 120) { var avg = this.cost / this.frames; if (avg > .034 && this.res > 640) this.res -= 160; else if (avg < .014 && this.res < BASE_RES) this.res += 160; this.frames = 0; this.cost = 0; }
  };
  // Efeitos: faíscas de derrapagem, poeira, rastro de turbo e os eventos que o servidor manda (uma vez cada).
  Renderer.prototype.emitFrame = function (snap, karts, g, dt) {
    var i, P = this.particles;
    if (!snap || g.phase !== 'playing') return;
    for (i = 0; i < karts.length; i++) {
      var t = karts[i], k = t.k, sH = Math.sin(t.heading), cH = Math.cos(t.heading), speed = k.speed || 0, drift = k.driftDir || 0;
      if (k.respawn > 0) continue;
      if (drift && speed > 9) {   // cor da faísca = carga: amarela, azul (turbo pronto), rosa (turbo cheio)
        var level = k.driftCharge >= 1.4 ? 2 : k.driftCharge >= .65 ? 1 : 0, sparks = 1 + level, cols = SPARKS[level];
        for (var sp = 0; sp < sparks; sp++) P.emit(t.x + cH * drift * 1.3 - sH * 1.2, t.y + .2, t.z - sH * drift * 1.3 - cH * 1.2, { life: .25 + Math.random() * .15, size: .32 + level * .08, vx: -sH * 5 + (Math.random() - .5) * 4, vy: 2 + Math.random() * (2 + level), vz: -cH * 5 + (Math.random() - .5) * 4, g: 12, col: cols[Math.random() > .5 ? 1 : 0] });
        if (Math.random() < .4) P.emit(t.x - sH * 1.6, t.y + .3, t.z - cH * 1.6, { life: .45, size: .3, grow: 1.4, vy: 1, vx: -sH * 2, vz: -cH * 2, col: '#ffffff' }); }
      var off = this.mode === 'race' && this.map.nearest(t.x, t.z).distance > W.ROAD_WIDTH / 2 + .5;
      if (off && speed > 4 && Math.random() < .5) P.emit(t.x - sH * 1.4 + (Math.random() - .5), t.y + .2, t.z - cH * 1.4 + (Math.random() - .5), { life: .5, size: .35, grow: 1.2, vy: 1.4, vx: (Math.random() - .5) * 2, vz: (Math.random() - .5) * 2, col: '#d8c39a' });
      if (k.boost > 0 && Math.random() < .7) P.emit(t.x - sH * 2.3, t.y + .7, t.z - cH * 2.3, { life: .25, size: .45, vx: -sH * 12, vz: -cH * 12, col: Math.random() > .5 ? YEL : COR });
      if (k.slip > 0 && Math.random() < .4) P.emit(t.x, t.y + 2.6, t.z, { life: .5, size: .35, vy: 2, vx: (Math.random() - .5) * 3, vz: (Math.random() - .5) * 3, col: YEL, star: true });
      var prev = this.prev[k.pid]; if (prev && prev.respawn > 0 && !(k.respawn > 0)) P.burst(t.x, t.y + 1, t.z, 10, { life: .6, size: .9, grow: 1.3, speed: 5, up: 3, cols: ['#ffffff', LILAC] });
      if (!prev) prev = this.prev[k.pid] = { respawn: 0, lap: k.lap, position: k.position };
      if (k.position !== prev.position && this.mode === 'race' && snap.world.time > 2.5 && !k.finished) this.posFlash[k.pid] = { until: snap.world.time + 1.1, up: k.position < prev.position };
      prev.position = k.position;
      if (k.lap === 2 && prev.lap < 2) this.flash[k.pid] = { until: snap.world.time + 2, text: 'VOLTA FINAL!' };
      prev.respawn = k.respawn || 0; prev.lap = k.lap;
    }
    var fx = snap.world.effects;
    for (i = 0; i < fx.length; i++) {
      var e = fx[i]; if (this.seen[e.id]) continue; this.seen[e.id] = true; this.seenCount++; var y = e.y + .8;
      if (e.type === 'explosion') { P.burst(e.x, y, e.z, 14, { life: .7, size: 1.4, grow: 1.2, speed: 8, up: 6, cols: [COR, YEL, '#fff', INK] }); P.burst(e.x, y, e.z, 8, { life: .7, size: .6, speed: 10, up: 8, g: 14, col: YEL, star: true }); this.shakeNear(karts, e.x, e.z, .35); }
      else if (e.type === 'hit') { P.burst(e.x, y + 1.2, e.z, 7, { life: .5, size: .5, speed: 6, up: 5, g: 12, cols: [YEL, '#fff', COR], star: true }); this.shakeNear(karts, e.x, e.z, .2); }
      else if (e.type === 'launch') {
        P.burst(e.x, e.y + .3, e.z, 14, { life: .5, size: .7, grow: 1.4, speed: 7, up: 2, cols: ['#ffffff', YEL] });
        for (var q = 0; q < karts.length; q++) if (Math.hypot(karts[q].x - e.x, karts[q].z - e.z) < 2.5) this.flash[karts[q].k.pid] = { until: snap.world.time + 1.3, text: 'LARGADA TURBO!' };
      }
      else if (e.type === 'boost') P.burst(e.x, y, e.z, 8, { life: .35, size: .5, speed: 9, up: 1, cols: [SKY, '#fff'] });
      else if (e.type === 'pickup') P.burst(e.x, y + 1, e.z, 10, { life: .55, size: .45, speed: 5, up: 6, g: 10, cols: [YEL, '#fff', LILAC], star: true });
      else if (e.type === 'coin') P.burst(e.x, y + .4, e.z, 4, { life: .4, size: .35, speed: 3, up: 5, g: 9, col: YEL, star: true });
      else if (e.type === 'spring') P.burst(e.x, e.y + .4, e.z, 9, { life: .45, size: .6, grow: 1, speed: 7, up: 3, cols: ['#fff', YEL] });
      else if (e.type === 'land') P.burst(e.x, e.y + .2, e.z, 7, { life: .35, size: .5, grow: 1, speed: 6, up: 1, col: '#fff' });
      else if (e.type === 'finish') P.burst(e.x, y + 3, e.z, 36, { life: 1.5, size: .45, speed: 7, up: 9, g: 9, cols: [COR, YEL, MINT, SKY, GRAPE] });
    }
    if (this.seenCount > 600) { this.seen = {}; this.seenCount = 0; for (i = 0; i < fx.length; i++) this.seen[fx[i].id] = true; }
  };
  Renderer.prototype.shakeNear = function (karts, x, z, amount) { for (var i = 0; i < karts.length; i++) { var c = this.cams[karts[i].k.pid]; if (c && Math.hypot(karts[i].x - x, karts[i].z - z) < 4) c.shake = Math.max(c.shake, amount); } };
  // ---- uma câmera: céu, fundo, chão, objetos ordenados por profundidade, HUD -----------------------------
  Renderer.prototype.drawView = function (v, vw, vh, karts, snap, g, dt) {
    var ctx = this.ctx, cam = this.cams[v.id] || (this.cams[v.id] = new Camera()), theme = this.theme, i;
    if (v.attract) {
      // Sem partida: a câmera passeia pela pista (ou dá a volta na arena) atrás do cartaz.
      this.attract += dt * .012;
      if (this.mode === 'race') { var pa = this.map.point(this.attract % 1), pb = this.map.point((this.attract + .004) % 1); cam.x = pa.x; cam.z = pa.z; cam.y = pa.y + 5; cam.h = Math.atan2(pb.x - pa.x, pb.z - pa.z); }
      else { var aa = this.attract * 4; cam.x = Math.sin(aa) * 58; cam.z = Math.cos(aa) * 58; cam.y = 12; cam.h = Math.atan2(-cam.x, -cam.z); }
      cam.zoom = 1; cam.fresh = false;
    } else cam.follow(v.target, dt, v.target.k.boost > 0);
    var f = vw * .58 * cam.zoom, cx = vw / 2, hy = Math.round(vh * .40), shake = cam.shake > 0 ? (Math.random() - .5) * Math.min(1.2, cam.shake) * 26 * Math.max(.6, vh / 540) : 0;
    var sinH = Math.sin(cam.h), cosH = Math.cos(cam.h), camX = cam.x, camY = cam.y, camZ = cam.z;
    hy += shake; cx += shake * .6;
    // céu + panorama (montanhas giram com a câmera; nuvens um pouco menos e vagam devagar)
    var grad = this.gradients[vh]; if (!grad) { grad = ctx.createLinearGradient(0, 0, 0, hy); grad.addColorStop(0, theme.sky[0]); grad.addColorStop(.6, theme.sky[1]); grad.addColorStop(1, theme.sky[2]); this.gradients[vh] = grad; }
    ctx.fillStyle = grad; ctx.fillRect(0, 0, vw, hy + 2);
    var pw = this.panorama.width, ph = this.panorama.height, scale = vw / 960, pwS = pw * scale * 1.5;
    var mx = -((cam.h / TAU) * pwS) % pwS; if (mx > 0) mx -= pwS;
    var cy0 = hy - ph * scale * .95 - 40 * scale, cxo = -((cam.h / TAU) * pwS * .6 + this.time * 6 * scale) % pwS; if (cxo > 0) cxo -= pwS;

    ctx.drawImage(this.cloudLayer, cxo, cy0, pwS, this.cloudLayer.height * scale); ctx.drawImage(this.cloudLayer, cxo + pwS, cy0, pwS, this.cloudLayer.height * scale);
    ctx.drawImage(this.panorama, mx, hy - ph * scale * .85, pwS, ph * scale); ctx.drawImage(this.panorama, mx + pwS, hy - ph * scale * .85, pwS, ph * scale);

    ctx.fillStyle = theme.far[0]; ctx.fillRect(0, hy, vw, vh - hy);
    this.view2(v, vw, vh, karts, snap, cam, f, cx, hy);
    if (v.target && v.target.k.boost > 0) this.speedLines(vw, vh, cx, hy);
    if (v.target && g.phase !== 'results') this.hud(v, vw, vh, snap, g);   // no pódio, o painel só atrapalha
  };
  // ---- o mundo em 2D: chão em polígonos e sprites por profundidade (TV velha ou sem WebGL) ------------------
  Renderer.prototype.view2 = function (v, vw, vh, karts, snap, cam, f, cx, hy) {
    var ctx = this.ctx, i, sinH = Math.sin(cam.h), cosH = Math.cos(cam.h), camX = cam.x, camY = cam.y, camZ = cam.z;
    // chão: polígonos visíveis, do mais longe para o mais perto
    var ground = this.ground, order = this.groundOrder, count = 0, limitX = (vw / 2) / f * 1.3;
    for (i = 0; i < ground.length; i++) {
      var q = ground[i], dx = q.cx - camX, dz = q.cz - camZ, Z = dx * sinH + dz * cosH, X = dx * cosH - dz * sinH;
      if (Z + q.r < NEAR || Z - q.r > FAR || Math.abs(X) - q.r > Z * limitX + 6) continue;
      q.zc = Z; order[count++] = i;
    }
    this.sortRange(order, count, this.compareGround);
    for (i = 0; i < count; i++) { var qq = ground[order[i]]; this.fillPoly(qq, this.fogged(qq.c, Math.min(5, Math.floor(qq.zc / 30))), f, cx, hy, sinH, cosH, camX, camY, camZ, vw); }
    // sombras dos karts no chão
    for (i = 0; i < karts.length; i++) { var kt = karts[i]; if (kt.k.respawn > 0) continue; var gy = W.ground(kt.x, kt.z, this.map.id, kt.y + .5), sdx = kt.x - camX, sdz = kt.z - camZ, sZ = sdx * sinH + sdz * cosH; if (sZ < NEAR || sZ > FAR) continue; var sX = sdx * cosH - sdz * sinH, ss = f / sZ, sx = cx + sX * ss, sy = hy - (gy - camY) * ss, lift = clamp((kt.y - gy) / 4, 0, 1); ctx.fillStyle = 'rgba(27,16,53,0.35)'; SP.ellipse(ctx, sx, sy, 1.5 * ss * (1 - lift * .4), .55 * ss * (1 - lift * .4)); ctx.fill(); }
    // objetos ordenados por profundidade: cenário, muros, caixas, karts, projéteis, partículas
    var n = 0, items = this.items, it, props = this.props;
    var push = function () { if (n >= items.length) return null; return items[n++]; };
    for (i = 0; i < props.length; i++) { var pr = props[i]; dx = pr.x - camX; dz = pr.z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; if (Z < 11 && pr.spr !== this.pole) continue; X = dx * cosH - dz * sinH; if (Math.abs(X) > Z * limitX + 8) continue; it = push(); if (!it) break; it.kind = 1; it.z = Z; it.spr = pr.spr; it.f = pr.f; it.x = X; it.y = pr.y; it.tilt = 0; it.scale = 1; }
    // Muro entre a câmera e o próprio kart fica transparente: ninguém pilota sem se ver.
    var own = v.attract ? null : v.target, ownZ = own ? (own.x - camX) * sinH + (own.z - camZ) * cosH : 0;
    for (i = 0; i < this.walls.length; i++) { var wl = this.walls[i], wp = wl.p; dx = wp.cx - camX; dz = wp.cz - camZ; if (dx * wl.nx + dz * wl.nz > 0) continue; Z = dx * sinH + dz * cosH; if (Z + wp.r < NEAR || Z - wp.r > FAR) continue; it = push(); if (!it) break; it.kind = 2; it.z = Z; it.poly = wp; it.thin = own && (own.x - wp.cx) * wl.nx + (own.z - wp.cz) * wl.nz < 0 && Z < ownZ + 1 && Math.abs((own.x - wp.cx) * wl.nz - (own.z - wp.cz) * wl.nx) < wp.r + 3; it.col = this.fogged(wp.c, Math.min(5, Math.floor(Math.max(0, Z) / 30))); }
    if (this.banner) { dx = this.banner.cx - camX; dz = this.banner.cz - camZ; Z = dx * sinH + dz * cosH; if (Z > NEAR && Z < FAR) { it = push(); if (it) { it.kind = 2; it.z = Z; it.poly = this.banner; it.col = 'checker'; } } }
    var world = snap ? snap.world : null, pk = this.map.pickups;
    for (i = 0; i < pk.length; i++) { if (world && world.pickups[i] && world.pickups[i].cooldown > 0) continue; dx = pk[i].x - camX; dz = pk[i].z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.kind = 1; it.z = Z; it.spr = this.itembox; it.f = Math.floor(this.time * 6 + i) % 8; it.x = dx * cosH - dz * sinH; it.y = pk[i].y + 1.2 + Math.sin(this.time * 2.2 + i) * .25; it.tilt = 0; it.scale = 1; }
    // molas, moedas e obstáculos vivos: as posições saem da mesma conta do servidor
    var coins = this.map.coins, springs = this.map.springs, actors = this.map.actors, taken = (world && world.taken) || [], when = world ? world.time : this.time;
    for (i = 0; i < springs.length; i++) { dx = springs[i].x - camX; dz = springs[i].z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.kind = 1; it.z = Z; it.x = dx * cosH - dz * sinH; it.tilt = 0; it.scale = 1; it.spr = this.spring; it.f = 0; it.y = springs[i].y; }
    for (i = 0; i < coins.length; i++) { if (taken.indexOf(i) >= 0) continue; dx = coins[i].x - camX; dz = coins[i].z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.kind = 1; it.z = Z; it.x = dx * cosH - dz * sinH; it.tilt = 0; it.scale = 1; it.spr = this.coin; it.f = Math.floor(this.time * 9 + i) % 8; it.y = coins[i].y + .35; }
    for (i = 0; i < actors.length; i++) {
      var ac = actors[i], at = W.actorAt(this.map, ac, when); if (!at.on && at.lift === undefined) continue; if (ac.type === 'geiser' && !at.on) continue;
      dx = at.x - camX; dz = at.z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.kind = 1; it.z = Z; it.x = dx * cosH - dz * sinH; it.tilt = 0; it.scale = 1; 
      var as = this.actorSprites[ac.type] || (this.actorSprites[ac.type] = SP.actor(ac.type)); it.spr = as; it.y = at.y + (ac.type === 'geiser' ? 0 : at.lift || 0);
      it.f = as.frames.length > 1 ? ((Math.round(-angle(at.heading - cam.h) / TAU * SP.DIRS) % SP.DIRS) + SP.DIRS) % SP.DIRS : 0;
    }
    for (i = 0; i < karts.length; i++) {
      var kt2 = karts[i], k = kt2.k; if (k.respawn > 0) continue; dx = kt2.x - camX; dz = kt2.z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR * .8 || Z > FAR) continue;
      var spr = this.kartSprite(k), rel = angle(kt2.heading - cam.h), drift = k.driftDir || 0, idx = Math.round((-rel - drift * .45) / TAU * SP.DIRS); idx = ((idx % SP.DIRS) + SP.DIRS) % SP.DIRS;
      it = push(); if (!it) break; it.kind = 1; it.z = Z; it.spr = spr; it.f = idx; it.x = dx * cosH - dz * sinH;
      var bounce = (k.speed || 0) > 3 ? Math.sin(this.time * 18 + i * 2) * .035 : 0;
      it.y = kt2.y + bounce; it.tilt = clamp(-kt2.turn * .06, -.22, .22) * (v.target === kt2 ? 1 : .5) - drift * .08 * (v.target === kt2 ? 1 : 0); it.scale = k.boost > 0 ? 1.04 : 1;
      if (k.shield > 0) { it = push(); if (!it) break; it.kind = 4; it.z = Z - .01; it.x = dx * cosH - dz * sinH; it.y = kt2.y + 1.4; it.size = 1.9; it.col = 'rgba(88,200,245,0.35)'; }
      if (k.boost > 0) { it = push(); if (!it) break; it.kind = 4; it.z = Z + .8; it.x = (dx - sinH * 2.1) * cosH - (dz - cosH * 2.1) * sinH; it.y = kt2.y + .6; it.size = .5 + Math.random() * .3; it.col = Math.random() > .5 ? YEL : COR; }
    }
    if (world) for (i = 0; i < world.projectiles.length && i < 48; i++) {
      var pj = world.projectiles[i]; dx = pj.x - camX; dz = pj.z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.z = Z; it.x = dx * cosH - dz * sinH; it.tilt = 0; it.scale = 1;
      if (pj.type === 'oil') { it.kind = 4; it.y = pj.y - .55; it.size = 1.3; it.col = '#2f2a4a'; it.f = 1; }
      else if (pj.type === 'banana') { it.kind = 1; it.spr = this.banana; it.f = 0; it.y = pj.y - .5; }
      else if (pj.type === 'nitro') { it.kind = 1; it.spr = this.nitro; it.f = 0; it.y = pj.y - .5; }
      else if (pj.type === 'mine') { it.kind = 1; it.spr = this.mine; it.f = 0; it.y = pj.y - .1; }
      else if (pj.type === 'bomb') { it.kind = 1; it.spr = this.bomb; it.f = 0; it.y = pj.y - .5; }
      else { it.kind = 1; it.spr = this.rocket; var ph2 = angle(Math.atan2(pj.vx, pj.vz) - cam.h); it.f = ((Math.round(-ph2 / TAU * SP.DIRS) % SP.DIRS) + SP.DIRS) % SP.DIRS; it.y = pj.y - .5; it.scale = pj.type === 'rapid' ? .7 : 1; }
    }
    var parts = this.particles.items;
    for (i = 0; i < parts.length; i++) { var pp = parts[i]; if (pp.life <= 0) continue; dx = pp.x - camX; dz = pp.z - camZ; Z = dx * sinH + dz * cosH; if (Z < NEAR || Z > FAR) continue; it = push(); if (!it) break; it.kind = pp.star ? 5 : 3; it.z = Z; it.x = dx * cosH - dz * sinH; it.y = pp.y; it.size = pp.size * (1 + pp.grow * (1 - pp.life / pp.max)); it.col = pp.col; it.f = pp.life / pp.max; }
    for (i = 0; i < n; i++) this.order[i] = i;   // a lista de ordem é reaproveitada: recomeça em 0..n-1 a cada quadro
    this.sortRange(this.order, n, this.compare);
    for (i = 0; i < n; i++) {
      it = items[this.order[i]]; var sc = f / it.z, px = cx + it.x * sc, py = hy - (it.y - camY) * sc;
      if (it.kind === 1) { var sp2 = it.spr, wpx = sp2.w / sp2.s * sc * it.scale, hpx = sp2.h / sp2.s * sc * it.scale, foot = 4 / sp2.s * sc; if (px + wpx < 0 || px - wpx > vw) continue;
        if (!sp2.frames[it.f]) { if (!this.warned) { this.warned = true; console.warn('kart sprite frame ausente', it.f, sp2.frames.length, sp2.w, it.z, it.x, it.y); } continue; }
        if (it.tilt) { ctx.save(); ctx.translate(px, py + foot); ctx.rotate(it.tilt); ctx.drawImage(sp2.frames[it.f], -wpx / 2, -hpx, wpx, hpx); ctx.restore(); }
        else ctx.drawImage(sp2.frames[it.f], px - wpx / 2, py + foot - hpx, wpx, hpx); }
      else if (it.kind === 2) { if (it.thin) ctx.globalAlpha = .28; if (it.col === 'checker') { if (!this.checkerPattern) this.checkerPattern = ctx.createPattern(this.checker, 'repeat'); this.fillPoly(it.poly, this.checkerPattern, f, cx, hy, sinH, cosH, camX, camY, camZ, vw); } else this.fillPoly(it.poly, it.col, f, cx, hy, sinH, cosH, camX, camY, camZ, vw); if (it.thin) ctx.globalAlpha = 1; }
      else if (it.kind === 3) { var s3 = Math.max(1.5, it.size * sc); ctx.fillStyle = it.col; ctx.globalAlpha = Math.min(1, it.f * 2); ctx.fillRect(px - s3 / 2, py - s3 / 2, s3, s3); ctx.globalAlpha = 1; }
      else if (it.kind === 4) { ctx.fillStyle = it.col; if (it.f === 1) { SP.ellipse(ctx, px, py, it.size * sc, it.size * sc * .35); ctx.fill(); } else { SP.ellipse(ctx, px, py, it.size * sc, it.size * sc); ctx.fill(); } }
      else if (it.kind === 5) { var s5 = Math.max(4, it.size * sc * 2.2); ctx.globalAlpha = Math.min(1, it.f * 2); ctx.drawImage(this.star, px - s5 / 2, py - s5 / 2, s5, s5); ctx.globalAlpha = 1; }
    }
  };
  Renderer.prototype.sortRange = function (arr, n, cmp) {
    // ordenação por inserção nos índices ativos: listas curtas e quase ordenadas de um quadro para o outro
    for (var i = 1; i < n; i++) { var x = arr[i], j = i - 1; while (j >= 0 && cmp(arr[j], x) > 0) { arr[j + 1] = arr[j]; j--; } arr[j + 1] = x; }
  };
  // Polígono no chão/parede: leva para a câmera, corta no plano próximo, projeta e pinta.
  Renderer.prototype.fillPoly = function (q, style, f, cx, hy, sinH, cosH, camX, camY, camZ, vw) {
    var ctx = this.ctx, n = q.n, A = this.clipA, i, m = 0, p = q.p;
    for (i = 0; i < n; i++) { var dx = p[i * 3] - camX, dy = p[i * 3 + 1] - camY, dz = p[i * 3 + 2] - camZ; A[i * 3] = dx * cosH - dz * sinH; A[i * 3 + 1] = dy; A[i * 3 + 2] = dx * sinH + dz * cosH; }
    var B = this.clipB;
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, za = A[i * 3 + 2], zb = A[j * 3 + 2], ina = za >= NEAR, inb = zb >= NEAR;
      if (ina) { B[m * 3] = A[i * 3]; B[m * 3 + 1] = A[i * 3 + 1]; B[m * 3 + 2] = za; m++; }
      if (ina !== inb) { var t = (NEAR - za) / (zb - za); B[m * 3] = A[i * 3] + (A[j * 3] - A[i * 3]) * t; B[m * 3 + 1] = A[i * 3 + 1] + (A[j * 3 + 1] - A[i * 3 + 1]) * t; B[m * 3 + 2] = NEAR; m++; }
      if (m > 18) break;
    }
    if (m < 3) return;
    var minX = Infinity, maxX = -Infinity; ctx.beginPath();
    for (i = 0; i < m; i++) { var s = f / B[i * 3 + 2], sx = cx + B[i * 3] * s, sy = hy - B[i * 3 + 1] * s; if (sx < minX) minX = sx; if (sx > maxX) maxX = sx; if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
    if (maxX < -2 || minX > vw + 2) return;
    ctx.closePath(); ctx.fillStyle = style; ctx.fill();
    if (q.seam) { ctx.strokeStyle = style; ctx.lineWidth = 1; ctx.stroke(); }
  };
  // Turbo: riscos que saem do ponto de fuga e ficam só na borda da tela.
  Renderer.prototype.speedLines = function (vw, vh, cx, hy) {
    var ctx = this.ctx, i, R = Math.max(vw, vh) * .62; ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.beginPath();
    for (i = 0; i < 14; i++) {
      var a = (i + Math.random()) / 14 * TAU, c = Math.cos(a), s = Math.sin(a), r0 = R * (.62 + Math.random() * .22), w = R * .012, cy = hy + vh * .12;
      ctx.moveTo(cx + c * r0, cy + s * r0 * .72); ctx.lineTo(cx + c * R - s * w, cy + s * R * .8 + c * w); ctx.lineTo(cx + c * R + s * w, cy + s * R * .8 - c * w); ctx.closePath();
    }
    ctx.fill();
  };
  // ---- HUD (desenhado no canvas: nada de DOM durante a corrida) --------------------------------------------
  // HUD no visual "fliperama de papel": cartões brancos, borda preta grossa, cantos retos e sombra dura
  // (sem desfoque). Números em Pixelify Sans, rótulos em JetBrains Mono, palavras grandes em Archivo 900.
  // Texto sobre cor é sempre tinta (#0f0f14).
  Renderer.prototype.setFont = function (kind, size) {
    var ctx = this.ctx; size = Math.round(size);
    ctx.font = kind === 'pix' ? '700 ' + size + 'px ' + PIX : kind === 'mono' ? '700 ' + size + 'px ' + MONO : '900 ' + size + 'px ' + DISP;
    if ('fontStretch' in ctx) ctx.fontStretch = kind === 'disp' ? 'expanded' : 'normal';   // Archivo largo onde o navegador deixa
  };
  Renderer.prototype.measure = function (text, kind, size) { this.setFont(kind, size); return this.ctx.measureText(text).width; };
  Renderer.prototype.text = function (text, x, y, kind, size, color, align) {
    var ctx = this.ctx; this.setFont(kind, size); ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(text, Math.round(x), Math.round(y + size * (kind === 'mono' ? .04 : .06)));
  };
  // Cartão: sombra dura (s) para baixo e à direita, borda de tinta (b) por dentro de w × h.
  Renderer.prototype.card = function (x, y, w, h, fill, b, s) {
    var ctx = this.ctx; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    ctx.fillStyle = HINK; if (s) ctx.fillRect(x + s, y + s, w, h); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
  };
  // Etiqueta: texto num cartão. Devolve a largura (sem a sombra).
  Renderer.prototype.label = function (x, y, text, size, color, bg, align, kind, u) {
    kind = kind || 'mono'; u = u || size / 14;
    var b = Math.max(2, Math.round(3 * u)), s = Math.max(2, Math.round(4 * u)), w = Math.round(this.measure(text, kind, size) + size * 1.2), h = Math.round(size * 1.9);
    if (align === 'right') x -= w; else if (align === 'center') x -= w / 2;
    this.card(x, y, w, h, bg || WHITE, b, s); this.text(text, x + w / 2, y + h / 2, kind, size, color, 'center');
    return w;
  };
  // Palavra grande ao centro (JÁ!, VOLTA FINAL!, TURBO!): adesivo colorido com texto em tinta.
  Renderer.prototype.big = function (x, y, text, size, fill) {
    var w = this.measure(text, 'disp', size) + size * 1.1, h = size * 1.55, b = Math.max(3, Math.round(size * .09)), s = Math.max(4, Math.round(size * .16));
    this.card(x - w / 2 - s / 2, y - h / 2 - s / 2, w, h, fill, b, s); this.text(text, x - s / 2, y - s / 2, 'disp', size, HINK, 'center');
  };
  Renderer.prototype.hud = function (v, vw, vh, snap, g) {
    var ctx = this.ctx, k = v.target.k, u = Math.max(.74, vh / 540), pad = Math.round(12 * u), b = Math.max(2, Math.round(3 * u)), sh = Math.max(3, Math.round(5 * u)), battle = this.mode === 'battle', world = snap ? snap.world : null, t = world ? world.time : 0, i;
    // placa do piloto: avatar (o próprio sprite de frente), nome e a cor da pessoa
    var spr = this.kartSprite(k), ah = Math.round(36 * u), name = upper(k.name), fsz = Math.round(15 * u), nw = Math.round(this.measure(name, 'disp', fsz)), chip = Math.round(16 * u), gap = Math.round(9 * u), pw = ah + gap + nw + gap + chip + gap;
    this.card(pad, pad, pw, ah, WHITE, b, sh);
    ctx.fillStyle = SUNK; ctx.fillRect(pad + b, pad + b, ah - 2 * b, ah - 2 * b);
    ctx.drawImage(spr.frames[8], pad + b, pad + b, ah - 2 * b, ah - 2 * b);
    ctx.fillStyle = HINK; ctx.fillRect(pad + ah - b, pad, b, ah);
    this.text(name, pad + ah + gap, pad + ah / 2, 'disp', fsz, HINK);
    var cx0 = pad + ah + gap + nw + gap, cy0 = pad + Math.round((ah - chip) / 2);
    ctx.fillStyle = HINK; ctx.fillRect(cx0, cy0, chip, chip); ctx.fillStyle = k.color || WHITE; ctx.fillRect(cx0 + b, cy0 + b, chip - 2 * b, chip - 2 * b);
    var rost = g && (g.cpus && g.cpus.length ? g.roster.concat(g.cpus) : g.roster), av = null, ri; if (rost) for (ri = 0; ri < rost.length; ri++) if (rost[ri].pid === k.pid) av = rost[ri].av;
    if (av && window.ARCADE && window.ARCADE.avatar) { try { window.ARCADE.avatar.draw(ctx, av, k.color, pad + pw + sh + Math.round(8 * u) + ah * .55, pad + ah * .5, ah * 1.2); } catch (e) { /* sem boneco */ } }
    // Caixa de item. A TV mostra o item e o mesmo botão X do celular.
    var item = k.item || null, ih = Math.round(46 * u), iw = Math.round(168 * u), iy = pad + ah + sh + Math.round(9 * u), tx = pad + ih + Math.round(10 * u);
    this.card(pad, iy, iw, ih, WHITE, b, sh);
    ctx.fillStyle = item ? HYEL : SUNK; ctx.fillRect(pad + b, iy + b, ih - 2 * b, ih - 2 * b);
    ctx.fillStyle = HINK; ctx.fillRect(pad + ih - b, iy, b, ih);
    this.text(item ? ITEM_MARKS[item] || '?' : '?', pad + ih / 2, iy + ih / 2, 'disp', Math.round(22 * u), item ? HINK : MUTED, 'center');
    this.text(item ? ITEM_NAMES[item] || upper(item) : 'SEM  ITEM', tx, iy + ih * .36, 'disp', Math.round(14 * u), item ? HINK : MUTED);
    this.text(item ? 'APERTE X' : 'PEGUE UMA CAIXA', tx, iy + ih * .7, 'mono', Math.round(10 * u), item ? HINK : MUTED);
    if (item) { var xw = Math.round(this.measure('APERTE ', 'mono', Math.round(10 * u))), xs = Math.round(14 * u), xx = tx + xw - Math.round(2 * u), xy = Math.round(iy + ih * .7 - xs / 2); ctx.fillStyle = HINK; ctx.fillRect(xx, xy, xs, xs); ctx.fillStyle = HRED; ctx.fillRect(xx + 2, xy + 2, xs - 4, xs - 4); this.text('X', xx + xs / 2, xy + xs / 2, 'mono', Math.round(9 * u), HINK, 'center'); }
    // posição (ou KOs na batalha): quadrado colorido no canto direito
    var bs = Math.round(56 * u), bx = vw - pad - sh - bs, by = pad, posColor = battle ? HRED : k.position === 1 ? HYEL : k.position === 2 ? HBLU : k.position === 3 ? HPNK : WHITE;
    var pf = this.posFlash[k.pid];
    if (!battle && pf && pf.until > t) {
      var left = (pf.until - t) / 1.1, ag = Math.round(13 * u), ax = bx - Math.round(16 * u), ay = by + bs / 2, dir = pf.up ? -1 : 1, hop = Math.round(Math.abs(Math.sin(left * 9)) * 6 * u) * dir;
      if (Math.floor(left * 8) % 2 === 0) posColor = pf.up ? HGRN : HRED;
      for (i = 0; i < 2; i++) { var q = i ? 0 : b; ctx.fillStyle = i ? (pf.up ? HGRN : HRED) : HINK; ctx.beginPath(); ctx.moveTo(ax, ay + hop + dir * (ag + q * 1.6)); ctx.lineTo(ax - ag - q * 1.6, ay + hop - dir * (ag * .6 + q)); ctx.lineTo(ax + ag + q * 1.6, ay + hop - dir * (ag * .6 + q)); ctx.closePath(); ctx.fill(); }
    }
    this.card(bx, by, bs, bs, posColor, Math.max(3, Math.round(4 * u)), Math.round(7 * u));
    if (battle) { this.text(String(k.kills), bx + bs / 2, by + bs * .42, 'disp', Math.round(26 * u), HINK, 'center'); this.text('KO', bx + bs / 2, by + bs * .8, 'mono', Math.round(10 * u), HINK, 'center'); }
    else this.text(k.position + 'º', bx + bs / 2, by + bs / 2, 'disp', Math.round(27 * u), HINK, 'center');
    // Uma ou duas pessoas: sobra espaço para um mapa pequeno embaixo do quadrado da posição.
    if (!battle && this.viewCount < 3) this.miniMap(vw - pad - sh, by + bs + Math.round(16 * u), Math.round((this.viewCount === 1 ? 132 : 104) * u), k.pid);
    // canto inferior esquerdo: volta e relógio (corrida) ou vida e relógio (batalha)
    var lh = Math.round(32 * u), ly = vh - pad - sh - lh, lx = pad, clock = battle ? this.clock(120 - t) : this.clock(t), nsz = Math.round(16 * u), msz = Math.round(11 * u), ip = Math.round(10 * u), cw;
    if (battle) {
      var hp = Math.max(0, Math.ceil(k.hp)), bw = Math.round(120 * u), low = 120 - t <= 10, hw = lh;
      this.card(lx, ly, hw, lh, WHITE, b, sh); this.text('♥', lx + hw / 2, ly + lh / 2, 'disp', Math.round(16 * u), HRED, 'center');
      var hx = lx + hw + sh + Math.round(4 * u); this.card(hx, ly, bw, lh, SUNK, b, sh);
      ctx.fillStyle = hp <= 30 ? HRED : hp <= 60 ? HYEL : HGRN; ctx.fillRect(hx + b, ly + b, Math.round((bw - 2 * b) * hp / 100), lh - 2 * b);
      this.text(String(hp), hx + bw - ip, ly + lh / 2, 'disp', nsz, HINK, 'right');   // a vida em número, dentro da barra
      var kx = hx + bw + sh + Math.round(4 * u), kw = Math.round(this.measure(clock, 'disp', nsz) + 2 * ip); this.card(kx, ly, kw, lh, low ? HRED : WHITE, b, sh); this.text(clock, kx + kw / 2, ly + lh / 2, 'disp', nsz, HINK, 'center');
    } else {
      var lap = k.finished ? 3 : Math.min(3, k.lap + 1), lapTxt = lap + '/3', mw = Math.round(this.measure('VOLTA', 'mono', msz)), lw = ip + mw + Math.round(7 * u) + Math.round(this.measure(lapTxt, 'disp', nsz)) + ip;
      this.card(lx, ly, lw, lh, k.lap >= 2 && !k.finished ? HYEL : WHITE, b, sh);
      this.text('VOLTA', lx + ip, ly + lh / 2, 'mono', msz, HINK); this.text(lapTxt, lx + ip + mw + Math.round(7 * u), ly + lh / 2, 'disp', nsz, HINK);
      var px0 = lx + lw + sh + Math.round(6 * u), ps = Math.round(13 * u), pg = Math.round(5 * u), py0 = ly + Math.round((lh - ps) / 2);
      for (i = 0; i < 3; i++) { ctx.fillStyle = HINK; ctx.fillRect(px0 + i * (ps + pg), py0, ps, ps); ctx.fillStyle = i < k.lap ? HGRN : WHITE; ctx.fillRect(px0 + i * (ps + pg) + b, py0 + b, ps - 2 * b, ps - 2 * b); }
      var kx2 = px0 + 3 * (ps + pg) + Math.round(4 * u); cw = Math.round(this.measure(clock, 'disp', nsz) + 2 * ip);
      this.card(kx2, ly, cw, lh, WHITE, b, sh); this.text(clock, kx2 + cw / 2, ly + lh / 2, 'disp', nsz, HINK, 'center');
    }
    // canto inferior direito: velocímetro em segmentos + carga da derrapagem, num cartão branco
    var seg = 12, sw = Math.round(10 * u), sg = Math.round(3 * u), sgh = Math.round(20 * u), total = seg * (sw + sg) - sg, spd = k.speed || 0, lit = Math.round(clamp(spd / 37, 0, 1) * seg), j;
    var sp = b + Math.round(7 * u), rowH = Math.round(18 * u), dh = Math.round(6 * u), spw = total + 2 * sp, sph = sp + rowH + Math.round(5 * u) + sgh + Math.round(5 * u) + dh + sp, spx = vw - pad - sh - spw, spy = vh - pad - sh - sph;
    this.card(spx, spy, spw, sph, WHITE, b, sh);
    var kmw = Math.round(this.measure('KM/H', 'mono', msz));
    this.text('KM/H', spx + spw - sp, spy + sp + rowH / 2, 'mono', msz, MUTED, 'right');
    this.text(String(Math.round(spd * 4)), spx + spw - sp - kmw - Math.round(6 * u), spy + sp + rowH / 2, 'disp', nsz, HINK, 'right');
    var sy0 = spy + sp + rowH + Math.round(5 * u);
    for (j = 0; j < seg; j++) { var on = j < lit, hj = Math.round(sgh * (.45 + .55 * (j + 1) / seg)); ctx.fillStyle = on ? (k.boost > 0 ? HRED : j < 8 ? HGRN : HYEL) : SUNK; ctx.fillRect(spx + sp + j * (sw + sg), sy0 + sgh - hj, sw, hj); }
    var dy = sy0 + sgh + Math.round(5 * u); ctx.fillStyle = SUNK; ctx.fillRect(spx + sp, dy, total, dh);
    ctx.fillStyle = k.driftCharge >= 1.4 ? HPNK : k.driftCharge >= .65 ? HBLU : HYEL; ctx.fillRect(spx + sp, dy, Math.round(total * clamp((k.driftCharge || 0) / 2.5, 0, 1)), dh);
    if (k.boost > 0 && Math.floor(this.time * 8) % 2 === 0) this.big(spx + spw / 2, spy - Math.round(26 * u), 'TURBO!', Math.round(16 * u), HRED);
    // avisos ao centro: largada, volta final, chegada, retorno
    var text = '';
    if (g.phase === 'playing' && t < 1.1) text = 'JÁ!';
    else if (k.finished && g.phase === 'playing' && t - k.finishTime < 2.5) text = 'CHEGOU ' + k.position + 'º';
    else if (this.flash[k.pid] && this.flash[k.pid].until > t) text = this.flash[k.pid].text;
    if (text) this.big(vw / 2, vh * .36, text, Math.round((text.length > 6 ? 28 : 52) * u), text === 'JÁ!' ? HGRN : HYEL);
    if (k.respawn > 0) this.big(vw / 2, vh / 2, 'VOLTANDO…', Math.round(24 * u), WHITE);
  };
  Renderer.prototype.clock = function (t) { t = Math.max(0, Math.floor(t)); var m = Math.floor(t / 60), s = t % 60; return m + ':' + (s < 10 ? '0' : '') + s; };
  // Largada: o número num quadrado colorido (3 vermelho, 2 amarelo, 1 verde) e três luzes que acendem.
  Renderer.prototype.drawCountdown = function (w, h, g) {
    var ctx = this.ctx, i, u = h / 540, n = g.countdown, cols = [HRED, HYEL, HGRN], fill = n >= 3 ? HRED : n === 2 ? HYEL : HGRN;
    var side = Math.round(h * .36), cx = w / 2, cy = h * .42, b = Math.round(6 * u), s = Math.round(14 * u), x0 = cx - side / 2 - s / 2, y0 = cy - side / 2 - s / 2;
    this.card(x0, y0, side, side, fill, b, s);
    this.text(String(n), x0 + side / 2, y0 + side / 2, 'disp', Math.round(side * .72), HINK, 'center');
    var tag = 'LARGADA', tsz = Math.round(13 * u), tw = Math.round(this.measure(tag, 'mono', tsz) + 24 * u), th = Math.round(26 * u);
    ctx.fillStyle = HINK; ctx.fillRect(Math.round(x0 + side / 2 - tw / 2), Math.round(y0 - th / 2), tw, th); this.text(tag, x0 + side / 2, y0, 'mono', tsz, PAPER, 'center');
    var ls = Math.round(26 * u), lg = Math.round(14 * u), lp = Math.round(12 * u), lw = 3 * ls + 2 * lg + 2 * lp, lh = ls + 2 * lp, lx = cx - lw / 2 - s / 4, ly = y0 + side + Math.round(30 * u), lb = Math.max(2, Math.round(3 * u));
    this.card(lx, ly, lw, lh, WHITE, b, Math.round(8 * u));
    this.label(cx, ly + lh + 20 * u, 'APERTE A NO JÁ! = LARGADA TURBO', Math.round(15 * u), HINK, HYEL, 'center', 'disp', u);
    for (i = 0; i < 3; i++) { var qx = Math.round(lx + lp + i * (ls + lg)), qy = Math.round(ly + lp); ctx.fillStyle = HINK; ctx.fillRect(qx, qy, ls, ls); ctx.fillStyle = i < 4 - n ? cols[i] : SUNK; ctx.fillRect(qx + lb, qy + lb, ls - 2 * lb, ls - 2 * lb); }
  };
  // Quarto quadrante com três pilotos: mapa da pista com os karts, num painel de papel.
  // Mapa pequeno (o traçado é pintado uma vez só, num canvas à parte; por quadro vão só os pontos).
  Renderer.prototype.miniMap = function (right, top, size, pid) {
    var b = this.bounds(), m = this.map, i, s = size / Math.max(b.w, b.d), w = Math.ceil(b.w * s), h = Math.ceil(b.d * s), c = m.mini, ctx = this.ctx, x0 = right - w;
    if (!c || c.width !== w || c.height !== h) {
      c = m.mini = SP.make(w, h); var g = c.getContext('2d'); g.lineJoin = 'round'; g.beginPath();
      for (i = 0; i <= 96; i++) { var p = m.track[i % 96], px = (p.x - b.x) * s + w / 2, py = h / 2 - (p.z - b.z) * s; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.strokeStyle = HINK; g.lineWidth = 11; g.stroke(); g.strokeStyle = WHITE; g.lineWidth = 6; g.stroke();
      var a = m.point(0); g.fillStyle = HRED; g.fillRect((a.x - b.x) * s + w / 2 - 4, h / 2 - (a.z - b.z) * s - 4, 8, 8);
    }
    ctx.drawImage(c, x0, top);
    for (var pass = 0; pass < 2; pass++) for (i = 0; i < this.shown.length; i++) {
      var k = this.shown[i], mine = k.k.pid === pid; if (mine !== (pass === 1)) continue;
      var r = mine ? 8 : 5, qx = Math.round(x0 + (k.x - b.x) * s + w / 2), qy = Math.round(top + h / 2 - (k.z - b.z) * s); ctx.fillStyle = HINK; ctx.fillRect(qx - r, qy - r, r * 2, r * 2); ctx.fillStyle = k.k.color || WHITE; ctx.fillRect(qx - r + 2, qy - r + 2, r * 2 - 4, r * 2 - 4);
    }
  };
  Renderer.prototype.bounds = function () {
    var m = this.map, i, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; if (m.box) return m.box;
    if (!m.track.length) return (m.box = { x: 0, z: 0, w: m.width + 4, d: m.width + 4 });
    for (i = 0; i < m.track.length; i++) { var p = m.track[i]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    return (m.box = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0 + 30, d: z1 - z0 + 30 });
  };
  Renderer.prototype.drawMap = function (vw, vh, karts, g) {
    var ctx = this.ctx, race = this.mode === 'race', i, u = Math.max(.74, vh / 540);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = SUNK; for (var dy = Math.round(6 * u); dy < vh; dy += Math.round(12 * u)) for (var dx = Math.round(6 * u); dx < vw; dx += Math.round(12 * u)) ctx.fillRect(dx, dy, 2, 2);
    var m = this.map, bx = this.bounds(), s = Math.min((vw - 40 * u) / bx.w, (vh - 70 * u) / bx.d), ox = vw / 2 - bx.x * s, oy = vh / 2 + 16 * u + bx.z * s;
    var mx = function (x) { return ox + x * s; }, mz = function (z) { return oy - z * s; };
    if (race) {
      ctx.strokeStyle = HINK; ctx.lineWidth = 30 * s; ctx.lineJoin = 'miter'; ctx.beginPath(); for (i = 0; i <= 96; i++) { var p = m.track[i % 96]; if (i) ctx.lineTo(mx(p.x), mz(p.z)); else ctx.moveTo(mx(p.x), mz(p.z)); } ctx.stroke();
      ctx.strokeStyle = WHITE; ctx.lineWidth = 20 * s; ctx.stroke(); ctx.strokeStyle = this.theme.road[0]; ctx.lineWidth = 16 * s; ctx.stroke();
      var a = m.point(0, -8), b = m.point(0, 8); ctx.strokeStyle = WHITE; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx(a.x), mz(a.z)); ctx.lineTo(mx(b.x), mz(b.z)); ctx.stroke();
    } else {
      this.card(mx(-m.width / 2), mz(m.width / 2), m.width * s, m.width * s, this.theme.road[0], Math.max(2, Math.round(3 * u)), Math.round(6 * u));
      for (i = 0; i < m.hazards.length; i++) { ctx.fillStyle = '#ff7a3d'; SP.ellipse(ctx, mx(m.hazards[i].x), mz(m.hazards[i].z), m.hazards[i].radius * s, m.hazards[i].radius * s); ctx.fill(); }
      for (i = 0; i < m.platforms.length; i++) { var pf = m.platforms[i]; ctx.fillStyle = '#d9a066'; ctx.fillRect(mx(pf.x - pf.width / 2), mz(pf.z + pf.depth / 2), pf.width * s, pf.depth * s); }
    }
    var ks = Math.round(21 * u), kb = Math.max(2, Math.round(2 * u));
    for (i = 0; i < karts.length; i++) { var kt = karts[i], qx = Math.round(mx(kt.x) - ks / 2), qy = Math.round(mz(kt.z) - ks / 2); ctx.fillStyle = HINK; ctx.fillRect(qx, qy, ks, ks); ctx.fillStyle = kt.k.color || WHITE; ctx.fillRect(qx + kb, qy + kb, ks - 2 * kb, ks - 2 * kb); this.text(String(kt.k.position || ''), qx + ks / 2, qy + ks / 2, 'disp', Math.round(13 * u), HINK, 'center'); }
    this.label(vw / 2, 12 * u, upper(m.name), Math.round(13 * u), HINK, HYEL, 'center', 'disp', u);
  };
  window.KartRender = Renderer;
})();
