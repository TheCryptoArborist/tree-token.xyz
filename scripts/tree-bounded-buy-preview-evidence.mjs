// Pure release guards for the exact 1 SUI buy. Historical four-pool and sell
// validators stay immutable and remain the authority for their unchanged scope.
import assert from 'node:assert/strict';
import { canonical } from './release-preserved-production.mjs';
import { FOUR_POOL_POLICY, WALLET_TEST_EXECUTION, validateAutomaticQuote,
  validateGasCandidates, validateFourPoolAllocation,
  validateWalletTestResponse as validateSellWalletTestResponse } from './release-tree-four-pool-preview.mjs';

export { FOUR_POOL_POLICY, BUY_POLICY, SELL_POLICY, REQUIRED_POOL_SPECS,
  WALLET_TEST_EXECUTION, validateAutomaticQuote, validateGasCandidates, validateFourPoolAllocation,
  validateAcceptanceEvidence, validateFreshAcceptanceEvidence,
  validateSellRegressionEvidence, validateFreshSellRegressionEvidence } from './release-tree-four-pool-preview.mjs';

const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
export const WALLET_TEST_BUY_EXECUTION = Object.freeze({ id: 'tree-buy-1-sui-v1', chain: 'sui:mainnet',
  amountIn: '1000000000', requiredPool: WALLET_TEST_EXECUTION.requiredPool, requiresWalletApproval: true });
export const BUY_TEST_REQUEST = Object.freeze({ tokenIn: SUI, tokenOut: TREE, amountIn: '1000000000' });
export const SELL_TEST_REQUEST = Object.freeze({ tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000' });

function validateFreshQuote(quote, now) {
  const generatedAt = Date.parse(quote.generatedAt), expiresAt = Date.parse(quote.expiresAt);
  assert(Number.isFinite(generatedAt) && Number.isFinite(expiresAt) && generatedAt <= now + 1000
    && expiresAt > now && expiresAt > generatedAt && expiresAt <= generatedAt + 30000,
  'A fresh bounded quote is required.');
}

function validateUnavailableAutomaticResponse(quote, request, now, allowFilteredSubsets) {
  assert.equal(quote.schemaVersion, 2); assert.equal(quote.mode, 'automatic'); assert.equal(quote.status, 'unavailable');
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Unavailable automatic request mismatch: ' + key);
  const buy = request.tokenIn === SUI;
  assert(buy ? request.tokenOut === TREE : request.tokenIn === TREE && request.tokenOut === SUI);
  assert(typeof request.amountIn === 'string' && /^\d+$/.test(request.amountIn) && BigInt(request.amountIn) > 0n);
  assert.equal(quote.decimalsIn, buy ? 9 : 6); assert.equal(quote.decimalsOut, buy ? 6 : 9); assert.equal(quote.slippageBps, 100);
  same(quote.policy, FOUR_POOL_POLICY, 'Unavailable automatic four-pool policy');
  assert(!quote.execution); assert.equal(quote.selectedPlan, null, 'Unavailable automatic quote exposed an allocation.');
  assert(typeof quote.reason === 'string' && quote.reason.length > 0, 'Explain an unavailable quote.');
  validateFreshQuote(quote, now);
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  const gas = validateGasCandidates(quote, request, true);
  assert.equal(gas.gasCandidateCount, 0);
  // The wallet-test filter can remove every usable candidate while retaining
  // the original automatic search count. Keep that diagnostic count intact.
  if (!allowFilteredSubsets) assert.equal(gas.eligibleSubsets, 0);
  return { ...request, status: 'unavailable', reason: quote.reason, ...gas,
    generatedAt: quote.generatedAt, expiresAt: quote.expiresAt, executableSelection: false };
}

export function validateAutomaticResponse(quote, request, now = Date.now()) {
  if (quote.status === 'ok') return { status: 'ok', ...validateAutomaticQuote(quote, request, now) };
  return validateUnavailableAutomaticResponse(quote, request, now, false);
}

export function validateWalletTestBuyQuote(quote, now = Date.now()) {
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  same(quote.execution, WALLET_TEST_BUY_EXECUTION, 'Exact 1 SUI buy execution contract');
  same(quote.policy, { ...FOUR_POOL_POLICY, previewOnly: false }, 'Exact 1 SUI buy policy');
  for (const [key, value] of Object.entries(BUY_TEST_REQUEST)) assert.equal(quote[key], value, 'Bounded buy request mismatch: ' + key);
  const automatic = { ...quote, schemaVersion: 2, mode: 'automatic', policy: { ...quote.policy, previewOnly: true } };
  delete automatic.execution;
  const checked = validateAutomaticQuote(automatic, BUY_TEST_REQUEST, now);
  const allocation = validateFourPoolAllocation(quote.selectedPlan, BUY_TEST_REQUEST);
  assert(allocation.cetusInput * 10000n >= BigInt(BUY_TEST_REQUEST.amountIn) * 500n,
    'The bounded buy requires at least 5% input through direct Cetus TREE/SUI.');
  assert(allocation.cetusInput >= 10000000n, 'The bounded buy requires meaningful direct Cetus SUI input.');
  return { ...BUY_TEST_REQUEST, ...checked, cetusAmountIn: allocation.cetusInput.toString(),
    cetusAmountOut: allocation.cetusOutput.toString(), executionId: quote.execution.id, quoteOnly: true };
}

export function validateWalletTestResponse(quote, request, now = Date.now()) {
  same(request, request.tokenIn === SUI ? BUY_TEST_REQUEST : SELL_TEST_REQUEST, 'Bounded wallet-test request');
  if (request.tokenIn === TREE) return validateSellWalletTestResponse(quote, now);
  if (quote.status === 'ok') return { status: 'ok', ...validateWalletTestBuyQuote(quote, now) };
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'unavailable');
  same(quote.execution, WALLET_TEST_BUY_EXECUTION, 'Unavailable exact 1 SUI buy execution contract');
  same(quote.policy, { ...FOUR_POOL_POLICY, previewOnly: false }, 'Unavailable exact 1 SUI buy policy');
  const automatic = { ...quote, schemaVersion: 2, mode: 'automatic', policy: { ...quote.policy, previewOnly: true } };
  delete automatic.execution;
  return { ...validateUnavailableAutomaticResponse(automatic, request, now, true), executionId: quote.execution.id, quoteOnly: true };
}

export const QUOTE_SWEEP_PACING = Object.freeze({ minimumStartIntervalMs: 20000, unavailableRetryDelayMs: 30000, maxAttempts: 3 });
const defaultSleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function waitUntil(deadline, now, sleep) {
  let remaining;
  while ((remaining = deadline - now()) > 0) await sleep(Math.min(remaining, 30000));
}

// Release diagnostics only. The next batch is seeded from its persisted last
// start, including separate verify/publish calls and candidate/canonical checks.
export function createQuoteSweepPacer({ now = Date.now, sleep = defaultSleep, previousStartedAt = null, onTiming } = {}) {
  let lastStart = previousStartedAt === null ? null : Date.parse(previousStartedAt), inFlight = false;
  assert(lastStart === null || Number.isFinite(lastStart), 'Invalid preceding quote-sweep time.');
  return async function pacedRead(details, read) {
    assert(!inFlight, 'Release quote sweeps must remain sequential.'); inFlight = true;
    try {
      const queuedAt = now();
      if (lastStart !== null) await waitUntil(lastStart + QUOTE_SWEEP_PACING.minimumStartIntervalMs, now, sleep);
      const startedAt = now();
      assert(Number.isFinite(queuedAt) && Number.isFinite(startedAt) && startedAt >= queuedAt);
      assert(lastStart === null || startedAt - lastStart >= QUOTE_SWEEP_PACING.minimumStartIntervalMs);
      const timing = { ...details, queuedAt: new Date(queuedAt).toISOString(), startedAt: new Date(startedAt).toISOString(),
        previousStartedAt: lastStart === null ? null : new Date(lastStart).toISOString(),
        startIntervalMs: lastStart === null ? null : startedAt - lastStart,
        spacingWaitMs: startedAt - queuedAt, minimumStartIntervalMs: QUOTE_SWEEP_PACING.minimumStartIntervalMs,
        readSucceeded: false };
      lastStart = startedAt;
      try { const value = await read(); timing.readSucceeded = true; return value; }
      finally { timing.completedAt = new Date(now()).toISOString(); if (onTiming) await onTiming(timing); }
    } finally { inFlight = false; }
  };
}

// A failed availability response never becomes an accepted sample. Only a fresh
// fully validated response can pass. Do not use this helper for wallet actions.
export async function collectAvailableQuote({ read, validate, onAttempt, now = Date.now, sleep = defaultSleep }) {
  let last;
  for (let attempt = 1; attempt <= QUOTE_SWEEP_PACING.maxAttempts; attempt++) {
    const quote = await read({ attempt });
    const checked = validate(quote);
    assert(['ok', 'unavailable'].includes(checked.status));
    const checkedAt = now(), retry = checked.status === 'unavailable' && attempt < QUOTE_SWEEP_PACING.maxAttempts;
    const retryNotBefore = retry ? checkedAt + QUOTE_SWEEP_PACING.unavailableRetryDelayMs : null;
    const observation = { attempt, checkedAt: new Date(checkedAt).toISOString(), ...checked,
      retryDelayMs: retry ? QUOTE_SWEEP_PACING.unavailableRetryDelayMs : 0,
      retryNotBefore: retry ? new Date(retryNotBefore).toISOString() : null };
    if (onAttempt) await onAttempt(observation);
    if (checked.status === 'ok') return checked;
    last = checked;
    if (retry) await waitUntil(retryNotBefore, now, sleep);
  }
  throw new Error('Required exact quote remained unavailable after 3 validated GET attempts: ' + last.reason);
}

export function validateBuyPreparationEvidence(report, expected = {}) {
  assert.equal(report.schemaVersion, 1); assert.equal(report.classification, 'READ_ONLY_BOUNDED_BUY_PREPARATION');
  assert.equal(report.success, true); assert.equal(report.gasAware, true); assert.equal(report.network, 'mainnet');
  assert.equal(report.sdk?.package, '@mysten/sui'); assert.equal(report.sdk?.version, '2.23.1');
  assert.equal(report.walletConnected, false); assert.equal(report.signed, false); assert.equal(report.submitted, false);
  assert.equal(report.checksEnabled, true);
  assert(typeof report.owner === 'string' && /^0x[0-9a-f]{64}$/i.test(report.owner) && !/^0x0+$/i.test(report.owner));
  same(report.forbiddenCalls, { sign: 0, execute: 0, locks: 0 }, 'No signing, execution or broadcast locks');
  assert.match(report.sourceCommit, /^[a-f0-9]{40}$/);
  for (const key of ['controllerSHA256', 'validatorSHA256']) assert.match(report[key], /^[a-f0-9]{64}$/);
  for (const [key, value] of Object.entries(expected)) assert.equal(report[key], value, 'Buy evidence source binding differs: ' + key);
  const collectedAt = Date.parse(report.collectedAt), completedAt = Date.parse(report.completedAt), measuredAt = Date.parse(report.measuredAt);
  assert(Number.isFinite(collectedAt) && Number.isFinite(completedAt) && Number.isFinite(measuredAt)
    && completedAt >= measuredAt && measuredAt >= collectedAt, 'Invalid buy preparation collection interval.');
  same(report.request, { ...BUY_TEST_REQUEST, slippageBps: 100 }, 'Recorded bounded buy request');
  const quote = report.quote, automatic = report.automaticQuote;
  const checked = validateWalletTestBuyQuote(quote, measuredAt);
  validateAutomaticQuote(automatic, BUY_TEST_REQUEST, measuredAt);
  assert.equal(automatic.search.complete, true); assert.equal(quote.search.complete, true);
  same(report.policy, quote.policy, 'Recorded bounded buy policy'); same(report.execution, WALLET_TEST_BUY_EXECUTION, 'Recorded buy execution');
  assert.equal(report.remainingQuoteMs, Date.parse(quote.expiresAt) - measuredAt);
  assert(report.remainingQuoteMs > 0 && completedAt < Date.parse(quote.expiresAt));
  const comparison = report.gasComparison, summary = comparison?.summary, candidates = comparison?.candidates;
  assert(summary && Array.isArray(candidates) && candidates.length >= 1 && candidates.length <= 8);
  assert.equal(summary.method, 'checked-owner-shortlist'); assert.equal(summary.objective, 'tree-per-total-sui');
  assert.equal(summary.complete, true); assert.equal(summary.globalOptimumClaimed, false); assert.equal(summary.failedCount, 0);
  assert.equal(summary.candidateCount, candidates.length); assert.equal(summary.measuredCount, candidates.length);
  assert.equal(candidates.length, quote.gasCandidates.length); assert.equal(report.checkedSimulationCount, candidates.length + 1);
  same(comparison.warnings, [], 'Complete measured buy comparison');
  const expectedWalletQuote = { ...automatic, schemaVersion: 3, mode: 'wallet-test', selectedPlan: quote.selectedPlan,
    policy: { ...automatic.policy, previewOnly: false }, execution: { ...WALLET_TEST_BUY_EXECUTION } };
  same(quote, expectedWalletQuote, 'Wallet preparation must preserve the complete source automatic quote');
  const quoted = new Map(quote.gasCandidates.map(plan => [plan.id, plan])), measured = new Map();
  for (const candidate of candidates) {
    assert(typeof candidate.planId === 'string' && !measured.has(candidate.planId) && quoted.has(candidate.planId));
    assert.equal(candidate.status, 'measured');
    const plan = quoted.get(candidate.planId);
    assert.equal(candidate.routeCount, plan.legs.length); assert.equal(candidate.quotedAmountOut, plan.amountOut);
    assert(typeof candidate.simulatedAmountOut === 'string' && /^\d+$/.test(candidate.simulatedAmountOut)
      && BigInt(candidate.simulatedAmountOut) >= BigInt(plan.minAmountOut), 'Measured buy violates its quoted minimum.');
    assert(typeof candidate.gasCost === 'string' && /^-?\d+$/.test(candidate.gasCost));
    assert.equal(candidate.totalSuiCost, (BigInt(BUY_TEST_REQUEST.amountIn) + BigInt(candidate.gasCost)).toString());
    assert(BigInt(candidate.totalSuiCost) > 0n); assert.equal(candidate.netSuiOutput, null);
    measured.set(candidate.planId, candidate);
  }
  assert.equal(summary.originalPlanId, automatic.selectedPlan.id);
  const original = quoted.get(summary.originalPlanId); assert(original);
  same(comparison.sourceGrossPlan, { id: original.id, routeCount: original.legs.length, amountOut: original.amountOut }, 'Original buy gross winner');
  assert.equal(summary.selectedPlanId, quote.selectedPlan.id); assert.equal(summary.changed, summary.originalPlanId !== summary.selectedPlanId);
  const winner = measured.get(summary.selectedPlanId); assert(winner);
  for (const candidate of candidates) assert(BigInt(winner.simulatedAmountOut) * BigInt(candidate.totalSuiCost)
    >= BigInt(candidate.simulatedAmountOut) * BigInt(winner.totalSuiCost), 'Preparation substituted a worse measured buy.');
  assert.equal(summary.gasCost, winner.gasCost); assert.equal(summary.totalSuiCost, winner.totalSuiCost); assert.equal(summary.netSuiOutput, null);
  assert.equal(summary.expiresAt, quote.expiresAt);
  const comparedAt = Date.parse(summary.comparedAt);
  assert(Number.isFinite(comparedAt) && comparedAt >= Date.parse(quote.generatedAt) && comparedAt <= measuredAt);
  const handoff = report.handoff, bytes = report.bytes, review = report.review, simulation = report.simulation;
  assert.equal(handoff?.exactWinningBytes, true); assert.equal(handoff?.handleConsumedOnce, true); assert.equal(handoff?.sourceQuoteExpiryPreserved, true);
  assert.equal(handoff.selectedPlanId, quote.selectedPlan.id); assert.equal(handoff.selectedRouteCount, quote.selectedPlan.legs.length);
  assert.match(bytes?.sha256, /^[a-f0-9]{64}$/); assert(Number.isSafeInteger(bytes.length) && bytes.length > 0);
  assert.equal(handoff.comparisonBytesSHA256, bytes.sha256); assert.equal(handoff.reviewBytesSHA256, bytes.sha256);
  assert.equal(bytes.fullByteRoundTripEqual, true); assert.equal(bytes.signed, false); assert.equal(bytes.submitted, false);
  assert(typeof review?.digest === 'string' && review.digest.length > 0); assert.equal(bytes.reviewedDigest, review.digest);
  assert.equal(review.owner, report.owner); assert.equal(review.chain, 'sui:mainnet'); assert.equal(review.amountIn, BUY_TEST_REQUEST.amountIn);
  assert.equal(review.expectedAmountOut, winner.simulatedAmountOut); assert.equal(review.minAmountOut, quote.selectedPlan.minAmountOut);
  assert.equal(review.gasEstimate, winner.gasCost); assert.equal(review.expiresAt, quote.expiresAt);
  same(review.plan, quote.selectedPlan, 'Exact prepared gas-selected buy'); same(review.policy, quote.policy, 'Prepared buy policy');
  same(review.execution, WALLET_TEST_BUY_EXECUTION, 'Prepared buy execution');
  assert.equal(simulation?.success, true); assert.equal(simulation?.checksEnabled, true);
  assert.equal(simulation.simulatedSender, report.owner); assert.equal(simulation.simulatedGasOwner, report.owner);
  assert.equal(simulation.amountIn, BUY_TEST_REQUEST.amountIn); assert.equal(simulation.amountOut, winner.simulatedAmountOut);
  assert.equal(simulation.minAmountOut, quote.selectedPlan.minAmountOut); assert.equal(simulation.gasCost, winner.gasCost);
  assert.equal(simulation.gasBudget, review.gasBudget); assert.match(simulation.gasBudget, /^\d+$/); assert(BigInt(simulation.gasBudget) > 0n);
  assert.equal(simulation.requiredSuiFundingMist, (BigInt(BUY_TEST_REQUEST.amountIn) + BigInt(review.gasBudget)).toString());
  assert.equal(simulation.quoteDifferenceRaw, '0');
  const cetus = quote.selectedPlan.legs.find(leg => leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === WALLET_TEST_BUY_EXECUTION.requiredPool);
  assert(cetus); const event = simulation.directCetusEvent;
  assert.equal(event?.eventType, '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent');
  assert.equal(event.sender, report.owner); assert.equal(event.json?.pool, WALLET_TEST_BUY_EXECUTION.requiredPool);
  assert.equal(event.json.atob, false); assert.equal(event.json.amount_in, cetus.amountIn); assert.equal(event.json.amount_out, cetus.amountOut);
  return { classification: report.classification, sdkVersion: report.sdk.version, owner: report.owner, sourceCommit: report.sourceCommit,
    controllerSHA256: report.controllerSHA256, validatorSHA256: report.validatorSHA256, gasAware: true,
    checkedSimulationCount: report.checkedSimulationCount, measuredCandidates: candidates.length,
    selectedPlanId: quote.selectedPlan.id, selectedRoutes: checked.selectedRoutes, amountOut: simulation.amountOut,
    gasCost: simulation.gasCost, requiredSuiFundingMist: simulation.requiredSuiFundingMist, transactionSHA256: bytes.sha256,
    collectedAt: report.collectedAt, completedAt: report.completedAt, signed: false, submitted: false };
}

export function validateFreshBuyPreparationEvidence(report, now = Date.now(), expected = {}) {
  const summary = validateBuyPreparationEvidence(report, expected);
  const collectedAt = Date.parse(report.collectedAt), completedAt = Date.parse(report.completedAt);
  assert(completedAt <= now + 300000 && collectedAt <= now + 300000 && now - completedAt <= 900000,
    'The prepare gate requires newly collected bounded-buy evidence.');
  assert(completedAt - collectedAt <= 600000, 'The bounded-buy validation exceeded its collection window.');
  return summary;
}
