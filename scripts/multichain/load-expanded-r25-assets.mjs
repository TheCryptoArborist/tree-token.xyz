// Load only immutable Git bytes matched by the saved public-asset observation.
import fs from 'node:fs';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
export function loadExpandedR25Assets(){
 const report=JSON.parse(fs.readFileSync('docs/multichain/generation-milestone/pass-expansion/production-comparison/public-assets.json'));
 const files=new Map(),sources=[];
 for(const file of report.files){
  if(!file.path.endsWith('.js')&&!file.path.endsWith('.mjs'))continue;
  const source=file.knownGitPaths[0];assert(source,'missing pinned module '+file.path);
  const bytes=execFileSync('git',['show',source.commit+':'+source.path],{maxBuffer:15000000});
  assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256,file.path);assert.equal(bytes.length,file.bytes);
  files.set(file.path,bytes);sources.push({path:file.path,sha256:file.sha256,bytes:file.bytes,commit:source.commit,source:source.path});
 }
 assert(files.has('/play/treeforce89/assets/arcade-review-r25.js'));
 return {files,evidence:{observationFile:'production-comparison/public-assets.json',source:'byte-preserved r25 engine and observed JavaScript modules',sources,unmatchedFilesUntouched:report.filesWithoutByteMatch}};
}
