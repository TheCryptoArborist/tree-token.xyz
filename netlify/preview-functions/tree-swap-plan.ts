import { quoteTreeSplitPlans, validateSplitQuoteRequest } from '../lib/tree-split-planner.ts';
import { quotePreviewRoutes } from '../lib/tree-split-quote-provider.ts';

export const config = { path: '/api/tree-swap-plan' };
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };

export default async function handler(request: Request) {
  if (request.method !== 'GET') return new Response('Read-only swap preview', { status: 405, headers: { ...headers, Allow: 'GET' } });
  const url = new URL(request.url);
  let input;
  try {
    input = validateSplitQuoteRequest({ tokenIn: url.searchParams.get('tokenIn') ?? '', tokenOut: url.searchParams.get('tokenOut') ?? '',
      amountIn: url.searchParams.get('amountIn') ?? '', slippageBps: Number(url.searchParams.get('slippageBps') ?? '100') });
    const maxOutputLossBps = Number(url.searchParams.get('maxOutputLossBps') ?? '50');
    if (!Number.isInteger(maxOutputLossBps) || maxOutputLossBps < 0 || maxOutputLossBps > 100) throw new Error('Preview output-loss limit must be 0 to 100 basis points.');
    input = { ...input, maxOutputLossBps };
  } catch (error) {
    return Response.json({ status: 'error', message: error instanceof Error ? error.message : 'Invalid quote request.' }, { status: 400, headers });
  }
  try {
    return Response.json(await quoteTreeSplitPlans(input, quotePreviewRoutes), { headers });
  } catch {
    return Response.json({ status: 'unavailable', message: 'The split quote could not be completed. Refresh to try again.' }, { status: 503, headers });
  }
}
