// One-time setup of the updater: where installed apps look for new versions, and the public half of the signing key.
//   npm run updater:setup -- <github-owner>/<repo> <path to the .pub file>
// Make the key pair first (keep the private key secret, and never commit it):
//   npm run tauri signer generate -- -w ~/.tauri/intext.key
// That writes ~/.tauri/intext.key (private) and ~/.tauri/intext.key.pub (public).
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),confPath=path.join(root,'src-tauri/tauri.conf.json');
const [repo,pubFile]=process.argv.slice(2);
if(!/^[\w.-]+\/[\w.-]+$/.test(repo||'')||!pubFile){console.error('Usage: npm run updater:setup -- <owner>/<repo> <path/to/key.pub>');process.exit(1)}
const pub=fs.readFileSync(pubFile.replace(/^~/,os.homedir()),'utf8').trim();
if(/PRIVATE|secret key/i.test(pub)){console.error('That looks like the PRIVATE key. Give the .pub file.');process.exit(1)}
const conf=JSON.parse(fs.readFileSync(confPath,'utf8'));
conf.plugins.updater.pubkey=pub;
conf.plugins.updater.endpoints=['https://github.com/'+repo+'/releases/latest/download/latest.json'];
fs.writeFileSync(confPath,JSON.stringify(conf,null,2)+'\n');
console.log('Updater set to https://github.com/'+repo+'/releases (public key stored in tauri.conf.json).');
console.log('Now add two repository secrets on GitHub (Settings > Secrets and variables > Actions):');
console.log('  TAURI_SIGNING_PRIVATE_KEY           the contents of the private key file');
console.log('  TAURI_SIGNING_PRIVATE_KEY_PASSWORD  its password (leave the secret empty if it has none)');
