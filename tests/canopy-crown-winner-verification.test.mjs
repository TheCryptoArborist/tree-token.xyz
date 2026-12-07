import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {gunzipSync,gzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {createService} from '../scripts/canopy-crown/service.mjs';import {initialState,transition,BUILD,CrownError} from '../scripts/canopy-crown/domain.mjs';
import {createWinnerVerifier} from '../scripts/canopy-crown/winner-verification.mjs';import {ENVELOPE_PROTOCOL} from '../scripts/canopy-crown/replay-envelope.mjs';
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),organizer='0x'+'c'.repeat(64),cap='c'.repeat(64),id='12345678-abcd-4abc-8abc-123456789abc',now=Date.parse('2026-12-07T18:00:00Z');
const sha=v=>createHash('sha256').update(v).digest('hex');
const profile={protocol:ENVELOPE_PROTOCOL,engineSha256:BUILD.engine,packageSha256:'a'.repeat(64)};
const capture=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-earned-run.json.gz')));
function evidence(score=11945){return {encoding:'gzip-base64',claimedScore:score,payload:gzipSync(JSON.stringify({protocol:profile.protocol,runId:id,eventId:'canopy-crown-89-2026-12',packageSha256:profile.packageSha256,seed:123,ticks:capture.trace.length,inputs:capture.appliedInputs})).toString('base64')};}
function request(action,body,role){return new Request(origin+'/api/canopy-crown?action='+action,{method:'POST',headers:{origin,'content-type':'application/json',...(role?{authorization:'Bearer '+role}:{})},body:JSON.stringify(body)});}
function setup(){
 let state=initialState(),calls=0,fail=false;state.entries.push({wallet,disqualified:false});
 state=transition(state,'start',{build:BUILD.engine},{wallet,now,id,eligible:true,origin,capabilityHash:sha(cap),replay:{...profile,seed:123}}).state;
 const verifier=createWinnerVerifier(profile);
 const deps={origins:[origin],clock:()=>now+1000,preview:true,capabilities:{scoring:true,winnerVerification:true,payments:false,awards:false},authenticate:async req=>({wallet:req.headers.get('authorization')==='Bearer organizer'?organizer:wallet}),isOrganizer:async a=>a.wallet===organizer,
  winnerVerifier:{...verifier,verify:async run=>{calls++;if(fail)return {version:verifier.version,evidenceHash:run.evidenceHash,packageSha256:profile.packageSha256,reviewOnly:true,status:'pending',reason:'verification-unavailable'};return verifier.verify(run);}},
  store:{read:async()=>structuredClone(state),commit:async(old,next)=>{if(old.version!==state.version)throw new CrownError('version-conflict',409);state=next;}}};
 const service=createService(deps);
 return {deps,service,get state(){return state},get calls(){return calls},set fail(v){fail=v},submit:e=>service(request('evidence',{runId:id,capability:cap,evidence:e})),verify:(role='organizer',extra={})=>service(request('verify-score',{runId:id,expectedVersion:state.version,...extra},role))};
}
test('organizer verifies stored evidence, caches result, and does not approve or pay',async()=>{
 const h=setup();assert.equal((await h.submit(evidence())).status,200);assert.equal(h.calls,0);
 // PostgreSQL jsonb may reorder keys without changing the saved evidence.
 h.state.runs[0].evidence=Object.fromEntries(Object.entries(h.state.runs[0].evidence).reverse());
 const response=await h.verify();assert.equal(response.status,200);const data=await response.json();
 assert.equal(h.state.runs[0].winnerCheck.status,'matched');assert.equal(h.state.runs[0].winnerCheck.computedScore,11945);
 assert.equal(h.state.runs[0].review,'pending');assert.equal(h.state.runs[0].validation.valid,false);assert.equal(h.state.settlements.length,0);assert.equal(h.state.grants.length,0);
 assert(!JSON.stringify(data).includes(evidence().payload));assert(!data.view.organizer.runs[0].evidence);
 const version=h.state.version;assert.equal((await h.verify()).status,200);assert.equal(h.calls,1);assert.equal(h.state.version,version);
 const approve=await h.service(request('review',{runId:id,decision:'verified',reason:'Looks good',expectedVersion:version},'organizer'));assert.equal(approve.status,400);
});
test('verification requires organizer, capability flag and current version; client score/evidence fields are refused',async()=>{
 const h=setup();await h.submit(evidence());assert.equal((await h.verify('player')).status,403);
 assert.equal((await h.service(request('verify-score',{runId:id,expectedVersion:h.state.version}))).status,401);
 assert.equal((await h.verify('organizer',{expectedVersion:0})).status,409);
 assert.equal((await h.verify('organizer',{score:999999})).status,400);
 assert.equal((await h.verify('organizer',{evidence:evidence(999999)})).status,400);
 h.deps.capabilities.winnerVerification=false;assert.equal((await h.verify()).status,409);assert.equal(h.calls,0);
});
test('forged stored score is rejected and infrastructure failure stays pending for retry',async()=>{
 const h=setup();await h.submit(evidence(999999));assert.equal((await h.verify()).status,200);assert.equal(h.state.runs[0].winnerCheck.reason,'score-mismatch');assert.equal(h.state.runs[0].review,'pending');
 const retry=setup();await retry.submit(evidence());retry.fail=true;await retry.verify();assert.equal(retry.state.runs[0].winnerCheck.status,'pending');retry.fail=false;await retry.verify();assert.equal(retry.calls,2);assert.equal(retry.state.runs[0].winnerCheck.status,'matched');
});
test('receipt rejects changed binding, malformed compression and attempts to replace stored evidence',async()=>{
 const h=setup(),bad=evidence();bad.payload='not-base64';assert.equal((await h.submit(bad)).status,400);
 const changed=JSON.parse(gunzipSync(Buffer.from(evidence().payload,'base64')));changed.seed=124;
 assert.equal((await h.submit({...evidence(),payload:gzipSync(JSON.stringify(changed)).toString('base64')})).status,400);
 assert.equal((await h.submit(evidence())).status,200);assert.equal((await h.submit(evidence(999))).status,409);assert.equal(h.calls,0);
});

test('mobile initial Auto Fire is replayed as an ordered action, not an assumed device setting',async()=>{
 const mobile=JSON.parse(gunzipSync(fs.readFileSync('tests/fixtures/canopy-browser/fixed-touch.json.gz')));
 const h=setup();const inputs=[{tick:1,event:{type:'touchbar',action:'auto'}},...mobile.appliedInputs];
 const e={encoding:'gzip-base64',claimedScore:mobile.result.score,payload:gzipSync(JSON.stringify({protocol:profile.protocol,runId:id,eventId:'canopy-crown-89-2026-12',packageSha256:profile.packageSha256,seed:123,ticks:mobile.trace.length,inputs})).toString('base64')};
 assert.equal((await h.submit(e)).status,200);assert.equal((await h.verify()).status,200);assert.equal(h.state.runs[0].winnerCheck.status,'matched');assert.equal(h.state.runs[0].winnerCheck.computedScore,mobile.result.score);
});
