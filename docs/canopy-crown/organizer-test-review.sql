create function public.canopy_crown_owner_rehearsal_commit_v2(p_owner text,p_expires_at bigint,p_expected_version integer,p_state jsonb,p_action text) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare previous integer;
begin
 if p_action not in ('start','evidence','verify-score','review-test') then raise exception 'action-closed'; end if;
 if p_expires_at<=extract(epoch from clock_timestamp())*1000 then raise exception 'rehearsal-closed'; end if;
 if p_state->>'id' is distinct from 'canopy-crown-89-2026-12'
 or p_state->'rehearsal'->>'owner' is distinct from p_owner
 or (p_state->'rehearsal'->>'expiresAt')::bigint is distinct from p_expires_at
 or (p_state->>'version')::integer is distinct from p_expected_version+1
 or p_state->>'status' is distinct from 'scheduled'
 or p_state->'intents' is distinct from '[]'::jsonb
 or p_state->'grants' is distinct from '[]'::jsonb
 or p_state->'settlements' is distinct from '[]'::jsonb
 or p_state->'final' is distinct from 'null'::jsonb
 then raise exception 'invalid-rehearsal-state'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner||':'||p_expires_at::text,0));
 select version into previous from private.canopy_crown_owner_rehearsals where owner=p_owner and expires_at=p_expires_at;
 if coalesce(previous,0)<>p_expected_version then raise exception 'version-conflict'; end if;
 insert into private.canopy_crown_owner_rehearsals(owner,expires_at,version,state)
 values(p_owner,p_expires_at,p_expected_version+1,p_state)
 on conflict(owner,expires_at) do update set version=excluded.version,state=excluded.state,updated_at=clock_timestamp();
 return p_state;
end $$;
revoke all on function public.canopy_crown_owner_rehearsal_commit_v2(text,bigint,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.canopy_crown_owner_rehearsal_commit_v2(text,bigint,integer,jsonb,text) to service_role;
