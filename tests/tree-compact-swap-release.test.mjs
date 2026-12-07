import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assembleFiles, compareCompleteBackend, validateReleaseRequest, validateSourceScope,
  validateBrowserReview, validateCandidateIdentity, validateMainSources, DELIVERY_SOURCES,
  EXISTING_PATHS, ADDED_PATHS, ORIGINAL_MAIN_SHA1, MAIN_SOURCE, PROTECTED_SOURCE_COMMIT,
  REVIEWED_BASELINE, BROWSER_CHECKS } from '../scripts/release-tree-compact-swap.mjs';
import { BEHAVIOR_TEST_PATHS, REQUIRED_BEHAVIOR_TESTS, validateBehaviorEvidence } from '../scripts/validate-tree-compact-swap-behavior.mjs';
import { SITE_ID } from '../scripts/release-arcade-cutoff.mjs';

const hash = value => createHash('sha1').update(value).digest('hex');
const overlays = Object.fromEntries(Object.keys(DELIVERY_SOURCES).map(p => [p, hash('new:' + p)]));
const baseline = { ...Object.fromEntries(EXISTING_PATHS.map(p => [p, hash('old:' + p)])),
  '/dapp/index.html': ORIGINAL_MAIN_SHA1, '/scripts/wallet.js': hash('wallet'), '/play/index.html': hash('arcade') };
test('static assembly preserves every captured path and adds only the comparison module', () => {
  const files = assembleFiles(baseline, overlays);
  assert.deepEqual(ADDED_PATHS, ['/dapp/tree-swap-comparison.js']);
  assert.equal(Object.keys(files).length, Object.keys(baseline).length + 1);
  assert.equal(files['/scripts/wallet.js'], baseline['/scripts/wallet.js']);
  assert.equal(files['/play/index.html'], baseline['/play/index.html']);
  for (const bad of [{ ...overlays, '/index.html': hash('replace root') },
    { ...overlays, '/dapp/tree-swap-test.js': hash('replace protected controller') },
    { ...overlays, '/dapp/swap-main.css': baseline['/dapp/swap-main.css'] }])
    assert.throws(() => assembleFiles(baseline, bad));
  assert.throws(() => assembleFiles({ ...baseline, [ADDED_PATHS[0]]: hash('collision') }, overlays));
  assert.throws(() => assembleFiles({ ...baseline, '/dapp/index.html': hash('different live page') }, overlays));
});
test('source scope protects backend, transaction, wallet, receipt and dependency implementations', () => {
  validateSourceScope([...Object.values(DELIVERY_SOURCES), ...BEHAVIOR_TEST_PATHS]);
  for (const file of ['netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts',
    'dapp/tree-swap-test.js', 'dapp/tree-split-transaction.js', 'dapp/tree-gas-routing.js',
    'dapp/tree-swap-receipt.js', 'scripts/wallet.js', 'package.json', 'package-lock.json',
    'netlify.toml', 'dapp/swap-preview/index.html', 'dapp/swap-preview/styles.css'])
    assert.throws(() => validateSourceScope([file]), file);
});
test('main HTML changes stay inside the swap section and its two entry cache queries', () => {
  const original = execFileSync('git', ['show', `${PROTECTED_SOURCE_COMMIT}:${MAIN_SOURCE}`]);
  const text = original.toString('utf8');
  const changed = text.replace('id="treeNormalSwap"', 'id="treeNormalSwap" data-fixture="compact"')
    .replace('swap-main.css?v=20261207-normal1', 'swap-main.css?v=compact')
    .replace('swap-preview/app.js?v=20261207-normal1', 'swap-preview/app.js?v=compact');
  validateMainSources(original, Buffer.from(changed));
  assert.throws(() => validateMainSources(original, Buffer.from(changed.replace('<head>', '<head><script>alter()</script>'))));
  assert.throws(() => validateMainSources(original, Buffer.from(changed.replace('id="treeSwapWorkspace"', 'id="removedWorkspace"'))));
  assert.throws(() => validateMainSources(Buffer.from('unrelated original'), Buffer.from(changed)));
});
test('all complete provider/runtime records and schedules remain identical', () => {
  const deploy = { id: REVIEWED_BASELINE, site_id: SITE_ID, branch: 'main', context: 'production', functions_region: 'cmh',
    available_functions: [{ n: 'arcade-monthly', d: 'a'.repeat(64), id: 'provider-id', oid: 'original-id', a: 'js', c: '2026-12-07T03:00:00Z',
      r: 'nodejs24.x', rg: 'cmh', m: 1024, im: 'stream', s: 123, bd: { runtimeAPIVersion: 2 } }],
    function_schedules: [{ name: 'arcade-monthly', cron: '0 0 1 * *' }] };
  compareCompleteBackend(structuredClone(deploy), deploy);
  for (const patch of [{ id: 'new-provider' }, { d: 'b'.repeat(64) }, { s: 124 }, { r: 'nodejs22.x' }, { extra: true }]) {
    const changed = structuredClone(deploy); Object.assign(changed.available_functions[0], patch);
    assert.throws(() => compareCompleteBackend(changed, deploy));
  }
  const changed = structuredClone(deploy); changed.function_schedules[0].cron = '* * * * *';
  assert.throws(() => compareCompleteBackend(changed, deploy));
});
test('remote mutations allow only scoped static uploads and the exact new candidate lock', () => {
  const stateId = 'b'.repeat(24), bytes = Buffer.from('comparison');
  const options = { stateId, overlays: { '/dapp/tree-swap-comparison.js': hash(bytes) } };
  const endpoint = `deploys/${stateId}/files/dapp/tree-swap-comparison.js`;
  validateReleaseRequest({ ...options, mode: 'candidate', endpoint, method: 'PUT', body: bytes, binary: true });
  validateReleaseRequest({ ...options, mode: 'publish', endpoint: `deploys/${stateId}/lock`, method: 'POST' });
  for (const mode of ['verify', 'publish', 'audit'])
    assert.throws(() => validateReleaseRequest({ ...options, mode, endpoint, method: 'PUT', body: bytes, binary: true }));
  for (const request of [
    { mode: 'candidate', endpoint, method: 'PUT', body: Buffer.from('different'), binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/functions/tree-swap-plan`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/files/scripts/wallet.js`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `deploys/${REVIEWED_BASELINE}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `sites/${SITE_ID}/deploys/${REVIEWED_BASELINE}/restore`, method: 'POST' },
    { mode: 'audit', endpoint: `deploys/${stateId}/lock`, method: 'POST' },
  ]) assert.throws(() => validateReleaseRequest({ ...options, ...request }));
});

const now = Date.parse('2026-12-07T04:00:00Z');
const binding = { sourceCommit: 'a'.repeat(40), sourceFiles: { 'dapp/swap-preview/app.js': 'b'.repeat(64) } };
const evidence = () => ({ schemaVersion: 1, ...binding, passed: true, testedOn: 'source-bound-isolated-node-mocks',
  startedAt: new Date(now - 2000).toISOString(), completedAt: new Date(now - 1000).toISOString(),
  suites: BEHAVIOR_TEST_PATHS, totals: { tests: REQUIRED_BEHAVIOR_TESTS.length, pass: REQUIRED_BEHAVIOR_TESTS.length, fail: 0, cancelled: 0, skipped: 0, todo: 0 },
  testNames: [...REQUIRED_BEHAVIOR_TESTS], tapSHA256: 'c'.repeat(64),
  networkPolicy: 'blocked-outbound-network', liveWalletTested: false, liveTransactionSubmitted: false,
  liveMainnetSimulationTested: false });
test('mocked behavior evidence requires fresh exact source, complete passing suites and honest attribution', () => {
  validateBehaviorEvidence(evidence(), binding, { now, fresh: true });
  for (const patch of [{ passed: false }, { sourceCommit: 'd'.repeat(40) }, { sourceFiles: {} }, { suites: [] },
    { testedOn: 'live-wallet' }, { liveWalletTested: true }, { liveTransactionSubmitted: true },
    { liveMainnetSimulationTested: true }, { networkPolicy: 'allowed' }, { tapSHA256: 'short' },
    { totals: { ...evidence().totals, fail: 1 } }, { totals: { ...evidence().totals, skipped: 1 } },
    { testNames: [] }, { completedAt: new Date(now - 31 * 60000).toISOString() }])
    assert.throws(() => validateBehaviorEvidence({ ...evidence(), ...patch }, binding, { now, fresh: true }));
  validateBehaviorEvidence(evidence(), binding, { now: now + 3600000 });
});
test('actual browser review binds the exact candidate and labels mocked wallet behavior separately', () => {
  const state = { id: 'c'.repeat(24), sourceCommit: binding.sourceCommit, createdAt: new Date(now - 60000).toISOString(), behaviorSHA256: 'd'.repeat(64) };
  const review = { validated: true, candidateId: state.id, sourceCommit: state.sourceCommit,
    origin: `https://${state.id}--tree-token.netlify.app`, mainPath: '/dapp/#swap',
    checkedAt: new Date(now).toISOString(), viewportWidths: [375, 1280],
    checks: Object.fromEntries(BROWSER_CHECKS.map(key => [key, true])),
    behaviorEvidence: { testedOn: 'source-bound-isolated-node-mocks', sourceCommit: state.sourceCommit, sha256: state.behaviorSHA256 },
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  validateBrowserReview(review, state, now);
  for (const patch of [{ candidateId: 'd'.repeat(24) }, { origin: 'http://localhost:3000' }, { viewportWidths: [1280] },
    { sourceCommit: 'e'.repeat(40) }, { walletConnected: true }, { signatureRequested: true }, { swapSubmitted: true },
    { checks: { ...review.checks, routeComparisonToggle: false } },
    { checks: { ...review.checks, sharedTheme: false } },
    { behaviorEvidence: { ...review.behaviorEvidence, sha256: 'e'.repeat(64) } },
    { behaviorEvidence: { ...review.behaviorEvidence, testedOn: 'connected-user-wallet' } }])
    assert.throws(() => validateBrowserReview({ ...review, ...patch }, state, now));
});
test('candidate identity refuses old, unrelated or mutated deployments', () => {
  const state = { id: 'c'.repeat(24), sourceCommit: binding.sourceCommit,
    createdAt: new Date(now).toISOString(), requestStartedAt: new Date(now - 1000).toISOString(),
    baseline: { deploy: { created_at: new Date(now - 60000).toISOString() } } };
  const deploy = { id: state.id, site_id: SITE_ID, created_at: state.createdAt,
    title: `TREE compact swap source ${binding.sourceCommit}`, commit_ref: null };
  validateCandidateIdentity(deploy, state, binding.sourceCommit);
  for (const patch of [{ id: REVIEWED_BASELINE }, { title: 'another source' }, { commit_ref: 'd'.repeat(40) },
    { created_at: new Date(now - 120000).toISOString() }])
    assert.throws(() => validateCandidateIdentity({ ...deploy, ...patch }, state, binding.sourceCommit));
});
test('release preserves all functions and allows no backend rebuild or publication upload', () => {
  const source = readFileSync(new URL('../scripts/release-tree-compact-swap.mjs', import.meta.url), 'utf8');
  assert(source.includes('functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d]))'));
  assert(source.includes('function_schedules: baseline.function_schedules'));
  assert(source.includes('functions_config: functionsConfig(baseline)'));
  assert(source.includes('await waitForAllBuilds(api, state.id); await assertBaseline();'));
  assert(source.includes("for (const key of ['required_functions', 'required_edge_functions', 'required_server']) assert.equal(d[key].length, 0"));
  assert(!/package-tree-|zip-it-and-ship-it|restoreSiteDeploy|publishDeploy/.test(source));
  assert(source.includes('https://tree-token.xyz/dapp/#swap'));
});
