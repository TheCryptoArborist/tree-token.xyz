# Expanded message format v4 (undeployed)

The expansion needs a new message domain: v3 cannot bind the registry, collection
and individual artwork. `nftree-expansion::wire` and `ExpansionWire.sol` implement
this same strict fixed-width format. The old package, adapter and v3 routes are
unchanged. This codec does not authenticate messages or activate any pass.

All integers use unsigned big-endian encoding; words are exactly 32 bytes.
Messages are exactly 306 bytes, with no trailing data. Offset ranges below are
start-inclusive/end-exclusive.

| Offset | Field | Meaning |
| --- | --- | --- |
| 0–1 | version, u8 | 4 only |
| 1–2 | kind, u8 | 1 reserve, 2 return, 3 acknowledgment, 4 burn completion |
| 2–6 | sui_eid, u32 | Sui LayerZero EID, regardless of message direction |
| 6–10 | destination_eid, u32 | Foreign LayerZero EID, regardless of direction |
| 10–42 | registry | Authoritative Sui registry object ID |
| 42–74 | collection | SHA-256 of canonical original Move type UTF-8 |
| 74–106 | original | Exact original NFT object ID |
| 106–138 | route | Admitted route identifier |
| 138–170 | peer | Destination adapter identifier; EVM address left-padded to 32 bytes |
| 170–202 | media_hash | SHA-256 of the original artwork bytes |
| 202–234 | image_hash | SHA-256 of the exact admitted image URI UTF-8 |
| 234–242 | generation, u64 | Nonzero allocation generation |
| 242–274 | request | Zero for reserve; nonzero immutable return request otherwise |
| 274–306 | recipient | Zero for reserve; nonzero Sui return address otherwise |

Canonical collection type means `type_name::with_original_ids<T>()`'s full
lowercase address/module/type string, without a `0x` prefix. Initial NFTree type
has no type arguments. The golden vectors record the exact input string. Image
URI hashing performs no normalization: even different encodings of equivalent
URLs have distinct commitments. Neither a syntactically valid URI nor its hash
proves media availability, correctness or rights.

Both EIDs must be nonzero and distinct; all seven identity/metadata words must
be nonzero. Generation zero, unknown kinds, old versions, missing/extra bytes,
reserve return-data and zero return-data for kinds 2–4 are rejected on encoding
and decoding. Maximum u64 generation is representable; existing checked custody
increment still prevents wrapping. The codec intentionally accepts many nonzero
identities: the authenticated receiver must compare the full expected domain.

## Required receiver and send integration

Do not treat a decoded message as authority. Before any mutation, require the
configured endpoint, authenticated source EID/peer, nonzero GUID/nonce and zero
unexpected native value. Verify direction (1/3 Sui to foreign; 2/4 foreign to Sui),
then match every identity and metadata field to immutable admitted state. Bind
GUID reuse to identical full payload bytes, and still revalidate lifecycle on
retries. Do not short-circuit stale generations just because a GUID was seen.

The current custody kernel stores media_hash but not image_hash; the pass stores
an image URI and a collection identifier. They are deliberately not connected
to this codec yet. Integration must add the URI commitment on Sui and clarify
collection package identity versus type commitment in the pass metadata, rather
than silently reinterpreting the existing `collection` value. It must also
provide the singleton initializer, immutable registry/peer pinning and secure
package-internal message consumers. No public bypass or test harness may become
a production authentication mechanism.

Deposit and reserve send must be atomic. Return requires a locked pass; Sui
release leaves the allocation reserved; acknowledgment burns the pass; only
matching authenticated completion retires the Sui allocation. Failed send and
receive transactions must roll back their local state. Message format parity
alone does not prove this end-to-end protocol.

## Verification and reproduction

`contracts/nftree-expansion/scripts/wire-fixtures.mjs` independently constructs
12 golden messages: all four kinds at generation 1, a mixed-byte generation,
and maximum u64. Both actual contract languages decode the same JSON/literal
fixtures and encode the same expected bytes. Another 25 fixtures cover malformed
messages. EVM tests additionally reject invalid encoder input. Move tests compare
the entire decoded struct, not only re-encoded bytes. The generation script's
`--check` detects stale generated fixtures in CI.

```sh
node contracts/nftree-expansion/scripts/wire-fixtures.mjs --check
node --test contracts/bnb-generation/expansion/*.test.mjs contracts/bnb-generation/test/pass.test.mjs
SUI_CONFIG_DIR=/tmp/generation-build-config MOVE_HOME=/tmp/generation-move-cache \
  /tmp/sui-compiler/sui move test --path contracts/nftree-expansion --build-env mainnet
```

Use the existing checksum-pinned Sui 1.83.1 compiler and locked Solidity
0.8.30 dependencies. Refreshed MystenLabs/skills README before this work; upstream
remained `17a4abff01c9c5149662ce5521a711ea815d2ed6`. Applied the already-read Move
security, object-model and unit-testing guidance and access-control reference.
Next: authenticated receiver integration and full custody/pass composition tests.
No deployment, deposit, sale, wallet change or gameplay activation is included.
