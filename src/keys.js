// Keyboard shortcuts: one list of every shortcut InText has, the writer's own changes to it, and the helpers that read,
// match and show them. Keys are written the way CodeMirror writes them ("Mod-Shift-z": Mod is Cmd on a Mac and Ctrl elsewhere),
// so the editor can use them as they are, and the app's own shortcuts (save, open, full screen) are matched against the same list.
// Changes are kept in this device's local storage; a key set to '' means "no shortcut".

export const isMac=typeof navigator!=='undefined'&&/Mac|iPhone|iPad/.test(navigator.platform||navigator.userAgent||'');

// The defaults. `where` says when a shortcut applies, shown in the Keyboard shortcuts dialog.
export const ACTIONS=[
  {id:'save',label:'Save now',def:'Mod-s'},
  {id:'open',label:'Open…',def:'Mod-o'},
  {id:'undo',label:'Undo',def:'Mod-z'},
  {id:'redo',label:'Redo',def:'Mod-Shift-z'},
  {id:'find',label:'Find and replace',def:'Mod-f'},
  {id:'findNext',label:'Find next',def:'Mod-g'},
  {id:'findPrev',label:'Find previous',def:'Mod-Shift-g'},
  {id:'fullscreen',label:'Full screen',def:isMac?'Ctrl-Mod-f':'F11'},
  {id:'focus',label:'Focus mode',def:''},
  {id:'help',label:'Help',def:'F1'},
  {id:'foldScene',label:'Collapse or expand this scene',def:'',where:'screenplays'},
  // Alt+↑ and Alt+↓: the whole screenplay folded to its scene headings, and opened again (in place of the editor's "move line
  // up/down"; in notes, which have no scenes, they still move a line)
  {id:'foldAll',label:'Collapse all scenes',def:'Alt-ArrowUp',where:'screenplays'},
  {id:'unfoldAll',label:'Expand all scenes',def:'Alt-ArrowDown',where:'screenplays'},
  {id:'sizeUp',label:'Larger text',def:'',where:'screenplays'},
  {id:'sizeDown',label:'Smaller text',def:'',where:'screenplays'},
  {id:'nextEl',label:'Next element type',def:'Tab',where:'screenplays'},
  {id:'prevEl',label:'Previous element type',def:'Shift-Tab',where:'screenplays'},
  {id:'para',label:'New paragraph (with a blank line)',def:'Enter',where:'screenplays'},
  {id:'lineBreak',label:'Line break',def:'Shift-Enter',where:'screenplays'},
  // Getting around, like a browser: back and forward through the screens you've had open, reload the one you're on, and the
  // Shelf in the infobar. Desktop and web only (main.js navKeys). Reload and On Your Shelf had Alt+↑ and Alt+↓ until 0.41, which
  // now fold and unfold the scenes; they have no keys of their own unless you give them some (Settings › Shortcuts).
  // On a Mac, Back and Forward are ⌘[ and ⌘] (as in Safari, Finder and Xcode): Option+←/→ moves the cursor a word at a time there.
  {id:'navBack',label:'Back (the previous screen)',def:'Alt-ArrowLeft',mac:'Mod-['},
  {id:'navFwd',label:'Forward (the next screen)',def:'Alt-ArrowRight',mac:'Mod-]'},
  {id:'reloadDoc',label:'Reload this document and the Binder’s files from disk',def:''},
  {id:'showShelf',label:'On Your Shelf (in the infobar)',def:''},
];

const STORE='fountain:keys';
let custom={};
try{custom=JSON.parse(localStorage.getItem(STORE)||'{}')||{}}catch(e){custom={}}
const listeners=[];
function save(){try{localStorage.setItem(STORE,JSON.stringify(custom))}catch(e){}listeners.forEach(f=>f())}

// An action's default: its Mac one on a Mac, if it has one
export const defKey=a=>isMac&&a.mac?a.mac:a.def;
export function getKey(id){if(id in custom)return custom[id];const a=ACTIONS.find(x=>x.id===id);return a?defKey(a):''}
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
export function fromEvent(e){
  if(/^(Shift|Control|Alt|Meta|OS|CapsLock|Dead)$/.test(e.key))return null;
  let k=keyName(e);
  if(e.shiftKey&&k.length===1&&e.code&&/^Key[A-Z]$/.test(e.code))k=e.code.slice(3).toLowerCase();
  const m=[];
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
