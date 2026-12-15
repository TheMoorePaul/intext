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

// ---- Thinning backups ----
// A backup is made when a file opens and every 30 minutes (Settings › Saving) while it changes, so a screenplay worked on for a year piles up
// thousands. Thinning keeps what's worth going back to, the way Time Machine does: every backup from the last day, the newest of
// each day for the last 30 days (or as many as the writer chose), the newest of each week before that, and always a file's newest KEEP_NEWEST whatever their age
// (a file left alone for months keeps its last sessions in full). Only the files in wanted ("<base><ext>" keys) are thinned:
// backups of files that are gone are a separate finding. Returns the names to take away; main.js sends them to the Trash, after
// asking, through the structure audit.
export const KEEP_NEWEST=10,THIN_DAY=864e5;
function backupWhen(file){
  const m=String(file).match(/ (\d{4})-(\d\d)-(\d\d) (\d\d)-(\d\d)-(\d\d)\.[^.]+$/);
  return m?new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5],+m[6]):null;
}
// the Monday a date's week starts on, as a key (weeks don't split at a year's end)
function weekKey(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()-((d.getDay()+6)%7));return x.toDateString()}
// rule: how the writer chose to thin (the Binder's Backups panel, kept in .binder/binder.json): {mode:'age', days} keeps by the
// schedule above with `days` of daily backups (30 unless set), {mode:'count', keep} keeps each file's newest `keep`.
export const BACKUP_RULE={mode:'age',days:30,keep:50};
export function backupRule(v){
  const r=v&&typeof v==='object'?v:{},num=(x,lo,hi,d)=>Number.isFinite(+x)&&+x>0?Math.min(hi,Math.max(lo,Math.round(+x))):d;
  return {mode:r.mode==='count'?'count':'age',days:num(r.days,2,365,BACKUP_RULE.days),keep:num(r.keep,5,1000,BACKUP_RULE.keep)};
}
export function backupsToThin(names,wanted,now=new Date(),rule=BACKUP_RULE){
  rule=backupRule(rule);const month=rule.days*THIN_DAY;
  const groups={};
  for(const n of names){
    const o=backupOwner(n),t=o&&backupWhen(n);if(!t||!wanted.has(o.base+o.ext))continue;
    (groups[o.base+o.ext]=groups[o.base+o.ext]||[]).push({n,t});
  }
  const drop=[];
  for(const k in groups){
    const g=groups[k].sort((a,b)=>b.t-a.t),seen=new Set();      // newest first, so the first of each day or week is the one kept
    if(rule.mode==='count'){g.slice(rule.keep).forEach(b=>drop.push(b.n));continue}
    g.forEach((b,i)=>{
      // a kept one still counts for its day or week, so an older backup of that same day or week isn't kept as well
      const age=now-b.t,key=age<month?'d'+b.t.toDateString():'w'+weekKey(b.t);
      if(i>=KEEP_NEWEST&&age>=THIN_DAY&&seen.has(key))drop.push(b.n);
      seen.add(key);
    });
  }
  return drop;
}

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
