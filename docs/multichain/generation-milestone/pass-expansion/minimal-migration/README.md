# Minimal community migration and runtime role — December 9, 2026

Source-only proposal; not installed on any hosted database. [SQL](proposal.sql)
creates two community tables and one NOLOGIN, non-owner, non-superuser,
NOBYPASSRLS runtime role in a single transaction. [Manifest](manifest.json) pins
its SHA-256. This supersedes applying the two component SQL proposals separately
for the minimal community host. It is not a Supabase migration-history entry.

## Scope

- `expanded_review.sessions` references the existing authentication token hash.
- `expanded_review.community_results` has a unique terminal result per session and
  run, RLS, and a constraint preventing prize eligibility.
- The runtime role may select/insert/update expanded sessions and select/insert
  community results. It cannot delete records, update saved results or perform DDL.
- The existing auth table gains SELECT and column-only UPDATE permission for the
  new role, plus scoped SELECT/UPDATE RLS policies. PostgreSQL requires UPDATE
  privilege to acquire FOR UPDATE; `WITH CHECK (false)` denies every auth UPDATE,
  including a no-op assignment. Other auth column writes, INSERT, DELETE and auth
  RPC calls are denied. Existing auth RPC definitions/grants are unchanged.
- No login, password, role membership, native game change, verified-score ledger,
  schedule or route is created. The trusted server can read auth rows; this role
  is never a browser identity or a per-player RLS boundary.

Known broad default grants on the new tables are revoked from PUBLIC, anon,
authenticated and service_role. Any other unexpected table grantee aborts the
transaction. Existing namespaces/roles cause failure; no IF NOT EXISTS or DROP
silently adopts or replaces them. DDL has 2-second lock and 10-second statement
timeouts. No unrelated default privilege configuration is changed.

## Local evidence

Passed **15 scenarios on PostgreSQL 17.12 and 15 on PostgreSQL 18.7**:
[PG17 output](postgres17-tests.txt), [PG18 output](postgres18-tests.txt).
The host observation was 17.6: this matches the major, not the exact minor or
provider environment. CI also runs the rehearsal with its installed PostgreSQL.

Tests create a disposable Unix-socket cluster, install the committed auth fixture,
and use a real separate login with only membership in the proposed runtime role.
The login does not connect as the owner and cannot switch to service_role.

Coverage includes late-DDL atomic rollback (including role, auth grants and
policies), namespace/repeated-install collisions, unexpected and known default
ACLs, denied privilege escalation/auth mutations/native writes, minimal-schema
admit/renew/finish/recovery without the verified ledger, duplicate finalization,
logout during pending proof, actual auth-row-lock serialization with logout,
expired lease denial and result-write failure rolling back session completion.
Auth RPC definitions/grants and a native game sentinel remain unchanged.

```sh
BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-expanded-minimal-migration.mjs
```

Requires the existing pinned `vendor/bnb-continue-store` dependencies. Unpacked
PostgreSQL additionally uses `BNB_PG_SHARE` and its shared-library path. The runner
never reads DATABASE_URL and always removes its own temporary cluster. Chain
eligibility is a controlled positive fixture; no wallets or live networks are used.

## Hosted requirements and next step

This is not proof of Supabase pooler login, TLS, provider role provisioning,
connection limits or backup recovery. Review the actual hosted policies, grants,
role memberships and default ACLs again before installing. Do not grant the new
role to anon/authenticated/service_role or an existing broad application login.
The runtime needs its own reviewed server-only login; no credentials are requested
or provisioned by this source milestone.

Next, build a disabled server wrapper with bounded connections and a protected
same-database binding probe, preserving the transaction's checked-out client.
Test that missing configuration and role/identity mismatches deny access. Keep the
[runtime migration/rollback review](../runtime-review/README.md) gates: protected
backup/restore evidence and exact schema-only approval precede hosted installation.
After a committed installation, rollback means disabling the new handler and
retaining data for reconciliation, never dropping the shared auth database or
restoring an older whole-site deployment. Native games/payments remain unchanged.
