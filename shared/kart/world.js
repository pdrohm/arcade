// Dados do mundo do KART: pista, arena, rampas, muros e a geometria que colisão e desenho compartilham.
// Roda no servidor (Node) e na TV — inclusive a TV antiga (Chrome 47), por isso fica em ES5.
(function (root, factory) { var api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KartWorld = api; })(typeof window !== 'undefined' ? window : global, function () {
  'use strict';
  var ROAD_WIDTH = 16;
  var TAU = Math.PI * 2;
  // Uma pista = uma curva fechada center(p), p de 0 a 1. Daqui saem os 96 pontos, o ponto mais perto e o ponto a p.
  function makeTrack(center, eps) {
    var pts = [], i;
    for (i = 0; i < 96; i++) pts.push(center(i / 96));
    function nearest(x, z) {
      var best = { distance: Infinity };
      for (var i = 0; i < 96; i++) {
        var a = pts[i], b = pts[(i + 1) % 96], dx = b.x - a.x, dz = b.z - a.z;
        var t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
        var px = a.x + dx * t, pz = a.z + dz * t, distance = Math.hypot(x - px, z - pz);
        if (distance < best.distance) best = { x: px, z: pz, y: a.y + (b.y - a.y) * t, distance: distance, progress: (i + t) / 96 % 1, heading: Math.atan2(dx, dz), index: i };
      }
      return best;
    }
    function point(p, offset) {
      offset = offset || 0;
      var q = center(p), before = center(p - eps), after = center(p + eps), heading = Math.atan2(after.x - before.x, after.z - before.z);
      return { x: q.x + Math.cos(heading) * offset, z: q.z - Math.sin(heading) * offset, y: q.y, heading: heading };
    }
    return { points: pts, nearest: nearest, point: point };
  }
  // Curva fechada que passa pelos pontos [x,z] (Catmull-Rom), com p medido em distância percorrida.
  // A altura depende só do lugar: trechos vizinhos ficam no mesmo nível e o chão não rasga.
  function spline(list, height) {
    var n = list.length, raw = [], len = [0], i, j, STEPS = 48;
    function cr(a, b, c, d, t) { return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
    for (i = 0; i < n; i++) for (j = 0; j < STEPS; j++) {
      var a = list[(i + n - 1) % n], b = list[i], c = list[(i + 1) % n], d = list[(i + 2) % n], t = j / STEPS;
      raw.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]);
    }
    for (i = 0; i < raw.length; i++) { var e = raw[i], f = raw[(i + 1) % raw.length]; len.push(len[i] + Math.hypot(f[0] - e[0], f[1] - e[1])); }
    var total = len[raw.length];
    return function (p) {
      p = (p % 1 + 1) % 1; var want = p * total, lo = 0, hi = raw.length;
      while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (len[mid] <= want) lo = mid; else hi = mid; }
      var k = (want - len[lo]) / (len[lo + 1] - len[lo] || 1), u = raw[lo], v = raw[(lo + 1) % raw.length], x = u[0] + (v[0] - u[0]) * k, z = u[1] + (v[1] - u[1]) * k;
      return { x: x, z: z, y: height(x, z) };
    };
  }
  // Harmônicos suaves criam retas, curvas em S e raios diferentes sem produzir cruzamentos.
  var aurora = makeTrack(function (p) {
    var a = p * TAU;
    return { x: Math.sin(a) * 70 + Math.sin(a * 2) * 10, z: Math.cos(a) * 45 + Math.cos(a * 3) * 5, y: 1.7 * (1 - Math.cos(a)) + .55 * (1 - Math.cos(a * 2 + .6)) };
  }, .001);
  // Peças de uma pista de corrida, postas por p. O atalho cai sempre do lado de dentro da curva.
  function race(id, name, track, o) {
    var i, q, out = {
      id: id, mode: 'race', name: name, track: track.points, width: ROAD_WIDTH, nearest: track.nearest, point: track.point,
      spawns: [track.point(.012, -3), track.point(.012, 3), track.point(.001, -3), track.point(.001, 3)],
      boosts: [], pickups: [], ramps: [], barriers: [], hazards: [], platforms: [], shortcuts: [], theme: o.theme,
    };
    for (i = 0; i < o.boosts.length; i++) out.boosts.push(track.point(o.boosts[i][0], o.boosts[i][1]));
    for (i = 0; i < o.pickups.length; i++) { out.pickups.push(track.point(o.pickups[i], -3)); out.pickups.push(track.point(o.pickups[i], 3)); }
    for (i = 0; i < o.ramps.length; i++) { var r = o.ramps[i]; q = track.point(r[0]); out.ramps.push({ x: q.x, z: q.z, y: q.y, heading: q.heading, width: r[1], length: r[2], height: r[3] }); }
    for (i = 0; i < o.shortcuts.length; i++) {
      var s = o.shortcuts[i], turn = track.point(s[0] + .02).heading - track.point(s[0] - .02).heading;
      q = track.point(s[0], (Math.sin(turn) < 0 ? -1 : 1) * 10); out.shortcuts.push({ x: q.x, z: q.z, y: q.y, width: s[1], depth: s[2] });
    }
    return out;
  }
  // Cada mapa traz também um "tema" para o desenho (cores do céu, chão e cenário). Mais pistas: mais entradas aqui.
  var RACES = [
    race('aurora', 'Circuito Aurora', aurora, {
      boosts: [[.15, -3], [.15, 3], [.45, 0], [.73, -3], [.73, 3]], pickups: [.07, .29, .55, .84],
      ramps: [[.18, 8, 8, 2.2], [.51, 11, 10, 2.8], [.77, 8, 8, 2.2]], shortcuts: [[.24, 20, 9], [.68, 22, 9]],
      theme: { sky: ['#3d8fe0', '#8fd3ff', '#ffe6b3'], horizon: '#ffe6b3', grass: ['#6cc84a', '#5db63f'], far: ['#8ed86e', '#74c055'], road: ['#5a5478', '#6b6492'], rumble: ['#ff5e5b', '#fff1c9'], line: '#fff1c9', mountains: ['#7fb6e8', '#5f95cf', '#4a7bb8'], trees: 1 },
    }),
    // Cidade à noite: quarteirões, retas longas e esquinas fechadas.
    race('neon', 'Avenida Neon', makeTrack(spline([[-30, -45], [10, -45], [48, -45], [66, -37], [70, -20], [64, -5], [48, 1], [30, 3], [18, 12], [15, 30], [8, 46], [-10, 52], [-45, 52], [-65, 45], [-71, 28], [-71, 0], [-71, -24], [-62, -41]], function (x) { return 1.2 + Math.sin(x / 34) * 1.2; }), .004), {
      boosts: [[.09, -3], [.09, 3], [.43, 0], [.58, -3], [.58, 3], [.79, 0]], pickups: [.06, .36, .66, .87],
      ramps: [[.13, 8, 8, 2.4], [.62, 11, 9, 2.6], [.83, 8, 8, 2.2]], shortcuts: [[.24, 14, 14], [.52, 15, 15]],
      theme: { kind: 'neon', sky: ['#0b0f33', '#2a1d63', '#7a2f86'], horizon: '#7a2f86', grass: ['#262a55', '#20244a'], far: ['#1d2145', '#191c3c'], road: ['#2c2c44', '#34344f'], rumble: ['#ff4fa3', '#3df0e0'], line: '#ffe14d', dirt: '#4a4f86', mountains: ['#3a2f7a', '#2a2460', '#1c1a48'], trees: 1, night: 1 },
    }),
    // Neve: a mais longa, com dois cotovelos em S no meio.
    race('neve', 'Serra Gelada', makeTrack(spline([[-20, -56], [36, -52], [70, -52], [88, -40], [88, -22], [70, -10], [40, -10], [22, -2], [20, 14], [36, 26], [66, 28], [82, 40], [80, 58], [60, 68], [14, 66], [-36, 58], [-68, 40], [-80, 8], [-76, -30], [-56, -50]], function (x, z) { return 3 + Math.sin(x / 40) * 1.6 + Math.cos(z / 36) * 1.4; }), .004), {
      boosts: [[.07, -3], [.07, 3], [.43, 0], [.6, -3], [.6, 3], [.8, 0]], pickups: [.045, .29, .56, .74],
      ramps: [[.1, 8, 8, 2.4], [.64, 11, 10, 3], [.84, 8, 8, 2.2]], shortcuts: [[.2, 14, 16], [.36, 16, 14]],
      theme: { kind: 'neve', sky: ['#5f8fc9', '#b9dcf5', '#f3f8ff'], horizon: '#f3f8ff', grass: ['#f4f8fd', '#e4edf7'], far: ['#e9f1fa', '#dbe7f3'], road: ['#5f7391', '#6b80a0'], rumble: ['#3db4f2', '#ffffff'], line: '#eaf6ff', dirt: '#bcd3ea', mountains: ['#c9dcf0', '#a3bfdf', '#7fa0c8'], trees: 1 },
    }),
    // Praia: rápida e larga nas curvas; do lado de fora, o mar.
    race('praia', 'Praia do Turbo', makeTrack(spline([[-30, -48], [15, -44], [52, -50], [80, -30], [80, 4], [58, 26], [26, 22], [4, 30], [-10, 48], [-38, 58], [-66, 48], [-80, 20], [-78, -12], [-62, -38]], function (x, z) { return .9 + Math.sin((x + z) / 42) * .8; }), .004), {
      boosts: [[.1, -3], [.1, 3], [.32, 0], [.6, 0], [.73, -3], [.73, 3]], pickups: [.07, .25, .54, .84],
      ramps: [[.135, 8, 8, 2.4], [.45, 11, 9, 2.4], [.77, 8, 8, 2.4]], shortcuts: [[.19, 16, 16], [.41, 16, 15]],
      theme: { kind: 'praia', sky: ['#1fa3e0', '#7fe0f0', '#fff3c4'], horizon: '#fff3c4', grass: ['#f7dc8f', '#f0d07c'], far: ['#38c3dc', '#2fb4d0'], road: ['#8a6f5c', '#957a66'], rumble: ['#ff8a3d', '#ffffff'], line: '#fff6dc', dirt: '#e0b45e', mountains: ['#6fd0c0', '#4cb3a8', '#2f978f'], trees: 1, sea: 1 },
    }),
  ];
  var forte = {
    id: 'forte', mode: 'battle', name: 'Forte Prisma', track: [], width: 110,
    spawns: [{ x: -32, z: -32, y: 0, heading: .8 }, { x: 32, z: 32, y: 0, heading: 3.9 }, { x: 32, z: -32, y: 0, heading: -.8 }, { x: -32, z: 32, y: 0, heading: 2.4 }],
    boosts: [{ x: 0, z: 32, y: 0 }, { x: 0, z: -32, y: 0 }],
    pickups: [{ x: 0, z: 0, y: 0 }, { x: -25, z: 0, y: 0 }, { x: 25, z: 0, y: 0 }, { x: 0, z: 40, y: 0 }, { x: 0, z: -40, y: 0 }, { x: 0, z: 16, y: 4 }],
    ramps: [{ x: -24, z: 16, y: 0, width: 12, length: 16, height: 4, heading: Math.PI / 2 }, { x: 24, z: 16, y: 0, width: 12, length: 16, height: 4, heading: -Math.PI / 2 }, { x: 0, z: -16, y: 0, width: 12, length: 12, height: 3, heading: 0 }],
    platforms: [{ x: 0, z: 16, y: 4, width: 32, depth: 12 }],
    barriers: [{ x: -55, z: 0, width: 2, depth: 110, height: 4 }, { x: 55, z: 0, width: 2, depth: 110, height: 4 }, { x: 0, z: -55, width: 110, depth: 2, height: 4 }, { x: 0, z: 55, width: 110, depth: 2, height: 4 }],
    hazards: [{ x: -37, z: 20, radius: 6 }, { x: 37, z: -20, radius: 6 }],
    shortcuts: [],
    theme: { sky: ['#2b2a6e', '#7b5cd6', '#ffb27a'], horizon: '#ffb27a', grass: ['#5fbf63', '#52ad57'], far: ['#7fcf88', '#6fbf78'], road: ['#8d84b8', '#978ec3'], rumble: ['#7c5cff', '#fff1c9'], line: '#fff1c9', mountains: ['#9a86d8', '#7b66c2', '#5d4aa6'], trees: 1 },
  };
  // Arena menor: um poço de lava no meio, com uma ponte por cima, e quatro muros para se esconder.
  var caldeira = {
    id: 'caldeira', mode: 'battle', name: 'Caldeira', track: [], width: 100,
    spawns: [{ x: -38, z: -38, y: 0, heading: .8 }, { x: 38, z: 38, y: 0, heading: 3.9 }, { x: 38, z: -38, y: 0, heading: -.8 }, { x: -38, z: 38, y: 0, heading: 2.4 }],
    boosts: [{ x: -40, z: 0, y: 0 }, { x: 40, z: 0, y: 0 }, { x: 0, z: 42, y: 0 }, { x: 0, z: -42, y: 0 }],
    pickups: [{ x: 0, z: 0, y: 4 }, { x: -22, z: 0, y: 0 }, { x: 22, z: 0, y: 0 }, { x: -20, z: 36, y: 0 }, { x: 20, z: -36, y: 0 }, { x: 20, z: 36, y: 0 }, { x: -20, z: -36, y: 0 }],
    ramps: [{ x: 0, z: -20, y: 0, width: 10, length: 14, height: 4, heading: 0 }, { x: 0, z: 20, y: 0, width: 10, length: 14, height: 4, heading: Math.PI }],
    platforms: [{ x: 0, z: 0, y: 4, width: 10, depth: 26 }],
    barriers: [{ x: -50, z: 0, width: 2, depth: 100, height: 4 }, { x: 50, z: 0, width: 2, depth: 100, height: 4 }, { x: 0, z: -50, width: 100, depth: 2, height: 4 }, { x: 0, z: 50, width: 100, depth: 2, height: 4 },
      { x: -28, z: 20, width: 14, depth: 3, height: 3 }, { x: 28, z: -20, width: 14, depth: 3, height: 3 }, { x: 28, z: 20, width: 3, depth: 14, height: 3 }, { x: -28, z: -20, width: 3, depth: 14, height: 3 }],
    hazards: [{ x: -7, z: 0, radius: 7 }, { x: 7, z: 0, radius: 7 }],
    shortcuts: [],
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
  return { TRACK: aurora.points, ROAD_WIDTH: ROAD_WIDTH, RACES: RACES, BATTLES: BATTLES, map: map, nearest: aurora.nearest, ground: ground, point: aurora.point };
});
