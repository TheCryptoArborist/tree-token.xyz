import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';

test('fresh input-only browser attempt earns consecutive clears and matches replay',()=>{
 const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/earned-browser-analysis-20261206.json'));
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','earned-run','--fixture'],{encoding:'utf8'}));
 assert.equal(report.traceSha256,evidence.traceSha256);
 assert.equal(report.engineSha256,evidence.engineSha256);
 assert.equal(capture.renderer,1);
 assert.equal(capture.trace[0].wave,0);
 assert.equal(capture.trace[0].lives,3);
 assert.equal(capture.trace[0].score,0);
 assert.equal(capture.trace[0].spawned,0);
 assert.equal(capture.trace[0].clearedWaves,0);
 assert.equal(Math.max(...capture.trace.map(r=>r.clearedWaves)),2);
 assert(capture.trace.some(r=>r.phase==='challenge'));
 assert(capture.trace.some(r=>r.wave===2&&r.phase==='combat'));
 assert.equal(report.result.terminal,'game-over');
 assert.equal(report.result.continues,0);
 assert.equal(report.result.trusted,false);
 assert(report.maxPositionError<1e-9);
 // Only key edges: no forced clears, state restoration, upgrades or damage overrides.
 const expected=[];
 for(let tick=1;tick<=capture.trace.length;tick++){
  const events=[];
  if(tick%30===3)events.push({type:'key',key:'Z',down:true});
  if(tick%30===2)events.push({type:'key',key:'Z',down:false});
  if((tick-1)%90===0){const right=Math.floor((tick-1)/90)%2===0;
   if(tick>1)events.push({type:'key',key:right?'LEFT':'RIGHT',down:false});
   events.push({type:'key',key:right?'RIGHT':'LEFT',down:true});
  }
  expected.push(...events.map(event=>({tick,event})));
 }
 assert.deepEqual(capture.appliedInputs,expected);
});
