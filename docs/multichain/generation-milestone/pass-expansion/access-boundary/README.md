# Expanded-pass authenticated review boundary — December 6, 2026

Source: `scripts/multichain/expanded-pass-review.mjs`. This adds a separate
review boundary for individual allocations; it does **not** connect the live game
or issue a game session, legacy review ticket, payment or score record.

The old single-generation coordinator expects BNB state 2 and a global approved
generation. Expanded IndividualPass uses Active=3 and binds an individual original,
token and generation. Reinterpreting its state number or dropping original/token
identity to fit the old coordinator would be incorrect. Both old coordinators and
the native Sui path remain unchanged.

## Boundary contract

`createExpandedPassReview` takes a server-selected immutable binding, trusted
`readSession`, `readBnb`, `readSui`, and clock dependencies. There are no default
RPC providers, live deployment IDs, activation flags or persistence callbacks.
The caller submits only the existing BNB session token and canonical origin;
it cannot submit ownership snapshots or select a different binding.

The binding pins pass/adapter addresses, registry, collection hash, original ID,
route, media/image hashes, generation and token ID. Each normalized snapshot must
match all fields. Session scope/origin/chain, revocation and expiry are checked
before and after assessment. Wallet identity is derived from that session.

Reads are BNB → Sui → BNB, fresh on every request. Both BNB reads must have Active
phase, the authenticated owner, unpaused transfer state and zero return request
and recipient. Block height cannot regress, and equal heights require equal block
hashes. Sui requires held/announced custody in phase 1, no acknowledgment/return,
matching generation, unpaused registry, destination 30102 and the exact adapter
as canonical bytes32 peer. Token IDs remain decimal strings; generations are
positive u64 strings, avoiding number precision loss.

Reader observation times cannot predate this assessment; observations and chain
head times are at most five seconds old and never future-dated. A bounded timeout
(default 4.5 seconds, maximum five) covers session and chain readers. Timeout or
completion aborts the supplied signal; even an uncooperative reader cannot yield
a later successful result. Identity changes, source failures and malformed data
return a generic denial without chain details or credentials.

Positive output is scope `expanded-pass-review:v1`, `reviewOnly:true`,
`gameplayAuthorized:false`, and the exact frozen binding plus authenticated
wallet. `checkedAt` is the assessment start, not a renewed timestamp. This output
must **not** be adapted to the legacy state-2 proof format.

## Trust and unfinished integration

Normalized fields are a contract for trusted backend readers, not cryptographic
proof. Production readers still must independently verify actual endpoint/code/
security bindings, ERC721 token provenance and computed token ID, original type,
dynamic custody ownership, and coherent same-block/checkpoint state. A supplied
`nftHeld:true` or a new timestamp is insufficient without that provider wiring.
No test here demonstrates current mainnet eligibility or RPC health.

The two BNB observations cannot establish an atomic cross-chain snapshot or rule
out every intermediate transition. A game host must recheck at admission, renew,
continue and completion, and terminally revoke access on failure with durable
session/run semantics. That expanded-binding host/storage integration remains
open; this module is not a default route or live-game authorization provider.

## Validation

85 focused and legacy authorization/lifecycle tests passed. The new cases cover
all non-active BNB phases (including legacy state 2), every binding substitution,
source release/pause/missing custody/return state, wrong destination/peer, ownership
change, reorg/height regression, session revocation/change/expiry, stale/future
reads, RPC failure, uncooperative timeout and wrong origin. Fixtures provide trusted
synthetic snapshots; legacy regression tests retain their existing scope.

```sh
node --test tests/multichain-expanded-pass-review.test.mjs tests/multichain-bnb-run-authorization.test.mjs tests/multichain-bnb-run-lifecycle.test.mjs
```

CI watches both new files and runs the focused suite. Results: [tests.txt](tests.txt).
No production build, live contract, database, wallet integration or game changed.
Next: implement and test the actual expanded chain readers against deployed-contract
semantics, then bind the new identity tuple into the game host and durable storage.
