// Celular do Ninja das frutas: quem faz tudo é shared/motion/phone.js (sensor, vibração, controle). Regras em ./sim.js.
(() => {
  const go = () => window.MotionPhone.register('ninja', { title: 'Ninja das frutas', color: '#35d07f' });
  if (window.MotionPhone) go(); else { let s = document.getElementById('js-MotionPhone'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionPhone'; s.src = '/shared/motion/phone.js'; document.head.appendChild(s); } s.addEventListener('load', go); }
})();
