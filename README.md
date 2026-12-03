# mayankbist45.github.io — portfolio

Single-page portfolio: services, experience, a 60-second "10K TPS" capacity game, projects,
skills, achievements, contact. Static HTML/CSS/JS plus GSAP for the scroll motion.

```
index.html              the page
game-3d.html            the same game, rendered in 3D
styles.css              theme, layout, responsive
main.js                 nav, GSAP scroll motion, copy-email
game-core.js            shared simulation, constants, tuning self-check
game.js                 the 2D instrument panel
game-3d.js              the 3D scene (three.js)
MayankBist-Resume.pdf   served by the "Download CV" buttons
vendor/                 gsap, ScrollTrigger, three (self-hosted)
```

## Run locally

Open `index.html` — everything except the 3D page works straight from `file://`.

`game-3d.html` uses ES modules, which browsers refuse over `file://`. Serve the folder:

```
python3 -m http.server 8000   # then http://localhost:8000/game-3d.html
```

## Deploy (GitHub Pages)

1. Push to a repo named `<your-username>.github.io`.
2. Settings → Pages → *Deploy from a branch*, `main`, `/ (root)`.
3. Live at `https://<your-username>.github.io`.

Netlify/Vercel: drop the folder in, no build step, publish directory `.`.

## Editing

Content lives in `index.html`. The Amazon role currently ends Jun 2026 with nothing after it —
add a current role if there is one.

The email is `mayankbist45@gmail.com`; change the `#copyEmail` button's `data-email` and the
`mailto:` link if it changes.

## The game

60 seconds, traffic ramps 1K → 10K TPS. Spend credits on instances (+750 capacity), shards
(+3,000) and caches (−15% effective load). p99 is `22 + 190·utilisation⁴`; three continuous
seconds above 250ms ends the run. The economy itself is a dramatised version of the budgeting
and delivery work in the CV.

All tuning constants and the maths live in `game-core.js`, shared by both presentations.

### Checking the tuning

```
node -e 'global.window={};require("./game-core.js");console.log(window.GameCore.selfCheck())'
```

Or open `index.html?selftest=1`. It asserts that doing nothing loses, buying continuously
survives, buying every four seconds survives, and caches alone are not capacity. Change a
constant and run it again.

## Motion

GSAP + ScrollTrigger drive the hero reveal, the batched scroll fade-ups, the hairline draws and
the parallax. Everything is registered inside `gsap.matchMedia('(prefers-reduced-motion: no-preference)')`,
so reduced-motion visitors and no-JS visitors get a static page with nothing hidden.

three.js is only loaded by `game-3d.html` — it never touches the main page's weight.
