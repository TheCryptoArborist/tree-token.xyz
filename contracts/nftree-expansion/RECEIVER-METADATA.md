# Fixed receiver metadata — source only

Registration now supplies the executor's OAppInfoV1 rather than an empty byte
vector. `receiver_metadata.move` constructs the metadata inside the package;
there is no public arbitrary-metadata setter or browser-selected target.

The fixed MoveCall is:

```
<original expansion package>::transport::receive<original collection::NFT>(
  Bridge object, Registry object, OApp object, incoming Call ID
)
```

Package identity comes from the Bridge type's original package. Object IDs come
from the authenticated Bridge. The incoming ID comes from the pinned
`ptb_builder_helper::lz_receive_call_id()`, not a user-provided ID. The full
original collection type is fixed. Arguments retain their order and variants:
three Objects followed by ID. The call is not a builder call, has no result IDs,
and the outer metadata has no next-nonce or extra-info instructions.

The local structs mirror the protocol BCS layout, including enum order. Both
version prefixes are big-endian `0001`; the remaining fields use BCS. The pinned
OAppInfoV1 encoder serializes the outer envelope. No vendor source/dependency or
existing deployed package changes. Original package targeting means a later
upgrade needs explicit receiver-metadata strategy review; no automatic upgrade
redirect is introduced.

## Evidence

- Registration tests compare the metadata actually stored by the real pinned
  EndpointV2 against the Bridge-derived bytes, while retaining duplicate/mismatch
  rejection and paused/empty setup checks.
- An independent SDK BCS fixture checks every byte, including the pinned
  type-derived incoming Call ID. Identity mutation tests check each bound package
  and object changes the output. CI verifies generated-fixture drift.
- Existing authenticated transport tests validate incoming Call capability and
  peer checks before custody mutation. This metadata does not bypass those checks.

```sh
node contracts/nftree-expansion/scripts/receiver-metadata-fixture.mjs --check
SUI_CONFIG_DIR=/tmp/generation-build-config MOVE_HOME=/tmp/generation-move-cache /tmp/sui-compiler/sui move test --path contracts/nftree-expansion --build-env mainnet
SUI_CONFIG_DIR=/tmp/generation-build-config MOVE_HOME=/tmp/generation-move-cache /tmp/sui-compiler/sui move build --path contracts/nftree-expansion --build-env mainnet
```

Use the pinned compiler/setup documented in the expansion README. Current Mysten
README, Move security/access-control and unit-testing guidance were refreshed/read;
API choices were checked against the actual vendored LayerZero package.

Passed all 94 expansion Move tests and the non-test build. Fixture drift check
also passed. Recorded test output: `docs/multichain/generation-milestone/pass-expansion/receiver-metadata-tests.txt`.

## Remaining acceptance

This closes the empty-registration metadata source gap. It does not prove an
external executor will resolve/execute the generic call on a newly deployed
route. Composed lifecycle delivery/failure recovery, actual gas/fee review,
security and key governance, deployment packets and controlled real delivery
remain required. No live metadata, route, custody, purchase or gameplay changed.
