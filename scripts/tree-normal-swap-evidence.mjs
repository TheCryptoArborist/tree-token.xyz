// Independent normal-swap release evidence. Historical fixed-test gates stay immutable.
import assert from 'node:assert/strict';
import { canonical } from './release-preserved-production.mjs';
import { validateTreeReceiptPoolVerification } from '../dapp/tree-swap-receipt.js';
import { FOUR_POOL_POLICY, REQUIRED_POOL_SPECS, validateAutomaticQuote, validateGasCandidates,
  validateFourPoolAllocation } from './release-tree-four-pool-preview.mjs';
import { validateAutomaticResponse, validateWalletTestResponse,
  collectAvailableQuote, QUOTE_SWEEP_PACING, createQuoteSweepPacer } from './tree-bounded-buy-preview-evidence.mjs';

export { FOUR_POOL_POLICY, REQUIRED_POOL_SPECS, validateAutomaticQuote, validateAutomaticResponse,
  validateFourPoolAllocation, validateWalletTestResponse, collectAvailableQuote, QUOTE_SWEEP_PACING, createQuoteSweepPacer };
export const SUI = '0x2::sui::SUI';
export const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
export const FIXTURE_OWNER = '0x956624f2fbbdf16bb5e334b550efd975ff7677e34bbd4e18cb6f485756af6c08';
export const HISTORICAL_BUY_DIGEST = 'MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM';
export const EVIDENCE_SOURCE_PATHS = [
  'scripts/validate-tree-normal-swap.mjs', 'scripts/tree-normal-swap-evidence.mjs',
  'dapp/tree-swap-test.js', 'dapp/tree-gas-routing.js', 'dapp/tree-split-transaction.js', 'dapp/tree-swap-receipt.js',
  'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts', 'netlify/lib/tree-split-types.ts',
  'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
  'netlify/lib/tree-swap-route.ts', 'netlify/lib/cetus-tree-constants.ts',
  'docs/tree-buy-wallet-test-validation-ci-20261206.json',
  'package.json', 'package-lock.json',
];
export const ACCEPTANCE_REQUESTS = Object.freeze([
  { id: 'buy-0.2', tokenIn: SUI, tokenOut: TREE, amountIn: '200000000', required: true },
  { id: 'buy-fractional', tokenIn: SUI, tokenOut: TREE, amountIn: '1234567891', required: true },
  { id: 'buy-10', tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000', required: true },
  { id: 'buy-100', tokenIn: SUI, tokenOut: TREE, amountIn: '100000000000', required: false },
  { id: 'sell-10000', tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000', required: true },
  { id: 'sell-fractional', tokenIn: TREE, tokenOut: SUI, amountIn: '12345678901', required: true },
  { id: 'sell-1000000', tokenIn: TREE, tokenOut: SUI, amountIn: '1000000000000', required: false },
]);
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' differs.');
const integer = value => typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value);
const signedInteger = value => typeof value === 'string' && /^-?(0|[1-9]\d*)$/.test(value);
const sourceRequest = spec => ({ tokenIn: spec.tokenIn, tokenOut: spec.tokenOut, amountIn: spec.amountIn });

export function expectedExecution(request) {
  const buy = request.tokenIn === SUI;
  assert(buy ? request.tokenOut === TREE : request.tokenIn === TREE && request.tokenOut === SUI, 'Unsupported swap direction.');
  assert(typeof request.amountIn === 'string' && /^[1-9]\d*$/.test(request.amountIn), 'Canonical positive raw input required.');
  assert(BigInt(request.amountIn) <= (buy ? 1000000000000000000n : 1000000000000000n), 'Input exceeds the established quote bounds.');
  return { id: buy ? 'tree-buy-sui-v1' : 'tree-sell-tree-v1', chain: 'sui:mainnet', ...sourceRequest(request),
    requiredPoolIds: REQUIRED_POOL_SPECS.map(spec => spec.poolId), requiresWalletApproval: true };
}

export function validateNormalSwapResponse(quote, request, now = Date.now()) {
  assert.equal(quote.schemaVersion, 4); assert.equal(quote.mode, 'wallet-swap');
  same(quote.execution, expectedExecution(request), 'Normal swap execution descriptor');
  same(quote.policy, { ...FOUR_POOL_POLICY, previewOnly: false }, 'Normal swap policy');
  const automatic = { ...quote, schemaVersion: 2, mode: 'automatic', policy: { ...quote.policy, previewOnly: true } };
  delete automatic.execution;
  let result;
  if (quote.status === 'unavailable') {
    for (const [key, value] of Object.entries(sourceRequest(request))) assert.equal(quote[key], value);
    assert.equal(quote.selectedPlan, null); assert.equal(quote.slippageBps, 100);
    assert.equal(quote.decimalsIn, request.tokenIn === SUI ? 9 : 6); assert.equal(quote.decimalsOut, request.tokenIn === SUI ? 6 : 9);
    assert(typeof quote.reason === 'string' && quote.reason.length > 0);
    const generated = Date.parse(quote.generatedAt), expires = Date.parse(quote.expiresAt);
    assert(Number.isFinite(generated) && generated <= now + 1000 && expires > now && expires <= generated + 30000);
    assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
    const candidates = validateGasCandidates(automatic, sourceRequest(request), true);
    assert.equal(candidates.gasCandidateCount, 0);
    result = { status: 'unavailable', reason: quote.reason, ...candidates,
      generatedAt: quote.generatedAt, expiresAt: quote.expiresAt };
  } else result = validateAutomaticResponse(automatic, sourceRequest(request), now);
  if (quote.status === 'ok') {
    for (const plan of [quote.selectedPlan, ...quote.gasCandidates]) {
      const allocation = validateFourPoolAllocation(plan, sourceRequest(request));
      assert(allocation.cetusInput * 10000n >= BigInt(request.amountIn) * 500n, 'Each candidate requires >=5% direct Cetus input.');
      assert((request.tokenIn === SUI ? allocation.cetusInput : allocation.cetusOutput) >= 10000000n,
        'Each candidate requires >=0.01 SUI on direct Cetus.');
    }
  }
  return { ...result, executionId: quote.execution.id, executableSelection: quote.status === 'ok' };
}

export function validateNormalSwapSample(sample, spec) {
  same(sample.request, { ...sourceRequest(spec), slippageBps: 100 }, 'Acceptance request');
  assert.equal(sample.id, spec.id); assert.equal(sample.required, spec.required);
  assert(['passed', 'insufficient-funding', 'unavailable'].includes(sample.status), 'Unknown acceptance outcome.');
  const funding = sample.funding;
  assert(funding && integer(funding.suiCoinBalance) && integer(funding.treeCoinBalance), 'Actual coin balance evidence required.');
  assert.equal(funding.owner, FIXTURE_OWNER);
  assert(Number.isFinite(Date.parse(funding.checkedAt)), 'Funding observation timestamp required.');
  if (sample.status !== 'passed') {
    assert.equal(spec.required, false, 'A required acceptance amount did not pass.');
    assert(typeof sample.reason === 'string' && sample.reason.length > 0);
    assert.equal(sample.signed, false); assert.equal(sample.submitted, false);
    if (sample.status === 'insufficient-funding') {
      assert(integer(sample.requiredInput));
      assert.equal(sample.requiredInput, spec.amountIn);
      const inputBalance = spec.tokenIn === SUI ? funding.suiCoinBalance : funding.treeCoinBalance;
      assert(BigInt(inputBalance) < BigInt(spec.amountIn), 'Funding skip must be supported by actual insufficient input coins.');
    } else {
      assert.equal(sample.quote?.status, 'unavailable');
      validateNormalSwapResponse(sample.quote, spec, Date.parse(sample.observedAt));
    }
    return { id: spec.id, status: sample.status, reason: sample.reason, signed: false, submitted: false };
  }
  const measuredAt = Date.parse(sample.measuredAt), completedAt = Date.parse(sample.completedAt);
  assert(Number.isFinite(measuredAt) && Number.isFinite(completedAt) && completedAt >= measuredAt);
  const quote = sample.quote, checked = validateNormalSwapResponse(quote, spec, measuredAt);
  assert.equal(quote.status, 'ok'); assert.equal(quote.search.complete, true);
  assert.equal(sample.sourceQuote.schemaVersion, 4); validateNormalSwapResponse(sample.sourceQuote, spec, measuredAt);
  same({ ...sample.sourceQuote, selectedPlan: quote.selectedPlan }, quote, 'The winning quote must preserve source metadata and expiry');
  assert.equal(sample.remainingQuoteMs, Date.parse(quote.expiresAt) - completedAt);
  assert(sample.remainingQuoteMs > 0, 'Acceptance exceeded the original quote expiry.');
  const { summary, candidates, warnings } = sample.gasComparison;
  assert.equal(summary.method, 'checked-owner-shortlist');
  assert.equal(summary.objective, spec.tokenIn === SUI ? 'tree-per-total-sui' : 'net-sui-output');
  assert.equal(summary.complete, true); assert.equal(summary.failedCount, 0); assert.equal(summary.globalOptimumClaimed, false);
  assert(Array.isArray(candidates) && candidates.length >= 1 && candidates.length <= 8);
  assert.equal(summary.candidateCount, candidates.length); assert.equal(summary.measuredCount, candidates.length);
  assert.equal(candidates.length, quote.gasCandidates.length); assert.equal(sample.checkedSimulationCount, candidates.length + 1);
  same(warnings, [], 'Fully measured candidate warnings');
  const available = new Map(quote.gasCandidates.map(plan => [plan.id, plan])), measured = new Map();
  for (const candidate of candidates) {
    assert.equal(candidate.status, 'measured'); assert(!measured.has(candidate.planId) && available.has(candidate.planId));
    const plan = available.get(candidate.planId);
    assert.equal(candidate.routeCount, plan.legs.length); assert.equal(candidate.quotedAmountOut, plan.amountOut);
    assert(integer(candidate.simulatedAmountOut) && BigInt(candidate.simulatedAmountOut) >= BigInt(plan.minAmountOut));
    assert(signedInteger(candidate.gasCost));
    if (spec.tokenIn === SUI) {
      assert.equal(candidate.totalSuiCost, (BigInt(spec.amountIn) + BigInt(candidate.gasCost)).toString());
      assert(BigInt(candidate.totalSuiCost) > 0n); assert.equal(candidate.netSuiOutput, null);
    } else {
      assert.equal(candidate.netSuiOutput, (BigInt(candidate.simulatedAmountOut) - BigInt(candidate.gasCost)).toString());
      assert.equal(candidate.totalSuiCost, null);
    }
    measured.set(candidate.planId, candidate);
  }
  assert.equal(summary.originalPlanId, sample.sourceQuote.selectedPlan.id);
  assert.equal(summary.selectedPlanId, quote.selectedPlan.id); assert.equal(summary.expiresAt, quote.expiresAt);
  assert.equal(summary.changed, summary.originalPlanId !== summary.selectedPlanId);
  const winner = measured.get(summary.selectedPlanId); assert(winner);
  assert.equal(summary.gasCost, winner.gasCost); assert.equal(summary.netSuiOutput, winner.netSuiOutput);
  assert.equal(summary.totalSuiCost, winner.totalSuiCost);
  const comparedAt = Date.parse(summary.comparedAt);
  assert(Number.isFinite(comparedAt) && comparedAt >= Date.parse(quote.generatedAt) && comparedAt <= measuredAt);
  for (const candidate of candidates) {
    if (spec.tokenIn === SUI) assert(BigInt(winner.simulatedAmountOut) * BigInt(candidate.totalSuiCost)
      >= BigInt(candidate.simulatedAmountOut) * BigInt(winner.totalSuiCost), 'Selected buy loses the measured comparison.');
    else assert(BigInt(winner.netSuiOutput) >= BigInt(candidate.netSuiOutput), 'Selected sell loses the measured comparison.');
  }
  const { handoff, bytes, review, simulation } = sample;
  for (const key of ['exactWinningBytes', 'handleConsumedOnce', 'sourceQuoteExpiryPreserved']) assert.equal(handoff[key], true);
  assert.match(bytes.sha256, /^[a-f0-9]{64}$/); assert(Number.isSafeInteger(bytes.length) && bytes.length > 0);
  assert.equal(handoff.comparisonBytesSHA256, bytes.sha256); assert.equal(handoff.reviewBytesSHA256, bytes.sha256);
  assert.equal(bytes.fullByteRoundTripEqual, true); assert.equal(bytes.reviewedDigest, review.digest);
  assert.equal(bytes.signed, false); assert.equal(bytes.submitted, false);
  assert.equal(review.owner, FIXTURE_OWNER); assert.equal(review.chain, 'sui:mainnet'); assert.equal(review.amountIn, spec.amountIn);
  assert.equal(review.expectedAmountOut, winner.simulatedAmountOut); assert.equal(review.minAmountOut, quote.selectedPlan.minAmountOut);
  assert.equal(review.gasEstimate, winner.gasCost); assert.equal(review.expiresAt, quote.expiresAt);
  same(review.plan, quote.selectedPlan, 'Prepared allocation'); same(review.policy, quote.policy, 'Prepared policy');
  same(review.execution, expectedExecution(spec), 'Prepared execution');
  assert.equal(simulation.success, true); assert.equal(simulation.checksEnabled, true);
  assert.equal(simulation.simulatedSender, FIXTURE_OWNER); assert.equal(simulation.simulatedGasOwner, FIXTURE_OWNER);
  assert.equal(simulation.amountIn, spec.amountIn); assert.equal(simulation.amountOut, winner.simulatedAmountOut);
  assert.equal(simulation.minAmountOut, quote.selectedPlan.minAmountOut);
  assert.equal(simulation.gasCost, winner.gasCost); assert.equal(simulation.gasBudget, review.gasBudget);
  assert(integer(review.gasBudget) && BigInt(review.gasBudget) > 0n);
  const requiredSui = (spec.tokenIn === SUI ? BigInt(spec.amountIn) : 0n) + BigInt(review.gasBudget);
  assert.equal(simulation.requiredSuiFundingMist, requiredSui.toString());
  assert(BigInt(funding.suiCoinBalance) >= requiredSui, 'Observed owner coins do not fund input plus gas budget.');
  if (spec.tokenIn === TREE) assert(BigInt(funding.treeCoinBalance) >= BigInt(spec.amountIn));
  assert.equal(simulation.poolVerification.complete, true); assert.equal(simulation.poolVerification.pools.length, 4);
  validateTreeReceiptPoolVerification(simulation.poolVerification, { plan: quote.selectedPlan, amountOut: simulation.amountOut });
  same(simulation.poolVerification.pools.map(pool => pool.poolId).sort(), REQUIRED_POOL_SPECS.map(spec => spec.poolId).sort(), 'Four exact receipt pools');
  for (const pool of simulation.poolVerification.pools) {
    const leg = quote.selectedPlan.legs.find(leg => leg.type === 'direct' && leg.pairId === pool.poolId);
    assert(leg); assert.equal(pool.venue, leg.venue); assert.equal(pool.eventCount, 1);
    assert.equal(pool.amountIn, leg.amountIn); assert(integer(pool.amountOut) && BigInt(pool.amountOut) >= BigInt(leg.minAmountOut));
  }
  assert.equal(sample.persistedAttempt, false); assert.equal(sample.signed, false); assert.equal(sample.submitted, false);
  return { id: spec.id, status: sample.status, amountIn: spec.amountIn, amountOut: simulation.amountOut,
    selectedRoutes: checked.selectedRoutes, gasCost: simulation.gasCost, checkedSimulationCount: sample.checkedSimulationCount,
    transactionSHA256: bytes.sha256, poolCount: 4, signed: false, submitted: false };
}

export function validateNormalSwapEvidence(report, binding, { now = Date.now(), fresh = false } = {}) {
  assert.equal(report.schemaVersion, 1); assert.equal(report.classification, 'READ_ONLY_NORMAL_SWAP_ACCEPTANCE');
  assert.equal(report.success, true); assert.equal(report.network, 'mainnet'); assert.equal(report.owner, FIXTURE_OWNER);
  assert.equal(report.sdk.package, '@mysten/sui'); assert.equal(report.sdk.version, '2.23.1');
  assert.equal(report.walletConnected, false); assert.equal(report.signed, false); assert.equal(report.submitted, false);
  same(report.forbiddenCalls, { sign: 0, execute: 0, locks: 0 }, 'No forbidden acceptance actions');
  assert.match(report.sourceCommit, /^[a-f0-9]{40}$/); assert.equal(report.sourceCommit, binding.sourceCommit);
  same(Object.keys(report.sourceFiles).sort(), [...EVIDENCE_SOURCE_PATHS].sort(), 'Complete evidence source binding');
  for (const [p, hash] of Object.entries(report.sourceFiles)) { assert.match(hash, /^[a-f0-9]{64}$/); assert.equal(hash, binding.sourceFiles[p], 'Changed acceptance source: ' + p); }
  const start = Date.parse(report.collectedAt), end = Date.parse(report.completedAt);
  assert(Number.isFinite(start) && Number.isFinite(end) && end >= start && end <= now + 300000);
  assert(end - start < 20 * 60 * 1000, 'Acceptance collection exceeded the bounded window.');
  if (fresh) assert(now - end <= 15 * 60 * 1000, 'Fresh exact-source unsigned evidence is required.');
  assert.equal(report.samples.length, ACCEPTANCE_REQUESTS.length);
  const samples = ACCEPTANCE_REQUESTS.map((spec, i) => {
    const sample = report.samples[i], result = validateNormalSwapSample(sample, spec);
    const fundingAt = Date.parse(sample.funding.checkedAt);
    assert(fundingAt >= start && fundingAt <= end, 'Funding observation falls outside this acceptance collection.');
    if (sample.status === 'passed') {
      const observedAt = Date.parse(sample.simulation.observedAt), measuredAt = Date.parse(sample.measuredAt), completedAt = Date.parse(sample.completedAt);
      assert(Number.isFinite(observedAt) && observedAt >= fundingAt && measuredAt >= observedAt
        && completedAt >= measuredAt && completedAt <= end, 'Prepared sample falls outside this acceptance collection.');
    } else if (sample.status === 'unavailable') {
      const observedAt = Date.parse(sample.observedAt);
      assert(Number.isFinite(observedAt) && observedAt >= fundingAt && observedAt <= end,
        'Unavailable observation falls outside this acceptance collection.');
    }
    return result;
  });
  assert.equal(report.finalizedBuy.digest, HISTORICAL_BUY_DIGEST); assert.equal(report.finalizedBuy.success, true);
  assert.equal(report.finalizedBuy.poolCount, 4); assert.equal(report.finalizedBuy.sameDigest, true);
  assert.equal(report.finalizedBuy.samePlan, true); assert.equal(report.finalizedBuy.sameTransactionBytes, true);
  assert.equal(report.finalizedBuy.walletConnected, false);
  return { classification: report.classification, sourceCommit: report.sourceCommit, completedAt: report.completedAt,
    samples, historicalBuyDigest: report.finalizedBuy.digest, forbiddenCalls: report.forbiddenCalls, signed: false, submitted: false };
}
