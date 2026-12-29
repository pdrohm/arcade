// Giroscópio do celular: permissão, "para onde o celular aponta" e reconhecimento de golpes.
// Roda no celular (window.MotionSensor) e no Node (require, só para os testes da parte matemática).
//
// Tudo é relativo ao CENTRO: a posição do celular quando a pessoa tocou em PRONTO ou CENTRALIZAR.
// Assim não importa se ela segura em pé, deitado ou inclinado, nem para que lado fica a TV.
// Vetores no sistema da pessoa: [direita, cima, frente].
//
//   MotionSensor.request() → Promise<'ok'|'denied'|'none'>   chamar dentro de um toque (o iPhone exige)
//   MotionSensor.center()                                    a posição de agora vira o zero
//   MotionSensor.wheel = true                                usar como volante (kart); chamar center() depois
//   MotionSensor.pose → { yaw, pitch, roll }                 graus. yaw+ direita, pitch+ cima, roll+ deitado para a direita
//   MotionSensor.listen(fn) → parar()                        fn(quadro) a cada leitura nova
(function (root, make) { if (typeof module !== 'undefined' && module.exports) module.exports = make(null); else root.MotionSensor = make(root); })(typeof window !== 'undefined' ? window : null, win => {
  const D = Math.PI / 180;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; };
  const angle = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)) / D;

  // Eixos do aparelho no mundo (leste, norte, cima) a partir de alpha/beta/gamma (ordem Z-X-Y da W3C).
  function axes(alpha, beta, gamma) {
    const a = alpha * D, b = beta * D, g = gamma * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g);
    return {
      x: [ca * cg - sa * sb * sg, cg * sa + ca * sb * sg, -cb * sg],   // lado direito da tela
      y: [-cb * sa, ca * cb, sb],                                       // topo do celular
      z: [cg * sa * sb + ca * sg, sa * sg - ca * cg * sb, cb * cg],     // sai da tela
    };
  }
  // Centro: guarda, no corpo do aparelho, qual direção estava virada para a frente, para cima e para a direita.
  // wheel: celular na mão como um volante (em pé ou de lado, tela para a pessoa): a frente é sempre as costas dele.
  function makeCenter(ax, wheel) {
    const f = wheel && Math.abs(ax.z[2]) < .97 ? ax.z.map(v => -v) : Math.abs(ax.y[2]) < .87 ? ax.y : ax.y[2] > 0 ? ax.z.map(v => -v) : ax.z;   // em pé: a frente é as costas do celular; de ponta para baixo: a tela
    const F = unit([f[0], f[1], 0]), U = [0, 0, 1], R = cross(F, U);
    const body = w => [dot(ax.x, w), dot(ax.y, w), dot(ax.z, w)];
    return { F, R, U, f: body(F), r: body(R), u: body(U) };
  }
  function relate(ax, c) {
    const world = b => [0, 1, 2].map(i => ax.x[i] * b[0] + ax.y[i] * b[1] + ax.z[i] * b[2]);
    const local = w => [dot(w, c.R), dot(w, c.U), dot(w, c.F)];
    const v = local(world(c.f)), r = local(world(c.r)), u = local(world(c.u));
    return {
      v, r, tip: local(ax.y), side: local(ax.x),
      yaw: Math.atan2(v[0], v[2]) / D, pitch: Math.asin(clamp(v[1], -1, 1)) / D, roll: Math.atan2(-r[1], u[1]) / D,
    };
  }
  // Quanto o pulso torceu em volta do próprio celular entre dois quadros (graus; + = horário, visto de quem segura).
  function twist(a, b) {
    const k = cross(a.tip, b.tip), s = Math.hypot(k[0], k[1], k[2]), c = dot(a.tip, b.tip);
    let x = a.side;
    if (s > 1e-6) { const n = [k[0] / s, k[1] / s, k[2] / s], kx = cross(n, x), kd = dot(n, x) * (1 - c); x = [0, 1, 2].map(i => x[i] * c + kx[i] * s + n[i] * kd); }
    return -Math.atan2(dot(cross(x, b.side), b.tip), dot(x, b.side)) / D;
  }

  // ---------- golpes ----------
  // Modos (ver shared/motion/engine.js): swing, club, throw, punch. step() recebe um quadro e devolve o golpe, se houve.
  class Detector {
    constructor() { this.gain = 1; this.reset('idle'); }
    reset(mode, auto) { this.mode = mode; this.auto = auto || 0; this.log = []; this.st = 'idle'; this.lock = 0; this.peak = 0; this.t0 = 0; this.addr = null; this.max = 0; this.pull = 0; this.wasHold = false; this.done = false; }
    power(spd, lo, hi) { return clamp((spd * this.gain - lo) / (hi - lo), 0, 1); }
    ago(t, ms) { for (let i = this.log.length - 1; i >= 0; i--) if (t - this.log[i].t >= ms) return this.log[i]; return this.log[0]; }
    // direção do golpe na tela: para onde a ponta do celular andou nos últimos ms
    dir(f, ms, end) {
      const b = end || f, a = this.ago(b.t, ms || 70), d = [b.tip[0] - a.tip[0], b.tip[1] - a.tip[1], b.tip[2] - a.tip[2]];
      const mid = unit([a.tip[0] + b.tip[0], a.tip[1] + b.tip[1], a.tip[2] + b.tip[2]]);
      let right = [mid[2], 0, -mid[0]];
      right = Math.hypot(right[0], right[2]) < .35 ? [1, 0, 0] : unit(right);
      let up = [mid[1] * right[2] - mid[2] * right[1], mid[2] * right[0] - mid[0] * right[2], mid[0] * right[1] - mid[1] * right[0]];
      if (up[1] < 0 || (Math.abs(up[1]) < .05 && up[2] > 0)) up = up.map(v => -v);
      const x = dot(d, right), y = dot(d, up), m = Math.hypot(x, y) || 1;
      return { x: x / m, y: y / m, tw: clamp(twist(a, b) / 40, -1, 1) };
    }
    step(f, hold) {
      const t = f.t; let out = null;
      this.log.push(f); while (this.log.length > 3 && t - this.log[0].t > 320) this.log.shift();
      const down = hold && !this.wasHold, up = !hold && this.wasHold; this.wasHold = hold;
      if (this.mode === 'swing') {
        const s = f.spd * this.gain;
        if (this.st === 'idle') { if (s > 280 && t > this.lock) { this.st = 'up'; this.peak = f.spd; this.t0 = t; } }
        else if (this.st === 'up') {
          this.peak = Math.max(this.peak, f.spd);
          if (f.spd < this.peak * .9 || t - this.t0 > 90) { out = Object.assign({ p: this.power(this.peak, 260, 950) }, this.dir(f)); this.st = 'cool'; this.lock = t + 280; }
        } else if (f.spd < Math.max(170, this.peak * .45) || t > this.lock + 250) this.st = 'idle';
      } else if (this.mode === 'club') {
        if (down) { this.addr = f; this.max = 0; this.peak = 0; this.done = false; }
        if (hold && this.addr) {
          this.pull = angle(f.tip, this.addr.tip);
          if (this.pull > this.max) { this.max = this.pull; this.peak = 0; }
          this.peak = Math.max(this.peak, f.spd);
          if (!this.done && this.max > 24 && this.pull < Math.max(10, this.max * .3)) {
            this.done = true;
            out = Object.assign(this.dir(f), { p: clamp(.65 * this.max / 115 + .35 * this.power(this.peak, 120, 800), .03, 1), tw: clamp(twist(this.addr, f) / 45, -1, 1) });
          }
        } else this.pull = 0;
      } else if (this.mode === 'throw') {
        if (down) { this.addr = f; this.done = false; this.peak = 0; }
        if (this.addr && !this.done && (hold || up)) {
          this.pull = angle(f.tip, this.addr.tip);
          let best = f; for (const q of this.log) if (t - q.t < 240 && q.t >= this.addr.t && q.spd > best.spd) best = q;
          let go = up;
          if (!go && this.auto && best.spd * this.gain > 260 && f.spd < best.spd * .55) go = Math.sign(this.dir(f, 90, best).y) === Math.sign(this.auto);
          if (go) { this.done = true; out = Object.assign({ p: this.power(best.spd, 90, 780) }, this.dir(f, 90, best)); }
        }
        if (!hold) { this.pull = 0; if (!up) this.addr = null; }
      } else if (this.mode === 'punch') {
        const a = f.acc * this.gain;
        if (this.st === 'idle') { if (a > 11 && t > this.lock) { this.st = 'up'; this.peak = f.acc; this.t0 = t; } }
        else if (this.st === 'up') {
          this.peak = Math.max(this.peak, f.acc);
          if (f.acc < this.peak * .8 || t - this.t0 > 70) { out = Object.assign({ p: this.power(this.peak, 9, 30) }, this.dir(f, 120)); this.st = 'cool'; this.lock = t + 260; }
        } else if (a < 8 || t > this.lock + 300) this.st = 'idle';
      }
      return out;
    }
  }

  const api = { axes, makeCenter, relate, twist, angle, clamp, Detector, pose: { yaw: 0, pitch: 0, roll: 0 }, live: false, secure: true, wheel: false };
  if (!win) return api;

  // ---------- leitura no aparelho ----------
  let cur = null, center = null, prev = null, rate = 0, rateAt = 0, acc = 0, started = false, lastAt = 0;
  const subs = new Set();
  api.secure = !!win.isSecureContext;
  api.supported = () => 'DeviceOrientationEvent' in win && 'DeviceMotionEvent' in win;
  function emit(t) {
    if (!cur) return;
    if (!center) center = makeCenter(cur, api.wheel);
    const f = relate(cur, center); f.t = t; f.acc = acc;
    let own = 0;
    if (prev && t > prev.t) own = Math.max(angle(prev.tip, f.tip), Math.abs(twist(prev, f)) * .7) / ((t - prev.t) / 1000);
    f.spd = t - rateAt < 120 ? rate : own;   // sem giroscópio de verdade, a velocidade sai da própria orientação
    prev = f; api.pose = f; api.live = true; lastAt = t;
    for (const fn of subs) fn(f);
  }
  function onOrient(e) {
    if (typeof e.beta !== 'number' || typeof e.gamma !== 'number') return;
    cur = axes(e.alpha || 0, e.beta, e.gamma); emit(performance.now());
  }
  function onMotion(e) {
    const r = e.rotationRate, a = e.acceleration, g = e.accelerationIncludingGravity;
    if (r && typeof r.alpha === 'number' && typeof r.beta === 'number') { rate = Math.hypot(r.alpha, r.beta, r.gamma || 0); rateAt = performance.now(); }
    if (a && typeof a.x === 'number') acc = Math.hypot(a.x, a.y, a.z); else if (g && typeof g.x === 'number') acc = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
    if (prev && performance.now() - prev.t > 14) emit(performance.now());
  }
  function start() {
    if (started) return; started = true;
    win.addEventListener('deviceorientation', onOrient); win.addEventListener('devicemotion', onMotion);
  }
  api.request = () => {
    if (!api.supported() || !api.secure) return Promise.resolve('none');
    // os dois pedidos saem no mesmo toque (o iPhone só aceita assim); no Android não existe pedido
    const ask = C => (typeof C.requestPermission === 'function' ? C.requestPermission().catch(() => 'denied') : Promise.resolve('granted'));
    return Promise.all([ask(win.DeviceOrientationEvent), ask(win.DeviceMotionEvent)]).then(r => {
      if (r.indexOf('denied') >= 0) return 'denied';
      start();
      if (api.live && performance.now() - lastAt < 500) return 'ok';
      return new Promise(done => {
        const t0 = performance.now(), id = setInterval(() => { if (cur) { clearInterval(id); done('ok'); } else if (performance.now() - t0 > 900) { clearInterval(id); done('none'); } }, 30);
      });
    });
  };
  api.center = () => { center = cur ? makeCenter(cur, api.wheel) : null; prev = null; if (cur) emit(performance.now()); };
  api.listen = fn => { subs.add(fn); return () => subs.delete(fn); };
  return api;
});
