// Character Cards and Scene Cards: a note (.md) for each character or each scene of a screenplay, made from the screenplay
// itself, in a Characters or Scenes folder of the Binder (main.js makes the files; this works out what goes in them).
// Plain functions on a parsed screenplay (parser.js), so they can be tested without the app around them.
import {COLORS} from './colors.js';

// A cue as a person's name: (V.O.), (CONT'D) and the dual-dialogue ^ dropped, so MAYA and MAYA (V.O.) are one character.
// The Characters tab (main.js analyze) uses this one too, so a card and the tab always agree on who's who.
export const cueName=t=>String(t).replace(/\^$/,'').replace(/\s*\(.*?\)/g,'').replace(/^@/,'').trim().toUpperCase();

// A scene heading's own number (#12A# at its end) if it has one, else its place in the screenplay, as the Scenes tab, the
// scene numbers in the margin and the PDF count them
const OWN_NUM=/\s+#([^#\s]+)#\s*$/;

// The scenes, in order: number, heading (without its #number#), who speaks in it, and its synopsis lines (= lines)
export function scenesOf(items){
  const out=[];let n=0,cur=null;
  items.forEach((it,i)=>{
    if(it.type==='scene'){
      n++;const m=it.text.match(OWN_NUM);
      cur={num:m?m[1]:String(n),heading:(m?it.text.slice(0,m.index):it.text).trim().toUpperCase(),chars:[],synopsis:[],i};
      out.push(cur);
    }else if(!cur)return;
    else if(it.type==='char'){const c=cueName(it.text);if(c&&!cur.chars.includes(c))cur.chars.push(c)}
    else if(it.type==='syn'){const s=it.text.replace(/^=\s*/,'').trim();if(s)cur.synopsis.push(s)}
  });
  return out;
}

// The characters who speak, most present first (as in the Characters tab): name, the scenes they speak in (scenes) and how
// many times (speeches, which picks the Lead), every scene they're in (appears: the ones whose action names them too), and
// the first of those. aliases: the screenplay's merged names (Characters tab › Merge), spelling → name kept.
export function charactersOf(items,aliases={}){
  const canon=n=>{let k=0;while(aliases[n]&&k++<20)n=aliases[n];return n};
  const by=new Map();let sn=null;const scenes=scenesOf(items),at=new Map(scenes.map(s=>[s.i,s]));
  items.forEach((it,i)=>{
    if(at.has(i))sn=at.get(i);
    if(it.type!=='char')return;
    const raw=cueName(it.text);if(!raw)return;
    const name=canon(raw);
    let c=by.get(name);if(!c){c={name,scenes:[],speeches:0,first:sn,alts:[],seen:new Set()};by.set(name,c)}
    c.speeches++;if(raw!==name&&!c.alts.includes(raw))c.alts.push(raw);
    if(sn&&!c.scenes.includes(sn.num))c.scenes.push(sn.num);
    if(!c.first&&sn)c.first=sn;
  });
  // Where else they appear: scenes whose action names them, written the way screenplays introduce people (MAYA) or the way
  // they're named afterwards (Maya). Being talked about in someone's dialogue doesn't count; being in the scene does.
  const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pats=[...by.values()].map(c=>{
    const forms=new Set();[c.name,...c.alts].forEach(n=>{forms.add(n);forms.add(titleCase(n))});
    return {c,re:new RegExp('(^|[^A-Za-z0-9])('+[...forms].map(esc).join('|')+')(?![A-Za-z0-9])')};
  });
  sn=null;const order=new Map(scenes.map((s,k)=>[s.num,k]));
  items.forEach((it,i)=>{
    if(at.has(i))sn=at.get(i);
    if(!sn||it.type!=='action')return;
    for(const p of pats)if(!p.c.seen.has(sn.num)&&p.re.test(it.text)){
      p.c.seen.add(sn.num);
      if(!p.c.first||order.get(sn.num)<order.get(p.c.first.num))p.c.first=sn;
    }
  });
  // appears: every scene they're in, in script order; talks: the ones they speak in
  for(const c of by.values()){for(const n of c.scenes)c.seen.add(n);c.appears=scenes.map(s=>s.num).filter(n=>c.seen.has(n));c.talks=new Set(c.scenes);delete c.seen}
  return [...by.values()].sort((a,b)=>b.scenes.length-a.scenes.length||b.speeches-a.speeches||(a.name<b.name?-1:1));
}
// "1ˢ, 2, 4Aˢ": the scenes a character is in, with a small S (U+02E2, so it reads the same in any app) where they speak
const SPEAKS='ˢ';
export const sceneMarks=c=>(c.appears||c.scenes).map(n=>n+(!c.talks||c.talks.has(n)?SPEAKS:'')).join(', ');

// Is this character's name a proper name (MAYA, DETECTIVE HARRIS), or a description (WAITRESS, OLD MAN, COP #2)?
// isCommon(word) says whether a word is an ordinary dictionary word in lower case (spell.js isCommonWord). A name is
// generic when it has a number in it, or when every word in it is an ordinary word. It's a guess (a character called ROSE
// looks generic), so the panel shows the result and lets the writer change it.
const GROUPS=/^(ALL|BOTH|EVERYONE|EVERYBODY|CROWD|GROUP|VOICES?|OTHERS|THEY|WE)$/;
// Words that describe a role rather than name a person, for when the spelling dictionary hasn't loaded (it's fetched on
// demand) and as a backstop to it. Any word here, or that the dictionary knows in lower case, counts as an ordinary word.
const ROLES=new Set(('the a an his her my our your their mr mrs ms miss man men woman women boy girl kid kids child children baby old young little big tall short fat thin '+
  'waiter waitress bartender barman cook chef cop cops officer policeman policewoman detective sergeant lieutenant captain '+
  'major general colonel private soldier guard guards security agent doctor nurse surgeon paramedic patient driver cabbie '+
  'pilot clerk cashier customer customers manager boss secretary assistant receptionist teacher student students priest '+
  'judge lawyer reporter anchor announcer host hostess stranger neighbor neighbour mother father mom dad mum brother sister '+
  'son daughter wife husband girlfriend boyfriend friend friends uncle aunt grandma grandpa grandmother grandfather '+
  'voice narrator crowd thug thugs gunman robber prisoner inmate passenger tourist vendor janitor maid butler mayor '+
  'president king queen prince princess sheriff deputy ranger farmer fisherman bouncer dealer man\'s').split(/\s+/));
// MAYA, DETECTIVE HARRIS: yes. WAITRESS, OLD MAN, COP #2, CROWD: no (see the note above GROUPS)
export function isProperName(name,isCommon){
  const n=String(name).trim();
  if(!n||/\d|#/.test(n)||GROUPS.test(n))return false;
  const words=n.split(/[\s\-–—\/]+/).map(w=>w.replace(/[^A-Za-z']/g,'').replace(/'S$/i,'')).filter(Boolean);
  if(!words.length)return false;
  return words.some(w=>!ROLES.has(w.toLowerCase())&&!isCommon(w));
}

// MAYA → Maya, DETECTIVE HARRIS → Detective Harris, O'BRIEN → O'Brien, MCKAY → McKay, JEAN-LUC → Jean-Luc
export function titleCase(name){
  return String(name).toLowerCase().replace(/(^|[\s\-\/(])([a-z])/g,(m,a,b)=>a+b.toUpperCase())
    .replace(/\b(O|D)'([a-z])/g,(m,a,b)=>a+"'"+b.toUpperCase()).replace(/\bMc([a-z])/g,(m,b)=>'Mc'+b.toUpperCase());
}

// The Lead: whoever speaks most (most speeches; the one in more scenes if that's a tie), as the Characters tab marks them
export function leadCharacter(list){
  let best=null;for(const c of list)if(c.speeches&&(!best||c.speeches>best.speeches||(c.speeches===best.speeches&&c.scenes.length>best.scenes.length)))best=c;
  return best;
}

// File names: the name as it reads, with the characters no system allows in a file name taken out
const safe=s=>String(s).replace(/[<>:"\/\\|?*\x00-\x1f]+/g,'').replace(/\s+/g,' ').trim();
export const characterFile=c=>(safe(titleCase(c.name))||'Unnamed')+'.md';
export const sceneFile=(s,title)=>(safe(title)||'Screenplay')+' Scene '+safe(s.num)+'.md';      // Night Shift Scene 12.md

// What a card says. Facts from the screenplay at the top (a list, so they stay on separate lines in any Markdown app), then empty sections to write in. The #character or #scene tag
// lets the Outline tab of any note list and find the cards.
// The questions on a Character Card. The first four are on every new card, and show with their answers on the board; the
// rest are added from the open card (More questions), for when the writer wants to dig deeper.
const CORE_QUESTIONS=['Who are they?','What do they want?','What’s keeping them from getting it?','What must they do to get what they want (or do they)?'];
export const MORE_QUESTIONS=['How do they see themselves?','How do they see the world?','How do they think the world sees them?','What do they like?',
  'What do they dislike?','Who is their best friend?','Who is their worst enemy?','What is their happy place?','What is their biggest fear?'];
// Headings compared loosely: the writer may retype a question with a straight apostrophe, other capitals or no question mark
const qKey=s=>String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[?\s]+$/,'').replace(/\s+/g,' ').trim();
// The card's sections: [{head, body}] for each "## " heading, body without the blank lines around it
function sections(md){
  const out=[];let cur=null;
  for(const l of String(md||'').split('\n')){
    if(/^##\s/.test(l)){cur={head:l.replace(/^##\s+/,'').trim(),lines:[]};out.push(cur);continue}
    if(cur&&!/^#[^\s#]/.test(l.trim()))cur.lines.push(l);       // not the #character tag at the end
  }
  return out.map(s=>({head:s.head,body:s.lines.join('\n').trim()}));
}
export const isCharacterCard=md=>/(^|\n)#character\s*$/m.test(String(md||''));
// The questions not on the card yet (MORE_QUESTIONS, in order)
export function missingQuestions(md){const have=new Set(sections(md).map(s=>qKey(s.head)));return MORE_QUESTIONS.filter(q=>!have.has(qKey(q)))}
// The card with the questions it doesn't have yet added after its last question, before Notes (or the tag, or at the end).
// Nothing the writer wrote is changed. Returns null when it has them all.
export function addQuestions(md){
  const miss=missingQuestions(md);if(!miss.length)return null;
  const lines=String(md).replace(/\n+$/,'').split('\n'),block=[];
  miss.forEach(q=>block.push('## '+q,'',''));
  let at=lines.findIndex(l=>/^##\s+notes\s*$/i.test(l));
  if(at<0)at=lines.findIndex(l=>/^#character\s*$/.test(l.trim()));
  if(at<0){if(lines[lines.length-1].trim())lines.push('');at=lines.length}
  lines.splice(at,0,...block);
  return lines.join('\n')+'\n';
}
// A new Character Card: the facts from the screenplay (cards made before are never rewritten, only their Role line follows
// the Characters tab), then the four questions and Notes. The #character tag at the end is how InText knows it's a card.
export function characterCard(c,{title,role='',lead=false}){
  const L=['# '+titleCase(c.name),'',
    '- **Screenplay:** '+title,
    ...(role||lead?['- **Role:** '+[lead?'Lead':'',role].filter(Boolean).join(', ')]:[]),
    c.first?'- **First appears:** SCN '+c.first.num+', '+c.first.heading:'- **First appears:** before the first scene',
    '- **Scenes:** '+((c.appears||c.scenes).length?sceneMarks(c)+'  ('+SPEAKS+' speaks)':'none yet')];
  if(c.alts.length)L.push('- **Also written as:** '+c.alts.join(', '));
  L.push('');CORE_QUESTIONS.forEach(q=>L.push('## '+q,'',''));
  L.push('## Notes','','','#character','');
  return L.join('\n');
}
// A new Scene Card: the heading, who speaks and the scene's synopsis lines (= lines in Fountain), then Notes
export function sceneCard(s,{title}){
  const L=['# '+title+' Scene '+s.num+': '+s.heading,'',
    '- **Screenplay:** '+title,
    '- **Scene:** '+s.num,
    '- **Characters:** '+(s.chars.length?s.chars.map(titleCase).join(', '):'nobody speaks'),
    '','## Synopsis',''];
  L.push(...(s.synopsis.length?s.synopsis:['']),'');
  L.push('## Notes','','','#scene','');
  return L.join('\n');
}

// The screenplay's title for card names and headings: the title page's Title (without its ** or _ marks, all on one line),
// or else the file name
export function screenplayTitle(meta,fileName){
  const t=String((meta&&meta.title)||'').replace(/\*+|_/g,'').replace(/\s+/g,' ').trim();
  return t||String(fileName||'Screenplay').replace(/\.(fountain|md|markdown|txt)$/i,'');
}

/* --- The list of cards: a note InText shows as a grid of cards ---------------------------------------------------------
   Create Character Cards / Create Scene Cards also keep a list note in the folder ("<Binder>-charcards.md", "<Title>-scncards
   Cards.md"): a heading, one Markdown link per card, and the #cards tag. Any Markdown app shows it as a list of links; InText
   sees the tag and shows the cards as a grid (main.js, the board). Reordering or removing lines changes the grid. */
const CARDS_TAG='#cards';
export const isCardList=text=>/^#cards[ \t]*$/m.test(String(text||''));
// Named after the Binder (Pilot-charcards.md) or the screenplay (Night Shift-scncards.md), so lists from different Binders
// can't be mistaken for each other once they're open, searched for or copied somewhere else.
export const characterListFile=binderName=>(safe(binderName)||'Binder')+'-charcards.md';
export const sceneListFile=title=>(safe(title)||'Screenplay')+'-scncards.md';
// Where the lists live: in the Binder's .binder folder, out of the Binder tab (the Characters and Scenes folders open them).
// Their links lead back to the cards from there (../../Characters/Maya.md), so they still work as plain Markdown elsewhere.
export const CARDS_DIR='.binder/cards';
export const CARD_FOLDERS={characters:'Characters',scenes:'Scenes'};
export const cardHref=file=>'../../'+file;                       // file: Characters/Maya.md, from the Binder's top
export const listKind=name=>/-charcards\.md$/i.test(name)?'characters':/-scncards\.md$/i.test(name)?'scenes':null;
// Lists made before they moved to .binder: in the cards' own folder, under the current name or the first one
// (Character Cards.md, <Title> Scene Cards.md). Returns the kind and the name it gets in .binder/cards.
export function legacyList(name,binderName){
  if(/-charcards\.md$/i.test(name))return {kind:'characters',to:name};
  if(/^Character Cards\.md$/i.test(name))return {kind:'characters',to:characterListFile(binderName)};
  if(/-scncards\.md$/i.test(name))return {kind:'scenes',to:name};
  const m=name.match(/^(.+) Scene Cards\.md$/i);if(m)return {kind:'scenes',to:sceneListFile(m[1])};
  return null;
}
// A list's links rewritten for its new place in .binder/cards: Maya.md (beside it, in Characters) -> ../../Characters/Maya.md.
// Web addresses, and links that already go up a level, stay as they are.
export function relinkList(text,folder){
  return String(text).replace(/\]\(\s*(?:<([^>]+)>|([^)\s]+))\s*\)/g,(m,a,b)=>{
    const h=a||b;if(/^[a-z]+:/i.test(h)||/^\.\.\//.test(h)||/^\//.test(h))return m;
    return '](<'+cardHref(folder+'/'+h)+'>)';
  });
}
// A link followed from a note in dir: "../../Characters/Maya.md" from ".binder/cards" is "Characters/Maya.md"
export function resolveRel(dir,href){
  const out=dir?dir.split('/'):[];
  for(const p of String(href).split('/')){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}
  return out.join('/');
}

// A card's background color in the grid, chosen by the writer (right-click a card › Card color). On purpose it is nothing but a
// color: not a role, tag or category, and nothing else reads it. It's kept on the card's own line of the list note, as an
// HTML comment after the link ("- [Maya](<...>) <!-- color: blue -->"): other Markdown apps don't show it, and it moves with
// the line when the list is reordered, and goes when the line is removed. The primary and secondary colors, grey and brown;
// style.css draws each as a pastel in the light theme and a dark shade in the dark one.
const COLOR_NOTE=/[ \t]*<!--\s*color:\s*([a-z]+)\s*-->/i;
const colorOn=line=>{const m=String(line).match(COLOR_NOTE),c=m&&m[1].toLowerCase();return COLORS.includes(c)?c:null};

// The links in a list note, in order: [label](<file.md>) or [label](file.md), with the color noted on their line (or null)
export function listLinks(text){
  const out=[],t=String(text||'');
  for(const m of t.matchAll(/\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^)\s]+))\s*\)/g)){
    let href=m[2]||m[3];try{href=decodeURI(href)}catch(e){}
    const end=t.indexOf('\n',m.index);
    if(/\.(md|markdown|txt)$/i.test(href)&&!/^[a-z]+:/i.test(href))out.push({label:m[1],href,color:colorOn(t.slice(m.index,end<0?t.length:end))});
  }
  return out;
}
// The list without the line that links to href (a card whose note is gone: main.js, the board). Only that line goes.
export function removeCardLine(text,href){
  const lines=String(text).split('\n'),at=lines.findIndex(l=>listLinks(l).some(x=>x.href===href));
  if(at<0)return text;
  lines.splice(at,1);return lines.join('\n');
}
// The list with the card that links to href given a color (one of COLORS), or none (null): only that line changes.
export function setCardColor(text,href,color){
  const c=COLORS.includes(color)?color:null,lines=String(text).split('\n');
  const at=lines.findIndex(l=>listLinks(l).some(x=>x.href===href));
  if(at<0)return text;
  lines[at]=lines[at].replace(new RegExp(COLOR_NOTE.source,'gi'),'')+(c?' <!-- color: '+c+' -->':'');
  return lines.join('\n');
}
// A card renamed (Characters/Maya.md -> Characters/Rosa.md): the list's link to it points at the new file, and its label
// follows if it was the old name. Every other line stays exactly as it was.
export function renameCardLink(text,oldFile,newFile,newLabel,oldLabel){
  return String(text).replace(/\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^)\s]+))\s*\)/g,(m,label,a,b)=>{
    let h=a||b;try{h=decodeURI(h)}catch(e){}
    if(resolveRel(CARDS_DIR,h)!==oldFile)return m;
    const lab=oldLabel&&label.trim().toLowerCase()===String(oldLabel).toLowerCase()?newLabel:label;
    return '['+String(lab).replace(/[\[\]]/g,'')+'](<'+cardHref(newFile)+'>)';
  });
}
const link=(label,file)=>'- ['+String(label).replace(/[\[\]]/g,'')+'](<'+file+'>)';
// A new list, or an existing one brought up to date: the cards (in the order given) that it doesn't list yet are added at the
// end; everything already in it, the writer's own lines and order included, stays as it is.
export function cardList(existing,{heading,cards}){
  if(existing&&isCardList(existing)){
    const have=new Set(listLinks(existing).map(l=>l.href)),add=cards.filter(c=>!have.has(c.file));
    if(!add.length)return existing;
    const lines=existing.replace(/\s+$/,'').split('\n'),tag=lines.findIndex(l=>/^#cards[ \t]*$/.test(l));
    let at=tag;while(at>0&&lines[at-1].trim()==='')at--;                 // just before the tag (and the blank line above it)
    lines.splice(at,0,...add.map(c=>link(c.label,c.file)));
    return lines.join('\n')+'\n';
  }
  return ['# '+heading,'','InText shows this note as a grid of cards. Each line is a card: reorder or remove lines to change the grid.','',
    ...cards.map(c=>link(c.label,c.file)),'',CARDS_TAG,''].join('\n');
}

// What a card shows in the grid: its title, its role (shown beside the name), its other facts (the "- **Name:** value" lines),
// and then a Character Card's four questions with their answers, or another card's first lines of writing (a synopsis...)
export function cardSummary(md){
  const lines=String(md||'').split('\n'),title=(lines.find(l=>/^#\s/.test(l))||'').replace(/^#\s+/,'').trim();
  const facts=[];let text='',inSec=false;
  for(const l of lines){
    const f=l.match(/^[-*]\s+\*\*(.+?):\*\*\s*(.*)$/);
    if(f&&!inSec){if(!/^(Screenplay|Role)$/i.test(f[1]))facts.push([f[1],f[2].replace(/\s*\(ˢ speaks\)$/,'').replace(/^Scene\s+(?=\S+,)/,/^First appears$/i.test(f[1])?'SCN ':'$&')]);continue}   // the role shows beside the name; the tile explains ˢ itself   // the role shows beside the name
    if(/^##\s/.test(l)){if(text)break;inSec=true;continue}
    if(inSec&&l.trim()&&!/^#\S/.test(l.trim())){text+=(text?' ':'')+l.trim();if(text.length>220)break}
  }
  // a scene card's title is "<Title> Scene 12: INT. DINER - NIGHT"; on its tile the heading is enough (Scene 12 is a fact below)
  const sc=title.match(/\sScene\s+[^:\s]+:\s+(.+)$/);
  const cut=(t,n)=>t.length>n?t.slice(0,n).replace(/\s+\S*$/,'')+'…':t;
  // a character card: its four questions and their answers (on one line each, shortened), and no other excerpt
  const secs=sections(md),qa=CORE_QUESTIONS.map(q=>{const s=secs.find(x=>qKey(x.head)===qKey(q));return s?[q,cut(s.body.replace(/\s+/g,' '),140)]:null}).filter(Boolean);
  const role=(cardFact(md,'Role')||'').split(',').map(s=>s.trim()).filter(Boolean);
  if(qa.length)return {title,role,facts:facts.slice(0,4),qa,text:''};
  return {title:sc?sc[1]:title,role,facts:facts.slice(0,4),text:cut(text,220)};
}
// A card's fact ("- **Role:** Lead, Main"), before its first section; null when it has none
export function cardFact(md,name){
  for(const l of String(md||'').split('\n')){
    if(/^##\s/.test(l))break;
    const f=l.match(/^[-*]\s+\*\*(.+?):\*\*\s*(.*)$/);if(f&&f[1].toLowerCase()===name.toLowerCase())return f[2].trim();
  }
  return null;
}
// The card with its Role line set to label ("Lead, Main"): changed in place, added under the Screenplay line, or taken out
// when the character has no role. Nothing else on the card changes.
export function setCardRole(md,label){
  const lines=String(md).split('\n'),end=lines.findIndex(l=>/^##\s/.test(l)),head=end<0?lines.length:end;
  const at=lines.slice(0,head).findIndex(l=>/^[-*]\s+\*\*Role:\*\*/i.test(l));
  if(at>=0){if(label)lines[at]='- **Role:** '+label;else lines.splice(at,1);return lines.join('\n')}
  if(!label)return md;
  const sp=lines.slice(0,head).findIndex(l=>/^[-*]\s+\*\*Screenplay:\*\*/i.test(l));
  if(sp<0)return md;                                        // not one of InText's cards: left alone
  lines.splice(sp+1,0,'- **Role:** '+label);
  return lines.join('\n');
}
