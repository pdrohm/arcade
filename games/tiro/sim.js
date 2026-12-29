// Tiro ao alvo: barraca de parque com espingarda de rolha. Plano da TV 16×9: u −8…8 (direita), v −4,5…4,5 (cima).
// Todos atiram ao mesmo tempo, um toque = uma rolha, que chega na hora. O acerto é generoso com o alvo bom (olha também onde
// ele estava há um instante, por causa do atraso do celular) e rigoroso com o alvo de placa vermelha: errar o bichinho é fácil.
'use strict';
const { clamp, r2, pick, wobble, rank } = require('../../shared/motion/simkit');
const LEVELS = ['parque', 'pratos', 'faroeste', 'reflexo'], AID = .34, COOL = .14, BACK = 6, COMBO = 4.5;
// alvos: raio e pontos (p < 0: não atire)
const KIND = {
  prato: { r: .46, p: 2 }, pato: { r: .6, p: 1 }, coelho: { r: .52, p: 2 }, ouro: { r: .56, p: 5 }, gato: { r: .5, p: -2 },
  disco: { r: .62, p: 1 }, dourado: { r: .62, p: 5 }, pomba: { r: .5, p: -2 },
  lata: { r: .4, p: 1 }, bandido: { r: .66, p: 2 }, rico: { r: .66, p: 5 }, vovo: { r: .6, p: -3 }, chefe: { r: 1.05, p: 1 }, placa: { r: .85, p: 3 },
};
const ROWS = [{ v: 1.65, s: 1.5, d: 1 }, { v: -.15, s: 1.9, d: -1 }, { v: -1.95, s: 2.5, d: 1 }], EDGE = 8.9;
// Faroeste: vãos onde os bonecos aparecem [u, v] e barris com latas
const SPOTS = [[-4.7, 1.2], [-1.6, 1.2], [1.6, 1.2], [4.7, 1.2], [-4.7, -1.75], [0, -1.85], [4.7, -1.75], [-7.25, -2], [7.25, -2]], CANS = [[-2.55, -2.05], [2.55, -2.05]];
const PANELS = []; for (let i = 0; i < 8; i++) PANELS.push([-5.1 + (i % 4) * 3.4, i < 4 ? .45 : -2.05]);
const SHAPES = [['estrela', 1], ['coração', 0], ['círculo', 0], ['quadrado', 0], ['triângulo', 0], ['losango', 0]], TINTS = [['vermelho', 'vermelha'], ['amarelo', 'amarela'], ['verde', 'verde'], ['azul', 'azul']];
const symName = k => SHAPES[k >> 2][0] + ' ' + TINTS[k & 3][SHAPES[k >> 2][1]];
const TIME = { parque: 40, faroeste: 42 }, WAVES = 6, SIGNALS = 6;
const pts = v => v + (v === 1 || v === -1 ? ' ponto' : ' pontos');

function create(entrants, o) {
  const lv = LEVELS.includes(o.level) ? o.level : 'parque', n = entrants.length;
  const w = { lv, n, rnd: o.rnd, time: 0, fx: [], say: null, result: null, sceneId: 1, rounds: clamp(Math.round(o.length) || 3, 1, 9), round: 0, st: 'go', t: 0, clock: 0, T: [], ids: 1, ups: [], ps: [], sig: null, wave: 0, table: null, boss: null, dbl: false, dirs: [], spawnT: 0, canT: [0, 0] };
  w.ps = entrants.map((e, i) => ({ slot: e.slot, name: e.name, bot: !!e.bot, u: (i - (n - 1) / 2) * 3, v: -1, log: [], cool: 0, want: false, pts: 0, base: 0, row: 0, rowT: 0, lock: 0, ammo: 0, got: 0, shots: 0, hits: 0, hint: '', ev: null, b: null }));
  begin(w); return w;
}
const feel = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const fx = (w, k, o) => w.fx.push(Object.assign({ k }, o));
function begin(w) {
  w.st = 'go'; w.t = 0; w.T = []; w.ups = []; w.sig = null; w.wave = 0; w.table = null; w.boss = null; w.dbl = false; w.dirs = ROWS.map(r => r.d); w.spawnT = 0; w.canT = [0, .6]; w.clock = TIME[w.lv] || 0;
  for (const p of w.ps) { p.base = p.pts; p.row = 0; p.lock = 0; p.want = false; p.ammo = 0; }
  const r = w.round, sub = { parque: ['Acerte tudo, menos os gatinhos', 'Agora as filas mudam de lado', 'Mais rápido!'], pratos: ['Longe vale mais', 'Mais pratos por vez', 'Pratos ligeiros!'], faroeste: ['Bandido sim, vovó não', 'Eles estão mais rápidos', 'A cidade está cheia!'], reflexo: ['Espere o sinal e ache o símbolo', 'Leia a palavra, esqueça a cor', 'Ache o diferente'] }[w.lv];
  w.say = { t: w.rounds > 1 ? 'RODADA ' + (r + 1) : 'PREPARE A ROLHA!', s: sub[Math.min(r, 2)], color: '#ffce1f' };
  if (w.lv === 'parque') for (let i = 0; i < 3; i++) for (let u = -EDGE + 1; u < EDGE; u += gap(w) + w.rnd() * .7) put(w, rowKind(w, i), u, ROWS[i].v, { row: i });
}
function put(w, k, x, y, o) { const q = Object.assign({ id: w.ids++, k, x, y, s: 1, a: 1, old: [], r: KIND[k].r }, o); w.T.push(q); return q; }

// ---------- parque ----------
const gap = w => (w.n > 2 ? 2 : w.n > 1 ? 2.35 : 2.7);
function rowKind(w, i) { const x = w.rnd(); if (x < .05 + w.round * .01) return 'ouro'; if (x < .19 + Math.min(.08, w.round * .03)) return 'gato'; return i === 0 ? 'prato' : i === 1 ? 'pato' : x < .6 ? 'coelho' : 'pato'; }
function parque(w, dt) {
  const fast = 1 + w.round * .16, e = TIME.parque - w.clock;
  if (!w.dbl && w.clock <= 10) { w.dbl = true; w.say = { t: 'TUDO EM DOBRO!', s: 'Últimos 10 segundos', color: '#ff7ac0' }; fx(w, 'power'); }
  for (let i = 0; i < 3; i++) {
    const back = w.round > 0 && Math.floor((e + i * 2.3) / 8) % 2 === 1, d = ROWS[i].d * (back ? -1 : 1); w.dirs[i] += clamp(d - w.dirs[i], -dt * 2.6, dt * 2.6);
    const v = ROWS[i].s * fast * w.dirs[i], sd = v > 0 ? -1 : 1; let near = 99;
    for (const q of w.T) if (q.row === i) { q.x += v * dt * (q.k === 'ouro' ? 1 : 1); near = Math.min(near, Math.abs(q.x - sd * EDGE)); q.y = ROWS[i].v + (q.k === 'coelho' ? Math.abs(Math.sin(w.time * 5 + q.id)) * .3 : 0); if (Math.abs(q.x) > EDGE + .6) q.dead = true; }
    if (near > gap(w) + (w.ids * 37 % 10) * .07 && Math.abs(v) > .4) put(w, rowKind(w, i), sd * EDGE, ROWS[i].v, { row: i });
  }
}
// ---------- pratos ----------
const FAR = 9, HZ = -1.35;   // z em que 1 metro = 1 unidade da tela; linha do horizonte
function pratosWave(w) {
  const r = w.rnd, c = Math.min(6, [1, 2, 2, 3, 3, 4][w.wave % 6] + (w.n > 2 ? 2 : w.n > 1 ? 1 : 0) + Math.min(2, w.round)); let t = .5;
  w.ups = []; for (let i = 0; i < c; i++) { const sd = r() < .5 ? -1 : 1; w.ups.push({ t, k: r() < .1 ? 'dourado' : 'disco', sd }); t += r() < .35 ? .12 : .45 + r() * .4; }
  if (w.wave > 0 && r() < .5) w.ups.push({ t: .7 + r() * 1.2, k: 'pomba', sd: r() < .5 ? -1 : 1 });
  for (const p of w.ps) { p.ammo = c + 1; p.got = 0; } w.wn = c; w.wt = 0; w.wave++; w.pause = 0; fx(w, 'pull', { n: w.wave });
}
function pratos(w, dt) {
  const r = w.rnd, fast = 1 + Math.min(.3, w.round * .1); if (!w.wave) pratosWave(w);
  w.wt += dt;
  for (const q of w.ups) if (!q.done && w.wt >= q.t) {
    q.done = true;
    if (q.k === 'pomba') put(w, 'pomba', -q.sd * 8.6, 1.2 + r() * 1.3, { vx: q.sd * 3, bird: true });
    else { const T = (3.1 + r() * .5) / fast, x0 = -q.sd * (6.6 + r() * .5), x1 = q.sd * r() * 6 - q.sd * 1.5, h = 4.9 + r() * 1.25, D = 20 + r() * 5; put(w, q.k, x0, HZ - 1.2, { x0, x1: x1 * D / FAR, h, D, T, age: 0, z: FAR, spin: r() * 6 }); fx(w, 'launch', { x: r2(x0), y: -2.7 }); }
  }
  for (const q of w.T) {
    if (q.bird) { q.x += q.vx * dt; q.y += Math.sin(w.time * 7) * dt * .5; if (Math.abs(q.x) > 8.8) q.dead = true; continue; }
    q.age += dt; const f = q.age / q.T, z = FAR + (q.D - FAR) * f, y = 4 * q.h * f * (1 - f) * (1 + f * .5) - .9 * (1 - f); q.z = z; q.s = FAR / z * 1.18; q.x = (q.x0 + (q.x1 - q.x0) * f) * FAR / z; q.y = HZ + y * FAR / z;
    if (f >= 1) { q.dead = true; if (!w.quiet) fx(w, 'lost', { x: r2(q.x), y: r2(q.y) }); }
  }
  if (w.ups.every(q => q.done) && !w.T.length) {
    if (!w.pause) { const best = w.ps.filter(p => p.got === w.wn && w.wn > 1 && p.got); for (const p of best) { p.pts += 3; fx(w, 'all', { slot: p.slot, n: 3 }); feel(p, 'great'); } if (best.length) w.say = { t: 'LIMPOU O CÉU!', s: best[0].name + ' +3', slot: best[0].slot }; }
    w.pause += dt; if (w.pause > .95) { if (w.wave >= WAVES) close(w); else pratosWave(w); }
  }
}
// ---------- faroeste ----------
function faroeste(w, dt) {
  const r = w.rnd, R = Math.min(3, w.round), stay = [3.1, 2.7, 2.35, 2.1][R], boss = w.boss && w.T.includes(w.boss), max = boss ? 2 : 2 + Math.ceil(w.n / 2) + (R > 1 ? 1 : 0);
  w.spawnT -= dt;
  if (w.spawnT <= 0 && w.T.filter(q => q.spot !== undefined).length < max && w.clock > 1.5) {
    const free = SPOTS.map((s, i) => i).filter(i => !w.T.some(q => q.spot === i) && i !== w.last), i = pick(free, r), x = r(), k = x < .07 ? 'rico' : x < .29 ? 'vovo' : 'bandido', armed = k === 'bandido' && r() < (.34 + R * .06) * (w.n > 1 ? 1 : .5);
    const q = put(w, k, SPOTS[i][0], SPOTS[i][1], { spot: i, a: 0, age: 0, T: k === 'rico' ? stay * .75 : k === 'vovo' ? 1.9 : stay }); w.last = i;
    if (armed) { q.tg = Math.floor(r() * w.n); q.f = 0; q.T = stay + .4; fx(w, 'aim', { slot: w.ps[q.tg].slot }); }
    w.spawnT = (.75 - R * .1) * (.6 + r() * .8) / (w.n > 2 ? 1.4 : 1);
  }
  for (let i = 0; i < 2; i++) if (!w.T.some(q => q.can === i)) { w.canT[i] -= dt; if (w.canT[i] <= 0) { put(w, 'lata', CANS[i][0], CANS[i][1], { can: i }); w.canT[i] = 1.6 + r() * 1.8; } }
  if (!w.boss && w.clock <= 12) { const hp = Math.round(5 + 4 * w.n + R * 2); w.boss = put(w, 'chefe', -9.4, -1.75, { hp, max: hp, boss: true, dir: 1 }); w.say = { t: 'O CHEFÃO CHEGOU!', s: 'Todo mundo nele!', color: '#f0443a' }; fx(w, 'boss'); }
  for (const q of w.T) {
    if (q.boss) { q.x += q.dir * (2.1 + R * .3) * dt; if (q.x * q.dir > 6) q.dir = -q.dir; q.y = -1.75 + Math.abs(Math.sin(w.time * 6)) * .16; continue; }
    if (q.spot === undefined) continue;
    q.age += dt; q.a = clamp(Math.min(q.age / .2, (q.T - q.age) / .2), 0, 1); if (q.tg !== undefined) { q.f = clamp(q.age / (q.T - .3), 0, 1); if (q.f >= 1 && !q.fired) { q.fired = true; const p = w.ps[q.tg]; p.pts = Math.max(0, p.pts - 1); p.lock = 1; p.row = 0; fx(w, 'wet', { slot: p.slot, x: q.x, y: q.y }); feel(p, 'bad'); } }
    if (q.age >= q.T) q.dead = true;
  }
}
// ---------- reflexo ----------
function signal(w) {
  const r = w.rnd, i = w.wave++, R = w.round, mode = R === 0 ? 'sim' : R === 1 ? (i % 3 === 0 ? 'sim' : 'nome') : pick(['dif', 'dif', 'nome', 'sim'], r);
  const good = Math.floor(r() * 24), ks = []; let twin = Math.floor(r() * 24); while (twin === good) twin = Math.floor(r() * 24);
  if (mode === 'dif') for (let j = 0; j < 8; j++) ks.push(twin);
  else while (ks.length < 8) { const x = r(), k = x < .35 ? (good & ~3) | Math.floor(r() * 4) : x < .7 ? Math.floor(r() * 6) * 4 + (good & 3) : Math.floor(r() * 24); if (k !== good && !ks.includes(k)) ks.push(k); }
  const at = Math.floor(r() * 8); ks[at] = good;
  w.sig = { st: 'wait', t: 0, wait: 1.3 + r() * 2.4, mode, good, at, ks, ink: (good + 1 + Math.floor(r() * 3)) & 3, first: -1, end: 0, move: R > 0 && i % 2 === 1, done: 0 }; w.T = [];
  for (const p of w.ps) { p.lock = 0; p.got = 0; } fx(w, 'wait');
}
function reflexo(w, dt) {
  if (!w.sig) signal(w); const g = w.sig; g.t += dt;
  if (g.st === 'wait') { if (g.t >= g.wait) { g.st = 'go'; g.t = 0; w.T = []; g.ks.forEach((k, i) => put(w, 'placa', PANELS[i][0], PANELS[i][1], { sym: k, ok: i === g.at, i })); fx(w, 'signal'); for (const p of w.ps) feel(p, 'tick'); } return; }
  if (g.move) for (const q of w.T) q.x = PANELS[q.i][0] + Math.sin(g.t * 1.5) * 1.1 * (q.i < 4 ? 1 : -1);
  const over = g.first >= 0 && (g.t > g.end || w.ps.every(p => p.got || p.lock > 5)), late = g.t > 7 || (g.first < 0 && w.ps.every(p => p.lock > 5));
  if (g.st === 'go' && (over || late)) { g.st = 'show'; g.t = 0; if (g.first < 0) fx(w, 'none'); }
  else if (g.st === 'show' && g.t > 1.1) { if (w.wave >= SIGNALS) close(w); else signal(w); }
}
// ---------- tiro ----------
const zone = q => q.r * q.s;
function find(w, p) {   // melhor alvo embaixo da mira: bom com folga, ruim só bem em cheio
  let best = null, bd = 9; const L = p.log, aims = [L[0], L[Math.min(3, L.length - 1)], L[Math.min(5, L.length - 1)]];
  for (const q of w.T) {
    if (q.dead || q.a < .45) continue; const bad = KIND[q.k].p < 0 || (q.k === 'placa'), pos = [[q.x, q.y]].concat(q.old.length ? [q.old[Math.min(q.old.length - 1, BACK)], q.old[Math.min(q.old.length - 1, 3)]] : []);
    if (bad) { const d = Math.hypot(q.x - aims[0][0], q.y - aims[0][1]) / (q.k === 'placa' ? 1.05 : .8); if (d < zone(q) && 2 + d < bd) { bd = 2 + d; best = q; } continue; }
    for (const a of aims) for (const s of pos) { const d = Math.hypot(s[0] - a[0], s[1] - a[1]); if (d < zone(q) + AID && d < bd) { bd = d; best = q; } }
  }
  return best;
}
function shoot(w, p) {
  const u = r2(p.u), v = r2(p.v), g = w.sig; p.cool = COOL; p.shots++;
  if (w.lv === 'pratos') { if (p.ammo <= 0) { fx(w, 'empty', { slot: p.slot }); p.hint = 'Sem rolhas: espere a próxima leva'; feel(p, 'tick'); return; } p.ammo--; }
  if (g) { if (g.st === 'show') return; if (g.st === 'wait') { p.lock = 1.1; fx(w, 'shot', { slot: p.slot, x: u, y: v }); fx(w, 'early', { slot: p.slot, x: u, y: v }); p.hint = 'Cedo demais! Espere o sinal'; feel(p, 'bad'); return; } if (g.t < .15 || p.got) return; }
  const q = find(w, p); fx(w, 'shot', { slot: p.slot, x: u, y: v, h: q ? 1 : 0 });
  if (!q) { if (p.row > 3) fx(w, 'break', { slot: p.slot, x: u, y: v }); p.row = 0; feel(p, 'hit'); return; }
  const K = KIND[q.k], o = { slot: p.slot, x: r2(q.x), y: r2(q.y), t: q.k, s: r2(q.s) };
  if (g) {
    if (q.ok) { const n = w.n === 1 ? (g.t < 1.3 ? 3 : g.t < 2.2 ? 2 : 1) : g.first < 0 ? 3 : 1; p.got = 1; p.hits++; p.pts += n; if (g.first < 0) { g.first = p.slot; g.end = g.t + .8; } p.hint = g.t.toFixed(2).replace('.', ',') + ' s'; fx(w, 'right', Object.assign(o, { n, ms: r2(g.t) })); feel(p, 'great'); }
    else { p.lock = 9; const was = p.pts; p.pts = Math.max(0, p.pts - 1); p.hint = 'Símbolo errado!'; fx(w, 'wrong', Object.assign(o, { n: p.pts - was })); feel(p, 'bad'); }
    return;
  }
  if (K.p < 0) { const was = p.pts; p.pts = Math.max(0, p.pts + K.p); q.dead = true; p.row = 0; p.hint = 'Esse não pode!'; fx(w, 'oops', Object.assign(o, { n: p.pts - was })); feel(p, 'bad'); return; }
  p.hits++; p.got++; p.row = p.rowT > 0 ? p.row + 1 : 1; p.rowT = COMBO; const m = w.lv === 'pratos' ? 1 : p.row >= 10 ? 3 : p.row >= 5 ? 2 : 1;
  let n = K.p; if (q.k === 'disco') n = q.s > .8 ? 1 : q.s > .62 ? 2 : 3;
  if (q.boss) { q.hp--; if (q.hp <= 0) { n = 6; q.dead = true; w.say = { t: p.name.toUpperCase() + ' DERRUBOU O CHEFÃO!', s: '+6 pontos', slot: p.slot }; fx(w, 'boom', o); } } else q.dead = true;
  n = q.boss ? n : n * m * (w.dbl ? 2 : 1); p.pts += n; fx(w, 'hit', Object.assign(o, { n, g: K.p === 5 ? 1 : 0, far: q.k === 'disco' && n === 3 ? 1 : 0, save: q.tg !== undefined && !q.fired ? 1 : 0 })); feel(p, K.p === 5 || (p.row === 5 || p.row === 10) ? 'great' : 'good'); p.hint = p.row > 1 && w.lv !== 'pratos' ? p.row + ' seguidos!' : '';
  if (w.lv !== 'pratos' && (p.row === 5 || p.row === 10)) fx(w, 'combo', { slot: p.slot, x: o.x, y: o.y, n: p.row === 5 ? 2 : 3 });
}
function close(w) {
  w.st = 'end'; w.t = 0; w.T = []; w.sig = null; w.dbl = false; const ord = w.ps.slice().sort((a, b) => b.pts - a.pts); w.table = ord.map(p => [p.slot, String(p.pts), (p.pts >= p.base ? '+' : '−') + Math.abs(p.pts - p.base)]); fx(w, 'bell');
}
const MEDAL = { parque: [40, 80, 130], pratos: [16, 28, 42], faroeste: [40, 75, 115], reflexo: [6, 10, 14] };
const medal = (w, v) => { const m = MEDAL[w.lv], k = v / w.rounds; return k >= m[2] ? 'ouro' : k >= m[1] ? 'prata' : k >= m[0] ? 'bronze' : ''; };
function step(w, inputs, dt) {
  w.time += dt; w.t += dt;
  for (const p of w.ps) {
    const i = inputs[p.slot] || {}; if (i.on) { p.u = clamp(i.ax || 0, -1, 1) * 8; p.v = clamp(i.ay || 0, -1, 1) * 4.5; } p.on = !!i.on;
    p.log.unshift([p.u, p.v]); if (p.log.length > 7) p.log.pop(); p.cool = Math.max(0, p.cool - dt); if (p.lock > 0 && p.lock <= 5) p.lock = Math.max(0, p.lock - dt); p.rowT -= dt; if (p.rowT <= 0) p.row = 0; if (i.press) p.want = true;
  }
  if (w.result) return;
  if (w.st === 'go') { if (w.t > 1.9) { w.st = 'play'; w.t = 0; fx(w, 'go'); } for (const p of w.ps) p.want = false; return; }
  if (w.st === 'end') {
    for (const p of w.ps) p.want = false; if (w.t < (w.round + 1 < w.rounds ? 3 : 1.6)) return; w.round++; if (w.round < w.rounds) return begin(w);
    const sc = {}; for (const p of w.ps) sc[p.slot] = p.pts; w.result = rank(sc, v => pts(v) + (w.n === 1 && medal(w, v) ? ' · ' + medal(w, v) : '')); return;
  }
  const f = Math.round(w.time * 60) % w.n; for (let i = 0; i < w.n; i++) { const p = w.ps[(i + f) % w.n]; if (p.want && p.cool <= 0) { p.want = false; if (p.lock <= 0) shoot(w, p); } }   // a ordem gira: empate no mesmo quadro não favorece ninguém
  w.T = w.T.filter(q => !q.dead); for (const q of w.T) { q.old.unshift([q.x, q.y]); if (q.old.length > BACK + 1) q.old.pop(); }
  if (w.lv === 'parque') parque(w, dt); else if (w.lv === 'pratos') pratos(w, dt); else if (w.lv === 'faroeste') faroeste(w, dt); else reflexo(w, dt);
  w.T = w.T.filter(q => !q.dead);
  if (TIME[w.lv] && w.st === 'play') { const c = Math.ceil(w.clock); w.clock = Math.max(0, w.clock - dt); if (c <= 5 && Math.ceil(w.clock) !== c && w.clock > 0) fx(w, 'tick'); if (w.clock <= 0) close(w); }
}
// ---------- CPU: escolhe um alvo, leva a mira até lá com pressa e erro de gente e aperta ----------
const SKILL = [{ gap: 1.55, err: .95, k: 5, bad: .13, see: .5, read: [1.9, 1.3] }, { gap: 1.2, err: .78, k: 7.5, bad: .05, see: .34, read: [1.25, .8] }, { gap: .92, err: .64, k: 10, bad: .015, see: .24, read: [.85, .45] }];
function bot(w, slot, skill, dt) {
  const p = w.ps[slot], K = SKILL[skill] || SKILL[1], r = w.rnd, b = p.b || (p.b = { u: p.u, v: p.v, id: 0, t: .4, ex: 0, ey: 0, hu: p.u, hv: -.5 }); let press = false, q = null, tx = b.hu, ty = b.hv; b.t -= dt;
  if (w.st === 'play') {
    q = w.T.find(x => x.id === b.id && !x.dead) || null;
    if (w.sig) {
      if (w.sig.st === 'wait') { b.id = 0; b.early = b.early === undefined || b.w !== w.wave ? (r() < K.bad * .7 ? .6 + r() : 99) : b.early; b.w = w.wave; if (w.sig.t > b.early) { b.early = 99; press = true; } tx = Math.sin(w.time * .7 + slot) * 1.5; ty = -.6; }
      else if (w.sig.st === 'go' && !q && w.T.length && !p.got && !p.lock) { const wrong = r() < K.bad * 1.6; q = wrong ? pick(w.T, r) : w.T.find(x => x.ok); b.id = q.id; b.t = (K.read[0] + K.read[1] * wobble(r)) * (w.sig.mode === 'sim' ? 1 : 1.3); b.ex = wobble(r) * K.err * .8; b.ey = wobble(r) * K.err * .8; }
      if (q) { if (b.t < .45) { tx = q.x + b.ex; ty = q.y + b.ey; } if (b.t <= 0 && !p.got && !p.lock) { press = true; b.t = .7; } }
    } else {
      if (!q && b.t < K.gap - K.see) {
        let s0 = 1e9; const bad = !!b.bad;
        for (const x of w.T) { const P = KIND[x.k].p; if (x.a < .5 || (P < 0) !== bad || Math.abs(x.x) > 7.6 || (x.age !== undefined && x.age < K.see) || (w.lv === 'pratos' && p.ammo <= 0)) continue; const s = Math.hypot(x.x - b.u, x.y - b.v) - P * .5 - (x.tg === slot ? 3 : 0) - (x.boss ? 1.5 : 0) + r() * 3.4 + (w.ps.some(o => o !== p && o.b && o.b.id === x.id) ? 2.2 : 0); if (s < s0) { s0 = s; q = x; } }
        if (q) { b.id = q.id; b.ex = wobble(r) * K.err * 1.9; b.ey = wobble(r) * K.err * 1.9; b.t = Math.max(b.t, K.see * (.6 + r()) + Math.hypot(q.x - b.u, q.y - b.v) * .035); }
      }
      if (q) { tx = q.x + b.ex; ty = q.y + b.ey; if (b.t <= 0 && Math.hypot(b.u - tx, b.v - ty) < .5) { press = true; b.t = K.gap * (.75 + r() * .6); b.id = 0; b.bad = r() < K.bad; b.hu = b.u; b.hv = b.v; } }
      else { tx = b.hu * .8; ty = b.hv * .8; }
    }
  }
  const k = 1 - Math.exp(-dt * K.k); b.u += (clamp(tx, -7.9, 7.9) - b.u) * k; b.v += (clamp(ty, -4.3, 4.3) - b.v) * k;
  return { ax: b.u / 8, ay: b.v / 4.5, press };
}
// ---------- telas ----------
function snapshot(w) {
  const g = w.sig, s = { lv: w.lv, st: w.st, n: w.n, round: w.round + 1, rounds: w.rounds, T: w.T.map(q => { const o = { id: q.id, k: q.k, x: r2(q.x), y: r2(q.y) }; if (q.s !== 1) o.s = r2(q.s); if (q.a !== 1) o.a = r2(q.a); if (q.tg !== undefined) { o.tg = w.ps[q.tg].slot; o.f = r2(q.f); } if (q.boss) { o.hp = r2(q.hp / q.max); o.d = q.dir; } if (q.sym !== undefined) { o.m = q.sym; if (q.ok && g && g.st === 'show') o.ok = 1; } return o; }), ps: w.ps.map(p => { const o = { id: p.slot, x: r2(p.u), y: r2(p.v), pts: p.pts }; if (p.row > 1 && w.lv !== 'pratos') o.c = p.row; if (w.lv === 'pratos') o.am = p.ammo; if (p.lock > 0) o.lk = 1; if (p.got && g) o.ok = 1; return o; }) };
  if (TIME[w.lv]) s.clock = Math.max(0, Math.ceil(w.clock)); if (w.dbl) s.dbl = 1; if (w.lv === 'pratos') { s.wv = w.wave; s.wn = WAVES; }
  if (g) { s.g = { st: g.st, m: g.mode, i: w.wave, n: SIGNALS }; if (g.st !== 'wait') { s.g.k = g.good; s.g.t = symName(g.good).toUpperCase(); s.g.c = g.ink; } }
  if (w.table) s.table = w.table; return s;
}
const scene = w => ({ lv: w.lv, rows: ROWS.map(r => r.v), spots: SPOTS, cans: CANS, panels: PANELS, n: w.n });
const AIM = 'Mire na TV e toque para atirar';
function priv(w, slot) {
  const p = w.ps[slot], g = w.sig, play = w.st === 'play' && !w.result; let msg = p.hint || AIM;
  if (w.st === 'end') msg = 'Fim da rodada'; else if (w.st === 'go') msg = 'Prepare a mira'; else if (g && g.st === 'wait' && !p.hint) msg = 'Espere o sinal!'; else if (p.lock > 0 && p.lock <= 5 && w.lv === 'faroeste') msg = 'Molhou! Espere um pouco';
  const o = { mode: play ? 'point' : 'idle', btn: 'ATIRAR', status: pts(p.pts) + (w.lv === 'pratos' && play ? ' · ' + p.ammo + (p.ammo === 1 ? ' rolha' : ' rolhas') : ''), msg }; if (play && msg === AIM) o.tmsg = 'Arraste para mirar e aperte ATIRAR.'; if (w.lv === 'pratos') o.prop = { n: p.ammo }; if (p.ev) o.ev = p.ev; return o;
}
module.exports = {
  levels: [
    { id: 'parque', name: 'Parque', short: 'Filas de patos', how: ['Mire na TV com o celular e toque para atirar a rolha.', 'Pratos e coelhos valem 2, patos valem 1 e o pato de ouro vale 5.', 'Não acerte os gatinhos. 5 acertos seguidos dobram os pontos.'] },
    { id: 'pratos', name: 'Pratos', short: 'Alvos no céu', how: ['Os pratos voam para longe. Mire e toque para quebrar.', 'Perto vale 1, longe vale até 3. As rolhas são contadas.', 'Deixe a pomba voar em paz.'] },
    { id: 'faroeste', name: 'Faroeste', short: 'Bandidos na janela', how: ['Acerte os bandidos de madeira e as latas. A vovó não!', 'Bandido com o seu rosto vai jogar água em você: acerte antes.', 'No fim vem o chefão: todo mundo atira nele.'] },
    { id: 'reflexo', name: 'Reflexo', short: 'Espere o sinal', how: ['Espere. Quando acender o sinal, ache o símbolo pedido e atire.', 'O primeiro a acertar ganha 3, os outros ganham 1.', 'Atirou antes do sinal ou no símbolo errado? Fica travado.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Rodadas', values: [2, 3, 5], def: 1 }, grip: 'remote', gripText: 'Aponte o celular para a TV, como um controle.', hz: 60,
  create, step, turn: () => -1, bot, snapshot, scene, private: priv, KIND, symName,
};
