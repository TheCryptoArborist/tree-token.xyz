// Expand TREE aggregation and simulation while retaining the approved test scope.
// Preserve every unrelated production object and upload only the verified
// replacement preview quote package. Never rebuild unrelated functions or the root snapshot.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint, environmentFor } from './release-preserved-production.mjs';
import { SITE_ID, ACCOUNT_ID, validateBackend, compareBackend, functionsConfig,
  activeDeploys, waitForAllBuilds, storedPlayHTML } from './release-arcade-cutoff.mjs';
import { PACKAGE_SOURCE_PATHS, PROTECTED_SOURCE_COMMIT, readPreparedPackage } from './package-tree-broad-swap-preview.mjs';

export { SITE_ID, ACCOUNT_ID };
export const REVIEWED_BASELINE = '6b138ed86bb695eaf2d5a5d7';
export const FUNCTION_NAME = 'tree-swap-plan';
export const CURRENT_QUOTE_DIGEST = '8b5f304bfe480b53c247b1dd0eaa8178ba18fbf080dcaf0bfe905acd0908e797';
export const API_PATH = '/api/tree-swap-plan';
export const PUBLIC_PATH = '/dapp/swap-preview/';
export const REVIEW_PATH = 'docs/tree-broad-swap-preview-validation.json';
export const DELIVERY_SOURCES = {
  '/dapp/swap-preview/index.html': 'dapp/swap-preview/index.html',
  '/dapp/swap-preview/app.js': 'dapp/swap-preview/app.js',
  '/dapp/swap-preview/styles.css': 'dapp/swap-preview/styles.css',
  '/dapp/tree-split-transaction.js': 'dapp/tree-split-transaction.js',
  '/dapp/tree-swap-test.js': 'dapp/tree-swap-test.js',
};
export const REPLACED_PATHS = Object.keys(DELIVERY_SOURCES);
export const REQUIRED_REPLACED_PATHS = ['/dapp/swap-preview/app.js', '/dapp/tree-split-transaction.js', '/dapp/tree-swap-test.js'];
export const ADDED_PATHS = [];
const FEATURE_TESTS = ['tests/tree-broad-aggregation.test.ts', 'tests/tree-automatic-routing.test.ts',
  'tests/tree-split-planner.test.ts', 'tests/tree-wallet-test-routing.test.ts', 'tests/tree-swap-test.test.mjs',
  'tests/tree-swap-preview-ui.test.mjs', 'tests/tree-split-transaction.test.mjs',
  'tests/tree-split-quote-provider.test.ts', 'tests/tree-external-swap-quotes.test.ts'];
const TOOLING_SOURCES = ['scripts/package-tree-broad-swap-preview.mjs', 'scripts/release-tree-broad-swap-preview.mjs',
  'scripts/tree-broad-swap-preview-control.mjs', 'tests/tree-broad-swap-preview-release.test.mjs',
  'tests/tree-broad-swap-preview-package.test.mjs', 'tests/tree-broad-swap-preview-control.test.mjs',
  '.github/workflows/tree-broad-swap-preview.yml'];
export const APPROVED_CHANGE_PATHS = [...Object.values(DELIVERY_SOURCES),
  'netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts', 'netlify/lib/tree-split-types.ts',
  'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts',
  ...FEATURE_TESTS, ...TOOLING_SOURCES, 'scripts/validate-tree-broad-swap.mjs',
  '.github/workflows/verify-tree-swap-preview.yml',
  'docs/tree-broad-swap-validation-20261204.json', 'docs/tree-broad-swap-preview.md', 'docs/tree-wallet-test-preview.md',
  'docs/tree-auto-swap-preview.md', 'docs/tree-swap-preview.md'];
export const SOURCE_PATHS = [...Object.values(DELIVERY_SOURCES), ...PACKAGE_SOURCE_PATHS,
  ...FEATURE_TESTS, ...TOOLING_SOURCES, 'scripts/wallet.js',
  'scripts/validate-tree-broad-swap.mjs', 'scripts/build-feature-preview.mjs', 'docs/tree-broad-swap-validation-20261204.json',
  '.github/workflows/verify-tree-swap-preview.yml',
  'scripts/release-arcade-cutoff.mjs', 'scripts/release-preserved-production.mjs',
  'scripts/release-stats-market.mjs', 'scripts/release-sti-purchase.mjs',
  'scripts/stats-market-delivery.mjs', 'scripts/sti-purchase-delivery.mjs'];

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const DIRECTORY = path.join(ROOT, '.netlify/tree-broad-swap-preview');
const HTML_PATH = '/dapp/swap-preview/index.html';
const CHANGED_PATHS = Object.keys(DELIVERY_SOURCES);
const DEPENDENCIES = ['/scripts/wallet.js', '/assets/tree-command-logo-v2-512.png',
  '/assets/sui-token.svg', '/assets/tree-token.png', '/dapp/tree-split-transaction.js'];
const SUI = '0x2::sui::SUI';
const TREE = '0x6c5a609f6d0288523ce4a6ed87d19ae127f62073ab75fd9b0b1c9b455d4895cf::tree::TREE';
const TURBOS_TREE_POOL = '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee';
export const WALLET_TEST_EXECUTION = Object.freeze({ id: 'tree-sell-10000-v1', chain: 'sui:mainnet',
  amountIn: '10000000000', requiredPool: '0x2ebaff75b8745896404085babb9ef3a77ccbb6c7d3f4db31626cefff04f7f355',
  requiresWalletApproval: true });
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

export function validateSourceScope(changedPaths) {
  assert(Array.isArray(changedPaths), 'Missing source-change inventory.');
  for (const p of changedPaths) assert(APPROVED_CHANGE_PATHS.includes(p), 'Source change outside this preview scope: ' + p);
}

export function assembleFiles(baseline, overlays) {
  validateInventory(baseline); validateInventory(overlays);
  assert(baseline['/index.html'] && baseline['/dapp/index.html'], 'Current website entries are missing.');
  for (const p of DEPENDENCIES) assert(baseline[p], 'Existing preview dependency is missing: ' + p);
  same(Object.keys(overlays).sort(), [...CHANGED_PATHS].sort(), 'Exact broad-preview replacement allowlist');
  for (const p of REPLACED_PATHS) {
    assert(Object.hasOwn(baseline, p), 'An existing preview file is missing: ' + p);
  }
  for (const p of REQUIRED_REPLACED_PATHS) assert.notEqual(overlays[p], baseline[p], 'Required broad-routing implementation must change: ' + p);
  const files = { ...baseline, ...overlays };
  validateInventory(files);
  same(Object.keys(files).sort(), Object.keys(baseline).sort(), 'Every existing static path, with no additions or removals');
  for (const p of Object.keys(baseline).filter(p => files[p] !== baseline[p]))
    assert(REPLACED_PATHS.includes(p), 'Unapproved static replacement: ' + p);
  return files;
}

export function validatePreviewSources(html, app, execution, builder) {
  assert(/id=["']routeDetails["']/.test(html), 'The preview must retain optional route details.');
  assert(!/<select\b|type=["']radio["']|name=["']routePolicy["']|id=["']comparisonRows["']/i.test(html), 'Route-selection controls are outside automatic-preview scope.');
  for (const id of ['testReview', 'approveSwapButton', 'cancelReviewButton', 'checkSwapButton', 'testDigest'])
    assert(new RegExp('id=["\\\']' + id + '["\\\']').test(html), 'Missing explicit test review or recovery control: ' + id);
  assert(/(?:from\s*['"]\.\.\/tree-swap-test\.js['"]|import\(\s*['"]\/dapp\/tree-swap-test\.js['"]\s*\))/.test(app),
    'The test UI must use only the scoped execution module.');
  assert(/createTreeSwapTestController/.test(app), 'The reviewed execution controller is required.');
  assert(/const\s+TEST_ORIGIN\s*=\s*['"]https:\/\/tree-token\.xyz['"]/.test(app)
    && /window\.location\?\.origin\s*===\s*TEST_ORIGIN/.test(app), 'The test UI must compare the exact canonical origin.');
  assert(/approveSwapButton\.addEventListener\(\s*['"]click['"]\s*,\s*approveTestSwap\s*\)/.test(app),
    'Wallet approval requires its own explicit user click.');
  assert(!/\bsignAndExecuteTransaction(?:Block)?\s*\(|\bsignTransaction\s*\(|\bexecuteTransaction(?:Block)?\s*\(|\bsendTransaction\s*\(/.test(app),
    'Signing and submission must remain inside the tested, scoped controller.');
  assert(typeof execution === 'string' && execution.includes('https://tree-token.xyz'), 'An exact canonical-origin guard is required.');
  for (const name of ['createTreeSwapTestController', 'validateWalletTestQuote', 'walletTestEligibility',
    'TREE_WALLET_TEST_POLICY', 'TREE_WALLET_TEST_EXECUTION', 'TREE_SWAP_TEST_STORAGE_KEY'])
    assert(new RegExp('\\b' + name + '\\b').test(execution), 'Missing reviewed test-controller contract: ' + name);
  assert(!/\b(?:signAndExecuteTransaction(?:Block)?|executeTransactionBlock|sendTransaction|eth_sendTransaction)\s*\(/.test(execution),
    'The narrow test must use the reviewed sign-only and exact-byte submission path.');
  assert(typeof builder === 'string' && /export\s+const\s+TREE_SPLIT_MAX_ROUTES\s*=\s*6\b/.test(builder),
    'The reviewed transaction builder must support up to six routes.');
  assert(/\bTREE_SPLIT_MAX_ROUTES\b/.test(execution), 'The controller must share the reviewed route bound.');
  // These are scope checks; behavioral guarantees come from the source-bound
  // controller/UI tests and actual browser review, not from string matching.
}

export function existingQuoteFunction(baseline) {
  const found = baseline.available_functions.filter(f => f.n === FUNCTION_NAME);
  assert.equal(found.length, 1, 'Exactly one existing preview quote function is required.');
  assert.equal(found[0].d, CURRENT_QUOTE_DIGEST, 'The captured quote baseline differs from the reviewed deployment.');
  assert.equal(found[0].r, 'nodejs24.x'); assert.equal(found[0].im, 'stream');
  same(found[0].ro, [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }], 'Existing quote route');
  assert(!baseline.function_schedules.some(s => s.name === FUNCTION_NAME), 'A quote endpoint must not be scheduled.');
  return found[0];
}

export function comparePreservedBackend(actual, baseline, referenceFunction, pack, pinnedNewRecord) {
  validateBackend(actual); validateBackend(baseline); existingQuoteFunction(baseline);
  assert.equal(actual.available_functions.length, baseline.available_functions.length, 'The function inventory must retain exactly the same names.');
  same(referenceFunction, existingQuoteFunction(baseline), 'Captured quote reference');
  assert.notEqual(pack.sha256, referenceFunction.d, 'The reviewed broad quote package must replace the old package.');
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
  same(sorted(preserved, 'n'), sorted(baseline.available_functions.filter(f => f.n !== FUNCTION_NAME), 'n'), 'Every unrelated complete function record');
  compareBackend({ ...actual, available_functions: actual.available_functions.map(f => f.n === FUNCTION_NAME ? referenceFunction : f) }, baseline);
  same(sorted(actual.function_schedules, 'name'), sorted(baseline.function_schedules, 'name'), 'Every existing schedule');
  return structuredClone(addedRecord);
}

export function validateUploadRequirements(deploy, overlays, pack, baselineFiles) {
  for (const key of ['required', 'required_functions', 'required_edge_functions', 'required_server']) {
    assert(Array.isArray(deploy[key]), 'Missing upload inventory: ' + key);
    assert.equal(new Set(deploy[key]).size, deploy[key].length, 'Duplicate upload requirement.');
  }
  for (const key of ['required_edge_functions', 'required_server'])
    assert.equal(deploy[key].length, 0, 'Uploads forbidden: ' + key);
  assert(pack && /^[a-f0-9]{64}$/.test(pack.sha256), 'Prepared quote archive is required.');
  assert(deploy.required_functions.length <= 1 && deploy.required_functions.every(hash => hash === pack.sha256),
    'Only the prepared new quote function may require upload.');
  validateInventory(baselineFiles);
  const allowed = new Set(Object.entries(overlays).filter(([p, digest]) => baselineFiles[p] !== digest).map(([, digest]) => digest));
  assert(deploy.required.every(hash => allowed.has(hash)), 'An unchanged or unapproved static file was requested for upload.');
}

export function validateCandidateIdentity(deploy, state, sourceCommit) {
  assert(safeId(state.id) && state.id !== REVIEWED_BASELINE, 'Only the new preserved candidate may be published.');
  assert.equal(deploy.id, state.id); assert.equal(deploy.site_id, SITE_ID);
  assert.equal(deploy.created_at, state.createdAt);
  assert.equal(deploy.title, `TREE broad swap preview source ${sourceCommit}`);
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
  for (const key of ['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors', 'routeDetails', 'canonicalExecutionGate', 'noSwapSubmission'])
    assert.equal(review.checks?.[key], true, 'Missing actual candidate browser check: ' + key);
  assert.equal(review.walletConnected, false); assert.equal(review.signatureRequested, false); assert.equal(review.swapSubmitted, false);
  assert(Array.isArray(review.errors) && review.errors.length === 0, 'Candidate browser review contains application errors.');
}

export function validateAutomaticQuote(quote, request, now = Date.now()) {
  assert.equal(quote.schemaVersion, 2); assert.equal(quote.mode, 'automatic'); assert.equal(quote.status, 'ok');
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Automatic quote request mismatch: ' + key);
  const expectedPolicy = { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
    maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true };
  same(quote.policy, expectedPolicy, 'Fixed automatic visibility policy');
  const plan = quote.selectedPlan;
  assert(plan && BigInt(plan.amountOut) > 0n && BigInt(plan.minAmountOut) > 0n, 'No usable automatic quote was returned.');
  assert.equal(plan.amountIn, request.amountIn); assert.equal(plan.tokenIn, request.tokenIn); assert.equal(plan.tokenOut, request.tokenOut);
  assert.equal(plan.minVisibleBps, 500);
  const allocation = validateRouteAllocation(plan, request);
  assert.equal(plan.visibleAmountIn, allocation.visibleInput.toString(), 'Automatic visible-input accounting differs.');
  assert(allocation.visibleInput * 10000n >= BigInt(request.amountIn) * 500n, 'Automatic quote does not meet the visibility floor.');
  assert(allocation.meaningfulSui >= 10000000n, 'Automatic quote does not meet the absolute visibility floor.');
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  assert(BigInt(quote.baselineAmountOut) > 0n && BigInt(plan.amountOut) * 10000n >= BigInt(quote.baselineAmountOut) * 9950n,
    'Automatic quote exceeds the output-loss limit.');
  assert(Number.isFinite(Date.parse(quote.expiresAt)) && Date.parse(quote.expiresAt) > now, 'Automatic quote expired during verification.');
  assert.equal(plan.expiresAt, quote.expiresAt);
  return { amountOut: plan.amountOut, minAmountOut: plan.minAmountOut, visibleAmountIn: plan.visibleAmountIn,
    policyId: quote.policy.id, selectedRoutes: plan.legs.length, maxParallelLegs: quote.search.maxParallelLegs,
    generatedAt: quote.generatedAt, expiresAt: quote.expiresAt };
}

export function validateRouteAllocation(plan, request, minimumRoutes = 1) {
  assert(Array.isArray(plan.legs) && plan.legs.length >= minimumRoutes && plan.legs.length <= 6,
    'The reviewed allocation must use between the required minimum and six complete routes.');
  assert.equal(plan.type, plan.legs.length === 1 ? 'direct' : 'split');
  let amountIn = 0n, amountOut = 0n, minAmountOut = 0n, cetusInput = 0n, cetusOutput = 0n, visibleInput = 0n, meaningfulSui = 0n;
  const usedPools = new Set();
  for (const leg of plan.legs) {
    assert.equal(leg.tokenIn, request.tokenIn); assert.equal(leg.tokenOut, request.tokenOut);
    assert(BigInt(leg.amountIn) > 0n && BigInt(leg.amountOut) > 0n && BigInt(leg.minAmountOut) > 0n);
    assert(BigInt(leg.minAmountOut) <= BigInt(leg.amountOut));
    assert(Array.isArray(leg.poolIds) && leg.poolIds.length > 0, 'Missing complete-route pools.');
    for (const pool of leg.poolIds) {
      assert.equal(typeof pool, 'string'); const key = pool.toLowerCase();
      assert(!usedPools.has(key), 'The allocation reuses a liquidity pool.'); usedPools.add(key);
    }
    amountIn += BigInt(leg.amountIn); amountOut += BigInt(leg.amountOut); minAmountOut += BigInt(leg.minAmountOut);
    const cetus = leg.type === 'direct' && leg.venue === 'cetus' && leg.pairId === WALLET_TEST_EXECUTION.requiredPool;
    const turbos = leg.type === 'direct' && leg.venue === 'turbos' && leg.pairId === TURBOS_TREE_POOL;
    if (cetus || turbos) {
      same(leg.poolIds, [leg.pairId], 'Exact direct indexed TREE/SUI pool');
      visibleInput += BigInt(leg.amountIn);
      meaningfulSui += BigInt(request.tokenIn === SUI ? leg.amountIn : leg.amountOut);
    }
    if (cetus) { cetusInput += BigInt(leg.amountIn); cetusOutput += BigInt(leg.amountOut); }
  }
  assert.equal(amountIn.toString(), request.amountIn); assert.equal(amountOut.toString(), plan.amountOut);
  assert.equal(minAmountOut.toString(), plan.minAmountOut);
  return { amountIn, amountOut, minAmountOut, cetusInput, cetusOutput, visibleInput, meaningfulSui };
}

export function validateWalletTestQuote(quote, now = Date.now()) {
  assert.equal(quote.schemaVersion, 3); assert.equal(quote.mode, 'wallet-test'); assert.equal(quote.status, 'ok');
  const request = { tokenIn: TREE, tokenOut: SUI, amountIn: WALLET_TEST_EXECUTION.amountIn };
  for (const [key, value] of Object.entries(request)) assert.equal(quote[key], value, 'Wallet-test request mismatch: ' + key);
  assert.equal(quote.decimalsIn, 6); assert.equal(quote.decimalsOut, 9); assert.equal(quote.slippageBps, 100);
  same(quote.execution, WALLET_TEST_EXECUTION, 'Exact wallet-approved small-test execution contract');
  same(quote.policy, { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000',
    maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: false }, 'Fixed wallet-test visibility policy');
  const plan = quote.selectedPlan;
  assert(plan && plan.type === 'split', 'The wallet test requires a split allocation.');
  for (const [key, value] of Object.entries(request)) assert.equal(plan[key], value, 'Wallet-test plan mismatch: ' + key);
  assert.equal(plan.slippageBps, 100); assert.equal(plan.minVisibleBps, 500);
  assert(BigInt(plan.amountOut) > 0n && BigInt(plan.minAmountOut) > 0n && BigInt(plan.minAmountOut) <= BigInt(plan.amountOut));
  assert(BigInt(quote.baselineAmountOut) > 0n && BigInt(plan.amountOut) * 10000n >= BigInt(quote.baselineAmountOut) * 9950n,
    'The wallet-test quote exceeds the fixed pre-gas output-loss limit.');
  const { amountIn, cetusInput, cetusOutput, visibleInput, meaningfulSui } = validateRouteAllocation(plan, request, 2);
  assert(cetusInput * 10000n >= amountIn * 500n, 'The small test requires at least 5% input through direct Cetus TREE/SUI.');
  assert(cetusOutput >= 10000000n, 'The small test requires at least 0.01 SUI from its direct Cetus route.');
  assert(meaningfulSui >= 10000000n, 'The small test requires meaningful indexed TREE/SUI output.');
  assert.equal(plan.visibleAmountIn, visibleInput.toString(), 'Invalid visible input accounting.');
  assert.equal(quote.search?.maxParallelLegs, 6); assert.equal(quote.search?.globalOptimumClaimed, false);
  const generatedAt = Date.parse(quote.generatedAt), expiresAt = Date.parse(quote.expiresAt);
  assert(Number.isFinite(generatedAt) && Number.isFinite(expiresAt) && generatedAt <= now + 1000
    && expiresAt > now && expiresAt <= generatedAt + 30000, 'The small-test quote must be fresh.');
  assert.equal(plan.generatedAt, quote.generatedAt); assert.equal(plan.expiresAt, quote.expiresAt);
  return { ...request, amountOut: plan.amountOut, minAmountOut: plan.minAmountOut,
    cetusAmountIn: cetusInput.toString(), cetusAmountOut: cetusOutput.toString(), executionId: quote.execution.id,
    selectedRoutes: plan.legs.length, maxParallelLegs: quote.search.maxParallelLegs,
    generatedAt: quote.generatedAt, expiresAt: quote.expiresAt, quoteOnly: true };
}

// Retry only read-only requests, including failures while consuming the body.
// A POST/PUT may have succeeded even if its response was lost, so no mutation
// is retried automatically. Callers must inspect the resulting deployment.
export async function requestBytes(url, options = {}, fetchImpl = globalThis.fetch, pauseImpl = pause) {
  const { timeoutMs = 45000, ...fetchOptions } = options;
  const method = fetchOptions.method || 'GET', attempts = method === 'GET' ? 3 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let response, bytes;
    try {
      response = await fetchImpl(url, { ...fetchOptions, method, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
      bytes = Buffer.from(await response.arrayBuffer());
    } catch {
      if (method !== 'GET' || attempt + 1 >= attempts) throw Error('Network request failed; raw details withheld. Inspect deployment state before retrying a mutation.');
      await pauseImpl(250 * (attempt + 1)); continue;
    }
    if (method === 'GET' && [408, 429, 500, 502, 503, 504].includes(response.status) && attempt + 1 < attempts) {
      await pauseImpl(250 * (attempt + 1)); continue;
    }
    return { status: response.status, ok: response.ok, headers: response.headers, bytes };
  }
  throw Error('Bounded read attempts were exhausted.');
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
  validateSourceScope(git('diff', '--name-only', PROTECTED_SOURCE_COMMIT, sourceCommit).split('\n').filter(Boolean));
  const sourceSHA256 = await sourceFingerprint();
  const prepared = await readPreparedPackage(sourceCommit);
  const changes = Object.fromEntries(await Promise.all(Object.entries(DELIVERY_SOURCES).map(async ([p, source]) => {
    const file = path.join(ROOT, source), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular committed preview sources are required.');
    return [p, await fs.readFile(file)];
  })));
  const overlays = Object.fromEntries(Object.entries(changes).map(([p, bytes]) => [p, sha(bytes)]));
  validatePreviewSources(changes[HTML_PATH].toString('utf8'), changes['/dapp/swap-preview/app.js'].toString('utf8'),
    changes['/dapp/tree-swap-test.js'].toString('utf8'), changes['/dapp/tree-split-transaction.js'].toString('utf8'));
  let state;

  async function api(endpoint, method = 'GET', body, binary = false) {
    const create = mode === 'candidate' && method === 'POST' && endpoint.startsWith(`sites/${SITE_ID}/deploys?title=`);
    const upload = mode === 'candidate' && method === 'PUT' && state && CHANGED_PATHS.some(p =>
      state.overlays[p] !== state.baseline.files[p] && endpoint === `deploys/${state.id}/files/${p.slice(1)}`);
    const functionUpload = mode === 'candidate' && method === 'PUT' && state &&
      endpoint === `deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream` &&
      binary === true && Buffer.isBuffer(body) && sha(body, 'sha256') === prepared.manifest.sha256;
    const lock = mode === 'publish' && method === 'POST' && state && endpoint === `deploys/${state.id}/lock`;
    assert(method === 'GET' || create || upload || functionUpload || lock, 'Remote mutation is outside this release phase.');
    assert(/^(sites|deploys|accounts)\//.test(endpoint) && !endpoint.includes('..'), 'Invalid API endpoint.');
    const response = await requestBytes('https://api.netlify.com/api/v1/' + endpoint, {
      method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': binary ? 'application/octet-stream' : 'application/json' },
      body: body === undefined ? undefined : binary ? body : JSON.stringify(body),
    });
    assert(response.ok, `Netlify ${method} failed (HTTP ${response.status}); raw details withheld.`);
    try { return JSON.parse(response.bytes.toString('utf8')); }
    catch { throw Error('Invalid Netlify response JSON; raw details withheld.'); }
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
  async function getPublic(origin, pathname) {
    assert(origin === 'https://tree-token.xyz' || origin === originFor(state.id), 'Unapproved public check origin.');
    return requestBytes(new URL(pathname, origin), { method: 'GET', timeoutMs: 30000, headers: { 'Cache-Control': 'no-cache' } });
  }
  async function verifyDelivery(origin) {
    for (const [p, digest] of Object.entries(overlays)) {
      const pathname = p === HTML_PATH ? PUBLIC_PATH : p;
      const response = await getPublic(origin, pathname);
      assert.equal(response.status, 200, 'Preview delivery failed: ' + pathname);
      const type = response.headers.get('content-type') || '';
      assert(p.endsWith('.js') ? /javascript|ecmascript/i.test(type) : p.endsWith('.css') ? /text\/css/i.test(type) : /text\/html/i.test(type), 'Unexpected preview content type.');
      const bytes = response.bytes;
      assert.equal(sha(p === HTML_PATH ? storedPlayHTML(bytes, digest) : bytes), digest, 'Served preview bytes differ: ' + p);
    }
    for (const protectedPath of ['/scripts/wallet.js']) {
      const delivered = await getPublic(origin, protectedPath);
      assert.equal(delivered.status, 200); assert.equal(sha(delivered.bytes), state.baseline.files[protectedPath], 'Protected shared wallet bytes changed: ' + protectedPath);
    }
    const invalid = await getPublic(origin, API_PATH + '?tokenIn=invalid&tokenOut=invalid&amountIn=1');
    assert.equal(invalid.status, 400, 'Invalid quote requests must fail closed.');
    const invalidBody = JSON.parse(invalid.bytes.toString('utf8')); assert.equal(invalidBody.status, 'error');
    const samples = [];
    for (const request of [{ tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000' }, { tokenIn: TREE, tokenOut: SUI, amountIn: '10000000000' }]) {
      const params = new URLSearchParams({ mode: 'automatic', ...request, slippageBps: '100' });
      const response = await getPublic(origin, API_PATH + '?' + params);
      assert.equal(response.status, 200, 'A read-only live quote request failed.');
      assert(/application\/json/i.test(response.headers.get('content-type') || ''), 'Quote route did not return JSON.');
      const quote = JSON.parse(response.bytes.toString('utf8'));
      samples.push({ ...request, ...validateAutomaticQuote(quote, request) });
    }
    const comparisonQuery = new URLSearchParams({ tokenIn: SUI, tokenOut: TREE, amountIn: '10000000000', slippageBps: '100' });
    const comparison = await getPublic(origin, API_PATH + '?' + comparisonQuery);
    assert.equal(comparison.status, 200, 'Legacy comparison route failed.');
    const comparisonQuote = JSON.parse(comparison.bytes.toString('utf8'));
    assert.equal(comparisonQuote.schemaVersion, 1);
    assert(comparisonQuote.baseline && BigInt(comparisonQuote.baseline.amountOut) > 0n, 'Legacy comparison baseline unavailable.');
    same(comparisonQuote.policies.map(p => p.minVisibleBps).sort((a, b) => a - b), [500, 1000], 'Legacy comparison policies');
    const testQuery = new URLSearchParams({ mode: 'wallet-test', tokenIn: TREE, tokenOut: SUI,
      amountIn: WALLET_TEST_EXECUTION.amountIn, slippageBps: '100' });
    const testResponse = await getPublic(origin, API_PATH + '?' + testQuery);
    assert.equal(testResponse.status, 200, 'The read-only small-test quote request failed.');
    assert(/application\/json/i.test(testResponse.headers.get('content-type') || ''), 'Wallet-test quote route did not return JSON.');
    const walletTestQuote = validateWalletTestQuote(JSON.parse(testResponse.bytes.toString('utf8')));
    return { checkedAt: new Date().toISOString(), origin, assetsMatched: true, invalidQuoteRejected: true, samples,
      walletTestQuote, legacyComparisonPreserved: true, methodsUsed: ['GET'], walletConnected: false,
      signatureRequested: false, swapSubmitted: false };
  }

  if (mode === 'candidate') {
    assert(!await fs.stat(path.join(DIRECTORY, 'state.json')).catch(() => null), 'Candidate state exists; inspect or verify it rather than creating another.');
    await waitForAllBuilds(api);
    const site = await api(`sites/${SITE_ID}`);
    assert.equal(site.published_deploy?.id, expected); assert.equal(site.published_deploy.locked, true);
    const baseline = await deploy(expected);
    assert.equal(baseline.state, 'ready'); assert.equal(baseline.locked, true); existingQuoteFunction(baseline);
    assert.equal(baseline.available_functions.length, 63, 'Review a changed current function inventory.');
    assert.equal(baseline.function_schedules.length, 5, 'Review changed schedules.');
    const originalFiles = await inventory(expected);
    assert.equal(Object.keys(originalFiles).length, 853, 'Review a changed current static inventory.');
    const files = assembleFiles(originalFiles, overlays), referenceFunction = structuredClone(existingQuoteFunction(baseline));
    assert.equal(Object.keys(files).length, 853, 'This release may not add or remove a static path.');
    // The preview uses the already-reviewed wallet interface; never replace it.
    for (const p of ['/scripts/wallet.js'])
      assert.equal(originalFiles[p], sha(await fs.readFile(path.join(ROOT, p.slice(1)))), 'Protected shared wallet source differs: ' + p);
    state = { schemaVersion: 1, sourceCommit, sourceSHA256, overlays, files, referenceFunction, newFunctionRecord: null,
      preparedPackage: prepared.manifest, preparedPackageSHA256: fingerprint(prepared.manifest),
      baseline: { deploy: snapshotDeploy(baseline), files: originalFiles, environment: await protectedEnvironment(site) } };
    await assertBaseline();
    const requestStartedAt = new Date().toISOString();
    const combined = { ...baseline, available_functions: baseline.available_functions.map(fn => fn.n === FUNCTION_NAME
      ? { ...referenceFunction, d: prepared.manifest.sha256, s: prepared.manifest.bytes } : fn) };
    const title = `TREE broad swap preview source ${sourceCommit}`;
    const d = await api(`sites/${SITE_ID}/deploys?title=${encodeURIComponent(title)}`, 'POST', {
      files, functions: Object.fromEntries(combined.available_functions.map(f => [f.n, f.d])), functions_config: functionsConfig(combined),
      function_schedules: baseline.function_schedules, draft: false, async: false, branch: baseline.branch, commit_ref: sourceCommit,
    });
    Object.assign(state, { id: d.id, createdAt: d.created_at, requestStartedAt });
    await writeRecord('state', state);
    validateCandidateIdentity(d, state, sourceCommit); validateUploadRequirements(d, overlays, prepared.manifest, originalFiles);
    for (const hash of d.required) {
      const p = Object.keys(changes).find(p => overlays[p] === hash && overlays[p] !== originalFiles[p]);
      assert(p, 'Unexpected static upload.'); await api(`deploys/${d.id}/files/${p.slice(1)}`, 'PUT', changes[p], true);
    }
    if (d.required_functions.length) await api(`deploys/${state.id}/functions/${FUNCTION_NAME}?runtime=nodejs24.x&invocation_mode=stream`, 'PUT', prepared.bytes, true);
  } else state = await readRecord('state');

  assert.equal(state.schemaVersion, 1); assert.equal(state.sourceCommit, sourceCommit); assert.equal(state.sourceSHA256, sourceSHA256, 'Release source bytes changed.');
  assert.equal(state.baseline.deploy.id, expected); same(state.overlays, overlays, 'Reviewed preview overlays');
  same(state.files, assembleFiles(state.baseline.files, overlays), 'Complete broad preview release plan');
  same(state.referenceFunction, existingQuoteFunction(state.baseline.deploy), 'Captured preview quote package');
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
    assert(process.env.TREE_BROAD_SWAP_VALIDATION_FILE, 'Supply the actual candidate browser review.');
    const review = JSON.parse(await fs.readFile(process.env.TREE_BROAD_SWAP_VALIDATION_FILE, 'utf8'));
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
  const replacedPaths = REPLACED_PATHS.filter(p => state.files[p] !== state.baseline.files[p]);
  const report = { schemaVersion: 1, mode, result: 'passed', checkedAt: new Date().toISOString(), sourceCommit, sourceSHA256,
    candidateId: state.id, baselineId: expected, url: originFor(state.id) + PUBLIC_PATH, canonicalUrl: 'https://tree-token.xyz' + PUBLIC_PATH,
    staticPaths: Object.keys(state.files).length, preservedStaticPaths: Object.keys(state.baseline.files).length - replacedPaths.length,
    changedExistingPaths: replacedPaths, addedPaths: ADDED_PATHS, functionsPreserved: state.baseline.deploy.available_functions.length - 1,
    functionsTotal: d.available_functions.length, changedFunctions: [FUNCTION_NAME], addedFunctions: [],
    preparedPackageSHA256: state.preparedPackageSHA256, preparedFunction: { sha256: prepared.manifest.sha256,
      bytes: prepared.manifest.bytes, sourceCommit, protectedSourceCommit: PROTECTED_SOURCE_COMMIT },
    newFunctionRecord: state.newFunctionRecord,
    schedulesPreserved: d.function_schedules.length, completeUnrelatedBackendRecordsPreserved: true,
    previewFunctionRuntimeConfigurationPreserved: true, protectedConfigurationPreserved: true,
    sourceFiles: DELIVERY_SOURCES, files: state.files, technicalVerifiedAt: state.technicalVerifiedAt || null,
    technicalReview: state.technicalReview || null, canonicalReview: state.canonicalReview || null,
    browserReviewSHA256: state.browserReviewSHA256 || null, productionChanged: mode === 'publish',
    publishedCandidateVerified: mode === 'publish' || mode === 'audit', walletConnected: false, signatureRequested: false, swapSubmitted: false,
    limitations: ['Environment comparisons cover API-visible records and value IDs; masked secret bytes are not readable.',
      'The canonical preview considers up to six complete routes. Its executable test retains the fixed user-approved 10,000 TREE sell and Cetus protections. Release verification makes GET requests only and never connects a wallet, requests a signature or submits a swap.',
      'Candidate browser review verifies the off-canonical execution block. Canonical user wallet approval and third-party indexing require separate observed evidence.'] };
  await writeRecord('report', report); console.log(JSON.stringify({ ...report, files: undefined }, null, 2)); return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
