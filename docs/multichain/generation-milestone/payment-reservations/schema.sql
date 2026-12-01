-- REVIEW PROPOSAL ONLY. Apply after shared/native schemas in a disposable test.
-- Deliberately not part of an automatic or hosted migration.
create table private.arcade_continue_reservations_v2 (
 account_id uuid primary key references private.arcade_native_sui_accounts(id),
 run_id uuid not null references private.arcade_native_sui_runs(id),
 sequence integer not null check(sequence>0),
 source text not null check(source in ('sui-native-tree','bnb-usdt')),
 request_id uuid not null,
 checkpoint_hash text not null check(checkpoint_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp()
);
-- No expiry or automatic release: uncertain outcomes must not authorize repayment.
create function private.reject_continue_reservation_mutation() returns trigger language plpgsql as $$
begin raise exception 'reservation_resolution_not_implemented'; end $$;
create trigger reservation_immutable before update or delete or truncate
on private.arcade_continue_reservations_v2 for each statement
execute function private.reject_continue_reservation_mutation();
revoke all on private.arcade_continue_reservations_v2 from public;
revoke all on function private.reject_continue_reservation_mutation() from public;
