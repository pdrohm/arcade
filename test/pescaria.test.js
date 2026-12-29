'use strict';
const test = require('node:test'), assert = require('node:assert');
const sim = require('../games/pescaria/sim'), { LAG, REST } = require('../shared/motion/engine');
const rest = o => Object.assign({ on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: {}, taps: [], swing: null }, REST ? { ...REST, on: true } : {}, o);
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const make = (level, n = 1, length = 'Curta', seed = 7) => sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, name: 'P' + i, bot: false })), { level, length, cpuLevel: 1, rnd: seeded(seed) });
const UP = p => ({ p: p || .5, x: 0, y: 1, tw: 0 }), DT = 1 / 60;
// Joga até parar: cada função recebe a pessoa e devolve a entrada dela. Junta os efeitos em seen.
function play(w, fns, stop, max = 60 * 400) {
  const seen = []; let i = 0;
  for (; i < max && !w.result; i++) { sim.step(w, w.ps.map((p, s) => rest(fns[s] ? fns[s](p, w) : {})), DT); for (const f of w.fx) seen.push(f); w.fx.length = 0; if (stop && stop(w)) break; }
  return { t: i * DT, seen };
}
// Pessoa já brigando com um peixe da espécie k, longe do píer.
function fighting(level, k, seed) { const w = make(level, 1, 'Longa', seed), p = w.ps[0]; w.sharks = []; const f = w.fish[0]; Object.assign(f, { k, kg: sim.SP[k][2], by: 0, x: 0, z: 11 }); Object.assign(p, { st: 'reel', t: 0, fish: f, k, kg: f.kg, bx: 0, bz: 11, by: 0, tn: .3, rt: .5, sta: 1 }); return w; }
const done = w => w.ps[0].st !== 'reel';
const wise = p => ({ hold: p.tn < .8, roll: p.run ? -p.dir * 26 : 0 });

test('mais força joga mais longe; virar o celular muda o lado', () => {
  const at = (p, yaw) => { const w = make('lagoa'); play(w, [q => (q.t > .5 ? { yaw, swing: UP(p) } : { yaw })], q => q.ps[0].st === 'wait'); return w.ps[0]; };
  assert.ok(at(.9, 0).bz > at(.3, 0).bz + 4); assert.ok(at(.5, 25).bx > 2); assert.ok(at(.5, -25).bx < -2);
});
test('soltar sem balançar ainda arremessa', () => {
  const w = make('lagoa'); let n = 0; play(w, [() => (++n < 40 ? { hold: true } : { release: n === 40 })], q => q.ps[0].st === 'wait', 300); assert.strictEqual(w.ps[0].st, 'wait');
});
test('puxar na hora fisga; cedo espanta; tarde perde', () => {
  const run = f => { const w = make('lagoa'); play(w, [p => (p.st === 'aim' ? { swing: UP(.4) } : f(p))], q => q.ps[0].st === 'reel' || q.ps[0].st === 'fail'); return w.ps[0]; };
  const fast = run(p => (p.st === 'hook' && p.t > LAG + .2 ? { swing: UP() } : {})); assert.strictEqual(fast.st, 'reel'); assert.strictEqual(fast.sta, .7);
  assert.strictEqual(run(p => (p.st === 'hook' && p.t > 1 ? { swing: UP() } : {})).sta, 1);
  assert.match(run(() => ({})).note, /Escapou/); assert.match(run(p => (p.dip > .4 && p.st === 'wait' ? { swing: UP() } : {})).note, /Cedo/);
});
test('peixe grande: só enrolar arrebenta; aliviar e inclinar traz', () => {
  let snaps = 0, lands = 0;
  for (let s = 1; s <= 8; s++) { const a = fighting('lagoa', 5, s * 91); play(a, [() => ({ hold: true, spd: 1 })], done); if (/arrebentou/.test(a.ps[0].note)) snaps++; const b = fighting('lagoa', 5, s * 91); play(b, [wise], done); if (b.ps[0].st === 'show') lands++; }
  assert.ok(snaps >= 6, 'arrebentou ' + snaps); assert.ok(lands >= 7, 'trouxe ' + lands);
});
test('inclinar contra o peixe baixa a tensão; a favor sobe', () => {
  const tn = dir => { const w = fighting('lagoa', 4, 5), p = w.ps[0]; Object.assign(p, { run: true, rt: 3, dir: 1 }); play(w, [() => ({ hold: true, roll: dir * 26 })], null, 70); return p.tn; };
  assert.ok(tn(-1) < tn(1) - .2, tn(-1) + ' ' + tn(1));
});
test('peixinho: enrolar de qualquer jeito traz (botão ou manivela)', () => {
  for (const i of [{ hold: true }, { spd: .6 }]) { const w = fighting('lagoa', 0, 3), r = play(w, [() => i], done); assert.strictEqual(w.ps[0].st, 'show'); assert.ok(r.t < 9, String(r.t)); }
});
test('encomenda: peixe pedido vale os pontos e troca o pedido; fora da lista vale 1', () => {
  const go = k => { const w = fighting('encomenda', k, 3); w.orders = [{ id: 1, k: 0, v: 2 }, { id: 2, k: 3, v: 4 }, { id: 3, k: 4, v: 5 }]; play(w, [wise], done); return w; };
  const a = go(0); assert.strictEqual(a.ps[0].score, 2); assert.notStrictEqual(a.orders[0].id, 1); assert.strictEqual(a.orders.length, 3);
  assert.strictEqual(go(1).ps[0].score, 1); assert.strictEqual(go(6).ps[0].score, 5);
});
test('tubarão come o peixe de quem não reage e foge de quem balança', () => {
  const go = f => { const w = fighting('mar', 14, 4); w.sharks = [{ id: 0, x: 3, z: 12, tx: 0, tz: 9, who: 0, wait: 0, stun: 0 }]; return play(w, [f], q => done(q) || q.sharks[0].who < 0).seen.map(f => f.k); };
  assert.ok(go(() => ({ hold: false })).includes('chomp'));
  assert.ok(go((p, w) => (Math.hypot(w.sharks[0].x - p.bx, w.sharks[0].z - p.bz) < 3 ? { swing: UP() } : {})).includes('bonk'));
  assert.ok(go((p, w) => (Math.hypot(w.sharks[0].x - p.bx, w.sharks[0].z - p.bz) < 3 ? { touch: true, press: true } : { touch: true })).includes('bonk'));
});
test('gelo: quem puxa primeiro leva o maior; quem queima não leva nada', () => {
  const w = make('gelo', 3), at = t => (p, q) => (q.r.st === 'bite' && q.r.t > t && !p.react ? { swing: UP() } : {});
  play(w, [at(.3), at(.6), (p, q) => (q.r.t > .6 ? { swing: UP() } : {})]);
  assert.deepStrictEqual(w.result.winners, [0]); assert.deepStrictEqual(w.result.order, [0, 1, 2]); assert.strictEqual(w.ps[2].score, 0); assert.ok(w.ps[1].score > 0);
});
test('ninguém mexe: todas as fases terminam sozinhas', () => { for (const l of sim.levels) { const w = make(l.id, 4); play(w, []); assert.ok(w.result, l.id); assert.strictEqual(Object.keys(w.result.scores).length, 4); } });
