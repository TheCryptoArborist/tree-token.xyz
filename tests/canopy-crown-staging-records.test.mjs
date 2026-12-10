import test from 'node:test';import assert from 'node:assert/strict';
import {createWalletReadReview} from '../scripts/canopy-crown/wallet-read-review.mjs';
import {createStagingRecordReader} from '../scripts/canopy-crown/staging-record-reader.mjs';
import {initialState} from '../scripts/canopy-crown/domain.mjs';
const origin='https://tree-token.xyz',wallet='0x'+'c'.repeat(64),token='b'.repeat(64);
const req=(method='GET')=>new Request(origin+'/?action=status',{method,headers:{authorization:'Bearer '+token}});
const session={wallet,origin,expiresAt:'2099-01-01',revoked:false};
test('only authenticated organizers read staging; all writes stay closed',async()=>{
 let reads=0;for(const allowed of [false,'true',true]){
  const handler=createWalletReadReview({rpc:async name=>name==='arcade_growth_read_session_v1'?session:allowed,readRecords:async()=>{reads++;return null;}});
  const view=await (await handler(req())).json();assert.equal(view.review.recordsConnected,allowed===true);assert.equal(view.review.recordsInitialized,false);
  assert.equal((await handler(req('POST'))).status,405);assert(Object.values(view.capabilities).every(v=>v===false));
 }assert.equal(reads,1);
});
test('saved staging data is organizer-only, strips run secrets, and cannot change public pool',async()=>{
 const saved=initialState();saved.version=3;saved.runs.push({id:'test-run',wallet,score:42,status:'submitted',capabilityHash:'secret-capability',evidence:'secret-replay'});saved.entries.push({wallet,disqualified:false});
 const handler=createWalletReadReview({rpc:async name=>name==='arcade_growth_read_session_v1'?session:true,readRecords:async()=>saved});
 const response=await handler(req()),view=await response.json();assert.equal(response.status,200);assert.equal(view.review.recordsVersion,3);assert.equal(view.review.recordSource,'staging');assert.equal(view.organizer.runs[0].id,'test-run');assert.equal(view.organizer.entries.length,1);assert.equal(view.version,0);assert.equal(view.standings.length,0);assert(!JSON.stringify(view).includes('secret-'));assert(Object.values(view.capabilities).every(v=>v===false));
});
test('revoked role during storage read cannot return private records',async()=>{
 let allowed=true;const handler=createWalletReadReview({rpc:async name=>name==='arcade_growth_read_session_v1'?session:allowed,readRecords:async()=>{allowed=false;return initialState();}});
 const view=await (await handler(req())).json();assert.equal(view.review.organizerVerified,false);assert.equal(view.review.recordsConnected,false);assert(!view.organizer);
});
test('failed or malformed storage is unavailable, never misreported as an empty ledger',async()=>{
 for(const readRecords of [async()=>{throw Error('private detail')},async()=>({version:1,id:'wrong'}),async()=>undefined]){
  const handler=createWalletReadReview({rpc:async name=>name==='arcade_growth_read_session_v1'?session:true,readRecords});
  const response=await handler(req());assert.equal(response.status,503);assert.deepEqual(await response.json(),{error:'service-unavailable'});
 }
});
test('reader pins preview project and calls only existing read RPC with server credentials',async()=>{
 let calls=0;const env=k=>({CROWN_STAGING_SUPABASE_URL:'https://charuqbsxmrirpxciljn.supabase.co',CROWN_STAGING_SUPABASE_SECRET_KEY:'server-test-key',TREE_KNOWLEDGE_TRIAL_SUPABASE_URL:'https://lehswszuekjqottolmsf.supabase.co',TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY:'main-database-key'})[k];
 const read=createStagingRecordReader({env,fetchImpl:async(url,opts)=>{calls++;assert(url.endsWith('/rpc/canopy_crown_read_v1'));assert.equal(opts.method,'POST');assert.equal(opts.body,'{}');assert.equal(opts.headers.Authorization,'Bearer server-test-key');return Response.json(null);}});
 assert.equal(await read(),null);assert.equal(calls,1);
 await assert.rejects(createStagingRecordReader({env:()=> 'https://lehswszuekjqottolmsf.supabase.co',fetchImpl:()=>assert.fail('must not reach production')})(),/unavailable/);
});
