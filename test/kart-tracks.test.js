'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const W = require('../shared/kart/world');
const Sim = require('../shared/kart/simulation');
const Cpu = require('../games/kart/cpu');
const Kart = require('../games/kart/game');

const STEP = 1 / 60;
function random(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function grid(bots) { return [0, 1, 2, 3].map(i => ({ pid: 'k' + i, name: 'k' + i, color: '#fff', bot: i >= 4 - bots })); }
function drive(mode, map, level, seed) {
  const world = Sim.createMatch(grid(4), mode, map), rnd = random(seed), brains = world.karts.map(() => Cpu.createBrain(level, rnd));
  let used = 0, steps = 0;
  while (!world.finished && steps++ < 60 * 200) {
    const input = {};
    world.karts.forEach((k, i) => { input[k.pid] = Cpu.think(world, k, brains[i], STEP); if (input[k.pid].item) used++; });
    Sim.step(world, input, STEP);
  }
  return { world, used, seconds: steps * STEP };
}

test('pistas: ao menos 3 corridas e 2 arenas, com id e nome próprios', () => {
  assert.ok(W.RACES.length >= 3); assert.ok(W.BATTLES.length >= 2);
  const all = W.RACES.concat(W.BATTLES);
  assert.equal(new Set(all.map(m => m.id)).size, all.length);
  assert.equal(new Set(all.map(m => m.name)).size, all.length);
});

for (const map of W.RACES) {
  test(`pista ${map.name}: traçado fechado, sem trechos colados nem curva impossível`, () => {
    const T = map.track, n = T.length;
    let length = 0;
    for (let i = 0; i < n; i++) length += Math.hypot(T[i].x - T[(i + 1) % n].x, T[i].z - T[(i + 1) % n].z);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const gap = Math.min(Math.abs(i - j), n - Math.abs(i - j)) * length / n;
      if (gap >= 55) assert.ok(Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z) >= 26, `trechos ${i} e ${j} colados`);
    }
    for (let i = 0; i < n; i++) {
      const turn = map.point(i / n + .012).heading - map.point(i / n - .012).heading;
      assert.ok(length * .024 / Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) >= 13, `curva fechada demais em ${i}`);
    }
    for (const kind of ['spawns', 'boosts', 'pickups']) for (const p of map[kind]) assert.ok(map.nearest(p.x, p.z).distance <= 8, `${kind} fora da pista`);
    assert.equal(map.spawns.length, 4);
  });
  test(`pista ${map.name}: a CPU termina as 3 voltas nos três níveis`, () => {
    for (const level of [0, 1, 2]) {
      const { world } = drive('race', map.id, level, 7 + level);
      assert.equal(world.finished, true);
      assert.ok(world.karts.some(k => k.finished && k.finishTime > 20), `nível ${level}: ninguém terminou`);
      assert.ok(world.karts.every(k => k.lap >= 1), `nível ${level}: alguém ficou preso`);
    }
  });
}

for (const map of W.BATTLES) test(`arena ${map.name}: largada em chão firme e a CPU briga de verdade`, () => {
  for (const p of map.spawns) for (const h of map.hazards || []) assert.ok(Math.hypot(p.x - h.x, p.z - h.z) > h.radius, 'largada no perigo');
  const { world, used } = drive('battle', map.id, 1, 11);
  assert.equal(world.finished, true);
  assert.ok(used > 5, 'a CPU usa itens');
  assert.ok(world.karts.reduce((n, k) => n + k.kills, 0) > 0, 'alguém pontua');
});

test('largada turbo: só para quem aperta A bem na hora do JÁ', () => {
  function start(pressed, wait) {
    const world = Sim.createMatch(grid(0), 'race');
    for (let i = 0; i < Math.round((wait || 0) / STEP); i++) Sim.step(world, {}, STEP);
    Sim.step(world, { k0: { throttle: true, active: true, pressed } }, STEP);
    return world.karts[0].boost > 0;
  }
  assert.equal(start(-.2), true, 'no tempo certo');
  assert.equal(start(.1, .1), true, 'logo depois do JÁ');
  assert.equal(start(-2), false, 'segurando desde a contagem');
  assert.equal(start(.8, .8), false, 'tarde');
  assert.equal(start(undefined), false, 'sem informação');
});

function room(names) {
  const players = names.map(pid => ({ pid, name: pid, color: 'roxo' }));
  const game = Kart.create({ players, colorInfo: () => ({ hex: '#a855f7' }), byPid: pid => players.find(p => p.pid === pid), setEvent() {}, broadcast() {}, stream() {}, exit() {} });
  game.start();
  return { game, players, view: () => game.view(null, 'tv') };
}
test('preparação: só o primeiro piloto muda pista, rivais e nível', () => {
  const { game, players, view } = room(['a', 'b']);
  try {
    assert.equal(view().cpuCount, 3);
    game.action(players[1], { t: 'kart-track', id: 'neve' }); game.action(players[1], { t: 'kart-cpus', n: 0 }); game.action(players[1], { t: 'kart-level', n: 2 });
    assert.notEqual(view().trackChoice, 'neve'); assert.equal(view().cpuCount, 3); assert.equal(view().cpuLevel, 1);
    game.action(players[0], { t: 'kart-track', id: 'neve' }); game.action(players[0], { t: 'kart-cpus', n: 1 }); game.action(players[0], { t: 'kart-level', n: 2 });
    assert.equal(view().track, 'neve'); assert.equal(view().cpuCount, 1); assert.equal(view().cpuLevel, 2);
    for (const bad of [{ t: 'kart-track', id: 'lua' }, { t: 'kart-track', id: 'caldeira' }, { t: 'kart-cpus', n: 9 }, { t: 'kart-cpus', n: 1.5 }, { t: 'kart-level', n: -1 }]) game.action(players[0], bad);
    assert.equal(view().track, 'neve'); assert.equal(view().cpuCount, 1); assert.equal(view().cpuLevel, 2);
    game.action(players[0], { t: 'kart-track', id: 'sorteio' });
    assert.equal(view().trackChoice, 'sorteio');
  } finally { game.destroy(); }
});

function phone(answer) {
  const window = { MotionSensor: { centered: 0, request: () => Promise.resolve(answer), center() { this.centered++; } } }, saved = {};
  const ARCADE = { register(_, g) { this.phone = g.phone; }, redraw() {}, send() {} };
  vm.runInNewContext(fs.readFileSync('games/kart/phone.js', 'utf8'), { window, ARCADE, document: {}, navigator: {}, localStorage: { getItem: k => saved[k] || null, setItem: (k, v) => { saved[k] = v; } } });
  return { ARCADE, saved, sensor: window.MotionSensor };
}
test('volante: zona morta, curva suave, simétrico e no máximo ±1', () => {
  const steer = phone('ok').ARCADE.kartTilt;
  for (const quiet of [0, 2.9, -2.9, 360, NaN, undefined]) assert.equal(steer(quiet), 0, String(quiet));
  assert.equal(steer(34), 1); assert.equal(steer(90), 1); assert.equal(steer(-60), -1);
  assert.equal(steer(350), steer(-10), 'dá a volta em 360°');
  let last = 0;
  for (let r = 3; r <= 34; r++) { const v = steer(r); assert.ok(v >= last && v - last < .08, 'sem saltos em ' + r); assert.equal(steer(-r) + v, 0); last = v; }
  assert.ok(steer(12) < .3, 'pouca inclinação, curva leve');
});
test('volante: vem ligado, o PRONTO pede o sensor e só a chave da tela desliga para a próxima vez', async () => {
  for (const answer of ['ok', 'denied', 'none']) {
    const p = phone(answer);
    p.ARCADE.phone.act('kart-ready', { dataset: {} }, { send() {} });
    await new Promise(setImmediate);
    assert.equal(p.saved.kart_tilt, undefined, answer + ': sensor negado não grava nada');
    assert.equal(p.sensor.centered, answer === 'ok' ? 1 : 0);
    assert.equal(p.sensor.wheel, true);
    if (answer !== 'ok') continue;
    p.ARCADE.phone.act('kart-tilt', { dataset: {} }, { send() {} });
    assert.equal(p.saved.kart_tilt, '0');
  }
});
