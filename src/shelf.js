// "On Your Shelf": the binders and loose screenplays opened recently, newest first. Kept in localStorage.
// This module is tiny and imports nothing at start-up, because boot.js uses it to draw the splash screen before the rest of the
// app has loaded.
export const RECENT='fountain:recent';
export const FOUND='fountain:found';      // binders found by the launch-time search (find_binders in src-tauri/src/lib.rs)
const SCRIPTX=/\.(fountain|md|markdown|txt)$/i;
export const isScriptPath=p=>SCRIPTX.test(p);
const base=p=>String(p).split(/[\\/]/).pop();
const join=(d,n)=>{const sep=d.includes('\\')&&!d.includes('/')?'\\':'/';return d.replace(/[\\/]+$/,'')+sep+n};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'[]')}catch(e){return []}};
// Everything on the shelf: what was opened recently (newest first), then the other binders found on this computer (by name)
export function shelf(){const r=read(RECENT);return r.concat(read(FOUND).filter(p=>!r.includes(p)))}
export function setFound(list){
  const sorted=[...new Set(list)].sort((a,b)=>base(a).localeCompare(base(b),undefined,{sensitivity:'base'}));
  try{localStorage.setItem(FOUND,JSON.stringify(sorted))}catch(e){}
}

// The Shelf as HTML: a row of covers standing side by side on a grey shelf, scrolled sideways when they don't all fit.
// Binders look like binders (a coloured spine with rings), loose screenplays like a script with brass brads, notes like a page
// with a folded corner. The full path is the tooltip. With more than five things on the Shelf they stand spine-out instead (the
// name running up the spine, as on a real shelf), and a spine opens out into its cover when pointed at or tapped.
export const SPINES_FROM=5;         // more than this many: spines
export function shelfHtml(list){
  // An empty shelf still shows itself, with a nudge, so the splash screen doesn't look broken on a first launch
  if(!list.length)return '<h3>On Your Shelf</h3><div class="shelf empty"><p class="dusty">Looking a little dusty...<br>Start writing to add some Binders to your Shelf!</p></div>';
  return '<h3>On Your Shelf</h3><div class="shelf'+(list.length>SPINES_FROM?' spines':'')+'"><div class="row">'+list.map(p=>{
    const s=isScriptPath(p),kind=s?(/\.fountain$/i.test(p)?'script':'note'):'binder';
    return '<button class="rc '+kind+(s?' loose':'')+'" data-p="'+esc(p)+'" title="'+esc(p)+'"><i class="spine"></i><b>'+esc(s?base(p).replace(SCRIPTX,''):base(p))+'</b><em>'+({binder:'Binder',script:'Screenplay',note:'Note'})[kind]+'</em></button>';
  }).join('')+'</div></div>';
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
