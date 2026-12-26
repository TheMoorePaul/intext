// Tests of the real editor: InText as built (npx vite build → dist/), running in a real Chrome, driven with real key presses.
// tests/simulate.mjs checks the logic around the editor; this checks what you actually do in it: typing, Enter, dual dialogue,
// Focus mode, Undo, find and replace, saving and reopening, PDF and Final Draft export.
//
//   npx vite build && node tests/editor.mjs [dist folder]        (CHROME=/path/to/chrome if it isn't found by itself)
//
// No test libraries: it talks to Chrome over the DevTools Protocol with Node's own http and WebSocket, so the project's locked
// dependencies don't change. It runs the app as a plain web page (the browser version of InText), which is the same editor code.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist'));
let passes=0,fails=0;
const ok=(c,m)=>{if(c){passes++;console.log('  ok   '+m)}else{fails++;console.log('  FAIL '+m)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// ---- a static server for dist/ ----
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.json':'application/json','.aff':'text/plain','.dic':'text/plain'};
const server=http.createServer((q,r)=>{
  const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(dist,u==='/'?'index.html':u);
  if(!f.startsWith(dist)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const site='http://127.0.0.1:'+server.address().port+'/';

// ---- Chrome ----
const chrome=process.env.CHROME||['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser','/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p=>fs.existsSync(p));
if(!chrome){console.error('No Chrome found: set CHROME=/path/to/chrome');process.exit(1)}
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'intext-chrome-')),downloads=fs.mkdtempSync(path.join(os.tmpdir(),'intext-dl-'));
const proc=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--window-size=1200,900',
  '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
let port=null,chromeErr='';proc.stderr.on('data',d=>{chromeErr+=d});
// A cold start on a busy build machine can take a while: wait up to 60 seconds
for(let i=0;i<600&&!port;i++){await sleep(100);try{port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]}catch(e){}}
if(!port){console.error('Chrome did not start within 60 seconds.\n'+chromeErr.slice(-2000));proc.kill();process.exit(1)}
const target=await (await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
let seq=0;const pending=new Map(),problems=[];
ws.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.j(new Error(m.error.message)):p.r(m.result)}
  else if(m.method==='Runtime.exceptionThrown')problems.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
  else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')problems.push('console.error: '+m.params.args.map(a=>a.value??a.description).join(' '));
};
const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}))});
const js=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};

// ---- input, the way a person makes it ----
const KEYS={Enter:[13,'Enter','\r'],Backspace:[8,'Backspace'],Escape:[27,'Escape'],ArrowUp:[38,'ArrowUp'],ArrowDown:[40,'ArrowDown'],ArrowLeft:[37,'ArrowLeft'],Home:[36,'Home'],End:[35,'End'],a:[65,'KeyA','a'],z:[90,'KeyZ','z'],f:[70,'KeyF','f'],Tab:[9,'Tab'],F10:[121,'F10'],F1:[112,'F1'],ArrowRight:[39,'ArrowRight'],' ':[32,'Space',' ']};
const MOD={Alt:1,Control:2,Meta:4,Shift:8};
async function key(name,mods=[]){
  const [code,c,text]=KEYS[name],m=mods.reduce((s,x)=>s|MOD[x],0);
  const base={key:name,code:c,windowsVirtualKeyCode:code,nativeVirtualKeyCode:code,modifiers:m};
  await send('Input.dispatchKeyEvent',Object.assign({type:text&&!m?'keyDown':'rawKeyDown'},base,text&&!m?{text,unmodifiedText:text}:{}));
  await send('Input.dispatchKeyEvent',Object.assign({type:'keyUp'},base));
  await sleep(40);
}
const type=async t=>{await send('Input.insertText',{text:t});await sleep(40)};
const SETTLE=80;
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
const menu=async m=>{await js(`document.querySelector('[data-m="${m}"]').click()`);await sleep(250)};
// The Appearance and Export panels, opened from ⋯ as a person would; then an item inside them
const look=async(tab='theme')=>{await click('#bMenu');await click('#menu [data-m="look"]');await sleep(200);await click('#lookd [data-pt="'+tab+'"]')};
const doneLook=async()=>{await click('#lookX');await sleep(150)};
const exportAs=async m=>{await click('#bMenu');await click('#menu [data-m="export"]');await sleep(200);await click('#expd [data-m="'+m+'"]');await sleep(250)};
// What the editor holds, and the line the caret is on (read from the page, as a person would see it)
const saved=()=>js(`localStorage.getItem('fountain:doc')`);
const caretLine=()=>js(`(()=>{const s=getSelection(),n=s.anchorNode,l=n&&(n.nodeType==3?n.parentElement:n).closest('.cm-line');return l?l.textContent.replace(/^[▾▸]/,''):null})()`);
const body=t=>t.replace(/^(?:[^\n]+:[^\n]*\n(?:[ \t]+[^\n]*\n)*)+\n/,'');     // the script without the title page block

await send('Runtime.enable');await send('Page.enable');
// A headless browser has no mouse, so it reports a coarse pointer, and InText's desktop-only touches (smart Enter, the typewriter
// scroll in Focus mode) look for a fine one. Answer as a desktop with a mouse would, before the page's own code runs.
// These tests drive the editor in the one-screenplay browser mode ("simple"); the web app with Binders has its own tests (tests/webapp.mjs)
await send('Page.addScriptToEvaluateOnNewDocument',{source:`try{localStorage.setItem('intext:simple','1')}catch(e){}`});
await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const mm=window.matchMedia.bind(window);window.matchMedia=q=>/pointer:\\s*fine|hover:\\s*hover/.test(q)?{matches:true,media:q,onchange:null,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:mm(q)})()`});
await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
const load=async()=>{await send('Page.navigate',{url:site});for(let i=0;i<100;i++){await sleep(100);if(await js(`!!document.querySelector('.cm-content')&&document.documentElement.classList.contains('ready')||!!document.querySelector('.ready .cm-content')||!!document.querySelector('.cm-content')`))break}await sleep(500)};

try{
  console.log('\nThe editor in a real browser ('+path.basename(chrome)+')');
  await load();
  ok(await js(`!!document.querySelector('.cm-content')`)&&!problems.length,'InText starts with no errors'+(problems.length?' ('+problems.join('; ')+')':''));

  // -- a blank screenplay offers its usual first lines: INT., EXT., OVER BLACK; ↑ ↓ and Space take one, so does a click
  {
    const space=async()=>{for(const t of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',Object.assign({type:t,key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32},t==='keyDown'?{text:' ',unmodifiedText:' '}:{}));await sleep(60)};
    const opts=()=>js(`[...document.querySelectorAll('.cm-tooltip-autocomplete li')].map(l=>l.firstChild.textContent+(l.getAttribute('aria-selected')==='true'?'*':''))`);
    await click('.cm-content');await key('a',['Control']);await key('Backspace');await sleep(150);
    const o=await opts(),shown=await js(`(()=>{const t=document.querySelector('.cm-tooltip-autocomplete');return !!t&&t.getBoundingClientRect().top>0})()`);
    ok(JSON.stringify(o)==='["INT.*","EXT.","OVER BLACK"]'&&shown,'a blank screenplay shows INT., EXT. and OVER BLACK on screen, INT. picked '+JSON.stringify(o));
    await key('ArrowDown');await space();await type('PARKING LOT - NIGHT');
    ok(/^EXT\. PARKING LOT - NIGHT$/.test(await caretLine())&&!(await opts()).length,'↓ then Space starts an EXT. scene heading');
    await key('a',['Control']);await key('Backspace');await sleep(150);
    ok((await opts()).length===3,'blank again: offered again');
    await key('Escape');await sleep(100);await click('.cm-content');await sleep(150);
    ok(!(await opts()).length,'Escape puts it away (a click on the line doesn\'t bring it back)');
    await type('x');await key('Backspace');await sleep(150);
    await click('.cm-tooltip-autocomplete li:nth-child(3)');await type('A phone rings.');await sleep(150);
    const lines=await js(`[...document.querySelectorAll('.cm-line')].map(l=>l.textContent+'~'+l.className).slice(0,3)`);
    ok(/^OVER BLACK~cm-line action/.test(lines[0])&&/^~/.test(lines[1])&&/^A phone rings\.~/.test(lines[2])&&!/dialog|charac/i.test(lines[0]+lines[2]),
      'once the text changes it\'s back; clicking OVER BLACK writes it as action with a blank line, and what follows is action too '+JSON.stringify(lines));
    await sleep(1200);ok(/^OVER BLACK\n\nA phone rings\.$/.test(body(await saved()||'')),'it\'s saved in the script, not the title page '+JSON.stringify((await saved()||'').slice(-60)));
    // Enter between a cue's name and its extension finishes the cue
    await key('a',['Control']);await key('Backspace');await key('Escape');
    await type('MAYA (V.O.)');for(let i=0;i<6;i++)await key('ArrowLeft');await key('Enter');await type('Hello.');
    ok(/MAYA \(V\.O\.\)\|Hello\./.test(await js(`[...document.querySelectorAll('.cm-line')].map(l=>l.textContent).join('|')`)),'Enter between a name and its extension finishes the cue instead of splitting it');
  }

  // -- typing and Enter
  await click('.cm-content');await key('a',['Control']);await key('Backspace');
  await type('INT. DINER - NIGHT');await key('Enter');
  await type('Maya wipes the counter.');await key('Enter');
  await type('MAYA');await key('Escape');await key('Enter');
  await type('(quietly)');await key('Enter');
  await type("We're closed.");await key('Enter');
  await type('SAM ^');await key('Escape');await key('Enter');
  await type('The sign says open.');await key('Enter');
  await type('She flips the sign.');
  await sleep(700);
  const t1=body(await saved()||'');if(process.env.DEBUG)console.log(JSON.stringify(t1));
  ok(t1.startsWith('INT. DINER - NIGHT\n\nMaya wipes the counter.\n\nMAYA\n(quietly)\nWe\'re closed.\n\nSAM ^\nThe sign says open.\n\nShe flips the sign.'),
    'Enter: one line break after a character or a parenthetical; a blank line after a scene heading, action and dialogue'+(t1.startsWith('INT. DINER - NIGHT\n\nMaya')?'':' (got '+JSON.stringify(t1.slice(0,200))+')'));
  ok(await js(`!!document.querySelector('.dual-grp')`),'the dual-dialogue pair is drawn as two columns when the caret is elsewhere');

  // -- the arrow keys step into dual dialogue
  await key('ArrowUp');ok(await caretLine()==='',  'Up from the last line goes to the blank line');
  await key('ArrowUp');ok(await caretLine()==='The sign says open.'&&!(await js(`!!document.querySelector('.dual-grp')`)),'Up again steps into the pair (its last line) and opens it for editing');
  await key('Home',['Control']);await key('ArrowDown');await key('ArrowDown');await key('ArrowDown');await key('ArrowDown');   // (heading, blank line, action, blank line)
  ok(await caretLine()==='MAYA','Down from above steps onto the pair\'s first line');

  // -- Undo
  await key('End',['Control']);await type(' XYZZY');await sleep(500);
  ok((await saved()).includes('XYZZY'),'typed text is saved');
  await key('z',['Control']);await sleep(600);
  ok(!(await saved()).includes('XYZZY'),'Undo takes it back');

  // -- saving and reopening, and Focus mode on a freshly opened script
  await load();
  ok(body(await saved()).startsWith('INT. DINER - NIGHT\n\nMaya wipes')&&(await js(`document.querySelector('.cm-content').textContent`)).includes('Maya wipes the counter.'),'reopening shows the saved script');
  await click('#bMenu');await sleep(150);
  ok(await js(`!!document.querySelector('#menu [data-m="focus"]')&&!document.querySelector('#lookd [data-m="focus"]')`),'Focus mode is in the ⋯ menu (not in Settings › View)');
  await click('#menu [data-m="focus"]');await sleep(300);
  ok(await js(`document.querySelector('#menu [data-m="focus"]').getAttribute('aria-checked')==='true'&&document.getElementById('fS').textContent==='On'`),'⋯ › Focus mode switches on, and the menu says so');
  ok(await js(`document.body.classList.contains('focus')`)&&await caretLine()==='She flips the sign.','Focus mode on a freshly opened script puts the caret on its last line');
  ok(await js(`getComputedStyle(document.querySelector('.dual-grp')).opacity`)==='0.3','Focus mode dims the dual-dialogue columns like other lines');
  await click('#bMenu');await sleep(150);await click('#menu [data-m="focus"]');await sleep(200);
  ok(await js(`!document.body.classList.contains('focus')&&document.getElementById('fS').textContent==='Off'`),'and off again');

  // -- find and replace (the panel's own fields and buttons)
  await click('.cm-content');await key('f',['Control']);await sleep(200);
  ok(await js(`!!document.querySelector('.cm-search')`),'Ctrl+F opens find and replace');
  await js(`(()=>{const s=document.querySelector('.cm-search input[name=search]'),r=document.querySelector('.cm-search input[name=replace]');
    const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};set(s,'counter');set(r,'bar top')})()`);
  await click('.cm-search button[name=replaceAll]');await key('Escape');await sleep(600);
  ok((await saved()).includes('Maya wipes the bar top.'),'Replace all replaces the text');
  // -- scene colors survive Replace: a character named Grey, renamed, doesn't take a grey scene's color with it
  for(const keep of [false,true]){
    await click('.cm-content');await key('End',['Control']);
    await send('Input.insertText',{text:'\n\nEXT. ALLEY - NIGHT [[color: grey]]\n\nGREY\nIt was grey out.\n'});await sleep(700);
    // Several lines inserted at once just after a dual-dialogue pair (a block widget) keep the blank line before them
    if(!keep)ok(/The sign says open\.\n\nShe flips the sign\.\n\nEXT\. ALLEY/.test(await js(`document.querySelector('.cm-content').cmTile.view.state.doc.toString()`)),
      'several lines inserted at once after a dual-dialogue pair leave the blank lines above them alone');
    await key('f',['Control']);await sleep(200);
    await js(`(()=>{const p=document.querySelector('.cm-search'),s=p.querySelector('input[name=search]'),r=p.querySelector('input[name=replace]'),k=p.querySelector('input[name=keepcase]');
      const set=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};set(s,'grey');set(r,'silver');
      if(k&&k.checked!==${keep})k.click()})()`);
    await click('.cm-search button[name=replaceAll]');await key('Escape');
    // Wait for the save rather than a fixed pause: on a slow CI runner the autosave can land after 700 ms.
    let t='';for(let w=0;w<25;w++){await sleep(200);t=await saved()||'';if(/It was silver out\./.test(t))break}
    ok(/EXT\. ALLEY - NIGHT \[\[color: grey\]\]/.test(t)&&!/color: silver/i.test(t)&&/It was silver out\./.test(t)&&/\n(SILVER|silver)\n/.test(t),
      'Replace All (keep capitalization '+(keep?'on':'off')+') renames Grey everywhere but leaves the scene\'s [[color: grey]] alone');
    await key('z',['Control']);await sleep(400);
    ok(/It was grey out\./.test(await js(`document.querySelector('.cm-content').innerText`)),'one Undo takes the whole replace back');
  }

  // -- exports
  await exportAs('pdf');await sleep(1500);
  ok(await js(`!document.getElementById('pdfd').hidden&&document.querySelectorAll('#pdfPrev .pg').length>0`),'Export to PDF opens with a preview of the pages');
  ok(await js(`document.getElementById('wmOpts').hidden&&!document.querySelector('#pdfPrev .wm')`),'no watermark until Watermark is ticked');
  await click('#oWm');await sleep(200);await send('Input.insertText',{text:'FOR ALEX ONLY'});await sleep(500);
  ok(await js(`(()=>{const w=document.querySelectorAll('#pdfPrev .pg .wm');const s=w[0]&&w[0].querySelector('span');return w.length===document.querySelectorAll('#pdfPrev .pg').length&&s&&s.textContent==='FOR ALEX ONLY'&&s.style.transform.includes('rotate(-50deg)')&&getComputedStyle(w[0]).opacity==='0.12'&&!document.getElementById('wmOpts').hidden})()`),'ticked, its text shows on every page of the preview, at 50° and 12%');
  await js(`(()=>{const r=document.getElementById('oWmOp');r.value='15';r.dispatchEvent(new Event('input'))})()`);await sleep(300);
  ok(await js(`getComputedStyle(document.querySelector('#pdfPrev .wm')).opacity==='0.15'&&document.getElementById('oWmOpV').textContent==='15%'&&document.getElementById('oWmOp').min==='10'&&document.getElementById('oWmOp').max==='15'`),'the opacity slider goes from 10% to 15%');
  await click('#oWm');await sleep(300);
  ok(await js(`!document.querySelector('#pdfPrev .wm')`),'unticked, it\'s gone');
  // the PDF itself: Courier Prime, built into the app, embedded as the page font (all four faces), so it prints as it looks
  await click('#pdfGo');let pdfb=null;
  for(let i=0;i<60&&!pdfb;i++){await sleep(100);const f=fs.readdirSync(downloads).find(n=>/\.pdf$/.test(n));if(f)pdfb=fs.readFileSync(path.join(downloads,f)).toString('latin1')}
  ok(pdfb&&['CourierPrime-Regular','CourierPrime-Italic','CourierPrime-Bold'].every(n=>pdfb.includes('/BaseFont /'+n))&&(pdfb.match(/\/FontFile2 /g)||[]).length>=4&&!/\/BaseFont \/Courier[ /]/.test(pdfb),'the PDF embeds Courier Prime (built into the app) as its page font, not the standard Courier');
  await key('Escape');await sleep(200);
  await exportAs('fdx');let fdx=null;
  for(let i=0;i<40&&!fdx;i++){await sleep(100);const f=fs.readdirSync(downloads).find(n=>/\.fdx$/.test(n));if(f)fdx=fs.readFileSync(path.join(downloads,f),'utf8')}
  ok(fdx&&/<FinalDraft[^>]*DocumentType="Script"/.test(fdx)&&/<DualDialogue>/.test(fdx)&&/Type="Scene Heading"><Text>INT\. DINER - NIGHT/.test(fdx),'Export to Final Draft downloads a .fdx with the scene and the dual dialogue');

  // -- with the keyboard only, and what a screen reader is told
  console.log('\nKeyboard and screen readers');
  const focused=()=>js(`(()=>{const e=document.activeElement;return e?(e.id||e.dataset.m||e.dataset.t||e.className||e.tagName):null})()`);
  ok(await js(`[...document.querySelectorAll('button,input:not([type=file]),textarea,select')].filter(e=>e.offsetParent!==null).every(e=>(e.getAttribute('aria-label')||e.textContent||e.title||(e.labels&&e.labels.length)||e.getAttribute('aria-labelledby')||'').toString().trim())`),
    'every visible control has a name a screen reader can read out');
  await js(`document.getElementById('bMenu').focus()`);await key('Enter');await sleep(150);
  ok(await js(`!document.getElementById('menu').hidden&&document.getElementById('menu').contains(document.activeElement)&&document.getElementById('bMenu').getAttribute('aria-expanded')==='true'`),'⋯ opens its menu from the keyboard, with focus on the first item');
  const f1=await focused();await key('ArrowDown');ok(await focused()!==f1,'the arrow keys move through the menu');
  await key('Escape');await sleep(150);ok(await js(`document.getElementById('menu').hidden`)&&await focused()==='bMenu','Escape closes it and puts focus back on ⋯');
  await menu('look');await sleep(300);
  ok(await js(`document.getElementById('lookd').contains(document.activeElement)`),'a dialog takes the focus when it opens');
  for(let i=0;i<60;i++)await key('Tab');
  ok(await js(`document.getElementById('lookd').contains(document.activeElement)`),'Tab stays inside the open dialog');
  await key('Escape');await sleep(200);ok(await js(`document.getElementById('lookd').hidden`)&&await focused()==='bMenu','Escape closes the dialog and focus goes back to where it was');
  await click('.cm-content');await key('F10',['Shift']);await sleep(200);
  ok(await js(`!document.getElementById('ctx').hidden&&document.activeElement.getAttribute('role')==='menuitem'`),'Shift+F10 opens the right-click menu at the caret, with focus on its first item');
  await key('Escape');await sleep(150);ok(await js(`document.getElementById('ctx').hidden&&document.activeElement.classList.contains('cm-content')`),'Escape closes it and returns to the text');
  await js(`document.getElementById('bScenes').focus()`);await key('Enter');await sleep(400);
  ok(await js(`document.activeElement.getAttribute('role')==='tab'&&document.activeElement.getAttribute('aria-selected')==='true'`),'the Infodrawer opens from the keyboard onto its selected tab');
  const rows=await js(`document.querySelectorAll('#list [role=button][tabindex="0"]').length`);
  ok(rows>0,'every scene in the Infodrawer can be reached with Tab ('+rows+')');
  await key('ArrowRight');await sleep(200);ok(await js(`document.activeElement.dataset.t==='c'&&document.activeElement.getAttribute('aria-selected')==='true'`),'Left and Right move between the Infodrawer tabs');
  await key('Escape');await sleep(200);ok(await js(`!document.body.classList.contains('open')`)&&await focused()==='bScenes','Escape closes the Infodrawer and returns to its button');
  ok(await js(`document.getElementById('toast').getAttribute('role')==='status'`),'messages are announced (the message area is a status region)');

  // -- Character roles: Lead by itself on whoever speaks most; Main, Supporting, Guest or Extra from the role chip
  await click('#bScenes');await sleep(300);await click('.tabs [data-t="c"]');await sleep(300);
  ok(await js(`document.querySelectorAll('#list .chh .lead').length===1`),'one character is marked Lead (the one who speaks most)');
  const who=await js(`document.querySelector('#list .ch .role').dataset.role`);
  await click('#list .ch .role');await sleep(200);
  ok(await js(`[...document.querySelectorAll('#ctx button')].map(b=>b.textContent).join('|')==='Main|Supporting|Guest|Extra|No role'`),'the role chip offers Main, Supporting, Guest, Extra (and No role)');
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='Supporting').click()`);await sleep(200);
  ok(await js(`(()=>{const c=document.querySelector('#list .role[data-role="${who}"]');return c&&c.textContent==='Supporting'&&c.classList.contains('r-supporting')&&JSON.parse(localStorage.getItem('fountain:roles'))['${who}']==='supporting'})()`),'choosing one shows it beside the name, and keeps it ('+who+': Supporting)');
  await click('#list .role[data-role="'+who+'"]');await sleep(200);
  await js(`[...document.querySelectorAll('#ctx button')].find(b=>b.textContent==='No role').click()`);await sleep(200);
  ok(await js(`document.querySelector('#list .role[data-role="${who}"]').classList.contains('none')&&!JSON.parse(localStorage.getItem('fountain:roles'))['${who}']`),'No role takes it off again');
  await js(`document.getElementById('sh').click()`);await sleep(250);

  // -- the menu, the wordmark, and Location
  ok(await js(`!document.querySelector('[data-m="newnote"]')&&!document.querySelector('[data-m="binder"]')&&!!document.querySelector('[data-m="new"]')`),'the menu has no New note or Change Binder (the browser version keeps New screenplay: it has no Binder tab)');
  ok(await js(`document.getElementById('bHome').disabled`),'the wordmark is a button back to the start page in the app, and does nothing in the browser (which has none)');
  await js(`window.fetch=async u=>({ok:true,json:async()=>({results:[{name:'Portland',admin1:'Maine',country:'United States',country_code:'US',latitude:43.66,longitude:-70.26,population:66881},{name:'Portland',admin1:'Oregon',country:'United States',country_code:'US',latitude:45.52,longitude:-122.68,population:632309}]})});
    navigator.geolocation.getCurrentPosition=(ok,no)=>setTimeout(()=>ok({coords:{latitude:51.5072,longitude:-0.1276}}),10)`);
  // the ⋯ menu now opens panels instead of submenus
  ok(await js(`!!document.querySelector('#menu [data-m="look"]')&&!!document.querySelector('#menu [data-m="export"]')&&!document.querySelector('#menu .subm')&&!document.querySelector('#menu [data-m="location"]')`),'⋯ has Appearance… and Export…, which open panels (no submenus, no separate Location item)');
  await click('#bMenu');await click('#menu [data-m="look"]');await sleep(300);
  ok(await js(`!document.getElementById('lookd').hidden&&document.activeElement.dataset.pt==='theme'&&!document.getElementById('pt-theme').hidden`),'Appearance opens on its Theme tab, with the focus on the tab');
  await key('ArrowRight');await sleep(100);ok(await js(`!document.getElementById('pt-page').hidden&&document.getElementById('pt-theme').hidden&&document.activeElement.dataset.pt==='page'`),'→ moves to the Page tab');
  await click('#lookd [data-m="snums"]');await sleep(150);
  ok(await js(`document.body.classList.contains('sn-on')&&document.querySelector('#lookd [data-m="snums"]').getAttribute('aria-checked')==='true'&&!document.getElementById('lookd').hidden`),'Page → Scene numbers switches on and the panel stays open to show it');
  await click('#lookd [data-m="snums"]');await key('Escape');await sleep(200);ok(await js(`document.getElementById('lookd').hidden`),'Escape closes the panel');
  await click('#bMenu');await click('#menu [data-m="export"]');await sleep(200);
  ok(await js(`document.querySelectorAll('#expd button.row[data-m]').length===6&&!document.getElementById('expd').hidden`),'Export lists its six ways out, each with a line saying what it does');
  await click('#expX');await sleep(150);
  // Location now lives in Appearance → Theme
  await look('theme');
  ok(await js(`document.querySelector('#locMode [data-loc=tz]').classList.contains('on')&&document.getElementById('locS').textContent==='Time Zone'&&/typical spot/.test(document.getElementById('locModeT').textContent)`),'Appearance → Theme shows Location, with Time zone chosen (the default)');
  await click('#locMode [data-loc=manual]');await sleep(100);
  ok(await js(`!document.getElementById('locF').hidden`),'Manual shows city, state or province, and country');
  await js(`locCity.value='Portland';locRegion.value='ME';locCountry.value='USA'`);await click('#locGo');await sleep(400);
  ok(await js(`JSON.parse(localStorage.getItem('fountain:location')).label==='Portland, Maine, United States'&&document.getElementById('locS').textContent==='Manual'&&/Portland, Maine/.test(document.getElementById('locNow').textContent)`),'Use this location looks the place up, saves it and says where (Portland, ME → Maine)');
  await click('#locMode [data-loc=auto]');await click('#locGo');await sleep(400);
  ok(await js(`(()=>{const s=JSON.parse(localStorage.getItem('fountain:location'));return s.mode==='auto'&&s.lat===51.5&&s.lon===-0.1&&document.getElementById('locS').textContent==='Automatic'})()`),'Automatic asks the system and keeps the answer, rounded to about 10 km');
  await js(`navigator.geolocation.getCurrentPosition=(ok,no)=>setTimeout(()=>no({code:1}),10)`);
  await click('#locMode [data-loc=auto]');await click('#locGo');await sleep(300);
  ok(await js(`/turned down/.test(document.getElementById('locNow').textContent)`),'if permission is turned down, it says so');
  await click('#locMode [data-loc=tz]');await click('#locGo');await sleep(200);
  ok(await js(`JSON.parse(localStorage.getItem('fountain:location')).mode==='tz'&&document.getElementById('locS').textContent==='Time Zone'`),'Time Zone goes back to the estimate');
  await doneLook();

  // -- Help: ⋯ › Help… (or F1); its tabs, the shortcuts as they are set, and Report a problem inside it
  await click('#bMenu');await click('#menu [data-m="help"]');await sleep(250);
  ok(await js(`!document.getElementById('helpd').hidden&&!document.getElementById('ht-start').hidden&&!document.querySelector('#menu [data-m="report"]')`),'⋯ › Help… opens the Help panel on Getting started (Report a problem has moved into it)');
  await click('#helpd [data-ht="write"]');
  ok(await js(`!document.getElementById('ht-write').hidden&&document.getElementById('ht-start').hidden&&document.querySelector('#ht-write kbd[data-k="nextEl"]').textContent==='Tab'`),'its tabs switch, and shortcuts are shown as they are set (Tab)');
  ok(await js(`getComputedStyle(document.querySelector('#ht-start .hl-nofiles')).display!=='none'&&getComputedStyle(document.querySelector('#ht-start p.hl-files')).display==='none'`),'it describes the version in use (here: the browser with one screenplay, no Binders)');
  await key('Escape');await sleep(150);
  ok(await js(`document.getElementById('helpd').hidden`),'Escape closes it');
  await key('F1');await sleep(250);
  ok(await js(`!document.getElementById('helpd').hidden`),'F1 opens it');
  // -- Report a problem (the browser version opens GitHub's form in a new tab; the address is checked, nothing is opened)
  await js(`window.__opened=null;window.open=(u)=>{window.__opened=u;return null}`);
  await click('#helpd [data-ht="help"]');await click('#helpd [data-m="report"]');await sleep(200);
  const rep=await js(`window.__opened`)||'';
  ok(rep.startsWith('https://github.com/TheMoorePaul/intext-screentyper/issues/new?')&&decodeURIComponent(rep).includes('**What happened?**')&&/InText \d+\.\d+\.\d+ · \w+ · web browser/.test(decodeURIComponent(rep)),'Report a problem opens a new GitHub issue with a short form and InText\'s version and system filled in');

  // -- One panel at a time: panels that open on their own wait their turn; one opened from inside the showing panel goes on top
  await key('Escape');await sleep(300);await js(`document.querySelector('.cm-content').focus()`);
  await js(`document.getElementById('helpd').hidden=false;document.getElementById('expd').hidden=false`);await sleep(200);
  ok(await js(`!document.getElementById('helpd').hidden&&document.getElementById('expd').hidden`),'two panels opening at once: the second waits, hidden');
  await js(`document.getElementById('helpd').hidden=true`);await sleep(200);
  ok(await js(`!document.getElementById('expd').hidden`),'and opens when the first closes');
  await js(`document.getElementById('expd').hidden=true`);await sleep(200);
  await key('F1');await sleep(300);await click('#helpd [data-ht="write"]');await sleep(100);
  await js(`document.getElementById('expd').hidden=false`);await sleep(200);
  ok(await js(`!document.getElementById('helpd').hidden&&!document.getElementById('expd').hidden`),'one opened from inside the showing panel (just clicked) goes on top, as before');
  await js(`document.getElementById('expd').hidden=true;document.getElementById('helpd').hidden=true`);await sleep(200);
  // two questions at once take turns, and a waiting one doesn't hear Escape meant for the other
  await js(`document.querySelector('.cm-content').focus()`);
  await js(`window.dispatchEvent(new CustomEvent('intext:titleflag',{detail:{kind:'above'}}));window.dispatchEvent(new CustomEvent('intext:titleflag',{detail:{kind:'above'}}))`);await sleep(300);
  ok(await js(`!document.getElementById('ask').hidden&&document.querySelectorAll('#askL button').length===2`),'two questions at once: the first shows (not the two merged)');
  await click('#askL button:last-child');await sleep(400);
  ok(await js(`!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Text above the title page'`),'answered, the second one shows (it waited its turn, not lost)');
  await key('Escape');await sleep(300);
  ok(await js(`document.getElementById('ask').hidden`),'and Escape answers that one');
  await js(`document.querySelector('.cm-content').focus()`);await js(`document.getElementById('helpd').hidden=false`);await sleep(200);
  await js(`window.dispatchEvent(new CustomEvent('intext:titleflag',{detail:{kind:'above'}}))`);await sleep(200);
  ok(await js(`document.getElementById('ask').hidden&&!document.getElementById('helpd').hidden`),'a question asked while a panel is showing waits behind it');
  await key('Escape');await sleep(400);
  ok(await js(`document.getElementById('helpd').hidden&&!document.getElementById('ask').hidden&&document.getElementById('askT').textContent==='Text above the title page'`),'Escape closes the panel, not the waiting question, which then shows');
  await key('Escape');await sleep(300);
  // -- Tab and Shift+Tab: the line's Force Flag goes round Scene Heading › Action › Character › Parenthetical › Dialogue, and back
  //    to Scene Heading (they used to stick: a forced character with no dialogue under it read as action, so Tab gave it @ again)
  await click('.cm-content');await key('End',['Control']);await key('Enter');await type('Rain on the glass.');await sleep(200);
  const cyc=[];for(let i=0;i<6;i++){await key('Tab');await sleep(120);cyc.push(await caretLine())}
  ok(cyc.join(' | ')==='@Rain on the glass. | (Rain on the glass.) | Rain on the glass. | .Rain on the glass. | !Rain on the glass. | @Rain on the glass.','Tab goes round every element from action (character, parenthetical, dialogue, scene heading, action) and on round again ('+cyc.join(' | ')+')');
  const back=[];for(let i=0;i<5;i++){await key('Tab',['Shift']);await sleep(120);back.push(await caretLine())}
  ok(back.join(' | ')==='!Rain on the glass. | .Rain on the glass. | Rain on the glass. | (Rain on the glass.) | @Rain on the glass.','Shift+Tab goes round the other way ('+back.join(' | ')+')');
  // Settings › View › Show Force Flags: the "." of that line shows even when the caret is elsewhere
  await key('Tab',['Shift']);await sleep(120);await key('ArrowUp');await sleep(150);   // (now !Rain…: a forced action)
  const rainLine=()=>js(`[...document.querySelectorAll('.cm-line')].map(l=>l.textContent).find(t=>/Rain on the glass/.test(t))`);
  const hidden0=await rainLine();
  await look('view');await click('#lookd [data-m="flags"]');await doneLook();await sleep(200);
  const shown=await rainLine();
  await look('view');await click('#lookd [data-m="flags"]');await doneLook();await sleep(200);
  ok(hidden0==='Rain on the glass.'&&shown==='!Rain on the glass.'&&await rainLine()==='Rain on the glass.','View › Show Force Flags shows a line’s flag when you’re not on it, and hides it again when turned off ('+hidden0+' / '+shown+')');
  await click('.cm-content');await key('End',['Control']);await sleep(100);
  for(let i=0;i<15;i++)await key('z',['Control']);await sleep(200);
  ok(!/Rain on the glass/.test(await js(`document.querySelector('.cm-content').textContent`)),'(each step is one undo)');
  // a new character whose name begins like one already used: the list offers MAYA, but Enter keeps MAY and starts the line
  await key('End',['Control']);await key('Enter',['Shift']);await key('Enter',['Shift']);
  await type('MAY');await sleep(400);const offered=await js(`!!document.querySelector('.cm-tooltip-autocomplete')`);await key('Enter');
  await type('Hello.');await sleep(150);const helloLine=await caretLine();await key('ArrowUp');await sleep(100);const mayLine=await caretLine();
  ok(offered&&helloLine==='Hello.'&&mayLine==='MAY','Enter always starts a new line: with MAYA offered, typing MAY and Enter keeps MAY ('+JSON.stringify([offered,mayLine,helloLine])+')');
  // Names in the script are never misspellings: the list of them is gathered after a pause in typing (not on every key), so a
  // new character's name in a line of action loses its underline a moment after it's typed
  {
    await key('End',['Control']);await key('Enter');await key('Enter');
    await type('ZELDA');await key('Enter');await type('Hi.');await key('Enter');await type('Zelda waves at the qwzxv.');
    await sleep(2500);
    const marked=await js(`[...document.querySelectorAll('#ed .misspelled')].map(e=>e.textContent)`);
    ok(marked.includes('qwzxv')&&!marked.includes('Zelda'),'after a pause, a new character’s name isn’t underlined (a made-up word still is): '+JSON.stringify(marked.slice(-4)));
    for(let i=0;i<5;i++)await key('z',['Control']);
  }
  // The phone's keyboard coming back (a long press brings it back if it was hidden) makes the page shorter and the editor scroll
  // to the caret: the long-press menu stays open, moved onto the screen. A real scroll later, or a change of width, closes it.
  {
    const W=await js('innerWidth'),H=await js('innerHeight');
    const openMenu=()=>js(`(()=>{const r=document.querySelector('.cm-line').getBoundingClientRect();document.querySelector('.cm-content').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,button:2,clientX:r.left+20,clientY:innerHeight-60}))})()`);
    await openMenu();await sleep(300);
    const before=await js(`!document.getElementById('ctx').hidden`);
    await send('Emulation.setDeviceMetricsOverride',{width:W,height:Math.round(H*0.55),deviceScaleFactor:1,mobile:false});await sleep(150);
    await js(`document.querySelector('.cm-scroller').dispatchEvent(new Event('scroll'))`);await sleep(150);
    const kept=await js(`(()=>{const m=document.getElementById('ctx'),r=m.getBoundingClientRect();return !m.hidden&&r.bottom<=innerHeight&&r.top>=0})()`);
    await sleep(900);await js(`document.querySelector('.cm-scroller').dispatchEvent(new Event('scroll'))`);await sleep(100);
    const scrolled=await js(`document.getElementById('ctx').hidden`);
    await openMenu();await sleep(300);await send('Emulation.setDeviceMetricsOverride',{width:W-80,height:Math.round(H*0.55),deviceScaleFactor:1,mobile:false});await sleep(200);
    const turned=await js(`document.getElementById('ctx').hidden`);
    await send('Emulation.clearDeviceMetricsOverride');await sleep(300);
    ok(before&&kept&&scrolled&&turned,'the keyboard coming back leaves the long-press menu open, moved onto the screen; a later scroll or a change of width closes it ('+JSON.stringify([before,kept,scrolled,turned])+')');
  }
  ok(!problems.length,'no errors in the page along the way'+(problems.length?': '+problems.join('; '):''));
}catch(e){fails++;console.log('  FAIL '+(e&&e.stack||e))}
finally{try{ws.close()}catch(e){};proc.kill();server.close();try{fs.rmSync(profile,{recursive:true,force:true})}catch(e){}}

console.log('\n'+passes+' passed, '+fails+' failed');
process.exit(fails?1:0);
