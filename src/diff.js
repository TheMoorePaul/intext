// Comparing two versions of a screenplay or note (Compare With a Backup). Pure functions, so the tests can check them.
//
// diffLines: which lines were kept, removed or added, by Myers' algorithm (the one most diff tools use), in its linear-space form.
// Lines that are the same at the start and the end are set aside first, so the usual case, a few edits in a long screenplay,
// is quick.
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

// The shortest edit script between A and B as a list of '=', '-', '+': Myers' linear-space version. It finds the middle of the
// shortest path (the "middle snake") by searching from both ends at once, then does the same to each half, so it only ever
// keeps two rows of numbers the length of the texts: memory grows with the length, never with the number of differences.
// (The earlier version kept a row per difference, so it had to give up past 2500 differences and show everything as replaced;
// this one finds the real changes between two drafts however much was rewritten.) Lines are numbered first, so comparing two
// lines is comparing two numbers.
function myers(A0,B0){
  const ids=new Map(),num=l=>{let k=ids.get(l);if(k===undefined){k=ids.size;ids.set(l,k)}return k};
  const A=Int32Array.from(A0,num),B=Int32Array.from(B0,num),ops=[];
  const size=A.length+B.length+3,vf=new Int32Array(2*size+1),vb=new Int32Array(2*size+1),off=size;
  // the middle snake of A[a0..a1) against B[b0..b1): [x, y, u, v, D], the snake running from (x,y) to (u,v) on a shortest path
  // of D differences
  function middle(a0,a1,b0,b1){
    const N=a1-a0,M=b1-b0,delta=N-M,odd=(delta&1)!==0,max=Math.ceil((N+M)/2);
    vf[off+1]=0;vb[off+1]=0;
    for(let d=0;d<=max;d++){
      for(let k=-d;k<=d;k+=2){                                   // forward, from the top left
        let x=(k===-d||(k!==d&&vf[off+k-1]<vf[off+k+1]))?vf[off+k+1]:vf[off+k-1]+1,y=x-k;const xs=x,ys=y;
        while(x<N&&y<M&&A[a0+x]===B[b0+y]){x++;y++}
        vf[off+k]=x;
        const kb=delta-k;
        if(odd&&kb>=-(d-1)&&kb<=d-1&&x+vb[off+kb]>=N)return [xs,ys,x,y,2*d-1];
      }
      for(let k=-d;k<=d;k+=2){                                   // backward, from the bottom right
        let x=(k===-d||(k!==d&&vb[off+k-1]<vb[off+k+1]))?vb[off+k+1]:vb[off+k-1]+1,y=x-k;const xs=x,ys=y;
        while(x<N&&y<M&&A[a1-1-x]===B[b1-1-y]){x++;y++}
        vb[off+k]=x;
        const kf=delta-k;
        if(!odd&&kf>=-d&&kf<=d&&vf[off+kf]+x>=N)return [N-x,M-y,N-xs,M-ys,2*d];
      }
    }
    return [0,0,0,0,N+M];                                        // (not reached)
  }
  // the work list instead of recursion, so no text is long enough to run out of stack: ['=', n] pieces and ranges still to do
  const todo=[[0,A.length,0,B.length]];
  while(todo.length){
    const t=todo.pop();
    if(t[0]==='=' ){for(let i=0;i<t[1];i++)ops.push('=');continue}
    let [a0,a1,b0,b1]=t;
    while(a0<a1&&b0<b1&&A[a0]===B[b0]){ops.push('=');a0++;b0++}       // the same at the start
    let e=0;while(a1-e>a0&&b1-e>b0&&A[a1-1-e]===B[b1-1-e])e++;           // and at the end (added after the middle)
    a1-=e;b1-=e;
    if(e)todo.push(['=',e]);
    if(a0===a1){for(let j=b0;j<b1;j++)ops.push('+');continue}
    if(b0===b1){for(let i=a0;i<a1;i++)ops.push('-');continue}
    const [x,y,u,v,D]=middle(a0,a1,b0,b1);
    if(D<=1){                                                    // one line removed or added: which, and where
      const N=a1-a0,M=b1-b0;let i=0;
      if(N>M){while(i<M&&A[a0+i]===B[b0+i]){ops.push('=');i++}ops.push('-');for(;i<M;i++)ops.push('=')}
      else{while(i<N&&A[a0+i]===B[b0+i]){ops.push('=');i++}ops.push('+');for(;i<N;i++)ops.push('=')}
      continue;
    }
    // (a stack: the last pushed is done first) the first half, then the snake, then the second half
    todo.push([a0+u,a1,b0+v,b1],['=',u-x],[a0,a0+x,b0,b0+y]);
  }
  return ops;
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
