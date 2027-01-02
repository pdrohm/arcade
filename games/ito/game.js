// ITO: cooperativo. Cada um tem cartas secretas de 1 a 100 e dá uma dica dentro do tema,
// sem dizer o número. A mesa monta uma fila do menor para o maior e a TV vira carta por carta.
const TEMAS = require('./cards.js');
const FLIP_MS = Number(process.env.ITO_FLIP_MS) || 1900;
const MAX_LIVES = 3;
const MAX_CARDS = 16;                                   // o que cabe na TV
const NIVEIS = { 2: [1, 2], 3: [1, 2, 3], 5: [1, 1, 2, 2, 3] };   // cartas por pessoa em cada nível
const pick = a => a[Math.floor(Math.random() * a.length)];
const clean = t => (typeof t === 'string' ? t : '').replace(/\s+/g, ' ').trim().slice(0, 32);

module.exports = {
  meta: {
    id: 'ito', name: 'ITO', category: 'cartas', glyph: '100', emoji: '🔢',
    tagline: 'Seu número é secreto. Dê uma dica e, juntos, ponham as cartas em ordem.',
    art: 'linear-gradient(135deg,#f0443a 0%,#a3182a 55%,#3b0711 100%)',
    minPlayers: 2, maxPlayers: 8,
    howTo: [
      'Todos jogam juntos. Cada um recebe uma carta secreta, de 1 a 100.',
      'A TV mostra um tema. Diga algo do tema que combine com o seu número, sem falar o número.',
      'Conversem e ponham as cartas na fila, da menor para a maior.',
      'A TV vira uma por uma. Carta menor que uma anterior custa 1 das 3 vidas.',
      'A cada nível vêm mais cartas. Nível sem erro devolve 1 vida.',
    ],
  },
  create(api) {
    let s = { phase: 'setup', cfg: { levels: 3 }, level: 0, lives: MAX_LIVES, theme: null, used: [], cards: [], line: [], ready: {}, shown: 0, won: false, healed: false, history: [] };

    const card = id => s.cards.find(k => k.id === id);
    const online = pid => { const p = api.byPid(pid); return !!p && p.on !== false; };
    const complete = () => s.cards.length > 0 && s.line.length === s.cards.length;
    const levels = () => NIVEIS[s.cfg.levels];

    function newTheme() {
      let livres = TEMAS.map((t, i) => i).filter(i => !s.used.includes(i));
      if (!livres.length) { s.used = []; livres = TEMAS.map((t, i) => i); }
      const i = pick(livres);
      s.used.push(i); s.theme = TEMAS[i];
    }
    function deal() {
      s.level++;
      const each = Math.max(1, Math.min(levels()[s.level - 1], Math.floor(MAX_CARDS / api.players.length)));
      const nums = new Set();
      while (nums.size < each * api.players.length) nums.add(1 + Math.floor(Math.random() * 100));
      const ns = [...nums]; let i = 0;
      s.cards = [];
      for (const p of api.players) for (let k = 0; k < each; k++) { s.cards.push({ id: `${s.level}-${i}`, pid: p.pid, n: ns[i], clue: '' }); i++; }
      s.line = []; s.ready = {}; s.shown = 0; s.healed = false; s.phase = 'play';
      newTheme();
      api.clearTimer();
      api.setEvent(`Nível ${s.level}: ${s.theme.t}. Deem as dicas!`, null);
    }
    // maior número já virado antes da posição i
    const topBefore = i => s.line.slice(0, i).reduce((m, id) => Math.max(m, card(id).n), 0);
    const wrong = i => card(s.line[i]).n < topBefore(i);
    const misses = () => s.line.slice(0, s.shown).filter((id, i) => wrong(i)).length;

    function checkReady() {
      if (s.phase !== 'play' || !complete()) return;
      const donos = [...new Set(s.cards.map(k => k.pid))].filter(online);
      if (!donos.length || !donos.every(pid => s.ready[pid])) return;
      s.phase = 'reveal'; s.shown = 0;
      api.armTimer(FLIP_MS);
      api.setEvent('Fila fechada. Virando as cartas…', null);
    }
    function flip() {
      const i = s.shown; s.shown++;
      const k = card(s.line[i]), dono = (api.byPid(k.pid) || {}).name || 'Alguém';
      if (wrong(i)) { s.lives = Math.max(0, s.lives - 1); api.setEvent(`${dono} tinha ${k.n}: fora de ordem! Menos uma vida.`, null); }
      else api.setEvent(`${dono} tinha ${k.n}. Certo!`, null);
      if (s.shown < s.line.length) api.armTimer(FLIP_MS); else finish();
    }
    function finish() {
      api.clearTimer();
      const erros = misses();
      s.history.push({ level: s.level, theme: s.theme.t, misses: erros });
      s.won = s.lives > 0 && s.level >= levels().length;
      if (s.lives <= 0 || s.won) { s.phase = 'end'; return; }
      if (!erros && s.lives < MAX_LIVES) { s.lives++; s.healed = true; }
      s.phase = 'result';
    }
    function begin() { s.level = 0; s.lives = MAX_LIVES; s.won = false; s.history = []; deal(); }
    function dropPlayer(pid) {
      const fora = new Set(s.cards.filter(k => k.pid === pid).map(k => k.id));
      // as já viradas ficam na mesa: tirar mexeria no que a turma já viu
      if (s.phase !== 'play') return;
      s.cards = s.cards.filter(k => !fora.has(k.id));
      s.line = s.line.filter(id => !fora.has(id));
      delete s.ready[pid];
      checkReady();
    }

    return {
      start() { s.phase = 'setup'; api.clearTimer(); api.setEvent('Escolham o tamanho da partida.', null); },
      onTimeUp() { if (s.phase === 'reveal') flip(); },
      action(p, msg) {
        switch (msg.t) {
          case 'config': {
            const n = msg.cfg && msg.cfg.levels;
            if (s.phase === 'setup' && Number.isInteger(n) && Object.prototype.hasOwnProperty.call(NIVEIS, n)) s.cfg.levels = n;
            return;
          }
          case 'begin': if (s.phase === 'setup') begin(); return;
          case 'theme':
            if (s.phase !== 'play' || s.line.length) return;
            newTheme(); for (const k of s.cards) k.clue = '';
            api.setEvent(`Tema novo: ${s.theme.t}.`, null);
            return;
          case 'clue': {
            const k = card(msg.id);
            if (s.phase !== 'play' || !k || k.pid !== p.pid) return;
            const t = clean(msg.text);
            if ((t.match(/\d+/g) || []).some(x => Number(x) === k.n)) return;   // dizer o número estraga o jogo
            k.clue = t;
            return;
          }
          case 'place': {
            // msg.after = id da carta que fica antes desta; null = começo da fila
            const k = card(msg.id);
            if (s.phase !== 'play' || !k || (k.pid !== p.pid && online(k.pid))) return;
            if (msg.after === k.id) return;
            if (msg.after != null && !s.line.includes(msg.after)) return;
            s.line = s.line.filter(id => id !== k.id);
            s.line.splice(msg.after == null ? 0 : s.line.indexOf(msg.after) + 1, 0, k.id);
            s.ready = {};                               // a fila mudou: todo mundo confirma de novo
            return;
          }
          case 'take': {
            const k = card(msg.id);
            if (s.phase !== 'play' || !k || k.pid !== p.pid) return;
            s.line = s.line.filter(id => id !== k.id); s.ready = {};
            return;
          }
          case 'ready':
            if (s.phase !== 'play' || !complete()) return;
            if (s.ready[p.pid]) delete s.ready[p.pid]; else s.ready[p.pid] = true;
            checkReady();
            return;
          case 'next': if (s.phase === 'result') deal(); return;
          case 'again': if (s.phase === 'end') begin(); return;
          case 'setup': if (s.phase === 'end') { s.phase = 'setup'; api.setEvent('Escolham o tamanho da partida.', null); } return;
        }
      },
      onPlayerJoin() {},
      onPlayerLeave(pid) { dropPlayer(pid && pid.pid ? pid.pid : pid); },
      rekey(o, n) {
        for (const k of s.cards) if (k.pid === o) k.pid = n;
        if (s.ready[o]) { s.ready[n] = true; delete s.ready[o]; }
      },
      view(me) {
        const fim = s.phase === 'result' || s.phase === 'end';
        const pub = id => {
          const k = card(id), i = s.line.indexOf(id);
          const open = fim || (s.phase === 'reveal' && i >= 0 && i < s.shown);
          return { id, pid: k.pid, clue: k.clue, n: open ? k.n : null, bad: open && i >= 0 ? wrong(i) : false };
        };
        const setup = s.phase === 'setup';
        return {
          phase: s.phase, cfg: s.cfg, options: Object.keys(NIVEIS).map(Number), level: s.level, levels: levels().length, lives: s.lives, maxLives: MAX_LIVES,
          theme: setup ? null : s.theme, total: s.cards.length, shown: s.shown, won: s.won, healed: s.healed, misses: setup ? 0 : misses(), history: s.history,
          line: setup ? [] : s.line.map(pub),
          hand: setup ? [] : s.cards.filter(k => !s.line.includes(k.id)).map(k => pub(k.id)),
          ready: Object.keys(s.ready), complete: complete(),
          mine: me && !setup ? s.cards.filter(k => k.pid === me.pid).map(k => ({ id: k.id, n: k.n, clue: k.clue, placed: s.line.includes(k.id) })) : [],
        };
      },
      serialize: () => ({ s }),
      restore(d) { if (d && d.s) { s = { ...s, ...d.s }; if (s.phase === 'reveal' && !api.timerEnd) api.armTimer(FLIP_MS); } },
    };
  },
};
