// Attach the reviewed read-only swap preview to the canonical TREE origin.
// Reuse every current production object and upload only the source-verified new
// quote package. Never rebuild existing functions or publish the root snapshot.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  activeDeploys, waitForAllBuilds, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { TREE_SWAP_PREVIEW_PATHS } from './tree-swap-preview-files.mjs';
import { PACKAGE_SOURCE_PATHS, PACKAGE_REVIEWED_COMMIT, readPreparedPackage } from './package-tree-swap-preview-domain.mjs';

export { SITE_ID, ACCOUNT_ID };
export const REVIEWED_BASELINE = '6b133474d6c177ce2accafbc';
export const PREVIEW_DEPLOY = '6b13478598d6e45aa65a98a8';
export const PREVIEW_COMMIT = '6da1087f42173af1fb972270b6b8244bd385faeb';
export const FUNCTION_NAME = 'tree-swap-plan';
export const FUNCTION_DIGEST = '715d0a42280fdc401e36efed32db50f662c29eaada39573a52046c9efc555714';
export const INCOMPLETE_CANDIDATE = '6b137e109181d232d5645595';
export const INCOMPLETE_SOURCE = 'ac1130437e97a069eec7dda332a0ca0752d0e94a';
export const INCOMPLETE_CREATED_AT = '2026-12-05T02:59:28.433Z';
export const API_PATH = '/api/tree-swap-plan';
export const PUBLIC_PATH = '/dapp/swap-preview/';
export const REVIEW_PATH = 'docs/tree-swap-preview-domain-validation.json';
export const DELIVERY_SOURCES = Object.fromEntries(TREE_SWAP_PREVIEW_PATHS.map(p => ['/' + p, p]));
export const SOURCE_PATHS = [...TREE_SWAP_PREVIEW_PATHS,
  ...PACKAGE_SOURCE_PATHS, 'scripts/package-tree-swap-preview-domain.mjs',
  'tests/tree-swap-preview-domain-package.test.mjs',
  'scripts/tree-swap-preview-files.mjs', 'scripts/release-tree-swap-preview-domain.mjs',
  'scripts/tree-swap-preview-domain-control.mjs', 'tests/tree-swap-preview-domain-control.test.mjs',
  'tests/tree-swap-preview-domain-release.test.mjs', '.github/workflows/tree-swap-preview-domain.yml',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs'];

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-swap-preview-domain');
const HTML_PATH = '/dapp/swap-preview/index.html';
const ADDED_PATHS = Object.keys(DELIVERY_SOURCES);
const DEPENDENCIES = ['/scripts/wallet.js', '/assets/tree-command-logo-v2-512.png',
  '/assets/sui-token.svg', '/assets/tree-token.png'];
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const sha = (bytes, algorithm = 'sha1') => crypto.createHash(algorithm).update(bytes).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
const sorted = (rows, key) => [...rows].sort((a, b) => a[key].localeCompare(b[key]));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const originFor = id => { assert(safeId(id), 'Invalid candidate ID.'); return `https://${id}--tree-token.netlify.app`; };
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export function validateInventory(files) {
  assert(files && typeof files === 'object' && !Array.isArray(files), 'Missing static inventory.');
  const entries = Object.entries(files);
  assert(entries.length > 0, 'Empty static inventory.');
  for (const [p, digest] of entries) {
    assert(p.startsWith('/') && !p.includes('\\') && !p.split('/').some(s => s === '.' || s === '..'), 'Invalid static path.');
    assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid static digest.');
  }
  assert.equal(new Set(entries.map(([p]) => p.toLowerCase())).size, entries.length, 'Case-colliding static inventory.');
}

export function assembleFiles(baseline, overlays) {
  validateInventory(baseline); validateInventory(overlays);
  assert(baseline['/index.html'] && baseline['/dapp/index.html'], 'Current website entries are missing.');
  for (const p of DEPENDENCIES) assert(baseline[p], 'Existing preview dependency is missing: ' + p);
  same(Object.keys(overlays).sort(), [...ADDED_PATHS].sort(), 'Exact additive preview allowlist');
  const existing = new Set(Object.keys(baseline).map(p => p.toLowerCase()));
  for (const p of ADDED_PATHS) assert(!existing.has(p.toLowerCase()), 'Preview asset already exists; review a new scope: ' + p);
  const files = { ...baseline, ...overlays };
  same(Object.keys(baseline).filter(p => files[p] !== baseline[p]), [], 'Every original static file');
  assert.equal(Object.keys(files).length, Object.keys(baseline).length + ADDED_PATHS.length);
  return files;
}

export function validatePreviewFunction(preview) {
  assert.equal(preview.id, PREVIEW_DEPLOY); assert.equal(preview.site_id, SITE_ID);
  assert.equal(preview.state, 'ready'); assert.equal(preview.commit_ref, PREVIEW_COMMIT);
  assert.equal(preview.context, 'deploy-preview'); assert.equal(preview.branch, 'feature/tree-split-routing-preview');
  assert.equal(preview.functions_region, 'cmh');
  assert(Array.isArray(preview.available_functions), 'Missing reviewed preview packages.');
  const matching = preview.available_functions.filter(f => f.n === FUNCTION_NAME);
  assert.equal(matching.length, 1, 'The reviewed quote package is missing or duplicated.');
  const fn = matching[0];
  assert.equal(fn.d, FUNCTION_DIGEST, 'Reviewed quote package digest changed.');
  assert.equal(fn.r, 'nodejs24.x'); assert.equal(fn.im, 'stream');
  assert.equal(fn.rg, 'us-east-2'); assert.equal(fn.m, 1024); assert.equal(fn.s, 2078083);
  same(fn.bd, { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 }, 'Reviewed quote bootstrap');
  same(fn.ro, [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }], 'Exact new quote route');
  assert.equal(fn.p, 10);
  for (const key of ['id', 'oid', 'a', 'c', 'd', 'r', 'rg', 'm', 's', 'im', 'bd']) assert(fn[key] != null, 'Incomplete reviewed quote record: ' + key);
  assert(!(preview.functions_region_overrides || []).some(r => r.name === FUNCTION_NAME), 'Unexpected preview quote region override.');
  assert(!(preview.function_schedules || []).some(r => r.name === FUNCTION_NAME), 'A quote package must not be scheduled.');
  return structuredClone(fn);
}

export function validateNoRouteConflict(baseline) {
  assert(!baseline.available_functions.some(f => f.n === FUNCTION_NAME), 'The preview quote function already exists; review a new release.');
  for (const fn of baseline.available_functions) for (const route of fn.ro || []) {
    const pattern = route.p || route.l || '';
    const literalConflict = route.l === API_PATH || pattern === API_PATH;
    const wildcardConflict = pattern.endsWith('*') && API_PATH.startsWith(pattern.slice(0, -1));
    const expressionConflict = route.e && new RegExp(route.e).test(API_PATH);
    assert(!literalConflict && !wildcardConflict && !expressionConflict, 'Existing function route overlaps the new quote route: ' + fn.n);
  }
}

export function comparePreservedBackend(actual, baseline, referenceFunction, pack, pinnedNewRecord) {
  validateBackend(actual); validateBackend(baseline); validateNoRouteConflict(baseline);
  assert.equal(actual.available_functions.length, baseline.available_functions.length + 1, 'Exactly one quote function may be added.');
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
  same(sorted(preserved, 'n'), sorted(baseline.available_functions, 'n'), 'Every existing complete function record');
  compareBackend({ ...actual, available_functions: preserved }, baseline);
  same(sorted(actual.function_schedules, 'name'), sorted(baseline.function_schedules, 'name'), 'Every existing schedule');
  return structuredClone(addedRecord);
}

export function validateUploadRequirements(deploy, overlays, pack) {
  for (const key of ['required', 'required_functions', 'required_edge_functions', 'required_server']) {
    assert(Array.isArray(deploy[key]), 'Missing upload inventory: ' + key);
    assert.equal(new Set(deploy[key]).size, deploy[key].length, 'Duplicate upload requirement.');
  }
  for (const key of ['required_edge_functions', 'required_server'])
    assert.equal(deploy[key].length, 0, 'Uploads forbidden: ' + key);
  assert(pack && /^[a-f0-9]{64}$/.test(pack.sha256), 'Prepared quote archive is required.');
  assert(deploy.required_functions.length <= 1 && deploy.required_functions.every(hash => hash === pack.sha256),
    'Only the prepared new quote function may require upload.');
  const allowed = new Set(Object.values(overlays));
  assert(deploy.required.every(hash => allowed.has(hash)), 'An unchanged or unapproved static file was requested for upload.');
}

export function validateIncompleteCandidate(deploy, { terminal = false } = {}) {
  assert.equal(deploy.id, INCOMPLETE_CANDIDATE); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.title, `TREE canonical swap preview source ${INCOMPLETE_SOURCE}`);
  assert.equal(deploy.created_at, INCOMPLETE_CREATED_AT);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, INCOMPLETE_SOURCE);
  assert.equal(deploy.context, 'production'); assert.equal(deploy.branch, 'main');
  assert.equal(deploy.build_id, null); assert.equal(deploy.published_at, null); assert.notEqual(deploy.locked, true);
  if (terminal) assert(['canceled', 'error', 'rejected'].includes(deploy.state), 'The known incomplete candidate is not terminal.');
  else {
    assert.equal(deploy.state, 'uploading', 'Only the observed incomplete upload may be canceled.');
    same(deploy.required_functions, [FUNCTION_DIGEST], 'Known incomplete quote upload');
    for (const key of ['required', 'required_edge_functions', 'required_server']) same(deploy[key], [], 'Known incomplete ' + key);
    assert.equal(deploy.available_functions?.length, 0, 'Incomplete deployment unexpectedly acquired running packages.');
  }
}

export function validateCandidateIdentity(deploy, state, sourceCommit) {
  assert(safeId(state.id) && state.id !== REVIEWED_BASELINE && state.id !== PREVIEW_DEPLOY, 'Only the new preserved candidate may be published.');
  assert.equal(deploy.id, state.id); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.created_at, state.createdAt);
  assert.equal(deploy.title, `TREE canonical swap preview source ${sourceCommit}`);
  if (deploy.commit_ref != null) assert.equal(deploy.commit_ref, sourceCommit);
  assert(Number.isFinite(Date.parse(state.requestStartedAt)) && Number.isFinite(Date.parse(state.createdAt)), 'Invalid candidate creation evidence.');
  assert(Date.parse(state.createdAt) >= Date.parse(state.requestStartedAt) - 10000, 'Refusing a candidate older than this request.');
  assert(Date.parse(state.createdAt) > Date.parse(state.baseline.deploy.created_at), 'The candidate predates the production baseline.');
}

export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.schemaVersion, 1); assert.equal(review.validated, true, 'Actual candidate browser review is required.');
  assert.equal(review.candidateId, state.id); assert.equal(review.sourceCommit, state.sourceCommit);
  assert.equal(review.origin, originFor(state.id), 'Browser review must use the immutable candidate.');
  const checkedAt = Date.parse(review.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt >= Date.parse(state.createdAt) && checkedAt <= now + 300000, 'Invalid browser review time.');
  for (const key of ['pageLoaded', 'canonicalLinks', 'buyQuote', 'sellQuote', 'fivePercentPolicy', 'tenPercentPolicy', 'noSwapSubmission'])
    assert.equal(review.checks?.[key], true, 'Missing actual candidate browser check: ' + key);
  assert.equal(review.walletConnected, false); assert.equal(review.signatureRequested, false); assert.equal(review.swapSubmitted, false);
  assert(Array.isArray(review.errors) && review.errors.length === 0, 'Candidate browser review contains application errors.');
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
  assert.equal(PACKAGE_REVIEWED_COMMIT, PREVIEW_COMMIT);
  const sourceSHA256 = await sourceFingerprint();
  const prepared = await readPreparedPackage(sourceCommit);
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES).map(async ([p, source]) => {
    const file = path.join(ROOT, source), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular committed preview sources are required.');
    return [p, await fs.readFile(file)];
  })));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  let state;

  async function api(endpoint, method = 'GET', body, binary = false) {
    const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
    const upload = mode === 'candidate' && method === 'PUT' && state && ADDED_PATHS.some(p => endpoint === `deploys/${state.id}/files/${p.slice(1)}`);
    const functionUpload = mode === 'candidate' && method === 'PUT' && state &&
      endpoint === `deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream` &&
      binary === true && Buffer.isBuffer(body) && sha(body, 'sha256') === prepared.manifest.sha256;
    const cancelIncomplete = mode === 'candidate' && method === 'POST' && endpoint === `deploys/${INCOMPLETE_CANDIDATE}/cancel`;
    const lock = mode === 'publish' && method === 'POST' && state && endpoint === `deploys/${state.id}/lock`;
    assert(method === 'GET' || create || upload || functionUpload || cancelIncomplete || lock, 'Remote mutation is outside this release phase.');
    assert(/^(sites|deploys|accounts)\//.test(endpoint) && !endpoint.includes('..'), 'Invalid API endpoint.');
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
    return response.json();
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
  async function reviewedPackage() {
    const preview = await api(`sites/${SITE_ID}/deploys/${PREVIEW_DEPLOY}`);
    const fn = validatePreviewFunction(preview);
    const previewFiles = await inventory(PREVIEW_DEPLOY);
    for (const [p, digest] of Object.entries(overlays)) assert.equal(previewFiles[p], digest, 'Preview source differs from the reviewed deployed bytes: ' + p);
    return fn;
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
  async function cancelKnownIncomplete() {
    const before = await api(`sites/${SITE_ID}`);
    assert.equal(before.published_deploy?.id, expected); assert.equal(before.published_deploy.locked, true);
    const current = await api(`sites/${SITE_ID}/deploys/${INCOMPLETE_CANDIDATE}`);
    if (['canceled', 'error', 'rejected'].includes(current.state)) {
      validateIncompleteCandidate(current, { terminal: true });
      return { id: INCOMPLETE_CANDIDATE, previousState: current.state, finalState: current.state, canceledThisRun: false };
    }
    validateIncompleteCandidate(current);
    // Official cancelSiteDeploy: POST /deploys/{deploy_id}/cancel. The identity
    // and incomplete upload above are exact; no other deployment is eligible.
    await api(`deploys/${INCOMPLETE_CANDIDATE}/cancel`, 'POST');
    let completed;
    for (let attempt = 0; attempt < 15; attempt++) {
      completed = await api(`sites/${SITE_ID}/deploys/${INCOMPLETE_CANDIDATE}`);
      if (['canceled', 'error', 'rejected'].includes(completed.state)) break;
      validateIncompleteCandidate(completed); await pause(1000);
    }
    validateIncompleteCandidate(completed, { terminal: true });
    const after = await api(`sites/${SITE_ID}`);
    assert.equal(after.published_deploy?.id, expected); assert.equal(after.published_deploy.locked, true);
    return { id: INCOMPLETE_CANDIDATE, previousState: current.state, finalState: completed.state, canceledThisRun: true };
  }
  async function getPublic(origin, pathname) {
    assert(origin === 'https://tree-token.xyz' || origin === originFor(state.id), 'Unapproved public check origin.');
    return fetch(new URL(pathname, origin), { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'Cache-Control': 'no-cache' } });
  }
  async function verifyDelivery(origin) {
    for (const [p, digest] of Object.entries(overlays)) {
      const pathname = p === HTML_PATH ? PUBLIC_PATH : p;
      const response = await getPublic(origin, pathname);
      assert.equal(response.status, 200, 'Preview delivery failed: ' + pathname);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected preview content type.');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(sha(p === HTML_PATH ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served preview bytes differ: ' + p);
    }
    const wallet = await getPublic(origin, '/scripts/wallet.js');
    assert.equal(wallet.status, 200); assert.equal(sha(Buffer.from(await wallet.arrayBuffer())), state.baseline.files['/scripts/wallet.js'], 'The existing wallet bytes changed.');
    const invalid = await getPublic(origin, API_PATH + '?tokenIn=invalid&tokenOut=invalid&amountIn=1');
    assert.equal(invalid.status, 400, 'Invalid quote requests must fail closed.');
    const invalidBody = await invalid.json(); assert.equal(invalidBody.status, 'error');
    const samples = [];
    for (const request of [{ tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000' }, { tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000' }]) {
      const params = new URLSearchParams({ ...request, slippageBps: '100' });
      const response = await getPublic(origin, API_PATH + '?' + params);
      assert.equal(response.status, 200, 'A read-only live quote request failed.');
      assert(/application\/json/i.test(response.headers.get('content-type') || ''), 'Quote route did not return JSON.');
      const quote = await response.json();
      assert.equal(quote.schemaVersion, 1); assert.equal(quote.status, 'ok');
      for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Live quote request mismatch: ' + key);
      assert(quote.baseline && BigInt(quote.baseline.amountOut) > 0n, 'Live baseline quote unavailable.');
      same(quote.policies.map(p => p.minVisibleBps).sort((a, b) => a - b), [500, 1000], 'Both preview participation policies');
      assert(quote.policies.every(p => p.plan && BigInt(p.plan.amountOut) > 0n), 'A preview participation policy is temporarily unavailable; refresh before publishing.');
      assert(Date.parse(quote.expiresAt) > Date.now(), 'Live quote expired during verification.');
      assert.equal(quote.costPolicy?.previewOnly, true);
      samples.push({ ...request, generatedAt: quote.generatedAt, expiresAt: quote.expiresAt, baselineAmountOut: quote.baseline.amountOut,
        policies: quote.policies.map(p => ({ minVisibleBps: p.minVisibleBps, amountOut: p.plan.amountOut })) });
    }
    return { checkedAt: new Date().toISOString(), origin, assetsMatched: true, invalidQuoteRejected: true, samples,
      methodsUsed: ['GET'], walletConnected: false, swapSubmitted: false };
  }

  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect or verify it rather than creating another.');
    const incompleteCandidateCleanup = await cancelKnownIncomplete();
    await waitForAllBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true); validateNoRouteConflict(baseline);
    const originalFiles = await inventory(expected);
    const files = assembleFiles(originalFiles, overlays), referenceFunction = await reviewedPackage();
    // The preview uses the already-reviewed wallet interface; never replace it.
    assert.equal(originalFiles['/scripts/wallet.js'], sha(await fs.readFile(path.join(ROOT, 'scripts/wallet.js'))), 'Current wallet source differs; review compatibility first.');
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files, referenceFunction, newFunctionRecord: null,
      sourceFunction: { deployId: PREVIEW_DEPLOY, sourceCommit: PREVIEW_COMMIT, sha256: FUNCTION_DIGEST },
      preparedPackage: prepared.manifest, preparedPackageSHA256: fingerprint(prepared.manifest), incompleteCandidateCleanup,
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    const requestStartedAt = new Date().toISOString();
    const combined = { ...baseline, available_functions: [...baseline.available_functions,
      { ...referenceFunction, d: prepared.manifest.sha256, s: prepared.manifest.bytes }] };
    const title = `TREE canonical swap preview source ${sourceCommit}`;
    const d = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(title)}`, 'POST', {
      files, functions: Object.fromEntries(combined.available_functions.map(f => [f.n, f.d])), functions_config: functionsConfig(combined),
      function_schedules: baseline.function_schedules, draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit,
    });
    Object.assign(state, { id: d.id, createdAt: d.created_at, requestStartedAt });
    await writeRecord('state', state);
    validateCandidateIdentity(d, state, sourceCommit); validateUploadRequirements(d, overlays, prepared.manifest);
    for (const hash of d.required) {
      const p = Object.keys(changes).find(p => overlays[p] === hash);
      assert(p, 'Unexpected static upload.'); await api(`deploys/${d.id}/files/${p.slice(1)}`, 'PUT', changes[p], true);
    }
    if (d.required_functions.length) await api(`deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream`, 'PUT', prepared.bytes, true);
  } else state = await readRecord('state');

  assert.equal(state.schemaVersion, 1); assert.equal(state.sourceCommit, sourceCommit); assert.equal(state.sourceSHA256, sourceSHA256, 'Release source bytes changed.');
  assert.equal(state.baseline.deploy.id, expected); same(state.overlays, overlays, 'Reviewed preview overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete additive release plan');
  same(state.sourceFunction, { deployId: PREVIEW_DEPLOY, sourceCommit: PREVIEW_COMMIT, sha256: FUNCTION_DIGEST }, 'Pinned reviewed quote source');
  same(state.referenceFunction, await reviewedPackage(), 'Reviewed preview quote package');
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
    assert(process.env.TREE_SWAP_VALIDATION_FILE, 'Supply the actual candidate browser review.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_SWAP_VALIDATION_FILE, 'utf8'));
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
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(), sourceCommit, sourceSHA256,
    candidateId: state.id, baselineId: expected, url: originFor(state.id) + PUBLIC_PATH, canonicalUrl: 'https://tree-token.xyz' + PUBLIC_PATH,
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).length,
    changedExistingPaths: [], addedPaths: ADDED_PATHS, functionsPreserved: state.baseline.deploy.available_functions.length,
    functionsTotal: d.available_functions.length, addedFunctions: [FUNCTION_NAME], sourceFunction: state.sourceFunction,
    preparedPackageSHA256: state.preparedPackageSHA256, preparedFunction: { sha256: prepared.manifest.sha256,
      bytes: prepared.manifest.bytes, sourceCommit, reviewedSourceCommit: PREVIEW_COMMIT },
    newFunctionRecord: state.newFunctionRecord, incompleteCandidateCleanup: state.incompleteCandidateCleanup,
    schedulesPreserved: d.function_schedules.length, completeBackendRecordsPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    technicalReview: state.technicalReview || null, canonicalReview: state.canonicalReview || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit', walletConnected: false, swapSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.',
      'This deployment adds a read-only preview and does not enable or submit split swaps.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
