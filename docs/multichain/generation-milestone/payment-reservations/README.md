# Durable continue reservation foundation

November 30, 2026. Source and disposable tests only. Not connected to live offers.

`createContinuePaymentReservation` binds the authenticated native session to its
runtime-scoped wallet account, verifies fresh entitlement and a hash-checked
zero-life checkpoint, and inserts one durable reservation per account. Account,
run and sequence come from the trusted session adapter, never browser identifiers.
The unique account key serializes Sui/BNB requests, including distinct sessions
and runs for the same wallet. A different request, source, run, sequence or
checkpoint is denied. Exact retries return `existing`, not a new offer attempt.
Responses grant no payment or restoration permission.

The separate schema proposal creates an immutable reservation record with no
expiry or release API. It is intentionally outside the shared schema generator
and automatic migration directories. Tests install it only in disposable databases.
The restricted runtime gets SELECT/INSERT only. Reading the immutable winner does
not require FOR UPDATE: the unique INSERT arbitrates concurrent writers. The
initial restricted-role test caught that unnecessary permission requirement;
no runtime UPDATE permission was added. Mutation triggers also reject owner DML,
though they do not protect against a privileged owner changing the schema.

`createReservedContinueAttempt` commits reservation admission before invoking a
trusted offer callback that may own a separate transaction. It invokes that
callback only for `reserved`, never `existing`. If the callback fails or its
response is lost, the reservation remains. This closes the preflight-check gap
for callers that adopt the wrapper; it does not claim old writers use it.

## Validation

38 unit/journal/coordination tests passed. Database tests in both existing role
models cover twelve simultaneous mixed-chain requests (one winner), eight exact
retries, both chain-first orders, different request IDs, fresh same-wallet runs,
missing checkpoint denial, unchanged native counters, and immutable records.
Unit tests cover callback ordering, failed admission and lost downstream response
without a second offer call. Exact database results are in `tests.json`.

Run the existing locked dependencies and disposable PostgreSQL setup:

```sh
node --test tests/multichain-payment-reservation.test.mjs tests/multichain-payment-coordination.test.mjs tests/multichain-bnb-journal.test.mjs tests/multichain-shared-checkout.test.mjs
NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
```

## Integration boundary and next work

The host's native offer and BNB open paths do **not yet invoke this primitive**.
They must be integrated together after defining reservation resolution. Do not
partially deploy it or describe existing production requests as protected.

Next implement an evidence-bound terminal resolution: successful consumption may
resolve the exact reservation once; an uncertain offer/payment must remain blocked.
A validated failed/non-submitted outcome needs its own reviewed evidence and must
not be inferred from time elapsed, wallet rejection text, expired quote or a lost
HTTP response. Then wire both offer paths and test full host races, crash windows,
fresh-login recovery and matching completion. No automatic TTL is proposed.

The current account-wide block is deliberately conservative and can deny a new run
indefinitely until that resolution is implemented. There is no manual browser
reset. Existing pending payments/reservations must be reconciled before a later
cutover; the new empty table alone does not account for historical payments.
Trusted checkpoint provenance, operational old-writer drain, migration/rollback,
real wallets/RPCs and current production preservation remain launch gates.
No hosted schema, contract, NFT custody/artwork, game, scoring or tournament changed.
