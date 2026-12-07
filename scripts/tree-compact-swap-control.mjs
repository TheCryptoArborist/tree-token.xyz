import assert from 'node:assert/strict';

export const PREPARE_BRANCH = 'release/tree-compact-swap-prepare';
export const PUBLISH_BRANCH = 'release/tree-compact-swap-publish';
export const WORKFLOW_PATH = '.github/workflows/tree-compact-swap.yml';
export const EXPECTED_PREFIX = 'Tree-Compact-Swap-Expected-Deploy: ';
export const RELEASE_PREFIX = 'Tree-Compact-Swap-Release: ';
export const ARTIFACT_PREFIX = 'tree-compact-swap-candidate-';

function singleLine(message, prefix) {
  assert.equal(typeof message, 'string', 'A release commit message is required.');
  const lines = message.split(/\r?\n/).filter(line => line.startsWith(prefix));
  assert.equal(lines.length, 1, 'Pin exactly one ' + prefix.trim() + ' control line.');
  return lines[0].slice(prefix.length).trim();
}

export function parsePreparationPin(message, expectedDeploy) {
  assert(message.includes('[prepare tree compact swap]'));
  assert(message.includes('[skip netlify]'));
  assert(!message.includes('[publish tree compact swap]') && !message.includes('[audit tree compact swap]'));
  const id = singleLine(message, EXPECTED_PREFIX);
  assert(/^[a-f0-9]{24}$/.test(id));
  assert.equal(id, expectedDeploy, 'Prepare must pin the reviewed live baseline.');
  return id;
}

export function parseReleaseControl(message, expectedDeploy) {
  assert(message.includes('[skip netlify]'));
  assert(!message.includes('[prepare tree compact swap]'));
  const publish = message.includes('[publish tree compact swap]');
  const audit = message.includes('[audit tree compact swap]');
  assert(publish !== audit, 'Choose exactly one release action.');
  const c = JSON.parse(singleLine(message, RELEASE_PREFIX));
  assert(c && typeof c === 'object' && !Array.isArray(c));
  assert.deepEqual(Object.keys(c).sort(), ['candidateArtifactId', 'candidateArtifactSHA256', 'candidateId', 'candidateRunId', 'expectedDeploy', 'sourceCommit'].sort());
  assert.equal(typeof c.sourceCommit, 'string'); assert(/^[a-f0-9]{40}$/.test(c.sourceCommit));
  assert.equal(typeof c.candidateId, 'string'); assert(/^[a-f0-9]{24}$/.test(c.candidateId));
  assert.equal(c.expectedDeploy, expectedDeploy, 'Publication must pin the reviewed live baseline.');
  assert.notEqual(c.candidateId, c.expectedDeploy, 'Publication cannot restore the baseline.');
  for (const key of ['candidateRunId', 'candidateArtifactId']) {
    assert(/^[1-9]\d*$/.test(String(c[key])) && Number.isSafeInteger(Number(c[key])), 'Invalid ' + key);
  }
  assert.equal(typeof c.candidateArtifactSHA256, 'string'); assert(/^[a-f0-9]{64}$/.test(c.candidateArtifactSHA256));
  return { ...c, mode: publish ? 'publish' : 'audit' };
}

export function validateControlChanges(changes, reviewPath) {
  assert.deepEqual(changes, [reviewPath], 'A publish control commit may change only the actual browser-review record.');
}

export function validatePrepareArtifact(control, run, artifact, repository) {
  assert.equal(run.status, 'completed'); assert.equal(run.conclusion, 'success');
  assert.equal(run.id, Number(control.candidateRunId));
  assert.equal(run.event, 'push'); assert.equal(run.head_branch, PREPARE_BRANCH);
  assert.equal(run.path, WORKFLOW_PATH); assert.equal(run.head_sha, control.sourceCommit);
  assert.equal(run.repository.full_name, repository);
  if (run.head_repository) assert.equal(run.head_repository.full_name, repository);
  assert.equal(artifact.id, Number(control.candidateArtifactId));
  assert.equal(artifact.name, ARTIFACT_PREFIX + control.candidateRunId);
  assert.equal(artifact.workflow_run.id, Number(control.candidateRunId));
  assert.equal(artifact.workflow_run.head_sha, control.sourceCommit);
  assert.equal(artifact.expired, false);
  assert.equal(artifact.digest, 'sha256:' + control.candidateArtifactSHA256);
}
