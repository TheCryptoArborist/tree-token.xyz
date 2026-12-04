# Sui destination and governance observations — December 4, 2026

Resolved all four selected worker packages to unique shared worker objects through
on-chain implementation dependencies and embedded package CallCaps. At checkpoint
352418799, all are unpaused, support the selected ULN library, have empty
allow/deny lists and contain BNB destination EID 30102 configurations.

Evidence: [raw queries, discovery and final state](sui-workers-2026-12-04.json).
Discovery spans checkpoints; the final four object reads and destination reads
are in one GraphQL response. This is a provider observation, not a cryptographic
proof or an independent node consensus check.

| Sui verifier | Stored signature quorum | BNB destination gas | Fee multiplier |
| --- | --- | --- | --- |
| Twinstake | 1 of 2 | 77,000 | 12,000 bps |
| LayerZero Labs | 2 of 3 | 77,000 | 12,000 bps |
| Horizen | 2 of 2 | 77,000 | 12,000 bps |

Each verifier's destination floor margin is zero. Executor receive/compose base
gas is 85,000/85,000; multiplier 33,600 bps; raw floor margin
5,000,000,000,000,000,000; raw native cap 1,320,000,000,000,000,000.
These are stored worker parameters, not a quote or proof that expansion execution
fits its gas budget. Price-feed values and fee-library runtime were not audited.

## Governance finding requiring review

All three verifier objects list the same active admin address:
`0x9004e1e4c6dcc42d1b73269db48d510192665677fcad2079a3c7d1e9e971d34e`.
LayerZero Labs additionally lists the address ending `637d83`, also listed by the
executor. Consequently, three operator labels must not be presented as three
fully independent administrative domains. The observed overlap is not itself
proof of compromised signers or an ability to forge messages.

[On-chain DVN implementation excerpts](sui-governance-code.json) show:

- `set_dst_config` authenticates an AdminCap before modifying destination values.
- `set_worker_fee_lib` delegates to the shared worker's capability-checked path
  (the called implementation still needs a complete governance audit).
- Quorum, signer and paused-state updates check AdminCap **and** call
  `assert_all_and_add_to_history`. That function checks expiry, rejects replayed
  payload hashes and calls `multisig::assert_signatures_verified` before recording
  the hash. Shared admin membership alone therefore does not establish permission
  to bypass these signature checks.

The saved excerpts are from the actual deployed dependency, not just upstream
source. Full disassembly hash and module identity are recorded for reproduction.
No claim is made about private-key custody, recovery arrangements, admin-cap
ownership changes, upgrade-cap control or the completeness of the multisig audit.

## Reproduce and validation

```sh
python contracts/nftree-expansion/scripts/sui-worker-reference.py /tmp/sui-workers.json
python contracts/nftree-expansion/scripts/test_sui_worker_reference.py
```

The collector uses public GraphQL queries via curl, no signer or transaction API.
It rejects ambiguous/missing package-cap mappings, incomplete discovery pages,
changed destination-table identities, missing destinations and invalid signer
quorums. Five identity-resolution tests passed, including duplicate/missing
workers, non-package caps and confusing capability object IDs with package IDs.
The complete live read passed. No contract behavior changed.

## Next review gates

- Inspect BNB signer/admin governance and compare its overlap with these Sui
  observations; inspect full shared-worker/multisig authorization and upgrade
  custody before approving independence claims.
- Review the common Sui admin dependency, quorum/outage behavior, fee-library and
  price-feed controls, and executor capacity for the expansion receiver.
- Approve an explicit expansion policy only after those findings are assessed.
  Actual delivery requires a separate controlled lifecycle; stored configuration
  does not prove liveness. Do not weaken quorum automatically or reuse pilot IDs.

Policy approval and liveness remain false. No deployment, configuration, inventory,
production release, game, payment, or database change occurred.
