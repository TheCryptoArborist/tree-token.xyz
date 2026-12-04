# Next source milestone: individual allocation and artwork

Goal: a reviewable specification and implementation for more than one individually
backed BNB pass, with the correct original artwork on every pass. This is source,
contract tests and metadata fixtures only; no live deployment or original movement.

## Inputs and decisions to resolve in implementation review

Use [individual requirements](individual-inventory-requirements.md) and
[artwork requirements](run-lifecycle/artwork.md) as acceptance constraints. Inspect
the current contract/package versions and current Mysten skills before choosing
Sui technical architecture. Preserve pinned dependencies unless review justifies
changes. Product requirements here do not select an upgrade/deployment mechanism.

Compare viable registry/vault and adapter/pass layouts for individual originals:
authoritative uniqueness, destination binding, per-original generations, immutable
identity, governance/upgrade powers, pause granularity, operational cost and safe
recovery. Document the chosen route/version transition without reopening old routes.
Design how metadata commits to the same original/generation as financial allocation;
choose and justify immutable or tightly controlled metadata behavior explicitly.

## Required acceptance cases

- At least two different synthetic original IDs produce independently identifiable
  allocations, token IDs, artwork and provenance; never substitute a serial number
  for canonical object identity. Duplicate serial labels do not alias objects.
- Concurrent admission/allocation of one original cannot create two active claims,
  including attempted allocation on another destination route.
- Unapproved object/type/source, ownership/listing uncertainty and missing or
  ambiguous artwork deny admission readiness. Do not fetch another NFT's image
  merely to keep the UI populated.
- Failed custody or failed destination confirmation cannot produce a playable pass.
  Lost/repeated/stale messages are idempotent or rejected as the lifecycle requires.
- A transfer preserves original/artwork association while access follows the valid
  holder. Redemption locks access before original release; stale activation or
  acknowledgement cannot resurrect an old pass. Future generation is distinct.
- ERC-721 tokenURI produces valid wallet metadata for the exact backing original,
  labeled as a game pass; unknown/burned-token behavior is defined and tested.
  Wallet-cached artwork conveys no continued access or extra IP rights.
- Inventory exhaustion and two buyers competing for one original cannot double
  allocate or leave an unreconciled charge without defined recovery semantics.
- A failure for one original does not silently reuse its backing or corrupt another
  original's lifecycle. Administrative permissions and emergency handling are tested.

Use synthetic originals/media in local tests. Real media/ownership inventory is a
separate read-only validation task before a real batch is proposed. The described
collection size and 250-pass example are not present custody capacity or approval.

Deliver architecture rationale, code, meaningful adversarial contract tests,
metadata examples, exact test results, and an updated release dependency list in
a reviewable PR. Wallet-rendering and on-chain performance claims require later
real evidence; do not claim those from fixtures. Existing deployed contracts and
Sui game/payment behavior stay unchanged.
