// Boliche: o celular é a bola. x para a direita da TV, y para cima, z para longe (pinos em z = 10,5). Metros.
// Vez de alguém: aponta para escolher o lugar, toque rápido troca para a mira, segura + balança + solta = joga.
// Pinos de verdade: cada um é um corpo que balança, tomba, desliza, gira e derruba os outros.
'use strict';
const { clamp, r2, r3, wobble, rank } = require('../../shared/motion/simkit');
const HW = .525, KICK = .78, L = 10.5, PIT = 11.72, BR = .115, PR = .058, PH = .4, MB = 4.4, CRIT = .17, POS = .42, ANG = .082, G = 9.8, FALL = Math.PI / 2;
const SPOT = [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]].map(([x, r]) => ({ x: x * .1525, z: L + r * .264 }));
// Spare maluco: quais pinos ficam em pé (números oficiais, 1 a 10) e o apelido
const SETS = [[[2, 3, 1], 'TRIÂNGULO'], [[5, 8, 9], 'TRIO DO FUNDO'], [[1, 2, 4, 7], 'ESCADINHA'], [[3, 10], 'DUPLA TORTA'], [[4, 5, 6], 'TRÊS EM LINHA'], [[2, 4, 5, 8], 'BALDE'], [[6, 10], 'CANTINHO'], [[1, 3, 6, 10, 2], 'BUMERANGUE'], [[5, 7], 'SEPARADOS'], [[2, 7], 'BEBÊ FUGIU'], [[7, 8, 9, 10], 'PAREDÃO'], [[4, 7, 6, 10], 'AS TORRES'], [[7, 10], 'OLHO DE COBRA']];
const LEVELS = ['classico', 'neon', 'obst', 'maluco'];

function create(entrants, o) {
  const lv = LEVELS.includes(o.level) ? o.level : 'classico', len = o.length || 3, n = lv === 'maluco' ? ({ 3: 5, 5: 8, 10: 12 })[len] || len : len;
  const w = {
    lv, n, rnd: o.rnd, time: 0, fx: [], say: null, result: null, cur: 0, f: 0, st: 'aim', th: 0, t: 0, pins: [], sets: [], lean: [],
    ps: entrants.map(e => ({ slot: e.slot, name: e.name, fr: Array.from({ length: n }, () => []), tot: 0, best: 0, row: 0, yaw0: 0, touch: false, ev: null })),
  };
  // sorteios iguais para todo mundo: ninguém pega rodada mais fácil
  const easy = SETS.slice(0, 7), hard = SETS.slice(7), mix = l => l.map(v => [o.rnd(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);
  w.sets = mix(easy).concat(mix(hard)); if (n < 8) w.sets = mix(easy).slice(0, 3).concat(mix(hard)); else if (n < 12) w.sets = mix(easy).slice(0, 5).concat(mix(hard));
  for (let i = 0, s = o.rnd() < .5 ? 1 : -1; i < n; i++, s = -s) w.lean.push(lv === 'neon' && i ? s * (1 + Math.floor(o.rnd() * 3)) : 0);
  rack(w); ready(w);
  return w;
}
const me = w => w.ps[w.cur];
const buzz = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const isUp = p => p.on && p.a < .6;
const upCount = w => w.pins.filter(isUp).length;
function rack(w) {
  const ids = w.lv === 'maluco' ? w.sets[w.f % w.sets.length][0] : SPOT.map((_, i) => i + 1);
  w.pins = ids.map(id => ({ id, x: SPOT[id - 1].x, z: SPOT[id - 1].z, y: 0, vx: 0, vz: 0, vy: 0, a: 0, va: 0, d: 0, w: 0, on: true }));
}
function ready(w) {
  const p = me(w);
  w.st = 'aim'; w.stage = 'pos'; w.t = 0; w.th++; w.v0 = 0; w.pos = 0; w.ang = 0; w.held = false; w.hold = 0; w.wait = 0; w.pull = 0; w.log = []; w.hint = ''; w.plan = null; w.kmh = 0; w.from = upCount(w);
  w.y0 = p.yaw0; w.a0 = 0; w.ball = { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, c: 0, gut: 0, r: 0, on: true, air: false }; w.hitT = 0; w.crash = 0;
}
// ---------- obstáculos: posição só depende do relógio ----------
function obstacles(w, t) {
  if (w.lv !== 'obst') return [];
  const s = (T, k) => Math.sin(t * 6.283 / T + (k || 0));
  switch (w.f % 5) {
    case 0: return [{ k: 'b', x: s(3.6) * .33, z: 5.6, w: .34, d: .22, h: .4 }];
    case 1: return [{ k: 'r', x: s(5) * .2, z: 3.7, w: .6, d: .9, h: .3 }, { k: 'w', x: 0, z: 5.2, w: 1.05, d: .16, h: .24 }];
    case 2: { const c = s(4.2) * .24; return [{ k: 'b', x: (-HW + c - .21) / 2, z: 6, w: c - .21 + HW, d: .22, h: .46 }, { k: 'b', x: (HW + c + .21) / 2, z: 6, w: HW - c - .21, d: .22, h: .46 }]; }
    case 3: return [{ k: 's', x: 0, z: 5.6, w: .37, d: .06, h: .3, a: t * 1.5 }];
    default: return [{ k: 'b', x: s(3.4) * .34, z: 4.2, w: .28, d: .2, h: .4 }, { k: 'b', x: -s(3.4) * .34, z: 7, w: .28, d: .2, h: .4 }];
  }
}
function bounce(b, nx, nz, depth, e) {
  b.x += nx * depth; b.z += nz * depth; const v = b.vx * nx + b.vz * nz; if (v >= 0) return 0;
  b.vx -= (1 + e) * v * nx; b.vz -= (1 + e) * v * nz; return -v;
}
// Um passo da bola na pista. Devolve o que aconteceu ('gut', 'wall', 'block', 'jump', 'land').
function roll(w, b, dt, obs) {
  let ev = '';
  const k = clamp(b.z / L, 0, 1), hook = w.lv === 'neon' ? 1.25 : .72;
  if (!b.gut && !b.air) b.vx += (b.c * hook * (.25 + 1.5 * k) + (w.lean[w.f] || 0) * .062) * dt;
  b.x += b.vx * dt; b.z += b.vz * dt; b.r += b.vz * dt / BR;
  if (b.air) { b.vy -= G * dt; b.y += b.vy * dt; if (b.y <= BR) { b.y = BR; b.vy = 0; b.air = false; ev = 'land'; } }
  if (b.gut) return ev;
  if (w.lv === 'obst') {
    if (Math.abs(b.x) > HW - BR * .6 && b.z < PIT) { b.x = Math.sign(b.x) * (HW - BR * .6); if (b.vx * b.x > 0) { b.vx *= -.82; ev = 'wall'; } }
    for (const o of obs || []) {
      if (o.k === 'r') {   // rampa: sobe e sai voando
        if (!b.air && b.vz > 0 && Math.abs(b.x - o.x) < o.w / 2 && Math.abs(b.z - o.z) < o.d / 2) { b.y = BR + o.h * clamp((b.z - o.z + o.d / 2) / o.d, 0, 1); b.up = true; }
        else if (b.up) { b.up = false; b.air = true; b.vy = Math.max(1.5, b.vz * .3); ev = 'jump'; }
      } else if (o.k === 's') {
        const ux = Math.cos(o.a), uz = Math.sin(o.a), s = clamp((b.x - o.x) * ux + (b.z - o.z) * uz, -o.w, o.w), dx = b.x - o.x - ux * s, dz = b.z - o.z - uz * s, d = Math.hypot(dx, dz) || 1e-6;
        if (d < BR + o.d) { bounce(b, dx / d, dz / d, BR + o.d - d, .55); b.vx += -uz * 1.5 * s * .6; b.vz = Math.max(b.vz, 1.6); ev = 'block'; }
      } else if (b.y < o.h) {
        const cx = clamp(b.x, o.x - o.w / 2, o.x + o.w / 2), cz = clamp(b.z, o.z - o.d / 2, o.z + o.d / 2), dx = b.x - cx, dz = b.z - cz, d = Math.hypot(dx, dz);
        if (o.w > 0 && d < BR) { if (d < 1e-6) bounce(b, 0, -1, BR, .3); else bounce(b, dx / d, dz / d, BR - d, .45); ev = 'block'; }
      }
    }
  } else if (Math.abs(b.x) > HW + .02 && b.z < PIT) { b.gut = Math.sign(b.x); b.x = b.gut * (HW + .115); b.y = .02; b.vx = 0; b.vz = Math.max(b.vz, 5); ev = 'gut'; }
  return ev;
}
// ---------- pinos ----------
const seg = p => { const h = PH / 2 * Math.sin(p.a); return { ux: Math.sin(p.d), uz: Math.cos(p.d), h }; };
// ponto mais perto entre dois segmentos (poucas voltas bastam)
function nearest(a, sa, b, sb) {
  let s = 0, t = 0;
  for (let i = 0; i < 3; i++) {
    const bx = b.x + sb.ux * t, bz = b.z + sb.uz * t; s = clamp((bx - a.x) * sa.ux + (bz - a.z) * sa.uz, -sa.h, sa.h);
    const ax = a.x + sa.ux * s, az = a.z + sa.uz * s; t = clamp((ax - b.x) * sb.ux + (az - b.z) * sb.uz, -sb.h, sb.h);
  }
  const dx = b.x + sb.ux * t - a.x - sa.ux * s, dz = b.z + sb.uz * t - a.z - sa.uz * s;
  return { dx, dz, d: Math.hypot(dx, dz), s, t };
}
function knock(p, jx, jz, arm, sp, rnd) {   // pino leva um impulso
  p.vx += jx; p.vz += jz; const j = Math.hypot(jx, jz);
  if (p.a < CRIT) { p.d = Math.atan2(jx, jz) + (rnd() - .5) * .35; p.va = Math.max(p.va, j * 4.3); if (j > 1.2) { p.vy = Math.min(2.4, j * .32 * (.5 + rnd())); p.w += (rnd() - .5) * j * 3; } }
  else { const s = Math.sin(p.d), c = Math.cos(p.d); p.w = clamp(p.w + arm * (c * jx - s * jz) / .02, -16, 16); p.va = Math.max(p.va, 1); }
}
function pinStep(w, dt) {
  const b = w.ball, P = w.pins, rnd = w.rnd, NO = { ux: 0, uz: 1, h: 0 }; let top = 0;
  if (b.on && !b.gut && b.z > L - .6) for (const p of P) {
    if (!p.on || p.y > .22 || b.y > PH) continue;
    const s = seg(p), q = nearest(b, NO, p, s), R = BR + PR; if (q.d >= R || q.d < 1e-6) continue;
    const nx = q.dx / q.d, nz = q.dz / q.d, v = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz, over = R - q.d; p.x += nx * over; p.z += nz * over;
    if (v <= 0) continue;
    const j = 1.5 * v * MB / (MB + 1); knock(p, nx * j, nz * j, q.t, v, rnd); b.vx -= nx * j / MB; b.vz -= nz * j / MB; top = Math.max(top, v);
  }
  for (let i = 0; i < P.length; i++) for (let k = i + 1; k < P.length; k++) {
    const a = P[i], c = P[k]; if (!a.on || !c.on || Math.abs(a.y - c.y) > .2) continue;
    if (Math.abs(a.x - c.x) > .55 || Math.abs(a.z - c.z) > .55) continue;
    const q = nearest(a, seg(a), c, seg(c)), R = PR * 2; if (q.d >= R || q.d < 1e-6) continue;
    const nx = q.dx / q.d, nz = q.dz / q.d, o = (R - q.d) / 2; a.x -= nx * o; a.z -= nz * o; c.x += nx * o; c.z += nz * o;
    const av = [a.vx + a.w * Math.cos(a.d) * q.s, a.vz - a.w * Math.sin(a.d) * q.s], cv = [c.vx + c.w * Math.cos(c.d) * q.t, c.vz - c.w * Math.sin(c.d) * q.t];
    const v = (av[0] - cv[0]) * nx + (av[1] - cv[1]) * nz; if (v <= 0) continue;
    const j = .74 * v; knock(a, -nx * j, -nz * j, q.s, v, rnd); knock(c, nx * j, nz * j, q.t, v, rnd); top = Math.max(top, v * .7);
  }
  for (const p of P) {
    if (!p.on) continue;
    if (p.a > 0 || p.va > 0) {   // pêndulo de cabeça para baixo: pouco volta, muito tomba
      p.va += clamp((p.a - CRIT) * 60, -11, 20) * dt; p.a += p.va * dt;
      if (p.a <= 0) { p.a = 0; p.va = Math.abs(p.va) > .5 ? Math.abs(p.va) * .55 : 0; p.d += Math.PI; }
      if (p.a > FALL) { p.a = FALL; p.va = 0; }
    }
    if (p.y > 0 || p.vy > 0) { p.vy -= G * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.vy = p.vy < -1 ? -p.vy * .3 : 0; } }
    const sp = Math.hypot(p.vx, p.vz);
    if (sp > 0) { const f = p.y > 0 ? 0 : (p.a > .6 ? 3 : 4.5) * dt, m = Math.max(0, sp - f) / sp; p.vx *= m; p.vz *= m; }
    p.w *= Math.exp(-dt * 1.6); if (p.a > .3) p.d += p.w * dt;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (Math.abs(p.x) > KICK - PR && p.vx * p.x > 0) { p.x = Math.sign(p.x) * (KICK - PR); p.vx *= -.62; p.w += (rnd() - .5) * 6; }
    if (p.a < .3 && Math.abs(p.x) > HW) p.va = Math.max(p.va, 2);
    if (p.z > PIT) p.on = false;
  }
  return top;
}
const calm = w => w.pins.every(p => !p.on || (Math.hypot(p.vx, p.vz) < .06 && p.y <= 0 && (p.a >= FALL || (p.a === 0 && p.va === 0))));

// ---------- placar oficial ----------
// Cada quadro: total acumulado, ou null enquanto falta bola de bônus.
function totals(fr, n) {
  const flat = [], at = []; for (let f = 0; f < n; f++) { at.push(flat.length); for (const v of fr[f] || []) flat.push(v); }
  let sum = 0; const out = [];
  for (let f = 0; f < n; f++) {
    const r = fr[f] || [], i = at[f]; let v = null;
    if (f === n - 1) { if (closed(r, true)) v = r.reduce((a, b) => a + b, 0); }
    else if (r[0] === 10) { if (flat.length > i + 2) v = 10 + flat[i + 1] + flat[i + 2]; }
    else if (r.length > 1) { if (r[0] + r[1] < 10) v = r[0] + r[1]; else if (flat.length > i + 2) v = 10 + flat[i + 2]; }
    if (v === null || (out.length && out[out.length - 1] === null)) { out.push(null); continue; }
    sum += v; out.push(sum);
  }
  return out;
}
const closed = (r, last) => (last ? (r.length === 3 || (r.length === 2 && r[0] + r[1] < 10)) : r[0] === 10 || r.length === 2);
// soma já garantida (para o cartão andar a cada bola)
function running(fr, n) {
  const flat = []; let sum = 0;
  fr.forEach((r, f) => r.forEach((v, k) => flat.push({ v, f, k })));
  flat.forEach((q, i) => {
    sum += q.v; if (q.f === n - 1) return;
    const r = fr[q.f]; if (q.k === 0 && q.v === 10) sum += (flat[i + 1] ? flat[i + 1].v : 0) + (flat[i + 2] ? flat[i + 2].v : 0); else if (q.k === 1 && r[0] + r[1] === 10) sum += flat[i + 1] ? flat[i + 1].v : 0;
  });
  return sum;
}
function marks(r, last) {   // 'X', '7/', '81', '-9'…
  let s = '', left = 10;
  for (let i = 0; i < r.length; i++) { const v = r[i], fresh = left === 10; if (v === 10 && fresh) s += 'X'; else if (v === left) { s += '/'; left = 10; continue; } else s += v ? String(v) : '-'; left = v === 10 && fresh ? 10 : left - v; if (left <= 0) left = 10; if (!last && i > 1) break; }
  return s;
}
// ---------- fim da jogada ----------
function finish(w) {
  const p = me(w), left = upCount(w), hit = w.from - left, r = p.fr[w.f], last = w.f === w.n - 1, crazy = w.lv === 'maluco', name = p.name; let strike = false, spare = false, over;
  for (const q of w.pins) if (isUp(q)) { q.a = q.va = q.vx = q.vz = q.w = q.y = 0; }
  if (crazy) {
    const v = left ? hit : 10; r.push(v); p.tot += v; over = true; if (!left) { p.row++; p.best++; } else p.row = 0;
    w.say = !left ? { t: 'LIMPOU!', s: '+10 pontos', slot: p.slot } : { t: hit ? hit + (hit > 1 ? ' PINOS' : ' PINO') : w.ball.gut ? 'CANALETA!' : 'PASSOU LONGE!', s: hit ? 'Faltou ' + left : '', slot: p.slot };
    strike = !left;
  } else {
    r.push(hit); strike = !left && w.from === 10; spare = !left && !strike; over = closed(r, last); p.tot = running(p.fr, w.n);
    if (strike) { p.row++; p.best++; } else if (!spare) p.row = 0; else p.row = 0;
    w.say = strike ? { t: p.row > 3 ? p.row + ' STRIKES SEGUIDOS!' : ['', 'STRIKE!', 'STRIKE DUPLO!', 'STRIKE TRIPLO!'][p.row], s: name, slot: p.slot } : spare ? { t: 'SPARE!', s: name, slot: p.slot }
      : { t: hit ? hit + (hit > 1 ? ' PINOS' : ' PINO') : w.ball.gut ? 'CANALETA!' : 'NENHUM PINO', s: !over ? 'Mais uma bola' : '', slot: p.slot };
  }
  w.cheer = strike ? 2 : spare ? 1 : 0; w.fx.push({ k: strike ? 'strike' : spare ? 'spare' : hit ? 'count' : 'zero', slot: p.slot, n: hit });
  buzz(p, strike ? 'great' : spare ? 'good' : hit > 5 ? 'hit' : hit ? 'tick' : 'bad');
  w.st = 'show'; w.t = strike ? 2.1 : spare ? 1.7 : 1.35; w.over = over; w.fresh = over || !left;
}
function next(w) {
  if (w.over) { w.cur++; if (w.cur >= w.ps.length) { w.cur = 0; w.f++; } }
  if (w.f >= w.n) {
    w.f = w.n - 1; w.cur = 0; w.st = 'end'; w.t = 2.6; w.say = { t: 'FIM DE JOGO!', s: '', color: '#ffce1f' };
    const sc = {}; for (const p of w.ps) sc[p.slot] = p.tot; w.done = rank(sc, v => v + ' pontos'); return;
  }
  if (w.fresh) rack(w); else for (const q of w.pins) if (!isUp(q)) q.on = false;
  ready(w);
}
function throwBall(w, p, c) {
  const b = w.ball, v = 4.7 + 5 * p, a = w.ang * ANG; b.x = w.pos * POS; b.z = .1; b.vx = Math.sin(a) * v; b.vz = Math.cos(a) * v; b.c = c; w.st = 'roll'; w.t = 0; w.kmh = Math.round(v * 3.6); w.held = false; w.curve = c;
  w.fx.push({ k: 'throw', slot: w.cur, p: r2(p), x: r2(b.x) }); buzz(me(w), 'hit');
}
// ---------- mira ----------
function aim(w, i, dt) {
  const p = me(w); w.t += dt; if (i.on) p.touch = !!i.touch;
  if (w.wait > 0 && !i.swing) { w.wait -= dt; if (w.wait <= 0) tap(w, i); return; }
  if (i.swing && (w.held || w.wait > 0 || (p.touch && w.stage === 'go'))) {
    const s = i.swing, quick = w.hold < .4 && s.p < .16; w.held = false; w.wait = 0; w.pull = 0;
    if (p.touch ? w.stage !== 'go' || s.p < .06 : quick) { tap(w, i); return; }
    if (s.p < .05) { w.hint = 'Balance o braço e solte!'; w.hold = 0; return; }
    throwBall(w, clamp(s.p, .08, 1), Math.sign(s.tw) * clamp((Math.abs(s.tw) - .14) / .8, 0, 1)); return;
  }
  if (i.press) {   // trava onde estava um instante antes: apertar treme a mão
    w.held = true; w.hold = 0; const q = w.log[0]; if (q) { w.pos = q[0]; w.ang = q[1]; } buzz(p, 'pull');
  }
  if (w.held) {
    w.hold += dt; w.pull = i.pull; if (i.release || !i.hold) { w.held = false; w.wait = .16; w.pull = 0; if (p.touch && w.stage !== 'go') { w.wait = 0; tap(w, i); } }
    return;
  }
  if (w.stage === 'go') return;
  const g = p.touch ? 1 / 24 : 1 / 17, yaw = p.touch ? i.ax * 24 : i.yaw; w.yaw = yaw;
  if (!i.on || Math.abs(i.pitch) > 52) return;   // braço para baixo: a mira fica onde estava
  let v = w.v0 + (yaw - w.y0) * g * (w.stage === 'ang' ? 1.15 : 1);
  if (v > 1.15) { w.y0 += (v - 1.15) / g; v = 1; } else if (v < -1.15) { w.y0 += (v + 1.15) / g; v = -1; }
  if (w.stage === 'pos') p.yaw0 = w.y0 - w.v0 / g;
  v = clamp(v, -1, 1); const k = 1 - Math.exp(-dt * 14);
  if (w.stage === 'pos') w.pos += (v - w.pos) * k; else w.ang += (v - w.ang) * k;
  w.log.push([w.pos, w.ang]); if (w.log.length > 7) w.log.shift();
}
function tap(w) {
  const p = me(w); w.held = false; w.wait = 0; w.hold = 0; w.log = []; w.hint = '';
  w.stage = w.stage === 'pos' ? 'ang' : w.stage === 'ang' && p.touch ? 'go' : 'pos';
  w.y0 = w.yaw || 0; w.v0 = w.stage === 'ang' ? w.ang : w.pos; buzz(p, 'tick'); w.fx.push({ k: 'tap', slot: p.slot });
}
function step(w, ins, dt) {
  w.time += dt;
  if (w.st === 'aim') { aim(w, ins[w.cur], dt); if (w.st === 'aim') { w.ball.x = w.pos * POS; } return; }
  if (w.st === 'roll') {
    w.t += dt; const b = w.ball; let top = 0;
    for (let n = 0; n < 4; n++) {
      const h = dt / 4;
      if (b.on) {
        const ev = roll(w, b, h, obstacles(w, w.time));
        if (ev === 'gut') { w.fx.push({ k: 'gut', x: r2(b.x), z: r2(b.z) }); buzz(me(w), 'bad'); } else if (ev === 'jump') w.fx.push({ k: 'jump' }); else if (ev === 'land') w.fx.push({ k: 'land', x: r2(b.x), z: r2(b.z) });
        else if (ev && w.time - w.crash > .15) { w.crash = w.time; w.fx.push({ k: 'block', x: r2(b.x), z: r2(b.z) }); }
        if (b.z > PIT + .1 || b.z < -.4) b.on = false;
        // atravessou os pinos: a bola segue perdendo força, mas não para no meio
        if (b.z > L - .4 && b.vz < 1.2 && !b.gut) b.vz += (1.4 - b.vz) * h * 4;
      }
      top = Math.max(top, pinStep(w, h));
    }
    if (top > .5 && w.time - w.hitT > .05) { w.fx.push({ k: 'crash', p: r2(clamp(top / 8, 0, 1)) }); w.hitT = w.time; if (!w.first) { w.first = true; buzz(me(w), 'hit'); } }
    if (b.on && b.z < L - 1 && b.vz < .5) { w.stuck = (w.stuck || 0) + dt; if (w.stuck > .9) b.on = false; } else w.stuck = 0;
    if (!b.on) { w.quiet = (w.quiet || 0) + dt; if ((w.quiet > .3 && (calm(w) || !upCount(w))) || w.quiet > 2) { w.quiet = 0; w.first = false; finish(w); } } else w.quiet = 0;
    return;
  }
  w.t -= dt; if (w.st === 'end') { if (w.t <= 0 && !w.result) w.result = w.done; return; }
  pinStep(w, dt); if (w.t <= 0) next(w);
}
// ---------- CPU ----------
function landing(w, pos, ang, p, c, obs) {   // onde a bola cruza a linha dos pinos
  const v = 4.7 + 5 * p, b = { x: pos * POS, y: BR, z: .1, vx: Math.sin(ang * ANG) * v, vz: Math.cos(ang * ANG) * v, vy: 0, c, gut: 0, r: 0, air: false }; let t = 0, hit = 0;
  while (b.z < L - .1 && t < 4 && b.vz > .3) { const ev = roll(w, b, 1 / 60, obs ? obstacles(w, w.time + t) : null); if (ev === 'block') hit++; t += 1 / 60; }
  return { x: b.x, hit, ok: b.z >= L - .1 && !b.gut };
}
function plan(w, skill) {
  const r = w.rnd, up = w.pins.filter(isUp), side = r() < .5 ? -1 : 1, q = { p: .45 + r() * .4, c: 0, t: 0, say: 0 }; let tx;
  if (up.length > 7) { tx = side * .075; q.pos = side * (.2 + r() * .5); q.c = skill ? -side * r() * .7 : 0; }
  else { const front = up.slice().sort((a, b) => a.z - b.z)[0], near = up.filter(p => Math.abs(p.x - front.x) < .24); tx = near.reduce((s, p) => s + p.x, 0) / near.length + (near.length > 1 ? wobble(r) * .04 : 0); q.pos = clamp(-tx * 1.4 + wobble(r) * .3, -1, 1); }
  tx += wobble(r) * [.52, .3, .13][skill];
  let a = -1.4, b = 1.4; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (landing(w, q.pos, m, q.p, q.c).x < tx && !(landing(w, q.pos, m, q.p, q.c).x > .5)) a = m; else b = m; }
  q.ang = clamp((a + b) / 2, -1, 1);
  return q;
}
function bot(w, slot, skill, dt) {
  if (w.st !== 'aim' || slot !== w.cur) return {};
  const p = me(w), q = w.plan || (w.plan = plan(w, skill)); q.t += dt;
  if (p.touch) { if (w.stage !== 'go') { w.stage = 'go'; } p.touch = false; }   // a pessoa do toque sumiu: a CPU termina a jogada
  const T = .55, out = {};
  if (q.t < T) { w.stage = 'pos'; out.yaw = p.yaw0 + q.pos * 17 * clamp(q.t / .35, 0, 1); return out; }
  if (q.t < T + .5) { if (w.stage === 'pos') { w.stage = 'ang'; w.v0 = 0; w.y0 = 0; w.log = []; } out.yaw = q.ang * 17 / 1.15 * clamp((q.t - T) / .3, 0, 1); w.pos = q.pos; return out; }
  if (!w.held && !q.go) {
    if (w.lv === 'obst' && skill && q.t < T + 3.5) { const l = landing(w, q.pos, q.ang, q.p, q.c, true), save = w.time; w.time += .55; const l2 = landing(w, q.pos, q.ang, q.p, q.c, true); w.time = save; if ((!l2.ok || l2.hit) && (skill > 1 || l.hit)) { out.yaw = q.ang * 17 / 1.15; return out; } }
    q.go = q.t; out.press = out.hold = true; return out;
  }
  const h = q.t - q.go; if (h < .5) { out.hold = true; out.pull = Math.sin(h / .5 * Math.PI) * 80; return out; }
  out.release = true; out.swing = { p: q.p, x: 0, y: 1, tw: q.c ? Math.sign(q.c) * (.14 + Math.abs(q.c) * .8) : 0 }; return out;
}
const HINT = { pos: 'Aponte para escolher o lugar', ang: 'Aponte para mirar', go: 'Arraste para baixo e jogue para cima' };
module.exports = {
  levels: [
    { id: 'classico', name: 'Clássico', short: 'Pista de madeira e 10 pinos.', solo: true, how: ['Aponte o celular para escolher o lugar da bola.', 'Segure o botão, leve o braço para trás, jogue para a frente e solte.', 'Toque rápido no botão: troca entre lugar e mira.', 'Torça o pulso ao soltar: a bola faz curva.'] },
    { id: 'neon', name: 'Neon', short: 'Pista torta e bola que faz curva.', solo: true, how: ['A cada quadro a pista entorta para um lado: veja as setas.', 'Mire contra as setas ou torça o pulso.', 'Aqui a curva é bem mais forte.'] },
    { id: 'obst', name: 'Obstáculos', short: 'Blocos, rampa e moinho no caminho.', solo: true, how: ['Espere a hora certa para soltar a bola.', 'Não tem canaleta: a bola bate na borda e volta.', 'Na rampa, a bola voa por cima do muro.'] },
    { id: 'maluco', name: 'Spare maluco', short: 'Pinos em lugares estranhos, uma bola só.', solo: true, how: ['Cada rodada tem um desenho de pinos. Todos jogam o mesmo.', 'Você tem uma bola. Derrubou tudo: 10 pontos.', 'Sobrou pino: 1 ponto por pino derrubado.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Quadros', values: [3, 5, 10], def: 1 }, grip: 'ball', gripText: 'Segure firme e aponte para a TV. Para jogar: segure o botão, braço para trás, para a frente e solte.', hz: 60,
  create, step, bot, totals, running, marks, landing, SPOT,
  turn: w => (w.st === 'end' || (w.ps.length < 2 && w.st !== 'aim') ? -1 : w.cur),
  snapshot: w => {
    const b = w.ball, o = obstacles(w, w.time);
    return {
      lv: w.lv, st: w.st, cur: w.cur, f: w.f, n: w.n, th: w.th, sg: w.stage, hint: w.st === 'aim' ? w.hint || '' : '', touch: me(w).touch ? 1 : 0,
      pos: r3(w.pos), ang: r3(w.ang), held: w.held ? 1 : 0, pull: Math.round(w.pull), kmh: w.kmh, lean: w.lean[w.f] || 0, cheer: w.st === 'show' ? w.cheer : 0, t2: r2(w.st === 'show' ? w.t : 0), set: w.lv === 'maluco' ? w.sets[w.f % w.sets.length][1] : '',
      ball: { x: r3(b.x), y: r3(b.y), z: r3(b.z), r: r2(b.r), on: b.on ? 1 : 0, gut: b.gut },
      pins: w.pins.filter(p => p.on).map(p => ({ id: p.id, x: r3(p.x), y: r2(p.y), z: r3(p.z), a: r2(p.a), d: r2(p.d) })),
      o: o.map((q, i) => ({ id: i + 1, k: q.k, x: r3(q.x), z: q.z, w: r3(q.w), d: q.d, h: q.h, a: r2(q.a || 0) })),
      sh: w.ps.map(p => ({ m: p.fr.map((r, i) => (w.lv === 'maluco' ? (r.length ? (r[0] === 10 ? '★' : String(r[0])) : '') : marks(r, i === w.n - 1))).join('|'), t: w.lv === 'maluco' ? [] : totals(p.fr, w.n).filter(v => v !== null), s: p.tot })),
    };
  },
  private: (w, slot) => {
    const p = w.ps[slot], mine = w.cur === slot, status = p.tot + ' pontos · quadro ' + (w.f + 1) + ' de ' + w.n;
    if (w.st !== 'aim' || !mine) return { mode: 'idle', big: mine && w.st === 'roll' ? 'Lá vai!' : 'Aguarde', status, msg: mine ? '' : w.st === 'end' ? 'Fim de jogo!' : 'Vez de ' + me(w).name + '.', ev: p.ev };
    const point = p.touch && w.stage !== 'go';
    return { mode: point ? 'point' : 'throw', btn: point ? (w.stage === 'pos' ? 'Pronto, mirar' : 'Pronto, jogar') : w.held ? 'Jogue e solte!' : 'Segure e jogue', status, tmsg: { pos: 'Arraste para escolher o lugar.', ang: 'Arraste para mirar.', go: 'Arraste para baixo e jogue para cima.' }[w.stage], msg: p.touch ? HINT[w.stage] + '.' : w.held ? '' : HINT[w.stage] + '. Toque rápido: ' + (w.stage === 'pos' ? 'mirar.' : 'mudar o lugar.'), ev: p.ev };
  },
};
