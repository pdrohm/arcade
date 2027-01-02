// Kart uses the Arcade room, its player seats and its existing WebSocket.
const crypto = require('node:crypto');
const { performance } = require('node:perf_hooks');
const Sim = require('../../shared/kart/simulation');
const W = require('../../shared/kart/world');
const Avatar = require('../../shared/avatar');
const Cpu = require('./cpu');
const DRIVERS = ['Robô', 'Alien', 'Esqueleto', 'Gato', 'Cavaleiro', 'Geleia'];
const KARTS = ['Faísca', 'Cometa', 'Tijolinho'];
const INPUT_TTL = 350;
const listed = maps => maps.map(m => ({ id: m.id, name: m.name }));
const TRACKS = { race: listed(W.RACES), battle: listed(W.BATTLES) };
module.exports = {
  meta: {
    id: 'kart', name: 'KART', category: 'acao', control: 'botoes', glyph: '»', emoji: '🏎️',
    tagline: 'Acelere, pule, derrape e dispute. Seu celular é o controle.',
    art: 'linear-gradient(180deg,#58c8f5 0,#9fdcfb 48%,#7fd35b 48.5%,#4aa848 100%)',
    minPlayers: 1, maxPlayers: 4, spectators: true,   // até 4 pilotos; quem sobra assiste e entra na próxima largada
    howTo: [
      'Escolha seu piloto e seu modo: corrida ou batalha.',
      'Segure A para acelerar e use o analógico para virar.',
      'Aperte B para pular. Segure B e vire para derrapar. X usa item e Y ativa o turbo.',
      'Na corrida, complete as voltas antes dos outros. Na batalha, sobreviva e faça pontos.',
      'Sozinho? A CPU completa a largada. Quem começa a partida escolhe a pista e o nível dela.',
      'Largada turbo: aperte A bem na hora do JÁ!',
    ],
  },
  create(api) {
    let phase = 'setup', mode = 'race', matchId = crypto.randomUUID(), roster = [], world = null;
    let tvReady = false, countdown = 3, error = '', loop = null, inputs = new Map();
    let previous = 0, accumulator = 0, streamClock = 0, phaseClock = 0, disposed = false;
    // CPUs ficam fora do roster: o roster é só de pessoas (dono, prontos, saídas e trocas de pid).
    let cpus = [], brains = new Map(), cpuCount = 7, cpuLevel = 1, goAt = 0;
    const choice = { race: 'aurora', battle: 'forte' }; let track = 'aurora';
    const now = () => performance.now();
    const validTrack = (m, id) => id === 'sorteio' || TRACKS[m].some(t => t.id === id);
    // Na preparação a TV já mostra a pista escolhida; o sorteio só sai na largada, sem repetir a última.
    function previewTrack() { track = choice[mode] === 'sorteio' ? (TRACKS[mode].some(t => t.id === track) ? track : TRACKS[mode][0].id) : choice[mode]; }
    function drawTrack() {
      if (choice[mode] !== 'sorteio') { track = choice[mode]; return; }
      const pool = TRACKS[mode].filter(t => t.id !== track); track = (pool.length ? pool : TRACKS[mode])[Math.floor(Math.random() * Math.max(1, pool.length))].id;
    }
    function shuffled(list) { return list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]); }
    function makeCpus() {
      const n = Math.min(cpuCount, 8 - roster.length), names = shuffled(Cpu.NAMES), used = new Set(roster.map(p => p.color));
      const drivers = shuffled(DRIVERS.map((_, i) => i).filter(i => !roster.some(p => p.driver === i)));
      cpus = []; brains = new Map();
      for (let i = 0; i < n; i++) {
        const color = Cpu.COLORS.find(c => !used.has(c)); used.add(color);
        cpus.push({ pid: 'cpu-' + (i + 1), bot: true, name: 'CPU ' + names[i], av: Avatar.random(), color, driver: drivers[i % drivers.length], kart: Math.floor(Math.random() * KARTS.length), ready: true });
        brains.set('cpu-' + (i + 1), Cpu.createBrain(cpuLevel));
      }
    }
    function entrant(p, i) { return { pid: p.pid, name: p.name, av: p.av, color: api.colorInfo(p.color).hex, driver: i % DRIVERS.length, kart: 0, ready: false }; }
    function syncNames() {
      for (const p of roster) { const live = api.byPid(p.pid); if (live) { p.name = live.name; p.av = live.av; } }
    }
    function canStart() { return roster.length >= 1 && roster.length <= 4 && roster.every(p => p.ready); }
    function stopLoop() { clearInterval(loop); loop = null; inputs.clear(); }
    function publish() { if (!disposed) api.broadcast(); }
    function beginCountdown() { phase = 'countdown'; countdown = 3; phaseClock = 0; publish(); }
    function startLoop() {
      stopLoop(); previous = now(); accumulator = 0; streamClock = 0;
      loop = setInterval(() => {
        if (disposed) return;
        const n = now(); accumulator += Math.min(.1, (n - previous) / 1000); previous = n;
        while (accumulator >= 1 / 60) {
          accumulator -= 1 / 60;
          if (phase === 'loading') {
            phaseClock += 1 / 60;
            if (tvReady) { beginCountdown(); }
            else if (phaseClock >= 20) { phase = 'setup'; error = 'A TV não ficou pronta. Abra a tela da TV e tente de novo.'; stopLoop(); publish(); return; }
          } else if (phase === 'countdown') {
            phaseClock += 1 / 60;
            const next = Math.max(0, Math.ceil(3 - phaseClock));
            if (next !== countdown) { countdown = next; if (!next) { phase = 'playing'; goAt = n; } publish(); }
          } else if (phase === 'playing') {
            const sampled = new Map();
            for (const p of roster) {
              const input = inputs.get(p.pid);
              const active = !!input && n - input.at < INPUT_TTL && input.active;
              sampled.set(p.pid, active ? { steer: input.steer, throttle: input.throttle, drift: input.drift || input.pendingDrift, item: input.item || input.pendingItem, boost: input.boost || input.pendingBoost, active: true, pressed: (input.pressedAt - goAt) / 1000 } : { steer: 0, throttle: false, drift: false, item: false, boost: false, active: false });
              if (input) { input.pendingDrift = false; input.pendingItem = false; input.pendingBoost = false; }
            }
            for (const k of world.karts) if (k.bot) { if (!brains.has(k.pid)) brains.set(k.pid, Cpu.createBrain(cpuLevel)); sampled.set(k.pid, Cpu.think(world, k, brains.get(k.pid), 1 / 60)); }
            Sim.step(world, sampled, 1 / 60);
            if (world.finished) { phase = 'results'; stopLoop(); api.setEvent('Partida encerrada! Veja o resultado na TV.'); publish(); return; }
          }
        }
        streamClock += 1;
        // Three simulation ticks per 20 Hz snapshot. State transitions use the core path.
        if (streamClock >= 3) { streamClock = 0; api.stream(); }
      }, 1000 / 60);
      if (loop.unref) loop.unref();
    }
    function setupAgain() {
      stopLoop(); phase = 'setup'; world = null; error = ''; countdown = 3;
      matchId = crypto.randomUUID(); tvReady = false; cpus = []; brains.clear(); previewTrack();
      for (const p of roster) p.ready = false;
    }
    return {
      start() { roster = api.players.slice(0, 4).map(entrant); api.setEvent('Escolha CORRIDA ou BATALHA. Cada pessoa prepara seu piloto no celular.'); },
      action(player, msg) {
        const p = roster.find(x => x.pid === player.pid);
        const host = roster[0] && roster[0].pid === player.pid;
        if (phase === 'results' && msg.t === 'kart-again' && host) { setupAgain(); return; }
        if (phase !== 'setup') return;
        error = '';
        if (msg.t === 'kart-seat') {
          if (p) roster = roster.filter(x => x.pid !== player.pid);
          else if (roster.length < 4) roster.push(entrant(player, roster.length));
          return;
        }
        if (!p) return;
        if (msg.t === 'kart-mode' && host && ['race', 'battle'].includes(msg.mode)) {
          mode = msg.mode; previewTrack(); for (const x of roster) x.ready = false;
        }
        if (msg.t === 'kart-track' && host && validTrack(mode, msg.id)) { choice[mode] = msg.id; previewTrack(); }
        if (msg.t === 'kart-cpus' && host && Number.isInteger(msg.n) && msg.n >= 0 && msg.n <= 7) cpuCount = msg.n;
        if (msg.t === 'kart-level' && host && Number.isInteger(msg.n) && Cpu.LEVELS[msg.n]) cpuLevel = msg.n;
        if (msg.t === 'kart-select') {
          if (Number.isInteger(msg.driver) && msg.driver >= 0 && msg.driver < DRIVERS.length) p.driver = msg.driver;
          if (Number.isInteger(msg.kart) && msg.kart >= 0 && msg.kart < KARTS.length) p.kart = msg.kart;
          p.ready = false;
        }
        if (msg.t === 'kart-ready') p.ready = !p.ready;
        if (msg.t === 'kart-start' && host && canStart()) {
          syncNames(); drawTrack(); makeCpus(); world = Sim.createMatch(roster.concat(cpus), mode, track); phase = 'loading'; phaseClock = 0; startLoop();
        }
      },
      tvAction(msg) {
        if (msg.t !== 'kart-tv-ready' || msg.matchId !== matchId || tvReady) return false;
        tvReady = true;
        return true;
      },
      input(player, msg) {
        if (!['loading', 'countdown', 'playing'].includes(phase) || msg.matchId !== matchId || !roster.some(p => p.pid === player.pid)) return;
        if (typeof msg.steer !== 'number' || !Number.isFinite(msg.steer)) return;
        const old = inputs.get(player.pid);
        inputs.set(player.pid, {
          at: now(), steer: Math.max(-1, Math.min(1, msg.steer)), throttle: msg.throttle === true, drift: msg.drift === true,
          item: msg.item === true, boost: msg.boost === true, active: msg.active === true,
          pressedAt: msg.throttle === true ? (old && old.throttle ? old.pressedAt : now()) : 0,
          pendingDrift: !!(old && old.pendingDrift) || (msg.drift === true && !(old && old.drift)),
          pendingItem: !!(old && old.pendingItem) || (msg.item === true && !(old && old.item)),
          pendingBoost: !!(old && old.pendingBoost) || (msg.boost === true && !(old && old.boost)),
        });
      },
      view(me, type) {
        syncNames();
        const snapshot = world ? Sim.publicState(world) : null;
        const mine = world && me ? world.karts.find(p => p.pid === me.pid) : null;
        // Cada celular recebe só o próprio inventário. A TV recebe os itens para desenhar o HUD da corrida.
        if (snapshot && type !== 'tv') for (const p of snapshot.karts) delete p.item;
        return { phase, mode, matchId, hostPid: roster[0] ? roster[0].pid : null, roster: roster.map(p => ({ ...p })), cpus: cpus.map(p => ({ ...p })), cpuCount, cpuLevel, levels: Cpu.LEVELS.map(l => l.name),
          tracks: TRACKS[mode], trackChoice: choice[mode], track, trackName: W.map(track).name, canStart: canStart(), tvReady, countdown, error,
          drivers: DRIVERS, karts: KARTS, world: snapshot,
          private: type === 'phone' && mine ? { item: mine.item, boostCooldown: mine.boostCooldown, driftCharge: mine.driftCharge, hp: mine.hp, respawn: mine.respawn, boost: mine.boost, hit: Math.max(mine.lastHit, mine.bump) } : null };
      },
      onPlayerJoin(p) { if (phase === 'setup' && roster.length < 4) roster.push(entrant(p, roster.length)); },
      onPlayerLeave(pid) {
        // A core identity merge removes a duplicate seat, not the surviving driver.
        if (api.byPid(pid)) return;
        roster = roster.filter(p => p.pid !== pid); inputs.delete(pid);
        if (world) world.karts = world.karts.filter(p => p.pid !== pid);
        if (phase !== 'setup' && roster.length < 1) api.exit('Sem pilotos: voltamos para a biblioteca.');
      },
      rekey(oldPid, newPid) {
        if (roster.some(p => p.pid === oldPid)) roster = roster.filter(p => p.pid !== newPid);
        for (const p of roster) if (p.pid === oldPid) p.pid = newPid;
        if (world) {
          if (world.karts.some(p => p.pid === oldPid)) world.karts = world.karts.filter(p => p.pid !== newPid);
          for (const p of world.karts) if (p.lastAttacker === oldPid) p.lastAttacker = newPid;
          for (const p of world.karts) if (p.pid === oldPid) p.pid = newPid;
          for (const p of world.results || []) if (p.pid === oldPid) p.pid = newPid;
          for (const p of world.projectiles || []) if (p.owner === oldPid) p.owner = newPid;
        }
        inputs.delete(oldPid); inputs.delete(newPid);
      },
      serialize() { return { version: 1, mode, roster, cpus, cpuCount, cpuLevel, choice, track, phase: phase === 'results' ? phase : 'setup', world: phase === 'results' ? world : null }; },
      restore(data) {
        setupAgain();
        if (data.version !== 1) { roster = api.players.slice(0, 4).map(entrant); return; }
        mode = data.mode === 'battle' ? 'battle' : 'race';
        if (Number.isInteger(data.cpuCount)) cpuCount = Math.max(0, Math.min(7, data.cpuCount));
        if (Cpu.LEVELS[data.cpuLevel]) cpuLevel = data.cpuLevel;
        for (const m of ['race', 'battle']) if (data.choice && validTrack(m, data.choice[m])) choice[m] = data.choice[m];
        previewTrack();
        roster = (data.roster || []).filter(p => api.byPid(p.pid)).slice(0, 4).map(p => ({ ...p, ready: false }));
        if (data.phase === 'results' && data.world) { phase = 'results'; world = data.world; cpus = data.cpus || []; track = W.map(world.map || mode).id; }
        else error = 'Servidor reiniciado. Os pilotos foram mantidos; preparem uma nova largada.';
      },
      destroy() { disposed = true; stopLoop(); },
    };
  },
};
