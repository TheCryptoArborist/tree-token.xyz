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

export const REVIEWED_BASELINE = '6b15ace8c71fbf34a9a4fff9';
export const DELIVERY_SOURCES = {
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/swap-preview/index.html': 'dapp/swap-preview/index.html',
  '/dapp/swap-preview/styles.css': 'dapp/swap-preview/styles.css',
  '/dapp/tree-swap-test.js': 'dapp/tree-swap-test.js',
  '/dapp/tree-swap-receipt.js': 'dapp/tree-swap-receipt.js',
};
export const REVIEW_PATH = 'docs/tree-receipt-preview-browser-review.json';
export const ADDED_PATHS = ['/dapp/tree-swap-receipt.js'];
export const EXISTING_PATHS = Object.keys(DELIVERY_SOURCES).filter(p => !ADDED_PATHS.includes(p));
export const SOURCE_PATHS = [...Object.values(DELIVERY_SOURCES),
  'scripts/wallet.js', 'dapp/tree-split-transaction.js', 'dapp/tree-gas-routing.js',
  'tests/tree-swap-test.test.mjs', 'tests/tree-swap-receipt.test.mjs', 'tests/tree-swap-preview-ui.test.mjs',
  'tests/tree-receipt-preview-release.test.mjs', 'tests/tree-receipt-preview-control.test.mjs',
  'scripts/build-feature-preview.mjs', 'scripts/validate-tree-receipt-preview.mjs',
  'tests/sti-preview-build.test.mjs', 'docs/tree-buy-wallet-test-validation-ci-20261206.json',
  'scripts/release-tree-receipt-preview.mjs', 'scripts/tree-receipt-preview-control.mjs',
  '.github/workflows/tree-receipt-preview.yml', 'scripts/release-arcade-cutoff.mjs',
  'scripts/release-preserved-production.mjs', 'scripts/release-stats-market.mjs',
  'scripts/release-sti-purchase.mjs', 'scripts/stats-market-delivery.mjs',
  'scripts/sti-purchase-delivery.mjs', 'package.json', 'package-lock.json', 'netlify.toml'];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-receipt-preview');
const HTML_PATH = '/dapp/swap-preview/index.html';
export const HISTORICAL_BUY_DIGEST = 'MGXtSd6gQhXCSGGjnuSk8EYpQBzGrzmd7nNo17cMWfM';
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
  same(Object.keys(overlays).sort(), Object.keys(DELIVERY_SOURCES).sort(), 'Exact receipt delivery allowlist');
  for (const p of EXISTING_PATHS) assert(Object.hasOwn(baseline, p), 'Existing receipt asset is missing: ' + p);
  for (const p of ADDED_PATHS) assert(!Object.hasOwn(baseline, p), 'New receipt asset already exists; review scope: ' + p);
  for (const digest of Object.values(overlays)) assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid overlay digest.');
  const files = { ...baseline, ...overlays };
  assert(Object.keys(baseline).filter(p => files[p] !== baseline[p]).every(p => EXISTING_PATHS.includes(p)),
    'Only the reviewed receipt assets may change.');
  assert.notEqual(files['/dapp/tree-swap-test.js'], baseline['/dapp/tree-swap-test.js'], 'Receipt controller must change.');
  assert.notEqual(files['/dapp/swap-preview/app.js'], baseline['/dapp/swap-preview/app.js'], 'Receipt UI must change.');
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

export function validateAcceptanceEvidence(evidence, binding, { now = Date.now(), fresh = false } = {}) {
  assert(evidence && typeof evidence === 'object' && !Array.isArray(evidence), 'Receipt acceptance evidence is required.');
  assert.equal(evidence.success, true, 'Receipt acceptance failed.');
  assert.equal(evidence.agentSigned, false, 'Acceptance may not sign a transaction.');
  assert.equal(evidence.agentSubmitted, false, 'Acceptance may not submit a transaction.');
  for (const key of ['sourceCommit', 'controllerSHA256', 'verifierSHA256', 'validatorSHA256'])
    assert.equal(evidence[key], binding[key], 'Acceptance source binding differs: ' + key);
  assert(safeCommit(evidence.sourceCommit));
  for (const key of ['controllerSHA256', 'verifierSHA256', 'validatorSHA256']) assert(/^[a-f0-9]{64}$/.test(evidence[key]));
  const collected = Date.parse(evidence.collectedAt);
  assert(Number.isFinite(collected) && collected <= now + 300000, 'Invalid acceptance timestamp.');
  if (fresh) assert(now - collected <= 30 * 60 * 1000, 'Collect fresh receipt and unsigned simulation evidence before preparation.');
  assert.equal(evidence.finalizedBuy?.digest, HISTORICAL_BUY_DIGEST, 'Replay only the already finalized user buy.');
  assert.equal(evidence.finalizedBuy?.success, true);
  assert.equal(evidence.finalizedBuy?.poolCount, 4, 'The real buy must verify all four required pools.');
  for (const key of ['success', 'priorPoolVerificationMissing', 'remainsConfirmed', 'sameDigest', 'sameTransactionBytes', 'samePlan'])
    assert.equal(evidence.confirmedCacheUpgrade?.[key], true, 'Confirmed cache upgrade failed: ' + key);
  assert.equal(evidence.confirmedCacheUpgrade.walletConnected, false);
  assert.equal(evidence.confirmedCacheUpgrade.poolCount, 4);
  same(evidence.forbiddenCalls, { sign: 0, execute: 0, locks: 0 }, 'Forbidden acceptance calls');
  assert.equal(evidence.unsignedSell?.success, true);
  assert.equal(evidence.unsignedSell?.checksEnabled, true, 'Unsigned sell must retain balance and execution checks.');
  assert.equal(evidence.unsignedSell?.poolCount, 4, 'Unsigned sell must exercise all four required pools.');
}

export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.validated, true, 'Actual candidate browser review is required.');
  assert.equal(review.candidateId, state.id); assert.equal(review.sourceCommit, state.sourceCommit);
  assert.equal(review.origin, originFor(state.id), 'Review must use the immutable candidate.');
  const checkedAt = Date.parse(review.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt >= Date.parse(state.createdAt)
    && checkedAt <= now + 300000, 'Invalid candidate review time.');
  assert(Array.isArray(review.viewportWidths) && review.viewportWidths.includes(375)
    && review.viewportWidths.some(w => Number.isInteger(w) && w >= 1024), 'Review a 375px phone layout and a desktop layout.');
  for (const key of ['fourPoolReceipt', 'legacyReceiptRefresh', 'directionCorrectAmounts',
    'honestIndexingLinks', 'noWalletAction', 'mobileLayout', 'unchangedLiveScope'])
    assert.equal(review.checks?.[key], true, 'Missing browser evidence: ' + key);
  // Receipt rendering may be exercised locally against the exact candidate code.
  // The immutable candidate itself still requires layout and delivery review.
  assert(['candidate', 'same-source-local'].includes(review.receiptEvidence?.testedOn), 'Record where receipt rendering was exercised.');
  assert.equal(review.receiptEvidence.sourceCommit, state.sourceCommit, 'Receipt review source differs.');
  assert.equal(review.receiptEvidence.passed, true, 'Receipt rendering review must pass.');
  assert.equal(review.candidateDeliveryMatchesReviewedSource, true, 'Candidate delivery must match the reviewed source.');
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
  const sourceSHA256 = await sourceFingerprint();
  const candidateTitle = `TREE receipt verification source ${sourceCommit}`;
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES)
    .map(async ([p, source]) => [p, await fs.readFile(path.join(ROOT, source))])));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  const acceptanceBinding = { sourceCommit,
    controllerSHA256: sha(changes['/dapp/tree-swap-test.js'], 'sha256'),
    verifierSHA256: sha(changes['/dapp/tree-swap-receipt.js'], 'sha256'),
    validatorSHA256: sha(await fs.readFile(path.join(ROOT, 'scripts/validate-tree-receipt-preview.mjs')), 'sha256') };
  let acceptance;
  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect/verify it instead of creating another.');
    assert(process.env.TREE_RECEIPT_EVIDENCE_FILE, 'Supply fresh historical-buy and unsigned-sell acceptance evidence.');
    acceptance = JSON.parse(await fs.readFile(process.env.TREE_RECEIPT_EVIDENCE_FILE, 'utf8'));
    validateAcceptanceEvidence(acceptance, acceptanceBinding, { fresh: true });
    await writeRecord('acceptance', acceptance);
  } else {
    acceptance = await readRecord('acceptance');
    validateAcceptanceEvidence(acceptance, acceptanceBinding);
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
    assert.equal(d.state, 'ready'); assert.equal(d.created_at, state.createdAt);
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
      const publicPath = p === HTML_PATH ? '/dapp/swap-preview/' : p;
      const response = await fetch(new URL(publicPath, origin), { redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(response.status, 200, 'Receipt delivery failed: ' + publicPath);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected content type.');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(sha(p === HTML_PATH ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served receipt bytes differ: ' + p);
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
    assert.equal(Object.keys(originalFiles).length, 854, 'Review the changed static inventory.');
    for (const helper of ['scripts/wallet.js', 'dapp/tree-split-transaction.js', 'dapp/tree-gas-routing.js']) {
      assert.equal(originalFiles['/' + helper], sha(await fs.readFile(path.join(ROOT, helper))),
        'The wallet, transaction builder and routing must remain unchanged: ' + helper);
    }
    const files = assembleFiles(originalFiles, overlays);
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files, acceptanceSHA256: fingerprint(acceptance),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    validateAcceptanceEvidence(acceptance, acceptanceBinding, { fresh: true });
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
  assert.equal(state.acceptanceSHA256, fingerprint(acceptance), 'Acceptance artifact changed.');
  assert.equal(state.baseline.deploy.id, expected); assert(safeId(state.id) && state.id !== expected);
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
    assert(process.env.TREE_RECEIPT_REVIEW_FILE, 'Supply the actual browser validation record.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_RECEIPT_REVIEW_FILE, 'utf8'));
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
    url: originFor(state.id) + '/dapp/swap-preview/', canonicalUrl: 'https://tree-token.xyz/dapp/swap-preview/',
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).filter(p => state.files[p] === state.baseline.files[p]).length,
    changedExistingPaths: Object.keys(state.baseline.files).filter(p => state.files[p] !== state.baseline.files[p]), addedPaths: ADDED_PATHS,
    functionsPreserved: d.available_functions.length, schedulesPreserved: d.function_schedules.length,
    completeBackendRecordsPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, acceptanceSHA256: state.acceptanceSHA256, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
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
