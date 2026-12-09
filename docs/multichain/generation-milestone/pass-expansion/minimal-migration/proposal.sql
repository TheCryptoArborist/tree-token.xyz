-- Source-only proposal. Hosted installation requires separate reviewed approval.
-- Same database as existing BNB auth. No login credentials or role membership created.
begin;
set local lock_timeout='2s';
set local statement_timeout='10s';
create role expanded_community_runtime nologin nosuperuser nocreatedb nocreaterole
 noinherit noreplication nobypassrls;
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
grant usage on schema expanded_review to expanded_community_runtime;
grant select,insert,update on expanded_review.sessions to expanded_community_runtime;

create table expanded_review.community_results (
 session_id uuid primary key references expanded_review.sessions(id),
 native_run_id text not null unique check(native_run_id ~ '^grove-[a-f0-9]{32}$'),
 score integer not null check(score>=0 and score<=10000000),
 stats jsonb not null,
 badges jsonb not null,
 score_type text not null default 'client-recorded-community' check(score_type='client-recorded-community'),
 prize_eligible boolean not null default false check(prize_eligible=false)
);
alter table expanded_review.community_results enable row level security;
revoke all on expanded_review.community_results from public;
grant select,insert on expanded_review.community_results to expanded_community_runtime;


-- Private RLS policies for trusted server operations only.
create policy expanded_session_runtime on expanded_review.sessions
 to expanded_community_runtime using (true) with check (true);
create policy expanded_result_read on expanded_review.community_results
 for select to expanded_community_runtime using (true);
create policy expanded_result_insert on expanded_review.community_results
 for insert to expanded_community_runtime with check (true);

-- FOR UPDATE needs UPDATE privilege, but no auth row may be changed by this role.
grant usage on schema private to expanded_community_runtime;
grant select on private.arcade_bnb_test_sessions to expanded_community_runtime;
grant update(token_sha256) on private.arcade_bnb_test_sessions to expanded_community_runtime;
create policy expanded_auth_read on private.arcade_bnb_test_sessions
 for select to expanded_community_runtime using (true);
create policy expanded_auth_lock on private.arcade_bnb_test_sessions
 for update to expanded_community_runtime using (true) with check (false);

-- Neutralize known hosted default grants only on our new objects.
revoke all on schema expanded_review from public,anon,authenticated,service_role;
revoke all on all tables in schema expanded_review from public,anon,authenticated,service_role;
-- Unexpected installer default ACLs must abort rather than expose records.
do $$ begin
 if exists (
   select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace,
   lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
   where n.nspname='expanded_review' and a.grantee not in
    (c.relowner,(select oid from pg_roles where rolname='expanded_community_runtime'))
 ) then raise exception 'unexpected-expanded-table-grantee'; end if;
end $$;
commit;
