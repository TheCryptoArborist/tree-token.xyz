# Both-reader assembly — December 8, 2026

`contracts/bnb-generation/scripts/expanded-review-assembly.mjs` now constructs
both real reader implementations and the authenticated expanded review boundary.
There is no alternate caller-supplied normalized proof path in this factory.
It requires trusted transport/session dependencies and server-selected deployment
and allocation pins, with no live addresses or activation defaults.

Setup rejects inconsistent pass, adapter, registry or collection-hash bindings.
The Sui registry must agree, the BNB Sui peer must be the expansion package, and
the original collection package must be the approved NFTree package. Each reader
then performs its own identity/shape/runtime checks; the review compares actual
returned allocation fields and rechecks session identity. The shared timeout
bounds the entire review, with child-reader cancellation propagated.

## Composition evidence and limits

The new test executes the production sale/pass in Ganache and sends real EVM RPC
results through the BNB reader. GraphQL-shaped Sui fixtures pass through the actual
Sui reader (not a normalized `nftHeld:true` callback). It proves:

- Correctly bound backing yields review-only eligibility.
- Removing the Sui child denies the next review.
- Restoring the fixture permits a new independent review; this is not resurrection
  of a game session, because this assembly stores or issues no game session.
- Revoking the authentication session denies without further chain reads.
- Transferring the real local ERC721 denies the former owner on revalidation.
- Configuration substitutions fail during assembly rather than silently selecting
  different deployment readers.

Sui state remains synthetic, and the EVM endpoint/payment token remain fixtures.
There is no paired EVM/Move execution or mainnet eligibility claim. Reader code
checks do not independently approve mutable LayerZero security or key governance.
No live contract, database, function, route or wallet behavior changed.

```sh
node --test contracts/bnb-generation/expansion/reader.test.mjs tests/multichain-expanded-pass-review.test.mjs tests/multichain-expanded-sui-reader.test.mjs
```

All 59 focused checks passed. Ganache used its JavaScript fallback for the
unavailable native µWS binary.

The existing CI expansion wildcard runs the composition case. Recorded output:
[assembly-tests.txt](assembly-tests.txt).

## Why live session integration is still separate

Inspected `docs/multichain/generation-milestone/run-lifecycle/schema.sql` stores
session hash, wallet, generation and fixed `bnb-shadow-v1` rules. Its coordinator
also expects old pass state 2. It has no exact pass/adapter/registry/original/token
binding. Reusing it for multiple original allocations would discard security
identity. No migration or permissive state-number translation is introduced here.

The next source milestone is an isolated expanded-session persistence and
coordinator proposal, tested in disposable PostgreSQL. Its acceptance contract:

1. Bind each record to authenticated session/wallet, chain, pass, adapter, registry,
   collection, original, route, media/image hashes, generation, token and rules.
   Store a canonical binding digest for comparison, never in place of its fields.
2. Admit only after a fresh assembly review and transactionally revalidate session
   expiry/revocation and proof age after lock acquisition. Use an idempotency key
   scoped to session plus exact allocation so uncertain responses cannot create
   duplicate independent admissions or switch originals.
3. Revalidate before renewal, continue and completion. A failed entitlement check
   terminally closes that record. Revision checks and one consistent lock order
   must prevent an overlapping earlier positive review from renewing it afterward.
   New independent reviews cannot reopen a terminal record.
4. Expiry bounds access when storage is unavailable; no success response or native
   fallback on reader/storage failure. Changed authentication cannot close another
   wallet's record. Never return the stored session hash or raw credentials.
5. Prove transfer, redemption, custody release, expired/revoked authentication,
   concurrent renew/close, stale proofs waiting for locks, lost responses and
   database failures with independent connections and persisted-state assertions.
6. Keep gameplay/scoring writes disabled until actual game-runtime integration,
   score verification and deployment/recovery gates are independently satisfied.

This is a bounded next implementation task, not a claim those session guarantees
already exist. It does not supersede the separate USDT-continues database cutover
or authorize installation in the hosted game database.
