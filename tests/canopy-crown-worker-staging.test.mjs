import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {qualifyWorkerHost,WORKER_BASE_IMAGE} from '../scripts/canopy-crown/worker-staging-config.mjs';
const good={driver:'systemd',cgroupVersion:'2',probe:{memoryMax:'536870912',memorySwapMax:'0',cpuMax:'100000 100000',pidsMax:'64',uid:10001,writeError:'EROFS',networkError:'ENETUNREACH',noNewPrivileges:'1',capabilities:'0000000000000000',cpuSeconds:10}};
test('actual host is rejected despite accepted Docker resource flags',()=>{
 const facts=JSON.parse(fs.readFileSync('docs/canopy-crown/worker-host-analysis-20261207.json'));
 assert.deepEqual(qualifyWorkerHost(facts).failures,facts.failures);assert.equal(qualifyWorkerHost(facts).qualified,false);
 assert.equal(qualifyWorkerHost({}).qualified,false);
});
test('host preflight requires every measured restriction and never enables scores',()=>{
 assert.equal(qualifyWorkerHost(good).qualified,true);assert.equal(qualifyWorkerHost(good).officialScoringEnabled,false);
 for(const key of Object.keys(good.probe)){const facts=structuredClone(good);delete facts.probe[key];assert.equal(qualifyWorkerHost(facts).qualified,false,key);}
 assert.equal(qualifyWorkerHost({...good,driver:'none'}).qualified,false);
});
test('image context contains exactly the manifest package and a digest-pinned runtime',()=>{
 const record=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/prepare-worker-image.mjs'],{encoding:'utf8'}));
 try{
  const dockerfile=fs.readFileSync(path.join(record.context,'Dockerfile'),'utf8');assert(dockerfile.startsWith('FROM '+WORKER_BASE_IMAGE+'\n'));assert(dockerfile.includes('USER 10001:10001'));
  const manifest=JSON.parse(fs.readFileSync(path.join(record.context,'app/replay-package-manifest.json')));
  const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(manifest.files)),record.packageSha256);
  for(const [file,digest] of manifest.files)assert.equal(sha(fs.readFileSync(path.join(record.context,'app',file))),digest);
  assert.equal(manifest.files.length,record.files);
 }finally{fs.rmSync(record.context,{recursive:true,force:true});}
});
