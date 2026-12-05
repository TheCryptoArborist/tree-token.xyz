import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_ID, REVIEWED_BASELINE, FUNCTION_NAME, CURRENT_QUOTE_DIGEST, API_PATH,
  DELIVERY_SOURCES, assembleFiles, validateInventory, validateSourceScope,
  validatePreviewSources, existingQuoteFunction, comparePreservedBackend,
  validateUploadRequirements, validateCandidateIdentity, validateBrowserReview,
  validateAutomaticQuote, requestBytes,
} from '../scripts/release-tree-auto-swap-preview.mjs';

const h = c => c.repeat(40), d = c => c.repeat(64);
const SOURCE = h('a'), CANDIDATE = '6b2000000000000000000001';
function originalFiles() {
  const files = Object.fromEntries(['/index.html', '/dapp/index.html', '/scripts/wallet.js',
    '/assets/tree-command-logo-v2-512.png', '/assets/sui-token.svg', '/assets/tree-token.png',
    '/dapp/tree-split-transaction.js', '/netlify.toml', '/play/index.html'].map((p, i) => [p, h(String(i))]));
  for (const p of Object.keys(DELIVERY_SOURCES)) files[p] = h('b');
  return files;
}
function overlays() { return Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))])); }
function fn(name) {
  return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-01T00:00:00Z',
    r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024,
    bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }],
    unfamiliarProviderField: { keep: true } };
}
function quoteFunction() { return { ...fn(FUNCTION_NAME), d: CURRENT_QUOTE_DIGEST, s: 2078041, p: 10,
  ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] }; }
function baseline() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
    created_at: '2026-12-05T03:08:09Z', available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), quoteFunction()],
    function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }],
    branch: 'main', context: 'production', functions_region: 'cmh', functions_region_overrides: [],
    database_branch_id: null, blobs_region: 'us-east-2', framework: '#static',
    edge_functions_present: false, server: null, database_migrations: { files: [] } };
}
function pack() { return { sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' }; }
function replacementQuote() { return { ...quoteFunction(), d: pack().sha256, s: pack().bytes,
  id: d('4'), oid: d('5'), a: '987654321098', c: '2026-12-05T04:00:01Z' }; }
function candidate() { return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-05T04:00:01Z',
  title: 'TREE automatic swap preview source ' + SOURCE, commit_ref: SOURCE,
  available_functions: [fn('arcade-monthly'), fn('tree-swap-quote'), replacementQuote()] }; }
function state() { return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T04:00:01Z',
  requestStartedAt: '2026-12-05T04:00:00Z', baseline: { deploy: baseline() } }; }

test('replaces exactly the three preview files without adding or removing a path', () => {
  const before = originalFiles(), result = assembleFiles(before, overlays());
  assert.equal(Object.keys(result).length, Object.keys(before).length);
  assert.deepEqual(Object.keys(before).filter(p => result[p] !== before[p]).sort(), Object.keys(DELIVERY_SOURCES).sort());
  assert.equal(result['/dapp/tree-split-transaction.js'], before['/dapp/tree-split-transaction.js']);
  assert.equal(result['/scripts/wallet.js'], before['/scripts/wallet.js']);
});

test('rejects additions, dependency removal, unchanged overlays and broader source edits', () => {
  const missing = originalFiles(); delete missing['/dapp/swap-preview/app.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /existing preview file/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/index.html': h('c') }), /allowlist/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/dapp/swap-preview/app.js': h('b') }), /must change/);
  assert.throws(() => validateInventory({ '/Case.js': h('a'), '/case.js': h('b') }), /Case-colliding/);
  validateSourceScope(['dapp/swap-preview/app.js', 'netlify/lib/tree-split-planner.ts', 'scripts/validate-tree-auto-swap.mjs']);
  for (const p of ['package-lock.json', 'dapp/tree-split-transaction.js', 'scripts/wallet.js', 'netlify/functions/tree-swap-quote.ts', 'netlify.toml'])
    assert.throws(() => validateSourceScope([p]), /outside this preview scope/);
});

test('requires automatic route details and rejects route selectors or transaction submission code', () => {
  validatePreviewSources('<details id="routeDetails"></details>', 'client.core.simulateTransaction({})');
  for (const html of ['<select></select>', '<input type="radio">', '<div id="comparisonRows"></div>'])
    assert.throws(() => validatePreviewSources('<details id="routeDetails"></details>' + html, ''));
  assert.throws(() => validatePreviewSources('<details id="routeDetails"></details>', 'wallet.signAndExecuteTransaction(tx)'));
});

test('retains the complete function inventory and every unrelated provider record', () => {
  assert.deepEqual(existingQuoteFunction(baseline()), quoteFunction());
  assert.deepEqual(comparePreservedBackend(candidate(), baseline(), quoteFunction(), pack()), replacementQuote());
  for (const change of [c => { c.available_functions[0].id = d('4'); },
    c => { c.available_functions[0].unfamiliarProviderField.keep = false; },
    c => { c.available_functions[0].mo = 1024; }, c => { c.available_functions.push(fn('unexpected')); },
    c => { c.available_functions.splice(0, 1); }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
});

test('allows only the replacement archive and fresh allocation metadata then pins the full record', () => {
  for (const change of [c => { c.available_functions[2].d = CURRENT_QUOTE_DIGEST; },
    c => { c.available_functions[2].s++; }, c => { c.available_functions[2].r = 'nodejs22.x'; },
    c => { c.available_functions[2].im = 'buffer'; }, c => { c.available_functions[2].m = 2048; },
    c => { c.available_functions[2].a = 'invalid'; }, c => { c.available_functions[2].ro[0].p = '/api/*'; },
    c => { c.available_functions[2].unfamiliarProviderField.keep = false; }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
  const changed = candidate(); changed.available_functions[2].id = d('6');
  assert.throws(() => comparePreservedBackend(changed, baseline(), quoteFunction(), pack(), replacementQuote()), /Pinned complete/);
});

test('preserves schedules and all deployment runtime settings', () => {
  for (const change of [c => { c.function_schedules[0].cron = '* * * * *'; }, c => { c.function_schedules = []; },
    c => { c.context = 'deploy-preview'; }, c => { c.functions_region_overrides.push({ name: FUNCTION_NAME, region: 'cmh' }); },
    c => { c.blobs_region = 'us-west-2'; }, c => { c.server = { bundle: 'unexpected' }; }]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
});

test('permits only three reviewed static bytes and one prepared quote archive upload', () => {
  const request = { required: [Object.values(overlays())[0]], required_functions: [pack().sha256], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(request, overlays(), pack());
  for (const key of ['required_edge_functions', 'required_server'])
    assert.throws(() => validateUploadRequirements({ ...request, [key]: [pack().sha256] }, overlays(), pack()));
  assert.throws(() => validateUploadRequirements({ ...request, required_functions: [CURRENT_QUOTE_DIGEST] }, overlays(), pack()));
  assert.throws(() => validateUploadRequirements({ ...request, required: [h('a')] }, overlays(), pack()));
});

test('candidate identity refuses baseline restoration, older candidates or changed source bindings', () => {
  validateCandidateIdentity(candidate(), state(), SOURCE);
  for (const change of [s => { s.id = REVIEWED_BASELINE; }, s => { s.createdAt = '2026-12-04T00:00:00Z'; },
    s => { s.requestStartedAt = '2026-12-06T00:00:00Z'; }]) {
    const data = state(); change(data); assert.throws(() => validateCandidateIdentity(candidate(), data, SOURCE));
  }
  assert.throws(() => validateCandidateIdentity({ ...candidate(), title: 'Another release' }, state(), SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), commit_ref: h('b') }, state(), SOURCE));
});

test('browser review binds actual automatic UI evidence without wallet signing', () => {
  const review = { schemaVersion: 1, validated: true, candidateId: CANDIDATE, sourceCommit: SOURCE,
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, checkedAt: '2026-12-05T04:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'automaticBuyQuote', 'automaticSellQuote', 'noRouteSelectors', 'routeDetails', 'noSwapSubmission'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T04:03:00Z'); validateBrowserReview(review, state(), now);
  for (const change of [r => { r.candidateId = REVIEWED_BASELINE; }, r => { r.sourceCommit = h('b'); },
    r => { r.origin = 'https://tree-token.xyz'; }, r => { r.checkedAt = '2026-12-04T00:00:00Z'; },
    r => { r.checks.noRouteSelectors = false; }, r => { r.errors = ['application error']; },
    r => { r.signatureRequested = true; }, r => { r.swapSubmitted = true; }]) {
    const data = structuredClone(review); change(data); assert.throws(() => validateBrowserReview(data, state(), now));
  }
});

test('live automatic quote verification rejects policy drift and unavailable or stale plans', () => {
  const request = { tokenIn: 'sui', tokenOut: 'tree', amountIn: '10000000000' }, now = Date.now();
  const quote = { ...request, schemaVersion: 2, mode: 'automatic', status: 'ok',
    expiresAt: new Date(now + 30000).toISOString(),
    policy: { id: 'tree-visible-5-v1', minVisibleBps: 500, minVisibleSui: '10000000', maxOutputLossBps: 50, gasIncludedInRanking: false, previewOnly: true },
    selectedPlan: { ...request, amountOut: '100000000', minAmountOut: '99000000', minVisibleBps: 500,
      visibleAmountIn: '500000000', expiresAt: new Date(now + 30000).toISOString() } };
  validateAutomaticQuote(quote, request, now);
  for (const change of [q => { q.policy.minVisibleBps = 1000; }, q => { q.policy.maxOutputLossBps = 100; },
    q => { q.policy.minVisibleSui = '1'; }, q => { q.selectedPlan = null; },
    q => { q.selectedPlan.visibleAmountIn = '499999999'; }, q => { q.expiresAt = new Date(now - 1).toISOString(); }]) {
    const data = structuredClone(quote); change(data); assert.throws(() => validateAutomaticQuote(data, request, now));
  }
});

test('read-only network retry covers connection and body resets and is bounded', async () => {
  let calls = 0;
  const noWait = async () => {};
  const bodyReset = { status: 200, ok: true, headers: new Headers(), arrayBuffer: async () => { throw Object.assign(Error('reset'), { code: 'ECONNRESET' }); } };
  const reply = await requestBytes('https://example.invalid/read', {}, async () => {
    calls++; if (calls === 1) throw Object.assign(Error('reset'), { code: 'ECONNRESET' });
    if (calls === 2) return bodyReset; return new Response('complete');
  }, noWait);
  assert.equal(calls, 3); assert.equal(reply.bytes.toString(), 'complete');
  calls = 0;
  await assert.rejects(requestBytes('https://example.invalid/read', {}, async () => { calls++; throw Error('reset'); }, noWait));
  assert.equal(calls, 3);
  calls = 0;
  const invalid = await requestBytes('https://example.invalid/read', {}, async () => { calls++; return new Response('invalid', { status: 400 }); }, noWait);
  assert.equal(invalid.status, 400); assert.equal(calls, 1);
});

test('publication and upload mutations are never automatically retried', async () => {
  for (const method of ['POST', 'PUT']) {
    let calls = 0;
    await assert.rejects(requestBytes('https://example.invalid/mutation', { method }, async () => {
      calls++; return { arrayBuffer: async () => { throw Object.assign(Error('reset'), { code: 'ECONNRESET' }); } };
    }, async () => {}), /Inspect deployment state/);
    assert.equal(calls, 1);
  }
});
