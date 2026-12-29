// Todo jogo de movimento, de qualquer tipo, passa por aqui: partidas inteiras só de CPU em cada campo,
// entradas malucas, e o formato do que vai para as telas. O que é próprio de cada jogo fica em test/<id>.test.js.
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { REST } = require('../shared/motion/engine');
const DIR = path.join(__dirname, '../games'), DT = 1 / 60, MODES = ['idle', 'point', 'swing', 'club', 'throw', 'punch', 'tilt'], FEEL = ['hit', 'good', 'great', 'bad', 'tick', 'win', 'pull'];
// MOTION_ID=golfe node --test test/motion-games.test.js  → só um jogo
const ids = fs.readdirSync(DIR).filter(id => { if (process.env.MOTION_ID && id !== process.env.MOTION_ID) return false; const f = path.join(DIR, id, 'game.js'); return fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('motion/engine'); });
function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const people = (n, bot) => Array.from({ length: n }, (_, i) => ({ slot: i, bot, name: 'P' + (i + 1), color: '#ffce1f' }));
function sane(v, where) { if (typeof v === 'number') assert.ok(Number.isFinite(v), 'número inválido em ' + where); else if (v && typeof v === 'object') for (const k of Object.keys(v)) sane(v[k], where + '.' + k); }
function look(Sim, w, n) {
  const s = Sim.snapshot(w); sane(s, 'snapshot'); assert.ok(JSON.stringify(s).length < 2600, 'estado grande demais: ' + JSON.stringify(s).length);
  for (let i = 0; i < n; i++) {
    const p = Sim.private(w, i); assert.ok(MODES.includes(p.mode), 'modo ' + p.mode); sane(p, 'private'); assert.ok(JSON.stringify(p).length < 500);
    if (p.ev) assert.ok(FEEL.includes(p.ev.k), 'ev ' + p.ev.k); if (p.pads) assert.ok(p.pads.length <= 4 && p.pads.every(b => b.id.length === 1));
  }
}
function finished(w, n) {
  const r = w.result; assert.ok(r, 'a partida não acabou'); assert.deepEqual(r.order.slice().sort(), people(n).map(p => p.slot)); assert.ok(r.winners.length >= 1 && r.winners.every(s => r.order.includes(s)));
  for (const s of r.order) assert.equal(typeof r.scores[s], 'string');
}
for (const id of ids) {
  const mod = require('../games/' + id + '/game.js'), Sim = mod.sim;
  test(`${id}: contrato e partidas de CPU em todos os campos`, () => {
    assert.equal(mod.meta.id, id); assert.equal(mod.meta.category, 'movimento'); assert.ok(mod.meta.howTo.length >= 2);
    for (const l of Sim.levels) { assert.ok(l.id && l.name && l.short && l.how.length); }
    const lens = Sim.length ? Sim.length.values : [0], floor = l => 1 + (l.solo ? 0 : (Sim.cpu && Sim.cpu.min) || 0);
    Sim.levels.forEach((l, li) => [...new Set([floor(l), Sim.seats])].forEach(n => {
      const w = Sim.create(people(n, true), { level: l.id, length: lens[0], cpuLevel: (li + n) % 3, rnd: rng(li * 31 + n) }); w.fx = w.fx || []; let k = 0;
      while (!w.result && k++ < 60 * 60 * 25) {
        Sim.step(w, people(n).map(p => Object.assign(REST(), { on: true }, Sim.bot(w, p.slot, (li + n) % 3, DT))), DT);
        if (k % 97 === 0) { sane(w.fx, 'fx'); look(Sim, w, n); } w.fx.length = 0; w.say = null;
      }
      finished(w, n); look(Sim, w, n);
      for (let j = 0; j < 220; j++) Sim.step(w, people(n).map(() => REST()), DT);   // o motor segue rodando no fim (outro)
      look(Sim, w, n);
    }));
  });
  test(`${id}: entradas malucas e gente parada não quebram`, () => {
    const r = rng(7), lens = Sim.length ? Sim.length.values : [0];
    for (const l of Sim.levels) {
      const n = Sim.seats, w = Sim.create(people(n, false), { level: l.id, length: lens[lens.length - 1], cpuLevel: 1, rnd: r }); w.fx = w.fx || [];
      const held = Array(n).fill(false);
      for (let k = 0; k < 60 * 40 && !w.result; k++) {
        const ins = people(n).map(p => {
          const i = REST(), h = r() < .03 ? !held[p.slot] : held[p.slot]; i.on = p.slot !== 1; i.touch = p.slot === 0; i.press = h && !held[p.slot]; i.release = !h && held[p.slot]; i.hold = held[p.slot] = h;
          i.yaw = r() * 360 - 180; i.pitch = r() * 180 - 90; i.roll = r() * 360 - 180; i.ax = r() * 2 - 1; i.ay = r() * 2 - 1; i.pull = r() * 180; i.spd = r(); if (r() < .05) i.taps = i.keys = 'lrud'[Math.floor(r() * 4)];
          if (r() < .04) { const a = r() * 6.28; i.swing = { p: r(), x: Math.cos(a), y: Math.sin(a), tw: r() * 2 - 1 }; } return p.slot === 1 ? REST() : i;
        });
        Sim.step(w, ins, DT); if (k % 53 === 0) { sane(w.fx, 'fx'); look(Sim, w, n); } w.fx.length = 0; w.say = null;
      }
    }
  });
}
