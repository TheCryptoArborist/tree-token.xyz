-- Isolated, service-only integration-test storage on the existing database.
create table private.canopy_rehearsal_state (
 rehearsal_id uuid primary key,
 version integer not null check(version>0),
 state jsonb not null check((state->>'version')::integer=version),
 updated_at timestamptz not null default clock_timestamp()
);
alter table private.canopy_rehearsal_state enable row level security;
revoke all on private.canopy_rehearsal_state from public,anon,authenticated;
grant select,insert,update on private.canopy_rehearsal_state to service_role;
create function public.canopy_rehearsal_read_v1(p_rehearsal_id uuid) returns jsonb
language sql security invoker set search_path='' as $$
 select state from private.canopy_rehearsal_state where rehearsal_id=p_rehearsal_id;
$$;
create function public.canopy_rehearsal_commit_v1(p_rehearsal_id uuid,p_expected_version integer,p_state jsonb,p_actor text,p_action text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare previous integer;
begin
 if p_action not in ('start','evidence','verify-score') then raise exception 'action-closed'; end if;
 if p_action='verify-score' and p_actor<>('0x'||repeat('c',64)) then raise exception 'organizer-required'; end if;
 if p_state->>'id'<>'canopy-crown-89-2026-12' or (p_state->>'version')::integer<>p_expected_version+1 then raise exception 'invalid-state'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_rehearsal_id::text,0));
 select version into previous from private.canopy_rehearsal_state where rehearsal_id=p_rehearsal_id;
 if coalesce(previous,0)<>p_expected_version then raise exception 'version-conflict'; end if;
 insert into private.canopy_rehearsal_state(rehearsal_id,version,state) values(p_rehearsal_id,p_expected_version+1,p_state)
 on conflict(rehearsal_id) do update set version=excluded.version,state=excluded.state,updated_at=clock_timestamp();
 return p_state;
end $$;
revoke all on function public.canopy_rehearsal_read_v1(uuid),public.canopy_rehearsal_commit_v1(uuid,integer,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.canopy_rehearsal_read_v1(uuid),public.canopy_rehearsal_commit_v1(uuid,integer,jsonb,text,text) to service_role;
