/** Bounded read-only quote checks for the actual candidate browser validator. */
import assert from 'node:assert/strict';

export const SUI = '0x2::sui::SUI';
export const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
export const REQUIRED_POOLS = Object.freeze([
  '0x35a1be1f01f9edf7f5221d226f357d194d43c28f2a65cb38640935518d9a5bfc',
  '0x39d5ba22e01e45bc4129ec28a0bef52e8fee8db5d07d337adf9540e3cb9074cf',
  '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355',
  '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee',
]);
export const QUOTE_CHECK_LIMITS = Object.freeze({ maxAttempts: 3, caseTimeoutMs: 180_000,
  responseTimeoutMs: 65_000, availabilityCooldownMs: 30_000, independentCaseSpacingMs: 30_000, runTimeoutMs: 900_000 });
const POLICY = Object.freeze({ id: 'tree-four-pool-visible-5-v1', minParallelLegs: 4, requiredPoolIds: REQUIRED_POOLS,
  minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false });
const venues = ['suidex', 'v3', 'cetus', 'turbos'];
const labels = ['SuiDEX V2', 'SuiDEX V3', 'Cetus', 'Turbos'];
const U64_MAX = (1n << 64n) - 1n;
function units(value, zero = false) {
  assert.equal(typeof value, 'string', 'Quote units must be decimal strings.');
  assert.match(value, /^\d+$/, 'Quote units must be decimal strings.');
  const amount = BigInt(value); assert.ok(amount <= U64_MAX && (zero || amount > 0n), 'Quote units are out of bounds.');
  return amount;
}
export function formattedQuoteOutput(quote) {
  const amount = units(quote.selectedPlan.amountOut), decimals = quote.decimalsOut, scale = 10n ** BigInt(decimals);
  const whole = (amount / scale).toLocaleString('en-US');
  const fraction = (amount % scale).toString().padStart(decimals, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}
export function assertFreshBrowserQuote(quote, { requestedAt, now }) {
  const generated = Date.parse(quote.generatedAt), expires = Date.parse(quote.expiresAt);
  assert.equal(typeof quote.generatedAt, 'string'); assert.equal(typeof quote.expiresAt, 'string');
  assert.ok(Number.isFinite(generated) && Number.isFinite(expires), 'Quote timestamps are invalid.');
  assert.ok(generated >= requestedAt - 5_000 && generated <= now + 5_000, 'Quote belongs to an earlier request or an invalid future time.');
  assert.ok(expires > generated && expires - generated <= 30_000, 'Quote lifetime changed.');
  assert.ok(expires > now, 'Quote expired before it could be observed.');
}
export function validateBrowserQuote(quote, spec, clock) {
  assert.ok(quote && typeof quote === 'object' && !Array.isArray(quote), 'Quote response must be an object.');
  const live = spec.mode === 'wallet-swap', buy = spec.tokenIn === SUI;
  assert.ok(live || spec.mode === 'automatic', 'Unsupported browser quote mode.');
  assert.ok(buy || spec.tokenIn === TREE, 'Unsupported browser quote input.');
  assert.equal(quote.schemaVersion, live ? 4 : 2); assert.equal(quote.mode, spec.mode);
  assert.ok(['ok', 'unavailable'].includes(quote.status), 'Quote status is invalid.');
  assert.equal(quote.tokenIn, spec.tokenIn); assert.equal(quote.tokenOut, buy ? TREE : SUI);
  assert.equal(quote.amountIn, spec.raw); units(quote.amountIn);
  assert.equal(quote.decimalsIn, buy ? 9 : 6); assert.equal(quote.decimalsOut, buy ? 6 : 9);
  assert.equal(quote.slippageBps, 100);
  assert.deepEqual(quote.policy, { ...POLICY, previewOnly: !live });
  if (live) assert.deepEqual(quote.execution, { id: buy ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1', chain: 'sui:mainnet',
    tokenIn: spec.tokenIn, tokenOut: buy ? TREE : SUI, amountIn: spec.raw,
    requiredPoolIds: REQUIRED_POOLS, requiresWalletApproval: true });
  else assert.equal(quote.execution, undefined, 'The preview must not acquire execution permission.');
  assertFreshBrowserQuote(quote, clock);
  assert.ok(Array.isArray(quote.warnings) && quote.warnings.length <= 20 && quote.warnings.every(item => typeof item === 'string'));
  assert.ok(Array.isArray(quote.coverage) && quote.coverage.length >= 4 && quote.coverage.length <= 12);
  for (const row of quote.coverage) {
    assert.ok(row && ['available', 'unavailable'].includes(row.status));
    assert.ok(Array.isArray(row.poolIds) && row.poolIds.length > 0 && row.poolIds.every(id => /^0x[0-9a-f]{64}$/i.test(id)));
    assert.ok(Array.isArray(row.availableForAmountIn) && row.availableForAmountIn.every(value => { units(value); return true; }));
    if (row.status === 'unavailable') assert.ok(typeof row.reason === 'string' && row.reason.trim());
  }
  const coreCoverage = REQUIRED_POOLS.map((pool, index) => {
    const matches = quote.coverage.filter(row => row.venue === venues[index] && row.poolIds.length === 1 && row.poolIds[0] === pool);
    assert.equal(matches.length, 1, `Missing or duplicated ${venues[index]} coverage.`);
    return matches[0];
  });
  assert.ok(quote.search && typeof quote.search.method === 'string' && quote.search.method.trim());
  assert.equal(quote.search.maxParallelLegs, 6); assert.equal(quote.search.globalOptimumClaimed, false);
  assert.ok(Array.isArray(quote.search.sampledInputBps) && quote.search.sampledInputBps.length > 0 && quote.search.sampledInputBps.length <= 20);
  assert.ok(quote.search.sampledInputBps.every((value, index, values) => Number.isInteger(value) && value >= 500 && value <= 10000
    && value % 500 === 0 && (index === 0 || value > values[index - 1])));
  assert.ok(Array.isArray(quote.gasCandidates) && quote.gasCandidates.length <= 8);
  assert.ok(quote.gasSearch && quote.gasSearch.method === 'quoted-subset-shortlist');
  assert.equal(quote.gasSearch.maxCandidates, 8); assert.equal(quote.gasSearch.requiresWallet, true);
  assert.equal(quote.gasSearch.globalOptimumClaimed, false); assert.equal(quote.gasSearch.candidateCount, quote.gasCandidates.length);
  if (quote.baselineAmountOut !== null) units(quote.baselineAmountOut);
  if (quote.status === 'unavailable') {
    assert.equal(quote.selectedPlan, null, 'Unavailable quotes cannot select a partial route.');
    assert.equal(quote.gasCandidates.length, 0, 'Unavailable quotes cannot offer executable candidates.');
    assert.ok(typeof quote.reason === 'string' && quote.reason.trim());
    const missing = coreCoverage.flatMap((row, index) => row.status === 'unavailable' ? [labels[index]] : []);
    const retryable = missing.length > 0 && quote.reason === `Required direct TREE/SUI pool quotes are unavailable for ${missing.join(', ')}. All four pools must participate; no partial route was selected.`
      && coreCoverage.filter(row => row.status === 'unavailable').every(row => row.availableForAmountIn.length === 0);
    return { status: 'unavailable', retryable, reason: quote.reason,
      unavailablePools: coreCoverage.filter(row => row.status === 'unavailable').map(row => ({ venue: row.venue, poolId: row.poolIds[0], reason: row.reason })) };
  }
  const plan = quote.selectedPlan;
  assert.ok(plan && Array.isArray(plan.legs) && plan.legs.length >= 4 && plan.legs.length <= 6);
  assert.equal(plan.type, 'split'); assert.equal(plan.tokenIn, spec.tokenIn); assert.equal(plan.tokenOut, quote.tokenOut);
  assert.equal(plan.amountIn, spec.raw); assert.equal(plan.slippageBps, 100); assert.equal(plan.minVisibleBps, 500);
  assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
  assert.ok(quote.gasCandidates.length > 0);
  let input = 0n, output = 0n, minimum = 0n;
  for (const leg of plan.legs) { input += units(leg.amountIn); output += units(leg.amountOut); minimum += units(leg.minAmountOut); }
  assert.equal(input, units(spec.raw)); assert.equal(output, units(plan.amountOut)); assert.equal(minimum, units(plan.minAmountOut));
  for (let index = 0; index < REQUIRED_POOLS.length; index++) {
    const legs = plan.legs.filter(leg => leg.type === 'direct' && leg.venue === venues[index] && leg.pairId === REQUIRED_POOLS[index]);
    assert.equal(legs.length, 1, `Missing or duplicated ${venues[index]} direct leg.`);
    assert.ok(units(legs[0].amountIn) * 10000n >= input * 500n, 'Core pool participation was reduced.');
  }
  return { status: 'ok', retryable: false };
}

export async function checkQuoteWithAvailabilityRefresh({ spec, caseName, request, attempts, now = Date.now,
  wait = ms => new Promise(resolve => setTimeout(resolve, ms)), runDeadline = Infinity }) {
  const started = now(), deadline = Math.min(started + QUOTE_CHECK_LIMITS.caseTimeoutMs, runDeadline);
  for (let attempt = 1; attempt <= QUOTE_CHECK_LIMITS.maxAttempts; attempt++) {
    assert.ok(now() < deadline, 'The bounded browser quote check exceeded its time budget.');
    const entry = { caseName, attempt, mode: spec.mode, tokenIn: spec.tokenIn, amountIn: spec.raw,
      startedAt: new Date(now()).toISOString() };
    attempts.push(entry);
    let quote, outcome;
    try {
      const timeoutMs = Math.min(QUOTE_CHECK_LIMITS.responseTimeoutMs, deadline - now());
      let timer;
      const result = await Promise.race([(async () => {
        const response = await request({ attempt, timeoutMs });
        entry.httpStatus = response.httpStatus; entry.requestedAt = new Date(response.requestedAt).toISOString();
        entry.respondedAt = new Date(now()).toISOString();
        assert.equal(response.httpStatus, 200, `Quote HTTP ${response.httpStatus}; only valid availability responses can be refreshed.`);
        return { ...response, quote: typeof response.json === 'function' ? await response.json() : response.quote };
      })(), new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('The browser quote response exceeded its bounded timeout.')), timeoutMs); })])
        .finally(() => clearTimeout(timer));
      quote = result.quote;
      assert.ok(now() < deadline, 'The bounded browser quote check exceeded its time budget.');
      outcome = validateBrowserQuote(quote, spec, { requestedAt: result.requestedAt, now: now() });
      Object.assign(entry, { status: outcome.status, generatedAt: quote.generatedAt, expiresAt: quote.expiresAt,
        reason: outcome.reason || null, unavailablePools: outcome.unavailablePools || [], retryable: outcome.retryable });
      if (outcome.status === 'ok') return { quote, requestedAt: result.requestedAt, attempt, caseStartedAt: started, deadline };
    } catch (error) {
      entry.status = 'error'; entry.error = error.message; entry.retryable = false;
      throw error;
    }
    if (!outcome.retryable) throw new Error(`The quote is unavailable for a non-retryable reason: ${outcome.reason}`);
    if (attempt === QUOTE_CHECK_LIMITS.maxAttempts) throw new Error(`All ${attempt} bounded quote attempts were unavailable: ${outcome.reason}`);
    const delay = QUOTE_CHECK_LIMITS.availabilityCooldownMs;
    assert.ok(now() + delay < deadline, 'The bounded browser quote check has no time for another availability refresh.');
    entry.refreshAfterMs = delay;
    await wait(delay);
  }
  throw new Error('The bounded quote attempt limit was reached.');
}
