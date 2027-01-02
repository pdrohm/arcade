// Dados do mundo do KART: pista, arena, rampas, muros e a geometria que colisão e desenho compartilham.
// Roda no servidor (Node) e na TV — inclusive a TV antiga (Chrome 47), por isso fica em ES5.
(function (root, factory) { var api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KartWorld = api; })(typeof window !== 'undefined' ? window : global, function () {
  'use strict';
  var ROAD_WIDTH = 18;
  var FINE = 240, COARSE = 96;      // FINE: pontos da colisão; COARSE: os que o desenho 2D e o mini-mapa usam
  var BANK_MAX = .11;
  var TAU = Math.PI * 2;
  function turnOf(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  // Uma pista = uma curva fechada center(p), p de 0 a 1 medido em distância. A pista inclina para dentro nas
  // curvas: a altura de um lugar é a do centro menos `bank` vezes o lado (+ = direita).
  function makeTrack(center, length) {
    var eps = 3 / length, pts = [], fine = [], i;
    function headingAt(p) { var a = center(p - eps), b = center(p + eps); return Math.atan2(b.x - a.x, b.z - a.z); }
    function bankAt(p) { var w = 9 / length, c = turnOf(headingAt(p + w) - headingAt(p - w)) / 18; return Math.max(-BANK_MAX, Math.min(BANK_MAX, c * 3.2)); }
    for (i = 0; i < COARSE; i++) pts.push(center(i / COARSE));
    for (i = 0; i < FINE; i++) { var q0 = center(i / FINE); q0.bank = bankAt(i / FINE); fine.push(q0); }
    function nearest(x, z) {
      var i, at = 0, best = Infinity, out = null, d, dx, dz;
      for (i = 0; i < FINE; i++) { dx = fine[i].x - x; dz = fine[i].z - z; d = dx * dx + dz * dz; if (d < best) { best = d; at = i; } }
      best = Infinity;
      for (i = at - 1; i <= at; i++) {
        var n = (i + FINE) % FINE, a = fine[n], b = fine[(n + 1) % FINE]; dx = b.x - a.x; dz = b.z - a.z;
        var t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        var px = a.x + dx * t, pz = a.z + dz * t, distance = Math.hypot(x - px, z - pz);
        if (distance < best) {
          best = distance;
          var len = Math.hypot(dx, dz), side = ((x - px) * dz - (z - pz) * dx) / len, bank = a.bank + (b.bank - a.bank) * t, progress = (n + t) / FINE % 1;
          out = { x: px, z: pz, y: a.y + (b.y - a.y) * t - bank * Math.max(-13, Math.min(13, side)), distance: distance, side: side, bank: bank, progress: progress, heading: Math.atan2(dx, dz), index: Math.floor(progress * COARSE) % COARSE };
        }
      }
      return out;
    }
    function point(p, offset) {
      offset = offset || 0;
      var q = center(p), heading = headingAt(p);
      return { x: q.x + Math.cos(heading) * offset, z: q.z - Math.sin(heading) * offset, y: q.y - (offset ? bankAt(p) * Math.max(-13, Math.min(13, offset)) : 0), heading: heading };
    }
    return { points: pts, nearest: nearest, point: point, length: length, bank: bankAt };
  }
  // Curva fechada que passa pelos pontos [x, z, altura] (Catmull-Rom).
  function spline(list) {
    var n = list.length, raw = [], len = [0], i, j, STEPS = 48;
    function cr(a, b, c, d, t) { return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
    for (i = 0; i < n; i++) for (j = 0; j < STEPS; j++) {
      var a = list[(i + n - 1) % n], b = list[i], c = list[(i + 1) % n], d = list[(i + 2) % n], t = j / STEPS;
      raw.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t), cr(a[2], b[2], c[2], d[2], t)]);
    }
    for (i = 0; i < raw.length; i++) { var e = raw[i], f = raw[(i + 1) % raw.length]; len.push(len[i] + Math.hypot(f[0] - e[0], f[1] - e[1])); }
    var total = len[raw.length];
    return makeTrack(function (p) {
      p = (p % 1 + 1) % 1; var want = p * total, lo = 0, hi = raw.length;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (len[mid] <= want) lo = mid; else hi = mid; }
      var k = (want - len[lo]) / (len[lo + 1] - len[lo] || 1), u = raw[lo], v = raw[(lo + 1) % raw.length];
      return { x: u[0] + (v[0] - u[0]) * k, z: u[1] + (v[1] - u[1]) * k, y: u[2] + (v[2] - u[2]) * k };
    }, total);
  }
  // Peças de uma pista de corrida, postas por p. O atalho cai sempre do lado de dentro da curva.
  function race(id, name, track, o) {
    var i, j, q, out = {
      id: id, mode: 'race', name: name, track: track.points, width: ROAD_WIDTH, length: track.length, nearest: track.nearest, point: track.point, bank: track.bank,
      spawns: [], boosts: [], pickups: [], ramps: [], barriers: [], hazards: [], platforms: [], shortcuts: [], springs: [], coins: [], actors: o.actors || [], theme: o.theme,
    };
    // Largada: oito vagas em zigue-zague logo antes da linha.
    for (i = 0; i < 8; i++) out.spawns.push(track.point(1 - (5 + i * 4) / track.length, i % 2 ? 4 : -4));
    for (i = 0; i < o.boosts.length; i++) out.boosts.push(track.point(o.boosts[i][0], o.boosts[i][1]));
    for (i = 0; i < o.pickups.length; i++) for (j = -1.5; j <= 1.5; j++) out.pickups.push(track.point(o.pickups[i], j * 4));
    for (i = 0; i < o.ramps.length; i++) { var r = o.ramps[i]; q = track.point(r[0]); out.ramps.push({ x: q.x, z: q.z, y: q.y, heading: q.heading, width: r[1], length: r[2], height: r[3] }); }
    for (i = 0; i < o.shortcuts.length; i++) {
      var s = o.shortcuts[i], turn = track.point(s[0] + .02).heading - track.point(s[0] - .02).heading;
      q = track.point(s[0], (Math.sin(turn) < 0 ? -1 : 1) * 12); out.shortcuts.push({ x: q.x, z: q.z, y: q.y, width: s[1], depth: s[2] });
    }
    for (i = 0; i < o.springs.length; i++) out.springs.push(track.point(o.springs[i][0], o.springs[i][1]));
    // Moedas: filas de cinco pela pista [p, lado no começo, lado no fim] e um arco no ar depois de cada rampa.
    function coin(p, side, up) { var c = track.point(p, side); out.coins.push({ x: c.x, z: c.z, y: c.y + up }); }
    for (i = 0; i < o.coins.length; i++) for (j = 0; j < 5; j++) coin(o.coins[i][0] + j * 5 / track.length, o.coins[i][1] + (o.coins[i][2] - o.coins[i][1]) * j / 4, 0);
    for (i = 0; i < o.ramps.length; i++) for (j = 0; j < 3; j++) coin(o.ramps[i][0] + (o.ramps[i][2] / 2 + 7 + j * 6) / track.length, 0, o.ramps[i][3] + 1 - j * .5);
    return out;
  }
  // Onde está um obstáculo que se mexe no instante t. Só depende do tempo: a TV e o servidor fazem a mesma conta,
  // e nada disso precisa viajar na rede. `on`: pode bater agora; `k`: fase da animação (0 a 1).
  function actorAt(m, a, t) {
    var phase = a.phase || 0, q, w, k, side;
    if (a.move === 'cross') {
      w = t * TAU / a.period + phase * TAU; side = Math.sin(w) * a.reach; k = (w / TAU % 1 + 1) % 1;
      if (m.point) { q = m.point(a.p, side); q.heading += Math.cos(w) >= 0 ? Math.PI / 2 : -Math.PI / 2; }
      else q = { x: a.x + Math.sin(a.heading) * side, z: a.z + Math.cos(a.heading) * side, y: 0, heading: a.heading + (Math.cos(w) >= 0 ? 0 : Math.PI) };
      q.spin = side / a.r; q.k = k; q.on = true; return q;
    }
    if (a.move === 'along') { q = m.point((phase + t * a.speed / m.length) % 1, a.side); q.spin = t * a.speed; q.k = 0; q.on = true; return q; }
    if (a.move === 'roll') {
      // rola morro abaixo, contra os karts, de p até p - span; some no fim e volta ao topo
      w = a.span * m.length / a.speed; k = ((t / (w + 1.2) + phase) % 1) * (w + 1.2); side = a.side + Math.sin(k * 1.1 + phase * 9) * a.sway;
      q = m.point(a.p - Math.min(k, w) * a.speed / m.length, side); q.heading += Math.PI; q.spin = Math.min(k, w) * a.speed / a.r; q.k = k / w; q.on = k < w; return q;
    }
    k = ((t / a.period + phase) % 1 + 1) % 1; q = m.point(a.p, a.side); q.spin = 0; q.k = k;
    if (a.move === 'stomp') {
      // sobe devagar, espera lá em cima, treme e cai
      var up = k < .3 ? k / .3 : k < .72 ? 1 : k < .78 ? 1 - Math.pow((k - .72) / .06, 2) : 0;
      q.lift = up * 7; q.on = q.lift < 2.2; return q;
    }
    q.lift = 0; q.on = k > .62 && k < .9; return q;      // gêiser: borbulha, depois jorra
  }
  // Cada mapa traz também um "tema" para o desenho (cores do céu, chão e cenário). Mais pistas: mais entradas aqui.
  var RACES = [
    race('aurora', 'Circuito Aurora', spline([[-72, -101, 0], [0, -103, 0], [74, -101, 3.4], [130, -79, 10.2], [146, -31, 17], [118, 5, 20.4], [74, 14, 17], [50, 48, 10.2], [66, 84, 3.4], [50, 121, 1.7], [10, 127, 5.1], [-36, 106, 11.9], [-55, 65, 18.7], [-94, 38, 22.1], [-144, 31, 15.3], [-168, -14, 6.8], [-146, -72, 1.7]]), {
      boosts: [[.05, -4], [.05, 4], [.34, 0], [.58, 0], [.87, -4], [.87, 4]], pickups: [.11, .36, .64, .91],
      ramps: [[.155, 10, 11, 3], [.545, 12, 12, 3.2], [.83, 10, 11, 2.8]], shortcuts: [[.285, 28, 16], [.79, 24, 22]],
      springs: [[.7, -5], [.7, 5], [.925, 0]], coins: [[.075, 5, 5], [.19, 5, -5], [.37, -5, 5], [.47, 0, 0], [.515, -5, -5], [.6, 5, -5], [.755, -4, 4], [.89, 5, 0]],
      actors: [{ type: 'vaca', move: 'cross', p: .085, reach: 10, period: 9, r: 1.7, h: 2.4 }, { type: 'vaca', move: 'cross', p: .5, reach: 10, period: 8, phase: .4, r: 1.7, h: 2.4 }, { type: 'vaca', move: 'cross', p: .605, reach: 10, period: 10, phase: .7, r: 1.7, h: 2.4 },
        { type: 'barril', move: 'roll', p: .33, span: .13, side: 3, sway: 3, speed: 13, r: 1.4, h: 2.6 }, { type: 'barril', move: 'roll', p: .33, span: .13, side: -3, sway: 3, speed: 13, phase: .5, r: 1.4, h: 2.6 }, { type: 'trator', move: 'along', side: 4.2, speed: 9, phase: .4, r: 2.1, h: 3 }],
      theme: { sky: ['#3d8fe0', '#8fd3ff', '#ffe6b3'], horizon: '#ffe6b3', grass: ['#6cc84a', '#5db63f'], far: ['#8ed86e', '#74c055'], road: ['#5a5478', '#6b6492'], rumble: ['#ff5e5b', '#fff1c9'], line: '#fff1c9', mountains: ['#7fb6e8', '#5f95cf', '#4a7bb8'], trees: 1 },
    }),
    // Cidade à noite: quarteirões, retas longas e esquinas fechadas.
    race('neon', 'Avenida Neon', spline([[-65, -99, 0], [22, -99, 0], [105, -99, 1.6], [145, -81, 4.8], [152, -44, 9.6], [140, -11, 11.2], [105, 2, 11.2], [65, 6, 11.2], [40, 26, 8], [32, 65, 3.2], [18, 100, 1.6], [-22, 114, 3.2], [-99, 114, 11.2], [-142, 99, 12.8], [-155, 61, 9.6], [-155, 0, 1.6], [-155, -52, 0], [-135, -90, 0]]), {
      boosts: [[.05, -4], [.05, 4], [.37, 0], [.6, -4], [.6, 4], [.82, 0]], pickups: [.1, .285, .48, .78],
      ramps: [[.15, 10, 11, 3], [.645, 12, 12, 3.2], [.855, 10, 11, 2.8]], shortcuts: [[.24, 22, 22], [.71, 24, 24]],
      springs: [[.755, -5], [.755, 5]], coins: [[.07, 0, 0], [.19, -5, 5], [.315, 5, 5], [.395, -4, 4], [.46, 5, -5], [.58, -5, 5], [.69, -5, -5], [.91, -5, 0]],
      actors: [{ type: 'taxi', move: 'along', side: 4.5, speed: 13, phase: .2, r: 1.9, h: 2.4 }, { type: 'taxi', move: 'along', side: -4.5, speed: 11, phase: .45, r: 1.9, h: 2.4 }, { type: 'taxi', move: 'along', side: 4.5, speed: 13, phase: .7, r: 1.9, h: 2.4 }, { type: 'taxi', move: 'along', side: -4.5, speed: 11, phase: .9, r: 1.9, h: 2.4 },
        { type: 'prensa', move: 'stomp', p: .345, side: -5.5, period: 4.2, r: 2.3, h: 5 }, { type: 'prensa', move: 'stomp', p: .345, side: 0, period: 4.2, phase: .33, r: 2.3, h: 5 }, { type: 'prensa', move: 'stomp', p: .345, side: 5.5, period: 4.2, phase: .66, r: 2.3, h: 5 }, { type: 'prensa', move: 'stomp', p: .555, side: -3.5, period: 3.6, r: 2.3, h: 5 }, { type: 'prensa', move: 'stomp', p: .555, side: 3.5, period: 3.6, phase: .5, r: 2.3, h: 5 }],
      theme: { kind: 'neon', sky: ['#0b0f33', '#2a1d63', '#7a2f86'], horizon: '#7a2f86', grass: ['#262a55', '#20244a'], far: ['#1d2145', '#191c3c'], road: ['#2c2c44', '#34344f'], rumble: ['#ff4fa3', '#3df0e0'], line: '#ffe14d', dirt: '#4a4f86', mountains: ['#3a2f7a', '#2a2460', '#1c1a48'], trees: 1, night: 1 },
    }),
    // Neve: a mais longa, com dois cotovelos em S no meio.
    race('neve', 'Serra Gelada', spline([[-34, -94, 3.4], [61, -87, 3.4], [118, -87, 6.8], [148, -67, 11.9], [148, -37, 18.7], [118, -17, 23.8], [67, -17, 25.5], [37, -3, 23.8], [34, 23, 20.4], [61, 44, 17], [111, 47, 15.3], [138, 67, 17], [134, 98, 22.1], [101, 114, 27.2], [23, 111, 34], [-61, 98, 28.9], [-114, 67, 20.4], [-134, 14, 13.6], [-128, -50, 6.8], [-94, -84, 3.4]]), {
      boosts: [[.04, -4], [.04, 4], [.28, 0], [.6, -4], [.6, 4], [.83, 0]], pickups: [.085, .255, .43, .66, .87],
      ramps: [[.118, 10, 11, 3], [.7, 12, 12, 3.4], [.8, 10, 11, 2.8]], shortcuts: [[.2, 22, 24], [.355, 24, 22]],
      springs: [[.41, -5], [.41, 5]], coins: [[.065, 4, -4], [.145, 0, 5], [.225, -5, -5], [.315, -5, 5], [.46, 5, -5], [.535, -5, -5], [.63, 0, 0], [.76, 5, -5], [.9, -5, 0]],
      actors: [{ type: 'bola', move: 'roll', p: .275, span: .125, side: 3, sway: 3.5, speed: 14, r: 2.3, h: 4.4 }, { type: 'bola', move: 'roll', p: .275, span: .125, side: -3, sway: 3.5, speed: 14, phase: .5, r: 2.3, h: 4.4 }, { type: 'bola', move: 'roll', p: .63, span: .13, side: 0, sway: 5, speed: 15, r: 2.3, h: 4.4 },
        { type: 'pinguim', move: 'cross', p: .035, reach: 10, period: 8, r: 1.1, h: 2 }, { type: 'pinguim', move: 'cross', p: .0375, reach: 10, period: 8, phase: .08, r: 1.1, h: 2 }, { type: 'pinguim', move: 'cross', p: .745, reach: 10, period: 7, phase: .5, r: 1.1, h: 2 }, { type: 'pinguim', move: 'cross', p: .94, reach: 10, period: 9, phase: .2, r: 1.1, h: 2 }],
      theme: { kind: 'neve', sky: ['#5f8fc9', '#b9dcf5', '#f3f8ff'], horizon: '#f3f8ff', grass: ['#f4f8fd', '#e4edf7'], far: ['#e9f1fa', '#dbe7f3'], road: ['#5f7391', '#6b80a0'], rumble: ['#3db4f2', '#ffffff'], line: '#eaf6ff', dirt: '#bcd3ea', mountains: ['#c9dcf0', '#a3bfdf', '#7fa0c8'], trees: 1 },
    }),
    // Praia: rápida e larga nas curvas; do lado de fora, o mar.
    race('praia', 'Praia do Turbo', spline([[-64, -102, 3.2], [32, -94, 3.2], [110, -106, 4.8], [170, -64, 8], [170, 9, 4.8], [124, 55, 3.2], [55, 46, 9.6], [9, 64, 14.4], [-21, 102, 12.8], [-81, 124, 6.4], [-140, 102, 3.2], [-170, 42, 3.2], [-166, -25, 6.4], [-131, -81, 4.8]]), {
      boosts: [[.04, -4], [.04, 4], [.31, 0], [.62, 0], [.8, -4], [.8, 4]], pickups: [.09, .27, .5, .7, .9],
      ramps: [[.13, 10, 11, 3], [.465, 12, 12, 3], [.86, 10, 11, 3]], shortcuts: [[.18, 24, 24], [.41, 24, 24]],
      springs: [[.665, -5], [.665, 5]], coins: [[.065, 0, 0], [.16, 5, -5], [.24, -5, 5], [.33, 5, 5], [.44, -4, 4], [.53, 5, 0], [.58, -5, -5], [.77, 5, -5], [.92, -5, 0]],
      actors: [{ type: 'siri', move: 'cross', p: .075, reach: 9, period: 6, r: 1.4, h: 1.6 }, { type: 'siri', move: 'cross', p: .23, reach: 9, period: 6.5, phase: .3, r: 1.4, h: 1.6 }, { type: 'siri', move: 'cross', p: .385, reach: 9, period: 5.5, phase: .6, r: 1.4, h: 1.6 }, { type: 'siri', move: 'cross', p: .595, reach: 9, period: 6, phase: .8, r: 1.4, h: 1.6 },
        { type: 'geiser', move: 'burst', p: .355, side: -4, period: 4.5, r: 1.8, h: 9 }, { type: 'geiser', move: 'burst', p: .355, side: 4, period: 4.5, phase: .5, r: 1.8, h: 9 }, { type: 'geiser', move: 'burst', p: .745, side: 0, period: 4, r: 1.8, h: 9 }, { type: 'geiser', move: 'burst', p: .945, side: -5, period: 4, phase: .3, r: 1.8, h: 9 }, { type: 'geiser', move: 'burst', p: .945, side: 5, period: 4, phase: .8, r: 1.8, h: 9 }],
      theme: { kind: 'praia', sky: ['#1fa3e0', '#7fe0f0', '#fff3c4'], horizon: '#fff3c4', grass: ['#f7dc8f', '#f0d07c'], far: ['#38c3dc', '#2fb4d0'], road: ['#8a6f5c', '#957a66'], rumble: ['#ff8a3d', '#ffffff'], line: '#fff6dc', dirt: '#e0b45e', mountains: ['#6fd0c0', '#4cb3a8', '#2f978f'], trees: 1, sea: 1 },
    }),
  ];
  var forte = {
    id: 'forte', mode: 'battle', name: 'Forte Prisma', track: [], width: 110,
    spawns: [{ x: -32, z: -32, y: 0, heading: .8 }, { x: 32, z: 32, y: 0, heading: 3.9 }, { x: 32, z: -32, y: 0, heading: -.8 }, { x: -32, z: 32, y: 0, heading: 2.4 }, { x: -46, z: 0, y: 0, heading: 1.57 }, { x: 46, z: 0, y: 0, heading: -1.57 }, { x: 14, z: -44, y: 0, heading: 0 }, { x: -14, z: 46, y: 0, heading: 3.14 }],
    boosts: [{ x: 0, z: 32, y: 0 }, { x: 0, z: -32, y: 0 }],
    pickups: [{ x: 0, z: 0, y: 0 }, { x: -25, z: 0, y: 0 }, { x: 25, z: 0, y: 0 }, { x: 0, z: 40, y: 0 }, { x: 0, z: -40, y: 0 }, { x: 0, z: 16, y: 4 }],
    ramps: [{ x: -24, z: 16, y: 0, width: 12, length: 16, height: 4, heading: Math.PI / 2 }, { x: 24, z: 16, y: 0, width: 12, length: 16, height: 4, heading: -Math.PI / 2 }, { x: 0, z: -16, y: 0, width: 12, length: 12, height: 3, heading: 0 }],
    platforms: [{ x: 0, z: 16, y: 4, width: 32, depth: 12 }],
    barriers: [{ x: -55, z: 0, width: 2, depth: 110, height: 4 }, { x: 55, z: 0, width: 2, depth: 110, height: 4 }, { x: 0, z: -55, width: 110, depth: 2, height: 4 }, { x: 0, z: 55, width: 110, depth: 2, height: 4 }],
    hazards: [{ x: -37, z: 20, radius: 6 }, { x: 37, z: -20, radius: 6 }],
    shortcuts: [],
    springs: [{ x: -40, z: -22, y: 0 }, { x: 40, z: 22, y: 0 }], coins: [],
    actors: [{ type: 'bola-espinho', move: 'cross', x: 0, z: 27, heading: Math.PI / 2, reach: 30, period: 9, r: 1.7, h: 3.2 }, { type: 'bola-espinho', move: 'cross', x: 0, z: -27, heading: Math.PI / 2, reach: 30, period: 9, phase: .5, r: 1.7, h: 3.2 }],
    theme: { sky: ['#2b2a6e', '#7b5cd6', '#ffb27a'], horizon: '#ffb27a', grass: ['#5fbf63', '#52ad57'], far: ['#7fcf88', '#6fbf78'], road: ['#8d84b8', '#978ec3'], rumble: ['#7c5cff', '#fff1c9'], line: '#fff1c9', mountains: ['#9a86d8', '#7b66c2', '#5d4aa6'], trees: 1 },
  };
  // Arena menor: um poço de lava no meio, com uma ponte por cima, e quatro muros para se esconder.
  var caldeira = {
    id: 'caldeira', mode: 'battle', name: 'Caldeira', track: [], width: 100,
    spawns: [{ x: -38, z: -38, y: 0, heading: .8 }, { x: 38, z: 38, y: 0, heading: 3.9 }, { x: 38, z: -38, y: 0, heading: -.8 }, { x: -38, z: 38, y: 0, heading: 2.4 }, { x: -44, z: 12, y: 0, heading: 3.14 }, { x: 44, z: -12, y: 0, heading: 0 }, { x: 10, z: 44, y: 0, heading: 1.57 }, { x: -10, z: -44, y: 0, heading: -1.57 }],
    boosts: [{ x: -40, z: 0, y: 0 }, { x: 40, z: 0, y: 0 }, { x: 0, z: 42, y: 0 }, { x: 0, z: -42, y: 0 }],
    pickups: [{ x: 0, z: 0, y: 4 }, { x: -22, z: 0, y: 0 }, { x: 22, z: 0, y: 0 }, { x: -20, z: 36, y: 0 }, { x: 20, z: -36, y: 0 }, { x: 20, z: 36, y: 0 }, { x: -20, z: -36, y: 0 }],
    ramps: [{ x: 0, z: -20, y: 0, width: 10, length: 14, height: 4, heading: 0 }, { x: 0, z: 20, y: 0, width: 10, length: 14, height: 4, heading: Math.PI }],
    platforms: [{ x: 0, z: 0, y: 4, width: 10, depth: 26 }],
    barriers: [{ x: -50, z: 0, width: 2, depth: 100, height: 4 }, { x: 50, z: 0, width: 2, depth: 100, height: 4 }, { x: 0, z: -50, width: 100, depth: 2, height: 4 }, { x: 0, z: 50, width: 100, depth: 2, height: 4 },
      { x: -28, z: 20, width: 14, depth: 3, height: 3 }, { x: 28, z: -20, width: 14, depth: 3, height: 3 }, { x: 28, z: 20, width: 3, depth: 14, height: 3 }, { x: -28, z: -20, width: 3, depth: 14, height: 3 }],
    hazards: [{ x: -7, z: 0, radius: 7 }, { x: 7, z: 0, radius: 7 }],
    shortcuts: [],
    springs: [{ x: -12, z: 32, y: 0 }, { x: 12, z: -32, y: 0 }], coins: [],
    actors: [{ type: 'bola-fogo', move: 'cross', x: -17, z: 0, heading: 0, reach: 32, period: 7, r: 1.6, h: 3 }, { type: 'bola-fogo', move: 'cross', x: 17, z: 0, heading: 0, reach: 32, period: 7, phase: .5, r: 1.6, h: 3 }],
    theme: { kind: 'lava', wall: ['#8d6a72', '#5f434f'], sky: ['#2a0d1e', '#8a2430', '#ff9a4a'], horizon: '#ff9a4a', grass: ['#5a4048', '#513840'], far: ['#6e4a4c', '#624043'], road: ['#c98f6a', '#d29a75'], rumble: ['#f0443a', '#ffce1f'], line: '#fff1c9', mountains: ['#7a3038', '#5a2230', '#3d1826'], trees: 1, night: 1 },
  };
  var BATTLES = [forte, caldeira];
  // Aceita o id de um mapa ou só o modo ('race' e 'battle' são os mapas de sempre).
  function map(id) {
    var i;
    for (i = 0; i < RACES.length; i++) if (RACES[i].id === id) return RACES[i];
    for (i = 0; i < BATTLES.length; i++) if (BATTLES[i].id === id) return BATTLES[i];
    return id === 'battle' ? forte : RACES[0];
  }
  function ground(x, z, id, currentY) {
    if (currentY === undefined) currentY = Infinity;
    var m = map(id), y = m.nearest ? m.nearest(x, z).y : 0, i;
    for (i = 0; i < m.platforms.length; i++) { var p = m.platforms[i]; if (Math.abs(x - p.x) <= p.width / 2 && Math.abs(z - p.z) <= p.depth / 2 && currentY >= p.y - .6) y = Math.max(y, p.y); }
    for (i = 0; i < m.ramps.length; i++) {
      var r = m.ramps[i], dx = x - r.x, dz = z - r.z, along = dx * Math.sin(r.heading) + dz * Math.cos(r.heading), side = dx * Math.cos(r.heading) - dz * Math.sin(r.heading);
      if (Math.abs(side) < r.width / 2 && Math.abs(along) <= r.length / 2) { var ry = r.y + (along / r.length + .5) * r.height; if (currentY >= ry - .8) y = Math.max(y, ry); }
    }
    return y;
  }
  // Rampa é sólida por baixo: quem bate no lado ou no fundo dela leva o quanto sair e para onde. Em cima dela, null.
  function rampWall(m, x, z, y, gap) {
    for (var i = 0; i < m.ramps.length; i++) {
      var r = m.ramps[i], s = Math.sin(r.heading), c = Math.cos(r.heading), dx = x - r.x, dz = z - r.z, along = dx * s + dz * c, side = dx * c - dz * s;
      var back = r.length / 2 + gap - along, flank = r.width / 2 + gap - Math.abs(side);
      if (back <= 0 || flank <= 0 || along < -r.length / 2 || y + .5 >= r.y + Math.min(1, along / r.length + .5) * r.height - .8) continue;
      if (back < flank) return { x: s, z: c, push: back };
      var w = side < 0 ? -1 : 1; return { x: c * w, z: -s * w, push: flank };
    }
    return null;
  }
  return { rampWall: rampWall, TRACK: RACES[0].track, ROAD_WIDTH: ROAD_WIDTH, RACES: RACES, BATTLES: BATTLES, map: map, actorAt: actorAt, nearest: RACES[0].nearest, ground: ground, point: RACES[0].point };
});
