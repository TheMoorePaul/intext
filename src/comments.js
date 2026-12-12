// Finding comments for the margin cards, editing them, and stacking the cards. Pure functions, used by margins.js and the tests.

const FOUNTAIN=/\[\[(?!\s*image\s*:)([\s\S]*?)\]\]/gi, MARKDOWN=/<!--([\s\S]*?)-->/g;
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
