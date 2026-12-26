// Simulation of InText's non-visual behavior against a real screenplay (tests/fixtures/SunsetNights.fountain).
//   node tests/simulate.mjs
// It loads the real modules from src/, and evaluates the real "Binder, files and backups" section of src/main.js inside a sandbox
// whose file system is a temporary folder, so renaming, moving, deleting, autosave, backups, conflicts and packs run the shipped code.
// Only the browser and Tauri are replaced (by small stand-ins below).
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import vm from 'node:vm';
import {fileURLToPath,pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'..');
// The screenplay these checks run against is kept out of the public repository (it is the author's own script), so it is only
// present on machines that have it. Without it the suite says so and stops, rather than failing.
const fixturePath=path.join(here,'fixtures/SunsetNights.fountain');
if(!fs.existsSync(fixturePath)){
  console.log('Skipped: tests/fixtures/SunsetNights.fountain is not here. Put a copy of the screenplay there to run the simulation.');
  process.exit(0);
}
const fixture=fs.readFileSync(fixturePath,'utf8');

// ---- a working copy of src/, with fflate available (the real one if installed, otherwise a tiny stand-in for stored zips) ----
const work=fs.mkdtempSync(path.join(os.tmpdir(),'intext-sim-'));
fs.cpSync(path.join(root,'src'),path.join(work,'src'),{recursive:true});
fs.writeFileSync(path.join(work,'package.json'),'{"type":"module"}');
const fl=path.join(work,'node_modules/fflate');fs.mkdirSync(fl,{recursive:true});
fs.writeFileSync(path.join(fl,'package.json'),'{"type":"module","main":"index.js"}');
if(fs.existsSync(path.join(root,'node_modules/fflate')))fs.cpSync(path.join(root,'node_modules/fflate'),fl,{recursive:true});
else fs.writeFileSync(path.join(fl,'index.js'),`
const T=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^(c>>>8);return ~c>>>0};
export const strToU8=s=>new TextEncoder().encode(s),strFromU8=b=>new TextDecoder().decode(b);
import zlib from 'node:zlib';export const unzlibSync=b=>new Uint8Array(zlib.inflateSync(b));
export function zipSync(files){const parts=[],cd=[];let off=0;
  for(const [name,data0] of Object.entries(files)){const data=Array.isArray(data0)?data0[0]:data0,nm=strToU8(name),c=crc(data);
    const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt32LE(c,14);lh.writeUInt32LE(data.length,18);lh.writeUInt32LE(data.length,22);lh.writeUInt16LE(nm.length,26);
    parts.push(lh,Buffer.from(nm),Buffer.from(data));
    const ch=Buffer.alloc(46);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(20,4);ch.writeUInt16LE(20,6);ch.writeUInt32LE(c,16);ch.writeUInt32LE(data.length,20);ch.writeUInt32LE(data.length,24);ch.writeUInt16LE(nm.length,28);ch.writeUInt32LE(off,42);cd.push(ch,Buffer.from(nm));
    off+=30+nm.length+data.length}
  const cdb=Buffer.concat(cd),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(cd.length/2,8);end.writeUInt16LE(cd.length/2,10);end.writeUInt32LE(cdb.length,12);end.writeUInt32LE(off,16);
  return new Uint8Array(Buffer.concat([...parts,cdb,end]))}
export function unzipSync(b){const buf=Buffer.from(b),out={};let p=buf.length-22;while(p>=0&&buf.readUInt32LE(p)!==0x06054b50)p--;if(p<0)throw new Error('not a zip');
  let q=buf.readUInt32LE(p+16);const n=buf.readUInt16LE(p+10);
  for(let i=0;i<n;i++){const nl=buf.readUInt16LE(q+28),el=buf.readUInt16LE(q+30),cl=buf.readUInt16LE(q+32),lo=buf.readUInt32LE(q+42),sz=buf.readUInt32LE(q+24),name=buf.toString('utf8',q+46,q+46+nl);
    const lnl=buf.readUInt16LE(lo+26),lel=buf.readUInt16LE(lo+28);out[name]=new Uint8Array(buf.subarray(lo+30+lnl+lel,lo+30+lnl+lel+sz));q+=46+nl+el+cl}return out}
`);
const M=n=>import(pathToFileURL(path.join(work,'src',n+'.js')).href);
const [meta,parser,pdf,pack,tools,spell,sun,imp,mdm,em,shelfM,keysM,diffM,epM]=await Promise.all(['meta','parser','pdf','pack','tools','spell','sun','import','markdown','emphasis','shelf','keys','diff','episode'].map(M));

// ---- tiny test runner ----
let fails=0,passes=0;
const ok=(c,m)=>{if(c){passes++;console.log('  ok   '+m)}else{fails++;console.log('  FAIL '+m)}};
const section=t=>console.log('\n'+t);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// ============ 1. title page ============
section('Title page (hidden from the editor, edited in the header)');
const s0=meta.splitMeta(fixture);
ok(s0.meta.Title==='**SUNSET NIGHTS**'&&s0.meta.Author==='Paul Moore'&&s0.meta['Draft date']==='7/11/2017','keys read, multi-line Title and Contact kept');
ok(s0.blocks.includes('Title')&&s0.blocks.includes('Contact')&&!s0.blocks.includes('Author'),'knows which fields use the "block" layout');
ok(meta.joinMeta(s0.meta,s0.body,s0.blocks)===fixture,'saving an untouched script reproduces the file byte for byte');
ok(meta.plain(s0.meta.Title).text==='SUNSET NIGHTS'&&meta.plain(s0.meta.Title).wrap==='**','header shows the title without asterisks and remembers the wrapper');
ok(meta.draftDateLike('7/11/2017',new Date(2026,11,8))==='12/8/2026','draft date keeps the file\'s M/D/YYYY style');
ok(meta.draftDateLike('2017-07-11',new Date(2026,11,8))==='2026-12-08'&&meta.draftDateLike('',new Date(2026,11,8))==='December 8, 2026'&&meta.draftDateLike('25/12/2017',new Date(2026,11,8))==='8/12/2026','other date styles are recognised, day-first when the first number can\'t be a month');

// ============ 2. parser ============

section('Multi-line titles');
{
  const a=meta.splitMeta('Title:\n    _**BRICK & STEEL**_\n    _**FULL RETIRED**_\nCredit: Written by\nAuthor: Stu Maschwitz\n\nEXT. PATIO - DAY\n');
  ok(a.meta.Title==='_**BRICK & STEEL**_\n_**FULL RETIRED**_'&&a.body==='EXT. PATIO - DAY\n'&&a.meta.Author==='Stu Maschwitz','a two-line title stays two lines and the title page stays hidden from the editor');
  ok(meta.joinMeta(a.meta,a.body,a.blocks).startsWith('Title:\n    _**BRICK & STEEL**_\n    _**FULL RETIRED**_\nCredit: Written by\n'),'saved back exactly in the indented form');
  const b=meta.splitMeta('Title: Sunset\nNights\nCredit: Written by\nAuthor: Me\n\nINT. X - DAY');
  ok(b.meta.Title==='Sunset\nNights'&&b.meta.Credit==='Written by'&&b.body==='INT. X - DAY','an UNindented second title line no longer ends the title page early');
  ok(meta.plain('_**X**_').wrap==='_**'&&meta.plain('*a* and *b*').wrap===''&&meta.plain('**SUNSET NIGHTS**').wrap==='**','emphasis wrappers: combined ones work, "*a* and *b*" is not mistaken for one');
}

section('Parser on the full screenplay');
const lines=s0.body.split('\n'),items=parser.parse(lines);
const kinds={};items.forEach(i=>kinds[i.type]=(kinds[i.type]||0)+1);
ok(lines.length===items.length,'one parsed entry per line ('+lines.length+')');
ok(kinds.scene===57,'57 scene headings (55 INT/EXT + 2 forced with a leading dot), got '+kinds.scene);
ok(kinds.center===2,'both >centered< lines found');
ok(!items.some(i=>i.type==='char'&&(/\s$/.test(i.text)||/\^/.test(i.text))),'no cue keeps a stray space or ^ (the "ROY DRAGE ^" line)');
const groups=new Map();items.forEach((it,i)=>{if(it.g!=null)(groups.get(it.g)||groups.set(it.g,[]).get(it.g)).push(i)});
ok(groups.size===7,'7 dual-dialogue pairs, including the back-to-back RAY JIN / CHIEF GLOVER^ rows (got '+groups.size+')');
ok([...groups.values()].every(g=>new Set(g.map(i=>items[i].col)).size===2),'every pair has exactly two columns');
ok(items.every((it,i)=>!/\^/.test(it.text)||it.type!=='char'),'no ^ left on any character line');

// hidden force-flag markers: what the editor would hide on every line of the script
let badMarks=0,hiddenKinds={};
lines.forEach((l,i)=>{const [a,b]=parser.marks(items[i],l);if(a<0||b<0||a+b>l.length)badMarks++;
  if(a)hiddenKinds['start '+JSON.stringify(l.slice(0,a))]=1;if(b)hiddenKinds['end '+JSON.stringify(l.slice(l.length-b))]=1});
ok(badMarks===0,'force-flag marker ranges are always inside their line');
ok(Object.keys(hiddenKinds).every(k=>/^(start "(\.|!|@|~|>|> )"|end "( <|<| \^|\^)")$/.test(k)),'only real markers are ever hidden: '+Object.keys(hiddenKinds).slice(0,8).join(' '));

// ============ 3. Tab cycling ============
section('Tab cycling on every non-empty line');
let cycleBad=0,n=0;
for(const l of lines){if(!l.trim())continue;n++;
  let t=l;for(const to of ['scene','action','char','par','dia']){const r=tools.retype(t,to);t=r.t;
    const again=tools.retype(t,to).t;if(again!==t){cycleBad++;break}}   // applying the same element twice must change nothing
}
ok(cycleBad===0,'retyping is stable (idempotent) for all '+n+' lines');
// Every line of the screenplay, Tab after Tab, as Fountain reads it in place: five Tabs bring each one back round to where it
// started, through all five elements (it used to stick wherever context outweighs the flag: @ with no dialogue under it, a "."
// line inside a speech)
{
  let stuck=0,round=0,ex='';
  const seq=(ls,k,dir)=>{const view={state:{doc:{lineAt:()=>({number:k+1,from:0,to:ls[k].length,text:ls[k]})},selection:{main:{head:0}}},dispatch(tr){ls[k]=tr.changes.insert},focus(){}};
    const out=[];for(let j=0;j<5;j++){tools.cycleElement(view,parser.parse(ls),dir);out.push(ls[k])}return out};
  for(let k=0;k<Math.min(lines.length,400);k++){
    if(!lines[k].trim())continue;
    const ls=lines.slice(),a=seq(ls,k,1);
    const kinds=a.map(t=>/^\.(?!\.)/.test(t)||/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i.test(t)?'scene':t[0]==='!'?'action':t[0]==='@'?'char':/^\(.*\)$/.test(t)?'par':'dia');
    // every Tab changes the line, and it comes round: all five elements (four for a line that reads INT./EXT. on its own,
    // which skips Dialogue: there it would look the same as a scene heading)
    const want=/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i.test(lines[k].trim().replace(/^[.!@]/,'').replace(/^\((.*)\)$/,'$1'))?4:5;
    const changes=a.every((t,j)=>t!==(j?a[j-1]:lines[k]));
    if(new Set(kinds).size!==want||!changes){stuck++;if(!ex)ex=lines[k]+' → '+a.join(' → ')}
    const b=seq(ls,k,1);if(b.join()!==a.join()&&want===5)round++;
  }
  ok(!stuck&&!round,'Tab takes every line through all five elements and round again, the same each time ('+stuck+' stuck, '+round+' not round'+(ex?': '+ex:'')+')');
}
ok(tools.retype('ROY DRAGE (O.S.)','par').t==='(ROY DRAGE (O.S.))'&&tools.retype('(ROY DRAGE (O.S.))','char').t==='@ROY DRAGE (O.S.)','nested parentheses survive a round trip');

// ============ 4. spell tokens ============
section('Spell-check word selection');
let toks=0,weird=0;for(const l of lines){for(const t of spell.tokens(l)){toks++;if(/\d|^-|-$/.test(t.word)||t.word.length<2)weird++}}
ok(weird===0,'tokens are clean words ('+toks+' words in the script)');
ok(spell.tokens('ROY DRAGE (O.S.)').length===0,'cues in capitals are not checked');
ok(spell.tokens('"I want $1,500," said Roy.').map(t=>t.word).join(',')==='want,said','numbers, money and names mid-sentence are skipped');

// ============ 5. PDF ============
section('PDF export, every option combination');
const itemsM=Object.assign(items.slice(),{meta:Object.fromEntries(Object.entries(s0.meta).map(([k,v])=>[k.toLowerCase(),v]))});
for(const o of [{},{contd:true},{sceneNums:true},{split:false},{contd:true,sceneNums:true,split:false}]){
  const pages=pdf.paginate(pdf.layout(items,o),o),ops=pdf.renderPages(itemsM,o).flat();
  const minX=Math.min(...ops.map(p=>p.x)),maxX=Math.max(...ops.map(p=>p.x+p.t.length*7.2)),maxLn=Math.max(...pages.flat().map(e=>e.ln));
  const lastKeep=pages.slice(0,-1).filter(p=>p.length&&p[p.length-1].r.keep).length;
  const lim=o.sceneNums?[79,562]:[108,540];
  ok(minX>=lim[0]-.1&&maxX<=lim[1]+.1&&maxLn<=53,JSON.stringify(o)+' -> '+pages.length+' pages, x '+minX.toFixed(0)+'..'+maxX.toFixed(0)+' pt, last line '+maxLn+', pages ending on a cue/slugline: '+lastKeep);
  if(lastKeep)ok(false,'a page ends with a slugline, cue or parenthetical');
}
const withContd=pdf.paginate(pdf.layout(items,{contd:true}),{contd:true});
const mores=withContd.flat().filter(e=>e.r.segs[0].t==='(MORE)').length,conts=withContd.flat().filter(e=>/\(CONT'D\)/.test(e.r.segs[0].t)).length;
ok(mores>0&&conts>=mores,'(MORE) at page bottoms ('+mores+') each continue with a NAME (CONT\'D) cue; '+conts+' (CONT\'D) cues in total');
const noContd=pdf.layout(items,{}).filter(r=>r.segs.some(s=>/\(CONT'D\)/.test(s.t))).length;
ok(noContd===0,'with the option off no (CONT\'D) is added');
const whole=pdf.paginate(pdf.layout(items,{split:false}),{split:false});const pg=new Map();whole.forEach((p,i)=>p.forEach(e=>pg.set(e.r,i)));
const rowsW=pdf.layout(items,{split:false});let broken=0;rowsW.forEach((r,i)=>{if(r.keepAll&&r.keepAll<=54&&new Set(rowsW.slice(i,i+r.keepAll).map(x=>pg.get(x))).size>1)broken++});
ok(broken===0,'"Break lines across pages" off keeps every paragraph and speech whole');
const bytes=pdf.buildPdf(itemsM,{contd:true,sceneNums:true});fs.writeFileSync(path.join(work,'sunset.pdf'),bytes);
ok(Buffer.from(bytes).toString('latin1').startsWith('%PDF-1.4')&&bytes.length>50000,'PDF written ('+bytes.length+' bytes, validated separately with qpdf)');
const first=Buffer.from(bytes).toString('latin1');ok(/SUNSET NIGHTS/.test(first)&&!/\*\*SUNSET/.test(first),'title page shows SUNSET NIGHTS without the asterisks');

// ============ 6. Binder, in a sandbox ============
section('Binder: autosave, backups, file manager, conflicts (real main.js code, temporary folder)');
const docs=fs.mkdtempSync(path.join(os.tmpdir(),'intext-docs-'));
// the stand-in Trash: removePath moves things here, like the real move_to_trash command
const trashDir=fs.mkdtempSync(path.join(os.tmpdir(),'intext-trash-')),trashed=[];let looseTrashOk=true;   // trashMovedLoose: whether the desktop app would let the original of a loose move go
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'intext-binder-')),cfg=fs.mkdtempSync(path.join(os.tmpdir(),'intext-cfg-'));
fs.writeFileSync(path.join(tmp,'SunsetNights.fountain'),fixture);
const src=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
const block=src.slice(src.indexOf('/* ---------- Binder, files and backups ---------- */'),src.indexOf('/* --- PDF export dialog --- */'));
const dr0=src.indexOf("var tab='s'"),dr1=src.indexOf('function renderDrawer');
const drawerBits=src.slice(dr0,dr1);                       // aliases + analyze(), the Characters tab logic

const els={},mkcl=()=>{const s=new Set();return {add:x=>s.add(x),remove:x=>s.delete(x),toggle:(x,f)=>{f===undefined?(s.has(x)?s.delete(x):s.add(x)):(f?s.add(x):s.delete(x));return s.has(x)},contains:x=>s.has(x)}};
const el=id=>els[id]||(els[id]={id,value:'',textContent:'',innerHTML:'',hidden:false,checked:false,style:{setProperty(){}},dataset:{},classList:mkcl(),listeners:{},
  addEventListener(t,f){(this.listeners[t]=this.listeners[t]||[]).push(f)},fire(t,ev={}){(this.listeners[t]||[]).forEach(f=>f.call(this,Object.assign({target:this,stopPropagation(){}},ev)))},
  setAttribute(){},focus(){},click(){},closest(){return null},querySelector(){return null},querySelectorAll(){return []},contains(){return false},getBoundingClientRect(){return {left:0,bottom:0}}});
const nfs={
  join:(a,b)=>path.join(a,b),baseName:p=>path.basename(p),
  exists:async p=>fs.existsSync(p),fileTime:async p=>{try{return fs.statSync(p).mtimeMs}catch(e){return 0}},fileSize:async p=>{try{return fs.statSync(p).size}catch(e){return -1}},readText:async p=>fs.readFileSync(p,'utf8'),writeText:async(p,t)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,t)},
  ensureDir:async p=>fs.mkdirSync(p,{recursive:true}),caseOnly:(a,b)=>a!==b&&a.toLowerCase()===b.toLowerCase(),
  // a Binder's Trash, like lib.rs binder_trash on Windows / Linux: what was trashed from inside the Binder (trashed: original paths)
  binderTrash:async b=>({supported:true,count:trashed.filter((t,i)=>t&&t.startsWith(b+path.sep)&&fs.existsSync(path.join(trashDir,i+1+' '+path.basename(t)))).length}),
  emptyBinderTrash:async b=>{let n=0;trashed.forEach((t,i)=>{const f=path.join(trashDir,i+1+' '+path.basename(t));if(t&&t.startsWith(b+path.sep)&&fs.existsSync(f)){fs.rmSync(f,{recursive:true});n++}});return n},
  renameFile:async(a,b)=>{if(a!==b&&a.toLowerCase()!==b.toLowerCase()&&fs.existsSync(b))throw new Error('“'+path.basename(b)+'” already exists there');fs.renameSync(a,b)},   // like native.js: never over another file
  trashMovedLoose:async(p,c)=>{if(!looseTrashOk)throw new Error('refused');trashed.push(p);fs.unlinkSync(p)},
  removePath:async p=>{trashed.push(p);fs.mkdirSync(trashDir,{recursive:true});fs.renameSync(p,path.join(trashDir,trashed.length+' '+path.basename(p)))},trashName:'Trash',copyFile:async(a,b)=>fs.copyFileSync(a,b),
  readJson:async(p,fb)=>{try{return JSON.parse(fs.readFileSync(p,'utf8'))}catch(e){return fb}},writeJson:async(p,o)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(o,null,2))},
  readBytes:async p=>{readCount[p]=(readCount[p]||0)+1;return new Uint8Array(fs.readFileSync(p))},writeBytes:async(p,b)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,b)},
  appConfigPath:async()=>cfg,documentPath:async()=>docs,
  pathKind:async p=>{if(!fs.existsSync(p))return null;return fs.statSync(p).isDirectory()?'dir':'file'},listDir:async p=>fs.readdirSync(p,{withFileTypes:true}).map(e=>({name:e.name,dir:e.isDirectory()})),
  readTreeRaw:(r,rel)=>nfs.readTree(r,rel),                  // main.js orders it (orderTree)
  readTree:async function rt(r,rel=''){const out=[];for(const e of fs.readdirSync(rel?path.join(r,rel):r,{withFileTypes:true})){if(e.name.startsWith('.'))continue;const x=rel?rel+'/'+e.name:e.name;
    if(e.isDirectory())out.push({name:e.name,rel:x,dir:true,children:await rt(r,x)});else if(/\.(fountain|md|markdown|txt)$/i.test(e.name))out.push({name:e.name,rel:x,dir:false})}
    return out.sort((a,b)=>(b.dir-a.dir)||a.name.localeCompare(b.name))},
};
const answers=[],asked=[],toasts=[],saved=[];
let docText='',marks=[],sizeMarks=[],colorMarks=[],fontsInstalled=[];
let edMode='fountain';
const lineAtP=pos=>{let from=0;for(const t of docText.split('\n')){if(pos<=from+t.length)return {from,to:from+t.length,text:t};from+=t.length+1}return {from,to:docText.length,text:''}};
const view={state:{doc:{toString:()=>docText,get length(){return docText.length},lineAt:lineAtP},selection:{main:{head:0}}},focus(){},posAtDOM:()=>0,
  dispatch(tr){if(tr.changes){const c=tr.changes,to=c.to===undefined?c.from:c.to;docText=docText.slice(0,c.from===undefined?0:c.from)+(c.insert||'')+docText.slice(c.from===undefined?docText.length:to)}}};
const fontStubs={
  fonts:[],loadFonts:async()=>{},installBytes:async(d,family,b,ext,source)=>{ctx.fonts.push({family,file:family+'.'+ext,source});fontsInstalled.push(family+':'+((source||{}).type||'file'))},
  installFontsource:async(d,id)=>{if(id==='gone')throw new Error('offline');ctx.fonts.push({family:id.toUpperCase(),file:id+'.woff2',source:{type:'fontsource',id}});fontsInstalled.push(id+':fontsource');return id},
  installGoogle:async(d,f)=>{ctx.fonts.push({family:f,file:f+'.woff2',source:{type:'google',family:f}});fontsInstalled.push(f+':google');return f},
  removeFont:async()=>{},searchFontsource:async()=>[],fontBytes:async()=>new Uint8Array([1,2,3]),
};
const tpStub=await import(pathToFileURL(path.join(root,'src/titlepage.js')).href);   // title page checks (main.js titleChecks)
const auditStub=await import(pathToFileURL(path.join(root,'src/audit.js')).href);   // the structure audit's pure parts
const cardsStub=await import(pathToFileURL(path.join(root,'src/cards.js')).href);   // the card list and board helpers main.js uses
const colorsStub=await import(pathToFileURL(path.join(root,'src/colors.js')).href);   // the palette, scene and comment colors
const commentsStub=await import(pathToFileURL(path.join(root,'src/comments.js')).href);
const parserStub=await import(pathToFileURL(path.join(root,'src/parser.js')).href);
const readCount={};          // how often each file was read (backups needn't re-read unchanged pictures)
const limitsStub=await import(pathToFileURL(path.join(root,'src/limits.js')).href);   // the safety limits, as they are
const ctx=vm.createContext(Object.assign({
  console,addEventListener(){},removeEventListener(){},setTimeout,clearTimeout,Date,JSON,Promise,Object,Array,Set,Map,String,Math,Error,RegExp,Uint8Array,File,
  $:el,ed:el('ed'),body:{classList:mkcl()},root:{classList:mkcl(),dataset:{}},document:{querySelectorAll:()=>[],querySelector:q=>el('q:'+q),addEventListener(){},hidden:false,createElement:tag=>tag==='canvas'?{getContext:()=>({measureText:s=>({width:6*String(s).length})})}:el('tmp'+Math.random())},window:{addEventListener(){}},getComputedStyle:()=>({fontWeight:'400',fontSize:'12px',fontFamily:'x'}),
  KEY:'k',TKEY:'t',mobile:false,items:[],confirmNew:false,view,aliases:{},loadAl(){},saveAl(){},renderDrawer(){},
  esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),store:(()=>{const m=new Map();return (k,v)=>v===undefined?(m.has(k)?m.get(k):null):void m.set(k,v)})(),
  toast:(t)=>toasts.push(t),save:(n,d)=>saved.push(n),showCtx(){},ask:async o=>{asked.push(o.title);return answers.length?answers.shift():null},
  ...cardsStub,...colorsStub,findComments:commentsStub.findComments,setCommentColors(){},recolor:{of:()=>null},commentInitials:t=>{const m=/^([\p{L}\p{N}.\-]{1,6}): /u.exec(t||'');return m?m[1]:''},
  getItems:st=>parserStub.parse(String(st&&st.doc!=null?st.doc.toString():'').split('\n')),...tpStub,...auditStub,getPreamble:()=>null,setTitleFlags(){},setShowFlags(){},wireShelf(){},chooseBinder:async(name,list)=>{asked.push('move:'+name+':'+list.length);const a=answers.length?answers.shift():null;return a===null||a===undefined?null:typeof a==='object'?a:{to:a,copy:false}},   // (the panel answers {to, copy})
  isNative:()=>true,isTauri:()=>true,isWeb:()=>false,pickFolder:async()=>tmp,pickFile:async()=>null,saveAs:async(o,data)=>{const p=path.join(tmp,'..',o.name);fs.writeFileSync(p,data);saved.push(p);return p},
  getKey:keysM.getKey,keyText:keysM.display,matches:keysM.matches,
  diffLines:diffM.diffLines,wordDiff:diffM.wordDiff,hunks:diffM.hunks,diffStats:diffM.stats,backupTime:diffM.backupTime,
  ...epM,importFile:imp.importFile,splitMeta:meta.splitMeta,liftSubtitle:meta.liftSubtitle,joinMeta:meta.joinMeta,draftDate:meta.draftDate,draftDateLike:meta.draftDateLike,plain:meta.plain,buildPack:pack.buildPack,
  pictureSize:async()=>[300,200],toJpeg:async b=>b,mimeOf:n=>/\.png$/i.test(n)?'image/png':'image/jpeg',
  optimizeImage:async(b,n)=>(ctx.__opt?ctx.__opt(b,n):{bytes:b,name:n,changed:false,before:b.length,after:b.length}),
  resetDoc:(v,t,m)=>{docText=t;edMode=m||'fountain'},EditorView:{scrollIntoView:()=>({})},setImageHost(){},refreshImages:{of:()=>({})},jpegInfo:pdf.jpegInfo,URL,Blob,TextDecoder,TextEncoder,
  Image:class{set src(v){setTimeout(()=>this.onload&&this.onload(),0)}get naturalWidth(){return 300}get naturalHeight(){return 200}},getFontMarks:()=>marks.map(m=>({...m})),setFontMarks:(v,m)=>{marks=(m||[]).map(x=>({...x}))},getSizeMarks:()=>sizeMarks.map(m=>({...m})),setSizeMarks:(v,m)=>{sizeMarks=(m||[]).map(x=>({...x}))},getColorMarks:()=>colorMarks.map(m=>({...m})),setColorMarks:(v,m)=>{colorMarks=(m||[]).filter(x=>x&&colorsStub.COLORS.includes(x.color)).map(x=>({...x}))},applyColor:(v,from,to,color)=>{colorMarks=colorMarks.filter(m=>m.to<=from||m.from>=to);if(color)colorMarks.push({from,to,color,text:docText.slice(from,to)})},applySize:(v,from,to,size)=>{sizeMarks=sizeMarks.filter(m=>m.to<=from||m.from>=to);if(size)sizeMarks.push({from,to,size,text:docText.slice(from,to)})},applyFont:(v,from,to,font)=>{marks.push({from,to,font,text:docText.slice(from,to)})},refreshSpell:{of:()=>({})},
  tokens:spell.tokens,isMisspelled:spell.isMisspelled,suggest:spell.suggest,setDict:spell.setDict,getDict:spell.getDict,addWord:spell.addWord,removeWord:spell.removeWord,inDict:spell.inDict,ignoreWord:spell.ignoreWord,ensureEngine:async()=>{},requestIdleCallback:undefined,
  navigator:{platform:'Linux',userAgent:''},guessLocation:sun.guessLocation,shelfHtml:shelfM.shelfHtml,isScriptPath:shelfM.isScriptPath,rememberKind:shelfM.rememberKind,loadPdf:async()=>pdf,updateStats(){},pageCount:parser.pageCount,
},nfs,fontStubs));
Object.assign(ctx,{MAX_TEXT:limitsStub.MAX_TEXT,MAX_PICTURE:limitsStub.MAX_PICTURE,MAX_FONT:limitsStub.MAX_FONT,MAX_IMPORT:limitsStub.MAX_IMPORT,TREE_FILES:limitsStub.TREE_FILES,TREE_DIRS:limitsStub.TREE_DIRS,tooBig:limitsStub.tooBig});
vm.runInContext('function sync(){items=__parse(view.state.doc.toString().split("\\n"));items.meta=lowerMeta()}',Object.assign(ctx,{__parse:parser.parse}));
vm.runInContext(drawerBits.replace(/\bstore\b/g,'store'),ctx);
vm.runInContext(block,ctx);
const C=n=>vm.runInContext(n,ctx);                          // read a sandbox variable
const call=async(code)=>vm.runInContext(code,ctx);
const readB=(p)=>fs.readFileSync(path.join(tmp,p),'utf8'),has=p=>fs.existsSync(path.join(tmp,p)),ls=d=>fs.existsSync(path.join(tmp,d))?fs.readdirSync(path.join(tmp,d),{withFileTypes:true}).filter(e=>e.isFile()).map(e=>e.name):[];   // files only (backups/ has styles/ and files/ folders)

// -- open the binder
await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);
ok(C('binder')===tmp&&C('fileRel')==='SunsetNights.fountain','binder opened, the only script opens automatically');
ok(has('.binder/binder.json')&&['backups','fonts','styles'].every(d=>has('.binder/'+d)),'.binder created with backups, fonts and styles inside');
ok(C('meta.Title')==='**SUNSET NIGHTS**'&&el('tTitle').textContent==='SUNSET NIGHTS'&&el('tBy').textContent==='Written by Paul Moore','the header title box shows the title without asterisks, then "Written by Paul Moore"');
ok(docText===s0.body&&!/^Title:/m.test(docText.slice(0,200)),'the editor holds the script only, with no title page in it');
ok(ls('.binder/backups').length===1,'a backup of the script as opened was taken at once ('+ls('.binder/backups')[0]+')');

// -- autosave
docText+='\nMASON\nOne more line, added in the editor.\n';await call('sync();queueSave()');await call('flush()');
let onDisk=readB('SunsetNights.fountain');
{
  await call('openCompare()');
  ok(!el('cmpd').hidden&&/One more line, added in the editor\./.test(el('cmpOut').innerHTML)&&/class="cmpl add"/.test(el('cmpOut').innerHTML)&&/\+\d+ lines/.test(el('cmpStat').textContent),'Compare With a Backup shows the line added since the backup ('+el('cmpStat').textContent+')');
  ok(/cmpskip/.test(el('cmpOut').innerHTML),'and folds the long unchanged stretches away');
  await call('closeCompare()');
}
const diff=onDisk.split('\n').filter((l,i,a)=>!fixture.split('\n').includes(l));
ok(onDisk.startsWith('Title:\n    **SUNSET NIGHTS**\nCredit: Written by\nAuthor: Paul Moore\nDraft date: ')&&/Contact:\n    paul@thepaulmoore.com\n    \(703\) 474-4144\n\n>1 BAD HEIST</.test(onDisk),'autosave rewrote the file with the title page layout intact');
const d=new Date();ok(onDisk.includes('Draft date: '+(d.getMonth()+1)+'/'+d.getDate()+'/'+d.getFullYear()),'Draft date set to today, still in M/D/YYYY ('+onDisk.match(/Draft date: (.*)/)[1]+')');
ok(diff.length===3,'only the draft date and the three added lines differ from the original ('+diff.length+' differing lines)');
await sleep(1100);await call('backup()');await sleep(30);ok(ls('.binder/backups').length===2,'a changed script gets a new timecoded backup');
await call('backup()');ok(ls('.binder/backups').length===2,'an unchanged script does not');

// -- header edits
// the title page panel: fields are found by data-k; typing fires input on the panel
const tpIn=(k,v,tag='INPUT')=>el('tpF').fire('input',{target:{dataset:{k},value:v,tagName:tag,style:{}}});
await call('fillTitlePanel()');ok(/data-k="Title"/.test(el('tpF').innerHTML)&&el('tpF').innerHTML.indexOf('data-k="Subtitle"')>el('tpF').innerHTML.indexOf('data-k="Title"')&&el('tpF').innerHTML.indexOf('data-k="Subtitle"')<el('tpF').innerHTML.indexOf('data-k="Credit"'),'the panel lists the title page fields, Subtitle right below Title');
ok(!/data-k="Draft date"/i.test(el('tpF').innerHTML)&&/data-k="Contact"/.test(el('tpF').innerHTML)&&/paul@thepaulmoore\.com\n\(703\)/.test(el('tpF').innerHTML),'no Draft date field; multi-line Contact is shown in a text box with its lines');
const ti={set value(v){tpIn('Title',v,'TEXTAREA')}};ti.value='Sunset Nights II';
ok(C('meta.Title')==='**Sunset Nights II**','editing the title keeps its bold wrapper');
ti.value='';ok(C('meta.Title')==='','clearing the title leaves the field empty');
ti.value='SUNSET NIGHTS';await call('flush()');ok(/^Title:\n    \*\*SUNSET NIGHTS\*\*\n/.test(readB('SunsetNights.fountain')),'restoring it writes the original layout back');
tpIn('Subtitle','A Heist Story');await call('flush()');
ok(/^Title:\n    \*\*SUNSET NIGHTS\*\*\nSubtitle: A Heist Story\nCredit: Written by\n/.test(readB('SunsetNights.fountain')),'a new Subtitle is written right after the Title');
tpIn('Subtitle','');await call('flush()');ok(!/Subtitle/.test(readB('SunsetNights.fountain')),'emptying a field leaves it off the title page');

// -- new scripts, renaming from the title
await call("newScriptIn('')");await sleep(40);
ok(C('fileRel')==='Untitled.fountain'&&has('Untitled.fountain')&&C('autoNamed')===true,'new script created as Untitled.fountain');
await call("newScriptIn('')");ok(C('fileRel')==='Untitled 2.fountain','a second one never overwrites the first (Untitled 2)');
await call("mset('Title','Night Shift')");await call('queueSave()');await call('maybeRename()');
ok(C('fileRel')==='Night Shift.fountain'&&!has('Untitled 2.fountain')&&has('Night Shift.fountain'),'an app-made script is renamed from its title');
ok(/^Title: Night Shift\n/.test(readB('Night Shift.fountain')),'and its title page was written');

// -- file manager
answers.push('Drafts');await call("newFolder('')");ok(has('Drafts')&&fs.statSync(path.join(tmp,'Drafts')).isDirectory(),'new folder');
await call("openScript('SunsetNights.fountain')");await sleep(30);
await call("applyFont(view,0,5,'Special Elite')");await call('queueSave()');await call('flush()');
ok(has('.binder/styles/SunsetNights.fountain.json'),'font styling saved next to the script, not in it');
{
  const before=readB('SunsetNights.fountain');
  answers.push(true);await call("applySizeTo(10,25,1.5)");await call('flush()');   // the first size change asks first (page count)
  const st=JSON.parse(readB('.binder/styles/SunsetNights.fountain.json'));
  ok(Array.isArray(st.sizes)&&st.sizes.length===1&&st.sizes[0].size===1.5&&st.sizes[0].from===10&&st.fonts.length===1,'a text size is saved in the same .binder/styles file as the fonts');
  ok(readB('SunsetNights.fountain')===before,'the .fountain file itself is unchanged by a text size');
  await call("applySizeTo(10,25,1)");await call('flush()');
  ok(JSON.parse(readB('.binder/styles/SunsetNights.fountain.json')).sizes.length===0,'Default size removes it again');
}
await call("moveItem('SunsetNights.fountain','Drafts')");
ok(!has('SunsetNights.fountain')&&has('Drafts/SunsetNights.fountain')&&C('fileRel')==='Drafts/SunsetNights.fountain','moving a script into a folder works and the open script follows it');
ok(has('.binder/styles/Drafts__SunsetNights.fountain.json')&&!has('.binder/styles/SunsetNights.fountain.json'),'its font styling moved with it');
answers.push('Archive');await call("renameItem('Drafts',true)");
ok(has('Archive/SunsetNights.fountain')&&!has('Drafts')&&C('fileRel')==='Archive/SunsetNights.fountain'&&has('.binder/styles/Archive__SunsetNights.fountain.json'),'renaming a folder updates the open script and its styling');
await call("duplicateItem('Archive/SunsetNights.fountain')");ok(has('Archive/SunsetNights copy.fountain'),'duplicate -> "SunsetNights copy"');
let threw='';try{await call("moveItem('Archive','Archive/x',true)")}catch(e){threw=e.message}ok(/into itself/.test(threw),'a folder cannot be moved into itself');
answers.push('x');await call("newFolder('Archive')").catch(()=>{});
const tr=await nfs.readTree(tmp);ok(tr.some(n=>n.dir&&n.name==='Archive'&&n.children.length>=2),'tree lists the folder with its scripts, hides .binder');
ok(!JSON.stringify(tr).includes('.binder'),'.binder never shows in the Scripts tab');

// -- external changes (shared binder)
const p=path.join(tmp,'Archive/SunsetNights.fountain');
const theirs=fs.readFileSync(p,'utf8').replace('Paul Moore','Pat Writer');fs.writeFileSync(p,theirs);
await call('checkExternal()');ok(C("meta.Author")==='Pat Writer'&&toasts.some(t=>/outside InText/.test(t)),'an outside change is picked up when nothing is unsaved');
docText+='\nMY EDIT.\n';await call('sync();queueSave()');
fs.writeFileSync(p,theirs.replace('Pat Writer','Sam Other'));
answers.push('both');await call('flush()');await sleep(20);
ok(asked.includes('This screenplay changed outside InText'),'unsaved edits plus an outside change ask what to do');
ok(ls('Archive').some(f=>/my version/.test(f))&&fs.readFileSync(p,'utf8').includes('Sam Other')&&C('meta.Author')==='Sam Other','"Keep both" saved my version as a copy and loaded theirs');
docText+='\nEDIT TWO.\n';await call('sync();queueSave()');fs.writeFileSync(p,fs.readFileSync(p,'utf8')+'\nOUTSIDE.\n');
answers.push(null);await call('flush()');ok(C('dirty')===true&&!fs.readFileSync(p,'utf8').includes('EDIT TWO'),'cancelling keeps my edits and writes nothing');
answers.push('mine');await call('flush()');ok(fs.readFileSync(p,'utf8').includes('EDIT TWO')&&!fs.readFileSync(p,'utf8').includes('OUTSIDE.'),'"Keep mine" overwrites');
// own writes are never mistaken for outside changes
const before=toasts.length;await call('checkExternal()');ok(toasts.length===before,'our own save does not trigger "changed outside"');

// -- never losing the last few seconds (the journal) and failed saves
{
  const sp=path.join(tmp,'Archive/SunsetNights.fountain');
  docText+='\nTYPED JUST BEFORE A CRASH.\n';await call('sync();queueSave();journal()');
  const jk='fountain:unsaved:'+sp,j=JSON.parse(C('store')(jk)||'null');
  ok(j&&j.t.includes('TYPED JUST BEFORE A CRASH.'),'unsaved changes are kept in the journal until the file is saved');
  await call('clearTimeout(saveT);dirty=false');                                   // "crash": the save never happens
  answers.push('restore');await call("setScript('Archive/SunsetNights.fountain',"+JSON.stringify(fs.readFileSync(sp,'utf8'))+",false)");await sleep(30);
  ok(asked.includes('Unsaved changes found')&&docText.includes('TYPED JUST BEFORE A CRASH.')&&C('dirty')===true,'reopening the file offers them back, and Restore puts them in the editor');
  await call('flush()');ok(fs.readFileSync(sp,'utf8').includes('TYPED JUST BEFORE A CRASH.')&&!C('store')(jk),'once saved, the journal is cleared');
  // a save that fails: said once, retried, the journal keeps the text; when it works again, "Saved"
  const realWrite=ctx.writeText;ctx.writeText=async()=>{throw new Error('No space left on device')};
  docText+='\nWRITTEN ON A FULL DISK.\n';await call('sync();queueSave()');
  await call('flush().catch(saveFailedNow)');
  ok(toasts.some(t=>/Couldn’t save: No space left on device/.test(t))&&JSON.parse(C('store')(jk)).t.includes('FULL DISK')&&C('dirty')===true,'a failed save says so, keeps the text in the journal and stays unsaved');
  ctx.writeText=realWrite;await call('clearTimeout(retryT);flush()');
  ok(toasts[toasts.length-1]==='Saved'&&fs.readFileSync(sp,'utf8').includes('FULL DISK')&&!C('store')(jk),'when saving works again it says Saved and clears the journal');
  // "keep the file as it is": the unsaved text goes to Backups instead
  docText+='\nNOT WANTED.\n';await call('sync();queueSave();journal();clearTimeout(saveT);dirty=false');
  answers.push('keep');await call("setScript('Archive/SunsetNights.fountain',"+JSON.stringify(fs.readFileSync(sp,'utf8'))+",false)");await sleep(40);
  ok(!docText.includes('NOT WANTED.')&&ls('.binder/backups').some(f=>f.startsWith('Archive - SunsetNights ')&&fs.readFileSync(path.join(tmp,'.binder/backups',f),'utf8').includes('NOT WANTED.'))&&!C('store')(jk),'"Keep the file as it is" leaves the file alone and keeps the unsaved text in Backups');
  ok(await call("listBackups()").then(l=>l.some(b=>fs.readFileSync(path.join(tmp,'.binder/backups',b.name),'utf8').includes('NOT WANTED.'))),'named like any backup, so Compare With a Backup lists it');
  ok(C('backupTime')('Archive - SunsetNights unsaved 2026-12-01 10-00-00.fountain','Archive - SunsetNights','.fountain')!==null,'(and kept text an older InText named "… unsaved …" is still listed)');
}
// -- sync conflict copies
fs.writeFileSync(path.join(tmp,"SunsetNights (Pat's conflicted copy 2026-12-13).fountain"),'x');
ok(C('CONFLICT').test("SunsetNights (Pat's conflicted copy 2026-12-13).fountain")&&C('CONFLICT').test('a.sync-conflict-20261213-101010-ABC.fountain')&&!C('CONFLICT').test('Untitled 2.fountain'),'sync services\' conflict copies are recognised');
ok(/class="cfl"/.test(C("treeHtml([{name:\"SunsetNights (Pat's conflicted copy 2026-12-13).fountain\",rel:'c.fountain'}],0)")),'and marked ! in the Binder tab');
fs.unlinkSync(path.join(tmp,"SunsetNights (Pat's conflicted copy 2026-12-13).fountain"));

ok(/const tmp=path\.slice\(0,cut\)\+'\.'\+path\.slice\(cut\)\+'\.saving';\s*await writeTextFile\(tmp,text\);\s*await rename\(tmp,path\);/.test(fs.readFileSync(path.join(root,'src/native.js'),'utf8')),'saves go to a hidden .saving file first, which then replaces the real file in one step');
ok(fs.existsSync(path.join(root,'docs/FILE-FORMAT.md'))&&/"version": 1/.test(fs.readFileSync(path.join(root,'docs/FILE-FORMAT.md'),'utf8'))&&C('BINDER_FORMAT')===1,'the Binder format is documented, and the code and the documentation agree on its number');
// -- the Binder format: a Binder from a newer InText, and fields this version doesn't know
{
  const nb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-newer-'));
  fs.mkdirSync(path.join(nb,'.binder/styles'),{recursive:true});
  fs.writeFileSync(path.join(nb,'A.fountain'),'INT. ROOM - DAY\n\nHello.\n');
  fs.writeFileSync(path.join(nb,'.binder/binder.json'),JSON.stringify({app:'InText',version:2,created:'2027-01-01'}));
  fs.writeFileSync(path.join(nb,'.binder/dictionary.json'),'{"future":"shape"}');               // valid for a newer InText, odd for this one
  fs.writeFileSync(path.join(nb,'.binder/styles/A.fountain.json'),JSON.stringify({fonts:[],sizes:[],highlights:[{from:0,to:3,c:'red'}]})   /* (a field this version doesn't know) */);
  answers.push(null);await call('openBinder('+JSON.stringify(nb)+')');await sleep(30);
  ok(asked.includes('This Binder is from a newer InText')&&C('binder')===tmp,'a Binder from a newer InText asks first; saying no leaves the open Binder as it was');
  answers.push(true);await call('openBinder('+JSON.stringify(nb)+')');await sleep(60);
  ok(C('binder')===nb&&fs.readFileSync(path.join(nb,'.binder/dictionary.json'),'utf8')==='{"future":"shape"}'&&!fs.existsSync(path.join(nb,'.binder/repaired')),'opening it anyway leaves its .binder alone (nothing "repaired")');
  await call("applyFont(view,0,3,'Special Elite')");await call('queueSave()');await call('flush()');
  const st=JSON.parse(fs.readFileSync(path.join(nb,'.binder/styles/A.fountain.json'),'utf8'));
  ok(st.fonts.length===1&&Array.isArray(st.highlights)&&st.highlights[0].c==='red','saving styling keeps fields a newer InText wrote');
  ok(JSON.parse(fs.readFileSync(path.join(nb,'.binder/binder.json'),'utf8')).version===2,'and the Binder keeps its newer format number');
  // the upgrade path: pretend this InText knows format 3, with a migration from 2 to 3
  await call("BINDER_FORMAT=3;MIGRATIONS[2]=async function(d){await writeJson(join(d,'upgraded.json'),{ok:true})}");
  await call('openBinder('+JSON.stringify(nb)+')');await sleep(60);
  ok(fs.existsSync(path.join(nb,'.binder/upgraded.json'))&&JSON.parse(fs.readFileSync(path.join(nb,'.binder/binder.json'),'utf8')).version===3&&fs.readdirSync(path.join(nb,'.binder')).some(f=>/^migrated /.test(f)),'an older Binder is upgraded on opening, with its old files copied aside first');
  await call("BINDER_FORMAT=1;MIGRATIONS={}");
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(60);
  ok(C('binder')===tmp&&C('binderNewer')===false,'back in a format-1 Binder, everything works as before');
}

// -- Windows line endings
fs.writeFileSync(path.join(tmp,'Win.fountain'),fixture.replace(/\n/g,'\r\n'));
await call("openScript('Win.fountain')");await sleep(20);docText+='\nx\n';await call('sync();queueSave()');await call('flush()');
ok(/\r\n/.test(readB('Win.fountain'))&&!/[^\r]\n/.test(readB('Win.fountain')),'a CRLF file is saved with CRLF line endings');

// -- dictionaries
fs.writeFileSync(path.join(tmp,'.binder/dictionary.json'),JSON.stringify(['aaa']));await call('loadDicts()');
fs.writeFileSync(path.join(tmp,'.binder/dictionary.json'),JSON.stringify(['aaa','bbb']));          // someone else adds "bbb"
await call("addToDict('binder','ccc')");await sleep(20);
ok(JSON.stringify(JSON.parse(readB('.binder/dictionary.json')))==='["aaa","bbb","ccc"]','adding a word keeps words others added meanwhile');
await call("dropFromDict('binder','aaa')");await sleep(20);
ok(!JSON.parse(readB('.binder/dictionary.json')).includes('aaa')&&JSON.parse(readB('.binder/dictionary.json')).includes('bbb'),'removing a word really removes it');
await call("addToDict('central','zzz')");await sleep(20);ok(JSON.parse(fs.readFileSync(path.join(cfg,'dictionary.json'),'utf8')).includes('zzz'),'Central Dictionary written to the app config folder');

// -- sharing
await call("openScript('Archive/SunsetNights.fountain')");await sleep(30);
ctx.fonts.length=0;ctx.fonts.push({family:'Special Elite',file:'se.woff2',source:{type:'fontsource',id:'special-elite'}},{family:'Handmade',file:'hm.ttf',source:{type:'file'}});
marks=[{from:0,to:5,font:'Special Elite',text:docText.slice(0,5)},{from:6,to:9,font:'Handmade',text:docText.slice(6,9)}];
await call('getDict("binder")');el('pFiles').checked=false;
await call('openPackDialog()');ok(/2 fonts \(1 from Fontsource, 0 from Google Fonts, 1 installed from files\)/.test(el('packInfo').textContent)&&el('packFilesRow').hidden===false,'pack dialog summarises fonts by source and offers the font-file option');
saved.length=0;await call('sharePack()');const packPath=saved.find(f=>/yeetbin$/.test(f));
const pbytes=new Uint8Array(fs.readFileSync(packPath)),rp=pack.readPack(pbytes);
ok(rp&&rp.name==='SunsetNights.fountain'&&rp.text.startsWith('Title:'),'pack is a zip holding the .fountain and intext.json');
ok(rp.manifest.fonts.length===2&&rp.manifest.fonts[0].source.id==='special-elite'&&Object.keys(rp.fontFiles).length===0,'fonts are referenced by source and no font files are copied by default');
ok(rp.text===fs.readFileSync(path.join(tmp,'Archive/SunsetNights.fountain'),'utf8').replace(/Draft date: .*/,m=>rp.text.match(/Draft date: .*/)[0]),'the script inside is the file itself (apart from the freshly stamped draft date)');
// receive it: offline for one font, dictionary words accepted
ctx.fonts.length=0;marks=[];answers.length=0;answers.push(true);
ok(/SunsetNights\.yeetbin$/.test(packPath),'Yeet Binder saves a .yeetbin file');
const rcv=await imp.importFile(new File([pbytes],'SunsetNights.yeetbin'));
ok(rcv.pack&&rcv.pack.manifest.script==='SunsetNights.fountain','importer recognises a pack and hands it over whole');
ok((await imp.importFile(new File([pbytes],'Old name.intextpack'))).pack,'an InText Pack from before 0.33 (.intextpack) still opens: files are recognised by their contents');
await call('loadFile(new File([Uint8Array.from(__p)],"SunsetNights.intextpack"))'.replace('__p','['+Array.from(pbytes).join(',')+']'));await sleep(40);
ok(fontsInstalled.includes('special-elite:fontsource')&&has('.binder/styles/Archive__SunsetNights 2.fountain.json'),'receiving it installs referenced fonts and writes the styling for the new script');
ok(/Not available, shown in the default font: Handmade/.test(toasts[toasts.length-1]||''),'a font that was installed by hand (not shared) is reported, not silently dropped');
ok(C('fileRel')==='Archive/SunsetNights 2.fountain'&&has('Archive/SunsetNights 2.fountain')&&C('meta.Title')==='**SUNSET NIGHTS**','the pack arrives as a NEW script beside the open one, never replacing anything');
// without InText the .fountain still opens: simulate by unzipping
ok(pack.readPack(new Uint8Array([1,2,3]))===null,'a non-zip is not mistaken for a pack');

// -- Characters tab on the real script

// ============ 7. new in this round: Markdown notes, .binder, pictures ============
section('Markdown tokenizer (standard Markdown only)');
{
  const b=mdm.mdBlocks(['# Title','','Para with *it*','===','','> quote','- item','1. one','```js','# not a heading','```','---','Setext two','---','end']);
  const ty=b.map(x=>x.type+(x.lvl||'')).join(' ');
  ok(ty==='h1 blank h1 hmark blank q li li code code code hr h2 hmark p','block types: ATX and Setext headings, quote, lists, fenced code (# inside is not a heading), rule ('+ty+')');
  const t='A **bold** and *it* with `co*de*` and [lnk](http://a.b "t") snake_case_name _ok_ https://x.y/z',r=mdm.mdInline(t),cls=c=>r.filter(x=>x.cls===c).map(x=>t.slice(x.from,x.to));
  ok(cls('b')[0]==='bold'&&cls('i').join()==='it,ok'&&cls('c')[0]==='co*de*','bold, italic and code found; nothing inside code is emphasis');
  ok(!r.some(x=>t.slice(x.from,x.to).includes('case')&&x.cls==='i'),'underscores inside a word are not emphasis');
  ok(cls('a')[0]==='lnk'&&cls('lu').some(u=>u.startsWith('http://a.b'))&&cls('u').includes('https://x.y/z')&&!cls('u').some(u=>u.startsWith('http://a.b')),'link text, link address (lu: hidden with the brackets off the line being edited) and bare URLs (u: always shown)');
  ok(r.every((x,i)=>i===0||r[i-1].to<=x.from),'ranges are sorted and never overlap');
  ok(mdm.mdSkip(t).map(x=>t.slice(x.from,x.to)).includes('co*de*'),'spell check skips code and addresses');
  const readme=fs.readFileSync(path.join(root,'README.md'),'utf8').split('\n'),rb=mdm.mdBlocks(readme);
  ok(rb.length===readme.length&&rb.every(x=>x.type!=='code'||true),'the project README parses one entry per line ('+readme.length+' lines)');
}
section('Picture lines in the parser');
{
  const it=parser.parse(['INT. A - DAY','','[[image: Sunset beach.jpg]]','','Text.','','[[just a note]]']);
  ok(it[2].type==='image'&&it[2].text==='Sunset beach.jpg'&&it[6].type==='note','[[image: name]] is a picture, any other [[...]] stays a note');
}
section('.binder folder');
ok(!has('.intext')&&has('.binder/binder.md'),'the folder is .binder and holds binder.md');
{
  const md=readB('.binder/binder.md');
  ok(/configuration folder/i.test(md)&&['backups/','fonts/','styles/','images/','dictionary.json','binder.json'].every(k=>md.includes('`'+k+'`')),'binder.md says it is the configuration folder and lists what each item configures');
  ok(has('.binder/images')&&has('.binder/backups'),'images folder is created with the others');
  fs.writeFileSync(path.join(tmp,'.binder/binder.md'),'# my own notes\n');await call('initBinderDir()');await call('initBinderDir()');
  ok(/^# my own notes\n\nAdded by InText 0\.40: `backups\/styles\/`[^\n]*\n$/.test(readB('.binder/binder.md')),'an existing binder.md is never overwritten: what InText keeps that\'s new since is added at its end, once');
  const old=fs.mkdtempSync(path.join(os.tmpdir(),'intext-legacy-'));fs.mkdirSync(path.join(old,'.intext'));fs.writeFileSync(path.join(old,'.intext/dictionary.json'),'["kept"]');
  const keep=C('binder');await call('binder='+JSON.stringify(old));await call('initBinderDir()');await call('binder='+JSON.stringify(keep));
  ok(!fs.existsSync(path.join(old,'.intext'))&&fs.readFileSync(path.join(old,'.binder/dictionary.json'),'utf8')==='["kept"]'&&fs.existsSync(path.join(old,'.binder/binder.md')),'a folder from an earlier version (.intext) is renamed to .binder with its contents');
  ok(!JSON.stringify(await nfs.readTree(tmp)).includes('.binder'),'.binder never shows in the Scripts tab');
}

section('Markdown notes: open, edit, save, rename');
{
  fs.writeFileSync(path.join(tmp,'Ideas.md'),'Title: not a title page\n\n# Plan\n\nSome *text*.\n');fs.writeFileSync(path.join(tmp,'old.txt'),'plain text\n');
  const names=JSON.stringify(await nfs.readTree(tmp));ok(names.includes('Ideas.md')&&names.includes('old.txt'),'the Scripts tab lists .md and .txt files');
  {const ob=fs.mkdtempSync(path.join(os.tmpdir(),'intext-order-'));
   for(const f of ['Notes.md','Episode.fountain','Episode 10.fountain','Characters/Maya.md','Characters/Zed.fountain','Characters/Old.fountain','Episode 2.fountain','zzz.txt','Act One/x.md'])
     {fs.mkdirSync(path.dirname(path.join(ob,f)),{recursive:true});fs.writeFileSync(path.join(ob,f),'x')}
   const t=await ctx.readTree(ob),names=ns=>ns.map(n=>n.name).join('|');
   ok(names(t)==='Episode.fountain|Episode 2.fountain|Episode 10.fountain|Act One|Characters|Notes.md|zzz.txt'&&names(t.find(n=>n.name==='Characters').children)==='Old.fountain|Zed.fountain|Maya.md','the Binder tab lists screenplays first (2 before 10), then folders, then notes, in every folder');}
  await call("openScript('Ideas.md')");await sleep(20);
  ok(C('mdMode')===true&&edMode==='md','a .md file opens in the Markdown editor variant');
  ok(docText==='Title: not a title page\n\n# Plan\n\nSome *text*.\n','nothing is split off: a note has no title page, even if it starts like one');
  docText+='More.\n';await call('sync();queueSave()');await call('flush()');
  ok(readB('Ideas.md')==='Title: not a title page\n\n# Plan\n\nSome *text*.\nMore.\n','saved exactly as typed (no draft date, no title page rewrite)');
  ok(ls('.binder/backups').some(f=>/^Ideas .*\.md$/.test(f)),'its backups keep the .md extension');
  answers.length=0;answers.push('Plans');await call("renameItem('Ideas.md',false)");
  ok(has('Plans.md')&&!has('Ideas.md')&&C('fileRel')==='Plans.md','renaming a note keeps its .md extension');
  await call("duplicateItem('Plans.md')");ok(has('Plans copy.md'),'duplicating keeps the extension');
  await call("newNoteIn('')");ok(has('Notes/Untitled note.md')&&C('fileRel')==='Notes/Untitled note.md'&&C('mdMode')===true,'New note at the top of the Binder makes Notes › Untitled note.md');
  await call("toScreenplay('Plans.md')");await sleep(20);
  ok(has('Plans.fountain')&&C('mdMode')===false&&edMode==='fountain'&&has('Plans.md'),'"Make a screenplay copy" writes a .fountain and switches back to the screenplay editor, leaving the note alone');
  await call('loadFile(new File(["# Hi there\\n"],"Imported.md"))');await sleep(30);
  ok(has('Imported.md')&&C('mdMode')===true&&docText==='# Hi there\n','opening a .md file imports it as a note');
  await call('loadFile(new File(["just words\\n"],"Words.txt"))');await sleep(30);
  ok(has('Words.txt')&&C('mdMode')===true,'.txt files open as notes too');
  await call("openScript('Archive/SunsetNights.fountain')");await sleep(30);
  ok(C('mdMode')===false&&edMode==='fountain'&&/^Title:/.test(readB('Archive/SunsetNights.fountain')),'going back to a screenplay restores the screenplay editor');
}

section('Pictures');
const jpg=new Uint8Array(fs.readFileSync(path.join(here,'fixtures/pixel.jpg')));
{
  ctx.pickFile=async()=>({file:new File([jpg],'Sunset beach.jpg'),path:'x'});
  await call("newScriptIn('')");                              // a script of its own, so the real screenplay above stays untouched
  docText='INT. KITCHEN - DAY\n\nSome action here.';await call('sync()');
  await call('insertImage('+docText.length+')');
  ok(docText.endsWith('Some action here.\n\n[[image: Sunset beach.jpg]]\n')&&has('.binder/images/Sunset beach.jpg'),'Insert picture copies the file into .binder/images and writes one [[image: ...]] line with a blank line before it');
  const rec=JSON.parse(readB('.binder/images.json'))['Sunset beach.jpg'];
  ok(rec&&rec.width===3.1&&rec.px[0]===300,'its width (3.1 in, from 300 px at 96 dpi) and size are stored in images.json, not in the script');
  JSON.parse(readB('.binder/images.json'));await call("images['Sunset beach.jpg'].width=2");
  await call('insertImage('+docText.length+')');
  ok(!has('.binder/images/Sunset beach 2.jpg')&&docText.split('[[image: Sunset beach.jpg]]').length===3&&C('images')['Sunset beach.jpg'].width===2,'the very same picture again is reused, not stored twice, and keeps the width it was given');
  docText=docText.replace(/\n\[\[image: Sunset beach\.jpg\]\]\n$/,'');await call('sync()');
  const jpg2=new Uint8Array([...jpg,0]);ctx.pickFile=async()=>({file:new File([jpg2],'Sunset beach.jpg'),path:'x'});
  await call('insertImage('+docText.length+')');
  ok(has('.binder/images/Sunset beach 2.jpg')&&docText.includes('[[image: Sunset beach 2.jpg]]'),'a second picture with the same file name never overwrites the first');
  const menu=await call("imageMenu('Sunset beach.jpg',0)");
  ok(menu.slice(0,4).map(m=>m.label.replace('✓ ','')).join('|')==='Small (2 in)|Medium (3 in)|Large (4 in)|Full width (6 in)','width menu: Small, Medium, Large, Full width');
  menu[2].run();await sleep(30);ok(JSON.parse(readB('.binder/images.json'))['Sunset beach.jpg'].width===4,'choosing Large stores 4 inches');
  ok(C("safeImg('a.png')")===true&&C("safeImg('../x.png')")===false&&C("safeImg('.hidden')")===false&&C("imageUrl('../../etc/passwd')")===null,'picture names can never point outside the images folder');
  // --- PDF
  await call('sync()');
  const its=parser.parse(docText.split('\n'));its.meta={title:'T'};
  const info=await call('pdfImages()');
  ok(info['Sunset beach.jpg']&&info['Sunset beach.jpg'].w===300&&info['Sunset beach.jpg'].h===200&&info['Sunset beach.jpg'].comp===3&&info['Sunset beach.jpg'].widthIn===4,'a JPEG is used as it is for the PDF (300x200, RGB, 4 in wide)');
  const pages=pdf.renderPages(its,{images:info}),op=pages.flat().find(o=>o.img);
  ok(op&&Math.abs(op.w-288)<.01&&Math.abs(op.h-192)<.01&&Math.abs(op.x-(108+(432-288)/2))<.01,'the picture is 4 in wide and centred between the margins (x='+(op&&op.x)+')');
  const pdfBytes=pdf.buildPdf(its,{images:info}),pdfFile=path.join(work,'pics.pdf');fs.writeFileSync(pdfFile,pdfBytes);
  const txt=Buffer.from(pdfBytes).toString('latin1');
  ok(/\/Filter \/DCTDecode/.test(txt)&&/\/Im1 Do/.test(txt)&&/\/Im2 Do/.test(txt),'both pictures are embedded as JPEG image objects');
  let chk='';try{chk=execFileSync('qpdf',['--check',pdfFile]).toString()}catch(e){chk=String(e.stdout||e)}
  ok(/No syntax or stream encoding errors/.test(chk),'qpdf accepts the PDF with pictures');
  {// the page font: Courier Prime when the app supplies it (embedded, F1-F4), the standard Courier when it doesn't
   const face=n=>({bytes:new Uint8Array([0,1,0,0,9,9,9,9]),name:n,widths:Array(224).fill(600),bbox:[-20,-250,620,850],italicAngle:/Italic/.test(n)?-10:0,ascent:800,descent:-200,capHeight:580,cff:null});
   const bb={F1:face('CourierPrime-Regular'),F2:face('CourierPrime-Italic'),F3:face('CourierPrime-Bold'),F4:face('CourierPrime-BoldItalic')};
   const with_=Buffer.from(pdf.buildPdf(its,{images:info,baseFont:bb,watermark:{text:'X',opacity:.12}})).toString('latin1'),without=Buffer.from(pdf.buildPdf(its,{images:info})).toString('latin1');
   const xref=t=>{const m=t.match(/xref\n0 (\d+)\n/);return m&&+m[1]===(t.match(/\n\d+ 0 obj\n/g)||[]).length+1};
   ok(['Regular','Italic','Bold','BoldItalic'].every(n=>new RegExp('/Subtype /TrueType /BaseFont /CourierPrime-'+n+' ').test(with_))&&(with_.match(/\/FontFile2 /g)||[]).length===4&&!/\/BaseFont \/Courier /.test(with_)&&/\/ItalicAngle -10 /.test(with_)&&xref(with_),'given Courier Prime, the PDF embeds its four faces as the page font (the watermark too), with a complete cross-reference table');
   ok(/\/BaseFont \/Courier \/Encoding/.test(without)&&!/FontFile2/.test(without)&&xref(without)&&pdf.renderPages(its,{images:info}).map(p=>p.length).join()===pdf.renderPages(its,{images:info,baseFont:bb}).map(p=>p.length).join(),'without it, the standard Courier, laid out exactly the same');}
  {const vc=fs.readFileSync(path.join(root,'vite.config.js'),'utf8'),mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
   ok(/plugins: \[pdfFontsPlugin,/.test(vc)&&/fonts\/courier-prime-'\+f\+'\.woff'/.test(vc)&&/'latin-700-italic'/.test(vc)&&/'fonts\/courier-prime-'\+f\+'\.woff'/.test(mj),'the build writes Courier Prime\'s four faces into the app (fonts/), and the app reads them from there');}
  {// watermark: repeated at 50° over every page, 10-15% opacity, on top of the text; the PDF stays valid
   const wb=pdf.buildPdf(its,{images:info,watermark:{text:'CONFIDENTIAL — Paul (draft)',opacity:.12}}),wf=path.join(work,'wm.pdf');fs.writeFileSync(wf,wb);
   const wt=Buffer.from(wb).toString('latin1'),pages=(wt.match(/\/Type \/Page /g)||[]).length,tiles=pdf.watermarkTiles('CONFIDENTIAL — Paul (draft)');
   let wc='';try{wc=execFileSync('qpdf',['--check',wf]).toString()}catch(e){wc=String(e.stdout||e)}
   const ang=Math.atan2(tiles.sin,tiles.cos)*180/Math.PI;
   ok(/No syntax or stream encoding errors/.test(wc)&&(wt.match(/\/ExtGState << \/WM \d+ 0 R >>/g)||[]).length===pages&&/\/Type \/ExtGState \/ca 0\.120 \/CA 0\.120/.test(wt)&&(wt.match(/\(CONFIDENTIAL \x97 Paul \\\(draft\\\)\) Tj/g)||[]).length===tiles.tiles.length*pages&&Math.round(ang)===50,'a watermark is drawn on every page ('+tiles.tiles.length+' copies a page) at 50°, at 12% opacity, its text escaped; qpdf accepts the PDF');
   ok(pdf.wmOpacity(.5)===.15&&pdf.wmOpacity(.01)===.1&&pdf.wmOpacity(undefined)===.12&&pdf.watermarkTiles('   ')===null&&!/ExtGState/.test(Buffer.from(pdf.buildPdf(its,{images:info,watermark:{text:' ',opacity:.12}})).toString('latin1')),'its opacity stays between 10% and 15%; blank text prints no watermark');
   const first=wt.slice(wt.indexOf('stream\n'),wt.indexOf('endstream'));ok(/(Tj ET|Do Q)\n[\s\S]*q \/WM gs/.test(first)&&!/q \/WM gs[\s\S]*(Do Q)/.test(first),'it goes on top of the page (drawn after the script and its pictures)');}
  const filler=Array.from({length:22},(_,i)=>'Action line '+i).join('\n\n')+'\n\n[[image: Sunset beach.jpg]]\n',fi=parser.parse(filler.split('\n'));fi.meta={};
  const fp=pdf.renderPages(fi,{images:info});
  ok(fp.length===2&&fp[1].some(o=>o.img&&o.ln===0),'a picture that does not fit in the rest of a page starts the next one');
  const nf=pdf.layout(parser.parse(['[[image: gone.png]]']),{}).map(r=>r.segs.map(s=>s.t).join(''));
  ok(nf.join('').includes('[image gone.png not found]'),'a missing picture is reported in the PDF, not dropped silently');
  const tall=pdf.layout(parser.parse(['[[image: Sunset beach.jpg]]']),{images:{'Sunset beach.jpg':{w:100,h:3000,widthIn:6}}}).find(r=>r.img);
  ok(tall.img.h<=52*12+.01,'a very tall picture is shrunk to fit one page');
  // --- packs carry pictures
  saved.length=0;await call('sync()');await call('sharePack()');
  const pk=pack.readPack(new Uint8Array(fs.readFileSync(saved.find(f=>/yeetbin$/.test(f)))));
  ok(Object.keys(pk.imageFiles).sort().join('|')==='Sunset beach 2.jpg|Sunset beach.jpg'&&pk.manifest.images.length===2&&pk.manifest.images[0].width,'a pack carries the pictures the script uses, with their widths');
  const countBefore=ls('.binder/images').length;
  answers.length=0;answers.push(false);await call('loadFile(new File([Uint8Array.from(['+Array.from(fs.readFileSync(saved.find(f=>/yeetbin$/.test(f)))).join(',')+'])],"Pics.intextpack"))');await sleep(60);
  ok(ls('.binder/images').length===countBefore,'receiving a pack whose pictures are already here (identical files) reuses them');
  // clash: same names, different pictures here
  fs.writeFileSync(path.join(tmp,'.binder/images/Sunset beach.jpg'),Buffer.from([0xFF,0xD8,0xFF,0xD9]));fs.writeFileSync(path.join(tmp,'.binder/images/Sunset beach 2.jpg'),Buffer.from([0xFF,0xD8,0xFF,0xD9]));
  answers.length=0;answers.push(false);await call('loadFile(new File([Uint8Array.from(['+Array.from(fs.readFileSync(saved.find(f=>/yeetbin$/.test(f)))).join(',')+'])],"Pics.intextpack"))');await sleep(60);
  const lines2=docText.split('\n').filter(l=>/^\[\[image:/.test(l)).map(l=>l.match(/^\[\[image:\s*(.+?)\s*\]\]$/)[1]);
  ok(lines2.length===2&&lines2.every(n=>has('.binder/images/'+n)&&fs.readFileSync(path.join(tmp,'.binder/images',n)).length>4)&&!lines2.includes('Sunset beach.jpg')&&!lines2.includes('Sunset beach 2.jpg'),'clashing picture names get a number and the imported script points at the right files ('+lines2.join(', ')+')');
  ok(readB('.binder/images/Sunset beach.jpg').length===4,'the pictures that were already here are untouched');
}



section('Shelf, loose screenplays and the central .binder');
{
  await call('showSplash()');ok(/<h3>On Your Shelf<\/h3>/.test(el('spRecent').innerHTML)&&!/Recent binders/.test(el('spRecent').innerHTML),'the recent list is called On Your Shelf');
  await call('newLooseScreenplay()');await sleep(30);
  const lp=path.join(docs,'InText','Untitled.fountain');
  ok(fs.existsSync(lp)&&C('loose')===true&&C('autoNamed')===true,'New Screenplay creates Documents/InText/Untitled.fountain, outside any binder');
  ok(fs.existsSync(path.join(cfg,'.binder/binder.md'))&&fs.existsSync(path.join(cfg,'.binder/backups'))&&fs.existsSync(path.join(cfg,'.binder/images')),'a central .binder is set up in the app configuration folder');
  ok(JSON.stringify(await call('scanTree()'))===JSON.stringify([{name:'Untitled.fountain',rel:'Untitled.fountain',dir:false}]),'the Scripts tab shows just that screenplay');
  await call("mset('Title','Loose Ends')");docText='INT. CAR - NIGHT\n\nRain.\n';await call('sync();queueSave()');await call('flush()');await call('maybeRename()');
  const lp2=path.join(docs,'InText','Loose Ends.fountain');
  ok(fs.existsSync(lp2)&&!fs.existsSync(lp)&&/Rain\./.test(fs.readFileSync(lp2,'utf8')),'it autosaves and is named from its title like any new script');
  ok(JSON.parse(C('store(RECENT)'))[0]===lp2,'the Shelf follows the rename');
  await call('backup()');ok(fs.readdirSync(path.join(cfg,'.binder/backups')).some(f=>/^Loose Ends /.test(f)),'its backups go to the central .binder');
  await call("applyFont(view,0,3,'Special Elite')");await call('queueSave()');await call('flush()');
  ok(fs.readdirSync(path.join(cfg,'.binder/styles')).some(f=>f.includes('InText__Loose Ends.fountain')),'its styling goes to the central .binder, keyed by full path');
  // a screenplay somewhere else entirely
  const other=fs.mkdtempSync(path.join(os.tmpdir(),'intext-else-'));fs.writeFileSync(path.join(other,'Draft.fountain'),'EXT. FIELD - DAY\n\nWind.\n');
  ctx.pickFile=async()=>({file:new File([fs.readFileSync(path.join(other,'Draft.fountain'))],'Draft.fountain'),path:path.join(other,'Draft.fountain')});
  await call('openScreenplayDialog()');await sleep(30);
  ok(C('loose')===true&&C('filePath')===path.join(other,'Draft.fountain')&&docText.startsWith('EXT. FIELD'),'Open Screenplay opens a file from anywhere, in place');
  // a screenplay that is inside a binder on the Shelf opens in that binder
  await call('openPath('+JSON.stringify(path.join(tmp,'Archive/SunsetNights.fountain'))+')');await sleep(40);
  ok(C('loose')===false&&C('binder')===tmp&&C('fileRel')==='Archive/SunsetNights.fountain','a file inside a binder on the Shelf opens in its binder instead');
  ok(/class="rc script loose".*Screenplay/.test((await call('showSplash()'),el('spRecent').innerHTML)),'loose screenplays are on the Shelf too, marked Screenplay');

  section('Move to binder');
  await call('openPath('+JSON.stringify(lp2)+')');await sleep(30);
  ctx.pickFile=async()=>({file:new File([jpg],'Car.jpg'),path:'x'});
  await call('insertImage('+docText.length+')');await call('sync();queueSave()');await call('flush()');
  ok(fs.existsSync(path.join(cfg,'.binder/images/Car.jpg')),'(a picture added to the loose screenplay lives in the central .binder)');
  answers.length=0;asked.length=0;answers.push(tmp);await call("moveToBinderAsk('Loose Ends.fountain')");await sleep(60);
  ok(asked.some(x=>/^move:Loose Ends\.fountain:\d+$/.test(x)),'Move to Binder asks in its own panel, with the Binders on the Shelf');
  ok(has('Loose Ends.fountain')&&!fs.existsSync(lp2),'moving a loose screenplay into a binder puts it there and removes the original');
  ok(has('.binder/images/Car.jpg')&&JSON.parse(readB('.binder/images.json'))['Car.jpg']&&has('.binder/styles/Loose Ends.fountain.json'),'its picture, picture size and styling come with it');
  ok(C('loose')===false&&C('binder')===tmp&&C('fileRel')==='Loose Ends.fountain','the open screenplay follows it into the binder');
  ok(!fs.readdirSync(path.join(cfg,'.binder/styles')).some(f=>f.includes('Loose Ends')),'its old styling file is cleaned up');
  // between binders, with a name clash at the destination
  const b2=fs.mkdtempSync(path.join(os.tmpdir(),'intext-b2-'));fs.writeFileSync(path.join(b2,'Plans.fountain'),'already here\n');
  await call('moveToBinder("Plans.fountain",'+JSON.stringify(b2)+')');await sleep(40);
  ok(fs.existsSync(path.join(b2,'Plans 2.fountain'))&&fs.readFileSync(path.join(b2,'Plans.fountain'),'utf8')==='already here\n'&&!has('Plans.fountain'),'between binders: a script with the same name is never overwritten (Plans 2)');
  ok(fs.existsSync(path.join(b2,'.binder/binder.md'))&&C('binder')===tmp,'the destination gets its .binder; moving a script that is not open leaves you where you were');
  let thr='';try{await call('moveToBinder("Loose Ends.fountain",'+JSON.stringify(tmp)+')')}catch(e){thr=e.message}
  ok(/already in this Binder/.test(thr),'moving into the same binder is refused');
  // Move to Binder › New Binder…: a folder chosen, Set Up asked, the file moved in, and the new Binder opened on it
  {
    const nb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-nb-')),pf=ctx.pickFolder;ctx.pickFolder=async()=>nb;
    fs.writeFileSync(path.join(tmp,'Spare.fountain'),'INT. SPARE ROOM - DAY\n\nDust.\n');await call('scanTree().then(function(t){tree=t})');
    answers.length=0;answers.push('+');
    const pr=call("moveToBinderAsk('Spare.fountain')");await sleep(80);
    const setupShown=!el('bkd').hidden&&/^Set Up /.test(el('bkH').textContent)&&fs.existsSync(path.join(tmp,'Spare.fountain'));
    await call("$('bkGo').onclick()");await pr;await sleep(80);
    const info=JSON.parse(fs.readFileSync(path.join(nb,'.binder/binder.json'),'utf8'));
    ok(setupShown&&'kind' in info&&info.backups&&fs.existsSync(path.join(nb,'Spare.fountain'))&&!fs.existsSync(path.join(tmp,'Spare.fountain'))&&C('binder')===nb&&C('fileRel')==='Spare.fountain',
      'New Binder…: Set Up is asked before anything moves, then the file is moved into the new Binder, which opens on it '+JSON.stringify([setupShown,info.kind,C('binder')===nb,C('fileRel')]));
    ctx.pickFolder=pf;await call('openBinder('+JSON.stringify(tmp)+')');await sleep(60);
  }
  // Move or Copy to Binder › Copy: the copy goes with its styling; the original stays, open, where it was, with its backups
  {
    fs.writeFileSync(path.join(tmp,'Copy Me.fountain'),'INT. COPY - DAY\n\nTwice.\n');await call('scanTree().then(function(t){tree=t})');
    const sf=C("styleFile('Copy Me.fountain')");fs.mkdirSync(path.dirname(sf),{recursive:true});fs.writeFileSync(sf,JSON.stringify({fonts:[],sizes:[{from:0,to:3,size:14}]}));
    fs.mkdirSync(path.join(tmp,'.binder','backups'),{recursive:true});
    await call("openScript('Copy Me.fountain')");await sleep(40);
    answers.length=0;toasts.length=0;answers.push({to:b2,copy:true});await call("moveToBinderAsk('Copy Me.fountain')");await sleep(60);
    ok(fs.existsSync(path.join(b2,'Copy Me.fountain'))&&has('Copy Me.fountain')&&fs.existsSync(sf)&&fs.existsSync(path.join(b2,'.binder/styles/Copy Me.fountain.json')),
      'Copy: the copy goes with its styling, and the original and its styling stay');
    ok(C('binder')===tmp&&C('fileRel')==='Copy Me.fountain'&&toasts.some(t=>/^Copied “Copy Me\.fountain” to /.test(t))&&!toasts.some(t=>/^Moved/.test(t)),
      'Copy: you stay on the original, and the message says Copied, not Moved '+JSON.stringify(toasts));
    ok(!fs.readdirSync(path.join(b2,'.binder')).includes('backups')||!fs.readdirSync(path.join(b2,'.binder','backups')).some(n=>/^Copy Me/.test(n)),'Copy: the original keeps its backups; the copy starts its own (as Duplicate does)');
    // and a move says Moved
    answers.push(b2);toasts.length=0;await call("moveToBinderAsk('Copy Me.fountain')");await sleep(60);
    ok(!has('Copy Me.fountain')&&fs.existsSync(path.join(b2,'Copy Me 2.fountain'))&&toasts.some(t=>/^Moved “Copy Me\.fountain”/.test(t)),'Move: the original goes to the Trash, and the message says Moved');
    await call('openBinder('+JSON.stringify(tmp)+')');await sleep(60);
  }
  // A loose screenplay outside InText's folders (the Desktop, say): Move really moves it (the desktop app's narrow exception),
  // and where it can't, says it was copied and where the original still is, never "Moved"
  {
    const desk=fs.mkdtempSync(path.join(os.tmpdir(),'intext-desk-')),rp=ctx.removePath;
    ctx.removePath=async p=>{if(p.indexOf(desk)===0)throw new Error('InText only moves its own files to the Trash.');return rp(p)};
    for(const [okTrash,name] of [[true,'Desk One.fountain'],[false,'Desk Two.fountain']]){
      const lp=path.join(desk,name);fs.writeFileSync(lp,'INT. DESK - DAY\n\nHere.\n');
      await call('openPath('+JSON.stringify(lp)+')');await sleep(40);
      looseTrashOk=okTrash;answers.length=0;toasts.length=0;answers.push(tmp);await call("moveToBinderAsk("+JSON.stringify(name)+")");await sleep(60);
      if(okTrash)ok(has(name)&&!fs.existsSync(lp)&&toasts.some(t=>/^Moved /.test(t)),'a loose screenplay on the Desktop really moves: the original goes to the Trash once the copy is in the Binder');
      else ok(has(name)&&fs.existsSync(lp)&&toasts.some(t=>/^Copied “Desk Two\.fountain”.*still at /.test(t))&&!toasts.some(t=>/^Moved/.test(t)),'where the original can\'t go to the Trash, the message says it was copied and where the original still is '+JSON.stringify(toasts));
    }
    looseTrashOk=true;ctx.removePath=rp;await call('openBinder('+JSON.stringify(tmp)+')');await sleep(60);
  }
  {
    const lr=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8');
    ok(/async fn trash_moved_loose\(app: tauri::AppHandle, path: String, copy: String\)/.test(lr)&&/let opened = app\.try_fs_scope\(\)\.map_or\(false, \|s\| s\.is_allowed\(&p\)\);/.test(lr)&&/if !\(script && opened && copied\)/.test(lr)&&/"fountain" \| "md" \| "markdown" \| "txt"/.test(lr),
      'the desktop app trashes a loose original only if you opened it yourself, it\'s a screenplay or note, and its copy is in a Binder');
    const mp=fs.readFileSync(path.join(root,'src/movepanel.js'),'utf8');
    ok(/\$\('movH'\)\.textContent=c\?'Copy to Binder':'Move to Binder'/.test(mp)&&/go\.textContent=\(copy\?'Copy':'Move'\)/.test(mp)&&/chosen=null;setHow\(false\)/.test(mp),'the panel\'s title, words and buttons follow Move or Copy, and it starts on Move each time');
  }
  await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
}


section('Multi-line title in a real file');
{
  fs.writeFileSync(path.join(tmp,'Multi.fountain'),'Title:\n    **FIRST LINE**\n    **SECOND LINE**\nAuthor: Me\n\nINT. ROOM - DAY\n\nHi.\n');
  await call("openScript('Multi.fountain')");await sleep(20);
  ok(el('tTitle').textContent==='FIRST LINE - SECOND LINE'&&docText==='INT. ROOM - DAY\n\nHi.\n','the header box shows "title - subtitle"; the editor shows only the script');
  docText+='More.\n';await call('sync();queueSave()');await call('flush()');
  ok(readB('Multi.fountain').startsWith('Title:\n    **FIRST LINE**\nSubtitle: **SECOND LINE**\nAuthor: Me\n'),'saving writes the second title line as the Subtitle, right under the Title');
  const pg=pdf.renderPages(Object.assign([],{meta:{title:'**FIRST LINE**\n**SECOND LINE**',subtitle:'The sub',copyright:'© 2026',notes:'Draft notes','draft date':'1/1/2026'}}),{})[0];
  const L=t=>pg.find(o=>o.t===t);
  ok(L('FIRST LINE')&&L('SECOND LINE')&&L('SECOND LINE').ln===L('FIRST LINE').ln+1&&L('The sub').ln===L('SECOND LINE').ln+2&&L('FIRST LINE').f==='F3','PDF title page: each title line on its own line (bold), subtitle below after a blank line');
  ok(L('© 2026').ln===53&&L('1/1/2026').ln===53&&L('Draft notes').ln===51,'copyright bottom-left, notes and draft date bottom-right');
  await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
}


section('On Your Shelf: entries that no longer exist are removed at start-up');
{
  const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
  const base=fs.mkdtempSync(path.join(os.tmpdir(),'intext-shelf-')),mk=(...p)=>{fs.mkdirSync(path.join(base,...p),{recursive:true});return path.join(base,p[0])};
  const good=mk('Good','.binder'),old=mk('Old','.intext'),bare=mk('NoBinder'),gone=path.join(base,'Deleted');
  const lf=path.join(base,'Loose.fountain');fs.writeFileSync(lf,'x');const lgone=path.join(base,'Gone.fountain');const locked=path.join(base,'Locked');
  localStorage.setItem('fountain:recent',JSON.stringify([good,old,bare,gone,lf,lgone,locked]));
  const removed=await shelfM.scanShelf(async p=>{if(p.startsWith(locked))throw new Error('forbidden');return fs.existsSync(p)});
  const left=shelfM.shelf();
  ok(left.includes(good)&&left.includes(old)&&left.includes(lf),'binders with a .binder (or an older .intext) and screenplays that exist stay');
  ok(removed.length===3&&!left.includes(bare)&&!left.includes(gone)&&!left.includes(lgone),'a folder without .binder, a deleted folder and a deleted screenplay are removed');
  ok(left.includes(locked),'an entry that cannot be checked (no access) is kept, not removed');
  ok(/On Your Shelf/.test(shelfM.shelfHtml(left)),'the shelf is drawn by the small module the splash loads first');
  {const mv=shelfM.shelfHtml([],{empty:'No other Binders on your Shelf yet.'}),mvs=fs.readFileSync(new URL('../src/movepanel.js',import.meta.url),'utf8'),html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
   ok(/<h3>On Your Shelf<\/h3><div class="shelf empty"><p class="dusty">No other Binders/.test(mv)&&/class="srow"/.test(shelfM.shelfHtml(left)),'the Move to Binder panel draws the same shelf, with its own empty message');
   ok(/wireShelf\(\$\('movShelf'\),pick,\{select:true\}\)/.test(mvs)&&/id="movGo" class="pri" disabled/.test(html)&&/id="movF"[^>]*>Choose a folder…/.test(html)&&/id="movN"[^>]*>New Binder…/.test(html),'in the panel a click only chooses a Binder; Move (off until one is chosen) does the moving, and any folder can still be chosen');
   ok(typeof shelfM.wireShelf==='function'&&!/shelfDragged/.test(fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8')),'both shelves scroll, drag and open spines the same way (one function in shelf.js)');}
  const five=['/a','/b','/c','/d','/e'],six=five.concat('/f');
  ok(!/class="shelf spines"/.test(shelfM.shelfHtml(five))&&/class="shelf spines"/.test(shelfM.shelfHtml(six)),'up to five things stand as covers; from six on they stand spine-out');
  ok(/On Your Shelf<\/h3><div class="shelf empty"><p class="dusty">Looking a little dusty\.\.\.<br>Start writing to add some Binders to your Shelf!<\/p>/.test(shelfM.shelfHtml([])),'an empty shelf says it is looking a little dusty');
  const bootSrc=fs.readFileSync(path.join(root,'src/boot.js'),'utf8'),idx=fs.readFileSync(path.join(root,'index.html'),'utf8');
  ok(/src="\/src\/boot\.js"/.test(idx)&&!/src="\/src\/main\.js"/.test(idx)&&/import\('\.\/main\.js'\)/.test(bootSrc)&&!/^import .*main/m.test(bootSrc),'the page starts boot.js, which loads main.js in the background (not before the splash)');
}

section('Binders found on this computer, and the All binders view');
{
  const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
  localStorage.setItem('fountain:recent',JSON.stringify(['/w/Recent One','/w/Loose.fountain']));
  shelfM.setFound(['/x/zeta','/w/Recent One','/x/Alpha','/x/alpha2','/x/Alpha']);
  ok(JSON.stringify(shelfM.shelf())==='["/w/Recent One","/w/Loose.fountain","/x/Alpha","/x/alpha2","/x/zeta"]','the shelf lists recent items first, then found binders by name, without duplicates');
  const removed=await shelfM.scanShelf(async p=>!p.startsWith('/x/zeta'));
  ok(removed.includes('/x/zeta')&&!shelfM.shelf().includes('/x/zeta'),'a found binder that disappears is dropped at the next launch too');
  const bsrc=fs.readFileSync(path.join(root,'src/boot.js'),'utf8'),rs=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8');
  ok(/invoke\('find_binders'\)/.test(bsrc)&&/setFound/.test(bsrc)&&/fn find_binders/.test(rs)&&/generate_handler!\[set_dock_icon, find_binders(, email_file)?(, move_to_trash)?(, trash_moved_loose)?(, binder_trash, empty_binder_trash)?(, report_problem)?(, open_guide)?(, open_releases)?(, install_version)?\]/.test(rs),'launch runs the binder search in the background and puts what it finds on the shelf');
  // the app's view of the shelf and the All binders view
  const other=fs.mkdtempSync(path.join(os.tmpdir(),'intext-other-'));fs.mkdirSync(path.join(other,'.binder'));fs.mkdirSync(path.join(other,'Act 1'));
  fs.writeFileSync(path.join(other,'Act 1','Pilot.fountain'),'INT. A - DAY\n');fs.writeFileSync(path.join(other,'Ideas.md'),'# x\n');
  await call('store(FOUND,'+JSON.stringify(JSON.stringify([other]))+')');
  ok(C('shelfBinders()').includes(other)&&C('shelfBinders()').includes(tmp)&&!C('shelfBinders()').some(p=>/\.fountain$/.test(p)),'the app sees found binders on the shelf (screenplays are not binders)');
  await call("treeView='all';allOpen={};otherTrees={}");
  let html=C('allBindersHtml()');
  ok(html.includes('data-bh="'+tmp+'"')&&/class="bh here"/.test(html)&&html.includes(path.basename(other)),'All binders lists every binder on the shelf, the open one marked');
  await call('toggleOtherBinder('+JSON.stringify(other)+')');html=C('allBindersHtml()');
  ok(html.includes('data-orel="Act 1/Pilot.fountain"')&&html.includes('data-orel="Ideas.md"'),'opening a binder in the list shows its scripts');
  await call('openInBinder('+JSON.stringify(other)+',"Act 1/Pilot.fountain")');await sleep(40);
  ok(C('binder')===other&&C('fileRel')==='Act 1/Pilot.fountain','clicking a script in another binder switches to that binder with the script open');
  await call("treeView='this'");await call('openBinder('+JSON.stringify(tmp)+')');await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
}


section('Dragging scripts and folders in the Binder tab');
{
  const A=tmp,B=fs.mkdtempSync(path.join(os.tmpdir(),'intext-drag-')),W=(...p)=>path.join(...p);
  fs.mkdirSync(W(B,'.binder','styles'),{recursive:true});fs.writeFileSync(W(B,'Elsewhere.fountain'),'EXT. FIELD - DAY\n');
  // in the open binder: a folder with a styled script, a picture and a non-script file
  fs.mkdirSync(W(A,'Drafts','Old'),{recursive:true});
  fs.writeFileSync(W(A,'Drafts','One.fountain'),'INT. A - DAY\n\n[[image: pixel.jpg]]\n');fs.writeFileSync(W(A,'Drafts','Old','Two.fountain'),'INT. B - DAY\n');
  fs.writeFileSync(W(A,'Drafts','reference.pdf'),'%PDF-fake');
  fs.mkdirSync(W(A,'.binder','images'),{recursive:true});fs.copyFileSync(W(here,'fixtures','pixel.jpg'),W(A,'.binder','images','pixel.jpg'));
  fs.writeFileSync(W(A,'.binder','styles','Drafts__One.fountain.json'),JSON.stringify({fonts:[{from:0,to:3,font:'Nope',text:'INT'}]}));
  await call('refreshScripts()');
  // simulated drag events (fake elements with the attributes the real rows carry)
  const elOf=(ds,cls)=>({dataset:ds,classList:{contains:c=>cls.includes(c),add(){},remove(){}},closest(sel){return sel.split(',').some(q=>q[0]==='.'?cls.includes(q.slice(1)):q==='[data-bh]'?'bh' in ds:q==='[data-ob]'?'ob' in ds:false)?this:null}});
  const dt={setData(){},effectAllowed:'',dropEffect:''},drag=(from,to)=>{const L=el('list');L.fire('dragstart',{target:from,dataTransfer:dt});L.fire('dragover',{target:to,dataTransfer:dt,preventDefault(){}});L.fire('drop',{target:to,dataTransfer:dt,preventDefault(){}})};
  // 1. inside This binder: Drafts/Old onto the binder name (top level)
  drag(elOf({rel:'Drafts/Old',dir:'1'},['fr','dir']),elOf({rel:''},['hint']));await sleep(80);
  ok(has('Old/Two.fountain')&&!has('Drafts/Old'),'This binder: dragging a folder onto the binder name moves it to the top level');
  // 1b. a script dropped on another script lands beside it, in that script's folder; the top-level strip and empty space mean the top level
  fs.mkdirSync(W(A,'Side'));fs.writeFileSync(W(A,'Side','Neighbour.fountain'),'x\n');fs.writeFileSync(W(A,'Loose one.fountain'),'y\n');await call('refreshScripts()');
  drag(elOf({rel:'Loose one.fountain'},['fr']),elOf({rel:'Side/Neighbour.fountain'},['fr']));await sleep(80);
  ok(has('Side/Loose one.fountain'),'dropping on a script puts the dragged item in the same folder as that script');
  drag(elOf({rel:'Side/Loose one.fountain'},['fr']),elOf({rel:''},['rootdrop']));await sleep(80);
  ok(has('Loose one.fountain')&&!has('Side/Loose one.fountain'),'the "top level" strip moves it to the root of the binder');
  drag(elOf({rel:'Side'},['fr','dir']),{dataset:{},classList:{contains:()=>false},closest:q=>q==='#list'?{}:null});await sleep(80);
  ok(has('Side/Neighbour.fountain')&&!has('Old/Side'),'(a folder dropped where it already is stays put)');
  drag(elOf({rel:'Side/Neighbour.fountain'},['fr']),{dataset:{},classList:{contains:()=>false},closest:q=>q==='#list'?{}:null});await sleep(80);
  ok(has('Neighbour.fountain')&&!has('Side/Neighbour.fountain'),'dropping in the empty space under the list moves it to the root too');
  // 2. a folder into itself is refused
  let err='';try{await call('moveAcross(binder,"Drafts",true,binder,"Drafts/x")')}catch(e){err=e.message}
  ok(/into itself/.test(err),'a folder can’t be dropped into itself');
  // 3. All binders: the Drafts folder onto the other binder
  answers.length=0;answers.push(true);
  drag(elOf({ob:A,orel:'Drafts',dir:'1'},['fr','dir','ro']),elOf({bh:B},['bh']));await sleep(200);
  ok(fs.existsSync(W(B,'Drafts','One.fountain'))&&fs.readFileSync(W(B,'Drafts','reference.pdf'),'utf8')==='%PDF-fake'&&!fs.existsSync(W(A,'Drafts')),'All binders: a folder dragged onto another binder moves with everything in it, and the original is gone');
  ok(fs.existsSync(W(B,'.binder','images','pixel.jpg'))&&JSON.parse(fs.readFileSync(W(B,'.binder','styles','Drafts__One.fountain.json'),'utf8')).fonts.length===1,'its pictures and styling come along');
  // 4. a script from the other binder dragged into a folder of the open binder
  fs.mkdirSync(W(A,'Act 2'));
  drag(elOf({ob:B,orel:'Elsewhere.fountain'},['fr','ro']),elOf({ob:A,orel:'Act 2',dir:'1'},['fr','dir','ro']));await sleep(120);
  ok(has('Act 2/Elsewhere.fountain')&&!fs.existsSync(W(B,'Elsewhere.fountain')),'a script from another binder lands in the folder it was dropped on');
  // 5. moving inside a binder that is not open
  await call('moveAcross('+JSON.stringify(B)+',"Drafts/One.fountain",false,'+JSON.stringify(B)+',"")');
  ok(fs.existsSync(W(B,'One.fountain'))&&fs.existsSync(W(B,'.binder','styles','One.fountain.json')),'inside a binder that isn’t open, a move carries its styling file along');
  // 6. the open script travels with its folder, and InText follows it
  fs.mkdirSync(W(A,'Live'));fs.writeFileSync(W(A,'Live','Open.fountain'),'INT. C - DAY\n');await call('refreshScripts()');
  await call("openScript('Live/Open.fountain')");await sleep(20);
  await call('moveAcross(binder,"Live",true,'+JSON.stringify(B)+',"")');await sleep(40);
  ok(C('binder')===B&&C('fileRel')==='Live/Open.fountain','when the open script is moved to another binder, InText switches there with it open');
  await call('openBinder('+JSON.stringify(A)+')');await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
  const conf=JSON.parse(fs.readFileSync(path.join(root,'src-tauri/tauri.conf.json'),'utf8'));
  ok(conf.app.windows[0].dragDropEnabled===false,'the desktop window leaves drag and drop to the page (needed for dragging inside the app on Windows)');
}

section('.binder health check when a binder opens');
{
  const b=fs.mkdtempSync(path.join(os.tmpdir(),'intext-broken-')),B=(...p)=>path.join(b,'.binder',...p);
  fs.writeFileSync(path.join(b,'Script.fountain'),'INT. A - DAY\n');
  fs.mkdirSync(B('styles'),{recursive:true});fs.mkdirSync(B('images.json'));fs.writeFileSync(B('fonts'),'oops');
  fs.writeFileSync(B('binder.json'),'{{{');fs.writeFileSync(B('dictionary.json'),'["alpha","beta","gam');
  fs.writeFileSync(B('styles','Script.fountain.json'),JSON.stringify({fonts:[{from:0,to:3,font:'X',text:'INT'},{from:5,to:2,font:'X'},'junk'],roles:{MAYA:'main'},notTitle:['Title: X']}));
  fs.writeFileSync(B('styles','Deleted script.fountain.json'),'{"fonts":[]}');
  toasts.length=0;await call('openBinder('+JSON.stringify(b)+')');await sleep(40);
  ok(C('binder')===b&&C('fileRel')==='Script.fountain','a damaged binder still opens');
  ok(fs.statSync(B('fonts')).isDirectory()&&fs.statSync(B('images.json')).isFile()&&JSON.stringify(JSON.parse(fs.readFileSync(B('images.json'),'utf8')))==='{}','a file where a folder belongs (and the reverse) is set aside and replaced');
  ok(JSON.parse(fs.readFileSync(B('binder.json'),'utf8')).app==='InText','unreadable binder.json is rebuilt');
  ok(JSON.stringify(JSON.parse(fs.readFileSync(B('dictionary.json'),'utf8')))==='["alpha","beta"]','the words of a broken dictionary are recovered');
  {const j=JSON.parse(fs.readFileSync(B('styles','Script.fountain.json'),'utf8'));ok(j.fonts.length===1&&j.roles&&j.roles.MAYA==='main'&&j.notTitle[0]==='Title: X','invalid styling entries are dropped; valid ones, the character roles and the title page answers are kept');}
  ok(!fs.existsSync(B('styles','Deleted script.fountain.json')),'styling left over from a deleted script is cleared away');
  const kept=fs.readdirSync(B('repaired'));
  ok(kept.length===5&&['fonts','images.json','binder.json','dictionary.json','Deleted script.fountain.json'].every(n=>kept.some(k=>k.startsWith(n+' '))),'every damaged item is kept in .binder/repaired, nothing is deleted ('+kept.length+')');
  ok(toasts.some(t=>/Repaired this Binder/.test(t)),'the writer is told what was repaired');
  toasts.length=0;await call('openBinder('+JSON.stringify(b)+')');await sleep(20);
  ok(!toasts.some(t=>/Repaired/.test(t))&&fs.readdirSync(B('repaired')).length===5,'a healthy binder opens without any repair');
  const c=fs.mkdtempSync(path.join(os.tmpdir(),'intext-file-'));fs.writeFileSync(path.join(c,'.binder'),'not a folder');
  await call('openBinder('+JSON.stringify(c)+')');await sleep(20);
  ok(fs.statSync(path.join(c,'.binder')).isDirectory()&&fs.readdirSync(c).some(n=>/^\.binder \(damaged /.test(n)),'a FILE named .binder is renamed aside and a proper folder is made');
  await call('openBinder('+JSON.stringify(tmp)+')');await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
}

section('Bold, italic and underline in the PDF');
{
  const r=t=>{const x=em.rich(t);return x.t+'|'+x.s.join('')};
  ok(r('He is **very** tired.')==='He is very tired.|00000011110000000','**bold** -> bold, markers removed');
  ok(r('*soft* ***loud*** _low_')==='soft loud low|2222033330444','*italic*, ***bold italic***, _underline_');
  ok(r('5 * 3 * 2')==='5 * 3 * 2|000000000'&&r('file_name_here')==='file_name_here|00000000000000','arithmetic and snake_case are left alone');
  ok(r('\\*not\\* italic')==='*not* italic|000000000000','\\* prints a literal asterisk');
  ok(r('**bold *and it* bold**')==='bold and it bold|1111133333311111','nested emphasis combines');
  const its=parser.parse(s0.body.split('\n'));its.meta=meta.splitMeta(fixture).meta;for(const k of Object.keys(its.meta))its.meta[k.toLowerCase()]=its.meta[k];
  const ops=pdf.renderPages(its,{}).flat();
  ok(ops.some(o=>o.f==='F3'&&o.t==='Whoa!')&&ops.some(o=>o.f==='F2'&&o.t==='my'),'SunsetNights: **Whoa!** prints in Courier-Bold, *my* in Courier-Oblique');
  ok(ops.some(o=>o.f==='F3'&&/SUNSET NIGHTS/.test(o.t)),'the bold title page title prints bold');
  ok(!ops.some(o=>o.t&&/\*\*|(^|\s)\*\w/.test(o.t)),'no emphasis asterisks are printed anywhere');
  const long=parser.parse(['A long sentence that has **bold words spanning a line wrap somewhere in the middle of it** to check wrapping.']);long.meta={};
  const lo=pdf.renderPages(long,{}).flat();
  ok(lo.filter(o=>o.f==='F3').map(o=>o.t).join(' ')==='bold words spanning a line wrap somewhere in the middle of it','bold survives a line wrap');
  const u=parser.parse(['The note reads _DO NOT OPEN_ now.']);u.meta={};
  const b=Buffer.from(pdf.buildPdf(u,{})).toString('latin1');
  ok(/\/BaseFont \/Courier-Bold\b/.test(b)&&/\/BaseFont \/Courier-BoldOblique/.test(b)&&/0\.6 w [\d.]+ [\d.]+ m [\d.]+ [\d.]+ l S/.test(b),'all four Courier faces are declared and underlines are drawn');
  const f=path.join(work,'emph.pdf');fs.writeFileSync(f,pdf.buildPdf(its,{}));
  let c='';try{c=execFileSync('qpdf',['--check',f]).toString()}catch(e){c=String(e.stdout||e)}
  ok(/No syntax or stream encoding errors/.test(c),'qpdf accepts the styled PDF');
}


section('Force flags in the editor context menu');
{
  const fi=await call("forceItems({number:1,text:'INT. HOUSE - DAY'})");
  ok(fi.map(x=>x.label).join('|')==='Scene heading|Character|Action|Transition|Centered|Lyric|Dual dialogue|Section|Synopsis|Page break|Note'&&fi[0].hint==='.'&&fi[4].hint==='> <','all eleven force flags, each with its character as a hint');
  ok((await call("forceItems({number:1,text:'.THE ROOF'})"))[0].label==='✓ Scene heading'&&(await call("forceItems({number:1,text:'> THE END <'})"))[4].label==='✓ Centered'&&!(await call("forceItems({number:1,text:'> THE END <'})"))[3].label.startsWith('✓'),'flags the line already has are ticked (centred text is not a transition)');
  ok((await call("forceItems({number:1,text:'...and then'})"))[0].label==='Scene heading','an ellipsis is not a forced scene heading');
}


section('Deleting goes to the Trash, and always asks');
{
  fs.writeFileSync(path.join(tmp,'Doomed.fountain'),'INT. X - DAY\n');fs.mkdirSync(path.join(tmp,'Old drafts'));fs.writeFileSync(path.join(tmp,'Old drafts','A.fountain'),'a\n');
  await call('refreshScripts()');
  const asked=[];const realAsk=ctx.ask;ctx.ask=async o=>{asked.push(o);return answers.length?answers.shift():null};
  answers.length=0;answers.push(false);await call('deleteItem("Doomed.fountain",false)');
  ok(has('Doomed.fountain')&&/Move “Doomed\.fountain” to the Trash\?/.test(asked[0].title)&&asked[0].ok==='Move to Trash','deleting asks first, and saying no keeps the file');
  answers.length=0;answers.push(true);trashed.length=0;await call('deleteItem("Doomed.fountain",false)');
  ok(!has('Doomed.fountain')&&trashed.length===1&&fs.readdirSync(trashDir).some(n=>n.endsWith('Doomed.fountain')),'yes moves it to the Trash, where it still exists');
  answers.length=0;answers.push(true);await call('deleteItem("Old drafts",true)');
  ok(!has('Old drafts')&&fs.readdirSync(trashDir).some(n=>n.endsWith('Old drafts'))&&/everything in it go to the Trash/.test(asked[asked.length-1].message),'a folder goes to the Trash whole');
  ctx.ask=realAsk;
  const rs=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8'),nat=fs.readFileSync(path.join(root,'src/native.js'),'utf8');
  ok(/fn move_to_trash/.test(rs)&&/InText only moves its own files to the Trash/.test(rs)&&!/plugin-fs'\);\s*await remove\(/.test(nat)&&!/\bremove\(path/.test(nat),'the app has no permanent delete left: removing goes through move_to_trash, which only accepts InText’s own files');
}

section('Add comment in the editor menu');
{
  let labels=null;try{labels=await call('editorMenu(0).map(function(i){return i.label||""})')}catch(e){labels=String(e)}
  ok(Array.isArray(labels)&&labels.includes('Add comment')&&labels.indexOf('Add comment')<labels.indexOf('Undo'),'the editor’s right-click menu offers Add comment, ahead of Undo ('+(Array.isArray(labels)?labels.filter(Boolean).slice(0,6).join(', '):labels)+')');
}

section('Enter: one line break or two');
{
  const at=(src,lineNo,col)=>{const L=src.split('\n'),it=parser.parse(L),i=lineNo-1;return parser.enterBreaksFor(L[i],col===undefined?L[i].length:col,it[i],i===0||!L[i-1].trim())};
  ok(at('INT. KITCHEN - NIGHT',1)===2,'after a scene heading: two (Fountain wants a blank line after a heading)');
  ok(at('She waits.\n',2)===1&&at('She waits.\n\n',3)===1&&at('',1)===1,'on an empty line: one (extra presses add one line at a time)');
  ok(at('INT. A - DAY\n\nMAYA',3)===1&&at('INT. A - DAY\n\nMAYA\nHi.',3)===1&&at('INT. A - DAY\n\n@McCOY',3)===1,'after a character cue, even one still being typed: one');
  ok(at('INT. A - DAY\n\nMAYA\n(beat)\nHi.',4)===1,'after a parenthetical: one');
  ok(at('INT. A - DAY\n\nShe waits by the door.',3)===2&&at('INT. A - DAY\n\nMAYA\nHi.',4)===2&&at('INT. A - DAY\n\nCUT TO:',3)===2,'after action, dialogue or a transition: two (a blank line)');
  ok(at('INT. A - DAY\n\nShe waits by the door.',3,4)===1,'splitting a line in two: one');
}

section('Text sizes in the PDF');
{
  const src='INT. A - DAY\n\nA long line of action that goes on and on so that it has to wrap at least once at the standard width.\n\nMAYA\nHi.',L=src.split('\n'),its=parser.parse(L);
  const plain=pdf.renderPages(its,{}),big=pdf.renderPages(its,{sizes:{2:1.5}});
  const ops=p=>p.flat().filter(o=>o.t&&/long|wrap|width|once|and on/.test(o.t));
  ok(ops(big).every(o=>o.z===1.5)&&ops(plain).every(o=>o.z===1),'a resized line prints at its size');
  ok(ops(big).length>ops(plain).length,'bigger text wraps into more lines ('+ops(plain).length+' -> '+ops(big).length+')');
  const bytes=pdf.buildPdf(its,{sizes:{2:1.5}}),txt=Buffer.from(bytes).toString('latin1');
  ok(/\/F1 18 Tf/.test(txt)&&/\/F1 12 Tf/.test(txt),'the PDF sets 18 pt for 150% and keeps 12 pt elsewhere');
  const many=Array.from({length:60},(_,k)=>'Line '+k+'.').join('\n\n'),mi=parser.parse(many.split('\n'));
  const sz={};mi.forEach((x,k)=>{if(x.type==='action')sz[k]=2});
  ok(pdf.sceneLengths(mi,{sizes:sz}).pages>pdf.sceneLengths(mi,{}).pages*1.4,'and the page count follows (so the warning is true)');
}

section('Android');
{
  const rs=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8'),cargo=fs.readFileSync(path.join(root,'src-tauri/Cargo.toml'),'utf8');
  const mob=rs.slice(rs.indexOf('#[cfg(mobile)]'),rs.indexOf("// ---- A Binder's Trash"));
  ok(/fn move_to_trash/.test(mob)&&/std::fs::rename/.test(mob)&&!/remove_file|remove_dir/.test(mob)&&/join\("trash"\)/.test(mob),'on a phone, removing moves into the Binder\'s own trash folder; nothing is deleted');
  ok(/cfg\(not\(any\(target_os = "android", target_os = "ios"\)\)\)'\.dependencies\][\s\S]*trash = "5"/.test(cargo),'the desktop Trash crate is left out of phone builds');
  const desk=JSON.parse(fs.readFileSync(path.join(root,'src-tauri/capabilities/desktop.json'),'utf8')),def=JSON.parse(fs.readFileSync(path.join(root,'src-tauri/capabilities/default.json'),'utf8'));
  ok(desk.platforms.join()==='macOS,windows,linux'&&desk.permissions.includes('updater:default')&&!def.permissions.includes('updater:default'),'updates and window memory are desktop-only permissions');
  // Everything main.js keeps in the app's configuration folder must be inside the installed app's file scope (a path outside it
  // fails there with "forbidden path", and only there: the web app and these tests have no such scope). 0.40.4 shipped the
  // Global dictionary's dictionaries/ folder without it.
  {const msrc=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),used=new Set([...msrc.matchAll(/join\(await appConfigPath\(\),'([^']+)'\)/g)].map(m=>m[1]));
   const scope=def.permissions.find(p=>p&&p.identifier==='fs:scope').allow.map(a=>a.path);
   const missing=[...used].filter(n=>!scope.includes('$APPCONFIG/'+n)||(!/\.json$/.test(n)&&!scope.includes('$APPCONFIG/'+n+'/**')));
   const lib=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8');
   ok(used.has('dictionaries')&&!missing.length&&/app_config_dir\(\)\.ok\(\)\.map\(\|d\| d\.join\("dictionaries"\)\)/.test(lib)&&/app_config_dir\(\)\.ok\(\)\.map\(\|d\| d\.join\("profiles"\)\)/.test(lib),'everything kept in the configuration folder ('+[...used].join(', ')+') is inside the app’s file access, and a removed spelling language can go to the Trash'+(missing.length?' (missing: '+missing.join(', ')+')':''));}
  // Settings › Theme › Background talks to Openverse: the installed app's and a self-hosted copy's security policies let it
  // (searches, previews and the picture all from api.openverse.org)
  {const conf=fs.readFileSync(path.join(root,'src-tauri/tauri.conf.json'),'utf8'),hdr=[fs.readFileSync(path.join(root,'deploy/Caddyfile'),'utf8'),fs.readFileSync(path.join(root,'deploy/security-headers.conf'),'utf8')];
   ok(/"connect-src":\s*"[^"]*https:\/\/api\.openverse\.org/.test(conf)&&/"img-src":\s*"[^"]*https:\/\/api\.openverse\.org/.test(conf)&&hdr.every(h=>/img-src[^;]*https:\/\/api\.openverse\.org/.test(h)&&/connect-src[^;]*https:\/\/api\.openverse\.org/.test(h)),
     'the app and a self-hosted copy may reach Openverse for background pictures');}
  const mobcap=JSON.parse(fs.readFileSync(path.join(root,'src-tauri/capabilities/mobile.json'),'utf8')),patch=fs.readFileSync(path.join(root,'scripts/android-patch.mjs'),'utf8');
  ok(mobcap.platforms.includes('android')&&JSON.stringify(mobcap).includes('/storage/emulated/0/**')&&/MANAGE_EXTERNAL_STORAGE/.test(patch)&&/askedStorage/.test(patch),'Android: Binders can live in shared storage; All files access is asked for once, on the first launch');
  ok(/onBackPressedDispatcher\.addCallback/.test(patch)&&/evaluateJavascript\("\(function\(\)\{try\{return !!\(window\.intextBack&&window\.intextBack\(\)\)/.test(patch)&&/moveTaskToBack\(true\)/.test(patch)&&!/\bfinish\(\)/.test(patch)&&/page = webView/.test(patch),'Android: Back steps back inside InText (window.intextBack), and when there\'s nothing left to go back to InText moves to the background instead of closing');
  {const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),a=html.indexOf('id="bHome"'),end=html.indexOf('</button>',a),mk=html.indexOf('class="logo mark"');
   ok(a>0&&mk>a&&mk<end,'the small-screen logo (the I/E) is inside the start page button, so tapping the logo itself goes to the start page');}
  const deny=JSON.stringify(mobcap.permissions[0].deny);
  ok(['Android','DCIM','Pictures','Movies','Music'].every(f=>deny.includes('/storage/emulated/0/'+f+'/**'))&&/allowBackup="false"/.test(patch),'Android: app data and media folders are off limits, and private data isn\'t backed up off the phone');
  const nat=fs.readFileSync(path.join(root,'src/native.js'),'utf8'),mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  {
    const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8'),edj=fs.readFileSync(path.join(root,'src/editor.js'),'utf8');
    ok(/setOnApplyWindowInsetsListener/.test(patch)&&/displayCutout\(\)/.test(patch)&&/Type\.ime\(\)/.test(patch)&&/html\.android\{--sat:0px;--sab:0px\}/.test(css),'Android: the screen is padded clear of the status bar, notch, navigation buttons and keyboard (and the page doesn\'t pad twice)');
    ok(/@media \(orientation:landscape\)\{\s*\.mobile #sc\{padding:0/.test(css)&&/max-width:753px\)\{[^}]*\}\s*\/\*[^*]*\*\/\s*#sc\{padding:0/.test(css.replace(/\/\*[^]*?\*\//g,m=>m.includes('No page edges')?'/* x */':m)),'Phones, and tablets held sideways: no page margins or edges');
    ok(/#draft\{display:none!important\}/.test(css)&&/id="stDraft"/.test(fs.readFileSync(path.join(root,'index.html'),'utf8'))&&/max-height:220px\)\{\s*\.mobile header\{display:none\}/.test(css)&&/\.cflag::after\{content:"";position:absolute;inset:-14px/.test(css)&&/\.sn-on #ed \.cm-line\.scene\[data-sn\]::before\{position:static/.test(css),'Phones: the draft date moves to the Infodrawer, scene numbers sit in front of the heading, the header gives way to the keyboard sideways, comment flags are easy to tap');
    ok(/if\(!mobile\)items\.push\(\{label:'Collapse or expand scene'/.test(mjs)&&/\.mobile \.sfold\{display:none\}/.test(css)&&/if\(mobile\)return;\s+\/\/ no collapsing/.test(mjs)&&/\['foldall','unfoldall','full'\].forEach[^\n]*#lookd/.test(mjs)&&/if\(mobile\)return items;/.test(mjs),'Phones and tablets: no collapsing scenes, and no Cut/Copy/Paste duplicating Android\'s text toolbar');
    ok(!/fine\(\)\?newlines/.test(edj)&&/bind\('para',v=>\{pastExtension\(v\);return newlines\(enterBreaks/.test(edj),'Enter follows the screenplay rules on touch screens too');
  }
  ok(/if\(isAndroid\(\)&&folderBrowser\)return folderBrowser\(\)/.test(nat)&&/setFolderBrowser\(browseFolder\)/.test(mjs)&&/ANDROID_STORAGE\+'\/Documents'/.test(nat),'on Android, choosing a folder uses InText\'s own folder browser, starting in the shared Documents folder');
  const wf=fs.readFileSync(path.join(root,'.github/workflows/android.yml'),'utf8');
  ok(/branches: \[main\]/.test(wf)&&/tauri android build --debug --apk/.test(wf)&&/android-patch\.mjs/.test(wf)&&[...wf.matchAll(/uses:\s*([^\s#]+)/g)].every(m=>/@[0-9a-f]{40}$/.test(m[1])),'the Android workflow builds a test APK from the android branch, with pinned actions');
}

section('Release workflow');
{
  const wf=fs.readFileSync(path.join(root,'.github/workflows/release.yml'),'utf8');
  const uses=[...wf.matchAll(/uses:\s*([^\s#]+)/g)].map(m=>m[1]);
  ok(uses.length>=5&&uses.every(u=>/@[0-9a-f]{40}$/.test(u)),'every action is pinned to an exact commit ('+uses.length+' uses)');
  ok(/uploadUpdaterJson: false/.test(wf)&&/\n  feed:\n    needs: \[draft, build\]/.test(wf)&&/scripts\/updater-feed\.mjs/.test(wf),'builds upload only their own files; one feed job writes latest.json after all of them');
  const feed=fs.readFileSync(path.join(root,'scripts/updater-feed.mjs'),'utf8');
  ok(['darwin-aarch64','darwin-x86_64','windows-x86_64','linux-x86_64'].every(k=>feed.includes("'"+k+"'")),'the feed covers all four platforms');
}

section('Tags in notes');
{
  const lines=['# Plan','','Ideas for #act2 and #Maya, see #act2 again.','- a #to-do item','#rewrite at the start','Issue #12 and #2024 aren\'t tags; neither is a#b or https://x.com/#frag','```','#notatag in code','```'];
  const items=mdm.mdBlocks(lines),tags=mdm.mdTags(lines,items);
  ok(tags.map(t=>t.tag+':'+t.n).join(' ')==='#act2:2 #Maya:1 #rewrite:1 #to-do:1','#tags are found (with counts) in text and lists, not in headings, code, numbers, the middle of a word or a URL');
  const r=mdm.mdInline('see #act2 now');
  ok(r.some(x=>x.cls==='t'&&x.from===4&&x.to===9),'a tag is styled as one in the editor');
  ok(items[0].type==='h'&&items[4].type!=='h','"# Plan" is still a heading; "#rewrite" (no space) is a tag, not a heading');
}

section('Comparing versions');
{
  const d=await M('diff');
  const a='A\nB\nC\nD'.split('\n'),b='A\nX\nC\nD\nE'.split('\n'),o=d.diffLines(a,b);
  ok(o.map(x=>x.t+x.text).join(' ')==='=A -B +X =C =D +E','lines kept, removed and added');
  let fine=true;for(let t=0;t<200;t++){const r=()=>Array.from({length:Math.random()*25|0},()=>'abc'[Math.random()*3|0]);const x=r(),y=r(),q=d.diffLines(x,y);if(q.filter(z=>z.t!=='+').map(z=>z.text).join('')!==x.join('')||q.filter(z=>z.t!=='-').map(z=>z.text).join('')!==y.join(''))fine=false}
  ok(fine,'on random texts, the diff always rebuilds both versions exactly');
  ok(JSON.stringify(d.wordDiff('Maya wipes the counter.','Maya scrubs the counter.'))==='[{"t":"=","text":"Maya "},{"t":"-","text":"wipes"},{"t":"+","text":"scrubs"},{"t":"=","text":" the counter."}]','inside an edited line, just the changed word is marked');
  const big=Array.from({length:8000},(_,i)=>'line '+i),big2=big.map((l,i)=>i%400===0?'changed':l),t0=Date.now(),st=d.stats(d.diffLines(big,big2));
  ok(st.add===20&&st.del===20&&Date.now()-t0<1000,'a few edits in a long screenplay are found quickly ('+(Date.now()-t0)+' ms)');
  ok(+d.backupTime('Act 1 - Diner 2026-12-12 14-30-05.fountain','Act 1 - Diner','.fountain')===+new Date(2026,11,12,14,30,5)&&d.backupTime('Act 1 - Diner.fountain','Act 1 - Diner','.fountain')===null,'the time of a backup is read from its file name');
}

section('Collapsing scenes');
{
  const sc=await M('scenes');
  const src='INT. A - DAY\n\nAlpha waits.\n\nMAYA\nHi.\n\n\nEXT. B - NIGHT\n\n# Act Two\n\nINT. C - DAY\n\nCharlie.',L=src.split('\n'),it=parser.parse(L);
  const st=[];let o=0;L.forEach(l=>{st.push(o);o+=l.length+1});const doc={line:n=>({from:st[n-1],to:st[n-1]+L[n-1].length,text:L[n-1]})};
  const a=sc.sceneSpan(it,doc,0);
  ok(a&&src.slice(a.from,a.to)==='\n\nAlpha waits.\n\nMAYA\nHi.','a scene folds from the end of its heading to its last line, leaving the blank lines before the next heading');
  ok(sc.sceneSpan(it,doc,L.indexOf('EXT. B - NIGHT'))===null,'a scene with nothing under it has nothing to fold (and stops at a # section)');
  const c=sc.sceneSpan(it,doc,L.indexOf('INT. C - DAY'));ok(c&&src.slice(c.from,c.to)==='\n\nCharlie.','the last scene folds to the end of the screenplay');
  const ed=fs.readFileSync(path.join(root,'src/editor.js'),'utf8');
  ok(/'data-sn':sn\[i\]/.test(ed)&&/#\(\[\^#\\s\]\+\)#/.test(ed),'scene headings carry their number (or the #12A# a heading fixes) for the margin numbers');
}

section('Custom fonts in the PDF');
{
  const pf=await M('pdffont');
  // Any TrueType font this machine has (CI and most Linux systems have DejaVu); the check is skipped when there is none.
  const cands=['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','/usr/share/fonts/dejavu/DejaVuSans.ttf','/mnt/skills/examples/canvas-design/canvas-fonts/CrimsonPro-Regular.ttf','/System/Library/Fonts/Supplemental/Arial.ttf','C:/Windows/Fonts/arial.ttf'];
  const fp=cands.find(p=>fs.existsSync(p));
  if(!fp)console.log('       (no TrueType font on this machine to test with; skipped)');
  else{
    const font=pf.readFont(fs.readFileSync(fp));
    ok(font&&font.widths.length===224&&font.widths[65-32]>0&&/^[A-Za-z0-9-]+$/.test(font.name),'a TrueType font is read: its name and the width of every printable character ('+(font&&font.name)+')');
    const src='INT. A - DAY\n\nShe waits by the door, again.\n\nMAYA\nHi.',its=parser.parse(src.split('\n'));
    const txt=Buffer.from(pdf.buildPdf(its,{fonts:{2:'Mine'},fontData:{Mine:font}})).toString('latin1');
    ok(/\/FontFile2 \d+ 0 R/.test(txt)&&/\/Subtype \/TrueType \/BaseFont \/[A-Za-z0-9-]+/.test(txt)&&/\/C1 \d+ 0 R/.test(txt),'the font is embedded in the PDF');
    ok(/BT \/C1 12 Tf [\d.]+ Tz/.test(txt)&&/BT \/F1 12 Tf/.test(txt),'its line is drawn in it, fitted to the Courier layout (Tz); other lines stay Courier');
    const pg=pdf.renderPages(its,{fonts:{2:'Mine'},fontData:{Mine:font}}).flat();
    ok(pg.filter(o=>o.ff==='Mine').length>0&&pg.every(o=>!o.ff||/waits|door|again/.test(o.t)),'only the line with the font uses it');
  }
  ok(pf.readFont(new Uint8Array([0x77,0x4F,0x46,0x32,0,0,0,0]))===null,'a WOFF2 file is turned down (it prints in Courier, with a note saying why)');
}

section('Find and replace: keep capitalization');
{
  const mc=await M('matchcase');
  ok(mc.matchCase('ROY','Drew')==='DREW'&&mc.matchCase('Roy','DREW')==='Drew'&&mc.matchCase('roy','Drew')==='drew','each match keeps its capitalization: ROY / Roy / roy');
  ok(mc.matchCase('Roy Drage','roy mccoy')==='Roy Mccoy'&&mc.matchCase('Roy','McCoy')==='McCoy'&&mc.matchCase('ROY DRAGE','McCoy')==='MCCOY','title case is built from the new text unless it has its own mixed case (McCoy)');
  ok(mc.matchCase('JOSÉ','Pepe')==='PEPE'&&mc.matchCase('MANAGER #1','Boss')==='BOSS','accents and numbers are fine');
  const fc=fs.readFileSync(path.join(root,'src/findcase.js'),'utf8'),mn=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/wholeWord:true/.test(fc)&&/caseSensitive:false/.test(fc)&&/Find and replace “'\+name\+'”…/.test(mn),'right-clicking a character offers Find and replace for the name: whole words, any capitalization');
}

section('Keyboard shortcuts');
{
  const k=keysM,ev=(key,o={})=>Object.assign({key,code:/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():'',ctrlKey:false,metaKey:false,altKey:false,shiftKey:false},o);
  const mod=k.isMac?{metaKey:true}:{ctrlKey:true};
  ok(k.getKey('redo')==='Mod-Shift-z'&&k.matches(ev('Z',{...mod,shiftKey:true}),'redo')&&!k.matches(ev('y',mod),'redo'),'Redo is Ctrl/Cmd+Shift+Z, and Ctrl+Y no longer redoes');
  ok(k.display('Mod-Shift-z')===(k.isMac?'⇧⌘Z':'Ctrl+Shift+Z'),'shortcuts read the usual way for the system ('+k.display('Mod-Shift-z')+')');
  const taken=k.setKey('focus','Mod-s');
  ok(taken==='save'&&k.getKey('save')===''&&k.matches(ev('s',mod),'focus'),'giving a shortcut to another action takes it away from the first, so nothing is doubled');
  k.resetAll();ok(k.getKey('save')==='Mod-s'&&k.getKey('focus')==='','Reset all brings every default back');
  ok(k.fromEvent(ev('Shift'))===null&&k.fromEvent(ev('K',{...mod,shiftKey:true}))==='Mod-Shift-k','a modifier on its own records nothing; Shift+a letter records as Shift-k');
}

section('Characters tab logic on the real script');
await call("openScript('Archive/SunsetNights.fountain')");await sleep(20);
const an=await call('analyze()');const names=an.list.map(c=>c.name);
ok(names.includes('ROY DRAGE')&&!names.some(n=>/\(|\^|\s$/.test(n)),'extensions like (O.S.) / (V.O.) and ^ merge into one character ('+names.length+' characters)');
const roy=an.list.find(c=>c.name==='ROY DRAGE');console.log('       characters: '+an.list.slice(0,12).map(c=>c.name+' ('+c.sc.length+')').join(', ')+' ...');
ok(roy&&roy.sc.length>3,'ROY DRAGE appears in '+(roy&&roy.sc.length)+' scenes');
ok(an.list.every(c=>c.sc.every(s=>an.idx[s]!==undefined)),'every scene number on a chip points at a real scene heading');

section('Comments in the margins, the dark icon');
{
  const [mg,ic]=await Promise.all(['comments','icon'].map(M));
  {
    const f=mg.findComments('INT. A - DAY\n\nHi. [[check this\nline]] and [[image: x.png]] and [[ ]] [[ok]]',false);
    ok(f.length===2&&f[0].text==='check this line'&&f[1].text==='ok','Fountain notes become comments; pictures and empty notes don’t');
    const g=mg.findComments('# Hi\n<!-- a\nnote --> text [[not this]]',true);
    ok(g.length===1&&g[0].text==='a note','notes use HTML comments, not Fountain notes');
    const src='Hi. [[old note]] there.',n=mg.findComments(src,false)[0],e=mg.commentEdit(n,'new ]] note]',false);
    ok(src.slice(0,e.from)+e.insert+src.slice(e.to)==='Hi. [[new ] ] note] ]] there.'&&mg.findComments(src.slice(0,e.from)+e.insert+src.slice(e.to),false)[0].text==='new ] ] note]','editing a card rewrites only the inside of the note, and typed "]]" can’t end it early');
    const m2='a <!-- x --> b',e2=mg.commentEdit(mg.findComments(m2,true)[0],' y --> z ',true);
    ok(m2.slice(0,e2.from)+e2.insert+m2.slice(e2.to)==='a <!-- y -- > z --> b','the same for HTML comments in notes');
    const TD=t=>{const ls=t.split('\n'),st=[];let o=0;ls.forEach(l=>{st.push(o);o+=l.length+1});const line=k=>({number:k,from:st[k-1],to:st[k-1]+ls[k-1].length,text:ls[k-1]});
      return {lines:ls.length,line,lineAt:p=>{let k=1;while(k<ls.length&&st[k]<=p)k++;return line(k)}}};
    const hid=t=>{const n=mg.findComments(t,false)[0],h=mg.hideRange(n,TD(t));return t.slice(0,h.from)+t.slice(h.to)};
    ok(hid('A.\n\n[[note]]\n\nB.')==='A.\n\nB.','a comment on its own line between blank lines disappears with one blank line: one gap is left, not three');
    ok(hid('A. [[note]] more.')==='A.  more.'&&hid('A.\n[[note]]\nB.')==='A.\nB.'&&hid('A.\n\n[[note]]')==='A.\n','inside a line only the comment hides; between two lines the line goes; at the end the blank before it goes too');
    ok(JSON.stringify(mg.stack([{want:0,h:30},{want:10,h:20},{want:200,h:10}]))==='[0,38,200]','cards on one side are pushed down just enough not to overlap');
  }
  const L=ic.iconSvg(),D=ic.iconSvg(ic.BRAND,true);
  ok(/fill='#ffffff'\/><rect width='1024' height='272'/.test(L)&&/stroke='#e2e5ec'/.test(L),'the light icon: white board with a faint edge');
  ok(/fill='#1b1f2a'\/><rect width='1024' height='272'/.test(D)&&!/stroke='#e2e5ec'/.test(D)&&/<g fill='#ffffff' mask/.test(D),'the dark icon: ink board, white letters, no edge');
  const dk=ic.readableOnWhite('#1b2a6b',true),lt=ic.readableOnWhite('#1b2a6b');
  ok(dk!==lt&&parseInt(dk.slice(1,3),16)>parseInt(lt.slice(1,3),16),'a dark accent is lightened for the dark icon ('+lt+' / '+dk+')');
}

section('Title page: extra title lines become the subtitle');
{
  const a=meta.liftSubtitle({Title:'**BIG TITLE**\nA Comedy\nIn Three Acts',Credit:'Written by',Author:'A. Writer'});
  ok(a.Title==='**BIG TITLE**'&&a.Subtitle==='A Comedy\nIn Three Acts'&&Object.keys(a).join()==='Title,Subtitle,Credit,Author','lines under the title, above Credit, move to Subtitle, right after Title');
  const b=meta.liftSubtitle({Title:'X\nY',Subtitle:'Z',Credit:'by'});
  ok(b.Title==='X'&&b.Subtitle==='Y\nZ'&&Object.keys(b).join()==='Title,Subtitle,Credit','an existing subtitle keeps its place after the moved lines');
  const c={Title:'\n**SUNSET NIGHTS**',Credit:'by'};
  ok(meta.liftSubtitle(c)===c&&meta.liftSubtitle({Credit:'x'}).Credit==='x','a one-line title (also in the indented form) is left alone');
  const out=meta.joinMeta(a,'BODY',[]);
  ok(/^Title: \*\*BIG TITLE\*\*\nSubtitle:\n    A Comedy\n    In Three Acts\nCredit: Written by/.test(out),'saved as Title: and an indented Subtitle:');
}

section('Scenes tab: lengths in eighths, section times, moving a scene, name and place suggestions');
{
  const [sc,cmp]=await Promise.all(['scenes','complete'].map(M));
  const t0=Date.now(),r=pdf.sceneLengths(items,{split:true}),ms=Date.now()-t0;
  ok(r.scenes.length===57&&r.scenes.every(x=>items[x.i].type==='scene'&&x.eighths>=1),'every scene heading gets a length of at least 1/8 ('+r.scenes.length+' scenes, '+ms+' ms)');
  const sum=r.scenes.reduce((a,x)=>a+x.eighths,0)/8;
  ok(Math.abs(sum-r.pages)<r.scenes.length/16+1,'the scene lengths add up to the page count ('+sum+' vs '+r.pages.toFixed(2)+' pages)');
  ok(pdf.eighthsText(3)==='3/8'&&pdf.eighthsText(8)==='1'&&pdf.eighthsText(19)==='2 3/8','eighths read like a breakdown sheet: 3/8, 1, 2 3/8');
  ok(sc.runTime(42.4)==='42 min'&&sc.runTime(114.9)==='1:55','running time reads 42 min, or 1:55 from an hour up');
  ok(sc.runTime(0.3)==='<1 min'&&sc.runTime(0)==='0 min','a script under half a page runs "<1 min", not "0 min" (an empty one is still 0)');
  ok(r.scenes.every(x=>typeof x.exact==='number'&&x.eighths===Math.max(1,Math.round(x.exact))),'each scene also carries its unrounded length, which its eighths are rounded from');
  {const many='# Act\n\n'+Array.from({length:40},(_,k)=>'INT. ROOM '+k+' - DAY\n\nA.\n').join('\n'),ML=many.split('\n'),mit=parser.parse(ML),mr=pdf.sceneLengths(mit,{});
   const ex={},rd={};mr.scenes.forEach(x=>{ex[x.i]=x.exact;rd[x.i]=x.eighths});
   const fromExact=sc.sectionEighths(mit,ex,i=>ML[i])[0]/8,fromRounded=sc.sectionEighths(mit,rd,i=>ML[i])[0]/8;
   ok(Math.abs(fromExact-mr.pages)<0.05&&fromRounded>fromExact,'a section of 40 short scenes adds up their exact lengths ('+fromExact.toFixed(2)+' pages, the script is '+mr.pages.toFixed(2)+'), not their rounded eighths ('+fromRounded+')')}
  // a small script with two acts, for the section times and the scene moves
  const src='# Act One\n\nINT. A - DAY\n\nAlpha.\n\nEXT. B - NIGHT\n\n= B synopsis\n\nBravo.\n\n# Act Two\n\n## Part\n\nINT. C - DAY\n\nCharlie.',L=src.split('\n'),it=parser.parse(L);
  const ix=h=>L.indexOf(h);
  const secs=sc.sectionEighths(it,{[ix('INT. A - DAY')]:3,[ix('EXT. B - NIGHT')]:5,[ix('INT. C - DAY')]:8},i=>L[i]);
  ok(secs[ix('# Act One')]===8&&secs[ix('# Act Two')]===8&&secs[ix('## Part')]===8,'a section counts the scenes under it, and a ## part counts toward its act too');
  const Doc=t=>{const st=[];let o=0;t.split('\n').forEach(l=>{st.push(o);o+=l.length+1});return {lines:st.length,length:t.length,line:n=>({from:st[n-1]}),sliceString:(a,b)=>t.slice(a,b)}};
  const apply=(t,ch)=>{ch.slice().sort((x,y)=>y.from-x.from).forEach(c=>{t=t.slice(0,c.from)+(c.insert||'')+t.slice(c.to??c.from)});return t};
  const mv=(f,to,af)=>{const ch=sc.moveScene(it,Doc(src),ix(f),ix(to),af);return ch&&apply(src,ch)};
  const heads=t=>t.split('\n').filter(l=>/^(INT|EXT|#)/.test(l)).join(' | ');
  const m1=mv('INT. C - DAY','INT. A - DAY',false);
  ok(m1&&heads(m1)==='# Act One | INT. C - DAY | INT. A - DAY | EXT. B - NIGHT | # Act Two | ## Part','the last scene moves to the top of Act One; the section headings stay where they are');
  ok(m1&&!/\n\n\n/.test(m1)&&/Charlie\.\n\nINT\. A/.test(m1),'no blank lines pile up or go missing when a scene moves');
  const m2=mv('EXT. B - NIGHT','INT. C - DAY',true);
  ok(m2&&heads(m2)==='# Act One | INT. A - DAY | # Act Two | ## Part | INT. C - DAY | EXT. B - NIGHT'&&/EXT\. B - NIGHT\n\n= B synopsis\n\nBravo\.\n$/.test(m2),'a scene dropped after the last scene goes to the end, with its synopsis');
  ok(mv('INT. A - DAY','EXT. B - NIGHT',false)===null&&mv('INT. A - DAY','INT. A - DAY',true)===null,'dropping a scene right where it already is changes nothing');
  ok(m1&&m1.length===src.length+1&&m2&&m2.length===src.length+1&&!/\n\n$/.test(m1+m2),'a move keeps every character of the script (the script just gains a final line break)');
  // suggestions: the script's own names and places
  const w=cmp.scriptWords(items);
  ok(w.names.has('ROY DRAGE')&&![...w.names].some(n=>/\(|\^/.test(n))&&w.places.size>10,'the script’s character names ('+w.names.size+') and places ('+w.places.size+') are collected without extensions');
  const s1=cmp.suggest('RO',true,w),s2=cmp.suggest('INT. B',false,w),s3=cmp.suggest('INT. BANK - N',false,w);
  ok(s1&&s1.from===0&&s1.list.includes('ROY DRAGE'),'typing RO on a fresh line suggests ROY DRAGE');
  ok(s2&&s2.from===5&&s2.list.every(x=>x.startsWith('B'))&&s3&&s3.from===12&&s3.list.includes('NIGHT'),'a scene heading suggests places after INT., and times of day after " - "');
  ok(cmp.suggest('RO',false,w)===null&&cmp.suggest('Ro',true,w)===null&&cmp.suggest('R',true,w)===null,'no suggestions mid-paragraph, in lower case, or after a single letter');
}

section('Daylight theme in different time zones (noon is day, 22:00 and 00:30 are night, 1h before sunset is day, 1h after is night)');
import {execFileSync,spawnSync} from 'node:child_process';
const probe=`import {isNight,guessLocation,sunTimes} from ${JSON.stringify(pathToFileURL(path.join(work,'src','sun.js')).href)};
const l=guessLocation(),r=[];
for(const [m,d] of [[11,21],[5,21],[2,20],[8,22]]){
  const day=new Date(2026,m,d,12),t=sunTimes(day,l.lat,l.lon);
  const setLocal=new Date(Date.UTC(2026,m,d)+((t.set%1440)+1440)%1440*60000);
  r.push(isNight(day,l.lat,l.lon)===false&&isNight(new Date(2026,m,d,22),l.lat,l.lon)&&isNight(new Date(2026,m,d,0,30),l.lat,l.lon)
    &&!isNight(new Date(setLocal.getTime()-3600e3),l.lat,l.lon)&&isNight(new Date(setLocal.getTime()+3600e3),l.lat,l.lon));
}
console.log(JSON.stringify({lat:l.lat,lon:l.lon,ok:r.every(Boolean)}));`;
for(const tz of ['America/Los_Angeles','America/New_York','America/Sao_Paulo','Europe/London','Europe/Berlin','Africa/Lagos','Africa/Johannesburg','Asia/Kolkata','Asia/Tokyo','Australia/Sydney','Pacific/Auckland','Pacific/Honolulu','UTC']){
  const o=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',probe],{env:{...process.env,TZ:tz}}).toString());
  ok(o.ok,tz.padEnd(22)+' ('+o.lat+', '+o.lon+')');
}
// --- The window's place is remembered (the window-state plugin must exist before the window does) ---
{
  const rs=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8'),run=rs.slice(rs.indexOf('pub fn run'));
  ok(/#\[cfg\(desktop\)\]\s*let builder = builder\.plugin\(tauri_plugin_window_state/.test(run)&&run.indexOf('tauri_plugin_window_state')<run.indexOf('.setup('),'the window-state plugin is registered before .setup, so it sees the window being created');
}
// --- Screenplays and notes share one page ---
{
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8');
  ok(/#sc\{[^}]*padding:0 10px;--pg:/.test(css)&&/#ed\.md\{width:calc\(var\(--pg\)\*51\);max-width:none;padding:36px calc\(var\(--pg\)\*6\) 45vh calc\(var\(--pg\)\*9\)/.test(css),'notes use the screenplay page\'s width and margins, and the page has no top or bottom edge');
}
// --- Dual dialogue in Focus mode and with the arrow keys ---
{
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8'),edj=fs.readFileSync(path.join(root,'src/editor.js'),'utf8');
  ok(/\.focus \.dual-grp,\.focus \.img-wrap\{opacity:\.3/.test(css),'Focus mode dims dual dialogue and pictures like other lines');
  const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(on&&!caretMoved\)\{[\s\S]{0,400}doc\.line\(n\)\.to/.test(mj)&&/onCaret:function\(\)\{caretMoved=true/.test(mj)&&/resetDoc\(view,s\.body,note\?'md':'fountain'\);caretMoved=false/.test(mj),'Focus mode starts at the end of the last line when the caret hasn\'t been placed since the file opened');
  ok(/\{key:'ArrowDown',run:intoWidget\(1\)\},\{key:'ArrowUp',run:intoWidget\(-1\)\}/.test(edj),'the arrow keys step into a dual-dialogue pair instead of over it');
}
// --- Library versions are locked ---
{
  const wf=fs.existsSync(path.join(root,'.github/workflows/release.yml'))?'release.yml':'android.yml',y=fs.readFileSync(path.join(root,'.github/workflows/'+wf),'utf8');
  const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json'),'utf8')),pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
  const cl=fs.readFileSync(path.join(root,'src-tauri/Cargo.lock'),'utf8');
  ok(/- run: npm ci\n/.test(y)&&!/npm ci \|\| npm install/.test(y)&&/cargo fetch --locked/.test(y),'builds install exactly the locked library versions ('+wf+')');
  ok(lock.version===pkg.version&&cl.includes('name = "intext"\nversion = "'+pkg.version+'"')&&Object.keys(pkg.dependencies||{}).every(d=>lock.packages['node_modules/'+d]),'the lock files match package.json and the app version');
}
// --- Outlines: New Note › Start from (outlines.js) ---
console.log('\nOutlines');
{
  const O=await import(pathToFileURL(path.join(root,'src/outlines.js')).href);
  const ids=O.OUTLINES.map(o=>o.id).join(',');
  ok(ids==='three-act,freytag,kishotenketsu,fichtean,heros-journey-12,heros-journey-17,story-circle,seven-point,fifteen-beat,sitcom,one-hour,pilot,season,short,sketch','fifteen structures to start an outline from, series and short forms among them');
  ok(O.OUTLINES.every(o=>o.kinds.length&&o.kinds.every(k=>/^(feature|series|short)$/.test(k))&&o.good&&/^[a-zT]/.test(o.good)),'each says which kinds of Binder it fits, and what it\'s good for (written to follow "Good for")');
  const names=k=>O.outlinesFor(k).map(o=>o.name);
  ok(JSON.stringify(names('series').slice(0,4))==='["Sitcom","One-Hour Drama","Pilot","Season Arc"]'&&!names('series').includes('Beat Sheet')&&names('series').includes('Story Circle'),'a Series Binder offers the series forms first (Sitcom, One-Hour Drama, Pilot, Season Arc), then others that fit, and not feature-only ones');
  ok(JSON.stringify(names('short').slice(0,2))==='["Short Film","Sketch"]'&&!names('short').includes('Hero’s Journey (Vogler)')&&names('feature').includes('Beat Sheet')&&!names('feature').includes('Sitcom'),'a Short Binder offers Short Film and Sketch first; a Feature Binder the feature forms');
  ok(O.outlinesFor('undefined').length===O.OUTLINES.length&&O.outlinesFor('').length===O.OUTLINES.length,'an Undefined Binder, or none, offers them all');
  ok(O.OUTLINES.every(o=>o.credit&&o.groups.every(g=>g.beats.length&&g.beats.every(b=>b[0]&&/[?.)]$/.test(b[1])))),'each says where it comes from, and every beat has a heading and a prompt');
  const counts=Object.fromEntries(O.OUTLINES.map(o=>[o.id,o.groups.reduce((n,g)=>n+g.beats.length,0)]));
  ok(counts['heros-journey-12']===12&&counts['heros-journey-17']===17&&counts['story-circle']===8&&counts['seven-point']===7&&counts['fifteen-beat']===15&&counts.kishotenketsu===4,'the stage counts are what their names say: 12, 17, 8, 7, 15, 4 '+JSON.stringify(counts));
  const fb=O.outlineById('fifteen-beat');
  ok(fb.name==='Beat Sheet'&&!/save the cat/i.test(fb.name)&&!O.OUTLINES.some(o=>/\d|\b(twelve|seventeen|fifteen|eight)\b/i.test(o.name))&&O.outlineById('heros-journey-12').name==='Hero’s Journey (Vogler)'&&O.outlineById('heros-journey-17').name==='Hero’s Journey (Campbell)'&&/registered trademark of Blake Snyder Enterprises/.test(fb.credit)&&/isn’t theirs or endorsed/.test(fb.credit),'no counts in the names (the Hero’s Journeys by author); the beat sheet after Snyder is just Beat Sheet, credited, with the trademark noted and no endorsement claimed');
  const t=O.outlineText(O.outlineById('story-circle'),'Night Shift');
  ok(t.startsWith('# Story Circle: Night Shift\n\n> After Dan Harmon’s Story Circle')&&/\n## You\n\nWho is this character, comfortable where they are\?\n\n- \n/.test(t)&&(t.match(/^## /gm)||[]).length===8,'an outline note: a title (with the screenplay\'s), the credit, then a heading, a prompt and an empty bullet per beat');
  const a=O.outlineText(O.outlineById('three-act'),'');
  ok(/^# Three-Act Structure\n/.test(a)&&/\n## Act One: Setup\n\n### Opening\n/.test(a),'acts are headings with their beats under them');
}
// --- Scrollbar audit, Dec 24 ---
console.log('\nScrollbars');
{
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8'),mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/#list\{[^}]*scrollbar-gutter:stable/.test(css)&&/#lookd \.pbody\{[^}]*scrollbar-gutter:stable/.test(css)&&/#helpd \.pbody\{[^}]*scrollbar-gutter:stable/.test(css),
    'the Infodrawer, Settings and Help keep room for a scrollbar on every tab, so switching tabs doesn\'t shift the content sideways');
  ok(/\.nsf\{[^}]*flex:1 1 auto/.test(css)&&!/\.nsf\{[^}]*max-height:min\(56vh/.test(css),'New Screenplay grows with the window and scrolls only on a short screen');
  ok(/\.ptabs\.mR\{[^}]*100% - 64px/.test(css)&&/\.ptabs\+\.pbody\{border-top/.test(css)&&/b===tabs\[tabs\.length-1\]\)el\.scrollTo\(\{left:el\.scrollWidth/.test(mj),
    'tabs that run past the panel fade clearly on the cut-off side (not the line under them), and the last tab scrolls fully into view');
}

// --- Bug hunt, Dec 24: found by fuzzing and long sessions ---
console.log('\nBug hunt fixes');
{
  const save=t=>{const s=meta.splitMeta(t);return meta.joinMeta(s.meta,s.body,s.blocks,s.orig)};
  const seq=t=>{const out=[];for(let i=0;i<3;i++){t=save(t);out.push(t)}return out};
  ok(seq('Title: X').every(x=>x==='Title: X\n\n')&&seq('Title: X\n\n\n').every(x=>x==='Title: X\n\n'),'a screenplay with only a title page saves the same every time (it gained a blank line on each save)');
  ok(save('Title: X\n\nINT. A - DAY\n')==='Title: X\n\nINT. A - DAY\n','with a script below it, the title page and its blank line are untouched');
  const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),cn=mj.match(/function cleanName\(s\)\{[^\n]*\}/)[0];
  const cleanName=new Function('s',cn.replace(/^function cleanName\(s\)\{/,'').replace(/\}$/,''));
  ok(cleanName('.hidden')==='hidden'&&cleanName(' ..Draft')==='Draft'&&cleanName('Act 1.5')==='Act 1.5'&&cleanName('A/B: Test?')==='AB Test','a name can\'t start with a dot (a hidden file the Binder wouldn\'t list): ".hidden" is saved as "hidden"');
  const {fountainToFdx}=await import(pathToFileURL(path.join(root,'src/fdx.js')).href);
  const x=fountainToFdx('INT. A - DAY\n\nBro\u0000ken \uD83D text\u0007 here.\n');
  ok(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(x)&&/Broken\s+text here\./.test(x),'Final Draft export leaves out characters XML forbids (control characters, half an emoji), so the file always opens');
  const mg=fs.readFileSync(path.join(root,'src/margins.js'),'utf8');
  ok(/state\.field\(field,false\)/.test(mg)&&!/state\.field\(field\)[^,]/.test(mg)&&/destroy\(\)\{this\.dead=true/.test(mg),'comment cards look their field up without insisting, and stop once retired (switching screenplays raised "Field is not present")');
}

// --- UI audit, Dec 24: things that showed through, lined up badly or didn't match ---
console.log('\nUI consistency');
{
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8'),ed=fs.readFileSync(path.join(root,'src/editor.js'),'utf8'),mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/body:has\(\.modal:not\(\[hidden\]\)\) \.cm-tooltip-autocomplete\{display:none\}/.test(css)&&/body:has\(\.modal:not\(\[hidden\]\)\) #toast\{bottom:auto;top:/.test(css),
    'with a dialog open, the suggestion list stays behind it and messages show at the top, off the dialog\'s buttons');
  ok(/'next':'Next'/.test(ed)&&/'match case':'Match case'/.test(ed)&&/'replace all':'Replace all'/.test(ed),'the Find and replace bar\'s words are in sentence case');
  ok(/#bbar #bbTrash\.empty\{/.test(css)&&!/#bbar #bbTrash\{background:#c0392b/.test(css)&&/function trashLook\(\)/.test(mj),'Empty Trash is outlined, not solid red, and dimmed when there\'s nothing to empty');
  ok(/html\.ptr \[role=tab\]:focus-visible\{outline:none\}/.test(css),'a dialog opened by a click doesn\'t outline its first tab');
  ok(/\.licrule\{/.test(css)&&/\[=-\]\{10,\}\$\/\.test\(l\)/.test(mj),'the notices\' divider lines are drawn as rules, which don\'t wrap on a phone');
  const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
  const sh=await import(pathToFileURL(path.join(root,'src/shelf.js')).href+'?ui');
  sh.rememberKind('/b/Night Shift','series');
  const html=sh.shelfHtml(['/b/Night Shift','/b/Other','/b/x.fountain']);
  ok(/Night Shift<\/b><em>Series<\/em>/.test(html)&&/Other<\/b><em>Binder<\/em>/.test(html)&&/<em>Screenplay<\/em>/.test(html),'start page covers say what a Binder is for (Series), "Binder" when it isn\'t known yet');
  delete globalThis.localStorage;
}

// --- The notices shipped with the desktop and Android apps (scripts/licenses.mjs) ---
console.log('\nLicense notices');
{
  const L=await import(pathToFileURL(path.join(root,'scripts/licenses.mjs')).href);
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'crates-'));fs.mkdirSync(tmp+'/a');fs.mkdirSync(tmp+'/b');fs.mkdirSync(tmp+'/c');
  fs.writeFileSync(tmp+'/a/LICENSE-MIT','Copyright (c) A people\nMIT text');
  const meta={workspace_members:['me'],packages:[{id:'me',name:'intext',version:'1.0.0',manifest_path:'/x/Cargo.toml'},
    {id:'a',name:'aa',version:'1.0.0',license:'MIT OR Apache-2.0',manifest_path:tmp+'/a/Cargo.toml'},
    {id:'b',name:'cssparser',version:'0.38.0',license:'MPL-2.0',authors:['Simon'],manifest_path:tmp+'/b/Cargo.toml'},
    {id:'c',name:'cc',version:'2.0.0',license:'MIT',authors:['Cee <c@x>'],manifest_path:tmp+'/c/Cargo.toml'}]};
  const r=L.rustNotices(null,meta);
  ok(r.includes('MIT text')&&!/\bintext 1\.0\.0/.test(r),'Rust notices carry each crate\'s own license file, and leave out InText itself');
  ok(r.includes('https://crates.io/crates/cssparser/0.38.0')&&r.includes('Mozilla Public License Version 2.0'),'an MPL-2.0 crate gets its source address, and the MPL text is included');
  ok(/Copyright \(c\) Cee <c@x>\n\nPermission is hereby granted/.test(r),'a crate with no license file gets the standard text of what it declares, with its authors');
  const a=L.androidNotices('+--- androidx.core:core-ktx:1.13.1\n|    +--- org.jetbrains.kotlin:kotlin-stdlib:1.9.0 -> 2.0.21 (*)\n\\--- androidx.core:core-ktx:1.13.1 (*)\n');
  ok(/androidx\.core:core-ktx 1\.13\.1 {2}\(Apache-2\.0\)/.test(a)&&/kotlin-stdlib 2\.0\.21/.test(a)&&a.split('core-ktx').length===2&&a.includes('Apache License'),
    'Android notices list each library once, at the version Gradle picked, with the Apache License text');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  ok(/data-m="licenses"/.test(html)&&/id="licd"/.test(html)&&/trademarks of their owners/.test(html),'Help has Licenses and notices…, which shows the notices with a trademark line');
  // run as the build runs it: every helper is defined by then (0.46.0's first build listed nothing: "Cannot access 'rule'
  // before initialization"), and the Android list made by the workflow is read
  fs.writeFileSync(tmp+'/deps.txt','+--- androidx.core:core:1.13.1\n');
  const run=spawnSync(process.execPath,[path.join(root,'scripts/licenses.mjs')],{env:{...process.env,TAURI_ENV_PLATFORM:'android',ANDROID_DEPS_FILE:tmp+'/deps.txt'},encoding:'utf8'});
  ok(!/before initialization|ReferenceError/.test(run.stderr+run.stdout)&&/1 Android libraries listed/.test(run.stdout),'run by the build, the script lists the Android libraries and reaches the Rust crates without an error '+JSON.stringify((run.stderr||'').split('\n').filter(l=>/initiali|Error/.test(l)).slice(0,2)));
  fs.rmSync(tmp,{recursive:true,force:true});
}

// --- Reading a title page: what's hidden from the Writing Desk, and what a save writes back (meta.js, titlepage.js) ---
console.log('\nReading title pages');
{
  const M=await import(pathToFileURL(path.join(root,'src/meta.js')).href),T=await import(pathToFileURL(path.join(root,'src/titlepage.js')).href);
  const round=t=>{const s=M.splitMeta(t);return M.joinMeta(s.meta,s.body,s.blocks,s.orig)};
  {const cu=M.splitMeta('Episode: 3\nProduction: Night Owl\n\nINT. A - DAY\n'),one=M.splitMeta('Episode: 3\n\nINT. A - DAY\n'),cues=M.splitMeta('MAYA: Hello.\nJOHN: Hi.\n\nINT. A - DAY\n');
   ok(cu.meta.Episode==='3'&&cu.meta.Production==='Night Owl'&&/^INT\. A/.test(cu.body)&&!Object.keys(one.meta).length&&!Object.keys(cues.meta).length,
     'a title page of custom fields only (Episode:, Production:) is a title page; one such line, or capitalized cues (MAYA:, JOHN:), stay script');
   const tight=M.splitMeta('Episode: 3\nProduction: X\nINT. A - DAY\n');
   ok(!Object.keys(tight.meta).length,'custom fields run straight into a scene heading stay script (a title page ends at a blank line)')}
  const fade='FADE IN:\n\nINT. HOUSE - DAY\n\nMaya enters.\n',s1=M.splitMeta(fade);
  ok(!Object.keys(s1.meta).length&&s1.body===fade&&round(fade)===fade,'"FADE IN:" first is the screenplay\'s first line, not an empty title page field (which was left out when saving)');
  const sup=M.splitMeta('SUPER: LOS ANGELES, 1947\n\nINT. OFFICE - NIGHT\n'),cue=M.splitMeta('MAYA: Hello there.\n\nINT. HOUSE - DAY\n');
  ok(!Object.keys(sup.meta).length&&/^SUPER: LOS ANGELES/.test(sup.body)&&!Object.keys(cue.meta).length,'a first line with a colon that isn\'t a title page key (SUPER:, MAYA:) stays in the script, where it\'s seen and printed');
  const rev=M.splitMeta('Revision: Blue\nTitle: Big Fish\nAuthor: Paul\n\nINT. HOUSE - DAY\n');
  ok(rev.meta.Revision==='Blue'&&rev.meta.Title==='Big Fish'&&/^INT\./.test(rev.body),'a key InText doesn\'t know is still kept beside known ones');
  const bom=M.splitMeta('\uFEFFTitle: Big Fish\nAuthor: Paul\n\nINT. HOUSE - DAY\n');
  ok(bom.meta.Title==='Big Fish'&&/^INT\./.test(bom.body),'an invisible byte-order mark at the start (Notepad, Word) doesn\'t hide the title page');
  const glued=M.splitMeta('Title: Big Fish\nINT. HOUSE - DAY\n\nMaya enters.\n');
  ok(glued.meta.Title==='Big Fish'&&glued.body.startsWith('INT. HOUSE - DAY')&&round('Title: Big Fish\nINT. HOUSE - DAY\n\nMaya enters.\n')==='Title: Big Fish\n\nINT. HOUSE - DAY\n\nMaya enters.\n','a scene heading straight under the title page is the script\'s first line (saving adds the blank line between)');
  const odd=M.splitMeta('Title: Big Fish\nWGA Reg #2: 12345\nE-mail: p@x.com\nAuthor(s): Paul\nContact: https://paul.example\n\nINT. HOUSE - DAY\n');
  ok(odd.meta['WGA Reg #2']==='12345'&&odd.meta['E-mail']==='p@x.com'&&odd.meta['Author(s)']==='Paul'&&odd.meta.Title==='Big Fish'&&odd.meta.Contact==='https://paul.example','keys with digits, # or punctuation are keys of their own, not lines glued to the title; a web address isn\'t a key');
  const tabs='Title:\n\tBig Fish\n\tPart 2\nAuthor:   Paul\nDraft date: 1/2/2025\n\nINT. HOUSE - DAY\n';
  ok(round(tabs)===tabs,'a title page nothing changed on is written back exactly as it was (tabs, spacing)');
  {const s=M.splitMeta(tabs);s.meta['Draft date']='12/22/2026';
   ok(M.joinMeta(s.meta,s.body,s.blocks,s.orig)==='Title:\n\tBig Fish\n\tPart 2\nAuthor:   Paul\nDraft date: 12/22/2026\n\nINT. HOUSE - DAY\n','when one field changes (the draft date), only its line is rewritten; the others stay as written')}
  ok(M.joinMeta({},'Title: Big Fish\nAuthor: P\n\nINT.')==='\nTitle: Big Fish\nAuthor: P\n\nINT.'&&M.joinMeta({},'FADE IN:\n\nINT.')==='FADE IN:\n\nINT.','with no title page, a blank line goes on top only when the script would read as one (not for FADE IN:)');
  const cm=T.canonMeta({Title:'Night Shift','Written by':'Jane Roe','E-mail':'jane@x.com',Phone:'555 0100',Revision:'Blue'});
  ok(cm.title==='Night Shift'&&cm.credit==='Written by'&&cm.author==='Jane Roe'&&cm.contact==='jane@x.com\n555 0100'&&cm.revision==='Blue','other names for a field count as it for showing and printing: Written by: as credit and author, E-mail and Phone as contact');
  // the one rule for a title page on top, shared by the reader, the parser and the repair panel
  {
    const Pz=await import(pathToFileURL(path.join(root,'src/parser.js')).href);
    const types=t=>Pz.parse(t.split('\n')).slice(0,2).map(x=>x.type).join(',');
    ok(T.repairTop('FADE IN:\nINT. HOUSE - DAY\n\nMaya enters.')===null&&T.repairTop('SUPER: LOS ANGELES, 1947\nINT. OFFICE - NIGHT')===null,
      'the repair panel never offers to "fix" FADE IN: or SUPER: above a scene heading (its fix deleted the line)');
    ok(T.repairTop('Title: X\nINT. A - DAY')!==null&&T.repairTop('  Title: X\nAuthor: P\n\nINT. A')!==null,'it still offers the real repairs (no blank line under a title page, an indented first line)');
    ok(types('FADE IN:\n\nINT. HOUSE')==='action,blank'&&!/meta/.test(types('SUPER: LOS ANGELES, 1947\n\nINT. OFFICE'))&&types('Title: X\nAuthor: P\n\nINT. A')==='meta,meta',
      'the parser agrees: FADE IN: and SUPER: on top are script (styled and printed), a real title page is title page');
  }
  ok(JSON.stringify(T.splitAuthors('Paul Moore\nJane Roe'))==='{"main":"Paul Moore","co":["Jane Roe"],"join":"lines"}'&&T.authorsShown('Paul Moore\nJane Roe')==='Paul Moore & Jane Roe'&&T.authorsShown('Paul & Jane')==='Paul & Jane',
    'an Authors: block, one name per line, reads as the writer and co-authors and is written back one per line; the header shows it with &');
  {const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),ca=mj.slice(mj.indexOf('function coAuthors('),mj.indexOf('var penSug=null'));
   ok(/row\.hidden=!n\|\|known;/.test(mj)&&!/penPicker|penAddBox/.test(ca),'the Author box holds one name, so a name with "and" in it can be a pen name; co-author lines never offer or add pen names')}
  {
    const sw=fs.readFileSync(path.join(root,'src/sw-template.js'),'utf8');
    ok(/c\.addAll\(FILES\.map\(f=>new Request\(f,\{cache:'reload'\}\)\)\)/.test(sw),'the web app\'s offline copy fetches each file fresh when it installs, never an old page from the browser\'s cache (which opened blank)');
    const mm=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
    ok(/rescueBrowserScript\(\)\.catch/.test(mm)&&/if\(!t\|\|!t\.trim\(\)\|\|t===SAMPLE\|\|store\(KEY\+':rescued'\)\)return;/.test(mm)&&/await writeText\(f,t\);\s*store\(KEY\+':rescued'/.test(mm)&&!/localStorage\.removeItem\(KEY\)|store\(KEY,''\)/.test(mm),
      'a screenplay an InText before 0.36 kept in the browser becomes a file once, on the Shelf; the stored text is left where it was');
  }
  const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/backup\(text\)\.catch/.test(main)&&/var t=orig!=null\?orig:composeText\(\)/.test(main),'the backup made as a screenplay opens is the file exactly as it was read, so a misreading can always be undone from Backups');
  ok(/function lowerMeta\(\)\{return canonMeta\(meta\)\}/.test(main)&&/const cm=canonMeta\(meta\)/.test(fs.readFileSync(path.join(root,'src/fdx.js'),'utf8')),'the PDF and the Final Draft export print fields written under other names');
}
// --- Profiles: the profile file and signed notes (profile.js) ---
console.log('\nProfiles');
{
  const P=await import(pathToFileURL(path.join(root,'src/profile.js')).href);
  ok(P.initialsOf('Paul Moore')==='PM'&&P.initialsOf('Cher')==='C'&&P.initialsOf('mary-kate  olsen')==='MO'&&P.initialsOf('  ')==='','initials from a name: first and last words');
  ok(P.cleanInitials('P]M: x')==='PMx'&&P.cleanInitials('J.-R.')==='J.-R.'&&P.cleanInitials('ABCDEFGH')==='ABCDEF','initials can never break a note: no brackets, colons or spaces, six at most');
  const bg={info:{source:'own',name:'sky.png'},jpeg:'AAEC'};
  const f=P.makeProfileFile({profile:{id:'abcd2345ef',name:'  Paul   Moore ',initials:'PM'},settings:{'fountain:theme':'dark','fountain:keys':'{}','fountain:recent':'[x]','fountain:updmode':'auto'},dictionary:['Elsinore',3],background:bg},new Date('2026-12-22T10:00:00Z'));
  const r=P.readProfileFile(f);
  ok(r.profile.id==='abcd2345ef'&&r.profile.name==='Paul Moore'&&r.profile.initials==='PM'&&r.settings['fountain:theme']==='dark'&&r.settings['fountain:keys']==='{}','a profile file reads back as written: name, initials, settings');
  ok(!('fountain:recent' in r.settings)&&!('fountain:updmode' in r.settings)&&JSON.stringify(r.dictionary)==='["Elsinore"]'&&r.background.jpeg==='AAEC'&&r.background.info.name==='sky.png','only profile settings go in (not recent files or updates); dictionary words and the background picture do');
  const evil=JSON.stringify({format:'intext-profile',version:1,profile:{id:'../../x',name:'X'},settings:{'fountain:theme':'light','fountain:resume':'{"b":"/etc"}'},background:{jpeg:'<script>'}});
  const e=P.readProfileFile(evil);
  ok(e.profile.id!=='../../x'&&/^[a-z0-9]{10}$/.test(e.profile.id)&&!('fountain:resume' in e.settings)&&e.background===null&&e.profile.initials==='X','an imported file can\'t name a path, set anything outside a profile\'s settings, or smuggle in a picture that isn\'t one');
  let m1='',m2='',m3='';try{P.readProfileFile('not json')}catch(x){m1=x.message}try{P.readProfileFile('{"format":"other"}')}catch(x){m2=x.message}try{P.readProfileFile(JSON.stringify({format:'intext-profile',version:9,profile:{}}))}catch(x){m3=x.message}
  ok(/isn’t an InText profile/.test(m1)&&/isn’t an InText profile/.test(m2)&&/newer InText/.test(m3),'a file that isn\'t a profile, or is from a newer InText, says so');
  ok(P.PROFILE_KEYS.includes('fountain:newtitlepage')&&P.PROFILE_KEYS.includes('fountain:keys')&&!P.PROFILE_KEYS.some(k=>/recent|resume|upd|location|cardpanel|last:/.test(k)),'the title page details and shortcuts travel with a profile; recent files, updates, location and panel positions stay on the device');
  // pen names
  const pn=P.cleanPenNames([{name:' Paul  Moore'},{name:'paul moore'},{name:'P. K. Dick',initials:'P]K:D',def:true},{name:'  '},{name:'Jane Roe',def:true}]);
  ok(JSON.stringify(pn)==='[{"name":"Paul Moore","initials":"PM","def":false},{"name":"P. K. Dick","initials":"PKD","def":true},{"name":"Jane Roe","initials":"JR","def":false}]','pen names: no blanks or repeats, safe initials, exactly one default');
  ok(P.cleanPenNames([{name:'A'},{name:'B'}])[0].def&&P.cleanPenNames([]).length===0&&P.readPenNames('nonsense').length===0&&P.defaultPen(pn).name==='P. K. Dick','with no default the first is; a broken list reads as none');
  ok(P.PROFILE_KEYS.includes('fountain:pennames')&&P.PROFILE_KEYS.includes('fountain:cojoin'),'pen names, and & or "and" for co-authors, belong to the profile');
  {
    const T=await import(pathToFileURL(path.join(root,'src/titlepage.js')).href);
    ok(JSON.stringify(T.splitAuthors('Paul Moore & Jane Roe & Kit Marlowe'))==='{"main":"Paul Moore","co":["Jane Roe","Kit Marlowe"],"join":"&"}'&&JSON.stringify(T.splitAuthors('Paul Moore AND Jane Roe'))==='{"main":"Paul Moore","co":["Jane Roe"],"join":"and"}'&&JSON.stringify(T.splitAuthors('Paul Moore'))==='{"main":"Paul Moore","co":[],"join":null}'&&T.splitAuthors('Andrea Anderson').co.length===0,
      'an Author line splits into the writer and co-authors, with the word between them ("Andrea Anderson" is one name)');
    ok(T.splitAuthors('Tom and Jerry Productions').co.length===0&&T.splitAuthors('Smith & Sons').co.length===0&&JSON.stringify(T.splitAuthors('Paul Moore and Tom and Jerry Productions').co)==='["Tom and Jerry Productions"]'&&JSON.stringify(T.splitAuthors('Paul Moore & Studio Ghibli Inc.').co)==='["Studio Ghibli Inc."]','a company name with "and" or & in it (Tom and Jerry Productions, Smith & Sons) stays one name; a full name before a company is still a co-author');
  }
  ok(P.followCopyright('© 2025 Paul Moore','Paul Moore','Jane Roe')==='© 2025 Jane Roe'&&P.followCopyright('(c) Paul Moore','Paul Moore','Jane Roe',2026)==='© 2026 Jane Roe'&&P.followCopyright('© 2025 Studio X','Paul Moore','Jane Roe')===null&&P.followCopyright('','','Jane Roe',2026)==='© 2026 Jane Roe',
    'Copyright follows the Author while it names the old one (keeping its year); a line of the writer\'s own is left alone');
  ok(P.sigText('PM')==='PM: '&&P.sigText('')===''&&P.sigLength('PM: Comment')===4&&P.sigLength('Comment')===0&&P.sigLength('J.-R.: x')===7,'signatures: "PM: " before the note, and how long one is');
  // where they're used
  {
    const mm=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
    ok(/dictionary:await centralWords\(\)/.test(mm)&&/async function centralWords\(\)\{\s*if\(centralLoaded\)return getDict\('central'\);[\s\S]{0,200}readJson\(join\(await appConfigPath\(\),'dictionary\.json'\),\[\]\)/.test(mm),
      'a profile is saved with Your Dictionary\'s words read from where they\'re kept when they haven\'t been loaded yet (the start page), never an empty list');
  }
  const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),mg=fs.readFileSync(path.join(root,'src/margins.js'),'utf8'),edr=fs.readFileSync(path.join(root,'src/editor.js'),'utf8');
  ok(/'\[\['\+sig\+word\+'\]\]'/.test(mg)&&/'<!-- '\+sig\+word\+' -->'/.test(mg),'Add Comment signs comments in screenplays and notes');
  ok(/const signTyped=EditorView\.inputHandler/.test(edr)&&/\.\.\.\(md\?\[\]:\[signTyped\]\)/.test(edr),'typing [[ signs a note in screenplays only (notes use <!-- -->)');
  ok(/if\(!it\|\|id===p\.active\)return;\s*var ok=await ask\(\{title:'Delete Profile'[^}]*danger:true\}\);\s*if\(!ok\)return;\s*var f=await profPath\(id\);if\(await exists\(f\)\)await removePath\(f\)/.test(main),'deleting a profile: never the one in use, always asked first, and its file goes to the Trash (removePath)');
}
// --- Location: looking up a place typed by hand ---
console.log('\nLocation');
{
  const L=await import(pathToFileURL(path.join(root,'src/location.js')).href);
  const places=[{name:'Portland',admin1:'Oregon',country:'United States',country_code:'US',latitude:45.5234,longitude:-122.6762,population:632309},
    {name:'Portland',admin1:'Maine',country:'United States',country_code:'US',latitude:43.6615,longitude:-70.2553,population:66881},
    {name:'Portland',admin1:'Victoria',country:'Australia',country_code:'AU',latitude:-38.3433,longitude:141.6044,population:10900}];
  let asked='';const get=async u=>{asked=u;return {ok:true,json:async()=>({results:places})}};
  let r=await L.lookUp('Portland','','',get);
  ok(r.lat===45.5&&r.lon===-122.7&&r.label==='Portland, Oregon, United States'&&/name=Portland/.test(asked)&&!/Oregon|Maine/.test(asked),'Manual: with only a city, the biggest place of that name wins; only the city name is sent');
  r=await L.lookUp('Portland','ME','USA',get);ok(r.label==='Portland, Maine, United States','a state (even abbreviated) and a country pick the right one');
  r=await L.lookUp('Portland','','Australia',get);ok(r.lat===-38.3&&r.label.endsWith('Australia'),'a country alone picks the one in that country');
  let err='';try{await L.lookUp('Portland','','France',get)}catch(e){err=e.message}ok(/no “Portland” found in France/.test(err),'a place not in that country says so');
  err='';try{await L.lookUp('Portland','','',async()=>{throw new Error('offline')})}catch(e){err=e.message}ok(/couldn’t be reached/.test(err),'offline says so');
  const mem=new Map();globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v))};
  ok(L.locSetting().mode==='tz'&&Number.isFinite(L.currentLocation().lat),'the default is the time zone, and needs nothing');
  L.saveLocSetting({mode:'manual',lat:45.5,lon:-122.7,label:'Portland, Oregon, United States'});
  ok(L.currentLocation().lat===45.5&&/Portland, Oregon, United States \(45\.5° N, 122\.7° W\)/.test(L.describe(L.locSetting())),'a saved place is used, and described with its coordinates');
  const conf=fs.readFileSync(path.join(root,'src-tauri/tauri.conf.json'),'utf8');
  ok(/"connect-src":\s*"[^"]*https:\/\/geocoding-api\.open-meteo\.com/.test(conf)&&fs.existsSync(path.join(root,'src-tauri/Info.plist'))&&/NSLocationWhenInUseUsageDescription/.test(fs.readFileSync(path.join(root,'src-tauri/Info.plist'),'utf8')),'the app may reach the place search, and macOS is told why InText would ask for your location');
}

ok(/UPD_OLDEST='0\.33\.0'/.test(fs.readFileSync(path.join(root,'src/main.js'),'utf8'))&&/semverCmp\(x\.tag_name\.slice\(1\),UPD_OLDEST\)>=0/.test(fs.readFileSync(path.join(root,'src/main.js'),'utf8')),'Check for updates… lists versions from 0.33.0 on');
ok(!/\n  push:\n    tags:/.test(fs.readFileSync(path.join(root,'.github/workflows/release.yml'),'utf8')),'releases are built only when started by hand: publishing (which creates the tag) doesn\'t start another build');
// --- Export to Final Draft (FDX) ---
console.log('\nFinal Draft export');
{
  const {fountainToFdx,runs}=await import(pathToFileURL(path.join(root,'src/fdx.js')).href);
  const x=fountainToFdx('Title: Night Shift\nCredit: Written by\nAuthor: Paul\n\nINT. DINER - NIGHT #4A#\n\nRain on the *glass* & a **neon** sign [[note]].\n\nMAYA\n(quietly)\nStill open?\n\nSAM ^\nNo.\n\n===\n\n> THE END <\n\nCUT TO:\n');
  ok(/<Paragraph Type="Scene Heading" Number="4A"><Text>INT\. DINER - NIGHT<\/Text>/.test(x),'scene headings keep their scene number as Final Draft\'s Number');
  ok(/<Text Style="Italic">glass<\/Text><Text> &amp; a <\/Text><Text Style="Bold">neon<\/Text>/.test(x)&&!/note/.test(x),'emphasis becomes styled text, & is escaped, [[comments]] are left out');
  ok((x.match(/<DualDialogue>/g)||[]).length===1&&/<DualDialogue>[\s\S]*MAYA[\s\S]*SAM[\s\S]*<\/DualDialogue>/.test(x),'dual dialogue: both speakers in one DualDialogue');
  ok(/StartsNewPage="Yes"/.test(x)&&/Type="Action"[^>]*Alignment="Center"><Text>THE END/.test(x)&&/Type="Transition"><Text>CUT TO:/.test(x),'page breaks, centred text and transitions');
  ok(/<TitlePage>[\s\S]*NIGHT SHIFT[\s\S]*Written by[\s\S]*Paul/.test(x),'the title page goes into Final Draft\'s TitlePage');
  ok(JSON.stringify(runs('a *b \\* c* d * e'))===JSON.stringify([{text:'a ',style:''},{text:'b * c',style:'Italic'},{text:' d * e',style:''}]),'a lone * stays a character, \\* is literal');
  const mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/data-m="fdx"/.test(fs.readFileSync(path.join(root,'index.html'),'utf8'))&&/a==='fdx'\)exportFdx\(\)/.test(mjs)&&/uniqueIn\(dir,name,'\.fdx'\)/.test(mjs),'Export > Export to Final Draft (FDX)…: a save dialog on desktop, next to the screenplay on phones (never over another file)');
}
section('The web app (PWA): files, Trash, offline, self-hosting');
{
  const rd=f=>fs.readFileSync(path.join(root,f),'utf8'),nat=rd('src/native.js'),wfs=rd('src/webfs.js'),mjs=rd('src/main.js'),html=rd('index.html');
  ok(/export const isNative=\(\)=>isTauri\(\)\|\|web\(\)/.test(nat)&&(nat.match(/if\(!isTauri\(\)\)return/g)||[]).length>=18,'every file function has a web version (native.js passes it to webfs.js)');
  ok(/if\(!isTauri\(\)\)return \(await W\(\)\)\.toTrash\(path\)/.test(nat)&&!/removeEntry\(name\)/.test(wfs.replace(/async function dropOriginal[\s\S]*?\n/,'')),'in the web app removing goes to InText\'s Trash; nothing else ever removes an entry (only a move\'s old copy)');
  ok(/if\(tauri&&!root\.classList\.contains\('mobile'\)\)\{await \(await import\('@tauri-apps\/api\/core'\)\)\.invoke\('report_problem'/.test(mjs)&&/if\(!tauri\|\|updBusy\)return/.test(mjs)&&/if\(tauri\)\{var w=await appWindow\(\)/.test(mjs),'the web app never calls what only the installed app has (problem reports, the updater, its window)');
  ok(/<script src="\/early\.js"><\/script>/.test(html)&&!/<script>/.test(html),'no inline script in the page, so a strict Content-Security-Policy works');
  const man=JSON.parse(rd('public/manifest.webmanifest'));
  ok(man.start_url==='./'&&man.scope==='./'&&man.display==='standalone'&&man.icons.length===4&&man.icons.every(i=>fs.existsSync(path.join(root,'public',i.src))),'the manifest uses relative addresses (works in a sub-folder) and its icons exist');
  const {writeServiceWorker}=await import(pathToFileURL(path.join(root,'scripts/web-sw.mjs')).href);
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'intext-sw-'));fs.mkdirSync(path.join(d,'assets'));
  for(const f of ['index.html','assets/a-1x2.js','assets/a-1x2.js.map','early.js'])fs.writeFileSync(path.join(d,f),'x');
  writeServiceWorker(d,'9.9.9');const sw=fs.readFileSync(path.join(d,'sw.js'),'utf8');
  ok(/const VERSION="9\.9\.9",FILES=\["\.\/","\.\/assets\/a-1x2\.js","\.\/early\.js","\.\/index\.html"\]/.test(sw),'sw.js lists every file of the build (not source maps, not itself), under this version\'s name');
  const hdr=rd('deploy/security-headers.conf'),csp=hdr.match(/Content-Security-Policy "([^"]+)"/)[1];
  ok(rd('deploy/Caddyfile').includes(csp)&&/script-src 'self';/.test(csp)&&/frame-ancestors 'none'/.test(csp),'nginx and Caddy send the same strict Content-Security-Policy');
  const dk=rd('Dockerfile'),cp=rd('compose.yaml'),srv=rd('server/server.mjs');
  ok(/FROM nginx[^\n]* AS web/.test(dk)&&/AS server\n[\s\S]*USER node[\s\S]*CMD \["node", "server\/server\.mjs"\]\s*$/.test(dk),'the container: the server version by default (last stage, unprivileged user), the plain web app with --target web');
  ok(/intext-data:\/data/.test(cp)&&/127\.0\.0\.1:8080:8080/.test(cp)&&/INTEXT_PASSWORD: \$\{INTEXT_PASSWORD:\?/.test(cp),'compose.yaml keeps Binders in a volume, publishes to this machine only, and won\'t start without a password');
  ok(!/require\(|from '(?!node:)[^']+'/.test(srv),'the server uses only Node\'s own modules');
  ok(/import \* as S from '\.\/serverfs\.js'/.test(wfs)&&(wfs.match(/if\(SRV\)return/g)||[]).length>=16,'in the server version every file function goes to the server (serverfs.js)');
  {const rel=rd('.github/workflows/release.yml'),feed=rd('scripts/updater-feed.mjs');
   const names={mac:'InText_0.35.1_mac_aarch64.app.tar.gz',mac2:'InText_0.35.1_mac_x64.app.tar.gz',win:'InText_0.35.1_win_x64-setup.exe',linux:'InText_0.35.1_linux_amd64.AppImage'};
   const res=[...feed.matchAll(/\['[\w-]+',\/(.+?)\/,/g)].map(m=>new RegExp(m[1]));
   ok(/os: mac \}[\s\S]*os: mac \}[\s\S]*os: win \}[\s\S]*os: linux \}/.test(rel)&&/releaseAssetNamePattern: '\[name\]_\[version\]_\$\{\{ matrix\.os \}\}_\[arch\]\[setup\]\[ext\]'/.test(rel)&&res.length===4&&Object.values(names).every((n,i)=>res[i].test(n)),'release files say which system they are for (mac, win, linux), and the update feed still finds each one');}
  {const {QUOTES,quoteHtml}=await import(pathToFileURL(path.join(root,'src/quotes.js')).href);
   const all=new Set(Array.from({length:QUOTES.length},(_,i)=>quoteHtml((i+.5)/QUOTES.length)));
   ok(QUOTES.length>=8&&QUOTES.every(x=>x.q&&x.by&&x.from)&&all.size===QUOTES.length&&/<blockquote>Nobody knows anything\.<\/blockquote><figcaption>William Goldman <cite>Adventures in the Screen Trade, 1983<\/cite>/.test(quoteHtml(0)),'the start page\'s quotes: each with who said it and where it comes from, and every one can come up');
   ok(!/A Binder is a folder\./.test(rd('index.html').split('id="splash"')[1].split('</div>\n</div>')[0])&&/id="spQuote"/.test(rd('index.html'))&&/quoteHtml\(\)/.test(rd('src/boot.js')),'the start page has a quote instead of the explanation of Binders (that\'s in Help now)');}
  ok(/\.sp-upd\[hidden\]\{display:none\}/.test(rd('src/style.css')),'the phone apps really hide Check for updates on the start page (its display rule no longer overrides hidden)');
  ok(/tests\/webapp\.mjs/.test(rd('.github/workflows/tests.yml'))&&/intext-web-\$v\.zip/.test(rd('.github/workflows/release.yml')),'the web app is tested on every push, and each release gets intext-web-<version>.zip');
}
section('Character Cards and Scene Cards');
{
  const C=await import(pathToFileURL(path.join(root,'src/cards.js')).href);
  const its=parser.parse(`Title: **Night Shift**

INT. DINER - NIGHT #4A#

= Maya closes up; Sam won't leave.

MAYA
We close at two.

SAM (V.O.)
I know.

WAITRESS
More coffee?

EXT. ROOF - DAWN

MAYA (CONT'D)
Again?

COP #2
Freeze.

DETECTIVE O'BRIEN
Easy.

OLD MAN
Hm.

MCKAY ^
Hey.
`.split('\n'));
  const common=new Set(['waitress','cop','old','man','detective']),isC=w=>common.has(w.toLowerCase());
  const cs=C.charactersOf(its,{}),by=n=>cs.find(c=>c.name===n);
  {const P2=parser.parse('INT. DINER - NIGHT\n\nMAYA (30s) wipes the counter. She rose to leave.\n\nSAM\nHey. Where\'s Maya?\n\nEXT. ROOF - DAWN\n\nMaya smokes alone.\n\nINT. CAR - DAY\n\nSAM\nGo.\n\nINT. HALL - DAY\n\nMAYA\nOkay.'.split('\n')),cz=C.charactersOf(P2,{}),m=cz.find(c=>c.name==='MAYA'),s2=cz.find(c=>c.name==='SAM');
   ok(C.sceneMarks(m)==='1, 2, 4ˢ'&&m.first.num==='1'&&C.sceneMarks(s2)==='1ˢ, 3ˢ'&&m.speeches===1,'a character\'s scenes include the ones whose action names them (MAYA, or Maya), with ˢ where they speak; being talked about in dialogue doesn\'t count; First appears goes by both');
   const sm2=C.cardSummary(C.characterCard(m,{title:'NS'}));
   ok(JSON.stringify(sm2.facts[0])==='["First appears","SCN 1, INT. DINER - NIGHT"]'&&JSON.stringify(C.cardSummary('# A\n\n- **First appears:** Scene 4A, INT. X\n').facts[0])==='["First appears","SCN 4A, INT. X"]','First appears says SCN (and cards made before say Scene, shown as SCN on the grid)');
   ok(JSON.stringify(sm2.facts.find(f=>f[0]==='Scenes'))==='["Scenes","1, 2, 4ˢ"]'&&!sm2.facts.some(f=>f[0]==='Speeches'),'the card has one Scenes line (no Speeches); the grid drops the "(ˢ speaks)" key, since it explains ˢ itself');}
  ok(by('MAYA')&&by('MAYA').speeches===2&&by('MAYA').scenes.join()==='4A,2'&&by('SAM')&&!by('SAM (V.O.)')&&cs[0].name==='MAYA','characters: (V.O.) and (CONT\'D) are the same person; scenes by their own number (#4A#) or their place; most present first');
  ok(C.isProperName('MAYA',isC)&&C.isProperName("DETECTIVE O'BRIEN",isC)&&!C.isProperName('WAITRESS',isC)&&!C.isProperName('OLD MAN',isC)&&!C.isProperName('COP #2',isC)&&!C.isProperName('BOTH',isC),'proper names: a name the dictionary doesn\'t know as an ordinary word; descriptions, numbers and groups are not');
  ok(C.titleCase("DETECTIVE O'BRIEN")==="Detective O'Brien"&&C.titleCase('MCKAY')==='McKay'&&C.titleCase('JEAN-LUC')==='Jean-Luc'&&C.characterFile(by('MAYA'))==='Maya.md','names read naturally: Maya, Detective O\'Brien, McKay, Jean-Luc');
  const al=C.charactersOf(its,{'SAM':'MAYA'});
  ok(al.find(c=>c.name==='MAYA').alts.includes('SAM')&&!al.find(c=>c.name==='SAM'),'merged names (Characters tab) count as one character, with the other spelling noted');
  const sc=C.scenesOf(its),t=C.screenplayTitle(its.meta,'Draft.fountain');
  ok(t==='Night Shift'&&C.screenplayTitle({},'Draft 2.fountain')==='Draft 2','the title comes from the title page, without its ** marks; else the file name');
  ok(sc.length===2&&C.sceneFile(sc[0],t)==='Night Shift Scene 4A.md'&&C.sceneFile(sc[1],t)==='Night Shift Scene 2.md'&&sc[0].heading==='INT. DINER - NIGHT','scene cards are named <title> Scene <scene number>');
  const cc=C.characterCard(by('MAYA'),{title:t}),scc=C.sceneCard(sc[0],{title:t});
  ok(/^# Maya\n\n- \*\*Screenplay:\*\* Night Shift\n- \*\*First appears:\*\* SCN 4A, INT\. DINER - NIGHT\n- \*\*Scenes:\*\* 4Aˢ, 2ˢ  \(ˢ speaks\)\n\n/.test(cc)&&/\n\n## Who are they\?\n\n\n## What do they want\?\n\n\n## What’s keeping them from getting it\?\n\n\n## What must they do to get what they want \(or do they\)\?\n\n\n## Notes\n\n\n#character\n$/.test(cc),'a character card: the facts from the screenplay, then the four questions to answer, Notes, tagged #character');
  ok(/^# Night Shift Scene 4A: INT\. DINER - NIGHT\n[\s\S]*- \*\*Characters:\*\* Maya, Sam, Waitress\n\n## Synopsis\n\nMaya closes up; Sam won't leave\.\n/.test(scc)&&/#scene\n$/.test(scc),'a scene card: who speaks in it and its synopsis lines, tagged #scene');
  {const L=C.cardList(null,{heading:'Character Cards',cards:[{label:'Maya',file:'Maya.md'},{label:"Detective O'Brien",file:"Detective O'Brien.md"}]});
   ok(C.isCardList(L)&&/^# Character Cards\n/.test(L)&&/\n- \[Maya\]\(<Maya\.md>\)\n- \[Detective O'Brien\]\(<Detective O'Brien\.md>\)\n\n#cards\n$/.test(L),'the list of cards: a heading, a Markdown link per card, and the #cards tag');
   ok(JSON.stringify(C.listLinks(L).map(l=>l.href))==='["Maya.md","Detective O\'Brien.md"]'&&C.listLinks('[x](http://a.md) [y](notes.md)').length===1,'its links are read back in order (web addresses are not cards)');
   const mine=L.replace("- [Detective O'Brien]","- [Detective O'Brien]").replace('- [Maya](<Maya.md>)\n','')+'';
   const moved=mine.replace('#cards','- [Maya](<Maya.md>)\n- a line of my own\n\n#cards').replace(/\n\n\n/g,'\n\n');
   const up=C.cardList(moved,{cards:[{label:'Maya',file:'Maya.md'},{label:'Sam',file:'Sam.md'}]});
   ok(/O'Brien[\s\S]*Maya[\s\S]*a line of my own\n- \[Sam\]\(<Sam\.md>\)\n\n#cards\n$/.test(up)&&(up.match(/Maya\.md/g)||[]).length===1,'made again: new cards are added at the end; the writer\'s order and own lines stay, nothing is listed twice');
   const sm=C.cardSummary('# Maya\n\n- **Screenplay:** NS\n- **Role:** Lead, Main\n- **Scenes:** 1, 3\n\n## Description\n\nTired, funny.\n\n## Notes\n\n#character\n');
   ok(sm.title==='Maya'&&JSON.stringify(sm.role)==='["Lead","Main"]'&&JSON.stringify(sm.facts)==='[["Scenes","1, 3"]]'&&sm.text==='Tired, funny.','a card in the grid shows its title with its role beside it, its facts and the start of what\'s written in it');
   {const base='# Maya\n\n- **Screenplay:** NS\n- **Scenes:** 1\n\n## Who are they?\n\n- **Role:** not a fact\n';
    const a=C.setCardRole(base,'Lead, Main'),b2=C.setCardRole(a,'Supporting'),c=C.setCardRole(b2,'');
    ok(a==='# Maya\n\n- **Screenplay:** NS\n- **Role:** Lead, Main\n- **Scenes:** 1\n\n## Who are they?\n\n- **Role:** not a fact\n'&&C.cardFact(b2,'role')==='Supporting'&&c===base&&C.setCardRole('# Mine\n\nhello\n','Main')==='# Mine\n\nhello\n','a card\'s Role line follows the Characters tab: added under Screenplay, changed, or taken out; the writer\'s own text and notes that aren\'t cards are left alone');}
   {const cq=C.characterCard({name:'MAYA',first:null,scenes:[],speeches:0,alts:[]},{title:'NS'}).replace('## Who are they?\n\n','## Who are they?\n\nA night-shift   waitress\nwho paints.\n').replace('## What do they want?\n\n',"## what do they want\n\nOut.\n");
    const qs=C.cardSummary(cq);
    ok(JSON.stringify(qs.qa)===JSON.stringify([['Who are they?','A night-shift waitress who paints.'],['What do they want?','Out.'],['What’s keeping them from getting it?',''],['What must they do to get what they want (or do they)?','']])&&qs.text==='','a Character Card\'s tile shows the four questions and their answers (unanswered ones too); a retyped question still counts');
    const more=C.addQuestions(cq);
    ok(C.isCharacterCard(cq)&&C.missingQuestions(cq).length===9&&more.includes('A night-shift   waitress\nwho paints.')&&/must they do to get what they want \(or do they\)\?\n\n\n## How do they see themselves\?\n\n\n[\s\S]*## What is their biggest fear\?\n\n\n## Notes\n\n\n#character\n$/.test(more),'More questions adds the other nine after the four, before Notes, leaving what\'s written alone');
    const one=more.replace('## Who is their best friend?\n\n\n','');
    ok(C.addQuestions(more)===null&&JSON.stringify(C.missingQuestions(one))==='["Who is their best friend?"]'&&C.addQuestions('# X\n\nhi\n')==='# X\n\nhi\n\n## How do they see themselves?\n\n\n'+C.MORE_QUESTIONS.slice(1).map(q=>'## '+q+'\n\n\n').join(''),'it adds only the ones missing (none when it has them all); a card with no Notes gets them at the end');}
   ok(C.cardSummary('# Night Shift Scene 4A: INT. DINER - NIGHT\n\n- **Scene:** 4A\n').title==='INT. DINER - NIGHT','a scene\'s tile is titled with its heading (the scene number is one of its facts)');
   ok(C.sceneListFile('Night Shift')==='Night Shift-scncards.md'&&C.characterListFile('Pilot')==='Pilot-charcards.md'&&C.characterListFile('a/b:c')==='abc-charcards.md'&&JSON.stringify(C.legacyList('Character Cards.md','Pilot'))==='{"kind":"characters","to":"Pilot-charcards.md"}'&&JSON.stringify(C.legacyList('Night Shift Scene Cards.md','Pilot'))==='{"kind":"scenes","to":"Night Shift-scncards.md"}'&&C.legacyList('Pilot-charcards.md','X').to==='Pilot-charcards.md'&&C.legacyList('Maya.md','Pilot')===null,'the lists are <Binder>-charcards.md and <Title>-scncards.md; the names lists had before are recognized, to move them');
   ok(C.CARDS_DIR==='.binder/cards'&&C.cardHref('Characters/Maya.md')==='../../Characters/Maya.md'&&C.resolveRel('.binder/cards','../../Characters/Maya.md')==='Characters/Maya.md'&&C.resolveRel('Characters','Maya.md')==='Characters/Maya.md'&&C.resolveRel('','./a/../b.md')==='b.md'&&C.listKind('Pilot-charcards.md')==='characters'&&C.listKind('X-scncards.md')==='scenes'&&C.listKind('Notes.md')===null,'lists live in .binder/cards and link back up to the cards (../../Characters/Maya.md), which the grid follows');
   ok(C.relinkList('- [Maya](<Maya.md>)\n- [Sam](Sam.md)\n- [web](https://x.y/a.md)\n- [up](<../../Characters/Zed.md>)\n','Characters')==='- [Maya](<../../Characters/Maya.md>)\n- [Sam](<../../Characters/Sam.md>)\n- [web](https://x.y/a.md)\n- [up](<../../Characters/Zed.md>)\n','a list moved into .binder/cards gets its links rewritten (web addresses and links already pointing up are left)');}
  ok(C.leadCharacter(cs)===by('MAYA')&&C.leadCharacter([])===null,'the Lead is whoever speaks most');
  ok(/- \*\*Role:\*\* Lead, Main\n/.test(C.characterCard(by('MAYA'),{title:t,role:'Main',lead:true}))&&!/Role/.test(C.characterCard(by('WAITRESS'),{title:t})),'a character card says the role (and Lead), when there is one');
  {const m=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
   ok(/styleExtra\.roles=Object\.assign\(\{\},roles\)/.test(m)&&/if\(k!=='fonts'&&k!=='sizes'&&k!=='colors'\)styleExtra\[k\]=d\[k\]/.test(m),'roles are kept in the screenplay\'s styles file in .binder (kept when fonts, sizes and colors are saved)');
   ok(/if\(!roles\[t\]\)rest\.some/.test(m)&&/roles\[NEW\]=roles\[NEW\]\|\|roles\[old\]/.test(m),'merging characters keeps a role; renaming one (Replace all) moves its role to the new name');}
  const mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(await exists\(p\)\)\{kept\+\+;todo\[i\]\.have=true;continue\}/.test(mjs)&&/c\.have=x;if\(x\)c\.on=false/.test(mjs),'a card that already exists is never written over');
  ok(!/cardsOk/.test(mjs)&&/return b\?'<button class="mo bmo"/.test(mjs),'Create Cards is in every version, the Android app too');
}

section('Opening a Binder: notes into Notes, older drafts offered into Old Drafts');
{
  const tb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-tidy-')),W=(f,t)=>{fs.mkdirSync(path.dirname(path.join(tb,f)),{recursive:true});fs.writeFileSync(path.join(tb,f),t)};
  W('Pilot v1.fountain','INT. A - DAY\n\nOld.');W('Pilot v2.fountain','INT. A - DAY\n\nNewer.');W('Pilot v3.fountain','INT. A - DAY\n\nNewest.');
  W('Ideas.md','# Ideas');W('todo.txt','fix act 2');W('Research/Diners.md','# Diners');W('Research/Pilot draft.fountain','INT. B - DAY');
  W('Characters/Maya.md','# Maya\n\n- **Screenplay:** X\n\n## Notes\n\n\n#character\n');W('Characters/stray.md','not a card');
  W('Notes/Ideas.md','already here');W('Notes/Old/keep.md','stays');
  const day=86400;fs.utimesSync(path.join(tb,'Pilot v1.fountain'),Date.now()/1000-3*day,Date.now()/1000-3*day);
  fs.utimesSync(path.join(tb,'Pilot v3.fountain'),Date.now()/1000-2*day,Date.now()/1000-2*day);         // v2 is the newest (now)
  asked.length=0;answers.length=0;answers.push('move');
  const closeA=async()=>{await sleep(60);await call("$('auditd').hidden||closeAudit()");await sleep(60)};   // the audit's panel comes first
  W('Tools/app/.git/HEAD','ref');W('Tools/app/README.md','# a code project');W('Tools/app/docs/notes.txt','part of it');
  await call('openBinder('+JSON.stringify(tb)+')');await sleep(150);
  const ex=f=>fs.existsSync(path.join(tb,f));
  const nf=await call("auditFound.filter(f=>/^notes:/.test(f.id)).map(f=>({id:f.id,text:f.text,fix:!!f.fix}))");
  ok(ex('Ideas.md')&&ex('todo.txt')&&ex('Research/Diners.md')&&!C('$')('auditd').hidden&&nf.length===1&&nf[0].fix&&/^4 notes sit outside the Notes folder: /.test(nf[0].text),'opening moves no notes on its own: the audit lists the ones outside Notes, to move if ticked');
  ok(!/Tools\/app/.test(nf[0].id),'notes in a folder holding a code project (.git) aren\'t listed');
  await call("(async()=>{for(const f of auditFound)if(/^notes:/.test(f.id))await f.fix()})()");await closeA();await sleep(150);
  ok(ex('Notes/Ideas 2.md')&&ex('Notes/todo.txt')&&ex('Notes/Research/Diners.md')&&!ex('Ideas.md')&&!ex('todo.txt')&&fs.readFileSync(path.join(tb,'Notes/Ideas.md'),'utf8')==='already here'&&ex('Notes/Old/keep.md'),'notes move into Notes (from the top and from other folders, keeping their folder), never over one already there');
  ok(ex('Characters/Maya.md')&&!ex('Characters/stray.md')&&ex('Notes/Characters/stray.md')&&ex('Research/Pilot draft.fountain'),'cards stay in their card folder (a note there that isn\'t a card moves); screenplays don\'t move');
  ok(asked.includes('Move older drafts?')&&ex('Pilot v2.fountain')&&ex('Old Drafts/Pilot v1.fountain')&&ex('Old Drafts/Pilot v3.fountain')&&!ex('Pilot v1.fountain'),'several screenplays at the top: InText offers to keep the most recently changed (Pilot v2) and move the rest into Old Drafts');
  ok(ex('Tools/app/README.md')&&ex('Tools/app/docs/notes.txt'),'and the code project is left as it was');
  // "Keep them here" stops asking, for good (Binder Settings can offer it again)
  W('Pilot v4.fountain','INT. A - DAY');asked.length=0;answers.push('keep');
  await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(120);
  ok(asked.includes('Move older drafts?')&&ex('Pilot v4.fountain')&&ex('Pilot v2.fountain'),'"Keep them here" leaves them');
  asked.length=0;await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(120);
  ok(!asked.includes('Move older drafts?'),'and isn\'t asked again for the same screenplays');
  W('Pilot v5.fountain','INT. A - DAY');asked.length=0;
  await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(120);
  ok(!asked.includes('Move older drafts?'),'not even when another screenplay arrives at the top (it used to ask again)');
  // Binder Settings can offer it again
  await call('openBinderSettings()');await sleep(100);
  ok(C('$')('bsDrafts').checked===false,'Binder Settings shows it switched off');
  C('$')('bsDrafts').checked=true;C('$')('bsDrafts').fire('change');await call("$('bsetX').onclick()");
  asked.length=0;answers.push('later');
  await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(120);
  ok(asked.includes('Move older drafts?')&&ex('Pilot v5.fountain'),'switched back on, it offers again ("Not now" moves nothing)');
  // a Series Binder keeps its episodes at the top: never offered there
  fs.writeFileSync(path.join(tb,'.binder/binder.json'),JSON.stringify(Object.assign(JSON.parse(fs.readFileSync(path.join(tb,'.binder/binder.json'),'utf8')),{kind:'series'})));
  asked.length=0;await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(120);
  ok(!asked.includes('Move older drafts?'),'never offered in a Series Binder');
  // an Untitled screenplay (just started) isn't counted as a newer draft
  const ub=fs.mkdtempSync(path.join(os.tmpdir(),'intext-unt-'));fs.writeFileSync(path.join(ub,'Pilot.fountain'),'INT. A - DAY');
  await sleep(20);fs.writeFileSync(path.join(ub,'Untitled.fountain'),'');
  asked.length=0;answers.push('later');await call('openBinder('+JSON.stringify(ub)+')');await sleep(150);await call("$('bkd').hidden=true");await closeA();await sleep(120);
  ok(!asked.includes('Move older drafts?'),'a new Untitled screenplay isn\'t a reason to move the real one away');
  await call('openBinder('+JSON.stringify(tb)+')');await closeA();await sleep(80);
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);
}

section('Renames and moves: never over another file; backups and styling go along');
{
  const rb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-mv-')),W=(f,t)=>{fs.mkdirSync(path.dirname(path.join(rb,f)),{recursive:true});fs.writeFileSync(path.join(rb,f),t)};
  const ex=f=>fs.existsSync(path.join(rb,f)),bk=()=>fs.readdirSync(path.join(rb,'.binder/backups')).sort();
  W('Draft.fountain','Title: Draft\n\nINT. A - DAY');W('Other.fountain','INT. B - DAY');W('Act 1/Diner.fountain','INT. C - DAY');
  W('.binder/backups/Draft 2026-12-01 10-00-00.fountain','one');W('.binder/backups/Draft unsaved 2026-12-02 10-00-00.fountain','kept');
  W('.binder/backups/Act 1 - Diner 2026-12-01 10-00-00.fountain','diner');W('.binder/backups/Other 2026-12-01 10-00-00.fountain','other');
  asked.length=0;answers.length=0;answers.push('later');
  await call('openBinder('+JSON.stringify(rb)+')');await sleep(120);await call("$('auditd').hidden||closeAudit()");await sleep(60);
  answers.push('Pilot');await call("renameItem('Draft.fountain',false)");await sleep(40);
  const b1=bk();
  ok(ex('Pilot.fountain')&&b1.includes('Pilot 2026-12-01 10-00-00.fountain')&&b1.includes('Pilot unsaved 2026-12-02 10-00-00.fountain')&&!b1.some(f=>f.startsWith('Draft ')),'a rename takes the file\'s backups along (older "unsaved" ones too)');
  ok(b1.includes('Other 2026-12-01 10-00-00.fountain'),'other files\' backups stay as they are');
  fs.mkdirSync(path.join(rb,'Archive'),{recursive:true});await call('refreshScripts()');
  await call("moveItem('Act 1','Archive',true)");await sleep(40);
  ok(ex('Archive/Act 1/Diner.fountain')&&bk().includes('Archive - Act 1 - Diner 2026-12-01 10-00-00.fountain')&&!bk().includes('Act 1 - Diner 2026-12-01 10-00-00.fountain'),'moving a folder takes the backups of the files in it along');
  const F=await call("auditBinder().then(F=>F.filter(f=>/^backups:/.test(f.id)).length)");
  ok(F===0,'so the audit finds no backups of files that are gone');
  // never over another file: the rename itself refuses, whatever the caller checked
  let err='';try{await call("renameFile(absPath('Other.fountain'),absPath('Pilot.fountain'))")}catch(e){err=e.message}
  ok(/already exists/.test(err)&&fs.readFileSync(path.join(rb,'Pilot.fountain'),'utf8').includes('INT. A')&&ex('Other.fountain'),'renaming onto a name that is taken is refused and both files stay');
  answers.push('pilot');await call("renameItem('Pilot.fountain',false)");await sleep(40);
  ok(ex('pilot.fountain')&&fs.readdirSync(rb).includes('pilot.fountain')&&!fs.readdirSync(rb).includes('Pilot.fountain'),'a change of capitals only is allowed');
  // the code in every storage keeps that rule
  const nat=fs.readFileSync(path.join(root,'src/native.js'),'utf8'),web=fs.readFileSync(path.join(root,'src/webfs.js'),'utf8'),srv=fs.readFileSync(path.join(root,'server/server.mjs'),'utf8');
  ok(/if\(await has\(to\)\)throw takenError\(to\)/.test(nat)&&/if\(await exists\(to\)\)throw new Error/.test(web)&&!/dropOriginal\(to\)/.test(web)&&/if\(a\.abs!==b\.abs&&\(await kindOf\(b\.abs\)\)\)throw taken\(\)/.test(srv),'native, web and server renames all refuse a taken name (the web one no longer removes the file there)');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);
}

section('Structure audit as a Binder opens: a report, fixed only when asked');
{
  const ab=fs.mkdtempSync(path.join(os.tmpdir(),'intext-audit-')),W=(f,t)=>{fs.mkdirSync(path.dirname(path.join(ab,f)),{recursive:true});fs.writeFileSync(path.join(ab,f),t)};
  const ex=f=>fs.existsSync(path.join(ab,f));
  W('Pilot.fountain','Title: Pilot\n\nINT. DINER - NIGHT\n\n[[image: map.png]]\n\n[[image: gone.png]]\n\nTittle: Episode Two\nAuther: Sam\n\nEXT. ROOF - DAWN\n\nWind.\n');
  W('Act 1: Teaser.fountain','INT. A - DAY');W('Pilot (conflicted copy).fountain','INT. A - DAY');
  W('Characters/Maya.md','# Maya\n\n- **Screenplay:** Pilot\n\n#character\n');W('Characters/Zed.md','# Zed\n\n- **Screenplay:** Pilot\n\n#character\n');
  W('.binder/cards/'+path.basename(ab)+'-charcards.md','# Character Cards\n\n- [Maya](<../../Characters/Maya.md>)\n- [Sam](<../../Characters/Sam.md>)\n- [Maya](<../../Characters/Maya.md>)\nmy own line\n\n#cards\n');
  W('.binder/images/map.png','x');W('.binder/images/spare.png','x');W('.binder/images.json',JSON.stringify({'map.png':{width:4},'spare.png':{width:4},'lost.png':{width:4}}));
  W('.binder/backups/Old Script 2026-12-01 10-00-00.fountain','old');W('.binder/backups/.binder - cards - '+path.basename(ab)+'-charcards 2026-12-01 10-00-00.md','list backup');W('.binder/backups/Pilot 2026-12-01 10-00-00.fountain','kept');
  fs.mkdirSync(path.join(ab,'Empty'),{recursive:true});
  asked.length=0;answers.length=0;answers.push('later');
  await call('openBinder('+JSON.stringify(ab)+')');await sleep(250);
  const F=await call("auditFound.map(f=>({group:f.group,id:f.id,fix:!!f.fix}))");
  const has=(g,re,fix)=>F.some(f=>f.group===g&&re.test(f.id)&&f.fix===fix);
  ok(await call("!$('auditd').hidden")&&F.length>=10,'opening a Binder with problems shows the audit panel ('+F.length+' findings)');
  ok(has('Cards',/^gone:.*Sam\.md/,true)&&has('Cards',/^dup:.*Maya\.md/,true)&&has('Cards',/^orphan:Characters\/Zed\.md/,true),'cards: a card that\'s gone, one listed twice, one no list has');
  ok(has('Leftovers',/^backups:Old Script\.fountain$/,true)&&has('Leftovers',/^imgmissing:lost\.png$/,true)&&has('Leftovers',/^imgunused:spare\.png$/,true)&&!F.some(f=>/Pilot\.fountain/.test(f.id)&&f.group==='Leftovers'),'leftovers: backups of a file that\'s gone (not of one still here), a picture listed but missing, one nothing uses');
  ok(!F.some(f=>/charcards/.test(f.id)&&/^backups:/.test(f.id)),'backups of a card list (in .binder/cards) aren\'t taken for leftovers');
  ok(has('Folders and names',/^empty:Empty$/,true)&&has('Folders and names',/^name:Act 1: Teaser\.fountain$/,true)&&has('Folders and names',/^conflict:Pilot \(conflicted copy\)/,false),'folders and names: an empty folder, a name Windows can\'t hold, a sync conflict copy (to look at, not fix)');
  ok(has('In the screenplays',/^imgref:Pilot\.fountain:gone\.png$/,false)&&has('In the screenplays',/^midtp:Pilot\.fountain:9$/,true),'in the screenplays: a picture that isn\'t there (to look at), a title page further down to repair');
  ok(ex('Empty')&&ex('Act 1: Teaser.fountain')&&ex('.binder/images/spare.png'),'nothing is changed before the writer says so');
  // the writer leaves the conflict and the empty folder, fixes the rest
  await call("[...auditFound].forEach((f,i)=>{if(/^empty:/.test(f.id))f.fix=null})");
  const done=await call("(async()=>{let n=0;for(const f of auditFound)if(f.fix){await f.fix();n++}return n})()");
  ok(done===8,'the 8 the writer left ticked are fixed (the empty folder unticked)');
  const list=fs.readFileSync(path.join(ab,'.binder/cards/'+path.basename(ab)+'-charcards.md'),'utf8'),scr=fs.readFileSync(path.join(ab,'Pilot.fountain'),'utf8'),imgs=JSON.parse(fs.readFileSync(path.join(ab,'.binder/images.json'),'utf8'));
  ok(!/Sam\.md/.test(list)&&(list.match(/Maya\.md/g)||[]).length===1&&/Zed\.md/.test(list)&&/my own line/.test(list),'fixed: the list loses the gone card and the repeat, gains Zed, keeps the writer\'s own line');
  ok(!ex('.binder/backups/Old Script 2026-12-01 10-00-00.fountain')&&ex('.binder/backups/Pilot 2026-12-01 10-00-00.fountain')&&trashed.some(t=>/Backups of files no longer in the Binder /.test(t)&&fs.readdirSync(path.join(trashDir,trashed.indexOf(t)+1+' '+path.basename(t))).includes('Old Script 2026-12-01 10-00-00.fountain'))&&!ex('.binder/images/spare.png')&&trashed.some(t=>/spare\.png/.test(t))&&!imgs['lost.png']&&!imgs['spare.png']&&imgs['map.png'],'backups of the gone file and the unused picture go to the Trash; the missing picture leaves the list; the used one stays');
  ok(ex('Act 1 - Teaser.fountain')&&!ex('Act 1: Teaser.fountain')&&/Title: Episode Two\nAuthor: Sam/.test(scr)&&ex('Pilot (conflicted copy).fountain')&&ex('Empty'),'the name is made safe, the title page further down repaired; the conflict copy and the folder the writer left stay');
  // "Leave it" remembers: opened again, only something new brings the panel back
  await call("closeAudit()");await call("store('fountain:auditleft:'+binder,JSON.stringify([]))");
  await call('openBinder('+JSON.stringify(ab)+')');await sleep(250);
  ok(await call("!$('auditd').hidden"),'opened again: what\'s still there (the conflict copy, the empty folder) is shown');
  await call("$('auditX').onclick()");await sleep(60);
  await call('openBinder('+JSON.stringify(ab)+')');await sleep(250);
  ok(await call("$('auditd').hidden"),'after "Leave it", the same findings don\'t bring it back');
  W('Another: one.md','x');fs.mkdirSync(path.join(ab,'Empty2'));
  await call('openBinder('+JSON.stringify(ab)+')');await sleep(250);
  ok(await call("!$('auditd').hidden"),'something new does');
  await call("closeAudit()");await sleep(60);
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(120);await call("$('auditd').hidden||closeAudit()");await sleep(60);
}

section('Thinning backups: offered by the audit, the rest to the Trash in one folder');
{
  const A=auditStub,now=new Date(2026,11,14,20,0,0),H=36e5,D=24*H;
  const nm=(base,t)=>{const p=n=>String(n).padStart(2,'0');return base+' '+t.getFullYear()+'-'+p(t.getMonth()+1)+'-'+p(t.getDate())+' '+p(t.getHours())+'-'+p(t.getMinutes())+'-'+p(t.getSeconds())+'.fountain'};
  // a year of work on Pilot: a backup every 15 minutes, 9am to 5pm, every day
  const names=[];for(let d=0;d<365;d++)for(let q=0;q<32;q++)names.push(nm('Pilot',new Date(2026,11,14-d,9,q*15)));
  names.push(nm('Gone',new Date(2025,0,1)),nm('Gone',new Date(2025,0,2)));
  const drop=new Set(A.backupsToThin(names,new Set(['Pilot.fountain']),now)),kept=names.filter(n=>n.startsWith('Pilot')&&!drop.has(n));
  const at=n=>{const m=n.match(/(\d{4})-(\d\d)-(\d\d) (\d\d)-(\d\d)/);return new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5])};
  ok(kept.filter(n=>now-at(n)<D).length===32&&names.filter(n=>n.startsWith('Pilot')&&now-at(n)<D).every(n=>!drop.has(n)),'every backup from the last day is kept');
  const days=new Set(kept.filter(n=>now-at(n)>=D&&now-at(n)<30*D).map(n=>at(n).toDateString()));
  ok(kept.filter(n=>now-at(n)>=D&&now-at(n)<30*D).length===days.size&&days.size>=28,'one a day for the last month ('+days.size+' days)');
  const old=kept.filter(n=>now-at(n)>=30*D);
  ok(old.length>=45&&old.length<=50,'one a week before that ('+old.length+' weeks)');
  ok(kept.length<200&&drop.size>11000&&![...drop].some(n=>n.startsWith('Gone')),'a year\'s '+names.length+' backups thin to '+kept.length+'; backups of a file that\'s gone aren\'t touched (another finding)');
  // the newest 10 always stay, however old
  const idle=[];for(let q=0;q<20;q++)idle.push(nm('Idle',new Date(2025,5,1,9,q*15)));
  const di=A.backupsToThin(idle,new Set(['Idle.fountain']),now);
  ok(di.length===10&&idle.slice(0,10).every(n=>di.includes(n)),'a file left alone for months keeps its newest 10 in full');
  // the writer's choice: by number, or by age with their own number of daily days
  const byN=new Set(A.backupsToThin(names,new Set(['Pilot.fountain']),now,{mode:'count',keep:50})),keptN=names.filter(n=>n.startsWith('Pilot')&&!byN.has(n));
  const newest50=names.filter(n=>n.startsWith('Pilot')).sort((a,b)=>at(b)-at(a)).slice(0,50);
  ok(keptN.length===50&&keptN.every(n=>newest50.includes(n)),'by number: each file keeps exactly its newest 50');
  const t90=new Set(A.backupsToThin(names,new Set(['Pilot.fountain']),now,{mode:'age',days:90})),d90=names.filter(n=>n.startsWith('Pilot')&&!t90.has(n));
  ok(new Set(d90.filter(n=>now-at(n)>=D&&now-at(n)<90*D).map(n=>at(n).toDateString())).size>=88&&d90.length>kept.length,'by age with 90 days: one a day for 90 days, then weekly');
  ok(JSON.stringify(A.backupRule({mode:'count',keep:'2'}))==='{"mode":"count","days":30,"keep":5}'&&JSON.stringify(A.backupRule({days:9999,keep:'x'}))==='{"mode":"age","days":365,"keep":50}'&&A.backupRule(null).mode==='age','the rule falls back to sensible numbers (age, 30 days; at least 5 kept, at most 365 days)');
  // in a Binder: the audit offers it, and the fix sends the extras to the Trash as one folder
  const tb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-thin-')),W=(f,t)=>{fs.mkdirSync(path.dirname(path.join(tb,f)),{recursive:true});fs.writeFileSync(path.join(tb,f),t)};
  W('Pilot.fountain','INT. A - DAY');
  const real=new Date(),bn=[];for(let d=40;d<80;d++)for(let q=0;q<3;q++)bn.push(nm('Pilot',new Date(real.getFullYear(),real.getMonth(),real.getDate()-d,9,q*15)));
  bn.forEach(n=>W('.binder/backups/'+n,'x'));
  answers.length=0;answers.push('later');
  await call('openBinder('+JSON.stringify(tb)+')');await sleep(200);
  const f=await call("auditFound.filter(f=>/^thin:/.test(f.id)).map(f=>({text:f.text,fix:!!f.fix}))");
  // what the rule takes, worked out from what's really in the folder (opening the Binder adds a backup of its own, which counts
  // among the newest ten; leaving it out made this depend on the day the tests run)
  const want=A.backupsToThin(fs.readdirSync(path.join(tb,'.binder/backups')),new Set(['Pilot.fountain']));
  ok(f.length===1&&f[0].fix&&f[0].text.startsWith(want.length+' older backups of Pilot can go:')&&fs.readdirSync(path.join(tb,'.binder/backups')).filter(n=>bn.includes(n)).length===bn.length,'the audit offers to thin them ('+want.length+' of '+bn.length+'), changing nothing yet');
  const before=trashed.length;
  await call("(async()=>{for(const f of auditFound)if(/^thin:/.test(f.id))await f.fix()})()");
  const t1=trashed.slice(before);
  ok(t1.length===1&&/Older backups \d{4}-/.test(t1[0])&&fs.readdirSync(path.join(trashDir,before+1+' '+path.basename(t1[0]))).length===want.length&&fs.readdirSync(path.join(tb,'.binder/backups')).filter(n=>bn.includes(n)).length===bn.length-want.length,'fixed: the extras went to the Trash together, as one folder ("Older backups …")');
  ok(!fs.readdirSync(path.join(tb,'.binder')).some(n=>/^Older backups/.test(n)),'and nothing is left behind in .binder');
  // the backup schedule, in Binder Settings: saved in .binder/binder.json, and thinned on at once
  await call("$('bkd').hidden=true");
  bn.slice(0,60).forEach(n=>W('.binder/backups/'+n,'x'));
  await call('openBinderSettings()');await sleep(100);
  ok(!C('$')('bsetd').hidden&&C('$')('bsAge').checked&&String(C('$')('bsDays').value)==='30'&&String(C('$')('bsKeep').value)==='50'&&/No schedule chosen yet/.test(C('$')('bsRuleNote').textContent),'Binder Settings has the backup schedule (by age, 30 days, by default; not chosen yet)');
  await call("$('bsCount').checked=true;$('bsAge').checked=false;$('bsKeep').value='20';$('bsRuleGo').onclick()");await sleep(250);
  ok(/on their own as the Binder opens/.test(C('$')('bsRuleNote').textContent),'once saved, it says backups beyond it go to the Trash on their own');
  await call("$('bsetX').onclick()");
  const info=JSON.parse(fs.readFileSync(path.join(tb,'.binder/binder.json'),'utf8'));
  ok(info.backups&&info.backups.mode==='count'&&info.backups.keep===20&&info.app==='InText'&&info.version>=1,'saving keeps the rule in .binder/binder.json (the rest of the file as it was)');
  const pil=()=>fs.readdirSync(path.join(tb,'.binder/backups')).filter(n=>n.startsWith('Pilot '));
  ok(pil().length===20&&trashed.slice(-1)[0].includes('Older backups')&&toasts.some(t=>/^Moved \d+ older backups to the Trash, on this Binder’s backup schedule\./.test(t)),'choosing a schedule is the go-ahead: the spare backups go to the Trash at once, as one folder');
  // and from then on, as the Binder opens, without asking
  bn.slice(0,30).forEach(n=>W('.binder/backups/'+n,'x'));const tb4=trashed.length;
  answers.push('later');await call('openBinder('+JSON.stringify(tb)+')');await sleep(250);
  const afterOpen=pil().length;bn.slice(0,30).forEach(n=>W('.binder/backups/'+n,'x'));const fA=await call("auditBinder().then(F=>F.filter(f=>/^thin:/.test(f.id)).length)");
  ok(afterOpen===20&&trashed.length===tb4+1&&fA===0,'opening the Binder thins on the chosen schedule by itself (the audit doesn\'t ask)');
  await call("$('auditd').hidden||closeAudit()");await sleep(60);
  // if the Trash refuses the folder, every file goes back where it was
  W('.binder/backups/x 2026-01-01 10-00-00.fountain','a');W('.binder/backups/x 2026-01-02 10-00-00.fountain','b');
  const realRm=ctx.removePath;ctx.removePath=async()=>{throw new Error('Trash unavailable')};
  let terr='';try{await call("trashTogether(bpath('backups'),['x 2026-01-01 10-00-00.fountain','x 2026-01-02 10-00-00.fountain'],'Test')")}catch(e){terr=e.message}
  ctx.removePath=realRm;
  ok(terr==='Trash unavailable'&&fs.existsSync(path.join(tb,'.binder/backups/x 2026-01-01 10-00-00.fountain'))&&fs.existsSync(path.join(tb,'.binder/backups/x 2026-01-02 10-00-00.fountain')),'if the Trash refuses, the backups go back and the fix reports it');
  await call("$('auditd').hidden||closeAudit()");await sleep(60);
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(120);await call("$('auditd').hidden||closeAudit()");await sleep(60);
}

section('Android updates: the download goes through Android\'s download manager, with fallbacks that say what to do');
{
  const patch=fs.readFileSync(path.join(root,'scripts/android-patch.mjs'),'utf8'),mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/fun download\(url: String, name: String\): String/.test(patch)&&/OURS\.none \{ url\.startsWith\(it \+ "releases\/download\/"\) \}/.test(patch)&&/"https:\/\/github\.com\/TheMoorePaul\/intext-screentyper\/", "https:\/\/github\.com\/TheMoorePaul\/intext\/"/.test(patch)&&/DownloadManager\.Request/.test(patch)&&/setDestinationInExternalPublicDir\(Environment\.DIRECTORY_DOWNLOADS, name\)/.test(patch)&&/VISIBILITY_VISIBLE_NOTIFY_COMPLETED/.test(patch),'the app\'s bridge downloads only InText\'s own release files (under the repository\'s new name or its old one, which GitHub redirects), into Downloads, with a notification that installs it');
  ok(!/\$\{(?!pkg\}|ind\})/.test(patch.slice(patch.indexOf('fs.writeFileSync(act,'),patch.indexOf('console.log(\'Android project patched'))),'(the Kotlin has no stray ${…} the patch script would fill in)');
  // the page: download manager first, then the browser (an app from before), then the link to copy or the release page
  const g=mjs.slice(mjs.indexOf('async function getApk('),mjs.indexOf('function openLink('));
  ok(g.indexOf('InTextLinks.download')>-1&&g.indexOf('InTextLinks.download')<g.indexOf('openLink(apk.browser_download_url)')&&/Copy the link/.test(g)&&/Open the release page/.test(g),'Download tries Android\'s download manager, then the browser, then offers the link to copy or the release page');
  const shim={};vm.runInNewContext(g+';this.getApk=getApk',Object.assign(shim,{window:{InTextLinks:{download:(u,n)=>(shim.got=[u,n],'ok')}},toast:t=>shim.t=t,openLink:()=>false,ask:async()=>null,navigator:{},store:()=>null,APK_GOT:'k'}));
  await shim.getApk('0.39.0',{browser_download_url:'https://github.com/TheMoorePaul/intext-screentyper/releases/download/v0.39.0/InText_0.39.0_droid_aarch64.apk',name:'InText_0.39.0_droid_aarch64.apk'},'');
  ok(shim.got&&shim.got[1]==='InText_0.39.0_droid_aarch64.apk'&&/tap the notification to install/.test(shim.t),'(it hands over the APK\'s address and name, and says to tap the notification)');
  const sh2={asked:null};vm.runInNewContext(g+';this.getApk=getApk',Object.assign(sh2,{window:{InTextLinks:{download:()=>'error: Download manager is disabled'}},toast:t=>sh2.t=t,openLink:()=>false,ask:async o=>{sh2.asked=o;return null},navigator:{}}));
  await sh2.getApk('0.39.0',{browser_download_url:'https://github.com/x/y.apk',name:'y.apk'},'');
  ok(/Download manager is disabled/.test(sh2.t)&&sh2.asked&&/https:\/\/github\.com\/x\/y\.apk/.test(sh2.asked.message),'when it can\'t start, it says why and shows the link');
}

section('Motion: one set of durations and one easing, and none of it with Reduce motion');
{
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8');
  const decls=[...css.matchAll(/(?:transition|animation):([^;}]+)/g)].map(m=>m[1]);
  const raw=decls.filter(d=>/(^|[\s,])\.?\d*\.?\d+m?s\b/.test(d.replace(/visibility 0s( var\(--t(-fast|-slow)?\))?/g,'').replace(/\b0s\b/g,'')));
  ok(/--t-fast:120ms;--t:180ms;--t-slow:260ms;--ease:cubic-bezier\(.2,.7,.2,1\)/.test(css)&&decls.length>30&&!raw.length,'every transition and animation uses the motion tokens (fast, normal, slow; one easing)'+(raw.length?': '+raw.slice(0,3).join(' | '):''));
  ok(!decls.some(d=>/ease|linear|cubic-bezier|steps/.test(d.replace(/var\(--ease\)/g,''))),'and no other easing anywhere');
  ok(/@media \(prefers-reduced-motion:reduce\)\{\n  \*,\*::before,\*::after\{transition-duration:0s!important;animation-duration:0s!important/.test(css),'Reduce motion turns all of it off');
  ok(/prefers-reduced-motion: reduce\)'\)\.matches\?'auto':'smooth'/.test(fs.readFileSync(path.join(root,'src/shelf.js'),'utf8')),'(the Shelf\'s smooth scrolling too)');
}

section('Settings: spelling on or off, updates by themselves or not');
{
  const sp=await import(pathToFileURL(path.join(root,'src/spell.js')).href);
  sp.setSpellOn(false);const off=sp.isMisspelled('xqzzyv');sp.setSpellOn(true);
  ok(off===false,'with Check spelling off, no word counts as misspelled (nothing is underlined)');
  const mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(!manual\)\{if\(updMode\(\)==='manual'\)return;/.test(mjs)&&/if\(Date\.now\(\)-last>=DAY\)checkForUpdate\(false\)/.test(mjs),'Update manually: the quiet check at start-up and once a day does nothing (Check for updates… still works); the others look once a day');
  // the schedule: Scan for updates unless chosen; the old switch's "off" means Update manually; Automatic installs only while it's still chosen
  {const um=mjs.slice(mjs.indexOf('function updMode()'),mjs.indexOf('\n',mjs.indexOf('function updMode()')));
   const S={},f=new Function('store',"var UPD_MODE='fountain:updmode',UPD_MODES=['manual','scan','auto'];"+um+';return updMode')(k=>S[k]||'');
   const a=f();S['fountain:autoupd']='0';const b=f();S['fountain:updmode']='auto';const c=f();S['fountain:updmode']='weird';delete S['fountain:autoupd'];const d=f();
   ok(a==='scan'&&b==='manual'&&c==='auto'&&d==='scan','Scan for updates by default; an old "Look for updates by itself: off" becomes Update manually; a chosen schedule is kept');}
  ok(/if\(updMode\(\)!=='auto'\)\{autoPending=null;return\}/.test(mjs)&&/await up\.download\(\);[^\n]*\n\s*if\(updMode\(\)!=='auto'\)\{autoPending=null;return\}\n\s*if\(idleFor\(\)<IDLE_UPD\)return;/.test(mjs)&&!/await up\.download\(\);\s*\/\/ quietly/.test(mjs)&&/IDLE_UPD=30\*60\*1000/.test(mjs),'Automatic updates download and install only after 30 idle minutes (nothing held in memory while waiting), and not at all once another schedule is chosen (checked again just before installing)');
  ok(C('backupMinutes')()===30,'a backup copy every 30 minutes unless Settings › Saving says otherwise');
  C('store')('fountain:backupmin','45');const m45=C('backupMinutes')();C('store')('fountain:backupmin','7');const bad=C('backupMinutes')();C('store')('fountain:backupmin','');
  ok(m45===45&&bad===30,'(45 is kept; a value that isn\'t one of the choices falls back to 30)');
  const ub=fs.mkdtempSync(path.join(os.tmpdir(),'intext-kind-'));fs.mkdirSync(path.join(ub,'.binder'));fs.writeFileSync(path.join(ub,'.binder/binder.json'),'{"app":"InText","version":1}');
  ok(await call('kindOf('+JSON.stringify(ub)+')')==='undefined'&&C('KINDS').undefined==='Undefined','a Binder that was never labelled counts as Undefined (and is labelled so under On Your Shelf)');
  fs.writeFileSync(path.join(ub,'.binder/binder.json'),'{"app":"InText","version":1,"kind":"short"}');
  ok(await call('kindOf('+JSON.stringify(ub)+')')==='short','one that says Short is a Short');
  ok(/'Alt-ArrowLeft'/.test(fs.readFileSync(path.join(root,'src/keys.js'),'utf8'))&&/navBack/.test(mjs)&&/addEventListener\('keydown',function\(e\)\{\n  if\(recording\|\|mobile/.test(mjs),'Alt+arrows: back, forward, reload and On Your Shelf are shortcuts (changeable), caught before the editor and the browser');
  ok(/pdfOpts=pdfDefaults\(\);/.test(mjs)&&!/store\('fountain:pdf',JSON\.stringify\(pdfOpts\)\)/.test(mjs),'each PDF starts from Settings › Export, and the PDF panel never changes those defaults');
}

section('Features that used to get in each other\'s way');
{
  // Reload (Alt+↑) with nothing changed outside InText: nothing is replaced, so undo and the cursor stay
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);await call("$('auditd').hidden||closeAudit()");
  await call("openScript('Win.fountain')");await sleep(20);await call('flush()');
  toasts.length=0;const before=docText;await call("$('splash').classList.add('closed');reloadDoc()");await sleep(30);
  ok(toasts.some(t=>/is up to date/.test(t))&&docText===before,'Reload with nothing changed elsewhere: "up to date", nothing replaced (undo and the cursor kept)');
  fs.writeFileSync(path.join(tmp,'Win.fountain'),before+'\nCHANGED OUTSIDE\n');toasts.length=0;
  await call('reloadDoc()');await sleep(30);
  ok(toasts.some(t=>/Reloaded .*changed outside InText/.test(t))&&/CHANGED OUTSIDE/.test(docText),'changed by another app: read again');
  // by number: the note says how much time that covers at the backup interval
  C('store')('fountain:backupmin','5');
  await call("$('bsCount').checked=true;$('bsAge').checked=false;$('bsKeep').value='20';ruleNote({mode:'count',keep:20,chosen:true})");
  const note5=C('$')('bsRuleNote').textContent;C('store')('fountain:backupmin','');
  ok(/every 5 minutes .* 20 backups cover up to about 2 hours of writing/.test(note5),'20 backups at one every 5 minutes: the note says they cover up to about 2 hours ("'+note5.slice(-80)+'")');
  // shortcuts: two actions on the same keys are found (an old custom shortcut against the new Alt defaults)
  const k=await import(pathToFileURL(path.join(root,'src/keys.js')).href);
  ok(k.clashes().length===0,'the defaults never clash');
  {
    ok(k.optionLetters('Mod-Alt-˚')==='Mod-Alt-k'&&k.optionLetters('Mod-Alt-µ')==='Mod-Alt-m'&&k.optionLetters('Mod-Alt-ArrowLeft')==='Mod-Alt-ArrowLeft'&&k.optionLetters('Mod-Shift-z')==='Mod-Shift-z',
      'Mac Option shortcuts kept as the symbol typed (before 0.44) turn back into their letter, once');
    const ks=fs.readFileSync(path.join(root,'src/keys.js'),'utf8');
    ok(/for\(const o in custom\)if\(o!==id&&same\(custom\[o\],d\)\)return '';/.test(ks),'a default never takes a key the writer gave to something else (Add Comment\'s Ctrl+Alt+M on an older custom shortcut)');
  }
  {
    const E=o=>Object.assign({key:'',code:'',metaKey:false,ctrlKey:false,altKey:false,shiftKey:false},o);
    ok(k.fromEventOn(E({key:'µ',code:'KeyM',metaKey:true,altKey:true}),true)==='Mod-Alt-m'&&k.fromEventOn(E({key:'Dead',code:'KeyN',metaKey:true,altKey:true}),true)==='Mod-Alt-n',
      'on a Mac, Option shortcuts are read by the key\'s place: ⌘⌥M is Mod-Alt-m though it types µ (and ⌥N, a dead key, still counts)');
    ok(k.fromEventOn(E({key:'µ',code:'KeyM',ctrlKey:true,altKey:true}),false)==='Mod-Alt-µ'&&k.fromEventOn(E({key:'m',code:'KeyM',ctrlKey:true,altKey:true}),false)==='Mod-Alt-m'&&k.fromEventOn(E({key:'Alt',code:'AltLeft',altKey:true}),true)===null,
      'elsewhere by the letter typed: AltGr+M on a German keyboard keeps typing µ instead of adding a comment');
  }
  // New Screenplay: ⌘N / Ctrl+N in the apps (Tauri); a browser keeps Ctrl+N for a new window, so the web app has no key for it
  {
    const ks=fs.readFileSync(path.join(root,'src/keys.js'),'utf8');
    ok(k.ACTIONS.some(a=>a.id==='newScript'&&a.label==='New Screenplay')&&k.getKey('newScript')===''&&/id:'newScript',label:'New Screenplay',def:inApp\?'Mod-n':''/.test(ks)&&/__TAURI_INTERNALS__/.test(ks),
      'New Screenplay has a shortcut row: ⌘N / Ctrl+N in the apps, none by default in a browser');
    const ok2=/matches\(e,'newScript'\)\)\{e\.preventDefault\(\);if\(native&&!document\.querySelector\('\.modal:not\(\[hidden\]\)'\)\)newScreenplayHere\(\)/.test(fs.readFileSync(path.join(root,'src/main.js'),'utf8'));
    ok(ok2,'the shortcut opens New Screenplay where you are, never over another panel');
  }
  // the Old Drafts offer and quiet Back/Forward: in the source, Back into another Binder skips its open-time checks
  const mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(quietOpen\)return;/.test(mjs)&&/quietOpen=true;try\{await openBinder/.test(mjs),'Back or Forward into another Binder doesn\'t run its setup, thinning and audit again');
  ok(/getFontMarks\(view\),keepS=getSizeMarks\(view\)/.test(mjs)&&/setFontMarks\(view,keepF\);setSizeMarks\(view,keepS\)/.test(mjs),'restoring a backup keeps the fonts and text sizes');
  // updates: going back to a version holds it; Later skips that version on desktop as on Android; installs wait for panels
  // and for a device that just woke
  ok(/if\(pinnedHere\(\)\)return;/.test(mjs)&&/store\(UPD_PIN,updReleases\.length&&v!==updReleases\[0\]\.v\?v:''\)/.test(mjs),'going back to an earlier version with Check for updates… holds there: neither schedule updates it by itself');
  ok(/if\(!go\)\{store\(SKIP_V,up\.version\);return\}/.test(mjs)&&/store\(SKIP_V\)===up\.version/.test(mjs)&&/if\(!go\)\{if\(!manual\)store\(SKIP_V,v\);return\}/.test(mjs),'"Later" (desktop) and "Not now" (Android) both skip that version until the next one');
  ok(/document\.querySelector\('\.modal:not\(\[hidden\]\)'\)\)return;/.test(mjs.slice(mjs.indexOf('async function autoInstall'))),'an automatic update waits while any panel is open');
  ok(/if\(now-lastTick>3\*60\*1000\)lastInput=now;/.test(mjs)&&(mjs.match(/setInterval\(/g)||[]).length<=6,'waking from sleep counts as coming back; one clock runs everything that happens once a minute');
  ok(/defaultKeymap\.filter\(k=>k\.key!=='Mod-\['&&k\.key!=='Mod-\]'\)/.test(fs.readFileSync(path.join(root,'src/editor.js'),'utf8')),'⌘[ and ⌘] are Back and Forward only (the editor\'s indent on them is gone; notes indent with Tab)');
  C('store')('fountain:backupmin','10');await call('openBackupList()');const bh=C('$')('bklHint').textContent;C('store')('fountain:backupmin','');await call("$('bkld').hidden=true");
  ok(/every 10 minutes while it changes/.test(bh),'the Backups list says how often backups are made, as Settings › Saving says ('+bh.slice(-60)+')');
  // a renamed character's card: the card list's link follows, labels kept unless they were the old name
  const cards=await import(pathToFileURL(path.join(root,'src/cards.js')).href);
  const list='# Characters\n\n- [Maya](<../../Characters/Maya.md>)\n- [The kid](<../../Characters/Maya.md>)\n- [Roy](<../../Characters/Roy.md>)\n';
  const nl=cards.renameCardLink(list,'Characters/Maya.md','Characters/Rosa.md','Rosa','Maya');
  ok(nl==='# Characters\n\n- [Rosa](<../../Characters/Rosa.md>)\n- [The kid](<../../Characters/Rosa.md>)\n- [Roy](<../../Characters/Roy.md>)\n','renaming a card: its links in the card list follow (a label of its own is kept), nothing else changes');
  // Card colors: kept on the card's own line of the list, as a comment other Markdown apps don't show
  const L0='# Characters\n\n- [Maya](<../../Characters/Maya.md>)\n- [Roy](<../../Characters/Roy.md>)\n\n#cards\n';
  const L1=cards.setCardColor(L0,'../../Characters/Roy.md','blue');
  ok(L1===L0.replace('Roy.md>)','Roy.md>) <!-- color: blue -->')&&cards.listLinks(L1).map(l=>l.color).join()===',blue','a card\'s color is written after its link on its own line, and read back; no other line changes');
  const L2=cards.setCardColor(L1,'../../Characters/Roy.md','brown'),L3=cards.setCardColor(L2,'../../Characters/Roy.md',null);
  ok(/Roy\.md>\) <!-- color: brown -->\n/.test(L2)&&(L2.match(/color:/g)||[]).length===1&&L3===L0,'changing the color replaces it (never two); No color takes it off, leaving the line as it was');
  ok(cards.setCardColor(L0,'../../Characters/Roy.md','teal')===L0&&cards.listLinks(L0.replace('Roy.md>)','Roy.md>) <!-- color: teal -->'))[1].color===null&&cards.setCardColor(L0,'../../Characters/Nobody.md','red')===L0,
    'only the eight colors count (red, yellow, blue, green, orange, purple, grey, brown); an unknown card changes nothing');
  ok(colorsStub.COLORS.join()==='red,yellow,blue,green,orange,purple,grey,brown','the colors: the primaries, the secondaries, grey and brown');
  const L4=cards.renameCardLink(L1,'Characters/Roy.md','Characters/Ray.md','Ray','Roy'),L5=cards.cardList(L1,{heading:'Characters',cards:[{label:'Ana',file:'../../Characters/Ana.md'}]});
  ok(/\[Ray\]\(<\.\.\/\.\.\/Characters\/Ray\.md>\) <!-- color: blue -->/.test(L4)&&/Roy\.md>\) <!-- color: blue -->\n- \[Ana\]/.test(L5),'the color stays with its card when the card is renamed, and when new cards are added to the list');
  const mc=fs.readFileSync(path.join(root,'src/style.css'),'utf8');
  ok(/\.fc\[data-color\]>\*\{--mute:color-mix\(in srgb,var\(--mute0\) var\(--cc-mute\),var\(--cc-ink\)\)/.test(mc)&&/:root\[data-theme="dark"\]\{--cc-red:#3a2326/.test(mc)&&/:root\{--cc-red:#f8dcdc/.test(mc),
    'colored cards: pastels in the light theme, dark shades in the dark one, with the gray labels and accent adjusted to stay readable');
  // the card audit (Dec 25): each color a family (card, edge, ink); plain cards keep the accent
  ok(/\.fc\[data-color\]\{background:var\(--cc\);border-color:color-mix\(in srgb,var\(--cc\) var\(--cc-edge\),var\(--cc-ink\)\)/.test(mc)&&/--accent:var\(--cd\)\}/.test(mc)&&/--cd-red:#9b2c2c/.test(mc)&&/--cd-red:#eb9d9d/.test(mc),
    'a colored card\'s edge, ruled line, chips and badge are tones of its own color (not the gray border and the accent)');
  ok(/\.fc \.qa \.na\{color:var\(--mute\);font-style:italic\}/.test(mc),'"Not answered yet" is no longer faded below a readable contrast');
  ok(/@container \(min-width:1180px\)\{\n  \.bgrid,\.mobile \.bgrid,\.bbar\{max-width:1240px\}\n  \.bgrid,\.mobile \.bgrid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/.test(mc)&&/#board\{[^}]*container-type:inline-size/.test(mc),'a wide board shows three 5x3 cards across (measured on the board, so an open Infodrawer counts)');
  ok(/\.fc\.picking\{outline:2px solid var\(--accent\)/.test(mc)&&/b\.classList\.add\('picking'\)/.test(fs.readFileSync(path.join(root,'src/main.js'),'utf8')),'the card a Card color menu is open for is ringed');
  ok(/:root\[data-theme="dark"\] button\.fc:focus-visible\{box-shadow:0 6px 14px #0008,0 0 0 1px/.test(mc),'in the dark theme a lifted card gets a faint light edge (a shadow alone doesn\'t show)');
}

section('Memory: comparing very different versions, and big pictures');
{
  const df=await import(pathToFileURL(path.join(root,'src/diff.js')).href);
  // the shortest set of changes, checked against a plain edit-distance count, on thousands of random pairs
  const dist=(a,b)=>{const n=a.length,m=b.length;let p=new Int32Array(m+1);for(let j=0;j<=m;j++)p[j]=j;for(let i=1;i<=n;i++){const c=new Int32Array(m+1);c[0]=i;for(let j=1;j<=m;j++)c[j]=a[i-1]===b[j-1]?p[j-1]:1+Math.min(p[j],c[j-1]);p=c}return p[m]};
  let bad=0;
  for(let t=0;t<2000;t++){
    const al=1+(t%6),rl=()=>Array.from({length:Math.floor(Math.random()*40)},()=>'l'+Math.floor(Math.random()*al)),a=rl(),b=rl(),d=df.diffLines(a,b);
    const ok1=d.filter(x=>x.t!=='+').map(x=>x.text).join()===a.join()&&d.filter(x=>x.t!=='-').map(x=>x.text).join()===b.join();
    if(!ok1||d.filter(x=>x.t!=='=').length!==dist(a,b)||!d.every(x=>(x.a==null||a[x.a-1]===x.text)&&(x.b==null||b[x.b-1]===x.text)))bad++;
  }
  ok(bad===0,'Compare finds the fewest changes, with the right line numbers, on 2000 random pairs ('+bad+' wrong)');
  const A=Array.from({length:5000},(_,i)=>'line '+i+' '+Math.random()),B=A.map((l,i)=>i%3?'rewritten '+i:l);
  const h0=process.memoryUsage().heapUsed,t0=Date.now(),r=df.diffLines(A,B),ms=Date.now()-t0,mb=(process.memoryUsage().heapUsed-h0)/1e6;
  ok(r.filter(x=>x.t==='=').length===1667&&ms<5000,'5000 lines, two thirds rewritten: the 1667 kept lines are still found (it used to give up past 2500 changes and show everything replaced) in '+ms+' ms, '+Math.round(mb)+' MB');
  // big pictures: sizes read from the file's first bytes, without decoding it; a phone photo turned a quarter reads as portrait
  const io=await import(pathToFileURL(path.join(root,'src/imgopt.js')).href);
  const png=new Uint8Array(40);png.set([0x89,0x50,0x4E,0x47,13,10,26,10,0,0,0,13,0x49,0x48,0x44,0x52,0,0,0x13,0x88,0,0,0x0B,0xB8]);
  const gif=new Uint8Array(40);gif.set([0x47,0x49,0x46,0x38,0x39,0x61,0x40,0x1F,0x70,0x17]);
  const sof=[0xFF,0xC0,0,17,8,0x17,0x70,0x1F,0x40,3],tiff=[0x4D,0x4D,0,0x2A,0,0,0,8,0,1,0x01,0x12,0,3,0,0,0,1,0,6,0,0,0,0,0,0];
  const jp=Uint8Array.from([0xFF,0xD8,...sof,...new Array(20).fill(0)]),jr=Uint8Array.from([0xFF,0xD8,0xFF,0xE1,0,2+6+tiff.length,0x45,0x78,0x69,0x66,0,0,...tiff,...sof,...new Array(20).fill(0)]);
  ok(io.headerSize(png).join()==='5000,3000'&&io.headerSize(gif).join()==='8000,6000'&&io.headerSize(jp).join()==='8000,6000'&&io.headerSize(jr).join()==='6000,8000','a picture\'s size comes from its header (PNG, GIF, JPEG, and a JPEG the camera marked as turned)');
  const isrc=fs.readFileSync(path.join(root,'src/imgopt.js'),'utf8');
  ok(/decode\(bytes,mimeOf\(name\),MAX_W\),\[w,h\]=fitSize/.test(isrc)&&/decode\(bytes,type,MAX_W\)/.test(isrc)&&/resizeWidth:/.test(isrc),'the optimizer and the PDF\'s JPEG copies decode big pictures straight to a smaller size, and the PDF\'s copies are never wider than 1800 px');
}

section('Android: a folder another app keeps in sync, without All files access');
{
  // Android shows InText only its own files until All files access is on, so a synced vault opens looking empty. InText asks
  // once (per session) and the answer opens Android's setting; with the access already on, it never asks.
  const vault=fs.mkdtempSync(path.join(os.tmpdir(),'intext-vault-'));const opened=[];
  ctx.window={InTextStorage:{allFiles:()=>false,ask:()=>opened.push('settings')}};
  asked.length=0;answers.push(true);
  await call('openBinder('+JSON.stringify(vault)+')');await sleep(150);await call("$('bkd').hidden=true");await call("$('auditd').hidden||closeAudit()");await sleep(50);
  ok(asked.includes('This folder looks empty to InText')&&opened.length===1,'an empty-looking Binder without All files access: InText says why, and Turn On All Files Access opens Android’s setting');
  asked.length=0;await call('openBinder('+JSON.stringify(vault)+')');await sleep(150);
  ok(!asked.includes('This folder looks empty to InText'),'(asked once a session, not every time)');
  ctx.window={InTextStorage:{allFiles:()=>true,ask(){}}};
  const v2=fs.mkdtempSync(path.join(os.tmpdir(),'intext-vault-'));asked.length=0;
  await call('askedAllFiles=false;openBinder('+JSON.stringify(v2)+')');await sleep(150);await call("$('bkd').hidden=true");await call("$('auditd').hidden||closeAudit()");
  ok(!asked.includes('This folder looks empty to InText'),'with All files access on, an empty folder is just empty: nothing asked');
  delete ctx.window;
  const ap=fs.readFileSync(path.join(root,'scripts/android-patch.mjs'),'utf8');
  ok(/addJavascriptInterface\(Storage\(\), "InTextStorage"\)/.test(ap)&&/fun allFiles\(\): Boolean/.test(ap)&&/fun ask\(\) \{ runOnUiThread \{ askForStorage\(\) \} \}/.test(ap),'the Android app tells the page whether it has All files access, and can open that setting again any time (not only on the first launch)');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);await call("$('auditd').hidden||closeAudit()");
}

section('New screenplay and new note: named from the title page, or as asked');
{
  // the file name: "Title - Subtitle", emphasis off, only the characters no system accepts taken out (the title page keeps them)
  const fn=(t,sub)=>call('fileNameFrom('+JSON.stringify(t)+','+JSON.stringify(sub)+')');
  ok(await fn('Night/Shift: Pilot?','Part *One*')==='NightShift Pilot - Part One'&&await fn('  The End. ','')==='The End'&&await fn('CON','')==='CON_'&&await fn('???','')==='Untitled'&&await fn('A\nlong title','')==='A long title'&&(await fn('x'.repeat(300),'')).length===120,
    'a screenplay\'s file name comes from its Title and Subtitle, cleaned only where a file name needs it');
  await call("newScriptIn('',{Title:'Act 1: Pilot',Subtitle:'Episode *One*',Credit:'Written by',Author:'Paul Moore'})");await sleep(40);
  const rel=C('fileRel');
  ok(rel==='Act 1 Pilot - Episode One.fountain'&&/^Title: Act 1: Pilot\nSubtitle: Episode \*One\*\nCredit: Written by\nAuthor: Paul Moore\n/.test(fs.readFileSync(path.join(tmp,rel),'utf8'))&&C('autoNamed')===true,
    'New Screenplay with a title page: the file named from it, the title page written at the top '+JSON.stringify([rel]));
  await call("newScriptIn('',{Title:'Act 1: Pilot',Subtitle:'Episode One'})");await sleep(40);
  ok(C('fileRel')==='Act 1 Pilot - Episode One 2.fountain','a second with the same title never overwrites the first (… 2)');
  // renamed from the title later, by the same rule: the subtitle stays in the name
  await call("mset('Subtitle','Episode Two');maybeRename()");await sleep(80);
  ok(C('fileRel')==='Act 1 Pilot - Episode Two.fountain','changing the subtitle of a screenplay InText named renames it the same way (Title - Subtitle)');
  await call("newNoteIn('','Ideas: Act 2?')");await sleep(40);
  ok(C('fileRel')==='Notes/Ideas Act 2.md'&&C('mdMode')===true,'New note with a name: Notes/Ideas Act 2.md');
  await call("newNoteIn('','todo.txt')");await sleep(40);
  ok(C('fileRel')==='Notes/todo.txt','a name typed with .txt keeps it');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);await call("$('auditd').hidden||closeAudit()");
}

section('Give me a dumb idea: two random dictionary words as a title');
{
  const D=await import(pathToFileURL(path.join(root,'src/dumbidea.js')).href);
  const lines=D.dicLines('9\nkitchen/S\nNASA\nit\'s\nab\nx2y\nsupercalifragilistic\ncafé/M\n'+['f','u','c','k'].join('')+'/S\ntoaster');
  const seen=new Set();for(let i=0;i<400;i++){const w=D.pickWord(lines);if(w)seen.add(w)}
  ok([...seen].sort().join(',')==='café,kitchen,toaster','only real words are picked: letters only (accents too), 3 to 14 of them, no abbreviations, nothing on the blocked list');
  ok(D.blocked('Shit')&&!D.blocked('kitchen')&&D.asTitle(['éclair','toaster'])==='Éclair Toaster','slurs and strong profanity are kept out (by hash); the two words are title-cased');
  ok(!/\b(fuck|shit|cunt)\b/i.test(fs.readFileSync(path.join(root,'src/dumbidea.js'),'utf8')),'the blocked words themselves aren\'t written in the code');
}

section('Memory: files and folders too big to open');
{
  const lb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-big-'));
  fs.writeFileSync(path.join(lb,'Huge.fountain'),Buffer.alloc(limitsStub.MAX_TEXT+10,0x41));fs.writeFileSync(path.join(lb,'Small.fountain'),'INT. A - DAY\n');
  C('store')('fountain:last:'+lb,'Huge.fountain');toasts.length=0;
  await call('openBinder('+JSON.stringify(lb)+')');await sleep(150);await call("$('bkd').hidden=true");await call("$('auditd').hidden||closeAudit()");await sleep(50);
  ok(C('fileRel')==='Small.fountain'&&toasts.some(t=>/“Huge\.fountain” is 20 MB, more than any screenplay or note InText opens \(20 MB\)/.test(t)),'a screenplay too big to open (over 20 MB, about 19,000 pages) is passed over, with a word, and the Binder opens on another');
  toasts.length=0;await call('openScript("Huge.fountain").catch(failed)');await sleep(30);
  ok(C('fileRel')==='Small.fountain'&&toasts.some(t=>/Was it the right file\?/.test(t)),'opening it from the Binder tab is refused too, before any of it is read');
  toasts.length=0;await call('loadFile(new File([new Uint8Array('+(limitsStub.MAX_TEXT+1)+')],"Big note.md"))');
  ok(toasts.some(t=>/“Big note\.md” is 20 MB/.test(t)),'and so is one dropped or picked in the web app');
  const nsrc=fs.readFileSync(path.join(root,'src/native.js'),'utf8'),msrc=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(limit\)\{const n=\(await stat\(path\)\)\.size;if\(n>limit\.max\)throw tooBig/.test(nsrc)&&/pickFile\(null,\{max:MAX_PICTURE,what:'picture'\}\)/.test(msrc)&&/\{max:MAX_FONT,what:'font'\}/.test(msrc),'pictures over 50 MB, fonts over 50 MB and other files over 100 MB are refused when picked, before they\'re read');
  ok(/if\(\+\+budget\.files>TREE_FILES\)\{budget\.over=true;break\}/.test(nsrc)&&/if\(t\.over&&!quietOpen\)/.test(msrc),'the desktop app stops reading a folder past 20,000 screenplays and notes or 5,000 folders, and asks if it\'s the right one');
  // picture previews: their memory is let go when a picture changes or goes (it used to be just forgotten)
  ok(!/delete imgUrls\[(?!n\]\}$)/.test(msrc.replace('function dropImgUrl(n){if(imgUrls[n])URL.revokeObjectURL(imgUrls[n]);delete imgUrls[n]}',''))&&/url:imageUrl\(n\)\|\|\(imgUrls\[n\]=URL\.createObjectURL/.test(msrc),'picture previews are let go when a picture changes or goes, and the PDF\'s are kept with the rest (no leak per export)');
  ok(/if\(!okS\)\{pruneStore\(\);okS=storeTry\(KEY,t\)\}/.test(msrc)&&/storage is full, so this screenplay isn’t being saved/.test(msrc),'in a browser with no Binders, a save that runs out of room makes room and tries again, and says so if it still can\'t');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);await call("$('auditd').hidden||closeAudit()");
}

section('Backups keep a screenplay\'s fonts, text sizes and pictures');
{
  const sb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-sty-')),B=r=>path.join(sb,r),bk=()=>fs.readdirSync(B('.binder/backups'),{withFileTypes:true}).filter(e=>e.isFile()).map(e=>e.name).sort();
  fs.writeFileSync(B('Pic.fountain'),'INT. A - DAY\n\nA wave.\n\n[[image: wave.png]]\n');
  fs.mkdirSync(B('.binder/images'),{recursive:true});fs.writeFileSync(B('.binder/images/wave.png'),Buffer.from('PNGBYTES-1'));
  fs.writeFileSync(B('.binder/images.json'),JSON.stringify({'wave.png':{width:6,px:[300,200]}}));
  fs.mkdirSync(B('.binder/fonts'),{recursive:true});fs.writeFileSync(B('.binder/fonts/Special-Elite.woff2'),Buffer.from('FONTBYTES'));
  fs.writeFileSync(B('.binder/fonts.json'),JSON.stringify([{family:'Special Elite',file:'Special-Elite.woff2',source:{type:'file'}}]));
  fs.writeFileSync(B('.binder/binder.json'),JSON.stringify({app:'InText',version:1,kind:'feature',backups:{mode:'age',days:30}}));
  ctx.fonts.length=0;ctx.fonts.push({family:'Special Elite',file:'Special-Elite.woff2',source:{type:'file'}});
  await call('openBinder('+JSON.stringify(sb)+')');await sleep(150);await call("$('bkd').hidden=true");await sleep(60);await call("$('auditd').hidden||closeAudit()");await sleep(60);
  ctx.fonts.length=0;ctx.fonts.push({family:'Special Elite',file:'Special-Elite.woff2',source:{type:'file'}});
  marks=[{from:0,to:12,font:'Special Elite',text:'INT. A - DAY'}];sizeMarks=[{from:14,to:21,size:1.5,text:'A wave.'}];
  await call('lastBackup=null;backup()');
  const first=bk().slice(-1)[0],side=JSON.parse(fs.readFileSync(B('.binder/backups/styles/'+first+'.json'),'utf8'));
  const files=fs.readdirSync(B('.binder/backups/files'));
  ok(side.fonts[0].font==='Special Elite'&&side.sizes[0].size===1.5&&side.images['wave.png'].width===6&&/^files\//.test(side.images['wave.png'].file)&&side.fontFiles['Special Elite'].file,'a backup has a styling file beside it: its fonts, text sizes, picture widths and which installed fonts it uses');
  ok(files.length===2&&files.some(f=>/wave\.png$/.test(f))&&files.some(f=>/Special-Elite\.woff2$/.test(f)),'and one copy of the picture and the font file ('+files.join(', ')+')');
  const n0=bk().length;await call('backup()');
  ok(bk().length===n0,'nothing changed: no new backup');
  sizeMarks=[{from:14,to:21,size:2,text:'A wave.'}];await sleep(1100);await call('backup()');
  ok(bk().length===n0+1&&fs.readdirSync(B('.binder/backups/files')).length===2,'a text size changed alone: a new backup, and the picture and font aren\'t copied again');
  {const wr=B('.binder/images/wave.png');readCount[wr]=0;sizeMarks=[{from:14,to:21,size:2.5,text:'A wave.'}];await sleep(1100);await call('backup()');
   ok(bk().length===n0+2&&!readCount[wr],'another backup doesn\'t read the unchanged picture again (it used to read every picture and font at every backup)');
   fs.writeFileSync(wr,Buffer.from('PNGBYTES-2-CHANGED'));sizeMarks=[{from:14,to:21,size:3,text:'A wave.'}];await sleep(1100);await call('backup()');
   ok(readCount[wr]===1&&fs.readdirSync(B('.binder/backups/files')).length===3,'a picture that did change is read and kept again');
   fs.writeFileSync(wr,Buffer.from('PNGBYTES-1'));}
  // the picture and the font removed from the Binder, the width changed, the marks gone: restoring the first backup brings it all back
  fs.unlinkSync(B('.binder/images/wave.png'));fs.writeFileSync(B('.binder/images.json'),'{}');await call('loadImages()');
  fs.unlinkSync(B('.binder/fonts/Special-Elite.woff2'));fs.writeFileSync(B('.binder/fonts.json'),'[]');ctx.fonts.length=0;
  marks=[];sizeMarks=[];
  await call("openCompare()");await sleep(150);
  const i=C('cmpList').findIndex(b=>b.name===first);C('$')('cmpSel').value=String(i);answers.push(true);
  toasts.length=0;await call("$('cmpRestore').onclick()");await sleep(200);
  ok(marks.length===1&&marks[0].font==='Special Elite'&&sizeMarks[0].size===1.5,'restoring brings back its fonts and text sizes');
  ok(fs.readFileSync(B('.binder/images/wave.png'),'utf8')==='PNGBYTES-1'&&JSON.parse(fs.readFileSync(B('.binder/images.json'),'utf8'))['wave.png'].width===6,'the picture removed since is put back, at its width then (Full width stays 6 in)');
  ok(fs.readFileSync(B('.binder/fonts/Special-Elite.woff2'),'utf8')==='FONTBYTES'&&JSON.parse(fs.readFileSync(B('.binder/fonts.json'),'utf8')).some(f=>f.family==='Special Elite'),'and so is the font');
  ok(toasts.some(t=>/with its fonts, text sizes, colors and pictures \(wave\.png, Special Elite put back in the Binder\)/.test(t)),'InText says what came back');
  // a renamed screenplay takes its backups' styling along
  await call("movePath('Pic.fountain','Wave.fountain',false)");
  const ren=fs.readdirSync(B('.binder/backups/styles'));
  ok(ren.length>0&&ren.every(n=>/^Wave /.test(n)),'renaming the screenplay renames its backups\' styling files too');
  // thinning: the styling files go with their backups, and copies nothing uses any more go too
  const all=bk();await call('trashTogether('+JSON.stringify(B('.binder/backups'))+','+JSON.stringify(all)+',"Older backups",'+JSON.stringify(sb)+')');
  ok(fs.readdirSync(B('.binder/backups/styles')).length===0&&fs.readdirSync(B('.binder/backups/files')).length===0,'backups sent to the Trash take their styling files, and the copies no backup uses any more');
  const JPG=Buffer.from('JPEGBYTES-FOR-THE-TEST');
  // the optimizer (imgopt.js, run in the browser; here a stand-in): a smaller file, and the name follows its format
  {
    const io=await import(pathToFileURL(path.join(root,'src/imgopt.js')).href);
    ok(io.fitSize(4000,3000).join()==='1800,1350'&&io.fitSize(800,600).join()==='800,600','pictures are brought down to 1800 px across (Full width, 6 inches, at 300 dpi), never enlarged');
    const gif1=Uint8Array.from([0x47,0x49,0x46,0x38,0x39,0x61,1,0,1,0,0,0,0,0x21,0xF9,0x04,0,0,0,0,0,0x2C]),gif2=Uint8Array.from([...gif1,0x21,0xF9,0x04,0,0,0,0,0,0x2C]);
    ok(!io.isAnimatedGif(gif1)&&io.isAnimatedGif(gif2),'an animated GIF is told from a still one (animated ones are left as they are)');
    ok((await io.optimizeImage(JPG,'a.jpg')).changed===false,'without a canvas (or if anything fails), the original is kept');
    ctx.__opt=async(b,n)=>({bytes:Uint8Array.from([1,2,3]),name:n.replace(/\.png$/,'.jpg'),changed:true,before:b.length,after:3});
    ctx.pickFile=async()=>({file:new File([JPG],'Big photo.png'),path:'x'});toasts.length=0;
    await call('insertImage('+docText.length+')');
    ok(/\[\[image: Big photo\.jpg\]\]\n$/.test(docText)&&fs.readFileSync(path.join(sb,'.binder/images/Big photo.jpg')).length===3&&toasts.some(t=>/^Optimized Big photo\.png for print/.test(t)),'an optimized photo is stored as the smaller JPEG, and InText says so');
    C('store')('fountain:imgopt','off');
    await call('insertImage('+docText.length+')');
    ok(/\[\[image: Big photo\.png\]\]\n$/.test(docText)&&fs.readFileSync(path.join(sb,'.binder/images/Big photo.png')).length===JPG.length,'with Optimize pictures off (Settings › Saving), the picture is copied as it is');
    C('store')('fountain:imgopt','');delete ctx.__opt;
  }
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);await call("$('auditd').hidden||closeAudit()");
}

section('The bottom of the Binder tab: Backups and Binder Settings (fonts, pictures, Trash)');
{
  // a new Binder: its setup, with the defaults picked
  const nb2=fs.mkdtempSync(path.join(os.tmpdir(),'intext-newb-'));fs.writeFileSync(path.join(nb2,'Pilot.fountain'),'INT. A - DAY');
  await call('openBinder('+JSON.stringify(nb2)+')');await sleep(200);
  ok(!C('$')('bkd').hidden&&C('$')('bkH').textContent==='Set Up '+path.basename(nb2)&&C('$')('bkAge').checked&&String(C('$')('bkDays').value)==='30'&&C('$')('bkGo').textContent==='Use these settings'&&C('$')('bkX').textContent==='Later','creating a Binder opens its setup, with the usual choice picked (by age, 30 days)');
  await call("$('bkX').onclick()");
  ok(!JSON.parse(fs.readFileSync(path.join(nb2,'.binder/binder.json'),'utf8')).backups,'"Later" chooses nothing (the audit will ask before thinning)');
  await call('openBinder('+JSON.stringify(nb2)+')');await sleep(200);
  ok(C('$')('bkd').hidden,'and the setup isn\'t shown again for the same Binder');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(120);await call("$('auditd').hidden||closeAudit()");await sleep(60);
  const sb=fs.mkdtempSync(path.join(os.tmpdir(),'intext-set-')),W=(f,t)=>{fs.mkdirSync(path.dirname(path.join(sb,f)),{recursive:true});fs.writeFileSync(path.join(sb,f),t)};
  W('Pilot.fountain','INT. A - DAY\n\n[[image: map.png]]\n');W('Second.fountain','INT. B - DAY\n\n[[image: map.png]]\n');
  W('.binder/images/map.png','x');W('.binder/images/spare.png','y');W('.binder/images.json',JSON.stringify({'map.png':{width:4},'spare.png':{width:4}}));
  answers.length=0;answers.push('later');
  await call('openBinder('+JSON.stringify(sb)+')');await sleep(150);await call("$('auditd').hidden||closeAudit()");await sleep(60);
  // Refresh: a file added outside InText shows up in the tree
  W('Added outside.fountain','INT. C - DAY');
  const had=await call("flatRels(tree).includes('Added outside.fountain')");
  await call("$('bbRef').onclick()");await sleep(150);
  ok(!had&&await call("flatRels(tree).includes('Added outside.fountain')")&&toasts.some(t=>t==='Refreshed '+path.basename(sb)+'.'),'Refresh rescans the Binder: a file added outside InText appears in the tree');
  // Backups: the Binder's backups by file, newest first; one opens in Compare With a Backup
  const stampN=(d)=>{const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+'-'+p(d.getMinutes())+'-'+p(d.getSeconds())};
  for(let i=1;i<=12;i++)W('.binder/backups/Second '+stampN(new Date(2026,10,i,10))+'.fountain','INT. B - DAY\n\nVersion '+i+'.\n');
  W('.binder/backups/Gone '+stampN(new Date(2026,10,1,10))+'.fountain','x');
  await call("$('bbBk').onclick()");await sleep(150);   // (where the bar shows is checked in the real browser: tests/webapp.mjs)
  const bl=C('$')('bklList').innerHTML;
  ok(!C('$')('bkld').hidden&&C('$')('bklH').textContent==='Backups of '+path.basename(sb)&&/Second<small>12 backups<\/small>/.test(bl)&&(bl.match(/class="bkr" data-rel="Second\.fountain"/g)||[]).length===10&&/data-more="Second\.fountain">Show all 12</.test(bl)&&!/Gone/.test(bl),'Backups lists the Binder\'s backups by file, newest first (ten, then Show all); none of files that are gone');
  ok(bl.indexOf('Pilot')>-1&&bl.indexOf('Pilot')<bl.indexOf('Second<small>'),'the open file comes first');
  C('$')('bklList').fire('click',{target:{closest:sel=>sel==='[data-more]'?{dataset:{more:'Second.fountain'}}:null}});await sleep(100);
  ok((C('$')('bklList').innerHTML.match(/class="bkr" data-rel="Second\.fountain"/g)||[]).length===12,'Show all lists the rest');
  const newest='Second '+stampN(new Date(2026,10,12,10))+'.fountain';
  C('$')('bklList').fire('click',{target:{closest:sel=>sel==='.bkr'?{dataset:{rel:'Second.fountain',name:'Second '+stampN(new Date(2026,10,5,10))+'.fountain'}}:null}});await sleep(300);
  ok(C('fileRel')==='Second.fountain'&&C('$')('bkld').hidden&&!C('$')('cmpd').hidden&&C('cmpList')[+C('$')('cmpSel').value].name==='Second '+stampN(new Date(2026,10,5,10))+'.fountain'&&C('$')('cmpAll').hidden===false,'choosing one opens its file and Compare With a Backup on that backup, with ‹ All backups');
  await call("$('cmpAll').onclick()");await sleep(150);
  ok(C('$')('cmpd').hidden&&!C('$')('bkld').hidden,'‹ All backups goes back to the list');
  await call("closeBackupList()");void newest;
  ok(!/Backups…/.test(await call("JSON.stringify(binderMenu(binder).map(i=>i.label))")),'(it is no longer in the Binder\'s ⋯ menu)');
  C('fonts').push({family:'Special Elite',file:'Special-Elite.woff2',source:{type:'google'}});
  await call("$('bbSet').onclick()");await sleep(150);
  const fl=C('$')('bsFonts').innerHTML,il=C('$')('bsImgs').innerHTML;
  ok(!C('$')('bsetd').hidden&&C('$')('bsWhere').textContent===sb&&/Special Elite/.test(fl)&&/data-rmf="Special Elite"/.test(fl),'the gear opens Binder Settings: the fonts installed in the Binder, each with Remove');
  ok(/map\.png<small>in 2 screenplays<\/small>/.test(il)&&/spare\.png<small>not used<\/small>/.test(il),'its pictures, with how many screenplays use each');
  ok(/Nothing from this Binder is in the Trash\./.test(C('$')('bsTrash').textContent),'and what of it is in the Trash (nothing yet)');
  // removing a picture: asked first, the file to the Trash, images.json without it
  answers.push(true);
  C('$')('bsImgs').fire('click',{target:{closest:()=>({dataset:{rmi:'spare.png',uses:'0'}})}});await sleep(150);
  ok(asked.includes('Remove the picture “spare.png”?')&&!fs.existsSync(path.join(sb,'.binder/images/spare.png'))&&trashed.some(t=>t.endsWith('spare.png'))&&!JSON.parse(fs.readFileSync(path.join(sb,'.binder/images.json'),'utf8'))['spare.png'],'removing a picture asks, moves the file to the Trash and forgets it');
  ok(/1 item removed from this Binder is in the Trash\./.test(C('$')('bsTrash').textContent),'the Trash now shows it');
  // Empty Trash: says it's for good, and asks
  answers.push(false);await call("$('bbTrash').onclick()");await sleep(80);
  ok(asked.includes('Empty the Trash for this Binder?'),'Empty Trash (the red button at the bottom of the Binder tab) asks first, saying it can\'t be undone');
  ok((await call('binderTrash(binder)')).count===1,'answering no deletes nothing');
  answers.push(true);await call("$('bbTrash').onclick()");await sleep(120);
  ok((await call('binderTrash(binder)')).count===0&&toasts.some(t=>/^Deleted 1 item from the Trash for good\./.test(t))&&/Nothing from this Binder/.test(C('$')('bsTrash').textContent),'yes empties it for good and says so');
  await call("$('bsetX').onclick()");C('fonts').length=0;
  // the native side: only a Binder's own items, only inside .binder/trash on a phone, and macOS points to the Finder
  const rs=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8'),bt=rs.slice(rs.indexOf("// ---- A Binder's Trash"),rs.indexOf('// ---- Finding binders'));
  ok(/join\("\.binder"\)\.is_dir\(\)/.test(bt)&&/original_parent/.test(bt)&&/o == r \|\| o\.starts_with\(&inside\)/.test(bt)&&/root\.join\("\.binder"\)\.join\("trash"\)/.test(bt)&&/symlink_metadata/.test(bt)&&/Empty the Trash from the Finder/.test(bt),'native: only a Binder\'s own Trash items (Windows/Linux), its .binder/trash on a phone (links not followed), the Finder on a Mac');
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(120);await call("$('auditd').hidden||closeAudit()");await sleep(60);
}

section('Title pages: any capitalization, repairs, title pages further down, text above');
{
  const T=await import(pathToFileURL(path.join(root,'src/titlepage.js')).href);
  const pdfM=await import(pathToFileURL(path.join(root,'src/pdf.js')).href),fdxM=await import(pathToFileURL(path.join(root,'src/fdx.js')).href);
  // capitalization
  const up=meta.splitMeta('TITLE: Night Shift\nCREDIT: Written by\nAUTHOR: Paul\nDRAFT DATE: 1/2/2026\n\nINT. DINER - NIGHT');
  ok(Object.keys(up.meta).join()==='TITLE,CREDIT,AUTHOR,DRAFT DATE'&&up.body==='INT. DINER - NIGHT'&&T.canonKey('TITLE').key==='Title'&&T.canonKey('title').how==='same','"TITLE:", "title:" and "Title:" are the same key');
  const its=parser.parse('TITLE: Night Shift\nAUTHOR: Paul\n\nINT. DINER'.split('\n'));
  ok(its.meta.title==='Night Shift'&&its.meta.author==='Paul'&&pdfM.renderPages(its,{})[0].some(o=>o.t==='NIGHT SHIFT'),'a title page in capitals prints like any other');
  // repairs
  let r=T.repairTop('Title: NIGHT SHIFT\nWritten by\nPaul Moore\n\nINT. DINER - NIGHT');
  ok(r&&r.fixed==='Title: NIGHT SHIFT\nCredit: Written by\nAuthor: Paul Moore'&&/read as part of the title/.test(r.notes[0])&&r.text.endsWith('\n\nINT. DINER - NIGHT'),'"Written by" and a name under the title become the Credit and the Author');
  r=T.repairTop('Tittle: Night Shift\nAuther: Paul\nAuthor(s): Sam\nEmail: p@x.com\nINT. DINER - NIGHT\n\nMAYA\nHi.');
  ok(r&&r.fixed==='Tittle: Night Shift'.replace('Tittle','Title')+'\nAuthor:\n    Paul\n    Sam\nContact: p@x.com'&&r.notes.some(n=>/no blank line/.test(n))&&/\n\nINT\. DINER - NIGHT\n\nMAYA\nHi\.$/.test(r.text),'misspelled and other names for keys (Tittle, Auther, Author(s), Email), two Authors combined, a blank line before the script');
  r=T.repairTop('Title: Night Shift\n\nCredit: Written by\n\nAuthor: Paul\n\nINT. DINER');
  ok(r&&r.fixed==='Title: Night Shift\nCredit: Written by\nAuthor: Paul'&&/Blank lines split/.test(r.notes.join()),'blank lines splitting the title page are taken out');
  r=T.repairTop('Title: X\nWritten by: Paul Moore\npaul@x.com\n12/1/2026\n\nINT.');
  ok(r&&r.fixed==='Title: X\nCredit: Written by\nAuthor: Paul Moore\nContact: paul@x.com\nDraft date: 12/1/2026','"Written by: Paul" is a Credit and an Author; an email and a date go under Contact and Draft date');
  ok(T.repairTop('Title: Night Shift\nCredit: Written by\nAuthor: Paul\n\nINT. DINER')===null&&T.repairTop('INT. DINER')===null&&T.repairTop('TITLE: X\nAUTHOR: Y\n\nINT.')===null,'a title page that\'s fine (in any capitalization), or none at all, has nothing to fix');
  // further down
  const body='INT. DINER - NIGHT\n\nRain.\n\nTitle: Episode Two\nCredit: Written by\nAuthor: Sam\n\nEXT. ROOF - DAWN\n\nWind.\n\nTitle: The Long Night\n\nMAYA\nHi.',bi=parser.parse(body.split('\n'));
  ok(bi[4].type==='tp'&&bi[5].type==='tp'&&bi[6].type==='tp'&&JSON.stringify(bi[4].tpMeta)==='{"title":"Episode Two","credit":"Written by","author":"Sam"}','a title page in the middle of the script is recognized as one (its lines, its keys)');
  ok(bi[12].lone&&!bi[4].lone,'a "Title:" on its own, more than two lines from any other title page line, is flagged');
  bi.meta={title:'Night Shift',author:'Paul'};
  const pgs=pdfM.renderPages(bi,{}),txt=p=>p.filter(o=>o.t).map(o=>o.t).join(' ');
  ok(pgs.length===4&&/EPISODE TWO/.test(txt(pgs[2]))&&!/\d\.$/.test(txt(pgs[2]))&&/ 2\.$/.test(txt(pgs[3])),'the PDF prints it as a title page of its own, between page breaks, unnumbered; the script\'s page numbers carry on');
  ok(parser.pageCount(bi)===parser.pageCount(parser.parse(body.replace(/Title: Episode Two\nCredit: Written by\nAuthor: Sam\n\n/,'').split('\n'))),'it isn\'t counted as script in the page count');
  const fx=fdxM.fountainToFdx('Title: Night Shift\nAuthor: Paul\n\n'+body),tpSec=fx.split('<TitlePage>')[1]||'';
  ok(/EPISODE TWO/.test(tpSec)&&/StartsNewPage="Yes"/.test(tpSec)&&!/Episode Two/.test(fx.split('<TitlePage>')[0]),'Final Draft export moves it into the title page section, on a page of its own');
  // text above
  const ta=T.textAbove('fix act 2 before Friday\ncall Sam\n\nTitle: Night Shift\nAuthor: Paul\n\nINT. DINER');
  ok(ta&&ta.from===3&&ta.to===4&&T.textAbove('INT. DINER\n\nTitle: X\nAuthor: Y')===null&&T.textAbove('MAYA\nHi.\n\nTitle: X\nAuthor: Y')===null,'text above a title page is found, unless it\'s screenplay (a scene heading, a character)');
  const mjs=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/if\(p\)return d\.slice\(0,p\)\.replace\(\/\\n\*\$\/,'\\n'\)\+joinMeta\(meta,/.test(mjs)&&/it\[k\]=Object\.assign\(\{\},it\[k\],\{type:'note'\}\)/.test(mjs),'folded text above the title page stays at the top of the file when saved, and doesn\'t print');
  ok(/agreed=true;\n\s*await flush\(\);/.test(mjs)&&/if\(agreed\)failedAt=e;/.test(mjs)&&/if\(failedAt\)updateFailed\(/.test(mjs),'a quiet update check stays quiet, but a failed install after "Install and restart" says so (and offers Try Again and the release page)');
  ok(/var run=\+\+cardsRun,b=cards\.binder/.test(mjs)&&(mjs.match(/if\(run!==cardsRun\)return;/g)||[]).length===2,'Create Cards: only the latest screenplay chosen fills the list (a slower read that finishes later is ignored)');
  ok(/if\(forEmail&&!loose&&binder&&p\.indexOf\(binder\+'\/'\)!==0&&p\.indexOf\(binder\+'\\\\'\)!==0\)p=pdfDefault\(\)/.test(mjs)&&/var p=await writePdf\(bytes,true\)/.test(mjs),'Email PDF saves next to the screenplay when the export folder is outside the Binder (the email app is only handed files inside it)');
  ok(/var orig=diskText;setScript\(fileRel,r\.text,autoNamed\);diskText=orig;dirty=true;queueSave\(\)/.test(mjs),'fixing a title page saves the fix the usual way (the file as it was is in Backups)');
}

// --- Android update offers (the real checkAndroid/getApk code, with GitHub and the download stubbed) ---
console.log('\nAndroid update offer');
{
  const src=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  const obtCode=src.slice(src.indexOf("var OBT='fountain:obtainium'"),src.indexOf("$('updObGo').onclick"));   // checkAndroid asks it
  const code=src.slice(src.indexOf('var APK=/_droid_'),src.indexOf('/* --- The web app\'s Trash --- */'))+'\n'+obtCode+'\n'+src.match(/function semverCmp\(a,b\)\{[^\n]*\}/)[0];
  const st=new Map(),asks=[],answers2=[];
  const sb={__APP_VERSION__:'0.46.4',updBusy:false,apkPending:null,toast(){},failed(e){throw e},updMode:()=>'scan',notesText:s=>s,
    store:(k,v)=>v===undefined?(st.has(k)?st.get(k):null):void st.set(k,v),
    ask:async o=>{asks.push(o.title);return answers2.length?answers2.shift():null},
    fetch:async()=>({ok:true,json:async()=>[{tag_name:'v0.46.5',draft:false,prerelease:false,html_url:'u',body:'',assets:[{name:'InText_0.46.5_droid_aarch64.apk',browser_download_url:'https://github.com/TheMoorePaul/intext-screentyper/releases/download/v0.46.5/InText_0.46.5_droid_aarch64.apk'}]}]}),
    window:{InTextLinks:{download:()=>'ok',open:()=>true}},navigator:{clipboard:{writeText:async()=>{}}},Error,JSON,Promise,String,console,
    tauri:true,isAndroid:()=>true,$:id=>(els[id]=els[id]||{hidden:false,textContent:''})};
  const els={};
  vm.createContext(sb);vm.runInContext(code,sb);
  answers2.push(true);await vm.runInContext('checkAndroid(true)',sb);          // the start page's button: Download
  const offered=asks.slice();asks.length=0;
  await vm.runInContext('checkAndroid(false)',sb);                             // the start-up check, seconds later
  const quiet=asks.slice();asks.length=0;
  await vm.runInContext('checkAndroid(true)',sb);                              // checking by hand again
  ok(offered.length===1&&/0\.46\.5 is out/.test(offered[0])&&st.get('fountain:apkgot')==='0.46.5'&&quiet.length===0&&/0\.46\.5 is downloaded/.test(asks[0]||''),
    'after Download, the quiet check doesn\'t offer the same version again (it did, seconds later, from the start page); checking by hand says it\'s downloaded '+JSON.stringify([offered,quiet,asks]));

  // Obtainium on the phone: the offer can hand InText's updates to it; after that Obtainium does the looking
  const obt={here:true,adds:0,checks:0,checkOk:true,installed(){return this.here},add(){this.adds++;return this.here},check(){this.checks++;return this.checkOk}};
  sb.window.InTextObtainium=obt;st.clear();asks.length=0;let lastAsk=null,fetches=0;
  sb.ask=async o=>{asks.push(o.title);lastAsk=o;return answers2.length?answers2.shift():null};
  const realFetch=sb.fetch;sb.fetch=async(...a)=>{fetches++;return realFetch(...a)};
  answers2.push('obt');await vm.runInContext('checkAndroid(true)',sb);
  const labels=(lastAsk&&lastAsk.choices||[]).map(c=>c.label);
  ok(labels.join('|')==='Download|Update with Obtainium'&&obt.adds===1&&st.get('fountain:obtainium')==='1'&&!st.get('fountain:apkgot'),
    'with Obtainium on the phone, the offer has Download and Update with Obtainium (both visible: the dialog shows no OK beside choices); choosing Obtainium opens its import and downloads nothing '+JSON.stringify(labels));
  asks.length=0;fetches=0;await vm.runInContext('checkAndroid(false)',sb);
  ok(asks.length===0&&fetches===0,'handed to Obtainium: the quiet check stays silent and doesn\'t even ask GitHub');
  await vm.runInContext('checkAndroid(true)',sb);
  ok(obt.checks===1&&asks.length===0&&fetches===0,'handed to Obtainium: Check for updates asks Obtainium to look now, instead of InText');
  obt.checkOk=false;await vm.runInContext('checkAndroid(true)',sb);
  ok(asks.length===1&&fetches===1,'if Obtainium can\'t be opened to look, InText looks itself');
  obt.checkOk=true;obt.here=false;asks.length=0;fetches=0;await vm.runInContext('checkAndroid(false)',sb);
  ok(asks.length===1&&!(lastAsk.choices),'Obtainium gone from the phone: InText offers updates itself again, without the Obtainium choice');
  obt.here=true;els.updApp={hidden:false};vm.runInContext('fillObtainium()',sb);
  ok(els.updApp.hidden===true&&els.updObChk.hidden===false&&els.updOb.hidden===false&&els.updObOff.hidden===false&&els.updObGo.hidden===true&&els.updObt.hidden===true,'Settings › Updates: with Obtainium keeping InText updated, InText\'s own schedule is hidden and Stop Using Obtainium shows');
  sb.fillUpdates=()=>{els.updApp.hidden=false;vm.runInContext('fillObtainium()',sb)};vm.runInContext('stopObtainium()',sb);
  ok(!st.get('fountain:obtainium')&&els.updApp.hidden===false&&els.updObChk.hidden===true&&els.updObGo.hidden===false,'Stop Using Obtainium gives the updates back to InText\'s own schedule');
  obt.here=false;st.set('fountain:obtainium','1');vm.runInContext('fillObtainium()',sb);
  ok(els.updOb.hidden===true&&els.updObt.hidden===false&&/isn’t on this phone anymore/.test(els.updObt.textContent),'handed over, then Obtainium removed: Settings says InText looks for its own updates again');
  st.clear();vm.runInContext('fillObtainium()',sb);
  ok(/Once it’s on this phone/.test(els.updObt.textContent),'without Obtainium: Settings says InText can add itself once Obtainium is installed');
  obt.here=true;asks.length=0;answers2.push(false);await vm.runInContext('useObtainium(false)',sb);
  ok(asks.length===1&&!st.get('fountain:obtainium')&&obt.adds===1,'Update With Obtainium… explains first; cancelling hands nothing over');
  answers2.push('dl');await vm.runInContext('checkAndroid(true)',sb);
  ok(st.get('fountain:apkgot')==='0.46.5'&&!st.get('fountain:obtainium'),'Download on the offer still downloads when Obtainium is on the phone');
  const pm=fs.readFileSync(path.join(root,'scripts/android-patch.mjs'),'utf8');
  ok(/apkFilterRegEx", "_droid_\[A-Za-z0-9_\.-\]\*\[\.\]apk\$"/.test(pm)&&new RegExp('_droid_[A-Za-z0-9_.-]*[.]apk$').test('InText_0.46.5_droid_aarch64.apk')&&!new RegExp('_droid_[A-Za-z0-9_.-]*[.]apk$').test('InText_0.46.5_x64-setup.exe'),
    'Obtainium\'s setup picks only the phone\'s file of each release');
  ok(/\.put\("id", packageName\)/.test(pm)&&/android:scheme="obtainium"/.test(pm)&&/"obtainium:\/\/refresh\?id=" \+ Uri\.encode\(packageName\)/.test(pm),
    'Obtainium tracks InText by its package name (so it sees the installed version), and InText may see it (manifest queries)');
  ok(/if\(updMode\(\)!=='auto'\|\|obtainiumOn\(\)\)\{apkPending=null;return\}/.test(src),'Automatic updates don\'t download a version once Obtainium has the updates');
}

// --- Series episodes on the title page (episode.js), Dec 26 ---
console.log('\nSeries episodes on the title page');
{
  const E=await import(pathToFileURL(path.join(root,'src/episode.js')).href),pdf=await import(pathToFileURL(path.join(root,'src/pdf.js')).href),P=await import(pathToFileURL(path.join(root,'src/parser.js')).href);
  const fdx=await import(pathToFileURL(path.join(root,'src/fdx.js')).href);
  const t='Title: Night Owl\nEpisode: 102\nEpisode Title: Pilot\nCredit: Written by\nAuthor: Paul\n\nINT. DINER - NIGHT\n\nShe waits.\n';
  ok(E.episodeLines({'episode title':'Pilot',episode:'102'}).join('|')==='"Pilot"|Episode 102'&&E.episodeLine('S1 E3')==='S1 E3'&&E.episodeLine('Episode 4')==='Episode 4',
    'an episode prints as "Pilot" (in quotes), then the number as Episode 102 (a number written another way is printed as written)');
  ok(E.retitle(t,m=>E.episodeToSubtitle(m,true))==='Title: Night Owl\nSubtitle: Pilot\nCredit: Written by\nAuthor: Paul\n\nINT. DINER - NIGHT\n\nShe waits.\n'&&
     E.retitle(t,m=>E.episodeToSubtitle(m,false))==='Title: Night Owl\nCredit: Written by\nAuthor: Paul\n\nINT. DINER - NIGHT\n\nShe waits.\n',
    'out of a Series: the episode title becomes the Subtitle in its place, or goes; the number goes either way; the rest is untouched');
  ok(E.retitle('Title: X\nSubtitle: Old\nEpisode Title: New\n\nBody\n',m=>E.episodeToSubtitle(m,true))==='Title: X\nSubtitle:\n    Old\n    New\n\nBody\n',
    'a screenplay that already has a Subtitle keeps it, with the episode title on the line after it');
  ok(E.retitle('Title: X\nSubtitle: The Long Way\nAuthor: P\n\nBody\n',E.subtitleToEpisode)==='Title: X\nEpisode Title: The Long Way\nAuthor: P\n\nBody\n'&&
     E.retitle('Title: X\nSubtitle: A\nEpisode Title: B\n\nBody\n',E.subtitleToEpisode)===null&&E.retitle('INT. HOUSE\n\nNo title page.\n',E.subtitleToEpisode)===null,
    'into a Series: a Subtitle becomes the episode title, in its place; not when there\'s an episode title already, or no title page');
  const items=P.parse(['','INT. DINER - NIGHT','','She waits.','']);items.meta={title:'Night Owl','episode title':'Pilot',episode:'102',credit:'Written by',author:'Paul'};
  const tp=pdf.renderPages(items,{})[0].filter(o=>o.t).sort((a,b)=>a.ln-b.ln),at=x=>tp.find(o=>o.t===x);
  ok(at('NIGHT OWL')&&at('"Pilot"')&&at('Episode 102')&&at('"Pilot"').ln===at('NIGHT OWL').ln+2&&at('Episode 102').ln===at('"Pilot"').ln+1&&at('Written by').ln>at('Episode 102').ln,
    'the PDF title page prints "Pilot" a line under the title, Episode 102 on the next line, then the credit');
  ok(/(&quot;|")Pilot(&quot;|")/.test(fdx.fountainToFdx(t))&&/Episode 102/.test(fdx.fountainToFdx(t)),'the Final Draft export\'s title page has the episode too');
  const M=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/function tpFields\(series\)/.test(M)&&/tpFields\(isSeries\(\)\)/.test(M)&&/askTitlePage\(whereIn\(dir\),isSeries\)/.test(M)&&!/askTitlePage\(await looseWhere\(\),/.test(M),
    'the title page panel and New Screenplay ask for the episode in a Series Binder (a screenplay outside any Binder isn\'t an episode)');
  ok((M.match(/episodesForKind\(b,was,k\)/g)||[]).length===3,'every way of changing a Binder\'s label (Set Up, Binder Settings, the Shelf) asks about the episode titles');
}

// --- Text colors, color-blind mode and Colors off, Dec 26 ---
console.log('\nText colors, color-blind mode, Colors off');
{
  const pdf=await import(pathToFileURL(path.join(root,'src/pdf.js')).href),P=await import(pathToFileURL(path.join(root,'src/parser.js')).href);
  const items=P.parse(['','INT. DINER - NIGHT','','Maya wipes the **counter** slowly.','','MAYA','We are closed.','']);
  const t=items[3].text,a=t.indexOf('**counter**');
  const ops=pdf.renderPages(items,{colors:{3:[{a,b:a+11,c:3}]},colorRGB:{3:[.1,.2,.3]}})[0].filter(o=>o.t);
  const ctr=ops.find(o=>o.t==='counter'),rest=ops.find(o=>o.t===' slowly.');
  ok(ctr&&ctr.f==='F3'&&ctr.c===3&&JSON.stringify(ctr.rgb)==='[0.1,0.2,0.3]'&&rest&&!rest.c,'Print Text Colors: a colored word prints in its color, keeping its bold; the rest of the line stays black');
  const plain=pdf.renderPages(items,{})[0].filter(o=>o.t);
  ok(plain.every(o=>!o.c&&!o.rgb),'with Print Text Colors off, nothing is colored');
  const str=new TextDecoder('latin1').decode(pdf.buildPdf(items,{colors:{3:[{a,b:a+11,c:3}]},colorRGB:{3:[.1,.2,.3]}}));
  ok(/0\.100 0\.200 0\.300 rg 0\.100 0\.200 0\.300 RG\n[\s\S]*?0 g 0 G/.test(str),'the PDF sets the color for the run (letters and underline) and goes back to black after it');
  // a colored run across a wrapped line: the color stays with its words, and spaces never take a color from two different ones
  const long='Maya '+'wipes the counter and the stools and the booths and the floor '.repeat(2)+'end.';
  const it2=P.parse(['','INT. A - DAY','',long,'']);
  const w=pdf.renderPages(it2,{colors:{3:[{a:5,b:30,c:2},{a:30,b:long.length,c:5}]},colorRGB:{2:[1,0,0],5:[0,0,1]}})[0].filter(o=>o.t&&o.t.trim());
  ok(w.length>2&&w.every(o=>!o.c||o.c===2||o.c===5),'a colored stretch that wraps keeps its colors (no color made up from two neighbours)');
  const css=fs.readFileSync(path.join(root,'src/style.css'),'utf8'),mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),pr=fs.readFileSync(path.join(root,'src/profile.js'),'utf8');
  ok(/:root\.cb\{--cc-red:#edbb93/.test(css)&&/\.cb \.cm-scstripes \.scs::before\{content:var\(--sym\)/.test(css)&&/\[data-color="red"\],\.scs-red\{--sym:"●"\}/.test(css)&&/\.cb \.csw\[data-color\]::after\{content:var\(--sym\)\}/.test(css),
    'color-blind mode: a palette of its own and a symbol for each color (bars, swatches and the rest)');
  ok(/\.nocolors \.cm-scstripes\{display:none\}/.test(css)&&/\.nocolors \.tc\{color:inherit\}/.test(css)&&/\.nocolors \.fc\[data-color\]\{background:var\(--paper\)/.test(css),'Colors off: scene bars, text colors and card colors set aside, the accent kept');
  ok(/'fountain:colors','fountain:cbmode'/.test(pr)&&/LOOK_STAYS=\{[^}]*colors:1,cbmode:1\}/.test(mj)&&/header:'Colors are off \(Settings › Theme\)'/.test(mj),'both switches belong to the profile, keep Settings open, and color menus say when colors are off');
  // the palettes meet their contrast promises: inks on the page, text on the card colors
  const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),ln=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4,lum=h=>{const [r,g,b]=hx(h).map(ln);return .2126*r+.7152*g+.0722*b},cr=(x,y)=>{const [a,b]=[lum(x),lum(y)].sort((p,q)=>q-p);return (a+.05)/(b+.05)};
  const grab=(sel,pfx)=>{const blk=css.slice(css.indexOf(sel));const m=[...blk.slice(0,blk.indexOf('}')).matchAll(new RegExp('--'+pfx+'-([a-z]+):(#[0-9a-f]{6})','g'))];return Object.fromEntries(m.map(x=>[x[1],x[2]]))};
  const cbInk=grab(':root.cb{','cd'),cbFill=grab(':root.cb{','cc'),dInk=grab(':root.cb[data-theme="dark"]{','cd'),dFill=grab(':root.cb[data-theme="dark"]{','cc');
  ok(Object.keys(cbInk).length===8&&Object.values(cbInk).every(c=>cr(c,'#ffffff')>=4.5)&&Object.values(dInk).every(c=>cr(c,'#171b22')>=4.5),'color-blind inks are 4.5:1 or better on the page, light and dark');
  ok(Object.values(cbFill).every(c=>cr('#1b1f2a',c)>=9)&&Object.values(dFill).every(c=>cr('#e6e8ee',c)>=9),'and text stays 9:1 or better on every color-blind card color');
}

// --- Dead ends audit, Dec 25 ---
console.log('\nDead ends');
{
  const cards=await import(pathToFileURL(path.join(root,'src/cards.js')).href);
  const L='# C\n\n- [Maya](<../../Characters/Maya.md>)\n- [Ghost](<../../Characters/Ghost.md>) <!-- color: red -->\n\n#cards\n';
  ok(cards.removeCardLine(L,'../../Characters/Ghost.md')==='# C\n\n- [Maya](<../../Characters/Maya.md>)\n\n#cards\n'&&cards.removeCardLine(L,'../../x.md')===L,'Remove from List takes out only the missing card\'s line (its color with it)');
  const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),a11=fs.readFileSync(path.join(root,'src/a11y.js'),'utf8'),lr=fs.readFileSync(path.join(root,'src-tauri/src/lib.rs'),'utf8');
  ok(/fbd:'fbX'/.test(a11),'Escape closes the folder browser');
  ok(/if\(err\)updateFailed\(v,err\)/.test(mj)&&/if\(failedAt\)updateFailed\(up&&up\.version,failedAt\)/.test(mj)&&/label:'Try Again',value:'again'\},\{label:'Open the Release Page'/.test(mj)&&/fn open_releases\(\)/.test(lr)&&/open_guide, open_releases, install_version/.test(lr),
    'a desktop update that fails (either way of installing) offers Try Again and the release page');
  ok(/ok:'Save as Fountain…'/.test(mj)&&!/toast\('Copy failed'\)/.test(mj),'a copy the browser refuses offers to save a .fountain file instead');
  ok(/Settings › Updates › Add It Again puts InText in Obtainium’s list/.test(mj),'asking Obtainium to look says where to add InText again if nothing happens');
}

// --- Scene colors and comment colors (colors.js), Dec 25 ---
console.log('\nScene and comment colors');
{
  const col=await import(pathToFileURL(path.join(root,'src/colors.js')).href),P=await import(pathToFileURL(path.join(root,'src/parser.js')).href);
  const cm=await import(pathToFileURL(path.join(root,'src/comments.js')).href),fdx=await import(pathToFileURL(path.join(root,'src/fdx.js')).href);
  ok(col.withSceneColor('INT. DINER - NIGHT','blue')==='INT. DINER - NIGHT [[color: blue]]'&&col.withSceneColor('INT. DINER - NIGHT [[color: blue]]','green')==='INT. DINER - NIGHT [[color: green]]'&&col.withSceneColor('INT. DINER [[color: blue]] - NIGHT',null)==='INT. DINER - NIGHT',
    'a scene color is one note at the end of the heading: set, changed (never two) and taken off');
  ok(col.sceneColorIn('EXT. LOT [[ Color : Orange ]]')==='orange'&&col.sceneColorIn('EXT. LOT [[color: teal]]')===null&&col.withSceneColor('EXT. LOT','teal')==='EXT. LOT','only the eight colors count, in any capitals');
  const its=P.parse(['','INT. DINER - NIGHT #12A# [[color: blue]]','','Action.','','.MONTAGE [[color: grey]]','','EXT. LOT - DAY [[color: teal]]','','More.']).filter(x=>x.type==='scene');
  ok(its.map(x=>x.text+'|'+(x.color||'')).join(';')==='INT. DINER - NIGHT #12A#|blue;MONTAGE|grey;EXT. LOT - DAY|',
    'the parser takes the color off the heading (the heading and its #12A# number stay as written; an unknown color is dropped)');
  const doc='INT. DINER [[color: blue]]\n\nHi. [[PM: a note]] [[image: car.jpg]]\n',mdoc='- [A](<a.md>) <!-- color: red -->\n<!-- JR: real note -->';
  ok(cm.findComments(doc,false).map(n=>n.text).join()==='PM: a note'&&cm.findComments(mdoc,true).map(n=>n.text).join()==='JR: real note','color notes are settings, not comments: no margin cards for them (scenes, or a card list\'s colors)');
  // (regression audit) only a bare color, where colors live, is a setting: an ordinary note that starts with "Color:" is a comment
  const t2='INT. DINER - NIGHT [[color: blue]]\n\nMaya waits. [[Color: grade this warmer]]\n\nRoy leaves. [[color: blue]]\n';
  ok(cm.findComments(t2,false).map(n=>n.text).join('|')==='Color: grade this warmer|color: blue'&&cm.findComments('Ideas\n<!-- color: talk palette -->\nplain <!-- color: red -->',true).length===2,
    'a note that starts with "Color:" is a comment again, and so is a color note anywhere but a scene heading (or a card list\'s line)');
  {const mgs=fs.readFileSync(path.join(root,'src/margins.js'),'utf8'),body=mgs.slice(mgs.indexOf('export function commentColor'),mgs.indexOf('}',mgs.indexOf('return initialsColor(commentInitials'))+1);
   const commentColor=new Function('COLORS','initialsColor','commentInitials','chosen','return ('+body.replace('export ','')+')')(col.COLORS,col.initialsColor,t=>{const m=/^([\p{L}\p{N}.\-]{1,6}): /u.exec(t||'');return m?m[1]:''},{});
   ok(commentColor('color: green')==='green'&&commentColor('Color: grade this warmer')!=='green'&&commentColor('PM: hi')===col.initialsColor('PM'),'a leftover "color: green" card (its heading became another element) shows in green, not as a person called COLOR')}
  ok(/\.focus \.cm-scstripes\{opacity:\.3/.test(fs.readFileSync(path.join(root,'src/style.css'),'utf8')),'Focus mode dims the scene bars with the text');
  const fx=fdx.fountainToFdx('\nINT. DINER - NIGHT #7# [[color: blue]]\n\nHi.\n');
  ok(/Number="7"/.test(fx)&&!/color/i.test(fx.replace(/<\?xml[^>]*>/,'')),'Final Draft export leaves the color out and keeps the scene number');
  const a=col.initialsColor('PM'),b=col.initialsColor('pm'),c=col.initialsColor('PM',{PM:'brown'}),d=col.initialsColor('PM',{PM:'teal'});
  ok(a&&a===b&&col.COLORS.includes(a)&&c==='brown'&&d===a&&col.initialsColor('',{})===null,'comment colors: the same initials always give the same color, in any capitals; a chosen color wins; unsigned has none');
  const spread=new Set(['PM','JR','KM','AB','CD','EF','GH','IJ','KL','MN','OP','QR'].map(x=>col.initialsColor(x)));
  ok(spread.size>=6,'initials spread over the colors ('+spread.size+' of 8 for 12 people)');
  const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8'),ej=fs.readFileSync(path.join(root,'src/editor.js'),'utf8'),mg=fs.readFileSync(path.join(root,'src/margins.js'),'utf8');
  ok(/var si=sceneOfLine\(getItems\(st\),line\.number-1\);if\(si>=0\)items\.push\(\{label:'Scene color',sub:sceneColorMenu\(si\)\}\)/.test(mj)&&/\.sb\[data-sc\],\.pace \[data-i\]/.test(mj),'Scene color is in the right-click menu anywhere in a scene, and on a scene in the Scenes tab or the pacing strip');
  ok(/\[format,sceneStripes,/.test(ej)&&/if\(it\.type==='scene'\)\{const cm=l\.text\.match\(SCENE_COLOR\)/.test(ej),'the editor draws each colored scene\'s bar and hides the note (the caret steps over it)');
  ok(/new Flag\(n\.hide\.from,commentColor\(n\.text\)\)/.test(mg)&&/c\.dataset\.color=col/.test(mg),'comment cards and flags carry their signer\'s color');
}

// --- Navigation audit, Dec 25 ---
console.log('\nNavigation');
{
  const mj=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
  ok(/restoreFolds\(\);restorePos\(\);/.test(mj)&&/if\(filePath\)savePos\(\);/.test(mj)&&/scrollIntoView\(t,\{y:'start'\}\)/.test(mj),'each screenplay opens where you left it (caret and the line at the top), and one never opened starts at the top');
  ok(/posKeyOf\(join2\(fromB,fromRel\)\)/.test(mj),'where you were follows a rename or move');
  ok(/function goto\(i\)\{\n  const p=view\.state\.doc\.line\(i\+1\)\.from;\n  navJump\(p\);/.test(mj)&&/if\(h\.at!=null&&same/.test(mj),'a jump to a scene is a step in Back and Forward: Back returns to the spot you left');
  ok(/pn\.inert=!open/.test(mj),'the closed Infodrawer is taken out of the Tab order');
  ok(/if\(!androidBack\(\)\)\{backLeaving=true;history\.back\(\)\}/.test(mj)&&/document\.addEventListener\('pointerdown',armBack,true\)/.test(mj),'in a browser, Back closes the top panel or goes back, and leaves InText only with nothing left; re-armed at the next click or key');
}

// --- File management audit, Dec 24: run against real files in a Binder ---
console.log('\nFile management');
{
  await call('openBinder('+JSON.stringify(tmp)+')');await sleep(80);
  const W=(r,t)=>fs.writeFileSync(path.join(tmp,r),t),E=r=>fs.existsSync(path.join(tmp,r));
  W('Dup Me.fountain','INT. A - DAY\n\nX.\n');W('Fold Me.fountain','INT. B - DAY\n\nY.\n');W('Gone Me.fountain','INT. C - DAY\n\nZ.\n');W('Close Me.fountain','INT. G - DAY\n\nQ.\n');W('Away Me.fountain','INT. D\n');
  await call('scanTree().then(function(t){tree=t})');
  // duplicate: its styling (sizes and remembered co-authors, no fonts) comes along
  const sf=C("styleFile('Dup Me.fountain')");fs.mkdirSync(path.dirname(sf),{recursive:true});fs.writeFileSync(sf,JSON.stringify({fonts:[],sizes:[{from:0,to:5,size:14}],authors:{line:'A and B',names:[{name:'A and B'}]}}));
  await call("duplicateItem('Dup Me.fountain')");await sleep(50);
  const cs=C("styleFile('Dup Me copy.fountain')");
  ok(E('Dup Me copy.fountain')&&fs.existsSync(cs)&&JSON.parse(fs.readFileSync(cs,'utf8')).authors.line==='A and B','Duplicate copies the screenplay\'s styling too (fonts, sizes, remembered co-authors)');
  // rename: folded scenes follow
  await call("openScript('Fold Me.fountain')");await sleep(60);await call("store(foldKey(),JSON.stringify([0]))");
  await call("movePath('Fold Me.fountain','Folded.fountain',false)");await sleep(60);
  ok(/Folded\.fountain$/.test(C("foldKey()"))&&C("store(foldKey())")==='[0]','a rename takes the folded scenes along (they used to stay at the old name)');
  // deleted outside InText while open: asked; "Save it again" puts it back
  await call("openScript('Gone Me.fountain')");await sleep(60);fs.unlinkSync(path.join(tmp,'Gone Me.fountain'));
  answers.length=0;answers.push('save');await call("dirty=true;flush()");await sleep(60);
  ok(E('Gone Me.fountain')&&!answers.length,'a screenplay deleted outside InText is only written back when asked to ("Save it again where it was")');
  // …and "Close it" keeps its text in Backups and opens another file, without writing it back
  await call("openScript('Close Me.fountain')");await sleep(60);fs.unlinkSync(path.join(tmp,'Close Me.fountain'));
  answers.length=0;answers.push('close');await call("dirty=true;flush()");await sleep(80);
  const bk=fs.readdirSync(path.join(tmp,'.binder','backups')).filter(n=>/^Close Me /.test(n));
  ok(!E('Close Me.fountain')&&bk.length>0&&C('fileRel')!=='Close Me.fountain','"Close it" leaves it gone, keeps its text in Backups, and opens another file');
  // renamed outside: no copy appears under the old name until asked; cancelling keeps it unsaved
  await call("openScript('Away Me.fountain')");await sleep(60);fs.renameSync(path.join(tmp,'Away Me.fountain'),path.join(tmp,'Moved Away.fountain'));
  answers.length=0;answers.push(null);await call("dirty=true;flush()");await sleep(60);
  ok(!E('Away Me.fountain')&&E('Moved Away.fountain')&&C('dirty')===true,'renamed outside InText: no second copy under the old name; cancelling the question keeps the text unsaved');
  answers.length=0;await call("dirty=false");
  // an unfinished save left behind is offered back by the Binder check
  W('.Lost One.fountain.saving','INT. NEWEST\n');W('.Folded.fountain.saving','INT. NEWER\n');
  const found=await call("auditBinder().then(F=>F.filter(f=>/^saving:/.test(f.id)))");
  ok(found.length===2,'the Binder check finds unfinished saves left behind ('+found.length+')');
  for(const f of found)await f.fix();await sleep(30);
  ok(E('Lost One.fountain')&&fs.readFileSync(path.join(tmp,'Lost One.fountain'),'utf8')==='INT. NEWEST\n'&&E('Folded (recovered).fountain')&&fs.readFileSync(path.join(tmp,'Folded.fountain'),'utf8').indexOf('INT. B')===0&&!E('.Lost One.fountain.saving'),
    'recovering one puts it back as the file when that\'s gone, or beside it as "(recovered)", never over anything');
  await call("scanTree().then(function(t){tree=t})");
}

console.log('\n'+passes+' passed, '+fails+' failed');
console.log('(temp folders: '+tmp+')');
process.exit(fails?1:0);
