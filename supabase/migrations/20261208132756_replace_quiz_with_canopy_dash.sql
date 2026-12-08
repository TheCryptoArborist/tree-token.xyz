-- Finish the last advertised purchase window. Only unopened, unused rounds may be retired.
lock table private.tree_knowledge_trial_rounds in share row exclusive mode;
do $$
begin
 if exists (
   select from private.tree_knowledge_trial_rounds r
   where r.challenge_opens_at >= timestamptz '2026-12-09 00:00:00+00' and r.state in ('draft','open')
     and (r.purchase_window_opens_at <= clock_timestamp()
       or exists(select from private.tree_knowledge_trial_passes p where p.round_id=r.round_id)
       or exists(select from private.tree_knowledge_trial_attempts a where a.round_id=r.round_id)
       or exists(select from private.tree_knowledge_trial_awards a where a.round_id=r.round_id))
 ) then raise exception 'An advertised or entered questionnaire round requires review'; end if;
end $$;
update private.tree_knowledge_trial_rounds
set state='cancelled',resolved_at=clock_timestamp(),updated_at=clock_timestamp()
where challenge_opens_at>=timestamptz '2026-12-09 00:00:00+00' and state in ('draft','open');
alter table private.tree_knowledge_trial_rounds add constraint knowledge_trial_final_window
check(state not in ('open','draft') or challenge_opens_at<timestamptz '2026-12-09 00:00:00+00');
alter table private.canopy_dash_rounds add constraint canopy_dash_first_window check(day>=date '2026-12-09');

-- Both the hourly and deploy-time rotators skip an existing terminal state.
-- Keep the administrative read and all past attempts, tiebreaks and claims available.
alter function public.read_tree_knowledge_trial_round_setup_v1(text) set schema private;
revoke execute on function private.read_tree_knowledge_trial_round_setup_v1(text) from public,anon,authenticated,service_role;
create function public.read_tree_knowledge_trial_round_setup_v1(p_round_id text)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(private.read_tree_knowledge_trial_round_setup_v1(p_round_id),
   case when p_round_id ~ '^knowledge:[0-9]{4}-[0-9]{2}-[0-9]{2}$' and p_round_id>='knowledge:2026-12-09'
        then jsonb_build_object('roundId',p_round_id,'state','retired','readyForReview',false) end);
$$;
revoke all on function public.read_tree_knowledge_trial_round_setup_v1(text) from public,anon,authenticated;
grant execute on function public.read_tree_knowledge_trial_round_setup_v1(text) to service_role;
