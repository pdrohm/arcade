// No máximo 2 navegadores de teste ao mesmo tempo neste Mac: quem chega depois espera a vez.
// const soltar = await require('./shot-lock')();  …  soltar();   (também solta quando o processo acaba)
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const N = 2, file = i => path.join(os.tmpdir(), 'arcade-shot-' + i + '.lock');
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
module.exports = async function lock(limit = 540000) {
  const end = Date.now() + limit;
  for (;;) {
    for (let i = 0; i < N; i++) {
      const f = file(i);
      try { const pid = Number(fs.readFileSync(f, 'utf8')); if (pid && !alive(pid)) fs.unlinkSync(f); } catch (e) { /* livre */ }
      try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); } catch (e) { continue; }
      const free = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch (e) { /* já solto */ } };
      process.on('exit', free); return free;
    }
    if (Date.now() > end) throw new Error('fila de navegadores cheia');
    await new Promise(r => setTimeout(r, 400));
  }
};
