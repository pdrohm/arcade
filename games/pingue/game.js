// Pingue-pongue: o celular é a raquete. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'pingue', name: 'Pingue-pongue', emoji: '🏓', glyph: 'PO', tagline: 'Golpe curto, efeito na bola e mesa maluca.', art: 'linear-gradient(135deg,#2467c9 0 58%,#ff8a3d 58%)',
  howTo: ['A raquete vai sozinha até a bola: balance quando o anel fechar.', 'Para cima, a bola sai rápida. Para baixo, ela afunda. De lado, faz curva.', 'De 1 a 4 pessoas: contra a CPU, em duplas ou na Roda.'],
}, require('./sim'));
