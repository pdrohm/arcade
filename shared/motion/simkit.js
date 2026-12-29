// Miudezas usadas pelas simulações dos jogos de movimento (games/<id>/sim.js). Só servidor.
'use strict';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;
const pick = (list, rnd) => list[Math.floor((rnd || Math.random)() * list.length)];
// erro "humano": quase sempre pequeno, às vezes grande (−1…1, média 0)
const wobble = rnd => (rnd() + rnd() + rnd() - 1.5) / 1.5;
// velocidade para ir de a até b em T segundos com gravidade g
const launch = (a, b, T, g) => ({ vx: (b.x - a.x) / T, vz: (b.z - a.z) / T, vy: (b.y - a.y + .5 * g * T * T) / T });
// result pronto a partir de uma nota por vaga. low: menor ganha. text(valor, slot) → texto do pódio.
function rank(scores, text, low) {
  const slots = Object.keys(scores).map(Number), k = low ? 1 : -1;
  const order = slots.sort((a, b) => k * (scores[a] - scores[b]) || a - b), best = scores[order[0]];
  const out = {}; for (const s of order) out[s] = text ? text(scores[s], s) : String(scores[s]);
  return { order, winners: order.filter(s => scores[s] === best), scores: out };
}
module.exports = { clamp, lerp, r2, r3, pick, wobble, launch, rank };
