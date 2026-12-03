# mayankbist45.github.io — portfolio

Single-page portfolio: services, experience, a 60-second "10K TPS" capacity game, projects,
skills, achievements, contact. Static HTML/CSS/JS, GSAP for the scroll motion, and an ambient
3D field behind the hero.

```
index.html              the page
styles.css              palette, type, layout, responsive
main.js                 nav, GSAP scroll motion, copy-email
backdrop.js             full-page ambient 3D (three.js, loaded on demand)
game-core.js            simulation, constants, tuning self-check
game.js                 the 2D capacity game
MayankBist-Resume.pdf   served by the "Download CV" buttons
avatar.jpg              hero portrait (640x640, masked to a soft disc)
og.jpg                  social share card (1200x630)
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

`backdrop.js` renders one fixed layer behind the whole page: a drifting point field with light
falling off downward, a receding wireframe floor, pointer parallax, and particles that push away
from the cursor. It is decorative — there is nothing to play.

three.js (~170KB gzip) is imported with a dynamic `import()` after the page is up, so it never
blocks first paint. Skipped entirely for `prefers-reduced-motion`, paused when the tab is hidden,
capped at 30fps and 480 particles on phones. Add `?scene=1` to force it on for testing.

Sections sit on translucent veils so the field ghost-reads through them:

```
--veil      rgba(11, 13, 16, 0.80)
--veil-alt  rgba(13, 16, 22, 0.85)
```

Lower those numbers to see more of the field, at the cost of body-text contrast. The hero has its
own scrim (`.hero::after`) and no veil, which is why it is the most vivid section.

The camera is deliberately fixed: an earlier version dollied it down as you scrolled, which made
the field bunch into visible bands. The world sways with the pointer instead, so density is the
same at every scroll depth.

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
