import assert from 'node:assert/strict';
import test from 'node:test';
import { CETUS_TREE_POOL, hasRequiredDirectTreePools, isVisibleTreeRoute, quoteAutomaticTreePlan, quoteTreeSplitPlans, quoteTreeWalletTestPlan } from '../netlify/lib/tree-split-planner.ts';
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
    poolIds: [...s.poolIds], executionKind: s.venue === 'aftermath' ? 'tree-multi-hop' : s.venue === 'cetus' ? 'cetus-direct' : s.id + '-direct',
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
    assert(plan.legs.length >= 4 && plan.legs.length <= 6);
    assert(hasRequiredDirectTreePools(plan.legs));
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

test('every gas candidate includes all four required pools while optional Aftermath subsets remain available', async () => {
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
    assert.deepEqual(quote.gasCandidates.slice(0, 3).map(plan => plan.legs.length), [4, 5, 6]);
    // Four mandatory pools, with two optional Aftermath paths, yield four subsets.
    assert.equal(quote.gasSearch.eligibleSubsets, 4);
    assert.equal(quote.gasCandidates.length, 4);
    for (const plan of quote.gasCandidates) for (const leg of plan.legs)
      assert.deepEqual(leg, seen.get(leg.id + ':' + leg.amountIn));
    assert.equal(quote.policy.gasIncludedInRanking, false);
  }
});

test('the direct four-pool alternative survives alongside better Aftermath-augmented routes', async () => {
  const quote = await quoteAutomaticTreePlan(buy, curvedProvider(BigInt(buy.amountIn), index => index >= 4 ? 1001n : 1000n), now);
  verifyCandidates(quote);
  const direct = quote.gasCandidates.find(plan => plan.legs.length === 4);
  const bridge = quote.gasCandidates.find(plan => plan.legs.length === 5);
  assert(direct); assert(bridge); assert(hasRequiredDirectTreePools(bridge.legs));
  assert(direct.legs.every(leg => leg.type === 'direct'));
  assert(BigInt(direct.amountOut) < BigInt(bridge.amountOut));
  assert.equal(direct.legs.flatMap(leg => leg.poolIds).length, 4);
  assert.equal(bridge.legs.flatMap(leg => leg.poolIds).length, 6);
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

test('overlapping required pools or excessive participation loss leave no gas fallback', async () => {
  const source = curvedProvider(BigInt(buy.amountIn));
  const overlap = await quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    set.routes.find(leg => leg.id === 'suidex-v2')!.poolIds.push(SUIDEX_V3_TREE_POOL);
    return set;
  }, now);
  const expensive = await quoteAutomaticTreePlan(buy, curvedProvider(BigInt(buy.amountIn), index => index === 1 ? 800n : 1000n), now);
  for (const quote of [overlap, expensive]) {
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.equal(quote.gasSearch.eligibleSubsets, 0); assert.deepEqual(quote.gasCandidates, []);
  }
});

test('Aftermath BOOM and SHOCK paths are independently optional for the gas shortlist', async () => {
  const source = curvedProvider(BigInt(buy.amountIn));
  for (const extra of [[], ['aftermath-boom'], ['aftermath-shock'], ['aftermath-boom', 'aftermath-shock']]) {
    const quote = await quoteAutomaticTreePlan(buy, async q => {
      const set = await source(q);
      set.routes = set.routes.filter(leg => leg.type === 'direct' || extra.includes(leg.id));
      return set;
    }, now);
    assert.equal(quote.status, 'ok'); verifyCandidates(quote);
    assert.equal(quote.gasSearch.eligibleSubsets, 2 ** extra.length);
    assert.equal(quote.gasCandidates.length, 2 ** extra.length);
    assert(quote.gasCandidates.some(plan => plan.legs.length === 4));
    assert(quote.gasCandidates.every(plan => plan.legs.filter(leg => leg.type === 'multi-hop').every(leg => extra.includes(leg.id))));
  }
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

test('both bounded wallet-test directions preserve a four-pool automatic winner and gas candidates', async () => {
  const source: QuoteProvider = async q => ({ routes: specs.slice(0, 4).map((_, index) =>
    route(q, index, BigInt(q.amountIn) * (index === 0 ? 1000n : 999n))), coverage: [] });
  for (const request of [sell, { ...buy, amountIn: '1000000000' }]) {
    const automatic = await quoteAutomaticTreePlan(request, source, now);
    const wallet = await quoteTreeWalletTestPlan(request, source, now);
    assert.equal(automatic.selectedPlan?.legs.length, 4);
    assert.equal(wallet.status, 'ok'); assert.deepEqual(wallet.selectedPlan, automatic.selectedPlan);
    assert.deepEqual(wallet.gasCandidates, automatic.gasCandidates); assert.deepEqual(wallet.gasSearch, automatic.gasSearch);
    assert(wallet.gasCandidates.every((plan: SplitPlan) => hasRequiredDirectTreePools(plan.legs)));
  }
});

test('wallet-test gas candidates cannot bypass its direct Cetus SUI minimum', async () => {
  // The automatic winner includes optional Aftermath and 0.018 SUI at Cetus.
  // A slightly lower-output four-pool alternative has only 0.009 SUI at Cetus:
  // it satisfies combined visibility, but must not survive wallet-test filtering.
  const table: Record<string, Record<number, bigint>> = {
    '500000000': { 0: 9_000_000n, 1: 9_000_000n, 2: 100_000_000n, 4: 10_000_000n },
    '1000000000': { 0: 18_000_000n },
    '7500000000': { 3: 368_000_000n },
    '8500000000': { 3: 385_000_000n },
  };
  const source: QuoteProvider = async q => ({
    routes: Object.entries(table[q.amountIn] ?? {}).map(([index, output]) => route(q, Number(index), output)), coverage: [],
  });
  const automatic = await quoteAutomaticTreePlan(sell, source, now);
  const wallet = await quoteTreeWalletTestPlan(sell, source, now);
  assert.equal(automatic.status, 'ok'); assert.equal(automatic.selectedPlan?.legs.length, 5);
  assert.equal(wallet.status, 'ok'); assert.deepEqual(wallet.selectedPlan, automatic.selectedPlan);
  assert.equal(automatic.gasCandidates.length, 2); assert.equal(wallet.gasCandidates.length, 1);
  assert.deepEqual(wallet.gasCandidates[0], wallet.selectedPlan);
  assert.equal(wallet.gasSearch.candidateCount, 1);
  assert(wallet.gasCandidates.every(plan => hasRequiredDirectTreePools(plan.legs)));
  assert(automatic.gasCandidates.some(plan => BigInt(plan.legs.find(leg => leg.venue === 'cetus')!.amountOut) < 10_000_000n));
});
