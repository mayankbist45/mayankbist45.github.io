// The 2D instrument panel. Shared economy lives in game-core.js.
const G = window.GameCore;
const root = document.getElementById('gameRoot');

if (G && root) {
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
    latItem: document.getElementById('gLat').closest('.hud-item'),
    timeItem: document.getElementById('gTime').closest('.hud-item'),
  };

  let s, t, peak, breach, last, raf;
  let running = false;
  let paused = false;

  function reset() {
    cancelAnimationFrame(raf);
    s = G.newState();
    t = 0; peak = 1000; breach = 0; last = 0;
    running = false; paused = false;
    el.start.disabled = false;
    el.start.textContent = 'Start run';
    el.pause.disabled = true;
    el.pause.textContent = 'Pause';
    el.reset.hidden = true;
    el.msg.textContent = 'Press start. Keys 1 / 2 / 3 buy, space pauses.';
    paint(1000);
  }

  function paint(traffic = G.trafficAt(t)) {
    const cap = G.capacityOf(s);
    const load = traffic * G.loadFactorOf(s);
    const util = load / cap;
    const lat = G.latencyOf(util);

    el.tps.textContent = Math.round(traffic).toLocaleString('en-US');
    el.lat.textContent = Math.round(lat);
    el.credits.textContent = Math.floor(s.credits);
    el.time.textContent = Math.max(0, G.DURATION - t).toFixed(1);

    el.latItem.classList.toggle('warn', lat > 150 && lat <= G.SLO_MS);
    el.latItem.classList.toggle('danger', lat > G.SLO_MS);
    el.timeItem.classList.toggle('danger', G.DURATION - t < 10 && t < G.DURATION);

    el.slo.style.width = Math.min(util / 1.2, 1) * 100 + '%';
    el.slo.className = 'slo-fill' + (util > 1 ? ' bad' : util > 0.88 ? ' warn' : '');
    el.sloText.textContent = `Capacity ${Math.round(cap).toLocaleString('en-US')} · load ${Math.round(load).toLocaleString('en-US')}`;

    el.buys.forEach((b) => {
      const def = G.BUY[b.dataset.buy];
      b.disabled = !running || paused || s.credits < def.cost;
      b.querySelector('.buy-owned').textContent = 'owned ' + s[b.dataset.buy];
    });
  }

  function buy(kind) {
    if (!running || paused) return;
    const def = G.BUY[kind];
    if (s.credits < def.cost) return;
    s.credits -= def.cost;
    s[kind]++;
    paint();
    window.motionPulse?.(el.credits);
  }

  function tick(now) {
    if (!running) return;
    if (paused) { last = now; raf = requestAnimationFrame(tick); return; }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    t += dt;

    const traffic = G.trafficAt(t);
    s.credits += (traffic / 1000) * G.INCOME * dt;
    peak = Math.max(peak, traffic);

    const breached = G.latencyOf((traffic * G.loadFactorOf(s)) / G.capacityOf(s)) > G.SLO_MS;
    breach = breached ? breach + dt : 0;

    paint(traffic);

    if (breach >= G.GRACE) return over(false);
    if (t >= G.DURATION) return over(true);
    raf = requestAnimationFrame(tick);
  }

  function over(survived) {
    running = false;
    cancelAnimationFrame(raf);
    el.start.disabled = false;
    el.start.textContent = 'Run again';
    el.pause.disabled = true;
    el.reset.hidden = false;

    const lat = Math.round(G.latencyOf(G.utilisationOf(s, t)));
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
    last = 0;
    paint(1000);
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
    if (e.code === 'Space') { e.preventDefault(); el.pause.click(); }
  });

  reset();
}

if (G && new URLSearchParams(location.search).has('selftest')) G.selfCheck();
