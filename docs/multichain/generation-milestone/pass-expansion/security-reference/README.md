# Read-only security reference — December 4, 2026

Fresh mainnet reads of the **completed generation-1 pilot** provide a reference
for expansion policy review. They do not approve a policy for the undeployed
expansion, reopen the pilot, or demonstrate worker liveness.

Evidence: [2026-12-04.json](2026-12-04.json). Sui checkpoint 352397982;
BNB block `0x8313851`, hash
`0x2fd5396d557a4730e9e7ed383b2de74c98a9c4234f3e2882f01bc6644c9cf1b7`.
Queries, endpoint URLs, raw responses, decoded BNB values and capture timestamps
are included. BNB reads use the same block and recheck its hash afterward.
Sui observations come from one GraphQL response. These are provider observations,
not independent cryptographic proofs or a guarantee of future availability.

| Setting | Sui → BNB | BNB → Sui |
| --- | --- | --- |
| Source send confirmations | 5 | 20 |
| Destination receive confirmations | 5 | 20 |
| Required verifier addresses per side | 3 | 3 |
| Optional verifiers | 0 | 0 |
| Maximum message size | 10,000 bytes | 10,000 bytes |

Sui application settings explicitly disable all three ULN default flags. Its
send/receive library is the pinned ULN package ending `dbb0`, with no receive
library timeout. The executor is the pinned object ending `1989`. BNB executor
ends `4859`; the seven checked endpoint/library/executor/verifier code hashes
match the pilot's pinned record. Full addresses are in the JSON. Code-hash
matches do not inspect mutable worker ownership, quorum, upgrades, or support.
The directional confirmation numbers agree; this alone does not prove that the
Sui and BNB verifier addresses represent corresponding independent operators.

## Reproduce

From the feature checkout, install the existing locked dependencies for
`contracts/bnb-generation` and `contracts/nftree-generation` if absent. With Node
24 supporting the cloud proxy option:

```sh
node --use-env-proxy contracts/bnb-generation/scripts/security-reference.mjs /tmp/security-reference.json
```

The collector makes only GraphQL queries and allowlisted read-only EVM RPC calls.
It does not invoke the imported transaction-building functions. It has no signer,
wallet connection, simulation, or submission path. HTTP/RPC/GraphQL failures or
missing required Sui app configuration are recorded as unavailable and produce
nonzero exit. Syntax check and a complete live capture passed. An initial run
without the cloud proxy failed to connect; using the proxy resolved it.

## Remaining before a policy can be approved

1. Map each verifier address on both chains to authoritative operator deployment
   records; establish matching operators and operational independence.
2. Verify workers' current remote-chain support and mutable security settings,
   including executor limits and verification thresholds. Stored OApp config and
   nonempty code are insufficient evidence of current delivery capability.
3. Review required-verifier outage handling and confirmation floors, then commit
   a separately reviewed expansion policy for the typed encoder. Do not import
   this pilot snapshot as an approved policy or reuse its registry/route.
4. Resolve capability recovery and upgrade governance before user inventory is
   funded; validate the final expansion deployment and a controlled lifecycle
   separately. Sales, gameplay and BNB-paid continues retain their own gates.

No contracts, production files, databases, wallets, or live settings were changed.
