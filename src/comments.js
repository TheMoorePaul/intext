// Finding comments for the margin cards, editing them, and stacking the cards. Pure functions, used by margins.js and the tests.

import {COLORS} from './colors.js';
// (not pictures, [[image: …]], which are pictures)
const FOUNTAIN=/\[\[(?!\s*image\s*:)([\s\S]*?)\]\]/gi, MARKDOWN=/<!--([\s\S]*?)-->/g;
// A color setting rather than a comment: exactly "color: <one of the eight>" (colors.js), and only where colors live. A scene
// heading's [[color: blue]] (a heading as the parser sees one: INT./EXT./I/E or a forced ".", after a blank line), or a card
// list's <!-- color: blue --> on a line with a link (cards.js). Anywhere else, or with any other words ("Color: grade this
// warmer"), it's an ordinary comment, as before colors existed. A heading turned into another element keeps its note as a
// comment card that reads "color: blue", and gets its color back if it becomes a heading again.
const COLOR_ONLY=new RegExp('^color\\s*:\\s*('+COLORS.join('|')+')$','i');
const HEADING=/^(\.[^.]|(INT|EXT|EST|INT\.?\/EXT|I\/E)[. ])/i;
function isSetting(text,m,inner,md){
  if(!COLOR_ONLY.test(inner.trim()))return false;
  const s=text.lastIndexOf('\n',m.index-1)+1,e=text.indexOf('\n',m.index),line=text.slice(s,e<0?text.length:e);
  if(md)return /\]\(/.test(line);
  const prev=s?text.slice(text.lastIndexOf('\n',s-2)+1,s-1):'';
  return HEADING.test(line.trim())&&!prev.trim();
}
const GAP=8;   // space between stacked cards

// The delimiters around a comment, per syntax
export const OPEN=md=>md?'<!--':'[[', CLOSE=md=>md?'-->':']]';

// [{from,to,text}] for every comment in the document (from/to include the delimiters)
export function findComments(text,md){
  const re=md?MARKDOWN:FOUNTAIN,out=[];re.lastIndex=0;let m;
  while((m=re.exec(text))){const t=m[1].replace(/\s+/g,' ').trim();if(t&&!isSetting(text,m,m[1],md))out.push({from:m.index,to:m.index+m[0].length,text:t})}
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
