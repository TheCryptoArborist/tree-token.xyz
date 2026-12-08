-- Archive the prize-bearing rounds as well as the recent seven-day history.
-- A later empty questionnaire day must never push an unclaimed award off screen.
create or replace function public.read_tree_knowledge_trial_public_snapshot_v2()
returns jsonb language sql stable security definer set search_path='' set statement_timeout='5s' as $$
 with base as (select public.read_tree_knowledge_trial_public_snapshot_v1() as snapshot),
 current_round as (select snapshot,snapshot->'round'->>'roundId' as round_id from base),
 participation as (
   select (select count(*) from private.tree_knowledge_trial_passes p where p.round_id=c.round_id) as passes,
     count(a.attempt_id) as starts,
     count(a.attempt_id) filter(where a.submitted_at is not null and not a.disqualified) as completions
   from current_round c left join private.tree_knowledge_trial_attempts a on a.round_id=c.round_id
   group by c.round_id
 ),
 history_ids as (
   (select round_id from private.tree_knowledge_trial_rounds where state in ('scored','awarded','cancelled')
     order by challenge_closes_at desc limit 7)
   union select round_id from private.tree_knowledge_trial_rounds where state in ('scored','awarded')
   union select round_id from private.tree_knowledge_trial_awards
 ), history as (
   select r.round_id as "roundId", r.state,r.challenge_closes_at as "challengeClosesAt",
     (select count(*) from private.tree_knowledge_trial_attempts a where a.round_id=r.round_id
       and a.submitted_at is not null and not a.disqualified) as "submissionCount",
     case when r.state in ('scored','awarded') then r.winner_wallet end as "winnerWallet",
     case when r.state in ('scored','awarded') then winner.correct_count end as "winnerCorrectCount",
     case when r.state in ('scored','awarded') then winner.elapsed_ms end as "winnerElapsedMs",
     case when award.round_id is not null then jsonb_build_object(
       'onchainDrawId',award.onchain_draw_id,'wallet',award.wallet,'tokenType',award.token_type,
       'amountRaw',award.amount_raw::text,'claimable',award.awarded_at is not null and not award.claimed,
       'claimed',award.claimed,'claimTxDigest',award.claim_tx_digest,'awardedAt',award.awarded_at,'claimedAt',award.claimed_at
     ) end as award
   from history_ids ids join private.tree_knowledge_trial_rounds r using(round_id)
   left join private.tree_knowledge_trial_attempts winner on winner.attempt_id=r.winner_attempt_id
   left join private.tree_knowledge_trial_awards award on award.round_id=r.round_id
 )
 select c.snapshot || jsonb_build_object('participation',jsonb_build_object(
   'verifiedPasses',p.passes,'attemptsStarted',p.starts,'completedAttempts',p.completions,
   'completionRatePercent',coalesce(round(100.0*p.completions/nullif(p.starts,0)),0)::integer),
   'recentRounds',(select coalesce(jsonb_agg(to_jsonb(h) order by h."challengeClosesAt" desc),'[]'::jsonb) from history h))
 from current_round c cross join participation p;
$$;
revoke all on function public.read_tree_knowledge_trial_public_snapshot_v2() from public,anon,authenticated;
grant execute on function public.read_tree_knowledge_trial_public_snapshot_v2() to service_role;
