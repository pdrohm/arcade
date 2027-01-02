// ITO — tela da TV. Visual "fliperama de papel" (shared/ui.css). Cor das cartas: #f0443a.
// Roda na TV de 2016 (Chrome 47): nada de var(), gap em flex, grid nem inset. 1rem = 1% da largura.
'use strict';
(() => {
  let lastKey = '';
  const style = `
    .it-stage { width:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#0f0f14; }
    .it-stage > * { flex:none; }
    .it-stage > * + * { margin-top:1.3rem; }
    .it-theme { width:100%; background:#f0443a; border:.25rem solid #0f0f14; box-shadow:.5rem .5rem 0 #0f0f14; padding:.9rem 1.4rem 1rem; }
    .it-theme .t { font-size:3rem; font-weight:900; font-stretch:112%; line-height:1.05; color:#fff; }
    .it-scale { display:flex; align-items:center; margin-top:.7rem; }
    .it-scale .e { flex:none; max-width:46%; display:flex; align-items:center; background:#fff; border:.2rem solid #0f0f14; padding:.35rem .8rem; font-size:1.5rem; font-weight:800; line-height:1.1; }
    .it-scale b { font-size:1.9rem; font-weight:900; line-height:1; }
    .it-scale .e.lo b { margin-right:.7rem; }
    .it-scale .e.hi b { margin-left:.7rem; }
    .it-scale .l { flex:1; height:.35rem; background:#0f0f14; min-width:2rem; }
    .it-row { display:flex; flex-wrap:wrap; justify-content:center; margin:0 -.5rem; }
    .it-stage > .it-row { margin-top:1.5rem; }
    .it-stage > .it-row + * { margin-top:.5rem; }
    .it-card { position:relative; display:flex; flex-direction:column; margin:0 .5rem 1rem; background:#fff; border:.25rem solid #0f0f14; box-shadow:.35rem .35rem 0 #0f0f14; }
    .it-card .top { flex:1; display:flex; align-items:center; justify-content:center; font-family:'Archivo',sans-serif; font-weight:900; font-stretch:112%; letter-spacing:-.02em; line-height:1; }
    .it-card .top.back { background-color:#0f0f14; color:#ffce1f; background-image:radial-gradient(rgba(241,240,234,.22) .1rem, transparent .12rem); background-size:.8rem .8rem; }
    .it-card .cl { display:flex; align-items:center; justify-content:center; font-weight:800; line-height:1.05; padding:.2rem .4rem; border-top:.2rem solid #0f0f14; word-wrap:break-word; overflow:hidden; }
    .it-card .cl.no { color:#55555e; font-weight:600; }
    .it-card .who { border-top:.2rem solid #0f0f14; padding:.3rem .4rem; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .it-card .pos { position:absolute; left:-.25rem; top:-.25rem; background:#f1f0ea; border:.2rem solid #0f0f14; font-family:'JetBrains Mono',monospace; font-weight:700; font-size:1rem; line-height:1; padding:.25rem .4rem; }
    .it-card.ok .top { background:#35d07f; }
    .it-card.bad .top { background:#f0443a; color:#fff; }
    .it-card.bad { transform:rotate(-3deg); }
    .it-card.now { animation:itflip .35s; }
    .it-b .it-card { width:13.4rem; height:19rem; } .it-b .top { font-size:7.6rem; } .it-b .cl { height:4.4rem; font-size:1.55rem; } .it-b .who { font-size:1.45rem; }
    .it-m .it-card { width:10.6rem; height:13.4rem; } .it-m .top { font-size:5rem; } .it-m .cl { height:3.6rem; font-size:1.2rem; } .it-m .who { font-size:1.15rem; }
    .it-s .it-card { width:8.7rem; height:9rem; } .it-s .top { font-size:3.1rem; } .it-s .cl { height:2.7rem; font-size:.98rem; } .it-s .who { font-size:.95rem; padding:.15rem; } .it-s .pos { font-size:.8rem; padding:.2rem .3rem; }
    .it-empty { border:.25rem dashed #0f0f14; padding:2.2rem 3rem; font-size:2.2rem; font-weight:800; }
    .it-hands { display:flex; flex-wrap:wrap; justify-content:center; margin:0 -.35rem -.7rem; }
    .it-stage > .it-hands { margin-top:.7rem; }
    .it-chip { display:flex; align-items:center; margin:0 .35rem .7rem; background:#e4e2d9; border:.2rem solid #0f0f14; padding:.35rem .8rem .35rem .35rem; font-size:1.3rem; font-weight:800; }
    .it-chip .avatar { margin-right:.5rem; }
    .it-chip i { font-style:normal; color:#55555e; }
    .it-lbl { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:1.15rem; letter-spacing:.06em; text-transform:uppercase; }
    .it-msg { display:inline-block; background:#fff; border:.25rem solid #0f0f14; box-shadow:.4rem .4rem 0 #0f0f14; padding:.8rem 1.6rem; font-size:2rem; font-weight:900; }
    .it-msg.g { background:#35d07f; } .it-msg.y { background:#ffce1f; } .it-msg.r { background:#f0443a; color:#fff; }
    .it-title { font-weight:900; font-stretch:125%; text-transform:uppercase; font-size:9rem; line-height:.9; }
    .it-how { text-align:left; max-width:56rem; }
    .it-how p { display:flex; align-items:center; font-size:1.9rem; font-weight:700; line-height:1.25; }
    .it-how p + p { margin-top:1rem; }
    .it-how .pix { font-family:'Archivo',sans-serif; font-weight:900; letter-spacing:0; flex:none; width:3.6rem; height:3.6rem; line-height:3.3rem; text-align:center; background:#ffce1f; border:.2rem solid #0f0f14; font-size:2.2rem; margin-right:1.2rem; }
    .it-head { background:#f0443a; border:3px solid #0f0f14; box-shadow:5px 5px 0 #0f0f14; padding:14px 16px; color:#fff; }
    .it-head h2 { font-weight:900; font-stretch:125%; font-size:44px; line-height:.95; margin-top:8px; }
    .it-head .k { display:inline-block; background:#0f0f14; color:#f1f0ea; font-family:'JetBrains Mono',monospace; font-weight:700; font-size:12px; letter-spacing:.08em; padding:4px 8px; }
    .it-head .r { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:15px; margin-top:8px; text-transform:uppercase; }
    .it-head .r .pix { font-family:'Archivo',sans-serif; font-weight:900; letter-spacing:0; font-size:22px; }
    .it-many .pl { padding:2px 10px; font-size:16px; } .it-many .pl + .pl { margin-top:5px; }
    .it-st { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:13px; letter-spacing:.08em; text-transform:uppercase; color:#55555e; margin-bottom:10px; }
    .it-lives { display:flex; margin-top:10px; }
    .it-lives svg { width:50px; height:45px; margin-right:10px; }
    .it-inf { font-family:'JetBrains Mono',monospace; font-weight:700; font-size:14px; color:#0f0f14; }
    .it-inf.on { background:#35d07f; border:2px solid #0f0f14; padding:3px 7px; }
    .it-hist { display:flex; align-items:center; font-weight:800; font-size:17px; padding:7px 0; }
    .it-hist span { flex:1; } .it-hist b { font-family:'JetBrains Mono',monospace; font-size:14px; }
    @keyframes itflip { from { transform:scaleX(0); } }
  `;
  const heart = on => `<svg viewBox="0 0 29 26"><path d="M3 3h8v3h7V3h8v3h3v8h-3v3h-3v3h-3v3h-3v3h-5v-3H9v-3H6v-3H3v-3H0V6h3z" fill="${on ? '#ffce1f' : '#a3182a'}" stroke="#0f0f14" stroke-width="1.6"/></svg>`;
  const pix = n => `<span class="pix">${n}</span>`;

  function cardHtml(c, k, i, now) {
    const p = c.C.players.find(x => x.pid === k.pid), open = k.n !== null;
    return `<div class="it-card ${open ? (k.bad ? 'bad' : 'ok') : ''} ${now ? 'now' : ''}"><div class="top ${open ? '' : 'back'}">${open ? k.n : '?'}</div>
      <div class="cl ${k.clue ? '' : 'no'}">${k.clue ? c.esc(k.clue) : 'dica falada'}</div>
      <div class="who" style="${p ? c.nmStyle(p) : ''}">${p ? c.esc(p.name) : '—'}</div><span class="pos">${i + 1}</span></div>`;
  }

  ARCADE.register('ito', {
    tv: {
      html(c) {
        const G = c.G, esc = c.esc; if (!G) return {};
        let stage = `<style>${style}</style>`;
        let lives = ''; for (let i = 0; i < G.maxLives; i++) lives += heart(i < G.lives);
        let side = `<div class="it-head"><span class="k">CARTAS · TODOS JUNTOS</span><h2>ITO</h2>${G.phase === 'setup' ? '' : `<div class="r">Nível ${pix(G.level)} de ${pix(G.levels)}</div><div class="it-lives">${lives}</div>`}</div>`;
        if (G.phase === 'setup') {
          stage += `<div class="it-stage"><div class="it-title">ITO</div><div class="it-how">
            <p>${pix(1)}<span>Você recebe uma carta secreta, de 1 a 100.</span></p>
            <p>${pix(2)}<span>Dê uma dica do tema que combine com o número. Não fale o número!</span></p>
            <p>${pix(3)}<span>Conversem e montem a fila: da menor para a maior.</span></p>
            <p>${pix(4)}<span>Carta fora de ordem custa uma vida. São 3 para todos.</span></p></div>
            <div class="it-msg y">${G.cfg.levels} níveis ▸ comecem no celular</div></div>`;
          side += `<div class="box ${c.C.players.length > 6 ? 'it-many' : ''}">${c.playersHtml({})}</div>`;
          return { stage, side };
        }
        const size = G.total <= 4 ? 'it-b' : G.total <= 10 ? 'it-m' : 'it-s';
        stage += `<div class="it-stage"><div class="it-theme"><div class="t">${esc(G.theme.t)}</div><div class="it-scale"><span class="e lo"><b>1</b>${esc(G.theme.lo)}</span><span class="l"></span><span class="e hi">${esc(G.theme.hi)}<b>100</b></span></div></div>`;
        stage += G.line.length ? `<div class="it-row ${size}">${G.line.map((k, i) => cardHtml(c, k, i, G.phase === 'reveal' && i === G.shown - 1)).join('')}</div>`
          : '<div class="it-empty">A fila está vazia. Quem tem o menor número?</div>';
        if (G.phase === 'play') {
          if (G.hand.length) stage += `<div class="it-lbl">Ainda na mão · a fila vai do menor para o maior</div><div class="it-hands">${G.hand.map(k => { const p = c.C.players.find(x => x.pid === k.pid); return `<div class="it-chip">${p ? c.avatar(p, 36) : ''}<span>${p ? esc(p.name) : '—'}: ${k.clue ? esc(k.clue) : '<i>pensando…</i>'}</span></div>`; }).join('')}</div>`;
          else stage += '<div class="it-msg y">Fila completa! Está certo? Toquem em "Pronto"</div>';
        } else if (G.phase === 'reveal') stage += `<div class="it-msg">${c.hl(c.C.event ? c.C.event.text : '')}</div>`;
        else if (G.phase === 'result') stage += `<div class="it-msg ${G.misses ? 'y' : 'g'}">${G.misses ? `${G.misses} fora de ordem. Ainda dá!` : `Nível perfeito!${G.healed ? ' Uma vida de volta.' : ''}`}</div>`;
        else stage += `<div class="it-msg ${G.won ? 'g' : 'r'}">${G.won ? 'Vocês venceram!' : 'Acabaram as vidas.'}</div>`;
        stage += '</div>';
        side += `<div class="box ${c.C.players.length > 6 ? 'it-many' : ''}">${c.playersHtml({ info: p => {
          if (G.phase !== 'play') return '';
          if (G.ready.includes(p.pid)) return '<span class="it-inf on">PRONTO</span>';
          const na = G.line.filter(k => k.pid === p.pid).length, tot = na + G.hand.filter(k => k.pid === p.pid).length;
          return tot ? `<span class="it-inf">${na}/${tot} na fila</span>` : '<span class="it-inf">próximo nível</span>';
        } })}</div>`;
        if (G.history.length && c.C.players.length < 6) side += `<div class="box"><p class="it-st">Níveis</p>${G.history.map(h => `<div class="it-hist"><span>${h.level}. ${esc(h.theme)}</span><b>${h.misses ? `-${h.misses}` : 'PERFEITO'}</b></div>`).join('')}</div>`;
        return { stage, side };
      },
      after(c) {
        const G = c.G; if (!G) return;
        const k = `${G.phase}:${G.level}:${G.shown}`; if (k === lastKey) return;
        lastKey = k;
        if (G.phase === 'reveal') { if (G.shown) { if (G.line[G.shown - 1].bad) c.chord([220, 207]); else c.chord([659 + G.shown * 20]); } }
        else if (G.phase === 'end' && !G.won) c.chord([330, 262, 196]);
        else if (G.phase === 'play') c.chord([523, 659]);
        else if (G.phase !== 'setup') c.chord([659, 784, 1046]);
      },
    },
  });
})();
