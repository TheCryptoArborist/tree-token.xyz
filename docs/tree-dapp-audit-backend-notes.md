# Read-only dApp audit: shared reads, server fanout and caching

## Scope and evidence

This audit follows the compact swap publication on deploy `6b1631a2c93863bc27049226`, with application source `76e2bbc1879a71cb950092606c99f3d335b91394`. It covers initial script loading, shared public data requests, the corresponding retained backend handlers and live HTTP cache headers. It makes no application, configuration, SDK, backend or deployment changes, and performs no wallet connection, signature or transaction. The all-tab browser timing and transfer measurements are collected separately by the read-only efficiency workflow; the HTTP timings below are not browser load-time measurements.

The main entry is [production/normal-swap-static/index.html](../production/normal-swap-static/index.html). Its 16 external script tags and 15 stylesheet links all resolve to paths present in the 857-file published inventory. Shared scripts were downloaded from the canonical site and checked against that inventory before inspecting their behavior:

| Delivered path | Matching repository source | SHA-1 |
|---|---|---|
| `/dapp/app.js` | `production/stats-market-static/app.js` | `2cf96ab7c214482c9df068af6f6d962a37302865` |
| `/dapp/panel-router.js` | `dapp/panel-router.js` | `3064000549d9eac55c1d28e78174e543a7f96eed` |
| `/dapp/limit-orders.js` | `dapp/limit-orders.js` | `8b2c6be8c57c12bd319a1fc85aa6832cb5f160ab` |
| `/dapp/v3-workspace.js` | `dapp/v3-workspace.js` | `2a10b24345bc03691b8d2c390ff75f8c4597d917` |
| `/dapp/victory-center.js` | `dapp/victory-center.js` | `5247f64b488bc7280cef6672e938720cdfbbd733` |

The working-tree `dapp/app.js` is **not** the delivered main application script. Findings or changes based on that historical file alone would be unreliable. In particular, the live HTML uses the lazy Noodles iframe and has no legacy `#marketChart`; the published legacy `loadChart` returns immediately when that canvas is absent. Its old canvas request path is not an active startup cost here.

## Findings supported by inspected current source

### 1. Several modules request the same public V3 overview independently

The following functions call `/api/tree-v3-overview` without an owner:

| Consumer | Purpose | Trigger |
|---|---|---|
| `production/stats-market-static/app.js` → `loadSuiHeaderPrice` | Header SUI price | Main app initialization |
| `dapp/swap-preview/app.js` → `loadMainPrices` | Main swap fiat estimates | Main initialization and relevant activity refresh |
| `dapp/limit-orders.js` → `loadLiveRatio` | Limit reference ratio and prices | Limit initialization, after configuration |
| `dapp/v3-workspace.js` → `loadPool` | SuiDEX V3 public pool panel | Workspace initialization |
| `dapp/earn-v3-zap.js` → `loadPool` | Verified pool for the V3 zap view | First successful binding to the workspace markup |

The five modules do not share an in-flight promise or a public response snapshot. The V3 workspace, Limit and zap initializations run even when Swap is the visible panel. The exact browser count and ordering depend on module completion and should be taken from the separate browser trace, rather than inferred as five simultaneous origin invocations.

On an origin execution, [tree-v3-overview.ts](../netlify/functions/tree-v3-overview.ts) concurrently reads the pool over gRPC, fetches CoinGecko reference prices and fetches SuiDEX analytics. The reference-price and analytics requests have six- and nine-second abort deadlines. The public response is cacheable; an owner-specific position scan is explicitly `private, no-store`.

**Recommended first optimization:** share one in-flight public overview request and a short, explicitly dated display snapshot among these consumers. Keep a deliberate Refresh path and invalidate stale data. Defer hidden tab consumers until first activation, while retaining the header and main swap's necessary price display. This should initially be a frontend-only change. It does not authorize caching owner-specific scans, checked swap bytes, gas comparisons or execution decisions in the same shared entry.

### 2. Stats and V3 both initiate liquidity and volume reads on startup

The published main app calls `loadLiquidity` and `loadVolume` at initialization. `dapp/v3-workspace.js` separately calls `loadExternalPoolMetrics`, which fetches those same two endpoints. Both call sites use browser `cache: 'no-store'`, and neither shares an in-flight request. These public metrics are needed when their panels are displayed, but the current initial reads also start while those panels are hidden.

The corresponding origin work differs substantially:

| Endpoint | Work on an origin execution | Existing response cache policy |
|---|---|---|
| `/api/tree-liquidity` | One GraphQL query batches eight recognized pool objects; one CoinGecko request supplies reference prices | `public, max-age=20, s-maxage=30, stale-while-revalidate=60` |
| `/api/tree-volume` | CoinGecko reference prices, then eight pool transaction-history scans in parallel; each scan can paginate and complete transaction events | `public, max-age=30, s-maxage=60, stale-while-revalidate=120` |
| `/api/tree-nftree` | NFTree holder pagination plus sale/mint pool data; one shared 20-second abort budget | `public, max-age=30, s-maxage=60, stale-while-revalidate=180` |

The volume handler permits at most 20 transaction pages per pool and separately bounds event pagination. Its live sample reported eight pools, 12 transaction pages, 54 recognized swaps, 49 per-pool transaction counts and complete coverage. The `eventPages: 53` field includes initial event pages carried in transaction responses; it must not be described as 53 additional network requests. No change to the complete-coverage rule is recommended.

**Recommended first optimization:** coalesce each identical public request across Stats and V3, then load the metric panels on demand. This reduces redundant frontend work even when a CDN serves the responses. Browser `no-store` prevents use of the browser's HTTP cache; it does not by itself prove that every request bypasses Netlify's shared cache or invokes the origin. Request counts should not be converted directly into function-invocation counts without server evidence.

### 3. Hidden VICTORY initialization performs public Sui reads and a read-only simulation

`dapp/victory-center.js` imports Transaction, gRPC and BCS at module load. Its `init` calls `load` on the normal canonical host even if VICTORY is hidden. Before checking for a connected owner, `load` requests four public objects and runs the public emission/configuration preview simulation. Connected-owner balances and lock scans are gated on an owner, and the function already rejects overlapping calls with `state.loading`.

This is read-only activity, not a wallet approval or transaction. It nevertheless adds work to initial page loading when the visitor has only opened Swap. Defer the initial public VICTORY read until its panel is shown, and reuse its successful snapshot for an explicit freshness interval. Preserve the existing loading guard, owner transitions, complete reward verification and user-triggered transaction flow. Moving these reads does not require replacing the established SDK or signing integration.

### 4. Dashboard fallback is delayed by upstream requests without explicit deadlines

[tree-dashboard.ts](../netlify/functions/tree-dashboard.ts) starts the configured Noodles detail request, Noodles price/volume request and CoinGecko cross-check, then awaits all three before reading the durable last-verified cache. Its two HTTP helper functions do not attach an AbortSignal or an explicit per-request timeout. They catch failed responses, but a pending upstream request can postpone a usable fallback until the platform or network rejects it.

This is a source-confirmed resilience opportunity; no live dashboard hang was observed in this audit. The live sample returned HTTP 200 with `live.status: ok`, Noodles data and a fresh verified time. A later backend change could read the durable cache concurrently, bound the live-provider budget and fall back with the original verification timestamp. Such a change would require a separately reviewed backend package; it is not part of the completed static swap release.

## Live HTTP cache observations

Seven read-only canonical GETs were sampled from `2026-12-07T04:31:23Z` through `04:31:40Z`. Every request returned HTTP 200. No cookie, wallet or owner was supplied. The observed response headers were:

| Resource | Cache-Control | Other observations |
|---|---|---|
| `/dapp/` | `public,max-age=0,must-revalidate` | ETag present; HTML 86,353 decoded bytes |
| `/dapp/app.js?v=20260901-1` | `public,max-age=0,must-revalidate` | ETag present; JavaScript 86,975 decoded bytes |
| `/dapp/swap-main.css?v=20261207-compact1` | `public,max-age=0,must-revalidate` | ETag present; CSS 36,463 decoded bytes |
| `/api/tree-v3-overview` | `public,max-age=20,stale-while-revalidate=60` | `status: ok`, public pool response |
| `/api/tree-liquidity` | `public,max-age=20,s-maxage=30,stale-while-revalidate=60` | `status: ok`, all eight recognized pools checked |
| `/api/tree-volume` | `public,max-age=30,s-maxage=60,stale-while-revalidate=120` | `status: ok`, complete eight-pool coverage |
| `/api/tree-dashboard` | `public,max-age=30,s-maxage=60,stale-while-revalidate=120` | `live.status: ok`, Noodles verified time `2026-12-07T04:31:40.422Z` |

Each sample reported `Cache-Status: "Netlify Edge"; fwd=miss; fwd-status=200; stored`. These are observations from this audit host and time window, not evidence that Netlify never serves cache hits. Wall-clock samples ranged from 1.171 to 7.073 seconds and include audit-host transport/proxy work; they must not be presented as browser LCP or origin-only execution time.

The static policies favor revalidation and release freshness. Long immutable caching is a possible later optimization only after consistent content-versioned URLs are established for the affected import graph. Applying an immutable policy to mutable names such as `/dapp/app.js` would risk serving old application code. No blanket cache-policy change is recommended for transaction, quote, wallet or owner-specific endpoints.

## Backend source provenance and retained safeguards

The six retained ZIPs for `tree-dashboard`, `tree-v3-overview`, `tree-liquidity`, `tree-volume`, `tree-nftree` and `tree-chart` were hashed locally. Each SHA-256 matches both `production/manifest.json` and the independently read current deployment record. These are the same archived handlers covered by the project's backend source-parity process; the compact release did not rebuild them. The complete current backend inventory is recorded in [the canonical audit](tree-compact-swap-canonical-backend-audit.json).

Several existing safeguards should remain intact:

- V3 owner-specific position responses and limit-order API responses use private/no-store policies.
- Wallet-dependent balance/position reads return early without an owner.
- The V3 1.5-second wallet-state timer normally returns when the owner is unchanged; it is not a repeating network scan every 1.5 seconds.
- Exposure and badge views consume complete cached snapshots, with stale status and original snapshot time, instead of starting a holder/LP scan from each viewer.
- The swap planner and checked transaction modules retain their separate freshness, amount, owner and four-pool verification rules. Display-data reuse must not become execution-data reuse.

The live MystenLabs README, `frontend-apps/SKILL.md`, `frontend-apps/queries.md`, `frontend-apps/limitations.md` and `accessing-data/SKILL.md` were consulted for this audit. Relevant guidance is to gate owner-dependent queries, bind reads to the correct wallet/network, and distinguish successful execution from a returned digest. No migration or new indexer is proposed; the repository's pinned working integration remains protected.

## Next measurement and implementation boundary

Use the separate actual browser trace to measure request counts, transferred bytes, initial rendering and inactive-tab work before setting a performance target. The most direct first change is shared public-read deduplication plus first-activation loading for hidden tabs. Keep the observed output semantics, refresh controls, account-specific cancellation and transaction approvals unchanged. The UI audit separately covers same-tab event duplication, Stats refresh races, conditional Burn rendering and eager Profile Studio images; those findings are intentionally not duplicated here.

## Measured browser appendix — December 6, 2026

[Read-only audit run 47749709486](https://github.com/TheCryptoArborist/tree-token.xyz/actions/runs/47749709486) observed the canonical deployment from `2026-12-07T04:31:04Z` through `04:33:45Z` (December 6 in America/Chicago). Audit source was `cb851b207c99e6ef41a553b785ac1f3d5dbd7a96`; the application source and deployment remain those identified above. Its two fresh Chromium contexts used 1280- and 375-pixel viewports, disabled the browser HTTP cache through request interception, and applied no CPU or network throttling. These are bounded synthetic observations, not field Core Web Vitals or measurements from a physical phone. No wallet connection, quote input, signing or submission occurred.

| Initial Swap observation | Desktop, 1280 px | Mobile layout, 375 px |
|---|---:|---:|
| Startup requests | 126 | 126 |
| Same-origin / external requests | 86 / 40 | 86 / 40 |
| Same-origin API requests | 17 | 17 |
| Public overview / liquidity / volume requests | 5 / 2 / 2 | 5 / 2 / 2 |
| Exposed resource transfer plus HTML navigation | 7,184,710 bytes | 7,184,734 bytes |
| First contentful paint | 520 ms | 424 ms |
| Last initial LCP observation | 672 ms | 620 ms |
| DOMContentLoaded / load | 862 / 1,110 ms | 555 / 740 ms |
| Requests started during the following 20-second Swap idle window | 0 | 0 |
| Uncaught page errors across the full journey | 0 | 0 |

The five overview requests started within the first 1.30 seconds on desktop and 0.97 seconds on the mobile layout. The source-identified duplicate reads are therefore observed, rather than hypothetical: coalescing these three identical public endpoints could eliminate six startup requests while preserving one initial read of each. This is a browser-request reduction, not a claim of six fewer origin executions; CDN delivery and backend invocation were not instrumented.

The initial top-document Resource Timing buffer contained 119 completed records in each context. Seven cross-origin records exposed zero sizes, and failed or redirected requests do not necessarily map one-to-one to those records. Accordingly, the approximately 7.18 MB figure is the exposed transfer total, not a complete wire-byte count or evidence of cache hits. Image response bodies accounted for 6,655,195 encoded bytes; the command watermark alone was 1,500,391 bytes and was the observed initial LCP element. The separately documented eager Profile images are included in this startup total. All 17 same-origin API responses together exposed only 24,947 bytes on desktop and 25,013 bytes on mobile: API deduplication targets unnecessary requests and server work, while image loading is the larger byte-saving opportunity.

Each full tab journey recorded 341 requests, including 215 external requests on desktop and 216 on mobile. The Stats Noodles iframe continued loading asynchronously after later tab clicks. A request's phase label records the current observation window; it does not establish that Burn, Canopy or Documents caused the request. The initial Swap idle window added no requests or resource completions, so this trace supports startup work reduction rather than a claim of continuously repeated idle polling.

### Observed availability failures and their handling

`/api/tree-nftree` returned HTTP 503 in both startup contexts, after approximately 3.02 and 3.08 seconds. One bounded follow-up GET at `2026-12-07T04:36:15.529Z` also returned 503, with `Cache-Control: no-store` and the body:

```json
{"status":"error","generatedAt":"2026-12-07T04:36:20.831Z","error":"nftree-verification-unavailable","message":"NFTree holder scan did not reach the final page."}
```

In the inspected retained handler, this exact message comes from rejecting `holderScanReachedEnd: false`; its holder loop can return that flag after reaching the 20-page ceiling of up to 50 objects per page. This points to the existing pagination ceiling rather than the timeout path. The audit did not capture the upstream pages, and the error response does not report a holder count. A later fix should preserve complete reconciliation and address the scan/snapshot strategy rather than publish partial holder totals.

The published `loadNftree` catch handles this failure without an uncaught page error: it sets NFTree fields to **Not verified**, marks the group **Error**, and explains that complete collection and sale-pool reconciliation could not be verified. This is a source-confirmed explicit failure state, not a successful fallback or a separately observed visible NFTree panel in the browser trace. The seven successful HTTP samples above did not include NFTree.

The trace also records a Slush metadata request blocked by CORS from the main TREE origin, and another from the Noodles iframe. These were caught console/network errors, not uncaught page errors. No wallet-provider approval flow was exercised, so the audit does not establish whether this metadata failure affects real wallet interaction. The Noodles telemetry request aborted when navigating to Profile Studio is excluded from application-failure findings.
