-- Additive; old SUI/USDC drafts and their history remain untouched.
create table private.canopy_crown_state (
 event_id text primary key check(event_id='canopy-crown-89-2026-12'),
 version integer not null check(version>=0),
 state jsonb not null check(jsonb_typeof(state)='object' and (state->>'version')::integer=version and state->>'id'=event_id),
 updated_at timestamptz not null default clock_timestamp()
);
create table private.canopy_crown_receipts (
 digest text primary key check(length(digest) between 32 and 64),
 event_id text not null references private.canopy_crown_state(event_id),
 kind text not null check(kind in ('entry','extra-payment','prize','refund')),
 recorded_at timestamptz not null default clock_timestamp()
);
create table private.canopy_crown_audit (
 event_id text not null references private.canopy_crown_state(event_id),
 version integer not null,
 actor text not null check(actor ~ '^0x[0-9a-f]{64}$'),
 action text not null,
 snapshot jsonb not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(event_id,version)
);
alter table private.canopy_crown_state enable row level security;
alter table private.canopy_crown_receipts enable row level security;
alter table private.canopy_crown_audit enable row level security;
revoke all on private.canopy_crown_state,private.canopy_crown_receipts,private.canopy_crown_audit from public,anon,authenticated;
grant select,insert,update on private.canopy_crown_state to service_role;
grant select,insert on private.canopy_crown_receipts,private.canopy_crown_audit to service_role;
create function public.canopy_crown_read_v1() returns jsonb language sql security invoker set search_path='' as $$
 select state from private.canopy_crown_state where event_id='canopy-crown-89-2026-12';
$$;
-- Only a trusted service may call this. Its HTTP layer authenticates sessions and
-- validates chain/evidence facts. Admin allowlist is rechecked inside the transaction.
create function public.canopy_crown_commit_v1(p_expected_version integer,p_state jsonb,p_receipts jsonb,p_actor text,p_action text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare current_row private.canopy_crown_state; receipt jsonb; eid text := 'canopy-crown-89-2026-12';
begin
 perform pg_advisory_xact_lock(hashtextextended(eid,0));
 if p_action in ('search-payments','reconcile-payment','verify-score','review','disqualify','finalize','settle','retry-awards','incident','cancel','review-notice') and not exists(select 1 from private.arcade_event_organizers where wallet=p_actor and enabled) then raise exception 'organizer-required'; end if;
 select * into current_row from private.canopy_crown_state where event_id=eid for update;
 if (found and current_row.version<>p_expected_version) or (not found and p_expected_version<>0) then raise exception 'version-conflict'; end if;
 if p_state->>'id' is distinct from eid or (p_state->>'version')::integer is distinct from p_expected_version+1 or p_state->'terms' is distinct from private.arcade_event_terms_v2() then raise exception 'invalid-state'; end if;
 if current_row.state->>'status' in ('finalized','cancelled') and p_action not in ('settle','retry-awards','review-notice') then raise exception 'event-locked'; end if;
 insert into private.canopy_crown_state(event_id,version,state) values(eid,p_expected_version+1,p_state)
 on conflict(event_id) do update set version=excluded.version,state=excluded.state,updated_at=clock_timestamp();
 for receipt in select * from jsonb_array_elements(p_receipts) loop
  insert into private.canopy_crown_receipts(digest,event_id,kind) values(receipt->>'digest',eid,receipt->>'kind');
 end loop;
 insert into private.canopy_crown_audit(event_id,version,actor,action,snapshot) values(eid,p_expected_version+1,p_actor,p_action,p_state);
 return p_state;
end $$;
create function public.canopy_crown_organizer_v1(p_token_sha256 text,p_origin text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare s jsonb; begin
 s:=public.arcade_growth_read_session_v1(p_token_sha256,p_origin);
 return exists(select 1 from private.arcade_event_organizers where wallet=s->>'wallet' and enabled);
end $$;
revoke all on function public.canopy_crown_read_v1(),public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text),public.canopy_crown_organizer_v1(text,text) from public,anon,authenticated;
grant execute on function public.canopy_crown_read_v1(),public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text),public.canopy_crown_organizer_v1(text,text) to service_role;
