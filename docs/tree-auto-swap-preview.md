# Automatic TREE swap preview

The currently published iteration adds a bounded, user-approved **10,000 TREE to SUI** test on this same canonical page. See [TREE wallet test preview](tree-wallet-test-preview.md) for the exact scope, sign-only boundary, receipt checks and pending-submission recovery. The automatic quote and simulation behavior below remains available. This document records the preceding unsigned milestone; it does not establish that a real trade has occurred.

This iteration implements the user's requested automatic experience: enter a SUI or TREE amount, receive one quote, and inspect the selected allocation only if desired. The customer does not choose a participation percentage or a DEX. The current development milestone ends with an exact unsigned wallet simulation; it does not enable transaction signing or submission.

The automatic preview is published at [tree-token.xyz/dapp/swap-preview/](https://tree-token.xyz/dapp/swap-preview/). Ready, locked deploy `6b1387a230b62434d7a4ffea` was published at `2026-12-05T03:44:41.852Z` from source `52d3d736c744694bdf05df1e50ee04adffe37274`. [Publication run 47474807491](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47474807491) passed. The preceding comparison release is recorded in [the original preview notes](tree-swap-preview.md).

## One internal routing policy

The read-only quote service selects the highest-output qualifying allocation from the existing sampled search. Policy `tree-visible-5-v1` requires:

- At least 500 basis points (5%) of input through the direct TREE/SUI Cetus and/or Turbos pools combined. Actual participation can exceed this minimum, including a full-order qualifying direct route when it wins the comparison.
- At least 0.01 SUI of qualifying activity: SUI input for a buy or quoted SUI output from the qualifying direct legs for a sell.
- Quoted output at least 99.5% of the complete-order single-route baseline, before gas. This 50-basis-point output-loss ceiling is separate from slippage.
- Fresh, validated quotes and exact integer input/output accounting. The preview requests 100 basis points (1%) slippage; each leg's protected minimum and the sum of those minima must match.

These settings are fixed on the server for this automatic preview. They are not customer controls, extra fees, a guaranteed indexer threshold, or a claim that 5% is universally optimal. The initial 5% configuration follows the user's approval of the next-step recommendation and the earlier [selected-plan gas comparison](tree-swap-preview-gas-comparison-20261204.json).

The six supported TREE pool families remain eligible: SuiDEX V2, SuiDEX V3, Turbos, Cetus, Aftermath BOOM/TREE and Aftermath SHOCK/TREE. Intermediate BOOM/SUI or SHOCK/SUI hops do not satisfy direct TREE/SUI participation. Availability at a portion amount does not imply the pool can fill the entire order.

The search still quotes 5%, 10%, 90%, 95% and 100% input portions and combines at most two complete routes with disjoint pool IDs. Gas is not part of route ranking. The page must not describe the result as a global optimum, imply every pool is used for every trade, or treat an unknown gas estimate as zero.

## API contract

`GET /api/tree-swap-plan?mode=automatic&tokenIn=...&tokenOut=...&amountIn=...&slippageBps=100` returns schema version 2:

- `mode: "automatic"`, exact request identity, decimals, slippage and quote timestamps;
- one `selectedPlan`, or `null` with `status: "unavailable"` and a reason;
- the versioned fixed `policy`, `baselineAmountOut`, coverage, warnings and search limitations;
- no selectable `policies` array.

Automatic requests reject extra or duplicate query parameters, including attempts to change the participation requirement or output-loss ceiling. Requests without automatic mode retain the schema-1 comparison API for existing development tools. Both modes remain GET-only.

Selection never falls back to an unconstrained baseline. The server rechecks selected-plan identity, sums, slippage, freshness, disjoint pools, qualifying participation, the absolute minimum and the output-loss inequality. The browser independently checks its policy and displayed values, and the existing transaction builder enforces allowlisted pools, targets, asset types and protected receipts.

## Customer and wallet flow

The page presents one input and one estimated output, minimum received, slippage and network-cost status. A collapsed route section exposes the actual pool allocation and coverage without asking the customer to select them. Input edits automatically request a fresh comparison; a refresh control handles expiry or unavailable quotes.

The primary action is honest about the current milestone: connect the existing wallet for simulation, then simulate the selected swap. It builds the exact displayed plan and uses a checked simulation. It has no Swap action that secretly simulates, no signature request and no transaction-submission path.

Pending quotes and simulation results are bound to the input, direction, exact quote, wallet address and UI generation. Changing any of those invalidates the older result. Gas remains unknown until simulation; reported gas is specific to that owner and its coin layout. A storage rebate can make measured net gas negative and must not be advertised as a universally free transaction.

The existing `/scripts/wallet.js` integration, main swapper, `dapp/tree-split-transaction.js`, pinned browser SDK 2.23.1 and root dependency lock are preserved. The browser's TREE input path still selects coin objects; TREE held only in address balances remains an explicit preview limitation.

## Validation and remaining execution work

The [automatic validation script](../scripts/validate-tree-auto-swap.mjs) exercises the exact server-selected plan with the website's SDK pin through an isolated `--sdk-root`. It contains no private key, signing or submission method. Its report distinguishes:

- Six checked simulations using a previously published public treasury fixture: 1, 10 and 25 SUI buys; 10,000, 100,000 and 500,000 TREE sells.
- Two larger-order quote and plan-invariant checks: 100 SUI and 1,000,000 TREE. These are not owner-execution tests because they exceed that fixture's observed holdings.
- Two small-input boundary checks that must return unavailable rather than abandon the participation requirement.

All ten cases passed in the run completed at 2026-12-05T03:32:49.496Z (December 4 in America/Chicago), using browser SDK version 2.23.1. All six checked simulations matched their quoted outputs exactly. Results are recorded in [tree-auto-swap-validation-20261204.json](tree-auto-swap-validation-20261204.json). A public-owner simulation does not mean the user's wallet was connected or validated. The checked cases validate actual owned inputs, gas selection and output accounting at the observed state; every quote expires and must be refreshed.

All 88 focused application, transaction and release guards passed. The required preview build also passed. Actual [candidate browser review](tree-auto-swap-preview-validation.json) and [canonical browser review](tree-auto-swap-canonical-validation.json) confirmed automatic buy/sell quotes, one primary simulation action, optional route details, canonical navigation and zero participation selectors. No user wallet was connected. The final [release report](../production/tree-auto-swap-preview-release-20261204.json) records complete preservation and the exact prepared package.

Before general signed-swap integration, review the automatic page and exact connected-wallet simulation, prepare a small genuine test with the amount and minimum visible to the user, obtain that transaction's wallet approval, and verify its actual receipts, pool events, third-party indexing and purchase-accounting behavior. One trade's multiple legs must not be counted as multiple purchases. No real-trade or indexer result is claimed by this milestone.

## Canonical deployment preservation

The scoped release machinery replaces only the three existing `/dapp/swap-preview/` frontend assets and the existing read-only `tree-swap-plan` package. It captures the complete current live deployment first and preserves the other 849 static files, other 62 complete backend/provider/runtime records, all five schedules and protected configuration. The expected reviewed baseline is locked deploy `6b13801435ff9bc07dbb9e5d`, with 852 static files and 63 functions. A changed baseline requires fresh review.

Preparation packages only this function from the committed source with the unchanged lock, binds its ZIP and all source hashes into an immutable artifact, and validates the complete candidate. Publication requires actual browser evidence, rechecks the bound artifact and full preservation, waits for all queued builds, then publishes only that new candidate and verifies the canonical address. The historical snapshot build is not a production release package.

## Current external guidance

The [MystenLabs skills README](https://github.com/MystenLabs/skills) was checked live for this iteration. Relevant current guidance was read from `frontend-apps/SKILL.md`, `frontend-apps/transactions.md`, `frontend-apps/non-react.md`, `frontend-apps/limitations.md`, `ptbs/SKILL.md`, `ptbs/building.md`, `accessing-data/SKILL.md` and `accessing-data/grpc.md`. Advice was checked against installed SDK versions and the existing wallet integration. It did not authorize a dependency or wallet migration.

The Netlify deployment and function guidance was also consulted. Existing function runtimes, region, routes, schedules and site configuration remain protected outside the explicitly replaced read-only package.
