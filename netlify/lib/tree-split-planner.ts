import { SUI_TYPE, TREE_TYPE, TURBOS_SUI_TREE_POOL, normalizeMoveType, validateSwapRequest } from './tree-swap-route.ts';
import { normalizeStructTag } from '@mysten/sui/utils';
import type { AutomaticTreePolicy, AutomaticTreeQuote, AutomaticTreeQuoteRequest, Coverage, PreviewRoute, QuoteProvider, SplitPlan, SplitQuoteRequest, QuoteSet, TreeWalletTestExecution, TreeWalletTestQuote } from './tree-split-types.ts';

export const CETUS_TREE_POOL = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
// Preview experiment values. They are not production routing defaults.
export const PREVIEW_POLICY_BPS = [500, 1000] as const;
export const PREVIEW_MIN_VISIBLE_SUI = 10_000_000n; // 0.01 SUI equivalent, before gas.
// The automatic preview selects one route under this fixed, versioned policy.
// Slippage remains a separate validated request value, and gas is not ranked.
export const AUTOMATIC_TREE_POLICY: AutomaticTreePolicy = Object.freeze({
  id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
  gasIncludedInRanking: false, previewOnly: true,
});
export const TREE_WALLET_TEST_EXECUTION: TreeWalletTestExecution = Object.freeze({
  id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: '10000000000',
  requiredPool: CETUS_TREE_POOL, requiresWalletApproval: true,
});
const MAX_ROUTE_IMPACT = 5;
const U64_MAX = (1n << 64n) - 1n;
const VALID_UNITS = /^\d+$/;

export function sameCoinType(left: unknown, right: string): boolean {
  try { return typeof left === 'string' && normalizeStructTag(left) === normalizeStructTag(right); }
  catch { return false; }
}

export function validateSplitQuoteRequest(input: Partial<SplitQuoteRequest>) {
  // Move module/struct names are case-sensitive; normalize only the address.
  if (!((sameCoinType(input.tokenIn, SUI_TYPE) && sameCoinType(input.tokenOut, TREE_TYPE))
    || (sameCoinType(input.tokenIn, TREE_TYPE) && sameCoinType(input.tokenOut, SUI_TYPE)))) {
    throw new Error('Only the exact SUI and TREE coin types are supported.');
  }
  return validateSwapRequest(input);
}

function units(value: unknown): bigint {
  if (typeof value !== 'string' || !VALID_UNITS.test(value)) throw new Error('Invalid integer quote amount.');
  const amount = BigInt(value);
  if (amount <= 0n || amount > U64_MAX) throw new Error('Quote amount is outside u64 bounds.');
  return amount;
}

export function isVisibleTreeRoute(route: PreviewRoute): boolean {
  // Intermediate Cetus/Turbos swaps in another pair do not create TREE/SUI activity.
  return route.type === 'direct' && (
    (route.venue === 'cetus' && route.pairId === CETUS_TREE_POOL) ||
    (route.venue === 'turbos' && route.pairId === TURBOS_SUI_TREE_POOL)
  );
}

export function validateQuotedRoute(route: PreviewRoute, request: SplitQuoteRequest): boolean {
  try {
    if (!route || !['direct', 'multi-hop'].includes(route.type) || !route.id) return false;
    if (!sameCoinType(route.tokenIn, request.tokenIn) || !sameCoinType(route.tokenOut, request.tokenOut)) return false;
    if (units(route.amountIn) !== units(request.amountIn)) return false;
    const output = units(route.amountOut), minimum = units(route.minAmountOut);
    // Do not accept an upstream minimum looser than the requested tolerance.
    const expectedMinimum = output - output * BigInt(request.slippageBps) / 10_000n;
    if (minimum !== expectedMinimum) return false;
    if (!Number.isFinite(route.priceImpactPercent) || route.priceImpactPercent < 0 || route.priceImpactPercent > MAX_ROUTE_IMPACT) return false;
    if (!Number.isFinite(route.feePercent) || route.feePercent < 0 || route.feePercent > 100) return false;
    if (!Array.isArray(route.poolIds) || !route.poolIds.length || route.poolIds.some(id => !/^0x[0-9a-f]{64}$/.test(id))) return false;
    if (new Set(route.poolIds).size !== route.poolIds.length || !route.poolIds.includes(route.pairId)) return false;
    return true;
  } catch { return false; }
}

function sum(legs: PreviewRoute[], field: 'amountIn' | 'amountOut' | 'minAmountOut'): bigint {
  return legs.reduce((total, leg) => total + BigInt(leg[field]), 0n);
}

function haveDisjointPools(left: PreviewRoute, right: PreviewRoute): boolean {
  const used = new Set(left.poolIds);
  return right.poolIds.every(id => !used.has(id));
}

function comparePlans(left: SplitPlan, right: SplitPlan): number {
  const a = BigInt(left.amountOut), b = BigInt(right.amountOut);
  // Fees and impact are in amountOut. Gas is deliberately NOT guessed or zero-filled.
  return a === b ? left.legs.length - right.legs.length || left.id.localeCompare(right.id) : a > b ? -1 : 1;
}

function planFor(legs: PreviewRoute[], request: SplitQuoteRequest, generatedAt: string, expiresAt: string): SplitPlan {
  const visibleAmountIn = sum(legs.filter(isVisibleTreeRoute), 'amountIn');
  return {
    id: legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+'),
    type: legs.length === 1 ? 'direct' : 'split',
    tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: sum(legs, 'amountIn').toString(),
    amountOut: sum(legs, 'amountOut').toString(), minAmountOut: sum(legs, 'minAmountOut').toString(),
    legs, slippageBps: request.slippageBps, minVisibleBps: 0, visibleAmountIn: visibleAmountIn.toString(), outputLossBps: 0,
    gasEstimate: null, generatedAt, expiresAt,
  };
}

function meaningfulVisibleAmount(plan: SplitPlan): bigint {
  const legs = plan.legs.filter(isVisibleTreeRoute);
  return sum(legs, normalizeMoveType(plan.tokenIn) === normalizeMoveType(SUI_TYPE) ? 'amountIn' : 'amountOut');
}

export async function quoteTreeSplitPlans(input: SplitQuoteRequest, provider: QuoteProvider, now = Date.now) {
  const request = validateSplitQuoteRequest(input);
  const amount = units(request.amountIn);
  const maxLossBps = input.maxOutputLossBps ?? 50;
  if (!Number.isInteger(maxLossBps) || maxLossBps < 0 || maxLossBps > 100) throw new Error('Preview output-loss limit must be 0 to 100 basis points.');
  // Five distinct amount requests price actual portions, never prorated full-order outputs.
  const small = PREVIEW_POLICY_BPS.map(bps => (amount * BigInt(bps) + 9999n) / 10_000n);
  const amounts = [...new Set([amount, ...small, ...small.map(value => amount - value)].filter(value => value > 0n))];
  const start = now();
  const sets = new Map<string, QuoteSet>();
  const results = await Promise.allSettled(amounts.map(async value => {
    const partial = { ...request, amountIn: value.toString() };
    const quotes = await provider(partial);
    const valid = quotes.routes.filter(route => validateQuotedRoute(route, partial));
    sets.set(value.toString(), { ...quotes, routes: valid });
  }));
  const generatedAt = new Date(start).toISOString();
  const expiryMs = Math.min(start + 30_000, ...[...sets.values()].map(set => Date.parse(set.expiresAt ?? '')).filter(Number.isFinite));
  const expiresAt = new Date(expiryMs).toISOString();
  const full = sets.get(amount.toString()) ?? { routes: [], coverage: [] };
  // A shallow pool can be useful for a small split despite failing at the full
  // order amount. Coverage describes all validated portion quotes, not just 100%.
  const coverageById = new Map<string, Coverage>();
  for (const [portion, set] of sets) {
    for (const entry of set.coverage) {
      const accepted = set.routes.some(route => route.id === entry.id);
      const previous = coverageById.get(entry.id);
      const availableForAmountIn = [...new Set([...(previous?.availableForAmountIn ?? []), ...(accepted ? [portion] : [])])];
      coverageById.set(entry.id, { ...entry,
        status: availableForAmountIn.length ? 'available' : 'unavailable',
        availableForAmountIn,
        reason: availableForAmountIn.length ? undefined : entry.reason ?? previous?.reason ?? 'No portion passed the preview validation and impact limits.',
      });
    }
  }
  const singles = full.routes.map(route => planFor([route], request, generatedAt, expiresAt)).sort(comparePlans);
  const baseline = singles[0] ?? null;
  const all = [...singles];
  const seen = new Set(all.map(plan => plan.id));
  for (const piece of small) {
    if (piece <= 0n || piece >= amount) continue;
    for (const left of sets.get(piece.toString())?.routes ?? []) {
      for (const right of sets.get((amount - piece).toString())?.routes ?? []) {
        if (!haveDisjointPools(left, right)) continue;
        const legs = [left, right].sort((a, b) => a.id.localeCompare(b.id));
        const plan = planFor(legs, request, generatedAt, expiresAt);
        if (!seen.has(plan.id)) { seen.add(plan.id); all.push(plan); }
      }
    }
  }
  for (const plan of all) {
    if (baseline) plan.outputLossBps = Number((BigInt(baseline.amountOut) - BigInt(plan.amountOut)) * 1_000_000n / BigInt(baseline.amountOut)) / 100;
  }
  const policies = PREVIEW_POLICY_BPS.map(minVisibleBps => {
    if (!baseline) return { minVisibleBps, plan: null, reason: 'A complete-order baseline quote is unavailable.' };
    const visible = all.filter(plan => BigInt(plan.visibleAmountIn) * 10_000n >= amount * BigInt(minVisibleBps)
      && meaningfulVisibleAmount(plan) >= PREVIEW_MIN_VISIBLE_SUI);
    const acceptable = visible.filter(plan => BigInt(plan.amountOut) * 10_000n >= BigInt(baseline.amountOut) * BigInt(10_000 - maxLossBps)).sort(comparePlans);
    if (!acceptable.length) return { minVisibleBps, plan: null,
      reason: visible.length ? 'Available visible routes exceed the preview output-loss limit.' : 'No quoted allocation meets the visible-pool share and 0.01 SUI minimum.' };
    return { minVisibleBps, plan: { ...acceptable[0], minVisibleBps } };
  });
  const warnings = [...new Set([...sets.values()].flatMap(set => set.warnings ?? []))];
  if (results.some(result => result.status === 'rejected')) warnings.push('One or more portion quotes could not be obtained.');
  if (now() >= expiryMs) {
    for (const policy of policies) { policy.plan = null; policy.reason = 'The quote expired during collection. Refresh before simulation.'; }
    warnings.push('The quote collection exceeded its freshness window.');
  }
  return {
    schemaVersion: 1, status: policies.some(policy => policy.plan) ? 'ok' : 'unavailable',
    tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn,
    decimalsIn: normalizeMoveType(request.tokenIn) === normalizeMoveType(SUI_TYPE) ? 9 : 6,
    decimalsOut: normalizeMoveType(request.tokenOut) === normalizeMoveType(TREE_TYPE) ? 6 : 9,
    slippageBps: request.slippageBps, generatedAt, expiresAt,
    baseline, policies, coverage: [...coverageById.values()], warnings,
    costPolicy: { previewOnly: true, productionDefaultsSelected: false, maxOutputLossBps: maxLossBps,
      minVisibleSui: PREVIEW_MIN_VISIBLE_SUI.toString(), gasIncludedInRanking: false },
    search: { method: 'quoted portions', sampledInputBps: [500, 1000, 9000, 9500, 10000], maxParallelLegs: 2,
      globalOptimumClaimed: false },
  };
}

function validateAutomaticSelection(plan: SplitPlan, request: AutomaticTreeQuoteRequest,
  baselineAmountOut: string, generatedAt: string, expiresAt: string, checkedAt: number): boolean {
  try {
    const generatedMs = Date.parse(generatedAt), expiresMs = Date.parse(expiresAt);
    if (!Number.isFinite(generatedMs) || !Number.isFinite(expiresMs) || !Number.isFinite(checkedAt)
      || generatedMs > checkedAt || expiresMs <= checkedAt || expiresMs > generatedMs + 30_000) return false;
    if (plan.generatedAt !== generatedAt || plan.expiresAt !== expiresAt
      || plan.tokenIn !== request.tokenIn || plan.tokenOut !== request.tokenOut
      || plan.amountIn !== request.amountIn || plan.slippageBps !== request.slippageBps
      || plan.minVisibleBps !== AUTOMATIC_TREE_POLICY.minVisibleBps || plan.gasEstimate !== null) return false;
    if (!Array.isArray(plan.legs) || plan.legs.length < 1 || plan.legs.length > 2
      || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split')) return false;
    if (plan.id !== plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+')) return false;
    if (!plan.legs.every(leg => validateQuotedRoute(leg, { ...request, amountIn: leg.amountIn }))) return false;
    if (plan.legs.length === 2 && !haveDisjointPools(plan.legs[0], plan.legs[1])) return false;
    if (sum(plan.legs, 'amountIn') !== units(request.amountIn)
      || sum(plan.legs, 'amountOut') !== units(plan.amountOut)
      || sum(plan.legs, 'minAmountOut') !== units(plan.minAmountOut)) return false;
    const visible = sum(plan.legs.filter(isVisibleTreeRoute), 'amountIn');
    if (plan.visibleAmountIn !== visible.toString()
      || visible * 10_000n < units(request.amountIn) * BigInt(AUTOMATIC_TREE_POLICY.minVisibleBps)
      || meaningfulVisibleAmount(plan) < BigInt(AUTOMATIC_TREE_POLICY.minVisibleSui)) return false;
    const baseline = units(baselineAmountOut), output = units(plan.amountOut);
    if (output * 10_000n < baseline * BigInt(10_000 - AUTOMATIC_TREE_POLICY.maxOutputLossBps)) return false;
    const lossBps = Number((baseline - output) * 1_000_000n / baseline) / 100;
    return plan.outputLossBps === lossBps;
  } catch { return false; }
}

export async function quoteAutomaticTreePlan(input: AutomaticTreeQuoteRequest, provider: QuoteProvider,
  now = Date.now): Promise<AutomaticTreeQuote> {
  const allowed = new Set(['tokenIn', 'tokenOut', 'amountIn', 'slippageBps']);
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).some(key => !allowed.has(key))) {
    throw new Error('Automatic routing uses a fixed policy and does not accept policy overrides or extra request fields.');
  }
  const request = validateSplitQuoteRequest(input);
  const comparison = await quoteTreeSplitPlans({ ...request, maxOutputLossBps: AUTOMATIC_TREE_POLICY.maxOutputLossBps }, provider, now);
  const selected = comparison.policies.find(policy => policy.minVisibleBps === AUTOMATIC_TREE_POLICY.minVisibleBps);
  const baselineAmountOut = comparison.baseline?.amountOut ?? null;
  let selectedPlan = selected?.plan ? structuredClone(selected.plan) : null;
  let reason = selectedPlan ? undefined : selected?.reason ?? 'No allocation satisfies the automatic participation policy.';
  if (selectedPlan && (baselineAmountOut === null || !validateAutomaticSelection(selectedPlan, request,
    baselineAmountOut, comparison.generatedAt, comparison.expiresAt, now()))) {
    selectedPlan = null;
    reason = 'The automatic quote expired or failed its policy consistency checks. Refresh before simulation.';
  }
  return {
    schemaVersion: 2, mode: 'automatic', status: selectedPlan ? 'ok' : 'unavailable',
    tokenIn: comparison.tokenIn, tokenOut: comparison.tokenOut, amountIn: comparison.amountIn,
    decimalsIn: comparison.decimalsIn, decimalsOut: comparison.decimalsOut, slippageBps: comparison.slippageBps,
    generatedAt: comparison.generatedAt, expiresAt: comparison.expiresAt, selectedPlan, baselineAmountOut,
    ...(reason ? { reason } : {}), policy: { ...AUTOMATIC_TREE_POLICY },
    coverage: comparison.coverage, warnings: comparison.warnings, search: comparison.search,
  };
}

/** The first real-test proposal is one small sell; this GET service never signs or submits. */
export function validateTreeWalletTestRequest(input: AutomaticTreeQuoteRequest): AutomaticTreeQuoteRequest {
  const allowed = new Set(['tokenIn', 'tokenOut', 'amountIn', 'slippageBps']);
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.has(key)))
    throw new Error('The wallet test accepts only its fixed trade request; overrides are not supported.');
  const request = validateSplitQuoteRequest(input);
  if (request.tokenIn !== TREE_TYPE || request.tokenOut !== SUI_TYPE
    || request.amountIn !== TREE_WALLET_TEST_EXECUTION.amountIn || request.slippageBps !== 100)
    throw new Error('The first wallet test is exactly 10,000 TREE to SUI with 1% slippage. Other trades remain available for quote and simulation.');
  return request;
}

export async function quoteTreeWalletTestPlan(input: AutomaticTreeQuoteRequest, provider: QuoteProvider,
  now = Date.now): Promise<TreeWalletTestQuote> {
  const request = validateTreeWalletTestRequest(input);
  const quote = await quoteAutomaticTreePlan(request, provider, now);
  let selectedPlan = quote.selectedPlan;
  let reason = quote.reason;
  if (selectedPlan) {
    const cetusLegs = selectedPlan.legs.filter(leg => leg.type === 'direct'
      && leg.venue === 'cetus' && leg.pairId === CETUS_TREE_POOL);
    const cetusInput = sum(cetusLegs, 'amountIn');
    if (selectedPlan.legs.length !== 2
      || cetusInput * 10_000n < BigInt(request.amountIn) * 500n
      || sum(cetusLegs, 'amountOut') < BigInt(AUTOMATIC_TREE_POLICY.minVisibleSui)) {
      selectedPlan = null;
      reason = 'The automatic selection does not provide two routes with at least 5% input and 0.01 SUI output through direct Cetus TREE/SUI required for this test. Refresh for a new quote.';
    } else if (Date.parse(quote.expiresAt) <= now()) {
      selectedPlan = null;
      reason = 'The wallet-test quote expired. Refresh before preparing the transaction.';
    }
  }
  return { ...quote, schemaVersion: 3, mode: 'wallet-test', status: selectedPlan ? 'ok' : 'unavailable', selectedPlan,
    ...(reason ? { reason } : {}), policy: { ...AUTOMATIC_TREE_POLICY, previewOnly: false },
    execution: { ...TREE_WALLET_TEST_EXECUTION } };
}
