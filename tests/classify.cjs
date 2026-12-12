// Field-type accuracy: common English and Khmer labels (with their section heading) → expected kind.
// Run: node tests/classify.cjs   (prints every miss and the accuracy; exits 1 on any miss)
const fs = require('node:fs');
const path = require('node:path');
const G = new Function(fs.readFileSync(path.join(__dirname, '..', 'gen.js'), 'utf8') + ';return KHGEN;')();

// [label, expected kind, section heading = '', input type = 'text', tag = 'INPUT']
const CASES = [
  // people
  ['First name', 'first'], ['Given name', 'first'], ['Last name', 'last'], ['Surname', 'last'], ['Family name', 'last'],
  ['Full name', 'fullname'], ['Name', 'fullname'], ['Applicant name', 'fullname'], ['Your name', 'fullname'],
  ['គោត្តនាម', 'last'], ['នាមខ្លួន', 'first'], ['គោត្តនាម និងនាម (ខ្មែរ)', 'fullname'], ['គោត្តនាម និងនាម (ឡាតាំង)', 'fullname'],
  ['ឈ្មោះ', 'fullname'], ['ឈ្មោះពេញ', 'fullname'], ['ឈ្មោះអ្នកស្នើសុំ', 'fullname'],
  ["Father's name", 'parent'], ["Mother's name", 'parent'], ['Spouse name', 'parent'], ['Emergency contact name', 'parent'],
  ['ឈ្មោះឪពុក', 'parent'], ['ឈ្មោះម្តាយ', 'parent'], ['ឈ្មោះប្តី/ប្រពន្ធ', 'parent'],
  ['Gender', 'gender'], ['Sex', 'gender'], ['ភេទ', 'gender'],
  ['Date of birth', 'dob', '', 'date'], ['Birth date', 'dob'], ['ថ្ងៃខែឆ្នាំកំណើត', 'dob'], ['កាលបរិច្ឆេទកំណើត (ខែ-ថ្ងៃ-ឆ្នាំ)', 'dob'],
  ['Age', 'age', '', 'number'], ['អាយុ', 'age'],
  ['Nationality', 'nation'], ['សញ្ជាតិ', 'nation'], ['Ethnicity', 'ethnic'], ['ជនជាតិ', 'ethnic'],
  ['Occupation', 'job'], ['Job title', 'job'], ['Position', 'job'], ['តួនាទី/មុខតំណែង', 'job'], ['មុខរបរ', 'job'],
  // contact
  ['Email', 'email'], ['Email address', 'email'], ['អាសយដ្ឋានអ៊ីមែល', 'email'],
  ['Phone', 'phone'], ['Mobile number', 'phone'], ['Telephone', 'phone'], ['លេខទូរស័ព្ទ', 'phone'], ['Phone', 'phone', '', 'tel'],
  ['Website', 'url'], ['គេហទំព័រ', 'url'],
  // identity documents
  ['National ID number', 'nid'], ['ID card number', 'nid'], ['លេខអត្តសញ្ញាណបណ្ណ', 'nid'],
  ['Passport number', 'passport'], ['លេខលិខិតឆ្លងដែន', 'passport'],
  ['Issue date', 'issuedate', '', 'date'], ['Date of issue', 'issuedate', '', 'date'],
  ['License number', 'license'], ['Business registration no', 'license'], ['TIN', 'license'], ['លេខអាជ្ញាប័ណ្ណ', 'license'],
  // address
  ['Province', 'province'], ['រាជធានី/ខេត្ត', 'province'], ['District', 'district'], ['ក្រុង/ស្រុក/ខណ្ឌ', 'district'],
  ['Commune', 'commune'], ['ឃុំ/សង្កាត់', 'commune'], ['Village', 'village'], ['ភូមិ', 'village'],
  ['Street', 'street'], ['ផ្លូវ', 'street'], ['House number', 'house'], ['ផ្ទះលេខ/អាគារ', 'house'],
  ['Address', 'address'], ['Current address', 'address'], ['អាសយដ្ឋាន', 'address'], ['Postal code', 'zip'], ['ZIP', 'zip'],
  ['Country', 'country'], ['ប្រទេស', 'country'],
  // organisation and money
  ['Company name', 'company'], ['Organization', 'company'], ['ឈ្មោះក្រុមហ៊ុន', 'company'], ['Employer', 'company'],
  ['Project name', 'project'], ['ឈ្មោះគម្រោង', 'project'],
  ['Salary', 'amount'], ['Amount', 'amount'], ['Price', 'amount'], ['តម្លៃ', 'amount'], ['ទឹកប្រាក់', 'amount'],
  ['Quantity', 'quantity'], ['Qty', 'quantity'], ['បរិមាណ', 'quantity'],
  ['Product name', 'product'], ['ឈ្មោះផលិតផល', 'product'], ['Brand', 'brand'], ['Color', 'color'], ['ពណ៌', 'color'],
  ['Username', 'username'], ['Password', 'password'], ['ពាក្យសម្ងាត់', 'password'],
  ['Description', 'text', '', 'text', 'TEXTAREA'], ['Remarks', 'text'], ['Reason', 'text'], ['ពិពណ៌នា', 'text'], ['មូលហេតុ', 'text'],
  ['Latitude', 'geo'], ['Longitude', 'geo'], ['GPS coordinates', 'geo'], ['រយៈទទឹង', 'geo'],
  // context: the section heading decides what a bare "name" is
  ['ឈ្មោះខ្មែរ', 'species', 'បញ្ជីឧបសម្ព័ន្ធសត្វព្រៃ'], ['ឈ្មោះឡាតាំង', 'species', 'បញ្ជីឧបសម្ព័ន្ធសត្វព្រៃ'],
  ['ឈ្មោះវិទ្យាសាស្ត្រ', 'species', 'បញ្ជីឧបសម្ព័ន្ធសត្វព្រៃ'], ['Scientific name', 'species'],
  ['Name', 'species', 'Animals'], ['Name', 'species', 'Plant list'], ['Common name', 'species', 'Wildlife'],
  ['Name', 'fullname', 'Applicant information'], ['ឈ្មោះ', 'fullname', 'ព័ត៌មានអ្នកស្នើសុំ'],
  ['Owner name', 'fullname', 'Animals'], ['ឈ្មោះម្ចាស់សត្វ', 'fullname', 'បញ្ជីសត្វ'],
  ['គោត្តនាម និងនាម', 'fullname', 'ព័ត៌មានអ្នកថែរក្សាសត្វព្រៃ'],
  ['ចំនួន (ក្បាល)', 'number', 'បញ្ជីឧបសម្ព័ន្ធសត្វព្រៃ', 'number'],
  // people lists stay people
  ['Name', 'fullname', 'Family members'], ['ឈ្មោះ', 'fullname', 'សមាជិកគ្រួសារ'], ['Name', 'fullname', 'Board of directors'],
  ['Child name', 'fullname'], ['Contact person', 'parent'], ['Guardian name', 'parent'], ['ឈ្មោះអ្នកតំណាង', 'parent'],
  // other sites: e-commerce, banking, education, health, travel, vehicles
  ['Card holder name', 'fullname'], ['Billing address', 'address'], ['Shipping address', 'address'], ['Address line 1', 'address'],
  ['City', 'province'], ['State / Province', 'province'], ['Zip / Postal code', 'zip'],
  ['Company', 'company'], ['Organisation name', 'company'], ['School name', 'company'], ['University', 'company'],
  ['Bank name', 'company'], ['Hospital', 'company'],
  ['Account name', 'username'], ['Confirm password', 'password'], ['Repeat email', 'email'],
  ['Mobile', 'phone'], ['Contact number', 'phone'], ['WhatsApp number', 'phone'], ['លេខទំនាក់ទំនង', 'phone'],
  ['Start date', 'dob', '', 'date'], ['End date', 'dob', '', 'date'], ['Expiry date', 'dob', '', 'date'], ['កាលបរិច្ឆេទផុតកំណត់', 'dob'],
  ['Comments', 'text'], ['Message', 'text'], ['Additional notes', 'text'], ['Purpose of visit', 'text'], ['កំណត់សម្គាល់', 'text'],
  ['Unit price', 'amount'], ['Total amount', 'amount'], ['Budget (USD)', 'amount'], ['Monthly income', 'amount'],
  ['Number of employees', 'number', '', 'number'], ['Area (hectares)', 'number', '', 'number'],
  ['Item name', 'product'], ['Goods description', 'product'],
  ['Vehicle brand', 'brand'], ['Plate number', 'code'], ['Reference number', 'code'], ['លេខយោង', 'code'],
  ['Tree name', 'species'], ['ឈ្មោះរុក្ខជាតិ', 'species'], ['Species', 'species'], ['ប្រភេទសត្វ', 'species'],
  ['Name', 'species', 'Seedlings'], ['Name', 'species', 'Livestock'],
  ['Pet name', 'species'],
];

let miss = 0;
for (const [label, want, section = '', type = 'text', tag = 'INPUT'] of CASES) {
  const f = { type, tag, label, hint: label.toLowerCase(), section, topic: '' };
  const got = G.contextKind(G.classify(f), f);
  if (got !== want) { miss++; console.log(`MISS  ${label}${section ? '  [' + section + ']' : ''}  → ${got}  (want ${want})`); }
}
console.log(`${CASES.length - miss}/${CASES.length} correct (${(100 * (CASES.length - miss) / CASES.length).toFixed(1)}%)`);
process.exit(miss ? 1 : 0);
