import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { zipFunction } from '../vendor/arcade-monthly/node_modules/@netlify/zip-it-and-ship-it/dist/main.js';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, '.netlify/canopy-dash-functions');
const stage = await mkdtemp(resolve(tmpdir(), 'package-canopy-dash-'));
try {
  for (const path of [
    'netlify/canopy-functions/canopy-dash.mjs',
    'netlify/lib',
    'dapp/canopy-dash/rules.mjs',
  ]) {
    await mkdir(dirname(resolve(stage, path)), { recursive: true });
    await cp(resolve(root, path), resolve(stage, path), { recursive: true });
  }
  // Reuse the locked Sui 2.26.1 and Netlify 16.3.0 packaging toolchain.
  await cp(resolve(root, 'vendor/arcade-monthly/package.json'), resolve(stage, 'package.json'));
  await cp(resolve(root, 'vendor/arcade-monthly/node_modules'), resolve(stage, 'node_modules'), {
    recursive: true,
    dereference: true,
  });
  await mkdir(output, { recursive: true });
  const built = await zipFunction(resolve(stage, 'netlify/canopy-functions/canopy-dash.mjs'), output, {
    basePath: stage,
    repositoryRoot: stage,
    config: { '*': { nodeBundler: 'esbuild', nodeVersion: '22.x' } },
  });
  assert.equal(built.name, 'canopy-dash');
  assert.equal(built.runtimeVersion, 'nodejs22.x');
  assert.ok(built.routes.some((route) => route.pattern === '/api/canopy-dash'));
  await writeFile(resolve(output, 'manifest.json'), JSON.stringify(built, null, 2) + '\n');
  console.log(built.path);
} finally {
  await rm(stage, { recursive: true, force: true });
}
