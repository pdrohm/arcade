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
// ---------- bola puxada com o dedo ----------
const pullShot = (p, o) => ({ drag: p, hold: false, ...swing(p), ...o });
test('puxada: a faixa pintada diz a verdade em todo modo, e a força do dedo não muda com o tempo', () => {
  for (const lv of ['maquina', 'tres', 'maluca']) for (const i of lv === 'maluca' ? [0, 1, 2] : [0]) for (const k of [.12, .5, .88]) {
    const w = make(lv, 1); run(w, 1.2); if (w.bob) w.bob.z = 99; if (lv === 'maluca') w.hoops.forEach(h => { h.a = 0; h.x0 = h.x = 0; });
    const [lo, hi] = sim.snapshot(w).hp[i].bd, p = lo + (hi - lo) * k; assert.ok(lo > .1 && hi < 1, lv + ' ' + lo + ' ' + hi);
    assert.ok(shot(w, 0, pullShot(p)).some(f => f.k === 'in'), `${lv} ${i} ${p.toFixed(2)} em ${lo}–${hi}`); assert.strictEqual(w.ps[0].cal, 0);
  }
});
test('puxada: longe da faixa erra e o celular diz para que lado corrigir', () => {
  for (const [side, t, m] of [[-1, 'FRACO', /mais/], [1, 'FORTE', /menos/]]) {
    const w = make('maquina', 1), [lo, hi] = sim.snapshot(w).hp[0].bd; assert.match(sim.private(w, 0).msg, /faixa verde/);
    const fx = []; run(w, 3.5, (q, k) => { fx.push(...w.fx.splice(0)); if (!w.ps[0].res) return k === 0 ? pullShot(side < 0 ? lo - .12 : hi + .3) : null; assert.strictEqual(w.ps[0].res.t, t); if (w.ps[0].resT < 1) assert.match(sim.private(w, 0).msg, m); return null; });
    assert.ok(!fx.some(f => f.k === 'in')); assert.strictEqual(sim.private(w, 0).prop.n, 1); assert.strictEqual(sim.private(w, 0).prop.k, 'miss');
  }
});
test('puxada: pegando fogo a faixa encolhe, e ela continua verdadeira', () => {
  const w = make('maquina', 1), size = () => { const [a, b] = sim.private(w, 0).prop.b[0]; return b - a; }, before = size(); w.ps[0].row = 3; assert.ok(size() < before * .75);
  const [lo, hi] = sim.private(w, 0).prop.b[0]; assert.ok(shot(w, 0, pullShot(hi - .005)).some(f => f.k === 'in')); assert.ok(shot(w, 0, pullShot(lo + .005)).some(f => f.k === 'in'));
});
test('puxada: soltar um instante antes da hora não perde o arremesso', () => {
  const w = make('maquina', 1), p = need(w); run(w, .3, (q, k) => (k === 0 ? pullShot(p) : k === 12 ? pullShot(p) : null)); assert.strictEqual(w.ps[0].shots, 1); run(w, .4); assert.strictEqual(w.ps[0].shots, 2);
});
test('puxada: a TV recebe a força ao vivo; escolher o desafio não puxa nada', () => {
  const w = make('maquina', 1); run(w, .2, () => ({ hold: true, drag: .4 })); assert.strictEqual(sim.snapshot(w).ps[0].pl, .4); run(w, .1); assert.strictEqual(sim.snapshot(w).ps[0].pl, null);
  const r = make('repete', 2); r.st = 'pick'; const me = sim.private(r, r.lead); assert.strictEqual(me.mode, 'point'); assert.ok(!me.drag);
});
