import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, REPLACED_PATHS, PROTECTED_STATIC_PATHS, SOURCE_PATHS, WALLET_TEST_EXECUTION, WALLET_TEST_BUY_EXECUTION,
  PUBLIC_BUY_PATH, BUY_TEST_REQUEST, validateAutomaticResponse, validateWalletTestBuyQuote,
  validateBuyPreparationEvidence, validateFreshBuyPreparationEvidence, collectAvailableQuote,
  QUOTE_SWEEP_PACING, createQuoteSweepPacer,
  assembleFiles, validateSourceScope, existingQuoteFunction, comparePreservedBackend,
  validateCandidateIdentity, validateBrowserReview, validateAutomaticQuote, validateGasCandidates, BUY_POLICY, SELL_POLICY, FOUR_POOL_POLICY, REQUIRED_POOL_SPECS, validateFourPoolAllocation, validateWalletTestResponse,
  validateAcceptanceEvidence, validateFreshAcceptanceEvidence, validateSellRegressionEvidence, validateFreshSellRegressionEvidence,
} from '../scripts/release-tree-bounded-buy-preview.mjs';

const inventory = JSON.parse(readFileSync(new URL('../production/tree-four-pool-preview-release-20261206.json', import.meta.url), 'utf8')).files;
const h = c => c.repeat(40), d = c => c.repeat(64), SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
const overlays = () => Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))]));

// Synthetic route fixtures exercise the gate; these are never live acceptance evidence.
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
function quote(now, direction = 'buy', count = 4, amountIn = '10000000000') {
  const buy = direction === 'buy';
  const tokenIn = buy ? SUI : TREE, tokenOut = buy ? TREE : SUI;
  const output = buy ? BigInt(amountIn) * 37n : BigInt(amountIn) * 268n / 10000n;
  const generatedAt = new Date(now - 1000).toISOString(), expiresAt = new Date(now + 29000).toISOString();
  const specs = [...REQUIRED_POOL_SPECS];
  for (let i = 4; i < count; i++) specs.push({ poolId: 'optional-' + i, venue: 'aftermath', executionKind: 'tree-multi-hop' });
  const legs = specs.slice(0, count).map((spec, i) => {
    const bps = i === 0 ? 10000 - 500 * (count - 1) : 500;
    const input = BigInt(amountIn) * BigInt(bps) / 10000n, out = output * BigInt(bps) / 10000n;
    return { id: 'fixture-' + i, type: i < 4 ? 'direct' : 'multi-hop', venue: spec.venue,
      executionKind: spec.executionKind, pairId: spec.poolId,
      poolIds: i < 4 ? [spec.poolId] : [spec.poolId, spec.poolId + '-bridge'],
      tokenIn, tokenOut, amountIn: String(input), amountOut: String(out), minAmountOut: String(out * 99n / 100n),
      aToB: !buy, coinAType: TREE, coinBType: SUI };
  });
  const amountOut = String(legs.reduce((sum, leg) => sum + BigInt(leg.amountOut), 0n));
  const plan = { id: 'fixture-plan-' + count, type: count === 1 ? 'direct' : 'split', tokenIn, tokenOut,
    amountIn, amountOut, minAmountOut: String(legs.reduce((sum, leg) => sum + BigInt(leg.minAmountOut), 0n)),
    legs, slippageBps: 100, minVisibleBps: 500, gasEstimate: null, outputLossBps: 0,
    visibleAmountIn: String(legs.filter(leg => ['cetus', 'turbos'].includes(leg.venue)).reduce((sum, leg) => sum + BigInt(leg.amountIn), 0n)),
    generatedAt, expiresAt };
  return { schemaVersion: 2, mode: 'automatic', status: 'ok', tokenIn, tokenOut, amountIn,
    decimalsIn: buy ? 9 : 6, decimalsOut: buy ? 6 : 9, slippageBps: 100, generatedAt, expiresAt,
    policy: structuredClone(FOUR_POOL_POLICY), selectedPlan: plan, gasCandidates: [plan],
    baselineAmountOut: amountOut, baselineKind: 'sampled-aggregate', warnings: [], coverage: [],
    gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8, eligibleSubsets: 1, candidateCount: 1,
      requiresWallet: true, globalOptimumClaimed: false },
    search: { method: 'bounded-grid', sampledInputBps: [500, 10000], maxParallelLegs: 6,
      globalOptimumClaimed: false, complete: true } };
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
  title: 'TREE bounded buy preview source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacementQuote()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T17:00:01Z',
  requestStartedAt: '2026-12-05T17:00:00Z', baseline: { deploy: baseline() } }; }

test('only three bounded-buy files replace three of 854 current paths without adding or removing assets', () => {
  const result = assembleFiles(inventory, overlays());
  assert.equal(Object.keys(result).length, 854);
  assert.deepEqual(Object.keys(inventory).filter(p => result[p] !== inventory[p]).sort(), [...REPLACED_PATHS].sort());
  assert.equal(Object.keys(inventory).filter(p => result[p] === inventory[p]).length, 851);
  assert.deepEqual(Object.keys(result).sort(), Object.keys(inventory).sort());
  for (const p of PROTECTED_STATIC_PATHS) assert.equal(result[p], inventory[p]);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/scripts/wallet.js': h('a') }), /allowlist/);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/unreviewed.js': h('a') }), /allowlist/);
  for (const p of Object.keys(DELIVERY_SOURCES)) {
    assert.throws(() => assembleFiles(inventory, { ...overlays(), [p]: inventory[p] }), /must change/);
    const changed = { ...inventory }; delete changed[p]; assert.throws(() => assembleFiles(changed, overlays()), /missing/);
  }
  const missing = { ...inventory }; delete missing['/dapp/tree-gas-routing.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /dependency is missing/);
});

test('source scope freezes historical tools, shared wallet, providers, dependencies, builder and gas routing', () => {
  validateSourceScope(['dapp/swap-preview/app.js', 'dapp/swap-preview/index.html', 'netlify/lib/tree-split-planner.ts',
    'netlify/lib/tree-split-types.ts', 'scripts/validate-tree-buy-wallet-test.mjs', 'docs/tree-bounded-buy-preview.md',
    'docs/tree-buy-wallet-test-validation-20261206.json',
    'tests/tree-wallet-test-routing.test.ts', '.github/workflows/verify-tree-swap-preview.yml']);
  for (const p of [...PROTECTED_STATIC_PATHS.map(p => p.slice(1)), 'scripts/validate-tree-wallet-test.mjs', 'scripts/release-tree-four-pool-preview.mjs',
    'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
    'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
    'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
    'package.json', 'package-lock.json', 'netlify.toml', 'scripts/build-feature-preview.mjs'])
    assert.throws(() => validateSourceScope([p]), /outside this preview scope/);
  for (const p of ['scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
    'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
    'scripts/validate-tree-four-pool-wallet-test.mjs', ...PROTECTED_STATIC_PATHS.map(p => p.slice(1))])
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
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, buyEntryPath: PUBLIC_BUY_PATH, checkedAt: '2026-12-05T17:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors',
      'routeDetails', 'gasDisclosure', 'simulationRequiresWallet', 'canonicalExecutionGate', 'noSwapSubmission', 'boundedTestScope', 'fourRequiredPoolsBuy', 'fourRequiredPoolsSell', 'aftermathOptional', 'boundedBuyScope', 'boundedSellScope', 'buyEntryQuery', 'otherAmountsSimulationOnly', 'separateWalletApproval'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T17:03:00Z'); validateBrowserReview(review, state(), now);
  for (const change of [r => { r.checks.boundedTestScope = false; }, r => { r.checks.fourRequiredPoolsBuy = false; },
    r => { r.checks.boundedBuyScope = false; }, r => { r.checks.fourRequiredPoolsSell = false; }, r => { r.checks.gasDisclosure = false; },
    r => { r.checks.canonicalExecutionGate = false; }, r => { r.signatureRequested = true; }, r => { r.walletConnected = true; },
    r => { r.sourceCommit = h('b'); }, r => { r.origin = 'https://tree-token.xyz'; }, r => { r.errors.push('application error'); }]) {
    const value = structuredClone(review); change(value); assert.throws(() => validateBrowserReview(value, state(), now));
  }
});


test('both directions require the four exact direct pools; Aftermath fifth and sixth routes are optional', () => {
  const now = Date.now();
  for (const direction of ['buy', 'sell']) for (const count of [4, 5, 6]) {
    const q = quote(now, direction, count);
    const checked = validateAutomaticQuote(q, requestFor(q), now);
    assert.equal(checked.selectedRoutes, count); assert.equal(checked.minimumSelectedRoutes, 4);
    assert.equal(checked.policyId, 'tree-four-pool-visible-5-v1');
  }
});

test('each mandatory pool is independently required and cannot be replaced by a bridge or matching label', () => {
  const now = Date.now();
  for (const direction of ['buy', 'sell']) for (let index = 0; index < 4; index++) {
    for (const change of [leg => { leg.pairId = 'another-pool'; leg.poolIds = ['another-pool']; },
      leg => { leg.type = 'multi-hop'; }, leg => { leg.venue = 'aftermath'; },
      leg => { leg.executionKind = 'tree-multi-hop'; }, leg => { leg.hops = []; }]) {
      const q = quote(now, direction); change(q.selectedPlan.legs[index]);
      assert.throws(() => validateAutomaticQuote(q, requestFor(q), now));
    }
  }
  const q = quote(now); q.selectedPlan.legs.pop();
  assert.throws(() => validateFourPoolAllocation(q.selectedPlan, requestFor(q)), /required minimum/);
});

test('gas shortlist cannot hide an allocation that drops a required pool', () => {
  const now = Date.now(), q = quote(now), hidden = structuredClone(q.selectedPlan);
  hidden.id = 'missing-turbos'; hidden.legs[3].pairId = 'different-pool'; hidden.legs[3].poolIds = ['different-pool'];
  q.gasCandidates.push(hidden); q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 2;
  assert.throws(() => validateGasCandidates(q, requestFor(q)));
  assert.throws(() => validateAutomaticQuote(q, requestFor(q), now));
});

test('quote validation preserves exact inputs, policy, slippage, output, freshness and no invented gas', () => {
  const now = Date.now();
  for (const change of [q => { q.policy.id = 'tree-visible-5-v1'; }, q => { q.policy.minParallelLegs = 3; },
    q => { q.policy.requiredPoolIds.pop(); }, q => { q.policy.previewOnly = false; },
    q => { q.policy.maxOutputLossBps = 100; }, q => { q.policy.gasIncludedInRanking = true; },
    q => { q.policy.minVisibleSui = '1'; }, q => { q.execution = { requiresWalletApproval: true }; },
    q => { q.schemaVersion = 3; }, q => { q.mode = 'wallet-test'; }, q => { q.slippageBps = 300; },
    q => { q.decimalsIn = 6; }, q => { q.selectedPlan.gasEstimate = '1'; },
    q => { q.selectedPlan.legs[0].id = q.selectedPlan.legs[1].id; }, q => { q.selectedPlan.legs[0].amountIn = '1'; },
    q => { q.selectedPlan.visibleAmountIn = '1'; }, q => { q.baselineAmountOut = '999999999999999999'; },
    q => { q.gasCandidates = []; }, q => { q.gasSearch.requiresWallet = false; },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now - 1).toISOString(); },
    q => { q.generatedAt = q.selectedPlan.generatedAt = new Date(now + 2000).toISOString(); }]) {
    const q = quote(now), request = requestFor(q); change(q);
    assert.throws(() => validateAutomaticQuote(q, request, now));
  }
  for (const key of ['amountIn', 'tokenIn', 'tokenOut']) {
    const q = quote(now), request = requestFor(q); q[key] = 'changed';
    assert.throws(() => validateAutomaticQuote(q, request, now), /request mismatch/);
  }
});

function walletQuote(now) {
  const q = quote(now, 'sell');
  return { ...q, schemaVersion: 3, mode: 'wallet-test', policy: { ...q.policy, previewOnly: false },
    execution: structuredClone(WALLET_TEST_EXECUTION) };
}

test('bounded sell response retains fixed amount, Cetus thresholds and all four direct pools', () => {
  const now = Date.now(), q = walletQuote(now);
  assert.equal(validateWalletTestResponse(q, requestFor(q), now).selectedRoutes, 4);
  for (const change of [q => { q.amountIn = '10000000001'; }, q => { q.slippageBps = 300; },
    q => { q.policy.id = 'tree-visible-5-v1'; }, q => { q.execution.amountIn = '1'; },
    q => { q.selectedPlan.legs[3].pairId = 'other'; q.selectedPlan.legs[3].poolIds = ['other']; }]) {
    const altered = walletQuote(now); change(altered); assert.throws(() => validateWalletTestResponse(altered, requestFor(q), now));
  }
  const unavailable = walletQuote(now); unavailable.status = 'unavailable'; unavailable.selectedPlan = null;
  unavailable.gasCandidates = []; unavailable.gasSearch.candidateCount = unavailable.gasSearch.eligibleSubsets = 0;
  unavailable.reason = 'A mandatory direct pool is unavailable.';
  assert.equal(validateWalletTestResponse(unavailable, requestFor(q), now).executableSelection, false);
  unavailable.selectedPlan = q.selectedPlan;
  assert.throws(() => validateWalletTestResponse(unavailable, requestFor(q), now), /executable selection/);
});

// Entirely synthetic execution evidence to test evidence binding and rejection.
function acceptance(now = Date.now()) {
  const owner = '0x' + '1'.repeat(64);
  const report = { schemaVersion: 1, classification: 'READ_ONLY_FOUR_POOL_VALIDATION', success: true,
    network: 'mainnet', sdkVersion: '2.23.1', owner, walletConnected: false, signed: false, submitted: false,
    checksEnabled: true, forbiddenCalls: { execute: 0, sign: 0 }, collectedAt: new Date(now - 10000).toISOString(),
    completedAt: new Date(now).toISOString(), checkedSimulationCount: 6, results: [] };
  for (const [name, direction, amountIn] of [['automatic-buy-1-sui', 'buy', '1000000000'],
    ['automatic-buy-10-sui', 'buy', '10000000000'], ['automatic-sell-10000-tree', 'sell', '10000000000']]) {
    const q = quote(now, direction, 4, amountIn), plan = q.selectedPlan, buy = direction === 'buy', gasCost = '100000';
    const candidate = { planId: plan.id, status: 'measured', routeCount: 4, quotedAmountOut: plan.amountOut,
      simulatedAmountOut: plan.amountOut, gasCost, totalSuiCost: buy ? String(BigInt(amountIn) + BigInt(gasCost)) : null,
      netSuiOutput: buy ? null : String(BigInt(plan.amountOut) - BigInt(gasCost)) };
    const summary = { method: 'checked-owner-shortlist', objective: buy ? 'tree-per-total-sui' : 'net-sui-output',
      complete: true, globalOptimumClaimed: false, failedCount: 0, candidateCount: 1, measuredCount: 1,
      originalPlanId: plan.id, selectedPlanId: plan.id, changed: false, gasCost,
      totalSuiCost: candidate.totalSuiCost, netSuiOutput: candidate.netSuiOutput,
      expiresAt: q.expiresAt, comparedAt: new Date(now - 100).toISOString() };
    report.results.push({ name, direction, amountIn, request: { ...requestFor(q), slippageBps: 100 },
      success: true, checksEnabled: true, signed: false, submitted: false, requiredMinParallelLegs: 4,
      measuredAt: new Date(now).toISOString(), quote: q, policy: structuredClone(q.policy),
      quoteGeneratedAt: q.generatedAt, quoteExpiresAt: q.expiresAt, search: structuredClone(q.search),
      gasSearch: structuredClone(q.gasSearch), baselineAmountOut: q.baselineAmountOut, summary,
      candidates: [candidate], warnings: [], sourceGrossPlan: { id: plan.id, routeCount: 4, amountOut: plan.amountOut },
      routeCount: 4, amountOut: plan.amountOut, gasCost, minAmountOut: plan.minAmountOut,
      allocations: plan.legs.map(({ id, amountIn, amountOut, minAmountOut, poolIds, type }) => ({ id, amountIn, amountOut, minAmountOut, poolIds, type })),
      inspection: { success: true, amountIn, amountOut: plan.amountOut, gasCost, minAmountOut: plan.minAmountOut },
      exactWinningBytesResimulated: true, comparisonHandleConsumedOnce: true, transactionSHA256: d('7'),
      transactionDigest: 'synthetic-fixture', transactionBytes: 800, commandCount: 20, gasCoinCount: 1,
      winnerSimulation: { success: true, checksEnabled: true, bytesMatch: true, digestMatch: true,
        amountOut: plan.amountOut, gasCost } });
  }
  return report;
}

test('evidence allows a complete state-dependent shortlist while preserving every required pool', () => {
  const report = acceptance(), checked = validateAcceptanceEvidence(report);
  assert.equal(checked.checkedSimulationCount, 6); assert.equal(checked.cases, 3);
  assert(checked.results.every(result => result.selectedRoutes === 4 && result.measuredCandidates === 1));
});

test('acceptance rejects weakened, incomplete, signed, mismatched and unbound winning simulations', () => {
  for (const mutate of [r => { r.success = false; }, r => { r.classification = 'READ_ONLY_BUY_SPLIT_VALIDATION'; },
    r => { r.sdkVersion = '2.26.1'; }, r => { r.walletConnected = true; }, r => { r.signed = true; },
    r => { r.submitted = true; }, r => { r.checksEnabled = false; }, r => { r.forbiddenCalls.execute = 1; },
    r => { r.checkedSimulationCount--; }, r => { r.results.pop(); },
    r => { r.results[0].quote.policy.requiredPoolIds.pop(); }, r => { r.results[0].request.amountIn = '1'; },
    r => { r.results[0].requiredMinParallelLegs = 3; }, r => { r.results[0].summary.complete = false; },
    r => { r.results[0].summary.measuredCount = 0; }, r => { r.results[0].candidates[0].status = 'failed'; },
    r => { r.results[0].candidates[0].routeCount = 3; }, r => { r.results[0].summary.totalSuiCost = '1'; },
    r => { r.results[0].allocations[0].amountIn = '1'; }, r => { r.results[0].comparisonHandleConsumedOnce = false; },
    r => { r.results[0].exactWinningBytesResimulated = false; }, r => { r.results[0].winnerSimulation.checksEnabled = false; },
    r => { r.results[0].winnerSimulation.bytesMatch = false; }, r => { r.results[0].winnerSimulation.digestMatch = false; }]) {
    const report = acceptance(); mutate(report); assert.throws(() => validateAcceptanceEvidence(report));
  }
});

test('prepare requires recent evidence while immutable historical audit retains original collection times', () => {
  const now = Date.now(), report = acceptance(now);
  validateFreshAcceptanceEvidence(report, now + 1000);
  assert.throws(() => validateFreshAcceptanceEvidence(report, now + 900001), /newly collected/);
  assert.throws(() => validateFreshAcceptanceEvidence(report, now - 300001), /newly collected/);
  validateAcceptanceEvidence(report);
});

function sellAcceptance(now = Date.now()) {
  const root = acceptance(now), result = root.results.find(row => row.direction === 'sell');
  const q = { ...result.quote, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...result.policy, previewOnly: false }, execution: structuredClone(WALLET_TEST_EXECUTION) };
  const plan = q.selectedPlan, hash = d('7'), digest = 'synthetic-fixture', gasBudget = '1000000';
  const cetus = plan.legs.find(leg => leg.venue === 'cetus');
  return { schemaVersion: 1, classification: 'READ_ONLY_BOUNDED_TEST_PREPARATION', success: true,
    gasAware: true, network: 'mainnet', sdk: { package: '@mysten/sui', version: '2.23.1' },
    owner: root.owner, walletConnected: false, signed: false, submitted: false, checksEnabled: true,
    forbiddenCalls: { sign: 0, execute: 0, locks: 0 }, collectedAt: root.collectedAt, completedAt: root.completedAt,
    quote: q, policy: structuredClone(q.policy), execution: structuredClone(q.execution), checkedSimulationCount: 2,
    gasComparison: { summary: result.summary, candidates: result.candidates, warnings: [], sourceGrossPlan: result.sourceGrossPlan },
    handoff: { exactWinningBytes: true, handleConsumedOnce: true, sourceQuoteExpiryPreserved: true,
      selectedPlanId: plan.id, selectedRouteCount: 4, comparisonBytesSHA256: hash, reviewBytesSHA256: hash },
    bytes: { sha256: hash, fullByteRoundTripEqual: true, signed: false, submitted: false, length: 800, reviewedDigest: digest },
    review: { digest, owner: root.owner, chain: 'sui:mainnet', amountIn: plan.amountIn,
      expectedAmountOut: plan.amountOut, minAmountOut: plan.minAmountOut, gasEstimate: result.gasCost,
      expiresAt: q.expiresAt, plan, policy: q.policy, execution: q.execution, gasBudget },
    simulation: { ...result.inspection, checksEnabled: true, simulatedSender: root.owner, simulatedGasOwner: root.owner,
      gasBudget, quoteDifferenceRaw: '0', directCetusEvent: {
        eventType: '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent',
        sender: root.owner, json: { pool: cetus.pairId, atob: true, amount_in: cetus.amountIn, amount_out: cetus.amountOut } } } };
}

test('bounded four-pool handoff gate binds original selection, minimum output and exact one-use bytes', () => {
  const now = Date.now(), report = sellAcceptance(now);
  assert.equal(validateSellRegressionEvidence(report).selectedRoutes, 4);
  validateFreshSellRegressionEvidence(report, now + 1000);
  assert.throws(() => validateFreshSellRegressionEvidence(report, now + 900001), /newly collected/);
  for (const mutate of [r => { r.gasComparison.candidates[0].simulatedAmountOut = '1'; },
    r => { r.gasComparison.sourceGrossPlan.routeCount = 3; }, r => { r.gasComparison.sourceGrossPlan.amountOut = '1'; },
    r => { r.gasComparison.summary.changed = true; }, r => { r.gasComparison.summary.totalSuiCost = '1'; },
    r => { r.handoff.exactWinningBytes = false; }, r => { r.handoff.handleConsumedOnce = false; },
    r => { r.handoff.reviewBytesSHA256 = d('8'); }, r => { r.handoff.sourceQuoteExpiryPreserved = false; },
    r => { r.forbiddenCalls.sign = 1; }, r => { r.forbiddenCalls.execute = 1; }, r => { r.forbiddenCalls.locks = 1; },
    r => { r.policy.id = 'tree-visible-5-v1'; }, r => { r.quote.policy.requiredPoolIds.pop(); },
    r => { r.simulation.directCetusEvent.json.amount_in = '1'; }]) {
    const changed = sellAcceptance(now); mutate(changed); assert.throws(() => validateSellRegressionEvidence(changed));
  }
});

function buyWalletQuote(now, count = 4) {
  const automatic = quote(now, 'buy', count, BUY_TEST_REQUEST.amountIn);
  return { ...automatic, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...automatic.policy, previewOnly: false }, execution: structuredClone(WALLET_TEST_BUY_EXECUTION) };
}

test('exact 1 SUI buy quote requires its own scope and all four direct pools with optional fifth and sixth legs', () => {
  const now = Date.now();
  for (const count of [4, 5, 6]) {
    const q = buyWalletQuote(now, count);
    assert.equal(validateWalletTestBuyQuote(q, now).selectedRoutes, count);
    assert.equal(validateWalletTestResponse(q, BUY_TEST_REQUEST, now).status, 'ok');
  }
  for (const mutate of [q => { q.amountIn = '1000000001'; }, q => { q.tokenIn = TREE; },
    q => { q.tokenOut = SUI; }, q => { q.execution = structuredClone(WALLET_TEST_EXECUTION); },
    q => { q.execution.amountIn = '10000000000'; }, q => { q.execution.requiresWalletApproval = false; },
    q => { q.slippageBps = 300; }, q => { q.decimalsIn = 6; }, q => { q.policy.requiredPoolIds.pop(); },
    q => { q.selectedPlan.legs[3].pairId = 'unreviewed'; q.selectedPlan.legs[3].poolIds = ['unreviewed']; },
    q => { q.selectedPlan.legs[2].type = 'multi-hop'; }]) {
    const q = buyWalletQuote(now); mutate(q); assert.throws(() => validateWalletTestBuyQuote(q, now));
  }
  assert.throws(() => validateWalletTestResponse(buyWalletQuote(now), { ...BUY_TEST_REQUEST, amountIn: '2000000000' }, now));
});

test('unavailable exact buy remains non-executable and binds amount, assets, policy, freshness and empty shortlist', () => {
  const now = Date.now(), q = buyWalletQuote(now);
  q.status = 'unavailable'; q.selectedPlan = null; q.gasCandidates = [];
  q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 0;
  q.reason = 'A mandatory pool is unavailable.';
  assert.equal(validateWalletTestResponse(q, BUY_TEST_REQUEST, now).executableSelection, false);
  const filtered = structuredClone(q); filtered.gasSearch.eligibleSubsets = 4;
  filtered.reason = 'The automatic selection did not meet the direct Cetus wallet-test requirement.';
  const diagnostic = validateWalletTestResponse(filtered, BUY_TEST_REQUEST, now);
  assert.equal(diagnostic.status, 'unavailable'); assert.equal(diagnostic.eligibleSubsets, 4);
  assert.equal(diagnostic.gasCandidateCount, 0); assert.equal(diagnostic.executableSelection, false);
  for (const mutate of [q => { q.amountIn = '1'; }, q => { q.selectedPlan = buyWalletQuote(now).selectedPlan; },
    q => { q.policy.minParallelLegs = 3; }, q => { q.gasSearch.requiresWallet = false; },
    q => { q.gasCandidates = buyWalletQuote(now).gasCandidates; q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 1; },
    q => { q.gasSearch.eligibleSubsets = -1; }, q => { q.gasSearch.eligibleSubsets = 64; },
    q => { q.expiresAt = new Date(now - 1).toISOString(); }]) {
    const changed = structuredClone(q); mutate(changed);
    assert.throws(() => validateWalletTestResponse(changed, BUY_TEST_REQUEST, now));
  }
});

function buyAcceptance(now = Date.now()) {
  const root = acceptance(now), result = root.results.find(row => row.name === 'automatic-buy-1-sui');
  const automatic = structuredClone(result.quote);
  const q = { ...automatic, schemaVersion: 3, mode: 'wallet-test',
    policy: { ...automatic.policy, previewOnly: false }, execution: structuredClone(WALLET_TEST_BUY_EXECUTION) };
  const plan = q.selectedPlan, hash = d('7'), digest = 'synthetic-buy-fixture', gasBudget = '1000000';
  const cetus = plan.legs.find(leg => leg.venue === 'cetus');
  return { schemaVersion: 1, classification: 'READ_ONLY_BOUNDED_BUY_PREPARATION', success: true,
    gasAware: true, network: 'mainnet', sdk: { package: '@mysten/sui', version: '2.23.1' },
    sourceCommit: SOURCE, controllerSHA256: d('c'), validatorSHA256: d('d'),
    owner: root.owner, walletConnected: false, signed: false, submitted: false, checksEnabled: true,
    forbiddenCalls: { sign: 0, execute: 0, locks: 0 }, collectedAt: root.collectedAt, completedAt: root.completedAt,
    measuredAt: root.completedAt, remainingQuoteMs: Date.parse(q.expiresAt) - now,
    request: { ...BUY_TEST_REQUEST, slippageBps: 100 }, automaticQuote: automatic,
    quote: q, policy: structuredClone(q.policy), execution: structuredClone(q.execution), checkedSimulationCount: 2,
    gasComparison: { summary: result.summary, candidates: result.candidates, warnings: [], sourceGrossPlan: result.sourceGrossPlan },
    handoff: { exactWinningBytes: true, handleConsumedOnce: true, sourceQuoteExpiryPreserved: true,
      selectedPlanId: plan.id, selectedRouteCount: 4, comparisonBytesSHA256: hash, reviewBytesSHA256: hash },
    bytes: { sha256: hash, fullByteRoundTripEqual: true, signed: false, submitted: false, length: 800, reviewedDigest: digest },
    review: { digest, owner: root.owner, chain: 'sui:mainnet', amountIn: plan.amountIn,
      expectedAmountOut: plan.amountOut, minAmountOut: plan.minAmountOut, gasEstimate: result.gasCost,
      expiresAt: q.expiresAt, plan, policy: q.policy, execution: q.execution, gasBudget },
    simulation: { ...result.inspection, checksEnabled: true, simulatedSender: root.owner, simulatedGasOwner: root.owner,
      gasBudget, requiredSuiFundingMist: String(BigInt(BUY_TEST_REQUEST.amountIn) + BigInt(gasBudget)),
      quoteDifferenceRaw: '0', directCetusEvent: {
        eventType: '0x1eabed72c53feb3805120a081dc15963c204dc8d091542592abaf7a35689b2fb::pool::SwapEvent',
        sender: root.owner, json: { pool: cetus.pairId, atob: false, amount_in: cetus.amountIn, amount_out: cetus.amountOut } } } };
}

test('bounded buy preparation binds actual checked bytes, positive total cost, source hashes and unexpired evidence', () => {
  const now = Date.now(), report = buyAcceptance(now);
  const expected = { sourceCommit: SOURCE, controllerSHA256: d('c'), validatorSHA256: d('d') };
  assert.equal(validateBuyPreparationEvidence(report, expected).selectedRoutes, 4);
  validateFreshBuyPreparationEvidence(report, now + 1000, expected);
  assert.throws(() => validateFreshBuyPreparationEvidence(report, now + 900001, expected), /newly collected/);
  assert.throws(() => validateBuyPreparationEvidence(report, { ...expected, sourceCommit: h('b') }), /source binding/);
  assert.throws(() => validateBuyPreparationEvidence(report, { ...expected, controllerSHA256: d('b') }), /source binding/);
});

test('buy evidence rejects scope expansion, unbound automatic input, gas accounting changes and opposite-direction receipt data', () => {
  for (const mutate of [r => { r.request.amountIn = '10000000000'; }, r => { r.automaticQuote.amountIn = '1'; },
    r => { r.quote.execution = structuredClone(WALLET_TEST_EXECUTION); }, r => { r.gasComparison.summary.objective = 'net-sui-output'; },
    r => { r.gasComparison.candidates[0].totalSuiCost = '1'; }, r => { r.gasComparison.candidates[0].netSuiOutput = '1'; },
    r => { r.gasComparison.candidates[0].simulatedAmountOut = '1'; }, r => { r.gasComparison.sourceGrossPlan.routeCount = 3; },
    r => { r.gasComparison.sourceGrossPlan.amountOut = '1'; }, r => { r.gasComparison.summary.changed = true; },
    r => { r.handoff.exactWinningBytes = false; }, r => { r.handoff.handleConsumedOnce = false; },
    r => { r.handoff.reviewBytesSHA256 = d('8'); }, r => { r.handoff.sourceQuoteExpiryPreserved = false; },
    r => { r.forbiddenCalls.sign = 1; }, r => { r.forbiddenCalls.execute = 1; }, r => { r.forbiddenCalls.locks = 1; },
    r => { r.simulation.requiredSuiFundingMist = BUY_TEST_REQUEST.amountIn; }, r => { r.remainingQuoteMs = 0; },
    r => { r.simulation.directCetusEvent.json.atob = true; }, r => { r.simulation.directCetusEvent.json.amount_in = '1'; },
    r => { r.simulation.directCetusEvent.json.amount_out = '1'; }, r => { r.simulation.directCetusEvent.sender = '0xother'; },
    r => { r.review.plan.tokenIn = TREE; }, r => { r.simulation.checksEnabled = false; }, r => { r.simulation.simulatedGasOwner = '0xother'; }]) {
    const report = buyAcceptance(); mutate(report); assert.throws(() => validateBuyPreparationEvidence(report));
  }
});

test('buy preparation cannot substitute a worse output-per-total-SUI candidate', () => {
  const report = buyAcceptance(), source = report.quote.gasCandidates[0];
  const better = { ...structuredClone(source), id: 'cheaper-same-output' };
  report.quote.gasCandidates.push(better); // shared source shortlist is deliberately preserved
  report.quote.gasSearch.candidateCount = report.quote.gasSearch.eligibleSubsets = 2;
  report.gasComparison.candidates.push({ ...report.gasComparison.candidates[0], planId: better.id,
    gasCost: '0', totalSuiCost: BUY_TEST_REQUEST.amountIn });
  report.gasComparison.summary.candidateCount = report.gasComparison.summary.measuredCount = 2;
  report.checkedSimulationCount = 3;
  assert.throws(() => validateBuyPreparationEvidence(report), /worse measured buy/);
});

test('GET availability retries record every valid attempt and stop after a successful full validation', async () => {
  const now = Date.now(), success = quote(now, 'buy', 4, BUY_TEST_REQUEST.amountIn);
  const unavailable = structuredClone(success); unavailable.status = 'unavailable'; unavailable.reason = 'Turbos temporarily unavailable';
  unavailable.selectedPlan = null; unavailable.gasCandidates = []; unavailable.gasSearch.candidateCount = unavailable.gasSearch.eligibleSubsets = 0;
  const responses = [unavailable, success], attempts = []; let calls = 0, waits = 0, clock = now;
  const result = await collectAvailableQuote({ read: async () => { calls++; return responses.shift(); },
    validate: q => validateAutomaticResponse(q, BUY_TEST_REQUEST, now), onAttempt: attempt => { attempts.push(attempt); },
    now: () => clock, sleep: async ms => { waits++; clock += ms; } });
  assert.equal(result.status, 'ok'); assert.equal(calls, 2); assert.equal(waits, 1);
  assert.deepEqual(attempts.map(a => [a.attempt, a.status]), [[1, 'unavailable'], [2, 'ok']]);
  assert.equal(attempts[0].retryDelayMs, 30000); assert.equal(attempts[1].retryDelayMs, 0);
});

test('GET availability retries fail closed at three attempts and never retry malformed policy or request data', async () => {
  const now = Date.now(), unavailable = quote(now, 'buy', 4, BUY_TEST_REQUEST.amountIn);
  unavailable.status = 'unavailable'; unavailable.reason = 'A required pool cannot quote'; unavailable.selectedPlan = null;
  unavailable.gasCandidates = []; unavailable.gasSearch.candidateCount = unavailable.gasSearch.eligibleSubsets = 0;
  let calls = 0, clock = now; const attempts = [];
  await assert.rejects(collectAvailableQuote({ read: async () => { calls++; return unavailable; },
    validate: q => validateAutomaticResponse(q, BUY_TEST_REQUEST, now), onAttempt: a => { attempts.push(a); },
    now: () => clock, sleep: async ms => { clock += ms; } }),
  /after 3 validated GET attempts/);
  assert.equal(calls, 3); assert.equal(attempts.length, 3);
  calls = 0; unavailable.policy.requiredPoolIds.pop();
  await assert.rejects(collectAvailableQuote({ read: async () => { calls++; return unavailable; },
    validate: q => validateAutomaticResponse(q, BUY_TEST_REQUEST, now), sleep: async () => {} }), /four-pool policy/);
  assert.equal(calls, 1);
});

function injectedClock() {
  let time = Date.parse('2026-12-06T20:00:00Z'); const sleeps = [];
  return { now: () => time, advance: ms => { time += ms; }, sleeps,
    sleep: async ms => { assert(ms > 0 && ms <= 30000); sleeps.push(ms); time += ms; } };
}

test('full quote sweeps space automatic, legacy comparison and wallet starts without delaying already-slow reads', async () => {
  const clock = injectedClock(), timings = [], start = clock.now();
  const pace = createQuoteSweepPacer({ ...clock, onTiming: timing => { timings.push(timing); } });
  for (const [mode, duration] of [['automatic', 2000], ['comparison', 2500], ['wallet-test', 25000], ['automatic', 1000]])
    await pace({ mode }, async () => { clock.advance(duration); return mode; });
  assert.deepEqual(timings.map(t => Date.parse(t.startedAt) - start), [0, 20000, 40000, 65000]);
  assert.deepEqual(clock.sleeps, [18000, 17500]);
  assert.deepEqual(timings.map(t => t.startIntervalMs), [null, 20000, 20000, 25000]);
  assert(timings.every(t => t.readSucceeded && t.minimumStartIntervalMs === 20000));
  // Bind the tested common pacer to both production sweep call sites: exact
  // automatic/wallet requests and the separately validated legacy comparison.
  const release = readFileSync(new URL('../scripts/release-tree-bounded-buy-preview.mjs', import.meta.url), 'utf8');
  assert.match(release, /const response = await pacedSweep\(\{ mode, \.\.\.request, attempt \}/);
  assert.match(release, /const comparison = await pacedSweep\(\{ mode: 'comparison'/);
});

test('persisted sweep starts enforce the same interval across verify, publish and canonical batches', async () => {
  const clock = injectedClock(), timings = [], start = clock.now();
  for (const phase of ['verify-candidate', 'publish-candidate', 'publish-canonical']) {
    const pace = createQuoteSweepPacer({ ...clock, previousStartedAt: timings.at(-1)?.startedAt ?? null,
      onTiming: timing => { timings.push(timing); } });
    await pace({ phase }, async () => { clock.advance(1000); });
  }
  assert.deepEqual(timings.map(t => Date.parse(t.startedAt) - start), [0, 20000, 40000]);
  assert.deepEqual(clock.sleeps, [19000, 19000]);
});

test('paced retry waits thirty seconds after each validated unavailable response and obtains fresh quotes', async () => {
  const clock = injectedClock(), timings = [], attempts = [], start = clock.now(); let calls = 0;
  const pace = createQuoteSweepPacer({ ...clock, onTiming: t => { timings.push(t); } });
  const result = await collectAvailableQuote({ ...clock,
    read: ({ attempt }) => pace({ mode: 'wallet-test', attempt }, async () => {
      calls++; clock.advance(1000); const q = buyWalletQuote(clock.now());
      if (calls < 3) {
        q.status = 'unavailable'; q.reason = 'Temporary required-pool unavailability'; q.selectedPlan = null;
        q.gasCandidates = []; q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 0;
      }
      return q;
    }),
    validate: q => validateWalletTestResponse(q, BUY_TEST_REQUEST, clock.now()), onAttempt: a => { attempts.push(a); } });
  assert.equal(result.status, 'ok'); assert.equal(calls, 3);
  assert.deepEqual(clock.sleeps, [30000, 30000]);
  assert.deepEqual(timings.map(t => Date.parse(t.startedAt) - start), [0, 31000, 62000]);
  assert.deepEqual(attempts.map(a => a.retryDelayMs), [30000, 30000, 0]);
  for (let i = 0; i < 2; i++) {
    assert.equal(Date.parse(attempts[i].retryNotBefore) - Date.parse(attempts[i].checkedAt), 30000);
    assert(Date.parse(timings[i + 1].startedAt) >= Date.parse(attempts[i].retryNotBefore));
  }
});

test('paced unavailable requests stop after three and malformed responses fail immediately without backoff', async () => {
  const clock = injectedClock(), timings = []; let calls = 0;
  const pace = createQuoteSweepPacer({ ...clock, onTiming: t => { timings.push(t); } });
  await assert.rejects(collectAvailableQuote({ ...clock,
    read: ({ attempt }) => pace({ mode: 'automatic', attempt }, async () => {
      calls++; const q = quote(clock.now(), 'buy', 4, BUY_TEST_REQUEST.amountIn);
      q.status = 'unavailable'; q.reason = 'Required pool unavailable'; q.selectedPlan = null;
      q.gasCandidates = []; q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 0; return q;
    }), validate: q => validateAutomaticResponse(q, BUY_TEST_REQUEST, clock.now()) }), /after 3 validated GET attempts/);
  assert.equal(calls, 3); assert.equal(timings.length, 3); assert.deepEqual(clock.sleeps, [30000, 30000]);
  const badClock = injectedClock(), badTimings = []; let badCalls = 0;
  const badPace = createQuoteSweepPacer({ ...badClock, onTiming: t => { badTimings.push(t); } });
  await assert.rejects(collectAvailableQuote({ ...badClock,
    read: () => badPace({ mode: 'automatic' }, async () => { badCalls++; const q = quote(badClock.now()); q.policy.requiredPoolIds.pop(); return q; }),
    validate: q => validateAutomaticResponse(q, { ...BUY_TEST_REQUEST, amountIn: '10000000000' }, badClock.now()) }), /four-pool automatic policy/);
  assert.equal(badCalls, 1); assert.equal(badTimings.length, 1); assert.deepEqual(badClock.sleeps, []);
});

test('pacer records failed reads, rejects overlapping sweeps, and tolerates an early timer without shortening the interval', async () => {
  const clock = injectedClock(), timings = []; let early = true;
  const pace = createQuoteSweepPacer({ now: clock.now, sleep: async ms => {
    assert(ms <= 30000); clock.sleeps.push(ms); clock.advance(early ? ms - 1 : ms); early = false;
  }, onTiming: t => { timings.push(t); } });
  await assert.rejects(pace({ mode: 'automatic' }, async () => { throw Error('HTTP failure'); }), /HTTP failure/);
  await pace({ mode: 'comparison' }, async () => 'ok');
  assert.equal(timings[0].readSucceeded, false); assert.equal(timings[1].startIntervalMs, 20000);
  assert.deepEqual(clock.sleeps, [20000, 1]);
  let release; const pending = pace({ mode: 'wallet-test' }, () => new Promise(resolve => { release = resolve; }));
  await assert.rejects(pace({ mode: 'automatic' }, async () => 'wrong'), /remain sequential/);
  while (!release) await Promise.resolve(); release('ok'); await pending;
  assert.deepEqual(QUOTE_SWEEP_PACING, { minimumStartIntervalMs: 20000, unavailableRetryDelayMs: 30000, maxAttempts: 3 });
});
