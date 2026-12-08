-- Independent from quiz answers, awards and historical claims.
create table private.canopy_dash_sessions (
  token_hash text primary key check(token_hash ~ '^[a-f0-9]{64}$'),
  nonce text unique not null, wallet text not null check(wallet ~ '^0x[a-f0-9]{64}$'),
  expires_at timestamptz not null, revoked boolean not null default false
);
create table private.canopy_dash_receipts (
  digest text primary key, wallet text not null, finalized timestamptz not null,
  cents bigint not null check(cents >= 500)
);
create table private.canopy_dash_rounds (
  day date primary key, state text not null default 'open'
    check(state in ('open','empty','pending','registered','claimed')),
  winner text, commitment text, register_digest text, claim_digest text unique
);
create table private.canopy_dash_runs (
  day date references private.canopy_dash_rounds(day), wallet text not null,
  receipt text not null unique, started bigint not null, moves jsonb not null default '[]',
  points int not null default 0, score_at int, primary key(day,wallet)
);
alter table private.canopy_dash_sessions enable row level security;
alter table private.canopy_dash_receipts enable row level security;
alter table private.canopy_dash_rounds enable row level security;
alter table private.canopy_dash_runs enable row level security;
revoke all on private.canopy_dash_sessions,private.canopy_dash_receipts,private.canopy_dash_rounds,private.canopy_dash_runs from public,anon,authenticated;

create function public.canopy_dash_player_v1(op text, token text, arg jsonb)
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
 return jsonb_build_object('wallet',who,'day',today,'now',ms,'open',gate,'eligible',buy is not null,'closes',midnight_ms+86400000,
  'run',case when run.started is not null then jsonb_build_object('started',run.started,'moves',run.moves) end,
  'board',coalesce((select jsonb_agg(row_to_json(b)) from (select wallet,points as score from private.canopy_dash_runs
    where day=today and started+30000<=ms order by points desc,score_at,jsonb_array_length(moves),started+score_at,wallet limit 100) b),'[]'),
  'myScore',run.points,'awards',coalesce((select jsonb_agg(jsonb_build_object('day',day,'state',state,'digest',claim_digest) order by day desc)
    from private.canopy_dash_rounds where winner=who and state in ('registered','claimed')),'[]'),
  'previous',jsonb_build_object('day',today-1,'state',(select state from private.canopy_dash_rounds where day=today-1),
    'winner',(select winner from private.canopy_dash_rounds where day=today-1)));
end $$;

create function public.canopy_dash_keeper_v1(op text, arg jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date:=(clock_timestamp() at time zone 'UTC')::date; r private.canopy_dash_rounds%rowtype;
 champ text; committed text; pending numeric; legacy numeric;
begin
 perform pg_advisory_xact_lock(hashtextextended('canopy-dash-keeper-v1',0));
 if op='open' then
   select count(*)*50000000000::numeric into pending from private.canopy_dash_rounds where state in ('open','pending') and day<today;
   select coalesce(sum(prize_amount_raw),0) into legacy from private.tree_knowledge_trial_rounds q
    where state in ('open','closed','tiebreak','scored') and not exists(
      select from private.tree_knowledge_trial_awards a where a.round_id=q.round_id
    );
   if (arg->>'availableRaw')::numeric>=pending+legacy+50000000000 then
     insert into private.canopy_dash_rounds(day) values(today) on conflict do nothing;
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
revoke all on function public.canopy_dash_player_v1(text,text,jsonb),public.canopy_dash_keeper_v1(text,jsonb) from public,anon,authenticated;
grant execute on function public.canopy_dash_player_v1(text,text,jsonb),public.canopy_dash_keeper_v1(text,jsonb) to service_role;
