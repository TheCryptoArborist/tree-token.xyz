# Current initialization status

The [bootstrap module](BOOTSTRAP.md) now creates the paused, empty singleton and
wraps OApp administration in a one-time registration/BNB-binding capability.
Earlier notes below describing the missing initializer are historical. Production
security configuration, governance, composed testing and deployment review remain
required. No deployment or activation has occurred.

# Multi-original custody kernel (undeployed)

This isolated package is a source/test milestone, **not deployable bridge wiring**.
It has no initializer, public constructor or admin withdrawal. The new
transport module exposes authenticated receive and atomic deposit/send functions,
but no production Bridge can be created until reviewed initialization exists. Only package modules can create the registry or directly mutate its lifecycle. Do not publish or deposit.
The previously deployed `nftree-generation` package is unchanged.

## Invariants implemented

- One table keyed by exact original ID admits an identity once, across all
  destination IDs/routes in that registry. Admission survives retirement.
- The registry fixes the original Move type. Owned NFTs enter by value and remain
  discoverable dynamic object children. Names/serials cannot substitute identity.
- Route, destination, peer, 32-byte media commitment and image-URI commitment are immutable per original.
  Admission is capability-controlled; a capability from another registry fails.
  Media commitments are supplied by the administrator, not verified against art.
- Each original has its own checked generation counter. Funding is allowed only
  before first use or after authenticated destination burn completion.
- Return requires matching identity/route/destination/peer/generation and nonzero
  request/recipient. Identical retries are harmless; conflicting retries abort.
- Release transfers only that original, but keeps its allocation reserved.
  Acknowledgement alone cannot retire it. Completion must match the stored return.
- Pause blocks funding/reserve announcements, while recovery can finish.

`phase`: 0 admitted, 1 held, 2 released but awaiting burn completion, 3 retired.
The destination must lock its pass before sending return, burn on acknowledgment,
and send completion only after burn. Local state-machine tests do not establish
that a transport peer actually did this.

## Required before use

Implement a singleton initializer for the approved collection and authenticated
transport module. Pin that registry identity on every destination: creating
independent registries would defeat global admission uniqueness. Package-only
visibility is a code boundary, **not LayerZero authentication**. Review upgrades
and capability custody/rotation before publication.

Connect atomic deposit/reserve send and authenticated return/ack/burn/completion,
including a versioned commitment binding original type, ID, registry, destination,
route, generation and metadata to the BNB component. The current original's
wire format must not be reused silently. Verify content hashes/CIDs and artwork
wallet rendering. Test the complete cross-chain composition, competing requests,
failed sends, delivery retries and payment behavior. Nothing here authorizes a
new deposit, sale or gameplay activation, or reuse of the retired #2720 route.

## Reproduce

Use checksum-pinned Sui 1.83.1 from the existing verification workflow. Create the
keyless configuration and use writable caches:

```sh
python contracts/nftree-generation/scripts/build-config.py /tmp/generation-build-config
SUI_CONFIG_DIR=/tmp/generation-build-config MOVE_HOME=/tmp/generation-move-cache \
  /tmp/sui-compiler/sui move test --path contracts/nftree-expansion --build-env mainnet
```

The same workflow tests the old deployed package separately. No existing SDK,
wallet integration, production runtime or publication artifact is changed.

## v4 custody integration

Admission now requires nonzero artwork and exact image-URI SHA-256 commitments.
`outbound` derives reserve/ack bytes solely from custody state, including the
registry ID and SHA-256 of its canonical original Move type. Package-only
`receive_message` checks the entire v4 domain and the transport-supplied source
and sender before release/completion. These arguments must come from a future
endpoint-authenticated wrapper; no public raw-byte entry point is exposed.

The endpoint wrapper, GUID conflict handling, singleton initialization and atomic
Sui sends are still required. Tests invoke the package boundary directly, and do
not establish network authentication or real delivery. The existing deployment
is not upgraded by this change. Nonzero hashes do not prove artwork correctness.

## Endpoint integration

The [transport module](TRANSPORT.md) now implements authenticated Call reception,
GUID conflict protection and atomic deposit/send with checked receipt completion.
It supersedes the earlier unconnected-wrapper status above. Singleton creation
and deployment configuration remain unavailable; no package was deployed.
