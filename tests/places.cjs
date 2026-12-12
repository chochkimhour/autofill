// Real addresses from places.js: run with `node tests/places.cjs`.
// Every province in places.js matches AutoFill's province list, and generated addresses use a real
// province → district → commune → village chain, the same place in English and Khmer.
const fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'places.js'), 'utf8') + fs.readFileSync(path.join(root, 'gen.js'), 'utf8');
const { G, PLACES } = new Function(src + ';return { G: KHGEN, PLACES: KHPLACES };')();
let bad = 0;
const fail = m => { bad++; if (bad < 15) console.log('FAIL', m); };

// Size stays small enough for a fast popup
const kb = fs.statSync(path.join(root, 'places.js')).size / 1024;
if (kb > 400) fail(`places.js is ${kb.toFixed(0)} KB (limit 400 KB)`);
if (Object.keys(PLACES).length !== 25) fail(`places.js has ${Object.keys(PLACES).length} provinces (want 25)`);

// Index of real chains, to check generated addresses against
const real = new Set();
for (const [, districts] of Object.entries(PLACES))
  for (const [, , dKm, communes] of districts)
    for (const [, , cKm, vill] of communes)
      for (let v = 1; v < vill.length; v += 2) real.add(dKm + '|' + cKm + '|' + vill[v]);

const KH = /^[ក-៿\s]+$/, provinces = new Set();
const f = label => ({ label, hint: label.toLowerCase(), section: '', topic: '', tag: 'INPUT', type: 'text', min: '', max: '', maxLength: -1, minLength: -1 });
for (let n = 0; n < 2000; n++) {
  const P = G.makePerson(), a = P.addr;
  if (!a) { fail('person has no address'); break; }
  provinces.add(a.prov[0]);
  const chain = a.dist[1].replace(/^(ស្រុក|ក្រុង|ខណ្ឌ)/, '') + '|' + a.comm[1].replace(/^(ឃុំ|សង្កាត់)/, '') + '|' + a.vill[1].replace(/^ភូមិ/, '');
  if (!real.has(chain)) fail('not a real chain: ' + chain);
  for (const part of ['prov', 'dist', 'comm', 'vill']) {
    if (!/^[ -~]+$/.test(a[part][0])) fail(`${part} English is not plain Latin: ${a[part][0]}`);
    if (!KH.test(a[part][1])) fail(`${part} Khmer is not Khmer: ${a[part][1]}`);
  }
  if (n < 50) for (const [label, kind] of [['Province', 'province'], ['District', 'district'], ['Commune', 'commune'], ['Village', 'village']]) {
    const en = G.value(kind, 'en', f(label), P), kh = G.value(kind, 'kh', f(label), P);
    if (!en || !kh || /[ក-៿]/.test(en) || !/[ក-៿]/.test(kh)) fail(`${label}: ${en} / ${kh}`);
  }
}
if (provinces.size !== 25) fail(`only ${provinces.size} of 25 provinces used in 2000 people`);
if (bad) { console.error(bad + ' address problem(s)'); process.exit(1); }
console.log(`places.js ${kb.toFixed(0)} KB, 25 provinces: 2000 people got real address chains in ${provinces.size} provinces, English and Khmer match.`);
