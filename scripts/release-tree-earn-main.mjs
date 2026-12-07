// Promote the approved Earn workspace into the current main dApp; preserve every other path/backend record.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  activeDeploys, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { buildEarnMainHTML } from './tree-earn-main-html.mjs';

export const REVIEWED_BASELINE = '6b17112a4ac19ef3bcf39146';
export const PROTECTED_SOURCE_COMMIT = 'f8c63eeb848a9eb69113dc175fd0abf36b81f7cd';
export const BASELINE_STATIC_COUNT = 897;
export const BASELINE_FUNCTION_COUNT = 63;
export const BASELINE_SCHEDULE_COUNT = 5;
export const ORIGINAL_MAIN_SHA1 = 'dbdc1aec259778af3d99657857b439871aef148e';
export const MAIN_SOURCE = 'production/normal-swap-static/index.html';
export const APPROVED_PREVIEW_SOURCE = 'dapp/earn-preview/index.html';
export const APPROVED_RELEASE_RECORD = 'docs/tree-earn-management-release-20261207.json';
export const APPROVED_EXIT_SOURCE_COMMIT = '92fc152596d1624c653614b2e99c811db11495b0';
export const CURRENT_QUOTE_DIGEST = '1dc9aec656f34d777f8f53aa8e3a202b52cb9d92d052f053c6a63578e12cfc0f';
export const MAIN_ASSET_NAMES = Object.freeze(['workspace.js', 'workspace.css', 'panel-router.js']);
export const APPROVED_PREVIEW_PATHS = Object.freeze([
  ...['index.html', 'workspace.js', 'workspace.css', 'panel-router.js'].map(name => 'dapp/earn-preview/' + name),
  ...['victory-center.js', 'v3-workspace.js', 'v3-transactions.js', 'earn-v2-exit-core.js', 'earn-v2-exit.js']
    .map(name => 'dapp/earn-preview/native/' + name),
]);
export const DELIVERY_SOURCES = Object.freeze({
  '/dapp/index.html': MAIN_SOURCE,
  ...Object.fromEntries(MAIN_ASSET_NAMES.map(name => ['/dapp/earn-main/' + name, 'dapp/earn-main/' + name])),
});
export const REVIEW_PATH = 'docs/tree-earn-main-browser-review.json';
export const MAIN_PATH = '/dapp/#earn';
export const DELIVERY_PATHS = Object.freeze(Object.keys(DELIVERY_SOURCES));
export const ADDED_PATHS = Object.freeze(MAIN_ASSET_NAMES.map(name => '/dapp/earn-main/' + name));
export const EXISTING_PATHS = Object.freeze(['/dapp/index.html']);
export const REVIEWED_EXISTING_SHA1 = Object.freeze({ '/dapp/index.html': ORIGINAL_MAIN_SHA1 });
export const PROTECTED_STATIC_PATHS = ['scripts/wallet.js', 'dapp/tree-split-transaction.js',
  'dapp/tree-swap-test.js', 'dapp/tree-gas-routing.js', 'dapp/tree-swap-receipt.js',
  'dapp/swap-preview/index.html', 'dapp/swap-preview/styles.css', 'dapp/swap-preview/app.js',
  'dapp/tree-swap-comparison.js', 'dapp/swap-main.css', 'dapp/panel-router.js',
  'dapp/v3-workspace.js', 'dapp/v3-transactions.js', 'dapp/v3-transaction-core.js',
  'dapp/victory-center.js', 'dapp/victory-transaction-core.js', 'dapp/victory-v3-reinvest-core.js',
  'dapp/earn-transactions.js', 'dapp/earn-transactions-core.js', 'dapp/transaction-review.js',
  ...APPROVED_PREVIEW_PATHS];
export const BEHAVIOR_TEST_PATHS = ['tests/tree-earn-preview.test.mjs',
  'tests/tree-earn-preview-victory-summary.test.mjs', 'tests/tree-earn-preview-v3-remove.test.mjs',
  'tests/earn-v2-exit.test.mjs', 'tests/tree-earn-main-integration.test.mjs'];
export const UNSIGNED_EXIT_SCRIPTS = Object.freeze({
  v2: 'scripts/validate-tree-earn-v2-exit.mjs',
  v3: 'scripts/validate-tree-earn-v3-exit.mjs',
});
export const UNSIGNED_EXIT_SOURCES = Object.freeze({
  v2: ['dapp/earn-preview/native/earn-v2-exit-core.js', 'dapp/earn-preview/native/earn-v2-exit.js',
    'dapp/earn-transactions-core.js'],
  v3: ['dapp/earn-preview/native/v3-workspace.js', 'dapp/earn-preview/native/v3-transactions.js',
    'dapp/v3-transaction-core.js'],
});
export const BROWSER_SCRIPT = 'scripts/validate-tree-earn-main-browser.mjs';
export const BEHAVIOR_SOURCE_PATHS = [...new Set([...BEHAVIOR_TEST_PATHS, ...Object.values(DELIVERY_SOURCES),
  ...PROTECTED_STATIC_PATHS, ...Object.values(UNSIGNED_EXIT_SCRIPTS), 'scripts/tree-earn-main-html.mjs',
  MAIN_SOURCE, APPROVED_RELEASE_RECORD, 'package.json', 'package-lock.json'])];
const TOOLING_PATHS = ['scripts/release-tree-earn-main.mjs', 'scripts/tree-earn-main-control.mjs',
  'scripts/tree-earn-main-html.mjs', BROWSER_SCRIPT, 'tests/tree-earn-main-release.test.mjs',
  'tests/tree-earn-main-control.test.mjs', '.github/workflows/tree-earn-main.yml'];
export const APPROVED_CHANGE_PATHS = [...new Set([...ADDED_PATHS.map(p => p.slice(1)),
  'tests/tree-earn-main-integration.test.mjs', ...TOOLING_PATHS, 'docs/tree-earn-main.md'])];
export const SOURCE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES), ...PROTECTED_STATIC_PATHS,
  ...BEHAVIOR_SOURCE_PATHS, ...TOOLING_PATHS, 'scripts/release-arcade-cutoff.mjs',
  'scripts/release-preserved-production.mjs', 'scripts/release-stats-market.mjs',
  'scripts/release-sti-purchase.mjs', 'scripts/stats-market-delivery.mjs',
  'scripts/sti-purchase-delivery.mjs', 'package.json', 'package-lock.json', 'netlify.toml'])];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-earn-main');
const sha = (bytes, algorithm = 'sha1') => crypto.createHash(algorithm).update(bytes).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
// Hash comparisons never include protected environment records in assertion output.
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const originFor = id => { assert(safeId(id)); return `https://${id}--tree-token.netlify.app`; };
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export function assembleFiles(baseline, overlays) {
  assert(baseline && typeof baseline === 'object' && !Array.isArray(baseline), 'Invalid static inventory.');
  for (const [p, digest] of Object.entries(baseline)) {
    assert(p.startsWith('/') && !p.split('/').some(part => part === '.' || part === '..'), 'Invalid preserved path.');
    assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid preserved digest.');
  }
  same(Object.keys(overlays).sort(), DELIVERY_PATHS.toSorted(), 'Exact Earn main delivery allowlist');
  same(Object.keys(REVIEWED_EXISTING_SHA1).sort(), EXISTING_PATHS.toSorted(), 'Reviewed existing main paths');
  for (const p of EXISTING_PATHS)
    assert.equal(baseline[p], REVIEWED_EXISTING_SHA1[p], 'Existing main asset differs from the reviewed live baseline: ' + p);
  for (const p of ADDED_PATHS)
    assert(!Object.hasOwn(baseline, p), 'A new main Earn path already exists in the live baseline: ' + p);
  for (const digest of Object.values(overlays)) assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid overlay digest.');
  const files = { ...baseline, ...overlays };
  for (const p of Object.keys(baseline)) if (!EXISTING_PATHS.includes(p))
    assert.equal(files[p], baseline[p], 'An unrelated published path changed: ' + p);
  assert.equal(Object.keys(files).length, Object.keys(baseline).length + ADDED_PATHS.length);
  assert.equal(baseline['/dapp/index.html'], ORIGINAL_MAIN_SHA1, 'Main HTML differs from the reviewed live baseline.');
  return files;
}

export function compareCompleteBackend(actual, expected) {
  compareBackend(actual, expected);
  same([...actual.available_functions].sort((a,b) => a.n.localeCompare(b.n)),
    [...expected.available_functions].sort((a,b) => a.n.localeCompare(b.n)), 'All complete backend records');
}

export function validateUploadRequirements(deploy, overlays) {
  for (const key of ['required', 'required_functions', 'required_edge_functions', 'required_server'])
    assert(Array.isArray(deploy[key]), 'Missing upload inventory: ' + key);
  for (const key of ['required_functions', 'required_edge_functions', 'required_server'])
    assert.equal(deploy[key].length, 0, 'Non-static uploads prohibited: ' + key);
  assert.equal(new Set(deploy.required).size, deploy.required.length, 'Duplicate upload requirements.');
  for (const digest of deploy.required)
    assert(DELIVERY_PATHS.some(p => overlays[p] === digest), 'A preserved file was requested for upload.');
}

export function validateReleaseRequest({ mode, endpoint, method = 'GET', body, binary = false,
  stateId, overlays, baseline, files, sourceCommit }) {
  assert(['candidate', 'verify', 'publish', 'audit'].includes(mode));
  assert(typeof endpoint === 'string' && !endpoint.includes('://') && !endpoint.startsWith('/'));
  const create = mode === 'candidate' && method === 'POST' && stateId == null && safeCommit(sourceCommit)
    && endpoint === `sites/${SITE_ID}/deploys?title=${encodeURIComponent(`TREE Earn main source ${sourceCommit}`)}`;
  if (create) {
    assert(!binary && baseline?.id === REVIEWED_BASELINE);
    same(body, { files, functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d])),
      functions_config: functionsConfig(baseline), function_schedules: baseline.function_schedules,
      draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit }, 'Exact main-Earn candidate request');
  }
  const uploadPath = safeId(stateId) && stateId !== REVIEWED_BASELINE && DELIVERY_PATHS
    .find(p => endpoint === `deploys/${stateId}/files/${p.slice(1)}`);
  const upload = mode === 'candidate' && method === 'PUT' && uploadPath && binary
    && Buffer.isBuffer(body) && sha(body) === overlays?.[uploadPath];
  const lock = mode === 'publish' && method === 'POST' && safeId(stateId) && stateId !== REVIEWED_BASELINE
    && endpoint === `deploys/${stateId}/lock` && body === undefined && !binary;
  const read = method === 'GET' && body === undefined && !binary;
  assert(read || create || upload || lock, 'Remote mutation is outside this release phase.');
}

export const BROWSER_CHECKS = ['fourTabs', 'positionsDefault', 'keyboard', 'filters', 'explore',
  'backToPositions', 'victoryOverview', 'rewardShortcuts', 'v2Management', 'noOverflow', 'noTransactionRequests',
  'mainNavigation', 'earnAliases', 'historyNavigation', 'preservedSwap', 'uniqueNativeNodes'];
export const BROWSER_WIDTHS = [375, 1280];
export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.schemaVersion, 1);
  assert.equal(review.ok, true, 'Actual candidate browser review is required.');
  assert.equal(review.candidateId, state.id); assert.equal(review.sourceCommit, state.sourceCommit);
  assert.equal(review.baseUrl, originFor(state.id), 'Review must use the immutable candidate.');
  assert.equal(review.pagePath, MAIN_PATH);
  const checkedAt = Date.parse(review.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt >= Date.parse(state.createdAt)
    && checkedAt <= now + 300000, 'Invalid candidate review time.');
  assert(Array.isArray(review.results));
  same(review.results.map(row => row.width).sort((a,b) => a-b), BROWSER_WIDTHS, 'Phone and desktop browser coverage');
  for (const row of review.results) {
    assert.equal(row.ok, true);
    for (const key of BROWSER_CHECKS) assert.equal(row.checks?.[key], true, 'Missing browser evidence: ' + row.width + ' ' + key);
  }
  assert.equal(review.walletConnected, false); assert.equal(review.signatureRequested, false); assert.equal(review.transactionSubmitted, false);
  same(review.errors, [], 'Browser errors');
}
export function validateSourceScope(changedPaths) {
  assert(Array.isArray(changedPaths));
  for (const p of changedPaths) assert(APPROVED_CHANGE_PATHS.includes(p), 'Source change outside Earn main scope: ' + p);
}
export function validateCandidateIdentity(deploy, state, sourceCommit) {
  assert(safeId(state.id) && state.id !== REVIEWED_BASELINE);
  assert.equal(deploy.id, state.id); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.build_id, null, 'Only the manually prepared candidate may be published.');
  assert.equal(deploy.created_at, state.createdAt);
  assert.equal(deploy.title, `TREE Earn main source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)));
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000);
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at));
}

export async function assertPublicationReady(api, candidateId) {
  assert(safeId(candidateId) && candidateId !== REVIEWED_BASELINE);
  assert.equal((await activeBlockingDeploys(api, candidateId)).length, 0,
    'A newly queued Git, production or unclassified deploy blocks publication.');
  // A completed manual publication is not an active build. Check the current
  // published identity again after the final deployment-history reads.
  const site = await api(`sites/${SITE_ID}`);
  assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
  assert.equal(site.custom_domain, 'tree-token.xyz');
  assert.equal(site.published_deploy?.id, REVIEWED_BASELINE, 'Production changed immediately before publication.');
  assert.equal(site.published_deploy.locked, true, 'Production lock changed immediately before publication.');
}

export function isIsolatedManualPreview(deploy) {
  // Netlify draft completion cannot change the currently published deploy:
  // https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#draft-deploys
  // The API identifies draft context as deploy-preview. Some records omit the
  // draft property; an explicit contradictory or malformed value still blocks.
  // This permits isolated work to continue; it does not classify it as abandoned.
  const alias = deploy?.subdomain_alias;
  return safeId(deploy?.id) && deploy.site_id === SITE_ID
    && ['new', 'uploading', 'prepared'].includes(deploy.state)
    && deploy.manual_deploy === true && deploy.deploy_source === 'api'
    && deploy.context === 'deploy-preview' && deploy.build_id === null
    && deploy.commit_ref === null && deploy.published_at === null
    && (deploy.locked === false || deploy.locked === null)
    && (!Object.hasOwn(deploy, 'draft') || deploy.draft === true)
    && typeof alias === 'string' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(alias)
    && !['main', 'master', 'production', 'prod', 'www', 'tree-token'].includes(alias);
}

async function activeBlockingDeploys(api, candidateId) {
  const blockers = [];
  for (const row of await activeDeploys(api, candidateId)) {
    const deploy = await api(`deploys/${row.id}`);
    assert.equal(deploy.id, row.id); assert.equal(deploy.site_id, SITE_ID);
    if (['ready', 'error', 'rejected', 'canceled'].includes(deploy.state)) continue;
    if (!isIsolatedManualPreview(deploy)) blockers.push({ id: deploy.id, state: deploy.state });
  }
  return blockers;
}

export async function waitForReleaseBuilds(api, candidateId,
  { attempts = 91, pause: wait = pause, log = console.log } = {}) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const blockers = await activeBlockingDeploys(api, candidateId);
    if (!blockers.length) return;
    assert(attempt + 1 < attempts, 'Git, production or unclassified nonterminal deploys still block release.');
    log(`Waiting for ${blockers.length} nonterminal deployment(s) before release.`);
    await wait(10000);
  }
}

export async function assertPreparationReady(api, candidateId) {
  assert.equal((await activeBlockingDeploys(api, candidateId)).length, 0,
    'A newly queued Git, production or unclassified deploy blocks preparation.');
  const site = await api(`sites/${SITE_ID}`);
  assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
  assert.equal(site.custom_domain, 'tree-token.xyz');
  assert.equal(site.published_deploy?.id, REVIEWED_BASELINE, 'Production changed immediately before preparation.');
  assert.equal(site.published_deploy.locked, true, 'Production lock changed immediately before preparation.');
}

export async function behaviorSourceBinding(root, sourceCommit) {
  assert(safeCommit(sourceCommit));
  const sourceFiles = Object.fromEntries(await Promise.all(BEHAVIOR_SOURCE_PATHS.map(async file =>
    [file, sha(await fs.readFile(path.join(root, file)), 'sha256')])));
  return { sourceCommit, sourceFiles };
}

export function validateBehaviorEvidence(report, binding, { now = Date.now(), fresh = false } = {}) {
  assert.equal(report?.schemaVersion, 1); assert.equal(report.passed, true);
  assert.equal(report.testedOn, 'source-bound-isolated-node-mocks');
  assert.equal(report.sourceCommit, binding.sourceCommit);
  same(report.sourceFiles, binding.sourceFiles, 'Exact behavior source bytes');
  same(report.suites, BEHAVIOR_TEST_PATHS, 'Exact Earn main test suite');
  assert.equal(report.networkPolicy, 'blocked-outbound-network');
  assert.equal(report.liveWalletTested, false); assert.equal(report.liveTransactionSubmitted, false);
  assert.equal(report.liveMainnetSimulationTested, false);
  const began = Date.parse(report.startedAt), ended = Date.parse(report.completedAt);
  assert(Number.isFinite(began) && Number.isFinite(ended) && ended >= began && ended <= now + 300000);
  assert(ended - began <= 120000, 'Behavior tests exceeded their bounded budget.');
  if (fresh) assert(now - ended <= 30 * 60000, 'Rerun exact-source behavior tests before preparing a candidate.');
  const totals = report.totals;
  assert(totals && Number.isInteger(totals.tests) && totals.tests > 0);
  assert.equal(totals.pass, totals.tests);
  for (const key of ['fail', 'cancelled', 'skipped', 'todo']) assert.equal(totals[key], 0);
  assert(Array.isArray(report.testNames) && report.testNames.length === totals.tests);
  assert(report.testNames.every(name => typeof name === 'string' && name.trim()));
  assert.equal(new Set(report.testNames).size, report.testNames.length, 'Duplicate test evidence.');
  assert.match(report.tapSHA256, /^[a-f0-9]{64}$/);
}

export function buildReusedExitEvidence(record, binding, checkedAt = new Date().toISOString()) {
  assert.equal(record?.schemaVersion, 1); assert.equal(record.status, 'published-verified');
  assert.equal(record.publishedDeployId, REVIEWED_BASELINE);
  assert.equal(record.sourceCommit, APPROVED_EXIT_SOURCE_COMMIT);
  assert.equal(record.locked, true); assert.equal(record.agentSigned, false); assert.equal(record.agentSubmitted, false);
  for (const key of ['prepareWorkflow', 'publicationWorkflow']) {
    assert.equal(record[key]?.status, 'completed'); assert.equal(record[key]?.conclusion, 'success');
  }
  const original = record.verification?.unsignedMainnet;
  assert.equal(original?.sourceCommit, APPROVED_EXIT_SOURCE_COMMIT);
  assert.match(original.sha256 || '', /^[a-f0-9]{64}$/);
  same(Object.keys(original.reports || {}).sort(), ['v2', 'v3'], 'Both approved unsigned exit reports');
  const required = { v2: ['deployed-interfaces', 'partial-unstake', 'full-unstake', 'wallet-lp-removal'],
    v3: ['partial-removal', 'full-withdraw-and-close'] };
  for (const kind of ['v2', 'v3']) {
    const report = original.reports[kind];
    assert.equal(report.ok, true); assert.equal(report.network, 'mainnet');
    for (const key of ['walletConnected', 'signatureRequested', 'transactionSubmitted']) assert.equal(report[key], false);
    for (const source of [...UNSIGNED_EXIT_SOURCES[kind], UNSIGNED_EXIT_SCRIPTS[kind]]) {
      assert.match(report.sourceFiles?.[source] || '', /^[a-f0-9]{64}$/);
      assert.equal(report.sourceFiles[source], binding.sourceFiles[source], 'Approved unsigned proof no longer matches the reused component: ' + source);
    }
    const began = Date.parse(report.startedAt), ended = Date.parse(report.completedAt);
    assert(Number.isFinite(began) && Number.isFinite(ended) && ended >= began && ended <= Date.parse(checkedAt));
    const names = report.checks?.map(check => check.name);
    assert(Array.isArray(names) && new Set(names).size === names.length);
    assert(report.checks.every(check => check.ok === true));
    for (const name of required[kind]) assert(names.includes(name), 'Missing approved unsigned exit check: ' + name);
  }
  return { schemaVersion: 1, sourceCommit: binding.sourceCommit,
    validation: 'reused-unchanged-components-with-published-unsigned-proof',
    checkedAt, originalSourceCommit: APPROVED_EXIT_SOURCE_COMMIT,
    originalPublishedDeployId: REVIEWED_BASELINE, originalEvidenceSHA256: fingerprint(record),
    originalUnsignedArtifactSHA256: original.sha256, reports: original.reports,
    newMainnetSimulationPerformed: false, walletConnected: false, signatureRequested: false, transactionSubmitted: false };
}

export function validateReusedExitEvidence(bundle, binding, record, { now = Date.now(), fresh = false } = {}) {
  assert.equal(bundle?.sourceCommit, binding.sourceCommit);
  const checkedAt = Date.parse(bundle.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt <= now + 300000, 'Invalid exact-component verification time.');
  if (fresh) assert(now - checkedAt <= 30 * 60000, 'Recheck component identity before preparing a candidate.');
  same(bundle, buildReusedExitEvidence(record, binding, bundle.checkedAt), 'Reused source-bound unsigned proof');
}

export async function collectBehaviorEvidence({ output = process.env.TREE_EARN_MAIN_BEHAVIOR_FILE,
  sourceCommit = process.env.SOURCE_COMMIT } = {}) {
  assert(output, 'Set TREE_EARN_MAIN_BEHAVIOR_FILE for the isolated evidence output.');
  sourceCommit ||= git('rev-parse', 'HEAD');
  assert(safeCommit(sourceCommit)); assert.equal(git('rev-parse', 'HEAD'), sourceCommit);
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Commit reviewed source before recording behavior evidence.');
  const binding = await behaviorSourceBinding(ROOT, sourceCommit);
  for (const file of BEHAVIOR_SOURCE_PATHS)
    assert.equal(sha(execFileSync('git', ['show', `${sourceCommit}:${file}`], { cwd: ROOT }), 'sha256'), binding.sourceFiles[file]);
  const startedAt = new Date().toISOString();
  // UI fixtures may mock their own reads; accidental host-network access fails.
  const guard = `import net from 'node:net'; import dgram from 'node:dgram'; import {syncBuiltinESMExports} from 'node:module';
    const blocked=()=>{throw new Error('Outbound network is prohibited in isolated Earn main tests');};
    net.Socket.prototype.connect=blocked;net.connect=blocked;net.createConnection=blocked;dgram.createSocket=blocked;
    globalThis.fetch=blocked;globalThis.WebSocket=class {constructor(){blocked();}};syncBuiltinESMExports();`;
  const result = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(guard),
    '--test', '--test-concurrency=1', '--test-reporter=tap', ...BEHAVIOR_TEST_PATHS],
  { cwd: ROOT, encoding: 'utf8', timeout: 120000, maxBuffer: 8000000, env: { ...process.env, NODE_OPTIONS: '' } });
  const tap = result.stdout || '';
  await fs.mkdir(path.dirname(path.resolve(output)), { recursive: true });
  await fs.writeFile(output.replace(/\.json$/, '') + '.tap', tap + (result.stderr || ''));
  assert.equal(result.status, 0, `Isolated Earn main tests failed: ${result.stderr || tap.slice(-5000)}`);
  assert(!result.error, 'Isolated behavior runner failed.');
  const totals = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key => {
    const found = new RegExp(`^# ${key} (\\d+)$`, 'm').exec(tap);
    assert(found, 'Missing TAP summary: ' + key); return [key, Number(found[1])];
  }));
  const testNames = [...tap.matchAll(/^ok \d+ - (.+)$/gm)].map(match => match[1]);
  const report = { schemaVersion: 1, ...binding, passed: true, testedOn: 'source-bound-isolated-node-mocks',
    startedAt, completedAt: new Date().toISOString(), suites: BEHAVIOR_TEST_PATHS, totals, testNames,
    tapSHA256: sha(tap, 'sha256'), networkPolicy: 'blocked-outbound-network',
    liveWalletTested: false, liveTransactionSubmitted: false, liveMainnetSimulationTested: false };
  validateBehaviorEvidence(report, binding, { fresh: true });
  await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ passed: true, sourceCommit, tests: totals.tests, testedOn: report.testedOn }));
  return report;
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
  return fingerprint(Object.fromEntries(await Promise.all(SOURCE_PATHS.map(async p => {
    const filename = path.join(ROOT, p), info = await fs.lstat(filename);
    assert(info.isFile() && !info.isSymbolicLink(), 'Regular committed source file required: ' + p);
    const bytes = await fs.readFile(filename);
    assert(bytes.equals(execFileSync('git', ['show', `HEAD:${p}`], { cwd: ROOT })), 'Source differs from the exact commit: ' + p);
    return [p, sha(bytes, 'sha256')];
  }))));
}
function snapshotDeploy(d) {
  const fields = ['id', 'site_id', 'state', 'locked', 'created_at', 'published_at',
    'available_functions', 'function_schedules', 'branch', 'context', 'functions_region',
    'functions_region_overrides', 'database_branch_id', 'blobs_region', 'framework',
    'edge_functions_present', 'server', 'database_migrations'];
  return Object.fromEntries(fields.filter(k => Object.hasOwn(d, k)).map(k => [k, d[k]]));
}

export async function main(mode = process.argv[2]) {
  if (mode === 'behavior') return collectBehaviorEvidence();
  assert(['candidate', 'verify', 'publish', 'audit'].includes(mode), 'Use candidate, verify, publish, or read-only audit.');
  assert(!process.env.DEBUG && !process.env.NODE_DEBUG, 'Unset debug logging for authenticated release work.');
  const token = process.env.NETLIFY_AUTH_TOKEN, expected = process.env.EXPECTED_DEPLOY;
  const sourceCommit = process.env.SOURCE_COMMIT;
  assert(token, 'The existing Netlify release connection is unavailable.');
  assert.equal(expected, REVIEWED_BASELINE, 'Capture/review a new baseline before changing this release pin.');
  assert(safeCommit(sourceCommit), 'Pin an exact committed source SHA.');
  assert.equal(git('rev-parse', 'HEAD'), sourceCommit, 'Checkout differs from the candidate source.');
  assert.equal(git('status', '--porcelain', '--untracked-files=no'), '', 'Commit source before releasing.');
  for (const p of SOURCE_PATHS) git('cat-file', '-e', `${sourceCommit}:${p}`);
  validateSourceScope(git('diff', '--name-only', PROTECTED_SOURCE_COMMIT, sourceCommit).split('\n').filter(Boolean));
  const sourceSHA256 = await sourceFingerprint();
  assert.equal(sha(await fs.readFile(path.join(ROOT, MAIN_SOURCE))), ORIGINAL_MAIN_SHA1, 'Preserved main HTML changed.');
  for (const p of [...PROTECTED_STATIC_PATHS, ...Object.values(UNSIGNED_EXIT_SCRIPTS), APPROVED_RELEASE_RECORD, MAIN_SOURCE, 'package.json', 'package-lock.json', 'netlify.toml'])
    assert((await fs.readFile(path.join(ROOT, p))).equals(execFileSync('git', ['show', `${PROTECTED_SOURCE_COMMIT}:${p}`], { cwd: ROOT })), 'Protected source changed: ' + p);
  const candidateTitle = `TREE Earn main source ${sourceCommit}`;
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES)
    .map(async ([p, source]) => [p, await fs.readFile(path.join(ROOT, source))])));
  changes['/dapp/index.html'] = Buffer.from(buildEarnMainHTML(
    changes['/dapp/index.html'].toString('utf8'),
    await fs.readFile(path.join(ROOT, APPROVED_PREVIEW_SOURCE), 'utf8')));
  assert.notEqual(sha(changes['/dapp/index.html']), ORIGINAL_MAIN_SHA1, 'Canonical Earn integration was not applied.');
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  const behaviorBinding = await behaviorSourceBinding(ROOT, sourceCommit);
  const approvedRecord = JSON.parse(await fs.readFile(path.join(ROOT, APPROVED_RELEASE_RECORD), 'utf8'));
  let behavior, unsignedExits;
  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect it instead.');
    assert(process.env.TREE_EARN_MAIN_BEHAVIOR_FILE, 'Supply the source-bound isolated behavior result.');
    behavior = JSON.parse(await fs.readFile(process.env.TREE_EARN_MAIN_BEHAVIOR_FILE, 'utf8'));
    validateBehaviorEvidence(behavior, behaviorBinding, { fresh: true });
    await writeRecord('behavior', behavior);
    unsignedExits = buildReusedExitEvidence(approvedRecord, behaviorBinding);
    validateReusedExitEvidence(unsignedExits, behaviorBinding, approvedRecord, { fresh: true });
    await writeRecord('exits', unsignedExits);
  } else {
    behavior = await readRecord('behavior'); validateBehaviorEvidence(behavior, behaviorBinding);
    unsignedExits = await readRecord('exits'); validateReusedExitEvidence(unsignedExits, behaviorBinding, approvedRecord);
  }
  let state;
  async function api(endpoint, method = 'GET', body, binary = false) {
    validateReleaseRequest({ mode, endpoint, method, body, binary, stateId: state?.id, overlays,
      baseline: state?.baseline?.deploy, files: state?.files, sourceCommit });
    let response;
    for (let attempt = 0; attempt < (method === 'GET' ? 3 : 1); attempt++) {
      try {
        response = await fetch('https://api.netlify.com/api/v1/' + endpoint, {
          method, redirect: 'error', signal: AbortSignal.timeout(45000),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': binary ? 'application/octet-stream' : 'application/json' },
          body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
        }); break;
      } catch {
        if (method !== 'GET' || attempt === 2) throw Error('Netlify request failed; raw details withheld. Inspect state before retrying a mutation.');
        await pause(250 * (attempt + 1));
      }
    }
    assert(response.ok, `Netlify ${method} failed (HTTP ${response.status}); raw details withheld.`);
    try { return await response.json(); }
    catch { throw Error('Invalid Netlify response JSON; raw details withheld.'); }
  }
  async function inventory(id) {
    const files = {};
    for (let page = 1; page <= 100; page++) {
      const rows = await api(`deploys/${id}/files?per_page=100&page=${page}`);
      assert(Array.isArray(rows), 'Invalid static inventory.');
      for (const f of rows) {
        assert(typeof f.path === 'string' && f.path.startsWith('/') && !Object.hasOwn(files, f.path), 'Invalid/duplicate static path.');
        assert(/^[a-f0-9]{40}$/.test(f.sha), 'Invalid static digest.'); files[f.path] = f.sha;
      }
      if (rows.length < 100) { assert(Object.keys(files).length); return files; }
    }
    throw Error('Incomplete static inventory; publication refused.');
  }
  async function deploy(id) {
    const d = await api(`sites/${SITE_ID}/deploys/${id}`);
    assert.equal(d.site_id, SITE_ID); assert.equal(d.id, id);
    if (d.state === 'ready') validateBackend(d);
    return d;
  }
  async function protectedEnvironment(site) {
    assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
    assert.equal(site.custom_domain, 'tree-token.xyz', 'The canonical site domain changed.');
    const base = `accounts/${ACCOUNT_ID}/env`, query = `?site_id=${SITE_ID}`;
    const [siteEnv, siteFunctions, shared, sharedFunctions, snippets] = await Promise.all([
      api(base + query), api(base + query + '&scope=functions'), api(base),
      api(base + '?scope=functions'), api(`sites/${SITE_ID}/snippets`),
    ]);
    assert(Array.isArray(snippets), 'Snippet configuration unavailable.');
    const siteFields = ['custom_domain', 'domain_aliases', 'force_ssl', 'processing_settings', 'sso_login', 'password'];
    return { ...environmentFor({ site: siteEnv, siteFunctions, shared, sharedFunctions, buildSettings: site.build_settings }),
      snippetsSHA256: fingerprint(snippets),
      siteConfigurationSHA256: fingerprint(Object.fromEntries(siteFields.filter(k => Object.hasOwn(site, k)).map(k => [k, site[k]]))) };
  }
  async function assertBaseline() {
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected, 'Production changed; capture and review a new candidate.');
    assert.equal(site.published_deploy.locked, true, 'Production lock changed.');
    const current = await deploy(expected);
    assert.equal(current.state, 'ready'); assert.equal(current.locked, true);
    compareCompleteBackend(current, state.baseline.deploy);
    same(await inventory(expected), state.baseline.files, 'Current complete static inventory');
    same(await protectedEnvironment(site), state.baseline.environment, 'Protected settings/environment/snippets');
  }
  async function preserveCandidate() {
    const d = await deploy(state.id);
    assert.equal(d.state, 'ready'); validateCandidateIdentity(d, state, sourceCommit);
    // Manual digest deployments may return null commit_ref. Bind the complete
    // source SHA in the supported title as well as the exact source/asset hashes.
    assert.equal(d.title, candidateTitle, 'Candidate source title changed.');
    if (d.commit_ref != null) assert.equal(d.commit_ref, sourceCommit, 'Candidate source identity changed.');
    compareCompleteBackend(d, state.baseline.deploy);
    same(await inventory(state.id), state.files, 'Complete candidate static inventory');
    same(await protectedEnvironment(await api(`sites/${SITE_ID}`)), state.baseline.environment, 'Protected settings/environment/snippets');
    return d;
  }
  async function verifyDelivery(origin) {
    assert(origin === 'https://tree-token.xyz' || origin === originFor(state.id));
    const verifyPaths = [...new Set([...DELIVERY_PATHS, '/scripts/wallet.js',
      '/dapp/v3-workspace.js', '/dapp/victory-center.js', ...APPROVED_PREVIEW_PATHS.map(p => '/' + p)])];
    for (const p of verifyPaths) {
      const digest = state.files[p]; assert.match(digest, /^[a-f0-9]{40}$/);
      const publicPath = p.endsWith('/index.html') ? p.slice(0, -'index.html'.length) : p;
      const response = await fetch(new URL(publicPath, origin), { redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(response.status, 200, 'Public delivery failed: ' + publicPath);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected content type.');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(sha(p.endsWith('.html') ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served bytes differ: ' + p);
    }
  }

  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect/verify it instead of creating another.');
    await waitForReleaseBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true);
    assert.equal(baseline.available_functions.length, BASELINE_FUNCTION_COUNT, 'Review the changed backend inventory.');
    assert.equal(baseline.function_schedules.length, BASELINE_SCHEDULE_COUNT);
    const originalFiles = await inventory(expected);
    assert.equal(Object.keys(originalFiles).length, BASELINE_STATIC_COUNT, 'Review the changed static inventory.');
    const quote = baseline.available_functions.filter(f => f.n === 'tree-swap-plan');
    assert.equal(quote.length, 1); assert.equal(quote[0].d, CURRENT_QUOTE_DIGEST);
    for (const helper of PROTECTED_STATIC_PATHS) {
      assert.equal(originalFiles['/' + helper], sha(await fs.readFile(path.join(ROOT, helper))),
        'The wallet, transaction builder and routing must remain unchanged: ' + helper);
    }
    const files = assembleFiles(originalFiles, overlays);
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files, behaviorSHA256: fingerprint(behavior),
      unsignedExitsSHA256: fingerprint(unsignedExits),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    await assertPreparationReady(api);
    validateBehaviorEvidence(behavior, behaviorBinding, { fresh: true });
    validateReusedExitEvidence(unsignedExits, behaviorBinding, approvedRecord);
    const requestStartedAt = new Date().toISOString();
    const d = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(candidateTitle)}`, 'POST', {
      files, functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d])),
      functions_config: functionsConfig(baseline), function_schedules: baseline.function_schedules,
      draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit,
    });
    assert(safeId(d.id) && d.id !== expected, 'Only a new candidate may be used.');
    Object.assign(state, { id: d.id, createdAt: d.created_at, requestStartedAt });
    await writeRecord('state', state);
    validateCandidateIdentity(d, state, sourceCommit);
    assert(!d.published_at, 'Candidate was published unexpectedly; inspect the release state.');
    validateUploadRequirements(d, overlays);
    for (const hash of d.required) {
      const p = Object.keys(changes).find(p => overlays[p] === hash);
      assert(p, 'An existing preserved file was requested for upload.');
      await api(`deploys/${d.id}/files/${p.slice(1)}`, 'PUT', changes[p], true);
    }
  } else state = await readRecord('state');
  assert.equal(state.schemaVersion, 1); assert.equal(state.sourceCommit, sourceCommit);
  assert.equal(state.sourceSHA256, sourceSHA256, 'Candidate source bytes changed.');
  assert.equal(state.behaviorSHA256, fingerprint(behavior), 'Behavior artifact changed.');
  assert.equal(state.unsignedExitsSHA256, fingerprint(unsignedExits), 'Unsigned exit evidence changed.');
  assert.equal(state.baseline.deploy.id, expected); assert(safeId(state.id) && state.id !== expected);
  if (mode === 'publish' || mode === 'audit') assert(safeId(process.env.EXPECTED_CANDIDATE), 'Pin the exact reviewed candidate.');
  if (process.env.EXPECTED_CANDIDATE) assert.equal(state.id, process.env.EXPECTED_CANDIDATE);
  same(state.overlays, overlays, 'Candidate overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete release plan');
  let d;
  for (let attempt = 0; attempt < 60; attempt++) {
    d = await deploy(state.id);
    if (d.state === 'ready') break;
    assert.notEqual(d.state, 'error', 'Candidate failed.'); await pause(1000);
  }
  assert.equal(d.state, 'ready', 'Candidate did not become ready.');
  await preserveCandidate();
  if (mode === 'candidate') await assertBaseline();
  if (mode === 'verify') {
    await waitForReleaseBuilds(api, state.id); await assertBaseline();
    assert(!d.published_at, 'Candidate is already published; use audit.');
    await verifyDelivery(originFor(state.id)); await preserveCandidate(); await assertBaseline();
    await assertPreparationReady(api, state.id);
    state.technicalVerifiedAt = new Date().toISOString(); await writeRecord('state', state);
  }
  if (mode === 'publish' || mode === 'audit') {
    assert(state.technicalVerifiedAt, 'Technical verification must finish before publication.');
    assert(process.env.TREE_EARN_MAIN_REVIEW_FILE, 'Supply the actual browser validation record.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_EARN_MAIN_REVIEW_FILE, 'utf8'));
    validateBrowserReview(review, state); state.browserReviewSHA256 = fingerprint(review);
    if (mode === 'publish') {
      await waitForReleaseBuilds(api, state.id); await assertBaseline();
      d = await preserveCandidate(); assert(!d.published_at, 'Candidate already published; use read-only audit.');
      await verifyDelivery(originFor(state.id)); await assertBaseline();
      d = await preserveCandidate(); assert(!d.published_at, 'Candidate changed while checking delivery.');
      await assertPublicationReady(api, state.id);
      validateReusedExitEvidence(unsignedExits, behaviorBinding, approvedRecord);
      state.publicationRequestedAt = new Date().toISOString(); await writeRecord('state', state);
      // This is the sole publication operation. Never unlock or restore a prior deploy.
      await api(`deploys/${state.id}/lock`, 'POST');
    }
    const published = await api(`sites/${SITE_ID}`);
    assert.equal(published.published_deploy?.id, state.id); assert.equal(published.published_deploy.locked, true);
    d = await preserveCandidate(); assert.equal(d.locked, true);
    assert(Number.isFinite(Date.parse(d.published_at)), 'Published candidate timestamp is missing.');
    await verifyDelivery('https://tree-token.xyz');
    const finalSite = await api(`sites/${SITE_ID}`);
    assert.equal(finalSite.published_deploy.id, state.id); assert.equal(finalSite.published_deploy.locked, true);
    await preserveCandidate(); state.publishedAt = d.published_at; await writeRecord('state', state);
  }
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(),
    sourceCommit, sourceSHA256, candidateId: state.id, baselineId: expected,
    url: originFor(state.id) + MAIN_PATH, canonicalUrl: 'https://tree-token.xyz' + MAIN_PATH,
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).filter(p => state.files[p] === state.baseline.files[p]).length,
    changedExistingPaths: Object.keys(state.baseline.files).filter(p => state.files[p] !== state.baseline.files[p]), addedPaths: ADDED_PATHS,
    functionsPreserved: d.available_functions.length, schedulesPreserved: d.function_schedules.length,
    completeBackendRecordsPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, mainHTMLTransform: 'scripts/tree-earn-main-html.mjs',
    mainHTMLInputs: [MAIN_SOURCE, APPROVED_PREVIEW_SOURCE], behaviorSHA256: state.behaviorSHA256,
    unsignedExitsSHA256: state.unsignedExitsSHA256,
    unsignedExitChecks: Object.fromEntries(Object.entries(unsignedExits.reports).map(([kind, report]) => [kind, report.checks.length])),
    files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit',
    liveScopeUnchanged: false, mainDappUnchanged: false, mainEarnWorkspaceIntegrated: true,
    previewPositionManagementUnchanged: true, nativeTransactionComponentsUnchanged: true,
    newMainnetSimulationPerformed: false,
    backendRebuilt: false, agentSigned: false, agentSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
