Follow-up: [independent candidate recovery entry](independent-recovery-entry.md) now opens these controls outside checkout, behind a separate disabled flag. It still requires an existing valid native session.

# Authenticated recovery context

December 1, 2026. Source-only host and candidate integration. No live deployment,
hosted migration, payment, NFT movement or gameplay activation.

Recovery now uses a separate bnb-recovery-context action. It requires a canonical
same-origin POST with an empty object, a native bearer, verified runtime/database
identity and the existing shared-host cutover policy. Browser wallet, run or
account overrides are rejected before any service call.

The service validates and locks the native session through the existing bind
adapter, persisting only its idempotent runtime-scoped account/run mapping. It
returns that mapping, wallet, native run, expiry and network. It does not query
ownership, require a game-over checkpoint, create an offer, import a payment,
release a reservation or grant entitlement/restoration. All host payment,
continuation and gameplay authority flags are false. This is identity-only, not
strictly read-only: initial mapping rows may be created. Native sessions, counters,
financial records and claims are unchanged.

The candidate recovery mount calls this endpoint and verifies the selected Sui
wallet, session, run, network and expiry before constructing the journal session.
It no longer uses bnb-context, whose zero-life/entitlement checks still protect
wallet-link checkout. Offer and activation checks are unchanged. Signed-in users
can therefore obtain recovery identity after consumption or NFT access loss;
actual paid-run recovery or restoration still applies its own authorization.

## Validation

Database/HTTP checks exercise a cleared, non-game-over run with an advanced
continuation counter and denied ownership. Recovery context succeeds without
calling ownership or checkpoint adapters. Repeats reuse the same mapping; a fresh
same-wallet login keeps the account but receives its own run mapping. Counts of
reservations, payments and claims remain unchanged. A new offer still fails.
Unknown/expired bearers and body identity overrides are rejected.

The preserved candidate test distinguishes the recovery-context request from the
wallet-link context request and checks phone/desktop close, Sui/BNB account
changes, lost open responses and reload. Both candidate flags remain disabled on
disk and enabled only in intercepted test responses. Original r19 bytes remain
hash-verified. The capture is historical, not a fresh production inventory.

Evidence: recovery-context-tests.json. The services use disposable databases and
synthetic identity/ownership/ledger evidence; no real wallet transaction or chain
RPC occurs. No hosted URL is accepted by the database checker.

## Reproduce

Use locked dependencies, non-root local PostgreSQL 17 and Chromium. Set
BNB_PG_SHARE for relocated PostgreSQL binaries. Prepare a fresh disabled candidate
using preparePreservedBnbReview with the verified capture reader; the recorded
run used /tmp/bnb-recovery-context-candidate.

```sh
NETLIFY_CONTINUE_SCHEMA=1 BNB_JOURNAL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
RECOVERY_CONTROLS_CHECK=1 PRESERVED_BNB_REVIEW_ROOT=/tmp/bnb-recovery-context-candidate CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-bnb-recovery-controls-browser.mjs
node --test tests/multichain-native-gateway.test.mjs tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-restore-http.test.mjs tests/multichain-bnb-journal.test.mjs
node --test tests/multichain-preserved-bnb-review.test.mjs tests/multichain-bnb-native-host-options.test.mjs
```

## Next gate

The identity service is no longer limited to game-over, but the preserved candidate
still opens these controls inside the checkout panel. Add an explicit recovery
entry on the signed-in candidate surface so users can reach it without starting a
new game or payment. Test that entry's navigation, session changes and coexistence
with native Sui checkout. Keep flags disabled and preserve all live assets.
Production trust inputs, writer drain, full current inventory and reviewed
publication remain separate gates. Missing unimported evidence and non-submission
release remain operational review cases, never automatic resets.
