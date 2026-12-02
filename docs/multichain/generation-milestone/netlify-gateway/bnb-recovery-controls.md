Follow-up: [preserved candidate mount](preserved-recovery-mount.md) is now implemented behind a separate disabled flag and tested for session changes and teardown. General recovery context remains a gate.

# Candidate BNB recovery controls

December 1, 2026. Source-only component and explicit mount adapter. No live
publication, automatic game-page mount, hosted migration or payment activation.

The candidate host can call mountNativeBnbRecovery with its authenticated shared
session, durable browser stores and Web Locks. The adapter connects the actual
journal and canonical authenticated transport. It performs no request on mount
and exposes four explicit actions:

- Find existing BNB receipt (or Retry receipt search for a pending discovery).
- Check saved BNB receipt, using the wallet transaction hash if it is missing.
- Recover paid run, retaining the separate restoration review requirement.
- Check completion, archiving only through verified completion evidence.

There is no payment, reset, cancellation or gameplay-start button. Existing Sui
recovery controls are unchanged. No wallet SDK or signing integration changed.

## State and preservation behavior

The journal now identifies its exact discovery-pending marker separately from
corrupt/unknown data. Only an empty journal or that exact marker permits discovery.
Corrupt BNB records and pending other-chain records disable actions and remain
untouched. An active request disables every button and input and sets aria-busy.
Status updates use a polite live region; the transaction field has a label.

Failed requests explain that review remains necessary and never claim that no
payment exists. A retry is enabled only where the journal permits it. Successful
discovery saves the original receipt, disables discovery and enables recovery or
completion. A review-required recovery result grants no gameplay and retains the
receipt. Completion reports archival without implying a new charge or restore.

Closing the component prevents late responses from updating removed controls or
calling the recovered callback. A journal operation already in progress retains
its own evidence/storage guarantees; closing UI does not cancel a server action.

## Validation and reproduction

114 focused unit tests passed, plus 12 Chromium control checks across 390px and
1000px and database/browser checks under Netlify (52) and restricted (50) roles.
The control checker uses the real mount, journal, transport, browser stores and
Web Locks with injected service responses. It covers corrupt and other-chain
conflicts, no automatic request, pending-button locks, failed search/manual retry,
successful discovery, review-required recovery, archival and teardown.

The database browser harness now clicks the new Find existing BNB receipt control
before its existing consumed-payment and lost-completion recovery scenarios. That
path uses the actual host/HTTP and disposable database. Ledger/ownership/session
proofs are fixtures; no mainnet RPC or wallet transaction occurs. This is not a
current production-game layout or extension-wallet test.

The deferred-response UI test explicitly waits for the new request's resolver
before releasing it; reusing the previous resolver caused a test-harness timeout
and was corrected. The final run passed. Exact reports are in
bnb-recovery-controls-tests.json. CI now runs the control checker.

Use the existing locked dependencies and local Chromium/PostgreSQL:

```sh
CHROMIUM_PATH=/usr/bin/chromium node scripts/multichain/check-bnb-recovery-controls-browser.mjs
NETLIFY_CONTINUE_SCHEMA=1 BNB_JOURNAL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_JOURNAL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
node --test tests/multichain-native-gateway.test.mjs tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-restore-http.test.mjs tests/multichain-bnb-journal.test.mjs tests/multichain-payment-coordination.test.mjs tests/multichain-shared-checkout.test.mjs
```

Set BNB_PG_SHARE for relocated binaries. PostgreSQL must run as a non-root user.
No hosted database URL or public preview is needed.

## Next integration gate

Mount these controls into the preserved candidate's authenticated recovery surface
and check session changes, navigation/teardown and coexistence with native Sui
checkout. The explicit adapter requires the correct shared account/run mapping;
do not fabricate it from client wallet data or bypass checkpoint/runtime policy.
Capture the current production baseline before any later publication. Missing
unimported receipts, historical reservations and non-submission releases remain
operational review cases; no reset mechanism is introduced here.
