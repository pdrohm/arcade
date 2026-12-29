// Basquete: o celular é a bola. x para a direita da TV, y para cima, z para longe da câmera (metros).
// O dedo puxa a bola para baixo na tela: o quanto puxou é a força (a faixa verde é a força certa). Soltar o dedo ou
// jogar o celular para cima arremessa. Golpe sem puxar também vale: a força sai do gesto. O lado para onde o celular
// aponta dá a direção. O resto é física: aro, tabela, rede e chão. Quatro modos.
'use strict';
const { clamp, r2, wobble, launch, rank, pick } = require('../../shared/motion/simkit');
const G = 9.8, BR = .15, SIZE = { Curta: 0, Normal: 1, Longa: 2 };
const SPOTS = [[4.6, 'LANCE LIVRE'], [5.4, 'CABEÇA DO GARRAFÃO'], [6.4, 'LINHA DE TRÊS'], [7.4, 'LONGE'], [9.4, 'MEIO DA QUADRA']];
const DARE = {
  perto: { n: 'PERTINHO', d: 4.3 }, tres: { n: 'LINHA DE TRÊS', d: 6.4 }, meio: { n: 'MEIO DA QUADRA', d: 9.2 }, anda: { n: 'CESTA QUE ANDA', d: 5.2, mv: 1.1 },
  mini: { n: 'ARO PEQUENO', d: 5, r: .25 }, tabela: { n: 'SÓ DE TABELA', d: 5, bank: 1 }, escuro: { n: 'SEM MEDIDOR', d: 5.6, dark: 1 }, alto: { n: 'CESTA NAS ALTURAS', d: 5.2, y: 4.3 },
};
const WORDS = { 2: 'OI', 3: 'BOI', 4: 'BOLA', 5: 'BURRO' };
const sweet = (d, y = 3.05) => clamp(.44 + (d - 4.8) * .042 + (y - 3.05) * .05, .3, .72);   // força certa para cada distância
const ev = (p, k) => { p.ev = { n: (p.ev ? p.ev.n : 0) + 1, k }; };
const hoop = (x, y, z, o) => Object.assign({ x, y, z, x0: x, r: .34, a: 0, w: 1, ph: 0, brd: 1, pts: 0, net: 0 }, o);

function create(entrants, o) {
  const lv = o.level, n = entrants.length, sz = SIZE[o.length] === undefined ? 1 : SIZE[o.length], gap = lv === 'maluca' ? 1.9 : 2.7;
  const w = {
    lv, n, sz, rnd: o.rnd, time: 0, fx: [], say: null, result: null, st: 'play', t: 0, balls: [], hoops: [], ballNo: 0, plan: {}, gold: false,
    ps: entrants.map((e, i) => ({ slot: e.slot, bot: e.bot, name: e.name, x: (i - (n - 1) / 2) * gap, pts: 0, made: 0, shots: 0, row: 0, cool: 0, cal: 0, last: null, lastT: 9, res: null, resT: 9, buf: null, pull: null, up: 0, aim: 0, let: 0, out: 0, left: 0, ref: 0 })),
  };
  if (lv === 'maquina' || lv === 'maluca') { w.clock = w.total = [45, 60, 90][sz]; }
  if (lv === 'maquina') w.hoops = w.ps.map(p => hoop(p.x, 3.05, 4.8));
  else if (lv === 'maluca') {
    w.hoops = [hoop(0, 1.9, 4.2, { r: .6, a: 2.3, w: .55, brd: 0, pts: 1 }), hoop(0, 3.05, 6.2, { r: .42, a: 3, w: .7, ph: 2, pts: 3 }), hoop(0, 4.2, 8.6, { r: .4, a: 3.6, w: .95, ph: 4, pts: 5 })];
    w.bob = { x: 0, z: 2.9, h: 3.9 };
  } else if (lv === 'tres') { w.spots = [[0, 2, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 2, 3, 4]][sz]; w.spot = -1; spot(w); }
  else {
    w.max = clamp((n === 2 ? 3 : 2) + sz, 2, 5); w.word = WORDS[w.max]; w.cap = [10, 16, 24][sz]; w.round = 0; w.lead = n - 1; w.who = 0; w.fell = []; w.hoops = [hoop(0, 3.05, 5)]; w.ps.forEach(p => { p.x = 0; }); round(w);
  }
  return w;
}
function spot(w) {
  w.spot++; if (w.spot >= w.spots.length) { finish(w); return; }
  const s = SPOTS[w.spots[w.spot]]; w.st = 'play'; w.t = 0; w.balls = []; w.clock = 19; w.hoops = w.ps.map(p => hoop(p.x, 3.05, s[0])); w.dbl = s[0] > 9;
  for (const p of w.ps) { p.left = 5; p.last = null; }
  w.say = { t: s[1], s: w.dbl ? 'Daqui tudo vale o dobro!' : 'Cinco bolas. A dourada vale 2', slot: -1, color: '#ffce1f' };
}
const alive = w => w.ps.filter(p => !p.out);
function after(w, s) { for (let i = 1; i <= w.n; i++) { const p = w.ps[(s + i) % w.n]; if (!p.out) return p.slot; } return s; }
function round(w) {
  w.round++; w.lead = after(w, w.lead); w.who = w.lead; w.st = 'pick'; w.t = 0; w.balls = []; w.made = false; w.plan = {};
  const easy = w.round < 3 ? ['perto', 'tres', 'tabela'] : Object.keys(DARE), l = easy.slice(); w.offer = [];
  while (w.offer.length < 3) w.offer.push(l.splice(Math.floor(w.rnd() * l.length), 1)[0]);
  w.sel = 1; w.dare = w.offer[1]; setDare(w);
}
function setDare(w) { const d = DARE[w.dare]; w.hoops = [hoop(0, d.y || 3.05, d.d, { r: d.r || .34, a: d.mv || 0, w: 1.3 })]; }
const need = (w, h) => sweet(h.z, h.y) + (w.lv === 'repete' && DARE[w.dare].bank ? .15 : 0);
const hot = p => p.row >= 3;
const pulled = i => !!i.touch || i.drag > .1;   // a força veio do dedo (exata), não do gesto
// puxando com o dedo a conta é exata, então pegando fogo a faixa encolhe
const tight = (w, p) => (hot(p) && w.lv === 'maquina' ? .62 : 1);
// de quanto a quanto de força a bola entra: é a faixa pintada na TV e no celular
function band(w, h, p) {
  const n = need(w, h), k = tight(w, p), d = w.lv === 'repete' ? DARE[w.dare] : {}, [a, b] = w.lv === 'maluca' ? [-.055, .065] : d.bank ? [-.02, .1] : d.r ? [-.05, .07] : h.z > 9 ? [-.05, .09] : [-.065, .085];
  return [r2(n + a * k), r2(n + b * k)];
}
// quanto a bola passa (ou falta) da cesta, em metros: perto da força certa quase não erra; depois cresce depressa
function over(w, h, pw) { const q = pw - sweet(h.z, h.y), a = Math.abs(q); return clamp(Math.sign(q) * (a < .06 ? a * .55 : .033 + (a - .06) * (w.lv === 'maluca' ? 5 : 7)), -h.z * .62, 2.6); }
function mine(w, p, pw) {   // a cesta deste arremesso: na maluca, a força escolhe
  let h = w.hoops[w.lv === 'maluca' || w.lv === 'repete' ? 0 : p.slot]; if (w.lv === 'maluca') for (const k of w.hoops) if (Math.abs(need(w, k) - pw) < Math.abs(need(w, h) - pw)) h = k; return h;
}
const at = (h, t) => h.x0 + (h.a ? Math.sin(t * h.w * 1.6 + h.ph) * h.a : 0);
function can(w, p) {
  if (w.result || p.out || p.cool > 0) return false;
  if (w.lv === 'repete') return w.st === 'aim' && w.who === p.slot;
  return w.st === 'play' && (w.lv !== 'tres' || (p.left > 0 && w.t > .9));
}
// Para que lado a pessoa aponta, em metros na altura da cesta. Olhar para a própria cesta também conta como reto.
function aimOf(w, p, i) {
  if (i.touch) return w.lv === 'maluca' ? clamp(i.ax || 0, -1, 1) * 4.4 : 0;
  if (w.lv === 'maluca') return clamp((i.yaw || 0) / 16, -1, 1) * 4.4;
  const la = w.lv === 'repete' ? 0 : p.x * 3, y = i.yaw || 0, lo = Math.min(0, la) - 7, hi = Math.max(0, la) + 7;
  return clamp((y < lo ? y - lo : y > hi ? y - hi : 0) / 11, -1, 1) * 1.5;
}
function shoot(w, p, i) {
  const s = i.swing, side = Math.abs(s.x) > .34 ? Math.sign(s.x) * (Math.abs(s.x) - .34) : 0, crazy = w.lv === 'maluca';
  const exact = pulled(i), pw = clamp(s.p - (exact ? 0 : p.cal), 0, 1), h = mine(w, p, pw), q = (pw - need(w, h)) / (exact ? tight(w, p) : 1), T = .92 + h.z * .045 + (h.y - 3.05) * .08, y0 = 2.15;
  const dz = over(w, h, need(w, h) + q) + wobble(w.rnd) * .03;
  const hx = at(h, w.time + T), want = crazy ? (i.touch && s.x ? clamp(s.x * 1.5, -1, 1) * 4.4 : p.aim + side * 2) : h.x0 + p.aim + side * 1.3;
  let ox = want - hx; const near = crazy ? 1.7 : 1.15;
  ox = Math.abs(ox) < near ? ox * (crazy ? .24 : .27) : ox - Math.sign(ox) * near * .73;   // ajuda na mira
  const v = launch({ x: p.x, y: y0, z: .35 }, { x: hx + ox + wobble(w.rnd) * (.03 + Math.max(0, Math.abs(q) - .06) * 1.6), y: h.y, z: h.z + dz }, T, G);
  const gold = w.lv === 'tres' && p.left === 1, b = { id: w.ballNo = (w.ballNo + 1) % 1000, slot: p.slot, x: p.x, y: y0, z: .35, vx: v.vx, vy: v.vy, vz: v.vz, t: 0, touch: 0, board: 0, bounce: 0, done: 0, gold: gold ? 1 : 0, hot: hot(p) ? 1 : 0, h: w.hoops.indexOf(h) };
  w.balls.push(b); p.shots++; p.cool = w.lv === 'repete' ? 1 : .4; p.up = 1; p.buf = null; p.last = q; p.pw = r2(pw); p.lastT = 0; if (w.lv === 'tres') p.left--;
  if (!p.bot && !exact) p.cal = clamp(p.cal + clamp(q, -.2, .2) * .22, -.12, .12);   // aprende aos poucos a força de cada pessoa
  if (w.lv === 'repete') { w.st = 'air'; w.t = 0; }
  w.fx.push({ k: 'shot', slot: p.slot, x: r2(p.x), q: r2(q) });
}
// Uma fatia de tempo da bola: gravidade, tabela, aro, rede, chão e obstáculos.
function fly(w, b, dt) {
  const py = b.y, pz = b.z; b.t += dt; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.done !== 1) for (const h of w.hoops) {
    const bz = h.z + h.r + .1;
    if (h.brd && b.vz > 0 && pz + BR <= bz + .02 && b.z + BR > bz && Math.abs(b.x - h.x) < .92 + BR * .5 && b.y > h.y - .15 && b.y < h.y + 1.15) { b.z = bz - BR; b.vz *= -.55; b.vy *= .92; b.board = 1; w.fx.push({ k: 'board', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
    const dx = b.x - h.x, dz = b.z - h.z, d = Math.hypot(dx, dz) || 1e-6, ex = dx - dx / d * h.r, ey = b.y - h.y, ez = dz - dz / d * h.r, m = Math.hypot(ex, ey, ez);
    if (m < BR + .015 && m > 1e-6) {   // bateu no ferro
      const nx = ex / m, ny = ey / m, nz = ez / m, vn = b.vx * nx + b.vy * ny + b.vz * nz;
      b.x += nx * (BR + .015 - m); b.y += ny * (BR + .015 - m); b.z += nz * (BR + .015 - m);
      if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.vz -= 1.5 * vn * nz; if (vn < -1 && b.touch < 5) w.fx.push({ k: 'rim', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); b.touch++; }
    }
    if (py >= h.y && b.y < h.y && Math.hypot(b.x - h.x, b.z - h.z) < h.r) { basket(w, b, h); return; }
  }
  if (w.bob && b.vz > 0 && pz < w.bob.z && b.z >= w.bob.z - .3 && Math.abs(b.x - w.bob.x) < .55 && b.y < w.bob.h) { b.vz *= -.5; b.vx += (b.x - w.bob.x) * 3; w.bob.hit = 1; w.fx.push({ k: 'bob', x: r2(b.x), y: r2(b.y), z: r2(b.z) }); }
  if (b.y < BR && b.vy < 0) {
    const tramp = w.lv === 'maluca' && b.z > 3 && b.z < 9.4 && b.done !== 1; b.y = BR; b.bounce++; b.vy *= tramp ? -.86 : -.62; b.vx *= .8; b.vz *= tramp ? .6 : .8; w.fx.push({ k: tramp ? 'boing' : 'bounce', x: r2(b.x), z: r2(b.z) });
  }
  if (!b.done) {
    const h = w.hoops[b.h]; if (w.lv === 'maluca' ? b.bounce > 1 || b.t > 4.5 : (b.vy < 0 && b.y < h.y - .5) || b.t > 5) { b.done = 2; b.end = b.t; fail(w, b); }
  }
}
// o que aconteceu com a bola, em palavras, para o celular
function tell(p, k, t, m) { p.res = { n: (p.res ? p.res.n : 0) + 1, k, t, m }; p.resT = 0; }
function basket(w, b, h) {
  const p = w.ps[b.slot], clean = !b.touch && !b.board, was = hot(p); b.done = 1; b.end = b.t; b.vx *= .15; b.vz *= .15; b.vy *= .55; b.x = h.x + (b.x - h.x) * .5; h.net = 1;
  p.row++; p.made++;
  let pts = 1; if (w.lv === 'maquina') pts = (clean ? 3 : 2) * (1 + (b.hot ? 1 : 0) + (w.gold ? 1 : 0)); else if (w.lv === 'maluca') pts = h.pts * (w.gold ? 2 : 1) * (b.hot ? 2 : 1); else if (w.lv === 'tres') pts = (b.gold ? 2 : 1) * (w.dbl ? 2 : 1);
  if (w.lv === 'repete') { const bank = DARE[w.dare].bank; w.ok = !bank || b.board > 0; w.fx.push({ k: 'in', slot: p.slot, x: r2(h.x), y: h.y, z: h.z, clean: clean ? 1 : 0, t: w.ok ? (clean ? 'CHUÁ!' : 'CESTA!') : 'SEM TABELA' }); ev(p, w.ok ? 'great' : 'bad'); tell(p, w.ok ? 'in' : 'miss', w.ok ? (clean ? 'CHUÁ!' : 'CESTA!') : 'SEM TABELA', w.ok ? 'Boa!' : 'Puxe mais: a bola tem que bater na tabela.'); return; }
  p.pts += pts; tell(p, 'in', clean ? 'CHUÁ!' : b.board ? 'DE TABELA!' : 'CESTA!', '+' + pts + (pts === 1 ? ' ponto.' : ' pontos.')); ev(p, clean || pts > 3 ? 'great' : 'good'); w.fx.push({ k: 'in', slot: p.slot, x: r2(h.x), y: h.y, z: h.z, clean: clean ? 1 : 0, pts, t: '+' + pts, hot: b.hot });
  if (!was && hot(p) && w.lv !== 'tres') { w.say = { t: 'PEGANDO FOGO!', s: p.name + ': tudo vale o dobro até errar', slot: p.slot }; w.fx.push({ k: 'fire', slot: p.slot, x: r2(p.x) }); }
}
function fail(w, b) {
  const p = w.ps[b.slot]; if (hot(p)) w.fx.push({ k: 'cold', slot: p.slot, x: r2(p.x) }); p.row = 0; if (w.lv === 'repete') w.ok = false; ev(p, 'bad');
  const e = b.touch > 0 ? 0 : p.last > .07 ? 1 : p.last < -.07 ? -1 : 0, s = p.last > .03 ? 1 : p.last < -.03 ? -1 : 0;
  tell(p, 'miss', e > 0 ? 'FORTE' : e < 0 ? 'FRACO' : 'QUASE!', s > 0 ? (e ? 'Puxe menos.' : 'Puxe um tiquinho menos.') : s < 0 ? (e ? 'Puxe mais.' : 'Puxe um tiquinho mais.') : 'A força foi boa. Faltou mira.');
  w.fx.push({ k: 'miss', slot: p.slot, x: r2(p.x), e });
}
function finish(w) {
  if (w.lv === 'repete') {
    const liv = alive(w), min = Math.min(...liv.map(p => p.let)), win = liv.filter(p => p.let === min).map(p => p.slot), rest = liv.filter(p => p.let > min).sort((a, b) => a.let - b.let).map(p => p.slot), sc = {};
    for (const p of w.ps) sc[p.slot] = p.let ? w.word.slice(0, p.let) : 'limpo'; w.result = { order: win.concat(rest, w.fell.slice().reverse()), winners: win, scores: sc }; return;
  }
  const sc = {}; for (const p of w.ps) sc[p.slot] = p.pts; w.result = rank(sc, (v, s) => v + (v === 1 ? ' ponto' : ' pontos') + ' · ' + w.ps[s].made + '/' + w.ps[s].shots);
}
// Repete se puder: fecha o arremesso e escolhe quem vem depois.
function judge(w) {
  const p = w.ps[w.who], left = () => { let s = w.who; for (;;) { s = after(w, s); if (s === w.lead) return -1; if (!w.ps[s].tried) return s; } };
  if (w.who === w.lead) {
    for (const q of w.ps) q.tried = 0;
    if (!w.ok) { w.say = { t: 'ERROU!', s: 'O desafio passa para o próximo', slot: p.slot }; w.over = 1; } else { w.say = { t: 'AGORA REPETE!', s: 'Quem errar ganha uma letra', slot: p.slot }; w.over = 0; w.follow = left(); }
  } else {
    p.tried = 1;
    if (!w.ok) { p.let++; w.fx.push({ k: 'letter', slot: p.slot, x: 0, t: w.word.slice(0, p.let) }); if (p.let >= w.max) { p.out = 1; w.fell.push(p.slot); w.say = { t: w.word + '!', s: p.name + ' está fora', slot: p.slot }; } else w.say = { t: 'GANHOU UM “' + w.word[p.let - 1] + '”', s: p.name + ': ' + w.word.slice(0, p.let), slot: p.slot }; }
    else w.say = { t: 'REPETIU!', s: p.name + ' se salvou', slot: p.slot };
    w.follow = left(); w.over = w.follow < 0 ? 1 : 0;
  }
  w.st = 'res'; w.t = 0;
}

function step(w, ins, dt) {
  w.time += dt; if (w.result) return; w.t += dt;
  for (const h of w.hoops) { h.x = at(h, w.time); h.net = Math.max(0, h.net - dt * 2); }
  if (w.bob) { w.bob.x = Math.sin(w.time * .8) * 3.1; w.bob.hit = Math.max(0, (w.bob.hit || 0) - dt * 2); }
  for (const p of w.ps) {
    const i = ins[p.slot]; p.cool = Math.max(0, p.cool - dt); p.up = Math.max(0, p.up - dt * 2.2); p.lastT += dt; p.resT += dt; p.pull = i.hold && i.drag > .03 ? i.drag : null; p.aim += (aimOf(w, p, i) - p.aim) * Math.min(1, dt * 14); p.hold = i.hold ? 1 : 0;
    // soltou um instante antes de poder: o arremesso espera em vez de sumir
    if (i.swing && (w.st === 'play' || (w.st === 'aim' && w.who === p.slot))) p.buf = { i, t: .5 };
    if (p.buf) { if (can(w, p)) shoot(w, p, p.buf.i); else if ((p.buf.t -= dt) <= 0) p.buf = null; }
  }
  for (const b of w.balls) { fly(w, b, dt / 2); fly(w, b, dt / 2); }
  w.balls = w.balls.filter(b => b.t < 6 && b.z < 14 && !(b.done && b.t - b.end > 1.1) && b.bounce < 4);
  if (w.lv === 'maquina' || w.lv === 'maluca') {
    const was = w.clock; w.clock = Math.max(0, w.clock - dt); const m = w.total * .45, cross = t => was > t && w.clock <= t;
    if (w.lv === 'maquina' && cross(m)) { w.say = { t: 'A CESTA ANDA!', s: 'Espere a hora certa', slot: -1, color: '#3db4f2' }; for (const h of w.hoops) { h.a = .85; h.w = .9; h.ph = -w.time * .9 * 1.6; } }
    if (cross(12)) { w.gold = true; w.say = { t: 'BOLA DE OURO!', s: 'Últimos segundos: vale mais', slot: -1, color: '#ffce1f' }; }
    if (w.clock <= 0 && (!w.balls.some(b => !b.done) || w.t > w.total + 3)) finish(w);
    if (w.clock <= 0) for (const p of w.ps) p.cool = 1;
    return;
  }
  if (w.lv === 'tres') {
    w.clock = Math.max(0, w.clock - dt); if (w.clock <= 0) for (const p of w.ps) p.left = 0;
    if (w.st === 'play' && w.ps.every(p => !p.left) && !w.balls.some(b => !b.done)) { w.st = 'move'; w.t = 0; } else if (w.st === 'move' && w.t > 1) spot(w);
    return;
  }
  const p = w.ps[w.who];
  if (w.st === 'pick') {
    const i = ins[w.lead], s = i.ax < -.28 ? 0 : i.ax > .28 ? 2 : 1; if (s !== w.sel) { w.sel = s; w.dare = w.offer[s]; setDare(w); ev(p, 'tick'); w.fx.push({ k: 'sel' }); }
    if ((w.t > .5 && (i.press || i.swing)) || w.t > 9) { w.st = 'aim'; w.t = 0; w.fx.push({ k: 'pick' }); p.cool = .35; }
  } else if (w.st === 'aim') { if (w.t > 14) shoot(w, p, { swing: { p: .1, x: 0, y: 1, tw: 0 }, touch: true }); }
  else if (w.st === 'air') { if (!w.balls.some(b => !b.done) && w.t > .4) { if (w.ok === null) w.ok = false; judge(w); } }
  else if (w.st === 'res' && w.t > 1.5) {
    if (alive(w).length < 2 || (w.over && w.round >= w.cap)) { finish(w); return; }
    if (w.over) round(w); else { w.who = w.follow; w.st = 'aim'; w.t = 0; w.balls = []; w.ps[w.who].cool = .3; }
  }
}
function bot(w, slot, skill, dt) {
  const p = w.ps[slot], pl = w.plan[slot] || (w.plan[slot] = {}), r = w.rnd, out = {};
  if (w.lv === 'repete' && w.st === 'pick' && w.lead === slot) { if (pl.s === undefined) { pl.s = Math.floor(r() * 3); pl.at = 1.3 + r(); } out.ax = (pl.s - 1) * .7; if (w.t > pl.at) out.press = true; return out; }
  if (!can(w, p)) { pl.w = undefined; if (pl.yaw !== undefined) out.yaw = pl.yaw; return out; }
  if (pl.w === undefined) { pl.w = [1.25, .85, .5][skill] * (.7 + r() * .7) + (w.lv === 'repete' ? .5 : 0); pl.h = w.lv === 'maluca' ? w.hoops[[pick([0, 0, 1], r), pick([0, 1, 1, 2], r), pick([1, 2, 2], r)][skill]] : w.hoops[w.lv === 'repete' ? 0 : slot]; }
  if (w.lv === 'maluca') out.yaw = pl.yaw = clamp(at(pl.h, w.time + 1.1) / 4.4, -1, 1) * 16 + Math.sin(w.time * 2 + slot) * [6, 4, 2.6][skill];
  pl.w -= dt || 1 / 60;
  if (pl.w <= 0) { pl.w = undefined; out.swing = { p: clamp(need(w, pl.h) + wobble(r) * [.3, .23, .17][skill], .02, 1), x: wobble(r) * [.4, .3, .2][skill], y: .95, tw: 0 }; }
  return out;
}

// onde a bola cairia se soltasse agora (metros além da cesta), para o desenho do arco na TV
function ahead(w, p) { const h = mine(w, p, p.pull), n = need(w, h); return over(w, h, n + (p.pull - n) / tight(w, p)); }
const text = (w, p) => (w.lv === 'repete' ? (p.let ? w.word.slice(0, p.let) : 'limpo') : p.pts + (p.pts === 1 ? ' ponto' : ' pontos'));
module.exports = {
  levels: [
    { id: 'maquina', name: 'Fliperama', short: 'Todos ao mesmo tempo contra o relógio. No meio, a cesta começa a andar!', solo: true, how: ['Puxe a bola para baixo até a faixa verde e solte.', 'Com giroscópio, também dá para jogar o celular para cima.', 'Cesta 2, chuá 3. Três seguidas: vale o dobro, mas a faixa encolhe.'] },
    { id: 'tres', name: 'Três pontos', short: 'Cinco bolas em cada lugar, cada vez mais longe.', solo: true, how: ['Cada bola vale 1 ponto. A dourada vale 2.', 'Mais longe pede puxar mais: a faixa verde muda de lugar.', 'Do meio da quadra tudo vale o dobro.'] },
    { id: 'repete', name: 'Repete se puder', short: 'Um escolhe o desafio e acerta. Os outros têm que repetir!', how: ['Na sua vez, aponte para escolher o desafio e toque.', 'Acertou? Todo mundo tem que repetir. Quem errar ganha uma letra.', 'Completou a palavra, está fora.'] },
    { id: 'maluca', name: 'Cesta maluca', short: 'Cestas que passeiam, cama elástica e um joão-bobo no caminho.', solo: true, how: ['Mire no lado da cesta que você quer.', 'Puxe até a cor: verde é o balde (1), azul o aro (3), dourado o alto (5).', 'Errou? A bola pula na cama elástica e ainda pode cair.'] },
  ],
  seats: 4, cpu: { min: 1, max: 3, def: 1 }, length: { label: 'Partida', values: ['Curta', 'Normal', 'Longa'], def: 1 }, grip: 'ball', gripText: 'Puxe a bola com o dedo até a faixa verde. Depois solte, ou jogue o celular para cima sem largar o aparelho.', hz: 60,
  create, step, bot,
  turn: w => (w.lv === 'repete' ? w.who : -1),
  snapshot: w => {
    const s = {
      lv: w.lv, st: w.st, gold: w.gold || w.dbl ? 1 : 0,
      ps: w.ps.map(p => ({ id: p.slot, x: r2(p.x), up: r2(p.up), hd: p.hold || 0, aim: r2(p.aim), hot: hot(p) && w.lv !== 'tres' && w.lv !== 'repete' ? 1 : 0, row: p.row, q: p.last === null || p.lastT > 3 ? null : r2(p.last), lp: p.last === null || p.lastT > 3 ? null : p.pw, pl: p.pull === null ? null : r2(p.pull), oz: p.pull === null ? 0 : r2(ahead(w, p)), ph: p.pull === null ? -1 : w.hoops.indexOf(mine(w, p, p.pull)), out: p.out, left: p.left})),
      bl: w.balls.map(b => ({ id: b.id, o: b.slot, x: r2(b.x), y: r2(b.y), z: r2(b.z), g: b.gold || (w.gold ? 1 : 0), f: b.hot, d: b.done })),
      hp: w.hoops.map((h, i) => ({ id: i, x: r2(h.x), y: h.y, z: h.z, r: h.r, b: h.brd, n: r2(h.net), p: h.pts, s: r2(need(w, h)), bd: band(w, h, w.lv === 'repete' ? w.ps[w.who] : w.ps[w.lv === 'maluca' ? 0 : i]) })),
      txt: w.ps.map(p => text(w, p)),
    };
    if (w.clock !== undefined) s.clock = r2(w.clock);
    if (w.lv === 'tres') s.info = 'Lugar ' + Math.min(w.spot + 1, w.spots.length) + ' de ' + w.spots.length + ' · ' + SPOTS[w.spots[Math.min(w.spot, w.spots.length - 1)]][1].toLowerCase();
    if (w.bob) s.bob = { x: r2(w.bob.x), h: r2(w.bob.hit || 0) };
    if (w.lv === 'repete') Object.assign(s, { who: w.who, lead: w.lead, offer: w.offer.map(k => DARE[k].n), sel: w.sel, dn: DARE[w.dare].n, dark: DARE[w.dare].dark ? 1 : 0, bank: DARE[w.dare].bank ? 1 : 0, word: w.word });
    return s;
  },
  private: (w, slot) => {
    const p = w.ps[slot], out = { mode: 'throw', auto: 1, btn: 'Puxe e solte', status: text(w, p), msg: '', ev: p.ev, drag: true };
    if (w.lv === 'repete') {
      if (p.out) return Object.assign(out, { mode: 'idle', btn: '', msg: 'Você completou a palavra. Agora é torcer!' });
      if (w.st === 'pick' && w.lead === slot) return Object.assign(out, { mode: 'point', auto: 0, drag: false, btn: 'Esse!', msg: 'Aponte para um desafio na TV e toque.', tmsg: 'Arraste até o desafio na TV e aperte o botão.' });
      if (w.who !== slot) return Object.assign(out, { mode: 'idle', btn: p.res && p.resT < 1.6 ? p.res.t : '', msg: p.res && p.resT < 1.6 ? p.res.m : 'Vez de ' + w.ps[w.who].name + '.' });
    }
    if (w.lv === 'tres') { out.status += ' · ' + p.left + (p.left === 1 ? ' bola' : ' bolas'); if (!p.left) return Object.assign(out, { mode: 'idle', btn: p.res && p.resT < 1.6 ? p.res.t : '', msg: p.res && p.resT < 1.6 ? p.res.m : 'Acabaram as bolas daqui. Espere.' }); }
    const crazy = w.lv === 'maluca', dare = w.lv === 'repete' ? DARE[w.dare] : {}, own = w.hoops[w.lv === 'repete' ? 0 : slot];
    // as faixas do celular: de quanto a quanto puxar, a cor e o que está escrito
    const b = dare.dark ? [] : crazy ? w.hoops.map((h, k) => [...band(w, h, p), k, String(h.pts)]) : [[...band(w, own, p), 0, '']];
    out.prop = { b, dark: dare.dark ? 1 : 0, side: crazy ? 1 : 0, hot: tight(w, p) < 1 ? 1 : 0, q: p.last === null ? null : p.pw, n: p.res ? p.res.n : 0, k: p.res ? p.res.k : '', t: p.res ? p.res.t : '' };
    if (p.res && p.resT < 2) out.msg = out.tmsg = p.res.m;
    else {
      const to = dare.dark ? 'Sem faixa: puxe no olho' : crazy ? 'Puxe até a cor da cesta' : 'Puxe até a faixa verde', head = w.lv === 'repete' ? dare.n + '. ' : '';
      out.msg = head + to + ' e solte.'; out.tmsg = head + to + (crazy ? ', mire para o lado e solte.' : ' e solte.');
    }
    return out;
  },
};
