# TREE dApp efficiency and reliability audit

**Completed December 6, 2026, America/Chicago.** Browser evidence was collected December 7, 04:31–04:33 UTC. This audit followed completion and publication of the compact Swap update.

**Live application:** [TREE Command Center](https://tree-token.xyz/dapp/#swap)  
**Audited deployment:** `6b1631a2c93863bc27049226`  
**Application source:** `76e2bbc1879a71cb950092606c99f3d335b91394`

## Outcome

The requested Swap experience is live: a compact form using the Command Center's colors, automatic preparation, one ready Swap action that hands off to the connected wallet, collapsed supporting information, and a clickable Route comparison immediately below the button. All four mandatory direct TREE/SUI venues remain part of executable main swaps: Cetus, Turbos, SuiDEX V2 and SuiDEX V3. Aftermath remains optional. The wallet retains control of its own connection, unlocking and approval screens.

The wider audit covers **Swap, Limit, Earn, V3, VICTORY, Stats, Burn, Canopy, Documents and Profile Studio**. It found substantial avoidable loading, plus several asynchronous correctness issues in older modules. The first repair batch should address signing retries and quote identity. Loading and presentation improvements should follow without changing transaction protections.

The audit did not change the older application modules. Its new files are diagnostics, reproductions and evidence. No real wallet was connected and no signature or transaction was requested. The existing application automatically performs public unsigned APR simulations; those reads occurred during the browser audit and are included in its request trace. A successful page walkthrough is not a claim that every wallet-dependent action has been exercised.

## Completed Swap work

The completed release changed only the main entry HTML, main Swap stylesheet, shared main/preview application module, and a new route-comparison helper. The shared wallet, four-pool transaction builder, checked simulation controller, receipt verification, gas-routing module, standalone preview permissions and backend packages remained unchanged.

- Input changes trigger bounded quote and unsigned preparation work after the input settles. The ready **Swap** click invokes the established wallet handoff directly.
- The main form uses the same dark navy surfaces, cyan accents and green-to-teal action treatment as the Command Center. It no longer uses the separate preview's green/gold card treatment.
- Route comparison is available directly under Swap. It shows the selected and alternate measured/quoted allocations; it does not introduce a manual venue or participation selector.
- Swap details, balance options, allocation/pool coverage and full receipt evidence start collapsed.
- Preparation is bounded by form identity, visibility, activity, quote age and single-flight rules. Signing remains tied to an explicit user action. Pending outcomes retain their recovery path.

The candidate passed **19 actual browser checks** at 375px and 1280px, including five real read-only quote cases. Source-bound isolated behavior checks passed **100/100**; the lead's broader focused release set passed **123/123**. These are different scopes, not counts to add together. Canonical publication was separately verified in the browser. The entire **857-path static inventory, 63 complete function records and five schedules** were retained. See the [release record](../production/tree-compact-swap-release-20261206.json), [canonical browser evidence](tree-compact-swap-canonical-validation.json), [backend comparison](tree-compact-swap-canonical-backend-audit.json) and [Swap implementation notes](tree-compact-swap.md).

## How the audit was performed

Four complementary evidence sources were used:

1. **Canonical UI inspection.** Every public tab was visited on `tree-token.xyz`. Both the header's modern Profile Studio and the Docs launcher's embedded studio were inspected. No financial action or photo upload was performed.
2. **Actual browser diagnostics.** A bounded Chromium workflow visited all ten destinations with separate 1280 × 900 and 375 × 900 contexts. It recorded requests, response failures, resource timing, paint, long tasks, visible text, images and layout, and captured screenshots. It was a cold-cache synthetic observation with no CPU/network throttling, not a field performance score or a low-end-phone benchmark.
3. **Published-source review.** Critical inspected files were checked against the immutable release inventory. The delivered `/dapp/app.js` is `production/stats-market-static/app.js`. The historical root `dapp/app.js` differs and was not used to infer live defects. Relevant archived backend hashes also match the preserved deployment.
4. **Isolated asynchronous reproductions.** Actual source functions and validators ran with inert wallet/read fixtures. Seven trading observations and six secondary observations reproduced specific response-order and error-handling problems. Their reports distinguish a reproduced defect from a healthy application test. Real network and wallet execution were disabled.

Primary evidence:

- [Successful browser workflow](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47749709486), source `cb851b207c99e6ef41a553b785ac1f3d5dbd7a96`.
- [Permanent browser summary](audits/tree-dapp-browser-baseline.json); the workflow archive contains the full raw report and screenshots.
- [Trading lifecycle report](tree-dapp-audit-trading-notes.md), [reproduction script](audits/tree-trading-lifecycle-probes.mjs) and [results](audits/tree-trading-lifecycle-probes.json).
- [Secondary UI/lifecycle report](tree-dapp-audit-secondary-notes.md), [reproduction script](audits/tree-dapp-secondary-source-fixtures.mjs) and [results](audits/tree-dapp-secondary-source-fixtures.json), including source locations and acceptance tests.
- [Backend/cache report](tree-dapp-audit-backend-notes.md), including endpoint policies and verified package provenance.

An initial diagnostic run stopped before browser launch because its HTML check did not account for the existing exact Netlify delivery snippet. The corrected run uses the publication verifier's strict normalization and still requires all remaining HTML bytes to match. That harness correction is not evidence of production drift. The measured archive's original methodology sentence says “no simulation”; it describes operator actions. Its trace contains the site's automatic unsigned APR preview. The permanent summary and diagnostic script clarify that distinction.

## Measured loading baseline

Both contexts produced the same initial request pattern on an empty Swap form. No trade amount was entered.

| Observation | Desktop 1280px | Mobile layout 375px | Interpretation |
| --- | ---: | ---: | --- |
| Requests started during the 15-second Swap startup window | 126 | 126 | Includes scripts, images, reads, redirects and third-party requests; not 126 backend executions |
| Recorded resource transfer | 7,164,940 bytes | 7,164,964 bytes | About 7.16 MB, excluding top-level navigation and potentially opaque cross-origin bytes |
| Hidden embedded-Profile artwork | 3,763,634 transfer bytes | 3,763,634 transfer bytes | Five assets, about 52.5% of the recorded resource transfer |
| Public V3 overview requests | 5 | 5 | Five independent consumers of the same URL |
| Public liquidity requests | 2 | 2 | Separate Stats and V3 consumers |
| Public volume requests | 2 | 2 | Separate Stats and V3 consumers |
| First contentful paint | 520 ms | 424 ms | One unthrottled observation per width; not a typical-user guarantee |
| Last recorded initial LCP entry | 672 ms | 620 ms | The command-center watermark was the reported element |
| New requests in the following 20 seconds of blank-Swap idle | 0 | 0 | Good evidence against continuous idle network work in this disconnected state |
| Uncaught page errors over the journey | 0 | 0 | Conditional and connected-wallet cases require the separate source reproductions |
| Document horizontal overflow | None | None | No visible outside elements in sampled main-content views |

Resource timing and page-request events have different scopes. Top-frame resource sums do not include every iframe byte; some cross-origin responses expose zero timing sizes. Consequently, these are **recorded bytes**, not a complete wire capture. The raw sum of layout-shift entries was below 0.001 in these observations; it is not presented as a field CLS score. No long task was recorded during the initial empty-Swap window. Long tasks appeared after the Stats chart was opened; they were not causally attributed to a specific script by this audit.

The five hidden Profile assets contain **3,762,134 encoded body bytes**. Deferring them until the studio is opened is a concrete bandwidth opportunity. It does not justify claiming a 52.5% reduction in render time: downloads overlap, and CPU, connection and cache conditions differ. Other large initial assets include the 1.50 MB watermark, 1.00 MB `thick.png`, and 319 KB Command Center logo. Review appropriate display dimensions and compression while preserving the original artwork and local export quality.

The full ten-destination journey started 341 requests per context, but that is not the Swap startup budget. Opening Stats loads the Noodles chart frame, whose scripts and requests can continue after the Stats panel is hidden. Phase labels record when requests started; many requests labeled “Burn” originated from the already-open chart. They must not be attributed to Burn's implementation.

### Observed service failures

The browser run received HTTP **503 from `/api/tree-nftree` in both contexts**, and one bounded follow-up reproduced “NFTree holder scan did not reach the final page.” The retained handler limits that scan to 20 pages of up to 50 objects, then rejects an incomplete result. This is an object-page ceiling, not a verified count of distinct holders. The frontend explicitly uses Not verified / Error rather than publishing partial figures. The page continued rendering, so this is a particular data-service failure, not a whole-site outage. This older read is also started during an empty Swap visit. Address the complete scan/snapshot strategy and defer the unneeded startup read; do not make partial counts look successful. The response and source-confirmed fallback are documented in the backend notes.

The Slush metadata endpoint also produced a cross-origin error in this synthetic environment, both from the main integration and inside the Noodles frame. No wallet connection was attempted, so this does not establish that a user's installed Slush wallet cannot connect or sign. Keep it as a provider-initialization diagnostic rather than replacing the working wallet integration based on this observation alone. A Noodles analytics beacon aborted when navigating away is not a failed TREE transaction.

## Priority 1: correct action and quote identity

These are the first fixes to make. They were reproduced with controlled local fixtures; the audit did not observe duplicated trades or lost funds on-chain.

### A1. V3 retries a signing method after an error

The V3 compatibility adapter first calls a candidate signing function with a transaction. After an error that is not recognized as rejection, it calls the same function again with a different argument shape. Its object-method branch also retries after an initial rejection. The actual function made two mock signing calls in each corresponding reproduction.

An ambiguous error after a provider has accepted an operation is not proof that the argument shape was wrong. A second call can produce a repeated prompt or another execution attempt. The completed main Swap does not use this speculative fallback.

**Repair:** use the established shared wrapper's known contract once, preserve rejection, and keep unknown outcomes available for read-only reconciliation. Resolve compatibility before a signing invocation. **Acceptance:** exactly one provider invocation for success, rejection, transport error and timeout; no automatic signing from recovery or retries. Detailed source: `dapp/v3-transactions.js:53–70` in the trading report.

### A2. Earn V2 can use an older, weaker slippage minimum

The reproduction requested a quote at 1%, changed to 0.5%, and resolved the newer quote first. When the older response completed, it replaced the current quote. The form still held 0.5%, but the retained minimum was **99,000,000 rather than 99,500,000** in the fixture. The existing identity validator accepted it because it validates the pool, tokens and amount without binding the minimum to the initiating tolerance.

Simulating those bytes can show that they execute; it does not establish that they reflect the user's updated form. The related V3 zap's multi-stage reads also use mutable state without a complete request identity, although the exact reproduced minimum mismatch was the V2 case.

**Repair:** capture token/direction, amount, slippage, owner/network where applicable, range/target and a form revision before reads. Invalidate on every edit before debounce; discard old successes, errors and finalizers. Recheck the same context and quote age at preparation and wallet handoff. **Acceptance:** reversing response order can never replace the current quote, alter its minimum, or clear a newer loading state.

### A3. VICTORY V3 can retain a previously selected position or range

The final V3 reinvest quote guard checks amount and destination, while target position and ticks were captured before a later asynchronous route read. The quote can retain the earlier position/range and minimum while labeling itself with the newer slippage. The fixture changed position, ticks and tolerance during that wait; the resulting quote retained the old target and ticks but passed the existing validator.

Preparation later snapshots the current controls separately. Its last guard checks that those controls stayed unchanged during preparation, not that the retained quote came from those controls. This is a complete-context binding gap. It does not establish the same defect in VICTORY V2, whose tolerance validation is different.

**Repair:** bind every quote leg, position, range, reinvest mode/split, owner and minimum to one immutable context through preparation and approval. **Acceptance:** changing any of those values during either route await makes the old result non-actionable, while an unchanged context still prepares normally. See secondary finding V1 for the exact function and validator evidence.

## Priority 2: recovery, freshness and avoidable work

| Finding | Evidence and practical consequence | Required repair |
| --- | --- | --- |
| **A4. Stale wallet or list responses** | Reproduced old-wallet balances/positions overwriting the newer owner's view in Limit/V3, and a late Past list appearing under Active. This is a UI/action-context defect, not evidence of bypassing chain ownership. | Owner/network/view keys, immediate invalidation on changes, and commit guards for all read completions. |
| **A5. Older action locking and uncertain finality** | Source inspection found actions taking their lock after an await, or lacking a lock, and legacy flows re-enabling actions after a finality timeout without durable pending recovery. | Acquire action locks before the first await; preserve digest and completed multi-step stages; reconcile unknown outcomes without resubmitting. |
| **A6. Phantom-specific V3 receipt parsing** | The pinned Phantom wrapper returns the Sui result union; the V3 parser misses `.Transaction.digest`. An isolated parser test returns null. Ordinary Slush/wallet-standard's flat digest is compatible. | Normalize the supported result shapes and success/failure discrimination once; retain the digest for confirmation. No provider or SDK migration is indicated. |
| **A7. Conditional Burn rendering failure** | A valid nonempty `recentBurns` fixture hits undefined `compact()`, leaving partly updated values and changing status to snapshot. Current live empty history did not hit it. | Supply a local digest formatter and distinguish formatting errors from unavailable chain data; commit a coherent rendered state. |
| **A8. Stats ordering and stale presentation** | Reproduced an old dashboard response overwriting a newer response and its last-good cache. Some public status/age UI is hidden; the header price has an independent one-time lifecycle. | Revision-bound refreshes, visible source/age, and shared accepted market display data. |
| **A9. Canopy recovery and age** | Source shows one startup load, no tab-entry retry or refresh control, a non-advancing age string, and an unbounded wait for optional badge enrichment. The live board itself loaded. | Bounded visible-tab refresh/retry, absolute snapshot timestamps, aligned optional badges and retention of verified complete ranks. |
| **A10. Duplicate public reads and hidden work** | Browser confirms 5 overview, 2 liquidity and 2 volume reads; hidden VICTORY initializes public object reads/APR simulation. | Shared same-key in-flight requests and short display-data freshness windows; first-activation feature loading. Keep executable quotes and owner data separate. |
| **A11. Hidden artwork and Profile recovery** | Browser confirms 3.76 MB of embedded-studio artwork on Swap. A deferred decode fixture shows an older failure revoking/resetting a newer selected photo. Optional frame initialization is all-or-nothing. | Lazy feature/frame loading, selection-bound cleanup, independent default-frame recovery and per-frame retry. |
| **A12. Navigation ownership and keyboard return** | Active-tab callback fires twice in an isolated fixture. Embedded Studio has no matching hash tab, leaving all nine in-page tab stops at −1. | One tab-selection authority and one event per navigation; explicit auxiliary-panel return/focus behavior. |
| **A13. NFTree verification ceiling** | Both actual browser contexts and one follow-up returned 503 because the holder scan did not reach its final page within the current page cap. | Make complete reconciliation scalable through a bounded scan/snapshot strategy, preserve verified timestamps, and avoid starting this secondary read from an empty Swap visit. |

The source reports contain proposed validation for each finding, including late failures as well as late successes. Actions involving money must be checked against the current owner and current form even if chain validation would later reject stale data. Preventing the unnecessary preparation and prompt is part of efficiency.

### Server and cache considerations

The public endpoints already advertise cache policies. V3 overview uses a 20-second freshness window; liquidity and volume have short browser/shared-cache windows and stale-while-revalidate. Owner-specific V3 responses and limit-order data remain private/no-store. Browser `cache: 'no-store'` does not prove every request invokes an origin function, so five browser reads must not be reported as five paid backend runs without server evidence.

The dashboard's upstream helpers have no explicit application deadline and wait for all providers before reading the durable fallback. No live dashboard hang occurred, but a slow provider can delay a usable dated result. A later backend change should read the cache concurrently and use a bounded provider budget while preserving the original verification timestamp.

Static assets currently revalidate with ETags. Long immutable caching is appropriate only after consistently versioning the complete import graph. Applying it to mutable names would risk retaining obsolete transaction code. Coalescing requests and deferring hidden work are safer first improvements than broad cache-policy changes.

## Priority 3: polish and accessibility

- **Documents:** Copy Coin Type directs success/failure text to the removed `#swapStatus` element. The copy can succeed silently. Add feedback beside the actual button with an accessible status announcement.
- **Profile Studio:** the header and Docs launchers open two different implementations. Choose a single intended destination or clearly distinguish them. The embedded editor needs a keyboard-equivalent horizontal crop control and announced frame selection; photos must remain local.
- **VICTORY:** inner tabs lack the full arrow-key pattern; amount edits rebuild the lock list even when its view is hidden. Update only dependent fields and render lists when their data changes.
- **STI in Stats:** network reads already have visibility and timeout guards. Its local countdown render can continue after leaving Stats if the child purchase panel stays expanded. Add the outer-panel visibility check without weakening quote expiry on return.
- **Chart lifecycle:** consider pausing or unloading the third-party frame after Stats is hidden, with a deliberate choice about preserving chart state. The trace shows ongoing work after leaving Stats; it does not justify a claim that the chart polls indefinitely.

## Coverage by tab

| Tab | What was checked | Outcome / work to schedule |
| --- | --- | --- |
| **Swap** | Canonical main form, real read-only quote cases, route comparison, mobile/desktop layout, preparation and recovery tests | Requested UX release complete. No new material defect established in the inspected main lifecycle. Shared startup overhead still affects it. |
| **Limit** | Public controls, rate/config loads, quote/order source, isolated owner and Active/Past races, cancellation flow | Fix stale view/owner writes and early action locking. |
| **Earn** | Public V2 farm/zap view, quote/build logic, actual-function slippage race, hidden position/reward read flow | Fix quote identity first; then same-key reads, pending-stage recovery and visibility. |
| **V3** | Pools/positions/Zap workspace, disconnected layout, exact signing adapter/parser, owner-response race | Remove speculative signing retries; normalize pinned results; bind owner/context. Disconnected “not verified” positions are expected, not an audit failure. |
| **VICTORY** | Public statistics/APR, views, reinvest source and deferred V3 quote fixture | Fix target/range/tolerance identity; defer hidden reads; improve local rendering and tab keyboard behavior. |
| **Stats** | Settled market figures/STI, chart, actual network trace, out-of-order dashboard fixture | Add refresh identity/freshness; coalesce shared metrics; manage third-party chart lifecycle. |
| **Burn** | Live headline data and empty recent-history state, nonempty-history fixture | Fix the conditional formatter and partial status fallback. No burn was performed. |
| **Canopy** | Loaded ranks/tiers/badges, snapshot handling, retry/age source | Add bounded retry/refresh and accurate age while preserving complete verified ranks. |
| **Documents** | Resource destinations, coin-type display, embedded studio launcher, clipboard-feedback target | Add local copy status and consistent Studio navigation. Content review of linked papers is outside this runtime audit. |
| **Profile Studio** | Both implementations, modern desktop/mobile layout, images, embedded local-image decode fixture and controls | Defer hidden artwork, fix decode ordering and optional-frame failure, unify entry points and keyboard access. No personal image was supplied. |

All sampled destinations fit both tested widths. No uncaught page errors occurred in the actual disconnected walkthrough. That finding coexists with the reproduced conditional Burn failure and connected-action defects: their triggering states were intentionally exercised in isolated fixtures rather than with a funded wallet.

## Implementation sequence and acceptance gates

### Batch 1 — transaction and context reliability

Address A1–A3 first, then owner/view binding and pending recovery. Keep the established wallet wrapper and pinned packages. Add focused deferred-response and call-count regressions, and assert that exactly checked bytes retain the same owner, form and minimums until handoff. No mock may see a second wallet call after rejection or ambiguous failure. A confirmation retry must be read-only.

### Batch 2 — remove startup work the visitor did not request

Create one shared public-read layer with in-flight reuse, short explicit freshness and bounded reads. Initialize secondary data and artwork when their tab first becomes visible; reuse successful results within their freshness window. Preserve wallet restoration and pending-transaction reconciliation independently of lazy decorative features.

Measurable targets for a repeated identical blank-Swap audit:

- Zero embedded-Profile artwork requests before opening that studio.
- At most one in-flight public V3 overview request shared by initial consumers.
- No duplicate same-key liquidity or volume requests, and no need to start those panels solely because Swap opened.
- No hidden VICTORY APR simulation before the VICTORY data is needed.
- No new repeated background reads during blank/hidden idle, while return-to-tab refresh remains correct.

Report measured before/after bytes and requests. Do not promise a specific latency percentage before observing it under the same conditions. Add a warm-cache pass and a throttled mobile pass when implementing the performance changes; these resolve the remaining repeat-visit and slower-device risks.

### Batch 3 — data recovery and interaction polish

Repair Burn formatting, Stats ordering, Canopy retry/age, NFTree complete-scan availability, Profile decoding, local Docs feedback and tab focus. Verify the accessible flows with keyboard navigation and response failures, not just happy-path screenshots. Preserve the current visible market data methods and never publish partial Canopy ranks or NFTree holder scans as complete.

## Guidance and boundaries

The current [MystenLabs skills README](https://github.com/MystenLabs/skills) was checked for this request. Applicable guidance was read in [frontend-apps/SKILL.md](https://github.com/MystenLabs/skills/blob/main/frontend-apps/SKILL.md), with `setup.md`, `react.md`, `non-react.md`, `queries.md`, `transactions.md` and `limitations.md`. The decisions here use the relevant imperative transaction, query identity, visibility and lifecycle guidance. The backend reviewer additionally consulted `accessing-data/SKILL.md`.

Existing published wallet/SDK pins were checked against their actual source contracts. This audit does not treat an older version number as a defect and does not propose a framework, wallet or SDK migration. It also does not claim a comprehensive Move-contract security audit, a real-provider test for every wallet, a funded test of every action, a longitudinal uptime study, or field Core Web Vitals. Those are distinct scopes.

The user does not need to sell TREE or perform another purchase for these fixes to be made concrete and tested. The next engineering work is the first narrow reliability batch, followed by the measured loading improvements. Keep all user-facing review and released pages on `tree-token.xyz`.
