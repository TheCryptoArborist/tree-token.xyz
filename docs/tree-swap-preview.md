# TREE split-routing preview

The currently published implementation is the [bounded TREE wallet test](tree-wallet-test-preview.md): one explicitly reviewed 10,000 TREE sale, requiring a direct Cetus leg, on the canonical preview address. The historical comparison and automatic-quote evidence below is retained. No real execution or third-party indexing is established by those historical simulations.

The current published iteration removes customer policy selection and returns one automatic protected quote. See [Automatic TREE swap preview](tree-auto-swap-preview.md) for its fixed internal policy, single-quote interface and exact unsigned simulation. Deploy `6b1387a230b62434d7a4ffea` is live on the same canonical preview address; the release described below is the preceding comparison version.

This feature adds a review page at `/dapp/swap-preview/` and a read-only `GET /api/tree-swap-plan` comparison endpoint. It compares a complete-order baseline with experimental allocations that give direct TREE/SUI trading activity to Cetus or Turbos. The page loads real quotes without a wallet. Connecting the existing wallet and simulating a selected route are explicit actions; this preview has no signing or submission flow.

This is a preview implementation. A real swap and third-party indexing still require a separately approved test; read-only simulations do not publish trading activity.

Review [TREE Swap Routing Preview](https://tree-token.xyz/dapp/swap-preview/) on TREE's own domain. Deploy `6b13801435ff9bc07dbb9e5d` was published and locked at `2026-12-05T03:16:16.128Z` (December 4 in America/Chicago), from verified source `1e0eb463f3b231864eb506b9313174824693212c`, through [successful run 47472150691](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47472150691). The release preserves all 848 existing static paths, 62 existing backend records and five schedules, adding four preview assets and one read-only quote function. The existing wallet and main swapper remain unchanged. Fresh buy/sell comparisons and both participation policies were exercised on the exact canonical address after publication; see [canonical browser validation](tree-swap-preview-domain-canonical-validation.json) and the [full release report](../production/tree-swap-preview-domain-release-20261204.json). No wallet was connected and no swap was signed or submitted. Future wallet-facing TREE previews should use a path on `tree-token.xyz`, as requested by the user. Implementation remains reviewable in [draft PR #359](https://github.com/TheCryptoArborist/tree-token.xyz/pull/359).

On December 4, 2026, the earlier hosted candidate was visually checked and its live 10 SUI buy comparison, 5%/10% selection, and 10,000 TREE sell comparison were exercised in the browser. All six pool families returned available portion quotes. No wallet was connected during this browser review. The focused local suite passed 49 tests; the independent preview inventory guard explicitly checks the four new frontend files and preserves exact checks on existing assets. Those earlier checks do not by themselves establish canonical-domain publication or a wallet's domain-warning classification.

## Pool coverage

The allowlist covers six TREE liquidity pools. Availability is determined from validated live portion quotes; coverage does not mean every pool can fill every order or will be used together.

| Venue | Pair | Pool or wrapper object |
| --- | --- | --- |
| SuiDex V2 | SUI/TREE | `0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc` |
| SuiDex V3 | SUI/TREE | `0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf` |
| Turbos | SUI/TREE | `0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee` |
| Cetus | SUI/TREE | `0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355` |
| Aftermath | BOOM/TREE, DAO wrapper | `0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1` |
| Aftermath | SHOCK/TREE | `0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53` |

The BOOM/TREE wrapper points to underlying pool `0x2eb0b762b9625ddb82b296542662c74d297cfc508e04523f69f3ebf73c372334`. These are one economic pool. Quotes include its verified 200 bps DAO fee in addition to the pool fee and the live protocol fee. The protocol fee was 5 bps during validation; the pinned SDK's output math assumed 0.5 bps, so the preview obtains output from a native read-only swap simulation instead. The quote parser requires agreement between the typed swap event and the output coin's balance change.

Two bridge pools enable complete SUI/TREE routes through Aftermath:

| Venue | Bridge pair | Pool object |
| --- | --- | --- |
| Cetus | SUI/BOOM | `0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043` |
| SuiDex V2 | SUI/SHOCK | `0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158` |

These bridge pools are not additional TREE pools. Neither Aftermath nor the Cetus SUI/BOOM bridge receives credit toward the direct TREE/SUI participation floor.

## Experimental policy and quote limits

| Comparison | Requirement |
| --- | --- |
| Baseline | Highest quoted output from one complete route for the full order; that route may contain multiple hops. |
| 5% floor | At least 5% of total input assigned to direct TREE/SUI Cetus and/or Turbos legs combined. |
| 10% floor | At least 10% of total input assigned to those same qualifying legs combined. |

Either qualifying venue can satisfy a floor. These are minimum combined shares, not a requirement to send that percentage to each venue. The selected allocation can exceed the floor, including a full-order direct route when it wins the comparison.

The preview also requires **0.01 SUI** of qualifying activity: SUI input when buying TREE, or quoted SUI output from qualifying legs when selling TREE. This is an experimental absolute minimum, not an oracle conversion. The default output-loss cap is **50 bps (0.5%) below the baseline before gas**; the endpoint accepts a preview cap from 0 to 100 bps. None of the participation floors, absolute minimum, or output-loss cap is an approved production default.

The UI requests **100 bps (1%) slippage**, separately from the output-loss cap. Every final leg's minimum is checked against its quote using integer arithmetic, and the plan minimum is the sum of those protected minima. Fees and quoted price impact are included in output; gas is unknown during ranking and is never assumed to be zero.

The planner requests actual quotes for 5%, 10%, 90%, 95%, and 100% of the input, with integer rounding and exact complements. It evaluates singles and at most **two complete routes with disjoint pool IDs**. It does not prorate a full-order quote or claim a global optimum across arbitrary allocations. Coverage records usable portion amounts, including pools that can fill a small portion but not the full order. Invalid, incomplete, or greater-than-5%-impact routes are excluded. Quotes expire within 30 seconds of collection start.

When no allocation satisfies the floor, absolute minimum, and output-loss cap, that policy is unavailable with a reason. The UI never silently substitutes the baseline; selecting it is a separate action. Expired or changed plans require a fresh comparison.

## Construction and validation

The [planner](../netlify/lib/tree-split-planner.ts) combines production SuiDex/Turbos read-only quotes with verified Cetus fetcher simulation and native Aftermath swap simulation through the [provider](../netlify/lib/tree-split-quote-provider.ts). Aftermath pool-state math is used only for spot-price comparison, not to determine output. The [transaction builder](../dapp/tree-split-transaction.js) accepts allowlisted pools, targets, exact coin types, fresh plans, and reconciled amounts. It constructs one atomic PTB, passes actual intermediate outputs through multihop routes, enforces final-leg minima, merges final outputs, and returns them to the reviewed owner. Cetus and Turbos reject unspent input rather than accepting partial fills. One failing leg reverts the swap effects; there is no automatic fallback inside the transaction.

Validation evidence must keep these levels separate:

1. **Live quotes:** [recorded quote JSON](tree-swap-preview-quotes-20261204.json) contains timestamped, read-only estimates. It does not establish wallet spendability, gas selection, execution, or indexing. Refresh quotes before simulation.
2. **Synthetic PTB simulations:** CLI fixtures can supply synthetic input with checks disabled to test composed pool calls and output accounting against live state. Their results do not validate real wallet inputs or gas selection.
3. **Checked wallet simulation:** the browser builds the exact selected plan and calls `client.core.simulateTransaction` with `checksEnabled: true`. The inspector checks success, owner-bound asset changes, gas ownership, exact input, and minimum output. A successful run would validate that wallet and state at that moment; it still would not submit a trade. Results are discarded if the reviewed wallet or quote changes.
4. **Real execution and indexing:** a separately user-approved genuine test transaction remains necessary to verify actual pool events, receipt amounts, purchase eligibility, and third-party visibility. Alerts and accounting must treat one trade with multiple legs as one trade, with its executed legs identified.

TREE input selection retains the existing `core.listCoins` strategy. It does not materialize TREE held in address balances. Insufficient TREE coin objects therefore produces a specific preview limitation, not a claim that the wallet owns no TREE. Gas remains outside quote ranking even when a simulation reports it.

Recorded simulation evidence is in [the synthetic route matrix](tree-swap-preview-simulations-20261204.json) and [the checked public-owner simulations](tree-swap-preview-owner-simulations-20261204.json). All 20 synthetic cases and four checked owner cases passed, with output matching the corresponding quote exactly at the tested state. The checked cases use an already-published project treasury address and the website's pinned SDK 2.23.1, with actual owned inputs and gas selection, without signatures or submission. They include both directions through V3/Cetus and 100,000 TREE sells through Aftermath BOOM/Cetus at 95/5 and 90/10. This is a public-owner fixture, not a claim that Peter's wallet was connected or tested. Storage rebates can make net gas negative for that particular coin selection; do not reuse those amounts as a universal estimate.

The [selected-plan gas comparison](tree-swap-preview-gas-comparison-20261204.json) adds six successful checked simulations: the actual baseline, 5% plan, and 10% plan for a 10 SUI buy and a 10,000 TREE sell. All six outputs matched their fresh quotes exactly. Gas did not change the ranking among those three selected plans in either case. This comparison uses SDK 2.26.1 and the same public treasury fixture; it is not an exhaustive comparison of every alternative after gas. The UI retains measurements for all three rows within the same quote and wallet, and clears them when that context changes.

### Reproduce the review

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --test tests/tree-split-planner.test.ts tests/tree-external-swap-quotes.test.ts tests/tree-split-transaction.test.mjs tests/tree-swap-preview-ui.test.mjs
npm run build:preview
node scripts/benchmark-tree-split.mjs --out=docs/tree-swap-preview-quotes-20261204.json
node scripts/simulate-tree-split.mjs --matrix --out docs/tree-swap-preview-simulations-20261204.json
```

These commands do not sign or submit transactions. The gas-comparison script reads the public treasury fixture address specified in its source and also performs simulations only.

## Production preservation and review gates

The preview adds files rather than replacing the production swapper, wallet, or purchase-eligibility flow. Both deploy-preview and `feature/tree-split-routing-preview` Netlify contexts use the preview build and GET-only preview-function directory. A review build is not a production release package. Any production release must first capture and preserve the full current live inventory, following [AGENTS.md](../AGENTS.md) and the newest [production README](../production/README.md).

### Canonical-domain preview delivery

The [dedicated release workflow](../.github/workflows/tree-swap-preview-domain.yml) and [release script](../scripts/release-tree-swap-preview-domain.mjs) attach this review page to `https://tree-token.xyz/dapp/swap-preview/`. They add only the four paths in [the preview asset list](../scripts/tree-swap-preview-files.mjs) and the single read-only `tree-swap-plan` function. The function's application source is bound to the reviewed source at `6da1087f42173af1fb972270b6b8244bd385faeb`, which produced ready preview deploy `6b13478598d6e45aa65a98a8`. Preparation installs the unchanged dependency lock and [packages only this new handler](../scripts/package-tree-swap-preview-domain.mjs); it does not rebuild any existing production function. The exact new ZIP, package metadata, source hashes and fingerprint become part of the immutable candidate artifact. The old preview's `review-data` proxy and historical static inventory are not part of the release.

The first preparation attempt could not reuse the old preview function by its digest: Netlify requested the new function's ZIP before completing candidate `6b137e109181d232d5645595`. That candidate was not published. The corrected release canceled that exact incomplete candidate and verified its terminal state before preparing the successful candidate. The current [public Netlify API specification](https://github.com/netlify/open-api/blob/master/swagger.yml) offers function upload but no documented deployed-function ZIP download, so the new package is reviewed and pinned explicitly rather than described as identical to the old deployed archive.

Preparation captures the full current locked production inventory and verifies preservation of every pre-existing static path, backend package/provider/runtime record, schedule and protected configuration. The currently reviewed baseline is `6b133474d6c177ce2accafbc`; a different live deployment requires a freshly reviewed baseline rather than an override. The workflow shares the `tree-production-preservation-release` concurrency group with other preservation releases, and every control commit carries `[skip netlify]` to suppress the historical Git build.

Candidate creation runs only on `release/tree-swap-preview-domain-prepare`, with `[prepare tree swap preview domain]` and a single `Tree-Swap-Preview-Domain-Expected-Deploy:` commit-message pin. Its bounded artifact contains only state/report JSON records and their fingerprints, `tree-swap-plan.zip`, and the package manifest with its fingerprint. Actual candidate browser outcomes belong in `docs/tree-swap-preview-domain-validation.json`.

Publication runs separately on `release/tree-swap-preview-domain-publish`. The `[publish tree swap preview domain]` commit carries one `Tree-Swap-Preview-Domain-Release:` JSON control that identifies the exact source commit, expected live baseline, candidate deploy, successful prepare run, immutable artifact ID and SHA-256. Only the browser-review JSON may differ from the prepared source; source/configuration changes are rejected. The workflow verifies the GitHub run and artifact metadata, checks the downloaded archive digest, checks out the exact prepared source, verifies the exact prepared function package and candidate again, then publishes and audits that candidate. Publication does not install dependencies or rebuild the function. A candidate-bound `[audit tree swap preview domain]` action is available to inspect an acknowledged publication without blindly retrying it.

The canonical page uses the existing same-origin wallet manager and the same-origin `/api/tree-swap-plan` endpoint. Its production quote dependency remains `/api/tree-swap-quote`; no wallet, routing, dependency-lock or Sui SDK rewrite is part of domain delivery. Publication adds a quote-and-simulation preview, not an executable replacement for the main swapper. Canonical browser checks must confirm that the browser stays on `tree-token.xyz`; HTTP success alone does not establish that a wallet has cleared its domain warning.

Dependencies and the lock remain unchanged. Installed Node versions are `@mysten/sui` 2.26.1, `aftermath-ts-sdk` 2.3.0, and `turbos-clmm-sdk` 4.0.1. The existing browser integration stays on `@mysten/sui` 2.23.1 and wallet-standard 0.21.14; the preview's Transaction import matches that browser pin. Node fixture results do not substitute for checking the pinned browser path.

Before production integration, record actual preview/browser review, checked simulation with suitable wallet coin objects, an agreed policy based on output and gas comparisons, and the authorized execution/indexing/eligibility test above. No default allocation or indexing guarantee follows from this implementation alone.

## MystenLabs guidance consulted

The current [MystenLabs/skills README](https://github.com/MystenLabs/skills) was checked live for this work on December 4, 2026. Relevant files read were:

- [`ptbs/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/ptbs/SKILL.md), `ptbs/building.md`, and `ptbs/commands.md`: atomic composition, coin/result handling, and gas responsibilities.
- [`frontend-apps/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/frontend-apps/SKILL.md) and `frontend-apps/transactions.md`: explicit wallet actions and transaction-state handling.
- [`accessing-data/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/accessing-data/SKILL.md) and `accessing-data/grpc.md`: typed reads and simulation results.
- [`move-security/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/move-security/SKILL.md) and `move-security/best-practices.md`: input validation and asset-accounting boundaries.
- [`sui-sdks/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/sui-sdks/SKILL.md) and `sui-sdks/typescript.md`: SDK selection and transaction API guidance checked against the installed versions.
- [`sui-networks-gas/SKILL.md`](https://github.com/MystenLabs/skills/blob/main/sui-networks-gas/SKILL.md): gas-cost accounting and storage-rebate interpretation, verified against the returned simulation data.

Guidance was checked against installed APIs and repository preservation instructions. It did not authorize an SDK migration or wallet rewrite.
