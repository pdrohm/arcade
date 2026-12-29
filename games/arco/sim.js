// Arco e flecha: o celular é o arco. x para a direita da TV, y para cima, z para longe. Metros.
// Aponta = mira na tela; o dedo desce na tela = puxa a corda (inputs.drag; CPU e teclado: segurar puxa sozinho); solta = flecha. A flecha cai com a distância e o vento empurra.
// Todos atiram ao mesmo tempo. Alvo e Vento: 3 flechas por lugar. Feira: contra o relógio. Castelo: ondas de invasores.
'use strict';
const { clamp, r2, r3, wobble, rank } = require('../../shared/motion/simkit');
const G = 5, V = 34, ASP = 16 / 9, SX = .84, SY = .78, D0 = 3, TIRED = 2.4, DROP = 5.2, LIMIT = 11, SHOTS = 3;
const ZERO = { alvo: 9, feira: 9, castelo: 14, vento: 15 }, LEVELS = ['alvo', 'feira', 'castelo', 'vento'], RING = { alvo: 1, vento: .95 };
const FOE = {   // invasores: vida, velocidade, pontos, raio, altura do peito e da cabeça
  n: { hp: 1, v: 1.9, pts: 1, r: .52, b: .85, h: 1.6 }, r: { hp: 1, v: 3.3, pts: 2, r: .5, b: .75, h: 1.5 }, e: { hp: 2, v: 1.6, pts: 2, r: .58, b: .85, h: 1.65 },
  p: { hp: 1, v: 2.3, pts: 3, r: .62, b: 0, h: 0 }, g: { hp: 5, v: 1.15, pts: 5, r: 1.15, b: 1.9, h: 3.5 },
};
const dist = s => 12 + s * 4, SIZES = ['Curta', 'Normal', 'Longa'], pts = v => v + (v === 1 ? ' ponto' : ' pontos');

function create(entrants, o) {
  const lv = LEVELS.includes(o.level) ? o.level : 'alvo', len = Math.max(0, SIZES.indexOf(o.length)), n = entrants.length;
  const w = {
    lv, rnd: o.rnd, time: 0, fx: [], say: null, result: null, st: 'aim', t: 0, stage: 0, shot: 0, stages: 0, arrows: [], stuck: [], items: [], ids: 1, wind: 0, tgt: null, clock: null, hearts: 5, wave: 0, left: 0, spawn: 0, slow: null, cam: null,
    ps: entrants.map((e, i) => ({ slot: e.slot, name: e.name, sx: (i - (n - 1) / 2) * Math.min(.62, 1.5 / n), gx: (i - (n - 1) / 2) * .3, gy: 0, draw: 0, over: 0, full: false, armed: false, cool: 0, done: false, pts: 0, last: null, row: 0, tens: 0, log: [], hint: '', ev: null, on: true, b: null })),
  };
  if (lv === 'alvo' || lv === 'vento') { w.stages = [4, 6, 9][len]; setStage(w); }
  else if (lv === 'feira') { w.clock = [60, 90, 120][len]; view(w, 1.9, 0, 0, 11, 6); w.say = { t: 'ACERTE TUDO!', s: 'Menos as bombas', color: '#ffce1f' }; for (let i = 0; i < 5; i++) shelf(w, 0, -5 + i * 2.4); for (let i = 0; i < 4; i++) shelf(w, 1, 5 - i * 2.8); }
  else { w.stages = [4, 6, 8][len]; w.cam = { y: 5.4, z: -2, a: -.2, tv: Math.tan(20 * Math.PI / 180) }; wave(w); }
  return w;
}
const buzz = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
// câmera na altura y, olhando reto; vis = metros de altura que cabem na tela na distância do alvo
function view(w, y, z, a, D, vis) { w.cam = { y, z, a, tv: vis / 2 / (D - z) }; w.D = D; }
function setStage(w) {
  const s = w.stage, r = w.rnd, wild = w.lv === 'vento', D = wild ? 18 : dist(s), sg = r() < .5 ? -1 : 1;
  w.wind = wild ? r2(sg * (4 + Math.min(8, s * 1.2) + r() * 3)) : s < 2 ? 0 : r2(sg * (.6 + r() * (.5 + s * .22)));
  w.tgt = { x: 0, y: 1.8, z: D, r: RING[w.lv] * (wild ? 1 : 1 + s * .05), m: wild ? (s < 1 ? 0 : s % 3) : 0, k: r() * 6 };
  if (wild && s) { w.tgt.x = wobble(r) * 1.6; w.tgt.y = 1.8 + r() * .8; } w.tgt.x0 = w.tgt.x; w.tgt.y0 = w.tgt.y;
  view(w, 1.8, 0, 0, D, 5.6 + s * .22); w.stuck = []; w.shot = 0; shots(w);
  w.say = { t: wild ? (w.wind > 0 ? 'VENTO PARA A DIREITA' : 'VENTO PARA A ESQUERDA') : D + ' METROS', s: wild ? 'Mire contra o vento' : !s ? 'Mire, puxe a corda e solte' : w.wind ? 'Mais longe e com vento' : 'Mais longe: mire mais alto', color: '#ffce1f' };
}
function shots(w) { w.st = 'aim'; w.t = 0; w.slow = null; for (const p of w.ps) { p.done = false; p.last = null; p.b = null; } }
// ---------- flecha ----------
const org = (w, p) => { const c = w.cam, x = p.sx * c.tv * ASP * D0, y = -.6 * c.tv * D0, s = Math.sin(c.a), k = Math.cos(c.a); return { x, y: c.y + y * k + D0 * s, z: c.z - y * s + D0 * k }; };
function ray(w, gx, gy) { const c = w.cam, x = gx * SX * c.tv * ASP, y = gy * SY * c.tv, s = Math.sin(c.a), k = Math.cos(c.a); return { x, y: y * k + s, z: k - y * s }; }
function toAim(w, x, y, z) {   // ponto do mundo → mira
  const c = w.cam, s = Math.sin(c.a), k = Math.cos(c.a), dy = y - c.y, dz = z - c.z, f = Math.max(.5, dy * s + dz * k), u = dy * k - dz * s; return { gx: x / f / (SX * c.tv * ASP), gy: u / f / (SY * c.tv) };
}
function launch(w, p, gx, gy, draw) {
  const c = w.cam, d = ray(w, gx, gy), o = org(w, p); let k;
  if (w.lv === 'castelo') { k = d.y < -.02 ? c.y / -d.y : 60; k = clamp(k, 9, 40); } else k = (w.D - c.z) / d.z;
  const q = { x: d.x * k, y: c.y + d.y * k, z: c.z + d.z * k }, v = (w.lv === 'feira' ? 40 : V) * (.2 + .8 * draw), T = Math.hypot(q.x - o.x, q.y - o.y, q.z - o.z) / v, T0 = ZERO[w.lv] / V;   // T0: distância em que a flecha acerta bem onde se mira
  return { x: o.x, y: o.y, z: o.z, vx: (q.x - o.x) / T, vy: (q.y - o.y) / T + G * T0 / 2, vz: (q.z - o.z) / T };
}
function land(w, p, gx, gy, draw, z) { const a = launch(w, p, gx, gy, draw), t = (z - a.z) / a.vz; return { x: a.x + a.vx * t + w.wind * t * t / 2, y: a.y + a.vy * t - G * t * t / 2, t }; }
// mira que leva a flecha a um ponto (usada pela CPU e pela dica da primeira rodada)
function solve(w, p, x, y, z, draw) { let ax = x, ay = y, g; for (let i = 0; i < 5; i++) { g = toAim(w, ax, ay, z); const l = land(w, p, g.gx, g.gy, draw, z); ax += x - l.x; ay += y - l.y; } return toAim(w, ax, ay, z); }
function ringOf(w, x, y) { const d = Math.hypot(x - w.tgt.x, y - w.tgt.y) / w.tgt.r; return d >= 1.03 ? 0 : clamp(10 - Math.floor(d * 10), 1, 10); }
function fire(w, p) {
  let gx = p.gx, gy = p.gy; const q = p.log[0]; if (q && p.over < TIRED) { gx = q[0]; gy = q[1]; }   // soltar treme a mão: vale um instante antes
  const a = launch(w, p, gx, gy, p.draw); a.id = w.ids++; a.slot = p.slot; a.age = 0; w.arrows.push(a); w.fx.push({ k: 'shoot', slot: p.slot, p: r2(p.draw) }); if (!p.finger) buzz(p, 'hit');   // com o dedo, o próprio celular já fez o barulho da corda
  p.draw = 0; p.over = 0; p.full = false; p.armed = false; p.hint = '';
  if (w.tgt) p.done = true; else p.cool = .22;
}
function pull(w, p, i, dt) {   // mira e corda
  p.on = i.on; const k = 1 - Math.exp(-dt * 13); p.gx += (clamp(i.ax, -1.15, 1.15) - p.gx) * k; p.gy += (clamp(i.ay, -1.15, 1.15) - p.gy) * k;
  p.cool = Math.max(0, p.cool - dt); const can = !p.done && p.cool <= 0 && w.st === 'aim';
  if (!can) { p.draw = 0; p.over = 0; p.full = false; p.armed = false; p.log = []; return; }
  const drag = typeof i.drag === 'number' ? i.drag : null;
  if (i.hold && !p.armed) { p.armed = true; p.finger = drag !== null; w.fx.push({ k: 'pull', slot: p.slot }); if (!p.finger) buzz(p, 'pull'); }
  if (p.armed && drag !== null && (i.hold || i.release)) {   // a corda fica onde o dedo está; voltou o dedo, a corda afrouxa e a mão descansa
    p.draw = i.release ? drag : p.draw + (drag - p.draw) * Math.min(1, dt * 28); if (drag > .97 && p.draw > .95) p.draw = 1;
    if (p.draw < .9) { p.full = false; p.over = Math.max(0, p.over - dt * 2); }
  }
  if (p.armed && i.hold) {
    if (drag === null) p.draw = Math.min(1, p.draw + dt / (w.lv === 'feira' ? .45 : w.lv === 'castelo' ? .6 : .85));
    if (p.draw >= .97) { if (!p.full) { p.full = true; w.fx.push({ k: 'full', slot: p.slot }); if (!p.finger) buzz(p, 'tick'); } p.over += dt; if (p.over > TIRED) { const s = (p.over - TIRED) / 2 * .1; p.gx += Math.sin(w.time * 31 + p.slot) * s * .5; p.gy += Math.cos(w.time * 37 + p.slot) * s * .5; } }
  }
  p.log.push([p.gx, p.gy]); if (p.log.length > 6) p.log.shift();
  if (p.armed && (!i.hold || p.over > DROP)) {
    if (p.draw < .3) { p.armed = false; p.draw = 0; p.hint = p.finger ? 'Puxe mais!' : 'Segure mais tempo!'; buzz(p, 'tick'); } else fire(w, p);
  }
}
const seg = (a, h, x, y, z) => {   // menor distância do trecho andado neste passo até um ponto
  const dx = a.vx * h, dy = a.vy * h, dz = a.vz * h, m = dx * dx + dy * dy + dz * dz, t = clamp(((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / m, 0, 1); return Math.hypot(a.x + dx * t - x, a.y + dy * t - y, a.z + dz * t - z);
};
function fly(w, dt) {
  for (const a of w.arrows) {
    a.age += dt; a.vx += w.wind * dt; a.vy -= G * dt; const p = w.ps[a.slot];
    if (w.tgt) {
      const nz = a.z + a.vz * dt; if (a.z < w.tgt.z && nz >= w.tgt.z) {
        const t = (w.tgt.z - a.z) / a.vz, x = a.x + a.vx * t, y = a.y + a.vy * t, n = ringOf(w, x, y); a.dead = true; p.last = n; p.pts += n;
        if (n) { w.stuck.push({ id: a.id, x: x - w.tgt.x, y: y - w.tgt.y, s: a.slot }); if (n === 10) p.tens++; }
        w.fx.push({ k: 'ring', slot: a.slot, n, x: r2(x), y: r2(y), z: w.tgt.z }); buzz(p, n === 10 ? 'great' : n > 6 ? 'good' : n ? 'tick' : 'bad'); continue;
      }
    } else for (const e of w.items) {
      if (e.dead || a.dead) continue; const f = w.lv === 'castelo' ? FOE[e.k] : null; let hit = false, head = false;
      if (!f) hit = seg(a, dt, e.x, e.y, e.z) < e.r + .1;
      else if (f.b) { head = seg(a, dt, e.x, e.y + f.h, e.z) < f.r * .72; hit = head || seg(a, dt, e.x, e.y + f.b, e.z) < f.r + .1 || seg(a, dt, e.x, e.y + f.b * .4, e.z) < f.r; } else hit = seg(a, dt, e.x, e.y, e.z) < f.r + .1;
      if (hit) { a.dead = true; f ? hurt(w, p, e, head) : prize(w, p, e); }
    }
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    if (!a.dead && (a.y < .02 || a.z > 60 || (w.lv === 'feira' && a.z > 12.6) || a.age > 4)) {
      a.dead = true; p.row = 0; w.fx.push({ k: 'miss', slot: a.slot, x: r2(a.x), y: r2(Math.max(0, a.y)), z: r2(a.z) });
      if (w.tgt) { p.last = 0; buzz(p, 'bad'); }
    }
  }
  w.arrows = w.arrows.filter(a => !a.dead);
}
// ---------- feira ----------
function shelf(w, row, x) { const gold = row === 1 && w.rnd() < .12; w.items.push({ id: w.ids++, k: row ? (gold ? 'o' : 'd') : 'a', x, y: row ? 2.35 : 1.05, z: 11, vx: row ? -1.5 : 1.15, vy: 0, r: row ? .36 : .33, v: gold ? 5 : row ? 3 : 2, row }); }
function prize(w, p, e) {
  e.dead = true; let v = e.v; if (v > 0) { p.row++; v += Math.min(2, Math.floor(p.row / 4)); } else p.row = 0; p.pts = Math.max(0, p.pts + v);
  w.fx.push({ k: 'prize', slot: p.slot, i: e.k, n: v, x: r2(e.x), y: r2(e.y), z: e.z, row: p.row }); buzz(p, v < 0 ? 'bad' : v > 4 ? 'great' : 'good');
}
function fair(w, dt) {
  w.clock -= dt; const end = w.clock < 15, k = end ? 1.35 : 1; if (end && !w.rush) { w.rush = true; w.say = { t: 'ÚLTIMOS 15 SEGUNDOS!', s: 'Tudo mais rápido', color: '#f0443a' }; }
  w.spawn -= dt; w.s0 = (w.s0 || 0) - dt * k; w.s1 = (w.s1 || 0) - dt * k;
  if (w.s0 <= 0) { w.s0 = 2.1; shelf(w, 0, -7.2); } if (w.s1 <= 0) { w.s1 = 1.9; shelf(w, 1, 7.2); }
  if (w.spawn <= 0) { w.spawn = (end ? .55 : 1) + w.rnd() * .5; const bomb = w.rnd() < .22; if (w.items.length < 17) w.items.push({ id: w.ids++, k: bomb ? 'x' : 'b', x: wobble(w.rnd) * 4.6, y: -.4, z: 10.4, vx: wobble(w.rnd) * .5, vy: .9 + w.rnd() * .7, r: .42, v: bomb ? -3 : 1, c: Math.floor(w.rnd() * 4) }); }
  for (const e of w.items) { e.x += e.vx * k * dt; e.y += e.vy * k * dt; if (Math.abs(e.x) > 7.4 || e.y > 5.2) e.dead = true; }
  w.items = w.items.filter(e => !e.dead);
  if (w.clock <= 0) { w.clock = 0; finish(w, 'ACABOU O TEMPO!'); }
}
// ---------- castelo ----------
function wave(w) {
  const n = w.ps.length, k = w.wave, q = []; let c = 5 + k * 2 + n * 2;
  for (let i = 0; i < c; i++) { const r = w.rnd(); q.push(k > 0 && r < .2 ? 'r' : k > 0 && r < .4 ? 'e' : k > 1 && r < .55 ? 'p' : 'n'); } if (k % 2 === 1 || k === w.stages - 1) q.splice(Math.floor(q.length * .6), 0, 'g');
  w.queue = q; w.spawn = .4; w.st = 'aim'; w.say = { t: 'ONDA ' + (k + 1) + (k === w.stages - 1 ? ' · A ÚLTIMA!' : ''), s: k ? '' : 'Não deixe chegarem no muro', color: '#ffce1f' };
}
function hurt(w, p, e, head) {
  const f = FOE[e.k]; e.hp--; e.f = .18; if (head && e.k !== 'g') e.hp = 0;
  if (e.hp > 0) { p.pts++; w.fx.push({ k: 'dent', slot: p.slot, x: r2(e.x), y: r2(e.y + (f.b || 0)), z: r2(e.z), i: e.k }); buzz(p, 'tick'); if (e.k === 'e') e.z += .6; else e.z += .25; return; }
  e.dead = true; const v = f.pts + (head ? 1 : 0); p.pts += v; p.row++; w.fx.push({ k: 'down', slot: p.slot, x: r2(e.x), y: r2(e.y), z: r2(e.z), i: e.k, n: v, h: head ? 1 : 0 }); buzz(p, head || e.k === 'g' ? 'great' : 'good');
}
function siege(w, dt) {
  w.spawn -= dt; const n = w.ps.length;
  if (w.queue.length && w.spawn <= 0 && w.items.length < 12) {
    const k = w.queue.shift(), f = FOE[k]; w.spawn = Math.max(.6, 2.1 - w.wave * .16 - n * .22) * (.7 + w.rnd() * .6);
    w.items.push({ id: w.ids++, k, x: wobble(w.rnd) * (k === 'g' ? 3 : 7), y: k === 'p' ? 3.4 + w.rnd() * 1.6 : 0, z: k === 'p' ? 32 : 36, hp: k === 'g' ? 3 + n : f.hp, s: w.rnd() * 6, f: 0, v: f.v * (.84 + w.wave * .08) });
  }
  for (const e of w.items) {
    const near = 1 - clamp((e.z - 5) / 31, 0, 1); e.z -= e.v * dt; e.f = Math.max(0, e.f - dt); e.x += (Math.sin(w.time * 1.3 + e.s) * (e.k === 'r' ? 1.6 : .5) - e.x * near * .12) * dt; if (e.k === 'p') e.y += Math.sin(w.time * 2.4 + e.s) * .9 * dt;
    if (e.z < 4.6) { e.dead = true; const h = e.k === 'g' ? 2 : 1; w.hearts = Math.max(0, w.hearts - h); w.fx.push({ k: 'breach', x: r2(e.x), z: 4.6, n: h }); for (const p of w.ps) buzz(p, 'bad'); }
  }
  w.items = w.items.filter(e => !e.dead);
  if (w.hearts <= 0) { finish(w, 'O CASTELO CAIU!', 'Onda ' + (w.wave + 1) + ' de ' + w.stages); return; }
  if (!w.queue.length && !w.items.length) { w.wave++; if (w.wave >= w.stages) finish(w, 'CASTELO SALVO!', w.hearts === 5 ? 'Nenhum invasor passou!' : ''); else wave(w); }
}
function finish(w, t, s) { w.st = 'end'; w.t = 0; w.saved = w.hearts > 0; w.say = { t, s: s || '', color: w.lv === 'castelo' && !w.hearts ? '#f0443a' : '#ffce1f' }; }

function step(w, ins, dt) {
  w.time += dt; if (w.result) return;
  const g = w.tgt; if (g && g.m && w.st !== 'show') { const T = w.time + g.k; if (g.m === 1) g.x = g.x0 + Math.sin(T * 1.1) * 1.1; else { g.x = g.x0 + Math.sin(T * .9) * .8; g.y = g.y0 + Math.sin(T * 1.7) * .45; } }
  for (const p of w.ps) pull(w, p, ins[p.slot], dt);
  let k = 1; if (w.slow) { k = w.slow.age > .12 ? .32 : 1; if (w.slow.dead) w.slow = null; }
  fly(w, dt * k);
  if (w.st === 'end') { w.t += dt; if (w.t > 2.3) { const sc = {}; for (const p of w.ps) sc[p.slot] = p.pts; w.result = rank(sc, pts); if (w.ps.every(p => !p.pts)) w.result.winners = []; } return; }
  if (w.lv === 'feira') return fair(w, dt); if (w.lv === 'castelo') return siege(w, dt);
  w.t += dt;
  if (w.st === 'aim') {
    // última flecha indo para o centro: câmera lenta
    if (!w.slow && w.arrows.length === 1 && w.ps.every(p => p.done) && w.arrows[0].age < .1) { const a = w.arrows[0], t = (g.z - a.z) / a.vz; if (!g.m && ringOf(w, a.x + a.vx * t + w.wind * t * t / 2, a.y + a.vy * t - G * t * t / 2) >= 9) w.slow = a; }
    const wait = w.ps.filter(p => !p.done), some = wait.length < w.ps.length; if (some && w.end === undefined) w.end = w.t + 6; if (!some) w.end = undefined;
    const lim = Math.min(LIMIT, w.end === undefined ? 99 : w.end); w.lim = Math.max(0, lim - w.t);
    for (const p of wait) if (w.t > lim || (!p.on && (some || w.t > 4))) { if (p.draw >= .3) fire(w, p); else { p.done = true; p.last = p.last === null ? -1 : p.last; p.draw = 0; } }
    if (w.ps.every(p => p.done) && !w.arrows.length) {
      w.st = 'show'; w.t = 0; w.end = undefined; const top = w.ps.filter(p => p.last === 10);
      if (top.length) { w.say = { t: 'NA MOSCA!', s: top.map(p => p.name).join(' e '), slot: top[0].slot }; w.fx.push({ k: 'bull', slot: top[0].slot }); }
    }
  } else if (w.t > 1.5) {
    w.shot++; if (w.shot < SHOTS) return shots(w); w.stage++; if (w.stage >= w.stages) { w.stage = w.stages - 1; return finish(w, 'FIM DAS FLECHAS!'); } setStage(w);
  }
}
// ---------- CPU ----------
function bot(w, slot, skill, dt) {
  const p = w.ps[slot], r = w.rnd; if (w.st !== 'aim' || p.done) { p.b = null; return { ax: p.gx, ay: p.gy }; }
  let b = p.b; if (!b) b = p.b = { t: 0, wait: w.tgt ? .5 + r() * .9 : [1, .6, .4][skill] * (.6 + r()), hold: .25 + r() * .5, ex: wobble(r) + wobble(r) * .5, ey: wobble(r) + wobble(r) * .5, id: 0, x: p.gx, y: p.gy };
  b.t += dt; let q, z, e = null;
  if (w.tgt) { const k = [1, .52, .24][skill] * w.tgt.r, T = .6; q = { x: w.tgt.x + b.ex * k, y: w.tgt.y + b.ey * k }; z = w.tgt.z; if (w.tgt.m === 1) q.x += Math.cos((w.time + w.tgt.k) * 1.1) * 1.2 * T * [.2, .6, .95][skill]; }
  else {
    e = w.items.find(v => v.id === b.id && !v.dead); if (!e) { const l = w.items.filter(v => v.v > 0 && (w.lv === 'castelo' ? v.z < 30 : Math.abs(v.x) < 5 && v.y > .5 && v.y < 3.9)); if (!l.length) return { ax: p.gx, ay: p.gy, hold: false }; l.sort((a, c) => (w.lv === 'castelo' ? a.z - c.z : c.v - a.v)); e = l[Math.min(l.length - 1, Math.floor(r() * (w.lv === 'castelo' ? 1 + w.ps.length : [6, 4, 3][skill])))]; b.id = e.id; }
    const f = w.lv === 'castelo' ? FOE[e.k] : null, k = [1.25, .75, .42][skill] * (f ? f.r : e.r) * (f ? 1 + e.z / 30 : 1.3), T = Math.max(.2, (e.z - w.cam.z) / 34) + .09; q = { x: e.x + (f ? 0 : e.vx) * T + b.ex * k, y: e.y + (f ? f.b : e.vy * T) + b.ey * k }; z = e.z - (f ? e.v * T : 0);
  }
  const s = solve(w, p, q.x, q.y, z, 1), c = 1 - Math.exp(-dt * [5, 8, 12][skill]); b.x += (clamp(s.gx, -1.1, 1.1) - b.x) * c; b.y += (clamp(s.gy, -1.1, 1.1) - b.y) * c;
  const out = { ax: b.x, ay: b.y, hold: b.t > b.wait };
  if (p.full && p.over > (w.tgt ? b.hold : [.35, .15, .03][skill]) && Math.hypot(p.gx - s.gx, p.gy - s.gy) < .06) { out.hold = false; out.release = true; p.b = null; }
  return out;
}
module.exports = {
  levels: [
    { id: 'alvo', name: 'Alvo', short: 'Alvo de anéis, cada vez mais longe.', solo: true, how: ['Aponte o celular para o alvo.', 'Arraste o dedo para baixo: a corda estica. Solte: a flecha voa.', 'Mais longe, a flecha cai: mire mais alto.', 'Não segure demais: a mão começa a tremer.'] },
    { id: 'feira', name: 'Feira', short: 'Maçãs, patos e balões contra o relógio.', solo: true, how: ['Todos atiram ao mesmo tempo.', 'Maçã 2, pato 3, balão 1, pato dourado 5.', 'Bomba tira 3 pontos.', 'Acertos seguidos valem mais.'] },
    { id: 'castelo', name: 'Castelo', short: 'Segure as ondas de invasores.', solo: true, how: ['Vocês defendem o mesmo muro. Ele aguenta 5 batidas.', 'Flecha na cabeça derruba na hora.', 'Quem fizer mais pontos ganha.'] },
    { id: 'vento', name: 'Vento forte', short: 'O vento empurra e o alvo voa.', solo: true, how: ['Veja a biruta e as folhas: o vento empurra a flecha.', 'Mire para o lado contrário do vento.', 'O alvo preso nos balões também balança.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Partida', values: SIZES, def: 1 }, grip: 'bow', gripText: 'Segure o celular em pé e aponte para a TV. Arraste o dedo para baixo para puxar a corda e solte para atirar.', hz: 60,
  create, step, bot, solve, land, ringOf, toAim,
  turn: () => -1,
  snapshot: w => {
    const c = w.cam, g = w.tgt, first = g && w.st === 'aim' && w.stage < 2 && w.shot === 0;
    return {
      lv: w.lv, st: w.st, cam: [r2(c.y), r2(c.z), r3(c.a), r3(c.tv)], wind: w.wind, stage: w.stage, stages: w.stages, shot: w.shot, clock: w.clock === null ? null : r2(w.clock), lim: g && w.st === 'aim' ? r2(w.lim || 0) : 0, slow: w.slow ? w.slow.id : 0,
      tgt: g ? { x: r3(g.x), y: r3(g.y), z: g.z, r: r2(g.r), m: g.m } : null, tip: first ? tip(w) : null,
      ps: w.ps.map(p => ({ id: p.slot, sx: r2(p.sx), gx: r3(p.gx), gy: r3(p.gy), d: r2(p.draw), o: r2(clamp((p.over - TIRED) / 2, 0, 1)), k: p.done ? 1 : 0, l: p.last, n: p.pts, row: p.row, hint: p.hint, on: p.on ? 1 : 0 })),
      ar: w.arrows.map(a => ({ id: a.id, s: a.slot, x: r2(a.x), y: r2(a.y), z: r2(a.z), vx: r2(a.vx), vy: r2(a.vy), vz: r2(a.vz) })),
      sk: w.stuck.map(a => [r2(a.x), r2(a.y), a.s]),
      it: w.items.map(e => (w.lv === 'castelo' ? { id: e.id, k: e.k, x: r2(e.x), y: r2(e.y), z: r2(e.z), hp: e.hp, f: e.f > 0 ? 1 : 0 } : { id: e.id, k: e.k, x: r2(e.x), y: r2(e.y), z: e.z, c: e.c || 0 })),
      hearts: w.lv === 'castelo' ? w.hearts : null, wave: w.wave, saved: w.saved ? 1 : 0,
    };
  },
  private: (w, slot) => {
    const p = w.ps[slot], can = w.st === 'aim' && !p.done, status = pts(p.pts);
    return { mode: 'point', drag: true, btn: !can ? 'Espere' : p.over > TIRED ? 'Solte logo!' : p.full ? 'Solte!' : p.draw > 0 ? 'Puxando…' : p.hint || 'Puxe a corda', status, msg: can ? '' : w.st === 'end' ? 'Fim de jogo!' : 'Olhe a TV.', prop: { n: can ? 1 : 0 }, ev: p.ev };
  },
};
function tip(w) { const s = solve(w, w.ps[0], w.tgt.x, w.tgt.y, w.tgt.z, 1); return [r3(s.gx), r3(s.gy)]; }
