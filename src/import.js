import {unzipSync,strFromU8} from 'fflate';
import {fdxToFountain,osfToFountain,celtxHtmlToFountain} from './convert.js';
import {readPack} from './pack.js';

// One friendly message for everything we can't read, instead of a raw parser error.
const bad=()=>new Error('Unsupported file. Try Fountain, Final Draft (.fdx), Fade In, Highland, Celtx or plain text.');
// DOMParser doesn't throw on bad XML; it returns a <parsererror> document, so check for that.
const dom=(s,t)=>{const d=new DOMParser().parseFromString(s,t);if(d.getElementsByTagName('parsererror').length)throw bad();return d};
// Normalise Windows/old-Mac line endings once, at the single exit point.
const out=t=>({text:t.replace(/\r\n?/g,'\n')});

// Reads a File and returns {text} in Fountain.
// Detect by content, not file extension, because extensions are unreliable (a .txt may hold Final Draft XML, a .highland is a zip).
export async function importFile(file){
  const buf=new Uint8Array(await file.arrayBuffer()),dec=u=>new TextDecoder().decode(u).replace(/^\uFEFF/,'');
  const head=String.fromCharCode(...buf.slice(0,5));
  if(head.startsWith('%PDF'))throw new Error('PDFs can’t be opened. Export Fountain or FDX from the original app.');
  // 'PK' is the zip signature. Highland, Fade In and Celtx are all zips containing the actual script.
  if(head.startsWith('PK')){
    // A Yeet Binder (.yeetbin, or .intextpack from before 0.33) carries more than text, so it is recognised first and handed back whole
    const pk=readPack(buf);
    if(pk){const r=out(pk.text);r.pack=pk;return r}
    const z=unzipSync(buf),names=Object.keys(z).filter(n=>!/(^|\/)(__MACOSX|\.)/.test(n)),pick=re=>names.find(n=>re.test(n));
    let n;
    if((n=pick(/(^|\/)document\.xml$/i)))return out(osfToFountain(dom(strFromU8(z[n]),'text/xml')));   // Fade In
    if((n=pick(/\.fdx$/i)))return out(fdxToFountain(dom(strFromU8(z[n]),'text/xml')));
    if((n=pick(/\.(fountain|md|markdown|txt)$/i)))return out(dec(z[n]));                              // Highland / TextBundle
    if((n=pick(/\.html?$/i)))return out(celtxHtmlToFountain(dom(dec(z[n]),'text/html')));             // Celtx
    throw bad();
  }
  const s=dec(buf);
  // Plain XML: Final Draft or Open Screenplay Format. Anything else is treated as Fountain/plain text.
  if(/^\s*(<\?xml[^>]*>\s*)?<FinalDraft/i.test(s))return out(fdxToFountain(dom(s,'text/xml')));
  if(/<document[\s>]/i.test(s.slice(0,2000))&&/<para[\s>]/i.test(s))return out(osfToFountain(dom(s,'text/xml')));
  return out(s);
}
