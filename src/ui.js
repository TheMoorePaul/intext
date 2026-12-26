// Two small shared UI pieces: a context menu and a prompt/confirm dialog. Both reuse elements that already exist in index.html.
const $=id=>document.getElementById(id);

export function hideCtx(){const m=$('ctx');m.hidden=true;m.innerHTML=''}

// items: {label, run, style, disabled, hint} buttons (hint: gray text on the right), {sep:1} dividers, {header:'text'} captions,
// or {label, sub:[...]} which opens a nested list with a Back button (nested lists beat flyout menus on touch screens).
export function showCtx(x,y,items,back){
  const m=$('ctx');m.innerHTML='';
  if(back){const b=document.createElement('button');b.textContent='‹ Back';b.onclick=()=>showCtx(x,y,back);m.appendChild(b)}
  items.forEach(it=>{
    if(it.sep){m.appendChild(document.createElement('hr'));return}
    if(it.header){const d=document.createElement('div');d.className='ch';d.textContent=it.header;m.appendChild(d);return}
    const b=document.createElement('button');
    b.textContent=it.label;
    // a color swatch before the label (a card's colors: style.css, .csw)
    if(it.swatch){const s=document.createElement('span');s.className='csw';s.dataset.color=it.swatch;s.setAttribute('aria-hidden','true');b.prepend(s)}
    // a submenu's › sits at the right edge, lined up with the shortcuts (and still there on a phone, where shortcuts aren't)
    if(it.sub){const a=document.createElement('span');a.className='sa';a.setAttribute('aria-hidden','true');a.textContent='›';b.appendChild(a)}
    if(it.hint){const k=document.createElement('span');k.className='k';k.textContent=it.hint;b.appendChild(k)}   // a shortcut or syntax hint, on the right
    if(it.style)b.setAttribute('style',it.style);
    b.disabled=!!it.disabled;
    b.onclick=()=>{if(it.sub)showCtx(x,y,it.sub,items);else{hideCtx();if(it.run)it.run()}};
    m.appendChild(b);
  });
  m.hidden=false;
  // measure after it is visible, then keep it fully on screen
  const r=m.getBoundingClientRect();
  m.style.left=Math.max(4,Math.min(x,innerWidth-r.width-4))+'px';
  m.style.top=Math.max(4,Math.min(y,innerHeight-r.height-4))+'px';
}

// Dismiss the context menu on any outside press, Escape, scroll or resize.
export function initUi(){
  document.addEventListener('pointerdown',e=>{if(!$('ctx').hidden&&!$('ctx').contains(e.target))hideCtx()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideCtx()});
  // A resize or a scroll would leave the menu floating in the wrong place, so either closes it, except when the phone's keyboard
  // comes or goes. A long press in the editor brings the keyboard back if it was hidden: the page gets shorter (same width) and
  // the editor scrolls to keep the caret in view, which closed the menu the moment it opened. A change of height alone moves
  // the menu back onto the screen instead, and scrolls just after it (the editor following the caret) leave it be.
  let lastW=innerWidth,kbAt=0;
  addEventListener('resize',()=>{
    if(innerWidth!==lastW){lastW=innerWidth;hideCtx();return}
    kbAt=Date.now();
    const m=$('ctx');if(m.hidden)return;
    const r=m.getBoundingClientRect();
    m.style.left=Math.max(4,Math.min(r.left,innerWidth-r.width-4))+'px';
    m.style.top=Math.max(4,Math.min(r.top,innerHeight-r.height-4))+'px';
  });
  addEventListener('scroll',()=>{if(Date.now()-kbAt>800)hideCtx()},true);
}

// Prompt / confirm / pick-one dialog. Resolves to: the typed text (input), true (confirm), the chosen value (choices), or null (cancelled).
// Every question uses the one #ask dialog, so they take turns: a second ask() while one is open waits for it to be answered
// (otherwise it would rewrite the first one's text and buttons, and the first would never get its answer).
let asking=Promise.resolve();
export function ask(o){
  const turn=asking.then(()=>askNow(o));
  asking=turn.catch(()=>{});
  return turn;
}
// hint(value, el): for a typed answer, fills a line under the box as it's typed (New Note shows the file name it'll get there)
// cancel: the cancel button's label, when "Cancel" isn't the right word ("Not Now")
// select: {label, options:[{value,label,note}], value, change(value, box)}: a choice above the typed answer (New Note's Start
// from), with the chosen option's note (if any) under it; with one, the answer is {text, choice}
function askNow({title,message='',input=false,value='',choices=null,ok='OK',danger=false,hint=null,cancel='Cancel',select=null}){
  return new Promise(resolve=>{
    const d=$('ask'),inp=$('askI'),list=$('askL'),okb=$('askOk');
    $('askT').textContent=title;$('askM').textContent=message;$('askM').hidden=!message;
    inp.hidden=!input;inp.value=value;
    const h=$('askH');h.hidden=!(input&&hint);h.textContent='';
    inp.oninput=input&&hint?()=>hint(inp.value,h):null;if(inp.oninput)inp.oninput();
    const sl=$('askSL'),sel=$('askS'),sn=$('askSN');sl.hidden=!select;sel.onchange=null;sn.hidden=true;
    const note=()=>{const o=select&&select.options.find(x=>String(x.value)===sel.value);sn.textContent=o&&o.note||'';sn.hidden=!sn.textContent};
    if(select){
      $('askST').textContent=select.label;
      sel.innerHTML=select.options.map(o=>'<option value="'+String(o.value).replace(/"/g,'&quot;')+'">'+String(o.label).replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</option>').join('');
      sel.value=select.value||'';note();
      sel.onchange=()=>{note();if(select.change)select.change(sel.value,inp);if(inp.oninput)inp.oninput()};
    }
    const answer=()=>select?{text:inp.value,choice:sel.value}:inp.value;
    list.innerHTML='';list.hidden=!choices;
    okb.textContent=ok;okb.classList.toggle('danger',danger);okb.hidden=!!choices;     // with choices, tapping one IS the answer
    const done=v=>{d.hidden=true;document.removeEventListener('keydown',key);resolve(v)};
    // its keys count only while it's showing: it may be waiting its turn behind another panel (dialogs.js)
    const key=e=>{if(d.hidden)return;if(e.key==='Escape')done(null);else if(e.key==='Enter'&&input&&e.target!==sel)done(answer())};
    if(choices)choices.forEach(c=>{const b=document.createElement('button');b.textContent=c.label;b.onclick=()=>done(c.value);list.appendChild(b)});
    okb.onclick=()=>done(input?answer():true);
    $('askX').textContent=cancel;$('askX').onclick=()=>done(null);
    d.onclick=e=>{if(e.target===d)done(null)};
    document.addEventListener('keydown',key);
    d.hidden=false;
    if(input){inp.focus();inp.select()}
  });
}
