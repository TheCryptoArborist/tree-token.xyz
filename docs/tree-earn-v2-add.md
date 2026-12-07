# V2: add both tokens or Zap one token

## Approved scope

The main Earn workspace at `https://tree-token.xyz/dapp/#earn` gains two choices
inside **Classic liquidity · V2**: **Add both tokens** and **Zap one token**.
The user explicitly requested the two-token choice for V2. This change does not
extend the new-position flow for V3 or change its existing transactions.

Both-token mode accepts SUI and TREE already held by the connected wallet.
Editing either amount calculates the matching amount from the live, verified
SuiDex V2 pool reserves. It does not swap either token. The primary action
performs unsigned validation internally, then requests one wallet approval for
the direct liquidity deposit. The resulting receipt reports the actual amounts
and the newly created LP object, rather than treating a quote as a final balance.

After confirmation, **Stake LP for farm rewards** is a separate, explicit
action. It is bound to LP created by that deposit and has its own wallet
approval. The user may keep the LP unstaked. An uncertain transaction result is
reconciled before another action is allowed; it must never cause a blind repeat
of a deposit or stake. Rejection, input changes and account changes invalidate
the pending operation.

The optional farm stake displays the verified current deposit fee and LP amount
that will be credited before requesting approval. A fresh Mainnet read on
December 7, 2026 found `deposit_fee = 200` basis points (2%) on farm pool object
`0x7c946f3be9263e478cf662dfb3a59892f7658eb66d7cf115eb96392d35de7d66`,
version `1133659509`. This is the existing farm's LP staking fee; it is relevant
when the user chooses to stake. The interface reads current terms rather than
hard-coding that observation. It checks again before approval and reports the
actual credited LP and collected fee from finalized events. The existing stake
interface has no maximum-fee argument, so the UI does not promise a contract
fee cap. If terms change before execution, the receipt reports the actual fee.

The [SuiDex V2 farm source](https://github.com/Suidex-V2/suidex-v2-contracts/blob/main/sources/suifarm.move)
was checked against the deployed interfaces and current configuration. Its
`Staked.amount` is the credited amount after the deposit fee; `FeesCollected`
records that fee. Receipt validation reconciles both with the exact new LP
submitted to the farm.

The original Zap nodes and event listeners remain intact. The new choice uses
the existing shared wallet integration and pinned Sui SDK. Balances are unknown
until they have been read successfully; MAX reserves SUI for network gas.
Technical details remain secondary to the amount fields and primary action.

## Preservation boundary

The captured baseline is the ready, locked deployment
`6b17354e07f1ec38e8c7e3cf`: 900 static paths, 63 complete backend records and five
schedules. The stored main document SHA-1 is
`e4755d6440a580e7a07bde7e059d17492e4f6589`.

The candidate replaces only `/dapp/index.html` and
`/dapp/earn-main/workspace.js`, and adds `/dapp/earn-v2-add.js`,
`/dapp/earn-v2-add.css` and `/dapp/earn-v2-add-core.js`. Expected inventory is
903 static paths, with 898 existing paths preserved exactly. The complete
backend records, schedules, runtime settings, original transaction modules,
wallet integration, dependency lock and unrelated application panels are
preserved. The frozen main document is a release input, not an instruction to
rebuild the historical root snapshot.

## Verification required before publication

The release requires exact-source behavior tests, fresh unsigned Mainnet
deposit evidence, complete inventory comparison and actual hosted browser
checks at mobile and desktop widths. Browser checks cover both choices,
matching token amounts, honest disconnected balances, keyboard operation,
original Zap node preservation and the existing main dApp navigation.

Publication is bound to that reviewed candidate and its immutable evidence.
A control commit may change only the browser-review record. All queued Git
deployments must be terminal before publication. The ready, locked canonical
deployment and complete inventories are checked again after publication.
Unsigned simulation and disconnected browser checks are not a funded deposit
or a live staking test. No assistant requests a signature or submits funds.

## Current guidance used

The current `MystenLabs/skills` README and applicable files were fetched live
on December 7, 2026. Relevant files are `frontend-apps/SKILL.md`,
`frontend-apps/non-react.md`, `frontend-apps/transactions.md`, `ptbs/SKILL.md`,
`ptbs/building.md`, `sui-sdks/SKILL.md`, `sui-sdks/typescript.md` and
`accessing-data/SKILL.md`. APIs are checked against the installed
`@mysten/sui` version 2.23.1. This feature does not authorize an SDK upgrade or
a replacement wallet client.

## Release status

Implementation and validation are in progress. Publication evidence will be
recorded after the candidate passes its gates and the canonical site is verified.
