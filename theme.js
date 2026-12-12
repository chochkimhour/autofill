// Theme switch: every click toggles Light ⇄ Dark (always a visible change).
// Default (first run or after Reset) is Light. The user's choice is remembered.
var KHTHEME = (function () {
  const KEY = 'khmerfill-theme';
  let mode = 'light';
  try { const v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark') mode = v; } catch { }

  const effective = () => mode;

  function apply() {
    const root = document.documentElement;
    root.setAttribute('data-theme', mode);
    const b = document.getElementById('themeBtn');
    if (b) {
      const dark = effective() === 'dark';
      // icon shows what a click switches TO (fixed SVG, no page text)
      b.innerHTML = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (dark ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' : '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>') + '</svg>';
      b.setAttribute('aria-pressed', String(dark));
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: effective() }));
  }

  function set(m) {
    mode = m;
    try { localStorage.setItem(KEY, m); } catch { }
    apply();
  }

  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const b = document.getElementById('themeBtn');
    if (b) b.onclick = () => set(effective() === 'dark' ? 'light' : 'dark');
  });
  // Popup and guide open at the same time → keep them in sync
  window.addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return;
    const v = e.newValue; mode = v === 'dark' ? 'dark' : 'light'; apply();
  });

  return { effective, reset: () => set('light') };
})();
