const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
function formatter(language) {
  const context = vm.createContext({
    chrome: { extension: {}, storage: {} },
    localStorage: { getItem: () => language },
    document: { documentElement: { setAttribute() {} }, addEventListener() {} }
  });
  for (const file of ['reports.js', 'i18n.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
  }
  return vm.runInContext('runs => RunReports.format(runs, I18N.t)', context);
}

// The three runs from the published local demo, originally recorded by v3.3.0.
const stamp = seconds => '2026-12-04T05:01:' + seconds + 'Z';
const event = (time, step, action, details = {}) => ({ at: stamp(time), step, action, details });
const fields = (time, n) => event(time, 1, 'reportFields', {
  scanned: 2, attempted: n, filled: n, failed: 0, filledTypes: n ? 'text × 1' : ''
});
const demo = { mode: 'allSteps', site: '127.0.0.1/application/register/demo-form', version: '3.3.0' };
const runs = [
  { ...demo, started: stamp('12.257'), ended: stamp('13.284'), status: 'wizardInvalid',
    events: [fields('13.278', 1), event('13.283', 1, 'reportValidation', { invalid: 1, missing: 0 }), event('13.284', 1, 'reportLastStep')] },
  { ...demo, started: stamp('11.323'), ended: stamp('11.957'), status: 'wizardReview',
    events: [fields('11.332', 0), event('11.951', 1, 'reportAdvanced'), event('11.956', 2, 'reportLastStep')] },
  { ...demo, mode: 'stepByStep', started: stamp('10.349'), ended: stamp('11.288'), status: 'reportDone',
    events: [fields('11.284', 1)] }
];

const en = formatter('en');
const kh = formatter('kh');
const example = en(runs);
assert.match(example, /2 of 3 runs finished without problems/);
assert.match(example, /⚠️ Needs attention \*\*1\*\* · ✅ Ready for review \*\*1\*\* · ✅ Completed \*\*1\*\*/);
assert.match(example, /Why: Paused\. Check the required or invalid fields\./);
assert.match(example, /✅ Ready for review \| 2026-12-04 05:01:11 \| All steps \| .* \| 2 \| 0 \/ 0 \| 0 \| 0\.6 s \|/);
assert.match(example, /Invalid fields: 1 · Empty required fields: 0/);
assert.match(example, /Submit the form yourself/);
assert.match(kh(runs), /សេចក្ដីសង្ខេប/);
assert.match(kh(runs), /ទិដ្ឋភាពទូទៅ/);
assert.match(en([]), /Run a fill to start your log/);
assert.match(en([{ ...demo, mode: 'reportShortcut', events: [] }]), /⏳ No final outcome recorded \| — \| Keyboard shortcut/);
// Labels of fields that need checking are listed; values never are.
assert.match(en([{ ...runs[0], fields: ['Phone *', 'Email'] }]), /Fields to check: Phone \\\* · Email/);
const retry = { ...runs[0], ended: '2026-12-05T00:00:00.000Z', events: [
  fields('13.278', 1), event('13.280', 1, 'reportFields', { scanned: 2, attempted: 1, filled: 0, failed: 1, failedRows: '#2 <select>', failedLabels: 'Province' })
] };
assert.match(en([retry]), /\| 1 \/ 2 \| 1 \|/);
assert.match(en([retry]), /#2 &lt;select&gt;/);
assert.match(en([retry]), /Fields to check: Province/);
assert.match(en([retry]), /2026-12-05 00:00:00 · Run ended/);

const samplePath = path.join(root, 'test-run-example.md');
if (process.argv.includes('--write-example')) fs.writeFileSync(samplePath, example);
assert.equal(fs.readFileSync(samplePath, 'utf8').replace(/\r\n/g, '\n'), example.replace(/\r\n/g, '\n'));
console.log('English and Khmer summary checks passed. Example matches the exported Markdown.');
