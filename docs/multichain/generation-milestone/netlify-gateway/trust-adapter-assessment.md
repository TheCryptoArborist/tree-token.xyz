# Production trust adapters and recovery-session assessment

Source-only assessment at feature commit `1f9d7af3a1abd0b34080572076f3befaeb196967`.
Remote main was fetched and remains `cf50c6a56d9b1616bb0d0771d5ccfca70f850feb`.
No live deployment, database operation, wallet request or activation was performed.
The existing game and database work; this assessment concerns the new shared
BNB integration, not their existence or general availability.

## Evidence boundaries

The [native package audit](../native-runtime-parity/README.md) reproduced release
`bf4537220bb9a9b096cfaab9598fa2cd13556db9` byte-for-byte against the observed
published function. The [database audit](../native-database-audit/README.md)
verified the native catalog separately. Neither historical observation is a
fresh production authorization. Current source composition and disposable tests
are not a deployed integration. Runtime identity, schema permissions and writer
drain must be checked again against the actual release selected for cutover.

The source paths below are relative to release `bf453722` unless marked feature.
Line references are to that commit, not a moving production checkout.

## Provider inventory

| Input | Existing source/evidence | Remaining adapter or verification |
| --- | --- | --- |
| Native identity | `netlify/preview-lib/treeforce89-source/game/wallet-gateway-service.mjs:9-33` authenticates the wallet, exchanges the intermediate login server-side, then revokes it. `game-session-issuer.mjs:20-43` checks ownership and creates a random run/token with a hashed stored token. | Existing valid sessions can bind through feature `native-sui-session.mjs`. Expired sessions cannot. A separate recovery credential is needed for former holders; do not relax game-session issuance. |
| Fresh NFT ownership | `game/nftree-access.mjs:21-45` uses mainnet Core API pagination for the exact original collection type; returns a boolean and propagates failures. `treeforce89-gateway.mjs:35-39` creates the mainnet gRPC client. | Wrap a fresh server call into `{owned,checkedAt}` for the shared adapter. Do not simply attach a new timestamp to cached ownership. Test timeout, negative result, wrong network, pagination failure and observations older than five seconds. |
| Native checkpoint writer | `treeforce89-paid-continue.mjs:52-78` validates the authenticated client snapshot and persists it with offer metadata under a native-row lock. It explicitly labels this a **client-reported non-reward** checkpoint. | No production `readReviewedCheckpoint` provider is wired into the feature host. BNB context requires an existing eligible checkpoint; local checks seed or inject it. Implement a payment-independent writer/reader with exact session/run/sequence binding before opening checkout. |
| Runtime/database proof | Earlier package and hosted catalog audits; feature `native-continue-host.mjs:18-24` compares supplied proof to independently configured expected identities. | Host does not obtain fresh evidence itself. Implement a fail-closed provider bound to the actual selected database and package; a constant `verified:true` or copying the expected IDs into a result is not verification. |
| Release policy | Feature `continue-restore-authorization.mjs` requires origin, release/source/game hashes, freshness and `native-client-nonreward-v1`; checks policy before and after delivery. | Production reader and approved release record remain unassembled. Preserve non-reward scope: checkpoint validation is not evidence for score, prizes or tournament rewards. |
| Cutover | Feature `native-continue-composition.mjs` and host validate matching identities, short-lived proof, payments paused and old writers drained. | Supply independently observed cross-instance drain evidence. A mode flag alone cannot establish that old in-flight writers finished. |

Feature paths in this table are under `scripts/multichain/`. The direct ownership
reader does not support Kiosk holdings or establish BNB-pass entitlement; preserve
those existing semantics unless a separate access policy is reviewed. Its pinned
SDK is `@mysten/sui` **2.37.0**. Do not substitute examples from a newer SDK into
the working source without version-specific verification.

## Session recovery behavior

The native issuer defaults to two hours (`game-session-issuer.mjs:13`); this is
specific to that native game service, not the lobby's separate session lifetime.
The assembled gateway exposes challenge/enter/logout/restart. Its session service
checks direct NFT ownership before issuing a new game credential.

Feature `native-recovery-context.mjs` removes game-over/checkpoint/ownership
requirements only after a valid native session is authenticated. Thus:

- Valid session, NFT subsequently transferred: recovery identity can resolve;
  a new paid continue still needs fresh entitlement.
- Expired session, NFT still held: native reauthentication can issue a fresh run;
  durable wallet mapping supports payment discovery across runs.
- Expired session, NFT no longer held: existing game login rejects issuance.
  The current recovery context does not solve this case.

The proposed recovery credential must prove the same Sui wallet via a one-time,
origin-bound challenge without creating a game session or claiming NFT access.
Keep it audience-scoped, short-lived, revocable and accepted only by payment
lookup/reconciliation. Test replay, expiry, wrong wallet/origin/audience, logout,
and rejection at offer/record/prepare/activate/game endpoints. Recovery may report
an unresolved payment; it must not manufacture a playable session, refund or
release a reservation. This is a required implementation, not a shipped feature.

## First implementation priority: checkpoint writer/reader

The BNB path reads checkpoint eligibility before payment reservation; it cannot
bootstrap itself from an absent checkpoint. Calling the shared Sui offer merely
to create one would also reserve a Sui payment attempt. Do not use that as a BNB
initialization step or fabricate a checkpoint from browser UUIDs.

Build an isolated, disabled payment-independent checkpoint adapter next:

1. Authenticate and lock the native session, resolve its server-side mapped run,
   validate the native snapshot against the exact native run, and require the
   expected continuation counter, zero lives and non-cleared state.
2. Preserve the explicit authenticated-client/non-reward policy. Persist a stable
   representation/hash bound to account, session, native/mapped run and sequence.
   Return no payment or gameplay authorization. Do not create a Sui offer.
3. Make exact retries idempotent. Reject changed snapshots while a payment or
   delivery is unresolved; coordinate with the shared account reservation and
   native row locks so another tab cannot replace an in-flight checkpoint.
4. Read on the caller's transaction connection. Missing, stale, malformed or
   mismatched records fail closed. Reset/restart/logout/consumption must prevent
   use against another run or sequence.
5. Prove with disposable PostgreSQL that first BNB checkout can obtain context
   without a Sui payment attempt, concurrent mutation cannot replace a reserved
   checkpoint, and no payment, continue counter or gameplay grant changes merely
   by saving it. Preserve native Sui checkout and recovery regressions.

Then implement the fresh ownership wrapper and independent runtime/release/drain
providers, followed by restricted recovery authentication. None of these source
steps authorize hosted migration or activation. Do not prepare a publishable
candidate until the gates in [integration-milestones.md](integration-milestones.md)
are satisfied against the current production inventory.

## Guidance and validation

Fetched current MystenLabs skills README and read `accessing-data/SKILL.md` plus
`accessing-data/grpc.md` and `accessing-data/graphql.md`; upstream main observed
at `a384d9a158c4639f075ad3f6644d925108ddfc78`:
https://github.com/MystenLabs/skills/tree/a384d9a158c4639f075ad3f6644d925108ddfc78/accessing-data
The current guidance supports gRPC/GraphQL reads and cautions about read-after-write
and API-version differences. No SDK migration or wallet code change is included.

Re-ran existing trust-boundary tests on this assessment: **55 passed, 0 failed**.
These exercise host/composition guards and restoration policy; they do not verify
live ownership, production proof providers or recovery credentials not yet built.

```sh
node --test tests/multichain-native-host.test.mjs \
  tests/multichain-native-composition.test.mjs \
  tests/multichain-restore-authorization.test.mjs
```

No application source changed in this assessment. Existing flags remain unchanged.
