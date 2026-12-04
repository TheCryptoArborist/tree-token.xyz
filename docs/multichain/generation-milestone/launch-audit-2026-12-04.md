Post-audit implementation: [purchase/activation source proposal](../../../contracts/bnb-generation/expansion/PURCHASE.md) adds the previously missing sale subclass. The findings below describe audited commit `0a24518`; deployment/economic review and the other launch gates remain open.

# Main-site launch audit — December 4, 2026

## Conclusion

The project has a completed single-original mainnet round trip and substantial
source-tested expansion/payment foundations. It is **not a release candidate**.
The strongest concrete blockers are missing public purchase/activation in the
expanded adapter, missing expansion-to-live-game integration, and unfinished
production continues storage/provider/cutover work. Additional worker evidence
alone will not implement those features.

This audit supersedes historical next-step sequencing, not recorded evidence or
approval scopes. Source examined: `0a24518cc2499a73fe85c63b7b3528db89cd1879` on
`feat/bnb-generation-custody`, PR #280. Fetched main:
`cb322d4ef15edca58a395166bc9d7d986bb5a075`. Working tree was clean. GitHub reported
PR merge state DIRTY. Contract CI [47433065840](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47433065840)
passed for that exact feature head. That is contract CI evidence, not live launch
acceptance. This audit did not rerun contracts, query live databases, deploy, or
refresh chain ownership. Historical hosted observations are labeled below.

## Launch definition

A limited launch must allow a player to connect MetaMask, buy an individually
backed BNB game pass, see its original artwork, enter the explicitly supported
Arcade game(s), and redeem safely. An existing eligible Sui holder must also be
able to pay **1 USDT on BNB per continue**, without buying a second pass or
putting their NFT in custody. Both tracks remain requested scope; shipping one
first requires an explicit phased-launch decision, not silent deferral.

Existing Sui games, authentication, payments, scores and tournaments must remain
working. Tree Force '89 is the inspected integration target; this audit does not
establish support for every Arcade game. No automatic Tradeport-pool sourcing.
Each simultaneously active foreign pass requires one distinct reviewed original.
The 250-pass example is not an approved inventory batch.

## What is complete, and what that means

| Area | Evidence | Actual completion boundary |
| --- | --- | --- |
| Original #2720 pilot | [Completed lifecycle](completion-completed/README.md) | Mainnet deposit/purchase/return/burn/completion demonstrated; generation 1 retired, not public inventory |
| BNB sign-in/read-only review | [Wallet acceptance](review-acceptance/README.md) | Published negative review of retired backing; no positive game-access acceptance |
| Expanded individual custody and metadata | `contracts/nftree-expansion/sources/{custody,wire,transport,bootstrap}.move`; `contracts/bnb-generation/expansion/{IndividualPass,ExpansionWire,IndividualAdapter}.sol` | Undeployed per-original generation/artwork components and tests; source transport/setup now exist |
| Security encoding | [Encoder/parser evidence](pass-expansion/security-encoding.md) | Typed policy encoder and actual pinned parser parity; not approved live policy |
| Worker configuration observations | [Sui governance](pass-expansion/security-reference/SUI-WORKERS.md), [worker identities](pass-expansion/security-reference/WORKERS.md) | Stored destination settings and identities observed; Sui admin overlap recorded; independence/liveness not certified |
| BNB continues local composition | [Integration gates](netlify-gateway/integration-milestones.md) | Wallet linking, reservations, payment import/completion, browser recovery and host adapters substantially implemented/tested locally |
| Database migration preparation | [Migration packet](migration-review/README.md) | Consolidated schema and disposable PG18/restore rehearsals; not installed in native hosted database |
| Cutover evidence/fence | [Evidence reader](cutover-evidence/README.md), [fence prototype](writer-fence/README.md) | Reader validates supplied observations; prototype pauses writes; neither is a production new-writer handoff |

Do not rebuild completed reservation/recovery UI work or the custody codec merely
because old documents still list it as next. Conversely, tests using synthetic
activation or verifier callbacks do not establish production feature completion.

## Remaining work packages and acceptance criteria

| ID | Missing deliverable | Done when | Who/action category |
| --- | --- | --- | --- |
| L1 | Expanded sale/payment activation | Reviewed price/token/treasury and buyer policy; production adapter can atomically collect payment and activate only ready backing; exhaustion, competing buyers, duplicate submission, token failure/reentrancy and charge/mint rollback tested | Codex implementation; user reviews concrete economic policy before financial activation |
| L2 | Final transport and operational setup | Generic custody receive-metadata builder, deployment/configuration tooling and composed v4 lifecycle/recovery tests; actual fee/gas/receiver compatibility verified for fresh route; capability recovery/upgrade and verifier policy decided | Codex implementation/review; user selects/reviews custody and operational powers; later wallet signatures |
| L3 | Inventory and artwork admission | Small exact-ID batch proposed; current ownership, listing/source, original membership and media provenance verified; admission commitments agree on both chains; wallet and Arcade display tested | Codex reads/tooling/UI; user selects batch and signs later deposits |
| L4 | Real game entitlement integration | Expansion-aware reader and backend admission wired into current selected game runtime; holder transfer/redemption/expiry invalidate access; real run/score/tournament boundaries verified without changing native Sui behavior | Codex implementation and regression tests; scope of first supported games made explicit |
| L5 | Continues production providers and recovery | Trusted current ownership/checkpoint/runtime/database providers wired; fresh restricted recovery authentication and exact USDT/treasury/payer/finality/send path reviewed; unimported/ambiguous payments retain safe recovery | Codex implementation; user later reviews real-wallet payment test |
| L6 | Continues hosted storage and writer handoff | Hosted backup bound to correct native database, isolated restore and bounded migration plan; full writer inventory and durable new-writer authorization/drain/reconciliation; inactive schema then separately reviewed cutover | Codex prepares; provider evidence needed; user approves exact installation/cutover scopes |
| L7 | Current-main integration and preserved candidate | Resolve PR conflicts preserving unrelated work; rebase integration onto current Tree Force source; capture full current production inventory; assemble exact new paths/packages/config while preserving existing assets/functions/schedules | Codex source/candidate work; user reviews concrete publication when ready |
| L8 | Controlled live acceptance and rollout | Fresh reviewed contracts/route configured, limited approved inventory funded, real purchase/artwork/play/continue/transfer/redemption checks and native regressions pass; monitoring/recovery/rollback and operational ownership documented | User wallet signatures and bounded launch approval; Codex prepares/verifies each step |

### Specific source findings behind the checklist

- `IndividualPass.activate` is adapter-only. `IndividualAdapter` has no purchase
  or activation call; only test harnesses call it. This is an actual missing
  production function, not a missing UI button. Never deploy those harnesses.
- `SECURITY-SETUP.md` still identifies missing generic receive metadata builder
  and post-funding key recovery. Typed encoder work is now done; the remaining
  governance and composition requirements are not.
- Search of `scripts/`, `netlify/` and `play/` found no references to
  `IndividualPass`, `IndividualAdapter` or `nftree_expansion`. That search alone
  is not proof of every absence, but together with [shadow-run limits](run-lifecycle/README.md)
  and the expansion source boundaries it establishes no demonstrated production
  integration for the new allocation model. The shadow completion verifier and
  retired-generation negative acceptance are not positive live gameplay proof.
- [Fresh ownership](fresh-ownership/README.md) supplies no default production
  SDK/provider. [Cutover evidence](cutover-evidence/README.md) requires an
  authoritative controller which is not implemented by that reader.
- The native [fence prototype](writer-fence/README.md) blocks shared writes too;
  it is not an approved old-to-new writer switch. It must not be installed as-is.
- The latest recorded [native branch mapping](migration-review/native-branch-mapping.md)
  cannot bind the 24 listed snapshots to the target database. This is unresolved
  recoverability evidence, not proof that backups do not exist. The prepared
  provider support request remains unsent. No permission to send it is inferred.

## Recommended order: shortest responsible path

1. **Next implementation milestone: L1 public purchase/activation source and
   adversarial tests**, with an explicit economic-policy proposal. The pilot's
   25-USDT payment is evidence of that test, not blanket approval of expanded
   pricing. Keep sale and game flags disabled. Review L2 governance alongside
   this work, but do not keep cycling unchanged read-only worker observations.
2. Finish L2 transport metadata/composition and L4 game admission integration.
   Implement a narrow first-game target, then broaden only on evidence. Prepare
   L3 inventory/media tooling without moving assets.
3. Advance L5 and L6 continues work. Resolve the provider backup question early;
   it can proceed independently of sale-contract source. Do not claim this
   specific native-database migration blocks every possible pass-access design;
   L4 must establish its actual storage dependency.
4. Close L7 using current main/current production, then execute L8 only from
   reviewed packets. Do not publish historical root snapshots or old r19 builds.

Dependencies: L1/L2/L3 feed expanded purchase acceptance; L4 feeds playable
access; L5/L6 feed BNB continues; all required tracks feed L7/L8. Security policy
and key custody must be settled before user inventory is funded. A phased rollout
is an explicit product decision, not a workaround for unresolved financial gates.

## Effort and stop conditions

There are **eight remaining work packages**, not eight clicks or eight guaranteed
turns. Several contain real missing implementation. A reliable calendar estimate
still requires scoping L1/L4/L5 against current runtime and resolving provider
response/restore availability. No percentage-complete or weeks estimate is
supported. Track closure by the acceptance evidence above, not cumulative tests.

Codex can continue source implementation, local tests, read-only analysis,
conflict resolution and candidate preparation autonomously. Required user input
should be bundled around concrete economic/governance/batch decisions and exact
wallet/deployment packets. Provider clarification is an external dependency;
repeated unchanged probes do not close it.

Audit outcome: no new permission request, no site or database change, no NFT
movement, no payment, no activation. GitHub remains the durable source of truth.
