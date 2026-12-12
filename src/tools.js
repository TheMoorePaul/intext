// Line-level editing actions for the toolbar and the Force menu.
// The INT/EXT button cycles through these three prefixes.
var SCN=['INT. ','EXT. ','INT./EXT. '];
// Remove one leading force marker so switching from one flag to another replaces it instead of stacking them (.@NAME).
function strip(t){return t.replace(/^(\.(?!\.)|[@!~]|=(?!==)|>(?!.*<$)|#+\s?)/,'')}
// Toolbar actions. Each takes the current line's text and caret column and returns the new text and caret column, so
// they are plain functions that are easy to test and reuse.
export var acts={
  scene:function(t,col){
    var m=t.match(/^(INT\.\/EXT\.|INT\.|EXT\.)\s?/i),n=SCN[0];
    if(m)n=SCN[(SCN.findIndex(function(o){return o.trim()===m[1].toUpperCase()})+1)%3];
    return {t:n+t.slice(m?m[0].length:0),col:n.length};
  },
  char:function(t,col){return {t:t.toUpperCase(),col:col}},
  par:function(t,col){
    if(/^\s*\(/.test(t))return {t:t,col:t.length};
    return {t:t.slice(0,col)+'()'+t.slice(col),col:col+1};
  },
  tr:function(t){var n=t.trim()?t.toUpperCase():'CUT TO:';return {t:n,col:n.length}}
};
// Force-menu actions. Pressing the same flag again removes it, so each button is a toggle.
export function flag(k){return function(t,col){
  var n,m;
  if(/^[.@!>~=]$/.test(k)){
    // '.' needs a check for '..' (an ellipsis, not a scene), and '>' must not match a centered > text < line.
    var has=t[0]===k&&!(k==='.'&&t[1]==='.')&&!(k==='>'&&/<$/.test(t))&&!(k==='='&&/^===/.test(t));
    n=has?t.slice(1):k+strip(t);return {t:n,col:Math.max(0,col+n.length-t.length)};
  }
  if(k==='#'){n=/^#/.test(t)?t.replace(/^#+\s?/,''):'# '+strip(t);return {t:n,col:Math.max(0,col+n.length-t.length)}}
  if(k==='^'){n=/\^$/.test(t)?t.slice(0,-1):t+'^';return {t:n,col:n.length}}
  if(k==='==='){n=t==='==='?'':'===';return {t:n,col:n.length}}
  if(k==='c'){m=t.match(/^>\s?(.*?)\s?<$/);n=m?m[1]:'> '+strip(t)+' <';return {t:n,col:m?n.length:n.length-2}}
  m=t.match(/^\[\[(.*)\]\]$/);n=m?m[1]:'[['+t+']]';return {t:n,col:m?n.length:n.length-2};
}}

// Apply an action to the line holding the caret as ONE transaction, so it is a single undo step.
export function editLine(view,fn){
  const s=view.state,h=s.selection.main.head,l=s.doc.lineAt(h),r=fn(l.text,h-l.from);
  view.dispatch({changes:{from:l.from,to:l.to,insert:r.t},selection:{anchor:l.from+r.col},scrollIntoView:true,userEvent:'input'});
  view.focus();
}

// ---- Tab / Shift+Tab: change a line between Scene Heading, Action, Character, Parenthetical and Dialogue ----
const ORDER=['scene','action','char','par','dia'];
const SCENE_RE=/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;

// The line's text without the flag it carries now (. ! @ or the parentheses around a parenthetical).
function bare(t){
  t=t.trim();
  if(/^\.(?!\.)/.test(t)||/^[@!]/.test(t))return t.slice(1).trim();
  const m=t.match(/^\((.*)\)$/);
  return m?m[1].trim():t;
}
// Rewrite a line as another element by giving it that element's Force Flag. Dialogue has no flag: it is whatever follows a character.
// A heading that already starts INT./EXT. needs no "." to be a scene heading, so none is added.
export function retype(text,to){
  const b=bare(text);
  if(!b)return {t:{scene:'INT. ',action:'',char:'@',par:'()',dia:''}[to],col:{scene:5,action:0,char:1,par:1,dia:0}[to]};   // an empty line gets a starter
  const t={scene:SCENE_RE.test(b)?b:'.'+b,action:'!'+b,char:'@'+b,par:'('+b+')',dia:b}[to];
  return {t,col:t.length};
}
// Move the caret's line one step round the cycle (dir = 1 forward, -1 back). Other element kinds (transitions, centred text...)
// count as action; an empty line starts the cycle at Scene Heading.
export function cycleElement(view,items,dir){
  const ln=view.state.doc.lineAt(view.state.selection.main.head).number,it=items[ln-1],type=it?it.type:'blank';
  let i=ORDER.indexOf(type);
  if(i<0)i=type==='blank'?-1:1;
  const to=ORDER[(i+dir+ORDER.length)%ORDER.length];
  editLine(view,text=>retype(text,to));
}
