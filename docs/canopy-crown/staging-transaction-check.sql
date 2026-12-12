-- Existing preview project only. All synthetic writes roll back; no organizer is granted.
begin;
set local role service_role;
do $$
declare s jsonb; w text := '0x'||repeat('a',64); d text := repeat('d',40);
begin
 if public.canopy_crown_read_v1() is not null then raise exception 'Expected empty staging ledger'; end if;
 s:=jsonb_build_object('id','canopy-crown-89-2026-12','version',1,'terms',private.arcade_event_terms_v2(),'status','scheduled');
 perform public.canopy_crown_commit_v1(0,s,'[]',w,'intent');
 begin
  perform public.canopy_crown_commit_v1(0,s,'[]',w,'intent');
  raise exception 'Stale commit incorrectly accepted';
 exception when others then if sqlerrm not like '%version-conflict%' then raise; end if;
 end;
 s:=jsonb_set(s,'{version}','2');
 perform public.canopy_crown_commit_v1(1,s,jsonb_build_array(jsonb_build_object('digest',d,'kind','entry')),w,'confirm');
 begin
  perform public.canopy_crown_commit_v1(2,jsonb_set(s,'{version}','3'),jsonb_build_array(jsonb_build_object('digest',d,'kind','entry')),w,'confirm');
  raise exception 'Duplicate receipt incorrectly accepted';
 exception when unique_violation then null;
 end;
 if (public.canopy_crown_read_v1()->>'version')::integer<>2 or (select count(*) from private.canopy_crown_audit)<>2 or (select count(*) from private.canopy_crown_receipts)<>1 then raise exception 'Atomic rollback failed';end if;
 begin
  perform public.canopy_crown_commit_v1(2,jsonb_set(s,'{version}','3'),'[]',w,'verify-score');
  raise exception 'Unauthorized organizer incorrectly accepted';
 exception when others then if sqlerrm not like '%organizer-required%' then raise;end if;
 end;
end $$;
rollback;
select 'passed' as transactional_checks,
 (select count(*) from private.canopy_crown_state) as remaining_events,
 (select count(*) from private.canopy_crown_receipts) as remaining_receipts,
 (select count(*) from private.canopy_crown_audit) as remaining_audit_rows,
 (select count(*) from private.arcade_event_organizers) as assigned_organizers;
