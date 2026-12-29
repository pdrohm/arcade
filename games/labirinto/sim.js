// Labirinto: o celular deitado é o tabuleiro. Medidas em casas: x para a direita, y para longe (cima da TV), bola de raio BR.
// Cada tabuleiro nasce de um gerador e só vale se o mapa de distâncias (field) achar um caminho seguro da largada à saída.
'use strict';
const { clamp, r2, wobble, rank, pick } = require('../../shared/motion/simkit');
const BR = .22, TH = .07, G = 1 / 8, ACC = 7.5, DRAG = 1.05, FULL = 22, GAPS = [10, 7, 5, 3];
const LV = ['corrida', 'coleta', 'equilibrio', 'movel'], DASH = 2.4;
const feel = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const clockText = s => { const t = Math.max(0, s), m = Math.floor(t / 60), r = (t % 60).toFixed(1); return m + ':' + (t % 60 < 10 ? '0' : '') + r.replace('.', ','); };
const wallGap = (b, x, y) => { let m = 9; for (const q of b.walls) { const dx = Math.max(q[0] - x, 0, x - q[2]), dy = Math.max(q[1] - y, 0, y - q[3]), d = dx * dx + dy * dy; if (d < m) m = d; } return Math.sqrt(m); };
const moverY = (m, t) => m[1] + m[4] * Math.sin(t * m[5] + m[6]);   // pistão: [x, y do meio, meia largura, meia altura, curso, velocidade, fase]

// ---- mapa de distâncias (Dijkstra numa grade fina): serve para provar que há saída, para a CPU e para o placar ----
function grid(b) {
  const nx = Math.round(b.w / G), ny = Math.round(b.h / G), cost = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i + .5) * G, y = (j + .5) * G, g = wallGap(b, x, y); let c = g < BR + .005 ? 0 : g < BR + .1 ? 1.25 : 1;
    if (c) for (const h of b.holes) { const d = Math.hypot(h[0] - x, h[1] - y) - h[2]; if (d < .035) { c = 0; break; } if (d < .2) c += (.2 - d) * 12; }
    cost[j * nx + i] = c;
  }
  b.nx = nx; b.ny = ny; b.cost = cost;
}
const node = (b, x, y) => clamp(Math.floor(y / G), 0, b.ny - 1) * b.nx + clamp(Math.floor(x / G), 0, b.nx - 1);
function field(b, x, y) {
  const { nx, ny, cost } = b, D = new Float64Array(nx * ny).fill(1e6), H = [[0, node(b, x, y)]]; D[H[0][1]] = 0;
  const push = e => { let i = H.length; H.push(e); while (i) { const p = (i - 1) >> 1; if (H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; };
  const pop = () => { const top = H[0], e = H.pop(), n = H.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return top; };
  while (H.length) {
    const [d, k] = pop(); if (d > D[k]) continue; const i = k % nx, j = (k - i) / nx;
    for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) {
      if (!a && !c) continue; const I = i + a, J = j + c; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const q = J * nx + I; if (!cost[q]) continue;
      if (a && c && (!cost[j * nx + I] || !cost[J * nx + i])) continue; const v = d + cost[q] * G * (a && c ? 1.414 : 1); if (v < D[q]) { D[q] = v; push([v, q]); }
    }
  }
  return D;
}
function down(b, D, k) { let best = k; const i = k % b.nx, j = (k - i) / b.nx; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const I = i + a, J = j + c; if (I < 0 || J < 0 || I >= b.nx || J >= b.ny) continue; const q = J * b.nx + I; if (D[q] < D[best]) best = q; } return best; }
const spot = (b, k) => [(k % b.nx + .5) * G, (Math.floor(k / b.nx) + .5) * G];
function near(b, D, x, y) { let k = node(b, x, y); if (D[k] < 1e6) return k; let m = 9; const i = k % b.nx, j = (k - i) / b.nx; for (let a = -3; a < 4; a++) for (let c = -3; c < 4; c++) { const I = i + a, J = j + c, d = a * a + c * c; if (I < 0 || J < 0 || I >= b.nx || J >= b.ny || d >= m) continue; const q = J * b.nx + I; if (D[q] < 1e6) { m = d; k = q; } } return k; }
function trace(b, D, x, y, step) { const out = []; let k = near(b, D, x, y), n = 0; while (D[k] > .2 && n < 900) { const q = down(b, D, k); if (q === k) break; k = q; if (++n % step === 0) out.push(spot(b, k).map(r2)); } return out; }

// ---- geradores ----
function maze(R, W, H, o) {   // corredores com atalhos; furo no meio só fora do caminho; no caminho, furo encostado num lado
  const id = (i, j) => j * W + i, open = new Set(), key = (a, b) => (a < b ? a + '-' + b : b + '-' + a), seen = new Uint8Array(W * H), S = id(0, H - 1), E = id(W - 1, 0);
  const nb = k => { const i = k % W, j = (k - i) / W, l = []; if (i) l.push(k - 1); if (i < W - 1) l.push(k + 1); if (j) l.push(k - W); if (j < H - 1) l.push(k + W); return l; };
  const st = [S]; seen[S] = 1; while (st.length) { const k = st[st.length - 1], l = nb(k).filter(q => !seen[q]); if (!l.length) { st.pop(); continue; } const q = pick(l, R); seen[q] = 1; open.add(key(k, q)); st.push(q); }
  const ways = k => nb(k).filter(q => open.has(key(k, q)));
  for (let k = 0; k < W * H; k++) if (ways(k).length < 2 && k !== S && k !== E && R() < o.braid) { const l = nb(k).filter(q => !open.has(key(k, q))); if (l.length) open.add(key(k, pick(l, R))); }
  const from = new Int16Array(W * H).fill(-1), q = [S]; from[S] = S; for (let n = 0; n < q.length; n++) for (const r of ways(q[n])) if (from[r] < 0) { from[r] = q[n]; q.push(r); }
  const path = [E]; while (path[0] !== S) path.unshift(from[path[0]]);
  const b = { w: W, h: H, walls: [], holes: [], cps: [], zones: [], movers: [], gems: [], start: [.5, H - .5], goal: [W - .5, .5] };
  for (let i = 0; i <= W; i++) { let a = -1; for (let j = 0; j <= H; j++) { const w = j < H && (i === 0 || i === W || !open.has(key(id(i - 1, j), id(i, j)))); if (w && a < 0) a = j; if (!w && a >= 0) { b.walls.push([r2(i - TH), r2(a - TH), r2(i + TH), r2(j + TH)]); a = -1; } } }
  for (let j = 0; j <= H; j++) { let a = -1; for (let i = 0; i <= W; i++) { const w = i < W && (j === 0 || j === H || !open.has(key(id(i, j - 1), id(i, j)))); if (w && a < 0) a = i; if (!w && a >= 0) { b.walls.push([r2(a - TH), r2(j - TH), r2(i + TH), r2(j + TH)]); a = -1; } } }
  const on = new Set(path), mid = k => [k % W + .5, Math.floor(k / W) + .5];
  if (o.gems) {   // três cristais longe um do outro
    const cand = []; for (let k = 0; k < W * H; k++) if (k !== S && k !== E) cand.push(k); const got = [S, E];
    for (let n = 0; n < o.gems; n++) { let best = cand[0], bd = -1; for (const k of cand) { const m = mid(k), d = Math.min(...got.map(g => Math.hypot(mid(g)[0] - m[0], mid(g)[1] - m[1]))) + (ways(k).length < 2 ? 1 : 0) + R() * .6; if (d > bd) { bd = d; best = k; } } got.push(best); on.add(best); b.gems.push(mid(best)); }
  }
  path.forEach((k, n) => { if (n && n % 5 === 0 && n < path.length - 2) { b.cps.push(mid(k)); on.add(-k); } });
  const gem = k => b.gems.some(g => g[0] === mid(k)[0] && g[1] === mid(k)[1]);
  let last = -1;
  for (let n = 1; n < path.length - 1; n++) {   // furo de lado: a parede oposta sempre é segura
    const k = path[n], a = path[n - 1] - k, c = path[n + 1] - k; if (a !== -c || on.has(-k) || gem(k) || n - last < 2 || R() > o.side) continue;
    const vert = Math.abs(a) === W, s1 = vert ? 1 : W, w1 = !ways(k).includes(k + s1), w0 = !ways(k).includes(k - s1); if (!w0 && !w1) continue;
    const s = w0 && w1 ? (R() < .5 ? -1 : 1) : w1 ? -1 : 1, m = mid(k); m[vert ? 0 : 1] += s * .23; b.holes.push([r2(m[0]), r2(m[1]), .2]); last = n;
  }
  for (let k = 0; k < W * H; k++) if (!on.has(k) && ways(k).length < (o.gems ? 3 : 2) && R() < o.dead) b.holes.push([...mid(k), .27]);
  return b;
}
const L4 = 7 / 4, SEG = { easy: ['h', 'i', 'p'], hard: ['h', 'ih', 'pp', 'f', 'e', 'p', 'f'] };
function snake(R, round) {   // quatro corredores em zigue-zague com pistões, gelo, vento e esteira
  const b = { w: 14, h: 7, walls: [[-TH, -TH, TH, 7 + TH], [14 - TH, -TH, 14 + TH, 7 + TH], [-TH, -TH, 14 + TH, TH], [-TH, 7 - TH, 14 + TH, 7 + TH]], holes: [], cps: [], zones: [], movers: [], gems: [], start: [.9, 7 - L4 / 2], goal: [.8, L4 / 2] };
  let prev = '';
  for (let l = 0; l < 4; l++) {
    const y1 = 7 - l * L4, y0 = y1 - L4, y = (y0 + y1) / 2, dir = l % 2 ? -1 : 1;
    if (l < 3) b.walls.push(dir > 0 ? [-TH, r2(y0 - TH), 12.3, r2(y0 + TH)] : [1.7, r2(y0 - TH), 14 + TH, r2(y0 + TH)]);
    if (l) b.cps.push([dir > 0 ? .9 : 13.1, r2(y)]);
    for (let s = 0; s < 3; s++) {
      const x = 7 + dir * (s - 1) * 3.4, list = SEG[l + s === 0 || (l === 0 && round === 1) ? 'easy' : 'hard'].filter(k => k !== prev), k = l + s === 0 ? 'h' : pick(list, R), up = R() < .5 ? 1 : -1; prev = k;
      const hole = (dx, dy, r) => b.holes.push([r2(x + dx), r2(y + dy), r]), pis = (dx, ph) => b.movers.push([r2(x + dx), r2(y), .34, .36, r2(L4 / 2 - TH - .36), r2(1.5 + R() * .5 + round * .12), ph]);
      if (k === 'h') { hole(-.7, .42 * up, .28); if (l + s) hole(.6, -.42 * up, .28); }
      else if (k[0] === 'i') { b.zones.push(['i', r2(x - 1.4), r2(y0 + TH), r2(x + 1.4), r2(y1 - TH), 0, 0]); if (k === 'ih') { hole(-.75, .5 * up, .25); hole(.75, -.5 * up, .25); } }
      else if (k === 'p') pis(0, r2(R() * 6)); else if (k === 'pp') { const p = r2(R() * 6); pis(-.8, p); pis(.8, r2(p + 2.2)); }
      else if (k === 'f') { b.zones.push(['f', r2(x - 1.1), r2(y0 + TH), r2(x + 1.1), r2(y1 - TH), 0, 1.9 * up]); hole(-.55, .5 * up, .26); hole(.55, .5 * up, .26); }
      else if (k === 'e') { b.zones.push(['e', r2(x - 1.4), r2(y0 + TH), r2(x + 1.4), r2(y1 - TH), -1.9 * dir, 0]); hole(-1.62 * dir, .4 * up, .24); }
    }
  }
  return b;
}
const ARENAS = [
  { holes: [[7, 3.5, .5], [3, 1.6, .36], [11, 1.6, .36], [3, 5.4, .36], [11, 5.4, .36]], bars: [[5, 2.4, 5, 4.6], [9, 2.4, 9, 4.6]] },
  { holes: [[2.3, 3.5, .42], [11.7, 3.5, .42], [7, 1.3, .4], [7, 5.7, .4]], bars: [[4, 2.3, 5.8, 2.3], [8.2, 2.3, 10, 2.3], [4, 4.7, 5.8, 4.7], [8.2, 4.7, 10, 4.7]] },
  { holes: [[4.6, 3.5, .46], [9.4, 3.5, .46], [7, .9, .34], [7, 6.1, .34], [13, 3.5, .3], [1, 3.5, .3]], bars: [[7, 2.4, 7, 4.6], [2.4, 2.7, 2.4, 4.3], [11.6, 2.7, 11.6, 4.3]] },
];
function arena(n) {   // desenhadas em 14×7 e reduzidas para a bola ficar grande na TV
  const a = ARENAS[n % 3], k = 11 / 14, b = { w: 11, h: 5.5, walls: [[-TH, -TH, TH, 5.5 + TH], [11 - TH, -TH, 11 + TH, 5.5 + TH], [-TH, -TH, 11 + TH, TH], [-TH, 5.5 - TH, 11 + TH, 5.5 + TH]], holes: a.holes.map(h => [r2(h[0] * k), r2(h[1] * k), r2(h[2] * .9)]), cps: [], zones: [], movers: [], gems: [], start: [1, 6], goal: null };
  for (const q of a.bars) b.walls.push([r2(q[0] * k - TH * 1.4), r2(q[1] * k - TH * 1.4), r2(q[2] * k + TH * 1.4), r2(q[3] * k + TH * 1.4)]);
  return b;
}
function board(w) {
  const R = w.rnd, k = w.round, n = w.ps.length; let b;
  for (let tries = 0; ; tries++) {
    const calm = tries > 25 ? 0 : 1;   // rede de segurança: sem furos no caminho sempre há saída
    if (w.level === 'coleta') b = arena(w.k0 + k); else if (w.level === 'movel') b = snake(R, k);
    else if (w.level === 'equilibrio') b = maze(R, 9, 6, { braid: .85, side: calm * (.25 + k * .12), dead: calm * (.35 + k * .1), gems: 3 });
    else { const s = n < 2 ? [11, 6] : n < 3 ? [7, 7] : n < 4 ? [6, 8] : [5, 8]; b = maze(R, s[0], s[1], { braid: .35, side: calm * (k === 1 ? .22 : .4 + k * .08), dead: calm * .8 }); }
    grid(b); if (w.level === 'coleta') break;
    b.D = field(b, b.goal[0], b.goal[1]); b.len = b.D[node(b, b.start[0], b.start[1])];
    const ok = b.len < 1e5 && b.cps.concat(b.gems).every(c => b.D[node(b, c[0], c[1])] < 1e5);
    if (ok && (w.level !== 'corrida' || b.len > (b.w + b.h) * (tries < 14 ? 1.9 : 1.3) || tries > 25)) break;
  }
  b.fields = b.gems.map(g => field(b, g[0], g[1]));
  b.hint = w.level === 'movel' || (w.level === 'corrida' && k === 1) ? trace(b, b.D, b.start[0], b.start[1], w.level === 'movel' ? 8 : 5) : [];
  return b;
}
const HOME = [[.8, 4.7], [10.2, .8], [10.2, 4.7], [.8, .8]];
function reset(w) {
  const b = w.b = board(w), shared = w.level === 'coleta' || w.level === 'movel'; w.sceneId = (w.sceneId || 0) + 1;
  w.st = 'go'; w.wait = 2.1; w.run = 0; w.left = w.level === 'coleta' ? 60 : w.level === 'equilibrio' ? 90 : null; w.fin = 0; w.stars = []; w.starN = 0; w.gold = 9; w.got = 0; w.falls = 0;
  w.ps.forEach((p, i) => {
    const at = w.level === 'coleta' ? HOME[i] : w.level === 'movel' ? [b.start[0] - .3 + (i % 2) * .6, b.start[1] + (i < 2 ? .35 : -.35)] : b.start;
    Object.assign(p, { x: at[0], y: at[1], vx: 0, vy: 0, tx: 0, ty: 0, home: shared && w.level === 'coleta' ? at : b.start, cp: 0, sink: 0, hx: 0, hy: 0, inv: 0, done: 0, place: 0, pts: 0, falls: 0, dash: 0, by: -1, byT: 0, roll: 0, quiet: 0, bot: {} });
  });
  w.balls = w.level === 'equilibrio' ? [Object.assign({}, w.ps[0], { slot: -1 })] : w.ps;
  if (w.level === 'coleta') { w.F = new Map(); for (let i = 0; i < 5; i++) star(w); }
  const t = w.level === 'coleta' ? 'ARENA ' : w.level === 'movel' ? 'PISTA ' : 'TABULEIRO ';
  w.say = { t: t + w.round + (w.rounds > 1 ? ' DE ' + w.rounds : ''), s: { corrida: 'Leve a bola até a bandeira', coleta: 'Pegue estrelas e empurre os outros nos buracos', equilibrio: w.ps.length > 1 ? 'Todos seguram o mesmo tabuleiro' : 'Pegue os 3 cristais e saia', movel: 'Siga as setas até a bandeira' }[w.level] };
}
function create(entrants, o) {
  const w = {
    level: LV.includes(o.level) ? o.level : 'corrida', rounds: o.length || 1, round: 1, rnd: o.rnd, time: 0, fx: [], say: null, result: null, k0: Math.floor(o.rnd() * 3), stars3: 0, passed: 0,
    ps: entrants.map(e => ({ slot: e.slot, name: e.name, cpu: e.bot, total: 0 })),
  };
  reset(w); return w;
}
function star(w, gold) {
  const b = w.b, R = w.rnd; let best = null, bd = -1;
  for (let i = 0; i < 14; i++) { const x = .7 + R() * (b.w - 1.4), y = .7 + R() * (b.h - 1.4); if (!b.cost[node(b, x, y)] || wallGap(b, x, y) < .4) continue; const d = Math.min(3, ...b.holes.map(h => Math.hypot(h[0] - x, h[1] - y) - h[2] + 1.6), ...w.stars.map(s => Math.hypot(s.x - x, s.y - y)), ...w.ps.map(p => Math.hypot(p.x - x, p.y - y))) + R() * .3; if (d > bd) { bd = d; best = [x, y]; } }
  if (best) { const s = { id: ++w.starN, x: r2(best[0]), y: r2(best[1]), g: gold ? 1 : 0 }; w.stars.push(s); w.F.set(s.id, field(b, s.x, s.y)); }
}

// ---- física ----
const dead = v => (Math.abs(v) < 1.2 ? 0 : v);
function tilt(i) { const x = i.on ? clamp(dead(i.roll) / FULL, -1, 1) : 0, y = i.on ? clamp(dead(i.touch ? i.pitch : -i.pitch) / FULL, -1, 1) : 0; return [x, y]; }
function move(w, p, dt) {
  const b = w.b; let ice = false, ax = p.tx * ACC, ay = p.ty * ACC;
  for (const z of b.zones) if (p.x > z[1] && p.x < z[3] && p.y > z[2] && p.y < z[4]) { if (z[0] === 'i') ice = true; else { ax += z[5]; ay += z[6]; } }
  const k = ice ? .55 : 1, dr = Math.exp(-(ice ? .12 : DRAG) * dt); p.vx = (p.vx + ax * k * dt) * dr; p.vy = (p.vy + ay * k * dt) * dr;
  const v = Math.hypot(p.vx, p.vy); if (v > 9) { p.vx *= 9 / v; p.vy *= 9 / v; } p.x += p.vx * dt; p.y += p.vy * dt; p.roll += v * dt;
  let hit = 0;
  for (let n = 0; n < 2; n++) for (const q of b.walls) hit = Math.max(hit, solid(p, q[0], q[1], q[2], q[3], 0));
  for (const m of b.movers) { const y = moverY(m, w.run), vy = (moverY(m, w.run + dt) - y) / dt; if (solid(p, m[0] - m[2], y - m[3], m[0] + m[2], y + m[3], vy)) { if (w.time > (p.pis || 0)) { p.pis = w.time + .5; feel(p, 'hit'); w.fx.push({ k: 'piston', slot: p.slot, x: r2(p.x), y: r2(p.y) }); }
    if (wallGap(b, p.x, p.y) < BR - .03) { p.x += (p.x >= m[0] ? 1 : -1) * 5 * dt; for (const q of b.walls) solid(p, q[0], q[1], q[2], q[3], 0); } } }   // espremida: escapa para o lado
  p.x = clamp(p.x, BR, b.w - BR); p.y = clamp(p.y, BR, b.h - BR);
  if (hit > 1.5 && w.time > (p.tac || 0)) { p.tac = w.time + .16; if (hit > 3) feel(p, 'tick'); w.fx.push({ k: 'wall', slot: p.slot, v: r2(hit) }); }
  if (p.inv <= 0) for (const h of b.holes) { const dx = h[0] - p.x, dy = h[1] - p.y, d = Math.hypot(dx, dy); if (d < h[2] * .93) { drop(w, p, h); return; } }
}
function solid(p, x0, y0, x1, y1, wy) {   // bola × retângulo; devolve a força da batida
  const cx = clamp(p.x, x0, x1), cy = clamp(p.y, y0, y1); let dx = p.x - cx, dy = p.y - cy, d = dx * dx + dy * dy; if (d >= BR * BR) return 0;
  if (d < 1e-9) { const l = p.x - x0, r = x1 - p.x, u = y1 - p.y, o = p.y - y0, m = Math.min(l, r, u, o); dx = m === l ? -1 : m === r ? 1 : 0; dy = dx ? 0 : m === u ? 1 : -1; p.x += dx * (m + BR); p.y += dy * (m + BR); d = 1; }
  else { d = Math.sqrt(d); dx /= d; dy /= d; p.x = cx + dx * BR; p.y = cy + dy * BR; }
  const vn = p.vx * dx + (p.vy - wy) * dy; if (vn < 0) { const e = vn < -1 ? 1.34 : 1; p.vx -= vn * e * dx; p.vy -= vn * e * dy; return -vn; } return .01;
}
function drop(w, p, h) {
  p.sink = 1.15; p.hx = h[0]; p.hy = h[1]; p.vx = p.vy = 0; p.falls++; w.falls++; w.fx.push({ k: 'fall', slot: p.slot, x: h[0], y: h[1] });
  if (p.slot < 0) { for (const q of w.ps) feel(q, 'bad'); return; } feel(p, 'bad');
  if (w.level !== 'coleta') return;
  if (p.pts > 0) { p.pts--; w.fx.push({ k: 'lose', slot: p.slot, x: h[0], y: h[1] }); }
  const q = p.by >= 0 && w.time - p.byT < 2 ? w.ps[p.by] : null; if (q) { q.pts += 2; feel(q, 'great'); w.fx.push({ k: 'ko', slot: q.slot, to: p.slot, x: h[0], y: h[1] }); }
}
function wake(w, p) { const at = w.level === 'coleta' ? HOME.slice().sort((a, b) => far(w, p, b) - far(w, p, a))[0] : p.home; p.x = at[0]; p.y = at[1]; p.vx = p.vy = 0; p.inv = 1; p.sink = 0; p.by = -1; w.fx.push({ k: 'back', slot: p.slot, x: p.x, y: p.y }); }
const far = (w, p, at) => Math.min(9, ...w.ps.filter(q => q !== p && !q.sink).map(q => Math.hypot(q.x - at[0], q.y - at[1])));
function clash(w) {
  for (const a of w.ps) for (const b of w.ps) {
    if (a.slot >= b.slot || a.sink || b.sink || a.done || b.done) continue; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= BR * 2) continue; if (d < 1e-4) { dx = 1; dy = 0; d = 1; }
    dx /= d; dy /= d; const o = (BR * 2 - Math.min(d, BR * 2)) / 2; a.x -= dx * o; a.y -= dy * o; b.x += dx * o; b.y += dy * o;
    const v = (a.vx - b.vx) * dx + (a.vy - b.vy) * dy; if (v <= 0) continue; const j = v * (1 + (w.level === 'coleta' ? .25 : 0)); a.vx -= j * dx; a.vy -= j * dy; b.vx += j * dx; b.vy += j * dy;
    a.by = b.slot; b.by = a.slot; a.byT = b.byT = w.time; if (v > 1) { feel(a, 'hit'); feel(b, 'hit'); w.fx.push({ k: 'clash', slot: a.slot, x: r2((a.x + b.x) / 2), y: r2((a.y + b.y) / 2), v: r2(v) }); }
  }
}
const target = w => { const b = w.b, p = w.balls[0]; let D = b.D, m = 1e9; b.gems.forEach((g, i) => { if (!(w.got & (1 << i))) { const d = b.fields[i][near(b, b.fields[i], p.x, p.y)]; if (d < m) { m = d; D = b.fields[i]; } } }); return D; };
const remain = (w, p) => (p.done ? 0 : w.b.D[near(w.b, w.b.D, p.sink ? p.home[0] : p.x, p.sink ? p.home[1] : p.y)]);
function endRound(w, won) {
  const many = w.ps.length > 1, lv = w.level; w.st = 'end'; w.wait = w.round < w.rounds ? 4.6 : 3; let list;
  if (lv === 'equilibrio') {
    const n = won ? (w.left > 55 ? 3 : w.left > 28 ? 2 : 1) : 0; w.stars3 += n; if (won) w.passed++; w.starGot = n; list = w.ps; for (const p of w.ps) feel(p, won ? 'win' : 'bad');
    w.say = { t: won ? ['', 'PASSARAM!', 'MUITO BOM!', 'PERFEITO!'][n].replace('PASSARAM', many ? 'PASSARAM' : 'PASSOU') : 'ACABOU O TEMPO!', s: n + (n === 1 ? ' estrela' : ' estrelas') + (w.round < w.rounds ? ' · já vem o próximo' : ''), color: won ? '#ffce1f' : '#f0443a' }; w.left = null; w.table = null; return;
  }
  if (lv === 'coleta') { list = w.ps.slice().sort((a, b) => b.pts - a.pts || a.slot - b.slot); for (const p of list) { p.gain = p.pts; p.total += p.pts; } }
  else {
    list = w.ps.slice().sort((a, b) => (a.done || 1e6) - (b.done || 1e6) || remain(w, a) - remain(w, b) || a.slot - b.slot);
    list.forEach((p, i) => { p.gain = many ? GAPS[i] : r2(p.done || w.run + remain(w, p) / 2); p.total = r2(p.total + p.gain); });
  }
  w.left = null; w.table = list.map(p => p.slot); if (many) feel(list[0], 'win');
  const tie = lv === 'coleta' && many && list[0].pts === list[1].pts;
  w.say = { t: tie ? 'EMPATE!' : many ? list[0].name.toUpperCase() + ' LEVOU ESTA!' : lv === 'coleta' ? list[0].pts + ' ESTRELAS!' : list[0].done ? 'CHEGOU!' : 'ACABOU O TEMPO!', s: w.round < w.rounds ? 'Já vem a próxima' : 'Fim da partida', slot: list[0].slot };
}
const solo = w => w.ps.length < 2 && (w.level === 'corrida' || w.level === 'movel');
const unit = (w, v) => (solo(w) ? clockText(v) : v + (w.level === 'coleta' ? ' ★' : v === 1 ? ' ponto' : ' pontos'));
function finish(w) {
  const sc = {};
  if (w.level === 'equilibrio') { for (const p of w.ps) sc[p.slot] = w.stars3; w.result = rank(sc, v => v + ' de ' + w.rounds * 3 + ' estrelas'); return; }
  for (const p of w.ps) sc[p.slot] = p.total; w.result = rank(sc, v => (w.level === 'coleta' ? v + (v === 1 ? ' estrela' : ' estrelas') : unit(w, v)), solo(w));
}
function step(w, ins, dt) {
  w.time += dt; const lv = w.level;
  for (const p of w.ps) { const t = tilt(ins[p.slot]), k = Math.min(1, dt * 22); p.tx += (t[0] - p.tx) * k; p.ty += (t[1] - p.ty) * k; }
  if (lv === 'equilibrio') {   // média de quem está mexendo: celular parado pesa pouco
    let x = 0, y = 0, n = 0; for (const p of w.ps) { const g = ins[p.slot].on ? clamp(Math.hypot(p.tx, p.ty) * 4, .15, 1) : 0; x += p.tx * g; y += p.ty * g; n += g; } const q = w.balls[0]; q.tx = n ? x / n : 0; q.ty = n ? y / n : 0;
  }
  if (w.st === 'go') { if ((w.wait -= dt) <= 0) { w.st = 'run'; w.fx.push({ k: 'go' }); } return; }
  if (w.st === 'end') { if (!w.result && (w.wait -= dt) <= 0) { if (w.round < w.rounds) { w.round++; reset(w); } else finish(w); } return; }
  w.run += dt;
  for (const p of w.balls) {
    p.inv = Math.max(0, p.inv - dt); p.dash = Math.max(0, p.dash - dt); if (p.done) continue;
    if (p.sink) { p.sink -= dt; if (p.sink <= 0) wake(w, p); continue; }
    if (p.slot >= 0 && (lv === 'coleta' || lv === 'movel')) {
      const i = ins[p.slot]; if (i.on && i.press && !p.dash) { let x = p.tx, y = p.ty, m = Math.hypot(x, y); if (m < .1) { x = p.vx; y = p.vy; m = Math.hypot(x, y); } if (m > .05) { p.dash = DASH; p.vx += x / m * 4.2; p.vy += y / m * 4.2; feel(p, 'pull'); w.fx.push({ k: 'dash', slot: p.slot, x: r2(p.x), y: r2(p.y) }); } }
    }
    move(w, p, dt);
  }
  if (lv === 'coleta' || lv === 'movel') clash(w);
  if (lv === 'coleta') {
    for (const p of w.ps) if (!p.sink) for (let n = w.stars.length - 1; n >= 0; n--) { const s = w.stars[n]; if (Math.hypot(s.x - p.x, s.y - p.y) < BR + .32) { w.stars.splice(n, 1); w.F.delete(s.id); const v = s.g ? 3 : 1; p.pts += v; feel(p, s.g ? 'great' : 'good'); w.fx.push({ k: 'star', slot: p.slot, x: s.x, y: s.y, n: v }); if (!s.g) star(w); } }
    w.gold -= dt; if (w.gold <= 0) { w.gold = 13; if (!w.stars.some(s => s.g)) { star(w, true); w.fx.push({ k: 'gold' }); } }
    w.left -= dt; if (w.left <= 0) endRound(w); return;
  }
  if (lv === 'equilibrio') {
    const p = w.balls[0], b = w.b; if (!p.sink) b.gems.forEach((g, i) => { if (!(w.got & (1 << i)) && Math.hypot(g[0] - p.x, g[1] - p.y) < .45) { w.got |= 1 << i; p.home = g; for (const q of w.ps) feel(q, 'good'); w.fx.push({ k: 'gem', x: g[0], y: g[1], n: w.got === 7 ? 1 : 0 }); } });
    w.left -= dt; if (!p.sink && w.got === 7 && Math.hypot(b.goal[0] - p.x, b.goal[1] - p.y) < .4) { p.done = w.run; w.fx.push({ k: 'finish', slot: -1, n: 1, x: b.goal[0], y: b.goal[1] }); endRound(w, true); } else if (w.left <= 0) endRound(w, false); return;
  }
  const b = w.b;
  for (const p of w.ps) {
    if (p.done || p.sink) continue;
    for (let n = p.cp; n < b.cps.length; n++) if (Math.hypot(b.cps[n][0] - p.x, b.cps[n][1] - p.y) < (lv === 'movel' ? 1 : .5)) { p.cp = n + 1; p.home = b.cps[n]; feel(p, 'tick'); w.fx.push({ k: 'cp', slot: p.slot, x: b.cps[n][0], y: b.cps[n][1] }); }
    if (Math.hypot(b.goal[0] - p.x, b.goal[1] - p.y) < .45) { p.done = Math.max(.01, w.run); p.place = ++w.fin; feel(p, 'win'); w.fx.push({ k: 'finish', slot: p.slot, n: p.place, x: b.goal[0], y: b.goal[1] }); if (w.left === null) w.left = 15; }
  }
  if (w.left !== null) w.left -= dt;
  if (w.ps.every(p => p.done) || (w.left !== null && w.left <= 0) || w.run > 100) endRound(w);
}

// ---- CPU: desce o mapa de distâncias olhando um pouco à frente ----
function bot(w, slot, skill) {
  const p = w.level === 'equilibrio' ? w.balls[0] : w.ps[slot], me = w.ps[slot].bot, R = w.rnd, b = w.b, out = {}; if (w.st !== 'run' || p.done || p.sink) return out;
  me.t = (me.t || 0) - 1 / 60;
  if (me.t <= 0) {
    me.t = [.16, .1, .06][skill]; if (me.ex === undefined || R() < .12) { me.ex = wobble(R) * [.75, .4, .14][skill]; me.ey = wobble(R) * [.75, .4, .14][skill]; }
    if (w.level === 'coleta') { if (!me.go || !w.F.has(me.go) || R() < .05) { let m = 1e9; for (const s of w.stars) { const D = w.F.get(s.id), d = D[near(b, D, p.x, p.y)] - (s.g ? 3 * skill : 0) + R() * [4, 1.5, .4][skill]; if (d < m) { m = d; me.go = s.id; } } } }
    const D = w.level === 'coleta' ? w.F.get(me.go) : w.level === 'equilibrio' ? target(w) : b.D; if (!D) return out;
    let k = near(b, D, p.x, p.y), at = spot(b, k), n = 0;   // ponto mais longe do caminho que dá para ver em linha reta
    for (; n < 12; n++) { const q = down(b, D, k); if (q === k) break; k = q; const t = spot(b, k); let ok = true; for (let s = .2; s < 1; s += .2) if (!b.cost[node(b, p.x + (t[0] - p.x) * s, p.y + (t[1] - p.y) * s)]) ok = false; if (ok || n < 2) at = t; else break; }
    me.at = at; me.end = D[k] < .2;
  }
  if (!me.at) return out;
  let dx = me.at[0] - p.x, dy = me.at[1] - p.y; const d = Math.hypot(dx, dy) || 1e-6, vm = [1.35, 2.1, 2.9][skill], v = Math.min(vm, me.end ? 3 : .55 + d * [1.7, 2.4, 3.2][skill]);
  let zx = 0, zy = 0; for (const z of b.zones) if (z[0] !== 'i' && p.x > z[1] && p.x < z[3] && p.y > z[2] && p.y < z[4]) { zx = z[5]; zy = z[6]; }
  const K = [3.6, 5, 7][skill], ax = (dx / d * v + me.ex * v - p.vx) * K + p.vx * DRAG - zx, ay = (dy / d * v + me.ey * v - p.vy) * K + p.vy * DRAG - zy;
  out.roll = clamp(ax / ACC * FULL, -24, 24); out.pitch = -clamp(ay / ACC * FULL, -24, 24);
  if ((w.level === 'coleta' || w.level === 'movel') && !p.dash && R() < .08) for (const q of w.ps) {   // empurrão: rival na frente e, de preferência, com um buraco atrás
    if (q === p || q.sink || q.done || q.inv > 0) continue; const x = q.x - p.x, y = q.y - p.y, l = Math.hypot(x, y); if (l > 1.2 || l < .01) continue;
    const bad = b.holes.some(h => { const a = (h[0] - q.x) * x / l + (h[1] - q.y) * y / l, c = Math.abs((h[0] - q.x) * y / l - (h[1] - q.y) * x / l); return a > 0 && a < 2 && c < h[2] + .15; }), own = b.holes.some(h => Math.hypot(h[0] - q.x, h[1] - q.y) < .2);
    if (!own && R() < (bad ? [.3, .7, 1] : [.05, .04, .02])[skill]) { out.press = true; out.hold = true; out.roll = 20 * x / l; out.pitch = -20 * y / l; p.tx = x / l; p.ty = y / l; break; }
  }
  return out;
}
function place(w, p) { const a = remain(w, p); return 1 + w.ps.filter(q => q !== p && (q.done ? !p.done || q.done < p.done : !p.done && remain(w, q) < a - .001)).length; }
function text(w, p) {
  if (w.level === 'equilibrio') return w.stars3 + ' de ' + w.rounds * 3 + ' ★';
  if (w.st === 'end' || w.st === 'go') return solo(w) && !p.total ? 'pronto' : unit(w, p.total).replace(' pontos', ' pts').replace(' ponto', ' pt');
  if (w.level === 'coleta') return p.pts + ' ★' + (w.rounds > 1 && p.total ? ' (+' + p.total + ')' : '');
  return solo(w) ? clockText(p.done || w.run) : place(w, p) + 'º lugar';
}
module.exports = {
  levels: [
    { id: 'corrida', name: 'Corrida', short: 'Cada um no seu tabuleiro. Chega primeiro quem não cai nos buracos.', how: ['Incline o celular como se fosse o tabuleiro: a bola rola para o lado mais baixo.', 'Encoste na parede para passar pelos buracos sem cair.', 'Caiu? A bola volta para a última bandeirinha.'] },
    { id: 'coleta', name: 'Coleta', short: 'Todos na mesma arena. Pegue estrelas e jogue os outros nos buracos.', how: ['Pegue as estrelas. A dourada grande vale 3.', 'Toque na tela para dar um empurrão com a sua bola.', 'Quem cai perde 1 estrela. Quem derruba ganha 2.'] },
    { id: 'equilibrio', name: 'Equilíbrio', short: 'Um tabuleiro só para todo mundo. Joguem juntos!', how: ['A bola segue a média de todos os celulares. Combinem o caminho!', 'Peguem os 3 cristais para abrir a saída.', 'Quanto mais tempo sobrar, mais estrelas vocês ganham.'], solo: true },
    { id: 'movel', name: 'Pista maluca', short: 'Pistões, gelo, vento e esteiras. Todos na mesma pista.', how: ['Siga as setas até a bandeira.', 'No gelo a bola quase não freia. O vento e a esteira empurram.', 'Toque na tela para dar um empurrão, mas olhe o buraco.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Tabuleiros', values: [2, 4, 6], def: 1 }, grip: 'flat', gripText: 'Segure o celular deitado, tela para cima, ponta para a TV: ele é o tabuleiro.', hz: 60,
  create, step, bot, field, grid, node, moverY, BR,
  turn: () => -1,
  scene: w => { const b = w.b; return { n: w.sceneId, lv: w.level, w: b.w, h: b.h, walls: b.walls, holes: b.holes, cps: b.cps, zones: b.zones, mov: b.movers, gems: b.gems, start: b.start, goal: b.goal, hint: b.hint }; },
  snapshot: w => ({
    st: w.st, lv: w.level, n: w.sceneId, round: w.round, rounds: w.rounds, run: r2(w.run), clock: w.left === null ? null : Math.max(0, r2(w.left)), got: w.got,
    bs: w.balls.map((p, i) => ({ id: i, x: r2(p.x), y: r2(p.y), tx: r2(p.tx), ty: r2(p.ty), r: r2(p.roll), sk: r2(Math.max(0, p.sink)), hx: p.hx, hy: p.hy, inv: p.inv > 0 ? 1 : 0, dn: p.done ? p.place || 1 : 0, da: r2(p.dash / DASH), cp: p.cp })),
    tl: w.level === 'equilibrio' ? w.ps.map((p, i) => ({ id: i, x: r2(p.tx), y: r2(p.ty) })) : undefined, ss: w.level === 'coleta' ? w.stars : undefined,
    info: w.level === 'equilibrio' && w.st === 'run' ? (w.got === 7 ? 'Saída aberta: vão até a bandeira!'.replace('vão', w.ps.length > 1 ? 'vão' : 'vá') : 'Cristais: ' + [1, 2, 4].filter(m => w.got & m).length + ' de 3') : null,
    txt: w.ps.map(p => text(w, p)), table: w.st === 'end' && w.table ? w.table.map(s => [s, unit(w, w.ps[s].total), (solo(w) ? '' : '+') + unit(w, w.ps[s].gain)]) : undefined, sg: w.st === 'end' && w.level === 'equilibrio' ? w.starGot : undefined,
  }),
  private: (w, slot) => {
    const p = w.ps[slot], push = w.level === 'coleta' || w.level === 'movel';
    if (w.st === 'end') return { mode: 'idle', msg: w.round < w.rounds ? 'Já vem o próximo.' : 'Olhe o resultado na TV.', ev: p.ev };
    if (p.done) return { mode: 'idle', msg: 'Você chegou!', ev: p.ev };
    return { mode: 'tilt', btn: push ? (p.dash ? 'Carregando…' : 'Empurrão') : '', status: text(w, p), tmsg: 'Olhe para a TV. Arraste para inclinar o tabuleiro.', msg: push ? 'Olhe para a TV. Toque para dar um empurrão.' : w.level === 'equilibrio' && w.ps.length > 1 ? 'Olhe para a TV. A bola segue a média de todos.' : 'Olhe para a TV. O celular é o tabuleiro.', ev: p.ev };
  },
};
