// The same economy, rendered as a traffic stream you build capacity in front of.
import * as THREE from 'three';

const G = window.GameCore;

const webgl = (() => {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
})();

if (!webgl) {
  document.getElementById('fallback').hidden = false;
  document.querySelector('.overlay').hidden = true;
  document.querySelector('.topbar').hidden = true;
  throw new Error('WebGL unavailable');
}

/* ---------- scene ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setClearColor(0x0b0b0c, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b0b0c, 55, 150);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
const target = new THREE.Vector3(0, 2.4, -10);
let yaw = 0;
let pitch = 0.46;
const distance = 40;

function placeCamera() {
  camera.position.set(
    Math.sin(yaw) * Math.cos(pitch) * distance,
    Math.sin(pitch) * distance + 2,
    Math.cos(yaw) * Math.cos(pitch) * distance
  );
  camera.lookAt(target);
}

const floor = new THREE.GridHelper(120, 60, 0x3a3a30, 0x22221c);
floor.position.y = 0;
floor.material.transparent = true;
floor.material.opacity = 0.7;
scene.add(floor);

const core = new THREE.Mesh(
  new THREE.TorusGeometry(3.4, 0.045, 3, 64),
  new THREE.MeshBasicMaterial({ color: 0x8fb89b, transparent: true, opacity: 0.5 })
);
core.rotation.x = Math.PI / 2;
core.position.set(0, 6.2, -4);
scene.add(core);

/* ---------- packets ---------- */
const COUNT = 800;
const packets = new THREE.InstancedMesh(
  new THREE.BoxGeometry(0.09, 0.09, 0.7),
  new THREE.MeshBasicMaterial({ color: 0x8fb89b, transparent: true, opacity: 0.6 }),
  COUNT
);
packets.frustumCulled = false;
scene.add(packets);

const lane = [];
for (let i = 0; i < COUNT; i++) {
  lane.push({
    x: (Math.random() - 0.5) * 26,
    y: 0.4 + Math.random() * 4.4,
    z: -96 + Math.random() * 100,
    speed: 24 + Math.random() * 26,
    sink: 0,
  });
}

const dummy = new THREE.Object3D();
const sage = new THREE.Color(0x8fb89b);
const red = new THREE.Color(0xc9788a);
const COL_ORANGE = new THREE.Color(0xcfae6b);

/* ---------- capacity you build ---------- */
const SLOTS = [];
for (let row = 0; row < 4; row++) {
  for (let col = 0; col < 5; col++) {
    SLOTS.push(new THREE.Vector3((col - 2) * 5.2, 1.6, row * 2.6 - 9));
  }
}
// Build outward from the middle rather than left to right.
SLOTS.sort((a, b) => a.x * a.x + a.z * a.z - (b.x * b.x + b.z * b.z));

const SHAPES = {
  instance: () => new THREE.BoxGeometry(2.2, 2.2, 2.2),
  shard: () => new THREE.BoxGeometry(2.8, 3.4, 2.8),
  cache: () => new THREE.OctahedronGeometry(1.7),
};
const COLORS = { instance: 0xeae7e1, shard: 0x8fb89b, cache: 0x6e6a63 };

const nodes = [];
let placed = 0;

function addNode(kind) {
  if (placed >= SLOTS.length) return;
  const geo = SHAPES[kind]();
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(geo),
    new THREE.LineBasicMaterial({ color: COLORS[kind], transparent: true, opacity: 0.9 })
  );
  lines.position.copy(SLOTS[placed]);
  lines.scale.setScalar(0.001);
  lines.userData = { age: 0, slot: placed };
  scene.add(lines);
  nodes.push(lines);
  placed++;
  geo.dispose();
}

/* ---------- HUD ---------- */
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
  buys: [...document.querySelectorAll('.buy')],
  latItem: document.getElementById('gLat').closest('.hud-item'),
  timeItem: document.getElementById('gTime').closest('.hud-item'),
};

let s = G.newState();
let t = 0;
let peak = 1000;
let breach = 0;
let running = false;
let paused = false;
let last = 0;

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
    b.disabled = !running || paused || s.credits < G.BUY[b.dataset.buy].cost;
    b.querySelector('.buy-owned').textContent = 'owned ' + s[b.dataset.buy];
  });

  return util;
}

function buy(kind) {
  if (!running || paused) return;
  const def = G.BUY[kind];
  if (s.credits < def.cost) return;
  s.credits -= def.cost;
  s[kind]++;
  addNode(kind);
  paint();
}

function over(survived) {
  running = false;
  el.start.disabled = false;
  el.start.textContent = 'Run again';
  el.pause.disabled = true;
  el.reset.hidden = false;

  const lat = Math.round(G.latencyOf(G.utilisationOf(s, t)));
  const held = Math.round(peak).toLocaleString('en-US');
  let grade, note;
  if (survived) {
    grade = 'S';
    note = 'Held the full ramp to 10K TPS. Nothing dropped.';
  } else if (peak >= 8000) {
    grade = 'A';
    note = 'Burned out in the last stretch.';
  } else if (peak >= 5000) {
    grade = 'B';
    note = 'Capacity fell behind traffic. Buy earlier.';
  } else {
    grade = 'C';
    note = 'SLO burned in the first few seconds.';
  }
  el.msg.textContent = `${grade} · peak ${held} TPS · p99 ${lat}ms after ${t.toFixed(0)}s. ${note}`;
  running = false;
  paint();
}

function reset() {
  s = G.newState();
  t = 0; peak = 1000; breach = 0; last = 0;
  running = false; paused = false;
  el.start.disabled = false;
  el.start.textContent = 'Start run';
  el.pause.disabled = true;
  el.pause.textContent = 'Pause';
  el.reset.hidden = true;
  el.msg.textContent = 'Drag to orbit. Start the run when you\'re ready.';

  nodes.forEach((n) => {
    scene.remove(n);
    n.geometry.dispose();
    n.material.dispose();
  });
  nodes.length = 0;
  placed = 0;
  paint(1000);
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

/* ---------- orbit ---------- */
let dragging = false;
let px = 0;
let py = 0;
const dom = renderer.domElement;
dom.style.touchAction = 'none';
dom.addEventListener('pointerdown', (e) => { dragging = true; px = e.clientX; py = e.clientY; });
dom.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  yaw -= (e.clientX - px) * 0.005;
  pitch = Math.min(1.1, Math.max(0.12, pitch + (e.clientY - py) * 0.003));
  px = e.clientX;
  py = e.clientY;
});
addEventListener('pointerup', () => (dragging = false));
addEventListener('pointercancel', () => (dragging = false));

/* ---------- frame ---------- */
let clock = 0;

function frame(now) {
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  clock += dt;

  const util = paint();

  if (running) {
    if (!paused) {
      t += dt;
      s.credits += (G.trafficAt(t) / 1000) * G.INCOME * dt;
      peak = Math.max(peak, G.trafficAt(t));
      const breached = G.latencyOf(G.utilisationOf(s, t)) > G.SLO_MS;
      breach = breached ? breach + dt : 0;
      if (breach >= G.GRACE) over(false);
      else if (t >= G.DURATION) over(true);
    }
  }

  // Packets: density follows traffic, colour follows headroom.
  const flow = running && !paused ? G.trafficAt(t) / 1000 : 1;
  const colour = util > 1 ? red : util > 0.88 ? COL_ORANGE : sage;
  packets.material.color.lerp(colour, 0.08);

  const active = Math.round(COUNT * Math.min(1, 0.22 + flow * 0.6));
  for (let i = 0; i < COUNT; i++) {
    const p = lane[i];
    if (running && !paused) p.z += p.speed * dt * (0.6 + flow * 0.5);
    if (p.z > 4) {
      p.z = -96;
      p.x = (Math.random() - 0.5) * 26;
      p.y = 0.4 + Math.random() * 4.4;
      p.sink = 0;
    }
    if (util > 1 && running && !paused) p.sink += dt * (util - 1) * 9;
    dummy.position.set(p.x, p.y - p.sink, p.z);
    dummy.scale.setScalar(i < active ? 1 : 0);
    dummy.scale.z = i < active ? 0.5 + flow * 0.9 : 0;
    dummy.updateMatrix();
    packets.setMatrixAt(i, dummy.matrix);
  }
  packets.instanceMatrix.needsUpdate = true;

  core.rotation.z += dt * 0.15;
  core.material.opacity = 0.3 + Math.min(util, 1.4) * 0.35;

  nodes.forEach((n) => {
    if (n.userData.age < 1) {
      n.userData.age = Math.min(1, n.userData.age + dt * 4);
      const e = 1 - Math.pow(1 - n.userData.age, 3);
      n.scale.setScalar(e);
      n.position.y = SLOTS[n.userData.slot].y + (1 - e) * 1.6;
    }
    n.rotation.y += dt * 0.25;
  });

  placeCamera();
  camera.position.y += Math.sin(clock * 0.35) * 0.35;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  const w = stage.clientWidth || innerWidth;
  const h = stage.clientHeight || innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

resize();
placeCamera();
reset();
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('selftest')) G.selfCheck();
