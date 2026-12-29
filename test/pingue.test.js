'use strict';
const test = require('node:test'), assert = require('node:assert');
const sim = require('../games/pingue/sim'), { LAG, REST } = require('../shared/motion/engine');
const rest = () => Object.assign({ on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: {}, taps: [], swing: null }, REST ? { ...REST, on: true } : {});
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const make = (level, n, length = 5, seed = 7) => sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i, bot: false })), { level, length, cpuLevel: 1, rnd: seeded(seed) });
// Joga com uma função por vaga: ela recebe a bola que é dela e devolve o golpe (ou nada).
function play(w, fns, max = 60 * 600, stop) {
  let i = 0; for (; i < max && !w.result; i++) {
    const ins = w.ps.map((p, s) => { const o = rest(), b = w.balls.find(q => q.live && q.hit === s), serve = w.state === 'serve' && w.server === s && !w.alvos; const sw = fns[s](b, serve, w); if (sw) o.swing = sw; if (sw && sw.touch) o.touch = true; return o; });
    sim.step(w, ins, 1 / 60); if (stop && stop(w)) break; w.fx.length = 0;
  }
  return i / 60;
}
const G = { p: .5, x: 0, y: 1, tw: 0 }, onTime = (b, serve) => (serve || (b && b.eta + LAG <= 0.02) ? G : null), idle = () => null, late = off => { let n = -1; return (b, serve) => { if (serve) return G; if (!b || b.n === n || b.eta + LAG > off) return null; n = b.n; return G; }; };

test('quem bate na hora vence quem só saca', () => {
  const w = make('classico', 2); play(w, [onTime, (b, s) => (s ? G : null)]);
  assert.deepStrictEqual(w.result.winners, [0]); assert.strictEqual(w.result.scores[0], '5 × 0');
});
test('duplas: o time vence junto e o saque muda de lado a cada dois pontos', () => {
  const w = make('classico', 4), servers = []; let last = -1;
  play(w, [onTime, idle, onTime, idle], 60 * 900, q => { if (q.state === 'serve' && q.serves !== last) { last = q.serves; servers.push(q.ps[q.server].side); } });
  assert.deepStrictEqual(w.result.winners.sort(), [0, 2]); assert.deepStrictEqual(servers.slice(0, 5), [0, 0, 1, 1, 0]);
});
test('ninguém mexe: o jogo saca sozinho e termina', () => { const w = make('classico', 2); assert.ok(play(w, [idle, idle]) < 200); assert.ok(w.result); });
test('bater para a direita manda a bola para a direita; para a esquerda, esquerda', () => {
  for (const x of [1, -1]) { const w = make('classico', 2); play(w, [(b, s) => (s ? { p: .5, x, y: 0, tw: 0 } : null), idle], 600, q => q.state === 'rally'); const b = w.balls[0]; assert.ok(b.hop.x * x > .5, 'alvo ' + b.hop.x); assert.strictEqual(b.spin, 3); }
});
test('golpe na hora é bom; fora de hora é fraco; muito cedo é ar', () => {
  const good = off => { const w = make('classico', 2); let g = null; play(w, [late(off), onTime], 1200, q => { for (const f of q.fx) if (f.k === 'hit' && f.slot === 0 && q.rally > 1) g = f.good; return g !== null || q.state === 'dead'; }); return g; };
  assert.ok(good(0) > .85); assert.ok(good(.24) < .5); assert.strictEqual(good(.5), null);
});
test('para cima é mais rápido que para baixo', () => {
  const v = y => { const w = make('classico', 2); play(w, [(b, s) => (s ? G : b && b.eta + LAG <= 0 ? { p: .5, x: 0, y, tw: 0 } : null), onTime], 1200, q => q.rally === 3 || q.state === 'dead'); return Math.abs(w.balls[0].vz); };
  assert.ok(v(1) > v(-1) * 1.2, v(1) + ' ' + v(-1));
});
test('Roda: quem erra perde vida, sai, e sobra um', () => {
  const w = make('roda', 4); play(w, [onTime, late(.26), idle, idle]);
  assert.strictEqual(w.result.winners.length, 1); assert.strictEqual(w.result.order.length, 4); assert.strictEqual(w.ps.filter(p => !p.out).length, 1); assert.ok(w.ps[2].out && w.ps[3].out);
});
test('Alvos: acertar vale mais que ficar parado, e força escolhe a fileira', () => {
  const run = f => { const w = make('alvos', 1); play(w, [f]); return w.ps[0].score; };
  assert.strictEqual(run(idle), 0); assert.ok(run(onTime) > 500);
  const row = p => { const w = make('alvos', 1); let c = null; play(w, [b => (b && b.eta + LAG <= 0 ? { p, x: .3, y: .5, tw: 0 } : null)], 600, q => { for (const f of q.fx) if (f.k === 'hit') c = q.balls[0]; return c; }); return c.vz; };
  assert.ok(row(1) > row(.1));
});
test('golpe no toque também saca e rebate', () => {
  const w = make('classico', 2), T = Object.assign({ touch: true }, G); play(w, [(b, s) => (onTime(b, s) ? T : null), idle]); assert.deepStrictEqual(w.result.winners, [0]);
});
