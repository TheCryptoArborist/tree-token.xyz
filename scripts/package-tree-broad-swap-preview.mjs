// Package only the existing GET-only quote endpoint for broad TREE aggregation.
// Other production functions and the existing dependency pins stay unchanged.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { canonical, fingerprint } from './release-preserved-production.mjs';

export const PROTECTED_SOURCE_COMMIT = '5d88033e48d633d79a77cc90f65aa2de946a05cd';
export const CHANGEABLE_PACKAGE_SOURCES = ['netlify/preview-functions/tree-swap-plan.ts', 'netlify/lib/tree-split-planner.ts',
  'netlify/lib/tree-split-types.ts', 'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-external-swap-quotes.ts'];
export const PACKAGE_NAME = 'tree-swap-plan';
export const PACKAGE_HANDLER = 'netlify/preview-functions/tree-swap-plan.ts';
// Complete local import closure, including type-only imports. Every byte must
// match the committed candidate; dependencies outside the approved quote files
// must also match the established production source.
export const PACKAGE_SOURCE_PATHS = [PACKAGE_HANDLER, 'netlify/lib/tree-split-planner.ts',
  'netlify/lib/tree-split-quote-provider.ts', 'netlify/lib/tree-split-types.ts',
  'netlify/lib/tree-swap-route.ts', 'netlify/lib/tree-external-swap-quotes.ts',
  'netlify/lib/cetus-tree-constants.ts', 'package.json', 'package-lock.json'];
export const PACKAGE_ZIP_PATH = '.netlify/tree-broad-swap-preview/tree-swap-plan.zip';
export const PACKAGE_MANIFEST_PATH = '.netlify/tree-broad-swap-preview/package.json';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const same = (a, b, label) => assert(canonical(a) === canonical(b), label + ' changed; stop.');
const gitBytes = (...args) => execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
const git = (...args) => gitBytes(...args).toString().trim();
const safeCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

export function validatePackageSource(p, actual, committed, protectedBytes) {
  assert(PACKAGE_SOURCE_PATHS.includes(p), 'Unapproved quote-package source: ' + p);
  assert(Buffer.isBuffer(actual) && Buffer.isBuffer(committed), 'Source bytes are required.');
  assert(actual.equals(committed), 'Quote source differs from the committed candidate: ' + p);
  if (!CHANGEABLE_PACKAGE_SOURCES.includes(p))
    assert(Buffer.isBuffer(protectedBytes) && actual.equals(protectedBytes), 'Protected quote source or dependency lock changed: ' + p);
}

export function validatePackageImports(p, source) {
  assert(PACKAGE_SOURCE_PATHS.includes(p) && p.endsWith('.ts'), 'Unapproved import-closure source.');
  assert(!/\b(?:import|require)\s*\(/.test(source), 'A dynamic source import requires separate review.');
  const imports = [...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g),
    ...source.matchAll(/\bimport\s*['"]([^'"]+)['"]/g)];
  for (const match of imports) {
    if (match[1].startsWith('.')) {
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(p), match[1]));
      assert(PACKAGE_SOURCE_PATHS.includes(resolved), 'Unlisted local quote dependency: ' + resolved);
    }
  }
}

export async function currentPackageSources(sourceCommit) {
  assert(safeCommit(sourceCommit), 'Pin committed broad-swap-preview source.');
  const sourceFiles = [];
  for (const p of PACKAGE_SOURCE_PATHS) {
    const file = path.join(ROOT, p), stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink(), 'Regular source file required: ' + p);
    const actual = await fs.readFile(file), committed = gitBytes('show', `${sourceCommit}:${p}`);
    validatePackageSource(p, actual, committed, CHANGEABLE_PACKAGE_SOURCES.includes(p) ? null : gitBytes('show', `${PROTECTED_SOURCE_COMMIT}:${p}`));
    sourceFiles.push({ path: p, sha256: sha(actual) });
  }
  // The package sources use static ES imports. Check their complete relative
  // closure as well as byte parity so a packaging omission cannot go unnoticed.
  for (const p of PACKAGE_SOURCE_PATHS.filter(p => p.endsWith('.ts'))) {
    const source = await fs.readFile(path.join(ROOT, p), 'utf8');
    validatePackageImports(p, source);
  }
  return sourceFiles;
}

export function validatePackageManifest(pack, sourceCommit, sourceFiles, bytes) {
  assert.equal(pack.schemaVersion, 1); assert.equal(pack.name, PACKAGE_NAME);
  assert.equal(pack.path, PACKAGE_ZIP_PATH); assert.equal(pack.sourceCommit, sourceCommit);
  assert.equal(pack.protectedSourceCommit, PROTECTED_SOURCE_COMMIT);
  assert(safeCommit(sourceCommit), 'Invalid package source commit.');
  same(pack.sourceFiles, sourceFiles, 'Complete quote source and dependency-lock hashes');
  assert.equal(pack.sourceSHA256, fingerprint(sourceFiles));
  assert.equal(pack.tooling?.zipItVersion, '16.3.0'); assert.match(pack.tooling?.nodeVersion || '', /^v24\./);
  same(pack.tooling?.dependencyVersions, { '@mysten/sui': '2.26.1', 'aftermath-ts-sdk': '2.3.0', 'turbos-clmm-sdk': '4.0.1' }, 'Pinned quote SDK versions');
  assert.equal(pack.runtimeVersion, 'nodejs24.x'); assert.equal(pack.invocationMode, 'stream');
  assert.equal(pack.runtime, 'js'); assert.equal(pack.priority, 10);
  same(pack.buildData, { bootstrapVersion: '2.24.0', runtimeAPIVersion: 2 }, 'Quote bootstrap');
  same(pack.routes, [{ pattern: '/api/tree-swap-plan', literal: '/api/tree-swap-plan', methods: [] }], 'Exact quote route');
  for (const key of ['excludedRoutes', 'eventSubscriptions'])
    assert(pack[key] == null || Array.isArray(pack[key]) && pack[key].length === 0, 'Unreviewed quote package configuration: ' + key);
  for (const key of ['schedule', 'trafficRules', 'memory', 'vcpu', 'region'])
    assert(pack[key] == null, 'Unreviewed quote package configuration: ' + key);
  assert(Number.isSafeInteger(pack.bytes) && pack.bytes > 0 && pack.bytes < 5_000_000, 'Unexpected quote package size.');
  assert.equal(bytes.length, pack.bytes); assert.equal(sha(bytes), pack.sha256, 'Quote archive digest differs from the bound package.');
  assert(bytes[0] === 0x50 && bytes[1] === 0x4b, 'The quote package is not a ZIP archive.');
}

export async function readPreparedPackage(sourceCommit) {
  const pack = JSON.parse(await fs.readFile(path.join(ROOT, PACKAGE_MANIFEST_PATH), 'utf8'));
  assert.equal((await fs.readFile(path.join(ROOT, PACKAGE_MANIFEST_PATH + '.sha256'), 'utf8')).trim(), fingerprint(pack), 'Prepared package manifest integrity mismatch.');
  const bytes = await fs.readFile(path.join(ROOT, PACKAGE_ZIP_PATH));
  validatePackageManifest(pack, sourceCommit, await currentPackageSources(sourceCommit), bytes);
  return { manifest: pack, bytes };
}

export async function buildPackage() {
  const sourceCommit = process.env.SOURCE_COMMIT || git('rev-parse', 'HEAD');
  assert(safeCommit(sourceCommit)); assert.equal(git('rev-parse', 'HEAD'), sourceCommit);
  assert.match(process.version, /^v24\./, 'Use the reviewed Node 24 build runtime.');
  const sourceFiles = await currentPackageSources(sourceCommit);
  const version = async name => JSON.parse(await fs.readFile(path.join(ROOT, 'node_modules', name, 'package.json'), 'utf8')).version;
  assert.equal(await version('@netlify/zip-it-and-ship-it'), '16.3.0');
  const dependencyVersions = {};
  for (const name of ['@mysten/sui', 'aftermath-ts-sdk', 'turbos-clmm-sdk']) dependencyVersions[name] = await version(name);
  same(dependencyVersions, { '@mysten/sui': '2.26.1', 'aftermath-ts-sdk': '2.3.0', 'turbos-clmm-sdk': '4.0.1' }, 'Installed locked quote SDKs');
  const directory = path.join(ROOT, path.dirname(PACKAGE_ZIP_PATH));
  await fs.mkdir(directory, { recursive: true });
  assert(!await fs.stat(path.join(ROOT, PACKAGE_MANIFEST_PATH)).catch(() => null), 'A prepared package already exists; use the exact artifact instead of rebuilding.');
  // Only the prepare job imports build tooling. Publish consumes the exact ZIP
  // from its successful, source-bound artifact and never runs npm or a bundler.
  const { zipFunction } = await import('@netlify/zip-it-and-ship-it');
  const built = await zipFunction(path.join(ROOT, PACKAGE_HANDLER), directory, {
    basePath: ROOT, repositoryRoot: ROOT, config: { '*': { nodeBundler: 'esbuild', nodeVersion: '24.x' } },
  });
  assert(built && built.name === PACKAGE_NAME, 'Only the preview quote handler may be packaged.');
  assert.equal(path.resolve(built.path), path.join(ROOT, PACKAGE_ZIP_PATH));
  const bytes = await fs.readFile(built.path);
  const fields = ['runtime', 'runtimeVersion', 'invocationMode', 'buildData', 'routes', 'priority', 'schedule',
    'excludedRoutes', 'trafficRules', 'eventSubscriptions', 'memory', 'vcpu', 'region'];
  const manifest = { schemaVersion: 1, name: PACKAGE_NAME, path: PACKAGE_ZIP_PATH, sourceCommit,
    protectedSourceCommit: PROTECTED_SOURCE_COMMIT, sourceFiles, sourceSHA256: fingerprint(sourceFiles),
    sha256: sha(bytes), bytes: bytes.length,
    tooling: { zipItVersion: '16.3.0', nodeVersion: process.version, dependencyVersions },
    ...JSON.parse(JSON.stringify(Object.fromEntries(fields.filter(k => built[k] !== undefined).map(k => [k, built[k]])))) };
  validatePackageManifest(manifest, sourceCommit, sourceFiles, bytes);
  // Recheck inputs after packaging, guarding concurrent local source edits.
  same(await currentPackageSources(sourceCommit), sourceFiles, 'Quote sources during packaging');
  await fs.writeFile(path.join(ROOT, PACKAGE_MANIFEST_PATH), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
  await fs.writeFile(path.join(ROOT, PACKAGE_MANIFEST_PATH + '.sha256'), fingerprint(manifest) + '\n', { flag: 'wx', mode: 0o600 });
  console.log(JSON.stringify({ name: PACKAGE_NAME, sha256: manifest.sha256, bytes: manifest.bytes,
    sourceCommit, protectedSourceCommit: PROTECTED_SOURCE_COMMIT, sourceFiles: sourceFiles.length,
    runtimeVersion: manifest.runtimeVersion, invocationMode: manifest.invocationMode }));
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildPackage().catch(error => { console.error(error.message); process.exitCode = 1; });
}
