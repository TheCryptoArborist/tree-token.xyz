import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '4791de28e28484999cdfe83c1be693bbe68f43a3';
export const baseline = '6b180bd0d8773678d1eeb67e';
export const label = 'TREE V2 Classic deposit entry PR 372';
const reviewedPaths = new Map([
  ['/dapp/earn-v2-add.js', 'cd8f11f40e188b75a18da4dcc9a6c8543965fb67'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
