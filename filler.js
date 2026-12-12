// Page script: scan() finds every field and proposes a value; fill(items) writes the reviewed values.
// Supports native inputs/selects plus custom dropdowns and date pickers from common UI libraries.
(() => {
  const version = globalThis.chrome?.runtime?.getManifest?.().version || 'dev';   // one source: manifest.json
  if (window.__kh?.version === version && window.__kh.finishReviewFill) return;
  window.__kh?.clearMarks?.();
  const G = KHGEN;
  let els = [];
  let scannedModal = null;
  const hosts = new Map();   // i → the visible box of a hidden file input (for highlight / flash)
  let photoCards = new Map();   // file input or Upload button → its portrait preview container
  let docCards = new Set();     // the Upload buttons among them that attach a document (no file input until clicked)
  const shownEl = i => hosts.get(i) || els[i];
  const addressFields = new Map();

  const clean = s => (s || '').replace(/\s+/g, ' ').trim();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  // The form tab can be behind the review window. Timers and animation frames
  // there may be throttled even though the framework has already committed.
  function yieldToPage() {
    if (globalThis.scheduler?.yield) return scheduler.yield();
    return new Promise(resolve => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => { port1.close(); port2.close(); resolve(); };
      port2.postMessage(null);
    });
  }
  async function nextFrame() {
    if (!document.hidden) await new Promise(resolve => {
      const frame = requestAnimationFrame(done);
      document.addEventListener('visibilitychange', done, { once: true });
      function done() {
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', done);
        resolve();
      }
    });
    await yieldToPage();
  }
  const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
  // Open Shadow DOM (web components): fields can sit inside a component's own tree, which
  // document.querySelectorAll does not reach. Closed shadow roots can never be read by an extension.
  function shadowRoots(root = document, out = []) {
    for (const e of root.querySelectorAll('*')) if (e.shadowRoot) { out.push(e.shadowRoot); shadowRoots(e.shadowRoot, out); }
    return out;
  }
  // Share the root walk across synchronous queries. A later render may mount new components.
  let openRoots;
  function deepAll(selector, scope = document) {
    if (!openRoots) {
      openRoots = shadowRoots();
      queueMicrotask(() => { openRoots = null; });
    }
    const roots = openRoots.filter(root => scope === document || hostChain(root.host).some(host => scope.contains(host)));
    return [scope, ...roots].flatMap(root => [...root.querySelectorAll(selector)]);
  }
  const editable = '[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
  // Element → its chain up through shadow hosts: [el, host, outer host, …]
  const hostChain = el => { const c = [el]; let r; while ((r = c[c.length - 1].getRootNode()) instanceof ShadowRoot) c.push(r.host); return c; };
  const inside = (el, selector) => hostChain(el).some(host => host.closest(selector));
  // Page order that also works across shadow trees (compareDocumentPosition alone says "disconnected")
  function pageOrder(a, b) {
    if (a === b) return 0;
    const ca = hostChain(a), cb = hostChain(b);
    for (const x of ca) for (const y of cb) if (x.getRootNode() === y.getRootNode()) {
      if (x === y) return ca.indexOf(x) < cb.indexOf(y) ? -1 : 1;   // one sits inside the other's component
      return x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    }
    return 0;
  }
  const SKIP = ['hidden', 'submit', 'button', 'reset', 'image', 'search'];   // 'file' is handled as an attachment
  // Radios of the same group: same name AND same form (two forms may reuse a name)
  const choiceRoles = '[role=radio],[role=checkbox]';
  const formFieldCaption = el => el.closest('[data-slot=root]:has(> [data-slot=wrapper] > [data-slot=labelWrapper])')?.querySelector('[data-slot=labelWrapper] label');
  const choiceType = el => el.matches(choiceRoles) ? el.getAttribute('role') : el.type;
  const checked = el => el.hasAttribute('aria-checked') ? el.getAttribute('aria-checked') === 'true' : el.checked;
  function radioGroup(el) {
    const group = el.closest('[role=radiogroup],fieldset');
    if (el.matches('[role=radio]')) {
      return group ? [...group.querySelectorAll('[role=radio]')].filter(r => r.closest('[role=radiogroup],fieldset') === group && visible(r)) : [el];
    }
    if (!el.name && !group) return [el];
    return [...(group || el.form || el.getRootNode()).querySelectorAll('input[type=radio]')].filter(r => r.name === el.name && r.form === el.form);
  }
  const radioValue = el => el.getAttribute('value') ?? el.getAttribute('data-value') ?? (labelOf(el) || el.value);
  function choiceProxy(el) {
    if (!el.matches('input[type=radio],input[type=checkbox]') || el.matches(choiceRoles)) return false;
    return !!el.closest(choiceRoles) || !!el.previousElementSibling?.matches('[role=' + el.type + ']') ||
      (el.type === 'radio' && !!el.closest('[role=radiogroup]')?.querySelector('[role=radio]'));
  }
  // The hidden original field behind a dropdown library (Select2, Tom Select, Choices.js, Chosen, bootstrap-select…):
  // the library's own box is filled instead, so the original is not listed twice.
  const LIBRARY_BACKING = '.select2-hidden-accessible, .ts-hidden-accessible, select.tomselected, .choices__input, select.chosen-select, select.selectpicker, select.selectized';
  const backingField = el => el.matches('[tabindex="-1"]:is([data-hidden], [aria-hidden="true"])') || el.matches(LIBRARY_BACKING);
  // That original field (inside the library's box or just before it), which carries the page's <label>
  const backingOf = el => el.querySelector?.('select') || (el.previousElementSibling?.matches?.('select, ' + LIBRARY_BACKING) ? el.previousElementSibling : null);

  /* ---------- Custom widgets (Ant Design, Element Plus, PrimeVue, Vue Select, Vuetify, Quasar, Naive UI, React Select, MUI, Select2, Choices, Tom Select…) ---------- */
  const CUSTOM_SELECT = ['.ant-select', '.el-select', '.el-select-v2', '.el-cascader', '.p-dropdown', '.p-select', '.p-multiselect', '.v-select', '.vs__dropdown-toggle',
    '.multiselect', '.vue-treeselect', '.choices', '.select2-container', '.ts-wrapper', '.q-select', '.n-select', '.v-autocomplete', '.v-combobox',
    '.p-autocomplete', '.e-ddl', '.dx-selectbox', '.k-combobox', '.k-dropdownlist',
    '[class*="react-select__control"]', '[class*="-control"][class*="css-"]', '.MuiSelect-select', '.MuiAutocomplete-root'].join(',');
  const COMBO = '[role="combobox"]:not(select), [aria-haspopup="listbox"]:not(select)';
  const POPUP_BUTTON = '[aria-label="Show popup" i], [title="Show popup" i]';
  const TEXT_INPUT = 'input:is([type=text], [type=search], :not([type]))';
  const comboInput = box => box.matches(TEXT_INPUT) ? box : box.querySelector(TEXT_INPUT);
  const fieldOf = el => el.matches('input,select,textarea') ? el : comboInput(el) || el.querySelector('input,select,textarea') || el;
  const CUSTOM_DATE = ['.ant-picker', '.el-date-editor', '.p-calendar', '.p-datepicker:not(.p-datepicker-panel)', '.dp__main', '.mx-datepicker', '.vdp-datepicker',
    '.react-datepicker-wrapper', '.v-date-input', '.q-date', '.n-date-picker', '.MuiPickersTextField-root', '.flatpickr-input'].join(',');
  const dateInputs = box => [...box.querySelectorAll('input:not([type]),input[type="text"],input[type="date"]')].filter(visible);
  // A button that opens a calendar: any icon set (class/data-icon "calendar"), a date-like label, or a date already shown on it.
  const DATE_WORDS = /\bdates?\b|calendar|\bdob\b|birth|(?<!សព្វ|ប្រចាំ)ថ្ងៃ|កាលបរិច្ឆេទ|ប្រតិទិន/i;
  const calendarButton = el => el.matches('button[aria-haspopup], button[aria-expanded], [role="button"][aria-haspopup]') &&
    !el.matches('[aria-haspopup="listbox"], [aria-haspopup="menu"]') && clean(el.textContent).length < 60 &&
    (!!el.querySelector('[class*="calendar" i], [data-icon*="calendar" i], [data-lucide*="calendar" i]') ||
     DATE_WORDS.test([el.getAttribute('aria-label'), el.title, el.textContent].join(' ')) ||
     /\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.test(el.textContent) || !!readDate(el.textContent));
  const OPTIONS = ['[role="option"]', '.ant-select-item-option', '.el-select-dropdown__item', '.el-cascader-node', '.p-dropdown-item', '.p-select-option', '.p-multiselect-item',
    '.p-autocomplete-option', '.p-autocomplete-item', '.e-list-item', '.dx-list-item', '.k-list-item',
    '.vs__dropdown-option', '.multiselect__element', '.vue-treeselect__option', '.select2-results__option', '.choices__item--choice', '.ts-dropdown .option',
    '.q-item', '.n-base-select-option', '.v-list-item', '[class*="react-select__option"]', '.MuiMenuItem-root', '.MuiAutocomplete-option'].join(',');
  const DAY_CELLS = ['.ant-picker-cell-in-view .ant-picker-cell-inner', '.el-date-table td.available:not(.disabled) span', '.p-datepicker-calendar td:not(.p-disabled) > span',
    '.dp__cell_inner:not(.dp__cell_disabled):not(.dp__cell_offset)', '.mx-calendar td.cell:not(.not-current-month):not(.disabled)', '.vdp-datepicker__calendar .cell.day:not(.blank):not(.disabled)',
    '.react-datepicker__day:not(.react-datepicker__day--outside-month):not(.react-datepicker__day--disabled)', '.flatpickr-calendar.open .flatpickr-day:not(.prevMonthDay):not(.nextMonthDay):not(.flatpickr-disabled)',
    '.n-date-panel-date:not(.n-date-panel-date--disabled):not(.n-date-panel-date--excluded)', '.q-date__calendar-item--in button', '.MuiPickersDay-root:not(.Mui-disabled)'].join(',');
  const CONFIRM = '.dp__action_select, .ant-picker-ok button, .el-picker-panel__footer .el-button--primary, .flatpickr-confirm';

  // Utility classes such as "data-disabled:opacity-75" are present even on enabled Reka items.
  const disabledState = '[disabled], [aria-disabled="true"], [data-disabled]:not([data-disabled="false"])';
  const hasDisabledClass = el => [...el.classList].some(token => !token.includes(':') && /(?:^|[-_])disabled$/i.test(token));
  const isDisabled = c => c.matches(disabledState) || hasDisabledClass(c) || !!comboInput(c)?.disabled;
  const outermost = list => list.filter(e => !list.some(o => o !== e && o.contains(e)));

  // A dial-code selector and its adjacent subscriber input are one phone field.
  function phoneParts(scope) {
    const numbers = new Map(), prefixes = [];
    const inputs = 'input:is([type=tel],[type=text],[type=number],:not([type]))';
    for (const input of deepAll(inputs, scope)) {
      if (!visible(input) || input.matches('[role=combobox], [autocomplete=tel-country-code]')) continue;
      for (let part = input, depth = 0; depth < 4; depth++, part = part.parentElement) {
        if (!part || part.matches('form,fieldset,body')) break;
        const prefix = part.previousElementSibling;
        if (!prefix) continue;
        if (!visible(prefix) || prefix.matches('label') || prefix.querySelector('label')) break;
        if ([...prefix.querySelectorAll(inputs)].some(other => visible(other) && !other.matches('[role=combobox], [autocomplete=tel-country-code]'))) break;
        if (prefix.matches(inputs) && !prefix.matches('[autocomplete=tel-country-code], [readonly]')) break;
        const select = prefix.matches('select') ? prefix : prefix.querySelector('select');
        const display = clean(select?.selectedOptions[0]?.text || prefix.innerText || prefix.value);
        const code = /\+\s*\d{1,3}(?!\d)/;
        const phoneInput = input.type === 'tel' || /^(tel|tel-national)$/.test(input.autocomplete) ||
          /phone|mobile|ទូរស័ព្ទ/i.test(input.name + ' ' + input.id + ' ' + input.getAttribute('aria-label'));
        const onlyCode = /^(?:\p{Regional_Indicator}{2}\s*)?\+\s*\d{1,3}\s*[▾▼⌄]?$/u.test(display);
        if (!onlyCode && !(phoneInput && (select || prefix.matches('button,[role=combobox]')) &&
            code.test(display + ' ' + prefix.title))) break;
        if (part !== input && [...part.querySelectorAll(inputs)].some(other => other !== input && visible(other))) break;
        numbers.set(input, part.parentElement);
        prefixes.push(prefix);
        break;
      }
    }
    return { numbers, prefixes };
  }

  function selectRoots() {
    const roots = deepAll(CUSTOM_SELECT).filter(visible);
    for (const el of deepAll(COMBO + ', ' + POPUP_BUTTON)) {
      if (!visible(el) || roots.some(root => root.contains(el)) || el.closest(CUSTOM_DATE)) continue;
      // Some controls expose a text input and an adjacent popup trigger as siblings.
      let root = el;
      if (!el.matches('input, [data-slot="base"]') && (el.matches(POPUP_BUTTON) || el.matches('button[aria-haspopup="listbox"], [role="button"][aria-haspopup="listbox"]'))) {
        let parent = el.parentElement;
        for (let depth = 0; depth < 2 && parent && !parent.matches('body, form, fieldset'); depth++, parent = parent.parentElement) {
          const fields = parent.querySelectorAll('input:not([type=hidden]):not([type=button]), select, textarea');
          if (!fields.length) continue;
          if (fields.length === 1 && fields[0].matches(TEXT_INPUT) &&
              (el.matches(POPUP_BUTTON) || fields[0].matches(COMBO))) root = parent;
          break;
        }
      }
      roots.push(root);
    }
    return outermost([...new Set(roots)]);
  }

  /* ---------- Labels ---------- */
  function columnHeader(el) {
    const cell = el.closest('td');
    if (!cell) return null;
    const table = cell.closest('table');
    if (!table) return null;
    const explicit = cell.headers.split(/\s+/).map(id => document.getElementById(id))
      .find(h => h?.tagName === 'TH' && table.contains(h) && h.scope !== 'row');
    if (explicit) return explicit;
    const column = [...cell.parentElement.cells].slice(0, cell.cellIndex).reduce((n, c) => n + c.colSpan, 0);
    const header = table.tHead?.rows || [table.rows[0]];
    for (const row of [...header].reverse()) {
      let end = 0;
      for (const h of row?.cells || []) {
        end += h.colSpan;
        if (end <= column) continue;
        if (h.tagName === 'TH' && h.scope !== 'row' && clean(h.textContent)) return h;
        break;
      }
    }
    return null;
  }

  // Share DOM reads only within one synchronous pass. The page can change between passes.
  let fieldReads;
  function withFieldReads(read) {
    if (fieldReads) return read();
    fieldReads = { labels: new WeakMap(), multiFieldBoxes: new WeakMap() };
    try { return read(); } finally { fieldReads = undefined; }
  }
  function labelOf(el) {
    if (!fieldReads) return readLabel(el);
    const { labels } = fieldReads;
    if (!labels.has(el)) labels.set(el, readLabel(el));
    return labels.get(el);
  }
  function readLabel(el) {
    // Dropdown libraries: the page's <label> belongs to the hidden original <select>
    if (!el.matches('input, select, textarea')) {
      const orig = backingOf(el);
      const text = orig?.labels?.length ? clean([...orig.labels].map(l => l.textContent).join(' ')) : '';
      if (text) return text;
    }
    const inner = fieldOf(el);
    if (inner?.labels?.length) {
      const text = clean([...inner.labels].map(label => {
        const control = label.contains(el) ? el : inner;
        if (!label.contains(control)) return label.textContent;
        // A wrapping label can contain an entire option list. Read only its caption.
        const range = document.createRange();
        range.selectNodeContents(label);
        range.setEndBefore(control);
        const before = range.toString();
        range.selectNodeContents(label);
        range.setStartAfter(control);
        return before + ' ' + range.toString();
      }).join(' '));
      if (text) return text;
    }
    for (const x of [el, inner]) {
      if (!x) continue;
      const aria = x.getAttribute('aria-label'); if (aria && !/^show popup$/i.test(aria)) return clean(aria);
      const by = x.getAttribute('aria-labelledby');
      if (by) { const t = by.split(/\s+/).map(id => x.getRootNode().getElementById(id)?.textContent).join(' '); if (clean(t)) return clean(t); }
    }
    // Inside a web component with no label of its own: the component's label attribute or the page text around it
    const root = el.getRootNode();
    if (root instanceof ShadowRoot) {
      const host = root.host;
      const own = host.getAttribute('label') || host.getAttribute('aria-label') || host.getAttribute('placeholder') || host.getAttribute('name');
      if (own && clean(own)) return clean(own);
      const slotted = clean([...host.querySelectorAll('[slot=label]')].map(e => e.textContent).join(' '));
      if (slotted) return slotted;
      const outer = labelOf(host);
      if (outer) return outer;
    }
    // Form-library item labels (AntD, Element, Vuetify, Bootstrap…)
    const item = el.closest('.ant-form-item, .el-form-item, .form-group, .v-input, .q-field, .n-form-item, .p-field, .field, .mb-3');
    const il = item && item.querySelector('label, .ant-form-item-label, .el-form-item__label, .form-label, .n-form-item-label');
    if (il && clean(il.textContent)) return clean(il.textContent);
    const header = columnHeader(el);
    if (header) return clean(header.textContent);
    // Nearest text before the field inside its container
    let n = el;
    const hasCtl = x => x.matches('input,select,textarea') || x.querySelector('input:not([type=hidden]),select,textarea');
    for (let up = 0; up < 3 && n; up++, n = n.parentElement) {
      let s = n.previousElementSibling;
      while (s) {
        if (hasCtl(s)) break;
        const t = clean(s.innerText || s.textContent); if (t && t.length < 80) return t; s = s.previousElementSibling;
      }
      if (s) break;
      const td = n.closest && n.tagName === 'TD' ? n.parentElement.querySelector('th,td') : null;
      if (td && td !== n && clean(td.textContent)) return clean(td.textContent);
    }
    const x = inner || el;
    return clean(x.placeholder || x.title || x.name || x.id);
  }

  // The element that shows the field's label (to read a red * drawn with CSS)
  function labelElOf(el) {
    const inner = fieldOf(el);
    if (inner && inner.labels && inner.labels[0]) return inner.labels[0];
    const header = columnHeader(el);
    if (header) return header;
    const item = el.closest('.ant-form-item, .el-form-item, .form-group, .v-input, .q-field, .n-form-item, .p-field, .field, .mb-3');
    const il = item && item.querySelector('label, .ant-form-item-label, .el-form-item__label, .form-label, .n-form-item-label');
    if (il) return il;
    let s = el.previousElementSibling; while (s && !clean(s.textContent)) s = s.previousElementSibling;
    return s || el.parentElement?.previousElementSibling || null;
  }
  const starIn = e => { if (!e) return false;
    for (const x of [e, ...e.querySelectorAll('*')].slice(0, 8)) for (const p of ['::before', '::after']) { const c = getComputedStyle(x, p).content; if (c && /\*/.test(c)) return true; }
    return false; };
  // Required = HTML required / aria-required / a "*" in the label (text or drawn by CSS) / "required" classes of form libraries
  function isRequired(el, x, label, marker) {
    if (x.required || x.getAttribute?.('aria-required') === 'true' || el.getAttribute('aria-required') === 'true') return true;
    if (/\*/.test(label) || /ចាំបាច់|\brequired\b/i.test(label.replace(/មិន\s*ចាំបាច់|\bnot\s+required\b/gi, ''))) return true;
    const le = marker === undefined ? labelElOf(el) : marker;
    if (le && (/\*/.test(le.textContent) || [...le.classList].some(c => /(?:^|[-_])required$/i.test(c) && !/(?:not|non)[-_]required$/i.test(c)) || starIn(le))) return true;
    return !!el.closest('.is-required, .ant-form-item-required, .el-form-item.is-required, .required, .form-group.required');
  }
  // What the field already contains ('' = empty, so AutoFill will fill it)
  function currentOf(el, type, x, isSel) {
    if (calendarButton(el)) { const t = clean(el.textContent); return /\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}/.exec(t)?.[0] || (readDate(t) ? t : ''); }
    if (type === 'checkbox') return checked(el) ? 'checked' : '';
    if (type === 'radio') {
      const selected = radioGroup(el).find(checked);
      return selected ? labelOf(selected) || radioValue(selected) : '';
    }
    if (el.tagName === 'SELECT') { const o = el.selectedOptions[0]; return o && o.value && !BAD_OPTION.test(clean(o.text)) ? o.text : ''; }
    if (isSel) {
      if (el.matches('[role="combobox"][data-slot="base"][data-placeholder]') ||
          [...el.querySelectorAll('[data-slot="placeholder"][data-placeholder]')].some(visible)) return '';
      const input = comboInput(el);
      const ph = clean(el.querySelector('[class*="placeholder" i]')?.textContent) || clean(input?.placeholder);
      const t = shown(el);
      const txt = t && t !== ph && !BAD_OPTION.test(t) ? t : '';
      return txt || clean(input?.value);
    }
    if (!el.matches('input,textarea') && el.isContentEditable) return clean(el.innerText);
    return (x.value || '').trim();
  }

  // The site's own message about one field ("Invalid format", "លេខនេះត្រូវបានប្រើរួចហើយ"), or ''.
  // Looks at the field's aria-errormessage / aria-describedby, then an error element in the field's own wrapper,
  // then the browser's built-in message. Used to tell Gemini why a value was refused.
  const dedicatedError = '[data-slot=error],.invalid-feedback,.ant-form-item-explain-error,.el-form-item__error,.MuiFormHelperText-root.Mui-error,.n-form-item-feedback--error,.p-error,.field-error,.error-message,.form-error,.help-block.error';
  const ERROR_SEL = dedicatedError + ', .v-messages__message, .q-field__messages, .text-danger, [role=alert], .error';
  function fieldError(el, x, marked = true) {
    const shown = node => node && visible(node) ? clean(node.textContent).slice(0, 200) : '';
    for (const attr of ['aria-errormessage', 'aria-describedby']) {
      const nodes = (x.getAttribute(attr) || el.getAttribute(attr) || '').split(/\s+/).filter(Boolean)
        .map(id => x.getRootNode().getElementById(id)).filter(node => shown(node));
      const explicit = nodes.find(node => node.matches(marked ? ERROR_SEL : dedicatedError));
      if (explicit) return shown(explicit);
      if (marked && nodes.length && (attr === 'aria-errormessage' || el.matches('[aria-invalid=true]') || x.matches('[aria-invalid=true]')))
        return nodes.map(shown).join(' ').slice(0, 200);
    }
    if (!marked) return '';
    let box = x.parentElement;
    for (let up = 0; box && up < 5; up++, box = box.parentElement) {
      const boxes = fieldReads?.multiFieldBoxes;
      let multiple = boxes?.get(box);
      if (multiple === undefined) {
        multiple = box.querySelectorAll('input:not([type=hidden]),select,textarea').length > 1;
        boxes?.set(box, multiple);
      }
      if (multiple) break;   // reached the next field's area
      const t = shown([...box.querySelectorAll(ERROR_SEL)].find(n => !n.contains(x)));
      if (t) return t;
    }
    return x.validity?.valid === false ? clean(x.validationMessage).slice(0, 200) : '';
  }
  function fieldValueState(el, type, custom, x = fieldOf(el)) {
    const current = type === 'file' ? (Array.from(el.files || [], file => file.name).join(', ') || currentPortrait(el)) : currentOf(el, type, x, custom === 'select');
    const endpoints = custom === 'date' ? dateInputs(el) : [];
    const state = { current };
    if (custom === 'date' && !current && !endpoints.length) {
      const shown = clean(el.textContent);
      if (readDate(shown)) state.current = shown;
    }
    if (endpoints.length === 2) {
      const values = endpoints.map(input => input.value.trim());
      state.range = true;
      state.rangeDates = endpoints.map((input, k) => wantedISO(values[k], input.placeholder));
      state.current = values.every(Boolean) || values.some((v, k) => v && !state.rangeDates[k]) ? values.join(' → ') : '';
    }
    if (type === 'radio') { const r = radioGroup(el).find(checked); if (r) state.currentOption = radioValue(r); }
    else if (el.tagName === 'SELECT') state.currentOption = el.value;
    state.filled = !!state.current;
    return state;
  }
  function fieldState(el, type, custom) {
    const x = fieldOf(el);
    const state = fieldValueState(el, type, custom, x);
    state.invalid = el.getAttribute('aria-invalid') === 'true' || x.getAttribute('aria-invalid') === 'true' ||
      (custom !== 'select' && x.validity?.valid === false);
    const error = fieldError(el, x, state.invalid || !state.filled);
    if (error) {
      state.error = error;
      if (state.filled) state.invalid = true;
    }
    if (state.invalid || !state.filled) {
      Object.assign(state, fieldConstraints(x));
    }
    return state;
  }

  /* ---------- Language of each real field: Khmer (kh) or Latin/English (en) ----------
     Returns { lang, why, sure }. `sure` = the field itself says so (label, name, lang, pattern, type). */
  const KH = /[ក-៿]/;
  function detectLang(el, x, f, kind) {
    const h = f.hint;
    if (/latin|english|\ben\b|\beng\b|ឡាតាំង|អង់គ្លេស|អក្សរឡាតាំង/.test(h)) return { lang: 'en', why: 'label', sure: true };
    if (/khmer|\bkh\b|\bkm\b|\bkhm\b|ខ្មែរ|អក្សរខ្មែរ/.test(h)) return { lang: 'kh', why: 'label', sure: true };
    const own = (x.getAttribute?.('lang') || el.getAttribute('lang') || el.closest('[lang]:not(html)')?.getAttribute('lang') || '').toLowerCase();
    if (/^(km|kh)/.test(own)) return { lang: 'kh', why: 'lang', sure: true };
    if (/^en/.test(own)) return { lang: 'en', why: 'lang', sure: true };
    if (f.pattern) {
      let re; try { re = new RegExp('^(?:' + f.pattern + ')$', 'u'); } catch { try { re = new RegExp('^(?:' + f.pattern + ')$'); } catch { } }
      if (re) {
        const en = re.test('Sophea') || re.test('SOPHEA') || re.test('Chan Sophea'), kh = re.test('សុភា') || re.test('ចាន់ សុភា');
        if (en && !kh) return { lang: 'en', why: 'pattern', sure: true };
        if (kh && !en) return { lang: 'kh', why: 'pattern', sure: true };
      }
    }
    if (G.usesFieldFormat(kind) || ['email', 'url', 'tel', 'number', 'password', 'date', 'time', 'datetime-local', 'month', 'week'].includes(f.type))
      return { lang: 'en', why: 'type', sure: true };
    // A visible Khmer label wins over an English example left in the box ("Ex: Farmer" on a Khmer form).
    const ph = f.placeholder || '';
    const example = /^(e\.?g\.?|ex\.?|ឧ\.?|ឧទាហរណ៍)\s*[:：]?\s*/i.test(ph) ? (KH.test(ph.replace(/^(ឧ\.?|ឧទាហរណ៍)/, '')) ? 'kh' : 'en') : null;
    if (f.label && KH.test(f.label)) return { lang: 'kh', why: 'page', sure: false };
    // An example value in the placeholder ("e.g. Chan Sophea" / "ឧ. ចាន់ សុភា") for labels without Khmer
    if (example) return { lang: example, why: 'placeholder', sure: false };
    if (f.label && /[a-z]/i.test(f.label)) return { lang: 'en', why: 'page', sure: false };
    const page = (document.documentElement.lang || '').toLowerCase();
    return { lang: /^(km|kh)/.test(page) ? 'kh' : 'en', why: 'page', sure: false };
  }
  // Twin fields (e.g. name in Khmer + name in Latin): if one is sure, the other gets the opposite language
  const PAIRABLE = ['fullname', 'first', 'last', 'parent', 'address', 'street', 'house', 'village', 'commune', 'district', 'province', 'company', 'job', 'text', 'word', 'nation', 'ethnic'];
  function pairLanguages(out) {
    const base = s => clean(String(s).toLowerCase().replace(/\(.*?\)|latin|english|khmer|ឡាតាំង|អង់គ្លេស|ខ្មែរ|\ben\b|\bkh\b|\bkm\b|[*:：]/g, ''));
    for (const a of out) {
      if (!a.langSure || !PAIRABLE.includes(a.kind)) continue;
      for (const b of out) {
        if (b === a || b.langSure || b.kind !== a.kind) continue;
        const twin = base(a.label) === base(b.label), next = a.lang === 'en' ? 'kh' : 'en';
        // Neighbours with different labels are only paired when that keeps a Khmer label in Khmer:
        // an ordinary Khmer field next to another field is never switched to English.
        if (twin || (Math.abs(a.i - b.i) === 1 && !(next === 'en' && KH.test(b.label)))) { b.lang = next; b.langWhy = 'pair'; }
      }
    }
  }

  function fieldConstraints(x) {
    return { pattern: x.getAttribute('pattern'), minLength: x.minLength ?? -1, maxLength: x.maxLength ?? -1,
      min: x.min ?? '', max: x.max ?? '', step: x.getAttribute('step') || '', stepBase: x.type === 'number' ? x.defaultValue : '' };
  }
  function info(el, label = labelOf(el), marker) {
    const x = fieldOf(el);
    const attrs = [x.name, x.id, x.placeholder, x.title, x.getAttribute('autocomplete'), x.getAttribute('formcontrolname'),
                   x.getAttribute('ng-model'), x.getAttribute('v-model'), x.getAttribute('data-name')].filter(Boolean).join(' ')
                   .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_\-\[\].]/g, ' ');
    const hint = (label + ' ' + attrs).toLowerCase();
    return { tag: x.tagName, type: (x.type || '').toLowerCase(), hint, label, autocomplete: (x.getAttribute('autocomplete') || '').toLowerCase(), ...fieldConstraints(x),
             placeholder: x.placeholder || '', inputmode: x.getAttribute && x.getAttribute('inputmode'), required: isRequired(el, x, label, marker), current: x.value || '',
             // number boxes built as text boxes (Nuxt UI / Reka NumberField, MUI…) say so with role="spinbutton"; step tells if decimals are allowed
             role: x.getAttribute && (x.getAttribute('role') || '') };
  }

  /* ---------- Page badges ---------- */
  // Fields that could not be filled get a red outline + light red tint (removed on the next scan/fill/clear or when the user edits it).
  const FAIL_RED = '#dc2626';
  function unmark(e) {
    if (!e || !e.__khMarked) return;
    const s = e.__khMarked; e.style.outline = s.outline; e.style.outlineOffset = s.offset; e.style.backgroundColor = s.bg;
    e.removeEventListener('input', e.__khUnmark, true); e.removeEventListener('change', e.__khUnmark, true);
    delete e.__khMarked;
  }
  function clearMarks() { els.forEach(unmark); hosts.forEach(unmark); }
  function markFailed(el) {
    if (!el || el.__khMarked) return;
    el.__khMarked = { outline: el.style.outline, offset: el.style.outlineOffset, bg: el.style.backgroundColor };
    el.style.outline = `2px solid ${FAIL_RED}`; el.style.outlineOffset = '2px';
    el.style.backgroundColor = 'rgba(220, 38, 38, 0.08)';
    el.__khUnmark = () => unmark(el);                       // the user fixed it by hand → remove the red
    el.addEventListener('input', el.__khUnmark, true); el.addEventListener('change', el.__khUnmark, true);
  }

  /* ---------- Attachments: generated test files ---------- */
  // File inputs are often hidden inside an upload button/box. Find the visible part the user sees.
  // Words that only describe the upload button, not what to upload
  const UPLOAD_WORDS = /^(?:upload|browse|choose|select|attach|add|drop|drag|click|no file|បញ្ចូល|ជ្រើសរើស|ជ្រើស|ផ្ទុក|ទាញ|ភ្ជាប់|ចុច|បន្ថែម\s*ឯកសារ)/i;
  const uploadButton = 'button, [role="button"], input[type="button"], label';
  const photoAction = /^(?:(?:upload|browse|choose|select|attach)(?:\s+(?:an?\s+)?(?:file|photo|image|picture|portrait))?|(?:add|change)\s+(?:photo|image|picture|portrait)|(?:បញ្ចូល|ផ្ទុកឡើង|ជ្រើសរើស|ជ្រើស|ភ្ជាប់|បន្ថែម)(?:\s*(?:រូបថត|រូបភាព|រូប|ឯកសារ))?)$/i;
  const portraitPreview = 'img, svg, [role="img"], [class*="avatar" i], [class*="fa-user"], [class*="pi-user"], [data-icon="user"], [style*="background-image"]';
  const cropCard = '.photo-upload-container > .initial-upload';
  function findPhotoCards() {
    const cards = new Map();
    // This widget keeps the file input in a separate dialog. The card initially contains
    // a CSS silhouette and a single action whose localized label can simply mean “Enter”.
    for (const card of document.querySelectorAll(cropCard)) {
      const button = card.querySelector(':scope > button, :scope > [role="button"]');
      if (button && visible(button) && !isDisabled(button) && !button.matches('[type=submit],[type=reset]') &&
          card.querySelector('.user-placeholder, img[alt="Processed image"], img[alt="Uploaded image preview"]')) cards.set(button, card);
    }
    for (const button of document.querySelectorAll(uploadButton)) {
      if (button.closest(cropCard)) continue;
      if (!visible(button) || isDisabled(button) || button.matches('[type="submit"], [type="reset"]')) continue;
      const caption = clean(button.innerText || button.value || button.getAttribute('aria-label') || button.title);
      if (!photoAction.test(caption) || button.closest('a[href]')) continue;
      for (let box = button.parentElement, depth = 0; box && depth < 5; box = box.parentElement, depth++) {
        if (box.matches('body,main,form') || box.querySelector('select,textarea,input:not([type=file],[type=hidden],[type=button])')) break;
        const files = box.querySelectorAll('input[type=file]');
        if (files.length > 1) break;
        const previews = [...box.querySelectorAll(portraitPreview)].filter(node => {
          const rect = node.getBoundingClientRect();
          return !button.contains(node) && visible(node) && rect.width >= 40 && rect.height >= 40;
        });
        if (!previews.length) continue;
        const linked = button.control || (button.getAttribute('aria-controls') && document.getElementById(button.getAttribute('aria-controls')));
        const input = linked?.type === 'file' ? linked : files[0];
        if (input?.disabled || (input?.accept && fileKind(input.accept, 'photo', input) !== 'image')) break;
        cards.set(input || button, box);
        break;
      }
    }
    return cards;
  }
  // Sites often redraw the photo box after an upload: the box remembered at scan time is then gone.
  // Use the one now on the page in its place (the only crop box, or the one around the same file input).
  function liveCard(card, el) {
    if (!card || card.isConnected) return card;
    const sel = card.matches(cropCard) ? cropCard : null;
    const around = el?.isConnected && el.closest('.photo-upload-container, [class*=upload i], [class*=photo i], [class*=avatar i]');
    if (around) return around.matches(cropCard) ? around : (sel && around.querySelector(sel)) || around;
    const all = sel ? [...document.querySelectorAll(sel)].filter(visible) : [];
    return all.length === 1 ? all[0] : null;
  }
  // Document upload boxes whose file input only exists after the Upload button is clicked (any site):
  // an Upload / Browse / Attach / បញ្ចូល button in a box that talks about files (MB, PDF, file, ឯកសារ, drag & drop),
  // with no other fields and no file input inside.
  const FILE_TALK = /\b\d+(?:\.\d+)?\s*(?:KB|MB|GB)\b|\.(?:pdf|docx?|xlsx?|jpe?g|png)\b|\bpdf\b|\bfiles?\b|drag|drop|ឯកសារ|ទំហំ|អូស|ទម្លាក់/i;
  function findDocButtons(photos) {
    const found = new Map();
    const cards = [...photos.values()];
    for (const button of document.querySelectorAll(uploadButton)) {
      if (photos.has(button) || cards.some(card => card.contains(button))) continue;
      if (!visible(button) || isDisabled(button) || button.matches('[type=submit],[type=reset]') || button.closest('a[href],nav,header,footer')) continue;
      if (button.tagName === 'LABEL' && button.control) continue;   // a label of a real input: the input is scanned itself
      const caption = clean(button.innerText || button.value || button.getAttribute('aria-label') || button.title);
      // Upload / Browse / Choose file / Attach / បញ្ចូល / ផ្ទុកឡើង / ភ្ជាប់ឯកសារ… (a bare "Add" / បន្ថែម adds list rows, not files)
      if (!caption || !photoAction.test(caption) || /^(?:add|បន្ថែម)$/i.test(caption)) continue;
      for (let box = button.parentElement, depth = 0; box && depth < 4; box = box.parentElement, depth++) {
        if (box.matches('body,main,form') || box.querySelector('input[type=file],select,textarea,table,[role=table],[role=grid],input:not([type=hidden],[type=button],[type=submit])')) break;
        if (box.querySelectorAll(uploadButton).length > 3) break;
        if (!FILE_TALK.test(clean(box.innerText).replace(caption, ''))) continue;
        found.set(button, box);
        break;
      }
    }
    return found;
  }
  // Upload buttons on screen (boxes without a file input until clicked count as fields too)
  const uploadButtons = (root = document) => [...root.querySelectorAll('button,[role=button]')].filter(b => {
    const t = clean(b.innerText || b.getAttribute('aria-label') || '');
    return t && t.length < 40 && photoAction.test(t) && !/^(?:add|បន្ថែម)$/i.test(t) && visible(b);
  }).length;
  function currentPortrait(el) {
    const card = liveCard(photoCards.get(el), el);
    if (!card) return '';
    const selected = card.querySelector('input[type=file]')?.files[0];
    if (selected) return selected.name;
    // A document box shows the attached file's name once the site has it
    if (docCards.has(el) || [...docCards].some(b => photoCards.get(b) === card)) {
      // Read each piece of text on its own: a file name often sits right next to the button caption ("test.pdfUpload").
      const walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      for (let node; (node = walk.nextNode());) {
        if (!visible(node.parentElement)) continue;
        const name = clean(node.textContent).match(/[^\s/\\]+\.(?:pdf|docx?|xlsx?|jpe?g|png|webp|zip)\b/i);
        if (name) return name[0];
      }
      return '';
    }
    for (const img of card.querySelectorAll(portraitPreview)) {
      const rect = img.getBoundingClientRect();
      if (!visible(img) || rect.width < 40 || rect.height < 40 || img.closest('button,[role="button"]')) continue;
      const bg = getComputedStyle(img).backgroundImage;
      const src = img.getAttribute('src') || (/^url\(/.test(bg) ? bg.slice(4, -1).replace(/^["']|["']$/g, '') : '');
      if (!src || /placeholder|default|silhouette|no[-_ ]?(?:photo|image|avatar)|blank|anonymous|(?:^|\/)(?:avatar|user|profile)(?:[-_]icon)?\.svg\b|^data:image\/svg/i.test(src)) continue;
      return img.alt || 'Photo';
    }
    return '';
  }
  function uploadCaption(input) {
    const text = node => clean(node.innerText || node.textContent);
    const labels = (input.getAttribute('aria-labelledby') || '').split(/\s+/)
      .map(id => id && document.getElementById(id)).filter(Boolean);
    const linked = [...labels, ...input.labels].filter(node => text(node) && !UPLOAD_WORDS.test(text(node)));
    const aria = clean(input.getAttribute('aria-label'));
    if (linked.length) {
      const adjacentStar = linked.map(node => node.nextElementSibling).find(node => visible(node) && text(node) === '*');
      return { label: linked.map(text).join(' '), marker: adjacentStar || linked.find(starIn) || linked[0] };
    }
    // Many upload cards have their own heading. Size hints, filenames and action buttons
    // sit between that heading and the hidden input and are not labels.
    let fallback = null;
    const controls = 'input, textarea, select, button, [role="button"]';
    for (let child = input, box = input.parentElement; box; child = box, box = box.parentElement) {
      const prev = child.previousElementSibling;
      if (prev && visible(prev) && !prev.matches(controls) && !prev.querySelector(controls) &&
          text(prev) && !UPLOAD_WORDS.test(text(prev)) && !fallback) fallback = prev;
      if (box.matches('body,form,main,[role="dialog"]') || box.querySelectorAll('input[type="file"]').length !== 1) break;
      const heading = [...box.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],legend')]
        .find(node => visible(node) && text(node));
      if (heading) return { label: text(heading), marker: heading };
      if (box.matches('fieldset,section')) break;
    }
    if (aria && !UPLOAD_WORDS.test(aria)) return { label: aria, marker: null };
    return { label: fallback ? text(fallback) : aria || input.name || input.id || '', marker: fallback };
  }
  function uploadHost(input) {
    const dialog = input.closest('dialog, [role="dialog"], [aria-modal="true"]');
    if (dialog && (!visible(dialog) || dialog.matches('[inert],[aria-hidden="true"],[data-state="closed"],dialog:not([open])'))) return null;
    if (visible(input)) return input;
    const label = input.labels?.[0] || (input.id && document.querySelector(`label[for="${CSS.escape(input.id)}"]`));
    if (label && visible(label)) return label;
    // Inside a hidden section that holds other fields too (another step of a multi-step form, a closed tab): not on screen now.
    for (let n = input.parentElement; n && n !== document.body; n = n.parentElement) {
      if ((n.hidden || getComputedStyle(n).display === 'none') &&
          n.querySelector('input:not([type=hidden]):not([type=file]), select, textarea, input[type=file] ~ * input[type=file]')) return null;
    }
    let n = input.parentElement;
    for (let up = 0; up < 4 && n && n !== document.body; up++, n = n.parentElement) {
      if (n.querySelectorAll('input[type=file]').length > 1) break;
      if (visible(n)) return n;
    }
    return null;
  }
  // 'image' or 'pdf', from the accepted types and the field's label/name
  function fileKind(accept, hint, input) {
    const a = (accept || '').toLowerCase();
    const imgOK = !a || /image|\.png|\.jpe?g|\.webp|\.gif|\.bmp|\*\/\*/.test(a);
    const pdfOK = !a || /pdf|application\/\*|\*\/\*/.test(a);
    // An avatar picker can have just an Upload button and a preview beside a hidden input.
    const avatar = '[class*="avatar" i], [data-slot*="avatar" i], img[alt*="profile" i], img[alt*="រូបថត"], img[src*="avatar" i], img[src*="portrait" i]';
    let photo = /photo|picture|image|avatar|selfie|portrait|profile|រូប/.test(hint);
    for (let box = input.parentElement, depth = 0; !photo && depth < 3 && box && !box.matches('body, form, main'); depth++, box = box.parentElement) {
      if (box.querySelectorAll('input[type=file]').length !== 1 || box.querySelector('textarea,select,input:not([type=file],[type=hidden],[type=button])')) break;
      photo = box.matches(avatar) || !!box.querySelector(avatar);
    }
    if (imgOK && (photo || !pdfOK)) return 'image';
    return pdfOK ? 'pdf' : 'image';
  }
  async function testImage(accept, gender, forCrop = false) {
    const formats = (accept || '').toLowerCase().split(',').map(t => t.trim()).filter(Boolean);
    const ext = ['png', 'jpg', 'webp'].find(ext => {
      const mime = ext === 'jpg' ? 'image/jpeg' : 'image/' + ext;
      return !formats.length || formats.some(t => t === '*/*' || t === 'image/*' || t === mime ||
        t === '.' + ext || ext === 'jpg' && (t === '.jpeg' || t === 'image/jpg'));
    });
    if (!ext) return null;
    const portrait = gender === 1 ? 'female' : 'male';
    const data = await chrome.runtime.sendMessage({ type: 'test-portrait', portrait });
    if (!data) return null;
    const photo = await createImageBitmap(ownFile({ data, type: 'image/jpeg' }));
    const c = document.createElement('canvas'); c.width = photo.width; c.height = photo.height;
    const g = c.getContext('2d');
    g.drawImage(photo, 0, 0); photo.close();
    const x = forCrop ? Math.round(c.width * .22) : 12;
    const y = forCrop ? Math.round(c.height * .73) : c.height - 40;
    g.fillStyle = 'rgba(15,23,42,.65)'; g.fillRect(x, y, 64, 28);
    g.fillStyle = 'white'; g.font = 'bold 17px sans-serif'; g.fillText('TEST', x + 10, y + 20);
    const type = ext === 'jpg' ? 'image/jpeg' : 'image/' + ext;
    const blob = await new Promise(r => c.toBlob(r, type, 0.9));
    return blob?.type === type ? new File([blob], 'test-photo-' + portrait + '.' + ext, { type }) : null;
  }
  function testPdf() {
    const text = 'BT /F1 28 Tf 72 720 Td (TEST DOCUMENT) Tj ET\nBT /F1 12 Tf 72 690 Td (Generated by AutoFill for form testing. Not a real document.) Tj ET';
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${text.length} >>\nstream\n${text}\nendstream`];
    let out = '%PDF-1.4\n'; const offsets = [];
    objs.forEach((o, k) => { offsets.push(out.length); out += `${k + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
      `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new File([out], 'test-document.pdf', { type: 'application/pdf' });
  }
  // The user's own file arrives as { name, type, data: 'data:...;base64,...' } from the AutoFill window.
  function ownFile(own) {
    const b64 = String(own.data).split(',')[1] || '', bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new File([bytes], own.name || 'file', { type: own.type || 'application/octet-stream', lastModified: Date.now() });
  }

  // Some pages create an input only while their Upload handler runs. Others open an upload dialog.
  async function photoInput(button) {
    const card = photoCards.get(button), previousModal = openModal(false);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
    const eventName = 'kh-photo-' + token;
    let captured;
    const receive = event => { if (event.relatedTarget?.type === 'file') captured = event.relatedTarget; };
    button.addEventListener(eventName, receive);
    button.setAttribute('data-kh-photo', token);
    try {
      if (!await chrome.runtime.sendMessage({ type: 'open-photo-input', token })) return null;
      return await waitFor(() => {
        if (captured) return captured;
        const modal = openModal(false);
        const scope = modal && modal !== previousModal ? modal : card;
        const files = scope?.querySelectorAll('input[type=file]:not(:disabled)');
        return files?.length === 1 ? files[0] : null;
      }, 1500, 50);
    } finally {
      button.removeEventListener(eventName, receive);
      button.removeAttribute('data-kh-photo');
    }
  }

  // Only confirm the generated test portrait inside the editor opened for this card.
  // Other dialogs and uploads of a user's own file keep their site's manual confirmation.
  async function confirmTestCrop(dialog, card) {
    const confirm = await waitFor(() => {
      if (openModal(false) !== dialog) return null;
      const editor = dialog.querySelector('.image-editor');
      const image = editor?.querySelector('.editor-canvas img');
      const overlay = editor?.querySelector('.editor-canvas .crop-overlay');
      if (!image?.complete || !image.naturalWidth || !overlay?.getBoundingClientRect().width) return null;
      const actions = [...editor.querySelectorAll('.editor-footer button')].filter(button =>
        visible(button) && !isDisabled(button) && !button.matches('[type=submit],[type=reset]') && !(button.type === 'submit' && button.form) &&
        /^(?:confirm|បញ្ជាក់|យល់ព្រម)$/i.test(clean(button.textContent)));
      return actions.length === 1 ? actions[0] : null;
    }, 3000, 50);
    if (!confirm) return false;
    const before = new Map(wizardNotices().map(n => [n, n.textContent]));
    confirm.click();
    // The site may process the photo on its server (several seconds) and redraw the photo box afterwards.
    return !!await waitFor(() => {
      if (openModal(false) === dialog && dialog.isConnected) return null;
      const box = liveCard(card);
      const preview = box && (box.querySelector('img[alt="Processed image"]') || [...box.querySelectorAll('img')].find(img =>
        img.naturalWidth >= 40 && !/placeholder|default|silhouette|no[-_ ]?(?:photo|image|avatar)|blank|^data:image\/svg/i.test(img.getAttribute('src') || '')));
      if (visible(preview) && preview.complete && preview.naturalWidth) return true;
      // Or the site says so: "Image processed successfully" / រូបភាពត្រូវបានដំណើរការដោយជោគជ័យ
      return wizardNotices().some(n => before.get(n) !== n.textContent && /success|ជោគជ័យ/i.test(n.textContent) && !/fail|error|បរាជ័យ/i.test(n.textContent));
    }, 15000, 100);
  }

  async function fillFile(control, kind, own, gender, previouslyFilled) {
    if (kind === 'female' || kind === 'male') {
      gender = kind === 'female' ? 1 : 0;
      kind = 'image';
    }
    if (kind === 'own' && !own?.data) return false;
    if (kind !== 'image' && kind !== 'pdf' && kind !== 'own') return false;
    const card = photoCards.get(control), previousModal = openModal(false);
    const input = control.type === 'file' ? control : await photoInput(control);
    // A file already in the box is kept, unless AutoFill put it there or the user picked their own file to replace it.
    if (!input || input.disabled || (input.files.length && !previouslyFilled && kind !== 'own')) return false;
    const dialog = input.closest('[role=dialog],dialog,[aria-modal=true]');
    const crop = kind === 'image' && card?.matches(cropCard) && dialog && dialog !== previousModal;
    const file = kind === 'own' ? ownFile(own) : kind === 'pdf' ? testPdf() : await testImage(input.accept, gender, crop);
    if (!file) return false;
    const dt = new DataTransfer(); dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    if (crop) return confirmTestCrop(dialog, card);
    await yieldToPage();
    if (control !== input || (!input.files.length && photoCards.has(control))) {
      // Also accept the box showing the exact name we sent (own files can have any extension, e.g. .gif, .txt, .heic).
      const named = () => { const box = liveCard(card, control); return !!box && visible(box) && box.innerText.includes(file.name); };
      return !!await waitFor(() => currentPortrait(control) || named(), docCards.has(control) ? 10000 : 1800, 50);
    }
    return true;
  }

  /* ---------- Scan ---------- */
  function linkAddressFields(items) {
    addressFields.clear();
    for (const it of items) {
      const el = els[it.i];
      if (el.tagName !== 'SELECT' && it.f.custom !== 'select') continue;
      const level = G.addressLevel(it.f);
      if (level < 0) continue;
      const scope = el.closest('fieldset, section, form') || document.body;
      addressFields.set(it.i, { level, scope, label: labelOf(el), id: fieldOf(el).id, native: el.tagName === 'SELECT' });
    }
    for (const [i, field] of addressFields) {
      const higher = [...addressFields].filter(([, other]) => other.scope === field.scope && other.level < field.level);
      if (!higher.length) continue;
      const parentLevel = Math.max(...higher.map(([, other]) => other.level));
      // A district can be in another grid row. Match the administrative level first,
      // then use the nearest shared container to distinguish repeated addresses.
      for (let box = els[i].parentElement; box; box = box.parentElement) {
        const parents = higher.filter(([j, other]) => other.level === parentLevel && box.contains(els[j]));
        if (parents.length) {
          parents.sort(([a], [b]) => Math.abs(i - a) - Math.abs(i - b));
          field.parent = parents[0][0];
          const parent = items[field.parent], child = items[i];
          if (!parent.f.current && !child.f.current) {
            child.f.afterField = parent.label;
            child.options = []; child.value = '';
          }
          break;
        }
        if (box === field.scope) break;
      }
    }
  }

  function addressControl(i) {
    if (els[i].isConnected) return els[i];
    const field = addressFields.get(i);
    const scope = field.scope;
    if (!scope.isConnected) return null;
    const candidates = field.native ? [...scope.querySelectorAll('select')] : selectRoots().filter(el => scope.contains(el));
    const match = candidates.find(el => field.id && fieldOf(el).id === field.id);
    const labeled = candidates.filter(el => field.label && labelOf(el) === field.label);
    const replacement = match || (labeled.length === 1 && labeled[0]);
    if (replacement) els[i] = replacement;
    return replacement || null;
  }

  // The front-most open modal that holds form fields (dialog[open], aria-modal, or common modal classes), else null.
  // A site's "loading / please wait" box or spinner while it calls its server (e.g. a lookup started by a checkbox).
  const loadingText = /^(?:loading|please wait|processing|saving|fetching|កំពុង(?:ដំណើរការ|ផ្ទុក|ស្វែងរក|រក្សាទុក|ទាញយក)|សូមរង់ចាំ)/i;
  const spinnerSel = '[aria-busy="true"], [role="progressbar"], .animate-spin, .spinner, .spinner-border, .ant-spin-spinning, .el-loading-mask, .v-progress-circular--indeterminate, .MuiCircularProgress-indeterminate, .p-progress-spinner, .q-spinner, .swal2-loading';
  const loadingBox = m => !m.querySelector('input:not([type="hidden"]), textarea, select, [role="combobox"], [role="checkbox"], [role="radio"]') &&
    (loadingText.test(clean(m.innerText || '')) || !clean(m.innerText || '') && !!m.querySelector(spinnerSel));
  function pageLoading(dialogsOnly = false, ignore = null) {
    const dialogs = document.querySelectorAll('dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"], .swal2-popup');
    if ([...dialogs].some(m => visible(m) && !m.closest('[inert], [data-state="closed"]') && loadingBox(m))) return true;
    return !dialogsOnly && [...document.querySelectorAll(spinnerSel)].some(el => visible(el) && !ignore?.has(el));
  }
  // After a click that may call the server: wait until the page stops loading and stops changing.
  async function settlePage(max = 10000) {
    const start = performance.now();
    let last = start;
    // Spinners already showing before the click (decorative or unrelated) don't count.
    const before = new Set([...document.querySelectorAll(spinnerSel)].filter(visible));
    const mo = new MutationObserver(() => { last = performance.now(); });
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'aria-busy', 'class', 'style', 'hidden'] });
    try {
      await sleep(50);    // give the request time to start
      while (performance.now() - start < max) {
        const untilQuiet = 100 - (performance.now() - last);
        if (untilQuiet <= 0 && !pageLoading(false, before)) return true;
        await sleep(untilQuiet > 0 ? Math.min(30, untilQuiet) : 30);
      }
      return false;
    } finally { mo.disconnect(); }
  }
  function openModal(requireFields = true) {
    const sel = 'dialog[open], [aria-modal="true"], [role="dialog"], .modal.show, .modal.in, .ant-modal-wrap, .el-dialog__wrapper, .el-overlay-dialog, .v-dialog--active, .q-dialog, .n-modal, .p-dialog, .MuiDialog-root, .swal2-popup, .offcanvas.show, .ant-drawer-open, [data-slot="dialog-content"], [data-slot="sheet-content"]';
    const controls = 'input:not([type="hidden"]), textarea, select,' + editable + ', button[aria-haspopup], ' + choiceRoles + ', ' + CUSTOM_SELECT + ', ' + COMBO + ', ' + CUSTOM_DATE;
    const candidates = deepAll(sel);
    // A popover can also be a menu or tooltip. Only treat one containing a form control as a form.
    const panels = '.modal:not(.show):not(.in), .drawer.open, .drawer.show, .drawer[data-state=open]';
    const formPanels = CSS.supports('selector(:popover-open)') ? panels + ', :popover-open' : panels;
    candidates.push(...deepAll(formPanels).filter(m => visible(m) && !m.matches('[role=listbox],[role=menu],[role=tooltip]') &&
      deepAll(entryControls + ',' + editable, m).some(e => visible(e) && !e.matches('[type=search],[role=combobox][aria-expanded=true]'))));
    for (const trigger of deepAll('[aria-expanded=true][aria-controls],[aria-haspopup=dialog][aria-controls]')) {
      if (!visible(trigger) || trigger.getAttribute('aria-expanded') === 'false' ||
          !(trigger.matches('[aria-haspopup=dialog]') || isAddControl(trigger))) continue;
      const panel = controlledPanel(trigger);
      if (panel && !panel.contains(trigger) && deepAll(controls, panel).length) candidates.push(panel);
    }
    const modals = [...new Set(candidates)].filter(m => visible(m) &&
      !m.closest('[inert], [data-state="closed"]') && !loadingBox(m) &&
      (m.matches('dialog[open], [data-state="open"]') || !m.closest('[aria-hidden="true"]')) && (!requireFields || deepAll(controls, m).length));
    if (!modals.length) return null;
    // the last one in the page is usually on top; prefer the innermost if they nest
    const inner = modals.filter(m => !modals.some(o => o !== m && m.contains(o)));
    return inner[inner.length - 1];
  }

  // Headings: real h1–h6, legends, card / panel titles and short bold section titles
  const HEADING = 'h1, h2, h3, h4, h5, h6, legend, [role="heading"], .card-title, .panel-title, .modal-title, .section-title, [data-slot="header"], [class*="title" i]';
  const headingText = e => { const t = clean(e.innerText || e.textContent); return t.length >= 2 && t.length <= 80 && !e.querySelector('input, select, textarea') ? t : ''; };
  // The nearest heading ABOVE the field inside its own containers (e.g. "២. ព័ត៌មានពាក្យស្នើសុំ", "អាសយដ្ឋានគោលដៅ")
  // Speed: each container's headings are looked up once per scan and shared by all fields inside it
  let headCache = new Map();
  const headsIn = box => { let h = headCache.get(box);
    if (!h) { h = [...box.querySelectorAll(HEADING)].filter(x => !x.closest('label') && visible(x)); headCache.set(box, h); } return h; };
  function sectionOf(el) {
    const label = labelOf(el);
    for (let box = el.parentElement, n = 0; box && box !== document.body && n < 10; box = box.parentElement, n++) {
      const heads = headsIn(box).filter(h => !h.contains(el) && (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
      for (let k = heads.length - 1; k >= 0; k--) { const t = headingText(heads[k]); if (t && t !== label) return t.replace(/\*/g, '').trim(); }
    }
    return '';
  }
  // What the whole form is for: the page heading(s) and the step on screen, e.g. "លិខិតអនុញ្ញាតបើកផ្លូវដឹកជញ្ជូនផល អនុផលព្រៃឈើ"
  function formTopic() {
    const NAVS = 'nav, aside, footer, [role="navigation"], [role="menu"]';
    const heads = [...document.querySelectorAll('h1, h2, [role="heading"][aria-level="1"], [role="heading"][aria-level="2"]')]
      .filter(h => visible(h) && !h.closest(NAVS)).map(headingText).filter(Boolean).slice(0, 2);
    // Sites that use a plain large text line as the form title (no h1): the biggest short text above the first field
    if (!heads.length) {
      const first = [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].find(e => visible(e) && !e.closest(NAVS));
      const top = first ? first.getBoundingClientRect().top : Infinity;
      let best = null, size = 0;
      for (const e of document.querySelectorAll('main p, main div, main span, p, span')) {
        if (e.childElementCount || e.closest(NAVS + ', header[role="banner"]') || !visible(e)) continue;
        const t = headingText(e), r = e.getBoundingClientRect(), fs = parseFloat(getComputedStyle(e).fontSize) || 0;
        if (t && t.length >= 8 && r.bottom <= top && fs > size) { best = t; size = fs; }
      }
      if (best) heads.push(best);
    }
    const step = scannedStep;                 // already read by scan(), no second look at the step bar
    return [...new Set(heads), document.title && !heads.includes(document.title) ? document.title : '', step?.label ? 'step: ' + step.label : '']
      .filter(Boolean).join(' · ').slice(0, 240);
  }

  // A "Pick on map / ផែនទី / location" button within a few levels of the box (not anywhere in the form).
  const MAP_BUTTON = /map|pin|gps|coordinates?|location|ទីតាំង|ផែនទី|កូអរដោនេ|📍/i;
  function mapButtonOf(el) {
    let box = el.parentElement;
    // Sites often put it in the next grid column, outside the field's own wrapper: look up to 5 levels
    // while the box still holds only this one field.
    for (let up = 0; box && up < 5; up++, box = box.parentElement) {
      const buttons = [...box.querySelectorAll('button,[role=button]')].filter(visible);
      if (buttons.length > 3 || box.querySelectorAll('input:not([type=hidden]),select,textarea').length > 1) return null;
      const hit = buttons.find(b => MAP_BUTTON.test(clean(b.innerText || b.getAttribute('aria-label') || b.title || '')));
      if (hit) return hit;
    }
    return null;
  }
  const mapButtonNear = el => !!mapButtonOf(el);
  const geoFields = new Set();   // scan indexes of boxes set from a map
  // Set a map point the way a person does: open the map pop-up, type the coordinates (or click
  // the map), confirm, and check that the box now shows a point.
  async function fillMapPoint(el, value) {
    const button = mapButtonOf(el);
    if (!button || isDisabled(button)) return false;
    const before = openModal(false), [lat, lng] = String(value).split(/\s*[,;/ ]\s*/);
    press(button);
    const dlg = await waitFor(() => { const m = openModal(false); return m && m !== before && m; }, 3000);
    if (!dlg) return false;
    await settlePage(4000);
    const inputs = [...dlg.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea')].filter(i => visible(i) && !i.disabled && !i.readOnly);
    const named = re => inputs.find(i => re.test(labelOf(i) + ' ' + i.name + ' ' + i.id + ' ' + i.placeholder));
    const latBox = named(/latitude|\blat\b|រយៈទទឹង/i), lngBox = named(/longitude|\blo?ng\b|រយៈបណ្[តដ]ោយ/i);
    const pair = named(/coordinates?|កូអរដោនេ|lat.*lo?ng|^\s*-?\d{1,3}\.\d+\s*,/i);
    if (latBox && lngBox && latBox !== lngBox) { setVal(latBox, lat); setVal(lngBox, lng); fire(latBox, 'blur'); fire(lngBox, 'blur'); }
    else if (pair) { setVal(pair, lat + ', ' + lng); fire(pair, 'blur'); }
    else {
      // No coordinate boxes: drop a pin in the middle of the map.
      const map = dlg.querySelector('.leaflet-container, .maplibregl-canvas, .mapboxgl-canvas, .gm-style, .ol-viewport, canvas, [class*="map" i]');
      if (!map || !visible(map)) { key('Escape'); return false; }
      press(map);
    }
    await sleep(250);
    const confirm = [...dlg.querySelectorAll('button,[role=button]')].filter(b => visible(b) && !isDisabled(b))
      .find(b => /^(?:ok|confirm|apply|save|select|done|use (?:this )?(?:location|point)|យល់ព្រម|បញ្ជាក់|រក្សាទុក|ជ្រើសរើស|កំណត់|រួចរាល់|ព្រម)$/i.test(clean(b.innerText || b.getAttribute('aria-label') || '')))
      // "Select location", "Use this point", "ជ្រើសរើសទីតាំង" style captions
      || [...dlg.querySelectorAll('button,[role=button]')].filter(b => visible(b) && !isDisabled(b))
        .find(b => /^(?:select|choose|confirm|set|use|ជ្រើសរើស|កំណត់|បញ្ជាក់)\s*(?:this\s*)?(?:location|point|ទីតាំង)$/i.test(clean(b.innerText || b.getAttribute('aria-label') || '')));
    if (confirm) press(confirm);
    const shut = await waitFor(() => !dlg.isConnected || !visible(dlg) || openModal(false) !== dlg, 3000);
    if (!shut) { key('Escape'); await sleep(150); }
    return !!await waitFor(() => !!clean(el.value), 1500);
  }
  function scan(mode, liveStep) {
    return withFieldReads(() => scanFields(mode, liveStep));
  }
  function scanFields(mode, liveStep) {
    clearMarks(); els = []; hosts.clear(); geoFields.clear();
    const P = G.makePerson(), out = [], radios = new Set();
    const { numbers, prefixes } = phoneParts(document);
    const inPrefix = el => prefixes.some(prefix => prefix.contains(el));
    const phoneInputs = [...numbers.keys()];
    const selects = selectRoots().filter(el => !inPrefix(el) && !phoneInputs.some(input => el.contains(input)));
    const dateButtons = [...document.querySelectorAll('button[aria-haspopup], button[aria-expanded], [role="button"][aria-haspopup]')].filter(calendarButton);
    const dates = outermost([...document.querySelectorAll(CUSTOM_DATE), ...dateButtons].filter(e => visible(e) && !selects.some(s => s.contains(e) || e.contains(s))));
    const widgets = [...selects, ...dates];
    photoCards = findPhotoCards();
    const docs = findDocButtons(photoCards);
    docCards = new Set(docs.keys());
    for (const [button, box] of docs) photoCards.set(button, box);
    const natives = deepAll('input, textarea, select,' + editable + ',' + choiceRoles).filter(el => el.type === 'file' || (!choiceProxy(el) && !backingField(el) && !inPrefix(el) && !widgets.some(w => w.contains(el))));
    let all = [...new Set([...widgets, ...natives, ...photoCards.keys()])].sort(pageOrder);
    // A form open in a pop-up (modal) on the page: fill only that pop-up, not the page behind it.
    scannedModal = openModal();
    scannedStep = liveStep === undefined ? stepInfo() : liveStep;
    const portalForm = portalWizard()?.form;
    const scanRoot = scannedModal || activeInlineEditor() || creationScope(scannedModal) || portalForm || preferredForm();
    if (scanRoot) all = all.filter(el => belongsToScope(el, scanRoot));

    for (const el of all) {
      if (inside(el, '[inert]') || (el.type !== 'file' && inside(el, '[aria-hidden=true]'))) continue;
      const isSel = selects.includes(el), isDate = dates.includes(el);
      const card = photoCards.get(el);
      const type = card ? 'file' : isSel ? 'dropdown' : isDate ? 'date' : (choiceType(el) || '').toLowerCase();
      if (type === 'file') {                                   // attachment: usually a hidden input inside an upload box
        const host = el.disabled ? null : card || uploadHost(el);
        if (!host) continue;
        let { label, marker } = el.type === 'file' ? uploadCaption(el) : { label: '', marker: null };
        if (card && !marker) {
          marker = formFieldCaption(el);
          if (marker) label = clean(marker.textContent);
        }
        if (card && (!label || UPLOAD_WORDS.test(label))) label = /[\u1780-\u17ff]/.test(card.innerText) ? 'រូបថត' : 'Photo';
        const doc = docCards.has(el);
        if (doc && !(marker && clean(marker.textContent) && !UPLOAD_WORDS.test(clean(marker.textContent)))) {
          // The caption is usually the short text just above the upload box (its title, "Transfer document *")
          let caption = null;
          for (let n = card, depth = 0; n && !caption && depth < 3 && !n.matches('form,main,body'); n = n.parentElement, depth++) {
            for (let prev = n.previousElementSibling; prev && !caption; prev = prev.previousElementSibling) {
              const t = clean(prev.innerText);
              if (!t) continue;
              if (t.length <= 80 && !UPLOAD_WORDS.test(t) && !prev.querySelector('input,select,textarea,button')) caption = prev;
              break;
            }
          }
          marker = caption || marker;
          label = caption ? clean(caption.textContent) : /[ក-៿]/.test(card.innerText) ? 'ឯកសារ' : 'Document';
        }
        const f = info(el, label, marker);
        f.label = clean(label.replace(/\*/g, ''));
        Object.assign(f, fieldState(el, type));
        f.type = type;
        f.accept = el.accept || (card && !doc ? 'image/*' : '');
        f.fileKind = card && !doc ? 'image' : doc ? (/photo|picture|image|រូប/i.test(f.hint) ? 'image' : 'pdf') : fileKind(f.accept, f.hint, el);
        const i = els.push(el) - 1; if (host !== el) hosts.set(i, host);
        out.push({ i, kind: f.filled ? 'skip' : 'file', lang: 'en', langWhy: 'type', langSure: true, label: f.label || '(no label)', type, value: f.fileKind, options: null, required: f.required, f });
        continue;
      }
      if (!visible(el) || SKIP.includes(type)) continue;
      const dateLike = isDate || (!isSel && el.readOnly && /(?<![a-z])dates?(?![a-z])|datepicker|(?<!សព្វ|ប្រចាំ)ថ្ងៃ|កាលបរិច្ឆេទ|calendar/i.test(el.placeholder + ' ' + el.className + ' ' + labelOf(el)));
      // A read-only box filled from a map ("Pick on map" button next to it, or it shows / asks for "lat, lng").
      const geoLike = !isSel && !isDate && (el.readOnly || el.disabled) && el.matches('input,textarea') && (
        /^\s*-?\d{1,3}\.\d{3,}\s*[,;/ ]\s*-?\d{1,3}\.\d{3,}\s*$/.test(el.placeholder || el.value || '') ||
        /coordinates?|latitude|longitude|\bgps\b|កូអរដោនេ|រយៈទទឹង|រយៈបណ្[តដ]ោយ/i.test(labelOf(el) + ' ' + el.name + ' ' + el.id) ||
        mapButtonNear(el));
      // Empty dependent dropdowns may become editable after the parent is selected.
      const waitingSelect = el.tagName === 'SELECT' && (!nativeOptions(el).length || G.addressLevel(info(el)) >= 0);
      const locked = isSel || isDate ? isDisabled(el) && (!isSel ||
        (scannedModal && G.addressLevel(info(el)) < 0 && !el.closest('[aria-busy="true"]'))) :
        (el.matches(':disabled') && !waitingSelect && !geoLike) || (el.readOnly && !dateLike && !geoLike);
      if (type === 'radio') {
        if (isDisabled(el) || radios.has(el)) continue;
        radioGroup(el).forEach(r => radios.add(r));
      }

      const group = numbers.get(el);
      const groupLabel = group && labelOf(group);
      const label = labelOf(el);
      const useGroupLabel = groupLabel && !el.labels?.length && !el.hasAttribute('aria-label') && !el.hasAttribute('aria-labelledby');
      const f = info(el, useGroupLabel ? groupLabel : label, useGroupLabel ? labelElOf(group) : undefined);
      if (manualField(f.autocomplete, f.hint)) continue;
      if (type === 'radio' || type === 'checkbox') f.type = type;
      if (el.isContentEditable && !el.matches('input,textarea')) { f.tag = 'TEXTAREA'; f.current = el.innerText; }
      f.locked = !!locked;
      if (geoLike) f.geo = true;
      if (dateLike) f.custom = 'date';
      // A date range: one picker with a start box and an end box (Ant Design, Element Plus, Vuetify, many others)
      if (isSel) f.custom = 'select';
      Object.assign(f, fieldState(el, type, f.custom));
      if (f.type === 'range') { f.current = ''; f.filled = false; }   // a slider always shows a value, even untouched
      if (f.locked && !f.filled) continue;
      f.label = clean((f.label || '').replace(/\*/g, ''));   // the * is shown separately
      const kind = group ? 'phone' : dateLike ? G.classify({ ...f, type: 'date' }) : G.classify(isSel ? { ...f, tag: 'INPUT', type: 'text' } : f);
      if (kind === 'phone') {
        const widget = el.closest('.ant-input-group, .el-input-group, .input-group, .p-inputgroup');
        const code = /\+\s?\d{1,3}\b/;
        f.cc = !!group || code.test(f.label) || !!widget && code.test(widget.innerText);
      }
      f.detectedKind = kind;
      const det = detectLang(el, fieldOf(el), f, kind);
      const L = mode === 'mix' || det.sure && det.why !== 'type' ? det.lang : mode;
      let value = '', options = null;
      if (el.tagName === 'SELECT') {
        options = nativeOptions(el).map(o => ({ v: o.value, text: o.text }));
        value = options.length ? G.chooseOption(options, G.classify({ ...f, tag: 'INPUT' }), L, f, P).v : '';
      } else if (type === 'radio') {
        const group = radioGroup(el).filter(r => !isDisabled(r));
        options = group.map(r => ({ v: radioValue(r), text: labelOf(r) || radioValue(r) }));
        const container = el.closest('[role=radiogroup]') || el.closest('fieldset');
        const caption = container?.querySelector('legend') || formFieldCaption(el);
        if (container) f.required ||= isRequired(container, container, caption?.textContent || '', caption) || !!el.closest('[data-timber-registration-type]');
        f.label = clean(caption?.textContent || container?.getAttribute('aria-label')).replace(/\*/g, '').trim() || f.label;
        value = G.chooseOption(options, G.classify({ ...f, type: 'text', tag: 'INPUT' }), L, f, P).v;
      } else if (type === 'checkbox') {
        value = /agree|accept|term|consent|យល់ព្រម/.test(f.hint) || el.required ? 'checked' : G.pick(['checked', '']);
      } else if (isSel) {
        value = G.selectHint(kind, L, P, f);      // preferred option text; '' = pick any option
      } else if (f.current || mode !== 'mix' && !det.sure) {
        value = G.fit(G.value(kind, L, f, P), f);
      }
      const skip = !!f.current;                      // only empty fields are filled; fields with a value are kept as they are
      f.filled = skip;
      const i = els.push(el) - 1;
      if (f.geo) geoFields.add(i);
      out.push({ i, kind: skip ? 'skip' : kind, lang: det.lang, langWhy: det.why, langSure: det.sure, label: f.label || '(no label)', type, value, options, required: f.required, f });
    }
    // What the form is about and which section each field sits under, so generated values fit the field's meaning
    headCache = new Map();
    const topic = formTopic();
    for (const row of out) {
      row.f.section = sectionOf(els[row.i]); row.f.topic = topic;
      // A "name" under an animal / plant list heading is a species, not a person.
      if (row.kind !== 'skip') row.kind = G.contextKind(row.kind, row.f);
    }
    headCache = new Map();                    // free the page elements
    linkAddressFields(out);
    pairLanguages(out);
    P.dob = G.profileBirthDate(P.dob, out);
    // values made by quick fill (shortcut keys) follow the final language too
    // (attachments keep their photo / PDF choice)
    for (const it of out) if (it.kind !== 'skip' && !it.options && it.f.custom !== 'select' && !['checkbox', 'radio', 'file'].includes(it.type) && (mode === 'mix' || it.langSure)) it.value = G.fit(G.value(it.kind, it.lang, it.f, P), it.f);
    const scope = scannedModal ? ['dialog', scannedModal.getAttribute('aria-label') ||
      clean(scannedModal.querySelector('h1,h2,h3,[role="heading"],.modal-title')?.textContent)] : ['page'];
    for (const row of out) {
      const el = els[row.i], x = fieldOf(el);
      const owner = x.form || el.closest('form,[role=form]');
      const formName = owner?.getAttribute('name') || (!portalForm && scanRoot === owner && (owner?.id || owner?.getAttribute('aria-label'))) || '';
      row.fieldKey = JSON.stringify([scope, formName, x.name || '',
        row.label === '(no label)' ? x.id || x.placeholder || '' : row.label, row.type, row.f.custom || '']);
      row.currentOption = row.f.currentOption;
    }
    const gender = G.portraitGender(out, P.g);
    for (const row of out) if (row.type === 'file') row.portraitGender = gender;
    return out;
  }

  /* ---------- Writing values ---------- */
  function fire(el, type, init = {}) {
    const C = /^key/.test(type) ? KeyboardEvent : /^pointer/.test(type) ? PointerEvent : /^(mouse|click)/.test(type) ? MouseEvent : Event;
    el.dispatchEvent(new C(type, { bubbles: true, cancelable: true, composed: true, view: window, ...init }));
  }
  function press(el) {
    const rect = el.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2, clientY = rect.top + rect.height / 2;
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      fire(el, t, { clientX, clientY, button: 0, buttons: t.endsWith('down') ? 1 : 0, pointerType: 'mouse', pointerId: 1, isPrimary: true });
    }
  }

  function setVal(el, v) {
    if (!el.matches('input,textarea,select') && el.isContentEditable) { el.focus({ preventScroll: true }); el.innerText = v; el.dispatchEvent(new InputEvent('input', { bubbles: true, data: v, inputType: 'insertText' })); return; }
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    el.focus?.({ preventScroll: true }); fire(el, 'focus'); fire(el, 'focusin');
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);           // works with React/Vue/Angular
    if (el.tagName !== 'SELECT') el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: v, inputType: 'insertText' }));
    else fire(el, 'input');
    fire(el, 'change'); fire(el, 'blur'); fire(el, 'focusout');
  }

  async function waitFor(fn, ms = 3000, interval = 100) {
    const initial = fn();
    if (initial) return initial;
    const end = Date.now() + ms;
    // Wake on rendered changes. The timer also checks property-only updates,
    // CSS transitions and network operations that leave the DOM untouched.
    let delay = 12;
    let wake, timer;
    const observer = new MutationObserver(() => wake?.());
    observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    try {
      await yieldToPage();
      for (;;) {
        const result = fn();
        if (result) return result;
        const remaining = end - Date.now();
        if (remaining <= 0) return null;
        await new Promise(resolve => {
          wake = resolve;
          timer = setTimeout(resolve, Math.min(delay, remaining));
        });
        clearTimeout(timer);
        wake = null;
        delay = Math.min(delay * 2, interval);
      }
    } finally {
      observer.disconnect();
      clearTimeout(timer);
    }
  }
  /* ---------- Custom dropdowns: works with any library ----------
     1) open it (several ways), 2) find what newly appeared (known option classes, ARIA listbox, or any new popup list),
     3) click the best option, 4) check that the dropdown now shows a value (else use the keyboard). */
  const LOAD_WAIT = 15000;   // address dropdowns: choices load from the server after the parent is picked
  const OPTION_WAIT = 5000;  // other dropdowns: give up sooner so one broken control doesn't stall the fill
  const BAD_OPTION = /^(--|—|-|select|please select|choose|no data|no options|no results|loading\b|fetching\b|please wait\b|searching\b|(?:សូម\s*)?ជ្រើស|គ្មានទិន្នន័យ|កំពុងផ្ទុក|កំពុងទាញយក|កំពុងស្វែងរក|សូមរង់ចាំ)/i;
  const pendingRow = '[aria-busy="true"], [role="status"], [role="progressbar"], [aria-disabled="true"]';
  const usableNativeOption = option => option.value && !option.matches(':disabled') && !option.hidden && !BAD_OPTION.test(clean(option.text));
  function nativeOptions(el) {
    return [...el.options].filter(usableNativeOption);
  }

  const optionKey = o => JSON.stringify([o.value, clean(o.textContent)]);
  function previousAddressOptions(el) {
    if (!el) return new Map();
    // A child can keep the previous parent's options on screen while the next request runs.
    const rows = el.tagName === 'SELECT' ? nativeOptions(el) :
      [el, ...linkedListIds(el).map(id => el.getRootNode().getElementById(id)).filter(Boolean)]
        .flatMap(list => [...list.querySelectorAll(OPTIONS)]);
    return new Map(rows.map(row => [row, optionKey(row)]));
  }

  async function fillNativeSelect(getEl, want, previous) {
    let opened;
    const choice = await waitFor(() => {
      const el = getEl();
      if (!visible(el) || el.matches(':disabled') || el.closest('[aria-busy="true"]')) return null;
      let first;
      for (const option of el.options) {
        if (want && !previous && option.value !== want) continue;
        if (!usableNativeOption(option) || previous && previous.get(option) === optionKey(option)) continue;
        if (!want || option.value === want) return option;
        first ??= option;
      }
      if (previous && first) return first;
      if (el !== opened) { opened = el; el.focus(); press(el); }
      return null;
    }, LOAD_WAIT, 200);
    if (!choice) return false;
    setVal(getEl(), choice.value);
    await yieldToPage(); // Verify after change handlers and their queued render have run.
    return getEl()?.value === choice.value;
  }
  const POPUP = '[role="listbox"], [role="menu"], [data-radix-popper-content-wrapper], [data-headlessui-state], [class*="dropdown" i], [class*="popper" i], [class*="popover" i], [class*="menu" i], [class*="options" i], [class*="listbox" i], [class*="overlay" i], ul';
  const optionText = o => clean((o.querySelector('[data-slot="itemLabel"]') || o).textContent);
  const usable = o => visible(o) && !hasDisabledClass(o) && !o.closest(pendingRow + ', ' + disabledState) &&
    optionText(o).length > 0 && optionText(o).length < 120 && !BAD_OPTION.test(optionText(o));

  // Everything visible right now (to spot what appears after we open a dropdown)
  function visibleSnapshot(box) {
    const set = new WeakSet();
    // Elements hidden with visibility:hidden still take up space (Choices.js keeps its closed list like that):
    // they are not "already on screen", so they count as new when the list opens.
    for (const root of new Set([document, box?.getRootNode() || document])) for (const e of root.querySelectorAll('*'))
      if ((e.offsetWidth || e.offsetHeight) && getComputedStyle(e).visibility !== 'hidden') set.add(e);
    return set;
  }
  // Options that became visible after we opened `box` (stale lists that were already open are ignored)
  function linkedListIds(box) {
    const ids = new Set();
    for (const x of [box, ...box.querySelectorAll('[aria-controls],[aria-owns]')]) {
      const refs = [x.getAttribute('aria-controls'), x.getAttribute('aria-owns')].filter(Boolean).join(' ');
      for (const id of refs.split(/\s+/).filter(Boolean)) ids.add(id);
    }
    return [...ids];
  }
  function newOptions(box, before) {
    const fresh = e => !before.has(e);
    const root = box.getRootNode();
    const matches = selector => root === document ? document.querySelectorAll(selector) :
      [...root.querySelectorAll(selector), ...document.querySelectorAll(selector)];
    const ids = linkedListIds(box);
    if (ids.length) {
      return ids.flatMap(id => {
        const list = root.getElementById(id);
        if (!visible(list) || list.closest(pendingRow)) return [];
        const rows = [...list.querySelectorAll(OPTIONS)];
        // Nuxt UI renders its search input and empty-state message inside this panel too.
        return rows.length || list.matches('[data-slot="content"]') ? rows.filter(usable) : leaves(list);
      });
    }
    const opts = [...matches(OPTIONS)].filter(o => fresh(o) && usable(o));
    if (opts.length) return opts;
    for (const list of matches(POPUP)) {
      if (!fresh(list) || !visible(list) || list.contains(box) || list.querySelector(OPTIONS)) continue;
      const rows = leaves(list);
      if (rows.length) return rows;
    }
    // Unmarked popup panels can still expose a repeated set of sibling rows.
    for (const panel of matches('div, section')) {
      if (!fresh(panel) || !visible(panel) || panel.contains(box) || panel.querySelector(OPTIONS)) continue;
      const rows = [...panel.children];
      if (rows.length > 1 && rows.every(row => row.tagName === rows[0].tagName && usable(row))) return rows;
    }
    return [];
  }
  // Clickable "leaf" rows of a popup list
  function leaves(root) {
    const cand = [...root.querySelectorAll('[role="option"], li, [class*="option" i], [class*="item" i], a, button, div, span')]
      .filter(e => usable(e) && !e.querySelector('[role="option"], li, [class*="option" i], [class*="item" i]') && e.closest('svg') === null);
    // keep the outermost element of each row that holds the same text
    return cand.filter(e => !cand.some(o => o !== e && o.contains(e) && clean(o.textContent) === clean(e.textContent)) || e.matches('[role="option"], li'));
  }
  function shown(box) {
    const value = box.querySelector('[data-slot="value"]');
    if (value) return clean(value.textContent);
    const parts = [];
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      const excluded = parent.closest('label, svg, [role="listbox"], [role="option"], [aria-hidden="true"], ' + POPUP_BUTTON);
      if (excluded && excluded !== box && box.contains(excluded)) continue;
      if (visible(parent)) parts.push(walker.currentNode.nodeValue);
    }
    return clean(parts.join(' ').replace(/[×✕▾▼⌄]/g, ''));
  }

  function selectTrigger(box) {
    return box.querySelector(POPUP_BUTTON) || box.querySelector('.ant-select-selector, .el-select__wrapper, .el-input__wrapper, .vs__dropdown-toggle, .p-dropdown-trigger, .p-select-dropdown, .multiselect__select, .select2-selection, [class*="react-select__control"], [class*="-control"], .v-field, .q-field__control, .n-base-selection, [role="combobox"], button') || box;
  }
  // Open = marked expanded, or a linked LIST is showing. Some libraries (Select2) also link to the box that shows the
  // chosen value; that text is always visible and is not a list, so it must not count as "open".
  const isList = el => el.matches('[role="listbox"], [role="menu"], [role="tree"], [role="grid"], [role="dialog"]') || !!el.querySelector(OPTIONS);
  const listOpen = box => box.matches('[aria-expanded="true"]') || !!box.querySelector('[aria-expanded="true"]') ||
    linkedListIds(box).some(id => { const el = box.getRootNode().getElementById(id); return visible(el) && isList(el); });

  async function readOptions(i) {
    const box = addressFields.has(i) ? addressControl(i) : els[i];
    if (!visible(box) || isDisabled(box)) return [];
    const before = visibleSnapshot(box), trigger = selectTrigger(box), alreadyOpen = listOpen(box);
    if (!alreadyOpen) press(trigger);
    try {
      const rows = await waitFor(() => {
        const opts = newOptions(box, before);
        return opts.length ? opts : null;
      }, LOAD_WAIT, 200);
      return [...new Set((rows || []).map(optionText))].map(text => ({ v: text, text }));
    } finally {
      if (!alreadyOpen) {
        if (trigger.matches(POPUP_BUTTON) && trigger.getAttribute('aria-expanded') === 'true') press(trigger);
        else fire(box.getRootNode().activeElement || trigger, 'keydown', { key: 'Escape', code: 'Escape' });
      }
    }
  }

  async function fillCustomSelect(box, want, previous, exact = false, wait = OPTION_WAIT) {
    if (!await waitFor(() => !isDisabled(box), wait)) return false;
    box.scrollIntoView({ block: 'center' });
    const input = comboInput(box);
    const target = selectTrigger(box);
    const before = shown(box);
    const originalInput = input?.value;
    let query;
    function writeQuery(value) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }));
    }
    const beforePopups = visibleSnapshot(box);
    const key = (k) => { const t = document.activeElement && box.contains(document.activeElement) ? document.activeElement : (input || target);
      fire(t, 'keydown', { key: k, code: k === ' ' ? 'Space' : k }); fire(t, 'keyup', { key: k, code: k === ' ' ? 'Space' : k }); };
    const ready = () => {
      if (!box.isConnected) return [];
      if (box.closest('[aria-busy="true"]')) return null;
      const rows = newOptions(box, beforePopups).filter(o => !previous || previous.get(o) !== optionKey(o));
      return rows.length && (!exact || rows.some(o => optionText(o) === want)) ? rows : null;
    };
    let opts = ready();
    if (!opts && !listOpen(box)) {
      press(target);
      // Reka may restore focus from the previous menu while the next one opens.
      if (target.matches('[data-slot="base"][aria-expanded]')) {
        opts = await waitFor(ready, 120, 40);
        if (!opts && target.getAttribute('aria-expanded') === 'false') press(target);
      }
    }
    if (!opts) opts = await waitFor(ready, wait, 80);
    // Give a slow first click time to finish. Only try alternative openers on a closed control.
    if (!opts && !listOpen(box)) {
      if (input && input !== target) { input.focus(); press(input); }
      if (!listOpen(box)) { (input || target).focus?.(); key('ArrowDown'); }
      opts = await waitFor(ready, listOpen(box) ? wait : 1500, 80);
      if (!opts && !listOpen(box) && (!input || input.readOnly)) {
        key('Enter');
        opts = await waitFor(ready, wait, 80);
      }
    }
    if (!opts && input && !input.readOnly) {
      input.focus();
      query = want || '';
      writeQuery(query);
      opts = await waitFor(ready, wait, 80);
    }
    if (!box.isConnected) return false;
    if (!opts) {
      const fresh = [...document.body.querySelectorAll('*')].filter(e => (e.offsetWidth || e.offsetHeight) && !beforePopups.has(e) && !box.contains(e) && !e.closest('#__autofill_note'));
      const top = fresh.filter(e => !fresh.includes(e.parentElement));
      debug.push({ label: labelOf(box), path: chain(box), html: snip(box), appeared: top.slice(0, 3).map(e => snip(e, 1500)).join(' ‖ ') });
      if (input && query !== undefined && input.value === query) writeQuery(originalInput);
      fire(document.body, 'mousedown'); fire(document.body, 'click'); key('Escape');
      return false;
    }

    const w = clean(want).toLowerCase(), txt = o => optionText(o).toLowerCase();
    const hit = w && (opts.find(o => txt(o) === w) || opts.find(o => txt(o).includes(w) || w.includes(txt(o))));
    const choice = hit || opts[Math.floor(Math.random() * opts.length)];
    const panel = choice.closest('[data-slot="content"], [role="listbox"]');
    const chosenText = txt(choice);
    const hasSelection = () => {
      const display = shown(box).toLowerCase();
      return (display === chosenText && !!box.querySelector('[data-slot="value"]')) ||
        (display !== before.toLowerCase() && display.includes(chosenText)) || clean(input?.value).toLowerCase() === chosenText;
    };
    // Shown value and chosen option contain each other, ignoring spaces (ខេត្តកំពង់ចាម / កំពង់ចាម).
    const squash = t => String(t).toLowerCase().replace(/\s+/g, '');
    const looseMatch = () => { const d = squash(shown(box)), c = squash(chosenText);
      return d.length >= 2 && c.length >= 2 && d !== squash(before) && (d.includes(c) || c.includes(d)); };
    const committed = () => (hasSelection() && (!visible(choice) ||
      choice.getAttribute('aria-selected') === 'true' || query === undefined || input.value !== query)) ||
      // The menu closed and the box now shows a different, non-empty value (for example with a prefix
      // such as ខេត្ត). Don't wait out the timeout; fill() verifies the final value afterwards.
      (!visible(choice) && (!panel || !visible(panel)) && query === undefined && !!shown(box) && shown(box) !== before &&
        looseMatch());
    choice.scrollIntoView({ block: 'nearest' });
    fire(choice, 'mouseover'); fire(choice, 'mouseenter'); fire(choice, 'pointerenter');
    press(choice);
    // Most controls commit on click. Keep a brief grace period only for controls that need a keyboard fallback.
    let accepted = await waitFor(committed, 180, 50);
    if (!accepted && visible(choice) && !hasSelection()) {
      const activeId = (input || target).getAttribute('aria-activedescendant');
      if (activeId && choice.contains(choice.getRootNode().getElementById(activeId))) key('Enter');
      else if (choice.matches('[role="option"][tabindex]')) {
        choice.focus({ preventScroll: true });
        fire(choice, 'keydown', { key: 'Enter', code: 'Enter' });
        fire(choice, 'keyup', { key: 'Enter', code: 'Enter' });
      }
    }
    // Capture acceptance before dismissing the menu. An uncommitted filter can equal the requested text.
    if (!accepted) accepted = await waitFor(committed, wait, 80);
    if (visible(choice) && target.getAttribute('aria-expanded') !== 'false') {
      key('Escape'); fire(document.body, 'mousedown'); fire(document.body, 'click');
    }
    if (panel && target.getAttribute('aria-expanded') === 'false' && visible(panel)) {
      await waitFor(() => !visible(panel), 350, 30);
    }
    await yieldToPage(); // Dependent fields wait for their own fresh options in fillAddress().
    if (accepted && (hasSelection() || (query === undefined && looseMatch()))) return true;
    if (input && query !== undefined && input.value === query) writeQuery(originalInput);
    return false;
  }

  /* ---------- Calendar pop-ups: a general reader that works with most date pickers ----------
     It learns which date each day cell is, which month is showing, and how to move between months,
     from common attributes, labels and header text (English and Khmer), not from one library. */
  const fromKhDigits = t => String(t || '').replace(/[០-៩]/g, d => '០១២៣៤៥៦៧៨៩'.indexOf(d));
  const MONTH_WORDS = [[/^jan|^មករា/, 1], [/^feb|^កុម្ភ/, 2], [/^mar|^មីនា/, 3], [/^apr|^មេសា/, 4], [/^may|^ឧសភា/, 5], [/^jun|^មិថុនា/, 6],
    [/^jul|^កក្កដា/, 7], [/^aug|^សីហា/, 8], [/^sep|^កញ្ញា/, 9], [/^oct|^តុលា/, 10], [/^nov|^វិច្ឆិកា/, 11], [/^dec(?!ade)|^ធ្នូ/, 12]];
  const monthOf = w => { const x = String(w).toLowerCase().replace(/^ខែ/, ''); return (MONTH_WORDS.find(([re]) => re.test(x)) || [, 0])[1]; };
  const words = t => String(t).match(/[A-Za-z\u1780-\u17FF]+/g) || [];
  const pad2 = n => String(n).padStart(2, '0');
  const ymd = (y, m, d) => y + '-' + pad2(m) + '-' + pad2(d);
  const YEAR = /(?:^|\D)(1[89]\d\d|2[01]\d\d)(?!\d)/;
  // A date written in words or numbers: "1994-07-15", "July 15, 1994", "Monday, July 15th, 1994", "15 Jul 1994", Khmer.
  function readDate(text) {
    const t = fromKhDigits(text);
    const iso = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (iso) return ymd(+iso[1], +iso[2], +iso[3]);
    const y = t.match(YEAR); if (!y) return null;
    let mo = 0; for (const w of words(t)) if ((mo = monthOf(w))) break;
    if (!mo) return null;
    const d = t.replace(y[1], ' ').match(/(?:^|\D)(\d{1,2})(?:st|nd|rd|th)?(?!\d)/);
    return d && +d[1] >= 1 && +d[1] <= 31 ? ymd(+y[1], mo, +d[1]) : null;
  }
  // The date asked for, as YYYY-MM-DD (from YYYY-MM-DD, DD-MM-YYYY or MM-DD-YYYY; a value above 12 tells day from month).
  function wantedISO(text, format = '') {
    const t = fromKhDigits(String(text).trim());
    const iso = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    const local = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    const monthFirst = /mm\s*[-/.]\s*dd|ខែ\s*[-/.]\s*ថ្ងៃ/i.test(format);
    const [y, m, d] = iso ? [+iso[1], +iso[2], +iso[3]] : local ? (monthFirst || +local[2] > 12 ? [+local[3], +local[1], +local[2]] : [+local[3], +local[2], +local[1]]) : [];
    if (!y) {
      const named = words(t).some(monthOf) && readDate(t);
      return named ? wantedISO(named) : null;
    }
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? ymd(y, m, d) : null;
  }
  const DATE_ATTRS = ['data-value', 'data-date', 'data-day', 'data-iso', 'data-full-date', 'data-date-value', 'datetime'];
  // Which date a day cell stands for: machine attributes first, then its accessible label.
  function cellDate(c) {
    for (const x of [c, c.parentElement]) {
      if (!x) continue;
      for (const a of DATE_ATTRS) { const v = x.getAttribute(a); const m = v && fromKhDigits(v).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return ymd(+m[1], +m[2], +m[3]); }
      const ts = x.getAttribute('data-timestamp') || x.getAttribute('data-time');
      if (ts && /^\d{9,}$/.test(ts)) { const d = new Date(+ts); return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
      const label = x.getAttribute('aria-label') || x.getAttribute('title');
      const r = label && readDate(label); if (r) return r;
    }
    return null;
  }
  const dayNum = c => { const t = fromKhDigits(clean(c.textContent)); return /^\d{1,2}$/.test(t) ? +t : 0; };
  // Clickable day cells (the innermost element holding just a day number)
  function dayCells(root) {
    const list = [...root.querySelectorAll('[role="gridcell"], td, button, [role="button"], span, div, a, [data-value], [data-date], [data-day], [data-timestamp], ' + DAY_CELLS)]
      .filter(c => dayNum(c) && visible(c) && !c.closest('select, input'));
    return list.filter(c => !list.some(o => o !== c && c.contains(o)));
  }
  const OUTSIDE = /outside|other-?month|adjacent|(?:prev|next)-?month|not-current|offset|blank|^old$|^new$|prevMonthDay|nextMonthDay/i;
  // Plain class names only: utility variants such as "data-[outside-view]:text-muted" (Tailwind, Nuxt UI) are on EVERY day,
  // they only say how a day would look IF it were outside the month.
  const plainClasses = x => (typeof x.className === 'string' ? x.className : '').split(/\s+/).filter(t => t && !/[:\[]/.test(t));
  const inMonth = c => ![c, c.parentElement].some(x => x && (plainClasses(x).some(t => OUTSIDE.test(t)) ||
    x.matches('[data-outside-view], [data-outside-month], [data-outside], .rdp-day_outside, [aria-hidden="true"]')));
  // Which month the calendar is showing, as YYYY-MM
  function shownMonth(root) {
    const counts = {};
    for (const c of dayCells(root)) { if (!inMonth(c)) continue; const d = cellDate(c); if (d) counts[d.slice(0, 7)] = (counts[d.slice(0, 7)] || 0) + 1; }
    // Range pickers show two months side by side: use the first (earliest) full month on screen.
    const full = Object.keys(counts).filter(k => counts[k] >= 20).sort();
    if (full.length) return full[0];
    const best = Object.entries(counts).sort((p, q) => q[1] - p[1])[0];
    if (best && best[1] >= 7) return best[0];
    let sy = 0, sm = 0;
    for (const sel of root.querySelectorAll('select')) {
      const t = fromKhDigits(clean(sel.selectedOptions[0]?.text || ''));
      if (/^\d{4}$/.test(t)) sy = +t; else if (monthOf(t)) sm = monthOf(t);
      else if (sel.options.length === 12 && /^\d{1,2}$/.test(sel.value)) sm = +sel.value + (sel.options[0].value === '0' ? 1 : 0);
    }
    const yin = root.querySelector('input.cur-year, input[class*="year" i]'); if (yin && /^\d{4}$/.test(yin.value)) sy = +yin.value;
    for (const h of root.querySelectorAll('*')) {
      if (h.children.length > 3) continue;
      const t = fromKhDigits(clean(h.textContent)); if (!t || t.length > 40 || /^\d{1,2}$/.test(t)) continue;
      if (!YEAR.test(t) && !words(t).some(monthOf)) continue;
      if (h.closest('select, option') || !visible(h)) continue;
      if (!sm) for (const w of words(t)) if (monthOf(w)) { sm = monthOf(w); break; }
      if (!sy) { const y = t.match(YEAR); if (y) sy = +y[1]; }
      if (sy && sm) break;
    }
    return sy && sm ? sy + '-' + pad2(sm) : null;
  }
  // Previous / next month (or year) control, found by label, title, class or arrow symbol
  function navButton(root, back, year) {
    const usable = b => !dayNum(b) && !b.closest('select, option') && visible(b) && !isDisabled(b);
    // The element to click: the button / link around an icon, or the element itself (e.g. <th class="prev">).
    const clickable = b => b.closest('button, [role="button"], a') || b;
    // 1) Accessible labels and titles: "Previous month", "Next year", "ខែមុន", "ឆ្នាំបន្ទាប់"…
    const labelDir = back ? /prev|previous|back|before|earlier|មុន/i : /next|forward|after|later|បន្ទាប់/i;
    const labelYear = /year|decade|ឆ្នាំ/i;
    const labeled = [...root.querySelectorAll('[aria-label], [title]')].filter(b => {
      const t = (b.getAttribute('aria-label') || '') + ' ' + (b.title || '');
      return labelDir.test(t) && labelYear.test(t) === year && usable(b);
    });
    if (labeled.length) return clickable(labeled[0]);
    // 2) Class names and arrow symbols, strictly: "prev"/"next" as a word part, or chevron/arrow/caret/angle + left/right.
    //    Double chevrons, "super", "fast" or "d-arrow" mean a year step. Bare "left"/"right" (text-left, left-0…) never count.
    const word = back ? '(?:prev|previous)' : 'next', side = back ? 'left' : 'right';
    const clsDir = new RegExp('(?:^|[-_:])' + word + '(?:[-_]|$)|(?:chevrons?|arrows?|caret|angle)s?[-_]?(?:double[-_]?)?' + side, 'i');
    const clsYear = /chevrons|double|d-arrow|super|fast|year/i;
    const symbol = back ? /^(?:«|‹|<|◀|←|⟨|❮)$/ : /^(?:»|›|>|▶|→|⟩|❯)$/;
    const symYear = back ? /^«$/ : /^»$/;
    const found = [...root.querySelectorAll('*')].filter(b => {
      const tokens = (typeof b.className === 'string' ? b.className : (b.getAttribute('class') || '')).split(/\s+/);
      const hit = tokens.find(t => clsDir.test(t));
      const own = clean(b.textContent);
      if (hit) return clsYear.test(hit) === year && usable(b);
      // « » alone usually step a month (e.g. Bootstrap Datepicker) unless ‹ › are also there
      if (own && symbol.test(own)) return (symYear.test(own) && !!root.querySelector('*') && [...root.querySelectorAll('*')].some(o => /^[‹›]$/.test(clean(o.textContent)))) === year && usable(b);
      return false;
    });
    const inner = found.filter(b => !found.some(o => o !== b && b.contains(o)));
    return inner.length ? clickable(inner[0]) : null;
  }
  // Month and year dropdowns inside the calendar (react-datepicker, flatpickr, many others)
  function setMonthYear(root, y, m) {
    let changed = false;
    for (const sel of root.querySelectorAll('select')) {
      const opts = [...sel.options], txt = o => fromKhDigits(clean(o.text));
      if (opts.filter(o => /^\d{4}$/.test(txt(o))).length >= 3) {
        const o = opts.find(o => txt(o) === String(y) || o.value === String(y));
        if (o && sel.value !== o.value) { setVal(sel, o.value); changed = true; }
      } else if (opts.length >= 12 && opts.length <= 13) {
        const o = opts.find(o => monthOf(txt(o)) === m) || (opts.length === 12 && opts[m - 1]);
        if (o && sel.value !== o.value) { setVal(sel, o.value); changed = true; }
      }
    }
    const yin = root.querySelector('input.cur-year, input[class*="year" i]');
    if (yin && yin.value !== String(y)) { setVal(yin, String(y)); changed = true; }
    return changed;
  }
  // The calendar panel that opened: a linked popup, or the smallest new panel holding a month of day cells
  function calendarPanel(trigger, before, wasOpen) {
    const ids = linkedListIds(trigger);
    if (ids.length) return ids.map(id => document.getElementById(id)).find(e => e && visible(e) && dayCells(e).length >= 28);
    const pool = [...document.querySelectorAll('[role="dialog"], [role="grid"], [role="application"], [class*="calendar" i], [class*="picker" i], [class*="popover" i], [class*="popper" i], [class*="dropdown" i], [class*="overlay" i]')]
      .filter(p => (wasOpen || !before.has(p)) && visible(p) && !p.contains(trigger) && dayCells(p).length >= 28);
    const named = pool.filter(p => !pool.some(o => o !== p && o.contains(p)));
    if (named.length === 1) return named[0];   // include the header and month buttons
    // No helpful class names: any newly shown element that holds a month of day cells
    const fresh = [...document.body.querySelectorAll('div, section, table, aside, ul, dialog')]
      .filter(p => !before.has(p) && visible(p) && !p.contains(trigger) && dayCells(p).length >= 28);
    return fresh.filter(p => !fresh.some(o => o !== p && o.contains(p)))[0] || null;
  }
  // Many calendars switch to a list of years when their "Month Year" title is clicked (MUI, Ant Design,
  // Element, Vuetify, Flatpickr-like pickers). Click the title, pick the year (paging decades if needed),
  // then the month if a month list follows. Returns true once the calendar shows days again.
  async function jumpByYearView(root, y, m, cur) {
    const shownYear = cur.slice(0, 4);
    const isTitle = b => visible(b) && !dayNum(b) && !b.closest('select, option') &&
      new RegExp('(^|\\D)' + shownYear + '(\\D|$)').test(fromKhDigits(clean(b.textContent))) && clean(b.textContent).length <= 30;
    const titles = [...root.querySelectorAll('button, [role="button"], [class*="title" i], [class*="header" i] span, [class*="label" i]')].filter(isTitle);
    const title = titles.find(b => b.matches('button, [role="button"]')) || titles[0];
    if (!title) return false;
    const exactYear = e => visible(e) && !e.children.length && fromKhDigits(clean(e.textContent)) === String(y);
    const yearCell = () => {
      const t = [...root.querySelectorAll('button, [role="button"], [role="gridcell"], [role="radio"], [role="option"], td, li, span, div')].find(exactYear);
      return t && (t.closest('button, [role="button"], [role="gridcell"], [role="radio"], [role="option"], td, li') || t);
    };
    press(title);
    let cell = await waitFor(yearCell, 500, 20);
    // A decade view (2020–2029): page back or forward until the year shows.
    for (let page = 0; !cell && page < 8; page++) {
      const years = [...root.querySelectorAll('*')].filter(e => !e.children.length && visible(e) && /^\d{4}$/.test(fromKhDigits(clean(e.textContent)))).map(e => +fromKhDigits(clean(e.textContent)));
      if (years.length < 4) break;
      const back = y < Math.min(...years), nav = navButton(root, back, true) || navButton(root, back, false);
      if (!nav) break;
      press(nav);
      cell = await waitFor(yearCell, 500, 20);
    }
    if (!cell) {                                    // not a year view after all: put the calendar back if it changed
      if (!shownMonth(root)) { press(title); await waitFor(() => shownMonth(root), 500, 20); }
      return false;
    }
    cell.scrollIntoView?.({ block: 'nearest' });
    press(cell);
    // Some pickers show a list of months next; others go straight back to the days.
    const monthCell = () => !shownMonth(root) && [...root.querySelectorAll('button, [role="button"], [role="gridcell"], [role="radio"], td, li, span')]
      .find(e => visible(e) && e.children.length <= 1 && monthOf(fromKhDigits(clean(e.textContent))) === m && clean(e.textContent).length <= 12);
    const after = await waitFor(() => shownMonth(root) || monthCell(), 600, 20);
    if (after && after !== true && typeof after !== 'string') { press(after.closest('button, [role="button"], [role="gridcell"], [role="radio"], td, li') || after); }
    return !!await waitFor(() => shownMonth(root), 600, 20);
  }
  // Open the calendar from `trigger`, go to the month of each date and click that day (one date, or a start and an end).
  // Success only if isDone() confirms it.
  async function pickFromCalendar(trigger, dates, isDone, endTrigger) {
    const wants = [].concat(dates);
    // On failure, note which step failed for "Copy details", then report false.
    const fail = (step, panel) => {
      debug.push({ label: 'Calendar: ' + labelOf(trigger) + ' (wanted ' + wants.join(' → ') + ')', path: chain(trigger), html: snip(trigger, 1200),
                   appeared: step + (panel ? ' | month shown: ' + (shownMonth(panel) || 'unknown') + ' | panel: ' + snip(panel, 2500) : '') });
      return false;
    };
    const before = visibleSnapshot();
    const wasOpen = trigger.getAttribute('aria-expanded') === 'true';
    // Focus first, like a real mouse down. Focusing after the click moves focus
    // out of an already open popover (Reka/Nuxt UI), which closes it again.
    trigger.focus?.({ preventScroll: true });
    if (!wasOpen) press(trigger);
    let root = await waitFor(() => calendarPanel(trigger, before, wasOpen), 2500);
    if (!root) return fail('The calendar did not open, or no month of days was found');
    try {
     const navs = {};
     for (const [k, iso] of wants.entries()) {
      const [y, m, d] = iso.split('-').map(Number), target = y * 12 + m;
      if (setMonthYear(root, y, m)) await waitFor(() => shownMonth(root) === iso.slice(0, 7), 600, 20);
      let deadline = 0;
      // Speed: a birth date is often 20–50 years back. Press the arrow several times at once while the
      // calendar keeps up (batch grows 1 → 4 → 16 → 32); if it lags behind, go back to one press at a time
      // and, for a long way, jump through the calendar's own year view instead.
      let batch = 1, batching = true, jumped = false;
      const monthNo = ym => +ym.slice(0, 4) * 12 + +ym.slice(5, 7);
      for (let guard = 0; guard < 600; guard++) {
        const cur = shownMonth(root);
        if (!cur || cur === iso.slice(0, 7) || dayCells(root).some(c => inMonth(c) && cellDate(c) === iso)) break;
        const delta = target - monthNo(cur);
        if (!deadline) deadline = Date.now() + LOAD_WAIT + Math.abs(delta) * 120;   // more months to go → more time
        if (!batching && !jumped && Math.abs(delta) >= 24) {
          jumped = true;
          if (await jumpByYearView(root, y, m, cur)) continue;
        }
        const find = (back, year) => { const k = back + '' + year, c = navs[k];
          return c && root.contains(c) && visible(c) ? c : (navs[k] = navButton(root, back, year)); };
        const yearNav = Math.abs(delta) >= 12 && find(delta < 0, true);
        const nav = yearNav || find(delta < 0, false), unit = yearNav ? 12 : 1;
        if (!nav) return fail('No previous/next ' + (Math.abs(delta) >= 12 ? 'year/month' : 'month') + ' button found', root);
        if (Date.now() > deadline) return fail('Took too long to reach the month', root);
        const presses = Math.max(1, Math.min(batch, Math.floor(Math.abs(delta) / unit)));
        // The calendar may redraw its arrows after each press: find the live button again every time.
        for (let n = 0; n < presses; n++) { const live = n ? (yearNav ? find(delta < 0, true) : find(delta < 0, false)) : nav; if (!live) break; press(live); }
        let next = await waitFor(() => { const n = shownMonth(root); return n && n !== cur && n; }, 800, 20);
        if (!next) return fail('Clicked ' + snip(nav, 300) + ' but the month did not change', root);
        if (presses > 1) { await nextFrame(); next = shownMonth(root) || next; }   // let the last presses land
        if (Math.abs(target - monthNo(next)) >= Math.abs(delta)) return fail('The month moved the wrong way (' + cur + ' to ' + next + ')', root);
        const moved = Math.abs(monthNo(next) - monthNo(cur));
        if (presses > 1 && moved < presses * unit) { batching = false; batch = 1; }   // the calendar dropped presses
        else if (batching) batch = Math.min(batch === 1 ? 4 : batch * 4, 32);
      }
      const cells = dayCells(root), month = shownMonth(root);
      const cell = cells.find(c => cellDate(c) === iso) ||
        ((!month || month === iso.slice(0, 7)) && cells.find(c => inMonth(c) && dayNum(c) === d && !cellDate(c)));
      if (!cell) return fail(month ? 'Day ' + d + ' not found in ' + month : 'Could not tell which month is shown', root);
      if (cell.closest(disabledState + ', [data-unavailable]')) return fail('The day is disabled in the calendar (outside the allowed dates)', root);
      cell.scrollIntoView?.({ block: 'nearest' });
      press(cell);
      if (k < wants.length - 1) {
        await nextFrame();
        if (!root.isConnected || !visible(root)) {
          // Some ranges close or replace the start panel before accepting the end.
          const next = endTrigger || trigger;
          let panel = calendarPanel(next, before, false);
          if (!panel) {
            const prior = visibleSnapshot();
            if (next.getAttribute('aria-expanded') !== 'true') press(next);
            panel = await waitFor(() => calendarPanel(next, prior, false), 2500);
          }
          if (!panel) return fail('The end-date calendar did not open');
          root = panel;
          trigger = next;
        }
      }
     }
      // Some pickers need an OK / Apply button after choosing the day.
      const okWords = /^(ok|apply|done|select|confirm|choose|set|យល់ព្រម|រួចរាល់|ជ្រើសរើស|បញ្ជាក់)$/i;
      const ok = await waitFor(() => [...root.querySelectorAll(CONFIRM + ', button')].find(b =>
        visible(b) && !isDisabled(b) && (b.matches(CONFIRM) || okWords.test(clean(b.textContent)))) || (isDone() && 'done'), 300, 20);
      if (ok && ok !== 'done') { press(ok); await nextFrame(); }
      if (await waitFor(isDone, 1200, 20)) return true;
      return fail('Clicked the day, but the field shows "' + clean(trigger.textContent || trigger.value || '').slice(0, 60) + '"', root);
    } finally {
      if (root.isConnected && visible(root)) {
        if (trigger.getAttribute('aria-expanded') === 'true') press(trigger);
        else fire(document.activeElement || trigger, 'keydown', { key: 'Escape', code: 'Escape' });
      }
    }
  }

  function sameDate(shownText, iso, format = '') {
    if (!iso) return false;
    if (wantedISO(shownText, format) === iso) return true;
    // Without an explicit date order, a site may display month/day/year.
    return !/dd|mm|ថ្ងៃ|ខែ/i.test(format) && wantedISO(shownText, 'MM/DD/YYYY') === iso;
  }
  const dateShown = (box, input) => (input && input.value) || clean(box.textContent);
  async function typeDate(input, iso) {
    const format = input.type === 'date' ? '' : input.placeholder;
    setVal(input, G.dateText(new Date(iso + 'T12:00:00'), { placeholder: format }));
    fire(input, 'keydown', { key: 'Enter', code: 'Enter' });
    fire(input, 'keyup', { key: 'Enter', code: 'Enter' });
    await nextFrame();
    return input.isConnected && sameDate(input.value, iso, format);
  }

  // A date range in one picker: "start → end" into its two boxes (typed, or picked in the calendar: start day, then end day).
  async function fillDateRange(inputs, parts) {
    if (parts.length !== 2) return false;
    const isos = parts.map(p => wantedISO(p));
    if (isos.some(x => !x) || isos[1] < isos[0]) return false;
    const matches = k => inputs[k].isConnected && sameDate(inputs[k].value, isos[k], inputs[k].placeholder);
    const both = () => matches(0) && matches(1);
    if (both()) return true;
    const pending = [0, 1].filter(k => !matches(k));
    if (pending.length === 2 && inputs.some(i => i.value) && inputs.some(i => !i.value)) return false;
    if (pending.every(k => !inputs[k].readOnly && !inputs[k].disabled)) {
      for (const k of pending) await typeDate(inputs[k], isos[k]);
      if (both()) return true;
    }
    return pickFromCalendar(inputs[pending[0]], pending.map(k => isos[k]), both, inputs[1]);
  }

  async function fillCustomDate(box, text) {
    // "start → end" for a range picker with two boxes
    const parts = String(text).split(/\s*(?:→|–|—|~|\bto\b)\s*/);
    const boxes = dateInputs(box);
    if (boxes.length === 2) return fillDateRange(boxes, parts);
    const iso = wantedISO(text);
    if (!iso || parts.length !== 1) return false;
    if (calendarButton(box)) {                                            // a button that shows the date and opens a calendar
      const shows = () => sameDate(clean(box.textContent), iso);
      return shows() || pickFromCalendar(box, iso, shows);
    }
    const input = box.matches('input') ? box : boxes[0];
    if (input && !input.readOnly) {                                       // 1) type the date like a person
      if (await typeDate(input, iso)) { fire(input, 'keydown', { key: 'Escape', code: 'Escape' }); return true; }
    }
    return pickFromCalendar(input || box, iso, () => sameDate(dateShown(box, input), iso, input?.placeholder));
  }

  /* ---------- On-page notification (Shadow DOM, so the site's CSS can't change it) ---------- */
  const TXT = {
    en: { filling: 'AutoFill is filling…', progress: (a, b) => `Field ${a} of ${b}`, done: n => `Filled ${n} field${n === 1 ? '' : 's'}`,
          some: (n, t) => `Filled ${n} of ${t} fields`, failed: f => `${f} could not be filled. Please check them.`, check: 'Review the form, then submit it yourself.',
          cleared: n => `Cleared ${n} field${n === 1 ? '' : 's'}` },
    kh: { filling: 'AutoFill កំពុងបំពេញ…', progress: (a, b) => `ប្រអប់ទី ${a} នៃ ${b}`, done: n => `បានបំពេញ ${n} ប្រអប់`,
          some: (n, t) => `បានបំពេញ ${n} ក្នុងចំណោម ${t} ប្រអប់`, failed: f => `សូមពិនិត្យប្រអប់ចំនួន ${f} ដែលបំពេញមិនបាន`, check: 'សូមពិនិត្យទម្រង់បែបបទ រួចដាក់ស្នើដោយខ្លួនឯង',
          cleared: n => `បានសម្អាត ${n} ប្រអប់` } };
  let note = null;
  function notify(state, title, sub, pct) {
    if (!note || !note.host.isConnected) {
      const host = document.createElement('div'); host.id = '__autofill_note';
      host.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647';
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML = `<style>
        .c{--tc:#1065e1;font:12px/1.45 "Kantumruy Pro",system-ui,"Segoe UI",sans-serif;display:flex;gap:10px;align-items:flex-start;width:280px;max-width:calc(100vw - 40px);box-sizing:border-box;
           padding:10px 8px 10px 12px;border-radius:10px;background:#fff;color:#0f172a;border:1px solid #e2e8f0;box-shadow:0 4px 16px rgba(15,23,42,.12);
           position:relative;overflow:hidden;animation:in .18s ease-out}
        .c.ok{--tc:#16a34a}.c.warn{--tc:#dc2626}
        .c.out{animation:out .15s ease-in forwards}
        @keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        @keyframes out{to{opacity:0;transform:translateY(4px)}}
        .i{flex:none;width:20px;height:20px;margin-top:1px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--tc)}
        .i svg{width:12px;height:12px}
        .work .i{background:none;box-sizing:border-box;width:16px;height:16px;margin:3px 2px 0;border:2px solid #e2e8f0;border-top-color:var(--tc);animation:spin .7s linear infinite}
        @keyframes spin{to{transform:rotate(360deg)}}
        .b{flex:1;min-width:0}.t{font-weight:600}.s{color:#64748b;font-size:11px;margin-top:2px}.s:empty{display:none}
        .x{flex:none;border:0;background:transparent;color:#94a3b8;font-size:15px;line-height:1;width:22px;height:22px;border-radius:6px;cursor:pointer;padding:0}
        .x:hover{background:#f1f5f9}
        .p{position:absolute;left:0;bottom:0;height:2px;background:var(--tc);transition:width .2s}
        .c:not(.work) .p{display:none}
      </style><div class="c"><div class="i"></div><div class="b"><div class="t"></div><div class="s"></div></div><button class="x" aria-label="Close">×</button><div class="p"></div></div>`;
      document.documentElement.appendChild(host);
      note = { host, card: root.querySelector('.c'), timer: 0 };
      root.querySelector('.x').onclick = () => hideNote(0);
    }
    clearTimeout(note.timer);
    const c = note.card; c.className = 'c ' + state;
    const icon = { ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', warn: '<path d="M12 6v7M12 18h.01"/>' }[state];
    c.querySelector('.i').innerHTML = icon ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${icon}</svg>` : '';
    c.querySelector('.t').textContent = title; c.querySelector('.s').textContent = sub || '';
    c.querySelector('.p').style.width = (pct ?? 100) + '%';
    if (state !== 'work') note.timer = setTimeout(() => hideNote(), state === 'warn' ? 7000 : 4000);
  }
  function hideNote(delay = 0) {
    if (!note) return; const n = note;
    setTimeout(() => { n.card.classList.add('out'); setTimeout(() => n.host.remove(), 200); }, delay);
    note = null;
  }

  function fillOrder(items) {
    const pending = new Map(items.filter(it => els[it.i]).map(it => [it.i, it]));
    const ordered = [];
    function add(i) {
      const it = pending.get(i);
      if (!it) return;
      pending.delete(i);
      add(addressFields.get(i)?.parent);
      if (it.kind !== 'skip') ordered.push(it);
    }
    for (const i of pending.keys()) add(i);
    // A photo button may open a crop dialog over the remaining controls.
    const opensPicker = it => it.type === 'file' && els[it.i].type !== 'file';
    return [...ordered.filter(it => !opensPicker(it)), ...ordered.filter(opensPicker)];
  }

  async function fillAddress(it, failedIds, previous) {
    const field = addressFields.get(it.i);
    for (let p = field.parent; p !== undefined; p = addressFields.get(p).parent) {
      const parent = addressControl(p);
      if (failedIds.has(p) || !parent || !currentOf(parent, 'dropdown', fieldOf(parent), !addressFields.get(p).native)) return false;
    }
    const getEl = () => addressControl(it.i);
    const el = await waitFor(() => {
      const live = getEl();
      return visible(live) && !isDisabled(live) && live;
    }, LOAD_WAIT, 200);
    if (!el) return false;

    const selection = node => field.native ? node.value : currentOf(node, 'dropdown', fieldOf(node), true);
    const before = selection(el);
    const children = [...addressFields].filter(([, child]) => child.parent === it.i);
    const snapshots = children.map(([i]) => [i, previousAddressOptions(addressControl(i))]);
    let ok;
    if (field.native) ok = await fillNativeSelect(getEl, it.value, previous.get(it.i));
    else {
      ok = await fillCustomSelect(el, it.value, previous.get(it.i), it.exact, LOAD_WAIT);
      if (!ok && !el.isConnected) {
        const replacement = await waitFor(getEl, LOAD_WAIT);
        if (replacement) ok = await fillCustomSelect(replacement, it.value, previous.get(it.i), it.exact, LOAD_WAIT);
      }
    }
    if (ok && getEl() && selection(getEl()) !== before) {
      for (const [i, options] of snapshots) previous.set(i, options);
    }
    return ok;
  }

  // quiet: the review window shows its own notice, so don't show the page card too (avoids duplicate alerts).
  // Stop from the AutoFill window: the fill loop checks this before every field, so Stop takes effect at once.
  let stopFill = false, fillRunId = 0, pendingReviewFill = null;
  function finishReviewFill(id) {
    if (pendingReviewFill?.id !== id) return null;
    const { finish } = pendingReviewFill;
    pendingReviewFill = null;
    return finish();
  }
  async function fill(items, ui, quiet = false, creation = null, deferValidation = false) {
    const id = ++fillRunId;
    const controls = els;
    pendingReviewFill = null;
    stopFill = false;
    clearMarks(); debug.length = 0;
    const T = TXT[ui === 'en' ? 'en' : 'kh'];
    const roots = els.map(el => el.closest('form') || scannedModal || document);
    function liveControl(it) {
      const el = els[it.i];
      if (!el) return null;
      if (creation && (!creation.box.isConnected || !visible(creation.box) || location.href !== creation.url)) return null;
      if (el.isConnected) return !creation || belongsToScope(el, creation.box) ? el : null;
      if (addressFields.has(it.i)) return addressControl(it.i);
      // A photo box the site drew again after the upload: follow the new box and its Upload button.
      if (photoCards.has(el)) {
        const card = liveCard(photoCards.get(el));
        const ctl = card?.querySelector('input[type=file]') || card?.querySelector('button,[role=button]');
        if (!ctl) return null;
        photoCards.set(ctl, card); els[it.i] = ctl;
        return ctl;
      }
      const root = creation?.box || roots[it.i];
      if (!root.isConnected || it.f.custom || !el.matches('input,textarea,select')) return null;
      const matches = [...root.querySelectorAll(el.localName)].filter(node => node.type === el.type &&
        !node.disabled && !node.readOnly && visible(node) && !backingField(node) &&
        (el.id ? node.id === el.id : el.name ? node.name === el.name : it.label !== '(no label)' && clean(labelOf(node).replace(/\*/g, '')) === it.label));
      if (matches.length !== 1 || els.includes(matches[0])) return null;
      return els[it.i] = matches[0];
    }
    const stateOf = it => {
      const el = liveControl(it);
      return el ? fieldState(el, it.type || el.type, it.f.custom) : null;
    };
    const todo = [], startShown = new Map();
    const valueKey = state => JSON.stringify([state.current, state.currentOption]);
    for (const it of fillOrder(items)) {
      const el = liveControl(it);
      const state = el && fieldValueState(el, it.type || el.type, it.f.custom);
      if (!it.f.filled && state?.filled) continue;
      todo.push(it);
      if (state?.filled) startShown.set(it.i, valueKey(state));
    }
    // Quick fill runs in every frame; frames with nothing to fill stay silent, so only one card appears.
    const show = !quiet && (todo.length > 0 || window === window.top);
    const say = show ? notify : () => {};
    const failedIds = new Set(), previous = new Map(), confirmedChoices = new Map();
    let step = 0;
    const slow = [];   // fields that took over a second, for the run report
    // Values the SITE fills by itself after a tick or choice (e.g. "use my account details" loads
    // gender, nationality, photo from its server). Those are kept as they are, never overwritten.
    const siteKept = new Set();
    let siteGender = null;
    const isGender = it => it.kind === 'gender' || it.f?.detectedKind === 'gender' || /(?:^|\s)(?:ភេទ|gender|sex)(?:\s|\*|$)/i.test(it.label || '');
    function siteValue(it, el) {
      if (!el) return null;
      const state = fieldValueState(el, it.type || el.type, it.f.custom);
      return state.filled && valueKey(state) !== startShown.get(it.i) ? state : null;
    }
    say('work', T.filling, T.progress(0, todo.length), 0);
    for (const [index, it] of todo.entries()) {
      if (stopFill) break;
      const el = liveControl(it); let ok = true;
      const supplied = siteValue(it, el);
      if (supplied) {
        siteKept.add(it.i);
        if (isGender(it)) siteGender = G.genderOf(supplied.current) ?? siteGender;
        step++;
        continue;
      }
      const started = performance.now();
      step++; say('work', T.filling, T.progress(step, todo.length), Math.round(step / todo.length * 100));
      try {
        if (addressFields.has(it.i)) ok = await fillAddress(it, failedIds, previous);
        else if (!el) ok = false;
        else if (it.f?.custom === 'select') ok = await fillCustomSelect(el, it.value, undefined, it.exact);
        else if (it.f?.custom === 'date') ok = await fillCustomDate(el, it.value);
        else if (it.type === 'file') {
          if (it.value === 'image') {
            const gender = todo.slice(index + 1).find(isGender);
            const current = gender && siteValue(gender, liveControl(gender));
            if (current) siteGender = G.genderOf(current.current) ?? siteGender;
          }
          ok = await fillFile(el, it.value, it.file, it.value === 'image' && siteGender !== null ? siteGender : it.portraitGender, it.f.filled);
        }
        else if (it.type === 'checkbox') {
          const flip = !!it.value !== checked(el);
          if (flip) el.click();
          ok = !!await waitFor(() => checked(el) === !!it.value, 500);
          if (flip) await settlePage();
        } else if (it.type === 'radio') {
          const r = radioGroup(el).find(x => radioValue(x) === it.value && !isDisabled(x));
          const flip = !!r && !checked(r);
          if (flip) r.click();
          ok = !!r && !!await waitFor(() => checked(r), 500);
          if (flip) await settlePage();
        } else if (geoFields.has(it.i) && mapButtonOf(el) && (el.disabled || el.readOnly)) {
          ok = await fillMapPoint(el, it.value) || (!el.disabled && (setVal(el, it.value), true));
        } else if (el.tagName === 'SELECT') { ok = await fillNativeSelect(() => el, it.value); if (pageLoading()) await settlePage(); }
        else {
          setVal(el, it.value);
          // Some frameworks rebuild the form model on each edit. Let them apply the change
          // before the next field is written, then check what the box now shows.
          await Promise.resolve();
        }
      } catch (e) { ok = false; }
      const took = performance.now() - started;
      if (took > 1000) slow.push(it.label + ' ' + (took / 1000).toFixed(1) + ' s');
      if (!ok) failedIds.add(it.i);
      else if (it.f.custom || el?.tagName === 'SELECT' || addressFields.has(it.i)) {
        const selected = stateOf(it);
        if (selected?.filled) confirmedChoices.set(it.i, selected.currentOption ?? selected.current);
      }
    }
    // Keep the same validation delay. The open review window can time it without background-tab throttling.
    const delay = todo.length ? 60 : 0;
    if (deferValidation) {
      if (id !== fillRunId) return null;
      pendingReviewFill = { id, finish: validate };
      return { id, delay };
    }
    if (delay) await sleep(delay);
    return validate();

    async function validate() {
      if (deferValidation && (id !== fillRunId || els !== controls)) return null;
      const collectStates = () => withFieldReads(() => items.map(stateOf));
      let states = collectStates();
      // A field that shows its value but is still marked invalid: many sites (Nuxt UI, VeeValidate, Formik…) re-check a
      // field a moment later or when it loses focus. Ask it to re-check, and wait up to 1 s before calling it failed.
      const pending = todo.filter(it => !failedIds.has(it.i) && states[it.i]?.filled && states[it.i]?.invalid);
      if (pending.length) {
        for (const it of pending) { const c = liveControl(it); const x = c && fieldOf(c); if (x) { fire(x, 'blur'); fire(x, 'focusout'); } }
        await waitFor(() => pending.every(it => !stateOf(it)?.invalid), 1000, 50);
        states = collectStates();
      }
      const normalized = text => String(text).toLowerCase().replace(/[\s\-().\/,_+]/g, '');
      for (const it of todo) {
        const el = els[it.i], state = states[it.i];
        // A controlled choice can finish after its short click timeout while the
        // remaining fields are being filled. Its final selection is authoritative.
        if (state && !state.invalid && (it.type === 'checkbox' && state.filled === !!it.value ||
            it.type === 'radio' && state.currentOption === it.value)) failedIds.delete(it.i);
        if (siteKept.has(it.i)) continue;   // the site's own value
        let ok = !!state && !state.invalid && !failedIds.has(it.i);
        if (ok && confirmedChoices.has(it.i)) ok = confirmedChoices.get(it.i) === (state.currentOption ?? state.current);
        if (ok && !it.f.custom && !addressFields.has(it.i)) {
          if (geoFields.has(it.i)) ok = state.filled;
          else if (it.type === 'checkbox') ok = state.filled === !!it.value;
          else if (it.type === 'radio') ok = state.currentOption === it.value;
          else if (it.type === 'file' || el.tagName === 'SELECT') ok = state.filled;
          else if (it.type === 'number' && state.current && it.value !== '') ok = Number(state.current) === Number(it.value);
          else ok = state.current === String(it.value) || (!!state.current && normalized(state.current) === normalized(it.value));
        } else if (ok) ok = state.filled;
        if (!ok) { failedIds.add(it.i); markFailed(shownEl(it.i)); }
      }
      const failed = todo.filter(it => failedIds.has(it.i)).map(it => it.label);
      const n = todo.length - failed.length;
      if (failed.length) say('warn', T.some(n, todo.length), T.failed(failed.length));
      else say('ok', T.done(n), T.check);
      return { n, total: todo.length, filledIds: todo.filter(it => !failedIds.has(it.i)).map(it => it.i),
        states: quiet ? states : undefined, failed: failed.length, failedIds: [...failedIds], failedLabels: failed.slice(0, 5), slow, siteKept: [...siteKept], debug: debug.length };
    }
  }

  const clearButton = '.ant-select-clear, .el-select__clear, .vs__clear, .p-dropdown-clear-icon, .ant-picker-clear, .el-input__clear';
  // Styled checkboxes / switches made from buttons (Reka, Radix, Headless UI…)
  const toggleOn = '[role="checkbox"][aria-checked="true"], [role="switch"][aria-checked="true"]';
  const clearControls = clearButton + ', ' + toggleOn + ', input, textarea, select,' + editable;
  // A read-only box that a picker fills (date, map point) can still be emptied.
  const pickerBox = el => el.readOnly && el.matches('input') && (!!el.closest(CUSTOM_DATE) || mapButtonNear(el) ||
    /date|calendar|ថ្ងៃ|កាលបរិច្ឆេទ/i.test(el.placeholder + ' ' + el.className + ' ' + labelOf(el)) ||
    /^\s*-?\d{1,3}\.\d{3,}\s*[,;/ ]\s*-?\d{1,3}\.\d{3,}\s*$/.test(el.value));
  function canEmpty(el, prefixes) {
    if (prefixes.some(prefix => prefix.contains(el))) return false;
    if (!visible(el) || inside(el, '[inert],[aria-hidden=true],[aria-disabled=true]') || el.matches(':disabled') || (el.readOnly && !pickerBox(el)) || backingField(el)) return false;
    if (el.matches(toggleOn)) return !isDisabled(el);
    if (el.matches(clearButton)) {
      const box = el.closest(CUSTOM_SELECT + ', ' + CUSTOM_DATE + ', .el-input');
      return !!box && !isDisabled(box) && (currentOf(box, '', fieldOf(box), box.matches(CUSTOM_SELECT)) ||
        [...box.querySelectorAll('input:not([type=hidden])')].some(i => i.value));
    }
    if (el.isContentEditable) return !!el.innerText.trim();
    if (el.matches('select')) return [...el.selectedOptions].some(o => o.value && !BAD_OPTION.test(clean(o.text)));
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked;
    return !SKIP.includes(el.type) && !['file', 'image', 'range', 'color'].includes(el.type) && !!el.value;
  }
  let clearScope;
  function hasClearable(prepare = false) {
    const root = openModal(false) || portalWizard()?.form || preferredForm() || document;
    if (prepare) clearScope = root;
    const { prefixes } = phoneParts(root);
    return scopedElements(root, clearControls).some(el => canEmpty(el, prefixes));
  }
  async function clear(ui, quiet = false, prepared = false) {
    const root = openModal(false) || portalWizard()?.form || preferredForm() || document;
    if (prepared && root !== clearScope) return 0;
    creation = null;
    clearScope = null;
    clearMarks(); let n = 0;
    const { prefixes } = phoneParts(root);
    for (const el of [...scopedElements(root, clearButton), ...scopedElements(root, toggleOn), ...scopedElements(root, 'input, textarea, select,' + editable)]) {
      if (!canEmpty(el, prefixes)) continue;
      if (el.matches(toggleOn)) {
        press(el);
        await waitFor(() => el.getAttribute('aria-checked') !== 'true', 300);
        if (pageLoading()) await settlePage();
      } else if (el.matches(clearButton)) {
        press(el);
        await Promise.resolve();
      } else if (el.type === 'checkbox' || el.type === 'radio') {
        el.checked = false; fire(el, 'input'); fire(el, 'change');
      } else {
        const placeholder = el.tagName === 'SELECT' && !el.multiple && [...el.options].find(o => !o.value || BAD_OPTION.test(clean(o.text)));
        setVal(el, placeholder ? placeholder.value : '');
      }
      if (!canEmpty(el, prefixes)) n++;
    }
    if (!quiet && n) notify('ok', TXT[ui === 'en' ? 'en' : 'kh'].cleared(n), '');
    // Styled dropdowns without a clear (×) button can't be emptied from outside: say how many still show a value.
    const left = scopedElements(root, CUSTOM_SELECT).filter(box => visible(box) && !isDisabled(box) &&
      !box.querySelector(clearButton) && !!currentOf(box, '', fieldOf(box), true)).length;
    return quiet ? { n, left } : n;
  }

  // Is the scan from before still valid? (same fields, still on the page)
  function flash(i) {
    const el = shownEl(i); if (!el || !el.isConnected) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (!el.__khFlash) el.__khFlashStyle = [el.style.boxShadow, el.style.transition];
    el.style.transition = 'box-shadow .2s'; el.style.boxShadow = '0 0 0 3px #1065e1, 0 0 0 7px rgba(16,101,225,.25)';
    clearTimeout(el.__khFlash); el.__khFlash = setTimeout(() => {
      [el.style.boxShadow, el.style.transition] = el.__khFlashStyle;
      delete el.__khFlashStyle; delete el.__khFlash;
    }, 1200);
  }

  // Details about dropdowns that could not be filled, for troubleshooting
  const debug = [];
  const snip = (e, n = 2500) => (e ? e.outerHTML.replace(/\s+/g, ' ') : '').slice(0, n);
  const chain = e => { const out = []; for (let x = e; x && x !== document.body && out.length < 6; x = x.parentElement) out.push(x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (x.className && typeof x.className === 'string' ? '.' + x.className.trim().split(/\s+/).join('.') : '')); return out.join(' < '); };
  function debugReport() {
    const libs = [...new Set([...document.querySelectorAll('[class]')].flatMap(e => (typeof e.className === 'string' ? e.className : '').split(/\s+/))
      .map(c => (c.match(/^(ant|el|p|vs|v|q|n|mud|mat|Mui|chakra|headlessui|radix|reka|multiselect|choices|select2|ts|tom|ng|mdc|k|dx|e)[-_]/) || [])[1]).filter(Boolean))];
    // Multi-step forms: what AutoFill sees as the step bar (helps when a site's steps are not recognised)
    const step = stepInfo(), trace = []; if (!step) customStepBar(trace);
    const stepLine = 'Step bar: ' + (step ? `step ${step.current} of ${step.total} "${step.label}"` : 'not found | why: ' + (trace.join(' ; ') || 'no step-like row')) +
      ' | candidates: ' + [...document.querySelectorAll('div, ol, ul, nav, section')].filter(r => r.childElementCount >= 3 && r.childElementCount <= 15 && visible(r) &&
        [...r.children].filter(c => visible(c) && clean(c.innerText).length >= 2 && clean(c.innerText).length <= 60).length >= 3)
        .slice(0, 3).map(r => snip(r, 400)).join(' ‖ ');
    const nav = wizardState();
    const navigation = `Navigation: next matches=${nav.nextCount}, next disabled=${nav.nextDisabled}, busy=${nav.pending}, final action=${nav.finalAction}, review=${nav.review}, dialog=${nav.modal}, verification/consent=${nav.manual}, invalid fields=${nav.invalidNames.join(' · ') || 'none'}` + (pauseWhy ? `, last Next pause: ${pauseWhy}` : '');
    return ['AutoFill ' + version + ' · dropdown report', 'Page: ' + location.origin + location.pathname, stepLine, navigation, 'UI class prefixes: ' + (libs.join(', ') || 'none'),
      'Frameworks: ' + ['__VUE__', '__NUXT__', 'React', '__REACT_DEVTOOLS_GLOBAL_HOOK__', 'ng', 'jQuery'].filter(k => k in window).join(', '),
      ...debug.map((d, k) => `\n#${k + 1} ${d.label}\nPath: ${d.path}\nField HTML: ${d.html}\nAppeared after click: ${d.appeared || '(nothing appeared)'}`)].join('\n');
  }

  /* ---------- Multi-step forms: which step is on screen ---------- */
  // Reads the site's step indicator (Ant Design, Element, PrimeVue, Vuetify, Quasar, Naive UI, MUI, Angular Material,
  // Bootstrap-style lists) or text like "Step 2 of 3" / "ជំហានទី ២ នៃ ៣". Returns { current, total, label } or null.
  const STEP_ITEM = ['.ant-steps-item', '.el-step', '.p-steps-item', '.p-stepper-header', '.v-stepper-item', '.v-stepper__step', '.q-stepper__tab',
    '.n-step', '.MuiStep-root', '.mat-step-header', '.step-item', '.stepper-item', '.wizard-step', '.steps > li', '.stepper > li', '.progressbar > li',
    '[class*="step-indicator" i] > *', '[role="tablist"][aria-label*="step" i] > [role="tab"]',
    '[data-step]', '[data-step-item]', '.bs-stepper-header > .step', '.usa-step-indicator__segment', '.p-step'].join(',');
  const STEP_CURRENT = '[aria-current="step"], [aria-selected="true"], .active, .is-active, .current, .is-current, .ant-steps-item-process, ' +
    '.is-process, .p-highlight, .v-stepper-item--selected, .q-stepper__tab--active, .n-step--process-status, .Mui-active, .mat-step-header[aria-selected="true"]';
  function preferredForm() {
    const forms = [...document.querySelectorAll('form,[role=form]')].filter(visible);
    if (forms.length < 2) return null;
    const focused = document.activeElement?.form || document.activeElement?.closest('form,[role=form]');
    if (forms.includes(focused)) return focused;
    const primary = forms.filter(form => form.closest('main,[role=main]') && !form.closest('aside,footer,nav,[role=search]'));
    return primary.length === 1 ? primary[0] : null;
  }
  function belongsToScope(el, scope) {
    if (scope.getRootNode() !== el.getRootNode()) return hostChain(el).some(host => scope.contains(host));
    // A form can hold a nested form (MAFF: the step bar's form wraps the fields' form), so a field
    // whose own form sits inside the scope belongs to it too. Fields linked in from outside via form="…" also count.
    return scope.tagName === 'FORM' && el.form ? el.form === scope || scope.contains(el.form) : scope.contains(el);
  }
  function scopedElements(scope, selector) {
    const candidates = deepAll(selector, scope);
    if (scope.tagName !== 'FORM') return candidates;
    const inside = candidates.filter(el => belongsToScope(el, scope));
    const outside = [...scope.elements].filter(el => !scope.contains(el) && el.matches(selector));
    return inside.concat(outside);
  }
  function manualField(autocomplete, hint) {
    return /(?:^|\s)(?:one-time-code|cc-[\w-]+)(?:\s|$)/i.test(autocomplete) ||
      /\b(?:otp|captcha|cvv|cvc|verification code|one[ -]time (?:code|password)|(?:credit|debit) card number|card number)\b|លេខកូដផ្ទៀងផ្ទាត់/i.test(hint);
  }
  // The portal hides the captions on narrow screens. Its current pill keeps the
  // primary background class even when completed steps have matching icon colours.
  function portalWizard() {
    const headers = [...document.querySelectorAll('form > header.sticky-stepper')].filter(visible);
    if (headers.length !== 1) return null;
    const header = headers[0], pills = [...(header.firstElementChild?.children || [])];
    if (pills.length < 2 || !pills.every(el => el.matches('.rounded-full') && el.querySelector('p'))) return null;
    const active = pills.filter(el => el.matches('.bg-primary-500.text-white'));
    if (active.length !== 1) return null;
    return { form: header.parentElement, step: { current: pills.indexOf(active[0]) + 1, total: pills.length, label: clean(active[0].querySelector('p').textContent) } };
  }
  function stepLabel(item) {
    return clean(item.getAttribute('aria-label') || item.innerText || item.textContent)
      .replace(/^[\d០-៩]+\s*[.)]?\s*/, '').slice(0, 60);
  }
  function stepCount(text) {
    const m = fromKhDigits(text || '').match(/(?:\b(?:step|stage|page)|(?:ជំហាន|ដំណាក់កាល|ទំព័រ)(?:ទី)?)\s*(\d{1,2})\s*(?:of|\/|នៃ|ក្នុងចំណោម)\s*(\d{1,2})(?!\d)/i);
    return m && +m[1] > 0 && +m[2] > 1 && +m[1] <= +m[2] ? { current: +m[1], total: +m[2], label: '' } : null;
  }
  function stepInfo(shell = portalWizard(), modal = openModal(false)) {
    if (shell && !modal) return shell.step;
    const form = preferredForm();
    const scope = modal || form?.closest('main,[role=main]') || form || document;
    const candidates = selector => deepAll(selector, scope).filter(el => visible(el) && !inside(el, '[aria-hidden=true],[inert]'));
    const markers = candidates('[aria-current="step"]');
    if (markers.length === 1) {
      const marker = markers[0];
      const item = marker.closest('li,[role=listitem]') || marker;
      // Compact steppers sometimes mount only the active item and its immediate neighbours.
      const position = [item, marker].find(el => el.hasAttribute('aria-posinset') && el.hasAttribute('aria-setsize'));
      if (position) {
        const current = Number(position.getAttribute('aria-posinset')), total = Number(position.getAttribute('aria-setsize'));
        if (Number.isInteger(current) && Number.isInteger(total) && current >= 1 && current <= total && total > 1)
          return { current, total, label: stepLabel(item) };
      }
      const siblings = [...(item.parentNode.children || [])].filter(el => el.tagName === item.tagName &&
        el.getAttribute('role') === item.getAttribute('role') && visible(el) && !el.matches('[aria-hidden=true],[inert]') &&
        (el === item || stepLabel(el) || /^\d+$/.test(fromKhDigits(clean(el.textContent)))));
      if (siblings.length > 1) return { current: siblings.indexOf(item) + 1, total: siblings.length, label: stepLabel(item) };
    }
    const items = candidates(STEP_ITEM).filter(e => !e.querySelector('input, select, textarea') && clean(e.textContent).length < 80);
    const groups = new Map();
    for (const e of items) {
      if (!groups.has(e.parentNode)) groups.set(e.parentNode, []);
      groups.get(e.parentNode).push(e);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      // Exact markers first (aria-current, "process" classes). Many wizards also keep .active on the steps already
      // done, so for the loose markers the LAST marked item is the step on screen.
      const STRONG = '[aria-current="step"],[aria-selected="true"],[data-state="active"],[data-current="true"],[data-active="true"],.usa-step-indicator__segment--current,.ant-steps-item-process,.is-process,.n-step--process-status,.Mui-active,.v-stepper-item--selected,.q-stepper__tab--active';
      let k = list.findIndex(e => e.matches(STRONG) || !!e.querySelector(STRONG));
      const last = f => { for (let j = list.length - 1; j >= 0; j--) if (f(list[j])) return j; return -1; };
      if (k < 0) k = last(e => e.matches(STEP_CURRENT) && !plainClasses(e).some(c => /done|complete|finish|success/i.test(c)));
      if (k < 0) k = last(e => e.matches(STEP_CURRENT));
      if (k < 0) k = last(e => plainClasses(e).some(c => /(?<!in)(active|current|process)/i.test(c)));
      if (k >= 0) return { current: k + 1, total: list.length, label: stepLabel(list[k]) };
    }
    for (const el of candidates('progress,[role=progressbar],[aria-label*="step" i],[aria-label*="ជំហាន"],h1,h2,h3,[role=heading],[role=status],legend')) {
      const name = clean(el.getAttribute('aria-label') || el.labels?.[0]?.textContent ||
        (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(id => el.getRootNode().getElementById(id)?.textContent).join(' '));
      const count = stepCount(el.getAttribute('aria-valuetext')) || stepCount(name) || stepCount(clean(el.innerText));
      if (count) return count;
      if (el.matches('progress,[role=progressbar]') && /\bsteps?\b|ជំហាន/i.test(name)) {
        const current = Number(el.getAttribute('aria-valuenow') ?? el.getAttribute('value'));
        const total = Number(el.getAttribute('aria-valuemax') ?? el.getAttribute('max'));
        if (Number.isInteger(current) && Number.isInteger(total) && current >= 1 && current <= total && total > 1 && total < 100)
          return { current, total, label: '' };
      }
    }
    // Some sites render the step counter as ordinary text with no heading or ARIA role.
    const lines = ((scope.body || scope).innerText || '').split('\n');
    for (const line of lines) {
      if (line.length > 90 || !/^\s*(?:step\b|stage\b|ជំហាន|ដំណាក់កាល)/i.test(line)) continue;
      const count = stepCount(line);
      if (count) return count;
    }
    return customStepBar(null, scope);
  }
  // Custom step bars (no standard classes, e.g. Tailwind cards): a row of 3–8 short items side by side,
  // above the form, where exactly one looks different (the highlighted step). Menus, headers, side bars and
  // page links are ignored, because their highlighted item is the current PAGE, not a step.
  let knownBar = null;                  // the step bar found on an earlier step (steps without fields, e.g. uploads or review, keep it)
  function customStepBar(trace, scope = document) {
    // Header, side bar, footer and menus hold PAGE navigation (their highlighted item is the current page, not a step).
    const NAV = 'header, footer, aside, [role="banner"], [role="menu"], [role="menubar"], nav:not([aria-label*="step" i]):not([class*="step" i]), [role="navigation"]:not([aria-label*="step" i])';
    // The form's first field (not a search box in the header or side bar)
    // Tops of the form's visible fields. A step bar needs fields BELOW it (a sidebar or header field higher up
    // the page must not make a real step bar look like it is under the form).
    // Counts anything you act on: fields, upload boxes (their file input is often hidden), custom checkboxes and buttons
    // (Back / Next / Upload), so steps without text fields (attachments, review) still have something below the bar.
    const readFieldTops = () => [...scope.querySelectorAll('input:not([type=hidden]), select, textarea, button, [role="button"], [role="checkbox"], [role="radio"],' + editable)]
      .map(e => e.type === 'file' && !visible(e) ? (uploadHost(e) || e.parentElement) : e)
      .filter(e => e && visible(e) && !e.closest(NAV)).map(e => e.getBoundingClientRect().top);
    // How strongly an element and the parts inside it are coloured (the highlighted step is the most coloured one)
    // Any CSS colour (rgb, oklch, lab, color(), hex…) → [r, g, b, a] via a 1×1 canvas (Tailwind v4 writes oklch)
    let fieldTops, fieldRects, ctx;
    const rgbCache = new Map();
    const toRGB = c => { if (rgbCache.has(c)) return rgbCache.get(c); let v = null;
      try { ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; v = [d[0], d[1], d[2], d[3] / 255]; } catch {}
      rgbCache.set(c, v); return v; };
    const paint = c => { if (!c || c === 'transparent') return 0; const x = toRGB(c); if (!x || x[3] < 0.4) return 0;
      const v = x.slice(0, 3); return Math.max(...v) - Math.min(...v) + (Math.max(...v) < 90 ? 60 : 0); };   // saturated or dark backgrounds
    const look = e => { const parts = []; let score = 0;
      // background colour AND gradient colours (a green pill is often a linear-gradient, not a background-color)
      const walk = (n, d) => { const s = getComputedStyle(n), grad = s.backgroundImage !== 'none' ? (s.backgroundImage.match(/(?:rgba?|oklch|oklab|lab|lch|hsla?|color)\([^)]*\)/g) || []) : [];
        parts.push(s.backgroundColor + '/' + grad.join(',') + '/' + s.color + '/' + s.fontWeight);
        score = Math.max(score, paint(s.backgroundColor), ...grad.map(paint));
        if (d < 3) for (const c of n.children) walk(c, d + 1); };
      walk(e, 0); return { sig: parts.join('|'), score }; };
    const CUR = STEP_CURRENT + ', [data-state="active"], [data-active="true"], [data-current="true"], [aria-current="page"], [aria-current="true"]';
    let best = null;
    const why = (row, r) => { if (trace && trace.length < 6) trace.push(r + ' ← ' + (row.className && typeof row.className === 'string' ? row.className.slice(0, 60) : row.tagName)); };
    const rows = [...scope.querySelectorAll('div, ol, ul, nav, section')];
    if (knownBar?.isConnected && scope.contains(knownBar) && visible(knownBar)) rows.unshift(knownBar);
    for (const row of rows) {
      const known = row === knownBar;
      if (row.childElementCount < 2 || row.childElementCount > 15 || !visible(row)) continue;
      // A <header> that is a page section's title area (e.g. a step bar above the form) is fine; a header made of
      // links (the site menu) or a real nav/menu/side bar/footer is page navigation, not steps.
      const navBox = row.closest(NAV);
      if (navBox && !(navBox.tagName === 'HEADER' && !navBox.matches('[role="banner"]') && !row.querySelector('a[href]') && !row.closest('nav, aside, footer, [role="menu"], [role="menubar"], [role="navigation"]'))) {
        if (row.querySelector('.rounded-full, [class*=step i]')) why(row, 'inside menu/header: ' + navBox.tagName); continue; }
      // the step items: visible children with a short text; tiny decorative pieces (lines, arrows) are skipped
      const kids = [...row.children].filter(c => visible(c) && clean(c.innerText || c.textContent).length >= 2);
      if (kids.length < 2 || kids.length > 8) continue;
      if (row.closest('[role=tablist],[role=radiogroup],[role=listbox]') || kids.some(k => k.matches('input,select,textarea,[role=radio],[role=option]'))) continue;
      // Only 2 items: accept only a row that clearly is a step bar (numbered items, or 'step' in its classes / text),
      // so a pair of tabs or Back / Next buttons is not taken for steps
      if ((kids.length === 2 || row.querySelector('button,a[href],[role=button],[role=tab]')) &&
          !(kids.every(k => /^\s*[\d\u17E0-\u17E9]{1,2}\s*[.)]?(\s|$)|\bstep\b|ជំហាន/i.test(k.innerText || k.textContent)) ||
          /step|wizard/i.test([row, ...kids].map(e => e.className + ' ' + (e.getAttribute('aria-label') || '')).join(' ')))) continue;
      const looksLikeSteps = kids.filter(k => /rounded|step/i.test(typeof k.className === 'string' ? k.className : '')).length >= 3;
      const texts = kids.map(k => clean(k.innerText || k.textContent));
      if (texts.some(t => t.length > 60) || kids.some(k => k.querySelector('input, select, textarea'))) { if (looksLikeSteps) why(row, 'long text or fields inside'); continue; }
      const boxes = kids.map(k => k.getBoundingClientRect());
      if (Math.max(...boxes.map(b => b.top)) - Math.min(...boxes.map(b => b.top)) > 12) { if (looksLikeSteps) why(row, 'not one row'); continue; }   // one horizontal row
      const rowBottom = Math.max(...boxes.map(b => b.bottom)), rowLeft = Math.min(...boxes.map(b => b.left)), rowRight = Math.max(...boxes.map(b => b.right));
      if (!known && !(fieldTops ??= readFieldTops()).some(t => t >= rowBottom - 2)) { if (looksLikeSteps) why(row, 'no fields below (fields: ' + fieldTops.length + ')'); continue; }
      // ...and the fields right under it start below it (the row is not in the middle of the form)
      if (!known) {
        fieldRects ??= [...document.querySelectorAll('input:not([type=hidden]), select, textarea')]
          .filter(e => visible(e) && !e.closest(NAV)).map(e => e.getBoundingClientRect());
        const rowTop = Math.min(...boxes.map(b => b.top));
        if (fieldRects.some(r => r.top < rowBottom - 2 && r.bottom > rowTop && r.right > rowLeft && r.left < rowRight)) {
          if (looksLikeSteps) why(row, 'a field overlaps the row');
          continue;
        }
      }
      // the current step: marked by ARIA / class / data-state, or the most strongly coloured item that differs from the rest
      let k = kids.findIndex(e => e.matches(CUR) || !!e.querySelector('[aria-current="step"], [data-state="active"]'));
      if (k < 0) {
        const L = kids.map(look), common = L.map(x => L.filter(y => y.sig === x.sig).length);
        const odd = L.map((x, i) => i).filter(i => common[i] === 1);      // items that look unlike any other
        const strongest = odd.sort((a, b) => L[b].score - L[a].score)[0];
        const others = L.filter((x, i) => i !== strongest).map(x => x.score);
        if (strongest !== undefined && L[strongest].score > Math.max(...others) + 20) k = strongest;
        // No item looks unique (icons/arrows differ per item): take the one clearly more coloured than all others
        if (k < 0) {
          const byScore = L.map((x, i) => i).sort((a, b) => L[b].score - L[a].score);
          if (L[byScore[0]].score >= 60 && L[byScore[0]].score > L[byScore[1]].score + 40) k = byScore[0];
        }
      }
      // Utility-class sites (Tailwind): exactly one item has a coloured background class + white text
      if (k < 0) {
        const hot = kids.map(e => (typeof e.className === 'string' ? e.className : '').split(/\s+/)).map(c => c.includes('text-white') && c.some(x => /^bg-(?!white|transparent|gray|slate|zinc|neutral|stone)[a-z]+-\d{3}$/.test(x)));
        if (hot.filter(Boolean).length === 1) k = hot.indexOf(true);
      }
      if (k < 0) { if (looksLikeSteps) why(row, 'no highlighted item (scores ' + kids.map(e => look(e).score).join(',') + ')'); continue; }
      const found = { current: k + 1, total: kids.length, label: texts[k].replace(/^[^\p{L}\p{N}]+|[›>»\s]+$/gu, '').replace(/^[\d\u17E0-\u17E9]{1,2}\s*[.)]\s*/, '').slice(0, 40), bottom: Math.max(...boxes.map(b => b.bottom)) };
      if (known) { best = found; break; }                              // same bar as before: it wins
      found.row = row;
      if (!best || found.bottom >= best.bottom) best = found;          // the bar closest above the form
    }
    if (!best) return null;
    if (best.row) knownBar = best.row;
    delete best.bottom; delete best.row;
    return best;
  }
  let scannedStep = null;
  const stepKey = s => s ? s.current + '/' + s.total + ' ' + s.label : '';

  const nextLabel = /^(?:next(?: step)?|continue(?: to (?:the )?next step)?|save (?:and|&) (?:continue|next|go to (?:the )?next step)|បន្ទាប់|បន្ត|(?:ទៅ)?ជំហានបន្ទាប់|រក្សាទុក\s*(?:និង|ហើយ)\s*(?:បន្ត|(?:ទៅ)?ជំហានបន្ទាប់))$/i;
  const finalLabel = /(?:\b(?:submit|finish|pay|purchase|place order|sign|send application)\b|ដាក់ស្នើ|បញ្ជូនពាក្យ|បង់ប្រាក់|ចុះហត្ថលេខា|បញ្ចប់)/i;
  const reviewLabel = /^(?:review\b|final review\b|(?:order |application )?summary\b|preview\b|check your answers|confirmation$|confirm (?:and submit|your (?:order|details|information|application))|verify (?:and submit|your (?:details|information))|payment\b|ពិនិត្យឡើងវិញ|ពិនិត្យមើលឡើងវិញ|ពិនិត្យ\s*និង\s*(?:បញ្ជាក់|ដាក់ស្នើ)|ផ្ទៀងផ្ទាត់(?:ព័ត៌មាន)?$|សេចក្[តដ]ីសង្ខេប|សង្ខេប|បញ្ជាក់ព័ត៌មាន|ការទូទាត់)/i;
  const documentMark = Math.random().toString(36).slice(2);
  const wizardFieldIds = new WeakMap();
  let wizardFieldSeq = 0;
  let entryEditor = null;
  function activeInlineEditor() {
    const box = entryEditor?.inline && entryEditor.modal;
    return box?.isConnected && visible(box) ? box : null;
  }
  const openerControls = 'button,[role=button],a[href],input[type=button]';
  const entryButtons = root => deepAll('button,[role=button],input[type=button]', root).filter(el =>
    visible(el) && !inside(el, '[inert],[aria-hidden=true]'));
  function entryCaption(el) {
    const labelled = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
      .map(id => el.getRootNode().getElementById(id)?.textContent).join(' ');
    const names = [labelled, el.getAttribute('aria-label'), el.innerText, el.tagName === 'INPUT' ? el.value : '', el.title, el.querySelector('svg title')?.textContent]
      .map(text => clean(text).replace(/\uFE0F/g, '')).filter(Boolean);
    const plusIcon = !names.length && el.querySelector('.lucide-plus,.fa-plus,.pi-plus,.mdi-plus,.anticon-plus,[data-lucide=plus],[data-icon=plus],use[href$="#plus"]');
    const name = names.find(t => !/^[+＋➕]$/.test(t)) || names[0] || (plusIcon ? '+' : '');
    return name.replace(/^[+＋➕]\s*(?=\S)/u, '').replace(/[→›»!.]+$/, '').trim();
  }
  function controlledPanel(el) {
    const id = el.getAttribute('aria-controls') || el.getAttribute('popovertarget') ||
      (el.getAttribute('data-bs-target') || el.getAttribute('data-target') || '').replace(/^#/, '');
    return id ? el.getRootNode().getElementById(id) : null;
  }
  const addEntry = /^(?:(?:add|new|create|insert)(?:\s+[a-z]+){0,4}|(?:បន្ថែម|បង្កើត)(?:\s*[ក-៿]+){0,4})$/i;
  const plusGlyph = /^[+＋➕]$/u;
  function isAddControl(el, list = false) {
    const name = entryCaption(el);
    const dialog = el.matches('[aria-haspopup=dialog],[data-bs-toggle=modal],[data-toggle=modal],[popovertarget]') ||
      !!controlledPanel(el)?.matches('dialog,[role=dialog],[aria-modal=true]');
    if (plusGlyph.test(name)) {
      if (el.closest('[role=spinbutton],[data-quantity-selector]') || el.parentElement?.querySelector(':scope > input[type=number]')) return false;
      return dialog || list || !!controlledPanel(el)?.querySelector(entryControls);
    }
    if (!addEntry.test(name)) return false;
    if (/\b(?:cart|basket|wishlist|quantity|payment|funds|delete|submit)\b/i.test(name)) return false;
    if (list || dialog) return true;
    // Without dialog/list semantics accept record or form creation, not commands such as "Add to cart".
    return /^(?:add|new|create|insert)(?:\s+(?:a|an|new))?(?:\s+(?:form|record|entry|item|application|contact|person|employee|customer|member|address|row|project|request|document|organization|company|supplier|product|category|ticket))?$/i.test(name) ||
      /^(?:បន្ថែម|បង្កើត)\s*(?:ទម្រង់(?:បែបបទ)?|ពាក្យ(?:ស្នើសុំ)?|ព័ត៌មាន|ទិន្នន័យ|បុគ្គលិក|សមាជិក|អតិថិជន)?\s*(?:ថ្មី)?$/.test(name);
  }
  const saveEntry = /^(?:(?:save|add|ok|done|apply|confirm)(?: (?:and close|changes))?(?: [a-z]+){0,1}|create(?: (?:entry|item|row|record))?|រក្សាទុក[ក-៿]{0,12}|បន្ថែម[ក-៿]{0,20}|បង្កើត(?:\s*ថ្មី)?|យល់ព្រម|បញ្ជាក់|រួចរាល់)$/i;
  const accuracyStatement = label => /^(?:ខ្ញុំសូមធានាថា\s*ព័ត៌មាន\s*និងឯកសារដែលបានដាក់ជូនខាងលើនេះ\s*ពិតជាត្រឹមត្រូវមែន[។ៗ]*|I (?:certify|declare|confirm) that (?:the |all )?(?:information and documents|information) (?:provided|submitted)(?: above)? (?:is|are) (?:true and )?(?:accurate|correct))$/i.test(clean(label.replace(/[*.៖:]/g, '')));
  // Lists that take one entry at a time: real tables and ARIA tables / grids built from divs.
  const LIST = 'table,[role=table],[role=grid]';
  const emptyText = /^(?:no (?:data|records?|items?|entries|rows|results)(?: (?:yet|available|found|to (?:show|display)))?[.!]?|(?:nothing|empty)(?: here| to show)?[.!]?|(?:គ្មាន|មិនមាន)(?:ទិន្នន័យ|ព័ត៌មាន)(?:នៅឡើយ(?:ទេ)?)?)$/i;
  function tableCount(table) {
    if (!table?.isConnected || table.closest('[aria-busy=true]')) return null;
    if (table.tagName !== 'TABLE') {
      // ARIA list: data rows are rows with cells (header rows hold columnheaders)
      const rows = [...table.querySelectorAll('[role=row]')].filter(r => r.querySelector('[role=cell],[role=gridcell]') && visible(r));
      if (rows.length === 1 && rows[0].querySelectorAll('[role=cell],[role=gridcell]').length === 1 && emptyText.test(clean(rows[0].innerText))) return 0;
      if (rows.length) return rows.length;
      return [...table.querySelectorAll('*')].some(e => !e.childElementCount && emptyText.test(clean(e.textContent))) ? 0 : null;
    }
    const rows = [...table.tBodies].flatMap(body => [...body.rows]);
    if (!table.tBodies.length) return null;
    if (rows.length === 1 && rows[0].cells.length === 1) {
      if (emptyText.test(clean(rows[0].innerText))) return 0;
      if (rows[0].cells[0].colSpan > 1) return null;
    }
    return rows.length;
  }
  const entryControls = 'input:not([type=hidden]),select,textarea,[role=combobox]';
  // Save buttons of an entry form: not the Add button itself, nothing inside the list.
  const entrySaves = (box, table, add) => entryButtons(box).filter(b => b !== add && !table?.contains(b) && saveEntry.test(entryCaption(b)));
  // Fields that appeared after Add, outside any dialog: their nearest wrapper with its own Save
  // button (never one that also holds the step's Next/footer).
  function inlineEditor(before, table, add) {
    const fresh = deepAll(entryControls).filter(e => !before.has(e) && visible(e) && !table.contains(e));
    if (!fresh.length) return null;
    const stepAction = b => b !== add && [b.getAttribute('aria-label'), b.innerText || b.value].some(t => t && (nextLabel.test(clean(t)) || finalLabel.test(clean(t))));
    let box = fresh[0].parentElement;
    while (box && box !== document.body && !fresh.every(e => box.contains(e))) box = box.parentElement;
    for (let up = 0; box && box !== document.body && up < 5; up++, box = box.parentElement) {
      if ([...box.querySelectorAll('button,input[type=submit],[role=button]')].some(stepAction)) return null;
      if (entrySaves(box, table, add).length) return box;
    }
    return null;
  }
  // Only the entry form opened from an empty list can be saved by this run.
  async function wizardEntry(expected, action, requiredOnly) {
    const live = wizardState();
    if (live.doc !== expected.doc || live.key !== expected.key || live.manual || live.pending || live.review) return 'wizardPaused';
    if (action === 'open') {
      if (live.modal || live.last) return 'none';
      const root = portalWizard()?.form || preferredForm() || document.querySelector('main,[role=main]') || document.body;
      for (const table of root.querySelectorAll(LIST)) {
        if (!visible(table) || tableCount(table) !== 0) continue;
        // No semantic wrapper (plain divs, common in Tailwind UIs): the nearest ancestor holding
        // only this table and its Add button.
        let section = table.closest('[data-equipment-section]') || table.closest('section,fieldset,[role=group]');
        for (let box = table.parentElement, up = 0; !section && box && up < 5; up++, box = box.parentElement)
          if (box.querySelectorAll(LIST).length === 1 && entryButtons(box).some(b => !table.contains(b) && isAddControl(b, true))) section = box;
        if (!section || section.querySelectorAll(LIST).length !== 1 ||
            (requiredOnly && !section.matches('[data-equipment-section],[aria-required=true],.required') &&
             !/\*|\brequired\b|ចាំបាច់|តម្រូវ/i.test(clean([...section.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,label,[class*=title i]')].filter(h => !table.contains(h)).slice(0, 2).map(h => h.textContent).join(' '))))) continue;
        const add = entryButtons(section).filter(b => !table.contains(b) && isAddControl(b, true));
        if (!add.length) continue;
        if (add.length !== 1 || !safeFormOpener(add[0])) return 'wizardPaused';
        entryEditor = null;
        const before = new Set(deepAll(entryControls).filter(visible));
        add[0].click();
        // The entry form opens as a dialog, or inline on the page (new fields with their own Save).
        let modal = null, inline = null;
        await waitFor(() => (modal = openModal()) || (inline = inlineEditor(before, table, add[0])), 2500);
        if (!modal) inline = inlineEditor(before, table, add[0]);
        const box = modal || inline;
        if (!box || modal && modal !== openModal(false) || !section.isConnected || location.href !== expected.url ||
            !entrySaves(box, table, add[0]).length) return 'wizardPaused';
        entryEditor = { section, modal: box, inline: !modal, add: add[0], id: ++wizardFieldSeq };
        return 'opened';
      }
      return 'none';
    }
    if (action !== 'save' || !live.editor || !entryEditor || live.invalid) return 'wizardInvalid';
    const { modal, section } = entryEditor;
    const save = entrySaves(modal, section.querySelector(LIST), entryEditor.add);
    if (save.length !== 1 || isDisabled(save[0]) || save[0].hasAttribute('formaction') ||
        save[0].form && save[0].type === 'submit' && !modal.contains(save[0].form) ||
        tableCount(section.querySelector(LIST)) !== 0) return 'wizardPaused';
    save[0].click();
    const added = await waitFor(() => (entryEditor.inline || !openModal(false)) && tableCount(section.querySelector(LIST)) === 1, 3500);
    entryEditor = null;
    return added ? 'saved' : 'wizardInvalid';
  }

  // A pop-up that only reports success ("Saved successfully", "រក្សាទុកដោយជោគជ័យ") with a single OK / Close button
  // and nothing to fill: close it so All steps can go on. Anything else (errors, questions, consent, delete,
  // submit, payment, more than one button) is left for the person.
  function dismissNotice() {
    const box = openModal(false);
    if (!box || openModal(true) === box) return false;
    const text = clean(box.innerText);
    if (text.length > 300 || !/success|saved|completed|done\b|thank you|ជោគជ័យ|បានរក្សាទុក|រក្សាទុករួច|បានបញ្ចប់|សូមអរគុណ/i.test(text)) return false;
    if (/error|fail|invalid|wrong|delete|remove|cancel|submit|pay|agree|consent|terms|sure\?|confirm|កំហុស|បរាជ័យ|មិនត្រឹមត្រូវ|លុប|បោះបង់|ដាក់ស្នើ|បង់|លក្ខខណ្ឌ|បញ្ជាក់/i.test(text)) return false;
    const buttons = [...box.querySelectorAll('button,[role=button],input[type=button],input[type=submit]')].filter(el => visible(el) && !el.disabled);
    const ok = buttons.filter(el => /^(?:ok|okay|close|got it|continue|×|x|បិទ|យល់ព្រម|ព្រម|រួចរាល់|បន្ត)$/i.test(clean(el.innerText || el.value || el.getAttribute('aria-label'))));
    // One OK-type button, plus at most a corner × that does the same
    if (ok.length < 1 || buttons.length > 2 || buttons.some(el => !ok.includes(el))) return false;
    ok.sort((a, c) => clean(c.innerText).length - clean(a.innerText).length)[0].click();
    return true;
  }
  async function reviewDeclaration(expected) {
    const live = wizardState();
    if (live.doc !== expected.doc || live.key !== expected.key || live.modal || live.pending || !live.review) return 'wizardPaused';
    if (live.manual) return 'wizardManual';
    const root = portalWizard()?.form || preferredForm() || document.querySelector('main,[role=main]') || document.body;
    const boxes = [...root.querySelectorAll('input[type=checkbox],[role=checkbox]')].filter(el =>
      visible(el) && !choiceProxy(el) && !checked(el) && accuracyStatement(labelOf(el)));
    if (!boxes.length) return 'wizardReview';
    if (boxes.length !== 1 || isDisabled(boxes[0])) return 'wizardInvalid';
    boxes[0].click();
    return await waitFor(() => checked(boxes[0]), 600) ? 'wizardReview' : 'wizardInvalid';
  }
  // The portal's Next handler disables its button while validating or saving.
  // Capture even a short disabled interval between two review-window polls.
  let nextAttempt = null;
  const wizardNotices = () => [...document.querySelectorAll('[role=alert],[role=status],[aria-live=assertive],[data-reka-toast-root],[data-slot=title],.toast,.Toastify__toast,.swal2-popup,.ant-message-notice,.ant-notification-notice,.el-message,.el-notification,.MuiSnackbar-root,.MuiAlert-root,.v-snackbar,.q-notification,.n-message,.p-toast-message,.alert,.notyf__toast,.iziToast')].filter(visible);
  function watchNext(button, key) {
    nextAttempt?.observer.disconnect();
    const attempt = { button, key, acknowledged: false, notices: new Map(wizardNotices().map(el => [el, el.textContent])) };
    attempt.observer = new MutationObserver(() => { attempt.acknowledged = true; });
    attempt.observer.observe(button, { attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'aria-busy', 'data-loading'] });
    nextAttempt = attempt;
    setTimeout(() => {
      attempt.observer.disconnect();
      if (nextAttempt === attempt) nextAttempt = null;
    }, 60000);
  }
  function safeNext(button) {
    if (!button || (button.form && button.type === 'submit') || button.hasAttribute('formaction')) return false;
    const link = button.closest('a[href]');
    return !link || (link.origin === location.origin && /^https?:$/.test(link.protocol) &&
      !/(?:^|\/)(?:submit|pay|purchase|delete|logout)(?:\/|$)/i.test(link.pathname) &&
      !link.hasAttribute('download') && (!link.target || link.target === '_self'));
  }
  let pauseWhy = '';
  const paused = why => { pauseWhy = why; return 'wizardPaused'; };
  function wizardState(expected, advance = false) {
    return withFieldReads(() => readWizardState(expected, advance));
  }
  function readWizardState(expected, advance) {
    const shell = portalWizard(), modal = openModal(false), step = stepInfo(shell, modal);
    const entry = !modal && activeInlineEditor();
    const inline = entry || (!modal && creationScope(null));
    const editor = !!entry || !!modal && modal === entryEditor?.modal;
    const region = modal || inline || shell?.form || preferredForm() || document.querySelector('main,[role=main]') || document.body;
    const portraitAction = cropCard + ' > button';
    const fields = scopedElements(region, 'input,select,textarea,' + editable + ',' + COMBO + ',' + choiceRoles + ',' + portraitAction).filter(el =>
      (el.matches(choiceRoles + ',' + COMBO + ',' + portraitAction) || !el.matches('[type=hidden],[type=submit],[type=reset],[type=button],[type=search]')) && !choiceProxy(el) && !backingField(el) && !inside(el, '[inert],[aria-hidden=true]') && visible(el));
    const forms = [...new Set(fields.map(el => el.form || el.closest('form,[role=form]')).filter(Boolean))];
    const scope = !step && forms.length === 1 && region.contains(forms[0]) ? forms[0] : region;
    const footer = modal || inline ? null : shell?.form.lastElementChild;
    const actionScope = footer?.matches('div') && footer.querySelector('button') ? footer : scope;
    const actions = scopedElements(actionScope, 'button,input[type=submit],input[type=button],a[href],[role=button]').filter(el =>
      visible(el) && !inside(el, 'aside,[inert],[hidden],[aria-hidden=true],[aria-roledescription=carousel i],.swiper,.carousel,[role=menu],nav[aria-label*=pagination i]'));
    const caption = text => clean(text).replace(/^[‹›«»←→\s]+|[‹›«»←→\s]+$/g, '');
    const labels = el => [el.getAttribute('aria-label'), el.innerText || el.value, el.title].map(caption).filter(Boolean);
    const next = actions.filter(el => {
      const names = labels(el);
      return names.length && nextLabel.test(names[0]) && !names.some(t => finalLabel.test(t)) &&
        (!el.innerText?.trim() || nextLabel.test(caption(el.innerText)));
    });
    const button = next.length === 1 ? next[0] : null;
    const finalAction = actions.some(el => labels(el).some(t => finalLabel.test(t)) && !isDisabled(el));
    const headers = deepAll('h1,h2,[role=heading]', region).filter(visible);
    const last = !!step && step.current === step.total;
    // A form inside a pop-up (opened by the user, by the site, or by AutoFill's "Apply now" click) is filled and stepped like a page.
    const formModal = !!modal && !editor && fields.length > 0;
    // A final page can still ask for information. Treat it as a summary when
    // its title says so or its only remaining control is a declaration.
    const review = (!modal || formModal) && (reviewLabel.test(step?.label || '') || headers.some(h => reviewLabel.test(clean(h.innerText))) ||
      finalAction && !next.length && (last || !step && fields.length > 0) &&
        fields.every(el => isDisabled(el) || el.readOnly || el.getAttribute('aria-readonly') === 'true' ||
          choiceType(el) === 'checkbox' && accuracyStatement(labelOf(el))));
    const identities = fields.map(el => [el.tagName, choiceType(el), el.name || el.id, el.placeholder, labelOf(el)]);
    const signature = JSON.stringify(identities.map((id, i) => [...id, isDisabled(fields[i]) || !!fields[i].readOnly]));
    const mounted = fields.map(el => {
      if (!wizardFieldIds.has(el)) wizardFieldIds.set(el, ++wizardFieldSeq);
      return wizardFieldIds.get(el);
    }).join(',');
    const key = JSON.stringify([location.href, stepKey(step), editor ? entryEditor.id : null, signature]);
    // Same page and the same fields, ignoring fields that are only briefly read-only or disabled while the site settles.
    const stable = JSON.stringify([location.href, stepKey(step), editor ? entryEditor.id : null, identities]);
    const manual = fields.some(el => (!el.value && manualField(el.autocomplete || '', [el.name, el.placeholder, labelOf(el)].join(' '))) ||
      choiceType(el) === 'checkbox' && !checked(el) && !accuracyStatement(labelOf(el)) && /(?:\bi (?:agree|accept|certify|consent|declare|confirm)\b|terms (?:and|&) conditions|ខ្ញុំ(?:យល់ព្រម|សូមបញ្ជាក់|សូមធានា))/i.test(labelOf(el))) ||
      deepAll('iframe[src*="recaptcha"],iframe[src*="hcaptcha"],iframe[src*="challenges.cloudflare.com"]', scope).some(visible);
    const invalidFields = fields.filter(el => el.matches(':invalid,[aria-invalid=true]') && !isDisabled(el));
    // Error text under a field, in the common form libraries (any site, not one portal)
    const FIELD_ERROR = '[data-slot=error], .invalid-feedback, .ant-form-item-explain-error, .el-form-item__error, .MuiFormHelperText-root.Mui-error, .v-messages__message, .q-field__messages, .n-form-item-feedback--error, .p-error, .field-error, .error-message, .form-error, .help-block.error, .text-danger, [id$="-error"][role=alert]';
    const inlineErrors = deepAll(FIELD_ERROR, scope).filter(el => visible(el) && clean(el.textContent) && !inside(el, '[hidden],[aria-hidden=true]'));
    const invalid = invalidFields.length > 0 || inlineErrors.length > 0;
    // MAFF disables the portrait action while its upload is running. A local
    // preview can already be visible while the required server file ID is pending.
    // SingleFileUpload has a separate uploading state for the authorization PDF.
    // Its disabled loader and the adjacent file input share a card; Next can
    // still be enabled while that widget is waiting for a server file ID.
    const documentUploading = deepAll('input[type=file]', scope).some(input => {
      const zone = input.parentElement?.querySelector(':scope > .border-dashed.cursor-default.border-gray-300');
      if (visible(zone) && zone.querySelector('button:disabled')) return true;
      // Any site: an upload box still showing progress or an "uploading" state
      const box = input.closest('[class*=upload i],[class*=dropzone i],[class*=file i]') || input.parentElement;
      return !!box && [...box.querySelectorAll('progress,[role=progressbar],[class*=uploading i],.ant-upload-list-item-uploading,.el-upload-list__item.is-uploading,[aria-busy=true]')].some(visible);
    });
    const pending = documentUploading || pageLoading(true) || deepAll('[aria-busy=true], ' + portraitAction + ':disabled', scope).some(visible) || scope.getAttribute('aria-busy') === 'true';
    const saveDisabled = editor && entrySaves(entryEditor.modal, entryEditor.section.querySelector(LIST), entryEditor.add).some(isDisabled);
    const declaration = review && fields.some(el => choiceType(el) === 'checkbox' && !checked(el) && accuracyStatement(labelOf(el)));
    const sameAttempt = !!button && nextAttempt?.button === button && nextAttempt.key === stable;
    const notices = nextAttempt ? wizardNotices().filter(el => nextAttempt.notices.get(el) !== el.textContent) : [];
    const saveFailed = notices.some(el => /រក្សាទុកបានបរាជ័យ|រក្សាទុកមិនបាន|មិនអាចរក្សាទុក|failed to save|save failed|could not save|unable to save|error (?:while )?saving|something went wrong|server error|try again later/i.test(el.textContent));
    const validationNotice = notices.some(el => /សូមបំពេញព័ត៌មានត្រឹមត្រូវមុនទៅជំហ៊ានបន្ទាប់|សូមបំពេញ|មិនត្រឹមត្រូវ|តម្រូវឱ្យបំពេញ|please (?:fix|correct|check|complete|fill)|(?:is|are) required|required fields?|invalid (?:input|value|field|data)|errors? (?:in|on) the form/i.test(el.textContent));
    const state = { key, stable, doc: documentMark, origin: location.origin, url: location.href, step, signature, mounted, pending, saveDisabled, modal: !!modal, formModal, editor, review, declaration, last, invalid, manual,
      uploads: scopedElements(region, 'input[type=file]').filter(i => !i.disabled && (visible(i) || visible(i.parentElement) || visible(i.closest('label,div')))).length + uploadButtons(region),
      portal: !!shell, saveFailed, validationNotice, unacknowledged: sameAttempt && !nextAttempt.acknowledged,
      finalAction, hasNext: !!next.length, safeNext: safeNext(button), nextCount: next.length, nextDisabled: !!button && (isDisabled(button) || !!button.closest('[aria-disabled=true]')),
      invalidNames: invalidFields.map(el => el.name || el.getAttribute('role') || el.type || el.localName), inlineErrors: inlineErrors.length,
      supported: !!step || formModal || (forms.length === 1 && !!next.length) ||
        (!forms.length && fields.length > 0 && region.matches('main,[role=main]') && safeNext(button) && !inside(button, 'header,footer,nav,[role=navigation]')),
      fields: fields.length };
    if (!advance) return state;
    pauseWhy = '';
    const why = (expected.stable ? stable !== expected.stable : key !== expected.key) ? 'fields changed since the scan' : documentMark !== expected.doc ? 'page reloaded' :
      !state.supported ? 'no step bar/form' : pending ? 'busy' : modal && !formModal ? 'dialog open' : last ? 'last step' : review ? 'review step' : finalAction ? 'Submit/Finish visible' : !button ? 'Next not unique (' + next.length + ')' : '';
    if (why) return paused(why);
    if (manual) return 'wizardManual';
    if (invalid) return 'wizardInvalid';
    if (isDisabled(button) || button.closest('[aria-disabled=true]')) return 'wizardInvalid';
    if (!state.safeNext) return paused('Next is a submit button or unsafe link');
    if (expected.retry && (!state.unacknowledged || saveFailed || validationNotice)) return paused('retry: ' + (saveFailed ? 'save failed' : validationNotice ? 'validation notice' : 'Next showed no reaction'));
    return (async () => {
      button.focus({ preventScroll: true });
      await yieldToPage(); // let the preceding field commit its blur/change handlers
      const ready = wizardState();
      const late = !button.isConnected || !visible(button) ? 'Next vanished after focus' : ready.stable !== stable ? 'fields changed after focusing Next' :
        ready.modal !== !!modal ? 'dialog opened or closed' : ready.pending ? 'busy after focus' : ready.last || ready.review || ready.finalAction ? 'became final/review step' :
        ready.nextCount !== 1 ? 'Next not unique after focus (' + ready.nextCount + ')' : ready.nextDisabled ? 'Next disabled after focus' :
        !nextLabel.test(labels(button)[0]) ? 'Next label changed' : expected.retry && !ready.unacknowledged ? 'retry: no reaction' : '';
      if (late) return paused(late);
      if (ready.manual) return 'wizardManual';
      if (ready.invalid) return 'wizardInvalid';
      watchNext(button, stable);   // any site: notice whether Next reacted, saved or showed an error
      button.click();
      return 'advanced';
    })();
  }

  // "Apply now", "Register", "Open form"…: a page whose form only shows after a click. Only buttons and
  // same-page links, never Submit, never a link to another page, and only when no form is on screen yet.
  const openerLabel = /^(?:apply(?: (?:now|online|here|today))?|register(?: (?:now|here))?|sign up(?: now)?|enrol+(?: now)?|get started|start(?: (?:now|here|application|your application))?|(?:open|show|view|display) (?:the )?(?:application |registration |contact )?form|fill (?:in|out)(?: the)? form|new application|start a new application|book(?: now| a (?:visit|table|appointment))?|make an appointment|contact us|get in touch|request (?:a )?(?:quote|demo|call ?back|information|info)|ចុះឈ្មោះ(?:ឥឡូវនេះ|ទីនេះ)?|ដាក់ពាក្យ(?:ឥឡូវនេះ|ស្នើសុំ|តាមអនឡាញ)?|បំពេញ(?:ទម្រង់|ពាក្យ(?:ស្នើសុំ)?)|បើក(?:ទម្រង់|ពាក្យស្នើសុំ)|ចាប់ផ្[តដ]ើម(?:ដាក់ពាក្យ)?|ស្នើសុំ(?:ឥឡូវនេះ)?|ទំនាក់ទំនងយើង|កក់(?:ឥឡូវនេះ)?)$/i;
  const formOnScreen = () => deepAll(entryControls + ',' + editable).some(e => visible(e) &&
    !inside(e, 'header,nav,footer,aside,[role=search],[role=navigation],[role=banner],[inert],[aria-hidden=true]') && !e.matches('[type=search],[type=submit],[type=button],[type=reset],[type=image]') &&
    !/search|\bfilter\b|ស្វែងរក|ត្រង/i.test([e.name, e.placeholder, e.getAttribute('aria-label')].join(' ')));
  function safeFormOpener(el) {
    if (isDisabled(el) || inside(el, '[inert],[aria-hidden=true],[hidden]') || el.hasAttribute('formaction')) return false;
    if (el.type === 'submit' && (el.form || el.hasAttribute('type')) || el.type === 'image') return false;
    const link = el.closest('a[href]');
    if (!link) return true;
    if (link.target && link.target !== '_self' || link.hasAttribute('download')) return false;
    const href = link.getAttribute('href');
    return /^(?:#|javascript:\s*void\(0\);?)?$/i.test(href) ||
      href.startsWith('#') && el.getRootNode().getElementById(href.slice(1))?.matches('dialog,[role=dialog],.modal,[popover]');
  }
  function creationButton(el) {
    if (isAddControl(el)) return true;
    if (!plusGlyph.test(entryCaption(el)) || !isAddControl(el, true)) return false;
    const section = el.closest('section,fieldset,[role=group],main,[role=main]');
    const lists = section && [...section.querySelectorAll(LIST)].filter(visible);
    return lists?.length === 1 && !lists[0].contains(el) && tableCount(lists[0]) === 0;
  }
  const creationControls = entryControls + ',' + editable + ',' + choiceRoles;
  let creation = null, creationSequence = 0;
  function expectCreation(button) {
    creation = { id: ++creationSequence, button, url: location.href, until: performance.now() + 15000,
      beforeModal: openModal(false), before: new Set(deepAll(creationControls).filter(visible)), seen: new WeakSet() };
  }
  function creationScope(modal) {
    if (!creation) return null;
    if (location.href !== creation.url || performance.now() > creation.until ||
        creation.box && (!visible(creation.box) || !creation.box.isConnected)) {
      creation = null;
      return null;
    }
    if (creation.box) return !modal || modal === creation.box || modal.contains(creation.box) ? creation.box : null;
    if (modal && modal !== creation.beforeModal) return creation.box = modal;
    const fresh = deepAll(creationControls).filter(e => visible(e) && !creation.before.has(e));
    if (!fresh.length) return null;
    let box = controlledPanel(creation.button);
    if (!box) {
      box = fresh[0].parentElement;
      while (box && !fresh.every(e => belongsToScope(e, box))) box = box.parentElement;
      // Keep a whole newly revealed form as the scope, including fields it mounts later.
      const form = box?.closest('form,[role=form],fieldset,section');
      if (form && ![...creation.before].some(e => belongsToScope(e, form))) box = form;
    }
    if (!box || box === document.body || box === document.documentElement || !visible(box) ||
        !fresh.some(e => belongsToScope(e, box)) || [...creation.before].some(e => belongsToScope(e, box))) return null;
    return creation.box = box;
  }
  function creationBatch() {
    const box = creationScope(scannedModal);
    if (!box) return null;
    const step = stepKey(scannedStep);
    creation.step ??= step;
    if (step !== creation.step) { creation = null; return null; }
    const ids = els.flatMap((e, i) => belongsToScope(e, box) && !creation.seen.has(e) ? [i] : []);
    return ids.length ? { id: creation.id, ids } : null;
  }
  function fillCreation(id, rows, ui, deferValidation = false) {
    if (id !== creation?.id || !creation.box?.isConnected || !visible(creation.box) || location.href !== creation.url) return null;
    for (const row of rows) {
      const el = els[row.i];
      if (!belongsToScope(el, creation.box) || creation.seen.has(el) || row.f.filled) row.kind = 'skip';
      creation.seen.add(el);
    }
    return fill(rows, ui, true, creation, deferValidation);
  }
  async function openForm() {
    if (openModal(false) || formOnScreen()) return 'none';
    const buttons = deepAll(openerControls).filter(el => visible(el) && safeFormOpener(el));
    const found = buttons.filter(el => openerLabel.test(entryCaption(el)) || creationButton(el));
    // Prefer the page's own content over the site menu; several different openers → the user chooses.
    const main = found.filter(el => !el.closest('header,nav,footer,aside,[role=navigation],[role=banner]'));
    const pool = main.length ? main : found;
    if (pool.length !== 1) return pool.length || buttons.some(el => plusGlyph.test(entryCaption(el))) ? 'choose' : 'none';
    const url = location.href;
    if (creationButton(pool[0])) expectCreation(pool[0]);
    pool[0].click();
    const ok = await waitFor(() => location.href === url && (openModal() || formOnScreen()), 3000);
    return ok ? 'opened' : 'choose';
  }

  async function scanReview(mode, expected, open) {
    const opener = open && await openForm();
    return withFieldReads(() => {
      const live = wizardState();
      if (expected && (live.doc !== expected.doc || live.key !== expected.key || (live.modal && !expected.editor && !expected.formModal) || live.review || live.manual)) return null;
      const rows = scan(mode, live.step);
      return { url: location.href, rows, creation: !expected && !live.review && !live.manual && creationBatch(),
        step: live.step, live, page: { key: live.key, doc: live.doc, chooseOpener: opener === 'choose' } };
    });
  }

  // Is the scan still valid? Same fields, still on the page AND still on screen (a step change hides them), same step.
  const alive = n => els.length === n && scannedModal === openModal() &&
    els.every((e, i) => (e.isConnected || (addressFields.has(i) && addressControl(i))) && (visible(shownEl(i)) || visible(addressFields.has(i) ? addressControl(i) : e))) &&
    stepKey(stepInfo()) === stepKey(scannedStep);

  function reviewStates(fields) {
    if (!alive(fields.length)) return null;
    return fields.map(({ i, type, custom }) => fieldState(els[i], type, custom));
  }
  // Tell the AutoFill window right away when fields appear or disappear (instead of waiting for its 2-second check).
  // Only a cheap flag per DOM change; the field count is read once the page has been quiet for 100 ms (at most 400 ms after the first change).
  window.__khWatch?.disconnect();   // an older AutoFill's watcher (before an update)
  {
    const FIELDS = 'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]),select,textarea,' + editable + ',[role=combobox],[role=radio],[role=checkbox]';
    // Upload boxes keep their real file input hidden behind a button: count it when its box shows.
    const count = () => deepAll(FIELDS).filter(visible).length + ':' + deepAll('input[type=file]').filter(i => visible(i) || visible(i.parentElement) || visible(i.closest('label,div'))).length +
      ':' + uploadButtons() + ':' + location.href;
    // Report quickly: 100 ms after the page goes quiet, and at most 400 ms after the first change
    // even while a page keeps animating, so new fields reach the review window almost at once.
    let last = count(), lastModal = openModal(false), timer = 0, firstChange = 0;
    const QUIET = 100, MAX_WAIT = 400;
    const check = () => {
      timer = 0; firstChange = 0;
      const now = count(), modal = openModal(false);
      if (now === last && modal === lastModal) return;
      last = now; lastModal = modal;
      try { chrome.runtime.sendMessage({ type: 'fields-changed' }).catch(() => {}); } catch { window.__khWatch?.disconnect(); }   // extension reloaded
    };
    const schedule = () => {
      const now = performance.now();
      if (!firstChange) firstChange = now;
      clearTimeout(timer);
      timer = setTimeout(check, Math.max(0, Math.min(QUIET, firstChange + MAX_WAIT - now)));
    };
    const observer = new MutationObserver(schedule);
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class', 'open', 'aria-hidden', 'aria-expanded', 'data-state', 'disabled'] });
    // Showing a pre-mounted native popover can change visibility without a DOM mutation.
    document.addEventListener('toggle', schedule, true);
    const onClick = event => {
      if (!event.isTrusted) return;
      const button = event.composedPath().find(e => e instanceof Element && e.matches(openerControls));
      // A person can choose a bare plus even when the page omits its dialog metadata.
      if (button && safeFormOpener(button) && (creationButton(button) ||
          plusGlyph.test(entryCaption(button)) && isAddControl(button, true))) expectCreation(button);
    };
    window.addEventListener('click', onClick, true);
    window.__khWatch = { disconnect() {
      observer.disconnect(); clearTimeout(timer); document.removeEventListener('toggle', schedule, true);
      window.removeEventListener('click', onClick, true);
    } };
  }
  window.__kh = { version, documentMark, scan, scanReview, fill, finishReviewFill, creationBatch, fillCreation, readOptions, hasClearable, clear, clearMarks, alive, reviewStates, flash, debugReport, wizardState, wizardEntry, reviewDeclaration, dismissNotice, openForm, frameScope: () => openModal(false), stop: () => { stopFill = true; }, stepInfo: () => scannedStep, liveStep: () => stepInfo() };
})();
