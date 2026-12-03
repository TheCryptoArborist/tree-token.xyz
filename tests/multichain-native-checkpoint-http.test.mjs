import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {createNativeContinueComposition} from '../scripts/multichain/native-continue-composition.mjs';
import {createNativeContinueTransport} from '../scripts/multichain/browser/native-continue-transport.mjs';
const origin='https://tree-token.xyz',token='a'.repeat(64),nativeRunId='grove-'+'b'.repeat(32);
const input={nativeRunId,continuesUsed:0,lives:0,snapshot:{runId:nativeRunId,seed:1,score:0,wave:1,kills:0,perfect:0,maxStage:1,shotsFired:0,shotsHit:0,start:1,mode:'ARCADE'}};
const result={status:'saved',runId:'11111111-1111-4111-8111-111111111111',sequence:1,checkpointHash:'c'.repeat(64),requiresPayment:false,restoreAuthorized:false,paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};
const req=(body=input,headers={})=>new Request(origin+'/play/treeforce89/api/shared-continue-checkpoint',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json',...headers},body:JSON.stringify(body)});
function gateway(saveCheckpoint,readMode=async()=> 'shared'){
 const unused=()=>assert.fail('unrelated action');return createNativeContinueComposition({legacyHandler:unused,readMode,saveCheckpoint,readCutover:async()=>({legacyWritersDrained:true,paymentsPaused:true,runtimeDigest:'1'.repeat(64),databaseIdentity:'2'.repeat(64),checkedAt:Date.now(),expiresAt:Date.now()+30000}),authorization:{prepare:unused,activate:unused},recordPayment:unused,recoverPayment:unused,nativeOffer:unused});
}
test('checkpoint HTTP hashes bearer, validates native snapshot and projects inert output',async()=>{
 let calls=0;const response=await gateway(async got=>{calls++;assert.deepEqual(got,{...input,sessionHash:createHash('sha256').update(token).digest('hex')});return {...result,sessionToken:token,snapshot:input.snapshot,restoreAuthorized:true,requiresPayment:true,gameplayAuthorized:true};})(req());
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(await response.json(),{...result,reviewOnly:true});assert.equal(calls,1);
});
test('checkpoint rejects untrusted identity, malformed snapshots, sequence and body overflow',async()=>{
 const handle=gateway(()=>assert.fail('invalid request reached service'));
 for(const body of [{...input,wallet:'0x1'},{...input,sessionHash:token},{...input,accountId:result.runId},{...input,runId:result.runId},{...input,lives:1},{...input,continuesUsed:-1},{...input,continuesUsed:2147483647},{...input,snapshot:{...input.snapshot,runId:'grove-'+'d'.repeat(32)}},{...input,padding:'x'.repeat(3000)},{}])assert.equal((await handle(req(body))).status,400);
 assert.equal((await handle(req(input,{authorization:''}))).status,401);assert.equal((await handle(req(input,{origin:'https://evil.test'}))).status,403);
});
test('checkpoint default service, legacy mode and thrown failures stay disabled without fallback',async()=>{
 for(const handle of [gateway(undefined),gateway(()=>assert.fail(),async()=> 'legacy'),gateway(()=>{throw Error(token);})]){const r=await handle(req());assert.equal(r.status,503);assert(!(await r.text()).includes(token));}
});
const expiresAt=Date.now()+60000;
const session=()=>({sessionToken:token,nativeRunId,epoch:'1',expiresAt});
test('checkpoint transport sends once to canonical route with credential isolation',async()=>{
 let calls=0;const t=createNativeContinueTransport({origin,getSession:session,fetch:async(url,init)=>{calls++;assert.equal(url,origin+'/play/treeforce89/api/shared-continue-checkpoint');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.headers.Authorization,'Bearer '+token);assert.deepEqual(JSON.parse(init.body),input);return Response.json(result);}});
 assert.deepEqual(await t.checkpoint(input),result);assert.equal(calls,1);
});
test('checkpoint transport rejects run change before send and account changes during response',async()=>{
 let current=session(),calls=0;const t=createNativeContinueTransport({origin,getSession:()=>current,fetch:async()=>{calls++;current={...current,sessionToken:'d'.repeat(64)};return Response.json(result);}});
 await assert.rejects(t.checkpoint({...input,nativeRunId:'grove-'+'d'.repeat(32)}),/native-run-changed/);assert.equal(calls,0);
 await assert.rejects(t.checkpoint(input),/session-changed/);assert.equal(calls,1);
 current=session();const delayed=createNativeContinueTransport({origin,getSession:()=>current,fetch:async()=>({ok:true,json:async()=>{current=null;return result;}})});await assert.rejects(delayed.checkpoint(input),/session-changed/);
});
test('lost checkpoint response does not retry or invoke another action',async()=>{
 let calls=0;const t=createNativeContinueTransport({origin,getSession:session,fetch:async()=>{calls++;throw Error('lost response');}});await assert.rejects(t.checkpoint(input),/lost response/);assert.equal(calls,1);
});
test('checkpoint response rejects wrong sequence, hash, identity and any authorization grant',async()=>{
 for(const patch of [{sequence:2},{runId:nativeRunId},{checkpointHash:'bad'},{status:'paid'},{requiresPayment:true},{restoreAuthorized:true},{gameplayAuthorized:true},{paymentEnabled:true},{continueAuthorized:true}]){
 const t=createNativeContinueTransport({origin,getSession:session,fetch:async()=>Response.json({...result,...patch})});await assert.rejects(t.checkpoint(input),/invalid-.*response/);
 }
});
test('checkpoint response binds the mapped run and the originally submitted sequence',async()=>{
 const mapped=createNativeContinueTransport({origin,getSession:()=>({...session(),runId:'22222222-2222-4222-8222-222222222222'}),fetch:async()=>Response.json(result)});
 await assert.rejects(mapped.checkpoint(input),/invalid-checkpoint-response/);
 const mutable={...input};const changed=createNativeContinueTransport({origin,getSession:session,fetch:async()=>{mutable.continuesUsed=1;return Response.json({...result,sequence:2});}});
 await assert.rejects(changed.checkpoint(mutable),/invalid-checkpoint-response/);
});
test('checkpoint context requires empty body and projects server identity with no permissions',async()=>{
 const unused=()=>assert.fail();let calls=0;
 const g=createNativeContinueComposition({legacyHandler:unused,readMode:async()=> 'shared',readCutover:async()=>({legacyWritersDrained:true,paymentsPaused:true,runtimeDigest:'1'.repeat(64),databaseIdentity:'2'.repeat(64),checkedAt:Date.now(),expiresAt:Date.now()+30000}),authorization:{prepare:unused,activate:unused},recordPayment:unused,recoverPayment:unused,nativeOffer:unused,checkpointContext:async got=>{calls++;assert.deepEqual(got,{sessionHash:createHash('sha256').update(token).digest('hex')});return {nativeRunId,sequence:4,suiWallet:'0x'+'c'.repeat(64),expiresAt,network:'sui:mainnet',sessionToken:token,gameplayAuthorized:true};}});
 const request=body=>new Request(origin+'/play/treeforce89/api/shared-continue-checkpoint-context',{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await g(request({nativeRunId}))).status,400);
 const r=await g(request({}));assert.equal(r.status,200);const body=await r.json();assert.equal(body.sequence,4);assert.equal(body.gameplayAuthorized,false);assert.equal(body.requiresPayment,false);assert(!('sessionToken' in body));assert.equal(calls,1);
});
test('sequence bootstrap transport rejects wrong-run, expired and permission-bearing observations',async()=>{
 const valid={nativeRunId,sequence:4,suiWallet:'0x'+'c'.repeat(64),expiresAt,network:'sui:mainnet',restoreAuthorized:false,requiresPayment:false,paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};
 for(const patch of [{nativeRunId:'grove-'+'f'.repeat(32)},{sequence:0},{sequence:2147483648},{expiresAt:0},{network:'sui:testnet'},{gameplayAuthorized:true}]){
  const t=createNativeContinueTransport({origin,getSession:session,fetch:async()=>Response.json({...valid,...patch})});await assert.rejects(t['checkpoint-context']({}),/invalid-checkpoint-context/);
 }
});
