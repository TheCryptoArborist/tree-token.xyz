import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTOMATIC_TREE_BUY_POLICY, AUTOMATIC_TREE_POLICY, CETUS_TREE_POOL, TREE_REQUIRED_DIRECT_POOLS, hasRequiredDirectTreePools, isVisibleTreeRoute, quoteAutomaticTreePlan, quoteTreeSplitPlans } from '../netlify/lib/tree-split-planner.ts';
import { createTreeSwapPlanHandler } from '../netlify/preview-functions/tree-swap-plan.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const buy: AutomaticTreeQuoteRequest = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000', slippageBps: 100 };
const sell: AutomaticTreeQuoteRequest = { ...buy, tokenIn: TREE_TYPE, tokenOut: SUI_TYPE };
const expectedPolicy = { id: 'tree-four-pool-visible-5-v1', minParallelLegs: 4, requiredPoolIds: [...TREE_REQUIRED_DIRECT_POOLS], minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true };
const expectedBuyPolicy = expectedPolicy;
const venues = ['suidex', 'v3', 'cetus', 'turbos'] as const;

function route(q: AutomaticTreeQuoteRequest, venue: 'suidex' | 'v3' | 'cetus' | 'turbos',
  numerator = q.tokenIn === SUI_TYPE ? 37_000n : 27n, denominator = 1_000n): PreviewRoute {
  const output = BigInt(q.amountIn) * numerator / denominator;
  const pool = venue === 'suidex' ? SUIDEX_V2_TREE_POOL : venue === 'v3' ? SUIDEX_V3_TREE_POOL : venue === 'cetus' ? CETUS_TREE_POOL : TURBOS_SUI_TREE_POOL;
  return { id: venue, type: 'direct', venue, venueLabel: venue, executionKind: venue === 'suidex' ? 'suidex-v2-direct' : venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`,
    pairId: pool, poolIds: [pool], tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn,
    amountOut: output.toString(), minAmountOut: (output - output * BigInt(q.slippageBps) / 10_000n).toString(),
    priceImpactPercent: 0.5, gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const provider: QuoteProvider = async q => ({ routes: [route(q, 'suidex'), route(q, 'v3'), ...(['cetus', 'turbos'] as const).map(venue => route(q, venue, q.tokenIn === SUI_TYPE ? 36_000n : 26n))],
  coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus TREE/SUI', status: 'available', poolIds: [CETUS_TREE_POOL] }],
  warnings: ['Fixture quote only.'] });
function url(extra: Record<string, string> = {}, automatic = true) {
  const params = new URLSearchParams({ ...(automatic ? { mode: 'automatic' } : {}),
    tokenIn: buy.tokenIn, tokenOut: buy.tokenOut, amountIn: buy.amountIn, slippageBps: String(buy.slippageBps), ...extra });
  return 'https://tree-token.xyz/api/tree-swap-plan?' + params;
}

test('automatic mode selects the best qualifying plan under its fixed four-pool policy in both directions', async () => {
  for (const input of [buy, sell]) {
    const calls: string[] = [];
    const quote = await quoteAutomaticTreePlan(input, async q => { calls.push(q.amountIn); return provider(q); }, now);
    assert.equal(quote.schemaVersion, 2); assert.equal(quote.mode, 'automatic'); assert.equal(quote.status, 'ok');
    assert.deepEqual(quote.policy, input.tokenIn === SUI_TYPE ? expectedBuyPolicy : expectedPolicy);
    assert.deepEqual(AUTOMATIC_TREE_POLICY, expectedPolicy); assert.deepEqual(AUTOMATIC_TREE_BUY_POLICY, expectedBuyPolicy);
    assert.deepEqual(new Set(calls), new Set(Array.from({ length: 20 }, (_, index) => String(BigInt(index + 1) * 500_000_000n))));
    assert.equal(quote.tokenIn, input.tokenIn); assert.equal(quote.tokenOut, input.tokenOut);
    assert.equal(quote.amountIn, input.amountIn); assert.equal(quote.slippageBps, input.slippageBps);
    assert.equal(quote.decimalsIn, input.tokenIn === SUI_TYPE ? 9 : 6); assert.equal(quote.decimalsOut, input.tokenOut === SUI_TYPE ? 9 : 6);
    const plan = quote.selectedPlan; assert(plan); assert.equal(plan.minVisibleBps, 500);
    assert.equal(plan.visibleAmountIn, '1000000000'); assert.equal(plan.legs.length, 4); assert(hasRequiredDirectTreePools(plan.legs));
    assert.equal(plan.id, plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'));
    for (const field of ['amountIn', 'amountOut', 'minAmountOut'] as const)
      assert.equal(BigInt(plan[field]), plan.legs.reduce((sum, leg) => sum + BigInt(leg[field]), 0n));
    assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
    assert.equal(Date.parse(quote.expiresAt) - Date.parse(quote.generatedAt), 30_000);
    assert.equal(plan.gasEstimate, null); assert(quote.baselineAmountOut); assert.equal(quote.reason, undefined);
    assert(quote.coverage[0].availableForAmountIn?.includes('500000000')); assert(quote.warnings.includes('Fixture quote only.'));
    assert.equal(quote.search.globalOptimumClaimed, false); assert.equal(quote.search.maxParallelLegs, 6);
    assert.equal(quote.baselineKind, 'sampled-aggregate');
    assert.equal('policies' in quote, false); assert.equal('baseline' in quote, false);
  }
});

test('every required pool participates even when Cetus or Turbos wins the unconstrained quote', async () => {
  for (const request of [buy, sell]) for (const preferred of ['cetus', 'turbos'] as const) {
    const source: QuoteProvider = async q => ({ routes: venues.map(venue => route(q, venue,
      venue === preferred ? 40_000n : 39_000n)), coverage: [] });
    const quote = await quoteAutomaticTreePlan(request, source, now);
    assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 4);
    assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
    assert.equal(quote.selectedPlan!.legs.find(leg => leg.venue === preferred)?.amountIn, '8500000000');
    assert.equal(quote.baselineAmountOut, '400000000000');
    assert.equal(quote.selectedPlan?.amountOut, '398500000000');
    assert(quote.gasCandidates.every(plan => hasRequiredDirectTreePools(plan.legs)));
    // The legacy comparison continues to allow its best single visible route.
    const legacy = await quoteTreeSplitPlans(request, source, now);
    assert(legacy.policies.every(policy => policy.plan?.legs.length === 1));
    assert(legacy.gasCandidates.some(plan => plan.legs.length === 1));
  }
});

test('missing any one of the four direct pools fails closed for buys and sells', async () => {
  for (const request of [buy, sell]) for (const missing of venues) {
    const quote = await quoteAutomaticTreePlan(request, async q => ({
      routes: venues.filter(venue => venue !== missing).map(venue => route(q, venue)), coverage: [],
    }), now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert(quote.baselineAmountOut);
    assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.gasSearch.eligibleSubsets, 0);
    assert.match(quote.reason!, /Required direct TREE\/SUI pool quotes.*All four pools/);
    assert.deepEqual(quote.policy, expectedPolicy);
  }
});

test('four route labels cannot replace the required direct pool identities', async () => {
  for (const changed of [
    { pairId: '0x' + 'a'.repeat(64), poolIds: ['0x' + 'a'.repeat(64)] },
    { type: 'multi-hop', venue: 'aftermath' },
    { executionKind: 'unrecognized-router' },
    { poolIds: [SUIDEX_V2_TREE_POOL, '0x' + 'a'.repeat(64)] },
    { hops: [] },
  ]) {
    const quote = await quoteAutomaticTreePlan(buy, async q => ({
      routes: venues.map(venue => venue === 'suidex' ? { ...route(q, venue), ...changed } as PreviewRoute : route(q, venue)), coverage: [],
    }), now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.deepEqual(quote.gasCandidates, []); assert.match(quote.reason!, /SuiDEX V2/);
  }
});

test('mandatory participation retains the unconstrained baseline and exact 0.5 percent ceiling', async () => {
  for (const [secondaryRate, expectedStatus] of [[38_000n, 'ok'], [37_999n, 'unavailable']] as const) {
    const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'cetus', 40_000n),
      route(q, 'v3', 40_000n), route(q, 'suidex', secondaryRate), route(q, 'turbos', 38_000n)], coverage: [] }), now);
    assert.equal(quote.baselineAmountOut, '400000000000'); assert.equal(quote.status, expectedStatus);
    if (expectedStatus === 'ok') {
      assert.equal(quote.selectedPlan?.legs.length, 4); assert.equal(quote.selectedPlan?.amountOut, '398000000000');
      assert.equal(quote.selectedPlan?.outputLossBps, 50);
    } else {
      assert.equal(quote.selectedPlan, null); assert.deepEqual(quote.gasCandidates, []);
      assert.match(quote.reason!, /four-pool allocations.*output-loss/);
    }
  }
});

test('allocation sizes remain automatic rather than four fixed percentages', async () => {
  const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: venues.map(venue =>
    route(q, venue, venue === 'cetus' && q.amountIn === '1000000000' ? 38_000n : 37_000n)), coverage: [] }), now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 4);
  assert.equal(quote.selectedPlan!.legs.find(leg => leg.venue === 'cetus')?.amountIn, '1000000000');
  assert.equal(quote.selectedPlan!.amountOut, quote.baselineAmountOut);
  assert(BigInt(quote.selectedPlan!.amountOut) > BigInt(buy.amountIn) * 37n);
});

test('an available SuiDEX baseline never substitutes for missing mandatory pools', async () => {
  const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'v3')], coverage: [] }), now);
  assert(quote.baselineAmountOut); assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /Required direct TREE\/SUI/);
  const empty = await quoteAutomaticTreePlan(buy, async () => ({ routes: [], coverage: [] }), now);
  assert.equal(empty.selectedPlan, null); assert.equal(empty.baselineAmountOut, null); assert.match(empty.reason!, /baseline/);
});

test('the output-loss cap remains independent of slippage and caller policy overrides', async () => {
  const quote = await quoteAutomaticTreePlan({ ...buy, slippageBps: 250 }, async q => ({
    routes: venues.map(venue => route(q, venue, venue === 'turbos' ? 1_000n : 37_000n)), coverage: [] }), now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.equal(quote.slippageBps, 250); assert.equal(quote.policy.maxOutputLossBps, 50); assert.match(quote.reason!, /output-loss/);
  for (const override of [{ maxOutputLossBps: 100 }, { requiredPoolIds: [] }, { minParallelLegs: 1 }])
    await assert.rejects(() => quoteAutomaticTreePlan({ ...buy, ...override } as AutomaticTreeQuoteRequest, provider, now), /fixed policy/);
});

test('an optional Aftermath bridge can augment but never replace any mandatory TREE pool', async () => {
  const boomPool = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
  const bridgePool = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
  const bridge = (q: AutomaticTreeQuoteRequest): PreviewRoute => ({ ...route(q, 'v3', 37_500n), id: 'aftermath-boom', type: 'multi-hop',
    venue: 'aftermath', venueLabel: 'Aftermath via BOOM', executionKind: 'tree-multi-hop', pairId: boomPool, poolIds: [boomPool, bridgePool] });
  const alone = await quoteAutomaticTreePlan(buy, async q => ({ routes: [bridge(q)], coverage: [] }), now);
  assert.equal(alone.selectedPlan, null); assert(alone.baselineAmountOut);
  const mixed = await quoteAutomaticTreePlan(buy, async q => ({ routes: [bridge(q), ...venues.map(venue => route(q, venue))], coverage: [] }), now);
  assert.equal(mixed.status, 'ok'); assert.equal(mixed.selectedPlan?.legs.length, 5);
  assert(hasRequiredDirectTreePools(mixed.selectedPlan!.legs));
  assert(mixed.selectedPlan?.legs.some(leg => leg.venue === 'aftermath'));
  assert.deepEqual(new Set(mixed.selectedPlan!.legs.filter(isVisibleTreeRoute).map(leg => leg.pairId)), new Set([CETUS_TREE_POOL, TURBOS_SUI_TREE_POOL]));
});

test('the combined 0.01 SUI floor remains without adding a per-pool SUI minimum', async () => {
  const allEqual: QuoteProvider = async q => ({ routes: venues.map(venue => route(q, venue)), coverage: [] });
  const smallBuy = await quoteAutomaticTreePlan({ ...buy, amountIn: '10000000' }, allEqual, now);
  assert.equal(smallBuy.selectedPlan, null); // Each SuiDEX pool also needs a positive portion.
  const buyWithRoom = await quoteAutomaticTreePlan({ ...buy, amountIn: '20000000' }, allEqual, now);
  assert.equal(buyWithRoom.status, 'ok'); assert.equal(buyWithRoom.selectedPlan?.legs.length, 4);
  const visible = buyWithRoom.selectedPlan!.legs.filter(isVisibleTreeRoute);
  assert(visible.reduce((n, leg) => n + BigInt(leg.amountIn), 0n) >= 10_000_000n);
  assert(visible.some(leg => BigInt(leg.amountIn) < 10_000_000n));
  const smallSell = await quoteAutomaticTreePlan(sell, async q => ({ routes: venues.map(venue => route(q, venue, 1n, 1000n)), coverage: [] }), now);
  assert.equal(smallSell.selectedPlan, null);
  const sellWithRoom = await quoteAutomaticTreePlan(sell, async q => ({ routes: venues.map(venue => route(q, venue, 2n, 1000n)), coverage: [] }), now);
  assert.equal(sellWithRoom.status, 'ok');
  assert(sellWithRoom.selectedPlan!.legs.filter(isVisibleTreeRoute).reduce((n, leg) => n + BigInt(leg.amountOut), 0n) >= 10_000_000n);
});

test('expired collection never returns an automatic route and earlier upstream expiry is retained', async () => {
  let count = 0;
  const expired = await quoteAutomaticTreePlan(buy, provider, () => NOW + (count++ ? 30_000 : 0));
  assert.equal(expired.status, 'unavailable'); assert.equal(expired.selectedPlan, null); assert.match(expired.reason!, /expired/);
  const earlier = new Date(NOW + 5_000).toISOString();
  const fresh = await quoteAutomaticTreePlan(buy, async q => ({ ...await provider(q), expiresAt: earlier }), now);
  assert.equal(fresh.status, 'ok'); assert.equal(fresh.expiresAt, earlier); assert.equal(fresh.selectedPlan?.expiresAt, earlier);
});

test('freshness is checked again when the automatic selection is returned', async () => {
  const clock = [NOW, NOW + 29_999, NOW + 30_000];
  const quote = await quoteAutomaticTreePlan(buy, provider, () => clock.shift()!);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert.match(quote.reason!, /expired/);
});

test('aggregate output outside u64 bounds cannot become a four-pool plan in either direction', async () => {
  const source: QuoteProvider = async q => ({ routes: venues.map(venue => {
    const out = 10_000_000_000_000_000_000n;
    return { ...route(q, venue), amountOut: out.toString(), minAmountOut: (out - out / 100n).toString() };
  }), coverage: [] });
  for (const request of [buy, sell]) {
    const quote = await quoteAutomaticTreePlan(request, source, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.baselineAmountOut, '10000000000000000000');
  }
});

test('GET automatic requests return the fixed contract and reject policy overrides before obtaining quotes', async () => {
  let calls = 0;
  const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  const response = await handler(new Request(url()));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  const quote = await response.json(); assert.equal(quote.mode, 'automatic'); assert.deepEqual(quote.policy, expectedBuyPolicy);
  assert.equal(quote.slippageBps, 100); assert.equal(quote.status, 'ok');
  const before = calls;
  for (const parameter of ['maxOutputLossBps', 'minVisibleBps', 'minVisibleSui', 'minParallelLegs', 'requiredPoolIds', 'policy', 'policyId', 'gasIncludedInRanking', 'unexpected']) {
    const rejected = await handler(new Request(url({ [parameter]: '0' })));
    assert.equal(rejected.status, 400); assert.match((await rejected.json()).message, /fixed policy/);
  }
  for (const suffix of ['&mode=automatic', '&amountIn=1', '&slippageBps=500'])
    assert.equal((await handler(new Request(url() + suffix))).status, 400);
  assert.equal(calls, before);
});

test('automatic requests retain exact-token validation and return explicit unavailable responses', async () => {
  const handler = createTreeSwapPlanHandler(async q => ({ routes: [route(q, 'v3')], coverage: [] }), now);
  const bad = await handler(new Request(url({ tokenOut: TREE_TYPE.toLowerCase() })));
  assert.equal(bad.status, 400); assert.match((await bad.json()).message, /exact SUI and TREE/);
  const response = await handler(new Request(url())); assert.equal(response.status, 200);
  const quote = await response.json(); assert.equal(quote.schemaVersion, 2); assert.equal(quote.status, 'unavailable');
  assert.equal(quote.selectedPlan, null); assert(quote.reason);
});

test('both quote modes are GET only and never obtain provider quotes for non-GET methods', async () => {
  let calls = 0;
  const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  for (const automatic of [true, false]) for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD']) {
    const response = await handler(new Request(url({}, automatic), { method }));
    assert.equal(response.status, 405); assert.equal(response.headers.get('allow'), 'GET');
  }
  assert.equal(calls, 0);
});

test('legacy comparison remains schema one with both policies and its existing configurable output-loss cap', async () => {
  const handler = createTreeSwapPlanHandler(provider, now);
  const response = await handler(new Request(url({ maxOutputLossBps: '0' }, false)));
  assert.equal(response.status, 200); const comparison = await response.json();
  assert.equal(comparison.schemaVersion, 1); assert.equal(comparison.mode, undefined);
  assert.deepEqual(comparison.policies.map(p => p.minVisibleBps), [500, 1000]);
  assert.equal(comparison.costPolicy.maxOutputLossBps, 0); assert(comparison.baseline);
  assert(comparison.policies.every(p => p.plan === null));
});
