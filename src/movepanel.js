// The Move or Copy to Binder panel. It shows the other Binders on your Shelf the way the splash screen does (covers, or spines
// when there are more than five), so a Binder looks the same wherever you choose it. Choosing a cover only marks it; Move (or
// Copy) does it, because moving files on a single stray click would be too easy. Double-clicking a cover is the shortcut.
// Move and Copy are two different things, so the panel never leaves you guessing which one happens: the choice at the top
// (Move unless you change it) sets the title, the sentence under it and the label of every button, New Binder… included.
// - Move: the screenplay or note goes, with its styling, pictures, fonts and backups; the original goes to the Trash.
// - Copy: a copy goes, with its styling, pictures and fonts; the original stays where it is, with its backups.
// chooseBinder(name, binders) resolves to {to, copy}: to is the chosen Binder's path, '?' for "Choose a folder…" or '+' for
// "New Binder…"; or null when cancelled.
import {shelfHtml,wireShelf} from './shelf.js';
import {esc} from './html.js';

const $=id=>document.getElementById(id);
const base=p=>String(p).split(/[\\/]/).pop();
let finish=null,chosen=null,wired=false,copy=false,what='';

function close(to){if(!finish)return;const f=finish;finish=null;$('movd').hidden=true;f(to===null?null:{to,copy})}
// A Binder was picked: the button names it, and says Move or Copy
function pick(p){
  chosen=p;const go=$('movGo');go.disabled=!p;
  go.textContent=(copy?'Copy':'Move')+(p?' to '+base(p):'');
}
// Move or Copy: everything that names what will happen follows it
function setHow(c){
  copy=c;
  const box=$('movHow');
  box.querySelectorAll('[data-how]').forEach((b,i)=>{const on=(b.dataset.how==='copy')===c;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on));if(on)box.style.setProperty('--x',i)});
  box.style.setProperty('--cols',2);box.style.setProperty('--rows',1);box.style.setProperty('--y',0);box.style.setProperty('--seg-on',1);   // the sliding highlight (.kinds)
  $('movH').textContent=c?'Copy to Binder':'Move to Binder';
  $('movM').innerHTML=c?'A copy of “'+esc(what)+'” goes with its styling, pictures and fonts. The original stays where it is, with its backups.'
    :'“'+esc(what)+'” moves with its styling, pictures, fonts and backups. The original goes to the Trash.';
  $('movN').title='Make a new Binder in a folder you choose, set it up, and '+(c?'copy':'move')+' this there';
  pick(chosen);
}
// Wired once, the first time the panel opens: the Shelf drawing (shelf.js) with picking in place of opening
function wire(){
  if(wired)return;wired=true;
  wireShelf($('movShelf'),pick,{select:true});
  $('movShelf').addEventListener('dblclick',e=>{const b=e.target.closest('.rc');if(b)close(b.dataset.p)});
  $('movGo').onclick=()=>{if(chosen)close(chosen)};
  $('movHow').addEventListener('click',e=>{const b=e.target.closest('[data-how]');if(b)setHow(b.dataset.how==='copy')});
  $('movF').onclick=()=>close('?');
  $('movN').onclick=()=>close('+');
  $('movX').onclick=()=>close(null);
  $('movd').addEventListener('click',e=>{if(e.target.id==='movd')close(null)});        // a click outside the panel
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&finish){e.stopPropagation();close(null)}},true);
}

export function chooseBinder(name,binders){
  wire();
  if(finish)close(null);                                     // only one at a time
  what=name.replace(/\.(fountain|md|markdown|txt)$/i,'');
  $('movShelf').innerHTML=shelfHtml(binders,{heading:'On Your Shelf',empty:'No other Binders on your Shelf yet.<br>Start one with New Binder…'});
  chosen=null;setHow(false);                                 // Move, each time: Copy is chosen, never remembered
  $('movGo').hidden=!binders.length;                          // nothing to choose: only New Binder…, Choose a folder… and Cancel
  $('movd').hidden=false;
  // Focus goes to the panel itself, not the first cover: a focus ring on a cover would look like it was already chosen. Tab
  // moves along the shelf from there, and Enter or Space chooses.
  setTimeout(()=>$('movd').querySelector('.dlg').focus({preventScroll:true}),0);
  return new Promise(res=>{finish=res});
}
