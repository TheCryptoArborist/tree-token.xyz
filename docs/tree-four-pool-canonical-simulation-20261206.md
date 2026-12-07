# Canonical TREE preview: unsigned simulation follow-up

## Result

On December 6, 2026, from **11:41–11:42 a.m. America/Chicago**, fresh quotes from `https://tree-token.xyz/api/tree-swap-plan` passed checked unsigned mainnet simulation for **1 SUI buy, 10 SUI buy, and 10,000 TREE sell**. Every measured winning transaction retained direct allocations to **Cetus, Turbos, SuiDEX V2 and SuiDEX V3**. Both Aftermath paths remained optional and were successfully measured in alternative candidates.

The **100 SUI buy did not pass**: the public fixture had only **30.193810195 SUI**, less than the input alone. Construction stopped with `Transaction resolution failed: InsufficientCoinBalance in command 0`. Its complete four-pool quote is recorded, but no successful funded simulation, measured gas, or winning transaction is claimed. The aggregate four-case report correctly remains `success: false`.

No wallet was connected, no signature was requested, and no transaction was submitted. These measurements use the already-public project treasury fixture `0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08`; they are not measurements of the user's connected wallet.

## Measured results

| Input | Result | Cetus | SuiDEX V2 | SuiDEX V3 | Turbos | Simulated output | Net gas (SUI) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 SUI buy | Passed | 5% | 85% | 5% | 5% | 37,250.936303 TREE | 0.004388906 |
| 10 SUI buy | Passed | 5% | 10% | 80% | 5% | 372,230.025915 TREE | 0.004388906 |
| 100 SUI buy | Funding blocked; allocation is quote-only | 5% | 5% | 85% | 5% | Not measured | Not measured |
| 10,000 TREE sell | Passed | 85% | 5% | 5% | 5% | 0.268139177 SUI | 0.006755638 |

The 100 SUI quote estimated 3,719,552.940169 TREE. That number is not a successful transaction-simulation result.

Net gas is computation cost plus storage cost minus storage rebate. The transaction must be funded for its **gas budget**, which differs from the net estimated cost:

| Input | Gas budget (SUI) | SUI funding for these exact bytes | Minimum output |
| --- | --- | --- | --- |
| 1 SUI buy | 0.006664708 | 1.006664708 SUI | 36,878.426941 TREE |
| 10 SUI buy | 0.006564708 | 10.006564708 SUI | 368,507.725658 TREE |
| 10,000 TREE sell | 0.007943440 | 0.007943440 SUI, plus 10,000 TREE input | 0.265457788 SUI |

The buy builder splits input from its gas coin, so upfront SUI funding is input plus gas budget. The sell's simulated output after net gas is **0.261383539 SUI**. Storage rebates reduce net spending but do not replace the upfront funding requirement. These are expired, timestamped observations, not balances or costs guaranteed for another wallet or later quote.

## Aftermath and gas comparison

The original 1 SUI gross quote used a fifth route through Aftermath/SHOCK and estimated 37,253.629035 TREE. That candidate successfully simulated with 0.010678987 SUI net gas. The four-pool candidate returned 37,250.936303 TREE with 0.004388906 SUI gas and won the existing TREE-per-total-SUI comparison. Removing an optional Aftermath leg did not remove any required core pool.

Each passing case measured four eligible candidates, including the core four pools, either optional Aftermath path, and both optional paths together. Each winner was independently resimulated using the exact prepared transaction bytes. This produced **15 successful explicit checked simulations**: 12 candidate measurements and three exact-byte winner checks. The 100 SUI funding failure is retained separately and is not counted as a pass.

## Evidence and scope

The [full machine-readable report](tree-four-pool-canonical-simulation-20261206.json) includes source commit, validator hash, full original quotes, exact pool IDs and allocations, candidate results, gas accounting, gas budgets, byte hashes, digests, original expiry, and positive remaining quote lifetime when each final simulation finished. Failure records retain the stage and original quote. The follow-up observation records the fixture's actual coin and address balances and hashes of four canonical runtime assets, all matching local source.

The published deployment was checked as ready and locked at `6b15932dee36dc26623c60ed`, published `2026-12-06T17:01:43.879Z`. No publication was performed for this follow-up. Only the validation script and evidence are updated. The published preview remains at **https://tree-token.xyz/dapp/swap-preview/**.

The validator's new optional `--buy-sui 1,10,100` argument preserves the original `1,10` default and the existing bounded sell case:

```sh
node scripts/validate-tree-four-pool.mjs \
  --sdk-root ../tree-four-pool-sdk/node_modules/@mysten/sui \
  --endpoint https://tree-token.xyz/api/tree-swap-plan \
  --buy-sui 1,10,100 \
  --out docs/tree-four-pool-canonical-simulation-20261206.json
```

Running this again against an underfunded fixture should continue to fail the 100 SUI case. No balance check, pool requirement, expiry, or output protection was bypassed. Actual user-wallet validation requires a fresh connected-wallet simulation; the 100 SUI case requires at least its input plus the newly selected gas budget. Buys and other sizes remain simulation-only. The exact 10,000 TREE sell remains the only bounded live test and still requires separate wallet approval. Transaction-level pool events and DEX Screener indexing have not been verified by this read-only work.

## Current MystenLabs guidance

The live [MystenLabs/skills README](https://github.com/MystenLabs/skills) was checked for this request. Relevant current files consulted were [ptbs/SKILL.md](https://github.com/MystenLabs/skills/blob/main/ptbs/SKILL.md), [ptbs/building.md](https://github.com/MystenLabs/skills/blob/main/ptbs/building.md), and [sui-networks-gas/SKILL.md](https://github.com/MystenLabs/skills/blob/main/sui-networks-gas/SKILL.md). They informed unsigned simulation, exact serialization, gas-coin funding and the budget-versus-net-gas distinction. The existing browser SDK pin, wallet integration and transaction construction are unchanged.
