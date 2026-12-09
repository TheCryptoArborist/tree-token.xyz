import test from 'node:test';import assert from 'node:assert/strict';
import {createExpandedSessionHttp,EXPANDED_SESSION_PATH} from '../scripts/multichain/expanded-session-http.mjs';
const origin='https://tree-token.xyz',token='bnbtest_'+'a'.repeat(64),cookie='__Secure-tree_bnb_test='+token;
const request=(body={action:'admit'},headers={},url=origin+EXPANDED_SESSION_PATH)=>new Request(url,{method:'POST',headers:{origin,'content-type':'application/json',cookie,...headers},body:JSON.stringify(body)});
const good={accepted:true,id:'123',revision:1,state:'open',leaseUntil:new Date(Date.now()+15000).toISOString()};
const setup=(options={})=>{let calls=0;return {handler:createExpandedSessionHttp({coordinator:{operate:async()=>{calls++;return good;}},admit:async()=>true,...options}),calls:()=>calls};};
for(const [name,req,status] of [
 ['cross origin',()=>request(undefined,{origin:'https://example.com'}),403],
 ['cross site',()=>request(undefined,{'sec-fetch-site':'cross-site'}),403],
 ['wrong path',()=>request(undefined,{},origin+'/play/'),403],
 ['query',()=>request(undefined,{},origin+EXPANDED_SESSION_PATH+'?token=x'),403],
 ['missing cookie',()=>request(undefined,{cookie:''}),401],
 ['duplicate cookie',()=>request(undefined,{cookie:cookie+'; '+cookie}),401],
 ['body token',()=>request({action:'admit',sessionToken:token}),400],
 ['body proof',()=>request({action:'admit',backingEligible:true}),400],
 ['score attempt',()=>request({action:'complete',id:'x',revision:1,score:100}),400],
 ['large body',()=>request({action:'admit',extra:'x'.repeat(1100)}),413],
 ['compressed body',()=>request(undefined,{'content-encoding':'gzip'}),400]
])test(name,async()=>{const s=setup();assert.equal((await s.handler(req())).status,status);assert.equal(s.calls(),0);});
test('rate limiter denies before review',async()=>{const s=setup({admit:async()=>false});assert.equal((await s.handler(request())).status,429);assert.equal(s.calls(),0);});
test('expired response lease cannot be accepted',async()=>{const s=setup({clock:()=>Date.now()+30000});assert.equal((await s.handler(request())).status,403);});
test('redacts extra service fields and forces gameplay false',async()=>{const s=setup({coordinator:{operate:async input=>{assert.equal(input.sessionToken,token);return {...good,gameplayAuthorized:true,sessionHash:'secret'};}}});const r=await s.handler(request()),body=await r.json();assert.equal(body.gameplayAuthorized,false);assert(!('sessionHash' in body));assert.equal(r.headers.get('cache-control'),'no-store');});
test('storage error never falls back',async()=>{const s=setup({coordinator:{operate:async()=>{throw Error('secret');}}});const r=await s.handler(request());assert.equal(r.status,503);assert(!(await r.text()).includes('secret'));});

test('receipt handler is explicit and never falls through to mutation',async()=>{const s=setup();assert.equal((await s.handler(request({action:'receipt',id:'x',revision:2}))).status,503);assert.equal(s.calls(),0);});
test('receipt output is diagnostic and hides service credentials',async()=>{const s=setup({recover:async()=>({available:true,recorded:true,id:'x',revision:2,nativeRunId:'grove-x',kind:'finish',score:123,sessionHash:'secret',leaseUntil:'future'})});const response=await s.handler(request({action:'receipt',id:'x',revision:2}));const receipt=await response.json();assert.equal(receipt.diagnosticOnly,true);assert.equal(receipt.gameplayAuthorized,false);assert(!('sessionHash' in receipt));assert(!('leaseUntil' in receipt));assert.equal(s.calls(),0);});
