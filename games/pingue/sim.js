// Pingue-pongue: mesa 3D simples. x para a direita da TV, y para cima (0 = tampo da mesa), z para longe da câmera.
// A raquete vai sozinha até a bola; a pessoa decide QUANDO e COMO bater. O jeito do golpe dá o efeito:
// de baixo para cima = topspin (rápida), de cima para baixo = cortada por baixo (lenta, afunda), de lado = curva.
// Golpe fora de hora sobe a bola, e bola alta é um convite para a cortada do outro.
'use strict';
const { clamp, r2, wobble, launch, rank, pick } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const HW = 2.5, HL = 4, NETH = .5, G = 14, R = .12, FLOOR = -2.3, HZ = 4.45, PZ = 4.65, WIN = .27, HIGH = .98;
// copos do modo Alvos: [x, z, pontos]
const CUPS = [[-1.65, 3.05, 30], [-.55, 3.05, 30], [.55, 3.05, 30], [1.65, 3.05, 30], [-1.1, 2.15, 20], [0, 2.15, 20], [1.1, 2.15, 20], [-.55, 1.25, 10], [.55, 1.25, 10]];
const TWISTS = ['rede', 'buraco', 'cogu', 'dupla'];
const TWIST_SAY = { rede: ['REDE VIVA', 'Ela sobe e desce: capriche na hora'], buraco: ['BURACOS', 'Caiu no buraco, o ponto é seu'], cogu: ['COGUMELOS', 'Bateu neles, a bola pula'], dupla: ['BOLA DUPLA', 'Duas bolas, dois pontos'] };
const P = (w, s) => w.ps[s];
const ping = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const dirOf = side => (side ? -1 : 1);            // para onde esse lado bate

function create(entrants, o) {
  const roda = o.level === 'roda', alvos = o.level === 'alvos', maluca = o.level === 'maluca', n = entrants.length, len = o.length || 7;
  const w = {
    level: o.level, roda, alvos, maluca, rnd: o.rnd, time: 0, fx: [], say: null, result: null, pending: null, target: len, lives: len > 8 ? 4 : len > 5 ? 3 : 2,
    ps: entrants.map(e => ({ slot: e.slot, name: e.name, bot: e.bot, side: alvos ? 0 : e.slot % 2, x: 0, y: .5, z: 0, tx: 0, ty: .5, sw: 0, air: 0, sx: 1, sy: 0, a: 0, lean: 0, cool: 0, lives: 0, score: 0, hits: 0, combo: 0, best: 0, out: false, path: [], boost: 0, run: 0, mv: false, plan: {} })),
    balls: [], points: [0, 0], ti: [0, 0], server: 0, serves: 0, state: 'serve', wait: 1, rally: 0, best: 0, speed: 1, shot: 0, q: [[], []],
    twist: '', bag: [], holes: [], mush: [], second: 0, cups: CUPS.map(() => 1), gold: 0, goldOn: true, order: 0, left: 0, per: 0,
  };
  for (const p of w.ps) p.lives = w.lives;
  if (alvos) { w.per = len * (n === 1 ? 4 : n === 2 ? 3 : 2); w.left = w.per * n; w.state = 'feed'; w.wait = .9; }
  else prepare(w, 0);
  for (const p of w.ps) { rest(w, p); p.x = p.tx; p.y = p.ty; p.z = p.tz; p.path = []; }
  return w;
}
const team = (w, side) => w.ps.filter(p => p.side === side && !p.out);
const alive = w => w.ps.filter(p => !p.out);
const finalTwo = w => w.roda && alive(w).length === 2;
const netAt = (w, t) => (w.twist === 'rede' ? NETH + .3 - .3 * Math.cos(t * 2) : NETH);

// lugar de descanso de cada raquete (ou de cada pessoa na fila da Roda)
function rest(w, p) {
  const s = p.side ? 1 : -1;
  if (w.roda) {
    if (p.out) { p.tx = 7.4; p.tz = (p.slot - 1.5) * 1.7; return; }
    const k = Math.max(0, w.q[p.side].indexOf(p.slot)); p.tx = k ? (p.side ? -1 : 1) * -1.1 * k : 0; p.tz = s * (5.2 + k * 1.7); p.ty = .5; return;
  }
  const t = w.alvos ? [p] : team(w, p.side), i = t.indexOf(p);
  p.tx = t.length > 1 ? (i ? 1.25 : -1.25) : 0; p.ty = .5; p.tz = s * PZ;
}
function newBall(w, id) { return { id, x: 0, y: .6, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, kick: 0, spin: 0, hop: null, hit: -1, from: -1, eta: 9, cx: 0, cy: 0, n: 0, live: true, on: true, smash: false, hi: false, b: 0 }; }

function prepare(w, server) {
  w.state = 'serve'; w.wait = .55; w.idle = 0; w.server = server; w.rally = 0; w.speed = 1; w.second = 0;
  const sv = P(w, server);
  if (w.roda) {   // o sacador fica do lado de cá; o resto se divide nas duas filas
    const l = alive(w), k = l.indexOf(sv), ord = l.slice(k).concat(l.slice(0, k)); w.q = [[], []];
    ord.forEach((p, i) => { p.side = i % 2; w.q[p.side].push(p.slot); });
  }
  const b = newBall(w, 0); b.hit = server; b.from = server; w.balls = [b];
  w.ti[sv.side] = Math.max(0, team(w, sv.side).indexOf(sv));
  for (const p of w.ps) { rest(w, p); if (w.roda) { p.path = [[p.tx, p.tz]]; p.boost = 0; } }
  if (w.maluca) twistUp(w);
}
function twistUp(w) {
  if (!w.bag.length) w.bag = TWISTS.slice().sort(() => w.rnd() - .5);
  w.twist = w.bag.pop(); const r = w.rnd; w.holes = []; w.mush = [];
  if (w.twist === 'buraco') for (const s of [-1, 1]) { const x = (r() - .5) * 1.4; w.holes.push([r2(x - 1.15), r2(s * (2 + r() * .5))], [r2(x + 1.15), r2(s * (2.6 + r() * .6))]); }
  if (w.twist === 'cogu') for (const s of [-1, 1]) { const x = (r() - .5) * .8; w.mush.push([r2(x - 1.3), r2(s * 2.5)], [r2(x + .1), r2(s * 1.6)], [r2(x + 1.4), r2(s * 2.7)]); }
  const t = TWIST_SAY[w.twist]; w.say = { t: t[0], s: t[1], slot: -1, color: '#ff7ac0' };
}

// ---------- bola ----------
function move(b, dt) {
  b.vx += b.ax * dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y < R && b.vy < 0 && b.y > -.5 && Math.abs(b.z) <= HL + .05 && Math.abs(b.x) <= HW + .05) {
    b.y = R; b.ax = 0;
    if (b.hop) { const h = b.hop; b.hop = null; Object.assign(b, launch(b, h, h.T, G)); return 'own'; }
    b.vy *= b.spin === 1 ? -.8 : b.spin === 2 ? -.84 : -.86; b.vz *= b.spin === 1 ? 1.14 : b.spin === 2 ? .74 : 1; b.vx += b.kick; b.kick = 0;
    return 'bounce';
  }
  if (b.y < FLOOR + R && b.vy < 0) { b.y = FLOOR + R; b.vy *= -.6; b.vx *= .7; b.vz *= .7; return 'floor'; }
  return '';
}
function forecast(ball, side) {   // quando e onde a bola chega na raquete desse lado
  const b = Object.assign({}, ball); let t = 0;
  while (t < 3) { move(b, 1 / 120); t += 1 / 120; if (side ? b.z >= HZ : b.z <= -HZ) break; }
  return { t, x: b.x, y: b.y };
}
function assign(w, b, side) {   // quem rebate esta bola
  let p;
  if (w.alvos) p = P(w, w.turnSlot);
  else if (w.roda) p = P(w, w.q[side][0]);
  else { const t = team(w, side); p = t[w.ti[side] % t.length]; }
  b.hit = p.slot; aimAt(w, b, p); return p;
}
function aimAt(w, b, p) {
  const f = forecast(b, p.side); b.eta = f.t; b.cx = f.x; b.cy = f.y; b.hi = f.y > HIGH;
  if (!w.roda) { p.tx = clamp(f.x, -3.4, 3.4); p.ty = clamp(f.y, .2, 1.9); } else p.ty = clamp(f.y, .2, 1.9);
}
// Transforma o golpe em bola. e: hora da batida (−1 tarde … 1 cedo).
function shoot(w, p, b, sw, e, touch) {
  const s = dirOf(p.side), serve = w.state === 'serve', r = w.rnd, spin = sw.y > .45 ? 1 : sw.y < -.45 ? 2 : 3;
  let good = clamp(1.15 - Math.abs(e), .05, 1); const far = w.roda ? Math.hypot(p.x, p.z + s * 5.2) > 1.6 : Math.abs(p.x - b.x) > 1.1;
  if (far) good *= .65;
  const sink = b.spin === 2 && spin !== 1 && !serve && !w.alvos; if (sink) good = Math.max(.05, good - .3);   // bola cortada pede golpe para cima
  const smash = !serve && !w.alvos && b.y > HIGH - .12 && sw.p > .4 && good > .2;
  // direção: o golpe manda; cedo cruza mais, tarde abre para o outro lado
  let aim = serve || touch ? sw.x * .7 : sw.x * (.55 + .75 * e); aim = clamp(aim + sw.tw * .18 + wobble(r) * .1, -1, 1);
  b.z = -s * HZ; b.y = clamp(b.y, .3, 1.9); b.x = clamp(b.x, -3.3, 3.3); b.ax = b.kick = 0; b.spin = spin; b.b = 0; b.smash = smash; b.hop = null;
  const to = { x: aim * 2.05, y: R, z: s * (spin === 2 ? 1.9 + sw.p * .8 : 2.3 + sw.p * 1.1) }, amt = spin === 3 ? .5 + Math.abs(sw.tw) * .5 : 0, sg = Math.sign(sw.x) || 1;
  let T = (.66 - .15 * sw.p + (spin === 1 ? -.05 : spin === 2 ? .1 : 0) + (1 - good) * .34) / w.speed, bad = '';
  if (smash) { T = .4 / Math.sqrt(w.speed); to.z = s * 3.1; }
  if (w.alvos) {   // a força escolhe a fileira; perto de um copo, a bola é atraída
    to.z = 1 + sw.p * 2.5; T = .62 - .12 * sw.p + (1 - good) * .15; let near = null, d = .5 + good * .55;
    CUPS.forEach((c, i) => { const m = Math.hypot(c[0] - to.x, (c[1] - to.z) * .7); if (w.cups[i] && m < d) { d = m; near = c; } });
    const gm = Math.hypot(goldX(w, w.time + T) - to.x, (3.7 - to.z) * .7); if (w.goldOn && good > .5 && gm < Math.min(d, .55)) near = [goldX(w, w.time + T), 3.7];
    if (near && good > .25) { to.x = near[0]; to.z = near[1]; to.y = .3; }
  } else if (!serve) {
    if (w.twist === 'buraco' && good > .45) for (const h of w.holes) if (h[1] * s > 0 && Math.hypot(h[0] - to.x, h[1] - to.z) < .75) { to.x = h[0]; to.z = h[1]; break; }
    if (sink && good < .45 && r() < .55) bad = 'net';
    else if (good < .2 && r() < .5) bad = 'out';
    else if (smash && good < .5 && r() < .35) bad = 'out';
  }
  if (bad === 'out') { to.z = s * (HL + .75); T = Math.max(T, .6); }
  const a = sg * amt * 7; b.x0 = b.x;
  if (serve) {
    b.y = .75; b.hop = { x: to.x, y: R, z: s * (2 + sw.p), T: (.62 - .1 * sw.p + (spin === 2 ? .08 : 0)) }; netClear(w, { x: b.x, y: R, z: -s * 2.3 }, b.hop, T => { b.hop.T = T; }, b.hop.T, .24);
    Object.assign(b, launch(b, { x: b.x + (to.x - b.x) * .3, y: R, z: -s * 2.3 }, .24, G));
  } else {
    if (bad === 'net') { T = .5; to.y = .1; Object.assign(b, launch(b, { x: b.x * .6 + to.x * .4, y: .2, z: 0 }, .3, G)); }
    else {
      const blind = w.twist === 'rede' && good < .55;   // na rede viva, só quem capricha escapa dela
      T = netClear(w, b, to, null, T, 0, blind); Object.assign(b, launch(b, to, T, G)); b.vx -= .5 * a * T; b.ax = a; b.kick = sg * amt * 1.1;
    }
  }
  w.state = w.alvos ? 'feed' : 'rally'; w.shot++; b.n = w.shot; b.from = p.slot; b.on = true;
  if (!w.alvos) { w.rally++; w.best = Math.max(w.best, w.rally); w.speed = Math.min(w.twist === 'dupla' ? 1.12 : 1.5, 1 + Math.max(0, w.rally - 2) * .03); }
  p.sw = 1; p.sx = r2(sw.x); p.sy = r2(sw.y); p.hits++; p.cool = .22;
  ping(p, smash || good > .85 ? 'great' : good > .45 ? 'good' : 'hit');
  w.fx.push({ k: smash ? 'smash' : 'hit', slot: p.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), p: r2(sw.p), good: r2(good), sp: spin });
  if (w.alvos) { b.hit = -1; b.eta = 9; b.done = 1.5; return; }
  const other = 1 - p.side;
  if (w.roda) {
    if (!finalTwo(w)) {   // bateu, corre para o outro lado da mesa
      w.q[p.side].shift(); p.side = other; w.q[other].push(p.slot); const x = other ? 4.2 : -4.2;
      p.path = [[x, -s * 4.9], [x, s * 4.9]]; p.runEnd = true; for (const q of alive(w)) if (q !== p) { rest(w, q); if (!q.runEnd) q.path = [[q.tx, q.tz]]; }
      rest(w, p);
    }
  } else { w.ti[p.side]++; rest(w, p); }
  assign(w, b, other);
  if (w.twist === 'dupla' && w.rally === 1) w.second = .45;
}
function netClear(w, from, to, set, T, off, blind) {   // aumenta o tempo de voo até a bola passar por cima da rede
  for (let i = 0; i < 30; i++) {
    const v = launch(from, to, T, G), tn = -from.z / v.vz, hn = from.y + v.vy * tn - .5 * G * tn * tn;
    if (hn > (blind ? NETH : netAt(w, w.time + off + tn)) + .16) break; T += .03;
  }
  if (set) set(T); return T;
}
const goldX = (w, t) => Math.sin(t * .9) * 1.9;

// ---------- pontos ----------
function point(w, b, side, why) {   // side: quem GANHOU a bola
  if (!b.live) return; b.live = false; b.dead = 0;
  if (w.roda) {
    const p = P(w, b.blame); p.lives--; ping(p, 'bad'); if (p.lives <= 0) p.out = true;
    const l = alive(w); w.say = { t: p.out ? p.name.toUpperCase() + ' SAIU!' : why.toUpperCase(), s: p.out ? (l.length === 2 ? 'Agora é a final!' : '') : p.name + ': ' + (p.lives > 1 ? 'restam ' + p.lives + ' vidas' : 'última vida!'), slot: p.slot };
    if (p.out) p.place = l.length;
    if (l.length < 2) { const ord = w.ps.slice().sort((x, y) => (x.out ? x.place : -1) - (y.out ? y.place : -1)), sc = {}; for (const q of w.ps) sc[q.slot] = q.out ? q.hits + ' batidas' : '♥'.repeat(q.lives); w.pending = { order: ord.map(q => q.slot), winners: [ord[0].slot], scores: sc }; }
    w.next = p.out ? l[0].slot : p.slot; w.state = 'dead'; w.wait = 1.7; return;
  }
  w.points[side]++; const a = w.points[side], o = w.points[1 - side], first = team(w, side)[0];
  for (const p of w.ps) ping(p, p.side === side ? 'good' : 'bad');
  const over = (a >= w.target && a - o >= 2) || a >= w.target + 3; w.serves++;
  if (over) {
    const win = w.ps.filter(p => p.side === side).map(p => p.slot), lost = w.ps.filter(p => p.side !== side).map(p => p.slot), sc = {};
    for (const p of w.ps) sc[p.slot] = w.points[p.side] + ' × ' + w.points[1 - p.side];
    w.pending = { order: win.concat(lost), winners: win, scores: sc }; for (const q of w.balls) q.live = false;
  }
  const hi = Math.max(a, o), lo = Math.min(a, o), mp = hi >= w.target - 1 && hi > lo;
  w.say = { t: over ? 'FIM DE JOGO!' : a + ' A ' + o, s: why + (over ? '' : mp ? ' · Bola do jogo!' : hi === lo && hi >= w.target - 1 ? ' · Tudo igual!' : ''), slot: first.slot };
  if (!w.balls.some(q => q.live)) { w.state = 'dead'; w.wait = over ? 2 : 1.45; w.next = nextServer(w); }
}
function nextServer(w) {   // dois saques para cada lado; no fim apertado, um para cada
  const total = w.points[0] + w.points[1], tight = Math.min(w.points[0], w.points[1]) >= w.target - 1, k = tight ? total : total >> 1, t = team(w, k % 2);
  return t[(k >> 1) % t.length].slot;
}
function lost(w, b, loser, why) { b.blame = loser.slot; point(w, b, 1 - loser.side, why); }

// ---------- passo ----------
function run(w, p, dt) {   // Roda: anda pelo caminho em volta da mesa
  p.boost = Math.max(0, p.boost - dt * 2.2); p.mv = false;
  let v = (p.runEnd ? 7.2 + p.boost * 5 : 5.5) * dt;
  while (v > 0 && p.path.length) {
    const t = p.path[0], dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz);
    if (d <= v) { p.x = t[0]; p.z = t[1]; v -= d; p.path.shift(); if (!p.path.length && p.runEnd) { p.runEnd = false; rest(w, p); p.path = [[p.tx, p.tz]]; } }
    else { p.x += dx / d * v; p.z += dz / d * v; v = 0; p.mv = true; p.lean = clamp(-dz, -1, 1); p.run += dt * 13; }
  }
}
function step(w, ins, dt) {
  w.time += dt;
  for (const p of w.ps) {
    const i = ins[p.slot]; p.sw = Math.max(0, p.sw - dt * 3.4); p.cool = Math.max(0, p.cool - dt); p.air = Math.max(0, p.air - dt);
    p.a += (clamp(i.roll, -70, 70) - p.a) * .3;
    if (w.roda) { run(w, p, dt); p.y += (p.ty - p.y) * .2; continue; }
    // a raquete acompanha um pouco a mão; perto da batida ela gruda na bola
    const mine = w.balls.some(b => b.live && b.hit === p.slot && b.eta < .45), free = mine ? 0 : clamp(i.yaw / 55, -.6, .6), dx = p.tx + free - p.x, max = 6.4 * w.speed * dt;
    p.x += clamp(dx * 12 * dt, -max, max); p.y += (p.ty + (mine ? 0 : clamp(i.pitch / 90, -.25, .4)) - p.y) * Math.min(1, dt * 11); p.z = p.tz;
  }
  if (w.alvos) { stepCups(w, ins, dt); return; }
  if (w.state === 'dead') {
    for (const b of w.balls) if (b.on) move(b, dt);
    w.wait -= dt; if (w.wait <= 0) { if (w.pending) { w.result = w.pending; w.wait = 99; } else prepare(w, w.next); }
    return;
  }
  if (w.state === 'serve') {
    const p = P(w, w.server), b = w.balls[0], s = dirOf(p.side), i = ins[p.slot]; w.wait -= dt; w.idle += dt;
    b.x = p.x + (w.roda ? 0 : .1); b.y = .62 + Math.abs(Math.sin(w.time * 5)) * .32; b.z = (w.roda ? p.z : p.tz) + s * .35;
    if (w.wait > 0 || (w.roda && Math.hypot(p.x, p.z + s * 5.2) > .5)) return;
    let sw = i.swing; if (!sw && (i.press || w.idle > 10)) sw = { p: .35, x: 0, y: 1, tw: 0 };   // botão (ou demora): saque simples
    if (sw) shoot(w, p, b, sw, 0, i.touch);
    return;
  }
  if (w.second > 0) { w.second -= dt; if (w.second <= 0) { const b = newBall(w, 1), side = P(w, w.server).side; b.y = 2.6; Object.assign(b, launch(b, { x: (w.rnd() - .5) * 2, y: R, z: (side ? 1 : -1) * 2.4 }, .8, G)); b.n = ++w.shot; w.balls.push(b); assign(w, b, side); w.fx.push({ k: 'extra', x: 0, y: 2.6, z: 0 }); } }
  const used = {};
  for (const b of w.balls) {
    if (!b.live) { move(b, dt); continue; }
    const h = P(w, b.hit), pz = b.z; b.eta -= dt;
    const ev = move(b, b.eta < 0 ? dt * .3 : dt);   // passou da raquete: a bola "espera" um instante, para o golpe que vem atrasado
    if (pz * b.z < 0 && b.n) {
      const nh = netAt(w, w.time); if (b.y < nh) { b.z = pz; b.vz *= -.1; b.vx *= .2; b.ax = 0; w.fx.push({ k: 'net', x: r2(b.x), y: r2(b.y), z: 0 }); lost(w, b, b.from >= 0 ? P(w, b.from) : h, 'Na rede!'); if (w.state === 'dead') return; continue; }
    }
    if (ev === 'own') w.fx.push({ k: 'bounce', x: r2(b.x), z: r2(b.z), sp: 0 });
    if (ev === 'bounce') {
      b.b++; w.fx.push({ k: 'bounce', x: r2(b.x), z: r2(b.z), sp: b.spin }); if (b.b === 1) ping(h, 'tick');
      const hole = w.holes.find(q => Math.hypot(q[0] - b.x, q[1] - b.z) < .5), m = w.mush.find(q => Math.hypot(q[0] - b.x, q[1] - b.z) < .62);
      if (hole && b.from >= 0) { b.on = false; w.fx.push({ k: 'hole', x: hole[0], z: hole[1] }); lost(w, b, h, 'Caiu no buraco!'); if (w.state === 'dead') return; continue; }
      if (m) { b.vy = 6.3; b.vx = clamp((b.x - m[0]) * 3 + wobble(w.rnd) * 1.2, -1.8, 1.8); b.vz = Math.sign(b.vz) * 4.6; w.fx.push({ k: 'boing', x: m[0], z: m[1], i: w.mush.indexOf(m) }); aimAt(w, b, h); }
      if (b.b > 1) { lost(w, b, h, 'Quicou duas vezes!'); if (w.state === 'dead') return; continue; }
    }
    if (ev === 'floor' || (b.b === 0 && !b.hop && b.y < -.25 && b.z * h.z > 0)) { const f = b.from >= 0 && b.b === 0; lost(w, b, f ? P(w, b.from) : h, f ? 'Bola fora!' : 'Passou!'); if (w.state === 'dead') return; continue; }
    const win = WIN / Math.sqrt(w.speed) * (b.smash ? .8 : 1), t = b.eta + LAG, i = ins[h.slot];
    if (i.swing && !used[h.slot] && !h.air && Math.abs(t) < win && !b.hop) {
      const rival = w.balls.find(q => q !== b && q.live && q.hit === h.slot && Math.abs(q.eta + LAG) < Math.abs(t));
      if (!rival && (!w.roda || Math.hypot(h.x, h.z - (h.side ? 5.2 : -5.2)) < 2.8)) { used[h.slot] = 1; shoot(w, h, b, i.swing, t / win, i.touch); continue; }
    }
    if (t < -win) { h.out || lost(w, b, h, b.smash ? 'Que cortada!' : w.rally < 2 ? 'Saque direto!' : 'Passou!'); if (w.state === 'dead') return; }
  }
  for (const p of w.ps) {
    if (!ins[p.slot].swing || used[p.slot] || p.cool > 0) continue; p.cool = .3; if (!w.roda || !p.runEnd) p.air = .25;   // golpe no ar: precisa armar de novo
    if (w.roda && p.runEnd) { p.boost = 1; w.fx.push({ k: 'dash', slot: p.slot, x: r2(p.x), y: FLOOR, z: r2(p.z) }); }
    else { p.sw = 1; p.sx = r2(ins[p.slot].swing.x); p.sy = r2(ins[p.slot].swing.y); w.fx.push({ k: 'miss', slot: p.slot, x: r2(p.x), y: r2(p.y), z: r2(p.z), hit: w.balls.some(b => b.live && b.hit === p.slot) ? 1 : 0 }); }
  }
}
// ---------- Alvos ----------
function stepCups(w, ins, dt) {
  let b = w.balls[0]; w.gold = goldX(w, w.time);
  if (!b) {
    if (w.pending) { w.wait -= dt; if (w.wait <= 0) w.result = w.pending; return; }
    w.turnSlot = w.order % w.ps.length; const p = P(w, w.turnSlot);
    w.wait -= dt; for (const q of w.ps) { q.tx = q === p ? 0 : (q.slot % 2 ? 1 : -1) * 3.9; q.ty = .5; }
    if (w.wait > 0) return;
    if (!w.cups.some(Boolean)) w.cups = CUPS.map(() => 1);
    b = newBall(w, 0); b.x = 0; b.y = 1.1; b.z = 4.9; b.n = ++w.shot; w.balls = [b]; w.left--; w.order++; p.got = 0;
    const k = 1 - .25 * clamp(w.order / (w.per * w.ps.length), 0, 1);   // a máquina vai acelerando
    b.spin = 1; Object.assign(b, launch(b, { x: (w.rnd() - .5) * 3, y: R, z: -2.1 - w.rnd() * .5 }, .75 * k, G)); assign(w, b, 0); w.fx.push({ k: 'feed', x: 0, y: 1.1, z: 4.9 });
    return;
  }
  const p = P(w, w.turnSlot), i = ins[p.slot];
  if (b.hit >= 0) {
    b.eta -= dt; const ev = move(b, b.eta < 0 ? dt * .3 : dt), t = b.eta + LAG; if (ev === 'bounce') { w.fx.push({ k: 'bounce', x: r2(b.x), z: r2(b.z), sp: 0 }); ping(p, 'tick'); }
    if (i.swing && !p.air && Math.abs(t) < WIN) shoot(w, p, b, i.swing, t / WIN, i.touch);
    else {
      if (i.swing && !p.cool) { p.sw = 1; p.cool = .3; p.air = .25; p.sx = r2(i.swing.x); p.sy = r2(i.swing.y); w.fx.push({ k: 'miss', slot: p.slot, x: r2(p.x), y: r2(p.y), z: r2(p.z), hit: 1 }); }
      if (t < -WIN) { b.hit = -1; b.done = .5; p.combo = 0; ping(p, 'bad'); w.fx.push({ k: 'gone', slot: p.slot }); }
    }
    return;
  }
  const ev = move(b, dt); b.done -= dt;
  if (ev === 'bounce' && b.z > 0) w.fx.push({ k: 'bounce', x: r2(b.x), z: r2(b.z), sp: b.spin });
  if (b.z > 0 && b.y < .75 && b.y > 0 && b.from >= 0) {
    let hit = -1; CUPS.forEach((c, k) => { if (w.cups[k] && Math.hypot(c[0] - b.x, c[1] - b.z) < .36) hit = k; });
    const gold = w.goldOn && Math.hypot(w.gold - b.x, 3.7 - b.z) < .42;
    if (hit >= 0 || gold) {
      p.combo = Math.min(p.got ? p.combo : p.combo + 1, 5); p.got++; p.best = Math.max(p.best, p.combo); const v = (gold ? 50 : CUPS[hit][2]) * p.combo; p.score += v; if (hit >= 0) w.cups[hit] = 0; ping(p, 'great');
      w.fx.push({ k: 'cup', i: gold ? 9 : hit, x: r2(b.x), y: .5, z: r2(b.z), v, c: p.combo, slot: p.slot }); b.vz *= .55; b.vy = 2.6; b.done = Math.min(b.done, .5);
      if (!w.cups.some(Boolean)) { p.score += 100; w.say = { t: 'LIMPOU A MESA!', s: p.name + ' ganha +100', slot: p.slot }; }
    }
  }
  if (b.done <= 0) {
    if (!p.got) p.combo = 0; w.balls = []; w.wait = .3;
    if (w.left <= 0) { const sc = {}; for (const q of w.ps) sc[q.slot] = q.score; w.pending = rank(sc, v => v + ' pontos'); w.wait = 1.2; }
  }
}
// ---------- CPU ----------
function bot(w, slot, skill) {
  const out = {}, p = P(w, slot), r = w.rnd; if (p.out) return out;
  if (w.state === 'serve' && !w.alvos) { if (w.server === slot && w.idle > 1.1) out.swing = { p: .2 + skill * .25 + r() * .25, x: wobble(r), y: pick([1, .3, -.9], r), tw: wobble(r) }; return out; }
  if (w.roda && p.runEnd && r() < [.01, .03, .06][skill]) { out.swing = { p: .5, x: 1, y: 0, tw: 0 }; return out; }
  for (const b of w.balls) {
    if (!b.live || b.hit !== slot) continue; let pl = p.plan;
    if (pl.id !== b.n) {
      pl = p.plan = { id: b.n, e: wobble(r) * [.33, .27, .22][skill] * (1 + w.rally * .025), skip: r() < [.13, .06, .03][skill] * (b.smash ? 3 : 1) * (1 + w.rally * .05) };
      let y = pick([1, 1, .2, .2, -1], r), x = (r() < .5 ? -1 : 1) * (.4 + r() * .6); if (b.spin === 2 && r() < [.45, .75, .92][skill]) y = 1;
      if (w.alvos) { y = r() < .5 ? .9 : .1; x = r() * 2 - 1; } const m = Math.hypot(x, y) || 1;
      pl.sw = { p: clamp(.2 + skill * .15 + r() * .4 + (b.hi ? .35 : 0), 0, 1), x: x / m, y: y / m, tw: wobble(r) * .6 };
    }
    if (!pl.skip && b.eta + LAG <= pl.e) { out.swing = pl.sw; pl.skip = true; break; }
  }
  return out;
}
const medal = w => { const v = w.ps[0].score, k = w.per; return v >= k * 62 ? 'OURO' : v >= k * 38 ? 'PRATA' : v >= k * 16 ? 'BRONZE' : ''; };
const text = (w, p) => (w.roda ? (p.out ? 'fora' : '♥'.repeat(Math.max(0, p.lives))) : w.alvos ? p.score + (p.combo > 1 ? '  ×' + p.combo : '') : w.points[p.side] + (w.state === 'serve' && w.server === p.slot ? ' · saque' : ''));
module.exports = {
  levels: [
    { id: 'classico', name: 'Clássico', short: 'Um contra um ou duplas. Vence quem abrir 2 pontos.', how: ['Balance o celular quando a bola chegar na sua raquete: o anel fecha na hora certa.', 'Para cima: bola rápida. Para baixo: bola que afunda. De lado: curva.', 'Bola alta? Bata forte e corte!'] },
    { id: 'roda', name: 'Roda', short: 'Bateu, correu! Quem erra perde uma vida.', how: ['Bata e o seu boneco corre para o outro lado da mesa.', 'Sacuda o celular para correr mais rápido.', 'Melhor com 3 ou 4: chame a CPU para completar.'] },
    { id: 'alvos', name: 'Alvos', short: 'Derrube os copos do outro lado. Dá para jogar só.', solo: true, how: ['A máquina manda a bola: rebata nos copos.', 'Golpe fraco cai perto; golpe forte vai para o fundo, que vale mais.', 'Acertos seguidos multiplicam os pontos. O pato dourado vale 50.'] },
    { id: 'maluca', name: 'Mesa maluca', short: 'A cada ponto, uma surpresa na mesa.', how: ['Rede que sobe, buracos, cogumelos e duas bolas.', 'Bola no buraco do outro lado é ponto seu.', 'O resto é igual ao Clássico.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Pontos para vencer', values: [5, 7, 11], def: 1 }, grip: 'racket', gripText: 'Segure o celular como o cabo de uma raquete, apontado para a TV. Golpes curtos bastam.', hz: 60,
  create, step, bot, CUPS, medal,
  turn: () => -1,   // o saque tem o próprio limite de tempo
  snapshot: w => ({
    lv: w.level, st: w.state, rally: w.rally, sv: w.state === 'serve' ? w.server : -1, sp: r2(w.speed), fin: finalTwo(w) ? 1 : 0,
    ps: w.ps.map(p => ({ id: p.slot, x: r2(p.x), y: r2(p.y), z: r2(p.z), side: p.side, sw: r2(p.sw), sx: p.sx, sy: p.sy, a: Math.round(p.a), out: p.out ? 1 : 0, mv: p.mv ? 1 : 0, run: r2(p.run) })),
    bs: w.balls.map(b => ({ id: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), on: b.on ? 1 : 0, sp: b.spin, hit: b.live ? b.hit : -1, eta: r2(b.eta), cx: r2(b.cx), cy: r2(b.cy), hi: b.hi ? 1 : 0, sm: b.smash ? 1 : 0, n: b.n })),
    net: r2(netAt(w, w.time)), tw: w.twist, holes: w.holes, mush: w.mush, cups: w.alvos ? w.cups.join('') : '', gold: r2(w.gold), left: w.alvos ? w.left : 0, who: w.alvos ? (w.turnSlot === undefined ? 0 : w.turnSlot) : -1, medal: w.alvos && w.ps.length < 2 ? medal(w) : '',
    txt: w.ps.map(p => text(w, p)),
  }),
  private: (w, slot) => {
    const p = P(w, slot); if (p.out) return { mode: 'idle', msg: 'Você saiu da roda. Torça pelos outros!', ev: p.ev };
    const serve = w.state === 'serve' && !w.alvos && w.server === slot, mine = w.balls.some(b => b.live && b.hit === slot), run = w.roda && p.runEnd;
    return { mode: 'swing', btn: serve ? 'Balance e saque' : mine ? 'Sua!' : run ? 'Corra! Sacuda' : 'Prepare', status: w.alvos || w.roda ? text(w, p) : w.points[p.side] + '  ×  ' + w.points[1 - p.side], msg: serve ? 'Um golpe já saca.' : '', tmsg: serve ? 'Um peteleco na tela já saca.' : '', ev: p.ev };
  },
};
