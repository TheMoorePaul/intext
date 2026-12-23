// Keyboard shortcuts: one list of every shortcut InText has, the writer's own changes to it, and the helpers that read,
// match and show them. Keys are written the way CodeMirror writes them ("Mod-Shift-z": Mod is Cmd on a Mac and Ctrl elsewhere),
// so the editor can use them as they are, and the app's own shortcuts (save, open, full screen) are matched against the same list.
// Changes are kept in this device's local storage; a key set to '' means "no shortcut".

export const isMac=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');
// The desktop and phone apps (Tauri), not a browser tab: a browser keeps some keys for itself (Ctrl/⌘+N opens a new window
// before the page ever sees it), so those defaults are only given in the apps
const inApp=typeof window!=='undefined'&&'__TAURI_INTERNALS__' in window;

// The defaults. `where` says when a shortcut applies, shown in the Keyboard shortcuts dialog.
export const ACTIONS=[
  // Labels are in Title Case: they're the rows of Settings › Shortcuts, and every row in Settings is.
  {id:'save',label:'Save Now',def:'Mod-s'},
  {id:'open',label:'Open…',def:'Mod-o'},
  // New Screenplay: ⌘N / Ctrl+N in the apps; no key by default in the web app (see inApp), where one can still be set
  {id:'newScript',label:'New Screenplay',def:inApp?'Mod-n':''},
  // Add Comment: the shortcut Word and Google Docs use for a comment (Ctrl+Alt+M, ⌘⌥M on a Mac); signed with the profile's initials
  {id:'addComment',label:'Add Comment',def:'Mod-Alt-m'},
  {id:'undo',label:'Undo',def:'Mod-z'},
  {id:'redo',label:'Redo',def:'Mod-Shift-z'},
  {id:'find',label:'Find and Replace',def:'Mod-f'},
  {id:'findNext',label:'Find Next',def:'Mod-g'},
  {id:'findPrev',label:'Find Previous',def:'Mod-Shift-g'},
  {id:'fullscreen',label:'Full Screen',def:isMac?'Ctrl-Mod-f':'F11'},
  {id:'focus',label:'Focus Mode',def:''},
  {id:'help',label:'Help',def:'F1'},
  {id:'foldScene',label:'Collapse or Expand This Scene',def:'',where:'screenplays'},
  // Alt+↑ and Alt+↓: the whole screenplay folded to its scene headings, and opened again (in place of the editor's "move line
  // up/down"; in notes, which have no scenes, they still move a line)
  {id:'foldAll',label:'Collapse All Scenes',def:'Alt-ArrowUp',where:'screenplays'},
  {id:'unfoldAll',label:'Expand All Scenes',def:'Alt-ArrowDown',where:'screenplays'},
  {id:'sizeUp',label:'Larger Text',def:'',where:'screenplays'},
  {id:'sizeDown',label:'Smaller Text',def:'',where:'screenplays'},
  {id:'nextEl',label:'Next Element Type',def:'Tab',where:'screenplays'},
  {id:'prevEl',label:'Previous Element Type',def:'Shift-Tab',where:'screenplays'},
  {id:'para',label:'New Paragraph (With a Blank Line)',def:'Enter',where:'screenplays'},
  {id:'lineBreak',label:'Line Break',def:'Shift-Enter',where:'screenplays'},
  // Getting around, like a browser: back and forward through the screens you've had open, reload the one you're on, and the
  // Shelf in the Infodrawer. Desktop and web only (main.js navKeys). Reload and On Your Shelf had Alt+↑ and Alt+↓ until 0.40.2, which
  // now fold and unfold the scenes; they have no keys of their own unless you give them some (Settings › Shortcuts).
  // On a Mac, Back and Forward are ⌘[ and ⌘] (as in Safari, Finder and Xcode): Option+←/→ moves the cursor a word at a time there.
  {id:'navBack',label:'Back (The Previous Screen)',def:'Alt-ArrowLeft',mac:'Mod-['},
  {id:'navFwd',label:'Forward (The Next Screen)',def:'Alt-ArrowRight',mac:'Mod-]'},
  {id:'reloadDoc',label:'Reload This Document and the Binder’s Files from Disk',def:''},
  {id:'showShelf',label:'On Your Shelf (In the Infodrawer)',def:''},
];

const STORE='fountain:keys';
let custom={};
try{custom=JSON.parse(localStorage.getItem(STORE)||'{}')||{}}catch(e){custom={}}
// Before 0.44 a Mac shortcut with Option was kept as the symbol the key typed (⌥K is "˚", so "Mod-Alt-˚"); shortcuts are now
// read by the key's place (fromEventOn), so one kept that way would never match. Once, those are turned back into the letter,
// by the standard US Mac layout (the one most Macs use; a key it doesn't know is left as it is, to set again in Shortcuts).
const OPT={'å':'a','∫':'b','ç':'c','∂':'d','´':'e','ƒ':'f','©':'g','˙':'h','ˆ':'i','∆':'j','˚':'k','¬':'l','µ':'m','˜':'n','ø':'o','π':'p','œ':'q','®':'r','ß':'s','†':'t','¨':'u','√':'v','∑':'w','≈':'x','¥':'y','Ω':'z'};
export function optionLetters(k){
  if(typeof k!=='string'||!/(^|-)Alt-/.test(k))return k;
  const i=k.lastIndexOf('-'),ch=k.slice(i+1);
  return ch.length===1&&OPT[ch]?k.slice(0,i+1)+OPT[ch]:k;
}
if(isMac){let changed=false;for(const id in custom){const v=optionLetters(custom[id]);if(v!==custom[id]){custom[id]=v;changed=true}}
  if(changed)try{localStorage.setItem(STORE,JSON.stringify(custom))}catch(e){}}
const listeners=[];
function save(){try{localStorage.setItem(STORE,JSON.stringify(custom))}catch(e){}listeners.forEach(f=>f())}

// An action's default: its Mac one on a Mac, if it has one
export const defKey=a=>isMac&&a.mac?a.mac:a.def;
// A shortcut not set by hand has its default, unless the writer has given that key to something else: theirs keeps it, and this
// one has none (so a new default, like Add Comment's Ctrl+Alt+M, never silently takes a key someone already chose).
export function getKey(id){
  if(id in custom)return custom[id];
  const a=ACTIONS.find(x=>x.id===id);if(!a)return '';
  const d=defKey(a);if(!d)return '';
  for(const o in custom)if(o!==id&&same(custom[o],d))return '';
  return d;
}
export function isCustom(id){return id in custom}
export function onKeysChange(f){listeners.push(f)}
// Set a shortcut. Any other action that had the same keys loses them (one key, one action); returns that action's id, if any.
export function setKey(id,k){
  let taken=null;
  if(k)for(const a of ACTIONS)if(a.id!==id&&same(getKey(a.id),k)){taken=a.id;custom[a.id]=''}
  const def=defKey(ACTIONS.find(x=>x.id===id));
  if(k===def)delete custom[id];else custom[id]=k;
  save();return taken;
}
// Actions that share a key, as [id, id, key] (a shortcut set before a new default arrived can land on the same keys; setKey
// keeps that from happening from then on). Settings › Shortcuts marks them, so the writer can choose.
export function clashes(){
  const out=[];
  ACTIONS.forEach((a,i)=>{const k=getKey(a.id);if(!k)return;for(const b of ACTIONS.slice(i+1))if(same(k,getKey(b.id)))out.push([a.id,b.id,k])});
  return out;
}
export function resetKey(id){delete custom[id];save()}
export function resetAll(){custom={};save()}

// "Shift-Mod-Z" and "Mod-Shift-z" are the same keys
function parts(k){
  const p=k.split(/-(?!$)/),key=p.pop(),m=new Set(p.map(x=>x==='Cmd'?'Meta':x==='Control'?'Ctrl':x));
  if(m.has('Mod')){m.delete('Mod');m.add(isMac?'Meta':'Ctrl')}
  return {key:key.length===1?key.toLowerCase():key,mods:[...m].sort().join('+')};
}
export function same(a,b){if(!a||!b)return false;const x=parts(a),y=parts(b);return x.key===y.key&&x.mods===y.mods}

// The key name of a keyboard event, as CodeMirror names keys
function keyName(e){
  if(e.key===' ')return 'Space';
  if(e.key.length===1)return e.key.toLowerCase();
  return e.key;
}
// The shortcut a keyboard event makes, or null for a lone modifier key. Shift+a letter records as "Shift-a", not "A".
// On a Mac, Option changes the letter a key types (⌥M is µ), so a shortcut with Option is read by the key's place instead
// (⌘⌥M is Mod-Alt-m). Not elsewhere: there Ctrl+Alt is AltGr on many keyboards, and AltGr+M has to keep typing µ (German).
export function fromEvent(e){return fromEventOn(e,isMac)}
export function fromEventOn(e,mac){
  const byPlace=mac&&e.altKey&&/^Key[A-Z]$/.test(e.code||'');   // (⌥N and ⌥E are "Dead" keys on a Mac: still read by place)
  if(!byPlace&&/^(Shift|Control|Alt|Meta|OS|CapsLock|Dead)$/.test(e.key))return null;
  let k=byPlace?e.code.slice(3).toLowerCase():keyName(e);
  if(e.shiftKey&&k.length===1&&e.code&&/^Key[A-Z]$/.test(e.code))k=e.code.slice(3).toLowerCase();
  const isMac=mac,m=[];
  if(isMac?e.metaKey:e.ctrlKey)m.push('Mod');
  if(isMac&&e.ctrlKey)m.push('Ctrl');
  if(!isMac&&e.metaKey)m.push('Meta');
  if(e.altKey)m.push('Alt');
  if(e.shiftKey)m.push('Shift');
  return m.concat(k).join('-');
}
// Does this keyboard event press the shortcut of action `id`?
export function matches(e,id){const k=getKey(id),f=fromEvent(e);return !!(k&&f&&same(k,f))}

// For people: "Ctrl+Shift+Z" on Windows and Linux, "⇧⌘Z" on a Mac
const NAMES={ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',Escape:'Esc',Space:'Space',Enter:isMac?'↩':'Enter',Backspace:isMac?'⌫':'Backspace',Delete:isMac?'⌦':'Delete',Tab:isMac?'⇥':'Tab'};
export function display(k){
  if(!k)return '';
  const {key,mods}=parts(k),m=mods?mods.split('+'):[],name=NAMES[key]||(key.length===1?key.toUpperCase():key);
  if(isMac){const sym={Ctrl:'⌃',Alt:'⌥',Shift:'⇧',Meta:'⌘'};return ['Ctrl','Alt','Shift','Meta'].filter(x=>m.includes(x)).map(x=>sym[x]).join('')+name}
  return ['Ctrl','Meta','Alt','Shift'].filter(x=>m.includes(x)).map(x=>x==='Meta'?'Win':x).concat(name).join('+');
}
