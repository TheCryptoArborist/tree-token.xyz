import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

// Source is the reviewed merge. Only these assets may enter the live inventory.
export const source = '0d2e3c8c43607989d9488ccf5d983f1f5f01933e';
export const baseline = '6b17a9bebd71655a81c9c731';
export const baselineCount = 908;
export const label = 'TREE VICTORY purchase icon PR 371';
const reviewedPaths = new Map([
  ['/dapp/earn-main/workspace.css', '4cd91c90d93554d433b129ede1a5e4d49efa576c'],
]);

export function delivery() {
  return Array.from(reviewedPaths, ([path, previous]) => {
    const bytes = execFileSync('git', ['show', source + ':' + path.slice(1)]);
    return { path, previous, next: createHash('sha1').update(bytes).digest('hex'), bytes };
  });
}
