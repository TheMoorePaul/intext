// After a web build: writes dist/sw.js, the service worker that lets the installed web app open and work offline.
// It lists every file of this build, so the whole app (the spelling dictionary, the PDF maker, the fonts) is stored on the
// device at install, not only the parts used so far. The version is in the cache's name, so each release is a new sw.js: the
// browser notices it, fetches the new files in the background, and the new version starts the next time InText is opened.
// Run by vite.config.js after every build (the desktop app ignores the file), or by hand: node scripts/web-sw.mjs dist 1.2.3
import {readdirSync,statSync,readFileSync,writeFileSync} from 'node:fs';
import {join,relative} from 'node:path';

export function writeServiceWorker(dist,version){
  const files=[];
  (function walk(d){for(const n of readdirSync(d)){const p=join(d,n);if(statSync(p).isDirectory())walk(p);else files.push(relative(dist,p).split('\\').join('/'))}})(dist);
  const list=['./'].concat(files.filter(f=>f!=='sw.js'&&!f.endsWith('.map')).map(f=>'./'+f)).sort();
  const tpl=readFileSync(new URL('../src/sw-template.js',import.meta.url),'utf8');
  writeFileSync(join(dist,'sw.js'),tpl.replace('__VERSION__',JSON.stringify(version)).replace('__FILES__',JSON.stringify(list)));
  return list.length;
}
if(process.argv[1]&&import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())){
  const n=writeServiceWorker(process.argv[2]||'dist',process.argv[3]||'dev');console.log('sw.js lists',n,'files');
}
