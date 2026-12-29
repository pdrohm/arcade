'use strict';
const test = require('node:test');
const assert = require('node:assert');
const sim = require('../games/basquete/sim');

const rest = o => Object.assign({ on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: {}, taps: [], swing: null }, o);
const rng = (s = 7) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const make = (level, n, length = 'Curta', bot = false) => sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot, name: 'P' + i, color: '#fff' })), { level, length, cpuLevel: 1, rnd: rng() });
const run = (w, sec, f) => { for (let k = 0; k < sec * 60 && !w.result; k++) sim.step(w, w.ps.map(p => rest(f && f(p.slot, k))), 1 / 60); };
const swing = (p, x = 0) => ({ swing: { p, x, y: 1, tw: 0 } });
const need = (w, i = 0) => sim.snapshot(w).hp[i].s;
// um arremesso só, do jogador s; devolve os efeitos
function shot(w, s, g) { const fx = []; run(w, 2.9, (q, k) => { fx.push(...w.fx.splice(0)); return q === s && k === 0 ? g : null; }); fx.push(...w.fx.splice(0)); return fx; }
const start = (w, dare, z) => { w.dare = dare; w.hoops[0].z = z; w.hoops[0].a = 0; w.st = 'aim'; w.t = 0; };

test('força certa dá chuá; fraco demais e forte demais erram', () => {
  let w = make('maquina', 1); const s = need(w), good = shot(w, 0, swing(s));
  assert.ok(good.some(f => f.k === 'in' && f.clean)); assert.strictEqual(w.ps[0].pts, 3);
  for (const p of [s - .2, 1]) { w = make('maquina', 1); const bad = shot(w, 0, swing(p)); assert.ok(!bad.some(f => f.k === 'in'), 'força ' + p); assert.ok(bad.some(f => f.k === 'miss')); }
});
test('um pouco fora do ideal ainda cai (dá para jogar de primeira)', () => {
  let n = 0; for (let i = -6; i <= 8; i += 2) { const w = make('maquina', 1); if (shot(w, 0, swing(need(w) + i / 100)).some(f => f.k === 'in')) n++; } assert.ok(n >= 7, n + ' de 8');
});
test('apontar muito para o lado manda a bola para aquele lado', () => {
  for (const sg of [-1, 1]) { const w = make('maquina', 1); w.ps[0].x = 0; run(w, .5, () => ({ yaw: sg * 24 })); run(w, 1 / 60, () => ({ yaw: sg * 24, ...swing(need(w)) })); assert.ok(w.balls[0].vx * sg > .4); assert.ok(!shot(w, 0, {}).some(f => f.k === 'in')); }
});
test('três seguidas pegam fogo e valem o dobro; errar apaga', () => {
  const w = make('maquina', 1), s = need(w); for (let i = 0; i < 3; i++) shot(w, 0, swing(s)); assert.strictEqual(w.ps[0].pts, 9); assert.match(w.say.t, /FOGO/);
  shot(w, 0, swing(s)); assert.strictEqual(w.ps[0].pts, 15); shot(w, 0, swing(s - .25)); assert.strictEqual(w.ps[0].row, 0); shot(w, 0, swing(s)); assert.strictEqual(w.ps[0].pts, 18);
});
test('três pontos: a quinta bola vale 2 e quem fica parado não trava', () => {
  const w = make('tres', 2); run(w, 1.2); const s = need(w); for (let i = 0; i < 5; i++) shot(w, 0, swing(s)); assert.strictEqual(w.ps[0].pts, 6); assert.strictEqual(w.ps[0].left, 0);
  run(w, 90); assert.deepStrictEqual(w.result.winners, [0]);
});
test('repete: acertou, o próximo tem que repetir; errou, ganha letra', () => {
  const w = make('repete', 2); assert.strictEqual(sim.turn(w), 0); start(w, 'perto', 4.3); shot(w, 0, swing(need(w))); assert.strictEqual(sim.turn(w), 1); assert.strictEqual(w.st, 'aim');
  run(w, .4); shot(w, 1, swing(.1)); assert.strictEqual(w.ps[1].let, 1); assert.strictEqual(sim.turn(w), 1); assert.strictEqual(w.st, 'pick');
});
test('repete: “só de tabela” não aceita chuá', () => {
  let w = make('repete', 2); start(w, 'tabela', 5); shot(w, 0, swing(need(w) - .15)); assert.strictEqual(w.ok, false);
  w = make('repete', 2); start(w, 'tabela', 5); shot(w, 0, swing(need(w))); assert.strictEqual(w.ok, true);
});
test('repete: ninguém joga e a partida acaba mesmo assim', () => { const w = make('repete', 3); run(w, 600); assert.ok(w.result); assert.strictEqual(w.result.order.length, 3); });
test('cesta maluca: no toque, o lado do dedo escolhe o lado e a força escolhe a cesta', () => {
  const w = make('maluca', 1); w.bob.z = 99; w.hoops.forEach(h => { h.a = 0; h.x0 = h.x = 2; });
  run(w, 1 / 60, () => ({ touch: true, ...swing(need(w, 1), .3) })); assert.strictEqual(w.balls[0].h, 1); assert.ok(w.balls[0].vx > 1); assert.ok(shot(w, 0, {}).some(f => f.k === 'in' && f.pts === 3));
});
test('partidas só de CPU terminam em todos os modos e a melhor CPU ganha da pior', () => {
  let a = 0, b = 0;
  for (const l of sim.levels) { const w = make(l.id, 2, 'Curta', true); for (let k = 0; k < 60 * 400 && !w.result; k++) { w.fx.length = 0; sim.step(w, w.ps.map(p => rest(sim.bot(w, p.slot, p.slot ? 2 : 0, 1 / 60))), 1 / 60); } assert.ok(w.result, l.id); if (l.id !== 'repete') { a += w.ps[0].pts; b += w.ps[1].pts; } }
  assert.ok(b > a);
});
