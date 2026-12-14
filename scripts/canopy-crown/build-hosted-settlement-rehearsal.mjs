// Generates an isolated, rollback-only hosted SQL rehearsal. Does not execute SQL.
// Synthetic scores/transfers; no network, wallet signing or reward delivery.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {initialState,transition,BUILD} from './domain.mjs';
import {verifyTransfer} from './payments.mjs';
const admin='0x18d72fc2a3df6d92d0806da3b04d92be056e2d6d35882a56c16ddb25f48d35d6',hash='f'.repeat(64),wallet=n=>'0x'+n.toString(16).padStart(64,'0');
let state=initialState();state.version=1;for(let n=1;n<=25;n++)state.entries.push({wallet:wallet(n),paidAt:state.startsAt,disqualified:false});
state.runs=[1,2,3].map(n=>{let r={id:'database-test-'+n,eventId:state.id,wallet:wallet(n),build:BUILD.engine,status:'received',review:'pending',evidenceHash:hash,completedAt:new Date(Date.parse(state.startsAt)+n*1000).toISOString(),startedAt:state.startsAt};r.validation=n===3?{valid:false}:{valid:true,eventId:state.id,runId:r.id,wallet:r.wallet,build:r.build,evidenceHash:hash,startingLives:3,continues:0,debug:false,terminal:'game-over',score:12500};return r});
const seed=structuredClone(state),steps=[];
const ctx=()=>({wallet:admin,organizer:true,now:Date.parse(state.endsAt)+60000+state.version*1000,id:'db-test-'+state.version});
assert.throws(()=>transition(state,'finalize',{expectedVersion:state.version,reconciled:true},ctx()),/review-incomplete/);
function act(action,body,extra={}){let previous=state.version;const out=transition(state,action,{expectedVersion:previous,...body},{...ctx(),...extra});steps.push({previous,action,...out});state=out.state;}
for(let n=1;n<=3;n++)act('review',{runId:'database-test-'+n,decision:n===3?'rejected':'verified',reason:'Isolated hosted database rehearsal'});
act('finalize',{reconciled:true});const final=structuredClone(state);
for(let n=0;n<2;n++){let p=state.settlements[n],digest=String(n+1).repeat(40),now=ctx().now;let tx={$kind:'Transaction',Transaction:{digest,status:{success:true},checkpoint:'123',timestampMs:now,transaction:{sender:state.recipient},balanceChanges:[{address:state.recipient,coinType:state.terms.coinType,amount:'-'+p.amountUnits},{address:p.wallet,coinType:state.terms.coinType,amount:p.amountUnits}]}};
let expected={digest,sender:state.recipient,recipient:p.wallet,amountUnits:p.amountUnits,notBefore:Date.parse(final.final.finalizedAt),notAfter:now+1,now};let wrong=structuredClone(tx);wrong.Transaction.balanceChanges[1].amount='1';assert.throws(()=>verifyTransfer(wrong,expected));let paidAt=verifyTransfer(tx,expected);act('settle',{obligationId:p.id,digest},{settlement:{digest,wallet:p.wallet,amountUnits:p.amountUnits,paidAt}});}
const j=o=>"'"+JSON.stringify(o).replaceAll("'","''")+"'::jsonb";
let sql=`begin;
set local statement_timeout='15s';
create temp table crown_before as select (select count(*) from private.canopy_crown_state) as states,(select count(*) from private.canopy_crown_receipts) as receipts,(select count(*) from private.canopy_crown_audit) as audits;
create temp table crown_test_state (like private.canopy_crown_state including all);
create temp table crown_test_receipts (like private.canopy_crown_receipts including all);
create temp table crown_test_audit (like private.canopy_crown_audit including all);
alter table crown_test_receipts add foreign key(event_id) references crown_test_state(event_id);
alter table crown_test_audit add foreign key(event_id) references crown_test_state(event_id);
do $copy$ declare definition text; begin
 definition:=pg_get_functiondef('public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text)'::regprocedure);
 definition:=replace(definition,'public.canopy_crown_commit_v1','pg_temp.crown_test_commit');
 definition:=replace(definition,'private.canopy_crown_state','pg_temp.crown_test_state');
 definition:=replace(definition,'private.canopy_crown_receipts','pg_temp.crown_test_receipts');
 definition:=replace(definition,'private.canopy_crown_audit','pg_temp.crown_test_audit');
 definition:=replace(definition,'hashtextextended(eid,0)','hashtextextended(''isolated-organizer-test'',0)');
 execute definition;
end $copy$;
insert into crown_test_state(event_id,version,state) values('${seed.id}',1,${j(seed)});
`;
for(const s of steps)sql+=`select pg_temp.crown_test_commit(${s.previous},${j(s.state)},${j(s.receipts)},'${admin}','${s.action}') is not null as committed;\n`;
const changed={...state,version:state.version+1};
sql+=`do $checks$ declare n integer; begin
 if (select count(*) from crown_test_audit)<>6 then raise exception 'audit-count'; end if;
 if (select count(*) from crown_test_receipts)<>2 then raise exception 'receipt-count'; end if;
 if (select count(*) from crown_test_state,jsonb_array_elements(state->'settlements') s where s->>'status'='paid')<>2 then raise exception 'paid-records'; end if;
 begin perform pg_temp.crown_test_commit(${state.version-1},${j(changed)},'[]','${admin}','settle'); raise exception 'stale-accepted'; exception when others then if sqlerrm<>'version-conflict' then raise; end if; end;
 begin perform pg_temp.crown_test_commit(${state.version},${j(changed)},'[]','${admin}','review'); raise exception 'locked-accepted'; exception when others then if sqlerrm<>'event-locked' then raise; end if; end;
 begin perform pg_temp.crown_test_commit(${state.version},${j(changed)},'[]','${wallet(999)}','settle'); raise exception 'unauthorized-accepted'; exception when others then if sqlerrm<>'organizer-required' then raise; end if; end;
 begin perform pg_temp.crown_test_commit(${state.version},${j(changed)},${j(steps.at(-1).receipts)},'${admin}','settle'); raise exception 'duplicate-accepted'; exception when unique_violation then null; end;
 if (select version from crown_test_state)<>${state.version} or (select count(*) from crown_test_audit)<>6 then raise exception 'rollback-failed'; end if;
 if exists(select 1 from crown_before where states<>(select count(*) from private.canopy_crown_state) or receipts<>(select count(*) from private.canopy_crown_receipts) or audits<>(select count(*) from private.canopy_crown_audit)) then raise exception 'official-ledger-changed'; end if;
end $checks$;
select 'PASS' as result, 3 as reviews, 2 as paid_test_records, 6 as audit_records, true as stale_write_blocked,true as unauthorized_actor_blocked,true as finalized_edit_blocked,true as duplicate_rolled_back,true as official_ledger_unchanged, (select jsonb_agg(jsonb_build_object('amountUnits',s->>'amountUnits','status',s->>'status')) from crown_test_state,jsonb_array_elements(state->'settlements') s) as payouts;
rollback;
`;
fs.writeFileSync('/tmp/crown-hosted-test.sql',sql);console.log(JSON.stringify({generated:true,steps:steps.length,domainGuardsPassed:true,sqlBytes:sql.length}));
