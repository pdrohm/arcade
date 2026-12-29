// Golfe: o celular é o taco. Regras e física puras (sem relógio nem rede). Buracos em ./holes.js, desenho em ./tv.js.
// Mundo em metros: x direita, z para a bandeira, y altura. O chão é plano; o caimento do green é uma aceleração (sl).
'use strict';
const { clamp, r2, wobble, rank } = require('../../shared/motion/simkit');
const HOLES = require('./holes');

const G = 9.8, D2R = Math.PI / 180, RB = .13;   // RB: raio da bola no minigolfe
// max: metros com 100% de força. T: tempo no ar. hk: quanto da velocidade sobra no primeiro quique
const CLUBS = [
  { n: 'Lasca', max: 28, T: 1.6, hk: .3 }, { n: 'Cunha', max: 52, T: 2.6, hk: .08 }, { n: 'Pitching', max: 76, T: 2.9, hk: .09 }, { n: 'Ferro 8', max: 100, T: 3.1, hk: .11 },
  { n: 'Ferro 6', max: 124, T: 3.3, hk: .13 }, { n: 'Ferro 4', max: 150, T: 3.5, hk: .15 }, { n: 'Madeira', max: 180, T: 3.7, hk: .17 }, { n: 'Driver', max: 215, T: 3.9, hk: .19 }, { n: 'Putter', max: 30, T: 0, hk: 1 },
];
const PUTTER = 8;
const SURF = {   // e: quique para cima; k: o que sobra para a frente; fr: freio rolando; lie: alcance; mess: castiga o erro
  fair: { e: .32, k: .75, fr: 3, lie: 1, mess: 1 }, tee: { e: .32, k: .75, fr: 3, lie: 1, mess: 1 }, green: { e: .26, k: .7, fr: 1.9, lie: 1, mess: 1 },
  rough: { e: .16, k: .5, fr: 7.5, lie: .92, mess: 1.25 }, sand: { e: 0, k: .1, fr: 22, lie: .82, mess: 1.5 }, water: { e: 0, k: 0, fr: 9, lie: 1, mess: 1 },
};
const POINTS = [[1.5, 10], [3, 7], [5, 5], [8, 3], [12, 2], [20, 1]];   // Mais perto: distância → pontos
const FULL = .8, SOFT = .55;   // força do gesto que vale 100% na barra: tacada cheia; putt

function inside(p, x, z) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
const box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
const cache = new Map();   // dados de apoio de cada buraco (caixas e paredes)
function aux(H) {
  let a = cache.get(H); if (a) return a;
  a = { boxes: (H.shapes || []).map(s => box(s.p)), segs: [] };
  if (H.mini) for (const poly of H.walls.concat(H.blocks)) for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a.segs.push([p[0], p[1], q[0], q[1]]); }
  cache.set(H, a); return a;
}
function surf(H, x, z) {
  if (H.mini) { for (const p of H.ponds) if (inside(p, x, z)) return 'water'; return 'green'; }
  const b = aux(H).boxes;
  for (let i = H.shapes.length - 1; i >= 0; i--) if (x >= b[i][0] && x <= b[i][2] && z >= b[i][1] && z <= b[i][3] && inside(H.shapes[i].p, x, z)) return H.shapes[i].t;
  return H.base;
}
const MF = 1.35;   // freio do tapete do minigolfe
const millShut = (m, t) => { const a = ((t * m.sp) % 90 + 90) % 90; return a < 19 || a > 71; };
const moverX = (m, t) => m.x + Math.sin(t * m.sp) * m.amp;

// ---------- bola ----------
// devolve null (andando) ou 'stop' | 'hole' | 'water' | 'out'. live: moinho, bloco e sons (a previsão não usa)
function move(w, b, dt, live) {
  const H = w.H;
  if (H.mini) return moveMini(w, b, dt, live);
  const pin = H.pin;
  if (b.air) {
    b.vx += b.ax * dt; b.vz += b.az * dt; b.vy -= G * dt; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt;
    if (!b.tree) for (const t of H.trees) {
      const dx = b.x - t[0], dz = b.z - t[1], palm = t[4] === 2;
      if (b.y < t[3] && b.y > (palm ? t[3] * .62 : t[3] * .16) && dx * dx + dz * dz < t[2] * t[2] * .8) { b.vx *= -.12; b.vz *= -.12; b.vy = Math.min(0, b.vy * .2); b.ax = b.az = 0; b.tree = true; if (live) live({ k: 'tree', x: r2(b.x), y: r2(b.y), z: r2(b.z), pt: palm ? 1 : 0 }); break; }
    }
    const px = b.x - pin[0], pz = b.z - pin[1];
    if (!b.pinHit && b.y < 2.3 && px * px + pz * pz < .09) { b.pinHit = true; b.vx *= .06; b.vz *= .06; b.vy = Math.min(b.vy, 0); if (live) live({ k: 'pin', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
    if (b.y > 0) return outside(H, b);
    b.y = 0;
    const s = surf(H, b.x, b.z), q = SURF[s];
    if (s === 'water') return 'water';
    const first = !b.landed, hit = -b.vy; b.landed = true; b.ax = b.az = 0;
    const k = (first && !b.tree ? b.hk : 1) * q.k / .75; b.vx *= k; b.vz *= k; b.vy = hit * q.e;
    if (live) live({ k: 'land', s, x: r2(b.x), y: 0, z: r2(b.z), v: r2(Math.min(1, hit / 16)) });
    if (b.vy < 1.1) { b.vy = 0; b.air = false; }
    return null;
  }
  const s = surf(H, b.x, b.z); if (s === 'water') return 'water';
  const v = Math.hypot(b.vx, b.vz), fr = SURF[s].fr, dx = pin[0] - b.x, dz = pin[1] - b.z, d = Math.hypot(dx, dz);
  if (d < .42 * (1 - Math.max(0, v - 1.6) / 5.2) && v < 4.6) return 'hole';
  const sx = s === 'green' ? H.sl[0] : 0, sz = s === 'green' ? H.sl[1] : 0;
  if (v < .14) { b.vx = b.vz = 0; return 'stop'; }
  const nv = Math.max(0, v - fr * dt); b.vx = b.vx * nv / v + sx * dt; b.vz = b.vz * nv / v + sz * dt;
  b.x += b.vx * dt; b.z += b.vz * dt;
  return outside(H, b);
}
function outside(H, b) { return b.x < Math.min(0, H.pin[0]) - 85 || b.x > Math.max(0, H.pin[0]) + 85 || b.z < -45 || b.z > H.pin[1] + 70 ? 'out' : null; }
function bounce(b, nx, nz, e) { const vn = b.vx * nx + b.vz * nz; if (vn >= 0) return 0; b.vx -= (1 + e) * vn * nx; b.vz -= (1 + e) * vn * nz; return -vn; }
function hitSeg(b, s, r, e) {
  const ex = s[2] - s[0], ez = s[3] - s[1], l = ex * ex + ez * ez || 1e-6, t = clamp(((b.x - s[0]) * ex + (b.z - s[1]) * ez) / l, 0, 1), dx = b.x - s[0] - ex * t, dz = b.z - s[1] - ez * t, d = Math.hypot(dx, dz);
  if (d >= r || d < 1e-6) return 0;
  const v = bounce(b, dx / d, dz / d, e); b.x += dx / d * (r - d); b.z += dz / d * (r - d); return v;
}
function moveMini(w, b, dt, live) {
  const H = w.H, segs = aux(H).segs;
  if (b.hide > 0) { b.hide -= dt; if (b.hide <= 0 && live) live({ k: 'tubeout', x: b.x, y: .1, z: b.z }); return null; }
  let v = Math.hypot(b.vx, b.vz); const n = clamp(Math.ceil(v * dt / .07), 1, 8), h = dt / n; let bang = 0;
  for (let i = 0; i < n; i++) {
    const z0 = b.z; b.x += b.vx * h; b.z += b.vz * h;
    for (const s of segs) bang = Math.max(bang, hitSeg(b, s, RB, .74));
    for (const p of H.bumps) {
      const dx = b.x - p[0], dz = b.z - p[1], d = Math.hypot(dx, dz) || 1e-6;
      if (d < p[2] + RB) { const q = bounce(b, dx / d, dz / d, .95); b.x = p[0] + dx / d * (p[2] + RB); b.z = p[1] + dz / d * (p[2] + RB); if (q > .2) { b.vx += dx / d * .8; b.vz += dz / d * .8; if (live) live({ k: 'bump', x: p[0], y: .4, z: p[1] }); } }
    }
    if (live && H.mill && Math.abs(b.x - H.mill.x) < H.mill.w / 2 && millShut(H.mill, w.time)) {
      const m = H.mill.z, e = RB + .06;
      if (z0 <= m - e && b.z > m - e && b.vz > 0) { b.z = m - e; b.vz *= -.55; live({ k: 'blade', x: r2(b.x), y: .3, z: m }); }
      else if (z0 >= m + e && b.z < m + e && b.vz < 0) { b.z = m + e; b.vz *= -.55; live({ k: 'blade', x: r2(b.x), y: .3, z: m }); }
    }
    if (live && H.mover) {
      const m = H.mover, x = moverX(m, w.time), x0 = x - m.w / 2, x1 = x + m.w / 2, a = m.z - m.d / 2, c = m.z + m.d / 2;
      for (const s of [[x0, a, x1, a], [x1, a, x1, c], [x1, c, x0, c], [x0, c, x0, a]]) bang = Math.max(bang, hitSeg(b, s, RB, .7));
      if (b.x > x0 && b.x < x1 && b.z > a && b.z < c) b.z = b.z < m.z ? a - RB : c + RB;
    }
  }
  if (bang > .35 && live) live({ k: 'wall', x: r2(b.x), y: .15, z: r2(b.z), v: r2(Math.min(1, bang / 5)) });
  if (H.tube && Math.hypot(b.x - H.tube.x, b.z - H.tube.z) < H.tube.r) {
    const t = H.tube, sp = clamp(Math.hypot(b.vx, b.vz) * .55 + 1.6, 2.6, 5.2); if (live) live({ k: 'tube', x: t.x, y: .1, z: t.z });
    b.x = t.tx; b.z = t.tz; b.vx = t.d[0] * sp; b.vz = t.d[1] * sp; b.hide = .55; return null;
  }
  if (surf(H, b.x, b.z) === 'water') return 'water';
  v = Math.hypot(b.vx, b.vz);
  const d = Math.hypot(H.pin[0] - b.x, H.pin[1] - b.z);
  if (d < .34 * (1 - Math.max(0, v - 2) / 7) && v < 5.4) return 'hole';
  let ax = 0, az = 0; for (const q of H.zones) if (inside(q.p, b.x, b.z)) { ax += q.a[0]; az += q.a[1]; }
  if (v < .12 && Math.hypot(ax, az) < MF) { b.vx = b.vz = 0; return 'stop'; }
  const nv = Math.max(0, v - MF * dt); if (v > 1e-6) { b.vx *= nv / v; b.vz *= nv / v; }
  b.vx += ax * dt; b.vz += az * dt; b.t = (b.t || 0) + dt;
  if (b.t > 14) return 'stop';   // nunca fica rolando para sempre
  return b.x < -20 || b.x > 20 || b.z < -9 || b.z > 30 ? 'out' : null;
}

// ---------- mira ----------
const cur = w => w.ps[w.cur];
const dirOf = w => { const a = w.base + w.aim * D2R; return [Math.sin(a), Math.cos(a)]; };
function clear(H, x0, z0, x1, z1) {   // dá para ir reto no minigolfe?
  for (const s of aux(H).segs) {
    const d = (x1 - x0) * (s[3] - s[1]) - (z1 - z0) * (s[2] - s[0]); if (Math.abs(d) < 1e-9) continue;
    const t = ((s[0] - x0) * (s[3] - s[1]) - (s[1] - z0) * (s[2] - s[0])) / d, u = ((s[0] - x0) * (z1 - z0) - (s[1] - z0) * (x1 - x0)) / d;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) return false;
  }
  return true;
}
// caminho que falta no minigolfe: o ponto da rota mais adiante que dá para ver
function miniPath(H, x, z) {
  const R = H.route, T = H.tube, dist = (a, b) => T && a[0] === T.x && a[1] === T.z ? Math.hypot(T.tx - b[0], T.tz - b[1]) : Math.hypot(a[0] - b[0], a[1] - b[1]);
  const pin = R[R.length - 1], from = [x, z];
  if (clear(H, x, z, pin[0], pin[1])) return { to: pin, len: dist(from, pin) };
  for (let i = R.length - 2; i >= 0; i--) if (clear(H, x, z, R[i][0], R[i][1]) && dist(from, R[i]) > .5) { let l = dist(from, R[i]); for (let k = i; k < R.length - 1; k++) l += dist(R[k], R[k + 1]); return { to: R[i], len: l }; }
  let best = pin, bd = 1e9; for (const q of R) { const d = dist(from, q); if (d < bd) { bd = d; best = q; } }
  return { to: best, len: bd + 6 };
}
const reachOf = (w, p) => (p.lie === 'sand' ? 100 : p.lie === 'rough' ? 180 : p.st ? 180 : 215) * SURF[p.lie].lie;
// alvo da jogada (aonde a mira aponta sozinha)
function target(w, p) {
  const H = w.H, dp = Math.hypot(H.pin[0] - p.x, H.pin[1] - p.z), reach = reachOf(w, p);
  if (dp <= reach && !(H.safe && !p.st)) return H.pin;
  for (let i = H.route.length - 1; i >= 0; i--) { const q = H.route[i], d = Math.hypot(q[0] - p.x, q[1] - p.z); if (d <= reach && d > 25 && Math.hypot(q[0] - H.pin[0], q[1] - H.pin[1]) < dp - 20) return q; }
  const q = H.route.find(r => Math.hypot(r[0] - H.pin[0], r[1] - H.pin[1]) < dp - 20) || H.pin, d = Math.hypot(q[0] - p.x, q[1] - p.z) || 1, k = Math.min(1, reach * .9 / d);
  return [p.x + (q[0] - p.x) * k, p.z + (q[1] - p.z) * k];
}
const newBall = p => ({ x: p.x, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, ax: 0, az: 0, air: false, hk: 1 });
// monta a bola saindo. ratio: distância ÷ distância do alvo. curve: −1 (esquerda) … 1 (direita)
function strike(w, p, ratio, curve, aim) {
  const b = newBall(p), a = w.base + (aim === undefined ? w.aim : aim) * D2R + (w.soft ? curve * 3.5 * D2R : 0), dx = Math.sin(a), dz = Math.cos(a);
  if (w.H.mini) { const v = Math.min(11, Math.sqrt(2 * MF * w.td * ratio)); b.vx = dx * v; b.vz = dz * v; return b; }
  if (w.club === PUTTER) { const f = clamp(SURF.green.fr - w.H.sl[0] * dx - w.H.sl[1] * dz, .8, 4), v = Math.sqrt(2 * f * (w.td + .45) * ratio); b.vx = dx * v; b.vz = dz * v; return b; }
  const c = CLUBS[w.club], dist = Math.min(w.td * ratio, c.max * 1.12), carry = dist / (1 + c.rk), T = c.T * (.62 + .38 * Math.min(1, dist / c.max)), lat = 2 * carry * .2 * curve / (T * T);
  b.air = true; b.hk = c.hk; b.vx = dx * carry / T; b.vz = dz * carry / T; b.vy = G * T / 2;
  b.ax = w.wind[0] * .3 + dz * lat; b.az = w.wind[1] * .3 - dx * lat; return b;
}
// quanto a bola anda depois de cair, por taco (medido uma vez, numa pista reta)
{
  const flat = { H: { pin: [999, 999], shapes: [], base: 'fair', trees: [], sl: [0, 0], route: [] }, base: 0, aim: 0, wind: [0, 0] }; flat.H.pin = [0, 900];
  CLUBS.forEach((c, i) => { c.rk = 0; if (i === PUTTER) return; flat.club = i; flat.td = c.max * .85; const b = strike(flat, { x: 0, z: 0 }, 1, 0); let n = 0; while (!move(flat, b, 1 / 60) && n++ < 1500); c.rk = b.z / flat.td - 1; });
}
function roll(w, b, max, each) { let r = null, n = 0; while (!(r = move(w, b, 1 / 60, null)) && n < max) { n++; if (each) each(b, n); } return r || 'stop'; }

// distância, taco e linha da mira (muda enquanto a pessoa vira o celular)
function reckon(w) {
  const p = cur(w), H = w.H, d = dirOf(w);
  if (H.mini) {
    const m = w.path; let up = 0;
    for (const q of H.zones) { const c = box(q.p); if (q.a[1] < 0 && p.z < c[1] + .5 && w.H.pin[1] > c[3]) up += -q.a[1] * (c[3] - c[1]) / MF; }
    w.td = clamp(m.len + up + .9, 1.6, 40); w.club = PUTTER; w.tg = .69;
  } else {
    const dp = Math.hypot(H.pin[0] - p.x, H.pin[1] - p.z), reach = reachOf(w, p), lie = SURF[p.lie].lie;
    let td = Math.hypot(w.to[0] - p.x, w.to[1] - p.z);
    const ap = Math.atan2(H.pin[0] - p.x, H.pin[1] - p.z), off = Math.atan2(Math.sin(ap - w.base - w.aim * D2R), Math.cos(ap - w.base - w.aim * D2R)) / D2R;
    if (dp <= reach && Math.abs(off) < 7) td = dp;   // apontou para a bandeira: a força passa a ser a da bandeira
    w.td = td;
    if (p.lie === 'green') { w.club = PUTTER; w.tg = .69; }
    else { let i = 0; const top = p.lie === 'sand' ? 3 : p.lie === 'rough' || p.st ? 6 : 7; while (i < top && CLUBS[i].max * lie * .97 < td) i++; w.club = i; w.tg = clamp(td / (CLUBS[i].max * lie), .3, 1); }
  }
  w.soft = w.club === PUTTER;
  w.ln = [];
  if (!w.soft) { w.mk = [p.x + d[0] * w.td, p.z + d[1] * w.td]; return; }
  // putt: mostra por onde a bola vai rolar com a força certa
  const b = strike(w, p, 1, 0); let turns = 0, vx = b.vx, vz = b.vz, stop = false; const pts = [];
  const r = roll(w, b, 420, (q, n) => {
    if (stop) return;
    const t = H.mini && (vx * q.vx + vz * q.vz) / ((Math.hypot(vx, vz) || 1) * (Math.hypot(q.vx, q.vz) || 1)) < .985; vx = q.vx; vz = q.vz;
    if (q.hide > 0) { stop = true; return; }
    if (t) { pts.push(r2(q.x), r2(q.z)); if (++turns > 2) stop = true; } else if (n % 14 === 0 && pts.length < 32) pts.push(r2(q.x), r2(q.z));
  });
  if (!stop) pts.push(r2(b.x), r2(b.z));
  w.ln = pts; w.inHole = r === 'hole' && !stop ? 1 : 0; w.mk = [pts[pts.length - 2], pts[pts.length - 1]];
}

// ---------- partida ----------
function pickHoles(level, n, rnd) {
  const all = HOLES[level], idx = all.map((_, i) => i);
  if (level === 'mini' || level === 'perto') { const keep = idx.slice().sort(() => rnd() - .5).slice(0, n).sort((a, b) => a - b); return keep.map(i => all[i]); }
  let keep; do { keep = idx.slice().sort(() => rnd() - .5).slice(0, n); } while (n < 5 && keep.reduce((s, i) => s + all[i].par, 0) > n * 3 + 1 + (n > 2 ? 1 : 0));
  return keep.sort((a, b) => a - b).map(i => all[i]);
}
function create(entrants, o) {
  const w = {
    level: o.level, rnd: o.rnd, time: 0, fx: [], sceneId: 0, holes: pickHoles(o.level, o.length || 3, o.rnd), hi: -1, cur: 0, ph: 'intro', pt: 0,
    ps: entrants.map(e => ({ id: e.slot, name: e.name, x: 0, y: 0, z: 0, st: 0, done: false, lie: 'tee', hs: [], tot: 0, par: 0, pts: 0, ref: null, ev: null, touch: false })),
    aim: 0, base: 0, td: 1, tg: .8, club: 7, ln: [], mk: [0, 0], wind: [0, 0], meter: 0, sw: 0, honor: 0,
  };
  w.perto = o.level === 'perto'; openHole(w); return w;
}
function openHole(w) {
  w.hi++; w.H = w.holes[w.hi]; w.sceneId = w.hi + 1; w.ph = 'intro'; w.pt = 0;
  const H = w.H, a = w.rnd() * 6.283, s = H.wind * (.55 + w.rnd() * .6); w.wind = H.mini ? [0, 0] : [r2(Math.sin(a) * s), r2(Math.cos(a) * s)];
  const t = H.mini ? H.tee : [0, 0];
  for (const p of w.ps) { p.x = t[0]; p.z = t[1]; p.y = 0; p.st = 0; p.done = false; p.lie = H.mini ? 'green' : 'tee'; p.near = null; p.got = null; p.call = ''; }
  w.cur = w.ps.length ? w.hi % w.ps.length : 0; address(w);
  w.ph = 'intro';
}
const left = (w, p) => Math.hypot(w.H.pin[0] - p.x, w.H.pin[1] - p.z);
// quem joga: primeiro todos saem do começo; depois, quem está mais longe
function nextUp(w) {
  const n = w.ps.length, wait = w.ps.filter(p => !p.done); if (!wait.length) return -1;
  for (let i = 0; i < n; i++) { const p = w.ps[(w.hi + i) % n]; if (!p.done && !p.st) return p.id; }
  return wait.reduce((a, b) => (left(w, b) > left(w, a) + .01 ? b : a)).id;
}
function address(w) {   // a pessoa da vez chega na bola
  const p = cur(w); w.ph = 'aim'; w.pt = 0; w.aim = 0; w.aimTo = 0; w.nudge = w.nudge0 = 0; w.meter = 0; w.pk = 0; w.lock = false; p.ref = null; p.plan = null; w.ball = null;
  if (w.H.mini) { w.path = miniPath(w.H, p.x, p.z); w.to = w.path.to; } else w.to = target(w, p);
  w.base = Math.atan2(w.to[0] - p.x, w.to[1] - p.z); reckon(w);
  w.span = w.H.mini ? 85 : w.soft ? 16 : 34; w.gain = w.H.mini ? 1.6 : w.soft ? .5 : 1;
}
const ev = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const limit = w => (w.H.mini ? 7 : w.H.par + 3);

function aimStep(w, p, i, dt) {
  // antes de apertar: virar o celular (ou arrastar o dedo) gira a mira
  if (i.taps || i.keys) { const k = (s, c) => s.includes(c); const v = (w.soft && !w.H.mini ? 5 : 16) * dt; if (k(i.keys, 'l')) w.nudge = (w.nudge || 0) - v; if (k(i.keys, 'r')) w.nudge = (w.nudge || 0) + v; }
  const yaw = i.touch ? i.ax * 24 : i.yaw;
  if (i.on && !i.hold && (i.touch ? !w.lock : Math.abs(i.pitch) < 62)) {
    if (p.ref === null) { if (w.pt > .3 || i.touch) { p.ref = yaw; w.nudge = 0; } }
    else {
      let d = yaw - p.ref; d = d > 180 ? d - 360 : d < -180 ? d + 360 : d;
      if (!i.touch) { const m = w.span / w.gain; if (d > m) p.ref += d - m; else if (d < -m) p.ref += d + m; }   // passou do limite: o centro anda junto
      const to = clamp(d * w.gain * (i.touch ? 1.4 : 1) + (w.nudge || 0), -w.span, w.span); w.aimTo = to;
    }
  } else if (i.touch && w.nudge) w.aimTo = clamp((w.aimTo || 0) + w.nudge - (w.nudge0 || 0), -w.span, w.span);
  w.nudge0 = w.nudge || 0;
  if (p.ref === null) w.aimTo = 0;
  const old = w.aim; w.aim += (w.aimTo - w.aim) * Math.min(1, dt * 14);
  if (Math.abs(w.aim - old) > .004) reckon(w);
}
function hitBall(w, p, s) {
  const lim = w.soft ? SOFT : FULL, pw = clamp(s.p / lim, .06, 1.3), e0 = pw / w.tg - 1, mess = SURF[p.lie].mess;
  let e = Math.sign(e0) * Math.max(0, Math.abs(e0) - .07) * .85 * mess; e = clamp(e, -.72, w.soft ? .7 : .4);
  const tw = clamp(s.tw || 0, -1, 1), t = Math.max(0, Math.abs(tw) - .2) / .8;
  let curve = Math.sign(tw) * Math.pow(t, 1.2) * mess;
  if (!w.soft && pw > 1.1) curve += (Math.abs(tw) > .05 ? Math.sign(tw) : w.rnd() < .5 ? -1 : 1) * (pw - 1.1) * 1.8;
  curve = clamp(curve, -1.2, 1.2);
  p.px = p.x; p.pz = p.z; p.plie = p.lie; p.st++; w.power = pw; w.curve = r2(curve);
  w.ball = strike(w, p, 1 + e, curve); w.track = []; w.ph = 'fly'; w.pt = 0; w.sw = 1; w.d0 = left(w, p);
  const best = Math.abs(e) < .001 && Math.abs(curve) < .12;
  const say = best ? 'NO PONTO!' : Math.abs(curve) > .3 ? (curve > 0 ? 'ABRIU PARA A DIREITA' : 'FECHOU PARA A ESQUERDA') : e > .16 ? 'FORTE DEMAIS' : e < -.16 ? 'FRACO' : 'BOA!';
  w.fx.push({ k: 'hit', x: r2(p.x), y: 0, z: r2(p.z), p: r2(pw), c: w.club, soft: w.soft ? 1 : 0, g: best ? 2 : Math.abs(e) < .16 && Math.abs(curve) <= .3 ? 1 : 0, say, s: p.plie });
  ev(p, best ? 'great' : 'hit');
}
const CALL = d => (d <= -3 ? 'ALBATROZ!' : d === -2 ? 'EAGLE!' : d === -1 ? 'BIRDIE!' : d === 0 ? 'PAR' : d === 1 ? 'BOGEY' : d === 2 ? 'BOGEY DUPLO' : '+' + d);
function finish(w, p, how) {
  p.done = true; const d = p.st - w.H.par;
  p.call = how === 'lim' ? 'LIMITE' : p.st === 1 ? 'HOLE IN ONE!' : CALL(d);
  if (how === 'hole') {
    p.x = w.H.pin[0]; p.z = w.H.pin[1]; p.y = 0;
    w.fx.push({ k: 'cup', x: p.x, y: 0, z: p.z, g: p.st === 1 ? 3 : d < 0 ? 2 : d === 0 ? 1 : 0 });
    if (p.st === 1 || d <= 0) w.say = { t: p.call, s: p.st === 1 ? 'De primeira! ' + p.name : p.name + ' em ' + p.st + (p.st > 1 ? ' tacadas' : ' tacada'), slot: p.id };
    ev(p, d < 0 || p.st === 1 ? 'win' : 'good');
  }
}
function near(w, p, hole) {   // Mais perto: pontos pela distância
  const d = hole ? 0 : left(w, p); p.near = r2(d); p.done = true;
  let v = 0; if (hole) v = 20; else if (p.lie !== 'water') for (const q of POINTS) if (d <= q[0]) { v = q[1]; break; }
  p.got = v; p.pts += v;
  if (hole) { w.say = { t: 'HOLE IN ONE!', s: '+20 pontos para ' + p.name, slot: p.id }; ev(p, 'win'); w.fx.push({ k: 'cup', x: w.H.pin[0], y: 0, z: w.H.pin[1], g: 3 }); }
  else { w.fx.push({ k: 'near', x: r2(p.x), y: 0, z: r2(p.z), v, d: r2(d) }); ev(p, v >= 7 ? 'great' : v ? 'good' : 'bad'); }
}
function settle(w, p, r) {   // a bola parou, caiu no buraco ou na água
  const b = w.ball, H = w.H; w.ph = 'rest'; w.pt = 0; w.wait = 1.1; w.res = r;
  p.x = b.x; p.z = b.z; p.y = 0;
  if (r === 'hole') { if (w.perto) near(w, p, true); else finish(w, p, 'hole'); if (p.st === 1 || w.perto || p.st <= H.par) w.wait = 2.2; else w.wait = 1.5; return; }
  if (r === 'water' || r === 'out') {
    w.fx.push({ k: r === 'water' ? 'splash' : 'lost', x: r2(b.x), y: 0, z: r2(b.z) }); ev(p, 'bad'); w.wait = 1.7;
    if (w.perto) { p.lie = 'water'; near(w, p); return; }
    p.st++;
    let q = [p.px, p.pz];
    if (r === 'water' && !H.mini && w.track.length) {   // volta para o último ponto seco, um pouco para trás
      const t = w.track[w.track.length - 1], l = Math.hypot(p.px - t[0], p.pz - t[1]) || 1, k = Math.min(3, l), c = [t[0] + (p.px - t[0]) / l * k, t[1] + (p.pz - t[1]) / l * k];
      q = surf(H, c[0], c[1]) !== 'water' ? c : t;
    }
    w.drop = q; if (p.st >= limit(w)) { p.st = limit(w); finish(w, p, 'lim'); }
    return;
  }
  p.lie = surf(H, p.x, p.z);
  if (w.perto) { near(w, p); w.wait = 1.8; return; }
  const d = left(w, p);
  if (d < (H.mini ? .5 : .8) && p.lie === 'green' && p.st < limit(w)) { p.st++; w.fx.push({ k: 'gimme', x: r2(p.x), y: 0, z: r2(p.z) }); finish(w, p, 'hole'); w.wait = 1.6; return; }
  if (p.st >= limit(w)) { finish(w, p, 'lim'); w.fx.push({ k: 'limit', x: r2(p.x), y: 0, z: r2(p.z) }); return; }
  if (w.d0 > 25 && d < 4) { w.fx.push({ k: 'close', x: r2(p.x), y: 0, z: r2(p.z), d: r2(d) }); w.wait = 1.5; }
  else if (p.lie === 'sand') w.fx.push({ k: 'sand', x: r2(p.x), y: 0, z: r2(p.z) });
}
const relText = d => (d === 0 ? 'Par' : (d < 0 ? '−' : '+') + Math.abs(d));
function closeHole(w) {
  for (const p of w.ps) { if (!w.perto) { p.hs.push(p.st); p.tot += p.st; p.par += w.H.par; } else p.hs.push(p.got || 0); }
  w.ph = 'card'; w.pt = 0;
}
function step(w, inputs, dt) {
  w.time += dt; w.pt += dt; if (w.sw > 0) w.sw = Math.max(0, w.sw - dt * 1.3);
  for (const p of w.ps) { const i = inputs[p.id]; if (i && i.on) p.touch = !!i.touch; }
  if (w.result) return;
  const p = cur(w), i = inputs[w.cur] || {};
  if (w.ph === 'intro') { if (w.pt > (w.hi ? 2.2 : 3) || (w.pt > .8 && (i.press || i.swing))) { address(w); } }
  else if (w.ph === 'aim') {
    aimStep(w, p, i, dt);
    if (i.touch && !w.lock && i.press) { w.lock = true; return; }   // no toque: arrasta, confirma a mira e só depois bate
    if (i.press) w.pk = 0;
    if (i.hold) { w.pk = Math.max(w.pk, i.pull || 0); const raw = i.touch ? .75 * w.pk / 115 + .1 : .65 * w.pk / 115 + (w.soft ? .05 : .16); w.meter = w.pk > 14 ? clamp(raw / (w.soft ? SOFT : FULL), 0, 1.25) : 0; }
    else if (!i.swing) { w.meter = 0; w.pk = 0; }
    if (i.swing && (w.pt > .25)) hitBall(w, p, i.swing);
  } else if (w.ph === 'fly') {
    const b = w.ball, r = move(w, b, dt, f => w.fx.push(f)); p.x = b.x; p.y = Math.max(0, b.y); p.z = b.z;
    if (w.pt % .05 < dt && surf(w.H, b.x, b.z) !== 'water') { w.track.push([b.x, b.z]); if (w.track.length > 40) w.track.shift(); }
    if (r) settle(w, p, r); else if (w.pt > 20) settle(w, p, 'stop');
  } else if (w.ph === 'rest') {
    if (w.drop && w.pt > 1.1) { p.x = w.drop[0]; p.z = w.drop[1]; p.lie = surf(w.H, p.x, p.z); w.drop = null; }
    if (w.pt >= w.wait) {
      if (w.drop) { p.x = w.drop[0]; p.z = w.drop[1]; p.lie = surf(w.H, p.x, p.z); w.drop = null; }
      const n = nextUp(w); if (n < 0) closeHole(w); else { w.cur = n; address(w); }
    }
  } else if (w.ph === 'card' && w.pt > (w.ps.length > 1 ? 3.6 : 2.8)) {
    if (w.hi + 1 < w.holes.length) { openHole(w); return; }
    const s = {}; for (const q of w.ps) s[q.id] = w.perto ? q.pts : q.tot;
    w.result = w.perto ? rank(s, v => v + ' pontos') : rank(s, (v, k) => relText(v - w.ps[k].par) + ' · ' + v + ' tacadas', true);
  }
}
const turn = w => (w.result || w.ph === 'card' || w.ph === 'intro' ? -1 : w.cur);

// ---------- CPU ----------
// testa jogadas na mesma física e escolhe a melhor; depois erra um pouco, como gente
const ERR = [{ a: 11, p: .52, tw: 1 }, { a: 4.6, p: .27, tw: .6 }, { a: 1.2, p: .08, tw: .22 }];
function judge(w, p, aim, ratio) {
  const b = strike(w, p, ratio, 0, aim), r = roll(w, b, 900), H = w.H;
  if (r === 'hole') return -5; if (r === 'water') return 95; if (r === 'out') return 130;
  if (H.mini) return miniPath(H, b.x, b.z).len;
  const s = surf(H, b.x, b.z), pin = Math.hypot(H.pin[0] - b.x, H.pin[1] - b.z), to = Math.hypot(w.to[0] - b.x, w.to[1] - b.z);
  return Math.min(pin, to + (w.to === H.pin ? 0 : 4)) + (s === 'sand' ? 14 : s === 'rough' ? 7 : 0);
}
function bot(w, slot, skill, dt) {
  const p = w.ps[slot]; if (!p || w.ph !== 'aim' || w.cur !== slot || w.result) return {};
  let q = p.plan;
  if (!q || q.pt > w.pt) {
    const tries = []; if (w.H.mini) for (let a = -80; a <= 80; a += 5) for (const r of [.85, 1.05, 1.35]) tries.push([a, r]); else if (w.soft) for (let a = -14; a <= 14; a += .7) tries.push([a, 1]); else for (let a = -24; a <= 24; a += 2) tries.push([a, 1]);
    q = p.plan = { tries, i: 0, best: [0, 1], bs: judge(w, p, 0, 1) - .3, t: 0, base: p.ref || 0, go: null };
  }
  q.pt = w.pt; q.t += dt;
  for (let n = 0; n < 5 && q.i < q.tries.length; n++, q.i++) { const t = q.tries[q.i], s = judge(w, p, t[0], t[1]) + Math.abs(t[0]) * (w.H.mini ? .004 : .02); if (s < q.bs) { q.bs = s; q.best = t; } }
  if (q.i >= q.tries.length && !q.go && q.t > .4) {
    const e = ERR[skill], k = w.H.mini ? 1.5 : w.soft ? .7 : 1, n = v => wobble(w.rnd) * v;
    q.go = { a: clamp(q.best[0] + n(e.a * k), -w.span, w.span), r: Math.max(.3, q.best[1] * (1 + n(e.p) - (skill ? 0 : .03))), tw: n(e.tw), t: q.t };
  }
  const ref = p.ref || 0, touch = !!p.touch, out = { yaw: ref, touch: false };
  if (!q.go) return out;
  const s = q.t - q.go.t, back = clamp((s - .75) / .55, 0, 1); out.yaw = ref + q.go.a / w.gain * clamp(s / .55, 0, 1);
  if (touch) p.touch = false;
  if (s > .75) { out.hold = true; out.press = !q.pressed; q.pressed = true; const e = q.go.r - 1, e0 = Math.abs(e) < .001 ? 0 : e / .85 + Math.sign(e) * .07, lim = w.soft ? SOFT : FULL, raw = clamp((1 + e0) * w.tg * lim, .04, 1); out.pull = back * clamp((raw - (w.soft ? .05 : .16)) * 115 / .65, 0, 150); if (s > 1.5) { out.swing = { p: raw, x: 0, y: 1, tw: q.go.tw }; p.plan = null; } }
  return out;
}

// ---------- telas ----------
const LIE = { tee: '', fair: 'Grama boa', rough: 'Mato', sand: 'Areia', green: 'No green', water: 'Água' };
const meters = d => (d < 10 ? d.toFixed(1).replace('.', ',') : Math.round(d)) + ' m';
function snapshot(w) {
  const p = cur(w), aiming = w.ph === 'aim' || w.ph === 'intro';
  const s = {
    lv: w.level, tm: r2(w.time), hi: w.hi, hn: w.holes.length, ph: w.ph, pt: r2(w.pt), cur: w.cur, wd: w.wind, cl: w.club, tg: r2(w.tg), td: r2(w.td), dp: r2(left(w, p)), aim: r2(w.aim), dir: Math.round((w.base + w.aim * D2R) * 1000) / 1000, soft: w.soft ? 1 : 0,
    m: r2(w.meter), pk: Math.round(w.pk || 0), sw: r2(w.sw), pw: r2(w.power || 0), cv: w.curve || 0, mk: [r2(w.mk[0]), r2(w.mk[1])], ln: aiming ? w.ln : [], ok: w.inHole && w.soft ? 1 : 0, lie: p.lie, lk: w.lock ? 1 : 0, hide: w.ball && w.ball.hide > 0 ? 1 : 0,
    ps: w.ps.map(q => ({ id: q.id, x: r2(q.x), y: r2(q.y), z: r2(q.z), st: q.st, dn: q.done ? 1 : 0, tot: q.tot, par: q.par, pts: q.pts, near: q.near, got: q.got, call: q.call, hs: q.hs, tc: q.touch ? 1 : 0 })),
  };
  return s;
}
function scene(w) {
  const H = w.H, o = { id: w.sceneId, level: w.level, hi: w.hi, n: w.holes.length, name: H.name, par: H.par, pars: w.holes.map(h => h.par), pin: H.pin, clubs: CLUBS.map(c => c.n), pts: w.perto ? POINTS : null, max: limit(w) };
  if (H.mini) return Object.assign(o, { mini: true, tee: H.tee, walls: H.walls, blocks: H.blocks, zones: H.zones, bumps: H.bumps, ponds: H.ponds, mill: H.mill || null, mover: H.mover || null, tube: H.tube || null });
  return Object.assign(o, { base: H.base, sl: H.sl, shapes: H.shapes, trees: H.trees, tee: [0, 0] });
}
function private_(w, slot) {
  const p = w.ps[slot], mine = w.cur === slot && !w.result, o = { mode: 'idle', ev: p.ev || undefined };
  o.status = w.perto ? 'Rodada ' + (w.hi + 1) + ' de ' + w.holes.length + ' · ' + p.pts + ' pontos' : 'Buraco ' + (w.hi + 1) + ' de ' + w.holes.length + ' · par ' + w.H.par + (p.hs.length ? ' · ' + relText(p.tot - p.par) : '');
  if (!mine || w.ph === 'card') { o.big = p.done ? 'Terminou' : 'Aguarde'; if (!p.done && w.ph !== 'card') o.msg = 'Vez de ' + cur(w).name; return o; }
  if (w.ph === 'intro') { o.big = 'Sua vez'; o.msg = 'Conheça o buraco na TV.'; return o; }
  if (w.ph !== 'aim') { o.big = 'Olhe a bola!'; return o; }
  const aimTouch = p.touch && !w.lock;
  o.mode = aimTouch ? 'point' : 'club'; o.btn = aimTouch ? 'Mirei!' : 'Segure e bata';
  o.msg = aimTouch ? 'Depois toque em MIREI.' : p.touch ? '' : 'Vire o celular para mirar. Segure, leve para trás e bata.'; if (aimTouch) o.tmsg = 'Arraste para mirar. Depois toque em MIREI.';
  o.status = (w.soft ? 'Putter' : CLUBS[w.club].n) + ' · ' + meters(w.H.mini ? left(w, p) : w.td) + (LIE[p.lie] && !w.H.mini ? ' · ' + LIE[p.lie] : '');
  o.bar = r2(Math.min(1, w.meter / 1.25)); o.prop = { g: r2(Math.min(1, w.tg / 1.25)) }; if (p.touch) o.pads = [{ id: 'l', t: '◀' }, { id: 'r', t: '▶' }];
  return o;
}

module.exports = {
  levels: [
    { id: 'campo', name: 'Campo', short: 'Gramado, lagos e árvores', how: ['Vire o celular para mirar. A linha mostra onde a bola vai cair.', 'Segure o botão, leve o celular para trás e bata.', 'Encha a barra até a marca verde.', 'Pulso reto: bola reta. Torceu: a bola faz curva.'] },
    { id: 'praia', name: 'Praia', short: 'Vento forte, areia e mar', how: ['O vento empurra a bola: olhe a seta e mire contra ele.', 'Segure o botão, leve o celular para trás e bata.', 'Encha a barra até a marca verde.', 'Caiu no mar: uma tacada a mais.'] },
    { id: 'mini', name: 'Minigolfe', short: 'Só putter: moinho, rampa e tabela', how: ['Balanço curto e leve: é só rolar a bola.', 'A linha mostra as tabelas. Vire o celular para mirar.', 'Espere o moinho abrir e bata.', 'Menos tacadas ganha.'] },
    { id: 'perto', name: 'Mais perto', short: 'Uma tacada só: chegue na bandeira', how: ['Uma tacada por rodada.', 'Quanto mais perto da bandeira, mais pontos.', 'O vento muda a cada rodada: olhe a seta.', 'No buraco de primeira vale 20.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 0 }, length: { label: 'Buracos', values: [2, 3, 6], def: 1 }, hz: 60,
  grip: 'club', gripText: 'Segure como um taco, com a ponta do celular para baixo.',
  create, step, turn, bot, snapshot, scene, private: private_,
  _: { CLUBS, SURF, surf, strike, move, roll, address, judge, left, reckon, HOLES, millShut, limit },
};
