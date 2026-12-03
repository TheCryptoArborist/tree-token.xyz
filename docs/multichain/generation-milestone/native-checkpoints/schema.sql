-- Isolated review proposal; never an automatic/hosted migration.
-- Apply after native mapping and payment-reservation proposals.
create table private.arcade_native_checkpoints_v2 (
 run_id uuid not null references private.arcade_native_sui_runs(id),
 session_id text not null references public.tree_game_sessions(session_id),
 sequence integer not null check(sequence>0),
 snapshot_text text not null check(octet_length(snapshot_text)<=262144),
 checkpoint_hash text not null check(checkpoint_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default clock_timestamp(),
 primary key(run_id,sequence)
);
create trigger checkpoint_immutable before update or delete or truncate
on private.arcade_native_checkpoints_v2 for each statement
execute function private.reject_continue_reservation_mutation();
revoke all on private.arcade_native_checkpoints_v2 from public;
