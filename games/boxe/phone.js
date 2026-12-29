// Celular do Boxe: quem faz tudo é shared/motion/phone.js (sensor, vibração, controle). Regras em ./sim.js.
(() => {
  const go = () => window.MotionPhone.register('boxe', { title: 'Boxe', color: '#f0443a' });
  if (window.MotionPhone) go(); else { let s = document.getElementById('js-MotionPhone'); if (!s) { s = document.createElement('script'); s.id = 'js-MotionPhone'; s.src = '/shared/motion/phone.js'; document.head.appendChild(s); } s.addEventListener('load', go); }
})();
