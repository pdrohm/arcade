'use strict';
// TV dos jogos de arena (shared/bash/engine.js). Roda na TV da sala (Chrome 47): ES5 puro.
// Cada jogo chama BashTV.register(id, jogo) no seu games/<id>/tv.js. O jogo só desenha a arena;
// aqui ficam o canvas, a câmera 3/4, a interpolação entre quadros, partículas, tremor, sons,
// placar nos cantos, 3-2-1, faixa do fim da rodada e os cartazes (preparação e pódio).
//
// Jogo (TV):
//   title, color (cor da capa), arena(S) → { w, d } em unidades do mundo, tilt (0.5–1: achatamento da vista)
//   lerp: ['x','y','z'] campos que andam suave; angles: ['dir'] ângulos; snap: 3 (distância que é teleporte)
//   draw(K, S, G)   desenha a arena; S = estado interpolado; G = visão completa do jogo
//   fx(K, f, S)     efeito novo (explosão, gol…) chegou
//   hud(slot, S, K) → { text, bar (0–1), out } para o cartão do canto
// Duplas: K.duo diz se vale; K.team(slot) → 0|1|-1; K.tint(slot) = cor da dupla (ou da pessoa, sem duplas).
// Anúncio: K.shout('OURO!', '#ffce1f', 'pontos em dobro') cruza a arena por 1,7 s (use pouco).
//   K.char já desenha o anel na cor da dupla. K.fitText encolhe um texto até caber numa largura.
(function () {
  var A = window.ARCADE, INK = '#0f0f14', PAPER = '#f1f0ea';
  var DELAY = 0.04;   // desenha 40 ms atrás do quadro mais novo: chegam 60 por segundo, sobra folga para o Wi-Fi

  // ---------- som (sintetizado; a TV pode não liberar áudio antes de um toque) ----------
  var audio = null;
  function ac() {
    if (audio) return audio;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { audio = new C(); } catch (e) { audio = null; }
    return audio;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    var a = ac(); if (!a) return;
    if (a.state === 'suspended' && a.resume) { try { a.resume(); } catch (e) { /* sem som */ } }
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol || 0.08, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, cutoff) {
    var a = ac(); if (!a) return;
    var n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = cutoff || 900; s.buffer = buf; g.gain.value = vol || 0.25;
    s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  var SFX = {
    hit: function () { tone(220, 90, 0.12, 'square', 0.09); noise(0.06, 0.12, 2400); },
    bump: function () { tone(160, 70, 0.14, 'triangle', 0.16); },
    boom: function () { noise(0.55, 0.45, 700); tone(90, 30, 0.45, 'sawtooth', 0.12); },
    pop: function () { tone(520, 880, 0.08, 'square', 0.06); },
    pick: function () { tone(330, 520, 0.07, 'triangle', 0.08); },
    throw: function () { tone(500, 200, 0.12, 'triangle', 0.07); },
    jump: function () { tone(300, 640, 0.1, 'square', 0.05); },
    splash: function () { noise(0.4, 0.3, 1400); tone(400, 120, 0.3, 'sine', 0.08); },
    score: function () { tone(660, 0, 0.09, 'square', 0.07); tone(990, 0, 0.12, 'square', 0.07, 0.08); },
    goal: function () { tone(240, 120, 0.25, 'sawtooth', 0.1); tone(180, 90, 0.3, 'sawtooth', 0.08, 0.12); },
    paint: function () { tone(700 + Math.random() * 300, 0, 0.04, 'sine', 0.035); },
    zap: function () { tone(1200, 200, 0.18, 'sawtooth', 0.06); },
    out: function () { tone(500, 60, 0.6, 'triangle', 0.12); },
    count: function () { tone(440, 0, 0.12, 'square', 0.08); },
    go: function () { tone(880, 0, 0.3, 'square', 0.09); },
    win: function () { tone(523, 0, 0.14, 'square', 0.08); tone(659, 0, 0.14, 'square', 0.08, 0.13); tone(784, 0, 0.14, 'square', 0.08, 0.26); tone(1046, 0, 0.35, 'square', 0.08, 0.39); },
    tick: function () { tone(980, 0, 0.05, 'square', 0.05); },
    power: function () { tone(400, 1200, 0.25, 'triangle', 0.07); },
  };
  var lastSfx = {};
  function sfx(name) {
    var t = Date.now(); if (lastSfx[name] && t - lastSfx[name] < 45) return; lastSfx[name] = t;
    if (SFX[name]) { try { SFX[name](); } catch (e) { /* sem som */ } }
  }
  function unlock() { var a = ac(); if (a && a.state === 'suspended' && a.resume) { try { a.resume(); } catch (e) { /* */ } } }
  window.addEventListener('keydown', unlock); window.addEventListener('click', unlock); window.addEventListener('touchstart', unlock);

  // ---------- interpolação ----------
  function lerpAng(a, b, t) { var d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * t; }
  function mix(a, b, t, game) {
    if (!a || a === b) return b;
    if (b instanceof Array) {
      if (!(a instanceof Array) || !b.length || typeof b[0] !== 'object' || b[0] === null) return b;
      var byId = null, out = [], i;
      if (b[0].id !== undefined) { byId = {}; for (i = 0; i < a.length; i++) if (a[i] && a[i].id !== undefined) byId[a[i].id] = a[i]; }
      for (i = 0; i < b.length; i++) out.push(mix(byId ? byId[b[i].id] : a[i], b[i], t, game));
      return out;
    }
    if (typeof b !== 'object' || b === null || typeof a !== 'object' || a === null) return b;
    var o = {}, k, far = false, L = game.lerp, G = game.angles, snapD = game.snap || 3;
    if (typeof a.x === 'number' && typeof b.x === 'number' && typeof a.y === 'number' && typeof b.y === 'number') far = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > snapD;
    for (k in b) {
      var v = b[k];
      if (typeof v === 'number' && typeof a[k] === 'number' && !far) {
        if (L.indexOf(k) >= 0) o[k] = a[k] + (v - a[k]) * t;
        else if (G.indexOf(k) >= 0) o[k] = lerpAng(a[k], v, t);
        else o[k] = v;
      } else if (v && typeof v === 'object' && k !== 'fx') o[k] = mix(a[k], v, t, game);
      else o[k] = v;
    }
    return o;
  }

  // ---------- kit de desenho ----------
  function Kit(canvas, game) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.game = game;
    this.W = canvas.width; this.H = canvas.height; this.s = 40; this.ox = 0; this.oy = 0; this.tilt = 0.75;
    this.time = 0; this.dt = 0.016; this.shakeAmt = 0; this.parts = []; this.faces = {}; this.seats = [];
    for (var i = 0; i < 260; i++) this.parts.push({ on: false });
  }
  Kit.prototype.fit = function (w, d, tilt, box) {
    // box: área livre da tela em pixels { x, y, w, h }
    this.tilt = tilt || 0.75; this.aw = w; this.ad = d;
    var s = Math.min(box.w / w, box.h / (d * this.tilt + 1.2));
    this.s = s; this.ox = box.x + (box.w - w * s) / 2; this.oy = box.y + (box.h - d * s * this.tilt) / 2 + s * 0.6;
  };
  Kit.prototype.X = function (x) { return this.ox + x * this.s; };
  Kit.prototype.Y = function (y, z) { return this.oy + y * this.s * this.tilt - (z || 0) * this.s; };
  Kit.prototype.seat = function (slot) { return this.seats[slot] || { name: '?', color: '#94a3b8' }; };
  Kit.prototype.color = function (slot) { return this.seat(slot).color || '#94a3b8'; };
  Kit.prototype.team = function (slot) { var t = this.seat(slot).team; return this.duo && t !== undefined && t !== null ? t : -1; };
  Kit.prototype.tint = function (slot) { var t = this.team(slot); return t < 0 ? this.color(slot) : this.duo[t].color; };
  Kit.prototype.fitText = function (str, x, y, size, maxW, fill, align, stroke) {
    var c = this.ctx; c.font = '900 ' + Math.round(size) + 'px Archivo, sans-serif';
    var w = c.measureText(str).width; if (w > maxW) size = Math.max(8, size * maxW / w);
    this.text(str, x, y, size, fill, align, stroke);
  };
  Kit.prototype.sfx = sfx;
  // anúncio grande atravessando a arena (ouro, bola extra…): fica 1,7 s
  Kit.prototype.shout = function (text, color, sub) { this.say = { text: text, sub: sub || '', color: color || '#ffce1f', t: 0 }; };
  Kit.prototype.drawShout = function () {
    var q = this.say; if (!q) return;
    q.t += this.dt; if (q.t > 1.7) { this.say = null; return; }
    var c = this.ctx, W = this.W, H = this.H, k = q.t < 0.18 ? q.t / 0.18 : 1, o = q.t > 1.45 ? (q.t - 1.45) / 0.25 : 0, h = H * (q.sub ? 0.17 : 0.125);
    c.save(); c.translate(W / 2 + (1 - k) * -W + o * W, H * 0.27); c.rotate(-0.035);
    c.fillStyle = INK; c.fillRect(-W * 0.29 + 7, -h / 2 + 7, W * 0.58, h);
    c.fillStyle = q.color; c.fillRect(-W * 0.29, -h / 2, W * 0.58, h); c.lineWidth = 5; c.strokeStyle = INK; c.strokeRect(-W * 0.29, -h / 2, W * 0.58, h);
    this.fitText(q.text, 0, q.sub ? -h * 0.16 : h * 0.03, H * 0.085, W * 0.54, INK);
    if (q.sub) this.fitText(q.sub, 0, h * 0.29, H * 0.04, W * 0.54, INK);
    c.restore();
  };
  Kit.prototype.shake = function (px) { this.shakeAmt = Math.max(this.shakeAmt, px); };
  Kit.prototype.ell = function (cx, cy, rx, ry) { var c = this.ctx; c.save(); c.translate(cx, cy); c.scale(1, ry / rx); c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.restore(); };
  Kit.prototype.shadow = function (x, y, r, alpha) {
    var c = this.ctx; c.fillStyle = 'rgba(15,15,20,' + (alpha === undefined ? 0.28 : alpha) + ')';
    this.ell(this.X(x), this.Y(y, 0), r * this.s, r * this.s * this.tilt); c.fill();
  };
  // Boneco da pessoa (shared/avatar.js) pintado uma vez num canvas pequeno e reaproveitado.
  Kit.prototype.faceCanvas = function (slot) {
    var st = this.seat(slot), key = slot + ':' + st.color + ':' + (st.av ? st.av.join(',') : '');
    var f = this.faces[slot];
    if (f && f.key === key) return f.cv;
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var g = cv.getContext('2d');
    if (A && A.avatar && A.avatar.draw) { try { A.avatar.draw(g, st.av, st.color, 64, 64, 120); } catch (e) { cv = null; } } else cv = null;
    if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 128; g = cv.getContext('2d'); g.fillStyle = st.color; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 52, 0, Math.PI * 2); g.fill(); g.stroke(); }
    this.faces[slot] = { key: key, cv: cv };
    return cv;
  };
  // Personagem: sombra no chão, anel na cor da pessoa e o boneco por cima (pula com z).
  // o: { r (raio no mundo), squash, flash, alpha, dir, ring:false, size }
  Kit.prototype.char = function (slot, x, y, z, o) {
    o = o || {};
    var c = this.ctx, r = o.r || 0.5, s = this.s, sx = this.X(x), gy = this.Y(y, 0), sy = this.Y(y, z || 0);
    var size = (o.size || 2.5) * r * s, sq = o.squash || 0;
    c.save(); if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    if (o.ring !== false) {
      if (this.team(slot) >= 0) {   // duplas: anel mais grosso, na cor da dupla, com contorno
        this.ell(sx, gy, r * s * 1.15, r * s * 1.15 * this.tilt);
        c.lineWidth = Math.max(5, s * 0.2); c.strokeStyle = INK; c.stroke();
        c.lineWidth = Math.max(3, s * 0.12); c.strokeStyle = this.tint(slot); c.stroke();
      } else {
        c.lineWidth = Math.max(2, s * 0.07); c.strokeStyle = this.color(slot);
        this.ell(sx, gy, r * s * 1.05, r * s * 1.05 * this.tilt); c.stroke();
      }
    }
    var w = size * (1 + sq), h = size * (1 - sq);
    c.drawImage(this.faceCanvas(slot), sx - w / 2, sy - h * 0.92, w, h);
    if (o.flash) { c.globalAlpha = 0.55 * (o.alpha === undefined ? 1 : o.alpha); c.fillStyle = '#fff'; this.ell(sx, sy - h * 0.45, w * 0.4, h * 0.45); c.fill(); }
    c.restore();
  };
  // Seta curta no chão mostrando para onde a pessoa olha.
  Kit.prototype.facing = function (slot, x, y, dir, len) {
    var c = this.ctx, s = this.s, L = (len || 0.9);
    var x1 = this.X(x + Math.cos(dir) * L), y1 = this.Y(y + Math.sin(dir) * L, 0);
    var x0 = this.X(x + Math.cos(dir) * (L - 0.35)), y0 = this.Y(y + Math.sin(dir) * (L - 0.35), 0);
    var px = -Math.sin(dir) * 0.18 * s, py = Math.cos(dir) * 0.18 * s * this.tilt;
    c.fillStyle = this.color(slot); c.strokeStyle = INK; c.lineWidth = Math.max(1.5, s * 0.04);
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x0 + px, y0 + py); c.lineTo(x0 - px, y0 - py); c.closePath(); c.fill(); c.stroke();
  };
  // Caixa em 3/4: tampa + frente. size em unidades do mundo; z = altura da base.
  Kit.prototype.box = function (x, y, z, size, top, side, mark, markColor) {
    var c = this.ctx, s = this.s, h = size * s, w = size * s, td = size * s * this.tilt;
    var cx = this.X(x), base = this.Y(y + size / 2, z || 0);
    var lw = Math.max(1.5, s * 0.05);
    c.lineWidth = lw; c.strokeStyle = INK; c.lineJoin = 'round';
    c.fillStyle = side; c.fillRect(cx - w / 2, base - h, w, h); c.strokeRect(cx - w / 2, base - h, w, h);
    c.fillStyle = top; c.fillRect(cx - w / 2, base - h - td, w, td); c.strokeRect(cx - w / 2, base - h - td, w, td);
    if (mark) {
      c.fillStyle = markColor || INK; c.font = '900 ' + Math.round(h * (mark.length > 2 ? 0.34 : 0.55)) + 'px Archivo, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(mark, cx, base - h / 2 + 1);
    }
    return base - h - td;
  };
  Kit.prototype.text = function (str, x, y, size, fill, align, stroke) {
    var c = this.ctx; c.font = '900 ' + Math.round(size) + 'px Archivo, sans-serif'; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = Math.max(3, size * 0.16); c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = fill || INK; c.fillText(str, x, y);
  };
  Kit.prototype.pix = function (str, x, y, size, fill, align, stroke) {
    var c = this.ctx; c.font = '700 ' + Math.round(size) + 'px "Pixelify Sans", monospace'; c.textAlign = align || 'center'; c.textBaseline = 'middle';
    if (stroke) { c.lineWidth = Math.max(3, size * 0.18); c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(str, x, y); }
    c.fillStyle = fill || INK; c.fillText(str, x, y);
  };
  // partículas no espaço do mundo (x, y no chão, z para cima)
  Kit.prototype.spawn = function (o) {
    for (var i = 0; i < this.parts.length; i++) { var p = this.parts[i]; if (!p.on) { for (var k in o) p[k] = o[k]; p.on = true; p.age = 0; return p; } }
    return null;
  };
  Kit.prototype.burst = function (x, y, z, color, n, speed, life, size, up) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      this.spawn({ kind: 'dot', x: x, y: y, z: z || 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (up === undefined ? 4 : up) * (0.5 + Math.random()), life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), color: color, g: 14 });
    }
  };
  Kit.prototype.ring = function (x, y, color, radius, life) { this.spawn({ kind: 'ring', x: x, y: y, z: 0, vx: 0, vy: 0, vz: 0, life: life || 0.45, size: radius, color: color, g: 0 }); };
  Kit.prototype.float = function (x, y, z, text, color) { this.spawn({ kind: 'text', x: x, y: y, z: z || 1, vx: 0, vy: 0, vz: 1.4, life: 1, size: 0, text: text, color: color, g: 0 }); };
  Kit.prototype.drawParts = function () {
    var c = this.ctx, dt = this.dt, s = this.s;
    for (var i = 0; i < this.parts.length; i++) {
      var p = this.parts[i]; if (!p.on) continue;
      p.age += dt; if (p.age >= p.life) { p.on = false; continue; }
      var k = 1 - p.age / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= p.g * dt; p.z += p.vz * dt; if (p.z < 0 && p.g) { p.z = 0; p.vz *= -0.35; p.vx *= 0.7; p.vy *= 0.7; }
      var X = this.X(p.x), Y = this.Y(p.y, p.z);
      if (p.kind === 'dot') { c.fillStyle = p.color; c.globalAlpha = Math.min(1, k * 1.5); var r = p.size * s * (0.5 + k * 0.5); c.fillRect(X - r / 2, Y - r / 2, r, r); }
      else if (p.kind === 'ring') { c.globalAlpha = k; c.strokeStyle = p.color; c.lineWidth = Math.max(2, s * 0.12 * k); var rr = p.size * (1 - k * 0.8) * s; this.ell(X, Y, rr, rr * this.tilt); c.stroke(); }
      else if (p.kind === 'text') { c.globalAlpha = Math.min(1, k * 2); this.text(p.text, X, Y, s * 0.6, p.color, 'center', INK); }
    }
    c.globalAlpha = 1;
  };
  Kit.prototype.clearParts = function () { for (var i = 0; i < this.parts.length; i++) this.parts[i].on = false; };

  // ---------- desenho geral ----------
  function hudCard(K, slot, G, S, game, x, y, w, h, right) {
    var c = K.ctx, st = K.seat(slot), info = game.hud ? game.hud(slot, S, K) || {} : {};
    var out = !!info.out, u = h / 10;
    c.save(); c.globalAlpha = out ? 0.55 : 1;
    c.fillStyle = INK; c.fillRect(x + u * 0.6, y + u * 0.6, w, h);
    c.fillStyle = '#fff'; c.fillRect(x, y, w, h);
    if (K.team(slot) >= 0) { c.fillStyle = K.tint(slot); c.fillRect(x, y, w, h * 0.36); }
    c.fillStyle = st.color; c.fillRect(right ? x + w - u * 1.3 : x, y, u * 1.3, h);
    c.lineWidth = Math.max(2, u * 0.35); c.strokeStyle = INK; c.strokeRect(x, y, w, h);
    var fx = right ? x + w - u * 1.3 - h * 0.86 : x + u * 1.3 + u * 0.4;
    c.drawImage(K.faceCanvas(slot), fx, y + h * 0.08, h * 0.84, h * 0.84);
    // área de texto: nome em cima; troféus e número no meio; barra embaixo
    var ax = right ? x + u * 0.8 : fx + h * 0.84 + u * 0.6, aw = (right ? fx - u * 0.6 : x + w - u * 0.8) - ax;
    // o nome encolhe até caber (e, no limite, é cortado)
    var name = (st.name || '').replace(/^CPU /, ''), fs = u * 2.6;
    c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif';
    while (fs > u * 2.1 && c.measureText(name).width > aw) { fs -= u * 0.1; c.font = '900 ' + Math.round(fs) + 'px Archivo, sans-serif'; }
    while (name.length > 3 && c.measureText(name).width > aw) { name = name.slice(0, -2) + '…'; }
    K.text(name, right ? ax + aw : ax, y + h * 0.2, fs, INK, right ? 'right' : 'left');
    var pipR = u * 0.7, nt = G.target || 2;
    for (var i = 0; i < nt; i++) {
      var px = right ? ax + aw - pipR - i * pipR * 2.6 : ax + pipR + i * pipR * 2.6, py = y + h * 0.51;
      c.beginPath(); c.arc(px, py, pipR, 0, Math.PI * 2); c.fillStyle = i < (st.wins || 0) ? '#ffce1f' : '#e4e2d9'; c.fill(); c.lineWidth = Math.max(1.5, u * 0.22); c.strokeStyle = INK; c.stroke();
    }
    var hasBar = info.bar !== undefined;
    if (info.text !== undefined) {
      // números em Archivo: na fonte de pixel o 5 parece um S
      if (hasBar) K.fitText(String(info.text), right ? ax : ax + aw, y + h * 0.52, u * 2.3, aw - pipR * 2.7 * nt, INK, right ? 'left' : 'right');
      else K.fitText(String(info.text), right ? ax + aw : ax, y + h * 0.8, u * 3.1, aw, INK, right ? 'right' : 'left');
    }
    if (hasBar) {
      var bx = ax, by = y + h * 0.68, bw = aw, bh = u * 1.7, v = Math.max(0, Math.min(1, info.bar));
      c.fillStyle = '#e4e2d9'; c.fillRect(bx, by, bw, bh);
      c.fillStyle = info.barColor || (v > 0.5 ? '#35d07f' : v > 0.25 ? '#ffce1f' : '#f0443a'); c.fillRect(right ? bx + bw * (1 - v) : bx, by, bw * v, bh);
      c.lineWidth = Math.max(1.5, u * 0.22); c.strokeStyle = INK; c.strokeRect(bx, by, bw, bh);
    }
    if (out) { c.globalAlpha = 1; c.strokeStyle = '#f0443a'; c.lineWidth = u * 0.6; c.beginPath(); c.moveTo(x + u, y + u); c.lineTo(x + w - u, y + h - u); c.stroke(); }
    c.restore();
  }
  // painel com sombra dura (o cartão da casa), centrado em (cx, cy)
  function panel(K, cx, cy, w, h, color) {
    var c = K.ctx, d = K.H * 0.012;
    c.fillStyle = INK; c.fillRect(cx - w / 2 + d, cy - h / 2 + d, w, h);
    c.fillStyle = color; c.fillRect(cx - w / 2, cy - h / 2, w, h);
    c.lineWidth = K.H * 0.007; c.strokeStyle = INK; c.strokeRect(cx - w / 2, cy - h / 2, w, h);
  }
  function whoText(G, slots) {
    var names = [];
    if (G.teams && slots.length) return G.teams[(G.seats[slots[0]] || {}).team || 0].name;
    for (var i = 0; i < slots.length; i++) names.push((G.seats[slots[i]] || {}).name);
    return names.join(' e ');
  }
  // fim da rodada: faixa no alto (o lance continua à vista), bonecos de quem venceu pulando e confete
  function banner(K, G, k) {
    var c = K.ctx, W = K.W, H = K.H, won = G.roundWinners || [], champ = G.champions && G.champions.length, i;
    var color = won.length ? (G.teams ? K.tint(won[0]) : K.color(won[0])) : '#e4e2d9';
    var w = W * 0.62, h = H * (champ ? 0.22 : 0.17), cy = H * 0.21 - Math.max(0, 1 - k * 5) * H * 0.4;
    c.save(); c.translate(W / 2, cy); c.rotate(-0.012); c.translate(-W / 2, -cy);
    panel(K, W / 2, cy, w, h, color);
    var n = Math.min(4, won.length), fs = h * 0.92, left = W / 2 - w / 2 + h * 0.12, used = n ? fs * (1 + (n - 1) * 0.62) : 0;
    for (i = 0; i < n; i++) c.drawImage(K.faceCanvas(won[i]), left + i * fs * 0.62, cy - fs * 0.52 - Math.abs(Math.sin(k * 6 + i)) * h * 0.14, fs, fs);
    var tx = W / 2 + used / 2, tw = w - used - h * 0.45;
    K.fitText(won.length ? whoText(G, won).toUpperCase() : 'EMPATE', tx, cy - h * 0.13, h * 0.42, tw, INK);
    K.fitText(champ ? 'GANHOU O TROFÉU!' : won.length ? 'VENCEU A RODADA ' + G.roundNo : 'NINGUÉM PONTUA NESTA RODADA', tx, cy + h * 0.27, h * (champ ? 0.24 : 0.2), tw, INK);
    c.restore();
  }
  // cartão antes da rodada: arena e regra em uma linha; no Sorteio os nomes giram antes de parar
  function introCard(K, G, k) {
    var c = K.ctx, W = K.W, H = K.H, lv = G.levels[G.level] || {}, spin = G.mix && k < 0.7, real = G.levels.length - 1;
    var name = spin ? (G.levels[Math.floor(k * 14) % real] || lv).name : lv.name;
    var slide = Math.max(0, 1 - k * 6), cx = W / 2 - slide * W, cy = H * 0.46, w = W * 0.7, h = H * 0.36;
    c.save();
    panel(K, cx, cy, w, h, spin ? '#f1f0ea' : '#ffce1f');
    var tag = (G.mix ? 'SORTEIO · ' : '') + 'RODADA ' + (G.roundNo || 1), ts = H * 0.042;
    c.font = '900 ' + Math.round(ts) + 'px Archivo, sans-serif';
    var tw = c.measureText(tag).width + ts * 1.2;
    c.fillStyle = INK; c.fillRect(cx - tw / 2, cy - h / 2 - ts * 0.8, tw, ts * 1.6);
    K.text(tag, cx, cy - h / 2, ts, '#ffce1f');
    K.fitText((name || '').toUpperCase(), cx, cy - h * 0.16, H * 0.12, w * 0.92, INK);
    if (!spin) K.fitText(lv.rule || '', cx, cy + h * 0.17, H * 0.046, w * 0.93, INK);
    if (G.teams) {
      for (var t = 0; t < 2; t++) {
        var sl = G.teams[t].slots, bx = cx + (t ? 1 : -1) * w * 0.24, by = cy + h * 0.5;
        panel(K, bx, by, w * 0.44, H * 0.075, G.teams[t].color);
        K.fitText((G.seats[sl[0]] || {}).name + ' + ' + (G.seats[sl[1]] || {}).name, bx, by, H * 0.04, w * 0.41, INK);
      }
      K.text('×', cx, cy + h * 0.5, H * 0.07, '#fff', 'center', INK);
    }
    c.restore();
  }
  var CONFETTI = ['#ffce1f', '#35d07f', '#3db4f2', '#f0443a', '#ff8a3d', '#ff7ac0'];
  function makeConfetti(n) {
    var out = [];
    for (var i = 0; i < n; i++) out.push({ x: Math.random(), y: -Math.random() * 0.7, v: 0.28 + Math.random() * 0.3, w: 0.006 + Math.random() * 0.007, a: Math.random() * 6, c: CONFETTI[i % CONFETTI.length] });
    return out;
  }

  function Renderer(canvas, game) {
    this.canvas = canvas; this.game = game; this.K = new Kit(canvas, game);
    this.buf = []; this.G = null; this.seen = {}; this.dead = false; this.last = 0; this.phaseAt = 0; this.phase = ''; this.lastCount = -1;
    this.base = 0; this.baseAt = 0;
    var self = this;
    this.resize();
    this.onResize = function () { self.resize(); };
    window.addEventListener('resize', this.onResize);
    var raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
    this.raf = raf;
    // um erro no desenho de um quadro não pode parar a TV: avisa uma vez no console e segue
    function loop() { if (self.dead) return; try { self.draw(); } catch (e) { if (!self.warned && window.console) { self.warned = true; console.error(e); } } raf(loop); }
    raf(loop);
  }
  Renderer.prototype.resize = function () {
    var r = this.canvas.getBoundingClientRect(), w = Math.round(r.width) || 1280, h = Math.round(r.height) || 720;
    var scale = Math.min(1, 1280 / w);
    this.canvas.width = Math.round(w * scale); this.canvas.height = Math.round(h * scale);
    this.K.W = this.canvas.width; this.K.H = this.canvas.height;
  };
  Renderer.prototype.update = function (G) {
    var prevPhase = this.G ? this.G.phase : '';
    this.G = G; this.K.seats = G.seats || []; this.K.duo = G.teams || null;
    if (G.phase !== prevPhase) { this.phase = G.phase; this.phaseAt = Date.now(); if (G.phase === 'countdown' || G.phase === 'loading') { this.buf = []; this.seen = {}; this.K.clearParts(); this.K.say = null; } if (G.phase === 'roundEnd') { sfx((G.roundWinners || []).length ? 'win' : 'out'); this.confetti = (G.roundWinners || []).length ? makeConfetti(G.champions && G.champions.length ? 90 : 45) : null; } }
    if (G.phase === 'countdown' && !G.intro && !this.numAt) this.numAt = Date.now();
    if (G.phase !== 'countdown' || G.intro) { this.numAt = 0; if (G.phase === 'countdown') this.lastCount = -1; }
    if (G.phase === 'countdown' && !G.intro && G.countdown !== this.lastCount) { this.lastCount = G.countdown; if (G.countdown > 0) sfx('count'); }
    if (G.phase === 'playing' && this.lastCount !== 0) { this.lastCount = 0; sfx('go'); }
    var S = G.world; if (!S) return;
    var last = this.buf[this.buf.length - 1];
    if (last && S.t < last.t - 0.001) { this.buf = []; this.seen = {}; }
    if (last && Math.abs(S.t - last.t) < 0.0001 && last.fx && S.fx && last.fx.length === S.fx.length) return;
    var nowS = Date.now() / 1000;
    if (!this.buf.length) { this.base = S.t; this.baseAt = nowS; }
    else {
      // relógio da TV seguindo o do servidor sem saltos: corrige 10% do erro a cada quadro novo
      var est = this.base + (nowS - this.baseAt), err = S.t - est;
      if (Math.abs(err) > 0.5) { this.base = S.t; this.baseAt = nowS; } else this.base += err * 0.1;
    }
    this.buf.push(S); if (this.buf.length > 12) this.buf.shift();
    var fx = S.fx || [];
    for (var i = 0; i < fx.length; i++) if (!this.seen[fx[i].id]) { this.seen[fx[i].id] = 1; this.pendingFx = this.pendingFx || []; this.pendingFx.push(fx[i]); }
  };
  Renderer.prototype.state = function () {
    var b = this.buf; if (!b.length) return null;
    var t = this.base + (Date.now() / 1000 - this.baseAt) - DELAY;
    if (t <= b[0].t) return b[0];
    for (var i = 1; i < b.length; i++) if (b[i].t >= t) { var a = b[i - 1], k = (t - a.t) / Math.max(0.001, b[i].t - a.t); return mix(a, b[i], Math.max(0, Math.min(1, k)), this.game); }
    return b[b.length - 1];
  };
  Renderer.prototype.draw = function () {
    var K = this.K, c = K.ctx, G = this.G, game = this.game, now = Date.now();
    K.dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016; this.last = now; K.time += K.dt;
    var W = K.W, H = K.H;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = game.bg || '#1b2a3a'; c.fillRect(0, 0, W, H);
    if (!G) return;
    var S = this.state();
    if (S) {
      var ar = game.arena(S) || { w: 16, d: 16 };
      K.fit(ar.w, ar.d, ar.tilt || game.tilt || 0.75, { x: W * 0.17, y: H * 0.05, w: W * 0.66, h: H * 0.9 });
      if (K.shakeAmt > 0.2) { c.translate((Math.random() - 0.5) * K.shakeAmt, (Math.random() - 0.5) * K.shakeAmt); K.shakeAmt *= Math.pow(0.02, K.dt); } else K.shakeAmt = 0;
      if (this.pendingFx && game.fx) { for (var i = 0; i < this.pendingFx.length; i++) game.fx(K, this.pendingFx[i], S); }
      this.pendingFx = null;
      game.draw(K, S, G);
      K.drawParts();
      c.setTransform(1, 0, 0, 1, 0, 0);
      var seats = G.seats || [], cw = W * 0.158, ch = H * 0.135, pos = game.hudPos || [[0, 0], [1, 0], [0, 1], [1, 1]];
      for (var s = 0; s < seats.length; s++) {
        var p = pos[s] || pos[0];
        hudCard(K, s, G, S, game, p[0] ? W - cw - W * 0.012 : W * 0.008, p[1] ? H - ch - H * 0.025 : H * 0.02, cw, ch, !!p[0]);
      }
      if (S.clock !== undefined && S.clock !== null) {
        // relógio em Archivo (na fonte de pixel o 2 parece 8); nos 10 s finais ele pulsa, bipa e a borda da tela pisca
        var t = Math.max(0, Math.ceil(S.clock)), m = Math.floor(t / 60), ss = t % 60, label = m + ':' + (ss < 10 ? '0' : '') + ss;
        var hot = t <= 10 && t > 0 && G.phase === 'playing', beat = hot ? 1 - (Math.max(0, t - S.clock)) : 0;
        if (hot && this.lastTick !== t) { this.lastTick = t; sfx('tick'); }
        if (!hot) this.lastTick = -1;
        if (hot) { c.globalAlpha = 0.25 + 0.55 * beat; c.strokeStyle = '#f0443a'; c.lineWidth = H * 0.03; c.strokeRect(0, 0, W, H); c.globalAlpha = 1; }
        var z = hot ? 1.25 + beat * 0.2 : 1, kw = W * 0.105 * z, kh = H * 0.075 * z;
        c.fillStyle = INK; c.fillRect(W / 2 - kw / 2 + 4, H * 0.012 + 4, kw, kh);
        c.fillStyle = t <= 10 ? '#f0443a' : '#ffce1f'; c.fillRect(W / 2 - kw / 2, H * 0.012, kw, kh);
        c.lineWidth = 3; c.strokeStyle = INK; c.strokeRect(W / 2 - kw / 2, H * 0.012, kw, kh);
        K.text(hot ? String(t) : label, W / 2, H * 0.012 + kh * 0.54, kh * 0.74, t <= 10 ? '#fff' : INK);
      }
    }
    if (G.phase === 'playing') K.drawShout(); else K.say = null;
    var k = (now - this.phaseAt) / 1000;
    if (G.phase === 'results' || G.phase === 'setup') { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = 'rgba(15,15,20,0.55)'; c.fillRect(0, 0, W, H); }
    if (G.phase === 'countdown' && G.intro) introCard(K, G, k);
    else if (G.phase === 'countdown') {
      var n = G.countdown || 3, kn = (now - (this.numAt || now)) / 1000;
      c.save(); var sc = 1 + Math.max(0, 0.4 - kn % 1);
      c.translate(W / 2, H * 0.46); c.scale(sc, sc);
      K.text(String(n), 0, 0, H * 0.34, '#ffce1f', 'center', INK);
      c.restore();
    } else if (G.phase === 'playing' && k < 0.8) {
      c.save(); c.globalAlpha = Math.max(0, 1 - k / 0.8); K.text('JÁ!', W / 2, H * 0.45, H * 0.25, '#35d07f', 'center', INK); c.restore();
    } else if (G.phase === 'roundEnd') {
      if (this.confetti) {
        for (var q = 0; q < this.confetti.length; q++) {
          var f = this.confetti[q]; f.y += f.v * K.dt; f.a += K.dt * 5;
          var fw = f.w * W, fh = fw * (0.3 + 0.7 * Math.abs(Math.sin(f.a)));
          c.fillStyle = f.c; c.fillRect((f.x + Math.sin(f.a * 0.6) * 0.01) * W, f.y * H, fw, fh);
        }
      }
      banner(K, G, k);
    } else if (G.phase === 'loading') {
      K.text('PREPARANDO A ARENA…', W / 2, H / 2, H * 0.06, '#fff', 'center', INK);
    }
  };
  Renderer.prototype.dispose = function () { this.dead = true; window.removeEventListener('resize', this.onResize); };

  // ---------- cartazes HTML ----------
  function esc(s) { return A.esc ? A.esc(s) : String(s); }
  function face(av, color, px) { return A.avatar && A.avatar.svg ? '<span class="avatar" style="width:' + px + 'px;height:' + px + 'px">' + A.avatar.svg(av, color, px) + '</span>' : ''; }
  function chip(p, extra) { return '<span class="bt-chip" style="background:' + p.color + '">' + face(p.av, p.color, 44) + '<b>' + esc(p.name) + '</b>' + (extra || '') + '</span>'; }
  function setupHtml(game, G) {
    var lv = G.levels[G.level] || G.levels[0], how = '', i, list = '';
    for (i = 0; i < lv.how.length; i++) how += '<li>' + esc(lv.how[i]) + '</li>';
    for (i = 0; i < G.levels.length; i++) list += '<span class="bt-lv' + (i === G.level ? ' on' : '') + '">' + esc(G.levels[i].name) + '</span>';
    var btns = '', ctl = G.controls || { buttons: [] };
    btns += '<span class="bt-key stick">✥</span><b>' + (ctl.stick === 'grid' ? 'pular de casa em casa' : ctl.stick === 'axis' ? 'andar no seu gol' : 'andar') + '</b>';
    for (i = 0; i < ctl.buttons.length; i++) btns += '<span class="bt-key k' + ctl.buttons[i].id + '">' + ctl.buttons[i].id.toUpperCase() + '</span><b>' + esc(ctl.buttons[i].label.toLowerCase()) + '</b>';
    var chips = '', cells = [], n = G.cpu ? 4 : G.roster.length;
    for (i = 0; i < n; i++) cells.push(G.roster[i] ? chip(G.roster[i]) : '<span class="bt-chip cpu"><b>CPU</b></span>');
    if (G.teams) {
      for (i = 0; i < 2; i++) {
        var sl = G.teams[i].slots;
        chips += (i ? '<b class="bt-vs">×</b>' : '') + '<span class="bt-team" style="background:' + G.teams[i].color + '"><b>' + esc(G.teams[i].name) + '</b>' + (cells[sl[0]] || '') + (cells[sl[1]] || '') + '</span>';
      }
    } else chips = cells.join('');
    return '<div class="bt-card">' +
      '<div class="bt-logo" style="background-color:' + game.color + '">' + esc(game.title) + '</div>' +
      '<div class="bt-levels">' + list + '</div>' +
      '<div class="bt-level"><h2>' + esc(lv.name) + '</h2><p>' + esc(lv.short) + '</p><ul>' + how + '</ul></div>' +
      '<div class="bt-keys">' + btns + '</div>' +
      '<div class="bt-chips">' + chips + '</div>' +
      '<div class="bt-hint">' + (G.error ? esc(G.error) : (G.target > 1 ? G.target + ' rodadas valem o troféu' : '1 rodada vale o troféu') + ' · o 1º jogador começa pelo celular') + '</div>' +
      '</div>';
  }
  function resultsHtml(game, G) {
    var seats = G.seats.slice().sort(function (a, b) { return b.wins - a.wins; }), out = '', prizes = '', i;
    function rounds(n) { return n ? n + ' rodada' + (n === 1 ? '' : 's') : 'quase lá'; }
    if (G.teams) {
      var order = G.seats[G.teams[1].slots[0]].wins > G.seats[G.teams[0].slots[0]].wins ? [1, 0] : [0, 1];
      for (i = 0; i < 2; i++) {
        var T = G.teams[order[i]], a = G.seats[T.slots[0]], b = G.seats[T.slots[1]], ok = G.champions.indexOf(a.slot) >= 0;
        out += '<div class="bt-pod duo' + (ok ? ' champ' : '') + '" style="background:' + T.color + '">' + (ok ? '<div class="bt-cup">🏆</div>' : '') +
          '<div class="bt-pair">' + face(a.av, a.color, 120) + face(b.av, b.color, 120) + '</div><b>' + esc(T.name) + '</b><em>' + esc(a.name) + ' + ' + esc(b.name) + '</em><small>' + rounds(a.wins) + '</small></div>';
      }
    } else {
      for (i = 0; i < seats.length; i++) {
        var p = seats[i], champ = G.champions.indexOf(p.slot) >= 0;
        out += '<div class="bt-pod' + (champ ? ' champ' : '') + '" style="background:' + p.color + '">' + (champ ? '<div class="bt-cup">🏆</div>' : '') + face(p.av, p.color, champ ? 150 : 90) + '<b>' + esc((p.name || '').replace(/^CPU /, '')) + '</b><small>' + rounds(p.wins) + '</small></div>';
      }
    }
    var aw = G.awards || [];
    for (i = 0; i < aw.length; i++) {
      var w = G.seats[aw[i].slot] || {};
      prizes += '<div class="bt-prize"><i style="background:' + w.color + '">' + face(w.av, w.color, 60) + '</i><div><b>' + esc(aw[i].t) + '</b><span>' + esc(w.name || '') + '</span><small>' + esc(aw[i].s) + '</small></div></div>';
    }
    return '<div class="bt-results"><div class="bt-logo small" style="background-color:' + game.color + '">' + esc(game.title) + '</div><div class="bt-podium">' + out + '</div>' + (prizes ? '<div class="bt-prizes">' + prizes + '</div>' : '') + '<div class="bt-hint">Revanche ou outra arena pelo celular</div></div>';
  }

  function register(id, game) {
    game.lerp = game.lerp || ['x', 'y', 'z']; game.angles = game.angles || ['dir'];
    var renderer = null, overlayKey = '', readyId = null;
    function css() {
      if (document.getElementById('bash-tv-css')) return;
      var l = document.createElement('link'); l.id = 'bash-tv-css'; l.rel = 'stylesheet'; l.href = '/shared/bash/tv.css'; document.head.appendChild(l);
    }
    function stop() { if (renderer) renderer.dispose(); renderer = null; overlayKey = ''; readyId = null; document.body.classList.remove('bash-tv'); }
    function overlay(G) {
      var el = document.getElementById('bash-overlay'); if (!el) return;
      var key = G.phase === 'setup' ? 'setup:' + JSON.stringify([G.level, G.cpu, G.target, G.roster, G.error, G.teams]) : G.phase === 'results' ? 'res:' + G.matchId : '';
      if (key === overlayKey) return; overlayKey = key;
      el.innerHTML = G.phase === 'setup' ? setupHtml(game, G) : G.phase === 'results' ? resultsHtml(game, G) : '';
    }
    function refresh(c) {
      var G = c.G; if (!G) return;
      if (!renderer) { var cv = document.getElementById('bash-canvas'); if (cv && cv.getContext) renderer = new Renderer(cv, game); }
      if (renderer) renderer.update(G);
      if (G.phase === 'loading' && readyId !== G.matchId && renderer) { readyId = G.matchId; A.send({ t: 'bash-tv-ready', matchId: G.matchId }); }
      overlay(G);
    }
    A.register(id, { tv: {
      mount: function () { stop(); css(); document.body.classList.add('bash-tv'); return '<div id="bash-stage"><canvas id="bash-canvas" width="1280" height="720"></canvas><div id="bash-overlay"></div></div>'; },
      html: function () { return { side: '' }; },
      after: refresh,
      frame: function (c) { if (renderer && c.G) renderer.update(c.G); },
      destroy: stop,
    } });
  }
  window.BashTV = { register: register, Kit: Kit, mix: mix, sfx: sfx };
})();
