import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { canonical, fingerprint, environmentFor, runtimeFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, fileInventory, publicUploadPath } from './release-stats-market.mjs';
import { apiClient } from './release-sti-purchase.mjs';
import { scopedAPI, validateBackend, functionsConfig,
  storedPlayHTML, assertNewCandidate, activeDeploys, waitForAllBuilds } from './release-arcade-cutoff.mjs';

// Presentation-only Daily layout follow-up. Reuse the reviewed Christmas
// backend/upload guards; existing forest and artwork stay in the live inventory.
import { compareBackend, validateUploadRequirements, validateDeliveredFile } from './release-arcade-christmas.mjs';
export { SITE_ID, ACCOUNT_ID, scopedAPI, assertNewCandidate, activeDeploys, waitForAllBuilds,
  compareBackend, validateUploadRequirements, validateDeliveredFile };
export const CONTROL_FILE = 'production/arcade-daily-layout-publish.json';
export const REVIEW_FILE = 'production/arcade-daily-layout-browser-review.json';
export const REQUIRED_CHANGES = Object.freeze([
  '/scripts/arcade-organization.js', '/scripts/arcade-advent-grove.js',
  '/styles/arcade-organization.css', '/styles/arcade-advent-preview.css',
]);
export const ADDED_PATHS = Object.freeze([]);
export const ARTWORK_PATHS = Object.freeze(Array.from({ length: 31 }, (_, index) =>
  `/assets/arcade-seasonal/christmas-2026/day-${String(index + 1).padStart(2, '0')}.png`));
export const DELIVERY_SOURCES = Object.freeze(Object.fromEntries(REQUIRED_CHANGES.map(path => [path, path.slice(1)])));
export const BASELINE_TARGET_SHA1 = Object.freeze({
  '/scripts/arcade-organization.js': 'ec701e3aa96ace1e2318fa121ce25272af52860b',
  '/scripts/arcade-advent-grove.js': 'c80fe2e3d2252834bcb9eb273a740a109cbcfbdb',
  '/styles/arcade-organization.css': '543270b8c3b042ffcfba6ebe221df0d2fb3520e2',
  '/styles/arcade-advent-preview.css': 'eab5dc980bb8c7048a8f0d6feb19963086d207f0',
});
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const RECORD_DIR = '.netlify/arcade-daily-layout';
const SOURCE_PATHS = [...Object.values(DELIVERY_SOURCES),
  'scripts/release-arcade-daily-layout.mjs', 'scripts/release-arcade-christmas.mjs', 'scripts/release-arcade-cutoff.mjs',
  'scripts/release-preserved-production.mjs', 'scripts/release-stats-market.mjs',
  'scripts/release-sti-purchase.mjs', 'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs',
  'tests/arcade-daily-layout-browser.mjs', 'tests/arcade-daily-layout-release.test.mjs',
  'tests/arcade-advent-and-next-month.test.mjs', 'tests/arcade-attendance-forest.test.mjs', 'tests/arcade-organization.test.mjs',
  '.github/workflows/arcade-daily-layout.yml'];
const sha = (bytes, algorithm = 'sha256') => crypto.createHash(algorithm).update(bytes).digest('hex');
const safeId = value => typeof value === 'string' && /^[a-f0-9]{24}$/.test(value);
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const safeHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const eq = (actual, expected, label) => assert(canonical(actual) === canonical(expected), label + ' changed; stop.');
const sorted = (rows, key) => [...rows].sort((a, b) => a[key].localeCompare(b[key]));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const read = filename => JSON.parse(fs.readFileSync(filename, 'utf8'));
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const originFor = id => { assert(safeId(id)); return `https://${id}--tree-token.netlify.app`; };

export const DAILY_BROWSER_CHECKS = ['participationOrder', 'compactAdvent', 'winterAccess', 'savedSelection',
  'recoveryTruth', 'walletIsolation', 'utcRollover', 'mobileLayout', 'noMissingAssets'];
export const BROWSER_WIDTHS = [320, 390, 1280];
export const BROWSER_SCENARIOS = Object.freeze({
  320: ['daily-layout'],
  390: ['signed-out', 'daily-layout', 'december-recovery', 'wallet-switch', 'utc-rollover'],
  1280: ['signed-out', 'daily-layout', 'december-recovery', 'wallet-switch'],
});
export const SCENARIO_CHECKS = Object.freeze({
  'signed-out': ['participationOrder'],
  'daily-layout': ['participationOrder', 'compactAdvent', 'winterAccess', 'savedSelection'],
  'december-recovery': ['participationOrder', 'recoveryTruth'],
  'wallet-switch': ['participationOrder', 'walletIsolation'],
  'utc-rollover': ['participationOrder', 'utcRollover'],
});
export function validateBrowserReview(report, plan, state, now = Date.now()) {
  assert.equal(report.schemaVersion, 1); assert.equal(report.result, 'passed');
  assert.equal(report.sourceCommit, plan.sourceCommit); assert.equal(report.sourceTree, plan.sourceTree);
  assert.equal(report.candidateId, state.id); assert.equal(report.planSha256, fingerprint(plan));
  assert.equal(report.origin, originFor(state.id));
  for (const name of ['noWalletOrPaymentActions', 'syntheticWalletOnly', 'syntheticDataOnly'])
    assert.equal(report[name], true, 'Isolated read-only browser evidence required: ' + name);
  assert.equal(report.localAssetOverrides, false, 'Browser evidence must use actual candidate assets.');
  const at = Date.parse(report.checkedAt);
  assert(Number.isFinite(at) && at >= Date.parse(state.candidateCreatedAt) && at <= now + 300000 && now - at <= 86400000,
    'Candidate browser review must be current and after candidate creation.');
  eq(report.viewportWidths, BROWSER_WIDTHS, 'Exact compact-phone, phone and desktop widths');
  for (const name of DAILY_BROWSER_CHECKS) assert.equal(report.checks?.[name], true, 'Missing Daily check: ' + name);
  for (const name of ['failures', 'browserErrors', 'assetFailures', 'unexpectedWrites', 'unsupportedAPIReads'])
    assert(Array.isArray(report[name]) && report[name].length === 0, 'Browser review has errors: ' + name);
  const expected = Object.values(BROWSER_SCENARIOS).reduce((sum, scenarios) => sum + scenarios.length, 0);
  for (const key of ['expectedScenarioCount', 'attemptedScenarioCount', 'passedScenarioCount'])
    assert.equal(report[key], expected, 'Incomplete Daily scenarios: ' + key);
  assert(Array.isArray(report.viewports) && report.viewports.length === BROWSER_WIDTHS.length, 'Incomplete viewport evidence.');
  eq(report.viewports.map(view => view.width), BROWSER_WIDTHS, 'Reviewed viewport widths');
  for (const viewport of report.viewports) {
    assert(Array.isArray(viewport.scenarios), 'Missing viewport scenarios.');
    eq(viewport.scenarios.map(item => item.name), BROWSER_SCENARIOS[viewport.width], 'Exact per-viewport Daily scenarios');
    for (const item of viewport.scenarios) {
      assert.equal(item.result, 'passed');
      for (const name of [...SCENARIO_CHECKS[item.name], 'mobileLayout', 'noMissingAssets'])
        assert.equal(item.checks?.[name], true, 'Missing scenario check: ' + name);
      for (const key of ['beforeForest', 'tasksVisible', 'passportVisible', 'upNextVisible', 'controlsRetained', 'uniqueControls'])
        assert.equal(item.participation?.[key], true, 'Participation proof required: ' + key);
    }
    const layout = viewport.scenarios.find(item => item.name === 'daily-layout');
    assert.equal(layout.compact?.period, 'christmas'); assert.equal(layout.compact?.expanded, false);
    eq(layout.compact?.visibleDays, [1, 2, 3, 4, 5, 6, 7], 'Compact current week');
    assert.equal(layout.compact?.winterTabVisible, true); assert.equal(layout.compact?.tabsBeforeGrid, true);
    eq(layout.expanded?.visibleDays, Array.from({ length: 25 }, (_, i) => i + 1), 'Explicit full Christmas calendar');
    assert.equal(layout.expanded?.expanded, true);
    eq(layout.winter?.visibleDays, [26, 27, 28, 29, 30, 31], 'Immediately reachable Winter doors');
    assert.equal(layout.winter?.period, 'winter'); assert.equal(layout.winter?.allLocked, true);
    assert.equal(layout.winter?.allFuture, true); assert.equal(layout.winter?.detailImages, 0);
    assert.equal(layout.savedSelection?.day, 2); assert.equal(layout.savedSelection?.image, ARTWORK_PATHS[1]);
    eq(layout.weekNavigation?.next, [8, 9, 10, 11, 12, 13, 14], 'Next Christmas week');
    eq(layout.weekNavigation?.previous, [1, 2, 3, 4, 5, 6, 7], 'Previous Christmas week');
    assert.equal(layout.keyboardTabs, true);
    for (const kind of ['daily-overview', 'advent-week', 'advent-all25', 'advent-winter']) {
      const name = `${kind}-${viewport.width}.png`, image = report.screenshotRecords?.find(image => image.filename === name);
      assert(image && safeHash(image.sha256) && image.bytes > 0, 'Bound screenshot required: ' + name);
      assert(report.screenshots.includes(name), 'Screenshot missing from visual artifact: ' + name);
    }
  }
  const rollover = report.viewports.find(v => v.width === 390).scenarios.find(s => s.name === 'utc-rollover').rollover;
  assert.equal(rollover?.period, 'winter'); assert.equal(rollover?.detailImages, 0);
  eq(rollover?.visibleDays, [26, 27, 28, 29, 30, 31], 'UTC rollover opens Winter presentation');
  assert.equal(rollover?.allLocked, true); assert.equal(rollover?.count, 25);
  const preview = report.standalonePreview;
  eq(preview, { result: 'passed', width: 390, path: '/play/advent-preview/', origin: report.origin,
    compactCount: 4, expandedCount: 25, winterCount: 6, winterLocked: true,
    revealedCount: 3, recoveredCount: 4, resetCount: 2, noAPIRequests: true }, 'Standalone preview compatibility');
}

export function assembleFiles(baselineFiles, overlays) {
  fileInventory(Object.entries(baselineFiles).map(([path, sha]) => ({ path, sha })));
  assert.equal(overlays.length, REQUIRED_CHANGES.length, 'Exactly the four existing presentation overlays are required.');
  const files = { ...baselineFiles }, sources = {};
  for (const item of overlays) {
    const pathname = publicUploadPath(item.path);
    assert(Object.hasOwn(DELIVERY_SOURCES, pathname), 'Unapproved overlay path.');
    assert(Object.hasOwn(baselineFiles, pathname), 'A reviewed presentation file is missing from the baseline.');
    assert(!Object.hasOwn(sources, pathname), 'Duplicate overlay.');
    assert.equal(item.source, DELIVERY_SOURCES[pathname], 'Unapproved overlay source.');
    assert(/^[a-f0-9]{40}$/.test(item.sha1), 'Invalid overlay SHA1.');
    assert.notEqual(item.sha1, baselineFiles[pathname], 'Every reviewed presentation asset must change.');
    files[pathname] = item.sha1; sources[pathname] = item.source;
  }
  eq(Object.keys(sources).sort(), [...REQUIRED_CHANGES].sort(), 'Complete approved source inventory');
  return { files, sources, changedOriginals: [...REQUIRED_CHANGES].sort(), addedPaths: [] };
}

export function validatePublicationControl(control, action = 'publish-arcade-daily-layout') {
  assert(['publish-arcade-daily-layout', 'audit-arcade-daily-layout'].includes(action), 'Invalid release control action.');
  assert.equal(control.schemaVersion, 1); assert.equal(control.action, action);
  for (const key of ['sourceCommit', 'sourceTree', 'mainCommit']) assert(safeCommit(control[key]), 'Invalid control ' + key);
  for (const key of ['expectedDeploy', 'candidateId']) assert(safeId(control[key]), 'Invalid control ' + key);
  assert.notEqual(control.expectedDeploy, control.candidateId, 'An older deploy cannot be restored.');
  assert(safeHash(control.planSha256), 'Missing reviewed plan digest.');
  for (const key of ['candidateRunId', 'candidateArtifactId']) assert(/^[1-9]\d*$/.test(String(control[key])), 'Invalid ' + key);
  assert(safeHash(control.candidateArtifactSHA256), 'Missing candidate artifact digest.');
  assert.equal(control.browserReview, REVIEW_FILE);
}

export function validateControlCommit(control, { mode, parents, mainTree, changedFiles, message }) {
  validatePublicationControl(control, mode + '-arcade-daily-layout');
  assert.equal(parents.length, 1, 'Use one control commit directly on the reviewed merged main.');
  assert.equal(parents[0], control.mainCommit, 'Control commit is not based on the declared merged main.');
  assert.equal(mainTree, control.sourceTree, 'Merged main differs from reviewed source.');
  eq([...changedFiles].sort(), [CONTROL_FILE, REVIEW_FILE].sort(), 'Only the control and bound browser review JSON');
  assert(message.includes('[skip netlify]') && message.includes('[' + mode + ' arcade daily layout]'), 'Explicit release markers are required.');
}

function assertSource(commit, sourceTree) {
  assert(safeCommit(commit), 'Pin the exact committed source.');
  assert.equal(git('rev-parse', 'HEAD'), commit, 'Checkout differs from reviewed source.');
  assert.equal(git('rev-parse', 'HEAD^{tree}'), sourceTree, 'Source tree changed.');
  assert.equal(git('diff', '--name-only', commit, '--', ...SOURCE_PATHS), '', 'Uncommitted release changes.');
  assert.equal(git('ls-files', '--others', '--exclude-standard', '--', ...SOURCE_PATHS), '', 'Commit all release sources first.');
  for (const filename of SOURCE_PATHS) git('cat-file', '-e', `${commit}:${filename}`);
}
function writeRecord(filename, value, exclusive = false) {
  fs.mkdirSync(path.dirname(filename), { recursive: true });
  const options = { mode: 0o600, ...(exclusive ? { flag: 'wx' } : {}) };
  fs.writeFileSync(filename, JSON.stringify(value, null, 2) + '\n', options);
  fs.writeFileSync(filename + '.sha256', fingerprint(value) + '\n', options);
}
function readRecord(filename) {
  const value = read(filename);
  assert.equal(fs.readFileSync(filename + '.sha256', 'utf8').trim(), fingerprint(value), 'Release record integrity failed.');
  return value;
}
async function inventory(api, id) {
  const rows = [];
  for (let page = 1; page <= 100; page++) {
    const batch = await api(`deploys/${id}/files?per_page=100&page=${page}`);
    assert(Array.isArray(batch), 'Invalid static inventory.'); rows.push(...batch);
    if (batch.length < 100) return fileInventory(rows);
  }
  throw Error('Incomplete static inventory; release refused.');
}
async function protectedEnvironment(api, site) {
  const base = `accounts/${ACCOUNT_ID}/env`, query = `?site_id=${SITE_ID}`;
  const [allSite, siteFunctions, shared, sharedFunctions, snippets] = await Promise.all([
    api(base + query), api(base + query + '&scope=functions'), api(base), api(base + '?scope=functions'), api(`sites/${SITE_ID}/snippets`),
  ]);
  assert(Array.isArray(snippets), 'Missing site snippet configuration.');
  return { ...environmentFor({ site: allSite, siteFunctions, shared, sharedFunctions, buildSettings: site.build_settings }),
    snippetsSha256: fingerprint(snippets) };
}
export function validateBaseline(baseline, expected) {
  assert.equal(baseline.schemaVersion, 1); assert.equal(baseline.siteId, SITE_ID); assert.equal(baseline.accountId, ACCOUNT_ID);
  assert.equal(baseline.deploy.id, expected); runtimeFor(baseline.deploy); validateBackend(baseline.deploy);
  const files = fileInventory(Object.entries(baseline.files).map(([path, sha]) => ({ path, sha })));
  for (const pathname of ['/index.html', '/play/index.html', '/scripts/arcade-monthly.js',
    '/scripts/arcade-season-deadline.js', ...REQUIRED_CHANGES]) assert(files[pathname], 'Incomplete current inventory: ' + pathname);
  for (const [pathname, digest] of Object.entries(BASELINE_TARGET_SHA1)) assert.equal(files[pathname], digest, 'The reviewed Daily baseline asset changed; review current content: ' + pathname);
  for (const pathname of ARTWORK_PATHS) assert(Object.hasOwn(files, pathname), 'Existing Christmas artwork is missing: ' + pathname);
  assert.equal(baseline.playSHA1, files['/play/index.html']);
  assert(baseline.environment?.site?.entries > 0 && safeHash(baseline.environment.snippetsSha256), 'Missing protected configuration evidence.');
  return files;
}
async function assertLiveBaseline(api, baseline) {
  const site = await api(`sites/${SITE_ID}`);
  assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
  assert.equal(site.published_deploy?.id, baseline.deploy.id, 'Production changed; capture and review a new candidate.');
  assert.equal(site.published_deploy.locked, true, 'Current production lock changed.');
  const deploy = await api(`deploys/${baseline.deploy.id}`);
  assert.equal(deploy.state, 'ready'); assert.equal(deploy.locked, true);
  compareBackend(deploy, baseline.deploy);
  eq(await inventory(api, deploy.id), baseline.files, 'Complete current static inventory');
  eq(await protectedEnvironment(api, site), baseline.environment, 'Protected environment/settings/snippets');
}
function overlays() {
  return Object.entries(DELIVERY_SOURCES).map(([publicPath, source]) => {
    const filename = path.join(ROOT, source);
    assert(fs.lstatSync(filename).isFile() && !fs.lstatSync(filename).isSymbolicLink(), 'Regular source file required.');
    const bytes = fs.readFileSync(filename);
    return { path: publicPath, source, sha1: sha(bytes, 'sha1') };
  });
}
async function publicChecks(origin, plan, directory) {
  assert(origin === 'https://tree-token.xyz' || origin === originFor(plan.candidateId), 'Unapproved public check origin.');
  const paths = [...new Set([...Object.keys(plan.sources), '/play/index.html', '/scripts/arcade-monthly.js', '/scripts/arcade-season-deadline.js', '/scripts/arcade-organization.js', '/scripts/arcade-attendance-forest.js'])];
  for (const publicPath of paths) {
    const pathname = publicPath.endsWith('/index.html') ? publicPath.slice(0, -'index.html'.length) : publicPath;
    const response = await fetch(new URL(pathname, origin), { redirect: 'error', signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, 'Public delivery failed: ' + pathname);
    const delivered = Buffer.from(await response.arrayBuffer());
    const bytes = validateDeliveredFile(publicPath, response.headers.get('content-type'), delivered, plan.files[publicPath]);
    if (publicPath === '/play/index.html') assert(bytes.equals(fs.readFileSync(path.join(directory, 'baseline-play.html'))), 'Published HTML changed.');
    if (publicPath === '/scripts/arcade-organization.js') {
      const source = bytes.toString('utf8');
      assert(source.includes("'./arcade-attendance-forest.js'") && source.includes("'./arcade-next-month-unlocks.js'"),
        'The preserved organization module must load attendance and next-month UX.');
    }
  }
  const response = await fetch(origin + '/api/arcade-monthly?action=status', { redirect: 'error', signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 200, 'Monthly public status failed.');
  const status = await response.json();
  assert.equal(status.authenticated, false); assert.equal(status.configuration?.recovery?.price, '20000');
  assert.equal(status.configuration.recovery.amountBaseUnits, '20000000000');
  assert.equal(status.configuration.recovery.cutoffPolicy, 'utc-month-end-v1');
  assert.equal(status.configuration.recovery.cutoffEffectiveMonth, '2026-11');
}
async function verifyCandidate(api, baseline, plan, state, directory) {
  await assertLiveBaseline(api, baseline);
  const deploy = await api(`deploys/${state.id}`);
  assertNewCandidate(state, plan, deploy); assert.equal(deploy.state, 'ready');
  assert(!deploy.published_at, 'Candidate already published; inspect the recorded release.');
  compareBackend(deploy, baseline.deploy);
  eq(await inventory(api, state.id), plan.files, 'Complete candidate static inventory');
  await publicChecks(originFor(state.id), { ...plan, candidateId: state.id }, directory);
  await assertLiveBaseline(api, baseline);
  return deploy;
}
async function verifyPublished(api, baseline, plan, state) {
  const site = await api(`sites/${SITE_ID}`), published = await api(`deploys/${state.id}`);
  assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
  assert.equal(site.published_deploy?.id, state.id); assert.equal(site.published_deploy.locked, true);
  assert.equal(published.state, 'ready'); assert.equal(published.locked, true); assertNewCandidate(state, plan, published);
  assert(published.published_at, 'Candidate has no publication timestamp.');
  compareBackend(published, baseline.deploy);
  eq(await inventory(api, state.id), plan.files, 'Complete published static inventory');
  eq(await protectedEnvironment(api, site), baseline.environment, 'Published protected configuration');
  return published;
}
async function upload(token, id, pathname, bytes) {
  assert(safeId(id) && Object.hasOwn(DELIVERY_SOURCES, pathname), 'Upload outside the reviewed Daily presentation scope.');
  let response;
  try { response = await fetch(`https://api.netlify.com/api/v1/deploys/${id}/files${pathname}`, { method: 'PUT', redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/octet-stream' }, body: bytes, signal: AbortSignal.timeout(45000) }); }
  catch { throw Error('Upload transport failed; inspect this candidate before retrying. Raw details withheld.'); }
  assert(response.ok, `Upload failed (HTTP ${response.status}); raw details withheld.`);
}

export async function main(args = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, strict: true, options: {
    directory: { type: 'string', default: RECORD_DIR }, 'source-commit': { type: 'string' },
    'expected-deploy': { type: 'string' }, 'browser-report': { type: 'string' },
    'expected-candidate': { type: 'string' }, 'main-commit': { type: 'string' },
  } });
  const mode = positionals[0];
  assert(positionals.length === 1 && ['capture', 'plan', 'candidate', 'verify', 'publish', 'audit'].includes(mode), 'Use capture|plan|candidate|verify|publish|audit.');
  const expected = values['expected-deploy'] || process.env.ARCADE_DAILY_LAYOUT_EXPECTED_DEPLOY;
  assert(safeId(expected), 'An explicit expected locked production deployment is required.');
  assert(!process.env.DEBUG && !process.env.NODE_DEBUG, 'Unset debug logging for authenticated release requests.');
  const token = process.env.NETLIFY_AUTH_TOKEN;
  assert(token, 'The existing NETLIFY_AUTH_TOKEN release connection is required.');
  const api = scopedAPI(apiClient(token), mode), directory = path.resolve(ROOT, values.directory);
  const baselinePath = path.join(directory, 'baseline.json'), planPath = path.join(directory, 'plan.json'), statePath = path.join(directory, 'candidate.json');
  if (mode === 'capture') {
    assert(!fs.existsSync(baselinePath), 'Use a fresh capture directory.');
    const site = await api(`sites/${SITE_ID}`), deploy = await api(`deploys/${expected}`);
    assert.equal(site.id, SITE_ID); assert.equal(site.account_id, ACCOUNT_ID);
    assert.equal(site.published_deploy?.id, expected, 'The expected production baseline changed.');
    assert.equal(site.published_deploy.locked, true);
    const files = await inventory(api, expected), environment = await protectedEnvironment(api, site);
    const baseline = { schemaVersion: 1, siteId: SITE_ID, accountId: ACCOUNT_ID, capturedAt: new Date().toISOString(),
      deploy: { id: deploy.id, site_id: deploy.site_id, state: deploy.state, locked: deploy.locked,
        created_at: deploy.created_at, published_at: deploy.published_at, available_functions: deploy.available_functions,
        function_schedules: deploy.function_schedules, ...runtimeFor(deploy) }, files, environment, playSHA1: files['/play/index.html'] };
    validateBaseline(baseline, expected);
    const response = await fetch(originFor(expected) + '/play/', { redirect: 'error', signal: AbortSignal.timeout(30000) });
    assert.equal(response.status, 200, 'Current play HTML unavailable.');
    const html = storedPlayHTML(Buffer.from(await response.arrayBuffer()), baseline.playSHA1);
    for (const pathname of ['/scripts/arcade-organization.js', '/styles/arcade-organization.css']) {
      assert(html.includes(pathname), 'Current HTML does not load the reviewed asset: ' + pathname);
    }
    await assertLiveBaseline(api, baseline);
    fs.mkdirSync(directory, { recursive: true }); fs.writeFileSync(path.join(directory, 'baseline-play.html'), html, { flag: 'wx' });
    writeRecord(baselinePath, baseline, true);
    console.log(JSON.stringify({ mode, productionChanged: false, baselineId: expected, staticFiles: Object.keys(files).length,
      backendRecords: deploy.available_functions.length, schedules: deploy.function_schedules.length }));
    return;
  }
  const baseline = readRecord(baselinePath), baselineFiles = validateBaseline(baseline, expected);
  assert.equal(sha(fs.readFileSync(path.join(directory, 'baseline-play.html')), 'sha1'), baseline.playSHA1, 'Captured HTML integrity failed.');
  let plan;
  if (mode === 'plan') {
    assert(!fs.existsSync(planPath), 'Plan already exists.');
    const sourceCommit = values['source-commit'] || git('rev-parse', 'HEAD'), sourceTree = git('rev-parse', 'HEAD^{tree}');
    assertSource(sourceCommit, sourceTree); await assertLiveBaseline(api, baseline);
    plan = { schemaVersion: 1, siteId: SITE_ID, baselineId: expected, baselineSha256: fingerprint(baseline), baselineCreatedAt: baseline.deploy.created_at,
      createdAt: new Date().toISOString(), sourceCommit, sourceTree, sourceBranch: git('branch', '--show-current'),
      title: `TREE Arcade participation-first Daily layout ${sourceCommit.slice(0, 12)}; preserve current production`, ...assembleFiles(baselineFiles, overlays()) };
    writeRecord(planPath, plan, true);
  } else {
    plan = readRecord(planPath); assert.equal(plan.baselineSha256, fingerprint(baseline)); assert.equal(plan.baselineId, expected);
    assertSource(plan.sourceCommit, plan.sourceTree);
    if (values['source-commit']) assert.equal(values['source-commit'], plan.sourceCommit);
    eq(assembleFiles(baselineFiles, overlays()), { files: plan.files, sources: plan.sources,
      changedOriginals: plan.changedOriginals, addedPaths: plan.addedPaths }, 'Local release sources');
    if (mode !== 'audit') await assertLiveBaseline(api, baseline);
  }
  let state, deploy;
  if (mode === 'candidate') {
    assert(!fs.existsSync(statePath), 'Candidate exists; verify it instead of creating another.');
    const requestStartedAt = new Date().toISOString();
    deploy = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(plan.title)}`, 'POST', { files: plan.files,
      functions: Object.fromEntries(baseline.deploy.available_functions.map(f => [f.n, f.d])),
      functions_config: functionsConfig(baseline.deploy), function_schedules: baseline.deploy.function_schedules,
      draft: false, async: false, branch: baseline.deploy.branch });
    state = { schemaVersion: 1, siteId: SITE_ID, id: deploy.id, baselineId: expected, sourceCommit: plan.sourceCommit,
      planSha256: fingerprint(plan), requestStartedAt, candidateCreatedAt: deploy.created_at,
      technicalVerifiedAt: null, browserReview: null };
    writeRecord(statePath, state, true); assertNewCandidate(state, plan, deploy); validateUploadRequirements(deploy, plan);
    for (const digest of deploy.required) {
      const pathname = [...plan.changedOriginals, ...plan.addedPaths].find(p => plan.files[p] === digest);
      const bytes = fs.readFileSync(path.join(ROOT, plan.sources[pathname])); assert.equal(sha(bytes, 'sha1'), digest);
      await upload(token, state.id, pathname, bytes);
    }
    for (let attempt = 0; attempt < 120; attempt++) {
      deploy = await api(`deploys/${state.id}`);
      if (deploy.state === 'ready') break;
      assert(!['error', 'rejected', 'canceled'].includes(deploy.state), 'Candidate failed; production remains locked.');
      await delay(1000);
    }
  } else if (mode !== 'plan') state = readRecord(statePath);
  if (state) {
    if (values['expected-candidate']) assert.equal(state.id, values['expected-candidate']);
    if (mode === 'audit') {
      assert.equal(values['expected-candidate'], state.id, 'Audit requires the explicit bound candidate ID.');
      deploy = await verifyPublished(api, baseline, plan, state);
      await publicChecks('https://tree-token.xyz', { ...plan, candidateId: state.id }, directory);
      await verifyPublished(api, baseline, plan, state);
      state.lastAuditedAt = new Date().toISOString(); state.publishedAt = deploy.published_at;
    } else {
      deploy = await verifyCandidate(api, baseline, plan, state, directory); state.technicalVerifiedAt = new Date().toISOString();
    }
    if ((mode === 'verify' || mode === 'audit') && values['browser-report']) {
      const report = read(path.resolve(ROOT, values['browser-report'])); validateBrowserReview(report, plan, state);
      state.browserReview = { report, sha256: fingerprint(report) };
    }
    if (mode === 'publish') {
      assert.equal(values['expected-candidate'], state.id, 'Explicit reviewed candidate ID required.');
      assert(state.browserReview, 'Review the ready candidate before publication.');
      assert.equal(state.browserReview.sha256, fingerprint(state.browserReview.report));
      validateBrowserReview(state.browserReview.report, plan, state);
      const mainCommit = values['main-commit']; assert(safeCommit(mainCommit), 'Exact merged main commit required.');
      const assertMain = () => {
        assert.equal(git('ls-remote', '--heads', 'origin', 'refs/heads/main').split(/\s+/)[0], mainCommit, 'Remote main changed.');
        assert.equal(git('rev-parse', `${mainCommit}^{tree}`), plan.sourceTree, 'Main differs from the complete reviewed candidate source tree.');
      };
      assertMain(); await waitForAllBuilds(api, state.id); await assertLiveBaseline(api, baseline);
      const beforeLock = await api(`deploys/${state.id}`);
      assertNewCandidate(state, plan, beforeLock); assert.equal(beforeLock.state, 'ready');
      assert(!beforeLock.published_at, 'Candidate was published while waiting; inspect it before continuing.');
      compareBackend(beforeLock, baseline.deploy);
      eq(await inventory(api, state.id), plan.files, 'Final candidate static inventory');
      assert.equal((await activeDeploys(api, state.id)).length, 0, 'A new queued build blocks publication.');
      assertMain();
      state.publicationRequestedAt = new Date().toISOString(); state.mainCommit = mainCommit; writeRecord(statePath, state);
      // Only the new reviewed candidate can reach this lock/publication request.
      await api(`deploys/${state.id}/lock`, 'POST');
      for (let attempt = 0; attempt < 60; attempt++) {
        const current = await api(`sites/${SITE_ID}`);
        assert([expected, state.id].includes(current.published_deploy?.id), 'Concurrent publication detected.');
        if (current.published_deploy.id === state.id && current.published_deploy.locked === true) break;
        await delay(1000);
      }
      deploy = await verifyPublished(api, baseline, plan, state);
      await publicChecks('https://tree-token.xyz', { ...plan, candidateId: state.id }, directory);
      await verifyPublished(api, baseline, plan, state); state.publishedAt = deploy.published_at;
    }
    writeRecord(statePath, state);
  }
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(), baselineId: expected,
    candidateId: state?.id ?? null, sourceCommit: plan.sourceCommit, sourceTree: plan.sourceTree, planSha256: fingerprint(plan),
    staticFiles: Object.keys(plan.files).length, baselineStaticFiles: Object.keys(baselineFiles).length,
    preservedStaticFiles: Object.keys(baselineFiles).length - plan.changedOriginals.length,
    changedOriginals: plan.changedOriginals, addedPaths: plan.addedPaths, files: plan.files,
    backendRecords: baseline.deploy.available_functions.length, preservedBackendRecords: baseline.deploy.available_functions.length,
    completeBackendSHA256: fingerprint(sorted(baseline.deploy.available_functions, 'n')),
    schedulesPreserved: baseline.deploy.function_schedules.length, protectedConfigurationSHA256: fingerprint(baseline.environment),
    browserReviewSHA256: state?.browserReview?.sha256 ?? null,
    productionChanged: mode === 'publish', publishedCandidateVerified: ['publish', 'audit'].includes(mode),
    productionLocked: true, mainCommit: state?.mainCommit ?? null,
    url: state ? originFor(state.id) + '/play/' : null };
  writeRecord(path.join(directory, 'report.json'), report);
  console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}

