-- A round snapshots its prize when funded. Unscheduled rounds keep the original TREE terms.
create table private.canopy_dash_assets (
 coin_type text primary key, symbol text unique not null, decimals smallint not null check(decimals between 0 and 18)
);
insert into private.canopy_dash_assets(coin_type,symbol,decimals) values
 ('0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE','TREE',6),
 ('0xaafb102dd0902f5055cadecd687fb5b71ca82ef0e0285d90afde828ec58ca96b::btc::BTC','wBTC',8),
 ('0x0000000000000000000000000000000000000000000000000000000000000002::sui::SUI','SUI',9),
 ('0xbfac5e1c6bf6ef29b12f7723857695fd2f4da9a11a7d88162c15e9124c243a4a::victory_token::VICTORY_TOKEN','VICTORY',6),
 ('0xdeb831e796f16f8257681c0d5d4108fa94333060300b2459133a96631bf470b8::suitrump::SUITRUMP','SUITRUMP',6),
 ('0x9d297676e7a4b771ab023291377b2adfaa4938fb9080b8d12430e4b108b836a9::xaum::XAUM','XAUM',9);
create table private.canopy_dash_prize_schedule (
 day date primary key, coin_type text not null references private.canopy_dash_assets,
 amount_raw numeric(20,0) not null check(amount_raw between 1 and 18446744073709551615)
);
alter table private.canopy_dash_assets enable row level security;
alter table private.canopy_dash_prize_schedule enable row level security;
revoke all on private.canopy_dash_assets,private.canopy_dash_prize_schedule from public,anon,authenticated;
alter table private.canopy_dash_rounds
 add column coin_type text not null default '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE' references private.canopy_dash_assets,
 add column amount_raw numeric(20,0) not null default 50000000000 check(amount_raw between 1 and 18446744073709551615);

create function private.canopy_dash_prize(d date) returns jsonb language sql stable set search_path='' as $$
 with terms as (
   select coalesce(r.coin_type,s.coin_type,'0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE') coin_type,
          coalesce(r.amount_raw,s.amount_raw,50000000000) amount
   from (select d as day) k left join private.canopy_dash_rounds r using(day)
   left join private.canopy_dash_prize_schedule s using(day)
 )
 select jsonb_build_object('tokenType',t.coin_type,'amountRaw',t.amount::text,'symbol',a.symbol,'decimals',a.decimals,
   'label',to_char(trunc(display_amount),'FM999,999,999,999,999,999,990') ||
           coalesce(substring(trim_scale(display_amount)::text from '[.][0-9]+'),'') || ' ' || a.symbol)
 from terms t join private.canopy_dash_assets a using(coin_type)
 cross join lateral (select t.amount/power(10::numeric,a.decimals) as display_amount) formatted
$$;
revoke all on function private.canopy_dash_prize(date) from public,anon,authenticated;

-- Only operators can schedule. Amounts use human units and must convert exactly to u64.
create function public.canopy_dash_schedule_prize_v1(p_day date,p_coin_type text,p_amount numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare raw numeric; places smallint;
begin
 perform pg_advisory_xact_lock(hashtextextended('canopy-dash-keeper-v1',0));
 if p_day is null or p_day <= (clock_timestamp() at time zone 'UTC')::date or
    exists(select from private.canopy_dash_rounds where day=p_day) then
   raise exception 'Choose a future UTC day without an open round';
 end if;
 select decimals into strict places from private.canopy_dash_assets where coin_type=p_coin_type;
 raw:=p_amount*power(10::numeric,places);
 if raw is null or not(raw between 1 and 18446744073709551615) or trunc(raw)<>raw then
   raise exception 'Amount outside exact coin precision or u64 range';
 end if;
 insert into private.canopy_dash_prize_schedule values(p_day,p_coin_type,raw)
 on conflict (day) do update set coin_type=excluded.coin_type,amount_raw=excluded.amount_raw;
 return private.canopy_dash_prize(p_day);
end $$;
revoke all on function public.canopy_dash_schedule_prize_v1(date,text,numeric) from public,anon,authenticated;
grant execute on function public.canopy_dash_schedule_prize_v1(date,text,numeric) to service_role;

create or replace function public.canopy_dash_keeper_v1(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date:=(clock_timestamp() at time zone 'UTC')::date; r private.canopy_dash_rounds%rowtype;
 -- Before cutover the keeper can fund the first game while the final quiz is running.
 entry_day date:=greatest(today,date '2026-12-09');
 terms jsonb; champ text; committed text; pending numeric; legacy numeric;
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
   select wallet into champ from private.canopy_dash_runs where day=r.day and points>0
    order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet limit 1;
   if champ is null then
     update private.canopy_dash_rounds set state='empty' where day=r.day;
     return null;
   end if;
   select encode(sha256(convert_to(concat_ws('|','canopy-dash-prize-v2',r.day,champ,receipt,points,score_at,moves::text,r.coin_type,r.amount_raw::text),'UTF8')),'hex')
    into committed from private.canopy_dash_runs where day=r.day and wallet=champ;
   update private.canopy_dash_rounds set state='pending',winner=champ,commitment=committed where day=r.day returning * into r;
 end if;
 return jsonb_build_object('day',r.day,'wallet',r.winner,'ledgerCommitment',r.commitment,'onchainDrawId','canopy-dash:'||r.day||':award','totalTickets','1','amountRaw',r.amount_raw::text,'tokenType',r.coin_type);
end $$;

create or replace function public.canopy_dash_player_v1(op text, token text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 t timestamptz:=clock_timestamp(); today date:=(t at time zone 'UTC')::date;
 ms bigint:=floor(extract(epoch from t)*1000); midnight_ms bigint:=extract(epoch from (today::timestamp at time zone 'UTC'))*1000;
 who text; buy text; run private.canopy_dash_runs%rowtype; gate boolean; n int; dir int; elapsed int; delta int; fr jsonb;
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
   if arg->>'day'<>today::text then raise exception 'Round closed'; end if;
   select * into strict run from private.canopy_dash_runs where day=today and wallet=who for update;
   n=(arg->>'seq')::int; dir=(arg->>'direction')::int;
   if n between 1 and jsonb_array_length(run.moves) then
     fr=run.moves->(n-1);
     if (fr->>'direction')::int=dir then return fr; end if;
     raise exception 'Sequence conflict';
   end if;
   elapsed=floor(extract(epoch from clock_timestamp())*1000)-run.started;
   delta=(arg->>'delta')::int;
   if n is null or n<>jsonb_array_length(run.moves)+1 or dir is null or dir not between 0 and 4 or elapsed not between 0 and 29999
      or elapsed-coalesce((run.moves->-1->>'at')::int,-85)<85 or delta is null or delta not in (0,10,30)
      then raise exception 'Move expired or out of sequence'; end if;
   fr=jsonb_build_object('seq',n,'direction',dir,'at',elapsed);
   update private.canopy_dash_runs set moves=moves||jsonb_build_array(fr), points=points+delta,
     score_at=case when delta>0 then elapsed else score_at end where day=today and wallet=who;
   return fr;
 elsif op not in ('status','start','run') then raise exception 'Unknown operation'; end if;
 if op='run' then
   select * into strict run from private.canopy_dash_runs where day=today and wallet=who;
   return jsonb_build_object('day',today,'moves',run.moves);
 end if;
 select (ms+30000<midnight_ms+86400000 and exists(select from private.canopy_dash_rounds where day=today and state='open')) into gate;
 select digest into buy from (
   select tx_digest as digest,finalized_at as ts from private.tree_raffle_verified_buys
     where buyer=who and qualifies and qualifying_usd_cents>=500 and finalized_at>=today::timestamp at time zone 'UTC' and finalized_at<=t
   union all select f.digest,f.finalized from private.canopy_dash_receipts f
     where not exists(select from private.tree_raffle_verified_buys v where v.tx_digest=f.digest) and f.wallet=who and finalized>=today::timestamp at time zone 'UTC' and finalized<=t
 ) buys order by ts,digest limit 1;
 if op='start' and not exists(select from private.canopy_dash_runs where day=today and wallet=who) then
   if not gate or buy is null or ms+30000>=midnight_ms+86400000 then raise exception 'No eligible open round'; end if;
   insert into private.canopy_dash_runs(day,wallet,receipt,started) values(today,who,buy,ms) on conflict(day,wallet) do nothing;
 end if;
 select * into run from private.canopy_dash_runs where day=today and wallet=who;
 return jsonb_build_object('wallet',who,'day',today,'now',ms,'prize',private.canopy_dash_prize(today),'open',gate,'eligible',buy is not null,'closes',midnight_ms+86400000,
  'run',case when run.started is not null then jsonb_build_object('started',run.started,'moves',run.moves) end,
  'board',coalesce((select jsonb_agg(row_to_json(b)) from (select wallet,points as score from private.canopy_dash_runs
    where day=today and started+30000<=ms order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet limit 100) b),'[]'),
  'myScore',run.points,'awards',coalesce((select jsonb_agg(jsonb_build_object('day',day,'state',state,'digest',claim_digest,'prize',private.canopy_dash_prize(day)) order by day desc)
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
      select max(points) from private.canopy_dash_runs where wallet=player and started<=cutoff
    ));
  end if;
  return jsonb_build_object('day',today,'prize',private.canopy_dash_prize(today),'board',coalesce((
    select jsonb_agg(jsonb_build_object('wallet',wallet,'score',points) order by position)
    from (
      select wallet, points, row_number() over (
        order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet
      ) as position from private.canopy_dash_runs
      where day=today and started<=cutoff order by position limit 100
    ) as standings
  ),'[]'::jsonb));
end $$;
