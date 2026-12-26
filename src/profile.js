// Profiles: who is writing on this device, and the settings that go with them (main.js has the panels and the switching).
// Pure functions here, so the tests can check them without a window.
//
// A profile is a name, initials and that writer's settings. A device can hold several (a shared computer, a pen name), one of
// them active. The active profile's settings are simply the ones InText is using: the usual localStorage keys and files, so
// nothing else in the app knows about profiles. Each profile is also kept as one file in the configuration folder,
// profiles/<id>.intextprofile, written when InText switches away from it or exports it. That same file is what Export saves
// and Import reads on another device, so a profile moves between devices as one file, without any account or server.

// What a profile carries: the look (theme, tint, background and its blur), the page and view switches, export and picture
// options, keyboard shortcuts, spelling on or off, the backup interval, the pen names, and the title page details New Screenplay fills in
// (Credit, Contact). Not carried: what belongs to this device or to what's open (recent files, window and panel
// positions, updates, the location for Daylight, folds), and anything kept in a Binder, which travels with the Binder.
// The writer's own dictionary words and the background picture are files, carried in the profile file beside these.
export const PROFILE_KEYS=[
  'fountain:theme','fountain:tint','fountain:bg','fountain:bgblur',
  'fountain:titlepage','fountain:scenenums','fountain:showflags','fountain:colors','fountain:cbmode',
  'fountain:pdf','fountain:imgopt','fountain:keys','fountain:spelloff','fountain:backupmin',
  'fountain:newtitlepage','fountain:pennames','fountain:cojoin',
];

export const FORMAT='intext-profile',VERSION=1,EXT='intextprofile';

// "Paul Moore" -> "PM"; "Cher" -> "C"; "Mary-Kate Olsen" -> "MO" (first and last words)
export function initialsOf(name){
  const w=String(name||'').trim().split(/\s+/).filter(Boolean).map(x=>x.replace(/[^\p{L}\p{N}]/gu,'')).filter(Boolean);
  if(!w.length)return '';
  return (w[0][0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase();
}
// Initials as they go into a note: letters, digits, . and - only, at most 6, so "[[PM: …]]" can never break the note's own
// brackets or read as something else
export function cleanInitials(s){return String(s||'').replace(/[^\p{L}\p{N}.\-]/gu,'').slice(0,6)}
export function cleanName(s){return String(s||'').replace(/\s+/g,' ').trim().slice(0,60)}

// A new profile's id: short, random, safe as a file name
export function newId(rand=Math.random){let s='';for(let i=0;i<10;i++)s+='abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(rand()*32)];return s}

// The profile file: JSON, readable by a person, one per profile.
// {format, version, exported, profile:{id,name,initials}, settings:{key:value}, dictionary:[words], background:{info,jpeg}|null}
// jpeg is base64. Settings keys outside PROFILE_KEYS are left out both ways, so a file can't set anything else.
export function makeProfileFile({profile,settings,dictionary,background},now=new Date()){
  const s={};for(const k of PROFILE_KEYS)if(settings&&typeof settings[k]==='string')s[k]=settings[k];
  return JSON.stringify({format:FORMAT,version:VERSION,exported:now.toISOString(),
    profile:{id:profile.id,name:cleanName(profile.name),initials:cleanInitials(profile.initials)},
    settings:s,dictionary:Array.isArray(dictionary)?dictionary.filter(w=>typeof w==='string'):[],
    background:background&&background.jpeg?{info:background.info||{},jpeg:background.jpeg}:null},null,1);
}
// Reads one back, checking it really is a profile; throws a message the writer can act on
export function readProfileFile(text){
  let j;try{j=JSON.parse(text)}catch(e){throw new Error('That file isn’t an InText profile (it isn’t readable as one).')}
  if(!j||j.format!==FORMAT||!j.profile)throw new Error('That file isn’t an InText profile.');
  if(+j.version>VERSION)throw new Error('That profile was saved by a newer InText. Update InText to import it.');
  const p=j.profile,id=/^[a-z0-9]{4,40}$/i.test(p.id||'')?p.id:newId();
  const name=cleanName(p.name)||'Imported profile';
  const settings={};for(const k of PROFILE_KEYS)if(j.settings&&typeof j.settings[k]==='string')settings[k]=j.settings[k];
  const bg=j.background&&typeof j.background.jpeg==='string'&&/^[A-Za-z0-9+/=]+$/.test(j.background.jpeg)?{info:j.background.info&&typeof j.background.info==='object'?j.background.info:{},jpeg:j.background.jpeg}:null;
  return {profile:{id,name,initials:cleanInitials(p.initials)||initialsOf(name)},settings,
    dictionary:Array.isArray(j.dictionary)?j.dictionary.filter(w=>typeof w==='string'&&w.length<100).slice(0,50000):[],background:bg};
}

// Pen names: the names a writer puts on title pages (Settings › Profile › Pen Names), each with its own initials. One is the
// default: it fills New Screenplay's Author (and so its Copyright), and its initials sign comments. Kept as JSON,
// [{name, initials, def}], in fountain:pennames (a profile setting). Cleaned on the way in: no blank or repeated names, at most
// 30, and exactly one default when there are any (the first, if none or several say so).
export function cleanPenNames(list){
  const out=[],seen=new Set();
  for(const p of Array.isArray(list)?list:[]){
    const name=cleanName(p&&p.name);if(!name||seen.has(name.toLowerCase())||out.length>=30)continue;seen.add(name.toLowerCase());
    out.push({name,initials:p.initials==null?initialsOf(name):cleanInitials(p.initials),def:!!p.def});
  }
  const d=out.findIndex(p=>p.def);out.forEach((p,i)=>{p.def=i===(d<0?0:d)});
  return out;
}
export function readPenNames(json){let j=null;try{j=JSON.parse(json||'[]')}catch(e){}return cleanPenNames(j)}
export const defaultPen=list=>list.find(p=>p.def)||null;
// Copyright that follows the Author: "© 2026 Paul Moore". If the line still names the old author (any year), it's moved to
// the new one, keeping its year; one the writer wrote themselves is left alone. Answers the new line, or null for no change.
export function followCopyright(line,oldAuthor,newAuthor,year=new Date().getFullYear()){
  const t=String(line||'').trim(),o=String(oldAuthor||'').trim(),n=String(newAuthor||'').trim();
  if(!t)return n&&!o?'© '+year+' '+n:null;
  const m=/^(?:©|\(c\)|copyright)\s*(\d{4})?\s*(.*)$/i.exec(t);
  if(!m||m[2].trim()!==o||!o)return null;
  return n?'© '+(m[1]||year)+' '+n:'';
}

// Signed notes. "[[PM: Fix this]]": the initials, a colon and a space, then the note.
export const sigText=ini=>ini?ini+': ':'';
// How long the signature at the start of a note's text is (0 if it has none), so the part after it can be selected
export function sigLength(text){const m=/^[\p{L}\p{N}.\-]{1,6}: /u.exec(text||'');return m?m[0].length:0}
