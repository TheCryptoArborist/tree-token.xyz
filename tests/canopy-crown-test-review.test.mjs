import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {initialState} from '../scripts/canopy-crown/domain.mjs';import {createOrganizerScoreRehearsal} from '../scripts/canopy-crown/organizer-score-rehearsal.mjs';import {organizerScoreStores} from '../scripts/canopy-crown/organizer-score-storage.mjs';
const wallet='0x'+'a'.repeat(64),origin='https://tree-token.xyz',now=Date.now(),expiry=now+3600000;
async function setup(){
 const db=new PGlite();await db.exec('create schema private;create role anon;create role authenticated;create role service_role bypassrls;');for(const name of ['organizer-score-ledger','organizer-test-review'])await db.exec(fs.readFileSync('docs/canopy-crown/'+name+'.sql','utf8'));
 let allowed=true,reads=0,revokeOnCommit=false;
 const rpc=async(name,a)=>{if(name==='arcade_growth_read_session_v1')return {wallet,origin,revoked:false,expiresAt:new Date(expiry).toISOString()};if(name==='canopy_crown_organizer_v1'){reads++;return allowed&&!(revokeOnCommit&&reads>1);}
 return (await db.query(name.endsWith('read_v1')?'select public.canopy_crown_owner_rehearsal_read_v1($1,$2) as v':'select public.canopy_crown_owner_rehearsal_commit_v2($1,$2,$3,$4,$5) as v',name.endsWith('read_v1')?[a.p_owner,a.p_expires_at]:[a.p_owner,a.p_expires_at,a.p_expected_version,JSON.stringify(a.p_state),a.p_action])).rows[0].v;};
 const store=organizerScoreStores(rpc,expiry)(wallet),s=initialState();s.version=1;s.rehearsal={owner:wallet,expiresAt:expiry};s.runs=[{id:'matched',wallet,status:'received',review:'pending',evidenceHash:'a'.repeat(64),evidence:{claimedScore:43099},replay:{packageSha256:'b'.repeat(64)},winnerCheck:{status:'matched',computedScore:43099,evidenceHash:'a'.repeat(64),packageSha256:'b'.repeat(64)}},{id:'mismatch',wallet,status:'received',review:'pending',winnerCheck:{status:'rejected'}}];
 await store.commit({version:0},s,[],wallet,'start');
 const handler=createOrganizerScoreRehearsal({rpc,storeForOwner:organizerScoreStores(rpc,expiry),opensAt:now-1000,expiresAt:expiry,clock:()=>now,profile:{},winnerVerifier:{}});
 const call=async(body,auth=true)=>{const r=await handler(new Request(origin+'/?action=review-test',{method:'POST',headers:{origin,'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+'c'.repeat(64)}:{})},body:JSON.stringify(body)}));return {status:r.status,body:await r.json()};};
 return {db,store,call,revoke(){allowed=false;},revokeDuring(){reads=0;revokeOnCommit=true;}};
}
test('saved test approval/rejection persist with history, without official approval or financial effects',async()=>{
 const t=await setup();try{
 assert.equal((await t.call({runId:'matched',decision:'approved',reason:'Score matched in review',expectedVersion:1})).status,200);
 const a=await t.store.read();assert.equal(a.runs[0].testReview.decision,'approved');assert.equal(a.runs[0].review,'pending');assert.equal(a.runs[0].score,undefined);assert.deepEqual(a.grants,[]);assert.deepEqual(a.settlements,[]);assert.equal(a.final,null);
 assert.equal((await t.call({runId:'mismatch',decision:'rejected',reason:'Missing Auto Fire recording',expectedVersion:2})).status,200);
 assert.equal((await t.call({runId:'matched',decision:'rejected',reason:'Second test decision',expectedVersion:3})).status,200);const b=await t.store.read();assert.equal(b.runs[0].testReviewHistory.length,2);assert.equal(b.runs[1].testReview.reason,'Missing Auto Fire recording');
 }finally{await t.db.close();}
});
test('review blocks unauthorized, stale, malformed, unmatched and revoked requests without writes',async()=>{
 const t=await setup(),body={runId:'matched',decision:'approved',reason:'Score matched',expectedVersion:1};try{
 assert.equal((await t.call(body,false)).status,401);
 for(const change of [{expectedVersion:0},{runId:'mismatch'},{reason:''},{wallet:'spoof'},{decision:'verified'}])assert.notEqual((await t.call({...body,...change})).status,200);
 assert.equal((await t.store.read()).version,1);t.revokeDuring();assert.equal((await t.call(body)).status,403);assert.equal((await t.store.read()).version,1);t.revoke();assert.equal((await t.call(body)).status,403);
 await t.db.exec('set role anon');await assert.rejects(t.db.query('select public.canopy_crown_owner_rehearsal_commit_v2($1,$2,$3,$4,$5)',[wallet,expiry,1,'{}','review-test']),/permission denied/);
 }finally{await t.db.close();}
});
