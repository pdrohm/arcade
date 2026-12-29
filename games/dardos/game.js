'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'dardos', name: 'Dardos', emoji: '🎯', glyph: 'DA', tagline: 'O celular é o dardo: mire e jogue.', art: 'radial-gradient(circle at 50% 50%,#f0443a 0 12%,#1f9d5b 12% 24%,#f1f0ea 24% 46%,#f0443a 46% 54%,#f1f0ea 54% 78%,#23232e 78%)',
  howTo: ['Aponte o celular para mirar.', 'Segure o botão para travar a mira.', 'Jogue o celular para a frente, sem soltar da mão.', 'São 3 dardos por vez.'],
}, require('./sim'));
