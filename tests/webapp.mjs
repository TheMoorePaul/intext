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
  else if(m.method==='Runtime.exceptionThrown')problems.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
};
const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}))});
const js=async expr=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
async function click(sel){
  const b=await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+Math.min(r.width/2,40),y:r.top+r.height/2}})()`);
  if(!b)throw new Error('nothing to click: '+sel);
  for(const t of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type:t,x:b.x,y:b.y,button:'left',clickCount:1});
  await sleep(120);
}
const until=async(expr,ms=8000)=>{for(let i=0;i<ms/100;i++){if(await js(expr).catch(()=>false))return true;await sleep(100)}return false};
async function answer(text){                                   // InText's own question box (ui.js ask)
  await until(`!document.getElementById('ask').hidden`);
  if(text!==undefined)await js(`(()=>{const i=document.getElementById('askI');i.value=${JSON.stringify(text)};i.dispatchEvent(new Event('input'))})()`);
  await click('#askOk');await sleep(300);
}
const load=async()=>{await send('Page.navigate',{url:site});await until(`document.documentElement.classList.contains('booted')`,15000);await sleep(800)};
// Everything in the browser's storage, as paths (InText's own .binder and .config folders not opened up)
const stored=()=>js(`(async()=>{const out=[];async function w(d,p){for await(const [n,h] of d.entries()){out.push(p+n+(h.kind==='directory'?'/':''));if(h.kind==='directory'&&n!=='.binder'&&n!=='.config')await w(h,p+n+'/')}}await w(await navigator.storage.getDirectory(),'');return out.sort()})()`);
const shelf=()=>js(`[...document.querySelectorAll('#spRecent .rc')].map(b=>b.dataset.p)`);
const files=()=>js(`[...document.querySelectorAll('#list .fr')].map(r=>r.dataset.rel)`);

await send('Runtime.enable');await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__csp=[];document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.violatedDirective+' '+e.blockedURI))`});
try{
  console.log('\nThe web app in a real browser ('+path.basename(chrome)+')');
  await load();
  ok(await js(`document.documentElement.classList.contains('web')&&!document.getElementById('splash').classList.contains('closed')`),'it starts at the Shelf, like the installed app (the browser\'s own storage is there)');
  ok(await js(`getComputedStyle(document.querySelector('.sp-web')).display!=='none'&&getComputedStyle(document.querySelector('.sp-app')).display==='none'&&getComputedStyle(document.getElementById('spUpd')).display==='none'`),'the splash says Binders are kept in this browser, and has no Check for updates');
  ok(Object.keys(HEADERS).length>=4&&await js(`window.__csp.length===0`),'nothing is blocked by the security headers a self-hosted copy sends'+(await js(`window.__csp.join(', ')`)?': '+await js(`window.__csp.join(', ')`):''));
  ok(await js(`fetch('manifest.webmanifest').then(r=>r.json()).then(m=>m.name==='InText'&&m.display==='standalone'&&m.icons.some(i=>i.purpose==='maskable'))`),'it can be installed: a manifest with a name, its own window and home-screen icons');

  // A new Binder: the folder chooser opens on the browser's storage, which itself can't be a Binder
  await click('#spNew');await until(`!document.getElementById('fbd').hidden`);await sleep(300);
  ok(await js(`document.getElementById('fbPath').textContent==='In this browser'&&document.getElementById('fbUse').disabled`),'Create Binder opens the folder chooser on "In this browser", where a folder has to be made first');
  await click('#fbNew');await answer('Pilot');
  ok(await js(`document.getElementById('fbPath').textContent==='In this browser/Pilot'&&!document.getElementById('fbUse').disabled`),'New folder makes one and goes into it');
  await click('#fbUse');await until(`document.getElementById('splash').classList.contains('closed')`);await sleep(1500);
  let s=await stored();
  ok(s.includes('Pilot/')&&s.includes('Pilot/.binder/')&&s.includes('Pilot/Untitled.fountain'),'Use this folder makes it a Binder, with its .binder folder and a first screenplay');

  // Writing is saved to the browser's storage and is there after a reload
  await click('.cm-content');await js(`document.querySelector('.cm-content').focus()`);
  await send('Input.insertText',{text:'INT. DINER - NIGHT'});await sleep(3500);
  ok(/INT\. DINER - NIGHT/.test(await js(`navigator.storage.getDirectory().then(d=>d.getDirectoryHandle('Pilot')).then(d=>d.getFileHandle('Untitled.fountain')).then(f=>f.getFile()).then(f=>f.text())`)),'what is typed is saved to Pilot/Untitled.fountain in the browser\'s storage');
  await load();
  ok((await shelf()).includes('/web/Pilot'),'after a reload the Binder is on the Shelf');
  await click('#spRecent .rc');await until(`document.getElementById('splash').classList.contains('closed')`);await sleep(1500);
  ok(/INT\. DINER - NIGHT/.test(await js(`document.querySelector('.cm-content').innerText`)),'opening it from the Shelf brings back the screenplay as it was');

  await click('#bHome');await sleep(1200);
  ok(await js(`!document.getElementById('bHome').disabled&&!document.getElementById('splash').classList.contains('closed')`),'the wordmark goes back to the Shelf');
  await click('#spRecent .rc');await sleep(1500);
  // Removing goes to InText's Trash, after asking; Restore from Trash puts it back
  await click('#bScenes');await sleep(300);await click('#tabF');await sleep(400);
  await click('#list button.mi[data-act="newscript"]');await sleep(1500);
  ok((await files()).length===2,'+ Screenplay adds a second screenplay');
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

  // Offline: the service worker has stored the whole app
  ok(await until(`navigator.serviceWorker.controller!==null||navigator.serviceWorker.ready.then(r=>!!r.active)`),'the offline service worker is running');
  ok(await js(`caches.keys().then(async k=>k.length===1&&/^intext-/.test(k[0])&&(await (await caches.open(k[0])).keys()).length>5)`),'it has stored this version\'s files');
  online=false;
  await load();
  ok(await js(`(document.querySelectorAll('#spRecent .rc').length>0)`),'with no connection at all InText still opens, with the Shelf');
  await click('#spRecent .rc');await sleep(2000);
  // the Binder reopens on the screenplay used last (the new, empty one): open the diner scene from the Binder tab
  await click('#bScenes');await sleep(300);await click('#tabF');await sleep(400);await click('#list .fr[data-rel="Untitled.fountain"]');await sleep(1500);
  ok(/INT\. DINER - NIGHT/.test(await js(`document.querySelector('.cm-content').innerText`)),'and the Binder and its screenplays open, offline');
  online=true;

  ok(await js(`window.__csp.length===0`),'still nothing blocked after using it (Binders, the Trash, the service worker)'+(await js(`window.__csp.join(', ')`).then(x=>x?': '+x:'')));
  ok(problems.length===0,'no errors in the page'+(problems.length?': '+problems.slice(0,3).join(' | '):''));
}catch(e){fails++;console.log('  FAIL (stopped) '+(e&&e.stack||e))}
finally{
  ws.close();proc.kill();server.close();
  try{fs.rmSync(profile,{recursive:true,force:true})}catch(e){}
  console.log('\n'+passes+' passed, '+fails+' failed');
  process.exit(fails?1:0);
}
