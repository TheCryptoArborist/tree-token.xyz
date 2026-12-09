# Phaser + HTTP + PostgreSQL composition — December 9, 2026

The browser harness now runs the actual preserved Phaser game and the actual
community controller/lifecycle against the real community HTTP handler,
authentication adapter, entitlement boundary, session coordinator, score adapter
and disposable PostgreSQL. API responses are no longer fabricated in this suite.
No production code or live configuration changed in this milestone.

## Five combined scenarios

1. Browser fetch sends the existing HttpOnly cookie to its scoped API path. The
   real handler admits a persisted session, the engine receives its matching run
   ID, and renewal advances the database revision. JavaScript cannot read the cookie.
2. The native engine `endRun` event goes through the controller/handler and commits
   one community result. The test then drops that successful response. Reloading
   the page restores the pending marker; recovery returns the existing database
   receipt without a second finish or a restarted engine.
3. The real authentication logout RPC revokes the session. A browser renewal is
   denied, the actual Phaser scene stays paused, and the persisted session closes
   without a score.
4. The database lease is expired while the client still has a locally valid lease.
   Renewal is denied and pauses the actual scene. This proves the server checks
   are independent of the browser's local expiry estimate.
5. A direct browser finish request using the closed session's real ID and revision
   cannot bypass the controller to save a result.

Assertions inspect committed rows and counts, not just browser status messages.
The existing database suite also reruns **37 authentication/result/recovery/host
scenarios** and verifies unchanged authentication function definitions and grants.
[Recorded output](full-browser-postgres-tests.txt) includes both those 37 checks
and the **five combined browser scenarios**.

## Reproduce

```sh
EXPANDED_FULL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium \
  BNB_PG_BIN="$(pg_config --bindir)" \
  node scripts/multichain/check-expanded-existing-auth-postgres.mjs
```

Dependencies are the existing pinned `vendor/continue-browser-test` and
`vendor/bnb-continue-store` packages. For unpacked PostgreSQL, use the appropriate
`BNB_PG_SHARE` and library path. The runner creates its own temporary Unix-socket
cluster and destroys it afterward; it never reads a hosted database URL. CI now
runs the combined check after browser dependency/setup steps.

## Evidence boundaries

- Engine source hashes are checked against the existing Phaser provenance file,
  commit `9974d7f0b5c03b9621561d15a8040e8bf558e1db`. This is not current live-package
  parity. No concurrent game branch is modified or rebased.
- Browser API requests are intercepted by Playwright and converted to real Web
  `Request`/`Response` calls to the handler. Cookie/origin behavior is real Chromium
  behavior, but Netlify hosting, TCP serving and deployment routing are not tested.
- Authentication records are issued via real committed challenge/consume RPCs,
  using test fixtures. No wallet signs a message or transaction.
- Chain state remains controlled normalized fixtures through the real entitlement
  boundary. Concrete BNB/Sui readers have separate tests; this is not a new mainnet
  ownership, cross-chain delivery or deployment-security claim.
- Artwork assets return local empty responses. The canonical `/play/...` test
  origin exists only inside interception and is not a published preview URL.
  All external traffic is blocked; no live requests were made.
- All integration outputs remain review-only and deny gameplay/prize authority.

## Next release-readiness step

Compare the current published TREE FORCE frontend/backend identities and game
lifecycle with this pinned integration source, and record the exact source or
package differences that a release candidate must preserve. Do that read-only
before producing any candidate. The isolated host still needs reviewed production
runtime/database wiring, backup/migration and rollout controls; automatic public
sales, wallet transactions, gameplay activation and changes to live Sui behavior
are not authorized by passing this test. The separate BNB USDT-continue launch
requirements remain tracked independently.
