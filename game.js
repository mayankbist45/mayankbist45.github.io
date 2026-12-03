// "10K TPS" — a 60-second capacity game.
// Traffic ramps 1K -> 10K TPS. Buy capacity before p99 latency breaches the SLO.

const DURATION = 60;      // seconds per run
const SLO_MS = 250;       // hard breach line for p99
const GRACE = 3;          // seconds above SLO before the run ends
const START_CREDITS = 120;
const BASE_CAPACITY = 1200;
const INCOME = 4.5;       // credits per 1K TPS per second

const BUY = {
  cache:    { cost: 90,  cap: 0,    loadFactor: 0.85 },
  instance: { cost: 70,  cap: 750,  loadFactor: 1 },
  shard:    { cost: 160, cap: 3000, loadFactor: 1 },
};

const trafficAt = (t) => 1000 + 9000 * Math.pow(Math.min(t / DURATION, 1), 1.2);
const capacityOf = (s) => BASE_CAPACITY + s.instance * BUY.instance.cap + s.shard * BUY.shard.cap;
const loadFactorOf = (s) => Math.pow(BUY.cache.loadFactor, s.cache);
const latencyOf = (util) => 22 + 190 * Math.pow(Math.max(util, 0), 4);

const root = document.getElementById('gameRoot');
if (root) initGame(root);

function initGame(root) {
  const el = {
    tps: document.getElementById('gTps'),
    lat: document.getElementById('gLat'),
    credits: document.getElementById('gCredits'),
    time: document.getElementById('gTime'),
    slo: document.getElementById('gSlo'),
    sloText: document.getElementById('gSloText'),
    msg: document.getElementById('gMsg'),
    start: document.getElementById('gStart'),
    pause: document.getElementById('gPause'),
    reset: document.getElementById('gReset'),
    buys: [...root.querySelectorAll('.buy')],
  };
  const hud = [...root.querySelectorAll('.hud-item')];

  let s, t, peak, breach, last, raf;
  let running = false;
  let paused = false;

  function reset() {
    cancelAnimationFrame(raf);
    s = { cache: 0, instance: 0, shard: 0, credits: START_CREDITS };
    t = 0; peak = 1000; breach = 0; last = 0;
    running = false; paused = false;
    el.start.disabled = false;
    el.start.textContent = 'Start run';
    el.pause.disabled = true;
    el.pause.textContent = 'Pause';
    el.reset.hidden = true;
    el.msg.textContent = 'Press start. Keys 1 / 2 / 3 buy, space pauses.';
    paint(0);
  }

  function paint(traffic) {
    const cap = capacityOf(s);
    const load = (traffic || trafficAt(t)) * loadFactorOf(s);
    const util = load / cap;
    const lat = latencyOf(util);

    el.tps.textContent = Math.round(traffic || trafficAt(t)).toLocaleString('en-US');
    el.lat.textContent = Math.round(lat);
    el.credits.textContent = Math.floor(s.credits);
    el.time.textContent = Math.max(0, DURATION - t).toFixed(1);

    hud[1].classList.toggle('warn', lat > 150 && lat <= SLO_MS);
    hud[1].classList.toggle('danger', lat > SLO_MS);
    hud[3].classList.toggle('danger', DURATION - t < 10 && t < DURATION);

    el.slo.style.width = Math.min(util / 1.2, 1) * 100 + '%';
    el.slo.className = 'slo-fill' + (util > 1 ? ' bad' : util > 0.88 ? ' warn' : '');
    el.sloText.textContent = `cap ${Math.round(cap).toLocaleString('en-US')} · load ${Math.round(load).toLocaleString('en-US')}`;

    el.buys.forEach((b) => {
      const def = BUY[b.dataset.buy];
      b.disabled = !running || paused || s.credits < def.cost;
      b.querySelector('.buy-owned').textContent = 'owned ' + s[b.dataset.buy];
    });
  }

  function buy(kind) {
    if (!running || paused) return;
    const def = BUY[kind];
    if (s.credits < def.cost) return;
    s.credits -= def.cost;
    s[kind]++;
    paint();
  }

  function tick(now) {
    if (!running) return;
    if (paused) { last = now; raf = requestAnimationFrame(tick); return; }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    t += dt;

    const traffic = trafficAt(t);
    s.credits += (traffic / 1000) * INCOME * dt;
    peak = Math.max(peak, traffic);

    const util = (traffic * loadFactorOf(s)) / capacityOf(s);
    if (latencyOf(util) > SLO_MS) breach += dt;
    else breach = 0;

    paint(traffic);

    if (breach >= GRACE) return over(false);
    if (t >= DURATION) return over(true);
    raf = requestAnimationFrame(tick);
  }

  function over(survived) {
    running = false;
    cancelAnimationFrame(raf);
    el.start.disabled = false;
    el.start.textContent = 'Run again';
    el.pause.disabled = true;
    el.reset.hidden = false;

    const util = (trafficAt(t) * loadFactorOf(s)) / capacityOf(s);
    const lat = Math.round(latencyOf(util));
    const held = Math.round(peak).toLocaleString('en-US');
    let grade, note;
    if (survived) {
      grade = 'S';
      note = 'Held the full ramp to 10K TPS with no customer impact.';
    } else if (peak >= 8000) {
      grade = 'A';
      note = 'Nearly there — the SLO burned in the last stretch.';
    } else if (peak >= 5000) {
      grade = 'B';
      note = 'Capacity fell behind traffic. Buy earlier.';
    } else {
      grade = 'C';
      note = 'SLO burned early. Buy capacity in the first few seconds.';
    }
    el.msg.textContent = `${grade} · peak ${held} TPS · p99 ${lat}ms after ${t.toFixed(0)}s. ${note}`;
    paint();
  }

  el.start.addEventListener('click', () => {
    reset();
    running = true;
    el.start.disabled = true;
    el.start.textContent = 'Running…';
    el.pause.disabled = false;
    el.msg.textContent = 'Traffic is climbing. Spend credits.';
    paint(1000);
    last = 0;
    raf = requestAnimationFrame(tick);
  });

  el.pause.addEventListener('click', () => {
    if (!running) return;
    paused = !paused;
    el.pause.textContent = paused ? 'Resume' : 'Pause';
    el.msg.textContent = paused ? 'Paused.' : 'Back to it.';
    paint();
  });

  el.reset.addEventListener('click', reset);

  el.buys.forEach((b) => b.addEventListener('click', () => buy(b.dataset.buy)));

  addEventListener('keydown', (e) => {
    if (!running || e.target.matches('input, textarea')) return;
    if (e.key === '1') buy('cache');
    if (e.key === '2') buy('instance');
    if (e.key === '3') buy('shard');
    if (e.code === 'Space' && !el.start.disabled) { e.preventDefault(); el.pause.click(); }
  });

  reset();
}

/* --- self-check: open index.html?selftest=1 and read the console --- */
if (new URLSearchParams(location.search).has('selftest')) {
  const assert = (ok, msg) => console[ok ? 'log' : 'error']((ok ? '✓ ' : '✗ ') + msg);

  assert(trafficAt(0) === 1000, 'traffic starts at 1K');
  assert(Math.round(trafficAt(60)) === 10000, 'traffic ends at 10K');
  assert(trafficAt(30) > trafficAt(10), 'traffic is monotonic');
  assert(latencyOf(0.5) < latencyOf(0.9) && latencyOf(0.9) < latencyOf(1.2), 'latency grows with utilisation');
  assert(latencyOf(1) < SLO_MS && latencyOf(1.2) > SLO_MS, 'SLO sits just above 100% utilisation');
  assert(capacityOf({ cache: 0, instance: 0, shard: 0 }) === BASE_CAPACITY, 'base capacity');
  assert(
    Math.abs(loadFactorOf({ cache: 2, instance: 0, shard: 0 }) - 0.7225) < 1e-9,
    'caches compound multiplicatively'
  );

  // Do nothing -> you must lose. Buy continuously -> you must survive.
  const simulate = (strategy) => {
    const st = { cache: 0, instance: 0, shard: 0, credits: START_CREDITS };
    let breach = 0;
    for (let step = 0; step < DURATION * 10; step++) {
      const t = step / 10;
      strategy(st, t);
      const util = (trafficAt(t) * loadFactorOf(st)) / capacityOf(st);
      breach = latencyOf(util) > SLO_MS ? breach + 0.1 : 0;
      if (breach >= GRACE) return 'burned@' + t.toFixed(1) + 's';
      st.credits += (trafficAt(t) / 1000) * INCOME * 0.1;
    }
    return 'held';
  };

  const buyAll = (st) => {
    while (true) {
      if (st.credits >= BUY.shard.cost) { st.credits -= BUY.shard.cost; st.shard++; }
      else if (st.credits >= BUY.instance.cost) { st.credits -= BUY.instance.cost; st.instance++; }
      else break;
    }
  };
  const cacheOnly = (st) => {
    while (st.credits >= BUY.cache.cost) { st.credits -= BUY.cache.cost; st.cache++; }
  };

  const nothing = simulate(() => {});
  const active = simulate(buyAll);
  const idle = simulate((st, t) => { if (Math.floor(t * 10) % 40 === 0) buyAll(st); });
  const caches = simulate(cacheOnly);

  assert(nothing !== 'held', 'doing nothing loses (' + nothing + ')');
  assert(active === 'held', 'buying capacity survives (' + active + ')');
  assert(idle === 'held', 'buying every 4s survives (' + idle + ')');
  assert(caches !== 'held', 'caches alone are not capacity (' + caches + ')');
}
