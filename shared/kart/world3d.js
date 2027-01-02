'use strict';
// KART em 3D de verdade (three.js). Mesma interface do desenho 2D (render.js): update(g), animate(now), dispose().
// A TV só carrega este arquivo depois de conferir o WebGL2; sem ele o jogo continua no 2D (por isso JS moderno aqui).
// A simulação usa x para a direita e z para a frente; o three usa -z para a frente. Conversão única: z3 = -z.
(function () {
  const T = window.THREE, K = window.KartModels, W = window.KartWorld, R2 = window.KartRender; if (!T || !K || !W || !R2) return;
  const INK = K.INK, TAU = Math.PI * 2, V3 = T.Vector3;
  const C = { paper: '#f1f0ea', white: '#fff', sunk: '#e4e2d9', muted: '#55555e', yellow: '#ffce1f', red: '#f0443a', green: '#35d07f', blue: '#3db4f2', pink: '#ff7ab8' };
  const NAMES = { rocket: 'FOGUETE', bomb: 'BOMBA', oil: 'ÓLEO', banana: 'BANANA', nitro: 'NITRO', clock: 'RELÓGIO', shield: 'ESCUDO', boost: 'TURBO', rapid: 'RAJADA', mine: 'MINA' };
  const SPARKS = [['#ffd23f', '#ff5e5b'], ['#4fc3f7', '#ffffff'], ['#ff7ac0', '#ffffff']];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, angle = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (k, dt) => 1 - Math.exp(-k * dt);
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const mixc = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
  const wave = (x, z) => Math.sin(x * .043 + 1.3) * Math.cos(z * .051) + .5 * Math.sin(x * .09 - z * .07) + .25 * Math.sin(z * .17 + x * .03);

  // ---------- quadros do servidor (20 por segundo), lidos 75 ms atrás ----------
  class Snapshots {
    constructor() { this.list = []; }
    push(world) { const n = this.list.length; if (!world || n && this.list[n - 1].world === world) return; this.list.push({ at: performance.now(), world }); if (n > 6) this.list.shift(); }
    read(now) {
      const L = this.list; if (!L.length) return null; const t = now - 75; let a = L[0], b = a;
      for (const s of L) { if (s.at <= t) a = s; b = s; if (s.at >= t) break; }
      const f = clamp((t - a.at) / Math.max(1, b.at - a.at), 0, 1);
      return { world: b.world, time: lerp(a.world.time, b.world.time, f), karts: b.world.karts.map(k => {
        const o = a.world.karts.find(q => q.pid === k.pid); if (!o || Math.hypot(k.x - o.x, k.z - o.z) > 20) return { k, x: k.x, y: k.y, z: k.z, heading: k.heading, cut: true };
        return { k, x: lerp(o.x, k.x, f), y: lerp(o.y, k.y, f), z: lerp(o.z, k.z, f), heading: o.heading + angle(k.heading - o.heading) * f };
      }), shots: b.world.projectiles.map(p => { const o = p.id !== undefined && a.world.projectiles.find(q => q.id === p.id); return o ? { ...p, x: lerp(o.x, p.x, f), y: lerp(o.y, p.y, f), z: lerp(o.z, p.z, f) } : p; }) };
    }
  }

  // ---------- malhas do chão ----------
  class Ground {
    constructor() { this.p = []; this.c = []; this.u = []; this.i = []; this.tmp = new T.Color(); }
    vert(x, y, z, color, u, v) { this.p.push(x, y, -z); this.tmp.set(color); this.c.push(this.tmp.r, this.tmp.g, this.tmp.b); this.u.push(u || 0, v || 0); return this.p.length / 3 - 1; }
    // a,b = começo (esquerda, direita); c,d = mais à frente (esquerda, direita)
    quad(a, b, c, d) { this.i.push(a, b, d, a, d, c); }
    mesh(mat, o) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); g.computeVertexNormals();
      const m = new T.Mesh(g, mat); m.receiveShadow = true; m.userData.own = true; if (o && o.cast) m.castShadow = true; return m;
    }
  }
  function canvasTexture(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function groundTexture(kind) {
    return canvasTexture(512, 512, (x, w) => {
      const r = rng(77); x.fillStyle = '#fff'; x.fillRect(0, 0, w, w);
      const at = fn => { const px = r() * w, py = r() * w; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { x.save(); x.translate(px + ox, py + oy); fn(); x.restore(); } };
      if (kind === 'neon') { x.fillStyle = '#c9c6ff'; x.fillRect(0, 0, w, w); x.strokeStyle = '#ffffff'; x.lineWidth = 7; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, w); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); } return; }
      const dark = kind === 'neve' ? 'rgba(90,140,200,.2)' : kind === 'lava' ? 'rgba(20,0,10,.35)' : kind === 'praia' ? 'rgba(170,110,40,.25)' : 'rgba(10,70,20,.24)';
      for (let i = 0; i < 7; i++) { const a = 30 + r() * 46, b = 20 + r() * 26, q = r() * 3; at(() => { x.fillStyle = kind === 'neve' ? 'rgba(120,170,220,.12)' : 'rgba(255,255,255,.0)'; x.fillStyle = dark.replace(/[\d.]+\)$/, '.09)'); x.beginPath(); x.ellipse(0, 0, a, b, q, 0, TAU); x.fill(); }); }
      for (let i = 0; i < 46; i++) { const s = 6 + r() * 7; at(() => { x.strokeStyle = dark; x.lineWidth = 3.4; x.lineCap = 'round'; x.beginPath(); if (kind === 'lava') { x.moveTo(-s * 2, 0); x.lineTo(0, s * .6); x.lineTo(s * 1.6, -s * .4); } else if (kind === 'neve' || kind === 'praia') { x.arc(0, 0, s, Math.PI * 1.1, Math.PI * 1.9); } else for (const k of [-1, 0, 1]) { x.moveTo(k * 4, 0); x.lineTo(k * 9, -s * (k ? 1 : 1.5)); } x.stroke(); }); }
    }, true);
  }
  const roadTexture = () => canvasTexture(512, 512, (x, w) => { const r = rng(5); x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { x.fillStyle = r() > .5 ? 'rgba(0,0,20,.13)' : 'rgba(255,255,255,.9)'; const s = 2 + r() * 4; x.fillRect(r() * w, r() * w, s, s); } x.strokeStyle = 'rgba(0,0,20,.14)'; x.lineWidth = 3; for (let i = 0; i < 7; i++) { let a = r() * w, b = r() * w; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 4; j++) { a += (r() - .5) * 50; b += (r() - .5) * 50; x.lineTo(a, b); } x.stroke(); } }, true);
  const liquidTexture = lava => canvasTexture(512, 512, (x, w) => { const r = rng(9); x.fillStyle = lava ? '#ff6a1f' : '#35b9dd'; x.fillRect(0, 0, w, w); for (let i = 0; i < 26; i++) { const px = r() * w, py = r() * w, s = 16 + r() * 30; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { x.strokeStyle = lava ? (i % 3 ? '#ffb52e' : '#c42b1f') : i % 3 ? '#7fe3f2' : '#ffffff'; x.lineWidth = lava ? 9 : 5; x.lineCap = 'round'; x.beginPath(); x.arc(px + ox, py + oy, s, .4 + i, 2.1 + i); x.stroke(); } } }, true);
  const arrowTexture = (a, b) => canvasTexture(128, 128, x => { x.fillStyle = a; x.fillRect(0, 0, 128, 128); x.fillStyle = b; x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.moveTo(8, 84); x.lineTo(64, 22); x.lineTo(120, 84); x.lineTo(120, 120); x.lineTo(64, 60); x.lineTo(8, 120); x.closePath(); x.fill(); x.stroke(); }, true);
  const boxTexture = () => canvasTexture(256, 256, x => { const g = x.createLinearGradient(0, 0, 256, 256); ['#ff7ab8', '#ffce1f', '#35d07f', '#3db4f2', '#9b8cff'].forEach((c, i) => g.addColorStop(i / 4, c)); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#fff'; x.lineWidth = 20; x.strokeRect(10, 10, 236, 236); x.font = '900 190px Archivo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 30; x.lineJoin = 'round'; x.strokeStyle = INK; x.strokeText('?', 128, 138); x.fillStyle = '#fff'; x.fillText('?', 128, 138); });
  const signTexture = (text, bg, fg) => canvasTexture(1024, 192, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) for (const y of [0, h - 32]) { x.fillStyle = (i + j) % 2 ? INK : '#fff'; x.fillRect(i * 32, y + j * 16, 32, 16); } x.font = '900 104px Archivo, sans-serif'; if ('fontStretch' in x) x.fontStretch = 'expanded'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 18; x.lineJoin = 'round'; x.strokeStyle = INK; x.strokeText(text, w / 2, h / 2 + 6); x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + 6); });

  // Cenário por tema: [modelo, quantos, distância mínima e máxima da pista, escala mínima e máxima].
  const SETS = {
    aurora: [['celeiro', 4, 27, 50, 1, 1.2], ['arvore', 80, 17, 75, .9, 1.7], ['arvore2', 26, 17, 70, .9, 1.5], ['pinheiro', 50, 24, 95, 1, 1.9], ['arbusto', 60, 14.6, 40, .8, 1.3], ['flor', 110, 13.8, 30, .8, 1.5], ['feno', 22, 15.5, 40, .9, 1.2], ['pedra', 18, 15, 60, .8, 1.5]],
    neon: [['predio3', 16, 34, 95, .9, 1.5], ['predio', 30, 25, 90, .8, 1.4], ['predio2', 26, 23, 80, .8, 1.3], ['poste', 46, 14.4, 17, 1, 1.1]],
    neve: [['chale', 7, 24, 48, 1, 1.25], ['neve', 130, 16.5, 95, .9, 2], ['iglu', 9, 18, 44, .9, 1.3], ['boneco', 15, 15, 30, .9, 1.3], ['cristal', 30, 15.5, 60, .8, 1.7], ['pedra', 14, 16, 60, .8, 1.6]],
    praia: [['palmeira', 90, 15.5, 42, .9, 1.45], ['quiosque', 8, 19, 30, 1, 1.2], ['guardasol', 34, 16, 34, .9, 1.2], ['prancha', 14, 15, 28, .9, 1.1], ['pedra', 20, 16, 44, .8, 1.6], ['arbusto', 22, 15, 32, .8, 1.2]],
    forte: [['torre', 9, 14, 70, .9, 1.5], ['roxa', 70, 8, 90, .9, 1.7], ['pinheiro', 40, 10, 95, 1, 1.9], ['arbusto', 40, 5, 40, .8, 1.3], ['pedra', 16, 6, 60, .8, 1.5]],
    lava: [['espigao', 44, 12, 80, .9, 2.4], ['rocha', 44, 8, 60, .9, 2]],
  };

  class KartWorld3D {
    constructor(canvas, opts) {
      this.canvas = canvas; this.opts = opts || {}; this.alive = true; this.time = 0; this.last = performance.now(); this.g = null; this.matchId = this.mode = this.track = undefined;
      const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !this.opts.force });
      gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.autoClear = false;
      this.hudCanvas = document.createElement('canvas'); this.hudCanvas.id = 'kart-hud'; canvas.parentNode.insertBefore(this.hudCanvas, canvas.nextSibling); this.ctx = this.hudCanvas.getContext('2d');
      this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(62, 1, .4, 1100); this.buffer = new Snapshots();
      this.sun = new T.DirectionalLight('#fff', 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera; sc.left = sc.bottom = -42; sc.right = sc.top = 42; sc.near = 10; sc.far = 190; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .09;
      this.fill = new T.HemisphereLight('#fff', '#fff', 1); this.scene.add(this.sun, this.sun.target, this.fill);
      this.world = new T.Group(); this.scene.add(this.world); this.moving = new T.Group(); this.scene.add(this.moving);
      this.buildParticles(); this.karts = {}; this.cams = {}; this.prev = {}; this.seen = new Set(); this.flash = {}; this.posFlash = {}; this.pool = {}; this.roll = {}; this.images = {}; if (window.KartIcons) for (const n in NAMES) this.img('i' + n, () => window.KartIcons.item(n));
      this.steps = [1, .8, .65, .5]; this.step = 0; this.res = 0; this.frames = 0; this.cost = 0; this.hudAt = 0; this.shown = []; this.viewCount = 1;
      this.lost = e => { e.preventDefault(); this.fail('contexto perdido'); }; canvas.addEventListener('webglcontextlost', this.lost);
      this.loop = now => this.animate(now); this.raf = requestAnimationFrame(this.loop);
    }
    fail(why) { if (!this.alive) return; this.dispose(); if (this.opts.onFail) this.opts.onFail(why); }
    dispose() {
      if (!this.alive) return; this.alive = false; cancelAnimationFrame(this.raf); this.canvas.removeEventListener('webglcontextlost', this.lost);
      this.clear(); if (this.hudCanvas.parentNode) this.hudCanvas.parentNode.removeChild(this.hudCanvas); this.gl.dispose(); this.gl.forceContextLoss();
    }
    clear() {
      this.world.traverse(o => { if (o.userData.own) { o.geometry.dispose(); if (o.material.userData.own) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } } if (o.isInstancedMesh) o.dispose(); });
      this.world.clear(); this.moving.clear(); this.karts = {}; this.cams = {}; this.pool = {}; this.prev = {}; this.roll = {}; this.flash = {}; this.posFlash = {}; this.seen.clear(); this.buffer = new Snapshots();
    }
    update(g) { if (!g) return; if (g.matchId !== this.matchId || g.mode !== this.mode || (g.track || null) !== this.track) this.build(g); this.g = g; if (g.world) this.buffer.push(g.world); }

    // ==================== montagem da pista (uma vez por partida) ====================
    build(g) {
      this.matchId = g.matchId; this.mode = g.mode; this.track = g.track || null; this.clear();
      const m = this.map = W.map(g.track || (g.mode === 'battle' ? W.BATTLES[0] : W.RACES[0]).id); const th = this.theme = m.theme; this.kind = th.kind || m.id; this.rand = rng(4242 + m.id.length * 97);
      const night = !!th.night; this.scene.fog = new T.Fog(th.horizon, night ? 90 : 130, night ? 480 : 560);
      this.sun.color.set(this.kind === 'neon' ? '#c9c4ff' : this.kind === 'lava' ? '#ffc9a0' : this.kind === 'forte' ? '#ffe0c0' : '#fff6e0'); this.sun.intensity = Math.PI * (night ? .72 : .82);
      this.fill.color.set(night ? '#b9a8ff' : '#dcecff'); this.fill.groundColor.set(night ? '#7a5fb0' : '#c9c0e0'); this.fill.intensity = Math.PI * (night ? .5 : .4); this.sunDir = new V3(-.52, 1, .42).normalize();
      const tex = groundTexture(th.kind); this.groundMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: K.ramp, map: tex }); this.roadMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: K.ramp, map: roadTexture() });
      this.flatMat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: K.ramp, side: T.DoubleSide }); this.glowFlat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); for (const q of [this.groundMat, this.roadMat, this.flatMat, this.glowFlat]) q.userData.own = true;
      if (g.mode === 'race') this.buildRace(); else this.buildBattle();
      this.buildSky(); this.buildPads(); this.buildLife(); this.skid = this.buildSkids();
      try { this.gl.compile(this.scene, this.camera); } catch (e) { /* compila no primeiro quadro */ }
    }
    groundAt(x, z, y) { const h = W.ground(x, z, this.map.id, y === undefined ? Infinity : y); return h === null || h === undefined || h === -Infinity ? 0 : h; }
    // Remendo colado no chão: retângulo virado para `heading`, colorido por célula.
    patch(x, z, heading, w, len, nx, nz, lift, color, y) {
      const g = new Ground(), s = Math.sin(heading), c = Math.cos(heading), at = (i, j) => { const a = (i / nx - .5) * w, b = (j / nz - .5) * len, px = x + c * a + s * b, pz = z - s * a + c * b; return [px, this.groundAt(px, pz, y) + lift, pz]; };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = color(i, j); if (!q) continue; const v = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(e => { const p = at(e[0], e[1]); return g.vert(p[0], p[1], p[2], q, e[0] / nx, e[1] / nz); }); g.quad(v[0], v[1], v[2], v[3]); }
      return g;
    }
    add(o) { this.world.add(o); return o; }
    buildRace() {
      const m = this.map, th = this.theme, N = 480, P = [], half = W.ROAD_WIDTH / 2; for (let i = 0; i <= N; i++) P.push(m.point((i % N) / N, 0)); this.samples = P;
      const pt = (i, lat) => m.point((i % N) / N, lat), road = new Ground(), marks = new Ground(), grass = new Ground();
      // faixa entre duas distâncias laterais; cor por amostra
      const strip = (G, l0, l1, color, lift, drop, test) => { let a = -1, b = -1; for (let i = 0; i <= N; i++) { const p = pt(i, l0), q = pt(i, l1), ok = !test || test(i, p, q), col = color(Math.min(i, N - 1)); if (i && a >= 0 && ok) { const c = G.vert(p.x, p.y + lift, p.z, color(i - 1), l0 / 9, (i * m.length / N) / 12), d = G.vert(q.x, q.y + lift - (drop || 0), q.z, color(i - 1), l1 / 9, (i * m.length / N) / 12); G.quad(a, b, c, d); } a = b = -1; if (ok) { a = G.vert(p.x, p.y + lift, p.z, col, l0 / 9, (i * m.length / N) / 12); b = G.vert(q.x, q.y + lift - (drop || 0), q.z, col, l1 / 9, (i * m.length / N) / 12); } } };
      const rd = i => Math.floor(i / 8) % 2 ? th.road[0] : mixc(th.road[0], th.road[1], .6); for (let k = 0; k < 6; k++) strip(road, -half + k * 3, -half + k * 3 + 3, rd, 0);
      const rum = i => th.rumble[Math.floor(i / 2) % 2];
      for (const s of [-1, 1]) {
        const lo = (a, b) => s > 0 ? [a, b] : [-b, -a];
        let q = lo(half, half + 1.15); strip(marks, q[0], q[1], rum, .1); q = lo(half - .16, half + .06); strip(marks, q[0], q[1], () => INK, .12); q = lo(half + 1.1, half + 1.34); strip(marks, q[0], q[1], () => INK, .12);
        q = lo(half - .95, half - .6); strip(marks, q[0], q[1], () => th.line, .05);
        const free = lat => (i, a, b) => { const p = pt(i, s * lat); return m.nearest(p.x, p.z).distance > lat - .6; };
        q = lo(half + 1.3, 13); strip(grass, q[0], q[1], i => th.grass[Math.floor(i / 8) % 2], 0, 0, free(13)); q = lo(13, 18.5); strip(grass, q[0], q[1], i => th.grass[Math.floor(i / 8) % 2], 0, 0, free(18.5));
      }
      strip(marks, -.17, .17, () => th.line, .05, 0, i => Math.floor(i / 3) % 2 === 0);
      this.add(road.mesh(this.roadMat)); this.add(marks.mesh(this.flatMat)); const gm = this.add(grass.mesh(this.groundMat)); const uv = gm.geometry.attributes.uv, gp = gm.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i) / 16, gp.getZ(i) / 16);
      // largada quadriculada
      const st = pt(0, 0); this.add(this.patch(st.x, st.z, st.heading, W.ROAD_WIDTH - .4, 3, 12, 2, .09, (i, j) => (i + j) % 2 ? '#ffffff' : INK).mesh(this.flatMat));
      for (const s of m.shortcuts) this.add(this.patch(s.x, s.z, 0, s.width, s.depth, 14, 12, .05, (i, j) => { const x = s.x + ((i + .5) / 14 - .5) * s.width, z = s.z + ((j + .5) / 12 - .5) * s.depth; return m.nearest(x, z).distance < half + 1.2 ? null : (i + j) % 2 ? (th.dirt || '#d8a860') : mixc(th.dirt || '#d8a860', '#ffffff', .14); }).mesh(this.flatMat));
      this.terrainRace(P); this.buildFences(pt, N); this.buildTunnel(pt); this.buildStart(pt); this.props(d => d);
    }
    terrainRace(P) {
      const m = this.map, th = this.theme, pts = []; for (let i = 0; i < 240; i++) for (const lat of [-18, -9, 0, 9, 18]) { const p = m.point(i / 240, lat); if (Math.abs(lat) < 10 || m.nearest(p.x, p.z).distance > Math.abs(lat) - .6) pts.push(p); }
      const minY = Math.min(...P.map(p => p.y)), sea = this.sea = th.sea ? minY - 1.6 : null;
      const height = (x, z) => { let w = 0, h = 0, top = Infinity, d = Infinity; for (const p of pts) { const q = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z), k = 1 / (q * q + 1); w += k; h += p.y * k; if (q < 64) top = Math.min(top, p.y); d = Math.min(d, q); } d = Math.sqrt(d); h = Math.min(h / w, top) - .75; const n = wave(x, z);
        if (sea !== null) return d < 12 ? h : lerp(h, sea - 5, smooth(12, 34, d + n * 5)); return h + smooth(10, 60, d) * (this.kind === 'neon' ? 0 : n * 7 + 5); };
      this.terrain(height, 300, 260);
    }
    // Terreno em grade: fina perto da pista, e a altura fica guardada para pôr os objetos no chão.
    terrain(height, w, d) {
      const th = this.theme, step = 4, nx = Math.round(w * 2 / step), nz = Math.round(d * 2 / step), H = new Float32Array((nx + 1) * (nz + 1)), g = new Ground();
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -w + i * step, z = -d + j * step, h = H[j * (nx + 1) + i] = height(x, z), q = wave(x * 1.7, z * 1.7); g.vert(x, h, z, mixc(q > .1 ? th.grass[0] : th.grass[1], this.sea === null || this.sea === undefined ? th.far[0] : th.grass[0], smooth(0, 1.6, q) * .8), x / 16, -z / 16); }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; g.quad(a, a + 1, a + nx + 1, a + nx + 2); }
      this.add(g.mesh(this.groundMat));
      this.land = (x, z) => { const u = clamp((x + w) / step, 0, nx - .001), v = clamp((z + d) / step, 0, nz - .001), i = Math.floor(u), j = Math.floor(v), a = j * (nx + 1) + i; return lerp(lerp(H[a], H[a + 1], u - i), lerp(H[a + nx + 1], H[a + nx + 2], u - i), v - j); };
      if (this.sea !== null && this.sea !== undefined) { const t = this.liquid = liquidTexture(this.kind === 'lava'); t.repeat.set(70, 70); const q = new T.Mesh(new T.PlaneGeometry(1800, 1800), new T.MeshBasicMaterial({ map: t })); q.material.userData.own = q.userData.own = true; q.rotation.x = -Math.PI / 2; q.position.y = this.sea; this.add(q); } else this.liquid = null;
    }
    // Mureta colorida no limite onde o kart para.
    buildFences(pt, N) {
      const m = this.map, th = this.theme, list = [[], []], cut = p => m.shortcuts.some(s => Math.abs(p.x - s.x) < s.width / 2 + 1 && Math.abs(p.z - s.z) < s.depth / 2 + 1);
      for (const s of [-1, 1]) for (let i = 0; i < N; i += 2) { const a = pt(i, s * 13.4), b = pt(i + 2, s * 13.4), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, len = Math.hypot(b.x - a.x, b.z - a.z); if (len < .8 || m.nearest(mx, mz).distance < 12.7 || cut(a) || cut(b)) continue; list[(i / 2) % 2].push({ x: mx, y: (a.y + b.y) / 2 + .42, z: -mz, r: -Math.atan2(b.x - a.x, b.z - a.z), s: [1, 1, len * 1.01] }); }
      const geo = c => { const b = new K.Build(); b.add(new T.BoxGeometry(.5, .95, 1), c); b.add(new T.BoxGeometry(.66, .2, 1), '#ffffff', { p: [0, .5, 0] }); return b.geo(); };
      const night = th.night; list.forEach((l, i) => this.add(K.many(geo(th.rumble[i]), l, { mat: night ? K.glow : K.toon, shadow: false })));
      // placas de seta nas curvas fechadas, do lado de fora
      const left = [], right = []; for (let i = 0; i < N; i += 5) { const turn = angle(pt(i + 6, 0).heading - pt(i, 0).heading) / (6 * m.length / N); if (Math.abs(turn) < .026) continue; const s = turn > 0 ? -1 : 1, p = pt(i + 3, s * 15); if (m.nearest(p.x, p.z).distance < 14 || cut(p)) continue; (turn > 0 ? right : left).push({ x: p.x, y: p.y - .1, z: -p.z, r: -p.heading + Math.PI - s * .35 }); }
      if (left.length) this.add(K.many(K.propGeo('placa'), left)); if (right.length) this.add(K.many(K.propGeo('placaD'), right));
    }
    buildTunnel(pt) {
      const at = { aurora: .44, neon: .44, neve: .53, praia: .345 }[this.map.id]; if (at === undefined) return; const N = 480, span = 11, c0 = Math.round(at * N), g = new Ground(), glow = new Ground(), A = 14, rx = 14.6, ry = 10.5;
      const col = { aurora: ['#a5683a', '#8a5330'], neon: ['#2a2560', '#37307a'], neve: ['#bfe3fa', '#9ccdf0'], praia: ['#c98f5a', '#b47b48'] }[this.map.id], lit = { aurora: '#ffe28a', neon: '#3df0e0', neve: '#ffffff', praia: '#ffce1f' }[this.map.id];
      const shell = (G, i0, i1, k, color, skip) => { for (let i = i0; i < i1; i++) for (let a = 0; a < A; a++) { if (skip && skip(i, a)) continue; const v = [[i, a], [i, a + 1], [i + 1, a], [i + 1, a + 1]].map(e => { const q = e[1] / A * Math.PI, p = pt(c0 + e[0], Math.cos(q) * rx * k); return G.vert(p.x, pt(c0 + e[0], 0).y - .6 + Math.sin(q) * ry * k, p.z, color(i, a)); }); G.quad(v[0], v[1], v[2], v[3]); } };
      shell(g, -span, span, 1, (i, a) => col[(i + 20 + (this.kind === 'neon' ? 0 : a)) % 2]); for (let i = -span; i <= span; i += 4) shell(glow, i, Math.min(i + 1, span), .975, () => i / 4 % 2 && this.kind === 'neon' ? '#ff4fa3' : lit, (q, a) => this.kind !== 'neon' && (a < 5 || a > 8));
      this.add(g.mesh(this.flatMat, { cast: true })); this.add(glow.mesh(this.glowFlat));
      const rib = new K.Build(); rib.add(new T.TorusGeometry(1, .07, 8, 28, Math.PI), th2(this.theme, 1)); for (const i of [-span, span]) { const p = pt(c0 + i, 0), o = K.solid(rib.geo()); o.position.set(p.x, p.y - .6, -p.z); o.rotation.y = -p.heading; o.scale.set(rx, ry, 9); this.add(o); }
      this.tunnel = [at - span / N, at + span / N];
    }
    buildStart(pt) {
      const p = pt(0, 0), g = new T.Group(), b = new K.Build(), th = this.theme, X = 11.6; g.position.set(p.x, p.y, -p.z); g.rotation.y = -p.heading;
      for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) b.add(K.rbox(1.5, 1.5, 1.5, .12), i % 2 ? '#ffffff' : th.rumble[0], { p: [s * X, .6 + i * 1.5, 0] }); b.add(K.star(1, .4), C.yellow, { p: [s * X, 10.3, 0] }); } b.add(K.rbox(X * 2 + 2, 3.2, .8, .15), INK, { p: [0, 8.1, 0] }); g.add(b.obj());
      const mat = new T.MeshBasicMaterial({ map: signTexture('ARCADE KART', C.green, '#ffffff') }); mat.userData.own = true; for (const s of [0, Math.PI]) { const q = new T.Mesh(new T.PlaneGeometry(X * 2 + 1.4, 2.8), mat); q.userData.own = true; q.rotation.y = s; q.position.set(0, 8.1, s ? -.43 : .43); g.add(q); } this.add(g);
      // arquibancadas com torcida
      const fans = [[], []], tone = ['#ff6a5c', '#ffce1f', '#3db4f2', '#35d07f', '#ff7ab8', '#9b8cff', '#ffffff'], stand = new K.Build(); for (let r = 0; r < 4; r++) { stand.add(new T.BoxGeometry(3, .9 + r * .9, 30), r % 2 ? '#e4e2d9' : '#ffffff', { p: [r * 2, (.9 + r * .9) / 2 - .8, 0] }); } stand.add(new T.BoxGeometry(.5, 7, 31), th.rumble[0], { p: [7.6, 2, 0] }); stand.add(new T.BoxGeometry(9.4, .4, 31), th.rumble[0], { p: [3.4, 7.6, 0] }); for (const q of [-14, 0, 14]) stand.add(new T.CylinderGeometry(.14, .14, 7.6, 6), INK, { p: [-.8, 3.6, q] }); const sg = stand.geo();
      const L = this.map.length; for (const q of [[1, 20], [-1, 20], [1, -22]]) { const a = this.map.point(((q[1] / L) % 1 + 1) % 1, q[0] * 16.5), e = this.map.point(((q[1] / L) % 1 + 1) % 1, q[0] * 24); if (this.map.nearest(e.x, e.z).distance < 21) continue; const o = K.solid(sg); o.position.set(a.x, a.y, -a.z); o.rotation.y = -a.heading + (q[0] > 0 ? 0 : Math.PI); this.add(o); o.updateMatrixWorld(); for (let r = 0; r < 4; r++) for (let i = 0; i < 15; i++) { if (this.rand() < .16) continue; const v = new V3(r * 2 - .2, .1 + r * .9, -14 + i * 2).applyMatrix4(o.matrixWorld); fans[(r + i) % 2].push({ x: v.x, y: v.y, z: v.z, r: o.rotation.y, s: 1.15, c: tone[Math.floor(this.rand() * 7)] }); } }
      this.fans = fans.filter(l => l.length).map(l => this.add(K.many(K.propGeo('gente'), l, { shadow: false, ink: K.inkThin })));
    }
    // Espalha o cenário sem encostar na pista nem um no outro.
    props() {
      const m = this.map, set = SETS[this.kind] || SETS.aurora, r = this.rand, used = [], race = this.mode === 'race', half = m.width / 2, dist = (x, z) => race ? m.nearest(x, z).distance : Math.max(Math.abs(x), Math.abs(z)) - half;
      const big = { celeiro: 8, predio: 7, predio2: 8, predio3: 6, chale: 7, torre: 5, quiosque: 4, iglu: 4, farol: 8 };
      for (const q of set) { const list = []; for (let n = 0; n < q[1]; n++) for (let t = 0; t < 14; t++) {
        let x, z; if (race) { const p = m.point(r(), (r() < .5 ? -1 : 1) * lerp(q[2], q[3], r() * r())); x = p.x; z = p.z; } else { const a = r() * TAU, e = half + lerp(q[2], q[3], r()), k = e / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); x = Math.cos(a) * k; z = Math.sin(a) * k; }
        const rad = (big[q[0]] || 1.3), d = dist(x, z); if (d < q[2] - .4 || d < 12.9 + rad * .7 && race) continue; const y = this.land(x, z), sea = this.sea; if (sea !== null && sea !== undefined && y < sea + .5 && this.kind !== 'lava') continue; if (used.some(u => Math.hypot(u[0] - x, u[1] - z) < u[2] + rad)) continue; used.push([x, z, rad]);
        list.push({ x, y: (race && d < 18.3 ? this.groundAt(x, z) : y) - .12, z: -z, r: big[q[0]] ? Math.round(r() * 4) * Math.PI / 2 + r() * .2 : r() * TAU, s: lerp(q[4], q[5], r()) }); break; }
        if (list.length) this.add(K.many(K.propGeo(q[0]), list)); }
    }
    buildBattle() {
      const m = this.map, th = this.theme, w = m.width, half = w / 2, lava = this.kind === 'lava', n = Math.round(w / 5);
      this.add(this.patch(0, 0, 0, w, w, n, n, 0, (i, j) => (i + j) % 2 ? th.road[0] : th.road[1], 0).mesh(this.roadMat));
      this.sea = lava ? -7 : null; const height = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)) - half, q = wave(x, z); return d < 4 ? -.5 : lava ? lerp(-.5, -14 + q * 9, smooth(4, 22, d)) : -.5 + smooth(6, 60, d) * (q * 8 + 7); }; this.terrain(height, 220, 220);
      // paredes: blocos com ameias
      const wall = [], top = []; for (const b of m.barriers) { const nx = Math.max(1, Math.round(b.width / 5)), nz = Math.max(1, Math.round(b.depth / 5)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = b.x + ((i + .5) / nx - .5) * b.width, z = b.z + ((j + .5) / nz - .5) * b.depth; wall.push({ x, y: b.height / 2 - .3, z: -z, s: [b.width / nx, b.height + .4, b.depth / nz], c: (i + j) % 2 ? '#ffffff' : '#e6e2ee' }); if ((i + j) % 2) top.push({ x, y: b.height + .5, z: -z, s: [Math.max(1.2, b.width / nx * .7), 1.2, Math.max(1.2, b.depth / nz * .7)] }); } }
      const box = c => { const b = new K.Build(); b.add(new T.BoxGeometry(1, 1, 1), c); b.add(new T.BoxGeometry(1.03, .12, 1.03), K.shade(c, .3), { p: [0, .46, 0] }); return b.geo(); }, wc = th.wall || ['#a79ccf', '#8d84b8']; this.add(K.many(box(wc[0]), wall)); if (top.length) this.add(K.many(box(wc[1]), top));
      for (const p of m.platforms) { const b = new K.Build(), o = new T.BoxGeometry(p.width, .7, p.depth); b.add(o, mixc(th.road[1], '#ffffff', .25), { p: [0, -.35, 0] }); for (const s of [-1, 1]) { b.add(new T.BoxGeometry(p.width + .1, .3, .5), th.rumble[0], { p: [0, .02, s * (p.depth / 2 - .2)] }); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(K.rbox(1.4, p.y, 1.4, .12), wc[0], { p: [sx * (p.width / 2 - 1), -p.y / 2 - .3, sz * (p.depth / 2 - 1)] }); const q = b.obj({ receive: true }); q.position.set(p.x, p.y, -p.z); this.add(q); }
      const liquid = liquidTexture(true); this.pools = liquid; const mat = new T.MeshBasicMaterial({ map: liquid }); mat.userData.own = true; liquid.repeat.set(2, 2);
      for (const h of m.hazards) { const q = new T.Mesh(new T.CircleGeometry(h.radius, 36), mat); q.userData.own = true; q.rotation.x = -Math.PI / 2; q.position.set(h.x, .07, -h.z); this.add(q); const b = new K.Build(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.add(new T.DodecahedronGeometry(.75, 0), i % 2 ? '#5d3f48' : '#7a5058', { p: [Math.cos(a) * h.radius, .1, Math.sin(a) * h.radius], s: [1, .7, 1], r: [0, i, 0] }); } const o = b.obj(); o.position.set(h.x, 0, -h.z); this.add(o); }
      this.props(); this.fans = [];
      if (lava) { const b = new K.Build(); b.add(new T.CylinderGeometry(26, 120, 110, 14, 4), '#4b2c38'); b.add(new T.CylinderGeometry(27, 27, 6, 14), '#ff7a1f', { p: [0, 55, 0] }); const v = b.obj({ shadow: false }); v.position.set(60, 20, -330); this.add(v); }
      for (const s of [-1, 1]) for (const q of [-1, 1]) { const b = new K.Build(); b.add(K.cyl(.14, .18, 9, 8), '#e8e6dc', { p: [0, 4.5, 0] }); b.add(K.rbox(3.2, 2, .1, .04), (s * q > 0 ? th.rumble[0] : C.yellow), { p: [1.7, 7.9, 0] }); b.add(K.star(.66, .1), '#ffffff', { p: [1.7, 7.9, .1] }); b.add(K.ball(.35, 10, 8), C.yellow, { p: [0, 9.1, 0] }); const o = b.obj(); o.position.set(s * (half + .5), 3, -q * (half + .5)); this.add(o); }
    }
    buildSky() {
      const th = this.theme, g = new T.SphereGeometry(900, 32, 24), p = g.attributes.position, c = [], col = new T.Color(), A = new T.Color(th.sky[0]), B = new T.Color(th.sky[1]), D = new T.Color(th.horizon);
      for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 900; if (h < .02) col.copy(D); else if (h < .28) col.copy(D).lerp(B, smooth(.02, .28, h)); else col.copy(B).lerp(A, smooth(.28, .75, h)); c.push(col.r, col.g, col.b); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false }); mat.userData.own = true; this.dome = new T.Mesh(g, mat); this.dome.userData.own = true; this.dome.renderOrder = -10; this.add(this.dome);
      const flat = new T.MeshToonMaterial({ vertexColors: true, gradientMap: K.ramp, fog: false }), r = this.rand, list = []; flat.userData.own = true; const inkFar = K.inkFar;
      if (!th.sea && this.kind !== 'neon') for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 17; i++) { const a = (i + r() * .5 + ring * .5) / 17 * TAU, d = 390 + ring * 90, s = .9 + r() * .9 + ring * .5; list.push({ x: Math.cos(a) * d, y: -14, z: Math.sin(a) * d, r: r() * 6, s: [s, s * (.8 + r() * .5), s], c: mixc(th.mountains[ring ? 0 : 1], th.horizon, ring ? .35 : .12) }); }
      if (list.length) this.add(K.many(K.propGeo('monte'), list, { mat: flat, shadow: false, ink: inkFar }));
      if (this.kind === 'neon') { const city = [], glowy = []; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, d = 330 + r() * 70; city.push({ x: Math.cos(a) * d, y: 0, z: Math.sin(a) * d, r: -a, s: [2.4 + r() * 2, 2 + r() * 2.4, 2.4], c: '#8a7fd0' }); } this.add(K.many(K.propGeo('predio'), city, { mat: flat, shadow: false, ink: inkFar })); const st = new K.Build(); st.add(new T.OctahedronGeometry(1, 0), '#ffffff'); for (let i = 0; i < 170; i++) { const a = r() * TAU, e = .2 + r() * 1.2, d = 780; glowy.push({ x: Math.cos(a) * Math.cos(e) * d, y: Math.sin(e) * d, z: Math.sin(a) * Math.cos(e) * d, s: 1 + r() * 1.8 }); } const gm = new T.MeshBasicMaterial({ vertexColors: true, fog: false }); gm.userData.own = true; this.add(K.many(st.geo(), glowy, { mat: gm, ink: false, shadow: false })); this.ferris(gm); }
      const cl = []; if (this.kind !== 'neon') for (let i = 0; i < 26; i++) { const a = r() * TAU, d = 220 + r() * 300, s = 2.2 + r() * 3.6; cl.push({ x: Math.cos(a) * d, y: 78 + r() * 110, z: Math.sin(a) * d, r: -a + Math.PI / 2, s: [s * 1.5, s, s], c: this.kind === 'lava' ? '#8a3a48' : mixc('#ffffff', th.horizon, r() * .5) }); } this.clouds = cl.length ? this.add(K.many(K.propGeo('nuvem'), cl, { mat: flat, shadow: false, ink: inkFar })) : null;
      // enfeites únicos de cada pista
      this.spin = []; this.float = []; const put = (name, x, y, z, s, ry) => { const o = K.solid(K.propGeo(name)); o.position.set(x, y, -z); o.scale.setScalar(s); o.rotation.y = ry || 0; this.add(o); return o; };
      if (this.map.id === 'aurora') { for (const q of [[-40, 46, 20, 1.6], [70, 62, -10, 2], [10, 54, 90, 1.5], [-120, 66, -40, 1.8], [150, 58, 70, 1.7]]) this.float.push(put('balao', q[0], q[1], q[2], q[3])); this.windmills(); }
      if (this.kind === 'forte') for (const q of [[-80, 48, 90, 1.6], [90, 56, 80, 2]]) this.float.push(put('balao', q[0], q[1], q[2], q[3]));
      if (th.sea) { let n = 0; for (let t = 0; t < 400 && n < 15; t++) { const x = (r() - .5) * 480, z = (r() - .5) * 420; if (this.map.nearest(x, z).distance < 55 || this.land(x, z) > this.sea - 1) continue; this.float.push(put('veleiro', x, this.sea - .3, z, 1.5 + r() * 1.4, r() * 6)); n++; } let best = null; for (let t = 0; t < 600; t++) { const x = (r() - .5) * 300, z = (r() - .5) * 220, d = this.map.nearest(x, z).distance; if (d > 30 && d < 46 && (!best || Math.hypot(x, z) < best[2])) best = [x, z, Math.hypot(x, z)]; } if (best) put('farol', best[0], this.sea + 1, best[1], 1.5); }
    }
    ferris(mat) { const m = this.map; let best = null; for (let t = 0; t < 900; t++) { const x = (this.rand() - .5) * 260, z = (this.rand() - .5) * 200, d = m.nearest(x, z).distance; if (d > 30 && (!best || d > best[2])) best = [x, z, d]; } if (!best) return; const R = 20, b = new K.Build(), c = ['#ff4fa3', '#3df0e0', '#ffe14d', '#9b8cff']; for (const q of [R, R * .7]) b.add(new T.TorusGeometry(q, .4, 6, 40), q === R ? c[0] : c[1]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.add(new T.BoxGeometry(R, .3, .3), c[i % 4], { p: [Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0], r: [0, 0, a] }); b.add(K.ball(1.6, 10, 8), c[i % 4], { p: [Math.cos(a) * R, Math.sin(a) * R, 0] }); } const o = K.solid(b.geo(), { mat: K.glow, shadow: false }); o.position.set(best[0], R + 6, -best[1]); this.add(o); this.ferrisWheel = o; const l = new K.Build(); for (const s of [-1, 1]) l.add(K.cyl(.5, .7, R + 9, 8), '#6a6fa8', { p: [s * 6, 12, -2], r: [0, 0, s * .3] }); const q = l.obj(); q.position.set(best[0], 0, -best[1]); this.add(q); }
    windmills() { const m = this.map; let n = 0; const done = []; for (let t = 0; t < 500 && n < 4; t++) { const p = m.point(this.rand(), (this.rand() < .5 ? -1 : 1) * (30 + this.rand() * 26)); if (m.nearest(p.x, p.z).distance < 27 || done.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 70)) continue; done.push(p); n++; const y = this.land(p.x, p.z), b = new K.Build(); b.add(K.lathe([[3, 0], [2.1, 11], [2.3, 11.2], [.01, 14.4]], 12), '#fff6e6'); b.add(K.cone(2.7, 3, 12), '#e2432f', { p: [0, 12.8, 0] }); b.add(K.rbox(1.4, 2.4, .3, .1), '#8a5330', { p: [0, 1.2, 3] }); const o = b.obj(); const near = m.nearest(p.x, p.z); o.position.set(p.x, y - .5, -p.z); o.rotation.y = Math.atan2(near.x - p.x, -(near.z - p.z)); this.add(o); const s = new K.Build(); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; s.add(K.rbox(1.7, 7.4, .16, .05), i % 2 ? '#ffce1f' : '#ffffff', { p: [Math.sin(a) * 4.6, Math.cos(a) * 4.6, 0], r: [0, 0, -a] }); } s.add(K.ball(.7, 10, 8), '#e2432f'); const w = s.obj(); w.position.set(0, 11, 2.9); o.add(w); this.spin.push(w); } }
    buildPads() {
      const m = this.map; this.padTex = arrowTexture('#ff8a1f', '#ffe14d'); this.padTex.repeat.set(1, 2); const mat = new T.MeshBasicMaterial({ map: this.padTex }); mat.userData.own = true;
      for (const b of m.boosts) { const n = m.nearest ? m.nearest(b.x, b.z).heading : (b.heading || 0), g = this.patch(b.x, b.z, n, 4.8, 6.4, 4, 5, .1, () => '#ffffff', b.y + 2); this.add(g.mesh(mat)); this.add(this.patch(b.x, b.z, n, 5.4, 7, 4, 5, .07, () => INK, b.y + 2).mesh(this.flatMat)); }
      for (const r of m.ramps) this.buildRamp(r);
      this.springs = m.springs.map(s => { const o = K.spring(this.theme.kind); o.root.position.set(s.x, this.groundAt(s.x, s.z, s.y + 2) - .05, -s.z); this.add(o.root); o.root.scale.setScalar(.95); return Object.assign(o, { x: s.x, z: s.z, hit: 9 }); });
    }
    buildRamp(r) {
      const g = new Ground(), side = new Ground(), nz = 14, nx = 4, s = Math.sin(r.heading), c = Math.cos(r.heading), th = this.theme, at = (u, v) => { const a = (u - .5) * (r.width - .04), b = (v - .5) * (r.length - .04), x = r.x + c * a + s * b, z = r.z - s * a + c * b; let h = this.groundAt(x, z); return [x, Math.min(h, r.y + r.height + 4) + .06, z]; };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = Math.floor(j / 2) % 2 ? th.rumble[0] : '#ffffff', v = [[i, j], [i + 1, j], [i, j + 1], [i + 1, j + 1]].map(e => { const p = at(e[0] / nx, e[1] / nz); return g.vert(p[0], p[1], p[2], q); }); g.quad(v[0], v[1], v[2], v[3]); }
      const drop = 5, line = (pts) => { for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], v = [side.vert(a[0], a[1] - drop, a[2], '#4b4a5c'), side.vert(b[0], b[1] - drop, b[2], '#4b4a5c'), side.vert(a[0], a[1] - .3, a[2], '#4b4a5c'), side.vert(b[0], b[1] - .3, b[2], '#4b4a5c')]; side.quad(v[0], v[1], v[2], v[3]); const t = [side.vert(a[0], a[1] - .3, a[2], C.yellow), side.vert(b[0], b[1] - .3, b[2], C.yellow), side.vert(a[0], a[1] + .05, a[2], C.yellow), side.vert(b[0], b[1] + .05, b[2], C.yellow)]; side.quad(t[0], t[1], t[2], t[3]); } };
      const L = [], Q = [], E = []; for (let j = 0; j <= nz; j++) { L.push(at(0, j / nz)); Q.push(at(1, j / nz)); } for (let i = 0; i <= nx; i++) E.push(at(i / nx, 1)); line(L); line(Q); if (this.mode === 'race') line(E);
      this.add(g.mesh(this.flatMat, { cast: true })); this.add(side.mesh(this.flatMat));
    }
    // Moedas, caixas e obstáculos.
    buildLife() {
      const m = this.map; this.coinList = m.coins.map(c => ({ x: c.x, y: c.y, z: -c.z })); this.coins = this.coinList.length ? K.many(K.coinGeo(), this.coinList, { ink: K.inkThin }) : null; if (this.coins) { this.moving.add(this.coins); this.coins.children.forEach(o => { o.frustumCulled = false; }); }
      this.boxMat = this.boxMat || new T.MeshBasicMaterial({ map: boxTexture(), transparent: true, opacity: .86 }); this.boxGeo = this.boxGeo || new T.BoxGeometry(1.5, 1.5, 1.5); this.boxes = m.pickups.map(p => { const o = new T.Group(), a = new T.Mesh(this.boxGeo, this.boxMat), e = new T.Mesh(K.boxGeo(), K.ink); a.castShadow = true; o.add(a, e); o.userData = { s: 1 }; o.position.set(p.x, p.y, -p.z); this.moving.add(o); return o; });
      this.actors = m.actors.map(a => { const o = K.actor(a.type); this.moving.add(o.root); return { a, o }; });
    }
    buildSkids() { const n = 700, g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(n * 12), 3), ix = []; for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2); p.setUsage(T.DynamicDrawUsage); g.setAttribute('position', p); g.setIndex(ix); const mat = new T.MeshBasicMaterial({ color: '#1c1a2c', transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mat.userData.own = true; const m = new T.Mesh(g, mat); m.userData.own = true; m.frustumCulled = false; this.add(m); return { p, n, i: 0, last: {} }; }
    skidMark(key, x, y, z, rx, rz) { const S = this.skid, w = .24, a = [x - rx * w, y, z - rz * w, x + rx * w, y, z + rz * w], l = S.last[key]; if (l && Math.hypot(l[0] - a[0], l[2] - a[2]) < .5) return; if (l && Math.hypot(l[0] - a[0], l[2] - a[2]) < 5) { S.p.array.set(l, S.i * 12); S.p.array.set(a, S.i * 12 + 6); S.i = (S.i + 1) % S.n; S.p.needsUpdate = true; } S.last[key] = a; }

    // ==================== partículas ====================
    buildParticles() {
      const mk = (geo, n) => { const a = new T.InstancedMesh(geo, K.glow, n), e = new T.InstancedMesh(geo, K.inkThin, n); a.instanceMatrix.setUsage(T.DynamicDrawUsage); a.setColorAt(0, new T.Color('#fff')); e.instanceMatrix = a.instanceMatrix; a.frustumCulled = e.frustumCulled = false; this.scene.add(a, e); return { a, e, n, list: [] }; };
      const p = new K.Build(); p.add(new T.IcosahedronGeometry(.5, 1), '#ffffff'); const s = new K.Build(); s.add(K.star(.6, .22), '#ffffff'); this.puffs = mk(p.geo(), 420); this.stars = mk(s.geo(), 220);
    }
    emit(x, y, z, o) { const P = o.star ? this.stars : this.puffs; if (P.list.length >= P.n) P.list.shift(); P.list.push({ x, y, z: -z, life: o.life || .5, max: o.life || .5, vx: o.vx || 0, vy: o.vy || 0, vz: -(o.vz || 0), g: o.g || 0, size: o.size || .5, grow: o.grow || 0, col: new T.Color(o.col || '#fff'), r: Math.random() * 6, w: (Math.random() - .5) * 12 }); }
    burst(x, y, z, n, o) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (o.speed || 6) * (.4 + Math.random() * .6); this.emit(x, y, z, { ...o, vx: Math.cos(a) * s + (o.vx || 0), vz: Math.sin(a) * s + (o.vz || 0), vy: (o.up || 4) * (.4 + Math.random() * .8), col: o.cols ? o.cols[i % o.cols.length] : o.col }); } }
    stepParticles(dt) {   // perto da câmera a partícula encolhe, para nunca tapar a tela
      const eyes = Object.keys(this.cams).map(i => this.cams[i].pos).filter(Boolean), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), A = new V3(), B = new V3(); for (const P of [this.puffs, this.stars]) { let n = 0; P.list = P.list.filter(p => (p.life -= dt) > 0); for (const p of P.list) { p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; const t = 1 - p.life / p.max, s = p.size * (1 + p.grow * t) * (t < .6 ? 1 : 1 - (t - .6) / .4) * eyes.reduce((v, e) => Math.min(v, clamp((Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) - 2) / 5, 0, 1)), 1); M.compose(A.set(p.x, p.y, p.z), Q.setFromEuler(E.set(0, this.camera.rotation.y, p.r)), B.setScalar(Math.max(.001, s))); P.a.setMatrixAt(n, M); P.a.setColorAt(n, p.col); n++; } P.a.count = P.e.count = n; P.a.visible = P.e.visible = n > 0; P.a.instanceMatrix.needsUpdate = true; if (P.a.instanceColor) P.a.instanceColor.needsUpdate = true; }
    }
    shake(karts, x, z, v) { for (const t of karts) { const c = this.cams[t.k.pid]; if (c && Math.hypot(t.x - x, t.z - z) < 5) c.shake = Math.max(c.shake, v); } }

    // ==================== karts ====================
    poseKart(t, dt, playing) {
      const k = t.k, id = k.pid, key = [k.kart, k.driver, k.color].join(); let o = this.karts[id]; if (!o || o.key !== key) { if (o) this.moving.remove(o.m.root); const m = K.kart(k.kart || 0, k.driver || 0, k.color || C.red); m.root.rotation.order = 'YXZ'; m.body.rotation.order = 'YXZ'; this.moving.add(m.root); o = this.karts[id] = { key, m, pitch: 0, roll: 0, yaw: 0, lean: 0, steer: 0, wheel: 0, squash: 0, vy: 0, wing: 0, spin: 0, trick: 0 }; }
      o.live = true; const m = o.m, s = Math.sin(t.heading), c = Math.cos(t.heading), air = (k.air || 0) > .04, gy = this.groundAt(t.x, t.z, t.y + 1.2), up = t.y - gy; let pitch = 0, roll = 0;
      if (!air && up < .8) { const a = this.groundAt(t.x + s * 1.3, t.z + c * 1.3, t.y + 1.6), b = this.groundAt(t.x - s * 1.3, t.z - c * 1.3, t.y + 1.6), l = this.groundAt(t.x - c, t.z + s, t.y + 1.6), r = this.groundAt(t.x + c, t.z - s, t.y + 1.6); if (Math.abs(a - b) < 2.6) pitch = Math.atan2(a - b, 2.6); if (Math.abs(r - l) < 1.4) roll = Math.atan2(r - l, 2); } else pitch = clamp((k.vy || 0) * .035, -.4, .45);
      const e = ease(13, dt); o.pitch = lerp(o.pitch, pitch, e); o.roll = lerp(o.roll, roll, e); o.steer = lerp(o.steer, k.steer || 0, ease(14, dt)); const drift = k.driftDir || 0, sp = k.speed || 0; o.yaw = lerp(o.yaw, drift * .42 + o.steer * .05, ease(9, dt)); o.lean = lerp(o.lean, (drift * .1 + o.steer * .05) * Math.min(1, sp / 14), ease(8, dt));
      if (o.air && !air) o.squash = 1; o.air = air; o.squash = Math.max(0, o.squash - dt * 3.4); o.wheel -= sp * dt;
      const hurt = (k.stun > 0 || k.slip > 0) && !(k.respawn > 0); o.spin = hurt ? o.spin + dt * 11 : o.spin > 0 ? (o.spin % TAU > .3 ? o.spin + dt * 13 : 0) : 0; if (k.trick && !o.hadTrick) o.trick = .001; o.hadTrick = !!k.trick; if (o.trick) { o.trick += dt * 1.9; if (o.trick >= 1) o.trick = 0; }
      m.root.position.set(t.x, t.y, -t.z); m.root.rotation.set(o.pitch, -t.heading, o.roll); m.root.visible = !(k.respawn > 0 && Math.floor(this.time * 10) % 2);
      const q = Math.sin(o.squash * Math.PI) * .2, idle = playing ? Math.sin(this.time * 31 + id.length) * .012 : Math.sin(this.time * 26) * .018; m.body.scale.set(1 + q * .6, 1 - q + idle, 1 + q * .6); m.body.position.y = drift ? .04 : 0; m.body.rotation.set((k.boost > 0 ? .07 : 0) + (sp > 3 && k.brake ? -.05 : 0), -(o.yaw + o.spin + o.trick * TAU), -o.lean + (o.trick ? Math.sin(o.trick * Math.PI) * .25 : 0));
      m.back.rotation.set(o.wheel / m.backR, 0, 0); m.back.position.y = m.backR; for (const f of m.front) { f.g.rotation.y = -(o.steer * .42 - drift * .3); f.m.rotation.x = o.wheel / m.frontR; }
      m.head.rotation.set(0, -(o.steer * .35 + drift * .3), o.steer * .06); m.pilot.rotation.z = -o.steer * .08 - drift * .1; if (k.finished) m.head.rotation.x = Math.sin(this.time * 9) * .12;
      const open = air && (k.air > .5 || up > 2.6); o.wing = lerp(o.wing, open ? 1 : 0, ease(open ? 12 : 16, dt)); m.wing.visible = o.wing > .04; m.wing.scale.setScalar(Math.max(.05, o.wing)); m.wing.rotation.z = Math.sin(this.time * 4) * .05;
      m.shield.visible = k.shield > 0 && !this.calm; if (k.shield > 0) m.shield.scale.setScalar(1 + Math.sin(this.time * 7) * .04 + (k.shield < 1 && Math.floor(this.time * 9) % 2 ? .1 : 0));
      if (!air && (drift && sp > 9 || hurt && sp > 4)) for (const w of [-1, 1]) { const h = t.heading + o.yaw, rx = Math.cos(h), rz = -Math.sin(h), x = t.x + rx * w * .95 - Math.sin(h) * .95, z = t.z + rz * w * .95 - Math.cos(h) * .95; this.skidMark(id + w, x, this.groundAt(x, z, t.y + 1) + .09, -z, rx, -rz); } else { delete this.skid.last[id + '1']; delete this.skid.last[id + '-1']; }
      o.up = up;
    }
    effects(snap, karts, g, dt) {
      if (!snap || g.phase !== 'playing') return; const time = snap.world.time, W2 = '#ffffff';
      for (const t of karts) {
        const k = t.k, s = Math.sin(t.heading), c = Math.cos(t.heading), sp = k.speed || 0, drift = k.driftDir || 0, rnd = Math.random, ground = !(k.air > .05); if (k.respawn > 0) { (this.prev[k.pid] = this.prev[k.pid] || { lap: k.lap, position: k.position }).respawn = k.respawn; continue; }
        const rate = dt * 60, often = q => rnd() < q * rate;
        if (drift && sp > 9 && ground) { const lv = k.driftCharge >= 2.3 ? 2 : k.driftCharge >= 1.4 ? 1 : 0, cols = SPARKS[lv]; if (k.driftCharge >= .65) for (const w of [-1, 1]) if (often(.55 + lv * .2)) this.emit(t.x + c * w * 1.05 - s * 1.3, t.y + .2, t.z - s * w * 1.05 - c * 1.3, { life: .22 + rnd() * .2, size: .3 + lv * .1, vx: -s * 6 + (rnd() - .5) * 6, vz: -c * 6 + (rnd() - .5) * 6, vy: 2 + rnd() * (3 + lv), g: 12, col: cols[rnd() < .6 ? 0 : 1], star: true }); if (often(.5)) this.emit(t.x - s * 1.5 + c * drift * .9, t.y + .25, t.z - c * 1.5 - s * drift * .9, { life: .45, size: .5, grow: 1.5, vy: 1.3, vx: -s * 2, vz: -c * 2, col: W2 }); }
        if (this.mode === 'race' && ground && sp > 4 && often(.45) && this.map.nearest(t.x, t.z).distance > W.ROAD_WIDTH / 2 + 1) this.emit(t.x - s * 1.4 + (rnd() - .5), t.y + .2, t.z - c * 1.4 + (rnd() - .5), { life: .5, size: .55, grow: 1.2, vy: 2, vx: (rnd() - .5) * 3, vz: (rnd() - .5) * 3, col: this.theme.kind === 'neve' ? W2 : this.theme.dirt || '#d8c39a' });
        const o = this.karts[k.pid]; if (k.boost > 0 && o) for (const p of o.m.pipes) if (often(.8)) this.emit(t.x + c * p[0] - s * (p[2] + .4), t.y + p[1], t.z - s * p[0] - c * (p[2] + .4), { life: .17, size: .5, grow: -.3, vx: k.vx * .75 - s * 3, vz: k.vz * .75 - c * 3, vy: .5, col: [C.yellow, '#ff7a1f', '#ff5e5b'][Math.floor(rnd() * 3)] }); else if (sp > 2 && rnd() < .04) this.emit(t.x - s * 2, t.y + .8, t.z - c * 2, { life: .4, size: .3, grow: 1, vy: 1, col: '#dcdae6' });
        if (k.slip > 0 && often(.3)) this.emit(t.x, t.y + 2.8, t.z, { life: .5, size: .45, vy: 2, vx: (rnd() - .5) * 3, vz: (rnd() - .5) * 3, col: C.yellow, star: true });
        let p = this.prev[k.pid]; if (p && p.respawn > 0) this.burst(t.x, t.y + 1, t.z, 12, { life: .6, size: .9, grow: 1, speed: 5, up: 3, cols: [W2, '#c9b8ff'] }); if (!p) p = this.prev[k.pid] = { lap: k.lap, position: k.position };
        if (k.position !== p.position && this.mode === 'race' && time > 2.5 && !k.finished) this.posFlash[k.pid] = { until: time + .8, up: k.position < p.position }; if (k.lap === 2 && p.lap < 2) this.flash[k.pid] = { until: time + 2, text: 'VOLTA FINAL!' }; p.position = k.position; p.lap = k.lap; p.respawn = 0;
      }
      for (const e of snap.world.effects) { if (this.seen.has(e.id)) continue; this.seen.add(e.id); const y = e.y + .8, B = (n, o) => this.burst(e.x, y + (o.dy || 0), e.z, n, o);
        if (e.type === 'explosion') { B(16, { life: .6, size: .95, grow: .7, speed: 9, up: 7, cols: ['#ff5e5b', C.yellow, W2, '#4b4a5c'] }); B(9, { life: .8, size: .8, speed: 11, up: 9, g: 14, col: C.yellow, star: true }); this.shake(karts, e.x, e.z, .4); }
        else if (e.type === 'hit') { B(9, { dy: 1, life: .55, size: .65, speed: 7, up: 6, g: 12, cols: [C.yellow, W2, '#ff5e5b'], star: true }); this.shake(karts, e.x, e.z, .25); }
        else if (e.type === 'launch') { B(14, { life: .5, size: .8, grow: 1.2, speed: 7, up: 2, cols: [W2, C.yellow] }); for (const t of karts) if (Math.hypot(t.x - e.x, t.z - e.z) < 2.5) this.flash[t.k.pid] = { until: time + 1.3, text: 'LARGADA TURBO!' }; }
        else if (e.type === 'boost') { const q = karts.find(t => Math.hypot(t.x - e.x, t.z - e.z) < 5) || { k: {} }; B(9, { life: .35, size: .42, speed: 7, up: 2, vx: (q.k.vx || 0) * .9, vz: (q.k.vz || 0) * .9, cols: ['#4fc3f7', W2, C.yellow] }); }
        else if (e.type === 'pickup') B(12, { dy: 1, life: .55, size: .6, speed: 6, up: 6, g: 11, cols: [C.pink, C.yellow, C.blue, C.green], star: true });
        else if (e.type === 'coin') B(5, { dy: .6, life: .4, size: .36, speed: 3, up: 5, g: 9, col: '#ffe14d', star: true });
        else if (e.type === 'spring') { let q = null; for (const s of this.springs) if (!q || Math.hypot(s.x - e.x, s.z - e.z) < Math.hypot(q.x - e.x, q.z - e.z)) q = s; if (q) q.hit = 0; B(10, { life: .5, size: .8, grow: 1, speed: 7, up: 3, cols: [W2, '#ffd9ec'] }); }
        else if (e.type === 'land') B(8, { life: .4, size: .7, grow: 1.1, speed: 6, up: 1.4, col: W2 });
        else if (e.type === 'finish') B(40, { dy: 3, life: 1.6, size: .5, speed: 8, up: 10, g: 9, cols: [C.red, C.yellow, C.green, C.blue, C.pink], star: true });
      }
      if (this.seen.size > 900) this.seen = new Set(snap.world.effects.map(e => e.id));
    }
    life(snap, time, dt) {
      const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), A = new V3(), B = new V3(), world = snap && snap.world, taken = new Set(world ? world.taken : []);
      if (this.coins) { this.coinList.forEach((c, i) => { const off = taken.has(i); M.compose(A.set(c.x, c.y + .15 + Math.sin(this.time * 3 + i) * .1, c.z), Q.setFromEuler(E.set(0, this.time * 3.4 + i * .3, 0)), B.setScalar(off ? .0001 : 1)); this.coins.main.setMatrixAt(i, M); }); this.coins.main.instanceMatrix.needsUpdate = true; }
      const pk = world ? world.pickups : this.map.pickups; this.boxes.forEach((o, i) => { const p = pk[i]; if (!p) { o.visible = false; return; } const u = o.userData; u.s = lerp(u.s, p.cooldown > 0 ? 0 : 1, ease(p.cooldown > 0 ? 30 : 8, dt)); o.visible = u.s > .03; o.scale.setScalar(u.s); o.position.set(p.x, p.y + 1.55 + Math.sin(this.time * 2.4 + i) * .16, -p.z); o.rotation.set(this.time * .9 + i, this.time * 1.3 + i, 0); });
      for (const { a, o } of this.actors) { const q = W.actorAt(this.map, a, time); o.root.visible = a.move !== 'roll' || q.on !== false; o.root.position.set(q.x, q.y, -q.z); o.root.rotation.y = -q.heading; if (o.root.visible) o.tick(q, this.time); if (a.type === 'bola-fogo' && o.root.visible && Math.random() < .4) this.emit(q.x, q.y + 1.5, q.z, { life: .5, size: .7, grow: -.3, vy: 2, col: Math.random() < .5 ? '#ff6a1f' : C.yellow }); if (a.type === 'prensa' && q.lift < .05 && o.up > 1) this.burst(q.x, q.y + .3, q.z, 10, { life: .5, size: .9, grow: 1, speed: 8, up: 1.5, col: '#ffffff' }); o.up = q.lift; }
      for (const s of this.springs) { s.hit += dt; const t = s.hit; const k = t < .9 ? Math.exp(-t * 4) * Math.cos(t * 22) : 0; s.cap.scale.set(1 + k * .3, 1 - k * .55, 1 + k * .3); s.cap.position.y = 1.02 - k * .35 + Math.sin(this.time * 3 + s.x) * .03; }
      // projéteis: objetos reaproveitados por tipo
      for (const n in this.pool) this.pool[n].used = 0; if (snap) for (const p of snap.shots) { const P = this.pool[p.type] || (this.pool[p.type] = { list: [], used: 0 }); let o = P.list[P.used]; if (!o) { o = K.item(p.type); o.rotation.order = 'YXZ'; P.list.push(o); this.moving.add(o); } P.used++; o.visible = true; const fly = p.type === 'rocket' || p.type === 'rapid', still = p.type === 'oil' || p.type === 'banana' || p.type === 'mine' || p.type === 'nitro'; o.position.set(p.x, still ? this.groundAt(p.x, p.z, p.y + 1) + .06 : p.y, -p.z); o.scale.setScalar(p.type === 'banana' || p.type === 'mine' ? 1.25 : 1.1); if (fly) { o.rotation.set(0, -Math.atan2(p.vx, p.vz), this.time * 9); if (Math.random() < .8) this.emit(p.x, p.y, p.z, { life: .3, size: p.type === 'rapid' ? .3 : .6, grow: .6, col: Math.random() < .5 ? '#ffffff' : '#ffb52e' }); } else if (p.type === 'bomb') o.rotation.set(-this.time * 7, 0, 0); else o.rotation.y = p.type === 'oil' ? p.x : this.time * 1.5 + p.x; }
      for (const n in this.pool) { const P = this.pool[n]; for (let i = P.used; i < P.list.length; i++) P.list[i].visible = false; }
      const t = this.time; if (this.fans) this.fans.forEach((f, i) => { f.position.y = Math.abs(Math.sin(t * 5 + i * 1.6)) * .32; }); for (const w of this.spin) w.rotation.z = -t * .8; this.float.forEach((o, i) => { if (o.userData.y === undefined) o.userData.y = o.position.y; o.position.y = o.userData.y + Math.sin(t * .8 + i * 2) * (this.theme.sea ? .25 : 1.6); o.rotation.z = Math.sin(t * .7 + i) * .05; });
      if (this.ferrisWheel && this.kind === 'neon') this.ferrisWheel.rotation.z = t * .18; if (this.clouds) this.clouds.rotation.y = t * .004; this.padTex.offset.y = -(t * 1.6) % 1; if (this.liquid) this.liquid.offset.set(t * .012, t * .02); if (this.pools) this.pools.offset.set(t * .03, t * .05);
    }

    // ==================== câmeras ====================
    follow(v, dt, g, snap) {
      const t = v.target, k = t.k, cam = this.camera; let c = this.cams[v.id]; if (!c) c = this.cams[v.id] = { h: t.heading, y: t.y, fov: 62, shake: 0, side: 0, orbit: 0, intro: 0 };
      const boost = k.boost > 0, sp = k.speed || 0, narrow = v.aspect < 1.15, base = narrow ? 74 : 62; if (Math.hypot(t.x - (c.tx || t.x), t.z - (c.tz || t.z)) > 15) { c.h = t.heading; c.y = t.y; } c.tx = t.x; c.tz = t.z;
      c.h += angle(t.heading - c.h) * ease(6.5, dt); c.y = lerp(c.y, t.y, ease(k.air > .1 ? 6 : 12, dt)); c.side = lerp(c.side, (k.driftDir || 0) * 1, ease(4, dt)); c.fov = lerp(c.fov, base + clamp(sp / 37, 0, 1) * 8 + (boost ? 12 : 0), ease(boost ? 9 : 4, dt)); c.shake = Math.max(0, c.shake - dt); c.orbit = k.finished ? c.orbit + dt : 0;
      let dist = 6.7, high = 3.25, h = c.h, look = 4.2, ly = 1.25; if (g.phase === 'countdown') { c.intro += dt; const e = 1 - smooth(.2, 2.7, c.intro); h += e * 1.15; dist += e * 9; high += e * 6; } if (c.orbit) { const e = smooth(0, 1.2, c.orbit); h += e * Math.PI * .86 + c.orbit * .22; high = lerp(high, 2.6, e); look = lerp(look, 0, e); dist = lerp(dist, 7, e); }
      const s = Math.sin(h), q = Math.cos(h); let x = t.x - s * dist - q * c.side * 1.1, z = t.z - q * dist + s * c.side * 1.1, y = c.y + high;
      // rampa ou muro entre a câmera e o kart: ela encosta antes do obstáculo e sobe. Embaixo da ponte, fica embaixo também.
      const m = this.map, x0 = x, z0 = z, e = t.y + 1; let free = 1;
      for (let f = .1; f <= 1.01; f += .1) { const px = lerp(t.x, x, f), pz = lerp(t.z, z, f), sight = lerp(e, y, f); if (W.rampWall(m, px, pz, sight - 1.6, .4) || m.barriers.some(w => sight < (w.y || 0) + w.height + .4 && Math.abs(px - w.x) < w.width / 2 + .5 && Math.abs(pz - w.z) < w.depth / 2 + .5)) { free = Math.max(.08, f - .1); break; } }
      c.free = lerp(c.free === undefined ? 1 : c.free, free, ease(free < (c.free || 0) ? 16 : 4, dt)); x = lerp(t.x, x, c.free); z = lerp(t.z, z, c.free); const cut = Math.hypot(x - x0, z - z0); y += cut * .6; look = Math.max(.6, look - cut * .7);
      const deck = m.platforms.find(p => t.y < p.y - 1 && [0, .5, 1].some(f => Math.abs(lerp(t.x, x, f) - p.x) < p.width / 2 + .8 && Math.abs(lerp(t.z, z, f) - p.z) < p.depth / 2 + .8));
      if (deck) y = Math.min(y, deck.y - 1.15); else y = Math.max(y, this.groundAt(x, z, c.y + 4) + 1.3); if (c.shake) { const a = c.shake * 1.1; x += (Math.random() - .5) * a; y += (Math.random() - .5) * a; z += (Math.random() - .5) * a; }
      c.pos = { x, y, z: -z }; cam.position.set(x, y, -z); cam.up.set(0, 1, 0); cam.fov = c.fov; cam.lookAt(t.x + s * look, lerp(c.y, t.y, .5) + ly, -(t.z + q * look)); if (!c.orbit) cam.rotateZ(-(k.driftDir || 0) * 0 - c.side * .03); this.sunTarget = [t.x + Math.sin(h) * 18, t.y, t.z + Math.cos(h) * 18];
    }
    // Rival colado entre a câmera e o dono da tela some só nesta tela: ninguém pilota sem se ver.
    blockers(v, karts) {
      const p = this.camera.position, out = []; for (const t of karts) { const o = this.karts[t.k.pid]; if (t !== v.target && o && o.m.root.visible && Math.hypot(t.x - p.x, t.y + 1 - p.y, -t.z - p.z) < 4.9) out.push(o.m.root); } return out;
    }
    attract() {
      const m = this.map, cam = this.camera, t = this.time; cam.fov = 58; cam.up.set(0, 1, 0); if (this.mode === 'race') { const p = (t * .011 + .93) % 1, a = m.point(p, Math.sin(t * .3) * 5), b = m.point((p + .035) % 1, 0); this.fly = this.fly === undefined ? a.y : lerp(this.fly, a.y, .03); cam.position.set(a.x, Math.max(this.fly + 7.5, a.y + 4), -a.z); cam.lookAt(b.x, b.y + 2, -b.z); this.sunTarget = [b.x, b.y, b.z]; } else { const r = m.width * .62; cam.position.set(Math.sin(t * .12) * r, 26, Math.cos(t * .12) * r); cam.lookAt(0, 0, 0); this.sunTarget = [0, 0, 0]; }
    }
    views(karts, active) {
      if (!active) return [{ id: 'attract', x: 0, y: 0, w: 1, h: 1, attract: true }]; let people = karts.filter(t => !t.k.bot); if (!people.length) people = karts.slice(0, 1); people = people.slice(0, 4); const n = people.length;
      const out = people.map((t, i) => ({ id: t.k.pid, target: t, x: n === 2 ? i * .5 : (i % 2) * .5 * (n > 1), y: n > 2 ? Math.floor(i / 2) * .5 : 0, w: n === 1 ? 1 : .5, h: n > 2 ? .5 : 1 })); if (n === 3) out.push({ id: 'map', map: true, x: .5, y: .5, w: .5, h: .5 }); return out;
    }
    animate(now) {
      if (!this.alive) return; this.raf = requestAnimationFrame(this.loop); const raw = (now - this.last) / 1000, dt = clamp(raw, .0001, .05); this.last = now; this.time += dt; const g = this.g; if (!g || !this.map) return;
      const cw = this.canvas.clientWidth, ch = this.canvas.clientHeight; if (!cw || !ch) return; const pr = Math.min(window.devicePixelRatio || 1, 1920 / cw, 2) * this.steps[this.step], rw = Math.floor(cw * pr), rh = Math.floor(ch * pr); if (this.canvas.width !== rw || this.canvas.height !== rh) this.gl.setSize(rw, rh, false); this.res = rw;
      const snap = this.buffer.read(now), active = !!snap && (g.phase === 'countdown' || g.phase === 'playing' || g.phase === 'results'), karts = active ? snap.karts : g.roster.concat(g.cpus || []).slice(0, this.map.spawns.length).map((k, i) => { const s = this.map.spawns[i]; return { k, x: s.x, y: s.y, z: s.z, heading: s.heading }; });
      this.calm = g.phase === 'countdown' || active && snap.time < 3 && this.mode === 'race'; for (const id in this.karts) this.karts[id].live = false; for (const t of karts) this.poseKart(t, dt, active); for (const id in this.karts) if (!this.karts[id].live) { this.moving.remove(this.karts[id].m.root); delete this.karts[id]; }
      this.effects(snap, karts, g, dt); this.life(active ? snap : null, active ? snap.time : this.time, dt); this.stepParticles(dt); this.shown = karts;
      const views = this.views(karts, active); this.viewCount = views.length; const gl = this.gl, hud = now - this.hudAt > 31; if (hud) { this.hudAt = now; this.hudStart(cw, ch); }
      gl.setScissorTest(true);
      for (const v of views) {
        const x = Math.floor(v.x * rw), y = Math.floor(v.y * rh), w = Math.ceil(v.w * rw), h = Math.ceil(v.h * rh); v.aspect = w / h; gl.setViewport(x, rh - y - h, w, h); gl.setScissor(x, rh - y - h, w, h);
        if (!v.map) { const cam = this.camera; if (v.attract) this.attract(); else this.follow(v, dt, g, snap); cam.aspect = v.aspect; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.dome.position.copy(cam.position).setY(0); const q = this.sunTarget, step = 84 / 2048 * 8, sx = Math.round(q[0] / step) * step, sz = Math.round(q[2] / step) * step; this.sun.target.position.set(sx, q[1], -sz); this.sun.position.set(sx, q[1], -sz).addScaledVector(this.sunDir, 100); const near = v.attract ? [] : this.blockers(v, karts); for (const o of near) o.visible = false; gl.render(this.scene, cam); for (const o of near) o.visible = true; }
        if (hud) this.hudView(v, karts, snap, g, active);
      }
      if (hud) this.hudEnd(views, g);
      // Se a máquina não acompanha, a nitidez cai aos poucos; depois saem as sombras; por fim, volta o 2D.
      if (raw < .25) { this.cost += raw; this.frames++; } if (this.frames >= 90) { const a = this.cost / this.frames; this.frames = this.cost = 0; if (!this.opts.force) { if (a > .024) { if (this.step < 3) this.step++; else if (gl.shadowMap.enabled) this.shadows(false); else if (a > .05 && active) this.slow = (this.slow || 0) + 1; if (this.slow >= 3) this.fail('lento'); } else this.slow = 0; } }
    }
    shadows(on) { this.gl.shadowMap.enabled = on; this.sun.castShadow = on; this.scene.traverse(o => { if (o.material && o.material.isMeshToonMaterial) o.material.needsUpdate = true; }); }

    // ==================== painel (canvas 2D por cima) ====================
    img(key, svg) { let i = this.images[key]; if (!i) { i = this.images[key] = new Image(); const s = svg(); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.indexOf('xmlns') < 0 ? s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"') : s); } return i.complete && i.naturalWidth ? i : null; }
    face(k, x, y, r, ring) { const c = this.ctx, I = window.KartIcons, i = I && this.img('d' + k.driver + k.color, () => I.driver(k.driver || 0, k.color)); c.fillStyle = INK; c.beginPath(); c.arc(x, y, r + ring, 0, TAU); c.fill(); c.fillStyle = k.color || '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); if (i) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.drawImage(i, x - r * 1.05, y - r * .95, r * 2.1, r * 2.1); c.restore(); } }
    pop(text, x, y, size, fill, align, kind) { const c = this.ctx; this.setFont(kind || 'disp', size); c.textAlign = align || 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = Math.max(4, size * .2); c.strokeStyle = INK; c.strokeText(text, x + size * .03, y + size * .06); c.strokeText(text, x, y); c.fillStyle = fill; c.fillText(text, x, y); }
    hudStart(cw, ch) { const s = this.hudScale = Math.min(window.devicePixelRatio || 1, 1920 / cw, 2), w = Math.round(cw * s), h = Math.round(ch * s), c = this.hudCanvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else this.ctx.clearRect(0, 0, w, h); }
    hudView(v, karts, snap, g, active) {
      const c = this.ctx, W0 = this.hudCanvas.width, H0 = this.hudCanvas.height, x = Math.floor(v.x * W0), y = Math.floor(v.y * H0), w = Math.ceil(v.w * W0), h = Math.ceil(v.h * H0); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y);
      if (v.map) this.drawMap(w, h, karts, g); else if (!v.attract && active && g.phase !== 'results') this.hud(v, w, h, snap, g, karts); c.restore();
    }
    hudEnd(views, g) { const c = this.ctx, w = this.hudCanvas.width, h = this.hudCanvas.height, b = Math.max(3, Math.round(h / 150)); c.fillStyle = INK; if (views.length > 1) { c.fillRect(w / 2 - b / 2, 0, b, h); if (views.length > 2) c.fillRect(0, h / 2 - b / 2, w, b); } if (g.phase === 'countdown') this.drawCountdown(w, h, g); }
    hud(v, w, h, snap, g, karts) {
      const c = this.ctx, k = v.target.k, u = clamp(Math.min(h / 600, w / 660), .5, 4), pad = 16 * u, race = this.mode === 'race', t = snap.world.time, me = k.pid, solo = this.viewCount === 1;
      // nomes em cima dos outros pilotos que são gente
      const cam = this.camera, q = new V3(); for (const o of karts) { if (o.k.pid === me || o.k.bot || o.k.respawn > 0) continue; q.set(o.x, o.y + 3.2, -o.z).project(cam); const d = Math.hypot(o.x - v.target.x, o.z - v.target.z); if (q.z > 1 || d > 70 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue; this.pop(String(o.k.name || '').toUpperCase(), (q.x + 1) / 2 * w, (1 - q.y) / 2 * h, clamp(26 - d * .22, 13, 24) * u, o.k.color || '#fff', 'center'); }
      if (k.boost > 0 && g.phase === 'playing') { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineCap = 'round'; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + Math.random() * .2, r0 = Math.hypot(w, h) * (.4 + Math.random() * .08), r1 = r0 + Math.hypot(w, h) * .12; c.lineWidth = (2 + Math.random() * 3) * u; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0 * .8); c.lineTo(w / 2 + Math.cos(a) * r1, h / 2 + Math.sin(a) * r1 * .8); c.stroke(); } }
      // caixa do item, com roleta curta quando chega um novo
      const R = this.roll[me] = this.roll[me] || { item: null, at: -9 }; if (k.item !== R.item) { if (k.item) R.at = this.time; R.item = k.item; } const spin = this.time - R.at < .45, all = Object.keys(NAMES), name = k.item && spin ? all[Math.floor(this.time * 22) % all.length] : k.item, S = 88 * u, I = window.KartIcons, pop = k.item && !spin ? 1 + Math.max(0, .16 - (this.time - R.at - .45)) * 1.2 : 1;
      this.card(pad, pad, S, S, name ? C.yellow : 'rgba(255,255,255,.78)', Math.round(5 * u), Math.round(5 * u)); if (name && I) { const im = this.img('i' + name, () => I.item(name)); if (im) c.drawImage(im, pad + S / 2 - S * .38 * pop, pad + S / 2 - S * .38 * pop, S * .76 * pop, S * .76 * pop); } else this.text('?', pad + S / 2, pad + S / 2, 'disp', 40 * u, '#b9b7ae', 'center');
      if (k.item && !spin) { this.card(pad + S - 20 * u, pad + S - 20 * u, 32 * u, 32 * u, C.green, 4 * u, 0); this.text('X', pad + S - 4 * u, pad + S - 4 * u, 'disp', 17 * u, INK, 'center'); this.pop(NAMES[k.item] || '', pad + S + 18 * u, pad + S * .8, 19 * u, '#fff'); }
      // quem é você (telas divididas)
      if (!solo) { this.face(k, pad + S + 36 * u, pad + 19 * u, 17 * u, 3 * u); this.pop(String(k.name || '').toUpperCase(), pad + S + 60 * u, pad + 20 * u, 19 * u, '#fff'); }
      // moedas, volta, velocidade
      const ly = h - pad - 38 * u, H = 38 * u; let lx = pad;
      if (race) { c.fillStyle = INK; c.beginPath(); c.arc(lx + 19 * u, ly + H / 2, 20 * u, 0, TAU); c.fill(); c.fillStyle = '#ffc61a'; c.beginPath(); c.arc(lx + 19 * u, ly + H / 2, 16 * u, 0, TAU); c.fill(); c.fillStyle = '#ff9d1a'; c.fillRect(lx + 15 * u, ly + H / 2 - 8 * u, 8 * u, 16 * u); this.pop(String(k.coins || 0), lx + 46 * u, ly + H / 2, 30 * u, '#fff', 'left', 'pix'); lx += 92 * u; const lap = k.finished ? 3 : Math.min(3, k.lap + 1), last = k.lap >= 2 && !k.finished; this.card(lx, ly, 118 * u, H, last ? C.yellow : '#fff', 4 * u, 4 * u); this.text('VOLTA', lx + 13 * u, ly + H / 2, 'mono', 12 * u, INK); this.text(lap + '/3', lx + 106 * u, ly + H / 2, 'disp', 21 * u, INK, 'right'); lx += 138 * u; }
      else { const hp = clamp(k.hp, 0, 100), bw = 190 * u; this.card(lx, ly, bw, H, C.sunk, 4 * u, 4 * u); c.fillStyle = hp <= 30 ? C.red : hp <= 60 ? C.yellow : C.green; c.fillRect(lx + 4 * u, ly + 4 * u, (bw - 8 * u) * hp / 100, H - 8 * u); this.text('♥ ' + Math.ceil(hp), lx + 14 * u, ly + H / 2, 'disp', 19 * u, INK); lx += bw + 20 * u; }
      this.pop(String(Math.round((k.speed || 0) * 4)), lx + 62 * u, ly + H / 2, 28 * u, k.boost > 0 ? C.yellow : '#fff', 'right', 'pix'); this.pop('KM/H', lx + 68 * u, ly + H / 2 + 5 * u, 12 * u, '#fff', 'left', 'mono');
      if (k.driftDir) { const bw = 170 * u, bx = w / 2 - bw / 2, by = h - pad - 20 * u, ch = k.driftCharge || 0; this.card(bx, by, bw, 18 * u, 'rgba(255,255,255,.8)', 4 * u, 0); c.fillStyle = ch >= 2.3 ? C.pink : ch >= 1.4 ? C.blue : C.yellow; c.fillRect(bx + 4 * u, by + 4 * u, (bw - 8 * u) * clamp(ch / 2.3, 0, 1), 10 * u); }
      // posição gigante (ou KOs)
      const col = race ? [C.yellow, '#dfe6f2', '#ffab5e'][k.position - 1] || '#fff' : C.red, pf = this.posFlash[me], big = (solo ? 128 : 104) * u * (race && pf && pf.until > t ? 1 + (pf.until - t) * .4 : 1);
      if (race) { this.pop('º', w - pad - 4 * u, h - pad - 92 * u, 46 * u, col, 'right'); this.pop(String(k.position), w - pad - 38 * u, h - pad - 50 * u, big, pf && pf.until > t ? (pf.up ? C.green : C.red) : col, 'right'); } else { this.pop(String(k.kills), w - pad - 52 * u, h - pad - 42 * u, 92 * u, '#fff', 'right'); this.pop('KO', w - pad, h - pad - 24 * u, 28 * u, col, 'right'); }
      // tempo e mapa
      const clock = race ? this.clock(k.finished ? k.finishTime : t) : this.clock(120 - t); this.label(w - pad - 4 * u, pad, clock, 19 * u, INK, !race && 120 - t < 11 ? C.red : '#fff', 'right', 'disp', u); if (this.viewCount < 3) this.faceMap(w - pad, pad + 52 * u, (solo ? 190 : 150) * u, me, karts, u);
      if (solo && race) { const list = karts.slice().sort((a, b) => a.k.position - b.k.position); list.forEach((o, i) => { const yy = pad + S + 44 * u + i * 39 * u, mine = o.k.pid === me; if (mine) { c.fillStyle = C.yellow; c.strokeStyle = INK; c.lineWidth = 4 * u; c.beginPath(); c.rect(pad, yy - 17 * u, 74 * u, 34 * u); c.fill(); c.stroke(); } this.pop(String(i + 1), pad + 17 * u, yy, 19 * u, '#fff', 'center'); this.face(o.k, pad + 50 * u, yy, 15 * u, 3 * u); }); }
      let text = ''; if (g.phase === 'playing' && t < 1.1) text = 'JÁ!'; else if (k.finished && t - k.finishTime < 3) text = 'CHEGOU ' + k.position + 'º!'; else if (this.flash[me] && this.flash[me].until > t) text = this.flash[me].text; if (k.respawn > 0) text = race ? 'VOLTANDO…' : 'KO!'; if (text) this.pop(text, w / 2, h * .27, (text.length > 7 ? 46 : 84) * u, text === 'JÁ!' ? C.green : C.yellow, 'center');
    }
    // Quarto quadro da tela com 3 jogadores: o mapa grande.
    drawMap(w, h, karts) {
      const c = this.ctx, u = Math.max(.74, h / 540), size = Math.min(w - 60 * u, h - 110 * u); c.fillStyle = '#f2f1ec'; c.fillRect(0, 0, w, h);
      this.label(w / 2, 16 * u, this.map.name.toUpperCase(), 20 * u, INK, C.yellow, 'center', 'disp', u); this.faceMap(w / 2 + size / 2, 76 * u, size, null, karts, u * 1.5);
    }
    faceMap(right, top, size, pid, karts, u) {
      const c = this.ctx, b = this.bounds(), m = this.map, s = size / Math.max(b.w, b.d), w = b.w * s, h = b.d * s, x0 = right - w, X = x => x0 + (x - b.x) * s + w / 2, Y = z => top + h / 2 - (z - b.z) * s; c.lineJoin = 'round';
      if (this.mode === 'race') { c.beginPath(); m.track.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.z)) : c.moveTo(X(p.x), Y(p.z))); c.closePath(); c.strokeStyle = INK; c.lineWidth = 15 * u; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 8 * u; c.stroke(); const a = m.point(0, 0); c.save(); c.translate(X(a.x), Y(a.z)); c.rotate(a.heading); c.fillStyle = C.red; c.fillRect(-9 * u, -2.5 * u, 18 * u, 5 * u); c.restore(); }
      else { c.fillStyle = 'rgba(255,255,255,.94)'; c.strokeStyle = INK; c.lineWidth = 5 * u; c.fillRect(x0, top, w, h); c.strokeRect(x0, top, w, h); c.fillStyle = '#ff7a1f'; for (const q of m.hazards) { c.beginPath(); c.arc(X(q.x), Y(q.z), q.radius * s, 0, TAU); c.fill(); } c.fillStyle = '#b9b7c8'; for (const q of m.platforms) c.fillRect(X(q.x - q.width / 2), Y(q.z + q.depth / 2), q.width * s, q.depth * s); }
      for (const mine of [false, true]) for (const o of karts) if ((o.k.pid === pid) === mine) this.face(o.k, X(o.x), Y(o.z), (mine ? 12 : 8) * u, (mine ? 4 : 2.4) * u);
    }
  }
  function th2(th, i) { return th.rumble[i]; }
  // Textos e cartões: os mesmos do desenho 2D.
  for (const n of ['setFont', 'measure', 'text', 'card', 'label', 'big', 'clock', 'drawCountdown', 'bounds']) KartWorld3D.prototype[n] = R2.prototype[n];
  window.KartWorld3D = KartWorld3D;
})();
