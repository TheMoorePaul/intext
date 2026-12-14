// Custom fonts. Font files live in <binder>/.binder/fonts and are listed in <binder>/.binder/fonts.json. Which words or lines use
// which font is stored per script in .binder/styles, so the .fountain file itself stays plain text that any app can open.
// They print in the PDF too: pdf.js embeds them (pdffont.js reads the file). A WOFF2 font can't be embedded as it is, so a TTF copy
// of it is kept next to it for the PDF (entry.pdfFile), downloaded from the same open source.
import {readText,writeText,readBytes,writeBytes,exists,ensureDir,removePath,join} from './native.js';
import {readFont} from './pdffont.js';

export const fonts=[];                 // installed in the open binder: [{family,file}]
const faces=new Map();                 // family -> the FontFace registered with the page

// Make a font usable in CSS. Re-registering a family replaces the old face instead of piling up duplicates.
async function register(family,bytes){
  const old=faces.get(family);if(old)document.fonts.delete(old);
  const ff=new FontFace(family,bytes);
  await ff.load();document.fonts.add(ff);faces.set(family,ff);
}

// dir is <binder>/.binder. A missing or corrupt font file just drops out of the list rather than breaking the binder.
export async function loadFonts(dir){
  fonts.length=0;faces.forEach(f=>document.fonts.delete(f));faces.clear();
  if(!(await exists(join(dir,'fonts.json'))))return;
  let list=[];try{list=JSON.parse(await readText(join(dir,'fonts.json')))}catch(e){}
  for(const f of list){try{await register(f.family,await readBytes(join(join(dir,'fonts'),f.file)));fonts.push(f)}catch(e){}}
}
const saveIndex=dir=>writeText(join(dir,'fonts.json'),JSON.stringify(fonts,null,2));

// source says where the font came from, so a shared pack can point to it instead of copying the file:
// {type:'fontsource',id} | {type:'google',family} | {type:'file'} (installed by hand)
export async function installBytes(dir,family,bytes,ext='woff2',source={type:'file'}){
  // The extension can come from a shared pack or a download address, so it may only be a font type: anything else (like
  // "ttf/../../somewhere") could otherwise write outside the fonts folder.
  ext=String(ext||'').toLowerCase();if(!/^(woff2?|ttf|otf)$/.test(ext))ext='ttf';
  const file=(family.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')||'font')+'.'+ext;
  await ensureDir(join(dir,'fonts'));
  await writeBytes(join(join(dir,'fonts'),file),bytes);
  await register(family,bytes);
  const i=fonts.findIndex(f=>f.family===family);if(i>-1)fonts.splice(i,1);
  fonts.push({family,file,source});
  await saveIndex(dir);
}
// Removes a font from the Binder (its file to the Trash, never deleted); text that used it falls back to the page's font
export async function removeFont(dir,family){
  const i=fonts.findIndex(f=>f.family===family);if(i<0)return;
  await removePath(join(join(dir,'fonts'),fonts[i].file));      // to the Trash; if that fails the font stays installed
  if(fonts[i].pdfFile)try{await removePath(join(join(dir,'fonts'),fonts[i].pdfFile))}catch(e){}   // its TTF copy for the PDF
  const old=faces.get(family);if(old){document.fonts.delete(old);faces.delete(family)}
  fonts.splice(i,1);await saveIndex(dir);
}

// ---- Free, open sources. Neither needs an account or API key. ----
async function get(url,kind){
  const r=await fetch(url);
  if(!r.ok)throw new Error('Could not download from '+new URL(url).host+' ('+r.status+')');
  return kind==='json'?r.json():kind==='text'?r.text():new Uint8Array(await r.arrayBuffer());
}

// Fontsource: open-source packages of the open-licensed fonts from Google Fonts and others, served from the jsDelivr CDN.
let catalog=null;
export async function searchFontsource(q){
  if(!catalog)catalog=await get('https://api.fontsource.org/v1/fonts','json');      // ~1500 entries, fetched once
  q=q.toLowerCase();
  return catalog.filter(f=>f.family.toLowerCase().includes(q)).slice(0,40);
}
export async function installFontsource(dir,id){
  const info=await get('https://api.fontsource.org/v1/fonts/'+encodeURIComponent(id),'json');
  // the regular weight (or the first one offered), upright, Latin letters: that is what screenplays need
  const v=info.variants||{},w=v['400']?'400':Object.keys(v)[0],style=v[w].normal||Object.values(v[w])[0],sub=style.latin||Object.values(style)[0];
  const url=sub.url.woff2||sub.url.woff||sub.url.ttf;
  await installBytes(dir,info.family,await get(url,'bytes'),url.split('.').pop(),{type:'fontsource',id});
  if(url!==sub.url.ttf&&sub.url.ttf)await keepPdfCopy(dir,info.family,sub.url.ttf).catch(()=>{});   // for the PDF, best effort
  return info.family;
}

// Google Fonts' public CSS endpoint (no key): type the family name exactly as it appears on fonts.google.com.
export async function installGoogle(dir,family){
  const css=await get('https://fonts.googleapis.com/css2?family='+encodeURIComponent(family).replace(/%20/g,'+'),'text');
  // The CSS has one @font-face per unicode subset, each labelled by a comment; take the Latin one (or the last).
  const blocks=css.split('/*').slice(1),pick=blocks.find(b=>/^\s*latin\s*\*\//.test(b))||blocks[blocks.length-1];
  const m=pick&&pick.match(/url\(([^)]+)\)/);
  if(!m)throw new Error('Google Fonts has no family called “'+family+'”');
  const url=m[1].replace(/['"]/g,'');
  await installBytes(dir,family,await get(url,'bytes'),url.split('?')[0].split('.').pop(),{type:'google',family});
  if(/woff2$/i.test(url.split('?')[0]))await ttfFromFontsource(family).then(u=>u&&keepPdfCopy(dir,family,u)).catch(()=>{});   // for the PDF
  return family;
}

// ---- the PDF's copy ----
// A TTF copy saved beside a WOFF2 font, named after it ("Special-Elite.woff2" -> "Special-Elite.ttf"), and noted in fonts.json.
async function keepPdfCopy(dir,family,url){
  const e=fonts.find(f=>f.family===family);if(!e)return null;
  const bytes=await get(url,'bytes');if(!readFont(bytes))return null;
  const file=e.file.replace(/\.[^.]+$/,'')+'.ttf';
  await writeBytes(join(join(dir,'fonts'),file),bytes);
  e.pdfFile=file;await saveIndex(dir);
  return bytes;
}
// Google Fonts only sends WOFF2 to a modern browser, but the same open fonts are on Fontsource, which also offers TTF
async function ttfFromFontsource(family){
  if(!catalog)catalog=await get('https://api.fontsource.org/v1/fonts','json');
  const hit=catalog.find(f=>f.family.toLowerCase()===family.toLowerCase());
  return hit?ttfById(hit.id):null;
}
// the TTF address of a Fontsource font's regular, upright, Latin file (the same one installFontsource picks)
async function ttfById(id){
  const info=await get('https://api.fontsource.org/v1/fonts/'+encodeURIComponent(id),'json');
  const v=info.variants||{},w=v['400']?'400':Object.keys(v)[0],style=v[w].normal||Object.values(v[w])[0],sub=style.latin||Object.values(style)[0];
  return sub.url.ttf||null;
}
// What the PDF embeds for a font: readFont's result, or null with a reason. The font's own file when it can be read (TTF, OTF, WOFF),
// otherwise its TTF copy, fetched now if it's missing (a WOFF2 installed before PDFs had fonts, or downloaded while offline).
export async function pdfFont(dir,family){
  const e=fonts.find(f=>f.family===family);if(!e)return {font:null,why:'not installed in this Binder'};
  const f=readFont(await readBytes(join(join(dir,'fonts'),e.file)));if(f)return {font:f};
  if(e.pdfFile&&await exists(join(join(dir,'fonts'),e.pdfFile))){const p=readFont(await readBytes(join(join(dir,'fonts'),e.pdfFile)));if(p)return {font:p}}
  try{
    const src=e.source||{},url=src.type==='fontsource'&&src.id?await ttfById(src.id):src.type==='google'?await ttfFromFontsource(src.family||family):null;
    if(url){const b=await keepPdfCopy(dir,family,url);const p=b&&readFont(b);if(p)return {font:p}}
  }catch(err){return {font:null,why:'its TTF version couldn’t be downloaded (offline?)'}}
  return {font:null,why:'it’s a WOFF2 file, which can’t be put in a PDF; install it from a TTF or OTF file to print it'};
}

// The raw bytes of an installed font (used when a pack includes font files).
export const fontBytes=(dir,entry)=>readBytes(join(join(dir,'fonts'),entry.file));
