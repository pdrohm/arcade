'use strict';
const motionGame = require('../../shared/motion/engine');

module.exports = motionGame({
  id: 'basquete', name: 'Basquete', emoji: '🏀', glyph: 'BA', tagline: 'Seu celular é a bola: arremesse e pegue fogo', art: 'linear-gradient(135deg,#ff8a3d 0 58%,#0f0f14 58% 63%,#4a3180 63%)',
  howTo: ['Segure o botão e jogue o celular para cima, sem soltar o aparelho.', 'A faixa verde da TV mostra a força certa.', 'Três cestas seguidas: pegando fogo!', 'Quatro jeitos: fliperama, três pontos, repete se puder e cesta maluca.'],
}, require('./sim'));
