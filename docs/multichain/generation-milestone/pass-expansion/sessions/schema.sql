-- Source proposal only. Separate credentials require a trusted host adapter;
-- this is NOT a migration of, or fallback for, existing game authentication.
begin;
create schema expanded_review;
revoke all on schema expanded_review from public;
create table expanded_review.credentials (
 session_hash text primary key check (session_hash ~ '^[0-9a-f]{64}$'),
 wallet text not null check (wallet ~ '^0x[0-9a-f]{40}$'),
 expires_at timestamptz not null,
 revoked boolean not null default false
);
create table expanded_review.sessions (
 id uuid primary key,
 session_hash text not null references expanded_review.credentials,
 wallet text not null,
 binding_digest text not null check (binding_digest ~ '^[0-9a-f]{64}$'),
 binding jsonb not null check (jsonb_typeof(binding) = 'object'),
 state text not null check (state in ('open','closed','completed')),
 revision integer not null default 1 check (revision > 0),
 created_at timestamptz not null,
 deadline timestamptz not null,
 lease_until timestamptz not null,
 unique(session_hash,binding_digest),
 check (lease_until <= deadline)
);
revoke all on all tables in schema expanded_review from public;
commit;
