import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {initialState,transition,RECIPIENT} from '../scripts/canopy-crown/domain.mjs';
import {verifyReconciliation} from '../scripts/canopy-crown/reconciliation.mjs';
const wallet='0x'+'a'.repeat(64),admin='0x'+'c'.repeat(64);
const now=Date.parse('2026-12-07T18:00:00Z');
function fixture(){
 const out=transition(initialState(),'intent',{}, {wallet,eligible:true,now,id:'intent-1'});
 return {state:out.state,intent:out.result.intent};
}
function tx(intent,state,digest,amount='5000000',time=now+1000){return {$kind:'Transaction',Transaction:{digest,status:{success:true},timestampMs:time,checkpoint:'123',transaction:{sender:wallet,inputs:[{Pure:{bytes:intent.memo}}],commands:[{MoveCall:{package:'0x1',module:'string',function:'utf8',typeArguments:[],arguments:[{Input:0}]}}]},balanceChanges:[{coinType:state.terms.coinType,address:wallet,amount:'-'+amount},{coinType:state.terms.coinType,address:RECIPIENT,amount}]}};}
function reconcile(state,intent,digest,amount='5000000',time=now+1000){
 const payment=verifyReconciliation(tx(intent,state,digest,amount,time),intent,state,digest,now+3600000,x=>x);
 return transition(state,'reconcile-payment',{intentId:intent.id,digest,reason:'Reviewed chain receipt',expectedVersion:state.version},{wallet:admin,organizer:true,eligible:true,now:now+3600000,payment});
}
test('missing, failed, wrong memo and wrong sender evidence cannot resolve an intent',()=>{
 const {state,intent}=fixture(),digest='d'.repeat(40);
 for(const modify of [()=>null,t=>({...t,$kind:'NotFound'}),t=>{t.Transaction.status.success=false;return t},t=>{t.Transaction.transaction.sender=admin;return t},t=>{t.Transaction.transaction.inputs[0].Pure.bytes='wrong';return t}]){
  assert.throws(()=>verifyReconciliation(modify(tx(intent,state,digest)),intent,state,digest,now+3600000,x=>x));
 }
 for(const action of ['finalize','cancel'])assert.throws(()=>transition(state,action,{expectedVersion:state.version,reconciled:true,reason:'Test cancellation'},{wallet:admin,organizer:true,now:Date.parse(state.endsAt)+1,pendingResolved:[intent.id]}),/payments-unreconciled/);
});
test('delayed receipt creates one entry; separate duplicate, late and incorrect-amount receipts create exact refunds',()=>{
 const {state,intent}=fixture();let out=reconcile(state,intent,'d'.repeat(40));
 assert.equal(out.state.entries.length,1);assert.equal(out.state.grants.length,2);
 const first=out.state;
 out=reconcile(first,intent,'d'.repeat(40));assert.equal(out.state,first);
 for(const [digest,amount,time] of [['e'.repeat(40),'5000000',now+2000],['f'.repeat(40),'7000000',now+3000],['g'.repeat(40),'3000000',now+1800000]])out=reconcile(out.state,intent,digest,amount,time);
 assert.equal(out.state.entries.length,1);assert.equal(out.state.grants.length,2);
 assert.deepEqual(out.state.settlements.map(p=>p.amountUnits),['5000000','7000000','3000000']);
 const late=reconcile(state,intent,'h'.repeat(40),'5000000',now+1800000);
 assert.equal(late.state.entries.length,0);assert.equal(late.state.settlements[0].amountUnits,'5000000');
});
test('reconciliation and per-transfer refunds persist atomically and survive reload',async()=>{
 const db=new PGlite();try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
 for(const p of ['tests/fixtures/arcade-monthly/growth.sql','supabase/migrations/20261111172957_arcade_event_foundation.sql','supabase/migrations/20261111222359_arcade_event_usdc_terms.sql','docs/canopy-crown/schema-candidate.sql'])await db.exec(fs.readFileSync(p,'utf8'));
 await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[admin]);await db.exec('set role service_role');
 const save=async(before,out,action,actor=admin)=>db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)',[before.version,JSON.stringify(out.state),JSON.stringify(out.receipts),actor,action]);
 const read=async()=>(await db.query('select public.canopy_crown_read_v1() as state')).rows[0].state;
 const {state,intent}=fixture();await save(initialState(),{state,receipts:[]},'intent',wallet);
 let out=reconcile(state,intent,'d'.repeat(40));await save(state,out,'reconcile-payment');
 let saved=await read();out=reconcile(saved,intent,'e'.repeat(40),'7000000');
 await assert.rejects(save(saved,out,'reconcile-payment',wallet),/organizer-required/);
 assert.deepEqual(await read(),saved);await save(saved,out,'reconcile-payment');
 saved=await read();assert.equal(saved.settlements[0].amountUnits,'7000000');assert.equal(saved.paymentReviews.length,2);
 const body={expectedVersion:saved.version,obligationId:saved.settlements[0].id,digest:'z'.repeat(40)};
 out=transition(saved,'settle',body,{wallet:admin,organizer:true,now:now+7200000,settlement:{wallet,amountUnits:'7000000',digest:body.digest,paidAt:new Date(now+7200000).toISOString()}});
 await save(saved,out,'settle');assert.equal((await read()).settlements[0].status,'paid');
 assert.equal((await db.query('select count(*)::int as n from private.canopy_crown_receipts')).rows[0].n,3);
 }finally{await db.close();}
});

test('previously recorded extra payment requires review before closeout without consuming its receipt twice',()=>{
 const {state,intent}=fixture(),digest='q'.repeat(40);
 state.intents[0].status='extra-payment';state.intents[0].digest=digest;
 assert.throws(()=>transition(state,'cancel',{expectedVersion:state.version,reason:'Cancel event'}, {wallet:admin,organizer:true,now}),/payments-unreconciled/);
 const out=reconcile(state,intent,digest);
 assert.equal(out.receipts.length,0);assert.equal(out.state.entries.length,0);
 assert.equal(out.state.settlements.length,1);
 assert.equal(transition(out.state,'cancel',{expectedVersion:out.state.version,reason:'Cancel event'},{wallet:admin,organizer:true,now:now+7200000}).state.status,'cancelled');
});

test('HTTP reconciliation stays closed by default, rejects supplied facts and rechecks organizer access',async()=>{
 const {createService}=await import('../scripts/canopy-crown/service.mjs');
 const {state,intent}=fixture();let commits=0,reads=0,authCalls=0;
 const origin='https://tree-token.xyz',digest='k'.repeat(40);
 const deps={origins:[origin],clock:()=>now+3600000,capabilities:{payments:false},
 store:{read:async()=>state,commit:async()=>{commits++}},
 authenticate:async()=>{authCalls++;return {wallet:admin}},isOrganizer:async()=>authCalls<2,
 eligibility:async()=>true,verifyReconciliation:async()=>{reads++;return verifyReconciliation(tx(intent,state,digest),intent,state,digest,now+3600000,x=>x)}};
 const request=extra=>new Request(origin+'/api/canopy-crown?action=reconcile-payment',{method:'POST',headers:{origin,authorization:'Bearer test','content-type':'application/json'},body:JSON.stringify({intentId:intent.id,digest,reason:'Review receipt',expectedVersion:state.version,...extra})});
 let res=await createService(deps)(request());assert.equal((await res.json()).error,'payment-reconciliation-closed');assert.equal(reads,0);
 deps.capabilities.reconciliation=true;authCalls=0;
 res=await createService(deps)(request({payment:{amountUnits:'5000000'}}));assert.equal((await res.json()).error,'unsupported-fields');assert.equal(reads,0);
 res=await createService(deps)(request());assert.equal((await res.json()).error,'organizer-required');assert.equal(reads,1);assert.equal(commits,0);
});
