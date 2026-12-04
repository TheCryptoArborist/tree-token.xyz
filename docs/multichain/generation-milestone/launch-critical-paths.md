Current sequencing: [December 4 launch audit](launch-audit-2026-12-04.md). It supersedes the earlier immediate-priority notes below; source custody/transport has advanced, while public purchase and live integration remain open.

Latest implementation: [first destination allocation/artwork component](pass-expansion/README.md). This is a prototype; A1/A2 remain incomplete end to end.

# TREE Arcade launch critical paths — December 3, 2026

This is the current product-level work plan. It supersedes historical “next step”
notes for sequencing, not their evidence or approval limits. Both NFT-backed BNB
passes and 1 USDT BNB continues remain requested scope. Separating their engineering
paths does not make continues optional or authorize launching one without review.
No percentage-complete or launch-date claim is justified by the present evidence.

## What “multi-chain” means here

Original NFTrees remain on Sui. A BNB pass represents the individually identified
original held in custody, with its artwork and provenance. It does not move the
original collection to BNB or make every chain supported automatically. One active
allocation per original must hold across all supported destination chains.
BNB is the first destination under development; other chains require their own
reviewed integrations. Retired generation 1 and old trial routes stay retired.

The #2720 custody/purchase/redemption cycle demonstrated a single-original protocol.
It did not establish public inventory, wallet artwork support, public purchase
admission, or production BNB gameplay. Existing Sui games remain operational.

## Track A — public, individually backed BNB passes

| Work item | Existing evidence | Remaining deliverable / acceptance |
| --- | --- | --- |
| A1: per-original admission and allocation | [Inventory requirements](individual-inventory-requirements.md); current Move registry has one backing ID/slot | Reviewed expansion specification and contracts; exact identity per original; concurrent admissions and cross-route duplicate allocation denied; stale-generation and redemption invariants preserved |
| A2: individual artwork | [Artwork gap](run-lifecycle/artwork.md); deployed TreeSuitePass has no tokenURI/baseURI implementation | Versioned metadata contract, durable verified original media/provenance, per-token association; transfer preserves association; burn removes entitlement despite cached media; actual wallet/Arcade rendering checks |
| A3: public purchase and fresh route | TreeSuitePass restricts purchase to initialBuyer; existing controlled route is retired | Reviewed replacement route/contracts and public purchase policy, inventory exhaustion/race/payment-failure tests, fee and admin bindings; no reuse of retired trial |
| A4: production pass-backed gameplay | Read-only sign-in/backing review and [shadow lifecycle](run-lifecycle/README.md) | Fresh entitlement admission/revocation through actual game runtime; transfer, expiry and redemption invalidate access; preserve native Sui authentication, scoring and tournaments; define supported launch games explicitly |
| A5: selected inventory and controlled launch | Collection described as 5,000 individually illustrated originals; no expansion batch selected | Reconcile existing inventory gap, select exact originals and sources, refresh ownership/listing/media before deposit, obtain reviewed deposits/route configuration, then real-wallet limited purchase/play/redemption evidence |

A1 and A2 are the immediate source-development priority. Begin with the
[expansion acceptance specification](pass-expansion-next-milestone.md) before
choosing contract architecture. A3 depends on those choices; A4 can be inspected
independently. A5 follows reviewed contracts and operational readiness.

250 simultaneous backed passes require 250 distinct admitted originals, not a
fungible reserve balance. This remains an example, not an approved batch. Dev-wallet
inventory and random-mint pool inventory are distinct; automatic Tradeport pool
claiming is not implemented or implicitly included in initial expansion.

## Track B — existing Sui holders pay 1 USDT on BNB to continue

| Work item | Existing evidence | Remaining deliverable / acceptance |
| --- | --- | --- |
| B1: production proof providers | Fresh ownership, authenticated checkpoint and host adapters tested locally | Independently sourced current runtime/database/release evidence and production verifier wiring; failed/stale evidence denies admission |
| B2: payment and recovery integration | Local wallet-link, reservation, import, completion and browser-journal tests | Reviewed exact token/treasury/amount/payer/finality integration with real wallets; resolve unimported/ambiguous/historical payments; authenticated recovery after session expiry or loss of NFT eligibility |
| B3: durable storage and safe switch | [Migration packet](migration-review/README.md), PG18 backup/restore rehearsal, [pause-only fence](writer-fence/README.md) | Verified hosted backup/recovery, chosen supported migration mechanism for native branch, complete writer inventory and authorized shared-writer handoff, reconciliation across cutover; no owner-trigger security claims |
| B4: controlled live review | Disabled preserved candidates and local browser/game tests | Rebase onto current native game, preserve full current site/functions/configuration, test MetaMask/Ledger and Slush on canonical /play routes, verify one payment restores once and regress Sui payments/games/scores/tournaments |

A Sui holder needs no custody deposit or new pass for BNB continues. The existing
NFT grants access; the USDT payment buys one continue. Conversely, successful BNB
continue tests do not prove expanded pass inventory or artwork readiness.

## Shared release obligations and actual dependency limits

Every published change must preserve current production and concurrent TREE FORCE
work, with fresh inventory/lock checks. All financial changes require verified
receipts, safe recovery and reviewed activation. No old root build is deployable.
Wallet signing pages remain under tree-token.xyz/play (www optional).

The current Netlify backup clarification blocks the hosted shared-payment migration
path B3. It does **not** prevent A1/A2 contract and metadata source work, and we have
not established that the same database migration is a prerequisite for every possible
pass-admission design. Identify actual storage dependencies during A4 rather than
assuming them. Any new pass-admission datastore needs its own operational readiness.

The [support request](migration-review/netlify-backup-support-request.md) remains
unsent. The verified public native branch ID matches no source ID among 24 observed
snapshots; that is unresolved coverage, not proof no backup exists. Provider response
or documented evidence is required to resolve this external dependency.

## Sequence and reporting

1. Implement the A1/A2 source milestone against the acceptance specification;
   inspect current Mysten guidance before Sui technical decisions. Do not modify
   the deployed single-original route to simulate expansion.
2. In parallel only when useful, inspect A4's actual runtime dependencies and
   pursue external backup clarification. B1–B3 remain visible backlog, not a
   reason to keep adding unrelated tests indefinitely.
3. After A1/A2 review, concretely scope A3 and the first selected inventory batch.
   Combine the requested tracks into a release candidate only when each required
   acceptance check has evidence, or obtain an explicit phased-launch decision.
4. Report source completion, local tests, hosted evidence and public activation
   separately. Existing cumulative test counts do not measure distance to launch.

No new deployment, deposits, sales, migrations or gameplay activation are authorized
by this plan. No support message was sent. This turn changes documentation only.
