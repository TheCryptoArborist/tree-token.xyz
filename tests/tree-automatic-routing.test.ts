import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTOMATIC_TREE_BUY_POLICY, AUTOMATIC_TREE_POLICY, CETUS_TREE_POOL, isVisibleTreeRoute, quoteAutomaticTreePlan, quoteTreeSplitPlans } from '../netlify/lib/tree-split-planner.ts';
import { createTreeSwapPlanHandler } from '../netlify/preview-functions/tree-swap-plan.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const buy: AutomaticTreeQuoteRequest = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000', slippageBps: 100 };
const sell: AutomaticTreeQuoteRequest = { ...buy, tokenIn: TREE_TYPE, tokenOut: SUI_TYPE };
const expectedPolicy = { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true };
const expectedBuyPolicy = { ...expectedPolicy, id: 'tree-buy-split-visible-5-v1', minParallelLegs: 2 };

function route(q: AutomaticTreeQuoteRequest, venue: 'v3' | 'cetus' | 'turbos',
  numerator = q.tokenIn === SUI_TYPE ? 37_000n : 27n, denominator = 1_000n): PreviewRoute {
  const output = BigInt(q.amountIn) * numerator / denominator;
  const pool = venue === 'v3' ? SUIDEX_V3_TREE_POOL : venue === 'cetus' ? CETUS_TREE_POOL : TURBOS_SUI_TREE_POOL;
  return { id: venue, type: 'direct', venue, venueLabel: venue, executionKind: venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`,
    pairId: pool, poolIds: [pool], tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn,
    amountOut: output.toString(), minAmountOut: (output - output * BigInt(q.slippageBps) / 10_000n).toString(),
    priceImpactPercent: 0.5, gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const provider: QuoteProvider = async q => ({ routes: [route(q, 'v3'), route(q, 'cetus', q.tokenIn === SUI_TYPE ? 36_000n : 26n)],
  coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus TREE/SUI', status: 'available', poolIds: [CETUS_TREE_POOL] }],
  warnings: ['Fixture quote only.'] });
function url(extra: Record<string, string> = {}, automatic = true) {
  const params = new URLSearchParams({ ...(automatic ? { mode: 'automatic' } : {}),
    tokenIn: buy.tokenIn, tokenOut: buy.tokenOut, amountIn: buy.amountIn, slippageBps: String(buy.slippageBps), ...extra });
  return 'https://tree-token.xyz/api/tree-swap-plan?' + params;
}

test('automatic mode selects the best qualifying plan under its fixed directional policy', async () => {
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
    assert.equal(plan.visibleAmountIn, '500000000'); assert.equal(plan.legs.length, 2);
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

test('a qualifying buy splits automatically even when one visible route has the best unconstrained output', async () => {
  for (const venue of ['cetus', 'turbos'] as const) {
    const source: QuoteProvider = async q => ({ routes: [route(q, venue, 40_000n), route(q, 'v3')], coverage: [] });
    const quote = await quoteAutomaticTreePlan(buy, source, now);
    assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.type, 'split'); assert.equal(quote.selectedPlan?.legs.length, 2);
    assert.equal(quote.selectedPlan?.visibleAmountIn, '9500000000');
    assert.equal(quote.selectedPlan?.legs.find(leg => leg.venue === 'v3')?.amountIn, '500000000');
    assert.equal(quote.baselineAmountOut, '400000000000'); assert.equal(quote.selectedPlan?.amountOut, '398500000000');
    assert(quote.gasCandidates.length > 0); assert(quote.gasCandidates.every(plan => plan.type === 'split' && plan.legs.length >= 2));
    const legacy = await quoteTreeSplitPlans(buy, source, now);
    assert.equal(legacy.schemaVersion, 1);
    assert(legacy.policies.every(policy => policy.plan?.legs.length === 1));
    assert(legacy.gasCandidates.some(plan => plan.legs.length === 1));
  }
});

test('sells retain a qualifying single visible winner and their existing wire policy', async () => {
  for (const venue of ['cetus', 'turbos'] as const) {
    const quote = await quoteAutomaticTreePlan(sell, async q => ({ routes: [route(q, venue, 40n), route(q, 'v3')], coverage: [] }), now);
    assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 1);
    assert.equal(quote.selectedPlan?.legs[0].venue, venue); assert.equal(quote.selectedPlan?.visibleAmountIn, sell.amountIn);
    assert.deepEqual(quote.policy, expectedPolicy); assert.equal('minParallelLegs' in quote.policy, false);
  }
});

test('a buy with only one usable route family never falls back to that singleton', async () => {
  for (const venue of ['cetus', 'turbos'] as const) {
    const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, venue)], coverage: [] }), now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert(quote.baselineAmountOut);
    assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.gasSearch.eligibleSubsets, 0);
    assert.match(quote.reason!, /buy split.*at least two/); assert.deepEqual(quote.policy, expectedBuyPolicy);
  }
  const overlapping = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'cetus'),
    { ...route(q, 'cetus'), id: 'same-pool-alias' }], coverage: [] }), now);
  assert.equal(overlapping.selectedPlan, null); assert.deepEqual(overlapping.gasCandidates, []);
  assert.match(overlapping.reason!, /buy split/);
});

test('buy splitting retains the single-route economic baseline and the exact 0.5 percent loss ceiling', async () => {
  for (const [secondaryRate, expectedStatus] of [[36_000n, 'ok'], [35_999n, 'unavailable']] as const) {
    const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'cetus', 40_000n),
      route(q, 'v3', secondaryRate)], coverage: [] }), now);
    assert.equal(quote.baselineAmountOut, '400000000000'); assert.equal(quote.status, expectedStatus);
    if (expectedStatus === 'ok') {
      assert.equal(quote.selectedPlan?.legs.length, 2); assert.equal(quote.selectedPlan?.amountOut, '398000000000');
      assert.equal(quote.selectedPlan?.outputLossBps, 50);
    } else {
      assert.equal(quote.selectedPlan, null); assert.deepEqual(quote.gasCandidates, []);
      assert.match(quote.reason!, /buy splits.*output-loss/);
    }
  }
});

test('automatic selection may allocate more than five percent when that produces more output', async () => {
  const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'v3'),
    route(q, 'cetus', q.amountIn === '1000000000' ? 38_000n : 36_000n)], coverage: [] }), now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.minVisibleBps, 500);
  assert.equal(quote.selectedPlan?.visibleAmountIn, '1000000000');
  assert.equal(quote.selectedPlan!.amountOut, quote.baselineAmountOut);
  assert(BigInt(quote.selectedPlan!.amountOut) > BigInt(buy.amountIn) * 37n);
});

test('an available SuiDEX baseline never substitutes for unavailable qualifying pools', async () => {
  const quote = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 'v3')], coverage: [] }), now);
  assert(quote.baselineAmountOut); assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /visible-pool/);
  const empty = await quoteAutomaticTreePlan(buy, async () => ({ routes: [], coverage: [] }), now);
  assert.equal(empty.selectedPlan, null); assert.equal(empty.baselineAmountOut, null); assert.match(empty.reason!, /baseline/);
});

test('the fixed output-loss cap fails closed while slippage stays independently configurable', async () => {
  const quote = await quoteAutomaticTreePlan({ ...buy, slippageBps: 250 }, async q => ({
    routes: [route(q, 'v3'), route(q, 'cetus', 1_000n)], coverage: [] }), now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.equal(quote.slippageBps, 250); assert.equal(quote.policy.maxOutputLossBps, 50); assert.match(quote.reason!, /output-loss/);
  await assert.rejects(() => quoteAutomaticTreePlan({ ...buy, maxOutputLossBps: 100 } as AutomaticTreeQuoteRequest, provider, now), /fixed policy/);
});

test('a Cetus BOOM bridge does not satisfy direct TREE/SUI activity', async () => {
  const boomPool = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
  const bridgePool = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
  const bridge = (q: AutomaticTreeQuoteRequest): PreviewRoute => ({ ...route(q, 'v3'), id: 'aftermath-boom', type: 'multi-hop',
    venue: 'aftermath', venueLabel: 'Aftermath via BOOM', executionKind: 'aftermath-boom-via-cetus', pairId: boomPool, poolIds: [boomPool, bridgePool] });
  const alone = await quoteAutomaticTreePlan(buy, async q => ({ routes: [bridge(q)], coverage: [] }), now);
  assert.equal(alone.selectedPlan, null); assert(alone.baselineAmountOut);
  const mixed = await quoteAutomaticTreePlan(buy, async q => ({ routes: [bridge(q), route(q, 'cetus', 36_000n)], coverage: [] }), now);
  assert.equal(mixed.status, 'ok'); assert.equal(mixed.selectedPlan?.visibleAmountIn, '500000000');
  assert(mixed.selectedPlan?.legs.some(leg => leg.venue === 'aftermath'));
  assert.deepEqual(mixed.selectedPlan!.legs.filter(isVisibleTreeRoute).map(leg => leg.pairId), [CETUS_TREE_POOL]);
});

test('the 0.01 SUI absolute minimum applies to SUI input on buys and SUI output on sells', async () => {
  const twoVisible: QuoteProvider = async q => ({ routes: [route(q, 'cetus'), route(q, 'turbos')], coverage: [] });
  const smallBuy = await quoteAutomaticTreePlan({ ...buy, amountIn: '9999999' }, twoVisible, now);
  assert.equal(smallBuy.selectedPlan, null);
  const boundaryBuy = await quoteAutomaticTreePlan({ ...buy, amountIn: '10000000' }, twoVisible, now);
  assert.equal(boundaryBuy.status, 'ok'); assert.equal(boundaryBuy.selectedPlan?.legs.length, 2);
  assert.equal(boundaryBuy.selectedPlan?.visibleAmountIn, '10000000');
  const insufficientVisibleShare = await quoteAutomaticTreePlan({ ...buy, amountIn: '10000000' }, async q => ({
    routes: [route(q, 'cetus'), route(q, 'v3')], coverage: [] }), now);
  assert.equal(insufficientVisibleShare.selectedPlan, null); assert.deepEqual(insufficientVisibleShare.gasCandidates, []);
  const smallSell = await quoteAutomaticTreePlan(sell, async q => ({ routes: [route(q, 'cetus', 9_999_999n, 10_000_000_000n)], coverage: [] }), now);
  assert.equal(smallSell.selectedPlan, null);
  const boundarySell = await quoteAutomaticTreePlan(sell, async q => ({ routes: [route(q, 'cetus', 1n, 1_000n)], coverage: [] }), now);
  assert.equal(boundarySell.status, 'ok');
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

test('aggregate output outside u64 bounds cannot become an automatic selected plan', async () => {
  const source: QuoteProvider = async q => ({ routes: ['v3', 'cetus'].map(venue => {
    const out = 10_000_000_000_000_000_000n;
    return { ...route(q, venue as 'v3' | 'cetus'), amountOut: out.toString(), minAmountOut: (out - out / 100n).toString() };
  }), coverage: [] });
  const buyQuote = await quoteAutomaticTreePlan(buy, source, now);
  assert.equal(buyQuote.status, 'unavailable'); assert.equal(buyQuote.selectedPlan, null);
  assert.deepEqual(buyQuote.gasCandidates, []); assert.equal(buyQuote.baselineAmountOut, '10000000000000000000');
  const sellQuote = await quoteAutomaticTreePlan(sell, source, now);
  assert.equal(sellQuote.status, 'ok'); assert.equal(sellQuote.selectedPlan?.legs.length, 1);
  assert.equal(sellQuote.selectedPlan?.amountOut, '10000000000000000000');
  assert(BigInt(sellQuote.selectedPlan!.amountOut) <= (1n << 64n) - 1n);
});

test('GET automatic requests return the fixed contract and reject policy overrides before obtaining quotes', async () => {
  let calls = 0;
  const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  const response = await handler(new Request(url()));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  const quote = await response.json(); assert.equal(quote.mode, 'automatic'); assert.deepEqual(quote.policy, expectedBuyPolicy);
  assert.equal(quote.slippageBps, 100); assert.equal(quote.status, 'ok');
  const before = calls;
  for (const parameter of ['maxOutputLossBps', 'minVisibleBps', 'minVisibleSui', 'minParallelLegs', 'policy', 'policyId', 'gasIncludedInRanking', 'unexpected']) {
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
