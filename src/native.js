// Native file access. Inside the Tauri app these use the operating system's own open/save dialogs and write real files.
// In a plain browser isNative() is false and main.js falls back to <input type=file> and downloads, so one UI works everywhere.
//
// The Tauri plugins are imported lazily (only when actually native) so the browser build never loads or calls them.

// Tauri injects this global into its webview; it is absent in a normal browser tab.
export const isNative=()=>typeof window!=='undefined'&&'__TAURI_INTERNALS__' in window;

export const baseName=p=>String(p).split(/[\\/]/).pop();

// Android: the phone's shared storage (what a file manager calls "Internal storage"), where Binders live so other apps (a sync app,
// a file manager) can see them. Reading and writing there needs "All files access", which the app asks for on first launch
// (see scripts/android-patch.mjs). The system folder picker returns content:// addresses the file functions can't use as paths,
// so on Android choosing a folder goes through InText's own folder browser instead (main.js sets it with setFolderBrowser).
export const isAndroid=()=>typeof navigator!=='undefined'&&/Android/.test(navigator.userAgent||'');
export const ANDROID_STORAGE='/storage/emulated/0';
let folderBrowser=null;
export const setFolderBrowser=fn=>{folderBrowser=fn};

// Ask for a file and return {file, path}. Wrapping the bytes in a File lets the existing importer (which expects a
// browser File) handle native and browser files through the same code. No type filter: any file stays selectable.
// filters (optional): [{name,extensions}] so the dialog shows only those kinds of file, e.g. fonts.
export async function pickFile(filters){
  const {open}=await import('@tauri-apps/plugin-dialog');
  const {readFile}=await import('@tauri-apps/plugin-fs');
  const path=await open(Object.assign({multiple:false,directory:false},filters?{filters}:{}));
  if(!path)return null;                              // dialog cancelled
  return {file:new File([await readFile(path)],baseName(path)),path};
}

// Ask where to save and write data (text or bytes). Returns the chosen path, or null if cancelled.
export async function saveAs({name,label,ext},data){
  const {save}=await import('@tauri-apps/plugin-dialog');
  const {writeFile,writeTextFile}=await import('@tauri-apps/plugin-fs');
  const path=await save({defaultPath:name,filters:[{name:label,extensions:[ext]}]});
  if(!path)return null;
  if(typeof data==='string')await writeTextFile(path,data);else await writeFile(path,data);
  return path;
}

// Ask where a file should go, without writing it yet (the PDF dialog's "Change…"). Returns the path, or null.
export async function pickSavePath({name,label,ext}){
  const {save}=await import('@tauri-apps/plugin-dialog');
  return (await save({defaultPath:name,filters:[{name:label,extensions:[ext]}]}))||null;
}

// Overwrite a file we already know the path of (plain Save)
// Saving never leaves a half-written file. The text is written to a hidden ".Name.fountain.saving" next to the real file, which
// then takes the real file's place in one step (a rename). If the app or the computer stops mid-write (a crash, a dead battery, a
// full disk), the old file is still whole. If the swap itself fails, the ".saving" file is left where it is: it holds the newest
// text, and the next save reuses it. (Every InText file goes through here: screenplays, notes, and the files in .binder.)
export async function writeText(path,text){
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
  if(isAndroid()&&folderBrowser)return folderBrowser();
  const {open}=await import('@tauri-apps/plugin-dialog');
  const p=await open({directory:true,multiple:false,recursive:true});
  return p||null;
}

export async function readText(path){
  const {readTextFile}=await import('@tauri-apps/plugin-fs');
  return readTextFile(path);
}
export async function exists(path){
  const {exists}=await import('@tauri-apps/plugin-fs');
  return exists(path);
}
export async function ensureDir(path){
  const {mkdir,exists}=await import('@tauri-apps/plugin-fs');
  if(!(await exists(path)))await mkdir(path,{recursive:true});
}
export async function renameFile(from,to){
  const {rename}=await import('@tauri-apps/plugin-fs');
  await rename(from,to);
}

// ---- Tree, files and config (Binder file manager, dictionaries, fonts) ----------------------------------------

// Every folder, .fountain script and .md / .txt note under root, folders first. Names starting with "." (.binder and friends) never show.
export async function readTree(root,rel=''){
  const {readDir}=await import('@tauri-apps/plugin-fs');
  const out=[];
  for(const e of await readDir(rel?rel.split('/').reduce(join,root):root)){
    if(e.name.startsWith('.'))continue;
    const r=rel?rel+'/'+e.name:e.name;
    if(e.isDirectory)out.push({name:e.name,rel:r,dir:true,children:r.split('/').length>8?[]:await readTree(root,r)});   // depth limit guards against symlink loops
    else if(e.isFile&&/\.(fountain|md|markdown|txt)$/i.test(e.name))out.push({name:e.name,rel:r,dir:false});
  }
  return out.sort((a,b)=>(b.dir-a.dir)||a.name.localeCompare(b.name));
}
// InText never deletes a file for good: everything it removes goes to the Trash (macOS, Linux) or the Recycle Bin (Windows), where
// it can be restored. move_to_trash (src-tauri/src/lib.rs) does it, and only for paths inside a binder or InText's own folders.
// If the system can't take it, the error is passed on and the file stays where it is: there is no permanent fallback.
export async function removePath(path){
  const {invoke}=await import('@tauri-apps/api/core');
  await invoke('move_to_trash',{path});
}
// What the system calls it, for messages
export const trashName=typeof navigator!=='undefined'&&/Win/.test(navigator.platform||navigator.userAgent||'')?'Recycle Bin':'Trash';
export async function copyFile(from,to){
  const {copyFile}=await import('@tauri-apps/plugin-fs');
  await copyFile(from,to);
}
export async function readBytes(path){
  const {readFile}=await import('@tauri-apps/plugin-fs');
  return readFile(path);
}
export async function writeBytes(path,bytes){
  const {writeFile}=await import('@tauri-apps/plugin-fs');
  await writeFile(path,bytes);
}
// The app's own configuration folder (per user, per OS). The Central Dictionary lives here.
export async function appConfigPath(){
  const {appConfigDir}=await import('@tauri-apps/api/path');
  return appConfigDir();
}
// ---- The window itself (custom title bar, full screen) ----
// The app window, from Tauri's window API (loaded only in the desktop app)
export async function appWindow(){
  const {getCurrentWindow}=await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

// The app's cache folder (a PDF being emailed is written there first; the email app attaches it from there)
export async function cachePath(){
  const {appCacheDir}=await import('@tauri-apps/api/path');
  return appCacheDir();
}

// The user's Documents folder (new loose screenplays go in Documents/InText)
export async function documentPath(){
  if(isAndroid())return ANDROID_STORAGE+'/Documents';         // the shared Documents folder, not the app's private one
  const {documentDir}=await import('@tauri-apps/api/path');
  return documentDir();
}
// 'dir', 'file' or null (nothing there). Used by the .binder check to spot a file where a folder should be, and the reverse.
export async function pathKind(path){
  const {exists,stat}=await import('@tauri-apps/plugin-fs');
  if(!(await exists(path)))return null;
  const s=await stat(path);
  return s.isDirectory?'dir':s.isFile?'file':null;
}
// Names directly inside a folder (files and folders, hidden ones included)
export async function listDir(path){
  const {readDir}=await import('@tauri-apps/plugin-fs');
  return (await readDir(path)).map(e=>({name:e.name,dir:!!e.isDirectory}));
}
export async function readJson(path,fallback){
  if(!(await exists(path)))return fallback;
  try{return JSON.parse(await readText(path))}catch(e){return fallback}
}
export const writeJson=(path,obj)=>writeText(path,JSON.stringify(obj,null,2));
