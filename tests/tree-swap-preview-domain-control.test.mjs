import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePreparationPin, parseReleaseControl, validateControlChanges, validatePrepareArtifact,
  EXPECTED_PREFIX, RELEASE_PREFIX, PREPARE_BRANCH, WORKFLOW_PATH, ARTIFACT_PREFIX } from '../scripts/tree-swap-preview-domain-control.mjs';

const baseline = '6b133474d6c177ce2accafbc';
const control = { expectedDeploy: baseline, candidateId: 'a'.repeat(24), sourceCommit: 'b'.repeat(40),
  candidateRunId: '47444014482', candidateArtifactId: '15040563694', candidateArtifactSHA256: 'c'.repeat(64) };
const message = (value = control, action = 'publish') => `[${action} tree swap preview domain] [skip netlify]\n\n${RELEASE_PREFIX}${JSON.stringify(value)}`;
const prepare = `[prepare tree swap preview domain] [skip netlify]\n${EXPECTED_PREFIX}${baseline}`;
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
    prepare.replace(baseline, 'd'.repeat(24)), prepare + '\n[publish tree swap preview domain]']) {
    assert.throws(() => parsePreparationPin(bad, baseline));
  }
});

test('publication and read-only audit bind one complete immutable control', () => {
  assert.deepEqual(parseReleaseControl(message(), baseline), { ...control, mode: 'publish' });
  assert.equal(parseReleaseControl(message(control, 'audit'), baseline).mode, 'audit');
  for (const bad of [message().replace('[skip netlify]', ''), message() + '\n[audit tree swap preview domain]',
    message() + `\n${RELEASE_PREFIX}${JSON.stringify(control)}`, message() + '\n[prepare tree swap preview domain]',
    message({ ...control, candidateId: baseline }), message({ ...control, expectedDeploy: 'd'.repeat(24) }),
    message({ ...control, sourceCommit: 'main' }), message({ ...control, candidateArtifactSHA256: 'short' }),
    message({ ...control, candidateRunId: '-1' }), message({ ...control, candidateArtifactId: '9007199254740992' }),
    message({ ...control, mode: 'publish' })]) {
    assert.throws(() => parseReleaseControl(bad, baseline));
  }
});

test('a control commit cannot replace source, workflow, config, or release scripts', () => {
  const review = 'docs/tree-swap-preview-domain-validation.json';
  validateControlChanges([review], review);
  for (const changes of [[], [WORKFLOW_PATH], [review, 'netlify.toml'], [review, 'scripts/release-tree-swap-preview-domain.mjs'],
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
