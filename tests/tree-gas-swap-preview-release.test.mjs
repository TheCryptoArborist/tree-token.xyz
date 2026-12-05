import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, REPLACED_PATHS, REQUIRED_REPLACED_PATHS, ADDED_PATHS, WALLET_TEST_EXECUTION,
  assembleFiles, validateInventory, validateSourceScope,
  validatePreviewSources, existingQuoteFunction, comparePreservedBackend,
  validateUploadRequirements, validateCandidateIdentity, validateBrowserReview,
  validateAutomaticQuote, validateWalletTestQuote, validateWalletTestResponse, validateGasCandidates, validateGasEvidence, validateFreshGasEvidence, requestBytes,
} from '../scripts/release-tree-gas-swap-preview.mjs';

const h = c => c.repeat(40), d = c => c.repeat(64);
const SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
function originalFiles() {
  const files = Object.fromEntries(['/index.html', '/dapp/index.html', '/scripts/wallet.js',
    '/assets/tree-command-logo-v2-512.png', '/assets/sui-token.svg', '/assets/tree-token.png',
    '/dapp/tree-split-transaction.js', '/netlify.toml', '/play/index.html'].map((p, i) => [p, h(String(i))]));
  for (const p of REPLACED_PATHS) files[p] = h('b');
  return files;
}
function overlays() { return Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))])); }
function fn(name) {
  return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-01T00:00:00Z',
    r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024,
    bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }],
    unfamiliarProviderField: { keep: true } };
}
function quoteFunction() { return { ...fn(FUNCTION_NAME), d: CURRENT_QUOTE_DIGEST, s: 2078041, p: 10,
  ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] }; }
function baseline() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
    created_at: '2026-12-05T03:08:09Z', available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), quoteFunction()],
    function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }],
    branch: 'main', context: 'production', functions_region: 'cmh', functions_region_overrides: [],
    database_branch_id: null, blobs_region: 'us-east-2', framework: '#static',
    edge_functions_present: false, server: null, database_migrations: { files: [] } };
}
function pack() { return { sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' }; }
function replacementQuote() { return { ...quoteFunction(), d: pack().sha256, s: pack().bytes,
  id: d('4'), oid: d('5'), a: '987654321098', c: '2026-12-05T04:00:01Z' }; }
function candidate() { return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-05T04:00:01Z',
  title: 'TREE gas swap preview source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacementQuote()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T04:00:01Z',
  requestStartedAt: '2026-12-05T04:00:00Z', baseline: { deploy: baseline() } }; }

test('adds only the gas-routing module and preserves the transaction builder and unrelated paths', () => {
  const before = originalFiles(), result = assembleFiles(before, overlays());
  assert.equal(Object.keys(result).length, Object.keys(before).length + 1);
  assert.deepEqual(Object.keys(before).filter(p => result[p] !== before[p]).sort(), [...REPLACED_PATHS].sort());
  assert.deepEqual(Object.keys(result).filter(p => !Object.hasOwn(before, p)), ADDED_PATHS);
  assert.equal(result['/dapp/tree-split-transaction.js'], before['/dapp/tree-split-transaction.js']);
  assert.equal(result['/dapp/tree-gas-routing.js'], overlays()['/dapp/tree-gas-routing.js']);
  assert.equal(result['/scripts/wallet.js'], before['/scripts/wallet.js']);
  assert.equal(result['/play/index.html'], before['/play/index.html']);
  const onlyRequired = { ...overlays(), '/dapp/swap-preview/index.html': before['/dapp/swap-preview/index.html'],
    '/dapp/swap-preview/styles.css': before['/dapp/swap-preview/styles.css'] };
  assert.deepEqual(Object.keys(before).filter(p => assembleFiles(before, onlyRequired)[p] !== before[p]).sort(), [...REQUIRED_REPLACED_PATHS].sort());
});

test('rejects unapproved additions, missing modules, dependency removal and broader source edits', () => {
  const missing = originalFiles(); delete missing['/dapp/swap-preview/app.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /existing preview file/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/index.html': h('c') }), /allowlist/);
  assert.throws(() => assembleFiles({ ...originalFiles(), '/dapp/tree-gas-routing.js': h('c') }, overlays()), /already exists/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/dapp/tree-split-transaction.js': h('c') }), /allowlist/);
  const missingController = originalFiles(); delete missingController['/dapp/tree-swap-test.js'];
  assert.throws(() => assembleFiles(missingController, overlays()), /existing preview file/);
  assert.throws(() => assembleFiles({ ...originalFiles(), '/dapp/TREE-swap-test.js': h('c') }, overlays()), /Case-colliding/);
  const dependencyMissing = originalFiles(); delete dependencyMissing['/scripts/wallet.js'];
  assert.throws(() => assembleFiles(dependencyMissing, overlays()), /dependency is missing/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/dapp/swap-preview/app.js': h('b') }), /must change/);
  assert.throws(() => validateInventory({ '/Case.js': h('a'), '/case.js': h('b') }), /Case-colliding/);
  validateSourceScope(['dapp/swap-preview/app.js', 'dapp/tree-swap-test.js', 'dapp/tree-gas-routing.js', 'netlify/lib/tree-split-planner.ts',
    'scripts/validate-tree-gas-swap.mjs', 'tests/tree-gas-routing.test.mjs', 'scripts/build-feature-preview.mjs',
    'tests/sti-preview-build.test.mjs', 'tests/tree-split-quote-provider.test.ts', 'tests/tree-external-swap-quotes.test.ts']);
  for (const p of ['package-lock.json', 'scripts/wallet.js', 'netlify/functions/tree-swap-quote.ts',
    'netlify/lib/tree-swap-route.ts', 'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
    'dapp/tree-split-transaction.js', 'scripts/release-tree-swap-test-preview.mjs', 'netlify.toml'])
    assert.throws(() => validateSourceScope([p]), /outside this preview scope/);
});

test('requires explicit review and recovery controls with a scoped canonical test controller', () => {
  const html = ['routeDetails', 'testReview', 'approveSwapButton', 'cancelReviewButton', 'checkSwapButton', 'testDigest']
    .map(id => `<div id="${id}"></div>`).join('');
  const app = "import { compareGas } from '../tree-gas-routing.js'; import { createTreeSwapTestController } from '../tree-swap-test.js'; const TEST_ORIGIN = 'https://tree-token.xyz'; window.location?.origin === TEST_ORIGIN; elements.approveSwapButton.addEventListener('click', approveTestSwap);";
  const execution = "const origin = 'https://tree-token.xyz'; createTreeSwapTestController; validateWalletTestQuote; walletTestEligibility; TREE_WALLET_TEST_POLICY; TREE_WALLET_TEST_EXECUTION; TREE_SWAP_TEST_STORAGE_KEY; TREE_SPLIT_MAX_ROUTES;";
  const builder = 'export const TREE_SPLIT_MAX_ROUTES = 6;';
  const gas = 'export function compareGas() {}';
  validatePreviewSources(html, app, execution, builder, gas);
  validatePreviewSources(html, app.replace("import { createTreeSwapTestController } from '../tree-swap-test.js';",
    "const { createTreeSwapTestController } = await import('/dapp/tree-swap-test.js');"), execution, builder, gas);
  assert.throws(() => validatePreviewSources(html, app, execution, builder.replace('6', '2')), /six routes/);
  for (const html of ['<select></select>', '<input type="radio">', '<div id="comparisonRows"></div>'])
    assert.throws(() => validatePreviewSources('<details id="routeDetails"></details>' + html, app, execution));
  assert.throws(() => validatePreviewSources(html.replace('approveSwapButton', 'wrongButton'), app, execution), /control/);
  assert.throws(() => validatePreviewSources(html, app + 'wallet.signAndExecuteTransaction(tx)', execution), /scoped controller/);
  assert.throws(() => validatePreviewSources(html, app + 'client.core.executeTransaction({})', execution), /scoped controller/);
  assert.throws(() => validatePreviewSources(html, app.replace('https://tree-token.xyz', 'https://tree-token.xyz.evil.invalid'), execution), /canonical origin/);
  assert.throws(() => validatePreviewSources(html, app.replace("'click'", "'load'"), execution), /user click/);
  assert.throws(() => validatePreviewSources(html, app, execution.replace('https://tree-token.xyz', 'https://other.invalid')), /canonical-origin/);
  assert.throws(() => validatePreviewSources(html, app, execution + 'wallet.signAndExecuteTransaction(tx)'), /sign-only/);
  assert.throws(() => validatePreviewSources(html, app, execution, builder, gas + 'client.executeTransaction({})'), /must not submit/);
  assert.throws(() => validatePreviewSources(html, app.replace("import { compareGas } from '../tree-gas-routing.js';", ''), execution, builder, gas), /gas-routing module/);
});

test('retains the complete function inventory and every unrelated provider record', () => {
  assert.deepEqual(existingQuoteFunction(baseline()), quoteFunction());
  assert.deepEqual(comparePreservedBackend(candidate(), baseline(), quoteFunction(), pack()), replacementQuote());
  for (const change of [c => { c.available_functions[0].id = d('4'); },
    c => { c.available_functions[0].unfamiliarProviderField.keep = false; },
    c => { c.available_functions[0].mo = 1024; }, c => { c.available_functions.push(fn('unexpected')); },
    c => { c.available_functions.splice(0, 1); }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
});

test('allows only the replacement archive and fresh allocation metadata then pins the full record', () => {
  for (const change of [c => { c.available_functions[2].d = CURRENT_QUOTE_DIGEST; },
    c => { c.available_functions[2].s++; }, c => { c.available_functions[2].r = 'nodejs22.x'; },
    c => { c.available_functions[2].im = 'buffer'; }, c => { c.available_functions[2].m = 2048; },
    c => { c.available_functions[2].a = 'invalid'; }, c => { c.available_functions[2].ro[0].p = '/api/*'; },
    c => { c.available_functions[2].unfamiliarProviderField.keep = false; }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
  const changed = candidate(); changed.available_functions[2].id = d('6');
  assert.throws(() => comparePreservedBackend(changed, baseline(), quoteFunction(), pack(), replacementQuote()), /Pinned complete/);
});

test('preserves schedules and all deployment runtime settings', () => {
  for (const change of [c => { c.function_schedules[0].cron = '* * * * *'; }, c => { c.function_schedules = []; },
    c => { c.context = 'deploy-preview'; }, c => { c.functions_region_overrides.push({ name: FUNCTION_NAME, region: 'cmh' }); },
    c => { c.blobs_region = 'us-west-2'; }, c => { c.server = { bundle: 'unexpected' }; }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
});

test('permits only changed allowlisted static assets and one prepared quote archive upload', () => {
  const request = { required: [Object.values(overlays())[0]], required_functions: [pack().sha256], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(request, overlays(), pack(), originalFiles());
  for (const key of ['required_edge_functions', 'required_server'])
    assert.throws(() => validateUploadRequirements({ ...request, [key]: [pack().sha256] }, overlays(), pack(), originalFiles()));
  assert.throws(() => validateUploadRequirements({ ...request, required_functions: [CURRENT_QUOTE_DIGEST] }, overlays(), pack(), originalFiles()));
  assert.throws(() => validateUploadRequirements({ ...request, required: [h('a')] }, overlays(), pack(), originalFiles()));
  const unchangedStyle = { ...overlays(), '/dapp/swap-preview/styles.css': originalFiles()['/dapp/swap-preview/styles.css'] };
  assert.throws(() => validateUploadRequirements({ ...request, required: [unchangedStyle['/dapp/swap-preview/styles.css']] }, unchangedStyle, pack(), originalFiles()), /unchanged or unapproved/);
});

test('candidate identity refuses baseline restoration, older candidates or changed source bindings', () => {
  validateCandidateIdentity(candidate(), state(), SOURCE);
  for (const change of [s => { s.id = REVIEWED_BASELINE; }, s => { s.createdAt = '2026-12-04T00:00:00Z'; },
    s => { s.requestStartedAt = '2026-12-06T00:00:00Z'; }]) {
    const data = state(); change(data); assert.throws(() => validateCandidateIdentity(candidate(), data, SOURCE));
  }
  assert.throws(() => validateCandidateIdentity({ ...candidate(), title: 'Another release' }, state(), SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), commit_ref: h('b') }, state(), SOURCE));
});

test('browser review binds actual candidate UI and off-canonical execution blocking without a wallet', () => {
  const review = { schemaVersion: 1, validated: true, candidateId: CANDIDATE, sourceCommit: SOURCE,
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, checkedAt: '2026-12-05T04:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors', 'routeDetails', 'gasDisclosure', 'simulationRequiresWallet', 'canonicalExecutionGate', 'noSwapSubmission'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T04:03:00Z'); validateBrowserReview(review, state(), now);
  for (const change of [r => { r.candidateId = REVIEWED_BASELINE; }, r => { r.sourceCommit = h('b'); },
    r => { r.origin = 'https://tree-token.xyz'; }, r => { r.checkedAt = '2026-12-04T00:00:00Z'; },
    r => { r.checks.noRouteSelectors = false; }, r => { r.checks.canonicalExecutionGate = false; }, r => { r.errors = ['application error']; },
    r => { r.checks.gasDisclosure = false; }, r => { r.checks.simulationRequiresWallet = false; },
    r => { r.signatureRequested = true; }, r => { r.swapSubmitted = true; }]) {
    const data = structuredClone(review); change(data); assert.throws(() => validateBrowserReview(data, state(), now));
  }
});

test('live automatic quote verification rejects policy drift and unavailable or stale plans', () => {
  const now = Date.now(), fixture = walletQuote(now);
  const request = { tokenIn: fixture.tokenIn, tokenOut: fixture.tokenOut, amountIn: fixture.amountIn };
  const quote = { ...fixture, schemaVersion: 2, mode: 'automatic', policy: { ...fixture.policy, previewOnly: true } };
  validateAutomaticQuote(quote, request, now);
  for (const change of [q => { q.policy.minVisibleBps = 1000; }, q => { q.policy.maxOutputLossBps = 100; },
    q => { q.policy.minVisibleSui = '1'; }, q => { q.selectedPlan = null; }, q => { q.search.maxParallelLegs = 2; },
    q => { q.selectedPlan.visibleAmountIn = '499999999'; }, q => { q.expiresAt = new Date(now - 1).toISOString(); }]) {
    const data = structuredClone(quote); change(data); assert.throws(() => validateAutomaticQuote(data, request, now));
  }
});

function walletQuote(now) {
  const tokenIn = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE', tokenOut = '0x2::sui::SUI';
  const generatedAt = new Date(now - 1000).toISOString(), expiresAt = new Date(now + 29000).toISOString();
  const base = { tokenIn, tokenOut, amountIn: WALLET_TEST_EXECUTION.amountIn };
  const legs = [{ type: 'direct', venue: 'suidex', pairId: 'v2pool', poolIds: ['v2pool'], tokenIn, tokenOut,
    amountIn: '9000000000', amountOut: '234000000', minAmountOut: '231660000' },
  { type: 'direct', venue: 'cetus', pairId: WALLET_TEST_EXECUTION.requiredPool, poolIds: [WALLET_TEST_EXECUTION.requiredPool], tokenIn, tokenOut,
    amountIn: '1000000000', amountOut: '26000000', minAmountOut: '25740000' }];
  const selectedPlan = { ...base, id: 'quoted-plan', type: 'split', slippageBps: 100, minVisibleBps: 500, generatedAt, expiresAt,
    amountOut: '260000000', minAmountOut: '257400000', visibleAmountIn: '1000000000', gasEstimate: null, legs };
  return { ...base, schemaVersion: 3, mode: 'wallet-test', status: 'ok', decimalsIn: 6, decimalsOut: 9,
    slippageBps: 100, generatedAt, expiresAt, baselineAmountOut: '260000000',
    search: { maxParallelLegs: 6, globalOptimumClaimed: false },
    execution: { ...WALLET_TEST_EXECUTION },
    policy: { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
      maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false },
    selectedPlan, gasCandidates: [selectedPlan],
    gasSearch: { method: 'quoted-subset-shortlist', maxCandidates: 8, eligibleSubsets: 1, candidateCount: 1,
      requiresWallet: true, globalOptimumClaimed: false } };
}

test('live small-test quote is bound to the exact sell, policy and user-approval contract', () => {
  const now = Date.now(), quote = walletQuote(now);
  const checked = validateWalletTestQuote(quote, now);
  assert.equal(checked.executionId, 'tree-sell-10000-v1'); assert.equal(checked.quoteOnly, true);
  assert.equal(checked.cetusAmountIn, '1000000000');
  for (const change of [q => { q.schemaVersion = 2; }, q => { q.mode = 'automatic'; },
    q => { q.status = 'unavailable'; }, q => { q.tokenIn = '0x2::sui::SUI'; },
    q => { q.amountIn = '10000000001'; }, q => { q.slippageBps = 300; },
    q => { q.execution.amountIn = '10000000001'; }, q => { q.execution.chain = 'sui:testnet'; },
    q => { q.execution.requiresWalletApproval = false; }, q => { q.execution.requiredPool = 'another-pool'; },
    q => { q.policy.previewOnly = true; }, q => { q.policy.maxOutputLossBps = 100; },
    q => { q.policy.minVisibleSui = '1'; }, q => { q.execution.override = true; }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateWalletTestQuote(changed, now));
  }
});

test('gas-shortlist metadata requires bounded measured-owner selection without a server gas claim', () => {
  const now = Date.now(), quote = walletQuote(now);
  const request = { tokenIn: quote.tokenIn, tokenOut: quote.tokenOut, amountIn: quote.amountIn };
  assert.equal(validateGasCandidates(quote, request).gasCandidateCount, 1);
  for (const change of [q => { q.gasCandidates = []; }, q => { q.gasCandidates = Array(9).fill(q.selectedPlan); },
    q => { delete q.gasSearch; }, q => { q.gasSearch.method = 'net-optimal'; },
    q => { q.gasSearch.maxCandidates = 9; }, q => { q.gasSearch.candidateCount = 2; },
    q => { q.gasSearch.eligibleSubsets = 0; }, q => { q.gasSearch.eligibleSubsets = 64; },
    q => { q.gasSearch.eligibleSubsets = 1.5; }, q => { q.gasSearch.requiresWallet = false; },
    q => { q.gasSearch.globalOptimumClaimed = true; }, q => { q.gasSearch.extra = true; }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateGasCandidates(changed, request));
  }
});

test('every shortlisted plan preserves the exact quote, protected economics and gross winner', () => {
  const quote = walletQuote(Date.now()), request = { tokenIn: quote.tokenIn, tokenOut: quote.tokenOut, amountIn: quote.amountIn };
  for (const change of [q => { q.gasCandidates[0].gasEstimate = '1000'; }, q => { delete q.gasCandidates[0].gasEstimate; },
    q => { q.gasCandidates[0].id = ''; }, q => { q.gasCandidates[0].amountIn = '1'; },
    q => { q.gasCandidates[0].tokenOut = q.tokenIn; }, q => { q.gasCandidates[0].expiresAt = '2050-01-01T00:00:00Z'; },
    q => { q.gasCandidates[0].generatedAt = '2000-01-01T00:00:00Z'; },
    q => { q.gasCandidates[0].slippageBps = 300; }, q => { q.gasCandidates[0].minVisibleBps = 1000; },
    q => { q.baselineAmountOut = '300000000'; },
    q => { q.gasCandidates[0].visibleAmountIn = '499999999'; q.gasCandidates[0].legs[0].amountIn = '9500000001'; q.gasCandidates[0].legs[1].amountIn = '499999999'; },
    q => { q.gasCandidates[0].legs[1].amountOut = '9000000'; q.gasCandidates[0].legs[0].amountOut = '251000000';
      q.gasCandidates[0].legs[1].minAmountOut = '8910000'; q.gasCandidates[0].legs[0].minAmountOut = '248490000'; },
    q => { q.gasCandidates[0].legs[0].poolIds = q.gasCandidates[0].legs[1].poolIds; },
    q => { q.gasCandidates.push(structuredClone(q.gasCandidates[0])); q.gasSearch.candidateCount = q.gasSearch.eligibleSubsets = 2; },
    q => { q.selectedPlan = { ...q.selectedPlan, id: 'missing-gross-winner' }; },
    q => { q.selectedPlan = { ...q.selectedPlan, amountOut: '259000000' }; }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateGasCandidates(changed, request));
  }
});

test('legacy GET may decline its gross winner while retaining truthful gas candidates and the bounded contract', () => {
  const now = Date.now(), quote = { ...walletQuote(now), status: 'unavailable', selectedPlan: null,
    reason: 'The gross winner uses only direct Turbos; the client must measure the automatic shortlist.' };
  const checked = validateWalletTestResponse(quote, now);
  assert.equal(checked.status, 'unavailable'); assert.equal(checked.executableSelection, false);
  assert.equal(checked.gasCandidateCount, 1); assert.equal(checked.quoteOnly, true);
  const empty = { ...quote, gasCandidates: [], gasSearch: { ...quote.gasSearch, candidateCount: 0, eligibleSubsets: 0 } };
  assert.equal(validateWalletTestResponse(empty, now).gasCandidateCount, 0);
  assert.equal(validateWalletTestResponse(walletQuote(now), now).status, 'ok');
  for (const change of [q => { q.schemaVersion = 2; }, q => { q.mode = 'automatic'; }, q => { q.status = 'ok'; },
    q => { q.amountIn = '10000000001'; }, q => { q.execution.requiresWalletApproval = false; },
    q => { q.execution.requiredPool = 'other'; }, q => { q.policy.previewOnly = true; },
    q => { q.policy.gasIncludedInRanking = true; }, q => { q.reason = ''; },
    q => { q.selectedPlan = q.gasCandidates[0]; }, q => { q.expiresAt = new Date(now - 1).toISOString(); },
    q => { q.expiresAt = new Date(now + 60000).toISOString(); }, q => { q.search.globalOptimumClaimed = true; }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateWalletTestResponse(changed, now));
  }
});

function gasEvidence(now) {
  const cases = [
    { name: 'automatic-buy-10-sui', direction: 'buy', amountIn: '10000000000' },
    { name: 'automatic-sell-10000-tree', direction: 'sell', amountIn: '10000000000' },
    { name: 'automatic-sell-500000-tree', direction: 'sell', amountIn: '500000000000' },
  ];
  return { schemaVersion: 1, classification: 'READ_ONLY_GAS_ROUTING_VALIDATION', sdkVersion: '2.23.1',
    checksEnabled: true, success: true, walletConnected: false, signed: false, submitted: false,
    owner: '0x' + d('a'), network: 'mainnet', forbiddenCalls: { execute: 0, sign: 0 },
    collectedAt: new Date(now - 90000).toISOString(), completedAt: new Date(now - 1000).toISOString(),
    results: cases.map(scenario => ({ ...scenario, success: true, checksEnabled: true, signed: false, submitted: false,
      exactWinningBytesResimulated: true, sourceGrossPlan: { id: 'original' }, routeCount: 2, gasCost: '2000',
      allocations: [{ amountIn: '9500000000' }, { amountIn: '500000000' }], inspection: { success: true },
      summary: { method: 'checked-owner-shortlist', objective: scenario.direction === 'buy' ? 'tree-per-total-sui' : 'net-sui-output',
        complete: true, globalOptimumClaimed: false, failedCount: 0, candidateCount: 2, measuredCount: 2,
        originalPlanId: 'original', selectedPlanId: 'winner', gasCost: '2000' },
      candidates: ['original', 'winner'].map(planId => ({ planId, status: 'measured', routeCount: 2,
        simulatedAmountOut: '1000000', gasCost: '2000' })) })) };
}

test('gas acceptance evidence requires all live cases and complete unsigned SDK-matched comparisons', () => {
  const now = Date.now(), report = gasEvidence(now);
  assert.equal(validateGasEvidence(report).cases, 3);
  assert.equal(validateFreshGasEvidence(report, now).owner, report.owner);
  for (const change of [r => { r.schemaVersion = 2; }, r => { r.classification = 'UNIT_TEST'; },
    r => { r.sdkVersion = '2.26.1'; }, r => { r.checksEnabled = false; }, r => { r.success = false; },
    r => { r.walletConnected = true; }, r => { r.signed = true; }, r => { r.submitted = true; },
    r => { r.owner = '0x1'; }, r => { r.owner = '0x' + d('0'); }, r => { r.network = 'testnet'; },
    r => { r.forbiddenCalls.execute = 1; }, r => { r.forbiddenCalls.sign = 1; },
    r => { r.collectedAt = 'invalid'; }, r => { r.completedAt = new Date(now - 100000).toISOString(); },
    r => { r.results.pop(); }, r => { r.results[2].name = 'another-case'; },
    r => { r.results[2].name = r.results[1].name; }, r => { r.results[0].amountIn = '1'; },
    r => { r.results[1].direction = 'buy'; }, r => { r.results[0].success = false; },
    r => { r.results[0].checksEnabled = false; }, r => { r.results[0].signed = true; },
    r => { r.results[0].submitted = true; }, r => { r.results[0].exactWinningBytesResimulated = false; },
    r => { r.results[0].summary.complete = false; }, r => { r.results[0].summary.globalOptimumClaimed = true; },
    r => { r.results[0].summary.measuredCount = 1; }, r => { r.results[0].summary.failedCount = 1; },
    r => { r.results[0].summary.objective = 'raw-output'; }, r => { r.results[0].candidates = []; },
    r => { r.results[0].candidates[0].status = 'failed'; }, r => { r.results[0].candidates[0].gasCost = null; },
    r => { r.results[0].candidates[0].simulatedAmountOut = '0'; },
    r => { r.results[0].candidates[1].planId = 'original'; }, r => { r.results[0].summary.selectedPlanId = 'missing'; },
    r => { r.results[0].sourceGrossPlan.id = 'other'; }, r => { r.results[0].allocations = []; },
    r => { r.results[0].gasCost = '1000'; }, r => { r.results[0].inspection.success = false; }]) {
    const changed = structuredClone(report); change(changed);
    assert.throws(() => validateGasEvidence(changed));
  }
});

test('fresh preparation evidence is time-bounded while the immutable publication evidence remains auditable', () => {
  const now = Date.now(), report = gasEvidence(now);
  validateGasEvidence(report);
  assert.throws(() => validateFreshGasEvidence(report, now + 900001), /newly collected/);
  const future = gasEvidence(now + 600000);
  assert.throws(() => validateFreshGasEvidence(future, now), /newly collected/);
  const longRun = gasEvidence(now); longRun.collectedAt = new Date(now - 601001).toISOString();
  assert.throws(() => validateFreshGasEvidence(longRun, now), /bounded collection window/);
  validateGasEvidence(longRun);
});

test('three through six complete routes pass both automatic and wallet-test allocation checks', () => {
  const now = Date.now();
  for (const count of [3, 4, 5, 6]) {
    const quote = walletQuote(now), base = quote.selectedPlan.legs[0], indexed = quote.selectedPlan.legs[1];
    const portions = BigInt(count - 1);
    quote.selectedPlan.legs = Array.from({ length: count - 1 }, (_, i) => ({ ...base,
      pairId: 'independent-pool-' + i, poolIds: ['independent-pool-' + i],
      amountIn: (BigInt(base.amountIn) / portions).toString(),
      amountOut: (BigInt(base.amountOut) / portions).toString(),
      minAmountOut: (BigInt(base.minAmountOut) / portions).toString() })).concat([indexed]);
    assert.equal(validateWalletTestQuote(quote, now).selectedRoutes, count);
    const automatic = { ...quote, schemaVersion: 2, mode: 'automatic', policy: { ...quote.policy, previewOnly: true } };
    const request = { tokenIn: quote.tokenIn, tokenOut: quote.tokenOut, amountIn: quote.amountIn };
    assert.equal(validateAutomaticQuote(automatic, request, now).selectedRoutes, count);
    const changed = structuredClone(quote); changed.selectedPlan.legs.at(-2).poolIds = changed.selectedPlan.legs[0].poolIds;
    assert.throws(() => validateWalletTestQuote(changed, now), /reuses a liquidity pool/);
  }
  const overLimit = walletQuote(now); overLimit.selectedPlan.legs = Array(7).fill(overLimit.selectedPlan.legs[0]);
  assert.throws(() => validateWalletTestQuote(overLimit, now), /six complete routes/);
  for (const maxParallelLegs of [2, 7]) {
    const stale = walletQuote(now); stale.search.maxParallelLegs = maxParallelLegs;
    assert.throws(() => validateWalletTestQuote(stale, now));
  }
});

test('small-test quote requires disjoint routes and direct Cetus participation', () => {
  const now = Date.now(), quote = walletQuote(now);
  for (const change of [q => { q.selectedPlan = null; }, q => { q.selectedPlan.type = 'direct'; },
    q => { q.selectedPlan.legs.pop(); }, q => { q.selectedPlan.legs.push(structuredClone(q.selectedPlan.legs[0])); },
    q => { q.selectedPlan.legs[1].type = 'multi-hop'; }, q => { q.selectedPlan.legs[1].venue = 'turbos'; },
    q => { q.selectedPlan.legs[1].pairId = 'another-pool'; },
    q => { q.selectedPlan.legs[1].poolIds = ['another-pool']; },
    q => { q.selectedPlan.legs[0].poolIds.push(WALLET_TEST_EXECUTION.requiredPool); },
    q => { q.selectedPlan.legs[1].amountIn = '499999999'; q.selectedPlan.legs[0].amountIn = '9500000001'; q.selectedPlan.visibleAmountIn = '499999999'; },
    q => { q.selectedPlan.visibleAmountIn = '9999999999'; }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateWalletTestQuote(changed, now));
  }
});

test('small-test quote enforces output protection, meaningful visibility, conserved totals and freshness', () => {
  const now = Date.now(), quote = walletQuote(now);
  for (const change of [q => { q.baselineAmountOut = '262000000'; },
    q => { q.selectedPlan.amountIn = '1'; }, q => { q.selectedPlan.legs[0].amountOut = '234000001'; },
    q => { q.selectedPlan.legs[1].minAmountOut = '25740001'; },
    q => { q.selectedPlan.minAmountOut = '260000001'; },
    q => { q.selectedPlan.legs[1].amountOut = '9000000'; q.selectedPlan.legs[0].amountOut = '251000000';
      q.selectedPlan.legs[1].minAmountOut = '8910000'; q.selectedPlan.legs[0].minAmountOut = '248490000'; },
    q => { q.selectedPlan.legs[0].venue = 'turbos';
      q.selectedPlan.legs[0].pairId = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
      q.selectedPlan.legs[0].poolIds = [q.selectedPlan.legs[0].pairId]; q.selectedPlan.visibleAmountIn = q.amountIn;
      q.selectedPlan.legs[1].amountOut = '9000000'; q.selectedPlan.legs[0].amountOut = '251000000';
      q.selectedPlan.legs[1].minAmountOut = '8910000'; q.selectedPlan.legs[0].minAmountOut = '248490000'; },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now - 1).toISOString(); },
    q => { q.expiresAt = q.selectedPlan.expiresAt = new Date(now + 60000).toISOString(); },
    q => { q.selectedPlan.generatedAt = new Date(now - 2000).toISOString(); },
    q => { q.generatedAt = q.selectedPlan.generatedAt = new Date(now + 5000).toISOString(); }]) {
    const changed = structuredClone(quote); change(changed);
    assert.throws(() => validateWalletTestQuote(changed, now));
  }
});

test('read-only network retry covers connection and body resets and is bounded', async () => {
  let calls = 0;
  const noWait = async () => {};
  const bodyReset = { status: 200, ok: true, headers: new Headers(), arrayBuffer: async () => { throw Object.assign(Error('reset'), { code: 'ECONNRESET' }); } };
  const reply = await requestBytes('https://example.invalid/read', {}, async () => {
    calls++; if (calls === 1) throw Object.assign(Error('reset'), { code: 'ECONNRESET' });
    if (calls === 2) return bodyReset; return new Response('complete');
  }, noWait);
  assert.equal(calls, 3); assert.equal(reply.bytes.toString(), 'complete');
  calls = 0;
  await assert.rejects(requestBytes('https://example.invalid/read', {}, async () => { calls++; throw Error('reset'); }, noWait));
  assert.equal(calls, 3);
  calls = 0;
  const invalid = await requestBytes('https://example.invalid/read', {}, async () => { calls++; return new Response('invalid', { status: 400 }); }, noWait);
  assert.equal(invalid.status, 400); assert.equal(calls, 1);
});

test('publication and upload mutations are never automatically retried', async () => {
  for (const method of ['POST', 'PUT']) {
    let calls = 0;
    await assert.rejects(requestBytes('https://example.invalid/mutation', { method }, async () => {
      calls++; return { arrayBuffer: async () => { throw Object.assign(Error('reset'), { code: 'ECONNRESET' }); } };
    }, async () => {}), /Inspect deployment state/);
    assert.equal(calls, 1);
  }
});
