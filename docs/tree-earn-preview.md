# Unified Earn workspace review

## Purpose

Bring the existing SuiDEX V2 farm, SuiDEX V3 positions and VICTORY locks into one
positions-first workspace. The four stable filters are **All positions,
Classic liquidity · V2, Price-range liquidity · V3, VICTORY locks**. They work on
desktop and mobile without a tab for every individual position. Each selection
has a short explanation of its purpose; tab counts refer to owned positions.

Canonical review path: `/dapp/earn-preview/#earn`.

The main dApp remains at `/dapp/`. The original review added four static assets.
This position-management batch updates those review assets and adds five isolated
native preview modules. The source derives the three native Earn sections from
`production/normal-swap-static/index.html`; that document, canonical transaction
modules and shared wallet integration remain unchanged.

## Position management batch

**Published and verified on 2026-12-07.**
[Open the Earn workspace](https://tree-token.xyz/dapp/earn-preview/#earn).

The locked published deployment is `6b17112a4ac19ef3bcf39146`, with source
`92fc152596d1624c653614b2e99c811db11495b0` and publication control
`346051a0722ce0da5b03bfcf323fe5e6f2c0c713`.
[Preparation](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47906596606)
and [publication](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47907531240)
both completed successfully. The release contains 897 static paths, including
889 byte-identical existing paths; all 63 complete backend records and five
schedules remain unchanged. All 82 focused behavior and release checks passed,
as did fresh unsigned Mainnet exit checks and the actual candidate browser checks
at 375px and 1280px. The connected 58-lock layout check used explicitly synthetic
data. No wallet was connected and no transaction was signed or submitted by the
agent. [Full release evidence](tree-earn-management-release-20261207.json).

The user authorized one coordinated batch covering VICTORY summary, reward
navigation, V2 exits and a simpler V3 removal flow. The review stays attached to
`https://tree-token.xyz/dapp/earn-preview/#earn`.

- VICTORY displays the current owner's lock count and exact principal sum from
  unique raw lock records, including principal ready to unlock. Unclaimed rewards
  are separate. Claim VICTORY and Claim Weekly SUI are above the initially closed
  lock list on mobile and desktop. Expanding the list and its history details is
  optional; refresh preserves disclosure state and keyboard focus when possible.
- Weekly SUI distinguishes loading, unavailable and a successfully read zero.
  Positive amounts retain all nine SUI decimals instead of rounding to zero.
  This fixes presentation/read-state ambiguity; it cannot create a weekly
  allocation or change protocol claim eligibility.
- The native VICTORY V2 rewards shortcut opens Classic liquidity V2. It does not
  return to All positions or reload an already selected native positions view.
- V3 removal loads current outputs, protected minimums, gas and receiving wallet
  inline. The action automatically rechecks the exact displayed minimums and
  then requests the shared wallet once. It omits the additional TREE review modal
  for removal only. The 100% action says **Withdraw all & close position** and
  verifies fee claims, all configured reward events and position deletion.
- V2 **Manage liquidity** supports partial/full unstaking and withdrawal of
  SUI + TREE. Staked LP needs two explicit wallet approvals because the deployed
  unstake function transfers LP to the wallet and has no returned PTB coin value.
  Wallet LP needs one approval. The current farm withdrawal fee is read live;
  initial Mainnet checks found 200 basis points (2%), charged in LP. The view
  shows selected LP, fee, LP after fee, output amounts and minimums before signing.
  Removing liquidity returns both tokens and does not swap or sell TREE.
- V2 recovery records the pending digest, verifies its exact receipt before
  continuing, and restricts the next removal to LP actually created by that
  unstake. Unknown wallet results do not automatically repeat financial requests.

The new code is confined to `/dapp/earn-preview/native/`. Dependencies remain
pinned to the existing SDK 2.23.1. No Move contract, main dApp, shared wallet,
backend function, schedule or deployment configuration is rebuilt by this batch.

### Transaction validation

Focused tests cover owner changes, minimum-output protection, cancellation,
duplicate requests, finality, V2 fee/eligibility and recovery, and collapsed lock
rendering. The release runs source-bound unsigned Mainnet checks for V2 deployed
interfaces, partial/full unstake and wallet-LP removal, plus V3 partial removal
and full withdrawal/closure. The wallet-LP removal check uses a separately
identified public holder when the user's LP wallet balance is zero. These checks
never connect a wallet, request a signature or broadcast a transaction. They are
not funded withdrawal acceptance tests.

The candidate must preserve the reviewed baseline's 892 static paths, 63 complete
function records and five schedules. It may replace only the four existing
Earn-preview assets and add the five specified preview-native assets, for 897
paths total. Candidate and publication checks bind exact source and artifact
hashes; publication also requires fresh unsigned evidence and repeats the live
inventory and lock checks. Actual candidate browser tests cover 375px and 1280px.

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

## Earlier V2 share-label revision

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

Canonical wallet and transaction modules, pinned dependency files, backends,
schedules and the current main dApp are preserved byte-for-byte. The isolated
preview modules implement only the changes described above. Other native flows
remain applicable, including V2 zap followed by stake. Layout and unsigned
validation do not establish that a funded transaction was tested.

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

This management batch uses reviewed baseline `6b170447778654a411377079`, with
892 static paths, 63 complete backend records and five schedules. Every existing
preview SHA-1 is pinned to that baseline. The live inventory is captured again
in the preparation workflow and all unrelated paths and backend/runtime/settings
records must remain identical.

## Guidance consulted

For this management batch the current MystenLabs README was checked again, with
`frontend-apps/SKILL.md`, `frontend-apps/transactions.md`,
`frontend-apps/non-react.md`, `frontend-apps/queries.md`, `sui-sdks/SKILL.md`,
`ptbs/SKILL.md`, `ptbs/fundamentals.md`, `ptbs/building.md` and `ptbs/commands.md`.
The implementation keeps explicit wallet authorization, protects displayed
minimums, checks actual on-chain effects and retains the current pinned SDK.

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
