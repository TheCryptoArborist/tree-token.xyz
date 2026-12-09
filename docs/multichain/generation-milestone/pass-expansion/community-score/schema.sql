-- Source-only addition after sessions/existing-auth-schema.sql.
begin;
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
grant select,insert on expanded_review.community_results to service_role;
commit;
