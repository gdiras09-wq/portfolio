(function () {
  'use strict';

  const year = new Date().getFullYear();
  document.getElementById('year').textContent = year;
  document.getElementById('id-year').textContent = year;

  const slider = document.querySelector('.portfolio-slider');
  const slides = slider.querySelectorAll('.showcase');
  const controls = slider.querySelector('.slide-controls');
  const dots = controls.querySelectorAll('[aria-pressed]');
  let current = 0;
  let shown = 0;
  // Hidden slides are loading="lazy", so the browser waits until they are switched to eager.
  function loadSlide(index) {
    const image = slides[(index + slides.length) % slides.length].querySelector('img');
    image.loading = 'eager';
    return image;
  }
  function loadNeighbours() {
    loadSlide(current + 1);
    loadSlide(current - 1);
  }
  function reveal() {
    if (shown === current) return;
    const refocus = document.activeElement === slides[shown];
    slides[shown].hidden = true;
    shown = current;
    slides[shown].hidden = false;
    if (refocus) slides[shown].focus({preventScroll:true});
  }
  function showProject(index) {
    const next = (index + slides.length) % slides.length;
    if (next === current) return;
    slider.style.setProperty('--shift', index > current ? '14px' : '-14px');
    dots[current].setAttribute('aria-pressed', 'false');
    current = next;
    dots[current].setAttribute('aria-pressed', 'true');
    const image = loadSlide(next);
    loadNeighbours();
    if (image.complete && image.naturalWidth) return reveal();
    // Keep the old slide up until the new picture is ready, but never longer than 4 seconds.
    const revealIfCurrent = () => { if (current === next) reveal(); };
    image.decode().then(revealIfCurrent, revealIfCurrent);
    setTimeout(revealIfCurrent, 4000);
  }
  if (document.readyState === 'complete') loadSlide(1);
  else window.addEventListener('load', () => loadSlide(1), {once:true});
  ['pointerenter', 'touchstart', 'focusin'].forEach(type =>
    slider.addEventListener(type, loadNeighbours, {once:true, passive:true}));
  controls.hidden = false;
  controls.firstElementChild.onclick = () => showProject(current - 1);
  controls.lastElementChild.onclick = () => showProject(current + 1);
  dots.forEach((dot, i) => dot.onclick = () => showProject(i));
  slider.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      showProject(current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  const deck = slider.querySelector('.slides');
  let start;
  deck.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  deck.addEventListener('touchcancel', () => { start = null; });
  deck.addEventListener('touchend', e => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) {
      if (e.cancelable) e.preventDefault();
      showProject(current + (dx < 0 ? 1 : -1));
    }
  }, {passive:false});
  slider.querySelector('[href="#smartqr"]').addEventListener('click', () => {
    document.querySelector('#smartqr details').open = true;
  });

  /* ---------- Mobile nav ---------- */
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');

  function closeMenu() {
    menu.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) menu.querySelector('a').focus();
  });

  menu.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', closeMenu)
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      closeMenu();
      toggle.focus();
    }
  });
  window.matchMedia('(max-width: 640px)').addEventListener('change', closeMenu);

  const form = document.getElementById('brief');
  const service = form.elements.namedItem('package');
  const idea = form.elements.idea;
  const feedback = document.getElementById('feedback');
  const email = document.querySelector('.contact-email').href;
  const defaultHint = idea.placeholder;
  function updateBrief() {
    const card = Array.from(document.querySelectorAll('#pricing [data-package]'))
      .find(link => link.dataset.package === service.value);
    const notes = {
      'Booking website': 'Custom quote based on your services, schedules and calendar integrations.',
      'Café menu': 'Custom quote based on your menu, drink options and pickup process.',
      'Online storefront': 'Custom quote based on your catalog size and checkout needs.',
      'Maintenance': 'From ₱500 per month. Tell me which pages or features need updates.'
    };
    document.getElementById('estimate').textContent = card
      ? 'Starting estimate for this project — ' + card.closest('article').querySelector('strong').textContent
      : notes[service.value] || 'Describe your goals and I’ll suggest a suitable option.';
    idea.placeholder = service.value === 'Online storefront'
      ? 'What do you sell? How many products do you have, and how should customers place orders?'
      : defaultHint;
    feedback.textContent = 'Review and send the draft in your email app.';
  }
  service.addEventListener('change', updateBrief);
  window.addEventListener('pageshow', updateBrief);
  if (location.hash === '#contact' && new URLSearchParams(location.search).get('demo') === 'tribea') {
    service.value = 'Online storefront';
    updateBrief();
  }
  document.querySelectorAll('[data-package]').forEach(link => {
    link.addEventListener('click', () => {
      service.value = link.dataset.package;
      updateBrief();
    });
  });
  idea.addEventListener('input', () => idea.setCustomValidity(''));
  function compose() {
    idea.setCustomValidity(idea.value.trim() ? '' : 'Please describe your project.');
    if (!form.reportValidity()) return;
    const business = form.elements.business.value.trim();
    const launch = form.elements.launch.value.trim();
    return ['Hi Gerald,\n', 'Project type: ' + service.value,
      business && 'Business: ' + business, launch && 'Target launch: ' + launch,
      '\n' + idea.value.trim()].filter(Boolean).join('\n');
  }
  form.addEventListener('submit', e => {
    e.preventDefault();
    const body = compose();
    if (!body) return;
    feedback.textContent = 'If your email app did not open, copy the brief and email it to ' + email.slice(7) + '.';
    window.location.href = email + '?subject=' + encodeURIComponent('Project inquiry — ' + service.value) + '&body=' + encodeURIComponent(body);
  });
  document.getElementById('copy').addEventListener('click', async () => {
    const body = compose();
    if (!body) return;
    try {
      await navigator.clipboard.writeText(body);
      feedback.textContent = 'Brief copied. Send it to ' + email.slice(7) + '.';
    } catch {
      const field = document.createElement('textarea');
      field.readOnly = true;
      field.value = body;
      field.setAttribute('aria-label', 'Copy this project brief');
      feedback.textContent = 'Select and copy this text for your email.';
      feedback.append(field);
      field.select();
    }
  });

  /* ---------- Scroll reveal ---------- */
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));
  document.documentElement.classList.add('js');

  /* ---------- Current section ---------- */
  const navLinks = menu.querySelectorAll('a');
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      navLinks.forEach((link) => {
        const active = link.hash === `#${entry.target.id}`;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-15% 0px -55% 0px', threshold: 0 });
  document.querySelectorAll('main > section').forEach((section) => sectionObserver.observe(section));

  /* ---------- Technology filters ---------- */
  const filters = document.querySelectorAll('.skill-filter');
  const technologies = document.querySelectorAll('.technology');
  filters.forEach((button) => {
    button.addEventListener('click', () => {
      filters.forEach((filter) => {
        const active = filter === button;
        filter.classList.toggle('active', active);
        filter.setAttribute('aria-pressed', String(active));
      });
      let count = 0;
      technologies.forEach((technology) => {
        const show = button.dataset.filter === 'all' || technology.dataset.category.split(' ').includes(button.dataset.filter);
        technology.hidden = !show;
        if (show) count++;
      });
      document.getElementById('skills-status').textContent = `${count} technologies · ${button.textContent}`;
    });
  });

  /* ---------- 3D card tilt ---------- */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cards = document.querySelectorAll('.card');

  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    cards.forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.transform = `rotateY(${px * 10}deg) rotateX(${py * -10}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

})();
