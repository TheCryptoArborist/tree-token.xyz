import assert from 'node:assert/strict';
import test from 'node:test';
import { CETUS_TREE_POOL, hasRequiredDirectTreePools, quoteAutomaticTreePlan, quoteTreeSplitPlans, quoteTreeWalletTestPlan } from '../netlify/lib/tree-split-planner.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const buy = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000', slippageBps: 100 };
const sell = { ...buy, tokenIn: TREE_TYPE, tokenOut: SUI_TYPE };
const BOOM = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
const SHOCK = '0x637c93e47274c1d5cf2f8f230dfebf22875e227c220c2156469578f8f4504c53';
const BOOM_BRIDGE = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
const SHOCK_BRIDGE = '0x3f155c4c82d36b85dd36de72a922626188e20643048b6b8ab972ffee9bb0c158';
const specs = [
  { id: 'cetus-tree', venue: 'cetus', pairId: CETUS_TREE_POOL, poolIds: [CETUS_TREE_POOL] },
  { id: 'turbos', venue: 'turbos', pairId: TURBOS_SUI_TREE_POOL, poolIds: [TURBOS_SUI_TREE_POOL] },
  { id: 'suidex-v2', venue: 'suidex', pairId: SUIDEX_V2_TREE_POOL, poolIds: [SUIDEX_V2_TREE_POOL] },
  { id: 'suidex-v3', venue: 'v3', pairId: SUIDEX_V3_TREE_POOL, poolIds: [SUIDEX_V3_TREE_POOL] },
  { id: 'aftermath-boom', venue: 'aftermath', pairId: BOOM, poolIds: [BOOM_BRIDGE, BOOM] },
  { id: 'aftermath-shock', venue: 'aftermath', pairId: SHOCK, poolIds: [SHOCK_BRIDGE, SHOCK] },
] as const;

function route(q: AutomaticTreeQuoteRequest, index: number, output: bigint): PreviewRoute {
  const s = specs[index];
  return { ...s, type: s.venue === 'aftermath' ? 'multi-hop' : 'direct', venueLabel: s.id,
    poolIds: [...s.poolIds], executionKind: s.venue === 'aftermath' ? 'tree-multi-hop' : s.venue === 'cetus' ? 'cetus-direct' : s.id + '-direct',
    tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn, amountOut: output.toString(),
    minAmountOut: (output - output / 100n).toString(), priceImpactPercent: 0.1, feePercent: 0.01,
    gasEstimate: null, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}

function curvedProvider(total: bigint, preferred = specs.map((_, index) => index), maxPortion?: bigint): QuoteProvider {
  return async q => {
    const x = BigInt(q.amountIn);
    const routes = specs.flatMap((_, index) => maxPortion && x > maxPortion ? []
      : [route(q, index, x * (preferred.includes(index) ? 1000n : 990n) - x * x / total)]);
    return { routes, coverage: specs.map(s => ({ id: s.id, venue: s.venue, label: s.id, poolIds: [...s.poolIds],
      status: routes.some(r => r.id === s.id) ? 'available' : 'unavailable' })) };
  };
}

test('all six route families can jointly win in either direction and the selected allocation is fully quoted', async () => {
  for (const q of [buy, sell]) {
    const seen = new Map<string, PreviewRoute>();
    const provider = curvedProvider(BigInt(q.amountIn));
    const quote = await quoteAutomaticTreePlan(q, async (portion, context) => {
      assert(context?.signal instanceof AbortSignal);
      const set = await provider(portion, context);
      set.routes.forEach(r => seen.set(r.id + ':' + r.amountIn, r));
      return set;
    }, now);
    assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 6);
    assert.deepEqual(new Set(quote.selectedPlan!.legs.map(r => r.id)), new Set(specs.map(s => s.id)));
    assert.equal(quote.search.candidateAllocations, 53_130);
    assert.equal(quote.search.requestedAmountCount, 20); assert.equal(quote.search.quotedAmountCount, 20);
    assert.equal(quote.search.complete, true); assert.equal(quote.search.globalOptimumClaimed, false);
    assert.equal(quote.baselineKind, 'sampled-aggregate');
    assert.equal(quote.selectedPlan?.amountOut, quote.baselineAmountOut);
    for (const leg of quote.selectedPlan!.legs) assert.deepEqual(leg, seen.get(leg.id + ':' + leg.amountIn));
    for (const field of ['amountIn', 'amountOut', 'minAmountOut'] as const)
      assert.equal(BigInt(quote.selectedPlan![field]), quote.selectedPlan!.legs.reduce((n, leg) => n + BigInt(leg[field]), 0n));
  }
});

test('the four mandatory pools remain while only the useful optional Aftermath path is added', async () => {
  const preferred = [0, 3, 5];
  const quote = await quoteAutomaticTreePlan(buy, curvedProvider(BigInt(buy.amountIn), preferred), now);
  assert.equal(quote.selectedPlan?.legs.length, 5);
  assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
  assert.deepEqual(new Set(quote.selectedPlan!.legs.map(r => r.id)), new Set([0, 1, 2, 3, 5].map(i => specs[i].id)));
  assert.equal(quote.coverage.filter(c => c.status === 'available').length, 6);
});

test('the whole order can be aggregated when no individual pool can quote the full amount', async () => {
  const provider = curvedProvider(BigInt(buy.amountIn), [0, 1, 2, 3], BigInt(buy.amountIn) * 3n / 10n);
  const quote = await quoteAutomaticTreePlan(buy, provider, now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 4);
  assert(quote.baselineAmountOut);
  assert(quote.selectedPlan!.legs.every(leg => BigInt(leg.amountIn) <= BigInt(buy.amountIn) * 3n / 10n));
  assert(quote.coverage.every(c => !c.availableForAmountIn?.includes(buy.amountIn)));
});

test('odd amounts use exact requested raw-unit quotes and conserve the input across six legs', async () => {
  const q = { ...buy, amountIn: '10000000003' };
  const calls: string[] = [];
  const provider = curvedProvider(BigInt(q.amountIn));
  const result = await quoteAutomaticTreePlan(q, async portion => { calls.push(portion.amountIn); return provider(portion); }, now);
  assert.equal(new Set(calls).size, calls.length); assert.equal(calls.length, 39);
  assert.equal(result.selectedPlan?.legs.length, 6);
  assert.equal(result.selectedPlan!.legs.reduce((n, r) => n + BigInt(r.amountIn), 0n), BigInt(q.amountIn));
  assert(result.selectedPlan!.legs.every(r => calls.includes(r.amountIn)));
  assert(BigInt(result.selectedPlan!.visibleAmountIn) * 10_000n >= BigInt(q.amountIn) * 500n);
});

test('quote collection has bounded concurrency across every sampled amount', async () => {
  let active = 0, peak = 0, calls = 0;
  const provider = curvedProvider(BigInt(buy.amountIn));
  const result = await quoteAutomaticTreePlan(buy, async q => {
    calls++; active++; peak = Math.max(peak, active);
    await new Promise(resolve => setTimeout(resolve, 1));
    try { return await provider(q); } finally { active--; }
  }, now);
  assert.equal(result.status, 'ok'); assert.equal(calls, 20); assert.equal(peak, 8); assert.equal(active, 0);
});

test('sell search retains the combination needed to meet the absolute visible-output floor', async () => {
  const q = { ...sell, amountIn: '20000000000' };
  const table: Record<string, Record<number, bigint>> = {
    '20000000000': { 3: 1_110_100_000n },
    '19000000000': { 3: 1_104_500_000n },
    '18000000000': { 3: 1_100_000_000n },
    '17000000000': { 3: 1_099_000_000n },
    '2000000000': { 0: 9_000_000n, 1: 9_500_000n },
    '1000000000': { 0: 4_000_000n, 1: 6_000_000n, 2: 1_000_000n },
  };
  const quote = await quoteAutomaticTreePlan(q, async partial => ({
    routes: Object.entries(table[partial.amountIn] ?? {}).map(([i, output]) => route(partial, Number(i), output)), coverage: [],
  }), now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.selectedPlan?.legs.length, 4);
  assert.equal(quote.selectedPlan?.amountOut, '1110000000');
  const visible = quote.selectedPlan!.legs.filter(r => r.venue === 'cetus' || r.venue === 'turbos');
  assert.equal(visible.reduce((n, r) => n + BigInt(r.amountOut), 0n), 10_000_000n);
  assert.equal(quote.baselineAmountOut, '1114000000');
});

test('the visibility cost ceiling is applied against the strongest aggregate rather than a weaker single pool', async () => {
  const total = BigInt(buy.amountIn);
  const quote = await quoteAutomaticTreePlan(buy, async q => {
    const x = BigInt(q.amountIn);
    // Two complementary non-visible capacity-limited pools dominate the single
    // quote. Adding visible activity costs >0.5% of that aggregate reference.
    const routes = [route(q, 0, x * 90n), route(q, 1, x * 90n), route(q, 3, x * 100n)];
    if (x <= total / 2n) routes.push(route(q, 2, x * 120n), route(q, 5, x * 120n));
    return { routes, coverage: [] };
  }, now);
  assert.equal(quote.baselineAmountOut, (total * 120n).toString());
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /output-loss/);
});

test('overlap in a third leg is excluded and quote identities cannot change between amounts', async () => {
  const source = curvedProvider(BigInt(buy.amountIn), [0, 2, 3]);
  const result = await quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    set.routes.find(r => r.id === 'suidex-v2')!.poolIds.push(SUIDEX_V3_TREE_POOL);
    return set;
  }, now);
  assert.equal(result.status, 'unavailable'); assert.equal(result.selectedPlan, null);
  assert.deepEqual(result.gasCandidates, []);
  await assert.rejects(() => quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    if (q.amountIn !== buy.amountIn) set.routes[0].poolIds.push(BOOM_BRIDGE);
    return set;
  }, now), /inconsistent/);
});

test('a missing grid amount is reported and never replaced with an interpolated quote', async () => {
  const source = curvedProvider(BigInt(buy.amountIn));
  const result = await quoteAutomaticTreePlan(buy, async q => {
    if (q.amountIn === '1500000000') throw new Error('rate limited');
    return source(q);
  }, now);
  assert.equal(result.status, 'ok'); assert.equal(result.search.complete, false);
  assert.equal(result.search.quotedAmountCount, 19); assert(result.warnings.some(w => /portion/.test(w)));
  assert(result.selectedPlan!.legs.every(r => r.amountIn !== '1500000000'));
});

test('both bounded wallet trades can retain both optional Aftermath paths alongside all four direct pools', async () => {
  for (const request of [sell, { ...buy, amountIn: '1000000000' }]) {
    const provider = curvedProvider(BigInt(request.amountIn));
    const automatic = await quoteAutomaticTreePlan(request, provider, now);
    const wallet = await quoteTreeWalletTestPlan(request, provider, now);
    assert.equal(wallet.status, 'ok'); assert.deepEqual(wallet.selectedPlan, automatic.selectedPlan);
    assert.equal(wallet.selectedPlan?.legs.length, 6); assert.equal(wallet.search.maxParallelLegs, 6);
    assert(hasRequiredDirectTreePools(wallet.selectedPlan!.legs));
    assert.deepEqual(new Set(wallet.selectedPlan!.legs.filter(leg => leg.venue === 'aftermath').map(leg => leg.id)),
      new Set(['aftermath-boom', 'aftermath-shock']));
    assert.equal(wallet.execution.amountIn, request.amountIn); assert.equal(wallet.execution.requiredPool, CETUS_TREE_POOL);
  }
});

test('provider order does not change the selected quote and more than six families fail closed', async () => {
  const source = curvedProvider(BigInt(buy.amountIn));
  const forward = await quoteTreeSplitPlans(buy, source, now);
  const backward = await quoteTreeSplitPlans(buy, async q => {
    const set = await source(q); set.routes.reverse(); return set;
  }, now);
  assert.deepEqual(forward.policies, backward.policies);
  await assert.rejects(() => quoteAutomaticTreePlan(buy, async q => {
    const set = await source(q);
    set.routes.push({ ...set.routes[0], id: 'unexpected-seventh' });
    return set;
  }, now), /more than six/);
});

test('the collection deadline aborts late rows without starting more work or falling back to a singleton buy', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let checkedAt = NOW;
  let calls = 0;
  const pending: Array<{ signal: AbortSignal; finish: () => void }> = [];
  const completed = (q: AutomaticTreeQuoteRequest) => ({
    routes: [route(q, 0, BigInt(q.amountIn) * 2n)], coverage: [],
    expiresAt: new Date(NOW + 30_000).toISOString(),
  });
  const provider: QuoteProvider = (q, context) => {
    calls++;
    assert(context?.signal instanceof AbortSignal);
    if (q.amountIn === buy.amountIn) return Promise.resolve(completed(q));
    return new Promise(resolve => pending.push({ signal: context.signal!, finish: () => resolve(completed(q)) }));
  };
  const task = quoteAutomaticTreePlan(buy, provider, () => checkedAt);
  // The completed full-order row is replaced by one more request, leaving all
  // eight workers waiting. These providers deliberately ignore cancellation.
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  assert.equal(calls, 9); assert.equal(pending.length, 8);
  assert(pending.every(row => !row.signal.aborted));
  checkedAt = NOW + 25_000;
  t.mock.timers.tick(25_000);
  const result = await task;
  assert.equal(result.status, 'unavailable');
  assert.equal(result.search.requestedAmountCount, 20);
  assert.equal(result.search.quotedAmountCount, 1);
  assert.equal(result.search.complete, false);
  assert(result.warnings.some(warning => /time limit/.test(warning)));
  assert(pending.every(row => row.signal.aborted));
  assert.equal(result.selectedPlan, null); assert.deepEqual(result.gasCandidates, []);
  assert.equal(result.baselineAmountOut, (BigInt(buy.amountIn) * 2n).toString());
  assert.match(result.reason!, /Required direct TREE\/SUI/);
  const returned = JSON.stringify(result);
  for (const row of pending) row.finish();
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
  assert.equal(calls, 9);
  assert.equal(JSON.stringify(result), returned);
});
