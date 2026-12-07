import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePreparationPin, parseReleaseControl, validateControlChanges, validatePrepareArtifact,
  EXPECTED_PREFIX, RELEASE_PREFIX, PREPARE_BRANCH, WORKFLOW_PATH, ARTIFACT_PREFIX } from '../scripts/tree-earn-preview-control.mjs';

const baseline = '6b170447778654a411377079';
const control = { expectedDeploy: baseline, candidateId: 'a'.repeat(24), sourceCommit: 'b'.repeat(40),
  candidateRunId: '47444014482', candidateArtifactId: '15040563694', candidateArtifactSHA256: 'c'.repeat(64) };
const message = (value = control, action = 'publish') => `[${action} tree earn preview] [skip netlify]\n\n${RELEASE_PREFIX}${JSON.stringify(value)}`;
const prepare = `[prepare tree earn preview] [skip netlify]\n${EXPECTED_PREFIX}${baseline}`;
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
    prepare.replace(baseline, 'd'.repeat(24)), prepare + '\n[publish tree earn preview]']) {
    assert.throws(() => parsePreparationPin(bad, baseline));
  }
});

test('publication and read-only audit bind one complete immutable control', () => {
  assert.deepEqual(parseReleaseControl(message(), baseline), { ...control, mode: 'publish' });
  assert.equal(parseReleaseControl(message(control, 'audit'), baseline).mode, 'audit');
  for (const bad of [message().replace('[skip netlify]', ''), message() + '\n[audit tree earn preview]',
    message() + `\n${RELEASE_PREFIX}${JSON.stringify(control)}`, message() + '\n[prepare tree earn preview]',
    message({ ...control, candidateId: baseline }), message({ ...control, expectedDeploy: 'd'.repeat(24) }),
    message({ ...control, sourceCommit: 'main' }), message({ ...control, candidateArtifactSHA256: 'short' }),
    message({ ...control, candidateRunId: '-1' }), message({ ...control, candidateArtifactId: '9007199254740992' }),
    message({ ...control, mode: 'publish' })]) {
    assert.throws(() => parseReleaseControl(bad, baseline));
  }
});

test('a control commit cannot replace source, workflow, config, or release scripts', () => {
  const review = 'docs/tree-earn-preview-browser-review.json';
  validateControlChanges([review], review);
  for (const changes of [[], [WORKFLOW_PATH], [review, 'netlify.toml'], [review, 'scripts/release-tree-earn-preview.mjs'],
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

test('workflow gates a scoped preview update on exact-source behavior and both actual browser widths', () => {
  const workflow = readFileSync(new URL('../.github/workflows/tree-earn-preview.yml', import.meta.url), 'utf8');
  const prepare = workflow.split('\n  prepare:\n')[1]?.split('\n  publish_or_audit:\n')[0];
  const publish = workflow.split('\n  publish_or_audit:\n')[1];
  assert(prepare && publish);
  assert(prepare.indexOf('node scripts/release-tree-earn-preview.mjs behavior') >= 0);
  assert(prepare.indexOf('node scripts/release-tree-earn-preview.mjs behavior') < prepare.indexOf('node scripts/release-tree-earn-preview.mjs candidate'));
  assert(prepare.includes('TREE_EARN_PREVIEW_BEHAVIOR_FILE: ${{ runner.temp }}/tree-earn-preview-behavior.json'));
  assert(prepare.includes('scripts/validate-tree-earn-preview-browser.mjs'));
  assert(prepare.includes("'playwright@1.56.1'"));
  assert(prepare.includes('validateBrowserReview(JSON.parse(fs.readFileSync'));
  assert(prepare.includes('TREE_EARN_PREVIEW_CANDIDATE_ID:report.candidateId'));
  assert(prepare.includes('EVIDENCE_DIR:'));
  assert(workflow.includes('group: tree-production-preservation-release'));
  assert(!workflow.includes('workflow_dispatch:'));
  assert(publish.includes("'report.json','report.json.sha256'"));
  assert(!/package-tree-|tree-swap-plan\.zip|npm run build|netlify deploy|verify:backend-source/.test(workflow), 'No backend rebuild or funded acceptance is authorized.');
  assert(prepare.includes("'@mysten/sui@2.23.1'"), 'Unsigned simulations use the existing pinned SDK.');
  assert(prepare.includes('scripts/validate-tree-earn-v2-exit.mjs') && prepare.includes('scripts/validate-tree-earn-v3-exit.mjs'));
  assert(prepare.includes('validateUnsignedExitEvidence(bundle,await behaviorSourceBinding(process.cwd(),process.env.SOURCE_COMMIT),{fresh:true})'));
  assert(publish.includes("'exits.json','exits.json.sha256'"), 'Published evidence retains the original source-bound unsigned checks.');
  assert(!/\bnpm\s|release-tree-earn-preview\.mjs behavior/.test(publish), 'Publish cannot recreate candidate evidence.');
  assert(publish.includes('validateControlChanges(changed,REVIEW_PATH)'));
  assert(publish.includes('validatePrepareArtifact(c,run,artifact'));
  assert(publish.includes("assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),c.candidateArtifactSHA256"));
  assert(publish.includes('SOURCE_COMMIT:c.sourceCommit,TREE_EARN_PREVIEW_REVIEW_FILE:reviewFile'));
  assert(publish.includes("'behavior.json','behavior.json.sha256'"));
});
