-- Source-only addition after existing-auth-schema.sql. No native game writes.
begin;
create table expanded_review.game_runs (
 native_run_id text primary key check(native_run_id ~ '^grove-[a-f0-9]{32}$'),
 session_id uuid not null unique references expanded_review.sessions(id),
 unique(native_run_id,session_id)
);
create table expanded_review.game_results (
 session_id uuid not null references expanded_review.sessions(id),
 revision integer not null check(revision>1),
 native_run_id text not null,
 kind text not null check(kind in ('checkpoint','finish')),
 score integer not null check(score>=0),
 evidence_hash text not null unique check(evidence_hash ~ '^[a-f0-9]{64}$'),
 primary key(session_id,revision),
 foreign key(native_run_id,session_id) references expanded_review.game_runs(native_run_id,session_id)
);
create unique index expanded_one_finish on expanded_review.game_results(session_id) where kind='finish';
alter table expanded_review.game_runs enable row level security;
alter table expanded_review.game_results enable row level security;
revoke all on expanded_review.game_runs,expanded_review.game_results from public;
grant select,insert on expanded_review.game_runs,expanded_review.game_results to service_role;
commit;
