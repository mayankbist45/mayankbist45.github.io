// Ambient 3D behind the hero. Decorative only: no interaction, no game.
// three.js is imported on demand so it never blocks the page.
const host = document.getElementById('scene3d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const force = new URLSearchParams(location.search).has('scene');

if (host && (force || !reduceMotion)) {
  import('./vendor/three.module.min.js')
    .then((THREE) => init(THREE))
    .catch(() => {
      /* no modules (file://) or no network: the hero keeps its CSS gradient */
    });
}

function init(THREE) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearAlpha(0);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  camera.position.set(0, 3.2, 16);

  const sand = 0xd9a86a;

  // Depth: a receding wireframe floor.
  const floor = new THREE.GridHelper(160, 80, sand, sand);
  floor.material.transparent = true;
  floor.material.opacity = 0.1;
  floor.position.y = -4.2;
  scene.add(floor);

  // A slow drift of points, the only thing that really moves.
  const COUNT = innerWidth < 760 ? 600 : 1400;
  const positions = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 46;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 22;
    positions[i * 3 + 2] = -60 + Math.random() * 70;
    speeds[i] = 0.6 + Math.random() * 1.9;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: sand,
      size: 0.09,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
  );
  scene.add(dust);

  // One faint horizon ring, so the void has an anchor.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(9, 0.02, 3, 90),
    new THREE.MeshBasicMaterial({ color: sand, transparent: true, opacity: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, -3.4, -12);
  scene.add(ring);

  let mx = 0;
  let my = 0;
  let scroll = 0;
  addEventListener('pointermove', (e) => {
    mx = e.clientX / innerWidth - 0.5;
    my = e.clientY / innerHeight - 0.5;
  }, { passive: true });
  addEventListener('scroll', () => {
    scroll = Math.min(scrollY, innerHeight);
  }, { passive: true });

  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let raf;
  let t = 0;
  let last = 0;

  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    t += dt;

    // Points drift toward the viewer, then recycle.
    const p = geo.attributes.position;
    const arr = p.array;
    for (let i = 0; i < COUNT; i++) {
      arr[i * 3 + 2] += speeds[i] * dt * 2;
      if (arr[i * 3 + 2] > 18) {
        arr[i * 3 + 2] = -60;
        arr[i * 3] = (Math.random() - 0.5) * 46;
        arr[i * 3 + 1] = (Math.random() - 0.5) * 22;
      }
    }
    p.needsUpdate = true;

    floor.position.z = (t * 0.35) % 2;

    // Mouse parallax plus a gentle drift down as you scroll away.
    camera.position.x += (mx * 3 - camera.position.x) * 0.03;
    camera.position.y += (3.2 - my * 1.4 - scroll * 0.004 - camera.position.y) * 0.04;
    camera.position.z = 16 + Math.sin(t * 0.12) * 0.6;
    camera.lookAt(0, -1.4, -14);

    ring.material.opacity = 0.18 + Math.sin(t * 0.5) * 0.08;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = null;
    } else if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  });
  // Fade in once there is something to see.
  host.classList.add('ready');
  raf = requestAnimationFrame(frame);
}
