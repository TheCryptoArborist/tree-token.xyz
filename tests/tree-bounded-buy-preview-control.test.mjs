import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePreparationPin, parseReleaseControl, validateControlChanges, validatePrepareArtifact,
  EXPECTED_PREFIX, RELEASE_PREFIX, PREPARE_BRANCH, WORKFLOW_PATH, ARTIFACT_PREFIX } from '../scripts/tree-bounded-buy-preview-control.mjs';

const baseline = '6b15932dee36dc26623c60ed';
const control = { expectedDeploy: baseline, candidateId: 'a'.repeat(24), sourceCommit: 'b'.repeat(40),
  candidateRunId: '47444014482', candidateArtifactId: '15040563694', candidateArtifactSHA256: 'c'.repeat(64) };
const message = (value = control, action = 'publish') => `[${action} tree bounded buy preview] [skip netlify]\n\n${RELEASE_PREFIX}${JSON.stringify(value)}`;
const prepare = `[prepare tree bounded buy preview] [skip netlify]\n${EXPECTED_PREFIX}${baseline}`;
const fixture = () => ({
  run: { id: Number(control.candidateRunId), status: 'completed', conclusion: 'success', event: 'push',
    head_branch: PREPARE_BRANCH, path: WORKFLOW_PATH, head_sha: control.sourceCommit,
    repository: { full_name: 'TheCryptoArborist/tree-token.xyz' }, head_repository: { full_name: 'TheCryptoArborist/tree-token.xyz' } },
  artifact: { id: Number(control.candidateArtifactId), name: ARTIFACT_PREFIX + control.candidateRunId,
    workflow_run: { id: Number(control.candidateRunId), head_sha: control.sourceCommit }, expired: false,
    digest: 'sha256:' + control.candidateArtifactSHA256 },
});

test('preparation pins one reviewed live deploy and suppresses the historical Git build', () => {
  assert.equal(parsePreparationPin(prepare, baseline), baseline);
  for (const bad of [prepare.replace('[skip netlify]', ''), prepare + `\n${EXPECTED_PREFIX}${baseline}`,
    prepare.replace(baseline, 'd'.repeat(24)), prepare + '\n[publish tree bounded buy preview]']) {
    assert.throws(() => parsePreparationPin(bad, baseline));
  }
});

test('publication and read-only audit bind one complete immutable control', () => {
  assert.deepEqual(parseReleaseControl(message(), baseline), { ...control, mode: 'publish' });
  assert.equal(parseReleaseControl(message(control, 'audit'), baseline).mode, 'audit');
  for (const bad of [message().replace('[skip netlify]', ''), message() + '\n[audit tree bounded buy preview]',
    message() + `\n${RELEASE_PREFIX}${JSON.stringify(control)}`, message() + '\n[prepare tree bounded buy preview]',
    message({ ...control, candidateId: baseline }), message({ ...control, expectedDeploy: 'd'.repeat(24) }),
    message({ ...control, sourceCommit: 'main' }), message({ ...control, candidateArtifactSHA256: 'short' }),
    message({ ...control, candidateRunId: '-1' }), message({ ...control, candidateArtifactId: '9007199254740992' }),
    message({ ...control, mode: 'publish' })]) {
    assert.throws(() => parseReleaseControl(bad, baseline));
  }
});

test('a control commit cannot replace source, workflow, config, or release scripts', () => {
  const review = 'docs/tree-bounded-buy-preview-validation.json';
  validateControlChanges([review], review);
  for (const changes of [[], [WORKFLOW_PATH], [review, 'netlify.toml'], [review, 'scripts/release-tree-bounded-buy-preview.mjs'],
    [review, 'dapp/swap-preview/app.js']]) assert.throws(() => validateControlChanges(changes, review));
});

test('only the successful prepare run for the exact source and artifact digest is accepted', () => {
  const { run, artifact } = fixture();
  validatePrepareArtifact(control, run, artifact, 'TheCryptoArborist/tree-token.xyz');
  for (const patch of [{ status: 'in_progress' }, { conclusion: 'failure' }, { event: 'pull_request' },
    { head_branch: 'main' }, { head_sha: 'd'.repeat(40) }, { path: '.github/workflows/unrelated.yml' },
    { id: 1 }, { repository: { full_name: 'other/repo' } }, { head_repository: { full_name: 'other/fork' } }]) {
    assert.throws(() => validatePrepareArtifact(control, { ...run, ...patch }, artifact, 'TheCryptoArborist/tree-token.xyz'));
  }
  for (const patch of [{ id: 1 }, { name: 'other-artifact' }, { expired: true }, { digest: 'sha256:' + 'd'.repeat(64) },
    { workflow_run: { id: 1, head_sha: control.sourceCommit } },
    { workflow_run: { id: Number(control.candidateRunId), head_sha: 'd'.repeat(40) } }]) {
    assert.throws(() => validatePrepareArtifact(control, run, { ...artifact, ...patch }, 'TheCryptoArborist/tree-token.xyz'));
  }
});

test('workflow validates fresh directional comparison and both bounded preparations before packaging, then only publishes its verified artifact', () => {
  const workflow = readFileSync(new URL('../.github/workflows/tree-bounded-buy-preview.yml', import.meta.url), 'utf8');
  const prepare = workflow.split('\n  prepare:\n')[1]?.split('\n  publish_or_audit:\n')[0];
  const publish = workflow.split('\n  publish_or_audit:\n')[1];
  assert(prepare && publish, 'Both isolated release phases are required.');
  const buy = prepare.indexOf('node scripts/validate-tree-four-pool.mjs');
  const sell = prepare.indexOf('node scripts/validate-tree-four-pool-wallet-test.mjs');
  const boundedBuy = prepare.indexOf('node scripts/validate-tree-buy-wallet-test.mjs');
  const pack = prepare.indexOf('node scripts/package-tree-bounded-buy-preview.mjs');
  const candidate = prepare.indexOf('node scripts/release-tree-bounded-buy-preview.mjs candidate');
  assert(buy >= 0 && buy < sell && sell < boundedBuy && boundedBuy < pack && pack < candidate, 'All three fresh unsigned validations must precede package and candidate creation.');
  assert(prepare.includes('npm run verify:backend-source'));
  assert(prepare.includes('npm install --prefix "$RUNNER_TEMP/tree-four-pool-sdk" --no-package-lock --ignore-scripts --no-audit --no-fund \'@mysten/sui@2.23.1\''));
  assert(prepare.includes('TREE_FOUR_POOL_EVIDENCE_FILE: ${{ runner.temp }}/tree-four-pool-prepare-evidence.json'));
  assert(prepare.includes('TREE_FOUR_POOL_SELL_EVIDENCE_FILE: ${{ runner.temp }}/tree-four-pool-sell-prepare-evidence.json'));
  assert(prepare.includes('validateFreshAcceptanceEvidence(JSON.parse('));
  assert(prepare.includes('validateFreshSellRegressionEvidence(JSON.parse('));
  assert(prepare.includes('validateFreshBuyPreparationEvidence(JSON.parse('));
  assert(prepare.includes('TREE_BOUNDED_BUY_EVIDENCE_FILE: ${{ runner.temp }}/tree-bounded-buy-prepare-evidence.json'));
  assert(prepare.includes('sourceCommit:process.env.GITHUB_SHA'));
  assert(prepare.includes("controllerSHA256:digest('dapp/tree-swap-test.js')"));
  assert(prepare.includes('tests/tree-gas-candidates.test.ts') && prepare.includes('tests/tree-gas-routing.test.mjs'));
  assert(!/\bnpm\s|package-tree-bounded-buy-preview\.mjs|validate-tree-wallet-test\.mjs|validate-tree-four-pool\.mjs|validate-tree-buy-wallet-test\.mjs/.test(publish), 'Publish must not install, remeasure or rebuild the pinned artifact.');
  assert(publish.includes('validatePrepareArtifact(c,run,artifact'));
  assert(publish.includes("assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),c.candidateArtifactSHA256"));
  assert(publish.includes("SOURCE_COMMIT:c.sourceCommit,TREE_BOUNDED_BUY_REVIEW_FILE:reviewFile"));
});
