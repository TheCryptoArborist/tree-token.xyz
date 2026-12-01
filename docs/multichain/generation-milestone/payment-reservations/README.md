Current follow-up: [consumed-payment browser recovery](../netlify-gateway/browser-journal-completion.md) now covers lost completion responses, reload and concurrent archival in a standalone journal harness. Preserved game UI evidence below remains separate.

# Durable continue reservation foundation

November 30, 2026. Source and disposable tests only. Integrated into the undeployed host; not live.

`createContinuePaymentReservation` binds the authenticated native session to its
runtime-scoped wallet account, verifies fresh entitlement and a hash-checked
zero-life checkpoint, and inserts one unresolved durable reservation per account. Account,
run and sequence come from the trusted session adapter, never browser identifiers.
A transaction advisory lock and insert trigger serialize Sui/BNB requests, including
distinct sessions and runs for the same wallet. History uses an account/request
primary key and a unique run/sequence constraint. A different request, source, run, sequence or
checkpoint is denied. Exact retries return `existing`, not a new offer attempt.
Responses grant no payment or restoration permission.

The separate schema proposal creates an immutable reservation record with no
expiry or cancellation API. Completion resolution is append-only. It is intentionally outside the shared schema generator
and automatic migration directories. Tests install it only in disposable databases.
The restricted runtime gets SELECT/INSERT only. Reading the immutable winner does
not require UPDATE permission; the account lock serializes admissions. The
initial restricted-role test caught that unnecessary permission requirement;
no runtime UPDATE permission was added. Mutation triggers also reject owner DML,
though they do not protect against a privileged owner changing the schema.

`createReservedContinueAttempt` commits reservation admission before invoking a
trusted offer callback that may own a separate transaction. It invokes that
callback only for `reserved`, never `existing`. If the callback fails or its
response is lost, the reservation remains. This closes the preflight-check gap
for callers that adopt the wrapper; it does not claim old writers use it.

## Validation

82 host/composition/unit/journal/coordination tests, 47 Netlify-role checks and
45 restricted-role checks passed. Database tests in both existing role
models cover twelve simultaneous mixed-chain requests (one winner), eight exact
retries, both chain-first orders, different request IDs, fresh same-wallet runs,
missing checkpoint denial, unchanged native counters, and immutable records.
Unit tests cover callback ordering, failed admission and lost downstream response
without a second offer call. Exact database results are in `tests.json`.

Run the existing locked dependencies and disposable PostgreSQL setup:

```sh
node --test tests/multichain-native-host.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-payment-reservation.test.mjs tests/multichain-payment-coordination.test.mjs tests/multichain-bnb-journal.test.mjs tests/multichain-shared-checkout.test.mjs
NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
```

## Integration boundary and next work

The undeployed host now requires reservation admission for both its native Sui
offer callback and BNB checkout open. BNB verifies the wallet-link signatures and
fresh session before reservation; an invalid signature leaves no reservation.
The native service continues to revalidate its offer under its own transaction.
Each attempt gets a server-generated UUID; repeated calls cannot invoke a second
offer callback. A reservation commits before the downstream service transaction.
A crash, returned error or lost response retains it, even if no payable offer was
created. Challenge/context/reconciliation do not create a new payment reservation.

The authenticated completion endpoint resolves from its verified payment ID.
It derives the reservation ID from matching server records, then rechecks
consumption in the resolution transaction before returning archive permission.
No HTTP fields or browser wallet flow changed. A consumed historical payment with
no matching reservation fails closed and requires cutover reconciliation.

Host/database tests cover Sui-first, BNB-first, twelve racing requests, invalid
wallet-link signatures, a lost native offer response and an aborted BNB checkout
write. Exactly one reservation survives; failed requests never cause a second
offer call or increment the game counter. Both chain completion paths append their
resolution through the actual HTTP host.

Completion resolution now uses the existing verified-consumption queries inside
the resolver transaction. It derives the account from a fresh authenticated native
session and matches the exact reservation's account, run, sequence, chain and
checkpoint against the started payment claim. It appends one immutable resolution
with a unique payment ID. It never deletes the reservation, advances a counter,
makes a payment or restores a game. A fresh login for the same wallet can resolve
an older run; another wallet cannot. Replays cannot release a newer reservation.

Both Sui native redemption and BNB consumed checkout evidence are tested. Imported
but unconsumed payments remain blocked. The new table is a revision of the
**undeployed proposal**, not an upgrade migration for an installed schema.
Runtime table access remains trusted backend-only; no browser database role is
granted INSERT. Verified chain/payment ledger writers remain part of the trust
boundary.

The [assembled browser/database tests](../netlify-gateway/assembled-browser-database.md)
now cover lost committed-open responses, reload after clearing storage, and fresh
same-wallet login. The original reservation blocks a second open in every case.
Next cover paid-journal consumption and lost completion responses in the browser. An uncertain offer
or payment remains blocked indefinitely. A failed/non-submitted outcome needs
separate reviewed evidence; elapsed time, wallet rejection text, expired quotes
and lost HTTP responses never authorize release. No manual browser reset or TTL
is proposed. Existing pending payments must be reconciled before cutover; an empty
reservation table does not account for historical payments.
Trusted checkpoint provenance, operational old-writer drain, migration/rollback,
real wallets/RPCs and current production preservation remain launch gates.
No hosted schema, contract, NFT custody/artwork, game, scoring or tournament changed.
