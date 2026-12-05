import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTOMATIC_TREE_POLICY, CETUS_TREE_POOL, TREE_WALLET_TEST_EXECUTION,
  quoteAutomaticTreePlan, quoteTreeWalletTestPlan, validateTreeWalletTestRequest } from '../netlify/lib/tree-split-planner.ts';
import { createTreeSwapPlanHandler } from '../netlify/preview-functions/tree-swap-plan.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { AutomaticTreeQuoteRequest, PreviewRoute, QuoteProvider } from '../netlify/lib/tree-split-types.ts';

const NOW = 1_800_000_000_000;
const now = () => NOW;
const sell: AutomaticTreeQuoteRequest = { tokenIn: TREE_TYPE, tokenOut: SUI_TYPE, amountIn: '10000000000', slippageBps: 100 };
const execution = { id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: '10000000000',
  requiredPool: CETUS_TREE_POOL, requiresWalletApproval: true };

function route(q: AutomaticTreeQuoteRequest, venue: 'v3' | 'cetus' | 'turbos', numerator: bigint): PreviewRoute {
  const output = BigInt(q.amountIn) * numerator / 10_000n;
  const pool = venue === 'v3' ? SUIDEX_V3_TREE_POOL : venue === 'cetus' ? CETUS_TREE_POOL : TURBOS_SUI_TREE_POOL;
  return { id: venue === 'v3' ? 'suidex-v3' : venue, type: 'direct', venue, venueLabel: venue,
    executionKind: venue === 'v3' ? 'suidex-v3-direct' : `${venue}-direct`, pairId: pool, poolIds: [pool],
    tokenIn: q.tokenIn, tokenOut: q.tokenOut, amountIn: q.amountIn, amountOut: output.toString(),
    minAmountOut: (output - output * BigInt(q.slippageBps) / 10_000n).toString(),
    priceImpactPercent: 0.1, gasEstimate: null, feePercent: 0.25, coinAType: TREE_TYPE, coinBType: SUI_TYPE };
}
const provider: QuoteProvider = async q => ({ routes: [route(q, 'v3', 270n), route(q, 'cetus', 260n)],
  coverage: [{ id: 'cetus', venue: 'cetus', label: 'Cetus TREE/SUI', status: 'available', poolIds: [CETUS_TREE_POOL] }] });
const directCetus: QuoteProvider = async q => ({ routes: [route(q, 'cetus', 280n), route(q, 'v3', 270n)], coverage: [] });
const url = (extra: Record<string, string> = {}) => 'https://tree-token.xyz/api/tree-swap-plan?' + new URLSearchParams({
  mode: 'wallet-test', tokenIn: sell.tokenIn, tokenOut: sell.tokenOut, amountIn: sell.amountIn, slippageBps: '100', ...extra });

test('wallet-test promotes the same automatic selection only for its exact small sell scope', async () => {
  const automatic = await quoteAutomaticTreePlan(sell, provider, now);
  const quote = await quoteTreeWalletTestPlan(sell, provider, now);
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  assert.deepEqual(quote.selectedPlan, automatic.selectedPlan);
  assert.equal(quote.selectedPlan?.legs.length, 2);
  assert.equal(quote.selectedPlan?.type, 'split');
  assert.equal(quote.selectedPlan?.visibleAmountIn, '500000000');
  assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  assert.deepEqual(quote.execution, execution); assert.deepEqual(TREE_WALLET_TEST_EXECUTION, execution);
  assert.equal(quote.selectedPlan?.gasEstimate, null); assert.equal(quote.reason, undefined);
  assert.equal('policies' in quote, false); assert.equal(quote.search.globalOptimumClaimed, false);
  assert.equal(automatic.policy.previewOnly, true);
});

test('a buy, different amount or slippage, and caller overrides fail before a provider is used', async () => {
  let calls = 0; const counted: QuoteProvider = async q => { calls++; return provider(q); };
  for (const changed of [{ tokenIn: SUI_TYPE, tokenOut: TREE_TYPE }, { amountIn: '10000000001' },
    { amountIn: '9999999999' }, { slippageBps: 50 }, { slippageBps: 300 }, { maxOutputLossBps: 100 },
    { requiredPool: TURBOS_SUI_TREE_POOL }, { owner: '0x1' }, { recipient: '0x1' }])
    await assert.rejects(() => quoteTreeWalletTestPlan({ ...sell, ...changed }, counted, now));
  assert.equal(calls, 0);
  assert.throws(() => validateTreeWalletTestRequest(null as unknown as AutomaticTreeQuoteRequest), /fixed trade/);
});

test('a better two-route Turbos selection is not silently converted into the Cetus-specific test', async () => {
  const alternatives: QuoteProvider = async q => ({ routes: [route(q, 'v3', 270n), route(q, 'turbos', 265n), route(q, 'cetus', 260n)], coverage: [] });
  const automatic = await quoteAutomaticTreePlan(sell, alternatives, now);
  assert.equal(automatic.selectedPlan?.legs.length, 2);
  assert(automatic.selectedPlan?.legs.some(leg => leg.venue === 'turbos'));
  const quote = await quoteTreeWalletTestPlan(sell, alternatives, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /one to six routes.*Cetus/); assert(quote.baselineAmountOut);
});

test('a full-order direct Cetus winner is eligible without forcing a second route or changing the automatic quote', async () => {
  const automatic = await quoteAutomaticTreePlan(sell, directCetus, now);
  assert.equal(automatic.status, 'ok'); assert.equal(automatic.selectedPlan?.legs.length, 1);
  const quote = await quoteTreeWalletTestPlan(sell, directCetus, now);
  assert.equal(quote.status, 'ok'); assert.equal(quote.reason, undefined);
  assert.deepEqual(quote.selectedPlan, automatic.selectedPlan); assert.equal(quote.selectedPlan?.type, 'direct');
  assert.equal(quote.selectedPlan?.visibleAmountIn, sell.amountIn);
  assert.equal(quote.selectedPlan?.legs[0].pairId, CETUS_TREE_POOL);
  assert.equal(quote.amountIn, sell.amountIn); assert.equal(quote.slippageBps, 100);
  assert.equal(quote.baselineAmountOut, automatic.baselineAmountOut);
  assert.equal(quote.generatedAt, automatic.generatedAt); assert.equal(quote.expiresAt, automatic.expiresAt);
  assert.deepEqual(quote.gasCandidates, automatic.gasCandidates); assert.deepEqual(quote.gasSearch, automatic.gasSearch);
  assert.deepEqual(quote.policy, { ...AUTOMATIC_TREE_POLICY, previewOnly: false });
  assert.deepEqual(quote.execution, execution);
});

test('a single Turbos winner remains ineligible even when a direct Cetus alternative is available', async () => {
  const turbos: QuoteProvider = async q => ({ routes: [route(q, 'turbos', 280n), route(q, 'cetus', 270n)], coverage: [] });
  const automatic = await quoteAutomaticTreePlan(sell, turbos, now);
  assert.equal(automatic.selectedPlan?.type, 'direct'); assert.equal(automatic.selectedPlan?.legs.length, 1);
  assert.equal(automatic.selectedPlan?.legs[0].venue, 'turbos');
  const quote = await quoteTreeWalletTestPlan(sell, turbos, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /one to six routes.*direct Cetus/);
  assert.deepEqual(quote.gasCandidates, automatic.gasCandidates);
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
    assert.equal(quote.reason, automatic.reason); assert.match(quote.reason!, /visible-pool share/);
    assert.deepEqual(quote.gasCandidates, []);
  }
});

test('a single direct Cetus quote still needs the full 0.01 SUI absolute output floor', async () => {
  const below: QuoteProvider = async q => ({ routes: [route(q, 'cetus', 9n)], coverage: [] });
  const exact: QuoteProvider = async q => ({ routes: [route(q, 'cetus', 10n)], coverage: [] });
  const unavailable = await quoteTreeWalletTestPlan(sell, below, now);
  assert.equal(unavailable.status, 'unavailable'); assert.equal(unavailable.selectedPlan, null);
  const qualifying = await quoteTreeWalletTestPlan(sell, exact, now);
  assert.equal(qualifying.status, 'ok'); assert.equal(qualifying.selectedPlan?.type, 'direct');
  assert.equal(qualifying.selectedPlan?.amountOut, '10000000');
});

test('Turbos activity cannot satisfy the bounded test minimum for its direct Cetus leg', async () => {
  const mixed: QuoteProvider = async q => ({ routes: [q.amountIn === '500000000'
    ? route(q, 'cetus', 120n) : route(q, 'turbos', q.amountIn === '9500000000' ? 120n : 119n)], coverage: [] });
  const automatic = await quoteAutomaticTreePlan(sell, mixed, now);
  assert.equal(automatic.status, 'ok'); assert.equal(automatic.selectedPlan?.legs.length, 2);
  const cetus = automatic.selectedPlan?.legs.find(leg => leg.venue === 'cetus');
  assert.equal(cetus?.amountIn, '500000000'); assert.equal(cetus?.amountOut, '6000000');
  assert.equal(automatic.selectedPlan?.visibleAmountIn, sell.amountIn);
  const quote = await quoteTreeWalletTestPlan(sell, mixed, now);
  assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null);
  assert.match(quote.reason!, /0\.01 SUI output through direct Cetus/);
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
  for (const source of [provider, directCetus]) {
    let calls = 0;
    const quote = await quoteTreeWalletTestPlan(sell, source, () => ++calls < 4 ? NOW : NOW + 30_000);
    assert.equal(quote.status, 'unavailable'); assert.equal(quote.selectedPlan, null); assert.match(quote.reason!, /expired/);
  }
});

test('GET wallet-test returns schema three and rejects duplicate or extra query keys and scope changes', async () => {
  let calls = 0; const handler = createTreeSwapPlanHandler(async q => { calls++; return provider(q); }, now);
  const response = await handler(new Request(url()));
  assert.equal(response.status, 200); assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex');
  const quote = await response.json(); assert.equal(quote.schemaVersion, 3); assert.deepEqual(quote.execution, execution);
  const before = calls;
  for (const extra of [{ tokenIn: SUI_TYPE, tokenOut: TREE_TYPE }, { amountIn: '20000000000' }, { slippageBps: '300' },
    { maxOutputLossBps: '0' }, { policy: 'other' }, { owner: '0x1' }, { signature: 'not-accepted' }])
    assert.equal((await handler(new Request(url(extra)))).status, 400);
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
  wallet.execution.requiredPool = '0x1'; wallet.policy.minVisibleBps = 0;
  const again = await (await handler(new Request(url()))).json();
  assert.deepEqual(again.execution, execution); assert.equal(again.policy.minVisibleBps, 500);
  const automatic = await (await handler(new Request(url({ mode: 'automatic' })))).json();
  assert.equal(automatic.schemaVersion, 2); assert.equal(automatic.policy.previewOnly, true);
  assert.equal('execution' in automatic, false);
  const comparisonUrl = new URL(url()); comparisonUrl.searchParams.delete('mode');
  const comparison = await (await handler(new Request(comparisonUrl))).json();
  assert.equal(comparison.schemaVersion, 1); assert.deepEqual(comparison.policies.map((p: { minVisibleBps: number }) => p.minVisibleBps), [500, 1000]);
});
