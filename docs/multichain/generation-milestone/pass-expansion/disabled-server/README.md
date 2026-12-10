# Disabled expanded server and connection diagnostic — December 10, 2026

Added source-only `scripts/multichain/expanded-disabled-server.mjs`. No published
function imports it, no provider route is configured, and no environment variable
can activate it. The handler always returns a non-cacheable 503 with access denied,
without reading the request body or constructing a database pool. Even a successful
diagnostic leaves that handler disabled.

## Server-only connection construction

`createDisabledExpandedServer({config, policy, Pool})` exposes a disabled `handler`
and a separate `inspect()` method for trusted server diagnostics. `inspect` is not
an HTTP endpoint and must not be exposed to players. Neither object accepts policy
or credentials from a browser. Missing configuration returns only a generic denied
diagnostic, without connection attempts or secret-bearing errors.

The server-owned policy pins project reference, exact SQL hostname, port, user and
database. Configuration must match those pins and provide a password and CA.
Connection strings, sslmode parameters, role options and TLS overrides are rejected.
The PostgreSQL pool is limited to two connections, a two-second connect timeout,
three-second query/statement timeouts and ten-second idle timeout. TLS requires
certificate verification. An explicit `policy.login` may pin the database login
when a provider's pooler username differs from session_user; otherwise user is used.

These pins are not shipped or populated with production secrets. A project label
alone does not prove endpoint identity: the reviewed hostname, provider mapping,
certificate trust and exact login must be verified before hosted use. No automatic
fallback to the native Netlify database or existing Supabase REST key is provided.

## Database diagnostic

A checked-out client performs a bounded read-only transaction, reading PostgreSQL
catalogs only. It checks database/session/effective identity, membership in the
restricted role, absence of privileged/shared memberships, ownership/schema-create
powers, required table access, forbidden auth/result mutations, RLS, and the
restricted authentication update policy. It rejects additional permissive auth
update policies applicable to the login. Missing objects and SQL failures deny.

The diagnostic commits or rolls back, releases the client and closes its pool.
Its response is only `ready`, `diagnosticOnly` and `gameplayAuthorized:false`.
`ready` means these particular metadata checks passed; it is not deployment approval,
a complete schema fingerprint, an audit of every callable database function, a
backup guarantee or chain eligibility. Exact migration/catalog integrity and hosted
login provisioning remain separate review gates.

## Verification

- **8 unit tests**: permanent HTTP denial, configuration mismatches/injection,
  fixed TLS/timeouts, no connection when unconfigured, error redaction, rollback
  and connection release. [Output](unit-tests.txt).
- **21 scenarios on PostgreSQL 17.12 and 21 on 18.7** using the disposable minimal
  migration harness and a real separate restricted login. Six new probe scenarios
  cover accepted restricted identity, rejected owner/wrong identity, extra auth
  writes, permissive auth update policy, disabled RLS/result writes and inherited
  privileged membership. The prior 15 migration/auth/result scenarios still pass.
  [PG17](postgres17-tests.txt), [PG18](postgres18-tests.txt).

```sh
node --test tests/multichain-expanded-disabled-server.test.mjs
BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-expanded-minimal-migration.mjs
```

Use the existing pinned `vendor/bnb-continue-store` dependencies. The harness only
creates local Unix-socket clusters; it never reads a hosted DATABASE_URL. It tests
actual SQL privilege behavior, not real network TLS or Supabase transaction-pooler
behavior. TLS options are unit-tested; hosted transport remains unverified. CI runs
both the unit suite and the expanded local database check.

## Next release gate

Prepare the concrete hosted installation packet: verify the Supabase target's
backup/isolated-restore capability, provider login/pooler configuration and required
role-provisioning permissions, then pin the exact migration, connection policy and
rollback procedure for review. Do not install schema or create credentials until
that packet is concrete and approved. Keep the diagnostic private; any later
hosted execution needs a protected operator mechanism, not a public probe route.

No native game, payment, Sui authentication, wallet, leaderboard, database schema,
role, secret, sales setting or gameplay activation changed in production.
