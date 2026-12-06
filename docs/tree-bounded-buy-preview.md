# Bounded 1 SUI TREE buy

## Purpose and scope

The user successfully simulated a 10 SUI buy in their connected wallet and authorized a small live buy to verify actual purchase activity. This extension enables **exactly 1 SUI to TREE** in the existing preview, alongside the existing **exactly 10,000 TREE to SUI** test. Both require the direct TREE/SUI pools on Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Aftermath via BOOM and SHOCK remain optional.

The user-facing entry is **https://tree-token.xyz/dapp/swap-preview/?test=buy-1-sui**. That query selects Buy TREE and 1 SUI only. It never connects a wallet, prepares a transaction, signs or submits automatically. The ordinary preview entry retains its existing sell default. Every other amount remains available for quote and unsigned simulation.

## Execution contract

| Scope | Input | Output | Execution ID |
| --- | --- | --- | --- |
| Buy test | 1 SUI (`1000000000` raw) | TREE | `tree-buy-1-sui-v1` |
| Existing sell test | 10,000 TREE (`10000000000` raw) | SUI | `tree-sell-10000-v1` |

Both use schema 3, `wallet-test`, Sui Mainnet, the canonical origin, 1% slippage, the existing four-pool policy and a separate wallet approval. Direct Cetus participation must be at least 5% of input and at least 0.01 SUI on the SUI side: input for the buy, output for the sell. The existing 5% allocation grid, 0.5% gross output-loss ceiling, freshness, exact-input and minimum-output checks remain enforced. Optional Aftermath paths may be omitted after gas comparison; required direct pools may not.

The browser refreshes the automatic candidate quote, measures eligible candidates for the connected owner, and passes the winning exact bytes once to the preparation controller. The final review uses the original quote expiry. Approval is a separate gesture; changed wallet/account/network, changed input, expired quote or different signed bytes invalidates the preparation. The implementation does not upgrade the SDK or change the shared wallet integration.

Buy and sell attempts share the unchanged pending-storage key and broadcast lock, so an unresolved submission blocks another trade in either direction. Pending records store the appropriate execution ID and are bound to the exact pair and amount. Historical sell attempts remain recoverable, including the old policy only for previously persisted sells. The direct Cetus event check uses `atob: false` for the buy and retains `atob: true` for the sell. Review and receipt amounts use the correct SUI/TREE decimals and labels.

## Validation before publication

The combined implementation run passed **183 focused tests**, including backend routing, exact scopes, the strict transaction builder, gas comparison, controller and browser flow. The 387-file feature preview build passed. Archived backend source parity passed for 38 source-built functions and five schedules. The new buy preparation also passed checked unsigned mainnet validation: four candidate measurements and an exact winning-byte controller simulation. The simulated buy retained all four pools, including a direct Cetus buy event with the expected sender, direction and amount.

The public fixture's local result was 37,250.936303 TREE for 1 SUI, with 0.004388906 SUI estimated net gas. It is timestamped evidence, not a quote for the user to sign. [Full local preparation report](tree-buy-wallet-test-validation-20261206.json) records the exact-byte handoff, original expiry, pool allocations, simulation event, SDK pin and zero sign/execute/lock calls. The recorded source commit is the pre-change parent; controller and validator hashes identify the tested working files. Release preparation separately repeats validation from its immutable committed source.

Independent source reviews found no blocking issue in the UI/backend scope or controller/validator changes. Actual signing by the user's wallet, a finalized buy receipt, all four live pool events and external chart indexing remain observational checks after the user approves the live test. This work does not claim a completed purchase or verified indexing.

## Release preservation

The release uses newly captured current production inventory, preserves every unrelated static path and complete backend/runtime/provider record, all schedules and protected configuration, and replaces only the preview HTML, preview app, isolated test controller and existing GET-only quote function. The main swapper, shared wallet, provider integrations and dependency locks are outside this change.

The prepare stage uploads a new immutable candidate and retains the exact quote-function ZIP and full inventory binding. Publication requires successful preparation, actual candidate browser review, the same source and bytes, and terminal Git builds before the lock switch. Canonical verification follows publication. Failed publication acknowledgements must be reconciled by exact-candidate read-only audit rather than blindly republishing.

## Release verification pacing

Two prepare runs stopped safely before publication, with unchanged application source between them:

| Prepare run | Source | Candidate | Failed check |
| --- | --- | --- | --- |
| `47685338707` | `5d63655214e55a22b97107ca445d460034ffdef8` | `6b15a96d28372c7023537ea3` | Final 10,000 TREE wallet-test sell; SuiDEX V2/V3 unavailable on all three GET attempts |
| `47685904094` | `cfc90a2a824ca84de757914b499c44885618369d` | `6b15aabbaa67a821a49c934b` | The same final sell check, after the preceding buy/sell checks passed |

Both runs passed the fresh 15 directional, five bounded-sell and five bounded-buy checked simulations. After the first failure, sequential read-only candidate and canonical checks recovered without code or configuration changes: the 1 SUI automatic buy and the exact wallet-test sell succeeded with all four required pools, and the direct legacy sell returned SuiDEX V2, SuiDEX V3 and Turbos without warnings. Neither failed run is valid publication provenance.

The repeated position in the request sequence suggests sensitivity to request bursts; an HTTP 429 or a specific upstream quota was not observed. Each tested full-grid quote starts twenty legacy venue requests. Five successive successful quote sweeps therefore produce about one hundred upstream SuiDEX requests before the final sell sweep. The protected legacy handler does not cache these requests, and preserves independent Turbos results when SuiDEX quotation fails.

Only the release verifier is paced: full quote sweeps start at least twenty seconds apart, including automatic quotes, the legacy comparison, wallet-test quotes and retries. A fully validated unavailable response waits thirty seconds before the next attempt; the existing maximum of three attempts remains. Invalid or malformed responses fail immediately. Each pause is at most thirty seconds. Persisted start times carry the spacing across verification/publication calls and candidate/canonical checks, and the artifact records every sweep's timing and every validated attempt. All quote inputs, freshness checks, required-pool policy, successful-quote gates, deployment guards and user-facing behavior are unchanged. The production handlers and provider code are not modified by this pacing change.

## Current guidance

The current [MystenLabs skills README](https://github.com/MystenLabs/skills) was fetched live for this request. Applicable current files read by implementation/review agents include `ptbs/SKILL.md`, `ptbs/building.md`, `ptbs/commands.md`, `ptbs/fundamentals.md`, `frontend-apps/SKILL.md` and `frontend-apps/transactions.md`. The Netlify deployment skill and the repository's current `AGENTS.md` and newest `production/README.md` section informed the release workflow. Guidance was applied against the existing browser SDK 2.23.1 pin; no dependency migration or new wallet integration was introduced.
