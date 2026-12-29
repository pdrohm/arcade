// O celular vira o objeto do jogo: todo jogo de movimento tem a sua cena, e ela desenha sem número inválido
// na demonstração, no treino e com o que a partida de verdade manda. Desenha num canvas de mentira.
'use strict';
const { test } = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const DIR = path.join(__dirname, '../games'), box = { window: {}, Math, console };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../shared/motion/props.js'), 'utf8'), box);
const P = box.window.MotionProps;
const ids = fs.readdirSync(DIR).filter(id => { const f = path.join(DIR, id, 'game.js'); return fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('motion/engine'); });
function canvas(where) {   // conta os traços e reclama de NaN em qualquer chamada ou propriedade
  const ok = (v, k) => assert.ok(typeof v !== 'number' || Number.isFinite(v), `${where()}: ${k} recebeu ${v}`), c = { n: 0, depth: 0 };
  c.g = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : (...a) => { c.n++; if (k === 'save') c.depth++; if (k === 'restore') c.depth--; a.forEach(v => ok(v, k)); if (k === 'measureText') return { width: 40 }; if (/^create/.test(k)) return { addColorStop() {} }; },
    set: (o, k, v) => { ok(v, k); assert.ok(typeof v !== 'string' || !/NaN|undefined/.test(v), `${where()}: ${k} = ${v}`); o[k] = v; return true; },
  });
  return c;
}
const SIZES = [[360, 520, 110], [320, 380, 130], [740, 230, 90]];
const base = (w, h, top, more) => Object.assign({ w, h, top, t: 0, dt: 1 / 30, o: {}, pc: '#3db4f2', touch: false, asking: false, demo: false, live: true, dim: false, mode: 'idle', btn: '', bar: undefined, prop: undefined, hold: false, press: 9, drag: null, pull: 0, ax: 0, ay: 0, yaw: 0, pitch: 0, roll: 0, spd: 0, crank: undefined, finger: null, aiming: false, shot: null, loose: null, ev: null, u: P.unit(w, h, top) }, more);
const pick = me => ({ mode: me.mode || 'idle', btn: me.btn || '', bar: typeof me.bar === 'number' ? me.bar : undefined, prop: me.prop });

test('todo jogo de movimento tem a sua cena', () => { assert.ok(ids.length >= 14); assert.deepEqual([...P.ids()].sort(), ids.slice().sort()); });
for (const id of ids) {
  test(`${id}: demonstração, treino e partida desenham sem número inválido`, () => {
    const scene = P.make(id); let at = ''; const c = canvas(() => id + ' ' + at);
    const draw = s => { const n = c.n; P.render(c.g, scene, s); assert.ok(c.n > n + 10, id + ' ' + at + ': não desenhou nada'); assert.equal(c.depth, 0, id + ' ' + at + ': save sem restore'); };
    assert.equal(typeof scene.practice, 'function'); assert.equal(typeof scene.demo, 'function');
    for (const [w, h, top] of SIZES) for (const touch of [false, true]) {
      const me = pick(scene.practice(touch)), o = {}, q = {};
      for (let t = 0; t < 5; t += .1) {
        at = `demo ${w}x${h} t=${t.toFixed(1)}`; const s = base(w, h, top, Object.assign({ t, o, touch, asking: true, demo: true, live: false }, me)); scene.demo(t, s); draw(s);
        const k = (t % 1.6) / 1.6, down = k < .7; at = `treino ${w}x${h} t=${t.toFixed(1)}`;
        draw(base(w, h, top, Object.assign({ t, o: q, touch, hold: down, press: k, drag: (me.mode === 'point' || id === 'basquete') && down ? k : null, pull: down ? k * 160 : 0, ax: Math.sin(t), ay: Math.cos(t), yaw: 24 * Math.sin(t), pitch: 15 * Math.cos(t), roll: 60 * Math.sin(t * 2), spd: k, crank: down ? t * 5 : undefined, aiming: touch,
          finger: down ? { x: w / 2, y: top + (h - top) * k, trail: [{ x: w / 2, y: top, a: .5 }] } : null, shot: { n: 1, p: k, x: Math.sin(t), y: Math.cos(t), tw: 0, age: k }, loose: down ? null : { p: 1, age: k - .7 }, ev: { k: ['hit', 'good', 'great', 'bad', 'tick', 'win', 'pull'][Math.floor(t * 3) % 7], age: k } }, me)));
      }
    }
    const Sim = require('../games/' + id + '/game.js').sim; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const l of Sim.levels) {   // o que a partida manda de verdade
      const n = Math.min(2, Sim.seats), w = Sim.create(Array.from({ length: n }, (_, slot) => ({ slot, bot: true, name: 'P' + slot, color: '#ffce1f' })), { level: l.id, length: Sim.length ? Sim.length.values[0] : 0, cpuLevel: 1, rnd }), o = {}; w.fx = w.fx || [];
      const { REST } = require('../shared/motion/engine');
      for (let k = 0; k < 60 * 25 && !w.result; k++) {
        w.fx.length = 0; Sim.step(w, w.ps ? w.ps.map((p, s) => ({ ...REST, on: true, ...Sim.bot(w, s, 1, 1 / 60) })) : Array.from({ length: n }, (_, s) => ({ ...REST, on: true, ...Sim.bot(w, s, 1, 1 / 60) })), 1 / 60);
        if (k % 20 === 0) { at = `partida ${l.id} ${(k / 60).toFixed(1)}s`; const me = Sim.private(w, 0); if (me.tmsg) assert.match(me.tmsg, /[.!?…]$/, me.tmsg); draw(base(360, 520, 110, Object.assign({ t: k / 60, o, touch: k % 40 === 0 }, pick(me)))); }
      }
    }
  });
}
