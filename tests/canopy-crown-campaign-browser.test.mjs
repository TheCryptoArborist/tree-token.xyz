import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';

const readGzip=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
test('fresh automated browser campaign earns ten clears and matches replay through victory',()=>{
 const capture=readGzip('tests/fixtures/canopy-browser/fixed-campaign.json.gz');
 const inputs=readGzip('tests/fixtures/canopy-browser/campaign-inputs.json.gz');
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/campaign-browser-analysis-20261206.json'));
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','campaign','--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,evidence.traceSha256);
 assert.equal(report.engineSha256,evidence.engineSha256);
 assert.deepEqual(capture.appliedInputs,inputs);
 assert.equal(capture.renderer,1);
 assert.deepEqual([capture.trace[0].wave,capture.trace[0].lives,capture.trace[0].score,capture.trace[0].clearedWaves],[0,3,0,0]);
 assert.deepEqual([...new Set(capture.trace.filter(r=>r.phase==='combat').map(r=>r.wave))],[0,1,2,3,4,5,6,7,8,9]);
 assert.equal(Math.max(...capture.trace.map(r=>r.clearedWaves)),10);
 for(const phase of ['challenge','windfall'])assert(capture.trace.some(r=>r.phase===phase));
 const finalBossTick=capture.trace.findLastIndex(r=>r.bossCount>0);
 assert(finalBossTick>0);
 const before=capture.trace[finalBossTick],after=capture.trace[finalBossTick+1];
 assert.equal(after.bossCount,0);
 assert.equal(after.lives,before.lives);
 assert(after.score>before.score);
 assert.equal(report.result.terminal,'campaign-complete');
 assert.equal(report.result.continues,0);
 assert.equal(report.result.trusted,false);
 assert(report.maxPositionError<1e-9);
 // No game-state commands are allowed in this saved automation sequence.
 assert(inputs.every(({event})=>event.type==='pointer'&&['down','move','up'].includes(event.action)&&event.x>=35&&event.x<=445&&event.y===460));
});
