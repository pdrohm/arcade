// Regras do ITO: segredo das cartas, fila, vidas, níveis e quem sai no meio.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const ito = require('../games/ito/game.js');

function mesa(n, levels) {
  const players = [];
  for (let i = 0; i < n; i++) players.push({ pid: 'p' + i, name: 'J' + i, color: 'cor' + i, on: true });
  let timerEnd = null;
  const api = {
    players, byPid: pid => players.find(p => p.pid === pid) || null,
    setEvent() {}, addEvent() {}, broadcast() {}, exit() {},
    armTimer(ms) { timerEnd = Date.now() + ms; }, clearTimer() { timerEnd = null; },
    get timerEnd() { return timerEnd; },
  };
  const g = ito.create(api);
  g.start();
  if (levels) g.action(players[0], { t: 'config', cfg: { levels } });
  g.action(players[0], { t: 'begin' });
  const V = p => g.view(p || players[0], 'phone');
  const todas = () => players.reduce((l, p) => l.concat(V(p).mine.map(k => Object.assign({ p }, k))), []);
  const montar = ordem => { let after = null; for (const k of ordem) { g.action(k.p, { t: 'place', id: k.id, after }); after = k.id; } };
  const virar = () => { for (const p of players) g.action(p, { t: 'ready' }); let i = 0; while (V().phase === 'reveal' && i++ < 50) g.onTimeUp(); };
  const jogar = certo => { const l = todas().sort((a, b) => certo ? a.n - b.n : b.n - a.n); montar(l); virar(); return l; };
  return { g, api, players, V, todas, montar, virar, jogar };
}

test('número só vai para o dono, e a TV só vê depois de virar', () => {
  const m = mesa(4);
  const l = m.todas();
  assert.equal(l.length, 4);
  assert.equal(new Set(l.map(k => k.n)).size, 4);
  for (const k of l) assert.ok(k.n >= 1 && k.n <= 100);
  m.montar(l);
  const tv = m.g.view(null, 'tv');
  assert.deepEqual(tv.mine, []);
  assert.ok(tv.line.every(k => k.n === null));
  for (const p of m.players) assert.ok(m.V(p).line.every(k => k.n === null));
  for (const p of m.players) m.g.action(p, { t: 'ready' });
  m.g.onTimeUp();
  assert.deepEqual(m.g.view(null, 'tv').line.map(k => k.n !== null), [true, false, false, false]);
});

test('ordem certa não tira vida e vence no último nível', () => {
  const m = mesa(3, 3);
  for (let lv = 1; lv <= 3; lv++) {
    assert.equal(m.V().level, lv);
    assert.equal(m.V().mine.length, lv);
    m.jogar(true);
    assert.equal(m.V().lives, 3);
    if (lv < 3) { assert.equal(m.V().phase, 'result'); m.g.action(m.players[0], { t: 'next' }); }
  }
  assert.equal(m.V().phase, 'end');
  assert.equal(m.V().won, true);
});

test('cada carta menor que uma anterior custa uma vida; sem vidas, perde', () => {
  const m = mesa(3);
  m.jogar(false);
  assert.equal(m.V().misses, 2);
  assert.equal(m.V().lives, 1);
  assert.equal(m.V().phase, 'result');
  m.g.action(m.players[0], { t: 'next' });
  m.jogar(false);
  assert.equal(m.V().lives, 0);
  assert.equal(m.V().phase, 'end');
  assert.equal(m.V().won, false);
  m.g.action(m.players[0], { t: 'again' });
  assert.equal(m.V().lives, 3);
  assert.equal(m.V().level, 1);
});

test('nível sem erro devolve uma vida, sem passar de 3', () => {
  const m = mesa(2, 5);
  m.jogar(false);
  assert.equal(m.V().lives, 2);
  m.g.action(m.players[0], { t: 'next' });
  m.jogar(true);
  assert.equal(m.V().lives, 3);
  assert.equal(m.V().healed, true);
});

test('só mexe na própria carta, a não ser que o dono tenha caído', () => {
  const m = mesa(3);
  const a = m.V(m.players[0]).mine[0];
  m.g.action(m.players[1], { t: 'place', id: a.id, after: null });
  m.g.action(m.players[1], { t: 'clue', id: a.id, text: 'invasor' });
  assert.equal(m.V().line.length, 0);
  assert.equal(m.V().mine[0].clue, '');
  m.players[0].on = false;
  m.g.action(m.players[1], { t: 'place', id: a.id, after: null });
  assert.equal(m.V().line.length, 1);
});

test('dica com o próprio número é recusada', () => {
  const m = mesa(2);
  const a = m.V().mine[0];
  m.g.action(m.players[0], { t: 'clue', id: a.id, text: 'uns ' + a.n });
  assert.equal(m.V().mine[0].clue, '');
  m.g.action(m.players[0], { t: 'clue', id: a.id, text: '  gato   bravo ' });
  assert.equal(m.g.view(null, 'tv').hand[0].clue, 'gato bravo');
});

test('mudar a fila apaga os prontos', () => {
  const m = mesa(3);
  const l = m.todas();
  m.g.action(m.players[0], { t: 'ready' });
  assert.equal(m.V().ready.length, 0, 'fila incompleta não aceita pronto');
  m.montar(l);
  m.g.action(m.players[0], { t: 'ready' });
  assert.equal(m.V().ready.length, 1);
  m.g.action(l[2].p, { t: 'place', id: l[2].id, after: null });
  assert.equal(m.V().ready.length, 0);
  assert.deepEqual(m.V().line.map(k => k.id), [l[2].id, l[0].id, l[1].id]);
});

test('quem sai leva as cartas, e o jogo anda', () => {
  const m = mesa(3);
  m.montar(m.todas());
  m.g.action(m.players[0], { t: 'ready' });
  m.g.action(m.players[1], { t: 'ready' });
  m.players.pop();
  m.g.onPlayerLeave('p2', 2);
  assert.equal(m.V().total, 2);
  assert.equal(m.V().phase, 'reveal');
});

test('mesa cheia nunca passa de 16 cartas; restaura no meio da virada', () => {
  const m = mesa(8, 3);
  for (let i = 0; i < 2; i++) { m.jogar(true); m.g.action(m.players[0], { t: 'next' }); }
  assert.equal(m.V().level, 3);
  assert.equal(m.V().total, 16);
  m.montar(m.todas().sort((a, b) => a.n - b.n));
  for (const p of m.players) m.g.action(p, { t: 'ready' });
  m.api.clearTimer();
  const d = JSON.parse(JSON.stringify(m.g.serialize()));
  const g2 = ito.create(m.api);
  g2.restore(d);
  assert.ok(m.api.timerEnd, 'o relógio volta sozinho');
  g2.rekey('p0', 'novo');
  assert.equal(g2.view({ pid: 'novo' }, 'phone').mine.length, 2);
});
