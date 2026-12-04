# Expanded purchase/activation — source proposal, not deployed

`PurchasableIndividualAdapter` extends the existing authenticated v4 adapter.
Deploy the sale subclass for a future reviewed public route; do not deploy a
fixture or attempt to attach it to an existing pass. Binding still requires the
pass's immutable adapter to be this exact contract. Old contracts/routes and
release artifacts are unchanged.

## Proposed economics and authorization

The constructor binds an ERC20 token, nonzero treasury and positive price in raw
token units permanently. There are no token, treasury, price or free-mint setters.
Actual BNB USDT identity/decimals/code and the unchanged approved fee wallet must
be verified in a future deployment packet. Constructor code presence does not
establish that a token is genuine or honest. No deployment addresses or public
price are selected by this code. Tests use synthetic tokens and 25 × 10^18 units;
this is **not** approval of a 25-USDT expanded sale. The separately requested
1-USDT continue price is unaffected.

Public buyers call `purchase(original, generation, deadline)`. The buyer pays
and receives the pass; gifting and treasury self-purchases are deliberately not
supported. An exact original/generation is required, with no random substitute
or automatic claim from Tradeport. Native BNB value is rejected. Fees for later
redemption messages remain the existing explicit fee-sponsored send path.

Purchases start paused. Only the existing binder/controller can change that sale
pause, and the pass must also be unpaused. Both pause controls are checked. This
sale-only pause can stop new purchases without stopping pass transfers/redemption.
Operational key rotation/recovery is not solved by the sale feature.

## Atomic behavior and recovery

- Only an authenticated reserve that made the exact allocation Ready can be sold.
  Missing, admitted-only, active, locked, retired and stale generations fail.
- SafeERC20 accepts standard and no-return tokens, rejects false/reverting calls.
  Both payer debit and treasury credit must equal the immutable price. Taxed or
  asymmetric transfers revert. Dishonest token balance reporting remains outside
  this protection; reviewed token identity is essential.
- Payment goes directly from buyer to treasury and activation happens in the same
  EVM transaction. Failure anywhere rolls back both, including ERC721 receiver
  rejection. No off-chain compensation is needed for an actually reverted call.
- The inherited reentrancy guard covers purchase, message receipt and send. Token
  and NFT receiver callbacks cannot reenter those paths. The final ownership and
  Active-phase checks also reject a receiver that transfers or requests return
  during mint, rolling the entire purchase back.
- Competing buyers serialize on the Ready-to-Active transition; one succeeds,
  the loser retains payment. Retrying a successful purchase reverts without a
  second charge. After a lost wallet response, inspect the receipt and token
  owner/allocation; do not infer failure from a timeout or automatically rebuy.
- A purchased pass is an entitlement input, not authorization to start a live
  game. Production game admission and revocation integration remain unfinished.

## Tests and limits

Eight new sale scenarios execute the **production subclass**, with a synthetic
endpoint and token only. They cover authorization/pause/backing/generation/time,
competing buyers/retries, payment failures/tax/allowance/balance, no-return tokens,
token and receiver reentrancy, receiver rejection/redemption rollback, invalid
constructor terms, independent originals and redemption/burn/stale reserve replay.
The fixture contracts are test-only and must never appear in deployment packets.

```sh
node --test contracts/bnb-generation/expansion/*.test.mjs contracts/bnb-generation/test/pass.test.mjs
```

All 76 EVM checks passed (eight new sale scenarios plus existing expansion and original-pass coverage). Results: `docs/multichain/generation-milestone/pass-expansion/purchase-tests.txt`. Ganache used its JavaScript fallback for the unavailable native µWS binary.

The existing CI expansion wildcard includes the new tests. This does not prove
real USDT wallet behavior, genuine endpoint delivery, current ownership/media,
production pricing, live gameplay, or a main-site release. Those remain the
launch-audit gates. No Sui code or pinned dependency changed in this milestone.
