// A basic spellchecker: nspell (Hunspell in JavaScript) with the standard US English dictionary, plus two user dictionaries.
//   binder  - words that belong to the open Binder, stored in <binder>/.binder/dictionary.json
//   central - words for every Binder, stored in the app's configuration folder
// Names from the script itself (character cues and scene headings) are never flagged either.

let engine=null,loading=null;
const dict={binder:new Set(),central:new Set()},ignored=new Set();
let known=new Set(),cache=new Map();

// The dictionary is ~3 MB, so it loads on demand after start-up instead of delaying the first paint.
// dictionary-en lists no files in its package "exports", so `import '...?raw'` is refused by Vite. Instead the two files are referenced
// with new URL(..., import.meta.url): Vite serves them as they are in development and copies them next to the app in a build,
// and they are fetched as plain text. (The path must stay a literal string for Vite to see it.)
export function ensureEngine(){
  if(engine)return Promise.resolve(engine);
  const text=r=>{if(!r.ok)throw new Error('Could not load the spelling dictionary ('+r.status+')');return r.text()};
  if(!loading){
    loading=Promise.all([
      import('nspell'),
      fetch(new URL('../node_modules/dictionary-en/index.aff',import.meta.url)).then(text),
      fetch(new URL('../node_modules/dictionary-en/index.dic',import.meta.url)).then(text),
    ]).then(([n,aff,dic])=>{
      engine=n.default(aff,dic);
      cache.clear();
      return engine;
    }).catch(e=>{loading=null;throw e});                          // a failed load can be retried instead of failing forever
  }
  return loading;
}

// The editor re-checks the visible text on every keystroke, so the dictionary's verdict on each word is remembered. Only the
// dictionary's (slow) answer is cached: the user dictionaries and the script's names are quick Set lookups done every time, so
// adding a word or typing a new character name never has to throw the cache away.
// Checking can be turned off (Settings › Spelling): then nothing is underlined and no word counts as misspelled
let on=true;
export function setSpellOn(v){on=!!v}
export function isMisspelled(word){
  if(!on)return false;
  if(!engine)return false;
  const w=word.replace(/’/g,"'"),base=w.replace(/'s$/i,''),lower=base.toLowerCase();    // "Maya's" is checked as "Maya"
  if(dict.binder.has(lower)||dict.central.has(lower)||ignored.has(lower)||known.has(lower))return false;
  let bad=cache.get(word);
  if(bad===undefined){
    if(cache.size>50000)cache.clear();                                          // a long session can't grow it without bound
    bad=!(engine.correct(w)||engine.correct(base)||engine.correct(lower));cache.set(word,bad);
  }
  return bad;
}
// Is this an ordinary word when written in lower case (waitress, rose), as opposed to a name the dictionary only knows
// capitalized (Maya, Harris) or doesn't know at all? Used by Character Cards to tell names from descriptions (cards.js).
export function isCommonWord(word){return !!engine&&engine.correct(String(word).replace(/’/g,"'").toLowerCase())}
export const suggest=w=>engine?engine.suggest(w.replace(/’/g,"'")).slice(0,5):[];

// User dictionaries hold lower-case words. Callers redraw the underlines (refreshSpell) after a change.
export function setDict(which,words){dict[which]=new Set((words||[]).map(w=>String(w).toLowerCase()))}
export const getDict=which=>[...dict[which]].sort();
export function addWord(which,w){dict[which].add(w.toLowerCase())}
export function removeWord(which,w){dict[which].delete(w.toLowerCase())}
export const inDict=(which,w)=>dict[which].has(w.replace(/’/g,"'").replace(/'s$/i,'').toLowerCase());
export function ignoreWord(w){ignored.add(w.toLowerCase())}

// Words in character cues and scene headings (names, places) are treated as correct.
export function knownFrom(items){
  const s=new Set();
  for(const it of items)if(it.type==='char'||it.type==='scene')for(const m of it.text.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g))s.add(m[0].toLowerCase());
  return s;
}
export function setKnown(set){known=set}

// Words worth checking in one line of text. Skipped: single letters, ALL-CAPS words (abbreviations, shouting, names in cues)
// and capitalised words in the middle of a sentence (almost always names).
export function tokens(text){
  const out=[];
  for(const m of text.matchAll(/[A-Za-z]+(?:['’][A-Za-z]+)*/g)){
    const w=m[0];
    if(w.length<2||w===w.toUpperCase())continue;
    if(/^[A-Z]/.test(w)&&!/(^|[.!?…"“(]\s*)$/.test(text.slice(0,m.index)))continue;
    out.push({from:m.index,to:m.index+w.length,word:w});
  }
  return out;
}
