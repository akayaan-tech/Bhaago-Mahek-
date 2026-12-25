/* ================= MAHEK RUN — Player (Mahek 3D Character) =================
   Detailed stylized character built from Three.js geometry:
   face (eyes, lashes, brows, nose, lips, blush, earrings), long hair,
   brown cable-knit crop sweater, grey baggy jeans, white sneakers.
   Procedural run / jump / slide / fall / idle animations.
   ======================================================================== */
const Player = (() => {
  const LANES = [-2.2, 0, 2.2];
  let group, body, headG, hairBackG;
  let armL, armR, foreL, foreR, legL, legR, shinL, shinR, eyeL, eyeR;

  let lane = 1, x = 0, y = 0, vy = 0;
  let grounded = true, sliding = false, slideTimer = 0;
  let runPhase = 0, lastStep = 0, footAlt = false;
  let dead = false, deadTimer = 0;
  let blinkT = 2, blinkPhase = 0, squash = 0, idleT = 0;

  const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
  const mat = (color, opts) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0 }, opts || {}));

  /* ---------- Canvas textures ---------- */
  function knitTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#6e4a2f'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(0,0,0,0.20)'; g.lineWidth = 3;
    for (let i = -8; i < 16; i++) {
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 128, 256); g.stroke();
      g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 - 128, 256); g.stroke();
    }
    g.strokeStyle = 'rgba(255,220,180,0.10)'; g.lineWidth = 1.5;
    for (let i = -8; i < 16; i++) {
      g.beginPath(); g.moveTo(i * 32 + 4, 0); g.lineTo(i * 32 + 132, 256); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1);
    return tex;
  }

  /* ---------- Character build ---------- */
  function build(scene) {
    const skin = mat(0xeab98a);
    const hairM = mat(0x241611, { roughness: 0.6 });
    const sweaterM = new THREE.MeshStandardMaterial({ map: knitTexture(), roughness: 0.95 });
    const jeansM = mat(0x80868d, { roughness: 0.9 });
    const shoeM = mat(0xf5f5f5, { roughness: 0.5 });
    const soleM = mat(0x2e2e33, { roughness: 0.6 });
    const lipM = mat(0xa85f4e, { roughness: 0.5 });
    const darkM = mat(0x2a1a12, { roughness: 0.5 });
    const goldM = mat(0xffc93c, { metalness: 0.7, roughness: 0.3 });

    group = new THREE.Group();
    body = new THREE.Group();
    group.add(body);

    /* ----- Legs (baggy jeans + sneakers) ----- */
    function makeLeg(side) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.09, 0.88, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.40, 10), jeansM);
      thigh.position.y = -0.20; leg.add(thigh);
      const shin = new THREE.Group(); shin.position.y = -0.40; leg.add(shin);
      const shinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.36, 10), jeansM);
      shinMesh.position.y = -0.18; shin.add(shinMesh);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.03, 0.26), soleM);
      sole.position.set(0, -0.46, 0.03); shin.add(sole);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.065, 0.21), shoeM);
      upper.position.set(0, -0.425, 0.02); shin.add(upper);
      body.add(leg);
      return { leg, shin };
    }
    const L = makeLeg(-1), R = makeLeg(1);
    legL = L.leg; shinL = L.shin; legR = R.leg; shinR = R.shin;

    /* ----- Hips / midriff / sweater ----- */
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.175, 0.16, 14), jeansM);
    hips.position.y = 0.96; hips.scale.z = 0.8; body.add(hips);
    const midriff = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.09, 14), skin);
    midriff.position.y = 1.075; midriff.scale.z = 0.78; body.add(midriff);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.36, 14), sweaterM);
    torso.position.y = 1.30; torso.scale.z = 0.78; body.add(torso);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 10), skin);
    neck.position.y = 1.50; body.add(neck);

    /* ----- Arms (sweater sleeves + hands) ----- */
    function makeArm(side) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.205, 1.44, 0);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.27, 10), sweaterM);
      upper.position.y = -0.135; arm.add(upper);
      const fore = new THREE.Group(); fore.position.y = -0.27; arm.add(fore);
      const foreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.04, 0.25, 10), sweaterM);
      foreMesh.position.y = -0.125; fore.add(foreMesh);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), skin);
      hand.position.y = -0.27; fore.add(hand);
      body.add(arm);
      return { arm, fore };
    }
    const AL = makeArm(-1), AR = makeArm(1);
    armL = AL.arm; foreL = AL.fore; armR = AR.arm; foreR = AR.fore;

    /* ----- Head ----- */
    headG = new THREE.Group(); headG.position.y = 1.66; body.add(headG);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), skin);
    head.scale.set(1, 1.08, 0.97); headG.add(head);

    function makeEye(side) {
      const eye = new THREE.Group(); eye.position.set(side * 0.057, 0.015, 0.132);
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), mat(0xffffff, { roughness: 0.3 }));
      white.scale.set(1, 1.25, 0.6); eye.add(white);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), darkM);
      pupil.position.z = 0.012; eye.add(pupil);
      const lash = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.006), darkM);
      lash.position.set(side * 0.006, 0.024, 0.004); lash.rotation.z = side * 0.35; eye.add(lash);
      headG.add(eye);
      return eye;
    }
    eyeL = makeEye(-1); eyeR = makeEye(1);

    [-1, 1].forEach((side) => {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.008), darkM);
      brow.position.set(side * 0.057, 0.078, 0.138); brow.rotation.z = -side * 0.12; headG.add(brow);
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xe88a7a, roughness: 1, transparent: true, opacity: 0.55 }));
      blush.scale.set(1, 0.7, 0.4); blush.position.set(side * 0.088, -0.028, 0.112); headG.add(blush);
      const earring = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), goldM);
      earring.position.set(side * 0.152, -0.03, 0); headG.add(earring);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), skin);
    nose.position.set(0, -0.018, 0.148); headG.add(nose);
    const lipU = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), lipM);
    lipU.scale.set(1.4, 0.5, 0.5); lipU.position.set(0, -0.058, 0.136); headG.add(lipU);
    const lipL = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), lipM);
    lipL.scale.set(1.3, 0.55, 0.5); lipL.position.set(0, -0.072, 0.133); headG.add(lipL);

    /* ----- Hair (cap + fringe + long back panel + side strands) ----- */
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.168, 18, 12, 0, Math.PI * 2, 0, 2.1), hairM);
    cap.position.set(0, 0.015, -0.012); cap.scale.set(1.03, 1.06, 1.03); headG.add(cap);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.055, 0.035), hairM);
    fringe.position.set(0, 0.115, 0.125); fringe.rotation.x = -0.15; headG.add(fringe);
    [-1, 1].forEach((side) => {
      const strand = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.06), hairM);
      strand.position.set(side * 0.15, -0.20, 0.03); headG.add(strand);
    });
    hairBackG = new THREE.Group(); hairBackG.position.set(0, 1.60, -0.13); body.add(hairBackG);
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.66, 0.075), hairM);
    backPanel.position.y = -0.33; hairBackG.add(backPanel);

    group.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    scene.add(group);
  }

  /* ---------- Pose system ---------- */
  function setR(obj, x, y, z, dt) {
    obj.rotation.x = damp(obj.rotation.x, x, 14, dt);
    obj.rotation.y = damp(obj.rotation.y, y, 14, dt);
    obj.rotation.z = damp(obj.rotation.z, z, 14, dt);
  }
  function applyPose(p, dt) {
    setR(legL, p.legLx, 0, 0, dt); setR(legR, p.legRx, 0, 0, dt);
    setR(shinL, p.shinLx, 0, 0, dt); setR(shinR, p.shinRx, 0, 0, dt);
    setR(armL, p.armLx, 0, p.armLz || 0, dt); setR(armR, p.armRx, 0, p.armRz || 0, dt);
    setR(foreL, p.foreLx, 0, 0, dt); setR(foreR, p.foreRx, 0, 0, dt);
    body.position.y = damp(body.position.y, p.bodyY, 14, dt);
    setR(body, p.bodyRx, 0, p.bodyRz, dt);
    setR(headG, p.headRx, p.headRy, 0, dt);
    setR(hairBackG, p.hairRx, 0, 0, dt);
    body.scale.y = 1 - squash * 1.1;
  }

  /* ---------- Update ---------- */
  function update(dt, speed, mode, t) {
    const prevX = x;
    x = damp(x, LANES[lane], 10, dt);
    const latVel = (x - prevX) / Math.max(dt, 0.001);
    group.position.set(x, y, 0);

    if (!grounded) {
      vy -= 24 * dt; y += vy * dt;
      if (y <= 0) {
        y = 0; grounded = true; vy = 0; squash = 0.12;
        if (mode === 'run') AudioSys.sfx.land();
      }
    }
    if (sliding) { slideTimer -= dt; if (slideTimer <= 0) sliding = false; }
    if (squash > 0) squash -= dt;

    let p;
    if (dead) {
      deadTimer += dt;
      const flail = Math.sin(deadTimer * 18) * 0.5 * Math.exp(-deadTimer * 2);
      p = {
        legLx: -1.2, legRx: -0.9, shinLx: 0.4, shinRx: 0.6,
        armLx: -2.4 + flail, armRx: -2.0 - flail, foreLx: -0.4, foreRx: -0.4,
        bodyY: -0.15 + Math.abs(Math.sin(deadTimer * 8)) * 0.05 * Math.exp(-deadTimer * 3),
        bodyRx: -1.35, bodyRz: 0.15, headRx: 0.4, headRy: 0, hairRx: -0.6
      };
    } else if (mode === 'idle') {
      idleT += dt;
      p = {
        legLx: 0.06, legRx: -0.06, shinLx: 0.08, shinRx: 0.08,
        armLx: Math.sin(idleT * 1.4) * 0.06, armRx: -Math.sin(idleT * 1.4) * 0.06,
        foreLx: -0.15, foreRx: -0.15,
        bodyY: Math.sin(idleT * 2) * 0.012, bodyRx: 0.02, bodyRz: Math.sin(idleT * 0.7) * 0.02,
        headRx: Math.sin(idleT * 0.9) * 0.04, headRy: Math.sin(idleT * 0.45) * 0.35, hairRx: 0.02
      };
    } else if (!grounded) {
      p = {
        legLx: -0.75, legRx: -0.35, shinLx: 0.9, shinRx: 1.1,
        armLx: -2.6, armRx: -2.2, foreLx: -0.3, foreRx: -0.5,
        bodyY: 0, bodyRx: -0.06, bodyRz: -latVel * 0.05,
        headRx: 0.05, headRy: 0, hairRx: 0.35
      };
    } else if (sliding) {
      p = {
        legLx: -1.25, legRx: -1.15, shinLx: 0.15, shinRx: 0.25,
        armLx: 0.85, armRx: 0.95, foreLx: -0.2, foreRx: -0.2,
        bodyY: -0.38, bodyRx: -0.6, bodyRz: 0,
        headRx: 0.55, headRy: 0, hairRx: -0.5
      };
    } else {
      runPhase += dt * (6 + speed * 0.55);
      const stepIdx = Math.floor(runPhase / Math.PI);
      if (stepIdx !== lastStep) { lastStep = stepIdx; footAlt = !footAlt; AudioSys.sfx.footstep(footAlt); }
      const s = Math.sin(runPhase), c = Math.cos(runPhase);
      p = {
        legLx: s * 0.85, legRx: -s * 0.85,
        shinLx: Math.max(0, Math.sin(runPhase + 1.2)) * 1.15 + 0.1,
        shinRx: Math.max(0, Math.sin(runPhase + Math.PI + 1.2)) * 1.15 + 0.1,
        armLx: -s * 0.65, armRx: s * 0.65,
        foreLx: -0.6 - Math.max(0, -s) * 0.5, foreRx: -0.6 - Math.max(0, s) * 0.5,
        bodyY: Math.abs(c) * 0.055, bodyRx: 0.10, bodyRz: s * 0.05 - latVel * 0.06,
        headRx: -0.05, headRy: Math.sin(runPhase * 0.5) * 0.05,
        hairRx: 0.12 + Math.sin(runPhase) * 0.06 + speed * 0.004
      };
    }
    applyPose(p, dt);

    // Blinking
    blinkT -= dt;
    if (blinkT <= 0) { blinkPhase = 0.14; blinkT = 1.8 + Math.random() * 3; }
    let eyeSY = 1;
    if (blinkPhase > 0) { blinkPhase -= dt; eyeSY = blinkPhase > 0.07 ? 0.12 : 1; }
    eyeL.scale.y = eyeSY; eyeR.scale.y = eyeSY;
  }

  /* ---------- Actions ---------- */
  function move(dir) {
    if (dead) return;
    lane = Math.max(0, Math.min(2, lane + dir));
  }
  function jump() {
    if (dead) return;
    if (grounded) {
      grounded = false; vy = 8.6; sliding = false; squash = -0.08;
      AudioSys.sfx.jump();
      if (Math.random() < 0.3) AudioSys.playVoice('jump');
    }
  }
  function slide() {
    if (dead) return;
    if (!grounded) vy = -16; // slam down
    sliding = true; slideTimer = 0.75;
    AudioSys.sfx.slide();
  }
  function die() { dead = true; deadTimer = 0; }
  function reset() {
    lane = 1; x = 0; y = 0; vy = 0;
    grounded = true; sliding = false; dead = false; deadTimer = 0;
    runPhase = 0; squash = 0;
    group.position.set(0, 0, 0);
    body.position.y = 0; body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1);
    headG.rotation.set(0, 0, 0);
  }

  return {
    build, update, move, jump, slide, die, reset,
    getX: () => x, getY: () => y,
    isSliding: () => sliding, isGrounded: () => grounded
  };
})();
