// Fotos dos jogos de movimento (e das arenas), para conferir a olho. Não roda no npm test.
//   node test/motion-shot.js tenis --shots 3,8,15 --level 0 --players 2 --cpus 0 --out /tmp/fotos
//   --players n   pessoas na sala (a 1ª é um celular de verdade no navegador; as outras, falsas)
//   --cpus n      CPUs; --len n  índice do tamanho; --level n  índice do campo
//   --shots a,b   segundos depois do "já!" (TV + celular em cada um); 'end' = pódio
//   --hands       as pessoas jogam com entradas falsas simples (padrão: a CPU joga por elas, MOTION_DEMO=1)
//   --touch       celular sem giroscópio (modo toque); padrão: giroscópio simulado
//   --drag k      em cada foto o dedo está puxando a tela até k (0 a 1), como a corda do arco; use com --hands
//   --ask         fotos do celular antes do PRONTO (demonstração) e no treino
//   --nophone     só fotos da TV;  --nosetup  sem as fotos da preparação
// Sobe servidor e Chrome próprios, em portas livres, e fecha tudo no fim.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), http = require('node:http');
const WebSocket = require('ws');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = k => process.argv.includes('--' + k);
const id = process.argv[2], out = path.resolve(arg('out', path.join(os.tmpdir(), 'motion-shot'))), players = Number(arg('players', 1)), cpus = Number(arg('cpus', -1)), level = Number(arg('level', 0));
const shots = String(arg('shots', '3,8')).split(',').filter(Boolean), CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Tempo esgotado: ' + what); await sleep(40); } }
const getJson = url => new Promise(r => http.get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }).on('error', () => r(null)));
const kids = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-shot-'));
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
    // segura o dedo puxando de cima para baixo enquanto fn() roda; depois solta
    const pull = async (k, fn) => {
      const r = await ev(`(()=>{const r=document.querySelector('#mp-pad canvas').getBoundingClientRect();const b=document.querySelector('#mp-body'),t=b.offsetTop+b.offsetHeight+10,P=window.MotionProps;return {x:r.x+r.width/2,y:r.y+r.height*.42,h:${id === 'basquete'}?P.sling({top:t,h:r.height,u:P.unit(r.width,r.height,t)}).reach:r.height*.56}})()`), go = (type, y) => c('Input.dispatchMouseEvent', { type, x: r.x, y, button: 'left', buttons: 1, clickCount: 1 });
      await go('mousePressed', r.y); for (let i = 1; i <= 12; i++) { await go('mouseMoved', r.y + r.h * k * i / 12); await sleep(25); } await sleep(150); await fn(); await go('mouseReleased', r.y + r.h * k);
    };
    return { ev, shot, tap, pull };
  }
  return { page };
}
// giroscópio de mentira: aponta para a frente e varre um pouco para os lados
const GYRO = `(()=>{const t0=performance.now();setInterval(()=>{const t=(performance.now()-t0)/1000,k=window.__still?0:1;
  window.dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:(360+Math.sin(t)*14*k)%360,beta:20+Math.sin(t*1.4)*8*k,gamma:Math.sin(t*.8)*12*k}));},16)})();`;
// entradas simples para --hands
function hands(me, t, i) {
  const m = { t: 'input', on: 1, y: 0, p: 0, r: 0, ax: 0, ay: 0, u: 0, w: 0, h: 0 }, c = (t + i * .4) % 2, n = Math.floor((t + i * .4) / 2) + 1, S = (p, x, y) => [n, p, x, y, 0];
  if (me.mode === 'point') { m.ax = Math.sin(t * .9 + i); m.ay = Math.sin(t * 1.3 + i) * .7; m.y = m.ax * 21; m.p = m.ay * 13; m.h = c > 1.2 ? 1 : 0; }
  else if (me.mode === 'tilt') { m.r = Math.sin(t * .9 + i) * 25; m.p = Math.sin(t * .7 + i) * 15; }
  else if (me.mode === 'swing' || me.mode === 'punch') { m.h = c > 1 && c < 1.2 ? 1 : 0; if (c > 1.6) m.s = S(.6, i % 2 ? -1 : 1, .3); }
  else if (me.mode === 'club' || me.mode === 'throw') { m.h = c > .3 && c < 1.4 ? 1 : 0; m.u = m.h ? Math.min(90, (c - .3) * 110) : 0; if (c > 1.4 && c < 1.7) m.s = S(.62, 0, 1); }
  return m;
}
(async () => {
  await require('./shot-lock')();
  fs.mkdirSync(out, { recursive: true });
  const port = await freePort(), dbg = await freePort();
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port), STATE_FILE: path.join(tmp, 's.json'), NO_LAN: '1', STATS_KEY: 'x', MOTION_DEMO: has('hands') ? '0' : '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.push(srv); let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => { log += d; errors.push('servidor: ' + d); });
  const chrome = spawn(CHROME, ['--headless=new', '--use-angle=metal', '--ignore-gpu-blocklist', '--remote-debugging-port=' + dbg, '--user-data-dir=' + path.join(tmp, 'chrome'), '--no-first-run', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  kids.push(chrome);
  await until(() => log.includes('ARCADE DA CASA'), 'servidor');
  // uma "TV" sem tela, só para saber em que fase o jogo está. Entra antes dos navegadores: celular não entra em sala que ainda não existe
  const spy = new WebSocket(`ws://127.0.0.1:${port}`); let fase = '', gente = null; spy.on('message', d => { const m = JSON.parse(d); if (m.core) gente = m.core.players; if (m.game) fase = m.game.phase; }); await new Promise(r => spy.once('open', r)); spy.send(JSON.stringify({ t: 'tv', room: 'FOTO' }));
  await until(() => gente, 'a sala abrir');
  const cdp = await openCdp(dbg), base = `http://localhost:${port}`;
  const [tv, ph] = await Promise.all([
    cdp.page('TV', base + '/tv/FOTO', 1280, 720, false),
    cdp.page('celular', base + '/FOTO', 390, 780, true, `try{localStorage.setItem('arcade_me',JSON.stringify({color:'roxo',name:'Ana'}))}catch(e){}` + (has('touch') ? `;Object.defineProperty(window,'isSecureContext',{get:()=>false})` : GYRO)),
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
  const bash = fs.existsSync(path.join(__dirname, '..', 'games', id, 'game.js')) && /bash\/engine/.test(fs.readFileSync(path.join(__dirname, '..', 'games', id, 'game.js'), 'utf8'));
  if (bash) throw new Error('jogo de arena: use --hands com um roteiro próprio');
  await say({ t: 'mo-level', v: level }); if (cpus >= 0) await say({ t: 'mo-cpus', v: cpus }); if (arg('len')) await say({ t: 'mo-len', v: Number(arg('len')) });
  await sleep(has('nosetup') ? 400 : 5200);   // a TV abre com o cartaz "Fulano escolheu"
  if (!has('nosetup')) { await tv.shot(`${id}-setup-tv.jpg`); if (!has('nophone')) await ph.shot(`${id}-setup-cel.jpg`); }
  await ph.tap('[data-a="mo-start"]'); if (has('ask')) { await until(() => ph.ev(`!!document.querySelector('[data-go]')`), 'PRONTO'); await sleep(1900); await ph.shot(`${id}-ask-cel.jpg`); } await ph.tap('[data-go]'); await sleep(350); if (has('ask')) { await until(() => ph.ev(`!!document.querySelector('#mp-body.card,#mp-body.mid')`), 'treino'); await sleep(500); await ph.shot(`${id}-treino-cel.jpg`); }
  if (!has('nosetup')) { await tv.shot(`${id}-pronto-tv.jpg`); if (!has('nophone')) await ph.shot(`${id}-pronto-cel.jpg`); }
  for (const f of fakes) { await until(() => f.G && f.G.phase !== 'setup', 'sala'); f.ws.send(JSON.stringify({ t: 'mo-ready', matchId: f.G.matchId })); }
  const phase = () => tv.ev(`window.MotionTV&&MotionTV.current&&MotionTV.current.error?'ERRO '+MotionTV.current.error:''`).then(e => e || fase);
  await until(async () => { const p = await phase(); if (/^ERRO/.test(p)) throw new Error(p); return p === 'playing'; }, 'começar', 20000);
  const t0 = Date.now(); let on = true;
  const beat = has('hands') && setInterval(() => { for (const f of fakes) if (f.G && f.G.me && on) f.ws.send(JSON.stringify(Object.assign(hands(f.G.me, (Date.now() - t0) / 1000, f.i + 1), { matchId: f.G.matchId }))); }, 50);
  for (const s of shots) {
    if (s === 'end') await until(async () => (await phase()) === 'results', 'pódio', 400000), await sleep(700);
    else await sleep(Math.max(0, t0 + Number(s) * 1000 - Date.now()));
    const both = async () => { await tv.shot(`${id}-${s}-tv.jpg`); if (!has('nophone')) await ph.shot(`${id}-${s}-cel.jpg`); };
    if (arg('drag') && s !== 'end') { await ph.pull(Number(arg('drag')), both); await sleep(120); await ph.shot(`${id}-${s}-solta-cel.jpg`); if (id === 'basquete') { await sleep(1500); await ph.shot(`${id}-${s}-fim-cel.jpg`); await tv.shot(`${id}-${s}-fim-tv.jpg`); } } else await both();
  }
  on = false; if (beat) clearInterval(beat);
  const err = await tv.ev(`window.MotionTV&&MotionTV.current&&MotionTV.current.error?String(MotionTV.current.error):''`); if (err) errors.push('TV (desenho): ' + err);
  for (const f of fakes) f.ws.terminate(); spy.terminate();
})().catch(e => { errors.push(e.message); }).finally(async () => {
  for (const k of kids) k.kill('SIGKILL'); await sleep(200);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Chrome ainda soltando arquivos */ }
  if (errors.length) { console.log('\nERROS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
  console.log('sem erros'); process.exit(0);
});
