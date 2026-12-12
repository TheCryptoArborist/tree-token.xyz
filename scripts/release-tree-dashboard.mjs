// Static-only preservation release. Never rebuild functions or publish the root snapshot.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  activeDeploys, waitForAllBuilds, storedPlayHTML } from './release-arcade-cutoff.mjs';

import { AUDITED_STALE_DEPLOYS } from './release-stats-market.mjs';
// Read-only audit on December 11: abandoned API uploads, never built or published.
// The shared guard still requires exact timestamps/state, no build, and no lock.
for (const [id, record] of [["6b1ad53e7d9c320afa06d7f9",["uploading","2026-12-10T16:37:18.871Z","2026-12-10T16:37:19.574Z","production",null]],["6b1ac5255079bd801e886fe3",["uploading","2026-12-10T15:28:37.720Z","2026-12-10T15:28:38.481Z","production",null]],["6b19b0e30db2be111be7455d",["uploading","2026-12-09T19:49:55.879Z","2026-12-09T19:49:56.612Z","deploy-preview",null]],["6b19b0b90cf6d6155fa24300",["uploading","2026-12-09T19:49:13.496Z","2026-12-09T19:49:14.195Z","deploy-preview",null]],["6b16d25efc1db86a008112b3",["uploading","2026-12-07T15:35:58.342Z","2026-12-07T15:35:59.046Z","deploy-preview",null]]]) AUDITED_STALE_DEPLOYS.set(id, record);

export const REVIEWED_BASELINE = '6b1d5d400234c2bcb1306565';
export const DELIVERY_SOURCES = {
  "/community/index.html": "production/tree-community-static/community/index.html",
  "/community/brand.css": "production/tree-community-static/community/brand.css",
  "/community/hub.js": "production/tree-community-static/community/hub.js",
  "/scripts/arcade-signin-entry.mjs": "production/tree-community-static/scripts/arcade-signin-entry.mjs",
  "/scripts/homepage-refresh.js": "production/tree-community-static/scripts/homepage-refresh.js",
  "/dapp/index.html": "production/tree-community-static/dapp/index.html",
  "/scripts/arcade-daily-growth-play-share.js": "production/arcade-organization-static/runtime/scripts/arcade-daily-growth-play-share.js",
  "/scripts/arcade-end-share-prompt.js": "production/tree-community-static/scripts/arcade-end-share-prompt.js",
  "/scripts/breaker-player.js": "production/tree-community-static/scripts/breaker-player.js"
};
export const SOURCE_PATHS = [...Object.values(DELIVERY_SOURCES), 'scripts/release-tree-dashboard.mjs',
  'scripts/check-tree-dashboard.mjs', '.github/workflows/tree-dashboard.yml',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs'];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-dashboard');
const originalSHA = {
  "/community/index.html": "361fa6bc06695ff16558afc48ef395a9d6bf7ff1",
  "/community/brand.css": "f5adbe65054129c4808b218e57dfe65a18a52b13",
  "/community/hub.js": "788b92655c20b8b6d1d8144a9a54eb8c224f3e5b",
  "/scripts/arcade-signin-entry.mjs": "a488b5683e0607e9291fd8703cca0ee202ee473a",
  "/scripts/homepage-refresh.js": "f9e3ec1d2b325456d2156c12ab608cf66940a4e9",
  "/dapp/index.html": "de59cc7a6d77be06cf01b6ae57cbe1911fdf61ee",
  "/scripts/arcade-daily-growth-play-share.js": "f46f76ebb1a7b1bacfabe84137a12be3fd9e58d1",
  "/scripts/arcade-end-share-prompt.js": "bd8f5095e92c24710efba94580392f6c7186635e"
};
const CHANGED_PATHS = Object.keys(originalSHA);
const ADDED_PATHS = ['/scripts/breaker-player.js'];
const sha = (bytes, algorithm = 'sha1') => crypto.createHash(algorithm).update(bytes).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
// Hash comparisons never include protected environment records in assertion output.
const same = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const originFor = id => { assert(safeId(id)); return `https://${id}--tree-token.netlify.app`; };
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

export function assembleFiles(baseline, overlays) {
  for (const p of CHANGED_PATHS) assert(/^[a-f0-9]{40}$/.test(baseline[p] || ''), 'Existing navigation source is missing: ' + p);
  same(Object.keys(overlays).sort(), Object.keys(DELIVERY_SOURCES).sort(), 'Exact Community delivery allowlist');
  for (const p of ADDED_PATHS) assert(!Object.hasOwn(baseline, p), 'New Community asset already exists; review scope: ' + p);
  for (const digest of Object.values(overlays)) assert(/^[a-f0-9]{40}$/.test(digest), 'Invalid overlay digest.');
  const files = { ...baseline, ...overlays };
  same(Object.keys(baseline).filter(p => files[p] !== baseline[p]).sort(), CHANGED_PATHS.slice().sort(), 'Only Community, Arcade and home entry points may change');
  return files;
}

export function validateBrowserReview(review, state, now = Date.now()) {
  assert.equal(review.validated, true, 'Actual candidate browser review is required.');
  assert.equal(review.candidateId, state.id); assert.equal(review.sourceCommit, state.sourceCommit);
  assert.equal(review.origin, originFor(state.id), 'Review must use the immutable candidate.');
  const checkedAt = Date.parse(review.checkedAt);
  assert(Number.isFinite(checkedAt) && checkedAt >= Date.parse(state.createdAt)
    && checkedAt <= now + 300000, 'Invalid candidate review time.');
  assert(Array.isArray(review.viewportWidths)
    && review.viewportWidths.some(w => Number.isInteger(w) && w >= 320 && w <= 430)
    && review.viewportWidths.some(w => Number.isInteger(w) && w >= 1024), 'Review phone and desktop layouts.');
  for (const key of ['homepageLink', 'commandLink', 'directory','arcade','branding','membership','memberCard','founders','spotlight','player','standings','walletHelp','trophies','activity','challenges','walletMatch','dashboard','avatars', 'mobileLayout', 'destination', 'newBadge', 'reducedMotion'])
    assert.equal(review.checks?.[key], true, 'Missing browser evidence: ' + key);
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
  assert(['candidate', 'verify', 'publish', 'audit', 'inspect'].includes(mode), 'Use candidate, verify, publish, or read-only audit.');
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
  const candidateTitle = `TREE dashboard source ${sourceCommit}`;
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES)
    .map(async ([p, source]) => [p, await fs.readFile(path.join(ROOT, source))])));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  let state;
  async function api(endpoint, method = 'GET', body, binary = false) {
    const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
    const upload = mode === 'candidate' && method === 'PUT' && state && endpoint.startsWith(`deploys/${state.id}/files/`);
    const lock = mode === 'publish' && method === 'POST' && state && endpoint === `deploys/${state.id}/lock`;
    assert(method === 'GET' || create || upload || lock, 'Remote mutation is outside this release phase.');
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
    const base = `accounts/${ACCOUNT_ID}/env`, query = `?site_id=${SITE_ID}`;
    const [siteEnv, siteFunctions, shared, sharedFunctions, snippets] = await Promise.all([
      api(base + query), api(base + query + '&scope=functions'), api(base),
      api(base + '?scope=functions'), api(`sites/${SITE_ID}/snippets`),
    ]);
    assert(Array.isArray(snippets), 'Snippet configuration unavailable.');
    return { ...environmentFor({ site: siteEnv, siteFunctions, shared, sharedFunctions, buildSettings: site.build_settings }),
      snippetsSHA256: fingerprint(snippets) };
  }
  async function assertBaseline() {
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected, 'Production changed; capture and review a new candidate.');
    assert.equal(site.published_deploy.locked, true, 'Production lock changed.');
    const current = await deploy(expected);
    assert.equal(current.state, 'ready'); assert.equal(current.locked, true);
    compareBackend(current, state.baseline.deploy);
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
    compareBackend(d, state.baseline.deploy);
    same(await inventory(state.id), state.files, 'Complete candidate static inventory');
    same(await protectedEnvironment(await api(`sites/${SITE_ID}`)), state.baseline.environment, 'Protected settings/environment/snippets');
    return d;
  }
  async function verifyDelivery(origin) {
    for (const [p, digest] of Object.entries(overlays)) {
      const publicPath = p.replace(/index\.html$/, '');
      const response = await fetch(new URL(publicPath, origin), { redirect: 'error', signal: AbortSignal.timeout(30000) });
      assert.equal(response.status, 200, 'Community delivery failed: ' + publicPath);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.jpg') ? type.startsWith('image/jpeg') : /\.m?js$/.test(p) ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected content type.');
      const bytes = Buffer.from(await response.arrayBuffer());
      assert.equal(sha(storedPlayHTML(bytes, digest)), digest, 'Served Community bytes differ: ' + p);
    }
  }

  if (mode === 'inspect') {
    const site=await api('sites/f054a440-1ff7-4fac-85da-3b8b9afcf8b0');
    const d=await api('deploys/'+site.published_deploy.id);
    const files=await inventory(d.id);
    console.log('Breaker delivery',JSON.stringify({id:d.id,locked:d.locked,accountMatches:site.account_id===ACCOUNT_ID,
     paths:Object.keys(files).length,html:files['/index.html'],functions:d.available_functions?.map(f=>f.n),
     schedules:d.function_schedules?.length,git:!!site.build_settings?.repo_url,edge:d.edge_functions_present,framework:d.framework}));
    return;
  }
  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect/verify it instead of creating another.');
    const pending = await activeDeploys(api);
    for (const row of pending) {
      const record = await api(`deploys/${row.id}`);
      console.log('Nonterminal deploy audit:', JSON.stringify(Object.fromEntries(
        ['id', 'site_id', 'state', 'build_id', 'published_at', 'locked', 'created_at', 'updated_at', 'context', 'commit_ref'].map(k => [k, record[k] ?? null]))));
    }
    await waitForAllBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true);
    assert.equal(baseline.available_functions.length, 69, 'Review the changed backend inventory.');
    assert.equal(baseline.function_schedules.length, 5);
    const originalFiles = await inventory(expected), files = assembleFiles(originalFiles, overlays);
    for (const p of CHANGED_PATHS) assert.equal(originalFiles[p],originalSHA[p],'Baseline mismatch '+p);
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files,
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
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
    assert(process.env.MY_GROVE_VALIDATION_FILE, 'Supply the actual browser validation record.');
    const review = JSON.parse(await fs.readFile(process.env.MY_GROVE_VALIDATION_FILE, 'utf8'));
    validateBrowserReview(review, state); state.browserReviewSHA256 = fingerprint(review);
    if (mode === 'publish') {
      await waitForAllBuilds(api, state.id); await assertBaseline();
      d = await preserveCandidate(); assert(!d.published_at, 'Candidate already published; use read-only audit.');
      await verifyDelivery(originFor(state.id)); await assertBaseline();
      assert.equal((await activeDeploys(api, state.id)).length, 0, 'A new queued build blocks publication.');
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
    url: originFor(state.id), canonicalUrl: 'https://tree-token.xyz/',
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).length - CHANGED_PATHS.length,
    changedExistingPaths: CHANGED_PATHS, addedPaths: ADDED_PATHS,
    functionsPreserved: d.available_functions.length, schedulesPreserved: d.function_schedules.length,
    completeBackendRecordsPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit',
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
