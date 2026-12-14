-- Existing preview project only: minimal missing dependencies; no organizer rows.
-- Service-only event drafts. Nothing in this migration can open entry or grant rewards.
create table private.arcade_event_organizers (
  wallet text primary key check (wallet ~ '^0x[0-9a-f]{64}$'),
  enabled boolean not null default true,
  added_at timestamptz not null default clock_timestamp()
);
alter table private.arcade_event_organizers enable row level security;
revoke all on private.arcade_event_organizers from public,anon,authenticated;
grant select on private.arcade_event_organizers to service_role;


-- Add a distinct USDC draft policy without changing existing SUI rows or history.
-- No payment, scoring, payout, award or organizer activation is introduced.
create function private.arcade_event_terms_v2()
returns jsonb language sql immutable security invoker set search_path='' as $$
  select '{"version":2,"currency":"USDC","network":"sui-mainnet","decimals":6,"coinType":"0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC","entryFeeUnits":"5000000","minimumPrizeUnits":"25000000","prizeShareBps":8000,"organizerShareBps":2000,"payoutTiers":[{"id":"winner-only","minEntrants":1,"maxEntrants":24,"paidPlaces":1,"splitBps":[10000,0,0]},{"id":"top-two","minEntrants":25,"maxEntrants":49,"paidPlaces":2,"splitBps":[7500,2500,0]},{"id":"top-three","minEntrants":50,"maxEntrants":null,"paidPlaces":3,"splitBps":[6000,2500,1500]}],"lives":3,"paidContinues":false,"attempts":"unlimited","payout":"manual-after-review","access":"nftree-holder-only"}'::jsonb;
$$;
revoke execute on function private.arcade_event_terms_v2() from public,anon,authenticated;
grant execute on function private.arcade_event_terms_v2() to service_role;

