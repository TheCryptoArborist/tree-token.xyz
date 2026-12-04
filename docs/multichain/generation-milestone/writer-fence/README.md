# Native financial-write fence prototype — December 3, 2026

This is a disposable PostgreSQL 18 experiment, not a migration candidate. It
changes native triggers and is deliberately excluded from the consolidated shared
schema. Do not install it on the hosted native database.

## Traced write paths

The pinned `native-sui-session/upstream/treeforce89-paid-continue.mjs` contains:

- Offer: updates pending flag, offer ID/timestamps/checkpoint and snapshot on
  tree_game_sessions (around line 74).
- First redemption: inserts tree_continue_redemptions, then clears pending and
  increments continuation_number in one transaction (around lines 118–126).
- Existing-payment recovery: may move only session_token_hash/expiry between
  sessions (around lines 130–132), without another financial write.

The gateway identifies tree-continue-offer, tree-continue and tree-continue-recover
as legacy payment routes. Credential revocation and new-run services also write
native sessions. They must remain functional; broadly blocking all native session
updates would be an unacceptable shortcut. This trace covers pinned source, not
an exhaustive current deployment/background-writer inventory.

## Lock experiment and evidence

`prototype.sql` adds a singleton state row and statement triggers on redemption
DML and updates naming the known session financial columns. Each guarded write
locks the state row FOR SHARE until transaction completion. Closure UPDATE needs
a conflicting row lock: it cannot commit ahead of a previously admitted writer.
A subsequent write sees closed=true and aborts. A repeatable-read transaction
with an older state snapshot gets a serialization failure, not permission to write.
Missing state fails closed. The closer acquires no native session locks, avoiding
an invented reverse lock order in this experiment.

Passed 76 checks including the existing PG18 observed-owner suite. New tests use
separate database connections, observe actual blocking through pg_blocking_pids,
exercise committed/rolled-back closure and stale snapshots, and check persisted
outcomes: exactly two allowed increments and no rejected redemption record.
These are raw SQL concurrency tests over real native tables, not executions of
the full HTTP/chain-verification handler. Evidence: `checks.json`.

Using the PG18 environment from `../netlify-gateway/pg18-owner-rehearsal.md`:

```sh
NETLIFY_CONTINUE_SCHEMA=1 NETLIFY_OBSERVED_OWNER=1 NATIVE_WRITER_FENCE=1 node scripts/multichain/check-native-sui-session-postgres.mjs
```

## Limits before a real cutover design

This is a **pause-only** fence. It blocks shared financial writes too; there is no
reviewed permission separation or new-writer handoff. Owner DDL can disable these
triggers. Credential-only paid recovery, response delivery from an already consumed
payment, uninstrumented direct session inserts/deletes, other tables and background
writers are outside this experiment. Admission and credential recovery still need
route-level coordination. Lock waits need approved limits/monitoring; no deployment,
crash recovery or provider-specific trigger compatibility is proven here.

A real design must define an inventory of all writers, generation-specific durable
authorization for the new writer, treatment of old paid recovery, and reconciliation
for payments submitted before the pause. Closing this row alone does not establish
zero unresolved payments or justify a cutover attestation. No active request is
cancelled, and no on-chain transfer is reversed by this mechanism.

No live authentication, payment, game, score or tournament behavior changed.
Backup provider clarification remains open and the support request remains unsent.

## Launch scope clarification

The single-original custody/redemption cycle is demonstrated; public multi-NFT
inventory and artwork need their own release work. BNB-paid continues for existing
Sui holders are a separate feature and drive this shared-payment database work.
Do not describe these database tests as completing public multi-chain pass launch.
Next planning step is to separate the critical paths for public backed passes and
BNB-paid continues, while retaining their shared production safeguards.
