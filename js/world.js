// The 3D study: renderer, light, camera and picking.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSky } from './sky.js';
import { buildPlace, buildDrift, buildItems } from './props.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Where the camera goes for each object: a direction to stand in and how far back.
const VIEWS = {
  'er-epr': { dir: [-0.333, 0.1, 1], dist: 7.2, lift: 0.62 }, // from the left, clear of the lamp
  'open-source': { dir: [0.34, 0.5, 1], dist: 2.6 },
  'answer-key-1': { dir: [-0.12, 1.25, 1], dist: 2.3 },
  'answer-key-2': { dir: [0.2, 1.3, 1], dist: 2.4 },
  about: { dir: [0.1, 0.5, 1], dist: 2.3 },
  artemis: { dir: [-0.3, 0.3, 1], dist: 3.3 },
  default: { dir: [0.2, 0.5, 1], dist: 2.7 },
};

async function fonts() {
  if (!document.fonts) return;
  const wanted = ['700 40px "Bricolage Grotesque"', '700 40px "Caveat"', '600 40px "Caveat"', '500 20px "IBM Plex Mono"', '400 20px "IBM Plex Mono"'];
  const timeout = new Promise((r) => setTimeout(r, 2500));
  await Promise.race([Promise.all(wanted.map((f) => document.fonts.load(f))), timeout]);
}

export async function createWorld(canvas, hooks = {}) {
  await fonts();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(ratio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.22;

  const FOV = 38;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 4000);
  const TARGET = new THREE.Vector3(0, 1.75, -0.6);
  const HOLE = new THREE.Vector3(12, -0.9, -175);

  const sky = createSky({ hole: HOLE, radius: 5.2, axis: new THREE.Vector3(-0.21, 1, 0.14) });
  scene.add(sky.mesh);

  const place = buildPlace();
  const drift = buildDrift();
  scene.add(place.group, drift.group);

  // Light. The disk lights the study from behind, the lamp from above.
  scene.add(new THREE.HemisphereLight(0x8496dc, 0x2a1d16, 0.6));
  const disk = new THREE.DirectionalLight(0xffa25a, 2.3);
  disk.position.copy(HOLE).sub(TARGET).normalize().multiplyScalar(26).add(TARGET).add(new THREE.Vector3(0, 6, 0));
  disk.target.position.copy(TARGET);
  disk.castShadow = true;
  disk.shadow.mapSize.set(2048, 2048);
  Object.assign(disk.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 2, far: 60 });
  disk.shadow.bias = -0.0005; disk.shadow.normalBias = 0.03;
  scene.add(disk, disk.target);

  const lamp = new THREE.SpotLight(0xffd4a0, 46, 11, 0.95, 0.75, 1.6);
  lamp.position.copy(place.bulbAt);
  lamp.target.position.set(-0.5, 1.57, -0.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.0008; lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target);

  const fill = new THREE.DirectionalLight(0xa9bbff, 0.75);
  fill.position.set(-5, 7, 10);
  scene.add(fill);
  const warm = new THREE.PointLight(0xffc27a, 9, 7, 1.8);
  warm.position.set(1.6, 3.4, 1.4);
  scene.add(warm);
  // A little of the disk's light, bounced up under the floor so the island has an underside.
  const under = new THREE.PointLight(0xff9a5c, 260, 30, 1.7);
  under.position.set(3.5, -5.5, -7);
  const front = new THREE.PointLight(0x7f95e6, 60, 22, 1.6);
  front.position.set(-2, -2.6, 8.5);
  scene.add(under, front);
  const screenGlow = new THREE.PointLight(0x86a8ff, 1.2, 2.2, 1.8);
  screenGlow.position.set(-1.1, 2.0, -0.4);
  scene.add(screenGlow);

  // The objects you can open.
  const items = new Map();
  const pickable = [];
  const ticking = [];
  for (const g of buildItems()) {
    scene.add(g);
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const ball = box.getBoundingSphere(new THREE.Sphere());
    items.set(g.userData.item, { group: g, center: ball.center.clone(), radius: ball.radius, top: box.max.y, grow: 1, base: g.userData.base || 1 });
    g.traverse((m) => { if (m.isMesh) { m.userData.item = g.userData.item; pickable.push(m); } });
    if (g.userData.tick) ticking.push(g.userData.tick);
  }

  // Two things in the room do something instead of opening a sheet:
  // the lamp switches off, and the telescope looks at the hole.
  for (const [id, g] of [['lamp', place.lamp], ['telescope', place.scope]]) {
    g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g);
    const ball = box.getBoundingSphere(new THREE.Sphere());
    items.set(id, { group: g, center: ball.center.clone(), radius: ball.radius, top: box.max.y, grow: 1, base: g.scale.x, extra: true });
    g.traverse((m) => { if (m.isMesh) { m.userData.item = id; pickable.push(m); } });
  }
  let lampOn = true;
  function toggleLamp() {
    lampOn = !lampOn;
    lamp.intensity = lampOn ? 46 : 0;
    warm.intensity = lampOn ? 9 : 1.5;
    place.bulb.material.emissiveIntensity = lampOn ? 5 : 0.1;
  }

  /* ---------------------------------------------------------------- camera */

  // Two framings: the whole island on a wide screen, the desk and the board on a tall one.
  const HOMES = { wide: { az: 0.04, el: 0.18, dist: 12.5, dx: 0 }, tall: { az: 0.04, el: 0.24, dist: 10.3, dx: -0.55 } };
  const orbit = { ...HOMES.wide };
  let shape = null;
  const now = { pos: new THREE.Vector3(), look: TARGET.clone() };
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const pointer = { x: 0, y: 0 };
  const inset = { x: 0, y: 0 }, insetGoal = { x: 0, y: 0 };
  let focused = null, settled = false;
  // Through the telescope: stand clear of the room and look straight at the hole.
  const GAZE_FROM = new THREE.Vector3(2.5, 6.5, -4.5);
  const GAZE_AT = HOLE.clone().sub(GAZE_FROM).normalize().multiplyScalar(14).add(GAZE_FROM);
  let gazing = false, elevation = 12, baseFov = FOV, fovNow = FOV;
  function gazeFov() {
    const height = 0.20 + 0.14 * Math.sin(THREE.MathUtils.degToRad(elevation));
    return 2 * THREE.MathUtils.radToDeg(Math.atan(Math.max(0.38 / camera.aspect, height / (1 - insetGoal.y / size.h))));
  }
  function fitTelescope() {
    insetGoal.y = gazing ? Math.min(size.h * .46, hooks.deckHeight()) : 0;
    sky.tilt(GAZE_FROM, gazing ? elevation : null);
  }

  function homePose(out, t) {
    const sway = reduceMotion ? 0 : Math.sin(t * 0.11) * 0.035;
    const az = orbit.az + sway - (reduceMotion ? 0 : pointer.x * 0.035);
    const el = clamp(orbit.el + (reduceMotion ? 0 : pointer.y * 0.02), 0.03, 0.6);
    const ce = Math.cos(el);
    out.look.copy(TARGET); out.look.x += orbit.dx;
    out.pos.set(out.look.x + orbit.dist * Math.sin(az) * ce, TARGET.y + orbit.dist * Math.sin(el), TARGET.z + orbit.dist * Math.cos(az) * ce);
  }
  function itemPose(out, id) {
    const it = items.get(id), v = VIEWS[id] || VIEWS.default;
    const dir = new THREE.Vector3(...v.dir).normalize();
    out.look.copy(it.center);
    if (v.lift) out.look.y += v.lift;
    // Distances are tuned for a wide screen with the sheet on the right. Step back when less of the view is free.
    const th = Math.tan((camera.fov * Math.PI) / 360);
    const freeV = (th * (size.h - insetGoal.y)) / size.h, freeH = (th * (size.w - insetGoal.x)) / size.h;
    const fit = clamp(Math.max(0.344 / freeV, 0.3 / freeH), 1, 2.4);
    out.pos.copy(out.look).addScaledVector(dir, (v.dist || it.radius * 3.4) * fit);
  }

  const size = { w: 1, h: 1 };
  function resize() {
    size.w = Math.max(1, canvas.clientWidth); size.h = Math.max(1, canvas.clientHeight);
    renderer.setSize(size.w, size.h, false);
    const aspect = size.w / size.h;
    camera.aspect = aspect;
    if (gazing) fitTelescope();
    const s = aspect < 0.8 ? 'tall' : 'wide';
    if (s !== shape) { shape = s; Object.assign(orbit, HOMES[s]); }
    // Keep the whole study in frame on tall screens.
    baseFov = aspect >= 1.45 ? FOV : clamp((2 * Math.atan((Math.tan((FOV * Math.PI) / 360) * 1.45) / aspect) * 180) / Math.PI, FOV, 80);
    fovNow = gazing ? gazeFov() : baseFov;
    camera.fov = fovNow;
    applyInset();
  }
  function applyInset() {
    if (inset.x > 0.5 || inset.y > 0.5) camera.setViewOffset(size.w, size.h, inset.x / 2, inset.y / 2, size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  /* --------------------------------------------------------------- picking */

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null, down = null;

  function pick(e) {
    const box = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(pickable, false)[0];
    return hit ? hit.object.userData.item : null;
  }
  function setHover(id) {
    if (id === hovered) return;
    hovered = id;
    canvas.style.cursor = gazing ? 'zoom-out' : id ? 'pointer' : 'grab';
    hooks.onHover?.(id);
  }
  function setGaze(on) {
    if (on === gazing) return;
    gazing = on;
    setHover(null);
    canvas.style.cursor = on ? 'zoom-out' : 'grab';
    hooks.onGaze?.(on);
    fitTelescope();
  }
  function act(id) {
    if (id === 'lamp') toggleLamp();
    else if (id === 'telescope') setGaze(true);
    else hooks.onPick?.(id);
  }

  // Two fingers pinch to zoom.
  const fingers = new Map();
  let pinch = null;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };

  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) { pinch = { gap: spread(), dist: orbit.dist }; down = null; }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (fingers.has(e.pointerId)) {
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) { if (!focused) orbit.dist = clamp((pinch.dist * pinch.gap) / spread(), 5.6, 13.5); return; }
    }
    const box = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse') {
      pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      pointer.y = ((e.clientY - box.top) / box.height) * 2 - 1;
    }
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down.moved += Math.abs(dx) + Math.abs(dy);
      down.x = e.clientX; down.y = e.clientY;
      if (!focused && !gazing && down.moved > 6) {
        orbit.az = clamp(orbit.az - dx * 0.0042, -0.7, 0.7);
        orbit.el = clamp(orbit.el + dy * 0.003, 0.08, 0.5);
        canvas.style.cursor = 'grabbing';
      }
      return;
    }
    if (e.pointerType === 'mouse' && !focused && !gazing) setHover(pick(e));
  });
  canvas.addEventListener('pointerup', (e) => {
    fingers.delete(e.pointerId);
    if (pinch) { pinch = fingers.size >= 2 ? pinch : null; down = null; return; }
    const wasClick = down && down.moved < 8 && performance.now() - down.t < 600;
    down = null;
    canvas.style.cursor = gazing ? 'zoom-out' : hovered ? 'pointer' : 'grab';
    if (!wasClick) return;
    if (gazing) { setGaze(false); return; }
    const id = pick(e);
    if (id) act(id);
  });
  canvas.addEventListener('pointercancel', (e) => { fingers.delete(e.pointerId); pinch = null; down = null; });
  canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; if (!down) setHover(null); });
  canvas.addEventListener('wheel', (e) => {
    if (focused || gazing) return;
    e.preventDefault();
    orbit.dist = clamp(orbit.dist + e.deltaY * 0.004, 5.6, 13.5);
  }, { passive: false });

  /* ------------------------------------------------------------------ loop */

  const clock = new THREE.Clock();
  const anchor = new THREE.Vector3();
  let running = true, slow = 0, frames = 0;

  function frame() {
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05), t = clock.elapsedTime;

    if (gazing) { goal.pos.copy(GAZE_FROM); goal.look.copy(GAZE_AT); }
    else if (focused) itemPose(goal, focused);
    else homePose(goal, t);
    const fovGoal = gazing ? gazeFov() : baseFov;
    if (Math.abs(fovGoal - fovNow) > 0.01) {
      fovNow += (fovGoal - fovNow) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.6));
      camera.fov = fovNow;
      camera.updateProjectionMatrix();
    }
    const k = settled && !reduceMotion ? 1 - Math.exp(-dt * 3.6) : 1;
    settled = true;
    now.pos.lerp(goal.pos, k); now.look.lerp(goal.look, k);
    camera.position.copy(now.pos);
    camera.lookAt(now.look);
    if (Math.abs(insetGoal.x - inset.x) + Math.abs(insetGoal.y - inset.y) > 0.5) {
      const ease = reduceMotion ? 1 : 1 - Math.exp(-dt * 5);
      inset.x += (insetGoal.x - inset.x) * ease; inset.y += (insetGoal.y - inset.y) * ease;
      applyInset();
    }

    if (!reduceMotion) {
      for (const fn of ticking) fn(t, dt);
      drift.tick(t, dt);
    }
    // Nothing should float across the eyepiece.
    drift.group.visible = !(gazing && now.pos.distanceTo(GAZE_FROM) < 3);
    for (const [id, it] of items) {
      const want = id === hovered && !focused && !gazing ? 1.05 : 1;
      if (Math.abs(it.grow - want) > 0.0005) { it.grow += (want - it.grow) * (1 - Math.exp(-dt * 14)); it.group.scale.setScalar(it.grow * it.base); }
    }

    sky.update(camera, reduceMotion ? 0 : t);
    renderer.render(scene, camera);

    if (hooks.onFrame) {
      hooks.onFrame((id) => {
        const it = items.get(id);
        if (!it || gazing) return null;
        anchor.set(it.center.x, it.top + 0.16, it.center.z).project(camera);
        if (anchor.z > 1) return null;
        return { x: (anchor.x * 0.5 + 0.5) * size.w, y: (-anchor.y * 0.5 + 0.5) * size.h };
      });
    }

    // If the machine cannot keep up, trade sharpness for motion. Very long gaps
    // are the browser throttling a background tab, not a slow machine.
    if (raw < 0.25) frames++;
    if (raw < 0.25 && frames > 30) {
      slow = slow * 0.92 + (dt > 0.03 ? 1 : 0) * 0.08;
      if (slow > 0.7 && ratio > 0.75) {
        ratio = ratio > 1 ? 1 : 0.75;
        renderer.setPixelRatio(ratio);
        renderer.setSize(size.w, size.h, false);
        slow = 0; frames = 0;
      }
    }
  }

  resize();
  homePose(now, 0);
  addEventListener('resize', resize);
  renderer.setAnimationLoop(frame);
  frame();

  return {
    ids: [...items.keys()].filter((id) => !items.get(id).extra),
    act,
    gaze: setGaze,
    tilt(degrees) { elevation = degrees; if (gazing) fitTelescope(); },
    // `covered` is how much of the view the open sheet hides, in pixels from the right and from the bottom.
    focus(id, covered = {}) {
      if (!items.has(id) || items.get(id).extra) return;
      gazing = false; focused = id; insetGoal.x = covered.right || 0; insetGoal.y = covered.bottom || 0; setHover(null);
    },
    blur() { focused = null; insetGoal.x = insetGoal.y = 0; },
    reset() { Object.assign(orbit, HOMES[shape || 'wide']); },
    setRunning(on) {
      if (on === running) return;
      running = on;
      renderer.setAnimationLoop(on ? frame : null);
      if (on) { clock.getDelta(); resize(); }
    },
    resize,
  };
}
