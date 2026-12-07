import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { fingerprint } from '../scripts/release-preserved-production.mjs';
import { validatePackageManifest, validatePackageSource, validatePackageImports, CHANGEABLE_PACKAGE_SOURCES, PROTECTED_SOURCE_COMMIT, PACKAGE_NAME, PACKAGE_SOURCE_PATHS,
  PACKAGE_ZIP_PATH } from '../scripts/package-tree-normal-swap.mjs';

const SOURCE = 'a'.repeat(40);
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
// An empty ZIP is sufficient to exercise manifest binding without installing
// build tooling or reading a local prepared package. Deployment/execution is
// verified separately against the real handler ZIP in the candidate workflow.
const archive = Buffer.from([0x50, 0x4b, 0x05, 0x06, ...Array(18).fill(0)]);
const sourceFiles = PACKAGE_SOURCE_PATHS.map(p => ({ path: p, sha256: digest(Buffer.from('reviewed fixture:' + p)) }));

function manifest() {
  return { schemaVersion: 1, name: PACKAGE_NAME, path: PACKAGE_ZIP_PATH, sourceCommit: SOURCE,
    protectedSourceCommit: PROTECTED_SOURCE_COMMIT, sourceFiles: structuredClone(sourceFiles),
    sourceSHA256: fingerprint(sourceFiles), sha256: digest(archive), bytes: archive.length,
    tooling: { zipItVersion: '16.3.0', nodeVersion: 'v24.22.3',
      dependencyVersions: { '@mysten/sui': '2.26.1', 'aftermath-ts-sdk': '2.3.0', 'turbos-clmm-sdk': '4.0.1' } },
    runtime: 'js', runtimeVersion: 'nodejs24.x', invocationMode: 'stream', priority: 10,
    buildData: { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 },
    routes: [{ pattern: '/api/tree-swap-plan', literal: '/api/tree-swap-plan', methods: [] }] };
}

const check = (pack, bytes = archive, source = SOURCE) => validatePackageManifest(pack, source, sourceFiles, bytes);

test('only the approved quote package sources may differ from the protected production commit', () => {
  assert.deepEqual(CHANGEABLE_PACKAGE_SOURCES, ['netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts', 'netlify/lib/tree-split-types.ts']);
  assert.equal(PROTECTED_SOURCE_COMMIT, '6443d24d995550d4a867a0a3fe61cbbfe577b609');
  const prior = Buffer.from('prior'), updated = Buffer.from('updated');
  for (const p of PACKAGE_SOURCE_PATHS) {
    validatePackageSource(p, prior, prior, prior);
    if (CHANGEABLE_PACKAGE_SOURCES.includes(p)) validatePackageSource(p, updated, updated, prior);
    else assert.throws(() => validatePackageSource(p, updated, updated, prior), /Protected quote source or dependency lock/);
    assert.throws(() => validatePackageSource(p, updated, prior, prior), /committed candidate/);
  }
  assert.throws(() => validatePackageSource('netlify/functions/unrelated.ts', prior, prior, prior), /Unapproved/);
});

test('complete local import binding covers named, re-export and side-effect imports', () => {
  const source = 'netlify/preview-functions/tree-swap-plan.ts';
  for (const code of ["import { quoteAutomaticTreePlan } from '../lib/tree-split-planner.ts';",
    "export { quoteAutomaticTreePlan } from '../lib/tree-split-planner.ts';",
    "import '../lib/tree-split-planner.ts';"]) validatePackageImports(source, code);
  for (const code of ["import { extra } from './untracked.ts';", "export * from './untracked.ts';", "import './untracked.ts';"])
    assert.throws(() => validatePackageImports(source, code), /Unlisted local/);
  for (const code of ["const x = import('./untracked.ts');", "const x = require('./untracked.cjs');"])
    assert.throws(() => validatePackageImports(source, code), /dynamic source import/);
});

test('accepts only the prepared handler identity and source commit', () => {
  check(manifest());
  for (const patch of [{ schemaVersion: 2 }, { name: 'tree-swap-quote' },
    { path: '.netlify/tree-normal-swap/other.zip' }, { sourceCommit: 'b'.repeat(40) },
    { protectedSourceCommit: 'b'.repeat(40) }]) assert.throws(() => check({ ...manifest(), ...patch }));
  assert.throws(() => check({ ...manifest(), sourceCommit: 'main' }, archive, 'main'));
});

test('rejects altered application sources and dependency locks even when the manifest fingerprint is recomputed', () => {
  for (const p of PACKAGE_SOURCE_PATHS) {
    const pack = manifest();
    pack.sourceFiles.find(file => file.path === p).sha256 = 'b'.repeat(64);
    pack.sourceSHA256 = fingerprint(pack.sourceFiles);
    assert.throws(() => check(pack), /source and dependency-lock hashes/);
  }
  for (const mutate of [files => files.pop(), files => files.reverse(),
    files => files.push({ path: 'netlify/functions/unrelated.ts', sha256: 'c'.repeat(64) }),
    files => { files[0].path = 'netlify/functions/tree-swap-plan.ts'; }]) {
    const pack = manifest(); mutate(pack.sourceFiles); pack.sourceSHA256 = fingerprint(pack.sourceFiles);
    assert.throws(() => check(pack), /source and dependency-lock hashes/);
  }
  assert.throws(() => check({ ...manifest(), sourceSHA256: 'd'.repeat(64) }));
});

test('binds the exact ZIP bytes, digest, size and archive signature', () => {
  const changed = Buffer.from(archive); changed[changed.length - 1] = 1;
  assert.throws(() => check(manifest(), changed), /archive digest/);
  assert.throws(() => check({ ...manifest(), sha256: 'b'.repeat(64) }), /archive digest/);
  assert.throws(() => check(manifest(), Buffer.concat([archive, Buffer.from([0])])));
  for (const bytes of [0, -1, 0.5, 5_000_000, Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => check({ ...manifest(), bytes }), /package size/);
  assert.throws(() => check({ ...manifest(), bytes: archive.length - 1 }));
  const notZip = Buffer.from(archive); notZip[0] = 0;
  assert.throws(() => check({ ...manifest(), sha256: digest(notZip) }, notZip), /not a ZIP/);
});

test('rejects changes to the pinned packaging tools and installed SDK versions', () => {
  for (const mutate of [p => { p.tooling.zipItVersion = '16.4.0'; }, p => { p.tooling.nodeVersion = 'v22.22.0'; },
    p => { p.tooling.dependencyVersions['@mysten/sui'] = '2.27.0'; },
    p => { p.tooling.dependencyVersions['aftermath-ts-sdk'] = '2.4.0'; },
    p => { delete p.tooling.dependencyVersions['turbos-clmm-sdk']; },
    p => { p.tooling.dependencyVersions.unreviewed = '1.0.0'; }]) {
    const pack = manifest(); mutate(pack); assert.throws(() => check(pack));
  }
});

test('rejects a different runtime, bootstrap, invocation mode or priority', () => {
  for (const mutate of [p => { p.runtime = 'go'; }, p => { p.runtimeVersion = 'nodejs22.x'; },
    p => { p.invocationMode = 'buffer'; }, p => { p.priority = 0; },
    p => { p.buildData.runtimeAPIVersion = 1; }, p => { p.buildData.bootstrapVersion = '2.25.0'; },
    p => { p.buildData.extra = true; }]) {
    const pack = manifest(); mutate(pack); assert.throws(() => check(pack));
  }
});

test('rejects broader or extra routes, schedules and unreviewed runtime options', () => {
  for (const mutate of [p => { p.routes = []; }, p => { p.routes.push({ pattern: '/api/other', methods: [] }); },
    p => { p.routes[0].pattern = '/api/*'; }, p => { p.routes[0].literal = '/api/other'; },
    p => { p.routes[0].methods = ['GET']; }, p => { p.routes[0].expression = '.*'; },
    p => { p.excludedRoutes = ['/api/tree-swap-plan']; }, p => { p.eventSubscriptions = ['deploy-succeeded']; },
    p => { p.schedule = '* * * * *'; }, p => { p.trafficRules = { rateLimit: 10 }; },
    p => { p.memory = 2048; }, p => { p.vcpu = 2; }, p => { p.region = 'sfo'; }]) {
    const pack = manifest(); mutate(pack); assert.throws(() => check(pack));
  }
  check({ ...manifest(), excludedRoutes: [], eventSubscriptions: [], schedule: null });
});
