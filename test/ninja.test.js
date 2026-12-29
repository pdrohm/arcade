// NINJA DAS FRUTAS: regras da simulação (games/ninja/sim.js), sem servidor e sem relógio.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../games/ninja/sim');
const { launch, DIRS } = Sim._;
const DT = 1 / 60;

const seq = seed => { let s = seed || 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const rest = o => Object.assign({ on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: '', taps: '', swing: null }, o || {});
const world = (level, n, o) => Sim.create(Array.from({ length: n || 1 }, (_, i) => ({ slot: i, name: 'P' + i, bot: false, color: '#fff' })), Object.assign({ level, length: 'Média', cpuLevel: 1, rnd: seq() }, o));
const run = (w, secs, f) => { for (let t = 0; t < secs && !w.result; t += DT) Sim.step(w, w.ps.map((p, i) => (f && f(i, w)) || rest()), DT); };
const swing = (x, y, p) => ({ x, y, p: p || .6, tw: 0 });
// campo parado, sem novas frutas, passado o começo
function field(level, n) { const w = world(level, n); w.next = 1e9; w.time = 1; w.fruits = []; return w; }
function still(w, x, y, kind, extra) { const f = launch(w, x, 0, 0, kind, Object.assign({ y, vy: 0, g: 0 }, extra)); f.py = y; return f; }

test('balançar perto da fruta corta e dá os pontos dela, com gesto forte ou fraco', () => {
  for (const p of [.08, .9]) {
    const w = field('classico'); still(w, 1.2, .8, 'maca');
    run(w, DT, () => rest({ swing: swing(1, 0, p) }));
    assert.equal(w.ps[0].score, 10); assert.equal(w.fruits.length, 0); assert.ok(w.fx.some(f => f.k === 'cut' && f.f === 'maca'));
  }
});
test('gesto longe de tudo não corta nada', () => {
  const w = field('classico'); still(w, 6, 3.6, 'maca');
  run(w, DT, () => rest({ ax: -.6, ay: -.6, swing: swing(1, 0) }));
  assert.equal(w.ps[0].score, 0); assert.equal(w.fruits.length, 1);
});
test('três frutas no mesmo golpe viram combo', () => {
  const w = field('classico'); for (const x of [-2, 0, 2]) still(w, x, 0, 'laranja');
  let first = true; const seen = []; run(w, .6, () => { seen.push(...w.fx.splice(0)); const s = first; first = false; return rest({ swing: s ? swing(1, 0) : null }); });
  assert.equal(w.ps[0].score, 60); assert.ok(seen.concat(w.fx).some(f => f.k === 'combo' && f.n === 3));
});
test('bomba tira pontos, trava a espada e o placar não fica negativo', () => {
  const w = field('classico'); w.ps[0].score = 20; still(w, 0, -.5, 'bomba');
  run(w, DT, () => rest({ swing: swing(1, 0) })); assert.equal(w.ps[0].score, 0); assert.ok(w.ps[0].stun > .5);
  still(w, 0, 0, 'maca'); run(w, .2, () => rest({ swing: swing(1, 0) })); assert.equal(w.ps[0].score, 0);
});
test('siga a seta: só o lado certo corta', () => {
  DIRS.forEach((d, k) => {
    const ok = field('direcao'); still(ok, 0, 0, 'maca', { d: k, r: .86 }); run(ok, DT, () => rest({ swing: swing(d[0], d[1]) })); assert.equal(ok.ps[0].score, 10, 'lado ' + k);
    const bad = field('direcao'); still(bad, 0, 0, 'maca', { d: k, r: .86 }); run(bad, DT, () => rest({ swing: swing(-d[0], -d[1]) })); assert.equal(bad.ps[0].score, 0); assert.ok(bad.fx.some(f => f.k === 'wrong'));
  });
});
test('no toque, passar o dedo rápido pela fruta corta sem gesto', () => {
  const w = field('classico'); still(w, 0, 0, 'melancia'); let x = -.6;
  run(w, .3, () => { x += .07; return rest({ touch: true, hold: true, ax: x }); });
  assert.equal(w.ps[0].score, 10);
});
test('campo de frutas: quem fica parado não trava a partida e quem corta vence', () => {
  const w = world('frenesi', 2, { length: 'Curta' }); let t = 0;
  run(w, 70, i => { if (i) return rest(); t += DT; const f = w.fruits.find(q => q.y > -3); if (!f || t < .4) return rest(); t = 0; return rest({ ax: f.x / 8, ay: f.y / 4.5, swing: swing(1, 0) }); });
  assert.ok(w.result, 'terminou'); assert.deepEqual(w.result.winners, [0]); assert.equal(w.result.order.length, 2);
});
test('empate no campo: os dois ganham', () => {
  const w = world('classico', 2); w.time = w.end; run(w, DT); assert.deepEqual(w.result.winners.slice().sort(), [0, 1]);
});

function duel(n) { const w = world('duelo', n || 2); run(w, 1.8); return w; }
// a pessoa 0 ataca; a 1 defende com o celular em pé (roll 0) ou deitado (roll 80)
function clash(dir, guard) {
  const w = duel(); let first = true; const seen = [];
  run(w, .5, i => { if (i) return rest(guard); const s = first; first = false; return rest({ swing: s ? swing(dir[0], dir[1]) : null }); }); seen.push(...w.fx);
  return { w, kinds: seen.map(f => f.k) };
}
test('duelo: espada em pé segura golpe de lado, deitada segura golpe de cima', () => {
  assert.ok(clash([1, 0], { hold: true, roll: 0 }).kinds.includes('parry')); assert.ok(clash([0, -1], { hold: true, roll: 80 }).kinds.includes('parry'));
  assert.ok(clash([1, 0], { hold: true, roll: 80 }).kinds.includes('hit')); assert.ok(clash([0, -1], { hold: true, roll: 0 }).kinds.includes('hit'));
  assert.ok(clash([0, -1], { touch: true, hold: true, ay: .4 }).kinds.includes('parry'), 'dedo em cima deita a espada');
});
test('duelo: quem é acertado anda para trás; quem defende deixa o rival tonto', () => {
  const a = clash([0, -1], {}).w; assert.ok(a.duels[0].b.px > 1.1, 'foi empurrado'); const b = clash([1, 0], { hold: true }).w; assert.equal(b.duels[0].a.st, 'stun'); assert.ok(b.duels[0].a.open > 0);
});
test('duelo: rival parado cai na água e a partida acaba; dois parados também acabam', () => {
  const w = world('duelo', 2); let t = 0; run(w, 120, i => { if (i) return rest(); t += DT; if (t < .7) return rest(); t = 0; return rest({ swing: swing(0, -1) }); });
  assert.ok(w.result); assert.deepEqual(w.result.winners, [0]); assert.equal(w.ps[0].pts, 3);
  const q = Sim.create([0, 1, 2].map(s => ({ slot: s, name: 'C', bot: s > 0 })), { level: 'duelo', length: 'Curta', cpuLevel: 0, rnd: seq(3) });
  for (let k = 0; k < 60 * 400 && !q.result; k++) Sim.step(q, q.ps.map((p, i) => Object.assign(rest(), i ? Sim.bot(q, i, 0, DT) : {})), DT);
  assert.ok(q.result, 'com três, a pessoa parada não trava'); assert.equal(q.result.order.length, 3);
});
