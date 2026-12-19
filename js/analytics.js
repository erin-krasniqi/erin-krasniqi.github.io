(() => {
  const site = 'erinkrasniqi';
  if (!site || location.hostname !== 'erin-krasniqi.github.io' ||
      navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
      navigator.webdriver || window.top !== window) return;

  const query = new URLSearchParams(location.search);
  const campaign = new URLSearchParams();
  for (const key of ['utm_source','utm_medium','utm_campaign']) {
    const value = query.get(key);
    if (value && /^[a-z0-9_-]{1,64}$/i.test(value)) campaign.set(key,value);
  }
  const source = document.referrer ? new URL(document.referrer).origin : '';
  const page = new URL(document.querySelector('link[rel=canonical]').href).pathname;
  function count(event) {
    const params = new URLSearchParams({
      p: event || page, t: event || document.title, ...(event ? {e:'true'} : {}),
      r: event ? location.origin + page : source, s: String(screen.width),
      q: campaign.size ? '?' + campaign : '', rnd: Math.random().toString(36).slice(2,8)
    });
    fetch('https://' + site + '.goatcounter.com/count?' + params, {
      mode:'no-cors', credentials:'omit', keepalive:true, referrerPolicy:'origin'
    }).catch(() => {});
  }
  function start() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', start);
    count();
    function track(e) {
      if (e.type === 'auxclick' && e.button !== 1) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      if (a.protocol === 'mailto:') count('contact/email');
      else if (a.origin === location.origin && /\.(pdf|bib)$/i.test(a.pathname))
        count('file' + a.pathname);
      else if (a.origin !== location.origin && a.protocol === 'https:')
        count('out/' + a.hostname + a.pathname);
    }
    document.addEventListener('click',track);
    document.addEventListener('auxclick',track);
  }
  document.addEventListener('visibilitychange', start);
  start();
})();
