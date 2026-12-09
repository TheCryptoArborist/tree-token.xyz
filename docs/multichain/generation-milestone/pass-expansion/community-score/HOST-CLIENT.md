# Isolated community-score host and client — December 9, 2026

Update: [actual Phaser lifecycle integration](GAME-LIFECYCLE.md) now supplies an
isolated engine adapter and browser tests; it remains unmounted in production.

Added `expanded-community-http.mjs` and browser-compatible
`browser/expanded-community-controller.mjs`. Neither is imported by a published
handler, lobby or game bundle. This is testable host/client source, not an activated
gameplay path. Native Sui games, scores, payments and reward policies are untouched.

## Host

The source-only path `/api/arcade-bnb-test/expanded-community` is beneath the
existing BNB HttpOnly cookie's path. It accepts canonical same-origin JSON POST
requests, exactly one valid cookie, a required trusted rate limiter and a 4 KiB
body limit. Top-level fields are allowlisted for admission, renewal, community
finish and receipt lookup. Credentials/proofs cannot be supplied in the body.
It does not expose the generic verified-result completion operation.

`createExpandedCommunityHost` composes the existing-auth adapter, concrete chain
readers, coordinator and community service from server-selected deployment pins.
Successful admission/renewal returns the session-derived run ID. Finish and receipt
responses retain the client-recorded score label, `prizeEligible:false`,
`reviewOnly:true` and `gameplayAuthorized:false`. Responses are non-cacheable and
only approved result fields are returned. No route configuration is installed.

## Client contract

Construct `createExpandedCommunityController({fetcher,storage,clock})` with browser
fetch/localStorage or equivalent test dependencies. Calls use a fixed relative
path, same-origin credentials, JSON, redirect rejection and an 8-second fetch
abort signal. JavaScript never reads the HttpOnly credential. The caller supplies
no arbitrary destination URL.

- `start()` requests admission and exposes the assigned run ID.
- `renew()` requires a live local lease and validates the returned ID/revision.
- `finish(run)` accepts only that run ID and a still-live local lease.
- `recover()` performs only historical receipt lookup.
- `status()` exposes readiness/uncertainty and always denies gameplay authorization.

The caller must still implement its game pause/renewal behavior. This controller
has no game-engine hooks or timers that pause an already-running engine; it cannot
be used as proof that a live game enforces expiry.

Before finish is sent, the controller persists only session ID and expected result
revision in `tree-expanded-community-pending-v1`. Storage failure prevents the
submission. Network failure or a denied/malformed response retains the marker.
On recreation the controller can recover it without starting another session or
submitting again. Confirmed receipts clear the marker; unavailable/absent receipts
retain uncertainty. It never treats an absent receipt as permission to resend.
There is no automatic retry, native fallback or wallet/payment call. Operations
are serialized within one controller; server revision/terminal checks handle
multiple tabs. UI guidance for unresolved markers after credential expiry remains
necessary before release; do not silently discard them and repeat a write.

## Verification

Passed **37 PostgreSQL auth/result/community/host scenarios and 94 unit/regression
tests**. [Database evidence](host-postgres-tests.txt).

The new full-stack test runs the real client controller through the HTTP handler,
community adapter and disposable PostgreSQL using the committed authentication
schema. It drops a successful finish response after commit, recreates the client
from persisted storage, and proves recovery sees one result with no second finish.
Another checks HTTP denial after logout. Existing DB cases exercise transactional
expiry/revocation, concurrency, rollback and result isolation. Unit tests check
request boundaries, labels, wrong-run/expired client submission, storage failure,
serialization and uncertain recovery.

```sh
BNB_PG_BIN="$(pg_config --bindir)" node scripts/multichain/check-expanded-existing-auth-postgres.mjs
node --test tests/multichain-expanded-community-host.test.mjs tests/multichain-expanded-community-score.test.mjs tests/multichain-expanded-session-http.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs tests/multichain-bnb-test-auth-service.test.mjs
```

These use Node Request/Response and injected fetch/storage; they are not a real
browser extension, game-engine or mainnet test. Chain-state fixtures pass through
the real entitlement boundary in the DB suite. Concrete reader composition has
separate prior tests. No hosted database or live endpoint was modified.

## Next integration gate

Mount the controller in a disabled game-client harness using the current TREE FORCE
run lifecycle. Exercise actual engine pause/renew/finish and receipt presentation
in a browser, preserve native Sui entry and paid-continue behavior, and confirm
current deployed-source parity before any publication. The existing production
preservation, database backup/migration and activation reviews remain required.
