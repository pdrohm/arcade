'use strict';
// Tênis na TV: câmera atrás da quadra de perto. Só desenho; as regras ficam em ./sim.js.
(function () {
  var COL = { dura: ['#2f7fd1', '#1d5fa8', '#8fd3ff'], saibro: ['#d9703a', '#b4552a', '#ffd9a8'], grama: ['#3fae5a', '#2f8f49', '#a8e6ff'], parede: ['#7c6bd6', '#5b4bb0', '#ffd0e6'] };
  function court(K, S) {
    var c = COL[S.lv] || COL.dura, W = S.W, w = 0.09, L = '#fff', i, x;
    K.sky(c[2], '#fff'); K.ground(K.three ? '#4fa564' : c[1]);
    // arquibancada do fundo
    for (i = 0; i < 3; i++) K.box(0, i * 0.9, 19 + i * 1.6, 44, 0.9, 1.6, i % 2 ? '#3a3a55' : '#2b2b45', { stroke: null, top: '#4a4a68' });
    if (K.three) {
      K.crowd({ n: 24, rows: 3, x0: -20.5, x1: 21, z0: 18.8, bz: 1.6, y: 0.9, up: 0.9, jump: S.st === 'dead' ? 0.5 : 0.07 });
      for (i = -1; i < 2; i += 2) { K.box(i * (W + 6.2), 0, 2, 2.4, 1, 26, '#3a3a55', { top: '#4a4a68' }); K.crowd({ n: 15, rows: 1, x0: i * (W + 6.2), x1: i * (W + 6.2), z0: -9, z1: 15, y: 1, jump: S.st === 'dead' ? 0.5 : 0.07, seed: i + 3 }); K.cloud(i * 26, 15, 60, 2.2); K.tree(i * 25, 0, 27, 2.6); K.tree(i * 31, 0, 24, 2.2, '#3fae5a'); }
      K.box(0, 0, 17.6, 2 * W + 7, 1.15, 0.3, c[0], { top: '#fff' });
    } else for (i = 0; i < 66; i++) { x = -20 + (i % 22) * 1.9 + (i * 7 % 5) * 0.12; var row = Math.floor(i / 22), q = K.p(x, 1.35 + row * 0.9 + Math.abs(Math.sin(K.time * (S.st === 'dead' ? 9 : 1.6) + i)) * (S.st === 'dead' ? 0.35 : 0.05), 19 + row * 1.6 - 0.5); K.ctx.fillStyle = ['#ffce1f', '#f0443a', '#35d07f', '#3db4f2', '#ff7ab8', '#fff'][i * 5 % 6]; K.ctx.beginPath(); K.ctx.arc(q.x, q.y, 0.33 * q.s, 0, 6.3); K.ctx.fill(); }
    K.floor(-W - 3, -16, W + 3, 16, c[1]); K.floor(-W, -11.9, W, S.wall ? 6 : 11.9, c[0]);
    K.floor(-W, -11.9 - w, W, -11.9 + w, L); K.floor(-W - w, -11.9, -W + w, S.wall ? 6 : 11.9, L); K.floor(W - w, -11.9, W + w, S.wall ? 6 : 11.9, L);
    if (S.wall) return;
    K.floor(-W, 11.9 - w, W, 11.9 + w, L); K.floor(-W, 6.4 - w, W, 6.4 + w, L); K.floor(-W, -6.4 - w, W, -6.4 + w, L); K.floor(-w, -6.4, w, 6.4, L);
  }
  function net(K, S) {
    var W = S.W + 0.9, i; K.poly([[-W, 0, 0], [W, 0, 0], [W, 0.95, 0], [-W, 0.95, 0]], 'rgba(15,15,20,.28)');
    for (i = -W; i <= W + 0.01; i += W / 14) K.line([i, 0, 0], [i, 0.95, 0], 'rgba(255,255,255,.4)', 0.02);
    for (i = 0.25; i < 0.9; i += 0.23) K.line([-W, i, 0], [W, i, 0], 'rgba(255,255,255,.4)', 0.02);
    K.line([-W, 0.95, 0], [W, 0.95, 0], '#0f0f14', 0.13); K.line([-W, 0.95, 0], [W, 0.95, 0], '#fff', 0.08);
    K.cyl(-W, 0, 0, 0.07, 1.05, '#ffce1f'); K.cyl(W, 0, 0, 0.07, 1.05, '#ffce1f');
  }
  function wall(K) {
    var i; K.box(0, 0, 6.3, 13, 4.2, 0.5, '#e4704f', { top: '#f1f0ea' });
    for (i = 1; i < 6; i++) K.line([-6.5, i * 0.7, 6.04], [6.5, i * 0.7, 6.04], 'rgba(15,15,20,.25)', 0.04);
    K.line([-6.5, 0.95, 6.03], [6.5, 0.95, 6.03], '#fff', 0.09); K.disc(0, 2.1, 6.02, 0.8, '#fff', '#0f0f14', 'z'); K.disc(0, 2.1, 6.01, 0.42, '#ffce1f', '#0f0f14', 'z');
  }
  function man(K, S, p) {
    var t = 1 - p.sw, hot = S.hit === p.id && S.st === 'rally', a = p.sw > 0 ? (p.dir > 0 ? -70 + t * 230 : 70 - t * 230) : 48, back = !p.side;
    if (S.st === 'serve' && S.server === p.id) a = S.toss ? 200 : 60;
    if (p.sw > 0 && p.dir < 0) a = 110 - t * 200;
    if (hot) K.disc(p.x, 0.01, p.z, 0.75 + Math.sin(K.time * 12) * 0.06, null, K.color(p.id), 'y', K.p(p.x, 0, p.z).s * 0.09);
    K.person(p.id, p.x, 0, p.z, { back: back, arm: a, arm2: S.st === 'serve' && S.server === p.id && !S.toss ? -50 : -35, item: 'racket', step: p.mv ? p.run : 0, lean: p.mv ? 6 : 0, crouch: 0.3, alpha: p.out ? 0.5 : 1, h: 1.9 });
  }
  var game = {
    title: 'Tênis', color: '#35d07f', bg: '#1d5fa8', lerp: ['x', 'y', 'z', 'sw', 'run'], snap: 5,
    camera: function (K, S) { var b = S.ball, far = S.wall; return { id: S.wall ? 'w' : 'c', x: b.x * 0.18, y: far ? 3.6 : 5.6, z: far ? -18 : -20.5, tx: b.x * 0.22, ty: far ? 1.2 : 0.2, tz: far ? 0 : -1.5, fov: 42, ease: 3 }; },
    draw: function (K, S) {
      var b = S.ball, i;
      court(K, S);
      if (S.wall) K.put(0, 0, 6.3, function () { wall(K); }); else K.put(0, 0, 0, function () { net(K, S); });
      for (i = 0; i < S.ps.length; i++) (function (p) { K.put(p.x, 0, p.z, function () { man(K, S, p); }); })(S.ps[i]);
      if (b.on) {
        K.shade(b.x, b.z, 0.22, 0.4);
        K.put(b.x, b.y, b.z - 0.3, function () { K.trail('b', b.x, b.y, b.z, '#eaff5c', 0.2); K.ball(b.x, b.y, b.z, 0.16, '#d8f53a'); });
      }
    },
    over: function (K, S) { if (S.rally > 3 && S.st === 'rally') K.tag(S.rally + ' trocas', K.W / 2, K.H * 0.95, K.H * 0.034, '#ffce1f'); },
    fx: function (K, f) {
      if (f.k === 'hit') { K.sfx('hit'); K.burst(f.x, f.y, f.z, '#fff', 8, 3, 0.3, 0.12, 2); if (f.good > 0.8) K.float(f.x, f.y + 1.4, f.z, 'PERFEITO!', '#ffce1f'); if (f.p > 0.75) K.shake(8); }
      else if (f.k === 'bounce') { K.sfx('bump'); K.ring(f.x, 0.02, f.z, '#fff', 0.7); }
      else if (f.k === 'wall') { K.sfx('bump'); K.burst(f.x, f.y, f.z - 0.2, '#ffd9a8', 8, 2, 0.4, 0.12, 2); }
      else if (f.k === 'net') K.sfx('out'); else if (f.k === 'toss') K.sfx('jump'); else if (f.k === 'miss') K.sfx('throw');
    },
    hud: function (slot, S) { return { text: S.txt[slot], out: S.ps[slot] && S.ps[slot].out }; },
  };
  if (window.MotionTV) window.MotionTV.register('tenis', game);
  else { var s = document.getElementById('js-MotionTV'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionTV'; s.src = '/shared/motion/tv.js'; document.head.appendChild(s); } s.addEventListener('load', function () { window.MotionTV.register('tenis', game); }); }
})();
