# First multi-original implementation component — December 3, 2026

Implemented an isolated BNB allocation and artwork component under
`contracts/bnb-generation/expansion/`. Existing deployed generation contracts,
policy, compile artifacts and wallet/publication routes remain unchanged.

Local EVM tests exercise two originals with distinct artwork, metadata decoding,
transfers, unauthorized calls, malformed JSON-media input, reserve/mint duplicates,
competing activation transactions, mint rejection rollback, pause/exit behavior,
wrong return acknowledgements, generation isolation and retirement. The old pass
suite is rerun alongside it. Test output is recorded in `tests.txt`.

This completes a destination-side prototype, not the entire A1/A2 milestone.
The [component limits](../../../../contracts/bnb-generation/expansion/README.md)
are material: there is no expanded Sui custody registry, authenticated adapter,
financial checkout or real-media/wallet display proof. Global uniqueness remains
a Sui-side requirement. A test harness is not a production verifier.

## Architecture reasoning and remaining decision

A fresh mapping per original avoids treating 250 originals as a fungible pool or
sharing one generation counter across them. On-chain JSON keeps provenance and
image-reference association deterministic per token without an editable metadata
endpoint. Media bytes still need durable hosting/content verification. Exact Sui
object/type and metadata admission must be reviewed at the custody boundary.

Next: implement/test the authoritative multi-original Sui admission/custody registry
and define its authenticated metadata/generation commitment to the destination.
Compare one registry with per-original entries against independent vault instances;
ensure global uniqueness is actually enforced, not just asserted by this BNB map.
Then connect an expanded authenticated adapter and payment flow. Do not use the
retired #2720 route or deploy this harness to bypass those dependencies.

## Current Mysten guidance reviewed

Fetched MystenLabs/skills README and read object-model, move-security and
move-unit-testing SKILL.md files; supporting references were
object-model/dynamic-fields-and-collections.md and move-security/access-control.md.
Observed upstream main: `17a4abff01c9c5149662ce5521a711ea815d2ed6`.
Sources: https://github.com/MystenLabs/skills/tree/17a4abff01c9c5149662ce5521a711ea815d2ed6

Relevant constraints: shared access is not authorization, capabilities must bind
their governed object, and large individual inventory should not be assumed to
fit an inline vector. No Move package, SDK version or dependency changed in this
component. A future Move implementation must verify APIs with the actual compiler
and pinned framework; external examples are advisory, per AGENTS.md.

No deployment, wallet transaction, NFT deposit, public sale or gameplay activation
occurred. Existing Sui authentication/payments/games/scores/tournaments stay intact.
