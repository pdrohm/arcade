'use strict';
// TV dos jogos de movimento (shared/motion/engine.js). Roda na TV da sala (Chrome 47): ES5 puro, canvas 2D.
// Cada jogo chama MotionTV.register(id, jogo) no seu games/<id>/tv.js e só desenha o seu mundo; aqui ficam a
// câmera em perspectiva, as formas 3D, os bonecos, a interpolação, partículas, sons, placar, faixas e cartazes.
//
// Jogo (TV):
//   title, color      nome e cor da capa
//   bg                cor de fundo do canvas
//   lerp: ['x','y','z'] campos do estado que andam suave; angles: ['dir'] ângulos em radianos; snap: 3 (salto maior que isso = teleporte)
//   delay: 0.04       atraso do desenho (use 0.08 se hz = 30 na simulação)
//   camera(K, S, G, C) → { id, x, y, z, tx, ty, tz, fov, ease }   de onde olha e para onde. Muda de id = corte seco;
//                     mesmo id = desliza (ease por segundo, padrão 6; 0 = na hora). Sem camera = jogo 2D.
//   draw(K, S, G, C)  desenha. S = estado interpolado, G = visão do jogo (seats, turn…), C = cenário (scene) ou null
//   over(K, S, G, C)  por cima das partículas (medidores, textos)
//   fx(K, f, S, G)    efeito novo chegou
//   hud(slot, S, G)   → { text, out }  cartão da pessoa no alto (text curto)
//   S.clock = segundos → relógio no canto; S.info = 'texto' → etiqueta no rodapé
//
// Mundo: x direita, y cima, z para longe, em metros. Tela: K.W × K.H pixels.
// Formas (tudo com contorno de tinta quando faz sentido; cortam no plano da câmera):
//   K.p(x,y,z) → {x,y,s,d}  pixel, pixels por metro e distância (d <= 0: atrás da câmera)
//   K.poly([[x,y,z]…], cor, contorno, px)   K.floor(x0,z0,x1,z1,cor,contorno,y)   K.line(a,b,cor,metros)   K.path(pts,cor,metros)
//   K.box(x,y,z,w,h,d,cor,{top,side,stroke})   base no y, centro em x/z      K.cyl(x,y,z,r,h,cor,top)
//   K.disc(x,y,z,r,cor,contorno,eixo)  eixo 'y' deitado, 'z' de frente        K.ball(x,y,z,r,cor)   K.shade(x,z,r,alfa,y)
//   K.sprite(canvas,x,y,z,w,h)   K.person(slot,x,y,z,o)   K.sky(cima,baixo)   K.ground(cor)
//   K.put(x,y,z,fn) guarda para desenhar do mais longe ao mais perto; K.flush() desenha (chamado no fim de draw)
//   K.trail(id,x,y,z,cor,metros)   rastro. Partículas: K.burst(x,y,z,cor,n,vel,vida,tam,subida)  K.ring(x,y,z,cor,raio)  K.float(x,y,z,texto,cor)
// Jogos de mirar usam o plano 16×9: K.ux(u) (-8…8), K.uy(v) (-4.5…4.5), K.u = pixels por unidade; K.cursor(slot,u,v).
// Do Kit das arenas: K.text, K.pix, K.ell, K.faceCanvas, K.color, K.seat, K.sfx(nome), K.shake(px), K.time, K.dt.
(function () {
  var A = window.ARCADE, INK = '#0f0f14', B = null;
  function need(list, done) {   // carrega na ordem o que falta
    if (!list.length) return done();
    var it = list[0], rest = list.slice(1);
    if (window[it[0]]) return need(rest, done);
    var s = document.getElementById('js-' + it[0]), old = !!s;
    if (!old) { s = document.createElement('script'); s.id = 'js-' + it[0]; s.src = it[1]; }
    s.addEventListener('load', function () { need(rest, done); });
    if (!old) document.head.appendChild(s);
  }

  var Kit = null;
  function makeKit() {
    if (Kit) return;
    var P0 = B.Kit.prototype;
    Kit = function (canvas, game) { B.Kit.call(this, canvas, game); this.cam = null; this.camId = null; this.list = []; this.trails = {}; this.u = canvas.width / 16; this.focal = canvas.height; };
    var P = Kit.prototype = Object.create(P0);
    P.INK = INK;
    // ---- plano 16×9 ----
    P.ux = function (u) { return this.W / 2 + u * this.u; };
    P.uy = function (v) { return this.H / 2 - v * this.u; };
    P.cursor = function (slot, u, v, o) {
      o = o || {};
      var c = this.ctx, x = this.ux(u), y = this.uy(v), r = this.u * (o.r || 0.34), col = this.color(slot), on = o.on;
      if (o.raw) { x = u; y = v; }
      c.save(); c.translate(x, y); if (on) c.scale(0.8, 0.8);
      c.lineWidth = r * 0.5; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
      c.lineWidth = r * 0.26; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
      for (var i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = INK; c.fillRect(r * 0.62, -r * 0.13, r * 0.9, r * 0.26); c.fillStyle = col; c.fillRect(r * 0.7, -r * 0.06, r * 0.74, r * 0.12); }
      c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = r * 0.12; c.beginPath(); c.arc(0, 0, r * 0.14, 0, Math.PI * 2); c.fill(); c.stroke();
      c.restore();
      if (o.name) this.text(this.seat(slot).name, x, y + r * 2, this.u * 0.3, '#fff', 'center', INK);
    };
    // ---- câmera ----
    P.look = function (t) {
      var c = this.cam, k, f = ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov'], i;
      if (t.fov === undefined) t.fov = 50;
      if (!c || t.id !== this.camId || t.ease === 0) { c = this.cam = {}; for (i = 0; i < f.length; i++) c[f[i]] = t[f[i]]; this.camId = t.id; }
      else { k = 1 - Math.exp(-(t.ease || 6) * this.dt); for (i = 0; i < f.length; i++) c[f[i]] += (t[f[i]] - c[f[i]]) * k; }
      var fx = c.tx - c.x, fy = c.ty - c.y, fz = c.tz - c.z, m = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= m; fy /= m; fz /= m;
      var rm = Math.sqrt(fx * fx + fz * fz) || 1e-6, rx = fz / rm, rz = -fx / rm;
      this.F = [fx, fy, fz]; this.R = [rx, 0, rz];
      this.UP = [fy * rz, fz * rx - fx * rz, -fy * rx];   // cima = frente × direita
      this.focal = this.H / 2 / Math.tan(c.fov * Math.PI / 360);
    };
    P.cs = function (q) {   // mundo → câmera [direita, cima, frente]
      var c = this.cam, x = q[0] - c.x, y = q[1] - c.y, z = q[2] - c.z, R = this.R, U = this.UP, F = this.F;
      return [x * R[0] + z * R[2], x * U[0] + y * U[1] + z * U[2], x * F[0] + y * F[1] + z * F[2]];
    };
    P.p = function (x, y, z) {
      var q = this.cs([x, y, z]), d = q[2], s = this.focal / Math.max(0.05, d);
      return { x: this.W / 2 + q[0] * s, y: this.H / 2 - q[1] * s, s: s, d: d };
    };
    function clip(pts) {   // corta no plano perto da câmera
      var out = [], n = pts.length, N = 0.12;
      for (var i = 0; i < n; i++) {
        var a = pts[i], b = pts[(i + 1) % n], ia = a[2] > N, ib = b[2] > N, t;
        if (ia) out.push(a);
        if (ia !== ib) { t = (N - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]); }
      }
      return out;
    }
    P.trace = function (pts) {
      var q = [], i, c = this.ctx, s, W = this.W / 2, H = this.H / 2, x, y;
      for (i = 0; i < pts.length; i++) q.push(this.cs(pts[i]));
      q = clip(q); if (q.length < 3) return false;
      c.beginPath();
      for (i = 0; i < q.length; i++) { s = this.focal / q[i][2]; x = Math.max(-9000, Math.min(9000, W + q[i][0] * s)); y = Math.max(-9000, Math.min(9000, H - q[i][1] * s)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.closePath(); return true;
    };
    P.poly = function (pts, fill, stroke, lw) {
      if (!this.trace(pts)) return; var c = this.ctx;
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || Math.max(1.5, this.H * 0.004); c.lineJoin = 'round'; c.stroke(); }
    };
    P.floor = function (x0, z0, x1, z1, fill, stroke, y) { y = y || 0; this.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], fill, stroke); };
    P.line = function (a, b, color, w) { this.path([a, b], color, w); };
    // ponto do meio na tela (interpola 1/z, para os pedaços ficarem do mesmo tamanho em pixels)
    P.mid = function (a, b, t) { var z = 1 / (1 / a[2] + (1 / b[2] - 1 / a[2]) * t), k = Math.abs(b[2] - a[2]) > 1e-4 ? (z - a[2]) / (b[2] - a[2]) : t; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z]; };
    P.path = function (pts, color, w) {   // linha grossa: a grossura acompanha a distância
      var c = this.ctx, i, j, k, a, b, e, g, t, N = 0.12, sa, sb; c.strokeStyle = color; c.lineCap = 'round';
      for (i = 1; i < pts.length; i++) {
        a = this.cs(pts[i - 1]); b = this.cs(pts[i]);
        if (a[2] < N && b[2] < N) continue;
        if (a[2] < N) { t = (N - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]; }
        if (b[2] < N) { t = (N - b[2]) / (a[2] - b[2]); b = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t, N]; }
        k = Math.max(a[2], b[2]) / Math.min(a[2], b[2]) > 1.6 ? 6 : 1;   // passa perto da câmera: em pedaços, senão vira um borrão
        for (j = 0; j < k; j++) {
          e = this.mid(a, b, j / k); g = this.mid(a, b, (j + 1) / k); sa = this.focal / e[2]; sb = this.focal / g[2];
          c.lineWidth = Math.max(1, Math.min(this.H * 0.12, (w || 0.05) * (sa + sb) / 2));
          c.beginPath(); c.moveTo(this.W / 2 + e[0] * sa, this.H / 2 - e[1] * sa); c.lineTo(this.W / 2 + g[0] * sb, this.H / 2 - g[1] * sb); c.stroke();
        }
      }
    };
    P.disc = function (x, y, z, r, fill, stroke, axis, lw) {
      var pts = [], n = r > 3 ? 36 : 22, i, a, u, v;
      for (i = 0; i < n; i++) { a = i / n * Math.PI * 2; u = Math.cos(a) * r; v = Math.sin(a) * r; pts.push(axis === 'z' ? [x + u, y + v, z] : axis === 'x' ? [x, y + v, z + u] : [x + u, y, z + v]); }
      this.poly(pts, fill, stroke, lw);
    };
    P.box = function (x, y, z, w, h, d, color, o) {
      o = o || {};
      var x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h, c = this.cam, st = o.stroke === undefined ? INK : o.stroke, side = o.side || color, top = o.top || color, lw = o.lw;
      if (c.x < x0) this.poly([[x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]], side, st, lw);
      if (c.x > x1) this.poly([[x1, y, z0], [x1, y, z1], [x1, y1, z1], [x1, y1, z0]], side, st, lw);
      if (c.y > y1) this.poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, st, lw);
      if (c.y < y) this.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], side, st, lw);
      if (c.z < z0) this.poly([[x0, y, z0], [x1, y, z0], [x1, y1, z0], [x0, y1, z0]], color, st, lw);
      if (c.z > z1) this.poly([[x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]], color, st, lw);
    };
    P.cyl = function (x, y, z, r, h, color, top) {
      var a = this.p(x, y, z), b = this.p(x, y + h, z), c = this.ctx; if (a.d < 0.2 || b.d < 0.2) return;
      var k = Math.max(0.06, Math.min(1, Math.abs(this.cam.y - y - h) / Math.max(0.1, b.d))), ra = r * a.s, rb = r * b.s, lw = Math.max(1.5, this.H * 0.004);
      c.fillStyle = color; c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round';
      c.save(); c.translate(a.x, a.y); c.scale(1, k); c.beginPath(); c.arc(0, 0, ra, 0, Math.PI); c.restore();
      c.lineTo(b.x - rb, b.y); c.lineTo(b.x + rb, b.y); c.closePath(); c.fill(); c.stroke();
      this.ell(b.x, b.y, rb, rb * k); c.fillStyle = top || color; c.fill(); c.stroke();
    };
    P.ball = function (x, y, z, r, color, o) {
      var q = this.p(x, y, z), c = this.ctx, R = Math.max(2.2, r * q.s); if (q.d < 0.15) return; o = o || {};
      c.beginPath(); c.arc(q.x, q.y, R, 0, Math.PI * 2); c.fillStyle = color; c.fill();
      c.save(); c.clip(); c.fillStyle = 'rgba(15,15,20,.16)'; c.beginPath(); c.arc(q.x - R * 0.3, q.y - R * 0.35, R * 1.15, 0, Math.PI * 2); c.rect(q.x + R * 2, q.y - R * 2, -R * 4, R * 4); c.fill('evenodd'); if (o.mark) o.mark(c, q.x, q.y, R); c.restore();
      c.lineWidth = Math.max(1.2, Math.min(R * 0.22, this.H * 0.007)); c.strokeStyle = INK; c.beginPath(); c.arc(q.x, q.y, R, 0, Math.PI * 2); c.stroke();
      return q;
    };
    P.shade = function (x, z, r, alpha, y) { this.disc(x, (y || 0) + 0.005, z, r, 'rgba(15,15,20,' + (alpha === undefined ? 0.28 : alpha) + ')'); };
    P.sprite = function (img, x, y, z, w, h) { var q = this.p(x, y, z); if (q.d < 0.2) return; this.ctx.drawImage(img, q.x - w * q.s / 2, q.y - h * q.s, w * q.s, h * q.s); };
    P.sky = function (a, b) {
      var c = this.ctx, g = c.createLinearGradient(0, 0, 0, this.H * 0.6); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(-20, -20, this.W + 40, this.H + 40);
    };
    P.horizon = function () { var F = this.F, m = Math.sqrt(F[0] * F[0] + F[2] * F[2]) || 1e-6; return this.H / 2 + this.focal * F[1] / m; };
    P.ground = function (color) { var y = this.horizon(), c = this.ctx; c.fillStyle = color; c.fillRect(-20, y, this.W + 40, Math.max(0, this.H - y + 40)); };
    P.put = function (x, y, z, fn) { this.list.push({ d: this.cs([x, y, z])[2], fn: fn, i: this.list.length }); };
    P.flush = function () { var l = this.list, i; this.list = []; l.sort(function (a, b) { return b.d - a.d || a.i - b.i; }); for (i = 0; i < l.length; i++) l[i].fn(); };
    P.trail = function (id, x, y, z, color, w) {
      var t = this.trails[id] || (this.trails[id] = []), c = this.ctx, i, last = t[t.length - 1];
      if (last && Math.abs(last[0] - x) + Math.abs(last[1] - y) + Math.abs(last[2] - z) > 12) t.length = 0;
      t.push([x, y, z]); if (t.length > 16) t.shift();
      c.save(); for (i = 1; i < t.length; i++) { c.globalAlpha = i / t.length * 0.6; this.path([t[i - 1], t[i]], color, (w || 0.1) * i / t.length); } c.restore();
    };
    P.noTrail = function (id) { delete this.trails[id]; };

    // ---- boneco ----
    // o: h altura (1.7), back: de costas, arm / arm2: ângulo dos braços (graus; 0 = para baixo, 90 = direita da tela, 180 = para cima),
    //    reach: comprimento do braço (1), item: 'racket'|'paddle'|'club'|'bat'|'sword'|'rod'|'bow'|'glove'|'ball'|'dart', ia: ângulo do item (padrão = o do braço),
    //    lean: inclinação do corpo em graus, step: fase da passada (radianos; 0 = parado), crouch 0…1, alpha, flash, jump (m), shadow: false, ski: true
    P.person = function (slot, x, y, z, o) {
      o = o || {};
      var q = this.p(x, y + (o.jump || 0), z), c = this.ctx, h = (o.h || 1.7) * q.s, col = this.color(slot); if (q.d < 0.3) return;
      if (o.shadow !== false) this.shade(x, z, 0.38 * (o.h || 1.7) / 1.7, 0.26, y);
      var lw = Math.max(1.4, h * 0.022), cr = (o.crouch || 0) * h * 0.16, st = o.step ? Math.sin(o.step) : 0;
      function limb(x0, y0, x1, y1, w, fill) { c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = fill; c.stroke(); }
      c.save(); if (o.alpha !== undefined) c.globalAlpha = o.alpha;
      c.translate(q.x, q.y);
      if (o.ski) { limb(-h * 0.13, 0, -h * 0.13, h * 0.09, h * 0.05, '#ffce1f'); limb(h * 0.13, 0, h * 0.13, h * 0.09, h * 0.05, '#ffce1f'); }
      var hip = -h * 0.36 + cr;
      c.rotate((o.lean || 0) * Math.PI / 180 * 0.5);
      limb(-h * 0.07, hip, -h * (0.11 + 0.05 * (o.crouch || 0)), -h * 0.03 - Math.max(0, st) * h * 0.09, h * 0.085, '#2b2b36');
      limb(h * 0.07, hip, h * (0.11 + 0.05 * (o.crouch || 0)), -h * 0.03 - Math.max(0, -st) * h * 0.09, h * 0.085, '#2b2b36');
      c.rotate((o.lean || 0) * Math.PI / 180 * 0.5);
      var sh = -h * 0.63 + cr, L = h * 0.29 * (o.reach || 1), self = this;
      function arm(side, deg, item) {
        var a = deg * Math.PI / 180, hx = side * h * 0.14 + Math.sin(a) * L, hy = sh + Math.cos(a) * L;
        limb(side * h * 0.14, sh, hx, hy, h * 0.07, col);
        if (item) { c.save(); c.translate(hx, hy); c.rotate(-(o.ia === undefined ? deg : o.ia) * Math.PI / 180); self.item(item, h, lw, col); c.restore(); }
        c.beginPath(); c.arc(hx, hy, h * 0.05, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke();
      }
      var a1 = o.arm === undefined ? 20 : o.arm, a2 = o.arm2 === undefined ? -20 : o.arm2;
      if (!o.back) { arm(-1, a2, o.item2); }
      // corpo
      c.beginPath(); c.moveTo(-h * 0.17, sh - h * 0.05); c.lineTo(h * 0.17, sh - h * 0.05); c.lineTo(h * 0.13, hip + h * 0.05); c.lineTo(-h * 0.13, hip + h * 0.05); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = lw * 1.4; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke();
      c.fillStyle = 'rgba(15,15,20,.22)'; c.fillRect(-h * 0.135, hip - h * 0.02, h * 0.27, h * 0.06);
      if (o.back) { c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '900 ' + Math.round(h * 0.15) + 'px Archivo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(slot + 1), 0, sh + h * 0.08); arm(-1, a2, o.item2); }
      arm(1, a1, o.item);
      // cabeça
      var hy2 = sh - h * 0.2, R = h * 0.17;
      if (o.back) {
        c.beginPath(); c.arc(0, hy2, R, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = lw * 1.4; c.strokeStyle = INK; c.stroke();
        c.save(); c.clip(); c.fillStyle = 'rgba(15,15,20,.28)'; c.fillRect(-R, hy2 + R * 0.25, R * 2, R); c.restore();
        c.fillStyle = INK; c.beginPath(); c.arc(0, hy2 - R * 0.95, R * 0.14, 0, Math.PI * 2); c.fill();
      } else c.drawImage(this.faceCanvas(slot), -h * 0.21, hy2 - h * 0.22, h * 0.42, h * 0.42);
      if (o.flash) { c.globalAlpha = 0.6; c.fillStyle = '#fff'; c.fillRect(-h * 0.2, sh - h * 0.4, h * 0.4, h * 0.7); }
      c.restore();
      return q;
    };
    // objeto na mão: desenhado a partir da mão, com o comprimento para baixo (y+)
    P.item = function (k, h, lw, col) {
      var c = this.ctx, i;
      function bar(y0, y1, w, fill) { c.lineCap = 'round'; c.beginPath(); c.moveTo(0, y0); c.lineTo(0, y1); c.lineWidth = w + lw * 2; c.strokeStyle = INK; c.stroke(); c.lineWidth = w; c.strokeStyle = fill; c.stroke(); }
      if (k === 'racket') {
        bar(-h * 0.03, h * 0.16, h * 0.028, '#fff');
        c.save(); c.translate(0, h * 0.3); c.scale(0.78, 1); c.beginPath(); c.arc(0, 0, h * 0.14, 0, Math.PI * 2); c.restore(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
        c.lineWidth = lw * 0.6; c.strokeStyle = 'rgba(15,15,20,.5)'; c.beginPath(); for (i = -2; i <= 2; i++) { c.moveTo(i * h * 0.036, h * 0.2); c.lineTo(i * h * 0.036, h * 0.4); c.moveTo(-h * 0.09, h * (0.3 + i * 0.04)); c.lineTo(h * 0.09, h * (0.3 + i * 0.04)); } c.stroke();
        c.save(); c.translate(0, h * 0.3); c.scale(0.78, 1); c.beginPath(); c.arc(0, 0, h * 0.14, 0, Math.PI * 2); c.restore(); c.lineWidth = lw * 3; c.strokeStyle = INK; c.stroke(); c.lineWidth = lw * 1.3; c.strokeStyle = col; c.stroke();
      } else if (k === 'paddle') { bar(-h * 0.02, h * 0.06, h * 0.03, '#c98b4b'); c.beginPath(); c.arc(0, h * 0.15, h * 0.1, 0, Math.PI * 2); c.fillStyle = '#f0443a'; c.fill(); c.lineWidth = lw * 1.4; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'club') { bar(-h * 0.05, h * 0.5, h * 0.016, '#e4e2d9'); c.beginPath(); c.moveTo(-h * 0.02, h * 0.48); c.lineTo(h * 0.09, h * 0.5); c.lineTo(h * 0.08, h * 0.555); c.lineTo(-h * 0.02, h * 0.55); c.closePath(); c.fillStyle = '#55555e'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'bat') { c.beginPath(); c.moveTo(-h * 0.016, -h * 0.04); c.lineTo(h * 0.016, -h * 0.04); c.lineTo(h * 0.042, h * 0.44); c.quadraticCurveTo(0, h * 0.5, -h * 0.042, h * 0.44); c.closePath(); c.fillStyle = '#e0a458'; c.fill(); c.lineWidth = lw * 1.3; c.lineJoin = 'round'; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'sword') { bar(h * 0.06, h * 0.55, h * 0.04, '#e9f3ff'); bar(-h * 0.05, h * 0.04, h * 0.03, '#7a4a21'); c.fillStyle = '#ffce1f'; c.strokeStyle = INK; c.lineWidth = lw; c.fillRect(-h * 0.07, h * 0.035, h * 0.14, h * 0.035); c.strokeRect(-h * 0.07, h * 0.035, h * 0.14, h * 0.035); }
      else if (k === 'rod') { bar(-h * 0.06, h * 0.85, h * 0.012, '#c98b4b'); c.beginPath(); c.arc(h * 0.03, h * 0.05, h * 0.035, 0, Math.PI * 2); c.fillStyle = '#ffce1f'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'bow') { c.beginPath(); c.arc(-h * 0.12, 0, h * 0.27, -1.1, 1.1); c.lineWidth = lw * 3.4; c.strokeStyle = INK; c.stroke(); c.lineWidth = lw * 1.6; c.strokeStyle = '#c98b4b'; c.stroke(); c.lineWidth = lw * 0.7; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(0, -h * 0.24); c.lineTo(0, h * 0.24); c.stroke(); }
      else if (k === 'glove') { c.beginPath(); c.arc(0, h * 0.02, h * 0.095, 0, Math.PI * 2); c.fillStyle = '#f0443a'; c.fill(); c.lineWidth = lw * 1.4; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'ball') { c.beginPath(); c.arc(0, h * 0.05, h * 0.09, 0, Math.PI * 2); c.fillStyle = '#ff9a3c'; c.fill(); c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
      else if (k === 'dart') { bar(0, h * 0.12, h * 0.02, '#ffce1f'); }
    };

    // ---- partículas ----
    P.burst = function (x, y, z, color, n, speed, life, size, up) {
      for (var i = 0; i < n; i++) {
        var a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
        this.spawn({ kind: 'dot', x: x, y: y, z: z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: (up === undefined ? 4 : up) * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), color: color, g: 10 });
      }
    };
    P.ring = function (x, y, z, color, radius, life) { this.spawn({ kind: 'ring', x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, life: life || 0.45, size: radius, color: color, g: 0 }); };
    P.float = function (x, y, z, text, color) { this.spawn({ kind: 'text', x: x, y: y, z: z, vx: 0, vy: 0.9, vz: 0, life: 1.3, size: 0, text: text, color: color, g: 0 }); };
    // confete na tela (vitória)
    P.confetti = function (n) { var cs = ['#ffce1f', '#35d07f', '#3db4f2', '#f0443a', '#ff7ab8']; for (var i = 0; i < (n || 60); i++) this.spawn({ kind: 'conf', x: Math.random() * this.W, y: -Math.random() * this.H * 0.4, z: 0, vx: (Math.random() - 0.5) * this.W * 0.1, vy: this.H * (0.3 + Math.random() * 0.35), vz: 0, life: 2.6, size: this.H * (0.012 + Math.random() * 0.014), color: cs[i % 5], g: 0 }); };
    P.drawParts = function () {
      var c = this.ctx, dt = this.dt, i, p, k, q, r, flat = !this.cam;
      for (i = 0; i < this.parts.length; i++) {
        p = this.parts[i]; if (!p.on) continue;
        p.age += dt; if (p.age >= p.life) { p.on = false; continue; }
        k = 1 - p.age / p.life; p.x += p.vx * dt; p.vy -= p.g * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.kind === 'conf') { c.globalAlpha = Math.min(1, k * 3); c.fillStyle = p.color; c.save(); c.translate(p.x + Math.sin(p.age * 5 + i) * p.size, p.y); c.rotate(p.age * 4 + i); c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore(); continue; }
        if (!flat && p.y < 0.02 && p.g) { p.y = 0.02; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
        q = flat ? { x: this.ux(p.x), y: this.uy(p.y), s: this.u, d: 1 } : this.p(p.x, p.y, p.z); if (q.d < 0.2) continue;
        if (p.kind === 'dot' && this.three && !flat) this.debris(p, k, p.size * (0.5 + k * 0.5));
        else if (p.kind === 'dot') { c.fillStyle = p.color; c.globalAlpha = Math.min(1, k * 1.5); r = Math.max(2, p.size * q.s * (0.5 + k * 0.5)); c.fillRect(q.x - r / 2, q.y - r / 2, r, r); }
        else if (p.kind === 'ring') { c.globalAlpha = k; if (flat) { c.beginPath(); c.arc(q.x, q.y, p.size * (1 - k * 0.8) * q.s, 0, Math.PI * 2); c.strokeStyle = p.color; c.lineWidth = this.H * 0.01 * k + 1; c.stroke(); } else this.disc(p.x, p.y, p.z, p.size * (1 - k * 0.8), null, p.color, 'y', this.H * 0.01 * k + 1); }
        else if (p.kind === 'text') { c.globalAlpha = Math.min(1, k * 2); this.text(p.text, q.x, q.y, this.H * 0.055, p.color, 'center', INK); }
      }
      c.globalAlpha = 1;
    };
    // medidor vertical ou horizontal simples (v 0…1); zone: [de, até] faixa boa
    P.meter = function (x, y, w, h, v, color, zone) {
      var c = this.ctx, vert = h > w, lw = Math.max(2, this.H * 0.005); v = Math.max(0, Math.min(1, v));
      c.fillStyle = INK; c.fillRect(x + lw * 1.5, y + lw * 1.5, w, h); c.fillStyle = '#fff'; c.fillRect(x, y, w, h);
      if (zone) { c.fillStyle = '#b9f0cf'; if (vert) c.fillRect(x, y + h * (1 - zone[1]), w, h * (zone[1] - zone[0])); else c.fillRect(x + w * zone[0], y, w * (zone[1] - zone[0]), h); }
      c.fillStyle = color || '#ffce1f'; if (vert) c.fillRect(x, y + h * (1 - v), w, h * v); else c.fillRect(x, y, w * v, h);
      if (zone) { c.fillStyle = 'rgba(15,15,20,.35)'; if (vert) { c.fillRect(x, y + h * (1 - zone[1]) - 1, w, 2); c.fillRect(x, y + h * (1 - zone[0]) - 1, w, 2); } else { c.fillRect(x + w * zone[0] - 1, y, 2, h); c.fillRect(x + w * zone[1] - 1, y, 2, h); } }
      c.lineWidth = lw; c.strokeStyle = INK; c.strokeRect(x, y, w, h);
    };
    // etiqueta de papel com texto; align 'center' | 'left' | 'right'
    P.tag = function (str, x, y, size, fill, align) {
      var c = this.ctx, w, h = size * 1.7, x0; c.font = '900 ' + Math.round(size) + 'px Archivo, sans-serif'; w = c.measureText(str).width + size * 1.2;
      x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
      c.fillStyle = INK; c.fillRect(x0 + size * 0.16, y - h / 2 + size * 0.16, w, h); c.fillStyle = fill || '#fff'; c.fillRect(x0, y - h / 2, w, h);
      c.lineWidth = Math.max(2, size * 0.1); c.strokeStyle = INK; c.strokeRect(x0, y - h / 2, w, h);
      this.text(str, x0 + w / 2, y + size * 0.05, size, INK);
    };
  }

  // ---------- placar e faixas ----------
  function cards(K, S, G, game) {
    var c = K.ctx, W = K.W, H = K.H, n = G.seats.length, x0 = W * 0.012, free = W * (S.clock !== undefined && S.clock !== null ? 0.85 : 0.976), g = W * 0.008;
    var w = Math.min(W * 0.19, (free - g * (n - 1)) / n), h = H * 0.088, i;
    for (i = 0; i < n; i++) {
      var st = G.seats[i], info = game.hud ? game.hud(i, S, G) || {} : {}, x = x0 + i * (w + g), turn = G.turn === i && n > 1, y = H * 0.018 + (turn ? H * 0.01 : 0), sh = H * 0.007;
      c.save(); if (info.out) c.globalAlpha = 0.5;
      c.fillStyle = INK; c.fillRect(x + sh, y + sh, w, h); c.fillStyle = turn ? '#ffce1f' : '#fff'; c.fillRect(x, y, w, h);
      c.fillStyle = st.color; c.fillRect(x, y, h * 0.92, h);
      c.lineWidth = Math.max(2, H * (turn ? 0.007 : 0.0045)); c.strokeStyle = INK; c.strokeRect(x, y, w, h);
      c.drawImage(K.faceCanvas(i), x + h * 0.04, y + h * 0.06, h * 0.86, h * 0.86);
      var tx = x + h * 1.04, tw = w - h * 1.14, fs = h * 0.29, name = st.name || '';
      c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif';
      while (name.length > 2 && c.measureText(name).width > tw) name = name.slice(0, -2) + '…';
      K.text(name, tx, y + h * 0.27, fs, INK, 'left');
      if (info.text !== undefined) {
        var str = String(info.text); fs = h * 0.47; c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif';
        while (fs > h * 0.2 && c.measureText(str).width > tw) { fs -= 1; c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif'; }
        K.text(str, tx, y + h * 0.68, fs, INK, 'left');
      }
      c.restore();
    }
    if (S.clock !== undefined && S.clock !== null) {
      var t = Math.max(0, Math.ceil(S.clock)), m = Math.floor(t / 60), s = t % 60, cw = W * 0.105, cx = W - cw - W * 0.014;
      c.fillStyle = INK; c.fillRect(cx + 4, H * 0.018 + 4, cw, h); c.fillStyle = t <= 10 ? '#f0443a' : '#ffce1f'; c.fillRect(cx, H * 0.018, cw, h); c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(cx, H * 0.018, cw, h);
      K.text(m + ':' + (s < 10 ? '0' : '') + s, cx + cw / 2, H * 0.018 + h * 0.54, h * 0.6, INK);
    }
    if (S.info) K.tag(S.info, W / 2, H * 0.955, H * 0.033, '#fff');
  }
  function banner(K, title, sub, color, k, life) {
    var c = K.ctx, W = K.W, H = K.H, y = H * 0.235, sc = Math.min(1, k * 6), fs = H * 0.085, w, h = H * (sub ? 0.16 : 0.12);
    c.save(); c.globalAlpha = Math.min(1, (life - k) * 5);
    c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif'; w = c.measureText(title).width;
    while (w > W * 0.8) { fs *= 0.94; c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif'; w = c.measureText(title).width; }
    if (sub) { c.font = '900 ' + Math.round(H * 0.032) + 'px Archivo, sans-serif'; w = Math.max(w, c.measureText(sub).width); }
    w += H * 0.1;
    c.translate(W / 2, y); c.scale(sc, 1);
    c.fillStyle = INK; c.fillRect(-w / 2 + H * 0.01, -h / 2 + H * 0.01, w, h); c.fillStyle = color || '#ffce1f'; c.fillRect(-w / 2, -h / 2, w, h); c.lineWidth = H * 0.006; c.strokeStyle = INK; c.strokeRect(-w / 2, -h / 2, w, h);
    K.text(title, 0, sub ? -h * 0.13 : h * 0.03, fs, INK); if (sub) K.text(sub, 0, h * 0.3, H * 0.032, INK);
    c.restore();
  }

  // ---------- desenho geral ----------
  function Renderer(canvas, game) {
    this.canvas = canvas; this.game = game; this.K = new Kit(canvas, game); this.buf = []; this.G = null; this.seen = {}; this.dead = false; this.last = 0; this.phaseAt = 0; this.lastCount = -1;
    this.base = 0; this.baseAt = 0; this.ban = null; this.sayN = -1; this.turn = -1; this.pend = []; this.slow = 0; this.cap = 1280;
    this.go3();
    var self = this; this.resize(); this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);
    var raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame || function (f) { return setTimeout(f, 16); };
    function loop() { if (self.dead) return; try { self.draw(); } catch (e) { self.error = String(e && e.stack || e); if (!self.warned && window.console) { self.warned = true; console.error(self.error); } } raf(loop); }
    raf(loop);
  }
  // v2 em 3D (shared/motion/ink3d.js). Sem WebGL, ou se a máquina não aguentar, fica no desenho 2D
  Renderer.prototype.go3 = function () {
    if (!window.Ink3D || !window.Ink3D.ok()) return;
    try { window.Ink3D.attach(this.K); this.cap = 1920; } catch (e) { this.drop3(); }
  };
  Renderer.prototype.drop3 = function () {   // volta ao 2D: canvas novo, sem os ganchos do 3D
    var old = this.canvas, cv = old.cloneNode(false), K = this.K, k;
    if (K.drop3) K.drop3(); window.Ink3D.off(); if (old.parentNode) old.parentNode.replaceChild(cv, old);
    this.canvas = cv; this.K = new Kit(cv, this.game); for (k in { seats: 1, parts: 1, time: 1 }) if (K[k] !== undefined) this.K[k] = K[k];
    this.cap = 1280; this.resize();
  };
  Renderer.prototype.pace = function (ms) {   // lento por uns 3 s: primeiro baixa a resolução, depois larga o 3D
    if (document.hidden || ms > 400) return;
    this.slow = Math.max(0, this.slow + (ms > 42 ? 1 : -1.5)); if (this.slow < 70) return;
    this.slow = 0; if (this.cap > 1280) { this.cap = 1280; this.resize(); } else this.drop3();
  };
  Renderer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect(), w = Math.round(r.width) || 1280, h = Math.round(r.height) || 720, k = Math.min(1, this.cap / w), K = this.K;
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k); K.W = this.canvas.width; K.H = this.canvas.height; K.u = Math.min(K.W / 16, K.H / 9);
  };
  Renderer.prototype.reset = function () { this.buf = []; this.seen = {}; this.pend = []; this.ban = null; this.sayN = -1; this.turn = -1; this.K.clearParts(); this.K.trails = {}; this.K.cam = null; this.K.camId = null; };
  Renderer.prototype.update = function (G) {
    var old = this.G, K = this.K; this.G = G; K.seats = G.seats || [];
    if (!old || old.matchId !== G.matchId) this.reset();
    if (!old || old.phase !== G.phase) {
      this.phaseAt = Date.now();
      if (G.phase === 'outro') { B.sfx('win'); K.confetti(90); }
    }
    if (G.phase === 'countdown' && G.countdown !== this.lastCount) { this.lastCount = G.countdown; if (G.countdown > 0) B.sfx('count'); }
    if (G.phase === 'playing' && this.lastCount !== 0) { this.lastCount = 0; B.sfx('go'); }
    var S = G.world; if (!S) return;
    var last = this.buf[this.buf.length - 1], n = Date.now() / 1000;
    if (last && Math.abs(S.t - last.t) < 0.0001) return;
    if (last && S.t < last.t) this.buf = [];
    if (!this.buf.length) { this.base = S.t; this.baseAt = n; }
    else { var err = S.t - (this.base + n - this.baseAt); if (Math.abs(err) > 0.5) { this.base = S.t; this.baseAt = n; } else this.base += err * 0.1; }
    this.buf.push(S); if (this.buf.length > 14) this.buf.shift();
    var fx = S.fx || [], i;
    for (i = 0; i < fx.length; i++) if (!this.seen[fx[i].id]) { this.seen[fx[i].id] = 1; this.pend.push(fx[i]); }
    if (S.say && S.say.n !== this.sayN) { this.sayN = S.say.n; this.ban = { t: S.say.t, s: S.say.s, color: S.say.slot >= 0 ? K.color(S.say.slot) : S.say.color, at: Date.now(), life: 2 }; }
    if (G.phase === 'playing' && G.turn !== this.turn) {
      this.turn = G.turn;
      if (G.turn >= 0 && G.seats.length > 1 && G.seats[G.turn]) this.next = { t: 'VEZ DE ' + G.seats[G.turn].name.toUpperCase(), color: G.seats[G.turn].color, life: 1.6 };
    }
  };
  Renderer.prototype.state = function () {
    var b = this.buf, i, a, t; if (!b.length) return null;
    t = this.base + (Date.now() / 1000 - this.baseAt) - (this.game.delay || 0.04);
    if (t <= b[0].t) return b[0];
    for (i = 1; i < b.length; i++) if (b[i].t >= t) { a = b[i - 1]; return B.mix(a, b[i], Math.max(0, Math.min(1, (t - a.t) / Math.max(0.001, b[i].t - a.t))), this.game); }
    return b[b.length - 1];
  };
  Renderer.prototype.draw = function () {
    var K = this.K, c = K.ctx, G = this.G, game = this.game, n = Date.now(), W = K.W, H = K.H, i, C = (G && G.scene) || null;
    K.dt = this.last ? Math.min(0.05, (n - this.last) / 1000) : 0.016; this.last = n; K.time += K.dt;
    if (K.three) { if (K.screen3.lost) { this.drop3(); return; } this.pace(n - this.lastDraw); this.lastDraw = n; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = game.bg || '#1b2a3a'; c.fillRect(0, 0, W, H);
    if (!G) return;
    var S = this.state(), k = (n - this.phaseAt) / 1000;
    if (S) {
      // cenário novo ainda não chegou inteiro (o quadro rápido veio antes): espera
      if (game.camera) K.look(game.camera(K, S, G, C)); else K.cam = null;
      if (K.three) { K.sx = K.sy = 0; K.begin3(); }
      if (K.shakeAmt > 0.2) { K.sx = (Math.random() - 0.5) * K.shakeAmt; K.sy = (Math.random() - 0.5) * K.shakeAmt; c.translate(K.sx, K.sy); if (K.three) K.sync3(); K.shakeAmt *= Math.pow(0.02, K.dt); } else K.shakeAmt = 0;
      for (i = 0; i < this.pend.length; i++) if (game.fx) game.fx(K, this.pend[i], S, G);
      this.pend = [];
      game.draw(K, S, G, C); K.flush(); K.drawParts(); if (K.three) K.end3();
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
      if (G.phase !== 'ready' && G.phase !== 'loading' && G.phase !== 'results') { if (game.over) game.over(K, S, G, C); cards(K, S, G, game); }
    }
    if (G.phase === 'setup' || G.phase === 'results' || G.phase === 'ready') { c.fillStyle = 'rgba(15,15,20,0.5)'; c.fillRect(0, 0, W, H); }
    if (G.phase === 'loading') K.text('PREPARANDO…', W / 2, H / 2, H * 0.06, '#fff', 'center', INK);
    else if (G.phase === 'countdown' && G.countdown) { c.save(); c.translate(W / 2, H * 0.48); var sc = 1 + Math.max(0, 0.4 - k % 1); c.scale(sc, sc); K.pix(String(G.countdown), 0, 0, H * 0.32, '#ffce1f', 'center', INK); c.restore(); }
    else if (G.phase === 'playing') {
      if (this.ban && (n - this.ban.at) / 1000 > this.ban.life) this.ban = null;
      if (this.next && (!this.ban || (n - this.ban.at) / 1000 > 1.3)) { this.ban = this.next; this.ban.at = n; this.next = null; }
      if (this.ban) banner(K, this.ban.t, this.ban.s, this.ban.color, (n - this.ban.at) / 1000, this.ban.life);
      if (G.turnLeft !== null && G.turnLeft !== undefined && G.seats[G.turn]) K.tag(G.turnLeft ? G.seats[G.turn].name + ', é você! ' + G.turnLeft : 'O computador joga por ' + G.seats[G.turn].name, W / 2, H * 0.88, H * 0.04, '#f0443a');
    } else if (G.phase === 'outro' && G.final) {
      var w = G.final.winners, names = []; for (i = 0; i < w.length; i++) names.push(G.seats[w[i]].name);
      banner(K, G.seats.length < 2 ? 'FIM!' : names.length ? names.join(' e ').toUpperCase() + (names.length > 1 ? ' VENCERAM!' : ' VENCEU!') : 'FIM DE JOGO', G.seats.length < 2 ? G.final.scores[0] : '', names.length ? G.seats[w[0]].color : '#ffce1f', k, 99);
    }
  };
  Renderer.prototype.dispose = function () { this.dead = true; if (this.K.drop3) this.K.drop3(); window.removeEventListener('resize', this.onResize); };

  // ---------- cartazes HTML ----------
  function esc(s) { return A.esc ? A.esc(s) : String(s); }
  function face(p, px) { return A.avatar && A.avatar.svg ? '<span class="avatar" style="width:' + px + 'px;height:' + px + 'px">' + A.avatar.svg(p.av, p.color, px) + '</span>' : ''; }
  function chip(p, cls, extra) { return '<span class="bt-chip ' + (cls || '') + '" style="background:' + p.color + '">' + face(p, 44) + '<b>' + esc(p.name) + '</b>' + (extra || '') + '</span>'; }
  function logo(game, small) { return '<div class="bt-logo' + (small ? ' small' : '') + '" style="background-color:' + game.color + '">' + esc(game.title) + '</div>'; }
  function setupHtml(game, G) {
    var lv = G.levels[G.level] || G.levels[0], how = '', list = '', chips = '', i;
    for (i = 0; i < lv.how.length; i++) how += '<li>' + esc(lv.how[i]) + '</li>';
    if (G.levels.length > 1) for (i = 0; i < G.levels.length; i++) list += '<span class="bt-lv' + (i === G.level ? ' on' : '') + '">' + esc(G.levels[i].name) + '</span>';
    for (i = 0; i < G.roster.length; i++) chips += chip(G.roster[i]);
    for (i = 0; i < G.cpus; i++) chips += '<span class="bt-chip cpu"><b>CPU</b></span>';
    return '<div class="bt-card">' + logo(game) + '<div class="bt-levels">' + list + '</div><div class="bt-level"><h2>' + esc(lv.name) + '</h2><p>' + esc(lv.short) + '</p><ul>' + how + '</ul></div>' +
      '<div class="mt-grip">' + window.MotionGrips(G.grip) + '<span>' + esc(G.gripText) + '</span></div><div class="bt-chips">' + chips + '</div>' +
      '<div class="bt-hint">' + (G.error ? esc(G.error) : (G.length ? esc(G.length.label) + ': ' + esc(G.length.values[G.len]) + ' · ' : '') + 'o primeiro jogador escolhe e começa pelo celular') + '</div></div>';
  }
  function readyHtml(game, G) {
    var chips = '', i, p;
    for (i = 0; i < G.seats.length; i++) { p = G.seats[i]; if (!p.bot) chips += chip(p, p.ready ? 'ok' : '', '<i>' + (p.ready ? (p.touch ? 'NO DEDO' : 'PRONTO') : '…') + '</i>'); }
    return '<div class="mt-ready">' + logo(game, true) + '<div class="mt-grip">' + window.MotionGrips(G.grip) + '<span>' + esc(G.gripText) + '</span></div><h2>Aponte para a TV e toque em ESTOU PRONTO</h2><div class="bt-chips">' + chips + '</div></div>';
  }
  function resultsHtml(game, G) {
    var f = G.final || { order: [], winners: [], scores: {} }, out = '', i, p, champ;
    for (i = 0; i < f.order.length; i++) {
      p = G.seats[f.order[i]]; champ = f.winners.indexOf(p.slot) >= 0 && G.seats.length > 1;
      out += '<div class="bt-pod' + (champ || G.seats.length < 2 ? ' champ' : '') + '" style="background:' + p.color + '">' + (champ ? '<div class="bt-cup">🏆</div>' : '') + face(p, champ ? 150 : 90) + '<b>' + esc(p.name) + '</b><small class="big">' + esc(f.scores[p.slot] === undefined ? '' : f.scores[p.slot]) + '</small></div>';
    }
    return '<div class="bt-results">' + logo(game, true) + '<div class="bt-podium' + (f.order.length > 5 ? ' many' : '') + '">' + out + '</div><div class="bt-hint">Jogar de novo ou mudar pelo celular</div></div>';
  }

  function register(id, game) {
    game.lerp = game.lerp || ['x', 'y', 'z']; game.angles = game.angles || ['dir'];
    var renderer = null, overlayKey = '', readyId = null;
    function css(file, key) { if (document.getElementById(key)) return; var l = document.createElement('link'); l.id = key; l.rel = 'stylesheet'; l.href = file; document.head.appendChild(l); }
    function stop() { if (renderer) renderer.dispose(); renderer = null; overlayKey = ''; readyId = null; window.MotionTV.current = null; document.body.classList.remove('motion-tv'); }
    function overlay(G) {
      var el = document.getElementById('motion-overlay'), key = ''; if (!el) return;
      if (G.phase === 'setup') key = 's' + JSON.stringify([G.level, G.cpus, G.len, G.roster, G.error]); else if (G.phase === 'ready') key = 'r' + JSON.stringify(G.seats); else if (G.phase === 'results') key = 'f' + G.matchId;
      if (key === overlayKey) return; overlayKey = key;
      el.innerHTML = G.phase === 'setup' ? setupHtml(game, G) : G.phase === 'ready' ? readyHtml(game, G) : G.phase === 'results' ? resultsHtml(game, G) : '';
    }
    function refresh(c) {
      var G = c.G; if (!G) return;
      if (!renderer) { var cv = document.getElementById('motion-canvas'); if (cv && cv.getContext) renderer = new Renderer(cv, game); window.MotionTV.current = renderer; }
      if (renderer) renderer.update(G);
      if (G.phase === 'loading' && readyId !== G.matchId && renderer) { readyId = G.matchId; A.send({ t: 'mo-tv-ready', matchId: G.matchId }); }
      overlay(G);
    }
    A.register(id, { tv: {
      mount: function () { stop(); css('/shared/bash/tv.css', 'bash-tv-css'); css('/shared/motion/tv.css', 'motion-tv-css'); document.body.classList.add('motion-tv'); return '<div id="motion-stage"><canvas id="motion-canvas" width="1280" height="720"></canvas><div id="motion-overlay"></div></div>'; },
      html: function () { return { side: '' }; },
      after: refresh,
      frame: function (c) { if (renderer && c.G) renderer.update(c.G); },
      destroy: stop,
    } });
  }
  window.MotionTV = {
    current: null,
    register: function (id, game) { need([['BashTV', '/shared/bash/tv.js'], ['MotionGrips', '/shared/motion/grips.js'], ['Ink3D', '/shared/motion/ink3d.js']], function () { B = window.BashTV; makeKit(); register(id, game); }); },
  };
})();
