# mayankbist45.github.io — portfolio

Single-page portfolio: services, experience, a 60-second "10K TPS" capacity game, projects,
skills, achievements, contact. Plain HTML/CSS/JS — no build step, no dependencies.

```
index.html              all content and structure
styles.css              theme + responsive layout
main.js                 nav, scroll reveal, counters, copy-email
game.js                 the game, with a self-check (?selftest=1)
MayankBist-Resume.pdf   CV served by the "Download CV" buttons
```

## Run locally

Open `index.html` in a browser. That's it — everything works from `file://`.

## Deploy (GitHub Pages)

1. Push this folder to a GitHub repo named `<your-username>.github.io`.
2. Repo → Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Live at `https://<your-username>.github.io`.

Netlify/Vercel: drag the folder in, no build command, publish directory `.`.

## Things to fill in

Every one is marked `TODO(mayank)` in `index.html`:

- **Projects** — Nivelo, the trading system, and a "production systems at scale" card. The trading
  system is marked private; add a repo link there if you make one public.
Everything above is real content. Still open: the Amazon role ends Jun 2026 with nothing after it —
add a current role, or the gap is the first thing a client asks about.

The email is `mayankbist45@gmail.com` from your git config; change it in two places (the
`#copyEmail` button's `data-email` and the `mailto:` link) if you want a different one.

## The game

60 seconds, traffic ramps 1K → 10K TPS. Spend credits on instances (+750 capacity), shards
(+3,000) and caches (−15% effective load). p99 latency is `22 + 190·utilisation⁴`; three
continuous seconds above 250ms ends the run.

Tuning is checked by a simulation, not by vibes — open `index.html?selftest=1` and read the
console. It asserts that doing nothing loses, buying continuously survives, and caches alone
are not capacity. Change any constant in `game.js` and re-open that URL.
