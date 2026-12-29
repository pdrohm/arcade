'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Sim = require('../games/boliche/sim'), { REST } = require('../shared/motion/engine');
const DT = 1 / 60, seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const make = (n = 1, level = 'classico', length = 3, seed = 7) => Sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot: false, name: 'P' + i })), { level, length, cpuLevel: 1, rnd: seq(seed) });
const go = (w, o, n = 1) => { for (let k = 0; k < n; k++) { const ins = w.ps.map(() => Object.assign(REST(), { on: true })); Object.assign(ins[w.cur], o); Sim.step(w, ins, DT); } };
const settle = w => { for (let k = 0; k < 900 && (w.st === 'roll' || w.st === 'show'); k++) go(w, {}); };
// gesto de gente: segura, leva para trás, solta com um balanço
function swing(w, s, o = {}) { go(w, { ...o, press: true, hold: true }); for (let k = 0; k < 30; k++) go(w, { ...o, hold: true, pull: k * 3 }); go(w, { ...o, release: true, swing: { p: .5, x: 0, y: 1, tw: 0, ...s } }); }
const first = (w, s, o) => { swing(w, s, o); while (w.st === 'roll') go(w, {}); return w.ps[0].fr[0][0]; };

test('placar oficial: strike, spare e última rodada com bônus', () => {
  const perfect = [...Array(9).fill([10]), [10, 10, 10]]; assert.equal(Sim.totals(perfect, 10).at(-1), 300); assert.equal(Sim.running(perfect, 10), 300);
  assert.deepEqual(Sim.totals([[7, 3], [4, 2], [10, 5, 5]], 3), [14, 20, 40]); assert.deepEqual(Sim.totals([[10], [10], []], 3), [null, null, null]);
  assert.equal(Sim.running([[7, 3], [4, 2], [10, 5, 5]], 3), 40); assert.equal(Sim.totals(Array(10).fill([5, 5]).map((r, i) => (i === 9 ? [5, 5, 5] : r)), 10).at(-1), 150);
  assert.equal(Sim.marks([10], false), 'X'); assert.equal(Sim.marks([7, 3], false), '7/'); assert.equal(Sim.marks([0, 4], false), '-4'); assert.equal(Sim.marks([10, 10, 10], true), 'XXX');
});
test('quem só balança reto na primeira vez já derruba bastante; no bolsão sai strike', () => {
  let sum = 0, st = 0; for (let s = 1; s <= 20; s++) sum += first(make(1, 'classico', 3, s * 99), {}); assert.ok(sum / 20 > 6.5, 'média ' + sum / 20);
  for (let s = 1; s <= 20; s++) { const w = make(1, 'classico', 3, s * 77); w.pos = .18; w.ps[0].yaw0 = -.18 * 17; st += first(w, {}) === 10; } assert.ok(st >= 9, 'strikes ' + st);
});
test('mira para o canto errado cai na canaleta', () => { const w = make(); w.stage = 'ang'; w.ang = 1; w.y0 = 0; w.v0 = 1; assert.equal(first(w, {}), 0); });
test('direção certa: apontar e torcer para a direita vai para a direita', () => {
  const w = make(); go(w, { yaw: 10 }, 40); assert.ok(w.pos > .4);
  const a = make(), b = make(); swing(a, { tw: .6 }); swing(b, { tw: -.6 }); go(a, {}, 50); go(b, {}, 50); assert.ok(a.ball.x > .03 && b.ball.x < -.03);
});
test('gesto fraco ainda joga; toque rápido troca lugar e mira', () => {
  const w = make(); swing(w, { p: .1 }); assert.equal(w.st, 'roll'); assert.ok(w.ball.vz > 4);
  const v = make(); go(v, { press: true, hold: true }); go(v, { hold: true }, 5); go(v, { release: true }); go(v, {}, 15); assert.equal(v.stage, 'ang'); assert.equal(v.st, 'aim');
});
test('modo toque: arrasta, trava, mira, trava e joga', () => {
  const w = make(), T = { touch: true }, tap = o => { go(w, { ...T, ...o, press: true, hold: true }); go(w, { ...T, ...o, hold: true }, 3); go(w, { ...T, ...o, release: true }); go(w, { ...T, ...o }, 14); };
  go(w, { ...T, ax: .5 }, 30); assert.ok(w.pos > .3); assert.equal(Sim.private(w, 0).mode, 'point'); tap({ ax: .5 }); assert.equal(w.stage, 'ang'); tap({ ax: .5 }); assert.equal(w.stage, 'go'); assert.equal(Sim.private(w, 0).mode, 'throw');
  go(w, { ...T, press: true, hold: true }); go(w, { ...T, hold: true }, 10); go(w, { ...T, release: true, swing: { p: .6, x: 0, y: 1, tw: 0 } }); assert.equal(w.st, 'roll');
});
test('vez passa depois do quadro; todos jogam o mesmo número de quadros', () => {
  const w = make(3, 'maluco'); const order = []; for (let k = 0; k < 15; k++) { order.push(w.cur); swing(w, {}); settle(w); } assert.deepEqual(order.slice(0, 6), [0, 1, 2, 0, 1, 2]);
  for (let k = 0; k < 300 && !w.result; k++) go(w, {}); assert.ok(w.result); assert.equal(w.result.order.length, 3); const best = Math.max(...w.ps.map(p => p.tot)); assert.deepEqual([...w.result.winners].sort(), w.ps.filter(p => p.tot === best).map(p => p.slot));
});
test('obstáculos: não tem canaleta e a bola sempre sai da pista', () => {
  for (let f = 0; f < 5; f++) { const w = make(1, 'obst', 5, 40 + f); w.f = f; w.pos = .9; w.stage = 'ang'; swing(w, { p: .1 + f * .2 }); let k = 0; while (w.st === 'roll' && k++ < 1200) go(w, {}); assert.ok(k < 1200, 'travou no quadro ' + f); assert.equal(w.ball.gut, 0); }
});
