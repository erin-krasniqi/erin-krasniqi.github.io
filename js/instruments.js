// One small working instrument per piece of work. Each is mounted the first
// time its figure is shown. Every number they print is computed here.

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cssVar = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const signed = (x, d = 2) => {
  const s = Math.abs(x).toFixed(d);
  return (x < 0 && +s !== 0 ? '−' : '') + s;
};
const km = (x) => Math.round(x).toLocaleString('en-US');
const add = (parent, html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  const node = t.content.firstElementChild;
  parent.appendChild(node);
  return node;
};

/* ------------------------------------------------------------ magic globe */

function globe(root) {
  const MMAX = Math.log2(1.5), BANDS = 6, CSS = 300;
  // The sphere uses a consistent dark-means-more scale on both themes.
  const paper = rgb('#fdfcf9'), ink = rgb('#9e3218'), dark = rgb('#1c1b18');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const N = Math.round(CSS * dpr);

  const wrap = add(root, `
    <div class="globe">
      <canvas class="globe__ball" width="${N}" height="${N}" role="img"
        aria-label="A globe of logical states, shaded by non-local magic: zero at the six axis points, largest at the eight points between them."></canvas>
      <div class="globe__side">
        <p class="readout" aria-live="off"></p>
        <p class="chips">
          <button type="button" data-go="0,0,1">|0&#x27E9; &nbsp;zero</button>
          <button type="button" data-go="0.7071,0.7071,0">|T&#x27E9;</button>
          <button type="button" data-go="0.5774,0.5774,0.5774">the most</button>
        </p>
        <canvas class="globe__strip" width="${Math.round(280 * dpr)}" height="${Math.round(96 * dpr)}" role="img"
          aria-label="Along one rotation of the state, the global value rises and falls while every two-part cut stays at zero."></canvas>
        <p class="chips"><button type="button" data-play>Run the rotation</button></p>
      </div>
    </div>`);
  const canvas = wrap.querySelector('.globe__ball'), ctx = canvas.getContext('2d');
  const strip = wrap.querySelector('.globe__strip'), sctx = strip.getContext('2d');
  const out = wrap.querySelector('.readout');
  const img = ctx.createImageData(N, N);

  // View axes written in model coordinates. rz is the state facing the viewer.
  let rx = [0.7071, -0.7071, 0], ry = [-0.2, -0.2, 0.9592], rz = [0.6783, 0.6783, 0.2828];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const square = () => {
    rz = unit(rz);
    const k = dot(ry, rz);
    ry = unit([ry[0] - k * rz[0], ry[1] - k * rz[1], ry[2] - k * rz[2]]);
    rx = cross(ry, rz);
  };
  square();

  const magic = (p) => -Math.log2((1 + p[0] ** 4 + p[1] ** 4 + p[2] ** 4) / 2);
  let hover = null, phi = null;

  function draw() {
    const data = img.data, c = N / 2, rad = N / 2 - 3 * dpr;
    for (let py = 0, i = 0; py < N; py++) {
      const v = (c - py - 0.5) / rad;
      for (let px = 0; px < N; px++, i += 4) {
        const u = (px + 0.5 - c) / rad, d2 = u * u + v * v;
        if (d2 > 1) { data[i + 3] = 0; continue; }
        const w = Math.sqrt(1 - d2);
        const x = u * rx[0] + v * ry[0] + w * rz[0];
        const y = u * rx[1] + v * ry[1] + w * rz[1];
        const z = u * rx[2] + v * ry[2] + w * rz[2];
        const x2 = x * x, y2 = y * y, z2 = z * z;
        const t = (-Math.log2((1 + x2 * x2 + y2 * y2 + z2 * z2) / 2) / MMAX) * BANDS;
        const band = Math.min(BANDS - 1, t | 0);
        let s = band / (BANDS - 1);
        if (band > 0 && t - band < 0.09) s = Math.min(1, s + 0.28);
        const limb = 0.84 + 0.16 * w;
        data[i] = (paper[0] + (ink[0] - paper[0]) * s) * limb;
        data[i + 1] = (paper[1] + (ink[1] - paper[1]) * s) * limb;
        data[i + 2] = (paper[2] + (ink[2] - paper[2]) * s) * limb;
        data[i + 3] = 255 * clamp((1 - Math.sqrt(d2)) * rad * 0.9);
      }
    }
    ctx.putImageData(img, 0, 0);

    ctx.save();
    ctx.scale(dpr, dpr);
    const C = CSS / 2, R = CSS / 2 - 3;
    ctx.strokeStyle = `rgb(${dark})`;
    ctx.fillStyle = `rgb(${dark})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(C, C, R, 0, 2 * Math.PI); ctx.stroke();
    ctx.font = '13px "Courier Prime", "Courier New", monospace';
    ctx.textBaseline = 'middle';
    const axes = [[[0, 0, 1], '|0⟩'], [[0, 0, -1], '|1⟩'], [[1, 0, 0], '|+⟩'], [[-1, 0, 0], '|−⟩'], [[0, 1, 0], '|+i⟩'], [[0, -1, 0], '|−i⟩']];
    for (const [p, name] of axes) {
      if (dot(p, rz) < 0.12) continue;
      const sx = C + dot(p, rx) * R, sy = C - dot(p, ry) * R;
      ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, 2 * Math.PI); ctx.fill();
      ctx.textAlign = sx > C ? 'right' : 'left';
      ctx.fillText(name, sx + (sx > C ? -8 : 8), sy);
    }
    const mark = hover || [C, C];
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mark[0] - 9, mark[1]); ctx.lineTo(mark[0] - 3, mark[1]);
    ctx.moveTo(mark[0] + 3, mark[1]); ctx.lineTo(mark[0] + 9, mark[1]);
    ctx.moveTo(mark[0], mark[1] - 9); ctx.lineTo(mark[0], mark[1] - 3);
    ctx.moveTo(mark[0], mark[1] + 3); ctx.lineTo(mark[0], mark[1] + 9);
    ctx.stroke();
    ctx.restore();

    let p = rz;
    if (hover) {
      const u = (hover[0] - C) / R, v = (C - hover[1]) / R, w = Math.sqrt(Math.max(0, 1 - u * u - v * v));
      p = [u * rx[0] + v * ry[0] + w * rz[0], u * rx[1] + v * ry[1] + w * rz[1], u * rx[2] + v * ry[2] + w * rz[2]];
    }
    out.innerHTML =
      `<span>(<i>x</i>, <i>y</i>, <i>z</i>) = (${signed(p[0])}, ${signed(p[1])}, ${signed(p[2])})</span>` +
      `<span><i>M</i><sub>NL</sub> = <b>${Math.max(0, magic(p)).toFixed(3)}</b></span>` +
      `<span>All 15 two-part cuts: <b>0</b></span>`;
    drawStrip();
  }

  // The rotation of Corollary 8: (x, y, z) = (cos phi, sin phi, 0).
  function drawStrip() {
    const W = 280, H = 96, L = 8, Rr = 272, base = 78, top = 16;
    const yOf = (m) => base - (m / 0.45) * (base - top);
    const curve = (f) => -Math.log2(1 - 0.25 * Math.sin(2 * f) ** 2);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, W, H);
    sctx.font = '11px "Courier Prime", "Courier New", monospace';
    sctx.fillStyle = cssVar(root, '--ink');
    sctx.textBaseline = 'alphabetic';
    sctx.fillText('WHOLE STATE', L, 11);
    sctx.fillText('EVERY TWO-PART CUT', L, H - 3);
    sctx.strokeStyle = cssVar(root, '--ink');
    sctx.lineWidth = 2.4;
    sctx.beginPath(); sctx.moveTo(L, base); sctx.lineTo(Rr, base); sctx.stroke();
    sctx.strokeStyle = cssVar(root, '--accent');
    sctx.lineWidth = 2;
    sctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const f = (i / 120) * Math.PI, x = L + (i / 120) * (Rr - L);
      i ? sctx.lineTo(x, yOf(curve(f))) : sctx.moveTo(x, yOf(curve(f)));
    }
    sctx.stroke();
    if (phi !== null) {
      const x = L + (phi / Math.PI) * (Rr - L);
      sctx.fillStyle = cssVar(root, '--ink');
      sctx.beginPath(); sctx.arc(x, yOf(curve(phi)), 4, 0, 2 * Math.PI); sctx.fill();
      sctx.beginPath(); sctx.arc(x, base, 4, 0, 2 * Math.PI); sctx.fill();
    }
  }

  // Dragging.
  let dragging = false, lx = 0, ly = 0, anim = 0;
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * (CSS / b.width), (e.clientY - b.top) * (CSS / b.height)]; };
  canvas.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(anim); phi = null;
    dragging = true; hover = null; [lx, ly] = [e.clientX, e.clientY];
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const a = (e.clientX - lx) / 110, b = (e.clientY - ly) / 110;
      [lx, ly] = [e.clientX, e.clientY];
      const nx = [0, 1, 2].map((i) => Math.cos(a) * rx[i] + Math.sin(a) * rz[i]);
      rz = [0, 1, 2].map((i) => Math.cos(a) * rz[i] - Math.sin(a) * rx[i]);
      rx = nx;
      const ny = [0, 1, 2].map((i) => Math.cos(b) * ry[i] - Math.sin(b) * rz[i]);
      rz = [0, 1, 2].map((i) => Math.cos(b) * rz[i] + Math.sin(b) * ry[i]);
      ry = ny;
      square(); draw();
    } else if (e.pointerType === 'mouse') {
      const p = local(e), C = CSS / 2;
      hover = Math.hypot(p[0] - C, p[1] - C) < C - 5 ? p : null;
      draw();
    }
  });
  const stop = () => { dragging = false; };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; draw(); } });

  // Bring a named state to the front.
  function face(target, then) {
    cancelAnimationFrame(anim); phi = null; hover = null;
    const from = rz.slice(), t0 = performance.now(), ms = reduceMotion ? 1 : 520;
    const tick = (now) => {
      const t = clamp((now - t0) / ms), k = t * t * (3 - 2 * t);
      rz = unit([0, 1, 2].map((i) => from[i] + (target[i] - from[i]) * k));
      if (Math.abs(dot(ry, rz)) > 0.98) ry = rx.slice();
      square(); draw();
      if (t < 1) anim = requestAnimationFrame(tick);
      else if (then) then();
    };
    anim = requestAnimationFrame(tick);
  }
  wrap.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => face(unit(b.dataset.go.split(',').map(Number)))));

  wrap.querySelector('[data-play]').addEventListener('click', () => {
    face([1, 0, 0], () => {
      const t0 = performance.now(), ms = reduceMotion ? 1 : 7000;
      const tick = (now) => {
        const t = clamp((now - t0) / ms);
        phi = t * Math.PI;
        rz = [Math.cos(phi), Math.sin(phi), 0]; ry = [0, 0, 1]; rx = cross(ry, rz);
        draw();
        if (t < 1) anim = requestAnimationFrame(tick);
      };
      anim = requestAnimationFrame(tick);
    });
  });

  document.addEventListener('lights', drawStrip);
  draw();
}

/* ---------------------------------------------------------- Penrose diagram */

function penrose(root) {
  const S = 300, P = 44, W = S + 2 * P;
  const X = (x) => P + ((x + 1) / 2) * S, Y = (t) => P + ((1 - t) / 2) * S;
  const wavy = (t) => {
    let d = `M${X(-1)} ${Y(t)}`;
    for (let i = 0; i < 24; i++) {
      const x1 = -1 + (2 * (i + 1)) / 24, xm = x1 - 1 / 24;
      d += `Q${X(xm).toFixed(1)} ${Y(t) + (i % 2 ? 5 : -5)} ${X(x1).toFixed(1)} ${Y(t)}`;
    }
    return d;
  };
  root.insertAdjacentHTML('beforeend', `
    <svg class="penrose" viewBox="0 0 ${W} ${W}">
      <path class="pn-inside" d="M${X(-1)} ${Y(1)}L${X(0)} ${Y(0)}L${X(1)} ${Y(1)}Z"/>
      <path class="pn-sing" d="${wavy(1)}"/>
      <path class="pn-sing" d="${wavy(-1)}"/>
      <path class="pn-wall" d="M${X(-1)} ${Y(-1)}V${Y(1)}M${X(1)} ${Y(-1)}V${Y(1)}"/>
      <path class="pn-horizon" d="M${X(-1)} ${Y(-1)}L${X(1)} ${Y(1)}M${X(-1)} ${Y(1)}L${X(1)} ${Y(-1)}"/>
      <text class="pn-label" x="${X(0)}" y="${Y(1) - 14}" text-anchor="middle">SINGULARITY</text>
      <text class="pn-label" transform="translate(${X(-1) - 14} ${Y(0)}) rotate(-90)" text-anchor="middle">LEFT SIDE</text>
      <text class="pn-label" transform="translate(${X(1) + 14} ${Y(0)}) rotate(90)" text-anchor="middle">RIGHT SIDE</text>
      <text class="pn-label pn-label--dim" transform="translate(${X(0.5) + 9} ${Y(-0.5) + 2}) rotate(45)" text-anchor="middle">HORIZON</text>
      <text class="pn-label pn-label--dim" x="${X(-1)}" y="${Y(-1) + 30}">TIME RUNS UP. LIGHT TRAVELS AT 45&#176;.</text>
      <path class="pn-ray pn-ray--l"/>
      <path class="pn-ray pn-ray--r"/>
      <g class="pn-meet"><circle r="9"/><path d="M-15 0H15M0-15V15"/></g>
      <circle class="pn-handle pn-handle--l" r="9" cx="${X(-1)}" tabindex="0" role="slider" aria-label="When the left pulse is sent" aria-valuemin="-0.94" aria-valuemax="0.94"/>
      <circle class="pn-handle pn-handle--r" r="9" cx="${X(1)}" tabindex="0" role="slider" aria-label="When the right pulse is sent" aria-valuemin="-0.94" aria-valuemax="0.94"/>
    </svg>
    <p class="readout" aria-live="polite"></p>`);

  const svg = root.querySelector('svg'), out = root.querySelector('.readout');
  const rayL = svg.querySelector('.pn-ray--l'), rayR = svg.querySelector('.pn-ray--r');
  const meet = svg.querySelector('.pn-meet');
  const hL = svg.querySelector('.pn-handle--l'), hR = svg.querySelector('.pn-handle--r');
  const state = { L: -0.55, R: -0.2 };
  // Boundary time for a height T on the diagram: sin(T pi/2) = tanh(t), in units of beta / 2 pi.
  const clockTime = (T) => Math.atanh(Math.sin((T * Math.PI) / 2));

  function update() {
    const { L, R } = state;
    hL.setAttribute('cy', Y(L)); hR.setAttribute('cy', Y(R));
    hL.setAttribute('aria-valuenow', L.toFixed(2)); hR.setAttribute('aria-valuenow', R.toFixed(2));
    rayL.setAttribute('d', `M${X(-1)} ${Y(L)}L${X(-L)} ${Y(1)}`);
    rayR.setAttribute('d', `M${X(1)} ${Y(R)}L${X(R)} ${Y(1)}`);
    const tl = clockTime(L), tr = clockTime(R), sum = tl + tr;
    const meets = L + R < 0;
    meet.style.display = meets ? '' : 'none';
    if (meets) meet.setAttribute('transform', `translate(${X((R - L) / 2)} ${Y(1 + (L + R) / 2)})`);
    svg.classList.toggle('is-meeting', meets);
    out.innerHTML =
      `<span><i>t</i><sub>L</sub> = ${signed(tl)}</span><span><i>t</i><sub>R</sub> = ${signed(tr)}</span>` +
      `<span><i>t</i><sub>L</sub> + <i>t</i><sub>R</sub> = ${signed(sum)}</span>` +
      `<span><b>${meets ? 'The pulses meet inside.' : 'The singularity gets there first.'}</b></span>`;
  }

  const heightAt = (e) => {
    const b = svg.getBoundingClientRect();
    return clamp(1 - (2 * ((e.clientY - b.top) * (W / b.height) - P)) / S, -0.94, 0.94);
  };
  for (const [handle, key] of [[hL, 'L'], [hR, 'R']]) {
    handle.addEventListener('pointerdown', (e) => { handle.setPointerCapture(e.pointerId); handle.classList.add('is-held'); e.preventDefault(); });
    handle.addEventListener('pointermove', (e) => { if (handle.hasPointerCapture(e.pointerId)) { state[key] = heightAt(e); update(); } });
    handle.addEventListener('pointerup', () => handle.classList.remove('is-held'));
    handle.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 0.04 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -0.04 : 0;
      if (!d) return;
      e.preventDefault();
      state[key] = clamp(state[key] + d, -0.94, 0.94); update();
    });
  }
  update();
}

/* --------------------------------------------------------------- Moon burn */

function burn(root) {
  const MU = 398600.4418, RE = 6378.137, R0 = RE + 185, MOON = 384400;
  const v0 = Math.sqrt(MU / R0);
  const speedFor = (far) => Math.sqrt(MU * (2 / R0 - 2 / (R0 + far)));
  const farPoint = (dv) => {
    const inv = 2 / R0 - (v0 + dv) ** 2 / MU; // 1 / a
    return inv <= 0 ? Infinity : 2 / inv - R0;
  };
  const aim = Math.round((speedFor(MOON) - v0) * 1000) / 1000;
  const W = 560, H = 250, cx = 54, cy = 125, k = 440 / MOON;

  const wrap = add(root, `
    <div class="burn">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Earth on the left, the Moon's distance on the right, and the orbit the burn produces.">
        <circle class="bn-moonpath" cx="${cx}" cy="${cy}" r="${MOON * k}"/>
        <path class="bn-ghost" data-ghost="-1"/>
        <path class="bn-ghost" data-ghost="1"/>
        <path class="bn-orbit"/>
        <circle class="bn-earth" cx="${cx}" cy="${cy}" r="${RE * k}"/>
        <circle class="bn-moon" cx="${cx + MOON * k}" cy="${cy}" r="4"/>
        <text class="bn-label" x="${cx + MOON * k - 8}" y="${cy - 12}" text-anchor="end">MOON&#8217;S DISTANCE</text>
        <text class="bn-label" x="${cx}" y="${cy + 26}" text-anchor="middle">EARTH</text>
      </svg>
      <label class="slider"><span>Burn <b data-dv></b> km/s</span>
        <input type="range" min="3.000" max="3.240" step="0.001" value="${aim}"></label>
      <p class="readout" aria-live="polite"></p>
      <p class="chips"><button type="button" data-aim>Aim for the Moon&rsquo;s distance</button></p>
    </div>`);
  const input = wrap.querySelector('input'), out = wrap.querySelector('.readout');
  const orbit = wrap.querySelector('.bn-orbit');
  const ghosts = [...wrap.querySelectorAll('.bn-ghost')];

  function conic(dv) {
    const v = v0 + dv, e = (R0 * v * v) / MU - 1, p = R0 * (1 + e);
    const lim = e < 1 ? Math.PI : Math.acos(-1 / e) - 0.002;
    let d = '', pen = false;
    for (let i = 0; i <= 360; i++) {
      const nu = -lim + (2 * lim * i) / 360, r = p / (1 + e * Math.cos(nu));
      if (r < 0 || r > 2.4 * MOON) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${(cx - r * Math.cos(nu) * k).toFixed(1)} ${(cy + r * Math.sin(nu) * k).toFixed(1)}`;
      pen = true;
    }
    return d + (e < 1 ? 'Z' : '');
  }
  const say = (far) => (far === Infinity ? 'never comes back' : `${km(far)} km`);

  function update() {
    const dv = +input.value;
    wrap.querySelector('[data-dv]').textContent = dv.toFixed(3);
    orbit.setAttribute('d', conic(dv));
    ghosts.forEach((g) => g.setAttribute('d', conic(dv + 0.005 * +g.dataset.ghost)));
    const far = farPoint(dv), lo = farPoint(dv - 0.005), hi = farPoint(dv + 0.005);
    out.innerHTML =
      `<span>Far point: <b>${say(far)}</b>${far === Infinity ? '' : ' from Earth&rsquo;s centre'}</span>` +
      `<span>5 m/s slower: ${say(lo)}</span><span>5 m/s faster: ${say(hi)}</span>` +
      (hi !== Infinity ? `<span>A 10 m/s spread in the burn moves the far point by <b>${km(hi - lo)} km</b>.</span>` : '');
  }
  input.addEventListener('input', update);
  wrap.querySelector('[data-aim]').addEventListener('click', () => { input.value = aim; update(); });
  update();
}

/* ---------------------------------------------------------- Newton's cannon */

function cannon(root) {
  const MU = 398600.4418, RE = 6371, R0 = RE + 400, CSS = 300;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const wrap = add(root, `
    <div class="cannon">
      <canvas width="${CSS * dpr}" height="${CSS * dpr}" role="img" aria-label="The Earth with a cannon above it and the path of the shot."></canvas>
      <div class="cannon__side">
        <label class="slider"><span>Fired sideways at <b data-v></b> km/s</span>
          <input type="range" min="5" max="11.5" step="0.1" value="7.3"></label>
        <fieldset class="guess"><legend>Your prediction</legend>
          <label><input type="radio" name="guess" value="falls"> It hits the ground</label>
          <label><input type="radio" name="guess" value="orbits"> It stays in orbit</label>
          <label><input type="radio" name="guess" value="escapes"> It never comes back</label>
        </fieldset>
        <p class="chips"><button type="button" data-fire disabled>Fire</button></p>
        <p class="readout" aria-live="polite">Pick a prediction first.</p>
      </div>
    </div>`);
  const canvas = wrap.querySelector('canvas'), ctx = canvas.getContext('2d');
  const input = wrap.querySelector('input[type=range]'), fire = wrap.querySelector('[data-fire]');
  const out = wrap.querySelector('.readout');
  let accent = cssVar(root, '--accent'), ink = cssVar(root, '--ink');
  let lastShot;
  document.addEventListener('lights', () => {
    accent = cssVar(root, '--accent');
    ink = cssVar(root, '--ink');
    paint(...lastShot);
  });
  const words = { falls: 'hit the ground', orbits: 'stay in orbit', escapes: 'never come back' };
  let run = 0;

  function fly(v) {
    // Velocity Verlet, with the step stretched far from the Earth.
    let x = 0, y = R0, vx = v, vy = 0, swept = 0, last = Math.PI / 2;
    const pts = [[x, y]];
    const acc = (px, py) => { const r3 = Math.hypot(px, py) ** 3; return [(-MU * px) / r3, (-MU * py) / r3]; };
    let [ax, ay] = acc(x, y), end = 'orbits';
    for (let i = 0; i < 400000; i++) {
      const r = Math.hypot(x, y), dt = 2 * Math.max(1, (r / R0) ** 1.5);
      x += vx * dt + 0.5 * ax * dt * dt; y += vy * dt + 0.5 * ay * dt * dt;
      const [bx, by] = acc(x, y);
      vx += 0.5 * (ax + bx) * dt; vy += 0.5 * (ay + by) * dt; ax = bx; ay = by;
      const ang = Math.atan2(y, x);
      let d = last - ang; if (d < -Math.PI) d += 2 * Math.PI; if (d > Math.PI) d -= 2 * Math.PI;
      swept += d; last = ang;
      if (i % 4 === 0) pts.push([x, y]);
      if (Math.hypot(x, y) <= RE) { end = 'falls'; pts.push([x, y]); break; }
      if (swept >= 2 * Math.PI) { pts.push([x, y]); break; }
      // A large, bound ellipse can also reach 60 Earth radii.
      if (v*v >= 2*MU/R0 && Math.hypot(x, y) > 60 * RE) { end = 'escapes'; break; }
    }
    return { pts, end, swept };
  }

  function paint(pts, upTo, scale) {
    lastShot = [pts, upTo, scale];
    const c = CSS / 2, cy = CSS * 0.56;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CSS, CSS);
    ctx.fillStyle = accent; ctx.globalAlpha = 0.16;
    ctx.beginPath(); ctx.arc(c, cy, RE * scale, 0, 2 * Math.PI); ctx.fill();
    ctx.globalAlpha = 1; ctx.strokeStyle = ink; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c, cy - RE * scale); ctx.lineTo(c, cy - R0 * scale); ctx.stroke();
    ctx.fillStyle = ink; ctx.fillRect(c - 5, cy - R0 * scale - 2.5, 10, 5);
    if (!pts) return;
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= upTo; i++) {
      const px = c + pts[i][0] * scale, py = cy - pts[i][1] * scale;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
    const p = pts[upTo];
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(c + p[0] * scale, cy - p[1] * scale, 3.6, 0, 2 * Math.PI); ctx.fill();
  }

  const reset = () => {
    run++;
    wrap.querySelector('[data-v]').textContent = (+input.value).toFixed(1);
    wrap.querySelectorAll('input[type=radio]').forEach((r) => { r.checked = false; });
    fire.disabled = true;
    out.textContent = 'Pick a prediction first.';
    paint(null, 0, 0.0185);
  };
  input.addEventListener('input', reset);
  wrap.querySelectorAll('input[type=radio]').forEach((r) => r.addEventListener('change', () => {
    fire.disabled = false; out.textContent = 'Now fire.';
  }));

  fire.addEventListener('click', () => {
    const guess = wrap.querySelector('input[type=radio]:checked');
    if (!guess) return;
    const v = +input.value, id = ++run;
    const { pts, end, swept } = fly(v);
    const reach = Math.min(4.6 * RE, pts.reduce((m, p) => Math.max(m, Math.hypot(p[0], p[1])), 0));
    const scale = Math.min(0.0185, (CSS * 0.42) / reach);
    const energy = (v * v) / 2 - MU / R0;
    let result;
    if (end === 'falls') result = `It hit the ground ${km(RE * swept)} km downrange.`;
    else if (end === 'escapes') result = `It never comes back. Far away it is still doing ${Math.sqrt(2 * energy).toFixed(1)} km/s.`;
    else {
      const a = -MU / (2 * energy), h = R0 * v, e = Math.sqrt(Math.max(0, 1 + (2 * energy * h * h) / (MU * MU)));
      result = `It stays in orbit, between ${km(a * (1 - e) - RE)} and ${km(a * (1 + e) - RE)} km up.`;
    }
    const verdict = guess.value === end ? 'You predicted that.' : `You predicted it would ${words[guess.value]}.`;
    fire.disabled = true;
    const t0 = performance.now(), ms = reduceMotion ? 1 : 2600;
    const tick = (now) => {
      if (id !== run) return;
      const t = clamp((now - t0) / ms);
      paint(pts, Math.round(t * (pts.length - 1)), scale);
      if (t < 1) requestAnimationFrame(tick);
      else out.innerHTML = `<span><b>${result}</b></span><span>${verdict}</span><span>Change the speed to go again.</span>`;
    };
    out.textContent = '';
    requestAnimationFrame(tick);
  });
  reset();
}

/* ------------------------------------------------------- 72 cases (v2 paper) */

function cases(root) {
  const groups = [
    { key: 'claimed', n: 26, name: 'Claimed', text: 'The later result is one of the run&rsquo;s own numbered claims.' },
    { key: 'lost', n: 33, name: 'Lost on the way', text: 'Lost at one of four places: no question was written about it; a question was listed and no work done; the work did not get there; or the result sat in the run&rsquo;s own files and was never claimed.' },
    { key: 'split', n: 13, name: 'Readers disagree', text: 'The two readers put the case in different places, so it is not counted either way.' },
  ];
  const cells = groups.map((g) => `<i class="case case--${g.key}"></i>`.repeat(g.n)).join('');
  const wrap = add(root, `
    <div class="cases">
      <div class="cases__grid" role="img" aria-label="72 cases: 26 claimed, 33 lost on the way, 13 where the readers disagree.">${cells}</div>
      <p class="chips">${groups.map((g, i) => `<button type="button" data-g="${i}" aria-pressed="false"><b>${g.n}</b> ${g.name}</button>`).join('')}</p>
      <p class="readout"></p>
    </div>`);
  const out = wrap.querySelector('.readout');
  let shown = -1;
  const show = (i) => {
    shown = i === shown ? -1 : i;
    if (shown < 0) delete wrap.dataset.show; else wrap.dataset.show = groups[shown].key;
    wrap.querySelectorAll('[data-g]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.g === shown)));
    out.innerHTML = `<span>${shown < 0 ? 'Pick a group to see what it means.' : groups[shown].text}</span>`;
  };
  wrap.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => show(+b.dataset.g)));
  show(-1);
}

/* ------------------------------------------------- seven designs (v1 paper) */

function tally(root) {
  const items = [...root.querySelectorAll('.tally li')], count = root.querySelector('[data-tally-count]');
  const again = add(root, '<p class="chips"><button type="button">Run them again</button></p>').firstElementChild;
  let run = 0;
  const play = () => {
    const id = ++run;
    root.classList.add('is-live');
    items.forEach((li) => li.classList.remove('is-out'));
    count.textContent = items.length;
    items.forEach((li, i) => setTimeout(() => {
      if (id !== run) return;
      li.classList.add('is-out');
      count.textContent = items.length - i - 1;
    }, reduceMotion ? 0 : 500 + i * 420));
  };
  again.addEventListener('click', play);
  play();
}

/* ------------------------------------------------------ merged pull requests */

function merged(root) {
  const work = root.closest('.work');
  root.querySelectorAll('td[data-n]').forEach((td) => td.style.setProperty('--n', td.dataset.n));
  const url = 'https://api.github.com/search/issues?q=author%3Adlowzzxx+is%3Apr+is%3Amerged+-user%3Adlowzzxx&per_page=100';
  fetch(url, { headers: { Accept: 'application/vnd.github+json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((data) => {
      if (!data.items || data.items.length !== data.total_count) return;
      const by = new Map();
      for (const it of data.items) {
        const name = it.repository_url.replace('https://api.github.com/repos/', '');
        by.set(name, (by.get(name) || 0) + 1);
      }
      const rows = [...by].sort((a, b) => b[1] - a[1]);
      const big = rows.filter((r) => r[1] > 1), ones = rows.length - big.length;
      const numerals = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
      root.style.setProperty('--max', Math.max(ones, rows[0]?.[1] || 1));
      const body = big.map(([n, c]) => `<tr><th scope="row">${n}</th><td style="--n:${c}">${c}</td></tr>`).join('') +
        (ones ? `<tr><th scope="row">${(numerals[ones] || ones).toString().toLowerCase()} others, one each</th><td style="--n:${ones}">${ones}</td></tr>` : '');
      root.querySelector('tbody').innerHTML = body;
      work.querySelector('[data-pr-count]').textContent = data.total_count;
      work.querySelector('[data-pr-repos]').textContent = rows.length;
      work.querySelector('[data-pr-stamp]').textContent = 'Counted from GitHub just now.';
    })
    .catch(() => { /* offline or rate-limited: the printed count stands */ });
}

/* ------------------------------------------------------------------ mounting */

const makers = { globe, penrose, burn, cannon, cases, tally, merged };

export function mount(scope) {
  const list = scope.matches && scope.matches('[data-instrument]') ? [scope] : [...scope.querySelectorAll('[data-instrument]')];
  for (const el of list) {
    if (el.dataset.mounted) continue;
    el.dataset.mounted = 'true';
    try { makers[el.dataset.instrument]?.(el); } catch (err) { console.error('instrument failed:', el.dataset.instrument, err); }
  }
}
