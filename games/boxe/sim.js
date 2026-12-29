// Boxe: o celular é a luva. Lutas um contra um no eixo x; cada boneco fica no lugar e a pessoa decide
// QUANDO socar, defender (segurar o botão) e desviar (inclinar). Socar sem parar cansa: o bom é esperar
// o golpe do rival, defender ou desviar e devolver. Com 4 na partida correm duas lutas ao mesmo tempo.
'use strict';
const { clamp, r2, pick, wobble, rank } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');
const GAP = 1.45, STRIKE = .08, DODGE = .7, EDGE = 3.1;
// j direto, h cruzado, u upper. wind: do gesto ao impacto; rec: volta do braço
const KIND = {
  j: { wind: .15, rec: .2, cost: 10, dmg: 5.5, stun: .14, push: .5 },
  h: { wind: .26, rec: .34, cost: 17, dmg: 9.5, stun: .34, push: 1 },
  u: { wind: .4, rec: .52, cost: 26, dmg: 15, stun: .6, push: 1.7 },
};
const NEED = { Curta: 2, 'Média': 3, Longa: 4 };
// jeito de lutar: guard = quanto fica fechado, kinds = golpes que prefere, combo = [de, até], rest = pausa entre ataques
const STYLES = [
  { guard: .5, kinds: 'jjhhu', combo: [1, 2], rest: [.9, 1.7], dodge: .4 },
  { guard: .4, kinds: 'jjjhj', combo: [2, 3], rest: [1, 1.9], dodge: .5 },
  { guard: .65, kinds: 'hhuj', combo: [1, 1], rest: [1, 1.6], dodge: .25 },
  { guard: .45, kinds: 'jhu', combo: [1, 3], rest: [1.1, 2], dodge: .55 },
];
const RIVALS = [
  { name: 'Zé Moleza', hp: 105, tele: .8, dmg: .6, react: .16, guard: .25, kinds: 'jjjh', combo: [1, 1], rest: [1.3, 2.2], dodge: .1, yawn: 1, say: 'Lento e com sono. Soque quando ele bocejar.' },
  { name: 'Dona Marreta', hp: 140, tele: .72, dmg: 1.1, react: .34, guard: .6, kinds: 'uuh', combo: [1, 1], rest: [1.1, 1.8], dodge: .1, say: 'O upper dela fura a guarda. Desvie!' },
  { name: 'Beto Ligeiro', hp: 130, tele: .42, dmg: .62, react: .5, guard: .5, kinds: 'jjjjh', combo: [3, 4], rest: [1.2, 1.9], dodge: .7, say: 'Bate em sequência. Defenda e devolva no fim.' },
  { name: 'Rei Trovão', hp: 170, tele: .5, dmg: 1, react: .55, guard: .6, kinds: 'jhhu', combo: [1, 3], rest: [.9, 1.5], dodge: .4, fake: .25, say: 'O campeão. Ele finge o golpe!' },
];
const ang = a => { while (a > 180) a -= 360; while (a < -180) a += 360; return a; };
const ev = (f, k) => { f.ev = { n: (f.ev ? f.ev.n : 0) + 1, k }; };

function fighter(id, name, bot, o) {
  return Object.assign({
    id, name, bot, rv: -1, tele: 0, dmg: 1, max: 100, style: STYLES[Math.abs(id) % STYLES.length], hp: 100, sta: 100, st: 'idle', t: 0, k: 'j', hand: 1, pw: .5, dur: 1, n: 0,
    g: false, gAge: 9, gS: 0, dd: 0, dAge: 9, dS: 0, dArm: true, rb: 0, spin: 0, buf: null, open: 0, ctr: 0, inv: 0, rest: 0, combo: 0, comboT: 0, kd: 0, up: 0, hurt: 0,
    x: 0, side: 0, off: 0, vx: 0, ai: {}, ev: null, touch: false, dealt: 0, wins: 0, lost: 0, pts: 0,
  }, o || {});
}
function fresh(f, side) {
  Object.assign(f, { side, hp: f.max, sta: 100, st: 'idle', t: 0, g: false, gS: 0, dd: 0, dS: 0, buf: null, open: 0, ctr: 0, inv: 0, combo: 0, kd: 0, up: 0, hurt: 0, off: 0, vx: 0, ai: {} });
}
function newFight(w, a, b, cx, need, limit) {
  const F = { a, b, cx, need, clock: limit, ph: 'intro', t: 1.7, slow: 0, cnt: 0, cntT: 0, win: -1, swap: null, cheer: [0, 0], hang: false, down: null, how: '' };
  fresh(a, 0); fresh(b, 1); place(w, F); return F;
}
function place(w, F) { F.a.x = F.cx - GAP / 2; F.b.x = F.cx + GAP / 2; F.a.off = F.b.off = F.a.vx = F.b.vx = 0; F.swap = null; }
const rounds = n => (n < 3 ? [[[0, 1]]] : n === 3 ? [[[0, 1]], [[1, 2]], [[2, 0]]] : [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]]);

function create(entrants, o) {
  const lv = o.level, w = { lv, rnd: o.rnd, skill: o.cpuLevel, time: 0, fx: [], say: null, result: null, fights: [], stage: -1, len: o.length || 'Média', giant: lv === 'rua', cam: -1, num: 0 };
  const T = [.62, .45, .3][o.cpuLevel], D = [.6, .85, 1.05][o.cpuLevel];
  w.ps = entrants.map(e => fighter(e.slot, e.name, e.bot, Object.assign({ max: lv === 'ringue' ? 135 : 110 }, e.bot && lv !== 'campeonato' ? { tele: T, dmg: D } : null)));
  if (lv === 'treino') { training(w); return w; }
  w.need = NEED[w.len] || 3;
  if (lv === 'campeonato') {
    w.ladder = w.len === 'Curta' ? [0, 1, 3] : [0, 1, 2, 3]; w.at = 0; w.lives = w.ps.map(() => (w.ps.length === 1 ? 2 : 1)); w.who = 0; w.rneed = w.len === 'Longa' ? 2 : 1;
    ladderFight(w, false); return w;
  }
  w.plan = rounds(w.ps.length); if (w.ps.length > 2) w.need--;
  nextStage(w); return w;
}
function nextStage(w) {
  w.stage++; const list = w.plan[w.stage], two = list.length > 1;
  w.fights = list.map((p, i) => newFight(w, w.ps[p[0]], w.ps[p[1]], two ? (i ? 3.1 : -3.1) : 0, w.need, 28 * w.need));
  w.half = two ? 2.35 : EDGE;
  const F = w.fights[0], people = [F.a, F.b].filter(f => !f.tele);
  w.cam = !two && !w.giant && people.length === 1 ? people[0].id : -1;
  w.say = w.plan.length > 1 ? { t: 'RODADA ' + (w.stage + 1) + ' DE ' + w.plan.length, s: list.map(p => w.ps[p[0]].name + ' × ' + w.ps[p[1]].name).join('   ·   ') } : { t: F.a.name.toUpperCase() + ' × ' + F.b.name.toUpperCase(), s: w.giant ? 'Jogue o rival para fora! Vence quem derrubar ' + w.need : 'Vence quem derrubar ' + w.need + ' vezes' };
}
function ladderFight(w, again) {
  const r = RIVALS[w.ladder[w.at]], n = w.ps.length;
  if (!again || !w.rival) {
    const k = [1.25, 1, .78][w.skill];
    w.rival = fighter(90 + w.ladder[w.at], r.name, true, { rv: w.ladder[w.at], tele: r.tele * k, dmg: r.dmg * [.72, 1, 1.2][w.skill], max: r.hp, style: r });
  }
  const keep = again ? clamp(w.rival.hp + 25, 40, w.rival.max) : 0;
  for (let i = 0; i < n && w.lives[w.who] <= 0; i++) w.who = (w.who + 1) % n;
  const F = newFight(w, w.ps[w.who], w.rival, 0, w.rneed, 80); if (keep) w.rival.hp = keep;
  w.fights = [F]; w.cam = w.who; w.half = EDGE;
  w.say = { t: r.name.toUpperCase(), s: (n > 1 ? w.ps[w.who].name + ' luta. ' : 'Rival ' + (w.at + 1) + ' de ' + w.ladder.length + '. ') + r.say, slot: -1, color: '#ff8a3d' };
}

// ---------- gestos ----------
function dodge(f, dir) { if (f.dd || (f.st !== 'idle' && !(f.st === 'rec' && f.t < .12))) return; f.dd = dir; f.dAge = 0; f.st = 'idle'; f.sta = Math.max(0, f.sta - 5); }
function kindOf(f, i) {
  const s = i.swing;
  // o braço girou bastante: a direção do giro diz o golpe. Soco reto (ou para baixo) é direto.
  if (!i.touch && f.spin > .34) { if (s.y > .62) return 'u'; if (Math.abs(s.x) > .62) return 'h'; }
  return 'j';
}
function read(f, i, dt) {
  f.touch = !!i.touch; f.spin = Math.max(f.spin - dt * 2.6, i.spd || 0);
  const rel = ang(i.roll - f.rb); f.rb = ang(f.rb + rel * dt / 2.6);   // o "reto" acompanha devagar o jeito de cada um segurar
  if (Math.abs(rel) < 14) f.dArm = true;
  let cmd = null;
  if (i.swing) { const k = kindOf(f, i); cmd = { k, fake: i.swing.fake, p: clamp(i.swing.p, .05, 1), hand: k === 'h' ? (i.swing.x > 0 ? -1 : 1) : k === 'u' ? 1 : i.touch ? (i.swing.x < 0 ? -1 : 1) : 0 }; }
  if (i.taps) {
    if (i.taps.includes('l')) f.want = -1; if (i.taps.includes('r')) f.want = 1;
    if (i.taps.includes('h')) cmd = { k: 'h', p: .65, hand: f.hand > 0 ? -1 : 1 }; if (i.taps.includes('u')) cmd = { k: 'u', p: .65, hand: 1 };
  }
  if (f.dArm && Math.abs(rel) > 24) { f.want = rel > 0 ? 1 : -1; f.dArm = false; }
  f.back = Math.abs(rel) < 12;
  return cmd;
}
function punch(f, c) {
  const K = KIND[c.k], tired = f.sta < K.cost; let wind = K.wind + (tired ? .14 : 0);
  if (f.tele) wind = f.ai.chain ? f.tele * .62 + .06 : f.tele * (c.k === 'u' ? 1.3 : c.k === 'h' ? 1.12 : 1) + .1;
  f.st = 'wind'; f.dur = f.t = wind; f.k = c.k; f.hand = c.hand || -f.hand; f.pw = tired ? c.p * .3 : c.p; f.tired = tired; f.n++; f.sta = Math.max(0, f.sta - K.cost); f.rest = .55; f.g = false; f.dd = 0; f.fake = !!c.fake;
}

// ---------- luta ----------
function act(w, F, f, o, i, dt) {
  const cmd = read(f, i, dt);
  f.inv = Math.max(0, f.inv - dt); f.open = Math.max(0, f.open - dt); f.ctr = Math.max(0, f.ctr - dt); f.comboT -= dt; if (f.comboT <= 0) f.combo = 0;
  if (f.st === 'down' || f.st === 'ko' || f.st === 'win' || F.ph !== 'go') {
    if (f.st === 'down') { if (i.swing) f.up += .115; if (i.press) f.up += .05; f.up = clamp(f.up + (i.spd || 0) * dt * .34 - dt * .05, 0, 1); }
    f.g = false; f.dd = 0; f.want = 0; f.gS += (0 - f.gS) * Math.min(1, dt * 14); f.dS += (0 - f.dS) * Math.min(1, dt * 14); return;
  }
  f.rest = Math.max(0, f.rest - dt); if (!f.rest) f.sta = Math.min(100, f.sta + (f.g ? 9 : 21) * dt);
  if (cmd) f.buf = Object.assign(cmd, { t: .28 });
  if (f.buf && (f.buf.t -= dt) < 0) f.buf = null;
  if (f.want) { dodge(f, f.want); if (f.dd) f.want = 0; f.wantT = (f.wantT || 0) + dt; if (f.wantT > .2) { f.want = 0; f.wantT = 0; } } else f.wantT = 0;
  if (f.dd) { f.dAge += dt; if (f.dAge > DODGE || (f.back && f.dAge > .4 && !f.touch)) f.dd = 0; }
  f.t -= dt;
  if (f.st === 'stun' && f.t <= 0) f.st = 'idle';
  if (f.st === 'rec' && f.t <= 0) f.st = 'idle';
  if (f.st === 'idle' && f.buf && !F.swap) { const c = f.buf; f.buf = null; punch(f, c); }
  if (f.st === 'wind' && f.t <= 0) {
    // a defesa de gente chega ao servidor com atraso: o golpe espera um pouquinho antes de valer
    const safe = o.dd || o.g || o.tele || o.st !== 'idle';
    if (safe || f.t <= -LAG) land(w, F, f, o);
  }
  const g = !!i.hold && f.st === 'idle' && !f.dd && f.sta > 0; if (g && !f.g) f.gAge = 0; f.g = g; if (g) f.gAge += dt;
  f.gS += ((f.g ? 1 : 0) - f.gS) * Math.min(1, dt * 20); f.dS += (f.dd - f.dS) * Math.min(1, dt * 16);
}
function land(w, F, f, o) {
  const K = KIND[f.k], fx = (k, x) => w.fx.push(Object.assign({ k, a: f.id, b: o.id, kd: f.k, hand: f.hand, p: r2(f.pw) }, x || {}));
  f.st = 'rec'; f.t = f.dur2 = K.rec; f.late = 0;
  if (f.fake) { f.t = .12; return; }
  if (o.st === 'down' || o.st === 'ko' || o.inv > 0 || F.swap) { fx('miss'); return; }
  // cruzado contra quem é visto de costas: desviar para o lado de onde vem a luva não adianta
  const into = f.k === 'h' && f.tele && w.cam === o.id && o.dd && o.dd !== f.hand;
  if (o.dd && !into) {
    const perfect = o.dAge < .42; f.t = f.dur2 = K.rec + .6; f.open = f.t; o.ctr = perfect ? 1.3 : .8; o.sta = Math.min(100, o.sta + (perfect ? 16 : 8)); o.pts += perfect ? 40 : 20; ev(o, perfect ? 'great' : 'good');
    fx('dodge', { q: perfect ? 1 : 0 });
    if (w.giant && f.k !== 'j') F.swap = { t: .36, a: F.a.x, b: F.b.x };
    return;
  }
  let dmg = K.dmg * (.6 + .7 * f.pw) * f.dmg, push = K.push * (.5 + .9 * f.pw) * (f.tele ? .8 : 1), stun = K.stun;
  if (o.g) {
    const perfect = o.gAge < .34; o.sta -= perfect ? 0 : K.cost * .55;
    if (f.k === 'u' || o.sta <= 0) { o.g = false; o.sta = Math.max(0, o.sta); dmg *= .55; push *= .6; stun = .5; hit(w, F, f, o, dmg, push, stun, 'break'); return; }
    o.hp = Math.max(1, o.hp - dmg * .08); shove(w, F, f, o, push * .22); ev(o, 'tick'); ev(f, 'bad'); o.pts += 10;
    f.t = f.dur2 = K.rec + (perfect ? .55 : .24); f.open = f.t; if (perfect) { o.ctr = .9; o.pts += 20; }
    fx('block', { q: perfect ? 1 : 0 }); return;
  }
  const counter = f.ctr > 0 || o.open > 0 || o.st === 'wind'; if (counter) { dmg *= f.ctr > 0 ? 1.6 : 1.3; push *= 1.25; }
  hit(w, F, f, o, dmg, push, stun, counter ? 'counter' : 'hit');
}
function shove(w, F, f, o, push) { const d = o.x > f.x ? 1 : -1; if (w.giant) o.vx += d * push * (1 + o.hurt / 55) * 2.5; else o.off += d * Math.min(.4, push * .16); }
function hit(w, F, f, o, dmg, push, stun, how) {
  f.combo++; f.comboT = 1.5; f.dealt += dmg; f.pts += Math.round(dmg * 10); f.ctr = 0;
  o.combo = 0; o.dd = 0; if (o.st !== 'wind' || f.k !== 'j') { o.st = 'stun'; o.t = stun; }   // só o direto não corta o golpe do rival
  if (w.giant) o.hurt = Math.min(200, o.hurt + dmg * 1.5); else o.hp -= dmg;
  shove(w, F, f, o, push); ev(f, how === 'counter' ? 'great' : 'good'); ev(o, 'bad');
  w.fx.push({ k: 'hit', a: f.id, b: o.id, kd: f.k, hand: f.hand, p: r2(f.pw), how, n: f.combo, d: Math.round(dmg) });
  if (!w.giant && o.hp <= 0) { o.hp = 0; fall(w, F, f, o, false); }
}
// Queda: câmera lenta e contagem; quem caiu sacode o celular para levantar.
function fall(w, F, f, o, hang) {
  o.st = 'down'; o.up = 0; f.pts += 150; F.down = o; F.hang = hang; F.slow = .9; F.cnt = 0; F.cntT = hang ? .6 : 1.3; F.ph = 'down'; f.buf = o.buf = null; if (f.st === 'wind') f.st = 'idle';
  if (!hang) { o.kd++; w.fx.push({ k: 'down', a: f.id, b: o.id }); ev(o, 'bad'); if (o.kd >= F.need) finish(w, F, f, o, 'Nocaute!'); } else w.fx.push({ k: 'hang', b: o.id });
}
function finish(w, F, win, lose, how) {
  F.ph = 'end'; F.t = 3; F.how = how; F.win = win ? win.id : -1;
  if (win) { win.st = 'win'; win.wins++; win.pts += 300; if (lose.st === 'down' || lose.kd >= F.need) lose.st = 'ko'; else lose.st = 'idle'; lose.lost++; ev(win, 'win'); ev(lose, 'bad'); } else { F.a.st = F.b.st = 'idle'; F.a.wins += .5; F.b.wins += .5; }
  w.say = { t: win ? how.toUpperCase() : 'EMPATE!', s: win ? win.name + ' ganhou a luta' : '', slot: win && win.rv < 0 ? win.id : -1, color: '#ff8a3d' };
  w.fx.push({ k: 'end', a: win ? win.id : -1 });
}
function stepFight(w, F, ins, real) {
  const dt = F.slow > 0 ? real * .3 : real, { a, b } = F; F.slow = Math.max(0, F.slow - real);
  const inp = f => (f.rv >= 0 ? Object.assign({ roll: 0, spd: 0 }, brain(w, f, w.skill, dt)) : ins[f.id]);
  act(w, F, a, b, inp(a), dt); act(w, F, b, a, inp(b), dt);
  // posição
  if (F.swap) {
    const s = F.swap; s.t -= dt; const k = clamp(1 - s.t / .36, 0, 1); a.x = s.a + (s.b - s.a) * k; b.x = s.b + (s.a - s.b) * k; if (s.t <= 0) F.swap = null;
  } else if (w.giant) {
    for (const f of [a, b]) { f.x += f.vx * dt; f.vx *= Math.exp(-5 * dt); }
    if (F.ph === 'go' || F.ph === 'intro') {
      const l = a.x < b.x ? a : b, r = l === a ? b : a, gap = r.x - l.x;
      if (gap > GAP) { const v = Math.min((gap - GAP), 2.6 * dt); const lf = Math.abs(l.x - F.cx) >= Math.abs(r.x - F.cx) ? .5 : .5; l.x += v * lf; r.x -= v * lf; }
      if (gap < GAP) { const v = Math.min(GAP - gap, 3 * dt) / 2; l.x -= v; r.x += v; }
    }
  } else { for (const f of [a, b]) { f.off *= Math.exp(-4 * dt); f.x = F.cx + (f.side ? 1 : -1) * GAP / 2 + f.off; } }
  if (F.ph === 'intro') { F.t -= dt; if (F.t <= 0) { F.ph = 'go'; w.fx.push({ k: 'bell' }); } return; }
  if (F.ph === 'go') {
    F.clock -= dt;
    if (w.giant) for (const f of [a, b]) if (Math.abs(f.x - F.cx) > w.half && F.ph === 'go') {
      const o = f === a ? b : a; f.x = F.cx + Math.sign(f.x - F.cx) * (w.half + .12); f.vx = 0;
      if (f.clung) drop(w, F, o, f); else { f.clung = true; fall(w, F, o, f, true); }
    }
    if (F.clock <= 0 && F.ph === 'go') {
      const s = f => (w.giant ? -f.kd * 1000 - f.hurt : -f.kd * 1000 + f.hp / f.max * 100), d = s(a) - s(b);
      if (Math.abs(d) < .5) finish(w, F, null, null, ''); else finish(w, F, d > 0 ? a : b, d > 0 ? b : a, 'Vitória por pontos!');
    }
    return;
  }
  const D = F.down;
  if (F.ph === 'down') {
    F.cntT -= dt;
    if (F.cntT <= 0) { F.cnt++; F.cntT = F.hang ? .62 : .8; w.fx.push({ k: 'count', n: F.cnt }); }
    const o = D === a ? b : a;
    if (D.up >= 1 && (F.hang || F.cnt >= 3)) {
      D.st = 'idle'; D.inv = 1.2; D.sta = 80; D.up = 0; F.ph = 'go'; F.down = null; w.fx.push({ k: 'rise', b: D.id }); ev(D, 'great'); if (D.vx) D.vx = 0;
      if (F.hang) D.x = F.cx + Math.sign(D.x - F.cx) * w.half * .62; else D.hp = D.max * [.6, .5, .42, .35][Math.min(3, D.kd - 1)];
      if (F.hang) { const s = Math.sign(D.x - F.cx); o.x = D.x - s * GAP; o.vx = 0; }
    } else if (F.hang ? F.cnt > 4 : F.cnt >= 10) { if (F.hang) drop(w, F, o, D); else finish(w, F, o, D, 'Nocaute!'); }
    return;
  }
  if (F.ph === 'drop') { F.t -= dt; if (F.t <= 0) { const o = D === a ? b : a; if (D.kd >= F.need) finish(w, F, o, D, 'Fora do ringue!'); else { place(w, F); D.st = 'idle'; D.hurt = 0; D.clung = false; D.inv = .8; D.sta = 100; o.hurt *= .6; F.down = null; F.ph = 'intro'; F.t = .7; } } return; }
  if (F.ph === 'end') F.t -= real;
}
function drop(w, F, win, f) { f.kd++; f.st = 'fall'; F.down = f; F.ph = 'drop'; F.t = 1.5; F.slow = .5; win.pts += 200; w.fx.push({ k: 'out', b: f.id, a: win.id }); ev(f, 'bad'); ev(win, 'great'); }

// ---------- computador ----------
function brain(w, f, skill, dt) {
  const out = { roll: 0, spd: 0 }, r = w.rnd, a = f.ai, S = f.style, F = w.fights.find(x => x.a === f || x.b === f);
  if (!F) return out; const o = F.a === f ? F.b : F.a;
  if (f.st === 'down') {
    a.sh = (a.sh === undefined ? .7 : a.sh) - dt; const v = f.rv >= 0 ? 1.1 : [.72, .9, 1.1][skill] / (1 + (f.kd - 1) * .22); out.spd = .5 * v;
    if (a.sh <= 0) { a.sh = .36 / v + r() * .2; out.swing = { p: .6, x: 0, y: 1, tw: 0 }; } return out;
  }
  if (F.ph !== 'go') { a.cool = .5 + r() * .8; return out; }
  a.cool = (a.cool === undefined ? 1 : a.cool) - dt; a.gT = (a.gT || 0) - dt; a.ro = Math.max(0, (a.ro || 0) - dt); a.hd = Math.max(0, (a.hd || 0) - dt); a.del = Math.max(0, (a.del || 0) - dt);
  if (a.gT <= 0) { a.gT = .7 + r() * 1.1; a.gd = r() < clamp(S.guard + (skill - 1) * .13, .1, .85); }
  const rage = f.rv === 3 && f.hp < f.max * .4 ? .7 : 1, tired = f.sta < 24;
  // golpe do rival no ar: reage (uma decisão por golpe)
  if (o.st === 'wind' && a.seen !== o.n) {
    a.seen = o.n; const p = f.rv >= 0 ? S.react * [.75, 1, 1.15][skill] : [.24, .42, .6][skill];
    if (r() < p) { const side = o.k === 'h' && o.tele && r() < .8 ? o.hand : r() < .5 ? -1 : 1; if (o.k === 'u' || r() < S.dodge) { a.dir = side; a.del = Math.max(0, o.t - .3 + r() * .1); a.ask = true; } else a.hd = o.t + .3; }
    else if (r() < .5) a.gd = false;
  }
  if (a.ask && a.del <= 0) { a.ask = false; a.ro = .42; }
  if (a.ro > 0) { out.roll = f.rb + a.dir * 40; return out; }
  out.roll = f.rb;
  if (f.st !== 'idle' || f.dd) return out;
  const can = !a.hd && !a.ask;
  if (can && a.chain > 0 && a.cool <= 0) { a.chain--; a.cool = .02; swing(f.sta < 12 ? 'j' : pick(S.kinds, r)); if (!a.chain) a.cool = rest(); return out; }
  if (can && !a.chain && a.cool <= 0 && !tired) {
    const n = S.combo[0] + Math.floor(r() * (S.combo[1] - S.combo[0] + 1)); a.chain = 0;
    const fake = S.fake && r() < S.fake; swing(pick(S.kinds, r), fake); a.chain = n - 1; a.cool = fake ? .12 : a.chain ? .02 : rest(); if (fake) a.chain = Math.max(1, a.chain); return out;
  }
  // abriu a guarda: devolve
  if (can && !a.chain && (o.open > .25 || f.ctr > .3) && a.op !== o.n && f.sta > 20) { a.op = o.n; if (r() < [.25, .5, .75][skill]) { a.cool = r() * .12; } }
  out.hold = a.hd > 0 || (a.gd && !tired && !(S.yawn && a.cool > .3 && a.cool < 1.3));
  return out;
  function rest() { return (S.rest[0] + r() * (S.rest[1] - S.rest[0])) * [1.35, 1, .8][skill] * rage; }
  function swing(k, fake) { const x = k === 'h' ? (r() < .5 ? -1 : 1) : 0; out.hold = false; out.spd = k === 'j' ? 0 : .6; out.swing = { p: clamp(.45 + skill * .12 + wobble(r) * .3, .1, 1), x, y: k === 'u' ? 1 : 0, tw: 0 }; if (fake) out.swing.fake = 1; }
}

// ---------- treino: alvos no ritmo ----------
const WINDOW = .3;
function training(w) {
  const len = { Curta: 45, 'Média': 65, Longa: 90 }[w.len] || 65, r = w.rnd, notes = []; let t = 2.6, last = '';
  while (t < len) {
    const k = t / len, spb = 1.02 - .5 * k, bag = k < .14 ? 'j' : k < .32 ? 'jjlr' : k < .5 ? 'jlru' : 'jjllrruudg'; let c = pick(bag, r); if (c === last && 'dgu'.includes(c)) c = 'j'; last = c;
    notes.push({ i: notes.length, t, k: c });
    if (k > .42 && r() < .3 && 'jlr'.includes(c)) notes.push({ i: notes.length, t: t + spb / 2, k: c === 'l' ? 'r' : c === 'r' ? 'l' : 'j' });
    t += spb * (c === 'd' || c === 'g' ? 1.35 : 1);
  }
  w.notes = notes; w.end = len + 1; w.head = 0;
  for (const p of w.ps) Object.assign(p, { score: 0, done: {}, q: null, best: 0, good: 0, st: 'idle', anim: 0, plan: {} });
  w.say = { t: 'NO RITMO!', s: 'Soque quando o anel fechar no alvo' };
}
function judge(w, p, n, q) {
  p.done[n.i] = 1; p.combo = q ? p.combo + 1 : 0; p.best = Math.max(p.best, p.combo); if (q > 1) p.good++;
  const mult = Math.min(4, 1 + Math.floor(p.combo / 10)); p.score += [0, 25, 60, 100][q] * mult; ev(p, ['bad', 'hit', 'good', 'great'][q]);
  w.fx.push({ k: 'pad', a: p.id, q, n: n.k, c: p.combo });
}
function stepTraining(w, ins, dt) {
  const now = w.time - LAG;
  for (const p of w.ps) {
    const i = ins[p.id], cmd = read(p, i, dt); p.anim = Math.max(0, p.anim - dt * 4);
    if (p.want) { p.dd = p.want; p.dAge = 0; p.want = 0; } if (p.dd) { p.dAge += dt; if (p.dAge > .6) p.dd = 0; } p.g = !!i.hold;
    p.dS += (p.dd - p.dS) * Math.min(1, dt * 16); p.gS += ((p.g ? 1 : 0) - p.gS) * Math.min(1, dt * 18);
    let best = null;
    for (let j = w.head; j < w.notes.length && w.notes[j].t < now + 1; j++) {
      const n = w.notes[j], e = now - n.t; if (p.done[n.i]) continue;
      if (n.k === 'd') { if (p.dd && Math.abs(e) < WINDOW && p.dAge < .5) judge(w, p, n, Math.abs(e) < .16 ? 3 : 2); else if (e > WINDOW) judge(w, p, n, 0); continue; }
      if (n.k === 'g') { if (p.g && e >= 0) judge(w, p, n, 3); else if (e > WINDOW) judge(w, p, n, 0); continue; }
      if (e > WINDOW) { judge(w, p, n, 0); continue; }
      if (Math.abs(e) < WINDOW && (!best || Math.abs(e) < Math.abs(now - best.t))) best = n;
    }
    if (cmd) {
      const s = i.swing || { x: i.taps.includes('h') ? -1 : 0, y: i.taps.includes('u') ? 1 : 0 }; p.anim = 1; p.hand = s.x < -.35 ? -1 : s.x > .35 ? 1 : -p.hand; p.k = s.y > .5 ? 'u' : 'j';
      if (best) { const ok = best.k === 'j' || (best.k === 'l' && s.x < -.3) || (best.k === 'r' && s.x > .3) || (best.k === 'u' && s.y > .35), e = Math.abs(now - best.t); judge(w, p, best, ok ? (e < .12 ? 3 : 2) : 1); }
      else { p.combo = 0; w.fx.push({ k: 'early', a: p.id }); }
    }
  }
  while (w.head < w.notes.length && w.notes[w.head].t < now - WINDOW - .05) w.head++;
  if (w.time > w.end) { const sc = {}; for (const p of w.ps) sc[p.id] = p.score; w.result = rank(sc, (v, s) => v + ' pts · ' + w.ps[s].good + '/' + w.notes.length); }
}
function trainBot(w, p, skill, dt) {
  const out = { roll: p.rb, spd: 0 }, r = w.rnd, a = p.plan, now = w.time - LAG; a.ro = Math.max(0, (a.ro || 0) - dt); a.hd = Math.max(0, (a.hd || 0) - dt);
  if (a.ro > 0) out.roll = p.rb + 40; if (a.hd > 0) out.hold = true;
  const n = w.notes.slice(w.head, w.head + 6).find(x => !p.done[x.i] && x.i !== a.i); if (!n) return out;
  if (a.for !== n.i) { a.for = n.i; a.e = wobble(r) * [.26, .17, .1][skill]; a.skip = r() < [.16, .08, .03][skill]; a.bad = r() < [.2, .1, .04][skill]; }
  if (now < n.t + a.e) return out; a.i = n.i; if (a.skip) return out;
  if (n.k === 'd') a.ro = .35; else if (n.k === 'g') a.hd = .4; else { const k = a.bad ? 'j' : n.k; out.spd = .5; out.swing = { p: .6, x: k === 'l' ? -1 : k === 'r' ? 1 : 0, y: k === 'u' ? 1 : 0, tw: 0 }; }
  return out;
}

// ---------- partida ----------
function step(w, ins, dt) {
  w.time += dt; if (w.result) { for (const F of w.fights) for (const f of [F.a, F.b]) f.dS *= .9; return; }
  if (w.notes) { stepTraining(w, ins, dt); return; }
  for (const F of w.fights) stepFight(w, F, ins, dt);
  cheer(w, ins);
  if (!w.fights.every(F => F.ph === 'end' && F.t <= 0)) return;
  if (w.lv === 'campeonato') { afterLadder(w); return; }
  if (w.stage + 1 < w.plan.length) { nextStage(w); return; }
  const sc = {}; for (const p of w.ps) sc[p.id] = w.ps.length < 3 ? p.wins : Math.round(p.wins * 2) * 1e4 + Math.min(9999, p.pts);
  const n = v => (v === 1 ? ' vitória' : ' vitórias'), V = p => String(p.wins).replace('.', ',') + n(p.wins);
  const kd = p => { const o = w.ps.find(q => q !== p); return o.kd + (o.kd === 1 ? ' queda' : ' quedas'); };
  w.result = rank(sc, (v, s) => (w.ps.length < 3 ? kd(w.ps[s]) : V(w.ps[s]) + ' · ' + w.ps[s].pts + ' pts'));
}
// Quem espera (ou já acabou a sua luta) ajuda: balança para o lado de um boxeador e ele ganha fôlego.
const waiting = (w, slot) => { const F = w.fights.find(x => x.a.id === slot || x.b.id === slot); return !F || (F.ph === 'end' && w.fights.some(x => x.ph !== 'end')); };
function cheer(w, ins) {
  const F = w.fights.find(x => x.ph !== 'end' && x.ph !== 'intro'); if (!F) return;
  for (const p of w.ps) {
    if (F.a === p || F.b === p || !waiting(w, p.id)) continue; const s = ins[p.id].swing; if (!s) continue;
    const side = w.lv === 'campeonato' ? 0 : s.x < 0 === F.a.x < F.b.x ? 0 : 1, f = side ? F.b : F.a; F.cheer[side] += .08 + s.p * .06; ev(p, 'tick'); w.fx.push({ k: 'cheer', a: f.id, by: p.id });
    if (F.cheer[side] >= 1) { F.cheer[side] = 0; f.sta = Math.min(100, f.sta + 45); f.hp = Math.min(f.max, f.hp + 7); f.hurt *= .8; if (f.st === 'down') f.up = Math.min(1, f.up + .25); p.pts += 30; ev(p, 'great'); ev(f, 'pull'); w.fx.push({ k: 'boost', a: f.id }); }
  }
}
function afterLadder(w) {
  const F = w.fights[0], won = F.win === F.a.id;
  if (won) { w.at++; if (w.at >= w.ladder.length) return endLadder(w, true); if (w.ps.length > 1) w.who = (w.who + 1) % w.ps.length; return ladderFight(w, false); }
  w.lives[w.who]--; if (w.lives.every(v => v <= 0)) return endLadder(w, false);
  if (w.ps.length > 1) w.who = (w.who + 1) % w.ps.length; ladderFight(w, true);
}
function endLadder(w, champ) {
  const sc = {}; for (const p of w.ps) sc[p.id] = p.pts;
  w.result = rank(sc, v => (champ ? 'Campeão · ' : w.at + ' de ' + w.ladder.length + ' rivais · ') + v + ' pts');
  if (champ) w.result.winners = w.result.order.slice();
}
function bot(w, slot, skill, dt) {
  const p = w.ps[slot]; if (w.notes) return trainBot(w, p, skill, dt);
  if (waiting(w, slot)) { p.ai.w = (p.ai.w || 0) - dt; if (p.ai.w > 0) return {}; p.ai.w = .5 + w.rnd(); return { swing: { p: .5, x: slot % 2 ? 1 : -1, y: 0, tw: 0 } }; }
  return brain(w, p, skill, dt);
}
// ---------- o que as telas veem ----------
const CODE = { idle: 0, wind: 1, rec: 2, stun: 3, down: 4, ko: 5, win: 6, fall: 7 };
function pose(f) {   // 0…1 arma o golpe, 1…2 estica, 2…3 volta
  if (f.st === 'wind') return f.t > STRIKE ? clamp((f.dur - f.t) / Math.max(.02, Math.min(.16, f.dur - STRIKE)), 0, 1) : clamp(2 - f.t / STRIKE, 1, 2);
  if (f.st === 'rec') return 3 - clamp(f.t / Math.max(.05, f.dur2 || .2), 0, 1); return 0;
}
function tip(w) {   // o treinador grita o que fazer
  if (w.cam < 0) return null; const F = w.fights[0], f = w.ps[w.cam], o = F.a === f ? F.b : F.a;
  if (F.ph === 'down') return F.down === f ? ['SACUDA O CELULAR PARA LEVANTAR!', 2] : ['ELE CAIU! RESPIRE…', 1];
  if (F.ph !== 'go') return null;
  if (o.st === 'wind') return o.k === 'j' ? ['DEFENDA: SEGURE O BOTÃO', 3] : o.k === 'u' ? ['INCLINE E DESVIE!', 2] : [o.hand > 0 ? 'INCLINE PARA A DIREITA ▶' : '◀ INCLINE PARA A ESQUERDA', 2];
  if (o.open > .15 || o.st === 'stun' || f.ctr > .1) return ['AGORA! SOQUE!', 1];
  if (f.sta < 24) return ['CANSOU: ESPERE UM POUCO', 0];
  return o.g ? ['GUARDA FECHADA: ESPERE O GOLPE', 0] : ['ESTÁ ABERTO: SOQUE!', 1];
}
function snapshot(w) {
  if (w.notes) return {
    lv: w.lv, clock: Math.max(0, r2(w.end - w.time)), notes: w.notes.slice(w.head, w.head + 7).filter(n => n.t - w.time < 1.7).map(n => ({ id: n.i, k: n.k, e: r2(n.t - w.time) })),
    tr: w.ps.map(p => ({ id: p.id, sc: p.score, c: p.combo, dS: r2(p.dS), gS: r2(p.gS), an: r2(p.anim), h: p.hand, k: p.k, done: w.notes.slice(w.head, w.head + 7).filter(n => p.done[n.i]).map(n => n.i) })),
  };
  const fs = []; for (const F of w.fights) for (const f of [F.a, F.b]) {
    const o = f === F.a ? F.b : F.a;
    fs.push({ id: f.id, x: r2(f.x), y: 0, d: o.x === f.x ? (f.side ? -1 : 1) : o.x > f.x ? 1 : -1, hp: r2(f.hp / f.max), sta: Math.round(f.sta), s: CODE[f.st], k: f.k, h: f.hand, e: r2(pose(f)), g: r2(f.gS), dS: r2(f.dS), kd: f.kd, up: r2(f.up), rv: f.rv, op: f.open > .12 ? 1 : 0, te: f.st === 'wind' && f.tele ? 1 : 0, inv: f.inv > 0 ? 1 : 0, hu: Math.round(f.hurt), yw: f.style.yawn && f.st === 'idle' && !f.g && f.ai.cool > .3 && f.ai.cool < 1.3 ? 1 : 0 });
  }
  const out = { lv: w.lv, fs, fights: w.fights.map(F => ({ a: F.a.id, b: F.b.id, cx: F.cx, ph: F.ph, cnt: F.cnt, hang: F.hang ? 1 : 0, dn: F.down ? F.down.id : -1, win: F.win, slow: F.slow > 0 ? 1 : 0, ch: F.cheer.map(r2) })), cam: w.cam, tip: tip(w), need: w.fights[0] ? w.fights[0].need : 0, half: w.half, clock: Math.max(0, Math.ceil(Math.max(...w.fights.map(F => (F.ph === 'end' ? 0 : F.clock))))), txt: w.ps.map(p => label(w, p)) };
  if (w.lv === 'campeonato') { out.at = w.at; out.ladder = w.ladder; }
  return out;
}
function label(w, p) {
  if (w.lv === 'campeonato') return '♥'.repeat(Math.max(0, w.lives[p.id])) + ' ' + p.pts;
  if (w.ps.length > 2) return Math.floor(p.wins) + (p.wins === 1 ? ' vitória' : ' vitórias');
  const o = w.ps[1 - p.id]; return '●'.repeat(Math.min(5, o.kd)) + '○'.repeat(Math.max(0, w.need - o.kd));
}
const PADS = [{ id: 'l', t: '◀ Desvia' }, { id: 'h', t: 'Cruza' }, { id: 'u', t: 'Upper' }, { id: 'r', t: 'Desvia ▶' }];
function priv(w, slot) {
  const p = w.ps[slot];
  if (w.notes) { const o = { mode: 'punch', btn: 'No ritmo!', status: p.score + ' pts', tmsg: 'Toque no lado do soco. Segure para defender.', msg: 'Segure o botão para defender.', ev: p.ev }; if (p.touch) o.pads = PADS; return o; }
  if (waiting(w, slot)) return { mode: 'swing', btn: 'Torça!', status: 'Você está na torcida', tmsg: w.lv === 'campeonato' ? 'Passe o dedo na tela para dar fôlego ao seu time.' : 'Passe o dedo para o lado de quem você quer ajudar.', msg: w.lv === 'campeonato' ? 'Balance para dar fôlego ao seu time.' : 'Balance para o lado de quem você quer ajudar.', ev: p.ev };
  if (p.st === 'down') return { mode: 'punch', btn: 'SACUDA!', status: 'Você caiu!', tmsg: 'Toque bem rápido para levantar!', msg: 'Sacuda o celular para levantar.', bar: r2(p.up), ev: p.ev };
  const o = { mode: 'punch', btn: p.g ? 'Defendendo' : p.sta < 24 ? 'Respire' : 'Soque!', status: w.giant ? 'Quedas: ' + p.kd : 'Vida ' + Math.max(0, Math.ceil(p.hp / p.max * 10)) + '/10', tmsg: 'Toque no lado do soco. Segure para defender.', msg: 'Segure = defende. Incline = desvia.', bar: r2(p.sta / 100), ev: p.ev };
  if (p.touch) o.pads = PADS; return o;
}
module.exports = {
  levels: [
    { id: 'ringue', name: 'Ringue', short: 'A luta clássica, com queda e contagem.', how: ['Soque o ar para bater. Segure o botão para defender. Incline o celular para desviar.', 'Socar sem parar cansa. Defenda ou desvie e devolva na hora: dói mais.', 'Caiu? Sacuda o celular para levantar. Com 4 pessoas, são duas lutas ao mesmo tempo.'] },
    { id: 'rua', name: 'Luvas gigantes', short: 'No alto do prédio, sem cordas. Jogue o rival para fora.', how: ['Cada golpe empurra. Quanto mais a pessoa apanha, mais longe ela voa.', 'Desvie de um golpe forte e vocês trocam de lado: olé!', 'Ficou pendurado na beira? Sacuda o celular para subir.'] },
    { id: 'campeonato', name: 'Campeonato', short: 'Do Zé Moleza ao Rei Trovão. Sozinho ou em revezamento.', solo: true, how: ['Cada rival tem um jeito de lutar: olhe a luva dele e responda.', 'Com mais gente, vocês formam um time e trocam a cada luta.', 'Quem espera balança o celular para dar fôlego ao time.'] },
    { id: 'treino', name: 'Treino', short: 'Acerte os alvos no ritmo. Vale a pontuação.', solo: true, how: ['Soque quando o anel fechar no alvo aceso.', 'Seta para o lado: cruzado. Seta para cima: upper. Bola: soco reto.', 'Luva vindo: incline e desvie. Escudo: segure o botão.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Duração', values: ['Curta', 'Média', 'Longa'], def: 1 }, grip: 'fists', gripText: 'Feche a mão no celular, em pé, com o polegar na tela. Soque o ar, sem soltar.', hz: 60,
  create, step, bot, snapshot, private: priv, turn: () => -1,
  _: { RIVALS, KIND },
};
