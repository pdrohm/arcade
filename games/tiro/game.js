// Tiro ao alvo: o celular é a espingarda de rolha da barraca. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'tiro', name: 'Tiro ao alvo', emoji: '🎯', glyph: 'TA', tagline: 'Barraca do parque: mire com o celular e solte a rolha.', art: 'linear-gradient(135deg,#f0443a 0 50%,#fff 50%)',
  howTo: ['Aponte o celular para a TV: a mira da sua cor anda junto. Toque para atirar.', 'Alvo dourado vale mais. Alvo com a placa vermelha não pode!', 'De 1 a 4 pessoas ao mesmo tempo, em 4 barracas bem diferentes.'],
}, require('./sim'));
