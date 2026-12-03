/* ============================================================
   Shared simulation for both game presentations.
   Plain classic script on purpose: index.html must run from file://
   ============================================================ */
window.GameCore = (() => {
  const DURATION = 60;      // seconds per run
  const SLO_MS = 250;       // hard breach line for p99
  const GRACE = 3;          // seconds above SLO before the run ends
  const START_CREDITS = 120;
  const BASE_CAPACITY = 1200;
  const INCOME = 4.5;       // credits per 1K TPS per second

  const BUY = {
    cache:    { cost: 90,  cap: 0,    loadFactor: 0.85, label: 'Cache',    note: '−15% effective load' },
    instance: { cost: 70,  cap: 750,  loadFactor: 1,    label: 'Instance', note: '+750 TPS cap' },
    shard:    { cost: 160, cap: 3000, loadFactor: 1,    label: 'Shard',    note: '+3,000 TPS cap' },
  };

  const trafficAt = (t) => 1000 + 9000 * Math.pow(Math.min(t / DURATION, 1), 1.2);
  const capacityOf = (s) => BASE_CAPACITY + s.instance * BUY.instance.cap + s.shard * BUY.shard.cap;
  const loadFactorOf = (s) => Math.pow(BUY.cache.loadFactor, s.cache);
  const latencyOf = (util) => 22 + 190 * Math.pow(Math.max(util, 0), 4);
  const utilisationOf = (s, t) => (trafficAt(t) * loadFactorOf(s)) / capacityOf(s);
  const newState = () => ({ cache: 0, instance: 0, shard: 0, credits: START_CREDITS });

  // Headless run of a buying strategy. Returns 'held' or 'burned@<seconds>'.
  const simulate = (strategy) => {
    const s = newState();
    let breach = 0;
    for (let step = 0; step < DURATION * 10; step++) {
      const t = step / 10;
      strategy(s, t);
      breach = latencyOf(utilisationOf(s, t)) > SLO_MS ? breach + 0.1 : 0;
      if (breach >= GRACE) return 'burned@' + t.toFixed(1) + 's';
      s.credits += (trafficAt(t) / 1000) * INCOME * 0.1;
    }
    return 'held';
  };

  // Asserts the tuning, not the rendering. Open either game page with ?selftest=1.
  const selfCheck = (log = console.log) => {
    const assert = (ok, msg) => {
      log((ok ? '✓ ' : '✗ ') + msg);
      return ok;
    };
    const results = [
      assert(trafficAt(0) === 1000, 'traffic starts at 1K'),
      assert(Math.round(trafficAt(60)) === 10000, 'traffic ends at 10K'),
      assert(trafficAt(30) > trafficAt(10), 'traffic is monotonic'),
      assert(latencyOf(0.5) < latencyOf(0.9) && latencyOf(0.9) < latencyOf(1.2), 'latency grows with utilisation'),
      assert(latencyOf(1) < SLO_MS && latencyOf(1.2) > SLO_MS, 'SLO sits just above 100% utilisation'),
      assert(capacityOf({ cache: 0, instance: 0, shard: 0 }) === BASE_CAPACITY, 'base capacity'),
      assert(Math.abs(loadFactorOf({ cache: 2, instance: 0, shard: 0 }) - 0.7225) < 1e-9, 'caches compound'),
    ];

    const buyAll = (s) => {
      for (;;) {
        if (s.credits >= BUY.shard.cost) { s.credits -= BUY.shard.cost; s.shard++; }
        else if (s.credits >= BUY.instance.cost) { s.credits -= BUY.instance.cost; s.instance++; }
        else break;
      }
    };
    const cacheOnly = (s) => {
      while (s.credits >= BUY.cache.cost) { s.credits -= BUY.cache.cost; s.cache++; }
    };

    const nothing = simulate(() => {});
    const active = simulate(buyAll);
    const idle = simulate((s, t) => { if (Math.floor(t * 10) % 40 === 0) buyAll(s); });
    const caches = simulate(cacheOnly);

    results.push(
      assert(nothing !== 'held', 'doing nothing loses (' + nothing + ')'),
      assert(active === 'held', 'buying capacity survives (' + active + ')'),
      assert(idle === 'held', 'buying every 4s survives (' + idle + ')'),
      assert(caches !== 'held', 'caches alone are not capacity (' + caches + ')')
    );
    return results.every(Boolean);
  };

  return {
    DURATION, SLO_MS, GRACE, START_CREDITS, BASE_CAPACITY, INCOME, BUY,
    trafficAt, capacityOf, loadFactorOf, latencyOf, utilisationOf, newState, simulate, selfCheck,
  };
})();
