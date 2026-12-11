# Local non-superuser installer rehearsal

Passed **24 scenarios on PostgreSQL 17.12 and 24 on PostgreSQL 18.7** using a
separate installer login with `NOSUPERUSER CREATEROLE BYPASSRLS`. These match the
three observed hosted installer attributes in [catalog.json](../catalog.json).
The installer owns the existing auth objects and executes the unchanged proposal
without SET ROLE or a superuser connection. Database/schema CREATE grants are
explicit local prerequisites, not evidence of every hosted provider permission.

[PG17 results](postgres17-tests.txt) · [PG18 results](postgres18-tests.txt).
The proposal SHA-256 remains
`fef769c0add170022b50edccddfb841244648200743f7cd0218531a429493540`.

The rehearsal proves the migration succeeds with this non-superuser owner model;
its intentionally failing variants preserve the original authentication state.
Checks include namespace and role collisions (the preexisting role OID is retained),
unknown default grants, rollback after the final DDL statement, restricted runtime
permissions, auth/logout serialization, duplicate completion denial, expiry,
result rollback and receipt recovery. Auth RPC definitions and grants remain intact.

Failure tests now check exact SQLSTATE values for late failure (`22012`), namespace
collision (`42P06`), role collision (`42710`) and unexpected grantee (`P0001`).
This prevents an earlier permission failure from being mistaken for a successful
late-failure rollback rehearsal.

## Bootstrap boundary

A superuser creates the disposable cluster's prerequisite roles and installer login,
and grants the installer database/public-schema CREATE access. The installer then
creates the auth fixture and executes every proposal/install/rollback test. The
superuser is used again only to inject/remove `service_role` membership in the
negative diagnostic test; that is deliberately not a migration step or installer
capability claim. Runtime operations use a third, restricted login.

## Reproduce

```sh
EXPANDED_NON_SUPERUSER=1 BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-expanded-minimal-migration.mjs
```

Use the existing pinned `vendor/bnb-continue-store` dependency. Unpacked PostgreSQL
also needs its `BNB_PG_SHARE` and library path. Each run creates and removes its own
Unix-socket cluster and never reads DATABASE_URL. CI runs both installer modes.

## Remaining hosted gates

This completes the local installer rehearsal requirement. It does not reproduce
Supabase's exact 17.6 minor version, provider extensions, role hooks, hosted network,
backup recovery or operational workload. Actual backup/isolated-restore evidence,
provider login/pooler/TLS mapping, recovery ownership and the reviewed installation
window remain outstanding. No hosted query, migration, login, role grant, secret,
site deployment or activation occurred during this rehearsal.
