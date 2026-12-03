// Nav, scroll motion (GSAP), copy-to-clipboard. Everything degrades to a static page.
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

/* ---------- motion ---------- */
const revealSelectors = [
  '.section .kicker',
  '.section h2',
  '.section > .wrap > .lede',
  '.section > .wrap > .actions',
  '.section > .wrap > .rule',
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

const gsapReady = window.gsap && window.ScrollTrigger;
if (gsapReady) gsap.registerPlugin(ScrollTrigger);

if (gsapReady) {
  const mm = gsap.matchMedia();

  // Reduced motion: nothing is ever hidden, nothing moves.
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    // Hero: lines wipe up, the rest settles in behind them.
    const hero = gsap
      .timeline({ defaults: { ease: 'power3.out' } })
      .from('.hero .line > span', { yPercent: 112, duration: 0.95, stagger: 0.09 })
      .from(
        '[data-hero="0"], [data-hero="3"], [data-hero="4"], [data-hero="5"]',
        { y: 14, autoAlpha: 0, duration: 0.7, stagger: 0.07 },
        '-=0.62'
      );

    // If the ticker is starved (background tab, throttled device), jump the
    // hero to its finished state rather than leaving copy invisible.
    setTimeout(() => { if (hero.progress() < 1) hero.progress(1); }, 2600);

    // Everything below the fold: a single quiet fade-up, batched per viewport.
    const items = gsap.utils.toArray(revealSelectors);
    gsap.set(items, { autoAlpha: 0, y: 14 });
    ScrollTrigger.batch(items, {
      start: 'top 90%',
      onEnter: (batch) =>
        gsap.to(batch, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.05, overwrite: true }),
    });

    // Hairlines draw themselves.
    gsap.utils.toArray('.rule').forEach((rule) => {
      gsap.from(rule, {
        scaleX: 0,
        duration: 0.8,
        ease: 'power2.out',
        scrollTrigger: { trigger: rule, start: 'top 95%' },
      });
    });

    // The hero recedes slightly as you leave it.
    gsap.to('.hero .wrap', {
      y: -48,
      ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  });

  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

// Small feedback hook the game calls when you buy capacity.
window.motionPulse = (el) => {
  if (!gsapReady || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
