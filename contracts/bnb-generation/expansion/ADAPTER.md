Purchase extension: [PurchasableIndividualAdapter](PURCHASE.md) now supplies the source-only sale path. The base adapter described below remains transport-only. Later Sui transport/bootstrap milestones supersede the historical Sui missing-work list; see the launch audit.

# Expanded BNB receive boundary — undeployed

`IndividualAdapter.sol` connects the v4 codec to `IndividualPass` reserve and
acknowledgment transitions. It implements LayerZero's receiver interface against
the pinned project dependencies. It is not a complete bridge or public sale.

The constructor fixes the endpoint, EIDs, destination chain, Sui OApp peer,
authoritative registry, original collection package and canonical collection-type
hash. Endpoint code and EID are checked. Deployment must additionally verify the
actual approved endpoint address/code and security configuration: the constructor
cannot establish that arbitrary supplied endpoint code is trustworthy.

Binding is one-time and binder-only; the pass must have this adapter, the same
controller and the approved original collection package. The collection package
remains wallet metadata provenance; the separate type hash authenticates v4's
canonical collection type commitment. No existing metadata field is reinterpreted.

Receive requires the exact endpoint caller, source EID/OApp peer, nonzero nonce
and GUID, no native value, a bound pass and the expected destination chain. It
checks all seven v4 identity/metadata words against immutable adapter/admitted
pass state, including SHA-256 of the exact image URI. Only reserve and
acknowledgment kinds are accepted. Recording a GUID occurs after the pass accepts
the transition; failures roll back both. GUID reuse with different bytes fails.
Identical GUID retries still validate lifecycle and cannot bypass generation
checks after redeposit. No ordering requirement is imposed beyond the lifecycle.

`outboundPayload` derives return/completion bytes from the locked/retired pass,
including the stored request and recipient. It cannot create a payload for an
unapproved phase. `send` quotes the endpoint and requires the exact nonzero native fee, rejects
LZ-token fees, validates the receipt and refunds through the endpoint to the
fee sponsor. Retries derive identical payloads from state. Fixed receive options
request 30 million Sui gas units with no native value; live gas/configuration
review remains required. There is **no payment collection or activation entry
point** in the production adapter. Existing `IndividualPass` can only be
activated by its adapter, so this component cannot sell/mint a pass yet.

## Validation

Seven adapter scenarios cover endpoint/source/value validation, every identity and
artwork substitution, fixed binding, GUID collision and rollback, locked/burned
pass retries, stale messages, two-original isolation and invalid deployment
configuration. `AdapterHarness.sol` is explicitly test-only: it simulates an
endpoint and exposes unrestricted activation to exercise redemption. Never deploy
it. Tests check the receiver boundary; they do not prove a real LayerZero network
configuration or Sui custody execution.

Run `node --test contracts/bnb-generation/expansion/*.test.mjs
contracts/bnb-generation/test/pass.test.mjs` from the repository root. CI already
runs the expansion wildcard. Compiler/dependency locks are unchanged. See
`docs/multichain/generation-milestone/pass-expansion/adapter-tests.txt` for results.

## Still required

- Sui singleton initialization, image-URI commitment and authenticated v4 receive
  integration, including full-domain validation before custody mutation.
- Atomic Sui deposit/reserve send and acknowledgment fee handling;
  failed send/delivery recovery tests spanning both sides.
- Reviewed purchase/activation and payment authorization. Do not add an admin mint
  shortcut or deploy the activation fixture.
- Real endpoint/peer/security configuration review, media admission verification,
  cross-chain lifecycle tests and a controlled reviewed deployment.

No old trial route or deployed contract is modified, and no live transaction is
part of this source milestone.
