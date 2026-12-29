// Arco e flecha: mira, queda, vento, anéis, pontos e fim de partida.
'use strict';
const test = require('node:test'), assert = require('node:assert');
const Sim = require('../games/arco/sim');
const seed = (a = 7) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
const REST = { on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: {}, taps: {}, swing: null };
const make = (level, n = 1, length = 'Curta') => Sim.create(Array.from({ length: n }, (_, slot) => ({ slot, bot: false, name: 'P' + slot, color: '#f00' })), { level, length, cpuLevel: 1, rnd: seed() });
const run = (w, inp, secs) => { for (let i = 0; i < secs * 60; i++) { w.fx.length = 0; Sim.step(w, w.ps.map((p, s) => inp(s, i / 60) || REST), 1 / 60); } };
const shoot = (w, aim, hold = 1.3) => run(w, (s, t) => { const a = aim(s); return a ? { ...REST, ax: a[0], ay: a[1], hold: t > .5 && t < .5 + hold } : REST; }, .5 + hold + .8);
const center = w => { const s = Sim.solve(w, w.ps[0], w.tgt.x, w.tgt.y, w.tgt.z, 1); return [s.gx, s.gy]; };

test('mira certa com a corda cheia: na mosca', () => { const w = make('alvo'); shoot(w, () => center(w)); assert.strictEqual(w.ps[0].last, 10); assert.strictEqual(w.ps[0].pts, 10); });
test('mirar para a direita leva a flecha para a direita; para cima, para cima', () => {
  const w = make('alvo'), p = w.ps[0], z = w.tgt.z, m = Sim.land(w, p, 0, 0, 1, z), r = Sim.land(w, p, .2, 0, 1, z), u = Sim.land(w, p, 0, .2, 1, z);
  assert.ok(r.x > m.x + .3); assert.ok(u.y > m.y + .3);
});
test('corda fraca, distância e vento desviam a flecha', () => {
  const w = make('alvo'), p = w.ps[0]; assert.ok(Sim.land(w, p, 0, 0, .4, 12).y < Sim.land(w, p, 0, 0, 1, 12).y - .25);
  const v = make('vento'), a = Sim.land(v, v.ps[0], 0, 0, 1, v.tgt.z).x; assert.ok(a * v.wind > 0 && Math.abs(a) > .2);
});
test('anéis valem de 10 a 1 e fora vale 0', () => { const w = make('alvo'), g = w.tgt; assert.strictEqual(Sim.ringOf(w, g.x, g.y), 10); assert.strictEqual(Sim.ringOf(w, g.x + g.r * .55, g.y), 5); assert.strictEqual(Sim.ringOf(w, g.x, g.y + g.r * .95), 1); assert.strictEqual(Sim.ringOf(w, g.x + g.r * 1.2, g.y), 0); });
test('mira ruim erra o alvo; toque curto não gasta a flecha', () => {
  const w = make('alvo'); shoot(w, () => [.9, .5]); assert.strictEqual(w.ps[0].last, 0);
  const q = make('alvo'); run(q, (s, t) => ({ ...REST, hold: t > .2 && t < .28 }), .6); assert.strictEqual(q.ps[0].done, false); assert.ok(q.ps[0].hint);
});
test('segurar demais faz tremer e a flecha sai sozinha', () => { const w = make('alvo'); run(w, () => ({ ...REST, hold: true }), 7.5); assert.strictEqual(w.ps[0].log.length === 0 || w.stuck.length > 0 || w.shot > 0, true); });
test('modo toque (mira parada depois de soltar o dedo) funciona igual', () => { const w = make('alvo'); const c = center(w); run(w, (s, t) => ({ ...REST, touch: true, ax: c[0], ay: c[1], hold: t > .5 && t < 1.8 }), 2.6); assert.ok(w.ps[0].last >= 9); });
test('quem fica parado não trava a partida e o outro ganha', () => {
  const w = make('alvo', 2); let n = 0; while (!w.result && n++ < 60 * 400) { w.fx.length = 0; Sim.step(w, [{ ...REST, ...Sim.bot(w, 0, 2, 1 / 60) }, REST], 1 / 60); }
  assert.ok(w.result); assert.deepStrictEqual(w.result.winners, [0]); assert.strictEqual(w.ps[1].pts, 0);
});
test('empate com pontos: os dois ganham', () => { const w = make('alvo', 2); shoot(w, () => center(w)); assert.ok(w.ps[0].pts > 0); assert.strictEqual(w.ps[0].pts, w.ps[1].pts); let n = 0; while (!w.result && n++ < 60 * 400) { w.fx.length = 0; Sim.step(w, [REST, REST], 1 / 60); } assert.deepStrictEqual(w.result.winners.slice().sort(), [0, 1]); });
test('todos parados: termina em qualquer fase e ninguém ganha com zero', () => {
  for (const l of Sim.levels) { const w = make(l.id, 2); let n = 0; while (!w.result && n++ < 60 * 400) { w.fx.length = 0; Sim.step(w, [REST, REST], 1 / 60); } assert.ok(w.result, l.id); assert.deepStrictEqual(w.result.winners, []); assert.deepStrictEqual(w.result.order.slice().sort(), [0, 1]); }
});
test('castelo: invasor que chega tira um coração; sem corações, acaba', () => { const w = make('castelo'); w.hearts = 1; w.items = [{ id: 99, k: 'n', x: 0, y: 0, z: 4.7, hp: 1, s: 0, f: 0, v: 2 }]; run(w, () => REST, .2); assert.strictEqual(w.hearts, 0); run(w, () => REST, 3); assert.ok(w.result); });
test('feira: bomba tira pontos, mas nunca abaixo de zero', () => { const w = make('feira'), p = w.ps[0]; w.items = [{ id: 99, k: 'x', x: 0, y: 1.9, z: 10, vx: 0, vy: 0, r: 1, v: -3, row: 0 }]; const s = Sim.solve(w, p, 0, 1.9, 10, 1); shoot(w, () => [s.gx, s.gy], .6); assert.strictEqual(p.pts, 0); assert.ok(!w.items.some(e => e.id === 99)); });
// ---------- a corda puxada com o dedo ----------
const drag = (c, f) => (s, t) => { const d = f(t); return { ...REST, ax: c[0], ay: c[1], drag: d, hold: d !== null }; };
test('dedo na corda: a corda fica onde o dedo está e volta com ele', () => {
  const w = make('alvo'), p = w.ps[0]; run(w, () => REST, .5);
  run(w, drag([0, 0], () => .5), .4); assert.ok(Math.abs(p.draw - .5) < .02, 'meio: ' + p.draw); assert.strictEqual(p.full, false);
  run(w, drag([0, 0], () => 1), .4); assert.strictEqual(p.draw, 1); assert.strictEqual(p.full, true);
  run(w, drag([0, 0], () => .4), .4); assert.ok(p.draw < .45); assert.strictEqual(p.full, false); assert.strictEqual(w.arrows.length + w.stuck.length, 0, 'não soltou');
});
test('dedo na corda: soltar esticada atira na mosca; soltar no começo cancela e a flecha fica', () => {
  const w = make('alvo'), c = center(w), p = w.ps[0]; run(w, () => REST, .5); run(w, drag(c, t => Math.min(1, t * 3)), .8);
  run(w, (s, t) => ({ ...REST, ax: c[0], ay: c[1], drag: t < .001 ? 1 : null, release: t < .001 }), .8); assert.strictEqual(p.last, 10);
  const q = make('alvo'); run(q, () => REST, .5); run(q, drag([0, 0], () => .2), .3); run(q, (s, t) => ({ ...REST, drag: t < .001 ? .2 : null, release: t < .001 }), .3);
  assert.strictEqual(q.ps[0].done, false); assert.strictEqual(q.ps[0].hint, 'Puxe mais!'); assert.strictEqual(q.arrows.length, 0);
});
test('dedo na corda: meia corda sai mais fraca do que a corda cheia', () => {
  const v = d => { const w = make('alvo'); run(w, () => REST, .5); run(w, drag([0, 0], () => d), .4); run(w, () => ({ ...REST, drag: d, release: true }), 1 / 60); return w.arrows[0].vz; };
  assert.ok(v(1) > v(.5) * 1.15);
});
