importScripts('reports.js');
const reviewUrl = chrome.runtime.getURL('popup.html');
const opening = new Set();

// Window size and place for any device: the size the user last chose (else 720 × 540), never larger than the
// browser window it opens from (small laptops, tablets, Chromebooks) and never smaller than 420 × 380, centred
// over that window. A full-screen or maximized browser window is the screen, so this also works there.
// The window always asks to be "normal": on macOS a window opened from a full-screen browser becomes full screen
// otherwise (and some versions ignore the request, so it is set again after opening).
const DEFAULT_SIZE = { width: 720, height: 540 }, MIN_SIZE = { width: 420, height: 380 };
async function windowSize(tab) {
  const saved = (await chrome.storage.local.get('reviewSize')).reviewSize;
  let width = saved?.width || DEFAULT_SIZE.width, height = saved?.height || DEFAULT_SIZE.height;
  try {
    const from = await chrome.windows.get(tab.windowId);
    if (from.width && from.height) {
      width = Math.max(MIN_SIZE.width, Math.min(width, from.width - 24));
      height = Math.max(MIN_SIZE.height, Math.min(height, from.height - 24));
      return { width, height,
        left: Math.max(0, Math.round(from.left + (from.width - width) / 2)),
        top: Math.max(0, Math.round(from.top + Math.max(0, (from.height - height) / 3))) };
    }
  } catch { /* the page's window is unknown: the browser chooses the place */ }
  return { width, height };
}
// Remember the size the user gives the AutoFill window (only real resizes of a normal window)
let sizeTimer = 0;
chrome.windows.onBoundsChanged?.addListener(async w => {
  if (w.type !== 'popup' || w.state !== 'normal') return;
  const ids = Object.entries(await chrome.storage.session.get(null)).filter(([k]) => k.startsWith('reviewWindow:')).map(([, v]) => v);
  if (!ids.includes(w.id)) return;
  clearTimeout(sizeTimer);
  sizeTimer = setTimeout(() => chrome.storage.local.set({ reviewSize: { width: Math.max(MIN_SIZE.width, w.width), height: Math.max(MIN_SIZE.height, w.height) } }), 400);
});

async function openReview(tab, extra = '') {
  if (opening.has(tab.id)) return;
  opening.add(tab.id);
  const key = 'reviewWindow:' + tab.id;
  try {
    const previous = (await chrome.storage.session.get(key))[key];
    if (previous !== undefined && !extra) {
      try {
        await chrome.windows.update(previous, { focused: true });
        // This click gave AutoFill access to the page again (activeTab): let the open window scan it
        chrome.runtime.sendMessage({ type: 'reconnected', tabId: tab.id }).catch(() => {});
        return;
      } catch { /* The user closed the previous review window. */ }
    }
    // An AutoFill window is already open for another tab: move it to this tab instead of opening a second window
    if (!extra) {
      const open = Object.entries(await chrome.storage.session.get(null)).filter(([k]) => k.startsWith('reviewWindow:'));
      for (const [oldKey, windowId] of open) {
        try {
          const w = await chrome.windows.get(windowId, { populate: true });
          const view = w.tabs?.[0];
          if (!view) continue;
          await chrome.storage.session.remove(oldKey);
          await chrome.storage.session.set({ [key]: windowId });
          await chrome.tabs.update(view.id, { url: reviewUrl + '?tab=' + tab.id + '&rescan=1' });
          await chrome.windows.update(windowId, { focused: true });
          return;
        } catch { await chrome.storage.session.remove(oldKey); }     // that window was closed
      }
    }
    const size = await windowSize(tab);
    const review = await chrome.windows.create({
      url: reviewUrl + '?tab=' + tab.id + extra, type: 'popup', focused: true, state: 'normal',
      ...size, incognito: tab.incognito
    });
    if (review.state !== 'normal') await chrome.windows.update(review.id, { state: 'normal', width: size.width, height: size.height }).catch(() => {});
    await chrome.storage.session.set({ [key]: review.id });
  } finally {
    opening.delete(tab.id);
  }
}

chrome.action.onClicked.addListener(openReview);

// Run in the site's JS world so a picker created inside its click handler can be handed
// to the content script, even when the site never appends the input to the document.
function openPhotoInput(token) {
  const button = document.querySelector('[data-kh-photo="' + token + '"]');
  if (!button || button.matches(':disabled,[type="submit"],[type="reset"]')) return false;
  const proto = HTMLInputElement.prototype, restore = [];
  const preventSubmit = event => event.preventDefault();
  try {
    for (const name of ['click', 'showPicker']) {
      const original = proto[name], descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (typeof original !== 'function') continue;
      Object.defineProperty(proto, name, { configurable: true, writable: true, value: function (...args) {
        if (this.type !== 'file') return original.apply(this, args);
        button.dispatchEvent(new MouseEvent('kh-photo-' + token, { relatedTarget: this }));
      } });
      restore.push(() => descriptor ? Object.defineProperty(proto, name, descriptor) : delete proto[name]);
    }
    if (button.type === 'submit') button.addEventListener('click', preventSubmit, true);
    button.click();
    return true;
  } finally {
    button.removeEventListener('click', preventSubmit, true);
    for (const undo of restore) undo();
  }
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'open-photo-input' || !sender.tab || !/^[a-f0-9]{32}$/.test(message.token)) return;
  const target = sender.documentId ? { tabId: sender.tab.id, documentIds: [sender.documentId] } :
    { tabId: sender.tab.id, frameIds: [sender.frameId] };
  chrome.scripting.executeScript({ target, world: 'MAIN', func: openPhotoInput, args: [message.token] })
    .then(results => respond(results[0]?.result === true), () => respond(false));
  return true;
});

// Only the extension reads these packaged photos. Content scripts receive the selected JPEG.
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'test-portrait' || !['male', 'female'].includes(message.portrait)) return;
  fetch(chrome.runtime.getURL('portraits/' + message.portrait + '.jpg')).then(async response => {
    if (!response.ok) throw new Error('Missing portrait');
    const reader = new FileReader();
    reader.onload = () => respond(reader.result);
    reader.onerror = () => respond(null);
    reader.readAsDataURL(await response.blob());
  }).catch(() => respond(null));
  return true;
});

// Left over from 2.0.73–2.0.77, when the refresh button restarted AutoFill
chrome.storage.local.remove('reopenAfterReload').catch(() => {});
chrome.tabs.onRemoved.addListener(id => chrome.storage.session.remove('reviewWindow:' + id));

// Keyboard shortcuts also work while the review window has focus.
chrome.commands.onCommand.addListener(async (cmd, tab) => {
  if (cmd !== 'fill-en' && cmd !== 'fill-kh') return;
  const lang = cmd === 'fill-kh' ? 'kh' : 'en';
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  const tabId = tab.url?.startsWith(reviewUrl + '?tab=') ? Number(new URL(tab.url).searchParams.get('tab')) : tab.id;
  const page = tabId === tab.id ? tab : await chrome.tabs.get(tabId).catch(() => null);
  const report = RunReports.begin('reportShortcut', page?.url);
  let outcome = 'reportFailed';
  try {
    // Send the page scripts only to frames that do not already hold this version (they are ~500 KB).
    const version = chrome.runtime.getManifest().version;
    const probe = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: v => window.__kh?.version === v, args: [version] });
    const missing = probe.filter(r => r.result !== true).map(r => r.frameId);
    if (missing.length) await chrome.scripting.executeScript({ target: { tabId, frameIds: missing }, files: ['places.js', 'gen.js', 'filler.js'] });
    const frames = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: async l => {
        try {
          const rows = window.__kh.scan(l);
          const { n, total, failed } = await window.__kh.fill(rows, l);
          return { scanned: rows.length, attempted: total, filled: n, failed };
        } catch (e) { return { error: String(e?.message || e) }; }
      }, args: [lang]
    });
    // One frame that fails (an ad or a broken widget) must not hide what the other frames filled.
    const counts = { scanned: 0, attempted: 0, filled: 0, failed: 0 };
    const broken = frames.filter(f => !f.result || f.result.error);
    for (const frame of frames) if (frame.result && !frame.result.error) for (const field of Object.keys(counts)) counts[field] += frame.result[field];
    if (broken.length === frames.length) throw new Error(broken[0]?.result?.error || 'No frame returned its fill result');
    if (broken.length) counts.failedFrames = broken.length;
    await RunReports.event(report, 'reportFields', null, counts);
    if (counts.failed || counts.failedFrames) outcome = counts.filled ? 'reportPartial' : 'reportFailed';
    else outcome = counts.filled ? 'reportDone' : 'reportNoChanges';
  } catch (e) {
    // e.g. chrome:// pages, the Web Store, or no permission for this tab: show it on the toolbar icon.
    console.warn('AutoFill quick fill failed:', e.message);
    chrome.action.setBadgeBackgroundColor({ color: '#d97706', tabId }).catch(() => {});
    chrome.action.setBadgeText({ text: '!', tabId }).catch(() => {});
    chrome.action.setTitle({ title: 'AutoFill: this page can\'t be filled (' + e.message + ')', tabId }).catch(() => {});
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '', tabId }).catch(() => {});
      chrome.action.setTitle({ title: 'AutoFill', tabId }).catch(() => {});
    }, 6000);
  } finally { await RunReports.finish(report, outcome); }
});
