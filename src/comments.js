// Finding comments for the margin cards, editing them, and stacking the cards. Pure functions, used by margins.js and the tests.

// (not pictures, [[image: …]], or colors: a scene's [[color: blue]] and a card list's <!-- color: blue --> (colors.js, cards.js)
// are settings InText reads, not comments to show in the margin)
const FOUNTAIN=/\[\[(?!\s*(?:image|color)\s*:)([\s\S]*?)\]\]/gi, MARKDOWN=/<!--(?!\s*color\s*:)([\s\S]*?)-->/g;
const GAP=8;   // space between stacked cards

// The delimiters around a comment, per syntax
export const OPEN=md=>md?'<!--':'[[', CLOSE=md=>md?'-->':']]';

// [{from,to,text}] for every comment in the document (from/to include the delimiters)
export function findComments(text,md){
  const re=md?MARKDOWN:FOUNTAIN,out=[];re.lastIndex=0;let m;
  while((m=re.exec(text))){const t=m[1].replace(/\s+/g,' ').trim();if(t)out.push({from:m.index,to:m.index+m[0].length,text:t})}
  return out;
}

// Stack cards on one side: each wants its top at `want`; returns the tops, never overlapping, in the same order.
export function stack(cards){
  let floor=-Infinity;
  return cards.map(c=>{const top=Math.max(c.want,floor);floor=top+c.h+GAP;return top});
}

// Text typed into a card, made safe to put between the delimiters: a "]]" (or "-->") would end the comment early, so it gets a
// space in the middle (and a Fountain note ending in "]" gets a space before the closing "]]").
export function cleanComment(t,md){return md?t.replace(/--+>/g,m=>m.slice(0,-1)+' >'):t.replace(/\]\]/g,'] ]').replace(/\]$/,'] ')}

// The edit that puts new text into a comment: {from,to,insert} for the part between the delimiters.
export function commentEdit(n,text,md){
  return {from:n.from+OPEN(md).length,to:n.to-CLOSE(md).length,insert:cleanComment(text,md)};
}

// What to hide in the page for a comment. A comment inside a line hides just itself. A comment on a line of its own takes its
// whole line with it, and one of the blank lines around it, so the page reads as if it were never there (one blank line between
// the paragraphs before and after, not three). doc is a CodeMirror Text (lineAt, line, lines).
// Returns {from,to} of the stretch to hide; the comment's flag or the card's line sits at `from`.
export function hideRange(n,doc){
  const a=doc.lineAt(n.from),b=doc.lineAt(n.to);
  const own=!a.text.slice(0,n.from-a.from).trim()&&!b.text.slice(n.to-b.from).trim();
  if(!own)return {from:n.from,to:n.to};
  const blank=k=>k>=1&&k<=doc.lines&&!doc.line(k).text.trim();
  const pb=blank(a.number-1),nb=blank(b.number+1);
  if(pb&&nb)return {from:doc.line(a.number-1).from,to:doc.line(b.number+1).from};   // blank, comment, blank -> one blank line
  if(pb)return {from:doc.line(a.number-1).from,to:b.to};                           // blank, comment -> one blank line
  if(nb)return {from:a.from,to:doc.line(b.number+1).from};                         // comment, blank -> one blank line
  // text right above and below: fold the line into the end of the line above (so the line below keeps its own styling)
  if(a.number>1)return {from:doc.line(a.number-1).to,to:b.to};
  return b.number<doc.lines?{from:a.from,to:doc.line(b.number+1).from}:{from:a.from,to:b.to};
}
