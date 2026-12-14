// Standard Markdown, only what is needed to style notes while you type. Pure functions (no DOM) so they are easy to test.
//
// Why a small hand-written tokenizer instead of a library: the editor must keep the raw text exactly as typed (every # and *
// stays visible and editable), so we only need to know WHICH characters are syntax, not to produce HTML.

// Line level: one entry per source line, same length as the input. type is one of
//   h (heading, level in lvl, mark = length of the "## " prefix), hmark (the ==== or ---- under a Setext heading),
//   q (quote), li (list item), code (inside a fenced block, fences included), hr, p (paragraph text), blank
export function mdBlocks(lines){
  const out=[];let fence=null;
  for(let i=0;i<lines.length;i++){
    const t=lines[i],s=t.trim();
    if(fence){
      out.push({type:'code'});
      if(s.startsWith(fence)&&/^(`{3,}|~{3,})\s*$/.test(s))fence=null;
      continue;
    }
    let m=s.match(/^(`{3,}|~{3,})/);
    if(m&&t.match(/^ {0,3}\S/)){fence=m[1][0].repeat(3);out.push({type:'code'});continue}
    if(s===''){out.push({type:'blank'});continue}
    // Setext heading: a text line followed by === (level 1) or --- (level 2). The underline line is marked so it can be greyed.
    const nx=(lines[i+1]||'').trim();
    if(/^(?!\s*([-*+]|\d+[.)])\s)/.test(t)&&!/^(#{1,6}\s|>)/.test(s)&&/^(=+|-+)$/.test(nx)&&!/^([-*_=]\s*)+$/.test(s)&&!/^(`{3,}|~{3,})/.test(s)){
      out.push({type:'h',lvl:nx[0]==='='?1:2,mark:0,raw:s});
      out.push({type:'hmark'});i++;continue;
    }
    if(/^ {0,3}([-*_])( *\1){2,} *$/.test(t)){out.push({type:'hr'});continue}
    if((m=t.match(/^ {0,3}(#{1,6})(\s+|$)/))){out.push({type:'h',lvl:m[1].length,mark:m[0].length,raw:s.replace(/^#{1,6}\s*/,'').replace(/\s+#+\s*$/,'')});continue}
    if(/^ {0,3}>/.test(t)){out.push({type:'q'});continue}
    if(/^\s*([-*+]|\d{1,9}[.)])\s+/.test(t)){out.push({type:'li'});continue}
    out.push({type:'p'});
  }
  return out;
}

// Inline level: ranges of one line that are syntax or styled. Returns [{from,to,cls}] sorted, never overlapping.
// cls: m = a marker character (grey), b = bold text, i = italic text, c = code, a = link text, u = link address / bare URL,
// t = a #tag.
// Characters are claimed in order of precedence (code first, because nothing inside `code` is formatting), so nothing overlaps.
// A #tag: a # straight before a word (no space, which is what makes "# Heading" a heading instead), at the start of a line or
// after a space or an opening bracket. It needs a letter somewhere, so "#1" or "#2024" stay plain text. Tags are searchable: they
// are listed in the Outline tab, and Ctrl/Cmd+click on one finds it in the note.
export const TAG=/(^|[\s(\[])(#[\p{L}\p{N}_][\p{L}\p{N}_\-\/]*)/gu;
const hasLetter=t=>/\p{L}/u.test(t);
// Every tag in a note, with how often it's used: [{tag, n}], most used first (then alphabetical)
export function mdTags(lines,items){
  const count=new Map();
  lines.forEach((l,i)=>{
    const it=items&&items[i];if(it&&!/^(p|li|q)$/.test(it.type))return;     // not in headings, code or front matter
    TAG.lastIndex=0;let m;
    while((m=TAG.exec(l))){if(!hasLetter(m[2]))continue;const k=m[2].toLowerCase(),e=count.get(k);if(e)e.n++;else count.set(k,{tag:m[2],n:1})}
  });
  return [...count.values()].sort((a,b)=>b.n-a.n||a.tag.localeCompare(b.tag));
}
// The inline styling of one Markdown line, in order: `code` (nothing inside it is styled), links and pictures, <autolinks>,
// bold and italic, bare URLs, #tags. Each character can be claimed once, so overlapping marks can't nest wrongly.
export function mdInline(text){
  const taken=new Array(text.length).fill(false),out=[];
  const claim=(from,to,cls)=>{
    for(let k=from;k<to;k++)if(taken[k])return false;
    for(let k=from;k<to;k++)taken[k]=true;
    out.push({from,to,cls});return true;
  };
  let m;
  // `code`
  const code=/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g;
  while((m=code.exec(text))){
    const a=m.index,n=m[1].length;
    if(claim(a,a+m[0].length,'c')){out.push({from:a,to:a+n,cls:'m'},{from:a+m[0].length-n,to:a+m[0].length,cls:'m'})}
  }
  // ![alt](url "title") and [text](url "title"): the text is link text, the brackets and address are syntax. The address is
  // 'lu' (not 'u', a URL written out on its own): it's hidden with the brackets on lines not being edited (editor.js mdFormat).
  const link=/(!?)\[([^\]\n]*)\]\(([^)\n]*)\)/g;
  while((m=link.exec(text))){
    const a=m.index,bang=m[1].length,tx=a+bang+1,te=tx+m[2].length;
    if(!claim(a,a+m[0].length,'a'))continue;
    out.push({from:a,to:tx,cls:'m'},{from:te,to:te+2,cls:'m'},{from:te+2,to:a+m[0].length-1,cls:'lu'},{from:a+m[0].length-1,to:a+m[0].length,cls:'m'});
  }
  // <https://autolink>
  const auto=/<(https?:\/\/[^>\s]+)>/g;
  while((m=auto.exec(text))){const a=m.index;if(claim(a,a+m[0].length,'u'))out.push({from:a,to:a+1,cls:'m'},{from:a+m[0].length-1,to:a+m[0].length,cls:'m'})}
  // bold **x** or __x__, then italic *x* or _x_. Underscores inside a word (snake_case_name) are not emphasis.
  const emph=(re,cls,n)=>{
    while((m=re.exec(text))){
      const a=m.index+(m[1]?m[1].length:0),len=m[0].length-(m[1]?m[1].length:0);
      if(!claim(a,a+len,cls))continue;
      out.push({from:a,to:a+n,cls:'m'},{from:a+len-n,to:a+len,cls:'m'});
    }
  };
  emph(/()\*\*(?=\S)([^*]*?\S)\*\*/g,'b',2);
  emph(/(^|[^\w])__(?=\S)([^_]*?\S)__(?!\w)/g,'b',2);
  emph(/()\*(?=[^\s*])([^*]*?[^\s*])\*/g,'i',1);
  emph(/(^|[^\w])_(?=[^\s_])([^_]*?[^\s_])_(?!\w)/g,'i',1);
  // bare URLs
  const url=/\bhttps?:\/\/[^\s<>)]+/g;
  while((m=url.exec(text)))claim(m.index,m.index+m[0].length,'u');
  // #tags (see TAG)
  TAG.lastIndex=0;
  while((m=TAG.exec(text))){if(!hasLetter(m[2]))continue;const a=m.index+m[1].length;claim(a,a+m[2].length,'t')}
  // Markers were pushed on top of the range they belong to. Cut styled ranges around them so the result has no overlaps.
  return flatten(out);
}
// Marker pieces win over the style they sit inside, and later pieces win ties.
function flatten(ranges){
  const cuts=new Set();ranges.forEach(r=>{cuts.add(r.from);cuts.add(r.to)});
  const pts=[...cuts].sort((a,b)=>a-b),res=[];
  for(let k=0;k<pts.length-1;k++){
    const a=pts[k],b=pts[k+1];
    const here=ranges.filter(r=>r.from<=a&&r.to>=b);
    if(!here.length)continue;
    const cls=here.find(r=>r.cls==='m')?'m':here.sort((x,y)=>(x.to-x.from)-(y.to-y.from))[0].cls;
    const last=res[res.length-1];
    if(last&&last.to===a&&last.cls===cls)last.to=b;else res.push({from:a,to:b,cls});
  }
  return res;
}

// Stretches the spell checker must not touch: code, link addresses and bare URLs. [{from,to}]
export function mdSkip(text){
  return mdInline(text).filter(r=>r.cls==='c'||r.cls==='u').map(r=>({from:r.from,to:r.to}));
}
