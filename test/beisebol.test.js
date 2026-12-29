'use strict';
// Beisebol: regras puras (sem servidor). Rode: node --test test/beisebol.test.js
const test = require('node:test');
const assert = require('node:assert');
const Sim = require('../games/beisebol/sim');
const { LAG, REST } = require('../shared/motion/engine');
const DT = 1 / 60;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const make = (level, n = 2, length = 'Curta', seed = 5) => Sim.create(Array.from({ length: n }, (_, i) => ({ slot: i, bot: false, name: 'J' + (i + 1), color: '#fff' })), { level, length, cpuLevel: 1, rnd: rng(seed) });
const rest = w => w.ps.map(() => REST());
const swing = (x = -1, y = .3, p = .9, tw = 0) => ({ p, x, y, tw });
// anda até "when" ser verdade
function until(w, when, ins = () => rest(w), max = 200) { for (let i = 0; i < max / DT; i++) { if (when()) return true; Sim.step(w, ins(), DT); } return false; }
// rebate a próxima bola com um erro de tempo e (segundos; positivo = cedo) e espera a bola parar
function hit(w, slot, e, sw, touch) {
  assert(until(w, () => w.st === 'pitch' && w.eta + LAG <= e));
  const i = rest(w); i[slot] = Object.assign(REST(), { on: true, touch: !!touch, swing: sw }); Sim.step(w, i, DT);
  const b = w.balls.find(q => q.id === slot), v = { x: b.vx, y: b.vy, z: b.vz };
  until(w, () => w.st === 'show' || w.result);
  return { b, v, m: b.s === 3 ? 0 : b.m, hr: !!b.hr };
}

test('golpe forte na hora certa vai muito mais longe que golpe fraco ou fora de hora', () => {
  const good = hit(make('derby', 1), 0, 0, swing()), weak = hit(make('derby', 1), 0, 0, swing(-1, .3, .15)), late = hit(make('derby', 1), 0, -.24, swing());
  assert(good.m > 80, 'bom: ' + good.m); assert(weak.m > 12 && weak.m < good.m * .75, 'fraco ainda faz algo: ' + weak.m); assert(late.m < good.m * .8, 'atrasado: ' + late.m);
  const none = make('derby', 1); until(none, () => none.st === 'show'); assert.equal(none.ps[0].pts, 0);
});
test('a hora manda na direção: cedo segue o golpe, tarde vai para o outro lado', () => {
  assert(hit(make('derby', 1), 0, .2, swing(-1)).v.x < -3); assert(hit(make('derby', 1), 0, -.2, swing(-1)).v.x > 3);
  assert(hit(make('derby', 1), 0, .2, swing(1)).v.x > 3, 'canhoto é espelhado');
});
test('de baixo para cima sobe mais; no dedo, arrastar para a direita manda para a direita', () => {
  assert(hit(make('derby', 1), 0, 0, swing(-.7, .7)).v.y > hit(make('derby', 1), 0, 0, swing(-1, -.3)).v.y + 6);
  assert(hit(make('derby', 1), 0, 0, swing(.8, .6), true).v.x > 5); assert(hit(make('derby', 1), 0, 0, swing(-.8, .6), true).v.x < -5);
});
test('home run ganha 50 e as duas últimas bolas valem o dobro', () => {
  const w = make('derby', 1), r = hit(w, 0, 0, swing(-1, .35, 1)); assert(r.hr); until(w, () => w.st === 'show'); assert.equal(w.ps[0].pts, Math.round(r.m) + 50);
  while (w.no < w.tot) { until(w, () => w.st === 'wind'); until(w, () => w.st === 'show' || w.result); if (w.no === w.tot - 1) break; }
  const before = w.ps[0].pts; until(w, () => w.no === w.tot && w.st === 'wind'); const g = hit(w, 0, 0, swing(-1, .2, .4)); assert(w.gold); assert.equal(w.ps[0].pts - before, (Math.round(g.m) + (g.hr ? 50 : 0)) * 2);
});
test('vidraça: bola no prédio quebra janela e pontua uma vez por janela', () => {
  const w = make('alvos', 1); let n = 0; for (let i = 0; i < w.tot; i++) { hit(w, 0, [0, .05, -.05][i % 3], swing(-1, .15, .8)); n = w.win.filter(Boolean).length; }
  assert(n >= 1); assert(w.ps[0].pts >= 20);
});
test('duelo: a força e o lado do arremesso escolhem a bola; quem não rebate é eliminado e os lados trocam', () => {
  const kind = s => { const w = make('duelo'); until(w, () => w.st === 'aim' && w.t > 1.2); const i = rest(w); i[w.pit] = Object.assign(REST(), { on: true, swing: s }); Sim.step(w, i, DT); until(w, () => w.st === 'pitch'); return w.pitch; };
  assert.equal(kind(swing(0, -1, .9)).k, 'rapida'); assert.equal(kind(swing(0, -1, .1)).k, 'lenta'); assert.equal(kind(swing(1, 0, .5)).k, 'curva'); assert(kind(swing(0, -1, .9)).T < kind(swing(0, -1, .1)).T);
  const w = make('duelo'); assert.equal(w.bat, 0); assert(until(w, () => w.half === 1)); assert.equal(w.bat, 1); assert.equal(w.pit, 0);
});
test('duelo: home run limpa as bases', () => {
  const w = make('duelo'); w.on.push({ slot: 0, id: 99, b: 1, to: 1 }); hit(w, 0, 0, swing(-1, .35, 1)); until(w, () => w.st === 'show' && w.on.length === 0); assert.equal(w.runs[0], 2);
});
test('taco: parar a tempo guarda os pontos; ficar correndo perde tudo; errar derruba a lata', () => {
  const go = stop => { const w = make('taco'); until(w, () => w.st === 'pitch' && w.eta + LAG <= 0); const i = rest(w); i[0].swing = swing(-1, .2, .9); Sim.step(w, i, DT); until(w, () => w.st === 'fly'); until(w, () => w.st === 'show', () => { const k = rest(w); if (stop && w.run.t > .7) k[0].press = true; return k; }); return w; };
  const a = go(true); assert(a.ps[0].pts >= 2); assert.equal(a.ps[1].pts, 0); const b = go(false); assert.equal(b.ps[0].pts, 0); assert.equal(b.ps[1].pts, 2);
  const c = make('taco'); until(c, () => c.st === 'show'); assert.equal(c.ps[1].pts, 2); assert.equal(c.can, 0);
});
test('ninguém mexe: todos os modos terminam, com empate', () => {
  for (const l of Sim.levels) for (const n of [2, 4]) { const w = make(l.id, n); assert(until(w, () => w.result, () => rest(w), 900), l.id); assert.equal(w.result.order.length, n); if (l.id !== 'taco') assert.equal(w.result.winners.length, n, l.id); }
});
