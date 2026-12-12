# Changelog

All notable changes to AutoFill.

## 4.3.6

- Birth dates in calendar-only fields fill much faster: in our tests, under about 1.5 seconds instead of one click and one wait per month, which could take many seconds for a date 20–50 years back.
  - AutoFill presses the calendar's arrow several times at once while the calendar keeps up.
  - If the calendar is too slow or animates between months, AutoFill opens its year view by clicking the "Month Year" title, picks the year (paging through decades if needed), then the month.
  - Calendars without a year view still work as before, just with fewer waits.


## 4.3.5

- Automatic rescan is faster. The page reports new or removed fields 100 ms after it goes quiet instead of 300 ms, and never waits more than 400 ms on pages that keep animating.
- The backup check runs every second instead of every 2 seconds.
- A change that arrives while AutoFill is still checking the page is handled right after that check instead of waiting for the next one.

## 4.3.4

- Removed an unused "follow the system" theme mode from the theme code. The theme button still switches between Light and Dark, and AutoFill remembers your choice.

## 4.3.3

- Once a Gemini API key is saved, the review window stops showing the **Connect AI** tip.
- The page connection badge animates: a green ripple while connected and a short green flash when the connection comes back. The dot blinks while AutoFill checks the page.
- The **Gemini AI** pill shows a light shimmer when AI is on.
- These animations stop when the system's reduced-motion setting is on.

## 4.3.2

- The Guide's section menu uses rounded buttons, highlights the section you are reading, and scrolls that button into view in narrow windows.
- Quick fill (Alt+Shift+K / Alt+Shift+E) no longer reports a failure when only one frame of the page fails; it fills the other frames and records the run as partial.
- Quick fill sends the page scripts only to frames that do not already have them, so repeated shortcuts start faster.
- The version number now comes only from `manifest.json`.
- Gemini API keys are stored unencrypted in the browser's local extension storage on this device. Use keys meant for testing.

## 4.3.1

- The new black-and-white AutoFill logo appears in the browser toolbar, on the extensions page, and in the review window and Guide.
- The language picker shows the current choice directly. Open it to choose Auto, Khmer, or English.
- **Step by step** and **All steps** are buttons alongside **All fields** and **Required**. In narrow windows, some buttons show icons to keep the controls on one line.

- **New data** and **New AI data** share a local history of up to 1,000 distinct values per tracked field type.

## 4.3.0

- With the AutoFill window open, a recognized **+**, **Add**, **Create**, **បន្ថែម**, or **បង្កើត** button opens the form and fills its empty fields in one click. This works for supported popups and inline forms, keeps existing entries, and respects **Required only**.
- A language icon marks the Auto option. The quick-fill shortcuts list Khmer first and English second.
- The Khmer interface and Guide use **ភ្ជាប់ជាមួយ AI** for the AI connection.

## 4.2.12

- The Khmer AI connection label now reads **ភ្ជាប់ជាមួយ AI** in the review window and Guide.

## 4.2.11

- The Khmer welcome button and AI settings link now say **ភ្ជាប់ AI** (Connect AI). The Khmer Guide uses the same label.

## 4.2.10

- Removed Khmer full stops from the interface, Guide, and built-in Khmer test sentences.

## 4.2.9

- The Khmer interface now identifies the language used to fill the form and tells you what to check when filling pauses. The welcome screen, Settings, and Khmer Guide use the same wording for those actions.

## 4.2.8

- The Guide tab, review window and toolbar use ribbon-specific icon filenames so a browser can distinguish the new artwork from the previous logo. The Guide header aligns the ribbon with the content below.

## 4.2.7

- Removed unused review-window styles and grouped earlier release notes so the installation instructions are easier to find.
- Automated layout checks now cover the review window and Guide in Khmer and English at six Chrome window sizes, from 320 × 480 to 1024 × 700.

## 4.2.6

- AutoFill now uses the blue-and-red ribbon logo on the browser toolbar, extensions page, review window and Guide.

## 4.2.5

- Changing a field type keeps keyboard focus on that row. Redrawing the same review preserves the selection in an unchanged text value.
- Value inputs and per-field language buttons include the field name in their accessible labels. The review pane and step indicator respect the system’s reduced-motion preference when scrolling and showing progress.

## 4.2.4

- Long forms open their review table faster. Each field shows its detected type immediately and loads the full list when you focus or open the picker.
- AutoFill checks the next field just before writing. If entering a name makes the site supply a contact email, AutoFill keeps that email. Filling native fields also preserves the page’s scroll position during focus.
- The step bar can show the current step and total on compact forms that expose that information to assistive technology, even when only one step is visible.

## 4.2.3

- AutoFill reads common identifier patterns and numeric limits before filling. For example, it can generate a permit code with two uppercase letters, a dash and four digits, or a measurement on the form’s decimal scale.
- When a site refuses a value, AutoFill reads the current rules and the field’s validation message. It can correct common digit counts, prefixes and numeric ranges locally. A row that still needs attention shows the site’s message when available.

## 4.2.2

- The data language menu shows **Auto**, **ខ្មែរ**, then **English**. The arrow keys follow the same order.
- The review window can follow a form inside a visible embedded frame, including nested frames. When several forms are visible, click a field in the form you want and scan. The step bar, fill and clear actions follow that form.

## 4.2.1

- The review window shows a form on first scan and follows field changes inside open web components. Ordinary forms have a **Form review** heading.
- The step bar recognises accessible step controls, labelled progress bars and more stepper layouts. **Next step** appears after a fill when the form exposes a suitable Next action.

## 4.2.0

- New logo: a bold blue A with a red crossbar on a white rounded square, used for the toolbar button, window icon, extensions page, review window header and Guide page. It stays sharp from 16 px to 128 px and is readable on light and dark toolbars. The previous icons are kept in `icons/old-4.0/`.
- Uploads: choosing a test PDF or your own file now replaces a file already in the box instead of silently doing nothing.
- Uploads: document boxes that show the name of the file you sent count as filled right away (no more 10-second wait and false "failed" for .gif, .txt, .heic and similar).
- Your own files: no longer rejected as the wrong type when Windows reports no file type, or for .jpg vs .jpeg / image/jpg vs image/jpeg.
- Your own files: a file that cannot be read (locked or moved) now shows a warning instead of nothing.

