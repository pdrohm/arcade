// Motor comum dos jogos de movimento (Golfe, Tênis, Boliche…): a TV é a tela e o celular, com o
// giroscópio, é o taco, a raquete, a bola. Só o servidor roda este arquivo. Cada jogo entrega uma
// simulação (games/<id>/sim.js) e o motor cuida do resto: vagas, CPU, "pegue o celular e toque em
// PRONTO" (permissão do sensor), 3-2-1, vez de quem sumiu, pódio, revanche, quedas e reconexão.
//
// Contrato da simulação (sim.js) — tudo puro, sem relógio nem rede:
//   levels: [{ id, name, short, how: [frases], solo }]   campos, pistas ou modos (1 ou mais). solo: true = dispensa o rival mínimo (cpu.min)
//   seats: 4                                          máximo de lugares na partida (pessoas + CPU)
//   cpu: { min: 0, max: 3, def: 0 }                   quantas CPUs dá para pôr. min 1 = quem está só ganha um rival
//   length: { label: 'Buracos', values: [3, 6, 9], def: 0 }   tamanho da partida (def = índice)
//   grip: 'remote'|'club'|'racket'|'bat'|'flat'|'fists'|'ball'|'bow'|'rod'|'sword'   como segurar (desenho no celular)
//   gripText: 'frase curta de como segurar'
//   hz: 60                                            quadros por segundo para as telas (30 nos jogos por turno)
//   create(entrants, { level, length, cpuLevel, rnd }) → world    entrants: [{ slot, bot, name, color }]
//   step(world, inputs, dt)                           dt = 1/60. inputs[slot] (ver abaixo)
//     Fim: world.result = { order: [slots do 1º ao último], winners: [slots], scores: { slot: 'texto' } }.
//     Efeitos de um instante: world.fx.push({ k, ... }). Faixa grande na TV: world.say = { t, s, slot } (o motor numera).
//   turn(world) → slot | -1                           de quem é a vez (-1: todos jogam juntos)
//   bot(world, slot, skill, dt) → input parcial       skill: 0 fácil, 1 normal, 2 difícil
//   snapshot(world) → estado público                  números arredondados; vai para a TV a cada quadro
//   scene(world) → dados grandes e fixos              só vai quando world.sceneId muda (pista, labirinto…)
//   private(world, slot) → { mode, btn, status, msg, bar, ev }    só para o celular daquela vaga
//     mode: 'idle'  espera a vez (o celular mostra msg)
//           'point' aponta para a TV; o botão é press/hold/release
//           'swing' balança livre (raquete, bastão, espada): cada golpe vira um swing
//           'club'  segura o botão, leva para trás e volta: swing sai na passagem (golfe) ou ao soltar (boliche)
//           'throw' segura o botão e joga para a frente (dardo, arremesso, vara): swing ao soltar ou no pico
//           'punch' soco: pico de aceleração vira swing
//           'tilt'  inclina o celular (roll = lados, pitch = frente/trás)
//     auto: 1 | -1 (só 'throw'): também dispara sem soltar, no fim de um golpe para cima (1) ou para baixo (-1)
//     pads: [{ id: 'l', t: '◀' }]   até 4 botões pequenos extras (id de uma letra) → inputs.keys e inputs.taps
//     swing: true   reconhece golpes também em 'point' e 'tilt'
//     drag: true    'point': o dedo puxa a tela quase inteira, como a corda do arco → inputs.drag
//                   'throw': o dedo puxa a bola para baixo e soltar arremessa; swing.p = o quanto puxou (exato), não a velocidade do gesto
//     reel: true    (só 'tilt')  girar o dedo na tela roda a manivela → inputs.spd
//     prop: { … }   números extras só para o desenho do objeto no celular (shared/motion/props.js)
//     tmsg: o msg de quem joga no toque (sem sensor), completo: troca o msg e a dica do modo
//     btn: texto do botão grande; ev: { n, k }: quando n muda, o celular vibra e toca o som k
//       (k: 'hit','good','great','bad','tick','win','pull').
//
// inputs[slot] = {
//   on: celular conectado e com a tela aberta, touch: jogando no toque (sem sensor),
//   yaw, pitch, roll: graus desde o PRONTO/CENTRALIZAR (yaw+ = direita, pitch+ = cima, roll+ = deitado para a direita),
//   ax, ay: a mira na tela, -1…1 (ax+ = direita, ay+ = cima),
//   hold, press, release: botão grande (press e release valem um passo só),
//   pull: 0…180 graus que o celular saiu da posição em que o botão foi apertado (modos club e throw),
//   spd: 0…1 velocidade de rotação agora (manivela, treino do golpe),
//   drag: null ou 0…1, quanto o dedo já puxou (com drag: true). null = CPU, teclado ou nada puxando,
//   keys: 'lr' ids dos botões pequenos apertados agora, taps: ids apertados desde o último passo,
//   swing: null ou { p: 0…1 força, x, y: direção na tela (vetor de tamanho 1, y+ = cima), tw: -1…1 torção do pulso } (um passo só),
// }
// O golpe chega ao servidor uns LAG segundos depois do que a pessoa viu na TV: dê folga nas janelas de tempo.
'use strict';
const crypto = require('node:crypto');
const { performance } = require('node:perf_hooks');
const Avatar = require('../avatar');

const DT = 1 / 60, INPUT_TTL = 1200, TV_WAIT = 6, READY_WAIT = 30, COUNT = 3, OUTRO = 3.4, IDLE_TURN = 45, LAG = 0.09;
const BOT_COLORS = ['#f97316', '#22d3ee', '#a3e635', '#f472b6', '#facc15', '#60a5fa', '#c084fc', '#94a3b8'];
const BOT_NAMES = ['Tatu', 'Jacaré', 'Quati', 'Capivara', 'Tucano', 'Mico', 'Lontra', 'Gambá'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0);
const REST = () => ({ on: false, touch: false, yaw: 0, pitch: 0, roll: 0, ax: 0, ay: 0, hold: false, press: false, release: false, pull: 0, spd: 0, drag: null, keys: '', taps: '', swing: null });

const DEMO = process.env.MOTION_DEMO === '1';   // test/motion-shot.js: a CPU joga por todo mundo

module.exports = function motionGame(meta, Sim) {
  const SEATS = Sim.seats || 4, CPU = Object.assign({ min: 0, max: SEATS - 1, def: 0 }, Sim.cpu || {}), LEN = Sim.length || null;
  const FRAME = 1000 / (Sim.hz || 60);
  return {
    meta: Object.assign({ category: 'movimento', control: 'movimento', minPlayers: 1, maxPlayers: SEATS, spectators: true }, meta),
    sim: Sim,
    create(api) {
      let phase = 'setup', matchId = crypto.randomUUID(), error = '';
      let roster = [], level = 0, cpus = CPU.def, cpuLevel = 1, len = LEN ? LEN.def || 0 : 0;
      let entrants = [], world = null, ready = new Set(), touch = new Set(), final = null;
      let tvReady = false, clock = 0, countdown = COUNT, loop = null, previous = 0, acc = 0, lastFrame = 0, disposed = false, streaming = false;
      let inputs = new Map(), fxLog = [], fxSeq = 0, snap = null, stamp = -1, say = null, sayN = 0, turnSlot = -1, turnIdle = 0, auto = false;
      const now = () => performance.now();
      const host = () => roster[0] || (api.players[0] && api.players[0].pid) || null;
      const publish = () => { if (!disposed) api.broadcast(); };
      const humans = () => roster.filter(pid => api.byPid(pid)).length;
      // quantas CPUs entram de fato: o mínimo do jogo só vale para quem está sozinho
      const cpuFloor = () => (humans() < 2 && !Sim.levels[level].solo ? CPU.min : 0);
      const cpuCount = () => clamp(Math.max(cpus, cpuFloor()), 0, Math.max(0, Math.min(CPU.max, SEATS - humans())));
      const canStart = () => humans() >= 1;
      const seatFor = pid => entrants.find(e => e.pid === pid) || null;
      const isOnline = pid => { const p = api.byPid(pid); return !!p && (!api.onlinePids || api.onlinePids().has(pid)); };

      function makeEntrants() {
        const list = [], used = new Set();
        for (const pid of roster) {
          const p = api.byPid(pid); if (!p || list.length >= SEATS) continue;
          const hex = (api.colorInfo(p.color) || { hex: '#94a3b8' }).hex; used.add(hex);
          list.push({ slot: list.length, pid, bot: false, name: p.name, color: hex, av: p.av });
        }
        const names = BOT_NAMES.slice().sort(() => Math.random() - .5), n = cpuCount();
        for (let b = 0; b < n; b++) {
          const color = BOT_COLORS.find(c => !used.has(c)) || BOT_COLORS[b % BOT_COLORS.length]; used.add(color);
          list.push({ slot: list.length, pid: null, bot: true, name: 'CPU ' + names[b % names.length], color, av: Avatar.random() });
        }
        return list;
      }
      function stopLoop() { clearInterval(loop); loop = null; inputs.clear(); }
      function newWorld() {
        world = Sim.create(entrants.map(e => ({ slot: e.slot, bot: e.bot, name: e.name, color: e.color })),
          { level: Sim.levels[level].id, length: LEN ? LEN.values[len] : 0, cpuLevel, rnd: Math.random });
        world.fx = world.fx || []; world.time = world.time || 0;
        fxLog = []; snap = null; stamp = -1; say = null; turnSlot = -1; turnIdle = 0; auto = false;
      }
      function beginMatch() {
        entrants = makeEntrants(); matchId = crypto.randomUUID(); tvReady = false; error = ''; final = null; ready = new Set();
        newWorld(); phase = 'loading'; clock = 0; startLoop(); publish();
      }
      function sample(e, n) {
        if (e.bot || DEMO) return Object.assign(REST(), { on: true }, Sim.bot(world, e.slot, cpuLevel, DT));
        const s = inputs.get(e.pid);
        if (!s || !s.active || n - s.at > INPUT_TTL) { const r = REST(); if (s) { r.release = s.hold; s.hold = false; } return r; }
        const out = Object.assign({}, s.v, { on: true, hold: s.hold, press: s.press, release: s.release, keys: s.keys, taps: s.taps, swing: s.swing });
        s.press = s.release = false; s.swing = null; s.taps = '';
        return out;
      }
      // Vez de alguém que saiu ou ficou parado: a CPU joga por ela para a mesa não travar.
      function watchTurn(ins) {
        const t = Sim.turn ? Sim.turn(world) : -1;
        if (t !== turnSlot) { turnSlot = t; turnIdle = 0; auto = false; }
        if (t < 0) return;
        const e = entrants[t]; if (!e || e.bot) return;
        const i = ins[t];
        if (i.press || i.swing || i.taps) turnIdle = 0; else turnIdle += i.on ? DT : DT * 3;
        if (turnIdle > IDLE_TURN) auto = true;
        if (auto) ins[t] = Object.assign(REST(), { on: true }, Sim.bot(world, t, 0, DT));
      }
      function drainFx() {
        if (world.say) { say = Object.assign({ n: ++sayN }, world.say); world.say = null; }
        const list = world.fx; if (!list || !list.length) return;
        for (const f of list) { f.id = ++fxSeq; f.at = world.time; fxLog.push(f); }
        list.length = 0;
        const cut = world.time - 1.2;
        while (fxLog.length && fxLog[0].at < cut) fxLog.shift();
        if (fxLog.length > 60) fxLog.splice(0, fxLog.length - 60);
      }
      function stepWorld(n, live) {
        const ins = entrants.map(e => (live ? sample(e, n) : REST()));
        if (live) watchTurn(ins);
        const t = world.time;
        Sim.step(world, ins, DT);
        if (world.time === t) world.time = t + DT;   // a simulação pode ou não contar o próprio tempo
        drainFx();
      }
      function closeMatch() {
        const r = world.result, order = (r.order || []).filter(s => entrants[s]);
        for (const e of entrants) if (!order.includes(e.slot)) order.push(e.slot);
        final = { order, winners: (r.winners || []).filter(s => entrants[s]), scores: r.scores || {} };
        phase = 'outro'; clock = 0;
        const names = final.winners.map(s => entrants[s].name);
        api.setEvent(names.length ? `${names.join(' e ')} venceu ${meta.name}!` : `${meta.name}: fim de jogo.`);
        publish();
      }
      const waiting = () => entrants.filter(e => e.pid && !ready.has(e.pid) && isOnline(e.pid));
      function startLoop() {
        stopLoop(); previous = now(); acc = 0; lastFrame = 0;
        loop = setInterval(() => {
          if (disposed || !world) return;
          const n = now(); acc += Math.min(.1, (n - previous) / 1000); previous = n;
          while (acc >= DT) {
            acc -= DT; clock += DT;
            if (phase === 'loading') {
              if (tvReady || clock >= TV_WAIT) {
                if (!tvReady && api.tvCount() === 0) { toSetup('Nenhuma TV aberta nesta sala. Abra /tv no navegador da TV e comece de novo.'); publish(); return; }
                phase = 'ready'; clock = 0; publish();
              }
            } else if (phase === 'ready') {
              if ((ready.size && !waiting().length) || clock >= READY_WAIT) { phase = 'countdown'; clock = 0; countdown = COUNT; publish(); }
            } else if (phase === 'countdown') {
              const c = Math.max(0, Math.ceil(COUNT - clock));
              if (c !== countdown) { countdown = c; if (!c) { phase = 'playing'; clock = 0; } publish(); }
            } else if (phase === 'playing') {
              const id = world.sceneId; stepWorld(n, true);
              if (world.result) closeMatch(); else if (world.sceneId !== id) publish();   // cenário novo vai inteiro
            } else if (phase === 'outro') {
              stepWorld(n, false);
              if (clock >= OUTRO) { phase = 'results'; stopLoop(); publish(); return; }
            }
          }
          if (n - lastFrame >= FRAME - 4) { lastFrame = n; streaming = true; try { api.stream(); } finally { streaming = false; } }
        }, 1000 / 60);
        if (loop.unref) loop.unref();
      }
      function snapshot() {
        if (!world) return null;
        const k = fxSeq * 1e7 + Math.round(world.time * 60);
        if (stamp !== k) { stamp = k; snap = Sim.snapshot(world); snap.t = Math.round(world.time * 1000) / 1000; snap.fx = fxLog.slice(); snap.sceneId = world.sceneId || 0; if (say) snap.say = say; }
        return snap;
      }
      function toSetup(msg) {
        stopLoop(); phase = 'setup'; world = null; entrants = []; final = null; error = msg || ''; matchId = crypto.randomUUID(); tvReady = false; ready = new Set();
      }
      function view(me, type) {
        const seated = me ? seatFor(me.pid) : null, live = me ? api.byPid(me.pid) : null, tv = type === 'tv';
        for (const e of entrants) if (e.pid) { const p = api.byPid(e.pid); if (p) { e.name = p.name; e.av = p.av; } }
        const out = {
          phase, matchId, error, level, cpus: cpuCount(), cpuMin: cpuFloor(), cpuMax: Math.max(0, Math.min(CPU.max, SEATS - humans())), cpuLevel, len, hostPid: host(), canStart: canStart(), seatMax: SEATS,
          seats: entrants.map(e => ({ slot: e.slot, pid: e.pid, bot: e.bot, name: e.name, color: e.color, av: e.av, ready: e.bot || ready.has(e.pid), touch: touch.has(e.pid) })),
          countdown, final, turn: turnSlot, turnLeft: auto ? 0 : (turnIdle > IDLE_TURN - 10 ? Math.ceil(IDLE_TURN - turnIdle) : null),
          world: tv && world && phase !== 'setup' ? snapshot() : null,
          me: type === 'phone' && seated && world ? Object.assign({ slot: seated.slot, ready: ready.has(seated.pid), cpu: auto && turnSlot === seated.slot }, Sim.private(world, seated.slot)) : null,
          spectator: type === 'phone' && !!live && !seated && phase !== 'setup',
        };
        if (streaming) { out.$merge = true; return out; }   // o cliente junta com o último envio completo
        // textos e cenário: só nos envios completos
        out.levels = Sim.levels.map(l => ({ id: l.id, name: l.name, short: l.short, how: l.how }));
        out.length = LEN ? { label: LEN.label, values: LEN.values } : null;
        out.grip = Sim.grip || 'remote'; out.gripText = Sim.gripText || '';
        out.roster = roster.map(pid => { const p = api.byPid(pid); return p ? { pid, name: p.name, color: (api.colorInfo(p.color) || {}).hex, av: p.av } : null; }).filter(Boolean);
        if (tv && world && Sim.scene) out.scene = Sim.scene(world);
        return out;
      }
      return {
        start() { roster = api.players.slice(0, SEATS).map(p => p.pid); api.setEvent(`${meta.name}: o primeiro jogador escolhe tudo no celular.`); },
        action(player, msg) {
          const pid = player.pid;
          if (msg.t === 'mo-seat' && phase === 'setup') {
            if (roster.includes(pid)) roster = roster.filter(p => p !== pid); else if (roster.length < SEATS) roster.push(pid);
            error = ''; return;
          }
          if (msg.t === 'mo-ready') {   // sensor ligado (ou modo toque) e celular na posição
            if (msg.matchId !== matchId || !seatFor(pid)) return;
            if (msg.touch) touch.add(pid); else touch.delete(pid);
            ready.add(pid); return;
          }
          if (pid !== host()) return;
          if (phase === 'setup') {
            error = '';
            if (msg.t === 'mo-level' && Number.isInteger(msg.v) && Sim.levels[msg.v]) level = msg.v;
            if (msg.t === 'mo-cpus' && Number.isInteger(msg.v)) cpus = clamp(msg.v, 0, CPU.max);
            if (msg.t === 'mo-cpulevel' && [0, 1, 2].includes(msg.v)) cpuLevel = msg.v;
            if (msg.t === 'mo-len' && LEN && Number.isInteger(msg.v) && LEN.values[msg.v] !== undefined) len = msg.v;
            if (msg.t === 'mo-start' && canStart()) beginMatch();
            return;
          }
          if (phase === 'ready' && msg.t === 'mo-go') { for (const e of entrants) if (e.pid) ready.add(e.pid); return; }
          if (phase === 'results' && msg.t === 'mo-again') { roster = roster.filter(p => api.byPid(p)); if (canStart()) beginMatch(); else toSetup(); return; }
          if (phase === 'results' && msg.t === 'mo-setup') { toSetup(); return; }
          if (msg.t === 'mo-abort') toSetup('Partida interrompida.');
        },
        tvAction(msg) { if (msg.t === 'mo-tv-ready' && msg.matchId === matchId) tvReady = true; return false; },
        input(player, msg) {
          if (msg.matchId !== matchId || !world || !seatFor(player.pid)) return;
          const s = inputs.get(player.pid) || { hold: false, press: false, release: false, swing: null, keys: '', taps: '', n: 0 };
          const hold = msg.h === 1, w = msg.s, was = s.hold;
          s.at = now(); s.active = msg.on === 1;
          s.v = {
            touch: msg.tc === 1, yaw: num(msg.y, -180, 180), pitch: num(msg.p, -90, 90), roll: num(msg.r, -180, 180),
            ax: num(msg.ax, -1, 1), ay: num(msg.ay, -1, 1), pull: num(msg.u, 0, 180), spd: num(msg.w, 0, 1), drag: typeof msg.d === 'number' && Number.isFinite(msg.d) ? clamp(msg.d, 0, 1) : null,
          };
          if (hold && !was) s.press = true;
          if (!hold && was) s.release = true;
          s.hold = hold;
          const keys = typeof msg.k === 'string' ? msg.k.slice(0, 4) : '';
          for (const k of keys) if (!s.keys.includes(k) && s.taps.length < 6) s.taps += k;
          s.keys = keys;
          // cada golpe tem um número: o mesmo golpe repetido nas mensagens seguintes não conta de novo
          if (Array.isArray(w) && Number.isInteger(w[0]) && w[0] !== s.n) {
            s.n = w[0];
            const x = num(w[2], -1, 1), y = num(w[3], -1, 1), m = Math.hypot(x, y) || 1;
            s.swing = { p: num(w[1], 0, 1), x: x / m, y: y / m, tw: num(w[4], -1, 1) };
          }
          inputs.set(player.pid, s);
        },
        view,
        onPlayerJoin(p) { if (phase === 'setup' && roster.length < SEATS && !roster.includes(p.pid)) roster.push(p.pid); },
        onPlayerLeave(pid) {
          if (api.byPid(pid)) return;   // fusão de vagas do núcleo: a pessoa continua na sala
          roster = roster.filter(p => p !== pid); inputs.delete(pid); ready.delete(pid);
          const e = seatFor(pid);
          if (e) { e.pid = null; e.bot = true; e.name += ' (CPU)'; }
          if (phase !== 'setup' && phase !== 'results' && !entrants.some(x => !x.bot)) toSetup('Todo mundo saiu da partida.');
        },
        rekey(a, b) {
          roster = roster.filter(p => p !== b).map(p => (p === a ? b : p));
          for (const e of entrants) if (e.pid === a) e.pid = b;
          if (ready.delete(a)) ready.add(b);
          inputs.delete(a); inputs.delete(b);
        },
        serialize() { return { version: 1, roster, level, cpus, cpuLevel, len, phase }; },
        restore(d) {
          toSetup();
          if (!d || d.version !== 1) { roster = api.players.slice(0, SEATS).map(p => p.pid); return; }
          roster = (d.roster || []).filter(pid => api.byPid(pid)).slice(0, SEATS);
          level = Sim.levels[d.level] ? d.level : 0; cpus = clamp(d.cpus | 0, 0, CPU.max); cpuLevel = [0, 1, 2].includes(d.cpuLevel) ? d.cpuLevel : 1;
          len = LEN && LEN.values[d.len] !== undefined ? d.len : LEN ? LEN.def || 0 : 0;
          if (d.phase && d.phase !== 'setup' && d.phase !== 'results') error = 'O servidor reiniciou. Comecem de novo.';
        },
        destroy() { disposed = true; stopLoop(); },
        _debug: { get world() { return world; }, get phase() { return phase; }, entrants: () => entrants },
      };
    },
  };
};
module.exports.LAG = LAG;
module.exports.REST = REST;
