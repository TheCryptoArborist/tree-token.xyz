import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {installBrowserPointerProbe} from '../treeforce89/frontend/tournament/browser-pointer-probe.mjs';
function setup(){const input=new EventEmitter(),events=new EventEmitter(),applied=[],received=[];const scene={input,sys:{events},paused:false};
 for(const action of ['down','move','up'])input.on('pointer'+action,p=>received.push([action,p.x,p.isDown]));
 const emit=input.emit,bridge=installBrowserPointerProbe(scene,{}, {onApplied:e=>applied.push(e)});
 const pointer=(x=100)=>({id:1,x,y:400,button:0,isDown:true,event:{}});
 return {scene,input,events,applied,received,emit,bridge,pointer};}
test('touch input is snapshotted and deferred until a simulation boundary',()=>{
 const f=setup(),p=f.pointer();f.input.emit('pointerdown',p,[]);p.x=180;f.input.emit('pointermove',p,[]);p.x=999;
 assert.equal(f.received.length,0);f.bridge.flush(8);assert.deepEqual(f.received,[['down',100,true],['move',180,true]]);assert(f.applied.every(e=>e.tick===8));
 f.input.emit('pointerupoutside',p);f.bridge.flush(9);assert.deepEqual(f.received.at(-1),['up',999,false]);
 f.events.emit('shutdown');assert.equal(f.input.emit,f.emit);
});
test('interactive UI and paused downs cannot become gameplay drags',()=>{
 const f=setup();f.input.emit('pointerdown',f.pointer(),[{}]);f.scene.paused=true;f.input.emit('pointerdown',f.pointer(),[]);f.bridge.flush(1);assert.equal(f.received.length,0);
});
test('pause cancellation discards unapplied motion and releases an active touch',()=>{
 const f=setup();f.input.emit('pointerdown',f.pointer(),[]);f.bridge.flush(1);f.input.emit('pointermove',f.pointer(250),[]);f.bridge.cancel();f.bridge.flush(2);
 assert.deepEqual(f.received,[['down',100,true],['up',250,false]]);
});
test('overflow and invalid positions fail before applying a partial pointer batch',()=>{
 const f=setup();f.input.emit('pointerdown',f.pointer(),[]);for(let i=0;i<64;i++)f.input.emit('pointermove',f.pointer(i),[]);assert.throws(()=>f.bridge.flush(1),/overflowing/);assert.equal(f.received.length,0);
 const bad=setup();bad.input.emit('pointerdown',bad.pointer(NaN),[]);assert.throws(()=>bad.bridge.flush(1),/Invalid/);
});
test('captured canvas touch drag and cancellation reproduce automatic-fire gameplay',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','touch','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/touch-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1702);assert(report.maxPositionError<1e-9);
 assert.equal(evidence.renderer,1);assert(evidence.initialConfiguration.autoFire);assert(evidence.playerXRange[0]<150);assert(evidence.playerXRange[1]>=320);
 const pointers=evidence.appliedInputs.filter(e=>e.event.type==='pointer');assert.equal(pointers[0].event.action,'down');assert(pointers.some(e=>e.event.action==='move'));assert.equal(pointers.at(-1).event.action,'up');
});
