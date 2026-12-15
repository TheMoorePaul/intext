// The structure audit's pure parts (main.js auditBinder does the reading, the panel and the fixing).
import {repairTop} from './titlepage.js';
import {listLinks,resolveRel} from './cards.js';
import {parse} from './parser.js';

// ---- Names that break on other computers ----
// Windows refuses < > : " / \ | ? * and control characters in a name, a name ending in a dot or a space, and its old device
// names (CON, PRN, AUX, NUL, COM1-9, LPT1-9, whatever the extension). A Binder synced to a Windows PC, or zipped and shared,
// loses those files, so they're worth renaming. Returns the name made safe ("Act 1: Pilot" -> "Act 1 - Pilot"), or null if fine.
const BAD=/[<>:"\\|?*\x00-\x1f]/g,RESERVED=/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
export function safeName(name){
  let n=String(name).replace(/\s*:\s*/g,' - ').replace(BAD,'-').replace(/[. ]+$/,'');
  if(RESERVED.test(n))n='_'+n;
  if(!n)n='Untitled';
  return n===name?null:n;
}

// ---- Backups ----
// A backup is named after its file and when it was taken: "Act 1 - Pilot 2026-12-14 09-15-02.fountain" (main.js backup).
// Returns whose it is ({base:"Act 1 - Pilot", ext:".fountain"}) or null for anything else in the folder.
export function backupOwner(file){
  // (an older InText named kept unsaved text "<name> unsaved <time>": that belongs to <name> too)
  const m=String(file).match(/^(.*?)(?: unsaved)? \d{4}-\d{2}-\d{2} \d{2}-\d{2}-\d{2}(\.[^.]+)$/);
  return m?{base:m[1],ext:m[2]}:null;
}
// The backup name of a file in the Binder (as main.js backupBase): its path, folders joined with " - ", no extension
export const backupBaseOf=rel=>String(rel).replace(/\.[^./]+$/,'').replace(/\//g,' - ');

// ---- Card lists ----
// What's wrong with a list: links to cards that aren't there (have: the Binder's files, as a Set of paths) and cards listed
// more than once. dir: the list's folder (.binder/cards).
export function listProblems(text,dir,have){
  const seen=new Set(),missing=[],dups=[];
  for(const l of listLinks(text)){
    const rel=resolveRel(dir,l.href);
    if(/^[a-z]+:/i.test(l.href))continue;                       // a web address: not a card
    if(seen.has(rel)){dups.push({label:l.label,rel});continue}
    seen.add(rel);if(!have.has(rel))missing.push({label:l.label,rel});
  }
  return {missing,dups};
}
// The list without those lines: links to the given cards dropped, and every repeat of a card after its first. Everything else
// (the writer's own lines, the heading, the #cards tag) stays as it is.
export function pruneList(text,dir,drop){
  const seen=new Set();
  return String(text).split('\n').filter(line=>{
    const ls=listLinks(line);if(!ls.length)return true;
    const rel=resolveRel(dir,ls[0].href);
    if(drop.has(rel)||seen.has(rel))return false;
    seen.add(rel);return true;
  }).join('\n');
}

// ---- Inside a screenplay ----
// Pictures a screenplay places ([[image: name]]), with the line each is on (1-based)
export function imageRefs(text){
  const out=[];String(text).split(/\r?\n/).forEach((l,i)=>{const m=l.trim().match(/^\[\[image:\s*(.+?)\s*\]\]$/i);if(m)out.push({name:m[1],line:i+1})});
  return out;
}
// Title pages further down the script (a second episode...) that the repair panel would fix if they were at the top:
// [{line (1-based), raw, fixed}]. The one at the very top has its own panel (main.js titleChecks), so it's left out here.
export function midTitlePageRepairs(text){
  const lines=String(text).replace(/\r\n?/g,'\n').split('\n'),items=parse(lines),out=[];
  items.forEach((it,i)=>{
    if(!it.tpMeta||i===0)return;
    if(!lines.slice(0,i).some(l=>l.trim()))return;              // nothing above: that's the top title page
    const raw=lines.slice(i,it.tpEnd+1).join('\n'),r=repairTop(raw+'\n\nINT. X - DAY');
    if(r&&r.fixed!==raw)out.push({line:i+1,raw,fixed:r.fixed,notes:r.notes});
  });
  return out;
}
// The screenplay with those title pages replaced by their fixed versions (bottom up, so the line numbers stay right)
export function applyMidRepairs(text,reps){
  const nl=/\r\n/.test(text)?'\r\n':'\n',lines=String(text).replace(/\r\n?/g,'\n').split('\n');
  [...reps].sort((a,b)=>b.line-a.line).forEach(r=>{lines.splice(r.line-1,r.raw.split('\n').length,...r.fixed.split('\n'))});
  return lines.join(nl);
}
