'use strict';
const motionGame = require('../../shared/motion/engine');

module.exports = motionGame({
  id: 'beisebol', name: 'Beisebol', emoji: '⚾', glyph: 'BE', tagline: 'Seu celular é o taco: mande para fora do estádio', art: 'linear-gradient(135deg,#f0443a 0 58%,#fff 58% 64%,#35a862 64%)',
  howTo: ['Segure o celular como um taco e olhe para a TV.', 'Balance quando os dois anéis se juntarem.', 'Forte vai longe; de baixo para cima vai alto.', 'Quatro jeitos: home run, duelo, vidraça e taco na rua.'],
}, require('./sim'));
