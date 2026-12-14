// Generate a single rollback-only hosted check. Uses synthetic chain facts.
// No wallet, network client or signing code. Run only on an empty event.
import assert from "node:assert/strict";
import {initialState, transition, publicView} from "./domain.mjs";

const admin="0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6";
const player="0x"+"a".repeat(64), other="0x"+"b".repeat(64);
const start=Date.parse("2026-12-07T18:00:00Z");
let now=start, state=initialState();
const steps=[];
function act(action,body={},facts={}) {
  const ctx={wallet:admin,organizer:true,now,eligible:true,...facts};
  const out=transition(state,action,{...body,expectedVersion:state.version},ctx);
  if (out.state!==state) steps.push({action,actor:ctx.wallet,state:out.state,receipts:out.receipts});
  state=out.state;
}
for(const [wallet,id] of [[player,"alice"],[other,"birch"]])
  act("intent",{},{wallet,id,organizer:false});
now+=3600000;
const digests=["a","b","c"].map(c=>c.repeat(43));
for(const i of state.intents)
  act("search-payments",{intentId:i.id},{search:{intentId:i.id,wallet:i.wallet,
    source:"Simulation",through:new Date(now).toISOString(),beforeCheckpoint:100,
    digests:i.wallet===player?digests:[]}});
function review(index) {
  const digest=digests[index];
  act("reconcile-payment",{intentId:"alice",digest,reason:"Simulated receipt review"},
    {payment:{digest,wallet:player,eventId:state.id,intentId:"alice",checkpoint:String(10+index),
      amountUnits:index===2?"7000000":"5000000",
      paidAt:new Date(start+[1000,2000,1800000][index]).toISOString()}});
}
review(0);
const version=state.version;
review(0);
assert.equal(state.version,version);
assert.throws(()=>act("cancel",{reason:"Simulated cancellation"}),/payments-unreconciled/);
review(1);
review(2);
assert.equal(publicView(state,now).economics.entries,1);
act("cancel",{reason:"Simulated cancellation"});
assert.deepEqual(state.settlements.map(p=>p.amountUnits),["5000000","7000000","5000000"]);
for(const [index,p] of state.settlements.entries()) {
  const digest=["d","e","f"][index].repeat(43);
  act("settle",{obligationId:p.id,digest},{settlement:{wallet:player,digest,
    amountUnits:p.amountUnits,paidAt:new Date(++now).toISOString()}});
}
const data=JSON.stringify(steps);
assert(!data.includes("$fixtures$")&&!data.includes("$test$"));
console.log(`do $test$
declare item jsonb; v integer:=0; got jsonb; a text; n integer:=0;
begin
  if (select md5(prosrc) from pg_proc where oid='public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text)'::regprocedure)
    is distinct from '921ccc4861104926562aff5eea857674' then raise exception 'unexpected version'; end if;
  begin
    perform pg_advisory_xact_lock(hashtextextended('canopy-crown-89-2026-12',0));
    if public.canopy_crown_read_v1() is not null then raise exception 'ledger occupied'; end if;
    for item in select value from jsonb_array_elements($fixtures$${data}$fixtures$::jsonb) loop
      a:=item->>'action';
      if a in ('search-payments','reconcile-payment') then
        begin
          perform public.canopy_crown_commit_v1(v,item->'state',item->'receipts','${other}',a);
          raise exception 'unauthorized write accepted';
        exception when raise_exception then
          if sqlerrm <> 'organizer-required' then raise; end if;
          n:=n+1;
        end;
      end if;
      if v=5 then
        begin
          perform public.canopy_crown_commit_v1(v,item->'state',
            jsonb_build_array(jsonb_build_object('digest',repeat('a',43),'kind','extra-payment')),item->>'actor',a);
          raise exception 'duplicate accepted';
        exception when unique_violation then
          if public.canopy_crown_read_v1() is distinct from got then raise exception 'partial write'; end if;
        end;
      end if;
      perform public.canopy_crown_commit_v1(v,item->'state',item->'receipts',item->>'actor',a);
      got:=public.canopy_crown_read_v1();
      if got is distinct from item->'state' then raise exception 'readback failed'; end if;
      v:=v+1;
    end loop;
    if v<>11 or n<>5 or (select count(*) from private.canopy_crown_audit)<>11
      or (select count(*) from private.canopy_crown_receipts)<>6
      or (select count(*) from jsonb_array_elements(got->'settlements') p where p->>'status'='paid')<>3
      then raise exception 'count mismatch'; end if;
    raise exception using errcode='Z8901',message='undo fixtures';
  exception when sqlstate 'Z8901' then
    if sqlerrm <> 'undo fixtures' then raise; end if;
  end;
  if public.canopy_crown_read_v1() is not null or exists(select from private.canopy_crown_receipts)
    or exists(select from private.canopy_crown_audit) then raise exception 'rollback failed'; end if;
end $test$;
select 'passed' as rehearsal, count(*) as remaining_rows from private.canopy_crown_state;`);
