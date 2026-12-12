// What to suggest while typing a character cue or a scene heading: the names, locations and times of day the script already
// uses. Pure functions (no editor), so they can be tested on their own; editor.js shows the suggestions.

const SCENE=/^(\.?)((?:INT\.?\/EXT|I\/E|INT|EXT|EST)\.?)\s+/i;
const TIMES=['DAY','NIGHT','CONTINUOUS','LATER','MORNING','AFTERNOON','EVENING','DAWN','DUSK','MOMENTS LATER','SAME TIME'];
const cueName=t=>t.replace(/^@/,'').replace(/\s*\^\s*$/,'').replace(/\s*\(.*$/,'').trim();

// The script's own vocabulary, from its parsed lines
export function scriptWords(items){
  const names=new Set(),places=new Set(),times=new Set();
  for(const it of items){
    if(it.type==='char'){const n=cueName(it.text);if(n)names.add(n.toUpperCase())}
    else if(it.type==='scene'){
      const t=it.text.replace(/^\./,'').replace(/\s+#[^#]*#\s*$/,''),m=t.match(SCENE);if(!m)continue;
      const rest=t.slice(m[0].length),k=rest.lastIndexOf(' - ');
      const place=(k>0?rest.slice(0,k):rest).trim().toUpperCase();if(place)places.add(place);
      if(k>0)times.add(rest.slice(k+3).trim().toUpperCase());
    }
  }
  return {names,places,times};
}

// before: the line's text up to the caret. prevBlank: whether the line above is empty (a cue always follows a blank line).
// Returns {from: column where the suggestion replaces the text, list: up to 8 suggestions} or null for no suggestions.
export function suggest(before,prevBlank,w){
  const pick=(set,typed,from)=>{
    const t=typed.toUpperCase(),list=[...set].filter(x=>x.startsWith(t)&&x!==t).sort().slice(0,8);
    return list.length?{from,list}:null;
  };
  const m=before.match(SCENE);
  if(m){
    const rest=before.slice(m[0].length),k=rest.lastIndexOf(' - ');
    if(k>=0)return pick(new Set([...w.times,...TIMES]),rest.slice(k+3),m[0].length+k+3);   // after " - ": the time of day
    if(rest.length>=1)return pick(w.places,rest,m[0].length);                              // the location
    return null;
  }
  // a character cue: a line in capitals after a blank line, two letters in (so ordinary capitals don't trigger it at once)
  const cue=before.match(/^(@?)([A-Z0-9][A-Z0-9 .'’\-]*)$/);
  if(prevBlank&&cue&&cue[2].length>=2&&!/^(INT|EXT|EST|I\/E)\b/.test(cue[2]))return pick(w.names,cue[2],cue[1].length);
  return null;
}
