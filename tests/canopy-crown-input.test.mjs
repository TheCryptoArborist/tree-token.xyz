import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './helpers/canopy-combat-fixture.mjs';
import {createR25InputProbe} from '../treeforce89/frontend/tournament/r25-input-probe.mjs';
import {bindR25Terminal} from '../treeforce89/frontend/tournament/r25-terminal.mjs';
import {BASE_ENGINE} from '../scripts/canopy-crown/game-runtime.mjs';
const key=(name,down)=>({type:'key',key:name,down});
const pointer=(action,id,x,y,device='touch')=>({type:'pointer',action,id,x,y,device,button:0});
const pad=(axes=[0],pressed=[])=>({type:'pad',axes,buttons:Array.from({length:16},(_,i)=>pressed.includes(i))});
function setup(){const inputHarness=createR25InputProbe(),f=fixture({inputHarness});return {...f,inputHarness};}
test('keyboard movement uses original update timing and repeat down does not duplicate key events',()=>{
 const f=setup();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};f.p.step([key('RIGHT',true)]);assert.equal(f.s.player.x,240);f.p.step();assert(f.s.player.x>240);
 f.s.lastShot=-1000;const fired=f.s.run.shotsFired;f.p.step([key('Z',true),key('Z',true)]);assert.equal(f.s.run.shotsFired,fired+1);assert.equal(f.s.fireHeld,true);
 f.p.step([key('Z',false),key('RIGHT',false)]);assert.equal(f.s.fireHeld,false);f.p.step();assert.equal(f.s.player.body.velocity.x,0);f.p.close();
});
test('mouse fire and touch dragging retain distinct semantics and pointer ownership',()=>{
 const f=setup();f.s.updateWaves=()=>{};f.s.lastShot=-1000;f.p.step([pointer('down',0,240,300,'mouse')]);assert.equal(f.s.fireHeld,true);assert.equal(f.s.run.shotsFired,1);assert.equal(f.s.dragging,false);f.p.step([pointer('up',0,240,300,'mouse')]);assert.equal(f.s.fireHeld,false);
 f.p.step([pointer('down',1,100,400),pointer('down',2,200,400)]);assert.equal(f.s.dragPointerId,1);f.p.step([pointer('move',2,400,400)]);assert.equal(f.s.player.x,240);
 f.p.step([pointer('move',1,400,400)]);assert.equal(f.s.player.x,445);f.p.step([pointer('move',1,-1000,400)]);assert.equal(f.s.player.x,35);
 f.p.step([pointer('out',1,-1000,400)]);assert.equal(f.s.dragging,false);assert.equal(f.s.dragPointerId,-1);f.p.close();
});
test('pause freezes timer elapsed, tweens and physics while scene clock advances, then resumes',()=>{
 const f=setup();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};let calls=0;f.s.time.delayedCall(100,()=>calls++);const target={x:0};f.s.tweens.add({targets:target,x:100,duration:500});f.p.step([key('RIGHT',true)]);f.p.step();
 f.p.step([key('ESC',true)]);assert(f.s.paused);const x=f.s.player.x,tweenX=target.x,now=f.s.time.now;
 for(let i=0;i<120;i++)f.p.step();assert.equal(f.s.player.x,x);assert.equal(target.x,tweenX);assert.equal(calls,0);assert(f.s.time.now>now);assert(f.s.physics.world.isPaused);
 f.p.step([key('ESC',false),key('ESC',true)]);assert.equal(f.s.paused,false);assert.equal(f.s.time.paused,false);assert.equal(f.s.tweens.paused,false);
 for(let i=0;i<10;i++)f.p.step();assert.equal(calls,1);assert(f.s.player.x>x);assert(target.x>tweenX);f.p.close();
});
test('controller deadzone, shield chord and start edge use original controller processing',()=>{
 const f=setup();f.s.updateWaves=()=>{};f.s.updateEnemies=()=>{};f.p.step([pad([.45])]);assert.equal(f.s.player.body.velocity.x,0);f.p.step([pad([.46])]);assert(f.s.player.body.velocity.x>0);
 f.s.stage=1;f.s.applyStage(false);f.s.pruneCharge=100;f.s.lastShot=-1000;f.p.step([pad([0],[0,1])]);assert.equal(f.s.stage,0);assert.equal(f.s.pruneCharge,0);assert.equal(f.s.run.shotsFired,0);
 f.p.step([pad([0],[9])]);assert(f.s.paused);f.p.step([pad([0],[9])]);assert(f.s.paused);f.p.step([pad([0],[])]);f.p.step([pad([0],[9])]);assert.equal(f.s.paused,false);
 f.p.step([{type:'pad',axes:null,buttons:null}]);assert.equal(f.s.controllerFireHeld,false);f.p.close();
});
test('auto-pause is idempotent and guide overlay resumes through its original button handler',()=>{
 const f=setup();f.s.autoPause();f.s.autoPause();assert(f.s.paused);f.s.togglePause(true);assert(f.s.paused);
 const button=f.s.pauseOverlay.children.find(o=>o.listenerCount('pointerdown')>0);assert(button);button.emit('pointerdown');assert.equal(f.s.paused,false);assert.equal(f.inputHarness.environment.localStorage.getItem('treeforce89_mobile_visual_guide_v2'),'1');f.p.close();
});
test('invalid input batches and debug keys fail before applying any events',()=>{
 const h=createR25InputProbe();let calls=0;h.input.keyboard.addKey('Z').on('down',()=>calls++);
 for(const invalid of [key('BACKTICK',true),{type:'pad',axes:[NaN],buttons:[]},pointer('move',4,0,0),{...key('Z',true),score:99}])assert.throws(()=>h.dispatch([key('Z',true),invalid]));
 assert.equal(calls,0);assert.equal(h.input.keyboard.addKey('Z').isDown,false);
 const f=setup();assert.throws(()=>f.p.step([key('BACKTICK',true)]));assert.throws(()=>f.p.step(),/failed/);f.p.close();
});
test('input-driven complete attempts repeat their terminal result without changing globals',()=>{
 const originalNavigator=globalThis.navigator,originalMouse=globalThis.MouseEvent;
 function run(){const f=setup(),terminal=bindR25Terminal(f.p,{runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',build:BASE_ENGINE,seed:123});
  while(!f.p.halted&&f.p.tick<18000){const tick=f.p.tick+1;const events=tick===15?[key('Z',true)]:tick===300||tick===420?[key('ESC',false),key('ESC',true)]:[];f.p.step(events);}
  assert(f.p.halted);const result=terminal.report;assert(result.result.shotsFired>0);f.p.close();return result;
 }
 assert.deepEqual(run(),run());assert.equal(globalThis.navigator,originalNavigator);assert.equal(globalThis.MouseEvent,originalMouse);
});
