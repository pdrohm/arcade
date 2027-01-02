// Teste e fotos da BIBLIOTECA (celular) e do lobby da TV no Chrome de verdade. Não roda no npm test.
//   node test/lib-shot.js --w 390 --out /tmp/biblioteca
// Passa por capas, lista, filtro "celular é o controle", busca, detalhe, sorteio, aba Sala e a TV.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), http = require('node:http');
const WebSocket = require('ws');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = k => process.argv.includes('--' + k);
const out = path.resolve(arg('out', path.join(os.tmpdir(), 'lib-shot'))), W = Number(arg('w', 390)), H = Number(arg('h', 780));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Tempo esgotado: ' + what); await sleep(40); } }
const getJson = url => new Promise(r => http.get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }).on('error', () => r(null)));
const kids = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lib-shot-'));
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { for (const k of kids) k.kill('SIGKILL'); process.exit(1); });   // parou no meio: não deixa servidor nem Chrome aberto
const errors = [];

async function openCdp(port) {
  const v = await until(() => getJson(`http://127.0.0.1:${port}/json/version`), 'Chrome');
  const ws = new WebSocket(v.webSocketDebuggerUrl, { maxPayload: 1e8 }); await new Promise(r => ws.once('open', r));
  let n = 0; const wait = new Map(), on = new Map();
  ws.on('message', d => { const m = JSON.parse(d); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); if (w) (m.error ? w[1](new Error(m.error.message)) : w[0](m.result)); } else { const f = on.get(m.sessionId); if (f) f(m); } });
  const call = (method, params, sessionId) => new Promise((ok, no) => { const i = ++n; wait.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId })); });
  async function page(name, url, w, h, mobile, boot) {
    const { browserContextId } = await call('Target.createBrowserContext'), { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId, width: w, height: h });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true }), c = (m, p) => call(m, p, sessionId);
    on.set(sessionId, m => {
      if (m.method === 'Runtime.exceptionThrown') { const e = m.params.exceptionDetails; errors.push(`${name}: ${(e.exception && e.exception.description) || e.text}`); }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(`${name}: ${m.params.args.map(a => a.value || a.description).join(' ')}`);
    });
    await c('Runtime.enable'); await c('Page.enable');
    await c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: !!mobile });
    if (mobile) await c('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47 } });   // app instalado no iPhone: relógio e bateria por cima da página
    await c('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (boot) await c('Page.addScriptToEvaluateOnNewDocument', { source: boot });
    await c('Page.navigate', { url });
    const ev = async e => { const r = await c('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(name + ': ' + (r.exceptionDetails.exception || {}).description); return r.result.value; };
    const shot = async file => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(out, file), Buffer.from(r.data, 'base64')); console.log(path.join(out, file)); };
    const tap = async sel => { const p = await until(() => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), name + ' ' + sel); for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); };
    return { ev, shot, tap, c };
  }
  return { page };
}
(async () => {
  await require('./shot-lock')();
  fs.mkdirSync(out, { recursive: true });
  const port = await freePort(), dbg = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port), STATE_FILE: path.join(tmp, 's.json'), NO_LAN: '1', STATS_KEY: 'x' }, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.push(srv); let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => { log += d; errors.push('servidor: ' + d); });
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=' + path.join(tmp, 'chrome'), '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  kids.push(chrome);
  await until(() => log.includes('ARCADE DA CASA'), 'servidor');
  const cdp = await openCdp(dbg), base = `http://localhost:${port}`;
  const tv = await cdp.page('TV', base + '/tv/FOTO', 1280, 720, false);
  const me = (n, c) => `try{localStorage.setItem('arcade_me',JSON.stringify({color:'${c}',name:'${n}'}))}catch(e){}`;
  const ana = await cdp.page('Ana', base + '/FOTO', W, H, true, me('Ana', 'roxo'));
  await until(() => ana.ev("!!document.querySelector('.shelf2')"), 'biblioteca');
  const bia = await cdp.page('Bia', base + '/FOTO', W, H, true, me('Bia', 'ciano'));
  await until(() => bia.ev("!!document.querySelector('.shelf2')"), 'biblioteca');
  const ok = (what, v) => { if (!v) errors.push('falhou: ' + what); console.log((v ? 'ok   ' : 'ERRO ') + what); };
  const q = e => ana.ev(e), n = () => q("document.querySelectorAll('.gcard').length"), semRolar = async w => ok(w + ' sem rolagem para o lado', await q('document.documentElement.scrollWidth<=innerWidth'));
  const foto = async f => { await sleep(350); await ana.shot(f + '.jpg'); };
  await sleep(900); const total = await n(); await foto('1-capas'); await semRolar('capas');
  ok('perfil fica abaixo do relógio', await q("document.querySelector('.me-btn').getBoundingClientRect().top>=47"));
  ok('capas carregam', await q("(()=>{const i=document.querySelector('.gcard img');return i&&i.naturalWidth===720})()"));
  await q('scrollTo(0,520)'); await foto('2-capas-rolando');
  await q('scrollTo(0,0)'); await ana.tap('[data-a=lib-ctrl]'); ok('filtro do controle: 20 jogos', await n() === 20); await foto('3-controle');
  await ana.tap('[data-a=lib-ctrl-tipo][data-k=botoes]'); ok('só botões: 6 jogos', await n() === 6);
  await ana.tap('[data-a=lib-ctrl]'); ok('desliga o filtro', await n() === total);
  await ana.tap('[data-a=lib-view][data-k=lista]'); await q('scrollTo(0,0)'); await foto('4-lista'); await semRolar('lista');
  await ana.tap('[data-a=lib-filtros]'); await q('scrollTo(0,0)'); await foto('5-filtros');
  await ana.tap('[data-a=lib-filtro][data-k=grupo]'); ok('3 ou mais filtra', await n() < total && await n() > 0);
  await q("document.querySelector('#lib-search').focus()"); await ana.c('Input.insertText', { text: 'truco' }); await sleep(100);
  ok('busca acha apesar dos filtros', await q("document.querySelector('.gname').textContent.toLowerCase()") === 'truco'); await foto('6-busca');
  await q("(()=>{const i=document.querySelector('#lib-search');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));i.blur()})()");
  await ana.tap('[data-a=lib-filtro][data-k=todos]'); await ana.tap('[data-a=lib-filtros]'); await ana.tap('[data-a=lib-view][data-k=capas]');
  await q('scrollTo(0,900)'); await sleep(100); const y = await q('scrollY');
  await q("[...document.querySelectorAll('.gcard')].find(e=>e.getBoundingClientRect().top>80).click()"); ok('abre o detalhe no topo', await q("!!document.querySelector('.startbar')&&scrollY===0"));
  await q('history.back()'); await sleep(300); ok('voltar do celular volta para a lista na mesma altura', await q("!!document.querySelector('.shelf2')") && Math.abs(await q('scrollY') - y) < 3);
  for (const g of ['tenis', 'truco']) { await q(`document.querySelector('[data-id=${g}]').click()`); await foto('7-detalhe-' + g); await semRolar('detalhe'); await ana.tap('[data-a=voltar-jogos]'); await sleep(200); }
  await ana.tap('[data-a=surpresa]'); ok('sortear abre um jogo', await q("!!document.querySelector('.again-btn')")); await foto('8-sorteio');
  await ana.tap('[data-a=voltar-jogos]'); await sleep(200);
  await ana.tap('[data-a=aba][data-k=sala]'); await foto('9-sala'); await semRolar('sala');
  await ana.tap('[data-a=perfil]'); ok('abre o editor do boneco', await q("!!document.querySelector('#av-edit')")); await foto('9-boneco');
  await ana.tap('[data-a=aba][data-k=jogos]');
  await tv.shot('tv-lobby.jpg');
  await q("document.querySelector('[data-id=tenis]').click()"); await ana.tap('[data-a=jogar]'); await sleep(1500); await tv.shot('tv-escolheu.jpg');
  // votação para tirar alguém, com o jogo aberto
  const caio = await cdp.page('Caio', base + '/FOTO', W, H, true, me('Caio', 'amarelo'));
  await until(() => caio.ev("!!document.querySelector('.me-btn')"), 'Caio na sala');
  await ana.tap('[data-a=tirar-alguem]'); await foto('10-tirar-quem');
  await q("[...document.querySelectorAll('.kick-pick .btn')].find(e=>e.textContent.includes('Bia')).click()");
  await until(() => caio.ev("!!document.querySelector('#votekick button')"), 'votação no outro celular'); await sleep(300);
  await caio.shot('11-votar.jpg'); await bia.shot('11-alvo.jpg'); await tv.shot('tv-votacao.jpg');
  await caio.tap('#votekick [data-v="1"]');
  await until(() => bia.ev("!!document.querySelector('.turnover')"), 'aviso para quem saiu'); await sleep(300); await bia.shot('12-saiu.jpg');
  ok('quem saiu volta para a tela de entrada', await bia.ev("!document.querySelector('.me-btn')") && await q("!document.querySelector('#votekick')"));
  await sleep(2500); await q('ARCADE.send({t:"quit"})'); await sleep(600);
  ok('volta do jogo para a lista', await q("!!document.querySelector('.shelf2')"));
})().catch(e => { errors.push(e.message); }).finally(async () => {
  for (const k of kids) k.kill('SIGKILL'); await sleep(200);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Chrome ainda soltando arquivos */ }
  if (errors.length) { console.log('\nERROS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
  console.log('sem erros'); process.exit(0);
});
