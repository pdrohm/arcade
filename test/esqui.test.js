'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sim = require('../games/esqui/sim');
const { REST } = require('../shared/motion/engine');
const DT = 1 / 60;
function rng(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const people = (n, bot) => Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i, bot: !!bot }));
const make = (level, n = 1, seed = 5, length = 1, cpuLevel = 1) => sim.create(people(n), { level, length, cpuLevel, rnd: rng(seed) });
const on = o => Object.assign(REST(), { on: true }, o);
// anda até f devolver verdade (ou acabar o tempo); hand(p, i, w) devolve a entrada de cada um
function run(w, secs, hand, stop) { const fx = []; for (let t = 0; t < secs / DT && !w.result; t++) { sim.step(w, w.ps.map((p, i) => hand(p, i, w)), DT); fx.push(...w.fx); w.fx = []; if (stop && stop(w)) break; } return fx; }
const until = (w, f) => run(w, 60, () => on(), f);
// pessoa que segue as portas com 90 ms de atraso e mão um pouco dura
function follower(k = 9) { const q = []; return (p, i, w) => { const g = w.obs.find(o => o[0] === 'g' && o[2] > p.z + 1); q.push(g ? Math.max(-32, Math.min(32, (g[1] - p.x) * k)) : 0); return on({ roll: q.length > 6 ? q.shift() : 0, pitch: -4 }); }; }

test('esqui: inclinar para a direita vai para a direita; para a esquerda, esquerda (giroscópio e dedo)', () => {
  for (const touch of [false, true]) for (const s of [1, -1]) { const w = make('slalom'); w.obs = []; run(w, 3, () => on({ roll: 20 * s, touch })); assert.ok(w.ps[0].x * s > 3, 'touch ' + touch + ' x ' + w.ps[0].x); }
});
test('esqui: ponta para a frente acelera e para trás freia; no dedo, arrastar para cima acelera', () => {
  const v = o => { const w = make('slalom'); w.obs = []; w.a = [0, 0, 0, 0, 0]; run(w, 6, () => on(o)); return w.ps[0].v; };
  assert.ok(v({ pitch: -20 }) > v({}) + 3); assert.ok(v({ pitch: 20 }) < v({}) - 5); assert.ok(v({ pitch: 25, touch: true }) > v({}) + 3);
});
test('esqui: slalom — porta certa dá ritmo; porta perdida custa 3 segundos', () => {
  const w = make('slalom'), fx = run(w, 200, follower()), n = w.obs.filter(o => o[0] === 'g').length;
  assert.ok(fx.filter(f => f.k === 'gate').length > n * .8, 'iniciante acerta a maioria'); const p = w.ps[0]; assert.equal(p.pen, 3 * fx.filter(f => f.k === 'miss').length); assert.ok(w.result);
  const idle = make('slalom'); run(idle, 200, () => on({ roll: 32 })); assert.ok(idle.ps[0].total > w.ps[0].total + 20, 'reto na borda perde muito tempo');
});
test('esqui: iniciante ganha da CPU fácil e perde da difícil quase sempre', () => {
  const wins = skill => { let n = 0; for (let s = 1; s <= 6; s++) { const w = make('slalom', 2, s * 77, 1, skill), h = follower(); w.ps[1].cpu = true; run(w, 200, (p, i) => (i ? on(sim.bot(w, 1, skill, DT)) : h(p, i, w))); if (w.result.winners[0] === 0) n++; } return n; };
  const a = wins(0), b = wins(2); assert.ok(a >= 4, 'fácil: ' + a); assert.ok(b <= 2, 'difícil: ' + b);
});
test('esqui: pedra derruba; o tombo passa e a pessoa volta a descer sozinha', () => {
  const w = make('corrida'); w.a = [0, 0, 0, 0, 0]; w.obs = [['r', 0, 60]]; const fx = run(w, 14, () => on());
  assert.ok(fx.some(f => f.k === 'fall')); assert.equal(w.ps[0].fall, 0); assert.ok(w.ps[0].v > 15);
});
test('esqui: tronco derruba quem não pula; golpe para cima ou toque passa por cima', () => {
  const go = act => { const w = make('corrida'); w.a = [0, 0, 0, 0, 0]; w.obs = [['l', 0, 80]]; let done = false; return run(w, 7, p => { const o = on(); if (!done && act && p.z > 74.5) { done = true; Object.assign(o, act); } return o; }); };
  assert.ok(go(null).some(f => f.k === 'fall')); assert.ok(go({ swing: { p: .3, x: 0, y: 1, tw: 0 } }).some(f => f.k === 'over')); assert.ok(go({ press: true, hold: true }).some(f => f.k === 'over'));
});
test('esqui: manobras — golpe no ar soma pontos; golpe tarde demais dá tombo; combinar vale mais', () => {
  const jump = times => { const w = make('manobras'); w.a = [0, 0, 0, 0, 0]; w.obs = [['k', 0, 70]]; let at = null, n = 0; run(w, 9, p => { const o = on(); if (p.air && at === null) at = w.time; if (at !== null && n < times.length && w.time - at > times[n]) { o.swing = { p: .7, x: n % 2 ? 1 : 0, y: n % 2 ? 0 : 1, tw: 0 }; n++; } return o; }); return w.ps[0].pts; };
  const none = jump([]), one = jump([.35]), two = jump([.3, .8]), late = jump([1.3]); assert.ok(one >= 100 && none < 50, none + ' ' + one); assert.ok(two > one * 1.8, one + ' ' + two); assert.equal(late, 0);
});
test('esqui: impulso na ponta da rampa voa mais alto, mesmo com o atraso do celular', () => {
  const top = when => { const w = make('manobras'); w.a = [0, 0, 0, 0, 0]; w.obs = [['k', 0, 70]]; let m = 0, d = false; run(w, 9, p => { m = Math.max(m, p.y); const o = on(); if (when && !d && p.z > when) { d = true; o.swing = { p: .8, x: 0, y: 1, tw: 0 }; } return o; }); return m; };
  assert.ok(top(78) > top(0) + 1.2); assert.ok(top(81.6) > top(0) + .8, 'um pouco tarde ainda vale');
});
test('esqui: avalanche — parado é engolido, o último de pé vence', () => {
  const w = make('avalanche', 2, 3); w.obs = []; const h = p => on({ pitch: p.slot ? -20 : 20 }); run(w, 200, h); assert.deepEqual(w.result.winners, [1]); assert.equal(w.ps[0].out, true);
});
test('esqui: quem chega primeiro na corrida leva 10; gente sem sinal não trava a partida', () => {
  const w = make('corrida', 3, 9); w.obs = []; run(w, 200, p => (p.slot === 2 ? REST() : on({ pitch: p.slot ? 0 : -20 })));
  assert.ok(w.result, 'terminou'); assert.equal(w.ps[0].total, 10); assert.deepEqual(w.result.winners, [0]); assert.equal(w.result.order[2], 2);
});
