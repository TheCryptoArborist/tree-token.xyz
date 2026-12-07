// Synthetic availability fixtures exercise the browser gate, never a wallet.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SUI, TREE, REQUIRED_POOLS, QUOTE_CHECK_LIMITS, validateBrowserQuote,
  checkQuoteWithAvailabilityRefresh, assertFreshBrowserQuote, formattedQuoteOutput } from '../scripts/tree-swap-browser-quotes.mjs';
const NOW = Date.parse('2026-12-07T02:50:10.259Z');
const SPEC = Object.freeze({ mode: 'automatic', tokenIn: SUI, raw: '10000000000', value: '10' });
function fixture({ mode = 'automatic', unavailable = false, at = NOW } = {}) {
  const venues = ['suidex', 'v3', 'cetus', 'turbos'], shares = [5n, 85n, 5n, 5n], amount = BigInt(SPEC.raw), out = amount * 40n;
  const timestamps = { generatedAt: new Date(at).toISOString(), expiresAt: new Date(at + 30000).toISOString() };
  const legs = venues.map((venue, i) => ({ type: 'direct', venue, pairId: REQUIRED_POOLS[i], poolIds: [REQUIRED_POOLS[i]],
    amountIn: String(amount * shares[i] / 100n), amountOut: String(out * shares[i] / 100n), minAmountOut: String(out * shares[i] * 99n / 10000n) }));
  const plan = { ...timestamps, type: 'split', tokenIn: SUI, tokenOut: TREE, amountIn: SPEC.raw,
    amountOut: String(out), minAmountOut: String(out * 99n / 100n), legs, slippageBps: 100, minVisibleBps: 500 };
  const quote = { ...timestamps, schemaVersion: mode === 'wallet-swap' ? 4 : 2, mode, status: unavailable ? 'unavailable' : 'ok',
    tokenIn: SUI, tokenOut: TREE, amountIn: SPEC.raw, decimalsIn: 9, decimalsOut: 6, slippageBps: 100,
    policy: { id: 'tree-four-pool-visible-5-v1', minParallelLegs: 4, requiredPoolIds: [...REQUIRED_POOLS], minVisibleBps: 500,
      minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: mode !== 'wallet-swap' },
    coverage: venues.map((venue, i) => ({ venue, poolIds: [REQUIRED_POOLS[i]], status: unavailable && i < 2 ? 'unavailable' : 'available',
      ...(unavailable && i < 2 ? { reason: 'No matching direct quote was returned for this amount.' } : {}),
      availableForAmountIn: unavailable && i < 2 ? [] : [SPEC.raw] })),
    warnings: unavailable ? ['One or more allowlisted TREE venues were unavailable for this amount.'] : [],
    search: { method: 'exhaustive quoted grid', maxParallelLegs: 6, globalOptimumClaimed: false, sampledInputBps: [500, 1000, 10000] },
    gasCandidates: unavailable ? [] : [plan], gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8,
      requiresWallet: true, globalOptimumClaimed: false, candidateCount: unavailable ? 0 : 1 },
    selectedPlan: unavailable ? null : plan, baselineAmountOut: String(out),
    ...(unavailable ? { reason: 'Required direct TREE/SUI pool quotes are unavailable for SuiDEX V2, SuiDEX V3. All four pools must participate; no partial route was selected.' } : {}),
  };
  if (mode === 'wallet-swap') quote.execution = { id: 'tree-buy-sui-v1', chain: 'sui:mainnet', tokenIn: SUI, tokenOut: TREE,
    amountIn: SPEC.raw, requiredPoolIds: [...REQUIRED_POOLS], requiresWalletApproval: true };
  return quote;
}
function clock() {
  let time = NOW;
  const attempts = [], waits = [];
  return { attempts, waits, now: () => time, advance(ms) { time += ms; }, async wait(ms) { waits.push(ms); time += ms; } };
}

test('only the observed well-formed missing-core-quote response is availability-refresh eligible', () => {
  for (const mode of ['automatic', 'wallet-swap']) {
    const quote = fixture({ mode, unavailable: true });
    const outcome = validateBrowserQuote(quote, { ...SPEC, mode }, { requestedAt: NOW, now: NOW + 500 });
    assert.equal(outcome.retryable, true); assert.equal(outcome.status, 'unavailable');
    assert.deepEqual(outcome.unavailablePools.map(row => row.venue), ['suidex', 'v3']);
    assert.equal(quote.selectedPlan, null); assert.deepEqual(quote.gasCandidates, []);
  }
});

test('one valid availability response is recorded, cooled and followed by a fresh full four-pool quote', async () => {
  const c = clock(); let count = 0;
  const result = await checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async ({ attempt, timeoutMs }) => {
    count++; assert.equal(attempt, count); assert.ok(timeoutMs <= 65000);
    const requestedAt = c.now(); c.advance(500);
    return { requestedAt, httpStatus: 200, quote: fixture({ unavailable: count === 1, at: requestedAt }) };
  } });
  assert.equal(count, 2); assert.equal(result.attempt, 2); assert.deepEqual(c.waits, [30000]);
  assert.equal(c.attempts[0].status, 'unavailable'); assert.equal(c.attempts[0].refreshAfterMs, 30000);
  assert.match(c.attempts[0].reason, /SuiDEX V2, SuiDEX V3/);
  assert.equal(c.attempts[1].status, 'ok'); assert.equal(result.quote.selectedPlan.legs.length, 4);
  assert.equal(result.requestedAt, NOW + 30500); assert.equal(formattedQuoteOutput(result.quote), '400,000');
});

test('availability refresh stops after three attempts and preserves every failure reason', async () => {
  const c = clock(); let count = 0;
  await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async () => {
    count++; const requestedAt = c.now(); return { requestedAt, httpStatus: 200, quote: fixture({ unavailable: true, at: requestedAt }) };
  } }), /All 3 bounded quote attempts/);
  assert.equal(count, 3); assert.deepEqual(c.waits, [30000, 30000]);
  assert.equal(c.attempts.length, 3); assert.ok(c.attempts.every(attempt => attempt.reason && attempt.status === 'unavailable'));
  assert.equal(c.now() - NOW, 60000);
});

test('case and remaining run deadlines stop additional refreshes rather than extending the budget', async () => {
  for (const runDeadline of [NOW + 20000, NOW + QUOTE_CHECK_LIMITS.caseTimeoutMs]) {
    const c = clock(); let count = 0;
    await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', runDeadline, request: async () => {
      count++; if (runDeadline - NOW > 20000) c.advance(160000);
      const requestedAt = c.now(); return { requestedAt, httpStatus: 200, quote: fixture({ unavailable: true, at: requestedAt }) };
    } }), /no time for another availability refresh/);
    assert.equal(count, 1); assert.deepEqual(c.waits, []);
  }
});

test('HTTP authentication, throttling and server errors fail once without JSON parsing or retry', async () => {
  for (const status of [401, 403, 429, 500, 503]) {
    const c = clock(); let count = 0, parsed = 0;
    await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async () => {
      count++; return { requestedAt: c.now(), httpStatus: status, json: async () => { parsed++; throw new Error('Not JSON'); } };
    } }), /Quote HTTP/);
    assert.equal(count, 1); assert.equal(parsed, 0); assert.deepEqual(c.waits, []);
    assert.equal(c.attempts[0].httpStatus, status); assert.equal(c.attempts[0].retryable, false);
  }
});

test('JSON, transport and schema errors remain immediate failures and are reported', async () => {
  const callbacks = [
    async () => { throw new Error('Transport failed'); },
    async () => ({ requestedAt: NOW, httpStatus: 200, json: async () => { throw new SyntaxError('Invalid JSON'); } }),
    async () => ({ requestedAt: NOW, httpStatus: 200, quote: { error: 'Something failed' } }),
  ];
  for (const callback of callbacks) {
    const c = clock(); let count = 0;
    await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async () => { count++; return callback(); } }));
    assert.equal(count, 1); assert.deepEqual(c.waits, []); assert.equal(c.attempts[0].status, 'error');
    assert.equal(c.attempts[0].retryable, false); assert.ok(c.attempts[0].error);
  }
});

test('mismatched amounts, policy, permission, pools and malformed unavailable states cannot be retried', async () => {
  for (const mutate of [q => { q.amountIn = '1'; }, q => { q.mode = 'wallet-swap'; }, q => { q.schemaVersion = 4; },
    q => { q.policy.requiredPoolIds.pop(); }, q => { q.policy.minParallelLegs = 3; },
    q => { q.execution = {}; }, q => { q.selectedPlan = {}; }, q => { q.gasCandidates = [{}]; },
    q => { q.coverage.pop(); }, q => { q.coverage[0].status = 'error'; }, q => { q.search.globalOptimumClaimed = true; }]) {
    const c = clock(); let count = 0;
    await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async () => {
      count++; const quote = fixture({ unavailable: true }); mutate(quote); return { requestedAt: NOW, httpStatus: 200, quote };
    } }));
    assert.equal(count, 1); assert.deepEqual(c.waits, []); assert.equal(c.attempts[0].retryable, false);
  }
});

test('valid but non-availability route refusal fails without a refresh', async () => {
  const c = clock(); let count = 0;
  await assert.rejects(checkQuoteWithAvailabilityRefresh({ ...c, spec: SPEC, caseName: 'preview', request: async () => {
    count++; const quote = fixture({ unavailable: true }); quote.reason = 'Available four-pool allocations exceed the preview output-loss limit.';
    return { requestedAt: NOW, httpStatus: 200, quote };
  } }), /non-retryable reason/);
  assert.equal(count, 1); assert.deepEqual(c.waits, []); assert.equal(c.attempts[0].retryable, false);
});

test('successful quotes still require each direct pool and a newly requested unexpired quote', () => {
  const good = fixture(); validateBrowserQuote(good, SPEC, { requestedAt: NOW, now: NOW + 1000 });
  for (const mutate of [q => { q.selectedPlan.legs.pop(); }, q => { q.selectedPlan.legs[0].pairId = REQUIRED_POOLS[1]; },
    q => { q.selectedPlan.amountOut = '1'; }, q => { q.selectedPlan.expiresAt = new Date(NOW + 60000).toISOString(); }]) {
    const quote = fixture(); mutate(quote); assert.throws(() => validateBrowserQuote(quote, SPEC, { requestedAt: NOW, now: NOW + 1000 }));
  }
  assert.throws(() => assertFreshBrowserQuote(good, { requestedAt: NOW, now: NOW + 30000 }), /expired/);
  assert.throws(() => assertFreshBrowserQuote(good, { requestedAt: NOW + 6000, now: NOW + 7000 }), /earlier request/);
  assert.throws(() => assertFreshBrowserQuote({ ...good, expiresAt: new Date(NOW + 60000).toISOString() }, { requestedAt: NOW, now: NOW + 1000 }), /lifetime/);
});
