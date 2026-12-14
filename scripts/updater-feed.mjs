// Writes latest.json, the feed the in-app updater reads, once every platform's build has uploaded its files to the draft release.
//
// Why a separate step: each platform's build used to add itself to latest.json as it finished. Builds that finished at the same
// moment raced to replace the file, and one of them failed ("Not Found: delete a release asset"). Now the builds only upload their
// own installers and signatures (different files, so they never collide), and this one step, run after all of them, writes the
// feed in one go.
//
// Run by .github/workflows/release.yml with GITHUB_TOKEN and GITHUB_REPOSITORY set. Usage: node scripts/updater-feed.mjs <version>
import fs from 'node:fs';

const version=process.argv[2]||JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url))).version;
const repo=process.env.GITHUB_REPOSITORY,token=process.env.GITHUB_TOKEN;
if(!repo||!token){console.error('GITHUB_REPOSITORY and GITHUB_TOKEN are needed');process.exit(1)}
const api='https://api.github.com/repos/'+repo,hdr={Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'intext-release'};
// A GitHub API call with the workflow's token
async function gh(url,opt={}){
  const r=await fetch(url.startsWith('http')?url:api+url,{...opt,headers:{...hdr,Accept:'application/vnd.github+json',...(opt.headers||{})}});
  if(!r.ok)throw new Error(r.status+' '+url+': '+await r.text());
  return r;
}

// The draft release for this version: the one this run's draft job made (RELEASE_ID), or else found by listing (drafts can't be
// looked up by tag)
const tag='v'+version;let rel=null;
if(process.env.RELEASE_ID)rel=await (await gh('/releases/'+process.env.RELEASE_ID)).json();
for(let page=1;!rel&&page<=5;page++){
  const list=await (await gh('/releases?per_page=50&page='+page)).json();
  rel=list.find(x=>x.tag_name===tag)||null;if(!list.length)break;
}
if(!rel){console.error('No release for '+tag);process.exit(1)}

// Which asset is each platform's update bundle. The names come from tauri-action (InText_<version>_<os>_<arch>…, see the
// releaseAssetNamePattern in release.yml); matching on the ending keeps working whatever comes before it.
const PLAT=[
  ['darwin-aarch64',/aarch64\.app\.tar\.gz$/,['darwin-aarch64-app']],
  ['darwin-x86_64',/x64\.app\.tar\.gz$/,['darwin-x86_64-app']],
  ['windows-x86_64',/x64-setup\.exe$/,['windows-x86_64-nsis']],     // the NSIS installer, the same one people download
  ['linux-x86_64',/\.AppImage$/,['linux-x86_64-appimage']],
];
const platforms={},missing=[];
for(const [key,re,also] of PLAT){
  const file=rel.assets.find(a=>re.test(a.name)),sig=file&&rel.assets.find(a=>a.name===file.name+'.sig');
  if(!file||!sig){missing.push(key);continue}
  const signature=(await (await gh(sig.url,{headers:{Accept:'application/octet-stream'}})).text()).trim();
  const entry={signature,url:'https://github.com/'+repo+'/releases/download/'+tag+'/'+encodeURIComponent(file.name)};
  platforms[key]=entry;also.forEach(k=>{platforms[k]=entry});
}
if(missing.length){console.error('Missing update bundle or signature for: '+missing.join(', '));process.exit(1)}

const feed={version,notes:rel.body||'',pub_date:new Date().toISOString(),platforms};
if(process.env.FEED_DRY){console.log(JSON.stringify(feed,null,2).slice(0,1200));process.exit(0)}   // a look without changing anything
// replace any latest.json already there, then upload the new one
const old=rel.assets.find(a=>a.name==='latest.json');
if(old)await gh('/releases/assets/'+old.id,{method:'DELETE'});
const body=JSON.stringify(feed,null,2);
await gh(rel.upload_url.replace(/\{.*\}$/,'')+'?name=latest.json',{method:'POST',headers:{'Content-Type':'application/json'},body});
console.log('latest.json written for '+tag+': '+Object.keys(platforms).filter(k=>!/-(app|nsis|appimage)$/.test(k)).join(', '));
