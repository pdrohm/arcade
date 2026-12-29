// Pescaria: o celular é a vara. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'pescaria', name: 'Pescaria', emoji: '🎣', glyph: 'PE', tagline: 'Arremesse, fisgue e brigue com o peixe.', art: 'linear-gradient(135deg,#5cc4f5 0 45%,#1b7fa8 45%)',
  howTo: ['Segure, balance o celular para a frente e solte: o anzol voa.', 'Tremeu forte? Puxe para cima e enrole. Linha vermelha: alivie!', 'De 1 a 4 pessoas, todo mundo pescando ao mesmo tempo no mesmo lago.'],
}, require('./sim'));
