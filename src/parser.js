// Fountain parser: one entry per source line (type, display text, force flag, dual flag).
import {blockEnd,blockMeta,loneTitle,titleTop,keyLine} from './titlepage.js';
import {SCENE_COLOR,sceneColorIn} from './colors.js';
/* ---------- Fountain parser: one entry per line ---------- */
export function parse(lines){
  // State carried from line to line: dlg = we are inside a speech, bone = inside a /* boneyard */, curG/curC = the dual-dialogue
  // group and column of the current speech, sizes = how many blocks each group already has.
  var out=[],meta={},i=0,e,dlg=false,bone=false,last=null,curG=null,curC=0,gid=0,sizes={};
  // Title page: 'Key: value' lines at the very top, by the same rule as everywhere else (titlepage.js titleTop): it needs a real
  // title page key, so "FADE IN:" or "SUPER: …" on top are script, styled and printed as such. A line under a key that isn't a
  // key of its own continues it.
  var top=titleTop(lines);
  for(;i<top;i++){
    var kl=keyLine(lines[i]);
    if(kl&&kl.indent<3&&!/^\/\//.test(kl.value)){last=kl.key.toLowerCase().trim();meta[last]=kl.value}
    else if(last)meta[last]+=' '+lines[i].trim();
    out.push({type:'meta',text:lines[i]});
  }
  for(;i<lines.length;i++){
    // pb = the previous line was blank. Scene headings, characters and transitions only count after a blank line, which is what
    // stops ordinary all-caps action text from being mistaken for them.
    var t=lines[i].trim(),pb=i===0||lines[i-1].trim()==='',nx=(lines[i+1]||'').trim(),ty,txt=t,f=false,d=false;
    // Boneyard comments can span lines, so they are checked first and swallow everything up to the closing */.
    if(bone){ty='bone';if(t.indexOf('*/')>-1)bone=false}
    else if(t.indexOf('/*')===0){ty='bone';bone=t.indexOf('*/')<0}
    else if(t===''){ty='blank';dlg=false;curG=null}
    // A title page further down the script (two or more title page keys together, titlepage.js): its lines are 'tp', and the
    // first carries the page's keys (tpMeta). The editor hides it behind a marker; the PDF prints it as a title page.
    else if(pb&&!dlg&&(e=blockEnd(lines,i))>=0){
      const tpm=blockMeta(lines.slice(i,e+1));
      for(let k=i;k<=e;k++)out.push(Object.assign({type:'tp',text:lines[k],f:false,dual:false,g:undefined,col:0},k===i?{tpMeta:tpm,tpEnd:e}:{}));
      i=e;last=null;continue;
    }
    // [[Notes]] are tested before the speech branch so a note in the middle of dialogue doesn't end the speech.
    // [[image: name.png]] is a picture kept in .binder/images. It is a Fountain note, so other apps simply ignore it.
    else if(/^\[\[image:\s*.+?\s*\]\]$/i.test(t)){ty='image';txt=t.match(/^\[\[image:\s*(.+?)\s*\]\]$/i)[1];dlg=false}
    else if(/^\[\[.*\]\]$/.test(t))ty='note';
    // A forced action (!) beats every other rule, so '!SMASH CUT' is never read as a transition or character.
    else if(t[0]==='!'){ty='action';f=true;txt=t.slice(1)}
    // Right after a character cue, each line is a parenthetical, lyric or dialogue until a blank line ends the speech.
    else if(dlg){ty=/^\(.*\)$/.test(t)?'par':t[0]==='~'?'lyric':'dia';d=curG!==null;if(t[0]==='~'){f=true}}
    else if(/^===+$/.test(t))ty='pb';
    else if(t[0]==='#'){ty='sec';txt=t.replace(/^#+\s*/,'')}
    else if(t[0]==='='){ty='syn'}
    else if(/^\.[^.]/.test(t)){ty='scene';f=true;txt=t.slice(1)}
    // Scene heading: starts with INT/EXT/EST/I/E and follows a blank line. (A leading . forces one, handled above.)
    else if(pb&&/^(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ]/i.test(t))ty='scene';
    // > centered text < : both markers are required, which is how it differs from a transition.
    else if(/^>.*<$/.test(t)){ty='center';f=true;txt=t.slice(1,-1).trim()}
    else if(t[0]==='>'){ty='tr';f=true;txt=t.slice(1).trim()}
    // Transition: ALL CAPS ending in TO: (CUT TO:, DISSOLVE TO:). Anything else needs the > prefix.
    else if(pb&&t===t.toUpperCase()&&/TO:$/.test(t))ty='tr';
    // Character cue: ALL CAPS (or forced with @), after a blank line, and followed by a line. Requiring the next line stops a stray
    // all-caps line at the end of a scene from turning into a character.
    else if(pb&&nx!==''&&(t[0]==='@'||(t===t.toUpperCase()&&/[A-Z]/.test(t)))){
      ty='char';dlg=true;f=t[0]==='@';txt=t.replace(/^@/,'');
      curG=null;
      if(/\^$/.test(t)){
        // A trailing ^ joins this block to the previous one. Two blocks per group; a third ^ stays a normal block.
        var j=out.length-1,k;while(j>=0&&out[j].type==='blank')j--;
        k=j;while(k>=0&&/^(dia|par|lyric)$/.test(out[k].type))k--;
        if(k>=0&&j>=0&&out[k].type==='char'){
          var g=out[k].g;
          if(g==null){g=++gid;sizes[g]=1;for(var x=k;x<=j;x++){out[x].g=g;out[x].col=0;out[x].dual=true}}
          if(sizes[g]<2){d=true;curG=g;curC=sizes[g]++;txt=txt.replace(/\s*\^$/,'')}
        }
      }
    }
    // A ~ line outside dialogue is a lyric on its own.
    else if(t[0]==='~'){ty='lyric';f=true;txt=t.slice(1)}
    else ty='action';
    // g/col say which dual-dialogue group and column a line belongs to; they stay undefined for every other line, so
    // the editor and the PDF writer can tell grouped lines apart with a single check.
    // a "Title:" line on its own, far from any other title page key: the editor asks whether it's meant to be the title page
    const lone=ty!=='bone'&&ty!=='note'&&loneTitle(lines,i);
    // A scene's color note ([[color: blue]], colors.js) comes off its heading here, so the heading's text, its number (#12#
    // has to be at the end) and everything built from it (the Scenes tab, Scene Cards, the PDF) see the heading alone
    let sc;if(ty==='scene'&&SCENE_COLOR.test(txt)){sc=sceneColorIn(txt)||undefined;txt=txt.replace(new RegExp(SCENE_COLOR.source,'gi'),'').trim()}
    out.push({type:ty,text:txt,f:f,dual:d,lone:lone||undefined,color:sc,g:/^(char|dia|par|lyric)$/.test(ty)&&curG!==null?curG:undefined,col:curC});
  }
  out.meta=meta;return out;
}
// Rough page estimate for the header: count printed lines (wrapped at each element's width, plus spacing) and divide by
// about 55 lines a page. Close enough for a live counter; the PDF does the exact pagination.
export function pageCount(items){
  var n=0,w={dia:35,par:25,lyric:35};
  items.forEach(function(it){
    if(/^(blank|meta|note|syn|sec|pb|bone|image|tp)$/.test(it.type))return;     // (a title page further down isn't script)
    n+=Math.max(1,Math.ceil(it.text.length/(w[it.type]||60)));
    if(!/^(dia|par|lyric)$/.test(it.type))n++;
  });
  return Math.ceil(n/55);
}


// Lengths of the force-flag markers at the start and end of a line.
export function marks(it,t){
  var p=0,q=0,m;
  if(it.f||it.dual){
    if(it.type==='center'){m=t.match(/^>\s?/);p=m?m[0].length:0;m=t.match(/\s?<$/);q=m?m[0].length:0}
    else{
      if(it.f){m=t.match(it.type==='tr'?/^>\s?/:it.type==='scene'?/^\./:it.type==='action'?/^!/:it.type==='char'?/^@/:it.type==='lyric'?/^~/:/^$/);p=m?m[0].length:0}
      if(it.dual&&it.type==='char'){const mm=t.match(/\s*\^\s*$/);q=mm?mm[0].length:0}   // a space before the ^ is part of the marker
    }
  }
  if(p+q>t.length)q=t.length-p;
  return [p,q];
}

// How many line breaks Enter should make: 1 where the next element follows directly (after a character cue or a parenthetical),
// where Enter splits a line (text after the caret), or on an empty line (so extra presses add space one line at a time instead
// of in pairs); otherwise 2, a blank line between elements. A scene heading gets 2: Fountain wants a blank line after it (other
// Fountain apps read a heading with action right under it as action), and the page shows one there anyway.
// text: the line, col: the caret's column, it: the line's parsed entry, prevBlank: whether the line above is empty.
export function enterBreaksFor(text,col,it,prevBlank){
  if(text.slice(col).trim())return 1;                                   // breaking a line apart
  const t=text.trim(),ty=it&&it.type;
  if(!t)return 1;                                                       // an empty line: one more line, not two
  if(ty==='char'||ty==='par')return 1;
  // A cue being typed: the parser only calls a line a character once a line follows it, so an all-caps line after a blank line
  // (or one starting with @) counts as a cue here. Transitions (CUT TO:) are left out: a blank line follows them.
  if(ty==='action'&&!it.f&&prevBlank&&t&&(t[0]==='@'||(t===t.toUpperCase()&&/[A-Z]/.test(t)&&!/TO:$/.test(t))))return 1;
  return 2;
}
