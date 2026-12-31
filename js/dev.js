/* Developer page only. main.js needs the carousel and quote form, which this page does not have. */
(function () {
  'use strict';

  const year = new Date().getFullYear();
  document.getElementById('year').textContent = year;
  document.getElementById('id-year').textContent = year;

  /* Mobile menu (same behaviour as main.js) */
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }
  toggle.addEventListener('click', () => {
    const open = !menu.classList.contains('open');
    setMenu(open);
    if (open) menu.querySelector('a').focus();
  });
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 640px)').addEventListener('change', () => setMenu(false));

  /* The screenshot row is a tab stop only when it can scroll */
  const shots = document.getElementById('shots');
  new ResizeObserver(() => {
    if (shots.scrollWidth > shots.clientWidth + 1) shots.tabIndex = 0;
    else shots.removeAttribute('tabindex');
  }).observe(shots);

  /* Scroll reveal */
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('visible');
      revealObserver.unobserve(entry.target);
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
  document.documentElement.classList.add('js');

  /* Current section */
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      menu.querySelectorAll('a').forEach((link) => {
        const active = link.hash === '#' + entry.target.id;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-15% 0px -55% 0px' });
  document.querySelectorAll('main > section').forEach((section) => sectionObserver.observe(section));
})();
