// Fotos dos jogos de arena (shared/bash), para conferir a olho. Não roda no npm test.
//   node test/bash-shot.js cratecrush --shots 3,8,20,round,end --level 0 --players 2 --out /tmp/fotos
//   --players n   pessoas na sala (a 1ª é um celular de verdade no navegador; as outras, falsas). A CPU completa até 4
//   --level n     índice da arena, ou 'mix' (Sorteio);  --target n  vitórias (1–3, padrão 1);  --skill n  CPU 0–2
//   --duo n       Duplas 2v2: n = 0, 1 ou 2 (com quem o 1º jogador faz dupla)
//   --shots a,b   segundos depois do 1º "já!" (TV + celular). Também: 'intro' (cartão da arena), 'round' (fim da próxima rodada), 'end' (pódio)
//   --hands       as pessoas ficam paradas (padrão: a CPU joga por todo mundo, BASH_DEMO=1)
//   --nophone     só fotos da TV;  --nosetup  sem as fotos da preparação;  --port-phone  celular em pé (padrão: deitado no jogo)
// Sobe servidor e Chrome próprios, em portas livres, e fecha tudo no fim.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), http = require('node:http');
const WebSocket = require('ws');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = k => process.argv.includes('--' + k);
const id = process.argv[2], out = path.resolve(arg('out', path.join(os.tmpdir(), 'bash-shot'))), players = Number(arg('players', 1)), level = arg('level', '0');
const shots = String(arg('shots', '3,8')).split(',').filter(Boolean), CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Tempo esgotado: ' + what); await sleep(40); } }
const getJson = url => new Promise(r => http.get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }).on('error', () => r(null)));
const kids = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bash-shot-'));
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
    await c('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (boot) await c('Page.addScriptToEvaluateOnNewDocument', { source: boot });
    await c('Page.navigate', { url });
    const ev = async e => { const r = await c('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(name + ': ' + (r.exceptionDetails.exception || {}).description); return r.result.value; };
    const shot = async file => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(out, file), Buffer.from(r.data, 'base64')); console.log(path.join(out, file)); };
    const tap = async sel => { const p = await until(() => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), name + ' ' + sel); for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); };
    const size = (w2, h2) => c('Emulation.setDeviceMetricsOverride', { width: w2, height: h2, deviceScaleFactor: 1, mobile: !!mobile });
    return { ev, shot, tap, size };
  }
  return { page };
}
(async () => {
  await require('./shot-lock')();
  fs.mkdirSync(out, { recursive: true });
  const port = await freePort(), dbg = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port), STATE_FILE: path.join(tmp, 's.json'), NO_LAN: '1', STATS_KEY: 'x', BASH_DEMO: has('hands') ? '0' : '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.push(srv); let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => { log += d; errors.push('servidor: ' + d); });
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=' + path.join(tmp, 'chrome'), '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  kids.push(chrome);
  await until(() => log.includes('ARCADE DA CASA'), 'servidor');
  // uma "TV" sem tela, só para saber em que fase o jogo está. Entra antes dos navegadores: celular não entra em sala que ainda não existe
  const spy = new WebSocket(`ws://127.0.0.1:${port}`); let fase = '', gente = null; spy.on('message', d => { const m = JSON.parse(d); if (m.core) gente = m.core.players; if (m.game) fase = m.game.phase; }); await new Promise(r => spy.once('open', r)); spy.send(JSON.stringify({ t: 'tv', room: 'FOTO' }));
  await until(() => gente, 'a sala abrir');
  const cdp = await openCdp(dbg), base = `http://localhost:${port}`;
  const [tv, ph] = await Promise.all([
    cdp.page('TV', base + '/tv/FOTO', 1280, 720, false),
    cdp.page('celular', base + '/FOTO', 390, 780, true, `try{localStorage.setItem('arcade_me',JSON.stringify({color:'roxo',name:'Ana'}))}catch(e){}`),
  ]);
  const colors = ['ciano', 'amarelo', 'verde', 'rosa', 'laranja'], names = ['Bia', 'Caio', 'Dani', 'Eva', 'Fábio'], fakes = [];
  await until(() => ph.ev(`!!(window.ARCADE&&document.querySelector('#app,main,body'))`), 'celular'); await sleep(500);
  await until(() => gente.some(p => p.name === 'Ana'), 'o celular entrar na sala');   // a Ana é a dona da partida
  for (let i = 0; i < players - 1; i++) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`), f = { ws, G: null, i }; fakes.push(f);
    ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'state') f.G = m.game; else if (m.t === 'game-frame' && f.G) Object.assign(f.G, m.game); if (m.t === 'error') console.log('aviso:', m.text); });
    await new Promise(r => ws.once('open', r)); ws.send(JSON.stringify({ t: 'join', room: 'FOTO', pid: 'fake' + i, name: names[i], color: colors[i] })); await sleep(60);
  }
  const say = m => ph.ev(`ARCADE.send(${JSON.stringify(m)})`);
  await say({ t: 'play', id }); await sleep(500);
  await say({ t: 'bash-level', level: level === 'mix' ? require('../games/' + id + '/sim').levels.length : Number(level) });
  await say({ t: 'bash-target', n: Number(arg('target', 1)) }); if (arg('skill')) await say({ t: 'bash-cpulevel', v: Number(arg('skill')) });
  if (arg('duo')) { await say({ t: 'bash-duo', on: true }); for (let i = 0; i < Number(arg('duo')); i++) await say({ t: 'bash-swap' }); }
  await sleep(has('nosetup') ? 300 : 5200);   // a TV abre com o cartaz "Fulano escolheu"
  if (!has('nosetup')) { await tv.shot(`${id}-setup-tv.jpg`); if (!has('nophone')) await ph.shot(`${id}-setup-cel.jpg`); }
  if (!has('port-phone')) await ph.size(780, 390);
  await ph.tap('[data-a="bash-start"]');
  const both = async tag => { await tv.shot(`${id}-${tag}-tv.jpg`); if (!has('nophone')) await ph.shot(`${id}-${tag}-cel.jpg`); };
  if (shots.includes('intro')) { await until(() => fase === 'countdown', 'cartão da arena', 20000); await sleep(700); await both('intro'); }
  await until(() => fase === 'playing', 'começar', 30000);
  const t0 = Date.now();
  for (const s of shots) {
    if (s === 'intro') continue;
    if (s === 'end') { await until(() => fase === 'results', 'pódio', 500000); if (!has('port-phone')) await ph.size(390, 780); await sleep(900); }
    else if (s === 'round') { await until(() => fase === 'roundEnd' || fase === 'results', 'fim da rodada', 300000); await sleep(1100); }
    else await sleep(Math.max(0, t0 + Number(s) * 1000 - Date.now()));
    await both(s);
  }
  for (const f of fakes) f.ws.terminate(); spy.terminate();
})().catch(e => { errors.push(e.message); }).finally(async () => {
  for (const k of kids) k.kill('SIGKILL'); await sleep(200);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Chrome ainda soltando arquivos */ }
  if (errors.length) { console.log('\nERROS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
  console.log('sem erros'); process.exit(0);
});
