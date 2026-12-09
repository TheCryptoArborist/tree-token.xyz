# Transactional expanded game-result boundary — December 9, 2026

Update: [receipt recovery and score source audit](RECOVERY-AND-SCORE-AUDIT.md)
adds historical result lookup and corrects the assumption that the existing
community leaderboard supplies an authoritative verifier.

Implemented an isolated result writer coupled to the existing-auth session
coordinator. It does not call the live game's score/leaderboard/tournament writers.
Every response remains review-only with gameplay authorization false.

## Inspected runtime contract

The recovered `native-sui-session/upstream/contract.mjs` accepts `grove-` run IDs
and structured snapshots, but snapshot shape is not authoritative score evidence.
`upstream/game-run-service.mjs` explicitly forbids copying client scores/lives
into a restarted run. `treeforce89-paid-continue.mjs` also distinguishes recovery
checkpoints from reward proof. These preserved sources are not a fresh audit of
the latest concurrently developed game or its published deployment.

The new `expanded-game-boundary.mjs` therefore defaults to denying all results.
Its trusted `verifyAction` dependency must derive a checkpoint/completion result
from authoritative game evidence, own the native-run-to-session mapping, and bind
session ID, current revision, exact allocation digest, run ID, action, rules
(`treeforce89.v1`), score and evidence digest. A client-signed summary or snapshot
alone must never implement this verifier. Scores are bounded nonnegative int32.
Verifier output is copied before asynchronous operations. No raw credential is
passed to the verifier.

`createExpandedGameAssembly` composes this boundary with the existing BNB auth
adapter and concrete chain readers. There is no public route or browser-selected
verifier. Existing review HTTP deliberately continues to reject score/evidence
fields. This source factory is not mounted in the native game host.

## Atomic writes

Install order for a future reviewed candidate: existing authentication schema,
`existing-auth-schema.sql`, then `game-results-schema.sql`. None was installed on
a hosted database. Tests use disposable PostgreSQL only.

After verifier success the coordinator rechecks chain entitlement, then locks
authentication and the exact session. The revision comparison prevents concurrent
finalizers from both winning. Session transition, run mapping and derived result
are written on the same connection/transaction. SQL failure rolls back all three.
A final database-clock check after the write rejects a lease, credential, deadline
or five-second proof that expired during the insert. Prior lease expiry is checked
even if a checkpoint attempted to extend it. Logout uses the same credential row:
when logout acquires it first, the result is denied after the lock wait; when a
result commits first, logout takes effect afterward. No retrospective revocation
of already committed history is claimed.

The separate review ledger prevents native run relabeling across sessions, allows
one native run per session, deduplicates evidence hashes globally, and permits at
most one finish. RLS and service-only SELECT/INSERT apply to the new ledger; no
UPDATE/DELETE grant is added. No external side effect may run inside the database
callback. This is not a payment or continue-delivery hook.

Lost completion responses do not cause duplicate writes: retry returns denial
because the session is terminal. A user-facing receipt/status recovery interface
is still needed before release; denial alone does not prove a previous write failed.

## Verification

```sh
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-existing-auth-postgres.mjs
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-session-postgres.mjs
node --test tests/multichain-expanded-session-http.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs tests/multichain-bnb-test-auth-service.test.mjs
```

Passed **20 existing-auth/result database scenarios**, **18 storage regressions**,
and **77 unit/regression tests**. [Database evidence](game-results-tests.txt).
The expanded cases cover default denial, server-derived score selection,
checkpoint/finish ordering, concurrent finalization, expired leases, logout before
and during finalization, verifier identity substitutions, evidence replay, run
relabeling, SQL insertion failure and expiry during a slow insert. Assertions check
persisted state after rollback. Existing auth definitions/grants remain unchanged.
Trusted game verifier and chain state in these tests are fixtures; this is not
proof of the real game verifier, mainnet entitlement or deployed score acceptance.

## Next work

Recover and inspect the current authoritative TREE FORCE score-validation path,
then implement its adapter and result-recovery behavior using this atomic boundary.
If current game evidence cannot support authoritative verification, document and
close that concrete gap before enabling BNB scores. Native gameplay and Sui access
must remain unchanged. Publication still needs current production preservation,
database backup/migration review, inventory/economics and transport launch gates.
