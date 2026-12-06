# Mandatory TREE pool participation

## Requirement

Peter's December 6, 2026 direction makes direct TREE/SUI activity on **Cetus, Turbos, SuiDEX V2 and SuiDEX V3 mandatory in every preview swap**, in both directions. Both supported Aftermath paths remain available to the search but optional. The existing main swapper is outside this release.

The previous two-route buy policy and single-route sell policy do not meet this requirement. The new fixed policy is `tree-four-pool-visible-5-v1`, with `minParallelLegs: 4` and the exact required pool IDs in V2, V3, Cetus, Turbos order. There is no participation selector.

## Routing and execution

The planner requires all four direct pools before selecting the gross-output winner or the gas-comparison shortlist. Optional Aftermath via BOOM or SHOCK can add a fifth or sixth route. Intermediate pools on those paths cannot substitute for the required direct TREE/SUI pools. An unavailable required pool produces an explicit unavailable quote, with no reduced-pool fallback.

The full unconstrained sampled aggregate, including singleton allocations, remains the economic baseline. The existing maximum 0.5% gross output difference, 5% combined direct-visible share, 0.01 SUI combined visible activity, route impact limits, exact-input accounting and slippage minimums are preserved. This change adds no per-pool absolute minimum and no gas-spend cap. Gross output protection excludes network gas.

The search compares exact quoted portions on the existing 5% grid. It does not claim a continuous optimum. Each core pool receives a positive sampled input portion. Price/gas optimization happens among allocations that satisfy all four requirements. Gas comparison retains the bounded shortlist, measured owner funding and unchanged pinned SDK. It may omit optional Aftermath paths, but cannot omit a core pool.

The frontend independently validates required pool identity, venue, adapter, direct route type, token pair and policy array. The strict transaction builder checks the same requirement before funding and after constructing its transaction snapshot. Gas comparison and the bounded controller explicitly request that check. Legacy schema-one comparison and generic builder defaults remain compatible.

## Wallet scope and recovery

Buys and other amounts remain simulation-only. The existing wallet test remains exactly 10,000 TREE sold for SUI on the canonical origin/mainnet, with 1% slippage, direct Cetus's existing 5%/0.01 SUI thresholds and separate wallet approval. Requiring all four pools narrows its permissible routes; it does not add a new amount, asset pair or buy execution permission.

The execution ID and browser storage key remain unchanged. New reviews reject the old policy. A private persisted-record path accepts historical `tree-visible-5-v1` records solely for receipt recovery, so an old pending transaction can be reconciled without resubmission. Exact simulated bytes, owner/session/expiry binding, single-use gas handoff and single-flight submission checks remain in place.

Simulation verifies the complete atomic transaction and exact returned bytes. The existing explicit receipt event check verifies Cetus. This release does not add individual Turbos/V2/V3 event parsers or claim external chart/indexer visibility. No user wallet was connected, signature requested or transaction submitted during validation.

## Local validation — December 6, 2026

All 188 focused routing, UI, gas, builder, controller, quote-provider and preview-build tests passed. The 387-file preview build passed, along with archived backend-source parity for 38 functions and five schedules. All 27 new isolated release/package/control tests passed. Independent review checked enforcement at each layer and legacy receipt recovery; its UI nullish-field and report-binding findings were corrected before release.

Current-mainnet read-only acceptance used the pinned browser SDK 2.23.1 and already-public treasury fixture `0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08`. Four candidates passed for each of three scenarios, followed by independent resimulation of the exact winning bytes: 15 checked simulations. Separate bounded sell preparation compared four candidates and resimulated the same winning bytes in the controller: five more. Sign, execute and broadcast-lock counts were zero.

| Input | Measured winning allocation | Simulated output | Net gas cost (SUI) |
| --- | --- | --- | --- |
| 1 SUI | Cetus 5%, V2 85%, V3 5%, Turbos 5% | 37,250.936303 TREE | 0.004388906 |
| 10 SUI | Cetus 5%, V2 10%, V3 80%, Turbos 5% | 372,230.025915 TREE | 0.004388906 |
| 10,000 TREE | Cetus 85%, V2 5%, V3 5%, Turbos 5% | 0.268139177 SUI | 0.006755638 |

The 1 SUI gross quote included five routes before measured gas favored the mandatory four. Every scenario also successfully measured optional Aftermath candidates, including both paths together. Observations are timestamped pool-state and fixture-funding results, not guarantees for a later quote or another wallet. The sell's measured SUI after net gas was 0.261383539; its positive gas budget was 0.007943440 SUI.

Raw evidence: `docs/tree-four-pool-validation-20261206.json` and `docs/tree-four-pool-sell-regression-20261206.json`.

## Release scope

Canonical preview: https://tree-token.xyz/dapp/swap-preview/ . Preparation must freshly capture and preserve the complete live inventory, initially verified at ready/locked deploy `6b144071fcd6331ceb63091f`: 854 static paths, 63 functions and five schedules. Only four existing static files and the existing GET-only `tree-swap-plan` function may change:

- `/dapp/swap-preview/app.js`
- `/dapp/tree-gas-routing.js`
- `/dapp/tree-split-transaction.js`
- `/dapp/tree-swap-test.js`

The 850 other static paths, 62 other complete function/provider/runtime records, all schedules and protected configuration must be preserved. Shared wallet integration, preview HTML/CSS, quote providers and SDK/dependency locks remain unchanged. The historical root snapshot is not a production release package. A publication record and actual browser evidence will record the final deployment after acceptance.

## Current MystenLabs guidance

The current https://github.com/MystenLabs/skills README was checked live on December 6, 2026, including again after the user's optional-Aftermath clarification. Relevant current files read:

- `ptbs/SKILL.md`, `ptbs/fundamentals.md`, `ptbs/commands.md`, `ptbs/building.md`: compose pool operations in one atomic transaction, retain typed amounts and consume coin results, check actual execution status.
- `frontend-apps/SKILL.md`, `frontend-apps/transactions.md`: separate simulation from wallet approval and receipt success, keep account/network context explicit.

Guidance was checked against the project's pinned SDK and existing audited exact-byte test path. No dependency upgrade, wallet rewrite, sponsor, private key or new contract was introduced. Netlify deployment guidance was used for preserving atomic inventories, avoiding queued-build races and locking the newly published candidate.
