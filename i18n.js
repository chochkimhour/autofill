// Interface language (EN / ខ្មែរ) for the popup and the guide. Saved per browser.
// This is separate from the *data* language used to fill forms.
var I18N = (function () {
  const KEY = 'khmerfill-ui-lang';
  const S = {
    en: {
      fillModeLabel: 'Fill mode', fillModeTitle: 'Step by step: AutoFill fills one page of a multi-page form, then waits for you to check it before the next page.', fillTitle: 'Put the values from the table into the form on the page', uiLangTitle: 'Change the language of AutoFill (English / Khmer)', themeTitle: 'Switch light / dark mode', connWait: 'Checking…', connWaitTitle: 'Checking whether AutoFill can reach this page', stepByStep: 'Step by step', allSteps: 'All steps', allStepsHint: 'Continue automatically',
      fillSteps: 'Fill all steps', wizardForm: 'Multi-step form', formReview: 'Form review', wizardStop: 'Stop',
      wizardReview: 'Ready for review. Submit the form yourself.', wizardStopped: 'Automatic filling stopped.',
      wizardPaused: 'Paused. Check this step and choose Next yourself.',
      wizardStalled: 'The step didn’t advance. Check the form for a message.',
      wizardSaveFailed: 'The website could not save the draft. Check its message.',
      reportRetryNext: 'Retried Next after the form showed no response', reportSelfRepair: 'Fixed by itself: refilled {n} field(s) with new values', reportSelfRepairAI: 'Fixed with Gemini: read the site’s message and refilled {n} field(s)', aiFixing: 'Gemini is fixing the refused values…', reportClosedNotice: 'Closed a success message (OK) and went on', reportRescanNext: 'Checked for newly required fields after Next',
      wizardInvalid: 'Paused. Check the required or invalid fields.',
      wizardManual: 'Complete the verification or consent on this step yourself.',
      sub: 'Fill forms with test data · Khmer / English',
      dataLang: 'Data language', english: 'English', khmer: 'Khmer', auto: 'Auto', keepPhoto: 'Keep current photo',
      
      autoTitle: 'Each field gets the language it asks for (recommended)',
      
      aiNudge: '✦ Tip: get the best results with AI\nConnect Gemini once and AutoFill makes smarter, more realistic test data.',
      switchTab: 'AutoFill can’t reach that tab yet.\nClick the AutoFill icon in the toolbar on that tab. This window moves there.',
      stAllFilledNext: "✓ {n}/{t} filled", stStarting: "Starting…", stWaiting: "Waiting for the page…", stScanning: "Reading the fields…", stFilling: "Filling fields…", stLists: "Checking lists…", stChecking: "Checking this step…", stRepairing: "Fixing refused fields…", stReadyNext: "✓ Step done · going to Next", stNext: "Going to the next step…", stRescan: "New fields appeared · filling them…", stDone: "✓ Completed · check and submit yourself", stStopped: "■ Stopped", stNeedsYou: "! Paused · needs you", stSomeFailed: "! {n} of {t} not filled · fix the red rows, then Fill form", stAllFilled: "✓ Done · {n}/{t} filled", stLastStepFilled: "✓ Last step · {n}/{t} filled · check, then submit yourself", stNextBtn: "Next step →", stNextBtnTitle: "Clicks the page’s Next for you, then scans the next step", stNoNext: "! No Next button found · use the page", stOnNewStep: "→ Step {s} of {total} · check the values, then Fill form", stOnLastStep: "→ Last step ({s} of {total}) · check the values, then Fill form",
      welTitle: 'Welcome to AutoFill 👋', welOk: 'Got it', welAiBtn: 'Set up AI',
      welStep1: 'Open a web form and click <b>Scan this page</b>.',
      welStep2: 'Check the values. <b>Purple rows</b> need a look.',
      welStep3: 'Click <b>Fill form</b>. You submit the form yourself.',
      welAi: '✦ <b>Optional:</b> add a Gemini API key once and AutoFill uses AI to make smarter test data.',
      scan: 'Scan this page',
      readyTitle: 'Start by scanning the form',
      readyText: '1. Choose the data language, then click <b>Scan this page</b>.<br>2. Check the values in the table, then click <b>Fill form</b>.<br><span class="o">Purple rows</span> are fields AutoFill is not sure about. Please check them.<br><span class="ai-tip">✦ Optional: connect <b>AI</b> once for smarter test data. <a data-open-settings>Set up AI →</a></span>',
      thField: 'Field', thKind: 'Type', thValue: 'Value',
      newData: 'New data', newDataTitle: 'Make a new test person', fill: 'Fill form',
      scopeTitle: 'Which fields to fill', scopeAll: 'All fields', scopeAllTitle: 'Fill every empty field', scopeReq: 'Required', scopeReqTitle: 'Fill only fields marked * (required)',
      noRequired: 'No required fields found.\nSwitch to All fields to fill this form.',
      quick: 'Shortcuts:', guide: 'Guide →', autoSub: 'Each field’s own language', enSub: 'All in Latin letters', khSub: 'All in Khmer script', aiPillOn: 'Gemini AI', aiPillOff: 'AI off', aiPillNone: 'No AI', aiPillOnTitle: 'Gemini generates new data. Open API key settings.', aiPillOffTitle: 'AutoFill generates data locally. Open API key settings.', connOk: 'Page connected', connOff: 'Page not connected', connOkTitle: 'AutoFill is connected to this web page and can scan and fill it. (This is not about Gemini AI; the AI status is shown next to the data-language box.)', connOffTitle: 'AutoFill cannot reach this page. Click the AutoFill icon in the browser toolbar on that page to connect. (Chrome pages, the Web Store and PDFs can never be used.)', reconnect: 'Click the AutoFill toolbar icon to reconnect.', rowFailed: 'AutoFill could not fill this field, or the website did not accept the value. Fix it on the page, or change the value and click Fill form again.', reloadTitle: 'Refresh: read the page again. If you switched to another tab, AutoFill moves to that tab.',
      uiBtn: 'ខ្មែរ', uiTitle: 'ប្តូរទៅភាសាខ្មែរ',
      themeTitle: { light: 'Dark mode', dark: 'Light mode' },
      fields: '{n} fields', required: '{n} required', unsure: '{n} to check', reqSmall: 'required', stepNow: 'Step {n} of {t}', stepTableOld: 'The table below is for step {n}. Click Scan this page to scan this step.',
      checkEdit: 'Check the values, then click Fill form.',
      noFields: 'No fields to fill on this page.',
      chooseEmbeddedForm: 'Click a field in the embedded form you want to review, then click Scan.',
      chooseFormOpener: 'Open the form you want using the page’s Add, Create or + button. AutoFill will fill its empty fields.',
      embeddedAccess: 'If your form is embedded from another site, open the form in its own tab and click the AutoFill toolbar icon.',
      blocked: 'Can’t run on this page.\nChrome pages, the Web Store and PDFs are blocked.',
      filled: 'Filled {n} fields',
      checked: 'Checked', unchecked: 'Unchecked', noLabel: '(no label)', testMalePhoto: 'Test photo · Male', testFemalePhoto: 'Test photo · Female', testPdf: 'Test PDF', fileType: 'file', ownFile: 'My own file…', ownChosen: 'Will attach: {name}', ownTooBig: 'That file is over 10 MB. Pick a smaller one.', ownWrongType: 'This box only takes: {accept}',
      scanAgain: 'The page changed.\nScan again before filling.',
      rescanned: 'Form rescanned. Review the new values.', newFieldsFound: 'Found {n} new field(s). The table was updated; your changes were kept.',
      settings: 'Settings', backShort: 'Back', addKeyShort: 'Add API key', aiTitle: 'Gemini AI',
      aiHint: 'Let Google Gemini make the test data. <a id="getKey">Get an API key →</a>',
      useAI: 'Use Gemini for new data', apiKey: 'API key', model: 'Model', test: 'Test', save: 'Save',
      aiPrivacy: 'Gemini sees field names, options and recent test values. Requests use your API key.',
      historyTitle: 'Used values', historyHint: 'AutoFill remembers used values so it doesn’t repeat them.',
      historyCount: '{n} values remembered', clearHistory: 'Clear',
      clearHistoryConfirm: 'AutoFill will forget used values, so they may appear again.', historyCleared: 'History cleared.',
      helpTitle: 'Help with a website', helpHint: 'If something does not work on a website, copy its details and send them to the developer.', copyPage: 'Copy page details',
      copiedPage: 'Page details copied.',
      reportOverview: 'Overview', reportColStatus: 'Status', reportColSite: 'Site', reportColFailed: 'Failed', reportColDuration: 'Time', reportColSteps: 'Steps',
      reportOkRate: '{ok} of {n} runs finished without problems', reportNeedList: 'Needs attention', reportNeedNone: 'No run needs attention.',
      reportWhy: 'Why', reportFieldsAffected: 'Fields to check', reportSlowest: 'Slow fields', reportFacts: 'Field', reportValue: 'Value',
      reportVersion: 'Version', reportFieldsTotal: 'Fields filled', reportLog: 'Step log',
      reportTitle: 'Test runs', exportRuns: 'Export report', reportHint: 'Export the latest 50 runs as Markdown (.md) with a summary and a step log for each run.',
      reportSummary: 'Summary', reportRun: 'Run', reportOneRun: '1 recorded run', reportStarted: 'Started (UTC)', reportLastRecorded: 'Last recorded step',
      reportFieldWrites: 'Filled / attempted', reportOutcome: 'Outcome', reportDetails: 'Run details', reportEnded: 'Run ended',
      reportCountsNote: 'Fill counts include retries. A dash (—) means the step or count was not recorded.',
      reportCompleted: 'Completed', reportReady: 'Ready for review', reportAttention: 'Needs attention', reportStopped: 'Stopped',
      reportFileSaved: 'Report saved.', reportDownloadStarted: 'Report download started.', reportFileError: 'Could not save the report.',
      reportRuns: '{n} recorded runs', reportEmpty: 'Run a fill to start your log.', reportStep: 'Step {n}', reportShortcut: 'Keyboard shortcut',
      reportFilledTypes: 'Filled controls · {types}',
      reportValidation: 'Invalid fields: {invalid} · Empty required fields: {missing}', reportRejected: 'After Next, the page marked {invalid} controls invalid',
      reportFields: '{scanned} scanned · {attempted} attempted · {filled} filled · {failed} failed', reportOpened: 'Opened the Add dialog',
      reportSaved: 'Verified one new row', reportAdvanced: 'Advanced to the next step', reportLastStep: 'Last recorded step',
      reportDone: 'Fill completed', reportNoChanges: 'No fields changed', reportPartial: 'Some fields failed', reportFailed: 'Fill failed',
      reportFailedRows: 'Failed rows (first 20): {rows}', reportSlowRows: 'Slow fields (over 1 s): {rows}', reportUnfinished: 'No final outcome recorded', reportReadError: 'Could not read the run log.', reportWriteError: 'Could not save the run log.',
      resetTitle: 'Reset', resetHint: 'Delete API keys, settings and history.', resetAll: 'Reset all',
      resetConfirm: 'Deletes your API keys, settings and history. This can’t be undone.', resetDone: 'AutoFill was reset.',
      clearForm: 'Clear form', clearFormTitle: 'Empty the fields on this page',
      nothingToClear: 'There are no editable values to clear.',
      clearConfirm: 'Clear the editable values in this form, including what you typed?', cleared: 'Cleared {n} fields.', clearLeft: '{n} dropdowns have no clear button, so the site keeps their choice. Change them on the page if needed.',
      newDataAI: 'New AI data', aiWorking: 'Gemini is making new data…', aiScanWorking: 'AI is preparing suggestions. You can fill now with the values shown.', aiDone: 'Gemini generated {n}/{t} values.',
      regenSkipped: 'All fields skipped. Choose a field type to replace its value.',
      newLocal: 'Generated values for {n} fields.',
      replacing: 'Filling will replace {n} existing values.',
      localFields: 'Local suggestions are ready to review.',
      aiNoValues: 'No Gemini suggestions. Review the current values.',
      aiError: 'Gemini unavailable. Using local data.', needKey: 'Enter a Gemini API key first.',
      saved: 'Saved.', testing: 'Testing…', 
      mLite: 'gemini-3.5-flash-lite', mFlash: 'gemini-3.8-flash',
      mFlash36: 'gemini-3.6-flash', mCustom: 'Other model…',
      modelHint: 'Pick a model your API key can use, then click Test.',
      loadChoices: 'Load options', noChoices: 'No options yet. Retry when the field is enabled.',
      anyOption: 'Any option', afterField: 'After {field}', customSelect: 'dropdown', customDate: 'date picker',
      importKeys: 'Import', exportKeys: 'Export', importTitle: 'Add API keys from a .txt or .json file', exportTitle: 'Save your API keys to a text file',
      imported: 'Imported API keys ({n}).', importNone: 'No API keys found. Use one per line.',
      overKeyLimit: 'Skipped {s} over the 10-key limit.',
      alreadySaved: 'These API keys are already saved.',
      copyFailed: 'Couldn’t copy details. Try again.',
      exported: 'Exported API keys ({n}). Keep the file private.', noKeysToExport: 'There are no API keys to export yet.',
      apiKeys: 'API keys', addKey: '+ Add API key', removeKey: 'Remove API key', showKeys: 'Show or hide API keys',
      keysHint: 'Add up to 10 API keys. If one fails, AutoFill tries the next.',
      st_ok: 'Works', st_limit: 'Limit reached', st_busy: 'Busy', st_slow: 'Too slow', st_invalid: 'Invalid', st_model: 'Model not available (choose another in Settings)', st_other: 'Error', st_testing: 'Testing…', st_active: 'In use',
      testKeys: '{ok} of {n} API keys work with {m}.', savedKeys: 'Saved {n} API key(s).',
      usedKey: '(API key {k})', switched: 'API key {a}: {why}, switched.', allKeysFailed: 'Using local data. Test your API keys in Settings.',
      cancel: 'Cancel', cfClearT: 'Clear this form?', cfClearOk: 'Clear', cfHistoryT: 'Clear history?', cfResetT: 'Reset AutoFill?',
      checkPageValue: 'Check the value on the page: {value}',
      filling: 'Filling {n} fields…', filledSome: 'Filled {n} of {t} fields', failedHint: 'Check the fields marked in red.',
      photoHint: 'If the photo editor is open, confirm the crop and rescan.',
      filledHint: 'Check the form, then submit it yourself.',
      restored: 'Your last scan is back.',
      copyDetails: 'Copy details', copiedDetails: 'Details copied.',
      hasValue: 'Has value', hasValueN: '{n} have values',
      showShort: 'Show', hideShort: 'Hide',
      forceEn: 'English in every field (except fields that ask for Khmer)', forceKh: 'Khmer in every field (except fields that ask for Latin)',
      why_label: 'From the label or field name', why_lang: 'From the field’s language', why_pattern: 'From the field’s input rule',
      why_placeholder: 'From the example in the field', why_page: 'Guessed from the page language', why_pair: 'Opposite of its twin field', langManual: 'Set by you',
      langClick: 'click to switch KH / EN',
      kinds: {}
    },
    kh: {
      fillModeLabel: 'របៀបបំពេញ', fillModeTitle: 'AutoFill បំពេញម្តងមួយជំហាន អ្នកអាចពិនិត្យទិន្នន័យមុនបន្តទៅជំហានបន្ទាប់', fillTitle: 'បំពេញទម្រង់លើទំព័រនេះដោយប្រើទិន្នន័យពីតារាង', uiLangTitle: 'ប្តូរភាសារបស់ AutoFill (អង់គ្លេស / ខ្មែរ)', themeTitle: 'ប្តូររបៀបភ្លឺ / ងងឹត', connWait: 'កំពុងពិនិត្យ…', connWaitTitle: 'កំពុងពិនិត្យថា AutoFill អាចភ្ជាប់ទំព័រនេះបានឬទេ', stepByStep: 'ម្តងមួយជំហាន', allSteps: 'គ្រប់ជំហាន', allStepsHint: 'បន្តដោយស្វ័យប្រវត្តិ',
      fillSteps: 'បំពេញគ្រប់ជំហាន', wizardForm: 'ទម្រង់បែបបទច្រើនជំហាន', formReview: 'ពិនិត្យទម្រង់បែបបទ', wizardStop: 'បញ្ឈប់',
      wizardReview: 'បំពេញរួចហើយ សូមពិនិត្យទម្រង់ រួចដាក់ស្នើដោយខ្លួនឯង', wizardStopped: 'បានបញ្ឈប់ការបំពេញស្វ័យប្រវត្តិ',
      wizardPaused: 'ការបំពេញបានផ្អាក សូមពិនិត្យជំហាននេះ រួចចុច «បន្ទាប់» នៅលើទម្រង់',
      wizardStalled: 'មិនទាន់ទៅជំហានបន្ទាប់ទេ សូមពិនិត្យសារលើទម្រង់បែបបទ',
      wizardSaveFailed: 'គេហទំព័រមិនអាចរក្សាទុកសេចក្ដីព្រាងបាន សូមពិនិត្យសារនៅលើទម្រង់',
      reportRetryNext: 'បានចុចបន្ទាប់ម្ដងទៀត បន្ទាប់ពីទម្រង់មិនឆ្លើយតប', reportSelfRepair: 'ជួសជុលដោយខ្លួនឯង៖ បានបំពេញប្រអប់ {n} ឡើងវិញដោយតម្លៃថ្មី', reportSelfRepairAI: 'ជួសជុលដោយ Gemini៖ បានអានសាររបស់គេហទំព័រ ហើយបំពេញប្រអប់ {n} ឡើងវិញ', aiFixing: 'Gemini កំពុងកែតម្លៃដែលត្រូវបានបដិសេធ…', reportClosedNotice: 'បានបិទសារជោគជ័យ (យល់ព្រម) ហើយបន្ត', reportRescanNext: 'បានពិនិត្យប្រអប់ចាំបាច់ថ្មី ក្រោយចុចបន្ទាប់',
      wizardInvalid: 'ការបំពេញបានផ្អាក សូមពិនិត្យប្រអប់ចាំបាច់ដែលនៅទទេ និងតម្លៃដែលត្រូវកែ',
      wizardManual: 'សូមបំពេញការផ្ទៀងផ្ទាត់ ឬការយល់ព្រមនៅជំហាននេះដោយខ្លួនឯង',
      sub: 'បំពេញទម្រង់បែបបទដោយទិន្នន័យសាកល្បង · ខ្មែរ / អង់គ្លេស',
      dataLang: 'ភាសាសម្រាប់បំពេញ', english: 'អង់គ្លេស', khmer: 'ខ្មែរ', auto: 'ស្វ័យប្រវត្តិ', keepPhoto: 'រក្សារូបថតបច្ចុប្បន្ន',
      
      autoTitle: 'ជ្រើសភាសាដោយស្វ័យប្រវត្តិតាមតម្រូវការរបស់ប្រអប់នីមួយៗ',
      
      aiNudge: 'ចង់ប្រើ Gemini បង្កើតទិន្នន័យសាកល្បងដែរឬទេ?\nបន្ថែម API key ក្នុងការកំណត់ ដើម្បីប្រើមុខងារនេះ',
      switchTab: 'AutoFill មិនទាន់អាចភ្ជាប់ផ្ទាំងនោះបានទេ\nចុចរូប AutoFill លើរបាឧបករណ៍ នៅលើផ្ទាំងនោះ ផ្ទាំងនេះនឹងផ្លាស់ទៅទីនោះ',
      stAllFilledNext: "✓ បានបំពេញ {n}/{t}", stStarting: "កំពុងចាប់ផ្តើម…", stWaiting: "កំពុងរង់ចាំទំព័រ…", stScanning: "កំពុងអានប្រអប់…", stFilling: "កំពុងបំពេញ…", stLists: "កំពុងពិនិត្យបញ្ជី…", stChecking: "កំពុងពិនិត្យជំហាននេះ…", stRepairing: "កំពុងកែតម្លៃដែលគេហទំព័រមិនទទួលយក…", stReadyNext: "✓ បំពេញរួច · កំពុងបន្តទៅជំហានបន្ទាប់", stNext: "កំពុងទៅជំហានបន្ទាប់…", stRescan: "មានប្រអប់ថ្មី · កំពុងបំពេញ…", stDone: "✓ រួចរាល់ · សូមពិនិត្យ ហើយដាក់ស្នើដោយខ្លួនឯង", stStopped: "■ បានឈប់", stNeedsYou: "! បានផ្អាក · សូមពិនិត្យទម្រង់", stSomeFailed: "! បំពេញមិនបាន {n}/{t} ប្រអប់ · សូមកែជួរពណ៌ក្រហម រួចចុចបំពេញម្តងទៀត", stAllFilled: "✓ រួចរាល់ · បានបំពេញ {n}/{t}", stLastStepFilled: "✓ ជំហានចុងក្រោយ · បានបំពេញ {n}/{t} · សូមពិនិត្យ ហើយដាក់ស្នើដោយខ្លួនឯង", stNextBtn: "ជំហានបន្ទាប់ →", stNextBtnTitle: "ចុចប៊ូតុងបន្ទាប់របស់ទំព័រជំនួសអ្នក រួចស្កេនជំហានបន្ទាប់", stNoNext: "! រកមិនឃើញប៊ូតុង «បន្ទាប់» · សូមពិនិត្យទម្រង់", stOnNewStep: "→ ជំហាន {s} នៃ {total} · ពិនិត្យតម្លៃ រួចចុចបំពេញ", stOnLastStep: "→ ជំហានចុងក្រោយ ({s} នៃ {total}) · ពិនិត្យតម្លៃ រួចចុចបំពេញ",
      welTitle: 'សូមស្វាគមន៍មកកាន់ AutoFill 👋', welOk: 'យល់ហើយ', welAiBtn: 'ភ្ជាប់ជាមួយ AI',
      welStep1: 'បើកទម្រង់បែបបទ រួចចុច <b>ស្កេនទំព័រនេះ</b>',
      welStep2: 'ពិនិត្យទិន្នន័យក្នុងតារាង ជាពិសេស <b>ជួរពណ៌ស្វាយ</b>',
      welStep3: 'ចុច <b>បំពេញ</b> សូមពិនិត្យទម្រង់ រួចដាក់ស្នើដោយខ្លួនឯង',
      welAi: '✦ អ្នកអាចបន្ថែម Gemini API key ប្រសិនបើចង់ប្រើ AI ដើម្បីបង្កើតទិន្នន័យសាកល្បង',
      scan: 'ស្កេនទំព័រនេះ',
      readyTitle: 'ស្កេនទំព័រដើម្បីរកប្រអប់ដែលត្រូវបំពេញ',
      readyText: '១. ជ្រើសភាសាសម្រាប់បំពេញ រួចចុច <b>ស្កេនទំព័រនេះ</b><br>២. ពិនិត្យទិន្នន័យក្នុងតារាង រួចចុច <b>បំពេញ</b><br>សម្រាប់<span class="o">ជួរពណ៌ស្វាយ</span> សូមពិនិត្យថាប្រភេទប្រអប់ និងតម្លៃត្រឹមត្រូវ<br><span class="ai-tip">ចង់ប្រើ <b>AI</b> ដើម្បីបង្កើតទិន្នន័យសាកល្បង? <a data-open-settings>ភ្ជាប់ជាមួយ AI →</a></span>',
      thField: 'ប្រអប់', thKind: 'ប្រភេទ', thValue: 'តម្លៃ',
      newData: 'ទិន្នន័យថ្មី', newDataTitle: 'បង្កើតទិន្នន័យថ្មីសម្រាប់បុគ្គលសាកល្បងម្នាក់ទៀត', fill: 'បំពេញ',
      scopeTitle: 'ប្រអប់ដែលត្រូវបំពេញ', scopeAll: 'ទាំងអស់', scopeAllTitle: 'បំពេញគ្រប់ប្រអប់ទទេ', scopeReq: 'ចាំបាច់', scopeReqTitle: 'បំពេញតែប្រអប់ចាំបាច់ដែលមានសញ្ញា *',
      noRequired: 'រកមិនឃើញប្រអប់ចាំបាច់ទេ\nជ្រើស «ទាំងអស់» ដើម្បីបំពេញប្រអប់ទទេ',
      quick: 'គ្រាប់ចុចកាត់៖', guide: 'ការណែនាំ →', autoSub: 'តាមភាសានៃប្រអប់នីមួយៗ', enSub: 'ប្រើអក្សរឡាតាំង', khSub: 'ប្រើអក្សរខ្មែរ', aiPillOn: 'Gemini AI', aiPillOff: 'AI បិទ', aiPillNone: 'មិនទាន់ភ្ជាប់ជាមួយ AI', aiPillOnTitle: 'Gemini បង្កើតទិន្នន័យថ្មី ចុចដើម្បីបើកការកំណត់ API key', aiPillOffTitle: 'AutoFill បង្កើតទិន្នន័យក្នុងម៉ាស៊ីន ចុចដើម្បីបើកការកំណត់ API key', connOk: 'បានភ្ជាប់ទំព័រ', connOff: 'មិនទាន់ភ្ជាប់ទំព័រ', connOkTitle: 'AutoFill បានភ្ជាប់ទៅគេហទំព័រនេះ ហើយអាចស្កេន និងបំពេញបាន (នេះមិនមែនអំពី Gemini AI ទេ ស្ថានភាព AI បង្ហាញនៅជាប់ប្រអប់ភាសាទិន្នន័យ)', connOffTitle: 'AutoFill មិនអាចចូលទំព័រនេះបានទេ សូមចុចរូបតំណាង AutoFill នៅលើរបារឧបករណ៍កម្មវិធីរុករក នៅលើទំព័រនោះ ដើម្បីភ្ជាប់ (ទំព័រ Chrome, Web Store និង PDF មិនអាចប្រើបានទេ)', reconnect: 'ចុចរូប AutoFill លើរបារឧបករណ៍ដើម្បីភ្ជាប់វិញ', rowFailed: 'ប្រអប់នេះបំពេញមិនបាន ឬគេហទំព័រមិនទទួលយកតម្លៃនេះ សូមកែតម្លៃលើទម្រង់ ឬកែក្នុងតារាង រួចចុច «បំពេញ» ម្តងទៀត', reloadTitle: 'ផ្ទុកឡើងវិញ៖ អានទំព័រម្តងទៀត បើអ្នកប្តូរទៅផ្ទាំងផ្សេង AutoFill នឹងផ្លាស់ទៅផ្ទាំងនោះ',
      uiBtn: 'EN', uiTitle: 'Switch to English',
      themeTitle: { light: 'រចនាប័ទ្មងងឹត', dark: 'រចនាប័ទ្មភ្លឺ' },
      fields: '{n} ប្រអប់', required: '{n} ចាំបាច់', unsure: '{n} ត្រូវពិនិត្យ', reqSmall: 'ចាំបាច់', stepNow: 'ជំហានទី {n} នៃ {t}', stepTableOld: 'តារាងខាងក្រោមសម្រាប់ជំហានទី {n} ចុច ស្កេនទំព័រនេះ ដើម្បីស្កេនជំហាននេះ',
      checkEdit: 'សូមពិនិត្យទិន្នន័យក្នុងតារាង រួចចុច «បំពេញ»',
      noFields: 'គ្មានប្រអប់ត្រូវបំពេញនៅលើទំព័រនេះទេ',
      chooseEmbeddedForm: 'ចុចប្រអប់មួយក្នុងទម្រង់ដែលអ្នកចង់ពិនិត្យ រួចចុច ស្កេន',
      chooseFormOpener: 'សូមចុចប៊ូតុង «បន្ថែម» «បង្កើត» ឬ «+» លើទំព័រ ដើម្បីបើកទម្រង់ដែលអ្នកចង់បំពេញ ពេលទម្រង់បង្ហាញ AutoFill នឹងបំពេញប្រអប់ទទេដោយស្វ័យប្រវត្តិ',
      embeddedAccess: 'បើទម្រង់នេះបង្កប់ពីគេហទំព័រផ្សេង សូមបើកទម្រង់ក្នុងផ្ទាំងថ្មី រួចចុចរូបតំណាង AutoFill លើរបារឧបករណ៍',
      blocked: 'AutoFill មិនអាចបំពេញទម្រង់លើទំព័រនេះបានទេ\nកម្មវិធីរុករកកំណត់ការចូលប្រើទំព័រខាងក្នុង ហាងកម្មវិធីបន្ថែម និងឯកសារ PDF',
      filled: 'បានបំពេញ {n} ប្រអប់',
      checked: 'ធីក', unchecked: 'មិនធីក', noLabel: '(គ្មានឈ្មោះ)', testMalePhoto: 'រូបថតសាកល្បង · ប្រុស', testFemalePhoto: 'រូបថតសាកល្បង · ស្រី', testPdf: 'PDF សាកល្បង', fileType: 'ឯកសារ', ownFile: 'ជ្រើសឯកសាររបស់ខ្ញុំ…', ownChosen: 'នឹងភ្ជាប់៖ {name}', ownTooBig: 'ឯកសារធំជាង 10 MB សូមជ្រើសឯកសារតូចជាងនេះ', ownWrongType: 'ប្រអប់នេះទទួលតែ៖ {accept}',
      scanAgain: 'ទំព័របានផ្លាស់ប្តូរ\nសូមស្កេនម្តងទៀតមុនបំពេញ',
      rescanned: 'បានស្កេនឡើងវិញ សូមពិនិត្យតម្លៃថ្មី', newFieldsFound: 'បានរកឃើញប្រអប់ថ្មី {n} តារាងត្រូវបានធ្វើបច្ចុប្បន្នភាព ហើយការកែប្រែរបស់អ្នកនៅដដែល',
      settings: 'ការកំណត់', backShort: 'ត្រឡប់', addKeyShort: 'បន្ថែម API key', aiTitle: 'Gemini AI',
      aiHint: 'ប្រើ Google Gemini ដើម្បីបង្កើតទិន្នន័យសាកល្បង <a id="getKey">ទទួលយក API key →</a>',
      useAI: 'ប្រើ Gemini សម្រាប់ទិន្នន័យថ្មី', apiKey: 'API key', model: 'ម៉ូដែល', test: 'សាកល្បង', save: 'រក្សាទុក',
      aiPrivacy: 'ពេលបង្កើតទិន្នន័យ AutoFill ផ្ញើឈ្មោះប្រអប់ ជម្រើស និងតម្លៃសាកល្បងដែលទើបប្រើទៅ Gemini ការស្នើសុំទាំងនេះប្រើ API key របស់អ្នក',
      historyTitle: 'តម្លៃដែលបានប្រើ', historyHint: 'AutoFill ចងចាំតម្លៃដែលបានប្រើរួច ដើម្បីកុំឲ្យប្រើតម្លៃដដែលម្តងទៀត',
      historyCount: 'បានរក្សាទុក {n} តម្លៃ', clearHistory: 'សម្អាត',
      clearHistoryConfirm: 'បើអ្នកលុបប្រវត្តិនេះ AutoFill អាចប្រើតម្លៃដដែលម្តងទៀត', historyCleared: 'បានសម្អាតប្រវត្តិ',
      helpTitle: 'ជំនួយសម្រាប់គេហទំព័រ', helpHint: 'បើមានអ្វីមិនដំណើរការលើគេហទំព័រណាមួយ សូមចម្លងព័ត៌មានរបស់វា ហើយផ្ញើទៅអ្នកអភិវឌ្ឍន៍', copyPage: 'ចម្លងព័ត៌មានទំព័រ',
      copiedPage: 'បានចម្លងព័ត៌មានទំព័រ',
      reportOverview: 'ទិដ្ឋភាពទូទៅ', reportColStatus: 'ស្ថានភាព', reportColSite: 'គេហទំព័រ', reportColFailed: 'បរាជ័យ', reportColDuration: 'រយៈពេល', reportColSteps: 'ជំហាន',
      reportOkRate: '{ok} ក្នុងចំណោម {n} ដង បានបញ្ចប់ដោយគ្មានបញ្ហា', reportNeedList: 'ត្រូវពិនិត្យ', reportNeedNone: 'គ្មានការសាកល្បងណាត្រូវពិនិត្យទេ',
      reportWhy: 'មូលហេតុ', reportFieldsAffected: 'ប្រអប់ត្រូវពិនិត្យ', reportSlowest: 'ប្រអប់យឺត', reportFacts: 'ព័ត៌មាន', reportValue: 'តម្លៃ',
      reportVersion: 'កំណែ', reportFieldsTotal: 'ប្រអប់បានបំពេញ', reportLog: 'កំណត់ហេតុតាមជំហាន',
      reportTitle: 'កំណត់ហេតុសាកល្បង', exportRuns: 'នាំចេញរបាយការណ៍', reportHint: 'នាំចេញការសាកល្បងចុងក្រោយចំនួន ៥០ ជាឯកសារ Markdown (.md) ដែលមានសេចក្ដីសង្ខេប និងព័ត៌មានតាមជំហាន',
      reportSummary: 'សេចក្ដីសង្ខេប', reportRun: 'លើកទី', reportOneRun: 'បានកត់ត្រា 1 លើក', reportStarted: 'ពេលចាប់ផ្ដើម (UTC)', reportLastRecorded: 'ជំហានចុងក្រោយក្នុងកំណត់ហេតុ',
      reportFieldWrites: 'បំពេញបាន / បានព្យាយាម', reportOutcome: 'លទ្ធផល', reportDetails: 'ព័ត៌មានលម្អិតតាមលើក', reportEnded: 'បញ្ចប់ការសាកល្បង',
      reportCountsNote: 'ចំនួនដងនៃការបំពេញរួមបញ្ចូលការព្យាយាមម្ដងទៀត ហើយសញ្ញា (—) សម្គាល់ថាគ្មានកំណត់ត្រាសម្រាប់ជំហាន ឬចំនួនដងនោះ',
      reportCompleted: 'បានបំពេញរួច', reportReady: 'រួចរាល់សម្រាប់ពិនិត្យ', reportAttention: 'ត្រូវពិនិត្យ', reportStopped: 'បានបញ្ឈប់',
      reportFileSaved: 'បានរក្សាទុករបាយការណ៍', reportDownloadStarted: 'កំពុងទាញយករបាយការណ៍', reportFileError: 'មិនអាចរក្សាទុករបាយការណ៍បាន',
      reportRuns: 'បានកត់ត្រា {n} លើក', reportEmpty: 'សូមបំពេញទម្រង់មួយ ដើម្បីចាប់ផ្ដើមកត់ត្រា', reportStep: 'ជំហានទី {n}', reportShortcut: 'គ្រាប់ចុចកាត់',
      reportFilledTypes: 'ប្រភេទប្រអប់ដែលបានបំពេញ · {types}',
      reportValidation: 'ប្រអប់មិនត្រឹមត្រូវ {invalid} · ប្រអប់ចាំបាច់នៅទទេ {missing}', reportRejected: 'ក្រោយចុចបន្ទាប់ ទំព័ររកឃើញប្រអប់មិនត្រឹមត្រូវចំនួន {invalid}',
      reportFields: 'ស្កេន {scanned} · ព្យាយាមបំពេញ {attempted} · បំពេញបាន {filled} · បរាជ័យ {failed}', reportOpened: 'បានបើកប្រអប់បន្ថែមថ្មី',
      reportSaved: 'បានផ្ទៀងផ្ទាត់ថាមានមួយជួរថ្មី', reportAdvanced: 'បានទៅជំហានបន្ទាប់', reportLastStep: 'ជំហានចុងក្រោយក្នុងកំណត់ហេតុ',
      reportDone: 'បានបំពេញរួច', reportNoChanges: 'គ្មានប្រអប់ត្រូវបំពេញ', reportPartial: 'ប្រអប់ខ្លះបំពេញមិនបាន', reportFailed: 'បំពេញមិនបាន',
      reportFailedRows: 'ជួរដែលបរាជ័យ (២០ ដំបូង) · {rows}', reportSlowRows: 'ប្រអប់យឺត (លើស ១ វិនាទី) · {rows}', reportUnfinished: 'មិនទាន់មានលទ្ធផលចុងក្រោយ', reportReadError: 'មិនអាចអានកំណត់ហេតុបាន', reportWriteError: 'មិនអាចរក្សាទុកកំណត់ហេតុបាន',
      resetTitle: 'កំណត់ឡើងវិញ', resetHint: 'លុប API key ការកំណត់ និងប្រវត្តិ', resetAll: 'កំណត់ឡើងវិញទាំងអស់',
      resetConfirm: 'លុប API key ការកំណត់ និងប្រវត្តិ មិនអាចយកមកវិញបានទេ', resetDone: 'បានកំណត់ AutoFill ឡើងវិញ',
      clearForm: 'សម្អាត', clearFormTitle: 'លុបតម្លៃក្នុងប្រអប់លើទំព័រនេះ',
      nothingToClear: 'គ្មានតម្លៃក្នុងប្រអប់ដែលអាចសម្អាតបានទេ',
      clearConfirm: 'លុបតម្លៃដែលអាចកែបានក្នុងទម្រង់បែបបទនេះ រួមទាំងអ្វីដែលអ្នកបានវាយ?', cleared: 'បានសម្អាត {n} ប្រអប់', clearLeft: 'បញ្ជីជម្រើស {n} គ្មានប៊ូតុងលុប ដូច្នេះគេហទំព័ររក្សាជម្រើសវា សូមប្តូរនៅលើទំព័រ បើចាំបាច់',
      newDataAI: 'ទិន្នន័យ AI ថ្មី', aiWorking: 'Gemini កំពុងបង្កើតទិន្នន័យ…', aiScanWorking: 'AI កំពុងរៀបចំទិន្នន័យស្នើ អ្នកអាចបំពេញភ្លាមៗដោយប្រើតម្លៃដែលបង្ហាញ', aiDone: 'Gemini បានបង្កើត {n}/{t} តម្លៃ',
      regenSkipped: 'បានរំលងគ្រប់ប្រអប់ ជ្រើសប្រភេទប្រអប់ដើម្បីប្តូរតម្លៃ',
      newLocal: 'បានបង្កើតតម្លៃសម្រាប់ {n} ប្រអប់',
      replacing: 'ពេលបំពេញ តម្លៃចាស់ចំនួន {n} នឹងត្រូវជំនួស',
      localFields: 'AutoFill បានបង្កើតទិន្នន័យរួចហើយ សូមពិនិត្យក្នុងតារាង',
      aiNoValues: 'គ្មានតម្លៃថ្មីពី Gemini សូមពិនិត្យតម្លៃបច្ចុប្បន្ន',
      aiError: 'Gemini មិនដំណើរការ កំពុងប្រើទិន្នន័យក្នុងម៉ាស៊ីន', needKey: 'សូមបញ្ចូល Gemini API key ជាមុនសិន',
      saved: 'បានរក្សាទុក', testing: 'កំពុងសាកល្បង…', 
      mLite: 'gemini-3.5-flash-lite', mFlash: 'gemini-3.8-flash',
      mFlash36: 'gemini-3.6-flash', mCustom: 'ម៉ូដែលផ្សេង…',
      modelHint: 'ជ្រើសម៉ូដែលដែល API key របស់អ្នកប្រើបាន រួចចុច សាកល្បង',
      loadChoices: 'ទាញជម្រើស', noChoices: 'មិនទាន់មានជម្រើស សូមសាកម្តងទៀតពេលប្រអប់បើក',
      anyOption: 'ជម្រើសណាមួយ', afterField: 'ក្រោយ {field}', customSelect: 'បញ្ជីជម្រើស', customDate: 'ប្រតិទិន',
      importKeys: 'នាំចូល', exportKeys: 'នាំចេញ', importTitle: 'បន្ថែម API key ពីឯកសារ .txt ឬ .json', exportTitle: 'រក្សាទុក API key ទៅក្នុងឯកសារ',
      imported: 'បាននាំចូល API key ចំនួន {n}', importNone: 'រកមិនឃើញ API key សូមដាក់មួយក្នុងមួយបន្ទាត់',
      overKeyLimit: 'បានរំលង {s} ដែលលើសពីកំណត់ ១០',
      alreadySaved: 'API key ទាំងនេះបានរក្សាទុករួចហើយ',
      copyFailed: 'ចម្លងព័ត៌មានមិនបាន សូមសាកម្តងទៀត',
      exported: 'បាននាំចេញ API key ចំនួន {n} សូមរក្សាឯកសារជាសម្ងាត់', noKeysToExport: 'មិនទាន់មាន API key សម្រាប់នាំចេញទេ',
      apiKeys: 'API keys', addKey: '+ បន្ថែម API key', removeKey: 'លុប API key', showKeys: 'បង្ហាញ ឬលាក់ API key',
      keysHint: 'អាចបន្ថែម API key រហូតដល់ ១០ បើមួយមិនដំណើរការ AutoFill នឹងសាកល្បងមួយបន្ទាប់',
      st_ok: 'ដំណើរការ', st_limit: 'ដល់ដែនកំណត់', st_busy: 'រវល់', st_slow: 'យឺតពេក', st_invalid: 'មិនត្រឹមត្រូវ', st_model: 'ម៉ូដែលមិនមាន (ជ្រើសម៉ូដែលផ្សេងក្នុងការកំណត់)', st_other: 'កំហុស', st_testing: 'កំពុងសាកល្បង…', st_active: 'កំពុងប្រើ',
      testKeys: '{ok}/{n} API key ដំណើរការជាមួយ {m}', savedKeys: 'បានរក្សាទុក {n} API key',
      usedKey: '(API key {k})', switched: 'API key {a}៖ {why} ដូច្នេះបានប្តូរ', allKeysFailed: 'កំពុងប្រើទិន្នន័យក្នុងម៉ាស៊ីន សូមសាកល្បង API key ក្នុងការកំណត់',
      cancel: 'បោះបង់', cfClearT: 'សម្អាតទម្រង់បែបបទ?', cfClearOk: 'សម្អាត', cfHistoryT: 'សម្អាតប្រវត្តិ?', cfResetT: 'កំណត់ AutoFill ឡើងវិញ?',
      checkPageValue: 'ពិនិត្យតម្លៃនៅលើទំព័រ៖ {value}',
      filling: 'កំពុងបំពេញ {n} ប្រអប់…', filledSome: 'បានបំពេញ {n}/{t} ប្រអប់', failedHint: 'សូមពិនិត្យប្រអប់ពណ៌ក្រហម',
      photoHint: 'បើផ្ទាំងកាត់រូបកំពុងបើក សូមបញ្ជាក់រូប រួចស្កេនម្តងទៀត',
      filledHint: 'ពិនិត្យទម្រង់បែបបទ រួចដាក់ស្នើដោយខ្លួនឯង',
      restored: 'ការស្កេនចុងក្រោយត្រូវបានយកមកវិញ',
      copyDetails: 'ចម្លងព័ត៌មាន', copiedDetails: 'បានចម្លងព័ត៌មាន',
      hasValue: 'មានតម្លៃហើយ', hasValueN: '{n} មានតម្លៃហើយ',
      showShort: 'បង្ហាញ', hideShort: 'លាក់',
      forceEn: 'អង់គ្លេសគ្រប់ប្រអប់ (លើកលែងប្រអប់ដែលត្រូវការខ្មែរ)', forceKh: 'ខ្មែរគ្រប់ប្រអប់ (លើកលែងប្រអប់ដែលត្រូវការឡាតាំង)',
      why_label: 'តាមស្លាក ឬឈ្មោះប្រអប់', why_lang: 'តាមការកំណត់ភាសារបស់ប្រអប់', why_pattern: 'តាមច្បាប់បញ្ចូលរបស់ប្រអប់',
      why_placeholder: 'តាមឧទាហរណ៍ក្នុងប្រអប់', why_page: 'ទាយពីភាសារបស់ទំព័រ', why_pair: 'ផ្ទុយពីប្រអប់គូ', langManual: 'អ្នកបានកំណត់',
      langClick: 'ចុចដើម្បីប្តូរ KH / EN',
      kinds: {
        geo: 'កូអរដោនេ (ផែនទី)', ethnic: 'ជនជាតិ', species: 'ឈ្មោះប្រភេទសត្វ/រុក្ខជាតិ', product: 'ឈ្មោះផលិតផល', quantity: 'បរិមាណ', issuedate: 'កាលបរិច្ឆេទចេញ', brand: 'ម៉ាក', color: 'ពណ៌',
        email: 'អ៊ីមែល', password: 'ពាក្យសម្ងាត់', phone: 'លេខទូរស័ព្ទ', url: 'គេហទំព័រ', dob: 'កាលបរិច្ឆេទ',
        license: 'អាជ្ញាប័ណ្ណ / លេខចុះបញ្ជី', nid: 'អត្តសញ្ញាណប័ណ្ណ', passport: 'លិខិតឆ្លងដែន', age: 'អាយុ', zip: 'លេខកូដប្រៃសណីយ៍', amount: 'ចំនួនទឹកប្រាក់',
        username: 'ឈ្មោះអ្នកប្រើ', first: 'នាមខ្លួន', last: 'នាមត្រកូល', parent: 'ឈ្មោះអ្នកផ្សេង', company: 'ក្រុមហ៊ុន',
        fullname: 'ឈ្មោះពេញ', gender: 'ភេទ', nation: 'សញ្ជាតិ', job: 'មុខតំណែង', province: 'ខេត្ត/រាជធានី',
        district: 'ស្រុក/ខណ្ឌ', commune: 'ឃុំ/សង្កាត់', village: 'ភូមិ', street: 'ផ្លូវ', house: 'លេខផ្ទះ',
        address: 'អាសយដ្ឋាន', text: 'អត្ថបទវែង', code: 'លេខ / កូដ', number: 'លេខ', word: 'អត្ថបទខ្លី',
        file: 'ឯកសារភ្ជាប់', project: 'ឈ្មោះគម្រោង', country: 'ប្រទេស', select: 'បញ្ជីជម្រើស', check: 'ប្រអប់ធីក', radio: 'ជម្រើសតែមួយ', skip: '— រំលង —'
      }
    }
  };

  let lang = 'kh';                                   // default UI language: Khmer
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'kh'; } catch { }

  const t = (k, vars) => {
    let s = (S[lang][k] ?? S.en[k] ?? k);
    if (vars && typeof s === 'string') for (const v in vars) s = s.replace('{' + v + '}', vars[v]);
    return s;
  };
  const kind = (k, fallback) => (lang === 'kh' && S.kh.kinds[k]) || fallback;

  function apply() {
    document.documentElement.lang = lang === 'kh' ? 'km' : 'en';
    document.documentElement.setAttribute('data-ui', lang);
    document.querySelectorAll('[data-i18n]').forEach(e => e.textContent = t(e.dataset.i18n));
    document.querySelectorAll('[data-i18n-html]').forEach(e => e.innerHTML = t(e.dataset.i18nHtml));
    document.querySelectorAll('[data-i18n-title]').forEach(e => e.title = t(e.dataset.i18nTitle));
    const b = document.getElementById('uiLangBtn');
    if (b) { b.textContent = t('uiBtn'); b.title = t('uiTitle'); }
    themeTitle();
  }
  function themeTitle() {
    const th = document.getElementById('themeBtn');
    if (th && window.KHTHEME) th.title = t('themeTitle')[KHTHEME.effective()];
  }
  document.addEventListener('themechange', themeTitle);

  function set(l) {
    lang = l; try { localStorage.setItem(KEY, l); } catch { }
    apply(); document.dispatchEvent(new CustomEvent('uilang', { detail: l }));
  }

  document.documentElement.setAttribute('data-ui', lang);
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    const b = document.getElementById('uiLangBtn');
    if (b) b.onclick = () => set(lang === 'kh' ? 'en' : 'kh');
  });

  return { t, kind, get lang() { return lang; }, set };
})();
