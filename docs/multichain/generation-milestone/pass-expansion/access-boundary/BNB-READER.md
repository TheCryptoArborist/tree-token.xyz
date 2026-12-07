# Expanded BNB contract reader — December 6, 2026

`contracts/bnb-generation/scripts/expanded-pass-reader.mjs` now supplies the BNB
side of the expanded review boundary from real `eth_call` results. It is an
injected read-only transport, not a configured public endpoint or live game route.
There are no deployment defaults or private-key dependencies.

The server pins pass, adapter, endpoint, controller, original collection package,
collection-type hash, registry, Sui peer and all three runtime code hashes. Pins
must come from a separately reviewed deployment packet, never request JSON.
Every read checks chain 56, code hashes and the actual pass/adapter immutable
bindings, including both EIDs. It uses a single captured block number for code and
contract calls, checking that block's hash again afterward. This detects changed
canonical headers across the read; it is not a finality or cryptographic proof
and cannot defeat a dishonest RPC or every intermediate reorg.

The token ID is independently recomputed as keccak256(ABI(chain 56, pass address,
original ID, u64 generation)) and compared with both the contract's calculation
and supplied token ID. Stored provenance and allocation generation must agree.
Route, media hash and image-URI SHA-256 come from allocation state. Current owner
and pause/phase/request/recipient are read, not inferred from metadata. Burned or
missing tokens fail closed; locked tokens return their actual phase for the
review boundary to deny. There is no legacy state-number translation.

The reader validates observation duration, block age and clock direction, enforces
a timeout and propagates cancellation. A hanging transport cannot produce a late
success. Calls have no cache or fallback; provider-internal caching remains a
provider trust concern. `observedAt` is captured before any reads, never stamped
at the end to make old state appear fresh.

## Local execution evidence

Tests deploy the production sale adapter and pass in Ganache with a synthetic
endpoint/token. They purchase, transfer, request return and deliver acknowledgment,
then observe ownership/lock/burn through actual contract calls. Negative cases
cover incorrect code/deployment identities, token/original/generation substitution,
absent mint, wrong chain, stale headers, reorg, RPC error, timeout and abort.
A composition case uses this reader inside the authenticated expanded review:
review succeeds before transfer (still no gameplay grant) and denies afterward.
Only its Sui callback is synthetic, explicitly not a cross-chain proof.

```sh
node --test contracts/bnb-generation/expansion/reader.test.mjs tests/multichain-expanded-pass-review.test.mjs
```

The existing expansion wildcard includes the new test in CI. No contract behavior
changed, so unrelated Move/EVM contract suites were not rerun for this reader.

All 36 reader/boundary checks passed. [Recorded output](bnb-reader-tests.txt).
Ganache used its JavaScript fallback for the unavailable native µWS binary.

## Still required before production use

- Implement the actual Sui allocation/custody reader and test it against the Move
  object layout. The current Sui composition fixture cannot authorize access.
- Verify the live LayerZero security policy, including mutable endpoint library,
  peer/verifier settings and governance. Runtime code matches and adapter
  immutables alone do not establish those settings are approved. This reader does
  not certify mutable messaging policy, payment token economics or worker liveness.
- Pin final reviewed deployment runtime hashes, select a trusted current provider
  and define finality policy. There is no approved expansion deployment yet.
- Bind exact allocation identity into durable game admission/revalidation and
  revocation. The review output is not a gameplay session or score authorization.

No live chain query, transaction, database change, wallet request or publication
was needed for these tests. Existing Sui access and payment behavior are unchanged.
