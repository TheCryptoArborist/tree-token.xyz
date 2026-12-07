// Permit the gas-selected direct Cetus winner in the existing exact 10,000 TREE test.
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
import { PACKAGE_SOURCE_PATHS, PROTECTED_SOURCE_COMMIT, readPreparedPackage } from './package-tree-wallet-eligibility-preview.mjs';
// Reuse the already-reviewed pure guards; its historical release pins stay intact.
import { validateInventory, validatePreviewSources, validateUploadRequirements,
  validateBrowserReview as validateGasBrowserReview, validateAutomaticQuote,
  validateGasCandidates, validateRouteAllocation, requestBytes } from './release-tree-gas-swap-preview.mjs';

export { SITE_ID, ACCOUNT_ID };
export const REVIEWED_BASELINE = '6b1414cec350b480de7ececf';
export const FUNCTION_NAME = 'tree-swap-plan';
export const CURRENT_QUOTE_DIGEST = '5ccfa6d2214186663dcb5412b205298ee28a1fdb019a1f4854c2b7d8c972b49d';
export const API_PATH = '/api/tree-swap-plan';
export const PUBLIC_PATH = '/dapp/swap-preview/';
export const REVIEW_PATH = 'docs/tree-wallet-eligibility-preview-validation.json';
export const DELIVERY_SOURCES = {
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/tree-swap-test.js': 'dapp/tree-swap-test.js',
};
export const ADDED_PATHS = [];
export const REPLACED_PATHS = Object.keys(DELIVERY_SOURCES);
export const PROTECTED_STATIC_PATHS = ['/scripts/wallet.js', '/dapp/tree-split-transaction.js',
  '/dapp/tree-gas-routing.js', '/dapp/swap-preview/index.html', '/dapp/swap-preview/styles.css'];
const FEATURE_TESTS = ['tests/tree-broad-aggregation.test.ts', 'tests/tree-automatic-routing.test.ts',
  'tests/tree-split-planner.test.ts', 'tests/tree-wallet-test-routing.test.ts', 'tests/tree-swap-test.test.mjs',
  'tests/tree-swap-preview-ui.test.mjs', 'tests/tree-split-transaction.test.mjs',
  'tests/tree-split-quote-provider.test.ts', 'tests/tree-external-swap-quotes.test.ts',
  'tests/tree-gas-routing.test.mjs', 'tests/tree-gas-candidates.test.ts', 'tests/sti-preview-build.test.mjs'];
const TOOLING_SOURCES = ['scripts/package-tree-wallet-eligibility-preview.mjs', 'scripts/release-tree-wallet-eligibility-preview.mjs',
  'scripts/tree-wallet-eligibility-preview-control.mjs', 'tests/tree-wallet-eligibility-preview-release.test.mjs',
  'tests/tree-wallet-eligibility-preview-package.test.mjs', 'tests/tree-wallet-eligibility-preview-control.test.mjs',
  '.github/workflows/tree-wallet-eligibility-preview.yml'];
export const APPROVED_CHANGE_PATHS = [...Object.values(DELIVERY_SOURCES),
  'netlify/lib/tree-split-planner.ts',
  ...FEATURE_TESTS, ...TOOLING_SOURCES, 'scripts/validate-tree-wallet-test.mjs',
  '.github/workflows/verify-tree-swap-preview.yml',
  'docs/tree-wallet-eligibility-validation-20261205.json', 'docs/tree-wallet-eligibility-preview.md', 'docs/tree-wallet-test-preview.md'];
export const SOURCE_PATHS = [...Object.values(DELIVERY_SOURCES), ...PACKAGE_SOURCE_PATHS,
  ...FEATURE_TESTS, ...TOOLING_SOURCES, ...PROTECTED_STATIC_PATHS.map(p => p.slice(1)),
  'scripts/validate-tree-wallet-test.mjs', 'scripts/build-feature-preview.mjs', 'docs/tree-wallet-eligibility-validation-20261205.json',
  '.github/workflows/verify-tree-swap-preview.yml',
  'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
  'production/tree-gas-swap-preview-release-20261205.json',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs'];

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-wallet-eligibility-preview');
const HTML_PATH = '/dapp/swap-preview/index.html';
const CHANGED_PATHS = Object.keys(DELIVERY_SOURCES);
const DEPENDENCIES = ['/scripts/wallet.js', '/assets/tree-command-logo-v2-512.png',
  '/assets/sui-token.svg', '/assets/tree-token.png', '/dapp/tree-split-transaction.js',
  '/dapp/tree-gas-routing.js', '/dapp/swap-preview/index.html', '/dapp/swap-preview/styles.css'];
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
export const WALLET_TEST_EXECUTION = Object.freeze({ id: 'tree-sell-10000-v1', chain: 'sui:mainnet',
  amountIn: '10000000000', requiredPool: '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355',
  requiresWalletApproval: true });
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
  same(Object.keys(overlays).sort(), [...CHANGED_PATHS].sort(), 'Exact wallet-eligibility delivery allowlist');
  for (const p of REPLACED_PATHS) {
    assert(Object.hasOwn(baseline, p), 'An existing preview file is missing: ' + p);
  }
  for (const p of REPLACED_PATHS) assert.notEqual(overlays[p], baseline[p], 'Required eligibility implementation must change: ' + p);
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
  assert.notEqual(pack.sha256, referenceFunction.d, 'The reviewed eligibility quote package must replace the old package.');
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
  assert.equal(deploy.title, `TREE wallet eligibility preview source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)), 'Invalid candidate creation evidence.');
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000, 'Refusing a candidate older than this request.');
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at), 'The candidate predates the production baseline.');
}

export function validateBrowserReview(review, state, now = Date.now()) {
  validateGasBrowserReview(review, state, now);
  assert.equal(review.checks?.boundedTestScope, true, 'Confirm the unchanged exact-10,000-TREE approval scope.');
}

export function validateWalletTestQuote(quote, now = Date.now()) {
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  const request = { tokenIn: TREE, tokenOut: SUI, amountIn: WALLET_TEST_EXECUTION.amountIn };
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Wallet-test request mismatch: ' + key);
  assert.equal(quote.decimalsIn, 6); assert.equal(quote.decimalsOut, 9); assert.equal(quote.slippageBps, 100);
  same(quote.execution, WALLET_TEST_EXECUTION, 'Exact wallet-approved small-test execution contract');
  same(quote.policy, { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
    maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false }, 'Fixed wallet-test visibility policy');
  const plan = quote.selectedPlan;
  assert(plan && ['direct', 'split'].includes(plan.type), 'The wallet test requires a complete eligible allocation.');
  for (const [key, value] of Object.entries(request)) assert.equal(plan[key], value, 'Wallet-test plan mismatch: ' + key);
  assert.equal(plan.slippageBps, 100); assert.equal(plan.minVisibleBps, 500);
  assert(BigInt(plan.amountOut) > 0n && BigInt(plan.minAmountOut) > 0n && BigInt(plan.minAmountOut) <= BigInt(plan.amountOut));
  assert(BigInt(quote.baselineAmountOut) > 0n && BigInt(plan.amountOut) * 10000n >= BigInt(quote.baselineAmountOut) * 9950n,
    'The wallet-test quote exceeds the fixed pre-gas output-loss limit.');
  const { amountIn, cetusInput, cetusOutput, visibleInput, meaningfulSui } = validateRouteAllocation(plan, request, 1);
  if (plan.legs.length === 1) {
    const leg = plan.legs[0];
    assert(leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === WALLET_TEST_EXECUTION.requiredPool
      && leg.executionKind === 'cetus-direct' && leg.aToB === true && leg.coinAType === TREE && leg.coinBType === SUI,
      'A one-route test must use the correct direct Cetus TREE/SUI pool.');
  }
  assert(cetusInput * 10000n >= amountIn * 500n, 'The small test requires at least 5% input through direct Cetus TREE/SUI.');
  assert(cetusOutput >= 10000000n, 'The small test requires at least 0.01 SUI from its direct Cetus route.');
  assert(meaningfulSui >= 10000000n, 'The small test requires meaningful indexed TREE/SUI output.');
  assert.equal(plan.visibleAmountIn, visibleInput.toString(), 'Invalid visible input accounting.');
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  const generatedAt = Date.parse(quote.generatedAt), expiresAt = Date.parse(quote.expiresAt);
  assert(Number.isFinite(generatedAt) && Number.isFinite(expiresAt) && generatedAt <= now + 1000
    && expiresAt > now && expiresAt <= generatedAt + 30000, 'The small-test quote must be fresh.');
  assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
  const gas = validateGasCandidates(quote, request);
  return { ...request, amountOut: plan.amountOut, minAmountOut: plan.minAmountOut,
    cetusAmountIn: cetusInput.toString(), cetusAmountOut: cetusOutput.toString(), executionId: quote.execution.id,
    selectedRoutes: plan.legs.length, maxParallelLegs: quote.search.maxParallelLegs,
    ...gas, generatedAt: quote.generatedAt, expiresAt: quote.expiresAt, quoteOnly: true };
}

export function validateWalletTestResponse(quote, now = Date.now()) {
  if (quote.status === 'ok') return { status: 'ok', ...validateWalletTestQuote(quote, now) };
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'unavailable');
  const request = { tokenIn: TREE, tokenOut: SUI, amountIn: WALLET_TEST_EXECUTION.amountIn };
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Unavailable wallet-test request differs: ' + key);
  assert.equal(quote.decimalsIn, 6); assert.equal(quote.decimalsOut, 9); assert.equal(quote.slippageBps, 100);
  same(quote.execution, WALLET_TEST_EXECUTION, 'Exact unavailable wallet-test execution contract');
  same(quote.policy, { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
    maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false }, 'Unavailable wallet-test policy');
  assert.equal(quote.selectedPlan, null, 'An unavailable wallet-test response must not expose an executable selection.');
  assert(typeof quote.reason === 'string' && quote.reason.length > 0, 'Explain why the legacy gross winner is unavailable for the bounded test.');
  const generatedAt = Date.parse(quote.generatedAt), expiresAt = Date.parse(quote.expiresAt);
  assert(Number.isFinite(generatedAt) && Number.isFinite(expiresAt) && generatedAt <= now + 1000
    && expiresAt > now && expiresAt <= generatedAt + 30000, 'The unavailable test response must be fresh.');
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  const gas = validateGasCandidates(quote, request, true);
  return { ...request, status: 'unavailable', reason: quote.reason, ...gas,
    executionId: quote.execution.id, generatedAt: quote.generatedAt, expiresAt: quote.expiresAt,
    quoteOnly: true, executableSelection: false };
}

export function validateAcceptanceEvidence(report) {
  assert.equal(report.schemaVersion, 1); assert.equal(report.classification, 'READ_ONLY_BOUNDED_TEST_PREPARATION');
  assert.equal(report.success, true); assert.equal(report.gasAware, true); assert.equal(report.network, 'mainnet');
  assert.equal(report.sdk?.package, '@mysten/sui'); assert.equal(report.sdk?.version, '2.23.1');
  assert.equal(report.walletConnected, false); assert.equal(report.signed, false); assert.equal(report.submitted, false);
  assert.equal(report.checksEnabled, true);
  assert(typeof report.owner === 'string' && /^0x[0-9a-f]{64}$/i.test(report.owner) && !/^0x0+$/i.test(report.owner),
    'A concrete public simulation owner is required.');
  same(report.forbiddenCalls, { sign: 0, execute: 0, locks: 0 }, 'No signing, execution or broadcast-lock calls');
  const collectedAt = Date.parse(report.collectedAt), completedAt = Date.parse(report.completedAt);
  assert(Number.isFinite(collectedAt) && Number.isFinite(completedAt) && completedAt >= collectedAt, 'Invalid acceptance collection interval.');
  const quote = report.quote, checked = validateWalletTestQuote(quote, completedAt);
  same(report.policy, quote.policy, 'Recorded bounded policy'); same(report.execution, WALLET_TEST_EXECUTION, 'Recorded execution scope');
  const comparison = report.gasComparison, summary = comparison?.summary, candidates = comparison?.candidates;
  assert(summary && Array.isArray(candidates) && candidates.length >= 1 && candidates.length <= 8, 'Missing bounded gas comparison.');
  assert.equal(summary.method, 'checked-owner-shortlist'); assert.equal(summary.objective, 'net-sui-output');
  assert.equal(summary.complete, true); assert.equal(summary.globalOptimumClaimed, false); assert.equal(summary.failedCount, 0);
  assert.equal(summary.candidateCount, candidates.length); assert.equal(summary.measuredCount, candidates.length);
  assert.equal(candidates.length, quote.gasCandidates.length); assert.equal(report.checkedSimulationCount, candidates.length + 1);
  same(comparison.warnings, [], 'Complete gas comparison warnings');
  const quoted = new Map(quote.gasCandidates.map(plan => [plan.id, plan]));
  const measured = new Map();
  for (const candidate of candidates) {
    assert(typeof candidate.planId === 'string' && !measured.has(candidate.planId) && quoted.has(candidate.planId), 'Invalid measured candidate identity.');
    assert.equal(candidate.status, 'measured', 'All acceptance candidates must pass checked simulation.');
    const plan = quoted.get(candidate.planId);
    assert.equal(candidate.routeCount, plan.legs.length); assert.equal(candidate.quotedAmountOut, plan.amountOut);
    assert(typeof candidate.simulatedAmountOut === 'string' && /^\d+$/.test(candidate.simulatedAmountOut) && BigInt(candidate.simulatedAmountOut) > 0n);
    assert(typeof candidate.gasCost === 'string' && /^-?\d+$/.test(candidate.gasCost));
    assert.equal(candidate.netSuiOutput, (BigInt(candidate.simulatedAmountOut) - BigInt(candidate.gasCost)).toString());
    assert.equal(candidate.totalSuiCost, null); measured.set(candidate.planId, candidate);
  }
  assert(measured.has(summary.originalPlanId)); assert.equal(comparison.sourceGrossPlan?.id, summary.originalPlanId);
  assert.equal(summary.selectedPlanId, quote.selectedPlan.id);
  const winner = measured.get(summary.selectedPlanId); assert(winner, 'The prepared winner must have been measured.');
  for (const candidate of candidates)
    assert(BigInt(winner.netSuiOutput) >= BigInt(candidate.netSuiOutput), 'Preparation substituted a worse candidate for the measured winner.');
  assert.equal(summary.gasCost, winner.gasCost); assert.equal(summary.netSuiOutput, winner.netSuiOutput);
  assert.equal(summary.expiresAt, quote.expiresAt);
  const comparedAt = Date.parse(summary.comparedAt);
  assert(Number.isFinite(comparedAt) && comparedAt >= Date.parse(quote.generatedAt) && comparedAt <= completedAt);
  const handoff = report.handoff, bytes = report.bytes, review = report.review, simulation = report.simulation;
  assert.equal(handoff?.exactWinningBytes, true); assert.equal(handoff?.handleConsumedOnce, true);
  assert.equal(handoff?.sourceQuoteExpiryPreserved, true); assert.equal(handoff?.selectedPlanId, quote.selectedPlan.id);
  assert.equal(handoff?.selectedRouteCount, quote.selectedPlan.legs.length);
  assert(typeof bytes?.sha256 === 'string' && /^[a-f0-9]{64}$/.test(bytes.sha256));
  assert.equal(handoff.comparisonBytesSHA256, bytes.sha256); assert.equal(handoff.reviewBytesSHA256, bytes.sha256);
  assert.equal(bytes.fullByteRoundTripEqual, true); assert.equal(bytes.signed, false); assert.equal(bytes.submitted, false);
  assert(Number.isSafeInteger(bytes.length) && bytes.length > 0);
  assert(typeof review?.digest === 'string' && review.digest.length > 0); assert.equal(bytes.reviewedDigest, review.digest);
  assert.equal(review.owner, report.owner); assert.equal(review.chain, 'sui:mainnet'); assert.equal(review.amountIn, WALLET_TEST_EXECUTION.amountIn);
  assert.equal(review.expectedAmountOut, winner.simulatedAmountOut); assert.equal(review.minAmountOut, quote.selectedPlan.minAmountOut);
  assert.equal(review.gasEstimate, winner.gasCost); assert.equal(review.expiresAt, quote.expiresAt);
  same(review.plan, quote.selectedPlan, 'Exact prepared gas-selected plan');
  same(review.policy, quote.policy, 'Prepared policy'); same(review.execution, WALLET_TEST_EXECUTION, 'Prepared execution contract');
  assert.equal(simulation?.success, true); assert.equal(simulation?.checksEnabled, true);
  assert.equal(simulation.simulatedSender, report.owner); assert.equal(simulation.simulatedGasOwner, report.owner);
  assert.equal(simulation.amountIn, WALLET_TEST_EXECUTION.amountIn); assert.equal(simulation.amountOut, winner.simulatedAmountOut);
  assert.equal(simulation.minAmountOut, quote.selectedPlan.minAmountOut); assert.equal(simulation.gasCost, winner.gasCost);
  assert.equal(simulation.gasBudget, review.gasBudget); assert.equal(simulation.quoteDifferenceRaw, '0');
  const cetusLeg = quote.selectedPlan.legs.find(leg => leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === WALLET_TEST_EXECUTION.requiredPool);
  assert(cetusLeg); const event = simulation.directCetusEvent;
  assert.equal(event?.eventType, '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent');
  assert.equal(event.sender, report.owner); assert.equal(event.json?.pool, WALLET_TEST_EXECUTION.requiredPool);
  assert.equal(event.json.atob, true); assert.equal(event.json.amount_in, cetusLeg.amountIn); assert.equal(event.json.amount_out, cetusLeg.amountOut);
  return { classification: report.classification, sdkVersion: report.sdk.version, owner: report.owner,
    gasAware: true, checkedSimulationCount: report.checkedSimulationCount, measuredCandidates: candidates.length,
    selectedPlanId: quote.selectedPlan.id, selectedRoutes: checked.selectedRoutes, amountOut: simulation.amountOut,
    gasCost: simulation.gasCost, transactionSHA256: bytes.sha256, collectedAt: report.collectedAt, completedAt: report.completedAt,
    signed: false, submitted: false };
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
  const acceptanceEvidence = JSON.parse(await fs.readFile(path.join(ROOT, 'docs/tree-wallet-eligibility-validation-20261205.json'), 'utf8'));
  const acceptanceValidation = validateAcceptanceEvidence(acceptanceEvidence), acceptanceEvidenceSHA256 = fingerprint(acceptanceEvidence);
  const prepared = await readPreparedPackage(sourceCommit);
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES).map(async ([p, source]) => {
    const file = path.join(ROOT, source), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular committed preview sources are required.');
    return [p, await fs.readFile(file)];
  })));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  validatePreviewSources(await fs.readFile(path.join(ROOT, HTML_PATH.slice(1)), 'utf8'), changes['/dapp/swap-preview/app.js'].toString('utf8'),
    changes['/dapp/tree-swap-test.js'].toString('utf8'), await fs.readFile(path.join(ROOT, 'dapp/tree-split-transaction.js'), 'utf8'),
    await fs.readFile(path.join(ROOT, 'dapp/tree-gas-routing.js'), 'utf8'));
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
        'Protected wallet, builder, gas module or presentation bytes changed: ' + protectedPath);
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
      assert.equal(originalFiles[p], sha(await fs.readFile(path.join(ROOT, p.slice(1)))), 'Protected wallet, builder, gas module or presentation source differs: ' + p);
    assert(process.env.TREE_WALLET_ELIGIBILITY_EVIDENCE_FILE, 'Supply freshly collected read-only gas-to-controller acceptance evidence.');
    const prepareAcceptanceEvidence = JSON.parse(await fs.readFile(process.env.TREE_WALLET_ELIGIBILITY_EVIDENCE_FILE, 'utf8'));
    const prepareAcceptanceValidation = validateFreshAcceptanceEvidence(prepareAcceptanceEvidence);
    assert.equal(prepareAcceptanceEvidence.owner, acceptanceEvidence.owner, 'Fresh validation must use the reviewed public owner.');
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, acceptanceEvidenceSHA256, acceptanceValidation,
      prepareAcceptanceEvidence, prepareAcceptanceEvidenceSHA256: fingerprint(prepareAcceptanceEvidence), prepareAcceptanceValidation,
      overlays, files, referenceFunction, newFunctionRecord: null,
      preparedPackage: prepared.manifest, preparedPackageSHA256: fingerprint(prepared.manifest),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    const requestStartedAt = new Date().toISOString();
    const combined = { ...baseline, available_functions: baseline.available_functions.map(fn => fn.n === FUNCTION_NAME
      ? { ...referenceFunction, d: prepared.manifest.sha256, s: prepared.manifest.bytes } : fn) };
    const title = `TREE wallet eligibility preview source ${sourceCommit}`;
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
  assert.equal(state.baseline.deploy.id, expected); same(state.overlays, overlays, 'Reviewed preview overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete wallet-eligibility release plan');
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
    assert(process.env.TREE_WALLET_ELIGIBILITY_REVIEW_FILE, 'Supply the actual candidate browser review.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_WALLET_ELIGIBILITY_REVIEW_FILE, 'utf8'));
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
      'The executable test retains the fixed user-approved 10,000 TREE sell and direct Cetus protections after gas comparison. It permits the correct direct Cetus singleton or an eligible two-to-six-route split without substituting a worse plan.',
      'Candidate browser review verifies the off-canonical execution block. Canonical user wallet approval and third-party indexing require separate observed evidence.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
