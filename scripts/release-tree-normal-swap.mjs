// Promote normal TREE swaps in the existing main swap section.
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
import { PACKAGE_SOURCE_PATHS, PROTECTED_SOURCE_COMMIT, readPreparedPackage } from './package-tree-normal-swap.mjs';
// Reuse the already-reviewed pure guards; its historical release pins stay intact.
import { validateInventory, validateUploadRequirements,
  requestBytes } from './release-tree-gas-swap-preview.mjs';
import { FOUR_POOL_POLICY, REQUIRED_POOL_SPECS, SUI, TREE, EVIDENCE_SOURCE_PATHS,
  validateAutomaticResponse, validateNormalSwapResponse, validateWalletTestResponse,
  validateNormalSwapEvidence, collectAvailableQuote, QUOTE_SWEEP_PACING, createQuoteSweepPacer } from './tree-normal-swap-evidence.mjs';

export { SITE_ID, ACCOUNT_ID };
export const REVIEWED_BASELINE = '6b15ddf1045b2d564d256393';
export const FUNCTION_NAME = 'tree-swap-plan';
export const CURRENT_QUOTE_DIGEST = 'fa57a8e1fee19ce45ff31f95794a8a74cc57a19e5fda0648de3c2a0b17efde28';
export const API_PATH = '/api/tree-swap-plan';
export const PUBLIC_PATH = '/dapp/';
export const PUBLIC_BUY_PATH = PUBLIC_PATH + '#swap';
export const REVIEW_PATH = 'docs/tree-normal-swap-browser-review.json';
export const ORIGINAL_MAIN_SOURCE = 'production/sti-purchase-static/index.html';
export const ORIGINAL_MAIN_SHA1 = '42b362e11d69c951636713addbb8a322892d7f70';
export const DELIVERY_SOURCES = {
  '/dapp/index.html': 'production/normal-swap-static/index.html',
  '/dapp/swap-main.css': 'dapp/swap-main.css',
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/tree-swap-test.js': 'dapp/tree-swap-test.js',
  '/dapp/tree-gas-routing.js': 'dapp/tree-gas-routing.js',
};
export const ADDED_PATHS = ['/dapp/swap-main.css'];
export const REPLACED_PATHS = Object.keys(DELIVERY_SOURCES).filter(p => !ADDED_PATHS.includes(p));
export const PROTECTED_STATIC_PATHS = ['/scripts/wallet.js', '/dapp/swap-preview/index.html',
  '/dapp/swap-preview/styles.css', '/dapp/tree-split-transaction.js', '/dapp/tree-swap-receipt.js'];
const FEATURE_TESTS = ['tests/tree-broad-aggregation.test.ts', 'tests/tree-automatic-routing.test.ts',
  'tests/tree-split-planner.test.ts', 'tests/tree-wallet-test-routing.test.ts', 'tests/tree-swap-test.test.mjs',
  'tests/tree-swap-receipt.test.mjs', 'tests/tree-main-swap-ui.test.mjs', 'tests/tree-swap-preview-ui.test.mjs', 'tests/tree-split-transaction.test.mjs',
  'tests/tree-split-quote-provider.test.ts', 'tests/tree-external-swap-quotes.test.ts',
  'tests/tree-gas-routing.test.mjs', 'tests/tree-gas-candidates.test.ts', 'tests/sti-preview-build.test.mjs'];
const TOOLING_SOURCES = ['scripts/package-tree-normal-swap.mjs', 'scripts/release-tree-normal-swap.mjs',
  'scripts/tree-normal-swap-control.mjs', 'scripts/tree-normal-swap-evidence.mjs',
  'scripts/validate-tree-normal-swap.mjs', 'scripts/validate-tree-main-swap-browser.mjs',
  'scripts/tree-swap-browser-quotes.mjs', 'tests/tree-swap-browser-quotes.test.mjs', 'tests/tree-normal-swap-release.test.mjs',
  'tests/tree-normal-swap-package.test.mjs', 'tests/tree-normal-swap-control.test.mjs',
  'tests/tree-normal-swap-evidence.test.mjs', '.github/workflows/tree-normal-swap.yml'];
export const APPROVED_CHANGE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES),
  'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts', 'netlify/lib/tree-split-types.ts',
  'tests/tree-wallet-swap-routing.test.ts',
  ...FEATURE_TESTS, ...TOOLING_SOURCES, '.github/workflows/verify-tree-swap-preview.yml',
  'scripts/build-feature-preview.mjs', 'docs/tree-normal-swap.md'])];
export const SOURCE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES), ...PACKAGE_SOURCE_PATHS,
  ...FEATURE_TESTS, ...TOOLING_SOURCES, ...EVIDENCE_SOURCE_PATHS, 'tests/tree-wallet-swap-routing.test.ts',
  ...PROTECTED_STATIC_PATHS.map(p => p.slice(1)), ORIGINAL_MAIN_SOURCE,
  'docs/tree-buy-wallet-test-validation-ci-20261206.json',
  'scripts/release-tree-four-pool-preview.mjs', 'scripts/package-tree-four-pool-preview.mjs',
  'scripts/tree-bounded-buy-preview-evidence.mjs',
  'scripts/release-tree-gas-swap-preview.mjs', 'scripts/package-tree-gas-swap-preview.mjs',
  'scripts/release-tree-wallet-eligibility-preview.mjs', 'scripts/package-tree-wallet-eligibility-preview.mjs',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs', 'netlify.toml'])];

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-normal-swap');
const HTML_PATH = '/dapp/index.html';
const CHANGED_PATHS = Object.keys(DELIVERY_SOURCES);
const DEPENDENCIES = ['/scripts/wallet.js', '/assets/tree-command-logo-v2-512.png',
  '/assets/sui-token.svg', '/assets/tree-token.png', '/dapp/tree-split-transaction.js',
  '/dapp/tree-gas-routing.js', '/dapp/tree-swap-test.js', '/dapp/swap-preview/index.html', '/dapp/swap-preview/styles.css'];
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
  assert(baseline['/index.html'] && baseline[HTML_PATH], 'Current website entries are missing.');
  for (const p of DEPENDENCIES) assert(baseline[p], 'Existing dependency is missing: ' + p);
  same(Object.keys(overlays).sort(), [...CHANGED_PATHS].sort(), 'Exact normal-swap delivery allowlist');
  assert.equal(baseline[HTML_PATH], ORIGINAL_MAIN_SHA1, 'The main page differs from the exact reviewed live base.');
  for (const p of REPLACED_PATHS) {
    assert(Object.hasOwn(baseline, p), 'An existing source is missing: ' + p);
    assert.notEqual(overlays[p], baseline[p], 'Required implementation must change: ' + p);
  }
  for (const p of ADDED_PATHS) assert(!Object.hasOwn(baseline, p), 'New asset already exists; review this baseline: ' + p);
  const files = { ...baseline, ...overlays }; validateInventory(files);
  same(Object.keys(files).sort(), [...Object.keys(baseline), ...ADDED_PATHS].sort(), 'Every original path plus only the reviewed additions');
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
  assert.notEqual(pack.sha256, referenceFunction.d, 'The reviewed normal-swap quote package must replace the old package.');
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
  assert.equal(deploy.title, `TREE normal swap source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)), 'Invalid candidate creation evidence.');
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000, 'Refusing a candidate older than this request.');
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at), 'The candidate predates the production baseline.');
}

export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.validated, true); assert.equal(review.candidateId, state.id);
  assert.equal(review.sourceCommit, state.sourceCommit); assert.equal(review.origin, originFor(state.id));
  assert.equal(review.mainPath, PUBLIC_BUY_PATH);
  const at = Date.parse(review.checkedAt);
  assert(Number.isFinite(at) && at >= Date.parse(state.createdAt) && at <= now + 300000);
  assert(Array.isArray(review.viewportWidths) && review.viewportWidths.includes(375)
    && review.viewportWidths.some(width => Number.isInteger(width) && width >= 1024));
  for (const key of ['pageLoaded', 'canonicalLinks', 'normalBuyQuote', 'normalSellQuote', 'fourRequiredPools',
    'aftermathOptional', 'noRouteSelectors', 'routeDetails', 'gasDisclosure', 'separateWalletApproval',
    'canonicalExecutionGate', 'previewScopeUnchanged', 'otherMainSectionsPreserved', 'mobileLayout'])
    assert.equal(review.checks?.[key], true, 'Missing actual browser evidence: ' + key);
  assert.equal(review.receiptRecovery?.testedOn, 'source-bound-read-only-acceptance', 'Attribute recovery to its actual acceptance environment.');
  assert.equal(review.receiptRecovery.sourceCommit, state.sourceCommit);
  assert.equal(review.receiptRecovery.digest, state.acceptanceEvidence.finalizedBuy.digest);
  assert.equal(review.receiptRecovery.poolCount, state.acceptanceEvidence.finalizedBuy.poolCount);
  assert.equal(state.acceptanceEvidence.finalizedBuy.success, true);
  assert.equal(review.walletConnected, false); assert.equal(review.signatureRequested, false); assert.equal(review.swapSubmitted, false);
  same(review.errors, [], 'Browser errors');
}

function swapSection(source) {
  const start = /<section\b[^>]*\bid=["']swap["'][^>]*>/.exec(source);
  assert(start, 'Main swap section missing.');
  const tags = /<\/?section\b[^>]*>/g; tags.lastIndex = start.index;
  let depth = 0, match;
  while ((match = tags.exec(source))) {
    depth += match[0].startsWith('</') ? -1 : 1;
    if (depth === 0) return { before: source.slice(0, start.index), section: source.slice(start.index, tags.lastIndex), after: source.slice(tags.lastIndex) };
  }
  throw Error('Unclosed main swap section.');
}
export function validateMainSources(originalBytes, htmlBytes, app, execution, gasRouting) {
  assert(Buffer.isBuffer(originalBytes) && Buffer.isBuffer(htmlBytes));
  assert.equal(sha(originalBytes), ORIGINAL_MAIN_SHA1, 'Wrong source for the preserved live main page.');
  const original = swapSection(originalBytes.toString('utf8')), updated = swapSection(htmlBytes.toString('utf8'));
  const normalize = text => text.replace('<link rel="stylesheet" href="swap-main.css?v=20261207-normal1">', '<link rel="stylesheet" href="swap-router.css">')
    .replace('<script type="module" src="swap-preview/app.js?v=20261207-normal1"></script>', '<script type="module" src="swap-router.js"></script>');
  assert.equal(normalize(updated.before), original.before, 'Bytes before the main swap section changed outside its stylesheet.');
  assert.equal(normalize(updated.after), original.after, 'Bytes after the main swap section changed outside its app entry.');
  assert(updated.before.includes('<link rel="stylesheet" href="swap-main.css?v=20261207-normal1">'));
  assert(updated.after.includes('<script type="module" src="swap-preview/app.js?v=20261207-normal1"></script>'));
  for (const token of ['treeSwapPrimaryHost', 'treeSwapWorkspace', 'treeNormalSwap', 'data-tree-swap-mode="live"'])
    assert(updated.section.includes(token), 'Main swap mount missing: ' + token);
  assert(!updated.section.includes('id="swapAmountIn"'), 'Historical swap controls must not remain active.');
  assert(app.includes('wallet-swap') && app.includes('wallet-test'), 'Normal and legacy preview scope must remain separate.');
  assert(execution.includes('tree-buy-sui-v1') && execution.includes('tree-sell-tree-v1'));
  assert(execution.includes('tree-buy-1-sui-v1') && execution.includes('tree-sell-10000-v1'));
  assert(gasRouting.includes('wallet-swap'), 'Normal quote must retain measured-byte handoff.');
}

export function validateReleaseRequest({ mode, endpoint, method = 'GET', body, binary = false, stateId, overlays, packageSHA256 }) {
  const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
  const uploadPath = safeId(stateId) && Object.keys(overlays).find(p => endpoint === `deploys/${stateId}/files/${p.slice(1)}`);
  const upload = mode === 'candidate' && method === 'PUT' && uploadPath && binary
    && Buffer.isBuffer(body) && sha(body) === overlays[uploadPath];
  const functionUpload = mode === 'candidate' && method === 'PUT' && safeId(stateId)
    && endpoint === `deploys/${stateId}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream`
    && binary && Buffer.isBuffer(body) && sha(body, 'sha256') === packageSHA256;
  const lock = mode === 'publish' && method === 'POST' && safeId(stateId) && endpoint === `deploys/${stateId}/lock`;
  assert(method === 'GET' || create || upload || functionUpload || lock, 'Remote mutation is outside this release phase.');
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
  const evidenceBinding = { sourceCommit, sourceFiles: Object.fromEntries(await Promise.all(EVIDENCE_SOURCE_PATHS.map(async p =>
    [p, sha(await fs.readFile(path.join(ROOT, p)), 'sha256')])))};
  const prepared = await readPreparedPackage(sourceCommit);
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES).map(async ([p, source]) => {
    const file = path.join(ROOT, source), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular committed preview sources are required.');
    return [p, await fs.readFile(file)];
  })));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  validateMainSources(await fs.readFile(path.join(ROOT, ORIGINAL_MAIN_SOURCE)), changes[HTML_PATH],
    changes['/dapp/swap-preview/app.js'].toString('utf8'), changes['/dapp/tree-swap-test.js'].toString('utf8'),
    changes['/dapp/tree-gas-routing.js'].toString('utf8'));
  let state;

  async function api(endpoint, method = 'GET', body, binary = false) {
    validateReleaseRequest({ mode, endpoint, method, body, binary, stateId: state?.id,
      overlays, packageSHA256: prepared.manifest.sha256 });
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
    const firstSweepIndex = (state.quoteSweepTimings || []).length;
    const pacedSweep = createQuoteSweepPacer({ previousStartedAt: state.quoteSweepTimings?.at(-1)?.startedAt ?? null,
      onTiming: async timing => {
        state.quoteSweepTimings ||= [];
        state.quoteSweepTimings.push({ phase: mode, origin, ...timing });
        await writeRecord('state', state);
      } });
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
      assert.equal(sha(protectedPath.endsWith('.html') ? storedPlayHTML(delivered.bytes, digest) : delivered.bytes), digest,
        'Protected wallet, controller, builder or presentation bytes changed: ' + protectedPath);
    }
    const buyEntry = await getPublic(origin, PUBLIC_BUY_PATH);
    assert.equal(buyEntry.status, 200, 'The normal-swap query entry did not load.');
    assert.equal(sha(storedPlayHTML(buyEntry.bytes, overlays[HTML_PATH])), overlays[HTML_PATH],
      'The buy query must serve the same reviewed preview HTML.');
    const invalid = await getPublic(origin, API_PATH + '?tokenIn=invalid&tokenOut=invalid&amountIn=1');
    assert.equal(invalid.status, 400, 'Invalid quote requests must fail closed.');
    const invalidBody = JSON.parse(invalid.bytes.toString('utf8')); assert.equal(invalidBody.status, 'error');
    async function exactQuote(mode, request) {
      let sweepTiming;
      return collectAvailableQuote({
        read: async ({ attempt }) => {
          const params = new URLSearchParams({ mode, ...request, slippageBps: '100' });
          const response = await pacedSweep({ mode, ...request, attempt }, () => getPublic(origin, API_PATH + '?' + params));
          sweepTiming = state.quoteSweepTimings.at(-1);
          assert.equal(response.status, 200, 'A read-only exact quote request failed.');
          assert(/application\/json/i.test(response.headers.get('content-type') || ''), 'Quote route did not return JSON.');
          return JSON.parse(response.bytes.toString('utf8'));
        },
        validate: quote => mode === 'wallet-swap' ? validateNormalSwapResponse(quote, request)
          : mode === 'automatic' ? validateAutomaticResponse(quote, request) : validateWalletTestResponse(quote, request),
        onAttempt: async observation => {
          state.quoteAvailabilityAttempts ||= [];
          state.quoteAvailabilityAttempts.push({ origin, mode, ...request, ...observation,
            sweepStartedAt: sweepTiming.startedAt, sweepCompletedAt: sweepTiming.completedAt });
          // Persist unsuccessful availability observations too. A failed gate
          // leaves reviewable evidence without signing or changing production.
          await writeRecord('state', state);
        },
      });
    }
    const samples = [];
    for (const request of [
      { tokenIn: SUI, tokenOut: TREE, amountIn: '1234567891' },
      { tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000' },
      { tokenIn: TREE, tokenOut: SUI, amountIn: '12345678901' },
    ]) samples.push(await exactQuote('wallet-swap', request));
    const walletBuyQuote = await exactQuote('wallet-test', { tokenIn: SUI, tokenOut: TREE, amountIn: '1000000000' });
    const walletSellQuote = await exactQuote('wallet-test', { tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000' });
    for (const amountIn of ['0', '01', '-1', '1e9', '1000000000000000001']) {
      const bad = new URLSearchParams({ mode: 'wallet-swap', tokenIn: SUI, tokenOut: TREE, amountIn, slippageBps: '100' });
      const rejected = await getPublic(origin, API_PATH + '?' + bad);
      assert.equal(rejected.status, 400, 'Malformed or out-of-range normal buy must fail closed.');
      assert.equal(JSON.parse(rejected.bytes.toString('utf8')).status, 'error');
    }
    const unapproved = new URLSearchParams({ mode: 'wallet-test', tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000', slippageBps: '100' });
    const rejected = await getPublic(origin, API_PATH + '?' + unapproved);
    assert.equal(rejected.status, 400, 'Legacy preview must retain the fixed buy limit.');
    assert.equal(JSON.parse(rejected.bytes.toString('utf8')).status, 'error');
    return { checkedAt: new Date().toISOString(), origin, assetsMatched: true, mainPath: PUBLIC_BUY_PATH,
      quotePacingPolicy: QUOTE_SWEEP_PACING, quoteSweepTimings: state.quoteSweepTimings.slice(firstSweepIndex),
      invalidQuoteRejected: true, malformedNormalInputsRejected: true, legacyScopePreserved: true, samples,
      walletBuyQuote, walletSellQuote, methodsUsed: ['GET'], walletConnected: false, signatureRequested: false, swapSubmitted: false };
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
    assert.equal(Object.keys(originalFiles).length, 855, 'Review a changed current static inventory.');
    const files = assembleFiles(originalFiles, overlays), referenceFunction = structuredClone(existingQuoteFunction(baseline));
    assert.equal(Object.keys(files).length, 856, 'Only the scoped main stylesheet is added.');
    // The preview uses the already-reviewed wallet interface; never replace it.
    for (const p of PROTECTED_STATIC_PATHS)
      assert.equal(originalFiles[p], sha(await fs.readFile(path.join(ROOT, p.slice(1)))), 'Protected wallet, controller, builder or presentation source differs: ' + p);
    assert(process.env.TREE_NORMAL_SWAP_EVIDENCE_FILE, 'Supply fresh exact-source unsigned normal-swap evidence.');
    const acceptanceEvidence = JSON.parse(await fs.readFile(process.env.TREE_NORMAL_SWAP_EVIDENCE_FILE, 'utf8'));
    const acceptanceValidation = validateNormalSwapEvidence(acceptanceEvidence, evidenceBinding, { fresh: true });
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, acceptanceEvidence,
      acceptanceEvidenceSHA256: fingerprint(acceptanceEvidence), acceptanceValidation,
      overlays, files, referenceFunction, newFunctionRecord: null, quotePacingPolicy: { ...QUOTE_SWEEP_PACING }, quoteSweepTimings: [],
      preparedPackage: prepared.manifest, preparedPackageSHA256: fingerprint(prepared.manifest),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    const requestStartedAt = new Date().toISOString();
    const combined = { ...baseline, available_functions: baseline.available_functions.map(fn => fn.n === FUNCTION_NAME
      ? { ...referenceFunction, d: prepared.manifest.sha256, s: prepared.manifest.bytes } : fn) };
    const title = `TREE normal swap source ${sourceCommit}`;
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
  same(state.quotePacingPolicy, QUOTE_SWEEP_PACING, 'Release-only quote pacing policy');
  assert.equal(state.acceptanceEvidenceSHA256, fingerprint(state.acceptanceEvidence), 'Acceptance evidence changed.');
  same(state.acceptanceValidation, validateNormalSwapEvidence(state.acceptanceEvidence, evidenceBinding), 'Acceptance summary or source binding');
  assert.equal(state.baseline.deploy.id, expected); same(state.overlays, overlays, 'Reviewed preview overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete normal-swap release plan');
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
    assert(process.env.TREE_NORMAL_SWAP_REVIEW_FILE, 'Supply the actual candidate browser review.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_NORMAL_SWAP_REVIEW_FILE, 'utf8'));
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
    acceptanceEvidenceSHA256: state.acceptanceEvidenceSHA256, acceptanceValidation: state.acceptanceValidation,
    candidateId: state.id, baselineId: expected, url: originFor(state.id) + PUBLIC_BUY_PATH, canonicalUrl: 'https://tree-token.xyz' + PUBLIC_BUY_PATH,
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
    quoteAvailabilityAttempts: state.quoteAvailabilityAttempts || [],
    quotePacingPolicy: state.quotePacingPolicy, quoteSweepTimings: state.quoteSweepTimings,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit', walletConnected: false, signatureRequested: false, swapSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.',
      'The endpoint supplies a bounded route shortlist without claiming gas ranking. Actual-owner checked simulations compare gas in the browser; release endpoint checks make GET requests only and do not connect a wallet, sign or submit a swap.',
      'Automatic buys and sells require the exact four direct TREE/SUI pools before and after measured gas comparison. Both Aftermath paths remain optional. The 0.5% gross output-loss limit excludes gas; no gas-spend cap or global optimum is claimed.',
      'The main swapper enables both directions within the established quote bounds, subject to four-pool feasibility, checked exact owner-bound bytes and separate wallet approval. The existing preview fixed tests and receipt recovery remain available.',
      'Candidate browser review verifies the off-canonical execution block. Canonical user wallet approval and third-party indexing require separate observed evidence.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
