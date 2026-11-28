// Glue: the 3D study, the name tags over its objects, and the side panel.

import { mount } from './instruments.js';

const html = document.documentElement;
const inWorld = () => html.dataset.mode === 'world';
const works = [...document.querySelectorAll('.work')];
const canvas = document.getElementById('world');
let world = null;

/* -------------------------------------------------------------------- tags */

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

// Each tag stands on a stem over its object. With all of them showing, a tag that
// would cover another is raised on a longer stem.
function onFrame(project) {
  const all = html.classList.contains('show-tags');
  if (measure) { for (const [id, el] of tags) boxes.set(id, [el.offsetWidth, el.offsetHeight]); measure = false; }
  const seen = [];
  for (const [id, el] of tags) {
    const p = project(id);
    if (!p || (all && el.classList.contains('tag--quiet') && !el.classList.contains('is-hot'))) { el.style.visibility = 'hidden'; continue; }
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

/* ------------------------------------------------------------------- panel */

const panel = document.getElementById('panel');
const slot = panel.querySelector('.panel__body');
const counter = panel.querySelector('[data-panel-count]');
let opened = null, home = null;

function putBack() {
  if (!opened) return;
  home.parent.insertBefore(opened, home.next);
  opened = null;
}

function openPanel(id) {
  const work = document.getElementById(id);
  if (!work || !work.classList.contains('work')) return;
  if (opened === work) return;
  putBack();
  home = { parent: work.parentNode, next: work.nextSibling };
  slot.appendChild(work);
  opened = work;
  panel.dataset.side = work.dataset.side;
  counter.textContent = `${works.indexOf(work) + 1} / ${works.length}`;
  if (!panel.open) panel.showModal();
  slot.scrollTop = 0;
  html.classList.add('is-reading', 'has-picked');
  history.replaceState(null, '', '#' + id);
  mount(work);
  aim();
}

// Tell the camera how much of the view the sheet covers, so the object lands in what is left.
function aim() {
  if (!world || !opened) return;
  const side = panel.offsetHeight > innerHeight * 0.85;
  world.focus(opened.id, side ? { right: innerWidth - panel.offsetLeft } : { bottom: innerHeight - panel.offsetTop });
}
addEventListener('resize', aim);

function stepPanel(by) {
  if (!opened) return;
  openPanel(works[(works.indexOf(opened) + by + works.length) % works.length].id);
}

panel.addEventListener('close', () => {
  putBack();
  html.classList.remove('is-reading');
  history.replaceState(null, '', location.pathname + location.search);
  if (world) world.blur();
});
panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
panel.querySelector('[data-panel-close]').addEventListener('click', () => panel.close());
panel.querySelector('[data-panel-prev]').addEventListener('click', () => stepPanel(-1));
panel.querySelector('[data-panel-next]').addEventListener('click', () => stepPanel(1));
panel.addEventListener('keydown', (e) => {
  if (e.target.closest('input, [role="slider"]')) return;
  if (e.key === 'ArrowRight') stepPanel(1);
  if (e.key === 'ArrowLeft') stepPanel(-1);
});

document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) { openPanel(opener.dataset.open); return; }
  const doer = e.target.closest('[data-act]');
  if (doer) { if (world) world.act(doer.dataset.act); return; }
  if (e.target.closest('[data-gaze-close]')) { if (world) world.gaze(false); return; }
  const link = e.target.closest('a[href^="#"]');
  if (!link || !inWorld()) return;
  const target = document.getElementById(link.getAttribute('href').slice(1));
  if (target && target.classList.contains('work')) { e.preventDefault(); openPanel(target.id); }
});

/* --------------------------------------------------------------- telescope */

function onGaze(on) {
  html.classList.toggle('is-gazing', on);
  if (on) html.classList.add('has-picked');
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && world && html.classList.contains('is-gazing')) world.gaze(false);
});

/* ------------------------------------------------------------- instruments */

const seen = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) mount(entry.target);
}, { rootMargin: '200px' });
document.querySelectorAll('[data-instrument]').forEach((el) => seen.observe(el));

/* -------------------------------------------------------------------- mode */

const modeButton = document.querySelector('[data-mode-toggle]');
const labelButton = document.querySelector('[data-labels]');
const canRender = html.dataset.webgl === 'yes';

function setMode(mode) {
  if (panel.open) panel.close();
  if (world) world.gaze(false);
  html.dataset.mode = mode;
  try { localStorage.setItem('view', mode); } catch (e) { /* private browsing */ }
  modeButton.textContent = mode === 'world' ? 'List view' : '3D view';
  labelButton.hidden = mode !== 'world';
  scrollTo({ top: 0, behavior: 'instant' });
  if (mode === 'world') enterWorld(); else if (world) world.setRunning(false);
}

async function enterWorld() {
  if (world) { world.setRunning(true); return; }
  html.classList.add('is-loading');
  try {
    const { createWorld } = await import('./world.js');
    world = await createWorld(canvas, { onPick: openPanel, onHover, onFrame, onGaze });
    html.classList.add('is-ready');
    measure = true; // the tags have just become visible, so they have sizes now
    performance.mark('world-ready');
    followHash();
  } catch (err) {
    console.warn('3D view unavailable, showing the list instead.', err);
    html.dataset.webgl = 'no';
    modeButton.hidden = true;
    setMode('list');
  } finally {
    html.classList.remove('is-loading');
  }
}

if (canRender) {
  modeButton.hidden = false;
  modeButton.addEventListener('click', () => setMode(inWorld() ? 'list' : 'world'));
  modeButton.textContent = inWorld() ? 'List view' : '3D view';
  labelButton.hidden = !inWorld();
  labelButton.addEventListener('click', () => {
    const on = !html.classList.contains('show-tags');
    html.classList.toggle('show-tags', on);
    labelButton.setAttribute('aria-pressed', String(on));
    measure = true;
  });
  // On a touch screen there is no hover, so the names start switched on.
  if (matchMedia('(hover: none)').matches) {
    html.classList.add('show-tags');
    labelButton.setAttribute('aria-pressed', 'true');
    document.querySelector('.hint').textContent = 'Drag to look around · tap anything on the desk';
  }
}

// A link straight to one piece of work opens it.
function followHash() {
  const id = location.hash.slice(1);
  if (!id || !inWorld() || (opened && opened.id === id)) return;
  openPanel(id);
}
addEventListener('hashchange', followHash);

document.addEventListener('visibilitychange', () => { if (world && inWorld()) world.setRunning(!document.hidden); });

if (inWorld()) enterWorld();
