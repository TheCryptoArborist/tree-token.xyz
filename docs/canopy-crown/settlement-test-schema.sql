-- Additive server-only practice data; never references official reward/ledger tables.
create table private.canopy_settlement_test_state(owner text primary key check(owner ~ '^0x[0-9a-f]{64}$'),version integer not null,state jsonb not null,updated_at timestamptz not null default clock_timestamp(),check(version>0 and (state->>'version')::integer=version and state->>'testOnly'='true' and state->'grants'='[]'::jsonb));
create table private.canopy_settlement_test_receipts(owner text references private.canopy_settlement_test_state(owner),digest text not null,primary key(owner,digest));
create table private.canopy_settlement_test_audit(owner text references private.canopy_settlement_test_state(owner),version integer not null,action text not null,reason text not null,recorded_at timestamptz not null default clock_timestamp(),primary key(owner,version));
alter table private.canopy_settlement_test_state enable row level security;
alter table private.canopy_settlement_test_receipts enable row level security;
alter table private.canopy_settlement_test_audit enable row level security;
revoke all on private.canopy_settlement_test_state,private.canopy_settlement_test_receipts,private.canopy_settlement_test_audit from public,anon,authenticated;
grant select,insert,update on private.canopy_settlement_test_state to service_role;
grant select,insert on private.canopy_settlement_test_receipts,private.canopy_settlement_test_audit to service_role;
create function public.canopy_settlement_test_read_v1(p_owner text) returns jsonb language sql security invoker set search_path='' as $$
select jsonb_build_object('state',s.state,'savedAt',s.updated_at,'history',coalesce((select jsonb_agg(jsonb_build_object('action',a.action,'reason',a.reason,'at',a.recorded_at) order by a.version) from private.canopy_settlement_test_audit a where a.owner=p_owner),'[]'::jsonb)) from private.canopy_settlement_test_state s where s.owner=p_owner and exists(select 1 from private.arcade_event_organizers where wallet=p_owner and enabled);
$$;
create function public.canopy_settlement_test_commit_v1(p_owner text,p_expected_version integer,p_state jsonb,p_receipts jsonb,p_action text,p_reason text) returns void language plpgsql security invoker set search_path='' as $$
declare previous private.canopy_settlement_test_state; r jsonb;
begin
 if not exists(select 1 from private.arcade_event_organizers where wallet=p_owner and enabled) then raise exception 'organizer-required'; end if;
 if p_action not in ('review','finalize','settle') then raise exception 'action-closed'; end if;
 perform pg_advisory_xact_lock(hashtextextended('settlement-test:'||p_owner,0));
 select * into previous from private.canopy_settlement_test_state where owner=p_owner for update;
 if coalesce(previous.version,0)<>p_expected_version then raise exception 'version-conflict'; end if;
 if p_state->>'id' is distinct from 'canopy-crown-89-2026-12' or (p_state->>'version')::integer is distinct from p_expected_version+1 or p_state->>'testOnly' is distinct from 'true' or p_state->'grants' is distinct from '[]'::jsonb then raise exception 'invalid-state'; end if;
 if previous.state->>'status'='finalized' and p_action<>'settle' then raise exception 'event-locked'; end if;
 insert into private.canopy_settlement_test_state(owner,version,state) values(p_owner,p_expected_version+1,p_state) on conflict(owner) do update set version=excluded.version,state=excluded.state,updated_at=clock_timestamp();
 for r in select * from jsonb_array_elements(p_receipts) loop
  if r->>'kind'<>'prize' then raise exception 'invalid-receipt'; end if;
  insert into private.canopy_settlement_test_receipts(owner,digest) values(p_owner,r->>'digest');
 end loop;
 insert into private.canopy_settlement_test_audit(owner,version,action,reason) values(p_owner,p_expected_version+1,p_action,p_reason);
end $$;
revoke all on function public.canopy_settlement_test_read_v1(text),public.canopy_settlement_test_commit_v1(text,integer,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.canopy_settlement_test_read_v1(text),public.canopy_settlement_test_commit_v1(text,integer,jsonb,jsonb,text,text) to service_role;
