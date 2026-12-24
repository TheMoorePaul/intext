// Collects the license text of every JavaScript package that is bundled into InText (the "dependencies" in package.json and
// everything they depend on) into public/third-party-licenses.txt. Vite copies public/ into the build, so the notices ship
// with the app, which is what MIT, the SIL Open Font License and the SCOWL word-list terms ask for.
//   node scripts/licenses.mjs        (run automatically by npm run build)
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {execFileSync} from 'node:child_process';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
function main(){
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const seen=new Map();

// Find a package the way Node does: next to the requiring package first, then up the tree.
function locate(name,from){
  for(let d=from;;d=path.dirname(d)){
    const p=path.join(d,'node_modules',name);
    if(fs.existsSync(path.join(p,'package.json')))return p;
    if(d===root||d===path.dirname(d))return null;
  }
}
// Every package the app ships with, found through package.json dependencies (not devDependencies, which aren't shipped)
function walk(name,from){
  const dir=locate(name,from);
  if(!dir){console.warn('licenses: '+name+' is not installed (run npm install)');return}
  const p=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));p.name=p.name||name;const key=p.name+'@'+p.version;
  if(seen.has(key))return;
  // LICENSE, LICENCE, license.md, COPYING, OFL.txt ... whatever the package calls it
  const files=fs.readdirSync(dir).filter(f=>/^(licen[cs]e|copying|ofl)(\.|$|-)/i.test(f)).sort();
  seen.set(key,{name:p.name,version:p.version,license:typeof p.license==='string'?p.license:(p.license&&p.license.type)||'see text',
    homepage:p.homepage||(p.repository&&(p.repository.url||p.repository))||'',texts:files.map(f=>fs.readFileSync(path.join(dir,f),'utf8').trim())});
  for(const d of Object.keys(p.dependencies||{}))walk(d,dir);
}
for(const d of Object.keys(pkg.dependencies||{}))walk(d,root);

const list=[...seen.values()].sort((a,b)=>a.name.localeCompare(b.name));
const missing=list.filter(x=>!x.texts.length);
let out='InText includes the following third-party software. Their licenses are reproduced below.\n'+
  'InText itself is MIT-licensed; see LICENSE in the source repository.\n\n'+
  list.map(x=>'  '+x.name+' '+x.version+'  ('+x.license+')').join('\n')+'\n';
for(const x of list){
  out+='\n'+'='.repeat(78)+'\n'+x.name+' '+x.version+'  ('+x.license+')'+(x.homepage?'\n'+x.homepage:'')+'\n'+'='.repeat(78)+'\n\n';
  out+=x.texts.length?x.texts.join('\n\n-----\n\n')+'\n':'(This package ships no license file. Its package.json declares: '+x.license+'.)\n';
}
out+=nativeNotices();
fs.mkdirSync(path.join(root,'public'),{recursive:true});
fs.writeFileSync(path.join(root,'public','third-party-licenses.txt'),out);
console.log('licenses: '+list.length+' packages written to public/third-party-licenses.txt'+(missing.length?' ('+missing.length+' without a license file: '+missing.map(x=>x.name).join(', ')+')':''));
}

// ---- The desktop and Android apps: Rust crates, and on Android the Java/Kotlin libraries --------------------------------
// Tauri runs `npm run build` before compiling and sets TAURI_ENV_PLATFORM (windows, darwin, linux, android ...) for it, so the
// notices for what's compiled into that app are added only there; the web app ships none of it. Anything that can't be
// listed (no cargo, no network) is a warning, not a failed build, and the notice says so.
function nativeNotices(){
  const plat=process.env.TAURI_ENV_PLATFORM;
  if(!plat)return '';
  let s='';
  try{s+=rustNotices(process.env.TAURI_ENV_TARGET_TRIPLE)}catch(e){console.warn('licenses: Rust crates not listed: '+e.message)}
  if(plat==='android'){try{s+=androidNotices()}catch(e){console.warn('licenses: Android libraries not listed: '+e.message)}}
  return s;
}
const TEXTS=path.join(root,'scripts','license-texts');
const MIT=(who)=>'Copyright (c) '+who+'\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and '+
  'associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the '+
  'rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to '+
  'whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission '+
  'notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT '+
  'WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR '+
  'PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER '+
  'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE '+
  'OR OTHER DEALINGS IN THE SOFTWARE.';
const rule=t=>'\n'+'='.repeat(78)+'\n'+t+'\n'+'='.repeat(78)+'\n\n';

// Every crate in src-tauri/Cargo.lock that the target uses, from `cargo metadata` (which also fetches their sources, where the
// license files are). A crate that ships no license file gets the standard text of what it declares, with its authors as
// the copyright holders. MPL-2.0 asks that recipients be told where the source is: each MPL crate gets its crates.io address.
export function rustNotices(triple,meta){
  if(!meta){
    const run=extra=>JSON.parse(execFileSync('cargo',['metadata','--format-version','1','--locked',...extra],
      {cwd:path.join(root,'src-tauri'),maxBuffer:1<<28,stdio:['ignore','pipe','pipe']}).toString());
    // just the target's crates when cargo knows the triple; all of them (a few too many, never too few) when it doesn't
    try{meta=triple?run(['--filter-platform',triple]):run([])}catch(e){if(!triple)throw e;meta=run([])}
  }
  const own=new Set(meta.workspace_members||[]);
  const crates=meta.packages.filter(p=>!own.has(p.id)).sort((a,b)=>a.name.localeCompare(b.name)||a.version.localeCompare(b.version));
  let s='\n\n'+rule('Rust crates compiled into the InText app')+'  '+crates.map(p=>p.name+' '+p.version+'  ('+(p.license||'see text')+')').join('\n  ')+'\n';
  for(const p of crates){
    const dir=path.dirname(p.manifest_path),lic=p.license||'';
    let files=[];try{files=fs.readdirSync(dir).filter(f=>/^(licen[cs]e|copying|notice|unlicense)(\.|$|-|_)/i.test(f)).sort()}catch(e){}
    let texts=files.map(f=>fs.readFileSync(path.join(dir,f),'utf8').trim());
    const who=(p.authors&&p.authors.length?p.authors.join(', '):'the '+p.name+' authors');
    if(!texts.length){
      if(/\bMIT\b/.test(lic))texts.push(MIT(who));
      else if(/Apache-2\.0/.test(lic))texts.push('Copyright (c) '+who+'\n\n'+fs.readFileSync(path.join(TEXTS,'Apache-2.0.txt'),'utf8').trim());
      else texts.push('(This crate ships no license file. It declares: '+(lic||p.license_file||'no license')+'.)');
    }
    const src=/MPL/.test(lic)?'\nSource code: https://crates.io/crates/'+p.name+'/'+p.version:'';
    s+=rule(p.name+' '+p.version+'  ('+(lic||'see text')+')'+(p.repository?'\n'+p.repository:'')+src)+texts.join('\n\n-----\n\n')+'\n';
  }
  if(crates.some(p=>/MPL/.test(p.license||'')))s+=rule('Mozilla Public License 2.0 (for the crates above marked MPL-2.0)')+fs.readFileSync(path.join(TEXTS,'MPL-2.0.txt'),'utf8').trim()+'\n';
  console.log('licenses: '+crates.length+' Rust crates listed');
  return s;
}

// The Java/Kotlin libraries Gradle puts into the APK (AndroidX, Kotlin, Google's), read from the generated Android project's
// release dependencies. These come from Google and JetBrains under Apache-2.0, whose text follows the list.
export function androidNotices(listing){
  // the release workflow lists them in a step of its own before the build, where Gradle's errors show in the log
  if(listing==null&&process.env.ANDROID_DEPS_FILE&&fs.existsSync(process.env.ANDROID_DEPS_FILE))listing=fs.readFileSync(process.env.ANDROID_DEPS_FILE,'utf8');
  if(listing==null){
    const dir=path.join(root,'src-tauri','gen','android'),gw=path.join(dir,process.platform==='win32'?'gradlew.bat':'gradlew');
    if(!fs.existsSync(gw))throw new Error('no generated Android project');
    // the flavor names depend on the Tauri template; the first that Gradle knows wins
    for(const conf of ['arm64ReleaseRuntimeClasspath','universalReleaseRuntimeClasspath','releaseRuntimeClasspath']){
      try{listing=execFileSync(gw,['-q',':app:dependencies','--configuration',conf],{cwd:dir,maxBuffer:1<<26,stdio:['ignore','pipe','pipe'],timeout:300000}).toString();break}catch(e){}
    }
    if(listing==null)throw new Error('Gradle could not list the release dependencies');
  }
  const libs=new Map();
  for(const m of listing.matchAll(/[+\\]--- ([\w.\-]+):([\w.\-]+):([\w.\-]+)(?: -> ([\w.\-]+))?/g))libs.set(m[1]+':'+m[2],m[4]||m[3]);
  const apache=/^(androidx\.|org\.jetbrains|com\.google\.|org\.jspecify|com\.squareup)/;
  const list=[...libs].sort(([a],[b])=>a.localeCompare(b));
  if(!list.length)throw new Error('no libraries in the Gradle listing');
  let s='\n\n'+rule('Android libraries in the InText app')+list.map(([k,v])=>'  '+k+' '+v+'  ('+(apache.test(k)?'Apache-2.0':'see its project page')+')').join('\n')+'\n';
  s+=rule('Apache License 2.0 (for the libraries above marked Apache-2.0)')+fs.readFileSync(path.join(TEXTS,'Apache-2.0.txt'),'utf8').trim()+'\n';
  console.log('licenses: '+list.length+' Android libraries listed');
  return s;
}

// Run as a script (npm run build); importing it (the tests) only gets the functions above. At the end of the file, so every
// const it uses (rule, TEXTS, MIT) is defined by the time it runs.
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main();
