// Fountain emphasis: ***bold italic***, **bold**, *italic*, _underline_, and \* or \_ for a literal character.
// Shared by the editor (to style the text and hide the markers) and the PDF writer (to pick the bold / italic Courier and draw
// underlines), so what you see while writing is what prints.
//
// Style bits: 1 = bold, 2 = italic, 4 = underline.
export const B=1,I=2,U=4;

// Order matters: *** before ** before *, so "***x***" is bold italic rather than italic around bold markers. Emphasis must hug the
// text (no space just inside a marker), the same rule Markdown uses, so "5 * 3 * 2" stays arithmetic. Underscores only count at
// word edges, so a file_name_like_this is left alone.
const PASSES=[
// Group 1 is what must come before the opening marker (nothing, or a non-word character for _), group 2 the emphasised text.
// (A lookbehind would be neater for the _ rule, but older Safari / macOS web views can't parse one, and the whole app would fail.)
  [/()\*\*\*(?=\S)([^\n]*?\S)\*\*\*/g,B|I,3],
  [/()\*\*(?=\S)([^\n]*?\S)\*\*/g,B,2],
  [/()\*(?=\S)([^\n]*?\S)\*/g,I,1],
  [/(^|[^\w\uE000])_(?=\S)([^\n]*?\S)_(?![\w])/g,U,1],
];
const GONE='\uE000';      // stands in for a character that is already a marker (or escaped), so later passes can't reuse it

// Scan one line. Returns per-character styles, which characters are markers, and which are escape backslashes, all in the
// line's own coordinates (the editor needs those).
export function scan(text){
  const n=text.length,st=new Array(n).fill(0),mark=new Array(n).fill(false),esc=new Array(n).fill(false);
  let w=text.replace(/\\([*_\\])/g,(m,c,i)=>{esc[i]=true;return GONE+GONE});   // \* and \_ are literal and never markers
  for(const [re,bits,len] of PASSES){
    const hits=[];let m;re.lastIndex=0;
    while((m=re.exec(w))){
      const a=m.index+m[1].length,inner=a+len,end=inner+m[2].length;
      hits.push([a,inner,end]);
    }
    if(!hits.length)continue;
    const arr=w.split('');
    for(const [a,inner,end] of hits){
      for(let k=a;k<inner;k++){mark[k]=true;arr[k]=GONE}
      for(let k=end;k<end+len;k++){mark[k]=true;arr[k]=GONE}
      for(let k=inner;k<end;k++)st[k]|=bits;
    }
    w=arr.join('');
  }
  return {st,mark,esc};
}

// The printable text and the style of each of its characters: markers and escape backslashes removed.
// {t:'plain text', s:[bits per character]}
export function rich(text){
  const {st,mark,esc}=scan(text);let t='';const s=[];
  for(let k=0;k<text.length;k++){
    if(mark[k])continue;
    if(esc[k])continue;                                       // the backslash of \* goes, the * stays
    t+=text[k];s.push(st[k]);
  }
  return {t,s};
}
