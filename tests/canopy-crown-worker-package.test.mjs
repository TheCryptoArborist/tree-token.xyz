import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {createReplayWorkerPackage,replayWorkerProfile} from '../scripts/canopy-crown/replay-worker-package.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
test('worker snapshot copies exactly the ticket-bound bytes, seals modes and removes cleanly',()=>{
 const profile=replayWorkerProfile(),bundle=createReplayWorkerPackage(profile.packageSha256);
 try{
  const manifest=JSON.parse(fs.readFileSync(path.join(bundle.root,'replay-package-manifest.json')));
  assert.equal(manifest.packageSha256,profile.packageSha256);
  assert.equal(sha(JSON.stringify(manifest.files)),profile.packageSha256);
  for(const [file,digest] of manifest.files){const target=path.join(bundle.root,file);assert.equal(sha(fs.readFileSync(target)),digest);assert.equal(fs.statSync(target).mode&0o222,0);}
  assert.equal(fs.statSync(bundle.root).mode&0o077,0);
  assert.deepEqual(bundle.files,profile.files);
 }finally{bundle.dispose();}
 assert(!fs.existsSync(bundle.root));bundle.dispose();
 assert.throws(()=>createReplayWorkerPackage('0'.repeat(64)),/worker-package-mismatch/);
});
test('snapshot child can read its package but cannot read workspace, write files or spawn children',()=>{
 const bundle=createReplayWorkerPackage(replayWorkerProfile().packageSha256);
 try{
  const code=`import fs from 'node:fs';import {spawnSync} from 'node:child_process';
   fs.readFileSync('package.json');
   const reasons=[];for(const attempt of [()=>fs.readFileSync(${JSON.stringify(path.resolve('AGENTS.md'))}),()=>fs.writeFileSync('forbidden','x'),()=>spawnSync(process.execPath,['--version'])]){try{attempt();reasons.push('allowed');}catch(e){reasons.push(e.code);}}
   console.log(JSON.stringify(reasons));`;
  const result=execFileSync(process.execPath,['--permission','--allow-fs-read='+bundle.root,'--input-type=module','--eval',code],{cwd:bundle.root,env:{NODE_ENV:'production'},encoding:'utf8',timeout:5000});
  assert.deepEqual(JSON.parse(result),Array(3).fill('ERR_ACCESS_DENIED'));assert(!fs.existsSync(path.join(bundle.root,'forbidden')));
 }finally{bundle.dispose();}
});
