import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  assembleFiles, compareCompleteBackend, validateReleaseRequest, validateUploadRequirements,
  validateSourceScope, validateBrowserReview, validateCandidateIdentity, validateBehaviorEvidence, validateUnsignedExitEvidence,
  assertPublicationReady, assertPreparationReady, waitForReleaseBuilds, isIsolatedManualPreview,
  DELIVERY_SOURCES, DELIVERY_PATHS, ADDED_PATHS, EXISTING_PATHS, REVIEWED_PREVIEW_SHA1, ORIGINAL_MAIN_SHA1, REVIEWED_BASELINE,
  BASELINE_STATIC_COUNT, BASELINE_FUNCTION_COUNT, BASELINE_SCHEDULE_COUNT,
  BROWSER_CHECKS, BROWSER_WIDTHS, PREVIEW_PATH, BEHAVIOR_TEST_PATHS, UNSIGNED_EXIT_SOURCES, UNSIGNED_EXIT_SCRIPTS,
} from '../scripts/release-tree-earn-preview.mjs';
import { SITE_ID, ACCOUNT_ID, functionsConfig, waitForAllBuilds } from '../scripts/release-arcade-cutoff.mjs';

const hash = value => createHash('sha1').update(value).digest('hex');
const overlays = Object.fromEntries(DELIVERY_PATHS.map(p => [p, hash('new:' + p)]));
const baselineFiles = {
  ...Object.fromEntries(Array.from({ length: 885 }, (_, i) => ['/preserved/' + i, hash('old:' + i)])),
  '/dapp/index.html': ORIGINAL_MAIN_SHA1,
  '/scripts/wallet.js': hash('wallet'),
  '/play/index.html': hash('arcade'),
  ...REVIEWED_PREVIEW_SHA1,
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

test('Earn release adds isolated native flows while preserving all 888 unrelated published assets', () => {
  assert.equal(BASELINE_STATIC_COUNT, 892); assert.equal(BASELINE_FUNCTION_COUNT, 63); assert.equal(BASELINE_SCHEDULE_COUNT, 5);
  assert.equal(REVIEWED_BASELINE, '6b170447778654a411377079');
  assert.deepEqual(EXISTING_PATHS, ['/dapp/earn-preview/index.html', '/dapp/earn-preview/workspace.js',
    '/dapp/earn-preview/workspace.css', '/dapp/earn-preview/panel-router.js']);
  assert.deepEqual(ADDED_PATHS, ['victory-center.js', 'v3-workspace.js', 'v3-transactions.js',
    'earn-v2-exit-core.js', 'earn-v2-exit.js'].map(name => '/dapp/earn-preview/native/' + name));
  assert.deepEqual(DELIVERY_PATHS, [...EXISTING_PATHS, ...ADDED_PATHS]);
  const combined = assembleFiles(baselineFiles, overlays);
  assert.equal(Object.keys(combined).length, 897);
  for (const [path, digest] of Object.entries(baselineFiles))
    if (!EXISTING_PATHS.includes(path)) assert.equal(combined[path], digest);
  for (const path of DELIVERY_PATHS) assert.equal(combined[path], overlays[path]);
  assert.equal(Object.keys(baselineFiles).filter(p => combined[p] === baselineFiles[p]).length, 888);
  // An allowlisted delivery may stay identical without pretending it was changed.
  const mixed = { ...overlays, [EXISTING_PATHS[3]]: baselineFiles[EXISTING_PATHS[3]] };
  assert.equal(Object.keys(assembleFiles(baselineFiles, mixed)).length, 897);
});

test('inventory refuses out-of-scope replacement, missing assets and another current main page', () => {
  const missing = { ...overlays }; delete missing[DELIVERY_PATHS[0]];
  for (const bad of [missing, { ...overlays, '/dapp/index.html': hash('replacement') },
    { ...overlays, '/scripts/wallet.js': hash('replacement') },
    { ...overlays, '/dapp/earn-preview/unreviewed.js': hash('addition') },
    { ...overlays, [DELIVERY_PATHS[0]]: 'invalid' }]) assert.throws(() => assembleFiles(baselineFiles, bad));
  for (const bad of [{ ...baselineFiles, '/dapp/index.html': hash('other source') },
    { ...baselineFiles, '/preserved/../escape.js': hash('escape') }]) assert.throws(() => assembleFiles(bad, overlays));
  for (const added of ADDED_PATHS)
    assert.throws(() => assembleFiles({ ...baselineFiles, [added]: hash('another in-progress feature') }, overlays), /already exists/);
});

test('every existing preview replacement is bound to its reviewed old digest', () => {
  for (const path of EXISTING_PATHS) {
    const missing = { ...baselineFiles }; delete missing[path];
    assert.throws(() => assembleFiles(missing, overlays), /Existing preview asset differs/);
    assert.throws(() => assembleFiles({ ...baselineFiles, [path]: hash('another revision') }, overlays), /Existing preview asset differs/);
  }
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

test('only allowlisted preview bytes can be uploaded and only the bound new candidate can be locked', () => {
  const pathname = DELIVERY_PATHS[1], bytes = Buffer.from('new workspace');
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
  const required = { required: [overlays[DELIVERY_PATHS[0]]], required_functions: [], required_edge_functions: [], required_server: [] };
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

const exitBinding = { sourceCommit, sourceFiles: Object.fromEntries(
  [...Object.values(UNSIGNED_EXIT_SOURCES).flat(), ...Object.values(UNSIGNED_EXIT_SCRIPTS)]
    .map(path => [path, createHash('sha256').update(path).digest('hex')])) };
const exitEvidence = () => ({ schemaVersion: 1, sourceCommit,
  reports: Object.fromEntries(Object.entries({
    v2: ['deployed-interfaces', 'partial-unstake', 'full-unstake', 'wallet-lp-removal'],
    v3: ['partial-removal', 'full-withdraw-and-close'],
  }).map(([kind, names]) => [kind, { schemaVersion: 1, ok: true, sourceCommit,
    sourceFiles: Object.fromEntries([...UNSIGNED_EXIT_SOURCES[kind], UNSIGNED_EXIT_SCRIPTS[kind]]
      .map(file => [file, exitBinding.sourceFiles[file]])), network: 'mainnet',
    startedAt: new Date(now - 10000).toISOString(), completedAt: new Date(now - 1000).toISOString(),
    walletConnected: false, signatureRequested: false, transactionSubmitted: false,
    checks: names.map(name => ({ name, ok: true })),
  }])) });

test('unsigned exit evidence requires both current source-bound Mainnet reports with no signing', () => {
  validateUnsignedExitEvidence(exitEvidence(), exitBinding, { now, fresh: true });
  for (const kind of ['v2', 'v3']) {
    for (const patch of [{ ok: false }, { sourceCommit: 'd'.repeat(40) }, { network: 'testnet' },
      { walletConnected: true }, { signatureRequested: true }, { transactionSubmitted: true },
      { sourceFiles: {} }, { checks: [] },
      { completedAt: new Date(now - 31 * 60000).toISOString(), startedAt: new Date(now - 32 * 60000).toISOString() }]) {
      const changed = exitEvidence(); Object.assign(changed.reports[kind], patch);
      assert.throws(() => validateUnsignedExitEvidence(changed, exitBinding, { now, fresh: true }));
    }
    for (const file of [...UNSIGNED_EXIT_SOURCES[kind], UNSIGNED_EXIT_SCRIPTS[kind]]) {
      const changed = exitEvidence(); changed.reports[kind].sourceFiles[file] = 'f'.repeat(64);
      assert.throws(() => validateUnsignedExitEvidence(changed, exitBinding, { now, fresh: true }));
    }
    const missing = exitEvidence(); delete missing.reports[kind];
    assert.throws(() => validateUnsignedExitEvidence(missing, exitBinding, { now, fresh: true }));
    const duplicate = exitEvidence(); duplicate.reports[kind].checks.push(duplicate.reports[kind].checks[0]);
    assert.throws(() => validateUnsignedExitEvidence(duplicate, exitBinding, { now, fresh: true }));
  }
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

const pendingPreview = () => ({ id: 'c'.repeat(24), site_id: SITE_ID, state: 'uploading',
  manual_deploy: true, deploy_source: 'api', context: 'deploy-preview', build_id: null,
  commit_ref: null, published_at: null, locked: null, subdomain_alias: 'canopy-score-feasibility' });
const lockedSite = () => ({ id: SITE_ID, account_id: ACCOUNT_ID, custom_domain: 'tree-token.xyz',
  published_deploy: { id: REVIEWED_BASELINE, locked: true } });
const preparationAPI = (deploy = pendingPreview(), site = lockedSite(), calls = []) => async endpoint => {
  calls.push(endpoint);
  if (endpoint === `sites/${SITE_ID}/deploys?per_page=100&page=1`) return [{ id: deploy.id, state: deploy.state }];
  if (endpoint === `deploys/${deploy.id}`) return structuredClone(deploy);
  assert.equal(endpoint, `sites/${SITE_ID}`); return structuredClone(site);
};

test('release accepts only an isolated manual preview while Git, production and ambiguous work still block', async () => {
  const api = preparationAPI();
  assert.equal(isIsolatedManualPreview(pendingPreview()), true);
  assert.equal(isIsolatedManualPreview({ ...pendingPreview(), draft: true, locked: false }), true);
  await waitForReleaseBuilds(api, candidateId, { attempts: 1 });
  await assertPreparationReady(api, candidateId);
  await assertPublicationReady(api, candidateId);
  for (const patch of [{ manual_deploy: false }, { manual_deploy: undefined }, { deploy_source: 'git' },
    { deploy_source: undefined }, { context: 'production' }, { context: 'branch-deploy' },
    { context: undefined }, { build_id: 'queued-git-build' }, { build_id: undefined },
    { commit_ref: sourceCommit }, { commit_ref: undefined }, { published_at: new Date(now).toISOString() },
    { published_at: undefined }, { locked: true }, { locked: undefined }, { state: 'unrecognized-pending-state' },
    { draft: false }, { draft: null }, { draft: 'true' }, { subdomain_alias: undefined }, { subdomain_alias: null },
    { subdomain_alias: '' }, { subdomain_alias: 'tree-token' }, { subdomain_alias: 'production' },
    { subdomain_alias: 'prod' }, { subdomain_alias: 'main' }, { subdomain_alias: 'master' },
    { subdomain_alias: 'www' }, { subdomain_alias: 'tree-token.xyz' }, { subdomain_alias: 'bad/alias' }]) {
    const deploy = { ...pendingPreview(), ...patch };
    assert.equal(isIsolatedManualPreview(deploy), false);
    await assert.rejects(waitForReleaseBuilds(preparationAPI(deploy), candidateId, { attempts: 1 }), /block release/);
    await assert.rejects(assertPreparationReady(preparationAPI(deploy), candidateId), /blocks preparation/);
    await assert.rejects(assertPublicationReady(preparationAPI(deploy), candidateId), /blocks publication/);
  }
  for (const patch of [{ id: 'invalid' }, { site_id: 'another-site' }])
    assert.equal(isIsolatedManualPreview({ ...pendingPreview(), ...patch }), false);
  // Other release helpers retain their existing all-deploy gate unchanged.
  await assert.rejects(waitForAllBuilds(api, candidateId, { attempts: 1 }), /publication refused/);
});

test('publication re-reads preview isolation after waiting instead of caching an earlier classification', async () => {
  let current = pendingPreview();
  const api = endpoint => preparationAPI(current)(endpoint);
  for (const patch of [{ build_id: 'new-git-build' }, { commit_ref: sourceCommit }, { context: 'production' },
    { draft: false }, { subdomain_alias: 'main' }, { subdomain_alias: undefined }, { manual_deploy: false },
    { published_at: new Date(now).toISOString() }, { locked: true }]) {
    current = pendingPreview();
    await waitForReleaseBuilds(api, candidateId, { attempts: 1 });
    current = { ...current, ...patch };
    await assert.rejects(assertPublicationReady(api, candidateId), /blocks publication/);
  }
});

test('an isolated preview never hides a later-page queued Git build and waiting rechecks both', async () => {
  const preview = pendingPreview();
  const git = { ...preview, id: 'd'.repeat(24), state: 'enqueued', manual_deploy: false,
    deploy_source: 'git', context: 'production', build_id: 'queued-git-build', commit_ref: sourceCommit };
  let gitReady = false, pauses = 0, pageTwoReads = 0, previewReads = 0;
  const api = async (endpoint, method = 'GET') => {
    assert.equal(method, 'GET');
    if (endpoint === `sites/${SITE_ID}/deploys?per_page=100&page=1`)
      return [preview, ...Array.from({ length: 99 }, (_, i) => ({ id: i.toString(16).padStart(24, '0'), state: 'ready' }))];
    if (endpoint === `sites/${SITE_ID}/deploys?per_page=100&page=2`) {
      pageTwoReads++; return [{ ...git, state: gitReady ? 'ready' : git.state }];
    }
    if (endpoint === `deploys/${preview.id}`) { previewReads++; return structuredClone(preview); }
    if (endpoint === `deploys/${git.id}`) return { ...git, state: gitReady ? 'ready' : git.state };
    assert.equal(endpoint, `sites/${SITE_ID}`); return lockedSite();
  };
  await assert.rejects(waitForReleaseBuilds(api, candidateId, { attempts: 1 }), /block release/);
  await assert.rejects(assertPublicationReady(api, candidateId), /blocks publication/);
  await waitForReleaseBuilds(api, candidateId, { attempts: 2, log: () => {}, pause: async () => {
    pauses++; gitReady = true;
  } });
  await assertPublicationReady(api, candidateId);
  assert.equal(pauses, 1); assert.equal(pageTwoReads, 5); assert.equal(previewReads, 10);
});

test('candidate and verify cannot lock or change an unrelated asset while another preview is active', async () => {
  const baseline = backend(), files = assembleFiles(baselineFiles, overlays);
  const creationEndpoint = `sites/${SITE_ID}/deploys?title=${encodeURIComponent(`TREE Earn preview source ${sourceCommit}`)}`;
  const body = { files, functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d])),
    functions_config: functionsConfig(baseline), function_schedules: baseline.function_schedules,
    draft: false, async: false, branch: 'main', commit_ref: sourceCommit };
  for (const mode of ['candidate', 'verify']) {
    let stateId = mode === 'candidate' ? undefined : candidateId;
    const calls = [], read = preparationAPI();
    const api = async (endpoint, method = 'GET', body, binary = false) => {
      validateReleaseRequest({ mode, endpoint, method, body, binary, stateId, overlays, baseline, files, sourceCommit });
      calls.push({ endpoint, method });
      if (method === 'GET') return read(endpoint);
      if (endpoint === creationEndpoint) { stateId = candidateId; return { id: candidateId, published_at: null }; }
      return {};
    };
    await waitForReleaseBuilds(api, stateId, { attempts: 1 });
    await assertPreparationReady(api, stateId);
    if (mode === 'candidate') {
      const created = await api(creationEndpoint, 'POST', body);
      assert.equal(created.published_at, null);
      for (const p of DELIVERY_PATHS)
        await api(`deploys/${candidateId}/files/${p.slice(1)}`, 'PUT', Buffer.from('new:' + p), true);
    } else await assert.rejects(api(creationEndpoint, 'POST', body));
    for (const id of [candidateId, REVIEWED_BASELINE, pendingPreview().id]) {
      await assert.rejects(api(`deploys/${id}/lock`, 'POST'));
      await assert.rejects(api(`deploys/${id}/unlock`, 'POST'));
      await assert.rejects(api(`deploys/${id}`, 'DELETE'));
    }
    for (const p of Object.keys(baselineFiles))
      await assert.rejects(api(`deploys/${candidateId}/files/${p.slice(1)}`, 'PUT', Buffer.from('replacement'), true));
    for (const id of [REVIEWED_BASELINE, pendingPreview().id])
      await assert.rejects(api(`deploys/${id}/files/${DELIVERY_PATHS[0].slice(1)}`, 'PUT', Buffer.from('new:' + DELIVERY_PATHS[0]), true));
    if (mode === 'verify') for (const p of DELIVERY_PATHS)
      await assert.rejects(api(`deploys/${candidateId}/files/${p.slice(1)}`, 'PUT', Buffer.from('new:' + p), true));
    const writes = calls.filter(call => call.method !== 'GET');
    assert.deepEqual(writes, mode === 'verify' ? [] : [
      { endpoint: creationEndpoint, method: 'POST' },
      ...DELIVERY_PATHS.map(p => ({ endpoint: `deploys/${candidateId}/files/${p.slice(1)}`, method: 'PUT' })),
    ]);
    for (const [p, digest] of Object.entries(baselineFiles))
      assert.equal(body.files[p], EXISTING_PATHS.includes(p) ? overlays[p] : digest);
  }
});

test('preparation re-reads the production lock after inspecting concurrent deployments', async () => {
  const calls = [];
  await assertPreparationReady(preparationAPI(pendingPreview(), lockedSite(), calls), candidateId);
  assert.equal(calls.at(-1), `sites/${SITE_ID}`);
  for (const patch of [{ published_deploy: { id: 'd'.repeat(24), locked: true } },
    { published_deploy: { id: REVIEWED_BASELINE, locked: false } }, { id: 'another-site' },
    { account_id: 'another-account' }, { custom_domain: 'other.example' }])
    await assert.rejects(assertPreparationReady(preparationAPI(pendingPreview(), { ...lockedSite(), ...patch }), candidateId));
});

test('candidate and GET-only verification retain repeated baseline checks and the scoped release gate', () => {
  const source = readFileSync(new URL('../scripts/release-tree-earn-preview.mjs', import.meta.url), 'utf8');
  assert.equal([...source.matchAll(/await waitForReleaseBuilds\(/g)].length, 3);
  const candidate = source.slice(source.indexOf('    await waitForReleaseBuilds(api);'),
    source.indexOf("  } else state = await readRecord('state');"));
  assert(candidate.indexOf('await assertBaseline()') > candidate.indexOf('await inventory(expected)'));
  assert(candidate.indexOf('await assertPreparationReady(api)') > candidate.indexOf('await assertBaseline()'));
  assert(candidate.indexOf('await assertPreparationReady(api)') < candidate.indexOf('const d = await api('));
  assert(candidate.includes('draft: false'));
  assert(source.includes("if (mode === 'candidate') await assertBaseline();"));
  const verify = source.slice(source.indexOf("  if (mode === 'verify') {"),
    source.indexOf("  if (mode === 'publish' || mode === 'audit') {"));
  assert(verify.includes('await waitForReleaseBuilds(api, state.id); await assertBaseline();'));
  assert(verify.includes('await verifyDelivery(originFor(state.id)); await preserveCandidate(); await assertBaseline();'));
  assert(verify.includes('await assertPreparationReady(api, state.id);'));
});

test('publication waits, checks queued builds immediately before locking and never rebuilds backends', () => {
  const source = readFileSync(new URL('../scripts/release-tree-earn-preview.mjs', import.meta.url), 'utf8');
  const publish = source.slice(source.indexOf("    if (mode === 'publish') {"));
  assert(publish.indexOf('await waitForReleaseBuilds(api, state.id)') >= 0);
  assert(publish.indexOf('await assertPublicationReady(api, state.id)') > publish.indexOf('await verifyDelivery(originFor(state.id))'));
  assert(publish.indexOf('await assertPublicationReady(api, state.id)') < publish.indexOf('await api(`deploys/${state.id}/lock`, \'POST\')'));
  assert(!/package-tree-|zip-it-and-ship-it|restoreSiteDeploy|publishDeploy/.test(source));
  assert(source.includes('function_schedules: baseline.function_schedules'));
  assert(source.includes('functions_config: functionsConfig(baseline)'));
});
