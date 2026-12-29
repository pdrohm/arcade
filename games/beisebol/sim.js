// Beisebol: o celular é o taco. x para a direita da TV, y para cima, z para longe da câmera (metros).
// A base do rebatedor fica em z = 0 e o arremesso vem de z = 17. A pessoa só decide QUANDO e COMO bater:
// a hora manda na direção (cedo = vai no sentido do golpe; tarde = para o outro lado), a força na distância e
// a inclinação do golpe na altura. Quatro modos sobre o mesmo arremesso: derby, alvos, duelo e taco.
'use strict';
const { clamp, r2, wobble, rank, pick } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const G = 9.8, WIN = .3, FENCE = 88, WALL = 3.2, FAST = 1.3, PIT_Z = 17, HIT_Z = .3, RUN = 14, D2R = Math.PI / 180;
const KINDS = { rapida: { t: 1.02, n: 'RÁPIDA' }, media: { t: 1.35, n: 'RETA' }, curva: { t: 1.4, n: 'CURVA' }, lenta: { t: 1.8, n: 'LENTA' }, zigue: { t: 1.6, n: 'MALUCA: ZIGUE-ZAGUE' }, balao: { t: 2.1, n: 'MALUCA: BALÃO' }, freio: { t: 1.9, n: 'MALUCA: FREIO DE MÃO' } };
const SILLY = ['zigue', 'balao', 'freio'];
const SIZE = { Curta: 0, Normal: 1, Longa: 2 };
// modo Alvos: o prédio do vizinho tem 6 × 4 janelas; o resto passeia ou fica parado
const HOUSE = { x: 0, z: 58, w: 34, h: 17, cols: 6, rows: 4 };
const BASES = [[0, 0], [19, 19], [0, 38], [-19, 19], [0, 0]];

function create(entrants, o) {
  const lv = o.level, n = entrants.length, sz = SIZE[o.length] === undefined ? 1 : SIZE[o.length], gap = 3.7;
  const w = {
    lv, n, rnd: o.rnd, time: 0, fx: [], say: null, result: null, st: 'wind', t: 0, no: 0, tot: 0, pitch: null, eta: 0, plan: {}, balls: [], cpu: o.cpuLevel,
    ps: entrants.map((e, i) => ({ slot: e.slot, bot: e.bot, name: e.name, lane: 0, hand: 1, hx: 1, sw: 0, dir: -1, pts: 0, hr: 0, best: 0, hits: 0, team: i % 2 })),
    bat: 0, pit: -1, gold: false, first: true,
  };
  if (lv === 'derby' || lv === 'alvos') {
    w.tot = [8, 12, 16][sz]; w.ps.forEach((p, i) => { p.lane = (i - (n - 1) / 2) * gap; });
    if (lv === 'alvos') { w.win = Array(HOUSE.cols * HOUSE.rows).fill(0); w.kx = -26; w.kd = 1; w.ux = 0; }
  } else if (lv === 'duelo') {
    Object.assign(w, { inn: 0, inns: [1, 2, 3][sz], half: 0, runs: [0, 0], outs: 0, on: [], left: 0, turnNo: [0, 0], field: [[-31, 46], [0, 58], [31, 46]].map(f => ({ hx: f[0], hz: f[1], x: f[0], z: f[1], mv: 0 })) });
    w.per = [6, 5, 5][sz]; w.left = w.per;
  } else {
    Object.assign(w, { rounds: n < 3 ? [2, 3, 5][sz] : [1, 2, 3][sz], turn: 0, ballNo: 0, can: 1, run: null, f: { x: 0, z: PIT_Z, b: 0 } });
    w.tot = w.rounds * n * 2;
  }
  next(w);
  return w;
}
const batters = w => (w.lv === 'derby' || w.lv === 'alvos' ? w.ps : [w.ps[w.bat]]);
const ev = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const teamOf = (w, t) => w.ps.filter(p => p.team === t);

// Prepara o próximo arremesso (ou fecha a partida).
function next(w) {
  w.balls = []; w.pitch = null; w.t = 0; w.plan = {}; w.wait = 0; w.seen = 0;
  if (w.lv === 'derby' || w.lv === 'alvos') {
    if (w.no >= w.tot) { finish(w); return; }
    w.no++; w.gold = w.no > w.tot - 2; w.st = 'wind'; w.kind = choose(w);
    if (w.gold && w.no === w.tot - 1) w.say = { t: 'BOLAS DE OURO!', s: 'As duas últimas valem o dobro', slot: -1, color: '#ffce1f' };
    if (w.lv === 'alvos') { if (w.win.every(Boolean)) w.win.fill(0); }
    return;
  }
  if (w.lv === 'duelo') {
    if (w.left <= 0 || w.outs >= 3) {   // troca de lado
      w.half++; w.outs = 0; w.on = [];
      if (w.half > 1) { w.half = 0; w.inn++; }
      // o segundo time já está na frente na última entrada: não precisa rebater
      const lead = w.runs[1] > w.runs[0], last = w.inn >= w.inns - 1;
      if ((w.inn >= w.inns && (w.runs[0] !== w.runs[1] || w.extra)) || (last && w.half === 1 && lead)) { finish(w); return; }
      if (w.inn >= w.inns && !w.extra) { w.extra = true; w.inns = w.inn + 1; w.say = { t: 'DESEMPATE!', s: 'Três bolas para cada lado', slot: -1, color: '#ffce1f' }; }
      w.left = w.extra ? 3 : w.per; w.fresh = true;
    }
    const a = teamOf(w, w.half), d = teamOf(w, 1 - w.half);
    w.bat = a[Math.floor(w.turnNo[w.half] / 3) % a.length].slot; w.pit = d[Math.floor(w.turnNo[w.half] / 3) % d.length].slot;
    w.turnNo[w.half]++; w.left--; w.no++;
    if (w.fresh) { w.fresh = false; if (!w.say) w.say = { t: 'TROCA DE LADO!', s: w.ps[w.bat].name + ' rebate, ' + w.ps[w.pit].name + ' arremessa', slot: w.bat }; }
    for (const f of w.field) { f.x = f.hx; f.z = f.hz; f.tx = f.hx; f.tz = f.hz; f.mv = 0; }
  } else {
    if (w.no >= w.tot) { finish(w); return; }
    const t = Math.floor(w.no / 2); w.bat = t % w.n; w.pit = (w.bat + 1) % w.n; w.no++; w.can = 1; w.run = null; w.f = { x: .7, z: PIT_Z, b: 0 };
  }
  w.st = 'aim'; w.throwAt = 0;
}
function choose(w) {
  const r = w.rnd(), k = w.no / w.tot;
  if (w.no === 1) return 'lenta';
  if (w.no === 2) return 'media';
  if (r < .16 + k * .2) return pick(SILLY, w.rnd);
  return r < .5 ? 'rapida' : r < .7 ? 'curva' : r < .85 ? 'media' : 'lenta';
}
function pitch(w, k, T, side) {
  w.pitch = { k, T: T || KINDS[k].t, c: side || (w.rnd() < .5 ? -1 : 1) }; w.eta = w.pitch.T; w.st = 'pitch';
  w.balls = batters(w).map(p => ({ id: p.slot, s: 0, x: 0, y: 1.8, z: PIT_Z, vx: 0, vy: 0, vz: 0, m: 0 }));
  for (const b of w.balls) place(w, b);
  w.fx.push({ k: 'pitch', slot: w.pit, kind: k });
}
// Caminho do arremesso: u vai de 0 (saiu) a 1 (na base) e segue um pouco além.
function place(w, b) {
  const p = w.pitch, u = 1 - w.eta / p.T, lane = w.ps[b.id].lane, taco = w.lv === 'taco';
  let s = u, x = 0, y = 0;
  if (p.k === 'freio' && u < 1) s = u < .4 ? u * 1.55 : u < .72 ? .62 + (u - .4) * .12 : .658 + (u - .72) / .28 * .342;
  const k = Math.max(0, 1 - u);
  if (p.k === 'curva') x = p.c * Math.sin(Math.PI * Math.min(1, u)) * 1.5;
  if (p.k === 'zigue') x = Math.sin(u * 13) * 1.1 * Math.sqrt(k);
  if (p.k === 'balao') y = Math.sin(Math.PI * Math.min(1, u)) * 5;
  else if (p.k === 'lenta') y = Math.sin(Math.PI * Math.min(1, u)) * 1.3;
  else if (p.k !== 'zigue') y = Math.sin(Math.PI * Math.min(1, u)) * .35;
  const x0 = w.n > 1 && !taco && w.lv !== 'duelo' ? lane * .22 : 0;
  b.x = x0 + (lane - x0) * s + x; b.z = PIT_Z + (HIT_Z - PIT_Z) * s;
  if (taco) {   // no taco a bola quica na rua antes de chegar
    const q = .62, base = p.k === 'balao' ? 1.4 : 0;
    b.y = u < q ? .12 + (1.6 + base * Math.sin(Math.PI * u / q)) * (1 - (u / q) * (u / q)) : .12 + Math.max(0, Math.sin((u - q) / .76 * Math.PI)) * .62;
  } else b.y = 1.8 + (1 - 1.8) * Math.min(1.2, s) + y;
}
// O golpe acertou: hora (e), força e inclinação viram velocidade.
function strike(w, p, b, sw, touch) {
  const e = clamp((w.eta + LAG) / WIN, -1, 1), good = clamp(1.18 - Math.abs(e) * 1.05, 0, 1), taco = w.lv === 'taco';
  const sx = Math.abs(sw.x) < .3 ? -p.hand : Math.sign(sw.x);
  const aim = clamp((touch ? sw.x * .8 + sx * e * .3 : sx * e * .95 + sw.tw * .12) + wobble(w.rnd) * .07, -1, 1);
  const loft = clamp((touch ? 25 + (sw.y - .5) * 20 : 24 + sw.y * 34) + wobble(w.rnd) * (1 - good) * 16 - (taco ? 6 : 0), 3, 66) * D2R;
  const pow = clamp(.22 + sw.p * .8, 0, 1) * (.48 + .52 * good), v = (17 + 29 * pow) * (taco ? .74 : 1), az = aim * (taco ? 17 : w.lv === 'alvos' ? 34 : 39) * D2R;
  Object.assign(b, { s: 1, t: 0, y: Math.max(.5, b.y), z: Math.max(b.z, .2), vx: v * Math.cos(loft) * Math.sin(az), vz: v * Math.cos(loft) * Math.cos(az), vy: v * Math.sin(loft), loft, good, land: 0 });
  p.hits++; ev(p, good > .85 ? 'great' : good > .4 ? 'good' : 'hit');
  w.fx.push({ k: 'hit', slot: p.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), p: r2(pow), good: r2(good), e: r2(e) });
}
function miss(w, p, b, e) {
  b.s = 3; ev(p, 'bad'); p.streak = 0; w.fx.push({ k: 'miss', slot: p.slot, x: r2(p.lane), e: e > 0 ? 1 : e < 0 ? -1 : 0 });
}
// Voo da bola rebatida. Devolve true quando a jogada dessa bola acabou.
function fly(w, b, dt) {
  dt *= FAST; b.t += dt;
  const v = Math.hypot(b.vx, b.vy, b.vz), k = .0036 * v, lane = w.ps[b.id].lane;
  b.vx -= b.vx * k * dt; b.vz -= b.vz * k * dt; b.vy -= (G + b.vy * k) * dt;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  const r = Math.hypot(b.x, b.z);
  if (w.lv === 'derby' || w.lv === 'duelo') {
    if (!b.hr && r >= FENCE) {
      if (b.y > WALL) { b.hr = 1; w.fx.push({ k: 'hr', slot: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
      else { const nx = b.x / r, nz = b.z / r, d = b.vx * nx + b.vz * nz; b.vx -= 1.4 * d * nx; b.vz -= 1.4 * d * nz; b.x = nx * (FENCE - .1); b.z = nz * (FENCE - .1); w.fx.push({ k: 'wall', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
    }
    // caiu na arquibancada, ou passou por cima de tudo
    if (b.hr && (b.y <= 0 || (r < FENCE + 15 && b.y <= 3 + (r - FENCE) * .55))) { b.m = Math.hypot(b.x - lane, b.z); return true; }
  }
  if (w.lv === 'taco' && Math.abs(b.x) > 7.4) { b.x = Math.sign(b.x) * 7.4; b.vx *= -.5; w.fx.push({ k: 'wall', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
  if (w.lv === 'alvos' && !b.got && target(w, b)) return true;
  if (b.y < .12 && b.vy < 0) {
    b.y = .12; b.vy *= -.42; b.vx *= .66; b.vz *= .66;
    if (!b.land) { b.land = 1e-3; w.fx.push({ k: 'land', x: r2(b.x), z: r2(b.z), slot: b.id }); }
  }
  if (b.land) { b.land += dt; const f = Math.max(0, 1 - 1.5 * dt); b.vx *= f; b.vz *= f; }
  b.m = Math.hypot(b.x - lane, b.z);
  return b.land > 1.15 || b.t > 9;
}
function target(w, b) {
  const p = w.ps[b.id], hit = (k, pts) => { b.got = pts; b.what = k; w.fx.push({ k: 'alvo', what: k, slot: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), pts: pts * (w.gold ? 2 : 1) }); ev(p, 'great'); return true; };
  if (Math.hypot(b.x - w.ux, (b.y - 20) * 1.3, b.z - 48) < 5.4) return hit('ovni', 80);
  if (Math.abs(b.x - w.kx) < 4.2 && b.y < 4.4 && Math.abs(b.z - 43) < 2) return hit('kombi', 40);
  if (Math.hypot(b.x + 28, b.y - 14, b.z - 50) < 5.2) return hit('caixa', 30);
  if (Math.abs(b.x - 28) < 6.8 && Math.abs(b.y - 8.5) < 4.2 && Math.abs(b.z - 50) < 1.4) return hit('placa', 30);
  if (b.z >= HOUSE.z) {
    if (Math.abs(b.x) < HOUSE.w / 2 && b.y < HOUSE.h + .6) {
      const c = clamp(Math.floor((b.x + HOUSE.w / 2) / HOUSE.w * HOUSE.cols), 0, HOUSE.cols - 1), r = clamp(Math.floor(b.y / HOUSE.h * HOUSE.rows), 0, HOUSE.rows - 1), i = r * HOUSE.cols + c;
      b.z = HOUSE.z - .3; const fresh = !w.win[i]; w.win[i] = 1; b.x = (c + .5) / HOUSE.cols * HOUSE.w - HOUSE.w / 2; b.y = (r + .5) / HOUSE.rows * HOUSE.h;
      return hit(fresh ? 'janela' : 'parede', fresh ? 20 : 5);
    }
    if (b.y > HOUSE.h && Math.abs(b.x) < HOUSE.w / 2) return hit('longe', 15);
    if (b.z > HOUSE.z + 6) return hit('rua', 5);
  }
  return false;
}
// Todas as bolas pararam: soma os pontos da jogada.
function score(w) {
  const mul = w.gold ? 2 : 1; w.st = 'show'; w.wait = 1.25;
  if (w.lv === 'derby') {
    let top = null;
    for (const b of w.balls) {
      const p = w.ps[b.id]; b.pts = 0; if (b.s === 3) continue;
      const m = Math.round(b.m); b.pts = (m + (b.hr ? 50 : 0)) * mul; p.pts += b.pts; p.best = Math.max(p.best, m); if (b.hr) { p.hr++; ev(p, 'win'); }
      w.fx.push({ k: 'pts', slot: p.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), t: '+' + b.pts + ' m' });
      if (b.hr && (!top || b.m > top.m)) top = b;
    }
    if (top) { const all = w.balls.filter(b => b.hr).length; w.say = { t: all > 1 ? all + ' HOME RUNS!' : top.m > 110 ? 'SAIU DO ESTÁDIO!' : 'HOME RUN!', s: w.ps[top.id].name + ' · ' + Math.round(top.m) + ' m' + (w.gold ? ' · vale o dobro' : ' · +50 de bônus'), slot: top.id }; w.wait = 1.9; }
  } else if (w.lv === 'alvos') {
    let top = null;
    for (const b of w.balls) { const p = w.ps[b.id]; b.pts = 0; if (b.s === 3) continue; b.pts = (b.got || Math.floor(b.m / 10)) * mul; p.pts += b.pts; if (!b.got) w.fx.push({ k: 'pts', slot: p.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), t: '+' + b.pts }); else p.hr++; if (b.got >= 30 && (!top || b.got > top.got)) top = b; }
    if (top) w.say = { t: { ovni: 'DERRUBOU O OVNI!', kombi: 'ACERTOU A KOMBI!', caixa: 'FUROU A CAIXA D’ÁGUA!', placa: 'BEM NA PLACA!' }[top.what], s: w.ps[top.id].name + ' · +' + top.pts + ' pontos', slot: top.id };
  }
}
function finish(w) {
  w.st = 'end';
  if (w.lv === 'duelo') {
    const r = w.runs, best = Math.max(r[0], r[1]), win = w.ps.filter(p => r[p.team] === best).map(p => p.slot), rest = w.ps.filter(p => r[p.team] < best).map(p => p.slot), sc = {};
    for (const p of w.ps) sc[p.slot] = r[p.team] + ' × ' + r[1 - p.team];
    w.result = { order: win.concat(rest), winners: win, scores: sc }; return;
  }
  const sc = {}; for (const p of w.ps) sc[p.slot] = p.pts;
  w.result = rank(sc, (v, s) => (w.lv === 'derby' ? v + ' m · ' + w.ps[s].hr + ' HR' : v + (v === 1 ? ' ponto' : ' pontos')));
}

// ---- duelo: bola em jogo, defensores e corredores ----
function chase(w, b) {   // cada defensor vê onde a bola vai cair; o mais perto corre
  const q = Object.assign({}, b), fx = w.fx; w.fx = []; let t = 0;
  while (t < 7 && !q.land && !q.hr) { fly(w, q, 1 / 30); t += 1 / 30; }
  w.fx = fx; b.fallT = t; b.fx = q.x; b.fz = q.z;
  if (q.hr) { b.will = 1; return; }
  let f = w.field[0]; for (const g of w.field) if (Math.hypot(g.x - q.x, g.z - q.z) < Math.hypot(f.x - q.x, f.z - q.z)) f = g;
  f.go = .55; f.tx = q.x; f.tz = q.z; b.chaser = f;
}
function runners(w, dt) {
  let busy = false;
  for (const r of w.on) if (r.b < r.to) {
    busy = true; r.b = Math.min(r.to, r.b + dt * 1.15);
    if (r.b >= 4) { r.gone = true; w.runs[w.half]++; w.ps[r.slot].pts++; w.fx.push({ k: 'run', slot: r.slot, x: 0, z: 0 }); for (const p of teamOf(w, w.half)) ev(p, 'win'); }
  }
  w.on = w.on.filter(r => !r.gone); return busy;
}
function advance(w, n) { for (const r of w.on) r.to = Math.min(4, r.to + n); w.on.push({ slot: w.bat, id: w.no, b: 0, to: n }); }
function duel(w, b, dt) {
  const bat = w.ps[w.bat];
  for (const f of w.field) if (f.go !== undefined) {
    f.go -= dt; if (f.go > 0) continue;
    const dx = f.tx - f.x, dz = f.tz - f.z, d = Math.hypot(dx, dz), m = Math.min(d, 6 * dt); f.mv = d > .2 ? f.mv + dt * 12 : 0; if (d > .01) { f.x += dx / d * m; f.z += dz / d * m; }
  }
  if (b.s === 1 && !b.safe) {
    const f = b.chaser;
    if (f && !b.land && b.vy < 0 && b.y < 2.6 && b.loft > 14 * D2R && Math.hypot(f.x - b.x, f.z - b.z) < 2.6) {   // pegou no ar
      b.s = 2; b.x = f.x; b.y = 1.9; b.z = f.z; w.outs++; ev(bat, 'bad'); ev(w.ps[w.pit], 'great'); w.fx.push({ k: 'catch', x: r2(b.x), y: 2, z: r2(b.z), slot: w.pit });
      w.say = { t: 'PEGOU NO AR!', s: 'Fora ' + w.outs + ' de 3', slot: w.pit }; w.st = 'show'; w.wait = 1.6; return;
    }
    if (b.hr || b.land) {   // decide as bases assim que toca o chão
      const d = b.hr ? 999 : Math.hypot(b.x, b.z) * 1.08, n = b.hr ? 4 : d < 17 ? 0 : d < 46 ? 1 : d < 68 ? 2 : 3; b.safe = 1;
      if (!n) { w.outs++; ev(bat, 'bad'); ev(w.ps[w.pit], 'good'); w.say = { t: 'FRAQUINHA…', s: 'Fora ' + w.outs + ' de 3', slot: w.pit }; }
      else { advance(w, n); bat.best = Math.max(bat.best, d < 900 ? Math.round(d) : FENCE); w.say = { t: ['', 'UMA BASE!', 'DUAS BASES!', 'TRÊS BASES!', 'HOME RUN!'][n], s: bat.name + (n === 4 ? ' limpa as bases' : ' avança'), slot: w.bat }; if (n === 4) { bat.hr++; ev(bat, 'win'); } }
    }
  }
  const done = b.s !== 1 || fly(w, b, dt); if (done) b.s = 2;
  const busy = runners(w, dt);
  if (done && !busy) { w.st = 'show'; w.wait = .9; }
}

// ---- taco: a dupla cruza os tacos enquanto o rival busca a bola ----
const CROSS = 1.15;   // segundos para cada travessia
function street(w, b, ins, dt) {
  const p = w.ps[w.bat], q = w.ps[w.pit], R = w.run, f = w.f, i = ins[w.bat], k = ins[w.pit];
  R.t += dt;
  if (!R.back) {
    if (b.s === 1 && fly(w, b, dt)) b.s = 2;
    if (k.swing) f.b = Math.min(1, f.b + .34 + k.swing.p * .2);
    f.b = Math.max(0, f.b - dt * 1.1);
    if (R.t > .5) { const dx = b.x - f.x, dz = b.z - f.z, d = Math.hypot(dx, dz), v = (6.6 + 4.2 * f.b) * dt; f.run = (f.run || 0) + dt * (10 + f.b * 9); if (d > v) { f.x += dx / d * v; f.z += dz / d * v; } if (d < 1.2 && b.y < 2.2) { R.back = 1e-3; b.s = 4; R.from = [b.x, b.z]; R.T = .35 + Math.hypot(b.x, b.z + .8) / 23; ev(q, 'good'); w.fx.push({ k: 'grab', slot: q.slot, x: r2(b.x), y: 1, z: r2(b.z) }); } }
  } else {
    R.back += dt; const u = clamp((R.back - .35) / (R.T - .35), 0, 1); b.x = R.from[0] * (1 - u); b.z = R.from[1] + (-.8 - R.from[1]) * u; b.y = 1.2 + Math.sin(Math.PI * u) * (1 + R.T) - u * .8;
  }
  // corrida: vai e volta; parar vale quando a travessia termina
  if ((i.press || i.swing) && R.t > .55 && !R.stop) { R.stop = 1; ev(p, 'tick'); w.fx.push({ k: 'stop', slot: p.slot }); }
  if (!R.safe) {
    const was = R.x; R.x += dt / CROSS;
    if (Math.floor(was + .5) !== Math.floor(R.x + .5)) { R.n++; w.fx.push({ k: 'cross', x: 0, y: 1.6, z: RUN / 2, slot: p.slot, n: R.n }); ev(p, 'tick'); }
    if (R.stop && Math.floor(was) !== Math.floor(R.x)) { R.x = Math.floor(R.x); R.safe = 1; }
  }
  if (R.safe && !R.paid) {
    R.paid = 1; p.pts += R.n * 2; p.best = Math.max(p.best, R.n); ev(p, R.n > 2 ? 'win' : 'good'); w.say = { t: '+' + R.n * 2 + ' PONTOS', s: p.name + ' cruzou ' + R.n + (R.n === 1 ? ' vez' : ' vezes') + ' e se salvou', slot: p.slot }; w.st = 'show'; w.wait = 1.7; return;
  }
  if (R.back && R.back >= R.T + .12) {
    w.can = 0; w.fx.push({ k: 'can', x: 0, z: -.8, slot: q.slot }); ev(p, 'bad'); ev(q, 'win'); q.pts += 2;
    w.say = { t: 'QUEIMADO!', s: 'A bola chegou antes: ' + p.name + ' perde as cruzadas, ' + q.name + ' ganha 2', slot: q.slot }; w.st = 'show'; w.wait = 2.1;
  }
}

function step(w, ins, dt) {
  w.time += dt; if (w.result) return;
  w.t += dt;
  for (const p of w.ps) {
    p.sw = Math.max(0, p.sw - dt * 2.6); p.hx += clamp(p.hand - p.hx, -9 * dt, 9 * dt); const s = ins[p.slot].swing;
    if (s && p.slot !== w.pit) { p.sw = 1; if (Math.abs(s.x) > .35 && !ins[p.slot].touch) p.hand = s.x > 0 ? -1 : 1; p.up = clamp(s.y, -1, 1); }
  }
  if (w.lv === 'alvos') { w.kx += w.kd * 7 * dt; if (Math.abs(w.kx) > 30) w.kd = -Math.sign(w.kx); w.ux = Math.sin(w.time * .45) * 22; }
  if (w.st === 'wind') { if (w.t > (w.no === 1 ? 2.2 : 1.25)) pitch(w, w.kind); return; }
  if (w.st === 'aim') {
    const q = w.ps[w.pit], i = ins[w.pit];
    if (w.throwAt) { w.throwAt -= dt; if (w.throwAt <= 0) { w.throwAt = 0; pitch(w, w.next.k, w.next.T, w.next.c); } return; }
    if (w.t < 1.1) return;
    let s = i.swing; if (!s && w.t > 8) s = { p: .4, x: 0, y: i.touch ? 1 : -1, tw: 0 };   // demorou: o braço joga sozinho
    if (s) {
      // de cima = reta (força manda na velocidade); de lado = curva; de baixo = maluca. No toque, para cima é o normal.
      const up = i.touch ? -s.y : s.y, k = Math.abs(s.x) > .62 ? 'curva' : up > .55 ? pick(SILLY, w.rnd) : s.p > .62 ? 'rapida' : s.p > .3 ? 'media' : 'lenta';
      const T = SILLY.includes(k) ? KINDS[k].t : clamp(1.85 - s.p * .9 + (k === 'curva' ? .12 : 0), .95, 1.9);
      w.next = { k, T, c: Math.sign(s.x) || 1 }; w.throwAt = .42; q.sw = 1; ev(q, 'hit'); w.fx.push({ k: 'wind', slot: q.slot });
    }
    return;
  }
  if (w.st === 'pitch') {
    w.eta -= dt; const t = w.eta + LAG; let open = 0;
    for (const b of w.balls) {
      if (b.s === 1) { if (w.lv !== 'duelo' && w.lv !== 'taco') { if (fly(w, b, dt)) b.s = 2; } continue; }
      if (b.s === 2) continue;
      place(w, b); if (b.s === 3) continue;
      const p = w.ps[b.id], i = ins[p.slot];
      if (i.swing) { if (Math.abs(t) <= WIN) { strike(w, p, b, i.swing, i.touch); if (w.lv === 'duelo') chase(w, b); continue; } if (t > WIN && t < WIN + .28) { miss(w, p, b, 1); continue; } }   // bem antes disso é só aquecimento
      if (t < -WIN) { miss(w, p, b, i.swing || p.sw > .1 ? -1 : 0); continue; }
      open++;
    }
    if (!open && w.eta < -.12) {
      const hit = w.balls.some(b => b.s === 1 || b.s === 2), p = w.ps[w.bat];
      if (hit || w.balls.length > 1 || w.lv === 'derby' || w.lv === 'alvos') { w.st = 'fly'; if (w.lv === 'taco') w.run = { t: 0, x: 0, n: 0 }; if (!hit) w.wait = .5; return; }
      const q = w.ps[w.pit]; w.st = 'show'; w.wait = 1.4;
      if (w.lv === 'duelo') { w.outs++; ev(q, 'good'); w.say = { t: 'STRIKE!', s: 'Fora ' + w.outs + ' de 3', slot: q.slot }; }
      else { w.can = 0; q.pts += 2; ev(q, 'great'); w.fx.push({ k: 'can', x: 0, z: -.8, slot: q.slot }); w.say = { t: 'DERRUBOU A LATA!', s: q.name + ' ganha 2 pontos', slot: q.slot }; }
      for (const b of w.balls) b.s = 2;
      return;
    }
    return;
  }
  if (w.st === 'fly') {
    if (w.lv === 'duelo') { duel(w, w.balls[0], dt); return; }
    if (w.lv === 'taco') { street(w, w.balls[0], ins, dt); return; }
    let busy = false;
    for (const b of w.balls) if (b.s === 1) { if (fly(w, b, dt)) { b.s = 2; if (b.hr) w.fx.push({ k: 'boom', slot: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z) }); } else busy = true; }
    if (!busy) { w.wait -= dt; if (w.wait <= 0) score(w); }
    return;
  }
  if (w.st === 'show') { if (w.lv === 'duelo') runners(w, dt); w.wait -= dt; if (w.wait <= 0) next(w); }
}

function bot(w, slot, skill) {
  const out = {}, r = w.rnd, pl = w.plan[slot] || (w.plan[slot] = {}), b = w.balls.find(q => q.id === slot);
  if (w.st === 'aim' && slot === w.pit && !w.throwAt) {
    if (!pl.at) pl.at = 1.3 + r() * .7;
    if (w.t > pl.at) { const k = r(); out.swing = k < .2 + skill * .05 ? { p: .5, x: r() < .5 ? 1 : -1, y: 0, tw: 0 } : k < .34 + skill * .06 ? { p: .5, x: 0, y: 1, tw: 0 } : { p: r() * (.55 + skill * .2), x: 0, y: -1, tw: 0 }; }
    return out;
  }
  if (w.st === 'pitch' && b && !b.s) {
    if (pl.e === undefined) { const odd = SILLY.includes(w.pitch.k) ? 1.35 : w.pitch.k === 'rapida' ? 1.15 : 1; pl.e = wobble(r) * [.34, .26, .2][skill] * odd; pl.skip = r() < [.14, .07, .03][skill]; pl.p = [.34, .46, .58][skill] + r() * [.3, .32, .36][skill]; }
    if (!pl.skip && w.eta + LAG <= pl.e) { pl.skip = true; const y = clamp(.12 + wobble(r) * .55, -.6, .9); out.swing = { p: pl.p, x: -Math.sqrt(1 - y * y), y, tw: wobble(r) * .5 }; }
    return out;
  }
  if (w.st === 'fly' && w.run) {
    if (slot === w.pit) { pl.n = (pl.n || 0) + 1; if (pl.n % [34, 22, 15][skill] === 0) out.swing = { p: .5, x: 1, y: 0, tw: 0 }; }
    if (slot === w.bat && !w.run.stop) {   // para quando a próxima travessia não dá tempo
      if (pl.m === undefined) pl.m = [.5, .28, .16][skill] * wobble(r) * 2 + .12;
      const R = w.run, left = R.back ? R.T - R.back : Math.max(0, Math.hypot(w.balls[0].x - w.f.x, w.balls[0].z - w.f.z) - 1.2) / 8.4 + .35 + Math.hypot(w.balls[0].x, w.balls[0].z) / 23;
      const need = (Math.floor(R.x) + 1 - R.x) * CROSS; if (R.t > .6 && left < need + CROSS + pl.m) out.press = true;
    }
  }
  return out;
}

const text = (w, p) => (w.lv === 'derby' ? p.pts + ' m' : w.lv === 'duelo' ? String(w.runs[p.team]) + (w.runs[p.team] === 1 ? ' corrida' : ' corridas') : p.pts + (p.pts === 1 ? ' ponto' : ' pontos'));
module.exports = {
  levels: [
    { id: 'derby', name: 'Home run', short: 'Todos rebatem a mesma bola, ao mesmo tempo. Quem manda mais longe?', solo: true, how: ['Balance o celular quando os dois anéis se juntarem.', 'Golpe forte vai longe. De baixo para cima, vai alto.', 'Cada metro conta. Passou do muro: +50. As 2 últimas valem o dobro.'] },
    { id: 'duelo', name: 'Duelo', short: 'Um arremessa, o outro rebate. Depois troca.', how: ['Rebata e corra as bases: quem dá a volta marca uma corrida.', 'Quem arremessa: segure o botão e jogue. Forte = rápida; de lado = curva; de baixo = maluca.', 'Errou, bateu fraquinho ou pegaram no ar: fora. Três foras e troca.'] },
    { id: 'alvos', name: 'Vidraça', short: 'Quebre as janelas, a caixa d’água, a kombi e o óvni.', solo: true, how: ['Bateu cedo cruza a bola; bateu tarde vai para o outro lado.', 'Janela 20, placa e caixa d’água 30, kombi 40, óvni 80.', 'As 2 últimas bolas valem o dobro.'] },
    { id: 'taco', name: 'Taco na rua', short: 'O clássico da rua: defenda a lata e cruze os tacos.', how: ['Rebateu? A dupla corre sozinha: cada cruzada vale 2 pontos.', 'Toque para PARAR antes de a bola voltar, senão perde tudo.', 'O rival arremessa na lata e balança o celular para buscar a bola mais rápido.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Partida', values: ['Curta', 'Normal', 'Longa'], def: 1 }, grip: 'bat', gripText: 'Segure o celular com firmeza, como o cabo de um taco. Balance de lado, como se fosse rebater.', hz: 60,
  create, step, bot,
  turn: w => (w.lv === 'duelo' || w.lv === 'taco' ? w.bat : -1),
  snapshot: w => {
    const s = {
      lv: w.lv, st: w.st, no: w.no, tot: w.tot, gold: w.gold ? 1 : 0, eta: r2(w.eta), T: w.pitch ? r2(w.pitch.T) : 1, kind: w.pitch ? w.pitch.k : w.st === 'wind' ? w.kind : '', kn: (KINDS[w.pitch ? w.pitch.k : w.st === 'wind' ? w.kind : ''] || {}).n || '', wt: r2(w.t), bat: w.bat, pit: w.pit, pb: w.pit >= 0 && (w.ps.find(q => q.slot === w.pit) || {}).bot ? 1 : 0,
      ps: w.ps.map(p => ({ id: p.slot, x: r2(p.lane), hx: r2(p.hx), sw: r2(p.sw), up: r2(p.up || 0) })),
      bl: w.balls.map(b => ({ id: b.id, s: b.s, x: r2(b.x), y: r2(b.y), z: r2(b.z), m: Math.round(b.m), hr: b.hr ? 1 : 0, pt: b.pts || 0 })),
      txt: w.ps.map(p => text(w, p)),
    };
    if (w.lv === 'alvos') { s.win = w.win.join(''); s.k = { x: r2(w.kx), d: w.kd }; s.u = { x: r2(w.ux) }; }
    if (w.lv === 'duelo') { s.f = w.field.map((f, i) => ({ id: i, x: r2(f.x), z: r2(f.z), mv: r2(f.mv) })); s.on = w.on.map(r => { const a = Math.min(3, Math.floor(r.b)), u = r.b - a; return { id: r.id, x: r2(BASES[a][0] + (BASES[a + 1][0] - BASES[a][0]) * u), z: r2(BASES[a][1] + (BASES[a + 1][1] - BASES[a][1]) * u), mv: r.b < r.to ? r2(r.b * 16) : 0, slot: r.slot }; }); s.runs = w.runs; s.outs = w.outs; s.left = w.left + 1; s.inn = Math.min(w.inn, w.inns - 1) + 1; s.inns = w.inns; s.half = w.half; }
    if (w.lv === 'taco') { s.can = w.can; s.f = { x: r2(w.f.x), z: r2(w.f.z), run: r2(w.f.run || 0), b: r2(w.f.b) }; const R = w.run; s.run = R ? { x: r2(R.x), n: R.n, stop: R.stop || 0, safe: R.safe || 0, back: R.back ? r2(clamp(R.back / R.T, 0, 1)) : 0 } : null; }
    return s;
  },
  private: (w, slot) => {
    const p = w.ps[slot], out = { mode: 'swing', btn: 'Rebata!', status: text(w, p), msg: '', ev: p.ev };
    if (w.lv === 'derby' || w.lv === 'alvos') { out.status += ' · bola ' + w.no + '/' + w.tot; if (w.no < 3) { out.msg = 'Olhe para a TV e balance quando os anéis se juntarem.'; out.tmsg = 'Olhe para a TV. Passe o dedo quando os anéis se juntarem.'; } return out; }
    const run = w.st === 'fly' && w.run && !w.run.safe;
    if (slot === w.bat) { if (run) { out.btn = 'PARAR'; out.msg = out.tmsg = 'Toque para parar antes de a bola voltar.'; } else out.msg = 'Sua vez de rebater.'; return out; }
    if (slot === w.pit) {
      if (w.st === 'aim' && !w.throwAt) return Object.assign(out, { mode: 'throw', auto: -1, btn: 'Segure e jogue', msg: 'Forte = rápida. De lado = curva. De baixo para cima = maluca.' });
      if (run && !w.run.back) { out.btn = 'CORRA!'; out.msg = 'Balance rápido para buscar a bola.'; out.tmsg = 'Passe o dedo bem rápido para buscar a bola.'; return out; }
    }
    return Object.assign(out, { mode: 'idle', btn: '', msg: slot === w.pit ? 'Boa! Olhe para a TV.' : 'Torça! Sua vez já chega.' });
  },
};
