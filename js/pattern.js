// Three rotating arms trace a closed curve. Slip their phases between
// passes to draw a ribbon. Reuse the unit circles for each drawing.
export function setupPattern() {
  const trigger = document.querySelector('[data-pattern]');
  const dialog = document.getElementById('pattern');
  const canvas = dialog.querySelector('canvas');
  const play = dialog.querySelector('[data-play-pattern]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ratios = [[1, -2, 4], [2, 5, -7], [1, -1, -5], [2, -3, 7], [3, -4, 10]];
  const steps = 420;
  let ctx, arms, index = 0, phase = 0, paused, timer;

  function prepare() {
    arms = ratios[index].map(frequency =>
      Array.from({ length: steps }, (_, i) => {
        const a = Math.PI * 2 * i / steps * frequency;
        return [Math.cos(a), Math.sin(a)];
      })
    );
  }

  function draw() {
    const { width, height } = canvas;
    const size = Math.min(width, height);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(phase * .09 - Math.PI / 2);
    ctx.scale(size * .49, size * .49);
    ctx.lineWidth = Math.min(.0034, 1.7 / size);
    const [a, b, c] = arms;
    const count = canvas.clientWidth < 550 ? 44 : 72;
    for (let row = 0; row < count; row++) {
      const t = row / (count - 1);
      const u = t * 1.2 + phase * .38, v = Math.sin(phase * .72) - t * 2.7;
      const bx = .32 * Math.cos(u), by = .32 * Math.sin(u);
      const cx = .18 * Math.cos(v), cy = .18 * Math.sin(v);
      ctx.strokeStyle = `rgba(255,${Math.round(242 - t * 171)},${Math.round(218 - t * 184)},.7)`;
      ctx.beginPath();
      for (let i = 0; i < steps; i++) {
        ctx.lineTo(.5*a[i][0] + bx*b[i][0] - by*b[i][1] + cx*c[i][0] - cy*c[i][1],
                   .5*a[i][1] + by*b[i][0] + bx*b[i][1] + cy*c[i][0] + cx*c[i][1]);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  function resize() {
    if (!dialog.open) return;
    const dpr = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    draw();
  }

  function schedule() {
    clearInterval(timer);
    play.textContent = paused ? 'Play' : 'Pause';
    if (paused || document.hidden || !dialog.open) return;
    // Budget one frame every 40 ms, regardless of display refresh rate.
    timer = setInterval(() => {
      phase += .012;
      draw();
    }, 1000 / 25);
  }

  trigger.closest('p').hidden = false;
  trigger.addEventListener('click', () => {
    ctx ??= canvas.getContext('2d');
    if (!arms) prepare();
    paused = motion.matches;
    dialog.showModal();
    resize();
    schedule();
  });
  play.addEventListener('click', () => { paused = !paused; schedule(); });
  dialog.querySelector('[data-change]').addEventListener('click', () => {
    index = (index + 1) % ratios.length;
    prepare();
    draw();
  });
  dialog.querySelector('[data-dismiss]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', schedule);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', () => {
    if (motion.matches) { paused = true; schedule(); }
  });
}
