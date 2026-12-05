import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_ID, REVIEWED_BASELINE, PREVIEW_DEPLOY, PREVIEW_COMMIT, FUNCTION_NAME,
  FUNCTION_DIGEST, API_PATH, DELIVERY_SOURCES, assembleFiles, validateInventory,
  validatePreviewFunction, validateNoRouteConflict, comparePreservedBackend,
  validateUploadRequirements, validateCandidateIdentity, validateBrowserReview, validateIncompleteCandidate,
  INCOMPLETE_CANDIDATE, INCOMPLETE_SOURCE, INCOMPLETE_CREATED_AT,
} from '../scripts/release-tree-swap-preview-domain.mjs';

const h = character => character.repeat(40);
const d = character => character.repeat(64);
const SOURCE = h('a');
const CANDIDATE = '6b2000000000000000000001';
function originalFiles() {
  return Object.fromEntries(['/index.html', '/dapp/index.html', '/scripts/wallet.js',
    '/assets/tree-command-logo-v2-512.png', '/assets/sui-token.svg', '/assets/tree-token.png',
    '/netlify.toml', '/play/index.html'].map((p, i) => [p, h(String(i))]));
}
function overlays() { return Object.fromEntries(Object.keys(DELIVERY_SOURCES).map((p, i) => [p, h(String(i + 1))])); }
function oldFunction(name) {
  return { n: name, d: d('1'), id: d('2'), oid: d('3'), a: '123456789012', c: '2026-12-01T00:00:00Z',
    r: 'nodejs24.x', rg: 'us-east-2', m: 1024, im: 'stream', s: 1024,
    bd: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    ro: [{ p: '/api/' + name, l: '/api/' + name, e: null, m: ['GET'], ps: false }],
    unfamiliarProviderField: { keep: true } };
}
function quoteFunction() {
  return { ...oldFunction(FUNCTION_NAME), d: FUNCTION_DIGEST, s: 2078083, p: 10,
    ro: [{ p: API_PATH, l: API_PATH, e: null, m: [], ps: false }] };
}
function baseline() {
  return { id: REVIEWED_BASELINE, site_id: SITE_ID, state: 'ready', locked: true,
    created_at: '2026-12-04T21:00:00Z', available_functions: [oldFunction('arcade-monthly'), oldFunction('tree-swap-quote')],
    function_schedules: [{ name: 'arcade-monthly', cron: '17 * * * *' }],
    branch: 'main', context: 'production', functions_region: 'cmh', functions_region_overrides: [],
    database_branch_id: null, blobs_region: 'us-east-2', framework: '#static',
    edge_functions_present: false, server: null, database_migrations: { files: [] } };
}
function preview() {
  return { id: PREVIEW_DEPLOY, site_id: SITE_ID, state: 'ready', commit_ref: PREVIEW_COMMIT,
    context: 'deploy-preview', branch: 'feature/tree-split-routing-preview', functions_region: 'cmh',
    available_functions: [oldFunction('review-data'), quoteFunction()], functions_region_overrides: [], function_schedules: [] };
}
function pack() { return { sha256: d('9'), bytes: 2048000, runtimeVersion: 'nodejs24.x', invocationMode: 'stream' }; }
function provisionedQuote() {
  return { ...quoteFunction(), d: pack().sha256, s: pack().bytes, id: d('4'), oid: d('5'),
    a: '987654321098', c: '2026-12-05T00:00:01Z' };
}
function candidate() {
  return { ...baseline(), id: CANDIDATE, locked: false, created_at: '2026-12-05T00:00:01Z',
    title: 'TREE canonical swap preview source ' + SOURCE, commit_ref: SOURCE,
    available_functions: [...baseline().available_functions, provisionedQuote()] };
}
function state() {
  return { id: CANDIDATE, sourceCommit: SOURCE, createdAt: '2026-12-05T00:00:01Z',
    requestStartedAt: '2026-12-05T00:00:00Z', baseline: { deploy: baseline() } };
}

test('adds exactly four preview assets while preserving every original digest', () => {
  const before = originalFiles(), addition = overlays(), result = assembleFiles(before, addition);
  assert.equal(Object.keys(result).length, Object.keys(before).length + 4);
  for (const [p, digest] of Object.entries(before)) assert.equal(result[p], digest);
  assert.deepEqual(originalFiles(), before);
});

test('rejects existing-path replacements, case collisions, missing dependencies and extra overlays', () => {
  const collision = { ...originalFiles(), '/DAPP/SWAP-PREVIEW/APP.JS': h('b') };
  assert.throws(() => assembleFiles(collision, overlays()), /already exists/);
  assert.throws(() => assembleFiles(originalFiles(), { ...overlays(), '/index.html': h('b') }), /allowlist/);
  const missing = originalFiles(); delete missing['/scripts/wallet.js'];
  assert.throws(() => assembleFiles(missing, overlays()), /dependency/);
  assert.throws(() => validateInventory({ '/Case.js': h('a'), '/case.js': h('b') }), /Case-colliding/);
  assert.throws(() => validateInventory({ '/../escaped.js': h('a') }), /Invalid static path/);
});

test('binds the reused quote package to its ready preview deploy, source, runtime and exact route', () => {
  assert.deepEqual(validatePreviewFunction(preview()), quoteFunction());
  for (const change of [p => { p.id = REVIEWED_BASELINE; }, p => { p.commit_ref = SOURCE; },
    p => { p.state = 'building'; }, p => { p.available_functions[1].d = d('a'); },
    p => { p.available_functions[1].r = 'nodejs22.x'; }, p => { p.available_functions[1].ro[0].p = '/api/*'; },
    p => { p.function_schedules = [{ name: FUNCTION_NAME, cron: '* * * * *' }]; },
    p => { p.functions_region_overrides = [{ name: FUNCTION_NAME, region: 'sfo' }]; }]) {
    const data = preview(); change(data); assert.throws(() => validatePreviewFunction(data));
  }
});

test('rejects existing function name and literal, wildcard or expression route conflicts', () => {
  validateNoRouteConflict(baseline());
  const existing = baseline(); existing.available_functions.push(quoteFunction());
  assert.throws(() => validateNoRouteConflict(existing), /already exists/);
  for (const ro of [
    [{ p: API_PATH, l: API_PATH }], [{ p: '/api/*', l: null }],
    [{ p: '/unrelated', l: null, e: '^/api/tree-swap-plan$' }],
  ]) {
    const data = baseline(); data.available_functions[0].ro = ro;
    assert.throws(() => validateNoRouteConflict(data), /overlaps/);
  }
});

test('preserves every old provider record and all new execution metadata while binding the new package', () => {
  assert.deepEqual(comparePreservedBackend(candidate(), baseline(), quoteFunction(), pack()), provisionedQuote());
  for (const change of [c => { c.available_functions[0].id = d('4'); },
    c => { c.available_functions[0].unfamiliarProviderField.keep = false; },
    c => { c.available_functions[0].mo = 1024; },
    c => { c.available_functions[2].d = FUNCTION_DIGEST; },
    c => { c.available_functions[2].s++; },
    c => { c.available_functions[2].r = 'nodejs22.x'; },
    c => { c.available_functions[2].im = 'buffer'; },
    c => { c.available_functions[2].m = 2048; },
    c => { c.available_functions[2].a = 'invalid'; },
    c => { c.available_functions[2].ro[0].m = ['GET', 'POST']; },
    c => { c.available_functions.push(oldFunction('unexpected')); },
    c => { c.available_functions.splice(0, 1); },
  ]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
  const changed = candidate(); changed.available_functions[2].id = d('6');
  assert.throws(() => comparePreservedBackend(changed, baseline(), quoteFunction(), pack(), provisionedQuote()), /Pinned complete/);
});

test('preserves schedules, region overrides, deployment context and unrelated runtime', () => {
  for (const change of [c => { c.function_schedules[0].cron = '* * * * *'; },
    c => { c.function_schedules = []; }, c => { c.context = 'deploy-preview'; },
    c => { c.functions_region_overrides.push({ name: FUNCTION_NAME, region: 'cmh' }); },
    c => { c.blobs_region = 'us-west-2'; }, c => { c.server = { bundle: 'unexpected' }; },
  ]) {
    const data = candidate(); change(data); assert.throws(() => comparePreservedBackend(data, baseline(), quoteFunction(), pack()));
  }
});

test('permits only reviewed static bytes and the one prepared new quote archive', () => {
  const request = { required: [Object.values(overlays())[0]], required_functions: [], required_edge_functions: [], required_server: [] };
  validateUploadRequirements(request, overlays(), pack());
  validateUploadRequirements({ ...request, required_functions: [pack().sha256] }, overlays(), pack());
  for (const key of ['required_edge_functions', 'required_server'])
    assert.throws(() => validateUploadRequirements({ ...request, [key]: [FUNCTION_DIGEST] }, overlays(), pack()), /forbidden/);
  assert.throws(() => validateUploadRequirements({ ...request, required_functions: [FUNCTION_DIGEST] }, overlays(), pack()), /Only the prepared/);
  assert.throws(() => validateUploadRequirements({ ...request, required: [h('a')] }, overlays(), pack()), /unapproved/);
  assert.throws(() => validateUploadRequirements({ ...request, required: [...request.required, ...request.required] }, overlays(), pack()), /Duplicate/);
});

test('cancels only the exact known unpublished incomplete upload and never ignores another active deploy', () => {
  const incomplete = { id: INCOMPLETE_CANDIDATE, site_id: SITE_ID, state: 'uploading',
    title: `TREE canonical swap preview source ${INCOMPLETE_SOURCE}`, created_at: INCOMPLETE_CREATED_AT,
    commit_ref: INCOMPLETE_SOURCE, context: 'production', branch: 'main', build_id: null,
    published_at: null, locked: null, required_functions: [FUNCTION_DIGEST], required: [],
    required_edge_functions: [], required_server: [], available_functions: [] };
  validateIncompleteCandidate(incomplete);
  validateIncompleteCandidate({ ...incomplete, state: 'canceled' }, { terminal: true });
  for (const change of [v => { v.id = CANDIDATE; }, v => { v.title = 'another candidate'; },
    v => { v.commit_ref = SOURCE; }, v => { v.state = 'building'; }, v => { v.state = 'ready'; },
    v => { v.published_at = INCOMPLETE_CREATED_AT; }, v => { v.locked = true; },
    v => { v.build_id = CANDIDATE; }, v => { v.required_functions = [pack().sha256]; },
    v => { v.available_functions = [quoteFunction()]; }, v => { v.created_at = '2026-12-01T00:00:00Z'; }]) {
    const data = structuredClone(incomplete); change(data); assert.throws(() => validateIncompleteCandidate(data));
  }
  assert.throws(() => validateIncompleteCandidate(incomplete, { terminal: true }));
});

test('candidate identity refuses restore, preexisting candidate or a different source title', () => {
  validateCandidateIdentity(candidate(), state(), SOURCE);
  for (const change of [s => { s.id = REVIEWED_BASELINE; }, s => { s.id = PREVIEW_DEPLOY; },
    s => { s.createdAt = '2026-12-04T00:00:00Z'; }, s => { s.requestStartedAt = '2026-12-06T00:00:00Z'; }]) {
    const data = state(); change(data); assert.throws(() => validateCandidateIdentity(candidate(), data, SOURCE));
  }
  assert.throws(() => validateCandidateIdentity({ ...candidate(), title: 'Another release' }, state(), SOURCE));
  assert.throws(() => validateCandidateIdentity({ ...candidate(), commit_ref: h('b') }, state(), SOURCE));
});

test('browser review is bound to the actual candidate and source without wallet signing', () => {
  const review = { schemaVersion: 1, validated: true, candidateId: CANDIDATE, sourceCommit: SOURCE,
    origin: `https://${CANDIDATE}--tree-token.netlify.app`, checkedAt: '2026-12-05T00:02:00Z',
    checks: Object.fromEntries(['pageLoaded', 'canonicalLinks', 'buyQuote', 'sellQuote', 'fivePercentPolicy', 'tenPercentPolicy', 'noSwapSubmission'].map(k => [k, true])),
    walletConnected: false, signatureRequested: false, swapSubmitted: false, errors: [] };
  const now = Date.parse('2026-12-05T00:03:00Z');
  validateBrowserReview(review, state(), now);
  for (const change of [r => { r.candidateId = PREVIEW_DEPLOY; }, r => { r.sourceCommit = h('b'); },
    r => { r.origin = 'https://tree-token.xyz'; }, r => { r.checkedAt = '2026-12-04T00:00:00Z'; },
    r => { r.checks.sellQuote = false; }, r => { r.errors = ['application error']; },
    r => { r.signatureRequested = true; }, r => { r.swapSubmitted = true; }]) {
    const data = structuredClone(review); change(data); assert.throws(() => validateBrowserReview(data, state(), now));
  }
});
