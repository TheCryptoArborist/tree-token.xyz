-- Existing entries retain their score, receipt and move log as attempt one.
alter table private.canopy_dash_runs
  add column attempt smallint not null default 1 check (attempt between 1 and 3),
  drop constraint canopy_dash_runs_pkey, drop constraint canopy_dash_runs_receipt_key,
  add primary key(day,wallet,attempt);
alter table private.canopy_dash_receipts drop constraint canopy_dash_receipts_cents_check,
  add check (cents>0);
create index canopy_dash_receipts_wallet_day on private.canopy_dash_receipts(wallet,finalized);
create function private.canopy_dash_board(round_day date, now_ms bigint)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('wallet',wallet,'score',points)
    order by points desc, score_at, steps, finished, wallet),'[]'::jsonb)
  from (
    select * from (
      select distinct on (wallet) wallet,points,score_at,jsonb_array_length(moves) as steps,started+score_at as finished
      from private.canopy_dash_runs where day=round_day and (started+30000<=now_ms or points=320)
      order by wallet,points desc,score_at,steps,finished,attempt
    ) best order by points desc,score_at,steps,finished,wallet limit 100
  ) leaders;
$$;
revoke all on function private.canopy_dash_board(date,bigint) from public,anon,authenticated;

create or replace function public.canopy_dash_keeper_v1(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date:=(clock_timestamp() at time zone 'UTC')::date; r private.canopy_dash_rounds%rowtype;
 -- Before cutover the keeper can fund the first game while the final quiz is running.
 entry_day date:=greatest(today,date '2026-12-09');
 terms jsonb; champ text; winning_attempt smallint; committed text; pending numeric; legacy numeric;
begin
 perform pg_advisory_xact_lock(hashtextextended('canopy-dash-keeper-v1',0));
 if op in ('terms','open') then
   terms:=private.canopy_dash_prize(entry_day);
   if op='terms' then return terms || jsonb_build_object('day',entry_day); end if;
   -- Old workers can only attest TREE balances. Bind newer reads to both asset and day.
   if coalesce(arg->>'tokenType','0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE') <> terms->>'tokenType'
      or (arg ? 'day' and (arg->>'day')::date is distinct from entry_day) then return '{}'::jsonb; end if;
   select coalesce(sum(amount_raw),0) into pending from private.canopy_dash_rounds where state in ('open','pending') and day<entry_day and coin_type=terms->>'tokenType';
   select coalesce(sum(prize_amount_raw),0) into legacy from private.tree_knowledge_trial_rounds q
    where terms->>'tokenType'='0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE' and state in ('open','closed','tiebreak','scored') and not exists(
      select from private.tree_knowledge_trial_awards a where a.round_id=q.round_id
    );
   if (arg->>'availableRaw')::numeric>=pending+legacy+(terms->>'amountRaw')::numeric then
     insert into private.canopy_dash_rounds(day,coin_type,amount_raw) values(entry_day,terms->>'tokenType',(terms->>'amountRaw')::numeric) on conflict do nothing;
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
   select wallet,attempt into champ,winning_attempt from private.canopy_dash_runs where day=r.day and points>0
    order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet,attempt limit 1;
   if champ is null then
     update private.canopy_dash_rounds set state='empty' where day=r.day;
     return null;
   end if;
   select encode(sha256(convert_to(concat_ws('|','canopy-dash-prize-v2',r.day,champ,receipt,points,score_at,moves::text,r.coin_type,r.amount_raw::text),'UTF8')),'hex')
    into committed from private.canopy_dash_runs where day=r.day and wallet=champ and attempt=winning_attempt;
   update private.canopy_dash_rounds set state='pending',winner=champ,commitment=committed where day=r.day returning * into r;
 end if;
 return jsonb_build_object('day',r.day,'wallet',r.winner,'ledgerCommitment',r.commitment,'onchainDrawId','canopy-dash:'||r.day||':award','totalTickets','1','amountRaw',r.amount_raw::text,'tokenType',r.coin_type);
end $$;

create or replace function public.canopy_dash_player_v1(op text, token text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 t timestamptz:=clock_timestamp(); today date:=(t at time zone 'UTC')::date;
 ms bigint:=floor(extract(epoch from t)*1000); midnight_ms bigint:=extract(epoch from (today::timestamp at time zone 'UTC'))*1000;
 who text; buy text; total numeric; earned int; used int; wanted int;
  run private.canopy_dash_runs%rowtype; gate boolean; n int; dir int; elapsed int; delta int; fr jsonb;
begin
 if op='session' then
   delete from private.canopy_dash_sessions where expires_at<=t;
   insert into private.canopy_dash_sessions(token_hash,nonce,wallet,expires_at) values(token,arg->>'nonce',arg->>'wallet',t+interval '1 hour');
   return '{}'::jsonb;
 end if;
 select wallet into strict who from private.canopy_dash_sessions where token_hash=token and expires_at>t and not revoked;
 if arg ? 'wallet' and arg->>'wallet' is distinct from who then raise exception 'Wrong connected wallet'; end if;
 if op='logout' then update private.canopy_dash_sessions set revoked=true where token_hash=token; return '{}'::jsonb; end if;
 if op='receipt' then
   if ((arg->>'finalized')::timestamptz at time zone 'UTC')::date<>today or (arg->>'finalized')::timestamptz>t then raise exception 'Wrong purchase day'; end if;
   insert into private.canopy_dash_receipts values(arg->>'digest',who,(arg->>'finalized')::timestamptz,(arg->>'cents')::bigint) on conflict do nothing;
 elsif op='claimed' then
   update private.canopy_dash_rounds set state='claimed',claim_digest=arg->>'digest'
   where day=(arg->>'day')::date and winner=who and (state='registered' or (state='claimed' and claim_digest=arg->>'digest'));
   if not found then raise exception 'Award not registered'; end if;
 elsif op='move' then
   if arg->>'day' is distinct from today::text then raise exception 'Round closed'; end if;
   select * into strict run from private.canopy_dash_runs where day=today and wallet=who and attempt=coalesce((arg->>'attempt')::int,1) for update;
   n=(arg->>'seq')::int; dir=(arg->>'direction')::int;
   if n between 1 and jsonb_array_length(run.moves) then
     fr=run.moves->(n-1);
     if (fr->>'direction')::int=dir then return fr; end if;
     raise exception 'Sequence conflict';
   end if;
   elapsed=floor(extract(epoch from clock_timestamp())*1000)-run.started;
   delta=(arg->>'delta')::int;
   if run.points>=320 or n is null or n<>jsonb_array_length(run.moves)+1 or dir is null or dir not between 0 and 4 or elapsed not between 0 and 29999
      or elapsed-coalesce((run.moves->-1->>'at')::int,-85)<85 or delta is null or delta not in (0,10,30)
      then raise exception 'Move expired or out of sequence'; end if;
   fr=jsonb_build_object('seq',n,'direction',dir,'at',elapsed);
   update private.canopy_dash_runs set moves=moves||jsonb_build_array(fr), points=points+delta,
     score_at=case when delta>0 then elapsed else score_at end where day=today and wallet=who and attempt=run.attempt;
   return fr;
 elsif op not in ('status','start','run') then raise exception 'Unknown operation'; end if;
 if op='run' then
   select * into strict run from private.canopy_dash_runs where day=today and wallet=who and attempt=coalesce((arg->>'attempt')::int,1);
   return jsonb_build_object('day',today,'attempt',run.attempt,'moves',run.moves);
 end if;
 select (ms+30000<midnight_ms+86400000 and exists(select from private.canopy_dash_rounds where day=today and state='open')) into gate;
 -- A start names its ordinal so retries cannot spend the next available run.
 if op='start' then
   perform pg_advisory_xact_lock(hashtextextended('canopy-run:'||today::text||who,0));
 end if;
 select count(*) into used from private.canopy_dash_runs where day=today and wallet=who;
 wanted:=coalesce((arg->>'attempt')::int,1);
 select sum(cents), (array_agg(digest order by ts,digest))[1] into total,buy from (
   select tx_digest as digest,finalized_at as ts,qualifying_usd_cents as cents
     from private.tree_raffle_verified_buys where buyer=who and qualifying_usd_cents>0
       and finalized_at>=today::timestamp at time zone 'UTC' and finalized_at<=t
   union all select f.digest,f.finalized,f.cents from private.canopy_dash_receipts f
     where f.wallet=who and f.finalized>=today::timestamp at time zone 'UTC' and f.finalized<=t
       and not exists(select from private.tree_raffle_verified_buys v where v.tx_digest=f.digest
         and v.buyer=who and v.qualifying_usd_cents>0)
 ) buys;
 earned:=greatest(used,least(3,floor(coalesce(total,0)/500))::int);
 if op='start' then
   if (arg ? 'day' and arg->>'day' is distinct from today::text) or wanted not between 1 and 3
      or wanted>used+1 then raise exception 'Wrong ranked attempt'; end if;
   if wanted=used+1 then
     ms:=floor(extract(epoch from clock_timestamp())*1000);
     if not gate or ms+30000>=midnight_ms+86400000 or wanted>earned or exists (
       select from private.canopy_dash_runs where day=today and wallet=who and points<320 and started+30000>ms
     ) then raise exception 'No eligible open round'; end if;
     insert into private.canopy_dash_runs(day,wallet,attempt,receipt,started) values(today,who,wanted,buy,ms);
     used:=wanted;
   end if;
 end if;
 select * into run from private.canopy_dash_runs where day=today and wallet=who order by attempt desc limit 1;
 return jsonb_build_object('wallet',who,'day',today,'now',ms,'prize',private.canopy_dash_prize(today),'open',gate,'eligible',earned>used,'runsEarned',earned,'runsUsed',used,'runsRemaining',earned-used,'purchaseCents',coalesce(total,0),'closes',midnight_ms+86400000,
  'run',case when run.started is not null then jsonb_build_object('attempt',run.attempt,'started',run.started,'moves',run.moves,'points',run.points) end,
  'board',private.canopy_dash_board(today, ms),
  'myScore',(select max(points) from private.canopy_dash_runs where day=today and wallet=who and (started+30000<=ms or points=320)),
  'awards',coalesce((select jsonb_agg(jsonb_build_object('day',day,'state',state,'digest',claim_digest,'prize',private.canopy_dash_prize(day)) order by day desc)
    from private.canopy_dash_rounds where winner=who and state in ('registered','claimed')),'[]'),
  'previous',jsonb_build_object('day',today-1,'state',(select state from private.canopy_dash_rounds where day=today-1),
    'winner',(select winner from private.canopy_dash_rounds where day=today-1)));
end $$;

create or replace function public.canopy_dash_scores_v1(player text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  today date := (statement_timestamp() at time zone 'UTC')::date;
  cutoff bigint := floor(extract(epoch from statement_timestamp()) * 1000) - 30000;
begin
  if player is not null then
    return jsonb_build_object('wallet',player,'best',(
      select max(points) from private.canopy_dash_runs where wallet=player and (started<=cutoff or points=320)
    ));
  end if;
  return jsonb_build_object('day',today,'prize',private.canopy_dash_prize(today),'board',private.canopy_dash_board(today,cutoff+30000));
end $$;
