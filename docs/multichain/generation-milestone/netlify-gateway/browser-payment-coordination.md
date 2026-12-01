# Cooperating browser payment coordination

November 30, 2026. Source-only adapters; no publication or payment activation.

The shared-native checkout and BNB recovery journal previously used different
Web Lock names and did not inspect each other's pending records. They now use
`tree-continue-payment:<Sui wallet>` for all journal mutations. New Sui payment
attempts and BNB reservations check both durable journals plus legacy native
markers while holding that lock. Presence blocks even when a record is malformed;
storage errors fail closed. Different runs of the same wallet remain blocked
until the existing payment is resolved. Uncertain signing results are retained.

`continue-payment-coordination.mjs` centralizes the shared lock and presence check.
The BNB journal now requires an explicit `legacyStorage` reader; callers must pass
the native sessionStorage as well as shared localStorage. No empty fallback is
allowed. Its local database test and unit callers have been updated. Existing
storage keys and completion archives are unchanged. Recovery remains possible
without removing the opposite-chain marker; only new admission is blocked.
The helper never authorizes payments, verifies receipts or restores lives.

## Evidence

31 tests passed across payment coordination, BNB journal and native checkout:
seven new cases cover both race orders using a lock-name-keyed queue, re-created
adapter instances after interruption, malformed records for all three sources,
unreadable storage and missing legacy storage. Existing recovery, uncertain
signing, archive and session-change tests remain passing. The Netlify-role
PostgreSQL regression also passed (see `browser-payment-coordination-tests.json`).
The workflow now includes the helper/test paths and runs the new suite.

```sh
node --test tests/multichain-payment-coordination.test.mjs tests/multichain-bnb-journal.test.mjs tests/multichain-shared-checkout.test.mjs
NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
```

These are simulated keyed locks, not a new multi-tab extension test. The database
run uses the disposable checker, not a hosted connection. It does not exercise
the optional preserved-browser mode in this milestone.

## Limits and next work

Both adapters must receive the same origin's localStorage and Web Locks provider.
Legacy sessionStorage in another tab is invisible here. Old code using different
locks, other devices, cleared browser storage and malicious clients are not
serialized. Neither `pending().canPay` nor a BNB marker is server permission to
send money. The adapters remain undeployed and the existing native checkout is
untouched. A partial rollout would not establish cross-version safety.

Next: implement server-side native/BNB reservation coordination with transactional
race tests and a recovery path for a known BNB checkout/hash when no shared payment
ID survived a session change. Until those pass, retain markers and deny new
payments; do not offer repayment as recovery. Missing-ID lookup, trusted
checkpoint provenance, real wallet/RPC testing, operational old-writer drain and
hosted migration remain launch gates. No NFT, artwork, inventory, gameplay,
scoring or tournament behavior changed.
