-- Alternative proposal: use existing BNB authentication in the SAME database.
-- Mutually exclusive with schema.sql. Never copy credentials between databases.
begin;
create schema expanded_review;
revoke all on schema expanded_review from public;
create table expanded_review.sessions (
 id uuid primary key,
 session_hash text not null references private.arcade_bnb_test_sessions(token_sha256),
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
alter table expanded_review.sessions enable row level security;
revoke all on all tables in schema expanded_review from public;
grant usage on schema expanded_review to service_role;
grant select,insert,update on expanded_review.sessions to service_role;
commit;
