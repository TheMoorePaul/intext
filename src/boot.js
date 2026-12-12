// The first script the page runs. It is deliberately small: it draws the splash screen's shelf straight away and makes the splash
// usable, then loads the rest of InText (main.js, the editor, the spell checker ...) in the background behind it.
// A button pressed before the app is ready is remembered and pressed again as soon as it is.
import {shelf,shelfHtml,scanShelf} from './shelf.js';

const root=document.documentElement,native='__TAURI_INTERNALS__' in window;
let pending=null;

if(native){
  const box=document.getElementById('spRecent');
  box.innerHTML=shelfHtml(shelf());
  // Drop binders and screenplays that no longer exist on this device, then redraw
  scanShelf().then(gone=>{if(gone.length&&!document.getElementById('splash').classList.contains('closed'))box.innerHTML=shelfHtml(shelf())}).catch(()=>{});
  document.getElementById('splash').addEventListener('click',e=>{
    if(root.classList.contains('booted'))return;                 // the app is running: its own handlers take over
    const b=e.target.closest('button');if(!b)return;
    e.stopPropagation();pending=b;root.classList.add('waiting');  // shows "Starting…" until the app is ready
  },true);
}
// main.js calls this when it has finished starting
window.__intextReady=()=>{root.classList.remove('waiting');const b=pending;pending=null;if(b)b.click()};
import('./main.js');
