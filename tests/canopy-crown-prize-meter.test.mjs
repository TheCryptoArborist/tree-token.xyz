import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prizeProgress} from '../scripts/canopy-crown/prize-meter.mjs';
test('entry meter handles minimum, payout thresholds and uncapped growth',()=>{
 for (const [entries,target,pool] of [[0,7,28],[1,7,28],[6,7,28],[7,25,100],[24,25,100],[25,50,200],[49,50,200],[50,100,400],[99,100,400],[100,200,800],[250,300,1200]]) {
  const p=prizeProgress(entries);assert.equal(p.target,target);assert.equal(p.targetPool,pool);assert.equal(p.remaining,target-entries);
 }
 const points=prizeProgress(25).points;
 assert.deepEqual(points.map(p=>p.reached),[true,true,false,false]);
 assert.deepEqual(points.map(p=>p.places),[1,2,3,3]);
});
test('invalid counts do not produce misleading meter values',()=>{
 for (const n of [-1,NaN,Infinity,1.5,'25']) assert.throws(()=>prizeProgress(n),RangeError);
});
