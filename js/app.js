import { mount } from './instruments.js';
import { mountDisk } from './disk.js';
import { plotLorenz } from './lorenz.js';
import { setupPattern } from './pattern.js';

const html = document.documentElement;
const pages = [...document.querySelectorAll('.doc > article')];
const about = document.getElementById('about');
const desk = [...pages, about];
const panel = document.getElementById('panel');
const slot = panel.querySelector('.panel__body');
const counter = panel.querySelector('[data-panel-count]');
const masthead = document.querySelector('.masthead');
const sections = [...document.querySelectorAll('[data-page]'), ...pages];
const nav = [...masthead.querySelectorAll('nav a')];
let current;
const studyLink = document.querySelector('[data-study]');
const telescopeLink = document.querySelector('[data-telescope]');
const studyError = document.querySelector('.study-error');
const inStudy = () => html.dataset.mode === 'world';
let world, studyRequest;
let opened = null;
let origin;

// An article is a regular page. The 3D study borrows the same DOM node
// for a side panel and puts it back, including any experiment in progress.
const parent = article => ['er-epr','magic','answer-key-1','answer-key-2'].includes(article.id) ? 'work' : 'projects';
for (const article of pages) {
  const back = document.createElement('a');
  back.className = 'return-link';
  back.href = '#' + parent(article);
  back.textContent = parent(article) === 'work' ? '← Research' : '← Projects';
  article.append(back);
}
html.classList.add('enhanced');

function supportsStudy() {
  if (!HTMLScriptElement.supports?.('importmap')) return false;
  try {
    // WebGL2RenderingContext can exist even when GPU access has been disabled.
    const test = document.createElement('canvas').getContext('webgl2');
    test?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!test;
  } catch { return false; }
}
function offerStudy(available) {
  studyLink.hidden = studyLink.parentElement.hidden = telescopeLink.hidden = !available;
  const photo = document.querySelector('[data-photo]');
  if (available) photo.href = '#study';
  else photo.removeAttribute('href');
}
offerStudy(supportsStudy());
setupPattern();

function switchPage(id, focus = false) {
  const next = sections.find(page => page.id === id) || sections[0];
  if (next === current && !focus) return;
  current = next;
  for (const page of sections) page.hidden = page !== current;
  for (const link of nav) {
    if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'page');
    else if (pages.includes(current) && link.hash === '#' + parent(current)) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  const heading = current.querySelector('h1, h2');
  document.title = current.id === 'home' ? 'Erin Krasniqi' : heading.textContent + ' · Erin Krasniqi';
  if (pages.includes(current)) mount(current);
  if (focus) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

const copy = document.querySelector('[data-copy]');
if (navigator.clipboard?.writeText) {
  copy.hidden = false;
  const status = document.querySelector('.copy-state');
  const icon = copy.querySelector('use');
  let timeout;
  copy.addEventListener('click', async () => {
    const address = document.querySelector('.email-row a').firstChild.textContent.trim();
    try {
      await navigator.clipboard.writeText(address);
      status.textContent = 'Email address copied';
      icon.setAttribute('href', '#check');
    } catch {
      status.textContent = 'Select the address to copy it manually.';
    }
    clearTimeout(timeout);
    timeout = setTimeout(() => { status.textContent = ''; icon.setAttribute('href', '#copy'); }, 2500);
  });
}

/* In the study only */
const mobileStudy = matchMedia('(max-width: 760px)');
function layoutReader() {
  if (opened && world && inStudy()) {
    const covered = mobileStudy.matches ? { bottom: innerHeight - panel.offsetTop } : { right: innerWidth - panel.offsetLeft };
    world.focus(opened.id, covered);
  }
}
window.addEventListener('resize', layoutReader);
function putBack() {
  if (!opened) return;
  origin.replaceWith(opened);
  opened.hidden = opened !== current;
  opened = null;
}
function showArticle(article) {
  if (opened === article) return;
  putBack();
  article.hidden = false;
  origin = document.createComment(article.id);
  article.replaceWith(origin);
  opened = article;
  slot.append(article);
  counter.textContent = (desk.indexOf(article)+1) + ' / ' + desk.length;
  panel.setAttribute('aria-label', article.dataset.short);
  if (!panel.open) panel.showModal();
  slot.focus({ preventScroll: true });
  slot.scrollTop = 0;
  mount(article);
  layoutReader();
}
function hideArticle() {
  if (!opened) return;
  panel.close();
  putBack();
  world?.blur();
}
function openArticle(id, replace = false) {
  const article = desk.find(item => item.id === id);
  if (!article || !inStudy()) return;
  if (replace || opened) history.replaceState({study:true}, '', '#' + id);
  else history.pushState({study:true}, '', '#' + id);
  showArticle(article);
}
function closeArticle() {
  history.back();
}
function step(by) {
  const index = (desk.indexOf(opened) + by + desk.length) % desk.length;
  openArticle(desk[index].id, true);
}
panel.addEventListener('cancel', e => { e.preventDefault(); closeArticle(); });
panel.addEventListener('click', e => {
  if (e.target === panel || e.target.closest('[data-panel-close]')) closeArticle();
});
panel.querySelector('[data-panel-prev]').addEventListener('click', () => step(-1));
panel.querySelector('[data-panel-next]').addEventListener('click', () => step(1));
panel.addEventListener('keydown', e => {
  if (e.target.closest('input, [role="slider"]') || e.altKey || e.metaKey) return;
  if (e.key === 'ArrowRight') step(1);
  if (e.key === 'ArrowLeft') step(-1);
});

/* The study is optional. Keep three.js, fonts and the shader out of the landing path. */
function runStudy() {
  world?.setRunning(inStudy() && !document.hidden);
}
document.addEventListener('visibilitychange', runStudy);
async function enterStudy() {
  if (studyLink.hidden) {
    unavailableStudy();
    return;
  }
  if (inStudy()) {
    world?.gaze(location.hash === '#telescope');
    return;
  }
  html.dataset.mode = 'world';
  document.querySelector('[data-exit]').focus({ preventScroll: true });
  try {
    if (!studyRequest) studyRequest = import('./study.js').then(mod => mod.mountStudy(openArticle));
    world = await studyRequest;
    runStudy();
    if (inStudy() && location.hash === '#telescope') world.gaze(true);
    layoutReader();
  } catch (error) {
    console.warn('Study unavailable', error);
    studyRequest = null;
    if (!inStudy()) return;
    unavailableStudy();
  }
}
function unavailableStudy() {
  hideArticle();
  leaveStudy();
  offerStudy(false);
  studyError.textContent = 'The 3D study needs WebGL 2. You can still try the experiments below.';
  studyError.hidden = false;
  history.replaceState(null, '', '#work');
  switchPage('work', true);
}
function leaveStudy() {
  if (!inStudy()) return;
  world?.gaze(false);
  html.dataset.mode = 'portfolio';
  runStudy();
}
function exitStudy(hash) {
  leaveStudy();
  history.replaceState(null, '', hash);
  switchPage(hash.slice(1), true);
  if (hash === '#home') document.querySelector('.mark').focus({ preventScroll: true });
}

function followLocation() {
  const id = location.hash.slice(1);
  const study = id === 'study' || id === 'telescope' || history.state?.study;
  const article = study && desk.find(item => item.id === id);
  if (!article) hideArticle();
  if (!current) switchPage('home');
  if (study) {
    enterStudy();
    if (article && inStudy()) showArticle(article);
    return;
  }
  leaveStudy();
  const link = { research: 'work', personal: 'about', contact: 'home' }[id] || id;
  switchPage(link);
  if (id === 'contact') document.getElementById('contact').scrollIntoView();
}
window.addEventListener('popstate', followLocation);
window.addEventListener('hashchange', followLocation);

document.addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a || !a.getAttribute('href')?.startsWith('#') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const id = a.hash.slice(1);
  if (a.hasAttribute('data-exit')) {
    e.preventDefault();
    exitStudy(a.hash);
  } else if (id === 'study' || id === 'telescope') {
    e.preventDefault();
    history.pushState(null, '', a.hash);
    followLocation();
  } else if (inStudy() && desk.some(article => article.id === id)) {
    e.preventDefault();
    openArticle(id);
  } else if (sections.some(section => section.id === id)) {
    e.preventDefault();
    if (location.hash !== a.hash) history.pushState({from: current.id}, '', a.hash);
    switchPage(id, true);
  }
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (html.classList.contains('is-gazing')) world?.gaze(false);
  else if (inStudy()) exitStudy('#home');
  else if (pages.includes(current)) {
    if (history.state?.from) history.back();
    else {
      history.replaceState(null, '', '#' + parent(current));
      switchPage(parent(current), true);
    }
  }
});
followLocation();
const plate = document.querySelector('.plate');
plate.hidden = false;
mountDisk(plate);
const lorenz = document.querySelector('.lorenz');
plotLorenz(lorenz);
document.querySelector('[data-compare]').hidden = lorenz.hidden;
