import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  assembleFiles, compareCompleteBackend, validateReleaseRequest, validateUploadRequirements,
  validateSourceScope, validateBrowserReview, validateCandidateIdentity, validateBehaviorEvidence,
  assertPublicationReady,
  DELIVERY_SOURCES, ADDED_PATHS, EXISTING_PATHS, ORIGINAL_MAIN_SHA1, REVIEWED_BASELINE,
  BASELINE_STATIC_COUNT, BASELINE_FUNCTION_COUNT, BASELINE_SCHEDULE_COUNT,
  BROWSER_CHECKS, BROWSER_WIDTHS, PREVIEW_PATH, BEHAVIOR_TEST_PATHS,
} from '../scripts/release-tree-earn-preview.mjs';
import { SITE_ID, ACCOUNT_ID, functionsConfig } from '../scripts/release-arcade-cutoff.mjs';

const hash = value => createHash('sha1').update(value).digest('hex');
const overlays = Object.fromEntries(ADDED_PATHS.map(p => [p, hash('new:' + p)]));
const baselineFiles = {
  ...Object.fromEntries(Array.from({ length: 885 }, (_, i) => ['/preserved/' + i, hash('old:' + i)])),
  '/dapp/index.html': ORIGINAL_MAIN_SHA1,
  '/scripts/wallet.js': hash('wallet'),
  '/play/index.html': hash('arcade'),
};
const sourceCommit = 'a'.repeat(40), candidateId = 'b'.repeat(24);
const now = Date.parse('2026-12-07T18:00:00Z');
function backend() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, branch: 'main', context: 'production', functions_region: 'cmh',
    available_functions: [{ n: 'arcade-monthly', d: 'a'.repeat(64), id: 'provider-id', oid: 'original-id',
      a: '012345678901', c: '2026-12-07T03:00:00Z', r: 'nodejs24.x', rg: 'cmh', m: 1024,
      im: 'stream', s: 123, bd: { runtimeAPIVersion: 2 } }],
    function_schedules: [{ name: 'arcade-monthly', cron: '0 0 1 * *' }] };
}

test('Earn release adds exactly four paths to all 888 preserved live assets', () => {
  assert.equal(BASELINE_STATIC_COUNT, 888); assert.equal(BASELINE_FUNCTION_COUNT, 63); assert.equal(BASELINE_SCHEDULE_COUNT, 5);
  assert.equal(REVIEWED_BASELINE, '6b16ce9f44956f7af5898489');
  assert.deepEqual(ADDED_PATHS, ['/dapp/earn-preview/index.html', '/dapp/earn-preview/workspace.js',
    '/dapp/earn-preview/workspace.css', '/dapp/earn-preview/panel-router.js']);
  assert.deepEqual(EXISTING_PATHS, []);
  const combined = assembleFiles(baselineFiles, overlays);
  assert.equal(Object.keys(combined).length, 892);
  for (const [path, digest] of Object.entries(baselineFiles)) assert.equal(combined[path], digest);
  for (const path of ADDED_PATHS) assert.equal(combined[path], overlays[path]);
});

test('inventory refuses replacement, collision, missing assets and another current main page', () => {
  const missing = { ...overlays }; delete missing[ADDED_PATHS[0]];
  for (const bad of [missing, { ...overlays, '/dapp/index.html': hash('replacement') },
    { ...overlays, '/scripts/wallet.js': hash('replacement') },
    { ...overlays, [ADDED_PATHS[0]]: 'invalid' }]) assert.throws(() => assembleFiles(baselineFiles, bad));
  for (const bad of [{ ...baselineFiles, [ADDED_PATHS[0]]: hash('existing review') },
    { ...baselineFiles, '/dapp/index.html': hash('other source') },
    { ...baselineFiles, '/preserved/../escape.js': hash('escape') }]) assert.throws(() => assembleFiles(bad, overlays));
});

test('source allowlist rejects any existing wallet, transaction, backend or configuration change', () => {
  validateSourceScope([...Object.values(DELIVERY_SOURCES), ...BEHAVIOR_TEST_PATHS,
    'scripts/validate-tree-earn-preview-browser.mjs', 'docs/tree-earn-preview.md']);
  for (const pathname of ['scripts/wallet.js', 'dapp/index.html', 'production/normal-swap-static/index.html',
    'dapp/v3-workspace.js', 'dapp/victory-center.js', 'dapp/victory-transaction-core.js',
    'dapp/tree-swap-test.js', 'dapp/panel-router.js', 'netlify/preview-functions/tree-swap-plan.ts',
    'package.json', 'package-lock.json', 'netlify.toml', 'scripts/arcade-organization.js'])
    assert.throws(() => validateSourceScope([pathname]), pathname);
});

test('complete backend records, aliases, schedules and runtime settings must remain exact', () => {
  const original = backend(); compareCompleteBackend(structuredClone(original), original);
  for (const patch of [{ id: 'new-provider' }, { d: 'c'.repeat(64) }, { s: 124 }, { r: 'nodejs22.x' },
    { mo: 1024 }, { extra: true }]) {
    const changed = structuredClone(original); Object.assign(changed.available_functions[0], patch);
    assert.throws(() => compareCompleteBackend(changed, original));
  }
  const schedule = structuredClone(original); schedule.function_schedules[0].cron = '* * * * *';
  assert.throws(() => compareCompleteBackend(schedule, original));
  const region = { ...original, functions_region_overrides: [{ name: 'arcade-monthly', region: 'cmh' }] };
  assert.throws(() => compareCompleteBackend(region, original));
});

test('candidate creation binds exact static files and every original function/configuration field', () => {
  const baseline = backend(), files = assembleFiles(baselineFiles, overlays);
  const endpoint = `sites/${SITE_ID}/deploys?title=${encodeURIComponent(`TREE Earn preview source ${sourceCommit}`)}`;
  const body = { files, functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d])),
    functions_config: functionsConfig(baseline), function_schedules: baseline.function_schedules,
    draft: false, async: false, branch: 'main', commit_ref: sourceCommit };
  const options = { mode: 'candidate', endpoint, method: 'POST', baseline, files, sourceCommit, overlays, body };
  validateReleaseRequest(options);
  for (const patch of [{ functions: {} }, { functions_config: {} }, { function_schedules: [] },
    { files: overlays }, { draft: true }, { branch: 'other' }, { commit_ref: 'c'.repeat(40) }, { extra: true }])
    assert.throws(() => validateReleaseRequest({ ...options, body: { ...body, ...patch } }));
  assert.throws(() => validateReleaseRequest({ ...options, stateId: candidateId }));
  assert.throws(() => validateReleaseRequest({ ...options, endpoint: endpoint + '&other=1' }));
});

test('only new static bytes can be uploaded and only the bound new candidate can be locked', () => {
  const pathname = ADDED_PATHS[1], bytes = Buffer.from('new workspace');
  const options = { stateId: candidateId, overlays: { ...overlays, [pathname]: hash(bytes) } };
  const endpoint = `deploys/${candidateId}/files/${pathname.slice(1)}`;
  validateReleaseRequest({ ...options, mode: 'candidate', endpoint, method: 'PUT', body: bytes, binary: true });
  validateReleaseRequest({ ...options, mode: 'publish', endpoint: `deploys/${candidateId}/lock`, method: 'POST' });
  for (const mode of ['verify', 'publish', 'audit'])
    assert.throws(() => validateReleaseRequest({ ...options, mode, endpoint, method: 'PUT', body: bytes, binary: true }));
  for (const request of [
    { mode: 'candidate', endpoint, method: 'PUT', body: Buffer.from('changed'), binary: true },
    { mode: 'candidate', endpoint: `deploys/${candidateId}/files/scripts/wallet.js`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${candidateId}/functions/tree-swap-plan`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${candidateId}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `deploys/${REVIEWED_BASELINE}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `deploys/${candidateId}/lock`, method: 'POST', body: {} },
    { mode: 'publish', endpoint: `sites/${SITE_ID}/deploys/${REVIEWED_BASELINE}/restore`, method: 'POST' },
    { mode: 'audit', endpoint: `deploys/${candidateId}/lock`, method: 'POST' },
  ]) assert.throws(() => validateReleaseRequest({ ...options, ...request }));
});

test('required uploads reject old files, backend packages and missing upload manifests', () => {
  const required = { required: [overlays[ADDED_PATHS[0]]], required_functions: [], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(required, overlays);
  for (const patch of [{ required: [hash('preserved')] }, { required: [required.required[0], required.required[0]] },
    { required_functions: ['digest'] }, { required_edge_functions: ['digest'] }, { required_server: ['digest'] },
    { required_functions: undefined }]) assert.throws(() => validateUploadRequirements({ ...required, ...patch }, overlays));
});

const binding = { sourceCommit, sourceFiles: { 'dapp/earn-preview/workspace.js': 'b'.repeat(64) } };
const evidence = () => ({ schemaVersion: 1, ...binding, passed: true, testedOn: 'source-bound-isolated-node-mocks',
  startedAt: new Date(now - 2000).toISOString(), completedAt: new Date(now - 1000).toISOString(),
  suites: BEHAVIOR_TEST_PATHS, totals: { tests: 2, pass: 2, fail: 0, cancelled: 0, skipped: 0, todo: 0 },
  testNames: ['account isolation', 'workspace navigation'], tapSHA256: 'c'.repeat(64),
  networkPolicy: 'blocked-outbound-network', liveWalletTested: false,
  liveTransactionSubmitted: false, liveMainnetSimulationTested: false });
test('behavior evidence binds fresh source bytes and a complete passing offline suite', () => {
  validateBehaviorEvidence(evidence(), binding, { now, fresh: true });
  for (const patch of [{ passed: false }, { sourceCommit: 'd'.repeat(40) }, { sourceFiles: {} }, { suites: [] },
    { testedOn: 'live-wallet' }, { liveWalletTested: true }, { liveTransactionSubmitted: true },
    { liveMainnetSimulationTested: true }, { networkPolicy: 'allowed' }, { tapSHA256: 'short' },
    { totals: { ...evidence().totals, skipped: 1 } }, { testNames: [] },
    { testNames: ['duplicate', 'duplicate'] }, { completedAt: new Date(now - 31 * 60000).toISOString() }])
    assert.throws(() => validateBehaviorEvidence({ ...evidence(), ...patch }, binding, { now, fresh: true }));
});

const state = () => ({ id: candidateId, sourceCommit, createdAt: new Date(now - 60000).toISOString(),
  requestStartedAt: new Date(now - 61000).toISOString(),
  baseline: { deploy: { created_at: new Date(now - 120000).toISOString() } } });
const review = () => ({ schemaVersion: 1, ok: true, candidateId, sourceCommit,
  baseUrl: `https://${candidateId}--tree-token.netlify.app`, pagePath: PREVIEW_PATH,
  checkedAt: new Date(now).toISOString(), results: BROWSER_WIDTHS.map(width => ({ width, ok: true,
    checks: Object.fromEntries(BROWSER_CHECKS.map(key => [key, true])) })),
  walletConnected: false, signatureRequested: false, transactionSubmitted: false, errors: [] });
test('actual browser evidence binds exact candidate, source, review path and both viewport results', () => {
  validateBrowserReview(review(), state(), now);
  for (const patch of [{ candidateId: 'd'.repeat(24) }, { sourceCommit: 'd'.repeat(40) },
    { baseUrl: 'https://tree-token.xyz' }, { pagePath: '/dapp/#earn' }, { ok: false },
    { checkedAt: new Date(now - 120000).toISOString() }, { results: review().results.slice(0,1) },
    { walletConnected: true }, { signatureRequested: true }, { transactionSubmitted: true }, { errors: ['error'] }])
    assert.throws(() => validateBrowserReview({ ...review(), ...patch }, state(), now));
  for (const key of BROWSER_CHECKS) {
    const bad = review(); bad.results[1].checks[key] = false;
    assert.throws(() => validateBrowserReview(bad, state(), now));
  }
});

test('only the new manual source-bound candidate has a valid deployment identity', () => {
  const deploy = { id: candidateId, site_id: SITE_ID, created_at: state().createdAt, build_id: null,
    title: `TREE Earn preview source ${sourceCommit}`, commit_ref: null };
  validateCandidateIdentity(deploy, state(), sourceCommit);
  for (const patch of [{ id: REVIEWED_BASELINE }, { build_id: 'git-build' }, { title: 'unrelated' },
    { commit_ref: 'd'.repeat(40) }, { site_id: 'other-site' }, { created_at: new Date(now - 120000).toISOString() }])
    assert.throws(() => validateCandidateIdentity({ ...deploy, ...patch }, state(), sourceCommit));
});

test('the last publication gate rejects a completed competing publication or changed site lock', async () => {
  const calls = [];
  const site = { id: SITE_ID, account_id: ACCOUNT_ID, custom_domain: 'tree-token.xyz',
    published_deploy: { id: REVIEWED_BASELINE, locked: true } };
  const apiFor = value => async endpoint => {
    calls.push(endpoint);
    if (endpoint === `sites/${SITE_ID}/deploys?per_page=100&page=1`) return [];
    assert.equal(endpoint, `sites/${SITE_ID}`); return value;
  };
  await assertPublicationReady(apiFor(site), candidateId);
  assert.deepEqual(calls, [`sites/${SITE_ID}/deploys?per_page=100&page=1`, `sites/${SITE_ID}`]);
  for (const patch of [{ published_deploy: { id: 'd'.repeat(24), locked: true } },
    { published_deploy: { id: REVIEWED_BASELINE, locked: false } }, { id: 'other-site' },
    { account_id: 'other-account' }, { custom_domain: 'other.example' }])
    await assert.rejects(assertPublicationReady(apiFor({ ...site, ...patch }), candidateId));
});

test('publication waits, checks queued builds immediately before locking and never rebuilds backends', () => {
  const source = readFileSync(new URL('../scripts/release-tree-earn-preview.mjs', import.meta.url), 'utf8');
  const publish = source.slice(source.indexOf("    if (mode === 'publish') {"));
  assert(publish.indexOf('await waitForAllBuilds(api, state.id)') >= 0);
  assert(publish.indexOf('await assertPublicationReady(api, state.id)') > publish.indexOf('await verifyDelivery(originFor(state.id))'));
  assert(publish.indexOf('await assertPublicationReady(api, state.id)') < publish.indexOf('await api(`deploys/${state.id}/lock`, \'POST\')'));
  assert(!/package-tree-|zip-it-and-ship-it|restoreSiteDeploy|publishDeploy/.test(source));
  assert(source.includes('function_schedules: baseline.function_schedules'));
  assert(source.includes('functions_config: functionsConfig(baseline)'));
});
