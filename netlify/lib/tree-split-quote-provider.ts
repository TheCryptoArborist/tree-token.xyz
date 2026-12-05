import { SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL, type SwapQuoteRequest } from './tree-swap-route.ts';
import { sameCoinType, validateSplitQuoteRequest } from './tree-split-planner.ts';
import { quoteExternalTreeRoutes } from './tree-external-swap-quotes.ts';
import type { Coverage, PreviewRoute, QuoteContext, QuoteProvider, QuoteSet } from './tree-split-types.ts';

const EXISTING = [
  { id: 'suidex-v2', venue: 'suidex', label: 'SuiDEX V2', pool: SUIDEX_V2_TREE_POOL, kind: 'suidex-v2-direct' },
  { id: 'suidex-v3', venue: 'v3', label: 'SuiDEX V3', pool: SUIDEX_V3_TREE_POOL, kind: 'suidex-v3-direct' },
  { id: 'turbos', venue: 'turbos', label: 'Turbos', pool: TURBOS_SUI_TREE_POOL, kind: 'turbos-direct' },
] as const;

export function normalizeExistingRoutes(payload: any, request: SwapQuoteRequest): QuoteSet {
  if (payload?.status !== 'ok' || payload.amountIn !== request.amountIn
    || !sameCoinType(payload.tokenIn, request.tokenIn)
    || !sameCoinType(payload.tokenOut, request.tokenOut)
    || !Number.isFinite(Date.parse(payload.expiresAt)) || Date.parse(payload.expiresAt) <= Date.now()) {
    throw new Error('The existing route service did not return a matching fresh quote.');
  }
  const routes: PreviewRoute[] = [];
  const coverage: Coverage[] = [];
  for (const config of EXISTING) {
    const candidate = (Array.isArray(payload.routes) ? payload.routes : []).find((route: any) => route && route.venue === config.venue
      && route.pairId === config.pool && route.executionKind === config.kind && route.type === 'direct'
      && route.amountIn === request.amountIn && /^\d+$/.test(route.amountOut)
      && sameCoinType(route.tokenIn, request.tokenIn)
      && sameCoinType(route.tokenOut, request.tokenOut));
    if (candidate && BigInt(candidate.amountOut) > 0n && Number.isFinite(candidate.priceImpactPercent)
      && candidate.priceImpactPercent >= 0 && candidate.priceImpactPercent <= 5) {
      const amountOut = BigInt(candidate.amountOut);
      routes.push({ ...candidate, id: config.id, poolIds: [config.pool], gasEstimate: null,
        minAmountOut: (amountOut - amountOut * BigInt(request.slippageBps) / 10_000n).toString() });
      coverage.push({ id: config.id, venue: config.venue, label: config.label, status: 'available', poolIds: [config.pool] });
    } else {
      coverage.push({ id: config.id, venue: config.venue, label: config.label, status: 'unavailable', poolIds: [config.pool],
        reason: candidate ? 'Quoted price impact exceeds the 5% execution limit.' : 'No matching direct quote was returned for this amount.' });
    }
  }
  return { routes, coverage, expiresAt: payload.expiresAt,
    warnings: Array.isArray(payload.warnings) ? payload.warnings.filter((v: unknown) => typeof v === 'string') : [] };
}

async function existingQuotes(request: SwapQuoteRequest, context: QuoteContext, fetchImpl: typeof fetch): Promise<QuoteSet> {
  context.signal?.throwIfAborted();
  const query = new URLSearchParams({ tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn, slippageBps: String(request.slippageBps) });
  // A preview uses this existing public GET service without rebuilding any protected production handler.
  const response = await fetchImpl(`https://tree-token.xyz/api/tree-swap-quote?${query}`, {
    method: 'GET', credentials: 'omit', redirect: 'error', signal: context.signal
      ? AbortSignal.any([context.signal, AbortSignal.timeout(14_000)]) : AbortSignal.timeout(14_000),
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`Existing venue quotes returned ${response.status}.`);
  return normalizeExistingRoutes(await response.json(), request);
}

export function createPreviewQuoteProvider({ fetchImpl = fetch, externalProvider = quoteExternalTreeRoutes }:
  { fetchImpl?: typeof fetch; externalProvider?: QuoteProvider } = {}): QuoteProvider {
  return async (input: SwapQuoteRequest, context: QuoteContext = {}): Promise<QuoteSet> => {
  context.signal?.throwIfAborted();
  const request = validateSplitQuoteRequest(input);
  const [existing, external] = await Promise.allSettled([existingQuotes(request, context, fetchImpl), externalProvider(request, context)]);
  context.signal?.throwIfAborted();
  const routes: PreviewRoute[] = [], coverage: Coverage[] = [], warnings: string[] = [];
  if (existing.status === 'fulfilled') {
    routes.push(...existing.value.routes); coverage.push(...existing.value.coverage); warnings.push(...existing.value.warnings ?? []);
  } else {
    coverage.push(...EXISTING.map(config => ({ id: config.id, venue: config.venue, label: config.label,
      status: 'unavailable' as const, poolIds: [config.pool], reason: 'The existing venue quote service is temporarily unavailable.' })));
    warnings.push('SuiDEX and Turbos quotes could not be refreshed.');
  }
  if (external.status === 'fulfilled') {
    routes.push(...external.value.routes); coverage.push(...external.value.coverage); warnings.push(...external.value.warnings ?? []);
  } else {
    coverage.push(...[
      ['cetus', 'cetus', 'Cetus'], ['aftermath-boom', 'aftermath', 'Aftermath · BOOM/TREE'], ['aftermath-shock', 'aftermath', 'Aftermath · SHOCK/TREE'],
    ].map(([id, venue, label]) => ({ id, venue, label, status: 'unavailable' as const, poolIds: [], reason: 'Pool state or external route quotation is unavailable.' })));
    warnings.push('Cetus and Aftermath quotes could not be refreshed.');
  }
  const expiries = [existing, external].flatMap(result => result.status === 'fulfilled' && result.value.expiresAt
    ? [Date.parse(result.value.expiresAt)] : []).filter(Number.isFinite);
  return { routes, coverage, warnings, expiresAt: expiries.length ? new Date(Math.min(...expiries)).toISOString() : undefined };
  };
}

export const quotePreviewRoutes = createPreviewQuoteProvider();
