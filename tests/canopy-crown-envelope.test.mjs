import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gzipSync,gunzipSync} from 'node:zlib';
import {inspectInputEnvelope,ENVELOPE_PROTOCOL,ENVELOPE_LIMITS as L} from '../scripts/canopy-crown/replay-envelope.mjs';
const ticket={runId:'run-1',eventId:'event-1',packageSha256:'a'.repeat(64),seed:123};
const envelope=(inputs=[])=>({protocol:ENVELOPE_PROTOCOL,...ticket,ticks:18418,inputs});
const key={type:'key',key:'Z',down:true};
const check=(e,options={})=>inspectInputEnvelope(Buffer.from(JSON.stringify(e)),{ticket,...options});

test('bounded envelope preserves full campaign inputs and never makes a score trusted',()=>{
 const inputs=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/campaign-inputs.json.gz')));
 const raw=Buffer.from(JSON.stringify(envelope(inputs)));
 for(const encoding of ['identity','gzip']){
  const result=inspectInputEnvelope(encoding==='gzip'?gzipSync(raw):raw,{ticket,encoding});
  assert(result.valid);assert.equal(result.trusted,false);assert.equal(result.reviewOnly,true);
  assert.deepEqual(result.envelope.inputs,inputs);assert(Object.isFrozen(result.envelope.inputs[0].event));
 }
});
test('byte, decompression, UTF-8, nesting and duplicate-key boundaries reject before replay',()=>{
 const reject=(body,options={})=>assert.equal(inspectInputEnvelope(body,{ticket,...options}).valid,false);
 reject({});reject(Buffer.alloc(L.compressedBytes+1),{encoding:'gzip'});reject(Buffer.alloc(L.decodedBytes+1));
 reject(gzipSync(Buffer.alloc(L.decodedBytes+1,32)),{encoding:'gzip'});
 reject(Buffer.from('broken'),{encoding:'gzip'});reject(Buffer.from([0xff]));reject(Buffer.from('[]'),{encoding:'br'});
 reject(Buffer.from('['.repeat(17)+'0'+']'.repeat(17)));
 reject(Buffer.from(JSON.stringify(envelope()).replace('"ticks":18418','"ticks":1,"t\\u0069cks":18418')));
 reject(Buffer.from('{'));reject(Buffer.from(JSON.stringify(envelope())),{ticket:undefined});
});
test('binding, schema and work budgets fail closed',()=>{
 for(const patch of [{seed:124},{runId:'other'},{eventId:'other'},{packageSha256:'b'.repeat(64)},{protocol:'old'},{score:999},{ticks:0},{ticks:L.ticks+1},{inputs:null}])assert.equal(check({...envelope(),...patch}).valid,false);
 assert.equal(check(envelope(Array.from({length:L.events+1},()=>({tick:1,event:key})))).reason,'event-budget');
 assert.equal(check(envelope(Array.from({length:17},()=>({tick:1,event:key})))).reason,'tick-event-budget');
 for(const inputs of [[{tick:0,event:key}],[{tick:18419,event:key}],[{tick:2,event:key},{tick:1,event:key}],[{tick:1,event:key,score:1}]])assert.equal(check(envelope(inputs)).valid,false);
});
test('all diagnostic devices retain order and strict field/value validation',()=>{
 const events=[key,{type:'pointer',action:'down',id:1,device:'touch',x:240,y:460,button:0},{type:'pad',axes:[-1,0],buttons:[true,false]},{type:'pad',axes:null,buttons:null},{type:'pause',paused:true},{type:'touchbar',action:'up'}];
 const e=envelope(events.map(event=>({tick:1,event})));assert.deepEqual(check(e).envelope.inputs,e.inputs);
 for(const event of [{...key,key:'BACKTICK'},{...key,down:1},{...key,extra:true},{...events[1],id:0},{...events[1],x:4097},{...events[1],x:null},{...events[2],axes:[2]},{...events[2],buttons:[1]},{...events[3],buttons:[]},{type:'pause',paused:1},{type:'touchbar',action:'debug'},{type:'score',value:999}])assert.equal(check(envelope([{tick:1,event}])).valid,false);
 assert(check(envelope()).valid); // A no-input attempt is legal format, not terminal proof.
});
test('candidate event and tick ceilings are inclusive without reordering same-tick edges',()=>{
 const inputs=Array.from({length:L.events},(_,i)=>({tick:i+1,event:{...key,down:i%2===0}}));
 assert(check({...envelope(inputs),ticks:L.ticks}).valid);
 const batch=Array.from({length:16},(_,i)=>({tick:L.ticks,event:{...key,down:i%2===0}}));
 const result=check({...envelope(batch),ticks:L.ticks});assert(result.valid);assert.deepEqual(result.envelope.inputs,batch);
});
