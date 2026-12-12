# AutoFill

![AutoFill logo](icons/autofill-rounded-128.png)

**Version 4.3.6** · Manifest V3 extension for Chrome, Edge and Brave

AutoFill fills web forms with realistic Khmer and English test data. Open the extension to review values before clicking **Fill form**, or use a keyboard shortcut for quick fill. You submit the form yourself.

## What's new in 4.3.6

- Birth dates in calendar-only fields fill much faster: in our tests, under about 1.5 seconds instead of one click and one wait per month, which could take many seconds for a date 20–50 years back.
  - AutoFill presses the calendar's arrow several times at once while the calendar keeps up.
  - If the calendar is too slow or animates between months, AutoFill opens its year view by clicking the "Month Year" title, picks the year (paging through decades if needed), then the month.
  - Calendars without a year view still work as before, just with fewer waits.

<details>
<summary>Earlier release notes</summary>

## What's new in 4.3.5

- Automatic rescan is faster. The page reports new or removed fields 100 ms after it goes quiet instead of 300 ms, and never waits more than 400 ms on pages that keep animating.
- The backup check runs every second instead of every 2 seconds.
- A change that arrives while AutoFill is still checking the page is handled right after that check instead of waiting for the next one.

## What's new in 4.3.4

- Removed an unused "follow the system" theme mode from the theme code. The theme button still switches between Light and Dark, and AutoFill remembers your choice.

## What's new in 4.3.3

- Once a Gemini API key is saved, the review window stops showing the **Connect AI** tip.
- The page connection badge animates: a green ripple while connected and a short green flash when the connection comes back. The dot blinks while AutoFill checks the page.
- The **Gemini AI** pill shows a light shimmer when AI is on.
- These animations stop when the system's reduced-motion setting is on.

## What's new in 4.3.2

- The Guide's section menu uses rounded buttons, highlights the section you are reading, and scrolls that button into view in narrow windows.
- Quick fill (Alt+Shift+K / Alt+Shift+E) no longer reports a failure when only one frame of the page fails; it fills the other frames and records the run as partial.
- Quick fill sends the page scripts only to frames that do not already have them, so repeated shortcuts start faster.
- The version number now comes only from `manifest.json`.
- Gemini API keys are stored unencrypted in the browser's local extension storage on this device. Use keys meant for testing.

## What's new in 4.3.1

- The new black-and-white AutoFill logo appears in the browser toolbar, on the extensions page, and in the review window and Guide.
- The language picker shows the current choice directly. Open it to choose Auto, Khmer, or English.
- **Step by step** and **All steps** are buttons alongside **All fields** and **Required**. In narrow windows, some buttons show icons to keep the controls on one line.

- **New data** and **New AI data** share a local history of up to 1,000 distinct values per tracked field type.

## What's new in 4.3.0

- With the AutoFill window open, a recognized **+**, **Add**, **Create**, **បន្ថែម**, or **បង្កើត** button opens the form and fills its empty fields in one click. This works for supported popups and inline forms, keeps existing entries, and respects **Required only**.
- A language icon marks the Auto option. The quick-fill shortcuts list Khmer first and English second.
- The Khmer interface and Guide use **ភ្ជាប់ជាមួយ AI** for the AI connection.

## What's new in 4.2.12

- The Khmer AI connection label now reads **ភ្ជាប់ជាមួយ AI** in the review window and Guide.

## What's new in 4.2.11

- The Khmer welcome button and AI settings link now say **ភ្ជាប់ AI** (Connect AI). The Khmer Guide uses the same label.

## What's new in 4.2.10

- Removed Khmer full stops from the interface, Guide, and built-in Khmer test sentences.

## What's new in 4.2.9

- The Khmer interface now identifies the language used to fill the form and tells you what to check when filling pauses. The welcome screen, Settings, and Khmer Guide use the same wording for those actions.

## What's new in 4.2.8

- The Guide tab, review window and toolbar use ribbon-specific icon filenames so a browser can distinguish the new artwork from the previous logo. The Guide header aligns the ribbon with the content below.

## What's new in 4.2.7

- Removed unused review-window styles and grouped earlier release notes so the installation instructions are easier to find.
- Automated layout checks now cover the review window and Guide in Khmer and English at six Chrome window sizes, from 320 × 480 to 1024 × 700.

## What's new in 4.2.6

- AutoFill now uses the blue-and-red ribbon logo on the browser toolbar, extensions page, review window and Guide.

## What's new in 4.2.5

- Changing a field type keeps keyboard focus on that row. Redrawing the same review preserves the selection in an unchanged text value.
- Value inputs and per-field language buttons include the field name in their accessible labels. The review pane and step indicator respect the system’s reduced-motion preference when scrolling and showing progress.

## What's new in 4.2.4

- Long forms open their review table faster. Each field shows its detected type immediately and loads the full list when you focus or open the picker.
- AutoFill checks the next field just before writing. If entering a name makes the site supply a contact email, AutoFill keeps that email. Filling native fields also preserves the page’s scroll position during focus.
- The step bar can show the current step and total on compact forms that expose that information to assistive technology, even when only one step is visible.

## What's new in 4.2.3

- AutoFill reads common identifier patterns and numeric limits before filling. For example, it can generate a permit code with two uppercase letters, a dash and four digits, or a measurement on the form’s decimal scale.
- When a site refuses a value, AutoFill reads the current rules and the field’s validation message. It can correct common digit counts, prefixes and numeric ranges locally. A row that still needs attention shows the site’s message when available.

## What's new in 4.2.2

- The data language menu shows **Auto**, **ខ្មែរ**, then **English**. The arrow keys follow the same order.
- The review window can follow a form inside a visible embedded frame, including nested frames. When several forms are visible, click a field in the form you want and scan. The step bar, fill and clear actions follow that form.

## What's new in 4.2.1

- The review window shows a form on first scan and follows field changes inside open web components. Ordinary forms have a **Form review** heading.
- The step bar recognises accessible step controls, labelled progress bars and more stepper layouts. **Next step** appears after a fill when the form exposes a suitable Next action.

## What's new in 4.2.0

- New logo: a bold blue A with a red crossbar on a white rounded square, used for the toolbar button, window icon, extensions page, review window header and Guide page. It stays sharp from 16 px to 128 px and is readable on light and dark toolbars. The previous icons are kept in `icons/old-4.0/`.
- Uploads: choosing a test PDF or your own file now replaces a file already in the box instead of silently doing nothing.
- Uploads: document boxes that show the name of the file you sent count as filled right away (no more 10-second wait and false "failed" for .gif, .txt, .heic and similar).
- Your own files: no longer rejected as the wrong type when Windows reports no file type, or for .jpg vs .jpeg / image/jpg vs image/jpeg.
- Your own files: a file that cannot be read (locked or moved) now shows a warning instead of nothing.

</details>

## Install or update

1. Open `chrome://extensions`, `edge://extensions` or `brave://extensions`.
2. Turn on **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. Pin AutoFill to the toolbar.
3. After updating the files, click **Reload** (↻) on the AutoFill card, close any open AutoFill window, then reopen AutoFill on the form tab and scan again. The footer shows the running version next to **Guide**. If the header then shows **Page not connected**, click ↻ in the header: AutoFill asks Chrome once for access to that site (click **Allow**) and reconnects, or click the toolbar icon on the form tab.

**First open.** The first time you open AutoFill, a short welcome box shows the three steps (Scan, check, Fill) and offers **Set up AI**. It appears once per browser.

## Fill a form

1. Click the toolbar icon on the form tab. The AutoFill window opens at 720 × 540; drag its edges to resize it. Click the icon again on the same tab to bring the window back. **Moving to another site or tab:** no need to close AutoFill. Either click the toolbar icon on the other tab, or switch to that tab and click ↻ (Refresh) in AutoFill. The same window moves to that tab and scans it. The first time, the browser asks whether AutoFill may work on websites (Chrome shows AutoFill a site's address only after that); click **Allow** once and ↻ works on every site from then on. If you choose **Deny**, AutoFill asks you to click its toolbar icon on that tab instead, which always works.
2. Open the language picker in the review toolbar and choose **Auto** (recommended, each field gets the language it asks for), **ខ្មែរ**, or **English**.
3. AutoFill scans the page by itself when it opens on a form (or click **Scan this page**). If the form only appears after a button such as **Apply now**, **Register**, **Open form**, ចុះឈ្មោះ or ដាក់ពាក្យ, AutoFill clicks it for you (only when no form is on screen, only one such button, never Submit and never a link to another page). Review the table:
   - **Type**: change it if AutoFill guessed wrong; the value updates.
   - **Value**: type over it or pick another option.
   - Purple rows are fields AutoFill is not sure about. Rows marked **— Skip —** already have a value on the page.
   - **KH / EN** tags switch one field's data language. **Load options** reads a custom dropdown's real choices. **After …** means the choices appear once the field above is chosen.
   - **Test photo** attaches one of two bundled white-background portraits marked TEST. The photo always matches the applicant's name and gender automatically (in **Step by step**, **All steps** and keyboard quick fill), following the reviewed or page gender and otherwise the generated profile. To use the other photo for one field, select **Test photo · Female** or **Test photo · Male** in its row. A populated photo row defaults to **Keep current photo**. You can change that selection to replace just the portrait. Photo attachments support PNG, JPEG and WebP. Document fields can use **Test PDF**. You can also choose your own file (up to 10 MB; kept in memory only). A file already in the box is kept while its row says Skip; choosing a test file or your own file in that row replaces it. Allowed types follow the site's list and also go by file extension when Windows reports no file type (.jpg and .jpeg count as the same).
4. Choose **All fields** or **Required \*** next to the Fill button. Required-only fills just the fields marked with a red \*, and dims the rows it will skip. The choice is remembered.
5. Click **Fill form**. Linked addresses are filled in order (province → district/khan → commune/sangkat → village). Fields that can't be filled are outlined in red on the page; **Copy details** on the warning copies diagnostic information for the developer.
6. Check the page, then submit it yourself.

In **Step by step** and **All steps**, AutoFill selects dropdown options as soon as the page makes them available, even when the review window is in front. For linked address fields, it waits for the choices that belong to the selected parent. When a checkbox, radio or dropdown makes the site load data from its server (a "Loading…" / កំពុងដំណើរការ... box or spinner), AutoFill waits until loading ends and the page stops changing before it fills the next field. Fields that appear afterwards are scanned and filled before **Next**. If the site fills fields itself after the tick (for example "use my account details" fills gender, nationality or a photo from its server), AutoFill keeps the site's values instead of overwriting them, and the test photo follows the gender the site filled in. If that gender differs from the test person, AutoFill switches to a person of that gender and refills the names and test photo it wrote, so name, gender and photo always match. **All steps** also waits for pending uploads before advancing.

**Pop-up forms.** With the AutoFill window open, click **Add**, **Create**, **បន្ថែម**, **បង្កើត**, or **+**, or let AutoFill choose a recognized opener. AutoFill writes test data into the new form’s empty fields using your selected fill scope. It keeps existing values and leaves the final submission to you. When several buttons could open different forms, click the one you want. Use **Fill all steps** to continue through a multi-step dialog.

The fill-mode buttons in the bottom controls default to **Step by step**. On a supported multi-step form, choose **All steps** there, then click **Fill all steps** to fill the current step and continue through recognized **Next** or **Continue** controls. AutoFill keeps the applicant profile and the selected fill scope. It pauses for validation, verification, or unclear navigation and leaves final submission to you. It treats a step as the review step when its title says so (for example Review, Summary, Confirmation, ពិនិត្យឡើងវិញ, សេចក្តីសង្ខេប), when it is the last step and offers Submit or Finish but no Next, or when a page without a step bar shows only read-only fields and a Submit button. It does not scan or fill the review step; it only ticks an information-accuracy declaration if one is shown. **Stop** works at once: the page stops filling before the next field, the window is usable again straight away, and no further step is taken.

**Status sign and one-click Next step.** A coloured sign in the step bar always says what AutoFill is doing and what to do next. It counts the rows in the table (not fill attempts or retries):
- Blue, pulsing, while busy: Reading the fields…, Filling fields…, Checking this step…, Fixing refused fields…, Going to the next step…
- Green when done: **✓ Step 3 of 4 done · 9/9 filled** with a **Next step →** button; **✓ Last step · 9/9 filled · check, then submit yourself**; **✓ Completed · check and submit yourself** on the review step; **✓ Done · 7/7 filled** on a single-page form.
- Amber when it needs you: **! 2 of 9 not filled · fix the red rows, then Fill form**, **! Paused · needs you**, **! No Next button found · use the page**.
- Grey after **■ Stopped**.

**Next step →** presses the page's own Next for you (with the same safety checks as All steps: never Submit, never a link to another page), waits for the new step and scans it, usually in well under a second. The sign then says **→ Step 4 of 4 · check the values, then Fill form**. The sign always belongs to the step on screen: if you move with the page's own Next, Back or step bar, the old step's message is replaced within about a second (for example **→ Step 3 of 4 · check the values, then Fill form**, **→ Last step (4 of 4) · check the values, then Fill form**, or **✓ Completed** on the review step). The sign and button are in English or Khmer with the rest of the window.

**New data** makes a new test person. **Clear form** becomes available when the page has an editable value to remove. If a dialog is open, Clear applies to that dialog. It asks for confirmation and preserves attachments. It also empties date and map-picker boxes and unticks styled checkboxes and switches. Styled dropdowns without a × button keep their choice; AutoFill tells you how many, so you can change them on the page.

Choose **Settings → Test runs → Export report** to save the latest 50 runs as Markdown in English or Khmer. Choose a destination in the Save As dialog. Browsers without a file picker use a standard download.

The report opens with an **Overview** (how many runs finished without problems, with ✅ ⚠️ ⏹️ ⏳ status icons) and a **Needs attention** list that gives, for each problem run, the step, why it stopped and the labels of the fields to check. The **Summary** table shows each run's status, start time, mode, site, last step, filled / attempted, failed count and duration. Under **Run details**, each run has a short fact table followed by its step log, with validation messages, failed rows, slow fields (over 1 second) and step changes. **Ready for review** means the form reached the manual submission step. [Example report](test-run-example.md)

Reports include UTC timestamps and the site. Field labels may appear in the Needs attention list; field values, attachments and API keys are never included. Incognito runs have a separate session log. Recording starts with version 3.3.0.

**Alt+Shift+K** fills empty fields with Khmer data and **Alt+Shift+E** fills them with English data. Both shortcuts use local data and skip the review table. Fields whose labels ask for Khmer or Latin still get that language. If the page can't be filled, the toolbar icon shows an orange "!" for a few seconds.

In the AutoFill window, **Ctrl+Enter** clicks **Fill form**, **Ctrl+Shift+S** scans the page, and **Esc** closes Settings. Hover over Scan or Fill to see these shortcuts.

The interface starts in Khmer with the light theme. The header buttons switch the interface language (ខ្មែរ / EN), the theme, open **Settings**, or open the [user guide](guide.html) in English and Khmer.

## Test data

The local generator in `gen.js` creates one consistent person per scan:

- **Names and gender** always match (first names are tagged male or female; unisex names are left out). Titles such as Mr / Ms or លោក / លោកស្រី follow the gender.
- **Relatives**: the father shares the surname, the mother is female, the spouse is the opposite gender, and everyone has a different first name.
- **Addresses** are real places: every province, district and commune of Cambodia (25 / 210 / 1,652) with two real villages each, from `places.js`. The village, commune, district and province always belong together and say the same place in English and Khmer (Phum Prey Thum, Prey Sa, Dangkao, Phnom Penh / ភូមិព្រៃធំ សង្កាត់ព្រៃស ខណ្ឌដង្កោ រាជធានីភ្នំពេញ). About a third of people live in Phnom Penh. Boulevards appear only in Phnom Penh. Latin names use plain letters (no accents).
- **Government forms**: ministry, department and issuing office (ក្រសួង, នាយកដ្ឋាន, អង្គភាពចេញ) get a real ministry, department or provincial hall; vehicle type, plate number (2AB-1234), land title (12345678-0001), plot number, land area (m² or hectares), civil servant ID, family book, residence book, birth and marriage certificate numbers (389/1996) get their own formats. A number-only box never gets letters.
- **Placeholder examples** set the format of codes, licences and short text: `REC-2023-0001` gives `REC-2025-4168`, `e.g. Truck` gives Truck.
- **Dates** depend on the field: birth fields use the birth date, expiry fields get a future date, and other dates are recent. ID and passport issue dates fall after the person's 18th birthday, within the last 9 years. Generated people are 20–50 years old, and age matches the birth date.
- "Surname and given name" labels (គោត្តនាម និងនាម) get a full name. Khmer and Latin twin fields name the same person.
- Values respect each field's maxlength, pattern and min/max. **Sliders** get a number inside their own min, max and step.
- **Values fit the form's subject.** AutoFill reads the field's section heading, then the form title, tab title and step name, and recognises education / scholarships, health, jobs, farming, business / licences, travel / visas, events, banking / loans and contact / support forms. Reason, purpose, message and description boxes then get sentences about that subject (a scholarship "Reason" talks about studies, a hospital "Reason for visit" about a check-up), short text boxes get a fitting answer (Field of study → Computer Science), and "Organisation" boxes get a school, hospital or bank. The Khmer and Latin versions of a field say the same thing. For example, a visa appointment gets a travel-related reason, and a Khmer workshop heading (សិក្ខាសាលា) gets an event-related reason. Forms with no recognised subject get general text.
- **Organisations**: a school, university, bank or hospital field gets a real-looking institution of that kind (for example ACLEDA Bank / ធនាគារអេស៊ីលីដា), not a "Co., Ltd." name. "Number of …", "How many …" and ចំនួន… are counts, not codes. WhatsApp / Telegram / contact numbers are phone numbers.
- **Animal and plant names**: a name column under an animal or plant heading (for example a list titled "Wildlife list" / បញ្ជីឧបសម្ព័ន្ធសត្វព្រៃ, or "Plant list") gets a real species, not a person's name. Khmer columns get the Khmer name (ក្រៀល), Latin/English columns the common name (Sarus crane), and scientific-name columns the binomial (*Antigone antigone*); every column of the row is the same species. A head count (ចំនួន (ក្បាល), heads) gets a small number, 1–10. Only the field's label and its own section heading count, so the applicant's own name on a wildlife permit stays a person's name, and so do owner / keeper / applicant names.
- **Map coordinates** (lat, long, GPS, កូអរដោនេ, រយៈទទឹង / រយៈបណ្តោយ, or a read-only box with a "pick on map" / ផែនទី button) get a point near the person's province in Cambodia, in the format the box shows (for example `11.596493, 104.925474`). Separate latitude and longitude boxes each get their own number. If the box is locked and only set through its map button, AutoFill opens the map pop-up, types the latitude and longitude there (or clicks the middle of the map when there are no boxes), confirms with OK / Use this point / ជ្រើសរើសទីតាំង / យល់ព្រម / បញ្ជាក់, and checks that the box now shows a point. The map button may be a few levels away from the box (for example in the next column), and may say map, pin, GPS, location, ផែនទី or ទីតាំង. The point is near the capital of the address's province; all 25 Cambodian provinces are covered.

## Optional Gemini generation

Open **Settings**, add up to 10 API keys (type them, paste several at once, or use **Import** to read them from a .txt / .json file; **Export** saves them to a text file that you should keep private), choose a model available to your account and click **Test**. Turn on **Use Gemini for new data** and click **Save**. Scan, or click **New AI data**. AutoFill tries the next API key if one fails and falls back to local data if generation fails. Gemini answers quickly because it is asked to skip long reasoning. To keep values accurate on any website, each field's label decides its value, and Gemini also sees the field's section heading, its placeholder (whose example format it follows) and what the form is for (page heading, tab title and step name). [Get an API key in Google AI Studio](https://aistudio.google.com/apikey).

**Speed.** Only the instructions that matter for the fields on the page are sent, so answers come back faster. Forms with more than 25 fields are split into parts of 20 that Gemini answers at the same time, all for the same person. After you click **New AI data**, the next set is prepared in the background, so the next click is instant (it is dropped if you change the model, keys or AI switch).

Until a key is saved, AutoFill suggests Gemini in three places: the welcome box, a tip on the start card, and a notice after a fill (shown after the first three fills at most). Each has a **Set up AI** button that opens Settings.

**Lists with an Add button.** When a step has an empty list (a table, or a `role="table"` / `role="grid"` list, showing "No data", គ្មានទិន្នន័យ or similar) and one Add button next to it (Add, Add row, New item, បន្ថែម…, for example បន្ថែមសត្វព្រៃ), **Step by step** and **All steps** both click it, fill the form that opens (a pop-up or an inline form on the page), save it, and check that one row now shows. Lists that already have a row are skipped. With **Required *** only lists marked required are filled.

**Automatic scan and rescan.** Opening AutoFill on a page with a form scans it straight away. When AI prepares suggestions after a scan, you can click Fill to use the values already shown. While the window is open, the page tells AutoFill as soon as fields appear or are removed, a pop-up or inline form opens or closes, or the step changes; the table usually updates in well under half a second (AutoFill also checks every second as a backup). It waits until the page has been quiet for 100 ms (never more than 400 ms, even on a page that keeps animating), and holds the update for 1.5 seconds while you are typing or choosing in the table, or while Settings is open. A cursor merely left in the table does not block it. This works on any website: new text boxes, dropdowns (including custom ones marked as a combobox), checkboxes, radios, fields inside web components, and upload boxes whose real file input is hidden behind an Upload button, or that have no file input at all until Upload is clicked (for example a document field that appears after you choose a role). Such a box is listed as an attachment row named after the caption above it and filled with the test PDF; it counts as filled once the box shows the file name (any extension, including your own .gif, .txt or .heic files). Values and types you changed in the table are kept for every field still on the page; new fields get new values, and a notice says how many were found.

**Fixes common problems by itself.** AutoFill tries once to solve these before it stops and asks you:
- **When the site rejects a value**, AutoFill checks the affected field for changed constraints and linked error text. A message such as “Must start with KH- followed by 6 digits” can be handled locally. For other errors it tries a fresh test value. If Gemini is enabled, it can also request a suggestion for those fields, with an eight-second timeout. AutoFill checks the candidate against the available browser constraints before retrying, then reads the page again to see whether the site accepted it.
- **A required field is still empty or invalid before Next** (in **All steps**): those fields are refilled once with new values, then the step is checked again.
- **A success pop-up** ("Saved successfully", រក្សាទុកដោយជោគជ័យ) with a single OK / Close button and nothing to fill is closed, and All steps carries on. Pop-ups with errors, questions, consent, delete, submit or payment, or more than one button, are always left for you.
- Already built in: Next is clicked again if the page does not react, newly required fields after Next are filled, and it waits for uploads, spinners and saves.
Each fix is listed in the run report (**Export report**).

**Errors and save problems on any site.** Before and after **Next**, AutoFill reads error text under fields from common form libraries (Bootstrap, Ant Design, Element, MUI, Vuetify, Quasar, Naive UI, PrimeReact and plain "error" styles), waits while an upload still shows progress, and recognises "failed to save" / "please fill in" messages in common toast and alert styles in English and Khmer. It then stops with a clear reason instead of moving on.

When **All steps** pauses before **Next**, the page report (**Copy details**) ends its Navigation line with `last Next pause: …`, the exact reason.

## Works on / limitations

Use AutoFill on contact forms, registrations, surveys and applications. It reads HTML autocomplete hints such as `given-name`, `organization-title` and `postal-code`, along with field labels and types. If a page contains several visible forms, click a field in the one you want before scanning. Otherwise, AutoFill prefers a single form in the main content. Its built-in profiles use Cambodian names and addresses in Khmer or English.

AutoFill handles native inputs, selects, radios, checkboxes, sliders, dates and file uploads, fields inside web components (open Shadow DOM, also nested), plus custom dropdowns and date pickers from common libraries such as Ant Design, Element Plus, Vuetify, PrimeVue, Quasar, MUI and React Select. Multi-step sites can identify the active step with `aria-current="step"` in a list.

Pop-up calendars are filled by a general calendar reader. It works out which date each day cell is (from `data-value`, `data-date`, `data-day`, `data-timestamp`, `datetime` or labels like "Monday, July 15th, 1994", including Khmer month names and digits), which month is showing (from the cells, month/year dropdowns or the header text), and how to move between months (prev/next month or year controls found by label, title, class or arrow symbol). It confirms with OK/Apply when the picker needs it, and counts the field as filled only if it then shows the requested date. Tested with DayPicker/shadcn, Bootstrap Datepicker, react-datepicker (with month/year dropdowns), Reka UI and a Khmer calendar.

- Unusual custom dropdowns or date pickers may fail; they are outlined in red. Custom dropdowns and date pickers built inside web components are not supported yet; plain fields inside them are. Closed Shadow DOM can't be read by any extension.
- An opener button with an unusual caption ("Click here", "Join the program") is not clicked; click it yourself and AutoFill picks up the form.
- An embedded form hosted on another site requires browser access to that site too. Browsers block extensions on `chrome://` pages, the Web Store and PDFs.
- CAPTCHAs, one-time codes and card numbers are never filled.
- Sites that validate uploaded images (face detection, minimum size) may reject the test photo.
- If Scan finds the photo control, it lists an attachment row even when the site creates its file input only after you press **Upload**. Choose **All fields** to include an optional photo. If the row is missing, use **Settings → Help with a website → Copy page details** to report the control. If the site opens a crop window, AutoFill confirms it and then waits up to 15 seconds while the site processes the photo. A photo box that the site draws again after the upload, or a success notice such as "Image processed successfully" / រូបភាពត្រូវបានដំណើរការដោយជោគជ័យ, counts as filled.
- "Required" is based on how the page marks a field: a \* in the label, the `required` / `aria-required` attribute, a CSS asterisk or common form-library classes.

## Storage and privacy

- `activeTab` and `scripting` let AutoFill read and fill the form only on the tab where it was opened.
- **Optional website access** (asked only when you use it, never at install): when ↻ moves AutoFill to a tab it cannot reach yet, the browser asks whether AutoFill may work on websites, so ↻ can follow you to any tab. AutoFill still only touches a page when you scan or fill it. You can remove this access at any time in the browser's extension details (Site access).
- Settings, API keys, the fill-scope choice and recent values are stored in this browser. AutoFill also remembers review values for each matching form and URL. Reopen AutoFill or scan again to recover them. Values already on the page take priority. Password and file fields are excluded from saved drafts. Private-window drafts last for the browser session. **Clear form** removes the current draft and **Reset all** removes saved drafts.
- Local and Gemini generation share a history of the latest 1,000 distinct values per tracked kind, including full names, emails, phone numbers and identifiers. Clicking **New data** adds to that history even before filling. Full names are tracked separately for Khmer and Latin script. AutoFill keeps the local set if Gemini repeats a tracked value. Older values can recur after they leave the history. Dropdowns, first names, surnames and other fields with limited valid values can repeat sooner. Later steps of the same form reuse the current profile.
- When a value is refused and Gemini is on, the self-repair also sends that field's label, constraints, the refused test value and the site's error message.
- Gemini generation sends eligible field labels, section headings, placeholders, the page heading / tab title / step name, types, language hints, constraints, available choices and a sample of recent values to Google's Gemini API, authenticated with your API key.
- **Clear form**, **Clear** (used values) and **Reset all** each ask for confirmation. Reset all deletes API keys, settings and history.

## Project files

| File | Purpose |
|---|---|
| `manifest.json` | Extension entry points, permissions and shortcuts |
| `background.js` | Review-window lifecycle and keyboard shortcuts |
| `popup.html`, `popup.js` | Review window: table, buttons, settings, notices and scan state |
| `filler.js` | Page scanning, dropdowns, dates, attachments and filling |
| `gen.js` | Local test data, field detection rules and value generation |
| `places.js` | Real Cambodian places (210 KB, generated, do not edit) |
| `tools/build-places.cjs` | Rebuilds `places.js` from the Pumi data files |
| `ai.js` | Gemini requests and API key handling |
| `i18n.js`, `theme.js` | Interface texts (Khmer / English) and theme |
| `guide.html`, `guide.js` | Bilingual user guide |
| `portraits/` | The two bundled test photos |
| `fonts/`, `icons/` | Bundled Kantumruy Pro font, 16/32/48/128 px AutoFill icons, and the full-size Guide logo in `autofill-full.png`. Historical icons are in `old-4.0/`. |

To customize local data, edit `FIRST` (Latin, Khmer, gender 0/1) and `LAST` in `gen.js`. Addresses come from `places.js`; to refresh it, download `provinces.yml`, `districts.yml`, `communes.yml` and `villages.yml` from [Pumi](https://github.com/dwilkie/pumi/tree/master/data) into a folder and run `node tools/build-places.cjs <folder> [villages per commune, default 3]` (the shipped file uses 2). `ADDR` in `gen.js` is only the fallback when `places.js` is missing. Data credits and licence: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md). To recognize another label for a field type, extend its pattern in `RULES`. Reload the extension and scan again.

## Tests

Run from the project root with Node 22+ and a Chrome for Testing executable (Microsoft Edge also works, e.g. `"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"`):

| Command | Checks |
|---|---|
| `node tests/classify.cjs` | Field-type accuracy: 180 common English and Khmer labels (people, contact, ID, address, organisations, money, dates, species) with their section headings; prints each miss and the score. No browser needed |
| `node tests/report-summary.cjs` | The exported Markdown report, in English and Khmer |
| `node tests/context-values.cjs` | Values fit the form's subject (10 subjects × 20 people) and Khmer / Latin twins agree. No browser needed |
| `node tests/gov-values.cjs` | Cambodian government fields without AI (ministry, department, issuing office, vehicle, plate, land title, plot, land area, civil servant ID, family book, birth certificate) get the right type and format, and placeholder examples set the format. No browser needed |
| `node tests/places.cjs` | Real addresses: `places.js` stays under 400 KB, all 25 provinces are used, every address is a real village → commune → district chain, Khmer parts are Khmer and Latin parts plain letters. No browser needed |
| `node tests/ai-speed.cjs` | Gemini requests with a fake Gemini: only the rules for fields on the page are sent, big forms (over 25 fields) split into parallel parts of 20 that share one person, every field answered. No browser or API key needed |
| `node tests/wizard-recovery.cjs "path/to/chrome"` | Scanning, filling and All steps on local test forms, the status sign's row count and colour, instant Stop (under 300 ms), the one-click Next step button, the step bar staying on one row at 720 px and 420 px, the sign following the page's own Next, including pop-up forms (opened by you, by the site, or behind Apply now), save errors on a normal site, automatic rescan that keeps table edits (timed: under 1.8 s), an upload box revealed by a choice, and a photo box redrawn after server processing |
| `node tests/self-repair.cjs "path/to/chrome"` | Checks identifier patterns, decimal steps, changed constraints, fresh email retries, Khmer numeric feedback, partial repairs, mocked Gemini suggestions and handling of success dialogs |
| `node tests/follow-tab.cjs "path/to/chrome"` | One AutoFill window follows you: the toolbar icon on another tab, or switching tabs and pressing Refresh, moves the same window there and scans the new page (never a second window) |
| `node tests/shadow-slider.cjs "path/to/chrome"` | Fields inside web components (nested too) and sliders are scanned in page order and filled |
| `node tests/ui-screens.cjs "path/to/chrome" [folder]` | Captures review and Settings screenshots. Checks the review window and Guide at six sizes in Khmer and English, including control visibility, narrow field cards and Guide content width. |

Before releasing, run all eleven and look through the screenshots from `ui-screens.cjs`.
