import test from 'node:test';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
import {installRecordedHudControls} from '../treeforce89/frontend/tournament/recorded-hud-controls.mjs';
import {createTouchbarActionProbe} from '../treeforce89/frontend/tournament/touchbar-action-probe.mjs';
test('canvas Auto Fire, Shield and hold/release are applied once and recorded in order',()=>{
 const rows=[],calls=[],scene={autoButtonBg:new EventEmitter(),pruneButtonBg:new EventEmitter(),fireButtonBg:new EventEmitter(),input:new EventEmitter(),sys:{events:new EventEmitter()},toggleAutoFire(){calls.push('auto')},prune(){calls.push('shield')},fire(){calls.push('fire')}};
 for(const key of ['autoButtonBg','pruneButtonBg','fireButtonBg'])scene[key].on('pointerdown',()=>{throw Error('unrecorded native callback')});
 scene.mobileActionProbe=createTouchbarActionProbe(scene,{onApplied:r=>rows.push(r)});installRecordedHudControls(scene);
 scene.autoButtonBg.emit('pointerdown',{id:0});scene.pruneButtonBg.emit('pointerdown',{id:0});scene.fireButtonBg.emit('pointerdown',{id:0});assert.deepEqual(calls,[]);
 scene.mobileActionProbe.flush(7);assert.deepEqual(calls,['auto','shield','fire']);assert.equal(scene.fireHeld,true);
 scene.input.emit('pointerupoutside',{id:0});scene.mobileActionProbe.flush(8);assert.equal(scene.fireHeld,false);assert.deepEqual(rows.map(r=>[r.tick,r.event.action]),[[7,'auto'],[7,'shield'],[7,'down'],[8,'up']]);
 scene.paused=true;scene.autoButtonBg.emit('pointerdown',{id:0});scene.mobileActionProbe.flush(9);assert.equal(rows.length,4);
 scene.sys.events.emit('shutdown');
});
