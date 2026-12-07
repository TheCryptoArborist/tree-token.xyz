/** Source-bound isolated UI tests. This is mocked behavior, not a live wallet or mainnet test. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
export const BEHAVIOR_TEST_PATHS = ['tests/tree-swap-preview-ui.test.mjs',
  'tests/tree-main-swap-ui.test.mjs', 'tests/tree-swap-comparison.test.mjs'];
export const REQUIRED_BEHAVIOR_TESTS = [
  'main settled input coalesces into one quote and one unsigned preparation before a single Swap click',
  'main edits cancel an old unsigned comparison and only the latest amount is prepared',
  'main direction and wallet changes cannot revive a cancelled preparation',
  'hidden main tab or panel cancels prepared bytes and performs no scheduled quote work until visible',
  'main failures have two delayed retries then pause, while unattended success also stops',
  'main expiry refreshes checked bytes without signing and a stale click cannot use the old review',
  'main signing freezes automatic refresh and ignores repeated action clicks without mutating its review',
  'main Route dialog is read-only, returns focus and avoids rerendering unchanged comparison data',
  'main confirmed receipt is compact by default and preserves opened proof content across timer renders',
];
export const BEHAVIOR_SOURCE_PATHS = [...BEHAVIOR_TEST_PATHS, 'dapp/swap-preview/app.js',
  'production/normal-swap-static/index.html', 'dapp/swap-main.css', 'dapp/tree-swap-comparison.js',
  'dapp/tree-swap-test.js', 'dapp/tree-gas-routing.js', 'dapp/tree-split-transaction.js',
  'dapp/tree-swap-receipt.js', 'scripts/wallet.js', 'dapp/swap-preview/index.html',
  'dapp/swap-preview/styles.css', 'dapp/v3-workspace.js', 'dapp/styles.css', 'dapp/limit-orders.css',
  'production/sti-purchase-static/index.html',
  'docs/tree-normal-swap-unsigned-acceptance.json', 'package.json', 'package-lock.json',
  'scripts/validate-tree-compact-swap-behavior.mjs'];

export async function behaviorSourceBinding(root, sourceCommit) {
  assert.match(sourceCommit, /^[a-f0-9]{40}$/);
  const sourceFiles = Object.fromEntries(await Promise.all(BEHAVIOR_SOURCE_PATHS.map(async file =>
    [file, sha256(await fs.readFile(path.join(root, file)))])));
  return { sourceCommit, sourceFiles };
}

export function validateBehaviorEvidence(report, binding, { now = Date.now(), fresh = false } = {}) {
  assert.equal(report?.schemaVersion, 1); assert.equal(report.passed, true);
  assert.equal(report.testedOn, 'source-bound-isolated-node-mocks');
  assert.equal(report.sourceCommit, binding.sourceCommit);
  assert.deepEqual(report.sourceFiles, binding.sourceFiles, 'Behavior evidence source bytes differ.');
  assert.deepEqual(report.suites, BEHAVIOR_TEST_PATHS, 'Run the exact scoped UI/comparison suites.');
  assert.equal(report.networkPolicy, 'blocked-outbound-network');
  assert.equal(report.liveWalletTested, false); assert.equal(report.liveTransactionSubmitted, false);
  assert.equal(report.liveMainnetSimulationTested, false);
  const began = Date.parse(report.startedAt), ended = Date.parse(report.completedAt);
  assert(Number.isFinite(began) && Number.isFinite(ended) && ended >= began && ended <= now + 300000);
  assert(ended - began <= 120000, 'Behavior tests exceeded their bounded budget.');
  if (fresh) assert(now - ended <= 30 * 60000, 'Rerun the isolated tests for this source before preparing a candidate.');
  const totals = report.totals;
  assert(totals && Number.isInteger(totals.tests) && totals.tests > 0);
  assert.equal(totals.pass, totals.tests);
  for (const key of ['fail', 'cancelled', 'skipped', 'todo']) assert.equal(totals[key], 0);
  assert(Array.isArray(report.testNames) && report.testNames.length === totals.tests);
  assert(report.testNames.every(name => typeof name === 'string' && name.trim()));
  for (const name of REQUIRED_BEHAVIOR_TESTS)
    assert(report.testNames.includes(name), 'Required behavior test did not pass: ' + name);
  assert.match(report.tapSHA256, /^[a-f0-9]{64}$/);
  return { passed: true, testCount: totals.tests, testedOn: report.testedOn };
}

export async function collectBehaviorEvidence({ root = ROOT, output, sourceCommit } = {}) {
  assert(output, 'Provide --out for the isolated behavior evidence.');
  sourceCommit ||= execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), sourceCommit);
  assert.equal(execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root, encoding: 'utf8' }).trim(), '',
    'Commit the reviewed source before recording exact-source behavior evidence.');
  const binding = await behaviorSourceBinding(root, sourceCommit);
  for (const file of BEHAVIOR_SOURCE_PATHS)
    assert.equal(sha256(execFileSync('git', ['show', `${sourceCommit}:${file}`], { cwd: root })), binding.sourceFiles[file]);
  const startedAt = new Date().toISOString();
  // The existing VM harness supplies synthetic fetch/controller/wallet modules.
  // Block accidental host-network access while those exact committed tests run.
  const guard = `import net from 'node:net'; import dgram from 'node:dgram'; import {syncBuiltinESMExports} from 'node:module';
    const blocked=()=>{throw new Error('Outbound network is prohibited in isolated compact-swap behavior tests');};
    net.Socket.prototype.connect=blocked;net.connect=blocked;net.createConnection=blocked;dgram.createSocket=blocked;
    globalThis.fetch=blocked;globalThis.WebSocket=class {constructor(){blocked();}};syncBuiltinESMExports();`;
  const result = spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(guard),
    '--test', '--test-concurrency=1', '--test-reporter=tap', ...BEHAVIOR_TEST_PATHS],
  { cwd: root, encoding: 'utf8', timeout: 120000, maxBuffer: 8000000, env: { ...process.env, NODE_OPTIONS: '' } });
  const tap = result.stdout || '';
  await fs.mkdir(path.dirname(path.resolve(output)), { recursive: true });
  await fs.writeFile(output.replace(/\.json$/, '') + '.tap', tap + (result.stderr || ''));
  assert.equal(result.status, 0, `Scoped isolated behavior tests failed: ${result.stderr || tap.slice(-5000)}`);
  assert(!result.error, 'Isolated behavior runner failed.');
  const totals = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key => {
    const found = new RegExp(`^# ${key} (\\d+)$`, 'm').exec(tap);
    assert(found, 'Missing TAP summary: ' + key); return [key, Number(found[1])];
  }));
  const testNames = [...tap.matchAll(/^ok \d+ - (.+)$/gm)].map(match => match[1]);
  const report = { schemaVersion: 1, ...binding, testedOn: 'source-bound-isolated-node-mocks',
    startedAt, completedAt: new Date().toISOString(), suites: BEHAVIOR_TEST_PATHS, totals, testNames,
    tapSHA256: sha256(tap), networkPolicy: 'blocked-outbound-network', passed: true,
    liveWalletTested: false, liveTransactionSubmitted: false, liveMainnetSimulationTested: false };
  validateBehaviorEvidence(report, binding, { fresh: true });
  await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ ...report, sourceFiles: undefined, testNames: undefined }, null, 2));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf('--out');
  collectBehaviorEvidence({ output: at < 0 ? null : process.argv[at + 1], sourceCommit: process.env.SOURCE_COMMIT })
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}
