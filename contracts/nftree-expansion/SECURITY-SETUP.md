Update: [fixed receiver metadata](RECEIVER-METADATA.md) now populates registration on-chain. The historical metadata-builder gap below is closed at source level; external executor acceptance remains open.

# Pre-inventory security setup and capability handoff (undeployed)

The setup order is now register → configure → bind. `configure` requires the
matching SetupCap/Bridge/Registry/OApp, Sui endpoint EID 30378, paused custody and
zero admitted originals. It selects one explicitly registered ULN302 library for
both send and receive at BNB EID 30102 (no receive grace period), then issues three
non-droppable library configuration calls: executor type 1, send ULN type 2 and
receive ULN type 3. All three must be consumed by the target library in the same
transaction. There is no public bypass or repeat-configuration method.

Each serialized config is nonempty and at most 4096 bytes. The library is
responsible for validating its own encoding; **these checks do not establish a
safe verifier quorum or confirmation threshold**. Before deployment, prepare and
review the exact registered library/package, executor, message-size bound,
required/optional DVNs and confirmations against the destination configuration.
Do not blindly reuse historical trial settings. Tests use a synthetic library,
not ULN302's implementation, to verify call routing/consumption and wrapper guards.

The stored/emitted digest is SHA-256 of concatenated BCS encodings of library
address, executor bytes, send ULN bytes and receive ULN bytes. BCS length prefixes
make the vector boundaries unambiguous. It is an audit commitment to inputs,
not a live readiness attestation. Configuration leaves custody paused and empty.
Binding is rejected until configuration is complete. Defaults must exist at the
endpoint, as required by the pinned library manager, but this app selects explicit
libraries rather than relying on defaults for its route.

## Capability policy

- SetupCap may be voluntarily transferred to a nonzero recipient only while the
  linked registry is paused and has no admitted originals. Its embedded OApp
  admin, binding flags and config digest move together; no duplicate is minted.
- This is a setup handoff, not lost-key recovery, and does not transfer custody
  AdminCap or UpgradeCap. No handoff transaction occurred in this milestone.
- There is deliberately no guardian address, force-transfer, privileged NFT
  withdrawal, peer-reset or administrator-recreation backdoor.
- If the setup key is lost before funding, keep launch stopped. A newly reviewed
  deployment may be necessary. Never silently substitute its registry/route.
- If any operational key is lost or compromised after funding, this source does
  not provide a recovery mechanism. Recovery/rotation and UpgradeCap governance
  must be resolved before approving custody of user inventory. A guardian or
  multisig policy requires an explicitly selected owner and reviewed powers.
- Upgrades can change all these rules. Do not describe the current design as
  immutable or trustless while an upgrade capability exists.

## Validation and next work

The 92-test expansion suite checks explicit library selection, config type/bytes
routing, replacement prevention, configure-before-bind, paused/empty prerequisites,
empty payload rejection and ownership handoff preserving state. Existing custody,
wire and transport tests remain included. Non-test build passes with the pinned
compiler/dependencies. See the repository handoff for recorded output.

Next: typed configuration encoding/preflight and composition against the actual
pinned ULN configuration semantics, capability governance decisions, and composed
cross-chain recovery tests. Executor receive metadata registration for the generic
custody call also needs a reviewed builder. No deployment, deposit or activation.
