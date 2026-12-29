// Arco e flecha: o celular é o arco. Regras em ./sim.js; vagas, sensor e pódio em shared/motion/engine.js.
'use strict';
const motionGame = require('../../shared/motion/engine');
module.exports = motionGame({
  id: 'arco', name: 'Arco e flecha', emoji: '🏹', glyph: 'AF', tagline: 'Aponte, puxe a corda e solte na mosca.',
  art: 'linear-gradient(135deg,#8ed8ff 0 50%,#35d07f 50%)',
  howTo: ['Aponte o celular para a TV: a mira anda junto.', 'Arraste o dedo para baixo para puxar a corda. Solte para atirar.', 'De longe a flecha cai e o vento empurra: corrija a mira.', 'Não segure demais: a mão começa a tremer.'],
}, require('./sim'));
