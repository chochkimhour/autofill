// Gemini requests stay fast, with no network: run with `node tests/ai-speed.cjs`.
// A fake Gemini answers. Checks that only the rules for fields on the page are sent, that a big form
// is split into parts that run at the same time, and that every field still gets a value.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const calls = [];
const ctx = { console, setTimeout, clearTimeout, AbortController, Promise, JSON, Math, Object, Array, Set, String,
  fetch: async (url, o) => {
    const body = JSON.parse(o.body), text = body.contents[0].parts[0].text;
    const ids = Object.keys(body.generationConfig.responseSchema.properties);
    calls.push({ text, ids: ids.length, at: Date.now() });
    await new Promise(r => setTimeout(r, 50));
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(Object.fromEntries(ids.map(i => [i, 'v' + i]))) }] } }] }) };
  } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ai.js'), 'utf8') + ';this.KHAI = KHAI', ctx);
const form = (n, kind) => Array.from({ length: n }, (_, i) => ({ i, label: 'Field ' + i, kind: kind(i), type: 'text', lang: 'en', f: {} }));
let bad = 0;
const fail = m => { bad++; console.log('FAIL', m); };
(async () => {
  // Small name-only form: one request, no phone / ID rules
  let r = await ctx.KHAI.generate(['k'], 0, 'gemini-3.5-flash-lite', form(5, () => 'first'), [], null);
  if (calls.length !== 1) fail('small form made ' + calls.length + ' requests');
  if (/- Phone numbers|- National ID/.test(calls[0].text)) fail('small form was sent phone / ID rules');
  if (Object.keys(r.result).length !== 5) fail('small form got ' + Object.keys(r.result).length + ' of 5 values');
  // Phone form: the phone rule is sent
  calls.length = 0;
  await ctx.KHAI.generate(['k'], 0, 'gemini-3.5-flash-lite', form(3, () => 'phone'), [], null);
  if (!calls[0].text.includes('- Phone numbers')) fail('phone form was not sent the phone rule');
  // 50-field form with a shared person: parts of 20, sent together, all values merged
  calls.length = 0;
  const t0 = Date.now();
  r = await ctx.KHAI.generate(['k'], 0, 'gemini-3.5-flash-lite', form(50, i => (i % 2 ? 'phone' : 'nid')), [], { nameLatin: 'Test Person' });
  if (calls.length !== 3) fail('50-field form made ' + calls.length + ' requests (want 3)');
  if (Math.max(...calls.map(c => c.at)) - t0 > 40) fail('parts were not sent at the same time');
  if (Object.keys(r.result).length !== 50) fail('50-field form got ' + Object.keys(r.result).length + ' of 50 values');
  if (!calls.every(c => c.text.includes('Test Person'))) fail('a part did not get the shared person');
  // Without a shared person a big form stays one request (so it cannot invent two people)
  calls.length = 0;
  await ctx.KHAI.generate(['k'], 0, 'gemini-3.5-flash-lite', form(50, () => 'word'), [], null);
  if (calls.length !== 1) fail('big form without a person was split');
  if (bad) { console.error(bad + ' AI speed problem(s)'); process.exit(1); }
  console.log('AI requests: only needed rules sent, big forms split into parallel parts, every field answered.');
})().catch(e => { console.error(e); process.exit(1); });
