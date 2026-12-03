import test from 'node:test';import assert from 'node:assert/strict';
import {createInterruptedBnbCheckpointController as create} from '../scripts/multichain/browser/interrupted-bnb-checkpoint-controller.mjs';
const origin='https://tree-token.xyz',runId='11111111-1111-4111-8111-111111111111',accountId='22222222-2222-4222-8222-222222222222';
function fixture(hook){
 let session={sessionToken:'a'.repeat(64),nativeRunId:'grove-'+'b'.repeat(32),epoch:'1',expiresAt:Date.now()+60000},wallet={},selected={wallet,network:'sui:mainnet',account:{address:'0x'+'c'.repeat(64)}},listener=()=>{},detached=0;
 let interrupted={nativeRunId:session.nativeRunId,continuesUsed:0,lives:0,snapshot:{runId:session.nativeRunId,seed:1,score:0,wave:1,kills:0,perfect:0,maxStage:1,shotsFired:0,shotsHit:0,start:1,mode:'ARCADE'}};
 const calls=[],flags={restoreAuthorized:false,requiresPayment:false,paymentEnabled:false,continueAuthorized:false,gameplayAuthorized:false};
 const checkpoint={...flags,status:'saved',runId,sequence:1,checkpointHash:'d'.repeat(64)};
 const context={...flags,suiWallet:selected.account.address,accountId,runId,nativeRunId:session.nativeRunId,sequence:1,expiresAt:session.expiresAt,network:'sui:mainnet'};
 const options={enabled:true,origin,getSession:()=>session,getInterruptedRun:()=>interrupted,getSui:()=>selected,subscribeChanges:fn=>{listener=fn;return()=>{detached++;};},fetch:async(url,init)=>{const action=url.split('shared-continue-')[1];calls.push({action,body:JSON.parse(init.body)});assert(['checkpoint','bnb-context'].includes(action));if(hook){const r=await hook(action,calls.length);if(r)return r;}return Response.json(action==='checkpoint'?checkpoint:context);}};
 return {options,calls,checkpoint,context,get detached(){return detached;},session,selected,interrupted,change:fn=>{fn({session,selected,interrupted});listener();},notify:()=>listener()};
}
test('disabled default reads nothing and never subscribes or sends',async()=>{
 const c=create({getSession:()=>assert.fail(),subscribeChanges:()=>assert.fail(),fetch:()=>assert.fail()});assert.equal(c.state().phase,'disabled');await assert.rejects(c.prepare(),/disabled/);await assert.rejects(c.retry(),/disabled/);c.destroy();assert.throws(()=>create({enabled:'true'}),/policy/);
});
test('explicit prepare saves first then reads context, returning no credential or grant',async()=>{
 const f=fixture(),c=create(f.options);assert.equal(f.calls.length,0);const r=await c.prepare();assert.deepEqual(f.calls.map(x=>x.action),['checkpoint','bnb-context']);assert.equal(r.phase,'ready');assert.equal(r.context.accountId,accountId);assert.equal(r.requiresPayment,false);assert(!JSON.stringify(r).includes(f.session.sessionToken));await assert.rejects(c.prepare(),/unavailable/);c.destroy();assert.equal(f.detached,1);
});
test('lost save response requires explicit retry with exact original snapshot',async()=>{
 const f=fixture((action,n)=>{if(n===1)throw Error('lost after commit');}),c=create(f.options);
 await assert.rejects(c.prepare(),/review-required/);assert.equal(f.calls.length,1);assert.equal(c.state().retryAllowed,true);await assert.rejects(c.prepare(),/unavailable/);
 await c.retry();assert.deepEqual(f.calls.map(x=>x.action),['checkpoint','checkpoint','bnb-context']);assert.deepEqual(f.calls[0].body,f.calls[1].body);c.destroy();
});
test('lost context response retries context only; checkpoint is not saved again',async()=>{
 const f=fixture((a,n)=>{if(n===2)throw Error('lost context');}),c=create(f.options);await assert.rejects(c.prepare(),/review-required/);await c.retry();assert.deepEqual(f.calls.map(x=>x.action),['checkpoint','bnb-context','bnb-context']);c.destroy();
});
test('double prepare cannot create concurrent requests',async()=>{
 let release;const wait=new Promise(r=>release=r);const f=fixture(async(a,n)=>{if(n===1)await wait;}),c=create(f.options);const first=c.prepare();await assert.rejects(c.prepare(),/unavailable/);await assert.rejects(c.retry(),/unavailable/);release();await first;assert.equal(f.calls.length,2);c.destroy();
});
for(const field of ['account','wallet','network','session','run','snapshot','sequence','expiry'])test(field+' change cancels in-flight result and further requests',async()=>{
 let release;const waiting=new Promise(r=>release=r),f=fixture(async(a,n)=>{if(n===1)await waiting;}),c=create(f.options),pending=c.prepare();
 f.change(({session,selected,interrupted})=>{
  if(field==='account')selected.account={address:'0x'+'e'.repeat(64)};
  if(field==='wallet')selected.wallet={};
  if(field==='network')selected.network='sui:testnet';
  if(field==='session')session.epoch='2';
  if(field==='run')interrupted.nativeRunId='grove-'+'e'.repeat(32);
  if(field==='snapshot')interrupted.snapshot.score++;
  if(field==='sequence')interrupted.continuesUsed++;
  if(field==='expiry')session.expiresAt=0;
 });release();await assert.rejects(pending,/context-changed/);assert.equal(c.state().phase,'cancelled');assert.equal(f.calls.length,1);await assert.rejects(c.retry(),/unavailable/);c.destroy();assert.equal(f.detached,1);
});
test('away-and-back session changes remain cancelled',async()=>{
 const f=fixture(),c=create(f.options);f.change(({session})=>session.epoch='2');f.change(({session})=>session.epoch='1');assert.equal(c.state().phase,'cancelled');await assert.rejects(c.prepare(),/unavailable/);assert.equal(f.calls.length,0);
});
test('synchronous subscription cancellation detaches once',()=>{
 const f=fixture();f.options.subscribeChanges=fn=>{f.session.epoch='2';fn();return()=>f.detachedCount=(f.detachedCount||0)+1;};const c=create(f.options);assert.equal(c.state().phase,'cancelled');c.destroy();assert.equal(f.detachedCount,1);
});
test('destroy during context request suppresses result without pretending rollback',async()=>{
 let release;const wait=new Promise(r=>release=r),f=fixture(async(a)=>{if(a==='bnb-context')await wait;}),c=create(f.options),p=c.prepare();
 while(f.calls.length<2)await new Promise(r=>setImmediate(r));c.destroy();release();await assert.rejects(p,/context-changed/);assert.equal(f.calls.length,2);assert.equal(f.detached,1);
});
test('mismatched or permission-bearing context never becomes ready',async()=>{
 for(const patch of [{runId:accountId},{sequence:2},{nativeRunId:'grove-'+'e'.repeat(32)},{suiWallet:'0x'+'e'.repeat(64)},{accountId:'bad'},{network:'sui:testnet'},{expiresAt:0},{gameplayAuthorized:true},{paymentEnabled:true}]){
 const f=fixture();Object.assign(f.context,patch);const c=create(f.options);await assert.rejects(c.prepare(),/review-required/);assert.equal(c.state().phase,'review-required');c.destroy();
 }
});
