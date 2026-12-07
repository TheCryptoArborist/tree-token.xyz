# Unified Earn workspace review

## Purpose

Bring the existing SuiDEX V2 farm, SuiDEX V3 positions and VICTORY locks into one
positions-first workspace. The four stable filters are **All, V2, V3, VICTORY**.
They work on desktop and mobile without a tab for every individual position.

Canonical review path: `/dapp/earn-preview/#earn`.

The main dApp remains at `/dapp/`. This review adds four static assets and replaces
no existing published path. The source derives the three native Earn sections from
`production/normal-swap-static/index.html`; the current publication retained that
document and all 17 protected transaction/wallet modules unchanged.

## Published review

[Open the Earn workspace review](https://tree-token.xyz/dapp/earn-preview/#earn).

Published on 2026-12-07 as locked deploy `6b16de93eab9426213f27e98`, from source
`fed5d7bcd13b9a50083bd9ec182196ac964e9581`. The publication control is
`5bd88650dd7689e14cd87d86e532bec6da3c7985`.

The release contains 892 static paths: all 888 previous paths are unchanged and
four review files were added. All 63 complete backend records, five schedules and
protected configuration were preserved. The main dApp is still the default;
this separate page is available for review.

The actual candidate passed browser checks at 375px and 1280px. The canonical
page was then opened and its All and V3 filters checked after publication. No
wallet was connected and no transaction was signed or submitted during these
checks. Full static hashes, safe backend/configuration fingerprints and immutable
workflow/artifact references are recorded in
[`tree-earn-preview-release-20261207.json`](tree-earn-preview-release-20261207.json).

## Behavior

- All combines the three position groups. Category selection filters the same DOM
  nodes and preserves their existing listeners; repeated filter changes do not
  invoke native position reloads.
- Counts use the completed native readers. Unavailable or uninitialized results
  are unknown rather than zero. A partial total is marked with `+` and explanatory
  text. The V3 count covers recognized SuiDEX SUI/TREE positions only.
- Reward summaries are explicitly scoped to the V2 farm and VICTORY locks. V3
  fees and incentives stay with each position; no combined APR or exact portfolio
  value is fabricated from rounded display strings.
- Add position opens three choices. Each choice opens its existing native form.
  Reinvest remains a distinct action; it does not submit a transaction merely by
  opening the view. Back restores the prior filter and position in the page.
- Range status, holdings, claimable amounts, unlock dates and position actions
  remain in the native cards. Technical range details, object information and
  historical epoch details use collapsed disclosures.
- Tabs support arrow keys, Home/End and one selected keyboard stop. All four
  categories remain visible at narrow phone widths.
- The review uses the shared navy, cyan and gold theme. It loads the required Earn
  and wallet modules, without starting unrelated Swap, Limit, Stats or Profile
  application modules.

## Account and transaction boundary

The adapter does not import a Sui SDK, construct transactions, request signatures,
fetch balances, or create a separate position-data cache. It reads the existing
native results and changes presentation.

The preserved V3 reader does not mark its response owner. When an already
connected wallet changes or disconnects, the adapter immediately clears copied
summaries, hides and makes the native area inert, and reloads the same review URL.
The old document cannot re-enable its views while navigation is pending. First
connection and repeated events for the same owner do not reload the page.

The wallet and transaction modules, pinned dependency files, backends, schedules
and current main dApp are preserved byte-for-byte. Existing native approval flows
remain applicable, including V2 zap followed by stake. Layout validation does not
establish that a funded transaction was tested.

## Validation and release

- `tests/tree-earn-preview.test.mjs` exercises the actual adapter and preview router
  against inert native controls. It checks count readiness, tab behavior, original
  node identity, navigation versus action clicks, explicit refresh scope and
  irreversible old-owner blocking.
- `scripts/validate-tree-earn-preview-browser.mjs` checks the actual candidate at
  375px and 1280px: four visible tabs, default positions, filtering without
  additional native loads, keyboard behavior, Add and Back navigation, original
  form visibility and document overflow. Wallet connection, signed-control clicks
  and transaction broadcasts are forbidden during that run.
- The release/control tests bind source, successful preparation, candidate,
  complete static/backend inventories and the immutable artifact. Publication
  rechecks the current published deployment and lock immediately before changing
  the lock. No historical root build is used.

Reviewed baseline: `6b16ce9f44956f7af5898489`, with 888 static paths, 63 complete
backend records and five schedules. The additive candidate must contain 892 paths
and the identical backend/runtime/settings records. The live baseline is captured
again in the preparation workflow.

## Guidance consulted

Current MystenLabs `skills` README and `frontend-apps/SKILL.md`, plus
`frontend-apps/non-react.md`, `frontend-apps/queries.md`,
`frontend-apps/transactions.md`, and `frontend-apps/limitations.md`, were read for
this task. The applicable principles are owner-scoped data, reuse of reads,
explicit signing intent and preserving the application's working pinned wallet
integration. Repository-specific preservation instructions take precedence over
generic SDK migration examples.
