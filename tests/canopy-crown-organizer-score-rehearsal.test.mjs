import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrganizerScoreRehearsal} from '../scripts/canopy-crown/organizer-score-rehearsal.mjs';
import {BUILD} from '../scripts/canopy-crown/domain.mjs';
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='b'.repeat(64),opensAt=Date.parse('2026-12-10T12:00:00Z'),expiresAt=opensAt+3600000;
function setup(initial=null){
 let now=opensAt+1000,authorized=true,state=initial,reads=0,commits=0;
 const rpc=async(name,args)=>name==='arcade_growth_read_session_v1'?{wallet,origin:args.p_origin,revoked:false,expiresAt:new Date(expiresAt+1000).toISOString()}:authorized;
 const handler=createOrganizerScoreRehearsal({rpc,opensAt,expiresAt,clock:()=>now,profile:{engineSha256:BUILD.engine,packageSha256:'a'.repeat(64),protocol:'canopy-ordered-input-candidate-1'},winnerVerifier:async()=>{throw Error('unexpected replay');},storeForOwner:owner=>{assert.equal(owner,wallet);return {read:async()=>{reads++;return structuredClone(state);},commit:async(old,next)=>{assert.equal(old.version,state?.version||0);state=structuredClone(next);commits++;}};}});
 const call=async(action='status',body={},headers={},urlOrigin=origin)=>{const res=await handler(new Request(urlOrigin+'/?action='+action,{method:action==='status'?'GET':'POST',headers:{origin:urlOrigin,authorization:'Bearer '+token,'content-type':'application/json',...headers},...(action==='status'?{}:{body:JSON.stringify(body)})}));return {status:res.status,body:await res.json()};};
 return {call,get state(){return state;},get reads(){return reads;},get commits(){return commits;},revoke:()=>authorized=false,expire:()=>now=expiresAt};
}
test('only authenticated organizers can touch the rehearsal store',async()=>{
 const h=setup();assert.equal((await h.call('status',{}, {authorization:''})).status,401);assert.equal(h.reads,0);
 h.revoke();assert.equal((await h.call()).status,403);assert.equal(h.reads,0);
});
test('fresh organizer run is isolated, test-labeled and has no money or awards',async()=>{
 const h=setup(),started=await h.call('start',{build:BUILD.engine});assert.equal(started.status,200,JSON.stringify(started));assert.equal(started.body.rehearsal,true);assert.equal(started.body.officialEntry,false);assert.match(started.body.capability,/^[a-f0-9]{64}$/);
 assert.equal(h.state.runs.length,1);assert.equal(h.state.entries[0].rehearsal,true);assert.equal(h.state.intents.length,0);assert.equal(h.state.grants.length,0);assert.equal(h.state.settlements.length,0);
 const status=await h.call();assert.equal(status.body.capabilities.payments,false);assert.equal(status.body.capabilities.awards,false);assert(!JSON.stringify(status.body).includes(started.body.capability));
});
test('all payment, result-approval, payout and reward actions are closed',async()=>{
 const h=setup();for(const action of ['intent','confirm','review','finalize','settle','retry-awards','cancel','incident','disqualify','setup'])assert.equal((await h.call(action)).status,409,action);assert.equal(h.reads,0);assert.equal(h.commits,0);
});
test('expiry, preview hosts and foreign origins deny access before storage',async()=>{
 const h=setup();assert.equal((await h.call('status',{}, {},'https://draft.netlify.app')).status,403);assert.equal((await h.call('status',{}, {origin:'https://evil.example'})).status,403);h.expire();assert.equal((await h.call()).status,403);assert.equal(h.reads,0);
});
test('wrong run capability cannot save evidence',async()=>{
 const h=setup(),start=await h.call('start',{build:BUILD.engine});const saved=await h.call('evidence',{runId:start.body.runId,capability:'c'.repeat(64),evidence:{}});assert.equal(saved.status,403);assert.equal(h.commits,1);
});

test('an official or mismatched ledger cannot be reused as rehearsal state',async()=>{
 for(const state of [{version:0},{version:0,rehearsal:{owner:wallet,expiresAt:expiresAt+1}},{version:0,rehearsal:{owner:'0x'+'c'.repeat(64),expiresAt}}]){
  const h=setup(state),result=await h.call();assert.equal(result.status,503);assert.equal(result.body.error,'rehearsal-unavailable');assert.equal(h.commits,0);
 }
});
