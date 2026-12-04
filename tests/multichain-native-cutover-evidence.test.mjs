import {test} from 'node:test';import assert from 'node:assert/strict';
import {createNativeCutoverEvidence} from '../scripts/multichain/native-cutover-evidence.mjs';
import {createNativeContinueComposition} from '../scripts/multichain/native-continue-composition.mjs';
const binding={runtimeDigest:'1'.repeat(64),databaseIdentity:'2'.repeat(64),inventoryDigest:'3'.repeat(64),fenceGeneration:7};
const valid=()=>({...binding,consistentSnapshot:true,allEntryPointsFenced:true,paymentsPaused:true,fenceState:'closed',activeWriters:0,unknownWriters:0,unresolvedPayments:0,reconciliationGeneration:7,observedAt:10000,validUntil:20000});
const make=(readObservation,extra={})=>createNativeCutoverEvidence({...binding,clock:()=>10000,readObservation,...extra});
test('keeps observation time, bounds expiry, freezes proof and reads each call',async()=>{let calls=0;const read=make(async input=>{calls++;assert.equal(input.fenceGeneration,7);return valid();});const a=await read();await read();assert.equal(calls,2);assert.equal(a.checkedAt,10000);assert.equal(a.expiresAt,15000);assert(Object.isFrozen(a));});
for(const [key,value] of Object.entries({runtimeDigest:'9'.repeat(64),databaseIdentity:'9'.repeat(64),inventoryDigest:'9'.repeat(64),fenceGeneration:6,reconciliationGeneration:6,consistentSnapshot:false,allEntryPointsFenced:false,paymentsPaused:false,fenceState:'open',activeWriters:1,unknownWriters:1,unresolvedPayments:1,observedAt:10001,validUntil:10000}))test('rejects '+key,async()=>{await assert.rejects(make(async()=>({...valid(),[key]:value}))());});
test('does not coerce counters or accept stale/overlong evidence',async()=>{for(const patch of [{activeWriters:'0'},{unknownWriters:null},{unresolvedPayments:-1},{observedAt:4999},{observedAt:5000},{validUntil:70001}])await assert.rejects(make(async()=>({...valid(),...patch}))());});
test('failure, slow reader and backwards clock cannot emit proof',async()=>{
 await assert.rejects(make(async()=>{throw Error('unavailable');})());
 let signal;await assert.rejects(make(async x=>{signal=x.signal;return new Promise(()=>{});},{timeoutMs:5})(),/timeout/);assert(signal.aborted);
 for(const end of [9999,15001]){let n=0;await assert.rejects(make(async()=>valid(),{clock:()=>n++?end:10000})(),/stale/);}
});
test('a fresh call rejects a reopened fence and an unresolved payment',async()=>{let o=valid();const read=make(async()=>o);await read();o={...o,fenceState:'open'};await assert.rejects(read());o={...valid(),unresolvedPayments:1};await assert.rejects(read());});
test('composition denies financial request on active writer without invoking legacy or shared service',async()=>{
 let writes=0;const service=async()=>{writes++;return {};};
 const gateway=createNativeContinueComposition({legacyHandler:service,readMode:async()=> 'shared',readCutover:make(async()=>({...valid(),activeWriters:1})),clock:()=>10000,authorization:{prepare:service,activate:service},recordPayment:service,recoverPayment:service,nativeOffer:service});
 const response=await gateway(new Request('https://tree-token.xyz/play/treeforce89/api/shared-continue-offer',{method:'POST',headers:{origin:'https://tree-token.xyz'}}));assert.equal(response.status,503);assert.equal(writes,0);
});
