// Gemini integration with a pool of up to 10 API keys.
// If a key is rate-limited, slow, overloaded or invalid, the next key is tried automatically.
var KHAI = (function () {
  const API = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const TIMEOUT = 25000;       // a key that takes longer than this counts as "slow" → try the next one
  const MAX_KEYS = 10;

  // Error kinds: 'limit' (429 / quota), 'busy' (5xx / overloaded), 'slow' (timeout), 'invalid' (bad key), 'other'
  function kindOf(status, text) {
    const t = (text || '').toLowerCase();
    if (status === 429 || /quota|rate limit|resource.?exhausted|too many requests/.test(t)) return 'limit';
    if (status === 400 && /api key|api_key/.test(t) || status === 401 || status === 403) return 'invalid';
    // The chosen model does not exist or is not available to this key → pick another model in Settings
    if (status === 404 || /not found|is not supported|unsupported model|model.*(?:does not exist|unavailable)/.test(t)) return 'model';
    if (status >= 500 || /overloaded|unavailable|try again later/.test(t)) return 'busy';
    return 'other';
  }

  // Speed: form data needs no long reasoning, so ask for the least "thinking" the model allows.
  // Gemini 3 uses thinkingLevel, Gemini 2.5 uses thinkingBudget. A model that rejects it is remembered and asked without it.
  const noThinkFor = new Set();
  const thinking = model => noThinkFor.has(model) ? null : /gemini-[3-9]/i.test(model) ? { thinkingLevel: 'low' } :
    /gemini-2\.5-(flash|flash-lite)/i.test(model) ? { thinkingBudget: 0 } : null;

  async function call(key, model, prompt, temperature = 1.1, schema = null) {
    const think = thinking(model);
    try { return await callOnce(key, model, prompt, temperature, schema, think); }
    catch (e) {
      // the model does not accept the thinking setting or the schema → once more without them
      if (e.status === 400 && (think || schema) && /thinking|schema|response_schema|responseSchema|unknown name|invalid json payload/i.test(e.message)) {
        if (think) noThinkFor.add(model);
        return callOnce(key, model, prompt, temperature, null, null);
      }
      throw e;
    }
  }

  async function callOnce(key, model, prompt, temperature, schema, think) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    let res, data;
    const generationConfig = { responseMimeType: 'application/json', temperature };
    if (think) generationConfig.thinkingConfig = think;
    if (schema) generationConfig.responseSchema = schema;      // every field id is required → no missing values
    try {
      res = await fetch(API + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig })
      });
      data = await res.json().catch(e => { if (ctrl.signal.aborted) throw e; return {}; });
    } catch (e) {
      const err = new Error(e.name === 'AbortError' ? 'Timed out after ' + TIMEOUT / 1000 + 's' : e.message);
      err.kind = e.name === 'AbortError' ? 'slow' : 'busy'; throw err;
    } finally { clearTimeout(timer); }
    if (!res.ok) {
      const m = data.error?.message || ('HTTP ' + res.status);
      const err = new Error(m); err.status = res.status; err.kind = kindOf(res.status, m + ' ' + (data.error?.status || '')); throw err;
    }
    const text = data.candidates?.[0]?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
    if (!text) { const err = new Error(data.promptFeedback?.blockReason || 'Empty response from Gemini'); err.kind = 'other'; throw err; }
    try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')); }
    catch { const err = new Error('Gemini returned invalid JSON'); err.kind = 'other'; throw err; }
  }

  // Try keys one by one, starting at `start`. Returns { result, index, tried: [{index, kind, message}] }.
  async function withKeys(keys, start, fn) {
    const tried = [];
    for (let n = 0; n < keys.length; n++) {
      const index = (start + n) % keys.length;
      try { return { result: await fn(keys[index]), index, tried }; }
      catch (e) { tried.push({ index, kind: e.kind || 'other', message: e.message }); }
    }
    const err = new Error(tried.map(t => `#${t.index + 1}: ${t.message}`).join(' | ') || 'No API key');
    err.tried = tried; throw err;
  }

  // Check one key: returns 'ok' | 'limit' | 'busy' | 'slow' | 'invalid' | 'other' and the message
  async function check(key, model) {
    // Fast: ask only whether this key may use this model (no text is generated, no quota used).
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(API + encodeURIComponent(model), { signal: ctrl.signal, headers: { 'x-goog-api-key': key } });
      if (res.ok) return { status: 'ok', message: '' };
      const data = await res.json().catch(() => ({}));
      const m = data.error?.message || ('HTTP ' + res.status);
      return { status: kindOf(res.status, m + ' ' + (data.error?.status || '')), message: m };
    } catch (e) {
      return e.name === 'AbortError' ? { status: 'slow', message: 'Timed out after 10s' } : { status: 'busy', message: e.message };
    } finally { clearTimeout(timer); }
  }

  const canGenerate = it => it.kind !== 'skip' && it.kind !== 'check' && it.type !== 'file' &&
    it.kind !== 'age' && !(it.kind === 'dob' && KHGEN.dateRole(it.f.hint) === 'birth') &&
    !it.f.locked && !it.f.range && !it.f.afterField && (!it.options || it.options.length > 0);

  function prompt(items, avoid, profile) {
    const fields = items.map(it => {
      const o = { id: String(it.i), label: it.label, kind: it.kind, inputType: it.type, language: it.lang === 'kh' ? 'Khmer script' : 'English (Latin letters)' };
      if (it.f.section && it.f.section !== it.label) o.section = it.f.section;     // the heading the field sits under
      if (it.f.placeholder && it.f.placeholder !== it.label) o.placeholder = it.f.placeholder;   // often the exact format wanted
      if (it.f.maxLength > 0) o.maxLength = it.f.maxLength;
      if (it.f.minLength > 0) o.minLength = it.f.minLength;
      if (it.f.pattern) o.pattern = it.f.pattern;
      if (it.f.min !== '') o.min = it.f.min;
      if (it.f.max !== '') o.max = it.f.max;
      if (it.f.step) o.step = it.f.step;
      if (it.f.cc) o.note = 'Phone number WITHOUT the leading 0 (country code +855 is already selected)';
      if (it.options) o.chooseOneOptionValue = it.options.slice(0, 60).map(x => ({ value: x.v, text: x.text }));
      if (it.f.custom === 'select') o.note = 'Dropdown: give the option text to pick';
      if (it.f.custom === 'date') o.note = 'Calendar selection. Return YYYY-MM-DD.';
      return o;
    });
    return `You generate fictional Khmer and English test data for web forms. Use the field labels, available choices and form topic to identify the purpose of this website.
Invent ONE new fictional Cambodian person and fill every field below consistently for that person
(same name in Khmer and Latin spelling, matching gender, age that matches date of birth, email built from the Latin name).

${items[0]?.f.topic ? `The form is: ${JSON.stringify(items[0].f.topic)}. Every value must fit this form's subject.\n` : ''}
Rules:
- The field's label decides what its value is: read each label (and its "section" and "placeholder") carefully and give exactly
  that kind of information. E.g. a receipt number gets a receipt number, a vehicle / transport means gets a vehicle, a place gets a place,
  an office or "issued by" gets an office name, a quantity gets a number. Never put a person's name in a field that is not a name.
- If a placeholder shows an example or format (e.g. "REC-2023-0001", "dd/mm/yyyy", "012 345 678"), follow that exact format.
- Return ONLY a JSON object: { "<field id>": "<value as string>", ... } with every field id.
- Write natural Cambodian Khmer for Khmer text fields. All letters and combining marks in those values must be Khmer, including names and addresses. Never mix in Thai words, letters, marks or digits. Keep email, phone, date and identifier formats as requested.
- Use Latin letters for English text fields.
- For fields with "chooseOneOptionValue", return exactly one of the given "value" strings.
- Respect minLength, maxLength, pattern, min, max and step.
- For product or item names, give a realistic item that fits the label and the form's topic (for example food for a food form, medicine for a pharmacy form, a forest product for a forestry form). Use recent non-future dates for issued receipts and permits.
- inputType "date" → YYYY-MM-DD; "time" → HH:MM; "datetime-local" → YYYY-MM-DDTHH:MM; "month" → YYYY-MM; "number" → digits only. For other date fields use the order shown in the label (e.g. ខែ-ថ្ងៃ-ឆ្នាំ = MM-DD-YYYY).
- Every field with kind "number" or "quantity": a plain number in Latin digits only (a decimal point is allowed, e.g. 12.5), never words, Khmer digits or units. Areas, weights and lengths get realistic decimals.
- Dates of one period: an end / to / until date (បញ្ចប់, ដល់) must be after its start / from date (ចាប់ផ្តើម, ចាប់ពី). Expiry dates are in the future. The person's age is between 20 and 50 inclusive.
- Phone numbers: a real-looking Cambodian mobile number with a real operator prefix and the right length for it:
  012, 011, 017, 077, 078, 085, 089, 092, 095, 099, 010, 015, 016, 069, 070, 081, 086, 087, 093, 098 + 6 digits (9 digits in all);
  097, 096, 088, 071, 060, 066, 067, 068, 090, 031 + 7 digits (10 digits in all). Follow a note or placeholder format if there is one
  (without the leading 0 when +855 is already selected). Respect maxLength.
- Licence / registration / permit / tax numbers: a realistic identifier of that kind, never a person's name or plain words.
  Business licence e.g. "BL-2024-001234", company registration e.g. "00051234", permit e.g. "PER-2024-0412", tax ID (TIN) e.g. "K001-901234567".
- Emails and websites: only use example.com, example.org or example.net domains.
- National ID: 9 digits. Passport: 1 letter + 7 digits.
- Long text / description fields: 1–2 natural sentences that fit the label.
- Use real Cambodian provinces, districts and communes. Use varied, natural names, not always the most common ones.
- Not every field is about the main person. Fields about a company / organisation, a project or concession (គម្រោង, សម្បទាន),
  or another person (representative, witness, guarantor, emergency contact, manager, father, mother, spouse) get THEIR OWN
  details: a project name is a project's name (not a person's name), a company phone / email / address is the company's,
  and another person has a different name, phone and address from the main person.
${profile ? `- IMPORTANT: this is a later step of a multi-step form. Earlier steps were already filled for this SAME person.
  Do NOT invent a new person: use exactly this person and keep every detail consistent with it (names, gender, date of birth,
  address, and the phone / email / ID values listed under alreadyUsed): ${JSON.stringify(profile)}
` : ''}- Everything must be DIFFERENT from these previously used values${profile ? ' (except the details of the person above)' : ''}: ${JSON.stringify(avoid.slice(-80))}
- Variation seed: ${Math.random().toString(36).slice(2)}

Fields:
${JSON.stringify(fields)}`;
  }

  // Speed: send only the rules that matter for the fields on this page (a shorter prompt answers faster).
  const DATE_TYPES = ['date', 'time', 'datetime-local', 'month'];
  const isDate = it => DATE_TYPES.includes(it.type) || it.kind === 'dob' || it.kind === 'issuedate' || it.f?.custom === 'date';
  const RULES = [
    ['- For product or item names', its => its.some(it => ['product', 'species', 'brand'].includes(it.kind))],
    ['- inputType "date"', its => its.some(it => isDate(it) || it.type === 'number')],
    ['- Every field with kind "number"', its => its.some(it => ['number', 'quantity', 'amount', 'age'].includes(it.kind) || it.type === 'number')],
    ['- Dates of one period', its => its.filter(isDate).length > 1],
    ['- Phone numbers', its => its.some(it => it.kind === 'phone' || it.type === 'tel')],
    ['- Licence / registration', its => its.some(it => ['license', 'code', 'number', 'text', 'word'].includes(it.kind))],
    ['- Emails and websites', its => its.some(it => ['email', 'url', 'username'].includes(it.kind) || it.type === 'email' || it.type === 'url')],
    ['- National ID', its => its.some(it => it.kind === 'nid' || it.kind === 'passport')],
    ['- Long text / description', its => its.some(it => it.kind === 'text' || it.f?.tag === 'textarea' || it.type === 'textarea')],
    ['- Use real Cambodian provinces', its => its.some(it => ['address', 'province', 'district', 'commune', 'village', 'street', 'house', 'geo', 'zip'].includes(it.kind))],
    ['- Not every field is about', its => its.some(it => ['company', 'project', 'parent'].includes(it.kind)) || its.filter(it => ['fullname', 'first', 'last'].includes(it.kind)).length > 2],
  ];
  function trimRules(text, fields) {
    return text.split(/\n(?=- )/).filter(block => {
      const rule = RULES.find(([start]) => block.startsWith(start));
      return !rule || rule[1](fields);
    }).join('\n');
  }

  // Speed: a big form is split into parts that Gemini answers at the same time.
  // Every part gets the same person (profile), so names, gender and address still match.
  const PART = 20;
  async function generate(keys, start, model, items, avoid, profile = null) {
    const fields = items.filter(canGenerate);
    if (!fields.length) return null;
    const parts = profile && fields.length > PART + 5
      ? Array.from({ length: Math.ceil(fields.length / PART) }, (_, n) => fields.slice(n * PART, (n + 1) * PART)) : [fields];
    const ask = part => {
      const p = trimRules(prompt(part, avoid, profile), part);
      const schema = { type: 'OBJECT', properties: Object.fromEntries(part.map(it => [String(it.i), { type: 'STRING' }])), required: part.map(it => String(it.i)) };
      return withKeys(keys, start, key => call(key, model, p, 1.1, schema));
    };
    if (parts.length === 1) return ask(fields);
    const settled = await Promise.allSettled(parts.map(ask));
    const ok = settled.filter(r => r.status === 'fulfilled').map(r => r.value);
    if (!ok.length) throw settled[0].reason;
    return { result: Object.assign({}, ...ok.map(r => r.result)), index: ok[0].index, tried: ok.flatMap(r => r.tried), parts: parts.length, failedParts: parts.length - ok.length };
  }

  // Self-repair with AI: the site refused some values. Tell Gemini each field, the refused value and the site's
  // own error message, and ask for values the site will accept. Small and quick: only the failing fields are sent.
  async function fix(keys, start, model, rows, profile = null) {
    if (!rows.length) return null;
    const fields = rows.map(it => {
      const o = { id: String(it.i), label: it.label, kind: it.kind, inputType: it.type, language: it.lang === 'kh' ? 'Khmer script' : 'English (Latin letters)',
        refusedValue: String(it.rejected ?? it.value ?? ''), siteMessage: it.f.error || '(no message shown)' };
      if (it.f.section && it.f.section !== it.label) o.section = it.f.section;
      if (it.f.placeholder) o.placeholder = it.f.placeholder;
      if (it.f.maxLength > 0) o.maxLength = it.f.maxLength;
      if (it.f.minLength > 0) o.minLength = it.f.minLength;
      if (it.f.pattern) o.pattern = it.f.pattern;
      if (it.f.min !== '' && it.f.min != null) o.min = it.f.min;
      if (it.f.max !== '' && it.f.max != null) o.max = it.f.max;
      if (it.f.step) o.step = it.f.step;
      if (it.options) o.chooseOneOptionValue = it.options.slice(0, 60).map(x => ({ value: x.v, text: x.text }));
      return o;
    });
    const p = `A web form refused some test values. For each field, read the site's message, the label, placeholder and
constraints, work out exactly what the site expects (format, length, characters, range, uniqueness), and give ONE new
fictional test value that the site will accept. It must be different from the refused value.
Rules: Khmer fields in Khmer script, English fields in Latin letters. Numbers in Latin digits. Emails only on example.com /
example.org / example.net. For "chooseOneOptionValue" return one of the given "value" strings. Dates: inputType "date" → YYYY-MM-DD.
${profile ? `The values belong to this person, keep them consistent: ${JSON.stringify(profile)}
` : ''}Return ONLY a JSON object { "<field id>": "<value>" }.

Fields:
${JSON.stringify(fields)}`;
    const schema = { type: 'OBJECT', properties: Object.fromEntries(fields.map(f => [f.id, { type: 'STRING' }])), required: fields.map(f => f.id) };
    return withKeys(keys, start, key => call(key, model, p, 0.7, schema));
  }

  return { generate, fix, check, canGenerate, MAX_KEYS };
})();
