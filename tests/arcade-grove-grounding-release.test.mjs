import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, ACCOUNT_ID, CONTROL_FILE, REVIEW_FILE, DELIVERY_SOURCES, REQUIRED_CHANGES, ADDED_PATHS,
  ARTWORK_PATHS, BASELINE_TARGET_SHA1, GROVE_BROWSER_CHECKS, BROWSER_WIDTHS, BROWSER_SCENARIOS,
  assembleFiles, compareBackend, validateBaseline, validateUploadRequirements,
  validatePublicationControl, validateControlCommit, validateBrowserReview, scopedAPI,
} from '../scripts/release-arcade-grove-grounding.mjs';
import { fingerprint } from '../scripts/release-preserved-production.mjs';

const hash = (value, algorithm = 'sha256') => crypto.createHash(algorithm).update(value).digest('hex');
const BASE = 'a'.repeat(24), CANDIDATE = 'b'.repeat(24), SOURCE = 'c'.repeat(40), TREE = 'd'.repeat(40), MAIN = 'e'.repeat(40);
const NOW = Date.parse('2026-12-07T18:10:00Z');
const copy = value => structuredClone(value);
function baseline() {
  const files = Object.fromEntries(['/index.html', '/play/index.html', '/scripts/arcade-monthly.js',
    '/scripts/arcade-season-deadline.js', '/scripts/arcade-organization.js', '/new-current-game/index.html', ...ARTWORK_PATHS]
    .map(path => [path, hash('current ' + path, 'sha1')]));
  Object.assign(files, BASELINE_TARGET_SHA1);
  return { schemaVersion: 1, siteId: SITE_ID, accountId: ACCOUNT_ID,
    deploy: { id: BASE, site_id: SITE_ID, state: 'ready', locked: true, context: 'production', branch: 'main', functions_region: 'cmh',
      available_functions: [{ n: 'arcade-monthly', d: hash('package'), id: 'package-id', oid: 'original-id', a: '000000000000',
        c: '2026-12-01T00:00:00Z', r: 'nodejs22.x', rg: 'cmh', m: 1024, im: 'buffered', s: 100, bd: {},
        futureProviderField: { keep: ['every', 'value'] } }],
      function_schedules: [{ name: 'arcade-monthly', cron: '0 0 * * *' }] },
    files, playSHA1: files['/play/index.html'],
    environment: { site: { entries: 5, sha256: hash('environment') }, snippetsSha256: hash('snippets') } };
}
const overlays = () => Object.entries(DELIVERY_SOURCES).map(([path, source]) => ({ path, source, sha1: hash('new ' + path, 'sha1') }));
function control() {
  return { schemaVersion: 1, action: 'publish-arcade-grove-grounding', sourceCommit: SOURCE, sourceTree: TREE,
    mainCommit: MAIN, expectedDeploy: BASE, candidateId: CANDIDATE, planSha256: hash('plan'),
    candidateRunId: 101, candidateArtifactId: 202, candidateArtifactSHA256: hash('archive'), browserReview: REVIEW_FILE };
}
function review() {
  const plan = { sourceCommit: SOURCE, sourceTree: TREE, files: baseline().files };
  const state = { id: CANDIDATE, candidateCreatedAt: '2026-12-07T18:05:00Z' };
  const checks = Object.fromEntries(GROVE_BROWSER_CHECKS.map(name => [name, true]));
  const origin = `https://${CANDIDATE}--tree-token.netlify.app`;
  const report = { schemaVersion: 1, result: 'passed', sourceCommit: SOURCE, sourceTree: TREE,
    candidateId: CANDIDATE, planSha256: fingerprint(plan), origin, checkedAt: '2026-12-07T18:08:00Z',
    noWalletOrPaymentActions: true, syntheticWalletOnly: true, syntheticDataOnly: true, localAssetOverrides: false,
    viewportWidths: [...BROWSER_WIDTHS], expectedScenarioCount: 10, attemptedScenarioCount: 10, passedScenarioCount: 10,
    checks, failures: [], browserErrors: [], assetFailures: [], unexpectedWrites: [], unsupportedAPIReads: [],
    screenshots: [], screenshotRecords: [], viewports: BROWSER_WIDTHS.map(width => ({ width, checks: { ...checks },
      scenarios: BROWSER_SCENARIOS.map(name => {
        const item = { name, result: 'passed' }, count = name === 'december-progress' ? 7 : name === 'december-full' ? 31 : 0;
        if (count) Object.assign(item, { initial: { count: String(count), landscapeVisible: true,
          dates: Array.from({ length: count }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`),
          rootContacts: Array.from({ length: count }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`,
            x: 30 + i, y: 110, inSnow: true, shadow: true, snowLip: true })) },
          renderedArtwork: ARTWORK_PATHS.slice(0, count).map(path => ({ path, requestedSize: 256,
            sourceSHA1: plan.files[path], status: 200, contentType: 'image/webp', width: 256, height: 256,
            url: origin + '/.netlify/images?url=' + encodeURIComponent(path) + '&w=256&fit=contain&fm=webp&q=85' })) });
        return item;
      }) })) };
  for (const width of BROWSER_WIDTHS) for (const count of [7, 31]) for (const kind of ['trees', 'landscape']) {
    const filename = `december-${count}-${kind}-${width}.png`;
    report.screenshots.push(filename); report.screenshotRecords.push({ filename, bytes: 100, sha256: hash(filename) });
  }
  return { plan, state, report };
}

test('one changed existing forest script preserves every current path and all 31 existing illustrations', () => {
  const b = baseline(), rows = overlays(), plan = assembleFiles(b.files, rows);
  assert.deepEqual(REQUIRED_CHANGES, ['/scripts/arcade-attendance-forest.js']); assert.deepEqual(ADDED_PATHS, []);
  assert.deepEqual(plan.changedOriginals, REQUIRED_CHANGES); assert.deepEqual(plan.addedPaths, []);
  assert.deepEqual(Object.keys(plan.files).sort(), Object.keys(b.files).sort());
  for (const [path, digest] of Object.entries(b.files)) if (!REQUIRED_CHANGES.includes(path)) assert.equal(plan.files[path], digest);
  assert.throws(() => assembleFiles(b.files, []), /Exactly one/);
  assert.throws(() => assembleFiles(b.files, [...rows, rows[0]]), /Exactly one/);
  assert.throws(() => assembleFiles(b.files, [{ ...rows[0], path: ARTWORK_PATHS[0] }]), /Unapproved/);
  assert.throws(() => assembleFiles(b.files, [{ ...rows[0], source: 'other.js' }]), /Unapproved/);
  assert.throws(() => assembleFiles(b.files, [{ ...rows[0], sha1: b.files[rows[0].path] }]), /must change/);
  const good = { required: [rows[0].sha1], required_functions: [], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(good, plan);
  assert.throws(() => validateUploadRequirements({ ...good, required: [b.files[ARTWORK_PATHS[0]]] }, plan), /Unchanged or unapproved/);
  for (const key of ['required_functions', 'required_edge_functions', 'required_server'])
    assert.throws(() => validateUploadRequirements({ ...good, [key]: ['package'] }, plan), /upload forbidden/);
});

test('fresh capture rejects target drift and missing artwork while all complete provider records and schedules stay immutable', () => {
  const b = baseline(); validateBaseline(b, BASE); compareBackend(copy(b.deploy), b.deploy);
  const future = copy(b); future.files['/another-new-game/index.html'] = hash('new game', 'sha1'); validateBaseline(future, BASE);
  const target = copy(b); target.files[REQUIRED_CHANGES[0]] = hash('concurrent forest', 'sha1');
  assert.throws(() => validateBaseline(target, BASE), /baseline asset changed/);
  const missing = copy(b); delete missing.files[ARTWORK_PATHS[30]];
  assert.throws(() => validateBaseline(missing, BASE), /artwork is missing/);
  for (const mutate of [d => d.available_functions[0].futureProviderField.keep.pop(),
    d => { d.function_schedules[0].cron = '1 * * * *'; }, d => { d.functions_region = 'different'; }]) {
    const changed = copy(b.deploy); mutate(changed); assert.throws(() => compareBackend(changed, b.deploy));
  }
});

test('publication stays bound to the exact successful artifact and merged tree while audit is GET-only', () => {
  const c = control(), commit = { mode: 'publish', parents: [MAIN], mainTree: TREE,
    changedFiles: [CONTROL_FILE, REVIEW_FILE], message: '[publish arcade grove grounding] [skip netlify]' };
  validatePublicationControl(c); validateControlCommit(c, commit);
  assert.throws(() => validatePublicationControl({ ...c, candidateId: BASE }), /older deploy/);
  assert.throws(() => validatePublicationControl({ ...c, candidateArtifactSHA256: 'missing' }), /artifact digest/);
  assert.throws(() => validateControlCommit(c, { ...commit, mainTree: SOURCE }), /reviewed source/);
  assert.throws(() => validateControlCommit(c, { ...commit, changedFiles: [...commit.changedFiles, 'unreviewed.js'] }), /Only the control/);
  const calls = [], api = scopedAPI((...args) => calls.push(args), 'audit'); api(`deploys/${CANDIDATE}`);
  assert.throws(() => api(`deploys/${CANDIDATE}/lock`, 'POST'), /forbidden/); assert.equal(calls.length, 1);
  const workflow = readFileSync(new URL('../.github/workflows/arcade-grove-grounding.yml', import.meta.url), 'utf8');
  for (const required of ['tree-production-preservation-release', 'cancel-in-progress: false', '6b163e5e156cb0b8677ed305',
    "artifact.name,'arcade-grove-grounding-candidate-'", "artifact.digest,'sha256:'+c.candidateArtifactSHA256",
    "run.head_sha,c.sourceCommit", "assert.equal(run.conclusion,'success')", 'tests/arcade-attendance-forest.test.mjs',
    'tests/arcade-advent-and-next-month.test.mjs']) assert(workflow.includes(required), 'Missing publication gate: ' + required);
});

test('candidate browser evidence requires decoded 7 and 31 tree scenes and bound close/full screenshots at both widths', () => {
  const { plan, state, report } = review(); validateBrowserReview(report, plan, state, NOW);
  for (const mutate of [
    r => { r.origin = 'https://tree-token.xyz'; }, r => { r.sourceTree = MAIN; },
    r => { r.checkedAt = '2026-12-01T00:00:00Z'; }, r => { r.viewportWidths = [390]; },
    r => { r.passedScenarioCount = 9; }, r => { r.checks.groundingViews = false; },
    r => { r.viewports[0].scenarios[2].initial.count = '7'; },
    r => { r.viewports[0].scenarios[2].initial.dates.pop(); },
    r => { r.viewports[0].scenarios[1].initial.rootContacts[0].inSnow = false; },
    r => { r.viewports[0].scenarios[2].renderedArtwork.pop(); },
    r => { r.viewports[0].scenarios[1].renderedArtwork[0].width = 0; },
    r => { r.viewports[0].scenarios[1].renderedArtwork[0].sourceSHA1 = hash('substitute', 'sha1'); },
    r => { r.screenshotRecords.pop(); }, r => { r.screenshots.pop(); },
    r => { r.assetFailures.push({ status: 404 }); }, r => { r.localAssetOverrides = true; },
  ]) { const bad = copy(report); mutate(bad); assert.throws(() => validateBrowserReview(bad, plan, state, NOW)); }
});
