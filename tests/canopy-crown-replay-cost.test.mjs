import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';

test('input-only cold replay benchmark derives the captured campaign result',()=>{
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/benchmark-replay.mjs','--runs=1'],{encoding:'utf8',timeout:20000}));
 const sample=report.samples[0];
 assert.equal(report.samples.length,1);
 assert.equal(sample.result.terminal,'campaign-complete');
 assert.equal(sample.result.trusted,false);
 assert.equal(sample.terminalTick,18418);
 assert.equal(sample.inputEvents,61394);
 assert.equal(sample.maxEventsPerTick,4);
 assert(sample.rawInputBytes>sample.compressedInputBytes);
 for(const key of ['processWallMs','cpuMs','peakRssKiB','decodeMs','setupMs','replayMs'])assert(Number.isFinite(sample[key])&&sample[key]>0);
});
