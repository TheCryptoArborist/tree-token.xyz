import {test} from 'node:test';import assert from 'node:assert/strict';
import {createAttemptRecorder} from '../treeforce89/frontend/tournament/attempt-recorder.mjs';
import {inspectInputSequence} from '../scripts/canopy-crown/replay-input-sequence.mjs';
const ticket={runId:'12345678-abcd-4abc-8abc-123456789abc',eventId:'canopy-crown-89-2026-12',packageSha256:'a'.repeat(64),seed:123};
test('browser recorder compresses ordered controls bound to the issued attempt',async()=>{
 const r=createAttemptRecorder(ticket),row={tick:1,event:{type:'key',key:'Z',down:true}};r.record(row);row.event.key='ESC';r.record({tick:2,event:{type:'key',key:'Z',down:false}});
 const e=await r.finish({ticks:3,score:0});const inspected=inspectInputSequence(Buffer.from(e.payload,'base64'),{encoding:'gzip',ticket});assert.equal(inspected.valid,true);assert.equal(inspected.envelope.inputs[0].event.key,'Z');assert.equal(e.claimedScore,0);
 assert.equal(inspectInputSequence(Buffer.from(e.payload,'base64'),{encoding:'gzip',ticket:{...ticket,seed:124}}).valid,false);
 await assert.rejects(r.finish({ticks:3,score:0}),/unavailable/);assert.throws(()=>r.record(row),/unavailable/);
});
test('recording fails closed on overflow, backward ticks and incomplete terminal range',async()=>{
 const r=createAttemptRecorder(ticket);for(let i=0;i<16;i++)r.record({tick:1,event:{type:'pause',paused:true}});
 assert.throws(()=>r.record({tick:1,event:{type:'pause',paused:false}}),/budget/);await assert.rejects(r.finish({ticks:1,score:0}),/unavailable/);
 const q=createAttemptRecorder(ticket);q.record({tick:2,event:{type:'key',key:'Z',down:true}});assert.throws(()=>q.record({tick:1,event:{}}),/tick/);
 const p=createAttemptRecorder(ticket);p.record({tick:2,event:{}});await assert.rejects(p.finish({ticks:1,score:0}),/terminal/);
 assert.throws(()=>createAttemptRecorder({...ticket,seed:-1}),/ticket/);
});
