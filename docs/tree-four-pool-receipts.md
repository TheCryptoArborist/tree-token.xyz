# Four-pool TREE receipt verification

## Published result

The update is live on the [canonical TREE preview](https://tree-token.xyz/dapp/swap-preview/?test=buy-1-sui). Deployment `6b15ddf1045b2d564d256393` was published and locked on **December 6, 2026 at 4:28 p.m. America/Chicago** (`2026-12-06T22:28:01.982Z`). Its application source is `059f0f06a16d2010179d661cb9c8569de7433e20`; publication control is `48f859521116643e2e6ad1e9925f6c2bf841da14`.

[Preparation](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47708601516) and [publication](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47710151095) succeeded against the same immutable candidate. Publication verified the canonical delivered bytes, 855 static paths with 850 unrelated paths preserved, all 63 complete function records, five schedules and protected settings. An independent authenticated API comparison confirmed the ready/locked published deployment and unchanged complete backend records and runtime configuration. The actual canonical page opened Buy TREE / 1 SUI with **Connect wallet to review** and separate approval unavailable before review.

The [isolated receipt layout run](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47709885439) passed all four complete/legacy cases at 375px and 1200px with no horizontal overflow. These were labeled static fixtures rendered from the exact application source, recorded finalized buy evidence, unchanged CSS and original page nesting. They did not connect a wallet or execute application scripts. Actual candidate and canonical desktop reviews were performed separately. The user's browser cache was not accessed.

Release evidence: [complete release record](../production/tree-receipt-preview-release-20261206.json), [source-bound mainnet acceptance](tree-receipt-preview-validation-20261206.json), [receipt layout checks](tree-receipt-layout-validation-20261206.json), [candidate review](tree-receipt-preview-browser-review.json), [canonical browser observations](tree-receipt-canonical-validation.json) and [independent backend audit](tree-receipt-canonical-backend-audit.json).

**Follow-up phone confirmation:** the user's subsequent 1 SUI buy at 5:08 p.m. America/Chicago displayed all four verified pool rows in the updated receipt. Independent mainnet reads matched its 37,222.563127 TREE output, 0.006364708 SUI net gas and 5% Cetus / 15% V2 / 75% V3 / 5% Turbos allocations. The [follow-up audit](tree-live-buy-followup-verification-20261206.md) closes the phone receipt check. It is a different transaction from the earlier buy; it does not assert that the older saved-receipt refresh was exercised or that the new transaction was observed on DEX Screener. No further buy or developer sell is required for this check.

## Purpose

The completed 1 SUI buy already used Cetus, SuiDEX V2, SuiDEX V3 and Turbos, but the preview confirmation panel recorded only its Cetus-specific proof. This update verifies and displays the actual execution of each required direct TREE/SUI pool. The user does not need to sell TREE or repeat the purchase to validate this change.

The existing saved receipt can be upgraded with **Check all pool activity**. This reads the saved transaction digest on Sui Mainnet, retains its original transaction bytes and reviewed plan, and adds the four-pool proof. It does not connect a wallet, request a signature, or submit another transaction. If a refresh fails, the confirmed receipt stays confirmed and available for another read-only check.

## Verified evidence

The controller requires the exact transaction sender and gas owner, successful effects, original transaction bytes, digest, finalized checkpoint and timestamp before recording a confirmed receipt. The new verifier then checks each direct pool against its saved allocation:

- The exact pool object is a unique mutable shared input and has a matching shared-object write.
- A matching typed swap call uses that pool at the correct argument position.
- Exactly one matching swap event proves the direction, input, output and applicable sender or recipient.
- The actual input equals the reviewed input; the actual output satisfies that leg's minimum.
- Required-pool outputs reconcile with the owner's received amount, accounting for gas when output is SUI.

SuiDEX V2's swap event has no pool identifier. Its proof is therefore bound to the exact SUI/TREE typed call and corresponding mutable pool input and write. A venue name alone is insufficient. Partner-token bridge events cannot stand in for any required direct TREE/SUI pool.

The same four-pool checks run in the existing fully checked unsigned preparation before a swap can be approved. Simulation proof is never presented as a finalized on-chain receipt. Missing, duplicated or mismatched evidence prevents a complete verification claim and never triggers another submission automatically.

## Presentation and compatibility

Confirmed receipts show Cetus, SuiDEX V2, SuiDEX V3 and Turbos with each pool's actual input/output, share of the swap input, pool link, and **Verified on-chain** status. Units and direction come from the saved transaction, even if the form currently displays the opposite direction.

Previously confirmed current-policy receipts remain readable without the new proof and expose the read-only refresh. Historical single-Cetus policy receipts remain compatible and retain their historical, narrower claim. Failed transactions cannot display a completed swap or any four-pool proof.

Aftermath via BOOM and SHOCK remain optional. Their presence is identified separately; the new four-pool verification does not claim to individually verify optional Aftermath activity. Both Cetus and Turbos DEX Screener pair links are available, with explicit text that the app does not automatically check third-party indexing. The separate earlier observation that the user's one completed buy appeared on both pages is not a guarantee about another transaction.

## Validation and limits

The combined local run passed **161 focused tests**, including real-receipt verification, malformed proof rejection, both swap directions, legacy cache migration, failed refresh preservation, pending-state recovery, release controls and preview build inventory. The preview build adds the new receipt module.

Read-only mainnet acceptance replays the already finalized transaction `MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM`, verifies its four pools and reproduces the disconnected-wallet cache upgrade using an explicitly reconstructed test fixture. It also prepares one fresh 10,000 TREE sell with actual coins belonging to the established public project fixture owner and full simulation checks enabled. This sell remains unsigned and unsubmitted. Signing, execution and broadcast-lock entry points are guarded; all counters must remain zero.

The fixture cache is not the user's browser storage. The sell simulation is not a live sell. Neither test establishes unrestricted execution at all trade sizes. The existing bounded live scopes remain exactly **1 SUI buys** and **10,000 TREE sells**, each with separate user wallet approval; all other amounts remain simulation-only. The developer is not asked to perform a live sell.

## Release scope

Only these static assets are delivered:

1. `/dapp/swap-preview/app.js`
2. `/dapp/swap-preview/index.html`
3. `/dapp/swap-preview/styles.css`
4. `/dapp/tree-swap-test.js`
5. `/dapp/tree-swap-receipt.js` (new)

The release captures the complete current production inventory, adds one path, and preserves every unrelated static asset, all 63 complete backend/provider/runtime records, five schedules and protected configuration. No backend package is rebuilt. The shared wallet, transaction builder, routing, gas comparison and dependency pins are unchanged.

Preparation binds fresh acceptance evidence to the exact source and runtime file hashes, produces a new immutable candidate, and verifies delivered bytes and inventory. Publication separately requires actual candidate review, source-bound receipt presentation checks, a successful preparation artifact, and all queued Git builds reaching a terminal state. It locks only the reviewed new candidate, then verifies the canonical domain and complete inventory. The user-facing preview remains on **tree-token.xyz**.

## Current MystenLabs guidance

The current [MystenLabs skills README](https://github.com/MystenLabs/skills) was fetched live for this request. Applicable guidance read was `accessing-data/SKILL.md`, `accessing-data/grpc.md`, `frontend-apps/SKILL.md`, `frontend-apps/transactions.md`, `frontend-apps/queries.md`, `ptbs/SKILL.md`, `ptbs/fundamentals.md` and `ptbs/commands.md`. The point-read guidance informed official gRPC receipt retrieval; transaction guidance informed checked simulation and separation of preparation, wallet approval and finality. The existing `@mysten/sui` 2.23.1 browser pin was preserved.
