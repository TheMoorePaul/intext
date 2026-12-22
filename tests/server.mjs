// Tests of the InText server (server/server.mjs), the version that keeps Binders on the server (docs/SERVER.md): sign-in, what
// the file API refuses, safe saving, the Trash and the security headers. It starts the real server on a free port with a
// temporary data folder and a stand-in web app, and talks to it over HTTP. No browser, no libraries.
//
//   node tests/server.mjs
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import net from 'node:net';
import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
let passes=0,fails=0;
const ok=(c,m)=>{if(c){passes++;console.log('  ok   '+m)}else{fails++;console.log('  FAIL '+m)}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const freePort=()=>new Promise(r=>{const s=net.createServer().listen(0,()=>{const p=s.address().port;s.close(()=>r(p))})});

const data=fs.mkdtempSync(path.join(os.tmpdir(),'intext-srv-')),app=fs.mkdtempSync(path.join(os.tmpdir(),'intext-app-'));
fs.writeFileSync(path.join(app,'index.html'),'<!doctype html><html><head><title>InText</title></head><body></body></html>');
fs.writeFileSync(path.join(app,'manifest.webmanifest'),'{}');
const PW='correct horse battery';
async function start(envExtra){
  const port=await freePort();
  const p=spawn(process.execPath,[path.join(root,'server/server.mjs')],{env:Object.assign({},process.env,{INTEXT_APP:app,INTEXT_DATA:data,PORT:String(port)},envExtra),stdio:['ignore','pipe','pipe']});
  let out='';p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>out+=d);
  for(let i=0;i<50;i++){await sleep(100);if(/server on port/.test(out)||p.exitCode!==null)break}
  return {p,base:'http://127.0.0.1:'+port,out:()=>out};
}
const H={'X-InText':'1'};

console.log('\nThe InText server');
// it won't start without a proper password
{const s=await start({INTEXT_PASSWORD:'short'});await sleep(300);ok(s.p.exitCode===1&&/at least 8 characters/.test(s.out()),'it refuses to start with no password, or a short one');}

const s=await start({INTEXT_PASSWORD:PW});
const B=s.base;
try{
  let r=await fetch(B+'/',{redirect:'manual'});
  ok(r.status===303&&r.headers.get('location')==='/login','signed out, the app sends you to the sign-in page');
  ok((await fetch(B+'/api/fs/list?p=',{headers:H})).status===401,'and the file API answers "signed out"');
  ok((await fetch(B+'/manifest.webmanifest')).status===200,'what installing needs (the manifest, icons) is there without signing in');
  r=await fetch(B+'/login');
  ok(/form-action 'self'/.test(r.headers.get('content-security-policy'))&&!/<script/i.test(await r.text()),'the sign-in page is a plain form with no scripts, allowed to post only to this server');

  const t0=Date.now();r=await fetch(B+'/login',{method:'POST',body:'password=nope',headers:{'content-type':'application/x-www-form-urlencoded'},redirect:'manual'});
  ok(r.status===401&&Date.now()-t0>=900,'a wrong password is refused, after a second\'s wait');
  r=await fetch(B+'/login',{method:'POST',body:'password='+encodeURIComponent(PW),headers:{'content-type':'application/x-www-form-urlencoded'},redirect:'manual'});
  const ck=(r.headers.get('set-cookie')||'');
  ok(r.status===303&&/HttpOnly/.test(ck)&&/SameSite=Strict/.test(ck)&&!/Secure/.test(ck),'the right password signs in: an HttpOnly, SameSite=Strict cookie (Secure only over HTTPS)');
  r=await fetch(B+'/login',{method:'POST',body:'password='+encodeURIComponent(PW),headers:{'content-type':'application/x-www-form-urlencoded','x-forwarded-proto':'https'},redirect:'manual'});
  ok(/; Secure/.test(r.headers.get('set-cookie')||''),'behind an HTTPS proxy the cookie is Secure');
  const C=Object.assign({cookie:ck.split(';')[0]},H);

  r=await fetch(B+'/',{headers:{cookie:C.cookie}});const page=await r.text();
  ok(/<meta name="intext-server" content="1">/.test(page)&&/script-src 'self'/.test(r.headers.get('content-security-policy')),'signed in, the app is served marked as the server version, with the strict security headers');
  ok((await fetch(B+'/api/fs/list?p=',{headers:{cookie:C.cookie}})).status===403,'a request without InText\'s own header is refused (a link or form on another site can\'t change files)');

  // paths that try to leave the data folder
  fs.writeFileSync(path.join(os.tmpdir(),'intext-outside.txt'),'secret');
  try{fs.symlinkSync(os.tmpdir(),path.join(data,'link'))}catch(e){}
  const tries={'../intext-outside.txt':0,'/etc/passwd':0,'a/../../intext-outside.txt':0,'.intext-server/session.key':403,'link/intext-outside.txt':403};
  let leaked=false,codes=[];
  for(const [p,want] of Object.entries(tries)){const x=await fetch(B+'/api/fs/read?p='+encodeURIComponent(p),{headers:C});const t=await x.text();if(/secret|root:/.test(t)||(want&&x.status!==want))leaked=true;codes.push(x.status)}
  ok(!leaked&&codes.every(c=>c>=400),'no path reaches outside the data folder: "..", absolute paths, the server\'s key, a symbolic link ('+codes.join(' ')+')');

  // saving
  r=await fetch(B+'/api/fs/write?p='+encodeURIComponent('Pilot/Scene 1.fountain'),{method:'PUT',headers:C,body:'INT. DINER - NIGHT\n'});
  ok(r.ok&&fs.readFileSync(path.join(data,'Pilot/Scene 1.fountain'),'utf8')==='INT. DINER - NIGHT\n','a save writes the file into the data folder, folders made as needed');
  ok(!fs.readdirSync(path.join(data,'Pilot')).some(n=>n.endsWith('.saving')),'through a .saving file that is swapped in (none left behind)');
  ok((await (await fetch(B+'/api/fs/read?p='+encodeURIComponent('Pilot/Scene 1.fountain'),{headers:C})).text())==='INT. DINER - NIGHT\n','and reads back the same');
  const tree=await (await fetch(B+'/api/fs/tree?p=Pilot',{headers:C})).json();
  ok(tree.length===1&&tree[0].rel==='Scene 1.fountain','the Binder tab\'s tree comes in one request');
  {const t=await (await fetch(B+'/api/fs/time?p='+encodeURIComponent('Pilot/Scene 1.fountain'),{headers:C})).json(),real=Math.round(fs.statSync(path.join(data,'Pilot/Scene 1.fountain')).mtimeMs);
   const out=await fetch(B+'/api/fs/time?p='+encodeURIComponent('../intext-outside.txt'),{headers:C}),oj=out.ok?await out.json():{ms:0};
   ok(t.ms===real&&!oj.ms,'when a file last changed (for the Old Drafts offer); a path outside the data folder tells nothing about the file there');}
  {const t=await (await fetch(B+'/api/fs/time?p='+encodeURIComponent('Pilot/Scene 1.fountain'),{headers:C})).json();
   ok(t.size===19,'and its size (so a file too big to open is refused before it\'s read)');}
  // a folder too big to be a Binder (a home folder opened by mistake): the tree stops at 5000 folders and says so
  {const huge=path.join(data,'Huge');for(let i=0;i<5010;i++)fs.mkdirSync(path.join(huge,'f'+i),{recursive:true});
   fs.mkdirSync(path.join(data,'Pilot/node_modules/x'),{recursive:true});fs.writeFileSync(path.join(data,'Pilot/node_modules/x/README.md'),'x');
   const r2=await (await fetch(B+'/api/fs/tree?p=Huge&v=2',{headers:C})).json(),old=await (await fetch(B+'/api/fs/tree?p=Huge',{headers:C})).json();
   const pl=await (await fetch(B+'/api/fs/tree?p=Pilot&v=2',{headers:C})).json();
   ok(r2.over===true&&r2.tree.length===5000&&Array.isArray(old)&&pl.over===false&&!pl.tree.some(n=>n.name==='node_modules'),'a folder past 5000 folders is cut off and marked as too big (v=2; older web apps still get the bare list); node_modules isn\'t looked into');
   fs.rmSync(huge,{recursive:true});fs.rmSync(path.join(data,'Pilot/node_modules'),{recursive:true});}
  const top=await (await fetch(B+'/api/fs/list?p=',{headers:C})).json();
  ok(!top.some(e=>e.name==='.intext-server'),'the server\'s own folder is never listed');

  // renames never replace another file; a change of capitals only is allowed
  fs.writeFileSync(path.join(data,'Pilot/A.fountain'),'aaa\n');fs.writeFileSync(path.join(data,'Pilot/B.fountain'),'bbb\n');
  const mv=(a,b)=>fetch(B+'/api/fs/rename?p='+encodeURIComponent(a)+'&to='+encodeURIComponent(b),{method:'POST',headers:C});
  r=await mv('Pilot/A.fountain','Pilot/B.fountain');
  ok(r.status===409&&/already exists/.test((await r.json()).error)&&fs.readFileSync(path.join(data,'Pilot/B.fountain'),'utf8')==='bbb\n'&&fs.existsSync(path.join(data,'Pilot/A.fountain')),'a rename onto a taken name is refused (409) and both files stay');
  r=await mv('Pilot/A.fountain','Pilot/a.fountain');
  ok(r.ok&&fs.readdirSync(path.join(data,'Pilot')).includes('a.fountain')&&!fs.readdirSync(path.join(data,'Pilot')).includes('A.fountain'),'a change of capitals only goes through');
  fs.writeFileSync(path.join(data,'Pilot/C.fountain'),'ccc\n');
  r=await mv('Pilot/a.fountain','Pilot/C.fountain');
  ok(r.status===409&&fs.readFileSync(path.join(data,'Pilot/a.fountain'),'utf8')==='aaa\n','(and different files are never merged by name)');
  fs.writeFileSync(path.join(data,'Pilot/c.fountain'),'lower\n');
  r=await mv('Pilot/C.fountain','Pilot/c.fountain');
  ok(r.status===409&&fs.readFileSync(path.join(data,'Pilot/c.fountain'),'utf8')==='lower\n'&&fs.readFileSync(path.join(data,'Pilot/C.fountain'),'utf8')==='ccc\n','on a disk with both "C" and "c", a change of capitals onto the other one is refused and both stay');
  for(const f of ['a','B','C','c'])fs.rmSync(path.join(data,'Pilot/'+f+'.fountain'),{force:true});

  // the Trash
  r=await fetch(B+'/api/fs/trash?p='+encodeURIComponent('Pilot/Scene 1.fountain'),{method:'POST',headers:C});
  const list=await (await fetch(B+'/api/trash',{headers:C})).json();
  ok(r.ok&&!fs.existsSync(path.join(data,'Pilot/Scene 1.fountain'))&&list.length===1&&list[0].from==='/srv/Pilot/Scene 1.fountain','removing moves the file to the Trash, with where it was');
  ok((await fetch(B+'/api/fs/write?p=.intext-trash/x',{method:'PUT',headers:C,body:'x'})).status===403,'the Trash can\'t be written to directly');
  fs.writeFileSync(path.join(data,'Pilot/Scene 1.fountain'),'a new one\n');
  const back=await (await fetch(B+'/api/trash/restore?id='+list[0].id,{method:'POST',headers:C})).json();
  ok(back.to==='/srv/Pilot/Scene 1 (restored).fountain'&&fs.readFileSync(path.join(data,'Pilot/Scene 1.fountain'),'utf8')==='a new one\n','restoring puts it back, beside anything new that took its name');
  ok((await (await fetch(B+'/api/trash',{headers:C})).json()).length===0,'and it leaves the Trash list');
  // emptying (Binder Settings): an item gone for good, and nothing outside the Trash can be named
  fs.writeFileSync(path.join(data,'Pilot/Doomed.md'),'x\n');
  await fetch(B+'/api/fs/trash?p='+encodeURIComponent('Pilot/Doomed.md'),{method:'POST',headers:C});
  const dl=await (await fetch(B+'/api/trash',{headers:C})).json(),did=dl[0].id;
  r=await fetch(B+'/api/trash/purge?id='+did,{method:'POST',headers:C});
  ok(r.ok&&!fs.existsSync(path.join(data,'.intext-trash',did))&&!fs.existsSync(path.join(data,'.intext-trash',did+'.json'))&&(await (await fetch(B+'/api/trash',{headers:C})).json()).length===0,'emptying the Trash removes an item and its note for good');
  ok((await fetch(B+'/api/trash/purge?id='+encodeURIComponent('../Pilot'),{method:'POST',headers:C})).status===400&&fs.existsSync(path.join(data,'Pilot')),'and refuses anything that isn\'t an item of the Trash');

  // signing out
  r=await fetch(B+'/api/logout',{method:'POST',headers:C});
  ok(/Max-Age=0/.test(r.headers.get('set-cookie')||''),'signing out clears the cookie');

  // after 10 wrong passwords, sign-in pauses
  for(let i=0;i<10;i++)fetch(B+'/login',{method:'POST',body:'password=nope',headers:{'content-type':'application/x-www-form-urlencoded'}});
  await sleep(1500);
  r=await fetch(B+'/login',{method:'POST',body:'password='+encodeURIComponent(PW),headers:{'content-type':'application/x-www-form-urlencoded'},redirect:'manual'});
  ok(r.status===429,'after 10 wrong passwords even the right one waits');
}catch(e){fails++;console.log('  FAIL (stopped) '+(e&&e.stack||e))}
s.p.kill();

// proxy sign-in
const px=await start({INTEXT_AUTH:'proxy',INTEXT_PROXY_HEADER:'Remote-User'});
try{
  ok((await fetch(px.base+'/')).status===401&&(await fetch(px.base+'/',{headers:{'Remote-User':'paul'}})).status===200,'proxy sign-in: in with the proxy\'s header, refused without it');
  ok((await fetch(px.base+'/login',{redirect:'manual'})).status===303,'and there is no sign-in page of InText\'s own');
}catch(e){fails++;console.log('  FAIL (stopped) '+(e&&e.stack||e))}
px.p.kill();

try{fs.unlinkSync(path.join(os.tmpdir(),'intext-outside.txt'))}catch(e){}
console.log('\n'+passes+' passed, '+fails+' failed');
process.exit(fails?1:0);
