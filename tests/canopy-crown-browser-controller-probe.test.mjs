import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {createBrowserControllerProbe} from '../treeforce89/frontend/tournament/browser-controller-probe.mjs';
function setup(){let pad=null;const records=[],scene={paused:false,sys:{events:new EventEmitter()},togglePause(){this.paused=!this.paused;}};const probe=createBrowserControllerProbe(scene,{readGamepads:()=>pad?[pad]:[],onApplied:e=>records.push(e)});return {scene,records,probe,set(axis=0,buttons=[]){pad={connected:true,axes:[axis,0],buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i)}))};return pad;},disconnect(){pad=null;}};}
test('controller snapshots apply only at ticks and unchanged samples are not duplicated',()=>{
 const f=setup(),pad=f.set(-1,[0]);f.probe.poll();pad.axes[0]=1;assert.deepEqual(f.probe.getGamepads(),[]);f.probe.flush(2);assert.equal(f.probe.getGamepads()[0].axes[0],-1);
 f.probe.flush(3);assert.equal(f.records.length,1);f.probe.poll();f.probe.flush(4);assert.equal(f.records.length,2);
});
test('pause button edges work while frozen and held gameplay inputs require neutral after resume',()=>{
 const f=setup();f.set(1,[0,9]);f.probe.poll();assert(f.scene.paused);f.probe.poll();assert(f.scene.paused);
 f.set(1,[0]);f.probe.poll();f.set(1,[0,9]);f.probe.poll();assert.equal(f.scene.paused,false);f.probe.flush(1);assert.deepEqual(f.probe.getGamepads(),[]);
 f.set(0,[]);f.probe.poll();f.probe.flush(2);f.set(1,[0]);f.probe.poll();f.probe.flush(3);assert(f.probe.getGamepads()[0].buttons[0].pressed);assert.equal(f.probe.getGamepads()[0].buttons[9].pressed,false);
});
test('disconnect clears published input and reconnect starts a fresh sample',()=>{
 const f=setup();f.set(0,[0]);f.probe.poll();f.probe.flush(1);f.disconnect();f.probe.poll();f.probe.flush(2);assert.deepEqual(f.records.at(-1),{tick:2,event:{type:'pad',axes:null,buttons:null}});
 f.set(0,[0]);f.probe.poll();f.probe.flush(3);assert(f.probe.getGamepads()[0].buttons[0].pressed);
 f.scene.sys.events.emit('shutdown');f.probe.poll();f.probe.flush(4);assert.deepEqual(f.probe.getGamepads(),[]);
});
test('external pause cancellation inhibits held buttons and invalid axes fail',()=>{
 const f=setup();f.set(.9,[1]);f.probe.poll();f.probe.cancel();f.probe.poll();f.probe.flush(1);assert.deepEqual(f.probe.getGamepads(),[]);
 f.set(NaN);assert.throws(()=>f.probe.poll(),/Invalid controller/);
});
test('simulated controller browser movement, pause and reconnect match derived replay',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','controller','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/controller-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1443);assert(report.maxPositionError<1e-9);
 const pauses=evidence.appliedInputs.filter(e=>e.event.type==='pause');assert.deepEqual(pauses.map(e=>e.event.paused),[true,false]);assert.equal(pauses[0].tick,pauses[1].tick);
 const pads=evidence.appliedInputs.filter(e=>e.event.type==='pad');assert(pads.some(e=>e.event.axes===null));assert(pads.filter(e=>e.event.buttons?.[0]).length>=2);assert(pads.every(e=>!e.event.buttons?.[9]));
});
