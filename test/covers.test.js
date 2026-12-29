// Biblioteca: toda capa existe, o filtro "celular é o controle" pega os jogos certos e o servidor entrega a foto.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net');
const { spawn } = require('node:child_process');

const root = path.join(__dirname, '..');
const metas = fs.readdirSync(path.join(root, 'games'))
  .filter(d => fs.existsSync(path.join(root, 'games', d, 'game.js')))
  .map(d => require(path.join(root, 'games', d, 'game.js')).meta);

// Tamanho do JPEG: procura o bloco SOF (0xFFC0 a 0xFFC2).
function jpgSize(b) {
  assert.equal(b.readUInt16BE(0), 0xffd8, 'não é JPEG');
  for (let i = 2; i < b.length;) {
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

test('todo jogo tem capa de 720x405 e leve', () => {
  for (const m of metas) {
    const f = path.join(root, 'public', 'covers', m.id + '.jpg');
    assert.ok(fs.existsSync(f), `falta a capa de ${m.id}: veja "Capas dos jogos" no README`);
    const b = fs.readFileSync(f);
    assert.deepEqual(jpgSize(b), [720, 405], m.id);
    assert.ok(b.length < 150000, `${m.id}: capa com ${b.length} bytes`);
  }
});

test('não sobra capa de jogo que não existe', () => {
  const ids = new Set(metas.map(m => m.id));
  for (const f of fs.readdirSync(path.join(root, 'public', 'covers'))) assert.ok(ids.has(f.replace(/\.jpg$/, '')), f);
});

test('celular é o controle: movimento, arenas, kart e jogos de fora; os de mesa ficam de fora', () => {
  const de = t => metas.filter(m => m.control === t).map(m => m.id).sort();
  assert.deepEqual(de('movimento'), metas.filter(m => m.category === 'movimento').map(m => m.id).sort());
  assert.deepEqual(de('botoes'), ['ballistix', 'cratecrush', 'kart', 'pogo', 'polarpush', 'skate3']);
  for (const id of ['uno', 'truco', 'stop', 'imagemeacao']) assert.equal(metas.find(m => m.id === id).control, undefined);
});

test('o servidor entrega a capa como JPEG e com cache longo', async () => {
  const port = await new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-capas-'));
  const srv = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(port), STATE_FILE: path.join(tmp, 's.json'), NO_LAN: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((ok, no) => { srv.stdout.on('data', d => String(d).includes('ARCADE DA CASA') && ok()); srv.on('exit', () => no(new Error('o servidor caiu'))); });
    const r = await fetch(`http://127.0.0.1:${port}/covers/uno.jpg?v=1`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'image/jpeg');
    assert.match(r.headers.get('cache-control'), /max-age=2592000/);
    assert.equal((await fetch(`http://127.0.0.1:${port}/covers/nada.jpg`)).status, 404);
  } finally { srv.kill('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true }); }
});
