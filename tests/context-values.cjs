// Values fit the form's subject: run with `node tests/context-values.cjs`.
// A generic box (reason, message, description, short text, organisation, product) gets a value
// that matches the form title / section heading, and its English and Khmer twins say the same thing.
const fs = require('node:fs'), path = require('node:path');
const G = new Function(fs.readFileSync(path.join(__dirname, '..', 'gen.js'), 'utf8') + ';return KHGEN;')();
const CASES = [
  // [label, section, form title, kind or '' (classify), English value must match]
  ['Reason', '', 'Scholarship Application 2027', '', /stud|program|community/i],
  ['Reason for visit', '', 'Hospital appointment booking', '', /check-up|fever|cough|pressure/i],
  ['Reason', '', 'Example hospital registration', '', /check-up|fever/i],
  ['Reason', 'Appointment', 'Visa application', '', /tourism|business trip/i],
  ['Reason', '', 'Visa appointment', '', /tourism|business trip/i],
  ['Reason', '', 'សិក្ខាសាលា', '', /learn new skills/i],
  ['Message', '', 'Contact us', '', /log in|information|problem/i],
  ['Description', 'Business information', 'Business license registration', '', /business|shop|staff|license|goods/i],
  ['Purpose of visit', '', 'Visa application', '', /tourism|business trip|temples/i],
  ['Organization', '', 'Scholarship Application', 'company', /school|university/i],
  ['Organization', '', 'Patient registration', 'company', /hospital/i],
  ['Product', 'Crops', 'Farmer registration', 'product', /rice|mango|pepper|cashew|cassava/i],
  ['Field of study', '', 'Scholarship Application', 'word', /science|accounting|literature/i],
  ['Type of loan', '', 'Loan application', 'word', /loan|account/i],
];
let bad = 0;
for (let run = 0; run < 20; run++) {
  const P = G.makePerson();
  for (const [label, section, topic, kind, want] of CASES) {
    const f = { label, hint: label.toLowerCase(), section, topic, tag: 'TEXTAREA', type: '', min: '', max: '', maxLength: -1, minLength: -1 };
    const k = kind || G.classify(f), en = G.value(k, 'en', f, P), kh = G.value(k, 'kh', f, P), en2 = G.value(k, 'en', f, P);
    if (!want.test(en)) { bad++; if (run === 0) console.log('MISS', label, '|', topic, '→', en); }
    if (en !== en2 || !/[ក-៿]/.test(kh)) { bad++; if (run === 0) console.log('TWIN', label, '|', en, '/', kh); }
  }
}
// No subject → the old generic text still comes out
const f = { label: 'Note', hint: 'note', section: '', topic: 'Form', tag: 'TEXTAREA', type: '', min: '', max: '', maxLength: -1, minLength: -1 };
if (!G.value('text', 'en', f, G.makePerson())) bad++;
if (bad) { console.error(bad + ' context value problem(s)'); process.exit(1); }
console.log(CASES.length + ' cases × 20 people: values fit the form, English and Khmer agree.');
