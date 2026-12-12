// Run from the project root with Node 22+ and a Chrome for Testing executable:
// node tests/wizard-recovery.cjs "path/to/chrome"
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawn } = require('node:child_process');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check, label, timeout = 20000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await sleep(100);
  }
  throw Error('Timed out waiting for ' + label);
}

// Local replica of the portal's public step header, document card and footer.
// A draft save and a final submission are counted separately.
function form() {
  const scenario = location.pathname.slice(1);
  if (scenario.startsWith('entry-plus-')) {
    window.result = {opened:0, saved:0, submitted:0};
    document.body.innerHTML = '<main><form><label>Organization<input name="company"></label>' +
      '<section><h2>Contacts</h2><button type="button" id="add">＋</button><table><tbody><tr><td>No records</td></tr></tbody></table></section>' +
      '<button type="button" id="next">Next</button></form></main>';
    const form = document.querySelector('form');
    form.onsubmit = e => { e.preventDefault(); result.submitted++; };
    document.querySelector('#add').onclick = () => {
      result.opened++;
      const box = document.createElement('dialog');
      box.innerHTML = '<label>Contact email<input name="email" type="email" required></label><button type="button">Create record</button>';
      form.append(box); box.showModal();
      box.querySelector('button').onclick = () => {
        const value = box.querySelector('input').value;
        if (!value) return;
        result.saved++; result.email = value; form.querySelector('td').textContent = value;
        box.close(); box.remove();
      };
    };
    document.querySelector('#next').onclick = () => { form.innerHTML = '<h2>Review</h2><button type="submit">Submit</button>'; };
    return;
  }
  if (scenario.startsWith('launcher-')) {
    window.result = { opened: 0, submitted: 0, unrelated: 0 };
    const manual = scenario === 'launcher-manual';
    const inline = scenario === 'launcher-inline';
    const trigger = scenario === 'launcher-ambiguous' ? '<button id="open" aria-haspopup="dialog">+</button><button id="other" aria-haspopup="dialog">+</button>'
      : manual ? '<button id="open" aria-expanded="false" aria-controls="edit">＋</button>'
      : scenario === 'launcher-icon' ? '<button id="open" aria-haspopup="dialog"><svg data-icon="plus"></svg></button>'
      : scenario === 'launcher-list' ? '<button id="open">+</button><table><tbody></tbody></table>'
      : '<button id="open" aria-labelledby="createLabel">+</button><span id="createLabel">បង្កើតថ្មី</span>';
    document.body.innerHTML = '<main><h1>Contacts</h1>' + trigger +
      '<button id="cart">Add to cart</button><button id="zoom" title="Zoom in">+</button></main>';
    if (manual) document.querySelector('main').insertAdjacentHTML('beforeend', '<form><label>Company<input id="background"></label></form>');
    if (scenario === 'launcher-create' || inline) document.querySelector('main').insertAdjacentHTML('beforeend', '<input id="background" placeholder="Filter contacts">');
    document.querySelector('#cart').onclick = document.querySelector('#zoom').onclick = () => result.unrelated++;
    if (document.querySelector('#other')) document.querySelector('#other').onclick = () => result.unrelated++;
    const makePanel = () => {
      const panel = document.createElement('div');
      panel.id = 'edit';
      if (!manual && !inline) panel.setAttribute('popover','auto');
      document.body.append(panel);
      panel.innerHTML = '<form><h2>Contact details</h2><label>Full name<input name="name"></label>' +
        '<label>Email<input required type="email" name="email"></label><button type="submit">Create</button></form>';
      panel.querySelector('form').onsubmit = e => { e.preventDefault(); result.submitted++; };
      panel.querySelector('[name=name]').value = 'Existing name';
      if (scenario === 'launcher-delayed') {
        const label = panel.querySelector('[name=email]').closest('label');
        label.remove();
        setTimeout(() => panel.querySelector('form').append(label), 900);
      }
      return panel;
    };
    const mounted = scenario === 'launcher-ambiguous' ? makePanel() : null;
    document.querySelector('#open').onclick = () => {
      result.opened++;
      if (!mounted) document.querySelector('#open').setAttribute('aria-expanded','true');
      const panel = mounted || makePanel();
      if (!manual && !inline) panel.showPopover();
    };
    return;
  }
  if (scenario === 'large-form') {
    window.result = {};
    const rows = Array.from({ length: 160 }, (_, i) =>
      i % 2 ? '<div><label for="f' + i + '">Contact email ' + i + '</label><input type="email" id="f' + i + '"></div>'
        : '<div><label>Contact name ' + i + '<input name="name' + i + '"></label></div>');
    document.body.innerHTML = '<main><h1>Attendees</h1><form>' + rows.join('') + '</form></main>';
    document.querySelector('input').addEventListener('input', () => {
      document.querySelector('#f159').value = 'directory@example.org';
    });
    return;
  }
  if (scenario === 'auto-rescan') {
    window.result = { submitted: 0 };
    document.body.innerHTML = '<main><h1>Contact us</h1><form id="c"><label>Full name<input name="name"></label><label>Email<input name="email" type="email"></label>' +
      '<label>Do you have a company? <select id="hasCo"><option value="">Choose</option><option value="y">Yes</option></select></label></form></main>';
    document.querySelector('#c').onsubmit = e => { e.preventDefault(); result.submitted++; };
    window.addField = () => document.querySelector('#c').insertAdjacentHTML('beforeend', '<label>Company name<input name="company"></label>');
    return;
  }
  if (scenario === 'doc-on-click') {
    // An upload box with no file input until Upload is clicked (the input is made on the fly, as many sites do).
    window.result = { submitted: 0 };
    document.body.innerHTML = '<main><h1>Permit</h1><form id="d"><label>Full name<input name="name"></label>' +
      '<div class="doc"><p>Transfer document <span>*</span></p><div class="zone">Max size 20.0 MB <span class="name"></span><button type="button" id="up">Upload</button></div></div></form></main>';
    document.querySelector('#up').onclick = () => {
      const input = document.createElement('input'); input.type = 'file'; input.accept = '.pdf';
      input.onchange = () => setTimeout(() => { document.querySelector('.zone .name').textContent = input.files[0].name; }, 1200);   // the "server" answers after 1.2 s
      input.click();
    };
    return;
  }
  if (scenario === 'reveal-upload') {
    // Like MAFF: choosing "Shareholder" as the role shows an upload box whose file input is hidden behind a button.
    window.result = { submitted: 0 };
    document.body.innerHTML = '<main><h1>Application</h1><form id="r"><label>Full name<input name="name"></label>' +
      '<label>Role *<select id="role" required><option value="">Choose</option><option value="dir">Director</option><option value="share">Shareholder</option></select></label><div id="more"></div></form></main>';
    window.pickRole = v => {
      const role = document.querySelector('#role'); role.value = v; role.dispatchEvent(new Event('change', { bubbles: true }));
    };
    document.querySelector('#role').onchange = e => {
      document.querySelector('#more').innerHTML = e.target.value === 'share'
        ? '<div><label>Transfer document *</label><div class="border-dashed">Max 20.0 MB <button type="button" onclick="this.nextElementSibling.click()">Upload</button><input hidden type="file" accept=".pdf" id="doc"></div></div>'
        : e.target.value === 'dir' ? '<div><p>Board decision *</p><div class="zone">PDF, max 5 MB <button type="button">Upload</button></div></div>' : '';
    };
    return;
  }
  if (scenario === 'any-save-error') {
    // A normal site (no MAFF layout): Next shows a toast "Failed to save" and an error under a field, and stays on step 1.
    window.result = { clicks: 0, submitted: 0, saves: 0, early: 0 };
    document.body.innerHTML = '<main><h1>Membership</h1><ol class="steps"><li aria-current="step">Details</li><li>Contact</li><li>Review</li></ol>' +
      '<form id="m"><label>Full name<input name="name" required></label><label>Email<input name="email" type="email" required></label><button type="button" id="mnext">Next</button></form></main>';
    const m = document.querySelector('#m');
    m.onsubmit = e => { e.preventDefault(); result.submitted++; };
    m.querySelector('#mnext').onclick = () => {
      result.clicks++; result.saves++;
      const btn = m.querySelector('#mnext'); btn.disabled = true;
      setTimeout(() => {
        btn.disabled = false;
        document.body.insertAdjacentHTML('beforeend', '<div class="toast" role="alert">Failed to save. Please try again later.</div>');
      }, 200);
    };
    return;
  }
  if (scenario.startsWith('popup-') || scenario === 'inline-show') {
    // Pop-up forms: opened by the user, opened by the site itself, or behind an "Apply now" button.
    window.result = { clicks: 0, submitted: 0, opened: 0 };
    document.body.innerHTML = '<header><nav><a href="/about">About</a></nav></header><main><h1>Scholarship</h1><p>Read the rules, then apply.</p>' +
      (scenario === 'popup-auto' ? '' : '<button type="button" id="open">Apply now</button>') + '</main>';
    const step1 = '<label>Full name<input name="name" required></label><label>Email<input name="email" type="email" required></label><button type="button" id="pnext">Next</button>';
    const show = () => {
      result.opened++;
      const box = document.createElement('div');
      if (scenario === 'inline-show') box.id = 'inlineForm';
      else { box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.style.cssText = 'position:fixed;inset:40px;background:#fff;border:1px solid #888;padding:16px'; }
      box.innerHTML = '<form id="pf"><h2>Application</h2>' + step1 + '</form>';
      (scenario === 'inline-show' ? document.querySelector('main') : document.body).append(box);
      const pf = box.querySelector('#pf');
      pf.onsubmit = e => { e.preventDefault(); result.submitted++; };
      pf.querySelector('#pnext').onclick = () => {
        result.clicks++;
        result.values = [...pf.querySelectorAll('input')].map(el => el.value);
        pf.innerHTML = '<h2>Contact</h2><label>Phone<input name="phone" type="tel" required></label><button type="submit">Submit</button>';
      };
    };
    if (scenario === 'popup-auto') setTimeout(show, 300);
    else document.querySelector('#open').onclick = show;
    if (scenario === 'popup-manual') show();          // the user already opened it
    return;
  }
  if (scenario.startsWith('general-')) {
    document.body.innerHTML = '<main><form id="registration"><label>Contact<input autocomplete="section-member given-name" required></label><label>Position<input autocomplete="organization-title" required></label><label>Country<select autocomplete="country"><option></option><option value="DE">Germany</option><option value="KH">Cambodia</option></select></label><button type="button">Continue</button></form></main><footer><form id="newsletter"><label>Newsletter email<input type="email"></label></form></footer>';
    const registration = document.querySelector('#registration');
    window.result = { clicks: 0, submitted: 0 };
    registration.onsubmit = e => { e.preventDefault(); result.submitted++; };
    if (scenario === 'general-steps') {
      registration.insertAdjacentHTML('afterbegin', '<nav><ol><li aria-current="step">Profile</li><li>Review</li></ol></nav>');
      const next = registration.querySelector('button');
      next.setAttribute('form', registration.id);
      registration.after(next);
      next.onclick = () => {
        result.clicks++;
        result.values = [...registration.querySelectorAll('input,select')].map(el => el.value);
        next.remove();
        registration.innerHTML = '<nav><ol><li>Profile</li><li aria-current="step">Review</li></ol></nav><button type="submit">Submit</button>';
      };
    } else {
      registration.querySelector('button').remove();
      registration.insertAdjacentHTML('beforeend', '<label>Code<input autocomplete="section-member one-time-code"></label>');
      if (scenario === 'general-focused') document.querySelector('#newsletter input').focus();
    }
    return;
  }
  document.body.innerHTML = '<main><form><header class="sticky-stepper"><div></div></header><section><label>Name<input name="name" value="Test"></label></section><div><button type="button" id="next">បន្ទាប់</button></div></form></main>';
  const header = document.querySelector('header > div');
  const section = document.querySelector('section');
  const next = document.querySelector('#next');
  window.result = { clicks: 0, saves: 0, submitted: 0, early: 0 };
  let current = 0, uploaded = false;
  function render() {
    history.replaceState({}, '', '?step=' + current);
    header.innerHTML = ['Applicant', 'Equipment', 'Attachments', 'Review'].map((label, i) =>
      '<div class="rounded-full ' + (current === i ? 'bg-primary-500 text-white' : '') + '"><p>' + label + '</p></div>').join('');
    next.textContent = current === 3 ? 'Submit' : 'បន្ទាប់';
    if ((scenario.startsWith('portrait') || scenario.startsWith('gender-')) && current === 1) {
      section.innerHTML = '<label>រូបថត<input id="laterPhoto" type="file" accept="image/jpeg"></label>';
    }
  }
  function notice(text) {
    const el = document.createElement('div');
    el.setAttribute('role', 'alert');
    el.textContent = text;
    document.body.append(el);
  }
  render();
  if (scenario === 'delayed-fields') {
    section.insertAdjacentHTML('beforeend', '<label>Province<select id="province"><option></option><option value="p">Phnom Penh</option></select></label><label>District<select id="district"><option></option><option value="old">Old district</option></select></label><label>Date of issue<span class="ant-picker"><input id="issue" placeholder="YYYY-MM-DD"></span></label><label>Enable notifications<input type="checkbox" required id="enabled"></label>');
    const district = document.querySelector('#district');
    district.onchange = () => { if (district.value === 'old') result.early++; };
    document.querySelector('#province').onchange = () => setTimeout(() => {
      district.replaceChildren(new Option('', ''), new Option('New district', 'fresh'));
    }, 80);
    const enabled = document.querySelector('#enabled');
    enabled.onclick = e => {
      e.preventDefault();
      setTimeout(() => { enabled.checked = true; }, 50);
    };
  }
  if (scenario.startsWith('mixed-')) {
    for (let i = 0; i < 8; i++) {
      section.insertAdjacentHTML('beforeend', `<label>Code<input name="code${i}" required></label><label>Category<select required><option></option><option value="one">One</option></select></label><button type="button" role="combobox" aria-label="Group ${i}" aria-controls="group-${i}" aria-expanded="false">Select</button>`);
      const trigger = section.lastElementChild;
      trigger.onclick = () => queueMicrotask(() => {
        const panel = document.createElement('div');
        panel.id = trigger.getAttribute('aria-controls');
        panel.setAttribute('role', 'listbox');
        panel.innerHTML = '<div role="option">Group A</div>';
        trigger.setAttribute('aria-expanded', 'true');
        document.body.append(panel);
        panel.firstChild.onclick = () => queueMicrotask(() => {
          trigger.textContent = 'Group A';
          trigger.setAttribute('aria-expanded', 'false');
          panel.remove();
        });
      });
    }
  }
  if (scenario.startsWith('portrait') || scenario.startsWith('gender-')) {
    section.insertAdjacentHTML('beforeend', '<label>ភេទ<select id="gender"><option value="m">ប្រុស</option><option value="f">ស្រី</option></select></label>');
  }
  if (scenario.startsWith('gender-')) section.insertAdjacentHTML('beforeend', '<label>City<input name="city"></label>');
  if (scenario === 'portrait') {
    section.insertAdjacentHTML('beforeend', '<label>រូបថត<input type="file" accept="image/jpeg" id="portrait"></label>');
    const initial = new DataTransfer();
    initial.items.add(new File(['existing'], 'existing.jpg', {type: 'image/jpeg'}));
    document.querySelector('#portrait').files = initial.files;
  }
  if (scenario === 'portrait-redraw') {
    // Like MAFF: after Confirm the server works for 2.5 s, then the whole photo box is drawn again and a success toast shows.
    const card = () => '<div class="photo-upload-container"><div class="initial-upload"><img width="90" height="120" alt="Processed image"><button type="button">បញ្ចូល</button></div></div>';
    section.insertAdjacentHTML('beforeend', card());
    const bind = () => section.querySelector('.initial-upload button').onclick = () => {
      const dialog = document.createElement('dialog');
      dialog.innerHTML = '<input type="file" accept="image/jpeg"><div class="image-editor"><div class="editor-canvas"><img width="90"><div class="crop-overlay"></div></div><div class="editor-footer"><button type="button">បញ្ជាក់</button></div></div>';
      document.body.append(dialog);
      dialog.showModal();
      const input = dialog.querySelector('input'), image = dialog.querySelector('img');
      input.onchange = () => { image.src = URL.createObjectURL(input.files[0]); };
      dialog.querySelector('button').onclick = () => {
        const src = image.src, name = input.files[0].name;
        dialog.remove();
        setTimeout(() => {
          section.querySelector('.photo-upload-container').outerHTML = card();
          const img = section.querySelector('.initial-upload img'); img.src = src; img.dataset.file = name;
          bind();
          document.body.insertAdjacentHTML('beforeend', '<div role="alert" class="toast">ជោគជ័យ រូបភាពត្រូវបានដំណើរការដោយជោគជ័យ</div>');
        }, 2500);
      };
    };
    bind();
  }
  if (scenario === 'portrait-crop') {
    section.insertAdjacentHTML('beforeend', '<div class="photo-upload-container"><div class="initial-upload"><img width="90" height="120" alt="Processed image"><button type="button">បញ្ចូល</button></div></div>');
    const preview = section.querySelector('img');
    preview.src = document.createElement('canvas').toDataURL();
    preview.dataset.file = 'existing.jpg';
    section.querySelector('.initial-upload button').onclick = () => {
      const dialog = document.createElement('dialog');
      dialog.innerHTML = '<input type="file" accept="image/jpeg"><div class="image-editor"><div class="editor-canvas"><img width="90"><div class="crop-overlay"></div></div><div class="editor-footer"><button type="button">បញ្ជាក់</button></div></div>';
      document.body.append(dialog);
      dialog.showModal();
      const input = dialog.querySelector('input'), image = dialog.querySelector('img');
      input.onchange = () => { image.src = URL.createObjectURL(input.files[0]); };
      dialog.querySelector('button').onclick = () => {
        preview.src = image.src;
        preview.dataset.file = input.files[0].name;
        dialog.remove();
      };
    };
  }
  if (scenario === 'upload') {
    section.insertAdjacentHTML('beforeend', '<div><label for="file">Authorization letter *</label><div class="border-dashed"></div><input hidden type="file" accept=".pdf" id="file"></div>');
    document.querySelector('#file').onchange = () => {
      const zone = document.querySelector('.border-dashed');
      zone.classList.add('cursor-default', 'border-gray-300');
      zone.innerHTML = '<button type="button" disabled>Uploading</button>';
      setTimeout(() => {
        uploaded = true;
        zone.className = 'border-dashed border-green-400';
        zone.textContent = 'test-document.pdf';
      }, 1800);
    };
  }
  next.onclick = () => {
    if (current === 3) { result.submitted++; return; }
    result.clicks++;
    if (scenario.startsWith('portrait') || scenario.startsWith('gender-')) {
      if (current === 0) result.firstPhoto = section.querySelector('#portrait')?.files[0]?.name || section.querySelector('.initial-upload img')?.dataset.file;
      if (current === 1) result.laterPhoto = section.querySelector('#laterPhoto').files[0]?.name;
    }
    if (scenario === 'upload' && !uploaded) { result.early++; return; }
    if (scenario === 'ignored' && result.clicks <= 2) return;
    if (scenario === 'stop') return;
    if (scenario === 'reveal' && !document.querySelector('#newField')) {
      section.insertAdjacentHTML('beforeend', '<label>City<input id="newField" required></label>');
      return;
    }
    if (scenario === 'reveal' && !document.querySelector('#newField').value) return;
    if (scenario === 'validation' && result.clicks === 1) {
      notice('សូមបំពេញព័ត៌មានត្រឹមត្រូវមុនទៅជំហ៊ានបន្ទាប់'); return;
    }
    if (scenario === 'invalid') {
      document.querySelector('[name=name]').setAttribute('aria-invalid', 'true'); return;
    }
    next.disabled = true;
    result.saves++;
    if (scenario === 'save-error') {
      setTimeout(() => { next.disabled = false; notice('រក្សាទុកបានបរាជ័យ'); }, 100);
      return;
    }
    // An acknowledged save can outlive its visible busy indicator.
    next.disabled = false;
    setTimeout(() => { current++; render(); }, scenario === 'slow' && current === 0 ? 4000 : 90);
  };
}

async function test() {
  if (!process.argv[2] || !fs.existsSync(process.argv[2])) throw Error('Pass the path to a Chrome for Testing executable.');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'autofill-recovery-'));
  const extension = path.join(temp, 'extension'), profile = path.join(temp, 'profile');
  fs.mkdirSync(extension);
  const root = path.resolve(__dirname, '..');
  for (const name of fs.readdirSync(root)) {
    if (/\.(js|html|json)$/.test(name) || ['fonts', 'portraits', 'icons'].includes(name))
      fs.cpSync(path.join(root, name), path.join(extension, name), { recursive: true });
  }
  const manifestFile = path.join(extension, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestFile));
  manifest.host_permissions.push('http://127.0.0.1/*');
  fs.writeFileSync(manifestFile, JSON.stringify(manifest));

  const server = http.createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><body><script>(' + form.toString() + ')()</script></body>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = spawn(process.argv[2], ['--headless', '--no-first-run', '--disable-gpu', '--disable-background-networking',
    '--disable-extensions-except=' + extension, '--load-extension=' + extension, '--user-data-dir=' + profile,
    '--remote-debugging-pipe', 'about:blank'], { windowsHide: true, stdio: ['ignore','ignore','ignore','pipe','pipe'] });
  let id = 0, buffer = '';
  const requests = new Map();
  browser.stdio[4].setEncoding('utf8').on('data', data => {
    buffer += data;
    let end;
    while ((end = buffer.indexOf('\0')) !== -1) {
      const msg = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (requests.has(msg.id)) { requests.get(msg.id)(msg); requests.delete(msg.id); }
    }
  });
  async function send(method, params = {}, sessionId) {
    const message = { method, params, sessionId, id: ++id };
    const reply = new Promise(resolve => requests.set(message.id, resolve));
    browser.stdio[3].write(JSON.stringify(message) + '\0');
    const response = await reply;
    if (response.error) throw Error(response.error.message);
    return response.result;
  }
  async function evaluate(session, expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, session);
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async function attach(targetId) {
    return (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  }
  try {
    const worker = await until(async () => {
      for (const t of (await send('Target.getTargets')).targetInfos) {
        if (t.type !== 'service_worker' || !t.url.endsWith('/background.js')) continue;
        const session = await attach(t.targetId);
        if (await evaluate(session, 'globalThis.chrome?.runtime?.getManifest?.().name') === 'AutoFill') return { ...t, session };
        await send('Target.detachFromTarget', { sessionId: session });
      }
    }, 'extension worker');
    const workerSession = worker.session;
    const page = await send('Target.createTarget', { url: base });
    const pageSession = await attach(page.targetId);
    const tab = await until(() => evaluate(workerSession, "chrome.tabs.query({}).then(ts=>ts.find(t=>t.url?.startsWith('http://127.0.0.1'))?.id)"), 'test tab');
    const scenarios = ['large-form','general-registration','general-focused','general-steps','mixed-step','mixed-auto','delayed-fields','portrait','portrait-crop','gender-step','gender-auto','upload','ignored','reveal','validation','slow','save-error','invalid','stop','popup-manual','popup-auto','popup-show','inline-show','any-save-error','auto-rescan','portrait-redraw','reveal-upload','doc-on-click','next-button','page-next'];
    scenarios.push('launcher-manual', 'launcher-icon', 'launcher-list', 'launcher-create', 'launcher-ambiguous', 'launcher-delayed', 'launcher-inline', 'entry-plus-step', 'entry-plus-auto');
    for (const scenario of process.argv.length > 3 ? process.argv.slice(3) : scenarios) {
      // 'next-button' uses the general multi-step form
      const pagePath = ['next-button', 'page-next'].includes(scenario) ? 'general-steps' : scenario;
      await send('Page.navigate', { url: base + '/' + pagePath }, pageSession);
      await until(() => evaluate(pageSession, 'window.result && location.pathname===' + JSON.stringify('/' + pagePath)), 'local form');
      if (scenario.startsWith('entry-plus-')) {
        const popup = await send('Target.createTarget', {url: worker.url.replace('background.js','popup.html?tab=' + tab)});
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof items !== 'undefined' && items.length === 1 && wizardAvailable && !$('scan').disabled"), 'parent form ready');
        const mode = scenario.endsWith('-step') ? 'step' : 'auto';
        await evaluate(ui, "$('fillMode').querySelector('[data-mode=" + mode + "]').click();$('fill').onclick()");
        await until(() => evaluate(ui, '!recordingSingle && !wizardRun'), 'entry fill finished', 30000);
        const result = await evaluate(pageSession, 'result');
        assert.equal(result.opened, 1, scenario);
        assert.equal(result.saved, 1, scenario);
        assert.equal(result.submitted, 0, scenario);
        assert.match(result.email, /@/);
        if (mode === 'auto') assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
        console.log(scenario, 'one verified list entry, no final submission');
        await send('Target.closeTarget', {targetId:popup.targetId});
        continue;
      }
      if (scenario.startsWith('launcher-')) {
        const popup = await send('Target.createTarget', {url: worker.url.replace('background.js','popup.html?tab=' + tab)});
        const ui = await attach(popup.targetId);
        if (scenario === 'launcher-ambiguous') {
          await until(() => evaluate(ui, "document.querySelector('#emptyState p')?.dataset.i18nHtml === 'chooseFormOpener'"), 'manual choice prompt');
          assert.deepEqual(await evaluate(pageSession, 'result'), {opened:0, submitted:0, unrelated:0});
        }
        if (scenario === 'launcher-manual') {
          await until(() => evaluate(ui, "typeof items !== 'undefined' && items.length === 1 && !$('scan').disabled"), 'background form');
          assert.equal(await evaluate(pageSession, 'result.opened'), 0);
        }
        if (scenario === 'launcher-manual' || scenario === 'launcher-ambiguous') {
          const point = await evaluate(pageSession, "(() => { const r = document.querySelector('#open').getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()");
          for (const type of ['mousePressed','mouseReleased'])
            await send('Input.dispatchMouseEvent', {type, ...point, button:'left', clickCount:1}, pageSession);
        }
        await until(() => evaluate(pageSession, "document.querySelector('#edit input[type=email]')?.value.includes('@')"), scenario + ' writes the email without a Fill click', 14000);
        if (scenario === 'launcher-inline') {
          assert.equal(await evaluate(pageSession, "document.querySelector('#background').value"), '');
          assert.equal(await evaluate(pageSession, "document.querySelector('#edit input[name=name]').value"), 'Existing name');
          assert.deepEqual(await evaluate(pageSession, 'result'), {opened:1, submitted:0, unrelated:0});
          await until(() => evaluate(ui, '!recordingSingle'), 'inline fill finished');
          console.log(scenario, 'new inline form filled without a second click');
          await send('Target.closeTarget', {targetId:popup.targetId});
          continue;
        }
        await until(() => evaluate(ui, "!recordingSingle && !activeGeneration && !$('scan').disabled && wizardAvailable"), 'automatic fill finished');
        assert.equal(await evaluate(pageSession, "document.querySelector('#edit input[name=name]').value"), 'Existing name');
        await evaluate(pageSession, "document.querySelector('#edit input[type=email]').value = ''; document.querySelector('#edit input[name=name]').value = ''");
        await evaluate(ui, 'scanPage()');
        assert.equal(await evaluate(pageSession, "document.querySelector('#edit input[type=email]').value"), '', 'rescan preserves a field the user cleared');
        await evaluate(pageSession, "document.querySelector('#edit input[name=name]').focus()");
        await send('Input.insertText', {text:'Manually entered'}, pageSession);
        for (const mode of ['step','auto']) {
          await evaluate(ui, "$('fillMode').querySelector('[data-mode=" + mode + "]').click();$('fill').onclick()");
          await until(() => evaluate(ui, "!recordingSingle && !wizardRun && runStatus?.tone === 'ok'"), scenario + ' ' + mode, 20000);
          assert.match(await evaluate(pageSession, "document.querySelector('#edit input[type=email]').value"), /@/);
          assert.equal(await evaluate(pageSession, "document.querySelector('#edit input[name=name]').value"), 'Manually entered');
          if (mode === 'step') {
            await evaluate(pageSession, "document.querySelector('#edit input[type=email]').value = ''");
            await evaluate(ui, 'scanPage()');
          } else assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
        }
        assert.deepEqual(await evaluate(pageSession, 'result'), {opened:1, submitted:0, unrelated:0});
        if (scenario === 'launcher-manual' || scenario === 'launcher-create') assert.equal(await evaluate(pageSession, "document.querySelector('#background').value"), '');
        console.log(scenario, 'manual value retained, both modes filled dialog, final creation left for review');
        await send('Target.closeTarget', {targetId:popup.targetId});
        continue;
      }
      if (scenario === 'large-form') {
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab) });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof items !== 'undefined' && items.length === 160 && !$('scan').disabled && !activeGeneration"), 'large form review', 30000);
        const renderMs = await evaluate(ui, `(() => {
          const times = [];
          for (let i = 0; i < 5; i++) {
            const start = performance.now();
            render(true);
            void $('t').offsetHeight;
            times.push(performance.now() - start);
          }
          return times.sort((a, b) => a - b)[2];
        })()`);
        const scanMs = await evaluate(ui, `inPage(() => {
          const times = [];
          for (let i = 0; i < 5; i++) {
            const start = performance.now();
            const rows = window.__kh.scan('en');
            if (rows.length !== 160 || rows[159].label !== 'Contact email 159') throw Error('missing field or label');
            times.push(performance.now() - start);
          }
          return times.sort((a, b) => a - b)[2];
        })`);
        const filled = await evaluate(ui, `inPage(async () => {
          const times = [];
          for (let i = 0; i < 5; i++) {
            document.querySelector('form').reset();
            const rows = window.__kh.scan('en');
            const start = performance.now();
            const result = await window.__kh.fill(rows, 'en', true);
            times.push(performance.now() - start);
            if (result.failed || result.total !== rows.length) throw Error('incomplete fill');
          }
          return { ms: times.sort((a, b) => a - b)[2], email: document.querySelector('#f159').value };
        })`);
        console.log(scenario, '160 fields, median of five scans', scanMs, 'ms, review renders', renderMs, 'ms, fills', filled.ms, 'ms');
        assert.equal(filled.email, 'directory@example.org', 'preserve a value supplied by the site after typing a name');
        assert.ok(await evaluate(ui, `(() => {
          const pickers = document.querySelectorAll('tbody select.k');
          const compact = [...pickers].every(s => s.options.length === 1);
          const width = pickers[0].getBoundingClientRect().width;
          pickers[0].focus();
          pickers[1].dispatchEvent(new PointerEvent('pointerdown'));
          return compact && Math.abs(pickers[0].getBoundingClientRect().width - width) < 1 && [pickers[0], pickers[1]].every((s, i) =>
            s.value === items[i].kind && s.options.length === new Map(KHGEN.KINDS).size);
        })()`), 'mouse and keyboard users see the full picker with their selection intact');
        assert.ok(await evaluate(ui, `(() => {
          const picker = document.querySelectorAll('tbody select.k')[100];
          picker.scrollIntoView({ block: 'center', behavior: 'instant' });
          picker.focus({ preventScroll: true });
          const top = $('wrap').scrollTop;
          picker.value = 'word';
          picker.dispatchEvent(new Event('change', { bubbles: true }));
          return document.activeElement === document.querySelectorAll('tbody select.k')[100] &&
            document.activeElement.value === 'word' && top > 0 && Math.abs($('wrap').scrollTop - top) <= 1;
        })()`), 'changing a field type keeps keyboard focus and scroll position on that row');
        for (const type of ['keyDown', 'keyUp']) {
          await send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, ui);
        }
        assert.ok(await evaluate(ui, "document.activeElement === document.querySelectorAll('tbody .v')[100] && document.activeElement.getAttribute('aria-label').includes(items[100].label)"), 'Tab reaches the named value editor in the same row');
        assert.ok(await evaluate(ui, `(() => {
          const input = document.querySelectorAll('tbody .v')[100];
          input.focus();
          input.setSelectionRange(1, 3);
          render(true);
          const current = document.activeElement;
          return current === document.querySelectorAll('tbody .v')[100] &&
            current.selectionStart === 1 && current.selectionEnd === 3;
        })()`), 'a review update preserves the text selection');
        await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, ui);
        assert.ok(await evaluate(ui, "getComputedStyle($('wrap')).scrollBehavior === 'auto' && getComputedStyle($('stepBar')).animationName === 'none'"), 'review honours reduced motion');
        await evaluate(pageSession, `document.querySelector('h1').insertAdjacentHTML('afterend',
          '<ol><li role="listitem" aria-current="step" aria-posinset="3" aria-setsize="7">Attendees</li></ol>')`);
        await until(() => evaluate(ui, "liveStep?.current === 3 && liveStep.total === 7 && !$('stepBar').hidden && $('stepBar').textContent.includes('Attendees')"), 'compact stepper appears in review');
        await evaluate(pageSession, `document.querySelector('form').innerHTML =
          '<div><label>Local phone<input type="tel"></label><label>Office phone (+855)<input type="tel"></label></div><div id="component"></div>';
          document.querySelector('#component').attachShadow({ mode: 'open' }).innerHTML =
            '<div><span>+855</span><input type="tel" aria-label="Mobile"></div>'`);
        const phones = await evaluate(ui, "inPage(() => window.__kh.scan('en').map(it => [it.label, it.f.cc, it.value.startsWith('0')]))");
        assert.deepEqual(phones, [['Local phone', false, true], ['Office phone (+855)', true, false], ['Mobile', true, false]]);
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'page-next') {
        // The person clicks the PAGE's own Next (not AutoFill's button): the sign must not keep saying "Step 1 done".
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof wizardAvailable!=='undefined' && wizardAvailable && items.length && !$('scan').disabled && !activeGeneration"), 'scan step 1', 15000);
        await evaluate(ui, 'fillOneStep()');
        await until(() => evaluate(ui, "runStatus && runStatus.key === 'stAllFilledNext' && runStatus.vars.s === 1"), 'step 1 done sign', 10000);
        await evaluate(pageSession, "[...document.querySelectorAll('button')].find(b => /next|continue|បន្ទាប់/i.test(b.textContent)).click()");
        const started = Date.now();
        await until(() => evaluate(ui, "liveStep && liveStep.current === 2 && runStatus && runStatus.step === '2/2' && runStatus.key !== 'stAllFilledNext'"), 'sign follows the page to step 2', 8000);
        const text = await evaluate(ui, "$('runStatus').textContent");
        assert.ok(!/1/.test(await evaluate(ui, 'String(runStatus.vars?.s ?? "")')), 'sign still about step 1: ' + text);
        assert.equal(await evaluate(ui, "$('statusNext').hidden"), true, 'old Next step button hidden');
        console.log(scenario, 'after the page own Next the sign says "' + text + '" (' + (Date.now() - started) + ' ms)');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'next-button') {
        // Step by step: Fill form, the sign says the step is done with the real row count, then one click on
        // "Next step" presses the page's Next and the new step is scanned.
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof wizardAvailable!=='undefined' && wizardAvailable && items.length && !$('scan').disabled && !activeGeneration"), 'scan step 1', 15000);
        const rows = await evaluate(ui, "items.filter(it => it.kind !== 'skip').length");
        // Before any fill there is no status: the hidden sign must take no space (it showed as an extra step mark)
        assert.equal(await evaluate(ui, "$('runStatus').getClientRects().length + $('statusNext').getClientRects().length"), 0, 'hidden sign is drawn');
        assert.equal(await evaluate(ui, "$('stepBar').querySelectorAll('.sb-dots i').length"), await evaluate(ui, 'liveStep.total'), 'one mark per step');
        await evaluate(ui, 'fillOneStep()');
        await until(() => evaluate(ui, "runStatus && runStatus.key === 'stAllFilledNext'"), 'step done sign', 10000);
        const vars = await evaluate(ui, 'runStatus.vars');
        assert.equal(vars.t, rows, 'sign counts table rows, not fill attempts');
        assert.equal(vars.n, rows, 'all rows filled');
        assert.equal(vars.s, 1, 'sign names the step');
        assert.equal(await evaluate(ui, "$('statusNext').hidden"), false, 'Next step button shown');
        // The step bar stays on ONE row (step text, sign, button, dots) at normal and narrow window widths
        await evaluate(ui, "document.getElementById('welOk')?.click()");     // the first-open welcome box would cover the screenshots
        for (const width of [720, 420]) {
          await send('Emulation.setDeviceMetricsOverride', { width, height: 540, deviceScaleFactor: 1, mobile: false }, ui);
          await new Promise(r => setTimeout(r, 300));
          const rows = await evaluate(ui, "(() => { const tops = [...$('stepBar').children].filter(el => !el.hidden && !el.matches('.sb-warn') && el.getClientRects().length).map(el => { const r = el.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }); return Math.max(...tops) - Math.min(...tops); })()");
          if (process.env.AF_SHOT) require('fs').writeFileSync(process.env.AF_SHOT + '-' + width + '.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height: 140, scale: 1 } }, ui)).data, 'base64'));
          if (process.env.AF_DEBUG) console.log(width, await evaluate(ui, "JSON.stringify([...$('stepBar').children].map(el => [el.className || el.tagName, el.hidden, Math.round(el.getBoundingClientRect().left), Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().top)]).concat([[innerWidth, Math.round($('stepBar').getBoundingClientRect().width)]]))"));
          assert.ok(rows <= 4, 'step bar wrapped onto two rows at ' + width + ' px (' + rows + ' px apart)');
          assert.ok(await evaluate(ui, "$('stepBar').querySelector('.sb-text').getClientRects().length <= 1 && $('stepBar').querySelector('.sb-text').getBoundingClientRect().height < 30"), 'step text wraps at ' + width + ' px');
          assert.ok(await evaluate(ui, "document.documentElement.scrollWidth <= innerWidth + 1"), 'window scrolls sideways at ' + width + ' px');
        }
        await send('Emulation.clearDeviceMetricsOverride', {}, ui);
        const started = Date.now();
        await evaluate(ui, "$('statusNext').click()");
        // Step 2 of this form is the review step: the sign then says "Completed · check and submit yourself"
        await until(() => evaluate(ui, "runStatus && ['stOnNewStep', 'stDone'].includes(runStatus.key) && liveStep && liveStep.current === 2 && !$('scan').disabled"), 'moved to step 2 and scanned', 15000);
        assert.equal(await evaluate(ui, 'runStatus.key'), 'stDone', 'review step says Completed');
        const ms = Date.now() - started;
        assert.equal(await evaluate(pageSession, 'result.clicks'), 1, 'pressed Next once');
        assert.equal(await evaluate(pageSession, 'result.submitted'), 0, 'never submitted');
        assert.equal(await evaluate(ui, "$('statusNext').hidden"), true, 'Next step button hidden on the new step until it is filled');
        console.log(scenario, 'sign "' + await evaluate(ui, "$('runStatus').textContent") + '", step 2 ready in', ms, 'ms');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'doc-on-click') {
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof items!=='undefined' && items.length === 2 && !activeGeneration && !$('scan').disabled"), 'scan with document row', 15000);
        const row = await evaluate(ui, "(() => { const it = items.find(x => x.type === 'file'); return it && { label: it.label, value: it.value, required: it.required }; })()");
        assert.deepEqual(row, { label: 'Transfer document', value: 'pdf', required: true });
        await evaluate(ui, 'fillOneStep()');
        assert.match(await evaluate(pageSession, "document.querySelector('.zone .name').textContent"), /\.pdf$/);
        if (process.env.AF_DEBUG) console.log(await evaluate(ui, "JSON.stringify({ toasts: document.querySelector('#toasts').textContent, rows: items.map(x => [x.label, x.type, x.value, x.kind, x.f.filled]) })"),
          await evaluate(pageSession, "document.querySelector('.zone').innerText"));
        assert.equal(await evaluate(ui, "document.querySelectorAll('tbody tr.fail').length"), 0, 'document row not failed');
        console.log(scenario, 'upload box without a file input found and filled with the test PDF');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'reveal-upload') {
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab) });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof items!=='undefined' && items.length === 2 && !activeGeneration && !$('scan').disabled"), 'first automatic scan', 15000);
        const shown = Date.now();
        await evaluate(pageSession, "pickRole('share')");
        await until(() => evaluate(ui, "items.some(x => x.type === 'file') && !activeGeneration"), 'revealed upload field in table', 15000);
        const ms = Date.now() - shown;
        assert.ok(ms < 2500, 'upload field added in ' + ms + ' ms');
        // A box with no file input at all (made only when Upload is clicked) must be noticed too.
        await evaluate(pageSession, "pickRole('dir')");
        await until(() => evaluate(ui, "items.some(x => x.label === 'Board decision') && !activeGeneration"), 'button-only upload box in table', 5000);
        console.log(scenario, 'upload box revealed by a choice added to the table in', ms, 'ms; button-only box too');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'auto-rescan') {
        // Opened WITHOUT asking for a scan: the form on the page is scanned by itself.
        const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab) });
        const ui = await attach(popup.targetId);
        await until(() => evaluate(ui, "typeof items!=='undefined' && items.length === 3 && !activeGeneration && !$('scan').disabled"), 'first automatic scan', 15000);
        assert.ok(await evaluate(ui, "!$('stepBar').hidden && $('stepBar').querySelector('.sb-text').textContent === I18N.t('formReview')"), 'ordinary form heading on first scan');
        // The user changes the name in the table, then the page shows one more field.
        await evaluate(ui, "{ const it = items.find(x => x.kind === 'fullname'); it.value = 'Edited By User'; render(true); }");
        await evaluate(ui, "document.querySelector('#t input')?.focus()");   // cursor left in the table must not block the update
        const added = Date.now();
        await evaluate(pageSession, 'addField()');
        await until(() => evaluate(ui, "items.length === 4 && !activeGeneration"), 'new field picked up', 15000);
        const ms = Date.now() - added;
        assert.ok(ms < 1800, 'table updated in ' + ms + ' ms (should be under 1.8 s)');
        assert.equal(await evaluate(ui, "items.find(x => x.kind === 'fullname').value"), 'Edited By User', 'user edit kept');
        assert.ok(await evaluate(ui, "items.some(x => /company/i.test(x.label))"), 'new field in table');
        assert.match(await evaluate(ui, "document.querySelector('#toasts').textContent"), /new field|ប្រអប់ថ្មី/i);
        await evaluate(ui, 'fillOneStep()');
        assert.ok(await evaluate(ui, "runStatus?.key === 'stAllFilled' && $('statusNext').hidden"), 'ordinary form shows completion without a Next action');
        await evaluate(pageSession, `document.querySelector('main').innerHTML = '<h1>Survey</h1><h2>Page 2 of 4</h2><form><label>Email<input type=email></label><button type="submit">Next</button></form>'`);
        await until(() => evaluate(ui, "liveStep?.current === 2 && items.length === 1 && !$('scan').disabled"), 'survey replaces contact form');
        assert.equal(await evaluate(ui, "liveStep.total"), 4);
        await evaluate(ui, 'fillOneStep()');
        assert.ok(await evaluate(ui, "$('statusNext').hidden"), 'a submit control named Next is never offered');
        await evaluate(pageSession, "document.querySelector('h2').remove()");
        await until(() => evaluate(ui, "!liveStep && !runStatus && $('statusNext').hidden"), 'old step status cleared');
        console.log(scenario, 'scanned on open, new field added in', ms, 'ms, user edit kept');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      const popup = await send('Target.createTarget', { url: worker.url.replace('background.js', 'popup.html?tab=' + tab + '&rescan=1') });
      if (scenario.startsWith('popup-') || scenario.startsWith('inline-')) {
        const ui = await attach(popup.targetId);
        const mode = process.env.AF_MODE || 'auto';
        // AutoFill must find the form by itself: no Scan click, no click on "Apply now".
        await until(() => evaluate(ui, "typeof items!=='undefined' && items.some(it => it.kind === 'email') && !$('scan').disabled && !activeGeneration"), scenario + ' form found', 15000);
        await until(() => evaluate(ui, "wizardAvailable && !$('fillMode').querySelector('[data-mode=auto]').disabled"), scenario + ' All steps available', 8000);
        await evaluate(ui, "$('fillMode').querySelector('[data-mode=step]').click()");
        await evaluate(ui, 'fillOneStep()');
        const stepValues = await evaluate(pageSession, "Array.from(document.querySelectorAll('#pf input'), el => el.value)");
        assert.ok(stepValues.every(Boolean), scenario + ' step by step filled ' + JSON.stringify(stepValues));
        await evaluate(pageSession, "document.querySelectorAll('#pf input').forEach(el => el.value = '')");
        await evaluate(ui, 'scanPage()');
        await evaluate(ui, "$('fillMode').querySelector('[data-mode=auto]').click();$('fill').click()");
        await until(() => evaluate(ui, '!wizardRun'), scenario + ' run completion', 30000);
        const summary = await evaluate(ui, 'lastWizardReport');
        const result = await evaluate(pageSession, 'window.result');
        assert.ok(summary.includes('wizardReview'), scenario + ' · ' + summary);
        assert.equal(result.clicks, 1, scenario + ' Next clicks');
        assert.equal(result.opened, 1, scenario + ' opened once');
        assert.equal(result.submitted, 0, scenario + ' never submitted');
        assert.ok(result.values.every(Boolean), scenario + ' step 1 values');
        assert.ok(await evaluate(pageSession, "document.querySelector('#pf input[name=phone]').value"), scenario + ' step 2 phone');
        console.log(scenario, 'step by step and all steps passed', JSON.stringify(result));
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      const ui = await attach(popup.targetId);
      const singlePage = ['general-registration','general-focused'].includes(scenario);
      await until(() => evaluate(ui, "typeof wizardAvailable!=='undefined' && (wizardAvailable || " + singlePage + ") && items.length && !$('scan').disabled && !activeGeneration"), 'review');
      if (scenario.startsWith('general-')) {
        const kinds = await evaluate(ui, 'items.map(it => it.kind)');
        if (scenario === 'general-focused') {
          assert.deepEqual(kinds, ['email']);
          await evaluate(ui, 'fillOneStep()');
          assert.match(await evaluate(pageSession, "document.querySelector('#newsletter input').value"), /@/);
          assert.equal(await evaluate(pageSession, "document.querySelector('#registration input').value"), '');
        } else {
          assert.deepEqual(kinds, ['first','job','select']);
          const expected = await evaluate(ui, 'items.map(it => it.value)');
          assert.equal(expected[2], 'KH');
          if (singlePage) {
            await evaluate(ui, 'fillOneStep()');
            assert.deepEqual(await evaluate(pageSession, "Array.from(document.querySelectorAll('#registration input,#registration select'), el => el.value)"), [...expected, '']);
          } else {
            assert.equal(await evaluate(ui, 'liveStep.current'), 1);
            await evaluate(ui, "$('fillMode').querySelector('[data-mode=auto]').click();$('fill').onclick()");
            assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
            assert.deepEqual(await evaluate(pageSession, 'result.values'), expected);
            assert.equal(await evaluate(pageSession, 'result.submitted'), 0);
          }
          assert.equal(await evaluate(pageSession, "document.querySelector('#newsletter input').value"), '');
        }
        console.log(scenario, 'passed');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'delayed-fields') {
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await evaluate(pageSession, "document.querySelector('#district').value"), 'fresh');
        assert.equal(await evaluate(pageSession, 'result.early'), 0);
        assert.match(await evaluate(pageSession, "document.querySelector('#issue').value"), /^\d{4}-\d{2}-\d{2}$/);
        assert.equal(await evaluate(pageSession, "document.querySelector('#enabled').checked"), true);
        assert.deepEqual(await evaluate(ui, 'items.filter(it => it.rejected !== undefined).map(it => it.label)'), []);
        console.log(scenario, 'dependent select, property-only update and custom date passed');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario.startsWith('mixed-')) {
        const elapsed = await evaluate(ui, `(async () => {
          $('fillMode').querySelector('[data-mode=${scenario === 'mixed-step' ? 'step' : 'auto'}]').click();
          const started = performance.now();
          await $('fill').onclick();
          return Math.round(performance.now() - started);
        })()`);
        assert.ok(await evaluate(pageSession, "Array.from(document.querySelectorAll('section input,section select')).every(el => el.value)"));
        assert.ok(await evaluate(pageSession, "Array.from(document.querySelectorAll('[role=combobox]')).every(el => el.textContent === 'Group A')"));
        if (scenario === 'mixed-auto') assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
        console.log(scenario, '24 fields', elapsed, 'ms');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario.startsWith('gender-')) {
        await evaluate(ui, `(async () => {
          const gender = items.find(it => it.f.current === 'ប្រុស');
          const row = () => document.querySelectorAll('tbody tr')[gender.i];
          row().querySelector('.k').focus(); row().querySelector('.k').value = 'gender'; row().querySelector('.k').onchange();
          row().querySelector('.v').value = 'f'; row().querySelector('.v').onchange();
        })()`);
        if (scenario === 'gender-step') {
          await evaluate(ui, 'fillOneStep()');
          await evaluate(pageSession, "document.querySelector('#next').click()");
          await until(() => evaluate(pageSession, "!!document.querySelector('#laterPhoto')"), 'later photo step');
          await evaluate(ui, 'scanPage()');
          await evaluate(ui, 'fillOneStep()');
          assert.equal(await evaluate(pageSession, "document.querySelector('#laterPhoto').files[0]?.name"), 'test-photo-female.jpg');
        } else {
          await evaluate(ui, "$('fillMode').querySelector('[data-mode=auto]').click();$('fill').click()");
          await until(() => evaluate(ui, '!wizardRun'), 'gender run completion', 30000);
          assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
          assert.equal(await evaluate(pageSession, 'result.laterPhoto'), 'test-photo-female.jpg');
        }
        console.log(scenario, 'earlier applicant gender used on later upload');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario === 'portrait-redraw') {
        await evaluate(ui, "{ const el = document.querySelectorAll('tbody tr')[items.find(it => it.type === 'file').i].querySelector('.v'); el.value = 'female'; el.dispatchEvent(new Event('change')); }");
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await evaluate(pageSession, "document.querySelector('.initial-upload img').dataset.file"), 'test-photo-female.jpg');
        assert.equal(await evaluate(ui, "document.querySelectorAll('tbody tr.fail').length"), 0, 'photo row not marked failed');
        console.log(scenario, 'photo box redrawn after server processing counts as filled');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      if (scenario.startsWith('portrait')) {
        const choice = "document.querySelectorAll('tbody tr')[items.find(it => it.type === 'file').i].querySelector('.v')";
        const select = value => evaluate(ui, `{ const el = ${choice}; el.value = '${value}'; el.dispatchEvent(new Event('change')); }`);
        const fileName = () => evaluate(pageSession, scenario === 'portrait' ? "document.querySelector('#portrait').files[0]?.name" : "document.querySelector('.initial-upload img').dataset.file");
        assert.equal(await evaluate(ui, choice + '.value'), 'keep');
        await select('female');
        await select('keep');
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await fileName(), 'existing.jpg');
        await select('female');
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await fileName(), 'test-photo-female.jpg');
        assert.equal(await evaluate(pageSession, "document.querySelector('#gender').value"), 'm');
        assert.equal(await evaluate(ui, choice + '.value'), 'keep');
        await select('image');
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await fileName(), 'test-photo-male.jpg');
        await evaluate(pageSession, "document.querySelector('#gender').value = 'f'");
        await evaluate(ui, 'scanPage()');
        await select('image');
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await fileName(), 'test-photo-female.jpg');
        await evaluate(pageSession, "document.querySelector('#gender').value = 'm'");
        await evaluate(ui, 'scanPage()');
        await select('image');
        await evaluate(ui, 'fillOneStep()');
        assert.equal(await fileName(), 'test-photo-male.jpg');
        await select('male');
        await evaluate(pageSession, "document.querySelector('section').insertAdjacentHTML('beforeend', '<label>City<input name=city></label>')");
        await until(() => evaluate(ui, "wizardAvailable && !$('fillMode').querySelector('[data-mode=auto]').disabled && !$('fill').disabled"), 'fill mode ready after photo upload');
        await evaluate(ui, "$('fillMode').querySelector('[data-mode=auto]').click();$('fill').click()");
        await until(() => evaluate(ui, '!wizardRun'), 'portrait run completion', 30000);
        assert.match(await evaluate(ui, 'lastWizardReport'), /wizardReview/);
        const result = await evaluate(pageSession, 'window.result');
        assert.equal(result.firstPhoto, 'test-photo-male.jpg', 'reviewed override survives wizard rescan');
        assert.equal(result.laterPhoto, 'test-photo-male.jpg', 'later upload follows applicant gender');
        assert.equal(result.submitted, 0);
        console.log(scenario, 'step-by-step and all-steps portrait choices passed');
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      await evaluate(ui, "$('fillMode').querySelector('[data-mode=auto]').click();$('fill').click()");
      if (scenario === 'stop') {
        await until(() => evaluate(pageSession, 'result.clicks===1'), 'first Next');
        // Stop gives the window back at once (not after the current wait) and the status sign says Stopped.
        const ms = await evaluate(ui, "(() => { const t = performance.now(); $('stopSteps').click(); return wizardRun ? -1 : Math.round(performance.now() - t); })()");
        assert.ok(ms >= 0 && ms < 300, 'Stop took effect in ' + ms + ' ms');
        assert.equal(await evaluate(ui, "$('runStatus').dataset.tone"), 'stop', 'status sign after Stop');
        await until(() => evaluate(ui, "(lastWizardReport || '').includes('wizardStopped')"), 'stopped run report', 30000);
      }
      await until(() => evaluate(ui, '!wizardRun'), 'run completion', 30000);
      // The status sign ends green ("Completed") or amber/grey with the reason
      const tone = await evaluate(ui, "$('runStatus').hidden ? '' : $('runStatus').dataset.tone");
      const summary = await evaluate(ui, 'lastWizardReport');
      const result = await evaluate(pageSession, 'window.result');
      const failures = { stop: 'wizardStopped', 'save-error': 'wizardSaveFailed', invalid: 'wizardInvalid' };
      if (scenario === 'any-save-error') {
        assert.ok(summary.includes('wizardSaveFailed'), scenario + ' · ' + summary);
        assert.equal(result.clicks, 1, scenario); assert.equal(result.submitted, 0, scenario);
        console.log(scenario, 'wizardSaveFailed on a normal site', JSON.stringify(result));
        await send('Target.closeTarget', { targetId: popup.targetId });
        continue;
      }
      const expected = failures[scenario] || 'wizardReview';
      assert.ok(summary.includes(expected), scenario + ' · ' + summary);
      assert.equal(tone, expected === 'wizardReview' ? 'ok' : expected === 'wizardStopped' ? 'stop' : 'warn', scenario + ' status sign');
      assert.equal(result.early, 0, scenario);
      assert.equal(result.submitted, 0, scenario);
      const expectedSaves = ['stop', 'invalid'].includes(scenario) ? 0 : scenario === 'save-error' ? 1 : 3;
      assert.equal(result.saves, expectedSaves, scenario);
      const clicks = { upload: 3, ignored: 5, reveal: 4, validation: 4, slow: 3, 'save-error': 1, invalid: 1, stop: 1 };
      assert.equal(result.clicks, clicks[scenario], scenario);
      console.log(scenario, expected, JSON.stringify(result));
      await send('Target.closeTarget', { targetId: popup.targetId });
    }
  } finally {
    const exited = new Promise(resolve => browser.once('close', resolve));
    browser.kill();
    server.close();
    await exited;
    const target = fs.realpathSync(temp);
    if (path.dirname(target) === fs.realpathSync(os.tmpdir()) && path.basename(target).startsWith('autofill-recovery-')) {
      await fs.promises.rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }
}
test().catch(error => { console.error(error); process.exitCode = 1; });
