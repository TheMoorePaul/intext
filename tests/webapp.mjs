// Tests of the web app (the PWA): InText as built, running in a real Chrome with the browser's own storage, the way someone uses
// a self-hosted copy. Creating a Binder, writing, reopening after a reload, the Trash, and opening with no connection at all.
//
//   npx vite build && node tests/webapp.mjs [dist folder]        (CHROME=/path/to/chrome if it isn't found by itself)
//
// Like tests/editor.mjs it needs no test libraries: Chrome is driven over the DevTools Protocol with Node's own http and WebSocket.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist'));
let passes=0,fails=0;
const ok=(c,m)=>{if(c){passes++;console.log('  ok   '+m)}else{fails++;console.log('  FAIL '+m)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const colorsMod=await import(new URL('../src/colors.js',import.meta.url).href);   // the palette, to know which color initials give

// ---- a static server for dist/, which can be switched off to test working offline ----
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.json':'application/json','.webmanifest':'application/manifest+json','.aff':'text/plain','.dic':'text/plain'};
let online=true;
// The same security headers a self-hosted copy sends (deploy/security-headers.conf), so anything they would block fails here
const HEADERS=Object.fromEntries([...fs.readFileSync(path.join(root,'deploy/security-headers.conf'),'utf8').matchAll(/^add_header ([\w-]+) "([^"]+)" always;/gm)].map(m=>[m[1],m[2]]));
const server=http.createServer((q,r)=>{
  if(!online){r.socket.destroy();return}                     // as good as no connection
  const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(dist,u==='/'?'index.html':u);
  if(!f.startsWith(dist)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,Object.assign({'content-type':TYPES[path.extname(f)]||'application/octet-stream'},HEADERS));fs.createReadStream(f).pipe(r);
});
// localhost, not 127.0.0.1: service workers need a secure address, and localhost counts as one
await new Promise(r=>server.listen(0,'localhost',r));
const site='http://localhost:'+server.address().port+'/';

// ---- Chrome (as in editor.mjs) ----
const chrome=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
if(!chrome){console.error('No Chrome found: set CHROME=/path/to/chrome');process.exit(1)}
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'intext-web-'));
const proc=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--window-size=1200,900',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
let port=null,chromeErr='';proc.stderr.on('data',d=>{chromeErr+=d});
for(let i=0;i<600&&!port;i++){await sleep(100);try{port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]}catch(e){}}
if(!port){console.error('Chrome did not start within 60 seconds.\n'+chromeErr.slice(-2000));proc.kill();process.exit(1)}
const target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let seq=0;const pending=new Map(),problems=[];
ws.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.j(new Error(m.error.message)):p.r(m.result)}
  else if(m.method==='Fetch.requestPaused')fakeNet(m.params).catch(()=>{});
  else if(m.method==='Runtime.exceptionThrown')problems.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
};
// Openverse (Settings › Theme › Background) can't be reached from here: the browser's requests to it are answered by the test,
// with a search result and the fixture picture, and every request is remembered so the test can see what InText asked for.
const openverseAsked=[];
const PIC=fs.readFileSync(new URL('./fixtures/pixel.jpg',import.meta.url)).toString('base64');
async function fakeNet(p){
  const u=p.request.url;openverseAsked.push(u);
  if(/\/v1\/images\/\?/.test(u)){
    const results=[{id:'aaaa-1',title:'Misty forest',creator:'Jo Example',license:'cc0',foreign_landing_url:'https://example.org/1'},
      {id:'bbbb-2',title:'Pine road',creator:'Sam Example',license:'cc0',foreign_landing_url:'https://example.org/2'},
      {id:'cccc-3',title:'Not CC0',creator:'X',license:'by',foreign_landing_url:'https://example.org/3'}];
    return send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],
      body:Buffer.from(JSON.stringify({result_count:3,page_count:1,page:1,results})).toString('base64')});
  }
  return send('Fetch.fulfillRequest',{requestId:p.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'image/jpeg'},{name:'Access-Control-Allow-Origin',value:'*'}],body:PIC});
}
const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}))});
const js=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
const SETTLE=120;
// Clicks the way a person does, at the element's place on screen. It waits for the element to stop moving first (menus and
// panels slide in for a fraction of a second: a click aimed while they move lands on whatever is passing under it), and checks
// that the element really is what's under that point (not a panel or a neighbor covering it), so a click that would land
// somewhere else fails here, by name, instead of quietly doing the wrong thing and breaking a later test.
async function click(sel,tries=12){
  const b=await js(`(async()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});
    let r=e.getBoundingClientRect();
    for(let i=0;i<20;i++){await new Promise(f=>setTimeout(f,50));const n=e.getBoundingClientRect();if(n.left===r.left&&n.top===r.top&&n.width===r.width&&n.height===r.height)break;r=n}
    const x=r.left+Math.min(r.width/2,40),y=r.top+r.height/2,at=document.elementFromPoint(x,y);
    return {x,y,hit:!!at&&(at===e||e.contains(at)||at.contains(e)),what:at?(at.id?'#'+at.id:at.tagName.toLowerCase()+(at.className&&typeof at.className==='string'?'.'+at.className.split(' ')[0]:'')):'nothing'}})()`);
  if(!b)throw new Error('nothing to click: '+sel);
  // something passing over it (a shade fading out as the Infodrawer closes): wait a moment and look again, then give up by name
  if(!b.hit){if(tries>0){await sleep(100);return click(sel,tries-1)}throw new Error('can\'t click '+sel+': '+b.what+' is in the way')}
  for(const t of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type:t,x:b.x,y:b.y,button:'left',clickCount:1});
  await sleep(SETTLE);
}
// Waiting for something to happen. until() stops the run if it never does (it used to give up quietly, so a step that didn't
// happen, a panel that never opened, showed up later as a puzzling failure somewhere else); seen() just answers yes or no, for
// tests that check it themselves.
// (each look is cut off after 2 seconds, so a promise that never settles, like serviceWorker.ready with no worker, can't hang the run)
const seen=async(expr,ms=8000)=>{for(let i=0;i<ms/100;i++){if(await js(`Promise.race([(async()=>(${expr}))(),new Promise(r=>setTimeout(()=>r(false),2000))])`).catch(()=>false))return true;await sleep(100)}return false};
// The Infodrawer open on one of its tabs (f: Binder, c: Characters, s: Scenes), as a person would get there: ≡ only if it's
// closed (pressing it while open closes it), then the tab.
const infobar=async t=>{if(!(await js(`document.body.classList.contains('open')`))){await click('#bScenes');await sleep(300)}await click(t==='f'?'#tabF':'.tabs [data-t="'+t+'"]');await sleep(400)};
const until=async(expr,ms=8000)=>{if(!(await seen(expr,ms)))throw new Error('waited '+ms/1000+'s and this never came true: '+expr);return true};
async function answer(text){                                   // InText's own question box (ui.js ask)
  await until(`!document.getElementById('ask').hidden`);
  if(text!==undefined)await js(`(()=>{const i=document.getElementById('askI');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input'))})()`);
  await click('#askOk');await sleep(300);
}
const load=async()=>{await send('Page.navigate',{url:site});await until(`document.documentElement.classList.contains('booted')`,15000);await sleep(800)};
// Everything in the browser's storage, as paths (InText's own .binder and .config folders not opened up)
const stored=()=>js(`(async()=>{const out=[];async function w(d,p){for await(const [n,h] of d.entries()){out.push(p+n+(h.kind==='directory'?'/':''));if(h.kind==='directory'&&n!=='.binder'&&n!=='.config')await w(h,p+n+'/');else if(n==='.binder')for await(const [m,g] of h.entries())if(m==='cards'&&g.kind==='directory'){out.push(p+n+'/cards/');for await(const [k] of g.entries())out.push(p+n+'/cards/'+k)}}}await w(await navigator.storage.getDirectory(),'');return out.sort()})()`);
const shelf=()=>js(`[...document.querySelectorAll('#spRecent .rc')].map(b=>b.dataset.p)`);
const files=()=>js(`[...document.querySelectorAll('#list .fr')].map(r=>r.dataset.rel)`);

await send('Runtime.enable');await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))`});
try{
  console.log('\nThe web app in a real browser ('+path.basename(chrome)+')');
  await load();
  ok(await js(`document.documentElement.classList.contains('web')&&!document.getElementById('splash').classList.contains('closed')`),'it starts at the Shelf, like the installed app (the browser\'s own storage is there)');
  ok(await js(`getComputedStyle(document.getElementById('spUpd')).display==='none'`),'the splash has no Check for updates (the web app updates itself)');
  await js(`document.getElementById('spSet').click()`);await sleep(300);
  ok(await js(`(()=>{const b=document.getElementById('spSet').getBoundingClientRect(),l=document.getElementById('lookd'),e=document.elementFromPoint(innerWidth/2,innerHeight/2);
    return b.width>0&&!l.hidden&&l.contains(e)})()`),'the start page has Settings…, which opens Settings over it');
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(300);
  ok(await js(`document.getElementById('lookd').hidden&&!document.getElementById('splash').classList.contains('closed')`),'and Escape closes Settings, back on the start page');
  ok(await js(`(()=>{const f=document.getElementById('spQuote');return !!f.querySelector('blockquote').textContent.trim()&&!!f.querySelector('cite').textContent.trim()})()`),'the splash shows a screenwriter\'s line, with who said it and where');
  ok(Object.keys(HEADERS).length>=4&&await js(`window.__csp.length===0`),'nothing is blocked by the security headers a self-hosted copy sends'+(await js(`window.__csp.join(', ')`)?': '+await js(`window.__csp.join(', ')`):''));
  ok(await js(`fetch('manifest.webmanifest').then(r=>r.json()).then(m=>m.name==='InText'&&m.display==='standalone'&&m.icons.some(i=>i.purpose==='maskable'))`),'it can be installed: a manifest with a name, its own window and home-screen icons');

  // A new Binder: the folder chooser opens on the browser's storage, which itself can't be a Binder
  await click('#spNew');await until(`!document.getElementById('fbd').hidden`);await sleep(300);
  ok(await js(`document.getElementById('fbPath').textContent==='In this browser'&&document.getElementById('fbUse').disabled`),'Create Binder opens the folder chooser on "In this browser", where a folder has to be made first');
  await click('#fbNew');await answer('Pilot');
  ok(await js(`document.getElementById('fbPath').textContent==='In this browser/Pilot'&&!document.getElementById('fbUse').disabled`),'New folder makes one and goes into it');
  await click('#fbUse');await until(`document.getElementById('splash').classList.contains('closed')`);await sleep(1500);
  // a new Binder opens its setup, with the usual choices picked; "Use these settings" chooses them
  ok(await js(`!document.getElementById('bkd').hidden&&document.getElementById('bkH').textContent==='Set Up Pilot'&&document.getElementById('bkAge').checked&&document.getElementById('bkGo').textContent==='Use these settings'`),'creating a Binder opens its setup, with the usual backup schedule picked');
  ok(await js(`document.querySelector('#bkKinds [data-kind="feature"]').classList.contains('on')&&document.querySelectorAll('#bkKinds .on').length===1`),'it asks what the Binder is for, with Feature picked');
  await click('#bkKinds [data-kind="series"]');
  ok(await js(`(()=>{const k=document.getElementById('bkKinds'),cs=getComputedStyle(k,'::before');return k.style.getPropertyValue('--x')==='1'&&cs.transitionDuration.startsWith('0.26s')&&cs.opacity==='1'})()`),'the chosen kind\'s highlight slides over to it, as on the theme picker');
  await click('#bkGo');await sleep(800);
  ok(await js(`(async()=>{const f=await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getFileHandle('binder.json')).getFile();const j=JSON.parse(await f.text());return j.kind==='series'})()`),'choosing Series keeps it in .binder/binder.json as "kind"');
  ok(await js(`(async()=>{const f=await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getFileHandle('binder.json')).getFile();const j=JSON.parse(await f.text());return j.backups&&j.backups.mode==='age'&&j.backups.days===30})()`),'"Use these settings" keeps the choice in .binder/binder.json');
  let s=await stored();
  ok(s.includes('Pilot/')&&s.includes('Pilot/.binder/')&&s.includes('Pilot/Untitled.fountain'),'Use this folder makes it a Binder, with its .binder folder and a first screenplay');
  // that first screenplay is started as Untitled, and New Screenplay's panel then offers its title page (after Set Up);
  // Cancel keeps it Untitled, and the title page panel in the header then has Give me a dumb idea
  ok(await seen(`!document.getElementById('nsd').hidden`)&&await js(`document.getElementById('nsName').textContent==='Saved in Pilot once it has a name'&&!!document.querySelector('#nsF label>span:first-child')`),
    'a new Binder\'s first screenplay offers its title page once Set Up is answered');
  ok(await js(`(()=>{const v=k=>{const i=document.querySelector('#nsF [data-k="'+k+'"]');return !!i&&!i.closest('label').hidden};return v('Episode')&&v('Episode Title')&&!v('Subtitle')})()`),
    'in a Series Binder, New Screenplay asks for Episode and Episode Title instead of a Subtitle');
  await click('#nsX');await sleep(400);
  ok((await stored()).includes('Pilot/Untitled.fountain')&&await js(`document.getElementById('nsd').hidden`),'Cancel keeps it Untitled');
  await click('#ttlBox');await sleep(300);
  {
    const has=await js(`!!document.getElementById('tpDumb')&&!document.getElementById('tpDumb').disabled`);
    await click('#tpDumb');await sleep(1500);
    const t=await js(`document.querySelector('#tpF [data-k="Title"]').value`),hd=await js(`document.getElementById('tTitle')?document.getElementById('tTitle').textContent:''`);
    const off=await js(`document.getElementById('tpDumb').disabled===false`);
    ok(has&&/^\p{Lu}\p{L}+ \p{Lu}\p{L}+$/u.test(t)&&off,'the title page panel of an Untitled screenplay has Give me a dumb idea, and its idea goes in as the title '+JSON.stringify([t,hd]));
    ok(await js(`!!document.querySelector('#tpF [data-k="Episode"]')&&!!document.querySelector('#tpF [data-k="Episode Title"]')&&!document.querySelector('#tpF [data-k="Subtitle"]')`),
      'in a Series Binder, the title page panel has Episode and Episode Title in place of Subtitle');
    // Clearing the Author to retype it keeps the Copyright, which then follows the new name (it used to be emptied for good)
    {const set=(k,v)=>js(`(()=>{const i=document.querySelector('#tpF [data-k="${k}"]');if(!i)return false;i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
     const cpv=()=>js(`(document.querySelector('#tpF [data-k="Copyright"]')||{}).value`);
     await set('Author','Paul Moore');await sleep(150);const hadCp=await set('Copyright','© 2025 Paul Moore');await sleep(150);
     await set('Author','');await sleep(150);const kept=await cpv();
     for(const n of ['J','Ja','Jane','Jane Roe']){await set('Author',n);await sleep(60)}
     const now=await cpv();
     ok(!hadCp||kept==='© 2025 Paul Moore'&&now==='© 2025 Jane Roe','clearing Author keeps the Copyright line, and typing the new name moves it there '+JSON.stringify([hadCp,kept,now]));
     ok(/^Draft · /.test(await js(`document.getElementById('draft').textContent`)),'with a title page, the draft box shows the date a save will stamp');
     await set('Author','');await set('Copyright','');await set('Credit','');await sleep(300)}
    // put it back the way it was, so the steps below find Untitled.fountain as they expect
    await js(`(()=>{const i=document.querySelector('#tpF [data-k="Title"]');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);await sleep(300);
    await js(`document.getElementById('ttlBox').click()`);await sleep(300);
    ok(await js(`document.getElementById('draft').textContent===''&&document.getElementById('stDraft').textContent===''`),'with no title page, the draft box is hidden (saving stamps no date there)');
  }

  // Writing is saved to the browser's storage and is there after a reload
  await click('.cm-content');await js(`document.querySelector('.cm-content').focus()`);
  await send('Input.insertText',{text:'INT. DINER - NIGHT'});await sleep(3500);
  ok(/INT\. DINER - NIGHT/.test(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Untitled.fountain')).then(f=>f.getFile()).then(f=>f.text())`)),'what is typed is saved to Pilot/Untitled.fountain in the browser\'s storage');
  // -- a Series episode: Episode and Episode Title saved as title page fields, printed under the title; the Binder's label changed
  {
    const file=()=>js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Untitled.fountain')).then(f=>f.getFile()).then(f=>f.text())`);
    const panel=async()=>{if(await js(`document.getElementById('tp').hidden`)){await click('#ttlBox');await sleep(300)}};
    const set=(k,v)=>js(`(()=>{const i=document.querySelector('#tpF [data-k="${k}"]');if(!i)return false;i.value=${JSON.stringify(v)};i.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    await panel();await set('Title','Night Owl');await set('Episode','102');await set('Episode Title','Pilot');await sleep(3500);
    let t=await file();
    ok(/^Title: Night Owl\nEpisode: 102\nEpisode Title: Pilot\n/.test(t),'Episode and Episode Title are saved as title page fields, right after the title '+JSON.stringify(t.slice(0,80)));
    ok(await js(`document.getElementById('tTitle').textContent==='Night Owl - Pilot'&&document.getElementById('tpage').innerText.includes('"Pilot"\\nEpisode 102')`),
      'the header shows "Night Owl - Pilot", and the title page above the script "Pilot" with Episode 102 under it');
    await js(`document.getElementById('ttlBox').click()`);await sleep(300);
    // out of a Series: keep the episode title as the Subtitle (the number goes)
    await infobar('f');await click('#bbSet');await until(`!document.getElementById('bsetd').hidden`);await sleep(300);
    await click('#bsKinds [data-kind="feature"]');
    ok(await seen(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Keep the episode titles?'`),'Series to Feature asks whether to keep the episode titles');
    await js(`[...document.querySelectorAll('#askL button')].find(b=>b.textContent==='Keep as subtitles').click()`);await sleep(2500);
    t=await file();
    ok(/^Title: Night Owl\nSubtitle: Pilot\n/.test(t)&&!/Episode/.test(t),'Keep as subtitles makes the episode title the Subtitle and removes the number '+JSON.stringify(t.slice(0,60)));
    // into a Series: the Subtitle becomes the episode title
    await click('#bsKinds [data-kind="series"]');
    ok(await seen(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Make the subtitles episode titles?'`),'Feature to Series offers to make the subtitles episode titles');
    await js(`[...document.querySelectorAll('#askL button')].find(b=>b.textContent==='Make them episode titles').click()`);await sleep(2500);
    t=await file();
    ok(/^Title: Night Owl\nEpisode Title: Pilot\n/.test(t)&&!/Subtitle/.test(t),'Make them episode titles turns the Subtitle into the episode title '+JSON.stringify(t.slice(0,60)));
    ok(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('backups')).then(async d=>{for await(const k of d.keys())if(/Untitled/.test(k))return true;return false}).catch(()=>false)`),
      'a backup of the screenplay is kept before it\'s rewritten');
    await click('#bsetX');await sleep(300);await js(`document.getElementById('sh').click()`);await sleep(400);
    // back the way it was, so the steps below find Untitled.fountain with no title page
    await panel();await set('Episode Title','');await set('Title','');await sleep(300);await js(`document.getElementById('ttlBox').click()`);await sleep(3500);
  }
  // settings left behind by files and Binders InText no longer knows are let go when the start page shows (pruneStore)
  await js(`localStorage.setItem('fountain:folds:/web/Gone/A.fountain','[1]');localStorage.setItem('fountain:last:/web/Gone','A.fountain');localStorage.setItem('fountain:folds:/web/Pilot/Untitled.fountain','[2]')`);
  await load();
  ok((await shelf()).includes('/web/Pilot'),'after a reload the Binder is on the Shelf');
  ok(await js(`localStorage.getItem('fountain:folds:/web/Gone/A.fountain')===null&&localStorage.getItem('fountain:last:/web/Gone')===null&&localStorage.getItem('fountain:folds:/web/Pilot/Untitled.fountain')==='[2]'`),'settings for a Binder that\'s gone are let go at the start page; those for one on the Shelf stay');
  await click('#spRecent .rc');await until(`document.getElementById('splash').classList.contains('closed')`);await sleep(1500);
  ok(/INT\. DINER - NIGHT/.test(await js(`document.querySelector('.cm-content').innerText`)),'opening it from the Shelf brings back the screenplay as it was');

  await click('#bHome');await sleep(1200);
  ok(await js(`!document.getElementById('bHome').disabled&&!document.getElementById('splash').classList.contains('closed')`),'the wordmark goes back to the Shelf');
  await click('#spRecent .rc');await sleep(1500);
  // Removing goes to InText's Trash, after asking; Restore from Trash puts it back
  await infobar('f');
  // + Screenplay asks for the title page first: Cancel makes nothing; the file is named from Title and Subtitle, cleaned
  await click('#list button.mi[data-act="newscript"]');await until(`!document.getElementById('nsd').hidden`);await sleep(200);
  ok(await js(`document.getElementById('nsOk').disabled&&document.activeElement===document.getElementById('nsTitle')&&document.getElementById('nsCredit').value==='Written by'`),
    '+ Screenplay asks for its title page first (Title required, Credit starts as Written by)');
  await click('#nsX');await sleep(400);
  ok((await files()).length===1&&await js(`document.getElementById('nsd').hidden`),'Cancel makes nothing');
  await click('#list button.mi[data-act="newscript"]');await until(`!document.getElementById('nsd').hidden`);await sleep(200);
  // Give me a dumb idea: two dictionary words as the title, asked again while it's still its idea; never over the writer's own
  {
    await click('#nsDumb');await sleep(1500);
    const t1=await js(`document.getElementById('nsTitle').value`);
    const two=/^\p{Lu}\p{L}+ \p{Lu}\p{L}+$/u.test(t1)&&t1.split(' ')[0].toLowerCase()!==t1.split(' ')[1].toLowerCase();
    await click('#nsDumb');await sleep(1200);
    const t2=await js(`document.getElementById('nsTitle').value`),again=/^\p{Lu}\p{L}+ \p{Lu}\p{L}+$/u.test(t2);
    await js(`(()=>{const i=document.getElementById('nsTitle');i.value='Mine';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);await sleep(100);
    const off=await js(`document.getElementById('nsDumb').disabled`);
    ok(two&&again&&off&&await js(`!document.getElementById('nsOk').disabled`),'Give me a dumb idea fills a blank title with two dictionary words, can be asked again, and leaves a title of your own alone '+JSON.stringify([t1,t2]));
    await js(`(()=>{const i=document.getElementById('nsTitle');i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));i.focus()})()`);await sleep(100);
  }
  await send('Input.insertText',{text:'Night/Shift: Pilot?'});
  // (this Binder is a Series: Episode Title takes Subtitle's place, and names the file the same way)
  await js(`document.getElementById('nsEpisodeTitle').focus()`);await send('Input.insertText',{text:'Part *One*'});await sleep(200);
  const nsName=await js(`document.getElementById('nsName').textContent`);
  await click('#nsOk');await sleep(1500);
  const made=(await files()).find(f=>/NightShift/.test(f))||'';
  const madeText=made?await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle(${JSON.stringify(made.replace(/^Pilot\//,''))})).then(f=>f.getFile()).then(f=>f.text()).catch(e=>String(e))`):'';
  ok(nsName==='Saved in Pilot as NightShift Pilot - Part One.fountain'&&/NightShift Pilot - Part One\.fountain$/.test(made)&&/^Title: Night\/Shift: Pilot\?\nEpisode Title: Part \*One\*\nCredit: Written by\n/.test(madeText),
    'the file is named “Title - Episode Title” (as “Title - Subtitle” outside a Series) with the characters a file name can’t have taken out (only there: the title page keeps them) '+JSON.stringify([nsName,made,madeText.slice(0,60)]));
  // (renamed Untitled 2, which the steps below expect; renaming it yourself also stops InText renaming it from the title)
  await click('#list .fr[data-rel="NightShift Pilot - Part One.fountain"] .mo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Rename/.test(b.textContent)).click()`);await until(`!document.getElementById('ask').hidden`);
  await js(`document.getElementById('askI').value='Untitled 2'`);await click('#askOk');await sleep(1200);
  ok((await files()).length===2&&(await files()).includes('Untitled 2.fountain'),'+ Screenplay adds a second screenplay');
  // + Note asks for a name (cleaned the same way), and goes into Notes
  {
    await infobar('f');await click('#list button.mi[data-act="newnote"]');await until(`!document.getElementById('ask').hidden`);
    const t=await js(`document.getElementById('askT').textContent`);
    const h0=await js(`document.getElementById('askH').textContent`);
    await js(`(()=>{const i=document.getElementById('askI');i.value='Ideas: Act 2?';i.dispatchEvent(new Event('input'))})()`);
    const h1=await js(`document.getElementById('askH').textContent`);
    ok(h0==='Saved in Pilot › Notes once it has a name'&&h1==='Saved in Pilot › Notes as Ideas Act 2.md','under the box: where it goes, and the cleaned name as it\'s typed '+JSON.stringify([h0,h1]));
    // Start from: an outline of a story structure, named after it
    const opts=await js(`[...document.querySelectorAll('#askS option')].map(o=>o.textContent).length`);
    await js(`(()=>{document.getElementById('askI').value='';const s=document.getElementById('askS');s.value='seven-point';s.dispatchEvent(new Event('change'))})()`);await sleep(100);
    const named=await js(`document.getElementById('askI').value`),good=await js(`document.getElementById('askSN').hidden?'':document.getElementById('askSN').textContent`);
    const offered=await js(`[...document.querySelectorAll('#askS option')].map(o=>o.textContent.replace('An outline: ',''))`),kind=await js(`(async()=>{try{const d=await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder');return JSON.parse(await (await (await d.getFileHandle('binder.json')).getFile()).text()).kind||''}catch(e){return ''}})()`);
    ok(/^Good for a fast first plan/.test(good)&&(kind!=='series'||offered.slice(1,5).join('|')==='Sitcom|One-Hour Drama|Pilot|Season Arc'&&!offered.includes('Beat Sheet'))&&(kind!=='feature'||offered.includes('Beat Sheet')&&!offered.includes('Sitcom')),
      'Start from offers the outlines that fit the Binder ('+(kind||'undefined')+'), and says what the chosen one is good for '+JSON.stringify([good.slice(0,30),offered.slice(0,6)]));
    await js(`(()=>{const i=document.getElementById('askI');i.value='Ideas: Act 2?';i.dispatchEvent(new Event('input'))})()`);
    await click('#askOk');await sleep(1500);
    const ol=await js(`(()=>{const c=document.querySelector('#ed .cm-content');const v=(c.cmView&&c.cmView.view)||(c.cmTile&&c.cmTile.view);return v.state.doc.toString()})()`);
    ok(opts>=2&&/Seven-Point Structure$/.test(named)&&/^# Seven-Point Structure/.test(ol)&&/\n## Hook\n/.test(ol)&&/\n## Resolution\n/.test(ol),'New Note can start from an outline (Seven-Point here): named after it until a name is typed, its beats as headings '+JSON.stringify([opts,named,ol.slice(0,40)]));
    const st=await stored();
    ok(t==='New Note'&&st.includes('Pilot/Notes/Ideas Act 2.md')&&await js(`document.getElementById('ttl')?true:true`),'+ Note asks for a name, cleaned for a file name (Notes/Ideas Act 2.md) '+JSON.stringify(st.filter(x=>/Notes\//.test(x))));
    // back to the screenplay the steps below work on
    await infobar('f');await click('#list .fr[data-rel="Untitled 2.fountain"]');await sleep(1200);await infobar('f');
  }
  await click('#list .fr[data-rel="Untitled.fountain"] .mo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Delete/.test(b.textContent)).click()`);
  await until(`!document.getElementById('ask').hidden`);
  ok(await js(`/InText Trash/.test(document.getElementById('askT').textContent)&&/restore/i.test(document.getElementById('askM').textContent)`),'deleting asks first, and says it goes to the InText Trash');
  await click('#askOk');await sleep(1500);
  s=await stored();
  ok(!s.includes('Pilot/Untitled.fountain')&&s.some(p=>/^\.intext-trash\/[^/]+\/Untitled\.fountain$/.test(p)),'the file moves into the Trash (nothing is deleted for good)');
  await js(`document.getElementById('sh').click()`);await sleep(400);await click('#bMenu');await until(`!document.getElementById('menu').hidden`);await click('#mTrash');await until(`!document.getElementById('ask').hidden`);
  ok(await js(`/Untitled\\.fountain — from Pilot/.test(document.getElementById('askL').innerText)`),'Restore from Trash lists it, with where it came from');
  await click('#askL button');await sleep(300);if(await js(`!document.getElementById('ask').hidden`))await click('#askOk');await sleep(1500);
  ok((await stored()).includes('Pilot/Untitled.fountain'),'and puts it back where it was');
  // The bottom of the Binder tab: Backups (left) and the Binder Settings gear (right); emptying the Trash from there
  await infobar('f');
  const bar=await js(`(()=>{const b=document.getElementById('bbar'),l=document.getElementById('list').getBoundingClientRect(),r=b.getBoundingClientRect(),k=document.getElementById('bbBk').getBoundingClientRect(),g=document.getElementById('bbSet').getBoundingClientRect();return {shown:!b.hidden&&r.height>0,below:r.top>=l.bottom-1,left:k.left<r.left+r.width/3,right:g.right>r.right-r.width/3}})()`);
  ok(await js(`(()=>{const k=document.getElementById('bbBk').getBoundingClientRect(),f=document.getElementById('bbRef').getBoundingClientRect(),t=document.getElementById('bbTrash').getBoundingClientRect();return f.left>k.right&&f.right<t.left})()`),'Refresh sits between Backups and Empty Trash');
  await js(`(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot');await d.getDirectoryHandle('From outside',{create:true})})()`);
  const seen0=await js(`!!document.querySelector('#list .fr[data-rel="From outside"]')`);
  await click('#bbRef');await sleep(800);
  ok(!seen0&&await js(`!!document.querySelector('#list .fr[data-rel="From outside"]')`),'Refresh rescans the Binder: a folder added outside InText appears in the tree');
  // Settings: one panel with Theme, Page, View, Shortcuts, Spelling, Export and Updates (Appearance and Keyboard shortcuts were two)
  await js(`document.getElementById('sh').click()`);await sleep(400);          // (the Infodrawer is open: close it, as a person would, before the menu)
  await click('#bMenu');await sleep(200);
  ok(await js(`!document.querySelector('#menu [data-m="keys"]')&&/^Settings/.test(document.querySelector('#menu [data-m="look"]').textContent)`),'⋯ has Settings… (Keyboard shortcuts is inside it now)');
  await js(`document.querySelector('#menu [data-m="look"]').click()`);await sleep(400);
  ok(await js(`!document.getElementById('lookd').hidden`)&&await js(`[...document.querySelectorAll('#lookd .ptabs [role=tab]')].filter(t=>!t.hidden).map(t=>t.textContent).join('|')==='Theme|Page|View|Shortcuts|Saving|Spelling|Export|Profile|Updates'&&document.getElementById('lookH').textContent==='Settings'`),'Settings has Theme, Page, View, Shortcuts, Saving, Spelling, Export, Profile and Updates');
  await js(`document.querySelector('#lookd [data-pt=\"keys\"]').click()`);await sleep(200);
  ok(await js(`document.querySelectorAll('#klist .krow').length>8&&!document.getElementById('pt-keys').hidden`),'Shortcuts lists every shortcut');
  await js(`document.querySelector('#lookd [data-pt=\"spell\"]').click()`);await sleep(200);
  await js(`(()=>{const i=document.getElementById('dictCentralIn');i.value='Zorblax'})()`);await click('#dictCentralGo');await sleep(300);
  ok(await js(`/zorblax/.test(document.getElementById('dictCentral').textContent)`),'Spelling: a word added to your dictionary is listed');
  await click('#dictCentral [data-dw="zorblax"]');await sleep(300);
  ok(await js(`!/zorblax/.test(document.getElementById('dictCentral').textContent)`),'and Remove takes it out');
  // the dictionaries are tabs; the Global dictionary gets other languages (GitHub's folder list and npm's files stood in for here)
  ok(await js(`[...document.querySelectorAll('#dictTabs [data-dt]')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')).join('|')==='Your Dictionary*|This Binder’s Dictionary|Global Dictionary'&&document.getElementById('dt-binder').hidden&&!document.getElementById('dt-mine').hidden`),'Spelling: Your dictionary, This Binder’s and Global dictionary are tabs, one shown at a time');
  await js(`(()=>{const real=window.fetch.bind(window);window.__realFetch=real;window.fetch=(u,o)=>{u=String(u);
    if(u==='https://api.github.com/repos/wooorm/dictionaries/contents/dictionaries')return Promise.resolve(new Response(JSON.stringify([{name:'en',type:'dir'},{name:'fr',type:'dir'},{name:'de',type:'dir'},{name:'it',type:'dir'}])));
    if(u==='https://cdn.jsdelivr.net/npm/dictionary-fr/package.json')return Promise.resolve(new Response(JSON.stringify({version:'3.0.0',license:'MPL-2.0'})));
    if(u==='https://cdn.jsdelivr.net/npm/dictionary-fr@3.0.0/index.aff')return Promise.resolve(new Response('SET UTF-8\\n'));
    if(u==='https://cdn.jsdelivr.net/npm/dictionary-fr@3.0.0/index.dic')return Promise.resolve(new Response('3\\nbonjour\\ncafé\\nmerci\\n'));
    return real(u,o)}})()`);
  await click('#dictTabs [data-dt="global"]');await sleep(800);
  ok(await js(`[...document.querySelectorAll('#dictAvail .fi span')].map(e=>e.firstChild.textContent).join('|')==='French|German|Italian'`),'Global dictionary lists the collection’s languages by name (English, built in, isn’t offered again)');
  const warns=await js(`[...document.querySelectorAll('#dictAvail .fi')].map(f=>{const w=f.nextElementSibling;return f.querySelector('small').textContent+':'+(w&&w.classList.contains('lwarn')?(w.classList.contains('heavy')?'heavy':'large'):'-')}).join(' ')`);
  ok(warns==='fr:large de:- it:heavy'&&/about 3\.6 s to load in the background.*295 MB of memory/.test(await js(`document.getElementById('dictAvail').textContent`)),'a large dictionary has a word about load time and memory under it, a very large one a stronger one ('+warns+')');
  await click('[data-lget="it"]');await sleep(300);
  ok(await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Get Italian anyway?'`),'a very large one asks before it’s downloaded');
  await click('#askX');await sleep(300);
  ok(!/Italian/.test(await js(`document.getElementById('dictLangs').innerText`)),'(and “no” gets nothing)');
  await click('[data-lget="fr"]');await sleep(1500);
  const lj=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('.config')).then(d=>d.getDirectoryHandle('dictionaries')).then(async d=>JSON.stringify([await (await (await d.getFileHandle('languages.json')).getFile()).text(),(await (await d.getFileHandle('fr.dic')).getFile()).size]))`).then(JSON.parse);
  ok(/French\s*fr · MPL-2\.0/.test(await js(`document.getElementById('dictLangs').innerText`))&&JSON.parse(lj[0])[0].code==='fr'&&JSON.parse(lj[0])[0].on===true&&lj[1]>10,'Get downloads French, keeps it on this device with its license, and turns it on');
  await click('#lookX');await sleep(300);
  await js(`(()=>{const v=document.querySelector('.cm-content');v.focus()})()`);await send('Input.insertText',{text:'\nBonjour, merci beaucoup.\n'});await sleep(900);
  const bad=await js(`[...document.querySelectorAll('.misspelled')].map(e=>e.textContent).join(',')`);
  ok(/beaucoup/.test(bad)&&!/merci|bonjour/i.test(bad),'French words it knows aren’t underlined any more (French loaded in a background worker); one it doesn’t is ('+bad+')');
  // turned off: its worker ends, and its words are underlined again
  await click('#bMenu');await click('#menu [data-m="look"]');await sleep(300);await click('#lookd [data-pt="spell"]');await sleep(300);
  await click('[data-lon="fr"]');await sleep(300);await click('#lookX');await sleep(600);
  ok(/merci/.test(await js(`[...document.querySelectorAll('.misspelled')].map(e=>e.textContent).join(',')`)),'turned off, French no longer counts (its worker is ended, its memory given back)');
  await click('#bMenu');await click('#menu [data-m="look"]');await sleep(300);await click('#lookd [data-pt="spell"]');await sleep(300);
  await click('[data-lon="fr"]');await sleep(300);await click('#lookX');await sleep(800);
  ok(!/merci/.test(await js(`[...document.querySelectorAll('.misspelled')].map(e=>e.textContent).join(',')`)),'and on again, it loads again in the background');
  for(let i=0;i<1;i++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'z',code:'KeyZ',modifiers:2,windowsVirtualKeyCode:90});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'z',code:'KeyZ',modifiers:2,windowsVirtualKeyCode:90})}
  await sleep(300);
  ok(!/beaucoup/.test(await js(`document.querySelector('.cm-content').innerText`)),'(the test line undone)');
  await click('#bMenu');await click('#menu [data-m="look"]');await sleep(300);await click('#lookd [data-pt="spell"]');await sleep(300);
  await click('[data-ldel="fr"]');await sleep(300);
  ok(await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Remove French?'`),'removing a language asks first');
  await click('#askOk');await sleep(800);
  ok(await js(`!/French/.test(document.getElementById('dictLangs').innerText)`),'and then it’s gone (its files to the Trash)');
  await js(`document.querySelector('#dictTabs [data-dt="mine"]').click();window.fetch=window.__realFetch`);
  await click('#lookd [data-m="spell"]');await sleep(200);
  ok(await js(`document.getElementById('spS').textContent==='Off'&&localStorage.getItem('fountain:spelloff')==='1'`),'Check spelling can be turned off');
  await click('#lookd [data-m="spell"]');await sleep(200);
  await js(`document.querySelector('#lookd [data-pt=\"export\"]').click()`);await sleep(200);
  await click('#pt-export label:has(#xNums)');await sleep(200);
  ok(await js(`JSON.parse(localStorage.getItem('fountain:pdf')).sceneNums===true`),'Export: a default is kept as soon as it changes');
  // Theme › Background: a CC0 picture from Openverse behind the page, blurred; No Picture goes back
  {
    await send('Fetch.enable',{patterns:[{urlPattern:'https://api.openverse.org/*'}]});
    await js(`document.querySelector('#lookd [data-pt="theme"]').click()`);await sleep(200);
    ok(await js(`document.getElementById('bgS').textContent==='None'&&document.getElementById('bgBlurRow').hidden&&document.getElementById('bgOff').disabled`),'Theme › Background starts as Gray (no blur slider yet)');
    await click('#bgFind');await until(`!document.getElementById('bgd').hidden`);
    await click('#bgIdeas button');await sleep(1200);
    const ask1=openverseAsked.find(u=>/\/v1\/images\/\?/.test(u))||'';
    ok(/[?&]q=Forest/.test(ask1)&&/license=cc0/.test(ask1)&&/aspect_ratio=wide/.test(ask1)&&await js(`document.querySelectorAll('#bgGrid .bgt').length===2`),
      'Find a CC0 Picture asks Openverse for wide CC0 pictures only, and shows only the CC0 ones it gets back ('+ask1.replace(/^.*\?/,'')+')');
    await click('#bgGrid .bgt');await sleep(2000);
    const kept=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('.config')).then(d=>d.getDirectoryHandle('backgrounds')).then(async d=>[(await (await d.getFileHandle('background.jpg')).getFile()).size,JSON.parse(await (await (await d.getFileHandle('background.json')).getFile()).text()).source]).catch(e=>String(e))`);
    ok(await js(`document.documentElement.classList.contains('bgpic')&&document.getElementById('bgpic').style.backgroundImage.indexOf('blob:')>-1`)&&Array.isArray(kept)&&kept[0]>100&&kept[1]==='openverse'&&openverseAsked.some(u=>/\/thumb\/\?full_size=true/.test(u)),
      'choosing one puts it behind the page, kept on this device (.config/backgrounds), fetched full size through Openverse '+JSON.stringify(kept));
    await click('#bgX');await sleep(400);
    ok(await js(`document.getElementById('bgd').hidden&&!document.getElementById('lookd').hidden&&document.getElementById('bgS').textContent==='Picture'&&/“Misty forest” by Jo Example, CC0, from Openverse/.test(document.getElementById('bgCredit').textContent)`),
      'Settings says where it came from (title, who shared it, CC0, Openverse)');
    await js(`(()=>{const r=document.getElementById('bgBlur');r.value=12;r.dispatchEvent(new Event('input',{bubbles:true}))})()`);await sleep(200);
    ok(await js(`document.getElementById('bgpic').style.filter==='blur(12px)'&&localStorage.getItem('fountain:bgblur')==='12'&&document.getElementById('bgBlurV').textContent==='12 px'`),'Blur softens it, and is remembered');
    await click('#bgOff');await sleep(300);
    ok(await js(`!document.documentElement.classList.contains('bgpic')&&document.getElementById('bgS').textContent==='None'&&localStorage.getItem('fountain:bg')==='off'`),'No Picture goes back to the plain backdrop');
    await send('Fetch.disable');
  }
  await js(`document.querySelector('#lookd [data-pt=\"updates\"]').click()`);await sleep(200);
  ok(await js(`!document.getElementById('updWeb').hidden&&document.getElementById('updApp').hidden`),'Updates in the web app says it updates itself');
  // (the installed app's schedule, here in the page all the same: three choices, Scan for updates picked)
  ok(await js(`[...document.querySelectorAll('#updMode [data-um]')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')).join('|')==='Update Manually|Scan for Updates*|Automatic Updates'`),'Update schedule: Update manually, Scan for updates (picked by default), Automatic updates');
  await js(`document.querySelector('#updMode [data-um="auto"]').click()`);await sleep(200);
  ok(await js(`localStorage.getItem('fountain:updmode')==='auto'&&document.querySelector('#updMode [data-um="auto"]').classList.contains('on')&&/your permission/.test(document.getElementById('updModeT').textContent)`),'choosing Automatic updates keeps it, and says it is your permission');
  await js(`document.querySelector('#updMode [data-um="scan"]').click();localStorage.removeItem('fountain:updmode')`);await sleep(100);
  ok(await js(`document.getElementById('imgOptS').textContent==='On'`),'Settings › Saving: Optimize pictures as they\'re added is on by default');
  await js(`document.getElementById('imgOptB').click()`);
  ok(await js(`localStorage.getItem('fountain:imgopt')==='off'&&document.getElementById('imgOptS').textContent==='Off'`),'and can be turned off');
  await js(`document.getElementById('imgOptB').click();localStorage.removeItem('fountain:imgopt')`);
  await click('#lookX');await sleep(200);
  await click('#bMenu');await click('#menu [data-m="export"]');await sleep(300);await click('#expd [data-m="pdf"]');await until(`!document.getElementById('pdfd').hidden`);await sleep(1500);
  ok(await js(`document.getElementById('oNums').checked`),'Export to PDF starts from the defaults');
  await click('#oNums');await sleep(300);await click('#pdfX');await sleep(300);
  ok(await js(`JSON.parse(localStorage.getItem('fountain:pdf')).sceneNums===true`),'and a change there is for that PDF only (the default stays)');
  await js(`localStorage.removeItem('fountain:pdf')`);
  await infobar('f');
  // Motion: everything moves on the same three durations and easing; Reduce motion stops it all
  ok(await js(`(()=>{const m=getComputedStyle(document.getElementById('menu')),d=getComputedStyle(document.querySelector('.dlg')),p=getComputedStyle(document.getElementById('panel'));return m.transitionDuration.startsWith('0.18s')&&d.transitionDuration==='0.18s'&&p.transitionDuration==='0.26s'&&m.transitionTimingFunction.startsWith('cubic-bezier(0.2, 0.7, 0.2, 1)')})()`),'menus and panels move on the shared timings (0.18 s, the Infodrawer 0.26 s; one easing)');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await sleep(100);
  ok(await js(`getComputedStyle(document.getElementById('menu')).transitionDuration.split(', ').every(x=>x==='0s')&&getComputedStyle(document.getElementById('panel')).transitionDuration==='0s'`),'with Reduce motion, nothing slides or fades');
  await send('Emulation.setEmulatedMedia',{features:[]});await sleep(100);
  // Settings › Saving: how often a backup copy is kept, 30 minutes unless chosen
  await js(`document.querySelector('#menu [data-m="look"]').click()`);await sleep(300);
  await js(`document.querySelector('#lookd [data-pt="saving"]').click()`);await sleep(200);
  const sv0=await js(`document.querySelector('#bkEvery .on').dataset.min`);
  await js(`document.querySelector('#bkEvery [data-min="10"]').click()`);await sleep(150);
  ok(sv0==='30'&&await js(`localStorage.getItem('fountain:backupmin')==='10'&&document.querySelector('#bkEvery .on').dataset.min==='10'`),'Saving: a backup copy every 30 minutes by default; 5, 10, 15, 45 minutes or an hour can be chosen');
  await js(`localStorage.removeItem('fountain:backupmin');document.getElementById('lookX').click()`);await sleep(200);
  // Alt+arrows: back and forward through the screens opened, reload from disk, and On Your Shelf
  const altKey=async(k,code)=>{await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:k,code:k,windowsVirtualKeyCode:code,modifiers:1});await send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k,windowsVirtualKeyCode:code,modifiers:1});await sleep(900)};
  const tops=(await files()).filter(r=>/^[^/]+\.fountain$/.test(r));
  const cur=()=>js(`(document.querySelector('#list .fr.cur')||{dataset:{}}).dataset.rel`);
  await js(`document.querySelector('#list .fr[data-rel="${tops[0]}"]').click()`);await sleep(1200);
  await js(`document.getElementById('bScenes').click()`);await sleep(200);if(!(await js(`document.body.classList.contains('open')`)))await js(`document.getElementById('bScenes').click()`);await sleep(300);
  await js(`document.querySelector('.tabs [data-t="f"]').click()`);await sleep(300);
  await js(`document.querySelector('#list .fr[data-rel="${tops[1]}"]').click()`);await sleep(1200);
  await js(`document.querySelector('.cm-content').focus()`);
  await altKey('ArrowLeft',37);
  const back=await cur();
  await altKey('ArrowRight',39);
  const fwd=await cur();
  ok(back===tops[0]&&fwd===tops[1],'Alt+← goes back to the screen before, Alt+→ forward again ('+back+' / '+fwd+')');
  // in a text box (Find, the title page, a comment) the keys stay the text box's: nothing changes screen
  await js(`(()=>{const i=document.createElement('input');i.id='altT';i.value='some words';document.body.append(i);i.focus()})()`);
  await altKey('ArrowLeft',37);const inBox=await cur();await js(`document.getElementById('altT').remove()`);
  ok(inBox===tops[1],'Alt+← typed in a text box doesn\'t go back ('+inBox+')');
  await js(`(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot');const h=await d.getFileHandle(${JSON.stringify(tops[1])}),t=await (await h.getFile()).text(),w=await h.createWritable();await w.write(t+'\\nINT. CHANGED OUTSIDE - DAY\\n\\nRain on the glass.\\n');await w.close()})()`);
  await js(`window.dispatchEvent(new Event('focus'))`);await sleep(800);
  ok(/CHANGED OUTSIDE/.test(await js(`document.querySelector('.cm-content').innerText`)),'a change made outside InText is picked up when the window gets focus back');
  // Alt+↑ collapses every scene to its heading, Alt+↓ opens them all again (in place of the editor's "move line")
  await js(`document.querySelector('.cm-content').focus()`);await altKey('ArrowUp',38);await sleep(200);
  const folded=await js(`document.querySelectorAll('.sfoldph').length`);
  await js(`document.querySelector('.cm-content').focus()`);await altKey('ArrowDown',40);await sleep(200);
  const unfolded=await js(`document.querySelectorAll('.sfoldph').length`);
  ok(folded>0&&unfolded===0,'Alt+↑ collapses all scenes ('+folded+' folded), Alt+↓ expands them again');
  // put it back as it was (later tests use this screenplay)
  await js(`(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot');const h=await d.getFileHandle(${JSON.stringify(tops[1])}),t=await (await h.getFile()).text(),w=await h.createWritable();await w.write(t.replace('\\nINT. CHANGED OUTSIDE - DAY\\n\\nRain on the glass.\\n',''));await w.close()})()`);
  await js(`window.dispatchEvent(new Event('focus'))`);await sleep(800);
  await infobar('f');
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='all').click()`);await sleep(400);
  ok(await js(`(document.querySelector('.bh[data-bh="/web/Pilot"] .bkind')||{}).textContent==='Series'`),'(where the Binder still says what it is for)');
  // right-click the label: choose what the Binder is for; Undefined is tinted red
  await js(`(()=>{const e=document.querySelector('.bh[data-bh="/web/Pilot"] .bkind'),r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+3,clientY:r.top+3}))})()`);await sleep(200);
  const km=await js(`[...document.querySelectorAll('#ctx button')].map(b=>b.textContent).join('|')`);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Undefined/.test(b.textContent)).click()`);await sleep(500);
  const undef=await js(`(()=>{const e=document.querySelector('.bh[data-bh="/web/Pilot"] .bkind');return e.textContent+'|'+e.classList.contains('undef')+'|'+getComputedStyle(e).color})()`);
  const kj=JSON.parse(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getFileHandle('binder.json')).then(f=>f.getFile()).then(f=>f.text())`));
  ok(/Feature\|Series✓\|Short\|Undefined/.test(km)&&/^Undefined\|true\|/.test(undef)&&kj.kind==='undefined','right-clicking the label under On Your Shelf changes what the Binder is for ('+km+'); Undefined is tinted ('+undef.split('|')[2]+')');
  // a screenplay made above has an episode title: leaving Series asks about it (here from the Shelf); Remove them takes it out
  ok(await seen(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Keep the episode titles?'`),'leaving Series from the Shelf asks about the episode titles too');
  await js(`[...document.querySelectorAll('#askL button')].find(b=>b.textContent==='Remove them').click()`);await sleep(2000);
  ok(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(async d=>{let n=0,bad=0;for await(const [k,h] of d.entries())if(/\\.fountain$/.test(k)){n++;if(/^Episode/m.test(await (await h.getFile()).text()))bad++}return n>0&&!bad})`),
    'Remove them takes the episode fields out of the screenplays');
  await js(`(()=>{const e=document.querySelector('.bh[data-bh="/web/Pilot"] .bkind'),r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+3,clientY:r.top+3}))})()`);await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Series/.test(b.textContent)).click()`);await sleep(500);
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='this').click()`);await sleep(300);
  // alignment: file and folder names at the top level start at the same place; the Binder's name isn't squeezed by its buttons
  ok(await js(`(()=>{const ls=[...document.querySelectorAll('#list > .fr .fn')].map(e=>Math.round(e.getBoundingClientRect().left));return ls.length>1&&new Set(ls).size===1})()`),'file and folder names line up in the Binder tab');
  ok(await js(`(()=>{const b=document.querySelector('#list .hint[data-bin] b');return b&&b.scrollWidth<=b.clientWidth})()`),'the Binder\'s name has a line of its own, not cut short by its buttons');
  // what the Binder is for shows beside its name under On Your Shelf
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='all').click()`);await sleep(600);
  ok(await js(`(document.querySelector('.bh[data-bh="/web/Pilot"] .bkind')||{}).textContent==='Series'`),'On Your Shelf labels the Binder with what it\'s for (Series)');
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='this').click()`);await sleep(300);
  ok(bar.shown&&bar.below&&bar.left&&bar.right,'This Binder has Backups at the bottom left and the settings gear at the bottom right');
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='all').click()`);await sleep(300);
  ok(await js(`document.getElementById('bbar').hidden`),'(not under On Your Shelf)');
  await js(`[...document.querySelectorAll('.tv button')].find(b=>b.dataset.tv==='this').click()`);await sleep(300);
  await js(`(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot');const w=await (await d.getFileHandle('Gone soon.md',{create:true})).createWritable();await w.write('bye');await w.close()})()`);await click('#bbRef');await sleep(800);   // (the Infodrawer is open: Refresh shows the new file, as a person would do)
  await click('#list .fr[data-rel="Gone soon.md"] .mo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Delete/.test(b.textContent)).click()`);await answer();await sleep(1200);
  await infobar('f');
  await click('#bbSet');await until(`!document.getElementById('bsetd').hidden&&/in the InText Trash/.test(document.getElementById('bsTrash').textContent)`);
  ok(await js(`/^1 item removed from this Binder is in the InText Trash\./.test(document.getElementById('bsTrash').textContent)&&!document.getElementById('bsRestore').hidden`),'Binder Settings shows what of this Binder is in the Trash, with Restore…');
  await click('#bsetX');await sleep(200);
  await seen(`!document.getElementById('bbTrash').classList.contains('empty')`,3000);
  ok(await js(`(()=>{const b=document.getElementById('bbTrash'),s=getComputedStyle(b);return !b.classList.contains('empty')&&s.color==='rgb(192, 57, 43)'&&s.borderTopColor==='rgb(192, 57, 43)'&&s.backgroundColor!=='rgb(192, 57, 43)'})()`),'Empty Trash, in the middle of the bottom bar, is outlined in red (filled only under the pointer) while there\'s something to empty');
  await click('#bbTrash');await until(`!document.getElementById('ask').hidden`);
  ok(await js(`/can’t be undone/.test(document.getElementById('askM').textContent)&&document.getElementById('askOk').textContent==='Delete for good'`),'Empty Trash says it can\'t be undone and asks');
  await click('#askOk');await sleep(1500);
  ok(!(await stored()).some(p=>/^\.intext-trash\/[^/]+\/Gone soon\.md$/.test(p)),'yes deletes it from the Trash for good');

  // Character Cards and Scene Cards, from the Binder's ⋯ in the Infodrawer's Binder tab
  await js(`document.getElementById('sh').click()`);await sleep(300);
  await click('.cm-content');await js(`(()=>{const v=document.querySelector('.cm-content');v.focus()})()`);
  await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'End',code:'End',windowsVirtualKeyCode:35,modifiers:2});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'End',code:'End',windowsVirtualKeyCode:35,modifiers:2});
  await send('Input.insertText',{text:'\n\nINT. DINER - NIGHT\n\nMAYA\nWe close at two.\n\nWAITRESS\nMore coffee?\n\nEXT. ROOF - DAWN\n\nMAYA (CONT\'D)\nAgain?\n'});await sleep(2500);
  await infobar('f');
  const scriptRel=await js(`(document.querySelector('#list .fr.cur')||{dataset:{}}).dataset.rel`);   // the screenplay just written in
  await click('#list .hint .bmo');await sleep(200);
  ok(await js(`[...document.querySelectorAll('#ctx button')].map(b=>b.textContent).join('|')==='Create Character Cards…|Create Scene Cards…'`),'a Binder\'s ⋯ in the Infodrawer offers Create Character Cards… and Create Scene Cards…');
  // The backup schedule, in Binder Settings (the gear): by age or by number, kept in the Binder's .binder/binder.json
  await js(`document.body.click()`);await sleep(200);await click('#bbSet');await until(`!document.getElementById('bsetd').hidden`);await sleep(300);
  const bk0=await js(`document.getElementById('bsAge').checked&&document.getElementById('bsDays').value==='30'&&document.getElementById('bsKeep').value==='50'`);
  await js(`(()=>{const k=document.getElementById('bsKeep');k.value='25';k.dispatchEvent(new Event('input'))})()`);
  const bk1=await js(`document.getElementById('bsCount').checked`);
  await js(`document.getElementById('bsRuleGo').click()`);await sleep(800);
  const bj=await js(`(async()=>{const f=await (await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getFileHandle('binder.json')).getFile();return JSON.parse(await f.text())})()`);
  ok(bk0&&bk1&&bj.backups&&bj.backups.mode==='count'&&bj.backups.keep===25&&bj.app==='InText','Binder Settings has the backup schedule; typing a number picks its option, and Save schedule keeps it in .binder/binder.json');
  await click('#bsetX');await sleep(200);
  // Backups: the list of backups; one opens in Compare, and ‹ All backups goes back
  await js(`(async()=>{const d=await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getDirectoryHandle('backups',{create:true});const w=await (await d.getFileHandle(${JSON.stringify(scriptRel.replace(/\.fountain$/,'')+' 2026-11-01 10-00-00.fountain')},{create:true})).createWritable();await w.write('INT. OLD - DAY\\n');await w.close()})()`);
  await click('#bbBk');await until(`!document.getElementById('bkld').hidden`);await sleep(400);
  const nbk=await js(`document.querySelectorAll('#bklList .bkr').length`);
  ok(nbk>=1&&await js(`/Backups of Pilot/.test(document.getElementById('bklH').textContent)`),'Backups lists the Binder\'s backups ('+nbk+')');
  await js(`document.querySelector('#bklList .bkr[data-rel="${scriptRel}"]').click()`);await until(`!document.getElementById('cmpd').hidden`);
  ok(await js(`document.getElementById('bkld').hidden&&!document.getElementById('cmpAll').hidden&&!!document.getElementById('cmpRestore')`),'choosing one opens it in Compare With a Backup, with Restore and ‹ All backups');
  await click('#cmpAll');await until(`!document.getElementById('bkld').hidden`);
  ok(await js(`document.getElementById('cmpd').hidden`),'‹ All backups goes back to the list');
  await click('#bklX');await sleep(200);
  if(await js(`!document.getElementById('auditd').hidden`)){await js(`document.getElementById('auditX').click()`);await sleep(300)}   // (nothing to thin here, but the audit may have other findings)
  await click('#list .hint .bmo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/Character/.test(b.textContent)).click()`);
  await until(`!document.getElementById('cardd').hidden`);await sleep(400);
  const pick=await js(`[...document.querySelectorAll('#cardList label')].map(l=>l.querySelector('span').firstChild.textContent+':'+l.querySelector('input').checked).join(',')`);
  ok(/Maya:true/.test(pick)&&/Waitress:false/.test(pick),'it lists the characters, with only proper names ticked (Maya yes, Waitress no): '+pick);
  await click('#cardGo');await sleep(2000);
  let st=await stored();
  ok(st.includes('Pilot/.binder/cards/Pilot-charcards.md')&&!st.some(p=>/^Pilot\/Characters\/.*charcards/.test(p)),'it also makes the list of cards, named after the Binder, in .binder/cards (out of the Binder tab): Pilot-charcards.md');
  ok(await js(`!document.getElementById('board').hidden&&document.getElementById('sc').hidden&&!document.body.classList.contains('open')&&[...document.querySelectorAll('#boardGrid .fc h3 .nm')].some(h=>h.textContent==='Maya')`),'the list opens in the main window as a grid of cards, the Infodrawer out of the way (Maya\'s is there)');
  await click('#boardEdit');await sleep(400);
  ok(await js(`document.getElementById('board').hidden&&!document.getElementById('sc').hidden&&!document.getElementById('boardShow').hidden&&/cards/.test(document.querySelector('.cm-content').textContent)&&/•.Maya/.test(document.querySelector('.cm-content').textContent)`),'Edit list shows it as text, a line per card (the link\'s address hidden, as Markdown is)');
  await click('#boardShow');await sleep(500);
  ok(await js(`(()=>{const t=[...document.querySelectorAll('#boardGrid .fc')].find(c=>c.querySelector('h3 .nm').textContent==='Maya');return t&&[...t.querySelectorAll('.qa .q')].map(q=>q.textContent).join('|')==='Who are they?|What do they want?|What’s keeping them from getting it?|What must they do to get what they want (or do they)?'&&t.querySelectorAll('.qa .na').length===4&&[...t.querySelectorAll('h3 .crole')].map(r=>r.textContent).join()==='Lead'&&![...t.querySelectorAll('dt')].some(d=>d.textContent==='Role')})()`),'a Character Card\'s tile shows the role beside the name, and its four questions, not answered yet');
  // one column (a phone): tapping a card's header folds it; tapping it again unfolds it
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:800,deviceScaleFactor:1,mobile:true});await sleep(700);
  ok(await js(`document.getElementById('boardGrid').classList.contains('one')`),'on a phone the cards stand in one column');
  await click('#boardGrid [data-card="Characters/Maya.md"] h3');await sleep(300);
  ok(await js(`(()=>{const c=document.querySelector('#boardGrid [data-card="Characters/Maya.md"]');return c.classList.contains('fold')&&getComputedStyle(c.querySelector('.qa')).display==='none'&&!document.getElementById('board').hidden})()`),'tapping a card\'s header folds it to the header (and doesn\'t open it)');
  await click('#boardGrid [data-card="Characters/Maya.md"] h3');await sleep(300);
  ok(await js(`!document.querySelector('#boardGrid [data-card="Characters/Maya.md"]').classList.contains('fold')`),'tapping it again unfolds it');
  // (waits for what's on screen rather than a fixed time: after the window goes back to full size, and after the card opens,
  // the layout takes a moment to settle, and a click during it can land on the header instead)
  await send('Emulation.clearDeviceMetricsOverride');
  ok(await seen(`!document.getElementById('boardGrid').classList.contains('one')`,4000),'side by side again on a wide screen, where headers don\'t fold');
  await sleep(500);
  // Card color: right-click a card › Card color › Blue; it's drawn at once and written on the card's line of the list
  const rmaya=`(()=>{const e=document.querySelector('#boardGrid [data-card="Characters/Maya.md"]'),r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+20,clientY:r.top+20}))})()`;
  await js(rmaya);await sleep(250);
  const cmenu=await js(`[...document.querySelectorAll('#ctx .ch, #ctx button')].map(b=>b.textContent).join('|')`);
  ok(cmenu==='Card color|Red|Yellow|Blue|Green|Orange|Purple|Grey|Brown|No color'&&await js(`document.querySelectorAll('#ctx .csw').length===8&&[...document.querySelectorAll('#ctx button')].pop().disabled`),'right-clicking a card offers Card color: the eight colors with swatches, and No color (off while it has none): '+cmenu);
  ok(await js(`document.querySelector('#boardGrid [data-card="Characters/Maya.md"]').classList.contains('picking')`),'the card the menu is for is ringed while it\'s open');
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Blue').click()`);await sleep(500);
  ok(await js(`!document.querySelector('#boardGrid .picking')`),'…and the ring goes when the menu closes');
  ok(await js(`(()=>{const c=document.querySelector('#boardGrid [data-card="Characters/Maya.md"]');return c.dataset.color==='blue'&&getComputedStyle(c).backgroundColor==='rgb(218, 230, 247)'})()`),'the card turns blue: the pastel blue in the light theme');
  await sleep(1800);
  const clist=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('cards')).then(d=>d.getFileHandle('Pilot-charcards.md')).then(f=>f.getFile()).then(f=>f.text())`);
  ok(/Maya\.md>\) <!-- color: blue -->/.test(clist),'the color is saved on Maya\'s line of the list note');
  await js(rmaya);await sleep(250);
  ok(await js(`/✓/.test([...document.querySelectorAll('#ctx button')].find(b=>b.textContent.startsWith('Blue')).textContent)`),'the menu marks the card\'s color');
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='No color').click()`);await sleep(500);
  ok(await js(`!document.querySelector('#boardGrid [data-card="Characters/Maya.md"]').dataset.color`),'No color takes it off');
  // a card whose note is gone: choosing it offers Remove from List, which takes its line out of the list
  await click('#boardEdit');await sleep(400);await js(`document.querySelector('.cm-content').focus()`);
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'End',code:'End',windowsVirtualKeyCode:35,modifiers:2});   // Ctrl+End
  await send('Input.insertText',{text:'\n- [Ghost](<../../Characters/Ghost.md>)'});await sleep(300);
  await click('#boardShow');await sleep(900);
  ok(await js(`(()=>{const g=document.querySelector('#boardGrid button.fc.gone[data-gone]');return !!g&&/take it off this list/.test(g.textContent)})()`),'a missing card says so, and that choosing it takes it off the list');
  await js(`document.querySelector('#boardGrid button.fc.gone').click()`);await until(`!document.getElementById('ask').hidden`);
  const gq=await js(`document.getElementById('ask').innerText`);await js(`document.getElementById('askOk').click()`);await sleep(900);
  ok(/Ghost/.test(gq)&&/Remove from List/.test(gq)&&await js(`!document.querySelector('#boardGrid .fc.gone')`),'Remove from List takes the missing card\'s line out (the other cards stay)');
  await sleep(300);
  await click('#boardGrid [data-card="Characters/Maya.md"]');
  ok(await seen(`document.getElementById('board').hidden&&/Maya/.test(document.querySelector('.cm-content').innerText)&&!document.getElementById('cardMore').hidden`,6000),'clicking a card opens it, with More questions');
  await js(`document.getElementById('cardMore').scrollIntoView({block:'center',behavior:'instant'})`);await sleep(400);
  await click('#cardMore');await sleep(1800);
  const maya=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Characters')).then(d=>d.getFileHandle('Maya.md')).then(f=>f.getFile()).then(f=>f.text())`);
  ok(/## How do they see themselves\?[\s\S]*## What is their biggest fear\?\n\n\n## Notes/.test(maya)&&await js(`document.getElementById('cardMore').hidden`),'More questions adds the other nine to the card (and goes once it has them all)');
  await infobar('f');
  ok(st.includes('Pilot/Characters/Maya.md')&&!st.some(p=>/Waitress/.test(p)),'Create makes Pilot › Characters › Maya.md, and nothing for the unticked Waitress');
  ok(/^# Maya\n[\s\S]*Scenes:\*\* 1ˢ, 2ˢ  \(ˢ speaks\)\n[\s\S]*#character/.test(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Characters')).then(d=>d.getFileHandle('Maya.md')).then(f=>f.getFile()).then(f=>f.text())`)),'the card holds what the screenplay says about Maya (two speeches), tagged #character');
  await click('#list .hint .bmo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/Scene/.test(b.textContent)).click()`);
  await until(`!document.getElementById('cardd').hidden`);await sleep(400);
  ok(await js(`document.getElementById('cardH').textContent==='Create Scene Cards'&&document.querySelectorAll('#cardList input:checked').length>=2&&document.getElementById('cardProperL').hidden`),'Create Scene Cards lists every scene, all ticked');
  await click('#cardGo');await sleep(2000);
  st=await stored();
  ok(st.some(p=>/^Pilot\/\.binder\/cards\/.+-scncards\.md$/.test(p))&&await js(`document.querySelectorAll('#boardGrid .fc').length>=2`),'Scene Cards get their list too (<title>-scncards.md), shown as a grid');
  await infobar('f');
  ok(st.some(p=>/^Pilot\/Scenes\/.+ Scene 1\.md$/.test(p))&&st.some(p=>/^Pilot\/Scenes\/.+ Scene 2\.md$/.test(p)),'and makes Pilot › Scenes › <title> Scene 1.md, <title> Scene 2.md …');
  await click('#list .hint .bmo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/Character/.test(b.textContent)).click()`);
  await until(`!document.getElementById('cardd').hidden`);await sleep(400);
  ok(await js(`(()=>{const l=[...document.querySelectorAll('#cardList label')].find(l=>/Maya/.test(l.textContent));return l&&l.querySelector('input').disabled&&/already has a card/.test(l.textContent)})()`),'opened again, Maya shows "already has a card": an existing card is never written over');
  // a list made under the old name (Character Cards.md) is renamed, with the writer's changes, the next time cards are made
  // (as earlier versions made it: in the Characters folder, its links beside it)
  await js(`(async()=>{const p=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot'),cd=await (await p.getDirectoryHandle('.binder')).getDirectoryHandle('cards'),d=await p.getDirectoryHandle('Characters');const t=await (await (await cd.getFileHandle('Pilot-charcards.md')).getFile()).text();await cd.removeEntry('Pilot-charcards.md');const w=await (await d.getFileHandle('Character Cards.md',{create:true})).createWritable();await w.write(t.split('../../Characters/').join('').replace('#cards','my own line\\n\\n#cards'));await w.close();await d.removeEntry('Maya.md')})()`);
  await click('#cardX');await sleep(200);
  await click('#list .hint .bmo');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>/Character/.test(b.textContent)).click()`);
  await until(`!document.getElementById('cardd').hidden`);await sleep(400);
  await click('#cardGo');await sleep(2000);
  {const st2=await stored(),lt=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('cards')).then(d=>d.getFileHandle('Pilot-charcards.md')).then(f=>f.getFile()).then(f=>f.text())`);
   ok(st2.includes('Pilot/.binder/cards/Pilot-charcards.md')&&!st2.includes('Pilot/Characters/Character Cards.md')&&/my own line/.test(lt)&&/\]\(<\.\.\/\.\.\/Characters\/Maya\.md>\)/.test(lt),'a list from before (Characters › Character Cards.md) moves to .binder/cards as Pilot-charcards.md, its links rewritten, keeping what was added to it');}
  // the Binder tab: Characters and Scenes are card folders, one row each with its own icon and no files under it
  await infobar('f');
  ok(await js(`(()=>{const c=document.querySelector('#list .fr[data-rel="Characters"]'),s=document.querySelector('#list .fr[data-rel="Scenes"]');return c&&s&&c.dataset.cards==='characters'&&s.dataset.cards==='scenes'&&c.querySelector('.ficon.cards svg')&&s.querySelector('.ficon.cards svg')&&c.querySelector('.ficon').innerHTML!==s.querySelector('.ficon').innerHTML&&!document.querySelector('#list .kids.open .fr[data-rel^="Characters/"]')&&!document.querySelector('#list .fr[data-rel^=".binder"]')&&!c.classList.contains('open')})()`),'Characters and Scenes show as card folders, each with its own icon, folded (their cards not showing; the lists never listed)');
  await click('#list .fr[data-rel$=".fountain"]');await sleep(1200);                    // a screenplay open (Create left the grid open)
  await infobar('f');
  // a real double-click: two presses, the second with clickCount 2 (as a mouse sends them)
  const dbl=async sel=>{const b=await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});const r=e.getBoundingClientRect();return {x:r.left+Math.min(r.width/2,60),y:r.top+r.height/2}})()`);
    for(const n of [1,2])for(const t of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type:t,x:b.x,y:b.y,button:'left',clickCount:n});};
  await dbl('#list .fr[data-rel="Characters"]');await sleep(900);
  ok(await js(`(()=>{const r=document.querySelector('#list .fr[data-rel="Characters"]'),k=r.nextElementSibling;const rows=[...k.querySelectorAll('.fr.card')].map(x=>x.dataset.rel+'='+x.querySelector('.fn').textContent);return r.classList.contains('open')&&k.classList.contains('open')&&rows.join()==='Characters/Maya.md=Maya'&&document.getElementById('board').hidden})()`),'a double-click unfolds the cards its list links to, under it (and doesn\'t open the grid)');
  await click('#list .fr.card[data-rel="Characters/Maya.md"]');await sleep(1200);
  ok(await js(`/Maya/.test(document.querySelector('.cm-content').textContent)&&document.getElementById('board').hidden`),'a card there opens like any note');
  await infobar('f');
  ok(await js(`document.querySelector('#list .fr[data-rel="Characters"]').classList.contains('open')&&document.querySelector('#list .fr.card.cur[data-rel="Characters/Maya.md"]')`),'it stays unfolded, the open card marked');
  await dbl('#list .fr[data-rel="Characters"]');await sleep(900);
  ok(await js(`!document.querySelector('#list .fr[data-rel="Characters"]').classList.contains('open')&&!document.querySelector('#list .fr[data-rel="Characters"]').nextElementSibling.classList.contains('open')`),'a second double-click folds it again');
  await click('#list .fr[data-rel="Characters"] .tg');await sleep(500);
  ok(await js(`document.querySelector('#list .fr[data-rel="Characters"]').classList.contains('open')&&document.getElementById('board').hidden`),'a click on its arrow unfolds it at once (and doesn\'t open the grid)');
  await dbl('#list .fr[data-rel="Characters"] .tg');await sleep(700);
  ok(await js(`!document.querySelector('#list .fr[data-rel="Characters"]').classList.contains('open')&&document.getElementById('board').hidden`),'a double-click on the arrow counts once (folds it), with no flicker back');
  await click('#list .fr[data-rel="Characters"]');await sleep(1600);
  ok(await js(`!document.getElementById('board').hidden&&document.getElementById('boardH').textContent==='Character Cards'&&!!document.querySelector('#boardGrid [data-card="Characters/Maya.md"]')`),'a single click opens the Character Cards grid, its cards found through the rewritten links');
  await infobar('f');
  ok(await js(`document.querySelector('#list .fr[data-rel="Characters"]').classList.contains('cur')`),'while its grid is open, the folder is marked as the open one');
  await click('#list .fr[data-rel="Scenes"]');await sleep(1600);
  ok(await js(`!document.getElementById('board').hidden&&/Scene Cards/.test(document.getElementById('boardH').textContent)`),'and a click on Scenes opens the Scene Cards');
  await js(`document.getElementById('sh').click()`);await sleep(300);
  // a character's role is kept with the screenplay, in the Binder's .binder/styles (back to the screenplay first)
  await infobar('f');
  await click('#list .fr[data-rel="'+scriptRel+'"]');await sleep(1200);
  await infobar('c');await until(`!!document.querySelector('#list .role[data-role="MAYA"]')`,5000);   // (drawn once the screenplay is read)
  await click('#list .role[data-role="MAYA"]');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Main').click()`);await sleep(800);
  ok(await js(`(async()=>{const d=await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder');const st=await d.getDirectoryHandle('styles');for await(const [n,h] of st.entries()){const j=JSON.parse(await (await h.getFile()).text());if(j.roles&&j.roles.MAYA==='main')return true}return false})()`),'a role (Maya: Main) is kept in the Binder, in .binder/styles beside the screenplay\'s fonts and sizes');
  await sleep(600);
  ok(/\n- \*\*Role:\*\* Lead, Main\n/.test(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Characters')).then(d=>d.getFileHandle('Maya.md')).then(f=>f.getFile()).then(f=>f.text())`)),'and Maya\'s card follows: Role: Lead, Main');
  // A card beside the screenplay: right-click a cue or a scene heading › Open Character Card (Maya has one by now) or
  // Create and Open (the Waitress, a description, gets no card from Create Character Cards by default)
  {
    await js(`document.getElementById('sh').click()`);await sleep(300);
    const menuAt=async t=>{await js(`[...document.querySelectorAll('.cm-line')].find(x=>x.textContent.replace(/^[▾▸]/,'')===${JSON.stringify(t)}).scrollIntoView({block:'center',behavior:'instant'})`);await sleep(600);await js(`(()=>{const l=[...document.querySelectorAll('.cm-line')].find(x=>x.textContent.replace(/^[▾▸]/,'')===${JSON.stringify(t)});const g=document.createRange();g.selectNodeContents(l);const r=g.getClientRects()[0];l.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+r.width/2,clientY:r.top+r.height/2}))})()`);await sleep(500);return js(`[...document.querySelectorAll('#ctx button')].map(b=>b.textContent)`)};
    const fileIn=(dir,name)=>js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle(${JSON.stringify(dir)})).then(d=>d.getFileHandle(${JSON.stringify(name)})).then(f=>f.getFile()).then(f=>f.text()).catch(()=>null)`);
    const m1=await menuAt('MAYA');
    ok(m1.includes('Open Character Card'),'a character’s cue offers Open Character Card when there is one ('+m1.join('|')+')');
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Open Character Card').click()`);await until(`!document.getElementById('cardp').hidden`);await sleep(300);
    ok(await js(`document.getElementById('cardpT').textContent==='Character Card'&&document.getElementById('cardpT').title==='Maya'&&/Maya/.test(document.querySelector('#cardpEd .cm-content').innerText)`),'it opens in a panel beside the screenplay, which stays as it was underneath');
    await js(`(()=>{const c=document.querySelector('#cardpEd .cm-content');c.focus()})()`);
    await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'End',code:'End',windowsVirtualKeyCode:35,modifiers:2});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'End',code:'End',windowsVirtualKeyCode:35,modifiers:2});
    await send('Input.insertText',{text:'\nAllergic to cats.'});await sleep(1500);
    ok(/Allergic to cats\./.test(await fileIn('Characters','Maya.md')),'what’s typed in the card is saved to its file, a moment after typing stops');
    const m2=await menuAt('WAITRESS');const had=!!(await fileIn('Characters','Waitress.md'));
    ok(had?m2.includes('Open Character Card'):m2.includes('Create and open Character Card'),'a character with no card yet: Create and open Character Card ('+m2.join('|')+')');
    if(!had){
      await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Create and open Character Card').click()`);await sleep(1500);
      const w=await fileIn('Characters','Waitress.md'),list=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('cards')).then(async d=>{let t='';for await(const [n,h] of d.entries())if(/charcards/.test(n))t+=await (await h.getFile()).text();return t})`);
      ok(w&&/#character/.test(w)&&/Waitress\.md/.test(list)&&await js(`document.getElementById('cardpT').title==='Waitress'`),'Create and Open makes the card as Create Character Cards would, adds it to the card list, and shows it (the panel switches to it)');
    }
    // (the panel now shows the Waitress's card) Keys typed in the card stay in the card: Alt+↑ moves its line, the screenplay
    // keeps its scenes open, and Alt+← doesn't take the screenplay away
    {
      const press=async(key,code,vk,mod)=>{await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key,code,windowsVirtualKeyCode:vk,modifiers:mod||0});await send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:vk,modifiers:mod||0});await sleep(250)};
      await js(`document.querySelector('#cardpEd .cm-content').focus()`);
      await press('End','End',35,2);await send('Input.insertText',{text:'\nline one\nline two'});await sleep(200);
      const shut0=await js(`document.querySelectorAll('.sfold.shut').length`);await press('ArrowUp','ArrowUp',38,1);
      const card=await js(`document.querySelector('#cardpEd .cm-content').innerText`),shut=await js(`document.querySelectorAll('.sfold.shut').length`);
      await press('ArrowLeft','ArrowLeft',37,1);
      ok(/line two\s*\n\s*line one/.test(card)&&shut===shut0&&await js(`!document.getElementById('cardp').hidden&&document.getElementById('splash').classList.contains('closed')`),
        'Alt+↑ in the card moves the card’s line, not the screenplay’s scenes; Alt+← leaves the screenplay where it is ('+JSON.stringify([shut0,shut,card.slice(-40)])+')');
      // right-click in the card: InText's menu, with the card's own items (no Force element, no pictures)
      await js(`(()=>{const l=[...document.querySelectorAll('#cardpEd .cm-line')].find(x=>x.textContent==='line one');const g=document.createRange();g.selectNodeContents(l);const r=g.getClientRects()[0];l.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+r.width/2,clientY:r.top+r.height/2}))})()`);await sleep(500);
      const cm=await js(`document.getElementById('ctx').hidden?[]:[...document.querySelectorAll('#ctx button')].map(b=>b.textContent)`);
      ok(cm.some(x=>/^Undo/.test(x))&&!cm.some(x=>/Force element|Insert picture|Add comment/.test(x)),'right-click in the card opens InText’s menu for a note ('+cm.join('|')+')');
      await js(`document.body.click()`);await sleep(200);await js(`window.intextBack&&!document.getElementById('ctx').hidden&&window.intextBack()`);await sleep(200);
      // the card changes on disk while it's open: one question, however much is typed meanwhile, and nothing else waits for it
      await sleep(1200);
      await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Characters')).then(d=>d.getFileHandle('Waitress.md')).then(f=>f.createWritable()).then(async w=>{await w.write('# Waitress\\n\\nChanged on another device.\\n');await w.close()})`);
      await js(`document.querySelector('#cardpEd .cm-content').focus()`);await press('End','End',35,2);
      await send('Input.insertText',{text:'\nmine A'});await sleep(1500);
      const asked1=await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='This card changed outside InText'`);
      await js(`document.querySelector('#cardpEd .cm-content').focus()`);await press('End','End',35,2);await send('Input.insertText',{text:' and B'});await sleep(1500);
      await js(`[...document.querySelectorAll('#ask button')].find(b=>b.textContent==='Keep my version (replace theirs)').click()`);await sleep(1800);
      const again=await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='This card changed outside InText'`);
      const disk=await fileIn('Characters','Waitress.md');
      ok(asked1&&!again&&/mine A and B/.test(disk)&&!/another device/.test(disk),'a card changed elsewhere asks once; Keep my version saves everything typed meanwhile ('+JSON.stringify([asked1,again])+')');
      // the window gets smaller: the panel moves back inside it
      await js(`(()=>{const p=document.getElementById('cardp');p.style.right='auto';p.style.left=(innerWidth-p.offsetWidth-10)+'px'})()`);
      const W=await js('innerWidth'),H=await js('innerHeight');
      await send('Emulation.setDeviceMetricsOverride',{width:W-300,height:H,deviceScaleFactor:1,mobile:false});await sleep(400);
      const inside=await js(`(()=>{const r=document.getElementById('cardp').getBoundingClientRect();return r.right<=innerWidth+1&&r.left>=0})()`);
      await send('Emulation.clearDeviceMetricsOverride');await sleep(300);
      ok(inside,'when the window gets smaller, the card panel moves back inside it');
    }
    const m3=await menuAt('EXT. ROOF - DAWN');
    ok(m3.some(x=>/^(Open|Create and open) Scene Card$/.test(x)),'a scene heading offers its Scene Card ('+m3.join('|')+')');
    await js(`document.body.click()`);await sleep(200);
    await js(`document.querySelector('#cardpEd .cm-content').focus()`);await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(400);
    ok(await js(`document.getElementById('cardp').hidden`),'Escape closes the card');
  }
  await js(`document.getElementById('sh').click()`);await sleep(300);
  // renaming a character (Find and replace from the Characters tab, Replace all) offers to rename their card too
  const renameChar=async(from,to)=>{
    await infobar('c');
    await js(`(()=>{const e=document.querySelector('#list [data-rn="${from}"]'),r=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5}))})()`);await sleep(200);
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>/Find and replace/.test(b.textContent)).click()`);await sleep(300);
    await js(`(()=>{const i=document.querySelector('.cm-search input[name=replace]');i.value=${JSON.stringify(to)};i.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.cm-search button[name=replaceAll]').click()})()`);
    await until(`!document.getElementById('ask').hidden`);const t=await js(`document.getElementById('askT').textContent`);
    await js(`[...document.querySelectorAll('#ask button')].find(b=>b.textContent==='Rename the card').click()`);await sleep(1500);
    await js(`(document.querySelector('.cm-search button[name=close]')||{click(){}}).click()`);return t;};
  const charDir=()=>js(`(async()=>{const d=await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('Characters');const o={};for await(const [n,h] of d.entries())if(h.kind==='file')o[n]=await (await h.getFile()).text();return JSON.stringify(o)})()`).then(JSON.parse);
  const charList=()=>js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('cards')).then(d=>d.getFileHandle('Pilot-charcards.md')).then(f=>f.getFile()).then(f=>f.text())`);
  {const q=await renameChar('MAYA','ROSA');const cd=await charDir(),cl=await charList();
   ok(q==='Rename Maya’s card too?'&&cd['Rosa.md']&&/^# Rosa\n/.test(cd['Rosa.md'])&&!cd['Maya.md']&&/\[Rosa\]\(<\.\.\/\.\.\/Characters\/Rosa\.md>\)/.test(cl)&&!/Maya\.md/.test(cl),'renaming MAYA to ROSA with Replace all offers to rename her card: Rosa.md, titled Rosa, and the card list follows ('+q+')');
   await renameChar('ROSA','MAYA');const cd2=await charDir();
   ok(cd2['Maya.md']&&/^# Maya\n/.test(cd2['Maya.md'])&&!cd2['Rosa.md']&&/Characters\/Maya\.md/.test(await charList()),'and back again');}

  // Title pages: a malformed one gets the repair panel; a lone "Title:" and text above a title page get ⚠ flags
  const put=(name,text)=>js(`(async()=>{const d=await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot');const w=await (await d.getFileHandle(${JSON.stringify(name)},{create:true})).createWritable();await w.write(${JSON.stringify(text)});await w.close();return true})()`);
  const read=name=>js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle(${JSON.stringify(name)})).then(f=>f.getFile()).then(f=>f.text())`);
  const choose=label=>js(`(()=>{const b=[...document.querySelectorAll('#ask button')].find(b=>b.textContent===${JSON.stringify(label)});if(!b)return false;b.click();return true})()`);
  // (a file in a folder: the folder is unfolded first, as a writer would)
  // two screenplays at the top of Pilot: opening it offers Old Drafts; these tests keep them where they are
  let draftsAsked=0;
  // the structure audit's panel comes first (main.js runAudit): the first time, check its button, then "Leave it"
  let auditSeen=0,auditUi=null;
  const leaveAudit=async()=>{
    if(!(await js(`!document.getElementById('auditd').hidden`)))return;
    if(!auditSeen++)auditUi=await js(`(()=>{const b=[...document.querySelectorAll('#auditList input[type=checkbox]')],go=document.getElementById('auditGo');const first=go.textContent;if(b.length<2)return {first,n:b.length};b[0].click();const after=go.textContent;b[0].click();return {first,after,n:b.length,groups:[...document.querySelectorAll('#auditList h3')].map(h=>h.textContent),texts:[...document.querySelectorAll('#auditList span')].map(x=>x.textContent)}})()`);
    await js(`document.getElementById('auditX').click()`);await sleep(400);
  };
  const keepDrafts=async()=>{await leaveAudit();if(await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Move older drafts?'`)){await js(`[...document.querySelectorAll('#ask button')].find(b=>b.textContent==='Keep them here').click()`);draftsAsked++;await sleep(300)}};
  const openFile=async name=>{await load();await click('#spRecent .rc');await sleep(1500);await keepDrafts();await infobar('f');
    if(name.includes('/')){const d=name.split('/')[0];if(!(await js(`document.querySelector('#list .fr[data-rel="${d}"]').classList.contains('open')`))){await click('#list .fr[data-rel="'+d+'"]');await sleep(500)}}
    await click('#list .fr[data-rel="'+name+'"]');await sleep(1500)};
  // Notes hide their Markdown like force flags: hidden on other lines, gray on the line being edited
  await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Empty folder',{create:true}))`);await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('Empty folder 2',{create:true}))`);   // for the audit to find
  await put('Hide.md','# Heading\n\nSome **bold** and _italic_ and `code`, a [link](https://example.com).\n\n> A quote\n\n- one\n- two\n\n1. first\n\nhttps://bare.example.com\n');
  await openFile('Hide.md');
  ok((await stored()).includes('Pilot/Hide.md')&&!(await stored()).includes('Pilot/Notes/Hide.md')&&auditUi.texts.some(t=>/^A note sits outside the Notes folder: Hide\.md\. Move it into Notes\.$/.test(t)),'opening the Binder moves no note on its own: the audit offers to move it into Notes ("Leave it" left it)');
  ok(auditSeen===1&&auditUi.n>=2&&auditUi.first==='Fix all'&&auditUi.after==='Fix '+(auditUi.n-1)&&auditUi.groups.includes('Folders and names'),'opening the Binder ran the structure audit: its panel lists what it found by group, all ticked ("Fix all"; unticking one makes it "Fix '+(auditUi.n-1)+'")');
  ok((await stored()).some(p=>p.startsWith('Pilot/Empty folder')),'"Leave it" changes nothing');
  ok(draftsAsked===0&&(await stored()).includes('Pilot/Untitled.fountain')&&(await stored()).includes('Pilot/Untitled 2.fountain'),'two Untitled screenplays at the top of a Series Binder: Old Drafts isn\'t offered, and both stay');
  const vis=()=>js(`[...document.querySelectorAll('#ed .cm-line')].map(l=>l.innerText.replace(/\\u00a0/g,' ').replace(/\\n/g,'')).join('|')`);
  await js(`document.activeElement&&document.activeElement.blur()`);await sleep(400);
  {const t=await vis();ok(t.startsWith('Heading||Some bold and italic and code, a link.||A quote||• one|• two||1. first||https://bare.example.com'),'a note shows no Markdown symbols on lines not being edited (a list\'s - is a bullet; numbers and bare URLs stay): '+t.slice(0,140));}
  await js(`(()=>{const v=document.querySelector('.cm-content');v.focus();const l=document.querySelectorAll('#ed .cm-line')[2];const r=document.createRange();r.setStart(l.firstChild||l,0);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)})()`);await sleep(400);
  {const t=await vis();ok(/Some \*\*bold\*\* and _italic_ and `code`, a \[link\]\(https:\/\/example\.com\)\./.test(t)&&/^Heading\|/.test(t)&&await js(`[...document.querySelectorAll('#ed .cm-line')[2].querySelectorAll('.md-m')].length>=8`),'the line being edited shows them, in gray; the others stay hidden');}

  {const before=draftsAsked;await openFile('Hide.md');ok(draftsAsked===before,'and opening it again doesn\'t ask (same screenplays)');}
  // renames in the browser's storage: backups go along, a taken name is refused (nothing removed), capitals alone can change
  {
    const bks=()=>js(`(async()=>{const d=await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getDirectoryHandle('backups',{create:true});const o=[];for await(const [n] of d.entries())o.push(n);return o})()`);
    await js(`(async()=>{const d=await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getDirectoryHandle('.binder')).getDirectoryHandle('backups',{create:true});const w=await (await d.getFileHandle('Hide 2026-12-01 10-00-00.md',{create:true})).createWritable();await w.write('old');await w.close()})()`);
    const ren=async(rel,to)=>{await infobar('f');await click('#list .fr[data-rel="'+rel+'"] .mo');await sleep(200);await js(`[...document.querySelectorAll('#ctx button')].find(b=>/^Rename/.test(b.textContent)).click()`);await answer(to);await sleep(1200)};
    await ren('Hide.md','Seen');
    const b=await bks();
    ok((await stored()).includes('Pilot/Seen.md')&&b.includes('Seen 2026-12-01 10-00-00.md')&&!b.includes('Hide 2026-12-01 10-00-00.md'),'renaming a note in the browser takes its backups along');
    await put('Taken.md','mine');
    await ren('Seen.md','Taken');
    ok((await stored()).includes('Pilot/Seen.md')&&(await js(`(async()=>{const f=await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle('Pilot')).getFileHandle('Taken.md')).getFile();return f.text()})()`))==='mine','renaming onto a taken name is refused and the other file is untouched');
    await ren('Seen.md','seen');
    ok((await stored()).includes('Pilot/seen.md')&&!(await stored()).includes('Pilot/Seen.md'),'a change of capitals only goes through');
    await ren('seen.md','Hide');
  }
  await put('Broken.fountain','  title: Night Shift\nWritten by\nPaul Moore\n\nINT. DINER - NIGHT\n\nRain.\n\nTitle: The Long Night\n\nMAYA\nHi.\n');
  await openFile('Broken.fountain');
  ok(await js(`(()=>{const r=[...document.querySelectorAll('#list .fr')].map(e=>e.dataset.rel).filter(x=>!x.includes('/'));const k=r.findIndex(x=>!/\.fountain$/.test(x));return k>0&&r.slice(k).every(x=>!/\.fountain$/.test(x))&&r[0]==='Broken.fountain'})()`),'in the Binder tab, the screenplays come first, above the folders');
  ok(await seen(`!document.getElementById('tpfixd').hidden`)&&await js(`document.getElementById('tpfixRaw').textContent.startsWith('  title: Night Shift')&&document.getElementById('tpfixNew').textContent===${JSON.stringify('title: Night Shift\nCredit: Written by\nAuthor: Paul Moore')}&&document.querySelectorAll('#tpfixNotes li').length>=2`),'a title page that can\'t be sorted out opens the repair panel: as it is, and fixed, with what\'s wrong');
  await click('#tpfixGo');await sleep(1800);
  ok(/^title: Night Shift\nCredit: Written by\nAuthor: Paul Moore\n[\s\S]*\n\nINT\. DINER - NIGHT/.test(await read('Broken.fountain'))&&await js(`document.getElementById('tTitle').textContent==='Night Shift'`),'"Fix the title page" saves it fixed, and the header shows it');
  ok(await js(`document.querySelectorAll('#ed .tflag').length===1`),'the "Title:" on its own further down has a ⚠ flag');
  await js(`document.querySelector('#ed .tflag').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await until(`!document.getElementById('ask').hidden`);await choose('No: it belongs in the script');await sleep(900);
  ok(await js(`document.querySelectorAll('#ed .tflag').length===0`),'answered "No", the flag goes');
  await openFile('Broken.fountain');
  ok(await js(`document.getElementById('tpfixd').hidden&&document.querySelectorAll('#ed .tflag').length===0`),'and it stays gone: opened again, no flag and no panel');
  await put('Above.fountain','fix act 2 by Friday\ncall Sam\n\nTitle: Above It All\nAuthor: Paul\n\nINT. ROOF - DAY\n\nWind.\n\nTitle: Episode Two\nCredit: Written by\nAuthor: Sam\n\nEXT. STREET - NIGHT\n\nRain.\n');
  await openFile('Above.fountain');
  ok(await js(`document.querySelectorAll('#ed .tflag').length===1&&document.querySelectorAll('#ed .tp-mark').length===2&&/Episode Two/.test(document.querySelectorAll('#ed .tp-mark')[1].textContent)`),'text above the title page gets a ⚠ flag; a title page further down is one small marker');
  await js(`document.querySelector('#ed .tflag').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  await until(`!document.getElementById('ask').hidden`);await choose('Collapse it');await sleep(1500);
  ok(await js(`!!document.querySelector('#ed .pre-fold')&&/2 lines above/.test(document.querySelector('#ed .pre-fold').textContent)&&document.getElementById('tTitle').textContent==='Above It All'&&document.querySelectorAll('#ed .tflag').length===0`),'"Collapse it" folds it to one line; the title page goes into the header');
  await js(`(()=>{const c=document.querySelector('.cm-content');c.focus()})()`);await send('Input.insertText',{text:''});
  await js(`window.dispatchEvent(new Event('blur'))`);await sleep(1500);
  await openFile('Above.fountain');
  ok(/^fix act 2 by Friday\ncall Sam\n\nTitle: Above It All\nAuthor: Paul\n\n/.test(await read('Above.fountain'))&&await js(`!!document.querySelector('#ed .pre-fold')`),'the file keeps the text at the top, above the title page; opened again it\'s still folded');
  await click('#bScenes');await sleep(200);await js(`document.getElementById('sh').click()`);await sleep(300);

  // Offline: the service worker has stored the whole app
  ok(await seen(`navigator.serviceWorker.controller!==null||navigator.serviceWorker.ready.then(r=>!!r.active)`),'the offline service worker is running');
  ok(await js(`caches.keys().then(async k=>k.length===1&&/^intext-/.test(k[0])&&(await (await caches.open(k[0])).keys()).length>5)`),'it has stored this version\'s files');
  online=false;
  await load();
  ok(await js(`(document.querySelectorAll('#spRecent .rc').length>0)`),'with no connection at all InText still opens, with the Shelf');
  await click('#spRecent .rc');await sleep(2000);
  // the Binder reopens on the screenplay used last (the new, empty one): open the diner scene from the Binder tab
  await infobar('f');await click('#list .fr[data-rel="Untitled.fountain"]');await sleep(1500);
  ok(/INT\. DINER - NIGHT/.test(await js(`document.querySelector('.cm-content').innerText`)),'and the Binder and its screenplays open, offline');
  online=true;

  // Android's Back button (the app calls window.intextBack, and leaves InText only when it answers false): one thing per press,
  // the top one first, then back through the screenplays you've been on, then the start page
  {
    const back=()=>js(`window.intextBack()`);
    await infobar('f');await click('#list .fr[data-rel="Untitled 2.fountain"]');await sleep(1500);
    await click('#bMenu');await sleep(300);
    const m1=await js(`!document.getElementById('menu').hidden`);const r1=await back();await sleep(300);
    ok(m1&&r1===true&&await js(`document.getElementById('menu').hidden`),'Back closes the ⋯ menu');
    await infobar('f');const r2=await back();await sleep(400);
    ok(r2===true&&!(await js(`document.body.classList.contains('open')`)),'then the Infodrawer');
    await click('#bMenu');await sleep(300);await click('#menu [data-m="help"]');await until(`!document.getElementById('helpd').hidden`);await sleep(300);
    const r3=await back();await sleep(600);ok(r3===true&&await js(`document.getElementById('helpd').hidden`),'then a panel (Help)');
    const r4=await back();await sleep(1800);
    ok(r4===true&&/INT\. DINER - NIGHT/.test(await js(`document.querySelector('.cm-content').innerText`)),'then the screenplay you were on before');
    let r5=true,n=0;while(r5&&n<6&&await js(`document.getElementById('splash').classList.contains('closed')`)){r5=await back();await sleep(1500);n++}
    ok(await js(`!document.getElementById('splash').classList.contains('closed')`),'and back to the start page');
    let r6=true;n=0;while(r6===true&&n<6){r6=await back();await sleep(1200);n++}
    ok(r6===false&&await js(`!document.getElementById('splash').classList.contains('closed')`),'only on the start page, with nothing further back, does Back go to Android (which puts InText in the background)');
    await click('#spRecent .rc');await sleep(2000);await keepDrafts();
  }

  // On Your Shelf: Create Binder, the same folder chooser as the start page's
  await infobar('f');
  await click('#list [data-tv="all"]');await sleep(500);
  ok(await js(`!!document.querySelector('#list [data-newbinder]')`),'On Your Shelf ends with Create Binder');
  await click('#list [data-newbinder]');
  ok(await seen(`!document.getElementById('fbd').hidden`),'which opens the folder chooser');
  await js(`document.getElementById('fbd').querySelector('.dlg,[role=dialog]')&&document.getElementById('fbd').querySelector('.dlg,[role=dialog]').focus()`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(400);
  ok(await js(`document.getElementById('fbd').hidden`),'Escape closes the folder chooser, as it does every other dialog');
  await infobar('f');await click('#list [data-tv="all"]');await sleep(500);   // (Escape also closed the Infodrawer)
  await click('#list [data-newbinder]');await until(`!document.getElementById('fbd').hidden`);
  await js(`(async()=>{while(!document.getElementById('fbUp').disabled){document.getElementById('fbUp').click();await new Promise(r=>setTimeout(r,300))}})()`);await sleep(400);
  await click('#fbNew');await answer('Second');await sleep(400);
  await click('#fbUse');await sleep(2000);
  await until(`!document.getElementById('bkd').hidden`);await click('#bkX');await sleep(400);   // a new Binder's setup comes first: Later
  // then its first screenplay's title page: filled in, it goes on that Untitled screenplay, which is named from it
  await until(`!document.getElementById('nsd').hidden`);await sleep(200);
  await js(`(()=>{const i=document.getElementById('nsTitle');i.value='Second Start';i.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await click('#nsOk');await sleep(2500);
  {
    const st=await stored(),f=st.find(x=>/^Second\/[^/]+\.fountain$/.test(x))||'';
    const tx=f?await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Second')).then(d=>d.getFileHandle(${JSON.stringify(f.replace(/^Second\//,''))})).then(f=>f.getFile()).then(f=>f.text())`):'';
    ok(f==='Second/Second Start.fountain'&&/^Title: Second Start\n/.test(tx)&&await js(`document.getElementById('tTitle').textContent==='Second Start'`),'a new Binder\'s first screenplay takes the title page it was given, and its name '+JSON.stringify([f,tx.slice(0,40)]));
  }
  await infobar('f');await click('#list [data-tv="all"]');await sleep(600);
  ok((await stored()).includes('Second/.binder/')&&await js(`!!document.querySelector('#list [data-bh="/web/Second"].here')&&!!document.querySelector('#list [data-bh="/web/Pilot"]')`),'a new folder made there becomes a Binder, opened, and on the Shelf beside the others');

  // -- Profiles (Settings › Profile): name and initials sign comments; a second profile keeps its own settings; switching
  // reloads with them, back where the writer was; a profile not in use goes to the Trash
  {
    await js(`window.EV=()=>{const c=document.querySelector('#ed .cm-content')||document.querySelector('.cm-content');return (c.cmView&&c.cmView.view)||(c.cmTile&&c.cmTile.view)}`);
    const docText=()=>js(`EV().state.doc.toString()`);
    const typeKey=async(ch,code,vk)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key:ch,code,windowsVirtualKeyCode:vk,text:ch,unmodifiedText:ch});await send('Input.dispatchKeyEvent',{type:'keyUp',key:ch,code,windowsVirtualKeyCode:vk});await sleep(80)};
    const profsNow=()=>js(`JSON.parse(localStorage.getItem('fountain:profiles'))`);
    const p0=await profsNow();
    if(await js(`document.body.classList.contains('open')`)){await js(`document.getElementById('sh').click()`);await sleep(400)}   // (the Infodrawer from the step before: a tap on the shade beside it closes it)
    ok(p0&&p0.list.length===1&&p0.list[0].id===p0.active&&await js(`document.getElementById('spProfN').textContent`)===p0.list[0].name,'there is always a profile: the first one made by itself, named on the start page '+JSON.stringify(p0));
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-profile');await sleep(300);
    await js(`(()=>{const i=document.getElementById('profName');i.value='Paul Moore';i.dispatchEvent(new Event('input'))})()`);await sleep(200);
    ok(await js(`document.getElementById('profIni').value==='PM'&&document.getElementById('profSig').textContent==='[[PM: like this]]'&&JSON.parse(localStorage.getItem('fountain:profiles')).list[0].name==='Paul Moore'`),'the name sets the initials, which sign comments: [[PM: like this]]');
    await click('#lookX');await sleep(300);
    // Add Comment's shortcut (Ctrl+Alt+M) signs it; typing [[ signs a note; [[ then image: is a picture line, unsigned
    await js(`(()=>{const v=EV();v.focus();v.dispatch({selection:{anchor:v.state.doc.length}})})()`);
    await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'m',code:'KeyM',windowsVirtualKeyCode:77,modifiers:3});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'m',code:'KeyM',windowsVirtualKeyCode:77,modifiers:3});await sleep(500);
    const c1=await docText();
    await js(`(()=>{const v=EV();v.focus();v.dispatch({changes:{from:v.state.doc.length,insert:'\\n\\nAction. '},selection:{anchor:v.state.doc.length+10}})})()`);
    await typeKey('[','BracketLeft',219);await typeKey('[','BracketLeft',219);await sleep(500);
    const inCard=await js(`!!document.activeElement&&(document.activeElement.classList.contains('mnote')||document.activeElement.classList.contains('cpop')||document.activeElement.isContentEditable)&&!document.activeElement.classList.contains('cm-content')`);
    await send('Input.insertText',{text:'Check this'});await sleep(300);
    const c2=await docText();
    await js(`(()=>{const v=EV();v.dispatch({changes:{from:v.state.doc.length,insert:'\\n\\n'},selection:{anchor:v.state.doc.length+2}})})()`);
    await js(`EV().focus()`);await typeKey('[','BracketLeft',219);await typeKey('[','BracketLeft',219);await sleep(500);await send('Input.insertText',{text:'image: pic.png'});await sleep(300);
    const c3=await docText();
    ok(/\[\[PM: Comment\]\]/.test(c1),'Add Comment (Ctrl+Alt+M) signs the comment: [[PM: Comment]] '+JSON.stringify(c1.slice(-40)));
    ok(inCard&&/Action\. \[\[PM: Check this\]\]$/.test(c2),'typing [[ starts a signed comment, as Add Comment does: its card open, the placeholder selected to type over '+JSON.stringify(c2.slice(-40)));
    ok(/\[\[image: pic\.png\]\]$/.test(c3),'[[ then image: … is a picture line, the signature taken out '+JSON.stringify(c3.slice(-30)));
    await js(`(()=>{const v=EV();v.dispatch({changes:{from:0,to:v.state.doc.length,insert:'INT. DINER - NIGHT\\n'}})})()`);await sleep(1500);
    // a second profile: New Profile… switches to it (a reload), back in this Binder
    const theme0=await js(`localStorage.getItem('fountain:theme')`);
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-profile');await sleep(300);
    await click('#profNew');await answer('Pen Name');
    await until(`document.documentElement.classList.contains('booted')&&JSON.parse(localStorage.getItem('fountain:profiles')).list.length===2`,15000);await sleep(2500);
    const p1=await profsNow(),pen=p1.list.find(x=>x.name==='Pen Name');
    ok(pen&&p1.active===pen.id&&pen.initials==='PN'&&await js(`document.getElementById('spProfN').textContent==='Pen Name'&&document.getElementById('splash').classList.contains('closed')&&document.getElementById('tTitle').textContent==='Second Start'`),
      'New Profile switches to it, and InText opens again where it was '+JSON.stringify(p1));
    const other=theme0==='dark'?'light':'dark';
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#themes [data-th="'+other+'"]');await sleep(200);
    await click('#ptb-profile');await sleep(300);
    const filePM=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('.config')).then(d=>d.getDirectoryHandle('profiles')).then(d=>d.getFileHandle(${JSON.stringify(p0.list[0].id+'.intextprofile')})).then(f=>f.getFile()).then(f=>f.text())`).catch(()=>'');
    ok(/"format": "intext-profile"/.test(filePM)&&/"name": "Paul Moore"/.test(filePM),'the profile switched away from is kept as its own file, profiles/<id>.intextprofile');
    await click('#profList [data-id="'+p0.list[0].id+'"] [data-pa="switch"]');
    await until(`document.documentElement.classList.contains('booted')&&JSON.parse(localStorage.getItem('fountain:profiles')).active===${JSON.stringify(p0.list[0].id)}`,15000);await sleep(2500);
    ok(await js(`localStorage.getItem('fountain:theme')`)===theme0&&await js(`document.getElementById('spProfN').textContent==='Paul Moore'`),'switching back brings back that profile\'s theme ('+theme0+'), not the other\'s ('+other+')');
    const fileP=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('.config')).then(d=>d.getDirectoryHandle('profiles')).then(d=>d.getFileHandle(${JSON.stringify(pen.id+'.intextprofile')})).then(f=>f.getFile()).then(f=>f.text())`).catch(()=>'');
    ok(new RegExp('"fountain:theme": "'+other+'"').test(fileP),'and Pen Name kept its own theme in its file');
    // Delete… a profile not in use: asked first, then to the Trash
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-profile');await sleep(300);
    ok(await js(`!document.querySelector('#profList [data-id="${p0.list[0].id}"] [data-pa="delete"]')`),'the profile in use can\'t be deleted');
    await click('#profList [data-id="'+pen.id+'"] [data-pa="delete"]');
    const q=await js(`document.getElementById('askM').textContent`);await click('#askOk');await sleep(800);
    const gone=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('.config')).then(d=>d.getDirectoryHandle('profiles')).then(d=>d.getFileHandle(${JSON.stringify(pen.id+'.intextprofile')})).then(()=>false,()=>true)`);
    ok(/Trash/.test(q)&&gone&&(await profsNow()).list.length===1,'Delete asks first, then moves the profile\'s file to the Trash '+JSON.stringify(q));
    // Pen Names: added in the list, one made the default; New Screenplay starts its Author from it. They're only for the Author
    // line: comments stay signed with the Writing As name's initials
    const sig0=await js(`document.getElementById('profSig').textContent`);
    await click('#penAdd');await send('Input.insertText',{text:'Alan Smithee'});await sleep(200);
    await click('#penAdd');await send('Input.insertText',{text:'Jane Roe'});await sleep(200);
    await js(`(()=>{const r=[...document.querySelectorAll('#penList .penrow')].pop().querySelector('input[type=radio]');r.click()})()`);await sleep(200);
    const pl=await js(`localStorage.getItem('fountain:pennames')`),sig=await js(`document.getElementById('profSig').textContent`);
    ok(/"name":"Alan Smithee","initials":"AS","def":false\},\{"name":"Jane Roe","initials":"JR","def":true/.test(pl)&&sig===sig0&&/^\[\[[A-Z]+: like this\]\]$/.test(sig)&&!(await js(`!!document.querySelector('#penList .pi')`))&&!(await js(`document.getElementById('profIniL').hidden`)),'Pen Names: added and made the default, with no initials of their own; comments are still signed with the Writing As initials '+JSON.stringify([pl,sig0,sig]));
    await click('#lookX');await sleep(300);
    await click('#bMenu');await sleep(300);await js(`document.getElementById('mNew').click()`);await until(`!document.getElementById('nsd').hidden`);await sleep(300);
    const au=await js(`[document.getElementById('nsAuthor').value,document.getElementById('nsCopyright').value]`);
    await click('#nsAuthor');await sleep(200);const offered=await js(`[...document.querySelectorAll('#penSug>div')].map(d=>d.textContent)`);
    ok(au[0]==='Jane Roe'&&au[1]==='© '+new Date().getFullYear()+' Jane Roe'&&JSON.stringify(offered)==='["Alan Smithee","Jane Roe"]','New Screenplay\'s Author starts as the default pen name, its Copyright follows, and the others are offered '+JSON.stringify([au,offered]));
    // a name that isn't a pen name gets "Add … to my pen names" under the box; ticked, Create adds it
    const pa0=await js(`document.querySelector('#nsF .penadd').hidden`);
    await js(`(()=>{const a=document.getElementById('nsAuthor');a.value='Kit Marlowe';a.dispatchEvent(new Event('input',{bubbles:true}));const t=document.getElementById('nsTitle');t.value='Pen Check';t.dispatchEvent(new Event('input',{bubbles:true}))})()`);await sleep(200);
    const pa1=await js(`[document.querySelector('#nsF .penadd').hidden,document.querySelector('#nsF .penadd').textContent.trim(),document.getElementById('nsCopyright').value]`);
    // Co-authors: + beside Author adds a line under it; each line has its own & or "and", a + and a ×. Never offered as pen names
    const co0=await js(`[document.querySelectorAll('#nsF .corow').length,!!document.querySelector('#nsF .coline #nsAuthor+.coadd')]`);
    const typeCo=(i,v)=>js(`(()=>{const c=document.querySelectorAll('#nsF .coin')[${i}];c.value=${JSON.stringify(v)};c.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await click('#nsF .coline .coadd');await sleep(100);await typeCo(0,'Jane Roe');
    await click('#nsF .corow .coadd');await sleep(100);await typeCo(1,'Rosencrantz and Guildenstern');
    await click('#nsF .corow:last-child .coadd');await sleep(100);await typeCo(2,'Spare');
    await js(`(()=>{const s=document.querySelectorAll('#nsF .cojw')[1];s.value='and';s.dispatchEvent(new Event('change',{bubbles:true}))})()`);await sleep(100);
    const co1=await js(`[document.activeElement===document.querySelectorAll('#nsF .coin')[2],document.querySelectorAll('#nsF .cojw')[2].value]`);
    await click('#nsF .corow:last-child .codel');await sleep(150);
    const co2=await js(`[document.querySelectorAll('#nsF .corow').length,document.getElementById('nsCopyright').value,document.querySelector('#nsF .penadd').textContent.trim(),localStorage.getItem('fountain:cojoin')]`);
    ok(co0[0]===0&&co0[1]&&co1[0]&&co1[1]==='&'&&co2[0]===2&&co2[1]==='© '+new Date().getFullYear()+' Kit Marlowe & Jane Roe and Rosencrantz and Guildenstern'&&co2[2]==='Add “Kit Marlowe” to my pen names'&&co2[3]==='and',
      'co-author lines: + adds one below (focused), × removes it, each has its own & or "and"; the Author line and Copyright name everyone, and only the writer\'s own name is offered as a pen name '+JSON.stringify([co0,co1,co2]));
    await click('#nsF .penadd input');await click('#nsOk');await sleep(1500);
    {
      const f=(await stored()).find(x=>/(^|\/)Pen Check\.fountain$/.test(x))||'';
      const tx=f?await js(`(async()=>{let d=await navigator.storage.getDirectory();const parts=${JSON.stringify(f)}.split('/');for(const q of parts.slice(0,-1))d=await d.getDirectoryHandle(q);return (await (await d.getFileHandle(parts.pop())).getFile()).text()})()`):'';
      ok(/\nAuthor: Kit Marlowe & Jane Roe and Rosencrantz and Guildenstern\n/.test(tx),'the screenplay\'s Author line is everyone, each after the word chosen on their line '+JSON.stringify(tx.slice(0,90)));
      // the title page panel reads it back as the same three names (the list was remembered: "Tom and Jerry" isn't split)
      await click('#ttlBox');await sleep(400);
      const back=await js(`[document.querySelector('#tpF [data-k="Author"]').value,...[...document.querySelectorAll('#tpF .corow')].map(r=>r.querySelector('.cojw').value+' '+r.querySelector('.coin').value)]`);
      ok(JSON.stringify(back)==='["Kit Marlowe","& Jane Roe","and Rosencrantz and Guildenstern"]','the title page panel shows the same names on their own lines, a name with "and" in it kept whole '+JSON.stringify(back));
      await js(`document.getElementById('ttlBox').click()`);await sleep(300);
    }
    const pl2=await js(`localStorage.getItem('fountain:pennames')`);
    ok(pa0&&!pa1[0]&&pa1[1]==='Add “Kit Marlowe” to my pen names'&&/© \d{4} Kit Marlowe/.test(pa1[2])&&/"name":"Kit Marlowe","initials":"KM","def":false/.test(pl2),'a new Author offers "Add … to my pen names"; ticked, Create adds it (not as the default) '+JSON.stringify([pa0,pa1,pl2]));
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-profile');await sleep(300);
    await click('#lookX');await sleep(300);
  }

  // Scene colors and comment colors: a screenplay with colored scenes and signed comments, written to storage and opened
  {
    const play=['INT. DINER - NIGHT [[color: blue]]','','Maya wipes the counter. [[PM: Is this too quiet an opening?]]','','MAYA','We\'re closed.','',
      'EXT. PARKING LOT - NIGHT [[color: orange]]','','Roy waits by the truck. [[JR: Maybe start here instead?]]','','INT. TRUCK - CONTINUOUS','','They drive. [[A note nobody signed]]','',
      'EXT. HIGHWAY - DAWN [[color: blue]]','','The sun comes up.',''].join('\n');
    await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Colors.fountain',{create:true})).then(f=>f.createWritable()).then(async w=>{await w.write(${JSON.stringify(play)});await w.close()})`);
    await load();
    const asking=async()=>{if(await js(`!document.getElementById('ask').hidden`)){console.log('   (dialog: '+await js(`document.getElementById('ask').innerText.slice(0,160)`)+')');await js(`(document.querySelector('#ask .dbtns button:not(.pri)')||document.querySelector('#ask button')).click()`);await sleep(400)}};
    await asking();await click('#spRecent .rc[data-p="/web/Pilot"]');await until(`document.getElementById('splash').classList.contains('closed')`);await sleep(1200);await asking();
    await infobar('f');await click('#list .fr[data-rel="Colors.fountain"]');await sleep(1500);await asking();
    await js(`document.body.classList.remove('open')`);await sleep(800);
    const bars=()=>js(`[...document.querySelectorAll('.cm-scstripes .scs')].map(b=>b.className.replace('scs ','')).join()`);
    ok(await bars()==='scs-blue,scs-orange,scs-blue','a colored scene has a bar beside it in its color (uncolored scenes none): '+await bars());
    ok(await js(`!/color/.test(document.querySelector('.cm-content').innerText)&&/INT\. DINER - NIGHT/.test(document.querySelector('.cm-content').innerText)`),'the color note on the heading is hidden on the page');
    await infobar('s');
    ok(await js(`[...document.querySelectorAll('#list .sb[data-sc]')].map(b=>b.dataset.color||'-').join()`)==='blue,orange,-,blue','the Scenes tab marks each colored scene in its color');
    await infobar('c');
    const maya=await js(`(()=>{const c=[...document.querySelectorAll('#list .ch')].find(x=>/MAYA/.test(x.querySelector('.rn').textContent));const b=c&&c.querySelector('.chips button');return b?[b.textContent,b.dataset.color||'-',getComputedStyle(b).backgroundColor!=='rgba(0, 0, 0, 0)']:null})()`);
    ok(maya&&maya[0]==='1'&&maya[1]==='blue'&&maya[2],'in the Characters tab, the sticky note for a colored scene is tinted in its color '+JSON.stringify(maya));
    // right-click the third scene's heading › Scene color › Green
    await js(`document.body.classList.remove('open')`);await sleep(400);
    await js(`(()=>{const l=[...document.querySelectorAll('.cm-line')].find(x=>/INT\. TRUCK/.test(x.textContent));const r=l.getBoundingClientRect();l.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+30,clientY:r.top+r.height/2}))})()`);await sleep(500);
    const hasSc=await js(`[...document.querySelectorAll('#ctx button')].some(b=>b.textContent.startsWith('Scene color'))`);
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent.startsWith('Scene color')).click()`);await sleep(200);
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Green').click()`);await sleep(2200);
    const saved=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Colors.fountain')).then(f=>f.getFile()).then(f=>f.text())`);
    ok(hasSc&&/^INT\. TRUCK - CONTINUOUS \[\[color: green\]\]$/m.test(saved)&&await bars()==='scs-blue,scs-orange,scs-green,scs-blue','right-click in a scene › Scene color › Green: saved on its heading as [[color: green]], and its bar appears');
    // comments: each card in its signer's color; an unsigned one keeps the plain card
    const cardC=await js(`[...document.querySelectorAll('.mnote:not(.pop)')].map(c=>(c.textContent.match(/^([A-Z]+):/)||['','-'])[1]+'='+(c.dataset.color||'none')).join()`);
    const want='PM='+colorsMod.initialsColor('PM')+',JR='+colorsMod.initialsColor('JR')+',-=none';
    ok(cardC===want&&await js(`document.querySelectorAll('.mlines circle[data-color]').length===2&&!document.querySelector('.mnote:not(.pop) .cm-line')`),'comment cards take their signer\'s color from the initials (unsigned ones stay plain), and so do their lines: '+cardC);
    // Text color: select a word, right-click › Text color › Blue; it's drawn in blue and saved in the styles file, not the screenplay
    await js(`(()=>{const l=[...document.querySelectorAll('.cm-line')].find(x=>/Maya wipes/.test(x.textContent));const w=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))if(n.data.includes('counter')){const r=document.createRange(),i=n.data.indexOf('counter');r.setStart(n,i);r.setEnd(n,i+7);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);return}})()`);await sleep(300);
    await js(`(()=>{const r=getSelection().getRangeAt(0).getBoundingClientRect();document.querySelector('.cm-content').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+5,clientY:r.top+r.height/2}))})()`);await sleep(500);
    const hasTc=await js(`[...document.querySelectorAll('#ctx button')].some(b=>b.textContent.startsWith('Text color'))`);
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent.startsWith('Text color')).click()`);await sleep(200);
    await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Blue').click()`);await sleep(2000);
    const tcSaved=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getDirectoryHandle('.binder')).then(d=>d.getDirectoryHandle('styles')).then(d=>d.getFileHandle('Colors.fountain.json')).then(f=>f.getFile()).then(f=>f.text())`).catch(()=>'');
    const tcFile=await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Colors.fountain')).then(f=>f.getFile()).then(f=>f.text())`);
    ok(hasTc&&await js(`!!document.querySelector('.cm-content .tc-blue')&&document.querySelector('.cm-content .tc-blue').textContent==='counter'`)&&/"color":\s*"blue"/.test(tcSaved)&&/"text":\s*"counter"/.test(tcSaved)&&!/tc-|"color"/.test(tcFile),
      'right-click › Text color › Blue colors the word, saved in the Binder\'s styles file (the screenplay stays plain Fountain) '+JSON.stringify([hasTc,await js(`(document.querySelector('.cm-content .tc-blue')||{}).textContent`),tcSaved.slice(0,200)]));
    // light and dark, and color-blind mode and Colors off, for a look
    const snap=async n=>{try{const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/imgt/colors-'+n+'.png',Buffer.from(shot.data,'base64'))}catch(e){}};
    for(const th of ['light','dark']){await js(`document.documentElement.setAttribute('data-theme','${th}')`);await sleep(500);await snap(th)}
    await js(`document.documentElement.classList.add('cb')`);for(const th of ['light','dark']){await js(`document.documentElement.setAttribute('data-theme','${th}')`);await sleep(500);await snap('cb-'+th)}
    await infobar('s');await sleep(300);await snap('cb-scenes');await infobar('c');await sleep(300);await snap('cb-chars');await js(`document.body.classList.remove('open')`);
    await js(`document.documentElement.classList.remove('cb');document.documentElement.classList.add('nocolors');document.documentElement.setAttribute('data-theme','light')`);await sleep(500);await snap('nocolors');
    ok(await js(`getComputedStyle(document.querySelector('.cm-scstripes')).display==='none'&&getComputedStyle(document.querySelector('.cm-content .tc-blue')).color===getComputedStyle(document.querySelector('.cm-line')).color`),'Colors off hides the scene bars and draws colored text in the ordinary text color');
    await js(`document.documentElement.classList.remove('nocolors');document.documentElement.removeAttribute('data-theme')`);
    // the switches themselves: Settings › Theme › Colors, and Settings stays open while they're flipped
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-theme');await sleep(200);
    await js(`document.querySelector('#lookd [data-m="cbmode"]').click()`);await sleep(200);
    const cbOn=await js(`document.documentElement.classList.contains('cb')&&localStorage.getItem('fountain:cbmode')==='on'&&!document.getElementById('lookd').hidden&&document.querySelector('#lookd [data-m="cbmode"]').getAttribute('aria-checked')==='true'`);
    await js(`document.querySelector('#lookd [data-m="colors"]').click()`);await sleep(200);
    const offOn=await js(`document.documentElement.classList.contains('nocolors')&&localStorage.getItem('fountain:colors')==='off'&&!document.getElementById('lookd').hidden`);
    await js(`document.querySelector('#lookd [data-m="cbmode"]').click();document.querySelector('#lookd [data-m="colors"]').click()`);await sleep(200);
    ok(cbOn&&offOn&&await js(`!document.documentElement.classList.contains('cb')&&!document.documentElement.classList.contains('nocolors')`),'Settings › Theme: Color-Blind Mode and Show Colors switch on and off, are kept, and leave Settings open');
    await click('#lookX');await sleep(300);
    // Settings › Profile › Comment Colors: JR gets purple; the card follows at once
    await click('#bMenu');await sleep(300);await click('#menu [data-m="look"]');await sleep(400);await click('#ptb-profile');await sleep(300);
    const rows=await js(`[...document.querySelectorAll('#ccList [data-ini]')].map(r=>r.dataset.ini).join()`);
    await js(`document.querySelector('#ccList [data-ini="JR"] [data-cc="purple"]').click()`);await sleep(600);
    try{const sh=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/imgt/colors-settings.png',Buffer.from(sh.data,'base64'))}catch(e){}
    ok(/PM/.test(rows)&&/JR/.test(rows)&&await js(`document.querySelector('#ccList [data-ini="JR"] [data-cc="purple"]').getAttribute('aria-checked')==='true'&&JSON.parse(localStorage.getItem('fountain:commentcolors')).JR==='purple'`),'Settings › Profile › Comment Colors lists who signs comments; choosing a color for JR is kept on this device: '+rows);
    await click('#lookX');await sleep(600);
    ok(await js(`[...document.querySelectorAll('.mnote:not(.pop)')].find(c=>/^JR:/.test(c.textContent)).dataset.color==='purple'`),'…and JR\'s comment turns purple at once');
    await js(`localStorage.removeItem('fountain:commentcolors')`);
  }

  // Navigation audit: the closed Infodrawer is out of the Tab order; the browser's Back is InText's own Back
  await js(`document.body.classList.remove('open')`);await sleep(200);
  ok(await js(`document.getElementById('panel').inert===true`),'the closed Infodrawer is inert: out of the Tab order and away from screen readers');
  await js(`document.body.classList.add('open')`);await sleep(100);const openInert=await js(`document.getElementById('panel').inert`);await js(`document.body.classList.remove('open')`);
  ok(openInert===false,'opened, the Infodrawer is reachable again');
  ok(await js(`!!(history.state&&/^(page|back)$/.test(history.state.intext))`),'the web app marks its place in the browser history (armed for Back after a click or key), so the browser\'s Back can be InText\'s Back');
  ok(await js(`window.__csp.length===0`),'still nothing blocked after using it (Binders, the Trash, the service worker)'+(await js(`window.__csp.join(', ')`).then(x=>x?': '+x:'')));
  // anything marked hidden really is hidden (a display rule in the stylesheet can override the hidden attribute; modals fade out instead)
  const shown=await js(`[...document.querySelectorAll('[hidden]')].filter(e=>!e.classList.contains('modal')&&!e.closest('.modal[hidden]')&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden').map(e=>e.id||e.className)`);
  ok(shown.length===0,'nothing marked hidden is still showing'+(shown.length?': '+shown.join(', '):''));
  ok(problems.length===0,'no errors in the page'+(problems.length?': '+problems.slice(0,3).join(' | '):''));
}catch(e){fails++;console.log('  FAIL (stopped) '+(e&&e.stack||e))}
finally{
  ws.close();proc.kill();server.close();
  try{fs.rmSync(profile,{recursive:true,force:true})}catch(e){}
  console.log('\n'+passes+' passed, '+fails+' failed');
  process.exit(fails?1:0);
}
