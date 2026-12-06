import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {installBrowserKeyboardProbe} from '../treeforce89/frontend/tournament/browser-keyboard-probe.mjs';
function setup(){
 const target=new EventTarget(),events=new EventEmitter(),keys=new Map(),applied=[],calls=[];
 const scheduler={tick:4,setPaused:value=>calls.push(value)};
 const scene={paused:false,sys:{events},input:{keyboard:{addKey(name){if(!keys.has(name))keys.set(name,Object.assign(new EventEmitter(),{isDown:false}));return keys.get(name);}}},togglePause(){this.paused=!this.paused;}};
 const original=scene.togglePause,bridge=installBrowserKeyboardProbe(scene,scheduler,{target,onApplied:e=>applied.push(e)});
 function key(code,type='keydown'){const e=new Event(type,{cancelable:true});Object.defineProperty(e,'code',{value:code});target.dispatchEvent(e);return e;}
 return {scene,target,events,scheduler,applied,calls,bridge,key,original};
}
test('keyboard changes wait for a tick and key repeat is suppressed',()=>{
 const f=setup(),z=f.scene.input.keyboard.addKey('Z');let count=0;z.on('down',()=>count++);
 assert(f.key('KeyZ').defaultPrevented);f.key('KeyZ');assert.equal(z.isDown,false);assert.equal(count,0);
 f.bridge.flush(5);assert.equal(count,1);assert.deepEqual(f.applied,[{tick:5,event:{type:'key',key:'Z',down:true}}]);
 f.key('KeyZ','keyup');f.bridge.flush(6);assert.equal(z.isDown,false);
});
test('Escape and the existing pause handler record transitions without advancing ticks',()=>{
 const f=setup();let registrations=0;f.scene.input.preUpdate=()=>registrations++;f.key('Escape');f.key('Escape');assert.equal(registrations,1);assert.equal(f.scene.paused,true);assert.deepEqual(f.calls,[true]);
 f.key('Escape','keyup');f.scene.togglePause();assert.equal(f.scene.paused,false);assert.equal(f.scheduler.tick,4);
 assert.deepEqual(f.applied,[{tick:5,event:{type:'pause',paused:true}},{tick:5,event:{type:'pause',paused:false}}]);
 f.events.emit('shutdown');assert.equal(f.scene.togglePause,f.original);f.key('KeyZ');f.bridge.flush(6);assert.equal(f.applied.length,2);
});
test('keyboard overflow fails before applying a partial batch',()=>{
 const f=setup();for(let i=0;i<66;i++)f.key('KeyZ',i%2?'keyup':'keydown');
 assert.throws(()=>f.bridge.flush(5),/queue limit/);assert.equal(f.applied.length,0);assert.equal(f.scene.input.keyboard.addKey('Z').isDown,false);
});
test('captured live keyboard, Escape pause and clicked Resume reproduce browser gameplay',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','keyboard','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/keyboard-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.terminalTick,1443);assert.equal(report.checkedPreterminalTicks,1442);
 const pauses=evidence.appliedInputs.filter(e=>e.event.type==='pause');assert.deepEqual(pauses.map(e=>e.event.paused),[true,false]);assert.equal(pauses[0].tick,pauses[1].tick);assert(report.maxPositionError<1e-9);
});
