// A basic spellchecker: nspell (Hunspell in JavaScript) with the standard US English dictionary, plus two user dictionaries.
//   binder  - words that belong to the open Binder, stored in <binder>/.binder/dictionary.json
//   central - words for every Binder, stored in the app's configuration folder
// Names from the script itself (character cues and scene headings) are never flagged either.

import {dicLines,pickWord} from './dumbidea.js';
let engine=null,loading=null;
// More languages (Settings › Spelling › Global dictionary), each in a worker of its own (spellworker.js), so a big dictionary
// loads beside the page instead of freezing it, and turning a language off gives its memory back (the worker is ended).
// A word is spelled right if English, your dictionaries, or any language that has finished loading knows it. The page can't
// wait for a worker's answer while it draws the underlines, so a word English doesn't know is asked about in the background
// (in batches) and left alone until every loaded language has answered; then the underlines are drawn again (onSpellChange).
// A language still loading isn't asked: until it's ready, words only it knows are underlined, as they would be without it.
const langs=new Map();                 // code -> {w: Worker, state: 'loading'|'ready'|'failed', why}
const answers=new Map();               // word -> {n: how many loaded languages have answered, yes: one of them knows it}
const waiting=new Map();               // word -> its variants, to ask about in the next batch
let batchT=null,changed=()=>{},redrawT=null,reqId=0;
const replies=new Map();               // request id -> resolve (suggestions)
export function onSpellChange(fn){changed=fn}
const redraw=()=>{if(!redrawT)redrawT=setTimeout(()=>{redrawT=null;changed()},30)};
const readyLangs=()=>[...langs.values()].filter(l=>l.state==='ready');
export function languageState(code){const l=langs.get(code);return l?{state:l.state,why:l.why}:null}
export function addLanguage(code,aff,dic){
  dropLanguage(code);
  if(typeof Worker!=='function')return Promise.reject(new Error('this system can’t run a background spellchecker'));
  const l={state:'loading',why:''};
  l.w=new Worker(new URL('./spellworker.js',import.meta.url),{type:'module'});
  langs.set(code,l);
  return new Promise((res,rej)=>{
    l.w.onmessage=e=>{
      const m=e.data||{};
      if(m.ready){l.state='ready';answers.clear();cache.clear();redraw();res();return}      // a new language: every word asked again
      if(m.failed){l.state='failed';l.why=m.failed;l.w.terminate();redraw();rej(new Error(m.failed));return}
      if(m.known){
        const known=new Set(m.known);
        for(const w of (l.asked&&l.asked.get(m.id))||[]){const a=answers.get(w)||{n:0,yes:false};a.n++;if(known.has(w))a.yes=true;answers.set(w,a)}
        if(l.asked)l.asked.delete(m.id);
        redraw();return;
      }
      if(m.s){const f=replies.get(m.id);if(f){replies.delete(m.id);f(m.s)}}
      if('w' in m){const f=replies.get(m.id);if(f){replies.delete(m.id);f(m.w)}}
    };
    l.w.onerror=e=>{if(l.state==='loading'){l.state='failed';l.why=(e&&e.message)||'it couldn’t start';redraw();rej(new Error(l.why))}};
    l.w.postMessage({load:true,aff,dic});
  });
}
export function dropLanguage(code){
  const l=langs.get(code);if(!l)return;
  try{l.w.terminate()}catch(e){}
  langs.delete(code);answers.clear();cache.clear();redraw();
}
export const languages=()=>[...langs.keys()];
// ask every loaded language about a word (in the next batch)
function ask(word,variants){
  if(waiting.has(word))return;
  waiting.set(word,variants);
  if(!batchT)batchT=setTimeout(()=>{
    batchT=null;const words=[...waiting.keys()],vs=words.map(w=>[w,...waiting.get(w)]);waiting.clear();
    for(const l of readyLangs()){const id=++reqId;(l.asked=l.asked||new Map()).set(id,words);l.w.postMessage({check:id,words:vs})}
  },20);
}
// What the loaded languages say about a word English doesn't know: true (one knows it), false (none does), or undefined (still asking)
function othersKnow(word,variants){
  const ready=readyLangs().length;if(!ready)return false;
  const a=answers.get(word);
  if(a&&a.yes)return true;
  if(a&&a.n>=ready)return false;
  ask(word,variants);return undefined;
}
// Suggestions from the loaded languages, for the right-click menu (it waits this long at most)
export function suggestMore(word,ms=300){
  const ls=readyLangs();if(!ls.length)return Promise.resolve([]);
  return Promise.all(ls.map(l=>new Promise(res=>{const id=++reqId;replies.set(id,res);l.w.postMessage({suggest:id,word:word.replace(/’/g,"'")});setTimeout(()=>{if(replies.delete(id))res([])},ms)})))
    .then(r=>[].concat(...r));
}
const anyKnows=w=>!!(engine&&engine.correct(w));
const dict={binder:new Set(),central:new Set()},ignored=new Set();
let known=new Set(),cache=new Map();

// The dictionary is ~3 MB, so it loads on demand after start-up instead of delaying the first paint.
// dictionary-en lists no files in its package "exports", so `import '...?raw'` is refused by Vite. Instead the two files are referenced
// with new URL(..., import.meta.url): Vite serves them as they are in development and copies them next to the app in a build,
// and they are fetched as plain text. (The path must stay a literal string for Vite to see it.)
// "Give me a dumb idea" (main.js, New Screenplay): n words picked at random, each from a dictionary picked at random among those
// there are: English, each Global Dictionary language that's ready (asked of its worker, which holds its words), and the
// writer's own lists (Your Dictionary, This Binder's Dictionary). A dictionary that has nothing usable is passed over for
// another. dumbidea.js says what counts as a word.
let enDic='',enLines=null;
export async function randomWords(n=2){
  try{await ensureEngine()}catch(e){}                       // (English, if it can be loaded; the others don't need it)
  const own=[...dict.central,...dict.binder];
  const sources=[];
  if(enDic)sources.push(()=>pickWord(enLines||(enLines=dicLines(enDic))));
  for(const l of readyLangs())sources.push(()=>new Promise(res=>{const id=++reqId;replies.set(id,res);l.w.postMessage({random:id});
    setTimeout(()=>{if(replies.delete(id))res(null)},1500)}));
  if(own.length)sources.push(()=>pickWord(own));
  const out=[];
  for(let k=0;out.length<n&&k<n*6&&sources.length;k++){
    const w=await sources[Math.floor(Math.random()*sources.length)]();
    if(w&&!out.some(x=>x.toLowerCase()===w.toLowerCase()))out.push(w);
  }
  return out;
}
export function ensureEngine(){
  if(engine)return Promise.resolve(engine);
  const text=r=>{if(!r.ok)throw new Error('Could not load the spelling dictionary ('+r.status+')');return r.text()};
  if(!loading){
    loading=Promise.all([
      import('nspell'),
      fetch(new URL('../node_modules/dictionary-en/index.aff',import.meta.url)).then(text),
      fetch(new URL('../node_modules/dictionary-en/index.dic',import.meta.url)).then(text),
    ]).then(([n,aff,dic])=>{
      engine=n.default(aff,dic);enDic=dic;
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
    bad=!(anyKnows(w)||anyKnows(base)||anyKnows(lower));cache.set(word,bad);
  }
  if(!bad)return false;
  const o=othersKnow(word,[w,base,lower]);                    // English doesn't know it: do the other languages?
  return o===false;                                           // (still asking: left alone for now, drawn again when they answer)
}
// Is this an ordinary word when written in lower case (waitress, rose), as opposed to a name the dictionary only knows
// capitalized (Maya, Harris) or doesn't know at all? Used by Character Cards to tell names from descriptions (cards.js).
export function isCommonWord(word){return !!engine&&engine.correct(String(word).replace(/’/g,"'").toLowerCase())}
// English's; the other languages' come from suggestMore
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
  for(const it of items)if(it.type==='char'||it.type==='scene')for(const m of it.text.matchAll(WORD))s.add(m[0].toLowerCase());
  return s;
}
export function setKnown(set){known=set}

// Words worth checking in one line of text. Skipped: single letters, ALL-CAPS words (abbreviations, shouting, names in cues)
// and capitalised words in the middle of a sentence (almost always names).
// Letters of any language (é, ñ, ß, ø…), so a word like "café" or "niño" is checked whole, not cut at its accent.
const WORD=/\p{L}+(?:['’]\p{L}+)*/gu;
export function tokens(text){
  const out=[];
  for(const m of text.matchAll(WORD)){
    const w=m[0];
    if(w.length<2||w===w.toUpperCase())continue;
    if(/^\p{Lu}/u.test(w)&&!/(^|[.!?…"“(¿¡]\s*)$/.test(text.slice(0,m.index)))continue;
    out.push({from:m.index,to:m.index+w.length,word:w});
  }
  return out;
}
