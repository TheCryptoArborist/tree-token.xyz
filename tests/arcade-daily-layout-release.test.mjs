import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  SITE_ID, ACCOUNT_ID, CONTROL_FILE, REVIEW_FILE, DELIVERY_SOURCES, REQUIRED_CHANGES, ADDED_PATHS,
  ARTWORK_PATHS, BASELINE_TARGET_SHA1, DAILY_BROWSER_CHECKS, BROWSER_WIDTHS, BROWSER_SCENARIOS, SCENARIO_CHECKS,
  assembleFiles, compareBackend, validateBaseline, validateUploadRequirements,
  validatePublicationControl, validateControlCommit, validateBrowserReview, scopedAPI,
} from '../scripts/release-arcade-daily-layout.mjs';
import { fingerprint } from '../scripts/release-preserved-production.mjs';

const hash = (value, algorithm = 'sha256') => crypto.createHash(algorithm).update(value).digest('hex');
const BASE = 'a'.repeat(24), CANDIDATE = 'b'.repeat(24), SOURCE = 'c'.repeat(40), TREE = 'd'.repeat(40), MAIN = 'e'.repeat(40);
const NOW = Date.parse('2026-12-07T18:10:00Z');
const copy = value => structuredClone(value);
function baseline() {
  const files = Object.fromEntries(['/index.html', '/play/index.html', '/scripts/arcade-monthly.js',
    '/scripts/arcade-season-deadline.js', '/scripts/arcade-attendance-forest.js', '/new-current-game/index.html', ...ARTWORK_PATHS]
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
  return { schemaVersion: 1, action: 'publish-arcade-daily-layout', sourceCommit: SOURCE, sourceTree: TREE,
    mainCommit: MAIN, expectedDeploy: BASE, candidateId: CANDIDATE, planSha256: hash('plan'),
    candidateRunId: 101, candidateArtifactId: 202, candidateArtifactSHA256: hash('archive'), browserReview: REVIEW_FILE };
}
function review() {
  const plan = { sourceCommit: SOURCE, sourceTree: TREE, files: baseline().files };
  const state = { id: CANDIDATE, candidateCreatedAt: '2026-12-07T18:05:00Z' };
  const checks = Object.fromEntries(DAILY_BROWSER_CHECKS.map(name => [name, true]));
  const origin = `https://${CANDIDATE}--tree-token.netlify.app`;
  const report = { schemaVersion: 1, result: 'passed', sourceCommit: SOURCE, sourceTree: TREE,
    candidateId: CANDIDATE, planSha256: fingerprint(plan), origin, checkedAt: '2026-12-07T18:08:00Z',
    noWalletOrPaymentActions: true, syntheticWalletOnly: true, syntheticDataOnly: true, localAssetOverrides: false,
    viewportWidths: [...BROWSER_WIDTHS], expectedScenarioCount: 10, attemptedScenarioCount: 10, passedScenarioCount: 10,
    checks, failures: [], browserErrors: [], assetFailures: [], unexpectedWrites: [], unsupportedAPIReads: [],
    screenshots: [], screenshotRecords: [], viewports: BROWSER_WIDTHS.map(width => ({ width,
      scenarios: BROWSER_SCENARIOS[width].map(name => {
        const item = { name, result: 'passed', checks: Object.fromEntries([...SCENARIO_CHECKS[name], 'mobileLayout', 'noMissingAssets'].map(key => [key, true])),
          participation: { beforeForest: true, tasksVisible: true, passportVisible: true, upNextVisible: true, controlsRetained: true, uniqueControls: true } };
        if (name === 'daily-layout') Object.assign(item, {
          compact: { period: 'christmas', expanded: false, visibleDays: [1, 2, 3, 4, 5, 6, 7], winterTabVisible: true, tabsBeforeGrid: true },
          expanded: { expanded: true, visibleDays: Array.from({ length: 25 }, (_, i) => i + 1) },
          winter: { period: 'winter', visibleDays: [26, 27, 28, 29, 30, 31], allLocked: true, allFuture: true, detailImages: 0 },
          savedSelection: { day: 2, image: ARTWORK_PATHS[1] },
          weekNavigation: { next: [8, 9, 10, 11, 12, 13, 14], previous: [1, 2, 3, 4, 5, 6, 7] }, keyboardTabs: true,
        });
        if (name === 'utc-rollover') item.rollover = { period: 'winter', visibleDays: [26, 27, 28, 29, 30, 31], allLocked: true, detailImages: 0, count: 25 };
        return item;
      }) })), standalonePreview: { result: 'passed', width: 390, path: '/play/advent-preview/', origin,
        compactCount: 4, expandedCount: 25, winterCount: 6, winterLocked: true,
        revealedCount: 3, recoveredCount: 4, resetCount: 2, noAPIRequests: true } };
  for (const width of BROWSER_WIDTHS) for (const kind of ['daily-overview', 'advent-week', 'advent-all25', 'advent-winter']) {
    const filename = `${kind}-${width}.png`;
    report.screenshots.push(filename); report.screenshotRecords.push({ filename, bytes: 100, sha256: hash(filename) });
  }
  return { plan, state, report };
}

test('four existing presentation replacements preserve the forest, all artwork and every unrelated current path', () => {
  const b = baseline(), rows = overlays(), plan = assembleFiles(b.files, rows);
  assert.deepEqual(REQUIRED_CHANGES, ['/scripts/arcade-organization.js', '/scripts/arcade-advent-grove.js',
    '/styles/arcade-organization.css', '/styles/arcade-advent-preview.css']);
  assert.deepEqual(ADDED_PATHS, []); assert.deepEqual(plan.changedOriginals, [...REQUIRED_CHANGES].sort());
  assert.deepEqual(plan.addedPaths, []); assert.deepEqual(Object.keys(plan.files).sort(), Object.keys(b.files).sort());
  for (const [path, digest] of Object.entries(b.files)) if (!REQUIRED_CHANGES.includes(path)) assert.equal(plan.files[path], digest);
  assert.throws(() => assembleFiles(b.files, []), /Exactly the four/);
  assert.throws(() => assembleFiles(b.files, [...rows, rows[0]]), /Exactly the four/);
  assert.throws(() => assembleFiles(b.files, rows.map((row, i) => i ? row : { ...row, path: ARTWORK_PATHS[0] })), /Unapproved/);
  assert.throws(() => assembleFiles(b.files, rows.map((row, i) => i ? row : { ...row, source: 'other.js' })), /Unapproved/);
  assert.throws(() => assembleFiles(b.files, rows.map((row, i) => i ? row : { ...row, sha1: b.files[row.path] })), /must change/);
  const good = { required: rows.map(row => row.sha1), required_functions: [], required_edge_functions: [], required_server: [] };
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
    changedFiles: [CONTROL_FILE, REVIEW_FILE], message: '[publish arcade daily layout] [skip netlify]' };
  validatePublicationControl(c); validateControlCommit(c, commit);
  assert.throws(() => validatePublicationControl({ ...c, candidateId: BASE }), /older deploy/);
  assert.throws(() => validatePublicationControl({ ...c, candidateArtifactSHA256: 'missing' }), /artifact digest/);
  assert.throws(() => validateControlCommit(c, { ...commit, mainTree: SOURCE }), /reviewed source/);
  assert.throws(() => validateControlCommit(c, { ...commit, changedFiles: [...commit.changedFiles, 'unreviewed.js'] }), /Only the control/);
  const calls = [], api = scopedAPI((...args) => calls.push(args), 'audit'); api(`deploys/${CANDIDATE}`);
  assert.throws(() => api(`deploys/${CANDIDATE}/lock`, 'POST'), /forbidden/); assert.equal(calls.length, 1);
  const workflow = readFileSync(new URL('../.github/workflows/arcade-daily-layout.yml', import.meta.url), 'utf8');
  for (const required of ['tree-production-preservation-release', 'cancel-in-progress: false', '6b16b424867d314cfc833072',
    "artifact.name,'arcade-daily-layout-candidate-'", "artifact.digest,'sha256:'+c.candidateArtifactSHA256",
    "run.head_sha,c.sourceCommit", "assert.equal(run.conclusion,'success')", 'tests/arcade-attendance-forest.test.mjs',
    'tests/arcade-advent-and-next-month.test.mjs', 'tests/arcade-organization.test.mjs']) assert(workflow.includes(required), 'Missing publication gate: ' + required);
});

test('candidate evidence requires real participation order, compact and expanded calendars, locked Winter and UTC rollover', () => {
  const { plan, state, report } = review(); validateBrowserReview(report, plan, state, NOW);
  for (const mutate of [
    r => { r.origin = 'https://tree-token.xyz'; }, r => { r.sourceTree = MAIN; },
    r => { r.checkedAt = '2026-12-01T00:00:00Z'; }, r => { r.viewportWidths = [390]; },
    r => { r.passedScenarioCount = 9; }, r => { r.checks.compactAdvent = false; },
    r => { r.viewports[0].scenarios[0].participation.beforeForest = false; },
    r => { r.viewports[0].scenarios[0].participation.controlsRetained = false; },
    r => { r.viewports[0].scenarios[0].compact.visibleDays.push(8); },
    r => { r.viewports[0].scenarios[0].expanded.visibleDays.pop(); },
    r => { r.viewports[0].scenarios[0].winter.allLocked = false; },
    r => { r.viewports[0].scenarios[0].winter.detailImages = 1; },
    r => { r.viewports[1].scenarios.at(-1).rollover.period = 'christmas'; },
    r => { r.standalonePreview.noAPIRequests = false; },
    r => { r.screenshotRecords.pop(); }, r => { r.screenshots.pop(); },
    r => { r.assetFailures.push({ status: 404 }); }, r => { r.localAssetOverrides = true; },
  ]) { const bad = copy(report); mutate(bad); assert.throws(() => validateBrowserReview(bad, plan, state, NOW)); }
});
