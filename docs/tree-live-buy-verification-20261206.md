# TREE 1 SUI live buy — execution and visibility verified

## Result

The user completed the bounded 1 SUI buy on Sui Mainnet at **December 6, 2026, 1:15:07.414 p.m. America/Chicago** (`2026-12-06T19:15:07.414Z`). The finalized transaction used all four exact required direct TREE/SUI pools. Both the Cetus and Turbos portions appeared in DEX Screener's live transaction tables with the **same exact transaction digest and owner** by the observation at approximately 1:18 p.m. Chicago.

Transaction: [`MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM`](https://suiscan.xyz/mainnet/tx/MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM). Finalized checkpoint: **353,097,099**.

## Executed amounts

| Venue | Input share | SUI spent in swap | TREE received |
| --- | ---: | ---: | ---: |
| Cetus | 5% | 0.05 | 1,854.089305 |
| SuiDEX V2 | 85% | 0.85 | 31,704.951027 |
| SuiDEX V3 | 5% | 0.05 | 1,863.294806 |
| Turbos | 5% | 0.05 | 1,828.601165 |
| **Total** | **100%** | **1.00** | **37,250.936303** |

Actual net gas: **0.005376807 SUI**. Total wallet SUI debit: **1.005376807 SUI**. The transaction gas budget was **0.006564708 SUI**, distinct from the actual net gas charged. The sum of enforced minimum TREE outputs was **36,878.426941 TREE**. The four event outputs sum exactly to the user's TREE balance increase.

Aftermath received no allocation in this transaction. Both Aftermath paths remain optional under the published policy; their absence here does not represent a missing required venue.

## On-chain evidence and method

The official Sui Mainnet gRPC endpoint `https://fullnode.mainnet.sui.io:443` was queried read-only using the project's existing `@mysten/sui` 2.23.1 SDK. The response was captured at `2026-12-06T19:18:30.153Z`. Mainnet chain identity, successful status, finalized checkpoint and timestamp, sender/gas owner, transaction bytes, balance changes, events, object types and finalized pool writes were checked. An independent review derived the transaction digest from the returned BCS bytes and matched it to the user's screenshot.

All four exact pool objects are mutable inputs, are consumed by the matching swap calls, and are written in the successful transaction effects. Cetus, Turbos and V3 events identify their pools directly. The V2 Swap event has no pool identifier, so the verification binds it to the exact V2 pool at transaction input 14, consumed by command 15 with SUI/TREE type arguments, together with the matching object type and finalized mutation. These indices are zero-based.

The transaction contains 35 commands and six events: four swap events, a V2 reserve-sync event and a V3 repayment event. Neither optional Aftermath pool appears among the transaction inputs or mutations.

The actual gas calculation is `100000 + 29343600 - 24066793 = 5376807 MIST`. The owner's SUI balance change is exactly negative purchase input minus net gas; TREE balance increase equals the sum of all four swap outputs.

## Transaction-specific DEX Screener verification

Both live transaction tables were inspected. For each, the buy row's sender link matched the screenshot wallet, and its transaction link pointed to the exact digest above.

- [Cetus TREE/SUI](https://dexscreener.com/sui/0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355): Buy, displayed **0.05000 SUI**.
- [Turbos TREE/SUI](https://dexscreener.com/sui/0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee): Buy, displayed **0.05000 SUI**.

This verification comes from the actual transaction row links. The existence of pair pages, aggregate buy counts and API snapshots alone were not used as proof of transaction-level indexing. DEX Screener's displayed token amounts have its own formatting; the exact output table above comes from the on-chain events. The approximately three-minute age at observation is not a measured indexing latency or a future latency guarantee.

## UI status and limits

At the time of this execution audit, the receipt UI explicitly verified and labeled **Cetus activity**. The all-four verification in this report was performed separately against the finalized transaction. The UI's text **DEX Screener indexing has not been verified** accurately described what the application itself checked; the external verification recorded here did not automatically change that UI.

**Subsequent receipt update:** at 4:28 p.m. America/Chicago on December 6, the [four-pool receipt release](tree-four-pool-receipts.md) added per-pool on-chain verification and a read-only refresh for the existing confirmed receipt. It used this same finalized buy; no additional purchase or developer sell was required. Automatic DEX Screener indexing verification remains outside the application.

This result establishes one actual 1 SUI buy and visibility on the two requested indexed pools. It does not establish SuiDEX indexing, a live four-pool sell, execution at arbitrary trade sizes, or future availability/indexing. Existing live limits remain exactly 1 SUI buys and 10,000 TREE sells with separate user approval. No code, deployment or limit was changed by this audit. The user signed and submitted; the verifying agents did neither.

## Evidence files

- [Official mainnet response](tree-live-buy-mainnet-receipt-20261206.json)
- [Independent event and balance audit](tree-live-buy-onchain-audit-20261206.json)
- [Exact DEX Screener row and link evidence](tree-live-buy-dexscreener-20261206.json)

The response SHA-256 is `14edec3f485e65f15ed608cf65bb92db68394e68ebe717623663708fb10d1b26`.

## Current MystenLabs guidance

The [current README](https://github.com/MystenLabs/skills) was fetched live for this request. Relevant current guidance read was `accessing-data/SKILL.md`, `accessing-data/grpc.md`, `accessing-data/use-cases.md`, `accessing-data/indexers.md` and `sui-networks-gas/SKILL.md`. Its point-read guidance informed the gRPC receipt check and the distinction between finalized chain execution and a third-party indexer's observation. The existing SDK pin was preserved.
