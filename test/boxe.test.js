// BOXE: regras da simulação (games/boxe/sim.js), sem servidor e sem relógio.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Sim = require('../games/boxe/sim');
const DT = 1 / 60;

const seq = seed => { let s = seed || 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const rest = o => Object.assign({ on: true, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, keys: '', taps: '', swing: null }, o || {});
const world = (level, bots, o) => Sim.create(bots.map((b, i) => ({ slot: i, name: 'P' + i, bot: !!b, color: '#fff' })), Object.assign({ level, length: 'Média', cpuLevel: 1, rnd: seq() }, o));
const jab = (p, x, y) => ({ p: p || .7, x: x || 0, y: y || 0, tw: 0 });
function run(w, secs, f) {
  const seen = [];
  for (let t = 0, k = 0; t < secs && !w.result; t += DT, k++) { Sim.step(w, w.ps.map((p, i) => (p.bot ? Object.assign(rest(), Sim.bot(w, i, w.skill, DT)) : rest(f && f(i, k, t)))), DT); seen.push(...w.fx.splice(0)); }
  return seen;
}
// duas pessoas, depois do sino
function ring(level) { const w = world(level || 'ringue', [0, 0]); run(w, 1.8); assert.equal(w.fights[0].ph, 'go'); return w; }
// 0 dá um golpe no primeiro passo; 1 faz o que `other` mandar
const once = (w, s, other, secs) => run(w, secs || .8, (i, k, t) => (i ? other && other(k, t) : k ? {} : s));

test('soco acerta quem está aberto; gesto fraco também acerta, só que dói menos', () => {
  const a = ring(), b = ring(); once(a, { swing: jab(.95) }); once(b, { swing: jab(.1) });
  const da = a.ps[1].max - a.ps[1].hp, db = b.ps[1].max - b.ps[1].hp; assert.ok(db > 0); assert.ok(da > db * 1.5);
});
test('o giro do braço escolhe o golpe: direto, cruzado e upper', () => {
  const kind = s => { const w = ring(); once(w, s, null, .1); return w.ps[0].k; };
  assert.equal(kind({ swing: jab(.7, .9, 0) }), 'j', 'sem giro é direto'); assert.equal(kind({ spd: .8, swing: jab(.7, .9, .1) }), 'h'); assert.equal(kind({ spd: .8, swing: jab(.7, 0, .9) }), 'u');
  assert.equal(kind({ touch: true, taps: 'h' }), 'h'); assert.equal(kind({ touch: true, taps: 'u' }), 'u');
});
test('guarda segura o direto; o upper fura a guarda', () => {
  const g = () => ({ hold: true }), a = ring(), fa = once(a, { swing: jab() }, g); assert.ok(fa.some(f => f.k === 'block')); assert.ok(a.ps[1].max - a.ps[1].hp < 1); assert.ok(a.ps[0].open > 0 || a.ps[1].ctr > 0 || a.ps[0].st === 'idle');
  const b = ring(), fb = once(b, { spd: .8, swing: jab(.8, 0, .9) }, g); assert.ok(fb.some(f => f.k === 'hit' && f.how === 'break'));
});
test('inclinar desvia para o lado certo e abre o contra-ataque', () => {
  for (const roll of [35, -35]) {
    const w = ring(); const fx = once(w, { swing: jab() }, () => ({ roll }), .3);
    assert.ok(fx.some(f => f.k === 'dodge')); assert.equal(w.ps[1].hp, w.ps[1].max); assert.equal(Math.sign(w.ps[1].dd || roll), Math.sign(roll)); assert.ok(w.ps[1].ctr > 0);
  }
  const plain = ring(), ctr = ring(); once(plain, { swing: jab() });
  run(ctr, .9, (i, k) => (i ? { swing: k ? null : jab() } : k < 14 ? { roll: 35 } : k === 26 ? { swing: jab() } : {}));
  assert.ok(ctr.ps[1].max - ctr.ps[1].hp > (plain.ps[1].max - plain.ps[1].hp) * 1.2, 'contra-ataque dói mais');
});
test('no toque, os botões desviam', () => { const w = ring(); const fx = once(w, { swing: jab() }, k => ({ touch: true, taps: k === 1 ? 'l' : '' })); assert.ok(fx.some(f => f.k === 'dodge')); });
test('socar sem parar cansa', () => {
  const w = ring(); let low = 100, tired = false; run(w, 6, (i, k) => { low = Math.min(low, w.ps[0].sta); tired = tired || w.ps[0].tired; return i ? {} : { swing: k % 12 ? null : jab() }; });
  assert.ok(low < 10, 'fôlego ' + low); assert.ok(tired, 'golpe sai fraco');
});
test('quem cai levanta sacudindo; quem não sacode perde por nocaute', () => {
  const fall = () => { const w = ring(); w.ps[1].hp = 1; once(w, { swing: jab() }, null, .5); assert.equal(w.ps[1].st, 'down'); return w; };
  const a = fall(); const fx = run(a, 6, (i, k) => (i ? { spd: .6, swing: k % 15 ? null : jab() } : {})); assert.ok(fx.some(f => f.k === 'rise')); assert.ok(a.ps[1].hp > 20);
  const b = fall(); run(b, 20); assert.ok(b.result); assert.deepEqual(b.result.winners, [0]);
});
test('dois parados: a luta acaba empatada pelo tempo', () => { const w = world('ringue', [0, 0], { length: 'Curta' }); run(w, 120); assert.ok(w.result); assert.deepEqual(w.result.winners.slice().sort(), [0, 1]); });
test('esperar o golpe e devolver vence mais do que socar sem parar', () => {
  // atento: vê o golpe .25 s depois, defende, e soca quando o rival abre
  let smart = 0, spam = 0; const N = 6;
  for (let g = 1; g <= N; g++) for (const wise of [true, false]) {
    const w = world('ringue', [0, 1], { rnd: seq(g * 91), length: 'Curta' }); let see = 0, wait = 0, up = 0;
    run(w, 150, () => {
      const me = w.ps[0], o = w.ps[1]; wait -= DT; up += DT; if (me.st === 'down') return { spd: .5, swing: up > .4 ? (up = 0, jab(.6)) : null };
      if (!wise) return { swing: wait <= 0 ? (wait = .22, jab(.6)) : null };
      see = o.st === 'wind' ? see + DT : 0; if (see > .25) return { hold: true };
      if (wait <= 0 && o.st !== 'wind' && (o.open > .1 || me.ctr > 0 || (!o.g && me.sta > 45))) { wait = .32; return { swing: jab(.7) }; } return {};
    });
    if (w.result && w.result.winners.includes(0)) { if (wise) smart++; else spam++; }
  }
  assert.ok(smart >= N - 1, 'atento venceu ' + smart); assert.ok(smart > spam, smart + ' x ' + spam);
});
test('campeonato: quem fica parado perde e a partida acaba', () => { const w = world('campeonato', [0], { length: 'Curta' }); run(w, 400); assert.ok(w.result); assert.equal(w.result.order.length, 1); });
test('treino: golpe certo no tempo pontua; lado errado vale menos', () => {
  const play = flip => {
    const w = world('treino', [0], { length: 'Curta' }), done = {};
    run(w, 60, () => { const now = w.time - .09, n = w.notes.find(x => !done[x.i] && now >= x.t); if (!n) return {}; done[n.i] = 1; const s = flip ? -1 : 1;
      return n.k === 'd' ? { roll: 40 } : n.k === 'g' ? { hold: true } : { spd: .6, swing: jab(.6, n.k === 'l' ? -s : n.k === 'r' ? s : 0, n.k === 'u' ? s : 0) }; });
    assert.ok(w.result); return w.ps[0].score;
  };
  const good = play(false), bad = play(true); assert.ok(good > bad * 1.4, good + ' x ' + bad);
});
