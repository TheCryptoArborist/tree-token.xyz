import {test} from 'node:test';import assert from 'node:assert/strict';
import {applyOrderedInputProbe} from '../treeforce89/frontend/tournament/ordered-input-probe.mjs';
import {createR25InputProbe} from '../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
function run(events){const base=createR25InputProbe();let f;f=fixture({inputHarness:{...base,dispatch:batch=>applyOrderedInputProbe(f.s,base.dispatch,batch)}});try{f.s.autoFire=true;f.p.step(events);return {auto:f.s.autoFire,held:!!f.s.fireHeld};}finally{f.p.close();}}
test('keyboard and mobile auto actions keep recorded order rather than device grouping',()=>{
 const key={type:'key',key:'Z',down:true},auto={type:'touchbar',action:'auto'};
 assert.deepEqual(run([key,auto]),{auto:false,held:false});assert.deepEqual(run([auto,key]),{auto:false,held:true});
});
test('release and mobile fire actions are order-sensitive too',()=>{
 const key={type:'key',key:'Z',down:true},up={type:'key',key:'Z',down:false},down={type:'touchbar',action:'down'};
 assert.equal(run([key,up,down]).held,true);assert.equal(run([key,down,up]).held,false);
});
test('pause and resume stay at their recorded boundary before subsequent input',()=>{
 assert.deepEqual(run([{type:'pause',paused:true},{type:'pause',paused:false},{type:'key',key:'Z',down:true},{type:'touchbar',action:'auto'}]),{auto:false,held:false});
});
test('unknown event kinds and oversized batches reject before application',()=>{
 let calls=0;const scene={togglePause(){calls++;}};
 assert.throws(()=>applyOrderedInputProbe(scene,()=>calls++,[{type:'key'},{type:'unknown'}]),/Unknown/);assert.equal(calls,0);
 assert.throws(()=>applyOrderedInputProbe(scene,()=>{},Array(257).fill({type:'key'})),/Invalid/);
});
test('mixed-control browser capture preserves same-tick ordering and full diagnostic result',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','mixed','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/mixed-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1588);assert(report.maxPositionError<1e-9);
 const kinds=new Set(evidence.appliedInputs.map(e=>e.event.type));assert.deepEqual([...kinds].sort(),['key','pad','pause','pointer','touchbar']);
 const first=evidence.appliedInputs.findIndex(e=>e.event.type==='key'&&e.event.down);const next=evidence.appliedInputs[first+1];assert.equal(next.tick,evidence.appliedInputs[first].tick);assert.deepEqual(next.event,{type:'touchbar',action:'auto'});
});
