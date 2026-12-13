// Custom fonts in the PDF. Reads a TrueType or OpenType font (or a WOFF, which is the same thing zip-compressed table by table)
// just far enough to embed it: its PostScript name, size metrics, and the width of every character the PDF can print.
// The PDF uses the WinAnsi (Windows-1252) character set, as everywhere else in pdf.js, so 224 widths cover codes 32 to 255.
// WOFF2 can't be read here (it needs a Brotli decoder); fonts.js fetches a TTF copy of those for the PDF instead.
import {unzlibSync} from 'fflate';

const u16=(b,o)=>(b[o]<<8)|b[o+1],i16=(b,o)=>{const v=u16(b,o);return v&0x8000?v-0x10000:v};
const u32=(b,o)=>((b[o]<<24)>>>0)+(b[o+1]<<16)+(b[o+2]<<8)+b[o+3];
const tag=(b,o)=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);

// Windows-1252 codes 128-159 are typographic characters, not control codes
const CP1252={128:0x20AC,130:0x201A,131:0x0192,132:0x201E,133:0x2026,134:0x2020,135:0x2021,136:0x02C6,137:0x2030,138:0x0160,139:0x2039,
  140:0x0152,142:0x017D,145:0x2018,146:0x2019,147:0x201C,148:0x201D,149:0x2022,150:0x2013,151:0x2014,152:0x02DC,153:0x2122,154:0x0161,
  155:0x203A,156:0x0153,158:0x017E,159:0x0178};
export const codeToUnicode=c=>c<128||c>159?c:(CP1252[c]||0);

// WOFF 1.0 -> a plain sfnt (TTF/OTF): the same tables, uncompressed, with a fresh table directory
function unwoff(b){
  const n=u16(b,12),flavor=u32(b,4),tabs=[];
  for(let k=0;k<n;k++){
    const o=44+k*20,off=u32(b,o+4),comp=u32(b,o+8),orig=u32(b,o+12);
    const raw=b.subarray(off,off+comp);
    tabs.push({tag:b.subarray(o,o+4),sum:u32(b,o+16),data:comp<orig?unzlibSync(raw):raw});
  }
  let size=12+16*n;tabs.forEach(t=>{t.at=size;size+=(t.data.length+3)&~3});
  const out=new Uint8Array(size),dv=new DataView(out.buffer);
  dv.setUint32(0,flavor);dv.setUint16(4,n);
  let p=1,e=0;while(p*2<=n){p*=2;e++}
  dv.setUint16(6,p*16);dv.setUint16(8,e);dv.setUint16(10,n*16-p*16);
  tabs.forEach((t,k)=>{const o=12+k*16;out.set(t.tag,o);dv.setUint32(o+4,t.sum);dv.setUint32(o+8,t.at);dv.setUint32(o+12,t.data.length);out.set(t.data,t.at)});
  return out;
}

// cmap: Unicode -> glyph id, from the best Unicode subtable (format 12 for everything, or format 4 for the Basic Multilingual Plane)
function cmapLookup(b,at){
  const n=u16(b,at+2);let best=null,score=-1;
  for(let k=0;k<n;k++){
    const o=at+4+k*8,pid=u16(b,o),eid=u16(b,o+2),sub=at+u32(b,o+4),fmt=u16(b,sub);
    const s=(fmt===12?2:fmt===4?1:0)+((pid===3&&(eid===1||eid===10))||pid===0?2:0);
    if((fmt===4||fmt===12)&&s>score){score=s;best=sub}
  }
  if(best===null)return ()=>0;
  if(u16(b,best)===12){
    const groups=u32(b,best+12);
    return c=>{for(let g=0;g<groups;g++){const o=best+16+g*12,s=u32(b,o),e=u32(b,o+4);if(c>=s&&c<=e)return u32(b,o+8)+c-s}return 0};
  }
  const segs=u16(b,best+6)/2,ends=best+14,starts=ends+segs*2+2,deltas=starts+segs*2,ranges=deltas+segs*2;
  return c=>{
    for(let s=0;s<segs;s++){
      if(c>u16(b,ends+s*2))continue;
      const st=u16(b,starts+s*2);if(c<st)return 0;
      const ro=u16(b,ranges+s*2),d=u16(b,deltas+s*2);
      if(!ro)return (c+d)&0xFFFF;
      const gi=u16(b,ranges+s*2+ro+(c-st)*2);return gi?(gi+d)&0xFFFF:0;
    }
    return 0;
  };
}

// A CID-keyed CFF (big CJK fonts) has an ROS entry in its top dictionary; those need a different kind of PDF font, so they are
// not embedded. Walks the CFF header, skips the name INDEX, and scans the first top DICT for the ROS operator (12 30).
function cidKeyed(c){
  const hdr=c[2],count=u16(c,hdr),offSize=c[hdr+2];
  const idx=(at)=>{const n=u16(c,at);if(!n)return {end:at+2};const os=c[at+2],off=k=>{let v=0;for(let j=0;j<os;j++)v=v*256+c[at+3+k*os+j];return v};
    const base=at+3+(n+1)*os-1;return {end:base+off(n),first:[base+off(0),base+off(1)]}};
  void count;void offSize;
  const top=idx(idx(hdr).end).first;if(!top)return false;
  for(let p=top[0];p<top[1];){
    const b0=c[p];
    if(b0===12){if(c[p+1]===30)return true;p+=2}
    else if(b0<=21)p++;
    else if(b0===28)p+=3;else if(b0===29)p+=5;
    else if(b0===30){p++;while(p<top[1]){const x=c[p++];if((x&15)===15||(x>>4)===15)break}}
    else if(b0>=32&&b0<=246)p++;else if(b0<=254)p+=2;else p++;
  }
  return false;
}

// bytes -> {bytes (the sfnt, or the bare CFF table for PostScript-outline fonts), cff, name, widths[224] (codes 32..255, in 1/1000 em), bbox, ascent, descent, capHeight, italicAngle}
// or null when the font can't be used (WOFF2, damaged, or no Unicode character map).
export function readFont(bytes){
  try{
    let b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
    const sig=tag(b,0);
    if(sig==='wOF2')return null;
    if(sig==='wOFF')b=unwoff(b);
    const v=tag(b,0);if(!(v==='OTTO'||v==='true'||u32(b,0)===0x00010000))return null;
    const t={},len={},n=u16(b,4);
    for(let k=0;k<n;k++){const o=12+k*16;t[tag(b,o)]=u32(b,o+8);len[tag(b,o)]=u32(b,o+12)}
    if(t.head===undefined||t.hhea===undefined||t.hmtx===undefined||t.cmap===undefined)return null;
    const upem=u16(b,t.head+18)||1000,sc=v=>Math.round(v*1000/upem);
    const bbox=[i16(b,t.head+36),i16(b,t.head+38),i16(b,t.head+40),i16(b,t.head+42)].map(sc);
    const ascent=sc(i16(b,t.hhea+4)),descent=sc(i16(b,t.hhea+6)),nh=u16(b,t.hhea+34);
    const adv=g=>sc(u16(b,t.hmtx+4*Math.min(g,nh-1)));
    const glyph=cmapLookup(b,t.cmap),widths=[];
    for(let c=32;c<=255;c++){const u=codeToUnicode(c),g=u?glyph(u):0;widths.push(g||c===32?adv(g):adv(0))}
    let capHeight=ascent;if(t['OS/2']!==undefined&&u16(b,t['OS/2'])>=2)capHeight=sc(i16(b,t['OS/2']+88))||ascent;
    const italicAngle=t.post!==undefined?i16(b,t.post+4):0;
    // the PostScript name (name id 6), needed as /BaseFont; letters and digits only, as PDF names want
    let name='';
    if(t.name!==undefined){
      const cnt=u16(b,t.name+2),strs=t.name+u16(b,t.name+4);
      for(let k=0;k<cnt&&!name;k++){
        const o=t.name+6+k*12;if(u16(b,o+6)!==6)continue;
        const pid=u16(b,o),len=u16(b,o+8),off=strs+u16(b,o+10);let s='';
        if(pid===3||pid===0)for(let j=0;j<len;j+=2)s+=String.fromCharCode(u16(b,off+j));else for(let j=0;j<len;j++)s+=String.fromCharCode(b[off+j]);
        name=s;
      }
    }
    name=(name||'CustomFont').replace(/[^A-Za-z0-9\-]/g,'')||'CustomFont';
    // An OpenType font with PostScript outlines is embedded as its bare CFF table (FontFile3 /Type1C), which every PDF reader takes
    const cff=v==='OTTO'&&t['CFF ']!==undefined?b.slice(t['CFF '],t['CFF ']+len['CFF ']):null;
    if(v==='OTTO'&&(!cff||cidKeyed(cff)))return null;
    return {bytes:cff||b,cff:!!cff,name,widths,bbox,ascent,descent,capHeight,italicAngle};
  }catch(e){return null}
}
