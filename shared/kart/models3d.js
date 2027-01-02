'use strict';
// Modelos 3D do KART (three.js): karts, pilotos, obstáculos, itens e cenário, todos feitos em código.
// Estilo tinta: cor chapada em 3 tons (toon) e um casco preto virado do avesso como contorno.
// Só entra em navegador com WebGL2; a TV antiga nunca carrega este arquivo (por isso JS moderno aqui).
// Convenção: metros, y para cima, a frente do modelo aponta para -Z e a direita é +X.
(function () {
  const T = window.THREE; if (!T) return;
  const INK = '#0f0f14', TAU = Math.PI * 2, V = T.Vector3;

  // ---------- materiais ----------
  const ramp = new T.DataTexture(new Uint8Array([105, 105, 105, 255, 188, 188, 188, 255, 255, 255, 255, 255]), 3, 1);
  ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
  const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  const glow = new T.MeshBasicMaterial({ vertexColors: true });                 // brilha sozinho: neon, lava, fogo
  const glass = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, transparent: true, opacity: .62, depthWrite: false });
  // Contorno: engrossa com a distância, para a linha ter quase a mesma largura na tela.
  function inkMaterial(width) {
    const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
    m.onBeforeCompile = s => {
      s.uniforms.uInk = { value: width };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;\nuniform float uInk;')
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0); vec3 inkN = aSmooth;
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition; inkN = mat3(instanceMatrix) * inkN;
          #endif
          mvPosition = modelViewMatrix * mvPosition; inkN = normalize(mat3(modelViewMatrix) * inkN + vec3(1e-5));
          float depth = -mvPosition.z; mvPosition.xyz += inkN * uInk * (.3 + min(depth, 90.) * .045);
          gl_Position = projectionMatrix * mvPosition;`);
    };
    m.customProgramCacheKey = () => 'ink';
    return m;
  }
  const ink = inkMaterial(.055), inkThin = inkMaterial(.032), inkFar = inkMaterial(.3); inkFar.fog = false;

  // ---------- montagem: várias formas viram uma malha só, com cor por vértice ----------
  const tmpM = new T.Matrix4(), tmpQ = new T.Quaternion(), tmpE = new T.Euler();
  class Build {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.smo = []; }
    // o = { p:[x,y,z], r:[x,y,z], s: n | [x,y,z] }
    add(geo, color, o) {
      o = o || {}; let g = geo.index ? geo.toNonIndexed() : geo.clone();
      const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0], s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
      tmpM.compose(new V(p[0], p[1], p[2]), tmpQ.setFromEuler(tmpE.set(r[0], r[1], r[2])), new V(s[0], s[1], s[2])); g.applyMatrix4(tmpM);
      const P = g.attributes.position.array, N = g.attributes.normal.array, c = new T.Color(color), sum = new Map(), n = P.length / 3;
      for (let i = 0; i < n; i++) {
        const key = Math.round(P[i * 3] * 400) + '|' + Math.round(P[i * 3 + 1] * 400) + '|' + Math.round(P[i * 3 + 2] * 400);
        let e = sum.get(key); if (!e) sum.set(key, e = { x: 0, y: 0, z: 0, seen: new Set() });
        const nk = Math.round(N[i * 3] * 20) + '|' + Math.round(N[i * 3 + 1] * 20) + '|' + Math.round(N[i * 3 + 2] * 20);
        if (!e.seen.has(nk)) { e.seen.add(nk); e.x += N[i * 3]; e.y += N[i * 3 + 1]; e.z += N[i * 3 + 2]; }
        e.list = e.list || []; e.list.push(i);
      }
      const S = new Float32Array(P.length);
      for (const e of sum.values()) { const l = Math.hypot(e.x, e.y, e.z) || 1; for (const i of e.list) { S[i * 3] = e.x / l; S[i * 3 + 1] = e.y / l; S[i * 3 + 2] = e.z / l; } }
      for (let i = 0; i < P.length; i++) { this.pos.push(P[i]); this.nor.push(N[i]); this.smo.push(S[i]); }
      for (let i = 0; i < n; i++) this.col.push(c.r, c.g, c.b);
      return this;
    }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); g.setAttribute('aSmooth', new T.Float32BufferAttribute(this.smo, 3));
      g.computeBoundingSphere(); return g;
    }
    obj(o) { return solid(this.geo(), o); }
  }
  // Malha + contorno num grupo.
  function solid(geo, o) {
    o = o || {}; const grp = new T.Group(), m = new T.Mesh(geo, o.mat || toon); m.castShadow = o.shadow !== false; m.receiveShadow = !!o.receive; grp.add(m);
    if (o.ink !== false) { const e = new T.Mesh(geo, o.ink || ink); grp.add(e); }
    return grp;
  }

  // ---------- formas ----------
  const cache = {}; const memo = (k, f) => cache[k] || (cache[k] = f());
  function rbox(w, h, d, r) {
    r = Math.min(r === undefined ? .12 : r, w / 2 - .005, h / 2 - .005, d / 2 - .005);
    return memo('b' + [w, h, d, r], () => {
      const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.lineTo(-x, -y);
      const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 2 }); g.translate(0, 0, -(d / 2 - r)); return g;
    });
  }
  // Perfil lateral [z, y] com largura w: carenagens.
  function slab(points, w, r) {
    return memo('s' + JSON.stringify(points) + w + r, () => {
      const s = new T.Shape(); points.forEach((p, i) => i ? s.lineTo(-p[0], p[1]) : s.moveTo(-p[0], p[1])); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: w - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * .6, bevelSegments: 2, curveSegments: 4 });
      g.translate(0, 0, -(w / 2 - r)); g.rotateY(Math.PI / 2); return g;      // z do perfil continua sendo z
    });
  }
  const ball = (r, a, b) => memo('o' + [r, a, b], () => new T.SphereGeometry(r, a || 14, b || 10));
  const dome = (r, a) => memo('d' + [r, a], () => new T.SphereGeometry(r, a || 16, 8, 0, TAU, 0, Math.PI / 2));
  const cyl = (a, b, h, n) => memo('c' + [a, b, h, n], () => new T.CylinderGeometry(a, b, h, n || 14));
  const cone = (r, h, n) => memo('k' + [r, h, n], () => new T.ConeGeometry(r, h, n || 12));
  const torus = (r, t, a, b, arc) => memo('t' + [r, t, a, b, arc], () => new T.TorusGeometry(r, t, a || 8, b || 18, arc || TAU));
  const lathe = (pts, n) => memo('l' + JSON.stringify(pts) + n, () => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n || 16));
  const pill = (r, h) => memo('p' + [r, h], () => new T.CapsuleGeometry(r, h, 5, 12));
  function star(r, d, n, inner) {
    return memo('x' + [r, d, n, inner], () => {
      n = n || 5; const s = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * (inner || .48) : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: d * .5, bevelEnabled: true, bevelThickness: d * .25, bevelSize: r * .08, bevelSegments: 1 }); g.translate(0, 0, -d * .25); return g;
    });
  }
  const shade = (c, k) => { const q = new T.Color(c); if (k < 0) q.lerp(new T.Color('#000'), -k); else q.lerp(new T.Color('#fff'), k); return '#' + q.getHexString(); };

  // ---------- karts ----------
  function wheel(r, w, rim) {
    const b = new Build(), R = [0, 0, Math.PI / 2];
    b.add(lathe([[r * .5, -w / 2], [r * .86, -w / 2], [r, -w * .32], [r, w * .32], [r * .86, w / 2], [r * .5, w / 2]], 18), '#2b2a35', { r: R });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.add(rbox(w * .84, r * .1, r * .2, .02), '#3c3b49', { p: [0, Math.cos(a) * r, Math.sin(a) * r], r: [a, 0, 0] }); }
    b.add(cyl(r * .58, r * .58, w * .9, 16), rim, { r: R }); b.add(cyl(r * .22, r * .22, w * 1.06, 10), '#ffce1f', { r: R });
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.add(rbox(w * .98, r * .5, r * .13, .02), shade(rim, -.35), { p: [0, Math.cos(a) * r * .33, Math.sin(a) * r * .33], r: [a, 0, 0] }); }
    return b.geo();
  }
  // Cada kart: chassi, rodas (raio, largura, posição), banco e altura do escapamento.
  const KARTS = [
    { front: [.4, .36, .92, -1.05], back: [.52, .5, .95, .98], seat: [0, .52, .34], pipe: [[-.34, .78, 1.52], [.34, .78, 1.52]], body(b, c) {
      const d = shade(c, -.3), l = shade(c, .35);
      b.add(rbox(1.24, .2, 2.7, .08), '#33323f', { p: [0, .3, 0] });
      b.add(slab([[-1.95, .3], [-1.95, .42], [-.5, .86], [-.28, .86], [-.28, .3]], .84, .12), c);
      b.add(slab([[-1.8, .5], [-.5, .93], [-.5, .8], [-1.8, .4]], .26, .03), '#ffffff');
      b.add(rbox(1.9, .12, .44, .05), d, { p: [0, .3, -1.86] }); b.add(rbox(.1, .3, .5, .03), l, { p: [-.95, .38, -1.86] }); b.add(rbox(.1, .3, .5, .03), l, { p: [.95, .38, -1.86] });
      for (const s of [-1, 1]) { b.add(slab([[-.45, .28], [-.35, .62], [.7, .66], [.8, .28]], .36, .09), c, { p: [s * .72, 0, 0] }); b.add(rbox(.05, .16, .7, .02), '#ffffff', { p: [s * .92, .48, .12] }); b.add(rbox(.1, .58, .12, .03), '#33323f', { p: [s * .5, 1, 1.28] }); b.add(rbox(.1, .46, .62, .03), d, { p: [s * .96, 1.34, 1.36] }); }
      b.add(rbox(.86, .46, .66, .12), '#4b4a5c', { p: [0, .68, 1.1] }); b.add(rbox(1.86, .1, .56, .04), c, { p: [0, 1.34, 1.36], r: [-.14, 0, 0] }); b.add(rbox(1.86, .07, .16, .02), '#ffffff', { p: [0, 1.42, 1.62], r: [-.14, 0, 0] });
      b.add(ball(.15, 10, 8), '#fff6c9', { p: [-.3, .5, -1.9], s: [1, 1, .5] }); b.add(ball(.15, 10, 8), '#fff6c9', { p: [.3, .5, -1.9], s: [1, 1, .5] });
    } },
    { front: [.42, .4, .86, -.98], back: [.48, .46, .92, .92], seat: [0, .56, .24], pipe: [[0, .72, 1.66]], body(b, c) {
      const d = shade(c, -.3);
      b.add(ball(1, 20, 14), c, { p: [0, .58, -.2], s: [.8, .42, 1.62] }); b.add(torus(.86, .09, 8, 24), '#ffffff', { p: [0, .56, -.2], r: [Math.PI / 2, 0, 0], s: [.95, 1.84, 1] });
      b.add(ball(.3, 12, 10), '#ffce1f', { p: [0, .6, -1.78] }); b.add(lathe([[.62, 0], [.66, .1], [.56, .2]], 20), d, { p: [0, .86, .2] });
      b.add(lathe([[.2, -.3], [.44, -.18], [.46, .2], [.34, .36], [.26, .36], [.24, .2]], 16), '#4b4a5c', { p: [0, .72, 1.34], r: [Math.PI / 2, 0, 0] });
      const fin = [[.5, .8], [1.25, 1.62], [1.6, 1.62], [1.35, .72]]; b.add(slab(fin, .12, .04), '#ffffff', { p: [0, .05, 0] });
      for (const s of [-1, 1]) { b.add(slab([[.35, .5], [1.2, .78], [1.55, .78], [1.3, .4]], .12, .04), d, { p: [s * .98, 0, 0], r: [0, 0, -s * .5] }); b.add(star(.24, .08), '#ffce1f', { p: [s * .8, .62, -.5], r: [0, s * Math.PI / 2 - s * .2, 0] }); b.add(ball(.17, 10, 8), '#fff6c9', { p: [s * .42, .74, -1.28], s: [1, 1, .7] }); }
    } },
    { front: [.5, .44, .92, -.96], back: [.56, .5, .94, .96], seat: [0, .74, .26], pipe: [[-.66, 1.5, 1.14], [.66, 1.5, 1.14]], body(b, c) {
      const d = shade(c, -.3);
      b.add(rbox(1.5, .24, 2.7, .08), '#33323f', { p: [0, .42, 0] }); b.add(rbox(1.36, .56, 1.06, .1), c, { p: [0, .78, -.98] }); b.add(rbox(1.5, .44, 1.5, .1), c, { p: [0, .72, .6] });
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.add(cyl(.17, .17, .14, 12), d, { p: [s * .36, 1.1, -1.2 + i * .44] });
      b.add(rbox(1.7, .26, .2, .07), '#ffce1f', { p: [0, .5, -1.62] }); for (let i = 0; i < 4; i++) b.add(rbox(.12, .28, .06, .02), '#2b2a35', { p: [-.6 + i * .4, .5, -1.71], r: [0, 0, -.5] });
      b.add(rbox(.74, .24, .06, .02), '#2b2a35', { p: [0, .84, -1.52] }); for (const s of [-1, 1]) { b.add(cyl(.15, .15, .1, 12), '#fff6c9', { p: [s * .52, .86, -1.52], r: [Math.PI / 2, 0, 0] }); b.add(rbox(.1, 1.02, .1, .03), '#e8e6dc', { p: [s * .62, 1.3, .86] }); b.add(cyl(.11, .11, .9, 10), '#8a889c', { p: [s * .66, 1.12, 1.16] }); b.add(rbox(.3, .12, .9, .04), d, { p: [s * .95, 1.06, .96] }); b.add(rbox(.28, .12, .84, .04), d, { p: [s * .93, .98, -.96] }); }
      b.add(rbox(1.34, .1, .1, .03), '#e8e6dc', { p: [0, 1.8, .86] }); for (let i = 0; i < 3; i++) b.add(ball(.11, 8, 6), '#fff6c9', { p: [-.4 + i * .4, 1.9, .84] });
      b.add(rbox(.9, .4, .5, .1), '#4b4a5c', { p: [0, 1.04, 1.06] });
    } },
  ];
  // ---------- pilotos: corpo com a cor da pessoa e uma cabeça que se reconhece de costas ----------
  const SKIN = ['#cfe2ee', '#8de071', '#f7f1e6', '#f4b183', '#b9c4e6', '#7de3b1'];
  function torso(b, i, color) {
    const s = SKIN[i], suit = i === 5 ? shade(color, .1) : color, thin = i === 2 ? .8 : 1;
    b.add(rbox(.66 * thin, .2, .46, .08), shade(suit, -.35), { p: [0, .1, .02] });
    b.add(lathe([[.02, 0], [.34, .02], [.36, .3], [.26, .62], [.12, .72], [.01, .73]], 14), suit, { p: [0, .06, 0], s: [thin, 1, .82] });
    b.add(rbox(.34, .26, .08, .03), '#ffffff', { p: [0, .46, .24], r: [-.16, 0, 0] });
    for (const q of [-1, 1]) {
      b.add(pill(.105, .34), suit, { p: [q * .36, .5, -.16], r: [-1.02, 0, q * .3] }); b.add(ball(.14, 10, 8), i === 2 ? '#2b2a35' : i === 1 || i === 5 ? s : '#ffffff', { p: [q * .25, .42, -.46] });
      b.add(pill(.12, .3), shade(suit, -.35), { p: [q * .2, .1, -.38], r: [-Math.PI / 2, 0, 0] });
    }
    if (i === 3) b.add(torus(.42, .09, 8, 14, 2.4), '#f4b183', { p: [0, .3, .5], r: [0, Math.PI / 2, .6] });
    if (i === 4) b.add(rbox(.7, .8, .06, .02), '#e23b3b', { p: [0, .34, .38], r: [.22, 0, 0] });
  }
  function eyes(b, x, y, z, r, iris) { for (const s of [-1, 1]) { b.add(ball(r, 12, 8), '#ffffff', { p: [s * x, y, z], s: [1, 1.15, .5] }); b.add(ball(r * .55, 8, 6), iris || INK, { p: [s * x, y, z - r * .36], s: [1, 1.15, .5] }); } }
  const HEADS = [
    b => { b.add(rbox(.98, .8, .8, .14), SKIN[0], { p: [0, .46, 0] }); b.add(rbox(.8, .42, .1, .05), '#26324a', { p: [0, .5, -.4] }); for (const s of [-1, 1]) { b.add(rbox(.18, .22, .06, .03), '#5ff0ff', { p: [s * .2, .52, -.46] }); b.add(cyl(.15, .15, .16, 10), '#ff6a5c', { p: [s * .54, .46, 0], r: [0, 0, Math.PI / 2] }); } b.add(cyl(.04, .04, .36, 6), '#8a889c', { p: [0, 1, 0] }); b.add(ball(.14, 10, 8), '#ff6a5c', { p: [0, 1.22, 0] }); b.add(rbox(.5, .34, .06, .03), '#9fb9cc', { p: [0, .46, .41] }); for (let i = 0; i < 3; i++) b.add(rbox(.34, .04, .05, .01), '#26324a', { p: [0, .36 + i * .1, .44] }); },
    b => { b.add(lathe([[.01, 0], [.24, .04], [.44, .36], [.56, .68], [.46, .98], [.2, 1.12], [.01, 1.14]], 18), SKIN[1]); for (const s of [-1, 1]) { b.add(ball(.2, 12, 8), '#1c1a2c', { p: [s * .22, .56, -.4], r: [0, 0, s * .5], s: [.8, 1.3, .5] }); b.add(ball(.06, 6, 5), '#ffffff', { p: [s * .26, .66, -.5] }); b.add(cyl(.035, .035, .4, 6), '#5bb544', { p: [s * .26, 1.22, 0], r: [0, 0, -s * .35] }); b.add(ball(.13, 10, 8), '#ffce1f', { p: [s * .34, 1.42, 0] }); } for (const q of [[.2, .8, .42], [-.22, .62, .5], [.04, .5, .5]]) b.add(ball(.09, 8, 6), '#5bb544', { p: q, s: [1, 1, .4] }); },
    b => { b.add(ball(.54, 18, 12), SKIN[2], { p: [0, .58, 0], s: [1, .92, 1] }); b.add(rbox(.56, .3, .52, .1), SKIN[2], { p: [0, .18, -.12] }); for (const s of [-1, 1]) { b.add(ball(.17, 10, 8), '#1c1a2c', { p: [s * .2, .56, -.44], s: [1, 1.1, .5] }); b.add(ball(.06, 6, 5), '#ff5e5b', { p: [s * .2, .55, -.52] }); } b.add(cone(.07, .12, 3), '#1c1a2c', { p: [0, .38, -.5] }); for (let i = 0; i < 4; i++) b.add(rbox(.025, .16, .04, .01), '#1c1a2c', { p: [-.15 + i * .1, .14, -.39] });
      b.add(dome(.58, 16), '#e23b3b', { p: [0, .66, .03] }); b.add(torus(.56, .07, 6, 18), '#b72a2f', { p: [0, .68, .03], r: [Math.PI / 2, 0, 0] }); b.add(ball(.13, 8, 6), '#b72a2f', { p: [.1, .72, .62] }); for (const s of [-1, 1]) b.add(rbox(.16, .04, .42, .02), '#e23b3b', { p: [.1 + s * .12, .56, .84], r: [.5, s * .3, 0] }); },
    b => { b.add(ball(.56, 18, 12), SKIN[3], { p: [0, .5, 0], s: [1.05, .9, .95] }); for (const s of [-1, 1]) { b.add(cone(.24, .44, 4), SKIN[3], { p: [s * .34, 1.02, 0], r: [0, Math.PI / 4, -s * .24] }); b.add(cone(.13, .28, 4), '#ff9fb0', { p: [s * .34, 1, -.08], r: [0, Math.PI / 4, -s * .24] }); b.add(rbox(.34, .03, .03, .01), INK, { p: [s * .58, .4, -.34], r: [0, s * .5, s * .12] }); } eyes(b, .21, .56, -.46, .14, '#2f8f57'); b.add(ball(.17, 10, 8), '#fff1e0', { p: [0, .36, -.48], s: [1.3, .8, .6] }); b.add(ball(.07, 8, 6), '#ff6a7c', { p: [0, .46, -.58] }); for (let i = 0; i < 3; i++) b.add(rbox(.5 - i * .1, .07, .06, .02), '#c97b46', { p: [0, .84 - i * .17, .42 + i * .07], r: [-.5 + i * .25, 0, 0] }); },
    b => { b.add(lathe([[.44, 0], [.52, .1], [.54, .5], [.42, .86], [.18, 1.02], [.01, 1.04]], 16), SKIN[4]); b.add(rbox(.78, .14, .2, .04), '#1c1a2c', { p: [0, .56, -.44] }); b.add(rbox(.14, .6, .12, .04), '#ffce1f', { p: [0, .48, -.54] }); b.add(torus(.53, .06, 6, 20), '#ffce1f', { p: [0, .12, 0], r: [Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) b.add(ball(.07, 6, 5), '#5ff0ff', { p: [s * .2, .56, -.54] }); for (let i = 0; i < 5; i++) b.add(ball(.2, 10, 8), i % 2 ? '#c42b2f' : '#e23b3b', { p: [0, 1.16 - i * i * .035, -.16 + i * .2], s: [.6, 1.1 - i * .1, 1] }); },
    b => { b.add(lathe([[.5, 0], [.6, .1], [.58, .4], [.44, .78], [.22, .98], [.01, 1.02]], 18), SKIN[5]); b.add(ball(.14, 8, 6), '#d4fbe6', { p: [-.24, .78, -.26], s: [1, .7, .6] }); eyes(b, .2, .5, -.5, .16); b.add(torus(.13, .03, 6, 10, Math.PI), INK, { p: [0, .3, -.57], r: [0, 0, Math.PI] }); for (const q of [[.3, .3, .44], [-.2, .6, .42], [.06, .2, .56]]) b.add(ball(.09, 8, 6), '#4fbf8b', { p: q }); b.add(cone(.16, .3, 8), '#ff7ab8', { p: [0, 1.12, 0] }); b.add(ball(.09, 8, 6), '#ffce1f', { p: [0, 1.3, 0] }); },
  ];
  // Kart completo. Devolve as partes que se mexem.
  function kart(type, driver, color) {
    const K = KARTS[type] || KARTS[0], root = new T.Group(), body = new T.Group(), rim = '#ffffff'; root.add(body);
    let b = new Build(); K.body(b, color || '#ff6a5c');
    for (const p of K.pipe) b.add(lathe([[.07, -.2], [.12, -.18], [.15, .2], [.1, .2], [.08, .05]], 10), '#b9b7c8', { p, r: [type === 2 ? 0 : Math.PI / 2 - .2, 0, 0] });
    b.add(rbox(.72, .7, .14, .07), '#2b2a35', { p: [0, K.seat[1] + .36, K.seat[2] + .34], r: [.14, 0, 0] });
    b.add(torus(.2, .045, 6, 14), '#2b2a35', { p: [0, K.seat[1] + .44, K.seat[2] - .52], r: [-.5, 0, 0] });
    body.add(b.obj());
    const back = new T.Group(), f = []; let w = new Build(); const bw = wheel(K.back[0], K.back[1], rim), fw = wheel(K.front[0], K.front[1], rim);
    for (const s of [-1, 1]) { const m = solid(bw); m.position.x = s * K.back[2]; back.add(m); } back.position.set(0, K.back[0], K.back[3]); root.add(back);
    for (const s of [-1, 1]) { const g = new T.Group(), m = solid(fw); g.add(m); g.position.set(s * K.front[2], K.front[0], K.front[3]); root.add(g); f.push({ g, m }); }
    const pilot = new T.Group(), head = new T.Group(); pilot.position.set(...K.seat); body.add(pilot);
    b = new Build(); torso(b, driver, color || '#ff6a5c'); pilot.add(b.obj()); b = new Build(); HEADS[driver](b); head.add(b.obj()); head.position.set(0, .68, .02); head.scale.setScalar(.96); pilot.add(head);
    // asa-delta: abre sozinha nos voos longos
    const wing = new T.Group(); b = new Build();
    for (const s of [-1, 1]) { const sh = new T.Shape(); sh.moveTo(0, -1.15); sh.lineTo(s * 2.5, .5); sh.quadraticCurveTo(s * 1.9, .55, s * 1.5, .95); sh.quadraticCurveTo(s * .9, .6, 0, .9); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false }); b.add(g, s < 0 ? color : shade(color, .25), { r: [Math.PI / 2, 0, s * .12] }); b.add(rbox(.07, 1.5, .07, .02), '#e8e6dc', { p: [s * .42, -.72, .1], r: [0, 0, s * .36] }); b.add(rbox(2.6, .09, .09, .03), '#ffffff', { p: [s * 1.2, .14, -.34], r: [0, s * -.58, s * .12] }); }
    b.add(star(.34, .05), '#ffffff', { p: [0, .08, .1], r: [-Math.PI / 2, 0, 0] });
    wing.add(b.obj()); wing.position.set(0, 3.25, .1); wing.visible = false; body.add(wing);
    b = new Build(); b.add(ball(2.05, 22, 16), '#7fe0ff'); const shield = solid(b.geo(), { mat: glass, shadow: false }); shield.position.y = 1.1; shield.visible = false; root.add(shield);
    return { root, body, back, front: f, backR: K.back[0], frontR: K.front[0], pilot, head, wing, shield, pipes: K.pipe };
  }

  // ---------- obstáculos vivos ----------
  function angry(b, x, y, z, r) { eyes(b, x, y, z, r); for (const s of [-1, 1]) b.add(rbox(r * 2.3, r * .6, r * .5, .02), INK, { p: [s * x, y + r * 1.05, z - r * .2], r: [0, 0, s * .42] }); }
  const ACTORS = {
    vaca() {
      const g = new T.Group(), b = new Build(), W = '#fff8ee', K = '#3a3344';
      b.add(ball(1, 18, 12), W, { p: [0, 1.35, .1], s: [.86, .8, 1.3] }); for (const q of [[.62, 1.7, .5, .42], [-.66, 1.3, -.1, .5], [.1, 2.02, -.2, .46], [-.3, 1.8, 1, .38], [.6, 1.1, -.5, .34]]) b.add(ball(q[3], 10, 8), K, { p: [q[0], q[1], q[2]], s: [.9, .55, 1] });
      b.add(ball(.3, 10, 8), '#ff9fb0', { p: [0, .68, .6], s: [1, .6, 1] }); b.add(pill(.05, .6), W, { p: [0, 1.4, 1.45], r: [.4, 0, 0] }); b.add(ball(.13, 8, 6), K, { p: [0, 1.06, 1.56] }); g.add(b.obj());
      const head = new T.Group(), h = new Build(); h.add(rbox(.86, .84, .8, .28), W, { p: [0, 0, -.1] }); h.add(rbox(.8, .44, .44, .18), '#ffb3c0', { p: [0, -.26, -.52] }); for (const s of [-1, 1]) { h.add(ball(.07, 6, 5), K, { p: [s * .18, -.22, -.74] }); h.add(cone(.12, .36, 8), '#f1dfae', { p: [s * .3, .54, 0], r: [0, 0, -s * .5] }); h.add(ball(.24, 8, 6), K, { p: [s * .62, .2, 0], s: [1.2, .55, .5] }); } h.add(ball(.3, 8, 6), K, { p: [.26, .16, -.3], s: [1, 1.1, .8] }); eyes(h, .22, .14, -.5, .16); h.add(ball(.15, 8, 6), '#ffce1f', { p: [0, -.62, -.2] });
      head.add(h.obj()); head.position.set(0, 1.75, -1.35); g.add(head); const legs = []; const l = new Build(); l.add(cyl(.19, .16, .66, 10), W, { p: [0, -.3, 0] }); l.add(cyl(.2, .22, .2, 10), K, { p: [0, -.66, 0] }); const lg = l.geo();
      for (const q of [[-.46, -.7], [.46, -.7], [-.46, .85], [.46, .85]]) { const m = solid(lg); m.position.set(q[0], .78, q[1]); g.add(m); legs.push(m); }
      return { root: g, tick(a, t) { const w = Math.cos(a.k * TAU), s = Math.min(1, Math.abs(w) * 2); legs.forEach((m, i) => { m.rotation.x = Math.sin(t * 8 + (i === 0 || i === 3 ? 0 : Math.PI)) * .5 * s; }); head.rotation.x = Math.sin(t * 2.2) * .1; head.rotation.z = Math.sin(t * 1.3) * .08; g.position.y += Math.abs(Math.sin(t * 8)) * .08 * s; } };
    },
    barril() {
      const g = new T.Group(), r = new T.Group(), b = new Build(), R = [0, 0, Math.PI / 2];
      b.add(lathe([[.01, -1.15], [1.08, -1.15], [1.24, -.9], [1.4, 0], [1.24, .9], [1.08, 1.15], [.01, 1.15]], 14), '#b5743c', { r: R }); for (const x of [-.78, .78]) b.add(cyl(1.35, 1.35, .2, 14), '#4b4a5c', { p: [x, 0, 0], r: R }); for (const x of [-1, 1]) b.add(star(.6, .08), '#ffce1f', { p: [x * 1.17, 0, 0], r: [0, Math.PI / 2, 0] }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.add(rbox(1.2, .05, .09, .02), '#7c4a22', { p: [0, Math.cos(a) * 1.41, Math.sin(a) * 1.41], r: [a, 0, 0] }); }
      r.add(b.obj()); r.position.y = 1.4; g.add(r); return { root: g, tick(a) { r.rotation.x = -a.spin; } };
    },
    bola() {
      const g = new T.Group(), r = new T.Group(), b = new Build(); b.add(ball(2.3, 20, 14), '#f6fbff'); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = -.8 + i * .2, q = Math.sqrt(1 - y * y); b.add(ball(.6, 8, 6), i % 3 ? '#cfe3f6' : '#dfeefb', { p: [Math.cos(a) * q * 2, y * 2, Math.sin(a) * q * 2] }); } b.add(rbox(.2, 1.6, .2, .05), '#8a5a33', { p: [1.6, 1.5, .4], r: [.3, 0, -.8] }); b.add(rbox(.5, .5, .3, .1), '#ff5e5b', { p: [-1.4, 1.5, .9] });
      r.add(b.obj()); r.position.y = 2.3; g.add(r); return { root: g, tick(a) { r.rotation.x = -a.spin; } };
    },
    'bola-espinho'() {
      const g = new T.Group(), r = new T.Group(), b = new Build(), R = 1.5; b.add(ball(R, 18, 12), '#56546b'); for (let i = 0; i < 16; i++) { const y = 1 - (i + .5) / 8, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, v = new V(Math.cos(a) * q, y, Math.sin(a) * q), e = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v)); b.add(cone(.3, .7, 8), '#e8e6dc', { p: [v.x * (R + .25), v.y * (R + .25), v.z * (R + .25)], r: [e.x, e.y, e.z] }); }
      r.add(b.obj()); const f = new Build(); angry(f, .5, .2, -1.4, .34); const face = f.obj(); r.position.y = face.position.y = R + .2; g.add(r, face); return { root: g, tick(a) { r.rotation.x = -a.spin; } };
    },
    'bola-fogo'() {
      const g = new T.Group(), b = new Build(), f = new Build(), c = new Build(); b.add(ball(1.3, 18, 12), '#ff6a1f'); b.add(ball(1, 14, 10), '#ffce1f', { p: [0, -.16, -.5] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(cone(.5, 1.5, 6), i % 2 ? '#f0443a' : '#ff6a1f', { p: [Math.cos(a) * .7, .9 + (i % 2) * .2, Math.sin(a) * .7 + .3], r: [.5, 0, -Math.cos(a) * .3] }); } angry(f, .42, .1, -1.32, .3);
      const q = solid(b.geo(), { mat: glow }), w = new T.Group(); w.add(q, f.obj()); w.position.y = 1.5; g.add(w); return { root: g, tick(a, t) { w.position.y = 1.5 + Math.abs(Math.sin(t * 5)) * .9; w.scale.set(1 + Math.sin(t * 13) * .05, 1 + Math.sin(t * 17) * .09, 1); } };
    },
    trator() {
      const g = new T.Group(), b = new Build(), C = '#e2432f'; b.add(rbox(1.2, .9, 2, .16), C, { p: [0, 1.5, -1] }); b.add(rbox(1.3, .24, 2.1, .06), '#33323f', { p: [0, 1, -1] }); b.add(rbox(1.7, .5, 1.5, .1), C, { p: [0, 1.3, .8] }); for (const s of [-1, 1]) { b.add(rbox(.12, 1.5, .12, .03), '#33323f', { p: [s * .76, 2.3, .2] }); b.add(rbox(.12, 1.5, .12, .03), '#33323f', { p: [s * .76, 2.3, 1.4] }); b.add(rbox(.5, .14, 1.5, .05), C, { p: [s * 1.16, 2.02, .9] }); b.add(cyl(.17, .17, .1, 10), '#fff6c9', { p: [s * .36, 1.6, -2], r: [Math.PI / 2, 0, 0] }); } b.add(rbox(2, .2, 1.8, .08), '#ffce1f', { p: [0, 3.1, .8] }); b.add(rbox(.8, .5, .08, .03), '#33323f', { p: [0, 1.3, -2] }); b.add(cyl(.1, .1, 1, 8), '#33323f', { p: [.4, 2.3, -1.3] });
      b.add(rbox(.56, .7, .46, .14), '#4f86d6', { p: [0, 1.9, .9] }); b.add(ball(.34, 12, 9), '#f4c9a0', { p: [0, 2.5, .86] }); b.add(cyl(.56, .6, .08, 14), '#f1d27a', { p: [0, 2.72, .86] }); b.add(dome(.34, 12), '#f1d27a', { p: [0, 2.72, .86] }); g.add(b.obj());
      const ws = []; for (const q of [[-1.1, 1.05, 1, 1.05, .6], [1.1, 1.05, 1, 1.05, .6], [-.86, .6, -1.7, .6, .4], [.86, .6, -1.7, .6, .4]]) { const m = solid(wheel(q[3], q[4], '#ffce1f')); m.position.set(q[0], q[1], q[2]); g.add(m); ws.push([m, q[3]]); } return { root: g, tick(a, t) { for (const w of ws) w[0].rotation.x = -a.spin / w[1]; g.position.y += Math.sin(t * 22) * .03; } };
    },
    taxi() {
      const g = new T.Group(), b = new Build(), l = new Build(), C = '#ffd21f'; b.add(slab([[-2, .4], [-2.05, .8], [-1.05, 1.06], [-.5, 1.62], [.8, 1.62], [1.3, 1.1], [2, 1], [2, .4]], 1.9, .14), C); b.add(slab([[-.94, 1.08], [-.46, 1.5], [.72, 1.5], [1.1, 1.08]], 1.96, .03), '#26324a'); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.add(rbox(.05, .16, .2, .01), i % 2 ? INK : '#ffffff', { p: [s * .96, .76, -1.6 + i * .4] }); b.add(rbox(1.7, .2, .1, .04), '#33323f', { p: [0, .56, -2.06] }); b.add(rbox(.84, .34, .3, .06), '#ffffff', { p: [0, 1.86, .1] }); g.add(b.obj());
      for (const s of [-1, 1]) { l.add(torus(.44, .12, 8, 16), '#3df0e0', { p: [s * .8, .14, -1.2], r: [Math.PI / 2, 0, 0] }); l.add(torus(.44, .12, 8, 16), '#3df0e0', { p: [s * .8, .14, 1.2], r: [Math.PI / 2, 0, 0] }); l.add(rbox(.4, .16, .08, .03), '#fff6c9', { p: [s * .62, .84, -2.08] }); l.add(rbox(.5, .14, .08, .03), '#ff3b5c', { p: [s * .6, .84, 2.04] }); } l.add(rbox(.7, .2, .34, .04), '#ff4fa3', { p: [0, 1.86, .1] }); g.add(solid(l.geo(), { mat: glow, shadow: false })); return { root: g, tick(a, t) { g.position.y += .45 + Math.sin(t * 3 + a.x) * .12; } };
    },
    prensa() {
      const g = new T.Group(), m = new T.Group(), b = new Build(); b.add(rbox(3.8, 3.2, 3, .24), '#6a6fa8', { p: [0, 1.9, 0] }); b.add(rbox(4.1, .5, 3.3, .1), '#33323f', { p: [0, .3, 0] }); for (let i = 0; i < 7; i++) b.add(rbox(.34, .56, .1, .02), '#ffce1f', { p: [-1.7 + i * .57, .3, -1.66], r: [0, 0, -.5] }); for (let i = 0; i < 7; i++) b.add(rbox(.34, .56, .1, .02), '#ffce1f', { p: [-1.7 + i * .57, .3, 1.66], r: [0, 0, .5] }); for (const s of [-1, 1]) for (const y of [.9, 3.1]) b.add(ball(.16, 8, 6), '#c9cce8', { p: [s * 1.6, y, -1.5] }); b.add(rbox(1.5, .36, .16, .05), '#1c1a2c', { p: [0, 1.22, -1.5] }); for (let i = 0; i < 5; i++) b.add(rbox(.2, .2, .1, .02), '#ffffff', { p: [-.52 + i * .26, 1.3 - (i % 2) * .16, -1.58] }); angry(b, .7, 2.2, -1.5, .44); b.add(cyl(.5, .5, 9, 12), '#c9cce8', { p: [0, 7.9, 0] }); b.add(cyl(.8, .8, .5, 12), '#33323f', { p: [0, 3.7, 0] }); m.add(b.obj()); g.add(m);
      const s = new T.Mesh(new T.CircleGeometry(2.3, 24), new T.MeshBasicMaterial({ color: INK, transparent: true, opacity: .4, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.y = .12; g.add(s); return { root: g, tick(a, t) { m.position.y = a.lift; m.position.x = a.k > .6 && a.k < .72 ? Math.sin(t * 70) * .09 : 0; s.material.opacity = .15 + .4 * (1 - a.lift / 7); s.scale.setScalar(1.3 - .5 * a.lift / 7); } };
    },
    pinguim() {
      const g = new T.Group(), w = new T.Group(), b = new Build(); b.add(lathe([[.01, .1], [.6, .16], [.84, .7], [.72, 1.4], [.56, 1.9], [.34, 2.2], [.01, 2.28]], 16), '#34415f'); b.add(ball(.7, 14, 10), '#ffffff', { p: [0, .86, -.3], s: [.84, 1.05, .8] }); b.add(ball(.4, 12, 8), '#ffffff', { p: [0, 1.76, -.3], s: [1.05, .76, .8] }); eyes(b, .2, 1.86, -.58, .13); b.add(cone(.16, .42, 8), '#ff9a2e', { p: [0, 1.64, -.76], r: [-Math.PI / 2, 0, 0] }); b.add(torus(.58, .14, 8, 16), '#ff5e5b', { p: [0, 1.42, 0], r: [Math.PI / 2, 0, 0] }); b.add(rbox(.24, .7, .12, .04), '#ff5e5b', { p: [.4, 1.1, -.64], r: [.2, 0, .1] }); for (const s of [-1, 1]) b.add(ball(.28, 10, 6), '#ff9a2e', { p: [s * .34, .12, -.24], s: [1, .4, 1.4] }); w.add(b.obj());
      const wings = []; const f = new Build(); f.add(ball(.3, 10, 8), '#34415f', { p: [0, -.5, 0], s: [.4, 2, .9] }); const fg = f.geo(); for (const s of [-1, 1]) { const q = solid(fg); q.position.set(s * .78, 1.4, 0); w.add(q); wings.push([q, s]); } g.add(w); return { root: g, tick(a, t) { w.rotation.z = Math.sin(t * 9) * .16; for (const q of wings) q[0].rotation.z = q[1] * (.5 + Math.sin(t * 12) * .3); g.position.y += Math.abs(Math.sin(t * 9)) * .12; } };
    },
    siri() {
      const g = new T.Group(), b = new Build(), C = '#ff5a3c'; b.add(ball(1, 18, 12), C, { p: [0, .95, 0], s: [1.35, .66, .95] }); b.add(ball(.9, 14, 8), '#ffd9b0', { p: [0, .74, -.14], s: [1.2, .5, .9] }); for (const s of [-1, 1]) { b.add(cyl(.09, .09, .6, 8), C, { p: [s * .4, 1.72, -.5] }); b.add(ball(.24, 12, 8), '#ffffff', { p: [s * .4, 2.06, -.52] }); b.add(ball(.12, 8, 6), INK, { p: [s * .4, 2.06, -.7] }); for (const q of [[.3, .3], [-.5, -.1], [.9, .6]]) b.add(ball(.14, 8, 6), '#ff8f6a', { p: [s * (.3 + q[1]), 1.5, q[0]], s: [1, .5, 1] }); } b.add(torus(.3, .05, 6, 10, Math.PI), INK, { p: [0, .98, -.92], r: [-.2, 0, Math.PI] }); const w = new T.Group(); w.add(b.obj());
      const claws = [], c = new Build(); c.add(pill(.14, .5), C, { p: [0, 0, -.3], r: [Math.PI / 2, 0, 0] }); c.add(ball(.46, 12, 8), C, { p: [0, .05, -.86], s: [1, .7, 1.1] }); c.add(cone(.2, .7, 8), C, { p: [.2, .08, -1.4], r: [-Math.PI / 2, 0, .2] }); c.add(cone(.2, .7, 8), C, { p: [-.2, .08, -1.4], r: [-Math.PI / 2, 0, -.2] }); const cg = c.geo(); for (const s of [-1, 1]) { const q = solid(cg); q.position.set(s * 1.24, 1, -.4); q.rotation.y = -s * .4; w.add(q); claws.push([q, s]); } const legs = [], l = new Build(); l.add(pill(.09, .6), C, { p: [.34, -.1, 0], r: [0, 0, -1] }); l.add(cone(.09, .6, 6), C, { p: [.72, -.5, 0], r: [Math.PI, 0, .2] }); const lg = l.geo(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const q = solid(lg); q.position.set(s * 1, .8, -.1 + i * .4); q.rotation.y = s < 0 ? Math.PI : 0; w.add(q); legs.push([q, i + (s > 0 ? 1 : 0)]); } w.rotation.y = Math.PI / 2; g.add(w); return { root: g, tick(a, t) { for (const q of claws) { q[0].rotation.x = .2 + Math.sin(t * 5 + q[1]) * .3; } for (const q of legs) q[0].rotation.z = Math.sin(t * 16 + q[1] * 2) * .3; g.position.y += Math.abs(Math.sin(t * 8)) * .1; } };
    },
    geiser() {
      const g = new T.Group(), b = new Build(), w = new Build(); b.add(lathe([[1.1, .02], [1.9, .02], [2.1, .2], [1.7, .5], [1.2, .5], [1.05, .1]], 16), '#c98f5a'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(ball(.42, 8, 6), i % 2 ? '#a8744a' : '#dba872', { p: [Math.cos(a) * 1.95, .2, Math.sin(a) * 1.95], s: [1, .7, 1] }); } b.add(cyl(1.15, 1.15, .1, 16), '#3db4f2', { p: [0, .24, 0] }); g.add(b.obj());
      w.add(lathe([[1.1, 0], [.8, .8], [.72, 5], [.95, 6.2]], 16), '#8fe3ff'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = i % 2 ? 1 : .6; w.add(ball(.8, 10, 8), i % 3 ? '#ffffff' : '#c9f3ff', { p: [Math.cos(a) * r, 6.4 + (i % 3) * .3, Math.sin(a) * r] }); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; w.add(ball(.5, 8, 6), '#ffffff', { p: [Math.cos(a) * 1.05, .4, Math.sin(a) * 1.05] }); } const c = w.obj({ shadow: false }); g.add(c); const bub = new Build(); for (let i = 0; i < 6; i++) bub.add(ball(.2 + i % 3 * .08, 8, 6), '#e9fbff', { p: [Math.cos(i * 2.4) * .6, .1, Math.sin(i * 2.4) * .6] }); const bb = bub.obj({ shadow: false }); g.add(bb); return { root: g, tick(a, t) { const k = a.k, h = k < .6 ? 0 : k < .66 ? (k - .6) / .06 : k < .88 ? 1 + Math.sin(t * 20) * .05 : k < .95 ? (.95 - k) / .07 : 0; c.visible = h > .02; c.scale.set(1 + Math.sin(t * 15) * .05, Math.max(.02, h), 1); c.rotation.y = t * 2; bb.visible = k > .3 && h < .1; bb.position.y = .2 + Math.abs(Math.sin(t * 9)) * .5 * (k > .45 ? 1.6 : 1); } };
    },
  };

  // ---------- itens, moedas, molas ----------
  const ITEMS = {
    rocket(b) { b.add(lathe([[.01, .9], [.2, .62], [.3, .2], [.3, -.5], [.2, -.66]], 14), '#ffffff', { r: [-Math.PI / 2, 0, 0] }); b.add(lathe([[.01, .94], [.21, .62], [.25, .48]], 14), '#f0443a', { r: [-Math.PI / 2, 0, 0], s: 1.04 }); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .78; b.add(rbox(.08, .44, .44, .03), '#f0443a', { p: [Math.cos(a) * .36, Math.sin(a) * .36, .46], r: [0, 0, a - Math.PI / 2] }); } },
    bomb(b) { b.add(ball(.56, 16, 12), '#34334a'); b.add(cyl(.17, .2, .2, 10), '#8a889c', { p: [0, .58, 0] }); b.add(pill(.05, .26), '#e8c48a', { p: [.06, .78, 0], r: [0, 0, -.4] }); b.add(star(.24, .1, 6), '#ffce1f', { p: [.16, .98, 0] }); b.add(ball(.13, 8, 6), '#ffffff', { p: [-.22, .26, -.4], s: [1, 1, .5] }); },
    oil(b) { for (const q of [[0, 0, 1.15], [.8, .4, .6], [-.7, .55, .7], [-.5, -.8, .55], [.55, -.75, .6]]) b.add(cyl(q[2], q[2] * 1.05, .08, 18), '#2c2744', { p: [q[0], .05, q[1]] }); b.add(ball(.3, 8, 6), '#8f6bff', { p: [-.3, .09, -.2], s: [1.4, .1, .6] }); b.add(ball(.2, 8, 6), '#3df0e0', { p: [.4, .09, .3], s: [1.4, .1, .6] }); },
    banana(b) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.add(pill(.15, .56), '#ffdf3d', { p: [Math.cos(a) * .36, .24, Math.sin(a) * .36], r: [Math.sin(a) * 1.05, 0, -Math.cos(a) * -1.05] }); } b.add(cyl(.11, .2, .5, 8), '#ffdf3d', { p: [0, .6, 0] }); b.add(cyl(.09, .09, .14, 8), '#6b4a25', { p: [0, .9, 0] }); },
    nitro(b) { b.add(cyl(.42, .42, 1.1, 14), '#3db4f2', { p: [0, .6, 0] }); b.add(torus(.42, .06, 6, 16), '#ffffff', { p: [0, .3, 0], r: [Math.PI / 2, 0, 0] }); b.add(torus(.42, .06, 6, 16), '#ffffff', { p: [0, .9, 0], r: [Math.PI / 2, 0, 0] }); b.add(rbox(.5, .44, .1, .03), '#f0443a', { p: [0, .6, -.4] }); b.add(cyl(.16, .2, .2, 10), '#8a889c', { p: [0, 1.24, 0] }); },
    mine(b) { b.add(lathe([[.7, 0], [.74, .14], [.5, .4], [.01, .46]], 16), '#4b4a5c'); b.add(ball(.2, 10, 8), '#f0443a', { p: [0, .5, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(cone(.12, .3, 8), '#c9cce8', { p: [Math.cos(a) * .72, .3, Math.sin(a) * .72], r: [Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1] }); } },
    rapid(b) { b.add(ball(.3, 12, 8), '#ffce1f', { s: [1, 1, 1.9] }); b.add(ball(.2, 10, 8), '#ffffff', { p: [0, 0, -.3], s: [1, 1, 1.4] }); },
  };
  const itemGeo = name => memo('item' + name, () => { const b = new Build(); (ITEMS[name] || ITEMS.rapid)(b); return b.geo(); });
  const item = name => solid(itemGeo(name), { ink: inkThin });
  const coinGeo = () => memo('coin', () => { const b = new Build(), R = [Math.PI / 2, 0, 0]; b.add(lathe([[.01, -.09], [.5, -.09], [.62, -.07], [.62, .07], [.5, .09], [.01, .09]], 20), '#ffc61a', { r: R }); b.add(torus(.53, .06, 6, 20), '#fff0a0', { p: [0, 0, 0] }); b.add(star(.34, .28), '#ff9d1a'); return b.geo(); });
  const boxGeo = () => memo('box', () => { const b = new Build(); const s = 1.5; b.add(rbox(s, s, s, .2), '#ffffff'); return b.geo(); });
  function spring(kind) {
    const g = new T.Group(), cap = new T.Group(), b = new Build(), c = new Build();
    if (!kind) { b.add(lathe([[1, 0], [.9, .5], [.74, 1.1]], 14), '#fff1d6'); c.add(lathe([[.01, -.1], [2.2, -.12], [2.34, .1], [1.9, .62], [1, .96], [.01, 1.04]], 22), '#f0443a'); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.add(ball(.44, 10, 6), '#ffffff', { p: [Math.cos(a) * 1.5, .66, Math.sin(a) * 1.5], s: [1, .5, 1], r: [Math.sin(a) * .5, 0, -Math.cos(a) * .5] }); } c.add(ball(.6, 12, 6), '#ffffff', { p: [0, .94, 0], s: [1, .3, 1] }); }
    else { const P = { neon: ['#ff4fa3', '#3df0e0', '#2b2a4a'], neve: ['#3db4f2', '#ffffff', '#7fa0c8'], praia: ['#ff8a3d', '#fff6dc', '#3db4f2'], lava: ['#f0443a', '#ffce1f', '#4b3a44'] }[kind] || ['#7c5cff', '#ffce1f', '#4b4a6c']; for (let i = 0; i < 4; i++) b.add(torus(1.5, .14, 8, 20), i % 2 ? '#e8e6dc' : '#b9b7c8', { p: [0, .16 + i * .27, 0], r: [Math.PI / 2, 0, 0] }); b.add(cyl(2, 2.15, .18, 20), P[2], { p: [0, .09, 0] }); c.add(cyl(2.2, 2.2, .34, 22), P[0], { p: [0, .3, 0] }); c.add(torus(2.15, .17, 8, 24), P[1], { p: [0, .44, 0], r: [Math.PI / 2, 0, 0] }); c.add(star(1.3, .1), P[1], { p: [0, .5, 0], r: [-Math.PI / 2, 0, 0] }); }
    g.add(b.obj()); cap.add(c.obj()); cap.position.y = 1.02; g.add(cap); return { root: g, cap };
  }

  // ---------- cenário ----------
  const leafy = (b, c, d) => { b.add(cyl(.34, .5, 2.4, 8), '#8a5a33', { p: [0, 1.2, 0] }); b.add(ball(1.9, 12, 9), c, { p: [0, 3.7, 0] }); b.add(ball(1.4, 10, 8), d, { p: [1.2, 3, .3] }); b.add(ball(1.3, 10, 8), c, { p: [-1.2, 3.1, -.3] }); b.add(ball(1.2, 10, 8), d, { p: [.1, 4.9, .1] }); };
  const pine = (b, c, d, snow) => { b.add(cyl(.28, .4, 1.4, 8), '#7c4f2c', { p: [0, .7, 0] }); for (let i = 0; i < 3; i++) { b.add(cone(2 - i * .5, 2.4, 9), i % 2 ? d : c, { p: [0, 2.3 + i * 1.4, 0] }); if (snow) b.add(cone(1.35 - i * .36, 1.5, 9), '#ffffff', { p: [0, 2.85 + i * 1.4, 0], s: [1.06, 1, 1.06] }); } };
  function tower(b, w, h, d, body, lit, seed) { b.add(rbox(w, h, d, .1), body, { p: [0, h / 2, 0] }); b.add(rbox(w * .7, 1.4, d * .7, .1), shade(body, .15), { p: [0, h + .6, 0] }); b.add(rbox(w + .3, .4, d + .3, .1), lit[1], { p: [0, h, 0] }); let n = seed; for (let y = 2; y < h - 1.6; y += 2.3) for (let i = 0; i < 3; i++) { n = (n * 16807 + 7) % 2147483647; if (n % 10 > 6) continue; const x = -w * .3 + i * w * .3, c = lit[n % lit.length]; b.add(memo('win' + w, () => new T.BoxGeometry(w * .18, 1.2, .08)), c, { p: [x, y, d / 2 + .02] }); b.add(memo('win' + w, () => 0), c, { p: [x, y, -d / 2 - .02] }); b.add(memo('win' + w, () => 0), c, { p: [w / 2 + .02, y, -d * .3 + i * d * .3], r: [0, Math.PI / 2, 0] }); b.add(memo('win' + w, () => 0), c, { p: [-w / 2 - .02, y, -d * .3 + i * d * .3], r: [0, Math.PI / 2, 0] }); } }
  const LIT = ['#ffe14d', '#3df0e0', '#ff4fa3', '#9b8cff'];
  const board = (b, dir) => { b.add(rbox(.2, 1.9, .2, .04), '#4b4a5c', { p: [-1.1, .9, 0] }); b.add(rbox(.2, 1.9, .2, .04), '#4b4a5c', { p: [1.1, .9, 0] }); b.add(rbox(3.2, 1.7, .22, .07), '#ffce1f', { p: [0, 2.2, 0] }); for (const s of [-.7, .1, .9]) for (const q of [-1, 1]) b.add(rbox(.3, .82, .14, .03), INK, { p: [s, 2.2 + q * .27, -.1], r: [0, 0, dir * q * .7] }); };
  const PROPS = {
    arvore: b => leafy(b, '#4fae3c', '#6cc84a'), arvore2: b => leafy(b, '#ff9d4a', '#ffc15c'), roxa: b => leafy(b, '#4f9f6a', '#66b978'), pinheiro: b => pine(b, '#3a8f4a', '#4aa757'), neve: b => pine(b, '#3f7f86', '#4c939a', true),
    arbusto: b => { b.add(ball(.9, 10, 7), '#55b341', { p: [0, .6, 0] }); b.add(ball(.66, 9, 6), '#74cf54', { p: [.8, .45, .1] }); b.add(ball(.6, 9, 6), '#55b341', { p: [-.76, .4, .2] }); for (const q of [[.2, 1.4, -.3], [-.5, .9, -.5], [.9, 1, -.2]]) b.add(ball(.13, 6, 5), '#ff7ab8', { p: q }); },
    flor: b => { b.add(cyl(.06, .06, .9, 6), '#3f9a3a', { p: [0, .45, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add(ball(.2, 7, 5), '#ffffff', { p: [Math.cos(a) * .27, .98, Math.sin(a) * .27], s: [1, .5, 1] }); } b.add(ball(.2, 7, 5), '#ffce1f', { p: [0, 1.02, 0] }); },
    feno: b => { b.add(cyl(1.1, 1.1, 1.5, 14), '#eec25a', { p: [0, 1.1, 0], r: [0, 0, Math.PI / 2] }); b.add(torus(1.1, .07, 6, 16), '#c9943a', { p: [.4, 1.1, 0], r: [0, Math.PI / 2, 0] }); b.add(torus(1.1, .07, 6, 16), '#c9943a', { p: [-.4, 1.1, 0], r: [0, Math.PI / 2, 0] }); b.add(torus(.6, .06, 6, 14), '#c9943a', { p: [.76, 1.1, 0], r: [0, Math.PI / 2, 0] }); },
    celeiro: b => { b.add(rbox(7, 4.4, 9, .1), '#d8432f', { p: [0, 2.2, 0] }); const roof = new T.Shape(); roof.moveTo(-4.2, 0); roof.lineTo(-2.6, 2.3); roof.lineTo(0, 3.5); roof.lineTo(2.6, 2.3); roof.lineTo(4.2, 0); roof.closePath(); const g = new T.ExtrudeGeometry(roof, { depth: 9.8, bevelEnabled: false }); g.translate(0, 0, -4.9); b.add(g, '#6a4b5a', { p: [0, 4.2, 0] }); for (const z of [-4.56, 4.56]) { b.add(rbox(3, 3.2, .14, .04), '#fff1d6', { p: [0, 1.6, z] }); b.add(rbox(2.6, 2.8, .16, .04), '#a8301f', { p: [0, 1.5, z] }); b.add(rbox(.24, 3.6, .2, .04), '#fff1d6', { p: [0, 1.5, z], r: [0, 0, .78] }); b.add(rbox(.24, 3.6, .2, .04), '#fff1d6', { p: [0, 1.5, z], r: [0, 0, -.78] }); } },
    pedra: b => { b.add(new T.DodecahedronGeometry(1.2, 0), '#a9a6ba', { p: [0, .7, 0], s: [1.2, .8, 1] }); b.add(new T.DodecahedronGeometry(.7, 0), '#8d8aa0', { p: [1.2, .35, .3] }); },
    rocha: b => { b.add(new T.DodecahedronGeometry(1.6, 0), '#5d3f48', { p: [0, 1, 0], s: [1, 1.3, 1] }); b.add(new T.DodecahedronGeometry(.9, 0), '#7a5058', { p: [1.4, .5, .3] }); b.add(new T.DodecahedronGeometry(.6, 0), '#ff7a1f', { p: [.2, 2.5, -.2] }); },
    espigao: b => { b.add(cone(1.5, 7, 6), '#57393f', { p: [0, 3.3, 0] }); b.add(cone(1, 4.4, 6), '#704850', { p: [1.5, 2, .4], r: [0, 0, -.14] }); b.add(cone(.8, 3, 6), '#57393f', { p: [-1.2, 1.4, .5], r: [0, 0, .2] }); },
    palmeira: b => { for (let i = 0; i < 6; i++) b.add(cyl(.27 - i * .015, .34 - i * .015, 1.1, 8), i % 2 ? '#b0793f' : '#9a6632', { p: [Math.pow(i, 1.6) * .1, .5 + i, 0], r: [0, 0, -.05 - i * .05] }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, x = 1.78; for (let j = 0; j < 3; j++) b.add(ball(.8 - j * .12, 8, 5), (i + j) % 2 ? '#3fae4a' : '#58c95c', { p: [x + Math.cos(a) * (.8 + j * 1), 6.3 - j * j * .36, Math.sin(a) * (.8 + j * 1)], r: [0, -a, -.3 - j * .35], s: [1.1, .16, .5] }); } for (const q of [[1.5, 5.8, .3], [2, 5.7, -.2], [1.8, 5.8, .5]]) b.add(ball(.25, 8, 6), '#7c4a22', { p: q }); },
    guardasol: b => { b.add(cyl(.07, .07, 3, 6), '#ffffff', { p: [0, 1.5, 0] }); const d = new T.ConeGeometry(2, .9, 8); b.add(d, '#ff5e5b', { p: [0, 3, 0] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.add(new T.ConeGeometry(2.02, .92, 2, 1, false, a, TAU / 8), '#ffffff', { p: [0, 3.02, 0] }); } b.add(rbox(.9, .14, 2, .05), '#3db4f2', { p: [1.5, .3, 0], r: [.05, .3, 0] }); b.add(rbox(.9, .14, .8, .05), '#3db4f2', { p: [1.2, .6, 1.05], r: [.9, .3, 0] }); },
    quiosque: b => { b.add(cyl(2.1, 2.1, 1.3, 10), '#c98f5a', { p: [0, .65, 0] }); b.add(cyl(2.3, 2.3, .2, 10), '#fff1d6', { p: [0, 1.35, 0] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .7; b.add(cyl(.12, .12, 2.6, 6), '#9a6632', { p: [Math.cos(a) * 1.9, 2.2, Math.sin(a) * 1.9] }); } b.add(cone(3.1, 1.9, 10), '#e0b45e', { p: [0, 4.2, 0] }); b.add(cone(2.1, 1.5, 10), '#eec97a', { p: [0, 4.8, 0] }); },
    prancha: b => { [['#ff7ab8', -.7], ['#ffce1f', 0], ['#3db4f2', .7]].forEach(q => { b.add(ball(.5, 10, 8), q[0], { p: [q[1], 1.3, 0], s: [.66, 2.8, .2], r: [.1, 0, 0] }); b.add(rbox(.08, 2.2, .12, .02), '#ffffff', { p: [q[1], 1.3, -.06], r: [.1, 0, 0] }); }); },
    iglu: b => { b.add(dome(2.6, 16), '#e9f3fc'); b.add(torus(2.62, .09, 6, 22), '#b9d2ea', { p: [0, .1, 0], r: [Math.PI / 2, 0, 0] }); b.add(torus(2.3, .07, 6, 22), '#b9d2ea', { p: [0, 1.2, 0], r: [Math.PI / 2, 0, 0] }); b.add(cyl(1.1, 1.1, 1.9, 12), '#d5e6f6', { p: [0, .5, -2.5], r: [Math.PI / 2, 0, 0] }); b.add(cyl(.8, .8, 1.94, 12), '#3a4a6b', { p: [0, .4, -2.52], r: [Math.PI / 2, 0, 0] }); },
    boneco: b => { b.add(ball(1, 14, 10), '#ffffff', { p: [0, .8, 0] }); b.add(ball(.74, 12, 9), '#ffffff', { p: [0, 2, 0] }); b.add(ball(.52, 12, 9), '#ffffff', { p: [0, 3, 0] }); b.add(cone(.1, .6, 8), '#ff8a2e', { p: [0, 3, -.72], r: [-Math.PI / 2, 0, 0] }); for (const s of [-1, 1]) { b.add(ball(.07, 6, 5), INK, { p: [s * .18, 3.14, -.48] }); b.add(pill(.05, 1), '#7c4f2c', { p: [s * 1.1, 2.3, 0], r: [0, 0, -s * 1] }); } b.add(cyl(.62, .62, .08, 14), '#2b2a35', { p: [0, 3.42, 0] }); b.add(cyl(.38, .4, .6, 14), '#2b2a35', { p: [0, 3.7, 0] }); b.add(torus(.5, .13, 6, 14), '#f0443a', { p: [0, 2.6, 0], r: [Math.PI / 2, 0, 0] }); },
    cristal: b => { const o = (r, h) => new T.CylinderGeometry(0, r, h, 6); b.add(o(.8, 4.4), '#8fdcff', { p: [0, 2.1, 0] }); b.add(o(.6, 3), '#b9ecff', { p: [1, 1.4, .2], r: [0, 0, -.36] }); b.add(o(.5, 2.4), '#6fc5f0', { p: [-.9, 1.1, .1], r: [0, 0, .4] }); },
    chale: b => { b.add(rbox(6, 3.2, 6, .08), '#a5683a', { p: [0, 1.6, 0] }); for (let i = 0; i < 5; i++) b.add(rbox(6.14, .12, 6.14, .02), '#7c4a26', { p: [0, .5 + i * .6, 0] }); const s = new T.Shape(); s.moveTo(-4.3, 0); s.lineTo(0, 4); s.lineTo(4.3, 0); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false }); g.translate(0, 0, -3.7); b.add(g, '#ffffff', { p: [0, 3, 0] }); for (const z of [-3.1, 3.1]) { b.add(rbox(1.3, 2, .2, .04), '#6a3d20', { p: [0, 1, z] }); for (const x of [-1.9, 1.9]) b.add(rbox(1.1, 1, .2, .04), '#ffe28a', { p: [x, 1.8, z] }); } b.add(rbox(.9, 2.6, .9, .05), '#8d8aa0', { p: [2, 5.6, 1] }); },
    predio: b => tower(b, 7, 22, 7, '#3b3a78', LIT, 11), predio2: b => tower(b, 9, 15, 8, '#4a3279', LIT, 77), predio3: b => tower(b, 6, 32, 6, '#2d3f7d', LIT, 31),
    poste: b => { b.add(cyl(.12, .18, 5.4, 8), '#4b4a78', { p: [0, 2.7, 0] }); b.add(rbox(1.8, .14, .3, .05), '#4b4a78', { p: [0, 5.4, 0] }); for (const s of [-1, 1]) b.add(ball(.4, 10, 8), s < 0 ? '#3df0e0' : '#ff4fa3', { p: [s * .8, 5.1, 0] }); },
    torre: b => { b.add(cyl(3, 3.3, 9, 14), '#a79ccf', { p: [0, 4.5, 0] }); b.add(cyl(3.6, 3.2, 1, 14), '#8d84b8', { p: [0, 9.2, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.add(rbox(1.1, 1.1, .8, .1), '#a79ccf', { p: [Math.cos(a) * 3.2, 10.2, Math.sin(a) * 3.2], r: [0, -a + Math.PI / 2, 0] }); } b.add(cone(2.9, 4.4, 14), '#7c5cff', { p: [0, 12.2, 0] }); b.add(cyl(.07, .07, 2, 6), '#ffffff', { p: [0, 15, 0] }); b.add(rbox(1.5, .8, .06, .01), '#ffce1f', { p: [.8, 15.5, 0] }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.add(rbox(.8, 1.7, .3, .1), '#2b2a4a', { p: [Math.cos(a) * 3.05, 5.4, Math.sin(a) * 3.05], r: [0, -a + Math.PI / 2, 0] }); } },
    veleiro: b => { b.add(slab([[-2.6, 1], [-1.8, 0], [1.8, 0], [2.2, 1]], 1.7, .2), '#ffffff'); b.add(rbox(1.84, .2, 4.4, .05), '#f0443a', { p: [0, 1.02, -.1] }); b.add(cyl(.09, .09, 6.4, 8), '#9a6632', { p: [0, 4.2, -.2] }); const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(2.5, 0); s.lineTo(0, 5); s.closePath(); b.add(new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }), '#ffce1f', { p: [0, 1.9, 0], r: [0, -Math.PI / 2, 0] }); const q = new T.Shape(); q.moveTo(0, 0); q.lineTo(-1.9, 0); q.lineTo(0, 4); q.closePath(); b.add(new T.ExtrudeGeometry(q, { depth: .06, bevelEnabled: false }), '#ff8a3d', { p: [0, 1.9, -.4], r: [0, -Math.PI / 2, 0] }); },
    farol: b => { for (let i = 0; i < 5; i++) b.add(cyl(2.5 - i * .24, 2.74 - i * .24, 3.2, 16), i % 2 ? '#f0443a' : '#ffffff', { p: [0, 1.6 + i * 3.2, 0] }); b.add(cyl(2.2, 2.2, .5, 16), '#33323f', { p: [0, 16.2, 0] }); b.add(cyl(1, 1, 2, 12), '#fff3b0', { p: [0, 17.4, 0] }); b.add(cone(1.7, 1.7, 14), '#f0443a', { p: [0, 19.2, 0] }); b.add(new T.DodecahedronGeometry(4.4, 0), '#a9a6ba', { p: [0, -1.4, 0], s: [1.4, .7, 1.4] }); },
    balao: b => { b.add(lathe([[.7, -4.6], [1.6, -3.4], [3.5, -.8], [3.8, 1], [3, 2.9], [1.5, 3.9], [.01, 4.1]], 16), '#ff5e5b'); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; b.add(new T.LatheGeometry([[.72, -4.6], [1.64, -3.4], [3.56, -.8], [3.86, 1], [3.05, 2.9], [1.52, 3.94], [.01, 4.16]].map(p => new T.Vector2(p[0], p[1])), 2, a, TAU / 8), '#ffce1f'); } b.add(rbox(1.5, 1.2, 1.5, .1), '#a5683a', { p: [0, -6.6, 0] }); for (const s of [-1, 1]) for (const q of [-1, 1]) b.add(cyl(.04, .04, 1.9, 5), INK, { p: [s * .6, -5.4, q * .6] }); },
    nuvem: b => { for (const q of [[0, 0, 0, 3.4], [3.4, -.5, .3, 2.5], [-3.5, -.6, 0, 2.6], [1.5, 1.6, 0, 2.5], [-1.6, 1.3, .4, 2.3], [5.6, -1.1, 0, 1.5], [-5.6, -1.2, 0, 1.5]]) b.add(ball(q[3], 12, 8), '#ffffff', { p: [q[0], q[1], q[2]], s: [1, .8, .8] }); },
    monte: b => { const g = new T.ConeGeometry(42, 62, 7, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), n = Math.sin(P.getX(i) * .31 + y) * 4; if (y > -30 && y < 30) { P.setX(i, P.getX(i) * (1 + n * .03)); P.setZ(i, P.getZ(i) * (1 - n * .03)); } } const q = g.toNonIndexed(); q.computeVertexNormals(); b.add(q, '#ffffff', { p: [0, 20, 0] }); },
    placa: b => board(b, 1), placaD: b => board(b, -1),
    gente: b => { b.add(lathe([[.01, 0], [.44, .02], [.46, .5], [.3, .95], [.01, 1]], 9), '#ffffff'); b.add(ball(.36, 9, 7), '#ffd9b0', { p: [0, 1.24, 0] }); for (const s of [-1, 1]) b.add(pill(.09, .36), '#ffffff', { p: [s * .46, 1, 0], r: [0, 0, -s * .6] }); },
  };
  const propGeo = name => memo('prop' + name, () => { const b = new Build(); PROPS[name](b); return b.geo(); });
  const mm = new T.Matrix4(), mq = new T.Quaternion(), me = new T.Euler();
  // Muitas cópias de uma forma: list = [{x,y,z (three), r, s, c, tilt}].
  function many(geo, list, o) {
    o = o || {}; const g = new T.Group(), a = new T.InstancedMesh(geo, o.mat || toon, list.length);
    list.forEach((p, i) => { mm.compose(new V(p.x, p.y, p.z), mq.setFromEuler(me.set(p.tilt || 0, p.r || 0, 0, 'YXZ')), typeof p.s === 'object' ? new V(...p.s) : new V(p.s || 1, p.s || 1, p.s || 1)); a.setMatrixAt(i, mm); if (p.c) a.setColorAt(i, new T.Color(p.c)); });
    a.castShadow = o.shadow !== false; a.receiveShadow = !!o.receive; a.computeBoundingSphere(); g.add(a);
    if (o.ink !== false) { const e = new T.InstancedMesh(geo, o.ink || ink, list.length); e.instanceMatrix = a.instanceMatrix; e.boundingSphere = a.boundingSphere; g.add(e); }
    g.main = a; return g;
  }
  window.KartModels = { INK, ramp, toon, glow, glass, ink, inkThin, inkFar, Build, solid, rbox, slab, ball, dome, cyl, cone, torus, lathe, pill, star, shade, kart, actor: n => ACTORS[n](), item, itemGeo, coinGeo, boxGeo, spring, propGeo, many };
})();
