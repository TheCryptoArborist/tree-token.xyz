import assert from 'node:assert/strict';
import test from 'node:test';
import { quoteTreeSplitPlans, isVisibleTreeRoute, validateQuotedRoute, CETUS_TREE_POOL } from '../netlify/lib/tree-split-planner.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const request = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '10000000000', slippageBps: 100 };
const now = () => 1_800_000_000_000;
function route(amount: string, venue: 'v3' | 'cetus' | 'turbos', rate = 37n): PreviewRoute {
  const output = BigInt(amount) * rate;
  const pool = venue === 'v3' ? SUIDEX_V3_TREE_POOL : venue === 'cetus' ? CETUS_TREE_POOL : TURBOS_SUI_TREE_POOL;
  return { id: venue, type: 'direct', venue, venueLabel: venue, executionKind: venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`,
    pairId: pool, poolIds: [pool], tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: amount,
    amountOut: output.toString(), minAmountOut: (output - output / 100n).toString(), priceImpactPercent: 0.5,
    gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const provider: QuoteProvider = async q => ({ routes: [route(q.amountIn, 'v3'), route(q.amountIn, 'cetus', 36n)], coverage: [] });

test('prices actual portions and preserves input sums and both visibility floors', async () => {
  const calls: string[] = [];
  const result = await quoteTreeSplitPlans(request, async q => { calls.push(q.amountIn); return provider(q); }, now);
  assert.deepEqual(new Set(calls), new Set(Array.from({ length: 20 }, (_, index) => String(BigInt(index + 1) * 500_000_000n))));
  assert.equal(result.baseline?.legs[0].venue, 'v3');
  for (const policy of result.policies) {
    assert(policy.plan); assert.equal(policy.plan.type, 'split');
    assert(BigInt(policy.plan.visibleAmountIn) * 10000n >= BigInt(request.amountIn) * BigInt(policy.minVisibleBps));
    assert.equal(policy.plan.legs.reduce((n, leg) => n + BigInt(leg.amountIn), 0n), BigInt(request.amountIn));
    assert.equal(policy.plan.gasEstimate, null);
  }
});

test('a directly visible best route satisfies either policy without forced extra swaps', async () => {
  const result = await quoteTreeSplitPlans(request, async q => ({ routes: [route(q.amountIn, 'cetus', 40n), route(q.amountIn, 'v3')], coverage: [] }), now);
  assert(result.policies.every(policy => policy.plan?.legs.length === 1 && policy.plan.visibleAmountIn === request.amountIn));
});

test('unavailable visible pools never fall back silently to SuiDEX', async () => {
  const result = await quoteTreeSplitPlans(request, async q => ({ routes: [route(q.amountIn, 'v3')], coverage: [] }), now);
  assert(result.baseline); assert.equal(result.status, 'unavailable');
  assert(result.policies.every(policy => !policy.plan));
});

test('an unrelated Cetus hop does not count as TREE/SUI visibility', () => {
  const other = { ...route('1000000000', 'cetus'), pairId: '0x' + 'a'.repeat(64) };
  assert.equal(isVisibleTreeRoute(other), false);
  assert.equal(isVisibleTreeRoute({ ...route('1000000000', 'cetus'), venue: 'aftermath', type: 'multi-hop' }), false);
});

test('output-loss cap uses exact arithmetic independently from slippage', async () => {
  const result = await quoteTreeSplitPlans({ ...request, maxOutputLossBps: 0 }, provider, now);
  assert(result.policies.every(policy => !policy.plan && /output-loss/.test(policy.reason ?? '')));
  await assert.rejects(() => quoteTreeSplitPlans({ ...request, maxOutputLossBps: 101 }, provider, now), /0 to 100/);
});

test('rejects mismatched amounts, token types, decimals-sized false minima, excessive impact', () => {
  const valid = route(request.amountIn, 'cetus');
  assert(validateQuotedRoute(valid, request));
  for (const bad of [
    { amountIn: '1000' }, { tokenOut: SUI_TYPE }, { tokenOut: TREE_TYPE.toLowerCase() }, { minAmountOut: valid.amountIn }, { amountOut: '1.2' },
    { priceImpactPercent: 5.01 }, { priceImpactPercent: NaN }, { feePercent: NaN }, { poolIds: [] },
  ]) assert.equal(validateQuotedRoute({ ...valid, ...bad }, request), false);
});

test('request validation preserves case-sensitive Move identifiers', async () => {
  await assert.rejects(() => quoteTreeSplitPlans({ ...request, tokenOut: TREE_TYPE.toLowerCase() }, provider, now), /exact SUI and TREE/);
});

test('small orders cannot satisfy the absolute visible trade minimum using dust', async () => {
  const result = await quoteTreeSplitPlans({ ...request, amountIn: '10000' }, provider, now);
  assert(result.policies.every(policy => !policy.plan));
});

test('overlapping pools are excluded from independently quoted splits', async () => {
  const result = await quoteTreeSplitPlans({ ...request, maxOutputLossBps: 100 }, async q => {
    const main = route(q.amountIn, 'v3'); main.poolIds.push(CETUS_TREE_POOL);
    return { routes: [main, route(q.amountIn, 'cetus', 1n)], coverage: [] };
  }, now);
  assert(result.policies.every(policy => !policy.plan));
});

test('freshness starts before asynchronous collection, not after it', async () => {
  let calls = 0;
  const result = await quoteTreeSplitPlans(request, provider, () => now() + (calls++ ? 31_000 : 0));
  assert.equal(result.status, 'unavailable');
  assert(result.policies.every(policy => /expired/.test(policy.reason ?? '')));
});

test('partial provider failures leave honest unavailable policies', async () => {
  const result = await quoteTreeSplitPlans(request, async q => {
    if (q.amountIn !== request.amountIn) throw new Error('offline');
    return { routes: [route(q.amountIn, 'v3')], coverage: [] };
  }, now);
  assert(result.baseline); assert(result.warnings.some(w => /portion/.test(w)));
  assert(result.policies.every(policy => !policy.plan));
});

test('an upstream quote expiry is never extended by the planner', async () => {
  const earlierExpiry = new Date(now() + 5_000).toISOString();
  const result = await quoteTreeSplitPlans(request, async q => ({ ...await provider(q), expiresAt: earlierExpiry }), now);
  assert.equal(result.expiresAt, earlierExpiry);
  assert(result.policies.every(policy => policy.plan?.expiresAt === earlierExpiry));
});

test('rounding odd input amounts cannot overspend or lose a base unit', async () => {
  const odd = { ...request, amountIn: '10000000003' };
  const result = await quoteTreeSplitPlans(odd, provider, now);
  for (const policy of result.policies) {
    assert(policy.plan);
    assert.equal(policy.plan.legs.reduce((total, leg) => total + BigInt(leg.amountIn), 0n).toString(), odd.amountIn);
  }
});

test('coverage includes a valid small portion even when the full order is unavailable', async () => {
  const result = await quoteTreeSplitPlans(request, async q => ({
    routes: [route(q.amountIn, 'v3'), ...(q.amountIn === request.amountIn ? [] : [route(q.amountIn, 'cetus', 36n)])],
    coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus', poolIds: [CETUS_TREE_POOL],
      status: q.amountIn === request.amountIn ? 'unavailable' : 'available', reason: 'Not enough liquidity for the full amount.' }],
  }), now);
  assert.equal(result.coverage[0].status, 'available');
  assert(result.coverage[0].availableForAmountIn?.includes('500000000'));
  assert(!result.coverage[0].availableForAmountIn?.includes(request.amountIn));
  assert.equal(result.coverage[0].reason, undefined);
  assert(result.policies.every(policy => policy.plan));
});
