// Files for the server version (docs/SERVER.md): the same path-based functions as webfs.js, answered by the InText server's
// file API (server/server.mjs) instead of the browser's storage. Paths look like /srv/<Binder>/<file>; the server keeps them
// as ordinary folders in its data folder.
// When the server can't be reached, every call fails with a plain message. main.js already treats a failed save that way:
// it keeps a copy of the text in the browser, says so once, and tries again until the server answers, so writing goes on.
// When the sign-in has ended (401), main.js is told (intext:signedout) so it can offer to sign in again.

export const ROOT='/srv';
const rel=p=>{const s=String(p);if(s!==ROOT&&!s.startsWith(ROOT+'/'))throw new Error('Not on the InText server: '+s);return s.slice(ROOT.length+1)};
const q=(o)=>'?'+new URLSearchParams(o).toString();

// Every request to the server's file API. X-InText: the server refuses requests without it, which a form or link on another
// site can't add. Never cached. A failure becomes a plain message (and a 404 a NotFoundError, as in webfs.js).
async function call(method,url,body){
  let r;
  try{r=await fetch('api/'+url,{method,body,headers:{'X-InText':'1'},credentials:'same-origin',cache:'no-store'})}
  catch(e){throw Object.assign(new Error('InText can’t reach its server right now'),{offline:true})}
  if(r.status===401){window.dispatchEvent(new Event('intext:signedout'));throw new Error('Signed out of the InText server')}
  if(r.status===404)throw Object.assign(new Error('Not found'),{name:'NotFoundError'});
  if(!r.ok){let m='';try{m=(await r.json()).error}catch(e){}throw new Error(m||'The InText server answered '+r.status)}
  return r;
}
const getJson=async u=>(await call('GET',u)).json();

export async function readBytes(p){return new Uint8Array(await (await call('GET','fs/read'+q({p:rel(p)}))).arrayBuffer())}
export async function readText(p){return new TextDecoder().decode(await readBytes(p))}
export async function writeBytes(p,data){
  const body=typeof data==='string'?new TextEncoder().encode(data):data;
  await call('PUT','fs/write'+q({p:rel(p)}),body);
}
export const writeText=(p,t)=>writeBytes(p,t);
export async function pathKind(p){return (await getJson('fs/kind'+q({p:rel(p)}))).kind}
export async function exists(p){return (await pathKind(p))!==null}
export async function fileTime(p){try{return (await getJson('fs/time'+q({p:rel(p)}))).ms||0}catch(e){return 0}}
export async function fileSize(p){try{const r=await getJson('fs/time'+q({p:rel(p)}));return typeof r.size==='number'?r.size:-1}catch(e){return -1}}
export async function ensureDir(p){await call('POST','fs/mkdir'+q({p:rel(p)}))}
export async function listDir(p){return getJson('fs/list'+q({p:rel(p)}))}
// The server reads the whole tree in one request; names inside a sub-folder come back relative to it, so they get its prefix
// (v=2: the server also says when it stopped at its limit, as {tree, over}; without it, the bare list older web apps expect)
export async function readTree(rootPath,sub=''){
  const r=await getJson('fs/tree'+q({p:rel(sub?rootPath+'/'+sub:rootPath),v:'2'}));
  const t=Array.isArray(r)?r:r.tree;
  const fix=ns=>ns.map(n=>Object.assign(n,{rel:sub+'/'+n.rel},n.children?{children:fix(n.children)}:{}));
  const out=sub?fix(t):t;if(!Array.isArray(r)&&r.over)out.over=true;
  return out;
}
export async function renameFile(from,to){if(from!==to)await call('POST','fs/rename'+q({p:rel(from),to:rel(to)}))}
export async function copyFile(from,to){await call('POST','fs/copy'+q({p:rel(from),to:rel(to)}))}
export async function toTrash(p){await call('POST','fs/trash'+q({p:rel(p)}))}
export async function trashList(){return (await getJson('trash')).map(t=>Object.assign(t,{key:t.id}))}
export async function purgeTrash(item){await call('POST','trash/purge'+q({id:item.id}))}
export async function restoreFromTrash(item){return (await (await call('POST','trash/restore'+q({id:item.id}))).json()).to}
