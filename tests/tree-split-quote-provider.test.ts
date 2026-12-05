import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreviewQuoteProvider } from '../netlify/lib/tree-split-quote-provider.ts';
import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL } from '../netlify/lib/tree-swap-route.ts';
import type { QuoteProvider, QuoteSet } from '../netlify/lib/tree-split-types.ts';

const request = { tokenIn: SUI_TYPE, tokenOut: TREE_TYPE, amountIn: '1000000000', slippageBps: 100 };
function existing(expiresAt = new Date(Date.now() + 30000).toISOString()) {
  return { status: 'ok', ...request, expiresAt, warnings: [], routes: [{
    id: 'suidex-v2', type: 'direct', venue: 'suidex', venueLabel: 'SuiDEX V2', executionKind: 'suidex-v2-direct',
    pairId: SUIDEX_V2_TREE_POOL, poolIds: [SUIDEX_V2_TREE_POOL], tokenIn: SUI_TYPE, tokenOut: TREE_TYPE,
    amountIn: request.amountIn, amountOut: '37000000000', minAmountOut: '36630000000',
    priceImpactPercent: 0.2, feePercent: 0.3, gasEstimate: null, coinAType: null, coinBType: null,
  }] };
}
const emptyExternal = (expiresAt: string): QuoteSet => ({ routes: [], coverage: [], expiresAt });

test('merged quote expiry preserves the earliest external observation even when the existing venue quote is newer', async () => {
  const fresh = new Date(Date.now() + 30000).toISOString(), older = new Date(Date.now() + 25000).toISOString();
  const provider = createPreviewQuoteProvider({ fetchImpl: async () => Response.json(existing(fresh)),
    externalProvider: async () => emptyExternal(older) });
  const result = await provider(request);
  assert.equal(result.expiresAt, older); assert.equal(result.routes[0].id, 'suidex-v2');
  const reversed = createPreviewQuoteProvider({ fetchImpl: async () => Response.json(existing(older)),
    externalProvider: async () => emptyExternal(fresh) });
  assert.equal((await reversed(request)).expiresAt, older);
});

test('healthy source expiry survives an unavailable alternative without being extended', async () => {
  const expiry = new Date(Date.now() + 24000).toISOString();
  const noExisting = createPreviewQuoteProvider({ fetchImpl: async () => new Response('unavailable', { status: 503 }),
    externalProvider: async () => emptyExternal(expiry) });
  const externalOnly = await noExisting(request);
  assert.equal(externalOnly.expiresAt, expiry); assert.match(externalOnly.warnings!.join(' '), /SuiDEX and Turbos/);
  const noExternal = createPreviewQuoteProvider({ fetchImpl: async () => Response.json(existing(expiry)),
    externalProvider: async () => { throw new Error('unavailable'); } });
  assert.equal((await noExternal(request)).expiresAt, expiry);
});

test('collection cancellation reaches the existing GET and external provider and rejects partial completion', { timeout: 3000 }, async () => {
  const controller = new AbortController(); let fetchSignal: AbortSignal | null | undefined, externalSignal: AbortSignal | undefined;
  const waitForAbort = (signal: AbortSignal) => new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  const provider = createPreviewQuoteProvider({ fetchImpl: async (input, init) => {
    assert.match(String(input), /^https:\/\/tree-token\.xyz\/api\/tree-swap-quote\?/);
    assert.equal(init?.method, 'GET'); assert.equal(init?.credentials, 'omit'); assert.equal(init?.redirect, 'error');
    fetchSignal = init?.signal; assert(fetchSignal); return waitForAbort(fetchSignal);
  }, externalProvider: async (_request, context) => {
    externalSignal = context?.signal; assert(externalSignal); return waitForAbort(externalSignal);
  } });
  const pending = provider(request, { signal: controller.signal });
  const rejected = assert.rejects(pending, /grid deadline/);
  assert(fetchSignal); assert.equal(externalSignal, controller.signal);
  controller.abort(new Error('grid deadline')); await rejected;
  assert.equal(fetchSignal.aborted, true);
});

test('already aborted collections never start upstream work', async () => {
  const controller = new AbortController(); controller.abort(new Error('grid deadline'));
  let calls = 0;
  const externalProvider: QuoteProvider = async () => { calls++; return emptyExternal(new Date(Date.now() + 30000).toISOString()); };
  const provider = createPreviewQuoteProvider({ fetchImpl: async () => { calls++; return Response.json(existing()); }, externalProvider });
  await assert.rejects(() => provider(request, { signal: controller.signal }), /grid deadline/);
  assert.equal(calls, 0);
});
