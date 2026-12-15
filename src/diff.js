// Comparing two versions of a screenplay or note (Compare with a backup). Pure functions, so the tests can check them.
//
// diffLines: which lines were kept, removed or added, by Myers' algorithm (the one most diff tools use). Lines that are the same
// at the start and the end are set aside first, so the usual case, a few edits in a long screenplay, is quick.
// wordDiff: inside a changed line, which words changed, so a one-word edit doesn't read as a whole new line.
// hunks: the changes with a few lines around each, and the long unchanged stretches between them folded away.

// a, b: arrays of lines. Returns [{t:'='|'-'|'+', text, a: line number in a (from 1), b: line number in b}]
export function diffLines(a,b){
  let s=0;while(s<a.length&&s<b.length&&a[s]===b[s])s++;
  let e=0;while(e<a.length-s&&e<b.length-s&&a[a.length-1-e]===b[b.length-1-e])e++;
  const A=a.slice(s,a.length-e),B=b.slice(s,b.length-e);
  const mid=myers(A,B),out=[];
  for(let k=0;k<s;k++)out.push({t:'=',text:a[k],a:k+1,b:k+1});
  let i=s,j=s;
  for(const op of mid){
    if(op==='=')out.push({t:'=',text:a[i],a:++i,b:++j});
    else if(op==='-')out.push({t:'-',text:a[i],a:++i,b:null});
    else out.push({t:'+',text:b[j],a:null,b:++j});
  }
  for(let k=0;k<e;k++){out.push({t:'=',text:a[i],a:++i,b:++j})}
  return out;
}

// The shortest edit script between A and B as a list of '=', '-', '+'. Each step keeps only the diagonals it reached (2d+1 numbers),
// so memory grows with the number of differences, not the length of the text. Past LIMIT differences (two unrelated texts) it
// stops looking for the shortest script and reports everything as replaced, which is what such a comparison shows anyway.
const LIMIT=2500;
function myers(A,B){
  const n=A.length,m=B.length,max=n+m;
  if(!n)return B.map(()=>'+');if(!m)return A.map(()=>'-');
  const v=new Int32Array(2*max+2),off=max+1,trace=[];
  let found=false;
  for(let d=0;d<=max&&!found;d++){
    if(d>LIMIT)return A.map(()=>'-').concat(B.map(()=>'+'));
    trace.push(v.slice(off-d,off+d+1));                 // the row before step d, diagonals -d..d
    for(let k=-d;k<=d;k+=2){
      let x=(k===-d||(k!==d&&v[off+k-1]<v[off+k+1]))?v[off+k+1]:v[off+k-1]+1,y=x-k;
      while(x<n&&y<m&&A[x]===B[y]){x++;y++}
      v[off+k]=x;
      if(x>=n&&y>=m){found=true;break}
    }
  }
  // walk back through the saved rows to recover the path
  const ops=[];let x=n,y=m;
  for(let d=trace.length-1;d>=0;d--){
    const w=trace[d],at=k=>w[k+d],k=x-y;               // at(k): diagonal k in the row saved before step d
    const prevK=(k===-d||(k!==d&&at(k-1)<at(k+1)))?k+1:k-1;
    const px=d===0?0:at(prevK),py=px-prevK;
    while(x>px&&y>py){ops.push('=');x--;y--}
    if(d>0){if(x===px)ops.push('+');else ops.push('-')}
    x=px;y=py;
  }
  return ops.reverse();
}

// Words (and the spaces between them) of two versions of one line: [{t:'='|'-'|'+', text}]
export function wordDiff(x,y){
  const split=s=>s.match(/\s+|[\p{L}\p{N}'’]+|[^\s\p{L}\p{N}]/gu)||[];
  const a=split(x),b=split(y),out=[];
  for(const o of diffLines(a,b)){
    const last=out[out.length-1];
    if(last&&last.t===o.t)last.text+=o.text;else out.push({t:o.t,text:o.text});
  }
  return out;
}

// The diff cut into hunks: changes with `ctx` lines of context, and {t:'skip', n} for the unchanged stretches folded in between
export function hunks(ops,ctx=3){
  const keep=new Array(ops.length).fill(false);
  ops.forEach((o,i)=>{if(o.t!=='=')for(let k=Math.max(0,i-ctx);k<=Math.min(ops.length-1,i+ctx);k++)keep[k]=true});
  const out=[];let skip=0;
  ops.forEach((o,i)=>{if(keep[i]){if(skip){out.push({t:'skip',n:skip});skip=0}out.push(o)}else skip++});
  if(skip)out.push({t:'skip',n:skip});
  return out;
}

// How many lines were added and removed
export function stats(ops){let add=0,del=0;ops.forEach(o=>{if(o.t==='+')add++;else if(o.t==='-')del++});return {add,del}}

// A backup's time from its file name ("Sunset Nights 2026-12-12 14-30-05.fountain"), or null if the name isn't a backup of `base`
export function backupTime(name,base,ext){
  if(!name.startsWith(base+' ')||!name.toLowerCase().endsWith(ext.toLowerCase()))return null;
  // ("unsaved " before the time: kept text from an older InText, which named it that way; see main.js checkUnsaved)
  const m=name.slice(base.length+1,name.length-ext.length).match(/^(?:unsaved )?(\d{4})-(\d\d)-(\d\d) (\d\d)-(\d\d)-(\d\d)$/);
  return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]):null;
}
