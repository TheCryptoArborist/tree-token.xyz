import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePreparationPin, parseReleaseControl, validateControlChanges, validatePrepareArtifact,
  EXPECTED_PREFIX, RELEASE_PREFIX, PREPARE_BRANCH, WORKFLOW_PATH, ARTIFACT_PREFIX } from '../scripts/tree-normal-swap-control.mjs';

const baseline = '6b15ddf1045b2d564d256393';
const control = { expectedDeploy: baseline, candidateId: 'a'.repeat(24), sourceCommit: 'b'.repeat(40),
  candidateRunId: '47444014482', candidateArtifactId: '15040563694', candidateArtifactSHA256: 'c'.repeat(64) };
const message = (value = control, action = 'publish') => `[${action} tree normal swap] [skip netlify]\n\n${RELEASE_PREFIX}${JSON.stringify(value)}`;
const prepare = `[prepare tree normal swap] [skip netlify]\n${EXPECTED_PREFIX}${baseline}`;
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
    prepare.replace(baseline, 'd'.repeat(24)), prepare + '\n[publish tree normal swap]']) {
    assert.throws(() => parsePreparationPin(bad, baseline));
  }
});

test('publication and read-only audit bind one complete immutable control', () => {
  assert.deepEqual(parseReleaseControl(message(), baseline), { ...control, mode: 'publish' });
  assert.equal(parseReleaseControl(message(control, 'audit'), baseline).mode, 'audit');
  for (const bad of [message().replace('[skip netlify]', ''), message() + '\n[audit tree normal swap]',
    message() + `\n${RELEASE_PREFIX}${JSON.stringify(control)}`, message() + '\n[prepare tree normal swap]',
    message({ ...control, candidateId: baseline }), message({ ...control, expectedDeploy: 'd'.repeat(24) }),
    message({ ...control, sourceCommit: 'main' }), message({ ...control, candidateArtifactSHA256: 'short' }),
    message({ ...control, candidateRunId: '-1' }), message({ ...control, candidateArtifactId: '9007199254740992' }),
    message({ ...control, mode: 'publish' })]) {
    assert.throws(() => parseReleaseControl(bad, baseline));
  }
});

test('a control commit cannot replace source, workflow, config, or release scripts', () => {
  const review = 'docs/tree-normal-swap-browser-review.json';
  validateControlChanges([review], review);
  for (const changes of [[], [WORKFLOW_PATH], [review, 'netlify.toml'], [review, 'scripts/release-tree-normal-swap.mjs'],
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

test('workflow binds fresh unsigned normal-swap acceptance before package creation and never rebuilds during publication', () => {
  const workflow = readFileSync(new URL('../.github/workflows/tree-normal-swap.yml', import.meta.url), 'utf8');
  const prepare = workflow.split('\n  prepare:\n')[1]?.split('\n  publish_or_audit:\n')[0];
  const publish = workflow.split('\n  publish_or_audit:\n')[1];
  assert(prepare && publish);
  const acceptance = prepare.indexOf('node scripts/validate-tree-normal-swap.mjs');
  const pack = prepare.indexOf('node scripts/package-tree-normal-swap.mjs');
  const candidate = prepare.indexOf('node scripts/release-tree-normal-swap.mjs candidate');
  const browser = prepare.indexOf("['scripts/validate-tree-main-swap-browser.mjs']");
  assert(acceptance >= 0 && acceptance < pack && pack < candidate);
  assert(browser > candidate && prepare.includes("'playwright@1.56.1'"));
  assert(prepare.includes('TREE_NORMAL_SWAP_SOURCE_COMMIT:report.sourceCommit'));
  assert(prepare.includes('npm run verify:backend-source'));
  assert(prepare.includes("'@mysten/sui@2.23.1'"));
  assert(prepare.includes('TREE_NORMAL_SWAP_EVIDENCE_FILE: ${{ runner.temp }}/tree-normal-swap-acceptance.json'));
  assert(prepare.includes('tests/tree-wallet-swap-routing.test.ts'));
  assert(!/\bnpm\s|package-tree-normal-swap\.mjs|validate-tree-normal-swap\.mjs/.test(publish));
  assert(publish.includes('validatePrepareArtifact(c,run,artifact'));
  assert(publish.includes("assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),c.candidateArtifactSHA256"));
  assert(publish.includes("SOURCE_COMMIT:c.sourceCommit,TREE_NORMAL_SWAP_REVIEW_FILE:reviewFile"));
  assert(publish.includes('validateControlChanges(changed,REVIEW_PATH)'));
  assert(publish.includes("if(c.mode==='publish')await main('verify');"));
});
