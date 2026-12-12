// Print the CHANGELOG.md section of one version (the release notes the GitHub release and the in-app update dialog show).
//   node scripts/release-notes.mjs 0.19.0
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const v=(process.argv[2]||'').replace(/^v/,''),log=fs.readFileSync(path.join(root,'CHANGELOG.md'),'utf8');
const start=log.indexOf('## ['+v+']');
if(start<0){console.error('No CHANGELOG.md entry for '+v);process.exit(1)}
const rest=log.slice(start),next=rest.indexOf('\n## [',1);
process.stdout.write((next<0?rest:rest.slice(0,next)).split('\n').slice(1).join('\n').trim()+'\n');
