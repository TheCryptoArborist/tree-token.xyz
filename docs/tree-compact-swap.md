# Compact TREE swaps

## Purpose and scope

The main swapper at <https://tree-token.xyz/dapp/#swap> keeps its existing four-pool routing and checked execution while reducing the steps and visible detail before a purchase. With a connected wallet and a valid amount, unsigned preparation runs automatically. The primary **Swap** action uses the current prepared transaction and requests the user's wallet approval. It must never sign or submit merely because the user typed an amount, opened a route comparison, changed tabs or restored a wallet connection.

**Route** opens an accessible comparison dialog. The selected allocation appears first, followed by the router's other sampled allocations for the same input. Quoted output and measured network costs are distinct. Before a wallet-specific cost comparison, each row says its network cost has not been measured. The display does not claim that its finite candidate set covers every possible allocation, and it offers no route-selection or participation controls.

Swap details, balance options, allocation internals, pool coverage and transaction receipt details are collapsed initially. A concise receipt summary remains separate from the expanded proof and transaction links. The standalone bounded preview keeps its existing interface and permissions.

The main swap inherits the Command Center's shared dark blue/black surfaces, white text, muted gray labels and cyan highlights. Its primary action uses the same green-to-teal gradient as Limit. The comparison dialog and receipt use that shared palette too; the separate preview's forest-green and muted-gold theme is not carried into the main tab. Theme changes are scoped to `#treeNormalSwap`, leaving the other tabs and shared styles unchanged.

Every executable main-page swap still requires the exact direct TREE/SUI pools on Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Aftermath via BOOM and SHOCK is available but optional. Fixed 1% slippage, current quote expiry, exact owner-bound prepared bytes, four-pool verification and explicit wallet approval remain enforced by the protected execution modules.

## Protected production baseline

This release starts from ready, locked deploy `6b1622de30b73fecc51ad747`, published at `2026-12-07T03:18:33.259Z`, with **856 static paths, 63 functions and five schedules**. Repository baseline is `a11cdcdef30d853fbe4d02ca573070f2c0c2d52e`. The source main HTML hash is SHA-1 `d86c8d6671713243206e912f9ef962036a9fb926`.

Only these public assets are in scope:

| Public path | Source | Action |
|---|---|---|
| `/dapp/index.html` | `production/normal-swap-static/index.html` | Replace only the swap section and its two entry cache queries |
| `/dapp/swap-main.css` | `dapp/swap-main.css` | Replace scoped main-swap styling |
| `/dapp/swap-preview/app.js` | `dapp/swap-preview/app.js` | Replace shared UI with main-only automatic preparation and compact presentation |
| `/dapp/tree-swap-comparison.js` | `dapp/tree-swap-comparison.js` | Add the read-only candidate comparison renderer |

The resulting inventory is **857 static paths**. The release retains every unrelated static path and all 63 complete backend/provider/runtime records, all five schedules, protected settings, environment record identities and snippets. The existing `tree-swap-plan` package stays SHA-256 `1dc9aec656f34d777f8f53aa8e3a202b52cb9d92d052f053c6a63578e12cfc0f`.

The wallet integration, transaction controller, split transaction builder, measured-gas routing module, receipt verifier, preview HTML/CSS, dependency lock and Netlify configuration remain byte-for-byte protected. There is no backend build, package upload, SDK migration or new on-chain deployment.

## Evidence boundaries

### Isolated UI behavior

`scripts/validate-tree-compact-swap-behavior.mjs` runs the focused UI and comparison test suites from an exact clean committed source. The tests use synthetic DOM/API/controller/wallet modules, and the runner blocks outbound host networking. Evidence records the source commit, each relevant file's SHA-256, TAP digest, test names, timing and complete pass/fail totals. It explicitly says that no live wallet or mainnet simulation was tested.

This evidence covers automatic preparation and UI state transitions without spending funds. It must demonstrate that preparation itself makes no wallet approval request; superseded or expired work cannot become current; a deliberate Swap click uses the current prepared review; hidden, signing and pending states do not start new automatic work; retry work is bounded; and the standalone preview keeps its separate behavior. These are application behavior tests, not proof of a new transaction or wallet-provider warning status.

### Actual candidate browser

`scripts/validate-tree-compact-swap-browser.mjs` opens the immutable candidate at 375px and 1280px. It requests ordinary 1.25 SUI buy and 12,500 TREE sell quotes, verifies original freshness and exact core-pool policy, and compares every displayed candidate output with the real GET response. Requests are paced, and only well-formed temporary core-pool availability failures may receive a bounded refresh.

The browser check inspects the compact default state, one-line outputs, collapsed swap details, Route dialog content and viewport bounds, Escape/close focus return, V3 shared-workspace mounting and the preserved standalone preview. Its receipt check is limited to the initially closed disclosure; it does not claim to inspect a user's saved receipt. No wallet is connected, and no simulation, signature or transaction is requested in this actual browser check. Mocked execution behavior remains separate evidence.

The existing successful normal-swap unsigned acceptance and prior user-approved four-pool buys remain historical evidence for the unchanged execution modules. This static presentation release does not require another funded acceptance matrix or ask the user to sell TREE.

## Release and publication controls

The new tooling is `scripts/release-tree-compact-swap.mjs`, `scripts/tree-compact-swap-control.mjs` and `.github/workflows/tree-compact-swap.yml`.

Preparation waits for every queued Git build to finish, captures the full current live inventory and configuration, verifies protected source/delivery hashes, and creates one new static candidate. It reuses all existing function digests and complete provider/runtime configuration. Any requested function, edge or server upload is rejected. Only the four scoped static assets can be uploaded. The complete prepared inventory and source-bound isolated behavior report are archived together; actual browser evidence is a separate artifact.

Publication requires a successful preparation run for the exact source, an unexpired artifact with the exact GitHub ZIP digest and an actual review of that same candidate. The control commit may change only `docs/tree-compact-swap-browser-review.json`. Publication checks out the reviewed source, validates the artifacts and preserved inventory again, waits for all builds, and locks only the new reviewed candidate. It neither rebuilds nor uploads files during publication and never unlocks or restores a historical deploy. Canonical delivered assets and the published ID/lock are verified afterward. A candidate-bound read-only audit is available if an acknowledged publication needs later inspection.

The preparation marker is `[prepare tree compact swap] [skip netlify]` with `Tree-Compact-Swap-Expected-Deploy: 6b1622de30b73fecc51ad747`. The separate publication control uses `[publish tree compact swap] [skip netlify]` and one `Tree-Compact-Swap-Release:` JSON line binding source commit, baseline, candidate ID, successful preparation run, artifact ID and artifact ZIP SHA-256. Publication status is established by the final release record and canonical audit linked below.

## Current guidance consulted

The live [MystenLabs skills README](https://github.com/MystenLabs/skills/blob/main/README.md), [frontend-apps/SKILL.md](https://github.com/MystenLabs/skills/blob/main/frontend-apps/SKILL.md), [frontend-apps/transactions.md](https://github.com/MystenLabs/skills/blob/main/frontend-apps/transactions.md) and [frontend-apps/limitations.md](https://github.com/MystenLabs/skills/blob/main/frontend-apps/limitations.md) were checked for this change. Relevant guidance keeps wallet signing tied to a deliberate action, distinguishes successful finalized execution from a returned digest, and separates wallet-dependent work from disconnected state. The project's established pinned wallet/SDK integration and checked-byte handoff remain authoritative for this narrow UI change; generic examples do not authorize replacing them.

The current Netlify deployment guidance was also read. This release retains the project's protected manual-preservation process, a locked production deployment, complete inventory checks and `[skip netlify]` controls.

## Published release

The exact reviewed candidate `6b1631a2c93863bc27049226` was published and locked at `2026-12-07T04:21:07.669Z` (10:21 p.m. America/Chicago, December 6, 2026). Application source is `76e2bbc1879a71cb950092606c99f3d335b91394`; the control-only browser review commit is `a46ac683b82829c6f3b978a966c76458a4518f1d`. [Preparation run 47747202684](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47747202684) and [publication run 47748509451](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47748509451) both completed successfully. The delivered entry remains <https://tree-token.xyz/dapp/#swap>.

Publication retained 853 unrelated static paths and all 63 complete function records, five schedules and protected configuration, resulting in 857 total static paths. The three replaced assets and one new renderer are the exact scope listed above. The quote function and protected execution modules were neither rebuilt nor replaced. An independent authenticated comparison after publication again found every complete backend record, schedule and ten deployment runtime fields equal to the preparation baseline.

### Recorded evidence

| Evidence | Result and identity |
|---|---|
| Source binding | 37 paths; source fingerprint `80ed34e69b8c9b295480fe52641268c06b158188e2f32b371dfc4feec1d26008` |
| Isolated behavior | 100/100 tests, no failures or skips, 22 bound files; JSON fingerprint `0bc7cfc701b9d889225046d251306b68e187578150d4d3d2e5148ff01789b71c` |
| Release controls | 23/23 release, control and browser-quote helper tests |
| Actual candidate browser | All 19 checks passed at 375px and 1280px; five fresh quote cases passed on their first attempts |
| Candidate artifact | `16029050860`; ZIP SHA-256 `8cf4cd88be4b072edc7583426348f18b55a7c19fe64a36edcaeff70bde72cd5b` |
| Behavior artifact | `16028750967`; ZIP SHA-256 `d2dd140ad2cc2b7c9f362cf1f175f60f8ba8de621919b6e288832875777284e7` |
| Browser artifact | `16028358184`; ZIP SHA-256 `fd18c617a3cc257e9b9add5ac1d37e3f38d2526b7a2b55c929a812d41d3d480d` |
| Final publication artifact | `16028683566`; ZIP SHA-256 `561809b4c6d0df0a7f1ea2a4908e6790f561dedeeb530c299b18f361864f2e83`, 102,125 bytes |

The actual canonical desktop review at `2026-12-07T04:22:43.285Z` observed a 1.25 SUI buy quote for 46,330.100405 TREE. Its selected allocation used Aftermath via SHOCK 10%, Cetus 5%, SuiDEX V2 5%, SuiDEX V3 75% and Turbos 5%. Route opened a four-candidate comparison whose output rows matched the observed quote candidates. Network costs were explicitly unmeasured while disconnected. Trade, receipt, allocation and coverage details remained collapsed initially; closing the dialog returned focus to Route. The observed main surfaces used the shared navy/cyan palette and the Limit green-to-teal action gradient. These values describe that observation, not a future quote.

No actual wallet was connected, signature requested or transaction submitted for this presentation release. Automatic unsigned preparation, race cancellation, signing-state pauses and the exact deliberate handoff were established by the separately labeled isolated tests. This release makes no new claim about Slush warnings, a real wallet-provider flow, a new live transaction or DEX Screener indexing. No additional buy or TREE sale was required.

The [complete release record](../production/tree-compact-swap-release-20261206.json) retains the full delivered static inventory, exact artifact provenance, behavior totals and browser quote attempts. The [candidate review](tree-compact-swap-browser-review.json), [canonical browser review](tree-compact-swap-canonical-validation.json) and [independent backend audit](tree-compact-swap-canonical-backend-audit.json) record their separate evidence boundaries. Future releases must capture this new complete live baseline rather than using an older snapshot.
