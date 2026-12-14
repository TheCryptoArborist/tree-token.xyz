import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createReplayValidator, inspectReplay, evidenceDigest, REPLAY_PROTOCOL, REPLAY_LIMITS} from '../scripts/canopy-crown/replay-validation.mjs';
import {initialState, transition, BUILD} from '../scripts/canopy-crown/domain.mjs';
import {createService} from '../scripts/canopy-crown/service.mjs';
import {createHash} from 'node:crypto';
const profile={protocol:REPLAY_PROTOCOL,packageSha256:'a'.repeat(64),engineSha256:'b'.repeat(64)};
const wallet='0x'+'a'.repeat(64),origin='https://tree-token.xyz',now=Date.parse('2026-12-07T18:00:00Z');
const run={id:'run-1',eventId:'canopy-crown-89-2026-12',wallet,build:BUILD.engine,replay:{...profile,seed:42}};
const evidence=()=>({protocol:REPLAY_PROTOCOL,runId:run.id,eventId:run.eventId,packageSha256:profile.packageSha256,seed:42,ticks:600,inputs:[[0,0,0,0,0],[20,-127,1,0,0],[60,127,0,1,0]]});
// This deliberately small stub tests the trust boundary, NOT r25 physics or parity.
const executor=(replay)=>({...profile,replay});
const result=()=>({packageSha256:profile.packageSha256,engineSha256:profile.engineSha256,ticks:600,score:1200,terminal:'game-over',startingLives:3,continues:0,debug:false});

test('well-formed input is not proof; unconfigured production validator cannot accept any score',async()=>{
 const e=evidence(),hash=evidenceDigest(e);
 assert.equal(inspectReplay(run,e,hash,profile).valid,false);
 assert.equal((await createReplayValidator({profile})(run,e,hash)).reason,'r25-replay-executor-unavailable');
 assert.equal((await createReplayValidator()(run,e,hash)).valid,false);
 for(const payload of [{score:999999,valid:true}, {gameplayReview:{score:123,trusted:true}}, {...e,score:10}, {...e,validation:{valid:true}}]){
  assert.equal((await createReplayValidator({profile})(run,payload,evidenceDigest(payload))).valid,false);
 }
});
test('reject other runs, packages, seeds, malformed controls and excessive work before executor',async()=>{
 let calls=0;const validate=createReplayValidator({profile,executor:executor(async()=>{calls++;return result();})});
 const cases=[{runId:'other'},{eventId:'other'},{packageSha256:'c'.repeat(64)},{seed:43},
  {ticks:0},{ticks:REPLAY_LIMITS.maxTicks+1},{inputs:[]},{inputs:[[1,0,0,0,0]]},
  {inputs:[[0,128,0,0,0]]},{inputs:[[0,0,true,0,0]]},{inputs:[[0,0,0,0,0],[0,1,0,0,0]]},
  {inputs:[[0,0,0,0,0],[600,0,0,0,0]]},{inputs:[[0,0,0,0,0,90000]]},
  {inputs:[[0,0,0,0,0],[1,0,0,0,0],[0,0,0,0,0]]}];
 for(const delta of cases){const e={...evidence(),...delta};assert.equal((await validate(run,e,evidenceDigest(e))).valid,false,JSON.stringify(delta));}
 const e=evidence();assert.equal((await validate(run,e,'f'.repeat(64))).valid,false);
 assert.equal((await validate({...run,replay:undefined},e,evidenceDigest(e))).valid,false);
 assert.equal(calls,0);
});
test('validator uses only server executor score and copies identity from stored ticket',async()=>{
 const e=evidence();let received;
 const validate=createReplayValidator({profile,executor:executor(async input=>{received=input;input.inputs[0][1]=127;return result();})});
 const v=await validate(run,e,evidenceDigest(e));
 assert.equal(v.valid,true);assert.equal(v.score,1200);assert.equal(v.wallet,wallet);assert.equal(v.runId,run.id);
 assert.equal(v.method,REPLAY_PROTOCOL);assert.equal(received.startingLives,3);assert.equal(received.continues,0);
 assert(!Object.hasOwn(received,'score'));assert(!Object.hasOwn(received,'wallet'));assert.equal(e.inputs[0][1],0);
});
test('wrong executor, early completion, continuing, debugging, invalid scores and worker errors fail closed',async()=>{
 const e=evidence();
 for(const change of [{packageSha256:'c'.repeat(64)},{engineSha256:'c'.repeat(64)},{ticks:599},{terminal:'paused'},
   {continues:1},{startingLives:4},{debug:true},{score:-1},{score:NaN},{score:1.5},{score:Number.MAX_SAFE_INTEGER+1},{extra:true}]){
  const validate=createReplayValidator({profile,executor:executor(async()=>({...result(),...change}))});
  assert.equal((await validate(run,e,evidenceDigest(e))).valid,false);
 }
 assert.equal((await createReplayValidator({profile,executor:{...executor(()=>result()),packageSha256:'c'.repeat(64)}})(run,e,evidenceDigest(e))).valid,false);
 assert.equal((await createReplayValidator({profile,executor:executor(()=>{throw Error('worker failed');})})(run,e,evidenceDigest(e))).valid,false);
});
function request(action,body,auth=false){return new Request(origin+'/api/canopy-crown?action='+action,{method:'POST',headers:{origin,'Content-Type':'application/json',...(auth?{Authorization:'Bearer session'}:{})},body:JSON.stringify(body)});}
function serviceFixture(){
 let state=initialState(),calls=0,time=now;
 state.entries.push({wallet,disqualified:false});
 const handle=createService({origins:[origin],clock:()=>time,capabilities:{scoring:true},replayProfile:profile,
  authenticate:async()=>({wallet}),isOrganizer:async()=>false,eligibility:async()=>true,
  store:{read:async()=>state,commit:async(old,next)=>{assert.equal(old.version,state.version);state=next;}},
  validateRun:async()=>{calls++;return {valid:false,reason:'test-only'};}});
 return {handle,get state(){return state},get calls(){return calls},set time(t){time=t}};
}
test('service issues immutable server seed/package tickets and rejects client-selected seeds',async()=>{
 const h=serviceFixture();
 assert.equal((await h.handle(request('start',{build:BUILD.engine,seed:42},true))).status,400);
 const a=await (await h.handle(request('start',{build:BUILD.engine},true))).json();
 assert.equal(a.replay.packageSha256,profile.packageSha256);assert(Number.isSafeInteger(a.replay.seed));
 assert.deepEqual(a.replay,h.state.runs[0].replay);assert(!JSON.stringify(a).includes('capabilityHash'));
 assert.equal(h.state.runs[0].capabilityHash,createHash('sha256').update(a.capability).digest('hex'));
 const b=await (await h.handle(request('start',{build:BUILD.engine},true))).json();
 assert.notEqual(a.runId,b.runId);assert.notEqual(a.capability,b.capability);
});
test('duplicate evidence does not rerun expensive validation; changed, late and null submissions rejected first',async()=>{
 const h=serviceFixture(),a=await (await h.handle(request('start',{build:BUILD.engine},true))).json();
 const body={runId:a.runId,capability:a.capability,evidence:{fixture:'not-trusted'}};
 assert.equal((await h.handle(request('evidence',{...body,evidence:null}))).status,400);assert.equal(h.calls,0);
 assert.equal((await h.handle(request('evidence',body))).status,200);assert.equal(h.calls,1);
 assert.equal((await h.handle(request('evidence',body))).status,200);assert.equal(h.calls,1);
 assert.equal((await h.handle(request('evidence',{...body,evidence:{score:999}}))).status,409);assert.equal(h.calls,1);
 const b=await (await h.handle(request('start',{build:BUILD.engine},true))).json();h.time=Date.parse(h.state.endsAt);
 assert.equal((await h.handle(request('evidence',{...body,runId:b.runId,capability:b.capability}))).status,409);assert.equal(h.calls,1);
});
test('organizer cannot approve a replay-bound run with an old fixture or mismatched attestation',()=>{
 let s=initialState();s.entries.push({wallet,disqualified:false});
 s=transition(s,'start',{build:BUILD.engine},{wallet,now,id:run.id,eligible:true,origin,capabilityHash:'c'.repeat(64),replay:run.replay}).state;
 const good={valid:true,method:REPLAY_PROTOCOL,eventId:s.id,runId:run.id,wallet,build:BUILD.engine,evidenceHash:'d'.repeat(64),
  ...result(),seed:42};
 const received=validation=>transition(s,'evidence',{runId:run.id,evidence:{}},{wallet,now:now+1,id:'e',capabilityHash:'c'.repeat(64),evidenceHash:'d'.repeat(64),validation}).state;
 const approve=state=>transition(state,'review',{runId:run.id,decision:'verified',reason:'Replay reviewed',expectedVersion:state.version},{wallet,now:now+2,id:'review',organizer:true});
 for(const delta of [{method:undefined},{packageSha256:'e'.repeat(64)},{seed:43},{fixture:true},{ticks:0}])assert.throws(()=>approve(received({...good,...delta})),/authoritative-replay/);
 assert.equal(approve(received(good)).state.runs[0].score,1200);
});
