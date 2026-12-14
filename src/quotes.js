// One of these is shown on the start screen, picked at random each time InText opens (boot.js). Every quote was checked
// against the book, talk or transcript it comes from (the "from" line), not taken from a quotation website, because famous
// lines about writing are very often misattributed. Add to the list the same way: a source you can point to.
export const QUOTES=[
  {q:'Nobody knows anything.',by:'William Goldman',from:'Adventures in the Screen Trade, 1983'},
  {q:'Screenplays are structure.',by:'William Goldman',from:'Adventures in the Screen Trade, 1983'},
  {q:'If you have a problem with the third act, the real problem is in the first act.',by:'Billy Wilder',from:'Conversations with Wilder, by Cameron Crowe, 1999'},
  {q:'Grab ’em by the throat and never let ’em go.',by:'Billy Wilder',from:'Conversations with Wilder, by Cameron Crowe, 1999'},
  {q:'The audience is fickle.',by:'Billy Wilder',from:'Conversations with Wilder, by Cameron Crowe, 1999'},
  {q:'Let the audience add up two plus two. They’ll love you forever.',by:'Billy Wilder, passing on a tip from Ernst Lubitsch',from:'Conversations with Wilder, by Cameron Crowe, 1999'},
  {q:'Make me care.',by:'Andrew Stanton',from:'“The clues to a great story”, TED, 2012'},
  {q:'Say who you are, really say it in your life and in your work.',by:'Charlie Kaufman',from:'BAFTA Screenwriters’ Lecture, 2011'},
  {q:'Above all, be the heroine of your life, not the victim.',by:'Nora Ephron',from:'Wellesley College commencement address, 1996'},
  // Not a screenwriter, and second-hand: Samuelson, Hemingway's deckhand in 1934, wrote it down in a memoir published after both
  // had died. It's the earliest record of the line, so that's how it's credited.
  {q:'The first draft of anything is shit.',by:'Ernest Hemingway, as remembered by Arnold Samuelson',from:'With Hemingway: A Year in Key West and Cuba, 1984'},
];
// A random quote, drawn as a figure: the line, then who said it and where
export function quoteHtml(pick=Math.random()){
  const x=QUOTES[Math.floor(pick*QUOTES.length)%QUOTES.length];
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  return '<blockquote>'+esc(x.q)+'</blockquote><figcaption>'+esc(x.by)+' <cite>'+esc(x.from)+'</cite></figcaption>';
}
