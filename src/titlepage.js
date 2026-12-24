// Title pages that aren't quite right, and title pages in unusual places. Plain functions on text, used by the parser (title
// pages in the middle of a screenplay, a lone "Title:" line), the editor (their flags and markers) and main.js (the repair panel).
//
// What InText understands as a title page key: Fountain's own keys in any capitalization (Title, TITLE, title), the common
// other names for them (Writer, Written by, Based on, Email ...), and small misspellings (Tittle, Auther, Contakt).

// The keys of a title page, in the usual order, as they're written when InText has to choose the spelling
export const KEYS=['Title','Subtitle','Credit','Author','Authors','Source','Draft date','Contact','Copyright','Notes'];
const CANON=new Map(KEYS.map(k=>[k.toLowerCase(),k]));
// Other names people (and other apps) use for the same things
const SYN={
  'writer':'Author','writers':'Author','author(s)':'Author','writer(s)':'Author','authored by':'Author',
  'written by':'Author','screenplay by':'Author','teleplay by':'Author','by':'Author',
  'based on':'Source','story by':'Source','adapted from':'Source','original story':'Source',
  'date':'Draft date','draft':'Draft date','draftdate':'Draft date','revision date':'Draft date','draft dt':'Draft date',
  'email':'Contact','e-mail':'Contact','phone':'Contact','tel':'Contact','telephone':'Contact','address':'Contact','agent':'Contact',
  'manager':'Contact','representation':'Contact','rep':'Contact','contact info':'Contact','contact information':'Contact','contacts':'Contact',
  '(c)':'Copyright','©':'Copyright','copyright ©':'Copyright','note':'Notes','wga':'Notes','wga registration':'Notes','registration':'Notes',
  'sub title':'Subtitle','sub-title':'Subtitle','tagline':'Subtitle'
};
// Keys whose value is a credit line ("Written by: Paul Moore"): the words become the Credit, the value the Author
const CREDIT_KEYS=new Set(['written by','screenplay by','teleplay by','by']);

// The distance between two short words (letters added, removed, changed or swapped), stopping early past `max`
function dist(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  const d=[];for(let i=0;i<=a.length;i++){d[i]=[i];for(let j=1;j<=b.length;j++)d[i][j]=i?0:j}
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
// Which title page key a written key means: {key, how} with how = 'same' (any capitalization), 'other' (another name for it)
// or 'typo' (a small misspelling); null if it isn't one
export function canonKey(raw){
  const k=String(raw).trim().replace(/\s+/g,' ').toLowerCase();
  if(CANON.has(k))return {key:CANON.get(k),how:'same'};
  if(SYN[k])return {key:SYN[k],how:'other',credit:CREDIT_KEYS.has(k)};
  if(k.length>=4&&/^[a-z ]+$/.test(k))for(const c of CANON.keys()){
    const max=c.length>=7?2:1;
    if(dist(k,c,max)<=max)return {key:CANON.get(c),how:'typo'};
  }
  return null;
}

// "Key: value" (key at most 3 spaces in, as Fountain's continuation lines are indented further): {key, value, indent} or null.
// Keys may carry the odd punctuation people use (Author(s), E-mail, ©).
const KEY_LINE=/^([ \t]{0,3})([A-Za-z©(][A-Za-z0-9 ()'\/.©&#-]{0,30}?)\s*:\s*(.*)$/;   // (digits and #: "WGA Reg #2:")
export function keyLine(line){
  const m=KEY_LINE.exec(line);if(!m||/^\s*(INT|EXT|EST|I\/E)\b/i.test(line))return null;
  return {key:m[2].trim(),value:m[3].trim(),indent:m[1].length};
}
// A key line whose key is a title page key (Title, TITLE, Writer, Tittle ...)
// (Every key line has a colon: a line without one is answered at once. The parser asks this of every line on every keystroke,
// so skipping the pattern there makes typing in a long screenplay noticeably lighter on a phone, with the same answers.)
export function knownKeyLine(line){if(line.indexOf(':')<0)return null;const k=keyLine(line);if(!k)return null;const c=canonKey(k.key);return c?Object.assign(k,{canon:c}):null}

// Lines that are clearly screenplay, not title page: a scene heading, a transition, a forced element, a section, a page break
const SCRIPTY=/^\s*((INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]|\.[^.]|FADE (IN|OUT)|[A-Z ]+TO:\s*$|>|!|@|~|=|#|\[\[|\/\*|===)/;
export const scriptLike=l=>SCRIPTY.test(l);
const isCreditPhrase=l=>/^(written|screenplay|teleplay|story|created|adapted)(\s+and\s+\w+)?\s+by$|^by$/i.test(l.trim());
const looksContact=l=>/@|\+?\d[\d ().-]{6,}\d|\b(street|st\.|avenue|ave\.|road|rd\.|suite|p\.?o\.? box)\b/i.test(l);
// A line that's only a date (December 13, 2026 · 12/13/2026 · 2026-12-13): a Draft date
const looksDate=l=>/^((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})$/i.test(l.trim());

// A title page's fields under Fountain's own names, lower case, for showing and printing: {title, credit, author, contact …}.
// Another name or a small misspelling counts as what it means ("Writer" as author, "E-mail" and "Phone" join the contact),
// so the header, the PDF and the Final Draft export show them before (or without) the repair panel's rewrite. "Written by:
// Paul Moore" is a credit with its author. Fields under Fountain's own names come first; other keys are kept as written.
export function canonMeta(meta){
  const o={},keys=Object.keys(meta||{});
  for(const k of keys){const c=canonKey(k);if(c&&c.how==='same')o[c.key.toLowerCase()]=meta[k]}
  for(const k of keys){
    const c=canonKey(k),v=meta[k];
    if(!c){const l=k.toLowerCase();if(!(l in o))o[l]=v;continue}
    if(c.how==='same')continue;
    if(c.credit){if(o.credit==null)o.credit=k;if(o.author==null)o.author=v;continue}
    const t=c.key.toLowerCase();
    o[t]=o[t]==null||o[t]===''?v:(v?o[t]+'\n'+v:o[t]);
  }
  return o;
}

// ---- the title page at the top of the file ----
// Reads the title page as the writer meant it, and says what was wrong with it as written. Returns null when the file has no
// title page at the top, or nothing to fix; otherwise {raw, fixed, notes, text}: the title page as it is, as it would be, the
// fixes in plain words, and the whole file with the fix.
// Is the top of a screenplay a title page? The one rule for it, used where it's hidden from the Writing Desk (meta.js
// splitMeta), by the parser (what's styled and printed as title page) and by the repair panel, so they never disagree.
// The first line is a "Key: value" line and not screenplay, and before the first blank line (or the first line that's plainly
// screenplay, a scene heading or transition) there's a real title page key: Title, Author, Credit …, by any of their usual
// names or slightly misspelled. So "FADE IN:", "SUPER: LOS ANGELES, 1947" or "MAYA: Hello." on top are the script's first line.
// lines: the screenplay's lines. Answers how many lines the title page has (0: none).
export function titleTop(lines){
  const first=lines[0]||'';
  if(!/^\S/.test(first)||!keyLine(first)||scriptLike(first))return 0;
  let end=0;
  while(end<lines.length&&lines[end].trim()!==''&&!(end>0&&scriptLike(lines[end])))end++;
  const block=lines.slice(0,end);
  if(block.some(l=>{const k=knownKeyLine(l);return k&&k.indent<3}))return end;
  return customTop(block,lines[end])?end:0;
}
// A title page of custom fields only ("Episode: 3", "Production: Night Owl"), which Fountain allows. Read as one only when
// it can't be script: two or more "Key: value" lines with nothing else but indented continuation lines, each key written
// in ordinary case (so "MAYA: Hello." and "SUPER: 1947" stay script), and a blank line after it, not a scene heading.
function customTop(block,after){
  if(after===undefined||after.trim()!=='')return false;
  let keys=0;
  for(const l of block){
    const k=/^\S/.test(l)?keyLine(l):null;
    if(k){if(!/[a-z]/.test(k.key))return false;keys++}
    else if(!/^(?: {3,}|\t)\S/.test(l))return false;
  }
  return keys>=2;
}

export function repairTop(text){
  const all=String(text).replace(/^﻿/,'').replace(/\r\n?/g,'\n').split('\n');
  // no title page at the top (by the rule above; a first line indented by mistake still counts, as that's one of the repairs)
  if(!all.length||!titleTop([all[0].replace(/^\s+/,'')].concat(all.slice(1))))return null;
  const notes=[],entries=[];let cur=null,i=0,end=0,blankInside=false;
  const add=(key,first,raw)=>{cur={key,lines:first?[first]:[],raw};entries.push(cur);return cur};
  if(/^\s+/.test(all[0])){notes.push('The first line starts with spaces, so other apps don’t see a title page. The spaces are taken out.')}
  for(;i<all.length;i++){
    const line=i===0?all[0].replace(/^\s+/,''):all[i];
    if(line.trim()===''){
      // a blank line ends the title page, unless more title page keys follow straight after it
      let k=i;while(k<all.length&&all[k].trim()==='')k++;
      if(k<all.length&&knownKeyLine(all[k])&&!scriptLike(all[k])){blankInside=true;continue}
      break;
    }
    if(scriptLike(line)&&entries.length){notes.push('The script starts right after the title page, with no blank line between them (at “'+line.trim().slice(0,40)+'”). A blank line is added, so it’s read as script.');break}
    const k=keyLine(line);
    if(k&&k.indent<3){
      const c=canonKey(k.key);
      if(c&&c.how==='typo')notes.push('“'+k.key+':” looks like '+c.key+'.');
      if(c&&c.how==='other'&&!c.credit&&c.key!==k.key)notes.push('“'+k.key+':” is read as '+c.key+'.');
      if(c&&c.credit){                                                    // "Written by: Paul Moore"
        notes.push('“'+k.key+': '+k.value+'” becomes the Credit (“'+k.key+'”) and the Author (“'+k.value+'”).');
        add('Credit',k.key);add('Author',k.value,k.key);continue;
      }
      add(c?(c.how==='same'?k.key:c.key):k.key,k.value,k.key);continue;
    }
    // a line under a key
    const t=line.trim();
    if(cur&&/^title$/i.test(cur.key)&&isCreditPhrase(t)){
      notes.push('“'+t+'” was read as part of the title. It becomes the Credit, and the name under it the Author.');
      add('Credit',t);add('Author','');continue;
    }
    if(cur&&!/^contact$/i.test(cur.key)&&looksContact(t)&&cur.lines.length){
      notes.push('“'+t+'” looks like contact details, under '+cur.key+'. It goes under Contact.');
      const c=entries.find(e=>/^contact$/i.test(e.key))||add('Contact','');c.lines.push(t);continue;
    }
    if(cur&&!/^draft date$/i.test(cur.key)&&looksDate(t)&&cur.lines.length){
      notes.push('“'+t+'” looks like the draft date, under '+cur.key+'. It becomes the Draft date.');
      const d=entries.find(e=>/^draft date$/i.test(e.key))||add('Draft date','');d.lines.push(t);continue;
    }
    if(cur)cur.lines.push(t);
  }
  end=i;
  if(blankInside)notes.push('Blank lines split the title page, so the keys after them were read as script. They’re joined back together.');
  // the same key twice (in any capitalization): one key with every value
  const merged=[];
  for(const e of entries){
    const same=merged.find(m=>m.key.toLowerCase()===e.key.toLowerCase());
    if(same){same.lines.push(...e.lines);if(e.lines.some(Boolean))notes.push('Two '+same.key+' lines are combined into one.')}
    else merged.push({key:e.key,lines:e.lines.slice()});
  }
  const uniq=[...new Set(notes)];
  if(!uniq.length)return null;
  const fixedLines=[];
  for(const e of merged){
    const v=[...new Set(e.lines.map(l=>l.trim()).filter(Boolean))];if(!v.length)continue;     // a line written twice, once
    if(v.length===1)fixedLines.push(e.key+': '+v[0]);else fixedLines.push(e.key+':',...v.map(l=>'    '+l));
  }
  const raw=all.slice(0,end).join('\n').replace(/\n+$/,''),fixed=fixedLines.join('\n');
  let rest=all.slice(end);while(rest.length&&rest[0].trim()==='')rest.shift();
  return {raw,fixed,notes:uniq,text:fixed+'\n\n'+rest.join('\n')};
}

// ---- title pages further down ----
// A title page block in the script: a run of lines with at least two title page keys, none more than two lines from the next
// (indented lines under a key belong to it). Returns its last line's index, or -1 if line i doesn't start one.
export function blockEnd(lines,i){
  if(!knownKeyLine(lines[i]||''))return -1;
  let keys=1,last=i,k=i+1;
  for(;k<lines.length;k++){
    const l=lines[k];
    if(l.trim()==='')continue;
    if(k-last>2)break;                                   // more than two lines from the last key
    if(knownKeyLine(l)){keys++;last=k;continue}
    if(/^(\s{2,}|\t)\S/.test(l)&&k===last+1){last=k;continue}   // an indented line straight under a key
    break;
  }
  return keys>=2?last:-1;
}
// A lone "Title:" line: no other title page key within two lines of it
export function loneTitle(lines,i){
  const k=knownKeyLine(lines[i]||'');if(!k||k.canon.key!=='Title')return false;
  for(let j=Math.max(0,i-2);j<=Math.min(lines.length-1,i+2);j++)if(j!==i&&knownKeyLine(lines[j]))return false;
  return true;
}
// A block's keys and values, as the PDF and FDX writers read a title page: {title, credit, author, ...} (lower case, Fountain's
// own key names, values over several lines joined by newlines)
export function blockMeta(lines){
  const m={};let key=null;
  for(const l of lines){
    if(!l.trim())continue;
    const k=knownKeyLine(l);
    if(k&&k.indent<3){
      key=k.canon.key.toLowerCase();if(key==='authors')key='author';
      if(k.canon.credit){m.credit=k.key;key='author'}
      m[key]=(m[key]?m[key]+'\n':'')+k.value;
    }else if(key)m[key]=(m[key]?m[key]+'\n':'')+l.trim();
  }
  for(const k of Object.keys(m))m[k]=m[k].replace(/^\n+/,'');
  return m;
}

// ---- text above a title page ----
// A few lines at the very top that aren't screenplay (a note to self, a pasted email header), then a title page. Returns
// {lines: how many lines come before the title page, from, to: the title page's lines} or null.
export function textAbove(text){
  const lines=String(text).replace(/\r\n?/g,'\n').split('\n');
  if(!lines.length||keyLine(lines[0]))return null;                     // a title page at the very top: nothing above it
  let seen=0;
  for(let i=0;i<lines.length&&i<60;i++){
    const l=lines[i];
    if(!l.trim())continue;
    const end=blockEnd(lines,i);
    if(end>=0)return seen?{lines:i,from:i,to:end}:null;
    if(scriptLike(l))return null;                                       // screenplay before it: it's a title page mid-script
    // a character cue (capitals, with a line straight under it) is screenplay too
    if(l.trim()===l.trim().toUpperCase()&&/[A-Z]/.test(l)&&(lines[i+1]||'').trim()&&l.trim().length<40)return null;
    if(++seen>25)return null;
  }
  return null;
}

// ---------- Co-authors ----------
// A screenplay written together has one Author line naming everyone, joined by the same word: "Paul Moore & Jane Roe" or
// "Paul Moore and Jane Roe" (in WGA credits & means a writing team, "and" writers who worked separately). The title page
// panels show the first name in Author and the rest in Co-Authors, typed with commas. These turn one into the other.
// "Paul Moore & Jane Roe & Kit Marlowe" -> {main:'Paul Moore', co:['Jane Roe','Kit Marlowe'], join:'&'}; no co-author, join null.
// Fountain's other way, one name per line under "Authors:" ("Paul Moore\nJane Roe"), splits by line: join 'lines'.
const COMPANY=/\b(productions?|pictures|films?|studios?|entertainment|media|company|co\.?|llc|inc\.?|ltd\.?|sons)$/i;
export function splitAuthors(line){
  const s=String(line||'').trim();
  if(s.includes('\n')&&!/\s(&|and)\s/i.test(s)){const n=s.split(/\n/).map(x=>x.trim()).filter(Boolean);return {main:n[0]||'',co:n.slice(1),join:n.length>1?'lines':null}}
  const parts=s.split(/\s+(&|and)\s+/i);
  // A company is one name, not two people: "Tom and Jerry Productions", "Smith & Sons". A part ending in a company word is put
  // back together with the one before it (with the & or "and" it had) when that one is a single word, as in those names; a
  // person's full name before it ("Paul Moore & Studio Ghibli Inc.") stays a name of its own
  for(let k=parts.length-1;k>=2;k-=2)if(COMPANY.test(parts[k].trim())&&!/\s/.test(parts[k-2].trim()))parts.splice(k-2,3,parts[k-2]+' '+parts[k-1]+' '+parts[k]);
  const names=parts.filter((x,i)=>i%2===0).map(s=>s.trim()).filter(Boolean);
  return {main:names[0]||'',co:names.slice(1),join:parts.length>1?(parts[1]==='&'?'&':'and'):null};
}
// The Author line as a list for the title page panel and New Screenplay, one line per name: [{name, join}], where join is the
// word before that name ('&' or "and"; none for the first). lines: true for an Authors: block of one name per line, written
// back that way. remembered: {line, names} that InText saved for this screenplay (its .binder styles file); while the file's
// Author line is still exactly the line it saved, its names are used as they were typed, so a name with "and" or & in it
// ("Tom and Jerry Productions") stays one name even where the company-word rule above can't tell.
export function splitAuthorList(line,remembered){
  const s=String(line||'').trim();
  if(remembered&&remembered.line===line&&Array.isArray(remembered.names)&&remembered.names.length){
    const names=remembered.names.filter(n=>n&&typeof n.name==='string').map((n,i)=>({name:n.name,join:i?(n.join==='and'?'and':'&'):null}));
    if(names.length&&joinAuthorList(names)===s)return {names,lines:false};
  }
  if(s.includes('\n')&&!/\s(&|and)\s/i.test(s))return {names:s.split(/\n/).map(x=>x.trim()).filter(Boolean).map(n=>({name:n,join:null})),lines:true};
  const parts=s.split(/\s+(&|and)\s+/i);
  for(let k=parts.length-1;k>=2;k-=2)if(COMPANY.test(parts[k].trim())&&!/\s/.test(parts[k-2].trim()))parts.splice(k-2,3,parts[k-2]+' '+parts[k-1]+' '+parts[k]);
  const names=[];
  for(let i=0;i<parts.length;i+=2){const n=parts[i].trim();if(n)names.push({name:n,join:names.length?(/^and$/i.test(parts[i-1])?'and':'&'):null})}
  return {names,lines:false};
}
// The list back into one Author line: "Paul Moore & Jane Roe and Kit Marlowe" (each name after the word chosen on its line),
// or one name per line for lines. Empty names are left out.
export function joinAuthorList(names,lines){
  const n=(names||[]).map(x=>({name:String(x.name||'').trim(),join:x.join})).filter(x=>x.name);
  if(lines)return n.map(x=>x.name).join('\n');
  return n.map((x,i)=>i?' '+(x.join==='and'?'and':'&')+' '+x.name:x.name).join('');
}
// Whether the list has to be remembered to read back the same: a name with & or "and" in it that the line would split apart
export const authorsNeedMemory=names=>{const line=joinAuthorList(names);return JSON.stringify(splitAuthorList(line).names.map(x=>x.name))!==JSON.stringify((names||[]).map(x=>String(x.name||'').trim()).filter(Boolean))};
// ('Paul Moore', 'Jane Roe, Kit Marlowe', '&') -> "Paul Moore & Jane Roe & Kit Marlowe"; join 'lines': one name per line
export function joinAuthors(main,coText,join){
  const co=String(coText||'').split(/\s*[,;]\s*/).map(s=>s.trim()).filter(Boolean);
  const n=[String(main||'').trim()].concat(co).filter(Boolean);
  return join==='lines'?n.join('\n'):n.join(' '+(join==='and'?'and':'&')+' ');
}
// An author line as the header shows it: names on lines of their own (Authors:) joined with & ("Paul Moore & Jane Roe")
export function authorsShown(line){
  const s=splitAuthors(line);return s.join==='lines'?[s.main].concat(s.co).join(' & '):String(line||'').replace(/\s*\n\s*/g,' ').trim();
}
