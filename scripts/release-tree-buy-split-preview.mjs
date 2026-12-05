// Require automatic buys to remain split while preserving sell routing and execution scope.
// Preserve every unrelated production object and upload only the verified
// replacement preview quote package. Never rebuild unrelated functions or the root snapshot.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  activeDeploys, waitForAllBuilds, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { PACKAGE_SOURCE_PATHS, PROTECTED_SOURCE_COMMIT, readPreparedPackage } from './package-tree-buy-split-preview.mjs';
// Reuse the already-reviewed pure guards; its historical release pins stay intact.
import { validateInventory, validatePreviewSources, validateUploadRequirements,
  validateBrowserReview as validateGasBrowserReview,
  validateGasCandidates as validateBaseGasCandidates, validateRouteAllocation, requestBytes } from './release-tree-gas-swap-preview.mjs';
import { WALLET_TEST_EXECUTION, validateWalletTestResponse,
  validateAcceptanceEvidence as validateSellRegressionEvidence,
  validateFreshAcceptanceEvidence as validateFreshSellRegressionEvidence } from './release-tree-wallet-eligibility-preview.mjs';

export { SITE_ID, ACCOUNT_ID, WALLET_TEST_EXECUTION, validateWalletTestResponse,
  validateSellRegressionEvidence, validateFreshSellRegressionEvidence };
export const REVIEWED_BASELINE = '6b1427e4b4dd5ad49e496b9d';
export const FUNCTION_NAME = 'tree-swap-plan';
export const CURRENT_QUOTE_DIGEST = '4949bb986d1eeb610ff35082dde0a97c63020090d1b03c32ffa61d3df22cc466';
export const API_PATH = '/api/tree-swap-plan';
export const PUBLIC_PATH = '/dapp/swap-preview/';
export const REVIEW_PATH = 'docs/tree-buy-split-preview-validation.json';
export const DELIVERY_SOURCES = {
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/tree-gas-routing.js': 'dapp/tree-gas-routing.js',
};
export const ADDED_PATHS = [];
export const REPLACED_PATHS = Object.keys(DELIVERY_SOURCES);
export const PROTECTED_STATIC_PATHS = ['/scripts/wallet.js', '/dapp/tree-split-transaction.js',
  '/dapp/tree-swap-test.js', '/dapp/swap-preview/index.html', '/dapp/swap-preview/styles.css'];
const FEATURE_TESTS = ['tests/tree-broad-aggregation.test.ts', 'tests/tree-automatic-routing.test.ts',
  'tests/tree-split-planner.test.ts', 'tests/tree-wallet-test-routing.test.ts', 'tests/tree-swap-test.test.mjs',
  'tests/tree-swap-preview-ui.test.mjs', 'tests/tree-split-transaction.test.mjs',
  'tests/tree-split-quote-provider.test.ts', 'tests/tree-external-swap-quotes.test.ts',
  'tests/tree-gas-routing.test.mjs', 'tests/tree-gas-candidates.test.ts', 'tests/sti-preview-build.test.mjs'];
const TOOLING_SOURCES = ['scripts/package-tree-buy-split-preview.mjs', 'scripts/release-tree-buy-split-preview.mjs',
  'scripts/tree-buy-split-preview-control.mjs', 'tests/tree-buy-split-preview-release.test.mjs',
  'tests/tree-buy-split-preview-package.test.mjs', 'tests/tree-buy-split-preview-control.test.mjs',
  '.github/workflows/tree-buy-split-preview.yml'];
export const APPROVED_CHANGE_PATHS = [...Object.values(DELIVERY_SOURCES),
  'netlify/lib/tree-split-planner.ts', 'netlify/lib/tree-split-types.ts',
  'tests/tree-automatic-routing.test.ts', 'tests/tree-gas-candidates.test.ts', 'tests/tree-broad-aggregation.test.ts',
  'tests/tree-wallet-test-routing.test.ts', 'tests/tree-gas-routing.test.mjs', 'tests/tree-swap-preview-ui.test.mjs',
  ...TOOLING_SOURCES, 'scripts/validate-tree-buy-split.mjs',
  '.github/workflows/verify-tree-swap-preview.yml',
  'docs/tree-buy-split-validation-20261205.json', 'docs/tree-buy-split-sell-regression-20261205.json', 'docs/tree-buy-split-preview.md'];
export const SOURCE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES), ...PACKAGE_SOURCE_PATHS,
  ...FEATURE_TESTS, ...TOOLING_SOURCES, ...PROTECTED_STATIC_PATHS.map(p => p.slice(1)),
  'scripts/validate-tree-buy-split.mjs', 'scripts/validate-tree-wallet-test.mjs', 'scripts/build-feature-preview.mjs',
  'docs/tree-buy-split-validation-20261205.json', 'docs/tree-buy-split-sell-regression-20261205.json', 'docs/tree-buy-split-preview.md',
  '.github/workflows/verify-tree-swap-preview.yml',
  'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
  'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
  'production/tree-wallet-eligibility-preview-release-20261205.json',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs'])];

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-buy-split-preview');
const HTML_PATH = '/dapp/swap-preview/index.html';
const CHANGED_PATHS = Object.keys(DELIVERY_SOURCES);
const DEPENDENCIES = ['/scripts/wallet.js', '/assets/tree-command-logo-v2-512.png',
  '/assets/sui-token.svg', '/assets/tree-token.png', '/dapp/tree-split-transaction.js',
  '/dapp/tree-gas-routing.js', '/dapp/tree-swap-test.js', '/dapp/swap-preview/index.html', '/dapp/swap-preview/styles.css'];
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
export const SELL_POLICY = Object.freeze({ id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
  maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true });
export const BUY_POLICY = Object.freeze({ ...SELL_POLICY, id: 'tree-buy-split-visible-5-v1', minParallelLegs: 2 });
const sha = (bytes, algorithm = 'sha1') => crypto.createHash(algorithm).update(bytes).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
const sorted = (rows, key) => [...rows].sort((a, b) => a[key].localeCompare(b[key]));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const originFor = id => { assert(safeId(id), 'Invalid candidate ID.'); return `https://${id}--tree-token.netlify.app`; };
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export function validateSourceScope(changedPaths) {
  assert(Array.isArray(changedPaths), 'Missing source-change inventory.');
  for (const p of changedPaths) assert(APPROVED_CHANGE_PATHS.includes(p), 'Source change outside this preview scope: ' + p);
}

export function assembleFiles(baseline, overlays) {
  validateInventory(baseline); validateInventory(overlays);
  assert(baseline['/index.html'] && baseline['/dapp/index.html'], 'Current website entries are missing.');
  for (const p of DEPENDENCIES) assert(baseline[p], 'Existing preview dependency is missing: ' + p);
  same(Object.keys(overlays).sort(), [...CHANGED_PATHS].sort(), 'Exact buy-split delivery allowlist');
  for (const p of REPLACED_PATHS) {
    assert(Object.hasOwn(baseline, p), 'An existing preview file is missing: ' + p);
  }
  for (const p of REPLACED_PATHS) assert.notEqual(overlays[p], baseline[p], 'Required buy-split implementation must change: ' + p);
  const files = { ...baseline, ...overlays };
  validateInventory(files);
  same(Object.keys(files).sort(), Object.keys(baseline).sort(), 'Every existing static path without additions or deletions');
  for (const p of Object.keys(baseline).filter(p => files[p] !== baseline[p]))
    assert(REPLACED_PATHS.includes(p), 'Unapproved static replacement: ' + p);
  return files;
}

export function existingQuoteFunction(baseline) {
  const found = baseline.available_functions.filter(f => f.n === FUNCTION_NAME);
  assert.equal(found.length, 1, 'Exactly one existing preview quote function is required.');
  assert.equal(found[0].d, CURRENT_QUOTE_DIGEST, 'The captured quote baseline differs from the reviewed deployment.');
  assert.equal(found[0].r, 'nodejs24.x'); assert.equal(found[0].im, 'stream');
  same(found[0].ro, [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }], 'Existing quote route');
  assert(!baseline.function_schedules.some(s => s.name === FUNCTION_NAME), 'A quote endpoint must not be scheduled.');
  return found[0];
}

export function comparePreservedBackend(actual, baseline, referenceFunction, pack, pinnedNewRecord) {
  validateBackend(actual); validateBackend(baseline); existingQuoteFunction(baseline);
  assert.equal(actual.available_functions.length, baseline.available_functions.length, 'The function inventory must retain exactly the same names.');
  same(referenceFunction, existingQuoteFunction(baseline), 'Captured quote reference');
  assert.notEqual(pack.sha256, referenceFunction.d, 'The reviewed buy-split quote package must replace the old package.');
  const added = actual.available_functions.filter(f => f.n === FUNCTION_NAME);
  assert.equal(added.length, 1, 'Missing or duplicate new quote function.');
  const addedRecord = added[0];
  assert.equal(addedRecord.d, pack.sha256, 'Only the prepared new quote archive may be deployed.');
  assert.equal(addedRecord.s, pack.bytes, 'Prepared quote archive size differs.');
  assert.equal(addedRecord.r, pack.runtimeVersion); assert.equal(addedRecord.im, pack.invocationMode);
  assert(/^[a-f0-9]{64}$/.test(addedRecord.id) && /^[a-f0-9]{64}$/.test(addedRecord.oid), 'Invalid new quote provider identity.');
  assert(/^\d{12}$/.test(addedRecord.a) && Number.isFinite(Date.parse(addedRecord.c)), 'Invalid new quote allocation metadata.');
  const current = { ...addedRecord }, reference = { ...referenceFunction };
  // Only the new package receives a new digest/size and provider allocation.
  // All execution/configuration/unknown fields must match the reviewed source.
  for (const key of ['d', 's', 'id', 'oid', 'a', 'c']) { delete current[key]; delete reference[key]; }
  same(current, reference, 'New quote execution, routing, bootstrap and provider configuration');
  if (pinnedNewRecord) same(addedRecord, pinnedNewRecord, 'Pinned complete new quote package/provider/runtime record');
  const preserved = actual.available_functions.filter(f => f.n !== FUNCTION_NAME);
  // Check every field, including provider allocation and unknown metadata.
  same(sorted(preserved, 'n'), sorted(baseline.available_functions.filter(f => f.n !== FUNCTION_NAME), 'n'), 'Every unrelated complete function record');
  compareBackend({ ...actual, available_functions: actual.available_functions.map(f => f.n === FUNCTION_NAME ? referenceFunction : f) }, baseline);
  same(sorted(actual.function_schedules, 'name'), sorted(baseline.function_schedules, 'name'), 'Every existing schedule');
  return structuredClone(addedRecord);
}

export function validateCandidateIdentity(deploy, state, sourceCommit) {
  assert(safeId(state.id) && state.id !== REVIEWED_BASELINE, 'Only the new preserved candidate may be published.');
  assert.equal(deploy.id, state.id); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.created_at, state.createdAt);
  assert.equal(deploy.title, `TREE buy split preview source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)), 'Invalid candidate creation evidence.');
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000, 'Refusing a candidate older than this request.');
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at), 'The candidate predates the production baseline.');
}

export function validateBrowserReview(review, state, now = Date.now()) {
  validateGasBrowserReview(review, state, now);
  for (const key of ['boundedTestScope', 'automaticBuySplit', 'buySimulationOnly', 'sellPolicyPreserved'])
    assert.equal(review.checks?.[key], true, 'Missing directional candidate browser check: ' + key);
}

function directionFor(request) {
  assert(typeof request.amountIn === 'string' && /^\d+$/.test(request.amountIn) && BigInt(request.amountIn) > 0n,
    'A positive exact raw input is required.');
  if (request.tokenIn === SUI && request.tokenOut === TREE) return 'buy';
  assert(request.tokenIn === TREE && request.tokenOut === SUI, 'Only the exact SUI/TREE pair is supported.');
  return 'sell';
}

export function validateGasCandidates(quote, request, allowEmpty = false) {
  const result = validateBaseGasCandidates(quote, request, allowEmpty);
  const minimum = directionFor(request) === 'buy' ? 2 : 1;
  for (const plan of quote.gasCandidates) {
    validateRouteAllocation(plan, request, minimum);
    assert.equal(new Set(plan.legs.map(leg => leg.id)).size, plan.legs.length, 'Each selected route family must be distinct.');
    assert(plan.legs.every(leg => typeof leg.id === 'string' && leg.id.length > 0), 'Missing route-family identity.');
  }
  return { ...result, minimumSelectedRoutes: minimum };
}

export function validateAutomaticQuote(quote, request, now = Date.now()) {
  const buy = directionFor(request) === 'buy', minimum = buy ? 2 : 1;
  assert.equal(quote.schemaVersion, 2); assert.equal(quote.mode, 'automatic'); assert.equal(quote.status, 'ok');
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Automatic quote request mismatch: ' + key);
  same(quote.policy, buy ? BUY_POLICY : SELL_POLICY, 'Exact directional automatic policy');
  assert(!quote.execution, 'Automatic quotes must remain simulation-only.');
  const plan = quote.selectedPlan;
  assert(plan && BigInt(plan.amountOut) > 0n && BigInt(plan.minAmountOut) > 0n, 'No usable automatic quote was returned.');
  assert.equal(plan.amountIn, request.amountIn); assert.equal(plan.tokenIn, request.tokenIn); assert.equal(plan.tokenOut, request.tokenOut);
  assert.equal(plan.minVisibleBps, 500); assert.equal(quote.slippageBps, 100); assert.equal(plan.slippageBps, 100);
  assert.equal(quote.decimalsIn, buy ? 9 : 6); assert.equal(quote.decimalsOut, buy ? 6 : 9);
  const allocation = validateRouteAllocation(plan, request, minimum);
  assert.equal(plan.visibleAmountIn, allocation.visibleInput.toString(), 'Automatic visible-input accounting differs.');
  assert(allocation.visibleInput * 10000n >= BigInt(request.amountIn) * 500n, 'Automatic quote does not meet the visibility floor.');
  assert(allocation.meaningfulSui >= 10000000n, 'Automatic quote does not meet the absolute visibility floor.');
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  assert(BigInt(quote.baselineAmountOut) > 0n && BigInt(plan.amountOut) * 10000n >= BigInt(quote.baselineAmountOut) * 9950n,
    'Automatic quote exceeds the unchanged pre-gas output-loss limit.');
  const generatedAt = Date.parse(quote.generatedAt), expiresAt = Date.parse(quote.expiresAt);
  assert(Number.isFinite(generatedAt) && Number.isFinite(expiresAt) && generatedAt <= now + 1000
    && expiresAt > now && expiresAt <= generatedAt + 30000, 'Automatic quote is stale or exceeds the short quote window.');
  assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
  const gas = validateGasCandidates(quote, request);
  return { amountOut: plan.amountOut, minAmountOut: plan.minAmountOut, visibleAmountIn: plan.visibleAmountIn,
    policyId: quote.policy.id, selectedRoutes: plan.legs.length, maxParallelLegs: quote.search.maxParallelLegs,
    ...gas, generatedAt: quote.generatedAt, expiresAt: quote.expiresAt };
}

export function validateAcceptanceEvidence(report) {
  assert.equal(report.schemaVersion, 1); assert.equal(report.classification, 'READ_ONLY_BUY_SPLIT_VALIDATION');
  assert.equal(report.success, true); assert.equal(report.network, 'mainnet'); assert.equal(report.sdkVersion, '2.23.1');
  assert.equal(report.walletConnected, false); assert.equal(report.signed, false); assert.equal(report.submitted, false);
  assert.equal(report.checksEnabled, true);
  assert(typeof report.owner === 'string' && /^0x[0-9a-f]{64}$/i.test(report.owner) && !/^0x0+$/i.test(report.owner),
    'A concrete public simulation owner is required.');
  same(report.forbiddenCalls, { execute: 0, sign: 0 }, 'No signing or execution calls in live validation');
  const collectedAt = Date.parse(report.collectedAt), completedAt = Date.parse(report.completedAt);
  assert(Number.isFinite(collectedAt) && Number.isFinite(completedAt) && completedAt >= collectedAt, 'Invalid acceptance collection interval.');
  const required = new Map([
    ['automatic-buy-1-sui', { direction: 'buy', amountIn: '1000000000' }],
    ['automatic-buy-10-sui', { direction: 'buy', amountIn: '10000000000' }],
    ['automatic-sell-10000-tree', { direction: 'sell', amountIn: '10000000000' }],
  ]);
  assert(Array.isArray(report.results) && report.results.length >= required.size, 'Record both required buy amounts and the sell regression.');
  const names = new Set(), cases = []; let checkedSimulationCount = 0;
  for (const result of report.results) {
    assert(result && typeof result === 'object' && typeof result.name === 'string' && !names.has(result.name), 'Invalid or duplicate acceptance case.');
    names.add(result.name);
    assert(['buy', 'sell'].includes(result.direction), 'Unknown routing direction.');
    if (required.has(result.name))
      for (const [key, value] of Object.entries(required.get(result.name))) assert.equal(result[key], value, 'Required acceptance request differs.');
    const buy = result.direction === 'buy', minimum = buy ? 2 : 1;
    const request = { tokenIn: buy ? SUI : TREE, tokenOut: buy ? TREE : SUI, amountIn: result.amountIn };
    assert.equal(result.success, true); assert.equal(result.checksEnabled, true);
    assert.equal(result.signed, false); assert.equal(result.submitted, false); assert.equal(result.requiredMinParallelLegs, minimum);
    same(result.request, { ...request, slippageBps: 100 }, 'Acceptance request');
    const measuredAt = Date.parse(result.measuredAt);
    assert(Number.isFinite(measuredAt) && measuredAt >= collectedAt && measuredAt <= completedAt, 'Invalid case measurement time.');
    const quote = result.quote; validateAutomaticQuote(quote, request, measuredAt);
    same(result.policy, quote.policy, 'Recorded directional policy');
    assert.equal(result.quoteGeneratedAt, quote.generatedAt); assert.equal(result.quoteExpiresAt, quote.expiresAt);
    assert.equal(quote.search.complete, true); same(result.search, quote.search, 'Recorded quoted search');
    same(result.gasSearch, quote.gasSearch, 'Recorded bounded gas search'); assert.equal(result.baselineAmountOut, quote.baselineAmountOut);
    const summary = result.summary, candidates = result.candidates;
    assert(summary && Array.isArray(candidates) && candidates.length >= 1 && candidates.length <= 8, 'Missing bounded gas comparison.');
    assert.equal(summary.method, 'checked-owner-shortlist'); assert.equal(summary.objective, buy ? 'tree-per-total-sui' : 'net-sui-output');
    assert.equal(summary.complete, true); assert.equal(summary.globalOptimumClaimed, false); assert.equal(summary.failedCount, 0);
    assert.equal(summary.candidateCount, candidates.length); assert.equal(summary.measuredCount, candidates.length);
    assert.equal(candidates.length, quote.gasCandidates.length); same(result.warnings, [], 'Complete gas comparison warnings');
    const quoted = new Map(quote.gasCandidates.map(plan => [plan.id, plan])), measured = new Map();
    for (const candidate of candidates) {
      assert(typeof candidate.planId === 'string' && !measured.has(candidate.planId) && quoted.has(candidate.planId), 'Invalid measured candidate identity.');
      assert.equal(candidate.status, 'measured', 'Every acceptance candidate must pass checked simulation.');
      const plan = quoted.get(candidate.planId);
      assert.equal(candidate.routeCount, plan.legs.length); assert.equal(candidate.quotedAmountOut, plan.amountOut);
      assert(candidate.routeCount >= minimum && candidate.routeCount <= 6, 'A measured candidate violates the directional route minimum.');
      assert(typeof candidate.simulatedAmountOut === 'string' && /^\d+$/.test(candidate.simulatedAmountOut)
        && BigInt(candidate.simulatedAmountOut) >= BigInt(plan.minAmountOut), 'Invalid measured output.');
      assert(typeof candidate.gasCost === 'string' && /^-?\d+$/.test(candidate.gasCost), 'Missing signed net gas cost.');
      if (buy) {
        assert.equal(candidate.netSuiOutput, null);
        assert.equal(candidate.totalSuiCost, (BigInt(request.amountIn) + BigInt(candidate.gasCost)).toString());
        assert(BigInt(candidate.totalSuiCost) > 0n, 'A buy must have a positive total SUI cost.');
      } else {
        assert.equal(candidate.totalSuiCost, null);
        assert.equal(candidate.netSuiOutput, (BigInt(candidate.simulatedAmountOut) - BigInt(candidate.gasCost)).toString());
      }
      measured.set(candidate.planId, candidate);
    }
    assert.equal(summary.originalPlanId, quote.selectedPlan.id); assert(measured.has(summary.originalPlanId));
    same(result.sourceGrossPlan, { id: quote.selectedPlan.id, routeCount: quote.selectedPlan.legs.length,
      amountOut: quote.selectedPlan.amountOut }, 'Recorded original gross-output winner');
    const winner = measured.get(summary.selectedPlanId), plan = quoted.get(summary.selectedPlanId);
    assert(winner && plan, 'The selected winner must have been quoted and measured.');
    for (const candidate of candidates) {
      if (buy) assert(BigInt(winner.simulatedAmountOut) * BigInt(candidate.totalSuiCost)
        >= BigInt(candidate.simulatedAmountOut) * BigInt(winner.totalSuiCost), 'Buy selection is worse per total SUI cost than a measured eligible split.');
      else assert(BigInt(winner.netSuiOutput) >= BigInt(candidate.netSuiOutput), 'Sell selection is worse than a measured eligible allocation.');
    }
    assert.equal(summary.changed, summary.originalPlanId !== summary.selectedPlanId);
    assert.equal(summary.gasCost, winner.gasCost); assert.equal(summary.netSuiOutput, winner.netSuiOutput);
    assert.equal(summary.totalSuiCost, winner.totalSuiCost); assert.equal(summary.expiresAt, quote.expiresAt);
    const comparedAt = Date.parse(summary.comparedAt);
    assert(Number.isFinite(comparedAt) && comparedAt >= Date.parse(quote.generatedAt) && comparedAt <= measuredAt, 'Invalid comparison time.');
    assert.equal(result.routeCount, plan.legs.length); assert.equal(result.amountOut, winner.simulatedAmountOut);
    assert.equal(result.gasCost, winner.gasCost); assert.equal(result.minAmountOut, plan.minAmountOut);
    same(result.allocations, plan.legs.map(leg => ({ id: leg.id, amountIn: leg.amountIn, amountOut: leg.amountOut,
      minAmountOut: leg.minAmountOut, poolIds: leg.poolIds, type: leg.type })), 'Exact measured winning allocation');
    assert.equal(result.inspection?.success, true); assert.equal(result.inspection.amountIn, request.amountIn);
    assert.equal(result.inspection.amountOut, winner.simulatedAmountOut); assert.equal(result.inspection.gasCost, winner.gasCost);
    assert.equal(result.inspection.minAmountOut, plan.minAmountOut);
    assert.equal(result.exactWinningBytesResimulated, true); assert.equal(result.comparisonHandleConsumedOnce, true);
    assert(typeof result.transactionSHA256 === 'string' && /^[a-f0-9]{64}$/.test(result.transactionSHA256), 'Missing exact winning-byte hash.');
    assert(typeof result.transactionDigest === 'string' && result.transactionDigest.length > 0, 'Missing winning transaction digest.');
    assert(Number.isSafeInteger(result.transactionBytes) && result.transactionBytes > 0);
    assert(Number.isSafeInteger(result.commandCount) && result.commandCount > 0);
    assert(Number.isSafeInteger(result.gasCoinCount) && result.gasCoinCount > 0);
    const fresh = result.winnerSimulation;
    for (const key of ['success', 'checksEnabled', 'bytesMatch', 'digestMatch']) assert.equal(fresh?.[key], true, 'Fresh winning simulation failed: ' + key);
    assert.equal(fresh.amountOut, winner.simulatedAmountOut); assert.equal(fresh.gasCost, winner.gasCost);
    checkedSimulationCount += candidates.length + 1;
    cases.push({ name: result.name, direction: result.direction, amountIn: result.amountIn,
      measuredCandidates: candidates.length, selectedPlanId: summary.selectedPlanId, selectedRoutes: plan.legs.length,
      amountOut: result.amountOut, gasCost: result.gasCost, transactionSHA256: result.transactionSHA256 });
  }
  for (const name of required.keys()) assert(names.has(name), 'Missing required acceptance case: ' + name);
  assert.equal(report.checkedSimulationCount, checkedSimulationCount, 'Every candidate and fresh winning simulation must be counted.');
  return { classification: report.classification, sdkVersion: report.sdkVersion, owner: report.owner,
    checksEnabled: true, cases: report.results.length, checkedSimulationCount, results: cases,
    collectedAt: report.collectedAt, completedAt: report.completedAt, signed: false, submitted: false };
}

export function validateFreshAcceptanceEvidence(report, now = Date.now()) {
  const summary = validateAcceptanceEvidence(report), collectedAt = Date.parse(report.collectedAt), completedAt = Date.parse(report.completedAt);
  assert(completedAt <= now + 300000 && collectedAt <= now + 300000 && now - completedAt <= 900000,
    'The prepare gate requires newly collected acceptance evidence.');
  assert(completedAt - collectedAt <= 600000, 'The acceptance run exceeded its bounded collection window.');
  return summary;
}

async function writeRecord(name, value) {
  await fs.mkdir(DIRECTORY, { recursive: true });
  await fs.writeFile(path.join(DIRECTORY, name + '.json'), JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  await fs.writeFile(path.join(DIRECTORY, name + '.json.sha256'), fingerprint(value) + '\n', { mode: 0o600 });
}
async function readRecord(name) {
  const value = JSON.parse(await fs.readFile(path.join(DIRECTORY, name + '.json'), 'utf8'));
  assert.equal((await fs.readFile(path.join(DIRECTORY, name + '.json.sha256'), 'utf8')).trim(), fingerprint(value), 'Release record integrity mismatch.');
  return value;
}
async function sourceFingerprint() {
  return fingerprint(Object.fromEntries(await Promise.all(SOURCE_PATHS.map(async p => [p, sha(await fs.readFile(path.join(ROOT, p)), 'sha256')]))));
}
function snapshotDeploy(d) {
  const fields = ['id', 'site_id', 'state', 'locked', 'created_at', 'published_at', 'available_functions',
    'function_schedules', 'branch', 'context', 'functions_region', 'functions_region_overrides',
    'database_branch_id', 'blobs_region', 'framework', 'edge_functions_present', 'server', 'database_migrations'];
  return Object.fromEntries(fields.filter(k => Object.hasOwn(d, k)).map(k => [k, d[k]]));
}

export async function main(mode = process.argv[2]) {
  assert(['candidate', 'verify', 'publish', 'audit'].includes(mode), 'Use candidate, verify, publish, or read-only audit.');
  assert(!process.env.DEBUG && !process.env.NODE_DEBUG, 'Unset debug logging for authenticated release work.');
  const token = process.env.NETLIFY_AUTH_TOKEN, expected = process.env.EXPECTED_DEPLOY, sourceCommit = process.env.SOURCE_COMMIT;
  assert(token, 'The existing Netlify release connection is unavailable.');
  assert.equal(expected, REVIEWED_BASELINE, 'Capture and review a new baseline before changing this release pin.');
  assert(safeCommit(sourceCommit), 'Pin the exact committed source SHA.');
  assert.equal(git('rev-parse', 'HEAD'), sourceCommit, 'Checkout differs from the release source.');
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Commit source before releasing.');
  for (const p of SOURCE_PATHS) git('cat-file', '-e', `${sourceCommit}:${p}`);
  validateSourceScope(git('diff', '--name-only', PROTECTED_SOURCE_COMMIT, sourceCommit).split('\n').filter(Boolean));
  const sourceSHA256 = await sourceFingerprint();
  const acceptanceEvidence = JSON.parse(await fs.readFile(path.join(ROOT, 'docs/tree-buy-split-validation-20261205.json'), 'utf8'));
  const acceptanceValidation = validateAcceptanceEvidence(acceptanceEvidence), acceptanceEvidenceSHA256 = fingerprint(acceptanceEvidence);
  const sellRegressionEvidence = JSON.parse(await fs.readFile(path.join(ROOT, 'docs/tree-buy-split-sell-regression-20261205.json'), 'utf8'));
  const sellRegressionValidation = validateSellRegressionEvidence(sellRegressionEvidence);
  const sellRegressionEvidenceSHA256 = fingerprint(sellRegressionEvidence);
  assert.equal(sellRegressionEvidence.owner, acceptanceEvidence.owner, 'The bounded sell regression must use the same reviewed public owner.');
  const prepared = await readPreparedPackage(sourceCommit);
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES).map(async ([p, source]) => {
    const file = path.join(ROOT, source), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular committed preview sources are required.');
    return [p, await fs.readFile(file)];
  })));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  validatePreviewSources(await fs.readFile(path.join(ROOT, HTML_PATH.slice(1)), 'utf8'), changes['/dapp/swap-preview/app.js'].toString('utf8'),
    await fs.readFile(path.join(ROOT, 'dapp/tree-swap-test.js'), 'utf8'), await fs.readFile(path.join(ROOT, 'dapp/tree-split-transaction.js'), 'utf8'),
    changes['/dapp/tree-gas-routing.js'].toString('utf8'));
  let state;

  async function api(endpoint, method = 'GET', body, binary = false) {
    const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
    const upload = mode === 'candidate' && method === 'PUT' && state && CHANGED_PATHS.some(p =>
      state.overlays[p] !== state.baseline.files[p] && endpoint === `deploys/${state.id}/files/${p.slice(1)}`);
    const functionUpload = mode === 'candidate' && method === 'PUT' && state &&
      endpoint === `deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream` &&
      binary === true && Buffer.isBuffer(body) && sha(body, 'sha256') === prepared.manifest.sha256;
    const lock = mode === 'publish' && method === 'POST' && state && endpoint === `deploys/${state.id}/lock`;
    assert(method === 'GET' || create || upload || functionUpload || lock, 'Remote mutation is outside this release phase.');
    assert(/^(sites|deploys|accounts)\//.test(endpoint) && !endpoint.includes('..'), 'Invalid API endpoint.');
    const response = await requestBytes('https://api.netlify.com/api/v1/' + endpoint, {
      method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': binary ? 'application/octet-stream' : 'application/json' },
      body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
    });
    assert(response.ok, `Netlify ${method} failed (HTTP ${response.status}); raw details withheld.`);
    try { return JSON.parse(response.bytes.toString('utf8')); }
    catch { throw Error('Invalid Netlify response JSON; raw details withheld.'); }
  }
  async function inventory(id) {
    assert(safeId(id));
    const files = {};
    for (let page = 1; page <= 100; page++) {
      const rows = await api(`deploys/${id}/files?per_page=100&page=${page}`);
      assert(Array.isArray(rows), 'Invalid static inventory.');
      for (const f of rows) {
        assert(typeof f.path === 'string' && !Object.hasOwn(files, f.path), 'Invalid or duplicate static path.');
        files[f.path] = f.sha;
      }
      if (rows.length < 100) { validateInventory(files); return files; }
    }
    throw Error('Incomplete static inventory; publication refused.');
  }
  async function deploy(id) {
    assert(safeId(id)); const d = await api(`sites/${SITE_ID}/deploys/${id}`);
    assert.equal(d.site_id, SITE_ID); assert.equal(d.id, id);
    if (d.state === 'ready') validateBackend(d);
    return d;
  }
  async function protectedEnvironment(site) {
    assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
    assert.equal(site.custom_domain, 'tree-token.xyz', 'The canonical site domain changed.');
    const base = `accounts/${ACCOUNT_ID}/env`, query = `?site_id=${SITE_ID}`;
    const [siteEnv, siteFunctions, shared, sharedFunctions, snippets] = await Promise.all([
      api(base + query), api(base + query + '&scope=functions'), api(base), api(base + '?scope=functions'), api(`sites/${SITE_ID}/snippets`),
    ]);
    assert(Array.isArray(snippets), 'Site snippet configuration unavailable.');
    const siteFields = ['custom_domain', 'domain_aliases', 'force_ssl', 'processing_settings', 'sso_login', 'password'];
    return { ...environmentFor({ site: siteEnv, siteFunctions, shared, sharedFunctions, buildSettings: site.build_settings }),
      snippetsSHA256: fingerprint(snippets), siteConfigurationSHA256: fingerprint(Object.fromEntries(siteFields.filter(k => Object.hasOwn(site, k)).map(k => [k, site[k]]))) };
  }
  async function assertBaseline() {
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected, 'Production changed; capture and review a new candidate.');
    assert.equal(site.published_deploy.locked, true, 'Production lock changed.');
    const current = await deploy(expected);
    assert.equal(current.state, 'ready'); assert.equal(current.locked, true);
    compareBackend(current, state.baseline.deploy);
    same(sorted(current.available_functions, 'n'), sorted(state.baseline.deploy.available_functions, 'n'), 'Complete current backend records');
    same(await inventory(expected), state.baseline.files, 'Current complete static inventory');
    same(await protectedEnvironment(site), state.baseline.environment, 'Protected settings/environment/snippets');
  }
  async function preserveCandidate() {
    const d = await deploy(state.id);
    assert.equal(d.state, 'ready'); validateCandidateIdentity(d, state, sourceCommit);
    if (mode !== 'candidate') assert(state.newFunctionRecord, 'Candidate quote provider record must be verified and pinned first.');
    const newRecord = comparePreservedBackend(d, state.baseline.deploy, state.referenceFunction, prepared.manifest, state.newFunctionRecord);
    same(await inventory(state.id), state.files, 'Complete candidate static inventory');
    same(await protectedEnvironment(await api(`sites/${SITE_ID}`)), state.baseline.environment, 'Protected settings/environment/snippets');
    if (!state.newFunctionRecord) { state.newFunctionRecord = newRecord; await writeRecord('state', state); }
    return d;
  }
  async function getPublic(origin, pathname) {
    assert(origin === 'https://tree-token.xyz' || origin === originFor(state.id), 'Unapproved public check origin.');
    return requestBytes(new URL(pathname, origin), { method: 'GET', timeoutMs: 30000, headers: { 'Cache-Control': 'no-cache' } });
  }
  async function verifyDelivery(origin) {
    for (const [p, digest] of Object.entries(overlays)) {
      const pathname = p === HTML_PATH ? PUBLIC_PATH : p;
      const response = await getPublic(origin, pathname);
      assert.equal(response.status, 200, 'Preview delivery failed: ' + pathname);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected preview content type.');
      const bytes = response.bytes;
      assert.equal(sha(p === HTML_PATH ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served preview bytes differ: ' + p);
    }
    for (const protectedPath of PROTECTED_STATIC_PATHS) {
      const delivered = await getPublic(origin, protectedPath === HTML_PATH ? PUBLIC_PATH : protectedPath);
      assert.equal(delivered.status, 200);
      const digest = state.baseline.files[protectedPath];
      assert.equal(sha(protectedPath === HTML_PATH ? storedPlayHTML(delivered.bytes, digest) : delivered.bytes), digest,
        'Protected wallet, controller, builder or presentation bytes changed: ' + protectedPath);
    }
    const invalid = await getPublic(origin, API_PATH + '?tokenIn=invalid&tokenOut=invalid&amountIn=1');
    assert.equal(invalid.status, 400, 'Invalid quote requests must fail closed.');
    const invalidBody = JSON.parse(invalid.bytes.toString('utf8')); assert.equal(invalidBody.status, 'error');
    const samples = [];
    for (const request of [{ tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000' }, { tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000' }]) {
      const params = new URLSearchParams({ mode: 'automatic', ...request, slippageBps: '100' });
      const response = await getPublic(origin, API_PATH + '?' + params);
      assert.equal(response.status, 200, 'A read-only live quote request failed.');
      assert(/application\/json/i.test(response.headers.get('content-type') || ''), 'Quote route did not return JSON.');
      const quote = JSON.parse(response.bytes.toString('utf8'));
      samples.push({ ...request, ...validateAutomaticQuote(quote, request) });
    }
    const comparisonQuery = new URLSearchParams({ tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000', slippageBps: '100' });
    const comparison = await getPublic(origin, API_PATH + '?' + comparisonQuery);
    assert.equal(comparison.status, 200, 'Legacy comparison route failed.');
    const comparisonQuote = JSON.parse(comparison.bytes.toString('utf8'));
    assert.equal(comparisonQuote.schemaVersion, 1);
    assert(comparisonQuote.baseline && BigInt(comparisonQuote.baseline.amountOut) > 0n, 'Legacy comparison baseline unavailable.');
    same(comparisonQuote.policies.map(p => p.minVisibleBps).sort((a, b) => a - b), [500, 1000], 'Legacy comparison policies');
    const testQuery = new URLSearchParams({ mode: 'wallet-test', tokenIn: TREE, tokenOut: SUI,
      amountIn: WALLET_TEST_EXECUTION.amountIn, slippageBps: '100' });
    const testResponse = await getPublic(origin, API_PATH + '?' + testQuery);
    assert.equal(testResponse.status, 200, 'The read-only small-test quote request failed.');
    assert(/application\/json/i.test(testResponse.headers.get('content-type') || ''), 'Wallet-test quote route did not return JSON.');
    const walletTestQuote = validateWalletTestResponse(JSON.parse(testResponse.bytes.toString('utf8')));
    return { checkedAt: new Date().toISOString(), origin, assetsMatched: true, invalidQuoteRejected: true, samples,
      walletTestQuote, legacyComparisonPreserved: true, methodsUsed: ['GET'], walletConnected: false,
      signatureRequested: false, swapSubmitted: false };
  }

  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect or verify it rather than creating another.');
    await waitForAllBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true); existingQuoteFunction(baseline);
    assert.equal(baseline.available_functions.length, 63, 'Review a changed current function inventory.');
    assert.equal(baseline.function_schedules.length, 5, 'Review changed schedules.');
    const originalFiles = await inventory(expected);
    assert.equal(Object.keys(originalFiles).length, 854, 'Review a changed current static inventory.');
    const files = assembleFiles(originalFiles, overlays), referenceFunction = structuredClone(existingQuoteFunction(baseline));
    assert.equal(Object.keys(files).length, 854, 'This release preserves the existing static inventory without additions.');
    // The preview uses the already-reviewed wallet interface; never replace it.
    for (const p of PROTECTED_STATIC_PATHS)
      assert.equal(originalFiles[p], sha(await fs.readFile(path.join(ROOT, p.slice(1)))), 'Protected wallet, controller, builder or presentation source differs: ' + p);
    assert(process.env.TREE_BUY_SPLIT_EVIDENCE_FILE, 'Supply freshly collected read-only directional routing evidence.');
    const prepareAcceptanceEvidence = JSON.parse(await fs.readFile(process.env.TREE_BUY_SPLIT_EVIDENCE_FILE, 'utf8'));
    const prepareAcceptanceValidation = validateFreshAcceptanceEvidence(prepareAcceptanceEvidence);
    assert.equal(prepareAcceptanceEvidence.owner, acceptanceEvidence.owner, 'Fresh validation must use the reviewed public owner.');
    assert(process.env.TREE_BUY_SPLIT_SELL_EVIDENCE_FILE, 'Supply freshly collected unchanged sell-controller regression evidence.');
    const prepareSellRegressionEvidence = JSON.parse(await fs.readFile(process.env.TREE_BUY_SPLIT_SELL_EVIDENCE_FILE, 'utf8'));
    const prepareSellRegressionValidation = validateFreshSellRegressionEvidence(prepareSellRegressionEvidence);
    assert.equal(prepareSellRegressionEvidence.owner, acceptanceEvidence.owner, 'Fresh sell regression must use the reviewed public owner.');
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, acceptanceEvidenceSHA256, acceptanceValidation,
      prepareAcceptanceEvidence, prepareAcceptanceEvidenceSHA256: fingerprint(prepareAcceptanceEvidence), prepareAcceptanceValidation,
      sellRegressionEvidenceSHA256, sellRegressionValidation, prepareSellRegressionEvidence,
      prepareSellRegressionEvidenceSHA256: fingerprint(prepareSellRegressionEvidence), prepareSellRegressionValidation,
      overlays, files, referenceFunction, newFunctionRecord: null,
      preparedPackage: prepared.manifest, preparedPackageSHA256: fingerprint(prepared.manifest),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    const requestStartedAt = new Date().toISOString();
    const combined = { ...baseline, available_functions: baseline.available_functions.map(fn => fn.n === FUNCTION_NAME
      ? { ...referenceFunction, d: prepared.manifest.sha256, s: prepared.manifest.bytes } : fn) };
    const title = `TREE buy split preview source ${sourceCommit}`;
    const d = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(title)}`, 'POST', {
      files, functions: Object.fromEntries(combined.available_functions.map(f => [f.n, f.d])), functions_config: functionsConfig(combined),
      function_schedules: baseline.function_schedules, draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit,
    });
    Object.assign(state, { id: d.id, createdAt: d.created_at, requestStartedAt });
    await writeRecord('state', state);
    validateCandidateIdentity(d, state, sourceCommit); validateUploadRequirements(d, overlays, prepared.manifest, originalFiles);
    for (const hash of d.required) {
      const p = Object.keys(changes).find(p => overlays[p] === hash && overlays[p] !== originalFiles[p]);
      assert(p, 'Unexpected static upload.'); await api(`deploys/${d.id}/files/${p.slice(1)}`, 'PUT', changes[p], true);
    }
    if (d.required_functions.length) await api(`deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream`, 'PUT', prepared.bytes, true);
  } else state = await readRecord('state');

  assert.equal(state.schemaVersion, 1); assert.equal(state.sourceCommit, sourceCommit); assert.equal(state.sourceSHA256, sourceSHA256, 'Release source bytes changed.');
  assert.equal(state.acceptanceEvidenceSHA256, acceptanceEvidenceSHA256, 'Checked acceptance evidence changed.');
  same(state.acceptanceValidation, acceptanceValidation, 'Checked acceptance summary');
  assert.equal(state.prepareAcceptanceEvidenceSHA256, fingerprint(state.prepareAcceptanceEvidence), 'Fresh prepare acceptance evidence changed.');
  same(state.prepareAcceptanceValidation, validateAcceptanceEvidence(state.prepareAcceptanceEvidence), 'Prepared acceptance summary');
  assert.equal(state.prepareAcceptanceEvidence.owner, acceptanceEvidence.owner, 'Prepared acceptance owner changed.');
  assert.equal(state.sellRegressionEvidenceSHA256, sellRegressionEvidenceSHA256, 'Checked sell-regression evidence changed.');
  same(state.sellRegressionValidation, sellRegressionValidation, 'Checked sell-regression summary');
  assert.equal(state.prepareSellRegressionEvidenceSHA256, fingerprint(state.prepareSellRegressionEvidence), 'Fresh prepare sell-regression evidence changed.');
  same(state.prepareSellRegressionValidation, validateSellRegressionEvidence(state.prepareSellRegressionEvidence), 'Prepared sell-regression summary');
  assert.equal(state.prepareSellRegressionEvidence.owner, acceptanceEvidence.owner, 'Prepared sell-regression owner changed.');
  assert.equal(state.baseline.deploy.id, expected); same(state.overlays, overlays, 'Reviewed preview overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete buy-split release plan');
  same(state.referenceFunction, existingQuoteFunction(state.baseline.deploy), 'Captured preview quote package');
  same(state.preparedPackage, prepared.manifest, 'Exact prepared quote package artifact');
  assert.equal(state.preparedPackageSHA256, fingerprint(prepared.manifest));
  if (mode === 'publish' || mode === 'audit') assert(safeId(process.env.EXPECTED_CANDIDATE), 'Explicit reviewed candidate ID is required.');
  if (process.env.EXPECTED_CANDIDATE) assert.equal(state.id, process.env.EXPECTED_CANDIDATE);
  let d;
  for (let attempt = 0; attempt < 60; attempt++) {
    d = await deploy(state.id); if (d.state === 'ready') break;
    assert(!['error', 'rejected', 'canceled'].includes(d.state), 'Candidate failed.'); await pause(1000);
  }
  assert.equal(d.state, 'ready', 'Candidate did not become ready.'); await preserveCandidate();
  if (mode === 'candidate') await assertBaseline();
  if (mode === 'verify') {
    await waitForAllBuilds(api, state.id); await assertBaseline();
    assert(!d.published_at, 'Candidate was already published; use read-only audit.');
    state.technicalReview = await verifyDelivery(originFor(state.id));
    await preserveCandidate(); await assertBaseline();
    state.technicalVerifiedAt = new Date().toISOString(); await writeRecord('state', state);
  }
  if (mode === 'publish' || mode === 'audit') {
    assert(state.technicalVerifiedAt && state.technicalReview, 'Technical verification must finish before publication.');
    assert(process.env.TREE_BUY_SPLIT_REVIEW_FILE, 'Supply the actual candidate browser review.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_BUY_SPLIT_REVIEW_FILE, 'utf8'));
    validateBrowserReview(review, state); state.browserReviewSHA256 = fingerprint(review);
    if (mode === 'publish') {
      await waitForAllBuilds(api, state.id); await assertBaseline();
      d = await preserveCandidate(); assert(!d.published_at, 'Candidate already published; use read-only audit.');
      state.prepublicationReview = await verifyDelivery(originFor(state.id));
      await assertBaseline(); await writeRecord('state', state);
      assert.equal((await activeDeploys(api, state.id)).length, 0, 'A deployment queued during verification; wait and reverify before publishing.');
      // The sole publication operation, bound to this verified new candidate.
      // No unlock, restore, site-settings write or publication-phase upload exists.
      await api(`deploys/${state.id}/lock`, 'POST');
    }
    const published = await api(`sites/${SITE_ID}`);
    assert.equal(published.published_deploy?.id, state.id); assert.equal(published.published_deploy.locked, true);
    d = await preserveCandidate(); assert.equal(d.locked, true);
    state.canonicalReview = await verifyDelivery('https://tree-token.xyz');
    const finalSite = await api(`sites/${SITE_ID}`);
    assert.equal(finalSite.published_deploy.id, state.id); assert.equal(finalSite.published_deploy.locked, true);
    await preserveCandidate(); state.publishedAt = d.published_at; await writeRecord('state', state);
  }
  const replacedPaths = REPLACED_PATHS.filter(p => state.files[p] !== state.baseline.files[p]);
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(), sourceCommit, sourceSHA256,
    acceptanceEvidenceSHA256, acceptanceValidation, prepareAcceptanceEvidenceSHA256: state.prepareAcceptanceEvidenceSHA256,
    prepareAcceptanceValidation: state.prepareAcceptanceValidation,
    sellRegressionEvidenceSHA256, sellRegressionValidation,
    prepareSellRegressionEvidenceSHA256: state.prepareSellRegressionEvidenceSHA256,
    prepareSellRegressionValidation: state.prepareSellRegressionValidation,
    candidateId: state.id, baselineId: expected, url: originFor(state.id) + PUBLIC_PATH, canonicalUrl: 'https://tree-token.xyz' + PUBLIC_PATH,
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).length - replacedPaths.length,
    changedExistingPaths: replacedPaths, addedPaths: ADDED_PATHS, functionsPreserved: state.baseline.deploy.available_functions.length - 1,
    functionsTotal: d.available_functions.length, changedFunctions: [FUNCTION_NAME], addedFunctions: [],
    preparedPackageSHA256: state.preparedPackageSHA256, preparedFunction: { sha256: prepared.manifest.sha256,
      bytes: prepared.manifest.bytes, sourceCommit, protectedSourceCommit: PROTECTED_SOURCE_COMMIT },
    newFunctionRecord: state.newFunctionRecord,
    schedulesPreserved: d.function_schedules.length, completeUnrelatedBackendRecordsPreserved: true,
    previewFunctionRuntimeConfigurationPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    technicalReview: state.technicalReview || null, canonicalReview: state.canonicalReview || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit', walletConnected: false, signatureRequested: false, swapSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.',
      'The endpoint supplies a bounded route shortlist without claiming gas ranking. Actual-owner checked simulations compare gas in the browser; release endpoint checks make GET requests only and do not connect a wallet, sign or submit a swap.',
      'Automatic buys require two through six eligible route families before and after measured TREE-per-total-SUI comparison; sells retain one through six and net-SUI comparison. The unchanged 0.5% output-loss limit excludes gas; this release adds no gas-spend cap or global-optimum claim.',
      'Buy execution is not enabled. The unchanged executable test retains only the fixed user-approved 10,000 TREE sell and direct Cetus protections, checked review, separate approval and receipt recovery.',
      'Candidate browser review verifies the off-canonical execution block. Canonical user wallet approval and third-party indexing require separate observed evidence.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
