// The title page ("Key: value" lines at the very top of a Fountain file) is kept out of the editor: it is read into an
// object, edited in the header, and written back on top of the script whenever the file is saved.

// text -> {meta, body}. meta keeps the file's own key spelling and order ("Title", "Draft date", ...).
// Also returns `blocks`: the keys whose value sat on the lines UNDER the key ("Title:\n    My Film"), so saving can keep that layout.
export function splitMeta(text){
  const lines=text.replace(/\r\n?/g,'\n').split('\n');
  // Like Fountain itself: the title page only exists if the very first line is a "Key:" line.
  if(!/^[A-Za-z][A-Za-z ]*:/.test(lines[0]||''))return {meta:{},blocks:[],body:lines.join('\n').replace(/^\n+/,'')};
  const meta={},blocks=[];let i=0,key=null;
  for(;i<lines.length&&lines[i].trim()!=='';i++){
    const m=lines[i].match(/^([A-Za-z][A-Za-z ]*):\s*(.*)$/);
    if(m&&!/^\s/.test(lines[i])){key=m[1];meta[key]=m[2];if(m[2]==='')blocks.push(key)}                                    // "Key: value"
    // A continuation line. Fountain says these are indented, but some apps (and hand-edited files) don't indent them. Until the
    // blank line that ends the title page, any line that isn't a new "Key:" still belongs to the key above it; stopping early
    // would spill the rest of the title page (Credit, Author ...) into the script.
    else if(key)meta[key]=(meta[key]?meta[key]+'\n':'')+lines[i].trim();
    else break;
  }
  while(i<lines.length&&lines[i].trim()==='')i++;
  return {meta,blocks,body:lines.slice(i).join('\n')};
}

// A title written over several lines (more lines under "Title:" before "Credit:") keeps only its first line as the title; the
// rest becomes the subtitle, ahead of any Subtitle the file already has. The header and the title page panel then show them
// apart, and the next save writes them as "Title:" and "Subtitle:". Returns a new object with the keys in the same order.
export function liftSubtitle(meta){
  const tk=Object.keys(meta).find(k=>k.toLowerCase()==='title');
  if(!tk)return meta;
  const lines=String(meta[tk]||'').split('\n').map(l=>l.trim()).filter(Boolean);
  if(lines.length<2)return meta;
  const sk=Object.keys(meta).find(k=>k.toLowerCase()==='subtitle')||'Subtitle';
  const sub=lines.slice(1).concat(meta[sk]?String(meta[sk]).split('\n'):[]).join('\n'),out={};
  for(const k of Object.keys(meta)){
    if(k===sk)continue;                                  // re-placed right after the title
    out[k]=k===tk?lines[0]:meta[k];
    if(k===tk)out[sk]=sub;
  }
  return out;
}

// {meta, body} -> text. Empty fields are left out; multi-line values use Fountain's indented form.
export function joinMeta(meta,body,blocks=[]){
  const out=[];
  for(const k of Object.keys(meta)){
    const v=(meta[k]||'').trim();if(!v)continue;
    if(v.includes('\n')||blocks.includes(k))out.push(k+':',...v.split('\n').map(l=>'    '+l));else out.push(k+': '+v);
  }
  if(out.length)return out.join('\n')+'\n\n'+body;
  // No title page, but the script's own first line looks like "Word: ..." - a leading blank line stops it being read as one next time.
  return /^[A-Za-z][A-Za-z ]*:/.test(body.split('\n')[0])?'\n'+body:body;
}

// Draft date as written into the file. Fountain treats it as free text, so a plain readable date is used.
export const draftDate=d=>d.toLocaleDateString('en-US',{year:'numeric',month:'long',day:'numeric'});

// A new draft date in the SAME style the file already uses, so saving never rewrites "7/11/2017" as "December 7, 2026".
// Recognised: 2017-07-11, 7/11/2017, 07.11.17 (month first, unless the first number can't be a month), anything else gets the long form.
export function draftDateLike(existing,d){
  const e=(existing||'').trim(),p=n=>String(n).padStart(2,'0'),y=d.getFullYear(),mo=d.getMonth()+1,da=d.getDate();
  if(/^\d{4}-\d{2}-\d{2}$/.test(e))return y+'-'+p(mo)+'-'+p(da);
  const k=e.match(/^(\d{1,2})([\/.\-])(\d{1,2})\2(\d{2,4})$/);
  if(k){
    // zero-padded only if the file pads its numbers (07/11/2017); "7/11/2017" has an unpadded month even though the day has two digits
    const dayFirst=+k[1]>12,first=dayFirst?da:mo,second=dayFirst?mo:da,yr=k[4].length===2?String(y).slice(2):String(y),pad=/(^|[\/.\-])0\d/.test(e)?p:String;
    return pad(first)+k[2]+pad(second)+k[2]+yr;
  }
  return draftDate(d);
}

// Title pages often carry emphasis ("**SUNSET NIGHTS**"). The header shows the plain text and remembers the wrapper, so editing
// the title keeps it bold instead of showing asterisks or silently dropping the style.
// The wrapper can be combined, like "_**BRICK & STEEL**_" (bold underlined): the closing markers are the opening ones reversed.
export function plain(v){
  v=v||'';
  const k=v.match(/^([*_]{1,4})([\s\S]+)$/);
  if(k){
    const open=k[1],close=open.split('').reverse().join('');
    // the closing markers must end the text, and the text inside mustn't start or end with more markers
    const inner=k[2].slice(0,-close.length);
    // "*a* and *b*" is two separate italics, not one wrapper: the markers may not appear again inside
    if(k[2].length>close.length&&k[2].endsWith(close)&&!/^[*_]|[*_]$/.test(inner)&&!inner.includes(close)&&!inner.includes(open))return {text:inner,wrap:open};
  }
  return {text:v,wrap:''};
}
