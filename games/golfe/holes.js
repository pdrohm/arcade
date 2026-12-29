// Buracos do golfe. Saída em (0,0), a bandeira fica para o lado de z+. Metros. x+ = direita.
// Cada campo é uma pilha de manchas no chão plano: vale a última que contém o ponto; fora de todas, `base`.
'use strict';
const r1 = v => Math.round(v * 10) / 10;
function rng(seed) { let s = seed * 7919 + 13; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// mancha arredondada e um pouco torta
function blob(t, x, z, rx, rz, rot, seed) {
  const p = [], n = 18, a0 = (rot || 0) * Math.PI / 180, r = rng(seed || Math.round(x * 3 + z)), f = [r() * 6, r() * 6];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, k = 1 + (t === 'green' ? .05 : .11) * Math.sin(a * 2 + f[0]) + (t === 'green' ? .03 : .07) * Math.sin(a * 3 + f[1]), u = Math.cos(a) * rx * k, v = Math.sin(a) * rz * k;
    p.push([r1(x + u * Math.cos(a0) + v * Math.sin(a0)), r1(z - u * Math.sin(a0) + v * Math.cos(a0))]);
  }
  return { t, p };
}
// faixa que segue uma linha: [[x, z, largura]…]
function strip(t, pts, step) {
  const at = i => pts[Math.max(0, Math.min(pts.length - 1, i))], mid = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / (step || 14)));
    for (let k = 0; k < n; k++) { const s = k / n; mid.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s))); }
  }
  mid.push(pts[pts.length - 1]);
  const L = [], R = [];
  mid.forEach((m, i) => {
    const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, end = i === 0 || i === mid.length - 1 ? .72 : 1;
    R.push([r1(m[0] + nx * m[2] / 2 * end), r1(m[1] + nz * m[2] / 2 * end)]); L.push([r1(m[0] - nx * m[2] / 2 * end), r1(m[1] - nz * m[2] / 2 * end)]);
  });
  return { t, p: R.concat(L.slice().reverse()), bands: R.length };   // bands: quantas fatias (a TV pinta as listras do corte)
}
const poly = (t, p) => ({ t, p });
// árvores: [x, z, raio, altura, tipo]
function grove(list, seed, kind) {
  const r = rng(seed), out = [];
  for (const [x0, z0, x1, z1, n, spread] of list) for (let i = 0; i < n; i++) {
    const t = (i + .5 + (r() - .5) * .6) / n, h = (kind === 'palm' ? 8 : 7.5) + r() * 4.5;
    out.push([r1(x0 + (x1 - x0) * t + (r() - .5) * (spread || 8)), r1(z0 + (z1 - z0) * t + (r() - .5) * (spread || 8)), r1(kind === 'palm' ? 2 : 2.4 + r() * 1.2), r1(h), kind === 'palm' ? 2 : r() < .35 ? 1 : 0]);
  }
  return out;
}
const hole = (name, par, pin, o) => Object.assign({ name, par, pin, base: 'rough', wind: 2, sl: [0, 0], shapes: [], trees: [], route: [pin], safe: false }, o);
const tee = () => poly('tee', [[-4, -4], [4, -4], [4, 5], [-4, 5]]);

const CAMPO = [
  hole('Laguinho', 3, [6, 116], {
    sl: [.22, -.1], shapes: [strip('fair', [[0, 14, 16], [2, 60, 22], [5, 100, 26]]), blob('water', -21, 78, 15, 25, -10), blob('green', 6, 116, 15, 13), blob('sand', 25, 108, 6, 8, 20), tee()],
    trees: grove([[-24, 8, -46, 60, 7], [-46, 70, -30, 140, 9], [22, 6, 34, 86, 9], [36, 96, 26, 140, 6], [-22, 146, 26, 148, 8]], 3),
  }),
  hole('Cotovelo', 4, [80, 238], {
    sl: [-.2, -.2], route: [[6, 158], [80, 238]], shapes: [strip('fair', [[0, 16, 20], [0, 90, 28], [8, 158, 36], [44, 204, 30], [72, 230, 28]]), blob('water', 58, 132, 22, 26, 25), blob('green', 80, 238, 15, 14), blob('sand', 62, 246, 8, 6), blob('sand', 92, 220, 7, 6), blob('sand', -20, 170, 7, 11), tee()],
    trees: grove([[-24, 4, -26, 130, 10], [-34, 150, -6, 232, 10], [6, 244, 66, 272, 8], [24, 10, 26, 98, 9], [84, 170, 108, 226, 7], [104, 240, 84, 270, 5]], 5),
  }),
  hole('Riacho', 3, [-10, 142], {
    sl: [-.3, 0], shapes: [strip('fair', [[0, 14, 18], [-2, 70, 24], [-8, 124, 28]]), strip('water', [[-110, 78, 9], [-40, 92, 10], [10, 84, 9], [60, 98, 10], [120, 88, 9]], 12), blob('green', -10, 142, 16, 13), blob('sand', -30, 134, 7, 8), blob('sand', 10, 136, 6, 8, 15), tee()],
    trees: grove([[-26, 6, -34, 74, 8], [24, 6, 30, 78, 8], [-46, 106, -40, 160, 6], [28, 110, 22, 162, 6], [-30, 168, 14, 170, 7]], 8),
  }),
  hole('Serpente', 5, [8, 382], {
    sl: [.15, -.25], route: [[-22, 172], [18, 292], [8, 382]], shapes: [strip('fair', [[0, 16, 20], [-14, 90, 28], [-22, 172, 36], [2, 236, 28], [18, 292, 34], [10, 362, 28]]), blob('water', 26, 180, 19, 30, 10), blob('green', 8, 382, 16, 14), blob('sand', -46, 190, 8, 12), blob('sand', -13, 300, 8, 10), blob('sand', 28, 376, 7, 9), blob('sand', -11, 390, 6, 7), tee()],
    trees: grove([[-30, 4, -50, 150, 11], [-56, 210, -20, 280, 7], [-28, 316, -22, 410, 8], [24, 4, 20, 128, 9], [48, 220, 52, 350, 10], [42, 366, 26, 414, 6]], 11),
  }),
  hole('Tudo ou nada', 4, [4, 212], {
    sl: [0, -.3], safe: true, route: [[-26, 128], [4, 212]], shapes: [strip('fair', [[0, 16, 20], [-14, 74, 28], [-26, 128, 38], [-30, 156, 30]]), blob('water', 8, 160, 25, 27, 0), blob('green', 4, 212, 17, 14), blob('sand', -17, 204, 6, 9), blob('sand', 26, 214, 6, 9), tee()],
    trees: grove([[-28, 6, -54, 110, 9], [-60, 130, -42, 200, 7], [26, 6, 44, 124, 10], [46, 140, 42, 230, 8], [-24, 238, 34, 240, 9]], 14),
  }),
  hole('Volta para casa', 4, [-74, 246], {
    sl: [.28, .12], route: [[-4, 166], [-74, 246]], shapes: [strip('fair', [[0, 16, 20], [4, 90, 28], [-4, 166, 38], [-40, 212, 30], [-66, 238, 28]]), blob('green', -74, 246, 16, 14), blob('water', -84, 212, 24, 14, 20), blob('sand', -54, 256, 7, 7), blob('sand', 22, 172, 7, 12), blob('sand', -24, 146, 6, 8), tee()],
    trees: grove([[26, 4, 32, 140, 11], [30, 190, -30, 262, 9], [-26, 6, -28, 120, 9], [-56, 120, -100, 180, 8], [-108, 236, -78, 276, 7]], 17),
  }),
];
const sea = (x0, x1, z0, z1, edge) => poly('water', edge ? edge.concat([[x1, z1], [x1, z0]]) : [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const PRAIA = [
  hole('Pé na areia', 3, [-4, 104], {
    wind: 4, sl: [-.2, 0], shapes: [poly('sand', [[24, -60], [30, 40], [22, 100], [34, 190], [70, 190], [70, -60]]), sea(0, 420, -60, 320, [[42, -60], [48, 30], [37, 96], [50, 180], [44, 320]]), strip('fair', [[0, 14, 18], [-2, 50, 22], [-4, 88, 24]]), blob('green', -4, 104, 15, 13), blob('sand', -24, 98, 6, 9), blob('sand', 14, 98, 5, 6), tee()],
    trees: grove([[-26, 0, -34, 90, 8], [-32, 110, -10, 134, 5], [26, 10, 22, 80, 4, 4]], 21, 'palm'),
  }),
  hole('Beira-mar', 4, [-22, 244], {
    wind: 5, sl: [.25, -.15], route: [[2, 162], [-22, 244]], shapes: [poly('sand', [[-28, -60], [-22, 60], [-36, 130], [-46, 210], [-60, 330], [-90, 330], [-90, -60]]), sea(0, -420, -60, 420, [[-44, -60], [-36, 60], [-52, 136], [-62, 214], [-76, 420]]), strip('fair', [[0, 16, 20], [4, 90, 28], [2, 162, 34], [-16, 226, 28]]), blob('green', -22, 244, 15, 14), blob('sand', 0, 240, 6, 9), blob('sand', 22, 150, 6, 11), tee()],
    trees: grove([[24, 4, 30, 130, 9], [30, 170, 18, 260, 7], [-20, 270, 20, 276, 4]], 23, 'palm'),
  }),
  hole('A ilha', 3, [0, 122], {
    wind: 4, base: 'water', sl: [0, -.12], shapes: [blob('sand', 0, -2, 24, 17, 0, 4), blob('rough', 0, -3, 17, 12, 0, 5), blob('sand', 0, 121, 28, 24, 0, 6), blob('rough', 0, 121, 21, 18, 0, 7), blob('green', 0, 122, 15, 13), tee()],
    trees: grove([[-14, -8, -16, 2, 2, 2], [-20, 138, 18, 140, 5, 4], [22, 116, 22, 126, 1, 1]], 25, 'palm'),
  }),
  hole('A baía', 4, [84, 206], {
    wind: 5, sl: [-.25, -.1], route: [[4, 148], [84, 206]], shapes: [poly('sand', [[20, 20], [66, 30], [150, 60], [150, 196], [104, 184], [66, 178], [34, 146], [18, 90]]), sea(0, 420, -10, 172, [[30, -60], [30, 88], [44, 134], [72, 164], [110, 170], [420, 186]]), strip('fair', [[0, 16, 20], [-2, 80, 26], [4, 148, 36], [40, 188, 30], [72, 203, 26]]), blob('green', 84, 206, 15, 13), blob('sand', 66, 218, 7, 5), blob('sand', -20, 156, 6, 11), tee()],
    trees: grove([[-24, 0, -30, 130, 9], [-26, 180, 40, 222, 8], [60, 236, 116, 226, 6]], 27, 'palm'),
  }),
  hole('Ventania', 3, [8, 88], {
    wind: 7, sl: [.2, .2], shapes: [blob('sand', 8, 86, 30, 27, 10, 8), sea(0, 0, 0, 0, [[-420, 126], [-120, 122], [-30, 130], [60, 122], [420, 134]].concat([[420, 420], [-420, 420]])), strip('fair', [[0, 14, 16], [4, 44, 20]]), blob('green', 8, 88, 17, 15), tee()],
    trees: grove([[-26, 0, -34, 100, 8], [30, 0, 44, 100, 8]], 29, 'palm'),
  }),
  hole('Istmo', 5, [0, 360], {
    wind: 5, sl: [-.15, -.25], route: [[8, 172], [-10, 284], [0, 360]], shapes: [
      poly('sand', [[-60, -60], [-34, 60], [-24, 160], [-46, 280], [-40, 420], [40, 420], [34, 340], [26, 260], [42, 160], [32, 60], [60, -60]]),
      sea(0, -420, -60, 440, [[-74, -60], [-46, 60], [-37, 160], [-60, 280], [-54, 440]]), sea(0, 420, -60, 440, [[74, -60], [44, 60], [54, 160], [38, 260], [46, 340], [54, 440]]),
      strip('rough', [[0, 0, 50], [2, 90, 44], [8, 172, 50], [-12, 270, 48], [0, 372, 52]]), strip('fair', [[0, 16, 20], [4, 90, 26], [8, 172, 34], [-10, 284, 34], [-2, 344, 26]]), blob('green', 0, 360, 16, 14), blob('sand', 19, 354, 5, 8), blob('sand', -20, 362, 5, 8), tee()],
    trees: grove([[-22, 20, -16, 130, 5, 3], [30, 190, 16, 240, 3, 3], [-34, 300, -24, 350, 3, 3], [-16, 386, 18, 388, 4, 4]], 31, 'palm'),
  }),
];

// ---------- minigolfe: paredes fazem a bola quicar ----------
// walls: caminhos fechados; zones: rampas (aceleração); bumps: pinos; mill: moinho; mover: bloco que vai e vem; tube: cano; ponds: água
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const mini = (name, par, pin, o) => Object.assign({ mini: true, name, par, pin, wind: 0, tee: [0, 1.2], walls: [], blocks: [], zones: [], bumps: [], ponds: [], route: [pin] }, o);
const MINI = [
  mini('Primeira tacada', 2, [0, 11.4], { walls: [rect(-2, 0, 2, 13)], blocks: [rect(-.55, 6, .55, 6.6)], route: [[1.25, 6.3], [0, 11.4]] }),
  mini('Cotovelo', 2, [6.6, 10.2], { walls: [[[-1.7, 0], [1.7, 0], [1.7, 8.4], [8.2, 8.4], [8.2, 12], [.2, 12], [-1.7, 10.1]]], route: [[0, 10.2], [6.6, 10.2]] }),
  mini('Moinho', 3, [0, 13], { walls: [rect(-2.4, 0, 2.4, 14.6)], blocks: [rect(-2.4, 7, -.62, 8.4), rect(.62, 7, 2.4, 8.4)], mill: { x: 0, z: 7, w: 1.24, sp: 62 }, route: [[0, 9.4], [0, 13]] }),
  mini('Ladeira', 2, [0, 11.8], { walls: [rect(-2.2, 0, 2.2, 13.6)], zones: [{ p: rect(-2.2, 5, 2.2, 8.4), a: [0, -2.4] }], blocks: [rect(-2.2, 10, -1.2, 10.5), rect(1.2, 10, 2.2, 10.5)] }),
  mini('Fliperama', 3, [0, 12.4], { walls: [[[-1.4, 0], [1.4, 0], [3.6, 3.6], [3.6, 12], [2, 14], [-2, 14], [-3.6, 12], [-3.6, 3.6]]], bumps: [[0, 6.2, .5], [-1.9, 7.8, .45], [1.9, 7.8, .45], [0, 9.6, .5]], route: [[1.05, 7.6], [0, 12.4]] }),
  mini('Vaivém', 3, [0, 13], { walls: [rect(-2.6, 0, 2.6, 14.4)], ponds: [rect(-2.6, 5, -.8, 8), rect(.8, 5, 2.6, 8)], mover: { x: 0, z: 10.2, w: 1.5, d: .5, amp: 1.75, sp: 1.5 } }),
  mini('Cano', 3, [4.6, 2.6], { walls: [rect(-1.6, 0, 1.6, 9), rect(2.8, 0, 6.4, 12)], blocks: [rect(-1.6, 5, -.7, 5.5), rect(.7, 5, 1.6, 5.5)], tube: { x: 0, z: 7.8, r: .5, tx: 4.6, tz: 10.9, d: [0, -1] }, zones: [{ p: rect(2.8, 5.4, 6.4, 7.6), a: [.7, 0] }], route: [[0, 7.8], [4.6, 2.6]] }),
  mini('Funil', 2, [0, 11], { walls: [[[-1.5, 0], [1.5, 0], [1.5, 6], [4, 8.6], [4, 13.4], [-4, 13.4], [-4, 8.6], [-1.5, 6]]], blocks: [rect(-.45, 5.2, .45, 5.7)], zones: [{ p: rect(-4, 8.6, -1.1, 13.4), a: [1.1, 0] }, { p: rect(1.1, 8.6, 4, 13.4), a: [-1.1, 0] }], route: [[1, 5.6], [0, 11]] }),
];

// Mais perto: um green enorme com círculos de pontos, cada vez de um lugar
const range = (d, x, wind, seed, o) => hole('Bandeira a ' + d + ' m', 3, [x, d], Object.assign({
  wind, near: true, base: 'rough', shapes: [strip('fair', [[0, 12, 16], [x * .4, d * .45, 20]]), blob('water', x * .8, d - 29, 42, 15, 0, seed), blob('green', x, d, 19, 18, 0, seed + 1), blob('sand', x - 25, d + 5, 5, 9, 0, seed + 2), blob('sand', x + 25, d + 3, 5, 10, 0, seed + 3), tee()],
  trees: grove([[-26, 2, -44, d - 6, Math.round(d / 13)], [26, 2, 48, d - 6, Math.round(d / 13)], [x - 38, d + 30, x + 38, d + 34, 11]], seed),
}, o));
const PERTO = [range(70, 0, 2, 41), range(105, 8, 3, 44), range(130, -10, 4, 47), range(88, 6, 6, 50), range(150, 0, 3, 53), range(60, -6, 7, 56), range(118, 10, 5, 59)];

module.exports = { campo: CAMPO, praia: PRAIA, mini: MINI, perto: PERTO };
