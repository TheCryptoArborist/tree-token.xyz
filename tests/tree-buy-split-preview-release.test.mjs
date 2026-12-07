import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, REPLACED_PATHS, PROTECTED_STATIC_PATHS, SOURCE_PATHS, WALLET_TEST_EXECUTION,
  assembleFiles, validateSourceScope, existingQuoteFunction, comparePreservedBackend,
  validateCandidateIdentity, validateBrowserReview, validateAutomaticQuote, validateGasCandidates, BUY_POLICY, SELL_POLICY,
  validateAcceptanceEvidence, validateFreshAcceptanceEvidence, validateSellRegressionEvidence, validateFreshSellRegressionEvidence,
} from '../scripts/release-tree-buy-split-preview.mjs';

const evidence = JSON.parse(readFileSync(new URL('../docs/tree-buy-split-validation-20261205.json', import.meta.url), 'utf8'));
const sellEvidence = JSON.parse(readFileSync(new URL('../docs/tree-buy-split-sell-regression-20261205.json', import.meta.url), 'utf8'));
const inventory = JSON.parse(readFileSync(new URL('../production/tree-wallet-eligibility-preview-release-20261205.json', import.meta.url), 'utf8')).files;
const h = c => c.repeat(40), d = c => c.repeat(64), SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
const overlays = () => Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))]));

function quote(now, direction = 'buy', count = direction === 'buy' ? 2 : 1) {
  const buy = direction === 'buy';
  const result = structuredClone(evidence.results.find(r => r.direction === direction && r.amountIn === '10000000000').quote);
  const plan = result.selectedPlan;
  result.generatedAt = plan.generatedAt = new Date(now - 1000).toISOString();
  result.expiresAt = plan.expiresAt = new Date(now + 29000).toISOString();
  result.policy = structuredClone(buy ? BUY_POLICY : SELL_POLICY);
  result.baselineAmountOut = plan.amountOut = buy ? '1000000000000' : '260000000';
  plan.minAmountOut = buy ? '990000000000' : '257400000';
  plan.id = 'fixture-plan'; plan.type = count === 1 ? 'direct' : 'split';
  const template = sellEvidence.quote.selectedPlan.legs.find(leg => leg.venue === 'cetus');
  const cetus = { ...template, tokenIn: result.tokenIn, tokenOut: result.tokenOut, aToB: !buy,
    amountIn: '10000000000', amountOut: plan.amountOut, minAmountOut: plan.minAmountOut };
  plan.legs = [cetus]; plan.visibleAmountIn = plan.amountIn;
  if (count > 1) {
    const output = BigInt(plan.amountOut), min = BigInt(plan.minAmountOut), n = BigInt(count - 1);
    Object.assign(cetus, { amountIn: '1000000000', amountOut: (output / 10n).toString(), minAmountOut: (min / 10n).toString() });
    plan.visibleAmountIn = cetus.amountIn;
    plan.legs = Array.from({ length: count - 1 }, (_, i) => ({ ...cetus, id: 'other-' + i, venue: 'suidex',
      executionKind: 'suidex-v2', pairId: 'pool-' + i, poolIds: ['pool-' + i], amountIn: (9000000000n / n).toString(),
      amountOut: (output * 9n / 10n / n).toString(), minAmountOut: (min * 9n / 10n / n).toString() })).concat(cetus);
  }
  result.gasCandidates = [plan]; result.gasSearch.candidateCount = result.gasSearch.eligibleSubsets = 1;
  return result;
}
const requestFor = quote => ({ tokenIn: quote.tokenIn, tokenOut: quote.tokenOut, amountIn: quote.amountIn });

function fn(name) {
  return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-05T15:04:09Z',
    r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024,
    bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }],
    unfamiliarProviderField: { keep: true } };
}
function quoteFunction() { return { ...fn(FUNCTION_NAME), d: CURRENT_QUOTE_DIGEST, s: 2083316, p: 10,
  ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] }; }
function baseline() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
    created_at: '2026-12-05T15:04:09Z', available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), quoteFunction()],
    function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }],
    branch: 'main', context: 'production', functions_region: 'cmh', functions_region_overrides: [],
    database_branch_id: null, blobs_region: 'us-east-2', framework: '#static',
    edge_functions_present: false, server: null, database_migrations: { files: [] } };
}
const pack = () => ({ sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' });
function replacementQuote() { return { ...quoteFunction(), d: pack().sha256, s: pack().bytes,
  id: d('4'), oid: d('5'), a: '987654321098', c: '2026-12-05T17:00:01Z' }; }
function candidate() { return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-05T17:00:01Z',
  title: 'TREE buy split preview source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacementQuote()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T17:00:01Z',
  requestStartedAt: '2026-12-05T17:00:00Z', baseline: { deploy: baseline() } }; }

test('only the app and gas module replace two of 854 current paths without adding or removing assets', () => {
  const result = assembleFiles(inventory, overlays());
  assert.equal(Object.keys(result).length, 854);
  assert.deepEqual(Object.keys(inventory).filter(p => result[p] !== inventory[p]).sort(), [...REPLACED_PATHS].sort());
  assert.equal(Object.keys(inventory).filter(p => result[p] === inventory[p]).length, 852);
  assert.deepEqual(Object.keys(result).sort(), Object.keys(inventory).sort());
  for (const p of PROTECTED_STATIC_PATHS) assert.equal(result[p], inventory[p]);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/dapp/tree-swap-test.js': h('a') }), /allowlist/);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/unreviewed.js': h('a') }), /allowlist/);
  for (const p of Object.keys(DELIVERY_SOURCES)) {
    assert.throws(() => assembleFiles(inventory, { ...overlays(), [p]: inventory[p] }), /must change/);
    const changed = { ...inventory }; delete changed[p]; assert.throws(() => assembleFiles(changed, overlays()), /missing/);
  }
  const missing = { ...inventory }; delete missing['/dapp/tree-gas-routing.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /dependency is missing/);
});

test('source scope freezes historical tools, wallet execution, providers, dependencies and presentation', () => {
  validateSourceScope(['dapp/swap-preview/app.js', 'dapp/tree-gas-routing.js', 'netlify/lib/tree-split-planner.ts',
    'netlify/lib/tree-split-types.ts', 'scripts/validate-tree-buy-split.mjs', 'docs/tree-buy-split-preview.md',
    'docs/tree-buy-split-validation-20261205.json', 'docs/tree-buy-split-sell-regression-20261205.json',
    'tests/tree-wallet-test-routing.test.ts', '.github/workflows/verify-tree-swap-preview.yml']);
  for (const p of [...PROTECTED_STATIC_PATHS.map(p => p.slice(1)), 'scripts/validate-tree-wallet-test.mjs',
    'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
    'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
    'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
    'package.json', 'package-lock.json', 'netlify.toml', 'scripts/build-feature-preview.mjs'])
    assert.throws(() => validateSourceScope([p]), /outside this preview scope/);
  for (const p of ['scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
    'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
    'scripts/validate-tree-wallet-test.mjs', ...PROTECTED_STATIC_PATHS.map(p => p.slice(1))])
    assert(SOURCE_PATHS.includes(p), 'Reused helpers and protected bytes must be fingerprinted: ' + p);
  assert.equal(new Set(SOURCE_PATHS).size, SOURCE_PATHS.length);
});

test('only the replacement archive and allocation identity may change among complete backend records', () => {
  assert.deepEqual(existingQuoteFunction(baseline()), quoteFunction());
  comparePreservedBackend(candidate(), baseline(), quoteFunction(), pack());
  for (const change of [c => { c.available_functions[0].id = d('4'); }, c => { c.available_functions[0].unfamiliarProviderField.keep = false; },
    c => { c.available_functions.pop(); }, c => { c.available_functions.push(fn('extra')); },
    c => { c.available_functions[2].d = CURRENT_QUOTE_DIGEST; }, c => { c.available_functions[2].s++; },
    c => { c.available_functions[2].m = 2048; }, c => { c.available_functions[2].r = 'nodejs22.x'; },
    c => { c.available_functions[2].ro[0].p = '/api/*'; }, c => { c.function_schedules[0].cron = '* * * * *'; },
    c => { c.context = 'deploy-preview'; }, c => { c.blobs_region = 'us-west-2'; }]) {
    const value = candidate(); change(value); assert.throws(() => comparePreservedBackend(value, baseline(), quoteFunction(), pack()));
  }
  const changed = candidate(); changed.available_functions[2].id = d('6');
  assert.throws(() => comparePreservedBackend(changed, baseline(), quoteFunction(), pack(), replacementQuote()), /Pinned complete/);
});

test('candidate identity remains bound to a new deployment, current baseline and exact source', () => {
  validateCandidateIdentity(candidate(), state(), SOURCE);
  const restored = state(); restored.id = REVIEWED_BASELINE;
  assert.throws(() => validateCandidateIdentity(candidate(), restored, SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), commit_ref: h('b') }, state(), SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), title: 'another release' }, state(), SOURCE));
});

test('browser review retains gas disclosures and explicitly confirms the bounded test scope without a wallet', () => {
  const review = { schemaVersion: 1, validated: true, candidateId: CANDIDATE, sourceCommit: SOURCE,
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, checkedAt: '2026-12-05T17:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors',
      'routeDetails', 'gasDisclosure', 'simulationRequiresWallet', 'canonicalExecutionGate', 'noSwapSubmission', 'boundedTestScope', 'automaticBuySplit', 'buySimulationOnly', 'sellPolicyPreserved'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T17:03:00Z'); validateBrowserReview(review, state(), now);
  for (const change of [r => { r.checks.boundedTestScope = false; }, r => { r.checks.automaticBuySplit = false; },
    r => { r.checks.buySimulationOnly = false; }, r => { r.checks.sellPolicyPreserved = false; }, r => { r.checks.gasDisclosure = false; },
    r => { r.checks.canonicalExecutionGate = false; }, r => { r.signatureRequested = true; }, r => { r.walletConnected = true; },
    r => { r.sourceCommit = h('b'); }, r => { r.origin = 'https://tree-token.xyz'; }, r => { r.errors.push('application error'); }]) {
    const value = structuredClone(review); change(value); assert.throws(() => validateBrowserReview(value, state(), now));
  }
});


test('automatic buys require two through six routes while sells preserve one through six', () => {
  const now = Date.now();
  for (const count of [2, 3, 4, 5, 6]) {
    const q = quote(now, 'buy', count);
    const checked = validateAutomaticQuote(q, requestFor(q), now);
    assert.equal(checked.selectedRoutes, count); assert.equal(checked.minimumSelectedRoutes, 2);
    assert.equal(checked.policyId, 'tree-buy-split-visible-5-v1');
  }
  for (const count of [1, 2, 3, 4, 5, 6]) {
    const q = quote(now, 'sell', count), checked = validateAutomaticQuote(q, requestFor(q), now);
    assert.equal(checked.selectedRoutes, count); assert.equal(checked.minimumSelectedRoutes, 1);
    assert.equal(checked.policyId, 'tree-visible-5-v1');
    assert.equal(Object.hasOwn(q.policy, 'minParallelLegs'), false);
  }
});

test('a single-route buy cannot be selected or hidden anywhere in its gas shortlist', () => {
  const now = Date.now(), single = quote(now, 'buy', 1);
  assert.throws(() => validateAutomaticQuote(single, requestFor(single), now), /required minimum/);
  const q = quote(now, 'buy', 2), hidden = structuredClone(single.selectedPlan); hidden.id = 'hidden-single';
  q.gasCandidates.push(hidden); q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 2;
  assert.throws(() => validateAutomaticQuote(q, requestFor(q), now), /required minimum/);
  assert.throws(() => validateGasCandidates(q, requestFor(q)), /required minimum/);
});

test('directional quote validation rejects weakened policy, buy execution, reused routes, stale or invalid allocations', () => {
  const now = Date.now();
  for (const change of [q => { q.policy = structuredClone(SELL_POLICY); }, q => { q.policy.minParallelLegs = 1; },
    q => { q.policy.minParallelLegs = 3; }, q => { q.policy.previewOnly = false; }, q => { q.policy.gasIncludedInRanking = true; },
    q => { q.policy.maxOutputLossBps = 100; }, q => { q.policy.minVisibleBps = 100; }, q => { q.policy.minVisibleSui = '1'; },
    q => { q.policy.maxGasCost = '1000000'; }, q => { q.execution = { requiresWalletApproval: true }; },
    q => { q.schemaVersion = 3; }, q => { q.mode = 'wallet-test'; }, q => { q.slippageBps = 300; },
    q => { q.decimalsIn = 6; }, q => { q.selectedPlan.type = 'direct'; }, q => { q.selectedPlan.gasEstimate = '1'; },
    q => { q.selectedPlan.legs[0].id = q.selectedPlan.legs[1].id; },
    q => { q.selectedPlan.legs[0].poolIds = q.selectedPlan.legs[1].poolIds; },
    q => { q.selectedPlan.legs[0].amountIn = '1'; }, q => { q.selectedPlan.visibleAmountIn = '1'; },
    q => { q.baselineAmountOut = '1100000000000'; }, q => { q.gasCandidates = []; },
    q => { q.gasSearch.requiresWallet = false; }, q => { q.gasSearch.globalOptimumClaimed = true; },
    q => { q.generatedAt = q.selectedPlan.generatedAt = new Date(now + 2000).toISOString(); },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now - 1).toISOString(); },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now + 60000).toISOString(); }]) {
    const changed = quote(now, 'buy', 2); change(changed);
    assert.throws(() => validateAutomaticQuote(changed, requestFor(changed), now));
  }
  const sell = quote(now, 'sell'); sell.policy = structuredClone(BUY_POLICY);
  assert.throws(() => validateAutomaticQuote(sell, requestFor(sell), now), /directional automatic policy/);
  const unavailable = quote(now, 'buy'); unavailable.status = 'unavailable'; unavailable.selectedPlan = null;
  assert.throws(() => validateAutomaticQuote(unavailable, requestFor(unavailable), now));
});

test('real directional validation and unchanged sell-controller regression pass their independent gates', () => {
  const result = validateAcceptanceEvidence(evidence);
  assert.equal(result.cases, 3); assert.equal(result.checkedSimulationCount, evidence.checkedSimulationCount);
  assert(result.results.filter(r => r.direction === 'buy').every(r => r.selectedRoutes >= 2));
  const sell = validateSellRegressionEvidence(sellEvidence);
  assert.equal(sell.transactionSHA256, sellEvidence.handoff.comparisonBytesSHA256);
  assert.equal(sell.checkedSimulationCount, sellEvidence.gasComparison.candidates.length + 1);
});

test('complete state-dependent shortlists are valid without requiring eight candidates', () => {
  const small = structuredClone(evidence);
  for (const result of small.results) {
    const ids = new Set([result.summary.originalPlanId, result.summary.selectedPlanId]);
    result.quote.gasCandidates = result.quote.gasCandidates.filter(plan => ids.has(plan.id));
    result.candidates = result.candidates.filter(candidate => ids.has(candidate.planId));
    result.quote.gasSearch.candidateCount = result.gasSearch.candidateCount = result.candidates.length;
    result.summary.candidateCount = result.summary.measuredCount = result.candidates.length;
  }
  small.checkedSimulationCount = small.results.reduce((total, result) => total + result.candidates.length + 1, 0);
  const checked = validateAcceptanceEvidence(small);
  assert(checked.results.every(result => result.measuredCandidates <= 2));
});

test('acceptance rejects incomplete, signed, mismatched, stale and non-bound winning simulations', () => {
  const mutations = [r => { r.success = false; }, r => { r.classification = 'READ_ONLY_GAS_ROUTING_VALIDATION'; },
    r => { r.sdkVersion = '2.26.1'; }, r => { r.network = 'testnet'; }, r => { r.owner = '0x' + '0'.repeat(64); },
    r => { r.walletConnected = true; }, r => { r.signed = true; }, r => { r.submitted = true; }, r => { r.checksEnabled = false; },
    r => { r.forbiddenCalls.execute = 1; }, r => { r.forbiddenCalls.sign = 1; }, r => { r.checkedSimulationCount--; },
    r => { r.results.pop(); }, r => { r.results[1].name = r.results[0].name; },
    r => { r.results[0].amountIn = '1000000001'; }, r => { r.results[0].requiredMinParallelLegs = 1; },
    r => { r.results[0].quote.policy = structuredClone(SELL_POLICY); }, r => { r.results[0].policy.minParallelLegs = 1; },
    r => { r.results[0].summary.complete = false; }, r => { r.results[0].summary.measuredCount--; },
    r => { r.results[0].summary.failedCount = 1; }, r => { r.results[0].summary.globalOptimumClaimed = true; },
    r => { r.results[0].summary.objective = 'net-sui-output'; }, r => { r.results[0].summary.selectedPlanId = 'other'; },
    r => { r.results[0].summary.changed = !r.results[0].summary.changed; },
    r => { r.results[0].candidates[0].status = 'failed'; }, r => { r.results[0].candidates[0].routeCount = 1; },
    r => { r.results[0].candidates[0].totalSuiCost = '0'; }, r => { r.results[0].candidates[0].netSuiOutput = '1'; },
    r => { r.results[0].sourceGrossPlan.id = 'other'; }, r => { r.results[0].baselineAmountOut = '1'; },
    r => { r.results[0].summary.expiresAt = '2050-01-01T00:00:00Z'; },
    r => { r.results[0].measuredAt = r.results[0].quote.expiresAt; },
    r => { r.results[0].allocations[0].amountIn = '1'; }, r => { r.results[0].routeCount = 1; },
    r => { r.results[0].inspection.amountOut = '1'; }, r => { r.results[0].inspection.gasCost = '1'; },
    r => { r.results[0].comparisonHandleConsumedOnce = false; }, r => { r.results[0].exactWinningBytesResimulated = false; },
    r => { r.results[0].transactionSHA256 = 'invalid'; }, r => { r.results[0].transactionDigest = ''; },
    r => { r.results[0].gasCoinCount = 0; }, r => { r.results[0].transactionBytes = 0; },
    r => { r.results[0].winnerSimulation.success = false; }, r => { r.results[0].winnerSimulation.checksEnabled = false; },
    r => { r.results[0].winnerSimulation.bytesMatch = false; }, r => { r.results[0].winnerSimulation.digestMatch = false; },
    r => { r.results[0].winnerSimulation.amountOut = '1'; }, r => { r.results[0].winnerSimulation.gasCost = '1'; }];
  for (const mutate of mutations) {
    const changed = structuredClone(evidence); mutate(changed);
    assert.throws(() => validateAcceptanceEvidence(changed));
  }
});

test('gas winner ranking uses buy output per total cost and sell net output, including negative storage-rebate gas', () => {
  validateAcceptanceEvidence(evidence);
  for (const direction of ['buy', 'sell']) {
    const changed = structuredClone(evidence), result = changed.results.find(r => r.direction === direction);
    const other = result.candidates.find(candidate => candidate.planId !== result.summary.selectedPlanId);
    assert(other, 'Acceptance fixture should include an alternate measured candidate.');
    if (direction === 'buy') {
      other.gasCost = (1n - BigInt(result.amountIn)).toString(); other.totalSuiCost = '1';
    } else {
      other.gasCost = '-1000000000000'; other.netSuiOutput = (BigInt(other.simulatedAmountOut) - BigInt(other.gasCost)).toString();
    }
    assert.throws(() => validateAcceptanceEvidence(changed), /selection is worse/);
  }
});

test('prepare requires fresh evidence for both reports while publication audits their immutable recorded times', () => {
  const completed = Date.parse(evidence.completedAt), sellCompleted = Date.parse(sellEvidence.completedAt);
  validateFreshAcceptanceEvidence(evidence, completed + 1000);
  validateFreshSellRegressionEvidence(sellEvidence, sellCompleted + 1000);
  assert.throws(() => validateFreshAcceptanceEvidence(evidence, completed + 900001), /newly collected/);
  assert.throws(() => validateFreshAcceptanceEvidence(evidence, completed - 300001), /newly collected/);
  assert.throws(() => validateFreshSellRegressionEvidence(sellEvidence, sellCompleted + 900001), /newly collected/);
  validateAcceptanceEvidence(evidence); validateSellRegressionEvidence(sellEvidence);
});
