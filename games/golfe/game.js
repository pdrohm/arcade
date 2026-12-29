'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'golfe', name: 'Golfe', emoji: '⛳', glyph: 'GO', tagline: 'O celular é o taco: mire, leve para trás e bata.', art: 'linear-gradient(135deg,#4fb4ee 0 45%,#79cf62 45%)',
  howTo: ['Vire o celular para mirar.', 'Segure o botão, leve o celular para trás e bata.', 'Pare a força na marca verde. Pulso reto, bola reta.', 'Menos tacadas ganha.'],
}, require('./sim'));
