// The Move to Binder panel. It shows the other Binders on your Shelf the way the splash screen does (covers, or spines when there
// are more than five), so a Binder looks the same wherever you choose it. Choosing a cover only marks it; Move does the moving,
// because moving files on a single stray click would be too easy. Double-clicking a cover is the shortcut.
// chooseBinder(name, binders) resolves to the chosen Binder's path, '?' for "Choose a folder…", '+' for "New Binder…", or null
// when cancelled.
import {shelfHtml,wireShelf} from './shelf.js';
import {esc} from './html.js';

const $=id=>document.getElementById(id);
const base=p=>String(p).split(/[\\/]/).pop();
let finish=null,chosen=null,wired=false;

function close(v){if(!finish)return;const f=finish;finish=null;$('movd').hidden=true;f(v)}
// A Binder was picked: the Move button names it
function pick(p){
  chosen=p;const go=$('movGo');go.disabled=!p;
  go.textContent=p?'Move to '+base(p):'Move';
}
// Wired once, the first time the panel opens: the Shelf drawing (shelf.js) with picking in place of opening
function wire(){
  if(wired)return;wired=true;
  wireShelf($('movShelf'),pick,{select:true});
  $('movShelf').addEventListener('dblclick',e=>{const b=e.target.closest('.rc');if(b)close(b.dataset.p)});
  $('movGo').onclick=()=>{if(chosen)close(chosen)};
  $('movF').onclick=()=>close('?');
  $('movN').onclick=()=>close('+');
  $('movX').onclick=()=>close(null);
  $('movd').addEventListener('click',e=>{if(e.target.id==='movd')close(null)});        // a click outside the panel
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&finish){e.stopPropagation();close(null)}},true);
}

export function chooseBinder(name,binders){
  wire();
  if(finish)close(null);                                     // only one at a time
  $('movM').innerHTML='“'+esc(name.replace(/\.(fountain|md|markdown|txt)$/i,''))+'” moves with its styling, pictures and fonts.';
  $('movShelf').innerHTML=shelfHtml(binders,{heading:'On Your Shelf',empty:'No other Binders on your Shelf yet.<br>Start one with New Binder…'});
  pick(null);
  $('movGo').hidden=!binders.length;                          // nothing to choose: only New Binder…, Choose a folder… and Cancel
  $('movd').hidden=false;
  // Focus goes to the panel itself, not the first cover: a focus ring on a cover would look like it was already chosen. Tab
  // moves along the shelf from there, and Enter or Space chooses.
  setTimeout(()=>$('movd').querySelector('.dlg').focus({preventScroll:true}),0);
  return new Promise(res=>{finish=res});
}
