// A thin Keplerian disk seen from infinity. Lengths in Schwarzschild radii.
// See J.-P. Luminet, A&A 75 (1979), 228. The orbit equation is physical.
// The radial emissivity, stipple, palette and exposure are illustrative.
const pi = Math.PI;
const turns = 3, steps = 160, stride = steps*turns + 2, samples = 256;

// Cache inverse radius along each null geodesic. Spherical symmetry means
// that changing the viewpoint only changes where a ray crosses the disk.
// u = 1/r, u'' = 3u²/2 - u, u(0) = 0 and u'(0) = 1/b.
function trace() {
  const d = pi / steps, a = u => u * (1.5*u - 1);
  const table = new Float32Array(16 * samples * stride);
  for (let i = 1; i < table.length/stride; i++) {
    let u = 0, v = samples / i;
    const start = i*stride;
    for (let j = 1; j < stride; j++) {
      const k = a(u), l = a(u + d*v/2);
      const m = a(u + d*v/2 + d*d*k/4), n = a(u + d*v + d*d*l/2);
      u += v*d + d*d*(k + l + m)/6;
      v += d*(k + 2*l + 2*m + n)/6;
      if (u <= 0) break; // escaped
      if (u >= 1) {
        // Leave captured rays inside the horizon when interpolating.
        table.fill(1, start+j, start+stride);
        break;
      }
      table[start + j] = u;
    }
  }
  return table;
}

function smooth(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x*x*(3-2*x);
}

// A fixed screen of ink grains. Reuse the same ones as the plate tilts.
function grain(length) {
  const dots = new Float32Array(length);
  let s = 1987;
  for (let i = 0; i < length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    dots[i] = (s >>> 0)/4294967296;
  }
  return dots;
}

// Emission depends only on radius. Sample it once to keep the drag responsive.
function emission() {
  const curve = new Float32Array(12289);
  for (let i = 3072; i < curve.length; i++) {
    const r = i/1024;
    const edge = smooth((r-3)*3.5) * smooth((12-r)*.18);
    const rings = 1 + .135*Math.sin(r*28 + Math.sin(r*17)) +
      .13*Math.sin(r*72) + .08*Math.sin(r*131);
    curve[i] = (3/r)**2.45 * (1-1.5/r)**2 * edge * rings;
  }
  return curve;
}
const light = emission();

function expose(image, noise, paths, degrees, dark) {
  const { width, height, data } = image;
  const tilt = degrees * pi / 180, sin = Math.sin(tilt), cos = Math.cos(tilt);
  const scale = (12.4 + 14.1*sin*sin) / height;
  const offset = (.12+3.5*sin)*cos*cos;
  const c = Math.cos(.115), s = Math.sin(.115);
  for (let j = 0, p = 0; j < height; j++) {
    const v = (height/2 - j - .5) * scale + offset;
    for (let i = 0; i < width; i++, p += 4) {
      const h = (i+.5-width/2)*scale;
      const x = h*c + v*s, y = v*c - h*s, b = Math.sqrt(x*x + y*y);
      data[p+3] = 0;
      if (b > 13.5 || b < .04) continue;
      // n.r = 0 at this angle and at every subsequent half-orbit.
      const t = Math.atan2(b*sin, -y*cos) * steps/pi;
      const k = Math.floor(t), f = t-k;
      const q = b*samples, iq = Math.floor(q), g = q-iq;
      let ptr = iq*stride + k;
      for (let lap = 0; lap < turns; lap++, ptr += steps) {
        const u = (1-g)*((1-f)*paths[ptr]+f*paths[ptr+1]) +
          g*((1-f)*paths[ptr+stride]+f*paths[ptr+stride+1]);
        if (u <= 0) break;
        if (u > 1/3 || u < 1/12) continue;
        // Circular emitter with g = sqrt(1-1.5u)/D. Intensity scales as g^4.
        const D = 1+x*cos*u*Math.sqrt(.5*u);
        const flux = light[Math.round(1024/u)]/(D*D*D*D);
        const dot = noise[p>>2];
        if (dark) {
          const heat = Math.sqrt(flux) * (1.18 + dot*.39);
          data[p] = Math.min(255, 248 + heat*8);
          data[p+1] = 85 + 155*heat;
          data[p+2] = 32 + 160*heat;
          data[p+3] = 255*smooth(heat*1.95);
        } else {
          const density = 1 - 1/(1+5*flux);
          data[p] = 20; data[p+1] = 19; data[p+2] = 17;
          data[p+3] = 255*smooth((density - dot)*10 + .5);
        }
        break;
      }
    }
  }
}

export function mountDisk(plate) {
  const canvas = plate.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) { plate.hidden = true; return; }
  const slider = plate.querySelector('input'), value = plate.querySelector('output');
  const initial = slider.valueAsNumber;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let paths, frame, drag, animation, buffers, sharpen;
  let angle = initial;

  function paint(now) {
    frame = 0;
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    paths ??= trace();
    if (animation) {
      const t = Math.max(0, Math.min(1, (now-animation.start)/460));
      setAngle(animation.from + (animation.to-animation.from)*smooth(t));
      if (t < 1) request();
      else animation = null;
    }
    // Lower resolution only while moving. No continuous animation when idle.
    const ratio = animation || drag?.moved || sharpen ? .88 : 1.75;
    const width = Math.round(canvas.clientWidth*ratio), height = Math.round(canvas.clientHeight*ratio);
    if (width !== canvas.width || height !== canvas.height || !buffers) {
      canvas.width = width;
      canvas.height = height;
      buffers = [ctx.createImageData(width, height), grain(width*height)];
    }
    expose(...buffers, paths, angle, document.documentElement.dataset.theme === 'night');
    ctx.putImageData(buffers[0], 0, 0);
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function setAngle(n) {
    angle = Math.max(1, Math.min(90, n));
    slider.value = Math.round(angle);
    const label = slider.value + '°';
    value.textContent = label;
    slider.setAttribute('aria-valuetext', label + ' above the disk');
  }
  function go(to) {
    if (media.matches) setAngle(to);
    else animation = {from:angle, to, start:performance.now()};
    request();
  }
  slider.addEventListener('input', () => {
    animation = null;
    clearTimeout(sharpen);
    sharpen = setTimeout(() => { sharpen = 0; request(); }, 90);
    setAngle(slider.valueAsNumber);
    request();
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary) return;
    animation = null;
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, from:angle};
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x, dy = drag.y - e.clientY;
    if (!drag.moved && Math.hypot(dx,dy) < 4) return;
    drag.moved = true;
    const travel = e.pointerType === 'touch' ? dx : dx + dy;
    setAngle(drag.from + travel * 155/canvas.clientWidth);
    request();
  });
  canvas.addEventListener('pointerup', e => {
    if (drag?.id === e.pointerId && !drag.moved) go(Math.abs(angle-initial) < 1 ? 80 : initial);
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    request();
  });
  plate.querySelector('[data-reset-tilt]').addEventListener('click', () => go(initial));
  new ResizeObserver(request).observe(canvas);
  document.addEventListener('lights', request);
  setAngle(initial);
  request();
}
