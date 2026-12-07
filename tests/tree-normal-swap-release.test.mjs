import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, ADDED_PATHS, REPLACED_PATHS, PROTECTED_STATIC_PATHS, ORIGINAL_MAIN_SOURCE,
  ORIGINAL_MAIN_SHA1, SOURCE_PATHS, PUBLIC_BUY_PATH, assembleFiles, validateSourceScope,
  existingQuoteFunction, comparePreservedBackend, validateCandidateIdentity, validateBrowserReview,
  validateMainSources, validateReleaseRequest } from '../scripts/release-tree-normal-swap.mjs';

const inventory = JSON.parse(readFileSync(new URL('../production/tree-receipt-preview-release-20261206.json', import.meta.url), 'utf8')).files;
const h = c => c.repeat(40), d = c => c.repeat(64), SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
const overlays = () => Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))]));
const hash = (value, algorithm = 'sha1') => createHash(algorithm).update(value).digest('hex');
function fn(name) { return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-06T22:28:01Z',
  r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024, bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
  ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }], unfamiliarProviderField: { keep: true } }; }
function quoteFunction() { return { ...fn(FUNCTION_NAME), d: CURRENT_QUOTE_DIGEST, s: 2084192, p: 10,
  ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] }; }
function baseline() { return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
  created_at: '2026-12-06T22:28:01Z', available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), quoteFunction()],
  function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }], branch: 'main', context: 'production',
  functions_region: 'cmh', functions_region_overrides: [], database_branch_id: null, blobs_region: 'us-east-2',
  framework: '#static', edge_functions_present: false, server: null, database_migrations: { files: [] } }; }
const pack = () => ({ sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' });
function replacement() { return { ...quoteFunction(), d: pack().sha256, s: pack().bytes, id: d('4'), oid: d('5'),
  a: '987654321098', c: '2026-12-07T01:00:01Z' }; }
function candidate() { return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-07T01:00:01Z',
  title: 'TREE normal swap source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacement()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-07T01:00:01Z',
  requestStartedAt: '2026-12-07T01:00:00Z', baseline: { deploy: baseline() },
  acceptanceEvidence: { finalizedBuy: { digest: 'recorded-existing-buy', poolCount: 4, success: true } } }; }

test('adds one scoped stylesheet and changes only four reviewed files in the current 855-path inventory', () => {
  assert.equal(Object.keys(inventory).length, 855); assert.equal(inventory['/dapp/index.html'], ORIGINAL_MAIN_SHA1);
  const result = assembleFiles(inventory, overlays()); assert.equal(Object.keys(result).length, 856);
  assert.deepEqual(Object.keys(inventory).filter(p => result[p] !== inventory[p]).sort(), [...REPLACED_PATHS].sort());
  assert.deepEqual(Object.keys(result).filter(p => !Object.hasOwn(inventory, p)), ADDED_PATHS);
  for (const p of PROTECTED_STATIC_PATHS) assert.equal(result[p], inventory[p]);
  for (const p of ['/index.html', '/scripts/wallet.js', '/unreviewed.js'])
    assert.throws(() => assembleFiles(inventory, { ...overlays(), [p]: h('a') }), /allowlist/);
  assert.throws(() => assembleFiles({ ...inventory, '/dapp/index.html': h('a') }, overlays()), /reviewed live base/);
  assert.throws(() => assembleFiles({ ...inventory, '/dapp/swap-main.css': h('a') }, overlays()), /already exists/);
  for (const p of REPLACED_PATHS) {
    assert.throws(() => assembleFiles(inventory, { ...overlays(), [p]: inventory[p] }), /must change/);
    const missing = { ...inventory }; delete missing[p]; assert.throws(() => assembleFiles(missing, overlays()));
  }
});

test('scope blocks historical release edits, provider changes, wallet changes and lockfile drift', () => {
  validateSourceScope([...Object.values(DELIVERY_SOURCES), 'netlify/preview-functions/tree-swap-plan.ts',
    'netlify/lib/tree-split-planner.ts', 'tests/tree-wallet-swap-routing.test.ts']);
  for (const p of ['scripts/release-tree-receipt-preview.mjs', 'scripts/release-tree-bounded-buy-preview.mjs',
    'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts', 'scripts/wallet.js',
    'dapp/tree-split-transaction.js', 'dapp/tree-swap-receipt.js', 'package-lock.json', 'netlify.toml', 'index.html'])
    assert.throws(() => validateSourceScope([p]), /outside/);
  assert.equal(new Set(SOURCE_PATHS).size, SOURCE_PATHS.length);
});

test('every unrelated backend/provider field and every schedule remain exact', () => {
  assert.deepEqual(existingQuoteFunction(baseline()), quoteFunction());
  comparePreservedBackend(candidate(), baseline(), quoteFunction(), pack());
  for (const mutate of [c => c.available_functions[0].id = d('4'), c => c.available_functions[0].unfamiliarProviderField.keep = false,
    c => c.available_functions.pop(), c => c.available_functions.push(fn('extra')),
    c => c.available_functions[2].d = CURRENT_QUOTE_DIGEST, c => c.available_functions[2].s++,
    c => c.available_functions[2].m = 2048, c => c.available_functions[2].r = 'nodejs22.x',
    c => c.available_functions[2].ro[0].p = '/api/*', c => c.function_schedules[0].cron = '* * * * *',
    c => c.context = 'deploy-preview', c => c.blobs_region = 'us-west-2']) {
    const actual = candidate(); mutate(actual); assert.throws(() => comparePreservedBackend(actual, baseline(), quoteFunction(), pack()));
  }
  const changed = candidate(); changed.available_functions[2].id = d('6');
  assert.throws(() => comparePreservedBackend(changed, baseline(), quoteFunction(), pack(), replacement()), /Pinned complete/);
});

test('candidate identity cannot restore a historical deploy or substitute different source', () => {
  validateCandidateIdentity(candidate(), state(), SOURCE);
  assert.throws(() => validateCandidateIdentity(candidate(), { ...state(), id: REVIEWED_BASELINE }, SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), commit_ref: h('b') }, state(), SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), title: 'another release' }, state(), SOURCE));
});

test('normal main HTML preserves every byte outside the swap section and two approved entry tags', () => {
  const original = readFileSync(new URL('../' + ORIGINAL_MAIN_SOURCE, import.meta.url));
  const changed = readFileSync(new URL('../production/normal-swap-static/index.html', import.meta.url));
  const app = readFileSync(new URL('../dapp/swap-preview/app.js', import.meta.url), 'utf8');
  const controller = readFileSync(new URL('../dapp/tree-swap-test.js', import.meta.url), 'utf8');
  const gas = readFileSync(new URL('../dapp/tree-gas-routing.js', import.meta.url), 'utf8');
  validateMainSources(original, changed, app, controller, gas);
  assert.throws(() => validateMainSources(Buffer.from('old root snapshot'), changed, app, controller, gas), /Wrong source/);
  assert.throws(() => validateMainSources(original, Buffer.from(changed.toString().replace('<main>', '<main data-change="1">')), app, controller, gas), /Bytes before/);
  assert.throws(() => validateMainSources(original, Buffer.from(changed.toString().replace('</body>', '<script>unapproved()</script></body>')), app, controller, gas), /Bytes after/);
});

test('publication accepts only exact candidate review with mobile and desktop evidence', () => {
  const review = { validated: true, candidateId: CANDIDATE, sourceCommit: SOURCE, origin: `https://${CANDIDATE}--tree-token.netlify.app`,
    mainPath: PUBLIC_BUY_PATH, checkedAt: '2026-12-07T01:02:00Z', viewportWidths: [375, 1200],
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'normalBuyQuote', 'normalSellQuote', 'fourRequiredPools',
      'aftermathOptional', 'noRouteSelectors', 'routeDetails', 'gasDisclosure', 'separateWalletApproval',
      'canonicalExecutionGate', 'previewScopeUnchanged', 'otherMainSectionsPreserved', 'mobileLayout'].map(k => [k, true])),
    receiptRecovery: { testedOn: 'source-bound-read-only-acceptance', sourceCommit: SOURCE, digest: 'recorded-existing-buy', poolCount: 4 },
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-07T01:03:00Z'); validateBrowserReview(review, state(), now);
  for (const key of Object.keys(review.checks)) {
    const bad = structuredClone(review); bad.checks[key] = false; assert.throws(() => validateBrowserReview(bad, state(), now));
  }
  for (const patch of [{ origin: 'https://tree-token.xyz' }, { candidateId: REVIEWED_BASELINE }, { sourceCommit: h('b') },
    { viewportWidths: [1200] }, { signatureRequested: true }, { walletConnected: true }])
    assert.throws(() => validateBrowserReview({ ...review, ...patch }, state(), now));
  for (const patch of [{ testedOn: 'user-browser-cache' }, { sourceCommit: h('b') }, { digest: 'another-transaction' }, { poolCount: 1 }])
    assert.throws(() => validateBrowserReview({ ...review, receiptRecovery: { ...review.receiptRecovery, ...patch } }, state(), now));
});

test('release phase mutation guards permit only exact static bytes, one prepared package and the new-candidate lock', () => {
  const bytes = Buffer.from('reviewed static'), archive = Buffer.from('reviewed ZIP');
  const args = { mode: 'candidate', stateId: CANDIDATE, overlays: { '/dapp/swap-main.css': hash(bytes) }, packageSHA256: hash(archive, 'sha256') };
  validateReleaseRequest({ ...args, endpoint: `deploys/${CANDIDATE}/files/dapp/swap-main.css`, method: 'PUT', binary: true, body: bytes });
  validateReleaseRequest({ ...args, endpoint: `deploys/${CANDIDATE}/functions/tree-swap-plan?runtime=nodejs24.x&invocation_mode=stream`, method: 'PUT', binary: true, body: archive });
  validateReleaseRequest({ ...args, mode: 'publish', endpoint: `deploys/${CANDIDATE}/lock`, method: 'POST' });
  for (const mode of ['publish', 'audit', 'verify'])
    assert.throws(() => validateReleaseRequest({ ...args, mode, endpoint: `deploys/${CANDIDATE}/files/dapp/swap-main.css`, method: 'PUT', binary: true, body: bytes }));
  for (const endpoint of [`deploys/${REVIEWED_BASELINE}/lock`, `deploys/${CANDIDATE}/unlock`, `sites/${SITE_ID}/restore`, `sites/${SITE_ID}`])
    assert.throws(() => validateReleaseRequest({ ...args, mode: 'publish', endpoint, method: 'POST' }));
  assert.throws(() => validateReleaseRequest({ ...args, endpoint: `deploys/${CANDIDATE}/files/dapp/swap-main.css`, method: 'PUT', binary: true, body: Buffer.from('changed') }));
});
