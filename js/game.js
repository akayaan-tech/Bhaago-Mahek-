/* ================= MAHEK RUN — Main Game =================
   Three.js scene, sunset city environment, game loop & state machine.
   ================================================================ */
(function () {
  'use strict';

  const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  const mat = (color, opts) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0 }, opts || {}));

  /* ================= Renderer / Scene ================= */
  const container = document.getElementById('game-container');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  function skyTexture() {
    const c = document.createElement('canvas'); c.width = 2; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#2b1a4d'); grad.addColorStop(0.45, '#8a3b6b');
    grad.addColorStop(0.75, '#e86a4a'); grad.addColorStop(1, '#ffb347');
    g.fillStyle = grad; g.fillRect(0, 0, 2, 512);
    return new THREE.CanvasTexture(c);
  }
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xe86a4a, 34, 120);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 2.1, 7.4);

  /* ================= Lights ================= */
  scene.add(new THREE.HemisphereLight(0xffe3c0, 0x7a4a30, 0.85));
  const sunLight = new THREE.DirectionalLight(0xffd9a8, 1.15);
  sunLight.position.set(8, 14, 6);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.left = -16; sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16; sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 45;
  sunLight.shadow.bias = -0.0006;
  sunLight.target.position.set(0, 0, -6);
  scene.add(sunLight); scene.add(sunLight.target);

  /* ================= Environment ================= */
  function roadTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#3a3d42'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1200; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    g.fillStyle = '#e8e4da';
    g.fillRect(6, 0, 5, 256); g.fillRect(245, 0, 5, 256);      // edge lines
    g.fillRect(94, 88, 6, 80); g.fillRect(156, 88, 6, 80);     // lane dashes
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 30);
    return t;
  }
  function buildingTexture(base) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, 240, 128, 16);
    for (let r = 0; r < 9; r++) for (let col = 0; col < 5; col++) {
      g.fillStyle = Math.random() < 0.45 ? '#ffe6a3' : '#39404d';
      g.fillRect(10 + col * 24, 14 + r * 26, 14, 16);
    }
    return new THREE.CanvasTexture(c);
  }

  const roadTex = roadTexture();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat(0xa9744f));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.06; ground.receiveShadow = true; scene.add(ground);

  const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 140),
    new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -55); road.receiveShadow = true; scene.add(road);

  [-1, 1].forEach((side) => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 140), mat(0xc9b8a6));
    walk.position.set(side * 5.8, 0.06, -55); walk.receiveShadow = true; scene.add(walk);
  });

  // Sun disc + glow
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }));
  sunDisc.position.set(0, 9, -135); scene.add(sunDisc);
  const sunGlow = new THREE.Mesh(new THREE.CircleGeometry(11, 32),
    new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.28, fog: false }));
  sunGlow.position.set(0, 9, -136); scene.add(sunGlow);

  // Buildings (pooled, recycled)
  const buildingMats = ['#e8b07d', '#d98e6a', '#c97b5a', '#f2c094', '#b5654d'].map(
    (c) => new THREE.MeshStandardMaterial({ map: buildingTexture(c), roughness: 0.9 }));
  const buildingGeo = new THREE.BoxGeometry(1, 1, 1); buildingGeo.translate(0, 0.5, 0);
  const buildings = [];
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 18; i++) {
      const b = new THREE.Mesh(buildingGeo, buildingMats[Math.floor(Math.random() * buildingMats.length)]);
      b.scale.set(4 + Math.random() * 2, 6 + Math.random() * 10, 4);
      b.position.set(side * (10.8 + Math.random() * 2.5), 0, -i * 8 - Math.random() * 4);
      scene.add(b); buildings.push(b);
    }
  });

  // Street lamps
  function makeLamp(side) {
    const g = new THREE.Group();
    const poleM = mat(0x4a4a52);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 3.6, 8), poleM);
    pole.position.y = 1.8; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.06), poleM);
    arm.position.set(-side * 0.4, 3.55, 0); g.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    bulb.position.set(-side * 0.8, 3.45, 0); g.add(bulb);
    g.position.x = side * 5.3;
    return g;
  }
  const lamps = [];
  [-1, 1].forEach((side) => { for (let i = 0; i < 8; i++) { const l = makeLamp(side); l.position.z = -i * 8; scene.add(l); lamps.push(l); } });

  // Trees
  function makeTree(side) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.3, 8), mat(0x6b4a2f));
    trunk.position.y = 0.65; g.add(trunk);
    const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), mat(0x4e8d4e)); f1.position.y = 1.7; g.add(f1);
    const f2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat(0x5da35a)); f2.position.set(0.25, 2.1, 0.1); g.add(f2);
    g.position.x = side * (6.3 + Math.random() * 0.8);
    return g;
  }
  const trees = [];
  [-1, 1].forEach((side) => { for (let i = 0; i < 8; i++) { const tr = makeTree(side); tr.position.z = -i * 9 - Math.random() * 3; scene.add(tr); trees.push(tr); } });

  // Clouds
  function makeCloud() {
    const g = new THREE.Group();
    const m = new THREE.MeshLambertMaterial({ color: 0xfff2e0, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1.4 - i * 0.25, 10, 8), m);
      s.scale.set(1.6, 0.55, 1); s.position.set(i * 1.6 - 1.6, i * 0.15, 0); g.add(s);
    }
    g.position.set((Math.random() - 0.5) * 36, 13 + Math.random() * 6, -Math.random() * 140);
    return g;
  }
  const clouds = [];
  for (let i = 0; i < 7; i++) { const cl = makeCloud(); scene.add(cl); clouds.push(cl); }

  function scrollWorld(dt, spd) {
    roadTex.offset.y += (spd * dt) / 4.67;
    buildings.forEach((b) => {
      b.position.z += spd * dt;
      if (b.position.z > 16) {
        b.position.z -= 144;
        b.scale.y = 6 + Math.random() * 10;
        b.material = buildingMats[Math.floor(Math.random() * buildingMats.length)];
      }
    });
    lamps.forEach((l) => { l.position.z += spd * dt; if (l.position.z > 14) l.position.z -= 64; });
    trees.forEach((tr) => { tr.position.z += spd * dt; if (tr.position.z > 14) tr.position.z -= 72; });
    clouds.forEach((cl) => { cl.position.z += (spd * 0.25 + 0.4) * dt; if (cl.position.z > 25) { cl.position.z -= 160; cl.position.x = (Math.random() - 0.5) * 36; } });
  }

  /* ================= Game State ================= */
  let state = 'menu';
  let distance = 0, coins = 0, bonus = 0, score = 0, speed = 0;
  let nextSpawnAt = 22, best = 0, hsPlayed = false, shake = 0, deathScroll = 0;
  try { best = parseInt(localStorage.getItem('mahekRunBest') || '0', 10) || 0; } catch (e) {}

  Player.build(scene);
  Obstacles.init(scene, {
    onHit() { gameOver(); },
    onCoin() { coins++; AudioSys.sfx.coin(); },
    onNearMiss() { bonus += 10; AudioSys.sfx.nearmiss(); }
  });

  function startGame() {
    AudioSys.init(); AudioSys.resume();
    Player.reset(); Obstacles.clearAll();
    distance = 0; coins = 0; bonus = 0; score = 0; speed = 9;
    nextSpawnAt = 22; hsPlayed = false; shake = 0;
    state = 'playing';
    UI.showHUD(); UI.updateHUD(0, 0);
    AudioSys.startMusic(); AudioSys.startCommentary();
  }
  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    AudioSys.pauseAll();
    UI.showPause();
  }
  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    AudioSys.resumeAll();
    UI.hidePause();
  }
  function toHome() {
    state = 'menu';
    Obstacles.clearAll(); Player.reset();
    AudioSys.stopMusic(); AudioSys.stopCommentary(); AudioSys.stopVoice();
    UI.showStart(best);
  }
  function gameOver() {
    if (state !== 'playing') return;
    state = 'gameover';
    deathScroll = speed;
    shake = 0.4;
    Player.die();
    AudioSys.sfx.collision();
    AudioSys.stopCommentary();
    AudioSys.stopMusic();
    AudioSys.playVoice('collision', true);
    const isNewBest = score > best;
    if (isNewBest) {
      best = score;
      try { localStorage.setItem('mahekRunBest', String(best)); } catch (e) {}
    }
    setTimeout(() => {
      UI.showGameOver(score, best, coins, isNewBest);
      AudioSys.sfx.gameover();
      setTimeout(() => AudioSys.playVoice('gameover'), 800);
    }, 1100);
  }

  function onAction(a) {
    if (state === 'playing') {
      if (a === 'left') Player.move(-1);
      else if (a === 'right') Player.move(1);
      else if (a === 'up') Player.jump();
      else if (a === 'down') Player.slide();
      else if (a === 'pause') pauseGame();
    } else if (state === 'menu' && a === 'confirm') startGame();
    else if (state === 'paused' && a === 'pause') resumeGame();
    else if (state === 'gameover' && a === 'confirm') startGame();
  }

  Controls.init(onAction);
  UI.init({
    onPlay: startGame,
    onPause: pauseGame,
    onResume: resumeGame,
    onRestart: startGame,
    onHome: toHome
  });
  UI.showStart(best);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') pauseGame();
  });

  /* ================= Main Loop ================= */
  const clock = new THREE.Clock();
  const camMenuPos = new THREE.Vector3(0, 2.1, 7.4), camMenuLook = new THREE.Vector3(0, 1.35, 0);
  const camPlayPos = new THREE.Vector3(0, 5.1, 8.8), camPlayLook = new THREE.Vector3(0, 1.5, -5);
  const camPos = camMenuPos.clone(), camLook = camMenuLook.clone();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (state === 'playing') {
      speed = Math.min(24, 9 + distance * 0.014);
      distance += speed * dt;
      score = Math.floor(distance) + coins * 50 + bonus;
      const diff = Math.min(1, distance / 1600);
      if (distance >= nextSpawnAt) {
        Obstacles.spawnPattern(diff);
        nextSpawnAt = distance + Math.max(10, 16 + Math.random() * 10 - diff * 6);
      }
      Obstacles.update(dt, speed, Player, t);
      Player.update(dt, speed, 'run', t);
      scrollWorld(dt, speed);
      if (!hsPlayed && best > 0 && score > best) {
        hsPlayed = true;
        AudioSys.playVoice('highscore', true);
        UI.toast('🎉 New Best Score!');
      }
      UI.updateHUD(score, coins);
    } else if (state === 'menu') {
      Player.update(dt, 0, 'idle', t);
      scrollWorld(dt, 3);
    } else if (state === 'gameover') {
      Player.update(dt, 0, 'fall', t);
      deathScroll = Math.max(0, deathScroll - 20 * dt);
      scrollWorld(dt, deathScroll);
    }

    // Camera rig
    const targetPos = state === 'menu' ? camMenuPos : camPlayPos;
    const targetLook = state === 'menu' ? camMenuLook : camPlayLook;
    const px = state === 'menu' ? Math.sin(t * 0.3) * 0.5 : Player.getX() * 0.45;
    camPos.x = damp(camPos.x, targetPos.x + px, 3, dt);
    camPos.y = damp(camPos.y, targetPos.y, 3, dt);
    camPos.z = damp(camPos.z, targetPos.z, 3, dt);
    camLook.x = damp(camLook.x, targetLook.x + (state === 'menu' ? 0 : Player.getX() * 0.7), 3, dt);
    camLook.y = damp(camLook.y, targetLook.y, 3, dt);
    camLook.z = damp(camLook.z, targetLook.z, 3, dt);
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 1.2);
    }
    camera.lookAt(camLook);

    renderer.render(scene, camera);
  }
  animate();
})();
