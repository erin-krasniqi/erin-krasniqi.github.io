// Set the paper colour before the first paint, including on preprint pages.
(() => {
  function lights(night) {
    document.documentElement.dataset.theme = night ? 'night' : 'day';
    document.querySelector('meta[name="theme-color"]').content = night ? '#0e0e10' : '#fdfcf9';
    const control = document.querySelector('[data-lights]');
    if (!control) return;
    control.hidden = false;
    control.setAttribute('aria-pressed', String(night));
    control.title = night ? 'Lights on' : 'Lights off';
    control.querySelector('span').textContent = control.title;
    const caption = document.querySelector('[data-invert]');
    if (caption) caption.textContent = night ? 'Turn the lights on' : 'Turn the lights off';
    document.dispatchEvent(new Event('lights'));
  }
  function read() {
    try { return localStorage.getItem('lights') === 'off'; } catch { return false; }
  }
  lights(read());
  document.addEventListener('DOMContentLoaded', () => lights(read()));
  window.addEventListener('pageshow', event => { if (event.persisted) lights(read()); });
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-lights], [data-invert]')) return;
    const night = document.documentElement.dataset.theme !== 'night';
    lights(night);
    try { localStorage.setItem('lights', night ? 'off' : 'on'); } catch {}
  });
})();
