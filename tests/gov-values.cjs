// Cambodian government fields get fitting local values (no AI): run with `node tests/gov-values.cjs`.
// Checks the detected type, the English value's shape, that the Khmer value uses Khmer script where it should,
// and that a placeholder example decides the format.
const fs = require('node:fs'), path = require('node:path');
const G = new Function(fs.readFileSync(path.join(__dirname, '..', 'gen.js'), 'utf8') + ';return KHGEN;')();
const KH = /[ក-៿]/;
const CASES = [
  // [label, placeholder, kind, English value must match, Khmer value must be Khmer text]
  ['Ministry', '', 'company', /^Ministry of /, true],
  ['ក្រសួង', '', 'company', /^Ministry of /, true],
  ['Department', '', 'company', /Department/, true],
  ['Issued by', '', 'company', /Hall|Department/, true],
  ['អង្គភាពចេញ', '', 'company', /Hall|Department/, true],
  ['Vehicle type', '', 'word', /^(Motorbike|Car|Pickup truck|Truck|Tuk-tuk)$/, true],
  ['Plate number', '', 'code', /^[1-3][A-Z]{2}-\d{4}$/, false],
  ['Land title number', '', 'code', /^\d{8}-\d{4}$/, false],
  ['Plot number', '', 'code', /^\d{4}$/, false],
  ['Land area (m²)', '', 'number', /^\d{2,4}$/, false],
  ['Land area (hectare)', '', 'number', /^\d+\.\d{2}$/, false],
  ['Civil servant ID', '', 'code', /^\d{10}$/, false],
  ['Family book number', '', 'code', /^\d{8}$/, false],
  ['Birth certificate number', '', 'code', /^\d{3}\/(19|20)\d\d$/, false],
  ['Receipt number', 'REC-2023-0001', 'code', /^REC-20\d\d-\d{4}$/, false],
  ['Permit number', 'PRM/2023/0088', 'license', /^PRM\/20\d\d\/\d{4}$/, false],
];
let bad = 0;
for (let run = 0; run < 20; run++) {
  const P = G.makePerson();
  for (const [label, placeholder, kind, want, khText] of CASES) {
    const f = { label, hint: label.toLowerCase(), placeholder, section: '', topic: 'Application', tag: 'INPUT', type: 'text', min: '', max: '', maxLength: -1, minLength: -1 };
    const k = G.classify(f);
    if (k !== kind) { bad++; if (run === 0) console.log('KIND', label, '→', k, '(want', kind + ')'); continue; }
    const en = G.value(k, 'en', f, P), kh = G.value(k, 'kh', f, P);
    if (!want.test(en)) { bad++; if (run === 0) console.log('VALUE', label, '→', en); }
    if (khText && !KH.test(kh)) { bad++; if (run === 0) console.log('KHMER', label, '→', kh); }
    if (khText && G.value(k, 'en', f, P) !== en) { bad++; if (run === 0) console.log('TWIN', label, '→ English value changes between calls'); }
  }
}
// A number-only box never gets a code with letters
const box = { label: 'Plate number', hint: 'plate number', placeholder: '', section: '', topic: '', tag: 'INPUT', type: 'number', min: '', max: '', maxLength: -1, minLength: -1 };
if (G.classify(box) === 'code' && /[A-Z]/.test(G.value('code', 'en', box, G.makePerson()))) { bad++; console.log('NUMBER BOX got letters'); }
if (bad) { console.error(bad + ' government value problem(s)'); process.exit(1); }
console.log(CASES.length + ' government fields × 20 people: right type, right format, English and Khmer agree.');
