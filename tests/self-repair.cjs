// AutoFill fixes common problems by itself: run with `node tests/self-repair.cjs "path/to/chrome"`.
// 1. A field that rejects the first value gets a new value and is filled again (no red row left).
// 2. A "Saved successfully" pop-up with one OK button is closed; error pop-ups and questions are left alone.
// 3. With Gemini on (a fake Gemini here), the site's error message is sent to Gemini, which works out a value the site accepts.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), { spawn } = require('child_process');
const assert = require('node:assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(f, l, t = 20000) { const d = Date.now() + t; while (Date.now() < d) { const v = await f().catch(() => null); if (v) return v; await sleep(100); } throw Error('timeout ' + l); }
const PAGES = {
  // The site clears the reference number the first time (as if the server said "already used"), then accepts.
  '/reject': `<form><label>Full name <input name=n required></label><label>Reference number <input name=ref id=ref required></label></form>
    <script>window.tries = 0; const ref = document.getElementById('ref');
    ref.addEventListener('change', () => { if (++tries === 1) setTimeout(() => { ref.value = ''; ref.dispatchEvent(new Event('input', { bubbles: true })); }, 0); });</script>`,
  // A site-specific instruction outside the local format parser exercises the optional AI fallback.
  '/strict': `<form><label>Full name <input name=n required></label><div class=field><label for=ref>Reference number</label><input name=ref id=ref required>
    <span class=error-message id=err></span></div></form>
    <script>window.tries = 0; const ref = document.getElementById('ref'), err = document.getElementById('err');
    ref.addEventListener('change', () => { tries++; if (!ref.value.startsWith('KH-')) setTimeout(() => { ref.value = ''; ref.setAttribute('aria-invalid', 'true'); err.textContent = 'Use the KH- regional prefix and the six-digit permit sequence'; ref.dispatchEvent(new Event('input', { bubbles: true })); }, 0); else { ref.removeAttribute('aria-invalid'); err.textContent = ''; } });</script>`,
  '/diagnose': '<form><label>Full name<input id="person"></label><label>Email<input id="email" type="email"></label>' +
    '<label>Reference code<input id="ref" aria-describedby="hint err"></label><span id="hint">Your registration reference</span><span id="err" class="field-error"></span>' +
    '<label>Permit code<input id="permit" pattern="[A-Z]{2}-[0-9]{4}"></label><label>Weight<input id="weight" type="number" min="-2.75" max="-1" step=".5"></label>' +
    '<label>Serial code<input id="serial"></label></form><script>window.writes = {}; document.querySelector("form").onchange = ({target:t}) => {' +
    '(writes[t.id] ||= []).push(t.value); if (t.id === "email" && writes.email.length === 1) t.value="";' +
    'if (t.id === "ref") document.getElementById("err").textContent = /^TX-[0-9]{6}$/.test(t.value) ? "" : "Must start with TX- followed by 6 digits";' +
    'if (t.id === "serial") t.pattern="SN-[0-9]{3}"; };</script>',
  '/partial': '<form><label>Weight<input type=number step=2 id="weight" aria-describedby="rangeHelp"></label><span id="rangeHelp" class="field-error"></span>' +
    '<label>Reference code<input id="ref" pattern="(?!)" aria-describedby="refHelp"></label><span id="refHelp" class="error-message">Choose an active project first</span></form>' +
    '<script>window.writes = {}; document.querySelector("form").onchange = ({target:t}) => {(writes[t.id] ||= []).push(t.value);' +
    'if(t.id === "weight") document.getElementById("rangeHelp").textContent = +t.value >= 3000 && +t.value <= 3020 ? "" : "តម្លៃត្រូវស្ថិតនៅចន្លោះពី ៣០០០ ដល់ ៣០២០";};</script>',
  '/notice-ok': `<div role=dialog aria-modal=true><p>Saved successfully</p><button onclick="this.closest('[role=dialog]').remove(); window.shut = true">OK</button></div>`,
  '/notice-kh': `<div role=dialog aria-modal=true><p>រក្សាទុកដោយជោគជ័យ</p><button onclick="this.closest('[role=dialog]').remove(); window.shut = true">យល់ព្រម</button></div>`,
  '/notice-error': `<div role=dialog aria-modal=true><p>Save failed. Please try again.</p><button onclick="window.shut = true">OK</button></div>`,
  '/notice-question': `<div role=dialog aria-modal=true><p>Saved successfully. Submit the application now?</p><button onclick="window.shut = true">OK</button><button>Cancel</button></div>`,
};
(async () => {
  if (!process.argv[2] || !fs.existsSync(process.argv[2])) { console.error('Pass the path to a Chrome for Testing executable.'); process.exit(2); }
  const root = path.resolve(__dirname, '..');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'af-repair-')), ext = path.join(temp, 'ext'), prof = path.join(temp, 'p'); fs.mkdirSync(ext);
  for (const n of fs.readdirSync(root)) if (/\.(js|html|json|css)$/.test(n) || ['fonts', 'portraits', 'icons'].includes(n)) fs.cpSync(path.join(root, n), path.join(ext, n), { recursive: true });
  const mf = path.join(ext, 'manifest.json'), m = JSON.parse(fs.readFileSync(mf)); m.host_permissions.push('http://127.0.0.1/*'); fs.writeFileSync(mf, JSON.stringify(m));
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end('<!doctype html><meta charset=utf-8><body>' + (PAGES[q.url] || '')); });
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
    let ws, wurl; await until(async () => { for (const t of (await send('Target.getTargets')).targetInfos) if (t.type === 'service_worker' && t.url.endsWith('/background.js')) { const s = await att(t.targetId); if (await ev(s, "chrome.runtime.getManifest().name") === 'AutoFill') { ws = s; wurl = t.url; return t; } } }, 'worker');
    await ev(ws, "chrome.storage.local.set({ 'autofill-welcomed': true })");

    // 1. Rejected value → new value, filled again
    const pg = await send('Target.createTarget', { url: base + '/reject' }); const ps = await att(pg.targetId);
    const tab = await until(() => ev(ws, "chrome.tabs.query({}).then(ts => ts.find(t => (t.url || '').endsWith('/reject') && t.status === 'complete')?.id)"), 'tab');
    const pop = await send('Target.createTarget', { url: wurl.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') }); const ui = await att(pop.targetId);
    await until(() => ev(ui, "typeof items !== 'undefined' && items.length === 2 && !activeGeneration && !$('scan').disabled"), 'scan', 15000);
    await ev(ui, "$('fill').click()");
    await until(() => ev(ps, 'window.tries >= 2 && document.getElementById("ref").value'), 'second attempt filled the reference', 15000);
    await sleep(2500);
    const tries = await ev(ps, 'window.tries'), ref = await ev(ps, 'document.getElementById("ref").value');
    const red = await ev(ui, "document.querySelectorAll('tbody tr.fail').length");
    if (process.env.AF_DEBUG) console.log(await ev(ui, 'JSON.stringify(items.map(x => [x.label, x.kind, x.value, x.rejected, x.f.filled, x.f.invalid]))'), tries, ref);
    if (!ref) problems.push('reference number still empty after self-repair (tries ' + tries + ')');
    if (red) problems.push(red + ' red row(s) left after self-repair');
    if (tries > 3) problems.push('refilled ' + tries + ' times (should stop after one repair)');

    // 3. Gemini fixes a value using the site's message (fake Gemini answers inside the AutoFill window)
    await send('Target.closeTarget', { targetId: pop.targetId });
    await send('Page.navigate', { url: base + '/diagnose' }, ps);
    await until(() => ev(ps, "location.pathname === '/diagnose' && !!window.writes"), 'local validation fixture');
    const diagnosis = await send('Target.createTarget', { url: wurl.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') });
    const local = await att(diagnosis.targetId);
    await until(() => ev(local, "items.length === 6 && !$('scan').disabled && !activeGeneration"), 'local review');
    await ev(local, 'fillOneStep()');
    const writes = await ev(ps, 'window.writes');
    assert.equal(writes.person.length, 1);
    assert.equal(new Set(writes.email).size, 2);
    assert.equal(writes.ref.length, 2);
    assert.match(writes.ref[1], /^TX-[0-9]{6}$/);
    assert.equal(writes.permit.length, 1);
    assert.match(writes.permit[0], /^[A-Z]{2}-[0-9]{4}$/);
    assert.equal(writes.weight.length, 1);
    assert.equal(writes.serial.length, 2);
    assert.match(writes.serial[1], /^SN-[0-9]{3}$/);
    assert.ok(await ev(ps, 'document.querySelector("form").checkValidity()'));
    assert.equal(await ev(local, 'document.querySelectorAll("tbody tr.fail").length'), 0);
    await send('Page.navigate', { url: base + '/partial' }, ps);
    await until(() => ev(local, "items.length === 2 && reviewedWizardPage?.url.endsWith('/partial') && !$('scan').disabled"), 'mixed repair outcomes');
    assert.equal(await ev(local, 'fillReviewed()'), false);
    const partial = await ev(ps, 'window.writes');
    assert.equal(partial.ref.length, 1, 'an impossible pattern gets no automated retry');
    assert.equal(partial.weight.length, 2);
    assert.ok(+partial.weight[1] >= 3000 && +partial.weight[1] <= 3020 && +partial.weight[1] % 2 === 0);
    assert.equal(await ev(local, "document.querySelector('tr.fail .s').textContent"), 'Choose an active project first');
    assert.ok(await ev(local, "runStatus.key === 'stSomeFailed' && runStatus.vars.n === 1 && runStatus.vars.t === 2"));
    await send('Target.closeTarget', { targetId: diagnosis.targetId });
    await ev(ws, "chrome.storage.local.set({ apiKeys: ['AIzaSyFakeKeyForTests000000000000000000'], useAI: true })");
    await send('Page.navigate', { url: base + '/strict' }, ps);
    await until(() => ev(ps, "location.pathname === '/strict' && document.readyState === 'complete'"), 'strict page');
    const pop2 = await send('Target.createTarget', { url: 'about:blank' }); const ui2 = await att(pop2.targetId);
    await send('Page.enable', {}, ui2);
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__fixPrompt = '';
      window.fetch = async (url, o) => {
        const body = JSON.parse(o.body), text = body.contents[0].parts[0].text, ids = Object.keys(body.generationConfig.responseSchema.properties);
        const fixing = /refused/.test(text);
        if (fixing) window.__fixPrompt = text;
        const out = Object.fromEntries(ids.map(i => [i, fixing ? 'KH-482913' : (/Reference/.test(text) && i === '1' ? 'REF-0001' : 'Sok Dara')]));
        return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }] }) };
      };` }, ui2);
    await send('Page.navigate', { url: wurl.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') }, ui2);
    await until(() => ev(ui2, "typeof items !== 'undefined' && items.length === 2 && !activeGeneration && !$('scan').disabled"), 'scan with AI', 15000);
    await ev(ui2, "$('fill').click()");
    await until(() => ev(ps, 'document.getElementById("ref").value.startsWith("KH-")'), 'Gemini value accepted by the site', 15000);
    await sleep(2500);
    const prompt = await ev(ui2, 'window.__fixPrompt');
    if (!/KH- regional prefix/.test(prompt)) problems.push('the site error message was not sent to Gemini');
    if (!/refusedValue/.test(prompt)) problems.push('the refused value was not sent to Gemini');
    const red2 = await ev(ui2, "document.querySelectorAll('tbody tr.fail').length");
    if (red2) problems.push(red2 + ' red row(s) left after the Gemini fix');
    await ev(ws, "chrome.storage.local.set({ apiKeys: [], useAI: false })");

    // 2. Pop-ups: only plain success notices are closed
    const want = { '/notice-ok': true, '/notice-kh': true, '/notice-error': false, '/notice-question': false };
    for (const [url, close] of Object.entries(want)) {
      await send('Page.navigate', { url: base + url }, ps);
      await until(() => ev(ps, `location.pathname === '${url}' && document.readyState === 'complete'`), url);
      await ev(ws, `chrome.scripting.executeScript({ target: { tabId: ${tab} }, files: ['gen.js', 'filler.js'] })`);
      const did = await ev(ws, `chrome.scripting.executeScript({ target: { tabId: ${tab} }, func: () => window.__kh.dismissNotice() }).then(r => r[0].result)`);
      const closed = await ev(ps, '!!window.shut');
      if (did !== close || closed !== close) problems.push(`${url}: closed=${closed} (want ${close})`);
    }
  } catch (e) { problems.push(e.message); }
  finally { b.kill(); srv.close(); }
  if (problems.length) { console.error('Self-repair problems:\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log('Local format analysis, targeted repairs, mixed outcomes, Gemini fallback and success-dialog checks passed.');
})();
