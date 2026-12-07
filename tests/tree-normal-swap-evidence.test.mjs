import test from 'node:test';
import assert from 'node:assert/strict';
import { ACCEPTANCE_REQUESTS, EVIDENCE_SOURCE_PATHS, FIXTURE_OWNER, HISTORICAL_BUY_DIGEST,
  FOUR_POOL_POLICY, REQUIRED_POOL_SPECS, SUI, TREE, expectedExecution,
  validateNormalSwapResponse, validateNormalSwapSample, validateNormalSwapEvidence } from '../scripts/tree-normal-swap-evidence.mjs';

// These deliberately synthetic fixtures exercise evidence rejection. They are
// never delivered as mainnet evidence or fed into the acceptance CLI.
const NOW = Date.parse('2026-12-07T01:00:00Z'), SOURCE = 'a'.repeat(40), HASH = 'b'.repeat(64);
function normalQuote(spec) {
  const buy = spec.tokenIn === SUI, amount = BigInt(spec.amountIn), part = (amount + 19n) / 20n;
  const generatedAt = new Date(NOW - 1000).toISOString(), expiresAt = new Date(NOW + 29000).toISOString();
  const legs = REQUIRED_POOL_SPECS.map((pool, i) => {
    const input = i === 0 ? amount - part * 3n : part;
    const output = buy ? input * 37n : input * 268n / 10000n;
    return { id: 'fixture-' + i, type: 'direct', venue: pool.venue, executionKind: pool.executionKind,
      pairId: pool.poolId, poolIds: [pool.poolId], tokenIn: spec.tokenIn, tokenOut: spec.tokenOut,
      amountIn: String(input), amountOut: String(output), minAmountOut: String(output * 99n / 100n),
      aToB: !buy, coinAType: TREE, coinBType: SUI };
  });
  const amountOut = String(legs.reduce((sum, leg) => sum + BigInt(leg.amountOut), 0n));
  const plan = { id: 'fixture-plan', type: 'split', tokenIn: spec.tokenIn, tokenOut: spec.tokenOut, amountIn: spec.amountIn,
    amountOut, minAmountOut: String(legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n)), legs,
    slippageBps: 100, minVisibleBps: 500, gasEstimate: null, outputLossBps: 0,
    visibleAmountIn: String(part * 2n), generatedAt, expiresAt };
  return { schemaVersion: 4, mode: 'wallet-swap', status: 'ok', tokenIn: spec.tokenIn, tokenOut: spec.tokenOut,
    amountIn: spec.amountIn, decimalsIn: buy ? 9 : 6, decimalsOut: buy ? 6 : 9, slippageBps: 100,
    generatedAt, expiresAt, policy: { ...FOUR_POOL_POLICY, previewOnly: false }, execution: expectedExecution(spec),
    selectedPlan: plan, gasCandidates: [plan], baselineAmountOut: amountOut, baselineKind: 'sampled-aggregate', warnings: [], coverage: [],
    gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8, eligibleSubsets: 1, candidateCount: 1,
      requiresWallet: true, globalOptimumClaimed: false },
    search: { method: 'bounded-grid', sampledInputBps: [500, 10000], maxParallelLegs: 6, globalOptimumClaimed: false, complete: true } };
}
function sample(spec = ACCEPTANCE_REQUESTS[1]) {
  const quote = normalQuote(spec), plan = quote.selectedPlan, buy = spec.tokenIn === SUI;
  const gasCost = '1000000', gasBudget = '100000000';
  const candidate = { planId: plan.id, status: 'measured', routeCount: 4, quotedAmountOut: plan.amountOut,
    simulatedAmountOut: plan.amountOut, gasCost, totalSuiCost: buy ? String(BigInt(spec.amountIn) + BigInt(gasCost)) : null,
    netSuiOutput: buy ? null : String(BigInt(plan.amountOut) - BigInt(gasCost)) };
  return { id: spec.id, required: spec.required, status: 'passed', signed: false, submitted: false,
    request: { tokenIn: spec.tokenIn, tokenOut: spec.tokenOut, amountIn: spec.amountIn, slippageBps: 100 },
    funding: { owner: FIXTURE_OWNER, checkedAt: new Date(NOW - 2000).toISOString(), suiCoinBalance: '1000000000000000000', treeCoinBalance: '1000000000000000' },
    sourceQuote: structuredClone(quote), quote, measuredAt: new Date(NOW).toISOString(), completedAt: new Date(NOW).toISOString(),
    remainingQuoteMs: 29000, checkedSimulationCount: 2,
    gasComparison: { candidates: [candidate], warnings: [], summary: { method: 'checked-owner-shortlist',
      objective: buy ? 'tree-per-total-sui' : 'net-sui-output', complete: true, failedCount: 0, globalOptimumClaimed: false,
      candidateCount: 1, measuredCount: 1, originalPlanId: plan.id, selectedPlanId: plan.id, expiresAt: quote.expiresAt,
      changed: false, gasCost, totalSuiCost: candidate.totalSuiCost, netSuiOutput: candidate.netSuiOutput,
      comparedAt: new Date(NOW - 100).toISOString() } },
    handoff: { exactWinningBytes: true, handleConsumedOnce: true, sourceQuoteExpiryPreserved: true,
      comparisonBytesSHA256: HASH, reviewBytesSHA256: HASH },
    bytes: { sha256: HASH, length: 1000, fullByteRoundTripEqual: true, reviewedDigest: 'fixture-digest', signed: false, submitted: false },
    review: { digest: 'fixture-digest', owner: FIXTURE_OWNER, chain: 'sui:mainnet', amountIn: spec.amountIn,
      expectedAmountOut: plan.amountOut, minAmountOut: plan.minAmountOut, gasEstimate: gasCost, gasBudget, expiresAt: quote.expiresAt,
      plan, policy: quote.policy, execution: quote.execution },
    simulation: { success: true, checksEnabled: true, observedAt: new Date(NOW).toISOString(), simulatedSender: FIXTURE_OWNER, simulatedGasOwner: FIXTURE_OWNER,
      amountIn: spec.amountIn, amountOut: plan.amountOut, minAmountOut: plan.minAmountOut, gasCost, gasBudget,
      requiredSuiFundingMist: String((buy ? BigInt(spec.amountIn) : 0n) + BigInt(gasBudget)),
      poolVerification: { schemaVersion: 1, complete: true, pools: [plan.legs[2], plan.legs[0], plan.legs[1], plan.legs[3]].map(leg => ({ poolId: leg.pairId, venue: leg.venue,
        eventCount: 1, amountIn: leg.amountIn, amountOut: leg.amountOut })) } }, persistedAttempt: false };
}
const binding = { sourceCommit: SOURCE, sourceFiles: Object.fromEntries(EVIDENCE_SOURCE_PATHS.map(p => [p, HASH])) };
function report() {
  return { schemaVersion: 1, classification: 'READ_ONLY_NORMAL_SWAP_ACCEPTANCE', success: true, network: 'mainnet', owner: FIXTURE_OWNER,
    sdk: { package: '@mysten/sui', version: '2.23.1' }, walletConnected: false, signed: false, submitted: false,
    forbiddenCalls: { sign: 0, execute: 0, locks: 0 }, ...structuredClone(binding), collectedAt: new Date(NOW - 10000).toISOString(),
    completedAt: new Date(NOW).toISOString(), samples: ACCEPTANCE_REQUESTS.map(sample),
    finalizedBuy: { digest: HISTORICAL_BUY_DIGEST, success: true, poolCount: 4, sameDigest: true,
      samePlan: true, sameTransactionBytes: true, walletConnected: false } };
}

test('normal execution descriptors retain exact direction, amount, required pools and established raw bounds', () => {
  for (const [tokenIn, tokenOut, cap, id] of [[SUI, TREE, '1000000000000000000', 'tree-buy-sui-v1'],
    [TREE, SUI, '1000000000000000', 'tree-sell-tree-v1']]) {
    for (const amountIn of ['1', cap]) assert.equal(expectedExecution({ tokenIn, tokenOut, amountIn }).id, id);
    for (const amountIn of ['0', '-1', '01', '1e9', '1.0', String(BigInt(cap) + 1n)])
      assert.throws(() => expectedExecution({ tokenIn, tokenOut, amountIn }));
  }
  assert.throws(() => expectedExecution({ tokenIn: SUI, tokenOut: SUI, amountIn: '1' }));
});

test('normal quote evidence rejects a substituted amount, schema, missing pool or executable unavailable plan', () => {
  const spec = ACCEPTANCE_REQUESTS[1]; validateNormalSwapResponse(normalQuote(spec), spec, NOW);
  for (const mutate of [q => q.schemaVersion = 3, q => q.mode = 'wallet-test', q => q.execution.amountIn = '1000000000',
    q => q.execution.requiresWalletApproval = false, q => q.execution.requiredPoolIds.pop(),
    q => q.selectedPlan.legs.pop(), q => q.policy.previewOnly = true, q => q.status = 'unavailable']) {
    const q = normalQuote(spec); mutate(q); assert.throws(() => validateNormalSwapResponse(q, spec, NOW));
  }
});

test('complete amount matrix requires checked preparation in both directions and exact-source legacy receipt reconciliation', () => {
  const result = validateNormalSwapEvidence(report(), binding, { now: NOW, fresh: true });
  assert.equal(result.samples.length, 7); assert(result.samples.every(s => s.status === 'passed' && s.poolCount === 4));
  for (const mutate of [r => r.samples.pop(), r => r.samples.reverse(), r => r.finalizedBuy.poolCount = 1,
    r => r.forbiddenCalls.sign++, r => r.forbiddenCalls.execute++, r => r.forbiddenCalls.locks++,
    r => r.walletConnected = true, r => r.sourceFiles['dapp/tree-swap-test.js'] = 'c'.repeat(64),
    r => delete r.sourceFiles['dapp/tree-split-transaction.js'], r => r.sourceCommit = 'c'.repeat(40)]) {
    const r = report(); mutate(r); assert.throws(() => validateNormalSwapEvidence(r, binding, { now: NOW, fresh: true }));
  }
  assert.throws(() => validateNormalSwapEvidence(report(), binding, { now: NOW + 16 * 60 * 1000, fresh: true }), /Fresh/);
});

test('unsigned acceptance rejects stale quotes, altered measured bytes, disabled checks and owner/gas/output changes', () => {
  const spec = ACCEPTANCE_REQUESTS[1]; validateNormalSwapSample(sample(spec), spec);
  for (const mutate of [s => s.handoff.exactWinningBytes = false, s => s.handoff.comparisonBytesSHA256 = 'c'.repeat(64),
    s => s.handoff.handleConsumedOnce = false, s => s.handoff.sourceQuoteExpiryPreserved = false,
    s => s.remainingQuoteMs = 0, s => s.simulation.checksEnabled = false, s => s.simulation.simulatedGasOwner = 'other',
    s => s.simulation.amountOut = '1', s => s.review.execution.amountIn = '1000000000',
    s => s.gasComparison.summary.complete = false, s => s.checkedSimulationCount = 1,
    s => s.persistedAttempt = true, s => s.bytes.signed = true, s => s.submitted = true,
    s => s.funding.suiCoinBalance = '1']) {
    const s = sample(spec); mutate(s); assert.throws(() => validateNormalSwapSample(s, spec));
  }
});

test('proof must contain unique matching activity for every direct pool in each direction', () => {
  for (const spec of [ACCEPTANCE_REQUESTS[1], ACCEPTANCE_REQUESTS[4]]) {
    for (const mutate of [s => s.simulation.poolVerification.pools.pop(),
      s => s.simulation.poolVerification.pools[0] = s.simulation.poolVerification.pools[1],
      s => s.simulation.poolVerification.pools[0].amountIn = '1', s => s.simulation.poolVerification.pools[0].amountOut = '0',
      s => s.simulation.poolVerification.pools[0].eventCount = 2,
      s => s.simulation.poolVerification.pools[0].amountOut = String(BigInt(s.simulation.amountOut) + 1n),
      s => s.simulation.poolVerification.schemaVersion = 2,
      s => s.simulation.poolVerification.pools.reverse()]) {
      const s = sample(spec); mutate(s); assert.throws(() => validateNormalSwapSample(s, spec));
    }
  }
});

test('a fresh report envelope cannot make old sample measurements or old funding observations fresh', () => {
  const moved = report(), later = NOW + 30 * 24 * 60 * 60 * 1000;
  moved.collectedAt = new Date(later - 10000).toISOString(); moved.completedAt = new Date(later).toISOString();
  assert.throws(() => validateNormalSwapEvidence(moved, binding, { now: later, fresh: true }), /outside this acceptance collection/);
  for (const mutate of [r => r.samples[0].funding.checkedAt = new Date(NOW - 20000).toISOString(),
    r => r.samples[0].simulation.observedAt = new Date(NOW - 3000).toISOString(),
    r => r.samples[0].completedAt = new Date(NOW + 1).toISOString()]) {
    const r = report(); mutate(r); assert.throws(() => validateNormalSwapEvidence(r, binding, { now: NOW, fresh: true }));
  }
});

test('an unfunded optional larger amount is explicitly excluded and can never substitute for a required acceptance', () => {
  const spec = ACCEPTANCE_REQUESTS[3], value = sample(spec);
  Object.assign(value, { status: 'insufficient-funding', requiredInput: spec.amountIn, reason: 'Insufficient actual coin balance.' });
  value.funding.suiCoinBalance = '1000000000';
  assert.equal(validateNormalSwapSample(value, spec).status, 'insufficient-funding');
  value.funding.suiCoinBalance = spec.amountIn;
  assert.throws(() => validateNormalSwapSample(value, spec), /actual insufficient/);
  const required = sample(ACCEPTANCE_REQUESTS[0]); required.status = 'insufficient-funding';
  assert.throws(() => validateNormalSwapSample(required, ACCEPTANCE_REQUESTS[0]), /required acceptance/);
});
