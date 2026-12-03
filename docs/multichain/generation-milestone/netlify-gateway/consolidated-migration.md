# Consolidated shared migration rehearsal — December 3, 2026

Review-only SQL: `schema.sql`. It is outside automatic migration directories.
Generate with `node scripts/multichain/build-netlify-continue-schema.mjs`;
verify with the same command plus `--check`. `schema-sources.json` records the
ordered six source hashes. Generated SQL SHA-256: `a127b9bbddf40d207c789d7cf83863df42355842a20286b63349bd483ba89b80`.

The single transaction installs 13 tables in dependency order:

| Component | Tables |
| --- | --- |
| Native mappings | arcade_native_sui_accounts, arcade_native_sui_runs, arcade_native_paid_recoveries |
| Shared delivery | arcade_continue_payments_v2, arcade_continue_claims_v2, arcade_continue_events_v2 |
| Native payment evidence | arcade_native_sui_payments |
| BNB journal | arcade_bnb_continue_checkouts, arcade_bnb_continue_receipts, arcade_bnb_continue_delivery_pending |
| Reservations | arcade_continue_reservations_v2, arcade_continue_resolutions_v2 |
| Checkpoints | arcade_native_checkpoints_v2 |

The reservation immutability function precedes the checkpoint trigger that uses
it. Final revocations cover all six components, including functions and sequences.
The exact `netlifydb_owner` role is required. It remains a broad schema owner,
not a least-privilege application sandbox; triggers constrain ordinary DML but
an owner can alter them. Public and `netlifydb_readonly` receive no shared access.
No native table or native grant is changed. Existing private schemas cause a
closed failure, requiring explicit inventory/reconciliation rather than reuse.

## Local evidence

Run from repository root with Node and the installed `pg` dependency:

```sh
export BNB_PG_BIN=/tmp/bnb-pg/root/usr/lib/postgresql/17/bin
export BNB_PG_SHARE=/tmp/bnb-pg/root/usr/share/postgresql/17
NETLIFY_CONTINUE_SCHEMA=1 node scripts/multichain/check-native-sui-session-postgres.mjs
node scripts/multichain/check-native-sui-session-postgres.mjs
```

These are disposable socket-only PostgreSQL 17 clusters. Passed 67 Netlify-role
and 63 restricted-role checks; reports are the adjacent `consolidated-*-checks.json`
files. No native bundle/browser option was enabled in these runs.

The Netlify path now installs the entire proposal once. Rehearsal injects a late
SQL failure before commit and proves all shared DDL rolls back. It also rehearses
success without committing, checks all 13 table names, native catalog equality,
and preservation of a synthetic pending offer, snapshot and continuation counter.
Read-only privileges are checked for every shared table, sequence and function.
The ordinary harness then commits the complete schema and exercises reservation
races, immutable histories, checkpoint guards and shared payment consumption.
Reapplication fails and rolls back. These are synthetic fixtures, not a hosted
pending-payment inventory or proof of production writer drain.

## Production prerequisites and rollback

Do not apply this proposal yet. The hosted audit observed PostgreSQL 18 and only
seven proposed table names; this local PostgreSQL 17 run does not establish the
full production inventory or hosted permissions. Next, extend the read-only
catalog audit to cover all 13 tables and dependent objects, then review exact
role/default privileges, native binding and provider-compatible rehearsal.

Before any approved hosted migration, capture and validate a restorable backup,
verify the current native catalog and full private namespace, and establish
cross-instance writer drain plus pending/inflight payment reconciliation. Keep
shared handlers disabled during installation and record the exact SQL hash,
database identity and transactional outcome. Installation alone grants no access
and does not authorize switching payment writers.

Before commit, abort with ROLLBACK on any failure. After commit, there is no
destructive down migration: preserve payment/reservation/checkpoint histories,
disable new admission through a reviewed cutover, and forward-fix. Never switch
back to a legacy payment writer while shared reservations or paid receipts remain
unresolved. Backup restoration requires separate reconciliation of payments that
occurred since the backup; it is not an automatic rollback strategy.

No hosted migration, production publication, wallet action or activation occurred.
