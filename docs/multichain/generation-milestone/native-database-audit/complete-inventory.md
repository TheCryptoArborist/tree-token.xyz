# Complete proposed object inventory — December 3, 2026

Hosted read-only audit [47182884781](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47182884781)
succeeded on source commit `5ceb4366633495fb1934fb334ef833b66409a324`.
The adjacent `complete-inventory-hosted.json` is the emitted JSON report from
that run; `complete-inventory-local.json` records 18 disposable PostgreSQL checks.

At 19:15:24 UTC (1:15:24 PM Chicago), the pinned native database identity remained
`df2f0abee059d9898495a125018fa0a291d50b9050c0d4557231f409bed53065`.
PostgreSQL 18 native catalog matched; all 13 proposed tables were absent.
No `private` namespace, relations or functions existed. No global/private default
ACL records were observed. Missing default ACL records mean built-in PostgreSQL
defaults apply, not that all future permissions are denied.

The locked deployment remained `6b0e5b1ed022077adfd5346b` before/after, with the
pinned native function hash unchanged. Audit used only `netlifydb_readonly`, a
repeatable-read READ ONLY transaction, and metadata queries: zero application
rows read, no migration or activation. This is an observation, not a fresh
request-time runtime authorization or a full static preservation capture.

## Permission finding

Hosted `netlifydb_owner` is not a superuser, but has BYPASSRLS, CREATEROLE and
CREATEDB; it inherits membership in `neon_superuser` and `netlifydb_readonly`.
The readonly role has none of those elevated flags. The earlier local migration
rehearsal deliberately used an owner without BYPASSRLS. That is not exact hosted
permission parity. Table ownership was already broad; the additional attributes
reinforce that the owner connection must not be treated as an application sandbox.

The audit records direct memberships, explicit ACL text and default ACLs; it does
not connect as owner, exercise owner operations, or certify all transitive
provider role powers. Function bodies and application records are not fetched.

## Validation and next gate

The local tests assert the inventory exactly matches all 13 generated table
names, detect unexpected tables/sequences/functions, and report explicit grants,
default privileges and role membership. Existing read-only enforcement, identity,
path restriction, catalog drift and PG18 NOT NULL normalization tests still pass.

Next: rehearse the consolidated migration on disposable PostgreSQL 18 with the
observed owner attributes and membership model. Prove ordinary owner DML still
respects immutable-history triggers and native preservation while documenting
that an owner can change those guards. Any narrower runtime-role design needs a
separate reviewed change; do not silently change the live native connection.
Backup/restore verification, writer drain and pending-payment reconciliation,
trusted runtime/release providers and controlled activation remain outstanding.
No hosted migration is authorized by this report.
