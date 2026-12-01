-- REVIEW PROPOSAL ONLY. Apply after shared/native schemas in a disposable test.
-- Deliberately not part of an automatic or hosted migration.
create table private.arcade_continue_reservations_v2 (
 account_id uuid not null references private.arcade_native_sui_accounts(id),
 run_id uuid not null references private.arcade_native_sui_runs(id),
 sequence integer not null check(sequence>0),
 source text not null check(source in ('sui-native-tree','bnb-usdt')),
 request_id uuid not null,
 checkpoint_hash text not null check(checkpoint_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(account_id,request_id),
 unique(run_id,sequence)
);
-- No expiry or automatic release: uncertain outcomes must not authorize repayment.
create function private.reject_continue_reservation_mutation() returns trigger language plpgsql as $$
begin raise exception 'reservation_history_immutable'; end $$;
create trigger reservation_immutable before update or delete or truncate
on private.arcade_continue_reservations_v2 for each statement
execute function private.reject_continue_reservation_mutation();
revoke all on private.arcade_continue_reservations_v2 from public;
revoke all on function private.reject_continue_reservation_mutation() from public;

create table private.arcade_continue_resolutions_v2 (
 account_id uuid not null,
 request_id uuid not null,
 payment_id uuid not null unique references private.arcade_continue_payments_v2(id),
 resolved_at timestamptz not null default clock_timestamp(),
 primary key(account_id,request_id),
 foreign key(account_id,request_id) references private.arcade_continue_reservations_v2(account_id,request_id)
);
create trigger resolution_immutable before update or delete or truncate
on private.arcade_continue_resolutions_v2 for each statement
execute function private.reject_continue_reservation_mutation();
revoke all on private.arcade_continue_resolutions_v2 from public;

-- Defense in depth for inserts outside the admission helper.
create function private.guard_continue_reservation_insert() returns trigger language plpgsql as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('continue-reservation:'||new.account_id::text,0));
 if exists(select 1 from private.arcade_continue_reservations_v2 r
  where r.account_id=new.account_id and not exists(
   select 1 from private.arcade_continue_resolutions_v2 x
   where x.account_id=r.account_id and x.request_id=r.request_id))
 then raise exception 'pending-payment-review-required'; end if;
 return new;
end $$;
create trigger reservation_single_active before insert on private.arcade_continue_reservations_v2
for each row execute function private.guard_continue_reservation_insert();
revoke all on function private.guard_continue_reservation_insert() from public;
