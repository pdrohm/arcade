// Tênis: o celular é a raquete. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'tenis', name: 'Tênis', emoji: '🎾', glyph: 'TÊ', tagline: 'O celular é a raquete. Balance na hora certa.', art: 'linear-gradient(135deg,#2f7fd1 0 60%,#35d07f 60%)',
  howTo: ['O boneco corre sozinho: você só balança o celular quando a bola chega.', 'Bateu cedo cruza a bola; bateu tarde manda para o outro lado.', 'De 1 a 4 pessoas: contra a CPU, um contra um ou em duplas.'],
}, require('./sim'));
