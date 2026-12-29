'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'boxe', name: 'Boxe', emoji: '🥊', glyph: 'BX', tagline: 'O celular é a luva: soque, defenda e desvie.',
  art: 'linear-gradient(150deg,#ff8a3d 0%,#f0443a 55%,#8c2320 100%)',
  howTo: ['Segure o celular com a mão fechada e soque o ar.', 'Segure o botão para defender. Incline o celular para desviar.', 'Espere o golpe do rival e devolva na hora: dói muito mais.'],
}, require('./sim'));
