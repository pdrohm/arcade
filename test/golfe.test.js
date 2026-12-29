'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const Sim = require('../games/golfe/sim'), { REST } = require('../shared/motion/engine');
const DT = 1 / 60, seq = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647, K = Sim._;
const make = (n = 1, level = 'campo', length = 2, seed = 7) => Sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot: false, name: 'P' + i })), { level, length, cpuLevel: 1, rnd: seq(seed) });
const go = (w, o, n = 1) => { for (let k = 0; k < n && !w.result; k++) { const ins = {}; for (const p of w.ps) ins[p.id] = Object.assign(REST(), { on: true }); Object.assign(ins[w.cur], o); Sim.step(w, ins, DT); } };
const until = (w, f, max = 2400) => { for (let k = 0; k < max && !f(w) && !w.result; k++) go(w, {}); assert.ok(f(w) || w.result, 'parou em ' + w.ph); };
const aimed = w => { until(w, v => v.ph === 'aim'); go(w, {}, 25); return w; };
// gesto de gente: segura, leva para trás e bate. r = quanto da marca verde (1 = no ponto)
function hit(w, r = 1, tw = 0, o = {}) {
  go(w, { ...o, press: true, hold: true }); for (let k = 1; k <= 20; k++) go(w, { ...o, hold: true, pull: k * 4 });
  go(w, { ...o, release: true, swing: { p: w.tg * (w.soft ? .55 : .8) * r, x: 0, y: 1, tw } });
}
const calm = w => { w.wind = [0, 0]; return w; };

test('no ponto e com o pulso reto a bola para perto da mira, em todos os buracos de sair', () => {
  for (const level of ['campo', 'praia', 'perto']) for (let s = 1; s <= 4; s++) {
    const w = calm(aimed(make(1, level, 2, s * 31))); K.reckon(w); const td = w.td, x0 = w.ps[0].x, z0 = w.ps[0].z; hit(w); assert.equal(w.ph, 'fly'); assert.equal(w.curve, 0);
    until(w, v => v.ph === 'rest'); const b = w.ball, d = Math.hypot(b.x - x0, b.z - z0); if (w.res === 'stop') assert.ok(Math.abs(d - td) < td * .3 + 8, `${level} ${s}: ${d} x ${td}`);
    assert.notEqual(w.res, 'water', level + ' ' + s);
  }
});
test('direção certa: virar para a direita mira à direita; torcer para a direita curva à direita', () => {
  const w = aimed(make()); go(w, { yaw: 10 }, 40); assert.ok(w.aim > 5);
  const end = tw => { const v = calm(aimed(make())); v.aimTo = 0; hit(v, 1, tw); const p = v.ps[0], d = v.base; let side = 0; for (let k = 0; k < 90; k++) { go(v, {}); if (v.ball) side = v.ball.x * Math.cos(d) - v.ball.z * Math.sin(d); } return side; };
  assert.ok(end(.8) > 2, 'direita'); assert.ok(end(-.8) < -2, 'esquerda'); assert.ok(Math.abs(end(.15)) < 1, 'torção pequena é perdoada');
});
test('gesto fraco anda pouco, gesto forte passa; os dois contam uma tacada', () => {
  const far = r => { const w = calm(aimed(make())); hit(w, r); until(w, v => v.ph === 'rest'); assert.ok(w.ps[0].st >= 1); return w.track.at(-1)[1]; };
  const a = far(.35), b = far(1), c = far(1.4); assert.ok(a > 5 && a < b * .75, a + ' ' + b); assert.ok(c > b, c + ' ' + b);
});
test('putt na força certa cai; água custa uma tacada e volta para o seco', () => {
  const w = aimed(make()), p = w.ps[0]; p.x = w.H.pin[0]; p.z = w.H.pin[1] - 3; p.st = w.H.par - 2; p.lie = 'green'; K.address(w); assert.ok(w.soft); hit(w); until(w, v => v.ph === 'rest'); assert.equal(w.res, 'hole'); assert.equal(p.st, w.H.par - 1); assert.equal(p.call, 'BIRDIE!');
  const v = aimed(make(1, 'praia', 2, 31)), q = v.ps[0]; until(v, x => x.ph === 'aim'); let wet = false;
  for (let s = 1; s < 30 && !wet; s++) { const m = aimed(make(1, 'praia', 2, s)); hit(m, .5); until(m, x => x.ph === 'rest'); if (m.res === 'water') { wet = true; assert.equal(m.ps[0].st, 2); until(m, x => x.ph === 'aim'); assert.notEqual(K.surf(m.H, m.ps[0].x, m.ps[0].z), 'water'); } }
  assert.ok(wet); assert.ok(q);
});
test('todos saem do começo; depois joga quem está mais longe', () => {
  const w = aimed(make(3)); const seen = []; for (let k = 0; k < 3; k++) { seen.push(w.cur); hit(w, [.4, 1, .8][k]); until(w, v => v.ph === 'aim'); }
  assert.deepEqual(seen, [0, 1, 2]); const wait = w.ps.filter(p => !p.done), max = Math.max(...wait.map(p => K.left(w, p))); assert.ok(K.left(w, w.ps[w.cur]) >= max - .02); assert.equal(Sim.turn(w), w.cur);
});
test('limite de tacadas: ninguém segura a partida', () => {
  const w = aimed(make(1)); let n = 0; while (w.hi === 0 && w.ph !== 'card' && n++ < 20) { hit(w, .1); until(w, v => v.ph === 'aim' || v.ph === 'card'); } assert.ok(w.ps[0].hs[0] <= K.limit(w)); assert.ok(n <= K.limit(w) + 1);
});
test('Mais perto: uma tacada por rodada, mais perto vale mais, e o maior placar vence', () => {
  const w = make(2, 'perto', 2); let shots = 0; while (!w.result && shots < 9) { until(w, v => v.ph === 'aim'); if (w.result) break; const me = w.cur; go(w, {}, 25); hit(w, me ? 1 : .3); shots++; until(w, v => v.ph !== 'fly'); go(w, {}, 200); }
  assert.equal(shots, 4); assert.ok(w.ps[1].pts > w.ps[0].pts); assert.deepEqual(w.result.winners, [1]);
});
test('menos tacadas ganha e empate tem dois vencedores', () => {
  const end = (a, b) => { const w = make(2); w.ps[0].tot = a; w.ps[1].tot = b; w.hi = w.holes.length - 1; w.ph = 'card'; w.pt = 9; go(w, {}, 2); return w.result; };
  assert.deepEqual(end(5, 7).winners, [0]); assert.deepEqual([...end(6, 6).winners].sort(), [0, 1]);
});
test('modo toque: arrasta, confirma e bate', () => {
  const w = make(), T = { touch: true, ax: 0 }; for (let k = 0; k < 400 && w.ph !== 'aim'; k++) go(w, T); go(w, T, 20); assert.equal(Sim.private(w, 0).mode, 'point');
  go(w, { ...T, ax: .4 }, 40); assert.ok(w.aim > 5); go(w, { ...T, ax: .4, press: true }); assert.equal(Sim.private(w, 0).mode, 'club'); const aim = w.aim; go(w, { touch: true, ax: .4 }, 5); hit(w, 1, 0, { touch: true, ax: .4 }); assert.equal(w.ph, 'fly'); assert.ok(Math.abs(w.aim - aim) < 1.5);
});
