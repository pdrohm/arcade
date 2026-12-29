// Esqui: o celular deitado na mão são os esquis. z = metros descidos, x = distância do meio da pista (direita +),
// y = altura acima da neve. As curvas e lombadas da pista (centre/height) são fórmulas: a TV faz a mesma conta.
'use strict';
const { clamp, r2, wobble, rank } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const W = 9, EDGE = 12, GR = 15, LEN = { slalom: 1080, corrida: 1240, avalanche: 3200, manobras: 1080 };
const PLACE = [10, 7, 5, 3], PEN = 3, NAMES = { U: 'MORTAL', D: 'MORTAL DE FRENTE', L: 'GIRO 360', R: 'GIRO 360' };
const RAMP = { j: { w: 2.6, d: 7, h: 1.7, vy: 6.2 }, k: { w: 4.6, d: 11, h: 3, vy: 10.5 } };
const slope = (a, z) => (z < 80 ? z / 80 : 1) * (a[0] / 92 * Math.cos(z / 92 + a[1]) + a[2] / 43 * Math.cos(z / 43 + a[3]));   // para onde a pista vira
const clockText = s => { const t = Math.max(0, s), m = Math.floor(t / 60), r = (t % 60).toFixed(1); return m + ':' + (t % 60 < 10 ? '0' : '') + r.replace('.', ','); };
const feel = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };

// Objetos: [tipo, x, z, …]. g porta (meia abertura, cor), r pedra, a árvore, l tronco, s boneco de neve, i gelo, b turbo, j rampa, k rampa gigante, t estrela
function build(w) {
  const R = w.rnd, L = w.L = LEN[w.level], o = []; let z = 70, side = R() < .5 ? -1 : 1, n = 0;
  w.a = [12 + R() * 6, R() * 6.28, 3 + R() * 2.5, R() * 6.28, R() * 6.28].map(r2);
  if (w.level === 'slalom') {
    let gap = 40;
    while (z < L - 40) {
      o.push(['g', r2(side * (2.4 + R() * 3.6)), Math.round(z), 2.7, n % 2]); n++;
      if (n % 9 === 0) { z += 26; o.push(['j', 0, Math.round(z)]); z += 44; } else z += gap;
      side = R() < .86 ? -side : side; gap = Math.max(31, gap - .5);
    }
  } else if (w.level === 'manobras') {
    while (z < L - 60) {
      o.push(['k', 0, Math.round(z + 50)]);
      for (let i = 0; i < 4; i++) o.push(['t', r2(side * (5.5 - i * 1.6)), Math.round(z + 4 + i * 9)]);
      side = -side; z += 142;
    }
  } else {
    const wild = w.level === 'avalanche'; z = 90;
    while (z < L - 60) {
      const d = Math.min(1, z / (wild ? 1500 : L)), q = R(), x = (R() * 2 - 1) * 6.4;
      if (q < .16) { o.push(['j', r2(x * .6), Math.round(z)]); o.push(['b', r2(x * .6), Math.round(z + 40)]); z += 22; }
      else if (q < .3) { o.push(['b', r2(x), Math.round(z)]); if (R() < .7) o.push(['s', r2(clamp(x + (x > 0 ? -4 : 4), -7, 7)), Math.round(z + 4)]); }
      else if (q < .42) o.push(['i', r2(x * .7), Math.round(z)]);
      else if (q < .56) o.push(['l', r2(x * .7), Math.round(z)]);
      else {   // fileira com uma passagem livre
        const free = (R() * 2 - 1) * 6, m = 2 + Math.round(R() * (1 + d));
        for (let i = 0; i < m; i++) { const px = -7.5 + 15 * (i + R() * .8) / m; if (Math.abs(px - free) > 2.4) o.push([R() < .4 ? 'a' : R() < .6 ? 'r' : 's', r2(px), Math.round(z + R() * 6)]); }
      }
      z += 27 - d * 8 + R() * 6;
    }
  }
  w.obs = o.sort((a, b) => a[2] - b[2]); w.sceneId = (w.sceneId || 0) + 1;
}
function reset(w) {
  build(w); w.st = 'go'; w.wait = 1.4; w.run = 0; w.left = null; w.av = -46; w.avv = 15; w.outs = 0; w.fin = 0;
  const n = w.ps.length;
  w.ps.forEach((p, i) => Object.assign(p, { x: (i - (n - 1) / 2) * 3.2, y: 0, z: 0, v: 0, vx: 0, vy: 0, steer: 0, tuck: 0, fall: 0, inv: 0, boost: 0, flow: 0, pop: 0, popped: false, air: false, tr: '', ta: 0, td: 1, q: '', jump: null, quiet: 0, done: 0, pen: 0, out: false, oi: 0, gate: 0, hit: 0, pts: 0, grab: false, hop: 0, bot: {} }));
}
function create(entrants, o) {
  const w = {
    level: LEN[o.level] ? o.level : 'slalom', rounds: o.length || 1, round: 1, rnd: o.rnd, time: 0, fx: [], say: null, result: null, sceneId: 0,
    ps: entrants.map(e => ({ slot: e.slot, name: e.name, cpu: e.bot, total: 0, best: 0 })),
  };
  w.views = w.ps.filter(p => !p.cpu).map(p => p.slot); if (!w.views.length) w.views = [0];
  reset(w); return w;
}
function tumble(w, p) {
  if (p.inv > 0) return;
  p.fall = 1.15; p.inv = 2.6; p.tr = ''; p.q = ''; p.flow = 0; p.boost = 0; p.jump = null; p.vx *= .2; feel(p, 'bad'); w.fx.push({ k: 'fall', slot: p.slot, x: r2(p.x), y: r2(p.y), z: r2(p.z) });
}
function leap(w, p, vy, big) { p.air = true; p.vy = vy; p.jump = { pts: 0, n: 0, big }; p.grab = false; w.fx.push({ k: 'jump', slot: p.slot, big: big ? 1 : 0 }); }
const airLeft = p => (p.vy + Math.sqrt(Math.max(0, p.vy * p.vy + 2 * GR * Math.max(0, p.y)))) / GR;
function trick(w, p, k, pow) {
  if (p.tr) { if (p.ta > .45) p.q = k; return; }
  p.tr = k; p.ta = 0; p.td = .68 - pow * .22; feel(p, 'hit'); w.fx.push({ k: 'trick', slot: p.slot });
}
function land(w, p) {
  p.air = false; p.y = 0; p.vy = 0; const j = p.jump, half = p.tr && p.ta > .62; p.jump = null; p.popped = false;
  if (p.tr && !half) { w.fx.push({ k: 'crash', slot: p.slot }); p.inv = 0; tumble(w, p); return; }
  if (half && j) { j.n++; j.pts += 50; } p.tr = ''; p.q = '';
  if (!j) return;
  const grabbed = Math.round((p.gt || 0) * 60); p.gt = 0;
  if (j.n || (j.big && grabbed > 20)) {
    let v = Math.round((j.pts * (1 + .5 * Math.max(0, j.n - 1)) + grabbed) / 10) * 10; const clean = !half && Math.abs(p.steer) < .4;
    if (clean) v += 50;
    if (w.level === 'manobras') { p.pts += v; feel(p, j.n > 1 ? 'great' : 'good'); w.fx.push({ k: 'pts', slot: p.slot, n: v, t: half ? 'NO SUSTO' : j.n > 2 ? 'INCRÍVEL!' : clean ? 'PERFEITO!' : 'BOA!' }); }
    else { p.boost = Math.max(p.boost, .7 + j.n * .5); feel(p, 'great'); w.fx.push({ k: 'turbo', slot: p.slot, t: 'MANOBRA!' }); }
  } else w.fx.push({ k: 'land', slot: p.slot });
}
// passou por um objeto?
function touchObs(w, p, o, z0) {
  const k = o[0], dx = Math.abs(p.x - o[1]), at = z0 < o[2] && p.z >= o[2];
  if (k === 'g') {
    if (!at) return; p.gate++;
    if (dx < o[3] + .35) { p.flow = Math.min(6, p.flow + .7); p.streak = (p.streak || 0) + 1; feel(p, 'tick'); w.fx.push({ k: 'gate', slot: p.slot, n: p.streak }); }
    else { p.pen += PEN; p.flow = 0; p.streak = 0; feel(p, 'bad'); w.fx.push({ k: 'miss', slot: p.slot }); }
  } else if (k === 'j' || k === 'k') {
    const r = RAMP[k], s = (p.z - o[2]) / r.d;
    if (dx < r.w + .3 && s >= 0 && !p.air && p.fall <= 0) {
      if (s < 1) { p.y = Math.max(p.y, s * r.h); p.ramp = true; }
      else if (z0 - o[2] < r.d) { const f = clamp(p.v / 24, .6, 1.25); p.y = r.h; p.ramp = false; leap(w, p, r.vy * f + p.pop * (k === 'k' ? 4.4 : 2.8), k === 'k'); p.popped = p.pop > 0; p.lip = w.time; if (p.pop) { feel(p, 'pull'); w.fx.push({ k: 'pop', slot: p.slot }); } p.pop = 0; }
    }
  } else if (k === 'b') { if (at && dx < 1.9 && p.y < 1) { p.boost = 1.5; feel(p, 'good'); w.fx.push({ k: 'turbo', slot: p.slot, t: '' }); } }
  else if (k === 't') { if (at && dx < 1.5) { p.pts += 20; feel(p, 'tick'); w.fx.push({ k: 'star', slot: p.slot, n: 20 }); p.got = (p.got || []).concat(w.obs.indexOf(o)).slice(-4); } }
  else if (k === 'i') { if (dx < 3.4 && p.z > o[2] - 5 && p.z < o[2] + 5 && !p.air) p.ice = true; }
  else if (at && p.inv <= 0) {
    const half = k === 'l' ? 1.9 : k === 'r' ? .8 : k === 's' ? .75 : .45, top = k === 'l' ? .35 : k === 'r' ? 1 : k === 's' ? 1.5 : 4;
    if (dx > half + .45 || p.y > top) { if (p.y > top && dx < half) w.fx.push({ k: 'over', slot: p.slot }); return; }
    if (k === 's') { p.v *= .7; p.hitS = (p.hitS || []).concat(w.obs.indexOf(o)).slice(-3); feel(p, 'hit'); w.fx.push({ k: 'snow', slot: p.slot, x: o[1], z: o[2] }); }
    else if (dx > half * .6 + .1) { p.v *= .62; p.vx = (p.x > o[1] ? 1 : -1) * 6; p.inv = .5; feel(p, 'hit'); w.fx.push({ k: 'graze', slot: p.slot }); }
    else tumble(w, p);
  }
}
function drive(w, p, i, dt, lead) {
  const live = i.on && p.fall <= 0 && !p.done, rough = Math.abs(p.x) > W;
  p.fall = Math.max(0, p.fall - dt); p.inv = Math.max(0, p.inv - dt); p.boost = Math.max(0, p.boost - dt); p.quiet = Math.max(0, p.quiet - dt); p.hit = Math.max(0, p.hit - dt);
  const raw = Math.abs(i.roll) < 2 ? 0 : i.roll / (i.touch ? 30 : 32), want = live ? clamp(raw, -1, 1) : 0; p.steer += (want - p.steer) * Math.min(1, dt * 14);
  let fwd = live ? clamp((i.touch ? i.pitch : -i.pitch) / 22, -1, 1) : 0; if (Math.abs(fwd) < .12) fwd = 0; if (p.quiet > 0) fwd = Math.max(0, fwd);
  p.tuck += (fwd - p.tuck) * Math.min(1, dt * 9);
  // golpes: na neve = pulo; na rampa = impulso; no ar = manobra
  if (live) {
    const s = i.swing, up = s && s.y > .45; if (s) p.quiet = .55;
    if (p.air) {
      if ((up || i.press) && !p.popped && p.jump && w.time - (p.lip || -9) < .16 + LAG) { p.popped = true; p.vy += (p.jump.big ? 4 : 2.4) * (s ? .5 + s.p * .5 : .7); w.fx.push({ k: 'pop', slot: p.slot }); }
      else if (i.press && p.jump && !p.tr) trick(w, p, p.jump.n % 2 ? 'L' : 'U', .4);   // o botão também faz manobra
      else if (s && p.jump && !p.small) trick(w, p, Math.abs(s.x) > Math.abs(s.y) ? (s.x > 0 ? 'R' : 'L') : s.y > 0 ? 'U' : 'D', s.p);
      p.grab = i.hold && !p.tr; if (p.grab) p.gt = (p.gt || 0) + dt;
    } else if (up || i.press) {
      const r = w.obs.find(o => RAMP[o[0]] && o[2] + RAMP[o[0]].d > p.z && o[2] - p.z < 9 && Math.abs(o[1] - p.x) < RAMP[o[0]].w + 1);
      if (r) p.pop = Math.max(p.pop, s ? .45 + s.p * .55 : .65); else if (p.y <= 0) { leap(w, p, 4.7, false); p.small = true; p.jump = null; }
    }
  }
  const catchUp = w.level === 'corrida' && w.ps.length > 1 ? clamp((lead - p.z) * .035, 0, 2.6) : 0;
  let vm = 22 + (p.tuck > 0 ? p.tuck * 6.5 : p.tuck * 13) + p.flow + catchUp - Math.abs(p.steer) * 1.6 + (p.boost > 0 ? 9 : 0);
  if (!i.on) vm = 16; if (rough && !p.air) vm = Math.min(vm, 11); if (p.fall > 0) vm = 3; if (p.done) vm = 0;
  p.v += (vm - p.v) * Math.min(1, dt * (p.fall > 0 ? 5 : p.done ? 1.6 : vm < p.v ? 1.5 : p.boost > 0 ? 3 : .75)); if (!p.done) p.v = Math.max(p.v, 2);
  const tx = p.steer * (4.5 + p.v * .4), g = p.air ? 1.3 : p.ice ? 1.4 : 7; p.vx += (tx - p.vx) * Math.min(1, g * dt); p.ice = false;
  p.x += (p.vx - slope(w.a, p.z) * p.v * (i.on ? .38 : .1)) * dt;
  if (Math.abs(p.x) > EDGE) { p.x = clamp(p.x, -EDGE, EDGE); p.vx *= -.3; }
  if (!i.on) p.x += clamp(-p.x, -3, 3) * dt;
  const z0 = p.z; p.z += p.v * dt;
  if (p.air) { p.vy -= GR * dt; p.y += p.vy * dt; if (p.y <= 0 && p.vy < 0) { p.small ? (p.small = false, p.air = false, p.y = 0) : land(w, p); } } else p.y = 0;
  if (p.tr) { p.ta += dt / p.td; if (p.ta >= 1) { const j = p.jump; if (j) { j.n++; j.pts += j.last === p.tr ? 70 : 100; j.last = p.tr; w.fx.push({ k: 'name', slot: p.slot, t: NAMES[p.tr] + (j.n > 1 ? ' ×' + j.n : '') }); } p.tr = ''; if (p.q) { const q = p.q; p.q = ''; trick(w, p, q, .5); } } }
  if (p.done) return;
  while (p.oi < w.obs.length && w.obs[p.oi][2] < p.z - 14) p.oi++;
  for (let n = p.oi; n < w.obs.length && w.obs[n][2] < p.z + 6; n++) touchObs(w, p, w.obs[n], z0);
}
function endRun(w) {
  w.st = 'end'; w.wait = w.round < w.rounds ? 5 : 3; w.left = null; const lv = w.level, many = w.ps.length > 1;
  for (const p of w.ps) if (!p.done && lv !== 'avalanche') p.done = w.run + (w.L - p.z) / 20;
  const by = lv === 'manobras' ? p => -p.pts : lv === 'avalanche' ? p => -(p.out ? p.outAt : 1e6 + p.z) : p => p.done + p.pen, list = w.ps.slice().sort((a, b) => by(a) - by(b) || a.slot - b.slot);
  list.forEach((p, i) => {
    p.gain = lv === 'manobras' ? p.pts : lv === 'slalom' ? r2(p.done + p.pen) : many ? PLACE[i] : lv === 'corrida' ? r2(p.done) : Math.round(p.z);
    p.total = r2(p.total + p.gain); p.best = Math.max(p.best, Math.round(p.z));
  });
  w.table = list.map(p => p.slot); w.say = { t: many ? list[0].name.toUpperCase() + ' LEVOU ESTA!' : 'DESCIDA COMPLETA!', s: w.round < w.rounds ? 'Vem aí a descida ' + (w.round + 1) + ' de ' + w.rounds : 'Fim das descidas', slot: list[0].slot };
  if (many) feel(list[0], 'win');
}
const isTime = w => w.level === 'slalom' || (w.level === 'corrida' && w.ps.length < 2);
function unit(w, v) { return isTime(w) ? clockText(v) : w.level === 'avalanche' && w.ps.length < 2 ? Math.round(v) + ' m' : Math.round(v) + (Math.round(v) === 1 ? ' ponto' : ' pontos'); }
function step(w, ins, dt) {
  w.time += dt;
  if (w.st === 'go') { w.wait -= dt; if (w.wait <= 0) { w.st = 'run'; if (w.level === 'avalanche') w.say = { t: 'FUJA!', s: 'A avalanche vem atrás de você', color: '#f0443a' }; else w.say = { t: 'VALENDO!', s: w.rounds > 1 ? 'Descida ' + w.round + ' de ' + w.rounds : '' }; } return; }
  if (w.st === 'end' && (w.wait -= dt) <= 0) {
    if (w.round < w.rounds) { w.round++; reset(w); }
    else if (!w.result) { const sc = {}; for (const p of w.ps) sc[p.slot] = p.total; w.result = rank(sc, v => unit(w, v), isTime(w)); }
    return;
  }
  if (w.st === 'run') w.run += dt;
  const lead = Math.max(...w.ps.map(p => (p.out ? 0 : p.z)));
  for (const p of w.ps) if (!p.out) drive(w, p, w.st === 'run' ? ins[p.slot] : Object.assign({}, ins[p.slot], { on: true, roll: 0, pitch: 0, swing: null, press: false, hold: false }), dt, lead);
  if (w.level === 'corrida' || w.level === 'avalanche') for (const a of w.ps) for (const b of w.ps) if (a.slot < b.slot && !a.out && !b.out && !a.done && !b.done && Math.abs(a.z - b.z) < 1.7 && Math.abs(a.x - b.x) < 1.15 && Math.abs(a.y - b.y) < 1) {
    const s = a.x > b.x || (a.x === b.x && a.slot % 2) ? 1 : -1; a.x += s * .06; b.x -= s * .06; a.vx = Math.max(Math.abs(a.vx), 3.5) * s; b.vx = -Math.max(Math.abs(b.vx), 3.5) * s;
    if (!a.hit) { feel(a, 'hit'); feel(b, 'hit'); w.fx.push({ k: 'bump', slot: a.slot }); } a.hit = b.hit = .5;
  }
  if (w.st !== 'run') return;
  if (w.level === 'avalanche') {
    const alive = w.ps.filter(p => !p.out), human = alive.some(p => !p.cpu);
    w.avv = Math.min(60, w.avv + dt * (human || w.ps.every(p => p.cpu) ? .2 : 1.6));
    const last = Math.min(...alive.map(p => p.z)); w.av += Math.max(w.avv, last - w.av > 60 ? 27 : 0) * dt;   // não deixa ninguém fugir para sempre
    for (const p of alive) if (p.z - w.av < 0 && w.ps.some(q => !q.out)) { p.out = true; p.outAt = p.z + w.run * .001; feel(p, 'bad'); w.fx.push({ k: 'caught', slot: p.slot }); if (w.ps.length > 1) w.say = { t: 'ENGOLIDO!', s: p.name + ' parou nos ' + Math.round(p.z) + ' m', slot: p.slot }; }
    const left = w.ps.filter(p => !p.out); if (w.ps.length > 1 ? left.length < 2 : !left.length) endRun(w); else if (left.some(p => p.z > w.L - 40)) endRun(w);
    return;
  }
  for (const p of w.ps) if (!p.done && p.z >= w.L) { p.done = w.run - (p.z - w.L) / Math.max(1, p.v); w.fin++; p.place = w.fin; feel(p, 'win'); w.fx.push({ k: 'finish', slot: p.slot, n: w.fin }); if (w.left === null) w.left = 16; }
  if (w.left !== null) w.left -= dt;
  if (w.ps.every(p => p.done) || (w.left !== null && w.left <= 0) || w.run > 170) endRun(w);
}
function bot(w, slot, skill) {
  const p = w.ps[slot], b = p.bot, r = w.rnd, out = {}; if (w.st !== 'run' || p.out || p.done) return out;
  b.t = (b.t || 0) - 1 / 60;
  if (b.t <= 0) {
    b.t = [.3, .2, .12][skill]; const see = p.v * [.9, 1.3, 1.7][skill], near = w.obs.slice(p.oi).filter(o => o[2] > p.z - 4 && o[2] < p.z + Math.max(see, 14));
    if (w.level === 'slalom') { const g = w.obs.slice(p.oi).find(o => o[0] === 'g' && o[2] > p.z + 1); if (g && b.g !== g[2]) { b.g = g[2]; b.e = wobble(r) * [4, 2.6, 1.7][skill]; } b.x = g ? g[1] + b.e : 0; }
    else {
      let best = 1e9; if (b.e === undefined || r() < .1) b.e = wobble(r) * [2.4, 1.1, .5][skill];
      for (let x = -7.5; x <= 7.5; x += 1.5) {
        let c = Math.abs(x - p.x) * .25 + Math.abs(x) * .08;
        for (const o of near) { const d = Math.abs(o[1] - x), k = o[0]; if ('ra'.includes(k) && d < 2) c += 9 - d * 2; else if (k === 's' && d < 1.6) c += 3; else if (k === 'l' && d < 2.8) c += 2.5; else if (k === 'i' && d < 3) c += 1; else if (k === 'b' && d < 1.6) c -= 2 + skill; else if (k === 't' && d < 1.4) c -= 2; else if (RAMP[k] && d < 2) c -= k === 'k' ? 9 : 1.5; }
        if (c < best) { best = c; b.x = x; }
      }
      b.x += b.e;
    }
    const lg = near.find(o => o[0] === 'l' && Math.abs(o[1] - p.x) < 2.4 && o[2] > p.z); b.hop = lg && r() < [.4, .75, .95][skill] ? lg[2] : 0;
    const rp = near.find(o => RAMP[o[0]] && o[2] + RAMP[o[0]].d > p.z && Math.abs(o[1] - p.x) < RAMP[o[0]].w); b.pop = rp && b.did !== rp[2] ? rp[2] + RAMP[rp[0]].d : 0; b.rp = rp ? rp[2] : 0;
  }
  out.roll = clamp((b.x - p.x) * 11 - p.vx * 1.6 + slope(w.a, p.z) * 14, -34, 34); out.pitch = -[3, 10, 17][skill] * (Math.abs(b.x - p.x) > 3.5 ? .3 : 1);
  if (!p.air) {
    if (b.hop && b.hop - p.z < p.v * .22) { b.hop = 0; out.swing = { p: .5, x: 0, y: 1, tw: 0 }; }
    if (b.pop && b.pop - p.z < 5) { b.did = b.rp; b.pop = 0; if (r() < [.35, .7, .92][skill]) out.swing = { p: .4 + skill * .25, x: 0, y: 1, tw: 0 }; }
    b.n = 0; b.greed = r() < [.12, .07, .04][skill];
  } else if (p.jump && !p.tr && w.time - (p.lip || 0) > .3 && airLeft(p) > (b.greed ? .35 : .72) && b.n < [1, 2, 3][skill] && r() < .12) { b.n++; const a = Math.floor(r() * 4); out.swing = { p: .35 + skill * .25, x: [0, 1, 0, -1][a], y: [1, 0, -1, 0][a], tw: 0 }; }
  return out;
}
function text(w, p) {
  if (w.st === 'end' || w.st === 'go') return w.rounds > 1 || w.st === 'end' ? unit(w, p.total).replace(' pontos', ' pts').replace(' ponto', ' pt') : 'pronto';
  if (w.level === 'slalom') return clockText((p.done || w.run) + p.pen);
  if (w.level === 'manobras') return p.pts + ' pts';
  if (w.level === 'avalanche') return p.out ? 'fora · ' + Math.round(p.z) + ' m' : Math.round(p.z) + ' m';
  if (w.ps.length < 2) return clockText(p.done || w.run);
  return 1 + w.ps.filter(q => (q.done ? !p.done || q.done < p.done : !p.done && q.z > p.z)).length + 'º lugar';
}
module.exports = {
  levels: [
    { id: 'slalom', name: 'Slalom', short: 'Passe entre as bandeiras. Errou, paga 3 segundos.', how: ['Incline o celular para os lados para fazer a curva.', 'Passe no meio das bandeiras: siga a linha azul na neve.', 'Portas seguidas deixam você mais rápido. Porta perdida custa 3 segundos.'] },
    { id: 'corrida', name: 'Corrida livre', short: 'Rampas, gelo, pedras e turbo. O primeiro lá embaixo vence.', how: ['Celular para a frente = mais rápido. Para trás = freia.', 'Passe nas setas amarelas para ganhar turbo.', 'Jogue o celular para cima para pular troncos e voar mais alto na rampa.'] },
    { id: 'avalanche', name: 'Avalanche', short: 'A neve vem atrás. O último de pé vence.', how: ['Não pare: a avalanche fica cada vez mais rápida.', 'Desvie das pedras e das árvores. Cada tombo aproxima a neve.', 'Pule os troncos e use os turbos para abrir distância.'] },
    { id: 'manobras', name: 'Manobras', short: 'Rampas gigantes. Vale mais quem gira mais e cai em pé.', how: ['Na ponta da rampa, jogue o celular para cima: você voa mais alto.', 'No ar, jogue o celular para qualquer lado: cada golpe é uma manobra.', 'Termine a manobra antes de cair, ou leva um tombo.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Descidas', values: [1, 2, 3], def: 1 }, grip: 'flat', gripText: 'Segure o celular deitado na palma da mão, tela para cima, ponta para a TV.', hz: 60,
  create, step, bot, slope,
  turn: () => -1,
  scene: w => ({ n: w.sceneId, lv: w.level, L: w.L, a: w.a, obs: w.obs }),
  snapshot: w => ({
    st: w.st, lv: w.level, vw: w.views, round: w.round, rounds: w.rounds, av: r2(w.av), run: r2(w.run), clock: w.left === null ? null : Math.max(0, r2(w.left)),
    ps: w.ps.map(p => ({ id: p.slot, x: r2(p.x), y: r2(p.y), z: r2(p.z), v: r2(p.v), s: r2(p.steer), tk: r2(p.tuck), tr: p.tr, ta: r2(p.ta), fall: r2(p.fall), inv: p.inv > 0 ? 1 : 0, bo: p.boost > 0 ? 1 : 0, air: p.air && !p.small ? 1 : 0, ok: p.air && p.jump && !p.tr && airLeft(p) > .8 ? 1 : 0, gr: p.grab ? 1 : 0, out: p.out ? 1 : 0, done: p.done ? 1 : 0, got: p.got, hs: p.hitS })),
    txt: w.ps.map(p => text(w, p)), table: w.st === 'end' ? w.table.map(s => [s, unit(w, w.ps[s].total), (isTime(w) ? '' : '+') + unit(w, w.ps[s].gain)]) : undefined,
  }),
  private: (w, slot) => {
    const p = w.ps[slot]; if (p.out) return { mode: 'idle', msg: 'A neve pegou você. Torça pelos outros!', ev: p.ev };
    if (w.st === 'end') return { mode: 'idle', msg: w.round < w.rounds ? 'Já vem a próxima descida.' : 'Olhe o resultado na TV.', ev: p.ev };
    if (p.done) return { mode: 'idle', msg: 'Você chegou!', ev: p.ev };
    return { mode: 'tilt', swing: true, btn: p.air && p.jump ? 'Manobra!' : 'Pular', status: text(w, p), tmsg: 'Olhe para a TV. Arraste para inclinar.', msg: 'Olhe para a TV. Para pular, jogue o celular para cima ou toque.', ev: p.ev };
  },
};
