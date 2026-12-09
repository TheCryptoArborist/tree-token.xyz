# Canopy Dash native BNB prizes

This first implementation is for BNB Smart Chain (mainnet 56, testnet 97). The production game currently schedules Sui prizes. Native BNB has 18 decimal places and uses a payable call for funding.

## Prize lifecycle

1. The operator calls `fund(utcDay)` before the UTC day begins, attaching the full native BNB prize. The on-chain round key is the number of days since January 1, 1970 UTC. Each day can be funded once.
2. Once the UTC day ends, the operator reads the authoritative Canopy Dash result and calls `recordWinner(utcDay, suiWinner)`. The contract stores the winning 32-byte Sui address.
3. The winning player approves the receiving wallet with a Sui personal message. The BNB wallet signs the corresponding EIP-712 approval. Both messages identify the round, amount, chain, receiving address and prize contract. The operator runs `prepareRecipientLink` with the trusted deployment and award. It checks the on-chain award, verifies both signatures, and returns unsigned calldata for `linkRecipient`. The contract verifies the BNB signature. Correct selection of the Sui winner and verification of Sui approval rely on the operator.
4. The winner or a gas sponsor calls `claim(utcDay)`. Payment always goes to the linked recipient. A failed payment leaves the claim available for retry. A successful payment consumes the award.

The operator can refund an unopened round or attest that a finished, unawarded round had no winner and refund its original funding wallet. Recording a winner locks the prize against refunds. Operator control can be transferred through two-step ownership.

## Verification

Use the repository's root dependencies and the pinned BNB contract toolchain:

```sh
npm ci --prefix contracts/bnb-one-slot --ignore-scripts
node --test contracts/canopy-dash-bnb/prize.test.mjs
```

To prepare an unsigned **testnet** deployment, pass the intended public BNB operator address:

```sh
node contracts/canopy-dash-bnb/build.mjs "$BNB_OPERATOR_ADDRESS"
```

## Live integration

Before offering a BNB round, connect the scheduler and settlement worker to the verified deployed vault. The scheduler must select exactly one prize for the UTC day and confirm the funded amount before admitting ranked runs. The worker must use the game's existing winner and tie-break rules, persist and reconcile each BNB transaction against the confirmed contract state, and treat an empty round separately. Expose the two signing prompts and the claim button only for the authenticated Sui winner. Source the expected network, vault and round details from server configuration and confirmed award data. The existing BNB Tree Force test-login session has a separate purpose and cannot authorize a prize claim.
