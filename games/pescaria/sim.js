// Pescaria: todo mundo pesca ao mesmo tempo. x para a direita da TV, y para cima (0 = água), z para longe do píer.
// Cada pessoa passa por: aim (mira) → cast (anzol no ar) → wait (espera) → hook (mordeu!) → reel (briga) → show (foto com o peixe) ou fail.
// A briga é uma conta de tensão: enrolar puxa o peixe e estica a linha; inclinar contra o peixe alivia; vermelho por muito tempo arrebenta.
// No gelo não tem arremesso: é reflexo. A mordida vem para todos ao mesmo tempo e quem puxa primeiro leva o maior.
'use strict';
const { clamp, r2, wobble, rank, pick } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const XW = 11.5, Z0 = 3.4, Z1 = 15.5, PZ = .4, NEAR = 2.3, EXTRA = 9;
// nome, kg mín., kg máx., força 0…1, faixa de z, pontos na encomenda
const SP = [
  ['Lambari metido', .3, .7, .08, 3.4, 7, 2], ['Tilápia de feira', .8, 1.8, .2, 3.6, 8.5, 3], ['Traíra fofoqueira', 1.2, 2.8, .36, 5, 11, 3], ['Tucunaré pintoso', 2.5, 5.5, .52, 6.5, 13, 4],
  ['Pintado sem tinta', 5, 10, .7, 9, 15, 5], ['Pirarucu chefão', 12, 22, .92, 10.5, 15.5, 8], ['Dourado de novela', 9, 12, .5, 6, 13, 0],
  ['Bota velha', .3, .6, 0, 0, 0, 0], ['Pneu careca', 2, 3, .1, 0, 0, 0], ['Lata de sardinha', .1, .2, 0, 0, 0, 0],
  ['Sardinha sem lata', .3, .6, .08, 3.4, 8, 0], ['Baiacu bravo', 1.5, 3, .3, 4, 10, 0], ['Robalo sonso', 3, 6, .48, 6, 13, 0], ['Polvo abraçador', 4, 8, .6, 7, 14, 0], ['Atum bombado', 9, 16, .78, 9, 15.5, 0], ['Peixe-espada ninja', 13, 24, .95, 10.5, 15.5, 0],
  ['Truta de cachecol', .5, 2, .2, 0, 0, 0], ['Salmão chique', 2, 5, .4, 0, 0, 0], ['Bacalhau friorento', 5, 30, .6, 0, 0, 0], ['Só a espinha', .1, .1, 0, 0, 0, 0],
];
const GOLD = 6, BONE = 19;
const POOL = { lagoa: [0, 0, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5], encomenda: [0, 1, 2, 3, 4, 5], mar: [10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15] };
const ORD = [0, 1, 2, 3, 3, 1, 2, 4, 4, 5];
const P = (w, s) => w.ps[s];
const buzz = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const kgText = v => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',') + ' kg';
const say = (w, t, s, p) => { w.say = p ? { t, s, slot: p.slot } : { t, s, color: '#ffce1f' }; };
const set = (p, st) => { p.st = st; p.t = 0; };
const lane = (i, n) => (n === 1 ? 0 : n === 2 ? [-3.4, 3.4][i] : n === 3 ? [-5, 0, 5][i] : [-6.3, -2.1, 2.1, 6.3][i]);
const len = kg => clamp(.55 + Math.sqrt(kg) * .42, .6, 2.7);

function create(entrants, o) {
  const n = entrants.length, i = Math.max(0, ['Curta', 'Normal', 'Longa'].indexOf(o.length));
  const w = {
    level: o.level, ice: o.level === 'gelo', rnd: o.rnd, time: 0, fx: [], say: null, result: null, clock: [110, 170, 250][i], rush: false, over: 0, seq: 1, fish: [], orders: [], oid: 1, gold: 14, sharks: [],
    ps: entrants.map((e, k) => ({ slot: e.slot, name: e.name, bot: e.bot, x: lane(k, n), st: 'aim', t: 0, aim: 0, hold: 0, bx: 0, by: 0, bz: 0, to: null, fish: null, left: 0, next: 0, dip: 0, tn: 0, reel: 0, tilt: 0, dir: 1, run: false, rt: 0, sta: 1, hot: 0, slack: 0, cool: 0, k: 0, kg: 0, note: '', score: 0, n: 0, best: 0, bestK: -1, plan: {}, react: 0, burn: false, place: 0 })),
    r: null, rounds: [12, 18, 26][i], round: 0,
  };
  for (const p of w.ps) tip(p);
  if (w.ice) { newRound(w); return w; }
  while (w.fish.length < cap(w)) spawn(w, false);
  if (w.level === 'encomenda') for (let k = 0; k < 3; k++) w.orders.push(newOrder(w));
  if (w.level === 'mar') for (let k = 0; k < (n > 2 ? 2 : 1); k++) w.sharks.push({ id: k, x: k ? 9 : -9, z: 12, tx: 0, tz: 9, who: -1, wait: 9 + k * 5, stun: 0 });
  return w;
}
const tip = p => { p.bx = p.x + .5; p.by = 1.7; p.bz = PZ + 1.5; };
const cap = w => (w.level === 'encomenda' ? 12 : 8 + w.ps.length);

// ---------- peixes ----------
function spawn(w, edge, k) {
  if (k === undefined) {
    const pool = POOL[w.level], need = w.level === 'encomenda' ? pool.concat(w.orders.map(q => q.k)).filter(q => w.fish.filter(f => f.k === q).length < 2) : pool.filter(q => SP[q][3] < .9 || !w.fish.some(f => f.k === q));
    k = pick(need.length ? need : pool, w.rnd);
  }
  const s = SP[k], kg = s[1] + (s[2] - s[1]) * w.rnd() * (.5 + .5 * w.rnd()), side = w.rnd() < .5 ? -1 : 1;
  const f = { id: w.seq++, k, kg, L: len(kg), x: edge ? side * (XW + 2.5) : (w.rnd() * 2 - 1) * XW, z: s[4] + w.rnd() * (s[5] - s[4]), a: side > 0 ? Math.PI : 0, v: .7 + w.rnd() * .5, tx: 0, tz: 0, by: -1, flee: 0, life: 0 };
  goal(w, f); if (k === GOLD) { f.tx = -side * (XW + 3); f.v = 1.3; } w.fish.push(f); return f;
}
function goal(w, f) { const s = SP[f.k]; f.tx = (w.rnd() * 2 - 1) * XW; f.tz = clamp(s[4] + w.rnd() * (s[5] - s[4]), Z0, Z1); }
function swim(f, tx, tz, v, dt) {
  const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz); if (d < .02) return d;
  let da = Math.atan2(dz, dx) - f.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  f.a += clamp(da, -5 * dt, 5 * dt); const m = Math.min(d, v * dt); f.x += dx / d * m; f.z += dz / d * m; return d - m;
}
function moveFish(w, dt) {
  for (const f of w.fish) {
    f.life += dt; f.flee = Math.max(0, f.flee - dt);
    const p = f.by >= 0 ? P(w, f.by) : null;
    if (p && p.fish === f && (p.st === 'reel' || p.st === 'hook')) { const run = p.st === 'reel' && p.run; f.x = p.bx; f.z = p.bz; f.a = run ? (p.dir > 0 ? .5 : Math.PI - .5) : Math.atan2(PZ - f.z, p.x - f.x); continue; }
    if (p && p.fish === f && p.st === 'wait') { const ang = Math.atan2(f.z - p.bz, f.x - p.bx), g = f.L * .5 + .1; swim(f, p.bx + Math.cos(ang) * g, p.bz + Math.sin(ang) * g, 3.4, dt); if (p.left <= 0 && Math.hypot(f.x - p.bx, f.z - p.bz) < g + .15) f.a = ang + Math.PI; continue; }
    f.by = -1; if (swim(f, f.tx, f.tz, f.flee ? 5 : f.v, dt) < .3) { if (f.k === GOLD) f.gone = true; else goal(w, f); }
  }
  w.fish = w.fish.filter(f => !f.gone);
  if (w.fish.filter(f => f.k !== GOLD).length < cap(w)) spawn(w, true);
  w.gold -= dt; if (w.gold < 0) { w.gold = w.rush ? 14 : 30; if (!w.fish.some(f => f.k === GOLD)) { spawn(w, true, GOLD); w.fx.push({ k: 'gold' }); } }
}
function newOrder(w) { let k, i = 0; do k = pick(ORD, w.rnd); while (w.orders.some(q => q.k === k) && i++ < 20); return { id: w.oid++, k, v: SP[k][6] }; }

// ---------- cada pescador ----------
function castTo(w, p, s, i) {
  const pw = clamp(s.p, .08, 1), a = clamp(p.aim + clamp(s.x || 0, -1, 1) * (i.touch ? 32 : 9), -48, 48) * Math.PI / 180, R = 3.6 + pw * 11.6;
  p.to = { x: clamp(p.x + Math.sin(a) * R, -XW, XW), z: clamp(PZ + Math.cos(a) * R, Z0, Z1), T: .45 + pw * .35, x0: p.x + .5, z0: PZ + 1 };
  set(p, 'cast'); p.fish = null; buzz(p, 'hit'); w.fx.push({ k: 'cast', slot: p.slot, x: r2(p.x), p: r2(pw) });
}
function free(p) { if (p.fish) { p.fish.by = -1; p.fish.flee = 1.6; } p.fish = null; }
function fail(w, p, note, k) { free(p); p.note = note; buzz(p, 'bad'); w.fx.push({ k: k || 'lost', slot: p.slot, x: r2(p.bx), z: r2(p.bz), t: note }); set(p, 'fail'); p.tn = 0; p.dip = 0; }
function hooked(w, p, fast) {
  set(p, 'reel'); p.sta = fast ? .7 : 1; p.tn = .3; p.reel = 0; p.tilt = 0; p.hot = 0; p.slack = 0; p.run = false; p.rt = .5; p.dip = 0; p.cool = .35; p.dir = w.rnd() < .5 ? -1 : 1;
  buzz(p, fast ? 'great' : 'good'); w.fx.push({ k: 'hooked', slot: p.slot, x: r2(p.bx), z: r2(p.bz), fast: fast ? 1 : 0, big: SP[p.k][3] > .6 ? 1 : 0 });
}
function land(w, p) {
  const k = p.k, kg = p.kg; let pts = kg, note = '';
  if (w.level === 'encomenda') {
    const m = w.orders.filter(q => q.k === k || k === GOLD).sort((a, b) => b.v - a.v)[0];
    pts = m ? m.v : k === 7 || k === 8 || k === 9 ? 0 : 1; note = m ? 'ENTREGUE! +' + m.v : pts ? 'Fora da lista: +1' : 'Lixo: +0';
    if (m) { const at = w.orders.indexOf(m); w.orders.splice(at, 1); w.orders.splice(at, 0, newOrder(w)); w.fx.push({ k: 'order', i: at }); }
  }
  p.score += pts; p.n++; if (kg > p.best) { p.best = kg; p.bestK = k; } p.note = note;
  if (p.fish) p.fish.gone = true; p.fish = null; w.fish = w.fish.filter(f => !f.gone);
  const big = SP[k][3] > .74 || k === GOLD; buzz(p, big ? 'win' : 'great'); w.fx.push({ k: 'land', slot: p.slot, x: r2(p.x), sp: k, kg: r2(kg), big: big ? 1 : 0 });
  if (big) say(w, SP[k][0].toUpperCase() + '!', p.name + ': ' + kgText(kg), p);
  set(p, 'show'); p.tn = 0; tip(p);
}
function junk(w) { const k = pick([7, 7, 8, 9], w.rnd), s = SP[k]; return { k, kg: s[1] + w.rnd() * (s[2] - s[1]) }; }

function angler(w, p, i, dt) {
  p.t += dt; p.cool = Math.max(0, p.cool - dt); const sw = i.swing, r = w.rnd;
  if (p.st === 'aim') {
    p.aim += (clamp(i.yaw * 1.1 + (i.touch ? i.ax * 40 : 0), -45, 45) - p.aim) * Math.min(1, dt * 12); if (i.hold) p.hold += dt;
    if (w.over) return;
    if (sw) castTo(w, p, sw, i); else if (i.release && p.hold > .3) castTo(w, p, { p: .22, x: 0 }, i);   // soltou sem balançar: arremesso curtinho
    if (!i.hold) p.hold = 0; return;
  }
  if (p.st === 'cast') {
    const u = Math.min(1, p.t / p.to.T); p.bx = p.to.x0 + (p.to.x - p.to.x0) * u; p.bz = p.to.z0 + (p.to.z - p.to.z0) * u; p.by = 2.2 * (1 - u) + Math.sin(u * Math.PI) * (1.4 + p.to.T * 2);
    if (u >= 1) { p.by = 0; set(p, 'wait'); p.left = 1 + Math.floor(r() * 2.6); p.next = 9; p.void = true; w.fx.push({ k: 'plop', slot: p.slot, x: r2(p.bx), z: r2(p.bz) }); }
    return;
  }
  if (p.st === 'wait') {
    p.dip = Math.max(0, p.dip - dt * 3);
    if (!p.fish && p.t < 90) {   // peixe perto vem logo; longe demora, e no vazio às vezes vem lixo
      const near = w.fish.filter(f => f.by < 0 && !f.flee).map(f => [Math.hypot(f.x - p.bx, f.z - p.bz) - f.L * .3, f]).sort((a, b) => a[0] - b[0])[0], quick = w.rush ? .5 : 1;
      if (near && near[0] < 2.6 && p.t > .35) { p.fish = near[1]; p.void = false; }
      else if (p.t > 2 * quick) { if (r() < .4) { p.t = 100; p.left = 0; p.next = .5; const j = junk(w); p.k = j.k; p.kg = j.kg; } else if (near) p.fish = near[1]; }
      if (p.fish) { p.fish.by = p.slot; p.k = p.fish.k; p.kg = p.fish.kg; p.next = 9; }
    }
    const f = p.fish;
    if (f && p.next > 5 && Math.hypot(f.x - p.bx, f.z - p.bz) < f.L * .5 + .3) p.next = .25 + r() * .5;
    if (p.next < 5) {
      if (sw && sw.p > .3 && p.t > .5 && f) return fail(w, p, 'Cedo demais!', 'early');
      p.next -= dt;
      if (p.next <= 0) {
        if (p.left-- > 0) { p.dip = .45; p.next = (.45 + r() * .75) * (w.rush ? .7 : 1); buzz(p, 'tick'); w.fx.push({ k: 'nib', x: r2(p.bx), z: r2(p.bz) }); }
        else { set(p, 'hook'); p.dip = 1; buzz(p, 'pull'); w.fx.push({ k: 'bite', slot: p.slot, x: r2(p.bx), z: r2(p.bz) }); }
      }
    }
    return;
  }
  if (p.st === 'hook') {
    p.dip = 1; if (sw && sw.p > .08) return hooked(w, p, p.t < .42 + LAG);
    if (p.t > 1.25 + LAG) fail(w, p, 'Escapou: puxe na hora!'); return;
  }
  if (p.st === 'reel') return fight(w, p, i, dt);
  if (p.st === 'show') { if (p.t > (SP[p.k][3] > .74 ? 2.4 : 1.7)) { set(p, 'aim'); p.hold = 0; } return; }
  if (p.st === 'fail' && p.t > 1) { set(p, 'aim'); p.hold = 0; tip(p); }
}
function fight(w, p, i, dt) {
  const s = SP[p.k][3], r = w.rnd, want = clamp(Math.max(i.hold ? .7 : 0, i.spd > .06 ? .25 + i.spd * 1.3 : 0), 0, 1);
  p.reel += (want - p.reel) * Math.min(1, dt * 9); p.tilt += (clamp(i.roll / 28, -1, 1) - p.tilt) * Math.min(1, dt * 7);
  p.rt -= dt; if (p.rt <= 0) { p.run = !p.run && r() < (s * 1.5) * (.35 + .65 * p.sta); p.rt = p.run ? .8 + s * 1.1 + r() * .6 : .8 + r() * (1.5 - s * .6); if (p.run) { p.dir = r() < .5 ? -1 : 1; buzz(p, 'tick'); w.fx.push({ k: 'run', slot: p.slot, x: r2(p.bx), z: r2(p.bz), sp: p.k, big: s > .45 ? 1 : 0, d: p.dir }); } }
  const c = p.run ? -p.tilt * p.dir : 0, dx = p.x + .3 - p.bx, dz = PZ + 1 - p.bz, d = Math.hypot(dx, dz) || 1;
  const goalT = p.run ? .34 + .46 * s + p.reel * .56 - c * .3 : .1 + p.reel * (.36 + .22 * s);
  p.tn += (goalT - p.tn) * Math.min(1, dt * (goalT > p.tn ? 2.6 : 4));
  let pull = p.reel * (p.run ? 1.1 : 3.7 - 1.5 * s);
  if (i.swing && i.swing.p > .15 && !p.cool) { p.cool = .55; pull += (12 + i.swing.p * 26) * (1 - s * .45); p.tn += (p.run ? .24 : .09) + s * .08; w.fx.push({ k: 'pump', slot: p.slot, x: r2(p.bx), z: r2(p.bz) }); bonk(w, p); }
  p.touch = i.touch; if (i.touch && i.press) bonk(w, p);   // no toque não dá para balançar: apertar de novo espanta
  if (p.run) { const v = 2.1 * s * (1 - .75 * clamp(c, 0, 1)) * (.5 + .5 * p.sta); p.bx += p.dir * v * .8 * dt; p.bz += v * .55 * dt; }
  p.bx = clamp(p.bx + dx / d * pull * dt, -XW, XW); p.bz = clamp(p.bz + dz / d * pull * dt, 1.2, Z1 + 1);
  p.sta = Math.max(0, p.sta - dt * (.045 + p.reel * .04 + clamp(c, 0, 1) * .16));
  p.good = c > .35;
  if (p.tn > .97) { p.hot += dt; if (Math.floor(p.hot / .22) !== Math.floor((p.hot - dt) / .22)) buzz(p, 'tick'); } else p.hot = Math.max(0, p.hot - dt * .8);
  p.slack = p.reel < .08 && !i.swing ? p.slack + dt : 0;
  if (p.hot > .85) return fail(w, p, 'A linha arrebentou!', 'snap');
  if (p.slack > 6) return fail(w, p, 'Fugiu: não pare de enrolar!');
  if (d < NEAR || p.bz < 1.8) land(w, p);
}

// ---------- tubarões ----------
function bonk(w, p) { for (const s of w.sharks) if (s.who === p.slot && Math.hypot(s.x - p.bx, s.z - p.bz) < 4.2) { s.stun = 1.2; s.who = -1; s.wait = 7 + w.rnd() * 5; s.tx = s.x < 0 ? -XW : XW; s.tz = 14; buzz(p, 'great'); w.fx.push({ k: 'bonk', x: r2(s.x), z: r2(s.z), slot: p.slot }); } }
function sharkStep(w, s, dt) {
  s.stun = Math.max(0, s.stun - dt); if (!s.a) s.a = .01;
  if (s.who >= 0) {
    const p = P(w, s.who); if (p.st !== 'reel') { s.who = -1; s.wait = 4 + w.rnd() * 4; return; }
    if (swim(s, p.bx, p.bz, 2.5, dt) < .5) {
      w.fx.push({ k: 'chomp', x: r2(p.bx), z: r2(p.bz), slot: p.slot }); if (p.fish) { p.fish.gone = true; p.fish = null; w.fish = w.fish.filter(f => !f.gone); }
      say(w, 'NHAC!', 'O tubarão roubou o peixe de ' + p.name, p); p.k = BONE; p.kg = .1; s.who = -1; s.wait = 9 + w.rnd() * 5; goalShark(w, s); land(w, p);
    }
    return;
  }
  if (swim(s, s.tx, s.tz, s.stun ? 6 : 1.7, dt) < .4) goalShark(w, s);
  s.wait -= dt; if (s.wait > 0) return;
  const t = w.ps.filter(p => p.st === 'reel' && p.kg > 2.5 && p.k !== 8 && !w.sharks.some(q => q.who === p.slot)).sort((a, b) => b.kg - a.kg)[0];
  if (t) { s.who = t.slot; buzz(t, 'bad'); w.fx.push({ k: 'shark', slot: t.slot, x: r2(s.x), z: r2(s.z) }); } else s.wait = .4;
}
function goalShark(w, s) { s.tx = (w.rnd() * 2 - 1) * XW; s.tz = 7 + w.rnd() * 8; }

// ---------- gelo: duelo de reflexo ----------
function newRound(w) {
  w.round++; const r = w.rnd, n = Math.floor(r() * 3.4), plan = []; let t = .9 + r() * 1.1;
  for (let k = 0; k < n; k++) { plan.push([t, r() < .6 ? 'nib' : 'foca']); t += .75 + r() * 1.1; }
  w.r = { st: 'wait', t: 0, plan, bite: t + .1 + r() * .9, kg: (2.5 + w.round * .35) * (.7 + r() * .7), last: w.round >= w.rounds, seal: 0, count: 0 };
  for (const p of w.ps) { p.burn = false; p.react = 0; p.place = 0; p.kg = 0; p.dip = 0; p.note = ''; set(p, 'wait'); p.bx = p.x; p.bz = 2.6; p.by = 0; }
  if (w.r.last) { w.r.kg *= 2.5; say(w, 'ÚLTIMA FISGADA', 'O bacalhau gigante vem aí'); w.r.bite += 1.2; for (const q of w.r.plan) q[0] += 1.2; }
}
function iceStep(w, ins, dt) {
  const q = w.r; q.t += dt; q.seal = Math.max(0, q.seal - dt);
  for (const p of w.ps) p.t += dt;
  if (q.st === 'wait') {
    for (const p of w.ps) p.dip = Math.max(0, p.dip - dt * 3);
    while (q.plan.length && q.t > q.plan[0][0]) { const f = q.plan.shift()[1]; w.fx.push({ k: f }); if (f === 'foca') q.seal = .8; else for (const p of w.ps) { p.dip = .45; buzz(p, 'tick'); } }
    for (const p of w.ps) { const s = ins[p.slot].swing; if (s && s.p > .22 && !p.burn && q.t > .45) { p.burn = true; p.note = 'Queimou!'; set(p, 'fail'); buzz(p, 'bad'); w.fx.push({ k: 'burn', slot: p.slot, x: r2(p.x) }); } }
    if (q.t > q.bite) { q.st = 'bite'; q.t = 0; w.fx.push({ k: 'bite', all: 1 }); for (const p of w.ps) if (!p.burn) { set(p, 'hook'); p.dip = 1; buzz(p, 'pull'); } }
  } else if (q.st === 'bite') {
    const now = w.ps.filter(p => !p.burn && !p.react && ins[p.slot].swing && ins[p.slot].swing.p > .08);
    for (const p of now) p.react = Math.max(.08, q.t - LAG);
    const m = [1, .6, .38, .22][q.count];
    for (const p of now) {
      p.place = q.count + 1; const f = p.react < .28 ? 1.4 : p.react < .75 ? 1 : .6; p.kg = Math.max(.3, q.kg * m * f); p.k = p.kg > 6 ? 18 : p.kg > 2.2 ? 17 : 16; p.score += p.kg; p.n++; if (p.kg > p.best) { p.best = p.kg; p.bestK = p.k; }
      p.note = p.react < .28 ? 'RELÂMPAGO!' : ''; set(p, 'show'); buzz(p, p.place === 1 ? 'great' : 'good'); w.fx.push({ k: 'land', slot: p.slot, x: r2(p.x), sp: p.k, kg: r2(p.kg), big: q.last && p.place === 1 ? 1 : 0, ice: 1 });
    }
    q.count += now.length;
    if (q.t > 1.5 || w.ps.every(p => p.burn || p.react)) { q.st = 'show'; q.t = 0; for (const p of w.ps) if (!p.burn && !p.react) { p.note = 'Dormiu!'; set(p, 'fail'); buzz(p, 'bad'); } }
  } else if (q.t > (q.last ? 2.6 : 1.9)) { if (q.last) finish(w); else newRound(w); }
}

function finish(w) {
  const enc = w.level === 'encomenda', sc = {}; for (const p of w.ps) sc[p.slot] = Math.round(p.score * 10) / 10;
  w.result = rank(sc, v => (enc ? v + (v === 1 ? ' ponto' : ' pontos') : kgText(v)));
}
function step(w, ins, dt) {
  if (w.result) return; w.time += dt;
  if (w.ice) return iceStep(w, ins, dt);
  const was = w.clock; w.clock = Math.max(0, w.clock - dt);
  if (was > 30 && w.clock <= 30) { w.rush = true; w.gold = Math.min(w.gold, 1); say(w, 'HORA DO RUSH', 'Últimos 30 segundos: os peixes estão com fome!'); w.fx.push({ k: 'rush' }); }
  for (const p of w.ps) angler(w, p, ins[p.slot], dt);
  for (const s of w.sharks) sharkStep(w, s, dt);
  moveFish(w, dt);
  if (!w.clock) {   // quem já está brigando com um peixe ainda pode tirar da água
    if (!w.over) { for (const p of w.ps) if (p.st === 'cast' || p.st === 'wait') { free(p); set(p, 'aim'); tip(p); } w.fx.push({ k: 'time' }); if (w.ps.some(p => p.st === 'reel' || p.st === 'hook')) say(w, 'TEMPO!', 'Quem fisgou ainda pode puxar'); }
    w.over += dt; if (w.over > .6 && (w.over > EXTRA || w.ps.every(p => p.st === 'aim' || (p.st === 'show' && p.t > 1.5)))) finish(w);
  }
}

// ---------- CPU ----------
function bot(w, slot, skill) {
  const out = {}, p = P(w, slot), r = w.rnd, pl = p.plan;
  if (w.ice) {
    if (pl.round !== w.round) { p.plan = { round: w.round, at: [.6, .46, .36][skill] + wobble(r) * .2, burn: r() < [.16, .09, .05][skill] ? w.r.bite * (.4 + r() * .5) : 99 }; return out; }
    if ((w.r.st === 'wait' && w.r.t > pl.burn) || (w.r.st === 'bite' && w.r.t > pl.at + LAG)) if (!p.burn && !p.react) out.swing = { p: .5, x: 0, y: 1, tw: 0 }; return out;
  }
  if (p.st === 'aim') {
    if (pl.st !== 'aim') {
      const ok = w.fish.filter(f => f.by < 0 && Math.abs(f.x - p.x) < 6 && (skill || SP[f.k][3] < .75)), worth = f => (w.level === 'encomenda' ? (w.orders.some(q => q.k === f.k) || f.k === GOLD ? 5 : 0) : f.kg * .3) + r() * [7, 5, 3][skill] - Math.abs(f.x - p.x) * .2;
      p.plan = { st: 'aim', wait: [1.5, 1.1, .7][skill] + r() * .8, f: ok.map(f => [worth(f), f]).sort((a, b) => b[0] - a[0]).map(q => q[1])[0] || null, e: wobble(r) * [2.2, 1.4, .8][skill], e2: wobble(r) * [.18, .11, .06][skill] };
    }
    const q = p.plan, f = q.f, a = f ? Math.atan2(f.x + q.e * .5 - p.x, f.z - PZ) * 180 / Math.PI : wobble(r) * 2; out.yaw = clamp(a, -45, 45) / 1.1; out.hold = p.t > q.wait - .5;
    if (p.t > q.wait) { out.hold = false; out.swing = { p: clamp((f ? (Math.hypot(f.x - p.x, f.z - PZ) - 3.6) / 11.6 : .4) + q.e2, .1, 1), x: 0, y: 1, tw: 0 }; }
    return out;
  }
  if (p.st === 'wait') { if (pl.st !== 'wait') p.plan = { st: 'wait', early: r() < [.12, .06, .02][skill] }; if (p.plan.early && p.dip > .35 && p.dip < .4) out.swing = { p: .5, x: 0, y: 1, tw: 0 }; return out; }
  if (p.st === 'hook') { if (pl.st !== 'hook') p.plan = { st: 'hook', at: [.75, .55, .4][skill] + wobble(r) * .3 + (r() < [.12, .05, .02][skill] ? 2 : 0) }; if (p.t > p.plan.at) out.swing = { p: .5, x: 0, y: 1, tw: 0 }; return out; }
  if (p.st === 'reel') {
    if (pl.st !== 'reel') p.plan = { st: 'reel', on: true, tilt: 0, hi: [.99, .9, .86][skill] + wobble(r) * .06, sk: 1 };
    const q = p.plan; if (q.on && p.tn > q.hi) q.on = false; else if (!q.on && p.tn < [.35, .5, .62][skill]) q.on = true;
    if (p.run && p.rt < 1.2 && r() < [.01, .03, .09][skill]) q.tilt = -p.dir; if (!p.run) q.tilt = 0;
    out.hold = q.on; out.roll = q.tilt * 26;
    if (w.sharks.some(s => s.who === slot && Math.hypot(s.x - p.bx, s.z - p.bz) < 2.8) && r() < [.012, .03, .06][skill]) out.swing = { p: .6, x: 0, y: 1, tw: 0 };
    return out;
  }
  p.plan = {}; return out;
}
const text = (w, p) => (w.level === 'encomenda' ? p.score + (p.score === 1 ? ' ponto' : ' pontos') : kgText(p.score));
const LABEL = { aim: ['Segure e arremesse', 'Segure, balance para a frente e solte.', 'Arraste para baixo e jogue para cima.'], cast: ['Lá vai!', ''], wait: ['Espere…', 'Tremidinha não vale. Puxe só na tremida forte!'], hook: ['PUXE!', 'Balance para cima, já!', 'Passe o dedo para cima, já!'] };
module.exports = {
  levels: [
    { id: 'lagoa', name: 'Lagoa', short: 'Ganha quem juntar mais quilos até o tempo acabar.', solo: true, how: ['Segure, balance para a frente e solte. Mais força, mais longe, e lá no fundo mora peixe grande.', 'Tremeu forte? Puxe para cima. Depois segure (ou gire como manivela) para enrolar.', 'Linha vermelha: pare de enrolar e incline contra o peixe. Sombra dourada vale ouro!'] },
    { id: 'encomenda', name: 'Encomenda', short: 'O restaurante pediu: pesque os peixes da lista.', solo: true, how: ['Os três pedidos ficam no alto da TV. Quem entrega primeiro leva os pontos.', 'Pela cor da sombra você sabe qual peixe é: jogue o anzol perto dele.', 'Peixe fora da lista vale só 1 ponto. O dourado serve em qualquer pedido.'] },
    { id: 'mar', name: 'Mar aberto', short: 'Peixes enormes e tubarão ladrão.', solo: true, how: ['Aqui os peixes são maiores e brigam mais.', 'O tubarão vai atrás do seu peixe: balance o celular com força para dar um susto nele.', 'Ganha quem juntar mais quilos.'] },
    { id: 'gelo', name: 'Noite no gelo', short: 'Puro reflexo: quem puxa primeiro leva o maior.', solo: true, how: ['Fique com o celular parado e olhe a boia.', 'Boia afundou e o celular tremeu forte? Puxe na hora!', 'Tremidinha e foca são pegadinhas: quem puxa antes perde a rodada.'] },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Tempo', values: ['Curta', 'Normal', 'Longa'], def: 1 }, grip: 'rod', gripText: 'Segure o celular como o cabo de uma vara de pescar, apontado para a TV.', hz: 30,
  create, step, bot, SP, text, kgText,
  turn: () => -1,   // todos pescam juntos e o relógio encerra
  snapshot: w => ({
    lv: w.level, clock: w.ice ? undefined : Math.ceil(w.clock), rush: w.rush ? 1 : 0, over: w.over ? 1 : 0,
    ps: w.ps.map(p => ({ id: p.slot, x: r2(p.x), st: p.st, t: r2(p.t), aim: Math.round(p.aim), hold: p.hold > 0 ? 1 : 0, bx: r2(p.bx), by: r2(p.by), bz: r2(p.bz), dip: r2(p.dip), tn: r2(p.tn), rl: r2(p.reel), rd: p.st === 'reel' && p.run ? p.dir : 0, ok: p.good ? 1 : 0, k: p.k, kg: r2(p.kg), note: p.note, pl: p.place, ms: Math.round(p.react * 1000) })),
    fish: w.fish.map(f => ({ id: f.id, k: f.k, x: r2(f.x), z: r2(f.z), a: r2(f.a), L: r2(f.L) })),
    sh: w.sharks.map(s => ({ id: s.id, x: r2(s.x), z: r2(s.z), who: s.who })), ord: w.orders,
    ice: w.ice ? { n: w.round, of: w.rounds, st: w.r.st, seal: r2(w.r.seal) } : null, txt: w.ps.map(p => text(w, p)),
  }),
  private: (w, slot) => {
    const p = P(w, slot), base = { status: text(w, p), ev: p.ev, prop: { s: w.ice ? (w.r.st === 'bite' ? 'hook' : 'wait') : p.st, d: p.st === 'reel' && p.run ? -p.dir : 0 } };
    if (w.ice) { const st = w.r.st; return Object.assign(base, st === 'show' || p.burn || p.react ? { mode: 'idle', big: p.kg ? kgText(p.kg) : p.note || 'Espere', msg: p.kg ? SP[p.k][0] : p.burn ? 'Espere a próxima rodada.' : '' } : { mode: 'swing', btn: st === 'bite' ? 'PUXE!' : 'Quieto…', msg: st === 'bite' ? '' : 'Puxe só na tremida forte.', tmsg: st === 'bite' ? 'Passe o dedo para cima, já!' : 'Tremeu forte? Passe o dedo para cima.' }); }
    if (p.st === 'show') return Object.assign(base, { mode: 'idle', big: kgText(p.kg), msg: SP[p.k][0] + '!' });
    if (p.st === 'fail') return Object.assign(base, { mode: 'idle', big: p.note || 'Fugiu', msg: '' });
    if (w.over && p.st !== 'reel' && p.st !== 'hook') return Object.assign(base, { mode: 'idle', big: 'Tempo!', msg: '' });
    if (p.st === 'reel') return Object.assign(base, { mode: 'tilt', swing: true, reel: true, pads: p.touch ? [{ id: 'l', t: '◀' }, { id: 'r', t: '▶' }] : undefined, btn: p.tn > .9 ? 'SOLTE!' : 'Gire a manivela', bar: r2(clamp(p.tn, 0, 1)), msg: w.sharks.some(s => s.who === slot) ? (p.touch ? 'Tubarão! Solte e aperte de novo!' : 'Tubarão! Balance forte!') : p.run ? (p.touch ? 'Segure a seta para a ' : 'Incline para a ') + (p.dir > 0 ? 'esquerda' : 'direita') + '!' : 'Rode o dedo na tela. Barra cheia? Solte!' });
    return Object.assign(base, { mode: p.st === 'aim' ? 'throw' : 'swing', btn: LABEL[p.st][0], msg: LABEL[p.st][1], tmsg: LABEL[p.st][2] });
  },
};
