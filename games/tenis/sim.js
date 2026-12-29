// Tênis: quadra 3D simples. x para a direita da TV, y para cima, z para longe da câmera.
// Lado 0 fica perto (z < 0), lado 1 longe. O boneco corre sozinho; a pessoa só decide QUANDO e COMO bater.
// A hora da batida manda na direção: cedo = a bola vai mais no sentido do golpe; tarde = para o outro lado.
'use strict';
const { clamp, r2, wobble, launch, rank } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const HALF = 11.9, NET = .95, G = 9.8, BASE = 11.2, WIN = .34, HIT_Y = .95;
const PTS = ['0', '15', '30', '40'];
const COURTS = { dura: { t: 1, b: .74 }, saibro: { t: 1.16, b: .82 }, grama: { t: .86, b: .62 }, parede: { t: 1, b: .76 } };

function create(entrants, o) {
  const wall = o.level === 'parede', doubles = !wall && entrants.length > 2;
  const w = {
    wall, court: COURTS[o.level] || COURTS.dura, level: o.level, W: doubles ? 5 : 4.1, target: o.length || 1, rnd: o.rnd, time: 0, fx: [], say: null, result: null,
    ps: entrants.map(e => ({ slot: e.slot, side: wall ? 0 : e.slot % 2, x: 0, z: 0, hx: 0, sw: 0, dir: 1, run: 0, lives: 3, hits: 0, name: e.name })),
    ball: { x: 0, y: 1, z: -BASE, vx: 0, vy: 0, vz: 0, on: false }, points: [0, 0], games: [0, 0], server: 0, state: 'serve', wait: 1.2, toss: 0, hitter: 0, from: 0, eta: 0, bounces: 0, rally: 0, best: 0, speed: 1, plan: {},
  };
  for (const side of [0, 1]) {
    const team = w.ps.filter(p => p.side === side);
    team.forEach((p, i) => { p.hx = wall ? (i - (team.length - 1) / 2) * 2.4 : team.length > 1 ? (i ? 2.4 : -2.4) : 0; p.x = p.hx; p.z = p.hz = side ? BASE : -BASE; });
  }
  prepare(w, 0);
  return w;
}
const P = (w, s) => w.ps[s];
function prepare(w, server) {
  w.state = 'serve'; w.wait = .9; w.toss = 0; w.server = server; w.hitter = server; w.bounces = 0; w.rally = 0; w.speed = 1; w.plan = {};
  for (const p of w.ps) { p.tx = p.hx; p.tz = p.hz; }
  const p = P(w, server); w.ball.on = false; w.ball.vx = w.ball.vy = w.ball.vz = 0;
  p.tx = w.wall ? 0 : (w.points[0] + w.points[1]) % 2 ? (p.side ? 1.6 : -1.6) : (p.side ? -1.6 : 1.6);
}
// Onde e quando a bola cruza a linha de quem vai rebater.
function forecast(w, p) {
  const b = Object.assign({}, w.ball), dt = 1 / 60; let t = 0;
  while (t < 5) {
    move(w, b, dt); t += dt;
    if ((p.side ? b.z >= p.hz - .2 : b.z <= p.hz + .2) && (!w.wall || b.vz < 0)) break;
  }
  return { t, x: b.x, y: b.y };
}
function move(w, b, dt) {
  b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  let ev = '';
  if (w.wall && b.vz > 0 && b.z > 6) { b.z = 6; b.vz *= -.92; b.vx *= .8; ev = 'wall'; }
  if (b.y < .06 && b.vy < 0) { b.y = .06; b.vy *= -w.court.b; b.vx *= .82; b.vz *= .82; ev = 'bounce'; }
  return ev;
}
// O golpe: força, direção (−1…1 na tela) e capricho (0…1) viram uma bola em curva até o ponto de queda.
function shoot(w, p, power, aim, good, lift) {
  const b = w.ball, s = p.side ? -1 : 1;
  b.on = true; b.y = clamp(b.y, .55, 2.6);
  if (w.toss) { b.y = 2.4; b.x = p.x + .3; b.z = p.z + s * .3; } else b.z = p.side ? Math.min(b.z, p.z + .3) : Math.max(b.z, p.z - .3);
  let T, to;
  if (w.wall) {
    T = clamp(1.05 - power * .35, .6, 1.2) / w.speed; to = { x: aim * 2.6, y: 1.4 + power * 1.2, z: 6 };
    if (good < .12) to.y = .4;
    Object.assign(b, launch(b, to, T, G)); w.speed = Math.min(1.7, w.speed + .035);
  } else {
    const deep = w.toss ? 4.6 + power * 1.4 : 6 + power * 3.4 + lift * 1.4;
    to = { x: clamp(aim, -1.35, 1.35) * (w.W - .7), y: .06, z: s * deep };
    if (w.toss) to.x = clamp(-Math.sign(p.x || 1) * 1.9 + aim * 1.5, -3.6, 3.6);
    T = (1.62 - power * .72 + lift * .4 + (1 - good) * .22) * w.court.t;
    if (good < .1 && w.rnd() < .5) { to.z = s * (HALF + 1.3); }              // pegou de raspão e forte: vai para fora
    let v;
    for (let i = 0; i < 24; i++) {   // sobe a curva até passar a rede
      v = launch(b, to, T, G); const tn = -b.z / v.vz, hn = b.y + v.vy * tn - .5 * G * tn * tn;
      if (hn > NET + .25) break; T += .06;
    }
    Object.assign(b, v);
  }
  p.sw = 1; p.hits++; w.rally++; w.best = Math.max(w.best, w.rally); w.bounces = 0; w.from = p.slot; w.toss = 0; w.state = 'rally';
  w.fx.push({ k: 'hit', slot: p.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), p: r2(power), good: r2(good) });
  p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k: good > .8 ? 'great' : good > .4 ? 'good' : 'hit' };
  // quem rebate a próxima
  let next;
  if (w.wall) { const alive = w.ps.filter(q => q.lives > 0); next = alive[(alive.indexOf(p) + 1) % alive.length] || p; }
  else {
    const rivals = w.ps.filter(q => q.side !== p.side); let fc = null;
    next = rivals[0]; let d = 1e9; for (const q of rivals) { fc = forecast(w, q); const m = Math.abs(fc.x - q.x); if (m < d) { d = m; next = q; } }
  }
  w.hitter = next.slot; const f = forecast(w, next); w.eta = f.t; w.cy = f.y;
  for (const q of w.ps) { q.tx = q.hx; q.tz = q.hz; }
  next.tx = f.x - .85 * (f.x < next.x - 1 ? -1 : 1); next.tz = next.hz; next.cx = f.x;
}
function lose(w, loserSide, why, loser) {
  if (w.state === 'dead') return;
  w.state = 'dead'; w.wait = 1.9;
  if (w.wall) {
    const p = P(w, loser); p.lives--; p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k: 'bad' };
    const alive = w.ps.filter(q => q.lives > 0); w.say = { t: p.lives ? 'PASSOU!' : 'FORA!', s: p.name + (p.lives ? ' · faltam ' + p.lives + (p.lives > 1 ? ' vidas' : ' vida') : ''), slot: p.slot };
    if (w.ps.length > 1 ? alive.length < 2 : !alive.length) {
      if (w.ps.length > 1) { const sc = {}; for (const q of w.ps) sc[q.slot] = q.lives * 1000 + q.hits; w.pending = rank(sc, (v, s) => P(w, s).hits + ' rebatidas'); }
      else w.pending = { order: [0], winners: [0], scores: { 0: P(w, 0).hits + ' rebatidas' } };
    }
    w.next = alive.length ? alive[(alive.indexOf(p) + 1) % alive.length].slot : 0; if (p.lives > 0 && alive.length > 1) w.next = alive[(alive.indexOf(p) + 1) % alive.length].slot;
    return;
  }
  const s = 1 - loserSide, o = loserSide; w.points[s]++;
  for (const p of w.ps) p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k: p.side === s ? 'good' : 'bad' };
  const first = w.ps.find(p => p.side === s); let over = false;
  if (w.points[s] > 3) {   // 40 a 40 é ponto de ouro: quem fizer leva
    w.points = [0, 0]; w.games[s]++; over = true; w.nextServe = true;
    if (w.games[s] >= w.target) {
      const win = w.ps.filter(p => p.side === s).map(p => p.slot), rest = w.ps.filter(p => p.side === o).map(p => p.slot), sc = {};
      for (const p of w.ps) sc[p.slot] = w.games[p.side] + ' × ' + w.games[1 - p.side];
      w.pending = { order: win.concat(rest), winners: win, scores: sc };
    }
  }
  const tx = over ? (w.pending ? 'FIM DE JOGO!' : 'GAME!') : w.points[0] === 3 && w.points[1] === 3 ? 'PONTO DE OURO' : PTS[w.points[0]] + ' A ' + PTS[w.points[1]];
  w.say = { t: tx, s: why, slot: first.slot };
  const cur = P(w, w.server);
  if (w.nextServe) { const q = w.ps.filter(p => p.side !== cur.side); w.next = q[(w.games[0] + w.games[1] >> 1) % q.length].slot; w.nextServe = false; } else w.next = w.server;
}
function step(w, ins, dt) {
  w.time += dt; const b = w.ball;
  for (const p of w.ps) {
    if (w.wall && p.lives <= 0) { p.tz = -BASE - 3; p.tx = p.hx * 1.6; }
    const dx = p.tx - p.x, dz = p.tz - p.z, v = 6.8 * dt, d = Math.hypot(dx, dz);
    if (d > .03) { const k = Math.min(1, v / d); p.x += dx * k; p.z += dz * k; p.run += d > .2 ? 11 * dt : 0; p.mv = d > .2; } else p.mv = false;
    p.sw = Math.max(0, p.sw - dt * 3);
    const i = ins[p.slot]; if (i.swing && Math.abs(i.swing.x) > .25) p.dir = i.swing.x > 0 ? 1 : -1;
  }
  if (w.state === 'dead') {
    if (b.on) move(w, b, dt);
    w.wait -= dt; if (w.wait <= 0) { if (w.pending) { w.result = w.pending; return; } prepare(w, w.next); }
    return;
  }
  const h = P(w, w.hitter), i = ins[w.hitter];
  if (w.state === 'serve') {
    w.wait -= dt; const s = h.side ? -1 : 1;
    if (!w.toss) {
      b.x = h.x + .35; b.y = 1; b.z = h.z + s * .3;
      if (w.wait <= 0 && (i.press || i.swing)) { w.toss = 1e-4; w.fx.push({ k: 'toss', slot: h.slot }); }
    } else {
      w.toss += dt; const t = w.toss; b.x = h.x + .35; b.y = 1 + 5.4 * t - 4.6 * t * t; b.z = h.z + s * .3;
      // auge em ~0,6 s; a janela boa vai de 0,45 a 0,95
      if (i.swing && t > .32) { h.dir = 1; const good = clamp(1 - Math.abs(t - .62 - LAG) / .45, .15, 1); shoot(w, h, clamp(i.swing.p * (.55 + .45 * good), .15, 1), clamp(i.swing.tw * .6 + (i.touch ? i.swing.x * .8 : 0), -1, 1), good, 0); }
      else if (t > 1.25) { w.toss = 0; w.wait = .3; }   // deixou cair: joga de novo
    }
    return;
  }
  // bola em jogo
  w.eta -= dt;
  const pz = b.z, ev = move(w, b, dt);
  if (ev === 'wall') w.fx.push({ k: 'wall', x: r2(b.x), y: r2(b.y), z: r2(b.z) });
  if (!w.wall && pz * b.z < 0 && b.y < NET) { b.vz *= -.12; b.vx *= .2; b.z = pz; lose(w, P(w, w.from).side, 'Na rede!', w.from); w.fx.push({ k: 'net', x: r2(b.x), y: r2(b.y), z: 0 }); return; }
  if (ev === 'bounce') {
    w.bounces++; w.fx.push({ k: 'bounce', x: r2(b.x), z: r2(b.z) });
    if (!w.wall && w.bounces === 1 && (Math.abs(b.x) > w.W + .06 || Math.abs(b.z) > HALF + .06)) { lose(w, P(w, w.from).side, 'Bola fora!', w.from); return; }
  }
  const t = w.eta + LAG;   // > 0: ainda é cedo; < 0: já passou
  if (i.swing) {
    if (Math.abs(t) < WIN) {
      if (Math.abs(b.x - h.x) > 2.1 && !i.touch) { h.sw = 1; w.fx.push({ k: 'miss', slot: h.slot }); }
      else {
        const e = t / WIN, sx = Math.abs(i.swing.x) < .3 ? 0 : Math.sign(i.swing.x), good = clamp(1.15 - Math.abs(e), 0, 1);
        const aim = i.touch ? i.swing.x * .85 : sx * e * 1.15 + i.swing.tw * .25 + wobble(w.rnd) * .12;
        shoot(w, h, clamp(.2 + i.swing.p * .8 * (.6 + .4 * good), 0, 1), aim, good, i.swing.y > .75 ? .7 : 0); return;
      }
    } else if (h.sw < .4) { h.sw = 1; w.fx.push({ k: 'miss', slot: h.slot }); }
  }
  for (const p of w.ps) if (p.slot !== w.hitter && ins[p.slot].swing && p.sw < .4) p.sw = 1;
  if (t < -WIN || (w.bounces > 1 && w.eta < -.1)) lose(w, h.side, w.wall ? '' : w.rally < 2 ? 'Ace!' : 'Que bola!', h.slot);
}
function bot(w, slot, skill) {
  const out = {}; if (w.hitter !== slot || w.state === 'dead') return out;
  const pl = w.plan, r = w.rnd;
  if (w.state === 'serve') {
    if (!w.toss) { if (w.wait < -.5) out.press = true; } else if (w.toss > .7) out.swing = { p: .35 + skill * .22 + r() * .15, x: 1, y: 0, tw: wobble(r) * .8 };
    return out;
  }
  if (pl.id !== w.rally) { pl.id = w.rally; pl.e = wobble(r) * [.34, .27, .2][skill]; pl.skip = r() < [.16, .07, .025][skill] * (1 + w.rally * .12); pl.x = r() < .5 ? -1 : 1; pl.p = .25 + skill * .2 + r() * .25; }
  if (!pl.skip && w.eta + LAG <= pl.e) { out.swing = { p: pl.p, x: pl.x, y: r() < .1 ? .9 : .1, tw: wobble(r) * .7 }; pl.skip = true; }
  return out;
}
const sideText = (w, s) => PTS[Math.min(3, w.points[s])] + (w.games[s] ? ' ' + '●'.repeat(w.games[s]) : '');
module.exports = {
  levels: [
    { id: 'dura', name: 'Quadra rápida', short: 'A quadra clássica, bola na medida.', how: ['Saque: toque para subir a bola e balance quando ela estiver no alto.', 'Balance quando a bola chegar perto do seu boneco.', 'Bateu cedo cruza; bateu tarde manda para o outro lado. Golpe forte = bola rápida.'] },
    { id: 'saibro', name: 'Saibro', short: 'Bola lenta e alta. Boa para começar.', how: ['A bola quica alto e chega devagar: dá tempo de caprichar.', 'Golpe de baixo para cima faz um balão.', 'No 40 a 40 vale o ponto de ouro.'] },
    { id: 'grama', name: 'Grama', short: 'Bola rápida e baixa. Reflexo puro.', how: ['Tudo é mais rápido: prepare o braço antes.', 'Saque forte vale ouro aqui.', 'No 40 a 40 vale o ponto de ouro.'] },
    { id: 'parede', name: 'Paredão', short: 'Contra a parede, cada vez mais rápido. 3 vidas.', solo: true, how: ['Um bate, o próximo rebate. Cada erro custa uma vida.', 'A bola acelera a cada batida.', 'Sozinho, tente bater seu recorde de rebatidas.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Games para vencer', values: [1, 2, 3], def: 1 }, grip: 'racket', gripText: 'Segure o celular firme, como o cabo de uma raquete. Aponte para a TV.', hz: 60,
  create, step, bot,
  turn: w => (w.state === 'serve' && !w.toss ? w.server : -1),
  snapshot: w => ({
    ps: w.ps.map(p => ({ id: p.slot, x: r2(p.x), z: r2(p.z), side: p.side, sw: r2(p.sw), dir: p.dir, mv: p.mv ? 1 : 0, run: r2(p.run), out: w.wall && p.lives <= 0 ? 1 : 0 })),
    ball: { x: r2(w.ball.x), y: r2(w.ball.y), z: r2(w.ball.z), on: w.ball.on || w.toss || w.state === 'serve' ? 1 : 0 },
    st: w.state, hit: w.hitter, eta: r2(w.eta), wall: w.wall ? 1 : 0, lv: w.level, W: w.W, server: w.server, toss: w.toss ? 1 : 0,
    txt: w.ps.map(p => (w.wall ? (p.lives > 0 ? '♥'.repeat(p.lives) + ' ' + p.hits : 'fora · ' + p.hits) : sideText(w, p.side))), rally: w.rally,
  }),
  private: (w, slot) => {
    const p = P(w, slot), mine = w.hitter === slot, serve = w.state === 'serve' && w.server === slot;
    if (w.wall && p.lives <= 0) return { mode: 'idle', msg: 'Você saiu. Torça pelos outros!', ev: p.ev };
    return { mode: 'swing', btn: serve ? (w.toss ? 'Bata!' : 'Toque p/ sacar') : mine && w.state === 'rally' ? 'Sua!' : 'Prepare', status: w.wall ? 'Vidas: ' + p.lives : sideText(w, p.side) + '  ×  ' + sideText(w, 1 - p.side), tmsg: serve && !w.toss ? 'Toque para subir a bola. Depois passe o dedo.' : '', msg: serve && !w.toss ? 'Toque para subir a bola, depois balance.' : '', ev: p.ev };
  },
};
