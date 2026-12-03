# mayankbist45.github.io — portfolio

Single-page portfolio: services, experience, a 60-second "10K TPS" capacity game, projects,
skills, achievements, contact. Static HTML/CSS/JS, GSAP for the scroll motion, and an ambient
3D field behind the hero.

```
index.html              the page
styles.css              palette, type, layout, responsive
main.js                 nav, GSAP scroll motion, copy-email
scene.js                ambient 3D behind the hero (three.js, loaded on demand)
game-core.js            simulation, constants, tuning self-check
game.js                 the 2D capacity game
MayankBist-Resume.pdf   served by the "Download CV" buttons
vendor/                 gsap, ScrollTrigger, three (self-hosted)
```

## Run locally

Open `index.html` — all content works from `file://`; the ambient 3D needs a server (it is an
ES module), and simply doesn't render without one.

```
python3 -m http.server 8000   # http://localhost:8000
```

## Deploy (GitHub Pages)

1. Push to a repo named `<your-username>.github.io`.
2. Settings → Pages → *Deploy from a branch*, `main`, `/ (root)`.
3. Live at `https://<your-username>.github.io`.

Netlify/Vercel: drop the folder in, no build step, publish directory `.`.

## Palette

All colours are tokens at the top of `styles.css`. Current: cool ink (`#0b0d10`) with warm sand
(`#d9a86a`) as the only accent. Translucent lines and washes derive from `--text-rgb` and
`--bg-rgb`, so changing those two triples plus the accent tokens re-themes the whole page —
nothing else hard-codes a colour except the favicon data URI in `index.html`.

The rest of the file follows the same discipline: seven text sizes (`--fs-*`), a 4px spacing
scale (`--sp-*`), and two hairline weights (`--line` for structure, `--line-soft` for rows).
Buttons are one spec — 44px tall, 2px radius, border-brightening hover — so anchors and
`<button>`s render identically.

## Editing

Content lives in `index.html`. The Amazon role currently ends Jun 2026 with nothing after it —
add a current role if there is one.

The email is `mayankbist45@gmail.com`; change the `#copyEmail` button's `data-email` and the
`mailto:` link if it changes.

## The 3D

`scene.js` draws a drifting point field, a receding wireframe floor and a faint ring behind the
hero. It is decorative: no interaction, no game. three.js (~170KB gzip) is imported with a
dynamic `import()` after the page is up, so it never blocks first paint, and it is skipped
entirely for `prefers-reduced-motion` visitors. Add `?scene=1` to force it on for testing.

## The game

60 seconds, traffic ramps 1K → 10K TPS. Spend credits on instances (+750 capacity), shards
(+3,000) and caches (−15% effective load). p99 is `22 + 190·utilisation⁴`; three continuous
seconds above 250ms ends the run. It is a dramatised version of the budgeting and delivery work
in the CV.

All tuning constants and the maths live in `game-core.js`.

### Checking the tuning

```
node -e 'global.window={};require("./game-core.js");console.log(window.GameCore.selfCheck())'
```

Or open `index.html?selftest=1`. It asserts that doing nothing loses, buying continuously
survives, buying every four seconds survives, and caches alone are not capacity.

## Motion

GSAP + ScrollTrigger drive the hero reveal, batched scroll fade-ups, hairline draws and the hero
parallax, all inside `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`. Reduced-motion
and no-JS visitors get a static page with nothing hidden.

The hero timeline jumps to its finished state after 2.6s if the ticker has been starved, so a
throttled tab can never leave the headline and buttons invisible.
