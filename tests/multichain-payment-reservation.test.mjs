import test from 'node:test';import assert from 'node:assert/strict';
import {createContinuePaymentReservation,createReservedContinueAttempt} from '../scripts/multichain/continue-payment-reservation.mjs';
test('invalid reservation input is denied before connecting to the database',async()=>{
 const reserve=createContinuePaymentReservation({pool:{connect:()=>assert.fail('database accessed')},sessionAdapter:{bind(){},lockSessionAndFlight(){}}});
 for(const input of [{},{sessionHash:'a'.repeat(64),nativeRunId:'grove-'+'b'.repeat(32),source:'other',requestId:'1'.repeat(36)}])await assert.rejects(reserve(input),/reference-required/);
});
test('downstream offer is called only after a committed new reservation',async()=>{
 const calls=[],input={source:'sui-native-tree'},offer={runId:'native'};
 const attempt=createReservedContinueAttempt({reserve:async value=>{assert.equal(value,input);calls.push('reserved');return {status:'reserved'};},openOffer:async value=>{assert.equal(value,offer);calls.push('offer');return {review:true};}});
 assert.deepEqual(await attempt(input,offer),{review:true});assert.deepEqual(calls,['reserved','offer']);
});
test('uncertain downstream result retains reservation and prevents retrying offer',async()=>{
 let reserved=false,calls=0;
 const attempt=createReservedContinueAttempt({reserve:async()=>{if(reserved)return {status:'existing'};reserved=true;return {status:'reserved'};},openOffer:async()=>{calls++;throw Error('response lost after commit');}});
 await assert.rejects(attempt({},{}),/response lost/);await assert.rejects(attempt({},{}),/pending-payment-review/);assert.equal(calls,1);assert.equal(reserved,true);
});
test('failed reservation never calls downstream service',async()=>{
 const attempt=createReservedContinueAttempt({reserve:async()=>{throw Error('conflict');},openOffer:()=>assert.fail('offer called')});await assert.rejects(attempt({},{}),/conflict/);
});
