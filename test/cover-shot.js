// Fotos para as CAPAS dos jogos de mesa e festa (os que não têm CPU). Não roda no npm test.
//   node test/cover-shot.js uno --players 5 --time 40 --every 2 --out /tmp/capas
// Abre uma TV e vários celulares de verdade no navegador. Cada celular aperta botões do jogo ao acaso,
// escreve palavras e desenha, até a partida andar. A TV é fotografada a cada --every segundos.
// Depois escolha a melhor foto e grave em public/covers/<id>.jpg com test/cover-make.sh.
// Movimento, arenas e kart: use motion-shot.js, bash-shot.js e kart-shot.js.
// Sobe servidor e Chrome próprios, em portas livres, e fecha tudo no fim.
'use strict';
const { spawn } = require('node:child_process');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), http = require('node:http');
const WebSocket = require('ws');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; }, has = k => process.argv.includes('--' + k);
const id = process.argv[2], out = path.resolve(arg('out', path.join(os.tmpdir(), 'cover-shot'))), players = Number(arg('players', 4)), time = Number(arg('time', 40)), every = Number(arg('every', 2));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
async function until(fn, what, ms = 15000) { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('Tempo esgotado: ' + what); await sleep(40); } }
const getJson = url => new Promise(r => http.get(url, res => { let b = ''; res.on('data', d => b += d); res.on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }).on('error', () => r(null)));
const kids = [], tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cover-shot-'));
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
    return { ev, shot, tap, c };
  }
  return { page };
}
const PEOPLE = [['Ana', 'roxo'], ['Bia', 'ciano'], ['Caio', 'amarelo'], ['Dani', 'verde'], ['Eva', 'rosa'], ['Fábio', 'laranja'], ['Gil', 'azul'], ['Lia', 'vermelho']];
// Roda dentro do celular: aperta um botão do jogo por vez. Devolve o quadro de desenho, se houver um vazio.
const MONKEY = `(()=>{
  const no=['voltar','rename','perfil','sair','trocar','kick','qr','again','limpar','undo','redo','esconder','endnow','skip','pular'], words=['gato','pizza','praia','violão','foguete','abacaxi','bicicleta','castelo'];
  window.confirm=()=>true; window.__n=(window.__n||0)+1;
  const app=document.querySelector('#app'); if(!app)return null;
  for(const i of app.querySelectorAll('input:not([type=range]):not([type=checkbox]),textarea')) if(!i.value&&!i.disabled){i.value=words[Math.random()*words.length|0];i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  const cv=[...app.querySelectorAll('canvas')].find(x=>x.clientWidth>200&&!x.__done);
  if(cv){cv.scrollIntoView({block:'center'});const r=cv.getBoundingClientRect();cv.__done=1;return {x:r.x,y:r.y,w:r.width,h:r.height};}
  let b=[...app.querySelectorAll('button,[data-a],[role=button]')].filter(e=>!e.disabled&&e.offsetParent&&!no.includes(e.dataset.a||'')&&!e.closest('.topbar')&&!e.classList.contains('exit-btn'));
  const go=b.find(e=>/begin|start/.test(e.dataset.a||'')||/^(começar|iniciar|jogar)/i.test(e.textContent.trim())); if(go){go.click();return null;}
  if(b.length)b[Math.random()*b.length|0].click(); return null;})()`;
// casinha com sol, em coordenadas de 0 a 1
const circle = (cx, cy, r) => Array.from({ length: 21 }, (_, i) => [cx + Math.cos(i / 20 * 6.283) * r, cy + Math.sin(i / 20 * 6.283) * r]);
const DOODLE = [[[.28, .82], [.28, .5], [.68, .5], [.68, .82], [.28, .82]], [[.22, .52], [.48, .24], [.74, .52]], [[.43, .82], [.43, .62], [.54, .62], [.54, .82]], circle(.84, .2, .08), [[.84, .06], [.84, .1]], [[.72, .2], [.68, .2]], [[.76, .3], [.73, .34]], [[.05, .83], [.95, .83]]];
async function draw(p, b) {
  const at = (type, q, buttons) => p.c('Input.dispatchMouseEvent', { type, x: b.x + q[0] * b.w, y: b.y + q[1] * b.h, button: 'left', buttons, clickCount: 1 });
  for (const s of DOODLE) {
    await at('mousePressed', s[0], 1);
    for (let i = 1; i < s.length; i++) for (let k = 1; k <= 4; k++) await at('mouseMoved', [s[i - 1][0] + (s[i][0] - s[i - 1][0]) * k / 4, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * k / 4], 1);
    await at('mouseReleased', s[s.length - 1], 0);
  }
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
  const spy = new WebSocket(`ws://127.0.0.1:${port}`); let fase = '', gente = null; spy.on('message', d => { const m = JSON.parse(d); if (m.core) gente = m.core.players; if (m.game) fase = m.game.phase || ''; }); await new Promise(r => spy.once('open', r)); spy.send(JSON.stringify({ t: 'tv', room: 'FOTO' }));
  await until(() => gente, 'a sala abrir');
  const cdp = await openCdp(dbg), base = `http://localhost:${port}`, tv = await cdp.page('TV', base + '/tv/FOTO', 1280, 720, false), ph = [];
  for (const [name, color] of PEOPLE.slice(0, players)) {
    ph.push(await cdp.page(name, base + '/FOTO', 390, 780, true, `try{localStorage.setItem('arcade_me',JSON.stringify({color:'${color}',name:'${name}'}))}catch(e){}`));
    await until(() => gente.some(p => p.name === name), name + ' entrar');
  }
  await ph[0].ev(`ARCADE.send({t:'play',id:${JSON.stringify(id)}})`);
  await sleep(4000);   // o cartaz "Fulano escolheu" sai da frente
  const t0 = Date.now(); let on = true;
  const play = Promise.all(ph.map(async p => { while (on) { try { const b = await p.ev(MONKEY); if (b) await draw(p, b); } catch (e) { /* a tela trocou no meio */ } await sleep(500 + Math.random() * 900); } }));
  for (let s = every; s <= time; s += every) { await sleep(Math.max(0, t0 + s * 1000 - Date.now())); await tv.shot(`${id}-${String(s).padStart(3, '0')}-${fase}.jpg`); }
  on = false; await play; spy.terminate();
})().catch(e => { errors.push(e.message); }).finally(async () => {
  for (const k of kids) k.kill('SIGKILL'); await sleep(200);
  try { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); } catch { /* o Chrome ainda soltando arquivos */ }
  if (errors.length) { console.log('\nERROS:\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
  console.log('sem erros'); process.exit(0);
});
