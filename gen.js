// Shared data + generators (used by the page script and the popup).
var KHGEN = (function () {
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const num = n => Array.from({ length: n }, (_, i) => (i === 0 ? 1 + Math.floor(Math.random() * 9) : Math.floor(Math.random() * 10))).join('');
  const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const khDigits = s => String(s).replace(/\d/g, d => '០១២៣៤៥៦៧៨៩'[d]);

  // Index-aligned lists: en[i] is the Latin spelling of kh[i].
  // [Latin, Khmer, gender] gender: 0 = male, 1 = female (so gender, titles and names always match).
  // Only names clearly used for one gender: unisex names (Sophea, Sokha, Vanna, Chantha, Phalla…) are left out.
  const FIRST = [
    // Clearly male names
    ['Dara','ដារ៉ា',0],['Rithy','រិទ្ធី',0],['Visal','វិសាល',0],['Piseth','ពិសិដ្ឋ',0],['Sokhom','សុខុម',0],['Vibol','វិបុល',0],['Kosal','កុសល',0],
    ['Monyrath','មុនីរ័ត្ន',0],['Vuthy','វុឌ្ឍី',0],['Rotha','រដ្ឋា',0],['Bunthoeun','ប៊ុនធឿន',0],['Narith','ណារិទ្ធ',0],['Somnang','សំណាង',0],
    ['Chamroeun','ចំរើន',0],['Seyha','សីហា',0],['Vichea','វិជ្ជា',0],['Virak','វីរៈ',0],['Pheakdey','ភក្ដី',0],['Makara','មករា',0],['Bunna','ប៊ុនណា',0],
    // Clearly female names
    ['Bopha','បុប្ផា',1],['Chenda','ចិន្តា',1],['Sreymom','ស្រីមុំ',1],['Kanha','កញ្ញា',1],['Rachana','រចនា',1],['Leakhena','លក្ខិណា',1],
    ['Sreyneang','ស្រីនាង',1],['Nimol','និមល',1],['Pisey','ពិសី',1],['Davy','ដាវី',1],['Sokunthea','សុគន្ធា',1],['Kunthea','គន្ធា',1],['Malis','ម្លិះ',1],
    ['Theary','ធារី',1],['Thida','ធីតា',1],['Sreypov','ស្រីពៅ',1],['Channary','ចាន់ណារី',1],['Mealea','មាលា',1],['Sreynich','ស្រីនិច',1],['Sreyleak','ស្រីល័ក្ខ',1]];
  const LAST = [['Chan','ចាន់'],['Sok','សុខ'],['Kim','គឹម'],['Heng','ហេង'],['Meas','មាស'],['Long','ឡុង'],['Phan','ផាន'],['Nget','ងេត'],['Chea','ជា'],['Ouk','អ៊ុក'],
    ['Seng','សេង'],['Keo','កែវ'],['Lim','លឹម'],['Ly','លី'],['Touch','ទូច'],['Prak','ប្រាក់'],['Hun','ហ៊ុន'],['Mao','ម៉ៅ'],['Yim','យឹម'],['Sam','សំ'],
    ['Pen','ប៉ែន'],['Hem','ហែម'],['Chhim','ឈឹម'],['Tep','ទេព'],['Nuon','នួន'],
    ['Chhun','ឈុន'],['Chhay','ឆាយ'],['Chheang','ឈាង'],['Chhoeun','ឈឿន'],['Chhon','ឆុន'],['Chin','ជិន'],
    ['Chuon','ជួន'],['Eng','អេង'],['Hak','ហាក់'],['Heang','ហ៊ាង'],['Him','ហ៊ីម'],['Ho','ហូ'],
    ['Hong','ហុង'],['Hout','ហួត'],['Huot','ហ៊ួត'],['Iem','អៀម'],['Kang','កង'],['Khem','ខឹម'],
    ['Khieu','ខៀវ'],['Khun','ឃុន'],['Khuon','ឃួន'],['Kong','គង់'],['Kuy','គុយ'],['Leng','ឡេង'],
    ['Lor','ឡោ'],['Mom','ម៉ម'],['Nhem','ញ៉ែម'],['Nhim','ញឹម'],['Pich','ពេជ្រ'],['Prom','ព្រហ្ម'],
    ['Ros','រស់'],['San','សាន'],['Sar','ស'],['Sem','សែម'],['Sim','ស៊ីម'],['Suon','សួន'],
    ['Tan','តាន់'],['Thach','ថាច់'],['Van','វ៉ាន់'],['Vong','វង់']];
  const PROV = [['Phnom Penh','រាជធានីភ្នំពេញ'],['Banteay Meanchey','បន្ទាយមានជ័យ'],['Battambang','បាត់ដំបង'],['Kampong Cham','កំពង់ចាម'],['Kampong Chhnang','កំពង់ឆ្នាំង'],
    ['Kampong Speu','កំពង់ស្ពឺ'],['Kampong Thom','កំពង់ធំ'],['Kampot','កំពត'],['Kandal','កណ្ដាល'],['Koh Kong','កោះកុង'],['Kratie','ក្រចេះ'],['Mondulkiri','មណ្ឌលគិរី'],
    ['Preah Vihear','ព្រះវិហារ'],['Prey Veng','ព្រៃវែង'],['Pursat','ពោធិ៍សាត់'],['Ratanakiri','រតនគិរី'],['Siem Reap','សៀមរាប'],['Preah Sihanouk','ព្រះសីហនុ'],
    ['Stung Treng','ស្ទឹងត្រែង'],['Svay Rieng','ស្វាយរៀង'],['Takeo','តាកែវ'],['Oddar Meanchey','ឧត្តរមានជ័យ'],['Kep','កែប'],['Pailin','ប៉ៃលិន'],['Tbong Khmum','ត្បូងឃ្មុំ']];
  // Real province → district → commune combinations, so every address part belongs together.
  const PROV_OF = en => PROV.find(p => p[0] === en);
  const A = (prov, dist, comm) => ({ prov: PROV_OF(prov), dist, comm });
  const ADDR = [
    A('Phnom Penh', ['Chamkar Mon', 'ខណ្ឌចំការមន'], ['Tonle Bassac', 'សង្កាត់ទន្លេបាសាក់']),
    A('Phnom Penh', ['Daun Penh', 'ខណ្ឌដូនពេញ'], ['Phsar Thmei Ti Muoy', 'សង្កាត់ផ្សារថ្មីទី១']),
    A('Phnom Penh', ['Toul Kork', 'ខណ្ឌទួលគោក'], ['Teuk Laak Ti Muoy', 'សង្កាត់ទឹកល្អក់ទី១']),
    A('Phnom Penh', ['Boeng Keng Kang', 'ខណ្ឌបឹងកេងកង'], ['Olympic', 'សង្កាត់អូឡាំពិក']),
    A('Phnom Penh', ['Sen Sok', 'ខណ្ឌសែនសុខ'], ['Phnom Penh Thmei', 'សង្កាត់ភ្នំពេញថ្មី']),
    A('Phnom Penh', ['Chbar Ampov', 'ខណ្ឌច្បារអំពៅ'], ['Prek Pra', 'សង្កាត់ព្រែកប្រា']),
    A('Phnom Penh', ['Mean Chey', 'ខណ្ឌមានជ័យ'], ['Stueng Mean Chey', 'សង្កាត់ស្ទឹងមានជ័យ']),
    A('Phnom Penh', ['Russey Keo', 'ខណ្ឌឫស្សីកែវ'], ['Toul Sangke', 'សង្កាត់ទួលសង្កែ']),
    A('Siem Reap', ['Siem Reap City', 'ក្រុងសៀមរាប'], ['Svay Dankum', 'សង្កាត់ស្វាយដង្គំ']),
    A('Siem Reap', ['Angkor Thom', 'ស្រុកអង្គរធំ'], ['Nokor Thum', 'ឃុំនគរធំ']),
    A('Siem Reap', ['Puok', 'ស្រុកពួក'], ['Puok', 'ឃុំពួក']),
    A('Battambang', ['Battambang City', 'ក្រុងបាត់ដំបង'], ['Svay Por', 'សង្កាត់ស្វាយប៉ោ']),
    A('Battambang', ['Moung Ruessei', 'ស្រុកមោងឫស្សី'], ['Moung', 'ឃុំមោង']),
    A('Kandal', ['Kien Svay', 'ស្រុកកៀនស្វាយ'], ['Koki', 'ឃុំគគីរ']),
    A('Kandal', ['Ponhea Leu', 'ស្រុកពញាឮ'], ['Ponhea Leu', 'ឃុំពញាឮ']),
    A('Takeo', ['Bati', 'ស្រុកបាទី'], ['Trapeang Sab', 'ឃុំត្រពាំងសាប']),
    A('Kampong Cham', ['Kampong Cham City', 'ក្រុងកំពង់ចាម'], ['Veal Vong', 'សង្កាត់វាលវង់']),
    A('Kampot', ['Kampot City', 'ក្រុងកំពត'], ['Kampong Kandal', 'សង្កាត់កំពង់កណ្ដាល'])];
  // Rural villages (city sangkats use numbered villages instead)
  const VILL = [['Phum Thmei','ភូមិថ្មី'],['Phum Chas','ភូមិចាស់'],['Phum Kandal','ភូមិកណ្ដាល'],['Trapeang Chhuk','ភូមិត្រពាំងឈូក'],
    ['Ta Prohm','ភូមិតាព្រហ្ម'],['Kok Khleang','ភូមិគោកឃ្លាង'],['Boeung Chhuk','ភូមិបឹងឈូក'],['Spean Thmor','ភូមិស្ពានថ្ម']];
  const BLVD = [['Norodom Blvd','មហាវិថីព្រះនរោត្តម'],['Monivong Blvd','មហាវិថីព្រះមុនីវង្ស'],['Russian Blvd','មហាវិថីសហព័ន្ធរុស្ស៊ី'],['Sihanouk Blvd','មហាវិថីព្រះសីហនុ'],
    ['Mao Tse Toung Blvd','មហាវិថីម៉ៅសេទុង'],['Kampuchea Krom Blvd','មហាវិថីកម្ពុជាក្រោម'],['Hun Sen Blvd','មហាវិថីហ៊ុន សែន'],['Preah Monireth Blvd','មហាវិថីព្រះមុនីរ៉េត']];
  const CO_A = [['Angkor','អង្គរ'],['Mekong','មេគង្គ'],['Golden Lotus','ឈូកមាស'],['Khmer','ខ្មែរ'],['Tonle','ទន្លេ'],['Bayon','បាយ័ន'],['Apsara','អប្សរា'],
    ['Naga','នាគ'],['Sovann','សុវណ្ណ'],['Kampuchea','កម្ពុជា'],['Sky','មេឃ'],['Rumdul','រំដួល']];
  const CO_B = [['Tech','តិច'],['Trading','ពាណិជ្ជកម្ម'],['Solutions','សូលូសិន'],['Group','គ្រុប'],['Logistics','ដឹកជញ្ជូន'],['Construction','សំណង់'],
    ['Consulting','ប្រឹក្សា'],['Media','មេឌា'],['Foods','អាហារ'],['Energy','ថាមពល'],['Agro','កសិកម្ម'],['Finance','ហិរញ្ញវត្ថុ']];
  const JOB = [['Officer','មន្ត្រី'],['Accountant','គណនេយ្យករ'],['Engineer','វិស្វករ'],['Teacher','គ្រូបង្រៀន'],['Manager','អ្នកគ្រប់គ្រង'],['Director','នាយក'],
    ['Nurse','គិលានុបដ្ឋាក'],['Doctor','វេជ្ជបណ្ឌិត'],['Sales Executive','មន្ត្រីលក់'],['Software Developer','អ្នកអភិវឌ្ឍកម្មវិធី'],['Secretary','លេខាធិការ'],
    ['Farmer','កសិករ'],['Driver','អ្នកបើកបរ'],['Student','និស្សិត'],['Business Owner','ម្ចាស់អាជីវកម្ម'],['Project Coordinator','អ្នកសម្របសម្រួលគម្រោង']];
  const TXT = {
    en: { a: ['Requesting approval for', 'Application submitted for', 'Please process the request for', 'Follow-up on', 'Supporting note for', 'Information update regarding'],
          b: ['the annual training program', 'a new business license', 'staff registration', 'the second quarter report', 'a change of address', 'the community project', 'equipment purchase', 'document verification'],
          c: ['All documents are attached.', 'Please contact me if more details are needed.', 'Thank you for your support.', 'This is test data only.', 'Reviewed by the team lead.'] },
    kh: { a: ['សូមស្នើសុំការអនុម័តសម្រាប់', 'ពាក្យស្នើសុំបានដាក់សម្រាប់', 'សូមដំណើរការសំណើសម្រាប់', 'ការតាមដានលើ', 'កំណត់សម្គាល់សម្រាប់', 'ការធ្វើបច្ចុប្បន្នភាពព័ត៌មានអំពី'],
          b: ['កម្មវិធីបណ្តុះបណ្តាលប្រចាំឆ្នាំ', 'អាជ្ញាប័ណ្ណអាជីវកម្មថ្មី', 'ការចុះឈ្មោះបុគ្គលិក', 'របាយការណ៍ត្រីមាសទីពីរ', 'ការប្តូរអាសយដ្ឋាន', 'គម្រោងសហគមន៍', 'ការទិញសម្ភារៈ', 'ការផ្ទៀងផ្ទាត់ឯកសារ'],
          c: ['ឯកសារទាំងអស់ត្រូវបានភ្ជាប់', 'សូមទាក់ទងខ្ញុំ ប្រសិនបើត្រូវការព័ត៌មានបន្ថែម', 'សូមអរគុណចំពោះការគាំទ្រ', 'នេះជាទិន្នន័យសាកល្បងតែប៉ុណ្ណោះ', 'បានពិនិត្យដោយប្រធានក្រុម'] } };
  const WORD = { en: ['Sample', 'Testing', 'Demo', 'General', 'Standard', 'Pilot', 'Draft', 'Review'], kh: ['គំរូ', 'សាកល្បង', 'ទូទៅ', 'ស្តង់ដារ', 'ព្រាង', 'ពិនិត្យ'] };
  const GENDER = { en: ['Male', 'Female'], kh: ['ប្រុស', 'ស្រី'] };
  const li = L => (L === 'kh' ? 1 : 0);
  const pk = (list, L) => pick(list)[li(L)];
  const D = { en: { province: PROV.map(x => x[0]), gender: GENDER.en }, kh: { province: PROV.map(x => x[1]), gender: GENDER.kh } };
  const structuredKinds = new Set(['email', 'password', 'phone', 'url', 'dob', 'issuedate', 'nid', 'passport', 'age', 'zip', 'amount', 'quantity', 'username', 'code', 'number']);
  const usesFieldFormat = kind => structuredKinds.has(kind);
  function validGeneratedScript(value, lang, kind) {
    if (!value.trim() || /[\u0E00-\u0E7F]/u.test(value)) return false;
    if (lang !== 'kh' || usesFieldFormat(kind)) return true;
    // Require a Khmer base letter. Allow Khmer marks, digits, spacing and punctuation in the rest.
    return /[\u1780-\u17B3]/u.test(value) &&
      !/[^\p{Script=Khmer}\p{P}\s0-9\u200B-\u200D]/u.test(value);
  }

  const ISSUE_DATE = /(?:issu(?:e|ed|ance)|receipt|permit|document)\s*date|date\s*(?:of\s*)?issu|issued\s*on|ថ្ងៃចេញ|ចេញថ្ងៃ|កាលបរិច្ឆេទចេញ|កាលបរិច្ឆេទ.*(?:បង្កាន់ដៃ|លិខិតអនុញ្ញាត)/;
  // A label that asks for BOTH names ("គោត្តនាម និងនាម", "Surname and given name", "First & last name") is a full name,
  // even when the field's name/id says "last" or "surname".
  const BOTH_NAMES = /(?:គោត្តនាម|គោត្រនាម|គោតនាម|នាមត្រកូល)\s*(?:និង|&|\/|,)\s*(?:នាមខ្លួន|នាម)|(?:sur|last|family)\s*name\s*(?:and|&|\/|,)\s*(?:first|given)?\s*names?|(?:first|given)\s*name\s*(?:and|&|\/|,)\s*(?:last|sur|family)?\s*names?|full\s*name/i;
  // Field kinds, in priority order: [kind, label shown in popup, regex on field hints]
  const genderHint = /gender|\bsex\b|(?<!ប្រ)ភេទ/i;
  const GEO = /\bgeo(?:location)?\b|coordinates?|\blat(?:itude)?\b|\blo?ng(?:itude)?\b|\bgps\b|map (?:point|location|pin)|location point|កូអរដោនេ|រយៈទទឹង|រយៈបណ្[តដ]ោយ|ផែនទី/;
  // Cambodia: each province's capital town (lat, lng[, spread]); else Phnom Penh.
  // Coastal towns get a smaller spread so the point stays on land.
  const CENTRES = {
    'Phnom Penh': [11.5564, 104.9282], 'Banteay Meanchey': [13.5859, 102.9737], 'Battambang': [13.0957, 103.2022],
    'Kampong Cham': [11.9934, 105.4635], 'Kampong Chhnang': [12.2505, 104.6666], 'Kampong Speu': [11.4533, 104.5209],
    'Kampong Thom': [12.7111, 104.8887], 'Kampot': [10.6104, 104.1815, .02], 'Kandal': [11.4550, 104.9450],
    'Koh Kong': [11.6153, 102.9838, .015], 'Kratie': [12.4881, 106.0188], 'Mondulkiri': [12.4558, 107.1881],
    'Preah Vihear': [13.8058, 104.9800], 'Prey Veng': [11.4868, 105.3253], 'Pursat': [12.5388, 103.9192],
    'Ratanakiri': [13.7394, 106.9873], 'Siem Reap': [13.3633, 103.8564], 'Preah Sihanouk': [10.6290, 103.5250, .015],
    'Stung Treng': [13.5259, 105.9683], 'Svay Rieng': [11.0879, 105.7993], 'Takeo': [10.9908, 104.7850],
    'Oddar Meanchey': [14.1818, 103.5176], 'Kep': [10.4900, 104.3200, .01], 'Pailin': [12.8489, 102.6093],
    'Tbong Khmum': [11.9126, 105.6533] };
  function geoValue(f, ad) {
    const [lat0, lng0, spread = .06] = CENTRES[ad?.prov?.[0]] || CENTRES['Phnom Penh'];
    const lat = (lat0 + (Math.random() - .5) * spread).toFixed(6), lng = (lng0 + (Math.random() - .5) * spread).toFixed(6);
    const h = f.hint || '';
    const onlyLat = /latitude|\blat\b|រយៈទទឹង/.test(h) && !/longitude|\blo?ng\b|រយៈបណ្[តដ]ោយ/.test(h);
    const onlyLng = /longitude|\blo?ng\b|រយៈបណ្[តដ]ោយ/.test(h) && !/latitude|\blat\b|រយៈទទឹង/.test(h);
    if (onlyLat) return lat;
    if (onlyLng) return lng;
    const sample = /-?\d{1,3}\.\d+\s*([,;/ ])\s*-?\d{1,3}\.\d+/.exec((f.placeholder || '') + ' ' + (f.current || ''));
    return lat + (sample ? (sample[1] === ' ' ? ' ' : sample[1] + ' ') : ', ') + lng;
  }
  const RULES = [
    ['email', 'Email', /e-?mail|អ៊ីមែល/],
    ['password', 'Password', /password|passwd|pwd|ពាក្យសម្ងាត់/],
    ['phone', 'Phone', /phone|mobile|tel\b|telephone|contact.?(?:no|number)|whatsapp|telegram|viber|ទូរស័ព្ទ|លេខទំនាក់ទំនង/],
    ['url', 'Website', /website|url|link|គេហទំព័រ/],
    // Map points: "lat, long", latitude / longitude, GPS, coordinates, a box filled from a map
    ['geo', 'Coordinates', GEO],
    ['issuedate', 'Issue date', ISSUE_DATE],
    ['dob', 'Date', /dob|birth|(?<![a-z])dates?(?![a-z])|(?<!សព្វ|ប្រចាំ)ថ្ងៃ|កាលបរិច្ឆេទ/],   // not សព្វថ្ងៃ (current), ប្រចាំថ្ងៃ (daily), candidate, update
    // Business licence / registration / permit / tax numbers (not their dates, which matched above)
    ['license', 'Licence / Reg. no.', /licen[cs]e|permit\s*(?:no|number|#)|registration\s*(?:no|number|#|id)|reg\.?\s*no|\bvat(?:in)?\b|\btin\b|tax\s*(?:id|no|number|identification)|អាជ្ញាប័ណ្ណ|ប័ណ្ណអាជីវកម្ម|ចុះបញ្ជី(?:ពាណិជ្ជកម្ម|ក្រុមហ៊ុន|អាជីវកម្ម)?|លេខបញ្ជី|វិញ្ញាបនបត្រ|លិខិតអនុញ្ញាត|(?<!ប្រ)ពន្ធ(?:ដារ)?|អតប/],
    ['nid', 'National ID', /national.?id|id.?card|\bnid\b|identity|អត្តសញ្ញាណ/],
    ['passport', 'Passport', /passport|លិខិតឆ្លងដែន/],
    ['age', 'Age', /\bage\b|អាយុ/],
    ['zip', 'Postal code', /zip|postal|post.?code/],
    ['amount', 'Amount', /salary|amount|price|fee|budget|income|ទឹកប្រាក់|ប្រាក់ខែ|តម្លៃ|ចំណូល/],
    ['username', 'Username', /user.?name|login|account.?name/],
    ['quantity', 'Quantity', /\b(?:quantity|qty)\b|បរិមាណ/],
    // Product / item names on any site (not product codes, IDs or barcodes)
    ['product', 'Product name', /products?(?!\s*(?:code|id|no\b|number|sku|barcode))|\bitems?\s*(?:name|description)|\bgoods\b|commodit|merchandise|timber species|ផលិតផល|ទំនិញ|ផលព្រៃឈើ|អនុផល|ប្រភេទឈើ|ឈ្មោះឈើ|(?:ឈ្មោះ|name)\s*(?:of\s*)?(?:the\s*)?(?:គ្រឿងចក្រ|យានយន្ត|ម៉ាស៊ីន|machine|machinery|vehicle|equipment)|(?:machine|machinery|vehicle|equipment)\s*name/],   // a machine's name is not a person's name
    ['brand', 'Brand', /\bbrand\b|ម៉ាក/],
    ['color', 'Color', /\bcolou?r\b|(?<!ពិ)ពណ៌(?!នា)/],   // not ពិពណ៌នា / ពណ៌នា (describe), which contain ពណ៌
    ['first', 'First name', /first|given|\bf ?name\b|នាមខ្លួន/],
    ['last', 'Last name', /last.?name|family|surname|\bl ?name\b|នាមត្រកូល|គោត្តនាម|គោត្រនាម/],
    ['parent', 'Other person name', /father|mother|spouse|husband|wife|guardian|representative|witness|guarantor|emergency|contact person|ឪពុក|ម្ដាយ|ម្តាយ|ប្តី|ប្រពន្ធ|ស្វាមី|ភរិយា|អាណាព្យាបាល|តំណាង|សាក្សី|អ្នកធានា|ទំនាក់ទំនងបន្ទាន់|អ្នកទំនាក់ទំនង/],
    // The name of a project / concession is not a person's name
    ['project', 'Project name', /(?:ឈ្មោះ|name|title).{0,20}(?:គម្រោង|សម្បទាន|project|concession)|(?:គម្រោង|សម្បទាន|project|concession).{0,20}(?:ឈ្មោះ|name|title)/],
    // a company's NAME (not its address, phone, email or location, which have their own rules below/above)
    ['company', 'Company', /^(?!.*(?:address|street|location|phone|e-?mail|អាសយដ្ឋាន|ទីតាំង|ផ្លូវ|ទូរស័ព្ទ|អ៊ីមែល)).*(?:company|organi[sz]ation|employer|institution|enterprise|school|university|college|academy|\bbank\b|hospital|clinic|ក្រុមហ៊ុន|ស្ថាប័ន|អង្គភាព|សហគ្រាស|សាលា|សាកលវិទ្យាល័យ|វិទ្យាស្ថាន|ធនាគារ|មន្ទីរពេទ្យ|គ្លីនិក)/s],
    // A scientific / botanical name is always a species (Latin binomial), whatever section it sits in
    ['species', 'Species name', /scientific|botanical|binomial|\bspecies\b|វិទ្យាសាស្ត្រ|ប្រភេទសត្វ|ប្រភេទរុក្ខជាតិ/],
    ['fullname', 'Full name',/\bname\b|full ?name|\bnames\b|ឈ្មោះ|នាម/],
    ['gender', 'Gender', genderHint],
    ['ethnic', 'Ethnicity', /ethnic|\brace\b|ជនជាតិ/],
    ['nation', 'Nationality', /nationality|citizenship|សញ្ជាតិ/],
    ['country', 'Country', /country|ប្រទេស/],   // ប្រទេស (country) is not ប្រភេទ (type)
    ['job', 'Job / Position', /position|job|occupation|designation|role|តួនាទី|មុខរបរ|មុខតំណែង/],
    ['village', 'Village', /village|\bphum\b|ភូមិ/],
    ['commune', 'Commune', /commune|sangkat|ឃុំ|សង្កាត់/],
    ['district', 'District', /district|\bkhan\b|ស្រុក|ខណ្ឌ/],
    ['province', 'Province', /province|\bcity\b|capital|ខេត្ត|រាជធានី|ក្រុង/],
    ['street', 'Street', /street|road|ផ្លូវ/],
    ['house', 'House no.', /house|ផ្ទះ/],
    ['address', 'Address', /address|location|អាសយដ្ឋាន|ទីលំនៅ|ទីតាំង/],
    ['text', 'Long text', /desc|note|remark|comment|reason|detail|purpose|message|ពិពណ៌នា|ពណ៌នា|កំណត់សម្គាល់|មូលហេតុ|ខ្លឹមសារ|សេចក្តីលម្អិត/],
    ['code', 'Number / Code', /code|number|\bno\b|លេខ/],
  ];
  const KINDS = [...RULES.map(r => [r[0], r[1]]), ['number', 'Number'], ['word', 'Short text'], ['select', 'Dropdown'], ['check', 'Checkbox'], ['radio', 'Radio'], ['file', 'Attachment'], ['skip', '— Skip —']];
  const addressLevels = ['province', 'district', 'commune', 'village'];
  const addressRules = RULES.filter(([kind]) => addressLevels.includes(kind));
  const autofillKinds = new Map(Object.entries({
    name: 'fullname', 'given-name': 'first', 'family-name': 'last', organization: 'company',
    'organization-title': 'job', 'street-address': 'address', 'postal-code': 'zip',
    country: 'country', 'country-name': 'country', email: 'email', tel: 'phone',
    url: 'url', username: 'username', 'new-password': 'password', 'current-password': 'password', sex: 'gender'
  }));
  // Section, address and contact qualifiers can precede the field token.
  const autofillToken = f => (f?.autocomplete || '').toLowerCase().trim().split(/\s+/).filter(t => t !== 'webauthn').pop();
  function addressLevel(f) {
    const rule = addressRules.find(([, , re]) => re.test(f.label.toLowerCase())) ||
      addressRules.find(([, , re]) => re.test(f.hint));
    return rule ? addressLevels.indexOf(rule[0]) : -1;
  }

  // What a list or section is about, from the label or its section heading:
  // a "name" column under "Wildlife list" is an animal's name, not a person's.
  const ANIMAL = /animal|wildlife|fauna|livestock|\bpets?\b|\bbirds?\b|reptile|mammal|សត្វ|បក្សី/i;
  const PLANT = /\bplants?\b|\btrees?\b|flora|seedling|timber|\bcrops?\b|រុក្ខជាតិ|ដើមឈើ|កូនឈើ|ដំណាំ/i;
  // What the whole form is about, read from the field's own section heading first, then the form title / page title / step name.
  // Generic boxes (description, reason, short text, organisation, product) then get values that fit that subject.
  const DOMAINS = [
    ['education', /scholarship|student|school|universit|college|course|class(?:es)?\b|enrol|admission|\bexam(?:s|inations?)?\b|training|អាហារូបករណ៍|សិស្ស|និស្សិត|(?<!សិក្ខា)សាលា|សាកលវិទ្យាល័យ|វគ្គ|ការសិក្សា|ប្រឡង|បណ្តុះបណ្តាល/i],
    ['health', /health|hospital|clinic|patient|medical|vaccin|doctor|សុខាភិបាល|មន្ទីរពេទ្យ|អ្នកជំងឺ|វ៉ាក់សាំង|វេជ្ជ|ពិនិត្យសុខភាព/i],
    ['job', /\bjobs?\b|career|vacanc|recruit|employ|hiring|resume|\bcv\b|ការងារ|ជ្រើសរើស|បេក្ខជន|ដាក់ពាក្យការងារ/i],
    ['agri', /agricultur|farm|crop|livestock|fisher|forest|plantation|wildlife|timber|កសិកម្ម|កសិករ|ដំណាំ|បសុ|នេសាទ|ព្រៃឈើ|សត្វព្រៃ/i],
    ['business', /business|licen[cs]e|permit|company|enterprise|trade|tax|invest|អាជីវកម្ម|អាជ្ញាប័ណ្ណ|ក្រុមហ៊ុន|សហគ្រាស|ពន្ធ|លិខិតអនុញ្ញាត|វិនិយោគ/i],
    ['travel', /visa|travel|immigration|\btour|hotel|booking|flight|ទិដ្ឋាការ|ធ្វើដំណើរ|អន្តោប្រវេសន៍|សណ្ឋាគារ|ទេសចរណ៍/i],
    ['event', /event|seminar|workshop|conference|webinar|meeting|forum|ព្រឹត្តិការណ៍|សិក្ខាសាលា|សន្និសីទ|កិច្ចប្រជុំ|វេទិកា/i],
    ['finance', /\bloan|\bbank|account opening|open an account|credit|insurance|saving|ប្រាក់កម្ចី|ធនាគារ|បើកគណនី|ឥណទាន|ធានារ៉ាប់រង|សន្សំ/i],
    ['support', /contact|support|feedback|complaint|inquiry|enquiry|ticket|help ?desk|ទំនាក់ទំនង|មតិយោបល់|បណ្តឹង|សាកសួរ|ជំនួយ/i]];
  // Same person + same field (its Khmer and Latin twins too) → the same sentence; different fields → different ones.
  const twinPick = (list, f, P) => {
    const field = String(f.label || '').toLowerCase().replace(/\(.*?\)|khmer|latin|english|ខ្មែរ|ឡាតាំង|អង់គ្លេស|\b(?:en|kh)\b|[*:：\s]/g, '');
    return list[Math.abs([...(String(P.id || '') + '|' + field)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % list.length];
  };
  const domainOf = f => { for (const t of [f.section, f.topic]) { const d = t && DOMAINS.find(([, re]) => re.test(t)); if (d) return d[0]; } return [f.section, f.topic].some(t => /\bappointments?\b/i.test(t)) ? 'health' : ''; };
  // [English, Khmer] per subject: why (reason / purpose), what (description / details), short (a short free-text answer)
  const DOMAIN_TEXT = {
    education: { why: [['I would like to continue my studies and improve my skills for my future career.', 'ខ្ញុំចង់បន្តការសិក្សា និងពង្រឹងជំនាញសម្រាប់អាជីពនាពេលអនាគត'], ['This program will help me support my family and my community.', 'កម្មវិធីនេះនឹងជួយខ្ញុំគាំទ្រគ្រួសារ និងសហគមន៍របស់ខ្ញុំ']],
      what: [['Final-year student with good grades and active in school volunteer work.', 'និស្សិតឆ្នាំចុងក្រោយ មានពិន្ទុល្អ និងចូលរួមការងារស្ម័គ្រចិត្តនៅសាលា']], short: [['Computer Science', 'វិទ្យាសាស្ត្រកុំព្យូទ័រ'], ['Accounting', 'គណនេយ្យ'], ['English Literature', 'អក្សរសាស្ត្រអង់គ្លេស']] },
    health: { why: [['Routine check-up and follow-up on blood pressure.', 'ពិនិត្យសុខភាពទូទៅ និងតាមដានសម្ពាធឈាម'], ['Mild fever and cough for three days.', 'គ្រុនក្តៅស្រាល និងក្អករយៈពេលបីថ្ងៃ']],
      what: [['No known allergies. Takes no regular medicine.', 'មិនមានប្រតិកម្មអាឡែស៊ី មិនប្រើថ្នាំជាប្រចាំ']], short: [['General check-up', 'ពិនិត្យសុខភាពទូទៅ'], ['Dental care', 'ថែទាំធ្មេញ'], ['Vaccination', 'ចាក់វ៉ាក់សាំង']] },
    job: { why: [['I have three years of related experience and want to grow with your team.', 'ខ្ញុំមានបទពិសោធន៍ពាក់ព័ន្ធបីឆ្នាំ ហើយចង់រីកចម្រើនជាមួយក្រុមការងាររបស់លោកអ្នក'], ['My skills match this position and I am ready to start soon.', 'ជំនាញរបស់ខ្ញុំត្រូវនឹងតំណែងនេះ ហើយខ្ញុំអាចចាប់ផ្តើមការងារបានឆាប់ៗ']],
      what: [['Worked as an administrative officer handling reports, records and customer service.', 'ធ្លាប់ធ្វើជាមន្ត្រីរដ្ឋបាល ទទួលបន្ទុករបាយការណ៍ ឯកសារ និងសេវាអតិថិជន']], short: [['Administrative Assistant', 'ជំនួយការរដ្ឋបាល'], ['Sales Officer', 'មន្ត្រីលក់'], ['IT Support', 'ជំនួយការបច្ចេកវិទ្យា']] },
    agri: { why: [['To expand rice farming and improve the family income.', 'ដើម្បីពង្រីកការដាំដុះស្រូវ និងបង្កើនប្រាក់ចំណូលគ្រួសារ'], ['To register livestock for the vaccination program.', 'ដើម្បីចុះបញ្ជីសត្វចិញ្ចឹមសម្រាប់កម្មវិធីចាក់វ៉ាក់សាំង']],
      what: [['Two hectares of rice field with a small vegetable garden near the house.', 'វាលស្រែពីរហិកតា និងសួនបន្លែតូចមួយនៅជិតផ្ទះ']], short: [['Rice farming', 'ដាំស្រូវ'], ['Cashew plantation', 'ចម្ការស្វាយចន្ទី'], ['Cattle raising', 'ចិញ្ចឹមគោ']] },
    business: { why: [['To open a small retail shop selling household goods.', 'ដើម្បីបើកហាងលក់រាយតូចមួយលក់សម្ភារៈប្រើប្រាស់ក្នុងផ្ទះ'], ['Renewal of the existing business license.', 'បន្តសុពលភាពអាជ្ញាប័ណ្ណអាជីវកម្មដែលមានស្រាប់']],
      what: [['Family business with five staff, selling groceries and daily goods.', 'អាជីវកម្មគ្រួសារមានបុគ្គលិកប្រាំនាក់ លក់គ្រឿងទេស និងទំនិញប្រចាំថ្ងៃ']], short: [['Retail shop', 'ហាងលក់រាយ'], ['Restaurant', 'ភោជនីយដ្ឋាន'], ['Garment workshop', 'រោងជាងកាត់ដេរ']] },
    travel: { why: [['Tourism: visiting temples and family for two weeks.', 'ទេសចរណ៍៖ ទស្សនាប្រាសាទ និងសាច់ញាតិរយៈពេលពីរសប្តាហ៍'], ['Business trip to attend a partner meeting.', 'ដំណើរអាជីវកម្មដើម្បីចូលរួមកិច្ចប្រជុំដៃគូ']],
      what: [['Staying at a hotel in Siem Reap, returning by air.', 'ស្នាក់នៅសណ្ឋាគារក្នុងខេត្តសៀមរាប ហើយត្រឡប់មកវិញតាមយន្តហោះ']], short: [['Tourism', 'ទេសចរណ៍'], ['Business', 'អាជីវកម្ម'], ['Visiting family', 'សួរសុខទុក្ខសាច់ញាតិ']] },
    event: { why: [['To learn new skills and meet people working in the same field.', 'ដើម្បីរៀនជំនាញថ្មី និងជួបអ្នកដែលធ្វើការក្នុងវិស័យដូចគ្នា']],
      what: [['I will attend all sessions in person.', 'ខ្ញុំនឹងចូលរួមគ្រប់វគ្គដោយផ្ទាល់']], short: [['Participant', 'អ្នកចូលរួម'], ['Speaker', 'វាគ្មិន'], ['Volunteer', 'អ្នកស្ម័គ្រចិត្ត']] },
    finance: { why: [['Loan to expand my small business and buy new equipment.', 'ប្រាក់កម្ចីដើម្បីពង្រីកអាជីវកម្មតូច និងទិញឧបករណ៍ថ្មី'], ['Opening a savings account for monthly salary.', 'បើកគណនីសន្សំសម្រាប់ទទួលប្រាក់ខែប្រចាំខែ']],
      what: [['Stable monthly income from salary and a small family shop.', 'មានប្រាក់ចំណូលប្រចាំខែទៀងទាត់ពីប្រាក់ខែ និងហាងគ្រួសារតូចមួយ']], short: [['Savings account', 'គណនីសន្សំ'], ['Business loan', 'ប្រាក់កម្ចីអាជីវកម្ម'], ['Home loan', 'ប្រាក់កម្ចីទិញផ្ទះ']] },
    support: { why: [['I could not log in to my account after changing my password.', 'ខ្ញុំមិនអាចចូលគណនីបានទេ បន្ទាប់ពីប្តូរពាក្យសម្ងាត់'], ['I would like more information about your services and prices.', 'ខ្ញុំចង់ដឹងព័ត៌មានបន្ថែមអំពីសេវាកម្ម និងតម្លៃរបស់លោកអ្នក']],
      what: [['The problem started yesterday and happens on both phone and computer.', 'បញ្ហានេះចាប់ផ្តើមកាលពីម្សិលមិញ ហើយកើតឡើងទាំងលើទូរស័ព្ទ និងកុំព្យូទ័រ']], short: [['Account problem', 'បញ្ហាគណនី'], ['General question', 'សំណួរទូទៅ'], ['Feedback', 'មតិយោបល់']] }
  };
  const subjectOf = f => {
    for (const t of [f.hint, f.section]) {   // label, then its own section heading (never the whole form's topic:
      // a wildlife permit still asks for the applicant's own name)
      const a = ANIMAL.test(t || ''), p = PLANT.test(t || '');
      if (a !== p) return a ? 'animal' : 'plant';
    }
    return '';
  };
  // Once the section is known, a person-name kind may really be the name of an animal or a plant.
  // A person tied to it (owner, keeper, applicant…) stays a person.
  function contextKind(kind, f) {
    if (!['fullname', 'word', 'species'].includes(kind)) return kind;
    if (BOTH_NAMES.test(f.label || f.hint || '') || /surname|given name|first name|last name|family name|គោត្តនាម|គោត្រនាម|នាមត្រកូល|នាមខ្លួន/i.test(f.hint || '')) return kind === 'species' ? 'fullname' : kind;
    if (kind === 'word' && !/name|ឈ្មោះ|នាម/i.test(f.hint || '')) return kind;
    if (/father|mother|owner|applicant|holder|keeper|person|ម្ចាស់|អ្នក|ឪពុក|ម្ដាយ|ម្តាយ/i.test(f.hint || '')) return kind === 'species' ? 'fullname' : kind;
    return kind === 'species' || subjectOf(f) ? 'species' : kind;
  }
  const SPECIES = {
    animal: [['ក្ងោក', 'Green peafowl', 'Pavo muticus'], ['ក្រៀល', 'Sarus crane', 'Antigone antigone'], ['ទន្សោង', 'Banteng', 'Bos javanicus'],
      ['ក្តាន់', "Eld's deer", 'Rucervus eldii'], ['ខ្លាឃ្មុំ', 'Sun bear', 'Helarctos malayanus'], ['ស្វា', 'Long-tailed macaque', 'Macaca fascicularis'],
      ['អណ្តើកភ្នំ', 'Elongated tortoise', 'Indotestudo elongata'], ['ក្រពើ', 'Siamese crocodile', 'Crocodylus siamensis'],
      ['ពស់ថ្លាន់', 'Burmese python', 'Python bivittatus'], ['ពង្រូល', 'Sunda pangolin', 'Manis javanica'], ['សេក', 'Red-breasted parakeet', 'Psittacula alexandri']],
    plant: [['ធ្នង់', 'Burmese padauk', 'Pterocarpus macrocarpus'], ['គគីរ', 'Hopea', 'Hopea odorata'], ['បេង', 'Afzelia', 'Afzelia xylocarpa'],
      ['ត្បែង', 'Dipterocarp', 'Dipterocarpus obtusifolius'], ['ស្វាយ', 'Mango', 'Mangifera indica'], ['ស្វាយចន្ទី', 'Cashew', 'Anacardium occidentale']]
  };
  // One species per person and list: the Khmer, Latin and scientific columns of a row agree.
  function speciesValue(f, L, P) {
    const list = SPECIES[subjectOf(f) || 'animal'];
    const seed = [...String(P.id || '') + '|' + (f.section || '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
    const s = list[Math.abs(seed) % list.length];
    if (/scientific|botanical|binomial|វិទ្យាសាស្ត្រ/i.test(f.hint || '')) return s[2];
    return L === 'kh' ? s[0] : s[1];
  }
  // Cambodian government forms: offices, ministries, vehicles, land and civil-status documents.
  // Each rule gives the field's kind and (when the general generator would make a poor value) its own value.
  // English and Khmer twins of one field pick the same entry (twinPick), so they say the same thing.
  const GOV_MINISTRY = [
    ['Ministry of Interior', 'ក្រសួងមហាផ្ទៃ'], ['Ministry of Commerce', 'ក្រសួងពាណិជ្ជកម្ម'],
    ['Ministry of Education, Youth and Sport', 'ក្រសួងអប់រំ យុវជន និងកីឡា'], ['Ministry of Health', 'ក្រសួងសុខាភិបាល'],
    ['Ministry of Agriculture, Forestry and Fisheries', 'ក្រសួងកសិកម្ម រុក្ខាប្រមាញ់ និងនេសាទ'],
    ['Ministry of Economy and Finance', 'ក្រសួងសេដ្ឋកិច្ច និងហិរញ្ញវត្ថុ'], ['Ministry of Public Works and Transport', 'ក្រសួងសាធារណការ និងដឹកជញ្ជូន'],
    ['Ministry of Land Management, Urban Planning and Construction', 'ក្រសួងរៀបចំដែនដី នគរូបនីយកម្ម និងសំណង់'],
    ['Ministry of Labour and Vocational Training', 'ក្រសួងការងារ និងបណ្តុះបណ្តាលវិជ្ជាជីវៈ'], ['Ministry of Environment', 'ក្រសួងបរិស្ថាន'],
  ];
  const GOV_DEPARTMENT = [
    ['Department of Administration and Finance', 'នាយកដ្ឋានរដ្ឋបាល និងហិរញ្ញកិច្ច'], ['Department of Planning', 'នាយកដ្ឋានផែនការ'],
    ['Department of Personnel', 'នាយកដ្ឋានបុគ្គលិក'], ['Department of Legal Affairs', 'នាយកដ្ឋានកិច្ចការច្បាប់'],
    ['General Department of Taxation', 'អគ្គនាយកដ្ឋានពន្ធដារ'], ['General Department of Identification', 'អគ្គនាយកដ្ឋានអត្តសញ្ញាណកម្ម'],
  ];
  const GOV_OFFICE = [
    ['Phnom Penh Capital Hall', 'សាលារាជធានីភ្នំពេញ'], ['Siem Reap Provincial Hall', 'សាលាខេត្តសៀមរាប'],
    ['Battambang Provincial Hall', 'សាលាខេត្តបាត់ដំបង'], ['Kampong Cham Provincial Hall', 'សាលាខេត្តកំពង់ចាម'],
    ['Kandal Provincial Hall', 'សាលាខេត្តកណ្តាល'], ['General Department of Identification', 'អគ្គនាយកដ្ឋានអត្តសញ្ញាណកម្ម'],
  ];
  const GOV_VEHICLE = [['Motorbike', 'ម៉ូតូ'], ['Car', 'រថយន្តទេសចរណ៍'], ['Pickup truck', 'រថយន្តភីកអាប់'], ['Truck', 'រថយន្តដឹកទំនិញ'], ['Tuk-tuk', 'រ៉ឺម៉ក']];
  const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const isNo = /\b(?:no\.?|number|num|#|code|id)\b|លេខ/;
  const GOV = [
    // [test(hint), kind, value(L, f, P) or null to let the kind's own generator answer]
    [h => /\bministry\b|ក្រសួង/.test(h) && !isNo.test(h), 'company', (L, f, P) => twinPick(GOV_MINISTRY, f, P)[li(L)]],
    [h => /\bdepartment\b|នាយកដ្ឋាន|មន្ទីរ/.test(h) && !isNo.test(h), 'company', (L, f, P) => twinPick(GOV_DEPARTMENT, f, P)[li(L)]],
    [h => /issued by|issuing (?:office|authority|unit)|អង្គភាពចេញ|ចេញដោយ|អាជ្ញាធរចេញ/.test(h), 'company', (L, f, P) => twinPick(GOV_OFFICE, f, P)[li(L)]],
    [h => /plate|ផ្លាកលេខ|ស្លាកលេខ/.test(h), 'code', () => rint(1, 3) + pick(LETTERS) + pick(LETTERS) + '-' + String(rint(0, 9999)).padStart(4, '0')],
    [h => /vehicle type|type of vehicle|ប្រភេទយានយន្ត|ប្រភេទយាន/.test(h), 'word', (L, f, P) => twinPick(GOV_VEHICLE, f, P)[li(L)]],
    [h => /land title|title deed|certificate of (?:land|ownership)|ប័ណ្ណកម្មសិទ្ធិ|វិញ្ញាបនបត្រសម្គាល់ម្ចាស់/.test(h), 'code', () => num(8) + '-' + String(rint(1, 9999)).padStart(4, '0')],
    [h => /\b(?:plot|parcel)\b|ក្បាលដី|ឡូតិ៍/.test(h) && !/area|size|ផ្ទៃ|ទំហំ/.test(h), 'code', () => String(rint(1, 9999)).padStart(4, '0')],
    [h => /(?:land|plot|parcel|house|building)\s*(?:area|size)|ផ្ទៃដី|ទំហំដី/.test(h), 'number',
      // hectares for farm land, square metres for a house plot
      (L, f) => /hectare|ហិកតា|ha/.test(govHint(f)) ? (rint(50, 2000) / 100).toFixed(2) : String(rint(8, 200) * 10)],
    [h => /civil servant|official id|អត្តលេខ(?:មន្ត្រី)?/.test(h), 'code', () => num(10)],
    [h => /family book|household book|សៀវភៅគ្រួសារ/.test(h), 'code', () => num(8)],
    [h => /resident(?:ial|ce)? book|សៀវភៅស្នាក់នៅ/.test(h), 'code', () => num(8)],
    [h => /birth certificate|សំបុត្រកំណើត/.test(h) && isNo.test(h), 'code', (L, f, P) => String(rint(1, 999)).padStart(3, '0') + '/' + new Date(P.dob).getFullYear()],
    [h => /marriage certificate|សំបុត្រអាពាហ៍ពិពាហ៍/.test(h) && isNo.test(h), 'code', () => String(rint(1, 999)).padStart(3, '0') + '/' + (new Date().getFullYear() - rint(1, 15))],
  ];
  const govHint = f => (String(f.hint || '') + ' ' + String(f.label || '')).toLowerCase();
  const govRule = f => { const h = govHint(f); return GOV.find(([test]) => test(h)) || null; };

  function classify(f) { // f: {type, tag, hint}
    const t = f.type;
    if (f.tag === 'SELECT') return 'select';
    if (t === 'checkbox') return 'check';
    if (t === 'radio') return 'radio';
    if (t === 'range') return 'number';            // slider
    if (t === 'email') return 'email';
    if (t === 'password') return 'password';
    if (t === 'tel') return 'phone';
    if (t === 'url') return 'url';
    if (t === 'date' && ISSUE_DATE.test(f.hint)) return 'issuedate';
    if (['date', 'datetime-local', 'month', 'time', 'week'].includes(t)) return 'dob';
    // A box that only takes numbers (number input, inputmode numeric/decimal, ▲▼ spin box) can only get a number-type
    // value, whatever its hidden name says (e.g. a "detail…" name on ផ្ទៃដីសរុប (ហិកតា) must not make it long text).
    const numberBox = t === 'number' || /^(?:numeric|decimal)$/.test(f.inputmode || '') || f.role === 'spinbutton';
    // A box that already shows or asks for "11.59, 104.92", or that a "pick on map" button fills
    if (f.geo || /^\s*-?\d{1,3}\.\d{3,}\s*[,;/ ]\s*-?\d{1,3}\.\d{3,}\s*$/.test(f.placeholder || f.current || '')) return 'geo';
    const gov = govRule(f);
    if (gov && (!numberBox || gov[1] === 'number')) return gov[1];
    const NUMERIC_KINDS = new Set(['geo', 'amount', 'age', 'quantity', 'phone', 'nid', 'zip', 'code', 'number']);
    const parentName = /father|mother|spouse|husband|wife|guardian|representative|\bagent\b|witness|guarantor|emergency|contact person|manager|director|ឪពុក|ម្ដាយ|ម្តាយ|ប្តី|ប្រពន្ធ|ស្វាមី|ភរិយា|អាណាព្យាបាល|តំណាង|សាក្សី|អ្នកធានា|ទំនាក់ទំនងបន្ទាន់|អ្នកទំនាក់ទំនង|អ្នកគ្រប់គ្រង|នាយក/;
    const semantic = autofillKinds.get(autofillToken(f));
    if (semantic && (!numberBox || NUMERIC_KINDS.has(semantic))) {
      return ['first', 'last', 'fullname'].includes(semantic) && parentName.test(f.hint) ? 'parent' : semantic;
    }
    if (!numberBox && BOTH_NAMES.test(f.label || f.hint) && !parentName.test(f.hint)) return 'fullname';
    // A name field about another person (father, mother, spouse…) stays "Other person name".
    // "Number of employees", "How many…", "ចំនួន…": a count, not a code or ID
    if (/\b(?:number|no\.?) of\b|how many|\bcount\b|^ចំនួន/.test(f.hint) && !/phone|tel\b|ទូរស័ព្ទ/.test(f.hint)) return 'number';
    for (const [k, , re] of RULES) {
      if (!re.test(f.hint) || (numberBox && !NUMERIC_KINDS.has(k))) continue;
      return ['first', 'last', 'fullname'].includes(k) && parentName.test(f.hint) ? 'parent' : k;
    }
    if (numberBox) return 'number';
    if (f.tag === 'TEXTAREA') return 'text';
    return 'word';
  }

  const MIN_AGE = 20, MAX_AGE = 50;

  // Latest birthday for someone who has reached this age, as a calendar day.
  function ageCutoff(today, age) {
    const year = today.getFullYear() - age, month = today.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return Date.UTC(year, month, Math.min(today.getDate(), lastDay));
  }

  function profileBirthDate(previous, rows = []) {
    const today = new Date(), day = 86400000;
    const earliest = ageCutoff(today, MAX_AGE + 1) + day, latest = ageCutoff(today, MIN_AGE);
    let from = earliest, to = latest;
    for (const { kind, f } of rows) {
      if (kind === 'dob' && dateRole(f.hint) === 'birth' && !f.range) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(f.min)) from = Math.max(from, Date.parse(f.min));
        if (/^\d{4}-\d{2}-\d{2}$/.test(f.max)) to = Math.min(to, Date.parse(f.max));
      } else if (kind === 'age') {
        if (f.min && Number.isInteger(+f.min)) to = Math.min(to, ageCutoff(today, +f.min));
        if (f.max && Number.isInteger(+f.max)) from = Math.max(from, ageCutoff(today, +f.max + 1) + day);
      }
    }
    if (!(from <= to)) { from = earliest; to = latest; }
    const previousDay = previous ? Date.parse(isoOf(previous)) : NaN;
    if (previousDay >= from && previousDay <= to) return previous;
    const chosen = new Date(rint(from / day, to / day) * day);
    return new Date(chosen.getUTCFullYear(), chosen.getUTCMonth(), chosen.getUTCDate(), 12);
  }

  // used: Set of "first|last" already used, so the same person is not created twice
  // gender (0/1, optional): make a person of that gender, e.g. to match a gender already chosen on the page.
  function makePerson(used, gender = null, usedNames = new Set()) {
    const availableFirst = gender === null ? FIRST : FIRST.filter(name => name[2] === gender);
    const unavailable = (first, last) => used?.has(first[0] + '|' + last[0]) ||
      usedNames.has(historyValue('fullname', last[0] + ' ' + first[0])) ||
      usedNames.has(historyValue('fullname', last[1] + ' ' + first[1]));
    let first = pick(availableFirst), last = pick(LAST);
    for (let attempt = 0; attempt < 16 && unavailable(first, last); attempt++) {
      first = pick(availableFirst);
      last = pick(LAST);
    }
    if (unavailable(first, last)) {
      const available = availableFirst.flatMap(f => LAST.filter(l => !unavailable(f, l)).map(l => [f, l]));
      if (available.length) [first, last] = pick(available);
    }
    const i = FIRST.indexOf(first), j = LAST.indexOf(last);
    return { kh: { f: FIRST[i][1], l: LAST[j][1] }, en: { f: FIRST[i][0], l: LAST[j][0] }, g: FIRST[i][2],
             dob: profileBirthDate(), id: FIRST[i][0] + '|' + LAST[j][0], addr: makeAddress(),
             rel: makeRelatives(FIRST[i], LAST[j]), job: rint(0, JOB.length - 1), co: [rint(0, CO_A.length - 1), rint(0, CO_B.length - 1)],
             span: { start: rint(0, 60), days: rint(30, 365) } };   // one period: starts 0–60 days ago, lasts 1–12 months
  }
  // Father (male, same surname), mother (female), spouse (opposite gender): each [Latin, Khmer] full name
  // Who / what a field is about. Fields about the applicant use the person's own details; fields about a company,
  // a project or another person (representative, witness, contact…) get that party's own, separate details.
  const ROLES = [
    ['project', /project|concession|គម្រោង|សម្បទាន/],
    ['company', /company|organi[sz]ation|employer|institution|enterprise|ក្រុមហ៊ុន|ស្ថាប័ន|អង្គភាព|សហគ្រាស/],
    ['contact', /emergency|contact person|ទំនាក់ទំនងបន្ទាន់|អ្នកទំនាក់ទំនង/],
    ['representative', /representative|\bagent\b|អ្នកតំណាង|តំណាង/],
    ['witness', /witness|សាក្សី/], ['guarantor', /guarantor|អ្នកធានា/],
    ['manager', /manager|director|អ្នកគ្រប់គ្រង|នាយក/],
    ['father', /father|ឪពុក/], ['mother', /mother|ម្ដាយ|ម្តាយ/],
    ['spouse', /spouse|husband|wife|ប្តី|ប្រពន្ធ|ស្វាមី|ភរិយា/], ['guardian', /guardian|អាណាព្យាបាល/]];
  const roleOf = h => (ROLES.find(([, re]) => re.test(String(h || '').toLowerCase())) || ['self'])[0];
  // Another party's own details, made once per person and role (so they stay the same on every step)
  function party(P, role) {
    P.others = P.others || {};
    if (!P.others[role]) {
      const rel = P.rel || makeRelatives([P.en.f, P.kh.f, P.g], [P.en.l, P.kh.l]);
      const named = { father: rel.father, mother: rel.mother, spouse: rel.spouse }[role];
      let name = named;
      if (!name) { let n, l; do { n = pick(FIRST); l = pick(LAST); } while (n[0] === P.en.f); name = [l[0] + ' ' + n[0], l[1] + ' ' + n[1]]; }
      P.others[role] = { name, addr: makeAddress() };
    }
    return P.others[role];
  }
  function makeRelatives(first, last) {
    const taken = new Set([first[0]]);                                   // everyone gets a different first name
    const name = (g, l) => { const n = pick(FIRST.filter(x => x[2] === g && !taken.has(x[0]))); taken.add(n[0]); return [l[0] + ' ' + n[0], l[1] + ' ' + n[1]]; };
    return { father: name(0, last), mother: name(1, pick(LAST)), spouse: name(1 - first[2], pick(LAST)), other: name(rint(0, 1), pick(LAST)) };
  }
  // One address whose parts belong together: [Latin, Khmer] for each part
  // Real addresses from places.js (every province, district and commune of Cambodia, with real villages).
  // Without places.js (tests, old installs) the short ADDR list above is used.
  const DUNIT = { s: ['', 'ស្រុក'], c: [' City', 'ក្រុង'], k: ['', 'ខណ្ឌ'] }, CUNIT = { k: 'ឃុំ', s: 'សង្កាត់' };
  let placeKeys = null;
  function realPlace() {
    const all = typeof KHPLACES !== 'undefined' ? KHPLACES : null;
    if (!all) return null;
    // Map each province to its PROV entry once (by Khmer name, so spelling differences in Latin do not matter)
    // ្ត and ្ដ are both written for the same sound (កណ្តាល / កណ្ដាល), so compare without that difference
    const same = s => s.replace(/្ត/g, '្ដ');
    placeKeys = placeKeys || Object.keys(all).map(km => [km, PROV.find(p => same(p[1]).endsWith(same(km)))]).filter(x => x[1]);
    if (!placeKeys.length) return null;
    // About a third of people live in Phnom Penh, as in real forms; the rest spread over the provinces
    const pp = placeKeys.find(x => x[1][0] === 'Phnom Penh');
    const [km, prov] = pp && Math.random() < 0.33 ? pp : pick(placeKeys);
    const [dLat, du, dKm, communes] = pick(all[km]);
    const [cLat, cu, cKm, vill] = pick(communes);
    const v = rint(0, vill.length / 2 - 1) * 2;
    return { prov, dist: [dLat + DUNIT[du][0], DUNIT[du][1] + dKm], comm: [cLat, CUNIT[cu] + cKm],
             vill: ['Phum ' + vill[v], 'ភូមិ' + vill[v + 1]] };
  }
  function makeAddress() {
    const real = realPlace();
    if (real) {
      const blvd = real.prov[0] === 'Phnom Penh' && Math.random() < 0.4 ? pick(BLVD) : null;
      const st = rint(1, 650), h = rint(1, 999), suf = pick(['', 'A', 'B']);
      return { ...real,
               street: blvd || ['Street ' + st, 'ផ្លូវលេខ' + khDigits(st)],
               house: ['No. ' + h + suf, 'ផ្ទះលេខ' + khDigits(h) + ({ A: 'អា', B: 'បេ' }[suf] || '')] };
    }
    const a = pick(ADDR), city = /^សង្កាត់/.test(a.comm[1]);
    const v = city ? rint(1, 12) : 0;
    const blvd = a.prov[0] === 'Phnom Penh' && Math.random() < 0.4 ? pick(BLVD) : null;   // boulevards only exist in Phnom Penh
    const st = rint(1, 650), h = rint(1, 999), suf = pick(['', 'A', 'B']);
    return { prov: a.prov, dist: a.dist, comm: a.comm,
             vill: city ? ['Phum ' + v, 'ភូមិ' + khDigits(v)] : pick(VILL),
             street: blvd || ['Street ' + st, 'ផ្លូវលេខ' + khDigits(st)],
             house: ['No. ' + h + suf, 'ផ្ទះលេខ' + khDigits(h) + ({ A: 'អា', B: 'បេ' }[suf] || '')] };
  }
  // What a date field is for: a birth date, a future date (expiry), or a recent date (application, issue…)
  function dateRole(h) {
    if (/birth|dob|bday|កំណើត/.test(h)) return 'birth';
    if (/expir|valid|due|ផុតកំណត់|សុពលភាព/.test(h)) return 'future';
    // A period's end and start (end / to / until / បញ្ចប់ / ដល់, start / from / ចាប់ផ្តើម / ចាប់ពី): the end is always after the start.
    if (/end.?date|\bend\b|finish|until|\bto\b|បញ្ចប់|រហូតដល់|ដល់ថ្ងៃ|ដល់/.test(h)) return 'end';
    if (/start|from|begin|commenc|ចាប់ផ្តើម|ចាប់ពី/.test(h)) return 'start';
    return 'recent';
  }
  const daysFromNow = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
  const isoOf = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ageOf = dob => { const n = new Date(); let a = n.getFullYear() - dob.getFullYear(); if (n < new Date(n.getFullYear(), dob.getMonth(), dob.getDate())) a--; return a; };

  // f: field info, L: 'en' | 'kh', P: shared person so names/emails match
  function value(kind, L, f, P) {
    const lat = s => s.toLowerCase().replace(/[^a-z]/g, ''), p = P[L], i = li(L);
    const h = f.hint || '', role = roleOf(h);
    // A placeholder that shows an example ("REC-2023-0001", "e.g. Truck") decides the format of codes, licences and short text.
    if (['word', 'code', 'license'].includes(kind)) { const ex = fromExample(f.placeholder, L); if (ex) return ex; }
    const gov = govRule(f);
    const numberOnly = f.type === 'number' || /^(?:numeric|decimal)$/.test(f.inputmode || '');
    if (gov && gov[1] === kind && gov[2] && !(numberOnly && gov[1] !== 'number')) return gov[2](L, f, P);
    // A company's / project's / other person's address is not the applicant's home address
    const dob = new Date(P.dob), t = f.type, ad = role === 'self' ? (P.addr || makeAddress()) : party(P, role).addr;
    if (f.range) {
      const span = P.span || { start: 20, days: 90 };
      const [start, end] = f.rangeDates || [];
      const offset = (iso, days) => {
        const date = new Date(iso + 'T12:00:00');
        date.setDate(date.getDate() + days);
        return isoOf(date);
      };
      return (start || (end ? offset(end, -span.days) : isoOf(daysFromNow(-span.start)))) + ' → ' +
             (end || (start ? offset(start, span.days) : isoOf(daysFromNow(span.days - span.start))));
    }
    // A general text / code field whose placeholder shows an example follows that example
    if (kind === 'word' || kind === 'code') { const ex = fromExample(f.placeholder, L); if (ex) return ex; }
    switch (kind) {
      case 'email': {
        // a company's email is the company's, another person's email is from their own name
        if (role === 'company' || role === 'project') { const a = P.co ? CO_A[P.co[0]] : pick(CO_A); return `${pick(['info', 'contact', 'office'])}@${lat(a[0])}.example.com`; }
        const nm = role === 'self' ? [P.en.f, P.en.l] : party(P, role).name[0].split(' ').reverse();
        return `${lat(nm[0])}${pick(['.', '_', ''])}${lat(nm[1] || '')}${rint(1, 9999)}@${pick(['example.com', 'example.org', 'example.net'])}`;
      }
      case 'password': return 'Test@' + num(5);
      case 'phone': return phoneNumber(f);
      case 'license': {
        // Tax ID (VAT TIN, e.g. K001-123456789), a business / company registration or licence number, or a permit number
        const y = new Date().getFullYear() - rint(0, 3);
        if (/\bvat(?:in)?\b|\btin\b|tax|ពន្ធ|អតប/i.test(h)) return pick(['K', 'L', 'B', 'E']) + '0' + num(2).replace(/^./, () => rint(0, 9)) + '-' + num(9);
        if (/permit|លិខិតអនុញ្ញាត/i.test(h)) return pick(['PER', 'PMT']) + '-' + y + '-' + String(rint(1, 9999)).padStart(4, '0');
        if (/registration|reg\.?\s*no|ចុះបញ្ជី|លេខបញ្ជី/i.test(h)) return String(rint(1, 99999999)).padStart(8, '0');     // company registration no.
        return pick(['BL', 'LIC', 'MOC']) + '-' + y + '-' + String(rint(1, 999999)).padStart(6, '0');          // business licence no.
      }
      case 'url': return `https://${lat(P.en.f)}${lat(P.en.l)}${rint(1, 999)}.example.com`;
      case 'issuedate': {
        let d = new Date();
        if (/id|card|identity|passport|licen[cs]e|អត្តសញ្ញាណ|លិខិតឆ្លងដែន|ប័ណ្ណ/.test(h)) {
          const adult = new Date(dob); adult.setFullYear(adult.getFullYear() + 18);
          const from = Math.max(adult.getTime(), daysFromNow(-365 * 9).getTime()), to = daysFromNow(-30).getTime();
          d = new Date(from + Math.random() * Math.max(0, to - from)); d.setHours(12, 0, 0, 0);
        } else d.setDate(rint(1, d.getDate()));
        const ymd = dateText(d, {});
        const bounded = f.min && ymd < f.min ? f.min : f.max && ymd > f.max ? f.max : ymd;
        return t === 'date' || f.custom === 'date' ? bounded : dateText(new Date(bounded + 'T12:00:00'), f);
      }
      case 'dob': {
        const role = dateRole(h), sp = P.span || { start: 20, days: 90 };
        const startD = daysFromNow(-sp.start), endD = daysFromNow(sp.days - sp.start);
        const d = role === 'birth' ? dob : role === 'future' ? daysFromNow(rint(180, 365 * 5))
          : role === 'start' ? startD : role === 'end' ? endD : daysFromNow(-rint(0, 90));
        let iso = isoOf(d);
        if (role === 'birth') {
          const datePart = t === 'month' ? iso.slice(0, 7) : iso;
          if ((f.min && datePart < f.min.slice(0, 10)) || (f.max && datePart > f.max.slice(0, 10))) return '';
        } else {
          if (f.min && iso < f.min) iso = f.min;
          if (f.max && iso > f.max) iso = f.max;
        }
        const hm = String(rint(7, 17)).padStart(2, '0') + ':' + pick(['00', '15', '30', '45']);
        if (t === 'date' || f.custom === 'date') return iso;   // calendar pickers are filled from YYYY-MM-DD
        if (t === 'datetime-local') return iso + 'T' + hm;
        if (t === 'month') return iso.slice(0, 7);
        if (t === 'time') return hm;
        if (t === 'week') { const y = +iso.slice(0, 4), wk = Math.min(52, Math.max(1, Math.ceil((new Date(iso + 'T12:00:00') - new Date(y, 0, 1)) / 6048e5))); return y + '-W' + String(wk).padStart(2, '0'); }
        if (role === 'birth' && (f.maxLength === 4 || /^(?:yyyy|ឆ្នាំ)$/i.test(f.placeholder || ''))) return iso.slice(0, 4);
        return dateText(new Date(iso + 'T12:00:00'), f);
      }
      case 'nid': return num(9);
      case 'passport': return pick(['N', 'D', 'E']) + num(7);
      case 'age': {
        const age = ageOf(dob);
        return f.min && age < +f.min || f.max && age > +f.max ? '' : String(age);
      }
      case 'zip': return pick(['120', '170', '020', '050', '080']) + num(3).replace(/^./, () => rint(1, 9));
      case 'amount': return String(rint(2, 300) * 50);
      case 'username': return lat(P.en.f) + pick(['', '.', '_']) + lat(P.en.l).slice(0, rint(1, 4)) + rint(1, 9999);
      case 'first': return p.f;
      case 'brand': return pk([['Angkor', 'អង្គរ'], ['Mekong', 'មេគង្គ']], L);
      case 'color': return pk([['Red', 'ក្រហម'], ['Blue', 'ខៀវ'], ['White', 'ស'], ['Black', 'ខ្មៅ']], L);
      case 'last': return p.l;
      case 'parent': {
        // Father: male, same surname. Mother/wife: female. Husband: male. Spouse: opposite gender of the person.
        const who = /spouse|partner|ប្តីប្រពន្ធ|ស្វាមីភរិយា/.test(h) ? 'spouse'
          : /mother|ម្ដាយ|ម្តាយ/.test(h) ? 'mother' : /father|ឪពុក/.test(h) ? 'father'
          : /wife|husband|ប្រពន្ធ|ភរិយា|ប្តី|ស្វាមី/.test(h) ? 'spouse' : role !== 'self' ? role : 'other';
        // representative, witness, contact… each is their own person, the same one on every step
        return party(P, who).name[i];
      }
      case 'project': {
        const a = P.co ? CO_A[(P.co[0] + 3) % CO_A.length] : pick(CO_A);
        if (/សម្បទាន|concession/.test(h)) return L === 'kh' ? `សម្បទានដីសេដ្ឋកិច្ច ${a[1]}` : `${a[0]} Economic Land Concession`;
        const agricultural = /agricultur|forestry|plantation|reforestation|កសិកម្ម|ព្រៃឈើ/i.test([h, f.section, f.topic].join(' '));
        const kind = pick(agricultural
          ? [['Plantation', 'ដាំដុះ'], ['Development', 'អភិវឌ្ឍ'], ['Processing', 'កែច្នៃ'], ['Reforestation', 'ស្តារព្រៃឈើ']]
          : [['Community Outreach', 'ទំនាក់ទំនងសហគមន៍'], ['Research', 'ស្រាវជ្រាវ'], ['Training', 'បណ្តុះបណ្តាល'], ['Development', 'អភិវឌ្ឍ']]);
        return L === 'kh' ? `គម្រោង${kind[1]} ${a[1]}` : `${a[0]} ${kind[0]} Project`;
      }
      case 'company': {
        // A school, bank or hospital is not a "Co., Ltd.": name it like the institution the label asks for
        const inst = [[/university|សាកលវិទ្យាល័យ/, ['Royal University of Phnom Penh', 'សាកលវិទ្យាល័យភូមិន្ទភ្នំពេញ'], ['Institute of Technology of Cambodia', 'វិទ្យាស្ថានបច្ចេកវិទ្យាកម្ពុជា']],
          [/school|college|academy|សាលា|វិទ្យាល័យ|វិទ្យាស្ថាន/, ['Preah Sisowath High School', 'វិទ្យាល័យព្រះស៊ីសុវត្ថិ'], ['Bak Touk High School', 'វិទ្យាល័យបាក់ទូក']],
          [/\bbank\b|ធនាគារ/, ['ACLEDA Bank', 'ធនាគារអេស៊ីលីដា'], ['ABA Bank', 'ធនាគារ ABA']],
          [/hospital|clinic|មន្ទីរពេទ្យ|គ្លីនិក/, ['Calmette Hospital', 'មន្ទីរពេទ្យកាល់ម៉ែត'], ['Khmer-Soviet Friendship Hospital', 'មន្ទីរពេទ្យមិត្តភាពខ្មែរ-សូវៀត']]]
          .reduce((found, entry, k, all) => found || (entry[0].test(h) ? entry :
            // "Organisation" / "Institution" on a school, health or bank form: name a school, hospital or bank
            k === all.length - 1 && /organi[sz]ation|institution|employer|workplace|អង្គភាព|ស្ថាប័ន|កន្លែងធ្វើការ/i.test(h) && all[{ education: 1, finance: 2, health: 3 }[domainOf(f)]] || null), null);
        if (inst) return inst[1 + Math.abs([...String(P.id || '')].reduce((x, c) => (x * 31 + c.charCodeAt(0)) | 0, 7)) % (inst.length - 1)][i];   // Khmer and English twins agree
        const a = P.co ? CO_A[P.co[0]] : pick(CO_A), b = P.co ? CO_B[P.co[1]] : pick(CO_B); return L === 'kh' ? `ក្រុមហ៊ុន ${a[1]} ${b[1]}` : `${a[0]} ${b[0]} Co., Ltd.`; }
      case 'product': {
        // Pick a product that fits what the label talks about; otherwise everyday goods.
        const PRODUCTS = [
          [/អនុផល|by.?product|non.?timber/, [['Rattan', 'ផ្តៅ'], ['Bamboo', 'ឫស្សី'], ['Tree resin', 'ជ័រឈើ']]],
          [/ព្រៃឈើ|ឈើ|forest|timber|wood/, [['Sawn timber', 'ឈើអារ'], ['Timber logs', 'ឈើមូល']]],
          [/agri|crop|farm|food|grocer|កសិ|ដំណាំ|ស្បៀង|អាហារ|ម្ហូប/, [['Rice', 'អង្ករ'], ['Mango', 'ស្វាយ'], ['Kampot pepper', 'ម្រេចកំពត'], ['Cashew nuts', 'គ្រាប់ស្វាយចន្ទី'], ['Cassava', 'ដំឡូងមី']]],
          [/medic|drug|pharma|health|ឱសថ|ថ្នាំ|សុខាភិបាល/, [['Paracetamol 500 mg', 'ប៉ារ៉ាសេតាម៉ុល ៥០០ មីលីក្រាម'], ['Vitamin C tablets', 'គ្រាប់វីតាមីន C'], ['Face masks', 'ម៉ាស់ពាក់មុខ']]],
          [/electr|device|computer|phone|gadget|អេឡិចត្រូនិក|កុំព្យូទ័រ/, [['Laptop', 'កុំព្យូទ័រយួរដៃ'], ['Mobile phone', 'ទូរស័ព្ទដៃ'], ['Printer', 'ម៉ាស៊ីនបោះពុម្ព']]],
          [/cloth|garment|textile|apparel|fashion|សម្លៀកបំពាក់|កាត់ដេរ|វាយនភណ្ឌ/, [['T-shirt', 'អាវយឺត'], ['Jeans', 'ខោខូវប៊យ'], ['School uniform', 'ឯកសណ្ឋានសិស្ស']]],
          [/vehicle|machin|equipment|motor|tractor|យានយន្ត|គ្រឿងចក្រ|ម៉ាស៊ីន|ឧបករណ៍/, [['Hand tractor', 'គោយន្ត'], ['Motorbike', 'ម៉ូតូ'], ['Water pump', 'ម៉ាស៊ីនបូមទឹក']]]];
        const hit = PRODUCTS.find(([re]) => re.test(f.hint)) || PRODUCTS.find(([re]) => re.test((f.section || '').toLowerCase())) || PRODUCTS.find(([re]) => re.test((f.topic || '').toLowerCase()));
        const list = hit ? hit[1] : [['Office chair', 'កៅអីការិយាល័យ'], ['Notebook', 'សៀវភៅកត់ត្រា'], ['Rice', 'អង្ករ'], ['Laptop', 'កុំព្យូទ័រយួរដៃ'], ['Drinking water', 'ទឹកបរិសុទ្ធ'], ['Mobile phone', 'ទូរស័ព្ទដៃ']];
        // Same person + same field (Khmer and Latin twins) → same item; different rows → different items.
        const field = String(f.label || '').toLowerCase().replace(/\(.*?\)|khmer|latin|english|ខ្មែរ|ឡាតាំង|អង់គ្លេស|\b(?:en|kh)\b|[*:：\s]/g, '');
        const seed = [...(String(P.id || '') + '|' + field)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7);
        return list[Math.abs(seed) % list.length][i];
      }
      case 'species': return speciesValue(f, L, P);
      case 'fullname': return `${p.l} ${p.f}`;
      case 'gender': return GENDER[L][P.g];
      case 'nation': return L === 'kh' ? 'ខ្មែរ' : 'Cambodian';
      case 'country':
        if (autofillToken(f) === 'country') return 'KH';
        // where something was made / comes from: a real manufacturing country; where a person lives or was born: Cambodia
        if (/manufact|made|origin|produc|import|brand|ផលិត|ដើម|នាំចូល|ម៉ាក/.test(h)) return pk([['Japan', 'ជប៉ុន'], ['China', 'ចិន'], ['South Korea', 'កូរ៉េ'], ['Thailand', 'ថៃ'], ['Vietnam', 'វៀតណាម'], ['Germany', 'អាល្លឺម៉ង់'], ['United States', 'សហរដ្ឋអាមេរិក']], L);
        return L === 'kh' ? 'កម្ពុជា' : 'Cambodia';
      case 'ethnic': return L === 'kh' ? 'ខ្មែរ' : 'Khmer';
      case 'job': return P.job !== undefined ? JOB[P.job][i] : pk(JOB, L);
      case 'province': return ad.prov[i];
      case 'district': return ad.dist[i];
      case 'commune': return ad.comm[i];
      case 'village': return ad.vill[i];
      case 'street': return ad.street[i];
      case 'house': return ad.house[i];
      case 'address': return L === 'kh' ? [ad.house, ad.street, ad.vill, ad.comm, ad.dist, ad.prov].map(x => x[1]).join(' ')
                                        : [ad.house, ad.street, ad.vill, ad.comm, ad.dist, ad.prov].map(x => x[0]).join(', ');
      case 'text': {
        const D = DOMAIN_TEXT[domainOf(f)];
        if (D) return twinPick(/reason|purpose|why|motivat|objective|goal|symptom|complain|issue|problem|subject|មូលហេតុ|គោលបំណង|ហេតុអ្វី|រោគសញ្ញា|បញ្ហា/i.test(h) || !D.what ? D.why : [...D.why, ...D.what], f, P)[i];
        const T = TXT[L]; return `${pick(T.a)} ${pick(T.b)}${L === 'kh' ? ' ' : '. '}${pick(T.c)}`; }
      case 'code': return num(rint(5, 8));
      case 'geo': return geoValue(f, role === 'self' ? (P.addr || makeAddress()) : party(P, role).addr);
      case 'quantity':
      case 'number': {
        // Decimals when the box allows them (step 0.01, inputmode decimal) or the label is a measurement (area, weight, length…)
        const stepDec = /^\d*\.(\d+)$/.exec(String(f.step || ''));
        const measure = /hectare|\bha\b|area|acre|weight|\bkg\b|ton|\bm2\b|m²|length|width|ហិកតា|ផ្ទៃ|ទំហំ|ទម្ងន់|គីឡូ|តោន|ម៉ែត្រ/.test(h);
        const dec = stepDec ? Math.min(stepDec[1].length, 2) : (f.inputmode === 'decimal' || measure ? 2 : 0);
        const lo = f.min !== '' && f.min != null ? +f.min : (dec ? 0.5 : 1);
        // Head of animals / plants kept by one person: a handful, not dozens
        const few = !dec && (/ក្បាល|\bheads?\b|individuals?/.test(h) || !!subjectOf(f));
        const hi = f.max !== '' && f.max != null ? +f.max : (dec ? Math.max(lo + 50, 50) : few ? lo + 9 : Math.max(lo + 99, 100));
        if (!dec) return String(rint(Math.ceil(lo), Math.floor(hi)));
        const v = (lo + Math.random() * (hi - lo)).toFixed(dec);
        return v.replace(/\.?0+$/, '') || String(lo);                         // 12.50 → 12.5, 7.00 → 7
      }
      case 'word': {
        const D = DOMAIN_TEXT[domainOf(f)];
        if (D) return twinPick(/reason|purpose|why|message|question|comment|មូលហេតុ|គោលបំណង|សារ|សំណួរ/i.test(h) ? D.why : D.short, f, P)[i];
        const n = rint(100, 9999); return pick(WORD[L]) + ' ' + (L === 'kh' ? khDigits(n) : n); }
      default: return '';
    }
  }

  // A real-looking Cambodian mobile number. Each operator prefix has its own length (012 → 6 more digits, 097 → 7),
  // the number fits the box's max length, follows the placeholder's spacing ("012 345 678") and has no leading 0
  // when a +855 country-code picker is next to it.
  const PREFIX6 = ['11', '12', '14', '17', '61', '76', '77', '78', '85', '89', '92', '95', '99', '10', '15', '16', '69', '70', '81', '86', '87', '93', '98'];
  const PREFIX7 = ['31', '60', '66', '67', '68', '71', '88', '90', '96', '97', '38', '18'];
  function phoneNumber(f) {
    const ph = String(f.placeholder || '');
    const cc = f.cc || /^\s*\+?855/.test(ph) && !/^\s*0/.test(ph);
    const room = f.maxLength > 0 ? f.maxLength - (cc ? 0 : 1) : 99;           // digits allowed after the leading 0
    const exDigits = (ph.match(/\d/g) || []).length;                          // "012 345 678" → 9 digits
    const want = exDigits >= 8 && exDigits <= 10 ? exDigits - (/^\s*0/.test(ph) ? 1 : 0) : 0;
    const seven = want ? want === 9 : room >= 9 ? Math.random() < 0.5 : false;
    const prefix = pick(seven ? PREFIX7 : PREFIX6);
    const digits = prefix + String(rint(1, 9)) + num(seven ? 6 : 5);
    let out = cc ? digits : '0' + digits;
    // copy the placeholder's grouping (spaces / dashes) when it is an example number of the same length
    const shape = ph.replace(/^\s*\+?855\s*/, '');
    if (/[\s-]/.test(shape.trim()) && (shape.match(/\d/g) || []).length === out.length) { let k = 0; out = shape.trim().replace(/\d/g, () => out[k++]); }
    return out;
  }

  // A value shaped like the placeholder's example, or '' when the placeholder is not an example.
  //   "REC-2023-0001" → "REC-2025-4821" (letters and separators kept, a year becomes a recent year, other digits change)
  //   "ឧ. ឡានដឹកទំនិញ" / "e.g. Truck" → that example text (in the field's language)
  function fromExample(ph, L) {
    const s = String(ph || '').trim();
    if (!s || s.length > 60) return '';
    const eg = s.match(/^(?:ឧ\s*\.?|ឧទាហរណ៍\s*[:៖]?|e\.?\s*g\.?\s*[:,]?|ex(?:ample)?\s*[:.]|for example\s*[:,]?)\s*(.+)$/i);
    if (eg) {
      const t = eg[1].replace(/[.…]+$/, '').trim();
      const kh = /[ក-៿]/.test(t);
      return t && (kh === (L === 'kh') || /\d/.test(t)) ? t : '';
    }
    // A code: letters / digits / separators only, at least one digit and one separator or letter
    if (!/^[A-Za-z0-9០-៩][A-Za-z0-9០-៩\-\/._#]{2,29}$/.test(s) || !/[\d០-៩]/.test(s) || !/[A-Za-z\-\/._#]/.test(s)) return '';
    if (/^[\d\-\/.]+$/.test(s) && /^\d{1,4}[\-\/.]\d{1,2}[\-\/.]\d{1,4}$/.test(s)) return '';     // a date: dates have their own kind
    const year = new Date().getFullYear();
    return s.replace(/(?<![\d០-៩])(19|20)\d\d(?![\d០-៩])/g, () => String(year - rint(0, 2)))
      .replace(/(?<=^|[^\d])(\d{1,3}|\d{5,})(?=[^\d]|$)|(?<![\d])\d{4}(?!\d)/g, m => /^(19|20)\d\d$/.test(m) && +m >= year - 2 ? m : m.replace(/\d/g, (d, k) => String(k === 0 && m.length > 1 && m[0] !== '0' ? rint(1, 9) : rint(0, 9))))
      .replace(/[០-៩]/g, () => String.fromCharCode(0x17E0 + rint(0, 9)));
  }

  // Generate common identifier masks token by token. More complex patterns are
  // left to the site's validator. Limit both the input and the generated length.
  const maskKinds = new Set(['word', 'code', 'license', 'zip', 'phone', 'passport', 'nid', 'username', 'number']);
  function fromMask(pattern, f) {
    if (!pattern || pattern.length > 256) return '';
    const body = pattern.replace(/^\^/, '').replace(/\$$/, '');
    const token = /(\\d|\[(?:A-Z|a-z|0-9)+\]|\\[./\-]|[A-Za-z0-9 /_-])(?:\{(\d{1,3})(?:,(\d{0,3}))?\}|([+*?]))?/gy;
    const parts = [];
    let minimum = 0, unbounded = false;
    while (token.lastIndex < body.length) {
      const match = token.exec(body);
      if (!match) return '';
      const [, atom, count, upper, repeat] = match;
      const low = repeat === '*' || repeat === '?' ? 0 : Number(count ?? 1);
      const open = upper === '' || repeat === '+' || repeat === '*';
      const high = open ? 256 : repeat === '?' ? 1 : Number(upper ?? low);
      unbounded ||= open;
      if (high < low || (minimum += low) > 256) return '';
      let chars = atom.replace(/^\\/, '');
      if (atom === '\\d') chars = '0123456789';
      if (atom.startsWith('[')) chars = atom.slice(1, -1).replace(/A-Z/g, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
        .replace(/a-z/g, 'abcdefghijklmnopqrstuvwxyz').replace(/0-9/g, '0123456789');
      parts.push({ chars, low, high });
    }
    const preferred = unbounded ? Math.min(8, f.maxLength >= 0 ? f.maxLength : 8) : 1;
    const length = Math.max(preferred, minimum, f.minLength || 0);
    if (length > 256 || (f.maxLength >= 0 && length > f.maxLength)) return '';
    let extra = length - minimum, value = '';
    for (const { chars, low, high } of parts) {
      const add = Math.min(extra, high - low);
      extra -= add;
      for (let i = 0; i < low + add; i++) value += pick(chars);
    }
    return extra ? '' : value;
  }

  // Parse explicit instructions associated with this field, including Khmer digit counts.
  function repairFromMessage(f, kind) {
    if (!f.error) return '';
    const message = String(f.error).replace(/[០-៩]/g, digit => '០១២៣៤៥៦៧៨៩'.indexOf(digit)).trim();
    if (['number', 'quantity', 'amount'].includes(kind)) {
      const bounds = message.match(/(?:\bbetween|ចន្លោះពី)\s*(-?\d+(?:\.\d+)?)\s*(?:and|ដល់|និង)\s*(-?\d+(?:\.\d+)?)(?!\d|[.,]\d)/i);
      if (bounds) {
        const low = Math.max(+bounds[1], finiteNumber(f.min) ? Number(f.min) : -Infinity);
        const high = Math.min(+bounds[2], finiteNumber(f.max) ? Number(f.max) : Infinity);
        if (low <= high) {
          const middle = low + (high - low) / 2;
          for (const n of [Math.round(middle), middle, low, high]) {
            const value = f.type === 'number' ? fitNumber(String(n), f) : String(n);
            if (+value >= low && +value <= high) return value;
          }
        }
      }
    }
    if (!maskKinds.has(kind)) return '';
    const format = message.match(/(?:start(?:s)? with|ចាប់ផ្តើមដោយ)\s*["'“]?([a-z0-9][a-z0-9_/-]{0,15})["'”]?\s*,?\s*(?:followed by|then|បន្ទាប់មក|បន្តដោយ)\s*(?:exactly\s+|លេខ\s*)?(\d{1,2})\s*(?:digits?\b|ខ្ទង់)/i);
    if (format && +format[2] > 0) return format[1] + num(+format[2]);
    const digits = message.match(/(?:\bexactly\s+(\d{1,2})\s+digits?\b|^(?:ត្រូវមាន|សូមបញ្ចូល)\s*លេខ\s*(\d{1,2})\s*ខ្ទង់)/i);
    const count = Number(digits?.[1] || digits?.[2]);
    return count > 0 ? num(count) : '';
  }

  const finiteNumber = input => input != null && input !== '' && Number.isFinite(Number(input));
  function fitNumber(value, f) {
    if (!finiteNumber(value)) return value;
    const low = finiteNumber(f.min) ? Number(f.min) : -Infinity;
    const high = finiteNumber(f.max) ? Number(f.max) : Infinity;
    const bounded = Math.max(low, Math.min(high, Number(value)));
    if (f.step === 'any') return bounded === Number(value) ? value : String(bounded);
    const step = finiteNumber(f.step) && Number(f.step) > 0 ? Number(f.step) : 1;
    const base = Number.isFinite(low) ? low : finiteNumber(f.stepBase) ? Number(f.stepBase) : 0;
    if (bounded === Number(value) && Number.isInteger((bounded - base) / step)) return value;
    const grid = index => Number((base + index * step).toPrecision(15));
    let index = Math.round((bounded - base) / step);
    if (grid(index) > high) index--;
    if (grid(index) < low) index++;
    const result = grid(index);
    return Number.isFinite(result) && result >= low && result <= high && result !== Number(value) ? String(result) : value;
  }

  // Make the value respect the field's own rules (maxlength, pattern, min/max).
  function fit(v, f, kind = f.detectedKind) {
    if (f.type === 'range') {                     // slider: a number on its own scale (default 0–100, step 1)
      const lo = f.min !== '' && isFinite(f.min) ? +f.min : 0, hi = f.max !== '' && isFinite(f.max) ? +f.max : 100;
      const step = f.step && f.step !== 'any' && +f.step > 0 ? +f.step : 1;
      const n = Math.floor((Math.max(hi, lo) - lo) / step);
      const k = Math.floor(Math.random() * (n + 1));
      return String(+(lo + k * step).toFixed(10));
    }
    if (f.range || f.custom === 'date') return v; // Constraints apply to each displayed date, not the ISO review value.
    const profileDate = kind === 'dob' && dateRole(f.hint) === 'birth';
    if (profileDate || kind === 'age') {
      // Padding, truncating or generating random digits would change the person's age.
      const candidates = [v];
      if (profileDate && f.pattern) candidates.push(v.replace(/[-/.]/g, ''));
      if (kind === 'age' && v && f.minLength > v.length) candidates.push(v.padStart(f.minLength, '0'));
      let pattern;
      try { if (f.pattern) pattern = new RegExp('^(?:' + f.pattern + ')$', 'v'); } catch { }
      return candidates.find(s => s && !(f.minLength > s.length) && !(f.maxLength > 0 && f.maxLength < s.length) && (!pattern || pattern.test(s))) || '';
    }
    if (f.type === 'number') return fitNumber(v, f);
    if (f.pattern) {
      let re; try { re = new RegExp('^(?:' + f.pattern + ')$', 'v'); } catch { try { re = new RegExp('^(?:' + f.pattern + ')$'); } catch { } }
      if (re && (!re.test(v) || v.length < f.minLength || (f.maxLength >= 0 && v.length > f.maxLength))) {
        const digitsOnly = /^(?:\\d|\[0-9\])\{\d+(?:,\d+)?\}$/.test(f.pattern);
        const shaped = maskKinds.has(kind) || digitsOnly ? fromMask(f.pattern, f) : '';
        if (shaped && re.test(shaped)) v = shaped;
      }
    }
    if (f.minLength > 0 && v.length < f.minLength) {
      if (/[\u1780-\u17B3]/u.test(v)) v += (' ' + v).repeat(Math.ceil((f.minLength - v.length) / (v.length + 1)));
      else v = v.padEnd(f.minLength, /^\d+$/.test(v) ? '0' : 'x');
    }
    if (f.maxLength > 0 && v.length > f.maxLength) v = v.slice(0, f.maxLength);
    return v;
  }

  // Detect language a field wants (for Mixed mode): Khmer label/name → kh, "latin/english" → en.
  function langFor(mode, hint) {
    // A field that says Latin / ខ្មែរ in its label or name always gets that language, in every mode
    if (/latin|english|\ben\b|ឡាតាំង|អង់គ្លេស/.test(hint)) return 'en';
    if (/khmer|\bkh\b|\bkm\b|ខ្មែរ/.test(hint)) return 'kh';
    if (mode !== 'mix') return mode;
    return /[ក-៿]/.test(hint) ? 'kh' : 'en';
  }

  // Which gender an option means: 0 male, 1 female, null neither ("Female" contains "male", so test female first)
  function genderOf(text) {
    const t = String(text).trim().toLowerCase();
    if (/female|\bwoman\b|\bmrs\b|\bms\b|\bmiss\b|madam|^f$|ស្រី|កញ្ញា|ញី/.test(t)) return 1;
    if (/\bmale\b|\bman\b|\bmr\b|^m$|ប្រុស|^លោក$|ឈ្មោល/.test(t)) return 0;
    return null;
  }
  function portraitGender(rows, fallback) {
    for (const row of rows) {
      if (roleOf(row.f.hint) !== 'self') continue;
      const choices = row.options || [];
      const genderChoices = choices.length > 1 && choices.every(o => /^(?:male|female|m|f|ប្រុស|ស្រី)$/i.test(o.text.trim()));
      if (row.kind !== 'gender' && row.f.detectedKind !== 'gender' && !genderHint.test(row.f.hint) && !genderChoices) continue;
      const kept = row.kind === 'skip';
      const value = kept ? row.f.currentOption ?? row.f.current : row.value;
      const label = choices.find(o => o.v === value)?.text;
      const gender = genderOf(label) ?? genderOf(kept ? row.f.current : value);
      if (gender !== null) return gender;
    }
    return fallback;
  }
  // Compare place names without their prefixes (ខេត្ត, ស្រុក, Khan, Sangkat…)
  const placeKey = s => String(s).toLowerCase().replace(/រាជធានី|ខេត្ត|ខណ្ឌ|ស្រុក|ក្រុង|សង្កាត់|ឃុំ|ភូមិ|\b(?:province|district|khan|commune|sangkat|city|krong|srok)\b/g, '').replace(/[\s.,-]+/g, '');
  // For dropdowns/radios: prefer the option that matches the field's meaning and the same person.
  function chooseOption(opts, kind, L, f, P) {
    if (kind === 'select' || kind === 'radio') kind = autofillKinds.get(autofillToken(f)) || kind;
    if (kind === 'country' && autofillToken(f) === 'country') {
      const country = opts.find(o => String(o.v).toUpperCase() === 'KH' || /^(Cambodia|កម្ពុជា)$/i.test(o.text.trim()));
      if (country) return country;
    }
    const ad = P.addr || makeAddress();
    const gendered = opts.filter(o => genderOf(o.text) !== null);
    if (kind === 'gender' || gendered.length >= 2) {                     // gender or title (Mr/Ms, លោក/លោកស្រី)
      const hit = gendered.filter(o => genderOf(o.text) === P.g);
      if (hit.length) return pick(hit);
    }
    const place = { province: ad.prov, district: ad.dist, commune: ad.comm, village: ad.vill }[kind];
    if (place) {
      const keys = place.map(placeKey);
      const hit = opts.filter(o => { const k = placeKey(o.text); return k && keys.some(w => k === w || k.includes(w) || w.includes(k)); });
      if (hit.length) return pick(hit);
    }
    const pool = kind === 'nation' || kind === 'ethnic' ? ['Cambodian', 'Khmer', 'ខ្មែរ', 'កម្ពុជា']
      : kind === 'select' || kind === 'radio' ? [] : [value(kind, L, f, P)];
    const hit = opts.filter(o => pool.some(w => w && o.text.toLowerCase().includes(String(w).toLowerCase())));
    return pick(hit.length ? hit : opts);
  }

  // Date as text, in the order the label/placeholder asks for (default YYYY-MM-DD)
  function dateText(d, f) {
    const Y = d.getFullYear(), M = String(d.getMonth() + 1).padStart(2, '0'), D = String(d.getDate()).padStart(2, '0');
    const h = (f.hint || '') + ' ' + (f.placeholder || '');
    const sep = (h.match(/(?:yyyy|dd|mm|ឆ្នាំ|ថ្ងៃ|ខែ)\s*([\/.-])/i) || [, '-'])[1];
    if (/yyyy\s*[\/.-]\s*mm|ឆ្នាំ\s*[\/.-]\s*ខែ/i.test(h)) return [Y, M, D].join(sep);
    if (/mm\s*[\/.-]\s*dd|ខែ\s*[\/.-]\s*ថ្ងៃ/i.test(h)) return [M, D, Y].join(sep);
    if (/dd\s*[\/.-]\s*mm|ថ្ងៃ\s*[\/.-]\s*ខែ/i.test(h)) return [D, M, Y].join(sep);
    return [Y, M, D].join(sep);
  }

  // Preferred option text for a custom dropdown ('' = any option)
  function selectHint(kind, L, P, f) {
    if (['province', 'district', 'commune', 'village', 'gender', 'nation', 'ethnic', 'country'].includes(kind)) return value(kind, L, { type: 'text', hint: f?.hint || '' }, P);
    return '';
  }

  function historyValue(kind, value) {
    const normalized = String(value ?? '').normalize('NFKC').toLowerCase().trim().replace(/[\s\u200b]+/g, ' ');
    if (kind === 'phone') return normalized.replace(/[^0-9]/g, '').replace(/^(?:855|0)/, '');
    return normalized;
  }

  return { classify, historyValue, contextKind, value, fit, repairFromMessage, dateText, dateRole, profileBirthDate, langFor, chooseOption, genderOf, portraitGender, makePerson, selectHint, addressLevel, usesFieldFormat, validGeneratedScript, roleOf, KINDS, pick };
})();
