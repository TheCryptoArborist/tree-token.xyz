# Lost-response BNB payment lookup

November 30, 2026. Source/test milestone only; no route deployed or payments enabled.

`createNativeBnbPaymentLookup` performs a read-only lookup of an already imported
BNB payment using checkout ID and transaction hash. The current native bearer
must belong to the original Sui wallet and be unexpired. Its run may be a fresh
login's run. Runtime/database identity, mapped account/run, verified ledger
receipt, original payment window, delivery record and exact BNB terms must match.
Foreign/expired sessions, wrong hashes and receipts not yet imported return no
payment ID. No ownership inference, RPC verification, import, counter increment,
reservation or restoration occurs during lookup.

The undeployed host exposes `shared-continue-bnb-lookup` through the same mode,
cutover, origin, bearer, JSON and exact-field guards as other shared actions.
Only `{checkoutId,txHash}` is accepted. Output is allowlisted and all payment/
restoration permissions remain false. Default legacy mode still denies shared
routes. Complete custom shared gateway compositions now also need this action;
omitting it fails closed. No automatic fallback to legacy writers is added.

The browser journal's explicit `locate({txHash})` stores the returned payment ID
only after checking source, payer, old run identity, checkout, hash and receipt.
Known hashes/IDs cannot be replaced. It rechecks session and original storage
contents after the response. A failed lookup leaves the pending marker intact;
no retry or repayment is automatic. A fresh-login result retains the old run
identity so the existing recovery action can handle it separately. Lookup does
not consume or archive the payment and is not wired into a public UI.

## Tests and reproduction

107 unit/boundary/journal/coordination tests passed. Disposable PostgreSQL checks
passed in both role models; exact results are recorded in
`bnb-payment-lookup-tests.json`. The database scenario traverses the actual host
and HTTP boundary, denies lookup before import, finds the ID for a new same-wallet
login, denies foreign/expired credentials and wrong hash, and exercises journal
lookup followed by existing record/recovery/completion. Native counters remain
zero before the separate activation fixture.

```sh
node --test tests/multichain-native-gateway.test.mjs tests/multichain-native-composition.test.mjs tests/multichain-native-host.test.mjs tests/multichain-restore-http.test.mjs tests/multichain-bnb-journal.test.mjs tests/multichain-payment-coordination.test.mjs tests/multichain-shared-checkout.test.mjs
NETLIFY_CONTINUE_SCHEMA=1 BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
BNB_PG_BIN=/path/to/postgresql/17/bin BNB_PG_SHARE=/path/to/postgresql/17/share node scripts/multichain/check-native-sui-session-postgres.mjs
```

These are local signed/ledger fixtures, not hosted verification. Optional browser
modes were not rerun here. No SDK migration, schema change or deployment is needed
for this source milestone. CI includes the new server module's path.

## Limits and next work

This handles a lost import response, when a verified shared payment already
exists. It does not solve a transaction sent but never verified/imported before
session expiry, nor loss of checkout/hash entirely. Such cases remain blocked
for reviewed reconciliation; users must not pay again as a workaround.

Server-side native/BNB reservation coordination remains the next safeguard.
`native-shared-offer.mjs` delegates to the unchanged native offer service in a
separate transaction, so a preflight check alone would race BNB admission.
That needs a durable reservation and explicit failed/uncertain-offer lifecycle,
not merely a check followed by an unlocked call. Existing browser locks cover
cooperating adapters only. All production trust, cutover, migration, inventory,
artwork and activation requirements in `integration-milestones.md` remain.
