import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, ACCOUNT_ID, CONTROL_FILE, REVIEW_FILE, DELIVERY_SOURCES, REQUIRED_CHANGES, ADDED_PATHS,
  BASELINE_TARGET_SHA1, CHRISTMAS_BROWSER_CHECKS, BROWSER_WIDTHS, BROWSER_SCENARIOS,
  assembleFiles, compareBackend, validateBaseline, validateUploadRequirements,
  validatePublicationControl, validateControlCommit, validateBrowserReview, validateDeliveredFile, validatePNG, scopedAPI,
} from '../scripts/release-arcade-christmas.mjs';
import { fingerprint } from '../scripts/release-preserved-production.mjs';

const hash = (value, algorithm = 'sha256') => crypto.createHash(algorithm).update(value).digest('hex');
const BASE = 'a'.repeat(24), CANDIDATE = 'b'.repeat(24), SOURCE = 'c'.repeat(40), TREE = 'd'.repeat(40), MAIN = 'e'.repeat(40);
const NOW = Date.parse('2026-12-07T05:10:00Z');
const copy = value => structuredClone(value);
function baseline() {
  // Archived provider structure is only a test fixture; production capture is always live.
  const recorded = JSON.parse(readFileSync(new URL('../production/arcade-cutoff-deployment-20261118.json', import.meta.url)));
  const files = Object.fromEntries(['/index.html', '/play/index.html', '/scripts/arcade-monthly.js',
    '/scripts/arcade-season-deadline.js', '/scripts/arcade-organization.js', '/other-current-game/index.html']
    .map(path => [path, hash('current ' + path, 'sha1')]));
  Object.assign(files, BASELINE_TARGET_SHA1);
  return { schemaVersion: 1, siteId: SITE_ID, accountId: ACCOUNT_ID,
    deploy: { id: BASE, site_id: SITE_ID, state: 'ready', locked: true,
      available_functions: recorded.available_functions, function_schedules: recorded.function_schedules, ...recorded.runtime },
    files, playSHA1: files['/play/index.html'],
    environment: { site: { entries: 5, sha256: hash('environment') }, snippetsSha256: hash('snippets') } };
}
const overlays = () => Object.entries(DELIVERY_SOURCES).map(([path, source]) => ({ path, source, sha1: hash('new ' + path, 'sha1') }));
function control() {
  return { schemaVersion: 1, action: 'publish-arcade-christmas', sourceCommit: SOURCE, sourceTree: TREE,
    mainCommit: MAIN, expectedDeploy: BASE, candidateId: CANDIDATE, planSha256: hash('plan'),
    candidateRunId: 101, candidateArtifactId: 202, candidateArtifactSHA256: hash('archive'), browserReview: REVIEW_FILE };
}
function review() {
  const plan = { sourceCommit: SOURCE, sourceTree: TREE,
    files: Object.fromEntries(ADDED_PATHS.map(path => [path, hash('image ' + path, 'sha1')])) };
  const state = { id: CANDIDATE, candidateCreatedAt: '2026-12-07T05:05:00Z' };
  const checks = Object.fromEntries(CHRISTMAS_BROWSER_CHECKS.map(name => [name, true]));
  const report = { schemaVersion: 1, result: 'passed', sourceCommit: SOURCE, sourceTree: TREE,
    candidateId: CANDIDATE, planSha256: fingerprint(plan), origin: `https://${CANDIDATE}--tree-token.netlify.app`,
    checkedAt: '2026-12-07T05:08:00Z', noWalletOrPaymentActions: true, syntheticWalletOnly: true, syntheticDataOnly: true,
    localAssetOverrides: false,
    viewportWidths: [...BROWSER_WIDTHS], expectedScenarioCount: 12, attemptedScenarioCount: 12, passedScenarioCount: 12,
    checks, failures: [], browserErrors: [], assetFailures: [], unexpectedWrites: [], unsupportedAPIReads: [],
    artwork: BROWSER_WIDTHS.map(width => ({ width, images: ADDED_PATHS.map(path => ({ path,
      sourceSHA1: plan.files[path], status: 200, contentType: 'image/webp', width: 256, height: 256,
      url: `https://${CANDIDATE}--tree-token.netlify.app/.netlify/images?url=${encodeURIComponent(path)}&w=256&fit=contain&fm=webp&q=85` })) })),
    standalonePreview: { result: 'passed', width: 1280, path: '/play/advent-preview/', origin: `https://${CANDIDATE}--tree-token.netlify.app`,
      adventDays: 25, winterBonusDays: 6, revealedCount: 3, recoveredCount: 4, resetCount: 2, noAPIRequests: true },
    viewports: BROWSER_WIDTHS.map(width => ({ width, checks: { ...checks },
      scenarios: BROWSER_SCENARIOS.map(name => ({ name, result: 'passed' })) })) };
  return { plan, state, report };
}

test('exactly five current UI paths change and all 31 Christmas illustrations are added', () => {
  const b = baseline(), plan = assembleFiles(b.files, overlays());
  assert.deepEqual(REQUIRED_CHANGES, ['/scripts/arcade-advent-grove.js', '/scripts/arcade-attendance-forest.js', '/styles/arcade-organization.css',
    '/styles/arcade-advent-preview.css', '/play/advent-preview/index.html']);
  assert.equal(ADDED_PATHS.length, 31); assert.equal(new Set(ADDED_PATHS).size, 31);
  assert.equal(ADDED_PATHS[0], '/assets/arcade-seasonal/christmas-2026/day-01.png');
  assert.equal(ADDED_PATHS.at(-1), '/assets/arcade-seasonal/christmas-2026/day-31.png');
  assert.deepEqual(plan.addedPaths, [...ADDED_PATHS].sort());
  assert.deepEqual(plan.changedOriginals, [...REQUIRED_CHANGES].sort());
  assert.deepEqual(Object.keys(plan.files).sort(), [...Object.keys(b.files), ...ADDED_PATHS].sort());
  for (const [path, digest] of Object.entries(b.files)) if (!REQUIRED_CHANGES.includes(path)) assert.equal(plan.files[path], digest);
});

test('unreviewed assets, missing targets, incomplete overlays, substitutions, duplicates and no-ops fail', () => {
  const b = baseline(), rows = overlays();
  for (const path of ['/play/index.html', '/assets/arcade-growth-wallet.js', '/play/new-calendar/index.html', '/assets/arcade-seasonal/christmas-2026/day-00.png', '/assets/arcade-seasonal/christmas-2026/day-32.png']) {
    assert.throws(() => assembleFiles(b.files, [...rows, { path, source: path.slice(1), sha1: hash(path, 'sha1') }]), /Unapproved/);
  }
  for (const path of REQUIRED_CHANGES) {
    const absent = copy(b.files); delete absent[path];
    assert.throws(() => assembleFiles(absent, rows), /existing asset is missing/);
    assert.throws(() => assembleFiles(b.files, rows.filter(row => row.path !== path)), /Complete approved source inventory/);
    assert.throws(() => assembleFiles(b.files, rows.map(row => row.path === path ? { ...row, sha1: b.files[path] } : row)), /All five reviewed/);
  }
  for (const path of ADDED_PATHS) {
    assert.throws(() => assembleFiles(b.files, rows.filter(row => row.path !== path)), /Complete approved source inventory/);
    const present = { ...b.files, [path]: hash('earlier illustration', 'sha1') };
    assert.throws(() => assembleFiles(present, rows), /already exists/);
  }
  assert.throws(() => assembleFiles(b.files, [...rows, rows[0]]), /Duplicate/);
  assert.throws(() => assembleFiles(b.files, rows.map((row, i) => i ? row : { ...row, source: 'dist/substitute.js' })), /Unapproved overlay source/);
});

test('fresh capture retains future current assets but rejects original target drift and previously added illustrations', () => {
  const b = baseline(); validateBaseline(b, BASE);
  b.files['/newly-published-cabinet/index.html'] = hash('future cabinet', 'sha1');
  validateBaseline(b, BASE);
  assert.equal(assembleFiles(b.files, overlays()).files['/newly-published-cabinet/index.html'], b.files['/newly-published-cabinet/index.html']);
  for (const path of REQUIRED_CHANGES) {
    const changed = copy(b); changed.files[path] = hash('unreviewed concurrent change', 'sha1');
    assert.throws(() => validateBaseline(changed, BASE), /baseline asset changed/);
  }
  const existingImage = copy(b); existingImage.files[ADDED_PATHS[0]] = hash('already published', 'sha1');
  assert.throws(() => validateBaseline(existingImage, BASE), /already exists/);
  assert.throws(() => validateBaseline(b, CANDIDATE));
});

test('complete backend records including unknown provider fields, runtime and schedules remain immutable', () => {
  const original = baseline().deploy;
  original.available_functions[0].futureProviderField = { keep: ['all', 'values'] };
  compareBackend(copy(original), original);
  const changed = copy(original); changed.available_functions[0].futureProviderField.keep.pop();
  assert.throws(() => compareBackend(changed, original), /backend record/);
  const schedule = copy(original); schedule.function_schedules[0].cron = '1 * * * *';
  assert.throws(() => compareBackend(schedule, original), /schedules/);
  const runtime = copy(original); runtime.functions_region = 'different-region';
  assert.throws(() => compareBackend(runtime, original), /runtime settings|function region/);
});

test('static upload allowlist and GET-only audit prohibit backend uploads or publication writes', () => {
  const plan = assembleFiles(baseline().files, overlays());
  const good = { required: [...REQUIRED_CHANGES, ...ADDED_PATHS].map(path => plan.files[path]), required_functions: [], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(good, plan);
  for (const key of ['required_functions', 'required_edge_functions', 'required_server']) assert.throws(() => validateUploadRequirements({ ...good, [key]: ['package'] }, plan), /upload forbidden/);
  assert.throws(() => validateUploadRequirements({ ...good, required: [hash('unreviewed', 'sha1')] }, plan), /Unchanged or unapproved/);
  const calls = [], api = scopedAPI((...args) => calls.push(args), 'audit');
  api(`deploys/${CANDIDATE}`);
  assert.throws(() => api(`deploys/${CANDIDATE}/lock`, 'POST'), /forbidden/);
  assert.throws(() => api(`deploys/${CANDIDATE}/files/scripts/example.js`, 'PUT'), /forbidden/);
  assert.equal(calls.length, 1);
});

test('publication control binds the original artifact and one exact merged source tree', () => {
  const c = control(), commit = { mode: 'publish', parents: [MAIN], mainTree: TREE,
    changedFiles: [CONTROL_FILE, REVIEW_FILE], message: '[publish arcade christmas] [skip netlify]' };
  validatePublicationControl(c); validateControlCommit(c, commit);
  assert.throws(() => validatePublicationControl({ ...c, candidateId: BASE }), /older deploy/);
  assert.throws(() => validatePublicationControl({ ...c, candidateArtifactSHA256: 'missing' }), /artifact digest/);
  assert.throws(() => validateControlCommit(c, { ...commit, parents: [SOURCE] }), /declared merged main/);
  assert.throws(() => validateControlCommit(c, { ...commit, mainTree: SOURCE }), /differs from reviewed source/);
  assert.throws(() => validateControlCommit(c, { ...commit, changedFiles: [...commit.changedFiles, 'scripts/unreviewed.js'] }), /Only the control/);
  assert.throws(() => validateControlCommit(c, { ...commit, message: '[publish arcade christmas]' }), /markers/);
});

test('twelve exact candidate-bound browser cases require all viewport checks and current zero-error evidence', () => {
  const { plan, state, report } = review(); validateBrowserReview(report, plan, state, NOW);
  for (const key of CHRISTMAS_BROWSER_CHECKS) {
    const bad = copy(report); bad.checks[key] = false;
    assert.throws(() => validateBrowserReview(bad, plan, state, NOW), /Missing Christmas check/);
  }
  for (const mutate of [
    r => { r.origin = 'https://tree-token.xyz'; },
    r => { r.sourceTree = MAIN; },
    r => { r.planSha256 = hash('different'); },
    r => { r.checkedAt = '2026-11-21T20:00:00Z'; },
    r => { r.viewportWidths = [390, 1280]; },
    r => { r.passedScenarioCount = 5; },
    r => { r.viewports[0].checks.calendarArtwork = false; },
    r => { r.viewports[0].scenarios[0].name = 'unrelated'; },
    r => { r.viewports[0].scenarios.pop(); },
    r => { r.assetFailures.push({ status: 404 }); },
    r => { r.unexpectedWrites.push({ method: 'POST' }); },
    r => { r.unsupportedAPIReads.push({ status: 503 }); },
    r => { r.localAssetOverrides = true; },
    r => { r.artwork.pop(); },
    r => { r.artwork[0].images.pop(); },
    r => { r.artwork[0].images[0].sourceSHA1 = hash('different', 'sha1'); },
    r => { r.artwork[0].images[0].status = 404; },
    r => { r.artwork[0].images[0].width = 0; },
    r => { r.artwork[0].images[0].contentType = 'text/html'; },
    r => { r.artwork[0].images[0].url = r.artwork[0].images[0].url.replace('fit=contain', 'fit=cover'); },
    r => { r.artwork[0].images[0].url = r.artwork[0].images[0].url.replace('w=256', 'w=768'); },
    r => { r.standalonePreview.noAPIRequests = false; },
    r => { r.standalonePreview.winterBonusDays = 5; },
    r => { r.standalonePreview = null; },
  ]) { const bad = copy(report); mutate(bad); assert.throws(() => validateBrowserReview(bad, plan, state, NOW)); }
});

test('delivered JS, CSS and preview HTML require correct MIME and exact planned bytes', () => {
  for (const [path, mime] of [['/scripts/arcade-advent-grove.js', 'application/javascript'], ['/scripts/arcade-attendance-forest.js', 'text/javascript'],
    ['/styles/arcade-organization.css', 'text/css'], ['/styles/arcade-advent-preview.css', 'text/css']]) {
    const bytes = Buffer.from('reviewed ' + path), digest = hash(bytes, 'sha1');
    assert.deepEqual(validateDeliveredFile(path, mime + '; charset=utf-8', bytes, digest), bytes);
    assert.throws(() => validateDeliveredFile(path, 'text/html', bytes, digest), /Unexpected content type/);
    assert.throws(() => validateDeliveredFile(path, mime, Buffer.concat([bytes, Buffer.from('tampered')]), digest), /Public bytes differ/);
  }
  const preview = '/play/advent-preview/index.html', bytes = Buffer.from('<!doctype html><html><body>Reviewed preview</body></html>');
  assert.deepEqual(validateDeliveredFile(preview, 'text/html', bytes, hash(bytes, 'sha1')), bytes);
  assert.throws(() => validateDeliveredFile(preview, 'application/javascript', bytes, hash(bytes, 'sha1')), /Unexpected content type/);
  assert.throws(() => validateDeliveredFile(preview, 'text/html', bytes, hash('different', 'sha1')));
});

test('PNG signatures and dimensions reject disguised HTML and empty illustrations', () => {
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZJ7AAAAAASUVORK5CYII=', 'base64');
  assert.deepEqual(validatePNG(bytes), { width: 1, height: 1 });
  for (const path of ADDED_PATHS) {
    assert.deepEqual(validateDeliveredFile(path, 'image/png', bytes, hash(bytes, 'sha1')), bytes);
    assert.throws(() => validateDeliveredFile(path, 'text/html', bytes, hash(bytes, 'sha1')), /Unexpected content type/);
  }
  const html = Buffer.from('<html>Unexpected fallback</html>');
  assert.throws(() => validateDeliveredFile(ADDED_PATHS[0], 'image/png', html, hash(html, 'sha1')), /PNG bytes/);
  const zero = Buffer.from(bytes); zero.writeUInt32BE(0, 16);
  assert.throws(() => validatePNG(zero), /dimensions/);
  assert.throws(() => validateDeliveredFile(ADDED_PATHS[0], 'image/png', bytes, hash('different', 'sha1')), /Public bytes differ/);
});

test('workflow publication gates use the exact Christmas actions, artifacts and fresh locked baseline', () => {
  const workflow = readFileSync(new URL('../.github/workflows/arcade-christmas.yml', import.meta.url), 'utf8');
  assert.match(workflow, /validatePublicationControl\(control,mode\+'-arcade-christmas'\)/);
  assert.match(workflow, /if \(c\.action === 'publish-arcade-christmas'\) for \(const ref/);
  assert.match(workflow, /artifact\.name,'arcade-christmas-candidate-'/);
  assert.match(workflow, /tree-production-preservation-release/);
  assert.equal((workflow.match(/6b1631a2c93863bc27049226/g) || []).length, 2);
  assert.doesNotMatch(workflow, /mode\+'-arcade-(?:advent|countdown)'|c\.action === 'publish-arcade-(?:advent|countdown)'/);
  assert.match(workflow, /cancel-in-progress: false/);
  assert.match(workflow, /tests\/arcade-attendance-forest\.test\.mjs/);
  assert.match(workflow, /assets\/arcade-seasonal\/christmas-2026\/\*\*/);
  assert.match(workflow, /styles\/arcade-advent-preview\.css/);
  assert.match(workflow, /play\/advent-preview\/index\.html/);
  assert.match(workflow, /node --check scripts\/build-feature-preview\.mjs/);
  assert(!Object.hasOwn(DELIVERY_SOURCES, '/scripts/build-feature-preview.mjs'), 'Preview builder is source-only, never a production overlay');
});
