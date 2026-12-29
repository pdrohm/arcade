// Boliche: o celular é a bola. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'boliche', name: 'Boliche', emoji: '🎳', glyph: 'BO', tagline: 'Balance o braço, solte a bola e faça strike.',
  art: 'linear-gradient(135deg,#2f9c95 0 55%,#ff8a3d 55%)',
  howTo: ['Aponte o celular para escolher o lugar da bola.', 'Toque rápido no botão para mirar.', 'Segure o botão, leve o braço para trás, jogue para a frente e solte.', 'Torça o pulso ao soltar para a bola fazer curva.'],
}, require('./sim'));
