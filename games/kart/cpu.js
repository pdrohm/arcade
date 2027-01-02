// Pilotos da CPU: leem o mundo e devolvem os mesmos botões que um celular mandaria. Só no servidor.
'use strict';
const W = require('../../shared/kart/world');
const NAMES = ['Tatu', 'Jacaré', 'Quati', 'Capivara', 'Tucano', 'Mico', 'Lontra', 'Gambá'];
const COLORS = ['#f97316', '#22d3ee', '#a3e635', '#f472b6', '#facc15', '#60a5fa', '#c084fc', '#94a3b8'];
// pace: velocidade de cruzeiro; band: quanto o ritmo muda para a corrida ficar junta; aim: erro de mira (rad)
const LEVELS = [
  { name: 'Fácil', pace: .84, up: .05, down: .1, wobble: .3, aim: .2, react: 1.1, drift: 0, launch: .15, boost: 0 },
  { name: 'Médio', pace: .93, up: .06, down: .07, wobble: .16, aim: .12, react: .6, drift: .5, launch: .5, boost: .6 },
  { name: 'Difícil', pace: 1, up: .05, down: .03, wobble: .05, aim: .06, react: .3, drift: 1, launch: .85, boost: 1 },
];
const TRAPS = ['mine', 'oil', 'banana', 'nitro'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angleTo = (k, p) => wrap(Math.atan2(p.x - k.x, p.z - k.z) - k.heading);
const lengths = {};
function lengthOf(m) {
  if (!lengths[m.id]) lengths[m.id] = m.track.reduce((sum, p, i) => sum + far(p, m.track[(i + 1) % m.track.length]), 0);
  return lengths[m.id];
}
function createBrain(level, random = Math.random) {
  const L = LEVELS[level] || LEVELS[1];
  return { level: L, random, lane: (random() - .5) * 9, phase: random() * 6, held: 0, stuck: 0, escape: 0, escapeDir: 1, drift: false, driftFor: 0, wantsDrift: false, corner: false, launch: random() < L.launch ? -.05 - random() * .3 : null, target: null, retarget: 0, aim: 0 };
}
// Quanto a pista vira entre p e p + d (radianos por metro; + = direita).
function bend(m, p, d, len) { return wrap(m.point(p + d / len).heading - m.point(p).heading) / d; }

// Olha para onde cada obstáculo vai estar quando o kart chegar lá e troca de faixa se for bater.
function dodge(s, k, b, m, len, p, lane) {
  const sight = b.level.react < 1 ? 1.5 : .8, at = (t, side) => m.point((p + k.speed * t / len) % 1, side);
  for (const a of m.actors) {
    if (a.move === 'burst' || far(k, W.actorAt(m, a, s.time)) > 85) continue;
    for (let t = .2; t <= sight; t += .2) {
      const q = W.actorAt(m, a, s.time + t), me = at(t, lane);
      if (a.move === 'stomp' ? far(q, me) > a.r + 2 : !q.on || far(q, me) > a.r + 2.4) continue;
      const left = at(t, clamp(lane - 5, -6.5, 6.5)), right = at(t, clamp(lane + 5, -6.5, 6.5));
      return far(q, left) > far(q, right) ? lane - 5 : lane + 5;
    }
  }
  return lane;
}
function raceSteer(s, k, b) {
  const m = W.map(s.map), len = lengthOf(m), n = m.nearest(k.x, k.z), look = 7 + k.speed * .4, p = n.progress;
  const near = bend(m, p + 2 / len, 14, len), next = bend(m, p + 14 / len, 22, len);
  // por dentro na curva; na reta, a faixa preferida, uma caixa livre ou uma seta de turbo
  let lane = Math.abs(next) > .016 ? clamp(next * 150, -5.4, 5.4) : b.lane;
  const ahead = q => { const a = angleTo(k, q), d = far(k, q); return d > 4 && d < 30 && Math.abs(a) < .5 ? d : 0; };
  const side = q => { const c = m.nearest(q.x, q.z); return (q.x - c.x) * Math.cos(c.heading) - (q.z - c.z) * Math.sin(c.heading); };
  let best = 99;
  if (!k.item) for (const q of s.pickups) { const d = ahead(q); if (d && q.cooldown <= .3 && d + Math.abs(angleTo(k, q)) * 20 < best) { best = d + Math.abs(angleTo(k, q)) * 20; lane = side(q); } }
  if (best === 99) for (const q of m.boosts) { const d = ahead(q); if (d && d + Math.abs(angleTo(k, q)) * 20 < best) { best = d + Math.abs(angleTo(k, q)) * 20; lane = side(q); } }
  if (b.level.react < 1) for (const q of s.projectiles) if (TRAPS.includes(q.type) && ahead(q)) { const at = side(q); if (Math.abs(at - lane) < 3) lane = at > 0 ? at - 4 : at + 4; }
  if (best === 99 && k.coins < 10) m.coins.forEach((q, i) => { const d = ahead(q); if (d && s.coinWait[i] <= 0 && d < best) { best = d; lane = side(q); } });
  // não empurra quem está logo à frente: passa pelo lado
  for (const r of s.karts) if (r !== k && !r.finished && r.speed < k.speed - 1 && far(k, r) < 9 && Math.abs(angleTo(k, r)) < .3) { const at = side(r); lane = at > 0 ? at - 4 : at + 4; }
  lane = dodge(s, k, b, m, len, p, lane);
  const to = m.point((p + look / len) % 1, clamp(lane, -6.5, 6.5)), wobble = Math.sin(s.time * 1.3 + b.phase) * b.level.wobble;
  return { error: angleTo(k, to) + wobble * .25, near, next, off: n.distance > W.ROAD_WIDTH / 2 };
}
// Na batalha: caixa quando está sem item, rival quando tem; nunca pela lava nem de cara no muro.
function blocked(m, k, angle, reach) {
  for (let d = 3; d <= reach; d += 3) {
    const x = k.x + Math.sin(k.heading + angle) * d, z = k.z + Math.cos(k.heading + angle) * d;
    if (k.y < 1 && m.hazards.some(h => Math.hypot(x - h.x, z - h.z) < h.radius + 3)) return d;
    if (W.rampWall(m, x, z, k.y, 1.8)) return d;
    if (m.barriers.some(w => k.y < w.height && Math.abs(x - w.x) < w.width / 2 + 1.8 && Math.abs(z - w.z) < w.depth / 2 + 1.8)) return d;
  }
  return 0;
}
function battleSteer(s, k, b, dt) {
  const m = W.map(s.map); b.retarget -= dt;
  const rivals = s.karts.filter(r => r !== k && r.respawn <= 0);
  if (b.retarget <= 0 || !b.target || (b.target.pid && !rivals.includes(b.target)) || (b.target.cooldown > .5 && !b.target.pid)) {
    b.retarget = 1.5 + b.random() * 2;
    const score = q => far(k, q) * (.7 + b.random() * .6) + (q.y > 1.5 && k.y < 1 ? 60 : 0);
    const pool = k.item && !['shield', 'boost'].includes(k.item) && rivals.length ? rivals : s.pickups.filter(q => q.cooldown <= .5);
    b.target = (pool.length ? pool : rivals).map(q => [score(q), q]).sort((x, y) => x[0] - y[0]).map(q => q[1])[0] || { x: 0, z: 25, y: 0 };
  }
  const t = b.target, d = far(k, t), lead = t.pid ? Math.min(.5, d / 60) : 0;
  let error = angleTo(k, { x: t.x + (t.vx || 0) * lead, z: t.z + (t.vz || 0) * lead });
  const reach = Math.min(Math.max(8, k.speed * .7), Math.max(4, d));
  if (blocked(m, k, clamp(error, -.5, .5), reach)) {
    let pick = 0, room = -1;
    for (const a of [.5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const hit = blocked(m, k, a, reach + 4) || 99; const v = hit - Math.abs(wrap(a - error)) * 2; if (v > room) { room = v; pick = a; } }
    error = pick;
  }
  // o kart escorrega: confere também para onde ele está indo de fato, não só para onde aponta
  const drifted = k.speed > 6 ? wrap(Math.atan2(k.vx, k.vz) - k.heading) : 0;
  const danger = blocked(m, k, drifted, 5 + k.speed * .55), clear = !danger && !blocked(m, k, 0, 30);
  if (danger && Math.abs(error) < .4) { const l = blocked(m, k, -1.1, 14) || 99, rr = blocked(m, k, 1.1, 14) || 99; error = rr >= l ? 1.1 : -1.1; }
  return { error, near: 0, next: clear ? 0 : .1, off: false, danger: danger > 0 };
}
function wantsItem(s, k, b, turn) {
  const type = k.item, rivals = s.karts.filter(r => r !== k && r.respawn <= 0 && !r.finished), battle = s.mode === 'battle';
  const inCone = (lo, hi, wide) => rivals.some(r => { const d = far(k, r); return r.shield <= 0 && d > lo && d < hi && Math.abs(angleTo(k, r) + b.aim) < wide; });
  const threat = s.projectiles.some(p => p.owner !== k.pid && !TRAPS.includes(p.type) && far(k, p) < 16);
  if (type === 'rocket') return inCone(3, 34, .11) || (!battle && b.held > 14);
  if (type === 'rapid') return inCone(3, 26, .2);
  if (type === 'bomb') return inCone(14, 36, .22) || (!battle && b.held > 12);
  if (TRAPS.includes(type)) return rivals.some(r => far(k, r) < 14 && Math.abs(angleTo(k, r)) > 2.2) || b.held > (battle ? 6 : 9);
  if (type === 'clock') return rivals.length > 0 && (battle ? b.held > 1 : k.position > 1 || b.held > 5);
  if (type === 'shield') return threat || (battle && k.hp < 50) || b.held > 7;
  return Math.abs(turn.next) < .02 && !turn.off && Math.abs(turn.error) < .25;
}
// Um passo do piloto. `clock` é o tempo em relação ao JÁ! (negativo na contagem).
function think(s, k, b, dt) {
  const L = b.level, none = { steer: 0, throttle: false, drift: false, item: false, boost: false, active: true, pressed: null };
  if (k.finished || k.respawn > 0) { b.drift = false; b.held = 0; b.stuck = 0; return none; }
  if (s.mode === 'race') {
    const people = s.karts.filter(r => !r.bot && !r.finished), lead = people.length ? Math.max(...people.map(r => r.travel)) : k.travel;
    const gap = clamp((lead - k.travel) / 4, -1, 1);   // + = atrás das pessoas
    k.pace = L.pace + (gap > 0 ? gap * L.up : gap * L.down);
  } else k.pace = L.pace;
  const turn = s.mode === 'race' ? raceSteer(s, k, b) : battleSteer(s, k, b, dt);
  // preso: vira para outro lado por um instante
  if (k.speed < 3 && s.time > 2 && k.stun <= 0) b.stuck += dt; else b.stuck = Math.max(0, b.stuck - dt * 2);
  if (b.stuck > .8) { b.stuck = 0; b.escape = .7; b.escapeDir = turn.error > 0 ? 1 : -1; if (s.mode === 'battle') { b.escapeDir = b.random() < .5 ? -1 : 1; b.retarget = 0; } }
  let steer = clamp(turn.error * 2.6, -1, 1), throttle = true;
  if (b.escape > 0) { b.escape -= dt; steer = b.escapeDir; }
  if (Math.abs(turn.error) > 1.3 && k.speed > 12) throttle = false;
  if (turn.danger && k.speed > 11) throttle = false;
  if (!L.drift && Math.abs(turn.near) > .036 && k.speed > 24) throttle = false;   // o nível fácil tira o pé na esquina
  // derrapagem: decide uma vez por curva e solta quando a curva acaba
  const sharp = Math.abs(turn.near) > .021 && Math.sign(turn.near) === Math.sign(turn.error) && Math.abs(turn.error) > .12;
  if (!sharp && !b.drift) b.corner = false;
  if (sharp && !b.corner && !b.drift && k.speed > 18) { b.corner = true; b.drift = b.random() < L.drift; b.driftFor = 0; if (b.drift && Math.abs(steer) < .3) steer = .3 * Math.sign(turn.near); }
  if (b.drift) { b.driftFor += dt; if (turn.error * (k.driftDir || Math.sign(turn.error)) < -.12 || Math.abs(turn.near) < .01 || b.driftFor > 2.6 || k.speed < 9) b.drift = false; }
  // item: espera a reação, mira com um pequeno erro e aperta uma vez só
  let item = false;
  if (k.item) { if (!b.held) b.aim = (b.random() - .5) * 2 * L.aim; b.held += dt; item = !k.lastItem && b.held > L.react && wantsItem(s, k, b, turn); if (item) b.held = 0; } else b.held = 0;
  const boost = L.boost > 0 && k.boostCooldown <= 0 && k.boost <= 0 && !k.lastBoost && k.speed > 14 && s.time > 3 && Math.abs(turn.near) < .012 && Math.abs(turn.next) < .02 && Math.abs(turn.error) < .15 && b.random() < L.boost * dt * 3;
  return { steer, throttle, drift: b.drift, item, boost, active: true, pressed: b.launch };
}
module.exports = { NAMES, COLORS, LEVELS, createBrain, think };
