// One spelling language, in a worker of its own (spell.js addLanguage). Building a Hunspell dictionary with nspell takes from a
// fraction of a second to a minute or more and hundreds of MB for the big ones (Settings › Spelling › Global dictionary), and
// in the page that would freeze typing while it ran. Here it runs beside the page: the editor keeps going, and asks this worker
// about words once it's ready. Ending the worker (a language turned off or removed) gives all of its memory back at once.
//
// Messages in:  {load: true, aff, dic}            build the dictionary; answers {ready: true} or {failed: message}
//               {check: id, words: [[w, ...variants]]}   answers {id, known: [w, ...]}: the words this language knows (in any form)
//               {suggest: id, word}                answers {id, s: [up to 5 suggestions]}
//               {random: id}                       answers {id, w: a word picked at random, or null} ("Give me a dumb idea")
import nspell from 'nspell';
import {dicLines,pickWord} from './dumbidea.js';
let sp=null,dic='',lines=null;
self.onmessage=e=>{
  const m=e.data||{};
  if(m.load){
    try{sp=nspell(m.aff,m.dic);dic=m.dic;self.postMessage({ready:true})}
    catch(err){self.postMessage({failed:String((err&&err.message)||err)})}
    return;
  }
  if(m.check!==undefined){self.postMessage({id:m.check,known:sp?m.words.filter(v=>v.some(x=>sp.correct(x))).map(v=>v[0]):[]});return}
  if(m.random!==undefined){if(!lines)lines=dicLines(dic);self.postMessage({id:m.random,w:pickWord(lines)});return}
  if(m.suggest!==undefined){let s=[];try{s=sp?sp.suggest(m.word).slice(0,5):[]}catch(err){}self.postMessage({id:m.suggest,s});return}
};
