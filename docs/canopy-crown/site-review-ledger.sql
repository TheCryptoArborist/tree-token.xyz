-- Additive, isolated read-only review storage. No existing table or RPC is changed.
create table private.canopy_crown_site_review_ledger (
 event_id text primary key check (event_id = 'canopy-crown-89-2026-12'),
 version integer not null check (version > 0),
 state jsonb not null check (state->>'id' = event_id and (state->>'version')::integer = version),
 updated_at timestamptz not null default clock_timestamp()
);
alter table private.canopy_crown_site_review_ledger enable row level security;
revoke all on private.canopy_crown_site_review_ledger from public, anon, authenticated, service_role;
grant select on private.canopy_crown_site_review_ledger to service_role;
create function public.canopy_crown_site_review_read_v1() returns jsonb
language sql stable security invoker set search_path = '' as $$
 select state from private.canopy_crown_site_review_ledger
 where event_id = 'canopy-crown-89-2026-12';
$$;
revoke all on function public.canopy_crown_site_review_read_v1() from public, anon, authenticated;
grant execute on function public.canopy_crown_site_review_read_v1() to service_role;
