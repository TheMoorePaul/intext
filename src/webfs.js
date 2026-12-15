// Files for the web app (the PWA). The rest of InText works on paths ("/Binder/Scene 1.fountain"), as it does on a computer, so
// this module gives the browser the same path-based functions native.js gives the desktop app, on top of two kinds of storage:
//
//   /web/...           The browser's own private storage for this site (the Origin Private File System). Every modern browser
//                      has it, Safari on iPhone and iPad included. Nothing outside the browser can see it, so InText's Trash,
//                      Yeet Binder and the exports are how screenplays get out.
//   /disk/<id>/<Name>  A real folder on the computer that the writer chose (Chrome and Edge on a computer; other browsers don't
//                      offer this). The browser remembers the folder, but asks again for permission after a restart.
//
// Saving stays safe where the browser allows it: with createWritable (Chrome, Edge, Firefox, newer Safari) the browser writes a
// new copy and swaps it in only when the write is complete, so a crash mid-save leaves the old file whole. Older Safari can only
// write in place (writeInWorker); the journal of unsaved changes in main.js still covers a crash there. Nothing is deleted for good: removing a file or folder moves it to InText's Trash (see
// toTrash), where it can be restored, until the writer empties it in Binder settings (purgeTrash).

// The server version (docs/SERVER.md): the page carries <meta name="intext-server">, and every function below hands its work to
// serverfs.js, which asks the InText server. Binders are then folders on the server, under /srv, and nothing is kept here.
import {TREE_FILES,TREE_DIRS,TREE_SKIP,treeBudget} from './limits.js';
import * as S from './serverfs.js';
export const onServer=()=>typeof document!=='undefined'&&!!document.querySelector('meta[name="intext-server"]');
const SRV=onServer();

export const WEB_ROOT=SRV?S.ROOT:'/web';
export const DISK_ROOT='/disk';
// Real folders on the computer (File System Access): Chrome and Edge on a desktop only; phones, Safari and Firefox keep
// Binders in the browser's own storage
export const hasDiskFolders=()=>!SRV&&typeof window!=='undefined'&&'showDirectoryPicker' in window&&!/Android|iPhone|iPad/.test(navigator.userAgent||'');

const segs=p=>String(p).split('/').filter(Boolean);
const enc=new TextEncoder(),dec=new TextDecoder();

/* --- remembered folders (IndexedDB: a folder's handle can be stored there, not in localStorage) --- */
let dbP=null;
function db(){
  if(!dbP)dbP=new Promise((ok,no)=>{const r=indexedDB.open('intext',1);r.onupgradeneeded=()=>r.result.createObjectStore('mounts');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  return dbP;
}
async function idb(mode,fn){const d=await db();return new Promise((ok,no)=>{const t=d.transaction('mounts',mode),q=fn(t.objectStore('mounts'));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})}
const mounts=new Map();             // id -> handle, once read from IndexedDB
async function mountHandle(id){
  if(!mounts.has(id)){const h=await idb('readonly',s=>s.get(id));if(!h)throw new Error('InText no longer knows that folder. Choose it again.');mounts.set(id,h)}
  return mounts.get(id);
}
// Folders the writer chose before (their handles are kept in IndexedDB), so they come back on the Shelf after a reload
export async function knownDiskFolders(){
  if(SRV)return [];
  const out=[];try{await idb('readonly',s=>{const q=s.openCursor();q.onsuccess=()=>{const c=q.result;if(c){out.push({id:c.key,handle:c.value});c.continue()}};return null})}catch(e){}
  return out.map(m=>({path:DISK_ROOT+'/'+m.id+'/'+m.handle.name,handle:m.handle}));
}
// Chrome and Edge: choose a real folder. It becomes a path like /disk/k3h2a/Screenplays, and is remembered.
export async function pickDiskFolder(){
  if(SRV)return null;
  let h;try{h=await window.showDirectoryPicker({id:'intext',mode:'readwrite'})}catch(e){if(e&&e.name==='AbortError')return null;throw e}
  // the same folder chosen again keeps its old address, so the Shelf doesn't list it twice
  for(const m of await knownDiskFolders()){try{if(await m.handle.isSameEntry(h))return m.path}catch(e){}}
  const id=Math.random().toString(36).slice(2,8);
  await idb('readwrite',s=>s.put(h,id));mounts.set(id,h);
  return DISK_ROOT+'/'+id+'/'+h.name;
}
// A remembered folder needs permission again after the browser restarts. Asking needs a click, so it is asked when a Binder there
// is opened; anything else (checking the Shelf at start-up) gets an error, which means "can't tell", not "gone".
async function allowed(h){
  const o={mode:'readwrite'};
  if((await h.queryPermission(o))==='granted')return;
  let r='denied';try{r=await h.requestPermission(o)}catch(e){}
  if(r!=='granted')throw new Error('InText needs your permission to use the folder “'+h.name+'” again. Open it from the Shelf and choose Allow.');
}

/* --- paths to handles --- */
// The folder a path starts in, and the names under it
async function base(p){
  const s=segs(p);
  if(s[0]==='web')return {dir:await navigator.storage.getDirectory(),rest:s.slice(1),root:WEB_ROOT};
  if(s[0]==='disk'&&s.length>=3){const h=await mountHandle(s[1]);await allowed(h);return {dir:h,rest:s.slice(3),root:'/'+s.slice(0,3).join('/')}}
  throw new Error('Not a place InText can reach in a browser: '+p);
}
// The folder handle for a path, walked one name at a time (create: make the missing ones)
async function dirAt(p,create){
  const b=await base(p);let d=b.dir;
  for(const n of b.rest)d=await d.getDirectoryHandle(n,{create:!!create});
  return d;
}
const parentOf=p=>{const s=segs(p);return {dir:'/'+s.slice(0,-1).join('/'),name:s[s.length-1]}};
async function fileAt(p,create){const {dir,name}=parentOf(p);return (await dirAt(dir,create)).getFileHandle(name,{create:!!create})}
const isMissing=e=>e&&(e.name==='NotFoundError'||e.name==='TypeMismatchError');

/* --- the file functions native.js passes on to --- */
export async function readBytes(p){
  if(SRV)return S.readBytes(p);return new Uint8Array(await (await (await fileAt(p)).getFile()).arrayBuffer())}
export async function readText(p){
  if(SRV)return S.readText(p);return dec.decode(await readBytes(p))}
// A file's size in bytes (-1 if it can't be told), as native.js fileSize
export async function fileSize(p){
  if(SRV)return S.fileSize(p);try{return (await (await fileAt(p)).getFile()).size}catch(e){return -1}}
// When a file last changed (ms since 1970; 0 if it can't be told), as native.js fileTime
export async function fileTime(p){
  if(SRV)return S.fileTime(p);try{return (await (await fileAt(p)).getFile()).lastModified||0}catch(e){return 0}}
// Saving: createWritable where the browser has it; Safari's private storage only through the worker below
export async function writeBytes(p,data){
  if(SRV)return S.writeBytes(p,data);
  const bytes=typeof data==='string'?enc.encode(data):data instanceof Uint8Array?data:new Uint8Array(data);
  const fh=await fileAt(p,true);
  if(fh.createWritable){const w=await fh.createWritable();await w.write(bytes);await w.close();return}
  // Safari (before it had createWritable): private storage can only be written from a worker, with a "sync access handle"
  await writeInWorker(p,bytes);
}
export const writeText=(p,t)=>writeBytes(p,t);              // (writeBytes passes it to the server when there is one)
let worker=null,wid=0;const waiting=new Map();
function writeInWorker(p,bytes){
  if(!worker){
    worker=new Worker(new URL('./opfs-write.js',import.meta.url),{type:'module'});
    worker.onmessage=e=>{const w=waiting.get(e.data.id);waiting.delete(e.data.id);if(w)e.data.error?w.no(new Error(e.data.error)):w.ok()};
  }
  const s=segs(p);if(s[0]!=='web')return Promise.reject(new Error('This browser can only save to its own storage'));
  return new Promise((ok,no)=>{const id=++wid;waiting.set(id,{ok,no});worker.postMessage({id,path:s.slice(1),bytes},[bytes.buffer.slice(0)])});
}
// 'file', 'dir' or null (nothing there): the browser has no stat, so it asks for a file, then a folder, of that name
export async function pathKind(p){
  if(SRV)return S.pathKind(p);
  const s=segs(p);if((s[0]==='web'&&s.length===1))return 'dir';
  if(s[0]==='disk'&&s.length===3){try{await mountHandle(s[1]);return 'dir'}catch(e){return null}}
  const {dir,name}=parentOf(p);let d;
  try{d=await dirAt(dir)}catch(e){if(isMissing(e))return null;throw e}
  try{await d.getFileHandle(name);return 'file'}catch(e){if(!isMissing(e))throw e}
  try{await d.getDirectoryHandle(name);return 'dir'}catch(e){if(!isMissing(e))throw e}
  return null;
}
export async function exists(p){
  if(SRV)return S.exists(p);return (await pathKind(p))!==null}
export async function ensureDir(p){
  if(SRV)return S.ensureDir(p);await dirAt(p,true)}
export async function listDir(p){
  if(SRV)return S.listDir(p);const out=[];for await(const [name,h] of (await dirAt(p)).entries())out.push({name,dir:h.kind==='directory'});return out}
// The Binder's folders and files (screenplays and notes only), as native.js readTree; main.js orders them (orderTree)
// (limits as native.js readTree: at most TREE_FILES files and TREE_DIRS folders, over: true past either)
export async function readTree(rootPath,rel='',budget){
  if(SRV)return S.readTree(rootPath,rel);
  const top=!budget;budget=budget||treeBudget();
  const out=[];
  for(const e of await listDir(rel?rootPath+'/'+rel:rootPath)){
    if(budget.over)break;
    if(e.name.startsWith('.'))continue;
    const r=rel?rel+'/'+e.name:e.name;
    if(e.dir){
      if(TREE_SKIP.has(e.name))continue;
      if(++budget.dirs>TREE_DIRS){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:true,children:r.split('/').length>8?[]:await readTree(rootPath,r,budget)});
    }
    else if(/\.(fountain|md|markdown|txt)$/i.test(e.name)){
      if(++budget.files>TREE_FILES){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:false});
    }
  }
  out.sort((a,b)=>(b.dir-a.dir)||a.name.localeCompare(b.name));
  if(top&&budget.over)out.over=true;
  return out;
}
// Copy a file or a whole folder
async function copyAny(from,to){
  if((await pathKind(from))==='dir'){await ensureDir(to);for(const e of await listDir(from))await copyAny(from+'/'+e.name,to+'/'+e.name)}
  else await writeBytes(to,await readBytes(from));
}
export async function copyFile(from,to){
  if(SRV)return S.copyFile(from,to);await writeBytes(to,await readBytes(from))}
// The final step of a move: the old copy goes, once the new one is complete. (Not to the Trash: it isn't a deletion, the file
// lives on at its new name.)
async function dropOriginal(p){const {dir,name}=parentOf(p);await (await dirAt(dir)).removeEntry(name,{recursive:true})}
export async function renameFile(from,to){
  if(SRV)return S.renameFile(from,to);
  if(from===to)return;
  // Never over another file or folder (see native.js renameFile). This used to drop the file at the new name first, to act like
  // a rename on disk, and that removal was permanent. A change of capitals only goes through a temporary name, because a
  // folder on a Mac or Windows disk finds "Draft" when asked for "draft".
  // (the browser's own storage tells capitals apart, so there "Draft" may be another file: then it stays as it was)
  if(from.toLowerCase()===to.toLowerCase()){
    const tmp=from+'.renaming';await copyAny(from,tmp);await dropOriginal(from);
    const back=await exists(to);await copyAny(tmp,back?from:to);await dropOriginal(tmp);
    if(back)throw new Error('“'+parentOf(to).name+'” already exists there');
    return;
  }
  if(await exists(to))throw new Error('“'+parentOf(to).name+'” already exists there');
  await copyAny(from,to);await dropOriginal(from);
}

/* --- InText's Trash --- */
// Removing never deletes: the file or folder moves into a hidden .intext-trash folder in the same storage (the browser's, or the
// chosen folder's, so a deletion on disk stays on that disk), with a note of where it came from and when.
const trashOf=root=>root+'/.intext-trash';
function rootOf(p){const s=segs(p);return s[0]==='disk'?'/'+s.slice(0,3).join('/'):WEB_ROOT}
export async function toTrash(p){
  if(SRV)return S.toTrash(p);
  const t=trashOf(rootOf(p)),id=Date.now().toString(36)+Math.random().toString(36).slice(2,5),name=parentOf(p).name;
  await ensureDir(t+'/'+id);
  await copyAny(p,t+'/'+id+'/'+name);
  await writeText(t+'/'+id+'.json',JSON.stringify({from:p,at:new Date().toISOString(),name}));
  await dropOriginal(p);
}
// Everything in the Trash that this browser can reach now, newest first
export async function trashList(){
  if(SRV)return S.trashList();
  const roots=[WEB_ROOT].concat((await knownDiskFolders()).map(m=>m.path)),out=[];
  for(const r of roots){
    let names=[];try{if(r!==WEB_ROOT&&(await m_perm(r))!=='granted')continue;names=await listDir(trashOf(r))}catch(e){continue}
    for(const n of names)if(!n.dir&&n.name.endsWith('.json')){
      try{const j=JSON.parse(await readText(trashOf(r)+'/'+n.name));out.push(Object.assign(j,{key:trashOf(r)+'/'+n.name.slice(0,-5)}))}catch(e){}
    }
  }
  return out.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
async function m_perm(path){const h=await mountHandle(segs(path)[1]);return h.queryPermission({mode:'readwrite'})}
// Put it back where it was. If something new has taken its name, the restored one becomes "Name (restored)".
export async function restoreFromTrash(item){
  if(SRV)return S.restoreFromTrash(item);
  let to=item.from;
  if(await exists(to)){const {dir,name}=parentOf(to),m=name.match(/^(.*?)(\.[^.]+)?$/);to=dir+'/'+m[1]+' (restored)'+(m[2]||'')}
  await ensureDir(parentOf(to).dir);
  await copyAny(item.key+'/'+item.name,to);
  await dropOriginal(item.key);await dropOriginal(item.key+'.json');
  return to;
}

// Gone for good: one item of the Trash and its note. Only Binder settings' Empty Trash calls this, after the writer confirms;
// the key has to be an item of an InText Trash (nothing else can be removed this way).
export async function purgeTrash(item){
  if(SRV)return S.purgeTrash(item);
  const k=String(item&&item.key||'');if(!/\/\.intext-trash\/[a-z0-9]+$/.test(k))throw new Error('Not in the Trash');
  await dropOriginal(k).catch(e=>{if(!isMissing(e))throw e});await dropOriginal(k+'.json').catch(e=>{if(!isMissing(e))throw e});
}

/* --- keeping it --- */
// Browsers may clear a site's storage when the device runs low on space, unless the site is allowed to keep it. Installing the app
// (or the browser's own judgement) grants that; asking is harmless. Returns true when the storage will be kept.
export async function keepStorage(){
  if(SRV)return true;try{return (await navigator.storage.persisted())||(await navigator.storage.persist())}catch(e){return false}}
