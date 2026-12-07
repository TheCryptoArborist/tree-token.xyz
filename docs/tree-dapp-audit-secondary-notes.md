# Secondary dApp audit — source findings

## Scope and evidence

This is a read-only audit of VICTORY, Stats, Burn (`#removed`), Canopy (`#leaderboard`), Docs and the embedded Profile Studio (`#profile-studio`), plus shared navigation and asset loading. No application source, wallet state, transaction, deployment or dependency was changed by this audit. The separate `/play/profile-studio/` experience is not the same implementation as the embedded five-frame studio; the lead audit covers its live presentation separately.

The audited published application is `76e2bbc1879a71cb950092606c99f3d335b91394`, deployment `6b1631a2c93863bc27049226`; the local publication-control HEAD was `a46ac683b82829c6f3b978a966c76458a4518f1d`. The exact SHA-1 values below match `production/tree-compact-swap-release-20261206.json`. In particular, the delivered `/dapp/app.js` comes from the Stats overlay. The older `dapp/app.js` is not the live implementation and was not used to infer live defects.

| Delivered path | Audited source | Published SHA-1 |
| --- | --- | --- |
| `/dapp/index.html` | `production/normal-swap-static/index.html` | `dbdc1aec259778af3d99657857b439871aef148e` |
| `/dapp/app.js` | `production/stats-market-static/app.js` | `2cf96ab7c214482c9df068af6f6d962a37302865` |
| `/dapp/panel-router.js` | `dapp/panel-router.js` | `3064000549d9eac55c1d28e78174e543a7f96eed` |
| `/dapp/panel-router.css` | `dapp/panel-router.css` | `3b89f6ab610d25bc78808eca2e2c7ee81ec2b02b` |
| `/dapp/victory-center.js` | `dapp/victory-center.js` | `5247f64b488bc7280cef6672e938720cdfbbd733` |
| `/scripts/profile-studio.js` | `scripts/profile-studio.js` | `25d36d17d5893e9a1d66c2a9941f33411ed89c13` |
| `/dapp/sti-widget.js` | `production/sti-purchase-static/sti-widget.js` | `39f30902996c74bc1293b60b35b0b6aa0516f2fe` |
| `/dapp/stats-market.css` | `production/stats-market-static/stats-market.css` | `9dbe7d9c765270ac6d8c80bb44e0391160707148` |
| `/dapp/victory-v3-reinvest-core.js` | `dapp/victory-v3-reinvest-core.js` | `113a53348c5dd16892c400ac4e8b168c22afb765` |
| `/dapp/earn-transactions-core.js` | `dapp/earn-transactions-core.js` | `10476fe1c83f8c6e3d1f134baf659a80e0df20f9` |

The current MystenLabs README was checked for this request, followed by the applicable live `frontend-apps/SKILL.md`, `frontend-apps/non-react.md`, `frontend-apps/queries.md` and `frontend-apps/limitations.md`. Their relevant guidance concerns lifecycle, caching and identity-bound state. This audit does not propose an SDK or wallet migration.

Evidence levels are explicit below: **source-confirmed** means the behavior follows from the exact published source; **isolated reproduction** means an unchanged function or callback was evaluated with controlled dependencies and no external requests; **live observation** is attributed to the lead auditor. These notes do not claim measured page latency, transferred bytes or CPU use from source inspection alone.

## Actual browser evidence

The completed [audit run 47749709486](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47749709486) observed this exact published application using audit harness commit `cb851b207c99e6ef41a553b785ac1f3d5dbd7a96`. Its saved `audit.json` covers `2026-12-07T04:31:04.437Z` through `04:33:45.525Z` (December 6, 10:31–10:33 p.m. Chicago), in separate 1280px and 375px Chromium contexts. These are cold-cache synthetic observations with browser cache disabled and no CPU/network throttling; they are not field Core Web Vitals or warm-cache measurements.

The six 375px screenshots for VICTORY, Stats, Burn, Canopy, Docs and the standalone Profile Studio were visually inspected. The recorded settled observations for all six destinations at both widths had document width equal to viewport width, no flagged outside elements, and no completed nonempty image URL with zero natural width. No page-level JavaScript exception was recorded. The mobile cards and headings fit their surfaces. The compact VICTORY/Canopy labels remain small, but this limited screenshot review does not establish a separate clipping or keyboard defect.

| Observation | Measured result | Interpretation |
| --- | --- | --- |
| Embedded Profile assets during initial Swap | Five assets at both widths; 3,762,134 encoded bytes and 3,763,634 resource-timing transfer bytes, beginning about 855ms desktop / 547ms mobile after navigation | Confirms the hidden startup download in S5. The extra 1,500 recorded transfer bytes are resource-timing overhead; this is not a general recurring cost with cache enabled. |
| VICTORY read simulation | A successful `SimulateTransaction` request during Swap startup and another on VICTORY entry at each width | Confirms automatic unsigned APR/getter work. No user-requested swap simulation, wallet connection, signature or submission was performed. |
| NFTree-only request | `/api/tree-nftree` returned HTTP 503 on both cold startups while the initial view was Swap | An actual unnecessary hidden-feature failure was observed. Its backend cause is covered separately; this does not establish that the public Stats market view failed. |
| Burn | Live totals, 63.2M burned and 6.3196%; Total Txs remained unavailable and recent history said “Verified burn history is refreshing.” | The empty-history response followed the working branch. This does not trigger or invalidate the conditional nonempty-history fixture in S1. |
| Canopy | “Current Exposure Snapshot” with a populated board at both widths | The no-retry/age problems in S3 were not failures observed during this successful short visit. The closed methodology's age value is absent from the recorded visible text, so no actual age was inferred. |
| Docs | Resource cards and coin-type actions loaded and fit the viewport | Clipboard feedback remains a source-target issue; this navigation-only CI run did not click the clipboard button. |
| Profile Studio destination | CI followed `/play/profile-studio/`, while the Docs tile targets `/dapp/#profile-studio` | The standalone screenshots must not be presented as validation of the embedded editor's upload/range controls. |

The Noodles chart had not populated its plot in the brief mobile Stats screenshot. The network trace shows its work continuing after the parent switched away from Stats: 119 Noodles-domain requests in desktop Burn/Canopy/Docs phases and 22 in those mobile phases, before leaving the dApp for standalone Profile Studio. These phase labels are navigation timestamps, not the code responsible for each request: the large desktop “Burn phase” burst belongs to the mounted Noodles embed, not Burn's own endpoint. Much of this is late chart initialization and data loading; it does not prove a steady-state polling interval or a permanently broken chart. Consider controlling iframe activation/visibility using supported embed behavior, with a measured tradeoff between saving hidden work and retaining chart state.

The trace's Slush metadata CORS messages and an aborted Noodles telemetry request were separated from page exceptions. No claim of a main-app rendering crash is based on those external-service messages.

## Correctness and recovery findings

### V1 — VICTORY V3 can retain an old position/range and relabel an old quote with new slippage

**Priority P1 · isolated reproduction and independent source review.** `requestReinvestQuote` in `dapp/victory-center.js:471–520` captures the selected position at line 491 and ticks at line 503, then awaits a further route read. Its commit guard at line 506 checks only the amount and V3 destination. It neither binds the selected position/range nor preserves the originating slippage. The final quote at line 507 takes its slippage tag from the current mutable controls, even if the route request used the earlier tolerance.

A deferred-read fixture evaluated the exact quote function and the real `validateVictoryV3Quote` without any external requests. Both route requests used 100 basis points (1%). While the second was pending, the fixture selected a different position, changed its range from ticks −600/+600 to −1200/+1200, and changed tolerance to 50 basis points (0.5%). The committed quote retained the first position, ticks −600/+600 and the old minimum output, but carried a new `slippageBps: 50` label. The current validator accepted it.

The execution path does not repair that mismatch. `executeVictoryV3Reinvest` snapshots the current controls at `dapp/victory-center.js:562–564`, but builds from the retained quote. The pre-wallet check at line 583 verifies that those controls did not change during preparation; it does not compare the quote's position/ticks to them. `dapp/victory-v3-reinvest-core.js:91–105` validates well-formed ticks, position ID, amount and slippage tag, but does not bind the quote to the selected target/range or the tolerance used to derive each route minimum. Simulating the old transaction successfully would not establish that it matches the user's new selection.

This demonstrates an input-context mismatch that can survive the existing source guards. It does **not** show a live signature, automatic submission or loss of funds: this audit made none, and the user still receives an explicit review/wallet approval. The VICTORY V2 quote validator independently binds its slippage and is not being reported as the same defect.

**Fix:** capture one immutable context before reads: wallet, amount, destination, reinvest mode/split, position ID, tick range and slippage. Give it a revision; discard every completion and finalizer from an older revision. Preserve the original quote tolerance through both swap legs. At preparation and immediately before wallet handoff, require the quote and selected controls to match that context. A previous request's `finally` must not clear a newer request's loading state.

**Validation:** delayed route responses while changing position, new-position range, slippage, amount, wallet and reinvest mode. Assert that a mismatched quote never becomes actionable or reaches the wallet-provider mock; verify that normal unchanged settings still prepare successfully and retain explicit user approval. Test both intermediate and final quote awaits, including older responses finishing after a newer request.

### S1 — Burn history fails when the response contains a recent burn

**Priority P2 · source-confirmed and isolated reproduction.** `production/stats-market-static/app.js:323–370` updates the burn totals, then formats each recent transaction with `compact(...)` at line 347. That helper is neither defined nor imported in the delivered module. Other modules have their own local functions named `compact`; those do not define a global for this module.

An isolated run of the exact renderer with a valid nonempty `recentBurns` array produced `ReferenceError: compact is not defined`. Running the exact loader around it wrote the new headline total, left `burnRecentList` at its original “Loading verified burn transactions…” text, and then changed Burn and Supply status to the June 22 project-snapshot fallback. The catch therefore misclassifies a rendering error as unavailable live data, while leaving partly updated numbers on screen.

This is conditional on nonempty history. The lead auditor's current canonical visit saw a Live gRPC timestamp and “Verified burn history is refreshing.” That empty-history branch does not call the missing helper; the audit does not claim the current live page was throwing.

**Fix:** use a locally defined digest formatter and make the successful render atomic enough that an exception cannot label fresh data as an old snapshot. Distinguish fetch/validation failure from an internal rendering error. Give the Burn tab its own retry rather than requiring a Stats refresh or full reload.

**Validation:** valid history with one and three entries, empty history, malformed data, and failed refresh after a successful render. Assert digest links, complete totals, status provenance and a finite loading state.

### S2 — Stats refreshes can overwrite newer data with an older response

**Priority P2 · isolated reproduction.** The Refresh handler in `production/stats-market-static/app.js:1453` starts dashboard, liquidity, volume and NFTree reads without a shared in-flight guard, cancellation or request revision. `loadDashboard` at lines 380–413 accepts every completed response and also stores it as the last successful cache.

Two calls to the exact loader were evaluated with deferred read responses. Resolving the newer response first and the older response second produced rendered values in that order, both labeled `Live`, and left the older value in the persisted-cache write. This proves the response-order race without assuming that it happened during the live browser visit.

The associated freshness presentation is weak: `readDashboardCache` at lines 58–76 checks shape but has no age limit; the fallback is labeled `Stale` internally, but `dapp/panel-router.css:95` hides the public market group's status heading, source timestamp and source note. The newer holder-specific metadata remains visible and should be retained. The global SUI header price is loaded only once (`app.js:133–145,1492`) and is not updated by Stats Refresh.

**Fix:** make each read single-flight or revision-bound, commit one accepted dashboard revision, and visibly distinguish live, stale, unavailable and refreshing data. Retain a dated last-good snapshot if useful, but expose its age. Share the header-price read with the accepted market-data lifecycle instead of leaving it indefinitely at its initial value.

**Validation:** out-of-order success/failure pairs, repeated Refresh clicks, an old cached payload with network failure, initial deep link to Stats, and a refresh after a prolonged open session. Verify that old responses cannot regress either the display or cache.

### S3 — Canopy has no retry or freshness lifecycle after its first load

**Priority P2 · source-confirmed.** `loadLeaderboard` at `production/stats-market-static/app.js:1363–1385` is invoked only at startup (line 1494). Neither revisiting Canopy nor clicking Stats Refresh calls it again. The Canopy markup at `production/normal-swap-static/index.html:480–550` has no Refresh or Retry action. A transient initial failure leaves the board unavailable until a document reload; a successful snapshot stays in memory indefinitely.

The displayed snapshot age is a one-time formatting of the server's `snapshotAgeMs` (`app.js:1172–1177,1225`), so it does not age while the page remains open. `Promise.all` also waits for both the exposure and badge HTTP responses. A badge request that never settles can hold up an otherwise complete exposure result; the read has no timeout. A badge rejection is handled, but a permanently pending badge response is a different case.

**Fix:** add a bounded visible-tab refresh/retry lifecycle with an in-flight promise and explicit last-success time. Keep complete verified exposure snapshots during transient failures. Treat badges as optional, aligned enrichment: never mix mismatched snapshots, but do not let an indefinitely pending badge response freeze a verified board. Compute displayed age from an absolute snapshot time.

**Validation:** first-read failure followed by tab re-entry; delayed badge response; mismatched badge/exposure snapshots; hidden-tab idle; and an age label advancing without repeated full board rendering. Preserve the existing rule that partial venue scans never publish ranks.

### S4 — Profile uploads allow an older failure to replace a newer selection

**Priority P2 · isolated reproduction.** `scripts/profile-studio.js:194–226` stores a single current object URL and awaits image decoding without a selection revision. Its catch revokes whichever URL is currently in global state and resets the photo to the default.

The exact function was run with two deferred image decodes. The second photo succeeded; the first decode then failed. The older catch revoked the second photo's object URL and replaced the successful newer photo with the default, displaying “That image could not be read.” This is a UI state race, not a claim that a user's image was uploaded or leaked.

There is also an independent startup recovery weakness: `initProfileMaker` loads every frame through one `Promise.all` (`scripts/profile-studio.js:274–299`) and assigns no successful assets until all resolve. One optional frame failure disables the entire studio, with no retry control or usable fallback frame.

**Fix:** bind image completion and cleanup to the initiating selection, revoke only that selection's URL, and reject stale results. Initialize the default frame independently; load optional frames on demand, with per-frame errors and retry.

**Validation:** older success and failure after a newer upload, reset during decode, failed optional frame, successful default frame, and local PNG export. Photos must continue to stay entirely in the browser.

## Loading and rendering findings

### S5 — Hidden secondary tabs perform substantial startup work

**Priority P2 · source-confirmed.** The page being tabbed does not defer most feature initialization.

| Feature | Work when the document starts, including a normal initial Swap visit | Evidence |
| --- | --- | --- |
| Shared market / Stats / Burn | Dashboard read; liquidity, volume and NFTree reads; full V3 overview for the header SUI price; burn read after dashboard settles | `production/stats-market-static/app.js:133–145,243–313,359–413,1488–1492` |
| Canopy | Exposure and badge reads, followed by full board rendering | `production/stats-market-static/app.js:1363–1385,1494` |
| VICTORY | Four public object reads and one unsigned APR/getter simulation; a connected wallet adds balances, lock reads and reward previews | `dapp/victory-center.js:259–311,678–684` |
| Embedded Profile Studio | Six Image instances for five unique assets, then a 1024 × 1024 canvas render | `scripts/profile-studio.js:21–28,274–335` |

The app module alone starts eight HTTP reads in the ordinary successful startup path, including the later burn request. This is a source count, not the entire site's measured request count or an estimate of backend fanout. VICTORY does **not** run a continuous interval: its extra refreshes are triggered by initialization, tab entry, wallet changes and its Refresh action. Its existing `state.loading` guard prevents simultaneous `load()` calls, but does not defer the initial work or cache later tab entries.

The five unique Profile assets total **3,762,134 bytes** in the published source inventory:

| Asset | File bytes |
| --- | ---: |
| `assets/profile-nftree-art.jpg` | 37,233 |
| `assets/profile-thickquidity-logo.png` | 1,159,339 |
| `assets/profile-thickquidity-art.png` | 1,386,888 |
| `assets/profile-leafy-sui-frame.png` | 767,765 |
| `assets/profile-crypto-arborist-badge.png` | 410,909 |

The duplicate default-photo/NFTree URL can be coalesced or cached by the browser; it was counted once. File size does not prove cold-cache transferred bytes, compressed transfer size or runtime memory use.

**Fix:** retain the small shared header data needed immediately, and initialize secondary-tab data on first visible entry. Cache an in-flight initialization promise and a bounded last-good result. Make wallet-scoped work conditional on the active feature and current owner. Lazy-load Profile's default assets first, optional frames when selected. Reuse an accepted V3 overview read rather than independently fetching the full endpoint for one header number. Keep critical wallet restoration and pending-transaction reconciliation independent of decorative lazy loading.

**Validation:** cold Swap entry should make no Profile asset request, no NFTree-only read and no VICTORY simulation before those features are needed; first entry must initialize once; rapid repeated tab entry must not multiply reads; wallet replacement must invalidate only its owner-bound results; a previously visited hidden tab should perform no unnecessary polling. Measure these conditions in actual browser request traces before claiming latency or bandwidth improvement.

### S6 — Some hidden UI is repainted repeatedly or wholesale

**Priority P3 · source-confirmed.** Every VICTORY amount input and term change calls the full `render()` (`dapp/victory-center.js:651–654`), which calls `renderLocks()` at line 234. The lock list is rebuilt with `innerHTML` at lines 134–151 even when the Locks view is hidden. Global scroll and resize listeners also read its geometry at lines 99–104 and 667. These are avoidable DOM operations; the audit did not measure lag or a particular lock-list size in a live wallet.

The live STI widget correctly gates its network reads on Stats/document visibility, but its one-second local render timer checks only the child purchase panel's `hidden` flag (`production/sti-purchase-static/sti-widget.js:234`). Leaving Get STI expanded and navigating away leaves this timer repainting a hidden descendant. This is a local render issue, not evidence of continued STI network polling.

**Fix:** update input-dependent VICTORY fields separately; memoize/render lock cards only when their data or action state changes. Short-circuit geometry reads when the outer VICTORY panel is hidden. Gate the STI countdown render on outer/document visibility as well, while maintaining correct expiry on return.

**Validation:** DOM-mutation and render counters while typing, while another tab is active and while the document is hidden; expiry and unlock-state refresh when the user returns.

## Navigation and accessibility findings

### S7 — Navigation is maintained by overlapping handlers, with a reproduced duplicate event

**Priority P2 · isolated reproduction for duplicate dispatch; source-confirmed redundancy.** In `dapp/panel-router.js:111–120`, clicking the active tab invokes `showPanel` in the `if` branch and again afterward. An unchanged-callback fixture recorded two `showPanel` calls for an active Stats click, versus one when changing from Swap to Stats. Each call emits `tree:panel-shown` and `resize` (`panel-router.js:93–94`). Feature listeners can therefore do redundant work even though some, such as VICTORY, individually dedupe it.

The delivered app also has two further navigation click/IntersectionObserver systems (`production/stats-market-static/app.js:1458–1479,1503–1517`). They independently change visual active classes, while the panel router owns the actual visible panel and ARIA selection. A live highlight mismatch has not been established; the overlapping ownership itself is confirmed.

**Fix:** make the panel router the sole authority for tab selection and emit at most one panel-entry event for a navigation action. Remove obsolete scrollspy behavior from the tabbed mode, preserving behavior for any separately served scrolling page that still needs it.

**Validation:** count panel events for active-tab clicks, different-tab clicks, arrow-key navigation, browser Back/Forward and direct fragments. Assert one visible panel and matching active/ARIA states.

### S8 — Embedded Profile Studio loses access to the in-page tab strip and has incomplete keyboard controls

**Priority P2 · source-confirmed and isolated navigation reproduction.** The embedded studio is a panel recognized by `panel-router.js`, but it has no hash-navigation tab. `updateNav('profile-studio')` sets all nine in-page tabs to `tabindex="-1"` and none to selected (`dapp/panel-router.js:56–67`). An isolated evaluation reproduced zero tabbable in-page tabs. The separate `/play/profile-studio/` link remains a normal focusable external-page anchor; it does not restore keyboard entry to the in-page tab strip. The Docs launcher is then in a hidden panel, and there is no Back to Docs link in the embedded panel (`production/normal-swap-static/index.html:552–560`).

Inside the embedded studio, pointer dragging adjusts both horizontal and vertical photo position (`scripts/profile-studio.js:317–327`), but the HTML provides only Zoom and Vertical-position sliders. The canvas has no keyboard handler or focus target. Frame buttons expose selection only through CSS classes, not `aria-pressed` or native radio selection (`scripts/profile-studio.js:269,312–315`; HTML line 557).

VICTORY's three inner tabs update `aria-selected` on click (`dapp/victory-center.js:113–120,655`) but do not implement the arrow-key/roving-focus behavior that the main tablist already provides. Its basic buttons remain Tab-operable; the gap is an incomplete tab-widget pattern, not an inability to click the views.

**Fix:** map auxiliary studio navigation to a persistent in-page tab stop, move focus to the new panel heading when entering from Docs, and add a clear return action. Provide equivalent horizontal crop controls and announce selected frames. Reuse one accessible tab behavior for inner VICTORY views without making transaction actions automatic.

**Validation:** keyboard-only Docs → embedded Studio → Docs/main tabs; frame selection and full two-axis crop; VICTORY Left/Right/Home/End navigation; focus visibility at phone width and zoom. Review the two different Profile Studio destinations as a separate product-navigation consistency decision.

### S9 — Docs copy success and failure have no feedback destination

**Priority P3 · source-confirmed, target absence confirmed by lead live review.** `initDocumentActions` at `production/stats-market-static/app.js:1519–1528` writes the clipboard, then sends both success and failure text to `#swapStatus`. That element is absent from the published main HTML. The `if (status)` guards prevent a crash, but also make both outcomes silent. The clipboard action itself can still succeed.

**Fix:** put a local status region or short button confirmation beside Copy Coin Type; report denied/unavailable clipboard access there. Do not write Docs feedback into another tab.

**Validation:** clipboard success and rejection in an isolated fixture, with a visible and screen-reader-announced local result. Verify the copied coin type exactly.

## Existing behavior to preserve

- The delivered legacy `loadChart()` checks for `#marketChart` and returns immediately (`production/stats-market-static/app.js:533`). The current HTML uses the Noodles iframe. The old 60-second chart timer therefore does not prove recurring chart requests on this page, and null-canvas errors from the older `dapp/app.js` are not live findings.
- The Noodles iframe has a title, lazy loading and an external source link (`production/normal-swap-static/index.html:329–337`). The actual trace above observed late embed requests after leaving Stats; it did not establish long-term polling or a reliable supported pause API.
- STI feed/price reads have visibility checks, in-flight guards, 12-second timeouts and expiry cleanup (`production/sti-purchase-static/sti-widget.js:161–209,232–236`). Preserve those patterns when improving the other data views.
- Canopy uses complete verified snapshots and aligned badges rather than publishing partial ranks. A faster UI must retain those data-quality boundaries.
- Profile artwork is generated locally, without a wallet or uploaded photo. Deferred loading and better error handling must preserve that behavior.
- Existing VICTORY owner-change follow-up, simulation checks and explicit transaction reviews are not permission to remove transaction protections as a performance optimization.

## Validation boundary and follow-up order

Six focused source fixtures were executed without external networking: VICTORY V3 stale context accepted by its real validator; conditional Burn history failure; active-versus-changed navigation dispatch; out-of-order Stats response commit; stale Profile decode failure; and auxiliary-panel tab-stop state. They are not live wallet tests, browser performance measurements or evidence of actual user funds moving. The lead audit owns the canonical browser and CI request/layout trace.

The complete [reproduction code](audits/tree-dapp-secondary-source-fixtures.mjs) and [machine-readable result](audits/tree-dapp-secondary-source-fixtures.json) are retained. Run `node docs/audits/tree-dapp-secondary-source-fixtures.mjs` from the repository root. It first checks all exercised sources against the exact published inventory, evaluates only the relevant functions with controlled dependencies, uses the real pure VICTORY V3 validator, blocks global `fetch`, and writes the result JSON. All six reported behaviors reproduced; external fetch attempts, wallet connections, signatures and submissions remained zero. A successful reproduction records an existing defect, not a fixed application or passing production transaction test.

Suggested first batch: bind VICTORY V3 quotes and preparation to their exact immutable input context, then fix the deterministic Burn helper and status error path, bind Stats refreshes to request identity, and add explicit retry/freshness for Canopy. Next, defer hidden feature initialization and Profile artwork, remove duplicate navigation ownership, and address Profile/Docs accessibility and recovery. Use actual cold/warm request counts, elapsed time, layout and mutation measurements to confirm the benefit of each performance change. Do not bundle a wallet/SDK migration or a transaction-policy change into those fixes.
