// The InText server: one writer's InText, hosted, with Binders kept as ordinary folders on the server (docs/SERVER.md).
// It serves the web app (dist/) and a small file API under /api that the app uses instead of the browser's own storage
// (src/serverfs.js). Node's standard library only: nothing to install, nothing to keep patched but Node itself.
//
// Settings (environment variables):
//   INTEXT_PASSWORD or INTEXT_PASSWORD_FILE   the password (required with the built-in sign-in; a file suits Docker/Podman secrets)
//   INTEXT_AUTH=password | proxy             password (default): InText's own sign-in page. proxy: a reverse proxy in front signs
//                                            people in (Authelia, Authentik, Cloudflare Access, Tailscale…) and InText trusts it
//   INTEXT_PROXY_HEADER=Remote-User          proxy mode, optional: refuse requests that arrive without this header from the proxy
//   INTEXT_DATA=/data                        where Binders are kept (the container's volume)
//   PORT=8080
//   INTEXT_APP=dist                          the built web app to serve (run outside a container: npm run build first)
//
// Safety rules, same as the installed app: saves are written to a hidden ".Name.saving" file and then swapped in (never a
// half-written file); nothing is deleted for good (removing moves things to .intext-trash, where they can be restored, unless
// the writer empties it in Binder settings); and no
// path from the browser can reach outside the data folder.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const env=process.env;
const PORT=+(env.PORT||8080);
const DATA=path.resolve(env.INTEXT_DATA||'/data');
const APP=path.resolve(env.INTEXT_APP||path.join(here,'..','dist'));
const AUTH=(env.INTEXT_AUTH||'password').toLowerCase();
const PROXY_HEADER=(env.INTEXT_PROXY_HEADER||'').toLowerCase();
const VERSION=(()=>{try{return JSON.parse(fs.readFileSync(path.join(here,'..','package.json'),'utf8')).version}catch(e){return 'unknown'}})();
const STATE='.intext-server',TRASH='.intext-trash';    // in DATA: the server's own key, and the Trash
const MAX_BODY=64*1024*1024;                            // big enough for a font or a picture, small enough to refuse nonsense
const SESSION_DAYS=30;

/* --- settings checked before anything starts --- */
function fail(msg){console.error('InText server: '+msg);process.exit(1)}
if(!['password','proxy'].includes(AUTH))fail('INTEXT_AUTH must be "password" or "proxy".');
let PASSWORD=env.INTEXT_PASSWORD||'';
if(!PASSWORD&&env.INTEXT_PASSWORD_FILE){try{PASSWORD=fs.readFileSync(env.INTEXT_PASSWORD_FILE,'utf8').replace(/\r?\n$/,'')}catch(e){fail('can\'t read INTEXT_PASSWORD_FILE ('+e.message+').')}}
if(AUTH==='password'&&PASSWORD.length<8)fail('set a password of at least 8 characters in INTEXT_PASSWORD (or INTEXT_PASSWORD_FILE), or use INTEXT_AUTH=proxy behind a proxy that signs people in.');
if(!fs.existsSync(path.join(APP,'index.html')))fail('no web app in '+APP+' (build it with npm run build, or set INTEXT_APP).');
fs.mkdirSync(path.join(DATA,STATE),{recursive:true,mode:0o700});
const REAL_DATA=fs.realpathSync(DATA);

// The key that signs session cookies: made once and kept in the data folder, so sessions survive a restart. Mixing in the
// password means changing the password signs everyone out.
const keyFile=path.join(DATA,STATE,'session.key');
if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,crypto.randomBytes(32).toString('hex'),{mode:0o600});
const KEY=crypto.createHmac('sha256',fs.readFileSync(keyFile,'utf8').trim()).update('pw:'+PASSWORD).digest();

/* --- security headers: the same as a static self-hosted copy (deploy/security-headers.conf) --- */
const HEADERS=(()=>{
  let f='';try{f=fs.readFileSync(path.join(here,'..','deploy','security-headers.conf'),'utf8')}catch(e){}
  const h=Object.fromEntries([...f.matchAll(/^add_header ([\w-]+) "([^"]+)" always;/gm)].map(m=>[m[1],m[2]]));
  if(!h['Content-Security-Policy'])fail('deploy/security-headers.conf is missing.');
  return h;
})();
// The sign-in page posts its form to this server, which the app's own policy (form-action 'none') would forbid
const LOGIN_HEADERS=Object.assign({},HEADERS,{'Content-Security-Policy':HEADERS['Content-Security-Policy'].replace("form-action 'none'","form-action 'self'")});

/* --- sessions --- */
const sign=s=>crypto.createHmac('sha256',KEY).update(s).digest('base64url');
function makeSession(){const exp=Date.now()+SESSION_DAYS*864e5,body='1.'+exp;return body+'.'+sign(body)}
function sessionOk(tok){
  const m=/^1\.(\d+)\.([\w-]+)$/.exec(tok||'');if(!m)return null;
  const good=Buffer.from(sign('1.'+m[1])),got=Buffer.from(m[2]);
  if(good.length!==got.length||!crypto.timingSafeEqual(good,got))return null;
  const exp=+m[1];return exp>Date.now()?exp:null;
}
const cookies=req=>Object.fromEntries((req.headers.cookie||'').split(/;\s*/).filter(Boolean).map(c=>{const i=c.indexOf('=');return [c.slice(0,i),decodeURIComponent(c.slice(i+1))]}));
// Secure cookies when the browser reached us over HTTPS (directly, or through a proxy that says so)
const isHttps=req=>req.socket.encrypted||String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https';
function setSession(req,res,tok){
  res.setHeader('Set-Cookie','intext_session='+tok+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(tok?SESSION_DAYS*86400:0)+(isHttps(req)?'; Secure':''));
}
// Signed in? In proxy mode the proxy has already decided (and, if INTEXT_PROXY_HEADER is set, must say who).
function authed(req,res){
  if(AUTH==='proxy')return !PROXY_HEADER||!!req.headers[PROXY_HEADER];
  const exp=sessionOk(cookies(req).intext_session);
  if(!exp)return false;
  if(exp-Date.now()<(SESSION_DAYS/2)*864e5)setSession(req,res,makeSession());   // in regular use, signed in for good
  return true;
}

/* --- sign-in: a plain page with a form, no scripts --- */
// Wrong passwords slow down: each waits a second, and after 10 in 10 minutes every attempt is refused for a while. Counted for the
// whole server, not per address: behind a proxy every request seems to come from the proxy.
const misses=[];
function locked(){const now=Date.now();while(misses.length&&now-misses[0]>10*60e3)misses.shift();return misses.length>=10}
const pwHash=s=>crypto.createHash('sha256').update(String(s)).digest();
function loginPage(res,msg,status=200){
  const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in · InText</title>'+
    '<link rel="icon" href="favicon.svg"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f6f8;color:#1b1f2a;font:15px/1.5 system-ui,sans-serif}'+
    '@media (prefers-color-scheme:dark){body{background:#14171f;color:#e6e8ee}input{background:#1d212b;color:inherit;border-color:#2c3140}}'+
    'form{width:min(320px,90vw);display:grid;gap:12px}h1{margin:0 0 4px;font-size:20px}p{margin:0;color:#666c7b;font-size:13px}'+
    'input{font:inherit;padding:10px 12px;border:1px solid #d5d9e2;border-radius:3px}button{font:inherit;font-weight:600;padding:10px;border:0;border-radius:3px;background:#007b6b;color:#fff;cursor:pointer}'+
    '.err{color:#b3261e}</style></head><body><form method="post" action="login"><h1>InText</h1>'+
    (msg?'<p class="err" role="alert">'+msg+'</p>':'<p>Sign in to your Binders.</p>')+
    '<input type="password" name="password" autocomplete="current-password" aria-label="Password" placeholder="Password" required autofocus>'+
    '<button type="submit">Sign in</button></form></body></html>';
  res.writeHead(status,Object.assign({'content-type':'text/html; charset=utf-8','cache-control':'no-store'},LOGIN_HEADERS));res.end(html);
}
// The sign-in form's answer: a session cookie and on to the app, or the form again (a second's wait for every wrong password)
async function login(req,res){
  if(locked()){loginPage(res,'Too many wrong passwords. Try again in a few minutes.',429);return}
  const body=String(await readBody(req,4096));
  const pw=new URLSearchParams(body).get('password')||'';
  if(crypto.timingSafeEqual(pwHash(pw),pwHash(PASSWORD))){
    misses.length=0;setSession(req,res,makeSession());
    res.writeHead(303,{location:'./','cache-control':'no-store'});res.end();return;
  }
  misses.push(Date.now());
  await new Promise(r=>setTimeout(r,1000));
  loginPage(res,'That password isn\'t right.',401);
}

/* --- paths: everything the browser names stays inside the data folder --- */
// The app says /srv/<Binder>/<file>; the API gets the part after /srv. Refused: "..", absolute paths, NUL, the server's own
// folder, and anything that leads outside the data folder through a symbolic link.
async function safe(rel,{allowRoot=false,write=false}={}){
  rel=String(rel??'');
  if(rel.includes('\0')||/\\/.test(rel))throw httpErr(400,'Not a valid path');
  const norm=path.posix.normalize('/'+rel).replace(/^\/+/,'').replace(/\/+$/,'');
  if(norm.split('/').includes('..'))throw httpErr(400,'Not a valid path');
  if(!norm&&!allowRoot)throw httpErr(400,'Not a valid path');
  if(norm.split('/')[0]===STATE)throw httpErr(403,'Not available');
  if(write&&norm.split('/')[0]===TRASH)throw httpErr(403,'The Trash only changes through Trash and Restore');
  const abs=norm?path.join(DATA,...norm.split('/')):DATA;
  // the deepest part that exists must really be inside the data folder (no symlink leading out)
  let probe=abs;
  for(;;){try{const r=await fsp.realpath(probe);if(r!==REAL_DATA&&!r.startsWith(REAL_DATA+path.sep))throw httpErr(403,'Not available');break}
    catch(e){if(e.status)throw e;if(probe===DATA)break;probe=path.dirname(probe)}}
  return {abs,rel:norm};
}
const httpErr=(status,msg)=>Object.assign(new Error(msg),{status});
const kindOf=async abs=>{try{const s=await fsp.stat(abs);return s.isDirectory()?'dir':s.isFile()?'file':null}catch(e){return null}};

// Atomic save: write ".Name.saving" next to the file, flush it to disk, then rename it over the real one
async function atomicWrite(abs,bytes){
  await fsp.mkdir(path.dirname(abs),{recursive:true});
  const tmp=path.join(path.dirname(abs),'.'+path.basename(abs)+'.saving');
  const fh=await fsp.open(tmp,'w');
  try{await fh.writeFile(bytes);await fh.sync()}finally{await fh.close()}
  await fsp.rename(tmp,abs);
}
// Copies a file, or a folder with everything in it (Duplicate in the Binder tab)
async function copyAny(from,to){
  const s=await fsp.stat(from);
  if(s.isDirectory()){await fsp.mkdir(to,{recursive:true});for(const n of await fsp.readdir(from))await copyAny(path.join(from,n),path.join(to,n))}
  else await atomicWrite(to,await fsp.readFile(from));
}
// Every folder, screenplay and note under a folder, folders first (the Binder tab), in one request instead of one per folder
// A Binder's folders and files, as the apps' readTree: at most TREE_FILES files and TREE_DIRS folders (budget.over past either),
// TREE_SKIP folders not looked into. (The same numbers as src/limits.js, which the server doesn't load.)
const TREE_FILES=20000,TREE_DIRS=5000,TREE_SKIP=new Set(['node_modules','bower_components','__pycache__','site-packages','AppData','$Recycle.Bin','System Volume Information']);
async function tree(abs,rel='',depth=0,budget={files:0,dirs:0,over:false}){
  const out=[];
  for(const e of await fsp.readdir(rel?path.join(abs,...rel.split('/')):abs,{withFileTypes:true})){
    if(budget.over)break;
    if(e.name.startsWith('.'))continue;
    const r=rel?rel+'/'+e.name:e.name;
    if(e.isDirectory()){
      if(TREE_SKIP.has(e.name))continue;
      if(++budget.dirs>TREE_DIRS){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:true,children:depth>=8?[]:await tree(abs,r,depth+1,budget)});
    }
    else if(e.isFile()&&/\.(fountain|md|markdown|txt)$/i.test(e.name)){
      if(++budget.files>TREE_FILES){budget.over=true;break}
      out.push({name:e.name,rel:r,dir:false});
    }
  }
  return out.sort((a,b)=>(b.dir-a.dir)||a.name.localeCompare(b.name));
}

/* --- the Trash: removing moves things here with a note of where they were. Nothing leaves it except by restoring, or by the
   writer emptying it in Binder settings (purge) --- */
async function toTrash(p){
  const id=Date.now().toString(36)+crypto.randomBytes(3).toString('hex'),dir=path.join(DATA,TRASH,id),name=path.basename(p.abs);
  await fsp.mkdir(dir,{recursive:true});
  await fsp.rename(p.abs,path.join(dir,name));                    // same disk: one step, nothing copied
  await atomicWrite(path.join(DATA,TRASH,id+'.json'),JSON.stringify({from:'/srv/'+p.rel,at:new Date().toISOString(),name}));
}
async function trashList(){
  let names=[];try{names=await fsp.readdir(path.join(DATA,TRASH))}catch(e){return []}
  const out=[];
  for(const n of names)if(n.endsWith('.json')&&!n.startsWith('.'))try{out.push(Object.assign(JSON.parse(await fsp.readFile(path.join(DATA,TRASH,n),'utf8')),{id:n.slice(0,-5)}))}catch(e){}
  return out.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
// Takes an item out of the Trash, back where it was; if something has that name now, beside it as "<name> (restored)"
async function restore(id){
  if(!/^[a-z0-9]+$/.test(id||''))throw httpErr(400,'Not in the Trash');
  const note=JSON.parse(await fsp.readFile(path.join(DATA,TRASH,id+'.json'),'utf8'));
  let to=await safe(String(note.from).replace(/^\/srv\/?/,''));
  if(await kindOf(to.abs)){const m=/^(.*?)(\.[^.]+)?$/.exec(path.basename(to.abs));to=await safe(path.posix.join(path.posix.dirname(to.rel),m[1]+' (restored)'+(m[2]||'')))}
  await fsp.mkdir(path.dirname(to.abs),{recursive:true});
  await fsp.rename(path.join(DATA,TRASH,id,note.name),to.abs);
  await fsp.rmdir(path.join(DATA,TRASH,id)).catch(()=>{});        // the item's folder, empty now
  await fsp.rename(path.join(DATA,TRASH,id+'.json'),path.join(DATA,TRASH,'.restored-'+id+'.json')).catch(()=>{});   // kept, out of the list
  return '/srv/'+to.rel;
}

// Gone for good: an item of the Trash and its note. Only Binder settings' Empty Trash asks for this, after the writer confirms.
// The id is checked like restore's, so nothing outside the Trash can be named.
async function purge(id){
  if(!/^[a-z0-9]+$/.test(id||''))throw httpErr(400,'Not in the Trash');
  await fsp.rm(path.join(DATA,TRASH,id),{recursive:true,force:true});
  await fsp.rm(path.join(DATA,TRASH,id+'.json'),{force:true});
}

/* --- the file API --- */
function readBody(req,limit=MAX_BODY){
  return new Promise((ok,no)=>{const parts=[];let n=0;
    req.on('data',c=>{n+=c.length;if(n>limit){no(httpErr(413,'Too big'));req.destroy()}else parts.push(c)});
    req.on('end',()=>ok(Buffer.concat(parts)));req.on('error',no)});
}
const json=(res,obj,status=200)=>{res.writeHead(status,Object.assign({'content-type':'application/json','cache-control':'no-store'},HEADERS));res.end(JSON.stringify(obj))};
// The file API the app uses (src/serverfs.js). Every path goes through safe(); writes are atomic; removing is only ever
// moving to the Trash.
async function api(req,res,url){
  const q=url.searchParams,op=url.pathname.slice(5),m=req.method;
  if(op==='health'){json(res,{ok:true});return}
  // Only InText's own page sends this header. A form or link on another site can't, so it can't change files here (or sign out).
  if(req.headers['x-intext']!=='1'){json(res,{error:'missing X-InText header'},403);return}
  if(op==='logout'&&m==='POST'){setSession(req,res,'');json(res,{ok:true});return}
  if(!authed(req,res)){json(res,{error:'signed out'},401);return}
  if(op==='info'){json(res,{version:VERSION,auth:AUTH});return}
  if(op==='fs/read'&&m==='GET'){
    const p=await safe(q.get('p'));if((await kindOf(p.abs))!=='file')throw httpErr(404,'Not found');
    res.writeHead(200,Object.assign({'content-type':'application/octet-stream','cache-control':'no-store'},HEADERS));fs.createReadStream(p.abs).pipe(res);return;
  }
  if(op==='fs/write'&&m==='PUT'){const p=await safe(q.get('p'),{write:true});await atomicWrite(p.abs,await readBody(req));json(res,{ok:true});return}
  if(op==='fs/kind'&&m==='GET'){const p=await safe(q.get('p'),{allowRoot:true});json(res,{kind:await kindOf(p.abs)});return}
  // when a file last changed (the Old Drafts offer keeps the newest screenplay where it is)
  if(op==='fs/time'&&m==='GET'){const p=await safe(q.get('p'));let ms=0,size=-1;try{const st=await fsp.stat(p.abs);ms=st.mtimeMs;size=st.size}catch(e){}json(res,{ms:Math.round(ms),size});return}
  if(op==='fs/list'&&m==='GET'){
    const p=await safe(q.get('p'),{allowRoot:true});if((await kindOf(p.abs))!=='dir')throw httpErr(404,'Not found');
    json(res,(await fsp.readdir(p.abs,{withFileTypes:true})).filter(e=>!(p.rel===''&&e.name===STATE)).map(e=>({name:e.name,dir:e.isDirectory()})));return;
  }
  if(op==='fs/tree'&&m==='GET'){const p=await safe(q.get('p'),{allowRoot:true}),b={files:0,dirs:0,over:false},t=await tree(p.abs,'',0,b);json(res,q.get('v')==='2'?{tree:t,over:b.over}:t);return}
  if(op==='fs/mkdir'&&m==='POST'){const p=await safe(q.get('p'),{write:true});await fsp.mkdir(p.abs,{recursive:true});json(res,{ok:true});return}
  if(op==='fs/rename'&&m==='POST'){
    const a=await safe(q.get('p'),{write:true}),b=await safe(q.get('to'),{write:true});if(!(await kindOf(a.abs)))throw httpErr(404,'Not found');
    // Never over another file (a plain rename would replace it for good). A change of capitals only goes through a temporary name;
    // if the new name is still taken after that (a disk that tells capitals apart, with two files), the file goes back.
    const taken=()=>httpErr(409,'“'+path.basename(b.abs)+'” already exists there');
    if(a.abs!==b.abs&&a.abs.toLowerCase()===b.abs.toLowerCase()){
      const t=a.abs+'.renaming';await fsp.rename(a.abs,t);
      if(await kindOf(b.abs)){await fsp.rename(t,a.abs);throw taken()}
      await fsp.rename(t,b.abs);json(res,{ok:true});return;
    }
    if(a.abs!==b.abs&&(await kindOf(b.abs)))throw taken();
    await fsp.mkdir(path.dirname(b.abs),{recursive:true});await fsp.rename(a.abs,b.abs);
    json(res,{ok:true});return;
  }
  if(op==='fs/copy'&&m==='POST'){const a=await safe(q.get('p')),b=await safe(q.get('to'),{write:true});await copyAny(a.abs,b.abs);json(res,{ok:true});return}
  if(op==='fs/trash'&&m==='POST'){const p=await safe(q.get('p'),{write:true});if(!(await kindOf(p.abs)))throw httpErr(404,'Not found');await toTrash(p);json(res,{ok:true});return}
  if(op==='trash'&&m==='GET'){json(res,await trashList());return}
  if(op==='trash/restore'&&m==='POST'){json(res,{to:await restore(q.get('id'))});return}
  if(op==='trash/purge'&&m==='POST'){await purge(q.get('id'));json(res,{ok:true});return}
  throw httpErr(404,'No such request');
}

/* --- the web app's own files --- */
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.json':'application/json','.webmanifest':'application/manifest+json','.aff':'text/plain','.dic':'text/plain','.txt':'text/plain; charset=utf-8'};
// What a browser may fetch before signing in: the sign-in page's icon and what installing the app needs (browsers fetch the
// manifest and its icons without the session cookie). None of it says anything about the Binders.
const PUBLIC=/^\/(favicon\.svg|manifest\.webmanifest|icons\/[\w.-]+\.png)$/;
let indexHtml=null;
function index(){
  // The page tells the app it is talking to a server (early.js reads this before first paint)
  if(!indexHtml)indexHtml=fs.readFileSync(path.join(APP,'index.html'),'utf8').replace('<head>','<head>\n<meta name="intext-server" content="1">');
  return indexHtml;
}
async function file(req,res,url){
  let p=decodeURIComponent(url.pathname);
  if(p==='/'||p==='/index.html'){res.writeHead(200,Object.assign({'content-type':TYPES['.html'],'cache-control':'no-cache'},HEADERS));res.end(index());return}
  const abs=path.join(APP,path.posix.normalize(p));
  if(!abs.startsWith(APP+path.sep)||(await kindOf(abs))!=='file'){
    // any other address inside the app is the app (a reload on a deep link)
    if(!path.extname(p)){res.writeHead(200,Object.assign({'content-type':TYPES['.html'],'cache-control':'no-cache'},HEADERS));res.end(index());return}
    res.writeHead(404,HEADERS);res.end();return;
  }
  const cache=p==='/sw.js'?'no-cache':p.startsWith('/assets/')?'public, max-age=31536000, immutable':'public, max-age=3600';
  res.writeHead(200,Object.assign({'content-type':TYPES[path.extname(abs)]||'application/octet-stream','cache-control':cache},HEADERS));
  fs.createReadStream(abs).pipe(res);
}

const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://x');
    if(url.pathname.startsWith('/api/')){await api(req,res,url);return}
    if(url.pathname==='/login'){
      if(AUTH!=='password'){res.writeHead(303,{location:'./'});res.end();return}
      if(req.method==='POST'){await login(req,res);return}
      loginPage(res,'');return;
    }
    if(!PUBLIC.test(url.pathname)&&!authed(req,res)){
      // (the server version runs at the root of its own address, so /login is always the sign-in page)
      if(AUTH==='password'){res.writeHead(303,{location:'/login','cache-control':'no-store'});res.end();return}
      res.writeHead(401,HEADERS);res.end('Not signed in (the proxy in front of InText did not say who you are).');return;
    }
    await file(req,res,url);
  }catch(e){
    const status=e.status||(e.code==='ENOENT'?404:e.code==='EACCES'||e.code==='EPERM'?403:e.code==='ENOSPC'?507:500);
    if(status===500)console.error(e);
    if(!res.headersSent)json(res,{error:status===500?'Something went wrong on the server':e.code==='ENOSPC'?'The server\'s disk is full':e.message},status);else res.destroy();
  }
});
server.listen(PORT,()=>{
  console.log('InText '+VERSION+' server on port '+PORT+', Binders in '+DATA+', sign-in: '+(AUTH==='password'?'password':'by the proxy'+(PROXY_HEADER?' (header '+PROXY_HEADER+')':'')));
  if(AUTH==='proxy'&&!PROXY_HEADER)console.log('Proxy sign-in: make sure only your proxy can reach port '+PORT+'. Anyone who reaches it directly gets in.');
});
for(const s of ['SIGTERM','SIGINT'])process.on(s,()=>server.close(()=>process.exit(0)));
