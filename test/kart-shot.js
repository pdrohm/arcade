// Fotos do KART (TV e celular), para conferir a olho. Não roda no npm test.
//   node test/kart-shot.js --mode race --track neon --players 2 --cpus 2 --shots 3,8,end --out /tmp/fotos
//   --players n   pessoas (a 1ª é um celular de verdade no navegador; as outras, falsas); --cpus n; --level 0-2
//   --shots a,b   segundos depois do "já!"; 'end' = resultado; 'cd' = contagem
//   --land        celular deitado;  --tilt  liga o volante por inclinação (giroscópio simulado)
//   --nosetup     sem as fotos da preparação;  --nophone  só a TV;  --perf  mede o tempo de cada quadro
// Sobe servidor e Chrome próprios, em portas livres, e fecha tudo no fim.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), http = require('node:http');
const WebSocket = require('ws');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = k => process.argv.includes('--' + k);
const mode = arg('mode', 'race'), out = path.resolve(arg('out', path.join(os.tmpdir(), 'kart-shot'))), players = Number(arg('players', 1)), cpus = Number(arg('cpus', -1)), level = Number(arg('level', 1));
const W = require('../shared/kart/world');
const shots = String(arg('shots', '3,8')).split(',').filter(Boolean), CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Tempo esgotado: ' + what); await sleep(40); } }
const getJson = url => new Promise(r => http.get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }).on('error', () => r(null)));
const kids = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kart-shot-'));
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
    if (mobile) await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await c('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (boot) await c('Page.addScriptToEvaluateOnNewDocument', { source: boot });
    await c('Page.navigate', { url });
    const ev = async e => { const r = await c('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(name + ': ' + (r.exceptionDetails.exception || {}).description); return r.result.value; };
    const shot = async file => { const r = await c('Page.captureScreenshot', { format: 'jpeg', quality: 82 }); fs.writeFileSync(path.join(out, file), Buffer.from(r.data, 'base64')); console.log(path.join(out, file)); };
    const tap = async sel => { const p = await until(() => ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`), name + ' ' + sel); for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: 1 }); };
    return { ev, shot, tap };
  }
  return { page };
}
// piloto automático simples: na corrida mira um ponto à frente; na batalha, a caixa mais próxima
function drive(G, pid, t, i) {
  const k = G.world && G.world.karts.find(x => x.pid === pid); if (!k) return null;
  let to; const id = G.track || G.mode;
  if (G.mode === 'race') { const m = W.map(id), near = m.nearest || W.nearest, pt = m.point || W.point; to = pt((near(k.x, k.z).progress + .035) % 1, (i % 2 ? 1 : -1) * 2); }
  else to = G.world.pickups.filter(p => p.cooldown <= 0).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[i % 2] || { x: 0, z: 0 };
  let e = Math.atan2(to.x - k.x, to.z - k.z) - k.heading; e = Math.atan2(Math.sin(e), Math.cos(e));
  const c = (t + i) % 6;
  return { t: 'input', matchId: G.matchId, active: true, throttle: true, steer: Math.max(-1, Math.min(1, e * 2.2)), drift: Math.abs(e) > .35 && c > 1, item: c > 3 && c < 3.2, boost: c > 4 && c < 4.2, __bot: 1 };
}
const GYRO = `window.__roll=0;setInterval(()=>{window.dispatchEvent(Object.assign(new Event('deviceorientation'),{alpha:0,beta:screen.width>screen.height?0:60,gamma:window.__roll}));},16);`;
(async () => {
  await require('./shot-lock')();
  fs.mkdirSync(out, { recursive: true });
  const port = await freePort(), dbg = await freePort(), land = has('land');
  const srv = spawn(process.execPath, ['server.js'], { cwd: path.resolve(__dirname, '..'), env: { ...process.env, PORT: String(port), STATE_FILE: path.join(tmp, 's.json'), NO_LAN: '1', STATS_KEY: 'x' }, stdio: ['ignore', 'pipe', 'pipe'] });
  kids.push(srv); let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => { log += d; errors.push('servidor: ' + d); });
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=' + path.join(tmp, 'chrome'), '--no-first-run', '--mute-audio', ...(arg('v2') === '0' ? ['--disable-gpu', '--disable-3d-apis'] : ['--use-angle=metal', '--ignore-gpu-blocklist']), '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  kids.push(chrome);
  await until(() => log.includes('ARCADE DA CASA'), 'servidor');
  const cdp = await openCdp(dbg), base = `http://localhost:${port}`;
  // A TV cria a sala; o celular só abre depois, senão ouve "a sala não existe".
  const tv = await cdp.page('TV', base + '/tv/FOTO', 1280, 720, false);
  await until(() => tv.ev(`!!(window.ARCADE&&/FOTO/.test(document.body.textContent))`), 'a TV criar a sala'); await sleep(300);
  const ph = await cdp.page('celular', base + '/FOTO', land ? 780 : 390, land ? 390 : 780, true, `try{localStorage.setItem('arcade_me',JSON.stringify({color:'roxo',name:'Ana'}))}catch(e){}` + (has('tilt') ? GYRO : ''));
  const colors = ['ciano', 'amarelo', 'verde'], names = ['Bia', 'Caio', 'Dani'], fakes = [];
  await until(() => ph.ev(`!!(window.ARCADE&&document.querySelector('#app,main,body'))`), 'celular'); await sleep(500);
  const spy = new WebSocket(`ws://127.0.0.1:${port}`); let G = null, gente = [];
  spy.on('message', d => { const m = JSON.parse(d); if (m.core) gente = m.core.players; if (m.t === 'state' && m.game) G = m.game; else if (m.t === 'game-frame' && G) Object.assign(G, m.game); });
  await new Promise(r => spy.once('open', r)); spy.send(JSON.stringify({ t: 'tv', room: 'FOTO' }));
  await until(() => gente.some(p => p.name === 'Ana'), 'o celular entrar na sala').catch(async e => { await ph.shot('erro-cel.jpg'); throw e; });
  for (let i = 0; i < players - 1; i++) {
    const ws = new WebSocket(`ws://127.0.0.1:${port}`); fakes.push(ws);
    ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'error') console.log('aviso:', m.text); });
    await new Promise(r => ws.once('open', r)); ws.send(JSON.stringify({ t: 'join', room: 'FOTO', pid: 'fake' + i, name: names[i], color: colors[i] })); await sleep(60);
  }
  const say = m => ph.ev(`ARCADE.send(${JSON.stringify(m)})`);
  await say({ t: 'play', id: 'kart' }); await until(() => G && G.roster, 'jogo');
  await say({ t: 'kart-mode', mode }); if (arg('track')) await say({ t: 'kart-track', id: arg('track') });
  if (cpus >= 0) await say({ t: 'kart-cpus', n: cpus }); await say({ t: 'kart-level', n: level });
  await sleep(has('nosetup') ? 300 : 5200);
  if (!has('tilt')) { await ph.tap('[data-a="kart-tilt"]'); await sleep(200); }   // o volante já vem ligado
  if (!has('nosetup')) { await tv.shot(`${mode}-setup-tv.jpg`); if (!has('nophone')) await ph.shot(`${mode}-setup-cel.jpg`); }
  if (has('tilt')) { await ph.tap('[data-a="kart-ready"]'); await sleep(400); } else await say({ t: 'kart-ready' }); for (const f of fakes) f.send(JSON.stringify({ t: 'kart-ready' })); await sleep(300);
  // o piloto automático manda pelo celular da Ana; sem ele, vale o controle de verdade (só no --tilt)
  if (!has('tilt')) await ph.ev(`(()=>{const s=ARCADE.send;ARCADE.send=function(m){if(m&&m.t==='input'&&!m.__bot)return;return s.apply(this,arguments)}})()`);
  await say({ t: 'kart-start' });
  await until(() => G.phase === 'countdown', 'contagem', 25000).catch(e => { throw new Error(e.message + ` (fase ${G.phase}, ${G.error || 'sem erro'})`); });
  await until(() => tv.ev(`!!(window.ARCADE&&ARCADE.kartRenderer)`), 'a pista na TV', 20000);
  const shot = async n => { await tv.shot(`${mode}-${n}-tv.jpg`); if (!has('nophone')) await ph.shot(`${mode}-${n}-cel.jpg`); };
  const shots = String(arg('shots', '3,8')).split(',').filter(Boolean); if (shots[0] === 'cd') { shots.shift(); await sleep(900); await shot('cd'); }
  const ana = G.roster.find(p => p.name === 'Ana').pid, ini = Date.now(); let on = true, busy = false;
  const beat = setInterval(() => {
    if (!on || !G.world || G.phase !== 'playing') return; const t = (Date.now() - ini) / 1000;
    fakes.forEach((f, i) => { const m = drive(G, 'fake' + i, t, i + 1); if (m) f.send(JSON.stringify(m)); });
    const m = drive(G, ana, t, 0); if (!m || busy) return; busy = true;
    (has('tilt') ? ph.ev(`window.__roll=${m.steer * 30}`) : say(m)).catch(() => {}).then(() => { busy = false; });
  }, 60);
  // no --tilt o A é o botão de verdade, apertado um pouco antes do "já!" (largada turbo)
  if (has('tilt')) { await until(() => G.countdown === 1, 'o 1 da contagem'); await sleep(720); await ph.ev(`document.querySelector('.kart-throttle').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch',bubbles:true}))`); }
  await until(() => G.phase === 'playing', 'largada', 20000); const t0 = Date.now();
  if (has('perf')) await tv.ev(`(()=>{const R=ARCADE.kartRenderer,P=window.__perf=[];const p='animate';const o=R[p];R[p]=function(){const a=performance.now();const r=o.apply(this,arguments);P.push(performance.now()-a);return r}})()`).catch(e => console.log('perf:', e.message));
  for (const s of shots) {
    if (s === 'end') { await until(() => G.phase === 'results', 'resultado', 300000); await sleep(900); } else await sleep(Math.max(0, t0 + Number(s) * 1000 - Date.now()));
    await shot(s);
  }
  if (has('perf')) console.log('desenho (ms):', await tv.ev(`(()=>{const p=(window.__perf||[]).slice().sort((a,b)=>a-b);return JSON.stringify({n:p.length,med:+p[p.length>>1].toFixed(2),p95:+p[Math.floor(p.length*.95)].toFixed(2),res:ARCADE.kartRenderer.res})})()`).catch(e => e.message));
  on = false; clearInterval(beat);
  for (const f of fakes) f.terminate(); spy.terminate();
})().catch(e => { errors.push(e.message); }).finally(async () => {
  for (const k of kids) k.kill('SIGKILL'); await sleep(200);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Chrome ainda soltando arquivos */ }
  if (errors.length) { console.log('\nERROS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
  console.log('sem erros'); process.exit(0);
});
