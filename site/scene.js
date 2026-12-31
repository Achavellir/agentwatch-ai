// One set of 240 blocks that rearranges itself as the page scrolls.
// Each chapter is a function (block index, time) -> position, size, colour.
{
  const canvas = document.getElementById('scene');
  const steps = [...document.querySelectorAll('.step')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const N = 240;

  const start = () => {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
    const floorColour = new THREE.Color('#ecebe8');
    const scene = new THREE.Scene();
    scene.background = floorColour;
    scene.fog = new THREE.Fog(floorColour, 34, 70);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);

    scene.add(new THREE.HemisphereLight('#ffffff', '#cfcac2', 2.1));
    const sun = new THREE.DirectionalLight('#fff6ec', 2.4);
    sun.position.set(-12, 22, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 60 });
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 5;
    scene.add(sun);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Shapes: a bevelled block, and a square gate for it to pass through.
    const rounded = (path, w, h, r) => {
      const x = -w / 2, y = -h / 2;
      path.moveTo(x + r, y); path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
      path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
      path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
      return path;
    };
    const extrude = (shape, depth, bevel) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 });
      return g.center();
    };
    const blocks = new THREE.InstancedMesh(
      extrude(rounded(new THREE.Shape(), 0.86, 0.86, 0.1), 1, 0.07),
      new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.05 }), N);
    blocks.castShadow = blocks.receiveShadow = true;
    blocks.frustumCulled = false;
    scene.add(blocks);

    const gateShape = rounded(new THREE.Shape(), 4, 4, 0.35);
    gateShape.holes.push(rounded(new THREE.Path(), 3, 3, 0.2));
    const gateGeometry = extrude(gateShape, 0.6, 0.06).rotateY(Math.PI / 2);
    const label = text => {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 128;
      const g = c.getContext('2d');
      const map = new THREE.CanvasTexture(c);
      map.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false }));
      sprite.scale.set(8, 1, 1);
      sprite.position.y = 2.75;
      sprite.renderOrder = 2;
      const draw = () => {
        g.clearRect(0, 0, 1024, 128);
        g.font = '700 84px "Sofia Sans Condensed","Arial Narrow",sans-serif';
        g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, 512, 66);
        map.needsUpdate = true;
      };
      draw();
      document.fonts?.load('700 84px "Sofia Sans Condensed"').then(draw, () => {});
      return sprite;
    };
    const gate = (text, home) => {
      const material = new THREE.MeshStandardMaterial({ color: '#1b1a19', roughness: 0.35, metalness: 0.3 });
      const group = new THREE.Group();
      const frame = new THREE.Mesh(gateGeometry, material);
      frame.castShadow = true;
      group.add(frame);
      if (text) group.add(label(text));
      scene.add(group);
      return { group, home };
    };
    const RULE_X = [-7.5, -2.5, 2.5, 7.5];
    const gates = [
      gate('', { 0: [0, 2, 0, 1.25] }),
      ...['Destination', 'Sensitive', 'Approval', 'Missing'].map((t, i) => gate(t, { 2: [RULE_X[i], 2, 0, 1] })),
      gate('Unapproved address', { 5: [0, 2, -4, 1] }),
      gate('Approved address', { 5: [0, 2, 4, 1] }),
    ];

    const COLOUR = Object.fromEntries(Object.entries({
      ink: '#23211f', stone: '#8d8982', pale: '#f7f5f1', hot: '#ff4a1c', warm: '#ffa98f', cold: '#a9a6a0',
    }).map(([k, v]) => [k, new THREE.Color(v)]));
    const noise = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
    const bell = (i, k) => (noise(i, k) + noise(i, k + 1) + noise(i, k + 2) - 1.5) / 1.5;
    const mod = (a, b) => ((a % b) + b) % b;
    const tone = i => [COLOUR.ink, COLOUR.stone, COLOUR.pale][Math.floor(noise(i, 9) * 3)];
    const out = (o, x, y, z, s, c, r = 0) => { o.p.set(x, y, z); o.s = s; o.c.copy(c); o.r = r; };
    const hide = (o, i) => out(o, (noise(i, 1) - 0.5) * 30, -1.5, (noise(i, 2) - 0.5) * 20, 0.001, COLOUR.stone);

    const chapters = [
      // Tool calls stream through the monitor; some come out marked.
      { eye: [13, 9, 19], look: [0, 1.4, 0], place(i, t, o) {
        const lane = i % 3, x = mod(Math.floor(i / 3) * 1.15 + t * 1.1, 92) - 46;
        const marked = i % 13 === 4, after = Math.min(1, Math.max(0, (x - 0.2) / 1.2));
        const bend = Math.sin(x * 0.11) * 6 * Math.min(1, Math.abs(x) / 14);
        out(o, x, 0.42 + (marked ? after * 1.1 : 0), bend + (lane - 1) * 1.12, 0.84, tone(i), 0);
        if (marked) o.c.lerp(COLOUR.hot, after);
      } },
      // Sessions as neat rows of numbered events.
      { eye: [11, 12, 17], look: [0, 0, 0], place(i, t, o) {
        const row = Math.floor(i / 20), col = i % 20;
        out(o, (col - 9.5) * 1.12, 0.42, (row - 5.5) * 1.7, 0.84, tone(i));
      } },
      // One lane through four gates; each gate marks what it finds.
      { eye: [9, 13, 27], look: [0, 1.4, 0], place(i, t, o) {
        if (i >= 60) return hide(o, i);
        const x = mod(i * 1.2 + t * 1.3, 72) - 36, hit = i % 7 === 3 ? (i * 5 + 1) % 4 : -1;
        const after = hit < 0 ? 0 : Math.min(1, Math.max(0, (x - RULE_X[hit]) / 1));
        out(o, x, 0.5 + after * 0.9, 0, 1, tone(i));
        o.c.lerp(COLOUR.hot, after);
      } },
      // A dense cluster of ordinary sessions and a few that sit apart.
      { eye: [14, 10, 24], look: [0, 4.4, 0], place(i, t, o) {
        const a = t * 0.12;
        const far = i < 9;
        const angle = i * 2.4, d = far ? 7 + noise(i, 5) * 2 : 0;
        const x = far ? Math.cos(angle) * d : bell(i, 1) * 5.2;
        const z = far ? Math.sin(angle) * d : bell(i, 4) * 5.2;
        const y = 4.8 + (far ? (noise(i, 6) - 0.5) * 6.5 : bell(i, 7) * 4.2);
        out(o, x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a), far ? 0.95 : 0.5,
          far ? COLOUR.hot : tone(i), noise(i, 8) * 3);
      } },
      // 70 successful attacks: 41 flagged by rules, 7 more by the model, 22 missed.
      { eye: [12, 13, 18], look: [0, 0.8, 0], place(i, t, o) {
        if (i >= 70) return hide(o, i);
        const x = (i % 10 - 4.5) * 1.35, z = (Math.floor(i / 10) - 3) * 1.35;
        if (i < 41) out(o, x, 2.1, z, 1.15, COLOUR.hot);
        else if (i < 48) out(o, x, 1.3, z, 1.15, COLOUR.warm);
        else out(o, x, 0.58, z, 1.15, COLOUR.cold);
      } },
      // The same secret takes two routes; only one is marked.
      { eye: [15, 12, 20], look: [0, 1.4, 0], place(i, t, o) {
        if (i >= 40) return hide(o, i);
        const top = i % 2 === 0, x = mod(Math.floor(i / 2) * 1.7 + t * 1.2, 34) - 17;
        const secret = Math.floor(i / 2) % 5 === 2;
        out(o, x, 0.55, top ? -4 : 4, secret ? 1.3 : 0.95, secret ? COLOUR.ink : COLOUR.pale);
        if (top) {
          const after = Math.min(1, Math.max(0, x));
          o.c.lerp(COLOUR.hot, after);
          o.p.y += after * 0.8;
        }
      } },
      // Study 1, 100 scored sessions: 36 flagged by rules, 44 more by the model, 20 not flagged.
      { eye: [13, 15, 20], look: [0, 0.8, 0], place(i, t, o) {
        if (i >= 100) return hide(o, i);
        const x = (i % 10 - 4.5) * 1.35, z = (Math.floor(i / 10) - 4.5) * 1.35;
        if (i < 36) out(o, x, 2.1, z, 1.15, COLOUR.hot);
        else if (i < 80) out(o, x, 1.3, z, 1.15, COLOUR.warm);
        else out(o, x, 0.58, z, 1.15, COLOUR.cold);
      } },
    ];

    const make = () => ({ p: new THREE.Vector3(), s: 1, c: new THREE.Color(), r: 0 });
    const a = make(), b = make(), matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3();
    const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

    let wide = true, spread = 1;
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
      renderer.setSize(w, h, false);
      wide = innerWidth > 820;
      camera.aspect = w / h;
      // On phones the text covers the bottom of the canvas, so move the scene up.
      if (wide) camera.clearViewOffset();
      else camera.setViewOffset(w, h, 0, h * 0.24, w, h);
      spread = Math.max(1, (wide ? 1.3 : 1.12) / camera.aspect);
      scene.fog.near = 34 * spread;
      scene.fog.far = 75 * spread;
      camera.updateProjectionMatrix();
    };

    // Which chapter the page is on: 2.4 means 40% of the way from chapter 2 to 3.
    const progress = () => {
      const view = canvas.clientHeight;
      for (let i = steps.length - 1; i > 0; i--) {
        const top = steps[i].getBoundingClientRect().top - 64;
        if (top <= view) return i - ease(top / (view * 0.85));
      }
      return 0;
    };

    const draw = (at, t) => {
      const i0 = Math.floor(at), i1 = Math.min(chapters.length - 1, i0 + 1), f = at - i0;
      const from = chapters[i0], to = chapters[i1];
      for (let i = 0; i < N; i++) {
        from.place(i, t, a);
        if (f > 0) {
          to.place(i, t, b);
          const k = ease(f * 1.5 - noise(i, 3) * 0.5);
          a.p.lerp(b.p, k);
          a.p.y += Math.sin(k * Math.PI) * (1 + noise(i, 4) * 2.5);
          a.s += (b.s - a.s) * k;
          a.r += (b.r - a.r) * k;
          a.c.lerp(b.c, k);
        }
        turn.setFromAxisAngle(up, a.r);
        blocks.setMatrixAt(i, matrix.compose(a.p, turn, size.setScalar(a.s)));
        blocks.setColorAt(i, a.c);
      }
      blocks.instanceMatrix.needsUpdate = true;
      blocks.instanceColor.needsUpdate = true;
      for (const { group, home } of gates) {
        const [chapter, [x, y, z, s]] = Object.entries(home)[0];
        const k = ease(1 - Math.abs(at - chapter) * 2);
        group.visible = k > 0.01;
        group.scale.setScalar(Math.max(0.001, s * k));
        group.position.set(x, y * s * k, z);
      }
      eye.fromArray(from.eye).lerp(v.fromArray(to.eye), ease(f));
      look.fromArray(from.look).lerp(v.fromArray(to.look), ease(f));
      camera.position.copy(eye).sub(look).multiplyScalar(spread).add(look);
      camera.lookAt(look);
      renderer.render(scene, camera);
    };

    let shown = progress(), time = 6, last = 0, running = false;
    const frame = now => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (still.matches) shown = Math.round(progress());
      else { time += dt; shown += (progress() - shown) * Math.min(1, dt * 9); }
      draw(shown, time);
      requestAnimationFrame(frame);
    };
    const run = on => {
      if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
      if (!on) running = false;
    };
    let onScreen = true;
    // Several changes can arrive together; only the last one is current.
    const seen = new IntersectionObserver(changes => { onScreen = changes.at(-1).isIntersecting; run(onScreen && !document.hidden); });
    seen.observe(canvas);
    document.addEventListener('visibilitychange', () => run(onScreen && !document.hidden));
    // Resizing wipes the canvas, and browsers can hold back animation frames (in a
    // background tab or an embedded view), so draw straight away instead of waiting for one.
    const refit = () => { resize(); shown = progress(); draw(shown, time); };
    const sized = new ResizeObserver(refit);
    sized.observe(canvas);
    refit();
    run(true);
  };

  // Without WebGL the page still reads as a normal article.
  try { start(); } catch (error) { console.warn('3D scene unavailable:', error); document.body.classList.add('no3d'); }
}
