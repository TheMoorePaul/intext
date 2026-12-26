// Screenplay PDF writer.
//
// Why a hand-written writer: screenplay layout is defined by exact distances from the page edge, and Courier is one of the
// 14 standard PDF fonts, so nothing has to be embedded. The file stays tiny and the output is fully deterministic. (Custom fonts
// from InText's Change font are the exception: those are embedded, see text() and pdffont.js.)
//
// Why everything below is in "columns" and "lines": Courier 12 pt is a 10-characters-per-inch face (7.2 pt per character)
// set at 6 lines per inch (12 pt per line). The industry standard is defined on that grid, so we think in columns/lines
// and only convert to points when drawing.

import {rich,scan,U} from './emphasis.js';
import {episodeLines} from './episode.js';

const W=612,H=792;        // US Letter. Hollywood standard is Letter, so A4 is deliberately not offered.
const CW=7.2,LH=12;       // character width and line height, in points
const X0=108;             // left margin 1.5 in (wider than the right one to leave room for binding holes)
const COLS=60;            // 60 columns = 6.0 in: text spans 1.5 in to 7.5 in, which leaves the 1.0 in right margin
const TOP=72;             // top margin 1.0 in
const LINES=54;           // 54 lines * 12 pt = 9.0 in, so the bottom margin is exactly 1.0 in as well
const HEADER_Y=H-36-9;    // page numbers live in the header: line top 0.5 in from the page edge, baseline ~9 pt below it

// Left indent of each element, in columns from the left margin. Each equals the standard distance from the page edge
// minus the 1.5 in margin: character cue 3.7 in, parenthetical 3.1 in, dialogue 2.5 in, (MORE) 4.1 in.
const IND={char:22,par:16,dia:10,more:26};
// Widths in columns. Dialogue ends at 6.0 in and parentheticals at 5.5 in, as in the standard.
const WID={action:60,char:38,par:24,dia:35};
// Dual dialogue: two 28-column columns with a 2-column gutter; names and parentheticals keep a fixed indent inside the
// column so each name sits over its own dialogue regardless of how long the speech is.
const DUAL={w:28,x:[1,31],char:8,par:4};

// WinAnsi (code page 1252) is the single-byte encoding the standard fonts understand. Typographic quotes and dashes
// live at 0x80-0x9F there, so they need an explicit map instead of their Unicode values.
const SPECIAL={'’':0x92,'‘':0x91,'“':0x93,'”':0x94,'–':0x96,'—':0x97,'…':0x85,'•':0x95},SP=new Set(Object.values(SPECIAL));

// Text -> PDF string body. Anything the font can't show becomes '?' rather than corrupting the file, and ( ) \ are
// escaped because they are PDF string syntax.
function enc(s){
  let o='';
  for(const ch of s){
    let c=SPECIAL[ch]??ch.codePointAt(0);
    if(c<32)c=32;else if(c>255||(c>126&&c<160&&!SP.has(c)))c=63;
    const x=String.fromCharCode(c);o+=(x==='('||x===')'||x==='\\')?'\\'+x:x;
  }
  return o;
}

// Remove Fountain syntax that must not be printed (boneyard, [[notes]], the lyric marker), then turn emphasis markers into styles.
// The result is a "rich" line: {t:text, s:[style bits per character]} (bits from emphasis.js: 1 bold, 2 italic, 4 underline).
const strip=t=>t.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\[\[.*?\]\]/g,'').replace(/^~/,'');
const R=(t,st=0)=>({t,s:new Array(t.length).fill(st)});                         // plain text in one style
const cut=(r,a,b)=>({t:r.t.slice(a,b),s:r.s.slice(a,b)});
const trimR=r=>{const a=r.t.length-r.t.replace(/^\s+/,'').length,b=r.t.replace(/\s+$/,'').length;return cut(r,a,Math.max(a,b))};
const rclean=t=>trimR(rich(strip(t)));
// The same, with text colors (Print Text Colors): ranges of the source text {a, b, c} (c: 1-8, the color's number) become the
// color bits of each printed character (bits 3 and up: 1, 2 and 4 are bold, italic and underline). Each step of rclean is done
// keeping track of which source character every printed one came from, so the color follows the text through it.
const CB=3;
function rcleanC(t,ranges){
  if(!ranges||!ranges.length)return rclean(t);
  const col=new Array(t.length).fill(0);
  for(const r of ranges)for(let k=Math.max(0,r.a);k<Math.min(t.length,r.b);k++)col[k]=r.c;
  // strip, as above: boneyard and [[notes]] out, and a leading ~
  const keep=new Array(t.length).fill(true);
  for(const re of [/\/\*[\s\S]*?\*\//g,/\[\[.*?\]\]/g]){re.lastIndex=0;let m;while((m=re.exec(t)))for(let k=m.index;k<m.index+m[0].length;k++)keep[k]=false}
  if(t[0]==='~')keep[0]=false;
  let s2='';const src=[];for(let k=0;k<t.length;k++)if(keep[k]){s2+=t[k];src.push(k)}
  // rich, as emphasis.js does it, with the color carried along
  const {st,mark,esc}=scan(s2);let out='';const s=[];
  for(let k=0;k<s2.length;k++){if(mark[k]||esc[k])continue;out+=s2[k];s.push((st[k]||0)|(col[src[k]]<<CB))}
  return trimR({t:out,s});
}
const clean=t=>rclean(t).t;                                                      // printable text without any styling
// Upper case keeps the styles lined up as long as no character changes length (ß -> SS); in that rare case it is left as typed.
const upR=r=>{const u=r.t.toUpperCase();return u.length===r.t.length?{t:u,s:r.s}:r};
const catR=(...rs)=>({t:rs.map(r=>r.t).join(''),s:[].concat(...rs.map(r=>r.s))});

// Greedy word wrap to a column width. Words longer than the width are split, because a monospaced line must never run
// past the right margin.
function wrap(t,w){
  const out=[];let cur='';
  for(let word of t.split(/\s+/).filter(Boolean)){
    while(word.length>w){if(cur){out.push(cur);cur=''}out.push(word.slice(0,w));word=word.slice(w)}
    if(!cur)cur=word;else if(cur.length+1+word.length<=w)cur+=' '+word;else{out.push(cur);cur=word}
  }
  if(cur)out.push(cur);
  return out.length?out:[''];
}

// Word-wrap a rich line. wrap() only drops whitespace and breaks between (or inside over-long) words, so walking both strings in
// step matches every printed character back to its style. A space keeps the style both its neighbours share, so an underline runs
// across the gap between two underlined words but never past the end of the emphasis.
function wrapR(r,w){
  let p=0;
  return wrap(r.t,w).map(l=>{
    const s=[];
    for(const ch of l){
      if(/\s/.test(ch)){s.push(null);continue}
      while(p<r.t.length&&/\s/.test(r.t[p]))p++;
      s.push(r.s[p++]||0);
    }
    // (a space keeps the emphasis both neighbours share, and a color only if both have the same one: the color is a number, not bits to AND)
    for(let k=0;k<s.length;k++)if(s[k]===null){const a=s[k-1]||0,b=s.slice(k+1).find(x=>x!==null)||0;s[k]=(a&b&7)|((a>>3)===(b>>3)?a&~7:0)}
    return {t:l,s};
  });
}
// A printed line -> segments, one per run of the same style, each at its own column (Courier is monospaced, so column = position).
// extra is OR-ed into every style (lyrics are italic as a whole).
function segsOf(line,col,extra=0){
  if(typeof line==='string')line=R(line);
  const out=[];
  for(let k=0;k<line.t.length;k++){
    const st=(line.s[k]||0)|extra,last=out[out.length-1];
    if(last&&last.st===st)last.t+=line.t[k];else out.push({col:col+k,t:line.t[k],st});
  }
  return out.length?out:[{col,t:'',st:extra}];
}

const CONTD=/\(CONT'D\)\s*$/;
const contCue=c=>CONTD.test(c)?c:c+" (CONT'D)";   // never double up if the writer already typed it

// Parsed lines -> rows. A row is one printed line: {segs:[{col,t,it}]} (segments allow two dual-dialogue columns on one line),
// or a spacer {blank:true}, or a forced page break {brk:true}.
//   keep: glue this row to the next one so it can't be stranded at the bottom of a page
//   blk/bi/bn: marks the rows of one speech (block, index, count) so a speech can be split across pages correctly
export function layout(items,opts={}){
  const rows=[];
  // Spacing is "at least n blank lines before this row", so neighbouring elements never pile up extra blank lines.
  const gap=n=>{let k=0;while(k<rows.length&&rows[rows.length-1-k].blank)k++;if(rows.length)for(;k<n;k++)rows.push({blank:true,segs:[]})};
  // z: the line's text size (opts.sizes, from InText's Text size), 1 = the standard 12 pt. A bigger line is taller (h, in lines) and
  // its characters wider, so the segments after the first move along by z columns per character.
  // ff: the line's custom font (opts.fonts / opts.fontData, from InText's Change font), set per line below; null = Courier.
  let ff=null;
  const put=(lines,col,keep,it,z=1)=>lines.map((l,i)=>{
    const segs=segsOf(l,col,it?2:0);
    if(z!==1)segs.forEach(g=>{g.col=col+(g.col-col)*z;g.z=z});
    if(ff)segs.forEach(g=>{g.ff=ff});
    const r={segs,keep:!!keep&&i===lines.length-1};if(z!==1)r.h=z;rows.push(r);return r;
  });
  const lineFonts=opts.fonts||{},fontData=opts.fontData||{};
  const sizes=opts.sizes||{},W_=(w,z)=>z===1?w:Math.max(4,Math.floor(w/z));   // fewer characters fit on a line of bigger text

  let blk=null;                                    // the speech currently being laid out
  const body=(lines,col,keep,it,z)=>{const rs=put(lines,col,keep,it,z);if(blk)rs.forEach(r=>{r.blk=blk;blk.body.push(r)})};
  // keepAll on a group's first row = how many printed lines the group has. "Break lines across pages: off" uses it to move a
  // whole paragraph or speech to the next page instead of splitting it.
  const closeBlk=()=>{if(blk){blk.body.forEach((r,i)=>{r.bi=i;r.bn=blk.body.length});rows[blk.start].keepAll=rows.length-blk.start;blk=null}};
  const closeAct=()=>{if(actStart>=0){rows[actStart].keepAll=rows.length-actStart;actStart=-1}};   // an action paragraph spans several source lines

  let speaker=null,acted=false,sceneNo=0,actStart=-1;                    // for (CONT'D): who spoke last in this scene, and was there action since?
  for(let i=0;i<items.length;i++){
    const it=items[i],prev=items[i-1],ty=it.type;
    ff=fontData[lineFonts[i]]?lineFonts[i]:null;
    if(ty==='blank'){closeBlk();closeAct();continue}          // a blank line always ends a speech
    // A title page further down the script: a title page of its own, on its own page, with page breaks around it
    if(ty==='tp'){if(it.tpMeta){closeBlk();closeAct();rows.push({brk:true,segs:[]},{tpage:it.tpMeta,segs:[]},{brk:true,segs:[]})}continue}
    if(/^(meta|note|syn|sec|bone)$/.test(ty))continue;  // never printed
    if(!/^(par|dia|lyric)$/.test(ty))closeBlk();
    if(ty!=='action')closeAct();
    if(ty==='pb'){rows.push({brk:true,segs:[]});continue}

    if(it.g!=null){                                // dual dialogue: gather both blocks and print them side by side
      const cols=[[],[]];let j=i;
      while(j<items.length&&(items[j].g===it.g||(items[j].type==='blank'&&items[j+1]&&items[j+1].g===it.g))){if(items[j].g===it.g)cols[items[j].col].push(items[j]);j++}
      i=j-1;gap(1);
      const cl=cols.map((c,ci)=>{
        const r=[],x=DUAL.x[ci];
        c.forEach(m=>{
          const t=rclean(m.text);if(!t.t)return;
          if(m.type==='char')wrapR(upR(t),DUAL.w-DUAL.char).forEach(l=>r.push(segsOf(l,x+DUAL.char)));
          else if(m.type==='par')wrapR(/^\(/.test(t.t)?t:catR(R('('),t,R(')')),DUAL.w-DUAL.par).forEach(l=>r.push(segsOf(l,x+DUAL.par)));
          else wrapR(t,DUAL.w).forEach(l=>r.push(segsOf(l,x,m.type==='lyric'?2:0)));
        });
        return r;
      });
      // Zip the columns line by line; the first row is kept with the next so the names never print alone.
      const s0=rows.length;
      for(let k=0;k<Math.max(cl[0].length,cl[1].length);k++)rows.push({segs:[...(cl[0][k]||[]),...(cl[1][k]||[])],keep:k===0});
      if(rows.length>s0)rows[s0].keepAll=rows.length-s0;
      speaker=null;acted=false;                    // (CONT'D) logic doesn't apply across dual dialogue
      continue;
    }

    // A picture: centered on the page, as tall as its proportions make it (in whole lines, so the text grid below it stays aligned).
    // opts.images holds what main.js prepared: {name:{w,h (pixels),widthIn,...}}. No data means the file was missing: say so instead of dropping it silently.
    if(ty==='image'){
      const inf=(opts.images||{})[it.text];gap(1);
      if(!inf)put(wrap('[image '+it.text+' not found]',WID.action),0,false);
      else{
        let w=Math.min(inf.widthIn||4,6)*72,h=w*inf.h/inf.w;const max=(LINES-2)*LH;     // never taller than a page (less a line above and below)
        if(h>max){w=w*max/h;h=max}
        rows.push({segs:[],img:{name:it.text,w,h},h:Math.ceil(h/LH)});
      }
      speaker=null;acted=true;continue;
    }

    const r=rcleanC(it.text,(opts.colors||{})[i]),t=r.t;if(!t)continue;
    const z=+sizes[i]||1;
    if(ty==='scene'){
      gap(2);                                       // 2 blank lines before a slugline
      // A writer can fix a scene number with #12A# at the end of the heading; it is never printed as part of the heading itself.
      let num=String(++sceneNo);const m=t.match(/\s+#([^#\s]+)#\s*$/);
      if(m)num=m[1];
      const rs=put(wrapR(upR(m?cut(r,0,t.length-m[0].length):r),W_(WID.action,z)),0,true,false,z);
      rs[0].src=i;                                  // remembered so scene lengths can be measured on the printed pages
      // Scene numbers hang in both margins: right-aligned to end 2 columns before the text, and starting 1 column after it
      if(opts.sceneNums)rs[0].segs.push({col:-(num.length+2),t:num},{col:COLS+1,t:num});
      speaker=null;                                 // a new scene resets (CONT'D)
    }
    else if(ty==='char'){
      gap(1);
      let cue=t.toUpperCase();const base=cue.replace(CONTD,'').trim();let cueR=upR(r);
      // (CONT'D) on consecutive speech is a house-style choice, so it only happens when the option is on, and only
      // when the same character speaks again after action (not when two blocks simply follow each other).
      if(opts.contd&&acted&&speaker===base){const c=contCue(cue);if(c!==cue)cueR=catR(cueR,R(c.slice(cue.length)));cue=c}
      speaker=base;acted=false;
      const start=rows.length;
      put(wrapR(cueR,W_(WID.char,z)),IND.char,true,false,z);
      blk={cue,body:[],start};
    }
    else if(ty==='par')body(wrapR(/^\(/.test(t)?r:catR(R('('),r,R(')')),W_(WID.par,z)),IND.par,true,false,z);
    else if(ty==='dia')body(wrapR(r,W_(WID.dia,z)),IND.dia,false,false,z);
    else if(ty==='lyric'){if(!blk)gap(1);body(wrapR(r,W_(WID.dia,z)),IND.dia,false,true,z)}
    else if(ty==='tr'){gap(1);put([upR(r)],Math.max(0,COLS-t.length*z),false,false,z);speaker=null}   // flush right, ending at the right margin
    else if(ty==='center'){gap(1);wrapR(r,W_(WID.action,z)).forEach(l=>put([l],Math.max(0,(COLS-l.t.length*z)/2),false,false,z));acted=true}
    else{if(!prev||prev.type!=='action'){gap(1);actStart=rows.length}put(wrapR(r,W_(WID.action,z)),0,false,false,z);acted=true}   // action
  }
  closeBlk();closeAct();
  return rows;
}

// Rows -> pages of {r,ln} (ln = line number from the top margin).
// Rules: never end a page on a slugline, a cue or a parenthetical; never leave a single line of a speech alone at the
// top or bottom of a page (widow/orphan); and, when the option is on, mark a split speech with (MORE) and NAME (CONT'D).
export function paginate(rows,opts={}){
  const contd=!!opts.contd,breakOk=opts.split!==false,pages=[[]];let ln=0;
  const next=()=>{pages.push([]);ln=0};
  const place=r=>{pages[pages.length-1].push({r,ln});ln+=r.h||1};     // a picture row is several lines tall
  rows.forEach((r,i)=>{
    if(r.brk){if(ln)next();return}
    if(r.tpage){if(ln)next();pages[pages.length-1].push({r,ln:0});next();return}   // a title page fills its page
    if(r.blank){if(ln)ln++;return}                 // blank lines at the very top of a page are dropped, as word processors do
    if(ln&&ln+(r.img?0:(r.h||1))>LINES)next();     // the row has to fit (bigger text makes a row taller than one line)
    if(r.img&&ln&&ln+r.h>LINES)next();                // a picture that doesn't fit in what's left of the page moves to the next one
    // Break lines across pages = off: a paragraph or speech that doesn't fit in what's left of the page starts the next one
    // (unless it is longer than a whole page, which has to split anyway).
    if(!breakOk&&r.keepAll&&r.keepAll<=LINES&&ln+r.keepAll>LINES)next();

    if(r.keep){
      // Look ahead to the first row that isn't glued, and make sure the whole chain fits together on this page.
      let j=i;while(rows[j]&&(rows[j].keep||(rows[j].blank&&j>i)))j++;
      let u=Math.min(j-i+1,rows.length-i);
      const b=rows[j];
      if(b&&b.blk){                                // a speech needs at least two of its lines beside the cue
        const have=b.bi+1,extra=Math.max(0,Math.min(2,b.bn)-have);
        u+=extra;if(contd&&b.bn>have+extra)u++;     // plus a spare line for (MORE)
      }
      // With "break lines across pages" off, what follows the chain is a paragraph or speech that must stay whole, so the chain
      // has to fit together with ALL of it, otherwise a slugline would be left alone at the bottom of the page.
      if(!breakOk)for(let k=i;k<=j&&k<rows.length;k++)if(rows[k].keepAll){u=(k-i)+rows[k].keepAll;break}
      if(ln+u>LINES&&u<=LINES)next();
    }

    if(r.blk){                                     // a line of a speech: may need to break the speech here
      const room=LINES-ln,last=r.bi===r.bn-1,need=1+((contd&&!last)?1:0);
      let split=room<need;
      if(!split&&r.bi>=2&&r.bi===r.bn-2&&room<2)split=true;   // placing this would strand the final line alone on the next page
      if(split&&r.bi>=1){
        if(contd)place({segs:[{col:IND.more,t:'(MORE)'}]});     // directly under the dialogue, no blank line
        next();
        if(contd)place({segs:[{col:IND.char,t:contCue(r.blk.cue)}]});
      }
    }
    place(r);
  });
  const p=pages.filter(x=>x.length);
  return p.length?p:[[]];
}

// Title page: title centered about a third of the way down (line 16 = 3.7 in from the top edge), then "Written by" and
// the author; contact details bottom-left and the draft date bottom-right. It carries no page number.
function titleOps(m){
  const ops=[],at=(ln,col,l)=>segsOf(l,col).forEach(g=>ops.push(op(g,X0+g.col*CW,ln))),mid=(ln,l)=>at(ln,(COLS-l.t.length)>>1,l);
  // Every field may hold several lines (Fountain's indented form); each line is wrapped and printed on its own.
  const rows=(v,w,up)=>String(v||'').split('\n').filter(l=>l.trim()).flatMap(l=>wrapR(up?upR(rclean(l)):rclean(l),w));
  let ln=16;
  rows(m.title,COLS,true).forEach(l=>mid(ln++,l));
  if(m.subtitle){ln+=1;rows(m.subtitle,COLS).forEach(l=>mid(ln++,l))}                 // directly under the title, after one blank line
  const ep=episodeLines(m);                                    // a Series episode: "Pilot", then Episode 102 (episode.js)
  if(ep.length){ln+=1;ep.forEach(t=>rows(t,COLS).forEach(l=>mid(ln++,l)))}
  if(m.credit){ln+=2;rows(m.credit,COLS).forEach(l=>mid(ln++,l))}
  const au=m.author||m.authors;
  if(au){ln+=1;rows(au,COLS).forEach(l=>mid(ln++,l))}
  if(m.source){ln+=2;rows(m.source,COLS).forEach(l=>mid(ln++,l))}
  // Bottom corners, ending on the last line of the page: contact and copyright on the left, notes and the draft date on the right.
  const left=rows(m.contact,30).concat(m.copyright?[R('')].concat(rows(m.copyright,30)):[]);
  left.forEach((l,k)=>at(LINES-left.length+k,0,l));
  const right=rows(m.notes,30).concat(m['draft date']?(m.notes?[R('')]:[]).concat(rows(m['draft date'],30)):[]);
  right.forEach((l,k)=>at(LINES-right.length+k,COLS-l.t.length,l));
  return ops;
}
// Which of the four standard Courier faces a style uses: F1 regular, F2 italic (Oblique), F3 bold, F4 bold italic.
const FACE=['F1','F3','F2','F4'];
const op=(g,x,ln)=>({f:FACE[(g.st||0)&3],x,ln,t:g.t,u:!!((g.st||0)&U),z:g.z||1,ff:g.ff||null,c:(g.st||0)>>CB});

// Drawing instructions for every page ({f:font,x,ln|y,t}). The PDF writer and the on-screen preview both use this, so the preview is the layout.
export function renderPages(items,opts={}){
  const meta=items.meta||{},pageOps=[];
  if(meta.title||meta.author)pageOps.push(titleOps(meta));
  let n=0;                                           // script pages so far (title pages aren't numbered or counted)
  paginate(layout(items,opts),opts).forEach(p=>{
    if(!p.length)return;                             // (an empty page left after a title page at the very end)
    if(p.length===1&&p[0].r.tpage){pageOps.push(titleOps(p[0].r.tpage));return}
    const i=n++,ops=[];
    p.forEach(({r,ln})=>{
      if(r.img)ops.push({img:r.img,x:X0+(COLS*CW-r.img.w)/2,ln,w:r.img.w,h:r.img.h});         // centered between the margins
      else r.segs.forEach(g=>{const o=op(g,X0+g.col*CW,ln);if(o.c&&opts.colorRGB&&opts.colorRGB[o.c])o.rgb=opts.colorRGB[o.c];ops.push(o)});
    });
    // Script page 1 is unnumbered; later pages get "N." flush with the right margin (so the period ends at 7.5 in).
    if(i>0){const num=(i+1)+'.';ops.push({f:'F1',x:X0+COLS*CW-num.length*CW,y:HEADER_Y,t:num})}
    pageOps.push(ops);
  });
  return pageOps;
}

// Where an instruction lands on the page, in points from the top-left (for the HTML preview).
export const PAGE={W,H};

// Where every scene falls on the printed pages, and how long the script runs: for the Infodrawer's scene lengths (in eighths of a
// page, as shooting schedules count them) and running time (about a minute a page). Measured on the real pagination, with the
// same options as the PDF, so what the Infodrawer says is what prints.
// Returns {scenes:[{i: item index of the heading, at: printed line where it starts, eighths}], lines: printed lines in total,
// pages: total length in pages (fractional)}. Positions count every page as LINES lines.
export function sceneLengths(items,opts={}){
  // (a title page further down the script isn't part of any scene's length, or of the running time)
  const pages=paginate(layout(items,opts),opts).filter(p=>!(p.length===1&&p[0].r.tpage)),scenes=[];let end=0;
  pages.forEach((p,pi)=>p.forEach(({r,ln})=>{
    if(r.src!==undefined)scenes.push({i:r.src,at:pi*LINES+ln});
    end=Math.max(end,pi*LINES+ln+(r.h||1));
  }));
  const eighth=LINES/8;
  scenes.forEach((s,k)=>{
    const to=k+1<scenes.length?scenes[k+1].at:end;
    s.exact=(to-s.at)/eighth;                                    // unrounded, for totals: rounding each scene first adds up the errors
    s.eighths=Math.max(1,Math.round(s.exact));                   // the smallest scene still counts as 1/8
  });
  return {scenes,lines:end,pages:end/LINES};
}
// 11 eighths -> "1 3/8", 8 -> "1", 3 -> "3/8"
export function eighthsText(e){const p=Math.floor(e/8),r=e%8;return p&&r?p+' '+r+'/8':p?String(p):r+'/8'}

// Width, height and color components of a JPEG, read from its start-of-frame marker. Returns null when the bytes aren't a JPEG.
export function jpegInfo(b){
  if(!b||b.length<4||b[0]!==0xFF||b[1]!==0xD8)return null;
  let i=2;
  while(i+3<b.length){
    if(b[i]!==0xFF){i++;continue}
    const m=b[i+1];
    if(m===0xFF){i++;continue}                                       // padding
    if(m===0x01||(m>=0xD0&&m<=0xD9)){i+=2;continue}                  // markers without a length
    if(m>=0xC0&&m<=0xCF&&m!==0xC4&&m!==0xC8&&m!==0xCC)return {h:(b[i+5]<<8)|b[i+6],w:(b[i+7]<<8)|b[i+8],comp:b[i+9]};
    i+=2+((b[i+2]<<8)|b[i+3]);
  }
  return null;
}
// Where a PDF text operation sits on a page in screen pixels (the Export panel's preview draws the pages from the same ops)
export const opPos=o=>({x:o.x,top:o.y!==undefined?H-o.y-9:TOP+o.ln*LH,t:o.t,it:o.f==='F2'||o.f==='F4',b:o.f==='F3'||o.f==='F4',u:!!o.u,z:o.z||1,ff:o.ff||null,rgb:o.rgb||null});

// opts: contd (add (CONT'D), default off), sceneNums (print scene numbers), split (break lines across pages, default on),
// images (picture data from main.js: {name:{bytes,w,h,comp,widthIn}} with JPEG bytes).
// One text instruction. Underlined text gets a thin rule 1.5 pt under the baseline, as long as the characters (monospaced, so easy to measure).
// A custom font (o.ff) is drawn with its own PDF font (/C1, /C2 ...). Its letters are a different width than Courier's, and the
// layout is worked out in Courier columns, so the text is stretched or squeezed horizontally (Tz) to take exactly the room the
// Courier text would have: margins, indents and anything after it on the line stay where the screenplay format puts them.
const codeOf=ch=>{const c=ch.codePointAt(0);return SPECIAL[ch]||(c<256?c:63)};
function text(o,cf){
  const z=o.z||1,x=o.x,y=o.y??(H-TOP-o.ln*LH-9*z);             // a bigger line's baseline sits lower in its taller row
  const pt=(12*z).toFixed(2).replace(/\.?0+$/,''),c=o.ff&&cf&&cf[o.ff];
  // a colored run (Print Text Colors) sets the fill for its letters and the stroke for its underline, then goes back to black
  const rgb=o.rgb&&o.rgb.length===3?o.rgb.map(v=>Math.max(0,Math.min(1,+v||0)).toFixed(3)).join(' '):null;
  let s;
  if(c){
    let w=0;for(const ch of o.t){const k=codeOf(ch);w+=k>=32?c.font.widths[k-32]:0}
    const want=[...o.t].length*CW*z*1000/(12*z),tz=w?Math.max(50,Math.min(200,want/w*100)):100;
    s='BT /'+c.res+' '+pt+' Tf '+tz.toFixed(1)+' Tz '+x.toFixed(2)+' '+y.toFixed(2)+' Td ('+enc(o.t)+') Tj 100 Tz ET\n';
  }
  else s='BT /'+o.f+' '+pt+' Tf '+x.toFixed(2)+' '+y.toFixed(2)+' Td ('+enc(o.t)+') Tj ET\n';
  if(o.u&&o.t.trim())s+='0.6 w '+x.toFixed(2)+' '+(y-1.5).toFixed(2)+' m '+(x+[...o.t].length*CW*z).toFixed(2)+' '+(y-1.5).toFixed(2)+' l S\n';
  return rgb?rgb+' rg '+rgb+' RG\n'+s+'0 g 0 G\n':s;
}
// The PDF file itself, written by hand (see the top of this file): the pages from renderPages, any of the Binder's fonts the
// text uses (embedded, so it prints the same everywhere) and the pictures, each stored once however often it's used
// ---- Watermark ----
// Custom text repeated over every page at 50° (rising left to right), in Courier Bold, black at 10-15% opacity: light enough to
// read the script through, impossible to crop out. Tiled like bricks (every other row shifted half a tile) so no column of
// the page is left clear. watermarkTiles is shared by the PDF and the Export panel's preview, so both place it identically.
export const WM_ANGLE=50,WM_MIN=.10,WM_MAX=.15;
export const wmOpacity=o=>Math.min(WM_MAX,Math.max(WM_MIN,+o||.12));
export function watermarkTiles(text){
  const t=String(text||'').replace(/\s+/g,' ').trim();if(!t)return null;
  const diag=Math.hypot(W,H),a=WM_ANGLE*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  // 40 pt, smaller for long text so a copy still fits across the page (Courier: every character is 0.6 em wide)
  const size=Math.max(14,Math.min(40,diag*.7/(.6*t.length))),tw=.6*size*t.length;
  const stepU=tw+size*3,stepV=size*4,n=Math.ceil(diag/Math.min(stepU,stepV))+1,tiles=[];
  for(let v=-n;v<=n;v++)for(let u=-n;u<=n;u++){
    const along=u*stepU+(v&1?stepU/2:0)-tw/2,across=v*stepV;
    const x=W/2+along*c-across*s,y=H/2+along*s+across*c;      // where the text starts (its baseline, left end)
    const mx=x+tw/2*c,my=y+tw/2*s;                             // and its middle: kept if any of it can touch the page
    if(mx>-tw/2&&mx<W+tw/2&&my>-tw/2&&my<H+tw/2)tiles.push({x,y});
  }
  return {text:t,size,cos:c,sin:s,tiles};
}
// The watermark's drawing instructions for one page: on top of everything, through the /WM transparency setting
function watermarkStream(wm){
  if(!wm)return '';
  const f=v=>v.toFixed(2),body=enc(clean(wm.text));
  return 'q /WM gs 0 g BT /F3 '+f(wm.size)+' Tf\n'+wm.tiles.map(p=>f(wm.cos)+' '+f(wm.sin)+' '+f(-wm.sin)+' '+f(wm.cos)+' '+f(p.x)+' '+f(p.y)+' Tm ('+body+') Tj\n').join('')+'ET Q\n';
}

export function buildPdf(items,opts={}){
  const meta=items.meta||{},pageOps=renderPages(items,opts),imgs=opts.images||{};
  const wm=opts.watermark?watermarkTiles(opts.watermark.text):null;
  // Pictures used anywhere in the document, each embedded once and named /Im1, /Im2 ...
  const names=[];pageOps.forEach(ops=>ops.forEach(o=>{if(o.img&&!names.includes(o.img.name))names.push(o.img.name)}));
  const imName=n=>'Im'+(names.indexOf(n)+1);
  // One content stream per page. PDF's y axis starts at the bottom, so convert from "line from the top margin".
  // Custom fonts used anywhere, each embedded once as /C1, /C2 ... (opts.fontData holds what pdffont.js read from each file)
  const fams=[];pageOps.forEach(ops=>ops.forEach(o=>{if(o.ff&&(opts.fontData||{})[o.ff]&&!fams.includes(o.ff))fams.push(o.ff)}));
  const cf={};fams.forEach((f,k)=>{cf[f]={res:'C'+(k+1),font:opts.fontData[f]}});
  const streams=pageOps.map(ops=>ops.map(o=>o.img
    ?'q '+o.w.toFixed(2)+' 0 0 '+o.h.toFixed(2)+' '+o.x.toFixed(2)+' '+(H-TOP-o.ln*LH-o.h).toFixed(2)+' cm /'+imName(o.img.name)+' Do Q\n'     // draw the picture scaled into its box
    :text(o,cf)).join('')+watermarkStream(wm));

  // Assemble the file by hand. Object numbers: 1 catalog, 2 page tree, 3-6 the four Courier faces, then (page, content) pairs, then info, then pictures.
  const n=streams.length,objs=[],P=7,info=P+2*n,imgObj=k=>info+1+k;
  const xo=names.length?' /XObject << '+names.map((m,k)=>'/'+imName(m)+' '+imgObj(k)+' 0 R').join(' ')+' >>':'';
  // each custom font takes three objects after the pictures: the font, its descriptor and the embedded font file
  const fObj=k=>info+names.length+1+3*k,cfRes=fams.map((f,k)=>' /'+cf[f].res+' '+fObj(k)+' 0 R').join('');
  // the watermark's transparency (one object, after the fonts; every page refers to it)
  const gsObj=info+names.length+3*fams.length+1,gs=wm?' /ExtGState << /WM '+gsObj+' 0 R >>':'';
  objs[1]='<< /Type /Catalog /Pages 2 0 R >>';
  objs[2]='<< /Type /Pages /Count '+n+' /Kids ['+streams.map((_,i)=>(P+2*i)+' 0 R').join(' ')+'] >>';
  // The page font. Given Courier Prime (opts.baseFont: the four faces as pdffont.js reads them, F1-F4), it's embedded, so the PDF
  // looks like the editor; its descriptors and font files come after everything else (bf...). Otherwise the four standard
  // Courier faces, which every reader has and nothing is embedded for. Both are 600/1000 em wide per character, so the layout
  // is the same either way.
  const base=opts.baseFont&&['F1','F2','F3','F4'].every(k=>opts.baseFont[k]&&!opts.baseFont[k].cff)?opts.baseFont:null;
  const bf=info+names.length+3*fams.length+(wm?1:0)+1;
  if(base)['F1','F2','F3','F4'].forEach((k,i)=>{
    const d=base[k],o=bf+2*i;let bin='';
    for(let a=0;a<d.bytes.length;a+=8192)bin+=String.fromCharCode.apply(null,d.bytes.subarray(a,a+8192));
    objs[3+i]='<< /Type /Font /Subtype /TrueType /BaseFont /'+d.name+' /FirstChar 32 /LastChar 255 /Widths ['+d.widths.join(' ')+'] /Encoding /WinAnsiEncoding /FontDescriptor '+o+' 0 R >>';
    objs[o]='<< /Type /FontDescriptor /FontName /'+d.name+' /Flags '+(32|1|(d.italicAngle?64:0))+' /FontBBox ['+d.bbox.join(' ')+'] /ItalicAngle '+d.italicAngle+' /Ascent '+d.ascent+' /Descent '+d.descent+' /CapHeight '+d.capHeight+' /StemV '+(k==='F3'||k==='F4'?140:80)+' /FontFile2 '+(o+1)+' 0 R >>';
    objs[o+1]='<< /Length1 '+bin.length+' /Length '+bin.length+' >>\nstream\n'+bin+'\nendstream';
  });
  else ['Courier','Courier-Oblique','Courier-Bold','Courier-BoldOblique'].forEach((f,k)=>{objs[3+k]='<< /Type /Font /Subtype /Type1 /BaseFont /'+f+' /Encoding /WinAnsiEncoding >>'});
  streams.forEach((s,i)=>{
    objs[P+2*i]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R'+cfRes+' >>'+xo+gs+' >> /Contents '+(P+1+2*i)+' 0 R >>';
    objs[P+1+2*i]='<< /Length '+s.length+' >>\nstream\n'+s+'endstream';
  });
  objs[info]='<< /Title ('+enc(clean(meta.title||'Screenplay'))+') /Producer (InText) >>';
  // A JPEG goes into the file untouched (DCTDecode); the bytes are written as 0-255 characters like everything else here.
  names.forEach((m,k)=>{
    const im=imgs[m];let bin='';
    for(let a=0;a<im.bytes.length;a+=8192)bin+=String.fromCharCode.apply(null,im.bytes.subarray(a,a+8192));
    objs[imgObj(k)]='<< /Type /XObject /Subtype /Image /Width '+im.w+' /Height '+im.h+' /ColorSpace /'+(im.comp===1?'DeviceGray':'DeviceRGB')+' /BitsPerComponent 8 /Filter /DCTDecode /Length '+bin.length+' >>\nstream\n'+bin+'\nendstream';
  });
  // Custom fonts: a TrueType font is embedded as FontFile2; an OpenType font with PostScript (CFF) outlines as its CFF table,
  // FontFile3 /Type1C. Simple fonts in the same WinAnsi encoding as the rest of the file, with every printable character's width.
  const ver='1.4';
  fams.forEach((f,k)=>{
    const d=cf[f].font,o=fObj(k);let bin='';
    for(let a=0;a<d.bytes.length;a+=8192)bin+=String.fromCharCode.apply(null,d.bytes.subarray(a,a+8192));
    objs[o]='<< /Type /Font /Subtype /'+(d.cff?'Type1':'TrueType')+' /BaseFont /'+d.name+' /FirstChar 32 /LastChar 255 /Widths ['+d.widths.join(' ')+'] /Encoding /WinAnsiEncoding /FontDescriptor '+(o+1)+' 0 R >>';
    objs[o+1]='<< /Type /FontDescriptor /FontName /'+d.name+' /Flags 32 /FontBBox ['+d.bbox.join(' ')+'] /ItalicAngle '+d.italicAngle+' /Ascent '+d.ascent+' /Descent '+d.descent+' /CapHeight '+d.capHeight+' /StemV 80 /'+(d.cff?'FontFile3':'FontFile2')+' '+(o+2)+' 0 R >>';
    objs[o+2]='<< '+(d.cff?'/Subtype /Type1C ':'/Length1 '+bin.length+' ')+'/Length '+bin.length+' >>\nstream\n'+bin+'\nendstream';
  });
  // The cross-reference table lists each object's byte offset. Every character is <= 0xFF, so string length == byte length.
  if(wm){const a=wmOpacity(opts.watermark.opacity).toFixed(3);objs[gsObj]='<< /Type /ExtGState /ca '+a+' /CA '+a+' >>'}
  const last=info+names.length+3*fams.length+(wm?1:0)+(base?8:0);
  let out='%PDF-'+ver+'\n';const off=[];
  for(let k=1;k<=last;k++){off[k]=out.length;out+=k+' 0 obj\n'+objs[k]+'\nendobj\n'}
  const x=out.length;
  out+='xref\n0 '+(last+1)+'\n0000000000 65535 f \n'+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('');
  out+='trailer\n<< /Size '+(last+1)+' /Root 1 0 R /Info '+info+' 0 R >>\nstartxref\n'+x+'\n%%EOF\n';
  return Uint8Array.from(out,c=>c.charCodeAt(0));
}
