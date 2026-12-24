// Scene arithmetic for the Scenes tab: lengths per section, running time, and moving a scene to a new place.
// Pure functions over the parsed lines (one item per editor line, so item i is line i+1), so they can be tested without an editor.

// Screen time: the usual rule of thumb is one page a minute. Shown as minutes, or h:mm from an hour up.
export function runTime(pages){
  const m=Math.max(0,Math.round(pages));
  if(m<1&&pages>0)return '<1 min';           // a few lines still play: "0 min" would read as an empty script (short: it fits the stats box)
  return m<60?m+' min':Math.floor(m/60)+':'+String(m%60).padStart(2,'0');
}

// A section's level is its number of #s. The parser drops them from the text, so the raw line is read back.
export function secLevel(line){const m=/^\s*(#+)/.exec(line);return m?m[1].length:1}

// Length of each # section in eighths: every scene after it, up to the next section at the same level or above.
// lens maps scene item index -> eighths (from pdf.js sceneLengths); lineAt(i) returns the text of line i.
export function sectionEighths(items,lens,lineAt){
  const out={},open=[];                     // open: sections still collecting, as {i,lvl}
  items.forEach((it,i)=>{
    if(it.type==='sec'){
      const lvl=secLevel(lineAt(i));
      while(open.length&&open[open.length-1].lvl>=lvl)open.pop();   // a sibling or a parent closes the ones below it
      open.push({i,lvl});out[i]=0;
    }else if(it.type==='scene'&&lens[i])open.forEach(s=>{out[s.i]+=lens[i]});
  });
  return out;
}

// A scene's block: its heading line up to (not including) the next scene heading or section, or the end of the script.
// Synopses and notes right after the heading travel with it; a section belongs to what follows it, so it stays put.
export function sceneBlock(items,i){
  let j=i+1;while(j<items.length&&items[j].type!=='scene'&&items[j].type!=='sec')j++;
  return [i,j];
}

// The edits that move scene `from` to just before scene `to` (after=false) or just after its block (after=true).
// doc is a CodeMirror Text. Both edits refer to the original document, so one dispatch makes one undo step.
// Returns null when the move would change nothing.
export function moveScene(items,doc,from,to,after){
  const [a,b]=sceneBlock(items,from),[c,d]=sceneBlock(items,to);
  const at=after?d:c;                                         // the line the scene will start on
  if(at>=a&&at<=b)return null;                                // into or right next to itself: nothing moves
  const pos=n=>n<doc.lines?doc.line(n+1).from:doc.length;     // start of line n (0-based), or the very end
  const lo=pos(a),hi=pos(b);
  // the scene, always ending in a blank line so it doesn't run into what comes next
  let text=doc.sliceString(lo,hi).replace(/\n*$/,'')+'\n\n';
  let p=pos(at);
  if(p===doc.length){                                         // moved to the very end: open a gap after the last line
    const tail=doc.sliceString(Math.max(0,p-2),p);
    text=(tail.endsWith('\n\n')?'':tail.endsWith('\n')?'\n':'\n\n')+text.replace(/\n+$/,'\n');
  }
  // taken from the very end: the text before it keeps its own ending, so drop the blank lines it left behind
  let cut={from:lo,to:hi};
  if(hi===doc.length&&lo>0){let s=lo;while(s>0&&doc.sliceString(s-1,s)==='\n')s--;cut={from:Math.min(lo,s+1),to:hi}}
  return [cut,{from:p,insert:text}];
}

// The fold range of the scene whose heading is item i: {from,to}, or null for a scene with nothing under it
export function sceneSpan(items,doc,i){   // (used by folding.js; doc is a CodeMirror Text)
  if(!items[i]||items[i].type!=='scene')return null;
  let j=i+1;while(j<items.length&&items[j].type!=='scene'&&items[j].type!=='sec')j++;
  let last=j-1;while(last>i&&!doc.line(last+1).text.trim())last--;          // leave the blank lines before the next heading showing
  if(last<=i)return null;
  return {from:doc.line(i+1).to,to:doc.line(last+1).to};
}
