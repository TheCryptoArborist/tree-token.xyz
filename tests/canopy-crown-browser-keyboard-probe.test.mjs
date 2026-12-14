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
test('focus loss cancels pending presses and releases applied keys on resume',()=>{
 const f=setup();f.key('KeyZ');f.key('ArrowRight');f.bridge.flush(5);
 f.key('KeyX');f.target.dispatchEvent(new Event('blur'));f.target.dispatchEvent(new Event('blur'));
 assert.equal(f.scene.paused,true);assert.deepEqual(f.calls,[true]);
 f.scene.togglePause();f.bridge.flush(6);
 assert.equal(f.scene.input.keyboard.addKey('Z').isDown,false);assert.equal(f.scene.input.keyboard.addKey('RIGHT').isDown,false);
 assert(!f.applied.some(e=>e.event.key==='X'));
 assert.deepEqual(f.applied.filter(e=>e.tick===6).map(e=>e.event),[{type:'key',key:'Z',down:false},{type:'key',key:'RIGHT',down:false}]);
 f.key('KeyZ');f.bridge.flush(7);assert.equal(f.scene.input.keyboard.addKey('Z').isDown,true);
 f.events.emit('shutdown');f.target.dispatchEvent(new Event('blur'));assert.equal(f.scene.paused,false);
});
test('hidden document pauses once and becoming visible does not auto-resume',()=>{
 const f=setup();f.bridge.close();const doc=new EventTarget();doc.hidden=true;
 const bridge=installBrowserKeyboardProbe(f.scene,f.scheduler,{target:f.target,visibilityTarget:doc});
 doc.dispatchEvent(new Event('visibilitychange'));assert.equal(f.scene.paused,true);doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(f.scene.paused,true);
 bridge.close();f.scene.togglePause();doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));assert.equal(f.scene.paused,false);
});
test('queued movement, fire and charged shield match diagnostic input dispatch',async()=>{
 const {fixture}=await import('./helpers/canopy-combat-fixture.mjs');
 const {createR25InputProbe}=await import('../treeforce89/frontend/tournament/r25-input-probe.mjs');
 const a=fixture({inputHarness:createR25InputProbe()}),b=fixture({inputHarness:createR25InputProbe()});
 const target=new EventTarget(),bridge=installBrowserKeyboardProbe(a.s,{tick:0,setPaused(){}},{target});
 try{
  for(const f of [a,b]){f.s.stage=2;f.s.pruneCharge=100;f.s.applyStage(false);}
  for(const code of ['ArrowLeft','KeyZ','Space']){const e=new Event('keydown');Object.defineProperty(e,'code',{value:code});target.dispatchEvent(e);}
  bridge.flush(1);a.p.step([]);b.p.step([{type:'key',key:'LEFT',down:true},{type:'key',key:'Z',down:true},{type:'key',key:'SPACE',down:true}]);
  for(let i=0;i<30;i++){a.p.step([]);b.p.step([]);}
  assert.equal(a.s.stage,1);assert.equal(a.s.pruneCharge,0);assert(a.s.shieldUntil>0);assert(a.s.player.x<240);
  assert.deepEqual([a.s.player.x,a.s.stage,a.s.pruneCharge,a.s.shieldUntil,a.s.run.shotsFired],[b.s.player.x,b.s.stage,b.s.pruneCharge,b.s.shieldUntil,b.s.run.shotsFired]);
 }finally{bridge.close();a.p.close();b.p.close();}
});
test('captured movement, shield attempt and injected focus loss match replay',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','focus','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/focus-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);assert.equal(report.checkedPreterminalTicks,1442);assert(report.maxPositionError<1e-9);
 assert(evidence.playerXRange[0]<100);assert(evidence.appliedInputs.some(e=>e.event.key==='SPACE'&&e.event.down));
 const pauses=evidence.appliedInputs.filter(e=>e.event.type==='pause');assert.deepEqual(pauses.map(e=>e.event.paused),[true,false]);assert.equal(pauses[0].tick,pauses[1].tick);
});
test('moving focus between DOM controls does not count as window focus loss',()=>{
 const f=setup();f.bridge.close();const listeners=new Map(),target={addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 const bridge=installBrowserKeyboardProbe(f.scene,f.scheduler,{target});listeners.get('blur')({type:'blur',target:{}});assert.equal(f.scene.paused,false);
 listeners.get('blur')({type:'blur',target});assert.equal(f.scene.paused,true);bridge.close();
});
test('bridge records a pre-existing guide pause before recording its resume',()=>{
 const f=setup();f.bridge.close();f.scene.paused=true;f.scheduler.tick=0;
 const records=[],bridge=installBrowserKeyboardProbe(f.scene,f.scheduler,{target:f.target,onApplied:e=>records.push(e)});
 assert.deepEqual(records,[{tick:1,event:{type:'pause',paused:true}}]);f.scene.togglePause();assert.deepEqual(records[1],{tick:1,event:{type:'pause',paused:false}});bridge.close();
});
