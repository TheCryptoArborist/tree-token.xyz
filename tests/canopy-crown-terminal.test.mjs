import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {bindR25Terminal} from '../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
const ticket=(seed=123)=>({runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed});
function attempt(fire){const f=fixture(),terminal=bindR25Terminal(f.p,ticket());f.s.fireHeld=fire;while(!f.p.halted&&f.p.tick<18000)f.p.step();assert(f.p.halted);const report=terminal.report;assert.equal(f.s.lives,0);assert.equal(f.s.sys.isActive(),false);assert.throws(()=>f.p.step(),/halted/);f.p.close();return report;}
test('complete no-input and held-fire attempts terminate reproducibly with unverified review results',()=>{
 for(const fire of [false,true]){const report=attempt(fire);assert.deepEqual(attempt(fire),report);assert.equal(report.result.terminal,'game-over');assert.equal(report.result.trusted,false);assert.equal(report.result.reviewOnly,true);assert.equal(report.result.startingLives,3);assert.equal(report.result.continues,0);assert.equal(report.journal,null);assert(report.terminalTick>0);if(fire){assert(report.result.score>0);assert(report.result.shotsHit>0);}else assert.equal(report.result.score,0);}
});
test('first terminal snapshot is immutable and later timers and duplicate endings cannot change it',()=>{
 const f=fixture(),terminal=bindR25Terminal(f.p,ticket());let late=false;
 f.s.time.delayedCall(0,()=>{f.s.lives=0;f.s.run.score=12.6;f.s.endRun();late=true;});
 f.s.time.delayedCall(0,()=>{late=true;f.s.run.score=9999;});f.p.step();assert.equal(late,false);assert.equal(terminal.report.result.score,13);assert.equal(f.p.halted,true);
 const first=terminal.report;assert.throws(()=>{first.result.score=123;},TypeError);f.s.run.score=555;f.s.endRun();assert.equal(terminal.report,first);assert.equal(first.result.score,13);assert.throws(()=>f.p.step(),/halted/);f.p.close();
});
test('fresh-attempt binding rejects mismatched tickets, resumed state, duplicate bindings and premature endings',()=>{
 for(const bad of [{...ticket(),seed:456},{...ticket(),build:'wrong'}]){const f=fixture();assert.throws(()=>bindR25Terminal(f.p,bad));f.p.close();}
 const resumed=fixture({wave:1});assert.throws(()=>bindR25Terminal(resumed.p,ticket()),/fresh matching/);resumed.p.close();
 const f=fixture(),terminal=bindR25Terminal(f.p,ticket());assert.throws(()=>bindR25Terminal(f.p,ticket()),/fresh/);assert.throws(()=>f.s.endRun(),/Premature/);assert.throws(()=>f.s.endRun(true),/Premature/);assert.equal(terminal.report,null);assert.equal(f.p.halted,false);f.s.lives=0;f.s.run.score=NaN;assert.throws(()=>f.s.endRun(),/Invalid terminal counters/);assert.equal(terminal.report,null);f.p.close();
});
test('capture final-life timer reaches the shared terminal handler with no reserve or future raid',()=>{
 const f=fixture(),terminal=bindR25Terminal(f.p,ticket());f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};f.s.lives=1;f.s.beginRootSnare();
 let captureAt;while(!f.p.halted&&f.p.tick<600){f.p.step();if(!f.s.player.active&&captureAt===undefined)captureAt=f.s.time.now;}
 assert(f.p.halted);assert(terminal.report.terminalTick*1000/60>=captureAt+750);assert.equal(terminal.report.result.terminal,'game-over');assert.equal(f.s.player.active,false);assert.throws(()=>f.p.step(),/halted/);f.p.close();
});
test('controlled ten-wave campaign traverses both bonuses and reaches the real victory transition',()=>{
 const f=fixture(),terminal=bindR25Terminal(f.p,ticket()),waves=new Set(),bonuses=new Set();
 // Lifecycle coverage, not a valid player replay: force invulnerability, kills and collection.
 f.s.invincible=true;
 while(!f.p.halted&&f.p.tick<60000){
  f.p.step();if(f.p.halted)break;waves.add(f.s.run.wave);
  if(f.s.challenge)bonuses.add('challenge');if(f.s.windfall)bonuses.add('windfall');
  for(const enemy of [...f.s.enemies.getChildren()])f.s.hitEnemy(enemy,100,false);
  for(const item of [...f.s.pickups.getChildren()])f.s.collectPickup(item);
  for(const item of [...f.s.bonusObjects.getChildren()])if(item.getData('bonusKind')==='seed')f.s.touchWindfall(item);
 }
 assert(f.p.halted);assert.equal(waves.size,10);assert.deepEqual([...bonuses].sort(),['challenge','windfall']);assert.equal(terminal.report.result.terminal,'campaign-complete');assert.equal(terminal.report.result.wave,9);assert(terminal.report.result.score>0);assert.equal(terminal.report.result.trusted,false);assert.throws(()=>f.p.step(),/halted/);f.p.close();
});
