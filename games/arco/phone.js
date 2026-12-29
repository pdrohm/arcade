// Arco e flecha no celular: tudo (mira, botão de puxar, sensores) vem de /shared/motion/phone.js.
(() => {
  const go = () => window.MotionPhone.register('arco', { title: 'Arco e flecha', color: '#35d07f' });
  if (window.MotionPhone) go();
  else { let s = document.getElementById('js-MotionPhone'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionPhone'; s.src = '/shared/motion/phone.js'; document.head.appendChild(s); } s.addEventListener('load', go); }
})();
