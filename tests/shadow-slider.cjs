// Shadow DOM and slider check. Run from the project root:
// node tests/shadow-slider.cjs "path/to/chrome"
// Loads gen.js + filler.js into a page whose fields sit inside web components (open shadow roots,
// one nested) next to normal fields and sliders, then checks scan finds them in page order with
// labels, and fill puts valid values in.
const fs = require('fs'), path = require('path'), os = require('os'), http = require('http'), { spawn } = require('child_process');
const assert = require('node:assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  if (!process.argv[2] || !fs.existsSync(process.argv[2])) { console.error('Pass the path to a Chrome for Testing executable.'); process.exit(2); }
  const root = path.resolve(__dirname, '..');
  const scripts = ['gen.js', 'filler.js'].map(n => fs.readFileSync(path.join(root, n), 'utf8')).join('\n;\n');
  const html = `<!doctype html><meta charset=utf-8><body><form>
<label>Email<input type=email name=email></label>
<my-field label="First name"></my-field>
<p>Phone number</p><my-field></my-field>
<my-card></my-card>
<label>Satisfaction <input type=range min=1 max=5 name=rating></label>
<label>Volume <input type=range min=0 max=1 step=0.25 name=vol></label>
<label>City<input name=city></label>
</form>
<script>
customElements.define('my-field', class extends HTMLElement { connectedCallback() {
  const r = this.attachShadow({ mode: 'open' });
  r.innerHTML = '<div><input part=input></div>';
  r.querySelector('input').addEventListener('input', e => this.dataset.got = e.target.value);
}});
customElements.define('my-card', class extends HTMLElement { connectedCallback() {
  const r = this.attachShadow({ mode: 'open' });
  r.innerHTML = '<section><label for=n>Last name</label><input id=n><my-field label="Occupation"></my-field></section>';
}});
</script>`;
  const srv = http.createServer((_, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(html); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'af-shadow-'));
  const b = spawn(process.argv[2], ['--headless', '--no-first-run', '--disable-gpu', '--user-data-dir=' + prof, '--remote-debugging-pipe', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let id = 0, buf = ''; const req = new Map();
  b.stdio[4].setEncoding('utf8').on('data', d => { buf += d; let e; while ((e = buf.indexOf('\0')) !== -1) { const m = JSON.parse(buf.slice(0, e)); buf = buf.slice(e + 1); if (req.has(m.id)) { req.get(m.id)(m); req.delete(m.id); } } });
  const send = async (method, params = {}, sessionId) => { const m = { method, params, sessionId, id: ++id }; const p = new Promise(r => req.set(m.id, r)); b.stdio[3].write(JSON.stringify(m) + '\0'); const r = await p; if (r.error) throw Error(method + ': ' + r.error.message); return r.result; };
  const problems = [];
  try {
    const { targetId } = await send('Target.createTarget', { url: 'http://127.0.0.1:' + srv.address().port });
    const { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
    const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    for (let t = 0; t < 50 && !(await ev('document.readyState === "complete" && !!document.querySelector("my-card")')); t++) await sleep(100);
    await ev(scripts + ';0');
    const rows = await ev('window.__rows = window.__kh.scan("en"); window.__rows.map(r => ({ label: r.label, kind: r.kind, type: r.type, value: r.value }))');
    console.log(rows.map(r => `  ${r.label} → ${r.kind} = ${r.value}`).join('\n'));
    const want = ['Email', 'First name', 'Phone number', 'Last name', 'Occupation', 'Satisfaction', 'Volume', 'City'];
    const got = rows.map(r => r.label);
    if (JSON.stringify(got) !== JSON.stringify(want)) problems.push('scan order/labels: ' + JSON.stringify(got));
    for (const [label, lo, hi, step] of [['Satisfaction', 1, 5, 1], ['Volume', 0, 1, 0.25]]) {
      const r = rows.find(x => x.label === label), v = Number(r?.value);
      if (!r || r.kind !== 'number' || !(v >= lo && v <= hi) || Math.abs((v - lo) / step - Math.round((v - lo) / step)) > 1e-9) problems.push(label + ' slider value ' + r?.value);
    }
    const res = await ev('window.__kh.fill(window.__rows, null, true)');
    if (res.failed) problems.push('fill failed: ' + JSON.stringify(res));
    const filled = await ev(`(() => { const deep = (root, out = []) => { for (const e of root.querySelectorAll('*')) { if (e.matches('input')) out.push(e); if (e.shadowRoot) deep(e.shadowRoot, out); } return out; }; return deep(document).map(i => i.value); })()`);
    const empty = filled.filter(v => v === '').length;
    if (empty) problems.push(empty + ' field(s) still empty after fill: ' + JSON.stringify(filled));
    const got2 = await ev('document.querySelector("my-field").dataset.got || ""');
    if (!got2) problems.push('web component did not receive the input event');
    assert.equal(await ev('__kh.wizardState().fields'), want.length, 'live detection includes nested shadow fields');

    await ev(`document.body.innerHTML = '<main><x-registration></x-registration></main>';
      window.formRoot = document.querySelector('x-registration').attachShadow({mode:'open'});
      formRoot.innerHTML = '<form><div aria-label="Registration steps"><button type="button" aria-label="Account">1</button><button type="button" aria-current="step" aria-label="Contact">2</button></div><span id="caption">Notes</span><div contenteditable="plaintext-only" aria-labelledby="caption"></div></form>';`);
    const scan = await ev('__kh.scan("en").map(r => r.label)');
    assert.deepEqual(scan, ['Notes'], 'plaintext editor uses its shadow-local accessible name');
    assert.deepEqual(await ev('__kh.wizardState().step'), {current:2,total:2,label:'Contact'});
    await ev(`formRoot.querySelector('form > div').outerHTML = '<progress aria-label="Application steps" value="2" max="5"></progress>'`);
    assert.deepEqual(await ev('__kh.liveStep()'), {current:2,total:5,label:''});
    await ev(`formRoot.querySelector('progress').outerHTML = '<div role="progressbar" aria-label="Upload" aria-valuenow="25" aria-valuemax="100">25%</div>'`);
    assert.equal(await ev('__kh.liveStep()'), null, 'upload progress is not a wizard step');
    await ev(`formRoot.querySelector('[role=progressbar]').setAttribute('aria-valuetext','ជំហានទី ២ នៃ ៥')`);
    assert.deepEqual(await ev('__kh.liveStep()'), {current:2,total:5,label:''});
    await ev(`formRoot.innerHTML = '<span id="city-label">City</span><button role="combobox" aria-labelledby="city-label" aria-controls="cities" aria-expanded="false">Choose</button><div id="cities" role="listbox" hidden><div role="option">Phnom Penh</div><div role="option">Kampot</div></div><div inert><input aria-label="Inactive field"></div><button type="button">Continue</button>';
      const combo = formRoot.querySelector('[role=combobox]');
      combo.onclick = () => { const list = formRoot.querySelector('#cities'); list.hidden = !list.hidden; combo.setAttribute('aria-expanded', !list.hidden); };`);
    assert.deepEqual(await ev('__kh.scan("en").map(row => row.label)'), ['City']);
    assert.deepEqual(await ev('__kh.readOptions(0).then(rows => rows.map(r => r.text))'), ['Phnom Penh','Kampot']);
    assert.ok(await ev('__kh.wizardState().supported && __kh.wizardState().safeNext'), 'formless main with one Continue action');
  } finally { b.kill(); srv.close(); }
  if (problems.length) { console.error('FAIL\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log('Shadow DOM fields and sliders are scanned and filled.');
})().catch(e => { console.error(e); process.exit(1); });
