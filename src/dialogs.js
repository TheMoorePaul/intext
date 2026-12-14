// One panel at a time.
// Panels and dialogs (every .modal) can be opened by things that happen on their own: a title page that needs fixing as a
// screenplay opens, the Old Drafts offer, an update. When one opens while another is showing, it waits, hidden, and opens when
// the showing one closes, in the order they came; nothing piles up on top of something the writer is reading.
// The exception is what the writer opens from inside the showing panel (a "Remove this font?" in the Fonts panel): that goes
// on top as before, or the panel would be stuck waiting for its own question. "From inside" = the last click or key press was in
// the showing panel, a moment ago.
// This watches each panel's hidden attribute, so every way of opening one is covered, and it must start before a11y.js:
// observers run in the order they were made, so a panel held back here is never seen as open there (no focus moved into it).
const RECENT=10000;                                        // ms: long enough for a panel's own question after a file read
export function initDialogQueue(){
  // shown: the panels let through (showing now); waiting: the ones held back, oldest first
  const modals=[...document.querySelectorAll('.modal')],waiting=[],shown=new Set();
  let last={t:0,modal:null},releasing=null;
  const note=e=>{const m=e.target&&e.target.closest&&e.target.closest('.modal');last={t:Date.now(),modal:m&&!m.hidden?m:null}};
  document.addEventListener('pointerdown',note,true);document.addEventListener('keydown',note,true);
  const others=m=>[...shown].filter(x=>x!==m&&!x.hidden);
  // Panels opened in the same moment are seen in page order: the first is let through, the rest wait behind it
  for(const m of modals)new MutationObserver(()=>{
    if(!m.hidden){
      if(m===releasing||shown.has(m)){shown.add(m);return}  // its turn (we just showed it), or already showing
      const open=others(m);
      const fromInside=last.modal&&open.includes(last.modal)&&Date.now()-last.t<RECENT;
      if(open.length&&!fromInside){m.hidden=true;if(!waiting.includes(m))waiting.push(m);return}
      shown.add(m);return;
    }
    // a panel closed (or was just held back): when none is showing, the next waiting one opens
    // (after the event that closed it is over: the Escape that closed one panel mustn't also answer the next)
    shown.delete(m);if(m===releasing)releasing=null;
    if(!others(null).length&&waiting.length)setTimeout(()=>{
      if(others(null).length||!waiting.length)return;          // something else opened meanwhile: wait for it too
      const next=waiting.shift();releasing=next;shown.add(next);next.hidden=false;
      queueMicrotask(()=>{if(releasing===next)releasing=null});
    },0);
  }).observe(m,{attributes:true,attributeFilter:['hidden']});
}
