const tabId = Number(new URLSearchParams(location.search).get('tab'));
let lang = 'mix', items = [], P;
let loadingChoices = false;
const $ = id => document.getElementById(id);
/* ---------- Notifications: toasts + confirm dialog ---------- */
const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TOAST_ICON = { success: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), error: SVG('<path d="M7 7l10 10M17 7L7 17"/>'),
  warn: SVG('<path d="M12 6v7M12 18h.01"/>'), info: SVG('<path d="M12 11v7M12 6h.01"/>'), load: '' };
const TOAST_TIME = { success: 3500, info: 4000, warn: 6500, error: 9000 };
function closeToast(el) { if (!el || !el.isConnected || el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 180); }
// type: success | error | warn | info | load (stays until replaced). text may be "Title\nDetail".
function toast(type, text, action, host = $('toasts'), details = '') {
  const [title, ...rest] = String(text).split('\n');
  const el = document.createElement('div'); el.className = 'toast ' + type; el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  el.innerHTML = '<div class="ti"></div><div class="tb"><div class="tt"></div><div class="td"></div></div><button class="tx" type="button" aria-label="Close">×</button><div class="tp"></div>';
  el.querySelector('.ti').innerHTML = TOAST_ICON[type];   // fixed icons defined above, never page text
  el.querySelector('.tt').textContent = title;
  el.querySelector('.tb').title = details || [title, ...rest].join(' ');
  const d = el.querySelector('.td'); if (rest.length) d.textContent = rest.join(' '); else d.remove();
  el.querySelector('.tx').onclick = () => closeToast(el);
  if (action) { const b = document.createElement('button'); b.className = 'ta'; b.type = 'button'; b.textContent = action.label; b.onclick = action.run; el.querySelector('.tb').append(b); }
  host.replaceChildren(el);
  el.querySelector('.tp').remove();
  if (type === 'load') return el;
  // Auto-close; hovering pauses it so longer messages can be read.
  let left = TOAST_TIME[type], start, timer;
  const run = () => { start = Date.now(); timer = setTimeout(() => closeToast(el), left); };
  el.onmouseenter = () => { clearTimeout(timer); left -= Date.now() - start; };
  el.onmouseleave = run;
  run();
  return el;
}
const ownFiles = new Map();   // user's own upload files, memory only
function msg(t, cls = '', host = $('toasts')) {
  toast({ ok: 'success', err: 'error', warn: 'warn', load: 'load' }[cls] || 'info', t, null, host);
}
const setMsg = (t, cls) => msg(t, cls, $('settingsToasts'));
// Styled confirm dialog → Promise<boolean>
function ask({ title, text, ok, danger = false }) {
  const d = $('dialog'), box = d.querySelector('.dlg');
  box.classList.toggle('danger', danger);
  box.querySelector('h3').textContent = title; box.querySelector('p').textContent = text;
  const yes = box.querySelector('[data-act=yes]'), no = box.querySelector('[data-act=no]');
  yes.textContent = ok; no.textContent = I18N.t('cancel');
  yes.className = 'btn ' + (danger ? 'btn-dangerfill' : 'btn-primary');
  d.hidden = false; yes.focus();
  return new Promise(res => {
    const done = v => { d.hidden = true; d.onclick = null; document.removeEventListener('keydown', key); res(v); };
    // Enter confirms only when the confirm button has focus; on Cancel it cancels (never confirm by accident).
    const key = e => {
      if (e.key === 'Escape') done(false);
      else if (e.key === 'Enter') { e.preventDefault(); done(document.activeElement === yes); }
    };
    d.onclick = e => { const a = e.target.closest('[data-act]'); if (a) done(a.dataset.act === 'yes'); else if (e.target === d) done(false); };
    document.addEventListener('keydown', key);
  });
}
$('ver').textContent = 'v' + chrome.runtime.getManifest().version;
// Refresh: read the page again and rebuild the table in this same window (new scan, new data).
// Nothing restarts and nothing closes. Clicking it again while it works does nothing.
$('reloadApp').onclick = async () => {
  const b = $('reloadApp');
  if (b.disabled) return;
  b.disabled = true; b.classList.add('spin');
  try {
    // You switched to another tab in the browser: move this window to that tab (no need to close and reopen)
    if (!wizardRun && await switchToActiveTab()) return;
    if (connected === false && !await grantSite()) { msg(I18N.t('reconnect'), 'warn'); return; }
    if (await scanPage()) { refreshStep(); refreshClearAvailability(); done('reloadApp'); }
  } finally { b.disabled = false; b.classList.remove('spin'); }
};
// The tab that is in front in the browser window you last used (not this AutoFill window).
async function activePageTab() {
  try {
    const w = await chrome.windows.getLastFocused({ windowTypes: ['normal'], populate: true });
    const t = w?.tabs?.find(t => t.active);
    return t && !(t.url || '').startsWith(chrome.runtime.getURL('')) ? t : null;     // never AutoFill's own page
  } catch { return null; }
}
// Move this AutoFill window to the browser's current tab. Returns true when it switched (the window reloads).
async function switchToActiveTab() {
  const t = await activePageTab();
  if (!t || t.id === tabId) return false;
  const canReach = () => chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => true }).then(() => true, () => false);
  let reach = await canReach();
  if (!reach) {
    // Chrome shows a site's address only once AutoFill may use that site. Known address → ask for just that site.
    // Hidden address (the usual case for a new site) → ask once for websites in general, so Refresh works everywhere
    // from now on. The browser shows its own Allow / Deny box; Deny keeps things as before (toolbar icon still works).
    const known = /^https?:/.test(t.url || '');
    const origins = known ? [new URL(t.url).origin + '/*'] : ['https://*/*', 'http://*/*'];
    reach = await chrome.permissions.request({ origins }).catch(() => false) && await canReach();
  }
  if (!reach) { msg(I18N.t('switchTab'), 'warn'); return true; }
  try {
    const me = await chrome.windows.getCurrent();
    await chrome.storage.session.remove('reviewWindow:' + tabId);
    await chrome.storage.session.set({ ['reviewWindow:' + t.id]: me.id });
  } catch { /* the window still works; the toolbar icon just opens a new one */ }
  location.replace(location.pathname + '?tab=' + t.id + '&rescan=1');
  return true;
}
$('guideLink').onclick = e => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
};
document.addEventListener('click', e => { if (e.target.closest('[data-open-settings]')) { e.preventDefault(); $('openSettings').click(); } });

/* ---------- Stored settings + no-repeat history (chrome.storage.local, this browser only) ---------- */
const DEFAULTS = { apiKeys: [], keyIndex: 0, model: 'gemini-3.5-flash-lite', useAI: false, history: {}, people: [], fillScope: 'all' };
// Fill scope: 'all' fields, or only 'req' (fields marked required with *). Rows outside the scope are not filled.
const inScope = it => it.kind !== 'skip' && (S.fillScope !== 'req' || it.required);
let S = { ...DEFAULTS };
const HISTORY_MAX = 1000;
const FRESH_KINDS = new Set(['fullname', 'email', 'phone', 'nid', 'passport', 'license', 'username', 'code', 'url']);
const trackFresh = it => FRESH_KINDS.has(it.kind) && !it.options && !it.f.custom && !it.f.range;
const UNIQUE = ['fullname', 'first', 'last', 'parent', 'email', 'phone', 'nid', 'passport', 'license', 'username', 'address', 'house', 'street', 'company', 'text', 'code', 'url', 'word'];

// Models Google has shut down → move saved settings to the new default
const RETIRED = ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-3-pro-preview', 'gemini-3.1-flash-lite-preview', 'gemini-3.1-flash-lite'];
async function load() {
  const stored = await chrome.storage.local.get({ ...DEFAULTS, apiKey: '' });
  S = { ...DEFAULTS, ...stored };
  if (stored.apiKey && !S.apiKeys.length) { await save({ apiKeys: [stored.apiKey] }); await chrome.storage.local.remove('apiKey'); }   // old single key → key list
  if (RETIRED.includes(S.model)) await save({ model: DEFAULTS.model });
  P = newPerson(); updateAIUi(); showScope(); showLang();
}
function showScope() {
  document.querySelectorAll('#fillScope button').forEach(b => { const on = b.dataset.s === (S.fillScope || 'all'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
document.querySelectorAll('#fillScope button').forEach(b => b.onclick = async () => {
  await save({ fillScope: b.dataset.s }); showScope(); render(true);
  if (b.dataset.s === 'req' && items.length && !items.some(it => it.required && it.kind !== 'skip')) msg(I18N.t('noRequired'), 'warn');
});
const PRESETS = () => [...$('model').options].map(o => o.value).filter(v => v !== 'custom');
function showModel(m) {
  const preset = PRESETS().includes(m);
  $('model').value = preset ? m : 'custom'; $('modelCustom').value = preset ? '' : m;
  $('customRow').hidden = preset;
}
const readModel = () => ($('model').value === 'custom' ? $('modelCustom').value.trim() : $('model').value) || DEFAULTS.model;
// The next Gemini set, made ahead of time after "New data" (only used for the same fields).
let prefetched = null;
// Changing the model, keys or AI switch drops a set made ahead of time with the old settings.
const save = (o) => { if ('apiKeys' in o || 'model' in o || 'useAI' in o) prefetched = null; Object.assign(S, o); return chrome.storage.local.set(o); };
const used = kind => new Set((S.history[kind] || []).map(value => KHGEN.historyValue(kind, value)));
const newPerson = (gender = null) => KHGEN.makePerson(new Set(S.people), gender, used('fullname'));

async function remember(rows, generated = false) {
  const additions = new Map();
  for (const it of rows) {
    if (!it.value || !UNIQUE.includes(it.kind) || (generated && !trackFresh(it))) continue;
    if (!additions.has(it.kind)) additions.set(it.kind, []);
    additions.get(it.kind).push(it.value);
  }
  const history = { ...S.history };
  for (const [kind, values] of additions) {
    const entries = new Map();
    for (const value of [...(history[kind] || []), ...values]) {
      const key = KHGEN.historyValue(kind, value);
      entries.delete(key);
      entries.set(key, value);
    }
    const distinct = [...entries.values()];
    history[kind] = kind === 'fullname'
      ? [true, false].flatMap(kh => distinct.filter(value => /[\u1780-\u17ff]/.test(value) === kh).slice(-HISTORY_MAX))
      : distinct.slice(-(FRESH_KINDS.has(kind) ? HISTORY_MAX : 500));
  }
  const people = [...new Set([...S.people.filter(id => id !== P.id), P.id])].slice(-HISTORY_MAX);
  await save({ history, people });
}
const historyCount = () => Object.values(S.history).reduce((a, v) => a + v.length, 0);

/* ---------- Page helpers ---------- */
let reviewFrame = 0;
let hostUrl = '';
let frameHint = null;
async function inPage(func, args = [], frameId = reviewFrame) {
  const [r] = await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, func, args });
  return r && r.result;
}
async function inject(frameId = reviewFrame) {
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [frameId] }, files: ['gen.js', 'filler.js'] });
}
// Frame positions connect each browser result to the visible embedding element.
// Only indexed window references are needed across an origin boundary.
function inspectFormFrames() {
  function indexOfFrame(parentWindow, childWindow) {
    for (let i = 0; i < parentWindow.length; i++) if (parentWindow[i] === childWindow) return i;
    return -1;
  }
  const path = [];
  for (let win = window; win !== top; win = win.parent) path.unshift(indexOfFrame(win.parent, win));
  const result = { path: path.join('/'), url: location.href, form: false, children: [], focused: null };
  if (window === top && !frames.length) return result;
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  const available = el => {
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') return false;
    for (let node = el; node; node = node.getRootNode().host) {
      if (node.closest('[inert],[hidden],[aria-hidden=true]')) return false;
    }
    return true;
  };
  const modal = window.__kh?.frameScope?.() || [...document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog]')].filter(available).pop();
  const roots = [modal || document];
  if (modal?.shadowRoot) roots.push(modal.shadowRoot);
  for (const root of roots) {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) roots.push(el.shadowRoot);
      if (el.matches('iframe,frame') && available(el)) {
        const rect = el.getBoundingClientRect();
        if (rect.width <= 1 || rect.height <= 1 || !el.contentWindow) continue;
        const index = indexOfFrame(window, el.contentWindow);
        if (index >= 0) {
          const child = [...path, index].join('/');
          result.children.push(child);
          if (el === active) result.focused = child;
        }
      } else if (!result.form && el.matches('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=combobox],[role=checkbox],[role=radio],[aria-haspopup=listbox]') &&
          !el.matches('input:is([type=hidden],[type=button],[type=submit],[type=reset],[type=image],[type=search])') &&
          (el === active || !el.closest('header,footer,nav,aside,[role=search]'))) {
        result.form = available(el) || (el.type === 'file' && [...el.labels || []].some(available));
      }
    }
  }
  // Keep following an embedded wizard when its last screen contains only a summary.
  if (window !== top && !result.form && window.__kh) {
    const state = window.__kh.wizardState();
    result.form = !!state.uploads;
    result.summary = !!(state.step || state.review);
  }
  return result;
}
async function findReviewFrame() {
  const main = await inPage(inspectFormFrames, [], 0);
  if (!main.children.length || (main.form && main.focused === null)) return { id: 0, url: main.url };
  const frames = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: inspectFormFrames }).catch(() => []);
  const byPath = new Map(frames.filter(frame => frame.result).map(frame => [frame.result.path, frame]));
  let missing = false;
  function candidates(path) {
    const frame = byPath.get(path);
    if (!frame) { missing = true; return []; }
    const info = frame.result;
    if (info.focused !== null) {
      const focused = candidates(info.focused);
      if (focused.length) return focused;
    }
    if (info.form) return [frame.frameId];
    const nested = info.children.filter(child => child !== info.focused).flatMap(candidates);
    if (!nested.length && frame.frameId === reviewFrame && info.summary) return [frame.frameId];
    return nested;
  }
  const matches = candidates('');
  const id = matches.includes(reviewFrame) ? reviewFrame : matches.length === 1 ? matches[0] : 0;
  const hint = matches.length > 1 ? 'chooseEmbeddedForm' : !matches.length && missing ? 'embeddedAccess' : null;
  return { id, hint, url: byPath.get('')?.result.url || main.url };
}
async function stillReviewingFrame() {
  try {
    const target = await findReviewFrame();
    if (target.id === reviewFrame && (!reviewFrame || target.url === hostUrl) &&
        (!reviewedWizardPage || reviewedWizardPage.doc === await inPage(() => window.__kh?.documentMark))) return true;
    await scanPage(true, null, false, target);
  } catch {
    discardReview();
    setConn(false);
  }
  return false;
}
const busy = (id, on) => {
  const button = $(id);
  button.classList.toggle('loading', on);
  button.disabled = on;
  button.setAttribute('aria-busy', String(on));
  if (id === 'scan') {
    const title = $('emptyTitle');
    title.dataset.i18n = on ? 'stScanning' : 'readyTitle';
    title.textContent = I18N.t(title.dataset.i18n);
  }
};
// A short green tick on a button after its action worked.
function done(id) {
  const b = $(id); if (!b) return;
  const svg = b.querySelector('svg.i'), old = svg && (b._icon ??= svg.innerHTML);
  if (svg) svg.innerHTML = '<path d="M20 6 9 17l-5-5"/>';                   // fixed tick icon
  b.classList.add('done'); clearTimeout(b._done);
  b._done = setTimeout(() => { b.classList.remove('done'); if (svg) svg.innerHTML = old; b._icon = undefined; }, 1300);
}
// Slide a page in (main view or settings)
const enter = el => { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); };

/* ---------- Data language ---------- */
const toolbar = document.querySelector('.controls');
const compactSteps = ['compact-spacing', 'compact-counts', 'icon-scan', 'short-language', 'icon-language', 'icon-ai'];
let toolbarFrame = 0;
function fitToolbar() {
  if (toolbarFrame) return;
  toolbarFrame = requestAnimationFrame(() => {
    toolbarFrame = 0;
    if (!toolbar.clientWidth) return;
    const summary = toolbar.querySelector('.status-summary'), stats = $('stats');
    toolbar.classList.remove(...compactSteps);
    for (const step of compactSteps) {
      if ([toolbar, summary, stats].every(el => el.scrollWidth <= el.clientWidth + 1)) break;
      toolbar.classList.add(step);
    }
  });
}
new ResizeObserver(fitToolbar).observe(toolbar);
document.fonts.ready.then(fitToolbar);
document.querySelectorAll('.lang button').forEach(b => b.onclick = () => {
  const changed = lang !== b.dataset.l;
  lang = b.dataset.l; showLang(); closeLang(true);
  if (changed && items.length) regenerate();
});
// The dropdown box shows the chosen language (its badge, name and short line); the list marks it with a tick
function showLang() {
  document.querySelectorAll('.lang button').forEach(x => { const on = x.dataset.l === lang; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
  const chosen = document.querySelector('.lang button.on'), box = $('langBtn');
  if (!chosen) return;
  box.querySelector('.lb').replaceWith(chosen.querySelector('.lb').cloneNode(true));
  box.querySelector('.lt').replaceWith(chosen.querySelector('.lt').cloneNode(true));
  box.title = chosen.title;
  fitToolbar();
}
const openLang = () => { $('langMenu').hidden = false; $('langBtn').setAttribute('aria-expanded', 'true'); const on = document.querySelector('.lang button.on'); (on || document.querySelector('.lang button')).focus(); };
function closeLang(focusBox) { if ($('langMenu').hidden) return; $('langMenu').hidden = true; $('langBtn').setAttribute('aria-expanded', 'false'); if (focusBox) $('langBtn').focus(); }
$('langBtn').onclick = () => $('langMenu').hidden ? openLang() : closeLang();
$('langBtn').onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openLang(); } };
// Keyboard in the list: ↑ ↓ move, Home / End, Enter / Space choose, Esc / Tab close
$('langMenu').onkeydown = e => {
  const opts = [...document.querySelectorAll('.lang button')], k = opts.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); opts[(k + (e.key === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length].focus(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); opts[e.key === 'Home' ? 0 : opts.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); closeLang(true); }
  else if (e.key === 'Tab') closeLang();
};
// A click anywhere else closes the list
document.addEventListener('pointerdown', e => { if (!e.target.closest('.langdd')) closeLang(); });
document.addEventListener('uilang', showLang);
// Auto: each field's own language. English/ខ្មែរ: forced, except fields that clearly say otherwise (e.g. "(ឡាតាំង)"). A row's KH/EN tag overrides both.
const langOf = it => it.langManual || (lang === 'mix' || (it.langSure && it.langWhy !== 'type') ? it.lang || lang : lang);

/* ---------- Local generator, never repeating a remembered value ---------- */
function personalKey(it) {
  return PERSONAL.includes(it.kind) ? it.kind + '|' + langOf(it) + '|' + KHGEN.roleOf(it.f.hint || it.label) + (it.f.cc ? '|cc' : '') : null;
}
function valueFor(it, repairing = false) {
  const L = langOf(it);
  if (it.options) return it.options.length ? KHGEN.chooseOption(it.options, it.kind, L, it.f, P).v : '';
  if (it.kind === 'check') return 'checked';
  if (it.type === 'file') {
    if (it.value === 'own' && ownFiles.has(it.i)) return 'own';
    return ['pdf', 'image', 'female', 'male'].includes(it.value) ? it.value : it.f.fileKind || 'image';
  }
  if (it.f.custom === 'select') return KHGEN.selectHint(it.kind, L, P, it.f);
  // The person's own phone, email, ID… are made once and reused, so every step of a multi-step form shows the same ones.
  // Kept per role: the applicant's phone, the company's phone and a representative's phone are different numbers.
  const own = repairing ? null : personalKey(it);
  if (own && P.cache?.[own]) return KHGEN.fit(P.cache[own], it.f, it.kind);
  const seen = UNIQUE.includes(it.kind) ? used(it.kind) : null;
  let v, tries = 0;
  do { v = KHGEN.fit(KHGEN.value(it.kind, L, it.f, P), it.f, it.kind); } while (seen && seen.has(KHGEN.historyValue(it.kind, v)) && ++tries < 40);
  if (own) P.cache = { ...(P.cache || {}), [own]: v };
  return v;
}
const PERSONAL = ['phone', 'email', 'nid', 'passport', 'username', 'url'];
// The current person as a short profile (for Gemini on later steps of the same form)
function personProfile() {
  if (!P) return null;
  const d = new Date(P.dob), a = P.addr;
  return { nameKhmer: P.kh.l + ' ' + P.kh.f, nameLatin: P.en.l + ' ' + P.en.f, gender: (P.portraitGender ?? P.g) ? 'female' : 'male',
    dateOfBirth: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
    address: a ? { province: a.prov[1], district: a.dist[1], commune: a.comm[1], village: a.vill[1] } : undefined,
    // only the applicant's own values (not the company's or a representative's)
    alreadyUsed: Object.fromEntries(Object.entries(P.cache || {}).filter(([k]) => k.split('|')[2] === 'self').map(([k, v]) => [k.split('|')[0], v])) };
}

function localValues(keepPerson = false) {
  if (!keepPerson || !P) P = newPerson();     // next step of the same form: same person; otherwise a new one
  // A gender the page already shows (and that is kept) decides the person, so names,
  // titles, relatives and the test photo all match it.
  const kept = KHGEN.portraitGender(items.filter(it => it.kind === 'skip' && it.f.filled), null);
  if (kept !== null && kept !== P.g) { const dob = P.dob; P = newPerson(kept); if (keepPerson) P.dob = dob; }
  P.dob = KHGEN.profileBirthDate(P.dob, items);
  items.forEach(it => { if (it.kind !== 'skip') it.value = valueFor(it); });
}

/* ---------- Gemini generator ---------- */
let activeGeneration = null;
const waitingForAI = () => activeGeneration && !activeGeneration.allowLocalFill;
function useLocalScanValues() {
  if (!activeGeneration?.allowLocalFill) return;
  closeToast(activeGeneration.toast);
  activeGeneration = null;
  const regen = $('regen');
  regen.classList.remove('loading');
  regen.disabled = !items.length;
}
const aiSignature = list => list.map(it => it.i + ':' + it.kind + ':' + it.lang).join('|');
async function aiValues(request) {
  const list = request.review.filter(KHAI.canGenerate).map(it => ({ ...it, lang: langOf(it) }));
  const recent = ['fullname', 'first', 'last', 'email', 'phone', 'nid', 'company', 'address']
    .flatMap(k => (S.history[k] || []).slice(-15));
  const avoid = [...new Set([...recent, ...list.map(it => it.lastAIValue).filter(Boolean)])];
  // A big form is split into parts answered at the same time; they share the local person so all parts match.
  const profile = request.profile || (list.length > 25 ? personProfile() : null);
  const sig = aiSignature(list);
  const ready = !profile && prefetched?.sig === sig ? prefetched.promise : null;
  prefetched = null;
  const r = (ready && await ready) || await KHAI.generate(S.apiKeys, (S.keyIndex || 0) % S.apiKeys.length, S.model || DEFAULTS.model, list, avoid, profile);
  if (activeGeneration !== request || items !== request.review) return;
  if (r.index !== S.keyIndex) {
    await save({ keyIndex: r.index });
    if (activeGeneration !== request || items !== request.review) return;
  }
  // After "New data", get the next set ready in the background, so the next click is instant.
  if (request.prefetch && !profile) {
    const next = [...new Set([...avoid, ...Object.values(r.result || {}).map(String)])];
    prefetched = { sig, promise: KHAI.generate(S.apiKeys, r.index, S.model || DEFAULTS.model, list, next, null).catch(() => null) };
  }
  const updates = [];
  const seen = new Map();
  for (const before of list) {
    const it = items[before.i];
    if (it.value !== before.value || it.kind !== before.kind || langOf(it) !== before.lang) continue;
    const v = r.result?.[String(it.i)];
    if (typeof v !== 'string' && typeof v !== 'number') continue;
    if (it.options) {
      const option = it.options.find(o => o.v === String(v) || o.text === String(v));
      if (!option) continue;
      updates.push([it, option.v]);
    } else {
      const proposed = String(v).trim();
      // Number boxes only accept a plain number: ignore "12.5 ហិកតា", Khmer digits, words (keep AutoFill's own number).
      if ((it.kind === 'number' || it.kind === 'quantity') && !/^-?\d+(?:\.\d+)?$/.test(proposed)) continue;
      if (!KHGEN.validGeneratedScript(proposed, before.lang, it.kind)) continue;
      const fitted = KHGEN.fit(proposed, it.f, it.kind);
      if (!KHGEN.validGeneratedScript(fitted, before.lang, it.kind)) continue;
      if (!request.keepPerson && trackFresh(it)) {
        if (!seen.has(it.kind)) seen.set(it.kind, used(it.kind));
        if (seen.get(it.kind).has(KHGEN.historyValue(it.kind, fitted))) {
          // Keep the whole local set when Gemini repeats a tracked value, so related fields stay consistent.
          return { ...r, applied: 0, requested: list.length };
        }
      }
      updates.push([it, fitted]);
    }
  }
  for (const [it, value] of updates) {
    it.value = value;
    if (trackFresh(it)) it.lastAIValue = value;
  }
  return { ...r, applied: updates.length, requested: list.length };
}

const aiOn = () => S.useAI && S.apiKeys.length > 0;

async function regenerate({ keepPerson = false, prefetch = false, allowLocalFill = false } = {}) {
  activeGeneration = null;
  if (!items.some(it => it.kind !== 'skip')) {
    render(true); msg(I18N.t('regenSkipped'), 'info'); return;
  }
  localValues(keepPerson);             // instant local values first (also the fallback)
  const request = aiOn() && items.some(KHAI.canGenerate) ? { review: items, keepPerson, profile: keepPerson ? personProfile() : null, prefetch, allowLocalFill } : null;
  activeGeneration = request;
  render();
  if (!request) {
    if (!keepPerson) await remember(items, true);
    if (aiOn()) msg(I18N.t('localFields'), 'info');
    return;
  }
  request.toast = toast('load', I18N.t(allowLocalFill ? 'aiScanWorking' : 'aiWorking'));
  try {
    const r = await aiValues(request);
    if (activeGeneration !== request || request.review !== items) return;
    if (!r.applied) { msg(I18N.t('aiNoValues'), 'warn'); return; }
    const key = S.apiKeys.length > 1 ? ' ' + I18N.t('usedKey', { k: r.index + 1 }) : '';
    const retries = r.tried.map(t => I18N.t('switched', { a: t.index + 1, why: I18N.t('st_' + t.kind) }));
    toast(retries.length ? 'warn' : 'success', I18N.t('aiDone', { n: r.applied, t: r.requested }) + key, null, $('toasts'), retries.join('\n'));
  } catch (e) {
    if (activeGeneration !== request || request.review !== items) return;
    const details = e.tried?.map(t => '#' + (t.index + 1) + ' ' + I18N.t('st_' + t.kind)).join('\n') || e.message;
    toast('warn', I18N.t(e.tried ? 'allKeysFailed' : 'aiError'), { label: I18N.t('settings'), run: () => $('openSettings').click() }, $('toasts'), details);
  }
  finally {
    if (activeGeneration === request) {
      activeGeneration = null;
      const saved = keepPerson ? null : remember(items, true);
      render(true);
      await saved;
    }
  }
}
$('regen').onclick = async () => {
  const editable = it => it.kind === 'skip' && !it.f.locked;
  for (const it of items) if (editable(it) && it.lastFilledKind) it.kind = it.lastFilledKind;
  // Every field already had a value before the scan: "New data" means replace them,
  // so bring back each field's detected type (locked fields stay as they are).
  // Upload and checkbox rows do not count here: one upload row still waiting for its file must not stop
  // the text fields from getting new values.
  let replacing = 0;
  const dataRow = it => it.type !== 'file' && it.type !== 'checkbox' && it.kind !== 'check';
  if (!items.some(it => dataRow(it) && it.kind !== 'skip'))
    for (const it of items) if (dataRow(it) && editable(it) && it.f.detectedKind && it.f.detectedKind !== 'skip') { it.kind = it.f.detectedKind; replacing++; }
  await regenerate({ prefetch: true });
  // Without Gemini nothing else says it worked: confirm that new values were made
  if (!aiOn() && items.some(it => it.kind !== 'skip')) msg(I18N.t('newLocal', { n: items.filter(it => it.kind !== 'skip').length }), 'ok');
  if (replacing) toast('info', I18N.t('replacing', { n: replacing }));
};

/* ---------- Scan / Fill / Clear ---------- */
let clearBusy = false, clearCheck = 0;
async function refreshClearAvailability() {
  const check = ++clearCheck;
  if (clearBusy) return;
  let available = false;
  try {
    available = await inPage(() => window.__kh?.hasClearable?.() ?? null);
    if (available == null) {
      await inject();
      available = await inPage(() => window.__kh.hasClearable());
    }
  } catch { /* A restricted or closed tab has no fields we can clear. */ }
  if (check === clearCheck) $('clearForm').disabled = !available;
}
function discardReview() {
  if (draftSaveTimer) saveState();
  ++clearCheck;
  ++scanRevision;
  currentStep = null;
  liveStep = null;
  liveReview = false;
  liveSingleDialog = false;
  liveNext = false;
  liveViewId = null;
  wizardAvailable = false;
  lastView = pendingView = null;
  reviewedWizardPage = null;
  draftKey = '';
  frameHint = null;
  busy('scan', false);
  $('clearForm').disabled = true;
  items = []; render(true);
  showStatus(null);
  $('toasts').querySelector('.toast.info')?.remove();
}
addEventListener('focus', refreshClearAvailability);
// Same value, ignoring case, spaces and punctuation (sites often reformat what was typed)
const sameShown = (a, b) => a != null && b != null && String(a).toLowerCase().replace(/[\s\-().\/,_+]/g, '') === String(b).toLowerCase().replace(/[\s\-().\/,_+]/g, '');
// Read every row's state from the page again (value shown, filled, invalid) and update the table.
// Runs when the window gets focus, and after a self-repair (the page may have rescanned while a field was briefly empty).
async function syncRowStates() {
  const review = items;
  if (wizardRun || !review.length || !$('settings').hidden || $('fill').classList.contains('loading') || $('scan').disabled) return;
  const fields = review.map(it => ({ i: it.i, type: it.type, custom: it.f.custom || null }));
  let states;
  try { states = await inPage(fields => window.__kh?.reviewStates(fields), [fields]); }
  catch { return; }
  if (wizardRun || review !== items || $('fill').classList.contains('loading') || $('scan').disabled) return;
  if (!states) { await scanPage(true); return; }
  let changed = false;
  for (const it of review) {
    const state = states[it.i];
    if (it.f.current === state.current && it.currentOption === state.currentOption && it.f.invalid === state.invalid && it.f.error === state.error) continue;
    if (state.filled && !state.invalid) {
      it.kind = 'skip';
      delete it.rejected;
      // Only a real edit makes the value "yours": the site showing our value reformatted
      // (CAPITALS, "012 345 678", dashes) still counts as filled by AutoFill.
      if (!sameShown(it.lastFilledValue, state.currentOption ?? state.current)) delete it.lastFilledKind;
    } else if (!state.filled && it.f.filled && it.kind === 'skip' && !it.f.locked) {
      it.kind = it.lastFilledKind || it.f.detectedKind || (it.type === 'file' ? 'file' : 'word');
    }
    delete it.f.error;
    Object.assign(it.f, state);
    it.currentOption = state.currentOption;
    changed = true;
  }
  if (changed) render(true);
}
addEventListener('focus', syncRowStates);
chrome.tabs.onUpdated.addListener((id, change) => {
  if (id !== tabId || wizardRun) return;
  if (change.status === 'loading' || change.url) discardReview();
  if (change.status === 'complete' || (change.url && !change.status)) scanPage(true).then(refreshClearAvailability);
});
// Scan the page (or the pop-up form open on it). Returns true when the page could be read.
let currentStep = null;
let wizardRun = null, wizardAvailable = false, reviewedWizardPage = null, lastWizardReport = '';
async function scanPage(passive = false, wizardStep = null, continuation = false, target = null) {
  // A new scan: on another step, say which step this is now; on the same step, the old result no longer applies
  if (!wizardRun && !passive && runStatus && runStatus.tone !== 'work' && !['stOnNewStep', 'stOnLastStep', 'stDone'].includes(runStatus.key)) {
    const now = liveStep ? liveStep.current + '/' + liveStep.total : null;
    if (now && runStatus.step && runStatus.step !== now) paintStatus(statusForStep());
    else showStatus(null);
  }
  const revision = ++scanRevision;
  let restored = false, creation = null;
  busy('scan', true);
  try {
    target ??= wizardStep || wizardRun || recordingSingle || clearBusy ? { id: reviewFrame, url: hostUrl } : await findReviewFrame();
    if (revision !== scanRevision) return false;
    const readScan = () => inPage((m, expected, open, version) => {
      if (window.__kh?.version !== version || !window.__kh.finishReviewFill) return { needsInjection: true };
      return window.__kh.scanReview(m, expected, open);
    }, [lang, wizardStep, !passive && !wizardStep, chrome.runtime.getManifest().version], target.id);
    let scan = await readScan();
    if (scan?.needsInjection && !wizardStep && revision === scanRevision) {
      await inject(target.id);
      if (revision !== scanRevision) return false;
      scan = await readScan();
    }
    if (!scan || scan.needsInjection || revision !== scanRevision) return false;
    const changedFrame = target.id !== reviewFrame || (target.id !== 0 && hostUrl !== target.url);
    if (changedFrame) {
      if (draftSaveTimer) saveState();
      draftKey = '';
      ownFiles.clear();
      items = []; render(true); showStatus(null);
    }
    reviewFrame = target.id;
    hostUrl = target.url;
    frameHint = target.hint || null;
    if (changedFrame) refreshClearAvailability();
    if (reviewFrame) scan.frameScope = [hostUrl, reviewFrame];
    if (reviewedWizardPage?.doc === scan.page.doc && reviewedWizardPage.url === scan.url && currentStep?.current === scan.step?.current) {
      // Preserve a pending portrait override when more controls appear on this step.
      for (const previous of items.filter(it => it.type === 'file' && it.kind !== 'skip' && ['female', 'male'].includes(it.value))) {
        const matches = scan.rows.filter(it => it.fieldKey === previous.fieldKey);
        if (matches.length === 1 && !matches[0].f.locked && matches[0].f.current === previous.f.current) {
          matches[0].kind = 'file';
          matches[0].value = previous.value;
        }
      }
    }
    currentStep = scan.step;                 // multi-step form: which step this scan covers (null for one-step forms)
    updateLiveStep(scan.live);
    lastView = viewOf(scan.live);
    pendingView = null;
    reviewedWizardPage = { ...scan.page, url: scan.url, view: liveViewId, origin: scan.live.origin };
    // Same page as the last scan (ignoring a step number at the end of the address, e.g. /step-2): the next step
    // of the same form, so keep the same person. A different page starts a new person.
    const key = (() => { try { const u = new URL(scan.url); return u.origin + u.pathname.replace(/\/(?:step[-_]?)?\d+\/?$/i, ''); } catch { return scan.url; } })();
    sameForm = !!P && !changedFrame && (continuation || key === formKey); formKey = key;
    if (!sameForm && P) delete P.portraitGender;
    restored = await recoverReview(scan, revision, continuation);
    creation = scan.creation;
    if (revision !== scanRevision) return false;
    showStep();
  } catch (e) {
    // Right after Reload, Chrome has taken back AutoFill's access to the page: ask for one click on the toolbar icon
    if (revision === scanRevision) { discardReview(); if (needReconnect) msg(I18N.t('reconnect'), 'warn'); else if (!passive) msg(I18N.t('blocked'), 'err'); }
    return false;
  } finally { if (revision === scanRevision) busy('scan', false); }
  refreshClearAvailability();
  if (!items.length) { render(passive); return true; }
  if (!restored) {
    freshScan = true;
    const allowLocalFill = !wizardStep && !wizardRun && !recordingSingle && !creation;
    const generation = regenerate({ keepPerson: sameForm, allowLocalFill });
    if (!allowLocalFill) await generation;
  }
  if (creation && revision === scanRevision && !wizardRun && !recordingSingle && !clearBusy &&
      creation.ids.some(i => items[i] && !items[i].f.filled && inScope(items[i]))) {
    await fillOneStep(creation);
  }
  return true;
}
let formKey = '', sameForm = false;
// After Reload the page is out of reach until the toolbar icon is clicked (Chrome's activeTab rule).
// The background says so when that click happens; then scan right away.
let needReconnect = false;
chrome.runtime.onMessage.addListener(m => {
  if (wizardRun || m?.type !== 'reconnected' || m.tabId !== tabId) return;
  if (needReconnect || !items.length) scanPage().then(ok => { if (ok) { needReconnect = false; refreshStep(); refreshClearAvailability(); } });
});
$('scan').onclick = () => scanPage().then(refreshStep);

/* ---------- Live step bar: which step of a multi-step form is on screen right now ---------- */
let liveStep = null, stepBusy = false;
let liveNext = false, liveViewId = null;
const sameStep = (a, b) => !!a && !!b && a.current === b.current && a.total === b.total;
const idOfView = state => JSON.stringify([state.doc, state.stable, state.modal]);
function updateLiveStep(state) {
  liveStep = state.step;
  liveReview = !!state.review;
  liveViewId = idOfView(state);
  const form = state.supported && (!state.modal || state.formModal);
  liveSingleDialog = state.formModal && !state.step && !state.hasNext;
  wizardAvailable = form && (state.declaration || !state.review && (liveSingleDialog || !state.last && !state.finalAction && (state.safeNext || !!state.step)));
  liveNext = form && state.safeNext && !state.nextDisabled && !state.review && !state.last && !state.finalAction;
}
let refreshAgain = false;   // a change arrived while a check was running: check again right after it
async function refreshStep() {
  if (stepBusy) { refreshAgain = true; return; }
  if (wizardRun || recordingSingle || clearBusy || loadingChoices || $('scan').disabled || document.hidden || !$('settings').hidden) return;
  stepBusy = true;
  const revision = scanRevision;
  try {
    const target = await findReviewFrame();
    if (revision !== scanRevision || wizardRun || recordingSingle || clearBusy) return;
    if (target.id !== reviewFrame || (reviewFrame && target.url !== hostUrl) || (!items.length && (target.hint || null) !== frameHint)) {
      if (Date.now() - lastTableEdit < 1500) return;
      if (!await scanPage(true, null, false, target)) return;
      setConn(true);
      return;
    }
    // Use THIS version's page script: after an update the page may still hold an older AutoFill (with older step rules).
    const want = chrome.runtime.getManifest().version;
    let state = await inPage(v => window.__kh?.version === v ? window.__kh.wizardState() : null, [want]);
    if (!state) { await inject(); state = await inPage(() => window.__kh.wizardState()); }
    if (revision !== scanRevision) return;
    updateLiveStep(state);
    autoRescan(state);
    setConn(true);
    const origin = new URL(target.url).origin;
    if (/^https?:/.test(origin) && origin !== pageOrigin) { pageOrigin = origin; localStorage.setItem('af-origin-' + tabId, pageOrigin); }
  } catch { if (revision === scanRevision) { if (connected !== false || items.length || liveStep || runStatus) discardReview(); setConn(false); } }
  finally {
    stepBusy = false;
    if (refreshAgain) { refreshAgain = false; setTimeout(refreshStep, 0); }
  }
  showStep();
}
// A pop-up or inline form opened or closed (by the user or the site), the step changed, or fields
// were added/removed: scan again by itself so nobody has to press Scan.
let lastView = null, autoScanning = false, pendingView = null, pageSaidChanged = false, lastTableEdit = 0, rescanAfterEdit = 0;
// The page itself says its fields changed: check now, and skip the extra wait (the page was already quiet for 100 ms).
chrome.runtime.onMessage.addListener((m, sender) => {
  if (m?.type !== 'fields-changed' || sender.tab?.id !== tabId || sender.frameId !== reviewFrame || wizardRun) return;
  pageSaidChanged = true;
  refreshStep();
});
// Typing or choosing in the review table holds the rescan back for a moment (not merely having the cursor there).
for (const ev of ['input', 'change', 'keydown']) document.addEventListener(ev, e => { if (e.target.closest?.('#t')) lastTableEdit = Date.now(); }, true);
const viewOf = state => JSON.stringify([state.doc, state.stable, state.modal, state.mounted, state.uploads]);
function autoRescan(state) {
  // Which fields are on screen (names, not values): a new or removed field, another step, a pop-up opening or closing.
  const view = viewOf(state);
  if (autoScanning || $('scan').disabled || state.loading || state.pending) return;
  // Opened on a page that already has a form and nothing was scanned yet: scan it right away.
  if (lastView === null) {
    lastView = view;
    if (!items.length && (state.fields > 0 || state.uploads > 0)) runAutoScan(false);
    return;
  }
  const fromPage = pageSaidChanged; pageSaidChanged = false;
  if (view === lastView) { pendingView = null; return; }
  // Without word from the page, wait one more check so a page that is still drawing its fields settles first.
  if (!fromPage && pendingView !== view) { pendingView = view; return; }
  // The user is typing in the table or has Settings open: try again shortly.
  const editDelay = 1500 - (Date.now() - lastTableEdit);
  if (editDelay > 0) {
    pendingView = view;
    clearTimeout(rescanAfterEdit);
    rescanAfterEdit = setTimeout(refreshStep, editDelay);
    return;
  }
  lastView = view; pendingView = null;
  runAutoScan(items.length > 0);
}
async function runAutoScan(keepEdits) {
  autoScanning = true;
  const previousDoc = reviewedWizardPage?.doc;
  // Keep what the user already changed in the table for fields that are still on the page.
  const before = keepEdits ? new Map(items.filter(it => it.fieldKey).map(it => [it.fieldKey, it])) : new Map();
  try {
    if (!await scanPage(true) || previousDoc !== reviewedWizardPage?.doc) return;
    let kept = 0, added = 0;
    for (const it of items) {
      const old = before.get(it.fieldKey);
      if (!old) { added++; continue; }
      if (old.type !== it.type || it.f.filled) continue;
      it.kind = old.kind; it.value = old.value; if (old.langManual) it.langManual = old.langManual;
      kept++;
    }
    if (kept) render(true);
    if (keepEdits && added) msg(I18N.t('newFieldsFound', { n: added }), 'info');
  } finally { autoScanning = false; }
}
/* ---------- One status sign: what AutoFill is doing, and whether the step is done ----------
   tone: 'work' (busy, blue), 'ok' (done, green), 'warn' (needs you, amber), 'stop' (stopped, grey) */
let runStatus = null;
let liveReview = false;     // the page now shows the review / summary step
let liveSingleDialog = false;
function showStatus(tone, key, vars) {
  // Remember which step the message is about, so it never stays up after the page moves on
  runStatus = tone ? { tone, key, vars, view: liveViewId, step: liveStep ? liveStep.current + '/' + liveStep.total : null } : null;
  paintStatus();
}
// The page moved to another step (its own Next or Back, or the step bar): replace the old step's message
function statusForStep() {
  if (!runStatus || wizardRun || runStatus.tone === 'work' || runStatus.view === liveViewId) return;
  if (!liveStep) { runStatus = null; return; }
  const now = liveStep.current + '/' + liveStep.total;
  if (runStatus.step === now) { runStatus = null; return; }
  runStatus = { tone: 'ok', key: liveReview ? 'stDone' : liveStep.current === liveStep.total ? 'stOnLastStep' : 'stOnNewStep',
    vars: { s: liveStep.current, total: liveStep.total }, step: now, view: liveViewId };
}
function paintStatus() {
  const el = $('runStatus');
  if (!runStatus) { el.hidden = true; $('statusNext').hidden = true; showStep(); return; }
  el.hidden = false;
  el.dataset.tone = runStatus.tone;
  el.querySelector('b').textContent = I18N.t(runStatus.key, runStatus.vars || {});
  el.title = el.querySelector('b').textContent;
  showStep();
}
document.addEventListener('uilang', () => runStatus && paintStatus());
// Each All-steps phase in plain words
const PHASE_STATUS = {
  'waiting for the step': 'stWaiting', 'scanning fields': 'stScanning', 'filling fields': 'stFilling',
  'checking equipment tables': 'stLists', 'validating the step': 'stChecking', 'repairing fields': 'stRepairing',
  'finding Next': 'stReadyNext', 'clicking Next': 'stNext', 'waiting for the page after clicking Next': 'stNext',
  'rescanning after Next': 'stRescan' };
function setPhase(run, phase) {
  run.phase = phase;
  if (wizardRun === run && !run.stopped && PHASE_STATUS[phase]) showStatus('work', PHASE_STATUS[phase]);
}
// One click: press the page's own Next (the same safe checks as All steps: never Submit, never a link away),
// wait for the next step, then scan it so its values are ready to review.
async function goNextStep() {
  const btn = $('statusNext');
  if (btn.disabled || wizardRun) return;
  const reviewedView = runStatus?.view;
  btn.disabled = true;
  showStatus('work', 'stNext');
  try {
    if (!await stillReviewingFrame()) return;
    await inject();
    const st = await readWizardState(null);
    if (!st || !st.safeNext || st.nextDisabled || st.finalAction || st.review) { showStatus('warn', 'stNoNext'); return; }
    if (idOfView(st) !== reviewedView) { await scanPage(true); showStatus(null); return; }
    const res = await inPage(e => window.__kh?.wizardState(e, true), [{ key: st.key, stable: st.stable, doc: st.doc, retry: false }]);
    if (res && res !== 'advanced') { msg(I18N.t(res), 'warn'); showStatus('warn', 'stNeedsYou'); return; }
    const t = await waitForNextStep(st, { stopped: false }, false);
    if (t.outcome !== 'advanced') { msg(I18N.t(t.outcome === 'rescan' ? 'wizardInvalid' : t.outcome), 'warn'); showStatus('warn', 'stNeedsYou'); return; }
    // The new step is the review / summary: nothing to fill, only check and submit yourself
    await refreshStep();        // read the new step first, so the message below belongs to it
    if (t.state?.review) { await scanPage(false); showStatus('ok', 'stDone'); return; }
    await scanPage(false);
    if (liveStep) showStatus('ok', 'stOnNewStep', { s: liveStep.current, total: liveStep.total });
  } catch { showStatus('warn', 'stNeedsYou'); }
  finally { btn.disabled = false; }
}
$('statusNext').onclick = goNextStep;
// After Fill form: count table rows (not fill attempts or retries), say plainly what to do next,
// and offer the one-click "Next step" when the page has another step.
function statusAfterFill(attempted) {
  const tried = items.filter(it => attempted.has(it.i));
  const bad = tried.filter(it => it.rejected !== undefined || (it.f.invalid && it.f.filled)).length;
  const t = tried.length, n = t - bad;
  const moreSteps = !!liveStep && liveStep.current < liveStep.total;
  if (bad) showStatus('warn', 'stSomeFailed', { n: bad, t });
  else if (moreSteps) showStatus('ok', 'stAllFilledNext', { n, t, s: liveStep.current, total: liveStep.total });
  else if (liveStep) showStatus('ok', 'stLastStepFilled', { n, t });
  else showStatus('ok', 'stAllFilled', { n, t });
}
function showStep() {
  showFillMode();
  const before = runStatus;
  statusForStep();
  if (runStatus !== before) { paintStatus(); return; }     // paintStatus draws the bar again
  const bar = $('stepBar');
  $('statusNext').hidden = !liveNext || !!wizardRun || !['stAllFilledNext', 'stAllFilled'].includes(runStatus?.key);
  if (!liveStep && !wizardAvailable && !wizardRun && !runStatus && !items.length) { bar.hidden = true; return; }
  bar.hidden = false;
  const caption = bar.querySelector('.sb-text');
  caption.title = caption.textContent = liveStep ? I18N.t('stepNow', { n: liveStep.current, t: liveStep.total }) + (liveStep.label ? ' · ' + liveStep.label : '') :
    I18N.t(!liveSingleDialog && (wizardAvailable || wizardRun) ? 'wizardForm' : 'formReview');
  // one dot per step: done, current, still to come
  bar.querySelector('.sb-dots').innerHTML = Array.from({ length: liveStep?.total <= 10 ? liveStep.total : 0 },
    (_, k) => `<i class="${k + 1 < liveStep.current ? 'done' : k + 1 === liveStep.current ? 'on' : ''}"></i>`).join('');
  // The table was scanned on another step than the one on screen now
  const stale = items.length > 0 && !!currentStep && !sameStep(currentStep, liveStep);
  const warn = bar.querySelector('.sb-warn');
  warn.hidden = !stale;
  if (stale) warn.textContent = I18N.t('stepTableOld', { n: currentStep.current });
}
// The page's site, remembered while connected. After the extension is reloaded (or the tab
// changes site) Chrome drops the toolbar-click access; the Refresh or status button can then ask
// once for lasting access to just that site, so AutoFill reconnects without the toolbar icon.
let pageOrigin = localStorage.getItem('af-origin-' + tabId) || '';
// Keep at most about 20 remembered tabs (small cap; old tab ids are gone anyway).
Object.keys(localStorage).filter(k => k.startsWith('af-origin-') && k !== 'af-origin-' + tabId).sort().slice(0, -20).forEach(k => localStorage.removeItem(k));
async function grantSite() {
  if (!pageOrigin) return false;
  const origins = [pageOrigin + '/*'];
  try { return await chrome.permissions.contains({ origins }) || await chrome.permissions.request({ origins }); }
  catch { return false; }
}
// Connection status in the header: can AutoFill reach the page right now?
let connected = null;
function setConn(ok) {
  const c = $('conn'), was = connected;
  connected = ok;
  c.dataset.state = ok ? 'ok' : 'off';
  if (ok && was !== true) { c.classList.remove('just-ok'); void c.offsetWidth; c.classList.add('just-ok'); }   // play the "connected" flash
  delete c.dataset.i18nTitle; delete c.querySelector('span').dataset.i18n;
  c.querySelector('span').textContent = I18N.t(ok ? 'connOk' : 'connOff');
  c.title = I18N.t(ok ? 'connOkTitle' : 'connOffTitle');
  if (!ok && was !== false) msg(I18N.t('reconnect'), 'warn');                 // say once what to do
  // Back again (e.g. after a click on the toolbar icon) with an empty table: scan by itself
  if (!wizardRun && ok && was === false && !items.length) scanPage().then(refreshClearAvailability);
}
// Clicking the red status tries again right away
$('conn').onclick = async () => { if (connected === false) {
  if (await grantSite()) return refreshStep(); if (!$('toasts').querySelector('.toast.warn')) msg(I18N.t('reconnect'), 'warn'); refreshStep(); } };
$('conn').addEventListener('animationend', e => { if (e.target === $('conn')) $('conn').classList.remove('just-ok'); });
document.addEventListener('uilang', () => { if (connected !== null) { const c = $('conn'); c.querySelector('span').textContent = I18N.t(connected ? 'connOk' : 'connOff'); c.title = I18N.t(connected ? 'connOkTitle' : 'connOffTitle'); } });
setInterval(() => { if (!stepBusy) refreshStep(); }, 1000);   // backup when the page's own message does not arrive
addEventListener('focus', refreshStep);
document.addEventListener('uilang', showStep);

// The user's own photos / documents for upload rows. Kept in memory only (never saved), keyed by row number.
const OWN_MAX = 10 * 1024 * 1024;
function acceptsFile(accept, file) {
  const list = String(accept || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!list.length) return true;
  const name = file.name.toLowerCase(), ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
  const norm = t => t.split(';')[0].trim().replace('image/jpg', 'image/jpeg').replace('image/pjpeg', 'image/jpeg');
  const type = norm((file.type || '').toLowerCase());
  // Windows often reports no MIME type for some files: then judge by extension.
  const extOf = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.pdf': 'application/pdf' };
  const guessed = type || extOf[ext] || '';
  return list.some(a => a.startsWith('.') ? name.endsWith(a) || (a === '.jpg' && ext === '.jpeg') || (a === '.jpeg' && ext === '.jpg')
    : a === '*/*' || a === '*' ? true : a.endsWith('/*') ? guessed.startsWith(a.slice(0, -1)) : guessed === norm(a));
}
function pickOwnFile(it) {
  const pick = document.createElement('input');
  pick.type = 'file'; if (it.f.accept) pick.accept = it.f.accept;
  pick.onchange = () => {
    const file = pick.files[0]; if (!file) return;
    if (file.size > OWN_MAX) { msg(I18N.t('ownTooBig'), 'warn'); return; }
    if (!acceptsFile(it.f.accept, file)) { msg(I18N.t('ownWrongType', { accept: it.f.accept }), 'warn'); return; }
    const r = new FileReader();
    r.onload = () => {
      ownFiles.set(it.i, { name: file.name, type: file.type || '', data: r.result });
      it.value = 'own'; lastShown.set(it.i, 'own'); render(true);
      msg(I18N.t('ownChosen', { name: file.name }), 'ok');
    };
    r.onerror = () => msg(I18N.t('ownTooBig'), 'warn');   // unreadable file (locked, moved, or too large): say so instead of nothing
    r.readAsDataURL(file);
  };
  pick.click();
}

let fillMode = 'step';
const fillModeButtons = $('fillMode').querySelectorAll('button');
function showFillMode() {
  const stop = $('stopSteps');
  if (!wizardAvailable && !wizardRun) fillMode = 'step';
  $('fillMode').hidden = !!wizardRun;
  for (const button of fillModeButtons) {
    const selected = button.dataset.mode === fillMode;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = !wizardAvailable || !!wizardRun;
  }
  stop.hidden = !wizardRun;
  stop.disabled = !!wizardRun?.stopped;
  const auto = fillMode === 'auto';
  $('fill').querySelector('span').textContent = I18N.t(auto ? 'fillSteps' : 'fill');
  $('fill').disabled = !!wizardRun || $('fill').classList.contains('loading') || loadingChoices || !!waitingForAI() ||
    (auto ? !wizardAvailable || $('scan').disabled : !items.length);
}
for (const button of fillModeButtons) button.onclick = () => {
  fillMode = button.dataset.mode;
  showFillMode();
};
$('fill').onclick = () => fillMode === 'auto' ? startWizard() : fillOneStep();
// Show the shortcuts in the buttons' tooltips.
const shortcutTips = () => { $('fill').title = 'Ctrl+Enter'; $('scan').title = 'Ctrl+Shift+S'; };
shortcutTips(); document.addEventListener('uilang', shortcutTips);
// Keyboard: Ctrl+Enter fills, Ctrl+Shift+S scans, Esc leaves Settings (dialogs and menus handle their own Esc).
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || document.querySelector('.overlay:not([hidden])')) return;
  const go = id => { const b = $(id); if (b && !b.disabled && !b.closest('[hidden],[inert]')) { e.preventDefault(); b.click(); } };
  if (e.key === 'Escape' && !$('settings').hidden) go('closeSettings');
  else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && $('settings').hidden) go('fill');
  else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 's' && $('settings').hidden) go('scan');
});
let recordingSingle = false;
async function fillOneStep(creation = null) {
  if (recordingSingle || wizardRun || clearBusy || $('scan').disabled) return;
  useLocalScanValues();
  recordingSingle = true;
  const review = items;
  const report = RunReports.begin('stepByStep', formKey);
  let status = 'reportFailed';
  try {
    const [, current] = await Promise.all([RunReports.save(report), stillReviewingFrame()]);
    if (!current || creation && items !== review) return;
    let ok = await fillReviewed(null, report, { creation });
    // Like All steps: an empty list with one "Add …" button gets one row, filled and saved.
    if (!creation && ok !== false && await addOneEntry(report) === false) ok = false;
    const passes = report.events.filter(e => e.action === 'reportFields');
    const filled = passes.some(e => e.details?.filled > 0);
    if (ok) status = filled ? 'reportDone' : 'reportNoChanges';
    else if (filled) status = 'reportPartial';
    else if (passes.length && passes.every(e => e.details?.attempted === 0)) status = 'reportNoChanges';
  } finally {
    await RunReports.finish(report, status);
    recordingSingle = false;
  }
}
// Open the Add form (dialog or inline) of an empty list, fill it and save it. null: nothing to add.
async function addOneEntry(report) {
  const origin = reviewedWizardPage?.origin;
  const page = await readWizardState(origin);
  if (!page || page.loading || page.modal || page.editor || page.pending) return null;
  const opened = await inPage((s, req) => window.__kh.wizardEntry(s, 'open', req), [page, S.fillScope === 'req']);
  if (opened !== 'opened') return opened === 'none' ? null : false;
  await RunReports.event(report, 'reportOpened', page.step?.current);
  const editor = await readWizardState(origin);
  if (!editor?.editor || !await scanPage(false)) return false;
  if (items.some(inScope) && !await fillReviewed(null, report)) return false;
  const filled = await readWizardState(origin);
  if (!filled?.editor || filled.invalid) return false;
  const saved = await inPage(s => window.__kh.wizardEntry(s, 'save'), [filled]);
  if (saved !== 'saved') return false;
  await RunReports.event(report, 'reportSaved', page.step?.current);
  await scanPage(false);
  return true;
}
// Self-repair: give the listed rows a new value (different from the one the site rejected) and fill only those.
// Every other row is left as it is on the page. Used once per fill, so a field the site never accepts cannot loop.
async function prepareRepair(rows) {
  repairUsedAI = 0;
  const review = items, run = wizardRun;
  const proposals = [], ask = [];
  for (const row of rows) {
    const kind = row.kind === 'skip' ? row.lastFilledKind || row.f.detectedKind : row.kind;
    if (!kind || kind === 'skip' || kind === 'check' || row.type === 'file' || row.f.locked) continue;
    const rejected = row.rejected ?? (row.f.invalid && row.f.filled ? row.f.current : undefined);
    const it = { ...row, kind, lang: langOf(row), rejected: row.rejected ?? '' };
    const directed = KHGEN.repairFromMessage(it.f, kind);
    let candidate = directed;
    const useMessage = directed && directed !== rejected && acceptsRepair(it, directed);
    if (!useMessage) {
      candidate = null;
      for (let attempt = 0; attempt < 8; attempt++) {
        const value = valueFor(it, true);
        if (value !== rejected && acceptsRepair(it, value)) { candidate = value; break; }
      }
      if (aiOn() && KHAI.canGenerate(it)) ask.push(it);
    }
    proposals.push({ row, it, candidate, rejected, oldKind: row.kind, oldValue: row.value });
  }
  let answers;
  if (ask.length) {
    msg(I18N.t('aiFixing'), 'load');
    const response = await Promise.race([
      KHAI.fix(S.apiKeys, (S.keyIndex || 0) % S.apiKeys.length, S.model || DEFAULTS.model, ask, P ? personProfile() : null).catch(() => null),
      new Promise(done => setTimeout(() => done(null), 8000))]);
    answers = response?.result;
  }
  if (review !== items || run?.stopped) return null;
  const ids = new Set();
  for (const { row, it, candidate, rejected, oldKind, oldValue } of proposals) {
    if (row.kind !== oldKind || row.value !== oldValue) continue;
    const suggestion = aiFits(it, answers?.[String(it.i)], it.lang);
    const useAI = suggestion != null && suggestion !== rejected && ask.includes(it) && acceptsRepair(it, suggestion);
    const value = useAI ? suggestion : candidate;
    if (value == null) continue;
    if (useAI) repairUsedAI++;
    row.kind = it.kind;
    row.value = value;
    ids.add(it.i);
  }
  if (!ids.size) return null;
  render(true);
  return ids;
}
let repairUsedAI = 0;
// Test a candidate off the page. Programmatic assignment does not enforce minlength/maxlength.
function acceptsRepair(it, value) {
  if (value == null || value === '') return false;
  if (it.options) return it.options.some(option => option.v === value);
  if (it.f.custom) return true;
  const f = it.f, text = String(value);
  if (text.length < f.minLength || (f.maxLength >= 0 && text.length > f.maxLength)) return false;
  const input = document.createElement('input');
  input.type = f.type || 'text';
  for (const name of ['min', 'max', 'step', 'pattern']) {
    if (f[name] != null && f[name] !== '') input.setAttribute(name, f[name]);
  }
  if (f.stepBase) input.defaultValue = f.stepBase;
  input.value = text;
  return input.value !== '' && input.validity.valid;
}
// A value from Gemini that fits the field (one of its options, a plain number for number boxes, the right script,
// within maxlength / pattern), or null.
function aiFits(it, v, lang) {
  if (!it || (typeof v !== 'string' && typeof v !== 'number')) return null;
  if (it.options) return it.options.find(o => o.v === String(v) || o.text === String(v))?.v ?? null;
  const proposed = String(v).trim();
  if (!proposed) return null;
  if ((it.kind === 'number' || it.kind === 'quantity') && !/^-?\d+(?:\.\d+)?$/.test(proposed)) return null;
  if (!KHGEN.validGeneratedScript(proposed, lang, it.kind)) return null;
  const fitted = KHGEN.fit(proposed, it.f, it.kind);
  return KHGEN.validGeneratedScript(fitted, lang, it.kind) ? fitted : null;
}
async function fillReviewed(wizardStep = null, report = null, { regendered = false, repairIds = null, attempted = new Set(), creation = null } = {}) {
  const review = items;
  const createdIds = creation && new Set(creation.ids);
  const origKind = new Map(items.map(it => [it.i, it.kind]));
  const gender = KHGEN.portraitGender(items, P.portraitGender ?? P.g);
  const send = items.map(it => ({
    i: it.i, label: it.label, type: it.type, kind: inScope(it) && (!createdIds || createdIds.has(it.i) && !it.f.filled) && (!repairIds || repairIds.has(it.i)) ? it.kind : 'skip', value: it.value,
    exact: it.f.custom === 'select' && !!it.options?.length, f: { custom: it.f.custom || null, filled: it.f.filled },
    file: it.type === 'file' && it.value === 'own' ? ownFiles.get(it.i) : undefined,
    portraitGender: it.type === 'file' && it.value === 'image' ? gender : undefined
  }));
  const step = wizardStep?.step?.current || currentStep?.current;
  if (!send.some(x => x.kind !== 'skip')) {
    if (report) await RunReports.event(report, 'reportFields', step, { scanned: send.length, attempted: 0, filled: 0, failed: 0 });
    msg(I18N.t(S.fillScope === 'req' ? 'noRequired' : 'noFields'), 'warn'); return;
  }
  busy('fill', true); msg(I18N.t('filling', { n: send.filter(x => x.kind !== 'skip').length }), 'load');
  let r;
  const doc = reviewedWizardPage?.doc || null, frame = reviewFrame;
  try {
    const phase = await inPage((s, l, expected, doc, creationId) => {
      if (!doc || window.__kh?.documentMark !== doc) return null;
      if (expected) {
        const live = window.__kh.wizardState();
        if (!live || live.key !== expected.key || live.doc !== expected.doc || (live.modal && !expected.editor && !expected.formModal) || live.review || live.manual) return null;
      }
      if (!window.__kh.alive(s.length)) return null;
      return creationId ? window.__kh.fillCreation(creationId, s, l, true) : window.__kh.fill(s, l, true, null, true);
    }, [send, I18N.lang, wizardStep, doc, creation?.id || null], frame);
    if (phase) {
      if (phase.delay) await new Promise(resolve => setTimeout(resolve, phase.delay));
      r = await inPage((id, doc) => window.__kh?.documentMark === doc ? window.__kh.finishReviewFill(id) : null,
        [phase.id, doc], frame);
    }
  } catch (e) { busy('fill', false); discardReview(); msg(I18N.t('blocked'), 'err'); return; }
  busy('fill', false);
  if (!r) {
    if (creation) return false;
    if (wizardStep) { msg(I18N.t('wizardPaused'), 'warn'); return false; }
    // The form changed since the scan (e.g. a pop-up form opened or closed): scan again automatically,
    // so the table shows the fields that are on screen now. The user checks them and clicks Fill.
    if (await scanPage()) msg(I18N.t(items.length ? 'rescanned' : 'scanAgain'), 'warn');
    return;
  }
  refreshClearAvailability();
  if (report) {
    const failedRows = r.failedIds.slice(0, 20).map(i => '#' + (i + 1) + ' (' + (send[i].type || 'field') + ')').join(', ');
    const types = new Map();
    for (const i of r.filledIds) {
      const type = send[i].type || 'field';
      types.set(type, (types.get(type) || 0) + 1);
    }
    const filledTypes = [...types].map(([type, count]) => type + ' × ' + count).join(', ');
    await RunReports.event(report, 'reportFields', step, { scanned: send.length, attempted: r.total, filled: r.n, failed: r.failed, failedRows, filledTypes, slowRows: (r.slow || []).join(', '), failedLabels: (r.failedLabels || []).join(' · ') });
  }
  if (review !== items) return;
  for (const id of [...r.filledIds, ...r.failedIds]) attempted.add(id);
  const failedIds = new Set(r.failedIds);
  const filled = r.filledIds.map(i => send[i]);
  for (const it of filled) {
    const key = repairIds && personalKey(items[it.i]);
    if (key) P.cache = { ...P.cache, [key]: it.value };
    items[it.i].accepted = it.value;
    items[it.i].lastFilledKind = it.kind;
    items[it.i].lastFilledValue = r.states[it.i]?.currentOption ?? r.states[it.i]?.current;
    delete items[it.i].rejected;
  }
  for (const it of items) {
    const state = r.states[it.i];
    const previouslyFilled = it.f.filled;
    if (state) { delete it.f.error; Object.assign(it.f, state); it.currentOption = state.currentOption; }
    if (failedIds.has(it.i)) it.rejected = send[it.i].value;
    else if (r.siteKept?.includes(it.i) && state?.filled) { it.kind = 'skip'; delete it.rejected; }   // the site filled it itself
    else if (state?.filled && (!previouslyFilled || send[it.i].kind !== 'skip') && it.value === send[it.i].value) it.kind = 'skip';
  }
  render(true);
  // The site filled a gender by itself (e.g. from the account) that differs from the test person:
  // switch to a person of that gender and refill once the names, titles and test photo AutoFill wrote.
  const siteKept = new Set(r.siteKept || []);
  const isGenderRow = it => origKind.get(it.i) === 'gender' || it.f.detectedKind === 'gender' || /(?:^|\s)(?:ភេទ|gender|sex)(?:\s|\*|$)/i.test(it.label || '');
  const siteGender = items.filter(it => siteKept.has(it.i) && isGenderRow(it))
    .map(it => KHGEN.genderOf(it.f.currentOption ?? it.f.current ?? '')).find(g => g === 0 || g === 1);
  if (!creation && !regendered && siteGender !== undefined && P && siteGender !== P.g) {
    const dob = P.dob; P = newPerson(siteGender); P.dob = dob;
    const gendered = new Set(['fullname', 'first', 'last', 'parent', 'gender']);
    const redo = items.filter(it => !siteKept.has(it.i) && !failedIds.has(it.i) && send[it.i].kind !== 'skip' &&
      (gendered.has(origKind.get(it.i)) || it.type === 'file' && it.value === 'image'));
    if (redo.length) {
      for (const it of items) if (!redo.includes(it) && it.kind !== 'skip' && !failedIds.has(it.i)) it.kind = 'skip';
      for (const it of redo) { it.kind = origKind.get(it.i); if (it.type !== 'file') it.value = valueFor(it); }
      render(true);
      return fillReviewed(wizardStep, report, { regendered: true, repairIds, attempted });
    }
  }
  await remember(filled);
  // The site did not accept some values (wrong format, already used…): try those fields once more with new values.
  const retry = r.failed && !creation && !repairIds && await prepareRepair(items.filter(it => failedIds.has(it.i)));
  if (review !== items) return false;
  if (retry) {
    if (report) await RunReports.event(report, repairUsedAI ? 'reportSelfRepairAI' : 'reportSelfRepair', step, { n: retry.size });
    const ok = await fillReviewed(wizardStep, report, { regendered, repairIds: retry, attempted });
    // Show the page's final state, not a rescan taken while the field was briefly empty (twice, for slow pages)
    if (!wizardStep) { setTimeout(syncRowStates, 600); setTimeout(syncRowStates, 1600); }
    return ok;
  }
  const unresolved = items.filter(it => attempted.has(it.i) && (it.rejected !== undefined || (it.f.invalid && it.f.filled)));
  if (unresolved.length) {
    document.querySelector('tbody tr.fail')?.scrollIntoView({ block: 'center', behavior: 'smooth' });   // show the first red row
    let text = I18N.t('filledSome', { n: attempted.size - unresolved.length, t: attempted.size }) + '\n' + I18N.t('failedHint');
    if (unresolved.some(it => it.type === 'file' && ['image', 'female', 'male'].includes(it.value))) text += '\n' + I18N.t('photoHint');
    toast('warn', text, r.debug ? { label: I18N.t('copyDetails'), run: copyDetails } : null, $('toasts'), unresolved.map(it => it.label).join('\n'));
  }
  else { msg(I18N.t('filled', { n: attempted.size }) + '\n' + I18N.t('filledHint'), 'ok'); done('fill'); aiNudge(); }
  if (!wizardRun) {
    const state = await readWizardState(null).catch(() => null);
    if (state?.doc && review === items) {
      updateLiveStep(state);
      if (liveViewId === reviewedWizardPage?.view) statusAfterFill(attempted);
      else showStatus(null);
    }
  }
  return !unresolved.length;
}

async function readWizardState(origin) {
  const probe = (expected, version) => {
    if (expected && expected !== location.origin) return { leftSite: true };
    if (document.readyState === 'loading') return { loading: true };
    return window.__kh?.version === version ? window.__kh.wizardState() : null;
  };
  const args = [origin, chrome.runtime.getManifest().version];
  let state = await inPage(probe, args);
  if (state === null) { await inject(); state = await inPage(probe, args); }
  return state;
}

// Require a stable new step, not a transient spinner, a validation message or a changed URL alone.
async function waitForNextStep(before, run, canRetry) {
  const started = Date.now();
  let until = started + 12000;
  let candidate = '', since = 0;
  while (!run.stopped && Date.now() < until) {
    await new Promise(resolve => setTimeout(resolve, 50));
    const after = await readWizardState(before.origin).catch(() => null);
    if (after?.leftSite) return { outcome: 'wizardPaused' };
    if (after?.pending || after?.nextDisabled) until = Math.min(started + 45000, Date.now() + 12000);
    if (!after || after.loading || after.pending) { candidate = ''; continue; }
    if (after.modal && !before.modal) return { outcome: 'wizardPaused' };
    const sameStep = after.doc === before.doc && after.url === before.url &&
      (before.step ? after.step?.current === before.step.current : !after.step && after.key === before.key);
    if (sameStep && after.saveFailed) return { outcome: 'wizardSaveFailed' };
    if (sameStep && after.manual) return { outcome: 'wizardManual' };
    const progressed = before.step && after.step ? after.step.current > before.step.current :
      after.signature !== before.signature || (after.doc !== before.doc && after.key !== before.key);
    // The MAFF shell can reuse the previous step's controls. Its active pill
    // and zero-based route index independently confirm the new step.
    const routeStep = after.portal && new URL(after.url).searchParams.get('step');
    const contentChanged = after.review || after.doc !== before.doc || after.signature !== before.signature || after.mounted !== before.mounted ||
      (!!after.step && routeStep === String(after.step.current - 1));
    let outcome;
    if (progressed && contentChanged && (after.fields || after.review || after.finalAction || after.hasNext)) outcome = 'advanced';
    else if (sameStep && !after.nextDisabled && (after.invalid || after.validationNotice || after.signature !== before.signature)) outcome = 'rescan';
    else if (canRetry && sameStep && after.unacknowledged && !after.nextDisabled && after.stable === before.stable &&
        !after.finalAction && !after.review && !after.last && Date.now() - started >= 2500) outcome = 'retry';
    if (!outcome) { candidate = ''; continue; }
    const identity = outcome + after.key;
    if (identity !== candidate) { candidate = identity; since = Date.now(); }
    // A higher step number with new content is decisive; validation outcomes need longer to settle.
    else if (Date.now() - since >= (outcome === 'advanced' ? 150 : 400)) return { outcome, state: after };
  }
  return { outcome: run.stopped ? 'wizardStopped' : 'wizardStalled' };
}

async function waitForWizardReady(state, run, afterFill = false) {
  const origin = state?.origin, deadline = Date.now() + 45000;
  while (!run.stopped && state && !state.loading && !state.leftSite && Date.now() < deadline &&
      (state.pending || afterFill && !state.invalid && (state.editor ? state.saveDisabled : state.nextDisabled))) {
    await new Promise(resolve => setTimeout(resolve, 50));
    state = await readWizardState(origin);
  }
  return state;
}

async function fillWizard(run) {
  await inject();
  let state = await readWizardState(null);
  const visited = new Set();
  let parent = null, transitions = 0, repair = false, repairs = 0;
  let notices = 0;
  const fixedStep = new Set();     // steps whose required fields were already refilled once
  while (!run.stopped && state && !state.loading) {
    setPhase(run, 'waiting for the step');
    state = await waitForWizardReady(state, run);
    if (!state || state.loading || state.leftSite || run.stopped) break;
    run.step = state.step?.current;
    updateLiveStep(state); showStep();
    // A "Saved successfully" pop-up with just an OK button: close it and carry on (a few times per run at most)
    if (state.modal && !state.formModal && !state.editor && notices < 5 && await inPage(() => window.__kh.dismissNotice())) {
      notices++;
      await RunReports.event(run.report, 'reportClosedNotice', run.step);
      await new Promise(r => setTimeout(r, 300));
      state = await readWizardState(state.origin);
      continue;
    }
    if (++transitions > 60 || (state.modal && !state.formModal && !(parent && state.editor)) || state.pending || visited.has(state.key)) return 'wizardPaused';
    if (state.review) {
      discardReview();
      updateLiveStep(state); showStep();
      return inPage(expected => window.__kh.reviewDeclaration(expected), [state]);
    }
    if (!state.editor && !state.supported && !(visited.size && state.finalAction)) return 'wizardPaused';
    if (state.manual) return 'wizardManual';
    const continuation = repair || visited.size > 0;
    visited.add(state.key);
    setPhase(run, 'scanning fields');
    // Respect values edited in the open review before this run, including personal attachments.
    const useReview = !continuation && items.length && reviewedWizardPage?.doc === state.doc && reviewedWizardPage.key === state.key &&
      await inPage(n => window.__kh?.alive(n), [items.length]);
    if (!useReview && !await scanPage(false, state, continuation)) return 'wizardPaused';
    if (run.stopped) break;
    // This specific portal notice is emitted when client validation rejects Next,
    // before the draft save starts. An upload can have finished by the rescan.
    const validationCleared = state.validationNotice && !state.invalid && !state.pending && repairs === 1;
    if (repair && !items.some(inScope) && !validationCleared) {
      run.fields = state.invalidNames;
      await RunReports.event(run.report, 'reportRejected', run.step, { invalid: state.invalidNames.length || state.inlineErrors });
      return 'wizardInvalid';
    }
    repair = false;
    setPhase(run, 'filling fields');
    let filled = true;
    if (items.some(inScope)) filled = await fillReviewed(state, run.report);
    else await RunReports.event(run.report, 'reportFields', run.step, { scanned: items.length, attempted: 0, filled: 0, failed: 0 });
    if (run.stopped) break;
    let after = await waitForWizardReady(await readWizardState(state.origin), run, true);
    if (run.stopped) break;
    if (!after || after.loading || after.modal !== state.modal || after.editor !== state.editor || after.doc !== state.doc) return 'wizardPaused';
    if (after.key !== state.key) {
      // Some answers reveal more fields on the same step. Scan those before choosing Next.
      if (after.signature === state.signature || after.step?.current !== state.step?.current ||
          after.url !== state.url || visited.size >= 60) return 'wizardPaused';
      state = after; continue;
    }
    if (!filled) return null; // keep the field-specific warning
    if (after.manual) return 'wizardManual';
    setPhase(run, 'checking equipment tables');
    if (!after.editor) {
      const result = await inPage((s, req) => window.__kh.wizardEntry(s, 'open', req), [after, S.fillScope === 'req']);
      if (result === 'opened') {
        await RunReports.event(run.report, 'reportOpened', run.step);
        parent = after;
        state = await readWizardState(after.origin);
        if (!state?.editor) return 'wizardPaused';
        continue;
      }
      if (result !== 'none') return result || 'wizardPaused';
    }
    setPhase(run, 'validating the step');
    const missing = items.filter(it => it.required && (!it.f.filled || it.f.invalid));
    // Before giving up, refill the empty or rejected required fields once with new values, then check again.
    if ((after.invalid || missing.length) && !fixedStep.has(after.key)) {
      fixedStep.add(after.key);
      const rows = missing.length ? missing : items.filter(it => it.f.invalid);
      const retry = await prepareRepair(rows);
      if (retry) {
        await RunReports.event(run.report, repairUsedAI ? 'reportSelfRepairAI' : 'reportSelfRepair', run.step, { n: retry.size });
        setPhase(run, 'repairing fields');
        await fillReviewed(after, run.report, { repairIds: retry });
        if (run.stopped) break;
        visited.delete(state.key);
        state = await readWizardState(state.origin);
        if (!state) return 'wizardPaused';
        continue;     // scan the step again: now-valid fields are skipped, and it moves on to Next
      }
    }
    if (after.invalid || missing.length) {
      run.fields = missing.map(it => it.label);
      await RunReports.event(run.report, 'reportValidation', run.step, { invalid: after.invalidNames.length, missing: missing.filter(it => !it.f.filled).length });
      return 'wizardInvalid';
    }
    if (after.editor) {
      if (run.stopped) break;
      const result = await inPage(s => window.__kh.wizardEntry(s, 'save'), [after]);
      if (result !== 'saved') return result || 'wizardPaused';
      await RunReports.event(run.report, 'reportSaved', run.step);
      state = await readWizardState(parent.origin);
      if (!state || state.modal || state.doc !== parent.doc || state.url !== parent.url || state.step?.current !== parent.step?.current) return 'wizardPaused';
      visited.delete(parent.key);
      parent = null;
      continue;
    }
    if (after.last || after.finalAction && !after.hasNext || after.formModal && !after.step && !after.hasNext && !state.hasNext) return 'wizardReview';
    setPhase(run, 'finding Next');
    // The portal can briefly re-render its footer after a fill (Next missing or
    // replaced by a spinner). Give it a few seconds to settle on the same step.
    for (let t = Date.now() + 8000; !run.stopped && (!after.hasNext || after.finalAction || after.nextDisabled) && Date.now() < t;) {
      await new Promise(resolve => setTimeout(resolve, 50));
      const again = await readWizardState(state.origin);
      if (!again || again.loading || again.leftSite || again.modal !== after.modal || again.doc !== after.doc ||
          again.step?.current !== after.step?.current || again.url !== after.url) break;
      after = again;
    }
    if (run.stopped) break;
    if (!after.hasNext || after.finalAction || visited.size >= 60) return 'wizardPaused';
    if (run.stopped) break;
    for (let attempt = 0; ; attempt++) {
      if (run.stopped) return 'wizardStopped';
      setPhase(run, 'clicking Next');
      const result = await inPage(expected => window.__kh?.wizardState(expected, true), [{ key: after.key, stable: after.stable, doc: after.doc, retry: attempt > 0 }]);
      if (result && result !== 'advanced') return result;
      setPhase(run, 'waiting for the page after clicking Next');
      const transition = await waitForNextStep(after, run, attempt < 2);
      if (transition.outcome === 'retry') {
        await RunReports.event(run.report, 'reportRetryNext', run.step);
        continue;
      }
      if (transition.outcome === 'rescan') {
        state = transition.state;
        if (++repairs > 2) return 'wizardInvalid';
        setPhase(run, 'rescanning after Next');
        await RunReports.event(run.report, 'reportRescanNext', run.step);
        visited.delete(state.key);
        repair = true;
        break;
      }
      if (transition.outcome !== 'advanced') return transition.outcome;
      state = transition.state;
      repairs = 0;
      await RunReports.event(run.report, 'reportAdvanced', run.step);
      break;
    }
  }
  return run.stopped ? 'wizardStopped' : 'wizardPaused';
}

// Stop works at once: the page stops filling before the next field, and the window is usable again
// right away. The stopped run only finishes its report in the background.
$('stopSteps').onclick = () => {
  const run = wizardRun;
  if (!run) return;
  run.stopped = true;
  inPage(() => window.__kh?.stop?.()).catch(() => {});
  releaseRun(run);
  msg(I18N.t('wizardStopped'), 'warn');
  showStatus('stop', 'stStopped');
};
function releaseRun(run) {
  if (wizardRun !== run) return;
  wizardRun = null;
  run.controls?.forEach(el => { el.inert = false; });
  showStep(); refreshStep(); refreshClearAvailability();
  $('fillMode').querySelector('.on:enabled')?.focus();
}
const END_STATUS = { wizardReview: ['ok', 'stDone'], wizardStopped: ['stop', 'stStopped'] };
async function startWizard() {
  if (wizardRun || recordingSingle || !wizardAvailable) return;
  if ($('scan').disabled || $('fill').classList.contains('loading') || waitingForAI() || loadingChoices || clearBusy) return;
  useLocalScanValues();
  const run = wizardRun = { stopped: false, phase: 'starting', outcome: 'wizardPaused', report: RunReports.begin('allSteps', formKey) };
  const controls = run.controls = document.querySelectorAll('header, .controls, #wrap, .actions > :not(.mode-slot), #guideLink');
  controls.forEach(el => { el.inert = true; });
  showStatus('work', 'stStarting');
  $('stopSteps').focus();
  try {
    await RunReports.save(run.report);
    const result = await stillReviewingFrame() ? await fillWizard(run) : 'wizardPaused';
    run.outcome = run.stopped ? 'wizardStopped' : result || 'field fill failed';
    if (wizardRun === run && (run.stopped || result)) msg(I18N.t(run.stopped ? 'wizardStopped' : result), result === 'wizardReview' ? 'ok' : 'warn');
    if (wizardRun === run) { const [tone, key] = END_STATUS[run.outcome] || ['warn', 'stNeedsYou']; showStatus(tone, key); }
  } catch { if (wizardRun === run) { msg(I18N.t('wizardPaused'), 'warn'); showStatus('warn', 'stNeedsYou'); } }
  finally {
    if (run.fields?.length) run.report.fields = run.fields.slice(0, 10);   // labels only, never values
    run.report.phase = run.phase;
    if (run.step) await RunReports.event(run.report, 'reportLastStep', run.step);
    await RunReports.finish(run.report, run.stopped ? 'wizardStopped' : run.outcome === 'field fill failed' ? 'reportFailed' : run.outcome);
    lastWizardReport = `Last All steps run: step ${run.step || '?'} · ${run.phase} · ${run.outcome}` + (run.fields?.length ? ' · ' + run.fields.join(' / ') : '');
    releaseRun(run);     // nothing to do if Stop already gave the window back
  }
}

$('clearForm').onclick = async () => {
  if (clearBusy) return;
  clearBusy = true; ++clearCheck; $('clearForm').disabled = true;
  try {
    if (!await stillReviewingFrame()) return;
    if (!await inPage(() => window.__kh?.hasClearable(true))) { msg(I18N.t('nothingToClear')); return; }
    if (!await ask({ title: I18N.t('cfClearT'), text: I18N.t('clearConfirm'), ok: I18N.t('cfClearOk'), danger: true })) return;
    if (!await stillReviewingFrame()) return;
    busy('clearForm', true);
    const r = await inPage(l => window.__kh?.clear(l, true, true), [I18N.lang]);
    const n = typeof r === 'number' ? r : r?.n || 0, left = r?.left || 0;
    if (!n && !left) { msg(I18N.t('nothingToClear')); return; }
    await forgetReview();
    items = []; render(true);
    showStatus(null);
    if (left) msg(I18N.t('cleared', { n }) + '\n' + I18N.t('clearLeft', { n: left }), 'warn');
    else { msg(I18N.t('cleared', { n }), 'ok'); done('clearForm'); }
  } catch { discardReview(); msg(I18N.t('blocked'), 'err'); }
  finally {
    clearBusy = false; $('clearForm').classList.remove('loading');
    await refreshClearAvailability();
  }
};

// Settings → Help with a website: copy what AutoFill sees on the page (step bar, libraries, scanned fields) for the developer
$('copyPage').onclick = async () => {
  busy('copyPage', true);
  try {
    await inject();                                  // the current version's page script
    const report = await inPage(() => window.__kh.debugReport());
    const fields = items.length ? '\nScanned fields: ' + items.map(it => `${it.label} [${it.type}/${it.kind}]`).join(' · ') : '\nScanned fields: (not scanned yet)';
    await navigator.clipboard.writeText(report + fields + '\n' + (lastWizardReport || 'All steps has not run in this window') + '\nAutoFill window: v' + chrome.runtime.getManifest().version);
    setMsg(I18N.t('copiedPage'), 'ok'); done('copyPage');
  } catch (e) { setMsg(I18N.t('blocked'), 'err'); }
  finally { busy('copyPage', false); }
};
async function copyDetails() {
  try {
    const report = await inPage(() => window.__kh.debugReport());
    await navigator.clipboard.writeText(report);
    msg(I18N.t('copiedDetails'), 'ok');
  } catch { msg(I18N.t('copyFailed'), 'err'); }
}

/* ---------- Table ---------- */
document.addEventListener('uilang', () => { showKeyButton(); render(true); updateAIUi(); if ($('settings').hidden === false) { showHistory(); $('keyList').querySelectorAll('.krow').forEach(r => { const c = r.querySelector('.ks').className.split(' ')[1]; if (c) setStatus(r, c); r.querySelector('.kdel').title = I18N.t('removeKey'); }); } });

// Animation state: rows slide in after a new scan; a value that changed since the last render flashes.
let freshScan = false; const lastShown = new Map();
function render(keepMsg, changedItem = null) {
  if (activeGeneration && activeGeneration.review !== items) { activeGeneration = null; closeToast($('toasts').querySelector('.load')); }
  saveState();
  const tb = document.querySelector('tbody');
  const changedRow = changedItem && tb.rows[changedItem.i];
  const rowToReplace = changedRow?.reviewItem === changedItem ? changedRow : null;
  const active = document.activeElement;
  const activeItem = active.closest('tbody tr')?.reviewItem;
  const selection = activeItem && active.matches('input.v') ? [active.selectionStart, active.selectionEnd, active.selectionDirection] : null;
  let nextFocus;
  const entering = freshScan && items.length > 0; freshScan = false;
  tb.classList.toggle('enter', entering);
  if (!items.length) lastShown.clear();
  $('t').hidden = !items.length; $('emptyState').hidden = !!items.length;
  const emptyHelp = $('emptyState').querySelector('p');
  emptyHelp.dataset.i18nHtml = frameHint || (reviewedWizardPage?.chooseOpener ? 'chooseFormOpener' : 'readyText');
  emptyHelp.innerHTML = I18N.t(emptyHelp.dataset.i18nHtml);
  $('regen').classList.toggle('loading', !!activeGeneration);
  $('regen').disabled = !items.length || !!activeGeneration;
  showFillMode();
  const unsure = items.filter(x => x.kind === 'word').length, req = items.filter(x => x.required && x.kind !== 'skip').length, has = items.filter(x => x.f.filled).length;
  const chip = (key, count, symbol, cls = '') => {
    const label = I18N.t(key, { n: count });
    const full = I18N.t(key, { n: `<b>${count}</b>` });
    return `<span class="stat ${cls}" title="${label}"><span class="stat-full">${full}</span><span class="stat-short" aria-hidden="true">${symbol} <b>${count}</b></span></span>`;
  };
  $('stats').innerHTML = items.length ? chip('fields', items.length, '▤') + (req ? chip('required', req, '*', 'r') : '') + (unsure ? chip('unsure', unsure, '?', 'w') : '') + (has ? chip('hasValueN', has, '✓') : '') : '';
  $('stats').title = [...$('stats').children].map(c => c.title).join(' · ');
  fitToolbar();
  if (!keepMsg) { if (items.length) msg(I18N.t('checkEdit')); else msg(I18N.t('noFields'), 'err'); }
  const kindNames = new Map(KHGEN.KINDS.map(([kind, name]) => [kind, I18N.kind(kind, name)]));
  const rows = document.createDocumentFragment();
  const rowsToRender = rowToReplace ? [changedItem] : items;
  rowsToRender.forEach(it => {
    const tr = document.createElement('tr');
    if (entering && it.i < 6) tr.style.setProperty('--i', it.i);
    tr.reviewItem = it;
    tr.className = (it.kind === 'skip' ? 'skip' : it.kind === 'word' ? 'guess' : '') + (it.required ? ' isreq' : '') + (it.kind !== 'skip' && !inScope(it) ? ' out' : '');
    // Could not be filled, or the site refused the value: red row, like the red outline on the page
    const failed = it.rejected !== undefined || (it.f.invalid && it.f.filled);
    if (failed) { tr.classList.add('fail'); tr.title = I18N.t('rowFailed'); }
    const kindSel = document.createElement('select');
    kindSel.className = 'k';
    kindSel.setAttribute('aria-label', I18N.t('thKind') + ' · ' + it.label);
    kindSel.disabled = !!it.f.locked;
    kindSel.add(new Option(kindNames.get(it.kind), it.kind));
    // Populate the native picker before its pointer or keyboard default action.
    const expandKinds = () => {
      if (kindSel.options.length > 1) return;
      const options = document.createDocumentFragment();
      for (const [kind, name] of kindNames) options.append(new Option(name, kind, false, kind === it.kind));
      kindSel.replaceChildren(options);
    };
    kindSel.onpointerdown = kindSel.onfocus = kindSel.onkeydown = expandKinds;
    kindSel.onchange = () => { it.kind = kindSel.value; if (it.kind !== 'skip') it.value = valueFor(it); else delete it.lastFilledKind; render(true, it); };

    const kept = it.f.filled && it.kind === 'skip';
    const pageValue = it.type === 'password' ? '••••••••' : it.type === 'checkbox' && it.f.filled ? I18N.t('checked') : it.f.current;
    let input;
    const editablePhoto = it.type === 'file' && it.f.fileKind === 'image' && !it.f.locked;
    if (kept && !editablePhoto) {
      input = document.createElement('input');
      input.value = pageValue;
    } else if (it.options) {
      input = document.createElement('select');
      it.options.forEach(o => input.add(new Option(o.text, o.v, false, o.v === it.value)));
      if (!it.options.length) {
        const hint = it.f.afterField ? I18N.t('afterField', { field: it.f.afterField }) : I18N.t('anyOption');
        input.add(new Option(hint, '')); input.title = hint;
      }
    } else if (it.type === 'file') {                 // attachment: which test file to attach
      input = document.createElement('select');
      if (editablePhoto && it.f.filled) input.add(new Option(I18N.t('keepPhoto'), 'keep', false, kept));
      const photo = new Option(autoPhotoLabel(), 'image', false, !kept && it.value === 'image');
      photo.className = 'portrait-choice';
      input.add(photo);
      if (editablePhoto) {
        input.add(new Option(I18N.t('testFemalePhoto'), 'female', false, !kept && it.value === 'female'));
        input.add(new Option(I18N.t('testMalePhoto'), 'male', false, !kept && it.value === 'male'));
      }
      if (!kept) input.add(new Option(I18N.t('testPdf'), 'pdf', false, it.value === 'pdf'));
      const mine = ownFiles.get(it.i);
      if (!kept) input.add(new Option(mine ? '📎 ' + mine.name : I18N.t('ownFile'), 'own', false, it.value === 'own' && !!mine));
      if (mine) input.title = mine.name;
    } else if (it.type === 'checkbox') {
      input = document.createElement('select');
      input.add(new Option(I18N.t('checked'), 'checked', false, !!it.value)); input.add(new Option(I18N.t('unchecked'), '', false, !it.value));
    } else { input = document.createElement('input'); input.value = it.value; if (it.f.custom === 'select') input.placeholder = I18N.t('anyOption'); }
    input.className = 'v'; input.disabled = it.kind === 'skip' && !(kept && editablePhoto);
    if (!entering && lastShown.has(it.i) && lastShown.get(it.i) !== it.value) input.classList.add('changed');
    lastShown.set(it.i, it.value);
    const updateValue = () => {
      if (editablePhoto && it.f.filled && (kept || input.value === 'keep')) {
        if (input.value === 'keep') { it.kind = 'skip'; it.value = 'image'; }
        else { it.kind = 'file'; it.value = input.value; }
        render(true);
        return;
      }
      if (it.type === 'file' && input.value === 'own') { const prev = it.value; input.value = prev === 'own' && ownFiles.has(it.i) ? 'own' : prev; pickOwnFile(it); return; }
      if (it.value === input.value) return;
      it.value = input.value;
      lastShown.set(it.i, it.value);
      if (input.matches('input')) {
        clearTimeout(draftSaveTimer);
        draftSaveTimer = setTimeout(saveState, 180);
      } else {
        saveState();
      }
    };
    input.onchange = () => {
      updateValue();
      if (draftSaveTimer) saveState();
    };
    if (it.type !== 'file') input.oninput = updateValue;

    tr.innerHTML = `<td class="n"><span>${it.i + 1}</span></td><td class="lbl"><div class="field-line"><span class="t"></span><span class="s"></span></div></td><td></td><td></td>`;
    const t = tr.querySelector('.t'), s = tr.querySelector('.s');
    if (it.required) { const r = document.createElement('span'); r.className = 'req'; r.textContent = '*'; r.title = I18N.t('reqSmall'); t.append(r); }
    const label = it.label === '(no label)' ? I18N.t('noLabel') : it.label;
    t.append(label); t.title = label;
    input.setAttribute('aria-label', I18N.t('thValue') + ' · ' + label);
    // Plain words only (dropdown, date picker, file); ordinary text boxes need no extra word.
    const typeKey = it.f.custom === 'select' || /^select/.test(it.type) ? 'customSelect' : it.f.custom === 'date' ? 'customDate' : it.type === 'file' ? 'fileType' : null;
    if (failed) s.textContent = it.f.error || I18N.t('checkPageValue', { value: pageValue || '—' });
    else if (kept) s.textContent = I18N.t('hasValue');
    else s.textContent = [typeKey && I18N.t(typeKey), it.required && I18N.t('reqSmall')].filter(Boolean).join(' · ');
    s.title = s.textContent;
    if (it.kind !== 'skip' && it.langWhy !== 'type' && !it.options && it.type !== 'checkbox' && it.type !== 'file') {
      const L = langOf(it), tag = document.createElement('button');
      tag.type = 'button'; tag.className = 'lg ' + L + (it.langManual ? ' man' : ''); tag.textContent = L === 'kh' ? 'KH' : 'EN';
      tag.title = I18N.t(it.langManual ? 'langManual' : 'why_' + (it.langWhy || 'page')) + ' · ' + I18N.t('langClick');
      tag.setAttribute('aria-label', label + ' · ' + tag.textContent + ' · ' + I18N.t('langClick'));
      tag.onclick = e => { e.stopPropagation(); it.langManual = L === 'kh' ? 'en' : 'kh'; it.value = valueFor(it); render(true, it); };
      s.after(tag);
    }
    tr.children[2].append(kindSel); tr.children[3].append(input);
    if (it.f.custom === 'select' && !it.options?.length && it.kind !== 'skip') {
      const load = document.createElement('button');
      load.type = 'button'; load.className = 'btn btn-ghost btn-sm'; load.textContent = I18N.t('loadChoices');
      load.onclick = async () => {
        if (loadingChoices || $('fill').disabled) return;
        loadingChoices = true; load.disabled = true; $('fill').disabled = true; $('scan').disabled = true;
        try {
          const choices = await inPage(i => window.__kh.readOptions(i), [it.i]);
          if (!choices?.length) { msg(I18N.t('noChoices'), 'warn'); return; }
          it.options = choices;
          it.value = choices.find(o => o.v === it.value)?.v || choices[0].v;
          render(true, it);
          document.querySelectorAll('tbody tr')[it.i]?.querySelector('.v')?.focus();
        } catch { msg(I18N.t('blocked'), 'err'); }
        finally { loadingChoices = false; load.disabled = false; $('scan').disabled = false; $('fill').disabled = !items.length; }
      };
      const controls = document.createElement('div'); controls.className = 'choice-controls';
      controls.append(input, load); tr.children[3].append(controls);
    }
    tr.onmouseenter = () => inPage(i => window.__kh && window.__kh.flash(i), [it.i]).catch(() => {});   // show this field on the page
    if (it === activeItem) {
      const selector = ['.v', '.k', '.lg', '.choice-controls button'].find(s => active.matches(s));
      if (selector) nextFocus = tr.querySelector(selector + ':enabled') || tr.querySelector('.v:enabled, .k:enabled');
    }
    rows.append(tr);
  });
  if (rowToReplace) rowToReplace.replaceWith(rows); else tb.replaceChildren(rows);
  if (nextFocus) {
    nextFocus.focus({ preventScroll: true });
    if (selection && nextFocus.matches('input.v') && nextFocus.value === active.value) nextFocus.setSelectionRange(...selection);
  }
}

/* ---------- Settings view ---------- */
function updateAIUi() {
  const p = $('aiPill'), state = aiOn() ? 'on' : S.apiKeys.length ? 'off' : 'none';
  p.hidden = false; p.dataset.state = state;
  document.documentElement.classList.toggle('ai-on', state !== 'none');   // a key is saved: hide the "connect AI" tips
  p.textContent = I18N.t(state === 'on' ? 'aiPillOn' : state === 'off' ? 'aiPillOff' : 'aiPillNone');
  p.title = I18N.t(state === 'on' ? 'aiPillOnTitle' : 'aiPillOffTitle');
  fitToolbar();
  $('regen').querySelector('span').textContent = I18N.t(aiOn() ? 'newDataAI' : 'newData');
}
function showHistory() { $('historyCount').textContent = I18N.t('historyCount', { n: historyCount() }); }

let exportableRuns = [], exportingReport = false;
async function showReportCount() {
  try {
    const runs = await RunReports.list();
    exportableRuns = runs;
    $('reportCount').textContent = I18N.t(runs.length ? 'reportRuns' : 'reportEmpty', { n: runs.length });
    $('exportRuns').disabled = exportingReport || !runs.length;
  } catch { exportableRuns = []; $('reportCount').textContent = I18N.t('reportReadError'); $('exportRuns').disabled = true; }
}
chrome.storage.onChanged.addListener(changes => { if (changes[RunReports.key] && !$('settings').hidden) showReportCount(); });
document.addEventListener('uilang', () => { if (!$('settings').hidden) showReportCount(); });
document.addEventListener('reportwriteerror', () => msg(I18N.t('reportWriteError'), 'warn'));
$('exportRuns').onclick = async () => {
  const runs = exportableRuns;
  if (exportingReport || !runs.length) return;
  exportingReport = true;
  $('exportRuns').disabled = true;
  const filename = 'autofill-test-runs-' + new Date().toISOString().replace(/[:.]/g, '-') + '.md';
  try {
    // Open the picker directly from the click so the browser retains user activation.
    let file;
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        file = await window.showSaveFilePicker({ suggestedName: filename, id: 'test-reports', startIn: 'downloads',
          types: [{ description: 'Markdown', accept: { 'text/markdown': ['.md'] } }] });
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (error.name !== 'NotSupportedError') throw error;
      }
    }
    const blob = new Blob([RunReports.format(runs, I18N.t)], { type: 'text/markdown;charset=utf-8' });
    if (file) {
      const stream = await file.createWritable();
      await blob.stream().pipeTo(stream);
      setMsg(I18N.t('reportFileSaved'), 'ok');
    } else {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = filename;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg(I18N.t('reportDownloadStarted'), 'ok');
    }
    done('exportRuns');
  } catch { setMsg(I18N.t('reportFileError'), 'err'); }
  finally {
    exportingReport = false;
    $('exportRuns').disabled = !exportableRuns.length;
  }
};

let settingsOpener;
function openSettings(event) {
  settingsOpener = event.currentTarget;
  renderKeys(S.apiKeys); showModel(S.model); $('useAI').checked = S.useAI; showKeyButton();
  showHistory();
  showReportCount();
  document.querySelector('main').hidden = true; $('settings').hidden = false; enter($('settings'));
  if (settingsOpener === $('aiPill')) {
    $('apiKeysLabel').scrollIntoView({ block: 'start' });
    $('keyList').querySelector('input').focus({ preventScroll: true });
  }
}
$('aiPill').onclick = openSettings;
$('openSettings').onclick = openSettings;
$('closeSettings').onclick = () => {
  $('settings').hidden = true; document.querySelector('main').hidden = false;
  enter(document.querySelector('main')); updateAIUi();
  settingsOpener?.focus();
};
$('model').onchange = () => { $('customRow').hidden = $('model').value !== 'custom'; if (!$('customRow').hidden) $('modelCustom').focus(); };
/* ---------- API key list (up to 10) ---------- */
let showKeys = false;
function keyRow(value = '') {
  const row = document.createElement('div'); row.className = 'krow';
  row.innerHTML = '<span class="kn"></span><input type="password" placeholder="AIza..." autocomplete="off" spellcheck="false"><span class="ks"></span><button class="kdel" type="button">×</button>';
  const input = row.querySelector('input'); input.value = value; input.type = showKeys ? 'text' : 'password';
  input.setAttribute('aria-labelledby', 'apiKeysLabel');
  input.oninput = () => setStatus(row, '');
  row.querySelector('.kdel').title = I18N.t('removeKey');
  row.querySelector('.kdel').onclick = () => {
    const finish = () => { row.remove(); if (!$('keyList').children.length) $('keyList').append(keyRow()); numberKeys(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
    row.classList.add('leave'); row.addEventListener('animationend', finish, { once: true });
  };
  return row;
}
function setStatus(row, st, m = '') { const e = row.querySelector('.ks'); e.className = 'ks ' + st; e.textContent = st ? I18N.t('st_' + st) : ''; e.title = m || e.textContent; }
function numberKeys() {
  const rows = [...$('keyList').children];
  rows.forEach((r, i) => { r.querySelector('.kn').textContent = i + 1; });
  $('addKey').hidden = rows.length >= KHAI.MAX_KEYS;
  const n = readKeys().length; $('keyCount').textContent = n ? '(' + n + '/' + KHAI.MAX_KEYS + ')' : '';
}
function renderKeys(keys) {
  $('keyList').innerHTML = '';
  (keys.length ? keys : ['']).forEach(k => $('keyList').append(keyRow(k)));
  numberKeys();
  if (aiOn() && keys.length > 1) setStatus($('keyList').children[(S.keyIndex || 0) % keys.length], 'active');
}
const readKeys = () => [...new Set([...$('keyList').querySelectorAll('input')].map(i => i.value.trim()).filter(Boolean))];
$('addKey').onclick = () => { if ($('keyList').children.length < KHAI.MAX_KEYS) { const r = keyRow(); r.classList.add('enter'); $('keyList').append(r); numberKeys(); r.querySelector('input').focus(); } };
$('keyList').addEventListener('input', numberKeys);
/* ---------- Import / export / paste several keys at once ---------- */
// Gemini keys look like "AIza" + 35 characters. Find them anywhere in a file or pasted text;
// if none look like that, take one key per line (ignoring empty and # comment lines).
function findKeys(text) {
  const keys = String(text).match(/AIza[0-9A-Za-z_\-]{30,}/g);
  if (keys) return [...new Set(keys)];
  return [...new Set(String(text).split(/[\r\n,;]+/).map(x => x.trim().replace(/^["']|["']$/g, '')).filter(x => x && !x.startsWith('#') && !/\s/.test(x) && x.length >= 20))];
}
// Put keys in the list (existing ones first, no duplicates, at most 10) and save them right away.
async function addKeys(found) {
  const before = readKeys(), all = [...new Set([...before, ...found])];
  const kept = all.slice(0, KHAI.MAX_KEYS), added = kept.length - before.length, skipped = all.length - kept.length;
  renderKeys(kept);
  await save({ apiKeys: kept, keyIndex: 0 }); updateAIUi();
  const summary = I18N.t(added || skipped ? 'imported' : 'alreadySaved', { n: added });
  setMsg(summary + (skipped ? '\n' + I18N.t('overKeyLimit', { s: skipped }) : ''), skipped || !added ? 'warn' : 'ok');
  return added;
}
$('importKeys').onclick = () => { $('keyFile').value = ''; $('keyFile').click(); };
$('keyFile').onchange = async () => {
  const file = $('keyFile').files[0]; if (!file) return;
  if (file.size > 200000) { setMsg(I18N.t('importNone'), 'err'); return; }
  const found = findKeys(await file.text());
  if (!found.length) { setMsg(I18N.t('importNone'), 'err'); return; }
  if (await addKeys(found)) done('importKeys');
};
$('exportKeys').onclick = () => {
  const keys = readKeys();
  if (!keys.length) { setMsg(I18N.t('noKeysToExport'), 'warn'); return; }
  const text = '# AutoFill: Gemini API keys (' + new Date().toISOString().slice(0, 10) + ')\n# Keep this file private. Anyone with it can use these API keys.\n' + keys.join('\n') + '\n';
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a'); a.href = url; a.download = 'autofill-gemini-keys.txt'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setMsg(I18N.t('exported', { n: keys.length }), 'ok'); done('exportKeys');
};
// Pasting several keys into one box spreads them over the rows.
$('keyList').addEventListener('paste', async e => {
  const found = findKeys(e.clipboardData?.getData('text') || '');
  if (found.length < 2) return;
  e.preventDefault();
  e.target.value = '';
  await addKeys(found);
});
// Show / Hide keys: the button changes to "Hide" with a crossed-out eye, and the keys fade in.
const EYE = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const EYE_OFF = '<path d="M9.9 4.2A10.4 10.4 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-2.6 3.8"/><path d="M6.6 6.6C3.7 8.5 2 12 2 12s3.5 8 10 8a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m2 2 20 20"/>';
function showKeyButton() {
  const b = $('showKey');
  b.querySelector('svg').innerHTML = showKeys ? EYE_OFF : EYE;                 // fixed icons, no page text
  b.querySelector('span').textContent = I18N.t(showKeys ? 'hideShort' : 'showShort');
  b.setAttribute('aria-pressed', String(showKeys)); b.classList.toggle('on', showKeys);
}
$('showKey').onclick = () => { showKeys = !showKeys; showKeyButton();
  $('keyList').querySelectorAll('input').forEach(i => { i.type = showKeys ? 'text' : 'password'; i.classList.remove('reveal'); void i.offsetWidth; i.classList.add('reveal'); }); };
document.addEventListener('click', e => { if (e.target.closest('#getKey')) chrome.tabs.create({ url: 'https://aistudio.google.com/apikey' }); });

$('saveAI').onclick = async () => {
  const apiKeys = readKeys(), model = readModel(), useAI = $('useAI').checked;
  if (useAI && !apiKeys.length) { setMsg(I18N.t('needKey'), 'err'); return; }
  await save({ apiKeys, keyIndex: 0, model, useAI }); updateAIUi(); renderKeys(apiKeys);
  setMsg(I18N.t('savedKeys', { n: apiKeys.length }), 'ok'); done('saveAI');
};
$('testKey').onclick = async () => {
  const model = readModel();
  const rows = [...$('keyList').children].filter(r => r.querySelector('input').value.trim());
  if (!rows.length) { setMsg(I18N.t('needKey'), 'err'); return; }
  busy('testKey', true); setMsg(I18N.t('testing'), 'load');
  rows.forEach(r => setStatus(r, 'testing'));
  const res = await Promise.all(rows.map(async r => { const c = await KHAI.check(r.querySelector('input').value.trim(), model); setStatus(r, c.status, c.message); return c.status; }));
  const ok = res.filter(x => x === 'ok').length;
  setMsg(I18N.t('testKeys', { ok, n: rows.length, m: model }), ok === rows.length ? 'ok' : ok ? 'warn' : 'err');
  busy('testKey', false); if (ok === rows.length) done('testKey');
};
$('clearHistory').onclick = async () => {
  if (!await ask({ title: I18N.t('cfHistoryT'), text: I18N.t('clearHistoryConfirm'), ok: I18N.t('clearHistory'), danger: true })) return;
  await save({ history: {}, people: [] }); showHistory(); setMsg(I18N.t('historyCleared'), 'ok'); done('clearHistory');
};
$('resetAll').onclick = async () => {
  if (!await ask({ title: I18N.t('cfResetT'), text: I18N.t('resetConfirm'), ok: I18N.t('resetAll'), danger: true })) return;
  ++scanRevision;
  draftKey = '';
  const sessionKeys = Object.keys(await chrome.storage.session.get(null));
  await chrome.storage.session.remove(sessionKeys.filter(k => k.startsWith('scan:') || k.startsWith('formDraft:') || k === RunReports.key));
  await chrome.storage.local.clear();
  S = { ...DEFAULTS, history: {}, people: [] };
  renderKeys([]); showModel(DEFAULTS.model); $('useAI').checked = false; showScope();
  KHTHEME.reset();
  items = []; render(true); updateAIUi(); showHistory(); setMsg(I18N.t('resetDone'), 'ok'); done('resetAll');
};

// Remove page highlights when popup closes without filling
addEventListener('pagehide', () => {
  if (draftSaveTimer) saveState();
  if (tabId) chrome.scripting.executeScript({ target: { tabId }, func: () => window.__kh && window.__kh.clearMarks() }).catch(() => {});
});
chrome.tabs.onRemoved.addListener(id => { if (id === tabId) window.close(); });

/* Re-scan the live form before restoring its review. DOM indices belong only to that scan. */
let scanRevision = 0, draftKey = '';
const draftStore = chrome.extension.inIncognitoContext ? chrome.storage.session : chrome.storage.local;
const legacyKey = 'scan:' + tabId;

function canRemember(it) {
  return !it.f.locked && it.type !== 'password' && it.kind !== 'password' && it.type !== 'file';
}

function autoPhotoLabel() {
  const gender = P.portraitGender ?? P.g;
  return I18N.t('auto') + ' · ' + I18N.t(gender === 1 ? 'testFemalePhoto' : 'testMalePhoto');
}

let draftSaveTimer = 0;
function saveState() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = 0;
  if (!draftKey || !items.length) return;
  P.portraitGender = KHGEN.portraitGender(items, P.portraitGender ?? P.g);
  for (const option of document.querySelectorAll('.portrait-choice')) {
    option.text = autoPhotoLabel();
  }
  const rows = items.filter(canRemember).map(it => {
    const keepPage = it.f.filled && it.kind === 'skip';
    const current = it.currentOption ?? it.f.current;
    const value = keepPage ? current : it.value;
    const invalid = value === it.rejected || (keepPage && it.f.invalid);
    if (keepPage && !invalid) it.accepted = value;
    const accepted = it.accepted;
    const row = { key: it.fieldKey, value: invalid ? accepted : value,
      kind: keepPage ? null : it.kind, accepted, langManual: it.langManual };
    if (it.lastFilledKind && it.lastFilledValue === current) {
      row.lastFilledKind = it.lastFilledKind;
      row.lastFilledValue = current;
    }
    if (it.f.filled && !keepPage) row.original = current;
    if (it.f.custom === 'select' && it.options?.length && !keepPage && !invalid) row.options = it.options;
    return row;
  });
  return draftStore.set({ [draftKey]: { rows, lang, person: { ...P, dob: P.dob.toISOString() } } });
}

async function forgetReview() {
  const key = draftKey;
  draftKey = '';
  if (key) await draftStore.remove(key);
  await chrome.storage.session.remove(legacyKey);
}

async function recoverReview({ url, rows, frameScope }, revision, continuation = false) {
  if (draftSaveTimer) await saveState();
  if (revision !== scanRevision) return false;
  // Include the complete URL and the live field identities. A different form on the same page
  // gets its own draft, and reordering distinct fields does not move values between them.
  const identity = JSON.stringify([url, rows.filter(it => !it.f.locked).map(it => it.fieldKey).sort(), ...(frameScope || [])]);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const key = 'formDraft:' + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  let saved = continuation ? null : (await draftStore.get(key))[key];
  let migrated = false;
  if (!saved && !continuation && !frameScope) {
    const old = (await chrome.storage.session.get(legacyKey))[legacyKey];
    if (old?.url === url && old.items?.length === rows.length && rows.every((it, i) =>
      it.label === old.items[i].label && it.type === old.items[i].type && it.f.hint === old.items[i].f.hint)) {
      saved = { lang: old.lang, person: old.P, rows: old.items.map((it, i) => ({
        key: rows[i].fieldKey, value: it.f.filled && it.kind === 'skip' ? undefined : it.value,
        kind: it.f.filled && it.kind === 'skip' ? null : it.kind, langManual: it.langManual })) };
      migrated = true;
    }
  }
  if (revision !== scanRevision) return false;
  items = rows;
  draftKey = rows.length ? key : '';
  if (!rows.length) return false;
  if (saved) {
    lang = saved.lang || lang;
    if (saved.person?.dob) P = { ...saved.person, dob: KHGEN.profileBirthDate(new Date(saved.person.dob), rows) };
    showLang();
    const byField = new Map();
    for (const entry of saved.rows) {
      if (!byField.has(entry.key)) byField.set(entry.key, []);
      byField.get(entry.key).push(entry);
    }
    for (const it of items) {
      const entry = byField.get(it.fieldKey)?.shift();
      if (!entry || !canRemember(it)) continue;
      it.accepted = entry.accepted;
      if (entry.lastFilledKind && sameShown(entry.lastFilledValue, it.currentOption ?? it.f.current)) {
        it.lastFilledKind = entry.lastFilledKind;
        it.lastFilledValue = entry.lastFilledValue;
        if (entry.langManual) it.langManual = entry.langManual;
      }
      if (it.f.filled && entry.original !== (it.currentOption ?? it.f.current)) continue;
      if (entry.value == null || (it.options?.length && !it.options.some(o => o.v === entry.value))) continue;
      it.kind = entry.kind ?? it.kind;
      it.value = entry.value;
      if (it.f.custom === 'select' && entry.options?.some(o => o.v === entry.value)) it.options = entry.options;
      if (entry.langManual) it.langManual = entry.langManual;
    }
  }
  if (!saved) return false;
  freshScan = true;
  render(true); msg(I18N.t(saved ? 'restored' : 'checkEdit'));
  if (migrated) await chrome.storage.session.remove(legacyKey);
  return true;
}

load().then(async () => {
  const tab = await chrome.tabs.get(tabId);
  // 'AutoFill — page title', without saying AutoFill twice when the page is AutoFill's own (the guide)
  const pageTitle = (tab.title || '').replace(/^AutoFill\s*[—–-]\s*/i, '').trim();
  document.title = pageTitle && !/^AutoFill$/i.test(pageTitle) ? 'AutoFill — ' + pageTitle : 'AutoFill';
  // Opened by the Reload button: scan right away (a saved table for this form still comes back)
  const rescan = new URLSearchParams(location.search).has('rescan');
  needReconnect = rescan;
  if (!scanRevision && await scanPage()) needReconnect = false;
  if (rescan) refreshStep();
}).then(refreshClearAvailability);

// First-open welcome: shown once, then remembered.
(async () => {
  const W = 'autofill-welcomed';
  try { if ((await chrome.storage.local.get(W))[W]) return; } catch { return; }
  const box = $('welcome'), done = () => { box.hidden = true; chrome.storage.local.set({ [W]: true }); };
  $('welOk').onclick = done;
  $('welAiBtn').onclick = () => { done(); $('openSettings').click(); };
  box.hidden = false; $('welOk').focus();
})();

// After a successful fill without AI, suggest Gemini (at most 3 times, never once a key is saved).
async function aiNudge() {
  if (S.apiKeys.length) return;
  const K = 'autofill-ai-nudges';
  try {
    const n = (await chrome.storage.local.get({ [K]: 0 }))[K];
    if (n >= 3) return;
    chrome.storage.local.set({ [K]: n + 1 });
  } catch { return; }
  setTimeout(() => toast('info', I18N.t('aiNudge'), { label: I18N.t('welAiBtn'), run: () => $('openSettings').click() }), 1200);
}
