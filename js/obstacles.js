/* ================= MAHEK RUN — Obstacles, Coins & Spawning =================
   Funny obstacles: pigeons, puddles, cardboard boxes, road barriers,
   overhead barriers (slide!), rolling beach balls. Plus collectible coins.
   Patterns are randomized but always leave a survivable path.
   ======================================================================== */
const Obstacles = (() => {
  const LANES = [-2.2, 0, 2.2];
  let scene = null, events = {};
  const active = [];
  const pools = {};
  let nearMissCooldown = 0;

  const mat = (color, opts) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.8, metalness: 0 }, opts || {}));

  /* ---------- Canvas textures ---------- */
  function cardboardTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#b98a4e'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 300; i++) g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    g.fillStyle = '#d9c9a8'; g.fillRect(60, 0, 8, 128); g.fillRect(0, 60, 128, 8);
    return new THREE.CanvasTexture(c);
  }
  function stripeTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#f5f0e6'; g.fillRect(0, 0, 128, 32);
    g.fillStyle = '#ff6a2a';
    for (let i = -2; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 24, 32); g.lineTo(i * 24 + 12, 0); g.lineTo(i * 24 + 24, 0); g.lineTo(i * 24 + 12, 32);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping;
    return t;
  }
  function ballTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const cols = ['#ff5a5a', '#ffd23f', '#4ecdc4', '#ff8fb2', '#7bc96f', '#5a8cff'];
    for (let i = 0; i < 6; i++) { g.fillStyle = cols[i]; g.fillRect(i * 256 / 6, 0, 256 / 6, 128); }
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 10); g.fillRect(0, 118, 256, 10);
    return new THREE.CanvasTexture(c);
  }
  function puddleTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, '#8fd0ff'); grad.addColorStop(0.6, '#4a90d9'); grad.addColorStop(1, '#2f6db3');
    g.fillStyle = grad; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath(); g.ellipse(48, 44, 18, 8, -0.5, 0, Math.PI * 2); g.fill();
    return new THREE.CanvasTexture(c);
  }

  /* ---------- Obstacle factories ---------- */
  function makePigeon() {
    const g = new THREE.Group();
    const grey = mat(0x9aa0a8), dark = mat(0x6e747c);
    const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), grey);
    bodyM.scale.set(1, 0.9, 1.3); bodyM.position.y = 0.22; g.add(bodyM);
    const headG = new THREE.Group(); headG.position.set(0, 0.36, 0.16);
    headG.add(new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), dark));
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), mat(0xf2a03d));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0, 0.11); headG.add(beak);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), mat(0x111111));
      eye.position.set(s * 0.055, 0.03, 0.07); headG.add(eye);
    });
    g.add(headG);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.2), dark);
    tail.position.set(0, 0.28, -0.22); tail.rotation.x = -0.5; g.add(tail);
    [-1, 1].forEach((s) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), mat(0xf2a03d));
      foot.position.set(s * 0.06, 0.05, 0); g.add(foot);
    });
    g.userData.headG = headG;
    return g;
  }
  function makePuddle() {
    const m = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20),
      new THREE.MeshStandardMaterial({ map: puddleTex(), roughness: 0.15, metalness: 0.1 }));
    m.rotation.x = -Math.PI / 2; m.scale.set(1, 0.75, 1);
    const g = new THREE.Group(); g.add(m); g.position.y = 0.02;
    return g;
  }
  function makeBox() {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.85),
      new THREE.MeshStandardMaterial({ map: cardboardTex(), roughness: 0.9 }));
    m.position.y = 0.425;
    const g = new THREE.Group(); g.add(m);
    return g;
  }
  function makeBarrier() {
    const g = new THREE.Group();
    const postM = mat(0x55565e);
    [-0.75, 0.75].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.9, 0.08), postM);
      post.position.set(px, 0.45, 0); g.add(post);
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.08),
      new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.7 }));
    board.position.y = 0.65; g.add(board);
    return g;
  }
  function makeOverhead() {
    const g = new THREE.Group();
    const postM = mat(0x55565e);
    [-1.0, 1.0].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.9, 0.09), postM);
      post.position.set(px, 0.95, 0); g.add(post);
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.1),
      new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.7 }));
    board.position.y = 1.45; g.add(board);
    return g;
  }
  function makeBall() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12),
      new THREE.MeshStandardMaterial({ map: ballTex(), roughness: 0.4 }));
    m.position.y = 0.42;
    const g = new THREE.Group(); g.add(m);
    return g;
  }
  function makeCoin() {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.07, 18),
      mat(0xffc93c, { metalness: 0.65, roughness: 0.25, emissive: 0x553a00 }));
    m.rotation.x = Math.PI / 2; g.add(m);
    return g;
  }
  const MAKERS = { pigeon: makePigeon, puddle: makePuddle, box: makeBox, barrier: makeBarrier, overhead: makeOverhead, ball: makeBall, coin: makeCoin };

  /* ---------- Pooling ---------- */
  function obtain(type) {
    let g = pools[type] && pools[type].pop();
    if (!g) {
      g = MAKERS[type]();
      g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    }
    scene.add(g);
    return g;
  }
  function release(o) {
    scene.remove(o.group);
    (pools[o.type] = pools[o.type] || []).push(o.group);
  }

  /* ---------- Spawning ---------- */
  function spawn(type, lane, z, opts) {
    const g = obtain(type);
    const o = Object.assign(
      { type, group: g, lane, x: LANES[lane], z, y: 0, passed: false, phase: Math.random() * 10, vx: 0 },
      opts || {}
    );
    g.position.set(o.x, o.y, z);
    g.rotation.set(0, 0, 0);
    if (o.type === 'box') g.rotation.y = (Math.random() - 0.5) * 0.4;
    active.push(o);
    return o;
  }
  function coinLine(lane, count, zStart, y) {
    for (let i = 0; i < count; i++) spawn('coin', lane, zStart - i * 1.7, { y: y || 0.95 });
  }
  function coinArc(lane, zStart) {
    const hs = [0.95, 1.5, 1.95, 1.5, 0.95];
    for (let i = 0; i < hs.length; i++) spawn('coin', lane, zStart - i * 1.5, { y: hs[i] });
  }
  function spawnPattern(diff) {
    const z = -75;
    const r = Math.random();
    const lane = Math.floor(Math.random() * 3);
    const jumpables = ['pigeon', 'box', 'barrier', 'puddle'];
    const pick = () => jumpables[Math.floor(Math.random() * jumpables.length)];

    if (r < 0.30) {
      spawn(pick(), lane, z);
      if (Math.random() < 0.5) coinLine((lane + 1) % 3, 4, z + 2);
    } else if (r < 0.48) {
      const free = Math.floor(Math.random() * 3);
      for (let l = 0; l < 3; l++) if (l !== free) spawn(pick(), l, z + (Math.random() * 2 - 1));
      if (Math.random() < 0.6) coinLine(free, 5, z + 3);
    } else if (r < 0.62) {
      coinLine(lane, 6, z);
    } else if (r < 0.78) {
      const type = ['pigeon', 'box', 'barrier'][Math.floor(Math.random() * 3)];
      spawn(type, lane, z);
      coinArc(lane, z + 1);
    } else if (r < 0.90) {
      spawn('overhead', lane, z);
      coinLine(lane, 4, z + 2, 0.55);
    } else {
      spawn('ball', lane, z, { vx: (Math.random() < 0.5 ? -1 : 1) * (1.0 + diff * 1.2) });
    }
  }

  /* ---------- Update: movement, animation, collision ---------- */
  function update(dt, speed, player, t) {
    nearMissCooldown -= dt;
    const px = player.getX(), py = player.getY(), sliding = player.isSliding();

    for (let i = active.length - 1; i >= 0; i--) {
      const o = active[i];
      const prevZ = o.z;
      o.z += speed * dt;
      const g = o.group;

      if (o.type === 'pigeon') {
        g.userData.headG.rotation.x = 0.35 + Math.sin(t * 7 + o.phase) * 0.4; // pecking
        g.position.y = Math.abs(Math.sin(t * 2.5 + o.phase)) * 0.04;           // little hops
      } else if (o.type === 'coin') {
        g.rotation.y += dt * 4;
      } else if (o.type === 'ball') {
        o.x += o.vx * dt;
        if (o.x > 3.3) { o.x = 3.3; o.vx *= -1; }
        if (o.x < -3.3) { o.x = -3.3; o.vx *= -1; }
        g.rotation.x += (speed * dt) / 0.42;
        g.position.x = o.x;
      }
      g.position.z = o.z;

      if (o.z > 14) { release(o); active.splice(i, 1); continue; }

      if (o.type === 'coin') {
        if (Math.abs(o.z) < 0.8 && Math.abs(o.x - px) < 0.8 && Math.abs((o.y || 0.95) - (py + 0.95)) < 1.05) {
          events.onCoin(); release(o); active.splice(i, 1); continue;
        }
      } else {
        if (Math.abs(o.z) < 0.65 && Math.abs(o.x - px) < 0.8) {
          let hit = false;
          if (o.type === 'overhead') hit = !sliding;
          else if (o.type === 'puddle') hit = py < 0.12;
          else if (o.type === 'pigeon') hit = py < 0.28;
          else if (o.type === 'ball') hit = py < 0.38;
          else hit = py < 0.62; // box, barrier
          if (hit) { events.onHit(); return; }
        }
        if (!o.passed && prevZ < 0.8 && o.z >= 0.8) {
          o.passed = true;
          const close = Math.abs(o.x - px) < 1.7 || py > 0.3 || sliding;
          if (close && nearMissCooldown <= 0) { nearMissCooldown = 1.4; events.onNearMiss(); }
        }
      }
    }
  }

  function clearAll() {
    for (let i = active.length - 1; i >= 0; i--) release(active[i]);
    active.length = 0;
  }
  function init(sc, ev) { scene = sc; events = ev; }

  return { init, spawnPattern, update, clearAll };
})();
