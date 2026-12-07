# Automatic buy splitting in the TREE preview

## Purpose and scope

The preview's prior automatic policy allowed a single visible route to win both the quote search and the later gas comparison. That behavior did not satisfy the project's buy-side aggregation requirement. Automatic SUI-to-TREE buys now require at least two qualifying parallel route families. Sell routing retains its prior policy and can select one through six families.

The customer-facing preview remains at **https://tree-token.xyz/dapp/swap-preview/**. Routing is automatic; there are no customer participation-percentage controls. This stage keeps buys simulation-only and preserves the existing separately approved, exact 10,000 TREE sell-test scope. It does not replace the site's main swapper or enable arbitrary real trades.

## Directional policy

| Property | Buy TREE | Sell TREE |
| --- | --- | --- |
| Versioned policy | `tree-buy-split-visible-5-v1` | `tree-visible-5-v1` (unchanged) |
| Parallel route families | 2–6 | 1–6 |
| Direct Cetus/Turbos input share | At least 5% | At least 5% |
| Direct visible activity | At least 0.01 SUI input | At least 0.01 SUI output |
| Gross output-loss limit | 0.5% against the unconstrained sampled baseline | Same existing limit |
| Allocation sampling | 5% steps across six supported route families | Same |
| Measured gas shortlist | Up to eight eligible split candidates | Up to eight eligible candidates |
| Measured objective | TREE output divided by total SUI input plus net gas | SUI output less net gas |

The six route families are SuiDEX V2, SuiDEX V3, direct Cetus TREE/SUI, Turbos, Aftermath via BOOM, and Aftermath via SHOCK. Bridge routes can use multiple underlying pools. Available families are considered automatically; this policy does not force every family into every trade.

Buy eligibility is enforced before gross-output selection and before constructing the gas shortlist. Gas validation and the UI independently reject single-route buy candidates and winners. A distinct route identifier is not enough when underlying pool objects overlap; the existing disjoint-pool validation remains in force.

The economic baseline still considers one-route allocations. This prevents a required split from concealing a price penalty by comparing only against other splits. The 0.5% limit measures gross token output and includes pool fees but excludes network gas. Network gas is subsequently measured and used to rank eligible candidates; this change adds no new absolute gas-cost cap.

If no split satisfies the existing output and visibility limits, the buy response is explicitly unavailable. It never falls back silently to a single-route buy. The public schema 1 comparison remains unchanged, including its historical comparison policies. Schema 2 automatic buys carry the new exact policy object and `minParallelLegs: 2`; automatic sells retain their exact previous object.

## Transaction and wallet boundaries

Candidate simulations use the unchanged strict transaction builder and the pinned browser SDK version 2.23.1. The backend dependency lock, provider implementations, shared wallet integration, bounded-test controller, execution identifier, receipt recovery and SDK pins are unchanged.

Each candidate is built for the same owner and measured with transaction checks enabled. The winning transaction bytes are bound to the policy, quote, owner and context in a one-use preparation handle. The UI validates a returned winner again before recording a successful simulation. Buys cannot prepare or approve the bounded sell test.

Only the exact 10,000 TREE sell scope can reach the existing wallet review path. The user still separately approves a real transaction in their wallet. This release work does not connect a wallet, sign a transaction, submit a swap or verify transaction-level chart indexing.

The user's screenshots show an estimated quote, a `Review test swap` button, and the network-cost label `Estimate with simulation`. Those screens establish the quoted Cetus allocation; they do not establish that checked simulation or gas comparison has completed.

## Validation evidence

`scripts/validate-tree-buy-split.mjs` validates fresh mainnet quotes for 1 SUI and 10 SUI buys and an unchanged 10,000 TREE sell. It uses the already-public project treasury fixture, not a connected user wallet. It requires complete eligible candidate comparison, independently resimulates the exact winning bytes, verifies the effects digest and BCS bytes, enforces original quote expiry, and checks one-use handle consumption. It imports no signer and forbids transaction submission.

Evidence is recorded separately in `docs/tree-buy-split-validation-20261205.json` and the fresh controller regression report `docs/tree-buy-split-sell-regression-20261205.json`. These are time-limited observations, not reusable swap authorizations. Their gas measurements depend on the public fixture's actual funding and the pool and network state at collection.

The combined routing, builder, gas, UI and bounded-controller test suite passed 186 tests before release preparation. Additional isolated release-control tests and the final observed simulation results are recorded in the release evidence.

The final directional validation completed all three cases, comparing eight candidates per case and independently resimulating each winner: **27 checked simulations**. The separate unchanged sell controller regression also passed its eight-candidate comparison and exact-byte controller simulation without a wallet lock, signature or submission.

| Fresh public-fixture case | Quoted gross winner | Winner after gas comparison | Simulated output | Net gas (SUI) |
| --- | --- | --- | --- | --- |
| Buy with 1 SUI | 3 families | 5% Cetus + 95% SuiDEX V3 | 37,256.482569 TREE | -0.000551951 |
| Buy with 10 SUI | 3 families | 5% Cetus + 95% SuiDEX V3 | 372,542.900018 TREE | -0.000551951 |
| Sell 10,000 TREE | 1 family | 100% Cetus | 0.268319285 SUI | 0.000100908 |

The negative net gas in these buy simulations reflects storage rebates exceeding computation and storage charges for this fixture. A positive gas budget and spendable SUI are still required; it is not a promise of a rebate for another wallet. The measured buy gas budget was 0.001723852 SUI and the sell gas budget was 0.001288711 SUI. Quotes and measured allocations can change with liquidity, transaction funding and network state.

The first 1 SUI validation attempt hit the existing gas-comparison time limit; its two other cases passed. A complete repeat with response-to-request assertions added passed all three cases. No timeout, output limit or visibility requirement was loosened. This records a transient validation failure rather than treating a partial comparison as complete evidence.

## Preservation release

The new isolated release stage is `tree-buy-split-preview`. It captures the full current locked production inventory and configuration before preparing a candidate. The known starting deployment is `6b1427e4b4dd5ad49e496b9d`, with 854 static paths, 63 backend function records and five schedules. The stage replaces only the preview's `app.js`, its gas-routing module, and the existing read-only `tree-swap-plan` function. It preserves the other 852 static paths, all 62 unrelated complete function records, all schedules and protected configuration.

Preparation and publication are separate, with an exact source, package, artifact and browser-review binding. Publication must wait for all queued Git deployments to reach a terminal state. The final canonical-domain check verifies the published ID, lock, exact assets and complete inventory. Historical snapshots must never replace the current site.

### Published result

Published to the canonical preview on December 5, 2026 at **10:55 a.m. America/Chicago** (`2026-12-05T16:55:15.581Z`). Deployment `6b144071fcd6331ceb63091f` is ready and locked. Implementation source is `fc1b0c97947b769959acd81e96a3cc9b7a393669`; publication control is `4635fe99e42ac4c36d37ac2cf51e51e9fa055ab5`.

[Preparation run 47544003443](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47544003443) and [publication run 47544621696](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47544621696) passed. The 186 focused implementation tests and 26 isolated release tests passed, as did the 387-file preview build and archived backend source parity. Preparation independently repeated all **36 checked mainnet simulations**: 27 directional checks and nine unchanged sell-controller checks.

The canonical browser showed three-route buys at both sizes: 1 SUI used Aftermath via SHOCK, Cetus and SuiDEX V2; 10 SUI used Cetus, SuiDEX V2 and SuiDEX V3. Both offered simulation and kept approval unavailable. The 10,000 TREE sell retained 100% Cetus and its existing review action. The measured public-owner buy winners remained 5% Cetus plus 95% SuiDEX V3 after gas comparison.

Complete release preservation passed for 854 static paths, 63 functions and five schedules, with only the two intended preview modules and quote package changed. An independent post-publication API comparison matched all 62 unrelated complete function records, the exact prepared quote provider record and all five schedules. The prepared quote ZIP SHA-256 is `c5cf0b8a0eee89b0b018df22a1366d7fd41fafb2d74ccde2d7f81d92a3a071c4`; it was not rebuilt during publication.

Evidence: [publication record](../production/tree-buy-split-preview-release-20261205.json), [candidate browser review](tree-buy-split-preview-validation.json), [canonical browser review](tree-buy-split-canonical-validation.json), and [independent backend comparison](tree-buy-split-canonical-backend-audit.json).

## Current guidance consulted

The live [MystenLabs skills README](https://github.com/MystenLabs/skills) was checked for this request. Relevant current files were read before technical decisions:

- [`frontend-apps/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/frontend-apps/SKILL.md)
- [`frontend-apps/transactions.md`](https://github.com/MystenLabs/skills/blob/main/frontend-apps/transactions.md)
- [`frontend-apps/limitations.md`](https://github.com/MystenLabs/skills/blob/main/frontend-apps/limitations.md)
- [`ptbs/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/ptbs/SKILL.md)
- [`ptbs/building.md`](https://github.com/MystenLabs/skills/blob/main/ptbs/building.md)
- [`sui-networks-gas/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/sui-networks-gas/SKILL.md)

The guidance informed atomic transaction composition, explicit checked simulation and gas accounting. This focused change preserves the existing documented wallet and exact-byte flow; it does not migrate SDK versions or rewrite wallet integration.
