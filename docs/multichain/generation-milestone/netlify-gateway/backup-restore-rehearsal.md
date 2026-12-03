# Financial backup/restore rehearsal — December 3, 2026

Passed 77 PostgreSQL 18.7 checks, including the existing observed-owner migration
suite and the new populated backup/restore path. Evidence: `backup-restore-checks.json`.
No hosted database, live payment, deployment or wallet was accessed.

## Reproduce

Use the packages and environment setup in `pg18-owner-rehearsal.md`, then run:

```sh
NETLIFY_CONTINUE_SCHEMA=1 NETLIFY_OBSERVED_OWNER=1 NATIVE_BACKUP_RESTORE=1 node scripts/multichain/check-native-sui-session-postgres.mjs
```

The harness creates synthetic financial state through existing payment tests,
then uses PostgreSQL 18 pg_dump custom format and pg_restore with
`--single-transaction --exit-on-error --role=netlifydb_owner` into a second empty
database in the disposable socket-only cluster. It compares all records across
four native and thirteen shared tables, sequence positions, schema-only dumps,
ownership and permission inventory. Paid, started/consumed, checkpoint and
unresolved-reservation fixtures must exist before backup, preventing an empty
schema from satisfying the check. A truncated archive must fail before installing
any application tables. The restored owner and readonly connections are tested,
including consumed-claim immutability and all four history triggers. Source
records and sequence positions must remain unchanged throughout.

PostgreSQL omits ACLs equivalent to defaults in its dump. The comparison expands
null relation/schema ACLs with acldefault; it does not assume null means denial.
Schema comparison removes only pg_dump's random restrict/unrestrict nonce lines.
Function ACLs, schema definitions and other metadata remain compared.

## Limits and remaining release work

This restores into a second database in the same synthetic cluster. Roles already
exist; it does not prove disaster recovery of cluster roles, secrets, Netlify/Neon
provider settings, WAL/PITR, or a hosted backup. Provider-specific neon_superuser
powers remain unemulated. There are no concurrent writers during this rehearsal.
Database dumps contain sensitive financial/authentication state in production;
these synthetic archives are deleted with the cluster and are not committed.

Next: assemble a concrete hosted migration/cutover review packet with the exact
SQL hash, native binding, approved backup location and restore procedure,
operator responsibilities, cross-instance writer drain, and pending-payment
reconciliation criteria. Obtain evidence for those hosted capabilities before
proposing execution. Do not treat local restore success as approval to migrate,
enable shared handlers or switch payment writers. After a financial write,
rollback must preserve/reconcile paid history; restoring an older backup alone
cannot account for subsequent on-chain payments.
