'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const sim = require('../games/tiro/sim');
const { REST } = require('../shared/motion/engine');
const DT = 1 / 60;
function rng(s) { return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const people = n => Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i, bot: false }));
const make = (level, n = 1, seed = 5, length = 1) => sim.create(people(n), { level, length, cpuLevel: 1, rnd: rng(seed) });
const on = o => Object.assign(REST(), { on: true }, o);
const at = (u, v, press = true, o) => on(Object.assign({ ax: u / 8, ay: v / 4.5, press }, o));
function run(w, secs, hand, stop) { const fx = []; for (let t = 0; t < secs / DT && !w.result; t++) { sim.step(w, w.ps.map((p, i) => hand(p, i, w)), DT); fx.push(...w.fx); w.fx = []; if (stop && stop(w)) break; } return fx; }
const rest = () => on();
const play = w => { run(w, 5, rest, q => q.st === 'play'); return w; };
// um só alvo parado, sem mais nada nascendo
function only(w, k, x, y, o) { const q = Object.assign({ id: 9000 + w.ids++, k, x, y, s: 1, a: 1, old: [], r: sim.KIND[k].r }, o); w.T = [q]; return q; }
// leva a mira até lá, espera assentar e dá um toque só
const aim = (w, u, v, who = 0, o) => run(w, .15, (p, i) => i === who ? at(u, v, false, o) : rest());
const tap = (w, u, v, who = 0, o) => run(w, DT * .5, (p, i) => i === who ? at(u, v, true, o) : rest()).concat(run(w, .2, (p, i) => i === who ? at(u, v, false, o) : rest()));
const shot = (w, u, v, who = 0, o) => aim(w, u, v, who, o).concat(tap(w, u, v, who, o));
const has = (fx, k) => fx.filter(f => f.k === k);

test('tiro: mira em cima e toque = ponto; longe do alvo não pontua; sensor e dedo dão o mesmo resultado', () => {
  for (const touch of [false, true]) { const w = play(make('parque')); only(w, 'pato', 2, 3); assert.equal(has(shot(w, 2, 3, 0, { touch }), 'hit').length, 1); assert.equal(w.ps[0].pts, 1); only(w, 'pato', 2, 3); assert.equal(has(shot(w, -1, 3, 0, { touch }), 'hit').length, 0); assert.equal(w.ps[0].pts, 1); }
});
test('tiro: a mira perdoa quem passa raspando e quem atira onde o alvo estava há 90 ms', () => {
  const w = play(make('parque')); only(w, 'pato', 0, 3); assert.equal(has(shot(w, .85, 3), 'hit').length, 1, 'raspando');
  aim(w, 1.9, 3); const q = only(w, 'prato', 3, 3, { old: Array.from({ length: 7 }, (_, i) => [3 - i * .12, 3]) }); assert.equal(has(tap(w, 1.9, 3), 'hit').length, 1, 'atraso'); assert.ok(q.dead);
});
test('tiro: ouro vale 5; gatinho tira 2 (nunca abaixo de zero) e só conta bem em cheio', () => {
  const w = play(make('parque')), p = w.ps[0]; only(w, 'ouro', 0, 3); shot(w, 0, 3); assert.equal(p.pts, 5); only(w, 'gato', 0, 3); assert.equal(has(shot(w, .6, 3), 'oops').length, 0); only(w, 'gato', 0, 3); assert.equal(has(shot(w, 0, 3), 'oops').length, 1); assert.equal(p.pts, 3);
  p.pts = 1; only(w, 'gato', 0, 3); shot(w, 0, 3); assert.equal(p.pts, 0);
});
test('tiro: alvo bom na frente do proibido ganha a preferência', () => { const w = play(make('faroeste')); only(w, 'vovo', 0, 1); w.T.push(Object.assign({}, w.T[0], { id: 9999, k: 'bandido', x: .5, r: .66 })); const fx = shot(w, .2, 1); assert.equal(has(fx, 'hit').length, 1); assert.equal(has(fx, 'oops').length, 0); });
test('tiro: 5 seguidos dobram, 10 triplicam e o erro zera a sequência', () => {
  const w = play(make('faroeste')), p = w.ps[0]; const add = () => { const b = p.pts; only(w, 'lata', 0, 3.5); shot(w, 0, 3.5); return p.pts - b; }, got = []; for (let i = 0; i < 10; i++) got.push(add());
  assert.deepEqual(got, [1, 1, 1, 1, 2, 2, 2, 2, 2, 3]); w.T = []; assert.equal(has(shot(w, 0, 3.9), 'break').length, 1); assert.equal(add(), 1);
});
test('tiro: pratos — longe vale mais, as rolhas acabam e quem limpa o céu ganha 3', () => {
  const w = play(make('pratos')), p = w.ps[0]; run(w, .1, rest); w.ups.forEach(u => { u.done = true; });
  for (const [s, n] of [[1, 1], [.7, 2], [.5, 3]]) { p.ammo = 3; const b = p.pts; only(w, 'disco', 0, 1, { s, age: 1, T: 3, x0: 0, x1: 0, h: 5, D: 20, z: 9 }); const fx = []; sim.step(w, [at(0, 1)], DT); fx.push(...w.fx); w.fx = []; assert.equal(p.pts - b, n, 's ' + s); run(w, .2, () => at(0, 1, false)); }
  p.ammo = 0; only(w, 'disco', 0, 1, { bird: true, vx: 0 }); const b = p.pts; assert.equal(has(shot(w, 0, 1), 'empty').length, 1); assert.equal(p.pts, b);
  w.wn = 2; p.got = 2; w.T = []; w.pause = 0; assert.equal(has(run(w, .1, rest), 'all').length, 1); assert.equal(p.pts, b + 3);
});
test('tiro: faroeste — bandido com o seu rosto molha você; se levar a rolha antes, não molha', () => {
  for (const save of [false, true]) { const w = play(make('faroeste', 2)); w.ps[1].pts = 5; w.spawnT = 99; only(w, 'bandido', 0, 1, { spot: 3, age: .5, T: 1.6, a: 1, tg: 1, f: 0 }); const fx = save ? shot(w, 0, 1, 1) : []; fx.push(...run(w, 1.5, rest)); assert.equal(has(fx, 'wet').length, save ? 0 : 1); assert.equal(w.ps[1].pts, save ? 7 : 4); assert.equal(w.ps[0].pts, 0); }
});
test('tiro: faroeste — o chefão aguenta vários tiros e o último vale 6', () => { const w = play(make('faroeste')); w.spawnT = 99; w.clock = 12; run(w, .1, rest); const q = w.boss; assert.ok(q && q.hp >= 5); let fx = []; for (let i = 0; i < 40 && !q.dead; i++) fx.push(...run(w, .2, (p, j) => at(q.x, q.y, true))); assert.ok(q.dead); assert.equal(has(fx, 'boom').length, 1); assert.equal(has(fx, 'hit').pop().n, 6); });
test('tiro: reflexo — primeiro ganha 3, segundo ganha 1; cedo trava; símbolo errado trava e tira 1', () => {
  const go = w => run(w, 6, rest, q => q.sig && q.sig.st === 'go'), okOf = w => w.T.find(q => q.ok), badOf = w => w.T.find(q => !q.ok);
  let w = play(make('reflexo', 2)); go(w); run(w, .3, rest); let q = okOf(w); shot(w, q.x, q.y, 1); shot(w, q.x, q.y, 0); assert.deepEqual(w.ps.map(p => p.pts), [1, 3]);
  w = play(make('reflexo', 2)); run(w, .1, rest); assert.equal(has(shot(w, 0, 0), 'early').length, 1); assert.ok(w.ps[0].lock > 0);
  w = play(make('reflexo', 2)); w.ps[0].pts = 4; go(w); run(w, .3, rest); q = badOf(w); assert.equal(has(shot(w, q.x, q.y), 'wrong').length, 1); assert.equal(w.ps[0].pts, 3); q = okOf(w); shot(w, q.x, q.y); assert.equal(w.ps[0].pts, 3, 'travado neste sinal');
});
test('tiro: ninguém mexe no celular e a partida acaba mesmo assim, empatada', () => { for (const lv of ['parque', 'pratos', 'faroeste', 'reflexo']) { const w = make(lv, 2); run(w, 200, () => REST()); assert.ok(w.result, lv); assert.equal(w.result.winners.length, 2, lv); assert.ok(JSON.stringify(sim.snapshot(w)).length < 2600); } });
