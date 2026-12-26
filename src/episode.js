// Series episodes on the title page. In a Binder labeled Series, a screenplay is an episode: the title page panel (and New
// Screenplay) asks for its episode number and episode title instead of a Subtitle. They're kept in the file as two ordinary
// Fountain title page fields, "Episode: 102" and "Episode Title: Pilot", so the file stays plain Fountain; apps that don't know
// them pass them over. InText prints them under the title the way TV scripts do: the episode title in quotes, the number on
// the line below. When a Binder stops (or starts) being a Series, main.js asks once and rewrites its screenplays with
// episodeToSubtitle / subtitleToEpisode.
import {splitMeta,joinMeta} from './meta.js';

export const EP='Episode',EPT='Episode Title';
// The file's own spelling of a key (any capitalization), or undefined
const keyOf=(m,k)=>Object.keys(m||{}).find(x=>x.toLowerCase()===k.toLowerCase());
export const epGet=(m,k)=>{const x=keyOf(m,k);return x?String(m[x]||'').trim():''};
export const hasEpisode=m=>!!(epGet(m,EP)||epGet(m,EPT));
// "102" prints as "Episode 102"; anything else ("Pilot", "S1 E3", "Episode 4") as written
export function episodeLine(v){v=String(v||'').trim();return /^\d/.test(v)?'Episode '+v:v}
// The lines printed under the title: "Pilot" (in straight quotes, as typed scripts have them), then Episode 102
export function episodeLines(m){
  const t=epGet(m,EPT).split('\n').map(l=>l.trim()).filter(Boolean).join(' '),n=epGet(m,EP);
  return [t?'"'+t+'"':'',n?episodeLine(n):''].filter(Boolean);
}
// Out of a Series: the episode number goes; the episode title becomes the Subtitle (keep) or goes too. A screenplay that
// already has a Subtitle keeps it, with the episode title on a line after it. The Subtitle takes the episode's place in the
// title page, so the fields stay in their order. Answers the new fields, or null when there's nothing to change.
export function episodeToSubtitle(meta,keep){
  if(!hasEpisode(meta))return null;
  const t=epGet(meta,EPT),sk=keyOf(meta,'Subtitle'),had=sk&&String(meta[sk]).trim();
  const sub=keep&&t?(had?String(meta[sk]).replace(/\s+$/,'')+'\n'+t:t):null,out={};
  for(const k of Object.keys(meta)){
    const l=k.toLowerCase();
    if(l==='episode'||l==='episode title'){if(sub&&!sk&&!('Subtitle' in out))out.Subtitle=sub;continue}
    out[k]=k===sk&&sub?sub:meta[k];
  }
  return out;
}
// Into a Series: a screenplay's Subtitle becomes its episode title, where the Subtitle was (one line: the panel's box is one
// line). Not when it has an episode title already, or no Subtitle. Answers the new fields, or null.
export function subtitleToEpisode(meta){
  const sk=keyOf(meta,'Subtitle');if(!sk||!String(meta[sk]).trim()||epGet(meta,EPT))return null;
  const out={};
  for(const k of Object.keys(meta)){
    if(k===sk)out[EPT]=String(meta[k]).split('\n').map(l=>l.trim()).filter(Boolean).join(' ');else out[k]=meta[k];
  }
  return out;
}
// A screenplay's text with its title page changed by fn (one of the two above); null when fn changes nothing. Everything
// else in the file, and every field fn leaves alone, is written back as it was.
export function retitle(text,fn){
  const s=splitMeta(String(text).replace(/\r\n?/g,'\n')),m=fn(s.meta);
  return m?joinMeta(m,s.body,s.blocks||[],s.orig||null):null;
}
