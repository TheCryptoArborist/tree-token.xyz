# Broad TREE aggregation preview

The preview compares complete allocations across all six supported TREE route families: SuiDEX V2, SuiDEX V3, direct Cetus TREE/SUI, direct Turbos TREE/SUI, Aftermath through BOOM and Aftermath through SHOCK. It can select one through six complete routes. Each Aftermath route contains its required two pool swaps. Routing remains automatic and the customer has no participation-percentage selector.

Canonical review address: https://tree-token.xyz/dapp/swap-preview/ . This document describes the reviewed implementation; publication identity and final canonical checks are recorded separately in the production release record.

## Search and exact accounting

The old two-route search is replaced by exhaustive enumeration of a 5% allocation grid. With six available route families, the grid has 53,130 weak compositions of twenty cells. Zero allocations are omitted. Every retained route uses a native quote for its actual input; full-order output is never prorated to manufacture a split quote.

Cumulative boundaries are `ceil(totalInput * cell / 20)`. A family's allocation is the difference between its two boundaries, so the complete plan spends every raw input unit exactly. The provider requests both floor and ceiling values for each grid share: twenty distinct amounts when the total is divisible by twenty, at most thirty-nine otherwise. Direct qualifying families are first in the cumulative ordering, preserving the combined visible-input floor despite integer rounding. Selection order is then made deterministic by route identifier.

The search rejects reused liquidity pools, duplicate or inconsistent route identities, invalid amounts or minima, excessive per-route impact and aggregate output outside the Sui coin range. The builder independently checks the known pools, adapter targets, asset types, actual intermediate-output chaining, per-leg minimum output, total input/output and owner accounting.

The algorithm keeps the highest output among complete eligible grid allocations, breaking exact ties by fewer routes and then deterministic identifier. It does not use greedy pruning. In particular, it preserves combinations whose combined direct-pool SUI output is needed to meet the absolute participation floor on sells.

## Participation and economic reference

The existing fixed numerical policy remains:

- At least 5% of input through direct Cetus TREE/SUI and/or Turbos TREE/SUI combined.
- At least 0.01 SUI of qualifying activity, measured as SUI input on buys and quoted SUI output on sells.
- Output of at least 99.5% of the best complete sampled aggregate before gas.
- Independently enforced per-leg slippage and the existing maximum route-impact checks.

The baseline now describes the best unconstrained complete grid allocation, which may itself contain several routes. The response identifies it as `baselineKind: "sampled-aggregate"`. This permits a complete swap when no one pool can fill the full order, and protects the visibility tradeoff against the stronger aggregate quote instead of a weaker single-pool reference.

An intermediate Cetus BOOM/SUI hop does not count as direct TREE/SUI participation. Unavailable qualifying liquidity is reported; the preview does not substitute an unconstrained plan or create fake activity.

This is a bounded sampled search, not a continuous global-optimum claim. It also does not optimize after gas. Actual pool fees are included in native quotes; network cost is measured by the complete owner-bound simulation and shown separately. A small improvement in token output can cost more in additional gas, especially on a small swap. A selected multi-route quote must not be advertised as the best net economic result solely because its token output is larger.

## Collection capacity and freshness

Eight amount rows are collected concurrently. Each row has at most three external candidate operations outstanding, so a single collection stays below the external queue's three active plus twenty-four waiting slots. Actual external simulation concurrency remains three. This overlaps the existing venue GET service without launching the whole grid at once.

One twenty-five-second deadline covers the collection. Its abort signal reaches the existing GET request, queued simulations and active gRPC calls. Aborted queued work cannot start later. A request's external observation cache is isolated by its signal, while its own grid rows share exact-amount promises. Canceling one request cannot cancel another request's cached work.

Expiry remains at most thirty seconds from the beginning of collection and cannot extend an upstream expiry. Cached external observations retain their original timestamps. Late results cannot mutate a returned quote or launch new rows after the deadline.

`requestedAmountCount`, `quotedAmountCount` and `complete` describe completion of the amount rows. A completed row can still contain unavailable venue quotes; inspect the per-route coverage and warnings. Independently simultaneous requests can encounter upstream or queue capacity limits. An incomplete collection uses only completed exact quotes and is labeled as such. These fields do not claim all venues were successfully priced at every amount.

## Preview, simulation and the bounded wallet test

The page shows one quote and optional details for every selected route. Available pools are distinguished from selected allocations. Input changes refresh the automatic comparison.

The existing small wallet test expands only its route-count bound from exactly two to two through six. It still requires exactly 10,000 TREE to SUI, 1% slippage, the fixed policy and a direct Cetus portion of at least 5% input and 0.01 SUI output. Other amounts, buys and ineligible automatic winners remain available for unsigned simulation. The page never replaces an ineligible automatic winner with a narrower or worse live-test plan.

All previous approval and recovery controls remain: checked actual-owner preparation, a separate explicit wallet approval, official pinned sign-only helper, exact signed-byte equality, account/chain/origin/session/expiry checks, durable public pending metadata before the sole broadcast, cross-tab coordination, recovery by digest, final effects and balance checks, direct Cetus event verification and checkpoint finality. Existing two-route pending records remain recoverable.

The shared wallet integration and dependency lock are unchanged. The browser SDK remains 2.23.1; the backend quote SDK remains 2.26.1. This change does not migrate SDKs or change protocol addresses, quote formulas, adapter targets, pool fee assumptions, purchase ingestion or notifications.

## Validation

The source-bound [live validation record](tree-broad-swap-validation-20261204.json) contains seven successful read-only mainnet cases with the browser's pinned SDK and actual coins from an already-public project treasury fixture. Validity checks were enabled. No user wallet was connected, no transaction was signed and no transaction was submitted.

Observed automatic selections at the recorded state:

| Input | Selected allocations | Simulated output |
|---|---|---:|
| 10 SUI | 95% SuiDEX V3, 5% Cetus | 375,724.933633 TREE |
| 10,000 TREE | 90% Aftermath through BOOM, 5% Aftermath through SHOCK, 5% Cetus | 0.265400476 SUI |
| 500,000 TREE | 50% SuiDEX V3, 45% Cetus, 5% Aftermath through BOOM | 13.239191474 SUI |

Separate composition tests exercised three and six complete routes in both directions, including both Aftermath paths in the same transaction. These compositions validate execution and accounting; they are not optimizer recommendations. The report records gas, exact allocations, quote differences, command counts, ownership and completion times.

The first cold validation run at four concurrent rows reached the collection deadline on the buy case. Eight concurrent rows were chosen after reviewing the provider's actual queue bound. The final run completed all sampled rows for all three automatic cases; their recorded quote times were approximately 9–14 seconds. The final seven-case record is the acceptance evidence for this concurrency setting. This timing is an observation, not a latency guarantee.

All 163 focused tests and the required preview build passed. The tests cover six-family winners, three-family winners, unavailable full-order singles, exact odd-amount rounding, the absolute sell visibility floor, a stronger aggregate baseline, distant duplicate pools, invalid identities, output overflow, bounded concurrency, deadline cancellation, ignored late replies, cached-observation age and request isolation. UI and controller tests cover multi-route rendering, preparation eligibility, signature and receipt protections, and previous pending-record recovery.

## Release preservation

The scoped release changes only existing preview HTML/JavaScript, the split builder, the bounded test controller and the GET-only quote function package. The current stylesheet is byte-identical. It preserves every unrelated static path, the other sixty-two complete backend/provider/runtime records, all five schedules, shared wallet code, dependency pins and protected site configuration. Publication consumes the exact prepared, source-bound function archive after candidate/browser review and fresh baseline checks.

Current live MystenLabs guidance checked for this work: `README.md`; `ptbs/SKILL.md`, `ptbs/fundamentals.md`, `ptbs/commands.md`, `ptbs/building.md`; `frontend-apps/SKILL.md`, `frontend-apps/limitations.md`; and `accessing-data/SKILL.md`, `accessing-data/grpc.md`. API use was checked against this project's pinned SDKs. Netlify Functions and deployment guidance were also reviewed.
