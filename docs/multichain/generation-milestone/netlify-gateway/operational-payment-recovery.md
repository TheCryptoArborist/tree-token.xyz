Current follow-up: [candidate recovery controls](bnb-recovery-controls.md) now provide an explicit source mount with tested search, retry, conflict and teardown states. Integration into the preserved game surface remains next.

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

## Authenticated browser integration

The undeployed host now exposes shared-continue-bnb-discover through the same
canonical-origin, fresh bearer, cutover policy and strict POST guards. Its body
must be an empty object; wallet/run/checkout overrides are rejected. The response
is allowlisted and denies payment, restoration and gameplay permission.

The browser journal's discover() takes no receipt identifiers. It uses the shared
wallet Web Lock, rejects other-chain pending markers and refuses to overwrite
any existing or corrupt BNB journal. With no journal, it durably writes a
discovery-pending marker before the request. Missing evidence, network failure,
invalid fields or changed session keeps payment blocked. That exact uncertainty
marker can retry discovery; it cannot begin another payment.

A valid result must contain the original run, checkout, transaction, receipt,
payment ID and payer with valid formats and all authority flags false. Before
saving, the journal rechecks its session, unchanged marker, other-chain pending
state and existing archive for the payment. It stores only receipt fields,
never the server response wholesale. Existing known-reference recovery remains
available for a valid journal. Discovery cannot resurrect an archived payment.

This is source integration, not a mounted public recovery control. Next add a
review-only recovery control to the candidate interface and test its wording,
loading/retry states and conflict handling before any preservation release.
No send, reset or cancellation button is authorized by this milestone.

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

Set BNB_PG_SHARE for relocated binaries. Backend-only results are in operational-payment-recovery-tests.json; current
HTTP/browser integration results are in browser-discovery-tests.json. Passed
90 focused unit tests and 52 Netlify-role / 50 restricted-role checks, including
Chromium reconstruction of a missing journal before consumption and the existing
lost-completion/reload recovery scenarios. Existing live Sui authentication,
payments, games, scoring, tournaments and NFT custody/artwork remain unchanged.
