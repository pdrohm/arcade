// O celular vira o objeto do jogo: arco, taco, vara, luvas… Desenho em canvas dentro do controle (shared/motion/phone.js).
// Celular moderno: fica fora do test/tv-compat.js (a TV não carrega este arquivo).
//
//   MotionProps.make(id) → cena { draw(g, s), practice, demo }   uma por jogo em SCENES; jogo sem cena usa a genérica
//   draw(g, s): g = contexto 2D já em pixels da tela; s = o que está acontecendo agora:
//     w h      tamanho da área;  top = onde acaba o texto (o desenho começa daí);  u = escala (1 num celular comum);  t dt = tempo
//     touch hold drag pull ax ay yaw pitch roll spd   iguais aos inputs do motor (engine.js)
//     finger   null ou { x, y, trail: [{x,y,a}] } em pixels;  aiming = o dedo está na mirinha de cima
//     shot     null ou { p, x, y, tw, n, age } último golpe;  loose = null ou { p, age } última flecha solta
//     press    segundos desde o último toque;  ev = null ou { k, age } última resposta do jogo (hit, good, bad…)
//     btn bar prop   o que o jogo mandou em private();  pc = cor da pessoa;  o = memória da cena entre quadros
//   practice(touch): controle de mentira para treinar enquanto a turma não toca em PRONTO (nada vai para o jogo)
//   demo(t, s): mexe em s para mostrar sozinho como se joga, antes do PRONTO
'use strict';
window.MotionProps = (() => {
  const INK = '#0f0f14', PAPER = '#fff', YEL = '#ffce1f', GRN = '#35d07f', RED = '#f0443a', BLU = '#3db4f2', ORG = '#ff8a3d', WOOD = '#c98a4b', DARK = '#8a5a2b', SKIN = '#f1f0ea';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3), D = Math.PI / 180;
  // valor que persegue o alvo sem pulos
  const go = (o, k, to, dt, sp) => { if (o[k] === undefined) o[k] = to; return (o[k] += (to - o[k]) * Math.min(1, dt * (sp || 14))); };
  // ida e volta de um golpe: 0 → 1 → 0
  const hump = (age, up, down) => (age < up ? ease(age / up) : age < up + down ? 1 - ease((age - up) / down) : 0);

  // ---------- traços ----------
  function shape(g, fill, lw, fn) { g.beginPath(); fn(g); g.lineJoin = g.lineCap = 'round'; if (fill) { g.fillStyle = fill; g.fill(); } if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
  const disc = (g, x, y, r, fill, lw) => shape(g, fill, lw, () => g.arc(x, y, Math.max(.1, r), 0, TAU));
  const oval = (g, x, y, a, b, rot, fill, lw) => shape(g, fill, lw, () => g.ellipse(x, y, Math.max(.1, a), Math.max(.1, b), rot || 0, 0, TAU));
  const poly = (g, pts, fill, lw) => shape(g, fill, lw, () => { pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); });
  const box = (g, x, y, w, h, r, fill, lw) => shape(g, fill, lw, () => { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); });
  // traço grosso com contorno preto (madeira, corda, cano…)
  function rope(g, w, col, fn, edge) {
    g.lineJoin = g.lineCap = 'round'; g.beginPath(); fn(g); g.lineWidth = w + (edge === undefined ? 8 : edge); g.strokeStyle = INK; g.stroke(); g.lineWidth = w; g.strokeStyle = col; g.stroke();
  }
  function word(g, str, x, y, size, fill, edge) {
    g.font = `900 ${size}px Archivo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (edge) { g.lineJoin = 'round'; g.lineWidth = edge; g.strokeStyle = INK; g.strokeText(str, x, y); } g.fillStyle = fill || INK; g.fillText(str, x, y);
  }
  const at = (g, x, y, rot, sc, fn) => { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sc && sc !== 1) g.scale(sc, sc); fn(g); g.restore(); };
  // setas que correm para o lado do movimento (rot 0 = para baixo)
  function chevrons(g, x, y, rot, u, t, col, n) {
    at(g, x, y, rot, u, () => { for (let i = 0; i < (n || 3); i++) { g.globalAlpha = .25 + .75 * Math.max(0, Math.sin(t * 6 - i * .9)); rope(g, 8, col || PAPER, () => { g.moveTo(-17, i * 24); g.lineTo(0, i * 24 + 13); g.lineTo(17, i * 24); }, 7); } });
    g.globalAlpha = 1;
  }
  // medidor deitado; zone = [de, até] pintado de verde; mark = risco com setinha
  function gauge(g, x, y, w, h, v, col, zone, mark) {
    box(g, x, y, w, h, 7, PAPER, 0); g.save(); g.beginPath(); g.rect(x + 2, y, w - 4, h); g.clip();
    if (zone) { g.fillStyle = GRN; g.fillRect(x + w * zone[0], y, w * (zone[1] - zone[0]), h); }
    if (!zone) { g.fillStyle = col; g.fillRect(x, y, w * clamp(v, 0, 1), h); }
    g.restore(); box(g, x, y, w, h, 7, null, 4);
    const pin = q => { const px = x + w * clamp(q, .01, .99); g.lineWidth = 5; g.strokeStyle = INK; g.beginPath(); g.moveTo(px, y - 6); g.lineTo(px, y + h + 6); g.stroke(); poly(g, [[px - 9, y - 17], [px + 9, y - 17], [px, y - 4]], YEL, 3); };
    if (zone && v !== undefined) pin(v); if (mark !== undefined) pin(mark);
  }
  // sem giroscópio: uma TV pequena mostra para onde a mira foi. Devolve onde ela termina.
  function aimBox(g, s, y, hh) {
    const w = s.w * .8, x = (s.w - w) / 2, cx = x + w / 2 + s.ax * w * .46, cy = y + hh / 2 - s.ay * hh * .42;
    box(g, x, y, w, hh, 12, s.aiming ? '#fff6cf' : PAPER, 5);
    g.save(); g.setLineDash([5, 7]); g.lineWidth = 2; g.strokeStyle = 'rgba(15,15,20,.35)'; g.beginPath(); g.moveTo(x + 8, cy); g.lineTo(x + w - 8, cy); g.moveTo(cx, y + 8); g.lineTo(cx, y + hh - 8); g.stroke(); g.restore();
    disc(g, cx, cy, 15, null, 9); g.lineWidth = 4; g.strokeStyle = s.pc; g.beginPath(); g.arc(cx, cy, 15, 0, TAU); g.stroke(); disc(g, cx, cy, 4, INK, 0);
    return y + hh;
  }
  // rastro do dedo
  function trail(g, s, col, wide) {
    const q = s.finger && s.finger.trail; if (!q || q.length < 2) return;
    for (const [c, add] of [[INK, 8], [col, 0]]) { g.strokeStyle = c; g.lineCap = 'round'; for (let i = 1; i < q.length; i++) { g.lineWidth = Math.max(1, wide * (1 - q[i].a) * i / q.length) + add * (1 - q[i].a); g.beginPath(); g.moveTo(q[i - 1].x, q[i - 1].y); g.lineTo(q[i].x, q[i].y); g.stroke(); } }
  }
  function burst(g, x, y, r, k, col) { g.globalAlpha = 1 - k; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r0 = r * (.4 + k * .7), r1 = r0 + r * .32 * (1 - k); rope(g, 6, col, () => { g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); }, 6); } g.globalAlpha = 1; }
  const hit = s => (s.ev && s.ev.age < .4 && ['hit', 'good', 'great', 'win'].includes(s.ev.k) ? s.ev.age / .4 : -1);
  const newShot = s => { if (!s.shot || s.o.n === s.shot.n) return false; const first = s.o.n === undefined; s.o.n = s.shot.n; return !first || s.shot.age < .2; };
  // ghost: o dedo da demonstração
  function touchAt(s, x, y, down) { s.finger = { x, y, trail: [], ghost: true, down }; }

  const SCENES = {};
  const unit = (w, h, top) => clamp(Math.min(w / 350, (h - top) / 470), .45, 1.5);
  const wheel = s => ({ x: s.w / 2, y: mix(s.top + 56 * unit(s.w, s.h, s.top), s.h, .55) });   // centro da carretilha: o dedo gira em volta dele

  // ---------- ARCO: o arco atravessa a tela e a corda vai atrás do dedo ----------
  function bow(s) { const top = s.top + (s.touch ? s.h * .2 : 0), grip = Math.max(top + 62 * s.u, s.h * (s.touch ? .44 : .27)); return { grip, rest: grip + 62 * s.u, reach: Math.max(80, s.h - 34 - (grip + 62 * s.u)) }; }
  SCENES.arco = {
    practice: () => ({ mode: 'point', drag: true, btn: 'Puxe a corda', prop: { n: 1 } }),
    demo(t, s) { const c = t % 3, b = bow(s), d = c < .5 ? 0 : c < 1.6 ? ease((c - .5) / 1.1) : c < 2 ? 1 : 0; s.drag = c < 2 ? d : null; s.hold = c > .4 && c < 2; if (c >= 2) s.loose = { p: 1, age: c - 2 }; s.ax = Math.sin(t * .8) * .5; if (c < 2.1) touchAt(s, s.w / 2, b.rest + b.reach * d + 12, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, b = bow(s), X = s.w / 2, has = !s.prop || s.prop.n !== 0, flying = s.loose && s.loose.age < .5;
      if (s.touch && !s.asking) { aimBox(g, s, s.top + 4, Math.min(s.h * .19, b.grip - s.top - 66 * u)); }
      const want = s.drag || 0;
      if (s.hold || want) o.d = want; else { o.v = (o.v || 0) + (-(o.d || 0) * 900 - (o.v || 0) * 13) * Math.min(.02, s.dt); o.d = (o.d || 0) + o.v * Math.min(.02, s.dt); if (Math.abs(o.d) < .002 && Math.abs(o.v) < .05) o.d = o.v = 0; }   // corda solta vibra
      if (s.hold) o.v = 0;
      const d = clamp(o.d, -.12, 1), full = d > .96; o.full = full && s.hold ? (o.full || 0) + s.dt : 0;
      const tired = o.full > 2.4, sh = tired ? (o.full - 2.4) * 2.2 + 1.5 : 0, jx = sh ? Math.sin(s.t * 61) * sh : 0, jy = sh ? Math.cos(s.t * 73) * sh : 0;
      const half = Math.min(s.w / 2 - 20, 172 * u), bend = 46 * u + Math.max(0, d) * 48 * u, tipX = half - Math.max(0, d) * 26 * u, tipY = b.grip + bend, nock = b.rest + (b.reach - 8) * d + (tipY - b.grip - 46 * u) * (1 - d) * .4;
      const nx = X + jx + (s.finger && s.hold && !s.aiming ? clamp((s.finger.x - X) * .25, -26, 26) * d : 0);
      // trilho com a força
      if (has && !flying) {
        const y0 = b.grip + 134 * u, y1 = b.rest + b.reach - 6, tx = s.w - 26; g.globalAlpha = .9;
        box(g, tx - 7, y0, 14, y1 - y0, 7, PAPER, 4); const fy = (y1 - y0) * clamp(d, 0, 1); if (fy > 6) box(g, tx - 7, y0, 14, fy, 7, tired ? RED : full ? '#0e9f4f' : YEL, 4); g.globalAlpha = 1;
        if (!s.hold && !s.asking) { chevrons(g, X, b.rest + b.reach * .3, 0, u * 1.25, s.t, YEL, 4); word(g, 'PUXE', X, b.rest + b.reach * .3 + 128 * u, 30 * u, PAPER, 8); }
      }
      g.save(); g.translate(jx, jy);
      // corda
      g.lineCap = 'round'; g.lineJoin = 'round';
      const str = () => { g.beginPath(); g.moveTo(X - tipX, tipY); g.lineTo(nx, nock); g.lineTo(X + tipX, tipY); }; str(); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); str(); g.lineWidth = 3.5; g.strokeStyle = full ? (tired ? '#ffb3ae' : '#c9ffe0') : PAPER; g.stroke();
      // flecha: some da mão quando sai voando
      const arrow = (y, a) => { const len = b.rest - b.grip + b.reach * .62, head = y - len; g.globalAlpha = a;
        rope(g, 7 * u, '#f6e3b4', () => { g.moveTo(nx, y); g.lineTo(X, head); }, 7);
        poly(g, [[X, head - 26 * u], [X - 14 * u, head + 6 * u], [X, head - 2 * u], [X + 14 * u, head + 6 * u]], '#cfd6de', 4);
        for (const k of [-1, 1]) poly(g, [[nx, y - 8 * u], [nx + k * 15 * u, y + 2 * u], [nx + k * 15 * u, y - 28 * u], [nx, y - 42 * u]], s.pc, 4); g.globalAlpha = 1; };
      if (flying) { const k = s.loose.age / .5; arrow(mix(b.rest + b.reach * s.loose.p, -s.h * .5, Math.pow(k, .8)), 1); for (const q of [-1, 0, 1]) { g.globalAlpha = 1 - k; rope(g, 5, PAPER, () => { g.moveTo(X + q * 34 * u, b.grip - 20 * u - k * 60); g.lineTo(X + q * 34 * u, b.grip + 90 * u - k * 90); }, 5); } g.globalAlpha = 1; } else if (has) arrow(nock, 1);
      // madeira do arco, com as pontas viradas
      const limb = k => { g.moveTo(X, b.grip); g.bezierCurveTo(X + k * half * .42, b.grip - 26 * u, X + k * (tipX - 18 * u), b.grip + 4 * u, X + k * tipX, tipY); g.quadraticCurveTo(X + k * (tipX + 3 * u), tipY + 14 * u, X + k * (tipX + 13 * u), tipY + 12 * u); };
      rope(g, 15 * u, WOOD, () => { limb(-1); limb(1); }, 9); g.lineWidth = 4 * u; g.strokeStyle = '#eab676'; g.beginPath(); limb(-1); limb(1); g.stroke();
      for (const k of [-1, 1]) { const q = X + k * half * .5; rope(g, 8 * u, s.pc, () => { g.moveTo(q, b.grip - 24 * u); g.lineTo(q + k * 3 * u, b.grip + 5 * u); }, 7); }
      box(g, X - 32 * u, b.grip - 13 * u, 64 * u, 27 * u, 11 * u, DARK, 5); for (let i = -2; i < 3; i++) { g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(X + i * 11 * u - 4 * u, b.grip + 9 * u); g.lineTo(X + i * 11 * u + 4 * u, b.grip - 8 * u); g.stroke(); }
      g.restore();
      if (full && !tired && s.hold) { g.globalAlpha = .6 + .4 * Math.sin(s.t * 12); disc(g, nx, nock, 25 * u, null, 9); g.lineWidth = 4; g.strokeStyle = GRN; g.beginPath(); g.arc(nx, nock, 25 * u, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    },
  };

  // ---------- GOLFE: taco pendurado, bola na grama ----------
  SCENES.golfe = {
    practice: () => ({ mode: 'club', btn: 'Segure e bata' }),
    demo(t, s) { const c = t % 2.8; s.hold = c > .4 && c < 1.75; s.pull = c < .4 ? 0 : c < 1.4 ? ease((c - .4) / 1) * 95 : c < 1.6 ? 95 * (1 - (c - 1.4) / .2) : 0; if (c > 1.6) s.shot = { p: .8, x: 0, y: 1, tw: 0, n: 1, age: c - 1.6 }; if (s.touch && c < 2) touchAt(s, s.w * .76, s.h * .4 + s.pull / 95 * s.h * .3, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, turf = s.h - 92 * u, px = s.w * .36, aim = s.mode === 'point', py = aim ? Math.min(s.top + s.h * .2 + 34 * u, turf - 70 * u) : s.top + 34 * u, L = turf - py - 6 * u;
      oval(g, s.w * .5, turf + 120 * u, s.w * .95, 128 * u, 0, '#1f9d59', 5); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(s.w / 2 + (i - 2.2) * 44, 0); g.lineTo(s.w / 2 + (i - 1.7) * 44, 0); g.lineTo(s.w / 2 + (i - 1.7) * 190, s.h); g.lineTo(s.w / 2 + (i - 2.2) * 190, s.h); g.fill(); } g.restore();
      const age = s.shot ? s.shot.age : 9, bx = px + 26 * u, by = turf - 3 * u, back = go(o, 'p', s.pull, s.dt, 22) * .56, thru = age < .5 ? hump(age, .14, .36) * 62 : 0, a = (back - thru) * D;
      if (aim) aimBox(g, s, s.top + 6, s.h * .2);
      // arco da tacada
      if (!aim && (s.hold || age < .6)) for (let i = 0; i <= 12; i++) { const q = i / 12 * 66 * D, r = L * (1 - Math.abs(q) * .16); disc(g, px + Math.sin(q) * r, py + Math.cos(q) * r, (q <= a ? 7 : 4) * u, q <= a ? YEL : PAPER, 3); }
      // bola
      if (age < .9 && !aim) { const k = age / .9, r = mix(17, 5, k) * u, x = mix(bx, s.w * .66, k), y = mix(by, s.top - 20, ease(k)); for (let i = 1; i < 5; i++) disc(g, mix(bx, s.w * .66, Math.max(0, k - i * .04)), mix(by, s.top - 20, ease(Math.max(0, k - i * .04))), r * (1 - i * .17), 'rgba(255,255,255,.5)', 0); disc(g, x, y, r, PAPER, 4); if (k < .3) burst(g, bx, by, 60 * u, k / .3, YEL); }
      else { oval(g, bx, by + 17 * u, 15 * u, 4 * u, 0, 'rgba(15,15,20,.35)', 0); disc(g, bx, by, 17 * u, PAPER, 4); for (const [x, y] of [[-5, -4], [4, -7], [6, 3], [-2, 5]]) disc(g, bx + x * u, by + y * u, 1.8 * u, 'rgba(15,15,20,.35)', 0); }
      // taco
      at(g, px, py, -a, 1, () => {
        const r = L * (1 - Math.abs(a) * .16); rope(g, 8 * u, '#dfe5ea', () => { g.moveTo(0, 0); g.lineTo(0, r - 14 * u); }, 7);
        shape(g, '#aeb8c2', 5, () => { g.moveTo(-9 * u, r - 26 * u); g.lineTo(9 * u, r - 26 * u); g.lineTo(13 * u, r + 9 * u); g.quadraticCurveTo(-18 * u, r + 15 * u, -40 * u, r + 4 * u); g.quadraticCurveTo(-34 * u, r - 14 * u, -9 * u, r - 12 * u); g.closePath(); });
        rope(g, 17 * u, s.pc, () => { g.moveTo(0, -16 * u); g.lineTo(0, 74 * u); }, 8); for (let i = 0; i < 6; i++) { g.lineWidth = 3; g.strokeStyle = 'rgba(15,15,20,.6)'; g.beginPath(); g.moveTo(-7 * u, i * 13 * u); g.lineTo(7 * u, i * 13 * u - 6 * u); g.stroke(); }
      });
      if (!aim && typeof s.bar === 'number' && !s.demo) { const gw = s.w * .62; gauge(g, s.w - gw - 18, s.h - 40, gw, 22, s.bar, s.bar > (s.prop && s.prop.g || 1) + .1 ? RED : YEL, null, s.prop && s.prop.g); }
      if (!aim && s.touch && !s.hold && age > 1 && !s.demo) { chevrons(g, s.w * .8, s.h * .5, 0, u, s.t, YEL, 3); chevrons(g, s.w * .8, s.h * .5 - 26 * u, Math.PI, u, s.t, PAPER, 2); }
    },
  };

  // ---------- BOLICHE: a bola na mão, a pista na frente ----------
  function ballAt(s, x, y, r, rot) { const g = s.g; disc(g, x, y, r, s.pc, 6); g.save(); g.beginPath(); g.arc(x, y, r - 3, 0, TAU); g.clip(); oval(g, x - r * .4, y - r * .5, r * .3, r * .18, -.6, 'rgba(255,255,255,.65)', 0); g.restore(); at(g, x, y, rot || 0, r / 70, () => { oval(g, -15, -14, 10, 12, 0, INK, 0); oval(g, 15, -14, 10, 12, 0, INK, 0); oval(g, 0, 20, 12, 14, 0, INK, 0); }); }
  SCENES.boliche = {
    practice: () => ({ mode: 'throw', btn: 'Segure e jogue' }),
    demo(t, s) { const c = t % 2.8; s.hold = c > .3 && c < 1.5; const d = c < .3 ? 0 : c < 1.1 ? ease((c - .3) / .8) : c < 1.5 ? 1 - ease((c - 1.1) / .4) * 1.6 : 0; s.pull = Math.max(0, d) * 70; if (c > 1.5) s.shot = { p: .7, x: 0, y: 1, tw: 0, n: 1, age: c - 1.5 }; if (c < 1.5) touchAt(s, s.w / 2, s.h * .72 + d * s.h * .15, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, y0 = s.top + 46 * u, B = s.h + 10, aim = s.mode === 'point', ang = aim && /jogar/i.test(s.btn || ''); s.g = g;
      poly(g, [[X - 62 * u, y0], [X + 62 * u, y0], [s.w - 14, B], [14, B]], '#f0c98c', 5); g.save(); g.clip(); g.strokeStyle = 'rgba(15,15,20,.2)'; g.lineWidth = 3; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(X + i * 17 * u, y0); g.lineTo(X + i * s.w * .14, B); g.stroke(); } g.restore();
      for (let i = -2; i < 3; i++) at(g, X + i * 36 * u, mix(y0, B, .36) + Math.abs(i) * 16 * u, 0, u, () => poly(g, [[0, -14], [9, 8], [-9, 8]], RED, 3));
      const age = s.shot ? s.shot.age : 9, down = age < 1.5 ? clamp((age - .55) / .2, 0, 1) : 0;
      for (const [x, y] of [[-3, 0], [-1, 0], [1, 0], [3, 0], [-2, 1], [0, 1], [2, 1], [-1, 2], [1, 2], [0, 3]]) at(g, X + x * 13 * u + down * x * 18 * u, y0 - 8 * u + y * 6 * u - down * 20 * u, down * (x || .6) * .8, u, () => { shape(g, PAPER, 3, () => { g.moveTo(-6, 12); g.quadraticCurveTo(-10, -4, -4, -14); g.arc(0, -20, 6, Math.PI * .8, Math.PI * 2.2); g.quadraticCurveTo(10, -4, 6, 12); g.closePath(); }); g.fillStyle = RED; g.fillRect(-4, -13, 8, 3); });
      if (aim && !ang) o.pos = s.ax; const base = s.touch ? (o.pos || 0) * s.w * .24 : 0;
      if (age < .75 && !aim) { const k = age / .75; ballAt(s, mix(X + base, X + (s.shot.x || 0) * 16 * u, k), mix(s.h * .74, y0 + 18 * u, ease(k)), mix(74, 13, ease(k)) * u, -k * 14); if (k > .75) burst(g, X, y0, 70 * u, (k - .75) / .25, YEL); }
      else if (age > 1 || aim) {
        const f = !aim && s.finger && s.touch && s.hold ? s.finger : null, x = go(o, 'x', f ? f.x : X + base, s.dt), y = go(o, 'y', f ? f.y - 10 : s.h * .74 + Math.min(80, s.pull) / 80 * s.h * .13, s.dt), r = (74 + Math.min(60, s.pull) * .28) * u;
        if (aim) { const a = ang ? s.ax * .3 : 0; at(g, x, y - r - 12 * u, a, 1, () => rope(g, 11 * u, YEL, () => { g.moveTo(0, 0); g.lineTo(0, -120 * u); g.moveTo(-20 * u, -98 * u); g.lineTo(0, -122 * u); g.lineTo(20 * u, -98 * u); }, 9)); if (!ang) for (const k of [-1, 1]) chevrons(g, x + k * (r + 22 * u), y, -k * Math.PI / 2, u * .8, s.t, YEL, 2); }
        else if (!s.hold && !s.demo) chevrons(g, x, y - r - 14 * u, Math.PI, u, s.t, YEL, 3);
        oval(g, x, y + r * .95, r * .8, r * .16, 0, 'rgba(15,15,20,.3)', 0); ballAt(s, x, y, r, go(o, 'r', s.roll * D * .7 + (s.hold ? .2 : 0), s.dt));
      }
    },
  };

  // ---------- DARDOS ----------
  function dart(g, u, pc) {
    rope(g, 5 * u, '#cfd6de', () => { g.moveTo(0, -150 * u); g.lineTo(0, -70 * u); }, 6); rope(g, 19 * u, '#7c8894', () => { g.moveTo(0, -78 * u); g.lineTo(0, 14 * u); }, 8);
    for (let i = 0; i < 6; i++) { g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(-9 * u, (-66 + i * 13) * u); g.lineTo(9 * u, (-66 + i * 13) * u); g.stroke(); }
    rope(g, 8 * u, INK, () => { g.moveTo(0, 20 * u); g.lineTo(0, 70 * u); }, 0);
    for (const k of [-1, 1]) poly(g, [[0, 52 * u], [k * 42 * u, 88 * u], [k * 42 * u, 142 * u], [0, 118 * u]], k < 0 ? pc : PAPER, 5); rope(g, 5 * u, YEL, () => { g.moveTo(0, 54 * u); g.lineTo(0, 124 * u); }, 6);
  }
  SCENES.dardos = {
    practice: touch => (touch ? { mode: 'point', btn: 'Segure e solte no verde', prop: { n: 3 } } : { mode: 'throw', auto: -1, btn: 'Segure e jogue', prop: { n: 3 } }),
    demo(t, s) { const c = t % 2.4; s.hold = c > .3 && c < 1.2; s.pull = c < .3 ? 0 : c < 1 ? ease((c - .3) / .7) * 60 : 0; s.prop = { n: 3 }; if (s.touch) s.bar = s.hold ? clamp((c - .3) / 1.6, 0, 1) : undefined; if (c > 1.2) s.shot = { p: .7, x: 0, y: -1, tw: 0, n: 1, age: c - 1.2 }; if (c < 1.2) touchAt(s, s.w * .7, s.h * .72, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, n = s.prop && s.prop.n !== undefined ? s.prop.n : 1, aim = s.mode === 'point'; let y0 = s.top + 8;
      if (o.left !== undefined && n === o.left - 1 && aim) o.fly = 0; o.left = n;
      if (aim && s.bar === undefined && !s.live && !s.demo) { if (s.hold) o.sim = (o.sim || 0) + s.dt; else { if (o.sim) o.fly = 0; o.sim = 0; } }
      const bar = s.bar !== undefined ? s.bar : o.sim ? Math.abs((o.sim * .8 + 1) % 2 - 1) : undefined;
      if (o.fly !== undefined && (o.fly += s.dt) > .6) o.fly = undefined;
      if (aim) y0 = aimBox(g, s, y0, s.h * .2) + 26 * u;
      if (aim) gauge(g, 30, y0 + 8, s.w - 60, 28, bar, GRN, (s.prop && s.prop.z) || [.3, .7]);
      // porta-dardos
      for (let i = 0; i < 3; i++) { g.globalAlpha = i < n ? 1 : .22; at(g, 34 * u + i * 26 * u, s.h - 44 * u, 0, 1, () => dart(g, u * .24, s.pc)); } g.globalAlpha = 1;
      const age = aim ? (o.fly === undefined ? 9 : o.fly) : s.shot ? s.shot.age : 9, cy = aim ? mix(y0 + 60, s.h, .52) : mix(s.top, s.h, .5), back = go(o, 'b', aim ? (bar || 0) * 60 : Math.min(70, s.pull), s.dt, 18);
      if (age < .4) { const k = age / .4; at(g, s.w / 2, mix(cy, -120, ease(k)), 0, 1.25 - k * .75, () => dart(g, u, s.pc)); for (const q of [-1, 1]) { g.globalAlpha = 1 - k; rope(g, 5, PAPER, () => { g.moveTo(s.w / 2 + q * 30 * u, cy - 40 * u - k * 100); g.lineTo(s.w / 2 + q * 30 * u, cy + 80 * u - k * 140); }, 5); } g.globalAlpha = 1; }
      else if (n > 0 && (aim || age > .75)) { if (!aim && !s.hold && !s.demo) chevrons(g, s.w - 44 * u, cy + 20 * u, Math.PI, u, s.t, YEL, 3); at(g, s.w / 2, cy + back * 1.1 * u, go(o, 'r', aim ? s.ax * .22 : s.roll * D * .4, s.dt), 1.25 + back * .002, () => dart(g, u, s.pc)); }
    },
  };

  // ---------- raquetes e bastão: seguem o pulso, e o golpe varre a tela ----------
  function swingPose(s, home, wide) {
    const o = s.o; if (newShot(s)) o.dir = Math.abs(s.shot.x) > .25 ? Math.sign(s.shot.x) : (o.dir || 1);
    const age = s.shot ? s.shot.age : 9, k = age < .22 ? ease(age / .22) : 1, on = age < .6, back = age < .22 ? 0 : ease((age - .22) / .38), dir = o.dir || 1, f = s.touch && s.finger && !s.demo ? s.finger : null;
    const rest = go(o, 'rot', clamp(s.roll, -70, 70) * D * .8, s.dt), from = -dir * wide, to = dir * wide;
    return { rot: on ? mix(mix(from, to, k), rest, back) : rest, x: go(o, 'x', f ? mix(home[0], f.x, .55) : home[0], s.dt, 16), y: go(o, 'y', f ? mix(home[1], f.y, .3) : home[1], s.dt, 16), swing: age < .3 ? k : 0, fade: clamp(1 - age / .45, 0, 1), from, to, dir };
  }
  function sweep(g, p, r, col) { if (p.fade <= 0) return; g.globalAlpha = p.fade * .85; const a = -Math.PI / 2, lo = Math.min(p.from, mix(p.from, p.to, p.swing || 1)), hi = Math.max(p.from, mix(p.from, p.to, p.swing || 1)); for (const [c, w] of [[INK, 30], [col, 21]]) { g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(p.x, p.y, r, a + lo, a + hi); g.stroke(); } g.globalAlpha = 1; }
  // bola que chega: cresce até a raquete enquanto o jogo diz "Sua!"
  function incoming(g, s, x, y, u, ball) {
    const o = s.o, mine = /sua|bata|saque|sacar|rebata/i.test(s.btn || ''), h = hit(s), age = s.shot ? s.shot.age : 9;
    if (mine && !o.mine) o.t0 = s.t; o.mine = mine;
    if (h >= 0 && age < .8) { burst(g, x, y, 90 * u, h, YEL); at(g, mix(x, s.w * (.5 + .3 * (o.dir || 1)), h), mix(y, s.top - 30, h), h * 9, mix(1, .4, h), () => ball(g)); return; }
    if (!mine || age < .5) return; const k = Math.min(1, (s.t - o.t0) / .7), p = .5 + .5 * Math.sin(s.t * 10);
    disc(g, x, y, (96 + p * 12) * u, null, 10); g.lineWidth = 5; g.strokeStyle = YEL; g.beginPath(); g.arc(x, y, (96 + p * 12) * u, 0, TAU); g.stroke();
    at(g, mix(s.w * .2, x, k), mix(s.top + 24, y - 6 * u, k), s.t * 5, mix(.35, 1, k), () => ball(g));
  }
  const swingDemo = (t, s) => { const c = t % 2.6, n = Math.floor(t / 2.6), d = n % 2 ? -1 : 1; s.btn = c < 1 ? 'Sua!' : ''; s.roll = Math.sin(t * 2) * 14; if (c > 1) { s.shot = { p: .8, x: d, y: .2, tw: 0, n: n + 1, age: c - 1 }; if (c < 1.4) s.ev = { k: 'hit', age: c - 1 }; } if (s.touch && c > .75 && c < 1.3) touchAt(s, s.w / 2 + d * (c - 1) * s.w * 1.1, s.h * .6, true); };
  const felt = u => g => { disc(g, 0, 0, 25 * u, '#d9f24b', 5); g.lineWidth = 4 * u; g.strokeStyle = PAPER; g.beginPath(); g.arc(-24 * u, 0, 21 * u, -.8, .8); g.stroke(); g.beginPath(); g.arc(24 * u, 0, 21 * u, Math.PI - .8, Math.PI + .8); g.stroke(); };
  function handle(g, u, y0, y1, col, wide) { rope(g, wide * u, col, () => { g.moveTo(0, y0 * u); g.lineTo(0, y1 * u); }, 9); for (let y = y0 + 16; y < y1; y += 17) { g.lineWidth = 3; g.strokeStyle = 'rgba(15,15,20,.55)'; g.beginPath(); g.moveTo(-wide * .4 * u, y * u + 4); g.lineTo(wide * .4 * u, y * u - 6); g.stroke(); } }
  SCENES.tenis = {
    practice: () => ({ mode: 'swing', btn: 'Balance!' }), demo: swingDemo,
    draw(g, s) {
      const u = s.u, p = swingPose(s, [s.w / 2, s.h * .83], 1.05); sweep(g, p, 235 * u, PAPER);
      at(g, p.x, p.y, p.rot, 1, () => {
        rope(g, 11 * u, s.pc, () => { g.moveTo(0, -42 * u); g.quadraticCurveTo(-10 * u, -90 * u, -44 * u, -128 * u); g.moveTo(0, -42 * u); g.quadraticCurveTo(10 * u, -90 * u, 44 * u, -128 * u); }, 8);
        oval(g, 0, -215 * u, 84 * u, 106 * u, 0, 'rgba(255,255,255,.82)', 0); g.save(); g.beginPath(); g.ellipse(0, -215 * u, 82 * u, 104 * u, 0, 0, TAU); g.clip(); g.lineWidth = 2.5; g.strokeStyle = 'rgba(15,15,20,.55)'; g.beginPath(); for (let i = -5; i < 6; i++) { g.moveTo(i * 16 * u, -330 * u); g.lineTo(i * 16 * u, -100 * u); } for (let i = -7; i < 8; i++) { g.moveTo(-90 * u, (-215 + i * 15) * u); g.lineTo(90 * u, (-215 + i * 15) * u); } g.stroke(); g.restore();
        rope(g, 13 * u, s.pc, () => g.ellipse(0, -215 * u, 86 * u, 108 * u, 0, 0, TAU), 9); handle(g, u, -36, 78, PAPER, 25);
      });
      incoming(g, s, p.x + Math.sin(p.rot) * 215 * u, p.y - Math.cos(p.rot) * 215 * u, u, felt(u));
    },
  };
  SCENES.pingue = {
    practice: () => ({ mode: 'swing', btn: 'Balance!' }), demo: swingDemo,
    draw(g, s) {
      const u = s.u, p = swingPose(s, [s.w / 2, s.h * .8], 1); sweep(g, p, 190 * u, PAPER);
      at(g, p.x, p.y, p.rot, 1, () => {
        handle(g, u, -40, 76, WOOD, 34); shape(g, WOOD, 6, () => { g.moveTo(-26 * u, -34 * u); g.lineTo(26 * u, -34 * u); g.lineTo(58 * u, -92 * u); g.lineTo(-58 * u, -92 * u); g.closePath(); });
        shape(g, s.pc === RED ? '#c92d24' : RED, 7, () => { g.moveTo(-66 * u, -84 * u); g.bezierCurveTo(-150 * u, -170 * u, -92 * u, -292 * u, 0, -292 * u); g.bezierCurveTo(92 * u, -292 * u, 150 * u, -170 * u, 66 * u, -84 * u); g.closePath(); });
        oval(g, -46 * u, -228 * u, 32 * u, 13 * u, -.8, 'rgba(255,255,255,.45)', 0); box(g, -17 * u, 34 * u, 34 * u, 22 * u, 4, s.pc, 4);
      });
      incoming(g, s, p.x + Math.sin(p.rot) * 185 * u, p.y - Math.cos(p.rot) * 185 * u, u, q => { disc(q, 0, 0, 21 * u, PAPER, 5); oval(q, -7 * u, -8 * u, 6 * u, 4 * u, -.6, '#ffd9b0', 0); });
    },
  };
  function baseball(g, r) { disc(g, 0, 0, r, PAPER, 6); g.save(); g.beginPath(); g.arc(0, 0, r - 3, 0, TAU); g.clip(); for (const k of [-1, 1]) { g.lineWidth = r * .07; g.strokeStyle = RED; g.beginPath(); g.arc(k * r * 1.25, 0, r, 0, TAU); g.stroke(); for (let i = -4; i < 5; i++) { const a = i * .2 + (k > 0 ? Math.PI : 0), x = k * r * 1.25 + Math.cos(a) * r, y = Math.sin(a) * r; g.beginPath(); g.moveTo(x - k * r * .1, y - r * .06); g.lineTo(x + k * r * .1, y + r * .03); g.stroke(); } } g.restore(); }
  SCENES.beisebol = {
    practice: () => ({ mode: 'swing', btn: 'Rebata!' }), demo(t, s) { swingDemo(t, s); s.btn = s.btn ? 'Rebata!' : ''; },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2;
      if (s.mode === 'throw') {   // é a vez de arremessar
        const age = s.shot ? s.shot.age : 9, f = s.touch && s.hold && s.finger, y = go(o, 'by', f ? f.y : s.h * .66 + Math.min(70, s.pull) * 1.2 * u, s.dt), x = go(o, 'bx', f ? f.x : X, s.dt);
        if (age < .5) { const k = age / .5; at(g, X + s.shot.x * 60 * k, mix(s.h * .66, s.top - 40, ease(k)), k * 12, 1 - k * .7, () => baseball(g, 78 * u)); } else { if (!s.hold) chevrons(g, x, y - 104 * u, Math.PI, u, s.t, YEL, 3); at(g, x, y, s.roll * D, 1, () => baseball(g, 78 * u)); } return;
      }
      if (/parar|corra/i.test(s.btn || '')) {   // correndo entre as bases
        const run = /corra/i.test(s.btn), y = s.h * .66; at(g, X, y, Math.PI / 4, 1, () => box(g, -66 * u, -66 * u, 132 * u, 132 * u, 10, PAPER, 7)); if (run) { chevrons(g, X, y - 118 * u, Math.PI, u * 1.3, s.t * 1.6, YEL, 3); at(g, X, y, s.t * 9, 1, () => baseball(g, 44 * u)); } else { const r = (58 + 5 * Math.sin(s.t * 12)) * u; poly(g, Array.from({ length: 8 }, (_, i) => [X + Math.cos((i + .5) * TAU / 8) * r, y + Math.sin((i + .5) * TAU / 8) * r]), RED, 6); word(g, 'PARE', X, y, 30 * u, PAPER, 0); } return;
      }
      const p = swingPose(s, [X - 6 * u, s.h * .86], 1.25); sweep(g, p, 255 * u, PAPER);
      at(g, p.x, p.y, p.rot + (s.shot && s.shot.age < .6 ? 0 : .22), 1, () => {
        disc(g, 0, 62 * u, 21 * u, WOOD, 6); shape(g, '#e0a45e', 7, () => { g.moveTo(-12 * u, 58 * u); g.lineTo(-13 * u, -60 * u); g.bezierCurveTo(-16 * u, -140 * u, -36 * u, -190 * u, -37 * u, -300 * u); g.arc(0, -306 * u, 37 * u, Math.PI, 0); g.bezierCurveTo(36 * u, -190 * u, 16 * u, -140 * u, 13 * u, -60 * u); g.lineTo(12 * u, 58 * u); g.closePath(); });
        rope(g, 8 * u, '#f4cd92', () => { g.moveTo(-17 * u, -300 * u); g.quadraticCurveTo(-16 * u, -200 * u, -4 * u, -120 * u); }, 0); handle(g, u, -44, 46, s.pc, 24); box(g, -31 * u, -232 * u, 62 * u, 20 * u, 3, s.pc, 5);
      });
      incoming(g, s, p.x + Math.sin(p.rot) * 215 * u, p.y - Math.cos(p.rot) * 215 * u, u, q => baseball(q, 25 * u));
    },
  };

  // ---------- BASQUETE ----------
  function orange(g, r) { disc(g, 0, 0, r, ORG, 7); g.save(); g.beginPath(); g.arc(0, 0, r - 3, 0, TAU); g.clip(); g.lineWidth = Math.max(3, r * .06); g.strokeStyle = INK; g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke(); for (const k of [-1, 1]) { g.beginPath(); g.arc(k * r * 1.3, 0, r * .95, 0, TAU); g.stroke(); } oval(g, -r * .42, -r * .55, r * .22, r * .12, -.6, 'rgba(255,255,255,.6)', 0); g.restore(); }
  // a bola puxada: onde ela descansa (y0) e quantos pixels vale a força toda (reach). O controle usa a mesma conta.
  function sling(s) { const end = s.h - 58 * s.u, y0 = Math.min(s.top + 172 * s.u, end - 90); return { y0, reach: end - y0 }; }
  const BANDS = [GRN, BLU, YEL];   // as mesmas cores das cestas na TV
  SCENES.basquete = {
    practice: () => ({ mode: 'throw', auto: 1, drag: true, btn: 'Puxe e solte', prop: { b: [[.42, .58, 0, '']], prac: 1, dark: 0, side: 0, hot: 0, q: null, n: 0, k: '', t: '' } }),
    demo(t, s) {
      const c = t % 3, b = sling({ top: s.top, h: s.h, u: s.u }), k = c < .3 ? 0 : c < 1.3 ? .5 * ease((c - .3) / 1) : .5; s.hold = c > .3 && c < 1.7; s.drag = s.hold ? k : null;
      if (c >= 1.7) s.shot = { p: .5, x: 0, y: 1, tw: 0, n: Math.floor(t / 3) + 1, age: c - 1.7 };
      if (c < 1.95) touchAt(s, s.w / 2, b.y0 + b.reach * k, s.hold);
    },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, P = s.prop || {}, B = P.b || [], age = s.shot ? s.shot.age : 9;
      if (s.mode === 'point') {   // escolhendo o desafio
        aimBox(g, s, s.top + 8, s.h * .24); const f = s.touch && s.hold && s.finger; at(g, go(o, 'x', f ? f.x : X, s.dt), go(o, 'y', f ? f.y : s.h * .75, s.dt), s.roll * D, 1, () => orange(g, 88 * u)); return;
      }
      const { y0, reach } = sling(s), d = typeof s.drag === 'number' ? s.drag : 0, pulling = s.hold && d > .03, side = P.side ? clamp(s.touch ? s.ax : s.yaw / 16, -1, 1) : 0;
      const hx = go(o, 'hx', X + side * (s.w / 2 - 74 * u), s.dt, 18), hy = s.top + 66 * u, y = pulling ? y0 + reach * d : go(o, 'y', y0, s.dt, 20); o.y = y;
      const now = B.findIndex(b => d >= b[0] && d <= b[1]), inside = pulling && now >= 0;
      // o que aconteceu com a bola: o jogo conta (prop.n); no treino, a própria tela julga
      if (newShot(s)) o.pend = { p: s.shot.p, at: s.t };
      if (P.prac && o.pend && s.t - o.pend.at > .75) { const z = B[0], p = o.pend.p; o.pend = null; o.res = { at: s.t, k: p >= z[0] && p <= z[1] ? 'in' : 'miss', t: p < z[0] ? 'FRACO' : p > z[1] ? 'FORTE' : 'CESTA!' }; }
      if (s.prop && !P.prac) { if (o.rn !== undefined && P.n !== o.rn && P.t) o.res = { at: s.t, k: P.k, t: P.t }; o.rn = P.n; }
      const res = o.res && s.t >= o.res.at && s.t - o.res.at < 1.3 ? o.res : null, ra = res ? s.t - res.at : 9, good = !!res && res.k === 'in';
      // faixas: puxe a bola até aqui
      for (const b of B) {
        const c = BANDS[b[2]] || GRN, ya = y0 + reach * b[0], hh = reach * (b[1] - b[0]), on = inside && B[now] === b; g.globalAlpha = on || !inside ? 1 : .45;
        g.fillStyle = INK; g.fillRect(0, ya - 5, s.w, hh + 10); g.fillStyle = on && Math.sin(s.t * 22) > .2 ? PAPER : c; g.fillRect(0, ya, s.w, hh); g.globalAlpha = 1;
        if (b[3]) for (const q of [54, s.w - 54]) { disc(g, q, ya + hh / 2, 17 * Math.max(.8, u), PAPER, 4); word(g, b[3], q, ya + hh / 2 + 1, 21 * Math.max(.8, u)); }
      }
      if (P.dark) { g.save(); g.setLineDash([9, 9]); g.lineWidth = 4; g.strokeStyle = 'rgba(15,15,20,.5)'; g.strokeRect(12, y0 + reach * .16, s.w - 24, reach * .8); g.restore(); for (const q of [.13, .87]) word(g, '?', s.w * q, y0 + reach * .56, 54 * u, YEL, 9); }
      if (typeof P.q === 'number' && !P.prac) {   // onde soltou da última vez
        const yq = y0 + reach * clamp(P.q, 0, 1); g.save(); g.setLineDash([7, 7]); g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, yq); g.lineTo(s.w, yq); g.stroke(); g.restore();
        if (!P.side && !pulling) { box(g, s.w - 74, yq - 12, 68, 24, 5, PAPER, 3); word(g, 'ÚLTIMA', s.w - 40, yq + 1, 14); }
      }
      // cesta
      box(g, hx - 66 * u, s.top + 4 * u, 132 * u, 72 * u, 8, PAPER, 6); box(g, hx - 24 * u, s.top + 30 * u, 48 * u, 34 * u, 3, null, 5);
      const net = good && ra > .18 ? Math.sin(ra * 20) * 10 * u * Math.max(0, 1 - ra) : 0, rim = 43 * u, low = hy + 44 * u + net;
      rope(g, 8 * u, '#b82c24', () => g.ellipse(hx, hy, rim, 10 * u, 0, Math.PI, TAU), 7);
      const front = () => {
        for (const [c, w] of [[INK, 7], [PAPER, 3]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = -3; i < 4; i++) for (const q of [5, -5]) { g.moveTo(hx + i * 13 * u, hy + 5 * u); g.lineTo(hx + (i * 7 + (i % 2 ? q : -q)) * u, low); } g.stroke(); }
        for (const [c, w] of [[INK, 15], [RED, 8]]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.ellipse(hx, hy, rim, 10 * u, 0, 0, Math.PI); g.stroke(); }
      };
      if (good && ra < .4) at(g, hx, mix(hy - 30 * u, hy + 84 * u, (ra / .4) ** 2), ra * 7, 1, () => orange(g, 26 * u));
      front();
      if (res && !good && ra < .5) { const k = ra / .5, w = res.t === 'FRACO' ? 0 : res.t === 'FORTE' ? -1 : 1; at(g, hx + (w ? 70 : 20) * k * u, (w < 0 ? mix(s.top, s.top - 30 * u, k) : mix(w ? hy - 24 * u : hy + 30 * u, hy + 100 * u, k * k)), k * 6, 1 - k * .3, () => orange(g, 26 * u)); }
      // a bola: elástico dos dois lados e a seta que mostra a força
      if (pulling) for (const q of [-1, 1]) rope(g, 7 * u, P.hot ? RED : PAPER, () => { g.moveTo(X + q * (s.w / 2 - 12), y0 - 14 * u); g.lineTo(X + q * 44 * u, y); }, 7);
      if (pulling || age > .3) {
        const grow = pulling ? 1 : clamp((age - .3) / .15, .2, 1); at(g, X, y, s.t * (pulling ? 0 : .4), grow, () => orange(g, 52 * u));
        if (pulling) for (const q of [-1, 1]) poly(g, [[X + q * (s.w / 2 - 2), y - 15], [X + q * (s.w / 2 - 2), y + 15], [X + q * (s.w / 2 - 28), y]], inside ? YEL : PAPER, 4);
      }
      if (age < .5) { const k = age / .5; at(g, mix(X, hx, k), mix(y0 + reach * clamp(s.shot.p, 0, 1), s.top - 30 * u, ease(k)), -k * 9, mix(1, .5, k), () => orange(g, 52 * u)); }   // foi para a TV
      if (s.mode === 'throw' && !pulling && age > .8 && !s.demo) chevrons(g, X, y + 66 * u, 0, u, s.t, YEL, 2);
      if (pulling) { const top = B.length ? Math.max(...B.map(b => b[1])) : 2; if (inside) word(g, 'SOLTE!', X, Math.min(y0 - 14 * u, y - 82 * u), 40 * u, YEL, 10); else if (d > top) word(g, 'DEMAIS! VOLTE', X, y - 78 * u, 28 * u, PAPER, 9); }
      if (res) at(g, clamp(hx, s.w * .4, s.w * .6), hy + 74 * u, -.07, .7 + .3 * ease(ra / .15), () => word(g, res.t, 0, 0, (res.t.length > 8 ? 36 : 46) * u, good ? GRN : res.t === 'QUASE!' ? YEL : ORG, 12));
    },
  };

  // ---------- BOXE: as duas luvas ----------
  function glove(g, u, col, k) {   // k: 1 = direita, -1 = esquerda
    g.save(); g.scale(k, 1); box(g, -36 * u, 52 * u, 76 * u, 90 * u, 10, PAPER, 7); g.fillStyle = col; g.fillRect(-32 * u, 74 * u, 68 * u, 15 * u); box(g, -36 * u, 52 * u, 76 * u, 90 * u, 10, null, 7);
    shape(g, col, 7, () => { g.moveTo(-42 * u, 58 * u); g.bezierCurveTo(-78 * u, 20 * u, -76 * u, -78 * u, -14 * u, -88 * u); g.bezierCurveTo(56 * u, -96 * u, 78 * u, -42 * u, 68 * u, 6 * u); g.quadraticCurveTo(62 * u, 46 * u, 44 * u, 60 * u); g.closePath(); });
    shape(g, col, 6, () => { g.moveTo(-44 * u, 40 * u); g.bezierCurveTo(-96 * u, 22 * u, -88 * u, -40 * u, -56 * u, -36 * u); g.bezierCurveTo(-34 * u, -30 * u, -40 * u, 6 * u, -12 * u, 16 * u); g.closePath(); });
    oval(g, 20 * u, -58 * u, 24 * u, 10 * u, .3, 'rgba(255,255,255,.5)', 0); g.restore();
  }
  SCENES.boxe = {
    practice: () => ({ mode: 'punch', btn: 'Soque!' }),
    demo(t, s) { const c = t % 2.4, n = Math.floor(t / .8); if (c < 1.6) s.shot = { p: .7, x: n % 2 ? 1 : -1, y: .2, tw: 0, n, age: t % .8 }; else s.hold = true; if (s.touch && (c >= 1.6 || t % .8 < .3)) touchAt(s, s.w * (c >= 1.6 ? .5 : n % 2 ? .75 : .25), s.h * .7, true); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, cheer = s.mode === 'swing', fall = /sacuda/i.test(s.btn || ''), age = s.shot ? s.shot.age : 9;
      if (newShot(s)) o.arm = Math.abs(s.shot.x) > .3 ? Math.sign(s.shot.x) : -(o.arm || -1);
      const guard = go(o, 'g', s.hold && !fall && !cheer ? 1 : 0, s.dt, 18), k = hump(age, .09, .26), bar = typeof s.bar === 'number' ? s.bar : -1, foot = bar >= 0 ? 54 : 14;
      if (age < .3 && !cheer) burst(g, X, s.top + 90 * u, 80 * u, age / .3, YEL);
      for (const q of (o.arm || 1) > 0 ? [-1, 1] : [1, -1]) {
        const on = q === (o.arm || 1) ? k : 0, bob = Math.sin(s.t * 3 + q) * 5 * u, wob = fall ? Math.sin(s.t * 9 + q) * 8 * u : cheer ? -Math.abs(Math.sin(s.t * 7 + q)) * 46 * u : 0;
        const x = X + q * mix(mix(92, 48, guard), 14, on) * u, y = mix(mix(s.h - foot - 118 * u, mix(s.top, s.h, .5), guard), s.top + 118 * u, on) + bob + wob + (fall ? 26 * u : 0);
        if (on > .1) for (const z of [-30, 0, 30]) rope(g, 5, PAPER, () => { g.moveTo(x + z * u, y + 160 * u); g.lineTo(x + z * u, y + (160 + 90 * on) * u); }, 5);
        at(g, x, y, q * mix(mix(-.12, -.28, guard), 0, on) + (fall ? q * .6 : 0), 1 + on * .22, () => glove(g, u, s.pc, q));
      }
      if (guard > .6) { g.globalAlpha = guard; word(g, 'DEFESA', X, s.h - foot - 26 * u, 30 * u, YEL, 8); g.globalAlpha = 1; }
      if (fall) for (let i = 0; i < 5; i++) { const a = s.t * 3 + i * TAU / 5; at(g, X + Math.cos(a) * 110 * u, s.top + 74 * u + Math.sin(a) * 22 * u, a, u, () => poly(g, Array.from({ length: 10 }, (_, j) => { const r = j % 2 ? 8 : 18, b = j * TAU / 10; return [Math.cos(b) * r, Math.sin(b) * r]; }), YEL, 4)); }
      if (bar >= 0) gauge(g, 22, s.h - 42, s.w - 44, 24, bar, fall ? YEL : bar < .24 ? RED : GRN);
    },
  };

  // ---------- NINJA: a espada ----------
  SCENES.ninja = {
    practice: () => ({ mode: 'point', swing: true, btn: 'Corte!' }),
    demo(t, s) { const c = t % 1.8, n = Math.floor(t / 1.8), d = n % 2 ? -1 : 1; s.roll = Math.sin(t * 2) * 12; if (c > .8) s.shot = { p: .8, x: d, y: .3, tw: 0, n: n + 1, age: c - .8 }; if (s.touch && c > .7 && c < 1.2) { const k = (c - .7) / .4; touchAt(s, s.w * (.5 + d * (k - .5) * .7), s.h * (.66 - (k - .5) * .25), true); } },
    draw(g, s) {
      const u = s.u, o = s.o, duel = s.mode === 'swing', lie = /deitada/i.test(s.btn || ''), stun = /bum/i.test(s.btn || '');
      const p = swingPose(s, [s.w / 2, s.h * .84], 1.15); if (duel) p.rot += go(o, 'lie', lie ? Math.PI / 2 - .1 : 0, s.dt, 16);
      if (s.touch && !duel && !s.demo) aimBox(g, s, s.top + 6, s.h * .17);
      sweep(g, p, 285 * u, s.pc);
      const sh = stun ? Math.sin(s.t * 60) * 7 : 0;
      at(g, p.x + sh - (lie ? 120 * u : 0), p.y - (lie ? 90 * u : 0), p.rot, 1, () => {
        shape(g, '#e8edf2', 6, () => { g.moveTo(-15 * u, -46 * u); g.quadraticCurveTo(-24 * u, -190 * u, 5 * u, -338 * u); g.quadraticCurveTo(22 * u, -300 * u, 15 * u, -46 * u); g.closePath(); }); g.lineWidth = 5 * u; g.strokeStyle = '#a9b4bf'; g.beginPath(); g.moveTo(5 * u, -52 * u); g.quadraticCurveTo(2 * u, -190 * u, 9 * u, -296 * u); g.stroke();
        box(g, -46 * u, -52 * u, 92 * u, 19 * u, 9, YEL, 6); handle(g, u, -26, 92, INK, 27); for (let i = 0; i < 4; i++) poly(g, [[0, (-22 + i * 28) * u], [9 * u, (-9 + i * 28) * u], [0, (4 + i * 28) * u], [-9 * u, (-9 + i * 28) * u]], s.pc, 0);
      });
      trail(g, s, PAPER, 22); const h = hit(s); if (h >= 0) burst(g, s.w / 2, s.h * .42, 110 * u, h, ORG);
      if (duel && s.hold) { g.globalAlpha = .75 + .25 * Math.sin(s.t * 10); word(g, 'DEFESA', s.w / 2, s.h - 28 * u, 30 * u, YEL, 8); g.globalAlpha = 1; }
    },
  };

  // ---------- TIRO: espingarda de rolha ----------
  SCENES.tiro = {
    practice: () => ({ mode: 'point', btn: 'Atirar' }),
    demo(t, s) { const c = t % 1.5; s.ax = Math.sin(t * .9) * .6; s.ay = Math.cos(t * 1.3) * .4; s.hold = c > .7 && c < .9; s.press = c > .7 ? c - .7 : 9; if (s.touch ? true : c > .5 && c < 1.1) touchAt(s, s.w / 2 + 6, s.h * .84, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, box0 = s.touch && !s.asking ? aimBox(g, s, s.top + 6, s.h * .22) + 12 * u : s.top + 26 * u, kick = hump(s.press, .04, .2), n = s.prop && s.prop.n, empty = n === 0, y = kick * 26 * u, muzzle = Math.min(box0 + 40 * u, s.h - 300 * u);
      const rot = go(o, 'r', s.ax * .12, s.dt);
      if (s.press < .55 && !empty) { const k = s.press / .55, cy = mix(muzzle, -40, ease(k)); rope(g, 3, PAPER, () => { g.moveTo(X, muzzle); g.quadraticCurveTo(X + Math.sin(k * 14) * 30 * u, (muzzle + cy) / 2, X, cy); }, 5); box(g, X - 13 * u, cy - 18 * u, 26 * u, 34 * u, 7, WOOD, 5); if (k < .35) burst(g, X, muzzle, 62 * u, k / .35, YEL); }
      at(g, X, s.h + 40 * u, rot, 1, () => { g.translate(-X, -(s.h + 40 * u) + y);
        if (s.press > .55 && !empty) box(g, X - 13 * u, muzzle - 22 * u, 26 * u, 34 * u, 7, WOOD, 5);
        box(g, X - 24 * u, muzzle, 48 * u, s.h - muzzle, 6, '#7c8894', 7); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(X - 14 * u, muzzle + 10 * u, 8 * u, s.h - muzzle); box(g, X - 31 * u, muzzle - 3 * u, 62 * u, 24 * u, 6, s.pc, 6); box(g, X - 5 * u, muzzle - 16 * u, 10 * u, 16 * u, 3, RED, 4);
        shape(g, WOOD, 7, () => { g.moveTo(X - 44 * u, mix(muzzle, s.h, .34)); g.lineTo(X + 44 * u, mix(muzzle, s.h, .34)); g.lineTo(X + 74 * u, s.h + 60); g.lineTo(X - 74 * u, s.h + 60); g.closePath(); }); g.lineWidth = 3; g.strokeStyle = DARK; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X + k * 30 * u, mix(muzzle, s.h, .4)); g.lineTo(X + k * 52 * u, s.h + 50); g.stroke(); }
        const ty = s.h * .84, on = s.hold ? 7 * u : 0; if (!s.touch || s.asking) { disc(g, X, ty + 9 * u, 56 * u, INK, 0); disc(g, X, ty + on, 54 * u, empty ? '#b9b6aa' : RED, 7); oval(g, X - 16 * u, ty - 24 * u + on, 16 * u, 8 * u, -.4, 'rgba(255,255,255,.5)', 0); }
      });
      if (n !== undefined && n !== null) for (let i = 0; i < Math.min(8, n); i++) box(g, 18 + (i % 2) * 24 * u, s.h - 40 * u - Math.floor(i / 2) * 30 * u, 18 * u, 24 * u, 5, WOOD, 4);
    },
  };

  // ---------- PESCARIA: vara, boia e carretilha ----------
  SCENES.pescaria = {
    practice: () => ({ mode: 'throw', btn: 'Segure e arremesse', prop: { s: 'aim' } }),
    demo(t, s) { const c = t % 2.6; s.prop = { s: 'aim' }; s.hold = c > .3 && c < 1.2; s.pull = c < .3 ? 0 : c < 1 ? ease((c - .3) / .7) * 60 : 0; if (c > 1.2) s.shot = { p: .7, x: 0, y: 1, tw: 0, n: 1, age: c - 1.2 }; if (c < 1.25) touchAt(s, s.w * .5, s.h * .62 + (c < 1 ? s.pull / 60 : 1 - (c - 1) * 5) * s.h * .16, s.hold); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, st = (s.prop && s.prop.s) || 'aim', wave = (y, col) => { shape(g, col, 5, () => { g.moveTo(-10, y); for (let x = -10; x <= s.w + 20; x += 10) g.lineTo(x, y + Math.sin(x / 26 + s.t * 2.4) * 5 * u); g.lineTo(s.w + 20, s.h + 20); g.lineTo(-10, s.h + 20); g.closePath(); }); };
      if (st === 'reel') {
        const cy = wheel(s).y, R = Math.min(s.w * .4, (s.h - s.top - 80 * u) * .42), bar = s.bar || 0, dir = s.prop.d || 0, spin = s.hold || s.spd > .06; wave(mix(s.top, s.h, .42), '#1b86c4');
        o.a = s.crank !== undefined ? s.crank : (o.a || 0) + s.dt * (s.hold ? 7 : 0) + s.dt * s.spd * 12;
        gauge(g, 22, s.top + 12 * u, s.w - 44, 28 * u, bar, bar > .9 ? RED : bar > .7 ? YEL : GRN); g.fillStyle = 'rgba(240,68,58,.55)'; g.fillRect(22 + (s.w - 44) * .9, s.top + 12 * u + 3, (s.w - 44) * .1 - 4, 28 * u - 6);
        const jx = bar > .9 ? Math.sin(s.t * 70) * 5 : 0; disc(g, X + jx, cy, R, '#5a6570', 7); disc(g, X + jx, cy, R * .82, '#cfd6de', 6); for (let i = 0; i < 6; i++) { const a = o.a + i * TAU / 6; disc(g, X + jx + Math.cos(a) * R * .56, cy + Math.sin(a) * R * .56, R * .12, '#5a6570', 5); } disc(g, X + jx, cy, R * .28, s.pc, 6);
        const hx = X + jx + Math.cos(o.a) * R * .82, hy = cy + Math.sin(o.a) * R * .82; rope(g, 17 * u, '#aeb8c2', () => { g.moveTo(X + jx, cy); g.lineTo(hx, hy); }, 9); disc(g, hx, hy, 34 * u, bar > .9 ? RED : YEL, 7); oval(g, hx - 10 * u, hy - 12 * u, 9 * u, 5 * u, -.5, 'rgba(255,255,255,.7)', 0);
        if (dir) for (let i = 0; i < 2; i++) chevrons(g, X + dir * (s.w * .5 - 48 * u), cy - R - 6 * u + i, -dir * Math.PI / 2, u * 1.35, s.t * 1.5, YEL, 2);
        else if (!spin) { g.save(); g.setLineDash([2, 18]); g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = YEL; g.beginPath(); g.arc(X, cy, R + 15 * u, s.t * 2, s.t * 2 + 4.6); g.stroke(); g.restore(); }
        return;
      }
      if (st === 'aim' || (st === 'cast' && s.shot && s.shot.age < .5)) {   // vara na mão
        const age = s.shot ? s.shot.age : 9, k = age < .5 ? hump(age, .12, .38) : 0, back = go(o, 'b', Math.min(70, s.pull), s.dt, 16) / 70, a = -.12 - back * .5 + k * .75, bx = X + 26 * u, by = s.h * .93; wave(s.h * .8, '#1b86c4');
        at(g, bx, by, a, 1, () => {
          const len = (by - s.top) * .94, tip = [(-26 - back * 40 + k * 70) * u, -len]; rope(g, 8 * u, s.pc, () => { g.moveTo(0, -60 * u); g.quadraticCurveTo(0, -len * .6, tip[0], tip[1]); }, 8);
          const lx = tip[0] - (30 - k * 160) * u, ly = tip[1] + (74 - k * 120) * u; g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(tip[0], tip[1]); g.quadraticCurveTo(tip[0] - 20 * u, tip[1] + 30 * u, lx, ly); g.stroke(); disc(g, lx, ly, 13 * u, PAPER, 5); shape(g, RED, 0, () => g.arc(lx, ly, 11 * u, Math.PI, 0));
          handle(g, u, -70, 60, DARK, 25); disc(g, 27 * u, -66 * u, 25 * u, '#aeb8c2', 6); disc(g, 27 * u, -66 * u, 8 * u, INK, 0);
        });
        if (!s.hold && !s.demo && age > .8) chevrons(g, s.w * .17, s.h * .62, Math.PI, u, s.t, YEL, 3); return;
      }
      const hook = st === 'hook', wy = mix(s.top, s.h, .55), by = wy + (hook ? 40 * u + Math.sin(s.t * 40) * 8 * u : Math.sin(s.t * 2.4) * 7 * u);   // boia
      g.lineWidth = 3; g.strokeStyle = INK; g.beginPath(); g.moveTo(s.w * .86, s.top); g.quadraticCurveTo(X + 60 * u, wy - 40 * u, X, by - 70 * u); g.stroke();
      at(g, X, by, Math.sin(s.t * 1.7) * .1, 1, () => { rope(g, 8 * u, YEL, () => { g.moveTo(0, -78 * u); g.lineTo(0, -40 * u); }, 7); disc(g, 0, 0, 48 * u, PAPER, 7); g.save(); g.beginPath(); g.arc(0, 0, 45 * u, 0, TAU); g.clip(); g.fillStyle = RED; g.fillRect(-60 * u, -60 * u, 120 * u, 58 * u); g.fillStyle = INK; g.fillRect(-60 * u, -5 * u, 120 * u, 7 * u); g.restore(); disc(g, 0, 0, 48 * u, null, 7); });
      wave(wy + 12 * u, 'rgba(27,134,196,.94)'); for (let i = 0; i < 2; i++) { const k = (s.t * (hook ? 1.8 : .5) + i * .5) % 1; g.globalAlpha = 1 - k; g.lineWidth = 5; g.strokeStyle = PAPER; g.beginPath(); g.ellipse(X, wy + 22 * u, (50 + k * 100) * u, (9 + k * 20) * u, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
      if (hook) { chevrons(g, X, wy - 110 * u, Math.PI, u * 1.5, s.t * 2, YEL, 3); word(g, '!', X, mix(wy, s.h, .55), 110 * u, YEL, 14); }
    },
  };

  // ---------- ESQUI ----------
  SCENES.esqui = {
    practice: () => ({ mode: 'tilt', swing: true, btn: 'Pular' }),
    demo(t, s) { s.roll = Math.sin(t * 1.6) * 28; const c = t % 3.9; if (c > 2.9) s.shot = { p: .7, x: 0, y: 1, tw: 0, n: Math.floor(t / 3.9) + 1, age: c - 2.9 }; if (s.touch) touchAt(s, s.w / 2 + s.roll / 28 * s.w * .28, s.h * .7, true); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, hy = s.top + 74 * u, r = go(o, 'r', clamp(s.roll, -45, 45), s.dt, 12), jump = Math.min(s.shot && s.mode === 'tilt' ? s.shot.age : 9, /manobra/i.test(s.btn || '') ? .3 : 9, !s.demo && s.press < .7 && s.hold ? s.press : 9), up = jump < .7 ? Math.sin(jump / .7 * Math.PI) : 0;
      g.save(); g.translate(X, hy); g.rotate(-r * D * .45); g.translate(-X, -hy);
      poly(g, [[X - 150 * u, hy], [X - 90 * u, hy - 58 * u], [X - 40 * u, hy - 14 * u], [X + 20 * u, hy - 66 * u], [X + 130 * u, hy]], '#8fc7e8', 5); poly(g, [[-200, hy], [s.w + 200, hy], [s.w + 300, s.h + 300], [-300, s.h + 300]], PAPER, 6);
      for (let i = 0; i < 9; i++) { const k = Math.pow((i / 9 + s.t * .55) % 1, 2), y = mix(hy, s.h + 80, k), side = i % 2 ? 1 : -1; if (i % 3 === 0) at(g, X + side * mix(26, 250, k) * u - r * k * 3, y, 0, mix(.12, 1.2, k) * u, () => { rope(g, 6, INK, () => { g.moveTo(0, 0); g.lineTo(0, -80); }, 0); poly(g, [[0, -80], [46, -64], [0, -46]], side > 0 ? RED : BLU, 5); }); else { g.lineWidth = 1 + k * 7; g.strokeStyle = '#c4dcec'; g.beginPath(); g.moveTo(X + side * mix(14, 160 + i * 20, k) * u - r * k * 3, y); g.lineTo(X + side * mix(16, 176 + i * 20, k) * u - r * k * 3, y + k * 60); g.stroke(); } }
      g.restore();
      for (const q of [-1, 1]) at(g, X + q * 52 * u + r * .7 * u, s.h + 20 - up * 120 * u, r * D * .55 + q * .03, 1, () => { if (up > .05) oval(g, 0, 30 + up * 90 * u, 40 * u, 10 * u, 0, 'rgba(15,15,20,.2)', 0); shape(g, s.pc, 7, () => { g.moveTo(-25 * u, 60); g.lineTo(-23 * u, -170 * u); g.quadraticCurveTo(-18 * u, -258 * u, 0, -268 * u); g.quadraticCurveTo(18 * u, -258 * u, 23 * u, -170 * u); g.lineTo(25 * u, 60); g.closePath(); }); g.fillStyle = PAPER; g.fillRect(-19 * u, -150 * u, 38 * u, 16 * u); g.fillRect(-19 * u, -122 * u, 38 * u, 8 * u); box(g, -34 * u, -56 * u, 68 * u, 90 * u, 14, INK, 5); box(g, -26 * u, -28 * u, 52 * u, 13 * u, 4, YEL, 4); });
      if (Math.abs(r) > 7 && up < .1) { const k = Math.sign(r); for (let i = 0; i < 6; i++) { const q = (s.t * 2.6 + i / 6) % 1; g.globalAlpha = 1 - q; disc(g, X - k * (74 + q * 110) * u, s.h - 60 * u - Math.sin(q * 3) * 70 * u, (9 + i) * u * (1 - q * .5), PAPER, 4); } g.globalAlpha = 1; }
    },
  };

  // ---------- LABIRINTO: tabuleiro que inclina, com uma bolinha para sentir o peso ----------
  SCENES.labirinto = {
    practice: () => ({ mode: 'tilt', btn: '' }),
    demo(t, s) { s.roll = Math.sin(t * 1.5) * 26; s.pitch = Math.cos(t * 1.1) * 20; if (s.touch) touchAt(s, s.w / 2 + s.roll * 3, s.h * .55 - s.pitch * 3, true); },
    draw(g, s) {
      const u = s.u, o = s.o, X = s.w / 2, Y = mix(s.top, s.h, .5), S = Math.min(s.w * .41, (s.h - s.top) * .4), a = go(o, 'r', clamp(s.roll, -38, 38), s.dt) * D, b = go(o, 'p', clamp(s.pitch, -38, 38), s.dt) * D;
      const P = (x, y, z) => { const x1 = x * Math.cos(a) + (z || 0) * Math.sin(a), z1 = -x * Math.sin(a) + (z || 0) * Math.cos(a), y1 = y * Math.cos(b) - z1 * Math.sin(b), z2 = y * Math.sin(b) + z1 * Math.cos(b), k = 1 / (1 - z2 * .28); return [X + x1 * S * k, Y + y1 * S * k]; };
      const quad = (x0, y0, x1, y1, z, fill, lw) => poly(g, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], fill, lw);
      o.x = o.x || 0; o.y = o.y === undefined ? .5 : o.y; o.vx = (o.vx || 0) + Math.sin(a) * 5 * s.dt; o.vy = (o.vy || 0) - Math.sin(b) * 5 * s.dt; const f = Math.pow(.35, s.dt); o.vx *= f; o.vy *= f; const px = o.x, py = o.y; o.x += o.vx * s.dt; o.y += o.vy * s.dt;
      const WALL = [[-.9, -.3, .25, -.2], [-.2, .22, .9, .32]], R = .1; for (const k of ['x', 'y']) if (Math.abs(o[k]) > .9 - R) { o[k] = Math.sign(o[k]) * (.9 - R); o['v' + k] *= -.35; }
      for (const w of WALL) if (o.x > w[0] - R && o.x < w[2] + R && o.y > w[1] - R && o.y < w[3] + R) { if (py <= w[1] - R || py >= w[3] + R) { o.y = py; o.vy *= -.35; } else { o.x = px; o.vx *= -.35; } }
      g.save(); g.translate(14 * u, 20 * u); quad(-1, -1, 1, 1, -.2, 'rgba(15,15,20,.28)', 0); g.restore();
      quad(-1.04, -1.04, 1.04, 1.04, -.12, DARK, 7); quad(-1, -1, 1, 1, 0, '#f3d19a', 7); quad(-.9, -.9, .9, .9, 0, '#fbe6bf', 4);
      for (const [x, y] of [[-.55, .55], [.6, -.55]]) { const q = P(x, y, 0); oval(g, q[0], q[1], S * .13 * Math.cos(a), S * .13 * Math.cos(b), 0, INK, 0); }
      const fl = P(-.6, -.62, 0); disc(g, fl[0], fl[1], S * .13, GRN, 4); for (const w of WALL) { quad(w[0], w[1], w[2], w[3], 0, DARK, 5); quad(w[0], w[1], w[2], w[3], .1, WOOD, 5); }
      const q = P(o.x, o.y, .1); oval(g, q[0] + 5 * u, q[1] + 9 * u, S * .1, S * .08, 0, 'rgba(15,15,20,.3)', 0); disc(g, q[0], q[1], S * .115, s.pc, 5); oval(g, q[0] - S * .04, q[1] - S * .05, S * .035, S * .022, -.6, 'rgba(255,255,255,.8)', 0);
      if (s.btn && !/carreg/i.test(s.btn) && s.hold) burst(g, q[0], q[1], S * .3, clamp(s.press / .4, 0, 1), YEL);
    },
  };

  // jogo novo sem desenho próprio: o celular inclina e o golpe varre
  const PLAIN = { practice: null, demo: null, draw(g, s) { const u = s.u, p = swingPose(s, [s.w / 2, mix(s.top, s.h, .62)], .9); if (s.touch && s.mode === 'point') aimBox(g, s, s.top + 6, s.h * .2); at(g, p.x, p.y, p.rot, 1, () => { box(g, -52 * u, -96 * u, 104 * u, 192 * u, 18, s.pc, 7); box(g, -40 * u, -76 * u, 80 * u, 140 * u, 6, SKIN, 5); }); if (typeof s.bar === 'number') gauge(g, 22, s.h - 42, s.w - 44, 24, s.bar, GRN); } };

  // o dedo na tela (ou o da demonstração)
  function finger(g, s) {
    const f = s.finger; if (!f) return;
    if (!f.ghost) { g.globalAlpha = .55; disc(g, f.x, f.y, 34, null, 9); g.lineWidth = 4; g.strokeStyle = PAPER; g.beginPath(); g.arc(f.x, f.y, 34, 0, TAU); g.stroke(); g.globalAlpha = 1; return; }
    if (f.down) { g.lineWidth = 4; g.strokeStyle = PAPER; g.beginPath(); g.arc(f.x, f.y, 27 + 4 * Math.sin(s.t * 9), 0, TAU); g.stroke(); }
    at(g, f.x, f.y, -.18, f.down ? .95 : 1.1, () => shape(g, PAPER, 5, () => { g.moveTo(-10, 0); g.arc(0, 0, 10, Math.PI, 0); g.lineTo(10, 30); g.quadraticCurveTo(38, 32, 38, 50); g.lineTo(34, 82); g.lineTo(-10, 82); g.quadraticCurveTo(-34, 58, -26, 48); g.quadraticCurveTo(-20, 42, -10, 52); g.closePath(); }));
  }
  // fundo de bolinhas, como na TV
  function dots(g, w, h, t) { g.fillStyle = 'rgba(15,15,20,.12)'; const q = 18, dy = (t * 8) % q; g.beginPath(); for (let y = -q + dy; y < h + q; y += q) for (let x = 6; x < w; x += q) g.rect(x, y, 2.6, 2.6); g.fill(); }

  return {
    has: id => !!SCENES[id], ids: () => Object.keys(SCENES), make: id => SCENES[id] || PLAIN, bow, sling,
    unit, wheel,
    render(g, scene, s) {
      s.u = unit(s.w, s.h, s.top); dots(g, s.w, s.h, s.dim ? 0 : s.t);
      g.save(); if (s.dim) g.globalAlpha = 1; scene.draw(g, s); g.restore(); g.globalAlpha = 1; if (!s.dim) finger(g, s);
    },
  };
})();
