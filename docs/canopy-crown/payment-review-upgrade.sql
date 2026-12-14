-- Existing Crown ledger only. Preserve the function's existing grants.
do $$ begin
  if (select md5(prosrc) from pg_proc where oid='public.canopy_crown_commit_v1(integer,jsonb,jsonb,text,text)'::regprocedure) is distinct from 'c5f383c779c1e507e7e3c377046b5d24' then
    raise exception 'unexpected-crown-ledger-version';
  end if;
end $$;
create or replace function public.canopy_crown_commit_v1(p_expected_version integer,p_state jsonb,p_receipts jsonb,p_actor text,p_action text)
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
