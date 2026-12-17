// Project accessible buttons into the 3D study and keep their labels apart.
import { createWorld } from './world.js';

const html = document.documentElement;
const works = document.querySelectorAll('.work');
const tagBox = document.getElementById('tags');
const tags = new Map();
for (const w of works) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tag';
  b.dataset.open = w.id;
  b.innerHTML = `<b>${w.dataset.short}</b><span>${w.dataset.meta}</span>`;
  tagBox.appendChild(b);
  tags.set(w.id, b);
}
// The two things in the room that do something else.
for (const x of [{ id: 'telescope', short: 'Telescope', meta: 'Look at the black hole' }, { id: 'lamp', short: 'Lamp', meta: 'On, off', quiet: true }]) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = x.quiet ? 'tag tag--quiet' : 'tag';
  b.dataset.act = x.id;
  b.innerHTML = `<b>${x.short}</b><span>${x.meta}</span>`;
  tagBox.appendChild(b);
  tags.set(x.id, b);
}

let hovered = null;
let measure = true; // tag sizes are read only when something could have changed them
const boxes = new Map();
function onHover(id) {
  if (hovered && tags.get(hovered)) tags.get(hovered).classList.remove('is-hot');
  hovered = id;
  if (id && tags.get(id)) tags.get(id).classList.add('is-hot');
  measure = true;
}
tagBox.addEventListener('pointerover', () => { measure = true; });
tagBox.addEventListener('pointerout', () => { measure = true; });
addEventListener('resize', () => { measure = true; });
if (document.fonts) document.fonts.ready.then(() => { measure = true; });

// On narrow screens use a touch-friendly index instead of stacking ten labels.
const compact = matchMedia('(max-width: 760px), (max-height: 520px)');

// Each tag stands on a stem over its object. With all of them showing, a tag that
// would cover another is raised on a longer stem.
function onFrame(project) {
  if (compact.matches) return;
  const all = html.classList.contains('show-tags');
  if (measure) { for (const [id, el] of tags) boxes.set(id, [el.offsetWidth, el.offsetHeight]); measure = false; }
  const seen = [];
  for (const [id, el] of tags) {
    const p = project(id);
    if (!p) { el.style.visibility = 'hidden'; continue; }
    el.style.visibility = '';
    seen.push({ id, el, p });
  }
  if (all) seen.sort((a, b) => b.p.y - a.p.y);
  const placed = [];
  for (const { id, el, p } of seen) {
    const [w, h] = boxes.get(id);
    const x = all ? Math.min(Math.max(p.x, w / 2 + 6), Math.max(w / 2 + 6, innerWidth - w / 2 - 6)) : p.x;
    let stem = 16;
    if (all) {
      for (let pass = 0; pass < 9; pass++) {
        const hit = placed.find((r) => x - w / 2 < r.x1 + 5 && x + w / 2 > r.x0 - 5 && p.y - stem > r.y0 - 4 && p.y - stem - h < r.y1 + 4);
        if (!hit) break;
        stem = p.y - hit.y0 + 5;
      }
      placed.push({ x0: x - w / 2, x1: x + w / 2, y0: p.y - stem - h, y1: p.y - stem });
    }
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${(p.y - stem).toFixed(1)}px, 0) translate(-50%, -100%)`;
    const key = `${Math.round(stem)}|${Math.round(p.x - x)}`;
    if (el.dataset.stem !== key) {
      el.dataset.stem = key;
      el.style.setProperty('--stem', `${Math.round(stem)}px`);
      el.style.setProperty('--lean', `${Math.round(p.x - x)}px`);
    }
  }
}


export async function mountStudy(onPick) {
  const angle = document.querySelector('#elevation');
  const deck = document.querySelector('.gaze__deck');
  const world = await createWorld(document.querySelector('#world'), {
    onPick, onHover, onFrame,
    deckHeight: () => deck.offsetHeight,
    onGaze(on) {
      html.classList.toggle('is-gazing', on);
      if (location.hash === '#telescope' || location.hash === '#study') {
        history.replaceState(null, '', on ? '#telescope' : '#study');
      }
      if (on) document.querySelector('[data-gaze-close]').focus();
      else if (html.dataset.mode === 'world') document.querySelector('[data-exit]').focus();
    },
  });
  angle.addEventListener('input', () => {
    document.querySelector('.elevation output').value = angle.value + '°';
    world.tilt(Number(angle.value));
  });
  const labels = document.querySelector('[data-labels]');
  const setLabels = on => {
    html.classList.toggle('show-tags', on);
    labels.setAttribute('aria-pressed', String(on));
    measure = true;
  };
  function adaptLabels() {
    labels.textContent = compact.matches ? 'Objects' : 'Labels';
    tags.forEach(el => el.style.removeProperty('visibility'));
    setLabels(!compact.matches && matchMedia('(hover: none)').matches);
  }
  adaptLabels();
  compact.addEventListener('change', adaptLabels);
  labels.addEventListener('click', () => setLabels(!html.classList.contains('show-tags')));
  document.querySelector('[data-reset]').addEventListener('click', () => world.reset());
  document.querySelector('[data-gaze-close]').addEventListener('click', () => world.gaze(false));
  tagBox.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (compact.matches) setLabels(false);
    world.act(b.dataset.open || b.dataset.act);
  });
  html.classList.add('is-ready');
  return world;
}
