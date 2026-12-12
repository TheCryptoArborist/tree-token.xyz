import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PGlite} from "../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js";
import {searchPayments} from "../scripts/canopy-crown/payment-search.mjs";
import {MAINNET_CHAIN} from "../scripts/canopy-crown/settlement-history.mjs";
import {initialState,transition,RECIPIENT,publicView} from "../scripts/canopy-crown/domain.mjs";

const wallet="0x"+"a".repeat(64), admin="0x"+"c".repeat(64);
const start=Date.parse("2026-12-07T18:00:00Z"), now=start+3600000;
const state=transition(initialState(),"intent",{}, {wallet,eligible:true,id:"test",now:start}).state;
const intent=state.intents[0];
const ctx={now,organizer:true,wallet:admin};
const bounds={checkpoint:{sequenceNumber:105,timestamp:new Date(now).toISOString()},
  checkpoints:{nodes:[{sequenceNumber:0,timestamp:"2023-04-12T17:00:00Z"}]}};
const tx=(letter,seq)=>({digest:letter.repeat(43),sender:{address:wallet},effects:{
  checkpoint:{sequenceNumber:seq},timestamp:new Date(start+seq).toISOString(),status:"SUCCESS",
  balanceChanges:{pageInfo:{hasNextPage:false},nodes:[{owner:{address:RECIPIENT},
    coinType:{repr:state.terms.coinType},amount:"5000000"}]}}});
const page=(nodes,more=false)=>({transactions:{nodes,pageInfo:{hasPreviousPage:more,startCursor:"next"}}});
const scan=(...data)=>searchPayments(intent,{fetchImpl:async (_,opts)=>{
  const {variables}=JSON.parse(opts.body);
  if(variables) assert.equal(variables.sender,wallet);
  return Response.json({data:{chainIdentifier:MAINNET_CHAIN,...data.shift()}});
}});
const save=search=>transition(state,"search-payments",{expectedVersion:state.version,intentId:intent.id},{...ctx,search}).state;
test("multiple pages discover both receipts and a single review cannot close the event",async()=>{
 const search=await scan(bounds,page([tx("a",104)],true),page([tx("b",103)]));
 assert.deepEqual(search.digests,["a".repeat(43),"b".repeat(43)]);
 const s=save(search);
 const digest=search.digests[0];
 const after=transition(s,"reconcile-payment",{intentId:intent.id,expectedVersion:s.version,digest,reason:"Matched receipt"},
  {...ctx,eligible:true,payment:{intentId:intent.id,digest,wallet,eventId:s.id,checkpoint:"104",
    amountUnits:"5000000",paidAt:new Date(start+104).toISOString()}}).state;
 assert.throws(()=>transition(after,"cancel",{expectedVersion:after.version,reason:"Test cancellation"},ctx),/payments-unreconciled/);
 assert(!JSON.stringify(publicView(after,now)).includes(search.digests[1]));
 assert.throws(()=>transition(after,"search-payments",{expectedVersion:after.version,intentId:intent.id},
   {...ctx,search:{...search,digests:[]}}),/incomplete-payment-history/);
});
test("stale, wrong-chain, incomplete and repeated history never clears the checkout",async()=>{
 const partial=tx("b",102);
 partial.effects.balanceChanges.pageInfo.hasNextPage=true;
 for(const data of [
   [{...bounds,chainIdentifier:"other"},page([])],
   [{...bounds,checkpoint:{sequenceNumber:100,timestamp:intent.expiresAt}},page([])],
   [bounds,page([partial])],[bounds,page([tx("a",104)],true),page([tx("a",104)])],
   [bounds,page([],true)],[bounds,{}],[bounds,page([tx("a",106)])]
 ]) await assert.rejects(scan(...data),/incomplete-payment-history/);
 assert.equal(intent.status,"pending");
});
test("complete empty history saves evidence and permits cancellation, with organizer enforcement on upgraded SQL",async()=>{
 const saved=save(await scan(bounds,page([])));
 assert.equal(saved.intents[0].status,"no-payment");
 assert.equal(transition(saved,"cancel",{expectedVersion:saved.version,reason:"Test cancellation"},ctx).state.status,"cancelled");
 const db=new PGlite();
 try{
  await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
  for(const file of ["tests/fixtures/arcade-monthly/growth.sql","supabase/migrations/20261111172957_arcade_event_foundation.sql","supabase/migrations/20261111222359_arcade_event_usdc_terms.sql","docs/canopy-crown/official-ledger-main.sql","docs/canopy-crown/payment-review-upgrade.sql"])
    await db.exec(readFileSync(file,"utf8"));
  await db.query("insert into private.arcade_event_organizers(wallet) values($1)",[admin]);
  await db.exec("set role service_role");
  const commit=(s,w,a)=>db.query("select public.canopy_crown_commit_v1($1,$2,'[]',$3,$4)",[s.version-1,JSON.stringify(s),w,a]);
  await commit(state,wallet,"intent");
  await assert.rejects(commit(saved,wallet,"search-payments"),/organizer-required/);
  await commit(saved,admin,"search-payments");
  assert.deepEqual((await db.query("select public.canopy_crown_read_v1() as s")).rows[0].s,saved);
 }finally{await db.close()}
});
