'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Sim = require('../games/dardos/sim'), { REST } = require('../shared/motion/engine');
const DT = 1 / 60, seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647, K = Sim._;
const make = (n = 1, level = 'zerar', length = 'Rápida', seed = 7) => Sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot: false, name: 'P' + i })), { level, length, cpuLevel: 1, rnd: seq(seed) });
const go = (w, o, n = 1) => { for (let k = 0; k < n && !w.result; k++) { const ins = {}; for (const p of w.ps) ins[p.id] = Object.assign(REST(), { on: true }); Object.assign(ins[Sim.turn(w)], o); Sim.step(w, ins, DT); } };
const until = (w, f, o = {}, max = 2400) => { for (let k = 0; k < max && !f(w) && !w.result; k++) go(w, o); assert.ok(f(w) || w.result, 'parou em ' + w.ph); return w; };
// mão que aponta para (x, y) do quadro: a referência é a posição do começo da vez
const hand = (x, y) => ({ yaw: x / 4.2 * 15, pitch: y / 3.6 * 12.5 });
// jogada de gente: mira, segura o botão, joga
function toss(w, x, y, p = .5, side = 0) {
  until(w, v => v.ph === 'aim'); const h = hand(x, y); go(w, h, 60); go(w, { ...h, press: true, hold: true }); go(w, { ...h, hold: true }, 30);
  go(w, { ...h, release: true, swing: { p, x: side, y: -1, tw: 0 } }); assert.equal(w.ph, 'fly');
}
// dardo certeiro, sem mão: testa só as regras
function put(w, n, m = 1) { until(w, v => v.ph === 'aim'); const [x, y] = n ? K.spot(n, m) : [5, 4]; w.ph = 'fly'; w.pt = 0; w.n++; w.ps[w.k].thrown++; w.fly = { x, y }; until(w, v => v.ph !== 'fly'); }

test('o quadro conta como um quadro de verdade', () => {
  for (const n of [20, 1, 6, 3, 11, 19, 5]) for (const m of [1, 2, 3]) assert.deepEqual(K.score(...K.spot(n, m)), [n, m]);
  assert.deepEqual(K.score(0, 0), [25, 2]); assert.deepEqual(K.score(.34, 0), [25, 1]); assert.deepEqual(K.score(0, 3.1), [0, 0]);
  assert.equal(K.score(0, 2.3)[0], 20); assert.equal(K.score(2.3, 0)[0], 6); assert.equal(K.score(0, -2.3)[0], 3); assert.equal(K.score(-2.3, 0)[0], 11);
});
test('a dica de fechar soma certo e cabe nos dardos que sobram', () => {
  for (let r = 1; r <= 180; r++) for (const n of [1, 2, 3]) { const f = K.finish(r, n); if (f) { assert.ok(f.length <= n); assert.equal(f.reduce((a, s) => a + s[0] * s[1], 0), r); } }
  assert.deepEqual(K.finish(20, 3), [[20, 1]]); assert.equal(K.finish(61, 1), null); assert.ok(K.finish(180, 3)); assert.equal(K.finish(179, 3), null);
});
test('Zerar: estourou volta ao começo da vez; zero exato ganha na hora; 180', () => {
  const w = make(2); w.ps[0].left = 30; K.begin(w); put(w, 20); assert.equal(w.ps[0].left, 10); put(w, 20); assert.equal(w.note, 'bust'); assert.equal(w.ps[0].left, 30);
  until(w, v => Sim.turn(v) === 1); w.ps[1].left = 40; K.begin(w); put(w, 20, 2); assert.equal(w.ps[1].left, 0); until(w, v => v.result); assert.deepEqual(w.result.winners, [1]);
  const v = make(1, 'zerar', 'Longa'); assert.equal(v.ps[0].left, 301); put(v, 20, 3); put(v, 20, 3); put(v, 20, 3); assert.equal(v.note, '180'); assert.equal(v.ps[0].left, 121);
});
test('Relógio: só o número da vez vale; dobro e triplo pulam', () => {
  const w = make(1, 'relogio'), p = w.ps[0]; put(w, 5); assert.equal(p.at, 1); put(w, 1); assert.equal(p.at, 2); put(w, 2, 3); assert.equal(p.at, 5); put(w, 5, 2); assert.equal(p.at, 7); put(w, 7); until(w, v => v.result); assert.deepEqual(w.result.winners, [0]);
});
test('Críquete: 3 acertos fecham e o resto vira ponto até o rival fechar', () => {
  const w = make(2, 'criquete'), p = w.ps[0]; put(w, 20, 3); assert.equal(p.m[0], 3); assert.equal(p.pts, 0); put(w, 20, 2); assert.equal(p.pts, 40); put(w, 5); assert.equal(p.pts, 40);
  until(w, v => Sim.turn(v) === 1); put(w, 20, 3); put(w, 20, 3); assert.equal(w.ps[1].pts, 0, 'os dois fecharam: não vale mais');
  p.m = p.m.map((_, i) => (i === 1 ? 0 : 3)); until(w, v => Sim.turn(v) === 0); put(w, 19, 3); until(w, v => v.result); assert.deepEqual(w.result.winners, [0]);
});
test('Balões: ponto, bomba, estrela e última rodada em dobro', () => {
  const at = (kinds, i, round = 1) => { const w = make(1, 'baloes'); until(w, v => v.ph === 'aim'); w.round = round; w.ps[0].pts = 10; w.bal = w.bal.map((_, k) => kinds[k] || '.'); const q = K.place(i, w.t + .27); w.ph = 'fly'; w.pt = 0; w.n++; w.fly = { x: q[0], y: q[1] }; until(w, v => v.ph !== 'fly'); return w; };
  assert.equal(at({ 10: '3' }, 10).ps[0].pts, 13); assert.equal(at({ 10: 'b' }, 10).ps[0].pts, 7); assert.equal(at({ 10: 'o' }, 10, 3).ps[0].pts, 20); assert.equal(at({ 0: '1' }, 10).ps[0].pts, 10);
  const n = K.near(10, 1), w = at({ 10: 's', [n[0]]: '2', [n[1]]: 'b' }, 10); assert.equal(w.ps[0].pts, 13, 'bomba na corrente não tira'); assert.ok(w.bal.every(b => b === '.'));
});
test('gesto bom cai onde a mão mirou; direita é direita, cima é cima', () => {
  for (const [x, y] of [[0, 2.3], [2.3, 0], [-2, -1], [0, 0]]) { const w = make(); toss(w, x, y); assert.ok(Math.hypot(w.fly.x - x, w.fly.y - y) < .3, `${x},${y} → ${w.fly.x},${w.fly.y}`); }
});
test('fraco cai, forte sobe, mão torta desvia para o lado dela; pequeno erro é perdoado', () => {
  const shot = (p, s) => { const w = make(); toss(w, 0, 0, p, s); return w.fly; }, a = shot(.5), low = shot(.12), high = shot(1), r = shot(.5, .9), l = shot(.5, -.9);
  assert.ok(low.y < a.y - .3); assert.ok(high.y > a.y + .5); assert.ok(r.x > a.x + .3); assert.ok(l.x < a.x - .3); assert.ok(Math.abs(shot(.5, .3).x - a.x) < .01);
  const w = make(); until(w, v => v.ph === 'aim'); go(w, { press: true, hold: true }); go(w, { hold: true }, 10); go(w, { release: true, swing: { p: 0, x: 0, y: 0, tw: 0 } }); assert.equal(w.ph, 'aim', 'soltar sem querer não gasta o dardo'); assert.equal(w.n, 0);
});
test('toque: arrasta, segura e solta no verde', () => {
  const w = make(), o = { touch: true, ax: 0, ay: 2.3 / 3.6 }; until(w, v => v.ph === 'aim', o); go(w, o, 60); go(w, { ...o, press: true, hold: true }); go(w, { ...o, hold: true }, 25); assert.ok(w.pw > K.ZONE[0] && w.pw < K.ZONE[1]);
  go(w, { ...o, release: true }); assert.equal(w.ph, 'fly'); assert.ok(Math.hypot(w.fly.x, w.fly.y - 2.3) < .3); assert.equal(K.score(w.fly.x, w.fly.y)[0], 20);
});
test('três dardos por vez, em ordem; quem some não trava; empate divide', () => {
  const w = make(3), seen = []; for (let k = 0; k < 9; k++) { until(w, v => v.ph === 'aim'); seen.push(Sim.turn(w)); put(w, 1); } assert.deepEqual(seen, [0, 0, 0, 1, 1, 1, 2, 2, 2]);
  const v = make(2); until(v, x => x.n === 3, {}, 60 * 60); assert.ok(v.t < 55, 'parado: ' + v.t);
  const z = make(2, 'relogio'); while (!z.result) put(z, 0); assert.deepEqual([...z.result.winners].sort(), [0, 1]);
});
