import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
test('first-time mobile guide freezes startup and Start Mission resumes reproducible gameplay',()=>{
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/guide-browser-analysis-20261206.json'));
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','guide','--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1635);assert(report.maxPositionError<1e-9);
 assert.equal(evidence.guideCheck.waitMs,1500);assert.equal(evidence.initialConfiguration.guidePreviouslySeen,false);
 const pauses=evidence.appliedInputs.filter(e=>e.event.type==='pause');assert.deepEqual(pauses,[{tick:1,event:{type:'pause',paused:true}},{tick:1,event:{type:'pause',paused:false}}]);
});
