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
// Each Tab gives the line the next element's Force Flag (. ! @ and parentheses), replacing the one it had; Dialogue has no flag,
// and after it Tab goes round to Scene Heading again. Shift+Tab goes the other way.
// Where the line is in the cycle is read from the line itself (its flag), not from how Fountain reads it in place: a forced
// character with no dialogue under it yet still reads as action, and a "." line inside a speech still reads as dialogue, so
// going by that made Tab stick (it gave the same flag again and again) and never come round. Dialogue is the one step with no
// flag to see, so the last line Tab wrote is remembered (lastTab) and recognised by its text.
const ORDER=['scene','action','char','par','dia'];
const SCENE_RE=/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i;
let lastTab=null;                                    // {line, text, to}: what the last Tab wrote, and as what

// The line's text without the flag it carries now: any leading Force Flag (. ! @ ~ = > #) and the parentheses round a parenthetical
function bare(t){
  t=t.trim();
  if(/^\((.*)\)$/.test(t))return t.slice(1,-1).trim();
  return strip(t).trim();
}
// Where a line stands in the cycle, by its own flag first; then as Fountain reads it there (type, from the parser)
function stepOf(text,type){
  const t=text.trim();
  if(!t)return -1;                                   // an empty line: before the start
  if(/^\.(?!\.)/.test(t))return 0;
  if(t[0]==='!')return 1;
  if(t[0]==='@')return 2;
  if(/^\(.*\)$/.test(t))return 3;
  if(SCENE_RE.test(t))return 0;
  const i=ORDER.indexOf(type);
  return i<0?1:i;                                    // transitions, centered text, sections... count as action
}
// Rewrite a line as another element by giving it that element's Force Flag. Dialogue has no flag: it is whatever follows a character.
// A heading that already starts INT./EXT. needs no "." to be a scene heading, so none is added.
export function retype(text,to){
  const b=bare(text);
  if(!b)return {t:{scene:'INT. ',action:'',char:'@',par:'()',dia:''}[to],col:{scene:5,action:0,char:1,par:1,dia:0}[to]};   // an empty line gets a starter
  const t={scene:SCENE_RE.test(b)?b:'.'+b,action:'!'+b,char:'@'+b,par:'('+b+')',dia:b}[to];
  return {t,col:t.length};
}
// The next element for a line (dir = 1 forward, -1 back), round the cycle: after Dialogue comes Scene Heading, and before Scene
// Heading, Dialogue. An empty line starts at Scene Heading (Tab) or Parenthetical (Shift+Tab).
// A line that reads INT./EXT. on its own skips Dialogue: without a flag it's a scene heading again, so that step would change
// nothing on the page (Tab would seem to do nothing).
export function nextStep(text,type,dir,remembered){
  let i=remembered!==undefined?ORDER.indexOf(remembered):stepOf(text,type);
  if(i<0)i=dir>0?-1:ORDER.length;
  let to=ORDER[(i+dir+ORDER.length)%ORDER.length];
  if(to==='dia'&&SCENE_RE.test(bare(text)))to=ORDER[(ORDER.indexOf(to)+dir+ORDER.length)%ORDER.length];
  // an empty line has nothing to show Action or Dialogue by: it goes on to the next step that puts something on the line
  while(!text.trim()&&(to==='action'||to==='dia'))to=ORDER[(ORDER.indexOf(to)+dir+ORDER.length)%ORDER.length];
  return to;
}
export function cycleElement(view,items,dir){
  const l=view.state.doc.lineAt(view.state.selection.main.head),it=items[l.number-1],type=it?it.type:'blank';
  const mine=lastTab&&lastTab.line===l.number&&lastTab.text===l.text?lastTab.to:undefined;
  const to=nextStep(l.text,type,dir,mine);
  let wrote='';
  editLine(view,text=>{const r=retype(text,to);wrote=r.t;return r});
  lastTab={line:l.number,text:wrote,to};
}
