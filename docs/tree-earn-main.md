# Unified Earn in the main TREE dApp

## Purpose

Promote the approved Earn workspace into `https://tree-token.xyz/dapp/#earn`.
The user approved the combined VICTORY overview, V2 management, V3 withdrawal,
and reward-navigation changes, and explicitly accepted two transactions for
withdrawing V2 liquidity that is still staked.

The four Earn filters remain **All positions**, **Classic liquidity · V2**,
**Price-range liquidity · V3**, and **VICTORY locks**. Existing top-level V3 and
VICTORY navigation remains available as shortcuts into the matching Earn filter.
The compact swapper and all other main dApp panels keep their existing content,
wallet integration, and transaction modules.

## Release scope

The release starts from the freshly verified locked deployment
`6b17112a4ac19ef3bcf39146`, containing 897 static paths, 63 backend functions,
and five schedules. Its main HTML SHA-1 is
`dbdc1aec259778af3d99657857b439871aef148e`.

Only `/dapp/index.html` is replaced. Three canonical Earn adapter assets are
added under `/dapp/earn-main/`. The approved Earn preview and its native modules
are preserved byte-for-byte. The generated main HTML reuses those approved
native modules and the existing shared wallet integration. All backend records,
schedules, protected configuration, and unrelated static paths are preserved.

The generated document changes the three Earn-family sections and the related
script/style entry points. Unrelated sections and existing inline application
scripts must remain byte-identical. The canonical router handles both existing
V3/VICTORY deep links and Earn filter links, including browser back and forward.
It must not send main-dApp navigation through the preview page.

## Approved transaction behavior

V2 supports unstaking LP only or withdrawing its underlying SUI and TREE. Staked
LP requires an unstake confirmation followed by a separate withdrawal
confirmation; users can stop after unstaking. Wallet LP needs one transaction.
The current farm fee is read before signing and the confirmed unstake receipt
determines the LP that can be withdrawn. Pending transaction recovery must not
automatically repeat an unstake.

V3 withdrawal retains inline amounts, protected minimums, network cost, and
receiving wallet, followed by one request to the shared wallet. A 100% withdrawal
explicitly closes the position. Promotion does not rebuild either transaction
implementation or change the SDK version.

The previous source-bound unsigned Mainnet evidence is reusable only while all
relevant native modules, transaction cores, and validation scripts match their
verified hashes. Integration checks separately cover the full main dApp,
navigation aliases, existing swap workspace, native readiness, and both mobile
and desktop layouts. Browser checks do not connect a wallet, request a signature,
or submit a transaction. They do not constitute a funded withdrawal test.

## Guidance reviewed

The current `MystenLabs/skills` README was checked live on December 7, 2026.
Relevant guidance: `frontend-apps/SKILL.md`, `frontend-apps/non-react.md`, and
`frontend-apps/transactions.md`. The repository's instructions require verifying
advice against the existing dependencies and preserving the working shared
wallet. This integration does not migrate SDKs or introduce a new wallet client.

## Publication evidence

Publication status and the exact candidate, source, complete inventory, browser
results, and preserved backend fingerprints are recorded after the release
passes its source-bound publication checks.
