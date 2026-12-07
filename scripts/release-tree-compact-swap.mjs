// Static-only preservation release. Never rebuild functions or publish the root snapshot.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  waitForAllBuilds, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { BEHAVIOR_TEST_PATHS, BEHAVIOR_SOURCE_PATHS, behaviorSourceBinding, validateBehaviorEvidence } from './validate-tree-compact-swap-behavior.mjs';

export const REVIEWED_BASELINE = '6b1622de30b73fecc51ad747';
export const PROTECTED_SOURCE_COMMIT = 'a11cdcdef30d853fbe4d02ca573070f2c0c2d52e';
export const ORIGINAL_MAIN_SHA1 = 'd86c8d6671713243206e912f9ef962036a9fb926';
export const MAIN_SOURCE = 'production/normal-swap-static/index.html';
export const CURRENT_QUOTE_DIGEST = '1dc9aec656f34d777f8f53aa8e3a202b52cb9d92d052f053c6a63578e12cfc0f';
export const DELIVERY_SOURCES = {
  '/dapp/index.html': MAIN_SOURCE,
  '/dapp/swap-main.css': 'dapp/swap-main.css',
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/tree-swap-comparison.js': 'dapp/tree-swap-comparison.js',
};
export const REVIEW_PATH = 'docs/tree-compact-swap-browser-review.json';
export const ADDED_PATHS = ['/dapp/tree-swap-comparison.js'];
export const EXISTING_PATHS = Object.keys(DELIVERY_SOURCES).filter(p => !ADDED_PATHS.includes(p));
export const PROTECTED_STATIC_PATHS = ['scripts/wallet.js', 'dapp/tree-split-transaction.js',
  'dapp/tree-swap-test.js', 'dapp/tree-gas-routing.js', 'dapp/tree-swap-receipt.js',
  'dapp/swap-preview/index.html', 'dapp/swap-preview/styles.css'];
const TOOLING_PATHS = ['scripts/release-tree-compact-swap.mjs', 'scripts/tree-compact-swap-control.mjs',
  'scripts/validate-tree-compact-swap-behavior.mjs', 'scripts/validate-tree-compact-swap-browser.mjs',
  'tests/tree-compact-swap-release.test.mjs', 'tests/tree-compact-swap-control.test.mjs',
  '.github/workflows/tree-compact-swap.yml'];
export const APPROVED_CHANGE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES), ...BEHAVIOR_TEST_PATHS,
  ...TOOLING_PATHS, 'docs/tree-compact-swap.md'])];
export const SOURCE_PATHS = [...new Set([...Object.values(DELIVERY_SOURCES), ...PROTECTED_STATIC_PATHS,
  ...BEHAVIOR_SOURCE_PATHS, ...TOOLING_PATHS, 'scripts/tree-swap-browser-quotes.mjs',
  'tests/tree-swap-browser-quotes.test.mjs', 'scripts/release-arcade-cutoff.mjs',
  'scripts/release-preserved-production.mjs', 'scripts/release-stats-market.mjs',
  'scripts/release-sti-purchase.mjs', 'scripts/stats-market-delivery.mjs',
  'scripts/sti-purchase-delivery.mjs', 'package.json', 'package-lock.json', 'netlify.toml'])];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-compact-swap');
const HTML_PATH = '/dapp/index.html';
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
  same(Object.keys(overlays).sort(), Object.keys(DELIVERY_SOURCES).sort(), 'Exact compact swap delivery allowlist');
  for (const p of EXISTING_PATHS) assert(Object.hasOwn(baseline, p), 'Existing compact asset is missing: ' + p);
  for (const p of ADDED_PATHS) assert(!Object.hasOwn(baseline, p), 'New compact asset already exists; review scope: ' + p);
  for (const digest of Object.values(overlays)) assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid overlay digest.');
  const files = { ...baseline, ...overlays };
  assert(Object.keys(baseline).filter(p => files[p] !== baseline[p]).every(p => EXISTING_PATHS.includes(p)),
    'Only the reviewed compact assets may change.');
  assert.equal(baseline[HTML_PATH], ORIGINAL_MAIN_SHA1, 'Main HTML differs from the reviewed live baseline.');
  for (const p of EXISTING_PATHS) assert.notEqual(files[p], baseline[p], 'Required compact asset must change: ' + p);
  return files;
}

export function compareCompleteBackend(actual, expected) {
  compareBackend(actual, expected);
  same([...actual.available_functions].sort((a,b) => a.n.localeCompare(b.n)),
    [...expected.available_functions].sort((a,b) => a.n.localeCompare(b.n)), 'All complete backend records');
}

export function validateReleaseRequest({ mode, endpoint, method = 'GET', body, binary = false, stateId, overlays }) {
  const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
  const uploadPath = safeId(stateId) && Object.keys(overlays).find(p => endpoint === `deploys/${stateId}/files/${p.slice(1)}`);
  const upload = mode === 'candidate' && method === 'PUT' && uploadPath && binary
    && Buffer.isBuffer(body) && sha(body) === overlays[uploadPath];
  const lock = mode === 'publish' && method === 'POST' && safeId(stateId) && endpoint === `deploys/${stateId}/lock`;
  assert(method === 'GET' || create || upload || lock, 'Remote mutation is outside this release phase.');
}

export const BROWSER_CHECKS = ['pageLoaded', 'canonicalLinks', 'normalBuyQuote', 'normalSellQuote',
  'fourRequiredPools', 'aftermathOptional', 'noRouteSelectors', 'compactDefault', 'tradeDetailsToggle',
  'routeComparisonToggle', 'honestComparison', 'gasDisclosure', 'receiptCollapsed',
  'separateWalletApproval', 'canonicalExecutionGate', 'previewScopeUnchanged', 'otherMainSectionsPreserved', 'mobileLayout', 'sharedTheme'];
export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.validated, true, 'Actual candidate browser review is required.');
  assert.equal(review.candidateId, state.id); assert.equal(review.sourceCommit, state.sourceCommit);
  assert.equal(review.origin, originFor(state.id), 'Review must use the immutable candidate.');
  assert.equal(review.mainPath, '/dapp/#swap');
  const checkedAt = Date.parse(review.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt >= Date.parse(state.createdAt)
    && checkedAt <= now + 300000, 'Invalid candidate review time.');
  assert(Array.isArray(review.viewportWidths) && review.viewportWidths.includes(375)
    && review.viewportWidths.some(w => Number.isInteger(w) && w >= 1024), 'Review phone and desktop layouts.');
  for (const key of BROWSER_CHECKS) assert.equal(review.checks?.[key], true, 'Missing actual browser evidence: ' + key);
  assert.equal(review.behaviorEvidence?.testedOn, 'source-bound-isolated-node-mocks', 'Keep mocked behavior separate from actual wallet evidence.');
  assert.equal(review.behaviorEvidence.sourceCommit, state.sourceCommit);
  assert.equal(review.behaviorEvidence.sha256, state.behaviorSHA256);
  assert.equal(review.walletConnected, false); assert.equal(review.signatureRequested, false); assert.equal(review.swapSubmitted, false);
  same(review.errors, [], 'Browser errors');
}
export function validateSourceScope(changedPaths) {
  assert(Array.isArray(changedPaths));
  for (const p of changedPaths) assert(APPROVED_CHANGE_PATHS.includes(p), 'Source change outside compact swap scope: ' + p);
}
function splitSwapSection(source) {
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
export function validateMainSources(originalBytes, updatedBytes) {
  assert(Buffer.isBuffer(originalBytes) && Buffer.isBuffer(updatedBytes));
  assert.equal(sha(originalBytes), ORIGINAL_MAIN_SHA1, 'Wrong preserved main source.');
  const original = splitSwapSection(originalBytes.toString('utf8')), updated = splitSwapSection(updatedBytes.toString('utf8'));
  const normalize = text => text.replace(/(href="swap-main\.css)(?:\?[^"<>]*)?"/g, '$1"')
    .replace(/(src="swap-preview\/app\.js)(?:\?[^"<>]*)?"/g, '$1"');
  assert.equal(normalize(updated.before), normalize(original.before), 'Unrelated HTML before swap changed.');
  assert.equal(normalize(updated.after), normalize(original.after), 'Unrelated HTML after swap changed.');
  for (const token of ['treeSwapPrimaryHost', 'treeSwapWorkspace', 'treeNormalSwap', 'data-tree-swap-mode="live"'])
    assert(updated.section.includes(token), 'Required main swap mount missing: ' + token);
}
export function validateCandidateIdentity(deploy, state, sourceCommit) {
  assert(safeId(state.id) && state.id !== REVIEWED_BASELINE);
  assert.equal(deploy.id, state.id); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.created_at, state.createdAt);
  assert.equal(deploy.title, `TREE compact swap source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)));
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000);
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at));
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
  const fields = ['id', 'site_id', 'state', 'locked', 'created_at', 'published_at',
    'available_functions', 'function_schedules', 'branch', 'context', 'functions_region',
    'functions_region_overrides', 'database_branch_id', 'blobs_region', 'framework',
    'edge_functions_present', 'server', 'database_migrations'];
  return Object.fromEntries(fields.filter(k => Object.hasOwn(d, k)).map(k => [k, d[k]]));
}

export async function main(mode = process.argv[2]) {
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
  validateMainSources(execFileSync('git', ['show', `${PROTECTED_SOURCE_COMMIT}:${MAIN_SOURCE}`], { cwd: ROOT }),
    await fs.readFile(path.join(ROOT, MAIN_SOURCE)));
  for (const p of [...PROTECTED_STATIC_PATHS, 'package.json', 'package-lock.json', 'netlify.toml'])
    assert((await fs.readFile(path.join(ROOT, p))).equals(execFileSync('git', ['show', `${PROTECTED_SOURCE_COMMIT}:${p}`], { cwd: ROOT })), 'Protected source changed: ' + p);
  const candidateTitle = `TREE compact swap source ${sourceCommit}`;
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES)
    .map(async ([p, source]) => [p, await fs.readFile(path.join(ROOT, source))])));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  const behaviorBinding = await behaviorSourceBinding(ROOT, sourceCommit);
  let behavior;
  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect it instead.');
    assert(process.env.TREE_COMPACT_SWAP_BEHAVIOR_FILE, 'Supply the source-bound isolated behavior result.');
    behavior = JSON.parse(await fs.readFile(process.env.TREE_COMPACT_SWAP_BEHAVIOR_FILE, 'utf8'));
    validateBehaviorEvidence(behavior, behaviorBinding, { fresh: true });
    await writeRecord('behavior', behavior);
  } else {
    behavior = await readRecord('behavior'); validateBehaviorEvidence(behavior, behaviorBinding);
  }
  let state;
  async function api(endpoint, method = 'GET', body, binary = false) {
    validateReleaseRequest({ mode, endpoint, method, body, binary, stateId: state?.id, overlays });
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
    for (const [p, digest] of Object.entries(overlays)) {
      const publicPath = p === HTML_PATH ? '/dapp/' : p;
      const response = await fetch(new URL(publicPath, origin), { redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(response.status, 200, 'Compact delivery failed: ' + publicPath);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected content type.');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(sha(p === HTML_PATH ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served compact bytes differ: ' + p);
    }
  }

  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect/verify it instead of creating another.');
    await waitForAllBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true);
    assert.equal(baseline.available_functions.length, 63, 'Review the changed backend inventory.');
    assert.equal(baseline.function_schedules.length, 5);
    const originalFiles = await inventory(expected);
    assert.equal(Object.keys(originalFiles).length, 856, 'Review the changed static inventory.');
    const quote = baseline.available_functions.filter(f => f.n === 'tree-swap-plan');
    assert.equal(quote.length, 1); assert.equal(quote[0].d, CURRENT_QUOTE_DIGEST);
    for (const helper of PROTECTED_STATIC_PATHS) {
      assert.equal(originalFiles['/' + helper], sha(await fs.readFile(path.join(ROOT, helper))),
        'The wallet, transaction builder and routing must remain unchanged: ' + helper);
    }
    const files = assembleFiles(originalFiles, overlays);
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files, behaviorSHA256: fingerprint(behavior),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    validateBehaviorEvidence(behavior, behaviorBinding, { fresh: true });
    const requestStartedAt = new Date().toISOString();
    const d = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(candidateTitle)}`, 'POST', {
      files, functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d])),
      functions_config: functionsConfig(baseline), function_schedules: baseline.function_schedules,
      draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit,
    });
    assert(safeId(d.id) && d.id !== expected, 'Only a new candidate may be used.');
    Object.assign(state, { id: d.id, createdAt: d.created_at, requestStartedAt });
    await writeRecord('state', state);
    assert(Number.isFinite(Date.parse(d.created_at)) && Date.parse(d.created_at) >= Date.parse(requestStartedAt) - 10000, 'Candidate creation time mismatch.');
    for (const key of ['required', 'required_functions', 'required_edge_functions', 'required_server']) assert(Array.isArray(d[key]), 'Missing upload inventory: ' + key);
    for (const key of ['required_functions', 'required_edge_functions', 'required_server']) assert.equal(d[key].length, 0, 'Non-static uploads prohibited: ' + key);
    for (const hash of d.required) {
      const p = Object.keys(changes).find(p => overlays[p] === hash);
      assert(p, 'An existing preserved file was requested for upload.');
      await api(`deploys/${d.id}/files/${p.slice(1)}`, 'PUT', changes[p], true);
    }
  } else state = await readRecord('state');
  assert.equal(state.schemaVersion, 1); assert.equal(state.sourceCommit, sourceCommit);
  assert.equal(state.sourceSHA256, sourceSHA256, 'Candidate source bytes changed.');
  assert.equal(state.behaviorSHA256, fingerprint(behavior), 'Behavior artifact changed.');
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
    await waitForAllBuilds(api, state.id); await assertBaseline();
    assert(!d.published_at, 'Candidate is already published; use audit.');
    await verifyDelivery(originFor(state.id)); await preserveCandidate(); await assertBaseline();
    state.technicalVerifiedAt = new Date().toISOString(); await writeRecord('state', state);
  }
  if (mode === 'publish' || mode === 'audit') {
    assert(state.technicalVerifiedAt, 'Technical verification must finish before publication.');
    assert(process.env.TREE_COMPACT_SWAP_REVIEW_FILE, 'Supply the actual browser validation record.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_COMPACT_SWAP_REVIEW_FILE, 'utf8'));
    validateBrowserReview(review, state); state.browserReviewSHA256 = fingerprint(review);
    if (mode === 'publish') {
      await waitForAllBuilds(api, state.id); await assertBaseline();
      d = await preserveCandidate(); assert(!d.published_at, 'Candidate already published; use read-only audit.');
      await verifyDelivery(originFor(state.id)); await assertBaseline();
      // This is the sole publication operation. Never unlock or restore a prior deploy.
      await api(`deploys/${state.id}/lock`, 'POST');
    }
    const published = await api(`sites/${SITE_ID}`);
    assert.equal(published.published_deploy?.id, state.id); assert.equal(published.published_deploy.locked, true);
    d = await preserveCandidate(); assert.equal(d.locked, true);
    await verifyDelivery('https://tree-token.xyz');
    const finalSite = await api(`sites/${SITE_ID}`);
    assert.equal(finalSite.published_deploy.id, state.id); assert.equal(finalSite.published_deploy.locked, true);
    await preserveCandidate(); state.publishedAt = d.published_at; await writeRecord('state', state);
  }
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(),
    sourceCommit, sourceSHA256, candidateId: state.id, baselineId: expected,
    url: originFor(state.id) + '/dapp/#swap', canonicalUrl: 'https://tree-token.xyz/dapp/#swap',
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).filter(p => state.files[p] === state.baseline.files[p]).length,
    changedExistingPaths: Object.keys(state.baseline.files).filter(p => state.files[p] !== state.baseline.files[p]), addedPaths: ADDED_PATHS,
    functionsPreserved: d.available_functions.length, schedulesPreserved: d.function_schedules.length,
    completeBackendRecordsPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, behaviorSHA256: state.behaviorSHA256, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit',
    liveScopeUnchanged: true, backendRebuilt: false, agentSigned: false, agentSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
