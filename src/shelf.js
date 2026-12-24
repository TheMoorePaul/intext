// "On Your Shelf": the binders and loose screenplays opened recently, newest first. Kept in localStorage.
// This module is tiny and imports only html.js (three lines) at start-up, because boot.js uses it to draw the splash screen before the rest of the
// app has loaded.
import {esc} from './html.js';
export const RECENT='fountain:recent';
export const FOUND='fountain:found';      // binders found by the launch-time search (find_binders in src-tauri/src/lib.rs)
const SCRIPTX=/\.(fountain|md|markdown|txt)$/i;
export const isScriptPath=p=>SCRIPTX.test(p);
const base=p=>String(p).split(/[\\/]/).pop();
const join=(d,n)=>{const sep=d.includes('\\')&&!d.includes('/')?'\\':'/';return d.replace(/[\\/]+$/,'')+sep+n};

const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return []}};
// Everything on the shelf: what was opened recently (newest first), then the other binders found on this computer (by name)
export function shelf(){const r=read(RECENT);return r.concat(read(FOUND).filter(p=>!r.includes(p)))}
// What each Binder is for (Feature, Series, Short), remembered here so the Shelf can label its covers before the app has loaded
// (main.js kindOf keeps it up to date). A Binder with no kind, or one not looked at yet, is labeled "Binder".
export const KINDS_KEY='fountain:kinds';
const KIND_LABEL={feature:'Feature',series:'Series',short:'Short'};
const readKinds=()=>{try{const o=JSON.parse(localStorage.getItem(KINDS_KEY)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return {}}};
export function rememberKind(p,k){const o=readKinds();if(o[p]===k)return false;o[p]=k;try{localStorage.setItem(KINDS_KEY,JSON.stringify(o))}catch(e){}return true}
export function setFound(list){
  const sorted=[...new Set(list)].sort((a,b)=>base(a).localeCompare(base(b),undefined,{sensitivity:'base'}));
  try{localStorage.setItem(FOUND,JSON.stringify(sorted))}catch(e){}
}

// The Shelf as HTML: a row of covers standing side by side on a gray shelf, scrolled sideways when they don't all fit.
// Binders look like binders (a colored spine with rings), loose screenplays like a script with brass brads, notes like a page
// with a folded corner. The full path is the tooltip. With more than five things on the Shelf they stand spine-out instead (the
// name running up the spine, as on a real shelf), and a spine opens out into its cover when pointed at or tapped.
export const SPINES_FROM=5;         // more than this many: spines
const DUSTY='Looking a little dusty...<br>Start writing to add some Binders to your Shelf!';
// heading and empty are for the Move to Binder panel, which draws the same shelf with only the other Binders on it
export function shelfHtml(list,{heading='On Your Shelf',empty=DUSTY}={}){
  const h='<h3>'+heading+'</h3>';
  // An empty shelf still shows itself, with a nudge, so the splash screen doesn't look broken on a first launch
  if(!list.length)return h+'<div class="shelf empty"><p class="dusty">'+empty+'</p></div>';
  const kinds=readKinds();
  return h+'<div class="shelf'+(list.length>SPINES_FROM?' spines':'')+'"><div class="srow">'+list.map(p=>{
    const s=isScriptPath(p),kind=s?(/\.fountain$/i.test(p)?'script':'note'):'binder',kl=kind==='binder'&&KIND_LABEL[kinds[p]];
    return '<button class="rc '+kind+(s?' loose':'')+'" data-p="'+esc(p)+'" title="'+esc(p)+'"><i class="spine"></i><b>'+esc(s?base(p).replace(SCRIPTX,''):base(p))+'</b><em>'+(kl||({binder:'Binder',script:'Screenplay',note:'Note'})[kind])+'</em></button>';
  }).join('')+'</div></div>';
}

// How a shelf behaves, wherever it is drawn (box holds the HTML above and is redrawn freely: the listeners sit on box).
// - It scrolls sideways: trackpad swipes and touch work by themselves; a mouse wheel scrolls it too, and with a mouse you can grab
//   the shelf and drag it along. The end of a drag isn't a click on a cover.
// - Spines open out on hover with a mouse. A touch screen has no hover, so there the first tap opens a spine into its cover and
//   a second tap picks it.
// - select:true (Move to Binder) makes every click a choice, never an action: the chosen cover stays opened out and marked, and
//   onPick is told. The panel's own button does the moving, so a stray click can't move a screenplay.
export function wireShelf(box,onPick,{select=false}={}){
  let touch=false,dragged=false;
  box.addEventListener('pointerdown',e=>{touch=e.pointerType!=='mouse'},true);
  box.addEventListener('click',e=>{
    if(dragged){dragged=false;return}
    const b=e.target.closest('.rc');if(!b)return;
    if(select||(b.closest('.spines')&&touch&&!b.classList.contains('open'))){
      box.querySelectorAll('.rc.open').forEach(x=>{x.classList.remove('open','sel');x.setAttribute('aria-pressed','false')});
      b.classList.add('open');b.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest',inline:'nearest'});   // (no gliding with Reduce motion)
      if(!select)return;
      b.classList.add('sel');b.setAttribute('aria-pressed','true');
    }
    onPick(b.dataset.p,b);
  });
  box.addEventListener('wheel',e=>{
    const s=e.target.closest('.shelf');if(!s||s.scrollWidth<=s.clientWidth||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
    e.preventDefault();s.scrollLeft+=e.deltaY;
  },{passive:false});
  box.addEventListener('pointerdown',e=>{
    const s=e.target.closest('.shelf');if(!s||e.pointerType!=='mouse'||e.button!==0)return;
    const x0=e.clientX,l0=s.scrollLeft;dragged=false;
    const move=ev=>{const dx=ev.clientX-x0;if(Math.abs(dx)>5){dragged=true;s.classList.add('dragging')}if(dragged)s.scrollLeft=l0-dx};
    const up=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',up);s.classList.remove('dragging');setTimeout(()=>{dragged=false},0)};
    document.addEventListener('pointermove',move);document.addEventListener('pointerup',up);
  });
}

// Check every shelf entry still exists on this device: a binder must still have its .binder folder (or the .intext folder of an
// earlier version, which is renamed when it opens), a loose screenplay must still be there. Entries that are gone are removed.
// An entry that can't be checked (for example, access to that folder was revoked) is kept: "can't tell" is not "gone".
// Returns the removed paths.
export async function scanShelf(exists){
  if(!exists)({exists}=await import('@tauri-apps/plugin-fs'));
  const gone=[];
  for(const p of shelf()){
    try{
      const ok=isScriptPath(p)?await exists(p):(await exists(join(p,'.binder')))||(await exists(join(p,'.intext')));
      if(!ok)gone.push(p);
    }catch(e){}
  }
  // Re-read before writing: the app may have added an entry while we were checking
  if(gone.length)for(const k of [RECENT,FOUND])try{localStorage.setItem(k,JSON.stringify(read(k).filter(p=>!gone.includes(p))))}catch(e){}
  return gone;
}
