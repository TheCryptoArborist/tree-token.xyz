# Durable expanded review sessions

Update: the [existing-auth adapter and host composition](EXISTING-AUTH.md) now
provide a same-database alternative to the prototype credential store below.
Both remain source-only.

Source proposal, not installed in any hosted database. These records remain
review-only: every response has `gameplayAuthorized:false`. Neither `continue`
nor `complete` writes a payment, score, tournament result or existing game run.

The coordinator stores the complete allocation (chain, pass, adapter, registry,
collection hash, original, route, media/image hashes, generation, token and fixed
rules) alongside its canonical SHA-256 digest and authenticated wallet/session.
Credentials and sessions live in the separate `expanded_review` schema. Nothing
reads or modifies the legacy native/BNB tables. PUBLIC has no schema/table access;
no runtime role or HTTP endpoint is installed.

## Transaction behavior

- Admission is unique per credential and exact allocation. Concurrent requests or
  a lost response return the same ID and lease; retries never extend admission.
- Before renewing, reviewing a continue or completing, the server reads fresh
  entitlement. It snapshots the stored revision before those chain reads, then
  locks the credential followed by its session. Renewal requires the same stored
  revision and caller revision. A concurrent negative result terminally closes
  the record; an older positive result cannot renew or reopen it.
- PostgreSQL `clock_timestamp()` after locks checks proof age (at most five
  seconds), future timestamps, credential expiry/revocation, existing lease and
  absolute deadline. The database clock and reader host clocks must be aligned.
- Lease is at most 15 seconds, bounded by a five-minute absolute deadline and
  authentication expiry. A lease already expired cannot be renewed. After a
  close/completion, admission under the same credential/allocation remains denied.
- Invalid identity or target ID cannot close another record. Authentication
  expiry/revocation can close its own record. Credential wallet identity must
  never be reassigned by the future authentication host.
- SQL errors roll back and return generic denial; the prior lease cannot be
  extended during an outage. Consumers must independently enforce lease expiry;
  this source does not claim to enforce anything in today's live games.
- The output contains an opaque record ID, revision/state and lease expiry, never
  the raw credential, stored credential hash or proof details.

The trusted host should construct `createExpandedSessionReader(pool)`, pass it
as `readSession` to `createExpandedReviewAssembly`, and pass that review plus the
same server-selected binding/pool to `createExpandedSessionCoordinator`. Pool
connection/query timeouts must be configured (the test uses 2/4 seconds); lock
and statement timeouts inside the transaction are 2/3 seconds. There is no browser
proof input or automatic live-address selection. The low-level review dependency
is trusted server code, not an endpoint accepting caller-authored eligibility.

The credential table is a prototype authority, populated only by test fixtures
here. **A host adapter to the real authentication lifecycle, including atomic
revocation, is still required.** Copying a live credential into this table without
propagating revocation would not meet the contract. No production provisioning or
migration path is supplied in this milestone.

## Repeatable verification

Install the existing pinned database test dependency if absent:

```sh
npm ci --prefix vendor/bnb-continue-store --ignore-scripts --no-audit --no-fund
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-session-postgres.mjs
node --test tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs
```

The runner initializes and destroys its own temporary Unix-socket database,
ignores `DATABASE_URL`, and never connects to hosted storage. With unpacked
PostgreSQL, set `BNB_PG_SHARE` and the installation's library path as needed.

Passed **18 PostgreSQL 18.7 scenarios and 54 reader/review regression tests**.
[Recorded database output](postgres-tests.txt) includes independent connection
lock races, simultaneous admissions/renewals, stale proof waiting for a lock,
revocation, transfer/redemption/custody loss, terminal completion, lost response,
incorrect caller/target, lease expiry, unavailable storage and a real SQL trigger
failure proving rollback. Chain-state transitions in this suite are controlled
fixtures through the existing review boundary; they are not mainnet or paired
EVM/Move delivery evidence. Concrete reader composition remains covered by the
previous assembly suite. CI runs the disposable database test.

## Remaining work

Next: compose this storage with the concrete readers in an isolated host, bind it
to real authentication/revocation, and test the host's lease/score acceptance rules.
Production installation still requires least-privilege roles, backup/recovery,
review of current main and production inventory, and explicit activation review.
Expanded inventory/economics, paired transport/governance and artwork display
remain separate launch gates. Existing Sui-holder $1 USDT continues retain their
own outstanding production-provider and database-cutover requirements.
