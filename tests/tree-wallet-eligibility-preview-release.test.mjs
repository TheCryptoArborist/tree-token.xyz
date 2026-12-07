import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, REPLACED_PATHS, PROTECTED_STATIC_PATHS, SOURCE_PATHS, WALLET_TEST_EXECUTION,
  assembleFiles, validateSourceScope, existingQuoteFunction, comparePreservedBackend,
  validateCandidateIdentity, validateBrowserReview, validateWalletTestQuote, validateWalletTestResponse,
  validateAcceptanceEvidence, validateFreshAcceptanceEvidence,
} from '../scripts/release-tree-wallet-eligibility-preview.mjs';

const evidence = JSON.parse(readFileSync(new URL('../docs/tree-wallet-eligibility-validation-20261205.json', import.meta.url), 'utf8'));
const inventory = JSON.parse(readFileSync(new URL('../production/tree-gas-swap-preview-release-20261205.json', import.meta.url), 'utf8')).files;
const h = c => c.repeat(40), d = c => c.repeat(64), SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
const overlays = () => Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))]));

function quote(now, count = 1) {
  const result = structuredClone(evidence.quote), plan = result.selectedPlan;
  result.generatedAt = plan.generatedAt = new Date(now - 1000).toISOString();
  result.expiresAt = plan.expiresAt = new Date(now + 29000).toISOString();
  result.baselineAmountOut = plan.amountOut = '260000000'; plan.minAmountOut = '257400000';
  plan.id = 'fixture-plan'; plan.type = count === 1 ? 'direct' : 'split';
  const cetus = { ...plan.legs.find(leg => leg.venue === 'cetus'), amountIn: '10000000000', amountOut: '260000000', minAmountOut: '257400000' };
  plan.legs = [cetus]; plan.visibleAmountIn = plan.amountIn;
  if (count > 1) {
    Object.assign(cetus, { amountIn: '1000000000', amountOut: '26000000', minAmountOut: '25740000' });
    plan.visibleAmountIn = cetus.amountIn;
    const n = BigInt(count - 1);
    plan.legs = Array.from({ length: count - 1 }, (_, i) => ({ ...cetus, id: 'other-' + i, venue: 'suidex',
      executionKind: 'suidex-v2', pairId: 'pool-' + i, poolIds: ['pool-' + i], amountIn: (9000000000n / n).toString(),
      amountOut: (234000000n / n).toString(), minAmountOut: (231660000n / n).toString() })).concat(cetus);
  }
  result.gasCandidates = [plan]; result.gasSearch.candidateCount = result.gasSearch.eligibleSubsets = 1;
  return result;
}

function fn(name) {
  return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-05T13:42:43Z',
    r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024,
    bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }],
    unfamiliarProviderField: { keep: true } };
}
function quoteFunction() { return { ...fn(FUNCTION_NAME), d: CURRENT_QUOTE_DIGEST, s: 2083301, p: 10,
  ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] }; }
function baseline() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
    created_at: '2026-12-05T13:42:43Z', available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), quoteFunction()],
    function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }],
    branch: 'main', context: 'production', functions_region: 'cmh', functions_region_overrides: [],
    database_branch_id: null, blobs_region: 'us-east-2', framework: '#static',
    edge_functions_present: false, server: null, database_migrations: { files: [] } };
}
const pack = () => ({ sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' });
function replacementQuote() { return { ...quoteFunction(), d: pack().sha256, s: pack().bytes,
  id: d('4'), oid: d('5'), a: '987654321098', c: '2026-12-05T15:00:01Z' }; }
function candidate() { return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-05T15:00:01Z',
  title: 'TREE wallet eligibility preview source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacementQuote()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T15:00:01Z',
  requestStartedAt: '2026-12-05T15:00:00Z', baseline: { deploy: baseline() } }; }

test('only the app and controller replace two of 854 current paths without adding or removing assets', () => {
  const result = assembleFiles(inventory, overlays());
  assert.equal(Object.keys(result).length, 854);
  assert.deepEqual(Object.keys(inventory).filter(p => result[p] !== inventory[p]).sort(), [...REPLACED_PATHS].sort());
  assert.equal(Object.keys(inventory).filter(p => result[p] === inventory[p]).length, 852);
  assert.deepEqual(Object.keys(result).sort(), Object.keys(inventory).sort());
  for (const p of PROTECTED_STATIC_PATHS) assert.equal(result[p], inventory[p]);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/dapp/tree-gas-routing.js': h('a') }), /allowlist/);
  assert.throws(() => assembleFiles(inventory, { ...overlays(), '/unreviewed.js': h('a') }), /allowlist/);
  for (const p of Object.keys(DELIVERY_SOURCES)) {
    assert.throws(() => assembleFiles(inventory, { ...overlays(), [p]: inventory[p] }), /must change/);
    const changed = { ...inventory }; delete changed[p]; assert.throws(() => assembleFiles(changed, overlays()), /missing/);
  }
  const missing = { ...inventory }; delete missing['/dapp/tree-gas-routing.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /dependency is missing/);
});

test('source scope freezes all prior gas-release tools, providers, pins and protected static sources', () => {
  validateSourceScope(['dapp/swap-preview/app.js', 'dapp/tree-swap-test.js', 'netlify/lib/tree-split-planner.ts',
    'scripts/validate-tree-wallet-test.mjs', 'docs/tree-wallet-eligibility-preview.md', 'docs/tree-wallet-eligibility-validation-20261205.json',
    'tests/tree-wallet-test-routing.test.ts', '.github/workflows/verify-tree-swap-preview.yml']);
  for (const p of [...PROTECTED_STATIC_PATHS.map(p => p.slice(1)), 'netlify/lib/tree-split-types.ts',
    'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
    'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs', 'package.json', 'package-lock.json',
    'netlify.toml', 'scripts/build-feature-preview.mjs']) assert.throws(() => validateSourceScope([p]), /outside this preview scope/);
  for (const p of ['scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs', ...PROTECTED_STATIC_PATHS.map(p => p.slice(1))])
    assert(SOURCE_PATHS.includes(p), 'Reuse and protected bytes must be fingerprinted: ' + p);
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
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, checkedAt: '2026-12-05T15:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors',
      'routeDetails', 'gasDisclosure', 'simulationRequiresWallet', 'canonicalExecutionGate', 'noSwapSubmission', 'boundedTestScope'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T15:03:00Z'); validateBrowserReview(review, state(), now);
  for (const change of [r => { r.checks.boundedTestScope = false; }, r => { r.checks.gasDisclosure = false; },
    r => { r.checks.canonicalExecutionGate = false; }, r => { r.signatureRequested = true; }, r => { r.walletConnected = true; },
    r => { r.sourceCommit = h('b'); }, r => { r.origin = 'https://tree-token.xyz'; }, r => { r.errors.push('application error'); }]) {
    const value = structuredClone(review); change(value); assert.throws(() => validateBrowserReview(value, state(), now));
  }
});

test('the correct direct Cetus singleton and qualifying two-through-six route splits are eligible', () => {
  const now = Date.now();
  for (const count of [1, 2, 3, 4, 5, 6]) assert.equal(validateWalletTestQuote(quote(now, count), now).selectedRoutes, count);
  assert.equal(validateWalletTestResponse(quote(now), now).status, 'ok');
});

test('singleton eligibility refuses other pools, swapped direction and malformed transaction kinds', () => {
  const now = Date.now();
  for (const change of [q => { q.selectedPlan.type = 'split'; }, q => { q.selectedPlan.legs[0].type = 'multi-hop'; },
    q => { q.selectedPlan.legs[0].venue = 'turbos'; }, q => { q.selectedPlan.legs[0].executionKind = 'turbos'; },
    q => { q.selectedPlan.legs[0].pairId = 'other'; }, q => { q.selectedPlan.legs[0].poolIds = ['other']; },
    q => { q.selectedPlan.legs[0].aToB = false; }, q => { q.selectedPlan.legs[0].coinAType = q.tokenOut; },
    q => { q.selectedPlan.legs[0].coinBType = q.tokenIn; }, q => { q.selectedPlan.legs = []; },
    q => { q.selectedPlan.legs = Array(7).fill(q.selectedPlan.legs[0]); }]) {
    const value = quote(now); change(value); assert.throws(() => validateWalletTestQuote(value, now));
  }
});

test('the exact amount, direction, direct-pool floor, output guard, freshness and approval contract remain mandatory', () => {
  const now = Date.now();
  for (const change of [q => { q.amountIn = '10000000001'; }, q => { q.tokenIn = q.tokenOut; },
    q => { q.slippageBps = 300; }, q => { q.execution.requiresWalletApproval = false; }, q => { q.execution.requiredPool = 'other'; },
    q => { q.policy.previewOnly = true; }, q => { q.policy.minVisibleBps = 100; }, q => { q.policy.minVisibleSui = '1'; },
    q => { q.policy.maxOutputLossBps = 100; }, q => { q.policy.gasIncludedInRanking = true; },
    q => { q.baselineAmountOut = '300000000'; }, q => { q.selectedPlan.visibleAmountIn = '1'; },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now - 1).toISOString(); },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now + 60000).toISOString(); },
    q => { q.gasCandidates = []; }, q => { q.gasSearch.requiresWallet = false; },
    q => { q.selectedPlan.legs[0].poolIds = q.selectedPlan.legs[1].poolIds; },
    q => { q.selectedPlan.legs[1].amountIn = '499999999'; q.selectedPlan.legs[0].amountIn = '9500000001'; q.selectedPlan.visibleAmountIn = '499999999'; },
    q => { q.selectedPlan.legs[1].amountOut = '9000000'; q.selectedPlan.legs[0].amountOut = '251000000';
      q.selectedPlan.legs[1].minAmountOut = '8910000'; q.selectedPlan.legs[0].minAmountOut = '248490000'; }]) {
    const value = quote(now, 2); change(value); assert.throws(() => validateWalletTestQuote(value, now));
  }
});

test('an unavailable gross-winner response remains non-executable and cannot weaken its contract', () => {
  const now = Date.now(), value = quote(now);
  value.status = 'unavailable'; value.selectedPlan = null; value.reason = 'No qualifying direct Cetus winner.';
  assert.equal(validateWalletTestResponse(value, now).executableSelection, false);
  for (const change of [q => { q.selectedPlan = q.gasCandidates[0]; }, q => { q.reason = ''; },
    q => { q.execution.requiresWalletApproval = false; }, q => { q.expiresAt = new Date(now - 1).toISOString(); }]) {
    const changed = structuredClone(value); change(changed); assert.throws(() => validateWalletTestResponse(changed, now));
  }
});

test('the recorded real gas winner passes the exact controller handoff acceptance gate', () => {
  const result = validateAcceptanceEvidence(evidence);
  assert.equal(result.selectedRoutes, evidence.quote.selectedPlan.legs.length);
  assert.equal(result.checkedSimulationCount, evidence.gasComparison.candidates.length + 1);
  assert.equal(result.transactionSHA256, evidence.handoff.comparisonBytesSHA256);
  const small = structuredClone(evidence), id = small.quote.selectedPlan.id;
  small.quote.gasCandidates = small.quote.gasCandidates.filter(p => p.id === id);
  small.quote.gasSearch.candidateCount = 1;
  small.gasComparison.candidates = small.gasComparison.candidates.filter(p => p.planId === id);
  small.gasComparison.summary.candidateCount = small.gasComparison.summary.measuredCount = 1;
  small.checkedSimulationCount = 2;
  assert.equal(validateAcceptanceEvidence(small).measuredCandidates, 1, 'A complete smaller shortlist remains valid.');
});

test('acceptance rejects partial, invented, signed, mismatched or worse gas-to-controller results', () => {
  for (const change of [r => { r.success = false; }, r => { r.gasAware = false; }, r => { r.sdk.version = '2.26.1'; },
    r => { r.network = 'testnet'; }, r => { r.checksEnabled = false; }, r => { r.walletConnected = true; },
    r => { r.signed = true; }, r => { r.submitted = true; }, r => { r.forbiddenCalls.sign = 1; },
    r => { r.forbiddenCalls.execute = 1; }, r => { r.forbiddenCalls.locks = 1; },
    r => { r.gasComparison.summary.complete = false; }, r => { r.gasComparison.summary.failedCount = 1; },
    r => { r.gasComparison.summary.measuredCount--; }, r => { r.checkedSimulationCount--; },
    r => { r.gasComparison.candidates[0].status = 'failed'; }, r => { r.gasComparison.summary.globalOptimumClaimed = true; },
    r => { r.gasComparison.summary.selectedPlanId = 'other'; }, r => { r.gasComparison.candidates[1].planId = r.gasComparison.candidates[0].planId; },
    r => { const c = r.gasComparison.candidates[1]; c.gasCost = '-1000000000000'; c.netSuiOutput = (BigInt(c.simulatedAmountOut) - BigInt(c.gasCost)).toString(); },
    r => { r.handoff.exactWinningBytes = false; }, r => { r.handoff.handleConsumedOnce = false; },
    r => { r.handoff.sourceQuoteExpiryPreserved = false; }, r => { r.handoff.comparisonBytesSHA256 = d('a'); },
    r => { r.handoff.reviewBytesSHA256 = d('a'); }, r => { r.handoff.selectedRouteCount = 7; },
    r => { r.bytes.fullByteRoundTripEqual = false; }, r => { r.bytes.reviewedDigest = 'other'; },
    r => { r.bytes.signed = true; }, r => { r.review.owner = '0x' + d('b'); }, r => { r.review.plan.id = 'other'; },
    r => { r.review.expectedAmountOut = '1'; }, r => { r.review.expiresAt = '2050-01-01T00:00:00Z'; },
    r => { r.simulation.success = false; }, r => { r.simulation.checksEnabled = false; },
    r => { r.simulation.simulatedGasOwner = '0x' + d('b'); }, r => { r.simulation.directCetusEvent.json.pool = 'other'; },
    r => { r.simulation.directCetusEvent.json.atob = false; }, r => { r.simulation.directCetusEvent.json.amount_in = '1'; },
    r => { r.simulation.directCetusEvent.sender = '0x' + d('b'); }, r => { r.simulation.quoteDifferenceRaw = '1'; }]) {
    const changed = structuredClone(evidence); change(changed); assert.throws(() => validateAcceptanceEvidence(changed));
  }
});

test('new preparation evidence is fresh while immutable publication evidence remains auditable', () => {
  const completed = Date.parse(evidence.completedAt);
  validateFreshAcceptanceEvidence(evidence, completed + 1000);
  assert.throws(() => validateFreshAcceptanceEvidence(evidence, completed + 900001), /newly collected/);
  assert.throws(() => validateFreshAcceptanceEvidence(evidence, completed - 300001), /newly collected/);
  validateAcceptanceEvidence(evidence);
});
