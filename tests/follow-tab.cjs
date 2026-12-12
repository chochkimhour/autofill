// One AutoFill window follows you between tabs: run with `node tests/follow-tab.cjs "path/to/chrome"`.
// 1. Clicking the toolbar icon on another tab moves the open AutoFill window there (no second window).
// 2. Switching tabs in the browser and pressing Refresh in AutoFill moves the window to the tab in front.
// Each time the window scans the new page by itself.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), { spawn } = require('child_process');
const assert = require('node:assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(f, l, t = 20000) { const d = Date.now() + t; while (Date.now() < d) { const v = await f().catch(() => null); if (v) return v; await sleep(100); } throw Error('timeout ' + l); }
(async () => {
  if (!process.argv[2] || !fs.existsSync(process.argv[2])) { console.error('Pass the path to a Chrome for Testing executable.'); process.exit(2); }
  const root = path.resolve(__dirname, '..');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'af-follow-')), ext = path.join(temp, 'ext'), prof = path.join(temp, 'p'); fs.mkdirSync(ext);
  for (const n of fs.readdirSync(root)) if (/\.(js|html|json|css)$/.test(n) || ['fonts', 'portraits', 'icons'].includes(n)) fs.cpSync(path.join(root, n), path.join(ext, n), { recursive: true });
  const mf = path.join(ext, 'manifest.json'), m = JSON.parse(fs.readFileSync(mf)); m.host_permissions.push('http://127.0.0.1/*'); fs.writeFileSync(mf, JSON.stringify(m));
  const page = label => `<!doctype html><meta charset=utf-8><title>${label}</title><form><label>${label}<input></label><label>Email<input type=email></label></form>`;
  const provider = http.createServer((q, r) => r.end('<html><body><h2>Step 1 of 2</h2><form><label>Embedded email<input type="email"></label><button type="button">Next</button></form><script>document.querySelector("button").onclick = () => {document.querySelector("h2").textContent="Step 2 of 2"; document.querySelector("form").innerHTML="<label>City<input name=city></label>"};</script></body></html>'));
  await new Promise(r => provider.listen(0, '127.0.0.1', r));
  const srv = http.createServer((q, r) => {
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (q.url === '/host') return r.end('<iframe src="/nested"></iframe><iframe hidden src="/b"></iframe><iframe src="http://localhost:' + srv.address().port + '/denied"></iframe>');
    if (q.url === '/nested') return r.end('<iframe src="http://127.0.0.1:' + provider.address().port + '/survey"></iframe>');
    r.end(page(q.url.includes('b') ? 'Company name' : 'First name'));
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const b = spawn(process.argv[2], ['--headless', '--no-first-run', '--disable-gpu', '--disable-extensions-except=' + ext, '--load-extension=' + ext, '--user-data-dir=' + prof, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let id = 0, buf = ''; const req = new Map();
  b.stdio[4].setEncoding('utf8').on('data', d => { buf += d; let e; while ((e = buf.indexOf('\0')) !== -1) { const msg = JSON.parse(buf.slice(0, e)); buf = buf.slice(e + 1); if (req.has(msg.id)) { req.get(msg.id)(msg); req.delete(msg.id); } } });
  const send = async (method, params = {}, sessionId) => { const mm = { method, params, sessionId, id: ++id }; const p = new Promise(r => req.set(mm.id, r)); b.stdio[3].write(JSON.stringify(mm) + '\0'); const r = await p; if (r.error) throw Error(r.error.message); return r.result; };
  const ev = async (s, x) => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const att = async t => (await send('Target.attachToTarget', { targetId: t, flatten: true })).sessionId;
  const problems = [];
  try {
    let ws; await until(async () => { for (const t of (await send('Target.getTargets')).targetInfos) if (t.type === 'service_worker' && t.url.endsWith('/background.js')) { const s = await att(t.targetId); if (await ev(s, "chrome.runtime.getManifest().name") === 'AutoFill') { ws = s; return t; } } }, 'worker');
    await ev(ws, "chrome.storage.local.set({ 'autofill-welcomed': true })");
    await send('Target.createTarget', { url: base + '/a' }); await send('Target.createTarget', { url: base + '/b' });
    const tabOf = p => until(() => ev(ws, `chrome.tabs.query({}).then(ts => ts.find(t => (t.url || '').endsWith('${p}') && t.status === 'complete')?.id)`), 'tab ' + p);
    const A = await tabOf('/a'), B = await tabOf('/b');
    // The AutoFill window and what its table shows
    const reviewWindows = () => ev(ws, "chrome.windows.getAll({ populate: true }).then(ws => ws.filter(w => w.type === 'popup').map(w => ({ id: w.id, url: w.tabs[0].url || w.tabs[0].pendingUrl })))");
    const uiSession = async () => { for (const t of (await send('Target.getTargets')).targetInfos) if (t.type === 'page' && t.url.includes('popup.html')) return att(t.targetId); };
    const tableOf = async () => { const s = await uiSession(); return s && ev(s, "typeof items !== 'undefined' && items.length ? items.map(it => it.label).join(',') : ''"); };

    // Open AutoFill on tab A
    await ev(ws, `chrome.tabs.get(${A}).then(openReview)`);
    await until(async () => /First name/.test(await tableOf() || ''), 'scan of tab A');
    const first = (await reviewWindows())[0];

    // 1. Toolbar icon on tab B: the same window moves to B and scans it
    await ev(ws, `chrome.tabs.get(${B}).then(openReview)`);
    await until(async () => /Company name/.test(await tableOf() || ''), 'scan of tab B after toolbar click');
    const afterIcon = await reviewWindows();
    if (afterIcon.length !== 1) problems.push('toolbar click opened ' + afterIcon.length + ' AutoFill windows (want 1)');
    if (afterIcon[0]?.id !== first.id) problems.push('toolbar click made a new window instead of moving the open one');
    if (!afterIcon[0]?.url.includes('tab=' + B)) problems.push('window is not on tab B: ' + afterIcon[0]?.url);

    // 2. Bring tab A to the front in the browser, then press Refresh in AutoFill
    const winA = await ev(ws, `chrome.tabs.get(${A}).then(t => t.windowId)`);
    await ev(ws, `chrome.tabs.update(${A}, { active: true }).then(() => chrome.windows.update(${winA}, { focused: true }))`);
    const ui = await uiSession();
    const front = await ev(ui, 'activePageTab().then(t => t && t.id)');
    if (front !== A) problems.push('AutoFill sees tab ' + front + ' in front, not tab A (' + A + ')');
    else {
      await ev(ui, "$('reloadApp').click()");
      await until(async () => /First name/.test(await tableOf() || ''), 'scan of tab A after Refresh');
      const afterRefresh = await reviewWindows();
      if (afterRefresh.length !== 1 || afterRefresh[0].id !== first.id) problems.push('Refresh did not keep the same window');
      if (!afterRefresh[0]?.url.includes('tab=' + A)) problems.push('Refresh did not move the window to tab A: ' + afterRefresh[0]?.url);
      // The toolbar icon on tab A now finds the moved window (no second window)
      await ev(ws, `chrome.tabs.get(${A}).then(openReview)`); await sleep(500);
      if ((await reviewWindows()).length !== 1) problems.push('toolbar click after Refresh opened a second window');
    }
    // 3. A site AutoFill may not use yet (its address is hidden): Refresh asks the browser for access to websites
    //    instead of giving up. Here the answer is Deny, so the window stays and says to use the toolbar icon.
    await send('Target.createTarget', { url: base.replace('127.0.0.1', 'localhost') + '/c' });
    const C = await until(() => ev(ws, "chrome.tabs.query({ windowType: 'normal' }).then(ts => { const t = ts.sort((x, y) => y.id - x.id)[0]; return t && t.id > " + B + " && t.status === 'complete' ? t.id : null; })"), 'tab C');     // newest tab (its address and title are hidden)
    const winC = await ev(ws, `chrome.tabs.get(${C}).then(t => t.windowId)`);
    await ev(ws, `chrome.tabs.update(${C}, { active: true }).then(() => chrome.windows.update(${winC}, { focused: true }))`);
    const ui3 = await uiSession();
    await ev(ui3, "window.__asked = null; chrome.permissions.request = o => { window.__asked = o.origins; return Promise.resolve(false); }");
    await ev(ui3, "$('reloadApp').click()");
    const asked = await until(() => ev(ui3, 'window.__asked'), 'permission request for tab C');
    if (!asked.includes('https://*/*') || !asked.includes('http://*/*')) problems.push('hidden-address site asked for ' + JSON.stringify(asked) + ' (want websites in general)');
    await until(() => ev(ui3, "!!document.querySelector('#toasts .toast.warn, .msg.warn, [data-type=warn]') || /toolbar/i.test(document.body.innerText)"), 'switch-tab message after Deny');
    if (!(await reviewWindows())[0]?.url.includes('tab=' + A)) problems.push('after Deny the window moved away from tab A');
    // Back to tab A for the last check
    await ev(ws, `chrome.tabs.update(${A}, { active: true }).then(() => chrome.windows.update(${winA}, { focused: true }))`);
    // Refresh on the same tab still just rescans (the window stays on that tab)
    const ui2 = await uiSession();
    await ev(ui2, "$('reloadApp').click()"); await sleep(1500);
    if (!(await reviewWindows())[0]?.url.includes('tab=' + A)) problems.push('Refresh on the same tab moved the window');
    await ev(ui2, 'openLang()');
    assert.deepEqual(await ev(ui2, "[...$('langMenu').querySelectorAll('button')].map(b => b.dataset.l)"), ['mix','kh','en']);
    for (const [key, choice] of [['Home','mix'], ['ArrowDown','kh'], ['ArrowDown','en']]) {
      assert.equal(await ev(ui2, "document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:" + JSON.stringify(key) + ",bubbles:true}));document.activeElement.dataset.l"), choice);
    }
    await ev(ui2, 'document.activeElement.click()');
    assert.equal(await ev(ui2, 'lang'), 'en');

    await ev(ws, 'chrome.tabs.update(' + A + ',{url:' + JSON.stringify(base + '/host') + '})');
    try {
      await until(() => ev(ui2, "items.length === 1 && items[0].label === 'Embedded email' && liveStep?.current === 1 && !$('scan').disabled"), 'nested permitted form');
    } catch (err) {
      const current = await ev(ui2, "findReviewFrame().then(target => ({target,reviewFrame,liveStep,labels:items.map(it=>it.label)})).catch(e => e.message)");
      throw Error(err.message + ' ' + JSON.stringify(current));
    }
    await ev(ui2, 'fillOneStep()');
    assert.ok(await ev(ui2, "inPage(() => document.querySelector('input').value.includes('@'))"));
    assert.equal(await ev(ui2, "$('statusNext').hidden"), false);
    await ev(ui2, 'goNextStep()');
    await until(() => ev(ui2, "liveStep?.current === 2 && items[0]?.label === 'City'"), 'embedded second step');
    await ev(ws, 'chrome.scripting.executeScript({target:{tabId:' + A + '},func:() => {document.body.innerHTML="<form><label>Host phone<input type=tel></label></form>";}})');
    await until(() => ev(ui2, "items[0]?.label === 'Host phone' && !liveStep && reviewFrame === 0"), 'host form after frame removal');
    const onHost = func => ev(ws, 'chrome.scripting.executeScript({target:{tabId:' + A + '},func:' + func.toString() + '}).then(r=>r[0].result)');
    await onHost(() => { document.body.innerHTML = '<iframe src="/a"></iframe><iframe src="/b"></iframe>'; });
    await until(() => onHost(() => [...document.querySelectorAll('iframe')].every(el => el.contentDocument?.querySelector('input'))), 'both embedded forms loaded');
    await ev(ui2, 'scanPage(true)');
    assert.ok(await ev(ui2, "items.length === 0 && frameHint === 'chooseEmbeddedForm'"));
    await onHost(() => {
      const [first, second] = document.querySelectorAll('iframe');
      first.contentDocument.querySelector('input').value = 'Keep this value';
      second.contentDocument.querySelector('input').focus();
    });
    await ev(ui2, 'scanPage(true)');
    assert.ok(await ev(ui2, "items.some(it => it.label === 'Company name')"));
    await ev(ui2, 'fillOneStep()');
    await ev(ui2, "$('clearForm').click()");
    await until(() => ev(ui2, "!$('dialog').hidden"), 'clear confirmation');
    await ev(ui2, "$('dialog').querySelector('[data-act=yes]').click()");
    await until(() => ev(ui2, '!clearBusy'), 'embedded clear completed');
    assert.equal(await ev(ui2, 'runStatus'), null);
    assert.deepEqual(await onHost(() => [...document.querySelectorAll('iframe')].map(el => el.contentDocument.querySelector('input').value)), ['Keep this value','']);
    await onHost(() => { document.body.innerHTML = '<iframe src="http://localhost:' + location.port + '/denied"></iframe>'; });
    await until(() => ev(ui2, "items.length === 0 && frameHint === 'embeddedAccess'"), 'inaccessible embed guidance');
  } catch (e) { problems.push(e.message); }
  finally { b.kill(); srv.close(); provider.close(); }
  if (problems.length) { console.error('Follow-tab problems:\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log('Tab switching, language menu order, embedded step detection, focused-frame filling and clearing, and inaccessible-frame guidance passed.');
})();
