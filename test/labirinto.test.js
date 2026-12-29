'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sim = require('../games/labirinto/sim');
const { REST } = require('../shared/motion/engine');
const DT = 1 / 60;
function rng(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const people = n => Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i, bot: false }));
const make = (level, n = 1, seed = 5, length = 1) => sim.create(people(n), { level, length, cpuLevel: 1, rnd: rng(seed) });
const on = o => Object.assign(REST(), { on: true }, o);
function run(w, secs, hand, stop) { const fx = []; for (let t = 0; t < secs / DT && !w.result; t++) { sim.step(w, w.ps.map((p, i) => hand(p, i, w)), DT); fx.push(...w.fx); w.fx = []; if (stop && stop(w)) break; } return fx; }
const playing = w => { run(w, 5, () => on(), q => q.st === 'run'); return w; };
// tabuleiro vazio para testar a física: só as bordas
function open(w) { const b = w.b, W = b.w, H = b.h; b.walls = [[-.1, -.1, .07, H + .1], [W - .07, -.1, W + .1, H + .1], [-.1, -.1, W + .1, .07], [-.1, H - .07, W + .1, H + .1]]; b.holes = []; b.zones = []; b.movers = []; w.stars = []; return w; }

test('labirinto: a bola rola para o lado inclinado, no giroscópio e no dedo', () => {
  for (const touch of [false, true]) for (const [roll, pitch, k, s] of [[12, 0, 'x', 1], [-12, 0, 'x', -1], [0, touch ? 12 : -12, 'y', 1], [0, touch ? -12 : 12, 'y', -1]]) {
    const w = open(playing(make('corrida'))), p = w.ps[0]; p.x = 4; p.y = 3; run(w, .7, () => on({ roll, pitch, touch })); assert.ok((p[k] - (k === 'x' ? 4 : 3)) * s > .3, [touch, roll, pitch, p.x, p.y].join(' '));
  }
});
test('labirinto: parada na mesa a bola fica quieta; mais inclinação = mais velocidade; a parede segura', () => {
  const go = (roll, t) => { const w = open(playing(make('corrida'))), p = w.ps[0]; p.x = 2; p.y = 3; run(w, t, () => on({ roll })); return p; };
  assert.ok(Math.abs(go(.8, 2).x - 2) < .01); assert.ok(go(20, .8).x - 2 > (go(8, .8).x - 2) * 1.8); const p = go(22, 8); assert.ok(p.x < 11 - .07 - sim.BR + .02 && p.x > 10, 'x ' + p.x);
});
test('labirinto: todo tabuleiro gerado tem caminho seguro da largada à saída, às bandeiras e aos cristais', () => {
  for (const [level, ns] of [['corrida', [1, 2, 3, 4]], ['equilibrio', [1]], ['movel', [1]]]) for (const n of ns) for (let s = 1; s <= 8; s++) {
    const w = make(level, n, s * 131), b = w.b, ok = (x, y) => b.D[sim.node(b, x, y)] < 1e5; assert.ok(ok(b.start[0], b.start[1]), level + ' ' + n + ' ' + s); for (const c of b.cps.concat(b.gems)) assert.ok(ok(c[0], c[1]), level + ' ponto ' + c);
    for (const h of b.holes) for (const c of b.cps.concat([b.start, b.goal])) assert.ok(Math.hypot(h[0] - c[0], h[1] - c[1]) > h[2] + .05, 'a bola nunca volta em cima de um buraco');
  }
});
test('labirinto: buraco engole, custa tempo e a bola volta para a última bandeirinha', () => {
  const w = open(playing(make('corrida'))), p = w.ps[0], cp = w.b.cps[0]; p.x = cp[0]; p.y = cp[1]; run(w, .1, () => on()); assert.equal(p.cp, 1);
  w.b.holes = [[5, 3, .3]]; p.x = 5; p.y = 3.1; const fx = run(w, .1, () => on()); assert.ok(fx.some(f => f.k === 'fall') && p.sink > 1); run(w, 1.3, () => on()); assert.deepEqual([p.x, p.y], cp);
});
test('labirinto: quem usa a parede como guia passa pelo buraco de lado', () => {
  const w = open(playing(make('corrida'))), p = w.ps[0]; w.b.walls.push([3, 1.93, 6, 2.07], [3, 2.93, 6, 3.07]); w.b.holes = [[4.5, 2.27, .2]]; p.x = 3.3; p.y = 2.5;
  const fx = run(w, 3, () => on({ roll: 9, pitch: -7 }), q => q.ps[0].x > 5.5); assert.ok(p.x > 5.5 && !fx.some(f => f.k === 'fall'));
});
test('labirinto: corrida — ordem de chegada dá 10, 7…; quem fica parado não trava a partida', () => {
  const w = make('corrida', 2); w.ps[0].cpu = true; run(w, 200, (p, i) => (i ? on() : on(sim.bot(w, 0, 1, DT)))); assert.ok(w.result); assert.deepEqual(w.result.winners, [0]); assert.deepEqual([w.ps[0].total, w.ps[1].total], [10, 7]); assert.ok(w.time < 90, 't ' + w.time);
});
test('labirinto: coleta — estrela soma, queda tira 1 e quem empurrou ganha 2', () => {
  const w = open(playing(make('coleta', 2))), [a, b] = w.ps; w.b.holes = [[6, 3, .4]]; w.stars = [{ id: 99, x: 4, y: 3, g: 0 }]; a.x = 3.9; a.y = 3; b.x = 5.3; b.y = 3; b.pts = 3; run(w, .05, () => on()); assert.equal(a.pts, 1);
  w.stars = []; const fx = run(w, 1.5, (p, i) => on(i ? {} : { roll: 18, press: Math.abs(p.x - 4) < .06 }), q => q.ps[1].sink > 0); assert.ok(fx.some(f => f.k === 'ko')); assert.equal(b.pts, 2); assert.ok(a.pts >= 3);
});
test('labirinto: equilíbrio — a bola segue a média; celular parado quase não atrapalha; todos vencem juntos', () => {
  const go = hands => { const w = open(playing(make('equilibrio', hands.length))), b = w.balls[0]; b.x = 4; b.y = 3; w.b.gems = []; run(w, .6, (p, i) => on({ roll: hands[i] })); return b.x - 4; };
  assert.ok(Math.abs(go([12, -12])) < .02); assert.ok(go([12, 12]) > .3); assert.ok(go([12, 0]) > go([12, 12]) * .7);
  const w = make('equilibrio', 3, 9); run(w, 200, (p, i) => on(sim.bot(w, i, 1, DT))); assert.deepEqual(w.result.winners, [0, 1, 2]); assert.ok(w.stars3 >= 1);
});
test('labirinto: pistão nunca prende a bola dentro da parede', () => {
  const w = make('movel', 4, 3); playing(w); for (let t = 0; t < 40 / DT && w.st === 'run'; t++) { sim.step(w, w.ps.map((p, i) => on({ roll: Math.sin(t / 40 + i) * 22, pitch: Math.cos(t / 27 + i) * 22 })), DT); w.fx = []; for (const p of w.ps) assert.ok(Number.isFinite(p.x) && p.x >= .2 && p.x <= 13.8 && p.y >= .2 && p.y <= 6.8); }
});
