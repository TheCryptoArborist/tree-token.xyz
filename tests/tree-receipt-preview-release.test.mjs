import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assembleFiles, compareCompleteBackend, validateReleaseRequest, validateAcceptanceEvidence,
  validateBrowserReview, DELIVERY_SOURCES, EXISTING_PATHS, ADDED_PATHS, HISTORICAL_BUY_DIGEST,
  REVIEWED_BASELINE } from '../scripts/release-tree-receipt-preview.mjs';
import { SITE_ID } from '../scripts/release-arcade-cutoff.mjs';

const hash = text => createHash('sha1').update(text).digest('hex');
const overlays = Object.fromEntries(Object.keys(DELIVERY_SOURCES).map(p => [p, hash('new:' + p)]));
const baseline = { ...Object.fromEntries(EXISTING_PATHS.map(p => [p, hash('old:' + p)])),
  '/scripts/wallet.js': hash('untouched wallet'), '/play/index.html': hash('untouched arcade') };

test('assembly adds only the receipt verifier and preserves every unrelated captured path', () => {
  const files = assembleFiles(baseline, overlays);
  assert.equal(Object.keys(files).length, Object.keys(baseline).length + 1);
  assert.deepEqual(ADDED_PATHS, ['/dapp/tree-swap-receipt.js']);
  assert.equal(files['/scripts/wallet.js'], baseline['/scripts/wallet.js']);
  assert.equal(files['/play/index.html'], baseline['/play/index.html']);
  assert.throws(() => assembleFiles(baseline, { ...overlays, '/index.html': hash('replace root') }));
  assert.throws(() => assembleFiles({ ...baseline, [ADDED_PATHS[0]]: hash('collision') }, overlays));
  assert.throws(() => assembleFiles({ ...baseline, '/bad': 'wrong digest' }, overlays));
  const missing = { ...baseline }; delete missing['/dapp/tree-swap-test.js'];
  assert.throws(() => assembleFiles(missing, overlays));
});

test('the complete backend provider records and schedules must remain identical', () => {
  const deploy = { id: REVIEWED_BASELINE, site_id: SITE_ID, branch: 'main', context: 'production', functions_region: 'cmh',
    available_functions: [{ n: 'arcade-monthly', d: 'a'.repeat(64), id: 'provider-id', oid: 'original-id', a: 'js', c: 'handler',
      r: 'nodejs22.x', rg: 'cmh', m: 1024, im: 1024, s: 123, bd: false }],
    function_schedules: [{ name: 'arcade-monthly', cron: '0 0 1 * *' }] };
  compareCompleteBackend(structuredClone(deploy), deploy);
  for (const patch of [{ id: 'another-provider-id' }, { r: 'nodejs24.x' }, { mo: 1024 }, { d: 'b'.repeat(64) }]) {
    const changed = structuredClone(deploy); Object.assign(changed.available_functions[0], patch);
    assert.throws(() => compareCompleteBackend(changed, deploy));
  }
  const scheduled = structuredClone(deploy); scheduled.function_schedules[0].cron = '* * * * *';
  assert.throws(() => compareCompleteBackend(scheduled, deploy));
});

test('remote mutations are restricted to new static candidate assets and its single publication lock', () => {
  const stateId = 'b'.repeat(24), bytes = Buffer.from('receipt');
  const base = { stateId, overlays: { '/dapp/tree-swap-receipt.js': hash(bytes) } };
  const endpoint = `deploys/${stateId}/files/dapp/tree-swap-receipt.js`;
  validateReleaseRequest({ ...base, mode: 'candidate', endpoint, method: 'PUT', body: bytes, binary: true });
  validateReleaseRequest({ ...base, mode: 'publish', endpoint: `deploys/${stateId}/lock`, method: 'POST' });
  for (const mode of ['verify', 'publish', 'audit']) assert.throws(() => validateReleaseRequest({ ...base, mode, endpoint, method: 'PUT', body: bytes, binary: true }));
  for (const request of [
    { mode: 'candidate', endpoint, method: 'PUT', body: Buffer.from('different'), binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/functions/tree-swap-plan`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/files/scripts/wallet.js`, method: 'PUT', body: bytes, binary: true },
    { mode: 'candidate', endpoint: `deploys/${stateId}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `deploys/${REVIEWED_BASELINE}/lock`, method: 'POST' },
    { mode: 'publish', endpoint: `sites/${SITE_ID}/deploys/${REVIEWED_BASELINE}/restore`, method: 'POST' },
    { mode: 'audit', endpoint: `deploys/${stateId}/lock`, method: 'POST' },
  ]) assert.throws(() => validateReleaseRequest({ ...base, ...request }));
});

const now = Date.parse('2026-12-06T22:00:00Z');
const binding = { sourceCommit: 'a'.repeat(40), controllerSHA256: 'b'.repeat(64), verifierSHA256: 'c'.repeat(64), validatorSHA256: 'd'.repeat(64) };
const evidence = () => ({ ...binding, collectedAt: new Date(now - 60000).toISOString(), success: true,
  agentSigned: false, agentSubmitted: false, finalizedBuy: { digest: HISTORICAL_BUY_DIGEST, success: true, poolCount: 4 },
  confirmedCacheUpgrade: { success: true, priorPoolVerificationMissing: true, remainsConfirmed: true,
    sameDigest: true, sameTransactionBytes: true, samePlan: true, walletConnected: false, poolCount: 4 },
  forbiddenCalls: { sign: 0, execute: 0, locks: 0 },
  unsignedSell: { success: true, checksEnabled: true, poolCount: 4 } });

test('acceptance requires this exact source, four real buy pools, and checked unsigned sell without a new transaction', () => {
  validateAcceptanceEvidence(evidence(), binding, { now, fresh: true });
  for (const patch of [{ success: false }, { agentSigned: true }, { agentSubmitted: true },
    { verifierSHA256: 'e'.repeat(64) }, { sourceCommit: 'b'.repeat(40) },
    { finalizedBuy: { digest: 'unrelated', success: true, poolCount: 4 } },
    { finalizedBuy: { digest: HISTORICAL_BUY_DIGEST, success: true, poolCount: 1 } },
    { confirmedCacheUpgrade: { ...evidence().confirmedCacheUpgrade, sameTransactionBytes: false } },
    { confirmedCacheUpgrade: { ...evidence().confirmedCacheUpgrade, walletConnected: true } },
    { forbiddenCalls: { sign: 0, execute: 1, locks: 0 } },
    { unsignedSell: { success: true, checksEnabled: false, poolCount: 4 } },
    { unsignedSell: { success: true, checksEnabled: true, poolCount: 3 } },
    { collectedAt: new Date(now - 31 * 60000).toISOString() }])
    assert.throws(() => validateAcceptanceEvidence({ ...evidence(), ...patch }, binding, { now, fresh: true }));
  // Later publication verifies the immutable source-bound result, without a new trade or remeasurement.
  validateAcceptanceEvidence(evidence(), binding, { now: now + 3600000 });
});

test('browser evidence binds the exact candidate and states where receipt rendering was exercised', () => {
  const state = { id: 'c'.repeat(24), sourceCommit: binding.sourceCommit, createdAt: new Date(now - 60000).toISOString() };
  const review = { validated: true, candidateId: state.id, sourceCommit: state.sourceCommit,
    origin: `https://${state.id}--tree-token.netlify.app`, checkedAt: new Date(now).toISOString(), viewportWidths: [375, 1280],
    checks: Object.fromEntries(['fourPoolReceipt', 'legacyReceiptRefresh', 'directionCorrectAmounts', 'honestIndexingLinks',
      'noWalletAction', 'mobileLayout', 'unchangedLiveScope'].map(key => [key, true])),
    receiptEvidence: { testedOn: 'same-source-local', sourceCommit: state.sourceCommit, passed: true },
    candidateDeliveryMatchesReviewedSource: true };
  validateBrowserReview(review, state, now);
  for (const patch of [{ candidateId: 'd'.repeat(24) }, { sourceCommit: 'd'.repeat(40) }, { origin: 'http://localhost:3000' },
    { viewportWidths: [1280] }, { checks: { ...review.checks, noWalletAction: false } },
    { receiptEvidence: { ...review.receiptEvidence, sourceCommit: 'd'.repeat(40) } },
    { candidateDeliveryMatchesReviewedSource: false }]) assert.throws(() => validateBrowserReview({ ...review, ...patch }, state, now));
});

test('release reuses all captured functions, waits for Git builds, and never rebuilds the quote service', () => {
  const source = readFileSync(new URL('../scripts/release-tree-receipt-preview.mjs', import.meta.url), 'utf8');
  assert(source.includes('functions: Object.fromEntries(baseline.available_functions.map(f => [f.n, f.d]))'));
  assert(source.includes('function_schedules: baseline.function_schedules'));
  assert(source.includes('functions_config: functionsConfig(baseline)'));
  assert(source.includes('await waitForAllBuilds(api, state.id); await assertBaseline();'));
  assert(source.includes('for (const key of [\'required_functions\', \'required_edge_functions\', \'required_server\']) assert.equal(d[key].length, 0'));
  assert(!/package-tree-|zip-it-and-ship-it|restoreSiteDeploy|publishDeploy/.test(source));
  assert(source.includes('https://tree-token.xyz/dapp/swap-preview/'));
});
