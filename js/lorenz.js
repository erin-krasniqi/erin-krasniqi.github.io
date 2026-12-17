// Integrate the Lorenz system once, then rotate the same orbit in 3D.
// A fixed step and starting point keep the print identical between visits.
const dt = .006;
const count = 35000;
const yaw0 = .84;
const pitch0 = -.34;
const roll = -.10;

function orbit(delta = 0, length = count) {
  const points = new Float32Array(length * 3);
  const slope = (x, y, z) => [10 * (y - x), x * (28 - z) - y, x * y - 8 * z / 3];
  let x = 1, y = 1, z = 1;
  for (let i = -2300; i < length; i++) {
    if (i === 0) x += delta;
    const a = slope(x, y, z);
    const b = slope(x + dt*a[0]/2, y + dt*a[1]/2, z + dt*a[2]/2);
    const c = slope(x + dt*b[0]/2, y + dt*b[1]/2, z + dt*b[2]/2);
    const d = slope(x + dt*c[0], y + dt*c[1], z + dt*c[2]);
    x += dt / 6 * (a[0] + 2*b[0] + 2*c[0] + d[0]);
    y += dt / 6 * (a[1] + 2*b[1] + 2*c[1] + d[1]);
    z += dt / 6 * (a[2] + 2*b[2] + 2*c[2] + d[2]);
    if (i < 0) continue;
    points[3*i] = x;
    points[3*i+1] = y;
    points[3*i+2] = z - 25;
  }
  return points;
}

export function plotLorenz(figure) {
  const canvas = figure.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const hint = figure.querySelector('.hint-drag');
  const reset = figure.querySelector('[data-recenter]');
  const run = figure.querySelector('[data-run]');
  const caption = figure.querySelector('[data-caption]');
  const status = figure.querySelector('[data-comparison]');
  const points = orbit();
  const projected = new Float32Array(count * 2);
  let yaw = yaw0, pitch = pitch0, frame, drag;
  // Keep the print still behind the moving paths. Only changes of viewpoint
  // or resolution invalidate this layer.
  const base = document.createElement('canvas');
  const pen = base.getContext('2d');
  const end = 5600;
  const second = new Float32Array((end + 1) * 2);
  let companion, previous, running = false, time = 0, dirty = true;
  figure.hidden = false;

  function drawOrbit(w, h) {
    dirty = false;
    base.width = w;
    base.height = h;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
    for (let i = 0; i < count; i++) {
      const x = points[3*i], y = points[3*i+1], z = points[3*i+2];
      const u = x*cy + y*sy, v = (x*sy - y*cy)*sp - z*cp;
      const a = u*cr - v*sr, b = u*sr + v*cr;
      projected[2*i] = a;
      projected[2*i+1] = b;
      xMin = Math.min(xMin, a);
      xMax = Math.max(xMax, a);
      yMin = Math.min(yMin, b);
      yMax = Math.max(yMax, b);
    }
    const scale = Math.min(.98*w / (xMax - xMin), .96*h / Math.max(42, yMax - yMin));
    if (companion) {
      for (let i = 0; i <= end; i++) {
        const x = companion[3*i], y = companion[3*i+1], z = companion[3*i+2];
        const u = x*cy + y*sy, v = (x*sy - y*cy)*sp - z*cp;
        second[2*i] = u*cr - v*sr;
        second[2*i+1] = u*sr + v*cr;
      }
    }
    pen.translate((w - (xMax+xMin)*scale)/2, (h - (yMax+yMin)*scale)/2);
    pen.scale(scale, scale);
    const ink = pen.createLinearGradient(xMin, 0, xMax, 0);
    for (const [at, color] of [
      [0, '#05a0ed'], [.21, '#0055ff'], [.41, '#1424a4'], [.5, '#681f85'],
      [.59, '#ca154a'], [.8, '#ff3212'], [1, '#ff9600']
    ]) ink.addColorStop(at, color);
    pen.strokeStyle = ink;
    pen.globalAlpha = .74;
    pen.lineWidth = .07;
    pen.lineJoin = 'round';
    for (let start = 0; start < count - 1; start += 100) {
      pen.beginPath();
      pen.moveTo(projected[2*start], projected[2*start+1]);
      for (let i = start + 1; i <= start + 100 && i < count; i++) {
        pen.lineTo(projected[2*i], projected[2*i+1]);
      }
      pen.stroke();
    }
  }

  function trace(path, index, color) {
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = .32;
    ctx.beginPath();
    for (let i = Math.max(0, index - 330); i <= index; i++) {
      ctx.lineTo(path[i*2], path[i*2+1]);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(path[index*2], path[index*2+1], .68, 0, Math.PI * 2);
    ctx.fill();
  }

  function paint(now) {
    frame = 0;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) { previous = null; return; }
    const ratio = drag ? Math.min(2, devicePixelRatio) : Math.min(3, Math.max(2, devicePixelRatio));
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      dirty = true;
      canvas.width = w;
      canvas.height = h;
    }
    if (dirty) drawOrbit(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = companion ? .16 : 1;
    ctx.drawImage(base, 0, 0);
    ctx.globalAlpha = 1;
    if (!companion) return;
    if (running) {
      // Slow down around the point at which the paths separate.
      const rate = time < 2400 ? .48 : .18;
      time = Math.min(end, time + rate * Math.min(64, now - (previous ?? now)));
      previous = now;
      if (time === end) setRunning(false);
      else repaint();
    }
    ctx.save();
    ctx.setTransform(pen.getTransform());
    ctx.globalCompositeOperation = 'multiply';
    trace(projected, Math.floor(time), '#004ce7');
    trace(second, Math.floor(time), '#fb4118');
    ctx.restore();
  }

  function setRunning(on) {
    previous = null;
    running = on;
    run.setAttribute('aria-pressed', String(on));
    run.textContent = on ? 'Pause' : time === end ? 'Replay' : companion ? 'Resume' : 'Run twice';
    run.title = companion ? run.textContent : 'Compare two paths starting a millionth apart';
    repaint();
  }

  run.addEventListener('click', () => {
    if (!companion) {
      companion = orbit(.000001, end+1);
      dirty = true;
      caption.textContent = 'Starting 0.000001 apart';
      status.textContent = 'Two trajectories differ only in their initial x coordinate. Watch the blue and red trails separate.';
      reset.hidden = false;
      hint.hidden = true;
    }
    if (time === end) time = 0;
    setRunning(!running);
  });

  function repaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function turn(x, y) {
    yaw = x;
    pitch = Math.max(-Math.PI/2, Math.min(Math.PI/2, y));
    dirty = true;
    hint.hidden = !!companion || yaw !== yaw0 || pitch !== pitch0;
    reset.hidden = !hint.hidden;
    repaint();
  }
  reset.addEventListener('click', () => {
    time = 0;
    companion = null;
    caption.textContent = 'The Lorenz attractor';
    status.textContent = '';
    setRunning(false);
    canvas.focus({ preventScroll: true });
    turn(yaw0, pitch0);
  });
  canvas.addEventListener('keydown', e => {
    const step = Math.PI / 18;
    if (e.key === 'Home') turn(yaw0, pitch0);
    else if (e.key === 'ArrowLeft') turn(yaw - step, pitch);
    else if (e.key === 'ArrowRight') turn(yaw + step, pitch);
    else if (e.key === 'ArrowUp') turn(yaw, pitch - step);
    else if (e.key === 'ArrowDown') turn(yaw, pitch + step);
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const factor = Math.PI / canvas.clientWidth;
    turn(drag.yaw + (e.clientX - drag.x)*factor, drag.pitch + (e.clientY - drag.y)*factor);
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    repaint();
  });
  new ResizeObserver(repaint).observe(canvas);
  repaint();
}
