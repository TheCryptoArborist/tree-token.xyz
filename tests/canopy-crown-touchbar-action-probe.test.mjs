import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {createTouchbarActionProbe,applyTouchbarAction} from '../treeforce89/frontend/tournament/touchbar-action-probe.mjs';
function fixture(){const calls=[],records=[],scene={sys:{events:new EventEmitter()},fireHeld:false,firePointerId:-1,paused:false,fire:force=>calls.push(['fire',force]),toggleAutoFire:()=>calls.push(['auto']),prune:()=>calls.push(['shield'])};return {scene,calls,records,probe:createTouchbarActionProbe(scene,{onApplied:e=>records.push(e)})};}
test('mobile actions defer to a tick and preserve tap/hold/toggle/shield order',()=>{
 const f=fixture();for(const a of ['down','up','auto','shield'])f.probe.enqueue(a);assert.equal(f.calls.length,0);f.probe.flush(12);
 assert.deepEqual(f.calls,[['fire',true],['auto'],['shield']]);assert.equal(f.scene.fireHeld,false);assert.equal(f.scene.firePointerId,-1);
 assert.deepEqual(f.records.map(r=>[r.tick,r.event.action]),[[12,'down'],[12,'up'],[12,'auto'],[12,'shield']]);
});
test('cancellation drops queued presses and always releases held fire',()=>{
 const f=fixture();f.probe.enqueue('down');f.probe.flush(1);assert(f.scene.fireHeld);f.probe.enqueue('shield');f.probe.cancel();f.probe.flush(2);assert.equal(f.scene.fireHeld,false);assert.deepEqual(f.calls,[['fire',true]]);
 f.probe.enqueue('up');f.probe.enqueue('up');f.probe.flush(3);assert.equal(f.records.length,2);
});
test('paused actions cannot fire, toggle or deploy; releases still work',()=>{
 const f=fixture();f.scene.paused=true;f.scene.fireHeld=true;for(const a of ['down','auto','shield','up'])applyTouchbarAction(f.scene,a);assert.equal(f.calls.length,0);assert.equal(f.scene.fireHeld,false);
});
test('invalid or overflowing action queues fail before executing partial batches; shutdown clears',()=>{
 const f=fixture();f.probe.enqueue('auto');assert.throws(()=>f.probe.enqueue('invalid'),/Invalid/);assert.throws(()=>f.probe.flush(1),/failed/);assert.equal(f.calls.length,0);
 const full=fixture();for(let i=0;i<65;i++)full.probe.enqueue('auto');assert.throws(()=>full.probe.flush(1),/failed/);assert.equal(full.calls.length,0);
 const closed=fixture();closed.probe.enqueue('down');closed.scene.sys.events.emit('shutdown');closed.probe.enqueue('down');closed.probe.flush(1);assert.equal(closed.calls.length,0);
});
test('actual mobile buttons and touch cancellation reproduce the captured browser run',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs'),{gunzipSync}=await import('node:zlib');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','touchbar','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/touchbar-browser-analysis-20261206.json'));
 const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-touchbar.json.gz')));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1534);assert(report.maxPositionError<1e-9);
 assert.deepEqual(evidence.appliedInputs.map(e=>e.event.action),['auto','down','up','shield','auto']);
 assert(!evidence.appliedInputs.some(e=>e.event.type==='pause'));
 assert(capture.trace.some(r=>r.stage===1&&r.pruneCharge===0&&r.shieldUntil>r.now));assert(evidence.initialConfiguration.controlledSetup);
});
