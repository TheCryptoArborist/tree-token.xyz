import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync} from 'node:zlib';
import {inspectInputSequence} from '../scripts/canopy-crown/replay-input-sequence.mjs';
import {ENVELOPE_PROTOCOL} from '../scripts/canopy-crown/replay-envelope.mjs';
const ticket={runId:'test-run',eventId:'test-event',packageSha256:'a'.repeat(64),seed:123};
const check=inputs=>inspectInputSequence(Buffer.from(JSON.stringify({protocol:ENVELOPE_PROTOCOL,...ticket,ticks:216000,inputs})),{ticket});
const key=down=>({type:'key',key:'Z',down});
const pointer=(action,id=1,button=0)=>({type:'pointer',action,id,device:id===0?'mouse':'touch',x:240,y:460,button});
const pause=paused=>({type:'pause',paused});
const rows=(...events)=>events.map(event=>({tick:1,event}));

test('all saved normalized browser inputs preserve exact sequence, including complete campaign',()=>{
 for(const mode of ['earned-run','focus','touchbar','guide','background','campaign','controller','keyboard','touch','mixed']){
  const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-'+mode+'.json.gz')));
  const result=check(capture.appliedInputs);assert(result.valid,mode+': '+result.reason);
  assert.deepEqual(result.envelope.inputs,capture.appliedInputs);assert.equal(result.trusted,false);
 }
});
test('reject repeated presses and orphan movement while preserving cleanup and legitimate held endings',()=>{
 assert.equal(check(rows(key(true),key(true))).reason,'duplicate-key-down');
 assert.equal(check(rows(pointer('down'),pointer('down'))).reason,'duplicate-pointer-down');
 assert.equal(check(rows(pointer('move'))).reason,'pointer-move-without-down');
 assert.equal(check(rows(pointer('down',0,0),pointer('up',0,1))).reason,'pointer-ownership-mismatch');
 assert.equal(check(rows({type:'touchbar',action:'down'},{type:'touchbar',action:'down'})).reason,'duplicate-touchbar-down');
 assert(check(rows(key(false),pointer('up'),{type:'touchbar',action:'up'},key(true),pointer('down'))).valid);
 assert(check(rows(pointer('down',1),pointer('down',2),pointer('move',1),pointer('up',2))).valid);
});
test('pause edges must pair at one frozen tick and contain only cleanup until resume',()=>{
 assert.equal(check(rows(pause(false))).reason,'redundant-pause');
 assert.equal(check(rows(pause(true),pause(true))).reason,'redundant-pause');
 assert.equal(check(rows(pause(true))).reason,'unfinished-pause');
 assert.equal(check([{tick:1,event:pause(true)},{tick:2,event:pause(false)}]).reason,'tick-advanced-while-paused');
 for(const event of [key(true),pointer('down'),{type:'touchbar',action:'shield'},{type:'pad',axes:[1],buttons:[]}])assert.equal(check(rows(pause(true),event,pause(false))).reason,'active-input-while-paused');
 assert(check(rows(key(true),pause(true),key(false),pointer('up'),{type:'touchbar',action:'up'},{type:'pad',axes:null,buttons:null},pause(false))).valid);
});
test('normalized lifecycle events cannot be bypassed through raw keys, pad Start or pointer-out',()=>{
 assert.equal(check(rows({...key(true),key:'ESC'})).reason,'unnormalized-pause-key');
 assert.equal(check(rows({type:'pad',axes:[],buttons:Array.from({length:10},(_,i)=>i===9)})).reason,'unnormalized-controller-pause');
 assert.equal(check(rows(pointer('down'),pointer('out'))).reason,'unnormalized-pointer-out');
 assert.equal(check(rows({type:'key',key:'BACKTICK',down:true})).reason,'event-schema');
});
