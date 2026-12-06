import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTOMATIC_TREE_POLICY, CETUS_TREE_POOL, TREE_WALLET_TEST_EXECUTION, TREE_WALLET_TEST_BUY_EXECUTION, hasRequiredDirectTreePools,
  quoteAutomaticTreePlan, quoteTreeWalletTestPlan, validateTreeWalletTestRequest } from '../netlify/lib/tree-split-planner.ts';
import { createTreeSwapPlanHandler } from '../netlify/preview-functions/tree-swap-plan.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const sell: AutomaticTreeQuoteRequest = { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', slippageBps: 100 };
const buy: AutomaticTreeQuoteRequest = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '1000000000', slippageBps: 100 };
const execution = { id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: '10000000000',
  requiredPool: CETUS_TREE_POOL, requiresWalletApproval: true };
const buyExecution = { ...execution, id: 'tree-buy-1-sui-v1', amountIn: '1000000000' };

function route(q: AutomaticTreeQuoteRequest, venue: 'suidex' | 'v3' | 'cetus' | 'turbos', numerator: bigint): PreviewRoute {
  const output = BigInt(q.amountIn) * numerator / 10_000n;
  const pool = venue === 'suidex' ? SUIDEX_V2_TREE_POOL : venue === 'v3' ? SUIDEX_V3_TREE_POOL : venue === 'cetus' ? CETUS_TREE_POOL : TURBOS_SUI_TREE_POOL;
  return { id: venue === 'suidex' ? 'suidex-v2' : venue === 'v3' ? 'suidex-v3' : venue, type: 'direct', venue, venueLabel: venue,
    executionKind: venue === 'suidex' ? 'suidex-v2-direct' : venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`, pairId: pool, poolIds: [pool],
    tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn, amountOut: output.toString(),
    minAmountOut: (output - output * BigInt(q.slippageBps) / 10_000n).toString(),
    priceImpactPercent: 0.1, gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const venues = ['suidex', 'v3', 'cetus', 'turbos'] as const;
const provider: QuoteProvider = async q => ({ routes: [route(q, 'suidex', 270n), route(q, 'v3', 270n), route(q, 'turbos', 265n), route(q, 'cetus', 260n)],
  coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus TREE/SUI', status: 'available', poolIds: [CETUS_TREE_POOL] }] });
const preferredCetus: QuoteProvider = async q => ({ routes: venues.map(venue => route(q, venue, venue === 'cetus' ? 280n : 275n)), coverage: [] });
const url = (extra: Record<string, string> = {}) => 'https://tree-token.xyz/api/tree-swap-plan?' + new URLSearchParams({
  mode: 'wallet-test', tokenIn: sell.tokenIn, tokenOut: sell.tokenOut, amountIn: sell.amountIn, slippageBps: '100', ...extra });

test('wallet-test preserves the existing exact small sell scope and descriptor', async () => {
  const automatic = await quoteAutomaticTreePlan(sell, provider, now);
  const quote = await quoteTreeWalletTestPlan(sell, provider, now);
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  assert.deepEqual(quote.selectedPlan, automatic.selectedPlan);
  assert.equal(quote.selectedPlan?.legs.length, 4); assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
  assert.equal(quote.selectedPlan?.type, 'split');
  assert.equal(quote.selectedPlan?.visibleAmountIn, '1000000000');
  assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  assert.deepEqual(quote.execution, execution); assert.deepEqual(TREE_WALLET_TEST_EXECUTION, execution);
  assert.equal(quote.selectedPlan?.gasEstimate, null); assert.equal(quote.reason, undefined);
  assert.equal('policies' in quote, false); assert.equal(quote.search.globalOptimumClaimed, false);
  assert.equal(automatic.policy.previewOnly, true);
});

test('exactly one SUI can buy TREE through the same four-pool automatic selection', async () => {
  const automatic = await quoteAutomaticTreePlan(buy, provider, now);
  const quote = await quoteTreeWalletTestPlan(buy, provider, now);
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  assert.deepEqual(quote.selectedPlan, automatic.selectedPlan);
  assert.equal(quote.selectedPlan?.legs.length, 4); assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
  assert.equal(quote.selectedPlan?.amountIn, '1000000000'); assert.equal(quote.selectedPlan?.slippageBps, 100);
  assert.equal(quote.decimalsIn, 9); assert.equal(quote.decimalsOut, 6);
  assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  assert.deepEqual(quote.execution, buyExecution); assert.deepEqual(TREE_WALLET_TEST_BUY_EXECUTION, buyExecution);
  assert(Object.isFrozen(TREE_WALLET_TEST_BUY_EXECUTION));
  assert.deepEqual(quote.gasCandidates, automatic.gasCandidates); assert.deepEqual(quote.gasSearch, automatic.gasSearch);
  assert(quote.gasCandidates.every(plan => hasRequiredDirectTreePools(plan.legs)));
  assert.equal(quote.selectedPlan?.gasEstimate, null); assert.equal(quote.reason, undefined);
  assert.equal(quote.policy.gasIncludedInRanking, false); assert.equal(quote.search.globalOptimumClaimed, false);
  // This TREE output is below 10,000,000 raw units. It must not be mistaken for
  // SUI: the buy spends 0.05 SUI at Cetus, satisfying the SUI-side minimum.
  const cetus = quote.selectedPlan!.legs.find(leg => leg.venue === 'cetus')!;
  assert.equal(cetus.amountIn, '50000000'); assert(BigInt(cetus.amountOut) < 10_000_000n);
  assert.equal(automatic.policy.previewOnly, true); assert.equal('execution' in automatic, false);
});

test('unapproved buy or sell amounts, different slippage, and caller overrides fail before a provider is used', async () => {
  let calls = 0; const counted: QuoteProvider = async q => { calls++; return provider(q); };
  for (const changed of [{ tokenIn: SUI_TYPE, tokenOut: TREE_TYPE }, { amountIn: '10000000001' },
    { amountIn: '9999999999' }, { slippageBps: 50 }, { slippageBps: 300 }, { maxOutputLossBps: 100 },
    { requiredPool: TURBOS_SUI_TREE_POOL }, { owner: '0x1' }, { recipient: '0x1' }])
    await assert.rejects(() => quoteTreeWalletTestPlan({ ...sell, ...changed }, counted, now));
  for (const changed of [{ amountIn: '999999999' }, { amountIn: '1000000001' }, { amountIn: '10000000000' },
    { amountIn: '100000000000' }, { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE },
    { tokenIn: SUI_TYPE, tokenOut: SUI_TYPE }, { tokenOut: TREE_TYPE + 'other' },
    { slippageBps: 99 }, { slippageBps: 101 }, { maxOutputLossBps: 100 }, { execution: execution },
    { requiredPool: TURBOS_SUI_TREE_POOL }, { owner: '0x1' }, { recipient: '0x1' }, { signature: 'not-accepted' }])
    await assert.rejects(() => quoteTreeWalletTestPlan({ ...buy, ...changed }, counted, now));
  assert.equal(calls, 0);
  assert.throws(() => validateTreeWalletTestRequest(null as unknown as AutomaticTreeQuoteRequest), /fixed trade/);
});

test('a direct-Cetus-favored quote still includes all four pools for the bounded test', async () => {
  const automatic = await quoteAutomaticTreePlan(sell, preferredCetus, now);
  assert.equal(automatic.status, 'ok'); assert.equal(automatic.selectedPlan?.legs.length, 4);
  const quote = await quoteTreeWalletTestPlan(sell, preferredCetus, now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.reason, undefined);
  assert.deepEqual(quote.selectedPlan, automatic.selectedPlan); assert.equal(quote.selectedPlan?.type, 'split');
  assert(hasRequiredDirectTreePools(quote.selectedPlan!.legs));
  assert.equal(quote.selectedPlan?.legs.find(leg => leg.venue === 'cetus')?.amountIn, '8500000000');
  assert.equal(quote.amountIn, sell.amountIn); assert.equal(quote.slippageBps, 100);
  assert.equal(quote.baselineAmountOut, automatic.baselineAmountOut);
  assert.equal(quote.generatedAt, automatic.generatedAt); assert.equal(quote.expiresAt, automatic.expiresAt);
  assert.deepEqual(quote.gasCandidates, automatic.gasCandidates); assert.deepEqual(quote.gasSearch, automatic.gasSearch);
  assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  assert.deepEqual(quote.execution, execution);
});

test('no missing core pool is bypassed in the bounded wallet-test quote', async () => {
  for (const request of [sell, buy]) for (const missing of venues) {
    const source: QuoteProvider = async q => ({ routes: venues.filter(venue => venue !== missing).map(venue => route(q, venue, 270n)), coverage: [] });
    const automatic = await quoteAutomaticTreePlan(request, source, now);
    const quote = await quoteTreeWalletTestPlan(request, source, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.equal(quote.reason, automatic.reason); assert.match(quote.reason!, /Required direct TREE\/SUI/);
    assert.deepEqual(quote.gasCandidates, []);
    assert.equal(quote.gasSearch.candidateCount, 0);
  }
});

test('single SuiDEX and Aftermath bridge routes cannot substitute for direct Cetus TREE/SUI activity', async () => {
  const boomPool = '0x6fba21685755c76b39aedb6da0d894cbfafe46822b8ff091f223d098468a29a1';
  const cetusBridge = '0xae74d149e064bdd2ca0fb3f9dc32157d8653457875618eb6e75054a3949e9043';
  const sources: QuoteProvider[] = [
    async q => ({ routes: [route(q, 'v3', 280n)], coverage: [] }),
    async q => ({ routes: [{ ...route(q, 'cetus', 280n), id: 'aftermath-boom', type: 'multi-hop',
      venue: 'aftermath', venueLabel: 'Aftermath via BOOM', executionKind: 'tree-multi-hop',
      pairId: boomPool, poolIds: [boomPool, cetusBridge] }], coverage: [] }),
  ];
  for (const source of sources) {
    const automatic = await quoteAutomaticTreePlan(sell, source, now);
    assert.equal(automatic.baselineAmountOut, '280000000');
    const quote = await quoteTreeWalletTestPlan(sell, source, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.equal(quote.reason, automatic.reason); assert.match(quote.reason!, /Required direct TREE\/SUI/);
    assert.deepEqual(quote.gasCandidates, []);
  }
});

test('the bounded test still requires at least 0.01 SUI from its direct Cetus leg', async () => {
  function source(cetusRate: bigint): QuoteProvider {
    return async q => ({ routes: [
      ...(['suidex', 'v3', 'turbos'] as const).map(venue => route(q, venue, 201n)),
      ...(q.amountIn === '500000000' ? [route(q, 'cetus', cetusRate)] : []),
    ], coverage: [] });
  }
  const below = await quoteTreeWalletTestPlan(sell, source(199n), now);
  assert.equal(below.status, 'unavailable'); assert.equal(below.selectedPlan, null);
  assert.match(below.reason!, /0\.01 SUI output through direct Cetus/);
  assert.deepEqual(below.gasCandidates, []); assert.equal(below.gasSearch.candidateCount, 0);
  const exact = await quoteTreeWalletTestPlan(sell, source(200n), now);
  assert.equal(exact.status, 'ok'); assert.equal(exact.selectedPlan?.legs.length, 4);
  assert.equal(exact.selectedPlan!.legs.find(leg => leg.venue === 'cetus')?.amountOut, '10000000');
});

test('Turbos activity cannot satisfy the bounded test minimum for its direct Cetus leg', async () => {
  const mixed: QuoteProvider = async q => ({ routes: [
    ...(['suidex', 'v3', 'turbos'] as const).map(venue => route(q, venue, 120n)),
    ...(q.amountIn === '500000000' ? [route(q, 'cetus', 120n)] : []),
  ], coverage: [] });
  const automatic = await quoteAutomaticTreePlan(sell, mixed, now);
  assert.equal(automatic.status, 'ok'); assert.equal(automatic.selectedPlan?.legs.length, 4);
  const cetus = automatic.selectedPlan?.legs.find(leg => leg.venue === 'cetus');
  assert.equal(cetus?.amountIn, '500000000'); assert.equal(cetus?.amountOut, '6000000');
  assert(BigInt(automatic.selectedPlan!.visibleAmountIn) >= 1000000000n);
  const quote = await quoteTreeWalletTestPlan(sell, mixed, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /0\.01 SUI output through direct Cetus/);
  assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.gasSearch.candidateCount, 0);
});

test('one-SUI wallet buys retain the 0.5 percent gross loss limit without dropping a required pool', async () => {
  const source: QuoteProvider = async q => ({ routes: venues.map(venue => route(q, venue, venue === 'turbos' ? 200n : 270n)), coverage: [] });
  const automatic = await quoteAutomaticTreePlan(buy, source, now);
  const quote = await quoteTreeWalletTestPlan(buy, source, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /output-loss limit/); assert.equal(quote.reason, automatic.reason);
  assert.equal(quote.baselineAmountOut, automatic.baselineAmountOut);
  assert.equal(quote.policy.maxOutputLossBps, 50); assert.equal(quote.slippageBps, 100);
  assert.deepEqual(quote.gasCandidates, []); assert.deepEqual(quote.execution, buyExecution);
});

test('existing unavailable reasons and the absolute visibility/output protections are retained', async () => {
  for (const missing of [async () => ({ routes: [], coverage: [] }),
    async (q: AutomaticTreeQuoteRequest) => ({ routes: [route(q, 'v3', 270n)], coverage: [] }),
    async (q: AutomaticTreeQuoteRequest) => ({ routes: [route(q, 'v3', 270n), route(q, 'cetus', 1n)], coverage: [] })]) {
    const automatic = await quoteAutomaticTreePlan(sell, missing, now);
    const quote = await quoteTreeWalletTestPlan(sell, missing, now);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
    assert.equal(quote.reason, automatic.reason); assert.equal(quote.baselineAmountOut, automatic.baselineAmountOut);
  }
});

test('expiry is checked once more when the wallet-test proposal is returned', async () => {
  for (const request of [sell, buy]) for (const source of [provider, preferredCetus]) {
    let calls = 0;
    const quote = await quoteTreeWalletTestPlan(request, source, () => ++calls < 4 ? NOW : NOW + 30_000);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert.match(quote.reason!, /expired/);
    assert.deepEqual(quote.gasCandidates, []); assert.equal(quote.gasSearch.candidateCount, 0);
  }
});

test('GET wallet-test returns schema three and rejects duplicate or extra query keys and scope changes', async () => {
  let calls = 0; const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  const response = await handler(new Request(url()));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  const quote = await response.json(); assert.equal(quote.schemaVersion, 3); assert.deepEqual(quote.execution, execution);
  const buyUrl = url({ tokenIn: buy.tokenIn, tokenOut: buy.tokenOut, amountIn: buy.amountIn });
  const buyResponse = await handler(new Request(buyUrl));
  assert.equal(buyResponse.status, 200); assert.equal(buyResponse.headers.get('cache-control'), 'no-store');
  const buyQuote = await buyResponse.json();
  assert.equal(buyQuote.schemaVersion, 3); assert.equal(buyQuote.status, 'ok'); assert.deepEqual(buyQuote.execution, buyExecution);
  assert(hasRequiredDirectTreePools(buyQuote.selectedPlan.legs));
  const before = calls;
  for (const extra of [{ tokenIn: SUI_TYPE, tokenOut: TREE_TYPE }, { amountIn: '20000000000' }, { slippageBps: '300' },
    { maxOutputLossBps: '0' }, { policy: 'other' }, { owner: '0x1' }, { signature: 'not-accepted' }])
    assert.equal((await handler(new Request(url(extra)))).status, 400);
  for (const amountIn of ['999999999', '1000000001', '10000000000'])
    assert.equal((await handler(new Request(url({ tokenIn: buy.tokenIn, tokenOut: buy.tokenOut, amountIn })))).status, 400);
  for (const key of ['mode', 'tokenIn', 'tokenOut', 'amountIn', 'slippageBps'])
    assert.equal((await handler(new Request(url() + '&' + key + '=duplicate'))).status, 400);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const rejected = await handler(new Request(url(), { method }));
    assert.equal(rejected.status, 405); assert.equal(rejected.headers.get('allow'), 'GET');
  }
  assert.equal(calls, before);
});

test('wallet-test requests never mutate or replace the existing automatic and comparison contracts', async () => {
  const handler = createTreeSwapPlanHandler(provider, now);
  const wallet = await (await handler(new Request(url()))).json();
  wallet.execution.requiredPool = '0x1'; wallet.policy.minVisibleBps = 0; wallet.policy.requiredPoolIds.length = 0;
  const again = await (await handler(new Request(url()))).json();
  assert.deepEqual(again.execution, execution); assert.deepEqual(again.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  const buyUrl = url({ tokenIn: buy.tokenIn, tokenOut: buy.tokenOut, amountIn: buy.amountIn });
  const walletBuy = await (await handler(new Request(buyUrl))).json();
  walletBuy.execution.id = execution.id; walletBuy.execution.amountIn = sell.amountIn;
  walletBuy.policy.requiredPoolIds.length = 0;
  const buyAgain = await (await handler(new Request(buyUrl))).json();
  assert.deepEqual(buyAgain.execution, buyExecution); assert.deepEqual(buyAgain.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  const sellAgain = await (await handler(new Request(url()))).json(); assert.deepEqual(sellAgain.execution, execution);
  const automatic = await (await handler(new Request(url({ mode: 'automatic' })))).json();
  assert.equal(automatic.schemaVersion, 2); assert.equal(automatic.policy.previewOnly, true);
  assert.equal('execution' in automatic, false);
  const comparisonUrl = new URL(url()); comparisonUrl.searchParams.delete('mode');
  const comparison = await (await handler(new Request(comparisonUrl))).json();
  assert.equal(comparison.schemaVersion, 1); assert.deepEqual(comparison.policies.map((p: { minVisibleBps: number }) => p.minVisibleBps), [500, 1000]);
});
