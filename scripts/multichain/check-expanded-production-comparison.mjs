// Offline evidence check, not current release authorization. Fetch pinned commits first.
import fs from 'node:fs';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';
const root='docs/multichain/generation-milestone/pass-expansion/production-comparison/';
const read=n=>JSON.parse(fs.readFileSync(root+n)),sha=b=>createHash('sha256').update(b).digest('hex');
const observation=read('deployment-observation.json'),recheck=read('deployment-recheck.json'),assets=read('public-assets.json');
assert.equal(observation.deployId,recheck.currentDeploy.currentDeploy.id);assert.equal(observation.locked,true);
const native=observation.functions.find(f=>f.n==='treeforce89-dev'),archive=fs.readFileSync('production/recovered-function-archives/treeforce89-dev.zip');
assert.equal(sha(archive),native.d);assert.equal(archive.length,native.s);
let matched=0;for(const f of assets.files){if(!f.knownGitPaths.length)continue;const m=f.knownGitPaths[0];const bytes=execFileSync('git',['show',m.commit+':'+m.path],{maxBuffer:15000000});assert.equal(sha(bytes),f.sha256,f.path);assert.equal(bytes.length,f.bytes);matched++;}
assert.equal(matched,assets.matchedFiles);console.log(JSON.stringify({observedDeploy:observation.deployId,stableDuringObservation:true,nativePackageMatches:true,publicFiles:assets.files.length,gitByteMatches:matched,unmatched:assets.filesWithoutByteMatch,currentReleaseAuthorized:false,fullProductionInventory:false},null,2));
