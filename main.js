// Nav, scroll reveal, stat counters, copy-to-clipboard. No dependencies.
const nav = document.getElementById('nav');
const toggle = document.getElementById('navToggle');
const links = document.getElementById('navLinks');

if (toggle && links) {
  toggle.addEventListener('click', () => {
    const open = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  links.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
      links.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
}

addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 8), { passive: true });

// Highlight the section you're reading.
const navAnchors = [...document.querySelectorAll('.nav-links a')].filter((a) => a.hash);
const sections = navAnchors.map((a) => document.querySelector(a.hash)).filter(Boolean);
if (sections.length) {
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const a = navAnchors.find((n) => n.hash === '#' + entry.target.id);
        if (a && entry.isIntersecting) {
          navAnchors.forEach((n) => n.classList.remove('active'));
          a.classList.add('active');
        }
      });
    },
    { rootMargin: '-45% 0px -50% 0px' }
  );
  sections.forEach((s) => spy.observe(s));
}

// Reveal on scroll, and count the hero numbers up once.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasIO = 'IntersectionObserver' in window;
const revealEverything = () => document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));

if (!hasIO) { revealEverything(); document.querySelectorAll('.num').forEach((el) => el.textContent = el.textContent); }

const revealer = hasIO && new IntersectionObserver(
  (entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      obs.unobserve(entry.target);
    });
  },
  { threshold: 0.12 }
);

if (hasIO) document.querySelectorAll('.reveal').forEach((el) => (reduceMotion ? el.classList.add('in') : revealer.observe(el)));

const format = (n) => n.toLocaleString('en-US');
if (hasIO && !reduceMotion) document.querySelectorAll('.num').forEach((el) => {
  const target = Number(el.dataset.count);
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  if (reduceMotion || !target) return;
  const counter = new IntersectionObserver(
    (entries, obs) => {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      const start = performance.now();
      const step = (now) => {
        const t = Math.min((now - start) / 900, 1);
        el.textContent = prefix + format(Math.round(target * (1 - Math.pow(1 - t, 3)))) + suffix;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
    { threshold: 0.6 }
  );
  counter.observe(el);
});

const copyBtn = document.getElementById('copyEmail');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    const email = copyBtn.dataset.email;
    const original = copyBtn.textContent;
    try {
      await navigator.clipboard.writeText(email);
      copyBtn.textContent = 'Copied ✓';
    } catch {
      copyBtn.textContent = email;
    }
    setTimeout(() => (copyBtn.textContent = original), 1800);
  });
}

document.getElementById('year').textContent = new Date().getFullYear();
