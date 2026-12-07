import { quoteAutomaticTreePlan, quoteTreeSplitPlans, quoteTreeWalletTestPlan, quoteTreeWalletSwapPlan,
  validateSplitQuoteRequest, validateTreeWalletTestRequest, validateTreeWalletSwapRequest } from '../lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../lib/tree-split-quote-provider.ts';
import type { QuoteProvider, SplitQuoteRequest } from '../lib/tree-split-types.ts';

export const config = { path: '/api/tree-swap-plan' };
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };

export function createTreeSwapPlanHandler(provider: QuoteProvider = quotePreviewRoutes, now = Date.now) {
  return async function handler(request: Request) {
    if (request.method !== 'GET') return new Response('Read-only swap preview', { status: 405, headers: { ...headers, Allow: 'GET' } });
    const url = new URL(request.url);
    const automatic = url.searchParams.get('mode') === 'automatic';
    const walletTest = url.searchParams.get('mode') === 'wallet-test';
    const walletSwap = url.searchParams.get('mode') === 'wallet-swap';
    let input: SplitQuoteRequest;
    try {
      if (automatic || walletTest || walletSwap) {
        const allowed = new Set(['mode', 'tokenIn', 'tokenOut', 'amountIn', 'slippageBps']);
        for (const key of url.searchParams.keys()) {
          if (!allowed.has(key) || url.searchParams.getAll(key).length !== 1) {
            throw new Error('Automatic routing uses a fixed policy and does not accept policy overrides, extra parameters, or duplicate parameters.');
          }
        }
      }
      const rawInput = { tokenIn: url.searchParams.get('tokenIn') ?? '', tokenOut: url.searchParams.get('tokenOut') ?? '',
        amountIn: url.searchParams.get('amountIn') ?? '', slippageBps: Number(url.searchParams.get('slippageBps') ?? '100') };
      input = walletSwap ? validateTreeWalletSwapRequest(rawInput) : validateSplitQuoteRequest(rawInput);
      if (walletTest) input = validateTreeWalletTestRequest(input);
      if (!automatic && !walletTest && !walletSwap) {
        const maxOutputLossBps = Number(url.searchParams.get('maxOutputLossBps') ?? '50');
        if (!Number.isInteger(maxOutputLossBps) || maxOutputLossBps < 0 || maxOutputLossBps > 100) throw new Error('Preview output-loss limit must be 0 to 100 basis points.');
        input = { ...input, maxOutputLossBps };
      }
    } catch (error) {
      return Response.json({ status: 'error', message: error instanceof Error ? error.message : 'Invalid quote request.' }, { status: 400, headers });
    }
    try {
      const quote = walletSwap ? await quoteTreeWalletSwapPlan(input, provider, now)
        : walletTest ? await quoteTreeWalletTestPlan(input, provider, now)
        : automatic ? await quoteAutomaticTreePlan(input, provider, now) : await quoteTreeSplitPlans(input, provider, now);
      return Response.json(quote, { headers });
    } catch {
      return Response.json({ status: 'unavailable', message: 'The split quote could not be completed. Refresh to try again.' }, { status: 503, headers });
    }
  };
}

export default createTreeSwapPlanHandler();
