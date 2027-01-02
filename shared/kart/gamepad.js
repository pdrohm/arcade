'use strict';
// Casca visual reutilizável do controle. O jogo cuida dos eventos e do estado.
(function () {
  function pad(cls, control, label, inside) { return '<button class="kart-pad ' + cls + '" data-control="' + control + '" aria-pressed="false" aria-label="' + label + '">' + inside + '</button>'; }
  // Volante: o celular deitado É o volante. B e A são as pegadas dos polegares; X e Y ficam ao lado delas.
  function wheel(o) {
    return '<div class="kart-gamepad kw">' +
      '<header class="kart-controller-header"><span class="kart-player">' + (o.player || '') + '<i></i></span>' +
        '<span id="kart-status" class="kart-status-screen" role="status"></span>' +
        '<button type="button" data-fullscreen aria-label="Tela cheia">&#x26F6;</button></header>' +
      '<div class="kw-row">' +
        pad('kw-grip kart-tilt-drift', 'drift', 'B, pular e derrapar', '<b>B</b><small>DERRAPAR</small><span class="kart-drift-fill" aria-hidden="true"></span>') +
        pad('kw-key kart-item kw-x empty', 'item', 'X, usar item', '<span id="kart-item" class="kart-item-slot" aria-hidden="true"></span><b>X</b><small id="kart-item-name">SEM ITEM</small>') +
        '<div class="kart-wheel-box"><span class="kart-wheel-view" aria-hidden="true"><i></i></span><button type="button" data-center>CENTRALIZAR</button></div>' +
        pad('kw-key kart-boost kw-y', 'boost', 'Y, turbo', '<b>Y</b><small id="kart-boost-state">TURBO</small>') +
        pad('kw-grip kart-throttle kw-a', 'throttle', 'A, acelerar', '<b>A</b><small>ACELERAR</small>') +
      '</div>' +
      '<p class="kart-help" id="kart-help">SEGURE A PARA ACELERAR</p>' +
      '<div hidden><div data-stick role="slider" aria-label="Direção" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0"><span class="kart-stick-knob"></span></div></div>' +
    '</div>';
  }
  function html(options) {
    var o = options || {};
    if (o.tilt) return wheel(o);
    return '<div class="kart-gamepad">' +
      '<header class="kart-controller-header">' +
        '<span class="kart-player">' + (o.player || '') + '<i></i></span>' +
        '<span id="kart-status" class="kart-status-screen" role="status"></span>' +
        '<button type="button" data-fullscreen aria-label="Tela cheia">&#x26F6;</button>' +
      '</header>' +
      '<div class="kart-console">' +
        '<div class="kart-stick-area">' +
          '<div class="kart-stick-well">' +
            '<div class="kart-stick" data-stick role="slider" tabindex="0" aria-label="Direção. Arraste para os lados ou use as setas do teclado." aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">' +
              '<span class="kart-stick-arrow left" aria-hidden="true">&#x2039;</span><span class="kart-stick-arrow right" aria-hidden="true">&#x203A;</span>' +
              '<span class="kart-stick-knob" aria-hidden="true"><span></span></span>' +
            '</div>' +
          '</div>' +
          '<small class="kart-control-caption">ANALÓGICO</small>' +
        '</div>' +
        '<div class="kart-console-center">' +
          '<div class="kart-pixel-logo"><small>ARCADE</small><b>KART</b></div>' +
          '<div class="kart-item-display">' +
            '<span id="kart-item" class="kart-item-slot" aria-hidden="true"></span>' +
            '<span><small>ITEM</small><b id="kart-item-name">SEM ITEM</b><em>APERTE X</em></span>' +
          '</div>' +
          '<div class="kart-speaker" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
        '</div>' +
        '<div class="kart-actions" aria-label="Botões de ação">' +
          '<button class="kart-pad kart-item kart-key-x empty" data-control="item" aria-pressed="false" aria-label="X, usar item"><b>X</b><small>ITEM</small></button>' +
          '<button class="kart-pad kart-throttle kart-key-a" data-control="throttle" aria-pressed="false" aria-label="A, acelerar"><b>A</b><small>ACELERAR</small></button>' +
          '<button class="kart-pad kart-drift kart-key-b" data-control="drift" aria-pressed="false" aria-label="B, pular e derrapar"><b>B</b><small>PULO</small><span class="kart-drift-fill" aria-hidden="true"></span></button>' +
          '<button class="kart-pad kart-boost kart-key-y" data-control="boost" aria-pressed="false" aria-label="Y, turbo"><b>Y</b><small id="kart-boost-state">TURBO</small></button>' +
        '</div>' +
      '</div>' +
      '<p class="kart-help" id="kart-help">SEGURE A PARA ACELERAR</p>' +
    '</div>';
  }
  window.KartGamepad = { html: html };
})();
