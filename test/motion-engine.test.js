'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict');
const M = require('../shared/motion/sensor');
const make = require('../shared/motion/engine');
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= (e || 1), `${m || ''} ${a} ≠ ${b}`);
const rel = (c, a, b, g) => M.relate(M.axes(a, b, g), M.makeCenter(M.axes(...c)));

test('sensor: apontar com o celular deitado e com ele em pé', () => {
  for (const base of [[0, 0, 0], [0, 25, 0], [130, 20, 0], [40, 90, 0], [300, 75, 0]]) {
    const [a, b] = base, z = rel(base, a, b, 0); near(z.yaw, 0, .01); near(z.pitch, 0, .01); near(z.roll, 0, .01);
    if (b < 80) near(rel(base, a - 20, b, 0).yaw, 20, .5, 'direita'); near(rel(base, a, b + 12, 0).pitch, 12, .5, 'cima');
  }
  near(rel([0, 0, 0], 0, 0, 25).roll, 25, .5, 'deitado, tomba para a direita');
});
test('sensor: volante com o celular em pé ou de lado segue a mão', () => {
  // celular em pé de frente para a pessoa: girar no plano da tela para a direita (sentido horário)
  const up = M.makeCenter(M.axes(0, 90, 0), true);
  const turned = th => { const s = Math.sin(th * Math.PI / 180), c = Math.cos(th * Math.PI / 180); return { x: [c, 0, -s], y: [s, 0, c], z: [0, -1, 0] }; };
  near(M.relate(turned(0), up).roll, 0, .5); near(M.relate(turned(30), up).roll, 30, .5); near(M.relate(turned(-40), up).roll, -40, .5);
  const side = M.makeCenter(turned(-90), true); near(M.relate(turned(-65), side).roll, 25, .5, 'de lado');
});
test('sensor: torção do pulso é + no sentido horário', () => {
  const c = M.makeCenter(M.axes(0, 0, 0)), a = M.relate(M.axes(0, 0, 0), c), b = M.relate(M.axes(0, 0, 25), c);
  near(M.twist(a, b), 25, .5); near(M.twist(b, a), -25, .5);
});
function run(mode, path, hold, auto) {   // path(t) → [alpha, beta, gamma, acc]
  const d = new M.Detector(); d.reset(mode, auto); const p0 = path(0), c = M.makeCenter(M.axes(p0[0], p0[1], p0[2])), out = []; let prev = null;
  for (let t = 0; t < 2500; t += 16) {
    const q = path(t), f = M.relate(M.axes(q[0], q[1], q[2]), c); f.t = t; f.acc = q[3] || 0; f.spd = prev ? Math.max(M.angle(prev.tip, f.tip), Math.abs(M.twist(prev, f)) * .7) / .016 : 0; prev = f;
    const s = d.step(f, hold ? hold(t) : false); if (s) out.push(Object.assign({ t }, s));
  }
  return out;
}
const ease = (t, a, b) => { const k = M.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
test('golpe livre: um só por movimento, com direção e força', () => {
  const right = run('swing', t => [-120 * ease(t, 800, 1050), 10, 0]); assert.equal(right.length, 1); assert.ok(right[0].x > .9 && right[0].p > .3);
  const left = run('swing', t => [120 * ease(t, 800, 1050), 10, 0]); assert.equal(left.length, 1); assert.ok(left[0].x < -.9);
  const down = run('swing', t => [0, 60 - 100 * ease(t, 800, 1000), 0]); assert.equal(down.length, 1); assert.ok(down[0].y < -.9);
  assert.equal(run('swing', t => [20 * Math.sin(t / 400), 10 + 8 * Math.sin(t / 300), 0]).length, 0, 'mão mexendo devagar não é golpe');
  const slow = run('swing', t => [-120 * ease(t, 800, 1250), 10, 0])[0]; assert.ok(slow.p < right[0].p, 'mais devagar = mais fraco');
});
test('taco: leva para trás, volta e bate uma vez; recuo menor = mais fraco', () => {
  const hit = d => run('club', t => [0, -40 + d * (ease(t, 300, 1100) - ease(t, 1200, 1450) * 1.4), 0], t => t > 100 && t < 2300);
  const big = hit(100), small = hit(40); assert.equal(big.length, 1); assert.equal(small.length, 1); assert.ok(big[0].p > small[0].p + .2);
  assert.equal(run('club', t => [0, -40 + 100 * ease(t, 300, 1100) - 100 * ease(t, 1200, 1450), 0], () => false).length, 0, 'sem segurar o botão não bate');
});
test('arremesso: sai ao soltar; com auto sai no fim do golpe', () => {
  const path = t => [0, 70 - 80 * ease(t, 900, 1080), 0];
  const a = run('throw', path, t => t > 200 && t < 1090); assert.equal(a.length, 1); assert.ok(a[0].p > .4 && a[0].y < 0);
  const b = run('throw', path, t => t > 200, -1); assert.equal(b.length, 1); assert.ok(b[0].t < 1300);
});

// ---- motor com um jogo mínimo ----
const Mini = {
  levels: [{ id: 'a', name: 'A', short: 'a', how: ['x'] }, { id: 'b', name: 'B', short: 'b', how: ['x'], solo: true }], seats: 3, cpu: { min: 1, max: 2, def: 0 }, length: { label: 'N', values: [1, 2], def: 1 },
  create: (e, o) => ({ n: e.map(() => 0), sw: e.map(() => 0), o, seen: [] }), step(w, ins) { w.drag = ins[0].drag; ins.forEach((i, s) => { if (i.press) w.n[s]++; if (i.swing) w.sw[s]++; if (i.taps) w.seen.push(i.taps); }); if (w.end) w.result = { order: [0], winners: [0], scores: { 0: 'x' } }; },
  bot: () => ({ press: true }), turn: w => (w.turnOf === undefined ? -1 : w.turnOf), snapshot: w => ({ n: w.n }), private: () => ({ mode: 'swing' }),
};
function room(n, tv = 1) {
  const players = Array.from({ length: n }, (_, i) => ({ pid: 'p' + i, name: 'N' + i, color: 'c' + i })), online = new Set(players.map(p => p.pid));
  const api = { players, byPid: id => players.find(p => p.pid === id), colorInfo: () => ({ hex: '#123456' }), onlinePids: () => online, tvCount: () => tv, broadcast() {}, stream() {}, setEvent() {} };
  const g = make({ id: 'mini', name: 'Mini' }, Mini).create(api); g.start(); return { g, players, online, v: (i, t = 'phone') => g.view(i >= 0 ? players[i] : null, t), act: (i, m) => g.action(players[i], m) };
}
const until = async (fn, ms = 6000) => { const e = Date.now() + ms; while (!fn()) { if (Date.now() > e) throw new Error('tempo esgotado'); await new Promise(r => setTimeout(r, 15)); } };
test('sozinho ganha um rival de CPU, menos no campo solo; só o primeiro mexe nas opções', () => {
  const r = room(2); assert.equal(r.v(0).cpus, 0); r.act(1, { t: 'mo-level', v: 1 }); assert.equal(r.v(0).level, 0); r.act(1, { t: 'mo-seat' });
  assert.equal(r.v(0).cpus, 1); r.act(0, { t: 'mo-level', v: 1 }); assert.equal(r.v(0).cpus, 0); r.act(0, { t: 'mo-cpus', v: 9 }); assert.equal(r.v(0).cpus, 2); r.g.destroy();
});
test('partida: pronto, contagem, entradas sem repetição, queda da vez, pódio e revanche', async t => {
  const r = room(2); t.after(() => r.g.destroy()); r.act(0, { t: 'mo-start' }); const id = r.v(0).matchId; r.g.tvAction({ t: 'mo-tv-ready', matchId: id });
  await until(() => r.g._debug.phase === 'ready'); r.act(0, { t: 'mo-ready', matchId: id }); await new Promise(x => setTimeout(x, 80)); assert.equal(r.g._debug.phase, 'ready', 'espera o segundo');
  r.act(1, { t: 'mo-ready', matchId: 'velho' }); r.act(1, { t: 'mo-ready', matchId: id, touch: 1 }); await until(() => r.g._debug.phase === 'playing');
  const w = r.g._debug.world, send = m => r.g.input(r.players[0], Object.assign({ t: 'input', matchId: id, on: 1, h: 0 }, m)), wait = () => new Promise(x => setTimeout(x, 50));
  for (let i = 0; i < 4; i++) { send({ h: 1, s: [5, .5, 3, 4, 9], k: 'l' }); await wait(); } send({}); await wait();
  assert.equal(w.n[0], 1); assert.equal(w.sw[0], 1, 'o mesmo golpe reenviado conta uma vez'); assert.deepEqual(w.seen, ['l']);
  send({ y: NaN, ax: 'x', s: [6, Infinity, null, {}, 1], u: 1e9 }); await wait(); assert.equal(w.sw[0], 2);
  for (const [d, out] of [[.4, .4], [7, 1], [-2, 0], ['x', null], [NaN, null], [undefined, null]]) { send({ h: 1, d }); await wait(); assert.equal(w.drag, out, 'drag ' + d); } send({}); await wait();
  w.turnOf = 1; r.online.delete('p1'); assert.equal(r.v(1).me.cpu, false);
  r.players.splice(1, 1); r.g.onPlayerLeave('p1'); await wait(); assert.ok(w.n[1] > 0, 'quem saiu vira CPU');
  w.end = true; await until(() => r.g._debug.phase === 'results'); assert.deepEqual(r.v(0).final.order, [0, 1]); r.act(0, { t: 'mo-again' }); assert.equal(r.g._debug.phase, 'loading'); assert.notEqual(r.v(0).matchId, id);
});
test('sem TV volta para a preparação; restaurar não volta no meio da partida', async t => {
  const r = room(1, 0); t.after(() => r.g.destroy()); r.act(0, { t: 'mo-start' }); assert.equal(r.g._debug.phase, 'loading');
  const d = r.g.serialize(), q = room(1); q.g.restore(d); assert.equal(q.g._debug.phase, 'setup'); assert.match(q.v(0).error, /reiniciou/);
  await until(() => r.g._debug.phase === 'setup', 8000); assert.match(r.v(0).error, /Nenhuma TV/);
});
