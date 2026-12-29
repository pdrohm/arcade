'use strict';
// Dardos: quatro jogos no mesmo quadro (o dos balões troca o alvo por um painel). Pura: sem relógio e sem rede.
// Medidas no plano da parede: x direita, y cima, 0,0 = meio do alvo. Raio de fora do dobro = 3.
const { clamp, r2, r3, pick, wobble, rank } = require('../../shared/motion/simkit');
const { LAG } = require('../../shared/motion/engine');

const NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const R = { b2: .2, b1: .48, t0: 1.6, t1: 1.98, d0: 2.64, d1: 3 };
const AX = 4.2, AY = 3.6, DX = 15, DY = 12.5;   // alcance da mira e graus de mão para chegar na borda
const ZONE = [.3, .7], FLY = .26, CLOCK = 15;
const LEN = ['Rápida', 'Normal', 'Longa'];
const RULE = {
  zerar: { from: [101, 201, 301], max: [8, 12, 16] }, relogio: { n: [7, 12, 20], max: [8, 12, 18] },
  criquete: { nums: [[20, 19, 18, 25], [20, 19, 18, 17, 25], [20, 19, 18, 17, 16, 15, 25]], max: [7, 10, 14] }, baloes: { max: [3, 5, 7] },
};

// ---------- alvo ----------
function score(x, y) {   // → [número, vezes]; 0 = fora
  const r = Math.hypot(x, y); if (r <= R.b2) return [25, 2]; if (r <= R.b1) return [25, 1]; if (r > R.d1) return [0, 0];
  const n = NUMS[((Math.round(Math.atan2(x, y) / (Math.PI / 10)) % 20) + 20) % 20];
  return [n, r >= R.d0 ? 2 : r >= R.t0 && r <= R.t1 ? 3 : 1];
}
function spot(n, m) {   // meio da casa
  if (n === 25) return m === 2 ? [0, 0] : [.34, 0];
  const a = NUMS.indexOf(n) * Math.PI / 10, r = m === 3 ? (R.t0 + R.t1) / 2 : m === 2 ? (R.d0 + R.d1) / 2 : (R.t1 + R.d0) / 2; return [Math.sin(a) * r, Math.cos(a) * r];
}
const label = ([n, m]) => !m ? 'FORA' : n === 25 ? (m === 2 ? 'MOSCA' : 'BULL 25') : m === 3 ? 'TRIPLO ' + n : m === 2 ? 'DOBRO ' + n : String(n);
// jeito mais fácil de zerar com os dardos que sobram
const COST = { 1: 1, 2: 2.6, 3: 3 }, SEGS = [], LAST = {};
for (let n = 20; n; n--) for (const m of [1, 2, 3]) SEGS.push([n, m, n * m, COST[m]]);
SEGS.push([25, 1, 25, 2.2], [25, 2, 50, 3.6]); for (const s of SEGS) if (!LAST[s[2]] || LAST[s[2]][3] > s[3]) LAST[s[2]] = s;
function finish(rem, n) {
  if (rem < 1 || rem > n * 60) return null; let best = null, cost = 99;
  const go = (left, k, list, c) => {
    const l = LAST[left]; if (l && c + l[3] < cost) { cost = c + l[3]; best = list.concat([[l[0], l[1]]]); }
    if (k > 1) for (const s of SEGS) if (s[2] < left && c + s[3] + 1 < cost) go(left - s[2], k - 1, list.concat([[s[0], s[1]]]), c + s[3]);
  };
  go(rem, n, [], 0); return best;
}

// ---------- balões ---------- letra: 1 2 3 = pontos, o = ouro (5), s = estrela (estoura em volta), b = bomba (−3), . = vazio
const COLS = 7, ROWS = 4, KIND = { 1: { r: .54, v: 1 }, 2: { r: .48, v: 2 }, 3: { r: .42, v: 3 }, o: { r: .4, v: 5 }, s: { r: .5, v: 1 }, b: { r: .45, v: -3 } };
const place = (i, t) => { const c = i % COLS, r = Math.floor(i / COLS); return [(c - 3) * 1.09 + (r % 2 ? .16 : -.16) + Math.sin(t * 1.1 + i * 1.7) * .09, 2.35 - r * 1.5 + Math.sin(t * 1.5 + i * 2.3) * .08]; };
function refill(w) {
  const has = k => w.bal.filter(b => b === k).length, free = []; w.bal.forEach((b, i) => { if (b === '.') free.push(i); });
  const put = k => { if (free.length) w.bal[free.splice(Math.floor(w.rnd() * free.length), 1)[0]] = k; };
  while (has('o') < 2 && free.length) put('o'); while (has('s') < 2 && free.length) put('s'); while (has('b') < 4 && free.length) put('b');
  while (free.length) put(pick(['1', '1', '1', '2', '2', '3'], w.rnd));
}
const near = (i, t) => { const [x, y] = place(i, t), out = []; for (let k = 0; k < COLS * ROWS; k++) if (k !== i) { const q = place(k, t); if (Math.hypot(q[0] - x, q[1] - y) < 1.64) out.push(k); } return out; };

// ---------- partida ----------
function create(entrants, o) {
  const li = Math.max(0, LEN.indexOf(o.length)), lv = RULE[o.level] ? o.level : 'zerar', rule = RULE[lv];
  const w = { lv, rnd: o.rnd || Math.random, t: 0, fx: [], sceneId: lv + li, li, max: rule.max[li], round: 1, k: 0, ph: 'turn', pt: 0, n: 0, darts: [], aim: { x: 0, y: 0 }, hist: [], lock: null, pw: 0, sw: 0 };
  w.nums = lv === 'criquete' ? rule.nums[li] : null; w.goalN = lv === 'relogio' ? rule.n[li] : 0;
  w.ps = entrants.map(e => ({ id: e.slot, name: e.name, bot: !!e.bot, left: lv === 'zerar' ? rule.from[li] : 0, at: 1, pts: 0, m: w.nums ? w.nums.map(() => 0) : null, thrown: 0, last: null, ev: null, ref: null }));
  if (lv === 'baloes') { w.bal = Array(COLS * ROWS).fill('.'); refill(w); }
  begin(w); return w;
}
const cur = w => w.ps[w.k];
function begin(w) { w.ph = 'turn'; w.pt = 0; w.n = 0; w.darts = []; w.gain = 0; w.save = cur(w).left; w.note = null; w.lock = null; w.bt = null; w.void = 0; cur(w).ref = null; cur(w).off = 0; w.hist = []; w.aim = { x: 0, y: 0 }; plan(w); }
function plan(w) {   // casa em destaque e dica
  const p = cur(w); w.goal = null; w.tip = null;
  if (w.lv === 'zerar') { const f = finish(p.left, 3 - w.n); w.goal = f ? f[0] : [20, 0]; w.tip = f ? f.map(s => (s[0] === 25 ? (s[1] === 2 ? 'MOSCA' : 'BULL') : ['', '', 'D', 'T'][s[1]] + s[0])).join(' + ') : null; }
  else if (w.lv === 'relogio') w.goal = [p.at, 0];
  else if (w.lv === 'criquete') { const i = w.nums.findIndex((n, k) => p.m[k] < 3); w.goal = i < 0 ? null : [w.nums[i], 0]; }
}
const buzz = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const shout = (w, t, s) => { w.say = { t, s, slot: cur(w).id }; };
const swayAt = (w, a) => [Math.sin(w.t * 2.1) * a + Math.sin(w.t * 5.3 + 1) * a * .35, Math.cos(w.t * 1.7 + .6) * a + Math.sin(w.t * 4.4) * a * .3];

function shoot(w, pw, side) {
  const p = cur(w), clean = Math.abs(pw - .5) < .1, a = w.lock || w.aim, s = swayAt(w, w.sw * (clean ? .4 : 1)); p.thrown++; w.n++; w.void = 0;
  const dy = pw < ZONE[0] ? -(ZONE[0] - pw) * 2.8 : pw > ZONE[1] ? (pw - ZONE[1]) * 2.4 : 0, dx = Math.sign(side) * Math.max(0, Math.abs(side) - .35) * .9;
  w.fly = { x: clamp(a.x + s[0] + dx, -5.5, 5.5), y: clamp(a.y + s[1] + dy, -4.2, 4.2) }; w.q = dy < -.12 ? -1 : dy > .12 ? 1 : clean ? 2 : 0; w.pw = pw; w.lock = null; w.ph = 'fly'; w.pt = 0;
  w.fx.push({ k: 'throw', s: p.id, q: w.q }); buzz(p, 'hit');
}

function land(w) {
  const p = cur(w), { x, y } = w.fly, X = r2(x), Y = r2(y); let hit = [0, 0], txt = 'FORA', g = 0, big = 0; w.ph = 'stick'; w.pt = 0; w.hold = .5;
  if (w.lv === 'baloes') { popAt(w, X, Y); return; }
  hit = score(x, y); txt = label(hit); const v = hit[0] * hit[1];
  if (w.lv === 'zerar') {
    g = v; p.left -= v; w.gain += v; big = hit[1] === 3 || v === 50 ? 2 : v ? 1 : 0;
    if (p.left < 0) { p.left = w.save; w.gain = 0; w.note = 'bust'; w.n = 3; w.hold = 1; shout(w, 'ESTOUROU!', 'Passou de zero: volta para ' + w.save); buzz(p, 'bad'); w.fx.push({ k: 'bust', x: X, y: Y }); }
    else if (!p.left) { w.note = 'win'; shout(w, 'ZEROU!', p.name + ' fechou em ' + p.thrown + ' dardos'); }
    else if (w.n === 3 && w.gain === 180) { w.note = '180'; w.hold = 1.6; shout(w, '180!', 'A jogada perfeita'); w.fx.push({ k: '180', x: X, y: Y }); }
    else if (w.n === 3 && w.gain >= 100) { w.note = '100'; shout(w, w.gain + '!', 'Que rodada'); w.fx.push({ k: 'ton', x: X, y: Y }); }
  } else if (w.lv === 'relogio') {
    if (hit[0] === p.at) { g = hit[1]; p.at += g; w.gain += g; big = g > 1 ? 2 : 1; if (g > 1) txt = 'PULOU ' + g; if (p.at > w.goalN) { p.at = w.goalN + 1; w.note = 'win'; shout(w, 'VOLTA COMPLETA!', p.name + ' fez do 1 ao ' + w.goalN); } }
  } else {
    const i = w.nums.indexOf(hit[0]);
    if (i >= 0 && hit[1]) {
      const was = p.m[i], sum = was + hit[1], over = Math.max(0, sum - 3), open = w.ps.some(q => q !== p && q.m[i] < 3); p.m[i] = Math.min(3, sum); big = hit[1] > 1 ? 2 : 1; g = hit[1];
      if (over && open) { p.pts += over * hit[0]; w.gain += over * hit[0]; txt = '+' + over * hit[0]; } else if (was === 3) { big = 0; g = 0; }
      if (was < 3 && sum >= 3) { big = 2; shout(w, hit[0] === 25 ? 'FECHOU A MOSCA!' : 'FECHOU O ' + hit[0] + '!', open ? 'Agora esse número dá pontos' : null); w.fx.push({ k: 'close', x: X, y: Y }); }
      if (p.m.every(m => m === 3) && w.ps.every(q => q.pts <= p.pts)) { w.note = 'win'; shout(w, 'FECHOU TUDO!', p.name + ' ganhou'); }
    }
  }
  w.darts.push([X, Y, txt, big, w.lv === 'zerar' ? v : g]); p.last = txt;
  w.fx.push({ k: 'stick', x: X, y: Y, g: big, t: txt, s: p.id, o: hit[1] ? 0 : 1, q: w.q });
  if (w.note === 'win') { w.hold = 1.9; w.fx.push({ k: 'win', x: X, y: Y, s: p.id }); }
  if (w.note !== 'bust') buzz(p, w.note === 'win' ? 'win' : big === 2 ? 'great' : big ? 'good' : 'bad');
}

function popAt(w, X, Y) {
  const p = cur(w), dbl = w.round === w.max ? 2 : 1; let hit = -1, best = 9;
  w.bal.forEach((b, i) => { if (b === '.') return; const q = place(i, w.t), d = Math.hypot((q[0] - X), (q[1] - Y) * .92) - KIND[b].r; if (d < .08 && d < best) { best = d; hit = i; } });
  let sum = 0, cnt = 0, txt = 'NADA', big = 0;
  if (hit >= 0) {
    const kind = w.bal[hit], list = [hit], seen = {}; seen[hit] = 1;
    for (let k = 0; k < list.length; k++) {   // estrela puxa a vizinhança; as bombas em volta só somem
      const i = list[k], b = w.bal[i], q = place(i, w.t), v = b === 'b' && k ? 0 : KIND[b].v * dbl; sum += v; cnt++;
      if (b === 's') for (const n of near(i, w.t)) if (w.bal[n] !== '.' && !seen[n]) { seen[n] = 1; list.push(n); }
      w.bal[i] = '.'; w.fx.push({ k: 'pop', x: r2(q[0]), y: r2(q[1]), b, v, i, d: r2(Math.min(.4, k * .04)) });
    }
    big = kind === 'b' ? -1 : kind === 's' || kind === 'o' ? 2 : 1; txt = (sum > 0 ? '+' : sum < 0 ? '−' : '') + Math.abs(sum); p.pts = Math.max(0, p.pts + sum); w.gain += sum;
    if (kind === 'b') { w.hold = .8; w.fx.push({ k: 'bomb', x: X, y: Y }); } else if (cnt > 1) { w.hold = .95; shout(w, 'REAÇÃO EM CADEIA!', cnt + ' balões de uma vez'); }
  }
  w.darts.push([X, Y, txt, big, sum]); p.last = txt; w.fx.push({ k: 'stick', x: X, y: Y, g: big, t: hit < 0 ? 'NADA' : '', s: p.id, o: hit < 0 ? 1 : 0, q: w.q }); buzz(p, big === 2 ? 'great' : big === 1 ? 'good' : 'bad');
}

function end(w) {
  const val = {}, solo = w.ps.length === 1, win = w.note === 'win' ? cur(w).id : -1;
  for (const p of w.ps) val[p.id] = w.lv === 'zerar' ? -p.left : w.lv === 'relogio' ? p.at : w.lv === 'criquete' ? p.pts * 100 + p.m.reduce((a, b) => a + b, 0) + (p.id === win ? 1e6 : 0) : p.pts;
  w.result = rank(val, (v, s) => {
    const p = w.ps.find(q => q.id === s);
    if (w.lv === 'zerar') return p.left ? 'faltou ' + p.left : solo ? 'zerou em ' + p.thrown + ' dardos' : 'zerou';
    if (w.lv === 'relogio') return p.at > w.goalN ? (solo ? 'completou em ' + p.thrown + ' dardos' : 'completou') : 'parou no ' + p.at;
    if (w.lv === 'criquete' && solo) return p.id === win ? 'fechou em ' + p.thrown + ' dardos' : p.m.filter(m => m === 3).length + ' de ' + w.nums.length + ' fechados';
    return p.pts + (p.pts === 1 ? ' ponto' : ' pontos');
  });
}

function track(w, p, i, dt) {   // para onde a mão aponta
  let x, y;
  if (i.bx !== undefined) { x = i.bx; y = i.by; }
  else if (i.touch) { x = i.ax * AX; y = i.ay * AY; }
  else {
    const wrap = d => ((d + 540) % 360 + 360) % 360 - 180;
    if (!p.ref || Math.abs(wrap(i.yaw - p.py)) > 14 || Math.abs(i.pitch - p.pp) > 14) p.ref = [i.yaw, i.pitch];   // começo da vez ou botão CENTRALIZAR
    p.py = i.yaw; p.pp = i.pitch; let a = wrap(i.yaw - p.ref[0]), b = i.pitch - p.ref[1];
    if (w.ph === 'aim' && w.pt > .7 || w.ph === 'turn') {   // passou da borda: o centro anda junto
      const ea = a - clamp(a, -DX * 1.2, DX * 1.2), eb = b - clamp(b, -DY * 1.2, DY * 1.2); p.ref = [p.ref[0] + ea, p.ref[1] + eb]; a -= ea; b -= eb;
    }
    x = a / DX * AX; y = b / DY * AY;
  }
  x = clamp(x, -AX, AX); y = clamp(y, -AY, AY); const d = Math.hypot(x - w.aim.x, y - w.aim.y), k = 1 - Math.pow(1 - clamp(.1 + d * .3, .1, .6), dt * 60);
  w.aim.x += (x - w.aim.x) * k; w.aim.y += (y - w.aim.y) * k; w.hist.push([w.aim.x, w.aim.y]); if (w.hist.length > Math.round(LAG * 60)) w.hist.shift();
}

function step(w, inputs, dt) {
  w.t += dt; w.pt += dt; if (w.result) return;
  const p = cur(w), i = inputs[p.id] || {}, bot = i.bx !== undefined; if (!bot && i.on) p.touch = !!i.touch;
  if (w.ph === 'turn' || w.ph === 'aim' || (w.ph === 'stick' && (i.touch || bot))) { if (!w.lock) track(w, p, i, dt); } else if (i.yaw !== undefined) { p.py = i.yaw; p.pp = i.pitch; }
  if (w.ph === 'turn') { w.sw = .16; if (w.pt > .9) { w.ph = 'aim'; w.pt = 0; w.lt = 0; } }
  else if (w.ph === 'aim') {
    if (i.press && !w.lock) { const h = w.hist[0] || [w.aim.x, w.aim.y]; w.lock = { x: h[0], y: h[1] }; w.lt = 0; }   // trava onde a pessoa via a mira
    if (w.lock) { w.lt += dt; w.sw = w.lt < 2.5 ? Math.max(.06, .16 - w.lt * .3) : Math.min(.4, .06 + (w.lt - 2.5) * .12); } else w.sw = Math.min(.16, w.sw + dt * .4);
    const ring = i.touch && !bot; if (w.lock && ring) { const c = w.lt / .85 % 2; w.pw = c > 1 ? 2 - c : c; } else w.pw = 0;
    if (i.swing && !ring) {
      if (i.swing.p < .04 && !w.void) { w.void = 1; w.lock = null; w.fx.push({ k: 'soft', s: p.id }); buzz(p, 'tick'); }   // soltou sem jogar: só destrava (na 2ª vez vale)
      else shoot(w, clamp(i.swing.p, .1, 1), i.swing.x || 0);
    } else if (w.lock && ring && !i.hold) shoot(w, clamp(w.pw, .12, 1), 0);
    else if (w.lock && !i.hold && !ring && w.lt > .35 && !bot) { w.void = 1; w.lock = null; }
    else if (w.pt > CLOCK) shoot(w, .36, 0);
  } else if (w.ph === 'fly') { if (w.pt >= FLY) land(w); }
  else if (w.ph === 'stick') {
    if (w.pt > w.hold) {
      if (w.note === 'win') { end(w); return; }
      if (w.n < 3) { w.ph = 'aim'; w.pt = 0; w.lock = null; w.bt = null; plan(w); } else { w.ph = 'tally'; w.pt = 0; w.goal = null; w.tip = null; p.last = w.lv === 'zerar' && w.note !== 'bust' ? String(w.gain) : null; }
    }
  } else if (w.ph === 'tally' && w.pt > (w.ps.length > 1 ? 1 : .8)) {
    if (w.bal) refill(w);
    if (w.k === w.ps.length - 1) { if (w.round >= w.max) { end(w); return; } w.round++; if (w.round === w.max) w.say = { t: 'ÚLTIMA RODADA', s: w.bal ? 'Tudo vale o dobro' : 'Capriche', color: '#ffce1f' }; }
    w.k = (w.k + 1) % w.ps.length; begin(w);
  }
}

// ---------- computador ----------
const ERR = [2.1, 1.3, .88];
function want(w, p, skill) {
  if (w.bal) {
    const c = []; w.bal.forEach((b, i) => { if (b === '.' || b === 'b') return; let v = KIND[b].v; if (b === 's') v = near(i, w.t).reduce((a, n) => a + (w.bal[n] === '.' || w.bal[n] === 'b' ? 0 : KIND[w.bal[n]].v), 1); if (skill < 2) v = Math.min(v, 5) * (.4 + w.rnd()); if (!skill) v = 1 + w.rnd(); c.push([v, i]); });
    c.sort((a, b) => b[0] - a[0]); return c.length ? place(c[0][1], w.t + .8) : [0, 0];
  }
  if (w.lv === 'zerar') { const f = finish(p.left, 3 - w.n); if (f) return spot(f[0][0], f[0][1]); return skill && w.rnd() < skill * .45 ? spot(20, 3) : p.left > 60 && !skill ? spot(pick([20, 5, 18, 16, 14], w.rnd), 1) : spot(20, 1); }
  if (w.lv === 'relogio') return spot(p.at, 1);
  const open = w.nums.filter((n, i) => p.m[i] < 3), score = w.nums.filter((n, i) => p.m[i] === 3 && w.ps.some(q => q !== p && q.m[i] < 3)), top = Math.max(...w.ps.map(q => q.pts));
  const n = score.length && (p.pts < top || !open.length) ? score[0] : open[0] || 20; return spot(n, n === 25 ? 2 : skill === 2 && w.rnd() < .5 ? 3 : 1);
}
function bot(w, slot, skill, dt) {
  const p = cur(w); if (p.id !== slot || w.ph !== 'aim') return { bx: w.aim.x, by: w.aim.y };
  if (!w.bt) { const q = want(w, p, skill), e = ERR[skill]; w.bt = { t: 0, x: q[0] + wobble(w.rnd) * e, y: q[1] + wobble(w.rnd) * e, d: .75 + w.rnd() * .4 }; }
  const b = w.bt, o = { bx: b.x, by: b.y, hold: b.t > b.d, press: false }; o.press = o.hold && !b.h; b.h = o.hold; b.t += dt;
  if (b.t > b.d + .3) o.swing = { p: clamp(.5 + wobble(w.rnd) * [.3, .2, .12][skill], 0, 1), x: 0, y: -1, tw: 0 };
  return o;
}

// ---------- o que sai ----------
const value = (w, p) => w.lv === 'zerar' ? p.left : w.lv === 'relogio' ? p.at : p.pts;
function snapshot(w) {
  const s = w.lock || w.aim, d = swayAt(w, w.sw), on = w.ph === 'aim' || w.ph === 'turn';
  return {
    lv: w.lv, ph: w.ph, pt: r2(w.pt), t: r2(w.t), k: cur(w).id, n: w.n, rd: w.round, mx: w.max, a: [r2(s.x + (on ? d[0] : 0)), r2(s.y + (on ? d[1] : 0))], lk: w.lock ? 1 : 0, sw: r2(w.sw), pw: r2(w.pw), q: w.q || 0,
    rg: cur(w).touch ? 1 : 0, f: w.ph === 'fly' ? [r2(w.fly.x), r2(w.fly.y)] : null, d: w.darts, g: w.goal, tip: w.tip, gain: w.gain, sv: w.save, nt: w.note, b: w.bal ? w.bal.join('') : null,
    cl: w.ph === 'aim' && w.pt > CLOCK - 5 ? Math.ceil(CLOCK - w.pt) : 0, ps: w.ps.map(p => ({ id: p.id, v: value(w, p), m: p.m, l: p.last })), info: info(w),
  };
}
function info(w) {
  const p = cur(w); if (p.bot || (w.ph !== 'aim' && w.ph !== 'turn')) return undefined;
  if (p.touch) return w.lock ? 'Solte no verde!' : 'Arraste para mirar. Segure o botão para jogar';
  return w.lock ? 'Jogue o celular para a frente, como um dardo!' : w.void ? 'Segure e jogue para a frente, sem soltar antes' : 'Mire com o celular e segure o botão para travar';
}
const scene = w => ({ lv: w.lv, nums: w.nums, goal: w.goalN, from: w.lv === 'zerar' ? RULE.zerar.from[w.li] : 0, R, order: NUMS, cols: COLS, rows: ROWS });
function priv(w, slot) {
  const p = w.ps.find(q => q.id === slot), me = cur(w) === p; if (!p) return { mode: 'idle' };
  const st = w.lv === 'zerar' ? 'Faltam ' + p.left : w.lv === 'relogio' ? (p.at > w.goalN ? 'Completou' : 'Seu alvo: ' + p.at) : p.pts + (p.pts === 1 ? ' ponto' : ' pontos');
  if (w.result || !me) return { mode: 'idle', big: w.result ? 'FIM' : 'VEZ DE ' + String(cur(w).name).toUpperCase().slice(0, 14), status: st, msg: w.result ? '' : 'Já já é você', ev: p.ev };
  const left = 3 - w.n, msg = w.ph === 'tally' || !left ? 'Rodada fechada.' : w.tip ? 'Para zerar: ' + w.tip + '.' : 'Dardo ' + Math.min(3, w.n + 1) + ' de 3.';
  const prop = { n: Math.max(0, left), z: ZONE };
  return p.touch ? { mode: 'point', btn: 'SEGURE E SOLTE NO VERDE', status: st, msg, bar: w.lock ? r2(w.pw) : undefined, prop, ev: p.ev } : { mode: 'throw', auto: -1, btn: w.lock ? 'JOGUE PARA A FRENTE' : 'MIRE E SEGURE', status: st, msg, prop, ev: p.ev };
}

module.exports = {
  levels: [
    { id: 'zerar', name: 'Zerar os pontos', short: '101, 201 ou 301 até zero', how: ['Cada dardo tira pontos. Chegue em zero exato.', 'O anel do meio vale o triplo, o de fora o dobro.'], solo: true },
    { id: 'relogio', name: 'Relógio', short: 'Do 1 em diante, em ordem', how: ['Acerte o 1, depois o 2, depois o 3.', 'Dobro pula 2 números, triplo pula 3.'], solo: true },
    { id: 'baloes', name: 'Balões', short: 'Estoure e fuja das bombas', how: ['Cada balão vale o número dele. O dourado vale 5.', 'A estrela estoura tudo em volta. A bomba tira 3.'], solo: true },
    { id: 'criquete', name: 'Críquete', short: 'Feche os números', how: ['Acerte 3 vezes cada número para fechar.', 'Fechou antes dos outros? Ele passa a dar pontos.'], solo: true },
  ],
  seats: 4, cpu: { min: 0, max: 3, def: 1 }, length: { label: 'Partida', values: LEN, def: 1 }, grip: 'remote', gripText: 'Segure como um dardo, com a ponta para a TV', hz: 60,
  create, step, turn: w => (w.result ? -1 : cur(w).id), bot, snapshot, scene, private: priv,
  _: { score, spot, finish, place, near, begin, plan, ZONE, RULE, KIND },
};
