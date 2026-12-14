// Creates the draft release for a version, once, before the four platform builds start (.github/workflows/release.yml), and
// prints its id for them. They all upload to that one draft.
//
// Why: each build used to create the draft itself (tauri-action does that when it finds none). When two builds finished at the
// same moment, both found none and both created one, so the files were split across two drafts with the same name, and the
// update feed (scripts/updater-feed.mjs) found only half of them. That's where the duplicate drafts on the Releases page came from.
//
// A new draft every run, never an old one reused: a run that failed halfway leaves its draft behind (delete it on the Releases
// page), and the next run starts clean. Re-running just the failed jobs of a run keeps using that run's draft.
//
// Run with GITHUB_TOKEN, GITHUB_REPOSITORY and GITHUB_SHA set. Usage: node scripts/draft-release.mjs <version> <notes file>
import fs from 'node:fs';
const [version,notesFile]=process.argv.slice(2);
const repo=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN;
if(!version||!repo||!token){console.error('Usage: node scripts/draft-release.mjs <version> <notes file> (with GITHUB_TOKEN and GITHUB_REPOSITORY set)');process.exit(1)}
const body=notesFile&&fs.existsSync(notesFile)?fs.readFileSync(notesFile,'utf8'):'See CHANGELOG.md';
// A label at the top of the notes ("> **Beta 1: the first feature-filled beta.**") goes into the release's name too:
// "InText v0.36.0 (Beta 1)". Only the part before the colon, so the name stays short.
const label=(body.split('\n').find(l=>l.trim())||'').match(/^>\s*\*\*([^:*]+)/);
const r=await fetch('https://api.github.com/repos/'+repo+'/releases',{method:'POST',
  headers:{Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'intext-release','Content-Type':'application/json'},
  body:JSON.stringify({tag_name:'v'+version,target_commitish:process.env.GITHUB_SHA||undefined,name:'InText v'+version+(label?' ('+label[1].trim()+')':''),body,draft:true,prerelease:false})});
if(!r.ok){console.error('Could not create the draft release: '+r.status+' '+(await r.text()));process.exit(1)}
const rel=await r.json();
console.log('Draft release '+rel.id+' for v'+version);
if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'id='+rel.id+'\n');
