Follow-up (December 1, 2026): [operational recovery rules and pending BNB identifier discovery](operational-payment-recovery.md) are now implemented and tested as a backend-only read-only service. HTTP/browser integration is next.

# Browser payment-journal completion recovery

November 30, 2026. Local source/tests only. No deployment, hosted migration,
real payment, contract transaction or gameplay activation.

The standalone Chromium harness runs the actual BNB payment journal, native
transport, browser localStorage and Web Locks against the authenticated host and
disposable PostgreSQL. It is not the preserved game UI. Payment ledger,
native identity, ownership, checkpoint and cutover proofs are fixtures. The
shared delivery engine performs real database consumption, invoked by the
test runner rather than an enabled public restoration endpoint.

The first case rejects archival before consumption and preserves the pending
receipt. After consumption, the harness drops a successful completion response
after the host commits the immutable reservation resolution. Browser storage must
remain unchanged and payment blocked. Reload reconstructs the journal from its
persisted receipt. Both the same credential and a fresh same-wallet credential
with a different run can locate the original payment and archive its original run.
The browser never substitutes the new run into the receipt.

Two simultaneous archive calls use real Web Locks: exactly one archives and one
rejects after the pending marker is removed. One completed archive remains.
Database checks require one consumed continue, one started claim, one receipt and
one resolution throughout retries. All responses deny restoration and requests
are restricted to lookup/completion; unexpected network requests are aborted.

Four scenarios cover same/fresh login at 390px and 1000px. Widths exercise the
browser harness; they do not claim visual game-layout validation. No wallet
transaction API or chain RPC is used.

## Setup and evidence

Use the existing locked root, vendor/bnb-continue-store and
vendor/continue-browser-test dependencies, local PostgreSQL 17 and Chromium.
No preserved capture or hosted URL is needed:

```sh
BNB_JOURNAL_BROWSER=1 NETLIFY_CONTINUE_SCHEMA=1 NATIVE_BUNDLE_CHECK=1 CONTINUE_PHASER_CHECK=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_JOURNAL_BROWSER=1 CONTINUE_PHASER_CHECK=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
node --test tests/multichain-bnb-journal.test.mjs tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-payment-reservation.test.mjs
```

For relocated PostgreSQL binaries also set BNB_PG_SHARE. Run as a non-root user.
Both CI database role modes now run this harness. Combined output includes the
bundled-native and Phaser reports followed by the database report; results are
saved in browser-journal-completion-tests.json.

The combined check exposed an outdated bundled-native fixture: it provided no
trusted checkpoint and expected duplicate offer requests to succeed. It now
provides a reviewed fixture checkpoint and asserts the second offer is denied
while the first remains payable exactly once. Production offer code is unchanged.

## Remaining work

This proves safe receipt archival, not replay or compensation of gameplay after a
lost activation response. Next reconcile operational recovery cases: missing
checkout/hash/payment identifiers, uncertain offers that never became payments,
and historical payments without a reservation. Define what authoritative evidence
permits recovery before adding any reset or cancellation mechanism.

A full current-game UI integration review, trusted production runtime/checkpoint
inputs, real wallets/RPCs, old-writer drain, hosted schema review and preservation
release remain gates. Successful test archival does not authorize deployment,
another charge or another gameplay grant.
