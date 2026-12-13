// Prepare a release: npm run release -- 0.19.0
// 1. checks the version is newer than the current one and that CHANGELOG.md has a "## [0.19.0]" entry (the release notes)
// 2. writes the version into package.json, src-tauri/tauri.conf.json and src-tauri/Cargo.toml (they must always match: the
//    updater compares the app's own version with the newest release), and InText's own entry in the two lock files, which the
//    builds check against (npm ci, cargo --locked)
// 3. prints what to do next: commit, push, then start .github/workflows/release.yml by hand (no tag: publishing makes it).
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';

const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),f=p=>path.join(root,p);
const v=(process.argv[2]||'').replace(/^v/,'');
const semver=/^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;
if(!semver.test(v)){console.error('Usage: npm run release -- <version>   e.g. npm run release -- 0.19.0');process.exit(1)}
const pkg=JSON.parse(fs.readFileSync(f('package.json'),'utf8'));
const num=s=>s.match(semver).slice(1,4).map(Number),a=num(v),b=num(pkg.version);
const newer=a[0]-b[0]||a[1]-b[1]||a[2]-b[2];
if(newer<=0&&!/-/.test(v)){console.error('Version '+v+' is not newer than the current '+pkg.version+'.');process.exit(1)}
const log=fs.readFileSync(f('CHANGELOG.md'),'utf8');
if(!log.includes('## ['+v+']')){console.error('CHANGELOG.md has no "## ['+v+'] - date" entry yet. Write the release notes first.');process.exit(1)}

pkg.version=v;fs.writeFileSync(f('package.json'),JSON.stringify(pkg,null,2)+'\n');
const conf=JSON.parse(fs.readFileSync(f('src-tauri/tauri.conf.json'),'utf8'));conf.version=v;
fs.writeFileSync(f('src-tauri/tauri.conf.json'),JSON.stringify(conf,null,2)+'\n');
const cargo=fs.readFileSync(f('src-tauri/Cargo.toml'),'utf8').replace(/^version = ".*?"/m,'version = "'+v+'"');
fs.writeFileSync(f('src-tauri/Cargo.toml'),cargo);
// The lock files list InText itself too; only that entry changes, never a library's version
if(fs.existsSync(f('package-lock.json'))){
  const lock=JSON.parse(fs.readFileSync(f('package-lock.json'),'utf8'));lock.version=v;if(lock.packages&&lock.packages[''])lock.packages[''].version=v;
  fs.writeFileSync(f('package-lock.json'),JSON.stringify(lock,null,2)+'\n');
}
if(fs.existsSync(f('src-tauri/Cargo.lock'))){
  const cl=fs.readFileSync(f('src-tauri/Cargo.lock'),'utf8').replace(/(\[\[package\]\]\nname = "intext"\nversion = )".*?"/,'$1"'+v+'"');
  fs.writeFileSync(f('src-tauri/Cargo.lock'),cl);
}

if(/OWNER\/REPO|PASTE_YOUR/.test(JSON.stringify(conf.plugins&&conf.plugins.updater)))
  console.warn('\nNote: the updater is not set up yet (npm run updater:setup). The release will build, but installed apps won\'t find it.');
console.log('\nVersion set to '+v+' in package.json, tauri.conf.json and Cargo.toml. To publish:\n');
console.log('  git commit -am "Release v'+v+'"');
console.log('  git push');
console.log('  then GitHub > Actions > Release > Run workflow (on main)\n');
console.log('That builds macOS, Windows and Linux and makes a DRAFT release. Check it, then press Publish (which also creates');
console.log('the v'+v+' tag; don\'t push the tag yourself, or the release builds twice).');
console.log('installed copies of InText see the update from that moment.');
