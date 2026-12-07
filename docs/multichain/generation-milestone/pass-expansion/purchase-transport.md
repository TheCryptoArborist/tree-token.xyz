# Purchase and transport composition — December 6, 2026

Added two integrated EVM scenarios to `contracts/bnb-generation/expansion/sale.test.mjs`.
They execute `PurchasableIndividualAdapter` and `IndividualPass`, never the
activation-bypass harness. Only the endpoint and payment token are synthetic.
No contract behavior or live state changed.

## Exercised lifecycle

The first scenario purchases authenticated Ready backing, transfers ownership,
rejects redemption by the former owner, and locks redemption for the new owner.
Endpoint send failure and an invalid returned receipt both revert without
recording a successful endpoint send, changing treasury proceeds or unlocking
the pass. Valid return retries carry identical state-derived payloads and refund
to the sponsor. A successful send alone does not burn or unlock the pass.

While acknowledgment is delayed, replaying the reserve cannot reset the lock;
transfer, another purchase and premature completion sending fail. A matching
acknowledgment burns once and its exact retry is harmless. Completion send failure
preserves the retired state; successful completion retries use identical bytes.

A synthetic authenticated reserve for generation 2 then permits exactly a new
purchase. Generation-1 purchases, reserve replay and old acknowledgments (including
one with a fresh GUID) fail. The new token has a distinct ID, the same original
and artwork, correct generation and new owner; the old token remains burned.
Treasury receives exactly two purchase prices for the two purchases. Redemption
and transport errors do not refund or re-charge the original purchase.

The second scenario pauses both new purchases and pass transfers after purchase.
The owner can still request return, send it, receive acknowledgment and send
completion. Wrong request/recipient acknowledgments preserve the lock and owner;
only the matching acknowledgment burns. Both pause flags remain set throughout.

All 78 EVM checks passed, including both new integrated scenarios. Output:
[purchase-transport-tests.txt](purchase-transport-tests.txt). Ganache used the
JavaScript fallback for its unavailable native µWS binary.

## Evidence boundary

These are composed **BNB-side contract tests**, not an EVM-to-Move relay harness.
Sui release, completion acceptance and redeposit are not executed in these two
scenarios. The fixture supplies the generation-2 reserve as an authenticated
input; it does not prove that Sui emitted it. Previously recorded Move transport
and wire-parity tests cover their own boundaries independently. Real executor,
DVN availability, network finality, fees, wallet UX and live game admission are
not established here.

Existing CI already runs the expansion test wildcard. Reproduce with:

```sh
node --test contracts/bnb-generation/expansion/*.test.mjs contracts/bnb-generation/test/pass.test.mjs
```

Remaining transport acceptance: a paired EVM/Move replay of actual emitted
payloads through both state machines, and later a controlled real route review.
The next product implementation can inspect the expanded-pass entitlement reader
and its exact game runtime binding without claiming transport acceptance or
turning on gameplay. Launch pricing, governance, inventory and continues gates
remain those of the launch audit; do not repeat the completed generation-1 pilot.
