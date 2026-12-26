// Yeet Binder (.yeetbin): one file for sharing a script between InText users. Before 0.33 it was called an InText Pack
// (.intextpack); the inside is the same, and both open, because InText recognises the file by its contents, not its name.
//
// It is an ordinary zip containing
//   <Script name>.fountain   the script exactly as it is on disk, so any app (or a person unzipping it) still gets a normal Fountain file
//   intext.json              everything InText adds: which fonts the script uses and where to get them, the styled ranges, dictionary words
//   fonts/...                font FILES, only if the sender chose to include them
// Fonts are referenced by source (Fontsource id / Google family) rather than copied, so the recipient downloads them from the
// original publisher and no font licence is stretched by passing files around.
import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';

const PACK_VERSION=1;

// fonts: [{family,source,file,bytes?}]  styles: [{from,to,font,text}]  sizes: [{from,to,size,text}]  colors: [{from,to,color,text}]
// dictionary: [word]
// images: [{name,bytes,width,px}] pictures the script uses; they always travel with it (a script with holes where pictures were is useless)
export function buildPack({name,text,fonts=[],styles=[],sizes=[],colors=[],dictionary=[],includeFiles=false,images=[]}){
  const files={};
  files[name]=strToU8(text);
  const manifest={
    format:'intext-pack',version:PACK_VERSION,app:'InText',script:name,created:new Date().toISOString(),
    fonts:fonts.map(f=>({family:f.family,source:f.source||{type:'file'},file:includeFiles&&f.bytes?'fonts/'+f.file:undefined})),
    styles:{fonts:styles,sizes,colors},          // (colors: text colors; an older InText ignores them)
    dictionary,
    images:images.map(i=>({name:i.name,width:i.width,px:i.px}))
  };
  images.forEach(i=>{files['images/'+i.name]=i.bytes});
  if(includeFiles)fonts.forEach(f=>{if(f.bytes)files['fonts/'+f.file]=f.bytes});
  files['intext.json']=strToU8(JSON.stringify(manifest,null,2));
  return zipSync(files);
}

// bytes -> {manifest,name,text,fontFiles}, or null when this zip is not a pack (so the caller can try other formats).
export function readPack(bytes){
  let z;try{z=unzipSync(bytes)}catch(e){return null}
  if(!z['intext.json'])return null;
  let manifest;try{manifest=JSON.parse(strFromU8(z['intext.json']))}catch(e){return null}
  if(manifest.format!=='intext-pack')return null;
  if(manifest.version>PACK_VERSION)throw new Error('This Yeet Binder was made by a newer version of InText. Update the app to open it.');
  const name=manifest.script&&z[manifest.script]?manifest.script:Object.keys(z).find(n=>/\.fountain$/i.test(n)&&!n.includes('/'));
  if(!name)throw new Error('This Yeet Binder has no screenplay in it.');
  const fontFiles={};
  for(const n of Object.keys(z))if(n.startsWith('fonts/')&&n.length>6)fontFiles[n.slice(6)]=z[n];
  const imageFiles={};
  for(const n of Object.keys(z))if(n.startsWith('images/')&&n.length>7)imageFiles[n.slice(7)]=z[n];
  return {manifest,name,text:strFromU8(z[name]).replace(/^\uFEFF/,''),fontFiles,imageFiles};
}
