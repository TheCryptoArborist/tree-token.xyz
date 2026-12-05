# TREE wallet test preview

This iteration prepares a user-approved real-swap test at [tree-token.xyz/dapp/swap-preview/](https://tree-token.xyz/dapp/swap-preview/). The bounded test sells exactly **10,000 TREE for SUI** with 1% slippage. Routing remains automatic. The customer has no participation percentage or DEX selector. General SUI/TREE quotes and unsigned simulations remain available.

The test preview is published on the canonical address in ready, locked deploy `6b138ed86bb695eaf2d5a5d7`, published at `2026-12-05T04:16:56.446Z` from source `a1ea87d3d6dfe079dcf9a630a7d1a6fb907802b1`. [Publication run 47477661147](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47477661147) passed. See [the complete release record](../production/tree-swap-test-preview-release-20261204.json) and [actual canonical browser evidence](tree-swap-test-canonical-validation.json). All 131 focused tests and the preview build passed. No wallet was connected, no signature requested and no real swap submitted during this work; execution and transaction-level Dexscreener indexing remain unverified.

## Why the first test is a sale through Cetus

The preserved production purchase-ingestion function still accepts a single recognized swap call/event and reconciles the whole TREE credit against that event. It cannot currently credit a split buy consistently. The deployed `tree-raffle-ingest-buy` archive was inspected and its SHA-256 matched the complete baseline function record: `a6ecaaf9878391b72c82cd8938009e3f316bf40b66f74f937c367ca9b723bba9`. Older notes describing broader support are not evidence that the current deployed archive has that behavior. This milestone preserves purchase credit, reporting and Telegram functions. A sale avoids representing an unsupported split buy as eligible for purchase credit.

The documented Dexscreener pair API returned the exact direct Cetus TREE/SUI pool during the read-only investigation. The same lookup for the configured direct Turbos pool returned no pair. That observation is limited to the exact queried pool and time; it is not a claim that Turbos is never indexed. The pair API provides aggregate activity, not a transaction-level inclusion proof. The first test therefore requires direct Cetus participation, and its actual digest still needs to be found in the indexed trade list after the user approves a real swap.

The exact test is offered only when the existing automatic selection already satisfies these conditions. It does not replace a better Turbos selection with a worse Cetus trade merely to enable the test.

## Read-only quote contract

`GET /api/tree-swap-plan?mode=wallet-test&tokenIn=...&tokenOut=...&amountIn=10000000000&slippageBps=100` returns schema version 3. TREE has six decimals, so that integer represents 10,000 TREE. The handler rejects buys, different amounts, different slippage, duplicate or extra query parameters, and non-GET methods before invoking the provider.

The response retains the existing automatic quote identity, coverage, baseline comparison, warnings and quote timestamps. Its fixed policy is `tree-visible-5-v1`, with `previewOnly: false` only for this bounded wallet-test mode. Its `execution` record is:

```json
{
  "id": "tree-sell-10000-v1",
  "chain": "sui:mainnet",
  "amountIn": "10000000000",
  "requiredPool": "0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355",
  "requiresWalletApproval": true
}
```

The selected automatic plan must have two complete routes with disjoint pool IDs, at least 5% of total input through the exact direct Cetus TREE/SUI pool, and at least 0.01 SUI of quoted output from that direct Cetus leg itself. It must also retain the automatic policy's maximum 0.5% quoted-output loss against the complete-order single-route baseline before gas. All input, output and per-leg protected minimum amounts use integer arithmetic. If the existing automatic winner fails any test-specific condition, the response is unavailable with a reason. There is no silent baseline fallback.

Schema-2 automatic quotes and schema-1 comparison tooling retain their previous behavior. All six TREE pool families remain eligible in the underlying sampled planner: SuiDEX V2, SuiDEX V3, Cetus, Turbos and both Aftermath routes. It combines at most two complete routes, which can contain multiple hops. Neither a BOOM/SUI bridge event nor a pool-coverage entry substitutes for a direct TREE/SUI swap.

## User review and wallet approval

Real-test preparation and approval are permitted only on `https://tree-token.xyz`. Candidate deployment origins expose automatic quotes and unsigned simulation, with execution unavailable. The shared wallet manager, main swapper, strict transaction builder and SDK pins remain unchanged.

On the canonical page, the user connects a supported Sui mainnet wallet and selects **Review test swap**. This requests a fresh schema-3 quote, independently validates it and the currently authorized wallet account, builds the exact allowlisted transaction with the existing strict builder, and runs a checked mainnet simulation using that owner's actual coin objects. No synthetic input is used in the user flow.

The review shows the actual input, expected output, protected minimum, routes, selected wallet, SDK-selected maximum gas budget, simulated net gas and quote expiry. It is bound to the exact quote, input, wallet/account/chain and UI version. Input edits, wallet events, chain changes, expired quotes and replacement reviews invalidate it.

The separate **Approve swap in wallet** action invokes the official pinned wallet-standard `signTransaction` helper once. The application does not use the existing sign-and-execute adapter or fall back to it. A wallet without the required sign-only capability cannot approve this test. The helper prefers `sui:signTransaction` and supports the standardized legacy sign-only feature through the official compatibility helper.

After the wallet returns, the application compares the signed transaction bytes exactly to the reviewed, simulated bytes. It rechecks the selected wallet, currently authorized account, mainnet chain, context version and quote expiry before submitting. Changed bytes or stale context are rejected without submission. There is no timeout that opens a second signing prompt, and no automatic retry of signing or execution.

This deliberately narrow test uses SDK-built full transaction bytes to enforce that pre-submission equality. Current Mysten frontend guidance generally recommends letting the wallet choose gas and serialize the transaction. This implementation is an explicit exception for an exact-byte reviewed test, consistent with the existing project's prepared-transaction pattern: no gas budget, price or payment is hardcoded; the pinned SDK selects them before checked simulation. A wallet that rebuilds different bytes is rejected. The documentation does not claim that generic frontend guidance endorses prebuilding full bytes for every dapp.

The quote's wall-clock expiry is checked again after signing and before the single broadcast. This does not claim a universal on-chain timestamp deadline across all DEX legs. Per-leg minimum output protections remain in the transaction itself.

## Submission recovery and receipt verification

Before the sole execution request, the application persists public pending metadata, including the reviewed digest, owner and plan. It never persists a signature. If the request times out or the network response is uncertain, the UI keeps the digest pending and offers read-only confirmation checks. Reloading the page recovers that pending record. An unresolved attempt blocks another preparation; there is no automatic resubmission. A resolved success or on-chain failure retains the receipt and allows a fresh, separate review.

Success requires independently fetched, finalized chain data for the expected digest. The wrapper checks the exact transaction bytes, transaction sender and gas owner, successful effects, expected input debit, minimum output and the exact direct Cetus swap event. The event must have the original Cetus `pool::SwapEvent` type, reviewed sender, exact direct pool, TREE-to-SUI direction, exact leg input and sufficient leg output. A Cetus BOOM bridge event cannot satisfy this check. A finalized failed transaction is reported as failed, including gas consequences, rather than a successful swap.

The page can report verified on-chain execution and link the digest and Cetus pair. It must keep Dexscreener transaction indexing marked pending until the actual trade is visible there. Aggregate volume/count changes, an existing pair page or a successful simulation are not proof of that digest's indexing. This sell-only test emits no purchase-credit event.

## Validation

[The read-only wallet-test validation script](../scripts/validate-tree-wallet-test.mjs) exercises the same preparation path with the website's pinned Sui SDK 2.23.1 and an already-public project treasury address as a fixture. Its wallet context is a declared test double; no browser wallet is connected, and the signer is a throwing stub. It performs real quote, coin selection, checked simulation and transaction-byte round-trip checks, without calling approval or execution. See [the timestamped report](tree-wallet-test-validation-20261204.json). Fixture balances and coin layout are not evidence about the user's wallet.

Focused tests cover server scope, automatic selection invariants, browser review invalidation, sign-only capability, changed signed bytes, expiry during wallet approval, account/chain changes, one submission, uncertain-result recovery, receipt identity/finality and direct-pool event validation. Existing automatic routing, planner, strict builder and preview tests remain part of the release gate. No real-trade result is claimed by these tests.

To reproduce read-only verification:

```sh
node --test tests/tree-automatic-routing.test.ts tests/tree-wallet-test-routing.test.ts tests/tree-split-planner.test.ts tests/tree-external-swap-quotes.test.ts tests/tree-split-transaction.test.mjs tests/tree-swap-test.test.mjs tests/tree-swap-preview-ui.test.mjs
npm run build:preview
node scripts/validate-tree-wallet-test.mjs --sdk-root /absolute/path/to/isolated/node_modules/@mysten/sui --out docs/tree-wallet-test-validation-20261204.json
```

Do not use the historical root build as a production package. The isolated SDK root checks the browser pin without changing the dependency lock.

## Canonical release preservation

The reviewed live baseline is ready, locked deploy `6b1387a230b62434d7a4ffea`: 852 static paths, 63 complete function/provider/runtime records and five schedules. The source baseline is `e26eb97897b4cb85eae66ab83d91c17e35b11814`.

The new scoped release replaces only `/dapp/swap-preview/index.html`, `/dapp/swap-preview/app.js`, `/dapp/swap-preview/styles.css` and the existing read-only `tree-swap-plan` function package, and adds `/dapp/tree-swap-test.js`. It preserves all other 849 existing static paths, the other 62 complete functions, all five schedules and protected site configuration. The resulting inventory must contain 853 static paths and 63 functions. The shared wallet, transaction builder, provider, main swapper and dependency lock remain byte-identical.

The dedicated `tree-swap-test-preview` package, control, release and workflow files bind the reviewed source, exact function ZIP, successful prepare run, immutable artifact ID/digest and actual candidate browser evidence. Publication rechecks the live baseline, full candidate and prepared package, waits for queued builds, performs one final scan and publishes only that new candidate. It does not restore an older deploy, unlock production or rebuild protected functions. The final canonical page must be checked in the browser on the user's own domain.

## Current guidance used

The [current MystenLabs skills README](https://github.com/MystenLabs/skills) was checked live for this turn. Applicable current guidance was read from `frontend-apps/SKILL.md`, `frontend-apps/transactions.md`, `frontend-apps/non-react.md`, `frontend-apps/limitations.md`, `ptbs/SKILL.md`, `ptbs/building.md`, `accessing-data/SKILL.md`, `accessing-data/grpc.md` and `sui-networks-gas/SKILL.md`.

Sign-only behavior was also checked against the actual official `@mysten/wallet-standard@0.21.14` package and transaction/client methods against the website's pinned `@mysten/sui@2.23.1`. The root dependency remains Sui 2.26.1. No dependency or shared-wallet migration is part of this release.
