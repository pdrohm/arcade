'use strict';
const motionGame = require('../../shared/motion/engine');

module.exports = motionGame({
  id: 'basquete', name: 'Basquete', emoji: '🏀', glyph: 'BA', tagline: 'Puxe a bola na tela, solte e pegue fogo', art: 'linear-gradient(135deg,#ff8a3d 0 58%,#0f0f14 58% 63%,#4a3180 63%)',
  howTo: ['Puxe a bola para baixo no celular e solte. Com giroscópio, também dá para jogar o celular para cima.', 'A faixa verde mostra a força certa.', 'Três cestas seguidas: pegando fogo!', 'Quatro jeitos: fliperama, três pontos, repete se puder e cesta maluca.'],
}, require('./sim'));
