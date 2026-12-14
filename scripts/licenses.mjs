// Collects the license text of every JavaScript package that is bundled into InText (the "dependencies" in package.json and
// everything they depend on) into public/third-party-licenses.txt. Vite copies public/ into the build, so the notices ship
// with the app, which is what MIT, the SIL Open Font License and the SCOWL word-list terms ask for.
//   node scripts/licenses.mjs        (run automatically by npm run build)
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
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
  const p=JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8')),key=p.name+'@'+p.version;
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
fs.mkdirSync(path.join(root,'public'),{recursive:true});
fs.writeFileSync(path.join(root,'public','third-party-licenses.txt'),out);
console.log('licenses: '+list.length+' packages written to public/third-party-licenses.txt'+(missing.length?' ('+missing.length+' without a license file: '+missing.map(x=>x.name).join(', ')+')':''));
