// UI screenshot check. Run from the project root:
// node tests/ui-screens.cjs "path/to/chrome" [output folder]
// Loads the extension, scans a local form, and captures the review window (light, dark, narrow) and Settings.
// Fails if an icon is drawn oversized, key controls have no size, the window scrolls sideways or the font is missing.
// Open the PNGs to compare against the previous version before releasing.
const fs=require('fs'),path=require('path'),os=require('os'),http=require('http'),{spawn}=require('child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,l,t=20000){const d=Date.now()+t;while(Date.now()<d){const v=await f();if(v)return v;await sleep(100)}throw Error('timeout '+l)}
(async()=>{
if (!process.argv[2] || !fs.existsSync(process.argv[2])) { console.error('Pass the path to a Chrome for Testing executable.'); process.exit(2); }
const root=path.resolve(__dirname,'..'), out=process.argv[3] || fs.mkdtempSync(path.join(os.tmpdir(),'autofill-screens-'));
fs.mkdirSync(out,{recursive:true});
const problems=[];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'af-shot-')),ext=path.join(temp,'ext'),prof=path.join(temp,'p');fs.mkdirSync(ext);
for(const n of fs.readdirSync(root)) if(/\.(js|html|json|css)$/.test(n)||['fonts','portraits','icons'].includes(n)) fs.cpSync(path.join(root,n),path.join(ext,n),{recursive:true});
const mf=path.join(ext,'manifest.json'),m=JSON.parse(fs.readFileSync(mf));m.host_permissions.push('http://127.0.0.1/*');fs.writeFileSync(mf,JSON.stringify(m));
const html='<!doctype html><meta charset=utf-8><body><form><h2>Registration</h2><label>ឈ្មោះ *<input required></label><label>Email<input type=email></label><label>Phone<input type=tel></label><label>ភេទ<select><option></option><option>ប្រុស</option><option>ស្រី</option></select></label><label>Date of birth<input type=date></label><label>Photo<input type=file accept="image/*"></label><label><input type=checkbox> I agree</label><button type=button>Next</button></form>';
const srv=http.createServer((_,r)=>{r.setHeader('Content-Type','text/html; charset=utf-8');r.end(html)});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+srv.address().port;
const b=spawn(process.argv[2],['--headless','--no-first-run','--disable-gpu','--disable-extensions-except='+ext,'--load-extension='+ext,'--user-data-dir='+prof,'--remote-debugging-pipe','about:blank'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let id=0,buf='';const req=new Map();
b.stdio[4].setEncoding('utf8').on('data',d=>{buf+=d;let e;while((e=buf.indexOf('\0'))!==-1){const msg=JSON.parse(buf.slice(0,e));buf=buf.slice(e+1);if(req.has(msg.id)){req.get(msg.id)(msg);req.delete(msg.id)}}});
const send=async(method,params={},sessionId)=>{const mm={method,params,sessionId,id:++id};const p=new Promise(r=>req.set(mm.id,r));b.stdio[3].write(JSON.stringify(mm)+'\0');const r=await p;if(r.error)throw Error(r.error.message);return r.result};
const ev=async(s,x)=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
const att=async t=>(await send('Target.attachToTarget',{targetId:t,flatten:true})).sessionId;
// Layout checks that catch missing or broken styles (e.g. an icon drawn at full size).
const CHECK=`(() => { const out = [], W = innerWidth;
  for (const svg of document.querySelectorAll('svg')) { const r = svg.getBoundingClientRect(); if (r.width > 48 || r.height > 48) out.push('oversized icon ' + Math.round(r.width) + 'px in ' + (svg.parentElement.className || svg.parentElement.id || svg.parentElement.tagName)); }
  for (const el of document.querySelectorAll('header, #scan, #fill, #ver')) { const r = el.getBoundingClientRect(); if (!el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && (r.width === 0 || r.height === 0)) out.push('#' + (el.id || el.tagName) + ' has no size'); }
  if (document.documentElement.scrollWidth > W + 1) out.push('page scrolls sideways (' + document.documentElement.scrollWidth + ' > ' + W + ')');
  const rows = document.querySelectorAll('tbody tr'); if (rows.length && $('settings').hidden && rows[0].getBoundingClientRect().height > 120) out.push('table row too tall');
  if (!getComputedStyle(document.body).fontFamily.includes('Kantumruy')) out.push('Kantumruy font not applied');
  return out; })()`;
try{
let ws;const w=await until(async()=>{for(const t of (await send('Target.getTargets')).targetInfos) if(t.type==='service_worker'&&t.url.endsWith('/background.js')){const s=await att(t.targetId);if(await ev(s,"globalThis.chrome?.runtime?.getManifest?.().name")==='AutoFill'){ws=s;return t}}},'worker');
const pg=await send('Target.createTarget',{url:base});
const tab=await until(()=>ev(ws,"chrome.tabs.query({}).then(ts=>ts.find(t=>(t.url||t.pendingUrl||'').startsWith('http://127.0.0.1'))?.id)"),'tab');
await ev(ws,"chrome.storage.local.set({apiKeys:['AIzaSyA1111111111111111111111111111111','AIzaSyB2222222222222222222222222222222','AIzaSyC3333333333333333333333333333333'],useAI:true})");
const shot=async(name,s,W,H)=>{await send('Emulation.setDeviceMetricsOverride',{width:W,height:H,deviceScaleFactor:1,mobile:false},s);await sleep(500);const bad=await ev(s,CHECK);for(const p of bad)problems.push(name+': '+p);
const r=await send('Page.captureScreenshot',{format:'png'},s);fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
const reviewUrl = w.url.replace('background.js','popup.html?tab='+tab);
await ev(ws, 'chrome.windows.create({type:"popup",focused:true,width:720,height:540,url:' + JSON.stringify(reviewUrl) + '}).then(win => win.id)');
const pop = await until(async () => (await send('Target.getTargets')).targetInfos.find(t => t.url === reviewUrl), 'review window');
const ui = await att(pop.targetId);
await send('Page.enable',{},ui);
await until(()=>ev(ui,"typeof items!=='undefined'"),'ui');
await shot('1-empty',ui,720,540);
// First open shows the welcome box once; close it so the next screenshots show the review window itself.
if(!(await ev(ui,"!document.getElementById('welcome').hidden")))throw new Error('Welcome box did not show on first open');
await ev(ui,"document.getElementById('welOk').click()");
await ev(ui,"scanPage()");await until(()=>ev(ui,"items.length>0"),'scan',15000);
await shot('2-scanned',ui,720,540);
// After Fill form: the status sign in the step bar says whether everything was filled
await ev(ui,"$('fill').click()");await until(()=>ev(ui,"!$('runStatus').hidden && $('runStatus').dataset.tone!=='work'"),'status sign',15000);
await ev(ui,"document.querySelector('#toasts').replaceChildren()");await shot('2b-filled',ui,720,540);
await ev(ui,"$('openSettings').click()");await shot('3-settings',ui,720,540);
await ev(ui,"document.querySelector('#settings').scrollTop=400; document.querySelector('#settings').scrollTo?.(0,400)");await shot('4-settings-scroll',ui,720,540);
await ev(ui,"$('closeSettings').click(); document.documentElement.setAttribute('data-theme','dark')");await shot('5-dark',ui,720,540);
await shot('6-narrow',ui,420,540);
const sizes = [[320,480], [375,500], [420,540], [640,480], [720,540], [1024,700]];
const guide = await send('Target.createTarget', {url:w.url.replace('background.js','guide.html'), background:true});
const guideSession = await att(guide.targetId);
await until(() => ev(guideSession, "document.readyState === 'complete' && !!document.querySelector('.hero img')"), 'Guide loaded');
for (const [name, session] of [['review',ui], ['Guide',guideSession]]) {
  const expected = await ev(session, "chrome.runtime.getURL(chrome.runtime.getManifest().icons['32'])");
  const declared = await ev(session, "document.querySelector('link[rel=icon]').href");
  if (declared !== expected) throw Error(name + ' favicon differs from the manifest icon');
  await until(() => ev(session, 'chrome.tabs.getCurrent().then(t => t?.favIconUrl)').then(url => url === expected), name + ' tab icon');
}
for (const language of ['kh','en']) {
  for (const session of [ui, guideSession]) await ev(session, "I18N.set('" + language + "')");
  for (const [width,height] of sizes) {
    const metrics = {width,height,deviceScaleFactor:1,mobile:false};
    for (const session of [ui, guideSession]) await send('Emulation.setDeviceMetricsOverride', metrics, session);
    await ev(ui, 'document.fonts.ready'); await ev(guideSession, 'document.fonts.ready'); await sleep(100);
    const clipped = await ev(ui, `(() => {
      const issues = [];
      for (const id of ['langBtn','scan','fill','statusNext','runStatus']) {
        const el = document.getElementById(id);
        if (el.hidden) { issues.push(id + ' hidden'); continue; }
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (r.width < 1 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !el.contains(hit)) issues.push(id);
      }
      const area = document.getElementById('wrap');
      if (area.clientHeight < 45 || (innerWidth < 640 && area.scrollWidth > area.clientWidth + 1)) issues.push('field list');
      return issues;
    })()`);
    const wide = await ev(guideSession, `[...document.querySelectorAll('.hero img,.hero button,section,section table,section .card')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.width && (r.left < -1 || r.right > document.documentElement.clientWidth + 1);
    }).map(el => el.tagName + ' ' + el.className)`);
    const aligned = await ev(guideSession, `(() => {
      const logo = document.querySelector('.hero img');
      const firstSection = [...document.querySelectorAll('section')].find(s => s.getClientRects().length);
      return logo.complete && logo.naturalWidth > 0 && logo.naturalWidth === logo.naturalHeight &&
        Math.abs(logo.getBoundingClientRect().left - firstSection.getBoundingClientRect().left) < 1;
    })()`);
    if (!aligned) problems.push(language + ' ' + width + ' Guide logo alignment');
    if (language === 'kh' && (width === 320 || width === 1024)) {
      const capture = await send('Page.captureScreenshot',{format:'png'},guideSession);
      fs.writeFileSync(path.join(out,'guide-' + width + '.png'), Buffer.from(capture.data,'base64'));
    }
    if (clipped.length || wide.length) problems.push(language + ' ' + width + 'x' + height + ' review [' + clipped + '] Guide [' + wide + ']');
  }
}
if(problems.length){console.error('UI problems:\n- '+problems.join('\n- '));process.exitCode=1}
else console.log('UI screens look right. Screenshots: '+out);
}catch(e){console.error('ERR',e.message);process.exitCode=1}finally{b.kill();srv.close()}
})();
