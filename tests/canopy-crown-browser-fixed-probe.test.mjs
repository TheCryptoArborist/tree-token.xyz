import {test} from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {installBrowserFixedProbe} from '../treeforce89/frontend/tournament/browser-fixed-probe.mjs';
test('browser probe replaces scene stepping and tween wall time, then restores hooks',()=>{
 const events=new EventEmitter(),frames=[],delta=()=>-1;
 const manager={getDelta:delta,gap:1000/240,maxLag:500,lagSkip:33};
 const original=function(now,dt){frames.push([now,dt,manager.getDelta(false)]);};
 const scene={sys:{step:original,events},tweens:manager};
 const schedule=installBrowserFixedProbe(scene);
 for(let i=0;i<31;i++)scene.sys.step(i*1000/60,999);
 assert.equal(schedule.tick,0);scene.sys.step(31*1000/60,999);scene.sys.step(32*1000/60+.001,999);
 assert.equal(schedule.tick,2);assert.deepEqual(frames,[[1000/60,1000/60,16],[2000/60,1000/60,17]]);
 events.emit('shutdown');assert.equal(scene.sys.step,original);assert.equal(manager.getDelta,delta);
});

test('saved real-browser fixed-clock attempt matches independently derived replay',async()=>{
 const {execFileSync}=await import('node:child_process'),fs=await import('node:fs');
 const report=JSON.parse(execFileSync(process.execPath,['scripts/canopy-crown/compare-fixed-browser-probe.mjs','fire','--fixture'],{encoding:'utf8'}));
 const evidence=JSON.parse(fs.readFileSync('docs/canopy-crown/fixed-browser-analysis-20261206.json'));
 assert.equal(report.traceSha256,evidence.traceSha256);assert.equal(report.engineSha256,evidence.engineSha256);
 assert.equal(report.terminalTick,1443);assert.equal(report.checkedPreterminalTicks,1442);assert(report.maxPositionError<1e-9);
});
test('an already-paused startup guide freezes tick zero and registers its input',()=>{
 let steps=0,registered=0;const scene={paused:true,input:{preUpdate(){registered++;}},sys:{events:new EventEmitter(),step(){steps++;}},tweens:{getDelta(){},gap:1000/240,maxLag:500,lagSkip:33}};
 const scheduler=installBrowserFixedProbe(scene);assert(scheduler.paused);assert.equal(registered,1);
 for(let i=0;i<100;i++)scene.sys.step(i*20,20);assert.equal(scheduler.tick,0);assert.equal(steps,0);
 scene.paused=false;scheduler.setPaused(false);scene.sys.step(5000,20);scene.sys.step(5017,20);assert.equal(scheduler.tick,1);assert.equal(steps,1);
});
