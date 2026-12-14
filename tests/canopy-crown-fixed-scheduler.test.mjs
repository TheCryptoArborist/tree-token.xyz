import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixedScheduler} from '../treeforce89/frontend/tournament/fixed-scheduler.mjs';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
function attempt(rate,pause=false){
 const f=fixture({inputHarness:createR25InputProbe()}),states=[];
 const terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
 const scheduler=createFixedScheduler({step(frame){
  f.p.stepRecordedFrame(frame,frame.tick===3?[{type:'key',key:'Z',down:true}]:[]);
  states.push([f.s.run.score,f.s.lives,f.s.waveSpawned,f.s.player.x,f.s.player.y,f.s.enemies.getChildren().map(e=>[e.x,e.y,e.hp]),f.s.bullets.getChildren().map(b=>[b.x,b.y])]);
  return !f.p.halted;
 }});
 try{
  if(rate){scheduler.render(0);let offset=0;for(let i=1;i<=rate*60&&!scheduler.stopped;i++){
   if(pause&&i===rate*3){const before=scheduler.tick;scheduler.setPaused(true);scheduler.render(3_000_000);scheduler.render(8_000_000);assert.equal(scheduler.tick,before);scheduler.setPaused(false);offset=5_000_000;scheduler.render(Math.round((i-1)*1e6/rate)+offset);}
   scheduler.render(Math.round(i*1e6/rate)+offset);
  }}else while(!scheduler.stopped)scheduler.replay(60);
  assert(scheduler.stopped);return {states,result:terminal.report.result,time:f.s.time.now,tick:scheduler.tick};
 }finally{f.p.close();}
}
test('shared schedule reproduces complete diagnostic attempts at 30/60/120/144 Hz and replay',()=>{
 const expected=attempt(null);for(const rate of [30,60,120,144])assert.deepEqual(attempt(rate),expected);
 assert.deepEqual(attempt(60,true),expected);
});
test('scheduler retains fractional tick credit across rendering and pause',()=>{
 const frames=[],s=createFixedScheduler({step:f=>frames.push(f)});s.render(0);s.render(10000);s.setPaused(true);s.render(20000);s.render(1000000);s.setPaused(false);s.render(1000000);s.render(1006667);
 assert.equal(s.tick,1);assert.deepEqual(frames[0],{tick:1,now:1000/60,delta:1000/60,wallTime:16});assert(Object.isFrozen(frames[0]));
});
test('backlogs and callback failures stop the scheduler without silently dropping ticks',()=>{
 const s=createFixedScheduler({step(){}});s.render(0);assert.throws(()=>s.render(250001),/backlog/);assert.throws(()=>s.render(250002),/unavailable/);
 const bad=createFixedScheduler({step(){throw Error('failed callback');}});assert.throws(()=>bad.replay(),/failed callback/);assert.throws(()=>bad.replay(),/unavailable/);
});
test('scheduler rejects invalid, mixed, reentrant and over-budget execution',()=>{
 const s=createFixedScheduler({step(){}});for(const n of [-1,NaN,1.2])assert.throws(()=>s.render(n),/timestamp/);s.render(10);assert.throws(()=>s.render(9),/timestamp/);assert.throws(()=>s.replay(),/mix/);
 const r=createFixedScheduler({step(){}});assert.throws(()=>r.replay(601),/batch/);for(let i=0;i<360;i++)r.replay(600);assert.throws(()=>r.replay(),/budget/);
 const nested=createFixedScheduler({step(){nested.replay();}});assert.throws(()=>nested.replay(),/unavailable/);
});
test('bounded rendering stalls preserve every derived gameplay clock',()=>{
 const rendered=[],replayed=[];
 const s=createFixedScheduler({step:f=>rendered.push(f)}),r=createFixedScheduler({step:f=>replayed.push(f)});
 for(const now of [0,1000,17000,267000,300000,499000,500000,750000,1000000])s.render(now);
 r.replay(60);assert.deepEqual(rendered,replayed);
});
