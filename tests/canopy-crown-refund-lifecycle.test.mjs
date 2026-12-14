import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {PGlite} from '../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js';
import {initialState,transition} from '../scripts/canopy-crown/domain.mjs';
const admin='0x'+'c'.repeat(64),players=['0x'+'a'.repeat(64),'0x'+'b'.repeat(64)];
for(const mode of ['cancel','no-eligible-scores'])test(`persisted ${mode}: full refunds, retained contender, no champion, immutable lifecycle`,async()=>{
 const db=new PGlite();let now=Date.parse('2026-12-07T18:00:00Z'),serial=0;
 try{
 await db.exec('create role anon;create role authenticated;create role service_role bypassrls;');
 for(const p of ['tests/fixtures/arcade-monthly/growth.sql','supabase/migrations/20261111172957_arcade_event_foundation.sql','supabase/migrations/20261111222359_arcade_event_usdc_terms.sql','docs/canopy-crown/schema-candidate.sql'])await db.exec(fs.readFileSync(p,'utf8'));
 await db.query('insert into private.arcade_event_organizers(wallet) values($1)',[admin]);await db.exec('set role service_role');
 const read=async()=>(await db.query('select public.canopy_crown_read_v1() as state')).rows[0].state||initialState();
 const act=async(action,body={},extra={})=>{const before=await read(),ctx={wallet:admin,organizer:true,now:now++,eligible:true,id:'refund-test-'+(++serial),...extra},out=transition(before,action,{expectedVersion:before.version,...body},ctx);if(out.state.version!==before.version)await db.query('select public.canopy_crown_commit_v1($1,$2,$3,$4,$5)',[before.version,JSON.stringify(out.state),JSON.stringify(out.receipts),ctx.wallet,action]);return out;};
 for(const wallet of players){const {result:{intent}}=await act('intent',{}, {wallet});const digest='a'.repeat(32)+serial;await act('confirm',{intentId:intent.id,digest},{wallet,payment:{intentId:intent.id,digest,wallet,eventId:(await read()).id,paidAt:intent.createdAt}});}
 const entered=await read();assert.equal(entered.entries.length,2);assert.equal(entered.grants.length,4);
 if(mode==='cancel'){
 await assert.rejects(act('cancel',{reason:'Confirmed test outage'},{wallet:players[0],organizer:false}));
 await act('cancel',{reason:'Confirmed test outage'});
 }else{
 now=Date.parse(entered.endsAt)+1;
 await act('disqualify',{wallet:players[0],reason:'Synthetic eligibility failure'});
 await act('finalize',{reconciled:true});
 }
 const closed=await read();assert.equal(closed.status,mode==='cancel'?'cancelled':'finalized');
 assert.deepEqual(closed.grants,entered.grants);assert(!closed.grants.some(g=>g.key.startsWith('champion')));
 assert.equal(closed.settlements.length,2);assert(closed.settlements.every(p=>p.kind==='refund'&&p.amountUnits==='5000000'&&p.status==='unpaid'));assert.equal(closed.settlements.reduce((n,p)=>n+BigInt(p.amountUnits),0n),10000000n);
 for(const [action,body] of [['finalize',{reconciled:true}],['cancel',{reason:'Repeated cancellation'}],['intent',{}],['incident',{reason:'Late outage'}]])await assert.rejects(act(action,body));
 assert.deepEqual(await read(),closed);
 const refund=closed.settlements[0],digest='f'.repeat(40),facts={digest,wallet:refund.wallet,amountUnits:refund.amountUnits,paidAt:new Date(now).toISOString()};
 await act('settle',{obligationId:refund.id,digest},{settlement:facts});const paid=await read();assert.equal(paid.settlements[0].status,'paid');assert.equal(paid.settlements[1].status,'unpaid');
 const auditBefore=(await db.query('select count(*)::int as n from private.canopy_crown_audit')).rows[0].n;
 await act('settle',{obligationId:refund.id,digest},{settlement:facts});assert.deepEqual(await read(),paid);assert.equal((await db.query('select count(*)::int as n from private.canopy_crown_audit')).rows[0].n,auditBefore);
 await assert.rejects(act('settle',{obligationId:paid.settlements[1].id,digest},{settlement:{...facts,wallet:paid.settlements[1].wallet}}),/payment-used/);
 assert.deepEqual(await read(),paid);
 }finally{await db.close();}
});

test('cancellation refuses unresolved entry payments even when caller claims reconciliation',()=>{
 const state=initialState();state.intents.push({id:'pending-payment',wallet:players[0],status:'pending'});
 const before=structuredClone(state),ctx={wallet:admin,organizer:true,now:Date.parse(state.startsAt)+1000,pendingResolved:['pending-payment']};
 assert.throws(()=>transition(state,'cancel',{expectedVersion:state.version,reason:'Confirmed test outage'},ctx),e=>e.code==='payments-unreconciled');
 assert.deepEqual(state,before);
 state.intents[0].status='expired';
 assert.equal(transition(state,'cancel',{expectedVersion:state.version,reason:'Confirmed test outage'},ctx).state.status,'cancelled');
});
