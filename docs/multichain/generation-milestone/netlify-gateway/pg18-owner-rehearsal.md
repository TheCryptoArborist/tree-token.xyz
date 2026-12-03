# PostgreSQL 18 observed-owner rehearsal — December 3, 2026

Passed 70 disposable PostgreSQL 18.7 checks using the observed hosted owner
attributes, plus 67 PostgreSQL 17 checks with the previous restricted owner model.
Reports: `pg18-owner-checks.json` and `pg17-owner-regression.json`.
No hosted connection, migration, deployment, wallet action or activation occurred.

`NETLIFY_OBSERVED_OWNER=1` requires Netlify schema mode and PostgreSQL major 18.
It creates a nonsuperuser owner with BYPASSRLS, CREATEROLE, CREATEDB and INHERIT,
and the observed direct memberships/admin options. `neon_superuser` is an inert
local role: provider-specific powers and transitive memberships are not emulated.
This models observed PostgreSQL attributes, not full Neon permission parity.

The complete migration still preserves the native catalog, pending offer,
snapshot and continuation counter, rolls all DDL back on late failure, and
denies readonly access. Ordinary owner UPDATE/DELETE/TRUNCATE are rejected by
reservation, resolution, checkpoint and native payment-evidence history triggers.
Tests deliberately disable each trigger inside a rolled-back transaction, prove
owner writes then succeed, and confirm rollback restores the guard. No claim is
made that owner credentials are constrained against malicious or accidental DDL.
The wider harness also exercises populated payment/reservation/checkpoint flows,
retries, races, recovery and transactional consumption under this role model.

## Reproduce

Use an unprivileged OS account, Node 24, and the existing vendor/bnb-continue-store
npm lock. Install PostgreSQL 18 client/server into a disposable local prefix.
This run extracted the exact Debian packages in `pg18-rehearsal-packages.json`
using `dpkg-deb -x` under `/tmp/bnb-pg18/root`, without changing system packages.
The server/client downloads matched the PGDG package index SHA-256 values;
the liburing checksum records the downloaded Debian dependency for reproduction.

```sh
export LD_LIBRARY_PATH=/tmp/bnb-pg18/root/usr/lib/x86_64-linux-gnu
export BNB_PG_BIN=/tmp/bnb-pg18/root/usr/lib/postgresql/18/bin
export BNB_PG_SHARE=/tmp/bnb-pg18/root/usr/share/postgresql/18
NETLIFY_CONTINUE_SCHEMA=1 NETLIFY_OBSERVED_OWNER=1 node scripts/multichain/check-native-sui-session-postgres.mjs
```

The harness starts a socket-only temporary cluster and destroys it in finally.
Local server was 18.7 (Debian 18.7-1.pgdg13+5), matching the hosted major/minor
reported as 180007. Existing PostgreSQL 17 mode and CI remain supported; the
observed-owner mode fails if run on that older major version.

## Next gate

Rehearse backup and restore of the full synthetic native/shared schema and paid,
pending and consumed records in PostgreSQL 18. Verify restored constraints,
triggers, privileges and immutable financial history before designing the hosted
backup/cutover procedure. No destructive down migration should erase payment
history. Hosted backup availability, cross-instance writer drain, real pending
payment reconciliation and trusted runtime/release inputs remain unverified.
Keep the current native connection and live game behavior unchanged.
