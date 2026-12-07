# Unified Earn workspace review

## Purpose

Bring the existing SuiDEX V2 farm, SuiDEX V3 positions and VICTORY locks into one
positions-first workspace. The four stable filters are **All positions,
Classic liquidity · V2, Price-range liquidity · V3, VICTORY locks**. They work on
desktop and mobile without a tab for every individual position. Each selection
has a short explanation of its purpose; tab counts refer to owned positions.

Canonical review path: `/dapp/earn-preview/#earn`.

The main dApp remains at `/dapp/`. The original review added four static assets;
the newcomer-guidance revision updates only those review assets. The source derives the three native Earn sections from
`production/normal-swap-static/index.html`; the current publication retained that
document and all 17 protected transaction/wallet modules unchanged.

## Newcomer guidance revision

The approved presentation revision adds a closed **New to Earn?** explanation of
positions, claims and reinvesting. **Explore earning options** opens comparable
V2, V3 and VICTORY cards covering input tokens, what happens, rewards and the
management or unlock condition. Wallet VICTORY reinvesting remains separate from
claiming pending rewards. Its mode labels are **Reinvest only** and **Reinvest +
lock**, with Complete/Sustainable retained as secondary names.

The reward overview includes V3 fees and incentives by position, without inventing
a combined amount. Its three reward shortcuts navigate to the existing native
positions, preserve node identity and do not reload readers or click financial
actions. Contextual category help follows the selected tab and is hidden while
exploring or managing a position. Native range status, reward tokens and exact
unlock dates remain in their original position cards.

## Current published V2 share labels

[Open the updated V2 view](https://tree-token.xyz/dapp/earn-preview/#earn-v2).

Published on 2026-12-07 as locked deploy `6b170447778654a411377079`, from source
`4dd927b9a4604eea0c3fead0f33142195d2589ad`. Publication control is
`a12d712e490221f3f4f68afad9082d8998b10a32`; workflow
[47899455322](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47899455322)
completed successfully.

The V2 card now uses **Current SUI share** and **Current TREE share**, with the
last-refresh explanation. Only the preview HTML changed. The other 891 static
paths, all 63 complete backend records, five schedules and protected configuration
were preserved. Native calculations, displayed precision and transaction code
remain unchanged.

All 43 required behavior and release/control checks passed, along with candidate
browser checks at 375px and 1280px. The canonical V2 view and its delivered labels
were verified after publication without connecting a wallet. Full preservation
and publication evidence is recorded in
[`tree-earn-v2-share-release-20261207.json`](tree-earn-v2-share-release-20261207.json).

## Published newcomer guidance revision

[Open the updated Earn workspace](https://tree-token.xyz/dapp/earn-preview/#earn).

Published on 2026-12-07 as locked deploy `6b16f442941ca3f392cef5b7`, from source
`c2df4c0fdf5dd1cf67f101a967ec1dda50152d1b`. Publication control is
`9d77844b52b3f937d9fc3dfe187bd077e1abb11c` and the successful publication workflow
is [47886605622](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47886605622).

This revision updates the preview HTML, stylesheet and presentation adapter. It
retains all 892 paths, with 889 byte-identical paths, all 63 complete backend
records, five schedules and protected configuration. The existing preview router
and native wallet/transaction modules are unchanged.

All 43 focused behavior and release/control tests passed. The actual candidate
passed browser checks at 375px and 1280px. After publication, the canonical page
was checked for the overview, comparison cards, Back navigation, V3 reward
shortcut and collapsed beginner help. No wallet connection or transaction was
used in these checks. Full hashes, safe configuration fingerprints and immutable
publication evidence are recorded in
[`tree-earn-labels-release-20261207.json`](tree-earn-labels-release-20261207.json).

## Initial published review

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

- The V2 farm card labels its reserve-based balances **Current SUI share** and
  **Current TREE share**. These are the staked LP amount multiplied by each pool
  reserve and divided by LP supply, using integer arithmetic from on-chain reads.
  The heading identifies the last-refresh scope and that pool activity changes
  the balances. Existing display precision and native calculations are preserved;
  these labels do not promise a fixed future withdrawal amount. Unstaked LP remains
  separate, and the independently simulated reward estimate retains its accurate
  description.
- All combines the three position groups. Category selection filters the same DOM
  nodes and preserves their existing listeners; repeated filter changes do not
  invoke native position reloads.
- Counts use the completed native readers. Unavailable or uninitialized results
  are unknown rather than zero. A partial total is marked with `+` and explanatory
  text. The V3 count covers recognized SuiDEX SUI/TREE positions only.
- Reward amounts are explicitly scoped to the V2 farm and VICTORY locks. A V3
  summary links to fees and incentives on each position; no combined APR or exact portfolio
  value is fabricated from rounded display strings.
- Explore earning options opens three choices. Each choice opens its existing native form.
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
  additional native loads, keyboard behavior, descriptive labels, collapsed help,
  reward shortcuts, Explore and Back navigation, original
  form visibility and document overflow. Wallet connection, signed-control clicks
  and transaction broadcasts are forbidden during that run.
- The release/control tests bind source, successful preparation, candidate,
  complete static/backend inventories and the immutable artifact. Publication
  rechecks the current published deployment and lock immediately before changing
  the lock. No historical root build is used.

The newcomer-guidance revision uses reviewed baseline
`6b16de93eab9426213f27e98`, with 892 static paths, 63 complete backend records and
five schedules. The candidate must contain the same 892 paths, update only the
existing Earn review assets and retain identical backend/runtime/settings
records. Every existing preview SHA-1 is pinned to that baseline. The live
inventory is captured again in the preparation workflow.

## Guidance consulted

For the V2 share-label revision, the current MystenLabs README and
`accessing-data/SKILL.md` were checked again alongside the frontend guidance
below. The existing owner-scoped, integer-based on-chain reader was retained;
no client, SDK or transaction migration was needed.

Current MystenLabs `skills` README and `frontend-apps/SKILL.md`, plus
`frontend-apps/non-react.md`, `frontend-apps/queries.md`,
`frontend-apps/transactions.md`, and `frontend-apps/limitations.md`, were read for
this task. The applicable principles are owner-scoped data, reuse of reads,
explicit signing intent and preserving the application's working pinned wallet
integration. Repository-specific preservation instructions take precedence over
generic SDK migration examples.
