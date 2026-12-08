# Expanded Sui custody reader

`scripts/multichain/expanded-sui-reader.mjs` supplies normalized Sui observations
to the expanded review boundary using a single GraphQL query. It has no endpoint,
deployment, transaction or activation defaults. The server supplies a reviewed
package, registry and originals-table ID and a trusted GraphQL transport.

The query reads the exact Registry object, its Allocation table entry keyed by
BCS `0x2::object::ID`, and the Registry's dynamic-object-field child under the same
original ID. It verifies chain identifier, shared Registry ownership, exact Move
types, registry/table linkage, canonical original-collection bytes and actual NFT
identity/type/contents. Missing custody fails even if allocation says Held. The
reader does not accept a caller's `nftHeld` flag or use an NFT's serial number as
identity. Collection/media hashes come from stored bytes; all lifecycle fields
come from the allocation, including destination EID and peer.

Pass/adapter/token ID are correlation fields carried from the server binding:
Sui does not store the ERC721 token ID. They are independently verified on the BNB
side and compared by the review boundary. Their presence in Sui output is not a
claim that Sui independently proved those values. Released/missing child state
throws; paused or pending-return fields are preserved for boundary denial.

Freshness checks cover checkpoint time, total duration and clock reversal; timeout
and cancellation prevent late success even from an uncooperative transport.
All object reads share one GraphQL response. This relies on provider consistency,
not a cryptographic proof or atomic cross-chain snapshot. No cache/fallback exists.

## Verification

54 Sui-reader and review-boundary tests passed. Fixtures follow the inspected
`custody.move` layout and explicit GraphQL JSON/base64 shapes. Negative coverage
includes wrong chain, package/type, registry/table, NFT identity, absent child,
released custody, malformed generation/media/flags, partial errors, stale/future
checkpoints, failure, timeout and cancellation. These are response-fixture tests,
not a deployed Move-state integration test.

The exact generated query was also sent read-only to mainnet GraphQL using
synthetic IDs. It passed schema validation and returned null custody, as expected.
[Query and response](sui-reader-schema.json) establish query syntax only, not
expansion deployment, fresh backing or eligibility. [Test output](sui-reader-tests.txt).
Current Mysten README, accessing-data skill and GraphQL reference were read;
no SDK dependency or historical Sui JSON-RPC path was introduced.

```sh
node --test tests/multichain-expanded-sui-reader.test.mjs tests/multichain-expanded-pass-review.test.mjs
```

CI watches both files and runs this suite. The implementation leaves native Sui
access, old generation readers, wallets, games and production configuration intact.

## Remaining before live admission

Verify the reader against actual expansion Move objects in a controlled deployment
or local network, including deposit/release dynamic-child JSON. Pin reviewed
package/upgrade/security policy, Bridge/OApp relations and actual deployment IDs;
this reader does not independently approve those operational controls. Select a
trusted fresh provider and integrate both chain readers with exact-allocation
session persistence, revalidation and revocation. Positive source observations
remain review-only and cannot authorize gameplay or scores.
