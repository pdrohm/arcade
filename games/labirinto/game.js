// Labirinto: o celular deitado na mão é o tabuleiro. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'labirinto', name: 'Labirinto', emoji: '🎱', glyph: 'LB', tagline: 'O celular é o tabuleiro: role a bola até a bandeira.', art: 'linear-gradient(135deg,#ff8a3d 0 50%,#ffce1f 50%)',
  howTo: ['Segure o celular deitado. Incline e a bola rola para o lado mais baixo.', 'Fuja dos buracos: quem cai volta um pouco e perde tempo.', 'De 1 a 4 pessoas ao mesmo tempo: corrida, coleta de estrelas ou todos juntos no mesmo tabuleiro.'],
}, require('./sim'));
