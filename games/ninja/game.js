'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'ninja', name: 'Ninja das frutas', emoji: '🥷', glyph: 'NJ', tagline: 'O celular é a espada: corte tudo no ar.',
  art: 'linear-gradient(150deg,#ffce1f 0%,#35d07f 50%,#14603f 100%)',
  howTo: ['Segure o celular em pé, como uma espada.', 'Aponte para a TV e balance para cortar as frutas.', 'Fuja das bombas. No duelo, segure o botão para defender.'],
}, require('./sim'));
