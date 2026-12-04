# Isolated multi-original pass component — not deployable

`IndividualPass.sol` is the first BNB-side allocation/metadata component for expanded
inventory. It does not modify or inherit the deployed one-original contract. The
existing compile/publication scripts exclude this directory; CI runs its own test.
`Harness.sol` is deliberately unauthenticated local scaffolding, NEVER a bridge.

```sh
npm ci --ignore-scripts --prefix contracts/bnb-generation --cache /workspace/npm-cache
node --test contracts/bnb-generation/expansion/pass.test.mjs
```

Uses the existing pinned Solidity/OpenZeppelin/ethers/Ganache dependencies. No
lockfile or dependency upgrade. Node 24 Ganache uses its JavaScript fallback when
the optional native uWS binary is unavailable; this is local test infrastructure.

Each original has one admitted immutable route, image URI and media-content hash,
its own generation, lifecycle state and return request. Token IDs bind chain,
contract instance, original and generation. Distinct originals can coexist without
resetting each other's lifecycle. Re-admission cannot replace metadata or route.
The adapter alone confirms reserves, activates and acknowledges returns; the owner
alone requests return, which locks transfers. Acknowledgement burns the exact
locked generation. An exact reserve retry never unlocks, remints or resets state.

ERC-721 tokenURI is on-chain base64 JSON, with bounded JSON-safe IPFS image reference,
original collection/object, generation, content hash, source/destination chain and
canonical Arcade URL. It labels the asset as a game pass. Locked tokens retain
display metadata, burned/nonexistent tokens revert, and wallet image caches convey
no entitlement. Pausing blocks new activation/transfers but leaves return available.

## Deliberate trust limits and missing integrations

This component DOES NOT prove Sui custody, global allocation, transport authenticity,
payment or gameplay access. Controller admission is trusted: the contract cannot
verify artwork bytes, CID validity, ownership, listing conflicts or collection type
from the supplied bytes32 identifiers. The URI character check only prevents unsafe
JSON construction; it is not content validation or a media-hosting decision.

One live allocation per original is enforced only within this contract instance.
An authoritative Sui registry must prevent allocations across contracts/routes/chains.
The fixed adapter must authenticate source messages and bind original, route,
generation and admitted metadata before calling this component. No such expanded
adapter is supplied here. The harness can call anything and is unsafe outside tests.
There is no buy/USDT-transfer function, public-sale configuration, real-media fetch,
Sui deposit, route migration, gaming capability or deployed address.

This design chooses immutable per-original artwork/route within the component;
corrections would require a separately reviewed migration, not a silent setter.
Admin/adapter rotation, emergency invalidation, authenticated wire format, initial
custody admission and final source retirement handshake require the expanded
protocol review before this can become a deployable contract. An adapter error or
compromise remains privileged; these tests do not manufacture bridge trust.
