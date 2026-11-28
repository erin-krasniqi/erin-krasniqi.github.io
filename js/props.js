// Everything in the study is built here from simple solids and painted
// textures. No model files.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ----------------------------------------------------------------- helpers */

let seed = 20261128;
export const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(rand() * list.length)];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const SANS = '"Bricolage Grotesque", "Segoe UI", system-ui, sans-serif';
const MONO = '"IBM Plex Mono", Consolas, monospace';
const HAND = '"Caveat", "Segoe Print", cursive';

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
const brass = () => mat(0xcfa24e, { metalness: 0.92, roughness: 0.3 });
const steel = () => mat(0xd9dde4, { metalness: 0.95, roughness: 0.16 });

function rbox(w, h, d, m, r = 0.03) {
  const rr = Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  return new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, rr), m);
}
const cyl = (rt, rb, h, m, seg = 32, open = false) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m);
const ball = (r, m, seg = 32) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), m);
function put(o, x, y, z, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }
function rod(a, b, r, m) {
  const d = b.clone().sub(a);
  const mesh = cyl(r, r, d.length(), m, 14);
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  return mesh;
}
function group(...children) { const g = new THREE.Group(); children.forEach((c) => g.add(c)); return g; }

function wood(base, { planks = 1, w = 512, h = 512, warm = true } = {}) {
  return paint(w, h, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const rh = h / planks;
    for (let r = 0; r < planks; r++) {
      const shade = (rand() - 0.5) * 0.18;
      g.fillStyle = shade > 0 ? `rgba(255,214,160,${shade})` : `rgba(26,10,0,${-shade})`;
      g.fillRect(0, r * rh, w, rh);
      for (let i = 0; i < 46 + 30 / planks; i++) {
        const y0 = r * rh + rand() * rh, amp = 0.6 + rand() * 3, k = 0.003 + rand() * 0.011, ph = rand() * 6.28;
        g.strokeStyle = rand() < 0.55 ? `rgba(36,14,2,${0.05 + rand() * 0.13})` : `rgba(255,${warm ? 220 : 240},${warm ? 170 : 220},${0.03 + rand() * 0.07})`;
        g.lineWidth = 0.5 + rand() * 1.7;
        g.beginPath();
        for (let x = 0; x <= w; x += 12) { const y = y0 + Math.sin(x * k + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      }
      if (planks > 1) {
        g.fillStyle = 'rgba(16,6,0,0.6)';
        g.fillRect(0, r * rh, w, 2.5);
        g.fillRect(rand() * w, r * rh, 2.5, rh);
        g.fillRect(rand() * w, r * rh, 2.5, rh);
      }
    }
  });
}

function plaque(text, width = 0.62) {
  const t = paint(512, 96, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e6c06a'); grad.addColorStop(0.5, '#c79a45'); grad.addColorStop(1, '#a87b2f');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,36,6,0.55)'; g.lineWidth = 3; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#2a1905';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 46;
    g.font = `700 ${size}px ${SANS}`;
    while (g.measureText(text).width > w - 56 && size > 20) { size -= 2; g.font = `700 ${size}px ${SANS}`; }
    g.fillText(text, w / 2, h / 2 + 2);
  });
  const body = rbox(width, width * 0.19, 0.035, mat(0x5a3a1c), 0.008);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.95, width * 0.155), mat(0xffffff, { map: t, metalness: 0.55, roughness: 0.42 }));
  face.position.z = 0.019;
  const tilted = group(body, face);
  tilted.rotation.x = -0.5;
  return group(tilted);
}

function shadows(o) {
  o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}

/* --------------------------------------------------------------- the place */

export function buildPlace() {
  const g = new THREE.Group();

  // Floor slab and the rock it rides on.
  const slab = put(rbox(10.0, 0.42, 6.4, mat(0xb89a7c, { map: wood('#5a3a22') }), 0.1), 0, -0.21, -0.6);
  const planks = wood('#96643c', { planks: 11, w: 1024, h: 1024 });
  const floor = put(new THREE.Mesh(new THREE.PlaneGeometry(9.8, 6.2), mat(0xffffff, { map: planks, roughness: 0.62 })), 0, 0.004, -0.6, -Math.PI / 2);
  const rockGeo = new THREE.ConeGeometry(4.9, 4.4, 11, 4);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), k = (y + 2.2) / 4.4; // 0 where it meets the slab, 1 at the tip
    pos.setX(i, pos.getX(i) * (1 + (rand() - 0.5) * 0.3) + (rand() - 0.5) * 0.5 * k);
    pos.setZ(i, pos.getZ(i) * (1 + (rand() - 0.5) * 0.3) + (rand() - 0.5) * 0.5 * k);
    pos.setY(i, y + (rand() - 0.5) * 0.5 * k);
  }
  rockGeo.computeVertexNormals();
  const rock = put(new THREE.Mesh(rockGeo, mat(0x2b2733, { flatShading: true, roughness: 0.95 })), 0, -2.6, -0.6, Math.PI, 0.4, 0);
  rock.scale.set(1, 1, 0.66);

  const rugTex = paint(1024, 640, (c, w, h) => {
    c.fillStyle = '#1f4a4f'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e2c98f'; c.lineWidth = 10; c.strokeRect(34, 34, w - 68, h - 68);
    c.lineWidth = 3; c.strokeRect(58, 58, w - 116, h - 116);
    c.fillStyle = '#c0553a';
    for (let x = 110; x < w - 90; x += 76) for (let y = 110; y < h - 90; y += 76) {
      c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillRect(-11, -11, 22, 22); c.restore();
    }
    c.fillStyle = 'rgba(0,0,0,0.1)';
    for (let i = 0; i < 2600; i++) c.fillRect(rand() * w, rand() * h, 2, 2);
  });
  const rug = put(new THREE.Mesh(new THREE.PlaneGeometry(7.4, 4.3), mat(0xffffff, { map: rugTex, roughness: 0.95 })), 0, 0.012, -0.35, -Math.PI / 2);

  g.add(slab, floor, rock, rug);

  // Desk.
  const walnut = mat(0xffffff, { map: wood('#6b4226'), roughness: 0.5 });
  const dark = mat(0xffffff, { map: wood('#553319'), roughness: 0.6 });
  const desk = new THREE.Group();
  desk.add(put(rbox(5.7, 0.13, 2.45, walnut, 0.035), 0, 1.505, 0));
  for (const sx of [-1, 1]) {
    desk.add(put(rbox(1.2, 1.42, 2.1, dark, 0.03), sx * 2.1, 0.73, 0));
    for (let i = 0; i < 3; i++) {
      desk.add(put(rbox(1.02, 0.38, 0.04, walnut, 0.012), sx * 2.1, 1.21 - i * 0.44, 1.06));
      desk.add(put(ball(0.035, brass(), 16), sx * 2.1, 1.21 - i * 0.44, 1.1));
    }
  }
  desk.add(put(rbox(3.0, 0.95, 0.06, dark, 0.01), 0, 0.96, -0.96));
  desk.position.set(0, 0, -0.35);
  g.add(desk);

  // Lamp, with its bulb position returned for the light.
  const enamel = mat(0x2f6b5c, { roughness: 0.35, metalness: 0.2 });
  const lamp = new THREE.Group();
  const a = V(0, 0.05, 0), b = V(0.12, 0.92, 0.06), c = V(0.78, 1.28, 0.42);
  lamp.add(put(cyl(0.21, 0.25, 0.07, enamel), 0, 0.035, 0), rod(a, b, 0.024, brass()), rod(b, c, 0.024, brass()));
  lamp.add(put(ball(0.045, brass(), 16), b.x, b.y, b.z));
  const shade = put(cyl(0.09, 0.31, 0.34, mat(0x2f6b5c, { roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide }), 32, true), c.x + 0.05, c.y - 0.08, c.z + 0.03, 0.28, 0, -0.42);
  const bulb = put(ball(0.075, mat(0xfff1cf, { emissive: 0xffd9a0, emissiveIntensity: 5 }), 16), c.x + 0.1, c.y - 0.16, c.z + 0.06);
  lamp.add(shade, bulb);
  lamp.scale.setScalar(1.25);
  lamp.position.set(-2.4, 1.57, -1.35);
  g.add(lamp);
  const bulbAt = V(c.x + 0.1, c.y - 0.16, c.z + 0.06).multiplyScalar(1.25).add(lamp.position);

  // Bookshelf.
  const shelf = new THREE.Group();
  const SW = 1.9, SH = 3.7, SD = 0.62;
  shelf.add(put(rbox(0.07, SH, SD, dark, 0.01), -SW / 2, SH / 2, 0), put(rbox(0.07, SH, SD, dark, 0.01), SW / 2, SH / 2, 0));
  shelf.add(put(rbox(SW, SH, 0.04, mat(0x3d2412), 0.01), 0, SH / 2, -SD / 2 + 0.02));
  const spines = [0x8c2f39, 0x1f4a4f, 0xd9a441, 0x2d3a6b, 0xb8562f, 0x4b6b3c, 0xe9dfc9, 0x5b2d4e, 0x24303a, 0xa33b2a];
  for (let s = 0; s < 6; s++) {
    const y = 0.06 + s * 0.71;
    shelf.add(put(rbox(SW, 0.06, SD, dark, 0.01), 0, y, 0));
    if (s === 5) break;
    let x = -SW / 2 + 0.1;
    while (x < SW / 2 - 0.16) {
      if (rand() < 0.12) { x += 0.2 + rand() * 0.25; continue; }
      const bw = 0.06 + rand() * 0.1, bh = 0.4 + rand() * 0.22, lean = rand() < 0.1 ? 0.22 : 0;
      const book = put(rbox(bw, bh, 0.4 + rand() * 0.08, mat(pick(spines), { roughness: 0.85 }), 0.008), x + bw / 2 + lean * 0.3, y + 0.03 + bh / 2, 0.02, 0, 0, -lean);
      shelf.add(book);
      x += bw + 0.008 + lean * 0.5;
    }
  }
  shelf.add(put(ball(0.17, mat(0xd9a441, { metalness: 0.8, roughness: 0.3 })), -0.5, SH + 0.2, 0));
  shelf.add(put(rbox(0.7, 0.1, 0.45, mat(0x2d3a6b), 0.01), 0.35, SH + 0.08, 0, 0, 0.3, 0));
  shelf.add(put(rbox(0.6, 0.09, 0.42, mat(0x8c2f39), 0.01), 0.3, SH + 0.175, 0, 0, -0.15, 0));
  put(shelf, 3.75, 0, -2.85, 0, -0.42, 0);
  g.add(shelf);

  // Telescope, pointed at the hole.
  const scope = new THREE.Group();
  const hub = V(0, 1.75, 0);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.5;
    scope.add(rod(hub, V(Math.cos(ang) * 0.72, 0, Math.sin(ang) * 0.72), 0.03, mat(0x553319)));
  }
  scope.add(put(ball(0.07, brass(), 16), hub.x, hub.y, hub.z));
  const tube = new THREE.Group();
  tube.add(cyl(0.15, 0.15, 1.9, mat(0xe9e1d0, { roughness: 0.4 })));
  tube.add(put(cyl(0.165, 0.165, 0.08, brass()), 0, 0.9, 0), put(cyl(0.165, 0.165, 0.08, brass()), 0, -0.55, 0));
  tube.add(put(cyl(0.05, 0.06, 0.32, mat(0x24303a)), 0, -1.08, 0));
  tube.add(put(cyl(0.135, 0.135, 0.02, mat(0x0d1220, { roughness: 0.1, metalness: 0.6 })), 0, 0.951, 0));
  tube.position.copy(hub).add(V(0, 0.14, 0));
  tube.quaternion.setFromUnitVectors(V(0, 1, 0), V(-0.42, 0.42, -1).normalize());
  scope.add(tube);
  put(scope, 4.0, 0, 1.2);
  g.add(scope);

  // A plant, a mug of pencils.
  const pot = put(cyl(0.3, 0.22, 0.46, mat(0xb8562f, { roughness: 0.9 })), -4.2, 0.23, 1.6);
  g.add(pot);
  for (let i = 0; i < 9; i++) {
    const leaf = ball(0.2, mat(pick([0x3e7a4a, 0x4f8f55, 0x2f6b45]), { roughness: 0.7 }), 12);
    leaf.scale.set(0.42, 1.5 + rand() * 0.9, 0.16);
    const ang = rand() * 6.28, lean = 0.25 + rand() * 0.5;
    put(leaf, -4.2 + Math.cos(ang) * lean * 0.5, 0.7 + rand() * 0.35, 1.6 + Math.sin(ang) * lean * 0.5, Math.sin(ang) * lean, 0, -Math.cos(ang) * lean);
    g.add(leaf);
  }
  const mug = group(cyl(0.11, 0.095, 0.24, mat(0xe9e1d0, { roughness: 0.35 })));
  const handle = put(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 20), mat(0xe9e1d0, { roughness: 0.35 })), 0.12, 0, 0);
  mug.add(handle);
  for (const [dx, dz, col] of [[0.03, 0.02, 0xd9a441], [-0.04, 0.01, 0x2d3a6b], [0, -0.04, 0xc0553a]]) {
    mug.add(put(cyl(0.012, 0.012, 0.42, mat(col), 8), dx, 0.14, dz, dz * 3, 0, -dx * 3));
  }
  mug.scale.setScalar(1.2);
  put(mug, -2.5, 1.715, -0.25);
  g.add(mug);

  shadows(g);
  bulb.castShadow = false; shade.castShadow = false; floor.castShadow = false; rug.castShadow = false;
  return { group: g, bulbAt, lamp, bulb, scope };
}

/* ------------------------------------------------- things adrift around it */

export function buildDrift() {
  const g = new THREE.Group();
  const list = [];
  const paper = () => rbox(0.42, 0.006, 0.58, mat(0xf1ead9, { roughness: 0.9, side: THREE.DoubleSide }), 0.002);
  const book = (c) => group(rbox(0.5, 0.11, 0.7, mat(c, { roughness: 0.85 }), 0.012), put(rbox(0.46, 0.085, 0.66, mat(0xf1ead9), 0.004), 0.025, 0, 0));
  const pencil = () => group(cyl(0.016, 0.016, 0.5, mat(0xd9a441), 8), put(cyl(0, 0.016, 0.05, mat(0x24303a), 8), 0, 0.275, 0));
  const spots = [
    [paper(), -5.6, 2.9, 0.6], [paper(), 5.4, 3.6, -1.4], [paper(), -3.6, 4.8, -3.4], [paper(), 4.6, 1.2, 3.4], [paper(), -1.2, 5.3, -2.8],
    [book(0x8c2f39), -5.9, 1.4, -1.6], [book(0x2d3a6b), 5.9, 2.2, 1.2], [book(0x1f4a4f), 1.8, 5.6, -3.2],
    [pencil(), -4.9, 3.9, 2.0], [pencil(), 2.9, 4.3, 2.2],
  ];
  for (const [o, x, y, z] of spots) {
    put(o, x, y, z, rand() * 6, rand() * 6, rand() * 6);
    o.userData = { home: V(x, y, z), phase: rand() * 6.28, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.16) };
    shadows(o);
    g.add(o); list.push(o);
  }
  return {
    group: g,
    tick(t, dt) {
      for (const o of list) {
        const u = o.userData;
        o.position.y = u.home.y + Math.sin(t * 0.25 + u.phase) * 0.14;
        o.position.x = u.home.x + Math.cos(t * 0.17 + u.phase) * 0.08;
        o.rotation.x += u.spin.x * dt; o.rotation.y += u.spin.y * dt; o.rotation.z += u.spin.z * dt;
      }
    },
  };
}

/* --------------------------------------------------- the nine live objects */

function item(id, ...parts) {
  const g = group(...parts);
  g.userData.item = id;
  return shadows(g);
}

// Non-local magic: a desk globe whose map is M_NL over the logical Bloch sphere.
function magicGlobe() {
  const W = 1024, H = 512;
  const map = paint(W, H, (g) => {
    const img = g.createImageData(W, H), d = img.data;
    const lo = [247, 236, 208], hi = [196, 44, 28], MMAX = Math.log2(1.5), BANDS = 6;
    for (let j = 0, i = 0; j < H; j++) {
      const th = ((j + 0.5) / H) * Math.PI, st = Math.sin(th), z = Math.cos(th);
      for (let k = 0; k < W; k++, i += 4) {
        const ph = ((k + 0.5) / W) * 2 * Math.PI, x = st * Math.cos(ph), y = st * Math.sin(ph);
        const m = -Math.log2((1 + x ** 4 + y ** 4 + z ** 4) / 2);
        const t = (m / MMAX) * BANDS, band = Math.min(BANDS - 1, t | 0);
        let s = band / (BANDS - 1);
        if (band > 0 && t - band < 0.1) s = Math.min(1, s + 0.3);
        d[i] = lo[0] + (hi[0] - lo[0]) * s; d[i + 1] = lo[1] + (hi[1] - lo[1]) * s; d[i + 2] = lo[2] + (hi[2] - lo[2]) * s; d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  const sphere = ball(0.36, mat(0xffffff, { map, roughness: 0.42 }), 48);
  const spin = group(sphere);
  spin.rotation.z = 0.41;
  const ring = put(new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.014, 10, 64, Math.PI * 1.15), brass()), 0, 0, 0, 0, 0, -1.37);
  const head = group(spin, ring);
  head.position.y = 0.62;
  const g = item('magic',
    put(cyl(0.2, 0.25, 0.05, brass()), 0, 0.025, 0),
    put(cyl(0.022, 0.03, 0.2, brass(), 12), 0, 0.14, 0),
    head,
    put(plaque('NON-LOCAL MAGIC', 0.66), 0, 0.075, 0.42));
  g.userData.tick = (t) => { sphere.rotation.y = t * 0.22; };
  return g;
}

// KeplerLab: an orrery whose planet obeys Kepler's second law.
function orrery() {
  const A = 0.42, E = 0.56, B = A * Math.sqrt(1 - E * E);
  const pts = [];
  for (let i = 0; i < 96; i++) { const u = (i / 96) * 2 * Math.PI; pts.push(V(A * Math.cos(u) - A * E, 0, B * Math.sin(u))); }
  const ring = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.008, 8, true), brass());
  const sun = ball(0.085, mat(0xffe0a0, { emissive: 0xffa53a, emissiveIntensity: 2.2 }), 24);
  const planet = ball(0.045, mat(0x3f6fb5, { roughness: 0.5 }), 20);
  const arm = cyl(0.006, 0.006, 1, brass(), 8);
  const plane = group(ring, sun, planet, arm);
  plane.rotation.set(0.2, 0.5, 0.12);
  plane.position.y = 0.52;
  const g = item('kepler',
    put(cyl(0.26, 0.3, 0.07, mat(0xffffff, { map: wood('#553319') })), 0, 0.035, 0),
    put(cyl(0.02, 0.028, 0.46, brass(), 12), 0, 0.29, 0),
    plane,
    put(plaque('KEPLERLAB', 0.52), 0, 0.075, 0.44));
  g.userData.tick = (t) => {
    const M = (t * 0.9) % (2 * Math.PI);
    let u = M;
    for (let i = 0; i < 6; i++) u -= (u - E * Math.sin(u) - M) / (1 - E * Math.cos(u));
    planet.position.set(A * Math.cos(u) - A * E, 0, B * Math.sin(u));
    const len = planet.position.length();
    arm.scale.y = len;
    arm.position.copy(planet.position).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(V(0, 1, 0), planet.position.clone().normalize());
  };
  return g;
}

// NOETHER: a Newton's cradle. Symmetry in, conservation out.
function cradle() {
  const R = 0.075, N = 5, H = 0.62, L = 0.44;
  const frame = brass();
  const g = item('noether', put(rbox(1.0, 0.05, 0.62, mat(0xffffff, { map: wood('#3d2412') }), 0.012), 0, 0.025, 0));
  for (const sz of [-1, 1]) {
    g.add(rod(V(-0.44, 0.05, sz * 0.25), V(-0.44, H, sz * 0.25), 0.014, frame), rod(V(0.44, 0.05, sz * 0.25), V(0.44, H, sz * 0.25), 0.014, frame));
    g.add(rod(V(-0.44, H, sz * 0.25), V(0.44, H, sz * 0.25), 0.014, frame));
  }
  const swing = [];
  const line = mat(0x24303a);
  for (let i = 0; i < N; i++) {
    const x = (i - (N - 1) / 2) * R * 2;
    const p = new THREE.Group();
    p.position.set(x, H, 0);
    p.add(put(ball(R, steel(), 28), 0, -L, 0), rod(V(0, 0, 0.25), V(0, -L, 0), 0.003, line), rod(V(0, 0, -0.25), V(0, -L, 0), 0.003, line));
    g.add(p); swing.push(p);
  }
  g.add(put(plaque('NOETHER', 0.46), 0, 0.075, 0.42));
  shadows(g);
  g.userData.tick = (t) => {
    const f = (t / 1.5) % 1, amp = 0.62;
    swing[0].rotation.z = f < 0.5 ? -amp * Math.sin(f * 2 * Math.PI) : 0;
    swing[N - 1].rotation.z = f >= 0.5 ? amp * Math.sin((f - 0.5) * 2 * Math.PI) : 0;
  };
  return g;
}

// Artemis II: a model of the rocket on its stand.
function rocket() {
  const orange = mat(0xd9732a, { roughness: 0.6 }), white = mat(0xf2efe8, { roughness: 0.45 }), darkm = mat(0x24303a, { roughness: 0.5 });
  const g = item('artemis',
    put(rbox(0.62, 0.08, 0.5, darkm, 0.012), 0, 0.04, 0),
    put(cyl(0.105, 0.105, 0.86, orange), 0, 0.59, 0),
    put(cyl(0.085, 0.105, 0.1, white), 0, 1.07, 0),
    put(cyl(0.085, 0.085, 0.2, white), 0, 1.22, 0),
    put(cyl(0.045, 0.085, 0.1, white), 0, 1.37, 0),
    put(cyl(0.008, 0.012, 0.16, darkm, 8), 0, 1.5, 0));
  for (const sx of [-1, 1]) {
    g.add(put(cyl(0.05, 0.05, 0.72, white), sx * 0.158, 0.5, 0), put(cyl(0, 0.05, 0.11, white), sx * 0.158, 0.915, 0), put(cyl(0.035, 0.055, 0.07, darkm), sx * 0.158, 0.115, 0));
    g.add(put(cyl(0.051, 0.051, 0.035, orange), sx * 0.158, 0.62, 0));
  }
  for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + Math.PI / 4; g.add(put(cyl(0.022, 0.034, 0.06, darkm, 12), Math.cos(ang) * 0.055, 0.125, Math.sin(ang) * 0.055)); }
  g.add(rod(V(-0.27, 0.08, -0.2), V(-0.27, 1.15, -0.2), 0.012, darkm), rod(V(-0.27, 1.0, -0.2), V(-0.09, 1.0, -0.05), 0.008, darkm), rod(V(-0.27, 0.6, -0.2), V(-0.1, 0.6, -0.05), 0.008, darkm));
  g.add(put(plaque('ARTEMIS II', 0.5), 0, 0.075, 0.36));
  return shadows(g);
}

// Who Writes the Answer Key? v1: seven designs, all stamped.
function papers() {
  const top = paint(600, 840, (g, w, h) => {
    g.fillStyle = '#f3ecdb'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1820';
    g.font = `700 44px ${SANS}`; g.fillText('Who Writes the', 44, 86); g.fillText('Answer Key?', 44, 138);
    g.font = `400 22px ${MONO}`; g.fillText('48 rounds  /  162 episodes', 44, 186);
    g.fillStyle = 'rgba(27,24,32,0.55)';
    for (let i = 0; i < 7; i++) {
      g.fillRect(84, 250 + i * 66, 330 + ((i * 53) % 110), 9);
      g.fillStyle = '#1b1820'; g.font = `500 24px ${MONO}`; g.fillText(String(i + 1), 44, 262 + i * 66); g.fillStyle = 'rgba(27,24,32,0.55)';
      g.save(); g.strokeStyle = '#b8261c'; g.lineWidth = 4; g.beginPath(); g.moveTo(74, 255 + i * 66); g.lineTo(470 + ((i * 53) % 90), 253 + i * 66); g.stroke(); g.restore();
    }
    g.save(); g.translate(360, 640); g.rotate(-0.2);
    g.strokeStyle = '#b8261c'; g.fillStyle = '#b8261c'; g.lineWidth = 8; g.strokeRect(-190, -52, 380, 104);
    g.font = `800 62px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('REJECTED', 0, 4);
    g.restore();
    g.fillStyle = '#1b1820'; g.font = `500 24px ${MONO}`; g.fillText('survived: 0', 44, 790);
  });
  const g = item('answer-key-1');
  for (let i = 0; i < 6; i++) g.add(put(rbox(0.62, 0.012, 0.86, mat(0xf3ecdb, { roughness: 0.9 }), 0.003), (rand() - 0.5) * 0.05, 0.008 + i * 0.013, (rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.16, 0));
  g.add(put(new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.86), mat(0xffffff, { map: top, roughness: 0.9 })), 0.01, 0.094, 0.0, -Math.PI / 2, 0, 0.05));
  const stamp = group(put(cyl(0.085, 0.1, 0.05, mat(0x5a1410)), 0, 0.025, 0), put(cyl(0.04, 0.05, 0.16, mat(0xffffff, { map: wood('#6b4226') })), 0, 0.13, 0), put(ball(0.06, mat(0xffffff, { map: wood('#6b4226') }), 16), 0, 0.23, 0));
  g.add(put(stamp, 0.5, 0, 0.22));
  return shadows(g);
}

// Who Writes the Answer Key? v2: the key is sealed, and written later.
function envelope() {
  const face = paint(720, 480, (g, w, h) => {
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,60,30,0.45)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, h * 0.56); g.lineTo(w, 0); g.stroke();
    g.fillStyle = '#1b1820'; g.textAlign = 'center';
    g.font = `700 54px ${SANS}`; g.fillText('ANSWER KEY', w / 2, h * 0.76);
    g.font = `600 40px ${HAND}`; g.fillStyle = '#2d3a6b'; g.fillText('written later, by the field', w / 2, h * 0.9);
  });
  const g = item('answer-key-2',
    put(rbox(0.74, 0.03, 0.5, mat(0xe8dcc0, { roughness: 0.9 }), 0.004), 0, 0.015, 0),
    put(new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.5), mat(0xffffff, { map: face, roughness: 0.9 })), 0, 0.0312, 0, -Math.PI / 2),
    put(cyl(0.062, 0.07, 0.022, mat(0x8c1f1a, { roughness: 0.35 }), 20), 0, 0.04, -0.03));
  return shadows(g);
}

// Open source: the laptop, showing what got merged.
function laptop() {
  const screen = paint(960, 600, (g, w, h) => {
    g.fillStyle = '#0e1320'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8ecf5'; g.font = `700 50px ${SANS}`; g.fillText('38 merged', 44, 84);
    g.fillStyle = '#8b97b5'; g.font = `400 26px ${MONO}`; g.fillText('15 open-source projects', 46, 126);
    const rows = [
      ['appium/appium', 'clean up sessions when a plugin fails'],
      ['fsspec/filesystem_spec', 'avoid KeyError during concurrent listings'],
      ['huggingface/tokenizers', 'honor the regex backend in Split'],
      ['open-telemetry/python', 'raise on views with no instrument name'],
      ['Arize-ai/openinference', 'keep context in async decorators'],
      ['mycelium-labs/mycelium', 'fail closed on corrupt JSON state'],
    ];
    rows.forEach(([repo, title], i) => {
      const y = 196 + i * 66;
      g.fillStyle = '#8957e5';
      g.beginPath(); g.roundRect(44, y - 30, 124, 40, 20); g.fill();
      g.fillStyle = '#fff'; g.font = `600 22px ${SANS}`; g.fillText('Merged', 66, y - 3);
      g.fillStyle = '#e8ecf5'; g.font = `500 24px ${MONO}`; g.fillText(repo, 190, y - 12);
      g.fillStyle = '#8b97b5'; g.font = `400 20px ${MONO}`; g.fillText(title, 190, y + 14);
    });
  });
  const shell = mat(0x9aa0aa, { metalness: 0.75, roughness: 0.35 });
  const lid = group(put(rbox(0.98, 0.64, 0.028, shell, 0.012), 0, 0.32, 0), put(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false })), 0, 0.325, 0.0155));
  put(lid, 0, 0.03, -0.31, -0.3);
  const keys = put(new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.36), mat(0x1c2029, { roughness: 0.6 })), 0, 0.0362, -0.06, -Math.PI / 2);
  const g = item('open-source', put(rbox(0.98, 0.035, 0.66, shell, 0.012), 0, 0.0175, 0), keys, lid);
  shadows(g);
  lid.children[1].castShadow = false;
  return g;
}

// About: a nameplate.
function nameplate() {
  const face = paint(768, 160, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#e9c573'); grad.addColorStop(1, '#b0842f');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a1905'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 76px ${SANS}`; g.fillText('ERIN KRASNIQI', w / 2, h / 2 + 4);
  });
  const block = rbox(1.0, 0.2, 0.14, mat(0xffffff, { map: wood('#3d2412') }), 0.02);
  const plate = put(new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.17), mat(0xffffff, { map: face, metalness: 0.55, roughness: 0.4 })), 0, 0.01, 0.073);
  const g = item('about', group(block, plate));
  g.children[0].position.y = 0.1;
  g.children[0].rotation.x = -0.32;
  return g;
}

// ER = EPR: the blackboard. Unfinished.
function blackboard() {
  const W = 1536, H = 960;
  const board = paint(W, H, (g) => {
    g.fillStyle = '#1e322c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      g.strokeStyle = `rgba(235,240,230,${0.012 + rand() * 0.022})`; g.lineWidth = 30 + rand() * 90; g.lineCap = 'round';
      g.beginPath(); const x = rand() * W, y = rand() * H; g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 520, y + (rand() - 0.5) * 160); g.stroke();
    }
    const layer = document.createElement('canvas'); layer.width = W; layer.height = H;
    const c = layer.getContext('2d');
    c.strokeStyle = c.fillStyle = 'rgba(244,244,234,0.95)'; c.lineCap = 'round'; c.lineJoin = 'round';

    c.font = `700 250px ${HAND}`; c.fillText('ER = EPR', 70, 250);
    c.fillStyle = 'rgba(255,214,120,0.95)'; c.font = `700 300px ${HAND}`; c.fillText('?', 905, 262);
    c.fillStyle = 'rgba(244,244,234,0.95)';
    c.font = `600 70px ${HAND}`; c.fillText('entangled   <=>   connected', 84, 372);

    // The bridge: two mouths and a throat.
    c.lineWidth = 6;
    const bx = 330, by = 660;
    for (const s of [-1, 1]) {
      c.beginPath();
      for (let i = -40; i <= 40; i++) { const u = i / 40, x = bx + u * 250, y = by + s * (46 + 150 * u * u); i === -40 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
    }
    for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(bx + sx * 250, by, 34, 196, 0, 0, 2 * Math.PI); c.stroke(); }
    c.setLineDash([14, 16]); c.beginPath(); c.ellipse(bx, by, 14, 46, 0, 0, 2 * Math.PI); c.stroke(); c.setLineDash([]);
    c.font = `700 84px ${HAND}`; c.fillText('L', bx - 330, by + 26); c.fillText('R', bx + 300, by + 26);
    c.font = `600 60px ${HAND}`; c.fillText('the bridge', bx - 100, by + 262);

    // Penrose diagram.
    const px = 1010, py = 440, s = 400;
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px, py + s); c.moveTo(px + s, py); c.lineTo(px + s, py + s); c.stroke();
    for (const yy of [py, py + s]) { c.beginPath(); for (let i = 0; i <= 80; i++) { const x = px + (i / 80) * s, y = yy + Math.sin(i * 0.9) * 8; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    c.setLineDash([16, 14]); c.lineWidth = 4;
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + s, py + s); c.moveTo(px + s, py); c.lineTo(px, py + s); c.stroke(); c.setLineDash([]);
    c.strokeStyle = 'rgba(150,190,255,0.95)'; c.lineWidth = 7; c.beginPath(); c.moveTo(px, py + s * 0.72); c.lineTo(px + s * 0.55, py + s * 0.17); c.stroke();
    c.strokeStyle = 'rgba(255,150,120,0.95)'; c.beginPath(); c.moveTo(px + s, py + s * 0.6); c.lineTo(px + s * 0.55, py + s * 0.17); c.stroke();
    c.fillStyle = 'rgba(255,214,120,0.95)'; c.beginPath(); c.arc(px + s * 0.55, py + s * 0.17, 13, 0, 2 * Math.PI); c.fill();
    c.fillStyle = 'rgba(244,244,234,0.95)';
    c.font = `600 62px ${HAND}`; c.fillText('they meet inside', px + 10, py - 34);
    c.font = `600 56px ${HAND}`; c.fillText('to do:  prove it.', px + 30, py + s + 84);

    // Chalk is never solid.
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 52000; i++) { c.fillStyle = `rgba(0,0,0,${0.25 + rand() * 0.6})`; c.fillRect(rand() * W, rand() * H, 1 + rand() * 2.4, 1 + rand() * 2.4); }
    g.drawImage(layer, 0, 0);
  });
  const note = paint(420, 300, (g, w, h) => {
    g.fillStyle = '#f6d85c'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#1b1820'; g.textAlign = 'center';
    g.font = `700 104px ${HAND}`; g.fillText('coming', w / 2, 150); g.fillText('soon', w / 2, 248);
  });
  const frame = mat(0xffffff, { map: wood('#6b4226'), roughness: 0.6 });
  const g = item('er-epr',
    put(rbox(4.0, 2.56, 0.1, frame, 0.02), 0, 2.62, 0),
    put(new THREE.Mesh(new THREE.PlaneGeometry(3.76, 2.35), mat(0xffffff, { map: board, roughness: 0.92 })), 0, 2.64, 0.052),
    put(rbox(3.9, 0.05, 0.16, frame, 0.01), 0, 1.4, 0.1),
    put(rbox(0.16, 0.035, 0.035, mat(0xf4f4ea), 0.01), -0.9, 1.44, 0.11, 0, 0.3, 0),
    put(rbox(0.12, 0.035, 0.035, mat(0xffd678), 0.01), -0.55, 1.44, 0.12, 0, -0.5, 0),
    put(rbox(0.3, 0.07, 0.11, mat(0x3d2412), 0.01), 1.1, 1.46, 0.1));
  const sticky = put(new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), mat(0xffffff, { map: note, roughness: 0.9, side: THREE.DoubleSide })), 1.48, 3.4, 0.07, 0, 0, -0.09);
  g.add(sticky);
  for (const sx of [-1, 1]) {
    g.add(put(rbox(0.11, 3.9, 0.11, frame, 0.015), sx * 2.06, 1.98, -0.02));
    g.add(put(rbox(0.13, 0.1, 1.3, frame, 0.015), sx * 2.06, 0.11, -0.02));
    for (const sz of [-1, 1]) g.add(put(cyl(0.06, 0.06, 0.05, mat(0x24303a), 16), sx * 2.06, 0.06, -0.02 + sz * 0.55, 0, 0, Math.PI / 2));
  }
  shadows(g);
  sticky.castShadow = false;
  return g;
}

export function buildItems() {
  const top = 1.57; // desk surface
  const dz = -0.35;
  const S = 1.32;
  const list = [
    put(blackboard(), -3.05, 0, -2.85, 0, 0.36, 0),
    put(laptop(), -1.6, top, dz - 0.42, 0, 0.3, 0),
    put(nameplate(), -1.55, top, dz + 0.86, 0, 0.08, 0),
    put(papers(), -0.2, top, dz + 0.42, 0, -0.14, 0),
    put(envelope(), 0.92, top, dz + 0.72, 0, 0.2, 0),
    put(magicGlobe(), -0.25, top, dz - 0.72),
    put(orrery(), 1.0, top, dz - 0.6),
    put(cradle(), 2.08, top, dz + 0.5, 0, -0.18, 0),
    put(rocket(), 2.36, top, dz - 0.72, 0, -0.25, 0),
  ];
  list.forEach((g, i) => { g.userData.base = i === 0 ? 1 : S; g.scale.setScalar(g.userData.base); });
  return list;
}
