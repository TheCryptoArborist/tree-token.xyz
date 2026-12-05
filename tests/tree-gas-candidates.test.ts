import assert from 'node:assert/strict';
import test from 'node:test';
import { CETUS_TREE_POOL, isVisibleTreeRoute, quoteAutomaticTreePlan, quoteTreeSplitPlans, quoteTreeWalletTestPlan } from '../netlify/lib/tree-split-planner.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuote, AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider, SplitPlan } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const buy = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000', slippageBps: 100 };
const sell = { ...buy, tokenIn: TREE_TYPE, tokenOut: SUI_TYPE };
const specs = [
  { id: 'cetus-tree', venue: 'cetus', pairId: CETUS_TREE_POOL, poolIds: [CETUS_TREE_POOL] },
  { id: 'turbos', venue: 'turbos', pairId: TURBOS_SUI_TREE_POOL, poolIds: [TURBOS_SUI_TREE_POOL] },
  { id: 'suidex-v2', venue: 'suidex', pairId: SUIDEX_V2_TREE_POOL, poolIds: [SUIDEX_V2_TREE_POOL] },
  { id: 'suidex-v3', venue: 'v3', pairId: SUIDEX_V3_TREE_POOL, poolIds: [SUIDEX_V3_TREE_POOL] },
  { id: 'aftermath-boom', venue: 'aftermath', pairId: '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1',
    poolIds: ['0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043', '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1'] },
  { id: 'aftermath-shock', venue: 'aftermath', pairId: '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53',
    poolIds: ['0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158', '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53'] },
] as const;

function route(q: AutomaticTreeQuoteRequest, index: number, output: bigint): PreviewRoute {
  const s = specs[index];
  return { ...s, type: s.venue === 'aftermath' ? 'multi-hop' : 'direct', venueLabel: s.id,
    poolIds: [...s.poolIds], executionKind: s.venue === 'aftermath' ? 'tree-multi-hop' : s.id + '-direct',
    tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn, amountOut: output.toString(),
    minAmountOut: (output - output * BigInt(q.slippageBps) / 10_000n).toString(),
    priceImpactPercent: 0.1, feePercent: 0.01, gasEstimate: null, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}

function curvedProvider(total: bigint, base = (_: number) => 1000n): QuoteProvider {
  return async q => {
    const x = BigInt(q.amountIn);
    return { routes: specs.map((_, index) => route(q, index, x * base(index) - x * x / total)), coverage: [] };
  };
}

function verifyCandidates(quote: AutomaticTreeQuote) {
  assert.deepEqual(quote.gasSearch, { method: 'quoted-subset-shortlist', maxCandidates: 8,
    eligibleSubsets: quote.gasSearch.eligibleSubsets, candidateCount: quote.gasCandidates.length,
    requiresWallet: true, globalOptimumClaimed: false });
  assert(quote.gasCandidates.length <= 8);
  assert.equal(new Set(quote.gasCandidates.map(plan => plan.id)).size, quote.gasCandidates.length);
  assert.equal(new Set(quote.gasCandidates.map(plan => JSON.stringify(plan.legs.map(leg => leg.id).sort()))).size, quote.gasCandidates.length);
  for (const plan of quote.gasCandidates) {
    assert(plan.legs.length >= (quote.tokenIn === SUI_TYPE ? 2 : 1) && plan.legs.length <= 6);
    assert.equal(plan.type, plan.legs.length === 1 ? 'direct' : 'split');
    assert.equal(plan.amountIn, quote.amountIn); assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
    assert.equal(plan.slippageBps, quote.slippageBps); assert.equal(plan.minVisibleBps, 500); assert.equal(plan.gasEstimate, null);
    const pools = plan.legs.flatMap(leg => leg.poolIds);
    assert.equal(new Set(pools).size, pools.length);
    for (const field of ['amountIn', 'amountOut', 'minAmountOut'] as const)
      assert.equal(BigInt(plan[field]), plan.legs.reduce((total, leg) => total + BigInt(leg[field]), 0n));
    const visible = plan.legs.filter(isVisibleTreeRoute);
    assert(BigInt(plan.visibleAmountIn) * 10_000n >= BigInt(quote.amountIn) * 500n);
    const visibleSui = visible.reduce((total, leg) => total + BigInt(quote.tokenIn === SUI_TYPE ? leg.amountIn : leg.amountOut), 0n);
    assert(visibleSui >= 10_000_000n);
    assert(BigInt(plan.amountOut) * 10_000n >= BigInt(quote.baselineAmountOut!) * 9950n);
  }
}

test('the shortlist preserves broad winners and each eligible route count, with visible singles only for sells', async () => {
  for (const request of [buy, sell]) {
    const seen = new Map<string, PreviewRoute>(), calls: string[] = [];
    const source = curvedProvider(BigInt(request.amountIn));
    const quote = await quoteAutomaticTreePlan(request, async q => {
      calls.push(q.amountIn);
      const set = await source(q);
      set.routes.forEach(leg => seen.set(leg.id + ':' + leg.amountIn, leg));
      return set;
    }, now);
    verifyCandidates(quote);
    assert.equal(calls.length, 20); // Retaining candidates must not add provider work.
    assert.equal(quote.selectedPlan?.legs.length, 6);
    assert.deepEqual(quote.gasCandidates.find(plan => plan.id === quote.selectedPlan!.id), quote.selectedPlan);
    const buying = request.tokenIn === SUI_TYPE;
    const counts = buying ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];
    assert.deepEqual(quote.gasCandidates.slice(0, counts.length).map(plan => plan.legs.length), counts);
    assert.deepEqual(new Set(quote.gasCandidates.filter(plan => plan.legs.length === 1).map(plan => plan.legs[0].venue)),
      new Set(buying ? [] : ['cetus', 'turbos']));
    // All 63 nonempty sets minus 15 non-visible sets; buys also exclude two visible singletons.
    assert.equal(quote.gasSearch.eligibleSubsets, buying ? 46 : 48);
    assert.equal(quote.gasCandidates.length, 8);
    for (const plan of quote.gasCandidates) for (const leg of plan.legs)
      assert.deepEqual(leg, seen.get(leg.id + ':' + leg.amountIn));
    assert.equal(quote.policy.gasIncludedInRanking, false);
  }
});

test('a lower-output two-route direct alternative survives alongside the two-route bridge winner', async () => {
  const quote = await quoteAutomaticTreePlan(buy, curvedProvider(BigInt(buy.amountIn), index => index >= 4 ? 1001n : 1000n), now);
  verifyCandidates(quote);
  const two = quote.gasCandidates.filter(plan => plan.legs.length === 2);
  const direct = two.find(plan => plan.legs.every(leg => leg.type === 'direct'));
  const bridge = two.find(plan => plan.legs.some(leg => leg.type === 'multi-hop'));
  assert(direct); assert(bridge);
  assert(BigInt(direct.amountOut) < BigInt(bridge.amountOut));
  assert.equal(direct.legs.flatMap(leg => leg.poolIds).length, 2);
  assert(bridge.legs.flatMap(leg => leg.poolIds).length > 2);
});

test('shortlist order and exact odd-unit allocations are deterministic across provider order', async () => {
  const request = { ...buy, amountIn: '10000000003' };
  const source = curvedProvider(BigInt(request.amountIn));
  const seen: string[] = [];
  const forward = await quoteAutomaticTreePlan(request, async q => { seen.push(q.amountIn); return source(q); }, now);
  const reverse = await quoteAutomaticTreePlan(request, async q => {
    const set = await source(q); set.routes.reverse(); return set;
  }, now);
  verifyCandidates(forward); verifyCandidates(reverse);
  assert.deepEqual(forward.gasCandidates, reverse.gasCandidates);
  assert.deepEqual(forward.gasSearch, reverse.gasSearch);
  assert.equal(seen.length, 39); assert.equal(new Set(seen).size, seen.length);
  assert(forward.gasCandidates.every(plan => plan.legs.every(leg => seen.includes(leg.amountIn))));
});

test('only pool-disjoint subsets that pass the aggregate gross-output floor reach the shortlist', async () => {
  const source = curvedProvider(BigInt(buy.amountIn), index => index === 1 ? 800n : 1000n);
  const quote = await quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    set.routes.find(leg => leg.id === 'suidex-v2')!.poolIds.push(SUIDEX_V3_TREE_POOL);
    return set;
  }, now);
  verifyCandidates(quote);
  assert.equal(quote.gasSearch.eligibleSubsets, 11); // Three choices of V2/V3, four of the bridges, minus singleton Cetus.
  assert(quote.gasCandidates.every(plan => !plan.legs.some(leg => leg.id === 'turbos')));
  assert(quote.gasCandidates.every(plan => !(plan.legs.some(leg => leg.id === 'suidex-v2') && plan.legs.some(leg => leg.id === 'suidex-v3'))));
});

test('spare shortlist slots prefer fewer underlying pools before a higher gross output', async () => {
  const source = curvedProvider(BigInt(buy.amountIn), index => index === 2 ? 999n : 1000n);
  const quote = await quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    // One visible family and four total families leave spare shortlist slots.
    set.routes = set.routes.filter(leg => ['cetus-tree', 'suidex-v2', 'suidex-v3', 'aftermath-boom'].includes(leg.id));
    return set;
  }, now);
  verifyCandidates(quote);
  assert.equal(quote.gasSearch.eligibleSubsets, 7); assert.equal(quote.gasCandidates.length, 7);
  const extraDirect = quote.gasCandidates.findIndex(plan => plan.legs.length === 2 && plan.legs.some(leg => leg.id === 'suidex-v2'));
  const larger = quote.gasCandidates.findIndex((plan, index) => index >= 3 && plan.legs.flatMap(leg => leg.poolIds).length > 2);
  assert(extraDirect >= 3); assert(larger > extraDirect);
});

test('candidate guard stays at 0.5 percent even when a legacy comparison requests a looser limit', async () => {
  const source: QuoteProvider = async q => ({ routes: [route(q, 0, BigInt(q.amountIn) * 994n), route(q, 3, BigInt(q.amountIn) * 1000n)], coverage: [] });
  const quote = await quoteTreeSplitPlans({ ...buy, maxOutputLossBps: 100 }, source, now);
  assert(quote.policies[0].plan);
  assert.equal(quote.gasSearch.eligibleSubsets, 1);
  assert(quote.gasCandidates.every(plan => plan.legs.length === 2));
  assert(quote.gasCandidates.every(plan => BigInt(plan.amountOut) * 10_000n >= BigInt(quote.baseline!.amountOut) * 9950n));
});

test('expired or unavailable automatic quotes expose no simulation candidates', async () => {
  const source = curvedProvider(BigInt(buy.amountIn));
  let clockCalls = 0;
  const expired = await quoteAutomaticTreePlan(buy, source, () => NOW + (clockCalls++ ? 30_000 : 0));
  assert.equal(expired.selectedPlan, null); assert.deepEqual(expired.gasCandidates, []); assert.equal(expired.gasSearch.candidateCount, 0);
  const staleSource = await quoteAutomaticTreePlan(buy, async q => ({ ...await source(q), expiresAt: new Date(NOW - 1).toISOString() }), now);
  assert.equal(staleSource.selectedPlan, null); assert.deepEqual(staleSource.gasCandidates, []);
  const unavailable = await quoteAutomaticTreePlan(buy, async q => ({ routes: [route(q, 3, BigInt(q.amountIn) * 1000n)], coverage: [] }), now);
  assert.equal(unavailable.selectedPlan, null); assert.deepEqual(unavailable.gasCandidates, []); assert.equal(unavailable.gasSearch.eligibleSubsets, 0);
  const noQuotes = await quoteAutomaticTreePlan(buy, async () => ({ routes: [], coverage: [] }), now);
  assert.deepEqual(noQuotes.gasCandidates, []); assert.equal(noQuotes.gasSearch.candidateCount, 0);
});

test('the wallet-test response promotes a direct Cetus winner without changing its gas candidates', async () => {
  const source: QuoteProvider = async q => ({ routes: [route(q, 0, BigInt(q.amountIn) * 1000n), route(q, 3, BigInt(q.amountIn) * 999n)], coverage: [] });
  const automatic = await quoteAutomaticTreePlan(sell, source, now);
  const wallet = await quoteTreeWalletTestPlan(sell, source, now);
  assert.equal(automatic.selectedPlan?.legs.length, 1);
  assert.equal(wallet.status, 'ok'); assert.deepEqual(wallet.selectedPlan, automatic.selectedPlan);
  assert.deepEqual(wallet.gasCandidates, automatic.gasCandidates); assert.deepEqual(wallet.gasSearch, automatic.gasSearch);
  assert(wallet.gasCandidates.some((plan: SplitPlan) => plan.legs.length === 2));
});
