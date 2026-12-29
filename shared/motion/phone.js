// Celular dos jogos de movimento (shared/motion/engine.js). Celular moderno: fica fora do test/tv-compat.js.
// Cada jogo chama MotionPhone.register(id, { title, color }) no seu games/<id>/phone.js.
// Telas: preparação, "pegue assim e toque em PRONTO" (liga o giroscópio e marca o centro), controle em
// tela cheia e pódio. A tela inteira é o botão: dá para jogar olhando só para a TV.
// Sem giroscópio (endereço http, permissão negada, computador) cai no modo toque: arrastar e dar petelecos.
(() => {
  const A = window.ARCADE;
  const GAP = 33, BEAT = 100;
  const CSS = `
  .mp-hero{padding:18px 16px 16px;border:3px solid #0f0f14;box-shadow:5px 5px 0 #0f0f14;background-image:radial-gradient(rgba(15,15,20,.16) 1.2px,transparent 1.3px);background-size:9px 9px;margin-bottom:16px}
  .mp-hero .tag{font-family:'JetBrains Mono',monospace;font-size:12px;letter-spacing:.08em}
  .mp-hero h1{margin:10px 0 0;font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:40px;line-height:.92;overflow-wrap:anywhere}
  .mp-hero p{margin:10px 0 0;font-size:16px;font-weight:700;line-height:1.3}
  .mp-block{margin-bottom:16px;padding:14px;background:#fff;border:3px solid #0f0f14;box-shadow:5px 5px 0 #0f0f14}
  .mp-block h3{margin:0 0 10px;font-size:15px;font-weight:900;font-stretch:125%;text-transform:uppercase;display:flex;justify-content:space-between;align-items:baseline}
  .mp-block h3 small{font:700 11px 'JetBrains Mono',monospace;color:#55555e}
  .mp-block h4{margin:14px 0 8px;font-size:13px;font-weight:800;color:#3a3a42}
  .mp-levels{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .mp-lv{text-align:left;padding:10px;border:3px solid #0f0f14;background:#fff;box-shadow:3px 3px 0 #0f0f14;font-family:inherit;color:#0f0f14;border-radius:0}
  .mp-lv b{display:block;font-size:15px;font-weight:900;text-transform:uppercase;font-stretch:115%}
  .mp-lv small{display:block;margin-top:4px;font-size:12px;font-weight:600;line-height:1.25;color:#3a3a42}
  .mp-lv.sel{background:#ffce1f;transform:translate(2px,2px);box-shadow:1px 1px 0 #0f0f14}
  .mp-lv:disabled,.mp-seg button:disabled{opacity:1}
  .mp-seg{display:flex;gap:8px}
  .mp-seg button{flex:1;min-width:0;padding:12px 4px;border:3px solid #0f0f14;background:#fff;font:900 15px 'Archivo',sans-serif;text-transform:uppercase;box-shadow:3px 3px 0 #0f0f14;color:#0f0f14;border-radius:0}
  .mp-seg button.sel{background:#3db4f2;transform:translate(2px,2px);box-shadow:1px 1px 0 #0f0f14}
  .mp-how{margin:0;padding-left:20px}.mp-how li{font-size:15px;font-weight:600;line-height:1.4;margin-bottom:4px}
  .mp-grip{display:flex;gap:12px;align-items:center;margin-top:12px;padding-top:12px;border-top:3px dashed rgba(15,15,20,.2);font-size:15px;font-weight:800;line-height:1.3}
  .mp-grip svg{width:84px;height:84px;flex:none}
  .mp-seat{display:flex;align-items:center;gap:8px;padding:6px 0;font-weight:800}
  .mp-seat .cpu{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;background:#e4e2d9;border:2px solid #0f0f14;font:700 10px 'JetBrains Mono',monospace}
  .mp-start{position:sticky;bottom:10px;z-index:5}
  .mp-note{margin:10px 0;font-size:14px;font-weight:600;color:#55555e;text-align:center}
  .mp-warn{margin:0 0 14px;padding:12px;background:#ffce1f;border:3px solid #0f0f14;font-size:14px;font-weight:700;line-height:1.35}
  .mp-err{margin:0 0 14px;padding:12px;background:#f0443a;border:3px solid #0f0f14;font-weight:800}
  .mp-pod{display:flex;align-items:center;gap:10px;padding:10px;margin-bottom:8px;border:3px solid #0f0f14;font-weight:900}
  .mp-pod .n{font:700 22px 'Pixelify Sans',monospace;width:34px}
  .mp-pod b{flex:1;font-size:18px;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis}
  .mp-pod.me{box-shadow:4px 4px 0 #0f0f14}
  body.motion-pad{overflow:hidden;overscroll-behavior:none}
  #mp-pad,#mp-pad *{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;box-sizing:border-box}
  #mp-pad{position:fixed;inset:0;height:100vh;height:100dvh;z-index:1000;touch-action:none;color:#0f0f14;font-family:'Archivo',sans-serif;background:#f1f0ea;
    display:flex;flex-direction:column;gap:10px;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
  #mp-pad .top{display:flex;align-items:center;gap:8px}
  #mp-pad .who{display:flex;align-items:center;gap:6px;height:42px;padding:0 12px 0 4px;background:var(--pc);border:3px solid #0f0f14;font-weight:900;flex:1;min-width:0;overflow:hidden;white-space:nowrap}
  #mp-pad .sys{height:42px;min-width:44px;padding:0 10px;border:3px solid #0f0f14;background:#fff;font:900 14px 'Archivo',sans-serif;box-shadow:3px 3px 0 #0f0f14;color:#0f0f14;border-radius:0}
  #mp-pad .sys i{display:block;width:15px;height:15px;margin:auto;background:#0f0f14}
  #mp-pad .sys.stop{background:#f0443a}
  #mp-pad .st{min-height:26px;text-align:center;font:900 20px 'Archivo',sans-serif;text-transform:uppercase;overflow:hidden;text-overflow:ellipsis}
  #mp-pad .area{position:relative;flex:1;min-height:0;border:4px solid #0f0f14;border-radius:26px;background:#fff;box-shadow:6px 6px 0 #0f0f14;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;overflow:hidden;touch-action:none}
  #mp-pad .area.live{background:var(--gc)}
  #mp-pad .area.down{transform:translate(5px,5px);box-shadow:1px 1px 0 #0f0f14;background:#ffce1f}
  #mp-pad .area.flash{background:#35d07f}
  #mp-pad .area svg{width:min(42vw,26vh);height:min(42vw,26vh)}
  #mp-pad .area b{font-weight:900;font-stretch:120%;text-transform:uppercase;font-size:clamp(30px,10.5vw,54px);line-height:.95;text-align:center;overflow-wrap:anywhere}
  #mp-pad .area p{margin:0;font-size:17px;font-weight:700;line-height:1.3;text-align:center;max-width:22em}
  #mp-pad .area p:empty{display:none}
  #mp-pad .dot{position:absolute;width:54px;height:54px;margin:-27px 0 0 -27px;border-radius:50%;border:4px solid #0f0f14;background:var(--pc);display:none;pointer-events:none}
  #mp-pad .bar{height:18px;border:3px solid #0f0f14;background:#fff;visibility:hidden}
  #mp-pad .bar i{display:block;height:100%;width:0;background:#35d07f}
  #mp-pad .pads{display:flex;gap:10px}
  #mp-pad .pads:empty{display:none}
  #mp-pad .pads button,#mp-pad .low button{flex:1;border:4px solid #0f0f14;border-radius:16px;box-shadow:4px 4px 0 #0f0f14;background:#3db4f2;color:#0f0f14;font:900 22px 'Archivo',sans-serif;text-transform:uppercase;padding:0 4px;height:68px;touch-action:none}
  #mp-pad .pads button.on{transform:translate(3px,3px);box-shadow:1px 1px 0 #0f0f14}
  #mp-pad .low{display:flex;gap:10px}
  #mp-pad .low button{height:50px;font-size:15px;background:#fff;touch-action:manipulation}
  #mp-pad .fire{display:none;height:92px;border:4px solid #0f0f14;border-radius:22px;box-shadow:6px 6px 0 #0f0f14;background:#35d07f;font:900 28px 'Archivo',sans-serif;text-transform:uppercase;color:#0f0f14;touch-action:none}
  #mp-pad .fire.on{transform:translate(5px,5px);box-shadow:1px 1px 0 #0f0f14}
  #mp-pad.offline .area{background:#f0443a}
  #mp-pad .count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#ffce1f;font:700 150px 'Pixelify Sans',monospace}
  #mp-pad .go{width:100%;padding:22px 10px;border:4px solid #0f0f14;border-radius:22px;background:#35d07f;box-shadow:6px 6px 0 #0f0f14;font:900 30px 'Archivo',sans-serif;text-transform:uppercase;color:#0f0f14}
  @media (orientation:landscape) and (max-height:520px){#mp-pad .area svg{display:none}#mp-pad .pads button{height:52px}}`;

  const grip = k => window.MotionGrips(k);

  function css() {
    if (document.getElementById('motion-phone-css')) return;
    const st = document.createElement('style'); st.id = 'motion-phone-css'; st.textContent = CSS; document.head.appendChild(st);
  }
  const vib = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (err) { /* opcional */ } };
  // o celular também faz barulho: a bola bate na SUA mão (o áudio é liberado no toque em PRONTO)
  let audio = null;
  function wakeAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (err) { audio = null; } }
  function tone(f0, f1, dur, type, vol, delay) {
    if (!audio || audio.state !== 'running') return;
    const t = audio.currentTime + (delay || 0), o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + .02);
  }
  const FEEL = {
    hit: () => { vib(35); tone(420, 120, .09, 'square', .3); }, good: () => { vib(50); tone(620, 900, .12, 'square', .25); },
    great: () => { vib([40, 40, 90]); tone(660, 660, .1, 'square', .25); tone(990, 1300, .2, 'square', .25, .1); },
    bad: () => { vib([90, 50, 90]); tone(220, 90, .3, 'sawtooth', .22); }, tick: () => { vib(12); tone(900, 700, .03, 'square', .15); },
    win: () => { vib([60, 50, 60, 50, 160]); [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .16, 'square', .22, i * .13)); },
    pull: () => { vib([30, 30, 30, 30, 60]); tone(160, 300, .2, 'triangle', .3); }, whoosh: () => { vib(18); tone(300, 800, .1, 'triangle', .12); },
  };
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (err) { /* sem armazenamento */ } return null; };

  // ---------- controle ----------
  class Pad {
    constructor(root, ctx) {
      const S = window.MotionSensor, clamp = S.clamp;
      this.S = S; this.root = root; this.matchId = ctx.G.matchId; this.dead = false; this.connected = true; this.ready = false; this.touch = false;
      this.det = new S.Detector(); this.mode = 'idle'; this.hold = false; this.keys = new Set(); this.n = Math.floor(Math.random() * 9e5) + 1; this.shot = null; this.shotAt = 0;
      this.ax = 0; this.ay = 0; this.off = 0; this.offY = 0; this.yaw = 0; this.pitch = 0; this.roll = 0; this.pull = 0; this.spd = 0; this.last = 0; this.dirty = false;
      this.sens = clamp(Number(store('motion-sens')) || 1, .6, 1.8); this.det.gain = this.sens;
      this.abort = new AbortController(); const o = { signal: this.abort.signal };
      const cap = (el, id) => { try { el.setPointerCapture(id); } catch (err) { /* toque sintético */ } };
      const area = this.area = root.querySelector('.area'), dot = this.dot = root.querySelector('.dot'), fire = root.querySelector('.fire');
      // ---- toque ----
      this.finger = null;
      const at = e => { const r = area.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width, h: r.height, t: performance.now() }; };
      area.addEventListener('pointerdown', e => {
        if (!this.ready || this.finger || e.target.closest('.go')) return;
        e.preventDefault(); cap(area, e.pointerId);
        const p = at(e); this.finger = { id: e.pointerId, p0: p, log: [p], ax: this.ax, ay: this.ay, fired: false };
        if (!this.touch || this.mode === 'club' || this.mode === 'throw' || (this.mode !== 'point' && this.mode !== 'tilt')) this.setHold(true);
        if (this.touch) { this.moveDot(p); if (this.mode === 'punch') this.fireShot({ p: .7, x: p.x < .5 ? -1 : 1, y: .2, tw: 0 }); }
      }, o);
      area.addEventListener('pointermove', e => {
        const f = this.finger; if (!f || e.pointerId !== f.id || !this.touch) return;
        e.preventDefault(); const p = at(e); f.log.push(p); if (f.log.length > 24) f.log.shift(); this.moveDot(p);
        const k = Math.min(p.w, p.h), dx = (p.x - f.p0.x) * p.w / k, dy = (p.y - f.p0.y) * p.h / k;
        if (this.mode === 'point') { this.ax = clamp(f.ax + dx * 2.2, -1, 1); this.ay = clamp(f.ay - dy * 2.2, -1, 1); this.yaw = this.ax * 24; this.pitch = this.ay * 15; }
        else if (this.mode === 'tilt') { this.roll = clamp(dx * 90, -45, 45); this.pitch = clamp(-dy * 90, -45, 45); }
        else if (this.mode === 'club' || this.mode === 'throw') { this.pull = Math.max(this.pull * .999, clamp(dy * 170, 0, 130)); if (dy * 170 < this.pull - 40 && this.mode === 'club' && !f.fired) { f.fired = true; const v = this.flick(f); this.fireShot({ p: clamp(.75 * this.pull / 115 + .25 * v.p, .03, 1), x: 0, y: 1, tw: clamp(v.x * .8, -1, 1) }); } }
        if (this.mode === 'swing' || this.det.extra) { const v = this.flick(f); if (v.p > .22 && v.len > .16 && !f.fired) { f.fired = true; f.at = p.t; this.fireShot(v); } else if (f.fired && p.t - f.at > 260 && v.p < .2) f.fired = false; }
        this.push();
      }, o);
      const lift = e => {
        const f = this.finger; if (!f || e.pointerId !== f.id) return; this.finger = null;
        if (this.touch) {
          if (this.mode === 'throw') { const v = this.flick(f); this.fireShot(v.len > .1 ? v : { p: 0, x: 0, y: 1, tw: 0 }); }
          if (this.mode === 'tilt') { this.roll = 0; this.pitch = 0; }
          this.pull = 0; dot.style.display = 'none';
        }
        this.setHold(false);
      };
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) area.addEventListener(t, lift, o);
      fire.addEventListener('pointerdown', e => { e.preventDefault(); cap(fire, e.pointerId); fire.classList.add('on'); this.setHold(true); }, o);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(t, () => { if (!fire.classList.contains('on')) return; fire.classList.remove('on'); this.setHold(false); }, o);
      this.fire = fire;
      const pads = this.pads = root.querySelector('.pads');
      pads.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b) return; e.preventDefault(); cap(b, e.pointerId); this.keys.add(b.dataset.k); b.classList.add('on'); vib(10); this.push(true); }, o);
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pads.addEventListener(t, e => { const b = e.target.closest('[data-k]'); if (!b || !this.keys.has(b.dataset.k)) return; this.keys.delete(b.dataset.k); b.classList.remove('on'); this.push(true); }, o);
      root.addEventListener('contextmenu', e => e.preventDefault(), o);
      root.addEventListener('touchmove', e => e.preventDefault(), { signal: this.abort.signal, passive: false });
      // teclado (computador): espaço = botão; setas = botões pequenos ◀ ▶ ▲ ▼ (l r u d)
      const map = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd' };
      window.addEventListener('keydown', e => { if (e.repeat || !this.ready) return; if (e.key === ' ') { e.preventDefault(); this.setHold(true); } else if (map[e.key]) { this.keys.add(map[e.key]); this.push(true); } }, o);
      window.addEventListener('keyup', e => { if (e.key === ' ') { e.preventDefault(); this.setHold(false); } else if (map[e.key]) { this.keys.delete(map[e.key]); this.push(true); } }, o);
      const drop = () => { this.finger = null; this.keys.clear(); this.pull = 0; for (const b of pads.children) b.classList.remove('on'); this.setHold(false); this.push(true); };
      document.addEventListener('visibilitychange', drop, o); window.addEventListener('blur', drop, o); window.addEventListener('focus', () => this.push(true), o);
      root.querySelector('[data-center]').addEventListener('click', () => this.center(), o);
      root.querySelector('[data-sens]').addEventListener('click', e => { this.sens = this.sens > 1.2 ? .75 : this.sens < .9 ? 1 : 1.4; this.det.gain = this.sens; store('motion-sens', String(this.sens)); e.currentTarget.textContent = this.sensText(); }, o);
      root.querySelector('[data-sens]').textContent = this.sensText();
      const stop = root.querySelector('[data-stop]');
      if (stop) stop.addEventListener('click', () => {
        if (stop.classList.contains('stop')) { A.send({ t: 'mo-abort' }); return; }
        stop.classList.add('stop'); stop.textContent = 'PARAR?'; setTimeout(() => { if (stop.isConnected) { stop.classList.remove('stop'); stop.innerHTML = '<i></i>'; } }, 2500);
      }, o);
      this.unlisten = S.listen(f => this.onFrame(f));
      this.timer = setInterval(() => this.flush(), 16);
    }
    sensText() { return 'Força: ' + (this.sens > 1.2 ? 'leve' : this.sens < .9 ? 'pesada' : 'normal'); }
    // chamado dentro do toque em PRONTO
    enable() {
      wakeAudio();
      return this.S.request().then(r => {
        if (this.dead) return r;
        this.touch = r !== 'ok'; this.ready = true; this.root.classList.toggle('touch', this.touch);
        if (screen.orientation && screen.orientation.lock) Promise.resolve().then(() => screen.orientation.lock('portrait')).catch(() => {});
        this.center(); return r;
      });
    }
    center() { this.off = 0; this.offY = 0; this.ax = 0; this.ay = 0; this.S.center(); this.det.reset(this.mode, this.det.auto); this.det.extra = this.extra; vib(20); this.push(true); }
    setMode(me) {
      const mode = me.mode || 'idle', extra = !!me.swing && (mode === 'point' || mode === 'tilt');
      if (mode === this.mode && extra === !!this.extra && (me.auto || 0) === this.det.auto) return;
      const held = this.hold;
      this.mode = mode; this.extra = extra; this.pull = 0; this.det.reset(extra ? 'swing' : mode, me.auto); this.det.extra = extra; this.det.wasHold = held;   // botão que já vinha apertado não conta como novo
      if (this.finger) this.finger.fired = true;
      if (mode !== 'tilt' && this.touch) { this.roll = 0; }
    }
    onFrame(f) {
      if (this.dead || !this.ready || this.touch) return;
      const S = this.S, clamp = S.clamp;
      this.yaw = f.yaw; this.pitch = f.pitch; this.roll = f.roll; this.spd = clamp(f.spd * this.sens / 900, 0, 1);
      if (this.mode === 'point') {
        // mira: passou da borda, o centro anda junto (ao voltar, a mira responde na hora)
        let y = f.yaw - this.off; y = y > 180 ? y - 360 : y < -180 ? y + 360 : y;
        const RX = 21, RY = 13;
        if (y > RX * 1.25) this.off += y - RX * 1.25; else if (y < -RX * 1.25) this.off += y + RX * 1.25;
        let p = f.pitch - this.offY; if (p > RY * 1.4) this.offY += p - RY * 1.4; else if (p < -RY * 1.4) this.offY += p + RY * 1.4;
        const tx = clamp(y / RX, -1, 1), ty = clamp(p / RY, -1, 1), d = Math.hypot(tx - this.ax, ty - this.ay), k = clamp(.16 + d * 5, .16, .85);   // parado: firme; rápido: sem atraso
        this.ax += (tx - this.ax) * k; this.ay += (ty - this.ay) * k;
      }
      const shot = this.det.mode === 'idle' ? null : this.det.step(f, this.hold);
      this.pull = this.det.pull;
      if (shot) this.fireShot(shot); else this.push();
    }
    flick(f) {
      const b = f.log[f.log.length - 1]; let a = f.log[0]; for (const q of f.log) if (b.t - q.t > 110) a = q;
      const k = Math.min(b.w, b.h), dx = (b.x - a.x) * b.w / k, dy = -(b.y - a.y) * b.h / k, len = Math.hypot(dx, dy), v = len / Math.max(.03, (b.t - a.t) / 1000);
      return { p: this.S.clamp((v - .6) / 4.2, 0, 1), x: len ? dx / len : 0, y: len ? dy / len : 1, tw: this.S.clamp(dx * .5, -1, 1), len };
    }
    fireShot(s) {
      if (this.mode === 'idle') return;
      this.n++; this.shot = [this.n, Math.round(s.p * 1000) / 1000, Math.round(s.x * 100) / 100, Math.round(s.y * 100) / 100, Math.round((s.tw || 0) * 100) / 100]; this.shotAt = performance.now();
      this.area.classList.add('flash'); clearTimeout(this.flashT); this.flashT = setTimeout(() => this.area.classList.remove('flash'), 160);
      FEEL.whoosh(); this.push(true);
    }
    setHold(on) { on = on && this.ready; if (this.hold === on) return; this.hold = on; this.area.classList.toggle('down', on && !this.touch); if (on) vib(12); this.push(true); }
    moveDot(p) { this.dot.style.display = 'block'; this.dot.style.left = p.x * 100 + '%'; this.dot.style.top = p.y * 100 + '%'; }
    push(now) { this.dirty = true; if (now) this.emit(); }
    flush() { const d = performance.now() - this.last; if ((this.dirty && d >= GAP) || d >= BEAT) this.emit(); }
    emit() {
      if (this.dead || !this.connected || !this.ready) return;
      const t = performance.now(), on = !document.hidden, r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
      const m = { t: 'input', matchId: this.matchId, on: on ? 1 : 0, y: r1(this.yaw), p: r1(this.pitch), r: r1(this.roll), ax: r3(this.ax), ay: r3(this.ay), u: r1(this.pull), w: Math.round(this.spd * 100) / 100, h: this.hold ? 1 : 0 };
      if (this.touch) m.tc = 1;
      if (this.keys.size) m.k = [...this.keys].join('').slice(0, 4);
      if (this.shot && t - this.shotAt < 220) m.s = this.shot;   // repetido por uns quadros: o número evita contar duas vezes
      A.send(m); this.last = t; this.dirty = false;
    }
    setConnected(on) { if (this.connected === on) return; this.connected = on; this.root.classList.toggle('offline', !on); if (on) this.push(true); }
    destroy() { this.dead = true; clearInterval(this.timer); clearTimeout(this.flashT); this.unlisten(); this.abort.abort(); try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (err) { /* opcional */ } }
  }

  function register(id, game) {
    let pad = null, evN = null, text = {};
    const mine = c => (c.G && c.G.me) || null;
    const playing = c => !!c.G && ['loading', 'ready', 'countdown', 'playing', 'outro'].includes(c.G.phase) && !!mine(c);
    const host = c => c.you && c.G && c.you.pid === c.G.hostPid;
    const face = (c, p, px) => (A.avatar && A.avatar.svg && p.av ? `<span class="avatar" style="width:${px}px;height:${px}px">${A.avatar.svg(p.av, p.color, px)}</span>` : '');
    const hero = (kicker, sub) => `<div class="mp-hero" style="background-color:${game.color}"><span class="tag">${kicker}</span><h1>${game.title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;
    const noSensor = () => !window.isSecureContext;
    const warn = () => (noSensor() ? `<p class="mp-warn">Este endereço não libera o giroscópio. Para jogar com movimento, entre pelo endereço com <b>https</b>. Aqui dá para jogar arrastando o dedo.</p>` : '');
    const seg = (a, list, cur, dis) => `<div class="mp-seg">${list.map(([v, t]) => `<button class="${v === cur ? 'sel' : ''}" data-a="${a}" data-v="${v}" ${dis}>${t}</button>`).join('')}</div>`;
    function setup(c) {
      const G = c.G, h = host(c), seated = G.roster.some(p => p.pid === c.you.pid), lv = G.levels[G.level], dis = h ? '' : 'disabled', cpuList = [];
      for (let i = G.cpuMin; i <= G.cpuMax; i++) cpuList.push([i, i ? i + ' CPU' : 'Sem CPU']);
      return `<section class="motion-ui">${hero(`Movimento · 1 a ${G.seatMax}`, h ? 'Você escolhe e começa.' : 'O primeiro jogador escolhe.')}
        ${G.error ? `<p class="mp-err" role="alert">${c.esc(G.error)}</p>` : ''}${warn()}
        ${G.levels.length > 1 ? `<div class="mp-block"><h3>Onde <small>${h ? 'toque para escolher' : 'quem escolhe é o 1º'}</small></h3><div class="mp-levels">${G.levels.map((l, i) => `<button class="mp-lv ${i === G.level ? 'sel' : ''}" data-a="mo-level" data-v="${i}" ${dis}><b>${c.esc(l.name)}</b><small>${c.esc(l.short)}</small></button>`).join('')}</div></div>` : ''}
        <div class="mp-block"><h3>Como jogar</h3><ul class="mp-how">${lv.how.map(x => `<li>${c.esc(x)}</li>`).join('')}</ul><div class="mp-grip">${grip(G.grip)}<span>${c.esc(G.gripText)}</span></div></div>
        <div class="mp-block"><h3>Partida</h3>
          ${G.length ? `<h4>${c.esc(G.length.label)}</h4>${seg('mo-len', G.length.values.map((v, i) => [i, v]), G.len, dis)}` : ''}
          ${cpuList.length > 1 ? `<h4>Computador</h4>${seg('mo-cpus', cpuList, G.cpus, dis)}` : ''}
          ${G.cpus ? `<h4>Nível do computador</h4>${seg('mo-cpulevel', [[0, 'Fácil'], [1, 'Normal'], [2, 'Difícil']], G.cpuLevel, dis)}` : ''}
        </div>
        <div class="mp-block"><h3>Jogadores <small>${G.roster.length}/${G.seatMax}</small></h3>
          ${G.roster.map(p => `<div class="mp-seat">${face(c, p, 28)}<span>${c.esc(p.name)}</span></div>`).join('')}
          ${Array.from({ length: G.cpus }, () => '<div class="mp-seat"><span class="cpu">CPU</span><span class="mut">Computador</span></div>').join('')}
          <button class="btn ${seated ? 'ghost' : 'blue'}" data-a="mo-seat" ${!seated && G.roster.length >= G.seatMax ? 'disabled' : ''}>${seated ? 'Só assistir' : 'Entrar na partida'}</button></div>
        ${h ? `<button class="btn big ok mp-start" data-a="mo-start" ${G.canStart ? '' : 'disabled'}>Começar!</button>` : '<p class="mp-note">Aguarde o primeiro jogador tocar em COMEÇAR.</p>'}
      </section>`;
    }
    function padHtml(c) {
      const G = c.G, seat = G.seats[mine(c).slot] || {};
      return `<div id="mp-pad" style="--pc:${c.esc(seat.color || '#ffce1f')};--gc:${game.color}">
        <div class="top"><span class="who">${face(c, seat, 30)}${c.esc(seat.name || '')}</span>${host(c) ? '<button class="sys" data-stop aria-label="Parar a partida"><i></i></button>' : ''}</div>
        <div class="st" id="mp-st"></div>
        <div class="area"><div id="mp-body"></div><span class="dot"></span></div>
        <button class="fire" id="mp-fire"></button>
        <div class="bar" id="mp-bar"><i></i></div><div class="pads"></div>
        <div class="low"><button data-center>Centralizar</button><button data-sens></button></div></div>`;
    }
    function results(c) {
      const G = c.G, f = G.final || { order: [], winners: [], scores: {} }, w = f.winners.map(s => c.esc((G.seats[s] || {}).name)).join(' e ');
      return `<section class="motion-ui">${hero('Resultado', G.seats.length < 2 ? c.esc(f.scores[0] || 'Fim!') : w ? w + (f.winners.length > 1 ? ' venceram!' : ' venceu!') : 'Fim!')}
        <div class="mp-block">${f.order.map((s, i) => { const p = G.seats[s]; return `<div class="mp-pod ${c.you && p.pid === c.you.pid ? 'me' : ''}" style="background:${p.color}"><span class="n">${i + 1}º</span>${face(c, p, 32)}<b>${c.esc(p.name)}</b><span>${c.esc(f.scores[s] === undefined ? '' : f.scores[s])}</span></div>`; }).join('')}</div>
        ${host(c) ? '<button class="btn big ok" data-a="mo-again">Jogar de novo</button><p></p><button class="btn" data-a="mo-setup">Mudar opções</button>' : '<p class="mp-note">O primeiro jogador escolhe: de novo ou mudar as opções.</p>'}
      </section>`;
    }
    const VERB = { idle: 'Aguarde', point: 'Aponte', swing: 'Balance!', club: 'Segure', throw: 'Segure', punch: 'Soque!', tilt: 'Incline' };
    // o que cada modo pede quando o celular não tem giroscópio
    const TOUCH = { point: 'Arraste para mirar.', swing: 'Dê um peteleco na tela.', club: 'Arraste para baixo e volte para cima.', throw: 'Arraste para baixo e jogue para cima.', punch: 'Toque no lado do soco.', tilt: 'Arraste para inclinar.' };
    function hud(c) {
      if (!pad) return;
      const G = c.G, me = mine(c) || {}, body = document.getElementById('mp-body'), bar = document.getElementById('mp-bar'), area = pad.area;
      text = { grip: G.grip, gripText: G.gripText };
      const live = G.phase === 'playing' && pad.ready, need = !pad.ready || G.phase === 'ready';
      const mode = live ? me.mode || 'idle' : 'idle'; pad.setMode(live ? me : { mode: 'idle' });
      let key, html;
      if (!pad.ready) { key = 'ask' + (pad.busy ? 1 : 0); html = `${grip(text.grip)}<p>${c.esc(text.gripText || '')}</p><button class="go" data-go>${pad.busy ? 'Ligando…' : 'Estou pronto'}</button>`; }
      else if (G.phase === 'countdown') { key = 'c' + G.countdown; html = `<div class="count">${G.countdown || ''}</div>`; }
      else if (need) { key = 'wait' + pad.touch + (host(c) && G.seats.some(s => !s.ready)); html = `<b>Pronto!</b><p>${pad.touch ? (pad.denied ? 'O giroscópio foi negado: você joga com o dedo. Para liberar, feche a aba e abra de novo.' : 'Sem giroscópio aqui: você joga arrastando o dedo.') : 'Falta o resto da turma. Olhe para a TV.'}</p>${host(c) && G.seats.some(s => !s.ready) ? '<button class="go" data-start>Começar sem esperar</button>' : ''}`; }
      else {
        const wait = mode === 'idle', big = me.btn && !(pad.touch && (mode === 'point' || mode === 'tilt')) ? me.btn : wait ? me.big || 'Aguarde' : VERB[mode];
        const msg = me.cpu ? 'Você demorou: o computador está jogando por você. Toque para voltar.' : me.msg || '', p = [msg, pad.touch && TOUCH[mode]].filter(Boolean).join(' ');
        key = mode + '|' + big + '|' + p; html = `${wait ? '' : grip(me.grip || text.grip)}<b>${c.esc(big)}</b><p>${c.esc(p)}</p>`;
      }
      if (pad.bodyKey !== key) {
        pad.bodyKey = key; body.innerHTML = html; body.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:14px;width:100%';
        const all = body.querySelector('[data-start]'); if (all) all.addEventListener('click', () => A.send({ t: 'mo-go' }));
        const go = body.querySelector('[data-go]');
        if (go) go.addEventListener('click', () => {
          if (pad.busy) return; const p = pad; p.busy = true;
          p.enable().then(r => { p.busy = false; p.denied = r === 'denied'; if (!p.dead) { A.send({ t: 'mo-ready', matchId: p.matchId, touch: p.touch }); p.bodyKey = ''; if (last) hud(last); } });
          hud(c);
        });
      }
      area.classList.toggle('live', mode !== 'idle');
      const st = document.getElementById('mp-st'), s = me.status || ''; if (st.textContent !== s) st.textContent = s;
      const fire = pad.touch && live && (mode === 'point' || mode === 'tilt') && me.btn ? me.btn : ''; pad.fire.style.display = fire ? 'block' : 'none'; if (pad.fire.textContent !== fire) pad.fire.textContent = fire;
      const hasBar = typeof me.bar === 'number'; bar.style.visibility = hasBar ? 'visible' : 'hidden'; if (hasBar) bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, me.bar)) * 100) + '%';
      const list = live && Array.isArray(me.pads) ? me.pads.slice(0, 4) : [], pk = JSON.stringify(list);
      if (pad.padKey !== pk) { pad.padKey = pk; pad.keys.clear(); pad.pads.innerHTML = list.map(b => `<button data-k="${c.esc(b.id)}">${c.esc(b.t)}</button>`).join(''); }
      if (me.ev && me.ev.n !== evN) { if (evN !== null && FEEL[me.ev.k]) FEEL[me.ev.k](); evN = me.ev.n; }
    }
    let last = null;
    function stopPad() { if (pad) pad.destroy(); pad = null; evN = null; document.body.classList.remove('motion-pad'); }
    A.register(id, { phone: {
      key(c) {
        const G = c.G; if (!G) return 'loading';
        if (playing(c)) return 'pad:' + G.matchId + ':' + host(c);
        return JSON.stringify([G.phase, G.level, G.cpus, G.cpuMin, G.cpuMax, G.cpuLevel, G.len, G.roster, G.error, G.hostPid, G.matchId, G.spectator, G.canStart]);
      },
      html(c) {
        css(); last = c; const G = c.G;
        if (!G) return '<div class="box">Carregando…</div>';
        if (G.phase === 'setup') return setup(c);
        if (playing(c)) return padHtml(c);
        if (G.phase === 'results') return results(c);
        return `<section class="motion-ui">${hero('Na torcida', 'A partida está rolando na TV. Você entra na próxima.')}</section>`;
      },
      act(a, el, c) {
        if (['mo-level', 'mo-cpus', 'mo-cpulevel', 'mo-len'].includes(a)) c.send({ t: a, v: Number(el.dataset.v) });
        else if (['mo-seat', 'mo-start', 'mo-again', 'mo-setup'].includes(a)) c.send({ t: a });
      },
      after(c) {
        last = c;
        if (playing(c)) {
          document.body.classList.add('motion-pad');
          const root = document.getElementById('mp-pad');
          if (root && (!pad || pad.root !== root || pad.matchId !== c.G.matchId)) {
            const old = pad && pad.matchId === c.G.matchId && pad.ready ? pad : null; if (pad) pad.destroy();
            pad = new Pad(root, c);
            if (old) { pad.ready = true; pad.touch = old.touch; pad.n = old.n; }   // o controle foi redesenhado no meio da partida: não pede PRONTO de novo
          }
          if (pad) { pad.setConnected(true); hud(c); }
        } else stopPad();
      },
      frame(c) { last = c; if (pad && playing(c)) { pad.setConnected(true); hud(c); } },
      disconnect() { if (pad) pad.setConnected(false); },
      destroy() { stopPad(); last = null; },
    } });
  }
  window.MotionPhone = {
    // o sensor (o Kart também usa) e os desenhos são arquivos à parte: carregam antes de registrar o jogo
    register(id, game) {
      const need = [['MotionSensor', '/shared/motion/sensor.js'], ['MotionGrips', '/shared/motion/grips.js']].filter(([k]) => !window[k]);
      let left = need.length; if (!left) return register(id, game);
      for (const [k, src] of need) {
        let s = document.getElementById('js-' + k); const old = !!s;
        if (!old) { s = document.createElement('script'); s.id = 'js-' + k; s.src = src; }
        s.addEventListener('load', () => { if (!--left) register(id, game); });
        if (!old) document.head.appendChild(s);
      }
    },
  };
})();
