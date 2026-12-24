// The title page ("Key: value" lines at the very top of a Fountain file) is kept out of the editor: it is read into an
// object, edited in the header, and written back on top of the script whenever the file is saved.
import {keyLine,titleTop} from './titlepage.js';

// text -> {meta, body}. meta keeps the file's own key spelling and order ("Title", "Draft date", ...).
// Also returns `blocks`: the keys whose value sat on the lines UNDER the key ("Title:\n    My Film"), so saving can keep that
// layout, and `raw`: the title page exactly as written (with the blank lines under it), so a save that changes nothing on it
// writes it back untouched (joinMeta).
//
// What's a title page here is what titlepage.js understands as one (the repair panel, the PDF and the flags use the same):
// - the first line is a "Key: value" line, not indented (as Fountain says) and not screenplay. An invisible byte-order mark
//   at the very start (Notepad, Word) is dropped first, or the title page wouldn't be seen.
// - and somewhere before the blank line there's a real title page key (Title, Author, Credit …, in any capitalization, by
//   another name like Writer or E-mail, or slightly misspelled). Without one, "FADE IN:", "SUPER: LOS ANGELES, 1947" or
//   "MAYA: Hello." are the screenplay's first line, not a title page: hiding them lost them (an empty "FADE IN:" was even left
//   out when saving). A key InText doesn't know ("Revision: Blue") is kept when it's beside known ones.
// - it ends at the first blank line, or at a line that's clearly screenplay (a scene heading, transition, section …) when
//   the writer left no blank line: that line is the script's first, not part of the title.
// Under a key, a line that isn't a new key (or is indented further, as Fountain's continuation lines are) belongs to it,
// indented or not: some apps don't indent them. A web address ("https://…") is never a key.
export function splitMeta(text){
  const lines=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
  const none={meta:{},blocks:[],body:lines.join('\n').replace(/^\n+/,''),raw:''};
  const end=titleTop(lines);if(!end)return none;                  // (titlepage.js: the one rule for a title page on top)
  const meta={},blocks=[],parts={};let key=null;
  for(let i=0;i<end;i++){
    const k=keyLine(lines[i]);
    if(k&&k.indent<3&&!/^\/\//.test(k.value)){key=k.key;meta[key]=k.value;parts[key]=[lines[i]];if(k.value==='')blocks.push(key)}     // "Key: value"
    else if(key){meta[key]=(meta[key]?meta[key]+'\n':'')+lines[i].trim();parts[key].push(lines[i])}
  }
  let i=end;while(i<lines.length&&lines[i].trim()==='')i++;
  // (no blank line before the script: one is added, so other apps read the script as script). Nothing after the title page
  // yet: the title page and one blank line, however many the file ends with. Counting them (the last "line" of a file ending
  // in a newline is empty) added one more blank line on every save.
  const raw=i===lines.length?lines.slice(0,end).join('\n')+'\n\n':lines.slice(0,i).join('\n')+(i>end?'\n':'\n\n');
  return {meta,blocks,body:lines.slice(i).join('\n'),raw,orig:{raw,meta:Object.assign({},meta),parts}};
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
// orig: the title page as it was read (splitMeta's orig: its text, fields and each field's own lines). Nothing changed: it's
// written back exactly as it was. Otherwise each field that's still what it was keeps its own lines as written, and only the
// fields that changed (or are new) are written afresh, so a save doesn't re-lay-out a title page (tabs to spaces, and so on)
// because the draft date moved on.
export function joinMeta(meta,body,blocks=[],orig=null){
  if(orig&&orig.raw&&JSON.stringify(meta)===JSON.stringify(orig.meta))return orig.raw+body;
  const out=[];
  for(const k of Object.keys(meta)){
    const v=(meta[k]||'').trim();if(!v)continue;
    if(orig&&orig.parts&&orig.parts[k]&&orig.meta[k]===meta[k]){out.push(...orig.parts[k]);continue}     // as written
    if(v.includes('\n')||blocks.includes(k))out.push(k+':',...v.split('\n').map(l=>'    '+l));else out.push(k+': '+v);
  }
  if(out.length)return out.join('\n')+'\n\n'+body;
  // No title page, but the script's first lines would read as one ("Title: …" as a line of action): a leading blank line
  // stops that next time. "FADE IN:" and the like aren't read as a title page, so they're left as they are.
  return splitMeta(body).raw?'\n'+body:body;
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
