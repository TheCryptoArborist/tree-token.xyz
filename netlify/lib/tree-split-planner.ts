import { SUI_TYPE, TREE_TYPE, SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TURBOS_SUI_TREE_POOL, normalizeMoveType, validateSwapRequest } from './tree-swap-route.ts';
import { normalizeStructTag } from '@mysten/sui/utils';
import type { AutomaticTreeBuyPolicy, AutomaticTreeSellPolicy, AutomaticTreeQuote, AutomaticTreeQuoteRequest, Coverage, PreviewRoute, QuoteProvider, SplitPlan, SplitQuoteRequest, QuoteSet, TreeGasSearch, TreeWalletTestExecution, TreeWalletTestQuote, TreeWalletSwapQuote } from './tree-split-types.ts';

export const CETUS_TREE_POOL = '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355';
// Preview experiment values. They are not production routing defaults.
export const PREVIEW_POLICY_BPS = [500, 1000] as const;
export const PREVIEW_MIN_VISIBLE_SUI = 10_000_000n; // 0.01 SUI equivalent, before gas.
export const TREE_SPLIT_MAX_ROUTES = 6;
export const TREE_SPLIT_GRID_STEP_BPS = 500;
const GRID_STEPS = 10_000 / TREE_SPLIT_GRID_STEP_BPS;
// Eight rows have at most 24 active/queued external operations, below that
// provider's 27-slot bound. Its actual simulation concurrency remains three.
const QUOTE_CONCURRENCY = 8;
const QUOTE_COLLECTION_MS = 25_000;
export const TREE_GAS_MAX_CANDIDATES = 8;
export const TREE_REQUIRED_DIRECT_POOLS = Object.freeze([
  SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, CETUS_TREE_POOL, TURBOS_SUI_TREE_POOL,
] as const);
const REQUIRED_DIRECT_SPECS = [
  { poolId: SUIDEX_V2_TREE_POOL, venue: 'suidex', executionKind: 'suidex-v2-direct', label: 'SuiDEX V2' },
  { poolId: SUIDEX_V3_TREE_POOL, venue: 'v3', executionKind: 'suidex-v3-direct', label: 'SuiDEX V3' },
  { poolId: CETUS_TREE_POOL, venue: 'cetus', executionKind: 'cetus-direct', label: 'Cetus' },
  { poolId: TURBOS_SUI_TREE_POOL, venue: 'turbos', executionKind: 'turbos-direct', label: 'Turbos' },
] as const;
// Both directions allocate an exact quoted portion to all four direct TREE/SUI
// pools. Aftermath paths remain optional fifth/sixth routes. Slippage is separate.
export const AUTOMATIC_TREE_POLICY: AutomaticTreeSellPolicy = Object.freeze({
  id: 'tree-four-pool-visible-5-v1', minParallelLegs: 4, requiredPoolIds: TREE_REQUIRED_DIRECT_POOLS,
  minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50,
  gasIncludedInRanking: false, previewOnly: true,
});
export const AUTOMATIC_TREE_BUY_POLICY: AutomaticTreeBuyPolicy = AUTOMATIC_TREE_POLICY;
export const TREE_WALLET_TEST_EXECUTION: TreeWalletTestExecution = Object.freeze({
  id: 'tree-sell-10000-v1', chain: 'sui:mainnet', amountIn: '10000000000',
  requiredPool: CETUS_TREE_POOL, requiresWalletApproval: true,
});
export const TREE_WALLET_TEST_BUY_EXECUTION: TreeWalletTestExecution = Object.freeze({
  id: 'tree-buy-1-sui-v1', chain: 'sui:mainnet', amountIn: '1000000000',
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

function matchesRequiredDirectPool(route: PreviewRoute, spec: typeof REQUIRED_DIRECT_SPECS[number]): boolean {
  return route.type === 'direct' && route.venue === spec.venue && route.executionKind === spec.executionKind
    && route.pairId === spec.poolId && route.poolIds.length === 1 && route.poolIds[0] === spec.poolId
    && route.hops == null;
}

export function hasRequiredDirectTreePools(legs: PreviewRoute[]): boolean {
  // A bridge using another Cetus or SuiDEX pair cannot satisfy TREE/SUI activity.
  return REQUIRED_DIRECT_SPECS.every(spec => legs.some(route => matchesRequiredDirectPool(route, spec)));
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

function haveDisjointPools(legs: PreviewRoute[]): boolean {
  const used = new Set<string>();
  for (const leg of legs) for (const id of leg.poolIds) {
    if (used.has(id)) return false;
    used.add(id);
  }
  return new Set(legs.map(leg => leg.id)).size === legs.length;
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

function shortlistGasCandidates(eligibleSubsets: SplitPlan[]): SplitPlan[] {
  const byOutput = [...eligibleSubsets].sort(comparePlans);
  const candidates: SplitPlan[] = [], ids = new Set<string>();
  function include(plan: SplitPlan | undefined) {
    if (!plan || ids.has(plan.id) || candidates.length >= TREE_GAS_MAX_CANDIDATES) return;
    candidates.push(plan); ids.add(plan.id);
  }
  // Keep the best gross allocation at each route count, including the overall
  // winner. Where permitted by the policy, preserve both visible single pools;
  // also preserve a two-route direct alternative. At most eight slots are used.
  for (let count = 1; count <= TREE_SPLIT_MAX_ROUTES; count++)
    include(byOutput.find(plan => plan.legs.length === count));
  for (const plan of byOutput.filter(plan => plan.legs.length === 1 && isVisibleTreeRoute(plan.legs[0]))) include(plan);
  include(byOutput.find(plan => plan.legs.length === 2 && plan.legs.every(leg => leg.type === 'direct')));
  // Pool count is only a shortlist diversity heuristic, never a gas estimate.
  // The connected wallet must simulate each complete transaction to rank cost.
  const poolCount = (plan: SplitPlan) => plan.legs.reduce((count, leg) => count + leg.poolIds.length, 0);
  for (const plan of [...byOutput].sort((a, b) => poolCount(a) - poolCount(b) || comparePlans(a, b))) include(plan);
  return candidates;
}

export async function quoteTreeSplitPlans(input: SplitQuoteRequest, provider: QuoteProvider, now = Date.now) {
  // Keep the legacy comparison's policies and singleton behavior unchanged.
  return quoteTreeSplitPlansForPolicy(input, provider, now, false);
}

async function quoteTreeSplitPlansForPolicy(input: SplitQuoteRequest, provider: QuoteProvider,
  now: () => number, requireAllDirectPools: boolean) {
  const request = validateSplitQuoteRequest(input);
  const amount = units(request.amountIn);
  const maxLossBps = input.maxOutputLossBps ?? 50;
  if (!Number.isInteger(maxLossBps) || maxLossBps < 0 || maxLossBps > 100) throw new Error('Preview output-loss limit must be 0 to 100 basis points.');
  // A cumulative rounded grid spends every base unit exactly. A leg covering k
  // grid cells can receive floor(A*k/20) or ceil(A*k/20), depending on its start.
  // Quote BOTH exact amounts; never prorate a quote or add unquoted dust later.
  const cuts = Array.from({ length: GRID_STEPS + 1 }, (_, index) =>
    (amount * BigInt(index) + BigInt(GRID_STEPS - 1)) / BigInt(GRID_STEPS));
  const amounts = [...new Set([amount, ...Array.from({ length: GRID_STEPS }, (_, index) => {
    const numerator = amount * BigInt(index + 1), denominator = BigInt(GRID_STEPS);
    return [numerator / denominator, (numerator + denominator - 1n) / denominator];
  }).flat()].filter(value => value > 0n))];
  const start = now();
  const sets = new Map<string, QuoteSet>();
  const abort = new AbortController();
  let nextAmount = 0, failedAmounts = 0, collectionStopped = false, collectionTimedOut = false;
  let collectionTimer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<void>(resolve => {
    collectionTimer = setTimeout(() => {
      collectionTimedOut = true; collectionStopped = true;
      abort.abort(new Error('The broad quote collection deadline was reached.'));
      resolve();
    }, QUOTE_COLLECTION_MS);
  });
  async function collect() {
    while (!collectionStopped && nextAmount < amounts.length) {
      const value = amounts[nextAmount++];
      const partial = { ...request, amountIn: value.toString() };
      try {
        const quotes = await provider(partial, { signal: abort.signal });
        if (collectionStopped) return;
        const valid = quotes.routes.filter(route => validateQuotedRoute(route, partial));
        sets.set(value.toString(), { ...quotes, routes: valid });
      } catch {
        if (!collectionStopped) failedAmounts++;
      }
    }
  }
  // Twenty rows (at most 39 for odd base-unit amounts) must not overload the
  // upstream services or the external provider's bounded simulation queue.
  try {
    await Promise.race([Promise.all(Array.from({ length: Math.min(QUOTE_CONCURRENCY, amounts.length) }, collect)), deadline]);
  } finally {
    collectionStopped = true;
    clearTimeout(collectionTimer!);
  }
  const generatedAt = new Date(start).toISOString();
  const expiryMs = Math.min(start + 30_000, ...[...sets.values()].map(set => Date.parse(set.expiresAt ?? '')).filter(Number.isFinite));
  const expiresAt = new Date(expiryMs).toISOString();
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
  type Family = { id: string; identity: string; visible: boolean; quotes: Map<string, PreviewRoute> };
  const familiesById = new Map<string, Family>();
  for (const [portion, set] of sets) for (const route of set.routes) {
    const identity = JSON.stringify([route.type, route.venue, route.executionKind, route.pairId, route.poolIds]);
    const family = familiesById.get(route.id) ?? { id: route.id, identity, visible: isVisibleTreeRoute(route), quotes: new Map() };
    if (family.identity !== identity || family.quotes.has(portion)) throw new Error('A route family returned inconsistent or duplicate quote identities.');
    family.quotes.set(portion, route); familiesById.set(route.id, family);
  }
  if (familiesById.size > TREE_SPLIT_MAX_ROUTES) throw new Error('The quote provider returned more than six supported route families.');
  // Visible families come first so cumulative rounding also rounds their
  // combined share UP. Every family's allocation still uses its exact quote.
  const families = [...familiesById.values()].sort((a, b) => Number(b.visible) - Number(a.visible) || a.id.localeCompare(b.id));
  let baseline: SplitPlan | null = null, candidateAllocations = 0;
  const bestVisible: Array<SplitPlan | null> = PREVIEW_POLICY_BPS.map(() => null);
  const bestVisibleBySubset = new Map<string, SplitPlan>();
  const legs: PreviewRoute[] = [], usedPools = new Set<string>();
  const buying = sameCoinType(request.tokenIn, SUI_TYPE);
  function consider(output: bigint, minimum: bigint, visibleInput: bigint, visibleSui: bigint) {
    if (!legs.length || output <= 0n || output > U64_MAX || minimum <= 0n || minimum > U64_MAX) return;
    candidateAllocations++;
    const canImproveBaseline = !baseline || output >= BigInt(baseline.amountOut);
    const enoughFamilies = !requireAllDirectPools || (legs.length >= AUTOMATIC_TREE_POLICY.minParallelLegs && hasRequiredDirectTreePools(legs));
    const eligible = PREVIEW_POLICY_BPS.map((bps, index) => enoughFamilies && visibleInput * 10_000n >= amount * BigInt(bps)
      && visibleSui >= PREVIEW_MIN_VISIBLE_SUI && (!bestVisible[index] || output >= BigInt(bestVisible[index]!.amountOut)));
    const visibleForGas = enoughFamilies && visibleInput * 10_000n >= amount * BigInt(AUTOMATIC_TREE_POLICY.minVisibleBps)
      && visibleSui >= BigInt(AUTOMATIC_TREE_POLICY.minVisibleSui);
    const subsetKey = visibleForGas ? JSON.stringify(legs.map(leg => leg.id).sort()) : null;
    const previousSubset = subsetKey === null ? undefined : bestVisibleBySubset.get(subsetKey);
    const canImproveSubset = subsetKey !== null && (!previousSubset || output >= BigInt(previousSubset.amountOut));
    if (!canImproveBaseline && !eligible.some(Boolean) && !canImproveSubset) return;
    const candidate = planFor([...legs].sort((a, b) => a.id.localeCompare(b.id)), request, generatedAt, expiresAt);
    if (canImproveBaseline && (!baseline || comparePlans(candidate, baseline) < 0)) baseline = candidate;
    eligible.forEach((accepted, index) => {
      if (accepted && (!bestVisible[index] || comparePlans(candidate, bestVisible[index]!) < 0)) bestVisible[index] = candidate;
    });
    if (canImproveSubset && (!previousSubset || comparePlans(candidate, previousSubset) < 0)) bestVisibleBySubset.set(subsetKey!, candidate);
  }
  // Exhaust all 53,130 weak compositions of 20 cells across six families
  // (fewer when families or portions are unavailable), keeping only winners.
  // No greedy/DP pruning can discard a lower-output partial state needed to
  // satisfy the absolute visible-SUI floor on sells.
  function visit(index: number, consumed: number, output: bigint, minimum: bigint, visibleInput: bigint, visibleSui: bigint) {
    if (index === families.length) {
      if (consumed === GRID_STEPS) consider(output, minimum, visibleInput, visibleSui);
      return;
    }
    const family = families[index];
    const first = index === families.length - 1 ? GRID_STEPS - consumed : 0;
    for (let count = first; count <= GRID_STEPS - consumed; count++) {
      if (count === 0) { visit(index + 1, consumed, output, minimum, visibleInput, visibleSui); continue; }
      const inputAmount = cuts[consumed + count] - cuts[consumed];
      if (inputAmount === 0n) { visit(index + 1, consumed + count, output, minimum, visibleInput, visibleSui); continue; }
      const leg = family.quotes.get(inputAmount.toString());
      if (!leg || leg.poolIds.some(pool => usedPools.has(pool))) continue;
      const legOutput = BigInt(leg.amountOut), legMinimum = BigInt(leg.minAmountOut);
      if (output + legOutput > U64_MAX || minimum + legMinimum > U64_MAX) continue;
      legs.push(leg); leg.poolIds.forEach(pool => usedPools.add(pool));
      visit(index + 1, consumed + count, output + legOutput, minimum + legMinimum,
        visibleInput + (family.visible ? inputAmount : 0n),
        visibleSui + (family.visible ? (buying ? inputAmount : legOutput) : 0n));
      legs.pop(); leg.poolIds.forEach(pool => usedPools.delete(pool));
    }
  }
  visit(0, 0, 0n, 0n, 0n, 0n);
  // The economic reference is now the best complete sampled aggregate, not a
  // single pool. This both tightens the visibility-cost guard and permits orders
  // whose complete input cannot fit within any individual pool's impact limit.
  const aggregateBaseline = baseline as SplitPlan | null;
  const missingRequiredPools = requireAllDirectPools ? REQUIRED_DIRECT_SPECS.filter(spec =>
    ![...familiesById.values()].some(family => [...family.quotes.values()].some(route => matchesRequiredDirectPool(route, spec)))) : [];
  const policies = PREVIEW_POLICY_BPS.map((minVisibleBps, index) => {
    if (!aggregateBaseline) return { minVisibleBps, plan: null, reason: 'A complete-order aggregate baseline quote is unavailable.' };
    const candidate = bestVisible[index];
    if (!candidate) return { minVisibleBps, plan: null, reason: requireAllDirectPools
      ? missingRequiredPools.length
        ? `Required direct TREE/SUI pool quotes are unavailable for ${missingRequiredPools.map(spec => spec.label).join(', ')}. All four pools must participate; no partial route was selected.`
        : 'No complete allocation through Cetus, Turbos, SuiDEX V2 and SuiDEX V3 meets the quoted-portion, participation and impact limits for this amount.'
      : 'No quoted allocation meets the visible-pool share and 0.01 SUI minimum.' };
    if (BigInt(candidate.amountOut) * 10_000n < BigInt(aggregateBaseline.amountOut) * BigInt(10_000 - maxLossBps))
      return { minVisibleBps, plan: null, reason: requireAllDirectPools
        ? 'Available four-pool allocations exceed the preview output-loss limit.'
        : 'Available visible routes exceed the preview output-loss limit.' };
    const outputLossBps = Number((BigInt(aggregateBaseline.amountOut) - BigInt(candidate.amountOut)) * 1_000_000n / BigInt(aggregateBaseline.amountOut)) / 100;
    return { minVisibleBps, plan: { ...candidate, minVisibleBps, outputLossBps } };
  });
  // Candidate selection uses the fixed automatic guard even when the legacy
  // comparison endpoint was asked to display another experimental loss limit.
  const eligibleSubsets = aggregateBaseline ? [...bestVisibleBySubset.values()]
    .filter(plan => BigInt(plan.amountOut) * 10_000n >= BigInt(aggregateBaseline.amountOut) * BigInt(10_000 - AUTOMATIC_TREE_POLICY.maxOutputLossBps))
    .map(plan => ({ ...plan, minVisibleBps: AUTOMATIC_TREE_POLICY.minVisibleBps,
      outputLossBps: Number((BigInt(aggregateBaseline.amountOut) - BigInt(plan.amountOut)) * 1_000_000n / BigInt(aggregateBaseline.amountOut)) / 100 })) : [];
  let gasCandidates = shortlistGasCandidates(eligibleSubsets);
  const warnings = [...new Set([...sets.values()].flatMap(set => set.warnings ?? []))];
  if (failedAmounts || collectionTimedOut) warnings.push('One or more portion quotes could not be obtained; selection uses only the completed exact quotes.');
  if (collectionTimedOut) warnings.push('The broad quote collection reached its time limit. Refresh to compare all sampled amounts.');
  if (now() >= expiryMs) {
    for (const policy of policies) { policy.plan = null; policy.reason = 'The quote expired during collection. Refresh before simulation.'; }
    gasCandidates = [];
    warnings.push('The quote collection exceeded its freshness window.');
  }
  const gasSearch: TreeGasSearch = { method: 'quoted-subset-shortlist', maxCandidates: TREE_GAS_MAX_CANDIDATES,
    eligibleSubsets: eligibleSubsets.length, candidateCount: gasCandidates.length, requiresWallet: true, globalOptimumClaimed: false };
  return {
    schemaVersion: 1, status: policies.some(policy => policy.plan) ? 'ok' : 'unavailable',
    tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn,
    decimalsIn: normalizeMoveType(request.tokenIn) === normalizeMoveType(SUI_TYPE) ? 9 : 6,
    decimalsOut: normalizeMoveType(request.tokenOut) === normalizeMoveType(TREE_TYPE) ? 6 : 9,
    slippageBps: request.slippageBps, generatedAt, expiresAt,
    baseline: aggregateBaseline, baselineKind: 'sampled-aggregate' as const, policies, gasCandidates, gasSearch,
    coverage: [...coverageById.values()], warnings,
    costPolicy: { previewOnly: true, productionDefaultsSelected: false, maxOutputLossBps: maxLossBps,
      minVisibleSui: PREVIEW_MIN_VISIBLE_SUI.toString(), gasIncludedInRanking: false },
    search: { method: 'exhaustive quoted grid', sampledInputBps: Array.from({ length: GRID_STEPS }, (_, index) => (index + 1) * TREE_SPLIT_GRID_STEP_BPS),
      maxParallelLegs: TREE_SPLIT_MAX_ROUTES, globalOptimumClaimed: false, gridStepBps: TREE_SPLIT_GRID_STEP_BPS,
      requestedAmountCount: amounts.length, quotedAmountCount: sets.size, complete: sets.size === amounts.length, candidateAllocations },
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
    if (!Array.isArray(plan.legs) || plan.legs.length < AUTOMATIC_TREE_POLICY.minParallelLegs || plan.legs.length > TREE_SPLIT_MAX_ROUTES
      || plan.type !== (plan.legs.length === 1 ? 'direct' : 'split')) return false;
    if (plan.id !== plan.legs.map(leg => `${leg.id}:${leg.amountIn}`).join('+')) return false;
    if (!plan.legs.every(leg => validateQuotedRoute(leg, { ...request, amountIn: leg.amountIn }))) return false;
    if (!haveDisjointPools(plan.legs) || !hasRequiredDirectTreePools(plan.legs)) return false;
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
  const policy = AUTOMATIC_TREE_POLICY;
  const comparison = await quoteTreeSplitPlansForPolicy({ ...request, maxOutputLossBps: policy.maxOutputLossBps }, provider, now, true);
  const selected = comparison.policies.find(policy => policy.minVisibleBps === AUTOMATIC_TREE_POLICY.minVisibleBps);
  const baselineAmountOut = comparison.baseline?.amountOut ?? null;
  let selectedPlan = selected?.plan ? structuredClone(selected.plan) : null;
  let reason = selectedPlan ? undefined : selected?.reason ?? 'No allocation satisfies the automatic participation policy.';
  const checkedAt = now();
  if (selectedPlan && (baselineAmountOut === null || !validateAutomaticSelection(selectedPlan, request,
    baselineAmountOut, comparison.generatedAt, comparison.expiresAt, checkedAt))) {
    selectedPlan = null;
    reason = 'The automatic quote expired or failed its policy consistency checks. Refresh before simulation.';
  }
  const gasCandidates = selectedPlan && baselineAmountOut !== null ? structuredClone(comparison.gasCandidates.filter(plan =>
    validateAutomaticSelection(plan, request, baselineAmountOut, comparison.generatedAt, comparison.expiresAt, checkedAt))) : [];
  return {
    schemaVersion: 2, mode: 'automatic', status: selectedPlan ? 'ok' : 'unavailable',
    tokenIn: comparison.tokenIn, tokenOut: comparison.tokenOut, amountIn: comparison.amountIn,
    decimalsIn: comparison.decimalsIn, decimalsOut: comparison.decimalsOut, slippageBps: comparison.slippageBps,
    generatedAt: comparison.generatedAt, expiresAt: comparison.expiresAt, selectedPlan, baselineAmountOut,
    gasCandidates, gasSearch: { ...comparison.gasSearch, candidateCount: gasCandidates.length },
    baselineKind: comparison.baselineKind,
    ...(reason ? { reason } : {}), policy: { ...policy, requiredPoolIds: [...policy.requiredPoolIds] },
    coverage: comparison.coverage, warnings: comparison.warnings, search: comparison.search,
  };
}

/** Only the two explicitly bounded trades can reach wallet review; this GET service never signs or submits. */
export function validateTreeWalletTestRequest(input: AutomaticTreeQuoteRequest): AutomaticTreeQuoteRequest {
  const allowed = new Set(['tokenIn', 'tokenOut', 'amountIn', 'slippageBps']);
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.has(key)))
    throw new Error('The wallet test accepts only its fixed trade request; overrides are not supported.');
  const request = validateSplitQuoteRequest(input);
  const fixedSell = request.tokenIn === TREE_TYPE && request.tokenOut === SUI_TYPE
    && request.amountIn === TREE_WALLET_TEST_EXECUTION.amountIn;
  const fixedBuy = request.tokenIn === SUI_TYPE && request.tokenOut === TREE_TYPE
    && request.amountIn === TREE_WALLET_TEST_BUY_EXECUTION.amountIn;
  if ((!fixedSell && !fixedBuy) || request.slippageBps !== 100)
    throw new Error('Wallet tests are exactly 1 SUI to TREE or 10,000 TREE to SUI with 1% slippage. Other trades remain available for quote and simulation.');
  return request;
}

function qualifiesWalletTestPlan(plan: SplitPlan, request: AutomaticTreeQuoteRequest): boolean {
  const cetusLegs = plan.legs.filter(leg => leg.type === 'direct'
    && leg.venue === 'cetus' && leg.pairId === CETUS_TREE_POOL);
  const cetusInput = sum(cetusLegs, 'amountIn');
  // The absolute minimum is denominated in SUI: input for buys, output for sells.
  const cetusSui = request.tokenIn === SUI_TYPE ? cetusInput : sum(cetusLegs, 'amountOut');
  return plan.legs.length >= AUTOMATIC_TREE_POLICY.minParallelLegs && plan.legs.length <= TREE_SPLIT_MAX_ROUTES
    && plan.type === 'split' && hasRequiredDirectTreePools(plan.legs)
    && cetusInput * 10_000n >= BigInt(request.amountIn) * 500n
    && cetusSui >= BigInt(AUTOMATIC_TREE_POLICY.minVisibleSui);
}

/** The normal wallet path preserves the existing quote bounds and fixed policy.
 * Amounts are canonical base-unit strings, never floating point or caller limits.
 * Actual executable amounts additionally depend on all four pools, impact,
 * visibility, output loss, fresh full-check simulation and the owner's funds.
 */
export function validateTreeWalletSwapRequest(input: AutomaticTreeQuoteRequest): AutomaticTreeQuoteRequest {
  const allowed = new Set(['tokenIn', 'tokenOut', 'amountIn', 'slippageBps']);
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.has(key)))
    throw new Error('Wallet swaps accept only the exact trade request; routing and execution overrides are not supported.');
  if (typeof input.amountIn !== 'string' || input.amountIn.length > 19 || !/^[1-9]\d*$/.test(input.amountIn))
    throw new Error('The swap amount must be a canonical positive integer in base units.');
  const request = validateSplitQuoteRequest(input);
  if (request.slippageBps !== 100)
    throw new Error('Wallet swaps use 1% slippage. Refresh the quote before reviewing the transaction.');
  return request;
}

export async function quoteTreeWalletSwapPlan(input: AutomaticTreeQuoteRequest, provider: QuoteProvider,
  now = Date.now): Promise<TreeWalletSwapQuote> {
  const request = validateTreeWalletSwapRequest(input);
  const quote = await quoteAutomaticTreePlan(request, provider, now);
  let selectedPlan = quote.selectedPlan;
  let reason = quote.reason;
  if (selectedPlan) {
    if (!qualifiesWalletTestPlan(selectedPlan, request)) {
      selectedPlan = null;
      reason = `The selected allocation does not meet the four-pool swap requirements, including at least 5% input and 0.01 SUI ${request.tokenIn === SUI_TYPE ? 'input' : 'output'} through direct Cetus TREE/SUI. Try a different amount or refresh the quote.`;
    } else if (Date.parse(quote.expiresAt) <= now()) {
      selectedPlan = null;
      reason = 'The wallet-swap quote expired. Refresh before preparing the transaction.';
    }
  }
  // Never unlock a weaker fallback when the displayed gross selection fails.
  // Each owner-specific gas candidate must meet the same execution constraints.
  const gasCandidates = selectedPlan ? quote.gasCandidates.filter(plan => qualifiesWalletTestPlan(plan, request)) : [];
  return { ...quote, schemaVersion: 4, mode: 'wallet-swap', status: selectedPlan ? 'ok' : 'unavailable', selectedPlan,
    gasCandidates, gasSearch: { ...quote.gasSearch, candidateCount: gasCandidates.length },
    ...(reason ? { reason } : {}), policy: { ...quote.policy, previewOnly: false },
    execution: { id: request.tokenIn === SUI_TYPE ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1', chain: 'sui:mainnet',
      tokenIn: request.tokenIn, tokenOut: request.tokenOut, amountIn: request.amountIn,
      requiredPoolIds: [...TREE_REQUIRED_DIRECT_POOLS], requiresWalletApproval: true } };
}

export async function quoteTreeWalletTestPlan(input: AutomaticTreeQuoteRequest, provider: QuoteProvider,
  now = Date.now): Promise<TreeWalletTestQuote> {
  const request = validateTreeWalletTestRequest(input);
  const quote = await quoteAutomaticTreePlan(request, provider, now);
  let selectedPlan = quote.selectedPlan;
  let reason = quote.reason;
  if (selectedPlan) {
    if (!qualifiesWalletTestPlan(selectedPlan, request)) {
      selectedPlan = null;
      reason = `The automatic selection does not provide four to six routes including all four required pools with at least 5% input and 0.01 SUI ${request.tokenIn === SUI_TYPE ? 'input' : 'output'} through direct Cetus TREE/SUI required for this test. Refresh for a new quote.`;
    } else if (Date.parse(quote.expiresAt) <= now()) {
      selectedPlan = null;
      reason = 'The wallet-test quote expired. Refresh before preparing the transaction.';
    }
  }
  // A gas comparison must not select a candidate that bypasses the same bounded
  // trade requirements, and an unavailable proposal exposes no usable candidates.
  const gasCandidates = selectedPlan ? quote.gasCandidates.filter(plan => qualifiesWalletTestPlan(plan, request)) : [];
  return { ...quote, schemaVersion: 3, mode: 'wallet-test', status: selectedPlan ? 'ok' : 'unavailable', selectedPlan,
    gasCandidates, gasSearch: { ...quote.gasSearch, candidateCount: gasCandidates.length },
    ...(reason ? { reason } : {}), policy: { ...quote.policy, previewOnly: false },
    execution: { ...(request.tokenIn === SUI_TYPE ? TREE_WALLET_TEST_BUY_EXECUTION : TREE_WALLET_TEST_EXECUTION) } };
}
