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

**Published and verified on December 7, 2026.**
[Open the main Earn workspace](https://tree-token.xyz/dapp/#earn).

The ready, locked deployment is `6b17354e07f1ec38e8c7e3cf`, published at
`2026-12-07T22:43:59.609Z` (4:43 p.m. America/Chicago) and verified at
`2026-12-07T22:44:06.239Z`. Exact source:
`a5d5f7a462e472ad847f909ef803271043202c99`; publication control:
`6da5d1f558cdf4557e4ab20cec2a17fa59e7a3fa`.
[Preparation 47935869055](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47935869055)
and [publication 47936757012](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47936757012)
both completed successfully.

The release contains **900 static paths**: one existing main HTML document
changed, three canonical Earn assets were added, and **896 existing paths were
preserved exactly**. All 63 complete backend records, five schedules, runtime
configuration and protected setting fingerprints match the captured baseline.
The main document SHA-1 is `e4755d6440a580e7a07bde7e059d17492e4f6589`.

Validation passed **71 isolated behavior checks and 25 release/control checks**.
The actual hosted candidate passed all **16 browser checks at both 375px and
1280px**, including the full main navigation, direct Earn/V3/VICTORY links,
back/forward history, the shared swap host and matching visual/accessibility
navigation states. This browser review was disconnected; it did not exercise a
connected wallet or submit funds.

The previous **58 synthetic-lock** layout fixture remains historical preview
layout evidence. The previous unsigned Mainnet exit proof also remains
historical: the release verified that its native modules, cores and validation
scripts were unchanged, and records `newMainnetSimulationPerformed: false`.
No new wallet connection, signature, funded withdrawal or TREE sale was required.

The application ID check narrowly verifies the two identical inherited Netlify
snippet scripts before excluding their one known duplicate ID. Every other
application ID remains checked. The canonical adapter also preserves its prior
owner-change safeguard: switching accounts or disconnecting reloads the
main document so stale V3 data cannot cross accounts; first connection does not.

[Complete publication evidence](tree-earn-main-release-20261207.json) records all
900 file hashes, individual backend fingerprints, configuration hashes, browser
results and proof provenance. The final publication artifact is `16112322112`,
107,827 bytes, ZIP SHA-256
`c3bbaadd5b42e13d5376f0a35f8ffcd397f4b7655d5a82f5ffb1b1b243e9e8f5`.
No raw environment settings or secret values are included.

A separate [canonical-domain browser review](tree-earn-main-canonical-review.json)
at `2026-12-07T22:46:17Z` confirmed the published workspace, V2 reward shortcut,
legacy V3 shortcut, matching visual/accessibility navigation selection, and
return to All positions at `tree-token.xyz`. The disconnected 1363px desktop
review found no horizontal document overflow. Connected balances and funded
withdrawals were not exercised.
