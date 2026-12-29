// Esqui: o celular deitado na mão são os esquis. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'esqui', name: 'Esqui', emoji: '⛷️', glyph: 'SK', tagline: 'Incline o celular e desça a montanha.', art: 'linear-gradient(160deg,#3db4f2 0 45%,#f1f0ea 45%)',
  howTo: ['Incline o celular para os lados para virar. Para a frente acelera, para trás freia.', 'Jogue o celular para cima para pular. No ar, cada golpe é uma manobra.', 'De 1 a 4 pessoas ao mesmo tempo, cada uma na sua janela da TV.'],
}, require('./sim'));
