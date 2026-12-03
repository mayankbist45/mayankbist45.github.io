// Nav, reveals, motion, copy-to-clipboard. Everything degrades to a static page.
const nav = document.getElementById('nav');
const toggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');

if (toggle && navLinks) {
  toggle.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  navLinks.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
      navLinks.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });
nav.classList.toggle('scrolled', scrollY > 8);

// Highlight the section you're reading.
const navAnchors = [...document.querySelectorAll('.nav-links a')].filter((a) => a.hash);
const sections = navAnchors.map((a) => document.querySelector(a.hash)).filter(Boolean);
if (sections.length && 'IntersectionObserver' in window) {
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navAnchors.forEach((n) => n.classList.toggle('active', n.hash === '#' + entry.target.id));
      });
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  sections.forEach((s) => spy.observe(s));
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasIO = 'IntersectionObserver' in window;

/* ---------- reveals ----------
   Driven by IntersectionObserver and CSS, not by the animation ticker: if
   GSAP stalls, content still appears. Nothing can be left invisible. */
const revealSelector = [
  '.section .kicker',
  '.section h2',
  '.section > .wrap > .lede',
  '.section > .wrap > .actions',
  '.service',
  '.job',
  '.project',
  '.project-note',
  '.skill-row',
  '.rows',
  '.links',
  '.game',
  '.stats',
].join(',');

const revealItems = [...document.querySelectorAll(revealSelector)];
const drawItems = [...document.querySelectorAll('.rule')];

if (!reduceMotion && hasIO) {
  revealItems.forEach((el) => el.classList.add('will-reveal'));
  drawItems.forEach((el) => el.classList.add('will-draw'));

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    },
    { rootMargin: '0px 0px -6% 0px' }
  );
  [...revealItems, ...drawItems].forEach((el) => io.observe(el));
}

/* ---------- hero timeline + parallax ---------- */
const gsapReady = window.gsap && window.ScrollTrigger;
if (gsapReady) gsap.registerPlugin(ScrollTrigger);

if (gsapReady && !reduceMotion) {
  const hero = gsap
    .timeline({ defaults: { ease: 'power3.out' } })
    .from('.hero .line > span', { yPercent: 112, duration: 0.95, stagger: 0.09 })
    .from(
      '[data-hero="0"], [data-hero="3"], [data-hero="4"], [data-hero="5"]',
      { y: 14, autoAlpha: 0, duration: 0.7, stagger: 0.07 },
      '-=0.62'
    );

  // A starved ticker must never leave the headline and buttons invisible.
  setTimeout(() => { if (hero.progress() < 1) hero.progress(1); }, 2600);

  gsap.to('.hero .wrap', {
    y: -48,
    ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

// Small feedback hook the game calls when you buy capacity.
window.motionPulse = (el) => {
  if (!gsapReady || !el || reduceMotion) return;
  gsap.fromTo(el, { y: -3, opacity: 0.55 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power2.out' });
};

/* ---------- copy email ---------- */
const copyBtn = document.getElementById('copyEmail');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const original = copyBtn.textContent;
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.email);
      copyBtn.textContent = 'Copied';
    } catch {
      copyBtn.textContent = copyBtn.dataset.email;
    }
    setTimeout(() => (copyBtn.textContent = original), 1600);
  });
}

document.getElementById('year').textContent = new Date().getFullYear();
