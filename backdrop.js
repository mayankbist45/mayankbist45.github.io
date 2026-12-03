// Full-page ambient backdrop. Decorative: no interaction beyond pointer parallax.
// three.js is imported on demand so it never blocks first paint.
const host = document.getElementById('scene3d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const force = new URLSearchParams(location.search).has('scene');

if (host && (force || !reduceMotion)) {
  import('./vendor/three.module.min.js')
    .then((THREE) => init(THREE))
    .catch(() => {
      /* no modules (file://) or no network: the page keeps its flat background */
    });
}

function init(THREE) {
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.2 : 1.5));
  renderer.setClearAlpha(0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 400);
  camera.position.set(0, 6, 34);

  const SAND = new THREE.Color(0xd9a86a);
  const vec = new THREE.Vector3();
  const hit = new THREE.Vector3();

  // ---- the floor the field sits above ----
  const floor = new THREE.GridHelper(260, 104, 0x3a3a30, 0x22221c);
  floor.material.transparent = true;
  floor.material.opacity = 0.13;
  floor.position.y = -14;
  scene.add(floor);

  // ---- one point field, brighter and denser toward the top ----
  const COUNT = small ? 480 : 1100;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const baseX = new Float32Array(COUNT);
  const baseY = new Float32Array(COUNT);
  const speed = new Float32Array(COUNT);
  const pushX = new Float32Array(COUNT);
  const pushY = new Float32Array(COUNT);

  const spawn = (i) => {
    baseX[i] = (Math.random() - 0.5) * 62;
    baseY[i] = -14 + Math.random() * 38;
    pos[i * 3 + 2] = -92 + Math.random() * 112;
    speed[i] = 1.4 + Math.random() * 4.6;
    // light falls off downward, which also thins the field out low on the page
    const h = (baseY[i] + 14) / 38;
    const b = 0.34 + Math.pow(h, 1.5) * 0.62 + Math.random() * 0.1;
    col[i * 3] = SAND.r * b;
    col[i * 3 + 1] = SAND.g * b;
    col[i * 3 + 2] = SAND.b * b;
  };
  for (let i = 0; i < COUNT; i++) spawn(i);

  // soft disc sprite, so near points fade instead of showing as hard squares
  const disc = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.32, 'rgba(255,255,255,0.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const field = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.5,
      map: disc,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  field.frustumCulled = false;
  scene.add(field);

  // ---- pointer ----
  let px = 0;
  let py = 0;
  let hasPointer = false;
  addEventListener('pointermove', (e) => {
    px = (e.clientX / innerWidth) * 2 - 1;
    py = -((e.clientY / innerHeight) * 2 - 1);
    hasPointer = true;
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    px = (e.clientX / innerWidth) * 2 - 1;
    py = -((e.clientY / innerHeight) * 2 - 1);
    hasPointer = true;
  });
  document.addEventListener('pointerleave', () => { hasPointer = false; });

  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }

  const REPEL = 9;      // world radius around the cursor
  let raf;
  let last = 0;
  let lastDraw = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (small && now - lastDraw < 33) return; // 30fps ceiling on phones
    lastDraw = now;

    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;

    // scroll: the camera drifts through the same volume as the page advances
    const travel = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const progress = Math.min(1, scrollY / travel);
    const swayX = hasPointer ? px * 3.2 : Math.sin(now * 0.00012) * 1.2;
    const swayY = hasPointer ? py * 2.2 : Math.cos(now * 0.0001) * 0.8;

    camera.position.x += (swayX - camera.position.x) * 0.04;
    camera.position.y += (6 - progress * 9 + swayY - camera.position.y) * 0.04;
    camera.position.z = 34 + progress * 30;
    camera.lookAt(0, 3 - progress * 7, -12);

    // cursor position projected onto the plane the field sits on
    if (hasPointer) {
      vec.set(px, py, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = -camera.position.z / vec.z;
      hit.copy(camera.position).addScaledVector(vec, Math.abs(t));
    } else {
      hit.set(9999, 9999, 0);
    }

    const p = geo.attributes.position.array;
    for (let i = 0; i < COUNT; i++) {
      // drift toward the viewer
      p[i * 3 + 2] += speed[i] * dt * 2.6;
      if (p[i * 3 + 2] > 8) {
        spawn(i);
        p[i * 3 + 2] = -92;
      }

      // push away from the cursor, then ease back
      const dx = baseX[i] + pushX[i] - hit.x;
      const dy = baseY[i] + pushY[i] - hit.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < REPEL * REPEL) {
        const d = Math.sqrt(d2) || 0.001;
        const f = (1 - d / REPEL) * 0.55;
        pushX[i] += (dx / d) * f;
        pushY[i] += (dy / d) * f;
      }
      pushX[i] *= 0.94;
      pushY[i] *= 0.94;

      p[i * 3] = baseX[i] + pushX[i];
      p[i * 3 + 1] = baseY[i] + pushY[i];
    }
    geo.attributes.position.needsUpdate = true;

    floor.position.z = (now * 0.012) % 2.5;

    renderer.render(scene, camera);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = null;
    } else if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  });

  resize();
  addEventListener('resize', resize);
  camera.lookAt(0, 3, -12);
  host.classList.add('ready');
  raf = requestAnimationFrame(frame);
}
