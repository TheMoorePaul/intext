// File access. Inside the Tauri app (desktop, Android) these use the operating system's own dialogs and write real files.
// In a browser (the web app, see webfs.js) the same functions work on the browser's private storage, or on a folder the writer
// chose in Chrome or Edge, so Binders, the Shelf, backups, pictures and fonts all work there too.
// isNative() means "InText has files to work with". isTauri() means "this is the installed app", for what only it can do (its
// own window, the updater, the system Trash, email attachments).
// A browser without private storage (or with "simple" mode set) falls back to one screenplay kept in localStorage, with
// <input type=file> and downloads; main.js handles that case.
//
// The Tauri plugins and webfs.js are imported lazily, so each version only loads its own.

// Tauri injects this global into its webview; it is absent in a normal browser tab.
export const isTauri=()=>typeof window!=='undefined'&&'__TAURI_INTERNALS__' in window;
const simple=()=>{try{return localStorage.getItem('intext:simple')==='1'}catch(e){return false}};
// the server version (docs/SERVER.md) marks its page; its files are on the server, so the browser's storage isn't needed
const onServer=()=>typeof document!=='undefined'&&!!document.querySelector('meta[name="intext-server"]');
const web=()=>!isTauri()&&(onServer()||(typeof navigator!=='undefined'&&!!(navigator.storage&&navigator.storage.getDirectory)&&!simple()));
export const isWeb=web;
export const isNative=()=>isTauri()||web();
const W=()=>import('./webfs.js');

export const baseName=p=>String(p).split(/[\\/]/).pop();

// Android: the phone's shared storage (what a file manager calls "Internal storage"), where Binders live so other apps (a sync app,
// a file manager) can see them. Reading and writing there needs "All files access", which the app asks for on first launch
// (see scripts/android-patch.mjs). The system folder picker returns content:// addresses the file functions can't use as paths,
// so on Android choosing a folder goes through InText's own folder browser instead (main.js sets it with setFolderBrowser).
export const isAndroid=()=>isTauri()&&typeof navigator!=='undefined'&&/Android/.test(navigator.userAgent||'');   // the app, not a browser on a phone
export const ANDROID_STORAGE='/storage/emulated/0';
let folderBrowser=null;
import {TREE_FILES,TREE_DIRS,TREE_SKIP,treeBudget,tooBig} from './limits.js';
export const setFolderBrowser=fn=>{folderBrowser=fn};

// Ask for a file and return {file, path}. Wrapping the bytes in a File lets the existing importer (which expects a
// browser File) handle native and browser files through the same code. No type filter: any file stays selectable.
// filters (optional): [{name,extensions}] so the dialog shows only those kinds of file, e.g. fonts.
// limit (optional): {max, what}: a bigger file is refused (tooBig) before any of it is read, so a 2 GB video picked by mistake
// can't freeze InText reading it into memory.
export async function pickFile(filters,limit){
  if(!isTauri()){
    const r=await pickWebFile(filters);
    if(r&&limit&&r.file.size>limit.max)throw tooBig(r.file.name,r.file.size,limit.max,limit.what);   // (a browser File isn't read yet)
    return r;
  }
  const {open}=await import('@tauri-apps/plugin-dialog');
  const {readFile,stat}=await import('@tauri-apps/plugin-fs');
  const path=await open(Object.assign({multiple:false,directory:false},filters?{filters}:{}));
  if(!path)return null;                              // dialog cancelled
  if(limit){const n=(await stat(path)).size;if(n>limit.max)throw tooBig(baseName(path),n,limit.max,limit.what)}
  return {file:new File([await readFile(path)],baseName(path)),path};
}

// Ask where to save and write data (text or bytes). Returns the chosen path, or null if cancelled.
export async function saveAs({name,label,ext},data){
  if(!isTauri())return download(name,data);
  const {save}=await import('@tauri-apps/plugin-dialog');
  const {writeFile,writeTextFile}=await import('@tauri-apps/plugin-fs');
  const path=await save({defaultPath:name,filters:[{name:label,extensions:[ext]}]});
  if(!path)return null;
  if(typeof data==='string')await writeTextFile(path,data);else await writeFile(path,data);
  return path;
}

// Ask where a file should go, without writing it yet (the PDF dialog's "Change…"). Returns the path, or null.
export async function pickSavePath({name,label,ext}){
  if(!isTauri())return null;                              // a browser can't be told where to save ahead of time
  const {save}=await import('@tauri-apps/plugin-dialog');
  return (await save({defaultPath:name,filters:[{name:label,extensions:[ext]}]}))||null;
}

// The web app: the browser's own file chooser. It gives the file, not where it lives, so path is null and callers copy it in.
function pickWebFile(filters){
  return new Promise(done=>{
    const i=document.createElement('input');i.type='file';
    if(filters)i.accept=filters.flatMap(f=>f.extensions.map(x=>'.'+x)).join(',');
    i.onchange=()=>done(i.files&&i.files[0]?{file:i.files[0],path:null}:null);
    i.addEventListener('cancel',()=>done(null));
    i.click();
  });
}
// The web app: save by downloading. Returns the file name, which is all a browser can say about where it went.
function download(name,data){
  const a=document.createElement('a'),u=URL.createObjectURL(new Blob([data]));
  a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  return name;
}

// Overwrite a file we already know the path of (plain Save)
// Saving never leaves a half-written file. The text is written to a hidden ".Name.fountain.saving" next to the real file, which
// then takes the real file's place in one step (a rename). If the app or the computer stops mid-write (a crash, a dead battery, a
// full disk), the old file is still whole. If the swap itself fails, the ".saving" file is left where it is: it holds the newest
// text, and the next save reuses it. (Every InText file goes through here: screenplays, notes, and the files in .binder.)
export async function writeText(path,text){
  if(!isTauri())return (await W()).writeText(path,text);
  const {writeTextFile,rename}=await import('@tauri-apps/plugin-fs');
  const cut=Math.max(path.lastIndexOf('/'),path.lastIndexOf('\\'))+1;
  const tmp=path.slice(0,cut)+'.'+path.slice(cut)+'.saving';
  await writeTextFile(tmp,text);
  await rename(tmp,path);
}

// ---- Binder (folder) access ----------------------------------------------------------------------------------
// A binder is just a folder: scripts are the .fountain files inside it (in any sub-folders), and InText's own files go in its .binder folder.

// Join a folder and a file name using whichever separator the folder path already uses (Windows or not).
export function join(dir,name){
  const sep=dir.includes('\\')&&!dir.includes('/')?'\\':'/';
  return dir.replace(/[\\/]+$/,'')+sep+name;
}

// Pick a folder. recursive:true grants access to everything inside it; the persisted-scope plugin (see lib.rs) remembers
// that grant, so a recent binder can be reopened after a restart without asking again.
export async function pickFolder(){
  if(!isTauri())return folderBrowser?folderBrowser():null;     // the web app's folder chooser (main.js browseFolder)
  if(isAndroid()&&folderBrowser)return folderBrowser();
  const {open}=await import('@tauri-apps/plugin-dialog');
  const p=await open({directory:true,multiple:false,recursive:true});
  return p||null;
}

// The file functions. Installed apps: Tauri's file plugin. A browser (or the InText server): the same call goes to webfs.js, which
// passes it on to serverfs.js on the server. Both are imported only when first used, so the start page isn't held up.
export async function readText(path){
  if(!isTauri())return (await W()).readText(path);
  const {readTextFile}=await import('@tauri-apps/plugin-fs');
  return readTextFile(path);
}
export async function exists(path){
  if(!isTauri())return (await W()).exists(path);
  const {exists}=await import('@tauri-apps/plugin-fs');
  return exists(path);
}
export async function ensureDir(path){
  if(!isTauri())return (await W()).ensureDir(path);
  const {mkdir,exists}=await import('@tauri-apps/plugin-fs');
  if(!(await exists(path)))await mkdir(path,{recursive:true});
}
// Renaming never replaces another file. A plain rename on disk quietly overwrites whatever already has the new name, so every
// caller once had to check first; one forgotten check would have lost a file for good (not to the Trash). Now the check lives
// here, for all three kinds of storage (this file, webfs.js, server.mjs). A rename that only changes capitals ("draft" to
// "Draft") goes through a temporary name: on macOS and Windows the new name "exists" (it's the same file).
export function caseOnly(from,to){return from!==to&&from.toLowerCase()===to.toLowerCase()}
export function takenError(to){return new Error('“'+to.slice(Math.max(to.lastIndexOf('/'),to.lastIndexOf('\\'))+1)+'” already exists there')}
export async function renameFile(from,to){
  if(!isTauri())return (await W()).renameFile(from,to);
  if(from===to)return;
  const {rename,exists:has}=await import('@tauri-apps/plugin-fs');
  // (once the file is at the temporary name, the new name is free on a Mac or Windows disk; on Linux, where "Draft" and "draft"
  // can be two files, it may still be taken, and then the file goes back)
  if(caseOnly(from,to)){const tmp=from+'.renaming';await rename(from,tmp);if(await has(to)){await rename(tmp,from);throw takenError(to)}await rename(tmp,to);return}
  if(await has(to))throw takenError(to);
  await rename(from,to);
}

// ---- Tree, files and config (Binder file manager, dictionaries, fonts) ----------------------------------------

// Every folder, .fountain script and .md / .txt note under root, folders first. Names starting with "." (.binder and friends) never show.
// At most TREE_FILES files and TREE_DIRS folders (limits.js): past either it stops, and the list it returns has over: true, so
// opening a home folder by mistake is caught instead of reading it all. TREE_SKIP folders aren't looked into.
export async function readTree(root,rel='',budget){
  if(!isTauri())return (await W()).readTree(root,rel);
  const top=!budget;budget=budget||treeBudget();
  const {readDir}=await import('@tauri-apps/plugin-fs');
  const out=[];
  for(const e of await readDir(rel?rel.split('/').reduce(join,root):root)){
    if(budget.over)break;
    if(e.name.startsWith('.'))continue;
    const r=rel?rel+'/'+e.name:e.name;
    if(e.isDirectory){
      if(TREE_SKIP.has(e.name))continue;
      if(++budget.dirs>TREE_DIRS){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:true,children:r.split('/').length>8?[]:await readTree(root,r,budget)});   // depth limit guards against symlink loops
    }
    else if(e.isFile&&/\.(fountain|md|markdown|txt)$/i.test(e.name)){
      if(++budget.files>TREE_FILES){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:false});
    }
  }
  out.sort((a,b)=>(b.dir-a.dir)||a.name.localeCompare(b.name));
  if(top&&budget.over)out.over=true;
  return out;
}
// InText never deletes a file for good: everything it removes goes to the Trash (macOS, Linux) or the Recycle Bin (Windows), where
// it can be restored. move_to_trash (src-tauri/src/lib.rs) does it, and only for paths inside a binder or InText's own folders.
// If the system can't take it, the error is passed on and the file stays where it is: there is no permanent fallback.
export async function removePath(path){
  if(!isTauri())return (await W()).toTrash(path);           // InText's own Trash: a browser has no access to the system's
  const {invoke}=await import('@tauri-apps/api/core');
  await invoke('move_to_trash',{path});
}
// Move or Copy to Binder › Move, for a loose file outside InText's folders: after its copy is in a Binder, the original goes to
// the system Trash as well (lib.rs trash_moved_loose, which checks that you opened it yourself and that the copy is there).
// Throws where it can't (phones, the web app: their loose files are in InText's own folders anyway).
export async function trashMovedLoose(path,copy){
  if(!isTauri())throw new Error('InText only moves its own files to the Trash.');
  const {invoke}=await import('@tauri-apps/api/core');
  await invoke('trash_moved_loose',{path,copy});
}
// A Binder's Trash, for Binder Settings: what InText has removed from inside that Binder. {supported, count, items?}: on a Mac the
// Finder's Trash can't be read item by item (supported false); in the browser or on a server it's InText's own Trash (items
// listed, so they can be restored too). emptyBinderTrash deletes them for good: the one permanent deletion in InText, and only
// after the writer confirms it (main.js emptyTrash). See lib.rs binder_trash / empty_binder_trash.
const inside=(p,b)=>typeof p==='string'&&p.indexOf(b.replace(/[\/\\]+$/,'')+'/')===0;
export async function binderTrash(binder){
  if(!isTauri()){const items=(await (await W()).trashList()).filter(t=>inside(t.from,binder));return {supported:true,count:items.length,items}}
  const {invoke}=await import('@tauri-apps/api/core');
  const r=await invoke('binder_trash',{binder});return {supported:!!r[0],count:r[1]||0};
}
export async function emptyBinderTrash(binder){
  if(!isTauri()){const w=await W(),{items}=await binderTrash(binder);for(const t of items)await w.purgeTrash(t);return items.length}
  const {invoke}=await import('@tauri-apps/api/core');
  return invoke('empty_binder_trash',{binder});
}
// What the system calls it, for messages
export const trashName=typeof window!=='undefined'&&!('__TAURI_INTERNALS__' in window)?'InText Trash':typeof navigator!=='undefined'&&/Win/.test(navigator.platform||navigator.userAgent||'')?'Recycle Bin':'Trash';
export async function copyFile(from,to){
  if(!isTauri())return (await W()).copyFile(from,to);
  const {copyFile}=await import('@tauri-apps/plugin-fs');
  await copyFile(from,to);
}
export async function readBytes(path){
  if(!isTauri())return (await W()).readBytes(path);
  const {readFile}=await import('@tauri-apps/plugin-fs');
  return readFile(path);
}
export async function writeBytes(path,bytes){
  if(!isTauri())return (await W()).writeBytes(path,bytes);
  const {writeFile}=await import('@tauri-apps/plugin-fs');
  await writeFile(path,bytes);
}
// The app's own configuration folder (per user, per OS). The Central Dictionary lives here.
export async function appConfigPath(){
  if(!isTauri())return (await W()).WEB_ROOT+'/.config';
  const {appConfigDir}=await import('@tauri-apps/api/path');
  return appConfigDir();
}
// ---- The window itself (custom title bar, full screen) ----
// The app window, from Tauri's window API (loaded only in the desktop app)
export async function appWindow(){
  const {getCurrentWindow}=await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

// The user's Documents folder (new loose screenplays go in Documents/InText)
export async function documentPath(){
  if(!isTauri())return (await W()).WEB_ROOT+'/Documents';
  if(isAndroid())return ANDROID_STORAGE+'/Documents';         // the shared Documents folder, not the app's private one
  const {documentDir}=await import('@tauri-apps/api/path');
  return documentDir();
}
// 'dir', 'file' or null (nothing there). Used by the .binder check to spot a file where a folder should be, and the reverse.
export async function pathKind(path){
  if(!isTauri())return (await W()).pathKind(path);
  const {exists,stat}=await import('@tauri-apps/plugin-fs');
  if(!(await exists(path)))return null;
  const s=await stat(path);
  return s.isDirectory?'dir':s.isFile?'file':null;
}
// When a file last changed, in ms since 1970 (0 if it can't be told). Opening a Binder uses it to tell the newest screenplay.
export async function fileTime(path){
  if(!isTauri())return (await W()).fileTime(path);
  try{const {stat}=await import('@tauri-apps/plugin-fs');const s=await stat(path);return s.mtime?new Date(s.mtime).getTime():0}catch(e){return 0}
}
// A file's size in bytes (-1 if it can't be told: then nothing is refused for its size)
export async function fileSize(path){
  if(!isTauri())return (await W()).fileSize(path);
  try{const {stat}=await import('@tauri-apps/plugin-fs');return (await stat(path)).size}catch(e){return -1}
}
// Names directly inside a folder (files and folders, hidden ones included)
export async function listDir(path){
  if(!isTauri())return (await W()).listDir(path);
  const {readDir}=await import('@tauri-apps/plugin-fs');
  return (await readDir(path)).map(e=>({name:e.name,dir:!!e.isDirectory}));
}
export async function readJson(path,fallback){
  if(!(await exists(path)))return fallback;
  try{return JSON.parse(await readText(path))}catch(e){return fallback}
}
export const writeJson=(path,obj)=>writeText(path,JSON.stringify(obj,null,2));
