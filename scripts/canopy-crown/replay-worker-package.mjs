// Verified private snapshots. File modes are defense in depth, not OS immutability.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const sourceRoot=fileURLToPath(new URL('../../',import.meta.url));
const directories=['scripts/canopy-crown','treeforce89/frontend/tournament','production/canopy-crown-game-source/play/treeforce89/assets'];
const extra=['tests/helpers/canopy-combat-fixture.mjs','package.json'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function collect(){
 const files=[...extra];
 for(const dir of directories)for(const entry of fs.readdirSync(path.join(sourceRoot,dir),{withFileTypes:true})){
  if(/\.(mjs|js|json)$/.test(entry.name)){
   if(!entry.isFile())throw Error('Nonregular package entry');files.push(dir+'/'+entry.name);
  }
 }
 files.sort();
 // Read each file once. Hash and copy these same bytes, not a later workspace read.
 const entries=files.map(file=>{
  const fd=fs.openSync(path.join(sourceRoot,file),fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
  try{if(!fs.fstatSync(fd).isFile())throw Error('Nonregular package file');return {file,bytes:fs.readFileSync(fd)};}finally{fs.closeSync(fd);}
 });
 const manifest=entries.map(({file,bytes})=>[file,sha(bytes)]);
 return {entries,manifest,packageSha256:sha(JSON.stringify(manifest))};
}
export function replayWorkerProfile(){const {manifest,packageSha256}=collect();return Object.freeze({packageSha256,files:Object.freeze(manifest.map(([file])=>file))});}
function remove(root){
 if(!fs.existsSync(root))return;
 function writable(dir){fs.chmodSync(dir,0o700);for(const e of fs.readdirSync(dir,{withFileTypes:true}))if(e.isDirectory())writable(path.join(dir,e.name));}
 writable(root);fs.rmSync(root,{recursive:true,force:true});
}
export function createReplayWorkerPackage(expectedHash){
 const source=collect();if(source.packageSha256!==expectedHash)throw Error('worker-package-mismatch');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'canopy-replay-package-'));
 try{
  for(const {file,bytes} of source.entries){const target=path.join(root,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,bytes,{flag:'wx',mode:0o400});}
  const copied=source.entries.map(({file})=>[file,sha(fs.readFileSync(path.join(root,file)))]);
  if(sha(JSON.stringify(copied))!==expectedHash)throw Error('worker-package-copy-mismatch');
  fs.writeFileSync(path.join(root,'replay-package-manifest.json'),JSON.stringify({packageSha256:expectedHash,files:copied}),{flag:'wx',mode:0o400});
  function seal(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}))if(e.isDirectory())seal(path.join(dir,e.name));fs.chmodSync(dir,0o500);}
  seal(root);
  return Object.freeze({root,packageSha256:expectedHash,files:Object.freeze(copied.map(([file])=>file)),dispose:()=>remove(root)});
 }catch(error){remove(root);throw error;}
}
