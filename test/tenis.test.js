// Tênis: placar, hora da batida, direção, saque, quique fora e paredão.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Sim = require('../games/tenis/sim'), { REST, LAG } = require('../shared/motion/engine');
const DT = 1 / 60, seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const make = (n = 2, level = 'dura', length = 1, seed = 7) => Sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot: false, name: 'P' + i })), { level, length, cpuLevel: 1, rnd: seq(seed) });
const step = (w, by = {}) => Sim.step(w, w.ps.map(p => Object.assign(REST(), { on: true }, by[p.slot])), DT);
const SW = (o = {}) => ({ swing: { p: .5, x: 1, y: 0, tw: 0, ...o } });
function until(w, ok, what) { for (let k = 0; k < 1200; k++) { if (ok()) return; step(w); } assert.fail('nunca chegou: ' + what); }
function serve(w, o) {
  until(w, () => w.state === 'serve' && w.wait <= 0, 'saque'); const s = w.server;
  step(w, { [s]: { press: true } }); until(w, () => w.toss > .62 + LAG, 'bola no alto'); step(w, { [s]: SW(o) }); return s;
}
// quem está na vez bate com a bola a `t` segundos do ponto certo (> 0 = cedo)
function reply(w, t = 0, o) { until(w, () => w.state !== 'rally' || w.eta + LAG <= t, 'bola perto'); assert.equal(w.state, 'rally'); const s = w.hitter; step(w, { [s]: SW(o) }); return s; }

test('saque: toque sobe a bola; sem balançar ela volta para a mão', () => {
  const w = make(); until(w, () => w.wait <= 0, 'saque'); step(w, { 1: { press: true } }); assert.equal(w.toss, 0, 'só quem saca sobe a bola');
  step(w, { 0: { press: true } }); assert.ok(w.toss > 0); until(w, () => !w.toss, 'bola cair'); assert.equal(w.state, 'serve'); assert.deepEqual(w.points, [0, 0]);
  serve(w); assert.equal(w.state, 'rally'); assert.equal(w.hitter, 1); assert.ok(w.ball.vz > 0);
});
test('bater na hora certa troca bolas; não bater perde o ponto', () => {
  const w = make(); serve(w); for (let k = 0; k < 6; k++) { const s = reply(w, .05); assert.equal(w.hitter, 1 - s); }
  assert.equal(w.rally, 7); const loser = w.hitter; until(w, () => w.state === 'dead', 'ponto'); assert.equal(w.points[1 - loser], 1); assert.equal(w.points[loser], 0);
});
const land = w => { w.fx.length = 0; until(w, () => w.fx.some(f => f.k === 'bounce' || f.k === 'net'), 'quique'); return w.fx[0].x; };   // onde a bola cai
test('cedo cruza, tarde manda para o outro lado', () => {
  let early = 0, late = 0; for (let s = 1; s <= 12; s++) { const a = make(2, 'dura', 1, s * 91), b = make(2, 'dura', 1, s * 91); serve(a); serve(b); reply(a, .22); reply(b, -.18); early += land(a); late += land(b); }
  assert.ok(early > 0 && late < 0, `cedo ${early.toFixed(1)}, tarde ${late.toFixed(1)}`);
});
test('golpe forte é mais rápido; golpe fora de hora fura', () => {
  const a = make(), b = make(); serve(a); serve(b); reply(a, 0, { p: 1 }); reply(b, 0, { p: .1 }); assert.ok(Math.abs(a.ball.vz) > Math.abs(b.ball.vz) * 1.2);
  const c = make(); serve(c); step(c, { 1: SW() }); assert.equal(c.rally, 1); assert.ok(c.fx.some(f => f.k === 'miss' && f.slot === 1));
});
test('placar 15, 30, 40 e ponto de ouro no 40 a 40', () => {
  const w = make(); const ace = () => { serve(w); until(w, () => w.state === 'dead', 'ponto'); };
  ace(); assert.equal(w.say.t, '15 A 0'); w.points = [2, 3]; ace(); assert.equal(w.say.t, 'PONTO DE OURO'); ace(); assert.equal(w.games[0], 1); assert.equal(w.say.t, 'FIM DE JOGO!');
  until(w, () => w.result, 'fim'); assert.deepEqual(w.result.winners, [0]); assert.equal(w.result.scores[0], '1 × 0');
});
test('duplas: os parceiros ganham juntos; o saque muda de lado a cada game', () => {
  const w = make(4, 'dura', 2); assert.deepEqual(w.ps.map(p => p.side), [0, 1, 0, 1]); w.points = [3, 0]; serve(w); until(w, () => w.state === 'dead', 'ponto'); until(w, () => w.state === 'serve', 'novo game'); assert.equal(w.ps[w.server].side, 1);
  w.points = [3, 0]; w.state = 'serve'; w.server = w.hitter = 0; w.toss = 0; serve(w); until(w, () => w.result, 'fim'); assert.deepEqual([...w.result.winners].sort(), [0, 2]);
});
test('paredão: a vez roda, cada erro custa uma vida e o último vivo vence', () => {
  const w = make(2, 'parede'); serve(w); assert.equal(w.hitter, 1); reply(w, .05); assert.equal(w.hitter, 0); until(w, () => w.state === 'dead', 'erro'); assert.equal(w.ps[0].lives, 2);
  w.ps[0].lives = 1; for (let k = 0; k < 6 && !w.result; k++) { serve(w); if (w.hitter === 1) reply(w, .05); until(w, () => w.state !== 'rally', 'erro'); until(w, () => w.result || w.state === 'serve', 'segue'); }
  assert.deepEqual(w.result.winners, [1]);
});
