# Follow-up TREE live buy and mobile receipt verification

## Result

The user-provided phone screenshot shows **Test swap confirmed**, **4 of 4 verified**, and readable individual Cetus, SuiDEX V2, SuiDEX V3 and Turbos rows on `tree-token.xyz`. Each row shows its executed amounts and input share. The transaction digest is different from the earlier 1 SUI buy, so this is evidence of a subsequent live buy and its new receipt, rather than evidence that the older cached receipt was refreshed.

An independent read of the official Sui Mainnet gRPC endpoint verified transaction `3Ue3tcbUxP1RthnhsbmfsLao3kuDmyG4mKT1fu9Wrkx1`, finalized at checkpoint **353,157,875** on **December 6, 2026 at 5:08:45.675 p.m. America/Chicago** (`2026-12-06T23:08:45.675Z`). Its sender, gas owner, exact pool objects, swap calls, events, pool writes and balance changes match the screenshot. The digest derived from the returned transaction bytes matches the displayed digest.

| Pool | Input share | SUI spent | TREE received |
| --- | ---: | ---: | ---: |
| Cetus | 5% | 0.05 | 1,854.076813 |
| SuiDEX V2 | 15% | 0.15 | 5,590.673942 |
| SuiDEX V3 | 75% | 0.75 | 27,949.264283 |
| Turbos | 5% | 0.05 | 1,828.548089 |
| **Total** | **100%** | **1.00** | **37,222.563127** |

Net gas was **0.006364708 SUI**, making the total owner debit **1.006364708 SUI**. The four TREE outputs sum exactly to the owner's balance increase. All four output coins were merged and transferred to the owner. The transaction-enforced minimum output summed to **36,850.337498 TREE**. Both optional Aftermath paths were absent from this transaction.

## What this closes

The updated four-pool confirmation panel is now observed on the user's phone with a real finalized buy and independently matching amounts. The mobile receipt check is complete. No further purchase or developer sell is required for this check.

This observation does not expand the live trade limits or change the main swapper. It does not verify third-party indexing for this new transaction, arbitrary trade sizes, a live sell, or the older receipt refresh flow. The screenshot correctly discloses that DEX Screener indexing is not checked automatically and provides both pair links. No UI defect requiring an application change was found in the supplied screenshot.

## Method and evidence

The read-only audit used the existing `@mysten/sui` **2.23.1** SDK. It did not access the user's pretrade reviewed plan or fabricate a replacement plan. SuiDEX V2's event does not carry a pool ID, so its proof binds the typed event to the exact mutable pair input, matching typed call, pair object type and finalized write. No wallet connection, simulation, signature or transaction submission was performed by the agents.

- [Official mainnet response](tree-live-buy-followup-mainnet-receipt-20261206.json)
- [Independent on-chain audit](tree-live-buy-followup-onchain-audit-20261206.json)
- [User screenshot observations and source hash](tree-live-buy-followup-mobile-20261206.json)
- [Published receipt implementation](tree-four-pool-receipts.md)

The current [MystenLabs skills README](https://github.com/MystenLabs/skills) and applicable `accessing-data/SKILL.md` and `accessing-data/grpc.md` were fetched live for this check. Their point-read guidance informed the official gRPC retrieval. No dependency, runtime, application or deployment changed.
