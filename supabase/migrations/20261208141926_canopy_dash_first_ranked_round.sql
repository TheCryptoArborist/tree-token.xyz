create or replace function public.canopy_dash_keeper_v1(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date:=(clock_timestamp() at time zone 'UTC')::date; r private.canopy_dash_rounds%rowtype;
 -- Before cutover the keeper can fund the first game while the final quiz is running.
 entry_day date:=greatest(today,date '2026-12-09');
 champ text; committed text; pending numeric; legacy numeric;
begin
 perform pg_advisory_xact_lock(hashtextextended('canopy-dash-keeper-v1',0));
 if op='open' then
   select count(*)*50000000000::numeric into pending from private.canopy_dash_rounds where state in ('open','pending') and day<entry_day;
   select coalesce(sum(prize_amount_raw),0) into legacy from private.tree_knowledge_trial_rounds q
    where state in ('open','closed','tiebreak','scored') and not exists(
      select from private.tree_knowledge_trial_awards a where a.round_id=q.round_id
    );
   if (arg->>'availableRaw')::numeric>=pending+legacy+50000000000 then
     insert into private.canopy_dash_rounds(day) values(entry_day) on conflict do nothing;
   end if;
   return '{}'::jsonb;
 elsif op='registered' then
   update private.canopy_dash_rounds set state='registered',register_digest=arg->>'digest'
    where state='pending' and day=(arg->>'day')::date and winner=arg->>'winner' and commitment=arg->>'commitment';
   return '{}'::jsonb;
 elsif op<>'next' then raise exception 'Unknown operation'; end if;
 select * into r from private.canopy_dash_rounds where day<today and state in ('open','pending') order by day limit 1 for update;
 if not found then return null; end if;
 if r.state='open' then
   select wallet into champ from private.canopy_dash_runs where day=r.day and points>0
    order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet limit 1;
   if champ is null then
     update private.canopy_dash_rounds set state='empty' where day=r.day;
     return null;
   end if;
   select encode(sha256(convert_to(concat_ws('|','canopy-dash-v1',r.day,champ,receipt,points,score_at,moves::text,'50000000000'),'UTF8')),'hex')
    into committed from private.canopy_dash_runs where day=r.day and wallet=champ;
   update private.canopy_dash_rounds set state='pending',winner=champ,commitment=committed where day=r.day returning * into r;
 end if;
 return jsonb_build_object('day',r.day,'wallet',r.winner,'ledgerCommitment',r.commitment,'onchainDrawId','canopy-dash:'||r.day||':award','totalTickets','1','amountRaw','50000000000');
end $$;
