'use strict';
// Som do KART na TV: tudo sintetizado (Web Audio), nenhum arquivo. ES5, roda na TV de casa.
//   KartSound.update(g)  recebe o estado do jogo (20 vezes por segundo) e decide o que tocar
//   KartSound.stop()     desliga os motores (saiu do jogo)
// A TV pode não liberar áudio antes de um toque no controle remoto: sem áudio, o jogo segue mudo.
(function () {
  var audio = null, engines = {}, last = {}, karts = {}, seen = {}, seenCount = 0, phase = '', count = null, match = null;
  function ac() {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!audio && C) { try { audio = new C(); } catch (e) { audio = null; } }
    return audio;
  }
  // Pronto para tocar? Se está suspenso, pede para acordar e desiste deste som (senão todos tocam juntos depois).
  function ready() {
    var a = ac(); if (!a) return null;
    if (a.state === 'suspended') { try { a.resume(); } catch (e) { /* sem som */ } return null; }
    return a;
  }
  function tone(f0, f1, dur, type, vol, delay) {
    var a = ready(); if (!a) return;
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol, cutoff) {
    var a = ready(); if (!a) return;
    var n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0), i;
    for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    var s = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = cutoff; s.buffer = buf; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
  }
  var SFX = {
    count: function () { tone(440, 0, .16, 'square', .08); },
    go: function () { tone(880, 0, .4, 'square', .09); tone(1320, 0, .4, 'square', .05); },
    launch: function () { noise(.5, .25, 2600); tone(180, 900, .45, 'sawtooth', .07); },
    boost: function () { noise(.35, .16, 2200); tone(260, 780, .3, 'sawtooth', .05); },
    coin: function () { tone(988, 0, .07, 'square', .045); tone(1319, 0, .2, 'square', .045, .07); },
    spring: function () { tone(170, 760, .32, 'triangle', .13); tone(340, 1100, .26, 'square', .025, .04); },
    land: function () { noise(.14, .2, 500); tone(130, 55, .12, 'triangle', .1); },
    charge: function () { tone(700, 1050, .09, 'square', .035); },
    charge2: function () { tone(1050, 1570, .12, 'square', .04); },
    screech: function () { tone(820 + Math.random() * 160, 700, .1, 'sawtooth', .012); },
    hit: function () { tone(240, 80, .18, 'square', .09); noise(.1, .16, 2400); },
    boom: function () { noise(.55, .42, 700); tone(90, 30, .45, 'sawtooth', .12); },
    box: function () { tone(660, 0, .06, 'square', .05); tone(880, 0, .06, 'square', .05, .06); tone(1175, 0, .12, 'square', .05, .12); },
    use: function () { tone(520, 220, .14, 'triangle', .09); },
    fall: function () { tone(520, 70, .55, 'triangle', .11); },
    up: function () { tone(587, 880, .1, 'triangle', .06); },
    lap: function () { tone(784, 0, .1, 'square', .06); tone(1046, 0, .16, 'square', .06, .1); },
    lastlap: function () { var i; for (i = 0; i < 4; i++) tone(i % 2 ? 1046 : 784, 0, .09, 'square', .08, i * .1); tone(1318, 0, .3, 'square', .08, .4); },
    finish: function () { tone(523, 0, .12, 'square', .08); tone(659, 0, .12, 'square', .08, .11); tone(784, 0, .12, 'square', .08, .22); tone(1046, 0, .4, 'square', .08, .33); },
    win: function () { tone(392, 0, .14, 'triangle', .1); tone(523, 0, .14, 'triangle', .1, .14); tone(659, 0, .14, 'triangle', .1, .28); tone(784, 0, .5, 'triangle', .12, .42); tone(1046, 0, .5, 'square', .05, .42); }
  };
  function play(name, gap) {
    var now = Date.now(); if (now - (last[name] || 0) < (gap || 45)) return;
    last[name] = now; try { SFX[name](); } catch (e) { /* sem som */ }
  }
  // ---- motor: um oscilador grave por pessoa, com três "marchas" ------------------------------------------
  function engine(pid, k, people) {
    var a = ready(); if (!a) return;
    var e = engines[pid], sp = Math.max(0, k.speed || 0), gear = Math.min(2, Math.floor(sp / 16.5)), t = a.currentTime;
    if (!e) {
      e = engines[pid] = { o: a.createOscillator(), g: a.createGain(), f: a.createBiquadFilter() };
      e.o.type = 'sawtooth'; e.f.type = 'lowpass'; e.f.frequency.value = 420; e.g.gain.value = 0; e.o.connect(e.f); e.f.connect(e.g); e.g.connect(a.destination); e.o.start();
    }
    e.o.frequency.setTargetAtTime(52 + gear * 10 + (sp - gear * 16.5) * 3.5 + (k.boost > 0 ? 26 : 0) + (k.kart || 0) * 3, t, .06);
    e.g.gain.setTargetAtTime(k.respawn > 0 || k.finished ? 0 : (.028 + sp * .0007) / Math.sqrt(people), t, .08);
  }
  function quiet() {
    for (var pid in engines) { try { engines[pid].g.gain.value = 0; engines[pid].o.stop(); engines[pid].o.disconnect(); engines[pid].g.disconnect(); } catch (e) { /* já parou */ } }
    engines = {};
  }
  function reset() { quiet(); karts = {}; seen = {}; seenCount = 0; }
  function events(g) {
    var w = g.world, i, k, old, human = [], near = function (e) { for (var j = 0; j < human.length; j++) { var dx = human[j].x - e.x, dz = human[j].z - e.z; if (dx * dx + dz * dz < (e.type === 'coin' ? 16 : 900)) return true; } return false; };
    for (i = 0; i < w.karts.length; i++) if (!w.karts[i].bot) human.push(w.karts[i]);
    for (i = 0; i < w.effects.length; i++) {
      var e = w.effects[i]; if (seen[e.id]) continue; seen[e.id] = 1; seenCount++;
      if (!near(e)) continue;   // o que acontece só entre CPUs, longe de todo mundo, não faz barulho
      if (e.type === 'explosion') play('boom'); else if (e.type === 'hit') play('hit'); else if (e.type === 'boost') play('boost', 120); else if (e.type === 'launch') play('launch'); else if (e.type === 'coin') play('coin', 60); else if (e.type === 'spring') play('spring', 120); else if (e.type === 'land') play('land', 120);
    }
    if (seenCount > 600) { seen = {}; seenCount = 0; for (i = 0; i < w.effects.length; i++) seen[w.effects[i].id] = 1; }
    for (i = 0; i < human.length; i++) {
      k = human[i]; old = karts[k.pid];
      if (old) {
        if (k.item && k.item !== old.item) play('box'); else if (!k.item && old.item) play('use');
        if (k.respawn > 0 && !(old.respawn > 0)) play('fall');
        if (g.mode === 'race' && k.lap > old.lap) { if (k.finished) play('finish'); else play(k.lap === 2 ? 'lastlap' : 'lap'); }
        if (g.mode === 'race' && k.position < old.position && w.time > 2.5 && !k.finished) play('up', 400);
        if (k.driftDir && k.driftCharge >= .65 && old.driftCharge < .65) play('charge');
        if (k.driftDir && k.driftCharge >= 1.4 && old.driftCharge < 1.4) play('charge2');
      }
      if (k.driftDir && k.speed > 10) play('screech', 95);
      karts[k.pid] = { item: k.item, respawn: k.respawn, lap: k.lap, position: k.position, driftCharge: k.driftCharge || 0 };
      engine(k.pid, k, human.length);
    }
  }
  function update(g) {
    if (!g) return;
    if (g.matchId !== match) { match = g.matchId; reset(); }
    if (g.phase !== phase) {
      if (g.phase === 'playing' && phase === 'countdown') play('go');
      if (g.phase === 'results' && phase === 'playing') play('win');
      if (g.phase !== 'playing') quiet();
      phase = g.phase; count = null;
    }
    if (g.phase === 'countdown' && g.countdown !== count) { count = g.countdown; play('count'); }
    if (g.phase === 'playing' && g.world) { try { events(g); } catch (e) { /* o som nunca derruba o jogo */ } }
  }
  function unlock() { var a = ac(); if (a && a.state === 'suspended') { try { a.resume(); } catch (e) { /* sem som */ } } }
  window.addEventListener('keydown', unlock); window.addEventListener('click', unlock); window.addEventListener('touchstart', unlock);
  window.KartSound = { update: update, stop: function () { reset(); phase = ''; match = null; }, play: play };
})();
