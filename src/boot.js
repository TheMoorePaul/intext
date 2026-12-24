// The first script the page runs. It is deliberately small: it draws the splash screen's shelf straight away and makes the splash
// usable, then loads the rest of InText (main.js, the editor, the spell checker ...) in the background behind it.
// A button pressed before the app is ready is remembered and pressed again as soon as it is.
import {shelf,shelfHtml,scanShelf,setFound} from './shelf.js';
import {quoteHtml} from './quotes.js';

// native: InText has files (the installed app, or the web app with the browser's storage); index.html set the class before first paint
const root=document.documentElement,native=root.classList.contains('native'),tauri='__TAURI_INTERNALS__' in window;
let pending=null;

// A screenwriter's line on the start page, a different one (at random) each time InText opens
try{document.getElementById('spQuote').innerHTML=quoteHtml()}catch(e){}
// The version under the splash text (set at build time by vite.config.js)
try{document.getElementById('spVer').textContent='Version '+__APP_VERSION__}catch(e){}
// SCREENTYPER's first and last letters flush with the wordmark's edges. The letters are spread across the wordmark's width
// by their boxes, but a letter's ink sits a little inside its box (its side bearing: S and R each lose about a pixel), by an
// amount that depends on the system font. Measure it in this font and pull the row out by that much on each side.
try{
  const row=document.querySelector('.sp-name'),sp=row&&row.querySelectorAll('span');
  if(sp&&sp.length){
    // measured 100 times larger and scaled back: canvas rounds ink bounds to whole pixels, too coarse at 12px
    const c=document.createElement('canvas').getContext('2d'),f=getComputedStyle(row),k=100;c.font=f.fontWeight+' '+parseFloat(f.fontSize)*k+'px '+f.fontFamily;
    const a=c.measureText(sp[0].textContent),z=c.measureText(sp[sp.length-1].textContent);
    const l=Math.max(0,-a.actualBoundingBoxLeft/k),r=Math.max(0,(z.width-z.actualBoundingBoxRight)/k);   // ink inset from each box edge
    if(l<3&&r<3)row.style.cssText='width:'+(192+l+r)+'px;transform:translateX('+((r-l)/2)+'px)';
  }
}catch(e){}

if(native){
  const box=document.getElementById('spRecent');
  box.innerHTML=shelfHtml(shelf());
  // Drop binders and screenplays that no longer exist on this device, then redraw
  const redraw=()=>{
    if(!document.getElementById('splash').classList.contains('closed'))box.innerHTML=shelfHtml(shelf());
    window.dispatchEvent(new Event('intext:shelf'));               // the Binder tab's "All Binders" view listens for this
  };
  // 1. drop shelf entries that no longer exist; 2. look for binders anywhere in the home folder (in the background: it can take a
  // few seconds) and put the ones found on the shelf
  // (the web app: its own storage holds few folders, so they are simply listed; see webBinders)
  const exists=tauri?undefined:p=>import('./native.js').then(n=>n.exists(p));
  scanShelf(exists).then(gone=>{if(gone.length)redraw()}).catch(()=>{})
    .then(()=>tauri?import('@tauri-apps/api/core').then(core=>core.invoke('find_binders')):webBinders())
    .then(found=>{setFound(found||[]);redraw()}).catch(()=>{});
  document.getElementById('splash').addEventListener('click',e=>{
    if(root.classList.contains('booted'))return;                 // the app is running: its own handlers take over
    const b=e.target.closest('button');if(!b)return;
    e.stopPropagation();pending=b;root.classList.add('waiting');  // shows "Starting…" until the app is ready
  },true);
}
// The web app: the Binders in the browser's storage (top level, and inside Documents), and folders chosen on this computer
async function webBinders(){
  const fs=await import('./webfs.js'),out=[];
  for(const d of [fs.WEB_ROOT,fs.WEB_ROOT+'/Documents']){
    let list=[];try{list=await fs.listDir(d)}catch(e){continue}
    for(const e of list)if(e.dir&&e.name[0]!=='.'&&await fs.exists(d+'/'+e.name+'/.binder').catch(()=>false))out.push(d+'/'+e.name);
  }
  return out.concat((await fs.knownDiskFolders()).map(m=>m.path));
}
// main.js calls this when it has finished starting
window.__intextReady=()=>{root.classList.remove('waiting');const b=pending;pending=null;if(b)b.click()};
import('./main.js');
