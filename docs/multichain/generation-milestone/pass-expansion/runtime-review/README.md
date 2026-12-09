# Expanded community runtime and migration review — December 9, 2026

Status: read-only review completed; runtime connection and migration remain to be
implemented and rehearsed. No deployment, schema change, application-row query,
credential retrieval or wallet action occurred.

## Verified hosting and storage facts

- Canonical Netlify project remains `aa62f324-b880-47d6-85b8-4ba0700ff5bf`.
  Current deploy `6b1976498d9c922714abee89` is ready and locked. The saved function
  inventory contains 64 packages and five schedules. [Deployment evidence](deployment.json)
  includes package hashes, runtimes, routes and rate limits, not environment secrets.
  This is not a full static-file or runtime/provider preservation baseline.
- Existing BNB auth function `arcade-bnb-test` runs Node 24 on the exact route
  `/api/arcade-bnb-test`. Native `treeforce89-dev` remains Node 22 on
  `/play/treeforce89/api/*`; its package hash still matches the preserved archive.
  No expanded-community route is present in the observed function inventory.
- Supabase project `lehswszuekjqottolmsf` reports PostgreSQL 17.6 and the expected
  `private.arcade_bnb_test_sessions` columns, primary key, guard trigger and RLS.
  The five auth RPC definition SHA-256 values match the earlier authentication
  readiness evidence exactly. Non-owner execution remains restricted to
  `service_role`. [Catalog](catalog.json), [integrity](auth-integrity.json), and the
  adjacent SQL files make the observations repeatable without reading player rows.
- `expanded_review` does not exist in that project. `service_role` bypasses RLS but
  cannot log in. A REST service key is not a PostgreSQL login credential.
- Earlier production-context binding evidence is in
  `../../run-operations/runtime-binding.json`. This review did not read environment
  values or re-execute that hosted binding probe, so current secret selection and
  direct database reachability are **not verified**.

## Concrete wiring proposal

Use an isolated new Netlify function on the already tested exact path
`/api/arcade-bnb-test/expanded-community`. Preserve the existing auth handler,
cookie and native game handler. The `__Secure-tree_bnb_test` cookie has Path
`/api/arcade-bnb-test`, Secure, HttpOnly and SameSite=Strict; no cookie widening is
needed. Browser entry stays on canonical `https://tree-token.xyz/play/...`.

The factory `createExpandedCommunityHost` needs a PostgreSQL pool pointing to the
**same Supabase database as BNB authentication**, not the native game's Netlify
branch. It locks the auth row and writes the session/result in one transaction.
A remote auth RPC followed by a write to another database cannot preserve logout
ordering. Do not copy authentication records or change the native database binding.

Use a reviewed server-only SQL connection, TLS certificate validation, bounded
pool size and connect/query timeouts. Supabase currently recommends its transaction
pooler for serverless functions. Each coordinator operation must keep all statements
on the checked-out client through COMMIT/ROLLBACK; avoid named prepared statements
and session-level role state. Existing transaction-local lock/statement timeouts
are 2/3 seconds. Validate any role selection inside each transaction, especially
with transaction pooling. Do not use a superuser connection as the application pool.

A dedicated restricted runtime role and its RLS policies/grants need a local
rehearsal before selecting the hosted login mechanism. SELECT FOR UPDATE on the
existing auth row needs appropriate locking privileges as well as SELECT. Test
that the runtime cannot issue credentials, rewrite wallet/expiry, revoke or delete
auth records, mutate native tables, or gain DDL authority. The present local tests
use `service_role`; they do not establish least-privilege hosted login readiness.
Keep existing auth grants/function definitions unchanged.

Server-selected chain deployment pins, a real rate limiter, deny-by-default enable
controls and package/runtime settings also need concrete wiring. Test under the
chosen Node runtime and provider routing. Never replace the mandatory limiter with
an always-true callback. Expanded contracts remain a separate deployment gate;
retired generation 1 is not an eligible production binding.

## Proposed schema-only migration

Prepare one atomic, fail-fast migration for the minimal community path:

1. `sessions/existing-auth-schema.sql`: expanded sessions referencing the existing
   auth primary key. Do not apply the alternative prototype `sessions/schema.sql`.
2. `community-score/schema.sql`: community results with one terminal result per
   session, unique native run ID and mandatory `prize_eligible=false`.
3. Reviewed runtime grants/policies, default privilege hardening and bounded DDL
   lock/statement timeouts. Preserve unrelated schemas and authentication objects.

Consolidate these into one transaction; the two source files currently have their
own BEGIN/COMMIT and must not simply be nested. The community path does not require
`game-results-schema.sql` or the separate native USDT-continue migration. The
current combined test installs both score ledgers; add a minimal-schema rehearsal
to prove independence before proposing installation. Rehearse on PostgreSQL 17,
matching the observed host major, as well as the existing PG18 regression suite.

Before installation, record the exact SQL hash, fresh catalog/default-ACL/role
checks, a recoverable protected backup and isolated restore evidence for this
Supabase target, bounded lock-impact evidence, executor/recovery ownership and
explicit schema-only approval. Netlify snapshots or the separate native-branch
backup review are not evidence of a Supabase backup. No backup capability or
retention was established by this catalog query.

Test deliberate failure after the final DDL statement: the entire addition must
roll back, and auth definitions/grants and native objects must remain unchanged.
Test existing namespace/object collisions without dropping or reusing them. Verify
no unintended PUBLIC/anon/authenticated privileges from hosted default ACLs.
After any uncertain installation response, reconcile catalog state before retrying.

## Rollback and recovery

Before installation commits, a failure rolls back the single transaction. After
commit, stop rollout and leave the unused additive schema intact while reconciling;
do not automatically DROP SCHEMA or delete auth records. No legacy writer cutover
is needed for this isolated community path.

For a later hosted review, use a new-handler kill switch that denies admission,
renewal and new finish writes, while authenticated receipt recovery remains available.
Preserve committed results and pending browser markers. The existing browser
lease guard pauses its own engine when access expires. A lost response may hide a
committed result: recover it, never resubmit blindly. Recovery design must handle
credential expiration without making historical records publicly accessible.

A code rollback must be a fresh preservation release based on the then-current
production inventory; never restore an older whole-site deploy over concurrent
work. Leave existing Sui games, authentication, native scores and payments running.
Database restore is a last-resort reviewed recovery into an isolated target first,
with reconciliation of any writes after the backup. Do not restore the shared auth
database to an earlier point just to remove this additive feature.

## Next implementation milestone

Build the minimal atomic migration and restricted-role local rehearsal, including
failed-DDL rollback, collision denial and the existing logout/result races. Then
prepare a disabled server wrapper and protected connection/binding probe. Hosted
installation and activation follow only after those concrete artifacts and the
backup/recovery evidence are reviewed.

Guidance consulted: Supabase changelog and
https://supabase.com/docs/guides/database/connecting-to-postgres.md on December 9.
No SDK, CLI or database version upgrade is proposed. No Sui technical change was
made, so no new Mysten SDK guidance was needed for this review.
