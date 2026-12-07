# Normal TREE swaps on the main page

## Purpose and scope

The main Command Center swap panel previously used the older single-route swapper. The verified four-pool flow was isolated in `/dapp/swap-preview/`, where wallet approval was limited to a 1 SUI buy or a 10,000 TREE sell. This change integrates that flow into `/dapp/#swap` for ordinary input amounts in both directions.

Every executable main-page swap must include the exact direct TREE/SUI pools on Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Aftermath via BOOM and SHOCK remains available as optional additional routing. No participation selector is added. If a required pool cannot participate within the existing checks, the quote is unavailable; the application does not silently substitute a one-pool swap.

The user explicitly declined a live TREE sale. Development and acceptance therefore use unsigned simulations for sells. The agent does not connect a user wallet, sign or submit any transaction. Prior user-approved buys remain separate evidence of actual on-chain execution.

## Main-page integration

`production/normal-swap-static/index.html` is derived from the exact current live main HTML, `production/sti-purchase-static/index.html`, whose SHA-1 is `42b362e11d69c951636713addbb8a322892d7f70`. The repository's older `dapp/index.html` is not used as a production replacement. The new overlay changes the swap section and its stylesheet/application entry only. Release guards compare every byte outside those permitted areas.

The existing `treeSwapPrimaryHost` and `treeSwapWorkspace` identities remain so the V3 workspace can continue to move the shared swap component between panels. New CSS is scoped to `#treeNormalSwap`, which moves with that component. The existing wallet manager and wallet events remain in use.

The main form begins on Buy TREE with an empty amount. It retains balances, USD hints, MAX, the existing 0.1 SUI MAX reserve for gas, and the optional 25 SUI NFTree reserve. Amount arithmetic uses integer base units; USD hints do not affect routing or signed amounts. TREE sell availability and MAX use owned coin-object balances, matching the unchanged builder; any separately held address balance is identified rather than counted as spendable here. Delayed MAX responses cannot overwrite a newer form or wallet choice. The review also accounts for the actual resolved gas budget when it exceeds the ordinary reserve. Slippage is displayed as 1%, matching the verified four-pool controller.

The shared application explicitly distinguishes the main component from the standalone preview. The main page requests `mode=wallet-swap`; the preview retains its existing bounded execution scope. Historical confirmed and pending receipts remain readable. A verified newly confirmed buy can notify the existing Knowledge Trial integration; merely rendering an old confirmed receipt does not create a new purchase event.

## Exact trade and routing contract

The GET-only `/api/tree-swap-plan` endpoint adds schema 4 with mode `wallet-swap`. Its execution descriptor binds the direction, canonical token types, exact input amount and required pool identities:

```js
{
  id: 'tree-buy-sui-v1' /* or 'tree-sell-tree-v1' */,
  chain: 'sui:mainnet',
  tokenIn,
  tokenOut,
  amountIn,
  requiredPoolIds: [suidexV2, suidexV3, cetus, turbos],
  requiresWalletApproval: true
}
```

Requests accept only tokenIn, tokenOut, amountIn and slippageBps, plus the endpoint mode. Extra execution, recipient, owner, policy or signature fields are rejected. Duplicate query keys are rejected. Normal amounts must be canonical positive integer strings in base units; zero, signs, exponents, decimal raw-unit notation and leading zeroes are rejected before normalization.

The existing integer safety bounds remain 1,000,000,000 SUI and 1,000,000,000 TREE. Those bounds are not statements of executable liquidity. Actual availability depends on all required pools, route impact, minimum visible activity, output-loss constraints, fresh simulation and the owner's funds. No arbitrary new product cap or claimed universal minimum is introduced.

The routing and execution protections remain:

- All four exact direct pool identities, with four through six route families.
- Automatic allocation on the existing 5% grid; percentages are not customer settings.
- At least 5% of total input and at least 0.01 SUI of input for buys or output for sells through direct Cetus TREE/SUI.
- The existing 5% per-route price-impact ceiling and 0.5% gross output-loss ceiling against the sampled unconstrained baseline.
- Fixed 1% slippage, exact integer input conservation and per-leg minimum output.
- Original quote timestamps and expiry, with no extension when the plan reaches wallet review.
- Optional Aftermath routes cannot replace any mandatory direct pool.

Schema 2 automatic quotes and schema 3 fixed-test quotes retain their existing contracts. The old fixed-test request is not silently widened.

## Gas comparison, approval and receipts

The main page passes the same quote data to the existing checked gas sampler. Only the envelope is adapted to its schema 2 interface; amount, candidates, policy limits and timestamps remain unchanged. After measurement, the schema 4 wallet quote keeps its original descriptor and adopts the exact winning plan.

Buy candidates are compared by TREE received per total SUI cost; sell candidates are compared by net SUI output. This is a bounded shortlist comparison and does not claim a global optimum. The gross output-loss limit is separate from network gas cost.

The controller consumes the one-use winning preparation handle, verifies the owner and mainnet context, and performs another full-check simulation of the exact measured bytes. The review shows the actual input, minimum output and network cost. Wallet approval is a separate action. Changed wallet/account context, expired quotes or altered signed bytes invalidate the review. Pending-attempt storage and the cross-tab broadcast lock are shared with the preview, preventing the two pages from independently resubmitting an unresolved attempt.

Normal-swap confirmed records require complete proof of all four mandatory pools. The existing verifier matches each exact pool to typed calls, mutable inputs, writes and direction-correct swap events, checks allocated input and minimum output, and reconciles owner balances and gas. Final receipt reconciliation also requires matching transaction bytes, digest, successful effects and finalized ledger metadata. Historical fixed-test receipts with older evidence remain recoverable through the existing read-only upgrade path.

No wallet integration, transaction builder, receipt verifier, provider source, SDK dependency or Move package is replaced as part of this change. The browser retains `@mysten/sui@2.23.1`; the quote function retains its locked dependencies. DEX Screener indexing remains a separate observation from on-chain pool activity.

## Verification and release evidence

Focused tests cover normal amount and direction binding, canonical raw-unit boundaries, missing mandatory pools, optional Aftermath, impact/output-loss limits, expiry, exact measured-byte handoff, separate approval, wallet/account changes and pending/receipt recovery. Main-page tests cover preserved HTML outside the swap section, scoped styling, V3 mounting, balances/MAX and purchase-event behavior.

`scripts/validate-tree-normal-swap.mjs` exercises the actual planner, gas comparison, controller preparation and four-pool verifier against current mainnet state with genuine coins belonging to an established public fixture. Its matrix includes 0.2 SUI, 1.234567891 SUI and 10 SUI buys, a 100 SUI buy if available and funded, and unsigned 10,000 TREE, 12,345.678901 TREE and optional 1,000,000 TREE sells. The script preserves the original expiry, verifies identical winning transaction bytes and prohibits signing, execution and broadcast-lock calls. Optional unavailable or underfunded samples are explicitly distinguished from passed preparations. It also checks historical fixed-test receipt recovery by reading an existing finalized buy; this is not a new transaction or access to the user's browser cache.

The new release uses the current locked deployment `6b15ddf1045b2d564d256393` as its reviewed baseline: 855 static paths, 63 complete function records and five schedules. It permits four existing static replacements and one new scoped stylesheet, plus only the prepared replacement `tree-swap-plan` archive. All unrelated static bytes, 62 complete unrelated backend records, all five schedules and protected configuration are compared against a fresh full baseline. The new function must retain its runtime, route, bootstrap and other configuration. Publication consumes the exact candidate and source-bound evidence from preparation; it does not rebuild a function or restore a historical deployment.

Actual candidate browser checks and source-bound unsigned transaction evidence are recorded separately. User-facing links use `https://tree-token.xyz/dapp/#swap`. Final deployment and validation records are added after the corresponding checks complete; the implementation document alone does not establish publication.

## Current MystenLabs guidance

The live `MystenLabs/skills` README was checked for this request on December 6, 2026 (America/Chicago), followed by applicable current guidance:

- `frontend-apps/SKILL.md`, `frontend-apps/transactions.md`, and `frontend-apps/queries.md`.
- `ptbs/SKILL.md`, `ptbs/fundamentals.md`, `ptbs/commands.md`, and `ptbs/building.md`.
- `sui-sdks/SKILL.md` and `sui-sdks/typescript.md`.
- Relevant data-access guidance and the installed 2.23.1 SDK documentation for balances, full-check simulation and transaction APIs.

The guidance informed exact integer amounts, atomic transaction composition, checked simulation, finality and version-matched SDK use. The repository's instructions preserve the proven, owner-bound exact-byte wallet flow and pinned dependencies; generic recommendations were not treated as authorization for a wallet rewrite or SDK migration.
