# Operational continue-payment recovery

December 1, 2026. Source-only recovery policy and read-only BNB discovery.
No hosted migration, route registration, payment, reset or live activation.

## Recovery decisions

A fresh authenticated Sui session identifies the runtime-scoped wallet account.
Browser account IDs, run IDs, cancellation messages and elapsed time cannot
establish payment ownership or prove non-submission. Preserve the original run,
sequence, chain, reservation and payment evidence.

| Available evidence | Permitted next step | Remains blocked |
| --- | --- | --- |
| Known BNB checkout and transaction hash, imported payment exists | Existing authenticated lookup returns the exact payment ID | New charge; restoration without normal authorization |
| Lost checkout/hash/payment ID, exactly one verified imported BNB payment matches an unresolved reservation | Read-only discovery returns its original identifiers for review | Import, reservation release, payment or restoration |
| Receipt verified on server but not imported | Existing reviewed reconciliation/import process with required authenticated references | Treating discovery absence as permission to pay |
| Payment imported, not consumed | Recover original run through existing recovery/claim rules | New payment; completion archival |
| Consumption verified, completion response lost | Retry completion; append idempotent resolution and archive matching receipt | Replaying activation or granting another continue |
| Reservation committed, downstream offer result uncertain | Retain reservation and available identifiers for review | Timeout release, new offer, wallet-message cancellation |
| No matching record, conflicting evidence, unavailable database or chain read | Report review required and retain evidence | Assuming no payment occurred |
| Historical payment lacks reservation; Sui identifiers are lost | Separate authenticated operational reconciliation | Automatic BNB discovery or an invented reservation/resolution |

A failed lookup is not a certificate that no payment occurred. Even a confirmed
failed transaction does not prove that another attempt was never sent.
A non-submission release needs a separately reviewed, auditable protocol tied to
the exact offer/reservation and all possible submission paths. None is implemented.

## Implemented discovery boundary

`createNativeBnbPaymentDiscovery` in `native-bnb-payment-lookup.mjs` takes only the
session hash. It runs in a read-only transaction and reuses the existing imported
payment evidence joins and runtime check. It requires:

- a fresh same-wallet session and matching runtime/account/run mapping;
- the imported BNB payment's exact source, sequence and receipt;
- paid-review or consumed checkout, receipt within the signed payment window,
  matching network/token/amount/recipient/payer and policy;
- an unresolved reservation for that account, run, sequence and source.

It returns identifiers only when exactly one candidate matches. A bounded
two-row query detects ambiguity rather than choosing the latest record.
No candidate, multiple candidates or invalid evidence yields review-required
without identifiers. Known-reference lookup retains its existing behavior,
including resolved history when the caller already has exact references.

Discovery trusts the existing verified server ledger; it does not scan a wallet,
search chain history, reverify an RPC receipt or infer ownership from a BNB address.
No bearer, signature or checkpoint is returned. Both requiresPayment and
restoreAuthorized are always false. It creates no payment, claim or resolution.

This service is not wired into HTTP or the browser yet. Next add a strict
authenticated empty-body discovery action, then recover a missing browser journal
from the returned original references without erasing conflicting local state.
Browser recovery must still validate every response and use the existing
completion or claim process. Do not add a send/reset button.

## Validation and setup

The disposable PostgreSQL checker tests successful discovery, fresh same-wallet
login, foreign/expired sessions, missing reservation, mismatched amount, rejected
checkout override, resolved-history exclusion and unchanged resolution count.
Existing known-reference lookup, consumption, replay and completion tests run too.
The restricted-role run also exercises Chromium journal recovery through the
unchanged known-reference transport. Tests use synthetic ledger/identity
evidence; no wallet or mainnet RPC runs.

Use the existing locked dependencies and non-root local PostgreSQL setup:

```sh
NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_JOURNAL_BROWSER=1 CHROMIUM_PATH=/usr/bin/chromium BNB_PG_BIN=/path/to/postgresql/17/bin node scripts/multichain/check-native-sui-session-postgres.mjs
node --test tests/multichain-bnb-journal.test.mjs tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-payment-reservation.test.mjs
```

Set BNB_PG_SHARE for relocated binaries. Exact results are recorded in
operational-payment-recovery-tests.json. Existing live Sui authentication,
payments, games, scoring, tournaments and NFT custody/artwork remain unchanged.
