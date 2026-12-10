import test from 'node:test';import assert from 'node:assert/strict';
import {createWalletReadReview} from '../scripts/canopy-crown/wallet-read-review.mjs';
const origin='https://tree-token.xyz',wallet='0x'+'a'.repeat(64),token='b'.repeat(64);
test('read-only review verifies real session boundary and blocks all mutations',async()=>{
 let calls=0;const handler=createWalletReadReview({rpc:async(name,args)=>{calls++;if(name==='canopy_crown_organizer_v1')return false;assert.equal(name,'arcade_growth_read_session_v1');assert.equal(args.p_origin,origin);return {wallet,origin,expiresAt:'2099-01-01',revoked:false};}});
 const request=(base=origin,options={})=>handler(new Request(base+'/.netlify/functions/canopy-wallet-review',options));
 let r=await request();assert.equal(r.status,200);assert.equal(calls,0);assert.equal((await r.json()).review.sessionVerified,false);
 r=await request(origin,{headers:{authorization:'Bearer '+token}});const v=await r.json();assert.equal(v.me.wallet,wallet);assert.equal(v.review.sessionVerified,true);assert(!v.organizer);assert(Object.values(v.capabilities).every(x=>x===false));assert.equal(calls,2);
 assert.equal((await request(origin,{method:'POST',headers:{authorization:'Bearer '+token}})).status,405);assert.equal(calls,2);
 assert.equal((await request(origin,{headers:{authorization:'Bearer fixture-alice'}})).status,401);
 assert.equal((await request('https://'+'a'.repeat(24)+'--tree-token.netlify.app',{headers:{authorization:'Bearer '+token}})).status,403);
 assert.equal((await request('https://evil.example')).status,403);
 assert.equal((await request(origin,{headers:{'sec-fetch-site':'cross-site'}})).status,403);
 assert.equal(calls,2);
});

test('only a strict authenticated organizer result exposes the read-only desk',async()=>{
 for(const allowed of [true,false,'true',null]){
  const handler=createWalletReadReview({rpc:async name=>name==='arcade_growth_read_session_v1'?{wallet,origin,expiresAt:'2099-01-01',revoked:false}:allowed});
  const response=await handler(new Request(origin+'/?action=status',{headers:{authorization:'Bearer '+token}}));
  const view=await response.json();assert.equal(!!view.organizer,allowed===true);assert.equal(view.review.organizerVerified,allowed===true);assert.equal(view.review.recordsConnected,false);
  assert(Object.values(view.capabilities).every(v=>v===false));
  assert.equal((await handler(new Request(origin+'/?action=finalize',{method:'POST',headers:{authorization:'Bearer '+token}}))).status,405);
 }
});
