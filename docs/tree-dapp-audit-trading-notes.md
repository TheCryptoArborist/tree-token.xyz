# TREE dApp efficiency audit — trading and wallet lifecycle

## Scope and evidence boundary

Read-only audit of the live main Swap, Limit, Earn V2, native SuiDEX V3 workspace and the shared wallet adapter. Evidence was collected on December 7, 2026 UTC, during the evening of December 6 in America/Chicago. No application code was changed, no real wallet was connected, and no signing, transaction submission or deployment was performed.

The reference is locked deployment `6b1631a2c93863bc27049226`, application source `76e2bbc1879a71cb950092606c99f3d335b91394`, and the complete inventory in `production/tree-compact-swap-release-20261206.json`. The source binding in `docs/audits/tree-trading-lifecycle-probes.json` verifies twelve inspected files against the published SHA-1 inventory and records their SHA-256 hashes. Canonical main HTML is `production/normal-swap-static/index.html`, published as `/dapp/index.html`.

One source discrepancy was caught during binding: historical local `dapp/app.js` has SHA-1 `177fed9f6ebb4aa7f52d9be71cfaa747070c376b`, while the release inventory and freshly read canonical file both have `2cf96ab7c214482c9df068af6f6d962a37302865`. The differences concern holder-data rendering and a missing-chart guard. The startup calls used below were checked against the actual canonical asset; their source excerpts and full-source hashes are in `docs/audits/tree-trading-live-app-excerpts.json`. Future work on this asset must start from the canonical version, not overwrite those published improvements with the historical local file.

Current MystenLabs guidance was consulted live: `frontend-apps/SKILL.md`, `queries.md`, `non-react.md`, `transactions.md` and `limitations.md`, after reading the current repository README. The applicable principles are owner/network-bound read identity, cleanup, one deliberate signing request, and transaction confirmation before balance refresh. Package-specific conclusions below were checked against the exact browser pins. Existing pins and the absence of a framework migration are not defects.

## Priorities

| Priority | Finding | Evidence strength | Main consequence |
| --- | --- | --- | --- |
| P1 | V3 compatibility probing can invoke signing twice after one action | Actual adapter executed with inert mock wallet; two calls reproduced | Repeated wallet prompts or another execution attempt after an ambiguous error |
| P1 | Earn V2 can retain a quote with weaker slippage than the selected setting | Deferred-response reproduction plus builder inspection | The displayed current setting is not necessarily the swap-output minimum used to build |
| P2 | Limit and V3 accept stale owner or tab responses | Three deferred-response reproductions | Wrong-wallet balances/positions or Past orders displayed under Active |
| P2 | Legacy actions lack consistent single-flight and pending-outcome recovery | Direct control-flow inspection | Duplicate preparation/prompts and retrying an already submitted action after a timeout |
| P2 | V3 digest parser omits the pinned Phantom execution result | Exact-version contract plus isolated parser reproduction; no real Phantom session | A successful execution can be treated as missing its digest |
| P2 | Separate startup consumers and hidden wallet panels repeat reads | Bound source call sites; canonical general-app startup verified | Avoidable request bursts and position/reward work before the user opens those panels |

P1 means address before spending effort on purely cosmetic speed improvements. This is a reliability prioritization, not evidence of lost funds or duplicated on-chain trades. Several findings can be solved together through small request-identity and action-lifecycle helpers, without a wallet or SDK rewrite.

## 1. V3 retries a wallet method after errors

**Source:** `dapp/v3-transactions.js:53–70`; callers at `261`, `303`, `363`, `406` and `519`. The shared adapter contract is already explicit at `scripts/wallet.js:622–655`.

The V3 layer scans window globals for possible signing functions. For a matching function it first calls `value(transaction)`. If that throws an error whose message does not look like cancellation, it immediately calls the same function again with `{ transaction }`. The object-method branch is less restrictive: it tries a second argument shape even after the first method reports user rejection. It may continue searching after both attempts fail.

The audit runs the actual adapter against two inert mock wallets. A mock that reports a transport disconnection after submission is called twice. A mock object method that reports “User rejected” is also called twice. These are function-call counts, not real submissions or confirmed chain activity. The object shape branch is a compatibility fallback; the direct-function branch is applicable to the current shared wrapper.

**Fix:** call the existing shared wrapper once. Resolve the supported method and argument contract before invoking it. After invocation, propagate rejection, capture any returned digest, and preserve an unknown outcome for reconciliation. A transport failure must not be used to infer that the argument shape was wrong. Preserve the current explicit wallet gesture and confirmation checks.

**Validation:** one mock invocation for success, rejection, timeout and ambiguous transport error; a reported digest remains available for read-only confirmation; none of these cases automatically submits again. Add both direct-function and object-adapter fixtures only if both are intentionally supported. Do not test with a real purchase or sale merely to validate call count.

## 2. Earn quote responses are not bound to the complete current form

### Exact reproduction: V2 slippage

**Source:** `dapp/earn-transactions.js:124–142`, edit handlers `268–271`, execution `174–201`; `dapp/earn-transactions-core.js:45–50` and `108–145`.

The quote request captures the amount and sends the then-current token/slippage values, but its response check only compares returned amount with the amount captured by that request. It does not establish that the request still represents the current form. Clearing a quote or replacing a debounce timer does not invalidate an already running fetch.

The isolated reproduction starts a 2 SUI zap quote with 1% slippage, changes the current setting to 0.5%, and starts a second quote. The current response resolves first with minimum `99,500,000`. The old 1% response then resolves with minimum `99,000,000` and overwrites it. The application still reports a 50-basis-point setting. Its existing V2 core identity validator accepts the old route because it checks pool, tokens and amount, not slippage. The builder copies the retained `quote.minAmountOut` into the swap, while using current slippage elsewhere. Simulations can establish that such a transaction executes; they do not repair the mismatch between the selected tolerance and its swap minimum.

### Related source pattern: V3 zap

**Source:** `dapp/earn-v3-zap.js:62–84`, `88–113`, handlers `120–124`.

V3 has a two-stage probe/optimized quote. Its asynchronous steps reread token, range, pool and slippage from mutable state. It writes `swapRaw` and `quote` without a request revision, and the execution check at line 98 only compares the retained quote amount to the retained swap amount. It does not bind both to the current complete form or a quote timestamp. The exact V2 slippage sequence was reproduced; the V3 concern is confirmed from its request/write/build path, not a claimed live provider failure.

**Fix:** create an immutable request identity covering direction/token, total amount, slippage, range/target where relevant, owner/network where the result is owner-dependent, and a monotonically increasing form revision. Invalidate that revision immediately on edits, before the debounce fires. Abort superseded read requests where possible and discard every late result. Validate the quote's minimum against its requested slippage and its complete identity at the builder boundary; apply an explicit age/expiry. Snapshot the same context throughout unsigned preparation and check it again before wallet dispatch. Preserve the existing checked simulations.

**Validation:** resolve changed-slippage, changed-token, changed-range and edited-away-and-back requests in reverse order. Only the current identity may change the displayed quote or enter preparation. Test a late failure as well as a late success. A stale result must neither reset the current loading state nor erase a newer valid result. Verify the transaction minimum against the chosen tolerance.

The VICTORY audit owner was separately informed of its V3 target/range variant. `victory-center.js:491–507` captures target/ticks before its final await but guards only amount/destination. `executeVictoryV3Reinvest:562–583` snapshots current settings separately from the retained quote. `validateVictoryV3Quote` validates well-formed ticks/IDs and a slippage tag, not that the quoted target/range still equals the selection. VICTORY V2 has an explicit quote-slippage validator; the Earn V2 reproduction should not be generalized to it without a matching scenario.

## 3. Limit and V3 allow stale owner or tab reads to win

**Limit balances:** `dapp/limit-orders.js:164–173` captures the wallet before awaiting two balances, then assigns the result without comparing that owner to the current wallet. `renderForm` does not reject a mismatched `balanceOwner`. The wallet listener at `322` starts a new load but does not prevent an old load from completing. Reproduction: wallet A starts, B starts, B resolves, then A resolves. Current wallet is B while stored/displayed balances are from A.

**Limit Active/Past:** `dapp/limit-orders.js:285–292` updates the shared selected tab, awaits the request, then unconditionally assigns orders. `renderOrders:267–281` labels cards and supplies cancellation controls using the current tab, not the request's tab. Reproduction: a Past request starts, Active starts and resolves, then Past resolves last. Final state is Active with the Past order list. Wallet changes also leave an existing list until a new result replaces it.

**V3 positions:** `dapp/v3-workspace.js:1013–1037` writes `positionsLoadedFor` and renders a result without verifying that its owner is still current. `refreshWalletState:1039–1055` can clear or replace owner state while an old request remains active. Reproduction: B's positions render, then A's old result renders and becomes `positionsLoadedFor`, while the selected owner remains B.

These are display and action-context defects. Existing builders, simulations and chain ownership checks are additional protections; the audit does not establish cross-wallet fund access. Even when the chain rejects a stale action, the unnecessary reads, simulation and wallet friction are avoidable.

**Fix:** one current owner/network/view key per data set, with revision tokens and same-key in-flight reuse. Clear owner-specific data as soon as the owner changes. Apply results only if the full key still matches. Keep Active and Past caches distinct or bind rendering to a response's tab. Disconnect must invalidate outstanding writes. Refreshes after finalized transactions should invalidate only the affected owner and data set.

**Validation:** the three audit scenarios become negative regression tests: after fixing, A may never render under B and Past may never render as Active. Also test disconnect while a read is pending, repeated identical refresh coalescing, and a late error after a newer success.

## 4. Legacy action locking and uncertain confirmation need a consistent contract

**Sources:** Earn `submitAndFinalize:154–161`, `stakeExisting:204–216`, `claimVictoryRewards:218–246`; Limit `createOrder:234–249`, cancellation `296–309`; V3 `waitForFinality:81–87` and action `finally` blocks.

The ordinary main Swap has persistent pending recovery. The older trading modules generally wait up to 60 seconds after submission, then route any exception into an error state and re-enable the action. They do not preserve a durable pending attempt in the inspected flow. A confirmation timeout is different from a confirmed chain failure. Retrying from an undifferentiated error state risks repeating work after an action already reached the network.

There are also specific early-lock gaps. `stakeExisting` has no single-flight guard. Reward claim checks `claimingVictory`, but only sets it after awaiting the SUI balance; two clicks can pass the first check. Limit cancellation waits for its website confirmation before setting `busy`, does not check `busy` at entry, and its per-order cancellation buttons are not disabled by `updateAction`. These call paths can prepare concurrent actions or prompts. No real duplicate transfer was attempted or observed.

**Fix:** take a scoped action lock synchronously before the first await; release it after pre-submission cancellation or verified terminal status. Snapshot owner/network/action/input and recheck them before dispatch. Persist a minimal owner-bound attempt and digest as soon as available. On uncertain confirmation, offer a read-only confirmation retry and retain the transaction link. Do not automatically retry signing or resend because a finality read timed out. Multi-step zap/stake must preserve which step finalized, so a canceled second step never repeats the completed first step.

**Validation:** rapid double-click before balance fetch, overlapping actions, wallet change during preparation, timeout after a returned digest, successful reconciliation after reload, and canceling the second approval after a successful liquidity step. Mocks should assert one wallet dispatch per deliberate action and zero dispatches from reconciliation.

## 5. V3 does not parse the pinned Phantom result shape

**Source:** `dapp/v3-transactions.js:81–84`; `scripts/wallet.js:626–655`.

This finding is provider-specific. The ordinary wallet-standard path calls the browser-pinned `@mysten/wallet-standard@0.21.14` helper, whose output includes top-level `digest`; the V3 parser supports that shape. Slush is not established as broken by this finding.

The separate Phantom branch directly returns `_getClient().executeTransaction(...)`. The exact browser-pinned `@mysten/sui@2.23.1` gRPC client returns the `TransactionResult` discriminated union: a successful object stores its transaction under `.Transaction`. The V3 parser accepts top-level/nested legacy fields, but omits `.Transaction.digest`. The exact parser returns `null` for a successful union fixture. The following finality helper then reports “The wallet returned no transaction digest.”

Primary pinned source contracts consulted live:

- `https://cdn.jsdelivr.net/npm/@mysten/wallet-standard@0.21.14/src/wallet.ts`
- `https://cdn.jsdelivr.net/npm/@mysten/wallet-standard@0.21.14/src/features/suiSignAndExecuteTransaction.ts`
- `https://cdn.jsdelivr.net/npm/@mysten/sui@2.23.1/src/grpc/client.ts`
- `https://cdn.jsdelivr.net/npm/@mysten/sui@2.23.1/src/client/core.ts`
- `https://cdn.jsdelivr.net/npm/@mysten/sui@2.23.1/src/client/types.ts` (`TransactionResult`, lines 338–348).

**Fix:** normalize the supported wrapper result once, preserving success/failure discrimination and a digest for recovery. Do not translate an unknown shape into a new signing attempt. Add fixtures for the existing standard result, successful gRPC union, failed union and malformed response. A real Phantom session was not used; the source contract and parser mismatch are verified, while an end-to-end provider failure remains unobserved.

## 6. Coalesce public reads and delay hidden owner work

### Repeated startup consumers

Five separately initialized consumers request `/api/tree-v3-overview`:

| Consumer | Exact source location |
| --- | --- |
| Header SUI price | Canonical `/dapp/app.js:133–145`, startup at `1492`; canonical excerpts are attached |
| Main Swap price display | `dapp/swap-preview/app.js:334–343`, startup at `1378` |
| Limit live ratio | `dapp/limit-orders.js:175–195`, initialization at `328` |
| V3 pool overview | `dapp/v3-workspace.js:837–857`, initialization at `1227` |
| V3 zap pool context | `dapp/earn-v3-zap.js:41`, initialization at `128` |

The V3 workspace also reads `/api/tree-liquidity` and `/api/tree-volume` at `777–781`, while the canonical general application starts its own reads at `1489–1490`. These are source call counts. They are not measured upstream RPC counts or byte/latency savings: browser/CDN caches can affect the actual network cost. The overview backend advertises public caching at `netlify/functions/tree-v3-overview.ts:60`; that does not coalesce independent JavaScript promises or owner reads.

### Hidden wallet work

- Earn V2 wallet events at `dapp/earn-transactions.js:278` trigger balances and positions without checking whether Earn is open. When a farm position exists, `loadV2Position:77–107` reads the pool and constructs/simulates a claim to estimate rewards. Its builder rescans the farm at `earn-transactions-core.js:330–345`, although the loader just read it.
- V3 zap initializes balance/pool reads and responds to wallet events at `dapp/earn-v3-zap.js:126–129`, independently of whether the panel is visible.
- V3 positions refresh on wallet events at `dapp/v3-workspace.js:1205–1206` and on initialization at `1229`. Visiting Positions forces another refresh at `582–598`. The create-position success path at `dapp/v3-transactions.js:521` clicks the Positions tab and then its Refresh control, which can start two same-owner scans.
- Limit refreshes balances on wallet events at `dapp/limit-orders.js:322`, even while hidden.

Most of these are startup/event bursts, not perpetual network polling. The V3 1.5-second interval at `1212` compares wallet state locally; it is not a network request every 1.5 seconds. Its window scanning is a minor potential CPU optimization, with no measured material impact yet.

**Fix:** introduce a small shared public-read broker keyed by endpoint/network with in-flight reuse and a short server-aligned display-data TTL. Keep owner-bound caches separate, keyed by owner/network. Open hidden position/reward views on demand and invalidate them on finalized relevant transactions. Reuse a just-read verified farm descriptor in a reward-estimate build where the builder contract allows it. Coalesce the tab-open and explicit post-create refresh. Preserve fresh pre-sign funding, quote and checked-simulation gates; display caching must never make executable bytes reusable across owners or expired quotes.

The same unsigned-read helper can impose application deadlines and cancellation. For example, Limit `api:34–50` has no explicit timeout/abort signal, and an unresolved read can leave a loading/busy state waiting indefinitely. Do not extend cancellation to an in-progress wallet request or treat a submitted transaction as failed because its read deadline elapsed.

**Validation:** measure actual request initiators and timing for initial Swap-only visit, first Earn/V3/Limit visit, wallet connect/disconnect, two active tabs and returning from a hidden page. Same-key concurrent consumers should share one read; an unopened owner panel should avoid its position/reward scan. Public figures must still update after their TTL or explicit refresh. Verify no owner data leaks between caches and no delayed action opens a wallet.

## Existing behavior to preserve

The main Swap's current automatic preparation is already bounded and tested. `dapp/swap-preview/app.js:79–169` has active-panel/visibility gating, a two-minute activity window, settled input delay, bounded retries and no overlapping preparation. The route comparison is memoized, signing is tied to the explicit Swap gesture, changed context invalidates unsigned work, exact checked bytes and quote expiry remain enforced, and pending confirmation is recoverable. No new material defect in that inspected lifecycle was established by this audit.

Earn V2 positions already use owner/request-sequence checks at `77–107`; extend that successful pattern to balances and quotes. The shared wallet caches its client, coalesces restoration, removes old subscriptions and bounds connection waiting. Its version pins need no audit-driven migration.

Canonical HTML does not load the separate Cetus/Turbos native test managers. Their test-host-only execution guards and potential issues were excluded from current live findings. The live V3 workspace's external pool links are distinct from its native SuiDEX action handlers. The four mandatory main-swap venues, optional Aftermath routing, transaction builder, receipt proof and standalone preview permissions should remain unchanged by efficiency fixes.

Do not remove preliminary/final simulations merely to reduce latency. Measure their individual costs and preserve the protections they implement. Likewise, an efficient display cache must not become an execution-quote cache.

## Reproduction and baseline checks

Run the isolated audit reproduction from the repository root:

```sh
node docs/audits/tree-trading-lifecycle-probes.mjs
```

It executes actual source functions in isolated VM contexts, removes imports/bootstrap, supplies local pure-core dependencies, mocks the explicitly tested reads/wallet methods, and rejects unmocked network/timer use. Seven observations reproduce the retry, digest and response-order behavior. The report explicitly says `documented-behavior-reproduced`; this is not a passing application-health report. It writes source hashes, the exact release-record hash and probe-script hash to `docs/audits/tree-trading-lifecycle-probes.json`. All actual wallet/signature/submission/network counters in that probe remain false/zero. It intentionally refuses to run against altered application sources that no longer match the recorded deployment.

The following existing suites passed together: main/preview UI and comparison, Limit core/source, Earn core/source, V3 transaction core/source/workspace/HTML-load, and wallet-manager core/source — **115 top-level tests passed**. Many legacy suites are source-shape checks. Their passing result is compatible with these asynchronous race reproductions; deferred-response and pending-outcome behavioral tests are the missing coverage.

Suggested implementation order is transaction call-count and quote identity first; owner/view response binding and pending recovery second; shared reads and hidden-panel scheduling third. Each should have a narrow source-bound test set and preserve the complete deployed inventory. Performance improvement amounts remain to be measured in the parent's actual-browser audit rather than estimated from these call sites.
