function showVersion() {
  let v = '';
  try { v = chrome.runtime.getManifest().version; } catch { }
  if (!v) return;
  document.getElementById('ver').textContent = (I18N.lang === 'kh' ? 'កំណែ ' : 'Version ') + v;
  document.title = I18N.lang === 'kh' ? 'AutoFill – សៀវភៅណែនាំ' : 'AutoFill – User Guide';
}
showVersion();
document.addEventListener('uilang', showVersion);

// Section menu: mark the section being read and keep its link in view.
(() => {
  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  const sections = [...byId.keys()].map(id => document.getElementById(id)).filter(Boolean);
  let current = null;
  function mark() {
    const y = 90;
    let id = null;
    for (const s of sections) if (s.offsetParent && s.getBoundingClientRect().top <= y) id = s.id;
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) id = sections.filter(s => s.offsetParent).pop()?.id ?? id;
    if (id === current) return;
    current = id;
    for (const a of links) { a.classList.remove('on'); a.removeAttribute('aria-current'); }
    const a = byId.get(id);
    if (a) {
      a.classList.add('on'); a.setAttribute('aria-current', 'location');
      const bar = a.parentElement, left = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
      bar.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  document.addEventListener('uilang', () => { current = null; mark(); });
  mark();
})();
