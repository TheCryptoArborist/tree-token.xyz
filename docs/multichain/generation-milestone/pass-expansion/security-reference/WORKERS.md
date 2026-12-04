# Candidate worker identity and destination evidence — December 4, 2026

The selected pilot addresses map to the same three operator IDs on Sui and BNB
in freshly retrieved LayerZero deployment metadata. All six records are v2 and
none is marked deprecated. Both chains are listed ACTIVE. Eight selected
endpoint/library/executor deployment identities match the metadata.

| Operator label | Metadata ID | Sui address suffix | BNB address suffix |
| --- | --- | --- | --- |
| Horizen | horizen-labs | 6fbf91 | 98bef2 |
| Twinstake | nethermind | 6dfebb | 601a73 |
| LayerZero Labs | layerzero-labs | aae685 | 0615f0 |

Full addresses, metadata chain extracts, source URL, full-response SHA-256,
query, raw BNB returns and timestamps: [workers-2026-12-04.json](workers-2026-12-04.json).
Metadata identifies operators; it does **not** independently establish corporate,
signer, infrastructure, or key-custody independence.

## Observations

At BNB block `0x8314db9`, each selected verifier's `dstConfig(30378)` returns:
`gas=77000`, `multiplierBps=12000`, `floorMarginUSD=0`.
The selected executor returns `lzReceiveBaseGas=3500`, `multiplierBps=12000`,
`floorMarginUSD=50000000000000000000`, `nativeCap=1000000000`,
`lzComposeBaseGas=4700`. These are raw protocol units, not user fee quotes.
A nonzero destination configuration is evidence of stored destination settings,
not proof of online operation or sufficient capacity for the expansion receiver.

Return layouts were inspected in LayerZero-v2 commit
`9c741e7f9790639537b1710a203bcdfd73b0b9ac`:

- `packages/layerzero-v2/evm/messagelib/contracts/uln/interfaces/IDVN.sol`
- `packages/layerzero-v2/evm/messagelib/contracts/interfaces/IExecutor.sol`

At Sui checkpoint 352408405, the three verifier identities are packages containing
`dvn_layerzero`; the executor package contains `executor_layerzero`. They are
package identities, not shared worker-state object IDs. `asMoveObject=null`
therefore must not be interpreted as a missing or disabled worker. This capture
checks package presence only; remote destination tables remain unchecked.

## Reproduce and validation

With the same locked dependencies as the preceding capture:

```sh
node --use-env-proxy contracts/bnb-generation/scripts/worker-reference.mjs /tmp/workers.json
```

Syntax check and a repeat live read passed. The collector rejects missing,
deprecated or duplicate operator IDs and unequal cross-chain operator sets.
It returns nonzero for missing package observations, unavailable BNB destination
reads or deployment-identity mismatches. It never produces an approved policy,
constructs a transaction or submits a message. Source/read-only tooling only;
no contract changes requiring contract-test reruns were made.

## Remaining gates

1. Resolve the Sui worker shared-state objects and inspect their BNB destination
   settings, fee-library links, access restrictions and mutable configuration.
2. Inspect both chains' worker signer/admin thresholds and governance. Operator
   names and matching code alone cannot establish operational independence.
3. Review all-three-required outage handling, executor capacity and confirmation
   floors before approving the expansion policy. No automatic quorum weakening.
4. Validate the new route with fresh deployment-specific review and a controlled
   lifecycle before inventory sales or gameplay activation. Existing pilot
   delivery receipts do not validate the undeployed expansion.

Policy approval and liveness remain false in the evidence. No live changes.
