// ITO — tela do celular: carta secreta, dica e a fila da mesa.
'use strict';
(() => {
  let styled = false, sel = null, lastKey = '', lastBase = '', lastLevel = '';
  const drafts = {};
  const style = `
    .itp-hero { background:#f0443a; color:#fff; border:3px solid #0f0f14; box-shadow:5px 5px 0 #0f0f14; padding:14px 16px; }
    .itp-k { display:inline-block; background:#0f0f14; color:#f1f0ea; font-family:'JetBrains Mono',monospace; font-weight:700; font-size:12px; letter-spacing:.06em; padding:5px 9px; text-transform:uppercase; }
    .itp-k .pix { font-family:'Archivo',sans-serif; font-weight:900; letter-spacing:0; color:#ffce1f; font-size:16px; }
    .itp-hero h2 { font-size:27px; font-weight:900; font-stretch:112%; line-height:1.08; margin-top:10px; }
    .itp-sc { display:flex; justify-content:space-between; margin-top:10px; color:#0f0f14; }
    .itp-sc > span { max-width:48%; background:#fff; border:2px solid #0f0f14; padding:5px 8px; font-size:14px; font-weight:800; line-height:1.15; }
    .itp-sc b { font-size:18px; font-weight:900; margin-right:3px; }
    .itp-lbl { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:#55555e; margin-bottom:10px; }
    .itp-my { background:#fff; border:3px solid #0f0f14; box-shadow:5px 5px 0 #0f0f14; }
    .itp-my.sel { background:#ffce1f; }
    .itp-my + .itp-my { margin-top:12px; }
    .itp-top { display:flex; align-items:center; padding:10px 12px; }
    .itp-n { flex:none; min-width:92px; text-align:center; font-family:'Archivo',sans-serif; font-weight:900; font-stretch:112%; font-size:48px; line-height:1; background:#0f0f14; color:#ffce1f; padding:8px 10px; margin-right:12px; }
    .itp-top .btn { flex:1; }
    .itp-in { display:flex; border-top:3px solid #0f0f14; }
    .itp-in input { flex:1; min-width:0; border:0; margin:0; padding:12px; font-size:17px; font-weight:700; background:#fff; color:#0f0f14; box-shadow:none; }
    .itp-in button { flex:none; border:0; border-left:3px solid #0f0f14; background:#35d07f; color:#0f0f14; font-weight:900; font-size:15px; padding:0 14px; }
    .itp-in button.sent { background:#e4e2d9; }
    .itp-slot { display:block; width:100%; border:3px dashed #0f0f14; background:#ffce1f; color:#0f0f14; font-weight:900; font-size:15px; padding:11px; margin:7px 0; }
    .itp-row { display:flex; align-items:center; background:#fff; border:3px solid #0f0f14; padding:8px 10px; margin:7px 0; }
    .itp-row > * + * { margin-left:10px; }
    .itp-row .i { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:13px; min-width:18px; }
    .itp-row .c { flex:1; min-width:0; font-weight:800; font-size:16px; line-height:1.2; word-wrap:break-word; }
    .itp-row .c small { display:block; font-weight:600; font-size:12px; color:#55555e; }
    .itp-row .n { font-family:'Archivo',sans-serif; font-weight:900; font-stretch:112%; font-size:25px; line-height:1; }
    .itp-row.ok { background:#35d07f; } .itp-row.bad { background:#f0443a; color:#fff; } .itp-row.ok small { color:#0f0f14; } .itp-row.bad small { color:#fff; }
    .itp-row.me { box-shadow:4px 4px 0 #0f0f14; }
    .itp-row.mv { background:#ffce1f; }
    .itp-row em { font-style:normal; font-family:'JetBrains Mono',monospace; font-weight:700; font-size:11px; border:2px solid #0f0f14; padding:4px 6px; background:#fff; color:#0f0f14; }
    .itp-opt { display:flex; }
    .itp-opt button { flex:1; min-width:0; padding:12px 4px; font-size:28px; } .itp-opt button + button { margin-left:10px; }
    .itp-lv { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:14px; }
    .itp-big { font-size:28px; font-weight:900; font-stretch:112%; line-height:1.1; margin-top:8px; }
  `;
  const ensure = () => { if (styled) return; const el = document.createElement('style'); el.textContent = style; document.head.appendChild(el); styled = true; };
  const pix = n => `<span class="pix">${n}</span>`;
  const nums = t => (String(t).match(/\d+/g) || []).map(Number);
  const typing = () => { const a = document.activeElement; return !!a && /^itp-c-/.test(a.id || ''); };

  function sendClue(c, id) {
    const k = c.G.mine.find(x => x.id === id), t = String(drafts[id] === undefined ? '' : drafts[id]).trim();
    if (!k || drafts[id] === undefined || t === k.clue) return true;
    if (nums(t).includes(k.n)) { ARCADE.toast('Não pode dizer o seu número!'); return false; }
    ARCADE.send({ t: 'clue', id, text: t });
    return true;
  }
  const ply = (c, pid) => c.C.players.find(p => p.pid === pid);
  const movable = (c, k) => { const p = ply(c, k.pid); return k.pid === c.you.pid || !p || p.on === false; };

  function row(c, k, i) {
    const G = c.G, p = ply(c, k.pid), play = G.phase === 'play', open = k.n !== null, can = play && movable(c, k);
    return `<div class="itp-row ${open ? (k.bad ? 'bad' : 'ok') : ''} ${k.pid === c.you.pid ? 'me' : ''} ${sel === k.id ? 'mv' : ''}" ${can ? `data-a="pegar" data-id="${k.id}"` : ''}>
      ${i >= 0 ? `<span class="i">${i + 1}</span>` : ''}${p ? c.avatar(p, 30) : ''}<span class="c">${k.clue ? c.esc(k.clue) : (i >= 0 ? 'dica falada' : 'pensando…')}<small>${p ? c.esc(p.name) : '—'}</small></span>
      ${open ? `<span class="n">${k.n}</span>` : can ? `<em>${sel === k.id ? 'CANCELAR' : i >= 0 ? 'MOVER' : 'PÔR NA FILA'}</em>` : ''}</div>`;
  }
  function fila(c) {
    const G = c.G, mov = G.phase === 'play' && sel;
    const slot = (after, txt) => `<button class="itp-slot" data-a="por" data-after="${after}">${txt}</button>`;
    let h = '', prev = '';
    G.line.forEach((k, i) => {
      if (mov && k.id !== sel && prev !== sel) h += slot(prev, i ? '↕ PÔR AQUI' : '↑ É A MENOR');
      h += row(c, k, i); prev = k.id;
    });
    if (mov && prev !== sel) h += slot(prev, G.line.length ? '↓ É A MAIOR' : 'PÔR A PRIMEIRA CARTA');
    return `<div class="box"><p class="itp-lbl">Fila da mesa · menor em cima</p>${h || '<p class="sub mut">Ninguém pôs carta ainda.</p>'}</div>`;
  }
  const evento = c => c.C.event ? `<p class="center" style="font-weight:800;font-size:17px">${c.hl(c.C.event.text)}</p>` : '';

  ARCADE.register('ito', {
    phone: {
      key(c) {
        const G = c.G; if (!G || !c.you) return '';
        if (sel && !G.line.concat(G.hand).some(k => k.id === sel)) sel = null;
        const base = [G.phase, G.level, G.theme ? G.theme.t : '', c.you.pid, G.mine.map(k => k.id + k.placed).join()].join('|');
        // no meio da digitação a tela não redesenha: o teclado fecharia a cada jogada dos outros
        if (typing() && base === lastBase) return lastKey;
        lastBase = base;
        lastKey = base + JSON.stringify([G.cfg, G.lives, G.line, G.hand, G.ready, G.mine, G.shown, sel, c.C.players.map(p => [p.pid, p.name, p.color, p.on, p.av]), c.C.event ? c.C.event.text : '']);
        return lastKey;
      },
      html(c) {
        ensure();
        const G = c.G, esc = c.esc; if (!G || !c.you) return '';
        if (G.phase === 'setup') {
          return `<div class="itp-hero"><span class="itp-k">Todos juntos</span><h2>ITO</h2><p style="font-weight:700;margin-top:6px">Cada um tem um número secreto. Montem a fila em ordem só com dicas.</p></div>
            <div class="box"><p class="itp-lbl">Quantos níveis</p><div class="itp-opt">${G.options.map(n => `<button class="btn ${n === G.cfg.levels ? 'warn' : ''}" data-a="niveis" data-n="${n}">${n}</button>`).join('')}</div>
            <p class="sub mut" style="margin-top:12px">A cada nível, mais cartas na mão. A mesa tem 3 vidas.</p></div>
            <button class="btn big ok" data-a="begin">Começar</button>`;
        }
        const hero = `<div class="itp-hero"><span class="itp-k">Nível ${pix(G.level)} de ${pix(G.levels)} · vidas ${pix(G.lives)}</span><h2>${esc(G.theme.t)}</h2>
          <div class="itp-sc"><span><b>1</b> ${esc(G.theme.lo)}</span><span><b>100</b> ${esc(G.theme.hi)}</span></div></div>`;
        if (G.phase === 'play') {
          const pronto = G.ready.includes(c.you.pid);
          const minhas = G.mine.map(k => { const d = drafts[k.id] === undefined ? k.clue : drafts[k.id];
            return `<div class="itp-my ${sel === k.id ? 'sel' : ''}"><div class="itp-top"><span class="itp-n">${k.n}</span><button class="btn ${sel === k.id ? '' : k.placed ? 'ghost' : 'warn'}" data-a="pegar" data-id="${k.id}">${sel === k.id ? 'Cancelar' : k.placed ? 'Mover na fila' : 'Pôr na fila'}</button></div>
              <div class="itp-in"><input id="itp-c-${k.id}" data-id="${k.id}" maxlength="32" placeholder="sua dica (ou fale em voz alta)" autocomplete="off" enterkeyhint="send" value="${esc(d)}"><button class="${k.clue && d === k.clue ? 'sent' : ''}" data-a="dica" data-id="${k.id}">${k.clue && d === k.clue ? 'NA TV' : 'MOSTRAR'}</button></div></div>`; }).join('');
          const outros = G.hand.filter(k => k.pid !== c.you.pid);
          return `${hero}
            ${G.mine.length ? `<div><p class="itp-lbl">${G.mine.length > 1 ? 'Suas cartas secretas' : 'Sua carta secreta'}</p>${minhas}</div>` : '<div class="box center"><b>Você entra no próximo nível.</b></div>'}
            ${fila(c)}
            ${G.complete && G.mine.length ? `<button class="btn big ${pronto ? 'ghost' : 'ok'}" data-a="pronto">${pronto ? 'Esperar, quero mudar' : 'Pronto, pode virar!'}</button><p class="center itp-lv">${G.ready.length} de ${c.C.players.length} prontos</p>` : ''}
            ${outros.length ? `<div class="box"><p class="itp-lbl">Ainda na mão</p>${outros.map(k => row(c, k, -1)).join('')}</div>` : ''}
            ${G.line.length ? '' : '<button class="btn ghost" data-a="tema">Trocar o tema</button>'}`;
        }
        if (G.phase === 'reveal') return `${hero}${evento(c)}${fila(c)}`;
        const fim = G.phase === 'end';
        const txt = fim ? (G.won ? 'Vocês venceram!' : 'Acabaram as vidas.') : G.misses ? `${G.misses} fora de ordem` : 'Nível perfeito!';
        return `<div class="box center" style="background:${fim && !G.won ? '#f0443a;color:#fff' : G.misses && !fim ? '#ffce1f' : '#35d07f'}"><span class="itp-k">${fim ? 'Fim de jogo' : `Nível ${pix(G.level)}`}</span><div class="itp-big">${txt}</div>
            <p style="font-weight:700;margin-top:6px">${fim ? `Chegaram ao nível ${G.level} de ${G.levels}.` : `Vidas: ${G.lives} de ${G.maxLives}${G.healed ? ' (uma de volta!)' : ''}`}</p></div>
          ${fim ? '<button class="btn big ok" data-a="again">Jogar de novo</button><button class="btn ghost" data-a="setup">Mudar o tamanho</button>' : '<button class="btn big ok" data-a="next">Próximo nível →</button>'}
          ${fila(c)}`;
      },
      after(c) {
        const G = c.G; if (!G) return;
        const k = `${G.phase}:${G.level}`;
        if (k !== lastLevel) {
          lastLevel = k; sel = null;
          if (G.phase === 'play') for (const id of Object.keys(drafts)) if (!G.mine.some(m => m.id === id)) delete drafts[id];
        }
        for (const m of G.mine) {
          const i = document.getElementById('itp-c-' + m.id); if (!i || i._ito) continue;
          i._ito = true;
          i.oninput = () => { drafts[m.id] = i.value; const b = i.parentNode.querySelector('button'); b.textContent = 'MOSTRAR'; b.className = ''; };
          i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ARCADE.games.ito.phone.act('dica', i, c); } };
          // espera o toque que tirou o foco virar clique antes de redesenhar
          i.onblur = () => setTimeout(() => { if (!typing()) ARCADE.redraw(); }, 300);
        }
      },
      act(a, el, c) {
        const send = ARCADE.send, id = el && el.dataset ? el.dataset.id : '';
        switch (a) {
          case 'niveis': return send({ t: 'config', cfg: { levels: Number(el.dataset.n) } });
          case 'begin': case 'next': case 'again': case 'setup': return send({ t: a });
          case 'tema': for (const k of Object.keys(drafts)) delete drafts[k]; return send({ t: 'theme' });
          case 'dica': {
            if (sendClue(c, id)) { const i = document.getElementById('itp-c-' + id); if (i) i.blur(); }
            return;
          }
          case 'pegar': {
            if (sel !== id && !sendClue(c, id)) return;
            sel = sel === id ? null : id;
            // primeira carta da mesa: não há o que escolher
            if (sel && !c.G.line.length) { sel = null; return send({ t: 'place', id, after: null }); }
            return ARCADE.redraw();
          }
          case 'por': { const m = sel; sel = null; if (m) send({ t: 'place', id: m, after: el.dataset.after || null }); return; }
          case 'pronto': return send({ t: 'ready' });
        }
      },
    },
  });
})();
