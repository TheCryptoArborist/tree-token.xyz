import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTOMATIC_TREE_POLICY, CETUS_TREE_POOL, TREE_REQUIRED_DIRECT_POOLS,
  hasRequiredDirectTreePools, quoteAutomaticTreePlan, quoteTreeWalletSwapPlan,
  validateTreeWalletSwapRequest } from '../netlify/lib/tree-split-planner.ts';
import { createTreeSwapPlanHandler } from '../netlify/preview-functions/tree-swap-plan.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const buy = (amountIn = '1234567891'): AutomaticTreeQuoteRequest => ({ tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn, slippageBps: 100 });
const sell = (amountIn = '12345678901'): AutomaticTreeQuoteRequest => ({ tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn, slippageBps: 100 });
const venues = ['suidex', 'v3', 'cetus', 'turbos'] as const;
type Venue = typeof venues[number];
const pools = { suidex: SUIDEX_V2_TREE_POOL, v3: SUIDEX_V3_TREE_POOL, cetus: CETUS_TREE_POOL, turbos: TURBOS_SUI_TREE_POOL };

function route(q: AutomaticTreeQuoteRequest, venue: Venue, rate?: bigint): PreviewRoute {
  const rateByVenue = q.tokenIn === SUI_TYPE
    ? { suidex: 375_000n, v3: 374_900n, cetus: 374_000n, turbos: 373_800n }
    : { suidex: 270n, v3: 270n, cetus: 269n, turbos: 269n };
  const output = BigInt(q.amountIn) * (rate ?? rateByVenue[venue]) / 10_000n;
  return { id: venue, type: 'direct', venue, venueLabel: venue,
    executionKind: venue === 'suidex' ? 'suidex-v2-direct' : venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`,
    pairId: pools[venue], poolIds: [pools[venue]], tokenIn: q.tokenIn, tokenOut: q.tokenOut,
    amountIn: q.amountIn, amountOut: output.toString(), minAmountOut: (output - output / 100n).toString(),
    priceImpactPercent: 0.1, gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const provider: QuoteProvider = async q => ({ routes: venues.map(venue => route(q, venue)), coverage: [] });
const url = (q: AutomaticTreeQuoteRequest = buy(), extra: Record<string, string> = {}) => 'https://tree-token.xyz/api/tree-swap-plan?' + new URLSearchParams({
  mode: 'wallet-swap', ...q, slippageBps: String(q.slippageBps), ...extra });

test('normal buys and sells bind arbitrary exact amounts to schema four and the four direct pools', async () => {
  for (const request of [buy('200000000'), buy(), buy('10000000000'), buy('100000000000'), sell(), sell('1000000000000')]) {
    const automatic = await quoteAutomaticTreePlan(request, provider, now);
    const quote = await quoteTreeWalletSwapPlan(request, provider, now);
    assert.equal(quote.schemaVersion, 4); assert.equal(quote.mode, 'wallet-swap'); assert.equal(quote.status, 'ok');
    assert.deepEqual(quote.selectedPlan, automatic.selectedPlan);
    assert.deepEqual(quote.gasCandidates, automatic.gasCandidates);
    assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
    assert.equal(quote.selectedPlan!.legs.reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n), BigInt(request.amountIn));
    assert.equal(quote.selectedPlan!.legs.reduce((sum, leg) => sum + BigInt(leg.amountOut), 0n).toString(), quote.selectedPlan!.amountOut);
    assert.deepEqual(quote.execution, { id: request.tokenIn === SUI_TYPE ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1',
      chain: 'sui:mainnet', tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn,
      requiredPoolIds: [...TREE_REQUIRED_DIRECT_POOLS], requiresWalletApproval: true });
    assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
    assert.equal(quote.selectedPlan!.gasEstimate, null); assert.equal(quote.search.globalOptimumClaimed, false);
    assert.equal(quote.generatedAt, automatic.generatedAt); assert.equal(quote.expiresAt, automatic.expiresAt);
  }
});

test('normal request boundaries retain existing server limits without permitting number coercion', () => {
  for (const [request, limit] of [[buy(), 1_000_000_000_000_000_000n], [sell(), 1_000_000_000_000_000n]] as const) {
    for (const amount of [1n, limit - 1n, limit])
      assert.equal(validateTreeWalletSwapRequest({ ...request, amountIn: amount.toString() }).amountIn, amount.toString());
    assert.throws(() => validateTreeWalletSwapRequest({ ...request, amountIn: (limit + 1n).toString() }));
  }
  for (const amountIn of ['0', '00', '01', '+1', '-1', '1.0', '1e9', ' 1', '1 ', '18446744073709551616', '9'.repeat(100), 1, null])
    assert.throws(() => validateTreeWalletSwapRequest({ ...buy(), amountIn } as AutomaticTreeQuoteRequest));
});

test('extra execution, owner, routing and slippage controls fail before any provider request', async () => {
  let calls = 0; const counted: QuoteProvider = async q => { calls++; return provider(q); };
  for (const request of [buy(), sell()]) for (const extra of [{ maxOutputLossBps: 100 }, { requiredPoolIds: [] },
    { owner: '0x1' }, { recipient: '0x1' }, { execution: {} }, { signature: 'no' },
    { slippageBps: 50 }, { slippageBps: 99 }, { slippageBps: 101 }, { slippageBps: 500 },
    { tokenOut: request.tokenIn }, { tokenOut: TREE_TYPE.replace('::TREE', '::tree') }])
    await assert.rejects(() => quoteTreeWalletSwapPlan({ ...request, ...extra }, counted, now));
  assert.equal(calls, 0);
  assert.throws(() => validateTreeWalletSwapRequest(null as unknown as AutomaticTreeQuoteRequest));
});

test('missing required venues block both normal directions instead of becoming one-route swaps', async () => {
  for (const request of [buy(), sell()]) for (const missing of venues) {
    const source: QuoteProvider = async q => ({ routes: venues.filter(v => v !== missing).map(v => route(q, v)), coverage: [] });
    const quote = await quoteTreeWalletSwapPlan(request, source, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.match(quote.reason!, /Required direct TREE\/SUI/); assert.deepEqual(quote.gasCandidates, []);
    assert.equal(quote.gasSearch.candidateCount, 0);
  }
});

test('optional Aftermath is considered when available and cannot replace a required direct pool', async () => {
  const boomPool = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
  const bridgePool = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
  const bridge = (q: AutomaticTreeQuoteRequest): PreviewRoute => ({ ...route(q, 'v3', 375_100n), id: 'aftermath-boom', type: 'multi-hop',
    venue: 'aftermath', venueLabel: 'Aftermath via BOOM', executionKind: 'tree-multi-hop', pairId: boomPool, poolIds: [boomPool, bridgePool] });
  const optional: QuoteProvider = async q => ({ routes: [...venues.map(v => route(q, v)), bridge(q)], coverage: [] });
  const withOptional = await quoteTreeWalletSwapPlan(buy(), optional, now);
  assert.equal(withOptional.status, 'ok'); assert(hasRequiredDirectTreePools(withOptional.selectedPlan!.legs));
  assert(withOptional.selectedPlan!.legs.some(leg => leg.venue === 'aftermath'));
  const withoutOptional = await quoteTreeWalletSwapPlan(buy(), provider, now);
  assert.equal(withoutOptional.status, 'ok'); assert.equal(withoutOptional.selectedPlan!.legs.length, 4);
  const missingCetus: QuoteProvider = async q => ({ routes: [...venues.filter(v => v !== 'cetus').map(v => route(q, v)), bridge(q)], coverage: [] });
  assert.equal((await quoteTreeWalletSwapPlan(buy(), missingCetus, now)).status, 'unavailable');
});

test('normal swaps preserve gross-loss and per-route impact protection', async () => {
  const costly: QuoteProvider = async q => ({ routes: venues.map(v => route(q, v, v === 'turbos' ? 200_000n : 375_000n)), coverage: [] });
  const highImpact: QuoteProvider = async q => ({ routes: venues.map(v => ({ ...route(q, v), priceImpactPercent: v === 'turbos' ? 5.01 : 0.1 })), coverage: [] });
  for (const source of [costly, highImpact]) {
    const quote = await quoteTreeWalletSwapPlan(buy(), source, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert.deepEqual(quote.gasCandidates, []);
    assert.equal(quote.policy.maxOutputLossBps, 50);
  }
});

test('small normal buys do not bypass the existing absolute direct-Cetus minimum', async () => {
  const quote = await quoteTreeWalletSwapPlan(buy('100000000'), provider, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /0\.01 SUI input through direct Cetus/);
  assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.gasSearch.candidateCount, 0);
});

test('expired normal proposals expose no executable selected plan or gas candidates', async () => {
  for (const request of [buy(), sell()]) {
    let calls = 0;
    const quote = await quoteTreeWalletSwapPlan(request, provider, () => ++calls < 4 ? NOW : NOW + 30_000);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.match(quote.reason!, /expired/); assert.deepEqual(quote.gasCandidates, []);
  }
});

test('GET normal mode rejects duplicate keys and raw noncanonical amounts before normalization', async () => {
  let calls = 0; const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  const response = await handler(new Request(url()));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  const quote = await response.json(); assert.equal(quote.schemaVersion, 4); assert.equal(quote.execution.amountIn, buy().amountIn);
  assert(hasRequiredDirectTreePools(quote.selectedPlan.legs));
  const before = calls;
  for (const extra of [{ amountIn: '01' }, { amountIn: '0' }, { amountIn: '1000000000000000001' },
    { slippageBps: '50' }, { owner: '0x1' }, { requiredPoolIds: '' }, { maxOutputLossBps: '100' }])
    assert.equal((await handler(new Request(url(buy(), extra)))).status, 400);
  for (const key of ['mode', 'tokenIn', 'tokenOut', 'amountIn', 'slippageBps'])
    assert.equal((await handler(new Request(url() + '&' + key + '=duplicate'))).status, 400);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const rejected = await handler(new Request(url(), { method }));
    assert.equal(rejected.status, 405); assert.equal(rejected.headers.get('allow'), 'GET');
  }
  assert.equal(calls, before);
});

test('normal quotes cannot mutate another quote and leave legacy fixed-test and automatic contracts intact', async () => {
  const handler = createTreeSwapPlanHandler(provider, now);
  const quote = await (await handler(new Request(url()))).json();
  quote.execution.requiredPoolIds.length = 0; quote.policy.requiredPoolIds.length = 0; quote.execution.amountIn = '1';
  const again = await (await handler(new Request(url()))).json();
  assert.deepEqual(again.execution.requiredPoolIds, [...TREE_REQUIRED_DIRECT_POOLS]);
  assert.deepEqual(again.policy.requiredPoolIds, [...TREE_REQUIRED_DIRECT_POOLS]);
  assert.equal(again.execution.amountIn, buy().amountIn);
  for (const q of [buy('1000000000'), sell('10000000000')]) {
    const legacy = await (await handler(new Request(url(q, { mode: 'wallet-test' })))).json();
    assert.equal(legacy.schemaVersion, 3); assert.equal(legacy.mode, 'wallet-test');
    assert.equal(legacy.execution.requiredPool, CETUS_TREE_POOL);
    assert.equal((await handler(new Request(url({ ...q, amountIn: (BigInt(q.amountIn) + 1n).toString() }, { mode: 'wallet-test' })))).status, 400);
  }
  const automatic = await (await handler(new Request(url(buy(), { mode: 'automatic' })))).json();
  assert.equal(automatic.schemaVersion, 2); assert.equal(automatic.policy.previewOnly, true); assert.equal('execution' in automatic, false);
});
