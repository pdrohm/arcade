// Ninja das frutas: o celular é a espada. Três campos de cortar frutas (todos ao mesmo tempo, no plano 16×9
// da tela) e um duelo de espadas em que o que vale é a DIREÇÃO do golpe contra a direção da defesa.
'use strict';
const { clamp, r2, pick, wobble, rank } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const G = 7, FLOOR = -5.6;
const KINDS = { maca: [.62, 10], laranja: [.62, 10], kiwi: [.52, 15], morango: [.5, 15], abacaxi: [.8, 10], melancia: [.92, 10], coco: [.68, 10], ouro: [.6, 50], bomba: [.62, -30], gigante: [2.1, 5] };
const COMMON = ['maca', 'laranja', 'kiwi', 'morango', 'abacaxi', 'melancia', 'coco'];
const TIME = { classico: { Curta: 60, 'Média': 100, Longa: 150 }, direcao: { Curta: 60, 'Média': 90, Longa: 130 }, frenesi: { Curta: 50, 'Média': 80, Longa: 120 } };
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const ev = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };

function create(entrants, o) {
  const w = { lv: o.level, rnd: o.rnd, skill: o.cpuLevel, time: 0, fx: [], say: null, result: null, fruits: [], nid: 1, next: 1.6, wave: 0, len: o.length || 'Média' };
  w.ps = entrants.map((e, i) => ({ id: e.slot, name: e.name, bot: e.bot, score: 0, x: (i - (entrants.length - 1) / 2) * 3, y: -1, hist: [], cutT: 0, stun: 0, streak: 0, best: 0, combo: [], cuts: 0, ev: null, ai: {}, touch: false }));
  if (o.level === 'duelo') { duelStart(w); return w; }
  w.end = TIME[o.level][w.len] || 80; w.giants = 0;
  w.say = { classico: { t: 'CORTE AS FRUTAS!', s: 'Cuidado com as bombas' }, direcao: { t: 'SIGA A SETA!', s: 'Balance para o lado que a fruta mostra' }, frenesi: { t: 'FRENESI!', s: 'Sem bombas. Corte tudo!' } }[o.level];
  return w;
}

// ---------- frutas ----------
function launch(w, x, h, vx, kind, extra) {
  const f = Object.assign({ id: w.nid++, k: kind, x, y: FLOOR, vx, vy: Math.sqrt(2 * G * (h - FLOOR)), g: G, r: KINDS[kind][0], d: -1, px: x, py: FLOOR, hp: 1 }, extra || {});
  f.px = f.x; f.py = f.y; w.fruits.push(f); return f;
}
function fruitKind(w) { const r = w.rnd(); return r < .035 ? 'ouro' : pick(COMMON, w.rnd); }
function spawn(w) {
  const r = w.rnd, n = w.ps.length, k = clamp(w.time / w.end, 0, 1); w.wave++;
  if (w.lv === 'direcao') {
    const c = 1 + (r() < k * .8 ? 1 : 0) + (n > 2 ? 1 : 0), four = w.time > 12, base = Math.floor(r() * 4);
    for (let i = 0; i < c; i++) { const x = (i - (c - 1) / 2) * 4.4 + wobble(r) * 2.2, d = four ? (r() < .5 ? base : Math.floor(r() * 4)) : r() < .5 ? 0 : 2; launch(w, clamp(x, -6, 6), 1 + r() * 1.6, -x * .08, pick(['maca', 'laranja', 'melancia', 'coco'], r), { d, g: 5.2, vy: Math.sqrt(2 * 5.2 * (1.2 + r() * 1.4 - FLOOR)), r: .86 }); }
    w.next = (2 - k * .85) / (1 + (n - 1) * .22); return;
  }
  if (w.lv === 'frenesi') {
    const left = w.end - w.time, big = w.giants === 0 ? k > .4 : w.giants === 1 && left < 13;
    if (big && !w.fruits.some(f => f.k === 'gigante')) {
      w.giants++; launch(w, 0, .6, 0, 'gigante', { g: 4.6, vy: Math.sqrt(2 * 4.6 * (.4 - FLOOR)), hp: 9 + n * 7, float: 7.5 }); w.next = 2.4; w.say = { t: 'MELANCIA GIGANTE!', s: 'Todo mundo corta!', color: '#35d07f' }; return;
    }
    if (w.fruits.some(f => f.k === 'gigante')) { launch(w, (r() < .5 ? -1 : 1) * (4.5 + r() * 2), 1 + r() * 2, 0, fruitKind(w)); w.next = .8; return; }
    const m = w.wave % 4, c = 3 + Math.floor(k * 2) + Math.floor(n / 2);
    if (m === 0) for (let i = 0; i < c + 1; i++) launch(w, -6 + i * 12 / c, 2.2, 0, fruitKind(w));                                     // fileira
    else if (m === 1) for (let i = 0; i < c; i++) launch(w, wobble(r) * 1.5, 1.5 + r() * 2, (i - (c - 1) / 2) * 1.5, fruitKind(w));      // fonte
    else if (m === 2) for (let i = 0; i < c; i++) launch(w, (i % 2 ? -1 : 1) * 8.6, 0, (i % 2 ? 1 : -1) * (3 + r() * 2), fruitKind(w), { y: -2 + r() * 2, vy: 5 + r() * 2 });   // dos lados
    else for (let i = 0; i < c; i++) launch(w, wobble(r) * 6.5, 0, 0, fruitKind(w), { y: 5.2 + i * .8, vy: 0, g: 3.2 });              // chuva
    w.next = 1.45 - k * .35; return;
  }
  // clássico: começa calmo, depois junta mais frutas e bombas
  const c = 1 + Math.floor(r() * (1.6 + k * 2.6)) + (n > 2 ? 1 : 0), row = r() < .3 && c > 2, x0 = wobble(r) * 4;
  for (let i = 0; i < c; i++) launch(w, clamp(row ? x0 + (i - (c - 1) / 2) * 1.7 : wobble(r) * 6.6, -7, 7), row ? 2 : .6 + r() * 2.6, row ? 0 : wobble(r) * .9, fruitKind(w));
  if (w.time > 8 && r() < .3 + k * .3) { launch(w, wobble(r) * 6, .6 + r() * 2.2, wobble(r) * .8, 'bomba'); if (k > .6 && r() < .4) launch(w, wobble(r) * 6, 1 + r() * 2, 0, 'bomba'); }
  w.next = (1.75 - k * .6) / (1 + (n - 1) * .16);
}

// ---------- corte ----------
const segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); };
// a fruta de agora ou a de um piscar atrás (o gesto chega atrasado)
const reach = (f, a, b) => Math.min(segD(f.x, f.y, a, b), segD(f.px, f.py, a, b));
const live = f => f.y > -4.9 && f.y < 5.2 && Math.abs(f.x) < 8.8;
function swingLine(w, p, s) {
  let m = Math.hypot(s.x, s.y); const dir = m > .15 ? [s.x / m, s.y / m] : [1, 0], old = p.hist.length ? p.hist[Math.floor(p.hist.length / 2)] : [p.x, p.y];
  const c = [clamp((p.x + old[0]) / 2, -7.5, 7.5), clamp((p.y + old[1]) / 2, -4, 4)], L = 2.9 + s.p * 2.2, N = [-dir[1], dir[0]], at = (o, k) => [c[0] + N[0] * o + dir[0] * L * k, c[1] + N[1] * o + dir[1] * L * k];
  // ímã: procura perto o traço que pega mais fruta e menos bomba
  const cand = [0]; for (const f of w.fruits) if (f.k !== 'bomba' && live(f)) { const o = (f.x - c[0]) * N[0] + (f.y - c[1]) * N[1]; if (Math.abs(o) < 2.3) cand.push(o); }
  let best = 0, bv = -1e9;
  for (const o of cand) { let v = -Math.abs(o) * .3; const a = at(o, -1), b = at(o, 1); for (const f of w.fruits) if (live(f)) { const d = reach(f, a, b); if (f.k === 'bomba') { if (d < f.r + .1) v -= 2.5; } else if (d < f.r + .3) v += 1; } if (v > bv) { bv = v; best = o; } }
  return { a: at(best, -1), b: at(best, 1), dir };
}
function cut(w, p, a, b, dir, soft) {
  const hits = [], ang = Math.atan2(dir[1], dir[0]); let wrong = null, bomb = null;
  for (const f of w.fruits) {
    if (f.dead || !live(f) || p.last === f.id + ':' + p.sn) continue; const d = reach(f, a, b);
    if (f.k === 'bomba') { if (!soft && d < f.r * .75) bomb = f; continue; }
    if (d > f.r + (soft ? .1 : .34)) continue;
    if (f.d >= 0 && dir[0] * DIRS[f.d][0] + dir[1] * DIRS[f.d][1] < .62) { if (!wrong) wrong = f; continue; }
    hits.push(f);
  }
  for (const f of hits) {
    p.cuts++; let pts = KINDS[f.k][1];
    if (f.k === 'gigante') {
      p.last = f.id + ':' + p.sn; f.hp--; pts = 5; if (f.hp <= 0) { f.dead = true; pts = 60; w.say = { t: 'BUM!', s: p.name + ' deu o último corte: +60', slot: p.id }; }
      p.score += pts; ev(p, f.hp > 0 ? 'hit' : 'great'); w.fx.push({ k: f.hp > 0 ? 'nick' : 'cut', by: p.id, f: f.k, x: r2(clamp(p.x, -2, 2)), y: r2(f.y), a: r2(ang), pts }); continue;
    }
    f.dead = true; if (w.lv === 'direcao') { p.streak++; p.best = Math.max(p.best, p.streak); pts = 10 * Math.min(4, 1 + Math.floor(p.streak / 5)); }
    p.score += pts; w.fx.push({ k: 'cut', by: p.id, f: f.k, x: r2(f.x), y: r2(f.y), a: r2(ang), pts, r: f.r });
    if (w.lv !== 'direcao') p.combo.push(w.time);
  }
  if (hits.length) ev(p, hits.length > 1 || hits[0].k === 'ouro' ? 'great' : 'good');
  if (bomb) { bomb.dead = true; p.score = Math.max(0, p.score - 30); p.stun = 1; p.combo = []; ev(p, 'bad'); w.fx.push({ k: 'boom', by: p.id, x: r2(bomb.x), y: r2(bomb.y) }); }
  if (wrong && !hits.length && !soft && !wrong.bump) { wrong.bump = .4; wrong.vy = Math.max(wrong.vy, 3.4); p.streak = 0; ev(p, 'bad'); w.fx.push({ k: 'wrong', by: p.id, x: r2(wrong.x), y: r2(wrong.y) }); }
  return hits.length;
}
function stepFruits(w, ins, dt) {
  if (w.time < w.end - 1.6) { w.next -= dt; if (w.next <= 0 || (!w.fruits.length && w.time > 3)) spawn(w); }
  for (const f of w.fruits) {
    if (f.float > 0 && f.vy < .3) { f.float -= dt; f.vy = Math.sin(w.time * 2) * .3; } else f.vy -= f.g * dt;
    f.x += f.vx * dt; f.y += f.vy * dt; if (Math.abs(f.x) > 7.4 && f.x * f.vx > 0 && w.lv !== 'frenesi') f.vx *= -1; const k = Math.min(1, dt / LAG); f.px += (f.x - f.px) * k; f.py += (f.y - f.py) * k; if (f.bump) f.bump = Math.max(0, f.bump - dt);
  }
  // sorteia quem corta primeiro neste passo: ninguém ganha sempre por estar na primeira vaga
  const off = Math.floor(w.time * 60) % w.ps.length;
  for (let q = 0; q < w.ps.length; q++) {
    const p = w.ps[(q + off) % w.ps.length], i = ins[p.id], nx = i.ax * 8, ny = i.ay * 4.5, was = [p.x, p.y]; p.touch = !!i.touch;
    if (i.on !== false) { p.x = nx; p.y = ny; } p.hist.push(was); if (p.hist.length > 10) p.hist.shift();
    p.stun = Math.max(0, p.stun - dt); p.cutT = Math.max(0, p.cutT - dt); if (p.stun > 0 || w.time < .6) { p.line = null; continue; }
    if (i.swing) { p.sn = (p.sn || 0) + 1; const L = p.line = swingLine(w, p, i.swing); p.cutT = .13; w.fx.push({ k: 'slash', by: p.id, x0: r2(L.a[0]), y0: r2(L.a[1]), x1: r2(L.b[0]), y1: r2(L.b[1]) }); p.miss = !cut(w, p, L.a, L.b, L.dir); }
    else if (p.line && p.cutT > 0) { if (cut(w, p, p.line.a, p.line.b, p.line.dir, true)) p.miss = false; }
    else {
      if (p.line) { p.line = null; if (p.miss && w.lv === 'direcao' && p.streak) p.miss = false; }
      // passar a ponta rápido também corta, mesmo sem o gesto inteiro
      const o = p.hist[Math.max(0, p.hist.length - 4)], v = Math.hypot(p.x - o[0], p.y - o[1]); if (v > 1.15 && v < 9) { const t = Math.floor(w.time * 5); if (t !== p.st) { p.st = t; p.sn = (p.sn || 0) + 1; } cut(w, p, o, [p.x, p.y], [(p.x - o[0]) / v, (p.y - o[1]) / v], true); }
    }
    // combo: 3 ou mais frutas quase juntas
    if (p.combo.length && w.time - p.combo[p.combo.length - 1] > .38) { const n = p.combo.length; p.combo = []; if (n > 2) { p.score += n * 10; p.best = Math.max(p.best, n); ev(p, 'great'); w.fx.push({ k: 'combo', by: p.id, n, x: r2(clamp(p.x, -5.5, 5.5)), y: r2(clamp(p.y, -2.5, 2)) }); } }
  }
  w.fruits = w.fruits.filter(f => !f.dead && f.y > -7 && Math.abs(f.x) < 10.5);
  if (w.time >= w.end) { const s = {}; for (const p of w.ps) s[p.id] = p.score; w.result = rank(s, (v, id) => v + ' pts · ' + w.ps[id].cuts + ' cortes'); w.fruits = []; }
}

// ---------- duelo de espadas ----------
const NEED = { Curta: 2, 'Média': 3, Longa: 5 }, D0 = 1.7, WIND = .16, REC = .36;
function duelStart(w) {
  const n = w.ps.length; w.need = NEED[w.len] || 3; if (n === 4) w.need = Math.ceil(w.need * .6);
  for (const p of w.ps) Object.assign(p, { pts: 0, wins: 0, won: 0 });
  w.plan = n < 4 ? [[[0, 1]]] : [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]]; w.stage = -1; if (n === 3) w.queue = [2];
  duelStage(w);
}
function duelStage(w) {
  w.stage++; const L = w.plan[w.stage], two = L.length > 1; w.half = two ? 2.9 : 4.2;
  w.duels = L.map((q, i) => { for (const s of q) w.ps[s].pts = 0; const D = { a: w.ps[q[0]], b: w.ps[q[1]], cx: two ? (i ? 4 : -4) : 0, ph: 'go', t: 0 }; setUp(D, 1.6); return D; });
  w.say = w.plan.length > 1 ? { t: 'RODADA ' + (w.stage + 1) + ' DE 3', s: L.map(q => w.ps[q[0]].name + ' × ' + w.ps[q[1]].name).join('   ·   ') } : { t: 'DUELO!', s: w.ps.length === 3 ? 'Quem cai sai, o próximo entra. Vence quem fizer ' + w.need : 'Derrube o rival na água ' + w.need + ' vezes' };
}
function setUp(D, t) { D.ph = 'ready'; D.t = t; D.clock = 25; [D.a, D.b].forEach((p, i) => Object.assign(p, { px: D.cx + (i ? 1 : -1) * D0 / 2, d: i ? -1 : 1, st: 'idle', t: 0, h: false, hor: false, buf: null, dir: 'v', fall: 0, n: p.n || 0, vx: 0, open: 0, tilt: p.tilt || 0, gA: 9 })); }
function duelAct(w, D, p, o, i, dt) {
  p.touch = !!i.touch; p.open = Math.max(0, p.open - dt);
  if (i.swing) { const s = i.swing; p.buf = { dir: Math.abs(s.x) > Math.abs(s.y) * 1.05 ? 'h' : 'v', p: clamp(s.p, .08, 1), t: .26 }; }
  if (p.buf && (p.buf.t -= dt) < 0) p.buf = null;
  // defesa: segura o botão. Celular em pé = espada em pé; celular deitado = espada deitada
  let hor = p.hor; if (i.touch) hor = i.ay > .15; else { const r = Math.abs(((i.roll + 180) % 360 + 360) % 360 - 180), lying = r > 90 ? 180 - r : r; hor = p.hor ? lying > 32 : lying > 45; }
  const h = !!i.hold && p.st === 'idle' && D.ph === 'go'; if (h && (!p.h || hor !== p.hor)) p.gA = 0; p.gA += dt; p.h = h; p.hor = hor;
  p.px += p.vx * dt; p.vx *= Math.exp(-7 * dt); if (D.ph !== 'go') return;
  p.t -= dt; if ((p.st === 'rec' || p.st === 'stun') && p.t <= 0) p.st = 'idle';
  if (p.st === 'idle' && p.buf) { const b = p.buf; p.buf = null; p.st = 'wind'; p.dir = b.dir; p.pw = b.p; p.dur = p.t = p.bot ? [.75, .56, .38][w.skill] : WIND; p.n++; p.h = false; }
  if (p.st === 'wind' && p.t <= 0) { if (!o.bot && !o.h && o.st === 'idle' && p.t > -LAG) return; strike(w, D, p, o); }
}
const push = (p, v) => { p.vx += v * 7; };   // anda v metros até parar
function strike(w, D, p, o) {
  const x = r2((p.px + o.px) / 2); p.st = 'rec'; p.t = REC;
  if (o.st === 'wind' && o.t < .1 && o.dir === p.dir) { o.st = p.st = 'rec'; o.t = p.t = .4; push(p, -p.d * .3); push(o, -o.d * .3); ev(p, 'tick'); ev(o, 'tick'); w.fx.push({ k: 'clash', x, by: p.id }); return; }
  // espada em pé segura o golpe de lado; espada deitada segura o golpe de cima
  if (o.h && (o.hor ? 'v' : 'h') === p.dir) {
    const perfect = o.gA < .4; p.st = 'stun'; p.t = perfect ? 1.05 : .75; p.open = p.t; push(p, -p.d * .22); push(o, -o.d * .06); ev(o, perfect ? 'great' : 'good'); ev(p, 'bad'); w.fx.push({ k: 'parry', x, by: o.id, q: perfect ? 1 : 0 }); return;
  }
  const free = o.open > 0 || o.st === 'stun', f = (.34 + p.pw * .42) * (free ? 1.45 : o.h ? 1.15 : 1); push(o, p.d * f); push(p, p.d * f * .86); o.st = 'stun'; o.t = free ? .22 : .34; o.open = 0; o.buf = null;
  ev(p, free ? 'great' : 'good'); ev(o, 'bad'); w.fx.push({ k: 'hit', x: r2(o.px), by: p.id, to: o.id, d: p.dir, q: free ? 1 : 0 });
}
function stepDuel(w, ins, dt) {
  for (const D of w.duels) {
    const { a, b } = D; if (D.ph === 'over') { D.t -= dt; continue; }
    duelAct(w, D, a, b, ins[a.id], dt); duelAct(w, D, b, a, ins[b.id], dt);
    if (D.ph === 'ready') { D.t -= dt; if (D.t <= 0) { D.ph = 'go'; w.fx.push({ k: 'go' }); } continue; }
    if (D.ph === 'go') {
      const gap = b.px - a.px; if (gap < D0 - .25) { a.px -= (D0 - .25 - gap) / 2; b.px += (D0 - .25 - gap) / 2; } else if (gap > D0 && a.st !== 'stun' && b.st !== 'stun') { const v = Math.min(gap - D0, dt * 1.6) / 2; a.px += v; b.px -= v; }
      D.clock -= dt; let out = a.px < D.cx - w.half ? a : b.px > D.cx + w.half ? b : null;
      if (!out && D.clock <= 0) { const m = (a.px + b.px) / 2 - D.cx; if (Math.abs(m) > .08) out = m > 0 ? b : a; else { D.clock = 6; } if (out) push(out, -out.d * 2.5); }
      if (out) { const win = out === a ? b : a; win.pts++; win.won++; D.ph = 'fall'; D.t = 1.7; D.out = out; out.st = 'fall'; win.st = 'win'; ev(win, 'win'); ev(out, 'bad'); w.fx.push({ k: 'splash', x: r2(clamp(out.px, D.cx - w.half - .5, D.cx + w.half + .5)), by: win.id }); if (D.clock <= 0) w.say = { t: 'TEMPO!', s: win.name + ' avançou mais', slot: win.id }; }
      continue;
    }
    D.t -= dt; if (D.out.st === 'fall') D.out.fall += dt; if (D.t > 0) continue;
    const win = D.out === a ? b : a;
    if (win.pts >= w.need) { D.ph = 'over'; D.t = 1.4; D.win = win.id; win.wins++; if (w.duels.length > 1) w.fx.push({ k: 'win', by: win.id }); continue; }
    if (w.queue) { const nx = w.ps[w.queue.shift()]; w.queue.push(D.out.id); if (D.out === a) D.a = nx; else D.b = nx; D.out.st = 'idle'; w.say = { t: 'ENTRA ' + nx.name.toUpperCase(), s: '', slot: nx.id }; }
    setUp(D, w.queue ? 1.5 : 1);
  }
  if (!w.duels.every(D => D.ph === 'over')) return;
  if (w.duels.length > 1) { if (w.duels.some(D => D.t > 0)) return; if (w.stage < 2) { duelStage(w); return; } }
  const s = {}; for (const p of w.ps) s[p.id] = w.plan.length > 1 ? p.wins * 100 + p.won : p.won;
  const t = (v, u) => v + ' ' + u + (v === 1 ? '' : 's');
  w.result = rank(s, (v, id) => (w.plan.length > 1 ? t(w.ps[id].wins, 'vitória') + ' · ' : '') + t(w.ps[id].won, 'ponto'));
}

function step(w, ins, dt) {
  w.time += dt; if (w.result) return;
  if (w.duels) stepDuel(w, ins, dt); else stepFruits(w, ins, dt);
}

// ---------- computador ----------
function bot(w, slot, skill, dt) {
  const p = w.ps[slot], a = p.ai, r = w.rnd;
  if (w.duels) return duelBot(w, p, skill, dt);
  const out = { ax: p.x / 8, ay: p.y / 4.5 }; a.cool = (a.cool === undefined ? .5 + r() : a.cool) - dt;
  let f = w.fruits.find(q => q.id === a.id);
  if (!f || f.y < -4 || (f.vy < 0 && f.y < -2.5)) {
    const list = w.fruits.filter(q => q.k !== 'bomba' && live(q) && (q.vy > -1 || q.y > -1) && q.y > -3.2); f = null; let bv = 1e9;
    for (const q of list) { const v = Math.hypot(q.x - p.x, q.y - p.y) + r() * 3 - (q.k === 'ouro' ? 4 : 0) - (q.k === 'gigante' ? 3 : 0) + (w.ps.some(o => o !== p && o.ai.id === q.id) ? 5 : 0); if (v < bv) { bv = v; f = q; } }
    a.id = f ? f.id : 0; a.wait = [.5, .3, .16][skill] * (.7 + r() * .8); a.ex = wobble(r) * [1.5, 1, .5][skill]; a.ey = wobble(r) * [1.1, .7, .4][skill]; a.bad = r() < [.3, .14, .05][skill];
  }
  const tx = f ? f.x + a.ex : wobble(r) * .2, ty = f ? f.y + a.ey : -.5, k = Math.min(1, dt * [4.5, 6.5, 9][skill]), v = Math.min(1, .16 / (Math.hypot(tx - p.x, ty - p.y) * k + 1e-6));
  out.ax = clamp((p.x + (tx - p.x) * k * v) / 8, -1, 1); out.ay = clamp((p.y + (ty - p.y) * k * v) / 4.5, -1, 1); if (!f) return out;
  a.wait -= dt; if (a.wait > 0 || a.cool > 0 || Math.hypot(tx - p.x, ty - p.y) > 1.3 || f.y < -3.6) return out;
  let dir = f.d >= 0 ? DIRS[a.bad ? (f.d + 1 + Math.floor(r() * 3)) % 4 : f.d] : null;
  if (!dir) { const o = w.fruits.find(q => q !== f && q.k !== 'bomba' && live(q) && Math.hypot(q.x - f.x, q.y - f.y) < 3.6), t = o && r() < [.25, .5, .85][skill] ? Math.atan2(o.y - f.y, o.x - f.x) : r() * 6.28; dir = [Math.cos(t), Math.sin(t)]; }
  // bomba perto: quem sabe jogar espera
  if (w.fruits.some(q => q.k === 'bomba' && Math.hypot(q.x - f.x, q.y - f.y) < 1.7) && r() < [.35, .8, .96][skill]) { a.wait = .15; return out; }
  out.swing = { p: .4 + r() * .5, x: dir[0], y: dir[1], tw: 0 }; a.cool = [.75, .5, .34][skill] * (.8 + r() * .5) * (f.k === 'gigante' ? .7 : 1); a.id = 0; return out;
}
function duelBot(w, p, skill, dt) {
  const out = { roll: 0 }, a = p.ai, r = w.rnd, D = w.duels.find(x => x.a === p || x.b === p); if (!D || D.ph !== 'go') { a.cool = .4 + r() * .7; return out; }
  const o = D.a === p ? D.b : D.a; a.cool -= dt; a.gT = (a.gT || 0) - dt;
  if (a.gT <= 0) { a.gT = .6 + r() * 1.1; a.gd = r() < [.4, .55, .65][skill]; a.gh = r() < .5; }
  if (o.st === 'wind' && a.seen !== o.n) { a.seen = o.n; if (r() < [.15, .32, .5][skill]) { a.gd = true; a.gh = o.dir === 'v'; a.gT = .7; a.cool = Math.max(a.cool, .25); } }
  if (p.st !== 'idle') return out;
  if (o.st === 'stun' && o.open > .3 && a.op !== o.n) { a.op = o.n; if (r() < [.45, .7, .9][skill]) a.cool = Math.min(a.cool, .05 + r() * .1); }
  if (a.cool <= 0) {
    let v = r() < .5; if (o.h && r() < [.4, .6, .75][skill]) v = !o.hor;   // olha a defesa e ataca pelo outro lado
    a.cool = [1.5, 1.1, .85][skill] * (.6 + r() * .8); out.swing = { p: .3 + skill * .12 + r() * .35, x: v ? 0 : r() < .5 ? -1 : 1, y: v ? -1 : 0, tw: 0 }; return out;
  }
  if (a.gd) { out.hold = true; out.roll = a.gh ? 80 : 0; } return out;
}

// ---------- o que as telas veem ----------
const FK = Object.keys(KINDS);
function snapshot(w) {
  if (w.duels) return {
    lv: w.lv, half: w.half, need: w.need, duels: w.duels.map(D => ({ a: D.a.id, b: D.b.id, cx: D.cx, ph: D.ph, win: D.win === undefined ? -1 : D.win, t: r2(D.t) })), clock: Math.max(0, Math.ceil(Math.max(...w.duels.map(D => (D.ph === 'over' ? 0 : D.clock))))),
    ps: w.duels.reduce((l, D) => l.concat([D.a, D.b].map(p => ({ id: p.id, x: r2(p.px), y: 0, d: p.d, st: p.st, e: r2(p.st === 'wind' ? clamp(1 - p.t / p.dur, 0, 1) : p.st === 'rec' ? clamp(p.t / REC, 0, 1) : 0), dir: p.dir, h: p.h ? 1 : 0, hor: p.hor ? 1 : 0, bot: p.bot ? 1 : 0, op: p.open > .15 ? 1 : 0, f: r2(p.fall) }))), []),
    txt: w.ps.map(p => (w.plan.length > 1 ? '★'.repeat(p.wins) + ' ' : '') + p.pts + '/' + w.need), wait: w.queue ? w.queue[0] : -1,
  };
  return {
    lv: w.lv, clock: r2(Math.max(0, w.end - w.time)), fr: w.fruits.map(f => { const o = { id: f.id, k: FK.indexOf(f.k), x: r2(f.x), y: r2(f.y) }; if (f.d >= 0) o.d = f.d; if (f.k === 'gigante') o.hp = f.hp; return o; }),
    ps: w.ps.map(p => ({ id: p.id, x: r2(p.x), y: r2(p.y), st: p.stun > 0 ? 1 : 0, sk: p.streak })), txt: w.ps.map(p => p.score + ' pts'),
  };
}
function priv(w, slot) {
  const p = w.ps[slot];
  if (w.duels) {
    const D = w.duels.find(x => x.a === p || x.b === p); if (!D) return { mode: 'swing', btn: 'Espere', status: 'Você é o próximo', msg: 'Olhe a TV: quem cair sai.', ev: p.ev };
    return { mode: 'swing', btn: p.h ? (p.hor ? 'Espada deitada' : 'Espada em pé') : 'Ataque!', status: p.pts + ' de ' + w.need + ' pontos', tmsg: 'Passe o dedo para atacar. Dedo parado defende. Em cima da tela, a espada deita.', msg: p.touch ? 'Dedo parado = defesa. Em cima da tela, a espada deita.' : 'Segure = defesa. Vire o celular para deitar a espada.', ev: p.ev };
  }
  return { mode: 'point', swing: true, btn: p.stun > 0 ? 'Bum!' : 'Corte!', status: p.score + ' pts', tmsg: w.lv === 'direcao' ? 'Corte com o dedo para o lado da seta.' : 'Olhe para a TV e corte com o dedo.', msg: w.lv === 'direcao' ? 'Balance para o lado da seta.' : 'Aponte e balance.', ev: p.ev };
}
module.exports = {
  levels: [
    { id: 'classico', name: 'Clássico', short: 'Corte as frutas que sobem. Não corte as bombas.', solo: true, how: ['Aponte para a fruta e balance o celular como uma espada.', 'Três ou mais frutas quase juntas é combo: vale mais.', 'Bomba tira 30 pontos e trava a sua espada. Fruta dourada vale 50.'] },
    { id: 'direcao', name: 'Siga a seta', short: 'A fruta mostra o lado do corte.', solo: true, how: ['Balance para o lado da seta: direita, esquerda, cima ou baixo.', 'Cortes certos em sequência multiplicam os pontos até 4 vezes.', 'Lado errado: a fruta pula e a sequência acaba.'] },
    { id: 'duelo', name: 'Duelo de espadas', short: 'Empurre o rival para a água.', how: ['Balance para atacar: de cima para baixo ou de lado.', 'Segure o botão para defender. Espada em pé segura golpe de lado. Espada deitada segura golpe de cima.', 'Defendeu? O rival fica tonto: ataque!'] },
    { id: 'frenesi', name: 'Frenesi', short: 'Fruta por todo lado, sem bombas.', solo: true, how: ['Corte tudo o que aparecer.', 'Quando vier a melancia gigante, todo mundo corta sem parar.', 'O último corte dela vale 60 pontos.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Duração', values: ['Curta', 'Média', 'Longa'], def: 1 }, grip: 'sword', gripText: 'Segure o celular em pé, como o cabo de uma espada. Balance sem soltar.', hz: 60,
  create, step, bot, snapshot, private: priv, turn: () => -1, _: { launch, DIRS },
};
